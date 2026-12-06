import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route, NavLink, Navigate, Outlet } from "react-router-dom";
import "./styles.css";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Customers from "./pages/Customers";
import CustomerFile from "./pages/CustomerFile";
import NewWorkOrder from "./pages/NewWorkOrder";
import Parts from "./pages/Parts";
import Import from "./pages/Import";
import WorkOrder from "./pages/WorkOrder";
import Expenses from "./pages/Expenses";
import Purchasing from "./pages/Purchasing";
import Users from "./pages/Users";
import Receipt from "./pages/Receipt";

function Shell() {
  if (!localStorage.getItem("token")) return <Navigate to="/login" />;
  const links: [string, string][] = [["/", "لوحة التحكم"], ["/customers", "العملاء"], ["/work-orders/new", "استقبال سيارة"], ["/parts", "المخزون"], ["/purchasing", "المشتريات"], ["/expenses", "المصاريف"], ["/users", "المستخدمون"], ["/import", "استيراد إكسل"]];
  return (
    <div className="layout">
      <nav className="side">
        <div className="brand">ALKHATEEB <span>CAR</span></div>
        {links.map(([to, t]) => <NavLink key={to} to={to} end={to === "/"}>{t}</NavLink>)}
        <a href="#" onClick={() => { localStorage.removeItem("token"); location.href = "/login"; }}>تسجيل خروج</a>
      </nav>
      <main className="main"><Outlet /></main>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<Shell />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/customers" element={<Customers />} />
        <Route path="/customers/:id" element={<CustomerFile />} />
        <Route path="/work-orders/new" element={<NewWorkOrder />} />
        <Route path="/work-orders/:id" element={<WorkOrder />} />
        <Route path="/receipts/:id" element={<Receipt />} />
        <Route path="/expenses" element={<Expenses />} />
        <Route path="/purchasing" element={<Purchasing />} />
        <Route path="/users" element={<Users />} />
        <Route path="/parts" element={<Parts />} />
        <Route path="/import" element={<Import />} />
      </Route>
    </Routes>
  </BrowserRouter>
);
