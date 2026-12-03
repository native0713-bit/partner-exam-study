/* 착한보험파트너스 시험공부 — cache shell + data, lazy-cache images */
const CACHE = "yangyang-exam-shell-v6";
const PRECACHE = [
  "./",
  "./index.html",
  "./css/styles.css",
  "./js/app.js",
  "./js/questions.js",
  "./js/summary-data.js",
  "./js/study-hub.js",
  "./js/variable-data.js",
  "./js/play.js",
  "./js/config.js",
  "./js/sync.js",
  "./js/admin.js",
  "./icons/brand-mark.png",
  "./img/mascot/happy.webp",
  "./img/mascot/thumbs.webp",
  "./img/mascot/wink.webp",
  "./img/mascot/point.webp",
  "./img/mascot/think.webp",
  "./img/mascot/worry.webp",
  "./img/mascot/shock.webp",
  "./data/bank.json",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-192-maskable.png",
  "./icons/icon-512-maskable.png",
  "./icons/apple-touch-icon.png",
  "./icons/favicon-32.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

function isImage(url) {
  return /\/img\//.test(url.pathname) || /\.(?:jpg|jpeg|png|webp|gif|ico)$/i.test(url.pathname);
}

function isShell(url) {
  const p = url.pathname;
  return (
    p.endsWith("/") ||
    p.endsWith("/index.html") ||
    p.endsWith(".css") ||
    p.endsWith(".js") ||
    p.endsWith(".json") ||
    p.endsWith("manifest.json")
  );
}

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const fresh = await fetch(request);
    if (fresh && fresh.ok) cache.put(request, fresh.clone());
    return fresh;
  } catch (err) {
    const cached = await cache.match(request);
    if (cached) return cached;
    if (request.mode === "navigate") {
      return cache.match("./index.html") || cache.match("./");
    }
    throw err;
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const fresh = await fetch(request);
  if (fresh && fresh.ok) cache.put(request, fresh.clone());
  return fresh;
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (isImage(url)) {
    event.respondWith(cacheFirst(req));
    return;
  }
  if (req.mode === "navigate" || isShell(url)) {
    event.respondWith(networkFirst(req));
  }
});
