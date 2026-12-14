// Service worker of Scientific Calculator, generated at build time (apps/web/build/service-worker.ts, ADR 0009).
// It keeps every file of the build, so the app opens and calculates offline. A new build has a new cache name;
// the page asks before switching to it.
const CACHE = "calculator-__VERSION__";
const URLS = __URLS__;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(URLS)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "skip-waiting") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  // Every page of the app is the same index.html (client-side routes).
  if (request.mode === "navigate") {
    event.respondWith(caches.match("/").then((cached) => cached || fetch(request)));
    return;
  }
  // ignoreVary: module scripts are requested with an Origin header and the server answers "Vary: Origin".
  event.respondWith(
    caches.match(request, { ignoreVary: true }).then((cached) => cached || fetch(request)),
  );
});
