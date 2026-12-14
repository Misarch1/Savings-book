// Offline support for Savings Book: try the network first, fall back to the saved copy
const CACHE = 'savingsbook-v1';
const FILES = ['./', './index.html'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys
        .filter(k => k.startsWith('savingsbook-') && k !== CACHE)
        .map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;

  const network = fetch(req).then(async res => {
    if (res.ok) {
      const cache = await caches.open(CACHE);
      await cache.put(req, res.clone());
    }
    return res;
  });
  e.waitUntil(network.catch(() => {}));

  e.respondWith((async () => {
    const saved = await caches.match(req, { ignoreSearch: true });
    if (!saved) return network;
    // On a weak network, don't wait more than 3 seconds
    const slow = new Promise(done => setTimeout(() => done(saved), 3000));
    return Promise.race([network.then(res => res.ok ? res : saved), slow]).catch(() => saved);
  })());
});
