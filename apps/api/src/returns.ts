import { Router } from "express";
import { z } from "zod";
import { prisma } from "./db.js";
import { r3 } from "./accounting.js";
import { num } from "./util.js";
import { loyaltyCfg } from "./loyalty.js";

export const returnsRouter = Router();

// البحث عن فاتورة لإرجاع جزء منها: برقمها أو اسم/هاتف العميل أو اللوحة
returnsRouter.get("/invoices", async (req, res) => {
  const q = String(req.query.q ?? "").trim();
  const id = /^\d+$/.test(q) ? Number(q) : undefined;
  const list = await prisma.invoice.findMany({
    where: q ? { OR: [...(id ? [{ id }] : []), { customer: { OR: [{ name: { contains: q, mode: "insensitive" } }, { phone: { contains: q } }] } }, { workOrder: { vehicle: { plate: { contains: q, mode: "insensitive" } } } }] } : {},
    include: { customer: { select: { name: true } }, workOrder: { select: { vehicle: { select: { plate: true, make: true, model: true } } } } },
    orderBy: { issuedAt: "desc" }, take: 30,
  });
  res.json(list.map((i) => ({ id: i.id, issuedAt: i.issuedAt, total: num(i.total), customer: i.customer.name, car: `${i.workOrder.vehicle.make} ${i.workOrder.vehicle.model}`, plate: i.workOrder.vehicle.plate })));
});

// بنود الفاتورة مع المتاح للإرجاع
async function returnable(invoiceId: number) {
  const inv = await prisma.invoice.findUnique({ where: { id: invoiceId }, include: { customer: true, workOrder: { include: { labor: true, parts: { include: { part: true } } } }, creditNotes: { include: { items: true } } } });
  if (!inv) return null;
  const prev = inv.creditNotes.flatMap((n) => n.items);
  const lines = [
    ...inv.workOrder.parts.map((p) => {
      const returned = prev.filter((i) => i.kind === "PART" && i.workOrderPartId === p.id).reduce((s, i) => s + i.qty, 0);
      return { kind: "PART" as const, id: p.id, name: p.part.name, sold: p.qty, returned, available: p.qty - returned, unitPrice: num(p.unitPrice) };
    }),
    ...inv.workOrder.labor.map((l) => {
      const returned = prev.some((i) => i.kind === "LABOR" && i.laborId === l.id) ? 1 : 0;
      return { kind: "LABOR" as const, id: l.id, name: l.description, sold: 1, returned, available: 1 - returned, unitPrice: num(l.price) };
    }),
  ];
  return { inv, lines, prevTotal: inv.creditNotes.reduce((s, n) => s + num(n.total), 0) };
}

returnsRouter.get("/invoices/:id", async (req, res) => {
  const r = await returnable(Number(req.params.id));
  if (!r) return res.status(404).json({ error: "الفاتورة غير موجودة" });
  res.json({ invoice: { id: r.inv.id, total: num(r.inv.total), customer: r.inv.customer.name, issuedAt: r.inv.issuedAt }, lines: r.lines, returnedTotal: r.prevTotal });
});

returnsRouter.get("/", async (_q, res) =>
  res.json(await prisma.creditNote.findMany({ include: { customer: { select: { id: true, name: true } }, items: true }, orderBy: { issuedAt: "desc" }, take: 200 })));

// مرتجع مبيعات + إشعار دائن: المبلغ يُحتسب بنسبة الخصم والضريبة المطبّقَين على الفاتورة الأصلية
returnsRouter.post("/", async (req, res) => {
  const b = z.object({
    invoiceId: z.number().int(), reason: z.string().optional(),
    items: z.array(z.object({ kind: z.enum(["PART", "LABOR"]), id: z.number().int(), qty: z.number().int().positive().default(1), restock: z.boolean().default(true) })).min(1),
  }).safeParse(req.body);
  if (!b.success) return res.status(400).json(b.error.flatten());
  try {
    const cn = await prisma.$transaction(async (tx) => {
      const r = await (async () => {
        const inv = await tx.invoice.findUnique({ where: { id: b.data.invoiceId }, include: { workOrder: { include: { labor: true, parts: true } }, creditNotes: { include: { items: true } } } });
        if (!inv) throw new Error("الفاتورة غير موجودة");
        return inv;
      })();
      const prev = r.creditNotes.flatMap((n) => n.items);
      const gross0 = r.workOrder.labor.reduce((s, l) => s + num(l.price), 0) + r.workOrder.parts.reduce((s, p) => s + p.qty * num(p.unitPrice), 0);
      const ratio = gross0 > 0 ? num(r.discount) / gross0 : 0;
      const netBase = gross0 - num(r.discount);
      const rate = netBase > 0 ? num(r.tax) / netBase : 0;

      let gross = 0; const rows: { kind: string; workOrderPartId?: number; laborId?: number; qty: number; amount: number; restock: boolean; partId?: number; unitCost?: number }[] = [];
      const seen = new Set<string>();
      for (const it of b.data.items) {
        const key = `${it.kind}:${it.id}`; if (seen.has(key)) throw new Error("بند مكرر في الطلب"); seen.add(key);
        if (it.kind === "PART") {
          const p = r.workOrder.parts.find((x) => x.id === it.id); if (!p) throw new Error("القطعة ليست من هذه الفاتورة");
          const returned = prev.filter((i) => i.kind === "PART" && i.workOrderPartId === p.id).reduce((s, i) => s + i.qty, 0);
          if (it.qty > p.qty - returned) throw new Error(`الكمية المرتجعة أكبر من المتاح (${p.qty - returned})`);
          const amount = it.qty * num(p.unitPrice); gross += amount;
          rows.push({ kind: "PART", workOrderPartId: p.id, qty: it.qty, amount, restock: it.restock, partId: p.partId, unitCost: num(p.unitCost) });
        } else {
          const l = r.workOrder.labor.find((x) => x.id === it.id); if (!l) throw new Error("الإجراء ليس من هذه الفاتورة");
          if (prev.some((i) => i.kind === "LABOR" && i.laborId === l.id)) throw new Error("هذا الإجراء مُرتجع مسبقاً");
          gross += num(l.price); rows.push({ kind: "LABOR", laborId: l.id, qty: 1, amount: num(l.price), restock: false });
        }
      }
      const subtotal = r3(gross * (1 - ratio)), tax = r3(subtotal * rate), total = r3(subtotal + tax);
      const prevTotal = r.creditNotes.reduce((s, n) => s + num(n.total), 0);
      if (total <= 0) throw new Error("قيمة المرتجع صفر");
      if (prevTotal + total > num(r.total) + 0.0005) throw new Error("مجموع المرتجعات يتجاوز قيمة الفاتورة");

      const note = await tx.creditNote.create({
        data: { invoiceId: r.id, customerId: r.customerId, subtotal, tax, total, reason: b.data.reason, items: { create: rows.map(({ partId, unitCost, ...x }) => x) } },
      });
      // عكس نقاط الولاء المكتسبة بنسبة المرتجع (لا تتجاوز ما كُسب من الفاتورة ولا رصيد العميل الحالي)
      const cfg = await loyaltyCfg();
      const cust = await tx.customer.findUnique({ where: { id: r.customerId }, select: { loyaltyPoints: true } });
      const already = r.creditNotes.reduce((s, n) => s + n.pointsReversed, 0);
      const rev = Math.max(0, Math.min(Math.floor(subtotal * cfg.rate), r.loyaltyEarned - already, cust?.loyaltyPoints ?? 0));
      if (rev > 0) {
        await tx.customer.update({ where: { id: r.customerId }, data: { loyaltyPoints: { decrement: rev } } });
        await tx.loyaltyTxn.create({ data: { customerId: r.customerId, points: -rev, reason: `عكس نقاط — إشعار دائن #${note.id}`, invoiceId: r.id } });
        await tx.creditNote.update({ where: { id: note.id }, data: { pointsReversed: rev } });
      }
      for (const x of rows) if (x.kind === "PART" && x.restock && x.partId) {
        await tx.part.update({ where: { id: x.partId }, data: { qty: { increment: x.qty } } });
        await tx.stockMovement.create({ data: { partId: x.partId, type: "IN", qty: x.qty, unitCost: x.unitCost, ref: `CN#${note.id}` } });
      }
      return note;
    });
    res.status(201).json(cn);
  } catch (e: any) { res.status(400).json({ error: e.message }); }
});
