import { Router } from "express";
import { z } from "zod";
import { prisma } from "./db.js";

export const appointmentsRouter = Router();
const include = { customer: { select: { id: true, name: true, phone: true } }, vehicle: { select: { id: true, plate: true, make: true, model: true } }, employee: { select: { id: true, name: true } } };

// ?date=YYYY-MM-DD  -> مواعيد اليوم | ?month=YYYY-MM -> عدد المواعيد لكل يوم + إجمالي المنجز
appointmentsRouter.get("/", async (req, res) => {
  if (req.query.month) {
    const [y, m] = String(req.query.month).split("-").map(Number);
    if (!y || !m) return res.status(400).json({ error: "صيغة الشهر YYYY-MM" });
    const from = new Date(y, m - 1, 1), to = new Date(y, m, 1);
    const rows = await prisma.appointment.findMany({ where: { startsAt: { gte: from, lt: to }, status: { not: "CANCELLED" } }, select: { startsAt: true, status: true } });
    const days: Record<number, number> = {}; let done = 0;
    for (const r of rows) { const d = r.startsAt.getDate(); days[d] = (days[d] ?? 0) + 1; if (r.status === "DONE") done++; }
    return res.json({ days, done, total: rows.length });
  }
  const d = req.query.date ? new Date(String(req.query.date) + "T00:00:00") : new Date(new Date().toDateString());
  const next = new Date(d); next.setDate(d.getDate() + 1);
  res.json(await prisma.appointment.findMany({ where: { startsAt: { gte: d, lt: next } }, include, orderBy: { startsAt: "asc" } }));
});

// أقرب موعد قادم (للوحة التحكم)
appointmentsRouter.get("/next", async (_q, res) =>
  res.json(await prisma.appointment.findFirst({ where: { startsAt: { gte: new Date() }, status: { in: ["PENDING", "CONFIRMED"] } }, include, orderBy: { startsAt: "asc" } })));

const schema = z.object({
  title: z.string().min(1), startsAt: z.coerce.date(), status: z.enum(["PENDING", "CONFIRMED", "DONE", "CANCELLED"]).default("CONFIRMED"),
  customerId: z.number().int().optional(), vehicleId: z.number().int().optional(), employeeId: z.number().int().optional(), note: z.string().optional(),
});
appointmentsRouter.post("/", async (req, res) => {
  const b = schema.safeParse(req.body);
  if (!b.success) return res.status(400).json(b.error.flatten());
  res.status(201).json(await prisma.appointment.create({ data: b.data, include }));
});
appointmentsRouter.patch("/:id", async (req, res) => {
  const b = schema.partial().safeParse(req.body);
  if (!b.success) return res.status(400).json(b.error.flatten());
  res.json(await prisma.appointment.update({ where: { id: Number(req.params.id) }, data: b.data, include }));
});
appointmentsRouter.delete("/:id", async (req, res) => { await prisma.appointment.delete({ where: { id: Number(req.params.id) } }); res.json({ ok: true }); });
