import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api, jod } from "../api";
import Icon from "../ui/Icon";
import { toast } from "../ui/Toast";

const COLS: { key: string; title: string; statuses: string[]; to: string; tone: string }[] = [
  { key: "new", title: "جديد / بانتظار", statuses: ["ESTIMATE", "OPEN"], to: "OPEN", tone: "#7c5ce6" },
  { key: "work", title: "قيد العمل", statuses: ["IN_PROGRESS"], to: "IN_PROGRESS", tone: "#f59e0b" },
  { key: "done", title: "جاهزة للتسليم", statuses: ["DONE"], to: "DONE", tone: "#16a34a" },
  { key: "out", title: "تم التسليم (7 أيام)", statuses: ["DELIVERED"], to: "DELIVERED", tone: "#64748b" },
];
const hoursSince = (iso: string) => Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 3600000));
const age = (h: number) => (h < 1 ? "الآن" : h < 24 ? `منذ ${h} ساعة` : `منذ ${Math.floor(h / 24)} يوم`);

// لوحة كانبان لأوامر العمل: اسحب البطاقة لتغيير حالتها
export default function Board() {
  const [list, setList] = useState<any[] | null>(null); const [drag, setDrag] = useState<number | null>(null); const [over, setOver] = useState<string | null>(null);
  const load = () => api("/work-orders").then(setList);
  useEffect(() => { load(); }, []);
  const cols = useMemo(() => COLS.map((c) => ({ ...c, items: (list ?? []).filter((w) => c.statuses.includes(w.status) && (c.key !== "out" || hoursSince(w.closedAt ?? w.openedAt) < 24 * 7)).slice(0, 40) })), [list]);
  async function move(id: number, to: string) {
    const w = list!.find((x) => x.id === id); if (!w || w.status === to || (to === "OPEN" && ["ESTIMATE", "OPEN"].includes(w.status))) return;
    const prev = list; setList(list!.map((x) => (x.id === id ? { ...x, status: to } : x)));
    try { await api(`/work-orders/${id}/status`, { method: "PATCH", body: { status: to } }); toast(`أمر #${id} ← ${COLS.find((c) => c.to === to)!.title}`); }
    catch (e: any) { setList(prev); toast(e.message, true); }
  }
  if (!list) return <><h1>لوحة الورشة</h1><div className="board">{[1, 2, 3, 4].map((i) => <div key={i} className="skel" style={{ height: 320 }} />)}</div></>;
  return (<>
    <div className="bar" style={{ justifyContent: "space-between" }}><h1 style={{ margin: 0 }}>لوحة الورشة <span className="tag" style={{ verticalAlign: "middle" }}><span className="pulse" />مباشر</span></h1>
      <Link className="btn" to="/reception"><Icon n="plus" s={18} />استقبال سيارة</Link></div>
    <p style={{ color: "var(--muted)", marginTop: 4 }}>اسحب البطاقة بين الأعمدة لتحديث حالة السيارة. الحافة الحمراء = تأخير.</p>
    <div className="board">
      {cols.map((c) => (
        <div key={c.key} className={"col-k" + (over === c.key ? " over" : "")}
          onDragOver={(e) => { e.preventDefault(); setOver(c.key); }} onDragLeave={() => setOver(null)} onDrop={(e) => { e.preventDefault(); setOver(null); if (drag !== null) move(drag, c.to); setDrag(null); }}>
          <h4><i style={{ width: 10, height: 10, borderRadius: 4, background: c.tone, display: "inline-block" }} />{c.title}<span>{c.items.length}</span></h4>
          {c.items.length === 0 && <div className="empty" style={{ padding: 24 }}>لا سيارات</div>}
          {c.items.map((w) => {
            const h = hoursSince(w.openedAt), late = (w.status === "IN_PROGRESS" && h > 30) || (w.status === "OPEN" && h > 48) || (w.status === "DONE" && hoursSince(w.closedAt ?? w.openedAt) > 24);
            const rev = w.labor.reduce((s: number, l: any) => s + Number(l.price), 0) + w.parts.reduce((s: number, p: any) => s + p.qty * Number(p.unitPrice), 0);
            const techs = [...new Set<string>(w.labor.map((l: any) => l.technician?.name).filter(Boolean))];
            return (
              <Link key={w.id} to={`/work-orders/${w.id}`} className={"wk" + (late ? " late" : "") + (drag === w.id ? " drag" : "")} draggable onDragStart={() => setDrag(w.id)} onDragEnd={() => { setDrag(null); setOver(null); }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><b>{w.vehicle.make} {w.vehicle.model}</b><span className="pl">{w.vehicle.plate}</span></div>
                <div style={{ color: "var(--muted)", fontSize: 13, marginTop: 4 }}>{w.vehicle.customer.name}</div>
                <div style={{ marginTop: 8, fontSize: 13 }}>{w.complaint || w.labor[0]?.description || "—"}</div>
                <div className="mt"><span>{techs[0] ?? "بدون فني"}{techs.length > 1 && ` +${techs.length - 1}`}</span><span>{jod(rev)} د.أ</span></div>
                <div className="mt" style={{ marginTop: 6 }}><span style={{ color: late ? "var(--red)" : undefined, fontWeight: late ? 700 : 400 }}><Icon n="clock" s={13} /> {age(h)}</span><span>#{w.id}</span></div>
              </Link>);
          })}
        </div>))}
    </div>
  </>);
}
