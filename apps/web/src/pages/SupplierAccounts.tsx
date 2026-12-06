import { useEffect, useState } from "react";
import { api, jod } from "../api";

export default function SupplierAccounts({ onChange }: { onChange?: () => void }) {
  const [list, setList] = useState<any[]>([]); const [parts, setParts] = useState<any[]>([]); const [f, setF] = useState({ name: "", phone: "", openingBalance: "" });
  const [stmt, setStmt] = useState<any>(null); const [err, setErr] = useState(""); const [msg, setMsg] = useState("");
  const [ret, setRet] = useState({ supplierId: "", partId: "", qty: "1" });
  const load = () => { api("/purchasing/suppliers").then(setList); api("/inventory/parts").then(setParts); onChange?.(); };
  useEffect(() => { load(); }, []);
  const wrap = async (fn: () => Promise<any>, ok?: string) => { setErr(""); setMsg(""); try { await fn(); if (ok) setMsg(ok); load(); } catch (x: any) { setErr(x.message); } };
  const total = list.reduce((s, x) => s + Math.max(0, Number(x.balance)), 0);
  return (<>
    <form className="card" onSubmit={(e) => { e.preventDefault(); wrap(async () => { await api("/purchasing/suppliers", { body: { name: f.name, phone: f.phone || undefined, openingBalance: f.openingBalance ? Number(f.openingBalance) : undefined } }); setF({ name: "", phone: "", openingBalance: "" }); }); }}>
      <h3>الموردون وذمّمهم <span className="tag red" style={{ marginInlineStart: 8 }}>إجمالي المستحق للموردين {jod(total)}</span></h3>
      <div className="row" style={{ alignItems: "end" }}>
        <div><label>اسم المورد</label><input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
        <div><label>الهاتف</label><input dir="ltr" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></div>
        <div><label>رصيد مرحّل (مستحق له)</label><input type="number" step="0.001" min="0" value={f.openingBalance} onChange={(e) => setF({ ...f, openingBalance: e.target.value })} /></div>
        <div><button>إضافة مورد</button></div></div>
      {err && <div className="err">{err}</div>}{msg && <div className="tag">{msg}</div>}
      <table><thead><tr><th>المورد</th><th>المستحق له</th><th></th></tr></thead>
        <tbody>{list.map((s) => <tr key={s.id}><td>{s.name}</td><td><b>{jod(s.balance)}</b></td>
          <td><div className="bar" style={{ margin: 0 }}>
            <button type="button" className="btn y sm" onClick={() => { const v = prompt(`دفعة للمورد ${s.name} (دينار):`); if (v && Number(v) > 0) wrap(() => api(`/purchasing/suppliers/${s.id}/payments`, { body: { amount: Number(v) } }), "تم تسجيل الدفعة"); }}>دفعة</button>
            <button type="button" className="btn g sm" onClick={async () => setStmt(await api(`/purchasing/suppliers/${s.id}/statement`))}>كشف حساب</button></div></td></tr>)}
          {list.length === 0 && <tr><td colSpan={3} className="empty">لا موردين</td></tr>}</tbody></table>
    </form>
    {stmt && <div className="card"><div className="bar"><h3 style={{ margin: 0 }}>كشف حساب — {stmt.supplier}</h3><button type="button" className="btn g sm" onClick={() => setStmt(null)}>إغلاق</button></div>
      <table><thead><tr><th>التاريخ</th><th>البيان</th><th>له (مشتريات)</th><th>دفعنا/مرتجع</th><th>الرصيد</th></tr></thead>
        <tbody><tr><td colSpan={4}>رصيد مرحّل</td><td>{jod(stmt.opening)}</td></tr>{stmt.rows.map((r: any, i: number) => <tr key={i}><td>{new Date(r.at).toLocaleDateString("ar-JO-u-nu-latn")}</td><td>{r.type} {r.ref}</td><td>{r.debit ? jod(r.debit) : ""}</td><td>{r.credit ? jod(r.credit) : ""}</td><td>{jod(r.balance)}</td></tr>)}</tbody>
        <tfoot><tr><td colSpan={4}><b>المستحق للمورد</b></td><td><b>{jod(stmt.balance)}</b></td></tr></tfoot></table></div>}
    <form className="card" onSubmit={(e) => { e.preventDefault(); wrap(async () => { await api("/purchasing/returns", { body: { supplierId: Number(ret.supplierId), items: [{ partId: Number(ret.partId), qty: Number(ret.qty) }] } }); setRet({ supplierId: "", partId: "", qty: "1" }); }, "تم تسجيل مرتجع المشتريات وخُصم من المخزون ومن مستحق المورد"); }}>
      <h3>مرتجع مشتريات</h3><div className="row" style={{ alignItems: "end" }}>
        <div><label>المورد</label><select required value={ret.supplierId} onChange={(e) => setRet({ ...ret, supplierId: e.target.value })}><option value="">اختر</option>{list.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
        <div><label>القطعة</label><select required value={ret.partId} onChange={(e) => setRet({ ...ret, partId: e.target.value })}><option value="">اختر</option>{parts.map((p) => <option key={p.id} value={p.id}>{p.name} (متوفر {p.qty})</option>)}</select></div>
        <div><label>الكمية</label><input type="number" min={1} value={ret.qty} onChange={(e) => setRet({ ...ret, qty: e.target.value })} /></div><div><button>إرجاع للمورد</button></div></div></form>
  </>);
}
