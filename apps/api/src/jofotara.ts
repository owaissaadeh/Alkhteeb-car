// ربط الفوترة الوطنية الأردنية (JoFotara) — جاهزية الربط.
// تنبيه: الصيغة مبنية على مصادر غير رسمية؛ يجب مطابقتها مع دليل الربط الرسمي (ISTD)
// وتجربتها بمفاتيح حقيقية قبل الاعتماد. لا يوجد sandbox رسمي.
import { Router } from "express";
import { randomUUID } from "node:crypto";
import { prisma } from "./db.js";
import { num } from "./util.js";

export const jofotaraRouter = Router();

const cfg = () => ({
  url: process.env.JOFOTARA_URL ?? "https://backend.jofotara.gov.jo/core/invoices/",
  clientId: process.env.JOFOTARA_CLIENT_ID ?? "",
  secret: process.env.JOFOTARA_SECRET_KEY ?? "",
  incomeSourceSeq: process.env.JOFOTARA_INCOME_SOURCE ?? "",
  taxNumber: process.env.SHOP_TAX_NUMBER ?? "",
  shopName: process.env.SHOP_NAME ?? "الخطيب كار",
});

const esc = (s: string) => s.replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" }[c]!));
const f3 = (n: number) => n.toFixed(3);

export function buildUbl(inv: any, lines: { name: string; qty: number; price: number }[], taxRate: number): { xml: string; uuid: string } {
  const c = cfg();
  const uuid = inv.fiscalUuid ?? randomUUID();
  const gross = lines.reduce((s, l) => s + l.qty * l.price, 0);
  const net = gross - num(inv.discount);
  const tax = num(inv.tax);
  const lineXml = lines.map((l, i) => {
    const ext = l.qty * l.price;
    const lt = ext * taxRate;
    return `<cac:InvoiceLine><cbc:ID>${i + 1}</cbc:ID><cbc:InvoicedQuantity unitCode="PCE">${l.qty}</cbc:InvoicedQuantity><cbc:LineExtensionAmount currencyID="JOD">${f3(ext)}</cbc:LineExtensionAmount><cac:TaxTotal><cbc:TaxAmount currencyID="JOD">${f3(lt)}</cbc:TaxAmount></cac:TaxTotal><cac:Item><cbc:Name>${esc(l.name)}</cbc:Name></cac:Item><cac:Price><cbc:PriceAmount currencyID="JOD">${f3(l.price)}</cbc:PriceAmount></cac:Price></cac:InvoiceLine>`;
  }).join("");
  const xml = `<?xml version="1.0" encoding="UTF-8"?><Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2"><cbc:ID>${inv.id}</cbc:ID><cbc:UUID>${uuid}</cbc:UUID><cbc:IssueDate>${inv.issuedAt.toISOString().slice(0, 10)}</cbc:IssueDate><cbc:InvoiceTypeCode name="012">388</cbc:InvoiceTypeCode><cbc:DocumentCurrencyCode>JOD</cbc:DocumentCurrencyCode><cbc:TaxCurrencyCode>JOD</cbc:TaxCurrencyCode><cac:AccountingSupplierParty><cac:Party><cac:PartyTaxScheme><cbc:CompanyID>${esc(c.taxNumber)}</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme><cac:PartyLegalEntity><cbc:RegistrationName>${esc(c.shopName)}</cbc:RegistrationName></cac:PartyLegalEntity></cac:Party></cac:AccountingSupplierParty><cac:AccountingCustomerParty><cac:Party><cac:PartyLegalEntity><cbc:RegistrationName>${esc(inv.customer?.name ?? "")}</cbc:RegistrationName></cac:PartyLegalEntity></cac:Party></cac:AccountingCustomerParty><cac:SellerSupplierParty><cac:Party><cac:PartyIdentification><cbc:ID>${esc(c.incomeSourceSeq)}</cbc:ID></cac:PartyIdentification></cac:Party></cac:SellerSupplierParty><cac:AllowanceCharge><cbc:ChargeIndicator>false</cbc:ChargeIndicator><cbc:AllowanceChargeReason>discount</cbc:AllowanceChargeReason><cbc:Amount currencyID="JOD">${f3(num(inv.discount))}</cbc:Amount></cac:AllowanceCharge><cac:TaxTotal><cbc:TaxAmount currencyID="JOD">${f3(tax)}</cbc:TaxAmount></cac:TaxTotal><cac:LegalMonetaryTotal><cbc:TaxExclusiveAmount currencyID="JOD">${f3(net)}</cbc:TaxExclusiveAmount><cbc:TaxInclusiveAmount currencyID="JOD">${f3(net + tax)}</cbc:TaxInclusiveAmount><cbc:PayableAmount currencyID="JOD">${f3(net + tax)}</cbc:PayableAmount></cac:LegalMonetaryTotal>${lineXml}</Invoice>`;
  return { xml, uuid };
}

jofotaraRouter.get("/status", (_q, res) => {
  const c = cfg();
  res.json({ configured: !!(c.clientId && c.secret && c.taxNumber && c.incomeSourceSeq), url: c.url });
});

jofotaraRouter.post("/submit/:invoiceId", async (req, res) => {
  const c = cfg();
  if (!c.clientId || !c.secret) return res.status(412).json({ error: "مفاتيح JoFotara غير مضبوطة (JOFOTARA_CLIENT_ID / JOFOTARA_SECRET_KEY)" });
  const inv = await prisma.invoice.findUnique({ where: { id: Number(req.params.invoiceId) }, include: { customer: true, workOrder: { include: { labor: true, parts: { include: { part: true } } } } } });
  if (!inv) return res.status(404).json({ error: "الفاتورة غير موجودة" });
  if (inv.fiscalStatus === "SUBMITTED") return res.status(409).json({ error: "أُرسلت مسبقاً" });
  const lines = [
    ...inv.workOrder.labor.map((l) => ({ name: l.description, qty: 1, price: num(l.price) })),
    ...inv.workOrder.parts.map((p) => ({ name: p.part.name, qty: p.qty, price: num(p.unitPrice) })),
  ];
  const net = lines.reduce((s, l) => s + l.qty * l.price, 0) - num(inv.discount);
  const rate = net > 0 ? num(inv.tax) / net : 0;
  const { xml, uuid } = buildUbl(inv, lines, rate);
  try {
    const r = await fetch(c.url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Client-Id": c.clientId, "Secret-Key": c.secret },
      body: JSON.stringify({ invoice: Buffer.from(xml).toString("base64") }),
    });
    const body: any = await r.json().catch(() => ({}));
    if (!r.ok) {
      await prisma.invoice.update({ where: { id: inv.id }, data: { fiscalStatus: "FAILED", fiscalError: JSON.stringify(body).slice(0, 2000), fiscalXml: xml, fiscalUuid: uuid } });
      return res.status(502).json({ error: "رفضت المنظومة الفاتورة", details: body });
    }
    await prisma.invoice.update({ where: { id: inv.id }, data: { fiscalStatus: "SUBMITTED", fiscalUuid: uuid, fiscalQr: body?.EINV_QR ?? body?.qr ?? null, fiscalError: null, fiscalXml: xml } });
    res.json({ ok: true, response: body });
  } catch (e: any) {
    res.status(502).json({ error: "تعذر الاتصال بالمنظومة: " + e.message });
  }
});
