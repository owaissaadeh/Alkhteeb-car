import { useEffect, useState } from "react";
import { api, jod } from "../../api";

const pad = (n: number) => String(n).padStart(2, "0");
export default function Vat() {
  const n = new Date(); const [from, setFrom] = useState(`${n.getFullYear()}-${pad(n.getMonth() + 1)}-01`); const [to, setTo] = useState(`${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(new Date(n.getFullYear(), n.getMonth() + 1, 0).getDate())}`);
  const [d, setD] = useState<any>(null); useEffect(() => { api(`/reports/vat?from=${from}&to=${to}`).then(setD); }, [from, to]);
  return (<>
    <div className="bar noprint"><label className="pill" style={{ margin: 0 }}>من <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label><label className="pill" style={{ margin: 0 }}>إلى <input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label><button className="btn y" onClick={() => window.print()}>طباعة</button></div>
    {d && <>
      <div className="grid" style={{ marginBottom: 14 }}>
        <div className="kpi"><small>مبيعات خاضعة للضريبة</small><b>{jod(d.taxableSales)}</b></div><div className="kpi s"><small>مبيعات بدون ضريبة</small><b>{jod(d.zeroRatedSales)}</b></div>
        <div className="kpi"><small>ضريبة المخرجات</small><b>{jod(d.outputTax)}</b></div><div className="kpi y"><small>إشعارات الدائن (ضريبة)</small><b>- {jod(d.creditNoteTax)}</b></div>
        <div className="kpi g"><small>صافي المبيعات الخاضعة</small><b>{jod(d.netTaxableSales)}</b></div><div className="kpi g"><small>صافي ضريبة المخرجات المستحقة</small><b>{jod(d.netOutputTax)}</b></div></div>
      <div className="tag yel" style={{ marginBottom: 12 }}>{d.note}</div>
      <div className="card"><table><thead><tr><th>فاتورة</th><th>التاريخ</th><th>العميل</th><th>قبل الضريبة</th><th>الضريبة</th><th>الإجمالي</th></tr></thead>
        <tbody>{d.rows.map((r: any) => <tr key={r.id}><td>{r.id}</td><td>{new Date(r.issuedAt).toLocaleDateString("ar-JO-u-nu-latn")}</td><td>{r.customer}</td><td>{jod(r.base)}</td><td>{jod(r.tax)}</td><td>{jod(r.total)}</td></tr>)}
          {d.rows.length === 0 && <tr><td colSpan={6} className="empty">لا فواتير في هذه الفترة</td></tr>}</tbody></table></div></>}</>);
}
