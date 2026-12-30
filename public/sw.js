// Pages come from the network first, so a new version shows up at once; built files never change and come from the cache.
const C = 'kldc-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('kldc-') && n !== C).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET' || u.origin !== location.origin) return;
  const keep = (r) => { if (r.ok) { const c = r.clone(); caches.open(C).then((k) => k.put(q, c)); } return r; };
  if (u.pathname.includes('/assets/')) e.respondWith(caches.match(q).then((r) => r || fetch(q).then(keep))); else e.respondWith(fetch(q).then(keep).catch(() => caches.match(q)));
});
