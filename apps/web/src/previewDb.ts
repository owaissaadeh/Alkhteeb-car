// قاعدة بيانات عرض حتمية (seeded) تُولَّد عند التحميل — للمعاينة فقط (VITE_PREVIEW=1)
// كل الأرقام تُشتق من الفواتير والدفعات نفسها فتتسق لوحة التحكم مع الجداول.
const DAY = 86400000;
function rng(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const R = rng(20261208);
const rnd = (a: number, b: number) => a + R() * (b - a);
const int = (a: number, b: number) => Math.floor(rnd(a, b + 1));
const pick = <T,>(a: T[]): T => a[Math.floor(R() * a.length)];
export const r3 = (n: number) => Math.round(n * 1000) / 1000;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const NOW = new Date();
const TODAY = startOfDay(NOW);
const ago = (days: number, hour = 10) => new Date(TODAY.getTime() - days * DAY + hour * 3600000 + int(0, 50) * 60000);

const FIRST = ["محمد", "أحمد", "خالد", "عمر", "يوسف", "إبراهيم", "سامر", "ليث", "ماهر", "طارق", "نضال", "وسام", "فادي", "رامي", "باسل", "هاني", "زياد", "مؤمن", "أنس", "عدنان", "سليمان", "حسام", "مراد", "جميل", "بشار"];
const LAST = ["الخطيب", "العبادي", "الحسن", "النمري", "المصري", "الزعبي", "الطراونة", "الربضي", "القضاة", "الشوابكة", "حداد", "نصار", "العجارمة", "الصمادي", "المجالي", "الخوالدة", "عبيدات", "الرواشدة", "البطاينة", "السرحان"];
const CARS: [string, string[]][] = [["Toyota", ["Camry", "Corolla", "Yaris", "Hilux", "RAV4", "Land Cruiser"]], ["Hyundai", ["Elantra", "Sonata", "Tucson", "Accent", "i10"]], ["Kia", ["Rio", "Sportage", "Cerato", "Picanto"]], ["Nissan", ["Sunny", "Qashqai", "Altima", "Patrol"]], ["Mercedes", ["C200", "E250", "GLC"]], ["BMW", ["320i", "X5"]], ["Honda", ["Civic", "Accord", "CR-V"]], ["Volkswagen", ["Golf", "Passat"]], ["Ford", ["Focus", "Explorer"]]];
const COLORS = ["أبيض", "أسود", "فضي", "رمادي", "أزرق", "أحمر"];

// ---- الفريق
export const employees = [
  { id: 1, name: "رائد الحياري", phone: "0791110001", jobTitle: "كبير الفنيين", isTechnician: true, baseSalary: 520, commissionRate: 6, hireDate: "2019-03-01", notes: null, active: true, annualLeaveDays: 14 },
  { id: 2, name: "علاء الزغول", phone: "0791110002", jobTitle: "فني ميكانيك", isTechnician: true, baseSalary: 420, commissionRate: 5, hireDate: "2020-08-15", notes: null, active: true, annualLeaveDays: 14 },
  { id: 3, name: "مهند البطاينة", phone: "0791110003", jobTitle: "فني كهرباء", isTechnician: true, baseSalary: 450, commissionRate: 5, hireDate: "2021-01-10", notes: null, active: true, annualLeaveDays: 14 },
  { id: 4, name: "إياد المعايطة", phone: "0791110004", jobTitle: "فني سمكرة ودهان", isTechnician: true, baseSalary: 400, commissionRate: 4, hireDate: "2022-05-20", notes: null, active: true, annualLeaveDays: 14 },
  { id: 5, name: "سلمى الخطيب", phone: "0791110005", jobTitle: "موظفة استقبال", isTechnician: false, baseSalary: 380, commissionRate: 0, hireDate: "2023-02-01", notes: null, active: true, annualLeaveDays: 14 },
  { id: 6, name: "هاشم العلي", phone: "0791110006", jobTitle: "محاسب", isTechnician: false, baseSalary: 600, commissionRate: 0, hireDate: "2018-09-01", notes: null, active: true, annualLeaveDays: 14 },
];
const techs = employees.filter((e) => e.isTechnician);

// ---- الخدمات والقطع
const SERVICES: { name: string; price: [number, number]; cost: number; h: number }[] = [
  { name: "تغيير زيت وفلتر", price: [15, 25], cost: 6, h: 0.7 }, { name: "فحص كمبيوتر شامل", price: [20, 30], cost: 8, h: 0.8 }, { name: "تغيير بطارية", price: [10, 15], cost: 4, h: 0.5 },
  { name: "صيانة فرامل أمامية", price: [35, 60], cost: 15, h: 1.5 }, { name: "تبديل سيور ومضخة ماء", price: [90, 150], cost: 40, h: 4 }, { name: "فحص وشحن تكييف", price: [30, 55], cost: 12, h: 1.2 },
  { name: "ميزان وترصيص", price: [12, 20], cost: 5, h: 0.8 }, { name: "تبديل مساعدات أمامية", price: [60, 110], cost: 25, h: 2.5 }, { name: "صيانة نظام التبريد", price: [40, 80], cost: 16, h: 2 },
  { name: "سمكرة ودهان قطعة", price: [120, 260], cost: 70, h: 6 }, { name: "تشخيص أعطال كهرباء", price: [25, 50], cost: 10, h: 1.5 }, { name: "تبديل كلتش", price: [140, 220], cost: 55, h: 5 },
];
export type Part = { id: number; sku: string; name: string; costPrice: number; salePrice: number; qty: number; minQty: number; supplierId: number | null };
const PART_DEF: [string, string, number, number, number, number][] = [
  ["OIL-5W30", "زيت محرك 5W30 (لتر)", 5, 8.5, 60, 20], ["OIL-5W40", "زيت محرك 5W40 (لتر)", 6, 10, 40, 15], ["FLT-OIL", "فلتر زيت", 2, 4.5, 45, 15], ["FLT-AIR", "فلتر هواء", 3, 7, 30, 10], ["FLT-CAB", "فلتر مكيف", 3.5, 8, 6, 8],
  ["BRK-PAD-F", "فحمات فرامل أمامية", 14, 28, 12, 6], ["BRK-DSK-F", "طنابير/أقراص أمامية", 30, 58, 3, 4], ["BAT-60", "بطارية 60 أمبير", 38, 62, 7, 4], ["SPK-PLG", "بواجي (طقم)", 8, 16, 18, 6],
  ["BLT-TMG", "طقم سير تايمنج", 45, 85, 5, 3], ["WTR-PMP", "مضخة ماء", 25, 48, 4, 3], ["COOL-5L", "سائل تبريد 5 لتر", 6, 11, 22, 8], ["SHK-F", "مساعد أمامي", 40, 72, 2, 4],
  ["WPR-BLD", "مساحات زجاج", 4, 9, 25, 8], ["BLB-H7", "لمبة أمامية H7", 2.5, 6, 30, 10], ["ATF-4L", "زيت ناقل حركة (4 لتر)", 22, 38, 9, 5], ["AC-GAS", "غاز تكييف R134", 7, 15, 3, 5], ["CLT-KIT", "طقم كلتش", 75, 135, 3, 2],
];
export const parts: Part[] = PART_DEF.map(([sku, name, c, s, q, m], i) => ({ id: i + 1, sku, name, costPrice: c, salePrice: s, qty: q, minQty: m, supplierId: (i % 4) + 1 }));

export const suppliers = [
  { id: 1, name: "شركة الأمل لقطع الغيار", phone: "064100001", openingBalance: 0 }, { id: 2, name: "مؤسسة النور للزيوت", phone: "064100002", openingBalance: 0 },
  { id: 3, name: "الشرق لبطاريات السيارات", phone: "064100003", openingBalance: 0 }, { id: 4, name: "عالم الفرامل والمساعدات", phone: "064100004", openingBalance: 0 },
];

// ---- العملاء والسيارات
export type Cust = { id: number; name: string; phone: string; phone2: null; createdAt: string; openingBalance: number; loyaltyPoints: number; marketingOptOut: boolean };
export type Veh = { id: number; customerId: number; plate: string; make: string; model: string; year: number; color: string; vin: null; km: number; nextServiceDate: string | null; nextServiceKm: number | null; nextServiceNote: string | null };
export const customers: Cust[] = []; export const vehicles: Veh[] = [];
const usedNames = new Set<string>();
for (let i = 1; i <= 46; i++) {
  let name = ""; do { name = `${pick(FIRST)} ${pick(LAST)}`; } while (usedNames.has(name)); usedNames.add(name);
  const createdDays = i <= 8 ? int(1, 30) : int(10, 230);
  customers.push({ id: i, name, phone: `07${pick(["9", "8", "7"])}${String(int(1000000, 9999999))}`, phone2: null, createdAt: ago(createdDays).toISOString(), openingBalance: 0, loyaltyPoints: 0, marketingOptOut: i % 17 === 0 });
  const nv = R() < 0.3 ? 2 : 1;
  for (let k = 0; k < nv; k++) {
    const [make, models] = pick(CARS);
    vehicles.push({ id: vehicles.length + 1, customerId: i, plate: `${int(10, 59)}-${int(10000, 99999)}`, make, model: pick(models), year: int(2008, 2024), color: pick(COLORS), vin: null, km: int(30, 240) * 1000, nextServiceDate: null, nextServiceKm: null, nextServiceNote: null });
  }
}

// ---- أوامر العمل والفواتير والدفعات
export type Labor = { id: number; description: string; technicianId: number; hours: number; price: number; cost: number };
export type WP = { id: number; partId: number; qty: number; unitPrice: number; unitCost: number };
export type WO = { id: number; vehicleId: number; status: string; complaint: string; openedAt: string; closedAt: string | null; readyNotifiedAt: string | null; labor: Labor[]; parts: WP[]; invoiceId: number | null; token: string; rating?: number; ratingComment?: string; ratedAt?: string; inspection?: any; inspectedAt?: string };
export type Inv = { id: number; workOrderId: number; customerId: number; total: number; discount: number; tax: number; subtotal: number; issuedAt: string; loyaltyEarned: number; loyaltyRedeemed: number; fiscalStatus: string; fiscalUuid: null; fiscalQr: null; fiscalError: null };
export type Pay = { id: number; customerId: number; invoiceId: number | null; amount: number; method: string; paidAt: string; note: string | null };
export const workOrders: WO[] = []; export const invoices: Inv[] = []; export const payments: Pay[] = [];
const COMPLAINTS = ["صيانة دورية", "صوت في الفرامل", "السيارة تسخن", "المكيف لا يبرد", "اهتزاز في المقود", "إضاءة محرك", "صعوبة في التشغيل", "تسريب زيت", "فحص قبل السفر", "تغيير بطارية"];
let laborId = 1, wpId = 1;
function makeWO(daysAgo: number, status: string) {
  const v = pick(vehicles); const id = workOrders.length + 1;
  const nL = R() < 0.55 ? 1 : R() < 0.78 ? 2 : 3, labor: Labor[] = [];
  const used = new Set<number>();
  for (let k = 0; k < nL; k++) { let s; do { s = int(0, SERVICES.length - 1); if (SERVICES[s].price[0] >= 90 && R() < 0.7) s = int(0, 3); } while (used.has(s)); used.add(s); const sv = SERVICES[s]; labor.push({ id: laborId++, description: sv.name, technicianId: pick(techs).id, hours: sv.h, price: r3(rnd(sv.price[0], sv.price[1])), cost: sv.cost }); }
  const wps: WP[] = [];
  const nP = R() < 0.75 ? int(1, 3) : 0; const usedP = new Set<number>();
  for (let k = 0; k < nP; k++) { let p; do { p = pick(parts); } while (usedP.has(p.id)); usedP.add(p.id); wps.push({ id: wpId++, partId: p.id, qty: int(1, p.name.includes("لتر") ? 5 : 2), unitPrice: p.salePrice, unitCost: p.costPrice }); }
  const opened = ago(daysAgo, int(8, 14));
  const done = ["DONE", "DELIVERED"].includes(status);
  const closed = done ? new Date(Math.min(opened.getTime() + int(2, 30) * 3600000, Math.max(opened.getTime(), NOW.getTime() - 3600000))) : null;
  const wo: WO = { id, vehicleId: v.id, status, complaint: pick(COMPLAINTS), openedAt: opened.toISOString(), closedAt: closed ? closed.toISOString() : null, readyNotifiedAt: status === "DELIVERED" || R() < 0.3 ? (closed ?? opened).toISOString() : null, labor, parts: wps, invoiceId: null, token: Math.random().toString(36).slice(2, 12) };
  workOrders.push(wo);
  if (done) {
    const subtotal = r3(labor.reduce((s, l) => s + l.price, 0) + wps.reduce((s, p) => s + p.qty * p.unitPrice, 0));
    const discount = R() < 0.15 ? Math.round(subtotal * 0.05) : 0; const net = subtotal - discount; const tax = r3(net * 0.16);
    const inv: Inv = { id: invoices.length + 1, workOrderId: id, customerId: v.customerId, subtotal, discount, tax, total: r3(net + tax), issuedAt: closed!.toISOString(), loyaltyEarned: Math.floor(net), loyaltyRedeemed: 0, fiscalStatus: daysAgo > 3 ? "SUBMITTED" : "PENDING", fiscalUuid: null, fiscalQr: null, fiscalError: null };
    invoices.push(inv); wo.invoiceId = inv.id;
    const roll = R();
    const settle = (amt: number, d: Date) => payments.push({ id: payments.length + 1, customerId: v.customerId, invoiceId: inv.id, amount: r3(amt), method: pick(["CASH", "CASH", "CARD", "CLIQ"]), paidAt: d.toISOString(), note: null });
    if (roll < 0.74) settle(inv.total, new Date(closed!.getTime() + int(0, 3) * 3600000));
    else if (roll < 0.88) { settle(inv.total * rnd(0.4, 0.7), closed!); }
  }
  return wo;
}
// قبل 210 يوماً حتى اليوم بنمو تدريجي: الأيام القريبة أكثر نشاطاً، الجمعة عطلة
for (let d = 210; d >= 4; d--) {
  const date = new Date(TODAY.getTime() - d * DAY); if (date.getDay() === 5) continue;
  const rate = 0.9 + (210 - d) / 210 * 1.6 + (date.getDay() === 6 ? 0.5 : 0) + (d <= 14 ? 1.3 : 0) - (d >= 28 && d <= 45 ? 0.45 : 0);
  const n = Math.floor(rate) + (R() < rate % 1 ? 1 : 0);
  for (let k = 0; k < n; k++) makeWO(d, R() < 0.97 ? "DELIVERED" : "CANCELLED");
}
workOrders.filter((w) => w.status === "CANCELLED").forEach((w) => { w.closedAt = w.openedAt; });
// آخر 3 أيام: تشكيلة حية لكل الأعمدة
[["DELIVERED", 3], ["DELIVERED", 3], ["DELIVERED", 2], ["DONE", 2], ["DONE", 1], ["DONE", 1], ["DONE", 0], ["IN_PROGRESS", 1], ["IN_PROGRESS", 1], ["IN_PROGRESS", 0], ["IN_PROGRESS", 0], ["IN_PROGRESS", 0], ["OPEN", 0], ["OPEN", 0], ["OPEN", 0], ["ESTIMATE", 0]].forEach(([s, d]) => makeWO(d as number, s as string));
// ديون قديمة موزعة على الشرائح العمرية
{
  const debtors = [3, 9, 14, 21, 27, 33, 40];
  const ages = [12, 25, 41, 58, 75, 96, 130];
  debtors.forEach((cid, i) => {
    const vs = vehicles.filter((v) => v.customerId === cid); if (!vs.length) return;
    const wo = makeWO(ages[i], "DELIVERED"); wo.vehicleId = vs[0].id;
    const inv = invoices[invoices.length - 1]; inv.customerId = cid; inv.issuedAt = ago(ages[i]).toISOString();
    const lastPay = payments[payments.length - 1]; if (lastPay && lastPay.invoiceId === inv.id) payments.pop();
  });
}
// نقاط الولاء = مجموع المكتسب
for (const i of invoices) { const c = customers.find((x) => x.id === i.customerId)!; c.loyaltyPoints += i.loyaltyEarned; }
customers.forEach((c) => { c.loyaltyPoints = Math.max(0, c.loyaltyPoints - (c.id % 3 === 0 ? 120 : 0)); });
// صيانة دورية مستحقة
[2, 7, 12, 19, 26].forEach((vid, i) => { const v = vehicles[vid]; if (v) { v.nextServiceDate = new Date(TODAY.getTime() + (i - 1) * 4 * DAY).toISOString(); v.nextServiceNote = "تغيير زيت وفلتر"; } });

// ---- مصاريف وشيكات ومواعيد ومشتريات
export const expenses: { id: number; category: string; amount: number; note: string; at: string }[] = [];
for (let m = 6; m >= 0; m--) {
  const d = new Date(TODAY.getFullYear(), TODAY.getMonth() - m, 1);
  const add = (category: string, amount: number, note: string, day: number) => { const at = new Date(d.getFullYear(), d.getMonth(), day, 11); if (at <= NOW) expenses.push({ id: expenses.length + 1, category, amount, note, at: at.toISOString() }); };
  add("إيجار", 650, "إيجار الورشة", 1); add("كهرباء ومياه", r3(rnd(110, 175)), "فواتير الخدمات", 8); add("رواتب", 3200, `رواتب ${d.getMonth() + 1}/${d.getFullYear()}`, 28);
  add("صيانة معدات", r3(rnd(25, 110)), "صيانة رافعة وكمبريسور", 12); add("نثريات", r3(rnd(30, 70)), "تنظيف وضيافة", 15); add("إعلانات", r3(rnd(40, 90)), "حملة تواصل اجتماعي", 18);
}
export const cheques = [
  { id: 1, direction: "IN", number: "100482", bank: "البنك العربي", amount: 240, dueDate: new Date(TODAY.getTime() + 2 * DAY).toISOString(), status: "PENDING", customerId: 9, supplierId: null, customer: { name: customers[8].name }, supplier: null },
  { id: 2, direction: "OUT", number: "552019", bank: "بنك الإسكان", amount: 560, dueDate: new Date(TODAY.getTime() + 5 * DAY).toISOString(), status: "PENDING", customerId: null, supplierId: 1, customer: null, supplier: { name: suppliers[0].name } },
  { id: 3, direction: "IN", number: "100477", bank: "بنك القاهرة عمان", amount: 135, dueDate: new Date(TODAY.getTime() - 3 * DAY).toISOString(), status: "CLEARED", customerId: 14, supplierId: null, customer: { name: customers[13].name }, supplier: null },
  { id: 4, direction: "OUT", number: "552011", bank: "بنك الإسكان", amount: 320, dueDate: new Date(TODAY.getTime() - 9 * DAY).toISOString(), status: "CLEARED", customerId: null, supplierId: 2, customer: null, supplier: { name: suppliers[1].name } },
  { id: 5, direction: "IN", number: "100455", bank: "البنك الأهلي", amount: 90, dueDate: new Date(TODAY.getTime() - 20 * DAY).toISOString(), status: "BOUNCED", customerId: 27, supplierId: null, customer: { name: customers[26].name }, supplier: null },
];
export const appointments: any[] = [];
[[9, 0, 1, "صيانة دورية"], [10.5, 0, 2, "فحص كمبيوتر"], [12, 0, 4, "تغيير زيت"], [15, 0, 7, "صوت في الفرامل"], [9.5, 1, 10, "ميزان وترصيص"], [11, 1, 13, "فحص مكيف"], [14, 2, 18, "تغيير بطارية"], [10, 3, 22, "صيانة كاملة"], [13, 4, 25, "فحص قبل السفر"]].forEach(([h, dd, cid, title], i) => {
  const c = customers[(cid as number) - 1]; const v = vehicles.find((x) => x.customerId === c.id)!; const d = new Date(TODAY.getTime() + (dd as number) * DAY + (h as number) * 3600000);
  appointments.push({ id: i + 1, title, startsAt: d.toISOString(), status: i % 3 === 0 ? "CONFIRMED" : "PENDING", note: null, customer: { id: c.id, name: c.name, phone: c.phone }, vehicle: { id: v.id, plate: v.plate, make: v.make, model: v.model }, employee: { id: techs[i % techs.length].id, name: techs[i % techs.length].name }, customerId: c.id, vehicleId: v.id, employeeId: techs[i % techs.length].id });
});
export const purchaseOrders = [
  { id: 1, supplierId: 2, status: "RECEIVED", createdAt: ago(18).toISOString(), supplier: { name: suppliers[1].name }, items: [{ id: 1, partId: 1, qty: 40, unitCost: 5 }, { id: 2, partId: 2, qty: 20, unitCost: 6 }] },
  { id: 2, supplierId: 1, status: "ORDERED", createdAt: ago(2).toISOString(), supplier: { name: suppliers[0].name }, items: [{ id: 3, partId: 5, qty: 12, unitCost: 3.5 }, { id: 4, partId: 17, qty: 6, unitCost: 7 }] },
  { id: 3, supplierId: 4, status: "ORDERED", createdAt: ago(1).toISOString(), supplier: { name: suppliers[3].name }, items: [{ id: 5, partId: 13, qty: 8, unitCost: 40 }, { id: 6, partId: 7, qty: 6, unitCost: 30 }] },
];

// ---- مشتقات
export const custBalance = (id: number) => r3(customers.find((c) => c.id === id)!.openingBalance + invoices.filter((i) => i.customerId === id).reduce((s, i) => s + i.total, 0) - payments.filter((p) => p.customerId === id).reduce((s, p) => s + p.amount, 0));
export const woFull = (w: WO) => {
  const v = vehicles.find((x) => x.id === w.vehicleId)!; const c = customers.find((x) => x.id === v.customerId)!;
  const inv = w.invoiceId ? invoices.find((i) => i.id === w.invoiceId)! : null;
  return { id: w.id, vehicleId: w.vehicleId, status: w.status, complaint: w.complaint, openedAt: w.openedAt, closedAt: w.closedAt, readyNotifiedAt: w.readyNotifiedAt, token: w.token, vehicle: { ...v, customer: c },
    labor: w.labor.map((l) => ({ ...l, technician: employees.find((e) => e.id === l.technicianId) })), parts: w.parts.map((p) => ({ ...p, part: parts.find((x) => x.id === p.partId) })), invoice: inv };
};
export const woTotals = (w: WO) => { const lt = w.labor.reduce((s, l) => s + l.price, 0), pt = w.parts.reduce((s, p) => s + p.qty * p.unitPrice, 0), cost = w.labor.reduce((s, l) => s + l.cost, 0) + w.parts.reduce((s, p) => s + p.qty * p.unitCost, 0); return { laborTotal: r3(lt), partsTotal: r3(pt), revenue: r3(lt + pt), cost: r3(cost), profit: r3(lt + pt - cost) }; };
export const inRange = (iso: string, from: Date, to: Date) => { const t = new Date(iso).getTime(); return t >= from.getTime() && t <= to.getTime(); };

// تقييمات واقعية لجزء من الأوامر المسلَّمة (بعد توليد كل شيء كي لا تتغير بقية البيانات)
const COMMENTS = ["خدمة ممتازة وسرعة في الإنجاز", "أمانة وشغل نظيف", "سعر مناسب وفريق محترم", "تأخروا قليلاً لكن الشغل ممتاز", "أنصح فيهم", "تعامل راقٍ"];
{ let k = 0; workOrders.filter((w) => w.status === "DELIVERED" && w.closedAt).forEach((w) => {
  if ((w.id * 7919) % 100 < 38) { const x = (w.id * 31) % 100; w.rating = x < 62 ? 5 : x < 88 ? 4 : x < 96 ? 3 : 2; w.ratingComment = x < 40 ? COMMENTS[k++ % COMMENTS.length] : ""; w.ratedAt = w.closedAt!; }
}); }
