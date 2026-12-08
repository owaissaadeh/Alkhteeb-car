import { useEffect, useState } from "react";
type T = { id: number; msg: string; err?: boolean };
const listeners = new Set<(t: T) => void>(); let n = 0;
export const toast = (msg: string, err = false) => listeners.forEach((l) => l({ id: ++n, msg, err }));
export function Toaster() {
  const [list, setList] = useState<T[]>([]);
  useEffect(() => { const l = (t: T) => { setList((x) => [...x, t]); setTimeout(() => setList((x) => x.filter((y) => y.id !== t.id)), 3200); }; listeners.add(l); return () => { listeners.delete(l); }; }, []);
  return <div className="toaster" role="status" aria-live="polite">{list.map((t) => <div key={t.id} className={"toast" + (t.err ? " err" : "")}>{t.msg}</div>)}</div>;
}
