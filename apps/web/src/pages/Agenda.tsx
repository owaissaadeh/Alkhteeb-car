import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import Icon from "../ui/Icon";
import { RingGauge } from "../ui/Charts";
import { useLookup } from "../ui/useLookup";

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s: string) => new Date(s + "T00:00:00");
const STATUS: Record<string, [string, string]> = { CONFIRMED: ["مؤكد", "blue"], PENDING: ["بانتظار التأكيد", "yel"], DONE: ["منجز", ""], CANCELLED: ["ملغي", "red"] };
const TITLES = ["فحص عام", "صيانة دورية", "تغيير زيت", "كهرباء", "ميكانيك", "سمكرة ودهان", "فحص كمبيوتر", "أخرى"];
const hhmm = (iso: string) => { const d = new Date(iso); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };

function defaultStart(day: string) { const d = parse(day); const n = new Date(); d.setHours(day === ymd(n) ? Math.min(n.getHours() + 1, 20) : 9, 0, 0, 0); return `${ymd(d)}T${pad(d.getHours())}:00`; }

export default function Agenda() {
  const nav = useNavigate();
  const [day, setDay] = useState(ymd(new Date())); const [list, setList] = useState<any[]>([]);
  const [stats, setStats] = useState<any>({ days: {}, done: 0, total: 0 }); const [next, setNext] = useState<any>(null);
  const [emps, setEmps] = useState<any[]>([]); const [show, setShow] = useState(false); const [err, setErr] = useState("");
  const [q, setQ] = useState(""); const { res } = useLookup(q); const [pick, setPick] = useState<any>(null);
  const [f, setF] = useState({ title: TITLES[0], startsAt: defaultStart(day), employeeId: "", note: "" });

  const month = day.slice(0, 7);
  const loadDay = () => api("/appointments?date=" + day).then(setList);
  const loadMeta = () => { api("/appointments?month=" + month).then(setStats); api("/appointments/next").then(setNext); };
  useEffect(() => { loadDay(); }, [day]); useEffect(() => { loadMeta(); }, [month]);
  useEffect(() => { api("/inventory/technicians").then(setEmps).catch(() => {}); }, []);
  useEffect(() => { setF((x) => ({ ...x, startsAt: defaultStart(day) })); }, [day]);

  const shift = (n: number) => { const d = parse(day); d.setDate(d.getDate() + n); setDay(ymd(d)); };
  const dObj = parse(day); const sat = new Date(dObj); sat.setDate(dObj.getDate() - ((dObj.getDay() + 1) % 7));
  const week = Array.from({ length: 7 }, (_, i) => { const d = new Date(sat); d.setDate(sat.getDate() + i); return d; });
  const first = new Date(dObj.getFullYear(), dObj.getMonth(), 1), dim = new Date(dObj.getFullYear(), dObj.getMonth() + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(first.getDay()).fill(null), ...Array.from({ length: dim }, (_, i) => i + 1)];

  async function setStatus(a: any, status: string) { await api("/appointments/" + a.id, { method: "PATCH", body: { status } }); loadDay(); loadMeta(); }
  async function del(a: any) { if (!confirm("حذف هذا الموعد؟")) return; await api("/appointments/" + a.id, { method: "DELETE" }); loadDay(); loadMeta(); }
  async function create(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    try {
      await api("/appointments", { body: { title: f.title, startsAt: new Date(f.startsAt).toISOString(), customerId: pick?.customerId, vehicleId: pick?.vehicleId, employeeId: f.employeeId ? Number(f.employeeId) : undefined, note: f.note || undefined } });
      setShow(false); setPick(null); setQ(""); setF({ ...f, note: "" }); setDay(f.startsAt.slice(0, 10)); loadDay(); loadMeta();
    } catch (x: any) { setErr(x.message); }
  }

  return (
    <div className="agenda">
      <div>
        <div className="banner"><Icon n="calendar" s={18} />{dObj.toLocaleDateString("ar-JO-u-nu-latn", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
          <div className="sp"><button className="ic" onClick={() => setDay(ymd(new Date()))} style={{ width: "auto", padding: "0 12px", fontSize: 13 }}>اليوم</button><button className="ic" aria-label="اليوم السابق" onClick={() => shift(-1)}><Icon n="right" /></button><button className="ic" aria-label="اليوم التالي" onClick={() => shift(1)}><Icon n="left" /></button></div></div>
        <div className="card">
          <div className="week">{week.map((d) => <button key={ymd(d)} className={"day" + (ymd(d) === day ? " on" : "")} onClick={() => setDay(ymd(d))}><b>{d.getDate()}</b><small>{d.toLocaleDateString("ar-JO-u-nu-latn", { weekday: "short" })}</small></button>)}</div>
          <table><thead><tr><th>الوقت</th><th>الموعد</th><th>العميل / السيارة</th><th>الفني</th><th>الحالة</th><th></th></tr></thead>
            <tbody>{list.map((a) => (
              <tr key={a.id} style={{ opacity: a.status === "CANCELLED" ? 0.55 : 1 }}>
                <td><span className="time">{hhmm(a.startsAt)}</span></td><td><b>{a.title}</b>{a.note && <div><small style={{ color: "var(--muted)" }}>{a.note}</small></div>}</td>
                <td>{a.customer?.name ?? "—"}{a.vehicle && <div><small dir="ltr">{a.vehicle.make} {a.vehicle.model} · {a.vehicle.plate}</small></div>}</td><td>{a.employee?.name ?? "—"}</td>
                <td><span className={"tag " + STATUS[a.status][1]}>{STATUS[a.status][0]}</span></td>
                <td><div className="bar" style={{ margin: 0, flexWrap: "nowrap" }}>
                  {a.vehicleId && !["DONE", "CANCELLED"].includes(a.status) && <button className="btn sm" onClick={() => nav(`/work-orders/new?vehicleId=${a.vehicleId}&appointmentId=${a.id}`)}>وصلت</button>}
                  {!["DONE", "CANCELLED"].includes(a.status) && <><button className="ic" title="تم" aria-label="تم" onClick={() => setStatus(a, "DONE")}><Icon n="check" s={16} /></button><button className="ic" title="إلغاء الموعد" aria-label="إلغاء الموعد" onClick={() => setStatus(a, "CANCELLED")}><Icon n="x" s={16} /></button></>}
                  <button className="ic" title="حذف" aria-label="حذف" onClick={() => del(a)}><Icon n="trash" s={16} /></button></div></td></tr>))}
              {list.length === 0 && <tr><td colSpan={6} className="empty">لا توجد مواعيد في هذا اليوم</td></tr>}</tbody></table>
        </div>

        {!show ? <button onClick={() => setShow(true)}><Icon n="plus" s={18} />حجز موعد جديد</button> : (
          <form className="card" onSubmit={create}>
            <h3>حجز موعد جديد</h3>
            <div className="row">
              <div style={{ position: "relative" }}><label>العميل / السيارة (بحث بالهاتف أو اللوحة)</label>
                {pick ? <div className="bar" style={{ margin: 0 }}><span className="tag">{pick.label}</span><button type="button" className="ic" aria-label="إزالة" onClick={() => setPick(null)}><Icon n="x" s={16} /></button></div> : <>
                  <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="اختياري" />
                  {res.length > 0 && <div className="drop">{res.map((c) => <div key={c.id}>
                    <a href="#" onClick={(e) => { e.preventDefault(); setPick({ customerId: c.id, label: c.name }); }}><b>{c.name}</b><small dir="ltr">{c.phone}</small></a>
                    {c.vehicles.map((v: any) => <a key={v.id} href="#" style={{ paddingInlineStart: 28 }} onClick={(e) => { e.preventDefault(); setPick({ customerId: c.id, vehicleId: v.id, label: `${c.name} — ${v.make} ${v.model} (${v.plate})` }); }}><span>{v.make} {v.model}</span><small dir="ltr">{v.plate}</small></a>)}</div>)}</div>}</>}
              </div>
              <div><label>نوع الموعد</label><select value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })}>{TITLES.map((t) => <option key={t}>{t}</option>)}</select></div>
              <div><label>الوقت</label><input type="datetime-local" required value={f.startsAt} onChange={(e) => setF({ ...f, startsAt: e.target.value })} /></div>
              <div><label>الفني</label><select value={f.employeeId} onChange={(e) => setF({ ...f, employeeId: e.target.value })}><option value="">غير محدد</option>{emps.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></div>
            </div>
            <label>ملاحظات</label><input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} style={{ marginBottom: 12 }} />
            {err && <div className="err">{err}</div>}
            <div className="bar"><button>حفظ الموعد</button><button type="button" className="btn g" onClick={() => setShow(false)}>إلغاء</button></div>
          </form>)}
      </div>

      <div>
        <div className="card">
          <div className="bar" style={{ justifyContent: "space-between" }}><b>{dObj.toLocaleDateString("ar-JO-u-nu-latn", { month: "long", year: "numeric" })}</b>
            <span style={{ display: "flex", gap: 6 }}><button className="ic" aria-label="الشهر السابق" onClick={() => { const d = new Date(dObj.getFullYear(), dObj.getMonth() - 1, 1); setDay(ymd(d)); }}><Icon n="right" s={16} /></button> <button className="ic" aria-label="الشهر التالي" onClick={() => { const d = new Date(dObj.getFullYear(), dObj.getMonth() + 1, 1); setDay(ymd(d)); }}><Icon n="left" s={16} /></button></span></div>
          <div className="cal">{["أحد", "اثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"].map((h) => <div className="h" key={h}>{h}</div>)}
            {cells.map((c, i) => c === null ? <div key={i} /> : <button key={i} className={ymd(new Date(dObj.getFullYear(), dObj.getMonth(), c)) === day ? "on" : ""} onClick={() => setDay(ymd(new Date(dObj.getFullYear(), dObj.getMonth(), c)))}>{c}{stats.days[c] ? <i /> : null}</button>)}</div>
        </div>
        <div className="card"><h3>أقرب موعد قادم</h3>
          {next ? <><div className="bar"><span className="time">{hhmm(next.startsAt)}</span><span>{new Date(next.startsAt).toLocaleDateString("ar-JO-u-nu-latn", { weekday: "long", day: "numeric", month: "long" })}</span></div>
            <div><b>{next.title}</b></div><div>{next.customer?.name ?? "—"} {next.vehicle && <small dir="ltr">· {next.vehicle.plate}</small>}</div></> : <div className="empty">لا مواعيد قادمة</div>}
        </div>
        <div className="card hl" style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div><b>{dObj.toLocaleDateString("ar-JO-u-nu-latn", { month: "long" })}</b><div>مواعيد منجزة {stats.done} من {stats.total}</div></div>
          <RingGauge pct={stats.total ? stats.done / stats.total : 0} size={96} /></div>
      </div>
    </div>);
}
