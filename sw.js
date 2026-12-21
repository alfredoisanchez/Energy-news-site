/* Gridbase service worker: makes the site installable and readable offline.
 * Pages and data (headlines, podcasts) come from the network first so they stay fresh, and fall
 * back to the last copy when offline. Styles, scripts and icons are served from cache and refreshed
 * in the background. Bump VERSION to drop old caches. */
const VERSION = "gridbase-v4";
const SHELL = ["./", "index.html", "briefing.html", "news.html", "articles.html", "world.html", "podcasts.html",
  "library.html", "search.html", "show.html", "about.html", "manifest.webmanifest", "assets/icons/icon-192.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return; // Spotify, fonts, publishers: untouched
  const fresh = req.mode === "navigate" || url.pathname.endsWith(".json") || url.pathname.endsWith(".html");
  if (fresh) {
    // "no-cache": always ask GitHub whether the page changed, instead of reusing the browser's
    // 10-minute copy, so a new version of the site shows up on the next open.
    e.respondWith(fetch(req.url, { cache: "no-cache", credentials: "same-origin" }).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: req.mode === "navigate" })
      .then((hit) => hit || caches.match("index.html"))));
    return;
  }
  e.respondWith(caches.match(req).then((hit) => {
    const net = fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => hit);
    return hit || net;
  }));
});
