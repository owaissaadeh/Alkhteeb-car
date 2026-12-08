import { Router } from "express";
import { z } from "zod";
import { prisma } from "./db.js";
import { invoiceTotal, r3, customerBalance } from "./accounting.js";
import { loyaltyCfg } from "./loyalty.js";
import { templates, fill, link, validPhone, money } from "./whatsapp.js";
import { num } from "./util.js";

export const workOrdersRouter = Router();

const woSchema = z.object({
  vehicleId: z.number().int(),
  complaint: z.string().optional(),
  diagnosis: z.string().optional(),
  kmIn: z.number().int().optional(),
  nextServiceInMonths: z.number().int().min(1).max(36).optional(),
  nextServiceKm: z.number().int().optional(),
  nextServiceNote: z.string().optional(),
  // الإجراءات: ماذا تم + الفني الذي قام به
  labor: z.array(z.object({
    description: z.string().min(1),
    technicianId: z.number().int().optional(),
    hours: z.number().default(1),
    price: z.number().min(0),
    cost: z.number().min(0).default(0),
  })).default([]),
  // القطع المستخدمة (تُخصم من المخزون)
  parts: z.array(z.object({ partId: z.number().int(), qty: z.number().int().positive(), unitPrice: z.number().min(0).optional() })).default([]),
});

// القوائم لا تحمل بيانات الفحص الثقيلة؛ تُجلب من /:id/inspection عند الحاجة
const stripInsp = (w: any) => ({ ...w, inspection: w.inspection ? { done: true } : null });
const include = { vehicle: { include: { customer: true } }, labor: { include: { technician: true } }, parts: { include: { part: true } }, invoice: true };

workOrdersRouter.get("/", async (req, res) => {
  const where: any = {};
  if (req.query.status) where.status = String(req.query.status);
  if (req.query.vehicleId) where.vehicleId = Number(req.query.vehicleId);
  const list = await prisma.workOrder.findMany({ where, include, orderBy: { openedAt: "desc" }, take: 200 });
  res.json(list.map(stripInsp)); // بدون التوقيع/الصور الثقيلة في القوائم
});

// سيارات جاهزة لم يُبلَّغ أصحابها بعد
workOrdersRouter.get("/ready/pending", async (_q, res) => {
  const list = await prisma.workOrder.findMany({ where: { status: "DONE", readyNotifiedAt: null }, include: { vehicle: { include: { customer: true } } }, orderBy: { closedAt: "desc" }, take: 50 });
  const T = await templates();
  res.json(await Promise.all(list.map(async (w) => {
    const c = w.vehicle.customer, bal = await customerBalance(c.id);
    const text = fill(T.ready, { name: c.name, shop: T.shop, car: `${w.vehicle.make} ${w.vehicle.model}`, plate: w.vehicle.plate, balanceLine: bal > 0.0005 ? `\nالمبلغ المتبقي: ${money(bal)} دينار.` : "" });
    return { id: w.id, customer: c.name, car: `${w.vehicle.make} ${w.vehicle.model}`, plate: w.vehicle.plate, closedAt: w.closedAt, whatsapp: validPhone(c.phone) ? link(c.phone, text) : null };
  })));
});
workOrdersRouter.post("/:id/ready-notified", async (req, res) => {
  const r = await prisma.workOrder.updateMany({ where: { id: Number(req.params.id) }, data: { readyNotifiedAt: new Date() } });
  r.count ? res.json({ ok: true }) : res.status(404).json({ error: "غير موجود" });
});

workOrdersRouter.get("/:id", async (req, res) => {
  const wo = await prisma.workOrder.findUnique({ where: { id: Number(req.params.id) }, include });
  if (!wo) return res.status(404).json({ error: "غير موجود" });
  const laborTotal = wo.labor.reduce((s, l) => s + num(l.price), 0);
  const partsTotal = wo.parts.reduce((s, p) => s + p.qty * num(p.unitPrice), 0);
  const cost = wo.labor.reduce((s, l) => s + num(l.cost), 0) + wo.parts.reduce((s, p) => s + p.qty * num(p.unitCost), 0);
  const T = await templates(); const c = wo.vehicle.customer; const bal = await customerBalance(c.id);
  const readyText = fill(T.ready, { name: c.name, shop: T.shop, car: `${wo.vehicle.make} ${wo.vehicle.model}`, plate: wo.vehicle.plate, balanceLine: bal > 0.0005 ? `\nالمبلغ المتبقي: ${money(bal)} دينار.` : "" });
  res.json({ ...stripInsp(wo), customerBalance: bal, loyaltyPoints: c.loyaltyPoints, readyLink: wo.status === "DONE" && validPhone(c.phone) ? link(c.phone, readyText) : null, totals: { laborTotal, partsTotal, revenue: laborTotal + partsTotal, cost, profit: laborTotal + partsTotal - cost } });
});

// إنشاء أمر عمل كامل بمعاملة واحدة، مع خصم المخزون
workOrdersRouter.post("/", async (req, res) => {
  const b = woSchema.safeParse(req.body);
  if (!b.success) return res.status(400).json(b.error.flatten());
  try {
    const wo = await prisma.$transaction(async (tx) => {
      const created = await tx.workOrder.create({
        data: {
          vehicleId: b.data.vehicleId, complaint: b.data.complaint, diagnosis: b.data.diagnosis, kmIn: b.data.kmIn,
          labor: { create: b.data.labor },
        },
      });
      for (const l of b.data.parts) {
        const part = await tx.part.findUnique({ where: { id: l.partId } });
        if (!part) throw new Error(`قطعة غير موجودة #${l.partId}`);
        if (part.qty < l.qty) throw new Error(`مخزون غير كافٍ: ${part.name} (المتوفر ${part.qty})`);
        await tx.part.update({ where: { id: part.id }, data: { qty: { decrement: l.qty } } });
        await tx.stockMovement.create({ data: { partId: part.id, type: "OUT", qty: l.qty, unitCost: part.costPrice, ref: `WO#${created.id}` } });
        await tx.workOrderPart.create({
          data: { workOrderId: created.id, partId: part.id, qty: l.qty, unitCost: part.costPrice, unitPrice: l.unitPrice ?? part.salePrice },
        });
      }
      const veh: any = {};
      if (b.data.kmIn) veh.km = b.data.kmIn;
      if (b.data.nextServiceInMonths) { const d = new Date(); d.setMonth(d.getMonth() + b.data.nextServiceInMonths); veh.nextServiceDate = d; }
      if (b.data.nextServiceKm) veh.nextServiceKm = b.data.nextServiceKm;
      if (b.data.nextServiceNote) veh.nextServiceNote = b.data.nextServiceNote;
      if (Object.keys(veh).length) await tx.vehicle.update({ where: { id: b.data.vehicleId }, data: veh });
      return created;
    });
    res.status(201).json(wo);
  } catch (e: any) {
    res.status(400).json({ error: e.message });
  }
});

workOrdersRouter.patch("/:id/status", async (req, res) => {
  const b = z.object({ status: z.enum(["ESTIMATE", "OPEN", "IN_PROGRESS", "DONE", "DELIVERED", "CANCELLED"]) }).safeParse(req.body);
  if (!b.success) return res.status(400).json(b.error.flatten());
  const closed = ["DONE", "DELIVERED", "CANCELLED"].includes(b.data.status);
  const id = Number(req.params.id); const cur = await prisma.workOrder.findUnique({ where: { id }, select: { status: true } });
  if (!cur) return res.status(404).json({ error: "غير موجود" });
  res.json(await prisma.workOrder.update({ where: { id }, data: { status: b.data.status, closedAt: closed ? new Date() : null, ...(b.data.status === "DONE" && cur.status !== "DONE" ? { readyNotifiedAt: null } : {}) } }));
});

// إصدار فاتورة من أمر العمل (معاملة واحدة): استبدال نقاط الولاء كخصم + كسب نقاط على الصافي
workOrdersRouter.post("/:id/invoice", async (req, res) => {
  const id = Number(req.params.id);
  const b = z.object({ discount: z.number().min(0).default(0), taxRate: z.number().min(0).max(1).default(0.16), redeemPoints: z.number().int().min(0).default(0) }).safeParse(req.body ?? {});
  if (!b.success) return res.status(400).json(b.error.flatten());
  try {
    const inv = await prisma.$transaction(async (tx) => {
      const wo = await tx.workOrder.findUnique({ where: { id }, include: { vehicle: true, labor: true, parts: true, invoice: true } });
      if (!wo) throw Object.assign(new Error("غير موجود"), { code: 404 });
      if (wo.invoice) throw Object.assign(new Error("تم إصدار فاتورة لهذا الأمر"), { code: 409 });
      const customerId = wo.vehicle.customerId;
      const subtotal = wo.labor.reduce((s, l) => s + num(l.price), 0) + wo.parts.reduce((s, p) => s + p.qty * num(p.unitPrice), 0);
      const cfg = await loyaltyCfg();
      let redeemValue = 0;
      if (b.data.redeemPoints > 0) {
        redeemValue = r3(b.data.redeemPoints * cfg.value);
        if (b.data.discount + redeemValue > subtotal + 0.0005) throw new Error("الخصم (مع قيمة النقاط) يتجاوز قيمة الفاتورة");
        const g = await tx.customer.updateMany({ where: { id: customerId, loyaltyPoints: { gte: b.data.redeemPoints } }, data: { loyaltyPoints: { decrement: b.data.redeemPoints } } });
        if (g.count !== 1) throw new Error("نقاط العميل لا تكفي للاستبدال");
      }
      const discount = r3(b.data.discount + redeemValue);
      if (discount > subtotal + 0.0005) throw new Error("الخصم يتجاوز قيمة الفاتورة");
      const { tax, total } = invoiceTotal(subtotal, discount, b.data.taxRate);
      const earned = Math.max(0, Math.floor((subtotal - discount) * cfg.rate));
      const created = await tx.invoice.create({ data: { workOrderId: id, customerId, total, discount, tax, loyaltyEarned: earned, loyaltyRedeemed: b.data.redeemPoints } });
      if (b.data.redeemPoints > 0) await tx.loyaltyTxn.create({ data: { customerId, points: -b.data.redeemPoints, reason: `استبدال على فاتورة #${created.id}`, invoiceId: created.id } });
      if (earned > 0) { await tx.customer.update({ where: { id: customerId }, data: { loyaltyPoints: { increment: earned } } }); await tx.loyaltyTxn.create({ data: { customerId, points: earned, reason: `كسب من فاتورة #${created.id}`, invoiceId: created.id } }); }
      await tx.workOrder.update({ where: { id }, data: { status: "DONE", closedAt: new Date(), ...(wo.status !== "DONE" ? { readyNotifiedAt: null } : {}) } });
      return created;
    });
    res.status(201).json(inv);
  } catch (e: any) { res.status(e.code === 404 ? 404 : e.code === 409 || e.code === "P2002" ? 409 : 400).json({ error: e.code === "P2002" ? "تم إصدار فاتورة لهذا الأمر" : e.message }); }
});

// بيانات الفاتورة للطباعة
workOrdersRouter.get("/:id/invoice", async (req, res) => {
  const wo = await prisma.workOrder.findUnique({ where: { id: Number(req.params.id) }, include });
  if (!wo?.invoice) return res.status(404).json({ error: "لا توجد فاتورة" });
  const { fiscalXml, ...invoice } = wo.invoice;
  res.json({ invoice, workOrder: wo, shop: { name: process.env.SHOP_NAME ?? "الخطيب كار", taxNumber: process.env.SHOP_TAX_NUMBER ?? "" } });
});
