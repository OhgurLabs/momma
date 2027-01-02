const CACHE_NAME = 'momma-voice-v44';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './langs.js',
  './matrix.js',
  './predictions.js',
  './pain-scale.js',
  './pain-faces.js',
  './search-vocab.js',
  './tts-neural.js',
  './app.js',
  './manifest.webmanifest',
  './icon.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

// Main (/) and beta (/beta/) share one origin, so each channel may only evict its
// own older app-shell caches. Pages assembly suffixes beta's CACHE_NAME with -beta.
const isStaleCache = (k) =>
  k !== CACHE_NAME && k.startsWith('momma-voice-') && k.endsWith('-beta') === CACHE_NAME.endsWith('-beta');

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter(isStaleCache).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  let isSameOrigin = false;
  try {
    isSameOrigin = new URL(event.request.url).origin === self.location.origin;
  } catch {
    isSameOrigin = false;
  }
  const isNavigation = event.request.mode === 'navigate';
  if (!isSameOrigin && !isNavigation) return;
  event.respondWith(
    fetch(event.request)
      .then((resp) => {
        if (isSameOrigin && resp && resp.status === 200 && resp.type === 'basic') {
          const clone = resp.clone();
          caches.open(CACHE_NAME).then((c) => c.put(event.request, clone));
        }
        return resp;
      })
      .catch((err) =>
        caches.match(event.request).then((cached) => {
          if (cached) return cached;
          if (isNavigation || isSameOrigin) return caches.match('./index.html');
          throw err;
        })
      )
  );
});
