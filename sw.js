// Online: fetch the newest file. Offline: use the saved copy.
const CACHE = "bloom-v1";
const FILES = ["./", "app.css", "app.js", "caveat-latin-600-normal.woff2", "fraunces-latin-600-normal.woff2", "icon-192.png", "icon-512.png", "icon-maskable.png", "index.html", "logic.js", "manifest.webmanifest", "nunito-latin-400-normal.woff2", "nunito-latin-600-normal.woff2", "nunito-latin-800-normal.woff2"];
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(hit => hit || caches.match("./"))));
});
