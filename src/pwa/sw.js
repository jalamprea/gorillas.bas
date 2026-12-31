/*
 * Template of the service worker. `build-plugin.ts` replaces the two constants on every build, so
 * a new build is a new worker with its own cache: a page only ever sees the files of one build.
 */
const CACHE = '__CACHE__';
/** @type {Record<string, string>} Path to integrity hash. */
const FILES = __FILES__;

async function install() {
  const cache = await caches.open(CACHE);
  // A file from another deploy does not match its hash and the install fails, to be tried later.
  await cache.addAll(
    Object.entries(FILES).map(
      ([path, integrity]) => new Request(path, { cache: 'no-cache', integrity }),
    ),
  );
}

async function deleteOldCaches() {
  const names = await caches.keys();
  const old = names.filter((name) => name.startsWith('gorillas-') && name !== CACHE);
  await Promise.all(old.map((name) => caches.delete(name)));
}

async function respond(request) {
  const cache = await caches.open(CACHE);
  const cached =
    (await cache.match(request, { ignoreVary: true })) ??
    (request.mode === 'navigate' ? await cache.match('/', { ignoreVary: true }) : undefined);
  return cached ?? fetch(request);
}

async function isOnlyWindow() {
  const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  return windows.length <= 1;
}

self.addEventListener('install', (event) => event.waitUntil(install()));
self.addEventListener('activate', (event) => event.waitUntil(deleteOldCaches()));

self.addEventListener('fetch', (event) => {
  const { method, url } = event.request;
  if (method === 'GET' && new URL(url).origin === self.location.origin) {
    event.respondWith(respond(event.request));
  }
});

// Without a message, a new version waits until every window of the old one is closed.
self.addEventListener('message', (event) => {
  if (event.data === 'activate') event.waitUntil(self.skipWaiting());
  if (event.data === 'activate-if-alone') {
    event.waitUntil(isOnlyWindow().then((alone) => (alone ? self.skipWaiting() : undefined)));
  }
});
