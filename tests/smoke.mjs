// Wrapt smoke test: loads the app at phone and PC sizes in every map style and
// fails on JavaScript errors, a map that never loads, or broken layout rules.
//
//   cd tests && npm install && npx playwright install chromium && npm run smoke
//
// By default all outside servers are mocked (map libraries come from node_modules,
// tiles and search return nothing), so the result doesn't depend on free community
// servers being up. Set LIVE=1 to use the real network instead.
// Screenshots go to tests/out/.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, readdir, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const OUT = path.join(HERE, 'out');
const LIVE = process.env.LIVE === '1';
const PRESTATYN = { latitude: 53.3366, longitude: -3.4074 };

const STYLES = [
  { name: 'standard-light', family: 'standard', mode: 'light', ui: 'std', dark: false },
  { name: 'standard-dark',  family: 'standard', mode: 'dark',  ui: 'std', dark: true },
  { name: 'high-contrast',  family: 'contrast', mode: null,    ui: 'hc',  dark: true },
  { name: 'uk-roads',       family: 'uk',       mode: null,    ui: 'uk',  dark: false },
  { name: 'usa-roads',      family: 'usa',      mode: null,    ui: 'usa', dark: false },
  { name: 'germany',        family: 'germany',  mode: null,    ui: 'ger', dark: false },
  { name: 'france',         family: 'france',   mode: null,    ui: 'fra', dark: false },
  { name: 'gta6-day',       family: 'gta6',     mode: 'day',   ui: 'gta', dark: false },
  { name: 'gta6-night',     family: 'gta6',     mode: 'night', ui: 'gta', dark: true },
  { name: 'pixel-day',      family: 'pixel',    mode: 'day',   ui: 'px',  dark: false },
  { name: 'pixel-night',    family: 'pixel',    mode: 'night', ui: 'px',  dark: true },
  { name: 'nightdrive-sunset', family: 'nightdrive', mode: 'day', ui: 'syn', dark: false },
  { name: 'nightdrive-night', family: 'nightdrive', mode: 'night', ui: 'syn', dark: true },
  { name: 'winter-day',     family: 'winter',   mode: 'day',   ui: 'snow', dark: false },
  { name: 'winter-night',   family: 'winter',   mode: 'night', ui: 'snow', dark: true },
  { name: 'paper-atlas',    family: 'atlas',    mode: null,    ui: 'paper', dark: false },
  { name: 'blueprint',      family: 'blueprint', mode: null,   ui: 'blue', dark: true },
];
const DEVICES = [
  { name: 'phone', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 },
  { name: 'pc',    viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false, deviceScaleFactor: 1 },
];

// ---------- tiny static server for the repo ----------
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.pbf': 'application/x-protobuf', '.ttf': 'font/ttf' };
function serve() {
  const srv = createServer(async (req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const file = path.join(ROOT, p);
    if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' }).end(body);
    } catch { res.writeHead(404).end(); }
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv)));
}

// ---------- mocked outside world ----------
// OpenMapTiles layer names, so the mocked tile source matches what the styles expect
const OMT_LAYERS = ['aerodrome_label', 'aeroway', 'boundary', 'building', 'housenumber', 'landcover', 'landuse', 'mountain_peak',
  'park', 'place', 'poi', 'transportation', 'transportation_name', 'water', 'water_name', 'waterway'];
// the points asked for, from an OSRM URL (lon,lat;lon,lat in the path) or a Valhalla one (?json=)
function routePts(url) {
  const u = new URL(url);
  if (u.searchParams.has('json')) return JSON.parse(u.searchParams.get('json')).locations.map(l => [l.lon, l.lat]);
  return u.pathname.split('/').pop().split(';').map(p => p.split(',').map(Number));
}
const libFile = (pkg, rel) => path.join(HERE, 'node_modules', pkg, rel);
async function mockNetwork(ctx, origin, seen) {
  await ctx.route('**/*', async route => {
    const url = route.request().url();
    if (url.startsWith(origin)) return route.continue();
    const host = new URL(url).host;
    seen.add(host);
    let m;
    if ((m = url.match(/unpkg\.com\/maplibre-gl@[^/]+\/dist\/(.+)$/))) return route.fulfill({ path: libFile('maplibre-gl', 'dist/' + m[1]) });
    if ((m = url.match(/unpkg\.com\/pmtiles@[^/]+\/dist\/(.+)$/))) return route.fulfill({ path: libFile('pmtiles', 'dist/' + m[1]) });
    if (host === 'fonts.googleapis.com') return route.fulfill({ contentType: 'text/css', body: '' });
    if (url === 'https://tiles.openfreemap.org/planet') return route.fulfill({ contentType: 'application/json', body: JSON.stringify({
      tilejson: '3.0.0', minzoom: 0, maxzoom: 14, vector_layers: OMT_LAYERS.map(id => ({ id, fields: {} })),
      tiles: ['https://tiles.openfreemap.org/planet/test/{z}/{x}/{y}.pbf'] }) });
    if (host === 'tiles.openfreemap.org') return route.fulfill({ status: 200, contentType: 'application/x-protobuf', body: Buffer.alloc(0) });
    if (host === 'stac.overturemaps.org') return route.fulfill({ contentType: 'application/json', body: '{}' });
    if (/overpass|kumi\.systems|private\.coffee|maps\.mail\.ru/.test(host)) return route.fulfill({ contentType: 'application/json', body: '{"elements":[]}' });
    if (host === 'photon.komoot.io') return route.fulfill({ contentType: 'application/json', body: '{"type":"FeatureCollection","features":[]}' });
    if (host === 'nominatim.openstreetmap.org') return route.fulfill({ contentType: 'application/json', body: '[]' });
    return route.fulfill({ status: 503, body: '' });   // anything else: pretend it's down
  });
}

// Spy on location requests so we can check PC never asks on load.
function geoSpy() {
  window.__geoCalls = 0;
  const g = navigator.geolocation;
  if (!g) return;
  for (const k of ['getCurrentPosition', 'watchPosition']) {
    const orig = g[k].bind(g);
    g[k] = (...a) => { window.__geoCalls++; return orig(...a); };
  }
}

// ---------- checks ----------
async function runCase(browser, origin, dev, style) {
  const name = `${dev.name}/${style.name}`;
  const problems = [];
  const seen = new Set();
  const ctx = await browser.newContext({
    viewport: dev.viewport, isMobile: dev.isMobile, hasTouch: dev.hasTouch, deviceScaleFactor: dev.deviceScaleFactor,
    colorScheme: style.dark ? 'dark' : 'light', locale: 'en-GB', timezoneId: 'Europe/London',
    serviceWorkers: 'block',
    ...(dev.name === 'phone' ? { geolocation: PRESTATYN, permissions: ['geolocation'] } : {}),
  });
  if (!LIVE) await mockNetwork(ctx, origin, seen);
  await ctx.addInitScript(([fam, mode]) => {
    try {
      localStorage.setItem('vimap.family.v1', JSON.stringify(fam));
      if (mode) localStorage.setItem('vimap.modes.v1', JSON.stringify({ [fam]: mode }));
      localStorage.setItem('vimap.view.v1', JSON.stringify({ c: [-3.4074, 53.3366], z: 15 }));
    } catch {}
  }, [style.family, style.mode]);
  await ctx.addInitScript(geoSpy);
  const page = await ctx.newPage();
  page.on('pageerror', e => problems.push(`JS error: ${e.message}`));
  page.on('console', msg => {
    if (msg.type() !== 'error') return;
    const t = msg.text();
    // a server that's down is not an app bug (the app handles it); everything else is
    if (/Failed to load resource/.test(t)) return;
    const line = `console error: ${t.split('\n')[0]}`;
    if (!problems.includes(line)) problems.push(line);
  });

  await page.goto(origin + '/index.html', { waitUntil: 'load' });
  // wait for the base map tiles (Overture buildings are optional and may be slow)
  const loaded = await page.waitForFunction(() => { try { return window.__vimap.map.isSourceLoaded('omt'); } catch { return false; } }, null, { timeout: 20000 })
    .then(() => true, () => false);
  if (!loaded) problems.push('map style never finished loading: ' + await page.evaluate(() => { const m = window.__vimap?.map; if (!m) return 'no map';
    return Object.keys(m.getStyle()?.sources || {}).map(k => `${k}=${m.isSourceLoaded(k) ? 'ok' : 'loading'}`).join(' '); }));
  await page.waitForTimeout(1500);   // let late timers and layer setup run

  const st = await page.evaluate(() => {
    const vis = id => { const el = document.getElementById(id); if (!el || el.hidden) return false;
      const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden'; };
    const m = window.__vimap?.map;
    return {
      pc: document.body.classList.contains('pc'), phone: document.body.classList.contains('phone'),
      ui: document.body.dataset.ui, mode: document.body.dataset.mode,
      layers: m?.getStyle()?.layers?.length || 0, route: !!m?.getLayer('route-line'),
      search: vis('search'), dirBtn: vis('dirBtn'), chips: vis('chips'), styleBtn: vis('styleBtn'), picker: vis('picker'),
      overflowX: document.documentElement.scrollWidth > innerWidth + 1,
      geo: window.__geoCalls,
    };
  });
  const want = (ok, msg) => { if (!ok) problems.push(msg); };
  want(dev.name === 'pc' ? st.pc && !st.phone : st.phone && !st.pc, `layout class wrong (pc=${st.pc}, phone=${st.phone})`);
  want(st.ui === style.ui, `expected UI "${style.ui}", got "${st.ui}"`);
  want(st.mode === (style.dark ? 'dark' : 'light'), `expected ${style.dark ? 'dark' : 'light'} mode, got "${st.mode}"`);
  const g = await page.evaluate(() => { const t = window.__vimap.T(), cur = document.getElementById('gtaCursor'), was = cur.hidden; cur.hidden = false;
    const drawn = [...cur.querySelectorAll('svg > g')].filter(e => getComputedStyle(e).display !== 'none').length; cur.hidden = was;
    return { game: !!t.game, cls: document.body.classList.contains('game'), drawn, over: !t.overPattern || window.__vimap.map.hasImage(t.overPattern), icon: (window.viAddMissingImage(window.__vimap.map, 'poi-cafe-cafe', t), window.__vimap.map.hasImage('poi-cafe-cafe')) }; });
  want(g.cls === g.game, `body "game" class is ${g.cls}, but the style's game flag is ${g.game} (it shows the cursor and sound settings)`);
  if (g.game) want(g.drawn === 1, `${g.drawn} crosshair cursors drawn, expected 1`);
  want(g.icon, 'place icons not drawn');
  want(g.over, 'the paper texture was never loaded, so it draws nothing');
  want(st.layers > 20, `map has only ${st.layers} layers`);
  want(st.route, 'route layer missing from map');
  want(st.search, 'search box not visible');
  want(st.styleBtn, 'map style button not visible');
  want(!st.picker, 'Map Select is open on load (should only open on first run)');
  want(!st.overflowX, 'page scrolls sideways');
  if (dev.name === 'pc') {
    want(st.dirBtn, 'PC directions button not visible');
    want(st.geo === 0, `PC asked for location on load (${st.geo} calls)`);
  } else {
    want(!st.dirBtn, 'directions button showing on phone');
  }

  // open and close Map Select, which rebuilds nothing but touches a lot of UI
  await page.click('#styleBtn');
  const opened = await page.waitForSelector('#picker:not([hidden])', { timeout: 3000 }).then(() => true, () => false);
  want(opened, 'Map Select did not open');
  if (opened) { await page.click('#pkBack'); await page.waitForTimeout(400); }

  await mkdir(path.join(OUT, dev.name), { recursive: true });
  await page.screenshot({ path: path.join(OUT, dev.name, style.name + '.png') });
  await ctx.close();
  return { name, problems, hosts: [...seen] };
}

// Saved places: a blip saved on a business keeps its OSM id plus a copy of its details, shows
// open/closed on the map, and still works (from the saved copy) when the business is renamed or
// deleted on the map. Mocked only.
async function checkSavedPlaces(browser, origin) {
  const problems = [];
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block', locale: 'en-GB', timezoneId: 'Europe/London' });
  await mockNetwork(ctx, origin, new Set());
  await ctx.addInitScript(() => { try { localStorage.setItem('vimap.family.v1', '"standard"'); localStorage.setItem('vimap.view.v1', JSON.stringify({ c: [-3.4074, 53.3366], z: 16 })); } catch {} });
  const ll = [-3.4074, 53.3366], cors = { 'access-control-allow-origin': '*' };
  let mapState = 'live';   // live | renamed | deleted
  await ctx.route(/nominatim\.openstreetmap\.org\/search/, route => {
    const q = new URL(route.request().url()).searchParams.get('q');
    if (q === 'Test Pizza' && mapState === 'live') return route.fulfill({ contentType: 'application/json', headers: cors, body: JSON.stringify([
      { lat: String(ll[1]), lon: String(ll[0]), osm_type: 'node', osm_id: 42, category: 'amenity', type: 'fast_food', address: { road: 'High Street' },
        extratags: { opening_hours: 'Mo-Su 00:00-24:00', phone: '01745 000000' } }]) });
    return route.fulfill({ contentType: 'application/json', headers: cors, body: '[]' });
  });
  await ctx.route(/overpass|kumi\.systems|private\.coffee|maps\.mail\.ru/, route => {
    const url = decodeURIComponent(route.request().url());
    const el = n => ({ type: 'node', id: 42, lat: ll[1], lon: ll[0], tags: { name: n, amenity: 'fast_food', opening_hours: 'Mo-Su 00:00-24:00', phone: '01745 000000' } });
    let els = [];
    if (/node\(42\)/.test(url)) els = mapState === 'deleted' ? [] : [el(mapState === 'renamed' ? 'Pizza Palace' : 'Test Pizza')];
    else if (/Test Pizza/.test(url) && mapState === 'live') els = [el('Test Pizza')];
    return route.fulfill({ contentType: 'application/json', headers: cors, body: JSON.stringify({ elements: els }) });
  });
  const page = await ctx.newPage();
  page.on('pageerror', e => problems.push(`JS error: ${e.message}`));
  await page.goto(origin + '/index.html', { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.viPlace, null, { timeout: 20000 });
  // save it from its place card
  await page.evaluate(ll => window.viPlace.open({ name: 'Test Pizza', ll, kind: 'poi', sub: 'Fast food', props: { class: 'fast_food' } }), ll);
  await page.waitForFunction(() => /Open/.test(document.getElementById('psHours').textContent), null, { timeout: 20000 }).catch(() => {});
  await page.click('#psSave');
  const dlg = await page.evaluate(() => ({ link: !document.getElementById('blipLink').hidden, linkText: document.getElementById('blipLink').textContent, type: document.querySelector('#blipTypes button.on')?.dataset.t }));
  if (!dlg.link || !/Test Pizza/.test(dlg.linkText)) problems.push(`save dialog doesn't show the linked place (got "${dlg.linkText}")`);
  if (dlg.type !== 'food') problems.push(`blip icon for a takeaway should be food (got ${dlg.type})`);
  await page.click('#dlg button[type=submit]');
  await page.waitForTimeout(300);
  const saved = await page.evaluate(() => { const b = window.__vimap.S.blips[0]; return { b, bst: document.querySelector('#map .blip .bst')?.className || '', stored: localStorage.getItem('vimap.blips.v1') }; });
  const pl = saved.b?.place;
  if (!pl) problems.push('blip saved on a business has no place link');
  else {
    if (pl.osm !== 'node/42') problems.push(`place link has the wrong OSM id (${pl.osm})`);
    if (!pl.tags?.opening_hours || !pl.tags?.phone) problems.push('place link has no saved copy of hours and phone');
    if (!/node\/42/.test(saved.stored || '')) problems.push('place link not stored on the device');
  }
  if (!/open/.test(saved.bst)) problems.push(`linked blip has no open badge (got "${saved.bst}")`);
  const openBlip = async () => {
    await page.evaluate(() => window.viPlace.close());
    await page.evaluate(() => { const b = window.__vimap.S.blips[0]; window.viPlace.open({ name: b.name, ll: b.ll, kind: 'blip', blip: b }); });
    await page.waitForFunction(() => !/Checking/.test(document.getElementById('psLink').textContent), null, { timeout: 20000 }).catch(() => {});
    return page.evaluate(() => ({ link: document.getElementById('psLink').textContent, hours: document.getElementById('psHours').textContent, contact: document.getElementById('psContact').textContent }));
  };
  let c = await openBlip();
  if (!/linked to OpenStreetMap/.test(c.link)) problems.push(`live check should say linked (got "${c.link}")`);
  mapState = 'renamed';
  c = await openBlip();
  if (!/Now called Pizza Palace/.test(c.link)) problems.push(`renamed business not noticed (got "${c.link}")`);
  mapState = 'deleted';
  c = await openBlip();
  if (!/gone from the map/.test(c.link)) problems.push(`deleted business not noticed (got "${c.link}")`);
  if (!/Open/.test(c.hours) || !/01745/.test(c.contact)) problems.push(`deleted business should still show the saved hours and phone (got "${c.hours}" / "${c.contact}")`);
  await page.screenshot({ path: path.join(OUT, 'saved-place-gone.png') });
  const gone = await page.evaluate(() => ({ g: !!window.__vimap.S.blips[0].place.gone, bst: document.querySelector('#map .blip .bst')?.className || '' }));
  if (!gone.g || !/gone/.test(gone.bst)) problems.push('deleted business not marked gone on the blip');
  // with a Google key the details come from Google, but Google's pin (here 110 m away) must never move the blip:
  // only the map's own position does. A blip an older version moved to Google's pin goes back.
  const gll = [ll[0] + 0.0012, ll[1] + 0.0005];
  await ctx.route(/places\.googleapis\.com\/v1\/places\/G1/, route => route.fulfill({ contentType: 'application/json', headers: cors, body: JSON.stringify({
    id: 'G1', displayName: { text: 'Test Pizza' }, location: { longitude: gll[0], latitude: gll[1] }, websiteUri: 'https://example.com', businessStatus: 'OPERATIONAL' }) }));
  mapState = 'live';
  await page.evaluate(gll => { localStorage.setItem('vimap.google.v1', JSON.stringify({ key: 'test', daily: 30 })); const b = window.__vimap.S.blips[0];
    b.place.gid = 'G1'; b.place.name = 'Test Pizza'; b.ll = gll.slice(); b.place.ll = gll.slice(); }, gll);
  c = await openBlip();
  const pos = await page.evaluate(() => window.__vimap.S.blips[0].ll);
  if (!/Google Maps/.test(c.link)) problems.push(`Google-linked place should say so (got "${c.link}")`);
  const off = Math.hypot((pos[0] - ll[0]) * 66500, (pos[1] - ll[1]) * 111300);
  if (off > 5) problems.push(`blip should sit where the map draws the place, not on Google's pin (${Math.round(off)} m away)`);
  await ctx.close();
  return problems;
}

// Stops: picking a new destination keeps the stops already added, and on PC a right-click
// with a route set offers "Add stop here". Mocked only.
async function checkStops(browser, origin) {
  const problems = [];
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block', locale: 'en-GB', timezoneId: 'Europe/London' });
  await mockNetwork(ctx, origin, new Set());
  await ctx.addInitScript(() => { try { localStorage.setItem('vimap.family.v1', '"standard"'); localStorage.setItem('vimap.view.v1', JSON.stringify({ c: [-3.4074, 53.3366], z: 15 })); } catch {} });
  const A = [-3.42, 53.33], B = [-3.41, 53.335], C = [-3.40, 53.34], D = [-3.395, 53.338];
  await ctx.route(/(routing|valhalla1)\.openstreetmap\.de/, route => {
    const pts = routePts(route.request().url());
    const legs = pts.slice(1).map((p, i) => ({ duration: 60, distance: 800, steps: [{ name: 'X', distance: 800, duration: 60, maneuver: { type: 'depart', modifier: 'straight', location: pts[i] }, geometry: { type: 'LineString', coordinates: [pts[i], p] } },
      { name: 'X', distance: 0, duration: 0, maneuver: { type: 'arrive', modifier: 'straight', location: p }, geometry: { type: 'LineString', coordinates: [p, p] } }] }));
    return route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ code: 'Ok', routes: [{ duration: 60 * legs.length, distance: 800 * legs.length, geometry: { type: 'LineString', coordinates: pts }, legs }] }) });
  });
  const page = await ctx.newPage();
  page.on('pageerror', e => problems.push(`JS error: ${e.message}`));
  await page.goto(origin + '/index.html', { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.viPlace && !!window.__vimap?.map?.getLayer('route-line'), null, { timeout: 20000 });
  await page.mouse.click(900, 450, { button: 'right' });
  if (await page.isVisible('#ctx [data-a=stop]')) problems.push('right-click offers "Add stop here" with no route set');
  await page.click('#ctx [data-a=x], #ctx button:last-child');
  await page.evaluate(async ([A, B, C]) => { const v = window.__vimap; v.S.from = { ll: A, name: 'Start' }; await v.setDest(C, 'End'); v.addStop(B, 'Middle'); }, [A, B, C]);
  await page.waitForTimeout(500);
  await page.evaluate(async D => { await window.__vimap.setDest(D, 'New end'); }, D);
  await page.waitForTimeout(500);
  const n = await page.evaluate(() => window.__vimap.S.stops.map(s => s.name));
  if (n.length !== 1 || n[0] !== 'Middle') problems.push(`changing destination lost the stop (stops now: ${JSON.stringify(n)})`);
  await page.mouse.click(900, 450, { button: 'right' });
  await page.waitForTimeout(300);
  const btn = await page.$('#ctx [data-a=stop]');
  if (!btn || !(await btn.isVisible())) problems.push('right-click with a route set has no "Add stop here"');
  else { await btn.click(); await page.waitForTimeout(300); const k = await page.evaluate(() => window.__vimap.S.stops.length); if (k !== 2) problems.push(`"Add stop here" didn't add a stop (${k} stops)`); }
  await page.screenshot({ path: path.join(OUT, 'stops-pc.png') });
  await ctx.close();
  return problems;
}

// Stops get route choices (each leg asked on its own), can be moved earlier/later (the last one
// swaps with the destination), "Best order" uses Valhalla's optimiser, and with a TomTom key the
// route keeps off closed roads, which are drawn on the map. Mocked only.
async function checkStopsPlus(browser, origin) {
  const problems = [];
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block', locale: 'en-GB', timezoneId: 'Europe/London' });
  await mockNetwork(ctx, origin, new Set());
  await ctx.addInitScript(() => { try { localStorage.setItem('vimap.family.v1', '"standard"'); localStorage.setItem('vimap.view.v1', JSON.stringify({ c: [-3.4074, 53.3366], z: 14 })); } catch {} });
  const A = [-3.43, 53.333], B = [-3.415, 53.336], C = [-3.40, 53.337], D = [-3.39, 53.334];
  let lastQ = null, tomtom = 0;
  await ctx.route(/valhalla1\.openstreetmap\.de\/optimized_route/, route => {
    const n = JSON.parse(new URL(route.request().url()).searchParams.get('json')).locations.length;
    const order = [0, ...Array.from({ length: n - 2 }, (_, k) => n - 2 - k), n - 1];   // stops reversed
    return route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ trip: { locations: order.map(original_index => ({ original_index })) } }) });
  });
  await ctx.route(/valhalla1\.openstreetmap\.de\/route/, route => {
    lastQ = JSON.parse(new URL(route.request().url()).searchParams.get('json'));
    const pts = lastQ.locations.map(l => [l.lon, l.lat]);
    const one = (dur, via) => { const legs = pts.slice(1).map((p, i) => ({ duration: dur, distance: 800, steps: [
      { name: via, ref: dur < 70 ? undefined : 'A548', distance: 800, duration: dur, maneuver: { type: 'depart', modifier: 'straight', location: pts[i] }, geometry: { type: 'LineString', coordinates: [pts[i], p] } },
      { name: via, distance: 0, duration: 0, maneuver: { type: 'arrive', modifier: 'straight', location: p }, geometry: { type: 'LineString', coordinates: [p, p] } }] }));
      return { duration: dur * legs.length, distance: 800 * legs.length, geometry: { type: 'LineString', coordinates: pts }, legs }; };
    const routes = lastQ.alternates ? [one(60, 'Lane'), one(90, 'Main')] : [one(60, 'Lane')];
    return route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ code: 'Ok', routes }) });
  });
  await ctx.route(/api\.tomtom\.com\/traffic\/services/, route => { tomtom++; return route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ incidents: [
    { type: 'Feature', geometry: { type: 'LineString', coordinates: [[-3.420, 53.3365], [-3.417, 53.3366], [-3.414, 53.3367]] }, properties: { iconCategory: 8, events: [{ description: 'Closed' }], from: 'Sandy Lane', to: 'Bridge Road' } },
    { type: 'Feature', geometry: { type: 'Point', coordinates: [-3.41, 53.33] }, properties: { iconCategory: 6 } }] }) }); });
  const page = await ctx.newPage();
  page.on('pageerror', e => problems.push(`JS error: ${e.message}`));
  await page.goto(origin + '/index.html', { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.viPlace && !!window.__vimap?.map?.getLayer('route-line'), null, { timeout: 20000 });
  await page.evaluate(async ([A, B, C, D]) => { const v = window.__vimap; v.S.from = { ll: A, name: 'Start' }; await v.setDest(D, 'End'); v.addStop(B, 'One'); v.addStop(C, 'Two'); }, [A, B, C, D]);
  await page.waitForTimeout(800);
  const alts = await page.evaluate(() => ({ n: window.__vimap.S.alts?.length, legs: window.__vimap.S.route?.legs?.length, chips: document.getElementById('altListPc')?.hidden }));
  if (alts.n !== 2 || alts.legs !== 3) problems.push(`with stops expected 2 route choices of 3 legs, got ${alts.n} of ${alts.legs}`);
  if (alts.chips) problems.push('route choice buttons hidden with stops');
  // move "Two" earlier, then make the last stop the destination
  await page.click('#dirStops [data-mv="1"][data-d="-1"]'); await page.waitForTimeout(500);
  let order = await page.evaluate(() => [...window.__vimap.S.stops.map(s => s.name), window.__vimap.S.dest.name]);
  if (order.join() !== 'Two,One,End') problems.push(`move earlier gave ${order}`);
  await page.click('#dirStops [data-mv="1"][data-d="1"]'); await page.waitForTimeout(500);
  order = await page.evaluate(() => [...window.__vimap.S.stops.map(s => s.name), window.__vimap.S.dest.name]);
  if (order.join() !== 'Two,End,One') problems.push(`moving the last stop later should swap it with the destination, got ${order}`);
  await page.click('#dirStops [data-best]'); await page.waitForTimeout(600);
  order = await page.evaluate(() => window.__vimap.S.stops.map(s => s.name));
  if (order.join() !== 'End,Two') problems.push(`Best order didn't reorder the stops (got ${order})`);
  await page.screenshot({ path: path.join(OUT, 'stops-reorder-pc.png') });
  if (tomtom) problems.push('asked TomTom without a key');
  // TomTom key: closed road avoided and drawn
  await page.evaluate(() => { window.viSettings(); const k = document.getElementById('setTKey'); k.value = 'test-key'; k.dispatchEvent(new Event('change')); document.getElementById('setClose').click(); });
  await page.waitForTimeout(800);
  const ex = lastQ?.exclude_locations || [];
  if (!tomtom) problems.push('TomTom not asked with a key set');
  if (ex.length < 2 || ex.some(p => p.lon < -3.4199 || p.lon > -3.4141)) problems.push(`closed road not sent to Valhalla properly (${JSON.stringify(ex)})`);
  const drawn = await page.evaluate(() => window.__vimap.map.getSource('closures')?._data?.features?.length);
  if (drawn !== 1) problems.push(`closure not drawn on the map (${drawn} lines; lane closures must be ignored)`);
  const before = tomtom;
  await page.evaluate(() => window.__vimap.route()); await page.waitForTimeout(300);
  if (tomtom !== before) problems.push('TomTom asked again within 10 minutes for the same area');
  await ctx.close();
  return problems;
}

// Place cards must find opening hours even when Nominatim matches an object without them
// or the first Overpass server is down, and must say "Couldn't check" (not "Not listed")
// when nothing answers. Mocked only.
async function checkHours(browser, origin) {
  const problems = [];
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block', locale: 'en-GB', timezoneId: 'Europe/London' });
  await mockNetwork(ctx, origin, new Set());
  await ctx.addInitScript(() => { try { localStorage.setItem('vimap.family.v1', '"standard"'); localStorage.setItem('vimap.view.v1', JSON.stringify({ c: [-3.4074, 53.3366], z: 15 })); localStorage.setItem('vimap.opIdx', '0'); } catch {} });
  const ll = [-3.4074, 53.3366];
  await ctx.route(/nominatim\.openstreetmap\.org\/search/, route => {
    const q = new URL(route.request().url()).searchParams.get('q');
    if (q === 'Test Pizza') return route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify([
      { lat: String(ll[1]), lon: String(ll[0]), osm_type: 'way', osm_id: 1, category: 'building', type: 'yes', address: { road: 'High Street' }, extratags: {} }]) });
    return route.fulfill({ status: 503, body: '' });
  });
  await ctx.route(/overpass|kumi\.systems|private\.coffee|maps\.mail\.ru/, route => {
    const url = route.request().url();
    if (/Test%20Pizza|Test\+Pizza/.test(url) && !/overpass-api\.de/.test(url))   // first server down, the others work
      return route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ elements: [
        { type: 'node', id: 2, tags: { name: 'Test Pizza', amenity: 'fast_food', opening_hours: 'Mo-Su 00:00-24:00' } }] }) });
    return route.fulfill({ status: 503, body: '' });
  });
  const page = await ctx.newPage();
  page.on('pageerror', e => problems.push(`JS error: ${e.message}`));
  await page.goto(origin + '/index.html', { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.viPlace, null, { timeout: 20000 });
  const hoursFor = async name => {
    await page.evaluate(([n, ll]) => window.viPlace.open({ name: n, ll, kind: 'poi', sub: 'Fast food' }), [name, ll]);
    await page.waitForFunction(() => !/Checking/.test(document.getElementById('psHours').textContent), null, { timeout: 20000 }).catch(() => {});
    const t = await page.textContent('#psHours');
    await page.evaluate(() => window.viPlace.close());
    return t;
  };
  const a = await hoursFor('Test Pizza');
  if (!/^Open/.test(a)) problems.push(`hours from Overpass fallback not shown (got "${a}")`);
  const b = await hoursFor('Nowhere Cafe');
  if (!/Couldn.t check/.test(b)) problems.push(`servers down should say "Couldn't check" (got "${b}")`);
  await ctx.close();
  return problems;
}

// Driving routes must default to main (numbered) roads when the fastest route is only a little
// quicker down country lanes, and keep the lanes route as an alternative. Mocked only.
async function checkMainRoads(browser, origin) {
  const problems = [];
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block', locale: 'en-GB', timezoneId: 'Europe/London' });
  await mockNetwork(ctx, origin, new Set());
  await ctx.addInitScript(() => { try { localStorage.setItem('vimap.family.v1', '"standard"'); } catch {} });
  const a = [-3.4655, 53.2905], b = [-3.4075, 53.3375];
  const step = (name, ref, dist, type = 'turn') => ({ name, ref, distance: dist, duration: dist / 15, maneuver: { type, modifier: 'left', location: a }, geometry: { type: 'LineString', coordinates: [a, b] } });
  const rt = (dur, steps) => ({ duration: dur, distance: steps.reduce((d, x) => d + x.distance, 0), geometry: { type: 'LineString', coordinates: [a, b] }, legs: [{ duration: dur, distance: 0, steps }] });
  const lanes = rt(600, [step('High Street', undefined, 200, 'depart'), step('Ffordd Gefn', undefined, 4000), step('Lôn Fach', undefined, 2500), step('Meliden Road', 'A547', 1000), step('', undefined, 0, 'arrive')]);
  const main = rt(690, [step('High Street', undefined, 200, 'depart'), step('Dyserth Road', 'A5151', 5000), step('Meliden Road', 'A547', 3500), step('', undefined, 0, 'arrive')]);
  await ctx.route(/(routing|valhalla1)\.openstreetmap\.de/, route => route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
    body: JSON.stringify({ code: 'Ok', routes: [lanes, main] }) }));
  const page = await ctx.newPage();
  page.on('pageerror', e => problems.push(`JS error: ${e.message}`));
  await page.goto(origin + '/index.html', { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__vimap?.map?.loaded(), null, { timeout: 20000 }).catch(() => {});
  const got = await page.evaluate(async ([a, b]) => {
    const v = window.__vimap; v.S.from = { ll: a, name: 'Start' };
    await v.setDest(b, 'Test end');
    return { n: v.S.alts?.length, refs: v.S.route?.steps.map(s => s.ref).filter(Boolean), chips: document.getElementById('altListPc')?.textContent || '' };
  }, [a, b]);
  if (got.n !== 2) problems.push(`expected 2 route options, got ${got.n}`);
  if (!got.refs?.includes('A5151')) problems.push(`default route is not the main-road one (refs: ${got.refs})`);
  if (!/main roads/.test(got.chips)) problems.push(`route chips don't label the main-road route (got "${got.chips}")`);
  await ctx.close();
  return problems;
}

// Driving routes come from Valhalla (it offers main-road alternatives OSRM doesn't), with its
// split roundabout steps joined back into one, and OSRM is used when Valhalla is down. Mocked only.
async function checkCarRouter(browser, origin) {
  const problems = [];
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block', locale: 'en-GB', timezoneId: 'Europe/London' });
  await mockNetwork(ctx, origin, new Set());
  await ctx.addInitScript(() => { try { localStorage.setItem('vimap.family.v1', '"standard"'); } catch {} });
  const a = [-3.432, 53.333], b = [-3.392, 53.334], m = [-3.424, 53.3292];
  const step = (name, type, dist, extra = {}) => ({ name, distance: dist, duration: dist / 12, weight: dist / 12, maneuver: Object.assign({ type, modifier: 'left', location: m, bearing_after: 90 }, extra), geometry: { type: 'LineString', coordinates: [a, m, b] } });
  const rt = (dur, steps) => ({ duration: dur, distance: steps.reduce((d, x) => d + x.distance, 0), geometry: { type: 'LineString', coordinates: [a, m, b] }, legs: [{ duration: dur, distance: 0, steps }] });
  const val = { code: 'Ok', routes: [
    rt(434, [step('Ceri Avenue', 'depart', 100), step('Victoria Road West', 'turn', 3200, {}), step('Gronant Road', 'turn', 500), step('', 'arrive', 0)]),
    rt(432, [step('Ceri Avenue', 'depart', 100), step('Ffordd Penrhwylfa', 'roundabout', 19, { exit: 1 }), step('Ffordd Penrhwylfa', 'exit roundabout', 676, { bearing_after: 149 }), step('Ffordd Isa; Isa Road', 'end of road', 1200), step('', 'arrive', 0)])] };
  let valhallaUp = true, osrm = 0, valhalla = 0, lastQ = null;
  await ctx.route(/valhalla1\.openstreetmap\.de/, route => { valhalla++; lastQ = JSON.parse(new URL(route.request().url()).searchParams.get('json')); return valhallaUp
    ? route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(val) })
    : route.fulfill({ status: 503, headers: { 'access-control-allow-origin': '*' }, body: '' }); });
  await ctx.route(/routing\.openstreetmap\.de/, route => { if (/routed-car/.test(route.request().url())) osrm++;
    return route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ code: 'Ok', routes: [rt(500, [step('OSRM Road', 'depart', 100), step('', 'arrive', 0)])] }) }); });
  const page = await ctx.newPage();
  page.on('pageerror', e => problems.push(`JS error: ${e.message}`));
  await page.goto(origin + '/index.html', { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__vimap?.map?.loaded(), null, { timeout: 20000 }).catch(() => {});
  const got = await page.evaluate(async ([a, b]) => {
    const v = window.__vimap; v.S.from = { ll: a, name: 'Start' };
    await v.setDest(b, 'Home');
    const r = v.S.alts?.find(x => x.steps.some(s => /round/.test(s.maneuver.type)));
    return { n: v.S.alts?.length, types: r?.steps.map(s => s.maneuver.type), rb: r?.steps.find(s => s.maneuver.type === 'roundabout'), isa: r?.steps.find(s => s.maneuver.type === 'end of road')?.name };
  }, [a, b]);
  if (got.n !== 2) problems.push(`expected Valhalla's 2 routes, got ${got.n}`);
  if (got.types?.includes('exit roundabout')) problems.push(`"exit roundabout" step not joined to the roundabout (${got.types})`);
  if (got.rb && (Math.round(got.rb.distance) !== 695 || got.rb.maneuver.bearing_after !== 149)) problems.push(`joined roundabout step wrong (${got.rb.distance} m, bearing ${got.rb.maneuver.bearing_after})`);
  if (got.isa !== 'Ffordd Isa') problems.push(`road with two names not trimmed (got "${got.isa}")`);
  if (osrm) problems.push('asked OSRM for a car route while Valhalla was working');
  if (lastQ?.costing_options) problems.push('route options sent with every setting off');
  // Settings > Navigation preferences: turning on "Avoid tolls" and "Avoid back lanes" re-asks with them
  lastQ = null;
  await page.evaluate(() => { window.viSettings(); for (const id of ['setAvoidTolls', 'setAvoidLanes']) { const el = document.getElementById(id); el.checked = true; el.dispatchEvent(new Event('change')); } });
  await page.waitForTimeout(600);
  const co = lastQ?.costing_options?.auto || {};
  if (co.use_tolls !== 0 || co.use_living_streets !== 0) problems.push(`avoid settings not sent to Valhalla (${JSON.stringify(co)})`);
  const shown = await page.evaluate(() => { const r = document.getElementById('setRouteOpts'); return !!r && r.offsetParent !== null && !!r.closest('#settingsSheet'); });
  if (!shown) problems.push('Navigation preferences not shown in Settings on PC');
  valhallaUp = false;
  const fb = await page.evaluate(async b => { const v = window.__vimap; await v.setDest([b[0] + 0.001, b[1]], 'Home 2'); return v.S.route?.steps[0]?.name; }, b);
  if (fb !== 'OSRM Road' || !osrm) problems.push(`no OSRM fallback with Valhalla down (got "${fb}", ${osrm} OSRM calls)`);
  if (!valhalla) problems.push('Valhalla never asked');
  await ctx.close();
  return problems;
}

// Driving: once GPS has given a direction of travel, a stop at the lights must not hand the
// arrow over to the phone compass (magnetic mounts make it point the wrong way). Walking still
// uses the compass. Mocked only.
async function checkHeading(browser, origin) {
  const problems = [];
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block', locale: 'en-GB', timezoneId: 'Europe/London' });
  await mockNetwork(ctx, origin, new Set());
  await ctx.addInitScript(() => { try { localStorage.setItem('vimap.family.v1', '"standard"'); localStorage.setItem('vimap.view.v1', JSON.stringify({ c: [-3.4074, 53.3366], z: 15 })); } catch {} });
  const page = await ctx.newPage();
  page.on('pageerror', e => problems.push(`JS error: ${e.message}`));
  await page.goto(origin + '/index.html', { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__vimap, null, { timeout: 20000 });
  const run = profile => page.evaluate(p => {
    const v = window.__vimap, fix = (spd, hd) => v.onPos({ coords: { latitude: 53.3366, longitude: -3.4074, accuracy: 5, speed: spd, heading: hd } });
    v.S.profile = p; v.S.courseAt = null;
    fix(13, 90);                       // driving east at about 30 mph
    fix(0, null);                      // stopped at the lights
    const ev = new Event('deviceorientationabsolute'); Object.assign(ev, { absolute: true, alpha: 360 - 200 });   // compass says 200
    window.dispatchEvent(ev);
    const ev2 = new Event('deviceorientation'); Object.assign(ev2, { absolute: true, alpha: 360 - 200 }); window.dispatchEvent(ev2);
    return Math.round(v.S.heading);
  }, profile);
  // a sharp turn must rotate the map gradually, not in one jump
  const steps = await page.evaluate(async () => {
    const v = window.__vimap, fix = hd => v.onPos({ coords: { latitude: 53.3366, longitude: -3.4074, accuracy: 5, speed: 13, heading: hd } });
    v.S.profile = 'car'; v.S.camMode = 'heading'; v.S.follow = true; v.S.camBusy = false;
    fix(0); v.S.dispHead = v.S.camHead = 0; v.map.jumpTo({ bearing: 0 });
    fix(90);
    const out = []; let last = v.map.getBearing();
    for (let i = 0; i < 40; i++) { await new Promise(r => setTimeout(r, 100)); const b = v.map.getBearing(); out.push(Math.abs(((b - last + 540) % 360) - 180)); last = b; }
    return { max: Math.max(...out), end: Math.round(v.map.getBearing()) };
  });
  if (steps.max > 15) problems.push(`map turned ${Math.round(steps.max)} degrees in 0.1 s on a 90 degree turn (should ease round)`);
  if (Math.abs(steps.end - 90) > 10) problems.push(`map didn't finish turning to 90 degrees (got ${steps.end})`);
  const car = await run('car');
  if (car !== 90) problems.push(`stopped while driving east, the arrow turned to the compass (${car} degrees, expected 90)`);
  const foot = await run('foot');
  if (foot !== 200) problems.push(`walking should follow the compass when stopped (${foot} degrees, expected 200)`);
  await ctx.close();
  return problems;
}

// Speed limit sign: roads are fetched per tile and matched locally, so the sign changes as soon as
// you drive onto a new road (Rhuddlan 20 mph -> Long Acres Road 60 mph, real OSM geometry), it
// doesn't hammer Overpass, and an old limit is never left up when the data can't be fetched.
const LONG_ACRES = {"slow": [[-3.45915, 53.29482], [-3.45898, 53.29485], [-3.4589, 53.29488], [-3.45833, 53.29507], [-3.45756, 53.29532], [-3.45743, 53.29536], [-3.45708, 53.29552], [-3.45676, 53.29566], [-3.45671, 53.29569], [-3.45575, 53.29623], [-3.45565, 53.29629]], "fast": [[-3.45565, 53.29629], [-3.4543, 53.29692], [-3.45263, 53.29762], [-3.45031, 53.29842], [-3.44868, 53.29872], [-3.44636, 53.29898], [-3.4447, 53.2993], [-3.44284, 53.29987], [-3.44006, 53.30092], [-3.43796, 53.30144], [-3.43438, 53.30216], [-3.43187, 53.30268], [-3.42983, 53.30326]]};
async function checkSpeedLimit(browser, origin) {
  const problems = [];
  const start = LONG_ACRES.slow[2];
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block', locale: 'en-GB', timezoneId: 'Europe/London',
    geolocation: { latitude: start[1], longitude: start[0] }, permissions: ['geolocation'] });
  await mockNetwork(ctx, origin, new Set());
  await ctx.addInitScript(() => { try { localStorage.setItem('vimap.family.v1', '"uk"'); } catch {} });
  let calls = 0, down = false;
  const way = (id, g, tags) => ({ type: 'way', id, tags: { highway: 'primary', ...tags }, geometry: g.map(([lon, lat]) => ({ lat, lon })) });
  await ctx.route(/overpass|kumi\.systems|private\.coffee|maps\.mail\.ru/, route => {
    calls++;
    if (down) return route.fulfill({ status: 429, body: '' });
    return route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ elements: [
      way(1, LONG_ACRES.slow, { maxspeed: '20 mph', name: 'Long Acres Road' }),
      way(2, LONG_ACRES.fast, { maxspeed: '60 mph', ref: 'A5151', name: 'Long Acres Road' }),
      way(3, [[-3.4447, 53.2993], [-3.4449, 53.2980]], { highway: 'unclassified', maxspeed: '30 mph' })] }) });
  });
  const page = await ctx.newPage();
  page.on('pageerror', e => problems.push(`JS error: ${e.message}`));
  await page.goto(origin + '/index.html', { waitUntil: 'load' });
  const sign = () => page.evaluate(() => { const el = document.getElementById('limit'); return el.hidden ? 'hidden' : (el.className === 'nsl' ? 'nsl' : el.textContent); });
  // A real phone sends a GPS fix about every second; Playwright only sends one when the position
  // changes. A fix that lands while another tile is still downloading is only acted on at the next
  // fix, so send up to three fixes a few metres apart, like a car creeping forward.
  const at = async (pt, want, label) => {
    let ok = false;
    for (let i = 0; i < 3 && !ok; i++) {
      await ctx.setGeolocation({ latitude: pt[1] + i * 2e-6, longitude: pt[0] });
      ok = await page.waitForFunction(w => { const el = document.getElementById('limit'); return (el.hidden ? 'hidden' : el.textContent) === w; }, want, { timeout: 4000 }).then(() => true, () => false);
    }
    if (!ok) problems.push(`${label}: sign shows ${await sign()}, expected ${want}`);
  };
  await at(start, '20', 'Rhuddlan end (20 mph)');
  for (const pt of LONG_ACRES.slow.slice(3)) await at(pt, '20', 'Rhuddlan end (20 mph)');
  // speeding colours on the 20 mph road: amber over the limit, red at 20 x 1.1 + 2 = 24 mph
  for (const [mph, want] of [[20, ''], [21, 'near'], [23, 'near'], [24, 'over'], [40, 'over'], [15, '']]) {
    await page.evaluate(([v, p]) => window.__vimap.onPos({ coords: { latitude: p[1], longitude: p[0], accuracy: 5, speed: v / 2.23694, heading: null } }), [mph, LONG_ACRES.slow[6]]);
    const got = await page.waitForFunction(w => { const el = document.getElementById('speed'); return (el.classList.contains('over') ? 'over' : el.classList.contains('near') ? 'near' : '') === w; }, want, { timeout: 5000 })
      .then(() => want, () => page.evaluate(() => document.getElementById('speed').className));
    if (got !== want) problems.push(`${mph} mph in a 20: speed box is "${got}", expected "${want || 'normal'}"`);
  }
  await page.evaluate(() => { window.__vimap.S.speed = 0; });
  for (const pt of LONG_ACRES.fast.slice(1)) await at(pt, '60', `Long Acres Road at ${pt}`);
  if (calls > 4) problems.push(`${calls} Overpass requests for a 2 km drive (should be one per tile)`);
  down = true;   // all servers rate limited, then we drive 2 km on into a tile we never downloaded
  await at([-3.40, 53.31], 'hidden', 'servers down after moving on');
  await ctx.close();
  return problems;
}

// Navigating: the bright route line starts at the arrow (the driven part is left to a faded
// trail underneath), and after a reroute the trail of where you've been is still drawn. Mocked only.
async function checkTrail(browser, origin) {
  const problems = [];
  const line = LONG_ACRES.fast, start = line[0];
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, serviceWorkers: 'block', locale: 'en-GB', timezoneId: 'Europe/London',
    geolocation: { latitude: start[1], longitude: start[0] }, permissions: ['geolocation'] });
  await mockNetwork(ctx, origin, new Set());
  await ctx.addInitScript(() => { try { localStorage.setItem('vimap.family.v1', '"gta6"'); localStorage.setItem('vimap.modes.v1', '{"gta6":"day"}'); } catch {} });
  let coords = line;
  const resp = () => { const step = (type, loc, g) => ({ name: 'Long Acres Road', ref: 'A5151', distance: 500, duration: 40, maneuver: { type, modifier: 'straight', location: loc }, geometry: { type: 'LineString', coordinates: g } });
    return { code: 'Ok', routes: [{ duration: 200, distance: 2000, geometry: { type: 'LineString', coordinates: coords },
      legs: [{ duration: 200, distance: 2000, steps: [step('depart', coords[0], coords), step('arrive', coords[coords.length - 1], [coords[coords.length - 1], coords[coords.length - 1]])] }] }] }; };
  await ctx.route(/(routing|valhalla1)\.openstreetmap\.de/, route => route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(resp()) }));
  const page = await ctx.newPage();
  page.on('pageerror', e => problems.push(`JS error: ${e.message}`));
  await page.goto(origin + '/index.html', { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__vimap?.S.pos && !!window.__vimap.map.getSource('route-done'), null, { timeout: 20000 });
  await page.evaluate(async end => { const v = window.__vimap; await v.setDest(end, 'Test end'); v.startNav(); }, line[line.length - 1]);
  const fix = pt => page.evaluate(p => window.__vimap.onPos({ coords: { latitude: p[1], longitude: p[0], accuracy: 5, speed: 20, heading: 70 } }), pt);
  for (const pt of line.slice(1, 7)) { await fix(pt); await page.waitForTimeout(400); }
  await page.waitForTimeout(2500);
  const state = () => page.evaluate(() => { const v = window.__vimap, src = id => v.map.getSource(id)?._data;
    const r = src('route'), t = src('route-done');
    return { first: r?.features?.[0]?.geometry.coordinates[0], n: r?.features?.[0]?.geometry.coordinates.length, trail: t?.features?.[0]?.geometry.coordinates.length || 0, disp: v.S.disp }; });
  const near = (a, b) => a && b && Math.abs(a[0] - b[0]) < 0.0003 && Math.abs(a[1] - b[1]) < 0.0003;
  let s = await state();
  if (!near(s.first, s.disp)) problems.push(`route line doesn't start at the arrow (starts ${s.first}, arrow ${s.disp})`);
  if (s.n >= line.length) problems.push(`driven part of the route is still drawn bright (${s.n} points of ${line.length})`);
  if (s.trail < 3) problems.push(`no faded trail behind the arrow (${s.trail} points)`);
  await page.screenshot({ path: path.join(OUT, 'trail-gta-day.png') });
  // reroute onto a different road: the trail of where we've been must stay
  coords = [line[6], [-3.4447, 53.2993], [-3.4449, 53.2960], [-3.4380, 53.2950]];
  await page.evaluate(() => window.__vimap.route());
  await page.waitForTimeout(800);
  const s2 = await state();
  const msg = await page.evaluate(() => document.getElementById('toast')?.textContent || '');
  if (/slow/i.test(msg)) problems.push(`reroute showed "${msg}"`);
  if (s2.trail < s.trail) problems.push(`trail lost after reroute (${s.trail} points before, ${s2.trail} after)`);
  await page.screenshot({ path: path.join(OUT, 'trail-reroute.png') });
  await ctx.close();
  return problems;
}

// No signal mid-drive: START downloads map tiles and speed limits along the route; with signal gone
// the banner shows, the speed limit still comes from the downloaded data, reroutes wait (no
// "Routing server slow" every few seconds) and happen as soon as signal is back. Mocked only.
async function checkOffline(browser, origin) {
  const problems = [];
  const line = LONG_ACRES.fast, start = line[0];
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, serviceWorkers: 'block', locale: 'en-GB', timezoneId: 'Europe/London',
    geolocation: { latitude: start[1], longitude: start[0] }, permissions: ['geolocation'] });
  await mockNetwork(ctx, origin, new Set());
  await ctx.addInitScript(() => { try { localStorage.setItem('vimap.family.v1', '"uk"'); } catch {} });
  let routes = 0, tiles = 0, corridorQ = 0, tileQ = 0;
  const step = (type, loc, g) => ({ name: 'Long Acres Road', ref: 'A5151', distance: 500, duration: 40, maneuver: { type, modifier: 'straight', location: loc }, geometry: { type: 'LineString', coordinates: g } });
  const resp = { code: 'Ok', routes: [{ duration: 200, distance: 2000, geometry: { type: 'LineString', coordinates: line },
    legs: [{ duration: 200, distance: 2000, steps: [step('depart', line[0], line), step('arrive', line[line.length - 1], [line[line.length - 1], line[line.length - 1]])] }] }] };
  await ctx.route(/(routing|valhalla1)\.openstreetmap\.de/, route => { routes++; return route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(resp) }); });
  await ctx.route(/tiles\.openfreemap\.org\/planet\/test\//, route => { tiles++; return route.fulfill({ status: 200, contentType: 'application/x-protobuf', headers: { 'access-control-allow-origin': '*' }, body: Buffer.alloc(0) }); });
  await ctx.route(/overpass|kumi\.systems|private\.coffee|maps\.mail\.ru/, route => {
    const q = decodeURIComponent((route.request().postData() || route.request().url()).replace(/\+/g, ' '));
    if (/around:/.test(q)) corridorQ++; else { tileQ++; return route.fulfill({ status: 429, body: '' }); }   // only the corridor download works
    return route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ elements: [
      { type: 'way', id: 2, tags: { highway: 'primary', maxspeed: '60 mph', ref: 'A5151' }, geometry: line.map(([lon, lat]) => ({ lat, lon })) }] }) });
  });
  const page = await ctx.newPage();
  page.on('pageerror', e => problems.push(`JS error: ${e.message}`));
  await page.goto(origin + '/index.html', { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__vimap?.S.pos && window.__vimap.map.isSourceLoaded('omt'), null, { timeout: 20000 });
  await page.evaluate(async end => { const v = window.__vimap; await v.setDest(end, 'Test end'); }, line[line.length - 1]);
  await page.waitForTimeout(1500);
  const tilesBefore = tiles;
  await page.evaluate(() => window.__vimap.startNav());
  await page.waitForTimeout(3000);
  const st = await page.evaluate(() => ({ want: window.__vimap.S.corrTiles || 0, part: [...window.__vimap.limTiles.values()].filter(t => t.part).length }));
  if (!st.want || tiles - tilesBefore < st.want * 0.9) problems.push(`START didn't download the map along the route (${tiles - tilesBefore} of ${st.want} tiles)`);
  if (!corridorQ || !st.part) problems.push(`START didn't download speed limits along the route (${corridorQ} requests, ${st.part} tiles)`);
  // on the route with signal: the downloaded speed limits are used, no extra Overpass requests
  const fix = pt => page.evaluate(p => window.__vimap.onPos({ coords: { latitude: p[1], longitude: p[0], accuracy: 5, speed: 20, heading: 70 } }), pt);
  const sign = () => page.evaluate(() => { const el = document.getElementById('limit'); return el.hidden ? 'hidden' : el.textContent; });
  tileQ = 0;
  for (const pt of line.slice(1, 4)) { await fix(pt); await page.waitForTimeout(300); }
  if (tileQ) problems.push(`${tileQ} extra Overpass tile requests while on a downloaded route`);
  // signal goes
  await ctx.setOffline(true);
  await page.waitForFunction(() => !document.getElementById('netBanner').hidden, null, { timeout: 3000 }).catch(() => problems.push('no "No signal" banner when the phone went offline'));
  for (const pt of line.slice(4, 8)) { await fix(pt); await page.waitForTimeout(300); }
  const sg = await sign();
  if (sg !== '60') problems.push(`speed limit with no signal shows ${sg}, expected 60 from the route download`);
  // miss a turn with no signal: no reroute attempts, no "server slow" toast, banner says it will reroute
  const before = routes;
  for (let i = 0; i < 6; i++) { await fix([-3.4447 + i * 1e-4, 53.2960]); await page.waitForTimeout(700); }
  const off = await page.evaluate(() => ({ toast: document.getElementById('toast').textContent, banner: document.getElementById('netTx').textContent }));
  if (routes !== before) problems.push(`${routes - before} reroute requests with no signal`);
  if (/slow/i.test(off.toast)) problems.push(`toast "${off.toast}" with no signal`);
  if (!/reroute/i.test(off.banner)) problems.push(`banner says "${off.banner}" when off route with no signal`);
  await page.screenshot({ path: path.join(OUT, 'offline-uk.png') });
  // signal back: banner goes and it reroutes straight away
  await ctx.setOffline(false);
  await page.evaluate(() => dispatchEvent(new Event('online')));
  await page.waitForFunction(() => document.getElementById('netBanner').hidden, null, { timeout: 8000 }).catch(() => problems.push('"No signal" banner stayed after signal came back'));
  await page.waitForTimeout(1000);
  if (routes === before) problems.push('no reroute when signal came back');
  await ctx.close();
  return problems;
}

// Bus stops stay hidden with Public transport off (browsing and navigating), and while navigating
// the map only shows places a driver needs (fuel, car parks, big landmarks). Mocked only.
async function checkQuietNav(browser, origin) {
  const problems = [];
  const line = LONG_ACRES.fast, start = line[0];
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, serviceWorkers: 'block', locale: 'en-GB', timezoneId: 'Europe/London',
    geolocation: { latitude: start[1], longitude: start[0] }, permissions: ['geolocation'] });
  await mockNetwork(ctx, origin, new Set());
  const step = (type, loc, g) => ({ name: 'Long Acres Road', distance: 500, duration: 40, maneuver: { type, modifier: 'straight', location: loc }, geometry: { type: 'LineString', coordinates: g } });
  const body = JSON.stringify({ code: 'Ok', routes: [{ duration: 200, distance: 2000, geometry: { type: 'LineString', coordinates: line },
    legs: [{ duration: 200, distance: 2000, steps: [step('depart', line[0], line), step('arrive', line[line.length - 1], [line[line.length - 1], line[line.length - 1]])] }] }] });
  await ctx.route(/(routing|valhalla1)\.openstreetmap\.de/, route => route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body }));
  const page = await ctx.newPage();
  page.on('pageerror', e => problems.push(`JS error: ${e.message}`));
  await page.goto(origin + '/index.html', { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__vimap?.S.pos && !!window.__vimap.map.getLayer('x-parking'), null, { timeout: 20000 });
  const state = () => page.evaluate(() => { const m = window.__vimap.map;
    return { poi: ['poi-15', 'poi-16', 'poi-17'].map(id => JSON.stringify(m.getFilter(id))), transit: JSON.stringify(m.getFilter('x-transit')),
      parking: m.getLayoutProperty('x-parking', 'visibility') }; });
  const busHidden = f => /\["!",\["match",\["get","class"\],\["bus"/.test(f);
  let s = await state();
  if (!s.poi.every(busHidden)) problems.push('browsing: bus stops not filtered out of places with Public transport off');
  if (s.poi.some(f => f.includes('"fuel"'))) problems.push('browsing: places already cut down to the driving list');
  await page.evaluate(async end => { const v = window.__vimap; await v.setDest(end, 'Test end'); v.startNav(); }, line[line.length - 1]);
  await page.waitForTimeout(300);
  s = await state();
  if (!s.poi.every(busHidden)) problems.push('navigating: bus stops showing with Public transport off');
  if (!s.poi.every(f => f.includes('"fuel"'))) problems.push('navigating: every place still showing (should be fuel, car parks, landmarks)');
  if (s.parking !== 'visible') problems.push('navigating: car parks not shown');
  if (!/"bus"/.test(s.transit)) problems.push('navigating: bus stops not hidden from the Public transport layer');
  await page.screenshot({ path: path.join(OUT, 'quiet-nav.png') });
  await page.evaluate(() => window.__vimap.clearRoute());
  s = await state();
  if (s.poi.some(f => f.includes('"fuel"'))) problems.push('after ending the route: places still cut down');
  if (s.parking === 'visible') problems.push('after ending the route: car parks still shown with Car parks off');
  await ctx.close();
  return problems;
}

// Navigating: a turn arrow is drawn on the road at the next manoeuvre, and bubbles name the
// next roads, with a traffic light icon where OSM has signals at the junction. Mocked only.
async function checkGuides(browser, origin) {
  const problems = [];
  const A = [-3.4120, 53.3330], J1 = [-3.4080, 53.3330], J2 = [-3.4080, 53.3305], E = [-3.4030, 53.3305];
  const mid = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  const seg = (a, b) => [0, .25, .5, .75, 1].map(f => mid(a, b, f));
  const step = (type, modifier, loc, g, name, ref) => ({ name, ref, distance: 250, duration: 30, maneuver: { type, modifier, location: loc }, geometry: { type: 'LineString', coordinates: g } });
  const coords = [...seg(A, J1), ...seg(J1, J2).slice(1), ...seg(J2, E).slice(1)];
  const body = JSON.stringify({ code: 'Ok', routes: [{ duration: 120, distance: 900, geometry: { type: 'LineString', coordinates: coords },
    legs: [{ duration: 120, distance: 900, steps: [step('depart', 'straight', A, seg(A, J1), 'Ffordd Las', ''), step('turn', 'right', J1, seg(J1, J2), 'Tynewydd Road', 'B5118'),
      step('turn', 'left', J2, seg(J2, E), 'Rhyl Coast Road', 'A548'), step('arrive', 'straight', E, [E, E], '', '')] }] }] });
  for (const [family, mode, ui] of [['standard', 'dark', 'std'], ['uk', null, 'uk'], ['gta6', 'night', 'gta'], ['pixel', 'day', 'px'], ['nightdrive', 'night', 'syn'], ['winter', 'day', 'snow'], ['usa', null, 'usa'], ['germany', null, 'ger'], ['contrast', null, 'hc'], ['france', null, 'fra'], ['atlas', null, 'paper'], ['blueprint', null, 'blue']]) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, serviceWorkers: 'block', locale: 'en-GB', timezoneId: 'Europe/London',
      geolocation: { latitude: A[1], longitude: A[0] }, permissions: ['geolocation'] });
    await mockNetwork(ctx, origin, new Set());
    await ctx.addInitScript(([f, m]) => { try { localStorage.setItem('vimap.family.v1', JSON.stringify(f)); if (m) localStorage.setItem('vimap.modes.v1', JSON.stringify({ [f]: m })); } catch {} }, [family, mode]);
    await ctx.route(/(routing|valhalla1)\.openstreetmap\.de/, route => route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body }));
    await ctx.route(/overpass|kumi\.systems|private\.coffee|maps\.mail\.ru/, route => route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({ elements: [{ type: 'node', id: 1, lat: J2[1] + 0.0001, lon: J2[0], tags: { highway: 'traffic_signals' } }] }) }));
    const page = await ctx.newPage();
    page.on('pageerror', e => problems.push(`${ui}: JS error: ${e.message}`));
    await page.goto(origin + '/index.html', { waitUntil: 'load' });
    await page.waitForFunction(() => !!window.__vimap?.S.pos && !!window.__vimap.map.getSource('turns'), null, { timeout: 20000 });
    await page.evaluate(async end => { await window.__vimap.setDest(end, 'Test end'); }, E);
    await page.waitForTimeout(300);
    const pv = await page.evaluate(() => (window.__vimap.map.getSource('turns')?._data?.features || []).filter(x => x.properties.k === 'h').length);
    if (pv !== 2) problems.push(`${ui}: route preview shows ${pv} turn arrows, expected 2`);
    await page.evaluate(() => window.__vimap.startNav());
    for (const f of [.3, .5]) { await page.evaluate(p => window.__vimap.onPos({ coords: { latitude: p[1], longitude: p[0], accuracy: 5, speed: 10, heading: 90 } }), mid(A, J1, f)); await page.waitForTimeout(500); }
    await page.waitForTimeout(2500);
    const st = await page.evaluate(() => {
      const f = window.__vimap.map.getSource('turns')?._data?.features || [];
      return { lines: f.filter(x => x.properties.k === 'l').length, heads: f.filter(x => x.properties.k === 'h').map(x => Math.round(x.properties.b)),
        bubs: [...document.querySelectorAll('.bubMark .bub')].map(b => ({ t: b.textContent, sig: !!b.querySelector('.ic') })) };
    });
    if (st.lines < 1 || !st.heads.length) problems.push(`${ui}: no turn arrow on the road (${st.lines} lines, ${st.heads.length} heads)`);
    else if (Math.abs(((st.heads[0] - 180 + 540) % 360) - 180) > 10) problems.push(`${ui}: turn arrow points ${st.heads[0]}°, expected about 180° (turning right, heading south)`);
    if (st.bubs.length !== 2) problems.push(`${ui}: expected 2 road bubbles, got ${st.bubs.length} (${st.bubs.map(b => b.t)})`);
    else {
      if (!/Tynewydd/i.test(st.bubs[0].t) || !/B5118/.test(st.bubs[0].t)) problems.push(`${ui}: first bubble reads "${st.bubs[0].t}"`);
      if (!/Rhyl Coast/i.test(st.bubs[1].t)) problems.push(`${ui}: second bubble reads "${st.bubs[1].t}"`);
      if (!st.bubs[1].sig) problems.push(`${ui}: no traffic light icon on the bubble at the lights`);
      if (st.bubs[0].sig) problems.push(`${ui}: traffic light icon on a junction without lights`);
    }
    await page.screenshot({ path: path.join(OUT, `guides-${ui}.png`) });
    // round the corner: only the road at the lights is left to name
    for (const p of [J1, mid(J1, J2, .3), mid(J1, J2, .5)]) { await page.evaluate(p => window.__vimap.onPos({ coords: { latitude: p[1], longitude: p[0], accuracy: 5, speed: 10, heading: 180 } }), p); await page.waitForTimeout(500); }
    await page.waitForTimeout(2000);
    const left = await page.evaluate(() => [...document.querySelectorAll('.bubMark .bub')].map(b => b.textContent));
    if (left.length !== 1 || !/Rhyl Coast/i.test(left[0])) problems.push(`${ui}: after the first turn the bubbles read ${JSON.stringify(left)}`);
    await page.screenshot({ path: path.join(OUT, `guides-${ui}-lights.png`) });
    await ctx.close();
  }
  return problems;
}

// Lane guidance: the router's lanes at a junction, OpenStreetMap's lanes at a roundabout (the router
// leaves those out), nothing when it can't be sure or the setting is off. Mocked only.
async function checkLanes(browser, origin) {
  const problems = [];
  const A = [-3.4160, 53.3330], J = [-3.4080, 53.3330], R1 = [-3.4080, 53.3290], R2 = [-3.40765, 53.3288], E = [-3.4000, 53.3288];
  const seg = (a, b) => Array.from({ length: 11 }, (_, i) => [a[0] + (b[0] - a[0]) * i / 10, a[1] + (b[1] - a[1]) * i / 10]);
  const step = (type, modifier, loc, g, name, extra = {}, intersections = []) => ({ name, ref: 'A548', distance: 400, duration: 40, intersections,
    maneuver: { type, modifier, location: loc, ...extra }, geometry: { type: 'LineString', coordinates: g } });
  const lane = (valid, use, ...indications) => ({ indications, valid, active: valid, ...(use ? { valid_indication: use } : {}) });
  const body = JSON.stringify({ code: 'Ok', routes: [{ duration: 160, distance: 1500, geometry: { type: 'LineString', coordinates: [...seg(A, J), ...seg(J, R1).slice(1), R2, ...seg(R2, E).slice(1)] },
    legs: [{ duration: 160, distance: 1500, steps: [step('depart', 'straight', A, seg(A, J), 'Ffordd Las'),
      step('turn', 'right', J, seg(J, R1), 'Tynewydd Road', { bearing_before: 90, bearing_after: 180 }, [{ location: J, lanes: [lane(false, '', 'left'), lane(false, '', 'straight'), lane(true, 'right', 'straight', 'right')] }]),
      step('roundabout', 'slight left', R1, [R1, R2], 'Coast Road', { exit: 1, bearing_before: 180, bearing_after: 150 }, [{ location: R1 }]),
      step('exit roundabout', 'slight left', R2, seg(R2, E), 'Coast Road', { bearing_after: 90 }, [{ location: R2 }]),
      step('arrive', 'straight', E, [E, E], '')] }] }] });
  let turnLanes = 'left|through;right';
  for (const [family, mode, ui] of [['standard', 'light', 'std'], ['uk', null, 'uk'], ['gta6', 'day', 'gta'], ['pixel', 'night', 'px'], ['usa', null, 'usa'], ['germany', null, 'ger'], ['nightdrive', 'night', 'syn'], ['winter', 'day', 'snow'], ['contrast', null, 'hc'], ['france', null, 'fra'], ['atlas', null, 'paper'], ['blueprint', null, 'blue']]) {
    turnLanes = 'left|through;right';
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, serviceWorkers: 'block', locale: 'en-GB', timezoneId: 'Europe/London',
      geolocation: { latitude: A[1], longitude: A[0] }, permissions: ['geolocation'] });
    await mockNetwork(ctx, origin, new Set());
    await ctx.addInitScript(([f, m]) => { try { localStorage.setItem('vimap.family.v1', JSON.stringify(f)); if (m) localStorage.setItem('vimap.modes.v1', JSON.stringify({ [f]: m })); } catch {} }, [family, mode]);
    await ctx.route(/(routing|valhalla1)\.openstreetmap\.de/, route => route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body }));
    await ctx.route(/overpass|kumi\.systems|private\.coffee|maps\.mail\.ru/, route => route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({ elements: [{ type: 'way', id: 5, tags: { highway: 'primary', oneway: 'yes', 'turn:lanes': turnLanes }, geometry: [J, R1].map(([lon, lat]) => ({ lat, lon })) }] }) }));
    const page = await ctx.newPage();
    page.on('pageerror', e => problems.push(`${ui}: JS error: ${e.message}`));
    const start = async () => {
      await page.goto(origin + '/index.html', { waitUntil: 'load' });
      await page.waitForFunction(() => !!window.__vimap?.S.pos && !!window.viLanes, null, { timeout: 20000 });
      await page.evaluate(async end => { await window.__vimap.setDest(end, 'Test end'); window.__vimap.startNav(); }, E);
      await page.waitForFunction(() => [...window.__vimap.limTiles.values()].some(t => t.ways?.length), null, { timeout: 8000 }).catch(() => problems.push(`${ui}: roads along the route not downloaded`));
    };
    const at = (a, b, f) => page.evaluate(p => {
      window.__vimap.onPos({ coords: { latitude: p[1], longitude: p[0], accuracy: 5, speed: 13, heading: null } });
      const box = document.getElementById('navLanes'), nav = document.getElementById('nav').getBoundingClientRect(), r = box.getBoundingClientRect();
      return { lanes: box.hidden ? '' : [...box.querySelectorAll('.ln')].map(l => l.classList.contains('ok') ? '1' : '0').join(''), fits: box.hidden || (r.right <= nav.right + 1 && r.bottom <= nav.bottom + 1 && nav.right <= innerWidth),
        text: box.querySelector('.lns')?.getAttribute('aria-label'), navB: nav.bottom, toast: document.getElementById('toast').offsetTop };
    }, [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
    await start();
    let s = await at(A, J, .1);
    if (s.lanes) problems.push(`${ui}: lanes shown 480 m before the turn (too early)`);
    s = await at(A, J, .75);
    if (s.lanes !== '001' || s.text !== 'Use the right lane') problems.push(`${ui}: before the right turn the lanes read "${s.lanes}" (${s.text}), expected only the right one`);
    if (!s.fits) problems.push(`${ui}: lanes stick out of the turn card`);
    await page.waitForTimeout(600);
    s = await at(A, J, .75);
    if (s.toast < s.navB) problems.push(`${ui}: messages overlap the turn card when lanes show`);
    await page.screenshot({ path: path.join(OUT, `lanes-${ui}.png`) });
    // phone on its side: the taller panel must not reach the speed or speed limit
    await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(500);
    const hit = await page.evaluate(() => { const l = document.getElementById('limit'), was = [l.hidden, l.className, l.textContent]; l.hidden = false; l.className = ''; l.textContent = '30';
      const n = document.getElementById('nav').getBoundingClientRect(), r = ['limit', 'speed'].filter(i => { const b = document.getElementById(i).getBoundingClientRect(); return b.width && b.top < n.bottom && b.left < n.right; });
      [l.hidden, l.className, l.textContent] = was; return r; });
    if (hit.length) problems.push(`${ui}: phone on its side, the turn panel with lanes covers: ${hit.join(', ')}`);
    await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(300);
    s = await at(J, R1, .7);
    if (s.lanes !== '10') problems.push(`${ui}: before the roundabout (first exit, left) the lanes read "${s.lanes}", expected the left one`);
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(OUT, `lanes-${ui}-roundabout.png`) });
    s = await at(R2, E, .3);
    if (s.lanes) problems.push(`${ui}: lanes still showing after the roundabout`);
    if (ui === 'std') {
      turnLanes = 'through|right';   // no lane marked for going left: say nothing
      await start(); s = await at(J, R1, .7);
      if (s.lanes) problems.push(`lanes "${s.lanes}" shown at a roundabout with no lane marked for our exit`);
      s = await at(A, J, .75);
      if (!s.lanes) problems.push('lanes missing before testing the setting');
      await page.evaluate(() => { const el = document.getElementById('setLaneGuide'); el.checked = false; el.dispatchEvent(new Event('change')); });
      s = await at(A, J, .8);
      if (s.lanes) problems.push('lanes still shown with Lane guidance off in Settings');
    }
    await ctx.close();
  }
  return problems;
}

// Navigating, Google style: waiting at the lights to turn, the view leans a little toward the
// turn and zooms in; it never swings round the full way. Mocked only.
async function checkTurnCamera(browser, origin) {
  const problems = [];
  const A = [-3.4100, 53.3366], B = [-3.4000, 53.3366], C = [-3.4000, 53.3420];   // east, then left (north)
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block', locale: 'en-GB', timezoneId: 'Europe/London',
    geolocation: { latitude: A[1], longitude: A[0] }, permissions: ['geolocation'] });
  await mockNetwork(ctx, origin, new Set());
  await ctx.addInitScript(() => { try { localStorage.setItem('vimap.family.v1', '"standard"'); } catch {} });
  const step = (type, mod, loc, before, after, g) => ({ name: 'Test Road', distance: 600, duration: 50, maneuver: { type, modifier: mod, location: loc, bearing_before: before, bearing_after: after }, geometry: { type: 'LineString', coordinates: g } });
  const body = JSON.stringify({ code: 'Ok', routes: [{ duration: 100, distance: 1300, geometry: { type: 'LineString', coordinates: [A, B, C] },
    legs: [{ duration: 100, distance: 1300, steps: [step('depart', 'straight', A, 0, 90, [A, B]), step('turn', 'left', B, 90, 0, [B, C]), step('arrive', 'straight', C, 0, 0, [C, C])] }] }] });
  await ctx.route(/(routing|valhalla1)\.openstreetmap\.de/, route => route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body }));
  const page = await ctx.newPage();
  page.on('pageerror', e => problems.push(`JS error: ${e.message}`));
  await page.goto(origin + '/index.html', { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__vimap?.S.pos, null, { timeout: 20000 });
  await page.evaluate(async c => { const v = window.__vimap; await v.setDest(c, 'Test end'); v.startNav(); }, C);
  const fix = (pt, spd) => page.evaluate(([p, sp]) => window.__vimap.onPos({ coords: { latitude: p[1], longitude: p[0], accuracy: 5, speed: sp, heading: 90 } }), [pt, spd]);
  await fix([-3.4040, 53.3366], 13); await page.waitForTimeout(2500);
  const far = await page.evaluate(() => ({ b: window.__vimap.map.getBearing(), z: window.__vimap.map.getZoom() }));
  await fix([-3.4005, 53.3366], 0); await page.waitForTimeout(3500);    // stopped at the lights, 33 m before the turn
  const at = await page.evaluate(() => ({ b: window.__vimap.map.getBearing(), z: window.__vimap.map.getZoom() }));
  const norm = b => ((b % 360) + 360) % 360;
  if (Math.abs(norm(far.b) - 90) > 8) problems.push(`270 m before the turn the view should face the road (bearing ${Math.round(norm(far.b))}, expected about 90)`);
  const lean = 90 - norm(at.b);
  if (lean < 12 || lean > 35) problems.push(`waiting to turn left, the view should lean left a little (leant ${Math.round(lean)} degrees, expected 12 to 35)`);
  if (at.z < far.z + 0.2) problems.push(`view should zoom in for the turn (zoom ${far.z.toFixed(1)} -> ${at.z.toFixed(1)})`);
  await ctx.close();
  return problems;
}

// Bugs found by simulated drives (Dec 2026), kept from coming back. Mocked only.
async function checkDrives(browser, origin) {
  const problems = [];
  const A = [-3.4074, 53.3366], B = [-3.4000, 53.3366], cors = { 'access-control-allow-origin': '*' };
  const mid = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]);
  let mode = 'ok', asked = 0;
  // a straight road between each pair of points, there and back along the same line
  const answer = pts => { const legs = pts.slice(1).map((p, i) => { const g = mid(pts[i], p, 10), d = 492;
    return { duration: 60, distance: d, steps: [
      { name: 'Test Road', distance: d, duration: 60, maneuver: { type: 'depart', modifier: 'straight', location: pts[i] }, geometry: { type: 'LineString', coordinates: g } },
      { name: 'Test Road', distance: 0, duration: 0, maneuver: { type: 'arrive', modifier: 'straight', location: p }, geometry: { type: 'LineString', coordinates: [p, p] } }] }; });
    return { code: 'Ok', routes: [{ duration: 60 * legs.length, distance: 492 * legs.length, legs, geometry: { type: 'LineString', coordinates: legs.flatMap((l, i) => l.steps[0].geometry.coordinates.slice(i ? 1 : 0)) } }] }; };
  const open = async ({ gps = true, family = 'uk' } = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block', locale: 'en-GB', timezoneId: 'Europe/London',
      ...(gps ? { geolocation: { latitude: A[1], longitude: A[0] }, permissions: ['geolocation'] } : {}) });
    await mockNetwork(ctx, origin, new Set());
    await ctx.route(/(routing|valhalla1)\.openstreetmap\.de/, async route => {
      const url = route.request().url(), val = /valhalla1/.test(url);
      if (val) asked++;
      if (mode === 'none') return route.fulfill({ contentType: 'application/json', headers: cors, body: '{"code":"NoRoute"}' });
      if (mode === 'hang' && val) return;   // never answers
      if (mode === 'slow') await new Promise(r => setTimeout(r, 700));
      return route.fulfill({ contentType: 'application/json', headers: cors, body: JSON.stringify(answer(routePts(url))) }).catch(() => {});
    });
    await ctx.addInitScript(f => { try { localStorage.setItem('vimap.family.v1', JSON.stringify(f)); } catch {}
      window.__said = []; if (window.speechSynthesis) speechSynthesis.speak = u => __said.push(u.text); }, family);
    const page = await ctx.newPage();
    page.on('pageerror', e => problems.push(`JS error: ${e.message}`));
    await page.goto(origin + '/index.html', { waitUntil: 'load' });
    await page.waitForFunction(g => !!window.viPlace && !!window.__vimap?.map.getLayer('route-line') && (!g || !!window.__vimap.S.pos), gps, { timeout: 20000 });
    await page.evaluate(() => { window.wait = ms => new Promise(r => setTimeout(r, ms));
      window.fix = (ll, speed = 13, heading = null) => window.__vimap.onPos({ coords: { longitude: ll[0], latitude: ll[1], accuracy: 6, speed, heading } }); });
    return { ctx, page };
  };

  // out to a stop and back to the start along the same road: must not "arrive" before setting off, and must reach the stop first
  let { ctx, page } = await open();
  const rt = await page.evaluate(async ([A, B]) => {
    const v = window.__vimap, S = v.S; S.stops = [{ ll: [B[0], B[1] + 0.0006], name: 'Customer' }];   // the house is 66 m back from the road
    await v.setDest([A[0] + 0.0001, A[1]], 'Shop', true);
    if (!S.route) return { gone: true };
    v.startNav(); const R = S.route, seen = [];
    for (const c of R.coords.slice(0, 10)) { fix(c); seen.push(S.stops.length + ':' + S.snap?.i); }
    const before = S.stops.length; fix(R.coords[10]); const after = S.stops.length, legs = S.route?.legs.length;
    await wait(300);
    for (const c of R.coords.slice(11)) fix(c);
    return { seen, before, after, legs, ended: !S.dest };
  }, [A, B]);
  if (rt.gone) problems.push('round trip: route cleared as "arrived" before setting off');
  else {
    if (rt.seen.some((s, i) => +s.split(':')[1] > i)) problems.push(`round trip: matched the way back while still driving out (${rt.seen})`);
    if (rt.before !== 1 || rt.after !== 0) problems.push(`stop set back from the road not marked as reached at the end of its road (${rt.before} then ${rt.after} left)`);
    if (rt.legs !== 1) problems.push(`the leg just driven is still in the route after its stop (${rt.legs} legs)`);
    if (!rt.ended) problems.push('round trip: never arrived back');
  }
  // ending the route while an answer is on its way must not bring it back
  mode = 'slow';
  const ghost = await page.evaluate(async B => { const v = window.__vimap; v.setDest(B, 'X'); await wait(250); v.clearRoute(); await wait(1500); return !!v.S.route; }, B);
  if (ghost) problems.push('route came back after being cleared while loading');
  // no route: don't ask the server again on every GPS fix
  mode = 'none'; await page.evaluate(B => window.__vimap.setDest(B, 'X'), B); asked = 0;
  await page.evaluate(async A => { for (let i = 0; i < 8; i++) { fix(A, 0); await wait(150); } }, A);
  if (asked) problems.push(`${asked} more route requests in a second after "No route found"`);
  await page.evaluate(() => window.__vimap.clearRoute());
  // Valhalla hangs: OSRM is asked instead
  mode = 'hang';
  if (!await page.evaluate(async B => { const v = window.__vimap; await v.setDest(B, 'X'); return !!v.S.route; }, B)) problems.push('no route when Valhalla hangs (should fall back to OSRM)');
  mode = 'ok';
  // UK Roads: the roundabout arrow must show on a white minor-road panel
  const ink = await page.evaluate(() => { const v = window.__vimap, st = v.S.route?.steps[1]; if (!st) return 'no route'; const old = st.maneuver; st.maneuver = { ...old, type: 'roundabout', exit: 2 }; fix(v.S.pos, 5);
    const c = document.querySelector('#nav.sign-l #navArrow svg circle'); return c && getComputedStyle(c).stroke; });
  if (ink !== 'rgb(0, 0, 0)') problems.push(`roundabout arrow not black on a white UK sign panel (${ink})`);
  await page.evaluate(() => window.__vimap.clearRoute());
  // parked: nothing is redrawn, and the hidden mini map never is
  const drawn = await page.evaluate(async A => { const v = window.__vimap; fix(A, 0); await wait(2500); let big = 0, small = 0; v.map.on('render', () => big++); v.mini.on('render', () => small++);
    await wait(1500); return { big, small }; }, A);
  if (drawn.big > 10 || drawn.small) problems.push(`parked, the map was redrawn ${drawn.big} times and the hidden mini map ${drawn.small} times in 1.5 s`);
  // the minute check for Auto must not rebuild the map while tiles are loading
  const rebuilt = await page.evaluate(async () => { const m = window.__vimap.map; let n = 0; const o = m.setStyle.bind(m); m.setStyle = (...a) => { n++; return o(...a); };
    const l = m.isStyleLoaded; m.isStyleLoaded = () => false; matchMedia('(prefers-color-scheme: dark)').dispatchEvent(new Event('change')); document.querySelector('#styleBtn').click(); document.querySelector('#pkBack').click(); m.isStyleLoaded = l; return n; });
  if (rebuilt) problems.push(`map style rebuilt ${rebuilt} times with no change of style`);
  // no speed from the phone: don't leave the last one up
  const mph = await page.evaluate(A => { fix(A, 15); fix(A, null); return document.getElementById('speedVal').textContent; }, A);
  if (mph !== '0') problems.push(`speed stuck at ${mph} when the phone stops sending one`);
  // speed cameras: warn once on the way, again when passing it later, and with the map layer switched off
  const cam = await page.evaluate(async () => {
    const v = window.__vimap, list = (await (await fetch('cams-gb.json')).json()).p;
    const c = list.find(x => x[0] > -4 && list.filter(y => Math.abs(y[1] - x[1]) < 0.02 && v.haversine(x, y) < 2500).length === 1);
    v.S.navActive = true; window.viDetails.cams = false; const now = Date.now, n = () => __said.filter(t => /camera/i.test(t)).length;
    const pass = async () => { fix([c[0] - 0.006, c[1]], 15, 90); await wait(1800); fix([c[0] - 0.004, c[1]], 15, 90); await wait(1200); fix([c[0] + 0.02, c[1]], 15, 90); await wait(1100); return n(); };
    const one = await pass(); Date.now = () => now() + 10 * 60000; const two = await pass(); Date.now = now; v.S.navActive = false; return [one, two];
  });
  if (cam.join() !== '1,2') problems.push(`camera warnings spoken: ${cam[0]} on the first pass, ${cam[1] - cam[0]} ten minutes later (expected 1 and 1, with Speed Cameras hidden on the map)`);
  await ctx.close();

  // destination picked before GPS locks on: the preview with START must open once it does
  ({ ctx, page } = await open({ gps: false }));
  const late = await page.evaluate(async ([A, B]) => { const v = window.__vimap; await v.setDest(B, 'X'); fix(A, 0); await wait(1500); const r = document.getElementById('tripStart').getBoundingClientRect(); return r.width > 0; }, [A, B]);
  if (!late) problems.push('no START button when the destination was picked before GPS locked on');
  // phone on its side while driving: panel and buttons stay on the screen and apart
  await page.evaluate(() => window.__vimap.startNav()); await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(900);
  const off = await page.evaluate(() => { const box = q => [...document.querySelectorAll(q)].map(e => e.getBoundingClientRect()).filter(r => r.width), nav = box('#nav')[0];
    const b = box('#fabs button, #fabsTop button, #endTrip'); return { out: b.filter(r => r.bottom > innerHeight || r.right > innerWidth || r.top < 0).length, over: b.filter(r => r.left < nav.right && r.top < nav.bottom).length }; });
  if (off.out || off.over) problems.push(`phone on its side: ${off.out} buttons off the screen, ${off.over} under the turn panel`);
  await page.screenshot({ path: path.join(OUT, 'landscape-uk.png') });
  await ctx.close();
  return problems;
}

// Every font folder needs all 256 glyph ranges, or MapLibre drops whole tiles.
// Possible mobile cameras (GoSafe sites): off by default, warns when turned on and driving towards a site
async function checkMobileCams(browser, origin) {
  const problems = [];
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block', locale: 'en-GB', timezoneId: 'Europe/London' });
  await mockNetwork(ctx, origin, new Set());
  await ctx.addInitScript(() => { try { localStorage.setItem('vimap.family.v1', '"standard"'); localStorage.setItem('vimap.view.v1', JSON.stringify({ c: [-3.40, 53.337], z: 15 })); } catch {} });
  const page = await ctx.newPage();
  page.on('pageerror', e => problems.push(`JS error: ${e.message}`));
  await page.goto(origin + '/index.html', { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__vimap && !!document.getElementById('setMobCams'), null, { timeout: 20000 });
  const site = [-3.3958, 53.33755];   // GoSafe site: A548 Prestatyn Road, Prestatyn
  const drive = () => page.evaluate(s => window.__vimap.onPos({ coords: { latitude: s[1], longitude: s[0] - 0.005, accuracy: 5, speed: 13, heading: 90 } }), site);
  const banner = () => page.evaluate(() => { const b = document.getElementById('camAlert'); return b.hidden ? '' : b.textContent; });
  const off = await page.evaluate(() => ({ box: document.getElementById('setMobCams').checked, mob: window.__mobCams() }));
  if (off.box || off.mob) problems.push('mobile camera warnings should be off by default');
  const cams = JSON.parse(await readFile(path.join(ROOT, 'mobile-cams.json'), 'utf8')), areas = Object.keys(cams.areas || {});
  if (!(cams.areas?.Wales?.n > 100)) problems.push('mobile-cams.json has no Wales sites');
  const bad = cams.p.filter(p => !(p.length === 6 && p[0] > -11 && p[0] < 2 && p[1] > 49 && p[1] < 61 && /^\d*$/.test(p[2]) && cams.areas[p[5]]));
  if (bad.length) problems.push(`${bad.length} bad rows in mobile-cams.json, e.g. ${JSON.stringify(bad[0])}`);
  await page.evaluate(() => { const f = document.getElementById('setCamAlerts'); if (f.checked) f.click(); });   // fixed camera alerts off, so only the mobile one can show
  await drive(); await page.waitForTimeout(1500);
  if (/mobile/i.test(await banner())) problems.push('mobile camera warning shown while the setting is off');
  await page.evaluate(() => document.getElementById('setMobCams').click());
  await page.waitForFunction(() => (window.__mobCams() || []).length > 100, null, { timeout: 10000 }).catch(() => problems.push('mobile-cams.json did not load'));
  const label = await page.evaluate(() => document.getElementById('mobAreas').textContent);
  if (!areas.every(a => label.includes(a))) problems.push(`Settings should name every covered area (${areas.join(', ')}), it says "${label}"`);
  await drive(); await page.waitForTimeout(1500);
  const txt = await banner();
  if (!/Possible mobile camera/.test(txt)) problems.push(`no "Possible mobile camera" warning driving towards a GoSafe site (banner: "${txt}")`);
  if (!/30 limit/.test(txt)) problems.push(`warning should give the site's 30 limit (banner: "${txt}")`);
  if (!/Prestatyn Road/.test(txt)) problems.push(`warning should name the site (banner: "${txt}")`);
  const onMap = await page.evaluate(() => { const m = window.__vimap.map; return { vis: m.getLayer('x-mobcams') && m.getLayoutProperty('x-mobcams', 'visibility') !== 'none', n: m.getSource('x-mobcams')?._data?.features?.length || 0, img: m.hasImage('poi-mobile_camera-') }; });
  if (!onMap.vis || onMap.n < 100) problems.push(`mobile camera sites should be drawn on the map when the setting is on (${JSON.stringify(onMap)})`);
  if (!onMap.img) problems.push('mobile camera map icon missing');
  await page.screenshot({ path: path.join(OUT, 'mobile-camera-warning.png') });
  await ctx.close();
  return problems;
}

// Live traffic is optional: with no TomTom key nothing is asked for and Map Details doesn't offer it.
// With one, slow roads are drawn over the route in every style, it can be switched off, and a refused
// key or a spent monthly allowance stops the requests and says why. Mocked only.
async function checkTraffic(browser, origin) {
  const problems = [];
  // geojson-vt and vt-pbf come with maplibre-gl
  const require = createRequire(import.meta.url), gvt = require('geojson-vt'), vtpbf = require('vt-pbf');
  const road = (lat, tags) => ({ type: 'Feature', properties: { left_hand_traffic: true, ...tags }, geometry: { type: 'LineString', coordinates: [[-3.45, lat], [-3.36, lat]] } });
  const index = (gvt.default || gvt)({ type: 'FeatureCollection', features: [road(53.3366, { relative_speed: 0.2, part_of_two_way_road: true }), road(53.3376, { relative_speed: 0.95 }), road(53.3356, { road_closure: true })] }, { maxZoom: 14, indexMaxZoom: 0, extent: 4096 });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block', locale: 'en-GB', timezoneId: 'Europe/London' });
  await mockNetwork(ctx, origin, new Set());
  await ctx.addInitScript(() => { try { if (!localStorage.getItem('vimap.view.v1')) { localStorage.setItem('vimap.family.v1', '"standard"'); localStorage.setItem('vimap.view.v1', JSON.stringify({ c: [-3.4074, 53.3366], z: 14 })); } } catch {} });
  const asked = []; let status = 200, refuseTags = true;
  await ctx.route(/api\.tomtom\.com\/maps\/orbis\/traffic\/flow/, route => {
    const u = new URL(route.request().url()); asked.push(u);
    const head = { 'access-control-allow-origin': '*' };
    if (status !== 200) return route.fulfill({ status, headers: head, body: '{}' });
    if (refuseTags && u.searchParams.has('attributes')) return route.fulfill({ status: 400, headers: head, body: '{}' });
    const [z, x, y] = u.pathname.split('/').slice(-3).map(Number), t = index.getTile(z, x, y);
    return route.fulfill({ contentType: 'application/vnd.mapbox-vector-tile', headers: head, body: t ? Buffer.from(vtpbf.fromGeojsonVt({ 'Traffic flow': t }, { version: 2 })) : Buffer.alloc(0) });
  });
  const page = await ctx.newPage();
  page.on('pageerror', e => problems.push(`JS error: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) problems.push(`console error: ${m.text().split('\n')[0]}`); });
  const ready = () => page.waitForFunction(() => !!window.viPlace && !!window.__vimap?.map?.getLayer('x-cams'), null, { timeout: 20000 });
  const setKey = async k => { await page.evaluate(() => window.viSettings()); await page.waitForTimeout(400); await page.fill('#setTKey', k); await page.press('#setTKey', 'Tab'); await page.click('#setClose'); await page.waitForTimeout(400); };
  const drawn = () => page.evaluate(() => { const m = window.__vimap.map, n = l => m.getLayer(l) ? m.queryRenderedFeatures({ layers: [l] }).length : -1; return { slow: n('x-traffic-slow'), clear: n('x-traffic-clear'), shut: n('x-traffic-shut') }; });
  // open Map Details, do something there, close it (with time for the sheet to slide)
  const inDetails = async fn => { await page.click('#detailsBtn'); await page.waitForTimeout(400); const v = await page.evaluate(fn); await page.click('#detClose'); await page.waitForTimeout(400); return v; };
  const tileShown = () => inDetails(() => document.querySelector('[data-k="traffic"]').offsetWidth > 0);
  const flip = () => inDetails(() => document.querySelector('[data-k="traffic"]').click());
  await page.goto(origin + '/index.html', { waitUntil: 'load' }); await ready(); await page.waitForTimeout(500);
  if (asked.length || await page.evaluate(() => !!window.__vimap.map.getSource('x-traffic'))) problems.push('traffic loaded without a key');
  if (await tileShown()) problems.push('Live Traffic offered in Map Details without a key');
  await setKey('test-key'); await page.waitForTimeout(1200);
  if (!asked.length || asked.some(u => u.searchParams.get('key') !== 'test-key' || u.searchParams.get('apiVersion') !== '2')) problems.push('traffic tiles not asked for properly with a key set');
  let d = await drawn();
  if (d.slow < 1 || d.clear < 1 || d.shut < 1) problems.push(`traffic not drawn (${JSON.stringify(d)})`);
  if (!await tileShown()) problems.push('Live Traffic missing from Map Details with a key set');
  if (await page.evaluate(() => window.viTraffic.usage()) !== asked.length) problems.push('monthly traffic count does not match the requests made');
  for (const [fam, mode] of [['uk', null], ['gta6', 'night'], ['pixel', 'day'], ['usa', null], ['germany', null], ['nightdrive', 'night'], ['winter', 'night'], ['contrast', null], ['france', null], ['atlas', null], ['blueprint', null]]) {
    await page.evaluate(([f, m]) => { localStorage.setItem('vimap.family.v1', JSON.stringify(f)); if (m) localStorage.setItem('vimap.modes.v1', JSON.stringify({ [f]: m })); }, [fam, mode]);
    await page.reload({ waitUntil: 'load' }); await ready(); await page.waitForTimeout(1000);
    d = await drawn(); if (d.slow < 1 || d.shut < 1) problems.push(`${fam}: traffic not drawn (${JSON.stringify(d)})`);
  }
  const noCol = await page.evaluate(() => [...new Set(window.VI_THEMES.map(t => t.ui))].filter(ui => !window.viTraffic.COL[ui]));
  if (noCol.length) problems.push(`map styles with no traffic colours of their own (COL in traffic.js): ${noCol.join(', ')}`);
  // changing the map style without a reload keeps the traffic
  for (const b of ['styleBtn', 'pkNext', 'pkGo']) { await page.click('#' + b); await page.waitForTimeout(600); }
  await page.waitForTimeout(1500); d = await drawn();
  if (d.slow < 1) problems.push(`traffic lost when the map style changed (${JSON.stringify(d)})`);
  const order = await page.evaluate(() => { const l = window.__vimap.map.getStyle().layers.map(x => x.id); return l.indexOf('x-traffic-clear') < l.indexOf('route-line') && l.indexOf('route-line') < l.indexOf('x-traffic-slow') && l.indexOf('x-traffic-slow') < l.indexOf('turn-case'); });
  if (!order) problems.push('slow traffic should be drawn over the route and under the turn arrows');
  await page.evaluate(() => { const v = window.__vimap; v.S.navActive = true; window.viNavChange(); }); await page.waitForTimeout(300); d = await drawn();
  if (d.clear > 0 || d.slow < 1) problems.push(`while driving only slow roads should be coloured (${JSON.stringify(d)})`);
  await page.evaluate(() => { const v = window.__vimap; v.S.navActive = false; window.viNavChange(); });
  await flip();
  if (await page.evaluate(() => !!window.__vimap.map.getSource('x-traffic'))) problems.push('switching Live Traffic off left it on the map');
  await flip();
  // refused key: says so and stops asking
  status = 403; await setKey('bad-key'); await page.waitForTimeout(1000);
  if (!/did not accept/.test(await page.textContent('#trafficKey'))) problems.push('no message when TomTom refuses the key');
  let n = asked.length; await page.evaluate(() => window.__vimap.map.jumpTo({ center: [-3.2, 53.3] })); await page.waitForTimeout(800);
  if (asked.length !== n) problems.push('kept asking TomTom after the key was refused');
  // allowance spent: stops before the free limit
  status = 200; await page.evaluate(() => localStorage.setItem('vimap.ttflow.v1', JSON.stringify({ m: new Date().toISOString().slice(0, 7), n: window.viTraffic.CAP })));
  n = asked.length; await setKey('test-key-2'); await page.waitForTimeout(800);
  if (asked.length !== n || !/allowance/.test(await page.textContent('#trafficKey'))) problems.push('did not stop at the monthly traffic limit');
  await ctx.close();
  return problems;
}

async function checkFonts() {
  const problems = [];
  const dir = path.join(ROOT, 'fonts');
  for (const d of await readdir(dir, { withFileTypes: true })) {
    if (!d.isDirectory()) continue;
    const missing = [];
    for (let i = 0; i < 256; i++) {
      const f = `${i * 256}-${i * 256 + 255}.pbf`;
      if (!existsSync(path.join(dir, d.name, f))) missing.push(f);
    }
    if (missing.length) problems.push(`fonts/${d.name}: missing ${missing.length} glyph ranges (first: ${missing[0]})`);
  }
  // a theme whose font has no glyph folder would draw a map with no labels at all
  const src = await readFile(path.join(ROOT, 'mapstyle.js'), 'utf8');
  for (const f of new Set([...src.matchAll(/\b(?:font(?:Bold)?|waterFont): '([^']+)'/g)].map(m => m[1])))
    if (!existsSync(path.join(dir, f))) problems.push(`map font "${f}" has no folder in fonts/`);
  return problems;
}

const srv = await serve();
const origin = `http://127.0.0.1:${srv.address().port}`;
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
let failed = 0;
const fontProblems = await checkFonts();
console.log(fontProblems.length ? `FAIL  fonts\n      ${fontProblems.join('\n      ')}` : 'ok    fonts (all glyph ranges present)');
failed += fontProblems.length ? 1 : 0;
if (!LIVE) {
  let hp; try { hp = await checkHours(browser, origin); } catch (e) { hp = [`test crashed: ${e.message.split('\n')[0]}`]; }
  console.log(hp.length ? `FAIL  place hours\n      ${hp.join('\n      ')}` : 'ok    place hours (Overpass fallback, servers down)');
  failed += hp.length ? 1 : 0;
  let sv; try { sv = await checkSavedPlaces(browser, origin); } catch (e) { sv = [`test crashed: ${e.message.split('\n')[0]}`]; }
  console.log(sv.length ? `FAIL  saved places\n      ${sv.join('\n      ')}` : 'ok    saved places (blip linked to a business, saved copy kept when it is renamed or deleted)');
  failed += sv.length ? 1 : 0;
  let st; try { st = await checkStops(browser, origin); } catch (e) { st = [`test crashed: ${e.message.split('\n')[0]}`]; }
  console.log(st.length ? `FAIL  stops\n      ${st.join('\n      ')}` : 'ok    stops (kept when changing destination, right-click adds a stop)');
  failed += st.length ? 1 : 0;
  let s2; try { s2 = await checkStopsPlus(browser, origin); } catch (e) { s2 = [`test crashed: ${e.message.split('\n')[0]}`]; }
  console.log(s2.length ? `FAIL  stops: choices, order, closures\n      ${s2.join('\n      ')}` : 'ok    stops: choices, order, closures (route choices with stops, reorder, best order, TomTom closures avoided)');
  failed += s2.length ? 1 : 0;
  let tf; try { tf = await checkTraffic(browser, origin); } catch (e) { tf = [`test crashed: ${e.message.split('\n')[0]}`]; }
  console.log(tf.length ? `FAIL  live traffic\n      ${tf.join('\n      ')}` : 'ok    live traffic (nothing without a key, drawn in every style, stops on a refused key or the monthly limit)');
  failed += tf.length ? 1 : 0;
  let mr; try { mr = await checkMainRoads(browser, origin); } catch (e) { mr = [`test crashed: ${e.message.split('\n')[0]}`]; }
  console.log(mr.length ? `FAIL  main roads\n      ${mr.join('\n      ')}` : 'ok    main roads (default route sticks to A/B roads)');
  failed += mr.length ? 1 : 0;
  let cr; try { cr = await checkCarRouter(browser, origin); } catch (e) { cr = [`test crashed: ${e.message.split('\n')[0]}`]; }
  console.log(cr.length ? `FAIL  car router\n      ${cr.join('\n      ')}` : 'ok    car router (Valhalla routes, roundabouts joined, avoid settings sent, OSRM when Valhalla is down)');
  failed += cr.length ? 1 : 0;
  let tc; try { tc = await checkTurnCamera(browser, origin); } catch (e) { tc = [`test crashed: ${e.message.split('\n')[0]}`]; }
  console.log(tc.length ? `FAIL  turn camera\n      ${tc.join('\n      ')}` : 'ok    turn camera (leans toward the turn and zooms in at the lights)');
  failed += tc.length ? 1 : 0;
  let hd; try { hd = await checkHeading(browser, origin); } catch (e) { hd = [`test crashed: ${e.message.split('\n')[0]}`]; }
  console.log(hd.length ? `FAIL  heading at stops\n      ${hd.join('\n      ')}` : 'ok    heading (kept at stops, walking uses compass, smooth turns)');
  failed += hd.length ? 1 : 0;
  let sp; try { sp = await checkSpeedLimit(browser, origin); } catch (e) { sp = [`test crashed: ${e.message.split('\n')[0]}`]; }
  console.log(sp.length ? `FAIL  speed limit\n      ${sp.join('\n      ')}` : 'ok    speed limit (tile cache, 20 to 60 mph near Rhuddlan, speeding colours, servers down)');
  failed += sp.length ? 1 : 0;
  let mc; try { mc = await checkMobileCams(browser, origin); } catch (e) { mc = [`test crashed: ${e.message.split('\n')[0]}`]; }
  console.log(mc.length ? `FAIL  mobile cameras\n      ${mc.join('\n      ')}` : 'ok    mobile cameras (off by default, warns near a GoSafe site when on)');
  failed += mc.length ? 1 : 0;
  let tr; try { tr = await checkTrail(browser, origin); } catch (e) { tr = [`test crashed: ${e.message.split('\n')[0]}`]; }
  console.log(tr.length ? `FAIL  route trail\n      ${tr.join('\n      ')}` : 'ok    route trail (line starts at the arrow, faded trail kept through reroutes)');
  failed += tr.length ? 1 : 0;
  let of; try { of = await checkOffline(browser, origin); } catch (e) { of = [`test crashed: ${e.message.split('\n')[0]}`]; }
  console.log(of.length ? `FAIL  no signal\n      ${of.join('\n      ')}` : 'ok    no signal (route downloaded on START, banner, reroute waits for signal)');
  failed += of.length ? 1 : 0;
  let dv; try { dv = await checkDrives(browser, origin); } catch (e) { dv = [`test crashed: ${e.message.split('\n')[0]}`]; }
  console.log(dv.length ? `FAIL  drives\n      ${dv.join('\n      ')}` : 'ok    drives (round trips, late GPS, cleared routes, parked redraws, repeat camera warnings, phone on its side)');
  failed += dv.length ? 1 : 0;
  let qn; try { qn = await checkQuietNav(browser, origin); } catch (e) { qn = [`test crashed: ${e.message.split('\n')[0]}`]; }
  console.log(qn.length ? `FAIL  quiet map\n      ${qn.join('\n      ')}` : 'ok    quiet map (no bus stops with transport off, driving shows fuel/car parks/landmarks)');
  failed += qn.length ? 1 : 0;
  let gd; try { gd = await checkGuides(browser, origin); } catch (e) { gd = [`test crashed: ${e.message.split('\n')[0]}`]; }
  console.log(gd.length ? `FAIL  turn arrows + road bubbles\n      ${gd.join('\n      ')}` : 'ok    turn arrows + road bubbles (arrow on the road, next roads named, traffic lights shown)');
  failed += gd.length ? 1 : 0;
  let ln; try { ln = await checkLanes(browser, origin); } catch (e) { ln = [`test crashed: ${e.message.split('\n')[0]}`]; }
  console.log(ln.length ? `FAIL  lane guidance\n      ${ln.join('\n      ')}` : 'ok    lane guidance (right lane at junctions and roundabouts, quiet when unsure or switched off)');
  failed += ln.length ? 1 : 0;
}
for (const dev of DEVICES) for (const style of STYLES) {
  let r;
  try { r = await runCase(browser, origin, dev, style); }
  catch (e) { r = { name: `${dev.name}/${style.name}`, problems: [`test crashed: ${e.message.split('\n')[0]}`] }; }
  if (r.problems.length) { failed++; console.log(`FAIL  ${r.name}\n      ${r.problems.join('\n      ')}`); }
  else console.log(`ok    ${r.name}`);
}
await browser.close();
srv.close();
console.log(failed ? `\n${failed} check(s) failed. Screenshots in tests/out/` : `\nAll good. Screenshots in tests/out/`);
process.exit(failed ? 1 : 0);
