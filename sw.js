// Unser Food Planner – Service Worker
// Strategie: zuerst Netzwerk (damit Updates sofort ankommen), bei Offline der Zwischenspeicher.
// Bei jeder Veröffentlichung VERSION erhöhen.
const VERSION = 'ufp-v2.3.1';
const SHELL = [
  './', './index.html', './styles.css', './app.js', './core.js', './data.js', './store.js', './sync.js', './importer.js', './wrapped.js', './recipes-extra.json',
  './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './logo-tile.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return; // Supabase u. a. nicht anfassen
  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    try {
      const res = await Promise.race([
        fetch(req, { cache: 'no-cache' }),
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 4000)),
      ]);
      if (res.ok) cache.put(req, res.clone());
      return res;
    } catch {
      const hit = await cache.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' ? await cache.match('./index.html') : null);
      return hit || Response.error();
    }
  })());
});
