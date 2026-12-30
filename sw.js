/* Offline fallback only. This worker does not cache or intercept normal site assets — every
   request except a page navigation passes straight through to the network untouched, so it
   cannot slow down or go stale on any existing page. Its only job: if a navigation fails because
   the visitor is offline, serve the cached offline.html (with its own snake game) instead of the
   browser's default error page.

   Bump CACHE_VERSION whenever offline.html (or an asset it references) changes; the old cache is
   deleted on the next activate so visitors never get served a stale offline page. */
const CACHE_VERSION = "v3";
const CACHE_NAME = `marzi-offline-${CACHE_VERSION}`;
const PRECACHE_URLS = ["/offline.html", "/assets/favicon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith("marzi-offline-") && name !== CACHE_NAME)
            .map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return; // let every other request hit the network as usual

  event.respondWith(
    fetch(event.request).catch(() => caches.match("/offline.html")),
  );
});
