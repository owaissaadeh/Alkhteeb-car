import { useEffect, useState } from "react";
import { api, jod } from "../../api";
import { useLookup } from "../../ui/useLookup";

const ST: Record<string, [string, string]> = { PENDING: ["معلّق", "yel"], CLEARED: ["مصروف", ""], BOUNCED: ["مرتد", "red"] };
export default function Cheques() {
  const [list, setList] = useState<any[]>([]); const [filter, setFilter] = useState("PENDING"); const [sup, setSup] = useState<any[]>([]);
  const [f, setF] = useState({ direction: "IN", number: "", bank: "", amount: "", dueDate: "", supplierId: "" }); const [q, setQ] = useState(""); const { res } = useLookup(q); const [cust, setCust] = useState<any>(null);
  const [err, setErr] = useState("");
  const load = () => { api("/cheques" + (filter ? "?status=" + filter : "")).then(setList); }; useEffect(load, [filter]);
  useEffect(() => { api("/purchasing/suppliers").then(setSup); }, []);
  const wrap = async (fn: () => Promise<any>) => { setErr(""); try { await fn(); load(); } catch (x: any) { setErr(x.message); } };
  const today = new Date().toISOString().slice(0, 10);
  return (<>
    <form className="card" onSubmit={(e) => { e.preventDefault(); wrap(async () => { await api("/cheques", { body: { direction: f.direction, number: f.number, bank: f.bank || undefined, amount: Number(f.amount), dueDate: f.dueDate, customerId: f.direction === "IN" ? cust?.id : undefined, supplierId: f.direction === "OUT" ? Number(f.supplierId) : undefined } }); setF({ ...f, number: "", amount: "" }); setCust(null); setQ(""); }); }}>
      <h3>تسجيل شيك</h3>
      <div className="row">
        <div><label>النوع</label><select value={f.direction} onChange={(e) => setF({ ...f, direction: e.target.value })}><option value="IN">وارد (من عميل)</option><option value="OUT">صادر (لمورد)</option></select></div>
        {f.direction === "IN" ? <div style={{ position: "relative" }}><label>العميل</label>{cust ? <div className="bar" style={{ margin: 0 }}><span className="tag">{cust.name}</span><button type="button" className="btn g sm" onClick={() => setCust(null)}>تغيير</button></div> : <>
          <input placeholder="ابحث بالاسم أو الهاتف" value={q} onChange={(e) => setQ(e.target.value)} />{res.length > 0 && <div className="drop">{res.map((c) => <a key={c.id} href="#" onClick={(e) => { e.preventDefault(); setCust(c); }}><b>{c.name}</b><small dir="ltr">{c.phone}</small></a>)}</div>}</>}</div>
          : <div><label>المورد</label><select required value={f.supplierId} onChange={(e) => setF({ ...f, supplierId: e.target.value })}><option value="">اختر</option>{sup.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>}
        <div><label>رقم الشيك</label><input required dir="ltr" value={f.number} onChange={(e) => setF({ ...f, number: e.target.value })} /></div>
        <div><label>البنك</label><input value={f.bank} onChange={(e) => setF({ ...f, bank: e.target.value })} /></div>
        <div><label>المبلغ</label><input required type="number" step="0.001" min="0.001" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></div>
        <div><label>تاريخ الاستحقاق</label><input required type="date" value={f.dueDate} onChange={(e) => setF({ ...f, dueDate: e.target.value })} /></div></div>
      {err && <div className="err">{err}</div>}<button disabled={f.direction === "IN" && !cust}>حفظ</button>
      <div><small style={{ color: "var(--muted)" }}>رصيد العميل/المورد لا يتغير إلا عند «صرف» الشيك، وإذا ارتد بعد الصرف يُلغى أثره.</small></div></form>
    <div className="tabs">{[["PENDING", "معلّقة"], ["CLEARED", "مصروفة"], ["BOUNCED", "مرتدة"], ["", "الكل"]].map(([k, t]) => <button key={k} className={filter === k ? "on" : ""} onClick={() => setFilter(k)}>{t}</button>)}</div>
    <div className="card"><table><thead><tr><th>النوع</th><th>الطرف</th><th>رقم الشيك</th><th>الاستحقاق</th><th>المبلغ</th><th>الحالة</th><th></th></tr></thead>
      <tbody>{list.map((c) => { const late = c.status === "PENDING" && c.dueDate.slice(0, 10) < today; return (
        <tr key={c.id}><td>{c.direction === "IN" ? "وارد" : "صادر"}</td><td>{c.customer?.name ?? c.supplier?.name}</td><td dir="ltr" style={{ textAlign: "right" }}>{c.number}{c.bank ? ` · ${c.bank}` : ""}</td>
          <td>{new Date(c.dueDate).toLocaleDateString("ar-JO-u-nu-latn")} {late && <span className="tag red">مستحق</span>}</td><td>{jod(c.amount)}</td><td><span className={"tag " + ST[c.status][1]}>{ST[c.status][0]}</span></td>
          <td><div className="bar" style={{ margin: 0 }}>
            {c.status === "PENDING" && <><button className="btn y sm" onClick={() => wrap(() => api(`/cheques/${c.id}/status`, { body: { status: "CLEARED" } }))}>صرف</button><button className="btn r sm" onClick={() => wrap(() => api(`/cheques/${c.id}/status`, { body: { status: "BOUNCED" } }))}>ارتد</button><button className="btn g sm" onClick={() => confirm("حذف الشيك؟") && wrap(() => api("/cheques/" + c.id, { method: "DELETE" }))}>حذف</button></>}
            {c.status === "CLEARED" && <button className="btn r sm" onClick={() => confirm("ارتد بعد الصرف؟ سيُلغى أثره على الرصيد") && wrap(() => api(`/cheques/${c.id}/status`, { body: { status: "BOUNCED" } }))}>ارتد</button>}
            {c.status === "BOUNCED" && <button className="btn g sm" onClick={() => wrap(() => api(`/cheques/${c.id}/status`, { body: { status: "PENDING" } }))}>إعادة تقديم</button>}</div></td></tr>); })}
        {list.length === 0 && <tr><td colSpan={7} className="empty">لا شيكات</td></tr>}</tbody></table></div></>);
}
