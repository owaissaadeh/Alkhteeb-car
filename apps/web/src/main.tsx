import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, MemoryRouter, Routes, Route } from "react-router-dom";
import { PREVIEW } from "./api";

// وضع المعاينة: تخزين محلي في الذاكرة إن مُنع، ودخول تلقائي كمالك، وتنقّل في الذاكرة (لا مسارات في العنوان)
if (PREVIEW) {
  try { localStorage.setItem("t", "1"); localStorage.removeItem("t"); } catch { const m = new Map<string, string>(); Object.defineProperty(window, "localStorage", { value: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, String(v)), removeItem: (k: string) => void m.delete(k) } }); }
  localStorage.setItem("token", "preview"); localStorage.setItem("user", JSON.stringify({ name: "المالك", role: "OWNER" }));
}
try { const t = localStorage.getItem("theme") ?? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"); document.documentElement.dataset.theme = t; } catch {}
const Router: any = PREVIEW ? MemoryRouter : BrowserRouter;
import Shell from "./ui/Shell";
import Agenda from "./pages/Agenda";
import Reception from "./pages/Reception";
import Team from "./pages/Team";
import "./styles.css";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Customers from "./pages/Customers";
import CustomerFile from "./pages/CustomerFile";
import NewWorkOrder from "./pages/NewWorkOrder";
import Parts from "./pages/Parts";
import Attendance from "./pages/Attendance";
import StockCount from "./pages/StockCount";
import Profitability from "./pages/Profitability";
import Track from "./pages/Track";
import Board from "./pages/Board";
import Campaigns from "./pages/Campaigns";
import Settings from "./pages/Settings";
import Import from "./pages/Import";
import WorkOrder from "./pages/WorkOrder";
import Expenses from "./pages/Expenses";
import Purchasing from "./pages/Purchasing";
import Users from "./pages/Users";
import Receipt from "./pages/Receipt";
import Accounting from "./pages/Accounting";
import Statement from "./pages/Statement";

createRoot(document.getElementById("root")!).render(
  <>
  {PREVIEW && <div className="pvbadge" style={{ position: "fixed", bottom: 8, left: 8, zIndex: 99, background: "#111", color: "#fff", padding: "4px 10px", borderRadius: 999, fontSize: 12, opacity: .85 }}>نسخة معاينة — بيانات تجريبية</div>}
  <Router>
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/track/:token" element={<Track />} />
      <Route element={<Shell />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/customers" element={<Customers />} />
        <Route path="/customers/:id" element={<CustomerFile />} />
        <Route path="/customers/:id/statement" element={<Statement />} />
        <Route path="/accounting" element={<Accounting />} />
        <Route path="/work-orders/new" element={<NewWorkOrder />} />
        <Route path="/work-orders/:id" element={<WorkOrder />} />
        <Route path="/receipts/:id" element={<Receipt />} />
        <Route path="/expenses" element={<Expenses />} />
        <Route path="/purchasing" element={<Purchasing />} />
        <Route path="/users" element={<Users />} />
        <Route path="/agenda" element={<Agenda />} />
        <Route path="/reception" element={<Reception />} />
        <Route path="/team" element={<Team />} />
        <Route path="/parts" element={<Parts />} />
        <Route path="/attendance" element={<Attendance />} />
        <Route path="/stock-count" element={<StockCount />} />
        <Route path="/profitability" element={<Profitability />} />
        <Route path="/board" element={<Board />} />
        <Route path="/campaigns" element={<Campaigns />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/import" element={<Import />} />
      </Route>
    </Routes>
  </Router>
  </>
);

if (!PREVIEW && "serviceWorker" in navigator && import.meta.env.PROD) window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
