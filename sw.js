// Rete prima, cache come riserva: le modifiche ai file arrivano subito e l'app si apre anche offline.
// Le tessere della mappa non vengono salvate (regole d'uso di OpenStreetMap).
const CACHE = "gt-tracker-v10";
const FILES = [
  "./", "index.html", "style.css", "app.js", "lock.js", "data.js", "manifest.webmanifest", "icon-192.png", "icon-512.png", "logo-uplevel.png", "logo-greentheory.png",
  "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css",
  "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith("gt-tracker-") && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || (url.origin !== location.origin && url.hostname !== "unpkg.com")) return;
  // i file dell'app si chiedono sempre al server (niente cache HTTP di GitHub, che dura 10 minuti)
  const req = url.origin === location.origin ? new Request(e.request, { cache: "no-cache" }) : e.request;
  e.respondWith(fetch(req)
    .then((res) => {
      if (res.ok) {
        const copia = res.clone();
        e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copia)));
      }
      return res;
    })
    .catch(() => caches.match(e.request, { ignoreVary: true }).then((r) => r || Response.error())));
});
