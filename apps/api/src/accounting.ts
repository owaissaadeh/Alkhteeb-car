import { prisma } from "./db.js";
import { num } from "./util.js";

// المتبقي على العميل = رصيد افتتاحي + الفواتير - الدفعات
export async function customerBalance(customerId: number): Promise<number> {
  const [c, inv, pay] = await Promise.all([
    prisma.customer.findUnique({ where: { id: customerId }, select: { openingBalance: true } }),
    prisma.invoice.findMany({ where: { customerId }, select: { total: true } }),
    prisma.payment.aggregate({ where: { customerId }, _sum: { amount: true } }),
  ]);
  return num(c?.openingBalance) + inv.reduce((s, i) => s + num(i.total), 0) - num(pay._sum.amount);
}

// total في الفاتورة = الصافي النهائي (بعد الخصم ومع الضريبة)
export function invoiceTotal(subtotal: number, discount: number, taxRate: number) {
  const net = subtotal - discount;
  const tax = Math.round(net * taxRate * 1000) / 1000;
  return { tax, total: Math.round((net + tax) * 1000) / 1000 };
}
