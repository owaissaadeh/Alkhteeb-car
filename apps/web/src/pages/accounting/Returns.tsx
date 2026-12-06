import { useEffect, useState } from "react";
import { api, jod } from "../../api";

export default function Returns() {
  const [q, setQ] = useState(""); const [invs, setInvs] = useState<any[]>([]); const [sel, setSel] = useState<any>(null); const [pick, setPick] = useState<Record<string, { on: boolean; qty: number; restock: boolean }>>({});
  const [reason, setReason] = useState(""); const [err, setErr] = useState(""); const [done, setDone] = useState<any>(null); const [notes, setNotes] = useState<any[]>([]);
  const loadNotes = () => api("/returns").then(setNotes); useEffect(() => { loadNotes(); }, []);
  useEffect(() => { const t = setTimeout(() => api("/returns/invoices?q=" + encodeURIComponent(q)).then(setInvs), 250); return () => clearTimeout(t); }, [q]);
  async function open(id: number) { setErr(""); setDone(null); const r = await api("/returns/invoices/" + id); setSel(r); setPick({}); }
  const key = (l: any) => `${l.kind}:${l.id}`;
  async function submit() {
    setErr("");
    const items = sel.lines.filter((l: any) => pick[key(l)]?.on).map((l: any) => ({ kind: l.kind, id: l.id, qty: l.kind === "PART" ? pick[key(l)].qty : 1, restock: pick[key(l)].restock }));
    if (!items.length) return setErr("اختر بنداً واحداً على الأقل");
    try { const cn = await api("/returns", { body: { invoiceId: sel.invoice.id, reason: reason || undefined, items } }); setDone(cn); setSel(null); setReason(""); loadNotes(); } catch (x: any) { setErr(x.message); }
  }
  return (<>
    <div className="card"><h3>مرتجع مبيعات (إشعار دائن)</h3>
      <input placeholder="ابحث برقم الفاتورة أو اسم العميل أو هاتفه أو اللوحة" value={q} onChange={(e) => setQ(e.target.value)} />
      <table><thead><tr><th>#</th><th>العميل</th><th>السيارة</th><th>التاريخ</th><th>الإجمالي</th><th></th></tr></thead>
        <tbody>{invs.map((i) => <tr key={i.id}><td>{i.id}</td><td>{i.customer}</td><td>{i.car} <span className="tag gray" dir="ltr">{i.plate}</span></td><td>{new Date(i.issuedAt).toLocaleDateString("ar-JO-u-nu-latn")}</td><td>{jod(i.total)}</td><td><button className="btn g sm" onClick={() => open(i.id)}>اختيار</button></td></tr>)}
          {invs.length === 0 && <tr><td colSpan={6} className="empty">لا فواتير مطابقة</td></tr>}</tbody></table></div>
    {done && <div className="card hl"><b>تم إصدار إشعار دائن #{done.id}</b> — القيمة {jod(done.total)} (منها ضريبة {jod(done.tax)}) وخُصمت من رصيد العميل.</div>}
    {sel && <div className="card"><h3>فاتورة #{sel.invoice.id} — {sel.invoice.customer} ({jod(sel.invoice.total)})</h3>
      {sel.returnedTotal > 0 && <div className="tag yel">مُرتجع سابقاً: {jod(sel.returnedTotal)}</div>}
      <table><thead><tr><th></th><th>البند</th><th>المباع</th><th>المُرتجع سابقاً</th><th>الكمية الآن</th><th>إعادة للمخزون</th></tr></thead>
        <tbody>{sel.lines.map((l: any) => { const k = key(l), p = pick[k] ?? { on: false, qty: 1, restock: true }; return (
          <tr key={k} style={{ opacity: l.available <= 0 ? 0.45 : 1 }}>
            <td><input type="checkbox" style={{ width: "auto" }} disabled={l.available <= 0} checked={p.on} onChange={(e) => setPick({ ...pick, [k]: { ...p, on: e.target.checked } })} /></td>
            <td>{l.kind === "PART" ? "قطعة: " : "عمل: "}{l.name} <small style={{ color: "var(--muted)" }}>({jod(l.unitPrice)})</small></td><td>{l.sold}</td><td>{l.returned}</td>
            <td>{l.kind === "PART" ? <input type="number" min={1} max={l.available} style={{ width: 80 }} value={p.qty} disabled={!p.on} onChange={(e) => setPick({ ...pick, [k]: { ...p, qty: Math.max(1, Math.min(l.available, Number(e.target.value) || 1)) } })} /> : "—"}</td>
            <td>{l.kind === "PART" ? <input type="checkbox" style={{ width: "auto" }} disabled={!p.on} checked={p.restock} onChange={(e) => setPick({ ...pick, [k]: { ...p, restock: e.target.checked } })} /> : "—"}</td></tr>); })}</tbody></table>
      <label style={{ marginTop: 12 }}>سبب المرتجع</label><input value={reason} onChange={(e) => setReason(e.target.value)} style={{ marginBottom: 12 }} />
      <small style={{ color: "var(--muted)", display: "block", marginBottom: 10 }}>قيمة المرتجع تُحتسب بنفس نسبة الخصم والضريبة المطبّقة على الفاتورة الأصلية. القطعة التالفة: ألغِ «إعادة للمخزون».</small>
      {err && <div className="err">{err}</div>}<div className="bar"><button onClick={submit}>إصدار إشعار الدائن</button><button className="btn g" onClick={() => setSel(null)}>إلغاء</button></div></div>}
    {!sel && err && <div className="err">{err}</div>}
    <div className="card"><h3>إشعارات الدائن السابقة</h3><table><thead><tr><th>#</th><th>الفاتورة</th><th>العميل</th><th>التاريخ</th><th>القيمة</th><th>السبب</th></tr></thead>
      <tbody>{notes.map((n) => <tr key={n.id}><td>{n.id}</td><td>{n.invoiceId}</td><td>{n.customer.name}</td><td>{new Date(n.issuedAt).toLocaleDateString("ar-JO-u-nu-latn")}</td><td>{jod(n.total)}</td><td>{n.reason}</td></tr>)}
        {notes.length === 0 && <tr><td colSpan={6} className="empty">لا مرتجعات</td></tr>}</tbody></table>
      <small style={{ color: "var(--muted)" }}>إرسال إشعار الدائن إلى الفوترة الوطنية غير مفعّل بعد.</small></div></>);
}
