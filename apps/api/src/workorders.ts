import { Router } from "express";
import { z } from "zod";
import { prisma } from "./db.js";
import { invoiceTotal } from "./accounting.js";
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

const include = { vehicle: { include: { customer: true } }, labor: { include: { technician: true } }, parts: { include: { part: true } }, invoice: true };

workOrdersRouter.get("/", async (req, res) => {
  const where: any = {};
  if (req.query.status) where.status = String(req.query.status);
  if (req.query.vehicleId) where.vehicleId = Number(req.query.vehicleId);
  res.json(await prisma.workOrder.findMany({ where, include, orderBy: { openedAt: "desc" }, take: 200 }));
});

workOrdersRouter.get("/:id", async (req, res) => {
  const wo = await prisma.workOrder.findUnique({ where: { id: Number(req.params.id) }, include });
  if (!wo) return res.status(404).json({ error: "غير موجود" });
  const laborTotal = wo.labor.reduce((s, l) => s + num(l.price), 0);
  const partsTotal = wo.parts.reduce((s, p) => s + p.qty * num(p.unitPrice), 0);
  const cost = wo.labor.reduce((s, l) => s + num(l.cost), 0) + wo.parts.reduce((s, p) => s + p.qty * num(p.unitCost), 0);
  res.json({ ...wo, totals: { laborTotal, partsTotal, revenue: laborTotal + partsTotal, cost, profit: laborTotal + partsTotal - cost } });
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
  res.json(await prisma.workOrder.update({ where: { id: Number(req.params.id) }, data: { status: b.data.status, closedAt: closed ? new Date() : null } }));
});

// إصدار فاتورة من أمر العمل
workOrdersRouter.post("/:id/invoice", async (req, res) => {
  const id = Number(req.params.id);
  const b = z.object({ discount: z.number().min(0).default(0), taxRate: z.number().min(0).max(1).default(0.16) }).safeParse(req.body ?? {});
  if (!b.success) return res.status(400).json(b.error.flatten());
  const wo = await prisma.workOrder.findUnique({ where: { id }, include: { vehicle: true, labor: true, parts: true, invoice: true } });
  if (!wo) return res.status(404).json({ error: "غير موجود" });
  if (wo.invoice) return res.status(409).json({ error: "تم إصدار فاتورة لهذا الأمر" });
  const subtotal = wo.labor.reduce((s, l) => s + num(l.price), 0) + wo.parts.reduce((s, p) => s + p.qty * num(p.unitPrice), 0);
  const { tax, total } = invoiceTotal(subtotal, b.data.discount, b.data.taxRate);
  const inv = await prisma.invoice.create({
    data: { workOrderId: id, customerId: wo.vehicle.customerId, total, discount: b.data.discount, tax },
  });
  await prisma.workOrder.update({ where: { id }, data: { status: "DONE", closedAt: new Date() } });
  res.status(201).json(inv);
});

// بيانات الفاتورة للطباعة
workOrdersRouter.get("/:id/invoice", async (req, res) => {
  const wo = await prisma.workOrder.findUnique({ where: { id: Number(req.params.id) }, include });
  if (!wo?.invoice) return res.status(404).json({ error: "لا توجد فاتورة" });
  const { fiscalXml, ...invoice } = wo.invoice;
  res.json({ invoice, workOrder: wo, shop: { name: process.env.SHOP_NAME ?? "الخطيب كار", taxNumber: process.env.SHOP_TAX_NUMBER ?? "" } });
});
