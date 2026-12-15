// Only public, content-hashed assets are cached. Never store account data or HTML.
const VERSION = "__METELE_BUILD__";
const PREFIX = "metele-static:";
const CACHE = PREFIX + VERSION;

// Do not skipWaiting: a new worker waits until all open metele. windows are closed.
// Existing forms and workouts are never forcibly reloaded.
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => key === "metele-v1" || (key.startsWith(PREFIX) && key !== CACHE)).map((key) => caches.delete(key)));
    } catch { /* Cache storage may be unavailable; network still works. */ }
    await self.clients.claim();
  })());
});

function offline() {
  return new Response(`<!doctype html><html lang="es-UY"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>metele.</title><body style="background:#0b1422;color:#f2f5fa;font:16px system-ui;padding:2rem"><main><h1>metele.</h1><h2>Estás sin conexión</h2><p>Cuando recuperes internet, volvé a abrir la app. Los entrenamientos que hayas guardado en este dispositivo siguen ahí.</p><p><a style="color:#ffb037" href="/">Volvé a intentar</a></p></main></body></html>`, {
    status: 503,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'" },
  });
}

async function staticAsset(request) {
  let cache;
  try {
    cache = await caches.open(CACHE);
    const cached = await cache.match(request);
    if (cached) return cached;
  } catch { /* Network fallback. */ }
  const response = await fetch(request);
  const type = response.headers.get("Content-Type") || "";
  const privacy = response.headers.get("Cache-Control") || "";
  if (cache && response.ok && !response.redirected && response.type !== "opaque" && type && !type.includes("text/html") && !/\b(no-store|private)\b/i.test(privacy)) {
    try { await cache.put(request, response.clone()); } catch { /* Keep serving the network response. */ }
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || url.pathname === "/api" || url.pathname.startsWith("/api/")) return;
  if (request.mode === "navigate") {
    // Never reuse HTML across builds or accounts. A cold offline launch shows only a generic message.
    event.respondWith(fetch(request, { cache: "no-store" }).catch(offline));
  } else if (!url.search && /^\/assets\/[^/]+-[A-Za-z0-9_-]{8,}\.(?:js|css|woff2|png|svg|webp|jpg|jpeg|avif)$/.test(url.pathname)) {
    event.respondWith(staticAsset(request));
  }
});
