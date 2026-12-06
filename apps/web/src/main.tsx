import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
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
  <BrowserRouter>
    <Routes>
      <Route path="/login" element={<Login />} />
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
        <Route path="/campaigns" element={<Campaigns />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/import" element={<Import />} />
      </Route>
    </Routes>
  </BrowserRouter>
);
