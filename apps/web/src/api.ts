export const jod = (n: number | string) => Number(n).toFixed(3) + " د.أ";
export async function api<T = any>(path: string, opts: { method?: string; body?: unknown; form?: FormData } = {}): Promise<T> {
  const token = localStorage.getItem("token");
  const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
  if (opts.body) headers["Content-Type"] = "application/json";
  const r = await fetch("/api" + path, { method: opts.method ?? (opts.body || opts.form ? "POST" : "GET"), headers, body: opts.form ?? (opts.body ? JSON.stringify(opts.body) : undefined) });
  if (r.status === 401 && token) { localStorage.removeItem("token"); location.href = "/login"; }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error ?? "خطأ غير متوقع");
  return data;
}
