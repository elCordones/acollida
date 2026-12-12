/**
 * Service Worker per a l'Aula d'Acollida Digital
 * Permet el funcionament 100% autònom fora de línia (Offline) a les escoles
 */

const CACHE_NAME = 'acollida-cache-v2.8';

// Recursos de l'App Shell imprescindibles per funcionar sense connexió
const APP_SHELL = [
  './',
  'index.html',
  'css/style.css',
  'js/data.js',
  'js/data-packs.js',
  'js/changelog.js',
  'js/audio.js',
  'js/app.js',
  'favicon.svg',
  'manifest.json',
  'icon-192.png',
  'icon-512.png'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(APP_SHELL);
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((name) => {
          if (name !== CACHE_NAME) {
            return caches.delete(name);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  // Només gestionem peticions GET del mateix origen o fonts externes
  if (request.method !== 'GET') return;

  // 0. Fitxer version.json: Network-Only (mai des de cau) per comprovar actualitzacions reals
  if (url.pathname.endsWith('/version.json') || url.pathname === 'version.json') {
    event.respondWith(fetch(request, { cache: 'no-store' }));
    return;
  }

  // 1. Fitxers d'àudio: Estratègia Cache-First (si ja s'ha descarregat, reprodueix immediatament)
  if (url.pathname.includes('/audio/') || url.pathname.endsWith('.mp3')) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        if (cachedResponse) {
          return cachedResponse;
        }
        return fetch(request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseToCache = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, responseToCache);
            });
          }
          return networkResponse;
        });
      })
    );
    return;
  }

  // 2. Recursos d'aplicació (HTML, CSS, JS): Estratègia Stale-While-Revalidate
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      const fetchPromise = fetch(request).then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(request, responseToCache);
          });
        }
        return networkResponse;
      }).catch(() => cachedResponse);

      return cachedResponse || fetchPromise;
    })
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
