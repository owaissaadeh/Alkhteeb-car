import { Router } from "express";
import { z } from "zod";
import { prisma } from "./db.js";
import { balancesMap, spendMap } from "./accounting.js";
import { loyaltyCfg } from "./loyalty.js";
import { allSettings } from "./settings.js";
import { fill, link, validPhone, money } from "./whatsapp.js";

export const campaignsRouter = Router();

const segSchema = z.object({
  inactiveDays: z.number().int().min(1).optional(), // زار سابقاً ولم يزر منذ N يوماً
  hasDebt: z.boolean().optional(), vip: z.boolean().optional(),
  make: z.string().min(1).optional(), serviceDueDays: z.number().int().min(1).optional(),
});
type Seg = z.infer<typeof segSchema>;

// يحلّل الشريحة: يستبعد من رفض التسويق ومن لا يملك رقماً صالحاً، والفلاتر المتعددة تُجمع بـ AND
async function resolve(seg: Seg) {
  const [custs, bm, sm, cfg, lastInv] = await Promise.all([
    prisma.customer.findMany({ where: { marketingOptOut: false }, include: { vehicles: true } }),
    balancesMap(), spendMap(), loyaltyCfg(),
    prisma.invoice.groupBy({ by: ["customerId"], _max: { issuedAt: true } }),
  ]);
  const last = new Map(lastInv.map((x) => [x.customerId, x._max.issuedAt]));
  const now = Date.now();
  return custs.filter((c) => {
    if (!validPhone(c.phone)) return false;
    if (seg.hasDebt && (bm.get(c.id) ?? 0) <= 0.0005) return false;
    if (seg.vip && (sm.get(c.id) ?? 0) < cfg.vip) return false;
    if (seg.inactiveDays) { const l = last.get(c.id); if (!l || now - l.getTime() < seg.inactiveDays * 86400000) return false; }
    if (seg.make && !c.vehicles.some((v) => v.make.toLowerCase().includes(seg.make!.toLowerCase()))) return false;
    if (seg.serviceDueDays && !c.vehicles.some((v) => v.nextServiceDate && v.nextServiceDate.getTime() <= now + seg.serviceDueDays! * 86400000)) return false;
    return true;
  }).map((c) => ({ id: c.id, name: c.name, phone: c.phone, points: c.loyaltyPoints, balance: bm.get(c.id) ?? 0, car: c.vehicles[0] ? `${c.vehicles[0].make} ${c.vehicles[0].model}` : "", plate: c.vehicles[0]?.plate ?? "" }));
}

campaignsRouter.post("/preview", async (req, res) => {
  const b = z.object({ segment: segSchema }).safeParse(req.body);
  if (!b.success) return res.status(400).json(b.error.flatten());
  const list = await resolve(b.data.segment);
  res.json({ count: list.length, sample: list.slice(0, 5).map((c) => c.name) });
});

campaignsRouter.post("/", async (req, res) => {
  const b = z.object({ name: z.string().min(1), template: z.string().min(3), segment: segSchema }).safeParse(req.body);
  if (!b.success) return res.status(400).json(b.error.flatten());
  const list = await resolve(b.data.segment);
  if (list.length === 0) return res.status(400).json({ error: "لا يوجد عملاء مطابقون لهذه الشريحة" });
  const c = await prisma.campaign.create({ data: { name: b.data.name, template: b.data.template, segment: b.data.segment as any, messages: { create: list.map((x) => ({ customerId: x.id })) } } });
  res.status(201).json({ id: c.id, count: list.length });
});

campaignsRouter.get("/", async (_q, res) => {
  const cs = await prisma.campaign.findMany({ orderBy: { createdAt: "desc" }, take: 50, include: { messages: { select: { status: true } } } });
  res.json(cs.map((c) => ({ id: c.id, name: c.name, createdAt: c.createdAt, total: c.messages.length, sent: c.messages.filter((m) => m.status === "SENT").length, skipped: c.messages.filter((m) => m.status === "SKIPPED").length })));
});

campaignsRouter.get("/:id", async (req, res) => {
  const c = await prisma.campaign.findUnique({ where: { id: Number(req.params.id) }, include: { messages: { include: { customer: { include: { vehicles: true } } }, orderBy: { id: "asc" } } } });
  if (!c) return res.status(404).json({ error: "غير موجودة" });
  const [bm, s] = await Promise.all([balancesMap(), allSettings()]);
  res.json({
    id: c.id, name: c.name, template: c.template, segment: c.segment,
    messages: c.messages.map((m) => {
      const v = m.customer.vehicles[0];
      const text = fill(c.template, { name: m.customer.name, shop: s.shopName, balance: money(Math.max(0, bm.get(m.customerId) ?? 0)), points: m.customer.loyaltyPoints, car: v ? `${v.make} ${v.model}` : "", plate: v?.plate ?? "" });
      return { id: m.id, status: m.status, customer: m.customer.name, phone: m.customer.phone, optedOut: m.customer.marketingOptOut, whatsapp: link(m.customer.phone, text), text };
    }),
  });
});

campaignsRouter.post("/messages/:id", async (req, res) => {
  const b = z.object({ status: z.enum(["PENDING", "SENT", "SKIPPED"]) }).safeParse(req.body);
  if (!b.success) return res.status(400).json(b.error.flatten());
  res.json(await prisma.campaignMessage.update({ where: { id: Number(req.params.id) }, data: { status: b.data.status, sentAt: b.data.status === "SENT" ? new Date() : null } }));
});

campaignsRouter.delete("/:id", async (req, res) => { await prisma.campaign.deleteMany({ where: { id: Number(req.params.id) } }); res.json({ ok: true }); });
