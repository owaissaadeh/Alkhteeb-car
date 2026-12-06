import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, jod } from "../../api";

export default function Aging() {
  const [d, setD] = useState<any>(null); useEffect(() => { api("/reports/aging").then(setD); }, []);
  if (!d) return <div className="empty">جارٍ التحميل…</div>;
  const t = d.totals; const cols: [string, string][] = [["carried", "رصيد مرحّل"], ["d0_30", "0–30 يوماً"], ["d31_60", "31–60"], ["d61_90", "61–90"], ["d90", "أكثر من 90"]];
  return (<>
    <div className="bar noprint"><button className="btn y" onClick={() => window.print()}>طباعة</button><small style={{ color: "var(--muted)" }}>الدفعات والمرتجعات تُطبَّق على الأقدم أولاً. العمر محسوب من تاريخ الفاتورة حتى اليوم.</small></div>
    <div className="grid" style={{ marginBottom: 14 }}>{cols.map(([k, l]) => <div key={k} className={"kpi " + (k === "d90" ? "r" : k === "d61_90" ? "y" : "")}><small>{l}</small><b>{jod(t[k])}</b></div>)}<div className="kpi g"><small>الإجمالي</small><b>{jod(t.total)}</b></div></div>
    <div className="card" style={{ overflow: "auto" }}><table><thead><tr><th>العميل</th>{cols.map(([k, l]) => <th key={k}>{l}</th>)}<th>الإجمالي</th><th className="noprint"></th></tr></thead>
      <tbody>{d.rows.map((r: any) => <tr key={r.id}><td><Link to={`/customers/${r.id}`}>{r.name}</Link></td>{cols.map(([k]) => <td key={k} style={{ color: k === "d90" && r[k] > 0 ? "var(--red)" : undefined }}>{r[k] ? jod(r[k]) : "—"}</td>)}<td><b>{jod(r.total)}</b></td><td className="noprint"><Link to={`/customers/${r.id}/statement`}>كشف حساب</Link></td></tr>)}
        {d.rows.length === 0 && <tr><td colSpan={8} className="empty">لا ذمم مستحقة</td></tr>}</tbody></table></div></>);
}
