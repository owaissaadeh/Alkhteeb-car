import { useEffect, useState } from "react";
import { api, jod } from "../api";
export default function Purchasing() {
  const [sup, setSup] = useState<any[]>([]); const [orders, setOrders] = useState<any[]>([]); const [parts, setParts] = useState<any[]>([]);
  const [name, setName] = useState(""); const [supplierId, setSupplierId] = useState("");
  const [items, setItems] = useState([{ partId: "", qty: "1", unitCost: "" }]); const [err, setErr] = useState("");
  const load = () => { api("/purchasing/suppliers").then(setSup); api("/purchasing/orders").then(setOrders); api("/inventory/parts").then(setParts); };
  useEffect(load, []);
  const upd = (i: number, k: string, v: string) => setItems(items.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  async function create(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    try { await api("/purchasing/orders", { body: { supplierId: +supplierId, items: items.filter((i) => i.partId).map((i) => ({ partId: +i.partId, qty: +i.qty, unitCost: +i.unitCost })) } }); setItems([{ partId: "", qty: "1", unitCost: "" }]); load(); }
    catch (x: any) { setErr(x.message); }
  }
  return (<><h1>المشتريات والموردون</h1>
    <form className="card bar" onSubmit={async (e) => { e.preventDefault(); await api("/purchasing/suppliers", { body: { name } }); setName(""); load(); }}>
      <input style={{ maxWidth: 260 }} placeholder="اسم مورد جديد" required value={name} onChange={(e) => setName(e.target.value)} /><button>إضافة مورد</button></form>
    <form className="card" onSubmit={create}><h3>طلبية شراء جديدة</h3>
      <div className="row"><div><label>المورد</label><select required value={supplierId} onChange={(e) => setSupplierId(e.target.value)}><option value="">اختر</option>{sup.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div></div>
      {items.map((it, i) => <div className="row" key={i}>
        <div><label>القطعة</label><select value={it.partId} onChange={(e) => upd(i, "partId", e.target.value)}><option value="">اختر</option>{parts.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
        <div><label>الكمية</label><input type="number" min={1} value={it.qty} onChange={(e) => upd(i, "qty", e.target.value)} /></div>
        <div><label>تكلفة الوحدة</label><input type="number" step="0.001" value={it.unitCost} onChange={(e) => upd(i, "unitCost", e.target.value)} /></div></div>)}
      <div className="bar"><button type="button" className="btn g" onClick={() => setItems([...items, { partId: "", qty: "1", unitCost: "" }])}>+ قطعة</button><button>حفظ الطلبية</button></div>{err && <div className="err">{err}</div>}
    </form>
    <div className="card"><table><thead><tr><th>#</th><th>المورد</th><th>الإجمالي</th><th>الحالة</th><th></th></tr></thead>
      <tbody>{orders.map((o) => <tr key={o.id}><td>{o.id}</td><td>{o.supplier.name}</td><td>{jod(o.items.reduce((s: number, i: any) => s + i.qty * i.unitCost, 0))}</td><td>{o.status}</td>
        <td>{o.status === "ORDERED" && <button onClick={async () => { await api(`/purchasing/orders/${o.id}/receive`, { body: { recordExpense: true } }); load(); }}>استلام + تسجيل مصروف</button>}</td></tr>)}</tbody></table></div></>);
}
