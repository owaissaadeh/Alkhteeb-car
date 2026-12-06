import { prisma } from "./db.js";
import { num } from "./util.js";

export const r3 = (n: number) => Math.round(n * 1000) / 1000;

// المتبقي على العميل = رصيد افتتاحي + الفواتير - الدفعات - إشعارات الدائن (المرتجعات)
export async function customerBalance(customerId: number): Promise<number> {
  const [c, inv, pay, cn] = await Promise.all([
    prisma.customer.findUnique({ where: { id: customerId }, select: { openingBalance: true } }),
    prisma.invoice.aggregate({ where: { customerId }, _sum: { total: true } }),
    prisma.payment.aggregate({ where: { customerId }, _sum: { amount: true } }),
    prisma.creditNote.aggregate({ where: { customerId }, _sum: { total: true } }),
  ]);
  return r3(num(c?.openingBalance) + num(inv._sum.total) - num(pay._sum.amount) - num(cn._sum.total));
}

// total في الفاتورة = الصافي النهائي (بعد الخصم ومع الضريبة)
export function invoiceTotal(subtotal: number, discount: number, taxRate: number) {
  const net = subtotal - discount;
  const tax = Math.round(net * taxRate * 1000) / 1000;
  return { tax, total: Math.round((net + tax) * 1000) / 1000 };
}

// أعمار الذمم: الدفعات والمرتجعات تُطبَّق على الأقدم أولاً (الرصيد المرحّل ثم الفواتير بالترتيب)
export type Aging = { carried: number; d0_30: number; d31_60: number; d61_90: number; d90: number; total: number; advance: number };
export async function agingFor(customerId: number, asOf = new Date()): Promise<Aging> {
  const [c, invs, pay, cn] = await Promise.all([
    prisma.customer.findUnique({ where: { id: customerId }, select: { openingBalance: true } }),
    prisma.invoice.findMany({ where: { customerId }, select: { total: true, issuedAt: true }, orderBy: { issuedAt: "asc" } }),
    prisma.payment.aggregate({ where: { customerId }, _sum: { amount: true } }),
    prisma.creditNote.aggregate({ where: { customerId }, _sum: { total: true } }),
  ]);
  let credit = num(pay._sum.amount) + num(cn._sum.total);
  const opening = num(c?.openingBalance);
  if (opening < 0) credit += -opening;
  const lines: { date: Date | null; amount: number }[] = [];
  if (opening > 0) lines.push({ date: null, amount: opening });
  for (const i of invs) lines.push({ date: i.issuedAt, amount: num(i.total) });
  const a: Aging = { carried: 0, d0_30: 0, d31_60: 0, d61_90: 0, d90: 0, total: 0, advance: 0 };
  for (const l of lines) {
    const applied = Math.min(credit, l.amount); credit -= applied;
    const open = l.amount - applied;
    if (open <= 0.0005) continue;
    if (!l.date) { a.carried += open; continue; }
    const days = Math.floor((asOf.getTime() - l.date.getTime()) / 86400000);
    if (days <= 30) a.d0_30 += open; else if (days <= 60) a.d31_60 += open; else if (days <= 90) a.d61_90 += open; else a.d90 += open;
  }
  a.advance = r3(credit);
  for (const k of ["carried", "d0_30", "d31_60", "d61_90", "d90"] as const) a[k] = r3(a[k]);
  a.total = r3(a.carried + a.d0_30 + a.d31_60 + a.d61_90 + a.d90);
  return a;
}

// تأثير إشعارات الدائن على المبيعات وتكلفة القطع (القطع المعادة للمخزون لا تبقى تكلفة)
export async function creditNotesInRange(from: Date, to: Date) {
  const notes = await prisma.creditNote.findMany({ where: { issuedAt: { gte: from, lt: to } }, include: { items: true } });
  const wopIds = notes.flatMap((n) => n.items.filter((i) => i.kind === "PART" && i.restock && i.workOrderPartId).map((i) => i.workOrderPartId!));
  const wops = wopIds.length ? await prisma.workOrderPart.findMany({ where: { id: { in: wopIds } }, select: { id: true, unitCost: true } }) : [];
  const cost = new Map(wops.map((w) => [w.id, num(w.unitCost)]));
  return notes.map((n) => ({
    id: n.id, issuedAt: n.issuedAt, subtotal: num(n.subtotal), tax: num(n.tax), total: num(n.total),
    partsCostBack: n.items.filter((i) => i.kind === "PART" && i.restock && i.workOrderPartId).reduce((s, i) => s + i.qty * (cost.get(i.workOrderPartId!) ?? 0), 0),
  }));
}

// أرصدة كل العملاء بعدد ثابت من الاستعلامات (بدل استعلام لكل عميل)
export async function balancesMap(): Promise<Map<number, number>> {
  const [cs, inv, pay, cn] = await Promise.all([
    prisma.customer.findMany({ select: { id: true, openingBalance: true } }),
    prisma.invoice.groupBy({ by: ["customerId"], _sum: { total: true } }),
    prisma.payment.groupBy({ by: ["customerId"], _sum: { amount: true } }),
    prisma.creditNote.groupBy({ by: ["customerId"], _sum: { total: true } }),
  ]);
  const I = new Map(inv.map((x) => [x.customerId, num(x._sum.total)])), P = new Map(pay.map((x) => [x.customerId, num(x._sum.amount)])), C = new Map(cn.map((x) => [x.customerId, num(x._sum.total)]));
  return new Map(cs.map((c) => [c.id, r3(num(c.openingBalance) + (I.get(c.id) ?? 0) - (P.get(c.id) ?? 0) - (C.get(c.id) ?? 0))]));
}

// إجمالي إنفاق العميل قبل الضريبة صافياً من المرتجعات (لتصنيف VIP)
export async function spendMap(): Promise<Map<number, number>> {
  const [inv, cn] = await Promise.all([
    prisma.invoice.groupBy({ by: ["customerId"], _sum: { total: true, tax: true } }),
    prisma.creditNote.groupBy({ by: ["customerId"], _sum: { subtotal: true } }),
  ]);
  const C = new Map(cn.map((x) => [x.customerId, num(x._sum.subtotal)]));
  return new Map(inv.map((x) => [x.customerId, r3(num(x._sum.total) - num(x._sum.tax) - (C.get(x.customerId) ?? 0))]));
}
