import { useEffect, useState } from "react";
import { api, jod } from "../api";

export default function StockCount() {
  const [list, setList] = useState<any[]>([]); const [cur, setCur] = useState<any>(null); const [vals, setVals] = useState<Record<number, string>>({}); const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  const load = () => api("/stock-counts").then(setList);
  const open = async (id: number) => { const c = await api("/stock-counts/" + id); setCur(c); setVals(Object.fromEntries(c.lines.map((l: any) => [l.id, l.countedQty === null ? "" : String(l.countedQty)]))); };
  useEffect(() => { load(); }, []);
  const run = async (fn: () => Promise<any>, ok?: string) => { setErr(""); setMsg(""); try { const r = await fn(); if (ok) setMsg(ok); await load(); return r; } catch (x: any) { setErr(x.message); } };
  async function save() {
    const lines = cur.lines.filter((l: any) => vals[l.id] !== "" && vals[l.id] !== undefined).map((l: any) => ({ lineId: l.id, countedQty: Number(vals[l.id]) }));
    if (lines.length) await run(() => api(`/stock-counts/${cur.id}/lines`, { method: "PUT", body: { lines } }), "تم حفظ الكميات"); await open(cur.id);
  }
  async function post() {
    if (!confirm("ترحيل الجرد سيعدّل كميات المخزون الفعلية بالفروقات. متابعة؟")) return;
    await save(); const r = await run(() => api(`/stock-counts/${cur.id}/post`, { method: "POST" })); if (r) { setMsg(`تم الترحيل: ${r.adjusted} صنف عُدّل، قيمة الفروقات ${jod(r.diffValue)} د.أ${r.uncounted ? ` (${r.uncounted} صنف لم يُعدّ وبقي كما هو)` : ""}`); await open(cur.id); }
  }
  const isOpen = cur?.status === "OPEN";
  return (<>
    <h1>جرد المخزون</h1>
    {msg && <div className="tag">{msg}</div>}{err && <div className="err">{err}</div>}
    <div className="bar"><button onClick={async () => { const r = await run(() => api("/stock-counts", { body: {} })); if (r) open(r.id); }}>بدء جرد جديد</button></div>
    <div className="card"><h3>الجرود</h3><table><thead><tr><th>#</th><th>التاريخ</th><th>الحالة</th><th>المُعَدّ</th><th>قيمة الفروقات</th><th></th></tr></thead><tbody>
      {list.map((c) => <tr key={c.id}><td>{c.id}</td><td>{new Date(c.createdAt).toLocaleDateString("ar-JO-u-nu-latn")}</td><td>{c.status === "OPEN" ? "مفتوح" : "مُرحَّل"}</td><td>{c.counted} / {c.lines}</td><td>{c.status === "POSTED" ? jod(c.diffValue) : "—"}</td>
        <td><a href="#" onClick={(e) => { e.preventDefault(); open(c.id); }}>فتح</a>{c.status === "OPEN" && <> · <a href="#" onClick={async (e) => { e.preventDefault(); if (confirm("حذف الجرد المفتوح؟")) { await run(() => api("/stock-counts/" + c.id, { method: "DELETE" })); if (cur?.id === c.id) setCur(null); } }}>حذف</a></>}</td></tr>)}</tbody></table></div>
    {cur && <div className="card"><h3>جرد #{cur.id} {isOpen ? "— أدخل الكميات الفعلية" : "(مُرحَّل)"}</h3>
      {isOpen && <div className="bar"><button className="btn g" onClick={save}>حفظ</button><button onClick={post}>ترحيل الجرد</button></div>}
      <table><thead><tr><th>الرمز</th><th>القطعة</th><th>كمية النظام</th><th>الفعلية</th><th>الفرق</th><th>قيمة الفرق</th></tr></thead><tbody>
        {cur.lines.map((l: any) => { const v = vals[l.id]; const diff = v === "" || v === undefined ? null : Number(v) - l.currentQty; return <tr key={l.id}><td dir="ltr">{l.sku}</td><td>{l.name}</td><td>{l.currentQty}</td>
          <td>{isOpen ? <input type="number" min="0" step="1" style={{ width: 90 }} value={v ?? ""} onChange={(e) => setVals({ ...vals, [l.id]: e.target.value })} /> : l.countedQty ?? "—"}</td>
          <td style={{ color: diff ? (diff < 0 ? "#c0392b" : "#2f9e44") : undefined }}>{isOpen ? diff ?? "—" : l.diff ?? "—"}</td><td>{l.diffValue ?? "—"}</td></tr>; })}</tbody></table></div>}
  </>);
}
