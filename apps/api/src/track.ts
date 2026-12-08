import { Router } from "express";
import { randomBytes } from "crypto";
import { z } from "zod";
import { prisma } from "./db.js";
import { templates } from "./whatsapp.js";

// ===== فحص الاستلام + رابط المتابعة (للموظفين) =====
export const inspectionRouter = Router({ mergeParams: true });

const STATES = ["ok", "warn", "bad"] as const;
const inspectionSchema = z.object({
  items: z.array(z.object({ key: z.string().min(1).max(40), label: z.string().min(1).max(60), state: z.enum(STATES).nullable(), note: z.string().max(200).optional() })).max(40),
  fuel: z.number().int().min(0).max(4).nullable().optional(), // أرباع الخزان 0..4
  km: z.number().int().min(0).max(2_000_000).nullable().optional(),
  notes: z.string().max(1000).optional(),
  signature: z.string().max(80_000).regex(/^data:image\/png;base64,[A-Za-z0-9+/=]+$/).nullable().optional(),
});

inspectionRouter.get("/:id/inspection", async (req, res) => {
  const wo = await prisma.workOrder.findUnique({ where: { id: Number(req.params.id) }, select: { inspection: true, inspectedAt: true } });
  if (!wo) return res.status(404).json({ error: "غير موجود" });
  res.json({ inspection: wo.inspection, inspectedAt: wo.inspectedAt });
});

inspectionRouter.put("/:id/inspection", async (req, res) => {
  const b = inspectionSchema.safeParse(req.body);
  if (!b.success) return res.status(400).json({ error: "بيانات الفحص غير صالحة", details: b.error.flatten() });
  const id = Number(req.params.id);
  const r = await prisma.workOrder.updateMany({ where: { id }, data: { inspection: { ...b.data, byUserId: (req as any).user?.id ?? null }, inspectedAt: new Date(), ...(b.data.km != null ? { kmIn: b.data.km } : {}) } });
  if (!r.count) return res.status(404).json({ error: "غير موجود" });
  res.json({ ok: true });
});

// رابط المتابعة: يُنشأ الرمز عند الطلب الأول (عشوائي 96 بت) ثم يبقى ثابتاً
inspectionRouter.get("/:id/track-link", async (req, res) => {
  const id = Number(req.params.id);
  const wo = await prisma.workOrder.findUnique({ where: { id }, select: { trackToken: true } });
  if (!wo) return res.status(404).json({ error: "غير موجود" });
  let token = wo.trackToken;
  if (!token) {
    token = randomBytes(12).toString("hex");
    const r = await prisma.workOrder.updateMany({ where: { id, trackToken: null }, data: { trackToken: token } });
    if (!r.count) token = (await prisma.workOrder.findUnique({ where: { id }, select: { trackToken: true } }))!.trackToken!; // سباق: رمز آخر أُنشئ للتو
  }
  res.json({ token, path: `/track/${token}` });
});

// ===== صفحة المتابعة العامة (بلا تسجيل دخول، حقول محدودة) =====
export const publicTrackRouter = Router();

const hits = new Map<string, { n: number; t: number }>();
publicTrackRouter.use((req, res, next) => { // تحديد معدل بسيط لكل IP: 60 طلب/دقيقة
  const now = Date.now(), k = req.ip ?? "x", h = hits.get(k);
  if (!h || now - h.t > 60_000) hits.set(k, { n: 1, t: now }); else if (++h.n > 60) return res.status(429).json({ error: "طلبات كثيرة، حاول بعد قليل" });
  if (hits.size > 5000) for (const [kk, v] of hits) if (now - v.t > 60_000) hits.delete(kk);
  next();
});

const tokenOk = (t: string) => /^[a-f0-9]{24}$/.test(t);

publicTrackRouter.get("/:token", async (req, res) => {
  if (!tokenOk(req.params.token)) return res.status(404).json({ error: "الرابط غير صالح" });
  const wo = await prisma.workOrder.findUnique({ where: { trackToken: req.params.token }, include: { vehicle: { include: { customer: true } }, labor: true, invoice: true } });
  if (!wo) return res.status(404).json({ error: "الرابط غير صالح" });
  const T = await templates(); const insp: any = wo.inspection;
  const first = wo.vehicle.customer.name.trim().split(/\s+/)[0];
  res.json({
    shop: T.shop, orderNo: wo.id, status: wo.status, openedAt: wo.openedAt, closedAt: wo.closedAt,
    customer: first, car: `${wo.vehicle.make} ${wo.vehicle.model}`, plate: wo.vehicle.plate,
    work: wo.labor.map((l) => l.description),
    inspection: insp ? { items: insp.items, fuel: insp.fuel ?? null, notes: insp.notes ?? "" } : null,
    rating: wo.rating, ratingComment: wo.ratingComment,
    canRate: wo.rating == null && (wo.status === "DONE" || wo.status === "DELIVERED"),
  });
});

const rateSchema = z.object({ stars: z.number().int().min(1).max(5), comment: z.string().max(500).optional() });
publicTrackRouter.post("/:token/rating", async (req, res) => {
  if (!tokenOk(req.params.token)) return res.status(404).json({ error: "الرابط غير صالح" });
  const b = rateSchema.safeParse(req.body);
  if (!b.success) return res.status(400).json({ error: "التقييم من 1 إلى 5" });
  // مرة واحدة فقط وبعد جاهزية السيارة: تحديث مشروط ذرّياً
  const r = await prisma.workOrder.updateMany({ where: { trackToken: req.params.token, rating: null, status: { in: ["DONE", "DELIVERED"] } }, data: { rating: b.data.stars, ratingComment: b.data.comment?.trim() || null, ratedAt: new Date() } });
  if (!r.count) return res.status(409).json({ error: "لا يمكن التقييم (تم التقييم سابقاً أو السيارة غير جاهزة)" });
  res.json({ ok: true });
});
