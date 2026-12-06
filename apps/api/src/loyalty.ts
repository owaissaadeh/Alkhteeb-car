import { Router } from "express";
import { z } from "zod";
import { prisma } from "./db.js";
import { allSettings } from "./settings.js";
import { spendMap } from "./accounting.js";

export const loyaltyRouter = Router();

export async function loyaltyCfg() {
  const s = await allSettings();
  return { rate: Number(s.loyaltyRate), value: Number(s.loyaltyValue), vip: Number(s.loyaltyVipSpend) };
}

loyaltyRouter.get("/customer/:id", async (req, res) => {
  const id = Number(req.params.id);
  const c = await prisma.customer.findUnique({ where: { id }, select: { loyaltyPoints: true, marketingOptOut: true } });
  if (!c) return res.status(404).json({ error: "غير موجود" });
  const [cfg, spend, txns] = await Promise.all([loyaltyCfg(), spendMap(), prisma.loyaltyTxn.findMany({ where: { customerId: id }, orderBy: { at: "desc" }, take: 30 })]);
  const lifetime = spend.get(id) ?? 0;
  res.json({ points: c.loyaltyPoints, value: Math.round(c.loyaltyPoints * cfg.value * 1000) / 1000, pointValue: cfg.value, rate: cfg.rate, lifetimeSpend: lifetime, vip: lifetime >= cfg.vip, vipThreshold: cfg.vip, txns });
});

// تعديل يدوي للنقاط (المالك فقط) مع سبب إلزامي
loyaltyRouter.post("/adjust", async (req, res) => {
  if ((req as any).user.role !== "OWNER") return res.status(403).json({ error: "ممنوع" });
  const b = z.object({ customerId: z.number().int(), points: z.number().int().refine((n) => n !== 0), reason: z.string().min(2) }).safeParse(req.body);
  if (!b.success) return res.status(400).json({ error: "بيانات غير صحيحة (النقاط والسبب مطلوبان)" });
  try {
    const out = await prisma.$transaction(async (tx) => {
      if (b.data.points < 0) {
        const g = await tx.customer.updateMany({ where: { id: b.data.customerId, loyaltyPoints: { gte: -b.data.points } }, data: { loyaltyPoints: { increment: b.data.points } } });
        if (g.count !== 1) throw new Error("رصيد النقاط لا يكفي للخصم");
      } else await tx.customer.update({ where: { id: b.data.customerId }, data: { loyaltyPoints: { increment: b.data.points } } });
      await tx.loyaltyTxn.create({ data: { customerId: b.data.customerId, points: b.data.points, reason: "تعديل يدوي: " + b.data.reason } });
      return tx.customer.findUnique({ where: { id: b.data.customerId }, select: { loyaltyPoints: true } });
    });
    res.json(out);
  } catch (e: any) { res.status(400).json({ error: e.message }); }
});
