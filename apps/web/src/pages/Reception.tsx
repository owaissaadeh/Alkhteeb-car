import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, jod } from "../api";
import Icon from "../ui/Icon";
import { useLookup } from "../ui/useLookup";

const digitsOnly = (s: string) => s.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/\D/g, "");

export default function Reception() {
  const nav = useNavigate(); const [q, setQ] = useState(""); const { res, loading } = useLookup(q, 3);
  const [addFor, setAddFor] = useState<number | null>(null); const [err, setErr] = useState("");
  const [car, setCar] = useState({ plate: "", make: "", model: "", year: "" });
  const [nf, setNf] = useState({ name: "", phone: "", plate: "", make: "", model: "", year: "" });
  const [newCid, setNewCid] = useState<number | null>(null); // يمنع تكرار العميل عند إعادة المحاولة بعد خطأ في اللوحة
  const trimmed = q.trim(); const searched = trimmed.length >= 3 && !loading;
  const looksPhone = digitsOnly(trimmed).length >= 7 && digitsOnly(trimmed).length >= trimmed.replace(/[\s+-]/g, "").length - 1;

  const go = (vehicleId: number) => nav("/work-orders/new?vehicleId=" + vehicleId);
  async function addVehicle(customerId: number, v: typeof car) {
    return api(`/customers/${customerId}/vehicles`, { body: { plate: v.plate.trim(), make: v.make.trim(), model: v.model.trim(), year: v.year ? Number(v.year) : undefined } });
  }
  async function submitExisting(e: React.FormEvent, cid: number) {
    e.preventDefault(); setErr("");
    try { const v = await addVehicle(cid, car); go(v.id); } catch (x: any) { setErr(x.message); }
  }
  async function submitNew(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    try {
      let cid = newCid;
      if (!cid) { const c = await api("/customers", { body: { name: nf.name.trim(), phone: nf.phone.trim() } }); cid = c.id; setNewCid(cid); }
      const v = await addVehicle(cid!, nf); go(v.id);
    } catch (x: any) { setErr(x.message); }
  }
  const noMatch = searched && res.length === 0;
  useEffect(() => {
    if (!noMatch) return;
    const isName = /[\u0600-\u06FF]/.test(trimmed);
    setNf((f) => isName ? { ...f, name: f.name || trimmed } : { ...f, phone: f.phone || (looksPhone ? trimmed : ""), plate: f.plate || (!looksPhone ? trimmed : "") });
  }, [noMatch]);

  return (<>
    <div className="card hero">
      <Icon n="wrench" s={34} />
      <h1 className="t" style={{ margin: "8px 0 0" }}>استقبال سيارة</h1>
      <div style={{ color: "var(--muted)" }}>اكتب رقم هاتف العميل أو رقم السيارة أو اسمه — إن كان له ملف يظهر فوراً</div>
      <input autoFocus placeholder="مثال: 0791234567  أو  11-12345" value={q} onChange={(e) => { setQ(e.target.value); setAddFor(null); setErr(""); }} inputMode="search" dir={q && !/[\u0600-\u06FF]/.test(q) ? "ltr" : "rtl"} />
    </div>

    {loading && <div className="empty">جارٍ البحث…</div>}

    {res.map((c) => (
      <div className="card" key={c.id}>
        <div className="bar" style={{ marginBottom: 6 }}>
          <b style={{ fontSize: 18 }}>{c.name}</b><span dir="ltr" className="tag gray">{c.phone}</span>
          {c.balance > 0.0005 && <span className="tag red">عليه ذمة {jod(c.balance)}</span>}
          <Link className="btn g sm" to={`/customers/${c.id}`} style={{ marginInlineStart: "auto" }}>فتح ملف العميل</Link>
        </div>
        <div className="vgrid">
          {c.vehicles.map((v: any) => (
            <div className="vtile" key={v.id}>
              <div><b>{v.make} {v.model} {v.year ?? ""}</b><br /><span className="tag gray" dir="ltr">{v.plate}</span></div>
              <button onClick={() => go(v.id)}>استقبال</button>
            </div>))}
          {c.vehicles.length === 0 && <div className="empty">لا توجد سيارات مسجلة لهذا العميل</div>}
        </div>
        <div style={{ marginTop: 12 }}>
          {addFor !== c.id ? <button className="btn g sm" onClick={() => { setAddFor(c.id); setCar({ plate: looksPhone ? "" : trimmed, make: "", model: "", year: "" }); setErr(""); }}><Icon n="plus" s={16} />سيارة جديدة لهذا العميل</button> : (
            <form className="row" onSubmit={(e) => submitExisting(e, c.id)} style={{ alignItems: "end" }}>
              <div><label>رقم اللوحة *</label><input required dir="ltr" value={car.plate} onChange={(e) => setCar({ ...car, plate: e.target.value })} /></div>
              <div><label>الماركة *</label><input required value={car.make} onChange={(e) => setCar({ ...car, make: e.target.value })} /></div>
              <div><label>الموديل *</label><input required value={car.model} onChange={(e) => setCar({ ...car, model: e.target.value })} /></div>
              <div><label>السنة</label><input type="number" value={car.year} onChange={(e) => setCar({ ...car, year: e.target.value })} /></div>
              <div><button>حفظ وبدء الاستقبال</button></div>
            </form>)}
          {addFor === c.id && err && <div className="err">{err}</div>}
        </div>
      </div>
    ))}

    {noMatch && (
      <form className="card" onSubmit={submitNew}>
        <h3>لا يوجد ملف مطابق — إنشاء عميل وسيارة جديدين</h3>
        <div className="row">
          <div><label>اسم العميل *</label><input required value={nf.name} onChange={(e) => setNf({ ...nf, name: e.target.value })} /></div>
          <div><label>رقم الهاتف *</label><input required dir="ltr" value={nf.phone} onChange={(e) => setNf({ ...nf, phone: e.target.value })} disabled={!!newCid} /></div>
        </div>
        <div className="row">
          <div><label>رقم اللوحة *</label><input required dir="ltr" value={nf.plate} onChange={(e) => setNf({ ...nf, plate: e.target.value })} /></div>
          <div><label>الماركة *</label><input required value={nf.make} onChange={(e) => setNf({ ...nf, make: e.target.value })} /></div>
          <div><label>الموديل *</label><input required value={nf.model} onChange={(e) => setNf({ ...nf, model: e.target.value })} /></div>
          <div><label>السنة</label><input type="number" value={nf.year} onChange={(e) => setNf({ ...nf, year: e.target.value })} /></div>
        </div>
        {newCid && <div className="tag">تم إنشاء العميل — صحّح بيانات السيارة وأعد المحاولة</div>}
        {err && <div className="err">{err}</div>}
        <button>إنشاء وبدء الاستقبال</button>
      </form>)}
  </>);
}
