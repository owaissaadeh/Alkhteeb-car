import express from "express";
import cors from "cors";
import { authRouter, requireAuth } from "./auth.js";
import { customersRouter } from "./customers.js";

const app = express();
app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.use("/api/auth", authRouter);
app.use("/api/customers", requireAuth(), customersRouter);

const port = Number(process.env.PORT ?? 3000);
app.listen(port, () => console.log(`API on :${port}`));
