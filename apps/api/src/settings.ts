import { Router } from "express";
import { z } from "zod";
import { prisma } from "./db.js";

export const settingsRouter = Router();

// القوالب تدعم المتغيرات بين أقواس: {name} {shop} {balance} {car} {plate} {when} {points} {balanceLine}
export const DEFAULTS: Record<string, string> = {
  monthlyTarget: "5000", shopName: "الخطيب كار", ownerPhone: "",
  workStart: "09:00", salaryDayDivisor: "30",
  loyaltyRate: "1", loyaltyValue: "0.01", loyaltyVipSpend: "1000",
  tplReady: "مرحباً {name}،\nسيارتكم {car} ({plate}) جاهزة للاستلام من {shop}.{balanceLine}\nنتشرف بزيارتكم.",
  tplDebt: "مرحباً {name}،\nتذكير من {shop}: المبلغ المتبقي عليكم {balance} دينار أردني.\nنرجو التكرم بالتسديد، وشكراً لثقتكم.",
  tplService: "مرحباً {name}،\nتذكير من {shop}: حان موعد الصيانة الدورية لسيارتكم {car} ({plate}) {when}.\nللحجز يرجى التواصل معنا، وشكراً.",
};
const NUMERIC = new Set(["monthlyTarget", "loyaltyRate", "loyaltyValue", "loyaltyVipSpend", "salaryDayDivisor"]);

export async function allSettings(): Promise<Record<string, string>> {
  const rows = await prisma.setting.findMany();
  return { ...DEFAULTS, ...Object.fromEntries(rows.map((r) => [r.key, r.value])) };
}
export async function getSetting(key: string) { return (await allSettings())[key] ?? ""; }

settingsRouter.get("/", async (_q, res) => res.json(await allSettings()));
settingsRouter.put("/", async (req, res) => {
  const b = z.object({ key: z.string().refine((k) => k in DEFAULTS, "إعداد غير معروف"), value: z.string().max(1000) }).safeParse(req.body);
  if (!b.success) return res.status(400).json({ error: "إعداد غير صالح" });
  const { key, value } = b.data;
  if (key === "workStart" && !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return res.status(400).json({ error: "الصيغة HH:MM" });
  if (NUMERIC.has(key)) { const n = Number(value); if (!(n > 0) || !isFinite(n)) return res.status(400).json({ error: "القيمة يجب أن تكون رقماً موجباً" }); }
  if (key.startsWith("tpl") && !value.trim()) return res.status(400).json({ error: "القالب لا يمكن أن يكون فارغاً" });
  if (key === "shopName" && !value.trim()) return res.status(400).json({ error: "اسم المحل مطلوب" });
  await prisma.setting.upsert({ where: { key }, update: { value }, create: { key, value } });
  res.json({ ok: true });
});
// استعادة القالب الافتراضي
settingsRouter.delete("/:key", async (req, res) => { await prisma.setting.deleteMany({ where: { key: req.params.key } }); res.json({ ok: true }); });
