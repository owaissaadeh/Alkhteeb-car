import { useEffect, useState } from "react";
import { api, jod } from "../../api";

const monthNow = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };

export default function Payroll() {
  const [month, setMonth] = useState(monthNow()); const [rows, setRows] = useState<any[]>([]); const [emps, setEmps] = useState<any[]>([]); const [advs, setAdvs] = useState<any[]>([]);
  const [adv, setAdv] = useState({ employeeId: "", amount: "", note: "" }); const [err, setErr] = useState(""); const [msg, setMsg] = useState("");
  const load = () => { api("/payroll?month=" + month).then(setRows); api("/payroll/advances?open=1").then(setAdvs); };
  useEffect(() => { api("/employees").then(setEmps); }, []); useEffect(load, [month]);
  const wrap = async (fn: () => Promise<any>, ok?: string) => { setErr(""); setMsg(""); try { await fn(); if (ok) setMsg(ok); load(); } catch (x: any) { setErr(x.message); } };
  const patch = (r: any, k: string, v: string) => wrap(() => api("/payroll/" + r.id, { method: "PATCH", body: { [k]: Number(v || 0) } }));
  const totalNet = rows.reduce((s, r) => s + Number(r.net), 0);
  return (<>
    <div className="bar"><label className="pill" style={{ margin: 0 }}><input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} /></label>
      <button onClick={() => wrap(() => api("/payroll/run", { body: { month } }), "تم توليد/تحديث الكشف (الكشوف المصروفة لا تتغير)")}>توليد / تحديث كشف الشهر</button>
      <span className="tag gray">العمولة = نسبة الفني × أجور أعماله في فواتير الشهر ناقص ما أُرجع منها</span></div>
    {err && <div className="err">{err}</div>}{msg && <div className="tag">{msg}</div>}
    <div className="card" style={{ marginTop: 12, overflow: "auto" }}>
      <table><thead><tr><th>الموظف</th><th>الأساسي</th><th>العمولة</th><th>مكافأة</th><th>سلف مخصومة</th><th>خصم غياب</th><th>خصومات أخرى</th><th>الصافي</th><th></th></tr></thead>
        <tbody>{rows.map((r) => { const paid = !!r.paidAt; return (
          <tr key={r.id}><td><b>{r.employee.name}</b><div><small style={{ color: "var(--muted)" }}>{r.employee.jobTitle}</small></div></td>
            <td>{jod(r.baseSalary)}</td><td>{jod(r.commission)}</td>
            <td><input style={{ width: 96 }} type="number" step="0.001" min="0" defaultValue={Number(r.bonus)} disabled={paid} onBlur={(e) => Number(e.target.value) !== Number(r.bonus) && patch(r, "bonus", e.target.value)} /></td>
            <td><input style={{ width: 96 }} type="number" step="0.001" min="0" defaultValue={Number(r.advancesDeducted)} disabled={paid} onBlur={(e) => Number(e.target.value) !== Number(r.advancesDeducted) && patch(r, "advancesDeducted", e.target.value)} /></td>
            <td>{jod(r.absenceDeduction)}</td>
            <td><input style={{ width: 96 }} type="number" step="0.001" min="0" defaultValue={Number(r.otherDeductions)} disabled={paid} onBlur={(e) => Number(e.target.value) !== Number(r.otherDeductions) && patch(r, "otherDeductions", e.target.value)} /></td>
            <td><b>{jod(r.net)}</b></td>
            <td>{paid ? <span className="tag">مصروف {new Date(r.paidAt).toLocaleDateString("ar-JO-u-nu-latn")}</span> :
              <button className="btn y sm" onClick={() => confirm(`صرف ${jod(r.net)} للموظف ${r.employee.name}؟`) && wrap(() => api(`/payroll/${r.id}/pay`, { method: "POST" }), "تم الصرف وتسجيله كمصروف رواتب")}>صرف</button>}</td></tr>); })}
          {rows.length === 0 && <tr><td colSpan={9} className="empty">لا يوجد كشف لهذا الشهر — اضغط «توليد» (يلزم راتب أساسي أو عمولة للموظف في صفحة الفريق)</td></tr>}</tbody>
        {rows.length > 0 && <tfoot><tr><td colSpan={7}><b>إجمالي صافي الرواتب</b></td><td colSpan={2}><b>{jod(totalNet)}</b></td></tr></tfoot>}</table>
    </div>
    <div className="card"><h3>السلف</h3>
      <form className="row" style={{ alignItems: "end" }} onSubmit={(e) => { e.preventDefault(); wrap(async () => { await api("/payroll/advances", { body: { employeeId: Number(adv.employeeId), amount: Number(adv.amount), note: adv.note || undefined } }); setAdv({ employeeId: "", amount: "", note: "" }); }, "تم تسجيل السلفة"); }}>
        <div><label>الموظف</label><select required value={adv.employeeId} onChange={(e) => setAdv({ ...adv, employeeId: e.target.value })}><option value="">اختر</option>{emps.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select></div>
        <div><label>المبلغ</label><input required type="number" step="0.001" min="0.001" value={adv.amount} onChange={(e) => setAdv({ ...adv, amount: e.target.value })} /></div>
        <div><label>ملاحظة</label><input value={adv.note} onChange={(e) => setAdv({ ...adv, note: e.target.value })} /></div>
        <div><button>تسجيل سلفة</button></div></form>
      <small style={{ color: "var(--muted)" }}>السلفة لا تُسجَّل مصروفاً عند إعطائها (هي ذمة على الموظف) وتُخصم من الراتب عند الصرف.</small>
      <table><thead><tr><th>الموظف</th><th>التاريخ</th><th>المبلغ</th><th>المتبقي</th><th>ملاحظة</th></tr></thead>
        <tbody>{advs.map((a) => <tr key={a.id}><td>{a.employee.name}</td><td>{new Date(a.at).toLocaleDateString("ar-JO-u-nu-latn")}</td><td>{jod(a.amount)}</td><td><b>{jod(a.remaining)}</b></td><td>{a.note}</td></tr>)}
          {advs.length === 0 && <tr><td colSpan={5} className="empty">لا سلف مفتوحة</td></tr>}</tbody></table></div></>);
}
