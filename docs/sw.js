// Guarda la app completa para que abra sin internet. Tus datos no pasan por aquí.
const VERSION = "alcanza-1fe3ab5aff", ARCHIVOS = ["./","LICENCIA-letras-asap.txt","LICENCIA-letras-sansita.txt","app.css","app.js","escena-NWVYAJUP.js","iconos/icono-180.png","iconos/icono-192.png","iconos/icono-512.png","index.html","letras/asap-latin-wght-normal.woff2","letras/sansita-latin-800-normal.woff2","manifest.webmanifest"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ARCHIVOS.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith("alcanza-") && x !== VERSION).map((x) => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(caches.open(VERSION).then(async (c) => (await c.match(e.request, { ignoreSearch: true })) || (e.request.mode === "navigate" && (await c.match("index.html"))) || fetch(e.request)));
});
