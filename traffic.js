// Wrapt: live traffic layer (optional). Uses the TomTom key from Settings; without one nothing here runs.
// Tiles are TomTom Orbis "vector flow tiles" (v2): one line per direction of travel with relative_speed
// (0 = stopped, 1 = free flowing), drawn in each style's own colours. places.js calls viTraffic.set().
(() => {
'use strict';
const V = window.__vimap; if (!V) return;
const map = V.map;
const URL_T = 'https://api.tomtom.com/maps/orbis/traffic/flow/vector/tile/';
const ATTRS = 'tags(relative_speed,road_closure,left_hand_traffic,part_of_two_way_road)';
const FRESH = 3 * 60e3, STALE = 10 * 60e3;   // ask again after 3 minutes; older than 10 is worse than nothing
// The free tier is 200,000 traffic tiles a month per key. Each device keeps its own count, so stop at
// 90,000: a phone and a PC sharing one key still fit.
const CAP = 90000, LS_USE = 'vimap.ttflow.v1';
const SRC = 'x-traffic', LAYERS = ['x-traffic-clear', 'x-traffic-case', 'x-traffic-slow', 'x-traffic-shut-case', 'x-traffic-shut'];

const COL = {
  std: { clear: '#1ea362', slow: '#f9ab00', heavy: '#e8372c', queue: '#8c1713', edge: '#ffffff' },
  uk: { clear: '#00703c', slow: '#ffb000', heavy: '#d4202a', queue: '#7a0f16', edge: '#ffffff' },
  gta: { clear: '#5fd693', slow: '#ffc94d', heavy: '#ff3b3b', queue: '#9c1030', edge: '#14141c' },
  px: { clear: '#3ccf5a', slow: '#ff9a2e', heavy: '#e8303a', queue: '#8a1538', edge: '#0c0e24' },
  // USA and Germany have yellow, orange and red roads of their own, so traffic gets a dark edge there
  usa: { clear: '#00845a', slow: '#ffc400', heavy: '#e02020', queue: '#7a0c18', edge: '#16181c' },
  ger: { clear: '#00843d', slow: '#ff9500', heavy: '#e0001b', queue: '#7a0014', edge: '#14171a' },
  syn: { clear: '#3dffa0', slow: '#fff14a', heavy: '#ff3b4e', queue: '#a01030', edge: '#120726' },
  snow: { clear: '#1f9d63', slow: '#ffb000', heavy: '#e8372c', queue: '#7a1020', edge: '#16324f' },
  hc: { clear: '#22e06a', slow: '#ff9d00', heavy: '#ff3030', queue: '#ff4fd8', edge: '#000000' },   // no dark red: it would vanish on black
  fra: { clear: '#00843d', slow: '#ff9500', heavy: '#e0001b', queue: '#6a0012', edge: '#1c1b19' },
  paper: { clear: '#2f7d4f', slow: '#e59a1c', heavy: '#c4281c', queue: '#5e0f14', edge: '#33241a' },
  blue: { clear: '#5fe3a1', slow: '#ffb01f', heavy: '#ff5a4d', queue: '#a80f2e', edge: '#08234a' }
};
const DARK_EDGE = { std: '#14171c', snow: '#14213a' };
const cols = () => { const t = V.T(), c = COL[t.ui] || COL.std; return t.mode === 'dark' && DARK_EDGE[t.ui] ? { ...c, edge: DARK_EDGE[t.ui] } : c; };

let on = false, want = false, key = '', gen = 0;
let state = 'ok', pausedTill = 0, noAttrs = false;   // state: ok | key | busy | cap
const cache = new Map();   // z/x/y -> { t, data }

function usage(add = 0) {
  const m = new Date().toISOString().slice(0, 7); let u = {};
  try { u = JSON.parse(localStorage.getItem(LS_USE)) || {}; } catch {}
  const n = (u.m === m ? u.n : 0) + add;
  if (add) try { localStorage.setItem(LS_USE, JSON.stringify({ m, n })); } catch {}
  return n;
}
function setState(s, pause = 0) { state = s; pausedTill = Date.now() + pause; paintKey(); }

async function ask(id, signal) {
  const ctl = new AbortController(), stop = () => ctl.abort(), tm = setTimeout(stop, 8000);
  signal.addEventListener('abort', stop);
  try {
    for (;;) {
      const plain = noAttrs; usage(1);
      const r = await fetch(`${URL_T}${id}?apiVersion=2&key=${encodeURIComponent(key)}${plain ? '' : '&attributes=' + encodeURIComponent(ATTRS)}`, { signal: ctl.signal });
      if (r.status === 400 && !plain) { noAttrs = true; continue; }   // default tags still give speeds, just not which side of the road
      return r.ok ? { data: await r.arrayBuffer() } : { status: r.status };
    }
  } finally { clearTimeout(tm); signal.removeEventListener('abort', stop); }
}
// MapLibre asks for tiles through this, so every request is counted, capped and refreshed in place.
// It never fails a tile: with no signal or a refused key the roads simply have no traffic on them.
maplibregl.addProtocol('wtraffic', async ({ url }, abort) => {
  const id = url.replace('wtraffic://', '').split('?')[0], mine = gen;
  let hit = cache.get(id);
  const age = () => hit ? Date.now() - hit.t : Infinity;
  const give = wait => ({ data: age() < STALE ? hit.data.slice(0) : new ArrayBuffer(0), expires: new Date(Date.now() + wait).toISOString() });
  if (age() < FRESH) return give(FRESH - age());
  if (document.hidden && hit) return give(30e3);
  if (V.net?.off || Date.now() < pausedTill) return give(60e3);
  if (usage() >= CAP) { if (state !== 'cap') setState('cap'); return give(60 * 60e3); }
  try {
    const r = await ask(id, abort.signal);
    if (mine !== gen) return give(60e3);
    if (r.data) {
      hit = { t: Date.now(), data: r.data }; cache.delete(id); cache.set(id, hit);
      if (cache.size > 120) cache.delete(cache.keys().next().value);
      if (state !== 'ok') setState('ok');
      return give(FRESH);
    }
    if (r.status === 401 || r.status === 403) setState('key', 30 * 60e3);
    else if (r.status === 429) setState('busy', 10 * 60e3);
  } catch (e) { if (abort.signal.aborted) throw e; }
  return give(60e3);
});

// ---------- drawing ----------
const byZoom = (...s) => ['interpolate', ['exponential', 1.5], ['zoom'], ...s];
function addLayers() {
  const c = cols(), px = V.T().ui === 'px';
  map.addSource(SRC, { type: 'vector', tiles: [`wtraffic://{z}/{x}/{y}?${gen}`], minzoom: 7, maxzoom: 14, attribution: '<a href="https://www.tomtom.com" target="_blank" rel="noopener">© TomTom</a>' });
  // two-way roads come as one line per direction: put each on its own side (left in the UK)
  const side = ['case', ['!', ['has', 'part_of_two_way_road']], 0, ['has', 'left_hand_traffic'], -1, 1];
  const off = byZoom(11, ['*', side, 1], 14, ['*', side, 2.4], 16, ['*', side, 4], 19, ['*', side, 13]);
  const width = k => byZoom(7, 1.2 * k, 12, 2 * k, 14, 2.6 * k, 16, 4 * k, 19, 11 * k);
  const v = ['to-number', ['get', 'relative_speed'], 1];
  const open = ['all', ['!', ['has', 'road_closure']], ['has', 'relative_speed']];
  const add = (id, filter, paint, before) => map.addLayer({ id, type: 'line', source: SRC, 'source-layer': 'Traffic flow', minzoom: 7, filter,
    layout: { 'line-cap': px || id.includes('shut') ? 'butt' : 'round', 'line-join': px ? 'miter' : 'round' }, paint: { 'line-offset': off, ...paint } }, map.getLayer(before) ? before : undefined);
  const slow = [...open, ['<', v, 0.75]], shut = ['has', 'road_closure'];
  // clear roads sit under the route; slow traffic sits on top of it, so queues show on your own route too
  add('x-traffic-clear', [...open, ['>=', v, 0.75]], { 'line-color': c.clear, 'line-width': width(0.8), 'line-opacity': 0.75 }, 'route-alts-case');
  add('x-traffic-case', slow, { 'line-color': c.edge, 'line-width': width(1.6) }, 'turn-case');
  add('x-traffic-slow', slow, { 'line-color': ['step', v, c.queue, 0.25, c.heavy, 0.5, c.slow], 'line-width': width(1) }, 'turn-case');
  add('x-traffic-shut-case', shut, { 'line-color': '#ffffff', 'line-width': width(1.2) }, 'turn-case');
  add('x-traffic-shut', shut, { 'line-color': '#e0262b', 'line-width': width(1.2), 'line-dasharray': [1.2, 1] }, 'turn-case');
}
function drop() {
  for (const l of LAYERS) if (map.getLayer(l)) map.removeLayer(l);
  if (map.getSource(SRC)) map.removeSource(SRC);
}
// called whenever Map Details, the key, the map style or navigation changes
function set(show, k) {
  want = show;
  if (k !== key) { key = k; gen++; cache.clear(); state = 'ok'; pausedTill = 0; noAttrs = false; try { drop(); } catch {} }
  on = !!(want && key); paintKey();
  try {
    if (!on) { if (map.getSource(SRC)) drop(); return; }
    if (!map.getLayer('turn-head')) return;   // app.js is still adding the route layers these sit between
    if (!map.getSource(SRC)) addLayers();
    // while driving, only what slows you down is coloured
    map.setLayoutProperty('x-traffic-clear', 'visibility', V.S.navActive ? 'none' : 'visible');
  } catch { /* style still loading */ }
}

map.on('styledata', () => { if (on && !map.getSource(SRC)) set(want, key); });

// colour key in Map Details, also where problems are explained
const NOTE = {
  key: 'TomTom did not accept the key. Check it in Settings.',
  busy: 'TomTom is limiting requests just now. Traffic will try again in a few minutes.',
  cap: 'This month\'s free traffic allowance is used up. Traffic comes back next month.'
};
function paintKey() {
  const el = document.getElementById('trafficKey'); if (!el) return;
  el.hidden = !on; if (!on) return;
  const c = cols();
  el.innerHTML = state !== 'ok' ? `<p>${NOTE[state]}</p>`
    : [['clear', 'Clear'], ['slow', 'Slow'], ['heavy', 'Heavy'], ['queue', 'Queues']].map(([k, l]) => `<span><i style="background:${c[k]}"></i>${l}</span>`).join('') + '<span><i class="shut"></i>Closed</span>';
}
window.viTraffic = { set, usage, CAP, COL, state: () => state };
})();
