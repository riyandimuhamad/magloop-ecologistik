/* Service worker Magloop. Berkas ini dibuat saat build (vite.config.js) dari src/pwa/sw.template.js. */
/* global __PRECACHE__ */
const VERSION = '__VERSION__';
const CACHE = `magloop-${VERSION}`;
const PRECACHE = __PRECACHE__;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('magloop-') && key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

// Versi baru menunggu sampai pengguna menekan "Muat ulang", supaya formulir yang sedang diisi tidak hilang.
self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

const timeout = (ms) => new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms));

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Hanya berkas aplikasi sendiri. Data (Supabase) tidak pernah disimpan di cache.
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    // Jaringan dulu (paling baru); bila sinyal hilang atau lambat, pakai kerangka aplikasi tersimpan.
    event.respondWith((async () => {
      try {
        const res = await Promise.race([fetch(req), timeout(4000)]);
        if (res.ok) return res;
        throw new Error(String(res.status));
      } catch {
        return (await caches.match('/index.html', { cacheName: CACHE, ignoreVary: true })) || Response.error();
      }
    })());
    return;
  }

  if (url.pathname.startsWith('/assets/') || PRECACHE.includes(url.pathname)) {
    // Nama berkas di /assets memuat hash isi, jadi aman disajikan dari cache selamanya. ignoreVary: impor modul
    // membawa header Origin, sedangkan salinan di cache diambil tanpa itu.
    event.respondWith((async () => {
      const hit = await caches.match(req, { cacheName: CACHE, ignoreVary: true });
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok && url.pathname.startsWith('/assets/')) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
      }
      return res;
    })());
  }
});
