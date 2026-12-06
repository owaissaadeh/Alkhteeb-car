import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "./db.js";

export const usersRouter = Router();
const sel = { id: true, name: true, email: true, role: true };

usersRouter.get("/", async (_q, res) => res.json(await prisma.user.findMany({ select: sel })));
usersRouter.post("/", async (req, res) => {
  const b = z.object({ name: z.string().min(1), email: z.string().email(), password: z.string().min(8), role: z.enum(["OWNER", "ACCOUNTANT", "TECHNICIAN", "RECEPTION"]) }).safeParse(req.body);
  if (!b.success) return res.status(400).json(b.error.flatten());
  try { res.status(201).json(await prisma.user.create({ data: { ...b.data, password: await bcrypt.hash(b.data.password, 10) }, select: sel })); }
  catch { res.status(409).json({ error: "البريد مستخدم" }); }
});
usersRouter.patch("/:id/password", async (req, res) => {
  const b = z.object({ password: z.string().min(8) }).safeParse(req.body);
  if (!b.success) return res.status(400).json({ error: "كلمة المرور 8 أحرف على الأقل" });
  await prisma.user.update({ where: { id: Number(req.params.id) }, data: { password: await bcrypt.hash(b.data.password, 10) } });
  res.json({ ok: true });
});
usersRouter.delete("/:id", async (req, res) => {
  if (Number(req.params.id) === (req as any).user.id) return res.status(400).json({ error: "لا يمكن حذف حسابك" });
  await prisma.user.delete({ where: { id: Number(req.params.id) } });
  res.json({ ok: true });
});
