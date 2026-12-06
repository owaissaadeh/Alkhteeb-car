import { Router } from "express";
import { z } from "zod";
import { prisma } from "./db.js";

export const employeesRouter = Router();

const schema = z.object({
  name: z.string().min(1), phone: z.string().optional(), jobTitle: z.string().min(1).default("فني"),
  isTechnician: z.boolean().default(true), baseSalary: z.number().min(0).default(0),
  hireDate: z.coerce.date().optional(), notes: z.string().optional(), active: z.boolean().default(true),
});

employeesRouter.get("/", async (req, res) => {
  const all = req.query.all === "1";
  res.json(await prisma.employee.findMany({ where: all ? {} : { active: true }, orderBy: [{ active: "desc" }, { name: "asc" }] }));
});
employeesRouter.post("/", async (req, res) => {
  const b = schema.safeParse(req.body);
  if (!b.success) return res.status(400).json(b.error.flatten());
  res.status(201).json(await prisma.employee.create({ data: b.data }));
});
employeesRouter.put("/:id", async (req, res) => {
  const b = schema.partial().safeParse(req.body);
  if (!b.success) return res.status(400).json(b.error.flatten());
  res.json(await prisma.employee.update({ where: { id: Number(req.params.id) }, data: b.data }));
});

// صرف راتب: يُسجَّل كمصروف «رواتب» ويدخل في صافي الربح
employeesRouter.post("/:id/pay-salary", async (req, res) => {
  const b = z.object({ amount: z.number().positive().optional(), month: z.string().regex(/^\d{4}-\d{2}$/).optional() }).safeParse(req.body ?? {});
  if (!b.success) return res.status(400).json(b.error.flatten());
  const e = await prisma.employee.findUnique({ where: { id: Number(req.params.id) } });
  if (!e) return res.status(404).json({ error: "غير موجود" });
  const amount = b.data.amount ?? Number(e.baseSalary);
  if (!(amount > 0)) return res.status(400).json({ error: "حدد مبلغ الراتب" });
  const month = b.data.month ?? new Date().toISOString().slice(0, 7);
  const dup = await prisma.expense.findFirst({ where: { category: "رواتب", note: `راتب ${e.name} — ${month}` } });
  if (dup) return res.status(409).json({ error: "صُرف راتب هذا الشهر مسبقاً" });
  res.status(201).json(await prisma.expense.create({ data: { category: "رواتب", amount, note: `راتب ${e.name} — ${month}` } }));
});
