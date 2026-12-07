// الخطيب كار — خدمة العمل: غلاف التطبيق يعمل بلا شبكة؛ بيانات الـAPI دائماً من الخادم
const V = "alkhteeb-v1";
self.addEventListener("install", (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(["/", "/icon.svg"])).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/api/")) return;
  if (r.mode === "navigate") { e.respondWith(fetch(r).then((x) => { caches.open(V).then((c) => c.put("/", x.clone())); return x; }).catch(() => caches.match("/"))); return; }
  e.respondWith(caches.match(r).then((h) => h || fetch(r).then((x) => { if (x.ok) caches.open(V).then((c) => c.put(r, x.clone())); return x; })));
});
