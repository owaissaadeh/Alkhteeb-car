import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
type Labor = { description: string; technicianId: string; price: string; cost: string };
type PartLine = { partId: string; qty: string };
export default function NewWorkOrder() {
  const nav = useNavigate();
  const [cust, setCust] = useState<any[]>([]); const [q, setQ] = useState("");
  const [vehicleId, setVehicleId] = useState(""); const [techs, setTechs] = useState<any[]>([]); const [parts, setParts] = useState<any[]>([]);
  const [months, setMonths] = useState(""); const [nextKm, setNextKm] = useState(""); const [nextNote, setNextNote] = useState("");
  const [complaint, setComplaint] = useState(""); const [kmIn, setKm] = useState("");
  const [labor, setLabor] = useState<Labor[]>([{ description: "", technicianId: "", price: "", cost: "0" }]);
  const [used, setUsed] = useState<PartLine[]>([]); const [err, setErr] = useState("");
  useEffect(() => { api("/inventory/technicians").then(setTechs); api("/inventory/parts").then(setParts); }, []);
  useEffect(() => { api("/customers?q=" + encodeURIComponent(q)).then(setCust); }, [q]);
  const cars = cust.flatMap((c) => c.vehicles.map((v: any) => ({ ...v, owner: c.name })));
  async function save(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    try {
      const wo = await api("/work-orders", { body: {
        vehicleId: Number(vehicleId), complaint, kmIn: kmIn ? Number(kmIn) : undefined,
        nextServiceInMonths: months ? Number(months) : undefined, nextServiceKm: nextKm ? Number(nextKm) : undefined, nextServiceNote: nextNote || undefined,
        labor: labor.filter((l) => l.description).map((l) => ({ description: l.description, technicianId: l.technicianId ? Number(l.technicianId) : undefined, price: Number(l.price || 0), cost: Number(l.cost || 0) })),
        parts: used.filter((p) => p.partId).map((p) => ({ partId: Number(p.partId), qty: Number(p.qty || 1) })),
      } });
      nav("/work-orders/" + wo.id);
    } catch (x: any) { setErr(x.message); }
  }
  return (<>
    <h1>استقبال سيارة / أمر صيانة</h1>
    <form onSubmit={save}>
      <div className="card"><div className="row">
        <div><label>بحث عن العميل أو اللوحة</label><input value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div><label>السيارة</label><select required value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}><option value="">اختر</option>{cars.map((v) => <option key={v.id} value={v.id}>{v.owner} — {v.make} {v.model} ({v.plate})</option>)}</select></div>
        <div><label>العداد (كم)</label><input type="number" value={kmIn} onChange={(e) => setKm(e.target.value)} /></div>
      </div><label>شكوى العميل</label><textarea value={complaint} onChange={(e) => setComplaint(e.target.value)} /></div>
      <div className="card"><h3>الإجراءات التي تمت والفني</h3>
        {labor.map((l, i) => <div className="row" key={i}>
          <div><label>الإجراء</label><input value={l.description} onChange={(e) => setLabor(labor.map((x, j) => j === i ? { ...x, description: e.target.value } : x))} /></div>
          <div><label>الفني</label><select value={l.technicianId} onChange={(e) => setLabor(labor.map((x, j) => j === i ? { ...x, technicianId: e.target.value } : x))}><option value="">—</option>{techs.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></div>
          <div><label>السعر للعميل</label><input type="number" step="0.001" value={l.price} onChange={(e) => setLabor(labor.map((x, j) => j === i ? { ...x, price: e.target.value } : x))} /></div>
          <div><label>تكلفة الفني علينا</label><input type="number" step="0.001" value={l.cost} onChange={(e) => setLabor(labor.map((x, j) => j === i ? { ...x, cost: e.target.value } : x))} /></div>
        </div>)}
        <button type="button" className="btn g" onClick={() => setLabor([...labor, { description: "", technicianId: "", price: "", cost: "0" }])}>+ إجراء</button>
      </div>
      <div className="card"><h3>القطع المستخدمة (تُخصم من المخزون)</h3>
        {used.map((u, i) => <div className="row" key={i}>
          <div><label>القطعة</label><select value={u.partId} onChange={(e) => setUsed(used.map((x, j) => j === i ? { ...x, partId: e.target.value } : x))}><option value="">اختر</option>{parts.map((p) => <option key={p.id} value={p.id}>{p.name} (متوفر {p.qty})</option>)}</select></div>
          <div><label>الكمية</label><input type="number" min={1} value={u.qty} onChange={(e) => setUsed(used.map((x, j) => j === i ? { ...x, qty: e.target.value } : x))} /></div>
        </div>)}
        <button type="button" className="btn g" onClick={() => setUsed([...used, { partId: "", qty: "1" }])}>+ قطعة</button>
      </div>
      <div className="card"><h3>موعد الصيانة الدورية القادمة (للتذكير)</h3><div className="row">
        <div><label>بعد كم شهر</label><input type="number" min={1} max={36} value={months} onChange={(e) => setMonths(e.target.value)} /></div>
        <div><label>أو عند عداد (كم)</label><input type="number" value={nextKm} onChange={(e) => setNextKm(e.target.value)} /></div>
        <div><label>نوع الصيانة</label><input placeholder="تغيير زيت" value={nextNote} onChange={(e) => setNextNote(e.target.value)} /></div></div></div>
      {err && <div className="err">{err}</div>}<button>حفظ أمر العمل</button>
    </form></>);
}
