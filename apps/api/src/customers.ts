import { Router } from "express";
import { z } from "zod";
import { prisma } from "./db.js";
import { normDigits } from "./util.js";
import { templates, fill, link, money } from "./whatsapp.js";
import { customerBalance, r3 } from "./accounting.js";
import { num } from "./util.js";

export const customersRouter = Router();

const customerSchema = z.object({
  name: z.string().min(1),
  phone: z.string().min(5),
  phone2: z.string().optional(),
  address: z.string().optional(),
  notes: z.string().optional(),
  marketingOptOut: z.boolean().optional(),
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

// بحث الاستقبال: رقم هاتف (بأي تنسيق) أو رقم لوحة أو اسم -> العملاء مع سياراتهم ورصيدهم
customersRouter.get("/lookup", async (req, res) => {
  const raw = normDigits(String(req.query.q ?? "").trim());
  if (raw.length < 2) return res.json([]);
  const digits = raw.replace(/\D/g, "");
  const plate = raw.replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();
  // رقم الهاتف الأردني: 0791234567 / +962791234567 / 791234567 كلها تتطابق على آخر 9 خانات
  const phoneKey = digits.length >= 5 ? digits.replace(/^(00)?962/, "").replace(/^0/, "") : "";
  const ids = await prisma.$queryRaw<{ id: number }[]>`
    SELECT DISTINCT c.id FROM "Customer" c
    LEFT JOIN "Vehicle" v ON v."customerId" = c.id
    WHERE (${phoneKey} <> '' AND (regexp_replace(c.phone, '\D', '', 'g') LIKE '%' || ${phoneKey} || '%'
                               OR regexp_replace(coalesce(c.phone2, ''), '\D', '', 'g') LIKE '%' || ${phoneKey} || '%'))
       OR (${plate} <> '' AND lower(regexp_replace(v.plate, '[^[:alnum:]]', '', 'g')) LIKE '%' || ${plate} || '%')
       OR c.name ILIKE '%' || ${raw} || '%'
    LIMIT 20`;
  const list = await prisma.customer.findMany({ where: { id: { in: ids.map((r) => r.id) } }, include: { vehicles: true } });
  const out = [];
  for (const c of list) out.push({ ...c, balance: await customerBalance(c.id) });
  res.json(out);
});

// سيارة واحدة مع صاحبها ورصيده وآخر زياراتها (شاشة استقبال أمر العمل)
customersRouter.get("/vehicles/:id", async (req, res) => {
  const v = await prisma.vehicle.findUnique({
    where: { id: Number(req.params.id) },
    include: { customer: true, workOrders: { orderBy: { openedAt: "desc" }, take: 3, include: { labor: { select: { description: true } } } } },
  });
  if (!v) return res.status(404).json({ error: "السيارة غير موجودة" });
  res.json({ ...v, balance: await customerBalance(v.customerId) });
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
// كشف حساب العميل: فواتير (مدين) ودفعات ومرتجعات (دائن) برصيد جارٍ، مع رصيد افتتاحي قبل بداية الفترة
customersRouter.get("/:id/statement", async (req, res) => {
  const id = Number(req.params.id);
  const c = await prisma.customer.findUnique({ where: { id } });
  if (!c) return res.status(404).json({ error: "غير موجود" });
  const from = req.query.from ? new Date(String(req.query.from)) : new Date(0);
  const to = req.query.to ? new Date(String(req.query.to) + "T23:59:59.999") : new Date();
  const [inv, pay, cn] = await Promise.all([
    prisma.invoice.findMany({ where: { customerId: id }, select: { id: true, issuedAt: true, total: true } }),
    prisma.payment.findMany({ where: { customerId: id }, select: { id: true, paidAt: true, amount: true, method: true, note: true } }),
    prisma.creditNote.findMany({ where: { customerId: id }, select: { id: true, issuedAt: true, total: true } }),
  ]);
  const all = [
    ...inv.map((i) => ({ at: i.issuedAt, type: "فاتورة", ref: `#${i.id}`, debit: num(i.total), credit: 0 })),
    ...pay.map((p) => ({ at: p.paidAt, type: "دفعة", ref: p.note ?? p.method, debit: 0, credit: num(p.amount) })),
    ...cn.map((n) => ({ at: n.issuedAt, type: "مرتجع", ref: `إشعار دائن #${n.id}`, debit: 0, credit: num(n.total) })),
  ].sort((a, b) => a.at.getTime() - b.at.getTime());
  let bal = num(c.openingBalance);
  for (const r of all) if (r.at < from) bal = r3(bal + r.debit - r.credit);
  const opening = bal;
  const rows = all.filter((r) => r.at >= from && r.at <= to).map((r) => ({ ...r, balance: (bal = r3(bal + r.debit - r.credit)) }));
  const T = await templates();
  const whatsapp = bal > 0.0005 ? link(c.phone, fill(T.debt, { name: c.name, shop: T.shop, balance: money(bal) })) : null;
  res.json({ customer: { id: c.id, name: c.name, phone: c.phone }, opening, rows, balance: bal, whatsapp });
});

customersRouter.get("/:id", async (req, res) => {
  const id = Number(req.params.id);
  const c = await prisma.customer.findUnique({
    where: { id },
    include: { vehicles: { include: { workOrders: { orderBy: { openedAt: "desc" } } } }, invoices: true, payments: { orderBy: { paidAt: "desc" } } },
  });
  if (!c) return res.status(404).json({ error: "غير موجود" });
  const balance = await customerBalance(id);
  const T = await templates();
  res.json({ ...c, balance, whatsapp: balance > 0.0005 ? link(c.phone, fill(T.debt, { name: c.name, shop: T.shop, balance: money(balance) })) : null });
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
