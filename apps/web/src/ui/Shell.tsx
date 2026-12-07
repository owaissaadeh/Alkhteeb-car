import { useEffect, useState } from "react";
import { NavLink, Navigate, Outlet, useLocation, useNavigate, Link } from "react-router-dom";
import Icon from "./Icon";
import { api } from "../api";

export const me = () => { try { return JSON.parse(localStorage.getItem("user") ?? "null") as { name: string; role: string } | null; } catch { return null; } };

const NAV: { to: string; t: string; i: string; roles?: string[] }[] = [
  { to: "/", t: "الرئيسية", i: "home", roles: ["OWNER", "ACCOUNTANT"] },
  { to: "/agenda", t: "المواعيد", i: "calendar" },
  { to: "/reception", t: "استقبال سيارة", i: "wrench" },
  { to: "/customers", t: "العملاء", i: "users" },
  { to: "/parts", t: "المخزون", i: "box" },
  { to: "/stock-count", t: "جرد المخزون", i: "box", roles: ["OWNER", "ACCOUNTANT"] },
  { to: "/purchasing", t: "المشتريات", i: "truck", roles: ["OWNER", "ACCOUNTANT"] },
  { to: "/expenses", t: "المصاريف", i: "wallet", roles: ["OWNER", "ACCOUNTANT"] },
  { to: "/accounting", t: "المحاسبة", i: "chart", roles: ["OWNER", "ACCOUNTANT"] },
  { to: "/attendance", t: "الدوام والإجازات", i: "calendar", roles: ["OWNER", "ACCOUNTANT"] },
  { to: "/profitability", t: "تقارير الربحية", i: "chart", roles: ["OWNER", "ACCOUNTANT"] },
  { to: "/team", t: "الفريق والموظفون", i: "team", roles: ["OWNER", "ACCOUNTANT"] },
  { to: "/campaigns", t: "حملات واتساب", i: "send", roles: ["OWNER", "ACCOUNTANT", "RECEPTION"] },
  { to: "/settings", t: "الإعدادات", i: "gear", roles: ["OWNER"] },
  { to: "/users", t: "المستخدمون", i: "shield", roles: ["OWNER"] },
  { to: "/import", t: "استيراد إكسل", i: "upload", roles: ["OWNER"] },
];
const TITLES: Record<string, string> = { "/": "الرئيسية", "/agenda": "المواعيد", "/reception": "استقبال سيارة", "/customers": "العملاء", "/parts": "المخزون", "/purchasing": "المشتريات", "/expenses": "المصاريف", "/team": "الفريق والموظفون", "/accounting": "المحاسبة", "/users": "المستخدمون", "/import": "استيراد إكسل", "/work-orders/new": "أمر صيانة جديد" };

function GlobalSearch() {
  const [q, setQ] = useState(""); const [res, setRes] = useState<any[]>([]); const [open, setOpen] = useState(false); const nav = useNavigate();
  useEffect(() => {
    if (q.trim().length < 2) { setRes([]); return; }
    const t = setTimeout(() => api("/customers/lookup?q=" + encodeURIComponent(q)).then(setRes).catch(() => setRes([])), 250);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <div className="search">
      <Icon n="search" s={18} />
      <input placeholder="ابحث برقم الهاتف أو اللوحة أو الاسم…" value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => { if (e.key === "Enter" && res[0]) { nav("/customers/" + res[0].id); setOpen(false); } }} />
      {open && q.trim().length >= 2 && (
        <div className="drop">
          {res.length === 0 && <div className="empty">لا نتائج — <Link to="/reception">أنشئ ملفاً جديداً من الاستقبال</Link></div>}
          {res.map((c) => <Link key={c.id} to={`/customers/${c.id}`} onClick={() => { setOpen(false); setQ(""); }}><span><b>{c.name}</b> <small dir="ltr">{c.phone}</small></span><small>{c.vehicles.map((v: any) => v.plate).join("، ")}</small></Link>)}
        </div>
      )}
    </div>
  );
}

export default function Shell() {
  const loc = useLocation(); const nav = useNavigate();
  const [collapsed, setCollapsed] = useState(localStorage.getItem("collapsed") === "1");
  const [drawer, setDrawer] = useState(false);
  useEffect(() => { setDrawer(false); }, [loc.pathname]);
  if (!localStorage.getItem("token")) return <Navigate to="/login" />;
  const u = me(); const role = u?.role ?? "";
  if (loc.pathname === "/" && !["OWNER", "ACCOUNTANT"].includes(role)) return <Navigate to="/agenda" replace />;
  const initials = (u?.name ?? "؟").trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("");
  const title = TITLES[loc.pathname] ?? (loc.pathname.endsWith("/statement") ? "كشف حساب" : loc.pathname.startsWith("/customers/") ? "ملف العميل" : loc.pathname.startsWith("/work-orders/") ? "أمر عمل" : loc.pathname.startsWith("/receipts/") ? "سند قبض" : "");
  const logout = () => { localStorage.removeItem("token"); localStorage.removeItem("user"); nav("/login"); };
  return (
    <div className={"app" + (collapsed ? " collapsed" : "") + (drawer ? " drawer" : "")}>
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
          <GlobalSearch />
          <div className="tb-actions">
            <Link className="btn" to="/reception"><Icon n="plus" s={18} />استقبال سيارة</Link>
            <Link className="ic" to="/agenda" title="المواعيد"><Icon n="calendar" /></Link>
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
