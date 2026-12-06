import { Router } from "express";
import { z } from "zod";
import { prisma } from "./db.js";

export const inventoryRouter = Router();

inventoryRouter.get("/parts", async (req, res) => {
  const q = String(req.query.q ?? "");
  res.json(await prisma.part.findMany({ where: q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { sku: { contains: q, mode: "insensitive" } }] } : {}, orderBy: { name: "asc" }, take: 300 }));
});
inventoryRouter.get("/low-stock", async (_q, res) => {
  res.json(await prisma.$queryRaw`SELECT * FROM "Part" WHERE qty <= "minQty" ORDER BY qty ASC`);
});
inventoryRouter.post("/parts", async (req, res) => {
  const b = z.object({ sku: z.string().min(1), name: z.string().min(1), costPrice: z.number().min(0), salePrice: z.number().min(0), qty: z.number().int().min(0).default(0), minQty: z.number().int().min(0).default(0), supplierId: z.number().int().optional() }).safeParse(req.body);
  if (!b.success) return res.status(400).json(b.error.flatten());
  try { res.status(201).json(await prisma.part.create({ data: b.data })); } catch { res.status(409).json({ error: "الرمز مستخدم مسبقاً" }); }
});
// إدخال بضاعة (شراء) يحدّث الكمية والتكلفة
inventoryRouter.post("/parts/:id/receive", async (req, res) => {
  const b = z.object({ qty: z.number().int().positive(), unitCost: z.number().min(0), ref: z.string().optional() }).safeParse(req.body);
  if (!b.success) return res.status(400).json(b.error.flatten());
  const id = Number(req.params.id);
  const [part] = await prisma.$transaction([
    prisma.part.update({ where: { id }, data: { qty: { increment: b.data.qty }, costPrice: b.data.unitCost } }),
    prisma.stockMovement.create({ data: { partId: id, type: "IN", qty: b.data.qty, unitCost: b.data.unitCost, ref: b.data.ref } }),
  ]);
  res.json(part);
});
inventoryRouter.get("/technicians", async (_q, res) => res.json(await prisma.technician.findMany({ where: { active: true } })));
inventoryRouter.post("/technicians", async (req, res) => {
  const b = z.object({ name: z.string().min(1), phone: z.string().optional() }).safeParse(req.body);
  if (!b.success) return res.status(400).json(b.error.flatten());
  res.status(201).json(await prisma.technician.create({ data: b.data }));
});
