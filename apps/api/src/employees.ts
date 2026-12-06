import { Router } from "express";
import { z } from "zod";
import { prisma } from "./db.js";

export const employeesRouter = Router();

const schema = z.object({
  name: z.string().min(1), phone: z.string().optional(), jobTitle: z.string().min(1).default("فني"),
  isTechnician: z.boolean().default(true), baseSalary: z.number().min(0).default(0), commissionRate: z.number().min(0).max(100).default(0),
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
