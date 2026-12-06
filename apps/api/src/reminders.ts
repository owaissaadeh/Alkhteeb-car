import { Router } from "express";
import { prisma } from "./db.js";
import { templates, fill, link } from "./whatsapp.js";

export const remindersRouter = Router();

function whenText(v: { nextServiceDate: Date | null; nextServiceKm: number | null; nextServiceNote: string | null }) {
  const w = [v.nextServiceDate ? `بتاريخ ${v.nextServiceDate.toISOString().slice(0, 10)}` : "", v.nextServiceKm ? `عند عداد ${v.nextServiceKm} كم` : ""].filter(Boolean).join(" أو ");
  return w + (v.nextServiceNote ? ` — ${v.nextServiceNote}` : "");
}

// سيارات حان موعدها: خلال N يوم (افتراضي 14) أو متأخرة، أو العداد اقترب (500 كم)
remindersRouter.get("/", async (req, res) => {
  const T = await templates();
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
    whatsapp: link(v.customer.phone, fill(T.service, { name: v.customer.name, shop: T.shop, car: `${v.make} ${v.model}`, plate: v.plate, when: whenText(v) })),
  })));
});

// تحديد السيارة كـ «تم التذكير/تمت الصيانة» بمسح الموعد
remindersRouter.delete("/:vehicleId", async (req, res) => {
  await prisma.vehicle.update({ where: { id: Number(req.params.vehicleId) }, data: { nextServiceDate: null, nextServiceKm: null, nextServiceNote: null } });
  res.json({ ok: true });
});
