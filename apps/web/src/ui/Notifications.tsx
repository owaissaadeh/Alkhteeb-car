import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "./Icon";
import { api, jod } from "../api";

type N = { id: string; i: string; tone: "" | "warn" | "bad"; t: string; sub: string; to: string };

// مركز الإشعارات: يجمع التنبيهات من نقاط API الموجودة
export default function Notifications() {
  const [open, setOpen] = useState(false); const [list, setList] = useState<N[]>([]); const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let dead = false;
    Promise.all([api("/finance/debtors").catch(() => []), api("/cheques/due?days=7").catch(() => []), api("/inventory/low-stock").catch(() => []), api("/work-orders/ready/pending").catch(() => []), api("/reminders").catch(() => [])]).then(([deb, ch, low, ready, rem]) => {
      if (dead) return; const out: N[] = [];
      if (ready.length) out.push({ id: "r", i: "car", tone: "", t: `${ready.length} سيارة جاهزة لم يُبلَّغ أصحابها`, sub: "أرسل «سيارتك جاهزة» بنقرة", to: "/" });
      if (deb.length) out.push({ id: "d", i: "wallet", tone: "bad", t: `${deb.length} عميل عليهم ذمم`, sub: `الإجمالي ${jod(deb.reduce((s: number, c: any) => s + c.balance, 0))} د.أ`, to: "/accounting" });
      if (ch.length) out.push({ id: "c", i: "alert", tone: "warn", t: `${ch.length} شيك مستحق خلال 7 أيام`, sub: `بقيمة ${jod(ch.reduce((s: number, c: any) => s + Number(c.amount), 0))} د.أ`, to: "/accounting" });
      if (low.length) out.push({ id: "l", i: "box", tone: "warn", t: `${low.length} قطعة تحت الحد الأدنى`, sub: low.slice(0, 2).map((x: any) => x.name).join("، "), to: "/parts" });
      if (rem.length) out.push({ id: "m", i: "clock", tone: "", t: `${rem.length} سيارة حان موعد صيانتها`, sub: "ذكّر العملاء عبر واتساب", to: "/" });
      setList(out);
    });
    return () => { dead = true; };
  }, []);
  useEffect(() => { const h = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); }; document.addEventListener("mousedown", h); return () => document.removeEventListener("mousedown", h); }, []);
  return (
    <div ref={box} style={{ position: "relative" }}>
      <button className="ic" aria-label="الإشعارات" onClick={() => setOpen(!open)}><Icon n="bell" />{list.length > 0 && <span className="dot">{list.length}</span>}</button>
      {open && <div className="notif"><header><span>الإشعارات</span><small style={{ color: "var(--muted)" }}>{list.length} تنبيه</small></header>
        {list.length === 0 && <div className="empty">لا تنبيهات — كل شيء على ما يرام ✓</div>}
        {list.map((n) => <Link key={n.id} to={n.to} className="n" onClick={() => setOpen(false)}><span className={"ico " + n.tone}><Icon n={n.i} s={18} /></span><div><b>{n.t}</b><small>{n.sub}</small></div></Link>)}</div>}
    </div>
  );
}
