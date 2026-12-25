/* ============================================================
   LearnHub Service Worker
   - HTML (navigation): network-first â†’ offline fallback cache
   - TÃ i nguyÃªn tÄ©nh cÃ¹ng origin: cache-first + cáº­p nháº­t ngáº§m (SWR)
   - Bá» qua má»i request cross-origin (Supabase, CDN, YouTube...)
   ============================================================ */

const CACHE_VERSION = "learnhub-v118";

const CORE_ASSETS = [
  "/",
  "/index.html",
  "/pages/auth/login.html",
  "/styles/global.css",
  "/scripts/core/script.js",
  "/scripts/core/guest-login.js",
  "/scripts/core/announcement-popup.js",
  "/scripts/core/toast.js",
  "/scripts/core/supabase-config.js",
  "/manifest.json",
  "/service-worker.js",
  "/version/version-check.js",
  "/assets/images/favicon.png",
  "/assets/images/icons/icon-192.png",
  "/assets/images/icons/icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Supabase / CDN / font... Ä‘á»ƒ trÃ¬nh duyá»‡t tá»± lo
  if (url.pathname.indexOf("/api/") === 0) return; // API Ä‘á»™ng (/api/location) khÃ´ng Ä‘Æ°á»£c cache

  const isNavigation = req.mode === "navigate"
    || (req.headers.get("accept") || "").includes("text/html")
    || url.pathname === "/"
    || url.pathname.endsWith(".html");

  // File phiÃªn báº£n (version-check.js, version.json) luÃ´n Æ°u tiÃªn máº¡ng:
  // náº¿u Ä‘á»ƒ cache-first thÃ¬ sau khi reload trang váº«n cháº¡y LH_VERSION cÅ©
  // trong khi version.json Ä‘Ã£ má»›i => banner "Táº£i láº¡i" hiá»‡n láº·p láº¡i 2 láº§n.
  const isVersionAsset = url.pathname.indexOf("/version/") === 0;

  if (isNavigation || isVersionAsset) {
    // Trang HTML + file phiÃªn báº£n: Æ°u tiÃªn máº¡ng Ä‘á»ƒ luÃ´n nháº­n báº£n má»›i sau deploy, offline thÃ¬ dÃ¹ng cache
    event.respondWith(
      fetch(req)
        .then((res) => {
          // KhÃ´ng cache cÃ¡c URL poll cÃ³ query (?t=timestamp) â€” trÃ¡nh phÃ¬nh Cache Storage
          if (isNavigation && !url.search) {
            const copy = res.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() =>
          caches.match(req).then((hit) => hit || caches.match("/index.html"))
        )
    );
    return;
  }

  // TÃ i nguyÃªn tÄ©nh: tráº£ tá»« cache ngay (nhanh), Ä‘á»“ng thá»i táº£i báº£n má»›i cáº­p nháº­t ngáº§m
  event.respondWith(
    caches.match(req).then((hit) => {
      const refresh = fetch(req)
        .then((res) => {
          if (res && res.status === 200 && res.type === "basic") {
            const copy = res.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => hit);
      return hit || refresh;
    })
  );
});

