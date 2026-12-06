import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
export default function Customers() {
  const [q, setQ] = useState(""); const [list, setList] = useState<any[]>([]);
  const [f, setF] = useState({ name: "", phone: "" });
  const load = () => api("/customers?q=" + encodeURIComponent(q)).then(setList);
  useEffect(() => { load(); }, [q]);
  async function add(e: React.FormEvent) { e.preventDefault(); await api("/customers", { body: f }); setF({ name: "", phone: "" }); load(); }
  return (<>
    <h1>العملاء</h1>
    <div className="card"><form className="row" onSubmit={add}>
      <div><label>اسم العميل</label><input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
      <div><label>الهاتف</label><input required value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} dir="ltr" /></div>
      <div style={{ alignSelf: "end" }}><button>إضافة عميل</button></div>
    </form></div>
    <div className="card">
      <input placeholder="بحث بالاسم / الهاتف / رقم اللوحة" value={q} onChange={(e) => setQ(e.target.value)} />
      <table><thead><tr><th>العميل</th><th>الهاتف</th><th>السيارات</th></tr></thead>
        <tbody>{list.map((c) => <tr key={c.id}><td><Link to={`/customers/${c.id}`}>{c.name}</Link></td><td dir="ltr">{c.phone}</td><td>{c.vehicles.map((v: any) => v.plate).join("، ")}</td></tr>)}</tbody></table>
    </div></>);
}
