import { Router } from "express";
import { z } from "zod";
import { prisma } from "./db.js";
import { customerBalance, balancesMap } from "./accounting.js";
import { templates, fill, link, money } from "./whatsapp.js";

export const financeRouter = Router();

financeRouter.post("/payments", async (req, res) => {
  const b = z.object({
    customerId: z.number().int(), invoiceId: z.number().int().optional(),
    amount: z.number().positive(), method: z.enum(["CASH", "CARD", "TRANSFER", "CHEQUE"]).default("CASH"), note: z.string().optional(),
  }).safeParse(req.body);
  if (!b.success) return res.status(400).json(b.error.flatten());
  const p = await prisma.payment.create({ data: b.data });
  res.status(201).json({ payment: p, balance: await customerBalance(b.data.customerId) });
});

financeRouter.post("/expenses", async (req, res) => {
  const b = z.object({ category: z.string().min(1), amount: z.number().positive(), note: z.string().optional(), at: z.coerce.date().optional() }).safeParse(req.body);
  if (!b.success) return res.status(400).json(b.error.flatten());
  res.status(201).json(await prisma.expense.create({ data: b.data }));
});
financeRouter.get("/expenses", async (_q, res) => res.json(await prisma.expense.findMany({ orderBy: { at: "desc" }, take: 300 })));

// العملاء المدينون + رابط واتساب جاهز لكل واحد
financeRouter.get("/debtors", async (_q, res) => {
  const customers = await prisma.customer.findMany({ select: { id: true, name: true, phone: true } });
  const T = await templates(); const out = []; const bm = await balancesMap();
  for (const c of customers) {
    const balance = bm.get(c.id) ?? 0;
    if (balance > 0.0005) out.push({ ...c, balance, whatsapp: link(c.phone, fill(T.debt, { name: c.name, shop: T.shop, balance: money(balance) })) });
  }
  res.json(out.sort((a, b) => b.balance - a.balance));
});

// سند قبض للطباعة
financeRouter.get("/payments/:id", async (req, res) => {
  const p = await prisma.payment.findUnique({ where: { id: Number(req.params.id) }, include: { customer: true, invoice: true } });
  if (!p) return res.status(404).json({ error: "غير موجود" });
  // الرصيد بعد هذه الدفعة = الحالي + الدفعات اللاحقة
  const later = await prisma.payment.aggregate({ where: { customerId: p.customerId, OR: [{ paidAt: { gt: p.paidAt } }, { paidAt: p.paidAt, id: { gt: p.id } }] }, _sum: { amount: true } });
  const balanceAfter = (await customerBalance(p.customerId)) + Number(later._sum.amount ?? 0);
  res.json({ payment: p, balanceAfter, shop: { name: process.env.SHOP_NAME ?? "الخطيب كار", taxNumber: process.env.SHOP_TAX_NUMBER ?? "" } });
});
