import { useRef, useState } from "react";

// مقياس دائري بخطوط شعاعية (مثل التصميم المرجعي)
export function RingGauge({ pct, size = 128, dark = false }: { pct: number; size?: number; dark?: boolean }) {
  const N = 60, c = size / 2, r1 = size * 0.36, r2 = size * 0.48, filled = Math.round(Math.min(1, Math.max(0, pct)) * N);
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-label={`${Math.round(pct * 100)}%`}>
      {Array.from({ length: N }, (_, i) => {
        const a = (i / N) * Math.PI * 2 - Math.PI / 2, on = i < filled, ro = on ? r2 : r2 - 4;
        return <line key={i} x1={c + r1 * Math.cos(a)} y1={c + r1 * Math.sin(a)} x2={c + ro * Math.cos(a)} y2={c + ro * Math.sin(a)} stroke={on ? (dark ? "#4ade80" : "var(--green)") : dark ? "rgba(255,255,255,.18)" : "var(--line)"} strokeWidth={2.4} strokeLinecap="round" />;
      })}
      <text x={c} y={c} textAnchor="middle" dominantBaseline="central" fontSize={size * 0.19} fontWeight={700} fill={dark ? "#fff" : "var(--ink)"}>{Math.round(pct * 100)}%</text>
    </svg>
  );
}

type Series = { name: string; color: string; values: number[] };
const niceMax = (m: number) => { if (m <= 0) return 4; const p = Math.pow(10, Math.floor(Math.log10(m))); const f = m / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; };

// رسم خطي منحنٍ مع تلميح عند التمرير
export function LineChart({ series, labels, fmt, height = 200 }: { series: Series[]; labels: string[]; fmt: (n: number) => string; height?: number }) {
  const W = 760, H = height, L = 6, R = 58, T = 10, B = 26, n = labels.length;
  const top = niceMax(Math.max(0, ...series.flatMap((s) => s.values)));
  const x = (i: number) => L + ((W - L - R) * i) / Math.max(1, n - 1);
  const y = (v: number) => T + (H - T - B) * (1 - v / top);
  const path = (vals: number[]) => vals.slice(0, n).map((v, i) => {
    if (i === 0) return `M${x(0)},${y(v)}`;
    const mx = (x(i - 1) + x(i)) / 2;
    return `C${mx},${y(vals[i - 1])} ${mx},${y(v)} ${x(i)},${y(v)}`;
  }).join(" ");
  const ref = useRef<HTMLDivElement>(null); const [hi, setHi] = useState<number | null>(null);
  const move = (e: React.MouseEvent) => {
    const b = ref.current!.getBoundingClientRect(); const px = ((e.clientX - b.left) / b.width) * W;
    setHi(Math.max(0, Math.min(n - 1, Math.round(((px - L) / (W - L - R)) * (n - 1)))));
  };
  const step = n > 20 ? 3 : 1;
  return (
    <div ref={ref} className="chart" dir="ltr" onMouseMove={move} onMouseLeave={() => setHi(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img">
        {[0, 1, 2, 3, 4].map((k) => { const v = (top * k) / 4; return <g key={k}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeDasharray="4 4" /><text x={W - R + 8} y={y(v)} dominantBaseline="central" fontSize="11" fill="var(--muted)">{fmt(v)}</text></g>; })}
        {labels.map((l, i) => (i % step === 0 ? <text key={i} x={x(i)} y={H - 6} textAnchor="middle" fontSize="11" fill="var(--muted)">{l}</text> : null))}
        <defs><linearGradient id="areaG" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={series[0]?.color ?? "#16a34a"} stopOpacity=".22" /><stop offset="1" stopColor={series[0]?.color ?? "#16a34a"} stopOpacity="0" /></linearGradient></defs>
        {series[0] && <path d={`${path(series[0].values)} L${x(Math.min(n, series[0].values.length) - 1)},${y(0)} L${x(0)},${y(0)} Z`} fill="url(#areaG)" />}
        {series.map((s) => <path key={s.name} d={path(s.values)} fill="none" stroke={s.color} strokeWidth={2.4} strokeLinecap="round" />)}
        {hi !== null && <><line x1={x(hi)} x2={x(hi)} y1={T} y2={H - B} stroke="var(--muted)" strokeDasharray="3 3" />{series.map((s) => <circle key={s.name} cx={x(hi)} cy={y(s.values[hi] ?? 0)} r={4.5} fill="var(--surface)" stroke={s.color} strokeWidth={2.5} />)}</>}
      </svg>
      {hi !== null && (
        <div className="tip" style={{ left: `${(x(hi) / W) * 100}%` }}>
          <b>يوم {labels[hi]}</b>
          {series.map((s) => <div key={s.name}><i style={{ background: s.color }} />{s.name}: {fmt(s.values[hi] ?? 0)}</div>)}
        </div>
      )}
    </div>
  );
}

// خط صغير مظلل (sparkline) داخل البطاقات
export function Spark({ values, color = "var(--green)", id }: { values: number[]; color?: string; id: string }) {
  const W = 200, H = 46, n = values.length, max = Math.max(1, ...values), x = (i: number) => (W * i) / Math.max(1, n - 1), y = (v: number) => H - 4 - ((H - 10) * v) / max;
  const d = values.map((v, i) => (i === 0 ? `M${x(0)},${y(v)}` : `C${(x(i - 1) + x(i)) / 2},${y(values[i - 1])} ${(x(i - 1) + x(i)) / 2},${y(v)} ${x(i)},${y(v)}`)).join(" ");
  return (
    <svg className="spark" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden>
      <defs><linearGradient id={"sg" + id} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".28" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
      <path d={`${d} L${W},${H} L0,${H} Z`} fill={`url(#sg${id})`} /><path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

// دائرة نسب (donut) مع قيمة في المركز
export function Donut({ parts, size = 150, center, sub }: { parts: { label: string; value: number; color: string }[]; size?: number; center: string; sub?: string }) {
  const total = parts.reduce((s, p) => s + Math.max(0, p.value), 0) || 1, r = size / 2 - 14, c = 2 * Math.PI * r; let off = 0;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={center}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface2)" strokeWidth="16" />
      {parts.map((p) => { const len = (Math.max(0, p.value) / total) * c; const el = <circle key={p.label} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={p.color} strokeWidth="16" strokeLinecap="butt" strokeDasharray={`${Math.max(0, len - 3)} ${c}`} strokeDashoffset={-off} transform={`rotate(-90 ${size / 2} ${size / 2})`} />; off += len; return el; })}
      <text x={size / 2} y={size / 2 - (sub ? 4 : 0)} textAnchor="middle" dominantBaseline="central" fontSize={size * 0.17} fontWeight={800} fill="var(--ink)">{center}</text>
      {sub && <text x={size / 2} y={size / 2 + size * 0.13} textAnchor="middle" fontSize={size * 0.08} fill="var(--muted)">{sub}</text>}
    </svg>
  );
}
