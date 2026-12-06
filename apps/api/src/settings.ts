import { Router } from "express";
import { z } from "zod";
import { prisma } from "./db.js";

export const settingsRouter = Router();
const DEFAULTS: Record<string, string> = { monthlyTarget: "5000", shopName: "الخطيب كار" };

export async function getSetting(key: string) {
  return (await prisma.setting.findUnique({ where: { key } }))?.value ?? DEFAULTS[key] ?? "";
}
settingsRouter.get("/", async (_q, res) => {
  const rows = await prisma.setting.findMany();
  res.json({ ...DEFAULTS, ...Object.fromEntries(rows.map((r) => [r.key, r.value])) });
});
settingsRouter.put("/", async (req, res) => {
  const b = z.object({ key: z.enum(["monthlyTarget", "shopName"]), value: z.string().min(1).max(100) }).safeParse(req.body);
  if (!b.success) return res.status(400).json({ error: "إعداد غير صالح" });
  if (b.data.key === "monthlyTarget" && !(Number(b.data.value) > 0)) return res.status(400).json({ error: "الهدف يجب أن يكون رقماً موجباً" });
  await prisma.setting.upsert({ where: { key: b.data.key }, update: { value: b.data.value }, create: b.data });
  res.json({ ok: true });
});
