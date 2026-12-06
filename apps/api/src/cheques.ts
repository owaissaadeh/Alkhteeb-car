import { Router } from "express";
import { z } from "zod";
import { prisma } from "./db.js";

export const chequesRouter = Router();
const include = { customer: { select: { id: true, name: true } }, supplier: { select: { id: true, name: true } } };

chequesRouter.get("/", async (req, res) => {
  const where: any = {};
  if (req.query.status) where.status = String(req.query.status);
  if (req.query.direction) where.direction = String(req.query.direction);
  res.json(await prisma.cheque.findMany({ where, include, orderBy: { dueDate: "asc" }, take: 300 }));
});

// شيكات معلّقة مستحقة خلال N يوماً (أو متأخرة)
chequesRouter.get("/due", async (req, res) => {
  const days = Math.min(Number(req.query.days ?? 7) || 7, 90);
  res.json(await prisma.cheque.findMany({ where: { status: "PENDING", dueDate: { lte: new Date(Date.now() + days * 86400000) } }, include, orderBy: { dueDate: "asc" } }));
});

chequesRouter.post("/", async (req, res) => {
  const b = z.object({
    direction: z.enum(["IN", "OUT"]), number: z.string().min(1), bank: z.string().optional(), amount: z.number().positive(), dueDate: z.coerce.date(),
    customerId: z.number().int().optional(), supplierId: z.number().int().optional(), note: z.string().optional(),
  }).refine((v) => (v.direction === "IN" ? !!v.customerId : !!v.supplierId), { message: "حدد العميل (وارد) أو المورد (صادر)" }).safeParse(req.body);
  if (!b.success) return res.status(400).json(b.error.flatten());
  res.status(201).json(await prisma.cheque.create({ data: b.data, include }));
});

// الانتقالات: PENDING→CLEARED | PENDING→BOUNCED | CLEARED→BOUNCED | BOUNCED→PENDING
// الرصيد لا يتأثر إلا عند الصرف: يُنشأ دفعة للعميل (وارد) أو دفعة للمورد (صادر)، وتُحذف عند الارتداد.
chequesRouter.post("/:id/status", async (req, res) => {
  const b = z.object({ status: z.enum(["PENDING", "CLEARED", "BOUNCED"]) }).safeParse(req.body);
  if (!b.success) return res.status(400).json(b.error.flatten());
  const id = Number(req.params.id), to = b.data.status;
  const ALLOWED: Record<string, string[]> = { PENDING: ["CLEARED", "BOUNCED"], CLEARED: ["BOUNCED"], BOUNCED: ["PENDING"] };
  try {
    const out = await prisma.$transaction(async (tx) => {
      const c = await tx.cheque.findUnique({ where: { id } });
      if (!c) throw new Error("الشيك غير موجود");
      if (!ALLOWED[c.status].includes(to)) throw new Error("انتقال غير مسموح من هذه الحالة");
      // حارس سباق: لا ينجح إلا إن كانت الحالة ما زالت كما قرأناها
      const g = await tx.cheque.updateMany({ where: { id, status: c.status }, data: { status: to } });
      if (g.count !== 1) throw new Error("تغيّرت حالة الشيك، أعد المحاولة");
      const label = `شيك رقم ${c.number}${c.bank ? " — " + c.bank : ""}`;
      if (to === "CLEARED") {
        if (c.direction === "IN") { const p = await tx.payment.create({ data: { customerId: c.customerId!, amount: c.amount, method: "CHEQUE", note: label } }); await tx.cheque.update({ where: { id }, data: { paymentId: p.id } }); }
        else { const p = await tx.supplierPayment.create({ data: { supplierId: c.supplierId!, amount: c.amount, method: "CHEQUE", note: label } }); await tx.cheque.update({ where: { id }, data: { supplierPaymentId: p.id } }); }
      }
      if (c.status === "CLEARED" && to === "BOUNCED") {
        if (c.paymentId) await tx.payment.deleteMany({ where: { id: c.paymentId } });
        if (c.supplierPaymentId) await tx.supplierPayment.deleteMany({ where: { id: c.supplierPaymentId } });
        await tx.cheque.update({ where: { id }, data: { paymentId: null, supplierPaymentId: null } });
      }
      return tx.cheque.findUnique({ where: { id }, include });
    });
    res.json(out);
  } catch (e: any) { res.status(400).json({ error: e.message }); }
});

chequesRouter.delete("/:id", async (req, res) => {
  const r = await prisma.cheque.deleteMany({ where: { id: Number(req.params.id), status: "PENDING" } });
  if (r.count === 0) return res.status(400).json({ error: "يمكن حذف الشيك المعلّق فقط" });
  res.json({ ok: true });
});
