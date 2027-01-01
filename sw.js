// Wrapt service worker: makes the app installable, opens instantly and keeps working without signal.
// App files: network first (so updates arrive), cache as fallback.
// Map engine + web fonts: cache first (their URLs carry a version, so they never change).
// Map tiles: cache first in their own capped cache, so every area you've seen (and every route
// you've started, which app.js downloads on START) draws with no data. Search and routing are never cached.
const CACHE = 'vimap-v76';
const LIBS = 'wrapt-libs-v1', TILES = 'wrapt-tiles-v1', TILE_CAP = 4000;
const KEEP = [CACHE, LIBS, TILES];
const SHELL = ['./', 'index.html', 'style.css', 'skins.css', 'mapstyle.js', 'skins.js', 'app.js', 'gta.js', 'traffic.js', 'places.js', 'voice.js', 'lanes.js', 'manifest.json', 'icon.svg', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'fonts/AG-Transport-Heavy.ttf', 'fonts/Jersey10-Regular.ttf', 'fonts/Nunito.woff2', 'fonts/Exo2.woff2', 'fonts/Exo2-Italic.woff2', 'fonts/Overpass.woff2', 'fonts/DINish-400.woff2', 'fonts/DINish-700.woff2', 'fonts/AtkinsonNext.woff2', 'fonts/Barlow-Medium.woff2', 'fonts/Barlow-Bold.woff2', 'fonts/Alegreya.woff2', 'fonts/Draft-Medium.woff2', 'fonts/Draft-Bold.woff2'];
const LIB_URLS = ['https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js', 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css', 'https://unpkg.com/pmtiles@3.2.1/dist/pmtiles.js'];
self.addEventListener('install', e => {
  e.waitUntil(Promise.all([
    caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {}),
    caches.open(LIBS).then(c => Promise.all(LIB_URLS.map(u => c.match(u).then(hit => hit || fetch(u, { mode: 'cors' }).then(r => r.ok && c.put(u, r)))))).catch(() => {})
  ]));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => !KEEP.includes(k)).map(k => caches.delete(k)))));
  self.clients.claim();
});

const isTile = u => u.hostname === 'tiles.openfreemap.org' && /\.pbf$/.test(u.pathname);
const isLib = u => u.hostname === 'unpkg.com' || u.hostname === 'fonts.gstatic.com';
const isTileJson = u => u.hostname === 'tiles.openfreemap.org' && !/\.pbf$/.test(u.pathname) || u.hostname === 'fonts.googleapis.com';

// keep the tile cache under TILE_CAP: drop the oldest entries (cache keys come back in the order they were added)
let trimT = 0, added = 0;
function trimTiles() {
  if (++added < 100 || trimT) return;
  trimT = setTimeout(async () => {
    added = 0; trimT = 0;
    const c = await caches.open(TILES), ks = await c.keys();
    for (const k of ks.slice(0, Math.max(0, ks.length - TILE_CAP))) await c.delete(k);
  }, 5000);
}
async function cacheFirst(req, name, onPut) {
  const c = await caches.open(name);
  const hit = await c.match(req.url);
  if (hit) return hit;
  const r = await fetch(req);
  if (r.ok || r.type === 'opaque') { c.put(req.url, r.clone()); onPut?.(); }
  return r;
}
// network first, but give up on a slow network after a few seconds and use the saved copy
async function networkFirst(req, name, wait = 0) {
  const c = await caches.open(name);
  const net = fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req.url, r.clone()); return r; });
  net.catch(() => {});
  try {
    if (!wait) return await net;
    const hit = await c.match(req.url, { ignoreSearch: name === CACHE });
    if (!hit) return await net;
    return await Promise.race([net, new Promise((_, no) => setTimeout(() => no(0), wait))]);
  } catch {
    const hit = await c.match(req.url, { ignoreSearch: name === CACHE });
    if (hit) return hit;
    return net;
  }
}
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.origin === location.origin) {
    if (u.searchParams.has('ping')) return;   // app.js checking whether there's signal
    const net = fetch(e.request).then(r => {
      if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); }
      return r;
    });
    e.waitUntil(net.catch(() => {}));
    // one bar of signal: after 4 seconds open from the saved copy (exactly this version of the file, so versions never mix)
    const slow = new Promise(r => setTimeout(r, 4000)).then(() => caches.match(e.request)).then(hit => hit || net);
    slow.catch(() => {});
    e.respondWith(Promise.race([net, slow]).catch(() => caches.match(e.request, { ignoreSearch: true })));
  } else if (isTile(u)) e.respondWith(cacheFirst(e.request, TILES, trimTiles));
  else if (isLib(u)) e.respondWith(cacheFirst(e.request, LIBS));
  else if (isTileJson(u)) e.respondWith(networkFirst(e.request, LIBS, 4000));
});
