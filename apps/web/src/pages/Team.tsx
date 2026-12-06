import { useEffect, useState } from "react";
import { api, jod } from "../api";

const blank = { name: "", phone: "", jobTitle: "فني", isTechnician: true, baseSalary: "", hireDate: "", notes: "" };
const monthNow = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };

export default function Team() {
  const [list, setList] = useState<any[]>([]); const [f, setF] = useState<any>(blank); const [editId, setEditId] = useState<number | null>(null);
  const [err, setErr] = useState(""); const [msg, setMsg] = useState(""); const [all, setAll] = useState(false);
  const load = () => api("/employees?all=" + (all ? 1 : 0)).then(setList); useEffect(() => { load(); }, [all]);
  const body = () => ({ name: f.name.trim(), phone: f.phone || undefined, jobTitle: f.jobTitle.trim() || "فني", isTechnician: f.isTechnician, baseSalary: Number(f.baseSalary || 0), hireDate: f.hireDate || undefined, notes: f.notes || undefined });
  async function save(e: React.FormEvent) {
    e.preventDefault(); setErr(""); setMsg("");
    try { await api(editId ? `/employees/${editId}` : "/employees", { method: editId ? "PUT" : "POST", body: body() }); setF(blank); setEditId(null); load(); } catch (x: any) { setErr(x.message); }
  }
  const edit = (e: any) => { setEditId(e.id); setF({ name: e.name, phone: e.phone ?? "", jobTitle: e.jobTitle, isTechnician: e.isTechnician, baseSalary: String(Number(e.baseSalary)), hireDate: e.hireDate ? e.hireDate.slice(0, 10) : "", notes: e.notes ?? "" }); window.scrollTo({ top: 0 }); };
  async function pay(e: any) {
    setErr(""); setMsg("");
    const amount = prompt(`صرف راتب ${e.name} لشهر ${monthNow()} (دينار):`, String(Number(e.baseSalary)));
    if (!amount) return;
    try { await api(`/employees/${e.id}/pay-salary`, { body: { amount: Number(amount), month: monthNow() } }); setMsg(`تم تسجيل راتب ${e.name} كمصروف`); } catch (x: any) { setErr(x.message); }
  }
  async function toggle(e: any) { await api(`/employees/${e.id}`, { method: "PUT", body: { active: !e.active } }); load(); }
  return (<>
    <h1 className="t">الفريق والموظفون</h1>
    <form className="card" onSubmit={save}>
      <h3>{editId ? "تعديل بيانات موظف" : "إضافة موظف أو فني"}</h3>
      <div className="row">
        <div><label>الاسم *</label><input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
        <div><label>المسمى الوظيفي</label><input value={f.jobTitle} onChange={(e) => setF({ ...f, jobTitle: e.target.value })} placeholder="فني ميكانيك، كهربائي، سمكري، استقبال…" /></div>
        <div><label>الهاتف</label><input dir="ltr" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></div>
        <div><label>الراتب الشهري (دينار)</label><input type="number" step="0.001" min="0" value={f.baseSalary} onChange={(e) => setF({ ...f, baseSalary: e.target.value })} /></div>
        <div><label>تاريخ التعيين</label><input type="date" value={f.hireDate} onChange={(e) => setF({ ...f, hireDate: e.target.value })} /></div>
        <div><label>ملاحظات</label><input value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></div>
      </div>
      <label style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 12 }}><input type="checkbox" style={{ width: "auto" }} checked={f.isTechnician} onChange={(e) => setF({ ...f, isTechnician: e.target.checked })} />يعمل على السيارات (يظهر في قائمة الفنيين عند الصيانة)</label>
      {err && <div className="err">{err}</div>}{msg && <div className="tag">{msg}</div>}
      <div className="bar"><button>{editId ? "حفظ التعديل" : "إضافة"}</button>{editId && <button type="button" className="btn g" onClick={() => { setEditId(null); setF(blank); }}>إلغاء</button>}</div>
    </form>
    <div className="card">
      <div className="bar"><h3 style={{ margin: 0 }}>الفريق ({list.length})</h3><label style={{ margin: "0 auto 0 0", display: "flex", gap: 6, alignItems: "center" }}><input type="checkbox" style={{ width: "auto" }} checked={all} onChange={(e) => setAll(e.target.checked)} />عرض غير النشطين</label></div>
      <table><thead><tr><th>الاسم</th><th>المسمى</th><th>الهاتف</th><th>الراتب</th><th>النوع</th><th></th></tr></thead>
        <tbody>{list.map((e) => <tr key={e.id} style={{ opacity: e.active ? 1 : 0.5 }}>
          <td><b>{e.name}</b></td><td>{e.jobTitle}</td><td dir="ltr" style={{ textAlign: "right" }}>{e.phone}</td><td>{jod(e.baseSalary)}</td>
          <td>{e.isTechnician ? <span className="tag">فني</span> : <span className="tag gray">إداري</span>}{!e.active && <span className="tag red" style={{ marginInlineStart: 6 }}>متوقف</span>}</td>
          <td><div className="bar" style={{ margin: 0 }}><button className="btn g sm" onClick={() => edit(e)}>تعديل</button>
            {e.active && Number(e.baseSalary) > 0 && <button className="btn y sm" onClick={() => pay(e)}>صرف راتب</button>}
            <button className="btn g sm" onClick={() => toggle(e)}>{e.active ? "إيقاف" : "تفعيل"}</button></div></td></tr>)}
          {list.length === 0 && <tr><td colSpan={6} className="empty">لا يوجد موظفون</td></tr>}</tbody></table>
    </div></>);
}
