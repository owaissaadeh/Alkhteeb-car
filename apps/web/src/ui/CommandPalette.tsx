import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Icon from "./Icon";
import { NAV } from "./nav";
import { api } from "../api";
import { me } from "./Shell";

type Item = { id: string; t: string; sub?: string; i: string; go: string; group: string };
const ACTIONS: Item[] = [
  { id: "a1", t: "استقبال سيارة جديدة", i: "wrench", go: "/reception", group: "إجراءات سريعة" },
  { id: "a2", t: "حجز موعد", i: "calendar", go: "/agenda", group: "إجراءات سريعة" },
  { id: "a3", t: "تسجيل مصروف", i: "wallet", go: "/expenses", group: "إجراءات سريعة" },
  { id: "a4", t: "طلبية شراء قطع", i: "truck", go: "/purchasing", group: "إجراءات سريعة" },
  { id: "a5", t: "إطلاق حملة واتساب", i: "send", go: "/campaigns", group: "إجراءات سريعة" },
];

// لوحة أوامر عالمية: Ctrl/⌘ + K — صفحات وإجراءات وعملاء/سيارات بالبحث
export default function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [q, setQ] = useState(""); const [res, setRes] = useState<any[]>([]); const [sel, setSel] = useState(0); const nav = useNavigate(); const input = useRef<HTMLInputElement>(null);
  const role = me()?.role ?? "";
  useEffect(() => { if (open) { setQ(""); setSel(0); setTimeout(() => input.current?.focus(), 30); } }, [open]);
  useEffect(() => { if (q.trim().length < 2) { setRes([]); return; } const t = setTimeout(() => api("/customers/lookup?q=" + encodeURIComponent(q)).then(setRes).catch(() => setRes([])), 180); return () => clearTimeout(t); }, [q]);
  const items = useMemo<Item[]>(() => {
    const s = q.trim().toLowerCase();
    const pages: Item[] = NAV.filter((n) => !n.roles || n.roles.includes(role)).map((n) => ({ id: "p" + n.to, t: n.t, i: n.i, go: n.to, group: "الصفحات" }));
    const f = (x: Item) => !s || x.t.toLowerCase().includes(s);
    const people: Item[] = res.map((c) => ({ id: "c" + c.id, t: c.name, sub: [c.phone, ...(c.vehicles ?? []).map((v: any) => v.plate)].join(" · "), i: "users", go: "/customers/" + c.id, group: "العملاء والسيارات" }));
    return [...people, ...ACTIONS.filter(f), ...pages.filter(f)];
  }, [q, res, role]);
  useEffect(() => setSel(0), [q]);
  if (!open) return null;
  const run = (it: Item) => { onClose(); nav(it.go); };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setSel((x) => Math.min(items.length - 1, x + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setSel((x) => Math.max(0, x - 1)); }
    else if (e.key === "Enter" && items[sel]) run(items[sel]);
    else if (e.key === "Escape") onClose();
  };
  let last = "";
  return (
    <div className="cmdk-back" onMouseDown={onClose}>
      <div className="cmdk" onMouseDown={(e) => e.stopPropagation()} role="dialog" aria-label="لوحة الأوامر">
        <input ref={input} placeholder="ابحث عن عميل أو لوحة أو صفحة أو إجراء…" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey} />
        <div className="list">
          {items.length === 0 && <div className="empty">لا نتائج لـ «{q}»</div>}
          {items.map((it, i) => { const head = it.group !== last ? <div key={"g" + it.group} className="grp">{it.group}</div> : null; last = it.group;
            return <div key={it.id}>{head}<div className={"it" + (i === sel ? " sel" : "")} onMouseEnter={() => setSel(i)} onClick={() => run(it)}><span className="ico"><Icon n={it.i} s={17} /></span><span>{it.t}</span>{it.sub && <small dir="ltr">{it.sub}</small>}</div></div>; })}
        </div>
        <div className="foot"><span>↑↓ للتنقل</span><span>↵ للفتح</span><span>Esc للإغلاق</span></div>
      </div>
    </div>
  );
}
