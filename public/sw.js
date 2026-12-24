/* One job: when a page is opened with no connection, show /offline.html instead of the browser's
   error. Pages, data and scripts are never kept, so nobody is shown an old rating.
   Change VERSION whenever offline.html or a file it uses changes. */
const VERSION = "tcs-offline-1";
const FILES = ["/offline.html", "/logo-144.webp", "/fonts/CooperBTW01-Light.woff2"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith("tcs-offline-") && key !== VERSION) await caches.delete(key);
    if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        return (await event.preloadResponse) || (await fetch(request));
      } catch {
        return (await caches.match("/offline.html")) || Response.error();
      }
    })());
    return;
  }
  // The offline page's own logo and font, only when the network cannot give them.
  if (request.method === "GET" && FILES.includes(new URL(request.url).pathname)) {
    event.respondWith(fetch(request).catch(async () => (await caches.match(request)) || Response.error()));
  }
});
