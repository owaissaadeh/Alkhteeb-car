import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import QRCode from "qrcode";
import { api, jod } from "../api";

export default function WorkOrder() {
  const { id } = useParams(); const [w, setW] = useState<any>(null); const [inv, setInv] = useState<any>(null);
  const [msg, setMsg] = useState(""); const [err, setErr] = useState(""); const [qr, setQr] = useState("");
  const [discount, setDiscount] = useState("0"); const [redeem, setRedeem] = useState("0");
  async function load() {
    const o = await api("/work-orders/" + id); setW(o);
    if (o.invoice) { const i = await api(`/work-orders/${id}/invoice`); setInv(i); if (i.invoice.fiscalQr) setQr(await QRCode.toDataURL(i.invoice.fiscalQr)); } else setInv(null);
  }
  useEffect(() => { load(); }, [id]);
  if (!w) return <p>...</p>;
  const run = async (fn: () => Promise<any>, ok: string) => { setErr(""); setMsg(""); try { await fn(); setMsg(ok); await load(); } catch (x: any) { setErr(x.message); } };
  const cust = w.vehicle.customer;
  return (<>
    <div className="noprint">
      <h1>أمر عمل #{w.id} — {w.vehicle.make} {w.vehicle.model} <span className="tag" dir="ltr">{w.vehicle.plate}</span></h1>
      <div className="bar">
        <Link className="btn g" to={`/customers/${cust.id}`}>{cust.name}</Link>
        {!w.invoice && <>
          <input type="number" step="0.001" style={{ width: 130 }} placeholder="خصم" value={discount} onChange={(e) => setDiscount(e.target.value)} />
          <button onClick={() => run(() => api(`/work-orders/${id}/invoice`, { body: { discount: Number(discount || 0), redeemPoints: Math.floor(Number(redeem || 0)) } }), "تم إصدار الفاتورة")}>إصدار فاتورة</button>
          {w.loyaltyPoints > 0 && <input type="number" min="0" max={w.loyaltyPoints} style={{ width: 150 }} placeholder={`استبدال نقاط (متاح ${w.loyaltyPoints})`} value={redeem} onChange={(e) => setRedeem(e.target.value)} />}
          {w.status !== "DONE" && <button className="btn g" onClick={() => run(() => api(`/work-orders/${id}/status`, { method: "PATCH", body: { status: "DONE" } }), "السيارة جاهزة")}>تعليم السيارة جاهزة</button>}</>}
        {w.readyLink && <a className="btn wa" href={w.readyLink} target="_blank" rel="noreferrer" onClick={() => api(`/work-orders/${id}/ready-notified`, { method: "POST" }).then(load)}>إبلاغ العميل: سيارتك جاهزة{w.readyNotifiedAt ? " (أُبلغ سابقاً)" : ""}</a>}
        {w.invoice && <>
          <button className="btn y" onClick={() => window.print()}>طباعة الفاتورة</button>
          {w.invoice.fiscalStatus !== "SUBMITTED" && <button onClick={() => run(() => api(`/jofotara/submit/${w.invoice.id}`, { method: "POST" }), "أُرسلت للفوترة الوطنية")}>إرسال للفوترة الوطنية</button>}
          <span className={"tag " + (w.invoice.fiscalStatus === "FAILED" ? "red" : "")}>الفوترة الوطنية: {w.invoice.fiscalStatus}</span></>}
      </div>
      {msg && <div className="tag">{msg}</div>}{err && <div className="err">{err}</div>}
      {inv?.invoice.fiscalError && <div className="err">{inv.invoice.fiscalError}</div>}
    </div>
    <div className="card"><h3>الإجراءات</h3><table><thead><tr><th>الإجراء</th><th>الفني</th><th>السعر</th><th className="noprint">التكلفة</th></tr></thead>
      <tbody>{w.labor.map((l: any) => <tr key={l.id}><td>{l.description}</td><td>{l.technician?.name ?? "—"}</td><td>{jod(l.price)}</td><td className="noprint">{jod(l.cost)}</td></tr>)}</tbody></table></div>
    <div className="card"><h3>القطع</h3><table><thead><tr><th>القطعة</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th></tr></thead>
      <tbody>{w.parts.map((p: any) => <tr key={p.id}><td>{p.part.name}</td><td>{p.qty}</td><td>{jod(p.unitPrice)}</td><td>{jod(p.qty * p.unitPrice)}</td></tr>)}</tbody></table></div>
    <div className="grid">
      <div className="kpi"><small>الإيراد</small><b>{jod(w.totals.revenue)}</b></div>
      <div className="kpi noprint"><small>التكلفة</small><b>{jod(w.totals.cost)}</b></div>
      <div className="kpi y noprint"><small>الربح</small><b>{jod(w.totals.profit)}</b></div>
      {inv && <div className="kpi"><small>الصافي بعد الضريبة ({jod(inv.invoice.tax)})</small><b>{jod(inv.invoice.total)}</b></div>}
    </div>
    {inv && <div className="printonly card"><b>{inv.shop.name}</b> — الرقم الضريبي: {inv.shop.taxNumber} — فاتورة #{inv.invoice.id} — {cust.name} {qr && <img src={qr} width={120} alt="QR" />}</div>}
  </>);
}
