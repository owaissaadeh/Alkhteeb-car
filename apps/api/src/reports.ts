import { Router } from "express";
import { prisma } from "./db.js";
import { num } from "./util.js";
import { balancesMap, agingFor, creditNotesInRange, r3 } from "./accounting.js";
import { getSetting } from "./settings.js";

export const reportsRouter = Router();

const range = (q: any) => {
  const to = q.to ? new Date(String(q.to)) : new Date();
  const from = q.from ? new Date(String(q.from)) : new Date(to.getFullYear(), to.getMonth(), 1);
  to.setHours(23, 59, 59, 999);
  return { from, to };
};

// لوحة التحكم الشاملة
reportsRouter.get("/dashboard", async (req, res) => {
  const { from, to } = range(req.query);
  const [invoices, payments, expenses, wos, parts, openOrders, customers, vehicles] = await Promise.all([
    prisma.invoice.findMany({ where: { issuedAt: { gte: from, lte: to } }, include: { workOrder: { include: { labor: { include: { technician: true } }, parts: { include: { part: true } } } } } }),
    prisma.payment.aggregate({ where: { paidAt: { gte: from, lte: to } }, _sum: { amount: true } }),
    prisma.expense.findMany({ where: { at: { gte: from, lte: to } } }),
    prisma.workOrder.groupBy({ by: ["status"], _count: true }),
    prisma.part.findMany(),
    prisma.workOrder.count({ where: { status: { in: ["OPEN", "IN_PROGRESS"] } } }),
    prisma.customer.count(),
    prisma.vehicle.count(),
  ]);

  let sales = 0, partsCost = 0, laborCost = 0;
  const byTech: Record<string, { jobs: number; revenue: number }> = {};
  const byPart: Record<string, { qty: number; revenue: number }> = {};
  for (const inv of invoices) {
    sales += num(inv.total) - num(inv.tax);
    for (const l of inv.workOrder.labor) {
      laborCost += num(l.cost);
      const t = l.technician?.name ?? "غير محدد";
      byTech[t] ??= { jobs: 0, revenue: 0 };
      byTech[t].jobs++; byTech[t].revenue += num(l.price);
    }
    for (const p of inv.workOrder.parts) {
      partsCost += p.qty * num(p.unitCost);
      byPart[p.part.name] ??= { qty: 0, revenue: 0 };
      byPart[p.part.name].qty += p.qty; byPart[p.part.name].revenue += p.qty * num(p.unitPrice);
    }
  }
  // شراء القطع أصل مخزني: تكلفته تدخل الأرباح عند استعمال القطعة (partsCost) فلا تُحسب مصروفاً هنا
  const STOCK_PURCHASE = "مشتريات قطع";
  const opEx = expenses.filter((e) => e.category !== STOCK_PURCHASE);
  const cns = await creditNotesInRange(from, new Date(to.getTime() + 1));
  const returnsSub = cns.reduce((a, c) => a + c.subtotal, 0);
  sales -= returnsSub; partsCost -= cns.reduce((a, c) => a + c.partsCostBack, 0);
  const supPaid = await prisma.supplierPayment.aggregate({ where: { paidAt: { gte: from, lte: to } }, _sum: { amount: true } });
  const expTotal = opEx.reduce((s, e) => s + num(e.amount), 0);
  const stockPurchases = expenses.filter((e) => e.category === STOCK_PURCHASE).reduce((s, e) => s + num(e.amount), 0) + num(supPaid._sum.amount);
  const expByCat: Record<string, number> = {};
  for (const e of opEx) expByCat[e.category] = (expByCat[e.category] ?? 0) + num(e.amount);
  const grossProfit = sales - partsCost - laborCost;

  let receivables = 0;
  for (const b of (await balancesMap()).values()) if (b > 0) receivables += b;

  res.json({
    period: { from, to },
    kpi: { sales, collected: num(payments._sum.amount), partsCost, laborCost, grossProfit, expenses: expTotal, netProfit: grossProfit - expTotal, receivables, openOrders, customers, vehicles, stockPurchases, returns: returnsSub },
    stockValue: parts.reduce((s, p) => s + p.qty * num(p.costPrice), 0),
    lowStock: parts.filter((p) => p.qty <= p.minQty).map((p) => ({ id: p.id, name: p.name, qty: p.qty, minQty: p.minQty })),
    ordersByStatus: wos,
    expensesByCategory: expByCat,
    technicians: Object.entries(byTech).map(([name, v]) => ({ name, ...v })).sort((a, b) => b.revenue - a.revenue),
    topParts: Object.entries(byPart).map(([name, v]) => ({ name, ...v })).sort((a, b) => b.revenue - a.revenue).slice(0, 10),
  });
});

// تكلفة وربح كل سيارة
reportsRouter.get("/vehicle/:id", async (req, res) => {
  const v = await prisma.vehicle.findUnique({ where: { id: Number(req.params.id) }, include: { customer: true, workOrders: { include: { labor: { include: { technician: true } }, parts: { include: { part: true } } }, orderBy: { openedAt: "desc" } } } });
  if (!v) return res.status(404).json({ error: "غير موجود" });
  const orders = v.workOrders.map((w) => {
    const revenue = w.labor.reduce((s, l) => s + num(l.price), 0) + w.parts.reduce((s, p) => s + p.qty * num(p.unitPrice), 0);
    const cost = w.labor.reduce((s, l) => s + num(l.cost), 0) + w.parts.reduce((s, p) => s + p.qty * num(p.unitCost), 0);
    return { ...w, revenue, cost, profit: revenue - cost };
  });
  res.json({ vehicle: { ...v, workOrders: undefined }, orders, totals: { revenue: orders.reduce((s, o) => s + o.revenue, 0), cost: orders.reduce((s, o) => s + o.cost, 0), profit: orders.reduce((s, o) => s + o.profit, 0) } });
});

// نظرة عامة شهرية: سلاسل يومية (الشهر الحالي مقابل السابق) + مؤشرات + نسبة الهدف
reportsRouter.get("/overview", async (req, res) => {
  const now = new Date();
  const [y, m] = req.query.month ? String(req.query.month).split("-").map(Number) : [now.getFullYear(), now.getMonth() + 1];
  if (!y || !m || m < 1 || m > 12) return res.status(400).json({ error: "صيغة الشهر YYYY-MM" });
  const cur = { from: new Date(y, m - 1, 1), to: new Date(y, m, 1) };
  const prev = { from: new Date(y, m - 2, 1), to: new Date(y, m - 1, 1) };
  const daysIn = (r: { from: Date; to: Date }) => Math.round((r.to.getTime() - r.from.getTime()) / 86400000);

  const series = async (r: { from: Date; to: Date }) => {
    const inv = await prisma.invoice.findMany({ where: { issuedAt: { gte: r.from, lt: r.to } }, select: { issuedAt: true, total: true, tax: true, workOrder: { select: { vehicle: { select: { customerId: true } } } } } });
    const n = daysIn(r);
    const sales = Array(n).fill(0), count = Array(n).fill(0), custs = new Set<number>();
    for (const i of inv) { const d = i.issuedAt.getDate() - 1; sales[d] += num(i.total) - num(i.tax); count[d]++; custs.add(i.workOrder.vehicle.customerId); }
    for (const cn of await creditNotesInRange(r.from, r.to)) sales[cn.issuedAt.getDate() - 1] -= cn.subtotal;
    const total = sales.reduce((a, b) => a + b, 0), cnt = count.reduce((a, b) => a + b, 0);
    return { sales, ticket: sales.map((s, i) => (count[i] ? s / count[i] : 0)), total, invoices: cnt, avgTicket: cnt ? total / cnt : 0, customersServed: custs.size };
  };
  const [c, p, newCur, newPrev, target] = await Promise.all([
    series(cur), series(prev),
    prisma.customer.count({ where: { createdAt: { gte: cur.from, lt: cur.to } } }),
    prisma.customer.count({ where: { createdAt: { gte: prev.from, lt: prev.to } } }),
    getSetting("monthlyTarget"),
  ]);
  const pct = (a: number, b: number) => (b > 0 ? ((a - b) / b) * 100 : null);
  const rt = await prisma.workOrder.aggregate({ where: { rating: { not: null }, ratedAt: { gte: cur.from, lt: cur.to } }, _avg: { rating: true }, _count: { rating: true } });
  res.json({
    rating: { avg: rt._avg.rating ?? null, count: rt._count.rating },
    month: `${y}-${String(m).padStart(2, "0")}`, daysInMonth: daysIn(cur), target: Number(target),
    current: c, previous: p,
    growth: { sales: pct(c.total, p.total), ticket: pct(c.avgTicket, p.avgTicket), newCustomers: pct(newCur, newPrev), customersServed: pct(c.customersServed, p.customersServed) },
    newCustomers: newCur, targetProgress: Number(target) > 0 ? c.total / Number(target) : 0,
  });
});

// أعمار الذمم: لكل عميل عليه رصيد، وإجمالي الشرائح
reportsRouter.get("/aging", async (_q, res) => {
  const customers = await prisma.customer.findMany({ select: { id: true, name: true, phone: true } });
  const rows = [];
  const tot = { carried: 0, d0_30: 0, d31_60: 0, d61_90: 0, d90: 0, total: 0 };
  for (const c of customers) {
    const a = await agingFor(c.id);
    if (a.total <= 0.0005) continue;
    rows.push({ ...c, ...a });
    for (const k of Object.keys(tot) as (keyof typeof tot)[]) tot[k] = r3(tot[k] + a[k]);
  }
  res.json({ asOf: new Date(), rows: rows.sort((a, b) => b.total - a.total), totals: tot });
});

// تقرير ضريبة المبيعات (مخرجات) ناقص إشعارات الدائن. ضريبة المدخلات غير مسجّلة في النظام حالياً.
reportsRouter.get("/vat", async (req, res) => {
  const { from, to } = range(req.query);
  const [invs, cns] = await Promise.all([
    prisma.invoice.findMany({ where: { issuedAt: { gte: from, lte: to } }, select: { id: true, issuedAt: true, total: true, tax: true, customer: { select: { name: true } } }, orderBy: { issuedAt: "asc" } }),
    creditNotesInRange(from, new Date(to.getTime() + 1)),
  ]);
  const taxable = invs.filter((i) => num(i.tax) > 0), zero = invs.filter((i) => num(i.tax) <= 0);
  const sum = (a: number[]) => r3(a.reduce((x, y) => x + y, 0));
  const taxableSales = sum(taxable.map((i) => num(i.total) - num(i.tax))), zeroSales = sum(zero.map((i) => num(i.total)));
  const outputTax = sum(invs.map((i) => num(i.tax))), cnTax = sum(cns.map((c) => c.tax)), cnBase = sum(cns.map((c) => c.subtotal));
  res.json({
    period: { from, to }, invoices: invs.length, creditNotes: cns.length,
    taxableSales, zeroRatedSales: zeroSales, outputTax, creditNoteBase: cnBase, creditNoteTax: cnTax,
    netTaxableSales: r3(taxableSales - cnBase), netOutputTax: r3(outputTax - cnTax),
    rows: invs.map((i) => ({ id: i.id, issuedAt: i.issuedAt, customer: i.customer.name, base: r3(num(i.total) - num(i.tax)), tax: num(i.tax), total: num(i.total) })),
    note: "ضريبة المدخلات (مشتريات) غير مسجّلة في النظام؛ الرقم أعلاه ضريبة المخرجات الصافية فقط.",
  });
});
