// Lets the installed app open without internet. It saves only the screens, never sales or cash:
// anything under /api goes straight to the server, so an amount on screen is never an old one.
const CACHE = 'viya-pos';
const FILES = [
  '/', '/css/app.css', '/manifest.webmanifest',
  '/fonts/inter.woff2', '/fonts/plex-arabic-400.woff2', '/fonts/plex-arabic-500.woff2', '/fonts/plex-arabic-600.woff2', '/fonts/plex-arabic-700.woff2',
  '/img/logo.svg', '/img/mark.svg', '/img/icon-192.png',
  '/js/app.js', '/js/api.js', '/js/count.js', '/js/i18n.js', '/js/install.js', '/js/period.js', '/js/ui.js',
  '/js/views/drawer.js', '/js/views/items.js', '/js/views/reports.js', '/js/views/sell.js', '/js/views/users.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (e) => {
  const { request } = e;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api')) return;
  e.respondWith((async () => {
    try {
      // The server's copy comes first, so an update reaches every till on its next start.
      const res = await fetch(request);
      if (res.ok) {
        const copy = res.clone();
        e.waitUntil(caches.open(CACHE).then((c) => c.put(request, copy)));
      }
      return res;
    } catch (err) {
      const saved = await caches.match(request.mode === 'navigate' ? '/' : request);
      if (saved) return saved;
      throw err;
    }
  })());
});
