import { jod } from "../api";

// فاتورة أنيقة: تظهر كورقة على الشاشة وتُطبع A4 (أو إيصال حراري 80mm عند تفعيل الخيار)
export default function InvoiceSheet({ inv, w, cust, qr, thermal }: { inv: any; w: any; cust: any; qr: string; thermal: boolean }) {
  const i = inv.invoice; const d = new Date(i.issuedAt).toLocaleDateString("ar-JO-u-nu-latn", { year: "numeric", month: "long", day: "numeric" });
  const lines = [...w.labor.map((l: any) => ({ t: l.description, q: 1, p: Number(l.price), tot: Number(l.price), k: "أجور" })), ...w.parts.map((p: any) => ({ t: p.part.name, q: p.qty, p: Number(p.unitPrice), tot: p.qty * Number(p.unitPrice), k: "قطعة" }))];
  return (
    <div className={"invoice-sheet" + (thermal ? " thermal" : "")}>
      <div className="inv-head"><div className="inv-brand"><span className="logo">خ</span><div><b>{inv.shop.name}</b><small>صيانة وإصلاح السيارات</small>{inv.shop.taxNumber && <small>الرقم الضريبي: {inv.shop.taxNumber}</small>}</div></div>
        <div className="inv-no"><small>فاتورة ضريبية</small><b>#{i.id}</b><small>{d}</small></div></div>
      <div className="inv-meta"><div><small>العميل</small><b>{cust.name}</b>{cust.phone && <span dir="ltr">{cust.phone}</span>}</div>
        <div><small>المركبة</small><b>{w.vehicle.make} {w.vehicle.model}</b><span dir="ltr">{w.vehicle.plate}</span></div><div><small>أمر العمل</small><b>#{w.id}</b></div></div>
      <table><thead><tr><th>البيان</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th></tr></thead>
        <tbody>{lines.map((l, n) => <tr key={n}><td>{l.t}<small>{l.k}</small></td><td>{l.q}</td><td>{jod(l.p)}</td><td>{jod(l.tot)}</td></tr>)}</tbody></table>
      <div className="inv-foot">
        <div className="inv-qr">{qr ? <img src={qr} width={110} alt="QR الفوترة الوطنية" /> : <small>لم تُرسل للفوترة الوطنية بعد</small>}</div>
        <div className="inv-tot">
          <div><span>المجموع</span><b>{jod(i.subtotal)}</b></div>
          {Number(i.discount) > 0 && <div><span>الخصم</span><b>-{jod(i.discount)}</b></div>}
          <div><span>ضريبة المبيعات</span><b>{jod(i.tax)}</b></div>
          <div className="grand"><span>الإجمالي المستحق</span><b>{jod(i.total)}</b></div>
        </div>
      </div>
      <p className="inv-thanks">شكراً لثقتكم بـ {inv.shop.name} — نتمنى لكم رحلة آمنة</p>
    </div>
  );
}
