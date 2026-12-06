import { useEffect, useState } from "react";
import { api } from "../api";
// بحث العملاء/السيارات مع تأخير بسيط وإلغاء الطلبات القديمة
export function useLookup(q: string, min = 2) {
  const [res, setRes] = useState<any[]>([]); const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (q.trim().length < min) { setRes([]); setLoading(false); return; }
    let dead = false; setLoading(true);
    const t = setTimeout(() => api("/customers/lookup?q=" + encodeURIComponent(q)).then((r) => !dead && setRes(r)).catch(() => !dead && setRes([])).finally(() => !dead && setLoading(false)), 280);
    return () => { dead = true; clearTimeout(t); };
  }, [q]);
  return { res, loading };
}
