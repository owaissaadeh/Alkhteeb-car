import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, jod } from "../api";
import Icon from "../ui/Icon";
import { LineChart, RingGauge, Spark, Donut } from "../ui/Charts";
import CountUp from "../ui/CountUp";
import { toast } from "../ui/Toast";
import { me } from "../ui/Shell";

const monthNow = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
const num0 = (n: number) => n.toLocaleString("en", { maximumFractionDigits: 0 });
const Delta = ({ v, label }: { v: number | null; label: string }) => v === null ? <span className="delta flat">— {label}</span> :
  <span className={"delta " + (v >= 0 ? "up" : "down")}>{v >= 0 ? "▲ +" : "▼ "}{v.toFixed(0)}% <span style={{ color: "var(--muted)", fontWeight: 500 }}>{label}</span></span>;
const ST: Record<string, string> = { OPEN: "جديدة", ESTIMATE: "جديدة", IN_PROGRESS: "قيد العمل", DONE: "جاهزة", DELIVERED: "مسلّمة" };

// رؤى ذكية: قواعد حسابية شفافة على أرقام الشهر (وليست ذكاءً اصطناعياً)
function insights(ov: any, d: any, mName: string, pName: string, isNow: boolean) {
  const out: { tone: "" | "warn" | "bad"; i: string; t: string; sub?: string }[] = [];
  const c = ov.current;
  if (ov.growth.sales !== null) out.push({ tone: ov.growth.sales >= 0 ? "" : "warn", i: "trend", t: `مبيعات ${mName} ${ov.growth.sales >= 0 ? "أعلى" : "أقل"} بنسبة ${Math.abs(ov.growth.sales).toFixed(0)}% من ${isNow ? "الفترة نفسها في " : ""}${pName}` });
  if (isNow && c.total > 0) { const dom = new Date().getDate(), est = (c.total / dom) * ov.daysInMonth; out.push({ tone: "", i: "target", t: `بالمعدل الحالي تنهي الشهر قرابة ${num0(est)} د.أ`, sub: `تقدير خطّي — يعادل ${Math.round((est / ov.target) * 100)}% من الهدف (${num0(ov.target)})` }); }
  if (d) {
    const k = d.kpi; if (k.sales > 0) out.push({ tone: k.grossProfit / k.sales < 0.35 ? "warn" : "", i: "chart", t: `هامش الربح الإجمالي ${Math.round((k.grossProfit / k.sales) * 100)}%`, sub: `ربح ${jod(k.grossProfit)} من مبيعات ${jod(k.sales)}` });
    if (d.technicians[0]) out.push({ tone: "", i: "star", t: `${d.technicians[0].name} الأعلى إنتاجاً`, sub: `${d.technicians[0].jobs} عملاً بإيراد ${jod(d.technicians[0].revenue)} د.أ` });
    if (d.lowStock.length) out.push({ tone: "warn", i: "box", t: `${d.lowStock.length} قطع تحت الحد الأدنى`, sub: d.lowStock.slice(0, 3).map((x: any) => x.name).join("، ") });
    if (k.receivables > 0) out.push({ tone: "bad", i: "wallet", t: `ذمم العملاء ${jod(k.receivables)} د.أ`, sub: "افتح أعمار الذمم لمتابعة المتأخر منها" });
  }
  return out.slice(0, 6);
}

export default function Dashboard() {
  const [tab, setTab] = useState<"sales" | "fin">("sales"); const [month, setMonth] = useState(monthNow());
  const [owner, setOwner] = useState<any>(null); const [ready, setReady] = useState<any[]>([]); const [ov, setOv] = useState<any>(null); const [dm, setDm] = useState<any>(null); const [next, setNext] = useState<any>(null); const [err, setErr] = useState("");
  const load = () => {
    const [y, m] = month.split("-").map(Number); const last = new Date(y, m, 0).getDate();
    api("/reports/overview?month=" + month).then(setOv).catch((x) => setErr(x.message));
    api(`/reports/dashboard?from=${month}-01&to=${month}-${String(last).padStart(2, "0")}`).then(setDm).catch(() => {});
    api("/appointments/next").then(setNext).catch(() => {}); api("/work-orders/ready/pending").then(setReady).catch(() => {});
    if (me()?.role === "OWNER") api("/owner/summary").then(setOwner).catch(() => {});
  };
  useEffect(load, [month]);
  async function editTarget() {
    const v = prompt("الهدف الشهري للمبيعات (دينار):", String(ov.target)); if (!v) return;
    try { await api("/settings", { method: "PUT", body: { key: "monthlyTarget", value: v } }); load(); toast("تم تحديث الهدف"); } catch (x: any) { toast(x.message, true); }
  }
  if (err) return <div className="err">{err}</div>;
  if (!ov) return <div><div className="skel" style={{ height: 190, marginBottom: 18, borderRadius: 24 }} /><div className="kpis">{[1, 2, 3, 4].map((i) => <div key={i} className="skel" style={{ height: 120 }} />)}</div><div className="skel" style={{ height: 300 }} /></div>;
  const [y, m] = month.split("-").map(Number); const mName = new Date(y, m - 1, 1).toLocaleDateString("ar-JO-u-nu-latn", { month: "long" });
  const pName = new Date(y, m - 2, 1).toLocaleDateString("ar-JO-u-nu-latn", { month: "long" });
  const labels = Array.from({ length: ov.daysInMonth }, (_, i) => String(i + 1));
  const upto = month === monthNow() ? new Date().getDate() : ov.daysInMonth;
  const fit = (a: number[]) => labels.map((_, i) => a[i] ?? 0);
  const cur = (a: number[]) => fit(a).slice(0, upto);
  const c = ov.current, p = ov.previous; const isNow = month === monthNow();
  const hr = new Date().getHours(); const hello = hr < 12 ? "صباح الخير" : hr < 18 ? "مساء الخير" : "مساء النور";
  const ins = insights(ov, dm, mName, pName, isNow); const k = dm?.kpi;
  const live: Record<string, number> = {}; (dm?.ordersByStatus ?? []).forEach((o: any) => { const key = ST[o.status]; if (key) live[key] = (live[key] ?? 0) + (o._count ?? 0); });

  return (<>
    <div className="bar" style={{ justifyContent: "space-between" }}>
      <div className="tabs"><button className={tab === "sales" ? "on" : ""} onClick={() => setTab("sales")}>المبيعات</button><button className={tab === "fin" ? "on" : ""} onClick={() => setTab("fin")}>المالية والتقارير</button></div>
      <label className="pill" style={{ margin: 0 }}><Icon n="calendar" s={16} /><input type="month" style={{ width: "auto" }} value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} /></label>
    </div>

    {tab === "sales" ? (<>
      <div className="hero2">
        <div>
          <h2>{hello}، {me()?.name ?? ""} 👋</h2>
          <p>{new Date().toLocaleDateString("ar-JO-u-nu-latn", { weekday: "long", day: "numeric", month: "long" })} · هذا ملخص أداء الورشة لشهر {mName}</p>
          <div className="amount"><CountUp value={c.total} decimals={3} /> <small>د.أ مبيعات {mName}</small></div>
          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}><Delta v={ov.growth.sales} label={`عن ${pName}`} />
            <span style={{ color: "#b9d3c4", fontSize: 13 }}>الهدف {num0(ov.target)} د.أ {me()?.role === "OWNER" && <a href="#" onClick={(e) => { e.preventDefault(); editTarget(); }}>تعديل</a>}</span></div>
          <div className="prog" aria-label="التقدم نحو الهدف"><i style={{ width: `${Math.min(100, ov.targetProgress * 100)}%` }} /></div>
          {owner && <div className="meta"><span>اليوم: مبيعات <b>{jod(owner.sales)}</b></span><span>مقبوض <b>{jod(owner.collected)}</b></span><span>سيارات قيد العمل <b>{owner.openOrders}</b></span>
            {owner.whatsapp ? <a href={owner.whatsapp} target="_blank" rel="noreferrer">أرسل الملخص لنفسي عبر واتساب ←</a> : <Link to="/settings">أضف رقم المالك لإرسال الملخص ←</Link>}</div>}
        </div>
        <RingGauge dark pct={ov.targetProgress} size={150} />
      </div>

      <div className="kpis">
        <div className="card kc hov"><div className="top"><span className="chipi"><Icon n="wallet" s={18} /></span>إجمالي المبيعات</div><div className="val"><CountUp value={c.total} decimals={0} /> <small>د.أ</small></div><Delta v={ov.growth.sales} label="" /><Spark id="a" values={fit(c.sales)} /></div>
        <div className="card kc hov"><div className="top"><span className="chipi b"><Icon n="users" s={18} /></span>عملاء تمت خدمتهم</div><div className="val"><CountUp value={c.customersServed} /></div><Delta v={ov.growth.customersServed} label="" /><span className="prev">{pName}: {p.customersServed ?? "—"}</span></div>
        <div className="card kc hov"><div className="top"><span className="chipi y"><Icon n="chart" s={18} /></span>متوسط الفاتورة</div><div className="val"><CountUp value={c.avgTicket} decimals={1} /> <small>د.أ</small></div><Delta v={ov.growth.ticket} label="" /><Spark id="c" color="#d4a000" values={fit(c.ticket)} /></div>
        <div className="card kc hov"><div className="top"><span className="chipi p"><Icon n="plus" s={18} /></span>عملاء جدد</div><div className="val"><CountUp value={ov.newCustomers} /></div><Delta v={ov.growth.newCustomers} label="" /><span className="prev">هذا الشهر</span></div>
      </div>

      <div className="bento">
        <div className="card s8"><div className="bar" style={{ justifyContent: "space-between", marginBottom: 6 }}><h3 style={{ margin: 0 }}>المبيعات اليومية</h3>
          <div className="legend"><span><i style={{ background: "var(--green)" }} />{mName} {jod(c.total)}</span><span><i style={{ background: "#7c5ce6" }} />{pName} {jod(p.total)}</span></div></div>
          <LineChart labels={labels} fmt={(n) => num0(n)} height={330} series={[{ name: mName, color: "#16a34a", values: cur(c.sales) }, { name: pName, color: "#7c5ce6", values: fit(p.sales) }]} /></div>
        <div className="card s4"><h3><Icon n="bolt" s={16} /> رؤى ذكية</h3>
          {ins.length === 0 && <div className="empty">لا بيانات كافية بعد</div>}
          {ins.map((x, i) => <div className="insight" key={i}><span className={"ico " + x.tone}><Icon n={x.i} s={17} /></span><div><p>{x.t}</p>{x.sub && <small>{x.sub}</small>}</div></div>)}
          <small style={{ color: "var(--muted)" }}>قواعد حسابية على أرقام الشهر؛ التقدير خطّي وليس تنبؤاً دقيقاً.</small></div>

        <div className="card s4"><h3>أين يذهب كل دينار مبيعات؟</h3>
          {k && k.sales > 0 ? <div className="donut-wrap"><Donut size={150} center={`${Math.round((k.grossProfit / k.sales) * 100)}%`} sub="هامش الربح" parts={[{ label: "الربح الإجمالي", value: k.grossProfit, color: "#16a34a" }, { label: "تكلفة القطع", value: k.partsCost, color: "#f5c518" }, { label: "تكلفة الأجور", value: k.laborCost, color: "#7c5ce6" }]} />
            <div className="donut-leg"><span><i style={{ background: "#16a34a" }} />ربح {jod(k.grossProfit)}</span><span><i style={{ background: "#f5c518" }} />قطع {jod(k.partsCost)}</span><span><i style={{ background: "#7c5ce6" }} />أجور {jod(k.laborCost)}</span></div></div> : <div className="empty">لا مبيعات في هذا الشهر</div>}</div>
        <div className="card s4"><h3><Icon n="team" s={16} /> أداء الفنيين</h3>
          {(dm?.technicians ?? []).slice(0, 5).map((t: any, i: number, a: any[]) => <div className="hbar" key={t.name}><span>{t.name}</span><div className="tr"><i style={{ width: `${(t.revenue / a[0].revenue) * 100}%` }} /></div><b>{num0(t.revenue)}</b></div>)}
          {!(dm?.technicians ?? []).length && <div className="empty">لا بيانات</div>}</div>
        <div className="card s4"><h3><span className="pulse" />الورشة الآن <Link to="/board" style={{ fontSize: 12, marginInlineStart: 8 }}>لوحة الورشة ←</Link></h3>
          <div className="live">{["جديدة", "قيد العمل", "جاهزة", "مسلّمة"].map((l) => <div key={l}><b><CountUp value={live[l] ?? 0} /></b><small>{l}</small></div>)}</div>
          {ov.rating?.count > 0 && <div className="bar" style={{ margin: "12px 0 0", justifyContent: "space-between" }}><span><Icon n="star" s={16} /> رضا العملاء</span><b>{ov.rating.avg.toFixed(1)} <span style={{ color: "#f5b301" }}>★</span> <small style={{ color: "var(--muted)", fontWeight: 500 }}>({ov.rating.count} تقييم)</small></b></div>}
          <div className="bar" style={{ margin: "14px 0 6px" }}><Icon n="clock" s={17} /><b>الموعد القادم</b></div>
          {next ? <div><b style={{ fontSize: 20 }}>{String(new Date(next.startsAt).getHours()).padStart(2, "0")}:{String(new Date(next.startsAt).getMinutes()).padStart(2, "0")}</b> · {next.title}<div style={{ color: "var(--muted)", fontSize: 13 }}>{next.customer?.name ?? "—"} {next.vehicle && `· ${next.vehicle.plate}`}</div></div> : <div style={{ color: "var(--muted)" }}>لا مواعيد قادمة</div>}</div>

        {ready.length > 0 && <div className="card s8"><h3><Icon n="car" s={16} /> سيارات جاهزة لم يُبلَّغ أصحابها ({ready.length})</h3>
          {ready.map((r) => <div key={r.id} className="bar" style={{ justifyContent: "space-between", marginBottom: 8 }}>
            <span><Link to={`/work-orders/${r.id}`}>أمر #{r.id}</Link> · {r.customer} · {r.car} <span className="tag gray" dir="ltr">{r.plate}</span></span>
            {r.whatsapp ? <a className="btn wa sm" href={r.whatsapp} target="_blank" rel="noreferrer" onClick={() => setTimeout(() => api(`/work-orders/${r.id}/ready-notified`, { method: "POST" }).then(load), 500)}><Icon n="chat" s={14} />إبلاغ واتساب</a> : <span className="tag red">لا يوجد رقم صالح</span>}
          </div>)}</div>}
        <div className={"card " + (ready.length > 0 ? "s4" : "s12")}><h3>إجراءات سريعة</h3><div className="chips">
          <Link className="chip" to="/reception"><Icon n="wrench" s={16} />استقبال سيارة</Link><Link className="chip" to="/agenda"><Icon n="calendar" s={16} />حجز موعد</Link><Link className="chip" to="/customers"><Icon n="users" s={16} />تسجيل دفعة</Link>
          <Link className="chip" to="/parts"><Icon n="box" s={16} />قطعة جديدة</Link><Link className="chip" to="/purchasing"><Icon n="truck" s={16} />طلبية شراء</Link><Link className="chip" to="/expenses"><Icon n="wallet" s={16} />مصروف</Link></div></div>
      </div>
    </>) : <Finance month={month} />}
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
