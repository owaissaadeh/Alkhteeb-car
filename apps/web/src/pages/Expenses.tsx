import { useEffect, useState } from "react";
import { api, jod } from "../api";
const CATS = ["إيجار", "رواتب", "كهرباء وماء", "أدوات ومعدات", "مشتريات قطع", "أخرى"];
export default function Expenses() {
  const [list, setList] = useState<any[]>([]); const [f, setF] = useState({ category: CATS[0], amount: "", note: "" });
  const load = () => api("/finance/expenses").then(setList); useEffect(() => { load(); }, []);
  async function add(e: React.FormEvent) { e.preventDefault(); await api("/finance/expenses", { body: { ...f, amount: Number(f.amount) } }); setF({ ...f, amount: "", note: "" }); load(); }
  return (<><h1>المصاريف</h1>
    <form className="card row" onSubmit={add}>
      <div><label>البند</label><select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{CATS.map((c) => <option key={c}>{c}</option>)}</select></div>
      <div><label>المبلغ (دينار)</label><input type="number" step="0.001" required value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></div>
      <div><label>ملاحظة</label><input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></div>
      <div style={{ alignSelf: "end" }}><button>إضافة</button></div>
    </form>
    <div className="card"><table><thead><tr><th>التاريخ</th><th>البند</th><th>المبلغ</th><th>ملاحظة</th></tr></thead>
      <tbody>{list.map((x) => <tr key={x.id}><td>{new Date(x.at).toLocaleDateString("ar-JO-u-nu-latn")}</td><td>{x.category}</td><td>{jod(x.amount)}</td><td>{x.note}</td></tr>)}</tbody></table></div></>);
}
