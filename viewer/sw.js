/* Service Worker（ビューア用）: アプリ本体と「端末に保存」したタイルをオフラインで返す */
const SHELL = 'tv-shell-v1';
const TILE_CACHE = 'tv-tiles-v1';
const SHELL_FILES = [
  './', 'index.html', 'manifest.webmanifest', 'lib/leaflet-geoman.min.js', 'lib/leaflet-geoman.css',
  '../lib/leaflet.min.js', '../lib/leaflet.min.css', '../icon.svg', '../icon-192.png', '../icon-512.png',
  '../lib/images/layers.png', '../lib/images/layers-2x.png', '../lib/images/marker-icon.png', '../lib/images/marker-icon-2x.png', '../lib/images/marker-shadow.png',
];
const TILE_HOSTS = ['data.source.coop', 'cyberjapandata.gsi.go.jp'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(SHELL_FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('tv-shell-') && k !== SHELL) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // タイル: 保存済みならそれを返す。無ければネットワーク（自動では保存しない）
  if (TILE_HOSTS.includes(url.hostname)) {
    e.respondWith((async () => {
      const hit = await caches.match(req.url, { cacheName: TILE_CACHE, ignoreVary: true });
      if (hit) return hit;
      try { return await fetch(req); } catch (err) { return new Response('', { status: 504 }); }
    })());
    return;
  }
  // アプリ本体: ネットワーク優先、失敗したらキャッシュ
  if (url.origin === self.location.origin) {
    e.respondWith((async () => {
      try {
        const r = await fetch(req);
        if (r.ok) (await caches.open(SHELL)).put(req, r.clone());
        return r;
      } catch (err) {
        return (await caches.match(req, { cacheName: SHELL, ignoreSearch: true })) || (await caches.match('index.html', { cacheName: SHELL }));
      }
    })());
  }
});
