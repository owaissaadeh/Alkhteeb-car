import { useRef, useState } from "react";

// مقياس دائري بخطوط شعاعية (مثل التصميم المرجعي)
export function RingGauge({ pct, size = 128 }: { pct: number; size?: number }) {
  const N = 60, c = size / 2, r1 = size * 0.36, r2 = size * 0.48, filled = Math.round(Math.min(1, Math.max(0, pct)) * N);
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-label={`${Math.round(pct * 100)}%`}>
      {Array.from({ length: N }, (_, i) => {
        const a = (i / N) * Math.PI * 2 - Math.PI / 2, on = i < filled, ro = on ? r2 : r2 - 4;
        return <line key={i} x1={c + r1 * Math.cos(a)} y1={c + r1 * Math.sin(a)} x2={c + ro * Math.cos(a)} y2={c + ro * Math.sin(a)} stroke={on ? "var(--green)" : "#d9d8d2"} strokeWidth={2.4} strokeLinecap="round" />;
      })}
      <text x={c} y={c} textAnchor="middle" dominantBaseline="central" fontSize={size * 0.19} fontWeight={700} fill="var(--ink)">{Math.round(pct * 100)}%</text>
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
        {[0, 1, 2, 3, 4].map((k) => { const v = (top * k) / 4; return <g key={k}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#e4e3de" strokeDasharray="4 4" /><text x={W - R + 8} y={y(v)} dominantBaseline="central" fontSize="11" fill="#8a8d90">{fmt(v)}</text></g>; })}
        {labels.map((l, i) => (i % step === 0 ? <text key={i} x={x(i)} y={H - 6} textAnchor="middle" fontSize="11" fill="#8a8d90">{l}</text> : null))}
        {series.map((s) => <path key={s.name} d={path(s.values)} fill="none" stroke={s.color} strokeWidth={2.2} strokeLinecap="round" />)}
        {hi !== null && <><line x1={x(hi)} x2={x(hi)} y1={T} y2={H - B} stroke="#555" strokeDasharray="3 3" />{series.map((s) => <circle key={s.name} cx={x(hi)} cy={y(s.values[hi] ?? 0)} r={4.5} fill="#fff" stroke={s.color} strokeWidth={2.5} />)}</>}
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
