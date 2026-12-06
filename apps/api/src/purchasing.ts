import { Router } from "express";
import { z } from "zod";
import { prisma } from "./db.js";
import { r3 } from "./accounting.js";
import { num } from "./util.js";

export const purchasingRouter = Router();

// رصيد المورد (المستحق له) = رصيد مرحّل + طلبيات مستلمة − دفعات − مرتجعات
export async function supplierBalance(id: number): Promise<number> {
  const [sup, orders, pay, ret] = await Promise.all([
    prisma.supplier.findUnique({ where: { id }, select: { openingBalance: true } }),
    prisma.purchaseOrder.findMany({ where: { supplierId: id, status: "RECEIVED" }, select: { items: { select: { qty: true, unitCost: true } } } }),
    prisma.supplierPayment.aggregate({ where: { supplierId: id }, _sum: { amount: true } }),
    prisma.purchaseReturn.aggregate({ where: { supplierId: id }, _sum: { total: true } }),
  ]);
  const bought = orders.reduce((s, o) => s + o.items.reduce((t, i) => t + i.qty * num(i.unitCost), 0), 0);
  return r3(num(sup?.openingBalance) + bought - num(pay._sum.amount) - num(ret._sum.total));
}

purchasingRouter.get("/suppliers", async (_q, res) => {
  const list = await prisma.supplier.findMany({ orderBy: { name: "asc" } });
  res.json(await Promise.all(list.map(async (s) => ({ ...s, balance: await supplierBalance(s.id) }))));
});
purchasingRouter.post("/suppliers", async (req, res) => {
  const b = z.object({ name: z.string().min(1), phone: z.string().optional(), openingBalance: z.number().min(0).optional() }).safeParse(req.body);
  if (!b.success) return res.status(400).json(b.error.flatten());
  res.status(201).json(await prisma.supplier.create({ data: b.data }));
});

purchasingRouter.post("/suppliers/:id/payments", async (req, res) => {
  const b = z.object({ amount: z.number().positive(), method: z.enum(["CASH", "CARD", "TRANSFER", "CHEQUE"]).default("CASH"), note: z.string().optional() }).safeParse(req.body);
  if (!b.success) return res.status(400).json(b.error.flatten());
  const id = Number(req.params.id);
  const p = await prisma.supplierPayment.create({ data: { ...b.data, supplierId: id } });
  res.status(201).json({ payment: p, balance: await supplierBalance(id) });
});

// كشف حساب المورد برصيد جارٍ
purchasingRouter.get("/suppliers/:id/statement", async (req, res) => {
  const id = Number(req.params.id);
  const sup = await prisma.supplier.findUnique({ where: { id } });
  if (!sup) return res.status(404).json({ error: "المورد غير موجود" });
  const [orders, pays, rets] = await Promise.all([
    prisma.purchaseOrder.findMany({ where: { supplierId: id, status: "RECEIVED" }, include: { items: true } }),
    prisma.supplierPayment.findMany({ where: { supplierId: id } }),
    prisma.purchaseReturn.findMany({ where: { supplierId: id } }),
  ]);
  const rows = [
    ...orders.map((o) => ({ at: o.receivedAt ?? o.createdAt, type: "طلبية", ref: `PO#${o.id}`, debit: r3(o.items.reduce((s, i) => s + i.qty * num(i.unitCost), 0)), credit: 0 })),
    ...pays.map((p) => ({ at: p.paidAt, type: "دفعة", ref: p.note ?? "", debit: 0, credit: num(p.amount) })),
    ...rets.map((r) => ({ at: r.at, type: "مرتجع", ref: `PR#${r.id}`, debit: 0, credit: num(r.total) })),
  ].sort((a, b) => a.at.getTime() - b.at.getTime());
  let bal = num(sup.openingBalance);
  res.json({ supplier: sup.name, opening: num(sup.openingBalance), rows: rows.map((r) => ({ ...r, balance: (bal = r3(bal + r.debit - r.credit)) })), balance: bal });
});

// مرتجع مشتريات: يخرج من المخزون ويُنقص مستحق المورد
purchasingRouter.post("/returns", async (req, res) => {
  const b = z.object({ supplierId: z.number().int(), note: z.string().optional(), items: z.array(z.object({ partId: z.number().int(), qty: z.number().int().positive(), unitCost: z.number().min(0).optional() })).min(1) }).safeParse(req.body);
  if (!b.success) return res.status(400).json(b.error.flatten());
  try {
    const out = await prisma.$transaction(async (tx) => {
      const ret = await tx.purchaseReturn.create({ data: { supplierId: b.data.supplierId, note: b.data.note, total: 0 } });
      let total = 0;
      for (const it of b.data.items) {
        const part = await tx.part.findUnique({ where: { id: it.partId } });
        if (!part) throw new Error(`قطعة غير موجودة #${it.partId}`);
        const g = await tx.part.updateMany({ where: { id: part.id, qty: { gte: it.qty } }, data: { qty: { decrement: it.qty } } });
        if (g.count !== 1) throw new Error(`المخزون لا يكفي للإرجاع: ${part.name} (المتوفر ${part.qty})`);
        const unitCost = it.unitCost ?? num(part.costPrice);
        await tx.purchaseReturnItem.create({ data: { returnId: ret.id, partId: part.id, qty: it.qty, unitCost } });
        await tx.stockMovement.create({ data: { partId: part.id, type: "OUT", qty: it.qty, unitCost, ref: `PR#${ret.id}` } });
        total += it.qty * unitCost;
      }
      return tx.purchaseReturn.update({ where: { id: ret.id }, data: { total: r3(total) } });
    });
    res.status(201).json(out);
  } catch (e: any) { res.status(400).json({ error: e.message }); }
});

purchasingRouter.get("/orders", async (_q, res) =>
  res.json(await prisma.purchaseOrder.findMany({ include: { supplier: true, items: true }, orderBy: { createdAt: "desc" }, take: 200 })));

purchasingRouter.post("/orders", async (req, res) => {
  const b = z.object({
    supplierId: z.number().int(), note: z.string().optional(),
    items: z.array(z.object({ partId: z.number().int(), qty: z.number().int().positive(), unitCost: z.number().min(0) })).min(1),
  }).safeParse(req.body);
  if (!b.success) return res.status(400).json(b.error.flatten());
  const { items, ...rest } = b.data;
  res.status(201).json(await prisma.purchaseOrder.create({ data: { ...rest, items: { create: items } }, include: { items: true } }));
});

// استلام الطلبية: يزيد المخزون ويحدّث تكلفة القطعة، ويمكن تسجيلها كمصروف مشتريات
purchasingRouter.post("/orders/:id/receive", async (req, res) => {
  const id = Number(req.params.id);
  const b = z.object({ recordExpense: z.boolean().default(false) }).safeParse(req.body ?? {});
  const po = await prisma.purchaseOrder.findUnique({ where: { id }, include: { items: true } });
  if (!po) return res.status(404).json({ error: "غير موجود" });
  if (po.status !== "ORDERED") return res.status(409).json({ error: "الطلبية ليست بحالة قيد الطلب" });
  await prisma.$transaction(async (tx) => {
    let total = 0;
    for (const it of po.items) {
      await tx.part.update({ where: { id: it.partId }, data: { qty: { increment: it.qty }, costPrice: it.unitCost } });
      await tx.stockMovement.create({ data: { partId: it.partId, type: "IN", qty: it.qty, unitCost: it.unitCost, ref: `PO#${id}` } });
      total += it.qty * Number(it.unitCost);
    }
    await tx.purchaseOrder.update({ where: { id }, data: { status: "RECEIVED", receivedAt: new Date() } });
    if (b.success && b.data.recordExpense) await tx.expense.create({ data: { category: "مشتريات قطع", amount: total, note: `طلبية #${id}` } });
  });
  res.json({ ok: true });
});
