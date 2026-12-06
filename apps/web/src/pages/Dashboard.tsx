import { useEffect, useState } from "react";
import { api, jod } from "../api";
export default function Dashboard() {
  const [d, setD] = useState<any>(null); const [debtors, setDebtors] = useState<any[]>([]); const [rem, setRem] = useState<any[]>([]);
  const [from, setFrom] = useState(""); const [to, setTo] = useState("");
  useEffect(() => { api(`/reports/dashboard?from=${from}&to=${to}`).then(setD); api("/finance/debtors").then(setDebtors); api("/reminders").then(setRem); }, [from, to]);
  if (!d) return <p>...</p>;
  const k = d.kpi;
  const tiles: [string, string, string][] = [["المبيعات", jod(k.sales), ""], ["المقبوض", jod(k.collected), ""], ["تكلفة القطع", jod(k.partsCost), "s"], ["تكلفة الأجور", jod(k.laborCost), "s"], ["الربح الإجمالي", jod(k.grossProfit), ""], ["المصاريف", jod(k.expenses), "y"], ["صافي الربح", jod(k.netProfit), ""], ["ذمم العملاء", jod(k.receivables), "r"], ["قيمة المخزون", jod(d.stockValue), "s"], ["مشتريات مخزون (نقد)", jod(k.stockPurchases), "s"], ["أوامر مفتوحة", String(k.openOrders), "y"]];
  return (<><h1>لوحة التحكم</h1>
    <div className="bar"><label>من</label><input type="date" style={{ width: 160 }} value={from} onChange={(e) => setFrom(e.target.value)} /><label>إلى</label><input type="date" style={{ width: 160 }} value={to} onChange={(e) => setTo(e.target.value)} /></div>
    <div className="grid" style={{ marginBottom: 16 }}>{tiles.map(([t, v, c]) => <div key={t} className={"kpi " + c}><small>{t}</small><b>{v}</b></div>)}</div>
    <div className="grid">
      <div className="card"><h3>أداء الفنيين</h3><table><tbody>{d.technicians.map((t: any) => <tr key={t.name}><td>{t.name}</td><td>{t.jobs} عمل</td><td>{jod(t.revenue)}</td></tr>)}</tbody></table></div>
      <div className="card"><h3>أكثر القطع مبيعاً</h3><table><tbody>{d.topParts.map((p: any) => <tr key={p.name}><td>{p.name}</td><td>{p.qty}</td><td>{jod(p.revenue)}</td></tr>)}</tbody></table></div>
      <div className="card"><h3>المصاريف حسب البند</h3><table><tbody>{Object.entries(d.expensesByCategory).map(([c, v]) => <tr key={c}><td>{c}</td><td>{jod(v as number)}</td></tr>)}</tbody></table></div>
      <div className="card"><h3>تنبيه نقص مخزون</h3><table><tbody>{d.lowStock.map((p: any) => <tr key={p.id}><td>{p.name}</td><td><span className="tag red">{p.qty}</span></td></tr>)}</tbody></table></div>
    </div>
    <div className="card"><h3>تذكير الصيانة الدورية</h3>{rem.length === 0 ? <small>لا توجد سيارات مستحقة خلال 14 يوماً</small> :
      <table><thead><tr><th>العميل</th><th>السيارة</th><th>الموعد</th><th></th></tr></thead>
        <tbody>{rem.map((r) => <tr key={r.vehicleId}><td>{r.customer}</td><td>{r.car} <span className="tag" dir="ltr">{r.plate}</span></td>
          <td>{r.nextServiceDate ? new Date(r.nextServiceDate).toLocaleDateString("ar-JO") : ""} {r.nextServiceKm ? `/ ${r.nextServiceKm} كم` : ""} {r.overdue && <span className="tag red">متأخرة</span>}</td>
          <td><a className="btn wa" href={r.whatsapp} target="_blank" rel="noreferrer">واتساب</a> <button className="btn g" onClick={async () => { await api("/reminders/" + r.vehicleId, { method: "DELETE" }); setRem(rem.filter((x) => x.vehicleId !== r.vehicleId)); }}>تم</button></td></tr>)}</tbody></table>}</div>
    <div className="card"><h3>العملاء المدينون</h3><table><thead><tr><th>العميل</th><th>المتبقي</th><th></th></tr></thead>
      <tbody>{debtors.map((c) => <tr key={c.id}><td>{c.name}</td><td>{jod(c.balance)}</td><td><a className="btn wa" href={c.whatsapp} target="_blank" rel="noreferrer">واتساب</a></td></tr>)}</tbody></table></div></>);
}
