// ردود API وهمية للمعاينة مشتقة من previewDb (قراءة + حركة كانبان وإبلاغ العميل في الذاكرة)
import * as db from "./previewDb";
const { customers, vehicles, workOrders, invoices, payments, parts, employees, suppliers, expenses, cheques, appointments, purchaseOrders, r3, woFull, woTotals, custBalance, inRange } = db;
const WA = (phone: string) => `https://wa.me/962${phone.replace(/^0/, "")}`;
const monthRange = (m: string) => { const [y, mo] = m.split("-").map(Number); return { from: new Date(y, mo - 1, 1), to: new Date(y, mo, 0, 23, 59, 59) }; };
const q = (path: string) => new URLSearchParams(path.split("?")[1] ?? "");
const netOf = (i: db.Inv) => i.total - i.tax;
const settings: Record<string, string> = {
  monthlyTarget: "12000", shopName: "الخطيب كار", ownerPhone: "0791234567", workStart: "09:00", salaryDayDivisor: "30", loyaltyRate: "1", loyaltyValue: "0.01", loyaltyVipSpend: "1000",
  tplReady: "مرحباً {name}،\nسيارتكم {car} ({plate}) جاهزة للاستلام من {shop}.{balanceLine}\nنتشرف بزيارتكم.",
  tplDebt: "مرحباً {name}،\nتذكير من {shop}: المبلغ المتبقي عليكم {balance} دينار أردني.\nنرجو التكرم بالتسديد، وشكراً لثقتكم.",
  tplService: "مرحباً {name}،\nتذكير من {shop}: حان موعد الصيانة الدورية لسيارتكم {car} ({plate}) {when}.\nللحجز يرجى التواصل معنا، وشكراً.",
};
const cust = (c: db.Cust) => ({ ...c, vehicles: vehicles.filter((v) => v.customerId === c.id) });

function series(from: Date, to: Date) {
  const n = new Date(from.getFullYear(), from.getMonth() + 1, 0).getDate(); const sales = Array(n).fill(0), cnt = Array(n).fill(0), cs = new Set<number>();
  for (const i of invoices) if (inRange(i.issuedAt, from, to)) { const d = new Date(i.issuedAt).getDate() - 1; sales[d] += netOf(i); cnt[d]++; cs.add(i.customerId); }
  const total = sales.reduce((a, b) => a + b, 0), c = cnt.reduce((a, b) => a + b, 0);
  return { sales: sales.map((x) => r3(x)), ticket: sales.map((s, i) => (cnt[i] ? r3(s / cnt[i]) : 0)), total: r3(total), invoices: c, avgTicket: c ? r3(total / c) : 0, customersServed: cs.size };
}
const todayStr = () => new Date().toLocaleDateString("sv-SE");
const pct = (a: number, b: number) => (b > 0 ? ((a - b) / b) * 100 : null);

function overview(month: string) {
  const cur = monthRange(month); const [y, m] = month.split("-").map(Number); const prev = monthRange(`${m === 1 ? y - 1 : y}-${String(m === 1 ? 12 : m - 1).padStart(2, "0")}`);
  const c = series(cur.from, cur.to), p = series(prev.from, prev.to);
  // نمو الشهر الجاري يُقارَن بالفترة نفسها من الشهر السابق (من بداية الشهر حتى اليوم نفسه)
  const isNow = month === todayStr().slice(0, 7); const dom = new Date().getDate();
  const prevCmp = isNow ? series(prev.from, new Date(prev.from.getFullYear(), prev.from.getMonth(), dom, 23, 59, 59)) : p;
  const newCur = customers.filter((x) => inRange(x.createdAt, cur.from, cur.to)).length, newPrev = customers.filter((x) => inRange(x.createdAt, prev.from, prev.to)).length;
  const rated = workOrders.filter((w) => w.rating && w.ratedAt && inRange(w.ratedAt, cur.from, cur.to));
  return { rating: { avg: rated.length ? rated.reduce((s, w) => s + w.rating!, 0) / rated.length : null, count: rated.length }, month, daysInMonth: c.sales.length, target: 12000, current: c, previous: p, growth: { sales: pct(c.total, prevCmp.total), ticket: pct(c.avgTicket, prevCmp.avgTicket), newCustomers: pct(newCur, newPrev), customersServed: pct(c.customersServed, prevCmp.customersServed) }, newCustomers: newCur, targetProgress: c.total / 12000 };
}
function dashboard(from: Date, to: Date) {
  const inv = invoices.filter((i) => inRange(i.issuedAt, from, to)); let partsCost = 0, laborCost = 0; const byTech: Record<string, { jobs: number; revenue: number }> = {}, byPart: Record<string, { qty: number; revenue: number }> = {};
  for (const i of inv) { const w = workOrders.find((x) => x.id === i.workOrderId)!; for (const l of w.labor) { laborCost += l.cost; const n = employees.find((e) => e.id === l.technicianId)!.name; (byTech[n] ??= { jobs: 0, revenue: 0 }).jobs++; byTech[n].revenue += l.price; } for (const p of w.parts) { partsCost += p.qty * p.unitCost; const n = parts.find((x) => x.id === p.partId)!.name; (byPart[n] ??= { qty: 0, revenue: 0 }).qty += p.qty; byPart[n].revenue += p.qty * p.unitPrice; } }
  const sales = inv.reduce((s, i) => s + netOf(i), 0); const ex = expenses.filter((e) => inRange(e.at, from, to)); const exp: Record<string, number> = {}; ex.forEach((e) => (exp[e.category] = (exp[e.category] ?? 0) + e.amount));
  const expTotal = ex.reduce((s, e) => s + e.amount, 0); const gp = sales - partsCost - laborCost;
  const statuses: Record<string, number> = {}; workOrders.filter((w) => inRange(w.openedAt, from, to)).forEach((w) => (statuses[w.status] = (statuses[w.status] ?? 0) + 1));
  return { period: { from, to }, kpi: { sales: r3(sales), collected: r3(payments.filter((p) => inRange(p.paidAt, from, to)).reduce((s, p) => s + p.amount, 0)), partsCost: r3(partsCost), laborCost: r3(laborCost), grossProfit: r3(gp), expenses: r3(expTotal), netProfit: r3(gp - expTotal), receivables: r3(customers.reduce((s, c) => s + Math.max(0, custBalance(c.id)), 0)), openOrders: workOrders.filter((w) => ["OPEN", "IN_PROGRESS"].includes(w.status)).length, customers: customers.length, vehicles: vehicles.length, stockPurchases: 0, returns: 0 },
    stockValue: r3(parts.reduce((s, p) => s + p.qty * p.costPrice, 0)), lowStock: parts.filter((p) => p.qty <= p.minQty).map((p) => ({ id: p.id, name: p.name, qty: p.qty, minQty: p.minQty })), ordersByStatus: Object.entries(statuses).map(([status, _count]) => ({ status, _count })),
    expensesByCategory: Object.fromEntries(Object.entries(exp).map(([k, v]) => [k, r3(v)])), technicians: Object.entries(byTech).map(([name, v]) => ({ name, ...v, revenue: r3(v.revenue) })).sort((a, b) => b.revenue - a.revenue), topParts: Object.entries(byPart).map(([name, v]) => ({ name, ...v, revenue: r3(v.revenue) })).sort((a, b) => b.revenue - a.revenue).slice(0, 10) };
}
function profitability(by: string, from: Date, to: Date) {
  const acc = new Map<string, { label: string; revenue: number; partsCost: number; laborCost: number; count: number }>();
  const bump = (k: string, label: string, d: any) => { const a = acc.get(k) ?? { label, revenue: 0, partsCost: 0, laborCost: 0, count: 0 }; acc.set(k, a); a.revenue += d.revenue ?? 0; a.partsCost += d.partsCost ?? 0; a.laborCost += d.laborCost ?? 0; a.count += d.count ?? 0; };
  for (const i of invoices.filter((x) => inRange(x.issuedAt, from, to))) {
    const w = workOrders.find((x) => x.id === i.workOrderId)!; const v = vehicles.find((x) => x.id === w.vehicleId)!; const c = customers.find((x) => x.id === v.customerId)!;
    const gross = w.labor.reduce((s, l) => s + l.price, 0) + w.parts.reduce((s, p) => s + p.qty * p.unitPrice, 0); const ratio = gross ? netOf(i) / gross : 0;
    const key = (kind: "L" | "P", l?: any) => by === "make" ? [v.make, v.make] : by === "customer" ? ["c" + c.id, c.name] : by === "technician" ? (kind === "L" ? ["e" + l.technicianId, employees.find((e) => e.id === l.technicianId)!.name] : ["none", "قطع الغيار (بدون فني)"]) : kind === "L" ? [l.description, l.description] : ["parts", "قطع الغيار"];
    for (const l of w.labor) { const [k, n] = key("L", l); bump(k, n, { revenue: l.price * ratio, laborCost: l.cost, count: 1 }); }
    for (const p of w.parts) { const [k, n] = key("P"); bump(k, n, { revenue: p.qty * p.unitPrice * ratio, partsCost: p.qty * p.unitCost }); }
  }
  const rows = [...acc.entries()].map(([key, a]) => { const profit = a.revenue - a.partsCost - a.laborCost; return { key, label: a.label, count: a.count, revenue: r3(a.revenue), partsCost: r3(a.partsCost), laborCost: r3(a.laborCost), profit: r3(profit), margin: a.revenue > 0 ? Math.round((profit / a.revenue) * 1000) / 10 : null }; }).sort((a, b) => b.profit - a.profit);
  return { by, rows, totals: { revenue: r3(rows.reduce((s, r) => s + r.revenue, 0)), partsCost: r3(rows.reduce((s, r) => s + r.partsCost, 0)), laborCost: r3(rows.reduce((s, r) => s + r.laborCost, 0)), profit: r3(rows.reduce((s, r) => s + r.profit, 0)) } };
}
function aging() {
  const rows: any[] = []; const tot = { carried: 0, d0_30: 0, d31_60: 0, d61_90: 0, d90: 0, total: 0 };
  for (const c of customers) {
    let credit = payments.filter((p) => p.customerId === c.id).reduce((s, p) => s + p.amount, 0); const a = { carried: 0, d0_30: 0, d31_60: 0, d61_90: 0, d90: 0, total: 0 };
    for (const i of invoices.filter((x) => x.customerId === c.id).sort((x, y) => x.issuedAt.localeCompare(y.issuedAt))) {
      const use = Math.min(credit, i.total); credit -= use; const left = i.total - use; if (left < 0.0005) continue;
      const age = (Date.now() - new Date(i.issuedAt).getTime()) / 86400000; a[age <= 30 ? "d0_30" : age <= 60 ? "d31_60" : age <= 90 ? "d61_90" : "d90"] += left;
    }
    a.total = a.d0_30 + a.d31_60 + a.d61_90 + a.d90; if (a.total < 0.0005) continue;
    (Object.keys(a) as (keyof typeof a)[]).forEach((k) => { a[k] = r3(a[k]); tot[k] = r3(tot[k] + a[k]); }); rows.push({ id: c.id, name: c.name, phone: c.phone, ...a });
  }
  return { asOf: new Date(), rows: rows.sort((x, y) => y.total - x.total), totals: tot };
}
function vat(from: Date, to: Date) {
  const inv = invoices.filter((i) => inRange(i.issuedAt, from, to)); const base = r3(inv.reduce((s, i) => s + netOf(i), 0)), tax = r3(inv.reduce((s, i) => s + i.tax, 0));
  return { period: { from, to }, invoices: inv.length, creditNotes: 0, taxableSales: base, zeroRatedSales: 0, outputTax: tax, creditNoteBase: 0, creditNoteTax: 0, netTaxableSales: base, netOutputTax: tax, rows: inv.map((i) => ({ id: i.id, issuedAt: i.issuedAt, customer: customers.find((c) => c.id === i.customerId)!.name, base: r3(netOf(i)), tax: i.tax, total: i.total })), note: "ضريبة المدخلات (مشتريات) غير مسجّلة في النظام؛ الرقم أعلاه ضريبة المخرجات الصافية فقط." };
}
function payroll(month: string) {
  const { from, to } = monthRange(month); const paid = month < todayStr().slice(0, 7);
  return employees.map((e) => {
    const lab = invoices.filter((i) => inRange(i.issuedAt, from, to)).flatMap((i) => workOrders.find((w) => w.id === i.workOrderId)!.labor).filter((l) => l.technicianId === e.id).reduce((s, l) => s + l.price, 0);
    const commission = r3(lab * e.commissionRate / 100), adv = e.id === 2 ? 40 : 0; const net = r3(e.baseSalary + commission - adv);
    return { id: e.id, employeeId: e.id, month, baseSalary: e.baseSalary, commission, bonus: 0, advancesDeducted: adv, absenceDeduction: 0, otherDeductions: 0, net, note: null, paidAt: paid ? to.toISOString() : null, employee: { id: e.id, name: e.name, jobTitle: e.jobTitle } };
  });
}
const attendance = () => employees.map((e, i) => ({ employeeId: e.id, name: e.name, jobTitle: e.jobTitle, present: 18 - (i % 3), late: i % 3, absent: i === 3 ? 1 : 0, leave: { annual: i === 1 ? 2 : 0, sick: 0, unpaid: 0 }, deductibleDays: i === 3 ? 1 : 0, annualBalance: 14 - (i === 1 ? 2 : 0), today: i < 5 ? { checkIn: new Date(new Date().setHours(8, 40 + i * 6, 0)).toISOString(), checkOut: null, status: i === 2 ? "LATE" : "PRESENT" } : null, days: [] }));

const forbidden = () => { throw new Error("هذه نسخة معاينة للواجهات — لا تُحفظ فيها هذه العملية"); };

export function previewResponse(path: string, method = "GET", body?: any): unknown {
  const p = path.split("?")[0]; const Q = q(path); let m: RegExpMatchArray | null;
  if (method !== "GET") {
    if ((m = p.match(/^\/work-orders\/(\d+)\/status$/))) { const w = workOrders.find((x) => x.id === +m![1])!; w.status = body.status; if (["DONE", "DELIVERED"].includes(body.status) && !w.closedAt) w.closedAt = new Date().toISOString(); if (body.status === "DONE") w.readyNotifiedAt = null; return { ok: true }; }
    if ((m = p.match(/^\/work-orders\/(\d+)\/ready-notified$/))) { workOrders.find((x) => x.id === +m![1])!.readyNotifiedAt = new Date().toISOString(); return { ok: true }; }
    if ((m = p.match(/^\/appointments\/(\d+)$/)) && method === "PATCH") { const a = appointments.find((x) => x.id === +m![1]); if (a) a.status = body.status; return a; }
    if ((m = p.match(/^\/work-orders\/(\d+)\/inspection$/)) && method === "PUT") { const w = workOrders.find((x) => x.id === +m![1])!; w.inspection = body; w.inspectedAt = new Date().toISOString(); return { ok: true }; }
    if ((m = p.match(/^\/public\/track\/([a-z0-9]+)\/rating$/))) { const w = workOrders.find((x) => x.token === m![1]); if (!w || w.rating || !["DONE", "DELIVERED"].includes(w.status)) throw new Error("لا يمكن التقييم (تم التقييم سابقاً أو السيارة غير جاهزة)"); w.rating = body.stars; w.ratingComment = body.comment ?? ""; w.ratedAt = new Date().toISOString(); return { ok: true }; }
    return forbidden();
  }
  if ((m = p.match(/^\/work-orders\/(\d+)\/inspection$/))) { const w = workOrders.find((x) => x.id === +m![1])!; return { inspection: w.inspection ?? null, inspectedAt: w.inspectedAt ?? null }; }
  if ((m = p.match(/^\/work-orders\/(\d+)\/track-link$/))) { const w = workOrders.find((x) => x.id === +m![1])!; return { token: w.token, path: `/track/${w.token}` }; }
  if ((m = p.match(/^\/public\/track\/([a-z0-9]+)$/))) {
    const w = workOrders.find((x) => x.token === m![1]); if (!w) throw new Error("الرابط غير صالح");
    const f = woFull(w); const insp = w.inspection;
    return { shop: "الخطيب كار", orderNo: w.id, status: w.status, openedAt: w.openedAt, closedAt: w.closedAt, customer: f.vehicle.customer.name.split(" ")[0], car: `${f.vehicle.make} ${f.vehicle.model}`, plate: f.vehicle.plate, work: w.labor.map((l) => l.description),
      inspection: insp ? { items: insp.items, fuel: insp.fuel ?? null, notes: insp.notes ?? "" } : null, rating: w.rating ?? null, ratingComment: w.ratingComment ?? null, canRate: !w.rating && ["DONE", "DELIVERED"].includes(w.status) };
  }
  if (p === "/reports/overview") return overview(Q.get("month")!);
  if (p === "/reports/dashboard") return dashboard(new Date(Q.get("from") + "T00:00:00"), new Date(Q.get("to") + "T23:59:59"));
  if (p === "/reports/aging") return aging();
  if (p === "/reports/vat") return vat(new Date(Q.get("from") + "T00:00:00"), new Date(Q.get("to") + "T23:59:59"));
  if (p === "/profitability") return profitability(Q.get("by") ?? "service", new Date(Q.get("from") + "T00:00:00"), new Date(Q.get("to") + "T23:59:59"));
  if (p === "/settings") return settings;
  if (p === "/owner/summary") {
    const f = new Date(); f.setHours(0, 0, 0, 0); const t = new Date(); t.setHours(23, 59, 59); const inv = invoices.filter((i) => inRange(i.issuedAt, f, t)); const sales = r3(inv.reduce((s, i) => s + netOf(i), 0));
    const col = r3(payments.filter((x) => inRange(x.paidAt, f, t)).reduce((s, x) => s + x.amount, 0));
    return { date: todayStr(), invoices: inv.length, sales, collected: col, expenses: 0, net: col, openOrders: 8, readyNotNotified: 3, receivables: 1, lowStock: 4, chequesDue: { in: { count: 1, amount: 240 }, out: { count: 1, amount: 560 } }, text: "ملخص الخطيب كار", whatsapp: WA(settings.ownerPhone), needsPhone: false };
  }
  if (p === "/customers" || p === "/customers/lookup") { const s = (Q.get("q") ?? "").toLowerCase(); const list = customers.filter((c) => !s || c.name.includes(s) || c.phone.includes(s) || vehicles.some((v) => v.customerId === c.id && v.plate.toLowerCase().includes(s))); return list.slice(0, p === "/customers" ? 100 : 20).map((c) => ({ ...cust(c), balance: custBalance(c.id) })); }
  if ((m = p.match(/^\/customers\/(\d+)$/))) {
    const c = customers.find((x) => x.id === +m![1])!; const bal = custBalance(c.id);
    return { ...c, vehicles: vehicles.filter((v) => v.customerId === c.id).map((v) => ({ ...v, workOrders: workOrders.filter((w) => w.vehicleId === v.id).sort((a, b) => b.openedAt.localeCompare(a.openedAt)).map((w) => ({ id: w.id, status: w.status, openedAt: w.openedAt })) })), invoices: invoices.filter((i) => i.customerId === c.id), payments: payments.filter((x) => x.customerId === c.id).sort((a, b) => b.paidAt.localeCompare(a.paidAt)), balance: bal, whatsapp: bal > 0.0005 ? WA(c.phone) : null };
  }
  if ((m = p.match(/^\/customers\/(\d+)\/statement$/))) {
    const c = customers.find((x) => x.id === +m![1])!; let bal = 0; const all = [...invoices.filter((i) => i.customerId === c.id).map((i) => ({ at: i.issuedAt, type: "فاتورة", ref: `#${i.id}`, debit: i.total, credit: 0 })), ...payments.filter((x) => x.customerId === c.id).map((x) => ({ at: x.paidAt, type: "دفعة", ref: x.method, debit: 0, credit: x.amount }))].sort((a, b) => a.at.localeCompare(b.at));
    return { customer: { id: c.id, name: c.name, phone: c.phone }, opening: 0, rows: all.map((r) => ({ ...r, balance: (bal = r3(bal + r.debit - r.credit)) })), balance: bal, whatsapp: bal > 0 ? WA(c.phone) : null };
  }
  if ((m = p.match(/^\/loyalty\/customer\/(\d+)$/))) { const c = customers.find((x) => x.id === +m![1])!; const spend = invoices.filter((i) => i.customerId === c.id).reduce((s, i) => s + netOf(i), 0); return { points: c.loyaltyPoints, value: r3(c.loyaltyPoints * 0.01), pointValue: 0.01, rate: 1, lifetimeSpend: r3(spend), vip: spend >= 1000, vipThreshold: 1000, txns: invoices.filter((i) => i.customerId === c.id).slice(-4).reverse().map((i, k) => ({ id: k, at: i.issuedAt, points: i.loyaltyEarned, reason: `كسب من فاتورة #${i.id}` })) }; }
  if ((m = p.match(/^\/customers\/vehicles\/(\d+)$/))) { const v = vehicles.find((x) => x.id === +m![1])!; return { ...v, customer: customers.find((c) => c.id === v.customerId), workOrders: [] }; }
  if (p === "/work-orders") { const st = Q.get("status"); return workOrders.filter((w) => !st || w.status === st).sort((a, b) => b.openedAt.localeCompare(a.openedAt)).slice(0, 200).map(woFull); }
  if (p === "/work-orders/ready/pending") return workOrders.filter((w) => w.status === "DONE" && !w.readyNotifiedAt).map((w) => { const f = woFull(w); return { id: w.id, customer: f.vehicle.customer.name, car: `${f.vehicle.make} ${f.vehicle.model}`, plate: f.vehicle.plate, closedAt: w.closedAt, whatsapp: WA(f.vehicle.customer.phone) }; });
  if ((m = p.match(/^\/work-orders\/(\d+)$/))) { const w = workOrders.find((x) => x.id === +m![1])!; const f = woFull(w); return { ...f, customerBalance: custBalance(f.vehicle.customerId), loyaltyPoints: f.vehicle.customer.loyaltyPoints, readyLink: w.status === "DONE" ? WA(f.vehicle.customer.phone) : null, totals: woTotals(w) }; }
  if ((m = p.match(/^\/work-orders\/(\d+)\/invoice$/))) { const w = workOrders.find((x) => x.id === +m![1])!; return { invoice: invoices.find((i) => i.id === w.invoiceId), workOrder: woFull(w), shop: { name: "الخطيب كار", taxNumber: "310045612" } }; }
  if (p === "/finance/debtors") return customers.map((c) => ({ ...c, balance: custBalance(c.id) })).filter((c) => c.balance > 0.0005).sort((a, b) => b.balance - a.balance).map((c) => ({ ...c, whatsapp: WA(c.phone) }));
  if ((m = p.match(/^\/finance\/payments\/(\d+)$/))) { const x = payments.find((y) => y.id === +m![1])!; return { payment: { ...x, customer: customers.find((c) => c.id === x.customerId), invoice: invoices.find((i) => i.id === x.invoiceId) }, balanceAfter: custBalance(x.customerId), shop: { name: "الخطيب كار", taxNumber: "310045612" } }; }
  if (p === "/finance/expenses") return [...expenses].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 60);
  if (p === "/inventory/technicians") return employees.filter((e) => e.isTechnician);
  if (p === "/inventory/parts") return parts;
  if (p === "/inventory/low-stock") return parts.filter((x) => x.qty <= x.minQty);
  if (p === "/employees") return Q.get("all") === "1" ? employees : employees.filter((e) => e.active);
  if (p === "/cheques/due") return cheques.filter((c) => c.status === "PENDING");
  if (p === "/cheques") { const s = Q.get("status"); return cheques.filter((c) => !s || c.status === s); }
  if (p === "/appointments/next") { const n = appointments.filter((a) => new Date(a.startsAt) > new Date() && ["PENDING", "CONFIRMED"].includes(a.status)).sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0]; return n ?? null; }
  if (p === "/appointments") {
    if (Q.get("month")) { const days: Record<number, number> = {}; let done = 0, total = 0; const [y, mo] = Q.get("month")!.split("-").map(Number); for (const a of appointments) { const d = new Date(a.startsAt); if (d.getFullYear() === y && d.getMonth() + 1 === mo) { days[d.getDate()] = (days[d.getDate()] ?? 0) + 1; total++; if (a.status === "DONE") done++; } } return { days, done: done + 14, total: total + 21 }; }
    const day = Q.get("date") ?? todayStr(); return appointments.filter((a) => new Date(a.startsAt).toLocaleDateString("sv-SE") === day).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  }
  if (p === "/reminders") return vehicles.filter((v) => v.nextServiceDate).map((v) => { const c = customers.find((x) => x.id === v.customerId)!; return { vehicleId: v.id, customer: c.name, car: `${v.make} ${v.model}`, plate: v.plate, nextServiceDate: v.nextServiceDate, nextServiceKm: null, overdue: new Date(v.nextServiceDate!) < new Date(), whatsapp: WA(c.phone) }; });
  if (p === "/purchasing/suppliers") return suppliers.map((s, i) => ({ ...s, balance: [320, 0, 180.5, 0][i] }));
  if (p === "/purchasing/orders") return purchaseOrders;
  if (p === "/payroll") return payroll(Q.get("month")!);
  if (p === "/payroll/advances") return [{ id: 1, employeeId: 2, amount: 100, remaining: 40, at: new Date().toISOString(), note: "سلفة شخصية", employee: { name: employees[1].name } }];
  if (p === "/attendance") return attendance();
  if (p === "/attendance/leaves") return [{ id: 1, employeeId: 2, type: "ANNUAL", fromDate: todayStr(), toDate: todayStr(), days: 1, status: "PENDING", note: null, employee: { name: employees[1].name } }];
  if (p === "/campaigns") return [{ id: 1, name: "تذكير صيانة الشتاء", createdAt: new Date().toISOString(), total: 24, sent: 17, skipped: 2 }, { id: 2, name: "عرض فحص المكيف", createdAt: new Date(Date.now() - 20 * 86400000).toISOString(), total: 31, sent: 31, skipped: 0 }];
  if (p === "/stock-counts") return [{ id: 2, status: "POSTED", createdAt: new Date(Date.now() - 30 * 86400000).toISOString(), postedAt: new Date().toISOString(), diffValue: -12.5, lines: parts.length, counted: parts.length }];
  if (p === "/users") return [{ id: 1, name: "المالك", email: "owner@alkhteeb.local", role: "OWNER" }, { id: 2, name: "هاشم العلي", email: "accountant@alkhteeb.local", role: "ACCOUNTANT" }, { id: 3, name: "سلمى الخطيب", email: "reception@alkhteeb.local", role: "RECEPTION" }];
  if (p === "/returns/invoices") return invoices.slice(-6).reverse().map((i) => ({ id: i.id, total: i.total, customer: customers.find((c) => c.id === i.customerId)!.name, issuedAt: i.issuedAt }));
  if (p === "/returns" || p === "/purchasing/returns") return [];
  return [];
}
