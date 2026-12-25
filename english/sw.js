// Naikkan VERSION setiap kali isi folder english/ berubah.
const VERSION = "english-v5.0.2";
const FILES = ["./", "./app.css", "./manifest.webmanifest", "./icons/icon.svg", "./icons/icon-192.png",
  ...["app", "art", "audio", "course", "exercises", "map", "music", "session", "store", "util", "world/gl", "world/math", "world/models", "world/planet", "world/ride", "world/sculpt", "world/shaders", "world/stage", "world/train"].map((name) => `./js/${name}.mjs`),
  ...["pre-a1", "a1", "a2", "b1", "b2", "c1", "c2", "stories"].map((name) => `./data/${name}.txt`)];
// Cache milik versi English yang lama. Nama lain di ilyxx.dev tidak disentuh.
const OLD = /^(english-|duolingo-reconstruction-)/;

self.addEventListener("install", (event) => event.waitUntil((async () => {
  const cache = await caches.open(VERSION);
  await cache.addAll(FILES.map((file) => new Request(file, { cache: "reload" })));
  await self.skipWaiting();
})()));
self.addEventListener("activate", (event) => event.waitUntil((async () => {
  const stale = (await caches.keys()).filter((key) => OLD.test(key) && key !== VERSION);
  await Promise.all(stale.map((key) => caches.delete(key)));
  await self.clients.claim();
  // Tab yang masih menampilkan versi pra-3.0 dimuat ulang sekali.
  if (stale.some((key) => /^(duolingo-|english-sidequest-)/.test(key))) for (const client of await self.clients.matchAll({ type: "window" })) client.navigate(client.url).catch(() => {});
})()));
self.addEventListener("fetch", (event) => {
  const { request } = event, url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return;
  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const key = request.mode === "navigate" ? "./" : request;
    // Jaringan dulu supaya perbaikan langsung terlihat; cache dipakai saat offline.
    try {
      const response = await fetch(request);
      if (response.ok) event.waitUntil(cache.put(key, response.clone()));
      return response;
    } catch { return (await cache.match(key, { ignoreSearch: true })) || Response.error(); }
  })());
});
