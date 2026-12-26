const CACHE = 'acacia-bet-shell-v2';
const SHELL = ['./', './index.html', './styles.css', './app.js', './acacia-sync.js', './supabase-config.js', './supabase-auth.js',
  './pwa-register.js', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './favicon-32.png'];
// third-party libraries cached after first load so the app still looks right offline
const CDN = ['cdn.tailwindcss.com', 'cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com', 'esm.sh'];

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await Promise.all(SHELL.map(u => c.add(u).catch(() => {})));
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  const sameOrigin = u.origin === location.origin;
  if (!sameOrigin && !CDN.includes(u.hostname)) return; // Supabase API calls and live data always go to the network
  e.respondWith((async () => {
    try {
      const res = await fetch(r);
      if (res && (res.ok || res.type === 'opaque')) { const c = await caches.open(CACHE); c.put(r, res.clone()); }
      return res;
    } catch (err) {
      return (await caches.match(r)) || (r.mode === 'navigate' ? await caches.match('./index.html') : Response.error());
    }
  })());
});
