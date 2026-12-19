const CACHE_PREFIX = 'keshwani-quote-maker-';
const CACHE_NAME = CACHE_PREFIX + 'v1';
const appUrl = new URL('./Keshwani-Quote-Maker.html', self.registration.scope);
const staticFiles = [
  './manifest.webmanifest',
  './icons/quote-192.png',
  './icons/quote-512.png',
  './icons/apple-touch-icon.png'
].map(path => new URL(path, self.registration.scope).href);

self.addEventListener('install', event => {
  const files = [appUrl.href, ...staticFiles];
  event.waitUntil(caches.open(CACHE_NAME).then(cache =>
    cache.addAll(files.map(url => new Request(url, {cache:'reload'})))
  ));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const {request} = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (request.mode === 'navigate' && url.origin === appUrl.origin && url.pathname === appUrl.pathname) {
    event.respondWith(loadQuoteMaker(request));
  } else if (staticFiles.includes(url.href)) {
    event.respondWith(caches.open(CACHE_NAME).then(async cache =>
      (await cache.match(request)) ?? fetch(request)
    ));
  }
});

async function loadQuoteMaker(request) {
  const cache = await caches.open(CACHE_NAME);
  let response;
  try {
    response = await fetch(request);
  } catch {
    return (await cache.match(appUrl.href)) ?? Response.error();
  }
  if (response.ok) {
    try {
      await cache.put(appUrl.href, response.clone());
    } catch {
      // A full cache should never prevent the live app from opening.
    }
  } else if (response.status >= 500) {
    return (await cache.match(appUrl.href)) ?? response;
  }
  return response;
}
