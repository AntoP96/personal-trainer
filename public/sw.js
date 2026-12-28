// Uso offline: rete per prima, copia salvata se la palestra non prende. I dati (/api) non passano mai da qui.
const CACHE = 'pt-2', FONT = 'pt-font';
const FILES = ['/', '/login.html', '/login.js', '/account.html', '/account.js', '/ui.js', '/admin.html', '/admin.js', '/trainer.html', '/trainer.js', '/boot.js', '/claude-shim.js', '/data.js', '/engine.js', '/poses.js', '/figure.js', '/store.js', '/app.js', '/style.css', '/vercel.css', '/manifest.webmanifest', '/icon-180.png', '/icon-192.png', '/icon-512.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => ![CACHE, FONT].includes(x)).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) {
    e.respondWith(caches.open(FONT).then(async (c) => (await c.match(e.request)) || fetch(e.request).then((r) => { if (r.ok || r.type === 'opaque') c.put(e.request, r.clone()); return r; })));
    return;
  }
  if (u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), key = u.pathname;
    const net = fetch(e.request).then((r) => { if (r.ok && FILES.includes(key)) c.put(key, r.clone()); return r; });
    const slow = new Promise((ok) => setTimeout(ok, 3000));
    const r = await Promise.race([net.catch(() => null), slow]);
    return r || (await c.match(key)) || net;
  })());
});
