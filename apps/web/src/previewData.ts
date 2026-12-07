// بيانات المعاينة: كل الردود فارغة (أصفار وقوائم فارغة) بنفس أشكال ردود الـAPI الحقيقية
const days = (n: number) => Array(n).fill(0);
const zeroSeries = () => { const n = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate(); return { sales: days(n), ticket: days(n), total: 0, invoices: 0, avgTicket: 0, customersServed: 0 }; };
const settings = {
  monthlyTarget: "5000", shopName: "الخطيب كار", ownerPhone: "", workStart: "09:00", salaryDayDivisor: "30",
  loyaltyRate: "1", loyaltyValue: "0.01", loyaltyVipSpend: "1000",
  tplReady: "مرحباً {name}،\nسيارتكم {car} ({plate}) جاهزة للاستلام من {shop}.{balanceLine}\nنتشرف بزيارتكم.",
  tplDebt: "مرحباً {name}،\nتذكير من {shop}: المبلغ المتبقي عليكم {balance} دينار أردني.\nنرجو التكرم بالتسديد، وشكراً لثقتكم.",
  tplService: "مرحباً {name}،\nتذكير من {shop}: حان موعد الصيانة الدورية لسيارتكم {car} ({plate}) {when}.\nللحجز يرجى التواصل معنا، وشكراً.",
};
const totals = { revenue: 0, partsCost: 0, laborCost: 0, profit: 0 };
// عميل وسيارة وأمر عمل تجريبي واحد (يظهر في المعاينة فقط)
const now = new Date().toISOString();
const cust0 = { id: 1, name: "أحمد الخطيب (عميل تجريبي)", phone: "0791234567", phone2: null, createdAt: now, openingBalance: 0, loyaltyPoints: 120, marketingOptOut: false };
const veh0 = { id: 1, customerId: 1, plate: "12-34567", make: "Toyota", model: "Camry", year: 2018, color: "أبيض", vin: null, nextServiceDate: null, nextServiceKm: null };
const tech = { id: 1, name: "فني تجريبي", jobTitle: "فني ميكانيك", isTechnician: true, baseSalary: 300, commissionRate: 5, active: true, phone: null, annualLeaveDays: 14 };
const part1 = { id: 1, sku: "OIL-5W30", name: "زيت محرك 5W30", costPrice: 6, salePrice: 9, qty: 24, minQty: 5, supplierId: null };
const part2 = { id: 2, sku: "FLT-001", name: "فلتر زيت", costPrice: 2, salePrice: 4.5, qty: 12, minQty: 3, supplierId: null };
const labor = [{ id: 1, description: "تغيير زيت وفلتر", technicianId: 1, technician: tech, hours: 1, price: 15, cost: 5 }, { id: 2, description: "فحص كمبيوتر شامل", technicianId: 1, technician: tech, hours: 1, price: 20, cost: 8 }];
const parts = [{ id: 1, partId: 1, part: part1, qty: 4, unitPrice: 9, unitCost: 6 }, { id: 2, partId: 2, part: part2, qty: 1, unitPrice: 4.5, unitCost: 2 }];
const invoice = { id: 1, workOrderId: 1, customerId: 1, total: 87.58, discount: 0, tax: 12.08, issuedAt: now, loyaltyEarned: 76, loyaltyRedeemed: 0, fiscalStatus: "PENDING", fiscalUuid: null, fiscalQr: null, fiscalError: null };
const wo0: any = { id: 1, vehicleId: 1, status: "DONE", complaint: "صيانة دورية", openedAt: now, closedAt: now, readyNotifiedAt: null, vehicle: { ...veh0, customer: cust0 }, labor, parts, invoice };
const woTotals = { laborTotal: 35, partsTotal: 40.5, revenue: 75.5, cost: 21, profit: 54.5 };
const wa = "https://wa.me/962791234567";
function demo(p: string): unknown | undefined {
  if (p === "/customers" || p === "/customers/lookup") return [{ ...cust0, vehicles: [veh0], balance: 37.58 }];
  if (p === "/customers/1") return { ...cust0, vehicles: [{ ...veh0, workOrders: [{ id: 1, status: "DONE" }] }], invoices: [invoice], payments: [{ id: 1, amount: 50, method: "CASH", paidAt: now }], balance: 37.58, whatsapp: wa };
  if (p === "/loyalty/customer/1") return { points: 120, value: 1.2, pointValue: 0.01, rate: 1, lifetimeSpend: 75.5, vip: false, vipThreshold: 1000, txns: [{ id: 1, at: now, points: 76, reason: "كسب من فاتورة #1" }, { id: 2, at: now, points: 44, reason: "تعديل يدوي: رصيد افتتاحي" }] };
  if (p === "/work-orders/1") return { ...wo0, customerBalance: 37.58, loyaltyPoints: 120, readyLink: wa, totals: woTotals };
  if (p === "/work-orders/1/invoice") return { invoice, workOrder: wo0, shop: { name: "الخطيب كار", taxNumber: "" } };
  if (p === "/work-orders/ready/pending") return [{ id: 1, customer: cust0.name, car: "Toyota Camry", plate: veh0.plate, closedAt: now, whatsapp: wa }];
  if (p === "/work-orders") return [wo0];
  if (p === "/finance/debtors") return [{ ...cust0, balance: 37.58, whatsapp: wa }];
  if (p === "/inventory/technicians" || p === "/employees") return [tech];
  if (p === "/inventory/parts") return [part1, part2];
  if (p === "/customers/vehicles/1") return { ...veh0, customer: cust0, workOrders: [wo0] };
  return undefined;
}
export function previewResponse(path: string): unknown {
  const p = path.split("?")[0];
  const d = demo(p); if (d !== undefined) return d;
  if (p === "/reports/overview") { const c = zeroSeries(); return { month: "", daysInMonth: c.sales.length, target: 5000, current: c, previous: zeroSeries(), growth: { sales: null, ticket: null, newCustomers: null, customersServed: null }, newCustomers: 0, targetProgress: 0 }; }
  if (p === "/reports/dashboard") return { period: {}, kpi: { sales: 0, collected: 0, partsCost: 0, laborCost: 0, grossProfit: 0, expenses: 0, netProfit: 0, receivables: 0, openOrders: 0, customers: 0, vehicles: 0, stockPurchases: 0, returns: 0 }, stockValue: 0, lowStock: [], ordersByStatus: [], expensesByCategory: {}, technicians: [], topParts: [] };
  if (p === "/reports/aging") return { asOf: new Date(), rows: [], totals: { carried: 0, d0_30: 0, d31_60: 0, d61_90: 0, d90: 0, total: 0 } };
  if (p === "/reports/vat") return { period: {}, invoices: 0, creditNotes: 0, taxableSales: 0, zeroRatedSales: 0, outputTax: 0, creditNoteBase: 0, creditNoteTax: 0, netTaxableSales: 0, netOutputTax: 0, rows: [], note: "ضريبة المدخلات (مشتريات) غير مسجّلة في النظام؛ الرقم أعلاه ضريبة المخرجات الصافية فقط." };
  if (p === "/profitability") return { by: "service", rows: [], totals };
  if (p === "/owner/summary") return null;
  if (p === "/appointments/next") return null;
  if (p === "/appointments" && path.includes("month=")) return { days: {}, done: 0, total: 0 };
  if (p === "/settings") return settings;
  if (p === "/returns/invoices") return [];
  return [];
}
