import { Router } from "express";
import { z } from "zod";
import { prisma } from "./db.js";
import { getSetting } from "./settings.js";

export const attendanceRouter = Router();
const dateRe = /^\d{4}-\d{2}-\d{2}$/;
const monthRe = /^\d{4}-(0[1-9]|1[0-2])$/;
const d = (s: string) => new Date(s + "T00:00:00Z");
const iso = (x: Date) => x.toISOString().slice(0, 10);
const isFri = (s: string) => d(s).getUTCDay() === 5; // الجمعة عطلة أسبوعية
const todayStr = () => { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`; };
export function workDays(from: string, to: string): string[] {
  const out: string[] = []; for (let x = d(from); x <= d(to); x = new Date(x.getTime() + 86400000)) if (x.getUTCDay() !== 5) out.push(iso(x)); return out;
}
const monthDays = (m: string) => { const [y, mo] = m.split("-").map(Number); const n = new Date(Date.UTC(y, mo, 0)).getUTCDate(); return Array.from({ length: n }, (_, i) => `${m}-${String(i + 1).padStart(2, "0")}`); };

// أيام الإجازة المعتمدة للموظف داخل شهر معين حسب النوع
async function leaveDaysInMonth(employeeId: number, month: string) {
  const days = new Set(monthDays(month)); const out = { ANNUAL: 0, SICK: 0, UNPAID: 0 }; const covered = new Set<string>();
  const leaves = await prisma.leaveRequest.findMany({ where: { employeeId, status: "APPROVED", fromDate: { lte: month + "-31" }, toDate: { gte: month + "-01" } } });
  for (const l of leaves) for (const x of workDays(l.fromDate, l.toDate)) if (days.has(x)) { out[l.type]++; covered.add(x); }
  return { ...out, covered };
}
// الغياب المخصوم: أيام ABSENT غير المغطاة بإجازة معتمدة + أيام الإجازة غير المدفوعة
export async function absenceDays(employeeId: number, month: string) {
  const lv = await leaveDaysInMonth(employeeId, month);
  const rows = await prisma.attendance.findMany({ where: { employeeId, date: { startsWith: month }, status: "ABSENT" } });
  const absent = rows.filter((r) => !isFri(r.date) && !lv.covered.has(r.date)).length;
  return { absent, unpaid: lv.UNPAID, total: absent + lv.UNPAID };
}

// تسجيل حضور/انصراف بنقرة
attendanceRouter.post("/check", async (req, res) => {
  const b = z.object({ employeeId: z.number().int(), action: z.enum(["in", "out"]) }).safeParse(req.body);
  if (!b.success) return res.status(400).json(b.error.flatten());
  const emp = await prisma.employee.findUnique({ where: { id: b.data.employeeId } });
  if (!emp || !emp.active) return res.status(404).json({ error: "الموظف غير موجود أو غير فعّال" });
  const date = todayStr(), now = new Date();
  const cur = await prisma.attendance.findUnique({ where: { employeeId_date: { employeeId: emp.id, date } } });
  if (b.data.action === "in") {
    if (cur?.checkIn) return res.status(409).json({ error: "تم تسجيل الحضور اليوم" });
    const [h, m] = (await getSetting("workStart")).split(":").map(Number);
    const late = now.getHours() * 60 + now.getMinutes() > h * 60 + m;
    const status = late ? "LATE" : "PRESENT";
    return res.json(cur ? await prisma.attendance.update({ where: { id: cur.id }, data: { checkIn: now, status } }) : await prisma.attendance.create({ data: { employeeId: emp.id, date, checkIn: now, status } }));
  }
  if (!cur?.checkIn) return res.status(400).json({ error: "لم يُسجَّل حضور اليوم" });
  if (cur.checkOut) return res.status(409).json({ error: "تم تسجيل الانصراف اليوم" });
  res.json(await prisma.attendance.update({ where: { id: cur.id }, data: { checkOut: now } }));
});

// تعيين حالة يوم يدوياً (غياب/حضور) — للمدير
attendanceRouter.put("/day", async (req, res) => {
  const b = z.object({ employeeId: z.number().int(), date: z.string().regex(dateRe), status: z.enum(["PRESENT", "LATE", "ABSENT"]), note: z.string().optional() }).safeParse(req.body);
  if (!b.success) return res.status(400).json(b.error.flatten());
  if (b.data.date > todayStr()) return res.status(400).json({ error: "لا يمكن تسجيل يوم مستقبلي" });
  const { employeeId, date, ...rest } = b.data;
  res.json(await prisma.attendance.upsert({ where: { employeeId_date: { employeeId, date } }, create: { employeeId, date, ...rest }, update: rest }));
});

attendanceRouter.get("/", async (req, res) => {
  const month = String(req.query.month ?? todayStr().slice(0, 7));
  if (!monthRe.test(month)) return res.status(400).json({ error: "صيغة الشهر YYYY-MM" });
  const emps = await prisma.employee.findMany({ where: { active: true }, orderBy: { id: "asc" } });
  const rows = await prisma.attendance.findMany({ where: { date: { startsWith: month } }, orderBy: { date: "asc" } });
  const today = todayStr();
  const out = [];
  for (const e of emps) {
    const mine = rows.filter((r) => r.employeeId === e.id), lv = await leaveDaysInMonth(e.id, month), ab = await absenceDays(e.id, month);
    const todayRow = mine.find((r) => r.date === today);
    const year = month.slice(0, 4);
    const usedAnnual = (await prisma.leaveRequest.findMany({ where: { employeeId: e.id, type: "ANNUAL", status: "APPROVED", fromDate: { startsWith: year } } })).reduce((s, l) => s + l.days, 0);
    out.push({ employeeId: e.id, name: e.name, jobTitle: e.jobTitle, present: mine.filter((r) => r.status === "PRESENT").length, late: mine.filter((r) => r.status === "LATE").length, absent: ab.absent, leave: { annual: lv.ANNUAL, sick: lv.SICK, unpaid: lv.UNPAID }, deductibleDays: ab.total, annualBalance: e.annualLeaveDays - usedAnnual, today: todayRow ? { checkIn: todayRow.checkIn, checkOut: todayRow.checkOut, status: todayRow.status } : null, days: mine.map((r) => ({ date: r.date, status: r.status, checkIn: r.checkIn, checkOut: r.checkOut })) });
  }
  res.json(out);
});

// الإجازات
attendanceRouter.get("/leaves", async (_q, res) => res.json(await prisma.leaveRequest.findMany({ include: { employee: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 100 })));
attendanceRouter.post("/leaves", async (req, res) => {
  const b = z.object({ employeeId: z.number().int(), type: z.enum(["ANNUAL", "SICK", "UNPAID"]), fromDate: z.string().regex(dateRe), toDate: z.string().regex(dateRe), note: z.string().optional() }).safeParse(req.body);
  if (!b.success) return res.status(400).json(b.error.flatten());
  if (b.data.toDate < b.data.fromDate) return res.status(400).json({ error: "تاريخ النهاية قبل البداية" });
  const days = workDays(b.data.fromDate, b.data.toDate).length;
  if (days === 0) return res.status(400).json({ error: "الفترة كلها عطلة" });
  const clash = await prisma.leaveRequest.findFirst({ where: { employeeId: b.data.employeeId, status: { in: ["PENDING", "APPROVED"] }, fromDate: { lte: b.data.toDate }, toDate: { gte: b.data.fromDate } } });
  if (clash) return res.status(409).json({ error: "يوجد طلب إجازة متداخل لنفس الموظف" });
  res.status(201).json(await prisma.leaveRequest.create({ data: { ...b.data, days } }));
});
attendanceRouter.post("/leaves/:id/status", async (req, res) => {
  const b = z.object({ status: z.enum(["APPROVED", "REJECTED"]) }).safeParse(req.body);
  if (!b.success) return res.status(400).json(b.error.flatten());
  const id = Number(req.params.id);
  try {
    const out = await prisma.$transaction(async (tx) => {
      const l = await tx.leaveRequest.findUnique({ where: { id }, include: { employee: true } });
      if (!l) throw Object.assign(new Error("غير موجود"), { code: 404 });
      if (b.data.status === "APPROVED" && l.type === "ANNUAL") {
        const year = l.fromDate.slice(0, 4);
        const used = (await tx.leaveRequest.findMany({ where: { employeeId: l.employeeId, type: "ANNUAL", status: "APPROVED", fromDate: { startsWith: year } } })).reduce((s, x) => s + x.days, 0);
        if (used + l.days > l.employee.annualLeaveDays) throw new Error(`رصيد الإجازة السنوية لا يكفي (المتبقي ${l.employee.annualLeaveDays - used} يوماً)`);
      }
      const g = await tx.leaveRequest.updateMany({ where: { id, status: "PENDING" }, data: { status: b.data.status } });
      if (g.count !== 1) throw Object.assign(new Error("الطلب لم يعد قيد الانتظار"), { code: 409 });
      return tx.leaveRequest.findUnique({ where: { id } });
    }, { isolationLevel: "Serializable" });
    res.json(out);
  } catch (e: any) { res.status(e.code === 404 ? 404 : e.code === 409 ? 409 : 400).json({ error: e.message }); }
});
