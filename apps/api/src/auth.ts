import { Router, Request, Response, NextFunction } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { prisma } from "./db.js";

const SECRET = process.env.JWT_SECRET ?? "dev-secret-change-me";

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
  const user = await prisma.user.findUnique({ where: { email: b.data.email } });
  if (!user || !(await bcrypt.compare(b.data.password, user.password)))
    return res.status(401).json({ error: "بيانات الدخول خاطئة" });
  const token = jwt.sign({ id: user.id, role: user.role }, SECRET, { expiresIn: "12h" });
  res.json({ token, user: { id: user.id, name: user.name, role: user.role } });
});
