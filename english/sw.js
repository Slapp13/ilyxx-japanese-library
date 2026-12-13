const CACHE_VERSION = "english-sidequest-v2.2.0";
const CORE_CACHE = `${CACHE_VERSION}-core`;
const AUDIO_CACHE = `${CACHE_VERSION}-audio`;
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./sidequest.css",
  "./js/main.mjs",
  "./js/content.mjs",
  "./js/course.mjs",
  "./js/stories.mjs",
  "./js/speaking.mjs",
  "./js/progress.mjs",
  "./js/challenges.mjs",
  "./js/feedback.mjs",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/reference/celebrate.png",
  "./icons/reference/coach.png",
  "./icons/reference/complete.mp3",
  "./icons/reference/correct.mp3",
  "./icons/reference/eddy.png",
  "./icons/reference/incorrect.mp3",
  "./icons/reference/lily.png",
  "./icons/reference/oscar.png",
  "./icons/reference/practice.png",
  "./icons/reference/reward.mp3",
];
const OPTIONAL_SHARED_ASSETS = [
  "../assets/ily-sensei-core.js?v=20261210a",
  "../assets/ily-sensei-bridge.js?v=20261210a",
  "../ily-sensei/",
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CORE_CACHE);
    await cache.addAll(CORE_ASSETS);
    await Promise.all(OPTIONAL_SHARED_ASSETS.map(async (asset) => {
      try {
        const request = new Request(new URL(asset, self.registration.scope).href);
        const response = await fetch(request);
        if (response.ok) await cache.put(request, response);
      } catch { /* Shared hub integrations are optional for offline lessons. */ }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith("english-sidequest-") && ![CORE_CACHE, AUDIO_CACHE].includes(key)).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}


async function audioResponse(request) {
  const cache = await caches.open(AUDIO_CACHE);
  const fullRequest = new Request(request.url, { method: "GET" });
  let response = await cache.match(fullRequest);
  if (!response) {
    response = await fetch(fullRequest);
    if (response.ok) await cache.put(fullRequest, response.clone());
  }
  const range = request.headers.get("range");
  if (!range || !response.ok) return response;
  const match = /^bytes=(\d*)-(\d*)$/i.exec(range.trim());
  if (!match) return new Response(null, { status: 416 });
  const buffer = await response.arrayBuffer();
  const total = buffer.byteLength;
  const start = match[1] ? Number(match[1]) : 0;
  const end = match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start > end || start >= total) {
    return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${total}` } });
  }
  const chunk = buffer.slice(start, end + 1);
  const headers = new Headers(response.headers);
  headers.set("Accept-Ranges", "bytes");
  headers.set("Content-Range", `bytes ${start}-${end}/${total}`);
  headers.set("Content-Length", String(chunk.byteLength));
  return new Response(chunk, { status: 206, statusText: "Partial Content", headers });
}

async function networkFirstNavigation(request) {
  const cache = await caches.open(CORE_CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put("./index.html", response.clone());
    return response;
  } catch {
    return (await cache.match("./index.html")) || Response.error();
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    event.respondWith(networkFirstNavigation(request));
    return;
  }
  if (/\/audio\/[^/]+\.mp3$/i.test(url.pathname)) {
    event.respondWith(audioResponse(request));
    return;
  }
  if ([...CORE_ASSETS, ...OPTIONAL_SHARED_ASSETS].some((asset) => new URL(asset, self.registration.scope).href === url.href)) {
    event.respondWith(cacheFirst(request, CORE_CACHE));
  }
});
