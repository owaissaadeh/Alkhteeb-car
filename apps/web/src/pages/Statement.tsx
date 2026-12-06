import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { api, jod } from "../api";
import Icon from "../ui/Icon";

export default function Statement() {
  const { id } = useParams(); const [from, setFrom] = useState(""); const [to, setTo] = useState(""); const [d, setD] = useState<any>(null);
  useEffect(() => { api(`/customers/${id}/statement?from=${from}&to=${to}`).then(setD); }, [id, from, to]);
  if (!d) return <div className="empty">جارٍ التحميل…</div>;
  return (<>
    <div className="bar noprint"><label className="pill" style={{ margin: 0 }}>من <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label><label className="pill" style={{ margin: 0 }}>إلى <input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
      <button className="btn y" onClick={() => window.print()}><Icon n="print" s={16} />طباعة</button>{d.whatsapp && <a className="btn wa" href={d.whatsapp} target="_blank" rel="noreferrer"><Icon n="chat" s={16} />تذكير واتساب</a>}</div>
    <div className="card"><h3>كشف حساب — {d.customer.name} <small dir="ltr" style={{ color: "var(--muted)" }}>{d.customer.phone}</small></h3>
      <table><thead><tr><th>التاريخ</th><th>البيان</th><th>مدين</th><th>دائن</th><th>الرصيد</th></tr></thead>
        <tbody><tr><td colSpan={4}><b>رصيد افتتاحي</b></td><td><b>{jod(d.opening)}</b></td></tr>
          {d.rows.map((r: any, i: number) => <tr key={i}><td>{new Date(r.at).toLocaleDateString("ar-JO-u-nu-latn")}</td><td>{r.type} {r.ref}</td><td>{r.debit ? jod(r.debit) : ""}</td><td>{r.credit ? jod(r.credit) : ""}</td><td>{jod(r.balance)}</td></tr>)}</tbody>
        <tfoot><tr><td colSpan={4}><b>الرصيد المتبقي على العميل</b></td><td><b>{jod(d.balance)}</b></td></tr></tfoot></table></div></>);
}
