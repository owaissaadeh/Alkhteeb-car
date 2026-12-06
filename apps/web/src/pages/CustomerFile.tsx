import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { api, jod } from "../api";
export default function CustomerFile() {
  const { id } = useParams(); const [c, setC] = useState<any>(null);
  const [pay, setPay] = useState(""); const [car, setCar] = useState({ plate: "", make: "", model: "" }); const [err, setErr] = useState("");
  const [ly, setLy] = useState<any>(null);
  const load = () => { api("/customers/" + id).then(setC); api("/loyalty/customer/" + id).then(setLy).catch(() => {}); };
  useEffect(() => { load(); }, [id]);
  if (!c) return <p>...</p>;
  async function addPay(e: React.FormEvent) { e.preventDefault(); await api("/finance/payments", { body: { customerId: c.id, amount: Number(pay) } }); setPay(""); load(); }
  async function addCar(e: React.FormEvent) { e.preventDefault(); setErr(""); try { await api(`/customers/${c.id}/vehicles`, { body: car }); setCar({ plate: "", make: "", model: "" }); load(); } catch (x: any) { setErr(x.message); } }
  return (<>
    <h1>{c.name} <small dir="ltr" style={{ fontSize: 14, color: "#666" }}>{c.phone}</small></h1>
    <div className="grid" style={{ marginBottom: 16 }}>
      <div className={"kpi " + (c.balance > 0 ? "r" : "")}><small>المتبقي على العميل</small><b>{jod(c.balance)}</b></div>
      <div className="kpi s"><small>عدد السيارات</small><b>{c.vehicles.length}</b></div>
      {ly && <div className="kpi y"><small>نقاط الولاء {ly.vip && "· ⭐ VIP"}</small><b>{ly.points}</b><small>= {jod(ly.value)} د.أ</small></div>}
    </div>
    <div className="bar">
      {c.whatsapp && <a className="btn wa" href={c.whatsapp} target="_blank" rel="noreferrer">إرسال تذكير واتساب</a>}
      <Link className="btn y" to="/reception">استقبال سيارة</Link>
      <Link className="btn g" to={`/customers/${c.id}/statement`}>كشف حساب</Link>
    </div>
    {ly && ly.txns.length > 0 && <div className="card"><h3>سجل نقاط الولاء</h3><table><tbody>{ly.txns.slice(0, 8).map((t: any) => <tr key={t.id}><td>{new Date(t.at).toLocaleDateString("ar-JO-u-nu-latn")}</td><td>{t.reason}</td><td dir="ltr">{t.points > 0 ? "+" : ""}{t.points}</td></tr>)}</tbody></table></div>}
    <div className="card"><h3>السيارات وسجل الصيانة</h3>
      {c.vehicles.map((v: any) => <div key={v.id} style={{ marginBottom: 12 }}>
        <b>{v.make} {v.model} {v.year ?? ""}</b> <span className="tag" dir="ltr">{v.plate}</span>
        <div>{v.workOrders.map((w: any) => <Link key={w.id} to={`/work-orders/${w.id}`} className="tag" style={{ marginInlineEnd: 6 }}>أمر #{w.id} · {w.status}</Link>)}</div>
      </div>)}
      <form className="row" onSubmit={addCar}>
        <div><label>رقم اللوحة</label><input required value={car.plate} onChange={(e) => setCar({ ...car, plate: e.target.value })} dir="ltr" /></div>
        <div><label>الماركة</label><input required value={car.make} onChange={(e) => setCar({ ...car, make: e.target.value })} /></div>
        <div><label>الموديل</label><input required value={car.model} onChange={(e) => setCar({ ...car, model: e.target.value })} /></div>
        <div style={{ alignSelf: "end" }}><button>إضافة سيارة</button></div>
      </form>{err && <div className="err">{err}</div>}
    </div>
    <div className="card"><h3>الدفعات</h3>
      <form className="row" onSubmit={addPay}><div><label>مبلغ الدفعة (دينار)</label><input type="number" step="0.001" required value={pay} onChange={(e) => setPay(e.target.value)} /></div><div style={{ alignSelf: "end" }}><button>تسجيل دفعة</button></div></form>
      <table><thead><tr><th>التاريخ</th><th>المبلغ</th><th>الطريقة</th><th></th></tr></thead>
        <tbody>{c.payments.map((p: any) => <tr key={p.id}><td>{new Date(p.paidAt).toLocaleDateString("ar-JO-u-nu-latn")}</td><td>{jod(p.amount)}</td><td>{p.method}</td><td><Link to={`/receipts/${p.id}`}>سند قبض</Link></td></tr>)}</tbody></table>
    </div></>);
}
