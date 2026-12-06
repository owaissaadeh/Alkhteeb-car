import { Router } from "express";
import { z } from "zod";
import { prisma } from "./db.js";
import { num } from "./util.js";
import { r3 } from "./accounting.js";

export const stockCountRouter = Router();

stockCountRouter.get("/", async (_q, res) => {
  const cs = await prisma.stockCount.findMany({ orderBy: { id: "desc" }, take: 30, include: { lines: { select: { countedQty: true } } } });
  res.json(cs.map((c) => ({ id: c.id, status: c.status, createdAt: c.createdAt, postedAt: c.postedAt, diffValue: num(c.diffValue), lines: c.lines.length, counted: c.lines.filter((l) => l.countedQty !== null).length })));
});
// فتح جرد: لقطة بكميات النظام. جرد واحد مفتوح فقط
stockCountRouter.post("/", async (req, res) => {
  const open = await prisma.stockCount.findFirst({ where: { status: "OPEN" } });
  if (open) return res.status(409).json({ error: `يوجد جرد مفتوح (#${open.id}) — أكمله أو ألغه أولاً` });
  const parts = await prisma.part.findMany({ select: { id: true, qty: true } });
  if (!parts.length) return res.status(400).json({ error: "لا توجد قطع في المخزون" });
  const c = await prisma.stockCount.create({ data: { note: req.body?.note ? String(req.body.note) : null, lines: { create: parts.map((p) => ({ partId: p.id, systemQty: p.qty })) } } });
  res.status(201).json({ id: c.id });
});
stockCountRouter.get("/:id", async (req, res) => {
  const c = await prisma.stockCount.findUnique({ where: { id: Number(req.params.id) }, include: { lines: { include: { part: { select: { sku: true, name: true, costPrice: true, qty: true } } }, orderBy: { partId: "asc" } } } });
  if (!c) return res.status(404).json({ error: "غير موجود" });
  res.json({ ...c, diffValue: num(c.diffValue), lines: c.lines.map((l) => ({ id: l.id, partId: l.partId, sku: l.part.sku, name: l.part.name, systemQty: l.systemQty, currentQty: l.part.qty, countedQty: l.countedQty, diff: l.countedQty === null ? null : l.countedQty - l.part.qty, diffValue: l.countedQty === null ? null : r3((l.countedQty - l.part.qty) * num(l.part.costPrice)) })) });
});
// إدخال كميات فعلية (دفعة): لا كميات سالبة أو كسرية
stockCountRouter.put("/:id/lines", async (req, res) => {
  const b = z.object({ lines: z.array(z.object({ lineId: z.number().int(), countedQty: z.number().int().min(0).nullable() })).min(1) }).safeParse(req.body);
  if (!b.success) return res.status(400).json({ error: "الكميات يجب أن تكون أعداداً صحيحة غير سالبة" });
  const id = Number(req.params.id);
  const c = await prisma.stockCount.findUnique({ where: { id } });
  if (!c) return res.status(404).json({ error: "غير موجود" });
  if (c.status !== "OPEN") return res.status(409).json({ error: "الجرد مُرحَّل ولا يمكن تعديله" });
  await prisma.$transaction(b.data.lines.map((l) => prisma.stockCountLine.updateMany({ where: { id: l.lineId, countId: id }, data: { countedQty: l.countedQty } })));
  res.json({ ok: true });
});
// ترحيل: الفرق يُحسب على الكمية الحالية (قد تتحرك أثناء الجرد) وتُنشأ حركة ADJUST بالفرق
stockCountRouter.post("/:id/post", async (req, res) => {
  const id = Number(req.params.id);
  try {
    const out = await prisma.$transaction(async (tx) => {
      const g = await tx.stockCount.updateMany({ where: { id, status: "OPEN" }, data: { status: "POSTED", postedAt: new Date() } });
      if (g.count !== 1) throw Object.assign(new Error("الجرد غير موجود أو مُرحَّل مسبقاً"), { code: 409 });
      const lines = await tx.stockCountLine.findMany({ where: { countId: id, countedQty: { not: null } }, include: { part: true } });
      let diffValue = 0, changed = 0;
      for (const l of lines) {
        const delta = l.countedQty! - l.part.qty;
        if (delta === 0) continue;
        const u = await tx.part.updateMany({ where: { id: l.partId, qty: l.part.qty }, data: { qty: l.countedQty! } });
        if (u.count !== 1) throw new Error(`تغيّرت كمية «${l.part.name}» أثناء الترحيل، أعد المحاولة`);
        await tx.stockMovement.create({ data: { partId: l.partId, type: "ADJUST", qty: delta, unitCost: l.part.costPrice, ref: `جرد #${id}` } });
        diffValue += delta * num(l.part.costPrice); changed++;
      }
      await tx.stockCount.update({ where: { id }, data: { diffValue: r3(diffValue) } });
      return { adjusted: changed, diffValue: r3(diffValue), uncounted: (await tx.stockCountLine.count({ where: { countId: id, countedQty: null } })) };
    });
    res.json(out);
  } catch (e: any) { res.status(e.code === 409 ? 409 : 400).json({ error: e.message }); }
});
stockCountRouter.delete("/:id", async (req, res) => {
  const r = await prisma.stockCount.deleteMany({ where: { id: Number(req.params.id), status: "OPEN" } });
  r.count ? res.json({ ok: true }) : res.status(409).json({ error: "لا يمكن حذف جرد مُرحَّل أو غير موجود" });
});
