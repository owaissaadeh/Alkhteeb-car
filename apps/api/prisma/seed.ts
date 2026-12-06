import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
const email = process.env.OWNER_EMAIL ?? "owner@alkhteeb.local", pw = process.env.OWNER_PASSWORD ?? "ChangeMe123";
await prisma.user.upsert({
  where: { email },
  update: {},
  create: { name: "المالك", email, password: await bcrypt.hash(pw, 10), role: "OWNER" },
});
console.log(`seeded owner ${email}${process.env.OWNER_PASSWORD ? "" : " / ChangeMe123 (غيّر كلمة المرور)"}`);
await prisma.$disconnect();
