import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { api, jod } from "../api";
const METHODS: Record<string, string> = { CASH: "نقداً", CARD: "بطاقة", TRANSFER: "حوالة", CHEQUE: "شيك" };
export default function Receipt() {
  const { id } = useParams(); const [d, setD] = useState<any>(null);
  useEffect(() => { api("/finance/payments/" + id).then(setD); }, [id]);
  if (!d) return <p>...</p>;
  const p = d.payment;
  return (<>
    <div className="bar noprint"><button className="btn y" onClick={() => window.print()}>طباعة السند</button></div>
    <div className="card receipt">
      <div className="rhead"><div><div className="brand" style={{ color: "#1a1a1a" }}>ALKHATEEB <span style={{ color: "#2f9e44" }}>CAR</span></div>
        <small>{d.shop.name}{d.shop.taxNumber && ` — الرقم الضريبي: ${d.shop.taxNumber}`}</small></div>
        <div style={{ textAlign: "left" }}><h2 style={{ margin: 0 }}>سند قبض</h2><small>رقم: {p.id}</small><br /><small>التاريخ: {new Date(p.paidAt).toLocaleDateString("ar-JO-u-nu-latn")}</small></div></div>
      <table><tbody>
        <tr><th>استلمنا من السيد/ة</th><td>{p.customer.name}</td></tr>
        <tr><th>مبلغ وقدره</th><td><b style={{ fontSize: 20 }}>{jod(p.amount)}</b></td></tr>
        <tr><th>طريقة الدفع</th><td>{METHODS[p.method] ?? p.method}</td></tr>
        {p.invoiceId && <tr><th>عن فاتورة رقم</th><td>{p.invoiceId}</td></tr>}
        {p.note && <tr><th>ملاحظات</th><td>{p.note}</td></tr>}
        <tr><th>الرصيد المتبقي بعد هذه الدفعة</th><td>{jod(d.balanceAfter)}</td></tr>
      </tbody></table>
      <div className="sign"><div>توقيع المستلم: ____________</div><div>توقيع العميل: ____________</div></div>
    </div></>);
}
