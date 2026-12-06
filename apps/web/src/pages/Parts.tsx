import { useEffect, useState } from "react";
import { api, jod } from "../api";
export default function Parts() {
  const [list, setList] = useState<any[]>([]); const [f, setF] = useState({ sku: "", name: "", costPrice: "", salePrice: "", qty: "0", minQty: "0" });
  const load = () => api("/inventory/parts").then(setList); useEffect(() => { load(); }, []);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  async function add(e: React.FormEvent) { e.preventDefault(); await api("/inventory/parts", { body: { ...f, costPrice: +f.costPrice, salePrice: +f.salePrice, qty: +f.qty, minQty: +f.minQty } }); load(); }
  return (<><h1>مخزون القطع</h1>
    <form className="card row" onSubmit={add}>
      {([["sku", "الرمز"], ["name", "الاسم"], ["costPrice", "سعر التكلفة"], ["salePrice", "سعر البيع"], ["qty", "الكمية"], ["minQty", "حد التنبيه"]] as const).map(([k, l]) => <div key={k}><label>{l}</label><input required value={(f as any)[k]} onChange={set(k)} /></div>)}
      <div style={{ alignSelf: "end" }}><button>إضافة قطعة</button></div>
    </form>
    <div className="card"><table><thead><tr><th>الرمز</th><th>القطعة</th><th>التكلفة</th><th>البيع</th><th>الكمية</th></tr></thead>
      <tbody>{list.map((p) => <tr key={p.id}><td>{p.sku}</td><td>{p.name}</td><td>{jod(p.costPrice)}</td><td>{jod(p.salePrice)}</td><td>{p.qty <= p.minQty ? <span className="tag red">{p.qty} (منخفض)</span> : p.qty}</td></tr>)}</tbody></table></div></>);
}
