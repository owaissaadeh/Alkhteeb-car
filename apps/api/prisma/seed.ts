import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
await prisma.user.upsert({
  where: { email: "owner@alkhteeb.local" },
  update: {},
  create: { name: "المالك", email: "owner@alkhteeb.local", password: await bcrypt.hash("ChangeMe123", 10), role: "OWNER" },
});
console.log("seeded owner@alkhteeb.local / ChangeMe123 (غيّر كلمة المرور)");
await prisma.$disconnect();
