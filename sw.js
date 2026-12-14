/* asherah service worker: offline-first for this site's own files only. */
const VERSION = 'asherah-v3';
const CORE = [
  '/', '/index.html', '/learn.html', '/404.html',
  '/styles.css', '/learn.css', '/main.js', '/learn.js', '/training.js', '/music.js',
  '/data/learn-data.js', '/data/notes.js', '/data/training.js', '/data/music.js',
  '/assets/wallpaper.webp', '/assets/icons/icon-192.png', '/assets/icons/icon-512.png',
  '/assets/icons/apple-touch-icon.png', '/assets/icons/favicon-32.png',
  '/manifest.webmanifest'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  // Only handle same-origin GETs; never touch anything cross-origin.
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;

  // Pages: network first so updates arrive, fall back to cache offline.
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
          return res;
        })
        .catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('/index.html')))
    );
    return;
  }

  // Static files: cache first, refresh in the background.
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      const net = fetch(req).then((res) => {
        if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
        return res;
      }).catch(() => cached);
      return cached || net;
    })
  );
});
