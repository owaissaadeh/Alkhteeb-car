import express from "express";
import cors from "cors";
import { authRouter, requireAuth } from "./auth.js";
import { customersRouter } from "./customers.js";
import { workOrdersRouter } from "./workorders.js";
import { financeRouter } from "./finance.js";
import { inventoryRouter } from "./inventory.js";
import { reportsRouter } from "./reports.js";
import { importRouter } from "./import.js";
import { jofotaraRouter } from "./jofotara.js";
import { purchasingRouter } from "./purchasing.js";
import { usersRouter } from "./users.js";
import { remindersRouter } from "./reminders.js";
import { employeesRouter } from "./employees.js";
import { appointmentsRouter } from "./appointments.js";
import { settingsRouter } from "./settings.js";
import { chequesRouter } from "./cheques.js";
import { payrollRouter } from "./payroll.js";
import { returnsRouter } from "./returns.js";

const app = express();
app.set("trust proxy", 1); // خلف Nginx: ليُقرأ IP الحقيقي
app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.use("/api/auth", authRouter);
app.use("/api/customers", requireAuth(), customersRouter);
app.use("/api/work-orders", requireAuth(), workOrdersRouter);
app.use("/api/finance", requireAuth(["OWNER", "ACCOUNTANT", "RECEPTION"]), financeRouter);
app.use("/api/inventory", requireAuth(), inventoryRouter);
app.use("/api/reports", requireAuth(["OWNER", "ACCOUNTANT"]), reportsRouter);
app.use("/api/import", requireAuth(["OWNER"]), importRouter);
app.use("/api/purchasing", requireAuth(["OWNER", "ACCOUNTANT"]), purchasingRouter);
app.use("/api/reminders", requireAuth(["OWNER", "ACCOUNTANT", "RECEPTION"]), remindersRouter);
app.use("/api/employees", requireAuth(["OWNER", "ACCOUNTANT"]), employeesRouter);
app.use("/api/appointments", requireAuth(), appointmentsRouter);
app.use("/api/settings", requireAuth(), (req, res, next) => (req.method === "GET" ? next() : requireAuth(["OWNER"])(req, res, next)), settingsRouter);
app.use("/api/cheques", requireAuth(["OWNER", "ACCOUNTANT"]), chequesRouter);
app.use("/api/payroll", requireAuth(["OWNER", "ACCOUNTANT"]), payrollRouter);
app.use("/api/returns", requireAuth(["OWNER", "ACCOUNTANT"]), returnsRouter);
app.use("/api/users", requireAuth(["OWNER"]), usersRouter);
app.use("/api/jofotara", requireAuth(["OWNER", "ACCOUNTANT"]), jofotaraRouter);

const port = Number(process.env.PORT ?? 3000);
app.listen(port, () => console.log(`API on :${port}`));
