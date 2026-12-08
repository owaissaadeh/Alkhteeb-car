import { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import QRCode from "qrcode";
import { api, jod, PREVIEW } from "../api";
import Inspection from "./Inspection";
import InvoiceSheet from "./InvoiceSheet";
import Icon from "../ui/Icon";
import { toast } from "../ui/Toast";

export default function WorkOrder() {
  const { id } = useParams(); const nav = useNavigate(); const [w, setW] = useState<any>(null); const [inv, setInv] = useState<any>(null);
  const [msg, setMsg] = useState(""); const [err, setErr] = useState(""); const [qr, setQr] = useState("");
  const [track, setTrack] = useState(""); const [thermal, setThermal] = useState(false);
  const [discount, setDiscount] = useState("0"); const [redeem, setRedeem] = useState("0");
  async function load() {
    const o = await api("/work-orders/" + id); setW(o);
    if (o.invoice) { const i = await api(`/work-orders/${id}/invoice`); setInv(i); if (i.invoice.fiscalQr) setQr(await QRCode.toDataURL(i.invoice.fiscalQr)); } else setInv(null);
  }
  useEffect(() => { load(); }, [id]);
  if (!w) return <div className="skel" style={{ height: 240 }} />;
  const waDigits = (p: string) => { const d = (p ?? "").replace(/\D/g, ""); return d.startsWith("962") ? d : d.startsWith("0") ? "962" + d.slice(1) : d; };
  async function trackLink() {
    try {
      const r = await api(`/work-orders/${id}/track-link`); if (PREVIEW) { nav(r.path); return; } // في المعاينة: اعرض ما يراه العميل مباشرة
      const url = location.origin + r.path; setTrack(url);
      const text = `مرحباً ${w.vehicle.customer.name}،\nيمكنك متابعة حالة سيارتك ${w.vehicle.make} ${w.vehicle.model} (${w.vehicle.plate}) لحظة بلحظة من هنا:\n${url}`;
      window.open(`https://wa.me/${waDigits(w.vehicle.customer.phone)}?text=${encodeURIComponent(text)}`, "_blank");
    } catch (x: any) { toast(x.message, true); }
  }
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
        <button className="btn wa" onClick={trackLink}><Icon n="chat" s={15} />إرسال رابط المتابعة</button>
        {w.invoice && <>
          <button className="btn y" onClick={() => { document.body.classList.toggle("thermal", thermal); window.print(); }}><Icon n="print" s={15} />طباعة الفاتورة</button>
          <label className="pill" style={{ margin: 0 }}><input type="checkbox" checked={thermal} onChange={(e) => setThermal(e.target.checked)} style={{ width: "auto" }} />طابعة حرارية 80mm</label>
          {w.invoice.fiscalStatus !== "SUBMITTED" && <button onClick={() => run(() => api(`/jofotara/submit/${w.invoice.id}`, { method: "POST" }), "أُرسلت للفوترة الوطنية")}>إرسال للفوترة الوطنية</button>}
          <span className={"tag " + (w.invoice.fiscalStatus === "FAILED" ? "red" : "")}>الفوترة الوطنية: {w.invoice.fiscalStatus}</span></>}
      </div>
      {track && <div className="tag" dir="ltr" style={{ userSelect: "all" }}>{track}</div>}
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
    <Inspection woId={w.id} km={w.kmIn} />
    {inv && <InvoiceSheet inv={inv} w={w} cust={cust} qr={qr} thermal={thermal} />}
  </>);
}
