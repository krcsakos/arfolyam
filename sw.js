// Offline-gyorsítótár: az oldal váza mindig a tárból jön, az árfolyamok hálózatról, kapcsolat nélkül a legutóbbi mentésből.
const V = 'arfolyam-v1';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const same = url.origin === location.origin;
  if (same || url.host.includes('fonts.g')) {
    // stale-while-revalidate
    e.respondWith(caches.open(V).then(async c => {
      const hit = await c.match(req, { ignoreSearch: same });
      const net = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    }));
    return;
  }
  // árfolyam API-k: hálózat előbb, tartaléknak a tár
  e.respondWith(fetch(req).then(r => {
    if (r.ok) { const cl = r.clone(); caches.open(V).then(c => c.put(req, cl)); }
    return r;
  }).catch(() => caches.match(req).then(r => r || Response.error())));
});
