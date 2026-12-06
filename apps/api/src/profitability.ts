import { Router } from "express";
import * as XLSX from "xlsx";
import { prisma } from "./db.js";
import { num } from "./util.js";
import { r3, creditNotesInRange, balancesMap } from "./accounting.js";
import { getSetting } from "./settings.js";
import { fill, link, validPhone, money } from "./whatsapp.js";

export const profitabilityRouter = Router();
export const ownerRouter = Router();

const range = (q: any) => {
  const to = q.to ? new Date(String(q.to)) : new Date();
  const from = q.from ? new Date(String(q.from)) : new Date(to.getFullYear(), to.getMonth(), 1);
  to.setHours(23, 59, 59, 999);
  return { from, to };
};
const norm = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();
type Acc = { label: string; revenue: number; partsCost: number; laborCost: number; count: number; commission: number };

// ربحية بحسب service | make | customer | technician. مجموعها يطابق الربح الإجمالي في /reports/dashboard
// الإيراد = صافي المبيعات بعد الخصم وقبل الضريبة موزَّعاً على البنود بنسبة سعرها، ناقص المرتجعات (مقيَّسة لتطابق إشعارات الدائن)
profitabilityRouter.get("/", async (req, res) => {
  const by = String(req.query.by ?? "service");
  if (!["service", "make", "customer", "technician"].includes(by)) return res.status(400).json({ error: "by يجب أن يكون service أو make أو customer أو technician" });
  const { from, to } = range(req.query);
  const invoices = await prisma.invoice.findMany({ where: { issuedAt: { gte: from, lte: to } }, include: { workOrder: { include: { vehicle: { include: { customer: true } }, labor: { include: { technician: true } }, parts: { include: { part: true } } } } } });
  const acc = new Map<string, Acc>();
  const bump = (key: string, label: string, d: Partial<Acc>) => {
    const a = acc.get(key) ?? { label, revenue: 0, partsCost: 0, laborCost: 0, count: 0, commission: 0 }; acc.set(key, a);
    for (const k of ["revenue", "partsCost", "laborCost", "count", "commission"] as const) a[k] += d[k] ?? 0;
  };
  const dim = (inv: any, kind: "LABOR" | "PART", line: any): [string, string] => {
    const wo = inv.workOrder;
    if (by === "make") return [norm(wo.vehicle.make), wo.vehicle.make];
    if (by === "customer") return ["c" + wo.vehicle.customerId, wo.vehicle.customer.name];
    if (by === "technician") return kind === "LABOR" && line.technician ? ["e" + line.technician.id, line.technician.name] : ["none", kind === "LABOR" ? "غير محدد" : "قطع الغيار (بدون فني)"];
    return kind === "LABOR" ? [norm(line.description), line.description.trim()] : ["parts", "قطع الغيار"];
  };
  const ratios = new Map<number, number>();
  for (const inv of invoices) {
    const wo = inv.workOrder;
    const gross = wo.labor.reduce((s, l) => s + num(l.price), 0) + wo.parts.reduce((s, p) => s + p.qty * num(p.unitPrice), 0);
    const ratio = gross > 0 ? (num(inv.total) - num(inv.tax)) / gross : 0; ratios.set(inv.id, ratio);
    for (const l of wo.labor) { const [k, n] = dim(inv, "LABOR", l); bump(k, n, { revenue: num(l.price) * ratio, laborCost: num(l.cost), count: 1 }); }
    for (const p of wo.parts) { const [k, n] = dim(inv, "PART", p); bump(k, n, { revenue: p.qty * num(p.unitPrice) * ratio, partsCost: p.qty * num(p.unitCost) }); }
  }
  // مرتجعات
  const notes = await prisma.creditNote.findMany({ where: { issuedAt: { gte: from, lte: to } }, include: { items: true, invoice: { include: { workOrder: { include: { vehicle: { include: { customer: true } }, labor: { include: { technician: true } }, parts: { include: { part: true } } } } } } } });
  for (const n of notes) {
    const sumAmt = n.items.reduce((s, i) => s + num(i.amount), 0), sc = sumAmt > 0 ? num(n.subtotal) / sumAmt : 0;
    const wo = n.invoice.workOrder;
    for (const it of n.items) {
      if (it.kind === "LABOR") { const l = wo.labor.find((x) => x.id === it.laborId); if (!l) continue; const [k, nm] = dim(n.invoice, "LABOR", l); bump(k, nm, { revenue: -num(it.amount) * sc }); }
      else { const p = wo.parts.find((x) => x.id === it.workOrderPartId); if (!p) continue; const [k, nm] = dim(n.invoice, "PART", p); bump(k, nm, { revenue: -num(it.amount) * sc, partsCost: it.restock ? -it.qty * num(p.unitCost) : 0 }); }
    }
  }
  const rows = [...acc.entries()].map(([key, a]) => {
    const profit = a.revenue - a.partsCost - a.laborCost;
    return { key, label: a.label, count: a.count, revenue: r3(a.revenue), partsCost: r3(a.partsCost), laborCost: r3(a.laborCost), profit: r3(profit), margin: a.revenue > 0.0005 ? Math.round((profit / a.revenue) * 1000) / 10 : null };
  }).sort((a, b) => b.profit - a.profit);
  const tot = rows.reduce((t, r) => ({ revenue: t.revenue + r.revenue, partsCost: t.partsCost + r.partsCost, laborCost: t.laborCost + r.laborCost, profit: t.profit + r.profit }), { revenue: 0, partsCost: 0, laborCost: 0, profit: 0 });
  const totals = { revenue: r3(tot.revenue), partsCost: r3(tot.partsCost), laborCost: r3(tot.laborCost), profit: r3(tot.profit) };

  if (req.query.format === "xlsx") {
    const head = ["البند", "عدد الإجراءات", "الإيراد", "تكلفة القطع", "تكلفة الأجور", "الربح", "الهامش %"];
    const aoa = [head, ...rows.map((r) => [r.label, r.count, r.revenue, r.partsCost, r.laborCost, r.profit, r.margin ?? ""]), ["الإجمالي", "", totals.revenue, totals.partsCost, totals.laborCost, totals.profit, ""]];
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), "الربحية");
    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename="profitability-${by}.xlsx"`);
    return res.send(buf);
  }
  res.json({ by, from, to, rows, totals });
});

// ملخص المالك اليومي + نص جاهز + رابط واتساب لرقم المالك (نصف تلقائي)
ownerRouter.get("/summary", async (req, res) => {
  const day = req.query.date ? new Date(String(req.query.date) + "T00:00:00") : new Date();
  if (isNaN(day.getTime())) return res.status(400).json({ error: "تاريخ غير صحيح" });
  const from = new Date(day.getFullYear(), day.getMonth(), day.getDate()), to = new Date(from.getTime() + 86400000);
  const [inv, pay, exp, cns, open, ready, cheques, parts, bm] = await Promise.all([
    prisma.invoice.aggregate({ where: { issuedAt: { gte: from, lt: to } }, _sum: { total: true, tax: true }, _count: true }),
    prisma.payment.aggregate({ where: { paidAt: { gte: from, lt: to } }, _sum: { amount: true } }),
    prisma.expense.findMany({ where: { at: { gte: from, lt: to }, category: { not: "مشتريات قطع" } } }),
    creditNotesInRange(from, to),
    prisma.workOrder.count({ where: { status: { in: ["OPEN", "IN_PROGRESS"] } } }),
    prisma.workOrder.count({ where: { status: "DONE", readyNotifiedAt: null } }),
    prisma.cheque.findMany({ where: { status: "PENDING", dueDate: { lte: new Date(to.getTime() + 6 * 86400000) } } }),
    prisma.part.findMany({ select: { qty: true, minQty: true } }),
    balancesMap(),
  ]);
  const sales = r3(num(inv._sum.total) - num(inv._sum.tax) - cns.reduce((s, c) => s + c.subtotal, 0));
  const collected = r3(num(pay._sum.amount)), expenses = r3(exp.reduce((s, e) => s + num(e.amount), 0));
  let receivables = 0; for (const b of bm.values()) if (b > 0) receivables += b;
  const chIn = cheques.filter((c) => c.direction === "IN"), chOut = cheques.filter((c) => c.direction === "OUT");
  const lowStock = parts.filter((p) => p.qty <= p.minQty).length;
  const s = {
    date: from.toISOString().slice(0, 10), invoices: inv._count, sales, collected, expenses, net: r3(collected - expenses),
    openOrders: open, readyNotNotified: ready, receivables: r3(receivables), lowStock,
    chequesDue: { in: { count: chIn.length, amount: r3(chIn.reduce((a, c) => a + num(c.amount), 0)) }, out: { count: chOut.length, amount: r3(chOut.reduce((a, c) => a + num(c.amount), 0)) } },
  };
  const shop = await getSetting("shopName"), ownerPhone = await getSetting("ownerPhone");
  const text = [`ملخص ${shop} — ${s.date}`, `المبيعات (قبل الضريبة): ${money(s.sales)} د.أ (${s.invoices} فاتورة)`, `المقبوض: ${money(s.collected)} د.أ`, `المصاريف: ${money(s.expenses)} د.أ`, `صافي النقد: ${money(s.net)} د.أ`, `سيارات قيد العمل: ${s.openOrders} | جاهزة لم يُبلَّغ أصحابها: ${s.readyNotNotified}`, `ذمم العملاء: ${money(s.receivables)} د.أ`, `شيكات مستحقة خلال 7 أيام — وارد: ${s.chequesDue.in.count} (${money(s.chequesDue.in.amount)}) / صادر: ${s.chequesDue.out.count} (${money(s.chequesDue.out.amount)})`, `قطع تحت الحد الأدنى: ${s.lowStock}`].join("\n");
  res.json({ ...s, text, whatsapp: validPhone(ownerPhone) ? link(ownerPhone, text) : null, needsPhone: !validPhone(ownerPhone) });
});
