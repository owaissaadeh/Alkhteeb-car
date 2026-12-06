import { useState } from "react";
import { api } from "../api";
export default function Import() {
  const [file, setFile] = useState<File | null>(null); const [prev, setPrev] = useState<any>(null); const [res, setRes] = useState<any>(null); const [err, setErr] = useState("");
  const fd = () => { const f = new FormData(); f.append("file", file!); return f; };
  const run = async (path: string, set: (v: any) => void) => { setErr(""); try { set(await api(path, { form: fd() })); } catch (x: any) { setErr(x.message); } };
  return (<><h1>استيراد العملاء والسيارات من إكسل</h1>
    <div className="card">
      <p>الأعمدة المدعومة: الاسم، الهاتف، رقم اللوحة، الماركة، الموديل، السنة، اللون، رقم الشاصي، الرصيد (المتبقي على العميل).</p>
      <input type="file" accept=".xlsx,.xls,.csv" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setPrev(null); setRes(null); }} />
      <div className="bar" style={{ marginTop: 12 }}>
        <button disabled={!file} onClick={() => run("/import/customers/preview", setPrev)}>معاينة</button>
        <button className="btn y" disabled={!prev} onClick={() => run("/import/customers", setRes)}>تأكيد الاستيراد</button>
      </div>{err && <div className="err">{err}</div>}
      {prev && <><p>عدد الصفوف: <b>{prev.total}</b> — أعمدة غير معروفة: {prev.unmapped.join("، ") || "لا يوجد"}</p>
        <table><thead><tr>{Object.values(prev.mapped).map((f: any) => <th key={f}>{f}</th>)}</tr></thead>
          <tbody>{prev.sample.map((r: any, i: number) => <tr key={i}>{Object.values(prev.mapped).map((f: any) => <td key={f}>{r[f]}</td>)}</tr>)}</tbody></table></>}
      {res && <p className="tag">تم: {res.customers} عميل، {res.vehicles} سيارة، تخطي {res.skipped}{res.errors.length ? ` — أخطاء: ${res.errors.length}` : ""}</p>}
    </div></>);
}
