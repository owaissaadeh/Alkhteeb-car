import { useEffect, useState } from "react";
import { api } from "../api";

const FIELDS: [string, string, boolean][] = [
  ["shopName", "اسم المحل", false], ["ownerPhone", "هاتف المالك (للملخص اليومي)", false], ["monthlyTarget", "الهدف الشهري (د.أ)", false],
  ["workStart", "بداية الدوام (HH:MM) — بعدها يُسجَّل تأخير", false], ["salaryDayDivisor", "قاسم يوم الراتب لخصم الغياب (الراتب ÷ القاسم)", false],
  ["loyaltyRate", "نقاط لكل دينار", false], ["loyaltyValue", "قيمة النقطة (د.أ)", false], ["loyaltyVipSpend", "حد الإنفاق لتصنيف VIP (د.أ)", false],
  ["tplReady", "رسالة «سيارتك جاهزة»", true], ["tplDebt", "رسالة تذكير الدين", true], ["tplService", "رسالة تذكير الصيانة", true],
];
export default function Settings() {
  const [v, setV] = useState<Record<string, string>>({}); const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  const load = () => api("/settings").then(setV);
  useEffect(() => { load(); }, []);
  async function save(k: string) { setErr(""); setMsg(""); try { await api("/settings", { method: "PUT", body: { key: k, value: v[k] } }); setMsg("تم الحفظ"); } catch (x: any) { setErr(x.message); } }
  async function reset(k: string) { await api("/settings/" + k, { method: "DELETE" }); load(); }
  return (<>
    <h1>الإعدادات</h1>
    <p style={{ color: "var(--muted)" }}>متغيرات القوالب: {"{name} {shop} {balance} {car} {plate} {when} {points} {balanceLine}"}</p>
    {msg && <div className="tag">{msg}</div>}{err && <div className="err">{err}</div>}
    <div className="card">{FIELDS.map(([k, t, long]) => <div key={k} style={{ marginBottom: 12 }}><label>{t}</label>
      <div className="bar">{long ? <textarea rows={3} style={{ flex: 1 }} value={v[k] ?? ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} /> : <input style={{ flex: 1 }} value={v[k] ?? ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} />}
        <button onClick={() => save(k)}>حفظ</button><button className="btn g" onClick={() => reset(k)}>افتراضي</button></div></div>)}</div>
  </>);
}
