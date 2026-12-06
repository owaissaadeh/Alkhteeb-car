// رقم الهاتف الأردني -> صيغة دولية لواتساب
export function toWaNumber(raw: string): string {
  let d = raw.replace(/[^\d]/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("962")) return d;
  if (d.startsWith("0")) d = d.slice(1);
  return "962" + d;
}

export function waLink(name: string, phone: string, balance: number, shop = "الخطيب كار"): string {
  const msg = `مرحباً ${name}،\nتذكير من ${shop}: المبلغ المتبقي عليكم ${balance.toFixed(3)} دينار أردني.\nنرجو التكرم بالتسديد، وشكراً لثقتكم.`;
  return `https://wa.me/${toWaNumber(phone)}?text=${encodeURIComponent(msg)}`;
}

export const num = (v: unknown) => Number(v ?? 0);

// يحوّل الأرقام العربية/الهندية إلى لاتينية ويزيل الفواصل: لإدخال المستخدم في البحث
export function normDigits(s: string): string {
  return s.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));
}
