import { useEffect, useState } from "react";
import { api, jod } from "../api";

const BY: [string, string][] = [["service", "الخدمة"], ["make", "الماركة"], ["customer", "العميل"], ["technician", "الفني"]];
const iso = (d: Date) => d.toLocaleDateString("sv-SE");
export default function Profitability() {
  const now = new Date();
  const [by, setBy] = useState("service"); const [from, setFrom] = useState(iso(new Date(now.getFullYear(), now.getMonth(), 1))); const [to, setTo] = useState(iso(now));
  const [d, setD] = useState<any>(null); const [err, setErr] = useState("");
  useEffect(() => { setErr(""); api(`/profitability?by=${by}&from=${from}&to=${to}`).then(setD).catch((x) => setErr(x.message)); }, [by, from, to]);
  async function xlsx() {
    const r = await fetch(`/api/profitability?by=${by}&from=${from}&to=${to}&format=xlsx`, { headers: { Authorization: "Bearer " + localStorage.getItem("token") } });
    if (!r.ok) return setErr("فشل التصدير");
    const a = document.createElement("a"); a.href = URL.createObjectURL(await r.blob()); a.download = `profitability-${by}.xlsx`; a.click();
  }
  return (<>
    <div className="bar noprint" style={{ justifyContent: "space-between" }}>
      <div className="tabs">{BY.map(([k, t]) => <button key={k} className={by === k ? "on" : ""} onClick={() => setBy(k)}>حسب {t}</button>)}</div>
      <div className="bar"><input type="date" style={{ width: "auto" }} value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} /><input type="date" style={{ width: "auto" }} value={to} onChange={(e) => e.target.value && setTo(e.target.value)} />
        <button className="btn g" onClick={xlsx}>تصدير Excel</button><button className="btn y" onClick={() => window.print()}>طباعة / PDF</button></div></div>
    {err && <div className="err">{err}</div>}
    <h1 className="printonly">تقرير الربحية حسب {BY.find((b) => b[0] === by)![1]} — {from} إلى {to}</h1>
    {d && <div className="card"><p style={{ color: "var(--muted)" }}>الإيراد بعد الخصم وقبل الضريبة وصافياً من المرتجعات. الربح = الإيراد − تكلفة القطع − تكلفة الأجور (قبل المصاريف التشغيلية)، ومجموعه يطابق «الربح الإجمالي» في لوحة التحكم.</p>
      <table><thead><tr><th>{BY.find((b) => b[0] === by)![1]}</th><th>إجراءات</th><th>الإيراد</th><th>تكلفة القطع</th><th>تكلفة الأجور</th><th>الربح</th><th>الهامش</th></tr></thead><tbody>
        {d.rows.map((r: any) => <tr key={r.key}><td>{r.label}</td><td>{r.count}</td><td>{jod(r.revenue)}</td><td>{jod(r.partsCost)}</td><td>{jod(r.laborCost)}</td><td style={{ color: r.profit < 0 ? "#c0392b" : undefined }}><b>{jod(r.profit)}</b></td><td>{r.margin === null ? "—" : r.margin + "%"}</td></tr>)}
        <tr><td><b>الإجمالي</b></td><td></td><td><b>{jod(d.totals.revenue)}</b></td><td>{jod(d.totals.partsCost)}</td><td>{jod(d.totals.laborCost)}</td><td><b>{jod(d.totals.profit)}</b></td><td></td></tr></tbody></table>
      {by === "service" && <p style={{ color: "var(--muted)", fontSize: 13 }}>ملاحظة: الخدمات تُجمَّع بنص وصف الإجراء، فاختلاف الكتابة ينتج بنوداً منفصلة؛ وحّدوا أسماء الخدمات لنتائج أدق.</p>}</div>}
  </>);
}
