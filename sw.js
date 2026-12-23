/* Game Portal service worker.
   This worker caches FILES only. Player progress lives in
   localStorage, which a service worker cannot read or clear —
   updates and cache rollovers can never erase names or stars.
   Update strategy:
   - HTML/navigation: network-first, so a fresh index.html (with new
     versioned asset URLs) is picked up immediately when online; the
     cached shell is only the offline fallback. Never stale forever.
   - Versioned assets (styles.css?v=..., app.js?v=..., games/*.js?v=...):
     cache-first, because the version query makes each build immutable.
   - Manifest and icons: stale-while-revalidate.
   Bump ASSET_VERSION with every asset change (same string as the ?v=
   queries in index.html/app.js) so the precache list and cache name
   roll forward together; activate deletes the previous caches. */
const ASSET_VERSION = '20261223-feedback-tags';
const CACHE_NAME = `game-portal-${ASSET_VERSION}`;
const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  `./styles.css?v=${ASSET_VERSION}`,
  `./app.js?v=${ASSET_VERSION}`,
  `./persistence.js?v=${ASSET_VERSION}`,
  `./release.js?v=${ASSET_VERSION}`,
  `./games/rover.js?v=${ASSET_VERSION}`,
  `./games/lightsout.js?v=${ASSET_VERSION}`,
  `./games/runner.js?v=${ASSET_VERSION}`,
  `./games/dungeon.js?v=${ASSET_VERSION}`,
  `./games/kingdom.js?v=${ASSET_VERSION}`,
  `./games/breaker.js?v=${ASSET_VERSION}`,
  `./games/missile.js?v=${ASSET_VERSION}`,
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys
        .filter(key => key.startsWith('game-portal-') && key !== CACHE_NAME)
        .map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

function isHtmlRequest(request, url) {
  return request.mode === 'navigate' ||
    request.destination === 'document' ||
    url.pathname.endsWith('/') ||
    url.pathname.endsWith('.html');
}

async function networkFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request);
    if (response && response.ok) cache.put(request, response.clone());
    return response;
  } catch (error) {
    const cached = await cache.match(request, { ignoreSearch: true }) ||
      await cache.match('./index.html') ||
      await cache.match('./');
    if (cached) return cached;
    throw error;
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response && response.ok) cache.put(request, response.clone());
  return response;
}

async function staleWhileRevalidate(request, event) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  const network = fetch(request).then(response => {
    if (response && response.ok) cache.put(request, response.clone());
    return response;
  }).catch(() => null);
  if (cached) {
    event.waitUntil(network);
    return cached;
  }
  const response = await network;
  if (response) return response;
  throw new Error(`Offline and not cached: ${request.url}`);
}

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (isHtmlRequest(request, url)) {
    event.respondWith(networkFirst(request));
  } else if (url.searchParams.has('v')) {
    event.respondWith(cacheFirst(request));
  } else {
    event.respondWith(staleWhileRevalidate(request, event));
  }
});
