/* Nexa AI service worker: supports both root hosting and GitHub project pages. */
const BASE = new URL("./", self.location.href).pathname;
const V = "nexa-v10";
const SHELL = ["", "index.html", "style.css", "app.js", "js/icons.js", "js/md.js", "js/store.js", "js/offline.js", "js/visual.js", "favicon.svg", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png"].map((p) => BASE + p);
const RUNTIME = ["fonts.googleapis.com", "fonts.gstatic.com", "cdn.jsdelivr.net"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);
  if (u.origin === location.origin && u.pathname.startsWith(BASE + "api/")) return;
  if (u.origin !== location.origin && !RUNTIME.includes(u.hostname)) return;
  if (r.mode === "navigate") {
    e.respondWith(fetch(r).then((res) => { const cp = res.clone(); caches.open(V).then((c) => c.put(BASE + "index.html", cp)); return res; }).catch(() => caches.match(BASE + "index.html")));
    return;
  }
  e.respondWith(caches.open(V).then(async (c) => {
    const hit = await c.match(r);
    const net = fetch(r).then((res) => { if (res.ok || res.type === "opaque") c.put(r, res.clone()); return res; }).catch(() => hit);
    return hit || net;
  }));
});
