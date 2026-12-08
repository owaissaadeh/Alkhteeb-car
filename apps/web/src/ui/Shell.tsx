import { useEffect, useState } from "react";
import { NavLink, Navigate, Outlet, useLocation, useNavigate, Link } from "react-router-dom";
import Icon from "./Icon";
import { api } from "../api";
import { NAV } from "./nav";
import CommandPalette from "./CommandPalette";
import Notifications from "./Notifications";
import { Toaster } from "./Toast";

export const me = () => { try { return JSON.parse(localStorage.getItem("user") ?? "null") as { name: string; role: string } | null; } catch { return null; } };

const TITLES: Record<string, string> = { "/": "الرئيسية", "/board": "لوحة الورشة", "/agenda": "المواعيد", "/reception": "استقبال سيارة", "/customers": "العملاء", "/parts": "المخزون", "/purchasing": "المشتريات", "/expenses": "المصاريف", "/team": "الفريق والموظفون", "/accounting": "المحاسبة", "/users": "المستخدمون", "/import": "استيراد إكسل", "/work-orders/new": "أمر صيانة جديد" };

function GlobalSearch({ onOpen }: { onOpen: () => void }) {
  return (
    <div className="search" onClick={onOpen} role="button" tabIndex={0} onKeyDown={(e) => e.key === "Enter" && onOpen()}>
      <Icon n="search" s={18} />
      <input readOnly placeholder="ابحث أو نفّذ أمراً…" style={{ cursor: "pointer" }} onFocus={onOpen} />
      <kbd>Ctrl K</kbd>
    </div>
  );
}

export default function Shell() {
  const loc = useLocation(); const nav = useNavigate();
  const [collapsed, setCollapsed] = useState(localStorage.getItem("collapsed") === "1");
  const [drawer, setDrawer] = useState(false); const [cmd, setCmd] = useState(false);
  const [dark, setDark] = useState(document.documentElement.dataset.theme === "dark");
  useEffect(() => { const h = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setCmd((x) => !x); } }; window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h); }, []);
  const toggleTheme = () => { const n = !dark; setDark(n); document.documentElement.dataset.theme = n ? "dark" : "light"; try { localStorage.setItem("theme", n ? "dark" : "light"); } catch {} document.querySelector('meta[name="theme-color"]')?.setAttribute("content", n ? "#080d0b" : "#0e1f17"); };
  useEffect(() => { setDrawer(false); }, [loc.pathname]);
  if (!localStorage.getItem("token")) return <Navigate to="/login" />;
  const u = me(); const role = u?.role ?? "";
  if (loc.pathname === "/" && !["OWNER", "ACCOUNTANT"].includes(role)) return <Navigate to="/agenda" replace />;
  const initials = (u?.name ?? "؟").trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("");
  const title = TITLES[loc.pathname] ?? (loc.pathname.endsWith("/statement") ? "كشف حساب" : loc.pathname.startsWith("/customers/") ? "ملف العميل" : loc.pathname.startsWith("/work-orders/") ? "أمر عمل" : loc.pathname.startsWith("/receipts/") ? "سند قبض" : "");
  const logout = () => { localStorage.removeItem("token"); localStorage.removeItem("user"); nav("/login"); };
  return (
    <div className={"app" + (collapsed ? " collapsed" : "") + (drawer ? " drawer" : "")}>
      <CommandPalette open={cmd} onClose={() => setCmd(false)} />
      <Toaster />
      <div className="backdrop noprint" onClick={() => setDrawer(false)} />
      <aside className="side">
        <div className="logo"><div className="mk">خ</div><span>الخطيب <em>كار</em></span></div>
        <nav className="nav">
          {NAV.filter((n) => !n.roles || n.roles.includes(role)).map((n) => (
            <NavLink key={n.to} to={n.to} end title={n.t}><Icon n={n.i} /><span>{n.t}</span></NavLink>
          ))}
          <div style={{ flex: 1 }} />
          <hr />
          <button className="lk" onClick={logout} title="تسجيل خروج"><Icon n="logout" /><span>تسجيل خروج</span></button>
        </nav>
      </aside>
      <div className="stage">
        <header className="topbar">
          <button className="ic noprint" aria-label="طي القائمة" onClick={() => { if (window.matchMedia("(max-width:760px)").matches) return setDrawer(!drawer); localStorage.setItem("collapsed", collapsed ? "0" : "1"); setCollapsed(!collapsed); }}><Icon n="panel" /></button>
          <GlobalSearch onOpen={() => setCmd(true)} />
          <div className="tb-actions">
            <Link className="btn" to="/reception"><Icon n="plus" s={18} />استقبال سيارة</Link>
            <button className="ic" onClick={toggleTheme} aria-label="تبديل الوضع الداكن" title="الوضع الداكن/الفاتح"><Icon n={dark ? "sun" : "moon"} /></button>
            <Notifications />
            <div className="avatar" title={u?.name}>{initials}</div>
          </div>
        </header>
        <div className="page-h"><Icon n="home" s={18} /><h1>{title}</h1><div id="page-h-slot" className="sp" /></div>
        <main className="main"><Outlet /></main>
        <nav className="tabbar noprint" aria-label="التنقل السريع">
          {(["OWNER", "ACCOUNTANT"].includes(role) ? [{ to: "/", t: "الرئيسية", i: "home" }] : []).concat([{ to: "/agenda", t: "المواعيد", i: "calendar" }, { to: "/reception", t: "استقبال", i: "wrench" }, { to: "/customers", t: "العملاء", i: "users" }]).map((n) => (
            <NavLink key={n.to} to={n.to} end><Icon n={n.i} /><span>{n.t}</span></NavLink>
          ))}
          <button onClick={() => setDrawer(true)}><Icon n="panel" /><span>المزيد</span></button>
        </nav>
      </div>
    </div>
  );
}
