import { useEffect, useState } from "react";
import { api } from "../api";
const ROLES: Record<string, string> = { OWNER: "مالك", ACCOUNTANT: "محاسب", TECHNICIAN: "فني", RECEPTION: "استقبال" };
export default function Users() {
  const [list, setList] = useState<any[]>([]); const [f, setF] = useState({ name: "", email: "", password: "", role: "RECEPTION" }); const [err, setErr] = useState("");
  const load = () => { api("/users").then(setList); }; useEffect(load, []);
  async function add(e: React.FormEvent) { e.preventDefault(); setErr(""); try { await api("/users", { body: f }); setF({ name: "", email: "", password: "", role: "RECEPTION" }); load(); } catch (x: any) { setErr(x.message); } }
  return (<><h1 className="t">المستخدمون وصلاحيات الدخول</h1>
    <form className="card row" onSubmit={add}>
      <div><label>الاسم</label><input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
      <div><label>البريد</label><input required dir="ltr" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
      <div><label>كلمة المرور (8+)</label><input required type="password" dir="ltr" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></div>
      <div><label>الصلاحية</label><select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>{Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
      <div style={{ alignSelf: "end" }}><button>إضافة مستخدم</button></div></form>{err && <div className="err">{err}</div>}
    <div className="card"><table><tbody>{list.map((u) => <tr key={u.id}><td>{u.name}</td><td dir="ltr">{u.email}</td><td>{ROLES[u.role]}</td>
      <td><button className="btn g" onClick={async () => { if (confirm("حذف المستخدم؟")) { try { await api("/users/" + u.id, { method: "DELETE" }); load(); } catch (x: any) { alert(x.message); } } }}>حذف</button></td></tr>)}</tbody></table></div>
    <div className="card"><small>الفنيون والموظفون تُدار من صفحة «الفريق والموظفون».</small></div></>);
}
