const CACHE = 'astra-english-shell-4';
const files = [
  './',
  './index.html',
  './app.css',
  './menus.css',
  './study.css',
  './liquid.css',
  './js/relations.js',
  './js/glass.js',
  './js/extras.js',
  './js/study.js',
  './js/course.js',
  './js/panels.js',
  './js/ranges.js',
  './manifest.webmanifest',
  './js/main.js',
  './js/icons.js',
  './js/ui.js',
  './js/storage.js',
  './js/starter.js',
  './js/engine.js',
  './assets/mark.svg',
  './assets/horizon.svg',
  './assets/app-180.png',
  './assets/app-512.png',
  './assets/jakarta.woff2',
];
self.addEventListener('install', (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll(files.map((url) => new Request(url, { cache: 'reload' })));
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith('astra-english-shell-') && key !== CACHE) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(req, { ignoreSearch: true });
      if (cached) return cached;
      try {
        return await fetch(req);
      } catch (e) {
        if (req.mode === 'navigate') return cache.match('./');
        throw e;
      }
    })(),
  );
});
