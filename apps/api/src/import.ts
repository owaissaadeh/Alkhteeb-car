import { Router } from "express";
import multer from "multer";
import * as XLSX from "xlsx";
import { prisma } from "./db.js";

export const importRouter = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });

// أسماء أعمدة محتملة (عربي/إنجليزي) -> الحقل
const ALIASES: Record<string, string[]> = {
  name: ["الاسم", "اسم العميل", "العميل", "name", "customer"],
  phone: ["الهاتف", "رقم الهاتف", "الجوال", "موبايل", "phone", "mobile"],
  phone2: ["هاتف 2", "جوال 2", "phone2"],
  address: ["العنوان", "address"],
  plate: ["رقم اللوحة", "اللوحة", "رقم السيارة", "plate"],
  make: ["الماركة", "نوع السيارة", "الشركة المصنعة", "make"],
  model: ["الموديل", "الطراز", "model"],
  year: ["السنة", "سنة الصنع", "year"],
  color: ["اللون", "color"],
  vin: ["رقم الشاصي", "الشصي", "vin", "chassis"],
  balance: ["الرصيد", "الذمم", "المتبقي", "balance"],
};

function mapHeaders(headers: string[]) {
  const map: Record<string, string> = {};
  for (const h of headers) {
    const k = h.toString().trim().toLowerCase();
    for (const [field, names] of Object.entries(ALIASES))
      if (names.some((n) => n.toLowerCase() === k)) map[h] = field;
  }
  return map;
}

function parse(buf: Buffer) {
  const wb = XLSX.read(buf, { type: "buffer" });
  const rows = XLSX.utils.sheet_to_json<Record<string, any>>(wb.Sheets[wb.SheetNames[0]], { defval: "" });
  const headers = rows.length ? Object.keys(rows[0]) : [];
  const map = mapHeaders(headers);
  const items = rows.map((r) => {
    const o: Record<string, any> = {};
    for (const [h, f] of Object.entries(map)) o[f] = String(r[h]).trim();
    return o;
  });
  return { headers, map, items };
}

// معاينة بدون حفظ: تُظهر ربط الأعمدة وأول الصفوف
importRouter.post("/customers/preview", upload.single("file"), (req, res) => {
  if (!req.file) return res.status(400).json({ error: "الملف مطلوب" });
  const { headers, map, items } = parse(req.file.buffer);
  const unmapped = headers.filter((h) => !map[h]);
  res.json({ total: items.length, mapped: map, unmapped, sample: items.slice(0, 10) });
});

// استيراد فعلي: يجمع الصفوف حسب (اسم+هاتف) كعميل واحد، وكل لوحة سيارة مستقلة
importRouter.post("/customers", upload.single("file"), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "الملف مطلوب" });
  const { items } = parse(req.file.buffer);
  let customers = 0, vehicles = 0, skipped = 0;
  const errors: string[] = [];
  const cache = new Map<string, number>();
  for (const [i, r] of items.entries()) {
    try {
      if (!r.name) { skipped++; continue; }
      const key = `${r.name}|${r.phone ?? ""}`;
      let cid = cache.get(key);
      if (!cid) {
        const existing = r.phone ? await prisma.customer.findFirst({ where: { name: r.name, phone: r.phone } }) : null;
        const c = existing ?? (await prisma.customer.create({
          data: { name: r.name, phone: r.phone || "-", phone2: r.phone2 || null, address: r.address || null, openingBalance: Number(r.balance) || 0 },
        }));
        if (!existing) customers++;
        cid = c.id;
        cache.set(key, cid);
      }
      if (r.plate) {
        const exists = await prisma.vehicle.findUnique({ where: { plate: r.plate } });
        if (!exists) {
          await prisma.vehicle.create({
            data: {
              customerId: cid, plate: r.plate, vin: r.vin || null, make: r.make || "-", model: r.model || "-",
              year: r.year ? parseInt(r.year) || null : null, color: r.color || null,
            },
          });
          vehicles++;
        }
      }
    } catch (e: any) {
      errors.push(`صف ${i + 2}: ${e.message?.slice(0, 120)}`);
    }
  }
  res.json({ customers, vehicles, skipped, errors: errors.slice(0, 50) });
});
