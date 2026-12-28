// Uso offline: rete per prima, copia salvata se la palestra non prende. I dati (/api) non passano mai da qui.
const CACHE = 'pt-18';
const FILES = ['/', '/i18n.js', '/translations/en.json', '/translations/it.json', '/translations/fr.json', '/translations/sq.json', '/login.html', '/login.js', '/account.html', '/account.js', '/ui.js', '/admin.html', '/admin.js', '/admin.css', '/trainer.html', '/trainer.js', '/boot.js', '/claude-shim.js', '/data.js', '/engine.js', '/poses.js', '/figure.js', '/store.js', '/chat.js', '/push.js', '/program.js', '/feedback.html', '/storia.html', '/storia.css', '/feedback.js', '/app.js', '/style.css', '/vercel.css', '/manifest.webmanifest', '/inter.woff2', '/space-grotesk.woff2', '/logo.svg', '/favicon.svg', '/favicon.ico', '/icon-180.png', '/icon-192.png', '/icon-512.png', '/badge-96.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), key = u.pathname;
    const net = fetch(e.request).then((r) => { if (r.ok && FILES.includes(key)) c.put(key, r.clone()); return r; });
    const slow = new Promise((ok) => setTimeout(ok, 3000));
    const r = await Promise.race([net.catch(() => null), slow]);
    return r || (await c.match(key)) || net;
  })());
});
// Notifiche: una per conversazione, la nuova sostituisce la precedente
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data.json(); } catch { /* messaggio senza contenuto */ }
  e.waitUntil(Promise.all([
    self.registration.showNotification(d.title || 'FORENTRA', { body: d.body || 'You have a new message', tag: d.tag || 'pt', renotify: true, icon: '/icon-192.png', badge: '/badge-96.png', data: { url: d.url || '/' } }),
    d.n ? self.navigator.setAppBadge?.(d.n)?.catch(() => {}) : null,
  ]));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close(); const url = new URL(e.notification.data?.url || '/', location.origin).href;
  e.waitUntil((async () => {
    const w = (await self.clients.matchAll({ type: 'window' }))[0];
    if (w) { try { const f = await w.focus(); return await f.navigate(url); } catch { /* apre una finestra nuova */ } }
    return self.clients.openWindow(url);
  })());
});
