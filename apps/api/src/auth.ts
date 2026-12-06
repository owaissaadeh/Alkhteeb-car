import { Router, Request, Response, NextFunction } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { prisma } from "./db.js";

if (process.env.NODE_ENV === "production" && !process.env.JWT_SECRET) throw new Error("JWT_SECRET is required in production");
const SECRET = process.env.JWT_SECRET ?? "dev-secret-change-me";

// حماية من التخمين: 5 محاولات فاشلة لكل (IP + بريد) ثم قفل 15 دقيقة، وحد أعلى لكل IP
const MAX_FAILS = 5, LOCK_MS = 15 * 60_000, IP_MAX = 30;
const fails = new Map<string, { n: number; until: number; first: number }>();
function bucket(k: string) {
  const now = Date.now(); let b = fails.get(k);
  if (!b || (b.until === 0 && now - b.first > LOCK_MS) || (b.until && now > b.until)) { b = { n: 0, until: 0, first: now }; fails.set(k, b); }
  return b;
}
const lockedFor = (k: string, max: number) => { const b = bucket(k); return b.n >= max ? Math.ceil(((b.until || Date.now()) - Date.now()) / 60000) : 0; };
const fail = (k: string, max: number) => { const b = bucket(k); b.n++; if (b.n >= max) b.until = Date.now() + LOCK_MS; };
setInterval(() => { const now = Date.now(); for (const [k, b] of fails) if (now - b.first > 2 * LOCK_MS) fails.delete(k); }, 10 * 60_000).unref();
const DUMMY_HASH = bcrypt.hashSync("dummy-password", 10);

export function requireAuth(roles?: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const h = req.headers.authorization?.replace("Bearer ", "");
    if (!h) return res.status(401).json({ error: "غير مصرح" });
    try {
      const u = jwt.verify(h, SECRET) as { id: number; role: string };
      if (roles && !roles.includes(u.role)) return res.status(403).json({ error: "ممنوع" });
      (req as any).user = u;
      next();
    } catch {
      res.status(401).json({ error: "جلسة منتهية" });
    }
  };
}

export const authRouter = Router();

authRouter.post("/login", async (req, res) => {
  const b = z.object({ email: z.string().email(), password: z.string() }).safeParse(req.body);
  if (!b.success) return res.status(400).json({ error: "بيانات غير صحيحة" });
  const ip = req.ip ?? "?", ek = `${ip}|${b.data.email.toLowerCase()}`, ik = `ip|${ip}`;
  const wait = Math.max(lockedFor(ek, MAX_FAILS), lockedFor(ik, IP_MAX));
  if (wait > 0) return res.status(429).json({ error: `محاولات كثيرة. حاول بعد ${wait} دقيقة` });
  const user = await prisma.user.findUnique({ where: { email: b.data.email } });
  // مقارنة وهمية حتى لا يختلف زمن الرد بين بريد موجود وغير موجود
  const ok = await bcrypt.compare(b.data.password, user?.password ?? DUMMY_HASH);
  if (!user || !ok) { fail(ek, MAX_FAILS); fail(ik, IP_MAX); return res.status(401).json({ error: "بيانات الدخول خاطئة" }); }
  fails.delete(ek);
  const token = jwt.sign({ id: user.id, role: user.role }, SECRET, { expiresIn: "12h" });
  res.json({ token, user: { id: user.id, name: user.name, role: user.role } });
});
