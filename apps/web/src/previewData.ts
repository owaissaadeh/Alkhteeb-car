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
export function previewResponse(path: string): unknown {
  const p = path.split("?")[0];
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
