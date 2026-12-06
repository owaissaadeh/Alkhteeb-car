import { Router } from "express";
import { z } from "zod";
import { prisma } from "./db.js";

export const purchasingRouter = Router();

purchasingRouter.get("/suppliers", async (_q, res) => res.json(await prisma.supplier.findMany({ orderBy: { name: "asc" } })));
purchasingRouter.post("/suppliers", async (req, res) => {
  const b = z.object({ name: z.string().min(1), phone: z.string().optional() }).safeParse(req.body);
  if (!b.success) return res.status(400).json(b.error.flatten());
  res.status(201).json(await prisma.supplier.create({ data: b.data }));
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
