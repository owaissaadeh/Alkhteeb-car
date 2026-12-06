import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, jod } from "../api";
import Icon from "../ui/Icon";
import { LineChart, RingGauge } from "../ui/Charts";
import { me } from "../ui/Shell";

const monthNow = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
const num0 = (n: number) => n.toLocaleString("en", { maximumFractionDigits: 0 });
const Growth = ({ v, label }: { v: number | null; label: string }) => v === null ? <small style={{ color: "var(--muted)" }}>— {label}</small> :
  <small className={v >= 0 ? "up" : "down"}><Icon n="trend" s={14} /> {v >= 0 ? "+" : ""}{v.toFixed(0)}% <span style={{ color: "var(--muted)", fontWeight: 400 }}>{label}</span></small>;

export default function Dashboard() {
  const [tab, setTab] = useState<"sales" | "fin">("sales"); const [month, setMonth] = useState(monthNow());
  const [owner, setOwner] = useState<any>(null); const [ready, setReady] = useState<any[]>([]); const [ov, setOv] = useState<any>(null); const [next, setNext] = useState<any>(null); const [err, setErr] = useState("");
  const load = () => { api("/reports/overview?month=" + month).then(setOv).catch((x) => setErr(x.message)); api("/appointments/next").then(setNext).catch(() => {}); api("/work-orders/ready/pending").then(setReady).catch(() => {}); if (me()?.role === "OWNER") api("/owner/summary").then(setOwner).catch(() => {}); };
  useEffect(load, [month]);
  async function editTarget() {
    const v = prompt("الهدف الشهري للمبيعات (دينار):", String(ov.target)); if (!v) return;
    try { await api("/settings", { method: "PUT", body: { key: "monthlyTarget", value: v } }); load(); } catch (x: any) { alert(x.message); }
  }
  if (err) return <div className="err">{err}</div>;
  if (!ov) return <div className="empty">جارٍ التحميل…</div>;
  const [y, m] = month.split("-").map(Number); const mName = new Date(y, m - 1, 1).toLocaleDateString("ar-JO-u-nu-latn", { month: "long" });
  const pName = new Date(y, m - 2, 1).toLocaleDateString("ar-JO-u-nu-latn", { month: "long" });
  const labels = Array.from({ length: ov.daysInMonth }, (_, i) => String(i + 1));
  const fit = (a: number[]) => labels.map((_, i) => a[i] ?? 0);
  const c = ov.current, p = ov.previous;

  return (<>
    <div className="bar" style={{ justifyContent: "space-between" }}>
      <div className="tabs"><button className={tab === "sales" ? "on" : ""} onClick={() => setTab("sales")}>المبيعات</button><button className={tab === "fin" ? "on" : ""} onClick={() => setTab("fin")}>المالية والتقارير</button></div>
      <label className="pill" style={{ margin: 0 }}><Icon n="calendar" s={16} /><input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} /></label>
    </div>

    {owner && <div className="card bar" style={{ justifyContent: "space-between" }}><span>ملخص اليوم: مبيعات <b>{jod(owner.sales)}</b> · مقبوض <b>{jod(owner.collected)}</b> · مصاريف <b>{jod(owner.expenses)}</b></span>
      {owner.whatsapp ? <a className="btn wa" href={owner.whatsapp} target="_blank" rel="noreferrer">أرسل ملخص اليوم لنفسي</a> : <Link className="btn g" to="/settings">أضف رقم المالك في الإعدادات</Link>}</div>}
    {ready.length > 0 && <div className="card"><h3>سيارات جاهزة لم يُبلَّغ أصحابها ({ready.length})</h3>
      {ready.map((r) => <div key={r.id} className="bar" style={{ justifyContent: "space-between" }}>
        <span><Link to={`/work-orders/${r.id}`}>أمر #{r.id}</Link> · {r.customer} · {r.car} <span className="tag" dir="ltr">{r.plate}</span></span>
        {r.whatsapp ? <a className="btn wa" href={r.whatsapp} target="_blank" rel="noreferrer" onClick={() => setTimeout(() => api(`/work-orders/${r.id}/ready-notified`, { method: "POST" }).then(load), 500)}>إبلاغ واتساب</a> : <span className="tag red">لا يوجد رقم صالح</span>}
      </div>)}</div>}
    {tab === "sales" ? (
      <div className="dash">
        <div className="card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <div><div>مبيعات الشهر <span style={{ color: "var(--muted)" }}>· {mName}</span></div>
            <div className="big">{c.total.toLocaleString("en", { minimumFractionDigits: 3, maximumFractionDigits: 3 })} <small>د.أ</small></div>
            <Growth v={ov.growth.sales} label={`عن ${pName}`} />
            <div style={{ marginTop: 10, color: "var(--muted)", fontSize: 13 }}>الهدف: {num0(ov.target)} د.أ {me()?.role === "OWNER" && <a href="#" onClick={(e) => { e.preventDefault(); editTarget(); }}>تعديل</a>}</div></div>
          <RingGauge pct={ov.targetProgress} size={136} />
        </div>
        <div className="col">
          <div className="tile"><small>عملاء تمت خدمتهم</small><b>{c.customersServed}</b><Growth v={ov.growth.customersServed} label="عن الشهر السابق" /></div>
          <div className="tile"><small>عملاء جدد</small><b>{ov.newCustomers}</b><Growth v={ov.growth.newCustomers} label="عن الشهر السابق" /></div>
        </div>
        <div className="card"><div className="bar" style={{ marginBottom: 8 }}><Icon n="clock" s={18} /><b>الموعد القادم</b></div>
          {next ? <><div className="big" style={{ fontSize: 26 }}>{String(new Date(next.startsAt).getHours()).padStart(2, "0")}:{String(new Date(next.startsAt).getMinutes()).padStart(2, "0")}</div>
            <div>{next.title}</div><div style={{ color: "var(--muted)", fontSize: 13 }}>{next.customer?.name ?? "—"} {next.vehicle && `· ${next.vehicle.plate}`}</div>
            <div style={{ margin: "8px 0" }}><span className={"tag " + (next.status === "PENDING" ? "yel" : "blue")}>{next.status === "PENDING" ? "بانتظار التأكيد" : "مؤكد"}</span></div></> : <div className="empty">لا مواعيد قادمة</div>}
          <Link className="btn k sm" to="/agenda">المواعيد <Icon n="left" s={14} /></Link></div>

        <div className="card span2"><div className="bar" style={{ justifyContent: "space-between" }}><b>إجمالي المبيعات (يومياً)</b>
          <div className="legend"><span><i style={{ background: "var(--green)" }} />{mName} {jod(c.total)}</span><span><i style={{ background: "#6b3fd4" }} />{pName} {jod(p.total)}</span></div></div>
          <LineChart labels={labels} fmt={(n) => num0(n)} series={[{ name: mName, color: "var(--green)", values: fit(c.sales) }, { name: pName, color: "#6b3fd4", values: fit(p.sales) }]} /></div>
        <div className="col">
          <div className="card hl"><b>متوسط قيمة الفاتورة</b><div className="big">{c.avgTicket.toFixed(3)} <small>د.أ</small></div><Growth v={ov.growth.ticket} label={`عن ${pName}`} /><div style={{ color: "#355", fontSize: 13, marginTop: 6 }}>{c.invoices} فاتورة هذا الشهر</div></div>
          <div className="card"><b>إجراءات سريعة</b><div className="chips" style={{ marginTop: 10 }}>
            <Link className="chip" to="/reception"><Icon n="wrench" s={16} />استقبال سيارة</Link><Link className="chip" to="/agenda"><Icon n="calendar" s={16} />حجز موعد</Link><Link className="chip" to="/customers"><Icon n="users" s={16} />تسجيل دفعة</Link>
            <Link className="chip" to="/parts"><Icon n="box" s={16} />قطعة جديدة</Link><Link className="chip" to="/purchasing"><Icon n="truck" s={16} />طلبية شراء</Link><Link className="chip" to="/expenses"><Icon n="wallet" s={16} />مصروف</Link></div></div>
        </div>
        <div className="card span2"><div className="bar" style={{ justifyContent: "space-between" }}><b>متوسط قيمة الفاتورة (يومياً)</b>
          <div className="legend"><span><i style={{ background: "var(--green)" }} />{mName}</span><span><i style={{ background: "#6b3fd4" }} />{pName}</span></div></div>
          <LineChart labels={labels} fmt={(n) => num0(n)} series={[{ name: mName, color: "var(--green)", values: fit(c.ticket) }, { name: pName, color: "#6b3fd4", values: fit(p.ticket) }]} /></div>
      </div>
    ) : <Finance month={month} />}
  </>);
}

function Finance({ month }: { month: string }) {
  const [d, setD] = useState<any>(null); const [debtors, setDebtors] = useState<any[]>([]); const [rem, setRem] = useState<any[]>([]); const [due, setDue] = useState<any[]>([]);
  const [y, m] = month.split("-").map(Number); const from = `${month}-01`; const to = `${month}-${String(new Date(y, m, 0).getDate()).padStart(2, "0")}`;
  useEffect(() => { api(`/reports/dashboard?from=${from}&to=${to}`).then(setD); api("/finance/debtors").then(setDebtors); api("/reminders").then(setRem); api("/cheques/due?days=7").then(setDue); }, [month]);
  if (!d) return <div className="empty">جارٍ التحميل…</div>;
  const k = d.kpi;
  const tiles: [string, string, string][] = [["المبيعات", jod(k.sales), "g"], ["المقبوض", jod(k.collected), ""], ["تكلفة القطع", jod(k.partsCost), "s"], ["تكلفة الأجور", jod(k.laborCost), "s"], ["الربح الإجمالي", jod(k.grossProfit), "g"], ["المصاريف التشغيلية", jod(k.expenses), "y"], ["صافي الربح", jod(k.netProfit), k.netProfit < 0 ? "r" : "g"], ["ذمم العملاء", jod(k.receivables), "r"], ["قيمة المخزون", jod(d.stockValue), "s"], ["مشتريات مخزون (نقد)", jod(k.stockPurchases), "s"], ["مرتجعات المبيعات", jod(k.returns), "y"], ["أوامر مفتوحة", String(k.openOrders), "y"]];
  return (<>
    <div className="grid" style={{ marginBottom: 16 }}>{tiles.map(([t, v, c]) => <div key={t} className={"kpi " + c}><small>{t}</small><b>{v}</b></div>)}</div>
    <div className="grid">
      <div className="card"><h3>أداء الفنيين</h3><table><tbody>{d.technicians.map((t: any) => <tr key={t.name}><td>{t.name}</td><td>{t.jobs} عمل</td><td>{jod(t.revenue)}</td></tr>)}</tbody></table></div>
      <div className="card"><h3>أكثر القطع مبيعاً</h3><table><tbody>{d.topParts.map((p: any) => <tr key={p.name}><td>{p.name}</td><td>{p.qty}</td><td>{jod(p.revenue)}</td></tr>)}</tbody></table></div>
      <div className="card"><h3>المصاريف حسب البند</h3><table><tbody>{Object.entries(d.expensesByCategory).map(([c, v]) => <tr key={c}><td>{c}</td><td>{jod(v as number)}</td></tr>)}</tbody></table></div>
      <div className="card"><h3>تنبيه نقص مخزون</h3>{d.lowStock.length === 0 ? <div className="empty">المخزون كافٍ</div> : <table><tbody>{d.lowStock.map((p: any) => <tr key={p.id}><td>{p.name}</td><td><span className="tag red">{p.qty}</span></td></tr>)}</tbody></table>}</div>
    </div>
    {due.length > 0 && <div className="card" style={{ marginTop: 16 }}><h3>شيكات مستحقة خلال 7 أيام <Link to="/accounting" onClick={() => localStorage.setItem("acc-tab", "cheques")} style={{ fontSize: 13 }}>إدارة الشيكات</Link></h3>
      <table><tbody>{due.map((c) => <tr key={c.id}><td>{c.direction === "IN" ? "وارد" : "صادر"}</td><td>{c.customer?.name ?? c.supplier?.name}</td><td dir="ltr" style={{ textAlign: "right" }}>{c.number}</td><td>{new Date(c.dueDate).toLocaleDateString("ar-JO-u-nu-latn")}</td><td>{jod(c.amount)}</td></tr>)}</tbody></table></div>}
    <div className="card" style={{ marginTop: 16 }}><h3>تذكير الصيانة الدورية</h3>{rem.length === 0 ? <div className="empty">لا توجد سيارات مستحقة خلال 14 يوماً</div> :
      <table><thead><tr><th>العميل</th><th>السيارة</th><th>الموعد</th><th></th></tr></thead>
        <tbody>{rem.map((r) => <tr key={r.vehicleId}><td>{r.customer}</td><td>{r.car} <span className="tag gray" dir="ltr">{r.plate}</span></td>
          <td>{r.nextServiceDate ? new Date(r.nextServiceDate).toLocaleDateString("ar-JO-u-nu-latn") : ""} {r.nextServiceKm ? `/ ${r.nextServiceKm} كم` : ""} {r.overdue && <span className="tag red">متأخرة</span>}</td>
          <td><div className="bar" style={{ margin: 0 }}><a className="btn wa sm" href={r.whatsapp} target="_blank" rel="noreferrer"><Icon n="chat" s={14} />واتساب</a> <button className="btn g sm" onClick={async () => { await api("/reminders/" + r.vehicleId, { method: "DELETE" }); setRem(rem.filter((x) => x.vehicleId !== r.vehicleId)); }}>تم</button></div></td></tr>)}</tbody></table>}</div>
    <div className="card"><h3>العملاء المدينون</h3>{debtors.length === 0 ? <div className="empty">لا ذمم</div> : <table><thead><tr><th>العميل</th><th>المتبقي</th><th></th></tr></thead>
      <tbody>{debtors.map((c) => <tr key={c.id}><td><Link to={`/customers/${c.id}`}>{c.name}</Link></td><td>{jod(c.balance)}</td><td><a className="btn wa sm" href={c.whatsapp} target="_blank" rel="noreferrer"><Icon n="chat" s={14} />واتساب</a></td></tr>)}</tbody></table>}</div></>);
}
