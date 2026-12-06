import { Router } from "express";
import { z } from "zod";
import { prisma } from "./db.js";
import { r3 } from "./accounting.js";
import { num } from "./util.js";
import { absenceDays } from "./attendance.js";
import { getSetting } from "./settings.js";

export const payrollRouter = Router();
const monthRe = /^\d{4}-(0[1-9]|1[0-2])$/;
const range = (month: string) => { const [y, m] = month.split("-").map(Number); return { from: new Date(y, m - 1, 1), to: new Date(y, m, 1) }; };

// عمولة الفني = نسبته × (أجور أعماله في فواتير الشهر − أجور أعماله المرتجعة في الشهر)
export async function commissionBase(employeeId: number, month: string) {
  const { from, to } = range(month);
  const sold = await prisma.workOrderLabor.aggregate({ where: { technicianId: employeeId, workOrder: { invoice: { issuedAt: { gte: from, lt: to } } } }, _sum: { price: true } });
  const items = await prisma.creditNoteItem.findMany({ where: { kind: "LABOR", laborId: { not: null }, creditNote: { issuedAt: { gte: from, lt: to } } }, select: { laborId: true } });
  const ret = items.length ? await prisma.workOrderLabor.aggregate({ where: { id: { in: items.map((i) => i.laborId!) }, technicianId: employeeId }, _sum: { price: true } }) : { _sum: { price: 0 } };
  return Math.max(0, num(sold._sum.price) - num((ret as any)._sum.price));
}

const net = (p: { baseSalary: any; commission: any; bonus: any; advancesDeducted: any; absenceDeduction: any; otherDeductions: any }) =>
  r3(num(p.baseSalary) + num(p.commission) + num(p.bonus) - num(p.advancesDeducted) - num(p.absenceDeduction) - num(p.otherDeductions));
const include = { employee: { select: { id: true, name: true, jobTitle: true } } };

// السلف
payrollRouter.get("/advances", async (req, res) => {
  const where: any = req.query.employeeId ? { employeeId: Number(req.query.employeeId) } : {};
  if (req.query.open === "1") where.remaining = { gt: 0 };
  res.json(await prisma.employeeAdvance.findMany({ where, include: { employee: { select: { name: true } } }, orderBy: { at: "desc" }, take: 200 }));
});
payrollRouter.post("/advances", async (req, res) => {
  const b = z.object({ employeeId: z.number().int(), amount: z.number().positive(), note: z.string().optional() }).safeParse(req.body);
  if (!b.success) return res.status(400).json(b.error.flatten());
  res.status(201).json(await prisma.employeeAdvance.create({ data: { ...b.data, remaining: b.data.amount } }));
});

payrollRouter.get("/", async (req, res) => {
  const month = String(req.query.month ?? "");
  if (!monthRe.test(month)) return res.status(400).json({ error: "صيغة الشهر YYYY-MM" });
  res.json(await prisma.payroll.findMany({ where: { month }, include, orderBy: { employeeId: "asc" } }));
});

// توليد/تحديث مسودة كشف الشهر (لا يمس الكشوف المصروفة، ويحفظ الحقول اليدوية)
payrollRouter.post("/run", async (req, res) => {
  const b = z.object({ month: z.string().regex(monthRe) }).safeParse(req.body);
  if (!b.success) return res.status(400).json({ error: "صيغة الشهر YYYY-MM" });
  const emps = await prisma.employee.findMany({ where: { active: true } });
  const out = [];
  for (const e of emps) {
    const existing = await prisma.payroll.findUnique({ where: { employeeId_month: { employeeId: e.id, month: b.data.month } } });
    if (existing?.paidAt) { out.push(existing); continue; }
    const base = num(e.baseSalary);
    const commission = r3((await commissionBase(e.id, b.data.month)) * num(e.commissionRate) / 100);
    if (base <= 0 && commission <= 0 && !existing) continue;
    const open = await prisma.employeeAdvance.aggregate({ where: { employeeId: e.id, remaining: { gt: 0 } }, _sum: { remaining: true } });
    const keep: any = existing ? { ...existing } : { bonus: 0, absenceDeduction: 0, otherDeductions: 0 };
    // الغياب غير المبرَّر والإجازة غير المدفوعة تُخصم تلقائياً: راتب ÷ القاسم × الأيام (يُبقى الخصم اليدوي إن لم توجد أيام غياب)
    const abs = await absenceDays(e.id, b.data.month);
    if (abs.total > 0) keep.absenceDeduction = r3(base / Number(await getSetting("salaryDayDivisor")) * abs.total);
    const gross = base + commission + num(keep.bonus) - num(keep.absenceDeduction) - num(keep.otherDeductions);
    const advancesDeducted = r3(Math.max(0, Math.min(num(open._sum.remaining), gross)));
    const data = { baseSalary: base, commission, absenceDeduction: keep.absenceDeduction, advancesDeducted, net: net({ baseSalary: base, commission, bonus: keep.bonus, advancesDeducted, absenceDeduction: keep.absenceDeduction, otherDeductions: keep.otherDeductions }) };
    out.push(existing
      ? await prisma.payroll.update({ where: { id: existing.id }, data })
      : await prisma.payroll.create({ data: { employeeId: e.id, month: b.data.month, ...data } }));
  }
  res.json(await prisma.payroll.findMany({ where: { month: b.data.month }, include, orderBy: { employeeId: "asc" } }));
});

// تعديل يدوي لمسودة: مكافأة/خصومات/سلف مخصومة
payrollRouter.patch("/:id", async (req, res) => {
  const b = z.object({ bonus: z.number().min(0).optional(), otherDeductions: z.number().min(0).optional(), absenceDeduction: z.number().min(0).optional(), advancesDeducted: z.number().min(0).optional(), note: z.string().optional() }).safeParse(req.body);
  if (!b.success) return res.status(400).json(b.error.flatten());
  const p = await prisma.payroll.findUnique({ where: { id: Number(req.params.id) } });
  if (!p) return res.status(404).json({ error: "غير موجود" });
  if (p.paidAt) return res.status(409).json({ error: "الكشف مصروف ولا يمكن تعديله" });
  if (b.data.advancesDeducted !== undefined) {
    const open = await prisma.employeeAdvance.aggregate({ where: { employeeId: p.employeeId, remaining: { gt: 0 } }, _sum: { remaining: true } });
    if (b.data.advancesDeducted > num(open._sum.remaining) + 0.0005) return res.status(400).json({ error: `السلف المتاحة للخصم ${num(open._sum.remaining)} فقط` });
  }
  const m = { ...p, ...b.data } as any;
  const n = net(m);
  if (n < 0) return res.status(400).json({ error: "الصافي لا يمكن أن يكون سالباً" });
  res.json(await prisma.payroll.update({ where: { id: p.id }, data: { ...b.data, net: n }, include }));
});

// صرف: مصروف «رواتب» + استهلاك السلف بالأقدم أولاً، داخل معاملة وبحارس ضد الصرف المزدوج
payrollRouter.post("/:id/pay", async (req, res) => {
  const id = Number(req.params.id);
  try {
    const out = await prisma.$transaction(async (tx) => {
      const p = await tx.payroll.findUnique({ where: { id }, include });
      if (!p) throw new Error("غير موجود");
      if (num(p.net) <= 0) throw new Error("الصافي صفر أو سالب — لا يوجد ما يُصرف");
      const g = await tx.payroll.updateMany({ where: { id, paidAt: null }, data: { paidAt: new Date() } });
      if (g.count !== 1) throw new Error("صُرف هذا الكشف مسبقاً");
      const exp = await tx.expense.create({ data: { category: "رواتب", amount: p.net, note: `راتب ${p.employee.name} — ${p.month}` } });
      let left = num(p.advancesDeducted);
      if (left > 0) {
        const advs = await tx.employeeAdvance.findMany({ where: { employeeId: p.employeeId, remaining: { gt: 0 } }, orderBy: { at: "asc" } });
        for (const a of advs) { if (left <= 0.0005) break; const take = Math.min(left, num(a.remaining)); await tx.employeeAdvance.update({ where: { id: a.id }, data: { remaining: r3(num(a.remaining) - take) } }); left -= take; }
        if (left > 0.0005) throw new Error("السلف المتبقية لا تكفي للخصم المسجّل");
      }
      return tx.payroll.update({ where: { id }, data: { expenseId: exp.id }, include });
    });
    res.json(out);
  } catch (e: any) { res.status(400).json({ error: e.message }); }
});
