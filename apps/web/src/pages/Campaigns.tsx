import { useEffect, useState } from "react";
import { api } from "../api";

const DEF = "مرحباً {name}، معكم {shop}. ";
export default function Campaigns() {
  const [list, setList] = useState<any[]>([]); const [open, setOpen] = useState<any>(null);
  const [f, setF] = useState({ name: "", template: DEF, inactiveDays: "", hasDebt: false, vip: false, make: "", serviceDueDays: "" });
  const [pv, setPv] = useState<any>(null); const [err, setErr] = useState("");
  const load = () => api("/campaigns").then(setList);
  useEffect(() => { load(); }, []);
  const seg = () => ({ ...(f.inactiveDays ? { inactiveDays: Number(f.inactiveDays) } : {}), ...(f.hasDebt ? { hasDebt: true } : {}), ...(f.vip ? { vip: true } : {}), ...(f.make ? { make: f.make } : {}), ...(f.serviceDueDays ? { serviceDueDays: Number(f.serviceDueDays) } : {}) });
  async function preview() { setErr(""); try { setPv(await api("/campaigns/preview", { body: { segment: seg() } })); } catch (x: any) { setErr(x.message); } }
  async function create(e: React.FormEvent) { e.preventDefault(); setErr(""); try { const r = await api("/campaigns", { body: { name: f.name, template: f.template, segment: seg() } }); await load(); show(r.id); } catch (x: any) { setErr(x.message); } }
  const show = async (id: number) => setOpen(await api("/campaigns/" + id));
  async function mark(m: any, status: string) { await api("/campaigns/messages/" + m.id, { body: { status } }); show(open.id); load(); }
  const next = open?.messages.find((m: any) => m.status === "PENDING");
  return (<>
    <h1>حملات واتساب</h1>
    <p style={{ color: "var(--muted)" }}>الإرسال نصف تلقائي: يُفتح واتساب برسالة جاهزة لكل عميل وتضغط «إرسال» بنفسك. العملاء الذين رفضوا الرسائل التسويقية أو بلا رقم صالح مستبعدون تلقائياً.</p>
    <form className="card" onSubmit={create}><h3>حملة جديدة</h3>
      <div className="row">
        <div><label>اسم الحملة</label><input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
        <div><label>لم يزر منذ (يوم)</label><input type="number" min="1" value={f.inactiveDays} onChange={(e) => setF({ ...f, inactiveDays: e.target.value })} /></div>
        <div><label>ماركة السيارة</label><input value={f.make} onChange={(e) => setF({ ...f, make: e.target.value })} /></div>
        <div><label>صيانة مستحقة خلال (يوم)</label><input type="number" min="1" value={f.serviceDueDays} onChange={(e) => setF({ ...f, serviceDueDays: e.target.value })} /></div>
        <div><label><input type="checkbox" checked={f.hasDebt} onChange={(e) => setF({ ...f, hasDebt: e.target.checked })} /> عليه ذمة</label></div>
        <div><label><input type="checkbox" checked={f.vip} onChange={(e) => setF({ ...f, vip: e.target.checked })} /> عملاء VIP</label></div>
      </div>
      <label>نص الرسالة — المتغيرات: {"{name} {shop} {balance} {car} {plate} {points}"}</label>
      <textarea required rows={3} style={{ width: "100%" }} value={f.template} onChange={(e) => setF({ ...f, template: e.target.value })} />
      <div className="bar"><button type="button" className="btn g" onClick={preview}>معاينة العدد</button><button>إنشاء الحملة</button>
        {pv && <span className="tag">{pv.count} عميل {pv.sample.length ? "— " + pv.sample.join("، ") : ""}</span>}</div>
      {err && <div className="err">{err}</div>}
    </form>
    {open && <div className="card"><h3>{open.name}</h3>
      <div className="bar">{next ? <a className="btn wa" href={next.whatsapp} target="_blank" rel="noreferrer" onClick={() => setTimeout(() => mark(next, "SENT"), 400)}>إرسال التالي: {next.customer}</a> : <span className="tag">اكتملت الحملة</span>}
        <button className="btn g" onClick={() => setOpen(null)}>إغلاق</button></div>
      <table><thead><tr><th>العميل</th><th>الهاتف</th><th>الحالة</th><th></th></tr></thead><tbody>
        {open.messages.map((m: any) => <tr key={m.id}><td>{m.customer}</td><td dir="ltr">{m.phone}</td><td>{m.status === "SENT" ? "أُرسلت" : m.status === "SKIPPED" ? "تُجوّزت" : "بانتظار"}</td>
          <td>{m.status === "PENDING" && <><a href={m.whatsapp} target="_blank" rel="noreferrer" onClick={() => setTimeout(() => mark(m, "SENT"), 400)}>إرسال</a> · <a href="#" onClick={(e) => { e.preventDefault(); mark(m, "SKIPPED"); }}>تخطي</a></>}</td></tr>)}</tbody></table></div>}
    <div className="card"><h3>الحملات السابقة</h3>
      <table><thead><tr><th>الحملة</th><th>التاريخ</th><th>المرسَل</th><th></th></tr></thead><tbody>
        {list.map((c) => <tr key={c.id}><td>{c.name}</td><td>{new Date(c.createdAt).toLocaleDateString("ar-JO-u-nu-latn")}</td><td>{c.sent} / {c.total}</td>
          <td><a href="#" onClick={(e) => { e.preventDefault(); show(c.id); }}>فتح</a> · <a href="#" onClick={async (e) => { e.preventDefault(); if (confirm("حذف الحملة؟")) { await api("/campaigns/" + c.id, { method: "DELETE" }); load(); } }}>حذف</a></td></tr>)}</tbody></table></div>
  </>);
}
