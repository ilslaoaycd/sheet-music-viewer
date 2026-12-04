// Offline support for the app shell. Scores are never cached here: they are opened
// locally (blob/File) and the library keeps its own copies in the browser's private storage.
const CACHE = 'smv-app-v1';
const SCOPE = new URL(self.registration.scope);

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => c.add(new Request(SCOPE.href, { cache: 'reload' }))).catch(() => {}));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('smv-app-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

const isAsset = (url) => url.origin === SCOPE.origin && url.pathname.startsWith(SCOPE.pathname)
  && !/\.pdf$/i.test(url.pathname.replace(/welcome\.pdf$/i, ''));

async function put(cache, req, res) {
  const url = new URL(req.url);
  // keep one version per file: drop entries for the same path with another ?v=
  for (const old of await cache.keys()) {
    const o = new URL(old.url);
    if (o.pathname === url.pathname && o.search !== url.search) await cache.delete(old);
  }
  await cache.put(req, res);
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);

  // Android share target: stash the shared PDF and open the app on it.
  if (req.method === 'POST' && url.pathname === new URL('share', SCOPE).pathname) {
    e.respondWith((async () => {
      try {
        const form = await req.formData();
        const file = form.getAll('pdf').find((f) => f && f.size);
        if (file) {
          const c = await caches.open('smv-share');
          await c.put('shared-file', new Response(file, { headers: { 'x-name': encodeURIComponent(file.name || 'Shared.pdf') } }));
        }
      } catch {}
      return Response.redirect(new URL('./?shared=1', SCOPE).href, 303);
    })());
    return;
  }

  if (req.method !== 'GET' || !isAsset(url)) return;

  if (req.mode === 'navigate') {
    // network first, so new versions show up; cached shell when offline
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const res = await fetch(req);
        if (res.ok) cache.put(SCOPE.href, res.clone());
        return res;
      } catch {
        return (await cache.match(SCOPE.href)) || Response.error();
      }
    })());
    return;
  }

  // versioned assets: cache first, refresh in the background
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req);
    const net = fetch(req).then(async (res) => {
      if (res.ok && res.type === 'basic') await put(cache, req, res.clone());
      return res;
    });
    if (hit) {
      e.waitUntil(net.catch(() => {}));
      return hit;
    }
    return net;
  })());
});
