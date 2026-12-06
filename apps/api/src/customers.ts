import { Router } from "express";
import { z } from "zod";
import { prisma } from "./db.js";

export const customersRouter = Router();

const customerSchema = z.object({
  name: z.string().min(1),
  phone: z.string().min(5),
  phone2: z.string().optional(),
  address: z.string().optional(),
  notes: z.string().optional(),
});

const vehicleSchema = z.object({
  plate: z.string().min(1),
  vin: z.string().optional(),
  make: z.string().min(1),
  model: z.string().min(1),
  year: z.number().int().optional(),
  color: z.string().optional(),
  km: z.number().int().optional(),
});

customersRouter.get("/", async (req, res) => {
  const q = String(req.query.q ?? "");
  const list = await prisma.customer.findMany({
    where: q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { phone: { contains: q } }, { vehicles: { some: { plate: { contains: q, mode: "insensitive" } } } }] } : {},
    include: { vehicles: true },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  res.json(list);
});

// ملف العميل: سياراته + رصيده (فواتير - دفعات)
customersRouter.get("/:id", async (req, res) => {
  const id = Number(req.params.id);
  const c = await prisma.customer.findUnique({
    where: { id },
    include: { vehicles: { include: { workOrders: { orderBy: { openedAt: "desc" } } } }, invoices: true, payments: { orderBy: { paidAt: "desc" } } },
  });
  if (!c) return res.status(404).json({ error: "غير موجود" });
  const invoiced = c.invoices.reduce((s, i) => s + Number(i.total) - Number(i.discount) + Number(i.tax), 0);
  const paid = c.payments.reduce((s, p) => s + Number(p.amount), 0);
  res.json({ ...c, balance: invoiced - paid });
});

customersRouter.post("/", async (req, res) => {
  const b = customerSchema.safeParse(req.body);
  if (!b.success) return res.status(400).json(b.error.flatten());
  res.status(201).json(await prisma.customer.create({ data: b.data }));
});

customersRouter.put("/:id", async (req, res) => {
  const b = customerSchema.partial().safeParse(req.body);
  if (!b.success) return res.status(400).json(b.error.flatten());
  res.json(await prisma.customer.update({ where: { id: Number(req.params.id) }, data: b.data }));
});

customersRouter.post("/:id/vehicles", async (req, res) => {
  const b = vehicleSchema.safeParse(req.body);
  if (!b.success) return res.status(400).json(b.error.flatten());
  try {
    res.status(201).json(await prisma.vehicle.create({ data: { ...b.data, customerId: Number(req.params.id) } }));
  } catch {
    res.status(409).json({ error: "رقم اللوحة مسجل مسبقاً" });
  }
});
