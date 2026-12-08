import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { api, PREVIEW } from "../api";
import Icon from "../ui/Icon";

const STEPS: { k: string[]; t: string; d: string; i: string }[] = [
  { k: ["ESTIMATE", "OPEN", "IN_PROGRESS", "DONE", "DELIVERED"], t: "تم استلام السيارة", d: "سُجّلت سيارتك وفُتح أمر العمل", i: "car" },
  { k: ["IN_PROGRESS", "DONE", "DELIVERED"], t: "قيد الإصلاح", d: "فريقنا يعمل على سيارتك الآن", i: "wrench" },
  { k: ["DONE", "DELIVERED"], t: "السيارة جاهزة", d: "يمكنك استلامها في أي وقت", i: "check" },
  { k: ["DELIVERED"], t: "تم التسليم", d: "شكراً لثقتكم", i: "star" },
];
const STATE_L: Record<string, string> = { ok: "سليم", warn: "يحتاج متابعة", bad: "يحتاج إصلاح" };
const FUEL = ["فارغ", "¼", "½", "¾", "ممتلئ"];

// صفحة متابعة عامة للعميل (بلا تسجيل دخول). تعرض حالة السيارة وفحص الاستلام وتتيح التقييم.
export default function Track() {
  const { token } = useParams(); const nav = useNavigate(); const [d, setD] = useState<any>(null); const [err, setErr] = useState("");
  const [stars, setStars] = useState(0); const [comment, setComment] = useState(""); const [busy, setBusy] = useState(false);
  const load = () => api("/public/track/" + token).then(setD).catch((x) => setErr(x.message));
  useEffect(() => { load(); }, [token]);
  async function rate() { setBusy(true); try { await api(`/public/track/${token}/rating`, { method: "POST", body: { stars, comment } }); load(); } catch (x: any) { setErr(x.message); } finally { setBusy(false); } }
  if (err && !d) return <div className="track"><div className="track-card" style={{ textAlign: "center" }}><h2>تعذّر فتح الرابط</h2><p style={{ color: "var(--muted)" }}>{err}</p></div></div>;
  if (!d) return <div className="track"><div className="track-card"><div className="skel" style={{ height: 200 }} /></div></div>;
  const idx = STEPS.reduce((n, s, i) => (s.k.includes(d.status) ? i : n), 0);
  const insp = d.inspection; const bad = insp?.items.filter((i: any) => i.state === "bad") ?? []; const warn = insp?.items.filter((i: any) => i.state === "warn") ?? [];
  return (
    <div className="track">
      {PREVIEW && <button className="btn g sm track-back" onClick={() => nav(-1)}>← العودة للنظام (هذه صفحة العميل)</button>}
      <div className="track-card">
        <div className="track-head"><span className="logo">خ</span><div><b>{d.shop}</b><small>متابعة حالة سيارتك</small></div></div>
        <h2>أهلاً {d.customer} 👋</h2>
        <div className="track-car"><Icon n="car" s={22} /><div><b>{d.car}</b><small dir="ltr">{d.plate}</small></div><span>أمر #{d.orderNo}</span></div>
        {d.status === "CANCELLED" ? <p className="err">أُلغي هذا الأمر. للاستفسار تواصل مع الورشة.</p> : (
          <ol className="steps">{STEPS.map((s, i) => <li key={i} className={i < idx ? "done" : i === idx ? "now" : ""}><span className="dot"><Icon n={i < idx ? "check" : s.i} s={16} /></span><div><b>{s.t}</b><small>{i <= idx ? s.d : ""}</small></div></li>)}</ol>)}
        {d.work.length > 0 && <><h3>الأعمال المنفّذة</h3><ul className="work">{d.work.map((w: string, i: number) => <li key={i}>{w}</li>)}</ul></>}
        {insp && <><h3>فحص الاستلام</h3>
          <div className="insp-sum"><span className="tag">{insp.items.filter((i: any) => i.state === "ok").length} سليم</span>{warn.length > 0 && <span className="tag y">{warn.length} للمتابعة</span>}{bad.length > 0 && <span className="tag red">{bad.length} للإصلاح</span>}{insp.fuel != null && <span className="tag gray">الوقود: {FUEL[insp.fuel]}</span>}</div>
          <ul className="work">{insp.items.filter((i: any) => i.state).map((i: any) => <li key={i.key}><span className={"dotc " + i.state} />{i.label}: <b>{STATE_L[i.state]}</b>{i.note ? ` — ${i.note}` : ""}</li>)}</ul></>}
        {d.rating ? <div className="rated">شكراً لتقييمك: {"★".repeat(d.rating)}{"☆".repeat(5 - d.rating)}{d.ratingComment && <small>«{d.ratingComment}»</small>}</div>
          : d.canRate ? <div className="rate"><h3>كيف كانت تجربتك؟</h3>
            <div className="stars" role="radiogroup" aria-label="التقييم">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" className={n <= stars ? "on" : ""} onClick={() => setStars(n)} aria-label={`${n} نجوم`}>★</button>)}</div>
            <textarea rows={2} placeholder="تعليق (اختياري)" value={comment} onChange={(e) => setComment(e.target.value)} />
            {err && <div className="err">{err}</div>}
            <button disabled={!stars || busy} onClick={rate}>{busy ? "جارٍ الإرسال…" : "إرسال التقييم"}</button></div> : null}
      </div>
    </div>
  );
}
