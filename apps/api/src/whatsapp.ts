// طبقة واتساب الموحّدة (نصف تلقائي: رابط wa.me يُفتح بنقرة).
// للتحويل لاحقاً إلى WhatsApp Business API يكفي استبدال sendLink بإرسال فعلي دون لمس باقي الكود.
import { allSettings } from "./settings.js";
import { toWaNumber } from "./util.js";

export const fill = (t: string, vars: Record<string, string | number>) => t.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
export const link = (phone: string, text: string) => `https://wa.me/${toWaNumber(phone)}?text=${encodeURIComponent(text)}`;
export const validPhone = (phone: string) => phone.replace(/\D/g, "").length >= 7;

export async function templates() {
  const s = await allSettings();
  return { s, shop: s.shopName, ready: s.tplReady, debt: s.tplDebt, service: s.tplService };
}
export const money = (n: number) => n.toFixed(3);
