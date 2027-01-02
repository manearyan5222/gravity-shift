const CACHE_NAME = 'gravity-shift-shell-v14';
const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './styles/main.css',
  './assets/icon.png',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './vendor/three.module.min.js',
  './src/main.js',
  './src/audio/CharacterVoiceBank.js',
  './src/audio/UserVoiceBanks.js',
  './assets/voice/pilot/manifest.json',
  './assets/voice/hi/manifest.json',
  './assets/voice/mr/manifest.json',
  './assets/voice/hi/HI_U01.mp3',
  './assets/voice/mr/MR_U01.mp3',
  './assets/voice/pilot/VS_WEL_01.mp3',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Never cache live API / WebSocket / auth requests
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/ws/') || url.pathname === '/controller') {
    return;
  }
  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res && res.status === 200 && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
