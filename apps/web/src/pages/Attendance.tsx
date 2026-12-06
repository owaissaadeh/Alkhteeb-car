import { useEffect, useState } from "react";
import { api } from "../api";

const monthNow = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
const hm = (s?: string) => s ? new Date(s).toLocaleTimeString("ar-JO-u-nu-latn", { hour: "2-digit", minute: "2-digit" }) : "—";
const LT: Record<string, string> = { ANNUAL: "سنوية", SICK: "مرضية", UNPAID: "بدون أجر" };
const ST: Record<string, string> = { PENDING: "بانتظار", APPROVED: "معتمدة", REJECTED: "مرفوضة" };
export default function Attendance() {
  const [month, setMonth] = useState(monthNow()); const [rows, setRows] = useState<any[]>([]); const [leaves, setLeaves] = useState<any[]>([]); const [err, setErr] = useState("");
  const [f, setF] = useState({ employeeId: "", type: "ANNUAL", fromDate: "", toDate: "", note: "" });
  const load = () => { api("/attendance?month=" + month).then(setRows); api("/attendance/leaves").then(setLeaves); };
  useEffect(() => { load(); }, [month]);
  const act = async (fn: () => Promise<any>) => { setErr(""); try { await fn(); load(); } catch (x: any) { setErr(x.message); } };
  return (<>
    <div className="bar" style={{ justifyContent: "space-between" }}><h1>الدوام والإجازات</h1><input type="month" style={{ width: "auto" }} value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} /></div>
    <p style={{ color: "var(--muted)" }}>الجمعة عطلة أسبوعية. الغياب بلا إجازة معتمدة والإجازة بدون أجر تُخصم تلقائياً في كشف الراتب (الراتب ÷ القاسم في الإعدادات × الأيام). هذه قاعدة افتراضية تحتاج مراجعتكم.</p>
    {err && <div className="err">{err}</div>}
    <div className="card"><h3>ملخص الشهر</h3>
      <table><thead><tr><th>الموظف</th><th>اليوم</th><th>حضور</th><th>تأخير</th><th>غياب</th><th>إجازات (سنوية/مرضية/بدون أجر)</th><th>أيام تُخصم</th><th>رصيد سنوية</th><th></th></tr></thead><tbody>
        {rows.map((r) => <tr key={r.employeeId}><td>{r.name}</td>
          <td>{r.today ? `${hm(r.today.checkIn)} ← ${hm(r.today.checkOut)}` : "—"}</td>
          <td>{r.present}</td><td>{r.late}</td><td>{r.absent}</td><td>{r.leave.annual} / {r.leave.sick} / {r.leave.unpaid}</td><td><b>{r.deductibleDays}</b></td><td>{r.annualBalance}</td>
          <td className="noprint">{!r.today?.checkIn && <button onClick={() => act(() => api("/attendance/check", { body: { employeeId: r.employeeId, action: "in" } }))}>حضور</button>}
            {r.today?.checkIn && !r.today.checkOut && <button className="btn g" onClick={() => act(() => api("/attendance/check", { body: { employeeId: r.employeeId, action: "out" } }))}>انصراف</button>}
            {" "}<button className="btn g" title="تسجيل غياب اليوم" onClick={() => act(() => api("/attendance/day", { method: "PUT", body: { employeeId: r.employeeId, date: new Date().toLocaleDateString("sv-SE"), status: "ABSENT" } }))}>غائب</button></td></tr>)}</tbody></table></div>
    <form className="card" onSubmit={(e) => { e.preventDefault(); act(() => api("/attendance/leaves", { body: { employeeId: Number(f.employeeId), type: f.type, fromDate: f.fromDate, toDate: f.toDate, note: f.note || undefined } })); }}>
      <h3>طلب إجازة</h3><div className="row">
        <div><label>الموظف</label><select required value={f.employeeId} onChange={(e) => setF({ ...f, employeeId: e.target.value })}><option value="">—</option>{rows.map((r) => <option key={r.employeeId} value={r.employeeId}>{r.name}</option>)}</select></div>
        <div><label>النوع</label><select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>{Object.entries(LT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        <div><label>من</label><input type="date" required value={f.fromDate} onChange={(e) => setF({ ...f, fromDate: e.target.value })} /></div>
        <div><label>إلى</label><input type="date" required value={f.toDate} onChange={(e) => setF({ ...f, toDate: e.target.value })} /></div>
        <div style={{ alignSelf: "end" }}><button>تقديم</button></div></div></form>
    <div className="card"><h3>الإجازات</h3><table><thead><tr><th>الموظف</th><th>النوع</th><th>من</th><th>إلى</th><th>الأيام</th><th>الحالة</th><th></th></tr></thead><tbody>
      {leaves.map((l) => <tr key={l.id}><td>{l.employee.name}</td><td>{LT[l.type]}</td><td>{l.fromDate}</td><td>{l.toDate}</td><td>{l.days}</td><td>{ST[l.status]}</td>
        <td>{l.status === "PENDING" && <><button onClick={() => act(() => api(`/attendance/leaves/${l.id}/status`, { body: { status: "APPROVED" } }))}>اعتماد</button> <button className="btn g" onClick={() => act(() => api(`/attendance/leaves/${l.id}/status`, { body: { status: "REJECTED" } }))}>رفض</button></>}</td></tr>)}</tbody></table></div>
  </>);
}
