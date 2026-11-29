// Always fetch the newest files from the server (a quick "has it changed?" check),
// and fall back to the saved copy only when there is no internet.
const CACHE = 'gewy-files';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== location.origin) return;
  e.respondWith((async () => {
    try {
      const res = await fetch(r.url, { cache: 'no-cache', credentials: 'same-origin' });
      if (res.ok) { const c = await caches.open(CACHE); c.put(r.url, res.clone()).catch(() => {}); }
      return res;
    } catch (err) {
      const m = await caches.match(r.url);
      if (m) return m;
      throw err;
    }
  })());
});
