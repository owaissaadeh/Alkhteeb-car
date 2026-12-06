import { Router } from "express";
import { prisma } from "./db.js";
import { toWaNumber } from "./util.js";

export const remindersRouter = Router();

export function serviceWaLink(name: string, phone: string, v: { make: string; model: string; plate: string; nextServiceDate: Date | null; nextServiceKm: number | null; nextServiceNote: string | null }, shop = "الخطيب كار") {
  const when = [v.nextServiceDate ? `بتاريخ ${v.nextServiceDate.toISOString().slice(0, 10)}` : "", v.nextServiceKm ? `عند عداد ${v.nextServiceKm} كم` : ""].filter(Boolean).join(" أو ");
  const msg = `مرحباً ${name}،\nتذكير من ${shop}: حان موعد الصيانة الدورية لسيارتكم ${v.make} ${v.model} (${v.plate}) ${when}${v.nextServiceNote ? ` — ${v.nextServiceNote}` : ""}.\nللحجز يرجى التواصل معنا، وشكراً.`;
  return `https://wa.me/${toWaNumber(phone)}?text=${encodeURIComponent(msg)}`;
}

// سيارات حان موعدها: خلال N يوم (افتراضي 14) أو متأخرة، أو العداد اقترب (500 كم)
remindersRouter.get("/", async (req, res) => {
  const days = Math.min(Number(req.query.days ?? 14) || 14, 365);
  const horizon = new Date(Date.now() + days * 86400_000);
  const list = await prisma.vehicle.findMany({
    where: { OR: [{ nextServiceDate: { lte: horizon } }, { nextServiceKm: { not: null } }] },
    include: { customer: true }, orderBy: { nextServiceDate: "asc" },
  });
  const due = list.filter((v) => (v.nextServiceDate && v.nextServiceDate <= horizon) || (v.nextServiceKm && v.km && v.km >= v.nextServiceKm - 500));
  res.json(due.map((v) => ({
    vehicleId: v.id, plate: v.plate, car: `${v.make} ${v.model}`, customerId: v.customerId, customer: v.customer.name, phone: v.customer.phone,
    km: v.km, nextServiceDate: v.nextServiceDate, nextServiceKm: v.nextServiceKm, note: v.nextServiceNote,
    overdue: !!v.nextServiceDate && v.nextServiceDate < new Date(),
    whatsapp: serviceWaLink(v.customer.name, v.customer.phone, v),
  })));
});

// تحديد السيارة كـ «تم التذكير/تمت الصيانة» بمسح الموعد
remindersRouter.delete("/:vehicleId", async (req, res) => {
  await prisma.vehicle.update({ where: { id: Number(req.params.vehicleId) }, data: { nextServiceDate: null, nextServiceKm: null, nextServiceNote: null } });
  res.json({ ok: true });
});
