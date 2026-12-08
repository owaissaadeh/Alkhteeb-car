import { useEffect, useRef, useState } from "react";
import { api } from "../api";
import Icon from "../ui/Icon";
import { toast } from "../ui/Toast";

export const CHECKS: [string, string][] = [["tires", "الإطارات"], ["brakes", "الفرامل"], ["oil", "الزيت والسوائل"], ["battery", "البطارية"], ["lights", "الأنوار"], ["wipers", "المساحات"], ["suspension", "المساعدات والعفشة"], ["ac", "المكيّف"], ["body", "الهيكل الخارجي"], ["interior", "المقصورة الداخلية"]];
const FUEL = ["فارغ", "¼", "½", "¾", "ممتلئ"];
const STATE_L: Record<string, string> = { ok: "سليم", warn: "يحتاج متابعة", bad: "يحتاج إصلاح" };

// فحص الاستلام: حالة كل بند + الوقود + العداد + ملاحظات + توقيع العميل بالإصبع/الفأرة
export default function Inspection({ woId, km }: { woId: number | string; km?: number | null }) {
  const [items, setItems] = useState<Record<string, { state: string | null; note: string }>>({}); const [fuel, setFuel] = useState<number | null>(null);
  const [odo, setOdo] = useState(km ? String(km) : ""); const [notes, setNotes] = useState(""); const [sig, setSig] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const cv = useRef<HTMLCanvasElement>(null); const drawing = useRef(false); const dirty = useRef(false);

  useEffect(() => {
    api(`/work-orders/${woId}/inspection`).then((r: any) => {
      if (!r.inspection) return;
      const m: any = {}; (r.inspection.items ?? []).forEach((i: any) => (m[i.key] = { state: i.state, note: i.note ?? "" }));
      setItems(m); setFuel(r.inspection.fuel ?? null); if (r.inspection.km) setOdo(String(r.inspection.km)); setNotes(r.inspection.notes ?? ""); setSig(r.inspection.signature ?? null); setSaved(r.inspectedAt);
    }).catch(() => {});
  }, [woId]);
  useEffect(() => { // تحميل التوقيع المحفوظ على اللوحة
    const c = cv.current; if (!c) return; const g = c.getContext("2d")!; g.clearRect(0, 0, c.width, c.height);
    if (sig) { const im = new Image(); im.onload = () => g.drawImage(im, 0, 0, c.width, c.height); im.src = sig; }
  }, [sig === null]);

  const pos = (e: React.PointerEvent) => { const c = cv.current!, r = c.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * c.width, ((e.clientY - r.top) / r.height) * c.height]; };
  const down = (e: React.PointerEvent) => { const g = cv.current!.getContext("2d")!; drawing.current = true; dirty.current = true; (e.target as Element).setPointerCapture(e.pointerId); const [x, y] = pos(e); g.beginPath(); g.moveTo(x, y); g.lineWidth = 2.4; g.lineCap = "round"; g.strokeStyle = "#0e2a1c"; };
  const move = (e: React.PointerEvent) => { if (!drawing.current) return; const g = cv.current!.getContext("2d")!; const [x, y] = pos(e); g.lineTo(x, y); g.stroke(); };
  const up = () => { drawing.current = false; };
  const clear = () => { const c = cv.current!; c.getContext("2d")!.clearRect(0, 0, c.width, c.height); dirty.current = false; setSig(null); };

  const set = (k: string, state: string) => setItems((p) => ({ ...p, [k]: { note: p[k]?.note ?? "", state: p[k]?.state === state ? null : state } }));
  async function save() {
    setBusy(true);
    try {
      const signature = dirty.current ? cv.current!.toDataURL("image/png") : sig;
      await api(`/work-orders/${woId}/inspection`, { method: "PUT", body: {
        items: CHECKS.map(([key, label]) => ({ key, label, state: items[key]?.state ?? null, ...(items[key]?.note ? { note: items[key].note } : {}) })),
        fuel, km: odo ? Math.floor(Number(odo)) : null, notes, signature: signature ?? null } });
      setSaved(new Date().toISOString()); toast("تم حفظ فحص الاستلام");
    } catch (x: any) { toast(x.message, true); } finally { setBusy(false); }
  }
  const bad = Object.values(items).filter((i) => i.state === "bad").length, warn = Object.values(items).filter((i) => i.state === "warn").length;

  return (
    <div className="card noprint">
      <div className="bar" style={{ justifyContent: "space-between" }}>
        <h3 style={{ margin: 0 }}><Icon n="check" s={16} /> فحص استلام السيارة</h3>
        <span style={{ color: "var(--muted)", fontSize: 13 }}>{saved ? `آخر حفظ: ${new Date(saved).toLocaleString("ar-JO-u-nu-latn", { dateStyle: "short", timeStyle: "short" })}` : "لم يُحفظ بعد"}{(bad > 0 || warn > 0) && ` · ${bad} للإصلاح · ${warn} للمتابعة`}</span>
      </div>
      <div className="insp-grid">
        {CHECKS.map(([k, l]) => (
          <div className="insp-row" key={k}><span>{l}</span>
            <div className="seg3">{(["ok", "warn", "bad"] as const).map((s) => <button key={s} type="button" className={`s-${s} ` + (items[k]?.state === s ? "on" : "")} onClick={() => set(k, s)} title={STATE_L[s]} aria-pressed={items[k]?.state === s}>{STATE_L[s]}</button>)}</div>
            {(items[k]?.state === "warn" || items[k]?.state === "bad") && <input className="insp-note" placeholder="ملاحظة" value={items[k]?.note ?? ""} onChange={(e) => setItems((p) => ({ ...p, [k]: { state: p[k]?.state ?? null, note: e.target.value } }))} />}
          </div>))}
      </div>
      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", marginTop: 14 }}>
        <label>مستوى الوقود<div className="fuel">{FUEL.map((f, i) => <button key={i} type="button" className={fuel === i ? "on" : ""} onClick={() => setFuel(fuel === i ? null : i)}>{f}</button>)}</div></label>
        <label>عداد المسافة (كم)<input type="number" min="0" value={odo} onChange={(e) => setOdo(e.target.value)} /></label>
        <label>ملاحظات عامة (خدوش، أغراض…)<input value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
      </div>
      <div style={{ marginTop: 14 }}>
        <div className="bar" style={{ justifyContent: "space-between" }}><b>توقيع العميل بالاستلام</b><button type="button" className="btn g sm" onClick={clear}>مسح</button></div>
        <canvas ref={cv} width={640} height={170} className="sigpad" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={up} />
      </div>
      <div className="bar" style={{ marginTop: 12 }}><button onClick={save} disabled={busy}>{busy ? "جارٍ الحفظ…" : "حفظ الفحص"}</button></div>
    </div>
  );
}
