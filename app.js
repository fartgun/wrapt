(() => {
'use strict';

// ---------- config ----------
const ROUTERS = {
  car: 'https://routing.openstreetmap.de/routed-car/route/v1/driving/',
  bike: 'https://routing.openstreetmap.de/routed-bike/route/v1/driving/',
  foot: 'https://routing.openstreetmap.de/routed-foot/route/v1/driving/'
};
// Driving uses FOSSGIS Valhalla: it finds the main-road alternatives OSRM never offers and
// its map data is rebuilt daily. It answers in OSRM's format, so the rest of the app is the same.
// If it fails we fall back to OSRM for that request.
const VALHALLA = 'https://valhalla1.openstreetmap.de/route';
const MODES = [['car', 'Drive'], ['bike', 'Cycle'], ['foot', 'Walk']];
const MODE_ICON = {
  car: 'M5 11l1.6-4.8A2 2 0 018.5 5h7a2 2 0 011.9 1.2L19 11a2 2 0 012 2v5h-2v2.5h-3.2V18H8.2v2.5H5V18H3v-5a2 2 0 012-2zm2.2 0h9.6l-1.2-3.8H8.4zM6.8 12.8a1.6 1.6 0 100 3.2 1.6 1.6 0 000-3.2zm10.4 0a1.6 1.6 0 100 3.2 1.6 1.6 0 000-3.2z',
  bike: 'M5 12.5a4.5 4.5 0 110 9 4.5 4.5 0 010-9zm14 0a4.5 4.5 0 110 9 4.5 4.5 0 010-9zM5 14.7a2.3 2.3 0 100 4.6 2.3 2.3 0 000-4.6zm14 0a2.3 2.3 0 100 4.6 2.3 2.3 0 000-4.6zM15 2.5a2 2 0 110 4 2 2 0 010-4zM8.6 10.4l4.2-3.1 2.5 3.4H19v2.2h-4.8l-1.6-2.1-2.2 1.7 2.8 2.6V20H11v-4.1l-3-2.8a1.7 1.7 0 01.6-2.7z',
  foot: 'M13.2 1.8a2.2 2.2 0 110 4.4 2.2 2.2 0 010-4.4zM10.3 7.3l3.3-.6 2.9 3.6 2.8.6-.4 2.2-3.6-.8-1.4-1.6-.8 3.9 2.9 2.8V22h-2.3v-4.5l-2.6-2.4-1.1 5H8l2.2-10.6-1.7.9v3.4H6.3V9.4z'
};
const modeSvg = m => `<svg viewBox="0 0 24 24"><path d="${MODE_ICON[m]}" fill="currentColor" fill-rule="evenodd"/></svg>`;
const PHOTON = 'https://photon.komoot.io';
const DEFAULT_CENTER = [-0.1276, 51.5072];
const LS_KEY = 'vimap.blips.v1';
const LS_VIEW = 'vimap.view.v1';
const LS_STYLE = 'vimap.style.v2';
const LS_FAMILY = 'vimap.family.v1', LS_MODES = 'vimap.modes.v1';
// PC = explorer (browse, search, blips, route previews). Phone = full sat nav.
const PC = matchMedia('(hover: hover) and (pointer: fine)').matches && innerWidth > 700;
document.body.classList.add(PC ? 'pc' : 'phone');
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
let opIdx = 0;

// ---------- helpers ----------
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
const toRad = d => d * Math.PI / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const angDiff = (a, b) => ((b - a + 540) % 360) - 180;
function haversine(a, b) {
  const R = 6371000, dLat = toRad(b[1] - a[1]), dLon = toRad(b[0] - a[0]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[1])) * Math.cos(toRad(b[1])) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
function fmtDist(m) {
  const yd = m * 1.09361;
  if (yd < 10) return '10 yd';
  if (yd < 1000) return Math.round(yd / 10) * 10 + ' yd';
  const mi = m / 1609.34;
  return (mi < 10 ? mi.toFixed(1) : Math.round(mi)) + ' mi';
}
function fmtTime(s) {
  const m = Math.round(s / 60);
  if (m < 60) return m + ' min';
  return Math.floor(m / 60) + ' h ' + (m % 60) + ' min';
}
let toastT;
function toast(msg, ms = 2600) {
  const t = $('toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms);
}
function distToSeg(p, a, b) {
  const k = Math.cos(toRad(p[1])) * 111320, kl = 110540;
  const ax = (a[0] - p[0]) * k, ay = (a[1] - p[1]) * kl, bx = (b[0] - p[0]) * k, by = (b[1] - p[1]) * kl;
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
  let t = L ? -(ax * dx + ay * dy) / L : 0; t = clamp(t, 0, 1);
  return Math.hypot(ax + t * dx, ay + t * dy);
}

// ---------- icons ----------
// your blips: GTA blip badges in the VI styles, Google-style circles in UK Roads
// GTA VI palette: light blue, pink, purple, yellow, mint, orange, teal
const G = { blue: '#7cc8ff', pink: '#ff9ec7', purple: '#c3a6ff', yellow: '#ffd84d', mint: '#6fe3a0', orange: '#ffb25c', teal: '#5fe0d0', cyan: '#23f0d7', white: '#ffffff' };
const BLIP_TYPES = {
  home:    { label: 'Home',     glyph: 'home',       gta: G.cyan,   uk: '#1a73e8' },
  work:    { label: 'Work',     glyph: 'work',       gta: G.yellow, uk: '#8d6e63' },
  friend:  { label: 'Friend',   glyph: 'person',     gta: G.mint,   uk: '#12938d' },
  partner: { label: 'Partner',  glyph: 'heart',      gta: G.pink,   uk: '#e52b6f' },
  food:    { label: 'Food',     glyph: 'food',       gta: G.orange, uk: '#e8710a' },
  coffee:  { label: 'Coffee',   glyph: 'coffee',     gta: G.purple, uk: '#a0522d' },
  bar:     { label: 'Bar',      glyph: 'pint',       gta: G.yellow, uk: '#e8710a' },
  shop:    { label: 'Shop',     glyph: 'bag',        gta: G.white,  uk: '#3949ab', oct: true },
  fuel:    { label: 'Fuel',     glyph: 'fuel',       gta: G.blue,   uk: '#5f6368' },
  car:     { label: 'Car',      glyph: 'car',        gta: G.white,  uk: '#5f6368' },
  parking: { label: 'Parking',  glyph: 'parking',    gta: G.blue,   uk: '#1f5da8' },
  gym:     { label: 'Gym',      glyph: 'dumbbell',   gta: G.blue,   uk: '#12938d' },
  school:  { label: 'School',   glyph: 'school',     gta: G.yellow, uk: '#7b5ea7' },
  health:  { label: 'Health',   glyph: 'cross',      gta: G.pink,   uk: '#d93025' },
  bank:    { label: 'Bank',     glyph: 'bank',       gta: G.mint,   uk: '#188038', oct: true },
  airport: { label: 'Airport',  glyph: 'plane',      gta: G.blue,   uk: '#1f78b4' },
  park:    { label: 'Park',     glyph: 'tree',       gta: G.mint,   uk: '#2e7d32' },
  beach:   { label: 'Beach',    glyph: 'umbrella',   gta: G.teal,   uk: '#00897b' },
  pet:     { label: 'Pet',      glyph: 'paw',        gta: G.orange, uk: '#8d6e63' },
  games:   { label: 'Games',    glyph: 'controller', gta: G.purple, uk: '#5e35b1' },
  music:   { label: 'Music',    glyph: 'note',       gta: G.pink,   uk: '#c2185b' },
  photo:   { label: 'Photo',    glyph: 'camera',     gta: G.white,  uk: '#455a64' },
  flag:    { label: 'Flag',     glyph: 'flag',       gta: G.yellow, uk: '#d93025' },
  star:    { label: 'Star',     glyph: 'star',       gta: G.yellow, uk: '#f2a600' }
};
// colours a blip can be changed to (null = the type's own colour in each style)
const BLIP_COLOURS = ['#23f0d7', '#7cc8ff', '#1a73e8', '#6fe3a0', '#188038', '#ffd84d', '#ffb25c', '#e8710a', '#ff9ec7', '#e52b6f', '#d93025', '#c3a6ff', '#5e35b1', '#ffffff', '#5f6368', '#111111'];
const isLight = c => { const n = parseInt(c.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; return (r * 299 + g * 587 + b * 114) / 1000 > 150; };
const skin = ui => window.VI_SKINS?.[ui];               // styles whose markers and icons live in skins.js
const roadSigns = ui => ui === 'uk' || !!skin(ui)?.roadSigns;   // turn board and bubbles coloured by road type, like the real signs
const isGame = ui => VI_THEMES.some(t => t.ui === ui && t.game);   // game styles: cursor, sounds, always the arrow player
const blipSvg = (t, colour) => {
  const b = BLIP_TYPES[t] || BLIP_TYPES.star, d = (window.VI_GLYPH || {})[b.glyph] || '';
  if (document.body.dataset.ui === 'px') {   // Pixel Quest: square badge with a hard pixel shadow
    const c = colour || b.gta, ink = isLight(c) ? '#111' : '#fff';
    return `<svg viewBox="0 0 32 32" shape-rendering="crispEdges"><rect x="5.5" y="5.5" width="25" height="25" fill="rgba(0,0,0,.5)"/><rect x="3.5" y="3.5" width="25" height="25" fill="#111"/>` +
      `<rect x="5.5" y="5.5" width="21" height="21" fill="${c}"/><rect x="5.5" y="5.5" width="21" height="2" fill="rgba(255,255,255,.55)"/>` +
      `<path d="${d}" fill="${ink}" fill-rule="evenodd" transform="translate(8 8) scale(.667)" shape-rendering="auto"/></svg>`;
  }
  const sk = skin(document.body.dataset.ui);
  if (sk) { const c = colour || (T().game ? b.gta : b.uk); return sk.blip(c, d, isLight(c)); }
  if (document.body.dataset.ui !== 'gta') {
    const c = colour || b.uk, ink = colour && isLight(colour) ? '#111' : '#fff';
    return `<svg viewBox="0 0 32 32"><circle cx="16" cy="17" r="14" fill="rgba(0,0,0,.28)"/><circle cx="16" cy="16" r="14" fill="${colour && colour.toLowerCase() === '#ffffff' ? '#5f6368' : '#fff'}"/>` +
      `<circle cx="16" cy="16" r="12" fill="${c}"/><path d="${d}" fill="${ink}" fill-rule="evenodd" transform="translate(6 6) scale(.833)"/></svg>`;
  }
  const c = colour || b.gta, ink = isLight(c) ? '#111' : '#fff';
  const shape = b.oct
    ? '<path d="M11 3h10l8 8v10l-8 8H11l-8-8V11z" FILL/>'
    : '<rect x="3" y="3" width="26" height="26" rx="7" FILL/>';
  return `<svg viewBox="0 0 32 32"><g transform="translate(0 1.5)">${shape.replace('FILL', 'fill="rgba(0,0,0,.45)"')}</g>` +
    shape.replace('FILL', `fill="${c}" stroke="#111" stroke-width="1.7" stroke-linejoin="round"`) +
    `<path d="${d}" fill="${ink}" fill-rule="evenodd" transform="translate(7.5 7.5) scale(.708)"/></svg>`;
};
const ARROWS = {
  straight: '<path d="M16 4l7 9h-5v15h-4V13H9z" fill="#fff"/>',
  left: '<path d="M4 12l9-7v5h7a6 6 0 016 6v12h-4V16a2 2 0 00-2-2h-7v5z" fill="#fff"/>',
  right: '<path d="M28 12l-9-7v5h-7a6 6 0 00-6 6v12h4V16a2 2 0 012-2h7v5z" fill="#fff"/>',
  uturn: '<path d="M10 28V12a6 6 0 0112 0v6h4l-6 8-6-8h4v-6a2 2 0 00-4 0v16z" fill="#fff"/>',
  flag: '<path d="M8 4v24h3V18h12l-3-5 3-5H11V4z" fill="#fff"/>',
  round: '<circle cx="16" cy="14" r="6" fill="none" stroke="#fff" stroke-width="3"/><path d="M16 20v8" stroke="#fff" stroke-width="3"/>'
};
const arrowSvg = k => `<svg viewBox="0 0 32 32">${ARROWS[k] || ARROWS.straight}</svg>`;
let beamN = 0;
const dotSvg = ui => {
  const c = ui === 'gta' ? '#7cc8ff' : '#1f6fe0', id = 'bm' + (beamN++);
  return `<svg viewBox="0 0 84 84"><defs><linearGradient id="${id}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${c}" stop-opacity=".75"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient></defs>` +
    `<path d="M42 42L26 2h32z" fill="url(#${id})"/><circle cx="42" cy="42" r="10" fill="${c}" stroke="#fff" stroke-width="3.5"/></svg>`;
};
const arrowPlayerSvg = ui => skin(ui)?.player ? skin(ui).player
  : ui === 'px'
  ? '<svg viewBox="0 0 40 40" shape-rendering="crispEdges"><rect x="5" y="5" width="32" height="32" fill="rgba(0,0,0,.45)"/><rect x="3" y="3" width="32" height="32" fill="#fff"/><rect x="6" y="6" width="26" height="26" fill="#1b1f4a"/><path d="M19 8l8 20-8-4.5-8 4.5z" fill="#ffd23f" stroke="#2a1d10" stroke-width="1.5" stroke-linejoin="miter" shape-rendering="auto"/></svg>'
  : ui !== 'gta'
  ? '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="#1f5da8" stroke="#fff" stroke-width="3"/><path d="M20 8l8 20-8-4.5-8 4.5z" fill="#fff"/></svg>'
  : '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="#141414" stroke="#fff" stroke-width="2.5"/><path d="M20 8l8 20-8-4.5-8 4.5z" fill="#fff"/></svg>';
const playerSvg = ui => (S.camMode === 'heading' || isGame(ui)) ? arrowPlayerSvg(ui) : dotSvg(ui);   // game styles: always the arrow in a circle
// destination marker. Game styles: a plain glowing pink mission-style dot (n = stop number, drawn inside)
const wpSvg = (c, ui = T().ui, n) => skin(ui)?.waypoint ? skin(ui).waypoint(c, n)
  : ui === 'px'   // Pixel Quest: a quest gem
  ? `<svg viewBox="0 0 34 34"><path d="M17 1.5L31 17 17 32.5 3 17z" fill="#111"/><path d="M17 5L27.6 17 17 29 6.4 17z" fill="${c}"/><path d="M17 5L27.6 17H6.4z" fill="#fff" fill-opacity=".35"/>` +
    (n ? `<text x="17" y="22" text-anchor="middle" font-family="Jersey 10,sans-serif" font-weight="700" font-size="14" fill="#111">${n}</text>` : '<rect x="14" y="14" width="6" height="6" fill="#fff"/>') + '</svg>'
  : ui === 'gta'
  ? `<svg viewBox="0 0 34 34"><circle cx="17" cy="17" r="15" fill="${c}" opacity=".35"/><circle cx="17" cy="17" r="11.5" fill="${c}" stroke="#fff" stroke-opacity=".85" stroke-width="2"/>` +
    (n ? `<text x="17" y="22.5" text-anchor="middle" font-family="Bebas Neue,sans-serif" font-size="16" fill="#111">${n}</text>` : '') + '</svg>'
  : `<svg viewBox="0 0 34 34"><circle cx="17" cy="17" r="14" fill="${c}" stroke="#222" stroke-width="3"/>` +
    (n ? `<text x="17" y="22" text-anchor="middle" font-family="Inter,sans-serif" font-weight="700" font-size="15" fill="#fff">${n}</text>` : '<circle cx="17" cy="17" r="5" fill="#fff"/>') + '</svg>';
// each leg of a route with stops gets its own colour, like other sat navs: a gradient from the style's route colour
// (first leg) to its route2 colour (last leg), so 3+ legs step smoothly between the two
// mixed in HSL along the shorter way round the colour wheel, so pink to cyan passes through purple and blue rather than grey
const toHsl = h => { const n = parseInt(h.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1)), hu = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [hu * 60, s, l]; };
const fromHsl = (h, s, l) => { const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return '#' + [r, g, b].map(v => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join(''); };
const mixHex = (a, b, f) => { if (f <= 0) return a; if (f >= 1) return b;
  const A = toHsl(a), B = toHsl(b), dh = ((B[0] - A[0] + 540) % 360) - 180;
  return fromHsl((A[0] + dh * f + 360) % 360, A[1] + (B[1] - A[1]) * f, A[2] + (B[2] - A[2]) * f); };
const legColour = (i, t = T(), n = S.stops.length + 1) => n < 2 ? t.c.route : mixHex(t.c.route, t.c.route2 || t.c.route, Math.min(i, n - 1) / (n - 1));
const legExpr = t => ['coalesce', ['get', 'c'], t.c.route];

// ---------- state ----------
const S = {
  pos: null, acc: null, heading: 0, speed: 0,
  disp: null, dispHead: 0, camHead: 0, trail: [],         // smoothed values drawn on screen
  follow: true, mode: 'drive', profile: 'car',
  theme: store.get(LS_STYLE, null), snap: null,
  dest: null, stops: [], addingStop: false, route: null, stepIdx: 0, lastReroute: 0, routing: false, offCount: 0,
  blips: store.get(LS_KEY, []),
  courseAt: null,                   // when GPS or the route last gave us a direction of travel
  camMode: 'north', from: null, ctxLngLat: null, ctxBlip: null, editing: null, camBusy: false, touching: false, zoomHold: 0, nextDist: null,
  gpsHead: null,                    // direction of travel straight from GPS (S.heading follows the route when on it)
  retryAt: 0, routedAt: null        // earliest time to ask again after a failed route; where the last route was asked from
};

// ---------- maps ----------
const saved = store.get(LS_VIEW, null);
// ---------- map style families + Auto / Light / Dark ----------
// Migrate the old single-style setting to family + mode.
let family = store.get(LS_FAMILY, null);
const modes = store.get(LS_MODES, {});               // per family: 'auto' | variant key
const oldStyle = store.get(LS_STYLE, null);
if (!family && oldStyle) family = oldStyle === 'uk' ? 'uk' : /^vi-/.test(oldStyle) ? 'gta6' : null;
const firstRun = !family;
if (!VI_FAMILIES.some(f => f.id === family)) family = 'standard';
const FAM = id => VI_FAMILIES.find(f => f.id === id) || VI_FAMILIES[0];

// Is the sun down right now at this spot? (NOAA solar position, good to a minute or two)
function sunIsDown(lng, lat, d = new Date()) {
  const rad = Math.PI / 180, jd = d.getTime() / 86400000 + 2440587.5, n = jd - 2451545.0;
  const L = (280.46 + 0.9856474 * n) % 360, g = ((357.528 + 0.9856003 * n) % 360) * rad;
  const lam = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad, eps = (23.439 - 0.0000004 * n) * rad;
  const dec = Math.asin(Math.sin(eps) * Math.sin(lam)), ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam));
  const gmst = (18.697374558 + 24.06570982441908 * n) % 24, ha = ((gmst * 15 + lng) * rad) - ra;
  const alt = Math.asin(Math.sin(lat * rad) * Math.sin(dec) + Math.cos(lat * rad) * Math.cos(dec) * Math.cos(ha)) / rad;
  return alt < -0.833;
}
const darkMQ = matchMedia('(prefers-color-scheme: dark)');
function resolveTheme(famId = family, modePref) {
  const f = FAM(famId);
  if (!f.variants) return f.theme;
  const pref = modePref ?? modes[f.id] ?? 'auto';
  let key = pref;
  if (pref === 'auto') {
    if (f.auto === 'system') key = darkMQ.matches ? f.variants[1][0] : f.variants[0][0];
    else {
      const c = (typeof S.pos !== 'undefined' && S.pos) || (store.get(LS_VIEW, null) || {}).c || [-3.4, 53.3];
      key = sunIsDown(c[0], c[1]) ? f.variants[1][0] : f.variants[0][0];
    }
  }
  return (f.variants.find(v => v[0] === key) || f.variants[0])[2];
}
S.theme = resolveTheme();
const T = () => viTheme(S.theme);
document.body.dataset.ui = T().ui;
document.body.dataset.mode = T().mode || 'light';
document.body.classList.toggle('game', !!T().game);
const map = new maplibregl.Map({
  container: 'map',
  style: makeViStyle(T(), false),
  center: saved?.c || DEFAULT_CENTER,
  zoom: saved?.z ?? 15.5,
  pitch: 0, bearing: 0, maxPitch: 75,
  attributionControl: false
});
map.addControl(new maplibregl.AttributionControl({ compact: true }));

const mini = new maplibregl.Map({
  container: 'mini', style: makeViStyle(T(), true),
  center: map.getCenter(), zoom: 14, interactive: false, attributionControl: false
});

// route layers + sky are re-added whenever a style (re)loads
function ensureExtras(m, big) {
  if (m.getSource('route')) return;
  try { if (!m.getStyle()?.layers?.length) return; } catch { return; }
  try { m.addSource('route', { type: 'geojson', data: routeData() }); } catch { return; }
  const before = big && m.getLayer('buildings-3d') ? 'buildings-3d' : undefined;
  if (big && T().overPattern) viAddMissingImage(m, T().overPattern, T());   // MapLibre never asks for a missing background texture, so load it here
  if (big) {
    m.addSource('route-alts', { type: 'geojson', data: altData() });
    m.addLayer({ id: 'route-alts-case', type: 'line', source: 'route-alts', layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#5f6673', 'line-width': 11 } }, before);
    m.addLayer({ id: 'route-alts', type: 'line', source: 'route-alts', layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#aab3c2', 'line-width': 7 } }, before);
    m.addLayer({ id: 'route-alts-label', type: 'symbol', source: 'route-alts',
      layout: { 'symbol-placement': 'line-center', 'text-field': ['get', 't'], 'text-font': [T().fontBold || T().font || 'Inter SemiBold'], 'text-size': 14 },
      paint: { 'text-color': '#111', 'text-halo-color': '#fff', 'text-halo-width': 2 } });
  }
  if (big) {
    // road closures from TomTom (Settings): red and white dashes, like the barriers
    m.addSource('closures', { type: 'geojson', data: closureData() });
    m.addLayer({ id: 'closure-case', type: 'line', source: 'closures', layout: { 'line-cap': 'butt', 'line-join': 'round' },
      paint: { 'line-color': '#ffffff', 'line-width': ['interpolate', ['linear'], ['zoom'], 11, 4, 16, 9] } }, before);
    m.addLayer({ id: 'closure-line', type: 'line', source: 'closures', layout: { 'line-cap': 'butt', 'line-join': 'round' },
      paint: { 'line-color': '#e0262b', 'line-width': ['interpolate', ['linear'], ['zoom'], 11, 4, 16, 9], 'line-dasharray': [1.2, 1] } }, before);
  }
  // where you've already been on this trip: a faded trail under the route, kept through reroutes
  m.addSource('route-done', { type: 'geojson', data: trailData() });
  m.addLayer({ id: 'route-done-case', type: 'line', source: 'route-done',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': T().c.routeCase, 'line-width': big ? 12 : 7, 'line-opacity': 0.45 } }, before);
  m.addLayer({ id: 'route-done', type: 'line', source: 'route-done',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': T().c.route, 'line-width': big ? 7 : 4, 'line-opacity': 0.35 } }, before);
  m.addLayer({ id: 'route-case', type: 'line', source: 'route',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': T().c.routeCase, 'line-width': isGame(T().ui) ? (big ? 12 : 7) : (big ? 14 : 8) } }, before);
  m.addLayer({ id: 'route-line', type: 'line', source: 'route',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': legExpr(T()), 'line-width': big ? 9 : 5 } }, before);
  if (big) {
    // turn arrows drawn on the road at each manoeuvre (Google style)
    const tc = turnCol(T());
    for (const [id, img] of [['turn-head', turnHead(tc.fill)], ['turn-head-case', turnHead(tc.cas, 9)]]) {
      try { if (m.hasImage(id)) m.removeImage(id); m.addImage(id, img, { pixelRatio: 2 }); } catch {}
    }
    m.addSource('turns', { type: 'geojson', data: turnData() });
    const w = k => ['interpolate', ['exponential', 1.5], ['zoom'], 13, 2.5 * k, 16, 8 * k, 19, 20 * k];
    const head = (id, img) => ({ id, type: 'symbol', source: 'turns', filter: ['==', ['get', 'k'], 'h'], minzoom: 13,
      layout: { 'icon-image': img, 'icon-rotate': ['get', 'b'], 'icon-rotation-alignment': 'map', 'icon-pitch-alignment': 'map',
        'icon-size': ['interpolate', ['exponential', 1.5], ['zoom'], 13, 0.4, 16, 1, 19, 2.6], 'icon-allow-overlap': true, 'icon-ignore-placement': true } });
    // outline first (shaft + head), then the white fill on top, so there's no seam where they meet
    m.addLayer({ id: 'turn-case', type: 'line', source: 'turns', filter: ['==', ['get', 'k'], 'l'], minzoom: 13,
      layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': tc.cas, 'line-width': w(1.5) } }, before);
    m.addLayer(head('turn-head-case', 'turn-head-case'), before);
    m.addLayer({ id: 'turn-line', type: 'line', source: 'turns', filter: ['==', ['get', 'k'], 'l'], minzoom: 13,
      layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': tc.fill, 'line-width': w(1) } }, before);
    m.addLayer(head('turn-head', 'turn-head'), before);
    try { m.setSky(T().c.sky); } catch {}
  }
}
map.on('click', 'route-alts', e => { const f = e.features?.[0]; if (f) pickAlt(+f.properties.i); });
map.on('mouseenter', 'route-alts', () => map.getCanvas().style.cursor = 'pointer');
map.on('mouseleave', 'route-alts', () => map.getCanvas().style.cursor = '');
map.on('styledata', () => ensureExtras(map, true));
map.on('load', () => ensureExtras(map, true));
mini.on('styledata', () => ensureExtras(mini, false));
mini.on('load', () => ensureExtras(mini, false));
map.on('styleimagemissing', e => viAddMissingImage(map, e.id, T()));
mini.on('styleimagemissing', e => viAddMissingImage(mini, e.id, T()));
let ovbFails = 0;
map.on('error', e => {
  if (e.sourceId === 'ovb' && ++ovbFails === 3) {   // Overture buildings unavailable: fall back to OpenStreetMap buildings
    try { localStorage.removeItem('vimap.ovb.rel'); } catch {}
    window.viOvbOff?.(); const t = S.theme; S.theme = null; setTheme(t); return;
  }
  if (e.sourceId === 'ovb') return;
   if (/Failed to fetch|NetworkError/.test(e?.error?.message || '')) toast('Map data not loading. Check your connection.'); });

function setTheme(id) {
  const t = viTheme(id); if (t.id === S.theme) { paintModeSegs(); return; }   // don't check isStyleLoaded() here: it is false whenever tiles are loading, and the Auto check then rebuilt the whole map mid-drive
  S.theme = t.id;
  document.body.dataset.ui = t.ui; document.body.dataset.mode = t.mode || 'light'; document.body.classList.toggle('game', !!t.game);
  // drop icons drawn for the previous style so they're redrawn in the new one
  for (const m of [map, mini]) { let ids = []; try { ids = m.listImages(); } catch {}   // throws while the last style is still loading (flicking through Map Select)
    for (const id of ids) if (/^(poi|shield)-/.test(id)) { try { m.removeImage(id); } catch {} } }
  map.setStyle(makeViStyle(t, false), { diff: false }); mini.setStyle(makeViStyle(t, true), { diff: false });
  refreshPlayer();
  renderStops();
  renderBlips(); paintBlipChooser();
  if (S.route) progress();
  paintModeSegs();
}
// re-check Auto every minute (sunset/sunrise) and when the device switches dark mode
function applyAuto() { const t = resolveTheme(); if (t !== S.theme && !document.body.classList.contains('picking')) setTheme(t); }   // same style: leave it, even if tiles are still loading
setInterval(applyAuto, 60000);
darkMQ.addEventListener?.('change', applyAuto);

// Auto / Light / Dark buttons (Map Select + MAP panel)
function modeSegHtml(f, cur) {
  if (!f.variants) return '';
  const tip = f.auto === 'sun' ? 'Switches at sunrise and sunset' : 'Follows your device light/dark setting';
  const opts = [['auto', 'Auto'], ...f.variants.map(v => [v[0], v[1]])];
  return opts.map(([k, l]) => `<button data-mode="${k}" class="${k === cur ? 'on' : ''}"${k === 'auto' ? ` title="${tip}"` : ''}>${l}</button>`).join('');
}
function paintModeSegs() {
  const f = FAM(family);
  $('legendMode').innerHTML = modeSegHtml(f, modes[f.id] || 'auto');
  $('legendMode').hidden = !f.variants;
}
$('legendMode').addEventListener('click', e => {
  const b = e.target.closest('[data-mode]'); if (!b) return;
  modes[family] = b.dataset.mode; store.set(LS_MODES, modes); window.viFx?.('select');
  setTheme(resolveTheme()); paintModeSegs();
});

// ---------- map select ----------
let pkIdx = 0, pkPrev = null, pkModes = {};
function openPicker() {
  pkPrev = { family, theme: S.theme, modes: { ...modes } }; pkModes = { ...modes };
  pkIdx = Math.max(0, VI_FAMILIES.findIndex(f => f.id === family));
  document.body.classList.add('picking'); $('picker').hidden = false; paintPicker(false);
}
function paintPicker(apply = true) {
  const f = VI_FAMILIES[pkIdx];
  $('pkCat').textContent = f.cat;
  $('pkName').textContent = f.name; $('pkName').className = 'f-' + f.ui;
  $('pkMode').innerHTML = modeSegHtml(f, pkModes[f.id] || 'auto'); $('pkMode').hidden = false; $('pkMode').style.visibility = f.variants ? 'visible' : 'hidden';   // keeps its space so nothing jumps
  $('pkDots').innerHTML = VI_FAMILIES.map((_, i) => `<i class="${i === pkIdx ? 'on' : ''}"></i>`).join('');
  const id = resolveTheme(f.id, pkModes[f.id] || 'auto');
  if (apply && id !== S.theme) { setTheme(id); window.viFx?.('select'); }
}
$('pkMode').addEventListener('click', e => {
  const b = e.target.closest('[data-mode]'); if (!b) return;
  pkModes[VI_FAMILIES[pkIdx].id] = b.dataset.mode; paintPicker();
});
function closePicker(keep) {
  if (keep) {
    family = VI_FAMILIES[pkIdx].id; Object.assign(modes, pkModes);
    store.set(LS_FAMILY, family); store.set(LS_MODES, modes);
  } else if (pkPrev) { family = pkPrev.family; if (pkPrev.theme !== S.theme) setTheme(pkPrev.theme); }
  document.body.classList.remove('picking'); $('picker').hidden = true;
  setTheme(resolveTheme()); paintModeSegs();
}
$('pkPrev').onclick = () => { pkIdx = (pkIdx - 1 + VI_FAMILIES.length) % VI_FAMILIES.length; paintPicker(); };
$('pkNext').onclick = () => { pkIdx = (pkIdx + 1) % VI_FAMILIES.length; paintPicker(); };
$('pkGo').onclick = () => closePicker(true);
$('pkBack').onclick = () => closePicker(false);
$('styleBtn').onclick = openPicker;
$('legendStyle').onclick = openPicker;
let pkX = null;
$('picker').addEventListener('touchstart', e => { pkX = e.touches[0].clientX; }, { passive: true });
$('picker').addEventListener('touchend', e => {
  if (pkX == null) return; const dx = e.changedTouches[0].clientX - pkX; pkX = null;
  if (Math.abs(dx) > 60) (dx < 0 ? $('pkNext') : $('pkPrev')).click();
});

// ---------- markers ----------
const playerEl = document.createElement('div');
playerEl.className = 'player'; playerEl.innerHTML = playerSvg(T().ui);
function refreshPlayer() { playerEl.innerHTML = playerSvg(T().ui); playerEl.classList.toggle('dot', S.camMode !== 'heading' && !isGame(T().ui)); $('radarPlayer').innerHTML = arrowPlayerSvg(T().ui); }
const player = new maplibregl.Marker({ element: playerEl, rotationAlignment: 'map', pitchAlignment: 'map' });
refreshPlayer();

const wpEl = document.createElement('div');
wpEl.className = 'wpMark';
wpEl.innerHTML = wpSvg(T().c.route);
const wpMarker = new maplibregl.Marker({ element: wpEl });
const wpMiniEl = document.createElement('div'); wpMiniEl.style.cssText = 'width:13px;height:13px;border-radius:50%;background:#ff4f9a;border:2px solid #fff;box-shadow:0 0 0 1px #000';
const wpMini = new maplibregl.Marker({ element: wpMiniEl });
let stopMarkers = [];
function renderStops() {
  stopMarkers.forEach(m => m.remove()); stopMarkers = [];
  const t = T();
  wpEl.innerHTML = wpSvg(isGame(t.ui) ? t.c.route : legColour(S.stops.length, t));
  wpMiniEl.style.background = isGame(t.ui) ? t.c.route : legColour(S.stops.length, t);
  S.stops.forEach((st, i) => {
    const c = legColour(i, t);
    if (!blipAt(st.ll)) {
    const el = document.createElement('div'); el.className = 'wpMark stopMark'; el.innerHTML = wpSvg(c, t.ui, i + 1); el.title = st.name;
    stopMarkers.push(new maplibregl.Marker({ element: el }).setLngLat(st.ll).addTo(map));
    }
    const me = document.createElement('div'); me.style.cssText = `width:10px;height:10px;border-radius:50%;background:${c};border:2px solid #fff`;
    stopMarkers.push(new maplibregl.Marker({ element: me }).setLngLat(st.ll).addTo(mini));
  });
  paintStopBar(); if (PC) renderDirStops();
  markDestBlips();
}
// When the destination or a stop is one of your blips, keep the blip on show and put a cursor ring round it
// in the route colour (like selecting something on the game map) instead of covering it with the waypoint dot.
const blipAt = ll => S.blips.find(b => haversine(b.ll, ll) < 4);
const ringSvg = (c, ui) => skin(ui)?.ring ? skin(ui).ring(c)
  : ui === 'px'   // Pixel Quest: four corner brackets, like a selection box in an RPG menu
  ? `<svg viewBox="0 0 64 64" shape-rendering="crispEdges"><path d="M6 20V6h14M44 6h14v14M58 44v14H44M20 58H6V44" fill="none" stroke="#111" stroke-width="8"/>` +
    `<path d="M6 20V6h14M44 6h14v14M58 44v14H44M20 58H6V44" fill="none" stroke="${c}" stroke-width="4"/></svg>`
  : ui === 'gta'
  ? `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="26" fill="none" stroke="rgba(0,0,0,.5)" stroke-width="7" pathLength="100" stroke-dasharray="19 6" stroke-dashoffset="9.5"/>` +
    `<circle cx="32" cy="32" r="26" fill="none" stroke="${c}" stroke-width="4" pathLength="100" stroke-dasharray="19 6" stroke-dashoffset="9.5" stroke-linecap="round"/></svg>`
  : `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="25" fill="${c}" fill-opacity=".18" stroke="#fff" stroke-width="7"/><circle cx="32" cy="32" r="25" fill="none" stroke="${c}" stroke-width="4"/></svg>`;
function markDestBlips() {
  const t = T(), on = new Map();
  // game styles: the cursor turns blue once it's where you're heading, like selecting a mission on the game map
  if (S.dest) { const b = blipAt(S.dest.ll); if (b) on.set(b, isGame(t.ui) ? (t.c.route2 || t.c.route) : legColour(S.stops.length, t)); }
  S.stops.forEach((st, i) => { const b = blipAt(st.ll); if (b && !on.has(b)) on.set(b, legColour(i, t)); });
  if (S.dest) { if (blipAt(S.dest.ll)) wpMarker.remove(); else wpMarker.setLngLat(S.dest.ll).addTo(map); }
  for (const m of blipMarkers) {
    const el = m.getElement(), b = el._blip; if (!b) continue;
    let ring = el.querySelector('.blipRing');
    const c = on.get(b);
    if (!c) { ring?.remove(); el.classList.remove('isDest'); continue; }
    if (!ring) { ring = document.createElement('div'); ring.className = 'blipRing'; el.prepend(ring); }
    ring.innerHTML = ringSvg(c, t.ui); el.classList.add('isDest');
  }
}

let blipMarkers = [];
function renderBlips() {
  blipMarkers.forEach(m => m.remove()); blipMarkers = [];
  S.blips.forEach(b => {
    const el = document.createElement('div'); el.className = 'blip'; el.innerHTML = blipSvg(b.type, b.color); el.title = b.name; el._blip = b;
    el.addEventListener('click', ev => { ev.stopPropagation(); if (window.viPlace) window.viPlace.open({ name: b.name, sub: BLIP_TYPES[b.type]?.label || 'Your blip', ll: b.ll, kind: 'blip', blip: b }); else showCtx(map.project(b.ll), b.ll, b); });
    blipMarkers.push(new maplibregl.Marker({ element: el }).setLngLat(b.ll).addTo(map));
    const me = document.createElement('div'); me.style.cssText = 'width:16px;height:16px'; me.innerHTML = blipSvg(b.type, b.color);
    blipMarkers.push(new maplibregl.Marker({ element: me }).setLngLat(b.ll).addTo(mini));
  });
  const stOf = b => { const st = window.viPlace?.status(b); return b.place?.gone ? '<small class="bst-t gone">Gone</small>' : st ? `<small class="bst-t ${st.open ? 'open' : 'shut'}">${st.open ? 'Open' : 'Closed'}</small>` : ''; };
  $('blipList').innerHTML = S.blips.length ? S.blips.map((b, i) =>
    `<li data-i="${i}"><span class="bl">${blipSvg(b.type, b.color)}</span><span>${esc(b.name)}</span>${stOf(b)}` +
    `<button data-go="${i}" title="Route here">GO</button><button data-edit="${i}" title="Edit">EDIT</button></li>`).join('')
    : '<li class="empty">No blips yet.</li>';
  markDestBlips(); window.viBlipsDrawn?.();
}
$('blipList').addEventListener('click', e => {
  const go = e.target.closest('[data-go]'), ed = e.target.closest('[data-edit]'), li = e.target.closest('li[data-i]');
  if (go) { const b = S.blips[+go.dataset.go]; setDest(b.ll, b.name); return; }
  if (ed) { openDialog(S.blips[+ed.dataset.edit]); return; }
  if (li) { const b = S.blips[+li.dataset.i]; setFollow(false); map.flyTo({ center: b.ll, zoom: 16, padding: { top: 0, bottom: 0, left: 0, right: 0 } }); }
});
function saveBlips() { store.set(LS_KEY, S.blips); renderBlips(); }

// ---------- location + smooth movement ----------
// Each GPS fix starts a glide from where the arrow is now to the new fix,
// lasting as long as the gap between fixes, so motion is continuous.
const glide = { from: null, to: null, t0: 0, dur: 1000, lastFix: 0 };
function glidePos(now) {
  if (!glide.to) return null;
  if (!glide.from) return glide.to;
  const k = clamp((now - glide.t0) / glide.dur, 0, 1);
  return [glide.from[0] + (glide.to[0] - glide.from[0]) * k, glide.from[1] + (glide.to[1] - glide.from[1]) * k];
}
function onPos(p) {
  let ll = [p.coords.longitude, p.coords.latitude];
  const raw = ll;
  const now = performance.now();
  const first = !S.pos, prevPos = S.pos;
  S.pos = raw; S.acc = p.coords.accuracy;
  let hd = p.coords.heading;
  if (p.coords.speed != null && !isNaN(p.coords.speed)) S.speed = p.coords.speed;
  else {   // some phones send no speed (often when stopped): work it out from the last fix, never leave the old speed up
    const dt = (now - glide.lastFix) / 1000, d = prevPos ? haversine(prevPos, raw) : 0, v = d / dt;
    S.speed = prevPos && dt >= 0.5 && dt < 10 && d > Math.max(3, (S.acc || 0) / 2) && v < 70 ? v : 0;
    if (S.speed > 1.5 && (hd == null || isNaN(hd))) hd = bearingOf(prevPos, raw);
  }
  S.gpsHead = hd != null && !isNaN(hd) && S.speed > 1.5 ? hd : null;
  if (S.gpsHead != null) { S.heading = S.gpsHead; S.courseAt = Date.now(); }
  // snap the arrow onto the route line when we're clearly on it (like a real sat nav)
  S.snap = S.route ? projectOnRoute(ll) : null;
  if (S.snap && S.snap.d < clamp(S.acc || 15, 15, 35)) {
    ll = S.snap.pt;
    // on the route the arrow faces along it, moving or stopped at lights
    if (S.speed > 2 || S.profile !== 'foot') { S.heading = routeBrg(S.route.coords, S.snap, clamp(S.speed * 1.2, 8, 25)); S.courseAt = Date.now(); }
  }
  // teleport if the jump is huge (first fix, or GPS reacquired far away)
  const cur = glidePos(now);
  if (first || !cur || haversine(cur, ll) > 300) { glide.from = null; glide.to = ll; S.disp = ll; }
  else { glide.from = cur; glide.to = ll; glide.t0 = now; glide.dur = clamp(now - glide.lastFix, 250, 2000); }
  glide.lastFix = now;
  if (first) {
    S.dispHead = S.camHead = S.heading; player.setLngLat(ll).addTo(map);
    if (PC) { setFollow(false); if (locateWanted) { locateWanted = false; map.flyTo({ center: ll, zoom: Math.max(map.getZoom(), 15) }); } }
    else { toast('Location locked'); followCamera(true); }
  }
  $('speedVal').textContent = Math.round(S.speed * 2.23694);
  if (PC) { if (S.dest && !S.from && !S.routing && !S.route && Date.now() > S.retryAt) route(); return; }
  if (S.route) progress();
  else if (S.dest && !S.routing && Date.now() > S.retryAt) previewRoute();   // destination picked before GPS locked on, or the last try failed
  speedLimit();
}
function onPosErr(err) {
  if (PC) { locStarted = false; locateWanted = false; toast(err.code === 1 ? 'Location blocked in this browser' : 'Could not get your location'); if (S.dest && !S.from) renderDirections(); return; }
  if (err.code === 1) toast('Location blocked. Allow it in your browser to use GPS.', 4500);
  else toast('Waiting for GPS signal...');
}
// Phone: location starts straight away. PC: only when you ask (locate button / "From my location"),
// or silently if this browser already allowed it before, like the Google Maps website.
let locStarted = false, locateWanted = false;
function startLocation() {
  if (locStarted) return true;
  if (!('geolocation' in navigator)) { toast('This browser has no location support.'); return false; }
  locStarted = true;
  navigator.geolocation.watchPosition(onPos, onPosErr, { enableHighAccuracy: !PC, maximumAge: PC ? 60000 : 0, timeout: 20000 });
  return true;
}
if (!PC) startLocation();
else if (navigator.permissions?.query) navigator.permissions.query({ name: 'geolocation' }).then(r => { if (r.state === 'granted') { locateWanted = true; startLocation(); } }).catch(() => {});

// Compass heading when walking, or before we've moved. Driving or cycling, the phone sits in a
// mount (often magnetic, which throws the compass right off), so once GPS has given a direction
// of travel we keep it while stopped at lights instead of trusting the compass.
const COURSE_KEEP = 3 * 60 * 1000;
function compassWanted() {
  if (S.speed > 2.5) return false;
  if (S.profile === 'foot') return true;
  return !S.courseAt || Date.now() - S.courseAt > COURSE_KEEP;
}
function onOrient(e) {
  let h = null;
  if (typeof e.webkitCompassHeading === 'number') h = e.webkitCompassHeading;
  else if (e.absolute && typeof e.alpha === 'number') h = 360 - e.alpha;
  if (h == null || !compassWanted()) return;
  const so = (screen.orientation && screen.orientation.angle) || 0;
  S.heading = (h + so + 360) % 360;
}
if ('ondeviceorientationabsolute' in window) window.addEventListener('deviceorientationabsolute', onOrient);
else window.addEventListener('deviceorientation', onOrient);
document.addEventListener('click', () => {
  if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function')
    DeviceOrientationEvent.requestPermission().catch(() => {});
}, { once: true });

// one animation loop drives the arrow, the camera and the radar
let lastFrame = performance.now(), lastExtras = 0, lastAhead = 0;
// ease an angle toward a target, with a cap on how many degrees a second it may turn
function turnToward(cur, target, dt, tau, maxRate) {
  const d = angDiff(cur, target), step = d * (1 - Math.exp(-dt / tau)), cap = maxRate * dt / 1000;
  return (cur + clamp(step, -cap, cap) + 360) % 360;
}
// Skip drawing when nothing has moved (parked, at the lights): redrawing the same picture 60 times a second
// was the biggest drain on the battery.
let shown = null;
const still = (cam) => {
  const c = map.getCenter();
  return Math.abs(c.lng - cam.center[0]) < 1e-7 && Math.abs(c.lat - cam.center[1]) < 1e-7 &&
    (cam.bearing == null || Math.abs(angDiff(map.getBearing(), cam.bearing)) < 0.02) &&
    (cam.zoom == null || Math.abs(map.getZoom() - cam.zoom) < 0.0004);
};
function frame(now) {
  if (now - lastFrame < 10) { requestAnimationFrame(frame); return; }   // 120 Hz screens: 60 a second is plenty
  const dt = Math.min(100, now - lastFrame); lastFrame = now;
  const gp = glidePos(now);
  if (gp) {
    S.disp = gp;
    // turn smoothly: the arrow eases round fairly quickly, the map follows more gently behind it
    S.dispHead = turnToward(S.dispHead, S.heading, dt, 300, 120);
    S.camHead = turnToward(S.camHead, (S.dispHead + turnLean() + 360) % 360, dt, 650, 60);
    if (!shown || shown[0] !== gp[0] || shown[1] !== gp[1] || Math.abs(angDiff(shown[2], S.dispHead)) > 0.02) {
      player.setLngLat(gp).setRotation(S.dispHead); shown = [gp[0], gp[1], S.dispHead];
    }
    // camera follows you, but never while a finger/mouse is on the map
    if (S.follow && !S.camBusy && !S.touching) {
      const cam = { center: gp };
      if (isHeading()) {
        cam.bearing = S.camHead;
        if (Date.now() > S.zoomHold) {
          const z = map.getZoom(), cap = 0.5 * dt / 1000;   // never faster than half a zoom level a second
          cam.zoom = z + clamp((autoZoom() - z) * (1 - Math.exp(-dt / 1400)), -cap, cap);
        }
      }
      if (!still(cam)) map.jumpTo(cam);
    }
  }
  if (miniOn) syncMini();
  if (now - lastAhead > 250) { lastAhead = now; trimRoute(); }
  if (now - lastExtras > 500) { lastExtras = now; checkMini(); ensureExtras(map, true); ensureExtras(mini, false); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// the next real turn while navigating (not straight on), and how far away it is right now
function upcomingTurn() {
  const t = S.navActive && S.route && S.nextTurn;
  return t ? { ...t, d: haversine(S.disp || S.pos, t.at) } : null;
}
const ease01 = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
// Google style: coming up to a turn (or waiting at the lights for one), the view leans a little
// toward the road you're turning into, so you can see where you're going
function turnLean() {
  const t = upcomingTurn(); if (!t) return 0;
  const w = ease01((120 - t.d) / 90);   // nothing until 120 m out, full lean by 30 m
  return clamp(angDiff(S.dispHead, t.after) * 0.35, -30, 30) * w;
}
// sat-nav style auto zoom: closer in town and near junctions, further out at speed (smooth, no steps)
const ZOOM_AT = [[0, 17.6], [12, 17.6], [25, 17.2], [40, 16.6], [55, 16], [70, 15.4]];
function autoZoom() {
  const mph = S.speed * 2.237;
  let z = ZOOM_AT[ZOOM_AT.length - 1][1];
  for (let i = 1; i < ZOOM_AT.length; i++) if (mph <= ZOOM_AT[i][0]) {
    const [m0, z0] = ZOOM_AT[i - 1], [m1, z1] = ZOOM_AT[i]; z = z0 + (z1 - z0) * (mph - m0) / (m1 - m0); break;
  }
  const t = upcomingTurn();
  if (t) z += (Math.max(z, 17.4) - z) * ease01((350 - t.d) / 250);   // zoom in gently over the last 350 m
  return z;
}
function isHeading() { return S.mode === 'drive' && S.camMode === 'heading'; }
// Google Maps style: open flat and north-up; the compass-mode button switches to the tilted, facing-forward view
function setCamMode(m) {
  if (PC) m = 'north';
  S.camMode = m;
  $('viewBtn').classList.toggle('on', m === 'heading');
  refreshPlayer();
  if (S.pos) { S.zoomHold = 0; setFollow(true); followCamera(false); }
  else map.easeTo({ pitch: m === 'heading' ? 55 : 0, bearing: 0, duration: 600 });
}
function drivePadding() { return { top: Math.round(window.innerHeight * 0.42), bottom: 0, left: 0, right: 0 }; }
function followCamera(instant) {
  if (!S.pos) return;
  const drive = isHeading();
  const target = S.disp || S.pos;
  S.camBusy = true;
  map.easeTo({
    center: target,
    bearing: drive ? S.camHead : 0,
    pitch: drive ? 55 : 0,
    zoom: drive ? autoZoom() : (instant || map.getZoom() < 13.5 ? 16.5 : map.getZoom()),
    padding: drive ? drivePadding() : { top: 0, bottom: 0, left: 0, right: 0 },
    duration: instant ? 0 : 800, essential: true
  });
  map.once('moveend', () => { S.camBusy = false; });
  if (instant) S.camBusy = false;
}
window.addEventListener('resize', () => { if (isHeading() && S.follow) map.setPadding(drivePadding()); });

// radar: rounded-rectangle minimap with a north marker riding the edge
// Hidden on PC, on phones held upright and while on a route: then it must not draw at all (it used to redraw all the time).
let miniOn = false, miniAt = '';
function checkMini() {
  const on = getComputedStyle($('radarBox')).display !== 'none';
  if (on && !miniOn) { miniAt = ''; mini.resize(); mini.getSource('route')?.setData(routeData()); mini.getSource('route-done')?.setData(trailData()); }
  miniOn = on;
}
function syncMini() {
  const following = S.follow && S.disp;
  const c = following ? S.disp : map.getCenter().toArray();
  const brg = isHeading() ? (following ? S.camHead : map.getBearing()) : map.getBearing();
  const mz = clamp(map.getZoom() - 1.4, 3, 16), at = [c[0].toFixed(7), c[1].toFixed(7), brg.toFixed(2), mz.toFixed(3), S.dispHead.toFixed(1), !!S.disp].join();
  if (at === miniAt) return; miniAt = at;
  mini.jumpTo({ center: c, bearing: brg, zoom: mz });
  const r = $('radar'), W = r.clientWidth, H = r.clientHeight;
  const a = toRad(-brg), sx = Math.sin(a), cy = -Math.cos(a);
  const t = Math.min((W / 2 - 10) / (Math.abs(sx) || 1e-6), (H / 2 - 10) / (Math.abs(cy) || 1e-6));
  const n = $('radarN'); n.style.left = (W / 2 + sx * t) + 'px'; n.style.top = (H / 2 + cy * t) + 'px';
  $('radarPlayer').style.transform = `rotate(${following && !isHeading() ? 0 : angDiff(brg, S.dispHead)}deg)`;
  $('radarPlayer').style.visibility = S.disp ? 'visible' : 'hidden';
}

// Google Maps style gestures: while following you, pinch/scroll zooms around your arrow and
// two-finger twist won't spin the map; once you pan away, the map behaves like a normal map.
function setFollow(on) {
  S.follow = on; $('recenter').classList.toggle('on', on); $('recentrePill').hidden = on || !S.pos;
  if (on) {
    map.touchZoomRotate.enable({ around: 'center' }); map.touchZoomRotate.disableRotation();
    map.scrollZoom.enable({ around: 'center' });
  } else {
    map.touchZoomRotate.enable(); map.touchZoomRotate.enableRotation();
    map.scrollZoom.enable();
  }
}
function clearPadding() { map.setPadding({ top: 0, bottom: 0, left: 0, right: 0 }); }
// user gestures: panning stops following; pinch/scroll zoom keeps following at your zoom for 20s
map.on('dragstart', () => setFollow(false));
map.on('rotatestart', e => { if (e.originalEvent) setFollow(false); });
map.on('zoomstart', e => { if (e.originalEvent) S.zoomHold = Date.now() + 20000; });
{
  const box = map.getCanvasContainer(); let tt;
  const down = () => { clearTimeout(tt); S.touching = true; };
  const up = (ms) => () => { clearTimeout(tt); tt = setTimeout(() => { S.touching = false; }, ms); };
  box.addEventListener('pointerdown', down, { passive: true });
  box.addEventListener('touchstart', down, { passive: true });
  ['pointerup', 'pointercancel', 'touchend', 'touchcancel'].forEach(ev => box.addEventListener(ev, up(400), { passive: true }));
  box.addEventListener('wheel', () => { down(); up(500)(); }, { passive: true });
}
$('recenter').addEventListener('click', () => {
  if (!S.pos) { toast('No GPS fix yet'); return; }
  setFollow(true); followCamera(false);
});
setFollow(true);

map.on('moveend', e => { if (e.originalEvent || !S.follow) { store.set(LS_VIEW, { c: map.getCenter().toArray(), z: map.getZoom() }); if (PC || !S.pos) areaLookup(); } });

// ---------- keep the screen on ----------
let wakeLock = null;
async function keepAwake() {
  if (!('wakeLock' in navigator) || document.visibilityState !== 'visible' || wakeLock) return;
  try {
    wakeLock = await navigator.wakeLock.request('screen');
    $('awake').hidden = false; $('awake').classList.add('on');
    wakeLock.addEventListener('release', () => { wakeLock = null; $('awake').classList.remove('on'); });
  } catch {}
}
document.addEventListener('visibilitychange', keepAwake);
document.addEventListener('pointerdown', keepAwake);
keepAwake();
$('awake').addEventListener('click', () => toast(wakeLock ? 'Screen stays on while the map is open' : 'Tap the map to keep the screen on'));

// ---------- area name ----------
let areaT, lastArea = 0, areaAbort;
function areaLookup() {
  clearTimeout(areaT);
  areaT = setTimeout(async () => {
    if (!PC && Date.now() - lastArea < 4000) return;
    lastArea = Date.now();
    const c = (S.pos && !PC) ? S.pos : map.getCenter().toArray();
    // PC explorer: no label when zoomed out to region level (the map's own place names do the job)
    const browsing = PC || !S.pos;
    $('area').hidden = browsing && map.getZoom() < 11;
    if ($('area').hidden) return;
    try {
      areaAbort?.abort(); areaAbort = new AbortController();
      // always "town / nearest road" (or "town / county" when zoomed out)
      const zoomedOut = browsing && map.getZoom() < 13;
      const q = `${PHOTON}/reverse?lon=${c[0]}&lat=${c[1]}&limit=1` + (zoomedOut ? '' : '&layer=street');
      let j = await (await fetch(q, { signal: areaAbort.signal })).json();
      if (!j.features?.length && !zoomedOut) j = await (await fetch(`${PHOTON}/reverse?lon=${c[0]}&lat=${c[1]}&limit=1`, { signal: areaAbort.signal })).json();
      const p = j.features?.[0]?.properties;
      if (!p) return;
      const town = p.district || p.locality || p.city || p.county || p.state || p.name || p.country || 'Unknown';
      const road = p.type === 'street' ? p.name : p.street;
      $('areaName').textContent = town;
      $('areaSub').textContent = (!zoomedOut && road && road !== town) ? road : (p.county && p.county !== town ? p.county : (p.state || p.country || ''));
    } catch {}
  }, 600);
}
let areaAt = null;   // only ask again once we've moved
setInterval(() => { if (S.pos && document.visibilityState === 'visible' && !net.off && (!areaAt || haversine(areaAt, S.pos) > 30)) { areaAt = S.pos; lastArea = 0; areaLookup(); } }, 10000);

// ---------- search ----------
let searchT, searchAbort, results = [], selIdx = -1;
$('search').addEventListener('input', e => {
  clearTimeout(searchT);
  const q = e.target.value.trim();
  if (q.length < 2) { hideResults(); return; }
  searchT = setTimeout(() => doSearch(q), 300);
});
$('search').addEventListener('keydown', e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault(); if (!results.length) return;
    selIdx = (selIdx + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length; paintResults();
  } else if (e.key === 'Enter') { e.preventDefault(); pickResult(selIdx >= 0 ? selIdx : 0); }
  else if (e.key === 'Escape') { hideResults(); e.target.blur(); }
});
// ---------- smart place search: your places, postcodes, nearby first, then the rest of the world ----------
const LS_RECENT = 'vimap.recent.v1';
let recents = store.get(LS_RECENT, []);
function remember(name, ll) {
  if (!name || /^(Waypoint|Dropped pin|Your location)$/.test(name)) return;
  recents = [{ name, ll }, ...recents.filter(r => r.name !== name)].slice(0, 6); store.set(LS_RECENT, recents);
}
const searchCentre = () => (PC || !S.pos) ? map.getCenter().toArray() : S.pos;
const POSTCODE = /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i;
function photonRow(f, houseNo) {
  const p = f.properties;
  let name = p.name || [p.housenumber, p.street].filter(Boolean).join(' ') || p.city || 'Place';
  let note = '';
  // UK house numbers are often unmapped: keep the number they typed, aim at the road
  if (houseNo && p.type === 'street' && !p.housenumber) { name = `${houseNo} ${name}`; note = 'number not mapped, goes to the road'; }
  const sub = [p.street !== name ? p.street : '', p.city || p.county, p.country].filter(Boolean).filter(v => v !== name).join(', ');
  const osm = { N: 'node', W: 'way', R: 'relation' }[p.osm_type];
  return { name, sub: note ? `${sub} · ${note}` : sub, ll: f.geometry.coordinates, osm: osm && p.osm_id ? osm + '/' + p.osm_id : undefined,
    cat: p.osm_key && !['place', 'highway', 'building', 'boundary'].includes(p.osm_key) ? String(p.osm_value || '').replace(/_/g, ' ') : undefined };
}
// named houses ("Rose Cottage", "Bryn Haul LL19 8XX"): Google often misses these, but OpenStreetMap has many as addr:housename
const PC_ANY = /\b([A-Z]{1,2}\d[A-Z\d]?)\s*(\d[A-Z]{2})\b/i;
const reEsc = t => t.replace(/[.*+?^${}()|[\]\\"]/g, '\\$&');
// Nominatim (OpenStreetMap's own address search) knows house names; used only for house-style searches, max 1 request a second
let nomLast = 0;
async function houseSearch(name, c, radius, signal, postcode) {
  const wait = nomLast + 1100 - Date.now(); if (wait > 0) await new Promise(r => setTimeout(r, wait));
  if (signal?.aborted) throw new DOMException('aborted', 'AbortError');
  nomLast = Date.now();
  const dLat = radius / 111000, dLng = dLat / Math.max(0.2, Math.cos(c[1] * Math.PI / 180));
  const vb = [c[0] - dLng, c[1] + dLat, c[0] + dLng, c[1] - dLat].map(v => v.toFixed(4)).join(',');
  const q = postcode ? `${name}, ${postcode}` : name;
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=5&viewbox=${vb}&bounded=1&q=${encodeURIComponent(q)}`;
  const j = await (await fetch(url, { signal })).json();
  const typed = name.trim().replace(/\b\w/g, ch => ch.toUpperCase());
  return (Array.isArray(j) ? j : []).map(x => {
    const a = x.address || {};
    const street = [a.house_number, a.road].filter(Boolean).join(' ');
    const first = (x.display_name || '').split(',')[0].trim();
    const nm = first && first.toLowerCase().includes(name.trim().toLowerCase()) ? first : typed;
    const sub = [nm !== first ? first : '', street, a.village || a.town || a.city || a.suburb, a.postcode].filter(Boolean).join(', ');
    return { name: nm, sub: sub || 'Named house', ll: [+x.lon, +x.lat], kind: 'house' };
  }).sort((p1, p2) => haversine(c, p1.ll) - haversine(c, p2.ll));
}
async function searchPlaces(q, signal) {
  const c = searchCentre(), out = [], ql = q.toLowerCase();
  for (const b of S.blips) if (b.name.toLowerCase().includes(ql)) out.push({ name: b.name, sub: 'Your blip', ll: b.ll, kind: 'blip' });
  for (const r of recents) if (r.name.toLowerCase().includes(ql) && !out.some(o => o.name === r.name)) out.push({ ...r, sub: 'Recent', kind: 'recent' });
  if (POSTCODE.test(q.trim())) {
    try {
      const j = await (await fetch('https://api.postcodes.io/postcodes/' + encodeURIComponent(q.trim()), { signal })).json();
      if (j.result) out.push({ name: j.result.postcode, sub: [j.result.admin_ward, j.result.admin_district].filter(Boolean).join(', '), ll: [j.result.longitude, j.result.latitude], kind: 'postcode' });
    } catch (e) { if (e.name === 'AbortError') throw e; }
  }
  // a house name with a postcode: search for the name inside that postcode area
  const pcm = q.match(PC_ANY), rest = pcm ? q.replace(pcm[0], '').replace(/[,\s]+$|^[,\s]+/g, '').trim() : '';
  let houseP = null;
  if (pcm && rest && !/^\d/.test(rest)) {
    houseP = (async () => {
      try {
        const j = await (await fetch('https://api.postcodes.io/postcodes/' + encodeURIComponent(pcm[1] + ' ' + pcm[2]), { signal })).json();
        if (!j.result) return [];
        const pll = [j.result.longitude, j.result.latitude];
        const found = await houseSearch(rest, pll, 3000, signal, j.result.postcode);
        return found.length ? found : [{ name: `${rest}, ${j.result.postcode}`, sub: 'House not on the map. Goes to the postcode, ask locally or call', ll: pll, kind: 'postcode' }];
      } catch (e) { if (e.name === 'AbortError') throw e; return []; }
    })();
  } else if (!/\d/.test(q) && q.trim().length >= 4) {
    houseP = new Promise(r => setTimeout(r, 900)).then(() => houseSearch(q.trim(), c, 15000, signal)).catch(e => { if (e.name === 'AbortError') throw e; return []; });
  }
  houseP?.catch(() => {});   // typing on cancels it: not an error
  const houseNo = (q.match(/^\s*(\d+[a-z]?)\s+\D/i) || [])[1];
  const dLat = 0.45, dLng = 0.45 / Math.max(0.2, Math.cos(c[1] * Math.PI / 180));
  const bbox = [c[0] - dLng, c[1] - dLat, c[0] + dLng, c[1] + dLat].map(v => v.toFixed(4)).join(',');
  let failed = 0; const down = e => { if (e.name === 'AbortError') throw e; failed++; return { features: [] }; };
  const [near, far] = await Promise.all([
    fetch(`${PHOTON}/api/?q=${encodeURIComponent(q)}&limit=10&bbox=${bbox}`, { signal }).then(r => r.json()).catch(down),
    fetch(`${PHOTON}/api/?q=${encodeURIComponent(q)}&limit=8&lon=${c[0]}&lat=${c[1]}`, { signal }).then(r => r.json()).catch(down)
  ]);
  if (houseP) {
    const addH = (list, hs) => { let n = 0; for (const h of hs.slice(0, 4)) if (!list.some(o => o.name === h.name && haversine(o.ll, h.ll) < 50)) { list.splice(n++, 0, h); } return n; };
    const hs = await Promise.race([houseP, new Promise(r => setTimeout(() => r(null), pcm ? 8000 : 1800))]);
    if (hs) addH(out, hs);
    else houseP.then(late => {              // slow map server: add named houses when they arrive
      if (signal.aborted || !late?.length || !$('results').classList.contains('show')) return;
      if (addH(results, late)) { results = results.slice(0, 10); paintResults(); }
    }).catch(() => {});
  }
  // nearby: closest first
  const local = (near.features || []).map(f => photonRow(f, houseNo)).sort((a, b) => haversine(c, a.ll) - haversine(c, b.ll));
  const world = (far.features || []).map(f => photonRow(f, houseNo));
  for (const r of [...local, ...world]) {
    if (!out.some(o => o.name === r.name && haversine(o.ll, r.ll) < 1500)) out.push(r);
  }
  if (!out.length && failed === 2) throw new Error('search down');   // no signal or server down: say so rather than "No results"
  return out.slice(0, 8);
}
function quickList(withMine) {
  const l = [];
  if (withMine) l.push({ name: 'Your location', sub: S.pos ? 'GPS' : 'Uses your device location', kind: 'mine' });
  for (const b of S.blips) l.push({ name: b.name, sub: 'Your blip', ll: b.ll, kind: 'blip' });
  for (const r of recents) if (!l.some(o => o.name === r.name)) l.push({ ...r, sub: 'Recent', kind: 'recent' });
  return l.slice(0, 10);
}
const resultHtml = (r, i, on) => {
  const d = r.ll && (S.pos || PC) ? `${fmtDist(haversine(searchCentre(), r.ll))} · ` : '';
  const tag = r.kind === 'blip' ? '<i class="rt b">Blip</i>' : r.kind === 'recent' ? '<i class="rt">Recent</i>' : r.kind === 'mine' ? '<i class="rt m">GPS</i>' : r.kind === 'postcode' ? '<i class="rt">Postcode</i>' : r.kind === 'house' ? '<i class="rt b">House</i>' : '';
  return `<li data-i="${i}" class="${on ? 'on' : ''}">${tag}${esc(r.name)}<small>${esc(r.kind === 'mine' ? r.sub : d + (r.sub || ''))}</small></li>`;
};
async function doSearch(q) {
  try {
    searchAbort?.abort(); searchAbort = new AbortController();
    results = await searchPlaces(q, searchAbort.signal);
    selIdx = -1; paintResults();
  } catch (err) { if (err.name === 'AbortError') return; results = []; $('results').innerHTML = '<li><small>Search needs a connection. Try again when you have signal.</small></li>'; $('results').classList.add('show'); }
}
function paintResults() {
  const ul = $('results');
  if (!results.length) { ul.innerHTML = '<li><small>No results</small></li>'; ul.classList.add('show'); return; }
  ul.innerHTML = results.map((r, i) => resultHtml(r, i, i === selIdx)).join('');
  ul.classList.add('show');
}
// show your blips + recent places as soon as the search box is tapped
$('search').addEventListener('focus', () => {
  if ($('search').value.trim().length >= 2) return;
  results = quickList(false); selIdx = -1; if (results.length) paintResults();
});
$('results').addEventListener('click', e => { const li = e.target.closest('li[data-i]'); if (li) pickResult(+li.dataset.i); });
function pickResult(i) {
  const r = results[i]; if (!r) return;
  hideResults(); $('search').value = r.name; $('search').blur();
  if (r.kind === 'mine') { setDest(r.ll, r.name); return; }
  remember(r.name, r.ll);
  if (window.viPlace) window.viPlace.open({ name: r.name, sub: r.sub, ll: r.ll, kind: r.kind || 'search', osm: r.osm, cat: r.cat });
  else setDest(r.ll, r.name);
}
function hideResults(keepChip) { $('results').classList.remove('show'); if (!keepChip) document.querySelectorAll('#chips button.on').forEach(b => b.classList.remove('on')); }
// close the list when pressing elsewhere, but not on the map (a drag is just panning) or the chips (they toggle themselves)
document.addEventListener('pointerdown', e => { if (!e.target.closest('#searchWrap,#chips,#map,#placeSheet')) hideResults(); });
// a tap on empty map (not a drag) closes the list and turns the chip off
['movestart', 'wheel', 'dragstart', 'zoomstart', 'rotatestart', 'pitchstart'].forEach(ev => map.on(ev, e => { if (e.originalEvent && !$('ctx').hidden) $('ctx').hidden = true; }));
// gentler mouse rotation (MapLibre default is 0.8 degrees per pixel, which spins a lot for small movements)
try {
  const mr = map.dragRotate && map.dragRotate._mouseRotate;
  if (mr && typeof mr._moveFunction === 'function') mr._moveFunction = (a, b) => ({ bearingDelta: (b.x - a.x) * 0.35 });
} catch {}
map.getCanvasContainer().addEventListener('wheel', () => { if (!$('ctx').hidden) $('ctx').hidden = true; }, { passive: true });   // drag/zoom closes the right-click menu
map.on('click', e => { if (!window.viFind || !window.viFind(e.point)) hideResults(); });

// ---------- routing ----------
async function setDest(ll, name, keepStops) {
  if (S.addingStop && S.dest) { addStop(ll, name); return; }
  // changing where you're going keeps your stops (X clears them); drop any stop that is the new destination
  S.stops = keepStops ? S.stops : S.stops.filter(st => haversine(st.ll, ll) > 4);
  S.addingStop = false; document.body.classList.remove('addStop');
  window.viFx?.('waypoint');
  S.dest = { ll, name: name || 'Waypoint' };
  S.route = null; drawRoute(); renderStops();
  wpMini.setLngLat(ll).addTo(mini); markDestBlips();   // adds the waypoint dot, or a ring if it is one of your blips
  renderWp();
  if (PC) {
    openDirections();
    if (!S.from && !S.pos) { renderDirections(); map.flyTo({ center: ll, zoom: 15 }); return; }
    await route();
    if (S.route) fitRoute();
    return;
  }
  if (!S.pos) {
    toast('Waypoint set. Route starts once GPS locks on.');
    setFollow(false); map.flyTo({ center: ll, zoom: 15, padding: { top: 0, bottom: 0, left: 0, right: 0 } });
    return;
  }
  await previewRoute();
}
// phone: work out the route and show it with START, times and other routes
async function previewRoute() {
  S.navActive = false; S.trail = []; document.body.classList.add('preview'); window.viNavChange?.();
  await route();
  if (S.route) {
    setFollow(false); clearPadding();
    const bb = S.route.coords.reduce((b, c) => b.extend(c), new maplibregl.LngLatBounds(S.route.coords[0], S.route.coords[0]));
    map.fitBounds(bb, { padding: { top: 120, bottom: 220, left: 50, right: 50 }, pitch: 0, bearing: 0, duration: 1000, maxZoom: 16 });
  }
}
// ---------- extra stops ----------
// S.stops are visited in order before S.dest. Each leg of the route gets its own colour.
const MAX_STOPS = 8;
function addStop(ll, name) {
  S.addingStop = false; document.body.classList.remove('addStop');
  if (S.stops.length >= MAX_STOPS) { renderStops(); toast(`Up to ${MAX_STOPS} stops`); return; }
  S.stops.push({ ll, name: name || 'Stop' }); window.viFx?.('waypoint');
  toast(`Stop added: ${name || 'Stop'}`);
  renderStops(); rerouteStops();
}
function removeStop(i) {
  S.stops.splice(i, 1); window.viFx?.('clear'); renderStops(); rerouteStops();
}
const MV_ICON = { up: 'M11 20V8.8l-4.6 4.6L5 12l7-7 7 7-1.4 1.4L13 8.8V20z', down: 'M13 4v11.2l4.6-4.6L19 12l-7 7-7-7 1.4-1.4 4.6 4.6V4z',
  left: 'M15.4 5.4L14 4l-8 8 8 8 1.4-1.4L8.8 12z', right: 'M8.6 5.4L10 4l8 8-8 8-1.4-1.4 6.6-6.6z' };
const mvSvg = k => `<svg viewBox="0 0 24 24" width="18" height="18"><path d="${MV_ICON[k]}" fill="currentColor"/></svg>`;
// Reorder: a stop moves one place earlier or later; moving the last stop later swaps it with the destination
function moveStop(i, d) {
  if (!S.dest) return;
  const all = [...S.stops, { ll: S.dest.ll, name: S.dest.name }], j = i + d;
  if (i < 0 || j < 0 || j >= all.length) return;
  cancelAddStop();   // or making the last stop the destination would add it as another stop
  [all[i], all[j]] = [all[j], all[i]];
  const last = all.pop(); S.stops = all; window.viFx?.('select');
  if (last.ll !== S.dest.ll) setDest(last.ll, last.name, true);
  else { renderStops(); rerouteStops(); }
}
// Best order: Valhalla works out the quickest order for the stops; start and destination stay put
async function bestOrder() {
  const origin = (PC && S.from) ? S.from.ll : S.pos;
  if (!S.dest || !origin || S.stops.length < 2) return;
  toast('Working out the best order...');
  try {
    const q = { locations: [origin, ...S.stops.map(s => s.ll), S.dest.ll].map(p => ({ lon: +p[0].toFixed(6), lat: +p[1].toFixed(6) })), costing: 'auto', directions_type: 'none' };
    const j = await (await fetch(`${VALHALLA.replace(/route$/, 'optimized_route')}?json=${encodeURIComponent(JSON.stringify(q))}`)).json();
    const order = (j.trip?.locations || []).map(l => l.original_index).slice(1, -1);
    if (order.length !== S.stops.length || order.some(k => !(k >= 1 && k <= S.stops.length))) throw new Error('bad order');
    const same = order.every((k, n) => k === n + 1);
    if (same) { toast('Your stops are already in the best order.'); return; }
    S.stops = order.map(k => S.stops[k - 1]); window.viFx?.('select');
    renderStops(); rerouteStops(); toast('Stops put in the quickest order.');
  } catch (e) { toast('Could not work out the order. Try again in a moment.'); }
}
function rerouteStops() {
  if (!S.dest) return;
  route().then(() => { if (S.route && (PC || !S.navActive)) fitRoute(); });
}
function beginAddStop() {
  if (!S.dest) return;
  S.addingStop = true; document.body.classList.add('addStop');
  if (PC) { renderDirStops(); setTimeout(() => $('dirStopIn')?.focus(), 30); return; }
  paintStopBar();
  $('search').placeholder = 'Search for a stop';
  document.body.classList.add('searching'); $('search').focus();   // the search box is hidden while routing until the sheet opens
}
function cancelAddStop() {
  if (!S.addingStop) return;
  S.addingStop = false; document.body.classList.remove('addStop'); $('search').placeholder = 'Search anywhere';
  paintStopBar(); if (PC) renderDirStops();
}
// phone: a row of stops above the travel modes in the route preview
const stopBar = document.createElement('div'); stopBar.id = 'stopBar'; document.body.appendChild(stopBar);
function paintStopBar() {
  if (PC) return;
  const t = T();
  stopBar.innerHTML = (S.stops.length >= 2 && !S.addingStop ? '<button class="stopAdd" data-best="1">Best order</button>' : '') + S.stops.map((st, i) => `<span class="stopChip"><i style="background:${legColour(i, t)}">${i + 1}</i><b>${esc(st.name)}</b>` +
      (i ? `<button data-mv="${i}" data-d="-1" class="mv" aria-label="Move earlier">${mvSvg('left')}</button>` : '') +
      `<button data-mv="${i}" data-d="1" class="mv" aria-label="${i === S.stops.length - 1 ? 'Make this the destination' : 'Move later'}">${mvSvg('right')}</button>` +
      `<button data-rm="${i}" aria-label="Remove stop">&#10005;</button></span>`).join('') +
    (S.addingStop ? '<span class="stopHint">Search or tap a place for the stop</span><button class="stopAdd" data-cancel="1">Cancel</button>'
      : `<button class="stopAdd" data-add="1">+ ${S.stops.length ? 'Stop' : 'Add stop'}</button>`);
  if (!S.addingStop) $('search').placeholder = 'Search anywhere';
}
stopBar.addEventListener('click', e => {
  const rm = e.target.closest('[data-rm]'); if (rm) { removeStop(+rm.dataset.rm); return; }
  const mv = e.target.closest('[data-mv]'); if (mv) { moveStop(+mv.dataset.mv, +mv.dataset.d); return; }
  if (e.target.closest('[data-best]')) { bestOrder(); return; }
  if (e.target.closest('[data-add]')) beginAddStop();
  if (e.target.closest('[data-cancel]')) cancelAddStop();
});
// phone: start turn-by-turn after the preview
function startNav() {
  if (!S.route) return;
  S.navActive = true; S.alts = null; S.trail = []; trimAt = null; drawRoute(); document.body.classList.remove('preview'); window.viNavChange?.();
  // face along the route straight away: parked phones may not send another GPS fix until you move
  const pr = S.pos && S.profile !== 'foot' && projectOnRoute(S.pos);
  if (pr && pr.d < 35) { S.heading = S.dispHead = S.camHead = routeBrg(S.route.coords, pr, 15); S.courseAt = Date.now(); }
  window.viFx?.('select'); S.zoomHold = 0; setCamMode('heading');
  corridor(S.route);
}
// times for every travel mode (shown on the mode buttons)
let timesAbort;
async function modeTimes() {
  const origin = (PC && S.from) ? S.from.ll : S.pos;
  document.querySelectorAll('.modeSeg').forEach(el => paintModeSeg(el, {}));
  if (!S.dest || !origin) return;
  timesAbort?.abort(); timesAbort = new AbortController();
  const t = {};
  const pts = [origin, ...S.stops.map(s => s.ll), S.dest.ll].map(p => `${p[0]},${p[1]}`).join(';');
  const ll = [origin, ...S.stops.map(s => s.ll), S.dest.ll];
  await Promise.all(MODES.map(([m]) => (m === 'car' ? carRoute(ll, { overview: false, signal: timesAbort.signal })
    : fetch(`${ROUTERS[m]}${pts}?overview=false`, { signal: timesAbort.signal }).then(r => r.json()))
    .then(j => { if (j.routes?.[0]) t[m] = j.routes[0].duration; }).catch(() => {})));
  if (S.route) t[S.profile] = S.route.dur;   // the chosen mode shows the time of the route on screen
  document.querySelectorAll('.modeSeg').forEach(el => paintModeSeg(el, t));
}
function paintModeSeg(el, t) {
  el.innerHTML = MODES.map(([m, l]) => `<button data-m="${m}" class="${m === S.profile ? 'on' : ''}" title="${l}">${modeSvg(m)}<span>${t[m] != null ? fmtTime(t[m]) : l}</span></button>`).join('');
}
function setProfile(m) {
  if (!ROUTERS[m] || m === S.profile) return;
  S.profile = m; window.viFx?.('select');
  document.querySelectorAll('.modeSeg button').forEach(b => b.classList.toggle('on', b.dataset.m === m));
  $('profileBtn').innerHTML = modeSvg(m);
  if (S.dest) route().then(() => { if (S.route && (PC || !S.navActive)) fitRoute(); });
  if (PC) renderDirections();
}
document.addEventListener('click', e => { const b = e.target.closest('.modeSeg button[data-m]'); if (b) setProfile(b.dataset.m); });
let routeAbort;
async function route() {
  const origin = (PC && S.from) ? S.from.ll : S.pos;
  if (!S.dest || !origin) return;
  routeAbort?.abort(); const ctl = routeAbort = new AbortController();
  let timedOut = false; const tm = setTimeout(() => { timedOut = true; ctl.abort(); }, 16000);   // room for Valhalla to time out (6 s) and OSRM to answer
  S.routing = true;
  try {
    // tell the router which way we're facing so it doesn't send us into a U-turn
    const moving = !PC && S.navActive && S.profile !== 'foot' && S.speed > 2;
    const brg = moving ? `&bearings=${Math.round(S.heading)},60` + ';'.repeat(S.stops.length + 1) : '';
    const alts = !S.stops.length ? '&alternatives=3' : '';   // the router only gives alternatives for a single leg; reroutes ask too so we can pick the main-road one
    const pts = [origin, ...S.stops.map(s => s.ll), S.dest.ll].map(p => `${p[0]},${p[1]}`).join(';');
    const url = `${ROUTERS[S.profile]}${pts}?overview=full&geometries=geojson&steps=true${alts}${brg}`;
    const j = S.profile === 'car'
      ? await carRoute([origin, ...S.stops.map(s => s.ll), S.dest.ll], { alts: true, heading: moving ? S.heading : null, signal: ctl.signal, fallback: url })
      : await (await fetch(url, { signal: ctl.signal })).json();
    if (ctl.signal.aborted || !S.dest) return;   // route cleared or changed while we waited
    setOffline(false); S.routedAt = origin;
    if (j.code !== 'Ok' || !j.routes?.length) { S.retryAt = Date.now() + 60000; if (!S.route) toast('No route found to there.'); return; }
    const mk = rt => ({ coords: rt.geometry.coordinates, dist: rt.distance, dur: rt.duration,
      steps: rt.legs.flatMap((l, li) => l.steps.map(st => Object.assign(st, { leg: li }))),
      legs: rt.legs.map(l => ({ dur: l.duration, dist: l.distance, coords: l.steps.flatMap((st, k) => (st.geometry?.coordinates || []).slice(k ? 1 : 0)) })) });
    const all = mainRoadsFirst(j.routes.slice(0, 3).map(mk));
    if (!S.navActive) { S.alts = all; S.altIdx = 0; } else S.alts = null;
    S.route = all[0];
    S.stepIdx = 0; S.offCount = 0; S.lastReroute = Date.now(); S.snap = null;   // the old snap points into the previous route's coordinates
    drawRoute(); if (PC) renderDirections(); else progress();
    if (PC || !S.navActive) modeTimes(); else corridor(S.route);
  } catch (e) {
    if (ctl.signal.aborted && !timedOut) return;   // replaced by a newer request, or cleared
    S.retryAt = Date.now() + 8000; S.routedAt = null;
    // no signal at all: the banner says so and the reroute waits for signal; otherwise it's the router
    if (await probe()) { if (e.name !== 'AbortError' || !S.route) toast('Routing server slow. Retrying...'); }
    else if (!S.route) toast('No signal. Try again when you have data.');
  }
  finally { clearTimeout(tm); if (routeAbort === ctl) S.routing = false; }
}
// Car route from Valhalla in OSRM format; any failure (server down, no route, bad answer) asks OSRM instead.
async function carRoute(ll, { alts = false, heading = null, overview = true, signal, fallback, closed, valhallaOnly } = {}) {
  if (closed === undefined) closed = await closuresNear(ll, signal);
  // With stops, Valhalla only gives one route. Ask for each leg on its own (with alternatives)
  // and put the legs back together, so stops get route choices and the main-roads ranking too.
  if (alts && ll.length > 2) {
    try {
      const legs = await Promise.all(ll.slice(1).map((p, i) => carRoute([ll[i], p], { alts: true, heading: i ? null : heading, signal, closed, valhallaOnly: true })));
      if (legs.every(j => j?.code === 'Ok' && j.routes?.length)) return { code: 'Ok', routes: joinLegs(legs) };
    } catch (e) { if (e.name === 'AbortError') throw e; }
  }
  const q = {
    locations: ll.map((p, i) => Object.assign({ lon: +p[0].toFixed(6), lat: +p[1].toFixed(6) }, i === 0 && heading != null ? { heading: Math.round(heading), heading_tolerance: 60 } : {})),
    costing: 'auto', format: 'osrm', shape_format: 'geojson', units: 'kilometers',
    alternates: alts && ll.length === 2 ? 2 : 0, banner_instructions: false, voice_instructions: false
  };
  // Settings > Navigation preferences. 0 = avoid strongly but still allowed if there is no other way.
  const o = window.viRouteOpts?.() || {}, co = {};
  if (o.tolls) co.use_tolls = 0;
  if (o.motorways) co.use_highways = 0;
  if (o.ferries) co.use_ferry = 0;
  if (o.unpaved) co.exclude_unpaved = true;
  if (o.lanes) Object.assign(co, { use_living_streets: 0, use_tracks: 0, service_penalty: 60 });
  if (Object.keys(co).length) q.costing_options = { auto: co };
  if (closed?.length) q.exclude_locations = closed;   // points on closed roads (TomTom, Settings)
  if (!overview) Object.assign(q, { directions_type: 'none' });
  // a server that hangs counts as down too: give it 6 seconds, then ask OSRM
  const vc = new AbortController(), stop = () => vc.abort(), vt = setTimeout(stop, 6000);
  signal?.addEventListener('abort', stop); if (signal?.aborted) stop();
  try {
    const j = await (await fetch(`${VALHALLA}?json=${encodeURIComponent(JSON.stringify(q))}`, { signal: vc.signal })).json();
    if (j.code === 'Ok' && j.routes?.length) { j.routes.forEach(fixValhalla); return j; }
  } catch (e) { if (signal?.aborted) throw e; }
  finally { clearTimeout(vt); signal?.removeEventListener('abort', stop); }
  if (valhallaOnly) return null;
  const url = fallback || `${ROUTERS.car}${ll.map(p => `${p[0]},${p[1]}`).join(';')}?` + (overview ? 'overview=full&geometries=geojson&steps=true' : 'overview=false');
  return (await fetch(url, { signal })).json();
}
// ---------- road closures (optional) ----------
// With a free TomTom key in Settings, each car route first asks TomTom for roads closed right now
// around the trip, and Valhalla is told to keep off them. OSM-tagged closures are always obeyed.
const TT_CLOSED = 8;   // TomTom iconCategory: road closed
const closeCache = new Map();
S.closures = [];
function closureData() {
  return { type: 'FeatureCollection', features: (S.route && S.closures || []).map(c => ({ type: 'Feature', geometry: { type: 'LineString', coordinates: c.line }, properties: { d: c.desc } })) };
}
function ttUsage(add = 0) {   // free tier is 2,500 incident requests a month; stop at 2,400
  const m = new Date().toISOString().slice(0, 7), u = store.get('vimap.ttuse.v1', {});
  const n = (u.m === m ? u.n : 0) + add; if (add) store.set('vimap.ttuse.v1', { m, n }); return n;
}
async function closuresNear(ll, signal) {
  const key = window.viRouteOpts?.().tomtom;
  const done = list => { S.closures = list; map.getSource('closures')?.setData(closureData()); return list.flatMap(c => c.pts).slice(0, 50); };
  if (!key) return done([]);
  // the trip's box plus about 2 km, snapped to a 0.05 degree grid so nearby trips share a lookup
  const g = 0.05, lon = ll.map(p => p[0]), lat = ll.map(p => p[1]);
  const bb = [Math.floor((Math.min(...lon) - 0.03) / g) * g, Math.floor((Math.min(...lat) - 0.02) / g) * g,
    Math.ceil((Math.max(...lon) + 0.03) / g) * g, Math.ceil((Math.max(...lat) + 0.02) / g) * g].map(v => +v.toFixed(2));
  const km2 = (bb[2] - bb[0]) * 111 * Math.cos(bb[1] * Math.PI / 180) * (bb[3] - bb[1]) * 111;
  if (km2 > 9500) return done([]);   // TomTom's limit is 10,000 km2 a request; long trips go without
  const ck = bb.join(), hit = closeCache.get(ck);
  if (hit && Date.now() - hit.t < 10 * 60e3) return done(hit.list);
  if (ttUsage() >= 2400) return done(hit?.list || []);
  if (inflight.has(ck)) { try { return done(await inflight.get(ck)); } catch { return done(hit?.list || []); } }
  const p = fetchClosures(key, ck, signal, hit); inflight.set(ck, p);
  try { return done(await p); } finally { inflight.delete(ck); }
}
const inflight = new Map();
async function fetchClosures(key, ck, signal, hit) {
  const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 4000);
  const stop = () => ctl.abort(); signal?.addEventListener('abort', stop);
  try {
    const fields = '{incidents{type,geometry{type,coordinates},properties{iconCategory,events{description},from,to}}}';
    const url = `https://api.tomtom.com/traffic/services/5/incidentDetails?key=${encodeURIComponent(key)}&bbox=${ck}&fields=${encodeURIComponent(fields)}&language=en-GB&categoryFilter=${TT_CLOSED}&timeValidityFilter=present`;
    const r = await fetch(url, { signal: ctl.signal }); ttUsage(1);
    if (!r.ok) throw new Error('tomtom ' + r.status);
    const j = await r.json();
    const list = (j.incidents || []).filter(f => f.properties?.iconCategory === TT_CLOSED).map(f => {
      const c = f.geometry?.type === 'LineString' ? f.geometry.coordinates : f.geometry?.type === 'Point' ? [f.geometry.coordinates, f.geometry.coordinates] : [];
      return { line: c, desc: [f.properties.events?.[0]?.description || 'Road closed', f.properties.from && f.properties.to ? `${f.properties.from} to ${f.properties.to}` : ''].filter(Boolean).join(': '), pts: closedPts(c) };
    }).filter(c => c.line.length);
    closeCache.set(ck, { t: Date.now(), list });
    return list;
  } catch (e) {
    if (signal?.aborted) throw e;
    return hit?.list || [];   // TomTom down or slow: route without it
  } finally { clearTimeout(tm); signal?.removeEventListener('abort', stop); }
}
// points along a closed road for Valhalla to avoid: one every 60 m, keeping clear of the ends so a
// side street at the junction isn't blocked too. A very short closure gets its middle point.
function closedPts(c) {
  const out = []; let total = 0;
  for (let i = 1; i < c.length; i++) total += haversine(c[i - 1], c[i]);
  if (total < 1) return c.length ? [{ lon: c[0][0], lat: c[0][1] }] : [];
  const marks = []; if (total < 70) marks.push(total / 2); else for (let d = 30; d <= total - 30; d += 60) marks.push(d);
  let run = 0, m = 0;
  for (let i = 1; i < c.length && m < marks.length; i++) {
    const seg = haversine(c[i - 1], c[i]);
    while (m < marks.length && marks[m] <= run + seg) {
      const f = seg ? (marks[m] - run) / seg : 0;
      out.push({ lon: +(c[i - 1][0] + (c[i][0] - c[i - 1][0]) * f).toFixed(6), lat: +(c[i - 1][1] + (c[i][1] - c[i - 1][1]) * f).toFixed(6) }); m++;
    }
    run += seg;
  }
  return out.length ? out : [{ lon: c[Math.floor(c.length / 2)][0], lat: c[Math.floor(c.length / 2)][1] }];
}
// Stops: put per-leg routes back together. Up to 3 whole routes: each leg's best by the main-roads
// ranking, each leg's first choice (fastest), then each leg's 2nd and 3rd choices.
function joinLegs(legs) {
  const cost = avoidLanes() ? LANE_COST * 4 : LANE_COST;
  const mainBest = legs.map(j => j.routes.reduce((b, r, k) => {
    const sc = r.duration + minorDist({ steps: r.legs[0].steps }) * cost;
    return sc < b.sc ? { k, sc } : b; }, { k: 0, sc: Infinity }).k);
  const seen = new Set(), out = [];
  for (const ks of [mainBest, legs.map(() => 0), legs.map(() => 1), legs.map(() => 2)]) {
    const rs = ks.map((k, i) => legs[i].routes[Math.min(k, legs[i].routes.length - 1)]);
    const key = rs.map((r, i) => legs[i].routes.indexOf(r)).join();
    if (seen.has(key)) continue; seen.add(key);
    out.push({ duration: rs.reduce((a, r) => a + r.duration, 0), distance: rs.reduce((a, r) => a + r.distance, 0),
      geometry: { type: 'LineString', coordinates: rs.flatMap((r, i) => r.geometry.coordinates.slice(i ? 1 : 0)) },
      legs: rs.map(r => r.legs[0]) });
  }
  return out.slice(0, 3);
}
// Valhalla splits a roundabout into "enter" and "exit roundabout" steps; OSRM (which the
// rest of the app expects) gives one step from the entry to the exit road. Also keep only the
// first of several names ("Ffordd Isa; Isa Road"), as OSRM does.
function fixValhalla(rt) {
  rt.legs?.forEach(l => {
    const out = [];
    for (const st of l.steps || []) {
      if (st.name) st.name = st.name.split(';')[0].trim();
      const prev = out[out.length - 1];
      if (st.maneuver?.type === 'exit roundabout' && prev && /roundabout|rotary/.test(prev.maneuver?.type)) {
        prev.distance += st.distance; prev.duration += st.duration; prev.weight = (prev.weight || 0) + (st.weight || 0);
        prev.ring = (prev.intersections || []).length; prev.exitAt = st.maneuver.location;   // where the ring ends (lanes.js)
        prev.name = st.name; prev.ref = st.ref; prev.maneuver.bearing_after = st.maneuver.bearing_after;
        if (prev.geometry?.coordinates && st.geometry?.coordinates) prev.geometry.coordinates.push(...st.geometry.coordinates.slice(1));
        prev.intersections = [...(prev.intersections || []), ...(st.intersections || [])];
        continue;
      }
      out.push(st);
    }
    l.steps = out;
  });
  return rt;
}
// The router happily saves a minute down country lanes. Drivers would rather stay on the
// numbered roads (A/B roads, motorways), so the default is the route with the least distance
// on unnumbered roads, as long as it isn't much slower. The others stay as alternatives.
const LANE_COST = 0.05;   // seconds added per metre of unnumbered road when ranking (about 50 s a km)
const avoidLanes = () => !!window.viRouteOpts?.().lanes;   // Settings "Avoid back lanes": rank much harder
function minorDist(r) {
  // skip the first and last steps: getting out of and into the street at each end is the same on every route
  return r.steps.slice(1, -1).reduce((d, st) => d + (st.ref || /roundabout|rotary/.test(st.maneuver?.type) ? 0 : st.distance), 0);
}
function mainRoadsFirst(rs) {
  if (rs.length < 2 || S.profile !== 'car') return rs;
  const fastest = Math.min(...rs.map(r => r.dur));
  rs.forEach(r => { r.lanes = minorDist(r); });
  const hard = avoidLanes(), cost = hard ? LANE_COST * 4 : LANE_COST;
  const ok = rs.filter(r => r.dur <= fastest * (hard ? 1.5 : 1.25) + (hard ? 180 : 60));   // never default to anything much slower
  const best = ok.reduce((a, b) => (b.dur + b.lanes * cost < a.dur + a.lanes * cost ? b : a));
  const leastLanes = Math.min(...rs.map(r => r.lanes));
  rs.forEach(r => { r.main = rs.length > 1 && r.lanes === leastLanes && r.lanes < Math.max(...rs.map(x => x.lanes)) - 500; });
  return [best, ...rs.filter(r => r !== best)];
}
// While driving, the bright line only shows what's still ahead: it starts at the arrow,
// and the part you've driven is left to the faded trail underneath.
function ahead(C) {
  if (!S.navActive || !S.disp || C.length < 2) return C;
  const pr = nearRoute(C, S.disp, S.snap?.i);
  return [pr.pt, ...C.slice(pr.i + 1)];
}
function routeData() {
  if (!S.route) return { type: 'FeatureCollection', features: [] };
  const legs = S.route.legs?.length > 1 ? S.route.legs.filter(l => l.coords.length > 1) : null;
  const first = legs ? legs[0] : null;
  return { type: 'FeatureCollection', features: legs
    ? legs.map((l, i) => ({ type: 'Feature', geometry: { type: 'LineString', coordinates: l === first ? ahead(l.coords) : l.coords }, properties: { leg: S.route.legs.indexOf(l), c: legColour(S.route.legs.indexOf(l), T(), S.route.legs.length) } })).reverse()   // first leg drawn on top
    : [{ type: 'Feature', geometry: { type: 'LineString', coordinates: ahead(S.route.coords) }, properties: { leg: 0 } }] };
}
function trailData() {
  const c = S.trail.length && S.disp ? [...S.trail, S.disp] : S.trail;
  return { type: 'FeatureCollection', features: c.length > 1 ? [{ type: 'Feature', geometry: { type: 'LineString', coordinates: c }, properties: {} }] : [] };
}
// called a few times a second from the animation loop while navigating
let trimAt = null;
function trimRoute() {
  if (!S.navActive || !S.route || !S.disp) return;
  if (trimAt && haversine(trimAt, S.disp) < 2) return;
  trimAt = S.disp;
  const last = S.trail[S.trail.length - 1];
  if (!last || haversine(last, S.disp) > 5) {
    S.trail.push(S.disp);
    if (S.trail.length > 4000) S.trail = S.trail.filter((p, i) => i % 2 === 0 || i > 2000);   // thin out the oldest half on very long trips
  }
  const d = routeData(), t = trailData();
  for (const m of miniOn ? [map, mini] : [map]) { m.getSource('route')?.setData(d); m.getSource('route-done')?.setData(t); }
  placeBubbles();
}
function altData() {
  const f = (S.alts || []).map((r, i) => i === S.altIdx ? null : { type: 'Feature', geometry: { type: 'LineString', coordinates: r.coords }, properties: { i, t: fmtTime(r.dur) } }).filter(Boolean);
  return { type: 'FeatureCollection', features: S.route && !S.navActive ? f : [] };
}
function pickAlt(i) {
  if (!S.alts?.[i] || i === S.altIdx) return;
  S.altIdx = i; S.route = S.alts[i]; S.stepIdx = 0; S.snap = null; window.viFx?.('select');
  drawRoute(); if (PC) renderDirections(); else progress(); paintAlts();
}
function paintAlts() {
  const box = $(PC ? 'altListPc' : 'altList'); if (!box) return;
  const a = S.alts || [];
  box.hidden = a.length < 2 || S.navActive || !S.route;
  const best = Math.min(...a.map(r => r.dur));
  box.innerHTML = a.map((r, i) => `<button data-alt="${i}" class="${i === S.altIdx ? 'on' : ''}"><b>${esc(fmtTime(r.dur))}</b><small>${esc(fmtDist(r.dist))}${r.dur === best ? ' · fastest' : r.dur - best < 30 ? ' · same time' : ' · +' + esc(fmtTime(r.dur - best))}${r.main ? ' · main roads' : ''}</small></button>`).join('');
}
document.addEventListener('click', e => { const b = e.target.closest('[data-alt]'); if (b) pickAlt(+b.dataset.alt); });
function drawRoute() {
  map.getSource('route-alts')?.setData(altData()); map.getSource('closures')?.setData(closureData()); paintAlts();
  const d = routeData();
  const t = trailData();
  [map, mini].forEach(m => { m.getSource('route')?.setData(d); m.getSource('route-done')?.setData(t); });
  turnsKey = null; guides(); window.viLanes?.update();
  $('nav').hidden = !S.route;
  $('radarDist').hidden = !S.route;
  $('trip').hidden = !S.route;
  document.body.classList.toggle('routing', !!S.route);
  layoutButtons();
  renderWp();
}
function fitRoute() {
  const bb = S.route.coords.reduce((b, c) => b.extend(c), new maplibregl.LngLatBounds(S.route.coords[0], S.route.coords[0]));
  map.fitBounds(bb, { padding: { top: 90, bottom: 60, left: (PC ? 420 : 60), right: 90 }, pitch: 0, bearing: 0, duration: 1000, maxZoom: 16 });
}
// ---------- PC directions panel ----------
const fromEl = document.createElement('div'); fromEl.className = 'fromMark';
fromEl.innerHTML = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="#fff" stroke="#111" stroke-width="4"/></svg>';
const fromMarker = new maplibregl.Marker({ element: fromEl });
function openDirections() { $('dirPanel').hidden = false; document.body.classList.add('dirs'); }
function setFrom(ll, name) {
  S.from = ll ? { ll, name: name || 'Dropped pin' } : null;
  if (S.from) fromMarker.setLngLat(ll).addTo(map); else fromMarker.remove();
  openDirections();
  if (S.dest) route().then(() => { if (S.route) fitRoute(); }); else renderDirections();
}
function renderDirections() {
  const fi = $('dirFromIn');
  if (document.activeElement !== fi) fi.value = S.from ? S.from.name : (S.pos ? 'Your location' : '');
  if (!S.from && !S.pos && S.dest) { $('dirSum').textContent = 'Choose a starting point'; $('dirSteps').innerHTML = ''; }
  if (document.activeElement !== $('dirToIn')) $('dirToIn').value = S.dest ? S.dest.name : '';
  $('dirAddStop').hidden = !S.dest || S.addingStop;

  if (!S.route) { if (S.from || S.pos || !S.dest) { $('dirSum').textContent = ''; $('dirSteps').innerHTML = ''; } return; }
  $('dirSum').innerHTML = `<b>${esc(fmtTime(S.route.dur))}</b> ${esc(fmtDist(S.route.dist))}`;
  $('dirSteps').innerHTML = S.route.steps.map((st, i) => {
    const { arrow, txt } = stepText(st); const ref = (st.ref || '').split(';')[0];
    return `<li data-i="${i}"><span class="ar">${arrowSvg(arrow)}</span><span class="tx">${ref ? `<i>${esc(ref)}</i> ` : ''}${esc(txt)}<small>${st.distance > 0 ? esc(fmtDist(st.distance)) : ''}</small></span></li>`;
  }).join('');
}
$('dirSteps').addEventListener('click', e => {
  const li = e.target.closest('li[data-i]'); if (!li || !S.route) return;
  map.flyTo({ center: S.route.steps[+li.dataset.i].maneuver.location, zoom: 17.5 });
});
$('dirClose').onclick = () => { clearRoute(); setFrom(null); $('dirPanel').hidden = true; document.body.classList.remove('dirs'); };
$('dirMine').onclick = () => { if (startLocation()) { if (!S.pos) toast('Finding your location...'); setFrom(null); } };
// From / To boxes: tap for Your location, blips and recents; type to search (nearby first)
function attachPlaceBox(inp, ul, withMine, pick) {
  let t, ab, res = [];
  const show = list => { res = list; ul.innerHTML = list.map((r, i) => resultHtml(r, i, false)).join(''); };
  inp.addEventListener('focus', () => { inp.select(); if (inp.value.trim().length < 2 || /^(Your location|Dropped pin)$/.test(inp.value)) show(quickList(withMine)); });
  inp.addEventListener('input', () => {
    clearTimeout(t); const q = inp.value.trim();
    if (q.length < 2) { show(quickList(withMine)); return; }
    t = setTimeout(async () => { try { ab?.abort(); ab = new AbortController(); show(await searchPlaces(q, ab.signal)); } catch {} }, 280);
  });
  ul.addEventListener('pointerdown', e => e.preventDefault());   // keep focus so the click lands
  ul.addEventListener('click', e => {
    const li = e.target.closest('li[data-i]'); if (!li) return; const r = res[+li.dataset.i];
    ul.innerHTML = ''; inp.blur(); pick(r);
  });
  inp.addEventListener('keydown', e => { if (e.key === 'Enter' && res[0]) ul.querySelector('li')?.click(); if (e.key === 'Escape') { ul.innerHTML = ''; inp.blur(); renderDirections(); } });
  inp.addEventListener('blur', () => setTimeout(() => { ul.innerHTML = ''; renderDirections(); }, 150));
}
attachPlaceBox($('dirFromIn'), $('dirFromRes'), true, r => {
  if (r.kind === 'mine') { if (startLocation()) { if (!S.pos) toast('Finding your location...'); setFrom(null); } return; }
  remember(r.name, r.ll); setFrom(r.ll, r.name);
});
attachPlaceBox($('dirToIn'), $('dirToRes'), true, r => {
  if (r.kind === 'mine') { if (S.pos) setDest(S.pos, 'Your location'); else toast('Location not available yet'); return; }
  remember(r.name, r.ll); setDest(r.ll, r.name);
});
// PC: stops sit between From and To
function renderDirStops() {
  const box = $('dirStops'); if (!box) return;
  const t = T();
  box.innerHTML = S.stops.map((st, i) => `<div class="row stop"><i class="dot n" style="background:${legColour(i, t)}">${i + 1}</i><span class="nm">${esc(st.name)}</span>` +
      `<button data-mv="${i}" data-d="-1" class="rm" aria-label="Move up" title="Move up"${i ? '' : ' disabled'}>${mvSvg('up')}</button>` +
      `<button data-mv="${i}" data-d="1" class="rm" aria-label="Move down" title="${i === S.stops.length - 1 ? 'Swap with the destination' : 'Move down'}">${mvSvg('down')}</button>` +
      `<button data-rm="${i}" class="rm" aria-label="Remove stop">&#10005;</button></div>`).join('') +
    (S.stops.length >= 2 && !S.addingStop ? '<button class="dbest" data-best="1">Best order for my stops</button>' : '') +
    (S.addingStop ? '<div class="row from"><i class="dot"></i><input id="dirStopIn" placeholder="Add a stop" autocomplete="off" spellcheck="false"><ul id="dirStopRes" class="dres"></ul></div>' : '');
  $('dirAddStop').hidden = !S.dest || S.addingStop;
  if (S.addingStop) {
    attachPlaceBox($('dirStopIn'), $('dirStopRes'), false, r => { remember(r.name, r.ll); addStop(r.ll, r.name); });
    $('dirStopIn').addEventListener('blur', () => setTimeout(() => { if (document.activeElement?.id !== 'dirStopIn') cancelAddStop(); }, 250));
  }
}
if (PC) {
  $('dirStops').addEventListener('click', e => {
    const b = e.target.closest('[data-rm]'); if (b) { removeStop(+b.dataset.rm); return; }
    const mv = e.target.closest('[data-mv]'); if (mv) { moveStop(+mv.dataset.mv, +mv.dataset.d); return; }
    if (e.target.closest('[data-best]')) bestOrder();
  });
  $('dirAddStop').onclick = beginAddStop;
}
$('dirSwap').onclick = () => {
  if (!S.dest) return;
  const oldFrom = S.from || (S.pos ? { ll: S.pos, name: 'Your location' } : null);
  const to = S.dest; if (!oldFrom) return;
  S.from = { ll: to.ll, name: to.name }; fromMarker.setLngLat(to.ll).addTo(map);
  S.stops.reverse(); setDest(oldFrom.ll, oldFrom.name, true);
};


function clearRoute() {
  routeAbort?.abort(); routeAbort = null; S.routing = false; timesAbort?.abort();   // or an answer still on its way would bring the route back
  corrJob++;   // stop downloading the map along it
  S.navActive = false; S.alts = null; document.body.classList.remove('preview'); window.viNavChange?.();
  if (S.dest) window.viFx?.('clear');
  if (S.camMode === 'heading') setCamMode('north');
  S.dest = null; S.route = null; S.nextTurn = null; S.stops = []; S.trail = []; S.addingStop = false; document.body.classList.remove('addStop');
  wpMarker.remove(); wpMini.remove(); drawRoute(); renderStops();
  $('search').value = '';
}

function stepText(st) {
  const m = st.maneuver, road = st.name || '';
  const mod = m.modifier || '';
  const dir = mod.includes('left') ? 'left' : mod.includes('right') ? 'right' : mod === 'uturn' ? 'uturn' : 'straight';
  let txt;
  switch (m.type) {
    case 'arrive': return { arrow: 'flag', txt: 'Arrive at ' + ((st.leg != null && S.stops[st.leg]) ? S.stops[st.leg].name : S.dest.name) };
    case 'depart': txt = 'Head ' + (road ? 'along ' + road : 'off'); break;
    case 'roundabout': case 'rotary': case 'exit roundabout':
      return { arrow: 'round', txt: `Roundabout, take exit ${m.exit || 1}${road ? ' onto ' + road : ''}` };
    case 'merge': txt = 'Merge' + (road ? ' onto ' + road : ''); break;
    case 'on ramp': txt = 'Take the slip road' + (road ? ' to ' + road : ''); break;
    case 'off ramp': txt = 'Exit' + (road ? ' to ' + road : ''); break;
    case 'fork': txt = `Keep ${dir === 'straight' ? 'ahead' : dir}` + (road ? ' to ' + road : ''); break;
    default:
      txt = dir === 'straight' ? 'Continue' : dir === 'uturn' ? 'Make a U-turn' :
        `${mod.includes('slight') ? 'Bear' : 'Turn'} ${dir}`;
      if (road) txt += ' onto ' + road;
  }
  return { arrow: dir, txt };
}

function progress() {
  const R = S.route; if (!R || !S.pos) return;
  const pr = S.snap || projectOnRoute(S.pos);
  const best = pr.d, bestI = pr.i, g = geo(R), done = g.cum[bestI] + haversine(R.coords[bestI], pr.pt);   // metres driven along the route
  // at a stop: near its pin, or at the end of the road the route takes to it (a house can be well back from the road)
  if (S.navActive && S.stops.length && (haversine(S.pos, S.stops[0].ll) < 35 || (R.legs?.length > 1 && best < 30 && g.cum[g.legEnd] - done < 20))) {
    const st = S.stops.shift(); toast('Stop reached: ' + st.name, 4000); window.viFx?.('waypoint'); window.viSay?.('Stop reached. ' + st.name, true);
    if (R.legs?.length > 1) { S.route = dropLeg(R); S.stepIdx = 0; S.snap = null; }   // carry on with the rest straight away, even with no signal
    renderStops(); drawRoute(); S.lastReroute = Date.now(); if (R !== S.route) progress(); if (!net.off) route(); return;
  }
  // off route: two fixes in a row clearly away from the line -> reroute straight away
  const tol = clamp(S.acc || 20, 20, 45) + 10;
  S.offCount = best > tol ? S.offCount + 1 : 0;
  // still in the same spot as the last route was asked from (parked away from any road): asking again gives the same answer
  const moved = !S.routedAt || haversine(S.pos, S.routedAt) > 20 || Date.now() - S.lastReroute > 60000;
  if (S.offCount >= 2 && moved && !S.routing && !net.off && Date.now() - S.lastReroute > 3000) {
    S.lastReroute = Date.now(); toast('Recalculating...', 1500); route();
  }
  if (net.off) netText();
  const total = g.cum[g.cum.length - 1], remain = total - done + (best > tol ? best : 0);
  // a turn is done once we're at it, not 25 m before: the arrow and instruction stay up while waiting at the junction
  while (S.stepIdx < R.steps.length - 1 && g.cum[g.at[S.stepIdx + 1]] - done < 8) S.stepIdx++;
  const next = R.steps[Math.min(S.stepIdx + 1, R.steps.length - 1)];
  guides();
  const { arrow, txt } = stepText(next);
  const ref = (next.ref || '').split(';')[0].replace(/\s+/g, '');
  $('navArrow').innerHTML = arrowSvg(arrow);
  // along the road, not as the crow flies (on a bendy road the turn can be much further than it looks)
  S.nextDist = Math.max(haversine(S.pos, next.maneuver.location), g.cum[g.at[Math.min(S.stepIdx + 1, R.steps.length - 1)]] - done);
  const mv = next.maneuver, turnAmt = Math.abs(angDiff(mv.bearing_before ?? 0, mv.bearing_after ?? 0));
  S.nextTurn = mv.type !== 'arrive' && mv.bearing_after != null && turnAmt > 25 ? { at: mv.location, after: mv.bearing_after } : null;
  $('navDist').textContent = S.nextDist < 27 ? 'Now' : fmtDist(S.nextDist);
  $('navInstr').textContent = txt;
  $('navRef').textContent = ref;
  $('nav').className = !roadSigns(T().ui) ? '' : /^M\d/i.test(ref) ? 'sign-m' : /^A\d/i.test(ref) ? 'sign-p' : 'sign-l';
  const eta = R.dur * (remain / Math.max(total, 1));
  const at = new Date(Date.now() + eta * 1000);
  const hhmm = `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`;
  $('radarDist').textContent = `${fmtDist(remain)}  ·  ${fmtTime(eta)}  ·  ${hhmm}`;
  $('tripEta').innerHTML = hhmm + '<i> arrival</i>';
  $('tripMeta').textContent = `${fmtTime(eta)} · ${fmtDist(remain)}`;
  window.viLanes?.update(pr, p => limTiles.get(limKey(p[0], p[1]))?.ways);
  if (remain < 30) { toast('You have arrived at ' + S.dest.name, 4000); if (S.navActive) window.viArrived?.(S.dest.name); clearRoute(); }
}
// Distances along a route, worked out once: cum[i] = metres from the start to point i, at[k] = the point where
// step k happens, legEnd = the point where the first leg ends. Steps are placed in order and by how far along they
// should be, because a route that comes back the way it went passes the same junction twice.
const geoCache = new WeakMap();
function geo(R) {
  const hit = geoCache.get(R); if (hit) return hit;
  const C = R.coords, cum = [0];
  for (let i = 1; i < C.length; i++) cum.push(cum[i - 1] + haversine(C[i - 1], C[i]));
  const at = []; let from = 0, want = 0;
  for (const st of R.steps) {
    const ll = st.maneuver.location; let bi = from, bs = Infinity;
    for (let i = from; i < C.length; i++) {
      const d = haversine(C[i], ll), sc = d < 3 ? Math.abs(cum[i] - want) / 1e6 : d;   // on the spot: the one nearest the expected distance
      if (sc < bs) { bs = sc; bi = i; }
    }
    at.push(from = bi); want += st.distance || 0;
  }
  const n = R.steps.findIndex(st => st.leg > 0);
  const g = { cum, at, legEnd: n > 0 ? at[n] : C.length - 1 };
  geoCache.set(R, g); return g;
}
// what's left of a route once its first stop is done
function dropLeg(R) {
  const l = R.legs[0];
  return { ...R, coords: R.coords.slice(geo(R).legEnd), dist: R.dist - l.dist, dur: R.dur - l.dur, legs: R.legs.slice(1),
    steps: R.steps.filter(st => st.leg > 0).map(st => ({ ...st, leg: st.leg - 1 })) };
}

// Direction of the route around a point: from `back` metres behind it to the same distance ahead,
// so the arrow starts easing round a corner just before it instead of snapping at the bend.
function routeBrg(C, snap, back) {
  const k = Math.cos(toRad(snap.pt[1])) * 111320, kl = 110540;
  const walk = (dir) => {
    let p = snap.pt, left = back, i = dir > 0 ? snap.i + 1 : snap.i;
    while (i >= 0 && i < C.length) {
      const q = C[i], d = Math.hypot((q[0] - p[0]) * k, (q[1] - p[1]) * kl);
      if (d >= left) { const t = left / d; return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; }
      left -= d; p = q; i += dir;
    }
    return p;
  };
  const a = walk(-1), b = walk(1), dx = (b[0] - a[0]) * k, dy = (b[1] - a[1]) * kl;
  return dx || dy ? (Math.atan2(dx, dy) * 180 / Math.PI + 360) % 360 : snap.brg;
}
// Where we are on the route. Only the leg being driven counts: a trip out to a stop and back uses the same road
// twice, and matching the way back skipped the stop (or "arrived" before setting off).
function projectOnRoute(p) {
  const R = S.route, end = R.legs?.length > 1 ? geo(R).legEnd : R.coords.length - 1;
  return nearRoute(R.coords, p, S.snap?.i, end);
}
// Prefer the stretch around the last known point, and a stretch going the way we're heading, over a slightly closer one elsewhere.
function nearRoute(C, p, prev, end = C.length - 1) {
  const all = projectOn(C, p, 0, end);
  if (prev == null || prev >= end) return all;
  let a = prev, b = prev, d = 0;
  while (a > 0 && d < 60) { d += haversine(C[a], C[a - 1]); a--; }
  d = 0; while (b < end && d < 250) { d += haversine(C[b], C[b + 1]); b++; }
  const near = projectOn(C, p, a, b);
  return near.sc <= all.sc + 12 ? near : all;
}
function projectOn(C, p, from = 0, to = C.length - 1) {
  const k = Math.cos(toRad(p[1])) * 111320, kl = 110540;
  let best = { d: Infinity, sc: Infinity, i: from, pt: C[from] || p, brg: 0 };
  for (let i = from; i < to; i++) {
    const a = C[i], b = C[i + 1];
    const ax = (a[0] - p[0]) * k, ay = (a[1] - p[1]) * kl, dx = (b[0] - a[0]) * k, dy = (b[1] - a[1]) * kl;
    const L = dx * dx + dy * dy; const t = L ? clamp(-(ax * dx + ay * dy) / L, 0, 1) : 0;
    const d = Math.hypot(ax + t * dx, ay + t * dy);
    if (d - 0.5 > best.sc) continue;
    const brg = (Math.atan2(dx, dy) * 180 / Math.PI + 360) % 360;
    const sc = d + (S.gpsHead != null && Math.abs(angDiff(brg, S.gpsHead)) > 120 ? 15 : 0);   // the other direction of the same road
    if (sc < best.sc - 0.01) best = { d, sc, i, pt: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], brg };
  }
  return best;
}

// ---------- turn arrows on the road + road name bubbles (like Google's) ----------
// At each upcoming manoeuvre a fat arrow is drawn on the route itself, and a bubble names the
// road you turn onto, with a traffic light or roundabout icon when there's one at the junction.
const bearingOf = (a, b) => (Math.atan2((b[0] - a[0]) * Math.cos(toRad(a[1])), b[1] - a[1]) * 180 / Math.PI + 360) % 360;
function walk(C, dist) {   // the first `dist` metres of a line
  if (!C?.length) return [];
  const out = [C[0]]; let left = dist;
  for (let i = 1; i < C.length; i++) {
    const d = haversine(C[i - 1], C[i]);
    if (d >= left) { const f = d ? left / d : 0; out.push([C[i - 1][0] + (C[i][0] - C[i - 1][0]) * f, C[i - 1][1] + (C[i][1] - C[i - 1][1]) * f]); return out; }
    out.push(C[i]); left -= d;
  }
  return out;
}
const isRound = st => /roundabout|rotary/.test(st?.maneuver?.type || '');
const isTurn = st => !!st?.maneuver && !/^(depart|arrive)$/.test(st.maneuver.type) && (isRound(st) || (!!st.maneuver.modifier && st.maneuver.modifier !== 'straight'));
function turnCol(t) {
  if (skin(t.ui)?.turn) return skin(t.ui).turn(t);
  if (t.ui === 'std') return { fill: '#ffffff', cas: t.mode === 'dark' ? '#0b1f3a' : '#174ea6' };
  if (t.ui === 'gta') return { fill: '#ffffff', cas: '#111111' };
  if (t.ui === 'px') return { fill: '#ffffff', cas: '#2a1d10' };
  return { fill: '#ffffff', cas: '#111111' };
}
// arrowhead: tip at the top, the middle of its base at the centre of the image. Drawn twice,
// a slightly bigger dark one under the shaft and a white one over it, so the head and the
// shaft join into one solid white arrow with a single outline round the whole thing.
function turnHead(colour, grow) {
  const W = 64, H = 84, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  g.beginPath(); g.moveTo(W / 2, 6); g.lineTo(W - 6, H / 2); g.lineTo(6, H / 2); g.closePath();
  g.fillStyle = g.strokeStyle = colour; g.lineJoin = 'round'; g.fill();
  if (grow) { g.lineWidth = grow; g.stroke(); }
  const d = g.getImageData(0, 0, W, H); return { width: W, height: H, data: new Uint8Array(d.data.buffer) };
}
const stepLen = st => st?.distance ?? (st?.geometry?.coordinates || []).reduce((d, c, i, C) => d + (i ? haversine(C[i - 1], c) : 0), 0);
const CHAIN = 60;   // turns closer together than this (metres) share one arrow, like Google does
// which manoeuvres get an arrow, as groups of steps that share one arrow: while driving just the
// next one; in the route preview and on PC every turn, seen when zoomed in
function turnSteps() {
  const R = S.route; if (!R) return [];
  const group = i => { const g = [i]; while (isTurn(R.steps[g[g.length - 1] + 1]) && stepLen(R.steps[g[g.length - 1]]) < CHAIN) g.push(g[g.length - 1] + 1); return g; };
  if (S.navActive) { const i = S.stepIdx + 1; return isTurn(R.steps[i]) ? [group(i)] : []; }
  const out = [];
  for (let i = 1; i < R.steps.length; i++) if (isTurn(R.steps[i])) { const g = group(i); out.push(g); i = g[g.length - 1]; }
  return out;
}
let turnsKey = null;
function turnData() {
  const R = S.route, f = [];
  for (const g of R ? turnSteps() : []) {
    const first = R.steps[g[0]], prev = R.steps[g[0] - 1], last = R.steps[g[g.length - 1]];
    // each arrow keeps to under half of the road either side, so arrows on turns close together never overlap
    const back = walk((prev?.geometry?.coordinates || []).slice().reverse(), Math.min(30, stepLen(prev) * 0.45)).reverse();
    const mid = g.slice(0, -1).flatMap(i => (R.steps[i].geometry?.coordinates || []).slice(0, -1));
    const fwd = walk(last.geometry?.coordinates || [], Math.min(isRound(last) ? 120 : 24, Math.max(8, stepLen(last) * 0.45)));
    if (fwd.length < 2) continue;
    const C = [...back.slice(0, -1), ...mid, ...fwd];
    const tip = fwd[fwd.length - 1];
    f.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: C }, properties: { k: 'l' } });
    f.push({ type: 'Feature', geometry: { type: 'Point', coordinates: tip }, properties: { k: 'h', b: bearingOf(fwd[fwd.length - 2], tip) } });
  }
  return { type: 'FeatureCollection', features: f };
}

// road bubbles: plain HTML markers so each map style can dress them in CSS
const sigNear = ll => {
  const t = limTiles.get(limKey(ll[0], ll[1]));
  return !!t?.sigs?.some(p => haversine(p, ll) < 30);
};
const ROAD_ABBR = [[/\bRoad\b/g, 'Rd'], [/\bStreet\b/g, 'St'], [/\bAvenue\b/g, 'Ave'], [/\bLane\b/g, 'Ln'], [/\bDrive\b/g, 'Dr'], [/\bCrescent\b/g, 'Cres'], [/\bPlace\b/g, 'Pl']];
const shortRoad = n => ROAD_ABBR.reduce((s, [a, b]) => s.replace(a, b), n);
const ICON = {
  std: {
    sig: '<svg viewBox="0 0 16 24"><rect x="2" y="1" width="12" height="22" rx="4" fill="#202124" stroke="#fff" stroke-width="1.5"/><circle cx="8" cy="6.5" r="2.5" fill="#ea4335"/><circle cx="8" cy="12" r="2.5" fill="#fbbc04"/><circle cx="8" cy="17.5" r="2.5" fill="#34a853"/></svg>',
    round: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#1a73e8"/><path d="M12 5.5a6.5 6.5 0 106.2 4.5" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><path d="M15.2 9.6l3.6.9.9-3.7" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  },
  uk: {   // sign 543 (traffic signals ahead) and sign 611 (mini roundabout / give way to the right)
    sig: '<svg viewBox="0 0 28 25"><path d="M14 1.8L26.6 23.4H1.4z" fill="#fff" stroke="#d4002a" stroke-width="2.6" stroke-linejoin="round"/><rect x="11" y="8.2" width="6" height="12.6" rx="1.2" fill="#000"/><circle cx="14" cy="10.8" r="1.5" fill="#e4002b"/><circle cx="14" cy="14.5" r="1.5" fill="#f6a800"/><circle cx="14" cy="18.2" r="1.5" fill="#00a651"/></svg>',
    round: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#1f5da8" stroke="#fff" stroke-width="1.2"/><g fill="#fff"><path d="M12 4.2a7.8 7.8 0 015.6 2.4l1.3-1.3.4 4.6-4.6-.4 1.4-1.4A5.6 5.6 0 0012 6.4z"/><path d="M12 4.2a7.8 7.8 0 015.6 2.4l1.3-1.3.4 4.6-4.6-.4 1.4-1.4A5.6 5.6 0 0012 6.4z" transform="rotate(120 12 12)"/><path d="M12 4.2a7.8 7.8 0 015.6 2.4l1.3-1.3.4 4.6-4.6-.4 1.4-1.4A5.6 5.6 0 0012 6.4z" transform="rotate(240 12 12)"/></g></svg>'
  },
  px: {   // square pixel badges
    sig: '<svg viewBox="0 0 24 24" shape-rendering="crispEdges"><rect x="1" y="1" width="22" height="22" fill="#ffd23f" stroke="#111" stroke-width="2"/><rect x="8" y="4" width="8" height="16" fill="#111"/><rect x="10" y="6" width="4" height="3" fill="#ff4f7b"/><rect x="10" y="10.5" width="4" height="3" fill="#ffd23f"/><rect x="10" y="15" width="4" height="3" fill="#6fe3a0"/></svg>',
    round: '<svg viewBox="0 0 24 24" shape-rendering="crispEdges"><rect x="1" y="1" width="22" height="22" fill="#7cc8ff" stroke="#111" stroke-width="2"/><path d="M12 6.2a5.8 5.8 0 105.5 4" fill="none" stroke="#111" stroke-width="2.6" shape-rendering="auto"/><path d="M14.6 10.2l3.1.6.7-3.1" fill="none" stroke="#111" stroke-width="2.6" shape-rendering="auto"/></svg>'
  },
  gta: {   // pastel badges, like the game's map icons
    sig: '<svg viewBox="0 0 24 24"><rect x="1" y="1" width="22" height="22" rx="6" fill="#ffd84d" stroke="#111" stroke-width="1.5"/><rect x="8.2" y="4" width="7.6" height="16" rx="3" fill="#111"/><circle cx="12" cy="7.6" r="1.6" fill="#ff9ec7"/><circle cx="12" cy="12" r="1.6" fill="#ffd84d"/><circle cx="12" cy="16.4" r="1.6" fill="#6fe3a0"/></svg>',
    round: '<svg viewBox="0 0 24 24"><rect x="1" y="1" width="22" height="22" rx="6" fill="#7cc8ff" stroke="#111" stroke-width="1.5"/><path d="M12 6.2a5.8 5.8 0 105.5 4" fill="none" stroke="#111" stroke-width="2.4" stroke-linecap="round"/><path d="M14.6 10.2l3.1.6.7-3.1" fill="none" stroke="#111" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  }
};
// the road you'll be on after a step: its name, and its number when it has both
function stepRoad(st) {
  const ref = (st.ref || '').split(';')[0].trim(), name = (st.name || '').trim();
  return { name: name || ref || (st.destinations || '').split(',')[0].trim(), ref: name && ref ? ref : '' };
}
function bubbleHtml(st) {
  const t = T(), ui = t.ui, { name, ref } = stepRoad(st);
  if (!name) return '';
  const ic = skin(ui)?.icons || ICON[skin(ui)?.iconsFrom || ui] || ICON.std;
  const shown = ui === 'uk' ? name : shortRoad(name);
  let icons = '';
  if (sigNear(st.maneuver.location)) icons += `<i class="ic" title="Traffic lights">${ic.sig}</i>`;
  if (isRound(st)) icons += `<i class="ic rb" title="Roundabout, exit ${st.maneuver.exit || 1}">${ic.round}<b>${st.maneuver.exit || 1}</b></i>`;
  const r0 = ref || (st.ref || '').split(';')[0].trim();
  const cls = !roadSigns(ui) ? '' : /^M\d/i.test(r0) ? ' sign-m' : /^A\d/i.test(r0) ? ' sign-p' : ' sign-l';
  return `<i class="tail${cls}"></i><div class="bub${cls}">${icons}<span class="nm">${esc(shown)}</span>${ref ? `<span class="rf">${esc(ui === 'uk' && cls === ' sign-l' ? `(${ref})` : ref)}</span>` : ''}</div>`;
}
// next two places where the road changes (a turn or a new road name), within 3 km
function bubbleSteps() {
  const R = S.route; if (!R || !S.navActive || !S.pos) return [];
  const out = [];
  let cur = stepRoad(R.steps[S.stepIdx] || {}).name;
  for (let i = S.stepIdx + 1; i < R.steps.length && out.length < 2; i++) {
    const st = R.steps[i];
    if (st.maneuver.type === 'arrive' || haversine(S.pos, st.maneuver.location) > 3000) break;
    const nm = stepRoad(st).name;
    if (nm && (isTurn(st) || nm !== cur)) out.push(i);
    cur = nm || cur;
  }
  return out;
}
const bubbles = new Map();   // step object -> { marker, el, html }
let bubTheme = null;
function guides() {
  // arrows on the road
  const ts = turnSteps(), key = S.route ? (S.navActive ? 'n' : 'p') + ts.map(g => g.join('+')).join(',') + S.theme : '';
  if (key !== turnsKey) { turnsKey = key; map.getSource('turns')?.setData(turnData()); }
  // bubbles
  const want = PC ? [] : bubbleSteps().map(i => S.route.steps[i]);
  for (const [st, b] of bubbles) if (!want.includes(st)) { b.marker.remove(); bubbles.delete(st); }
  if (bubTheme !== S.theme) { bubTheme = S.theme; for (const b of bubbles.values()) b.html = null; }
  for (const st of want) {
    let b = bubbles.get(st);
    if (!b) {
      const el = document.createElement('div'); el.className = 'bubMark';
      b = { el, html: null, marker: new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat(st.maneuver.location).addTo(map) };
      bubbles.set(st, b);
    }
    const h = bubbleHtml(st);
    if (h !== b.html) { b.html = h; b.el.innerHTML = h; }
    // fetch road data (with traffic lights) around the junction if we haven't got it yet
    const k = limKey(st.maneuver.location[0], st.maneuver.location[1]), c = limTiles.get(k);
    if (!limitBusy && !net.off && (!c || (!c.busy && !c.ways && !(c.fail && Date.now() - c.fail < 20000)))) {
      limitBusy = true; limFetch(k).finally(() => { limitBusy = false; guides(); });
    }
  }
  placeBubbles();
}
// keep each bubble on the side away from the road it points to, as the map turns,
// and slide it along so it never hangs off the screen (the tail stays on the junction)
function placeBubbles() {
  const W = map.getContainer().clientWidth;
  for (const [st, b] of bubbles) {
    const bub = b.el.querySelector('.bub'); if (!bub) continue;
    const a = st.maneuver.location, g = walk(st.geometry?.coordinates || [], 40), z = g[g.length - 1] || a;
    const pa = map.project(a), pz = map.project(z), w = bub.offsetWidth;
    let x = pz.x - pa.x > 2 ? 10 - w : -10;            // road goes right: bubble to the left, and the other way round
    x = clamp(x, 6 - pa.x, W - 6 - pa.x - w);           // stay on screen
    x = clamp(x, 8 - w, -8);                            // but always over the tail
    const px = Math.round(x) + 'px';
    if (bub.style.left !== px) bub.style.left = px;
  }
}

// ---------- speed limit (OpenStreetMap maxspeed via Overpass) ----------
// Roads are downloaded once per ~1 km tile (plus the tile ahead) and matched on the phone at
// every GPS fix, so the sign changes the moment you pass onto a new road instead of waiting
// for a fresh Overpass request (which got rate limited at speed and left an old limit showing).
const LIM_T = 0.01, LIM_HW = 'motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link';
const limTiles = new Map(); // key -> { ways, t } or { busy } or { fail }
let limitBusy = false, limCur = null;
function parseLimit(v, hw, type) {
  if (!v && type) v = type;
  if (!v) return hw === 'motorway' ? { n: 70 } : null;
  v = String(v).toLowerCase();
  if (/motorway/.test(v)) return { n: 70 };
  if (/nsl|national/.test(v)) return { nsl: true, n: /dual/.test(v) ? 70 : 60 }; // cars: 60 single carriageway, 70 dual
  if (/walk/.test(v)) return null;
  const m = v.match(/(\d+)/); if (!m) return null;
  return { n: /km|kph/.test(v) ? Math.round(+m[1] / 1.609) : +m[1] };
}
const limKey = (lng, lat) => Math.floor(lng / (LIM_T * 1.6)) + ',' + Math.floor(lat / LIM_T);
// Tiles downloaded along a route on START only hold the roads near the route ('part'). That's all we
// need while following it; once off route (or not navigating) the full tile is fetched as usual.
function limNeed(c) {
  if (net.off) return false;
  if (!c) return true;
  if (c.busy || (c.fail && Date.now() - c.fail < 20000)) return false;
  if (!c.ways) return true;
  if (c.part) return !(S.navActive && S.offCount < 2);
  return Date.now() - c.t >= 30 * 60000;
}
async function limFetch(key) {
  const c = limTiles.get(key);
  if (!limNeed(c)) return;
  const [x, y] = key.split(',').map(Number), pad = 0.0004;
  const s = y * LIM_T - pad, w = x * LIM_T * 1.6 - pad, n = (y + 1) * LIM_T + pad, e = (x + 1) * LIM_T * 1.6 + pad;
  const q = `[out:json][timeout:15];(way(${s},${w},${n},${e})[highway~"^(${LIM_HW})$"];node(${s},${w},${n},${e})[highway=traffic_signals];);out tags geom;`;
  limTiles.set(key, { ...(c?.ways ? c : {}), busy: true });   // keep any older data for matching meanwhile
  let j = null;
  for (let tries = 0; tries < OVERPASS.length && !j; tries++) {
    try {
      const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 15000);
      const r = await fetch(OVERPASS[opIdx] + '?data=' + encodeURIComponent(q), { signal: ctl.signal });
      clearTimeout(tm);
      if (r.ok) j = await r.json(); else throw 0;
    } catch { opIdx = (opIdx + 1) % OVERPASS.length; }
  }
  if (!j) { limTiles.set(key, c?.ways ? { ...c, busy: false, fail: Date.now() } : { fail: Date.now() }); return; }
  const ways = [], sigs = [];
  for (const el of j.elements || []) {
    if (el.type === 'node') { if (el.lon != null) sigs.push([el.lon, el.lat]); continue; }
    if (!el.geometry || el.geometry.length < 2) continue;
    const t = el.tags || {};
    ways.push({ id: el.id, g: el.geometry.map(p => [p.lon, p.lat]), hw: t.highway, ms: t.maxspeed, type: t['maxspeed:type'] || t['source:maxspeed'], fw: t['maxspeed:forward'], bw: t['maxspeed:backward'], ow: t.oneway === 'yes', tl: window.viLanes?.tags(t) });
  }
  limTiles.set(key, { ways, sigs, t: Date.now() });
  limTrim();
}
function limMatch(p) {
  const tile = limTiles.get(limKey(p[0], p[1]));
  if (!tile || !tile.ways) return undefined; // no data yet
  const heading = S.speed > 3 ? S.heading : null;
  let best = null;
  for (const w of tile.ways) {
    let d = Infinity, brg = 0;
    for (let i = 0; i < w.g.length - 1; i++) {
      const a = w.g[i], b = w.g[i + 1], dd = distToSeg(p, a, b);
      if (dd < d) { d = dd; brg = (Math.atan2((b[0] - a[0]) * Math.cos(toRad(a[1])), b[1] - a[1]) * 180 / Math.PI + 360) % 360; }
    }
    if (d > 30) continue;
    let back = false;
    if (heading != null) {
      const off = Math.abs(angDiff(brg, heading)); back = off > 90;
      d += Math.min(off, 180 - off) * 0.3; // prefer roads that line up with the way we're heading
    }
    if (limCur && limCur.id === w.id) d -= 4; // stick with the road we're on through junctions
    if (!best || d < best.d) best = { d, w, back };
  }
  if (!best) return null;
  const w = best.w, dir = best.back ? w.bw : w.fw;
  return { id: w.id, lim: parseLimit(dir || w.ms, w.hw, w.type) };
}
// ---------- no signal ----------
// Losing data mid-drive shouldn't spoil the trip: the route, turns, cameras and voice are already on
// the phone. On START we also download the map and the speed limits along the whole route, so they
// draw with no signal. If signal goes, a "No signal" banner shows, reroutes wait (instead of failing
// every few seconds) and happen the moment it's back.
const net = { off: false, probeT: 0, probing: null };
function netText() {
  const t = S.navActive && S.offCount >= 2 ? "No signal. Will reroute when it's back" : 'No signal';
  if ($('netTx').textContent !== t) $('netTx').textContent = t;
  // phone: sit just under the direction panel (its height changes with the instruction), toasts under that
  if (PC) return;
  const nav = $('nav'), nb = $('netBanner'), r = !nav.hidden && nav.offsetParent && nav.getBoundingClientRect();
  nb.style.top = net.off && r?.height ? Math.round(r.bottom + 8) + 'px' : '';
  const below = net.off ? Math.round(nb.getBoundingClientRect().bottom + 8) + 'px' : r?.height ? Math.round(r.bottom + 8) + 'px' : '';   // long instructions make the panel taller
  for (const id of ['toast', 'camAlert']) if ($(id)) $(id).style.top = below;   // camera alerts never hide under the banner
}
function setOffline(off) {
  if (net.off === off) return;
  net.off = off; $('netBanner').hidden = !off; document.body.classList.toggle('offline', off); netText();
  clearInterval(net.probeT); net.probeT = off ? setInterval(probe, 15000) : 0;
  S.retryAt = 0;
  if (off || !S.navActive || !S.route) return;
  if (S.offCount >= 2 && !S.routing) { S.lastReroute = Date.now(); toast('Recalculating...', 1500); route(); }
  else corridor(S.route);   // fill in anything we missed
}
// is there any signal? (a tiny request to our own site, straight past the service worker)
function probe() {
  if (net.probing) return net.probing;
  net.probing = (async () => {
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 6000);
    try { await fetch('./?ping=' + Date.now(), { method: 'HEAD', cache: 'no-store', signal: ctl.signal }); setOffline(false); return true; }
    catch { setOffline(true); return false; }
    finally { clearTimeout(tm); net.probing = null; }
  })();
  return net.probing;
}
addEventListener('offline', () => setOffline(true));
addEventListener('online', () => probe());
if (!navigator.onLine) setOffline(true);

// points every ~`step` metres along a line
function along(coords, step) {
  const out = [coords[0]]; let left = step;
  for (let i = 0; i < coords.length - 1; i++) {
    const a = coords[i], b = coords[i + 1], d = haversine(a, b);
    let pos = 0;
    while (d - pos >= left) { pos += left; left = step; const f = pos / d; out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); }
    left -= d - pos;
  }
  out.push(coords[coords.length - 1]);
  return out;
}
let corrJob = 0;
const CORR_MAX_TILES = 1500;
async function corridor(R) {
  if (PC || !R?.coords?.length || net.off) return;
  const job = ++corrJob;
  // map tiles: zoom 12-14 (the map overzooms 14 for closer views), the tile under the route plus its neighbours
  const tpl = map.getSource('omt')?.tiles?.[0];
  if (tpl) {
    const want = new Set();
    for (const p of along(R.coords, 250)) for (const z of [14, 13, 12]) {
      const n = 2 ** z, x = Math.floor((p[0] + 180) / 360 * n), la = toRad(p[1]);
      const y = Math.floor((1 - Math.log(Math.tan(la) + 1 / Math.cos(la)) / Math.PI) / 2 * n);
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) want.add(`${z}/${x + dx}/${y + dy}`);
    }
    const list = [...want].slice(0, CORR_MAX_TILES);
    S.corrTiles = list.length;   // for the smoke test
    const worker = async () => {
      while (list.length && job === corrJob && !net.off) {
        const [z, x, y] = list.shift().split('/');
        try { await (await fetch(tpl.replace('{z}', z).replace('{x}', x).replace('{y}', y))).arrayBuffer(); } catch {}
      }
    };
    Promise.all([worker(), worker(), worker(), worker()]);
  }
  // speed limits + traffic lights near the route, in ~8 km pieces (one Overpass request each)
  const pts = along(R.coords, 60);
  for (let i = 0; i < pts.length - 1 && job === corrJob && !net.off; i += 130) {
    const piece = pts.slice(i, i + 131);
    if (piece.every(p => { const c = limTiles.get(limKey(p[0], p[1])); return c?.ways && !c.part && Date.now() - c.t < 30 * 60000; })) continue;
    const line = piece.map(p => p[1].toFixed(5) + ',' + p[0].toFixed(5)).join(',');
    const q = `[out:json][timeout:25];(way(around:40,${line})[highway~"^(${LIM_HW})$"];node(around:40,${line})[highway=traffic_signals];);out tags geom;`;
    let j = null;
    for (let tries = 0; tries < OVERPASS.length && !j && !net.off; tries++) {
      try {
        const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 30000);
        const r = await fetch(OVERPASS[opIdx], { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: ctl.signal });
        clearTimeout(tm);
        if (r.ok) j = await r.json(); else throw 0;
      } catch { opIdx = (opIdx + 1) % OVERPASS.length; }
    }
    if (j && job === corrJob) limAddPart(j);
  }
}
// spread a corridor download over the ~1 km speed-limit tiles it touches
function limAddPart(j) {
  const add = new Map(), bucket = k => add.get(k) || (add.set(k, { ways: [], sigs: [] }), add.get(k));
  for (const el of j.elements || []) {
    if (el.type === 'node') { if (el.lon != null) bucket(limKey(el.lon, el.lat)).sigs.push([el.lon, el.lat]); continue; }
    if (!el.geometry || el.geometry.length < 2) continue;
    const t = el.tags || {}, g = el.geometry.map(p => [p.lon, p.lat]);
    const w = { id: el.id, g, hw: t.highway, ms: t.maxspeed, type: t['maxspeed:type'] || t['source:maxspeed'], fw: t['maxspeed:forward'], bw: t['maxspeed:backward'], ow: t.oneway === 'yes', tl: window.viLanes?.tags(t) };
    const keys = new Set();
    for (let i = 0; i < g.length; i++) {
      keys.add(limKey(g[i][0], g[i][1]));
      if (i) for (const p of along([g[i - 1], g[i]], 150)) keys.add(limKey(p[0], p[1]));
    }
    for (const k of keys) bucket(k).ways.push(w);
  }
  for (const [k, v] of add) {
    const c = limTiles.get(k);
    if (c?.ways && !c.part) continue;   // already have the whole tile
    if (c?.part) { const ids = new Set(c.ways.map(w => w.id)); v.ways = c.ways.concat(v.ways.filter(w => !ids.has(w.id))); v.sigs = c.sigs.concat(v.sigs); }
    limTiles.set(k, { ways: v.ways, sigs: v.sigs, t: Date.now(), part: true });
  }
  limTrim();
}
function limTrim() { while (limTiles.size > 800) limTiles.delete(limTiles.keys().next().value); }
function speedLimit() {
  const p = S.pos; if (!p) return;
  const el = $('limit');
  // make sure this tile and the one ~400 m ahead are downloaded (one at a time)
  if (!limitBusy) {
    const keys = [limKey(p[0], p[1])];
    if (S.speed > 3) { const h = toRad(S.heading || 0), ahead = [p[0] + Math.sin(h) * 400 / (111320 * Math.cos(toRad(p[1]))), p[1] + Math.cos(h) * 400 / 110540]; keys.push(limKey(ahead[0], ahead[1])); }
    const k = keys.find(k => limNeed(limTiles.get(k)));
    if (k) { limitBusy = true; limFetch(k).finally(() => { limitBusy = false; if (k === limKey(S.pos[0], S.pos[1])) speedLimit(); }); }
  }
  const m = limMatch(p);
  if (m === undefined) { // no road data here yet: never leave an old road's limit up once we've moved on
    if (limCur && haversine(limCur.p, p) > 150) { el.hidden = true; limCur = null; }
    speedColour(); return;
  }
  if (!m || !m.lim) { el.hidden = true; limCur = m ? { id: m.id, p } : null; speedColour(); return; }
  limCur = { id: m.id, p, n: m.lim.n };
  const lim = m.lim;
  el.hidden = false; el.className = lim.nsl ? 'nsl' : ''; el.textContent = lim.nsl ? '' : lim.n; el.title = lim.nsl ? 'National speed limit' : lim.n + ' mph limit';
  speedColour();
}
// amber when over the limit, red at the "10% + 2" enforcement line (e.g. 35 in a 30, 46 in a 40)
function speedColour() {
  const mph = Math.round((S.speed || 0) * 2.23694), n = limCur && limCur.n;
  const cls = !n || mph <= n ? '' : mph >= n * 1.1 + 2 ? 'over' : 'near';
  const el = $('speed');
  if (el.dataset.over !== cls) { el.dataset.over = cls; el.classList.toggle('near', cls === 'near'); el.classList.toggle('over', cls === 'over'); }
}

function renderWp() {
  const box = $('wpBox');
  if (!S.dest) { box.innerHTML = '<p class="hint">No waypoint set. Search for somewhere or right click the map.</p>'; return; }
  const info = S.route ? `${fmtDist(S.route.dist)} · ${fmtTime(S.route.dur)}` : (S.pos ? 'Routing...' : 'Waiting for GPS');
  box.innerHTML = `<div class="wp"><b>${esc(S.dest.name)}</b><small>${esc(info)}</small>
    <div class="r"><button class="btn" id="wpGo">GO</button><button class="btn ghost" id="wpClear">CLEAR</button></div></div>`;
  $('wpGo').onclick = () => { setMode('drive'); if (PC) { openDirections(); if (S.route) fitRoute(); } else { setFollow(true); followCamera(false); } };
  $('wpClear').onclick = clearRoute;
}

$('viewBtn').addEventListener('click', () => setCamMode(S.camMode === 'heading' ? 'north' : 'heading'));
$('northBtn').addEventListener('click', () => {
  if (S.camMode === 'heading') setCamMode('north');
  else { S.camBusy = true; map.easeTo({ bearing: 0, pitch: 0, duration: 500 }); map.once('moveend', () => { S.camBusy = false; }); }
});
function syncCompass() {
  const b = map.getBearing(), show = Math.abs(b) > 2 || map.getPitch() > 5;
  $('northBtn').hidden = !show;
  if (show) $('northNeedle').style.transform = `rotate(${-b}deg)`;
}
// keep the layers/compass buttons just below the turn card, whatever its height
function layoutButtons() {
  const n = $('nav'), ft = $('fabsTop'), fb = $('fabs');
  ft.style.top = (!n.hidden && document.body.classList.contains('routing')) ? (n.getBoundingClientRect().bottom + 12) + 'px' : '';
  // PC has its own fixed layout; other wide screens stack the lower buttons under the compass column
  fb.style.top = (!PC && innerWidth > 700) ? (ft.getBoundingClientRect().bottom + 12) + 'px' : '';
  netText();
}
new ResizeObserver(layoutButtons).observe($('nav'));
new ResizeObserver(layoutButtons).observe($('fabsTop'));
addEventListener('resize', layoutButtons);
map.on('rotate', syncCompass); map.on('pitch', syncCompass); map.on('load', syncCompass);
$('recentrePill').addEventListener('click', () => { if (!S.pos) return; S.zoomHold = 0; setFollow(true); followCamera(false); });
if (PC) $('recenter').addEventListener('click', e => {
  e.stopImmediatePropagation();
  if (S.pos) map.flyTo({ center: S.disp || S.pos, zoom: Math.max(map.getZoom(), 15), bearing: 0, pitch: 0 });
  else { locateWanted = true; if (startLocation()) toast('Finding your location...'); }
}, true);
$('endTrip').addEventListener('click', () => { clearRoute(); toast('Route ended'); });

// ---------- install as an app ----------
let installEvt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('installBtn').hidden = false; });
$('installBtn').addEventListener('click', async () => {
  if (!installEvt) return;
  installEvt.prompt(); const r = await installEvt.userChoice.catch(() => null);
  if (r && r.outcome === 'accepted') $('installBtn').hidden = true;
  installEvt = null;
});
window.addEventListener('appinstalled', () => { $('installBtn').hidden = true; toast('Wrapt installed'); });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

// ---------- profile ----------
$('profileBtn').innerHTML = modeSvg(S.profile);
document.querySelectorAll('.modeSeg').forEach(el => paintModeSeg(el, {}));
$('profileBtn').addEventListener('click', () => {
  const i = MODES.findIndex(m => m[0] === S.profile), next = MODES[(i + 1) % MODES.length];
  setProfile(next[0]); toast(next[1] === 'Drive' ? 'Driving' : next[1] === 'Cycle' ? 'Cycling' : 'Walking');
});
$('tripStart').addEventListener('click', startNav);

// ---------- pause map ----------
function setMode(m) {
  if (m !== S.mode) window.viFx?.(m === 'pause' ? 'open' : 'close');
  S.mode = m;
  document.body.classList.toggle('pause', m === 'pause');
  document.body.classList.toggle('drive', m === 'drive');
  $('modeBtn').textContent = m === 'pause' ? 'BACK' : 'MAP';
  if (m === 'pause') {
    setFollow(false);
    S.camBusy = true;
    map.easeTo({ pitch: 0, bearing: 0, zoom: Math.min(map.getZoom(), 14), padding: { top: 0, bottom: 0, left: 0, right: 0 }, duration: 700 });
    map.once('moveend', () => { S.camBusy = false; });
  } else if (S.pos && !PC) { setFollow(true); followCamera(false); }
  else map.easeTo({ pitch: S.camMode === 'heading' ? 55 : 0, duration: 700 });
}
$('modeBtn').addEventListener('click', () => setMode(S.mode === 'pause' ? 'drive' : 'pause'));
document.addEventListener('keydown', e => {
  if (e.target.matches('input')) return;
  const k = e.key.toLowerCase();
  if (!$('picker').hidden) { if (k === 'enter') $('pkGo').click(); else if (k === 'escape') $('pkBack').click(); else if (k === 'arrowleft') $('pkPrev').click(); else if (k === 'arrowright') $('pkNext').click(); return; }
  if (k === 'escape' && (!$('dlgBack').hidden || !$('ctx').hidden)) { hideCtx(); closeDialog(); }
  else if (k === 'm' || k === 'escape') setMode(S.mode === 'pause' ? 'drive' : 'pause');
  else if (k === 'c') $('recenter').click();
  else if (k === 'x') clearRoute();
  else if (k === 's') openPicker();
  else if (k === '/') { e.preventDefault(); $('search').focus(); }
});

// ---------- context menu ----------
// what did they press on? a blip, the waypoint, or a place within ~30px; otherwise look up the address
function nearThing(pt) {
  let best = null, bd = 30;
  const take = (ll, name, blip, poi) => { const q = map.project(ll), d = Math.hypot(q.x - pt.x, q.y - pt.y); if (d < bd) { bd = d; best = { ll, name, blip, poi }; } };
  for (const b of S.blips) take(b.ll, b.name, b);
  if (S.dest) take(S.dest.ll, S.dest.name);
  if (!best) {
    let fs = []; try { fs = map.queryRenderedFeatures([[pt.x - 30, pt.y - 30], [pt.x + 30, pt.y + 30]], { layers: ['poi-15', 'poi-16', 'poi-17'].filter(l => map.getLayer(l)) }); } catch {}
    for (const f of fs) if (f.geometry.type === 'Point' && f.properties.name) take(f.geometry.coordinates, f.properties.name, null, { ...f.properties, _fid: f.id });
  }
  return best;
}
async function addressAt(ll) {
  try {
    const j = await (await fetch(`${PHOTON}/reverse?lon=${ll[0]}&lat=${ll[1]}&limit=1`)).json();
    const p = j.features?.[0]?.properties; if (!p) return null;
    const road = p.type === 'street' ? p.name : p.street;
    if (p.housenumber && road) return `${p.housenumber} ${road}`;
    if (p.name && p.type !== 'street' && p.type !== 'city' && p.type !== 'district') return p.name;
    return road ? `Near ${road}` : null;
  } catch { return null; }
}
function showCtx(pt, ll, blip) {
  S.ctxPoi = null;
  if (!blip) { const n = nearThing(pt); if (n) { ll = n.ll; blip = n.blip || null; S.ctxName = n.name; S.ctxPoi = n.poi || null; } else S.ctxName = null; }
  else S.ctxName = blip.name;
  S.ctxLngLat = ll; S.ctxBlip = blip || null;
  const c = $('ctx');
  $('ctxTitle').textContent = S.ctxName || 'Dropped pin';
  if (!S.ctxName) { const at = ll; addressAt(ll).then(a => { if (a && S.ctxLngLat === at) { S.ctxName = a; $('ctxTitle').textContent = a; } }); }
  c.querySelector('[data-a=blip]').textContent = blip ? 'Edit blip' : 'Add blip here';
  c.querySelector('[data-a=stop]').hidden = !S.dest;   // a route is set: right-click / long press adds a stop on the way
  c.querySelector('[data-a=wp]').innerHTML = S.dest ? 'Change destination' : '<span class="phone-only">Set waypoint</span><span class="pc-only">Directions to here</span>';
  c.hidden = false;
  const r = c.getBoundingClientRect();
  c.style.left = Math.min(pt.x, innerWidth - r.width - 8) + 'px';
  c.style.top = Math.min(pt.y, innerHeight - r.height - 8) + 'px';
}
function hideCtx() { $('ctx').hidden = true; }
map.on('contextmenu', e => { e.preventDefault(); showCtx(e.point, e.lngLat.toArray()); });
let lp;
map.on('touchstart', e => {
  if (e.originalEvent.touches.length !== 1) return;
  clearTimeout(lp);
  lp = setTimeout(() => showCtx(e.point, e.lngLat.toArray()), 550);
});
['touchend', 'touchmove', 'touchcancel', 'movestart'].forEach(ev => map.on(ev, () => clearTimeout(lp)));
map.on('click', hideCtx);
$('ctx').addEventListener('click', e => {
  const a = e.target.dataset.a; if (!a) return;
  hideCtx();
  if (a === 'wp') { const ll = S.ctxLngLat, nm = S.ctxName; setDest(ll, nm || 'Dropped pin'); if (!nm) addressAt(ll).then(x => { if (x && S.dest && S.dest.ll === ll) { S.dest.name = x; renderWp(); if (PC) renderDirections(); } }); }
  if (a === 'stop') { const ll = S.ctxLngLat, nm = S.ctxName; addStop(ll, nm || 'Dropped pin');
    if (!nm) addressAt(ll).then(x => { const st = S.stops.find(s => s.ll === ll); if (x && st) { st.name = x; renderStops(); } }); }
  if (a === 'from') { const ll = S.ctxLngLat, nm = S.ctxName; setFrom(ll, nm || 'Dropped pin'); if (!nm) addressAt(ll).then(x => { if (x && S.from && S.from.ll === ll) { S.from.name = x; renderDirections(); } }); }
  if (a === 'blip') {
    if (S.ctxBlip || !S.ctxPoi || !window.viPlace) { openDialog(S.ctxBlip, S.ctxLngLat); return; }
    const p = { name: S.ctxName, ll: S.ctxLngLat, kind: 'poi', props: S.ctxPoi, sub: (S.ctxPoi.subclass || S.ctxPoi.class || '').replace(/_/g, ' ') };
    openDialog(null, S.ctxLngLat, { name: S.ctxName.slice(0, 40), type: window.viPlace.typeFor(p), place: window.viPlace.linkFor(p) });
  }
});

// ---------- blip dialog ----------
let dlgType = 'star', dlgColour = null, dlgPlace = null;
function paintBlipChooser() {
  $('blipTypes').innerHTML = Object.entries(BLIP_TYPES).map(([k, v]) =>
    `<button type="button" data-t="${k}">${blipSvg(k, dlgColour)}${esc(v.label)}</button>`).join('');
  const def = BLIP_TYPES[dlgType] || BLIP_TYPES.star, defC = isGame(document.body.dataset.ui) ? def.gta : def.uk;
  $('blipColours').innerHTML = `<button type="button" data-c="" class="def" title="Default colour" style="--c:${defC}"><span>Default</span></button>` +
    BLIP_COLOURS.map(c => `<button type="button" data-c="${c}" title="${c}" style="--c:${c}"></button>`).join('');
  if (typeof paintTypes === 'function') paintTypes();
}
paintBlipChooser();
$('blipTypes').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (b) { dlgType = b.dataset.t; paintBlipChooser(); } });
$('blipColours').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) { dlgColour = b.dataset.c || null; paintBlipChooser(); } });
function paintTypes() {
  $('blipTypes').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.t === dlgType));
  $('blipColours').querySelectorAll('button').forEach(b => b.classList.toggle('on', (b.dataset.c || null) === dlgColour));
}
function openDialog(blip, ll, preset) {
  S.editing = blip || { ll, name: preset?.name || '', type: preset?.type || 'star', id: Date.now() };
  dlgType = S.editing.type; dlgColour = S.editing.color || null;
  $('dlgTitle').textContent = blip ? 'Edit blip' : 'New blip';
  $('blipName').value = S.editing.name;
  $('blipDel').hidden = !blip;
  dlgPlace = S.editing.place || preset?.place || null; paintLink();
  paintBlipChooser(); $('dlgBack').hidden = false;
  setTimeout(() => $('blipName').focus(), 50);
}
// a blip on a business stays linked to it (with a saved copy in case it changes or goes); Unlink makes it a plain blip
function paintLink() {
  const el = $('blipLink'); el.hidden = !dlgPlace;
  if (dlgPlace) el.querySelector('span').innerHTML = `Linked to <b>${esc(dlgPlace.name)}</b>${dlgPlace.cat ? ` <small>${esc(dlgPlace.cat)}</small>` : ''}`;
}
$('blipUnlink').onclick = () => { dlgPlace = null; paintLink(); };
function closeDialog() { $('dlgBack').hidden = true; S.editing = null; }
$('blipCancel').onclick = closeDialog;
$('dlgBack').addEventListener('click', e => { if (e.target.id === 'dlgBack') closeDialog(); });
$('blipDel').onclick = () => { S.blips = S.blips.filter(b => b.id !== S.editing.id); saveBlips(); closeDialog(); toast('Blip removed'); };
$('dlg').addEventListener('submit', e => {
  e.preventDefault();
  const name = $('blipName').value.trim(); if (!name) return;
  const b = S.editing; b.name = name; b.type = dlgType;
  if (dlgColour) b.color = dlgColour; else delete b.color;
  if (dlgPlace) b.place = dlgPlace; else delete b.place;
  if (!S.blips.includes(b)) S.blips.push(b);
  saveBlips(); closeDialog(); toast(b.place ? 'Place saved' : 'Blip saved');
  window.viPlace?.linked(b);
});

// ---------- go ----------
renderBlips(); renderWp(); areaLookup(); paintModeSegs();
if (firstRun) openPicker();
if (location.protocol === 'file:') toast('Open with start.bat for GPS to work', 5000);
else if (!isSecureContext) toast('Live location needs HTTPS. See README.', 5000);
// ---------- PC: Google-style controls + category chips ----------
if (PC) {
  $('modeBtn').innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M3 6h18v2.2H3zm0 5h18v2.2H3zm0 5h18v2.2H3z" fill="currentColor"/></svg>';
  $('modeBtn').title = 'Menu: blips, map mode, sounds (M)';
  $('zoomIn').onclick = () => map.zoomIn(); $('zoomOut').onclick = () => map.zoomOut();
  $('dirBtn').onclick = () => { openDirections(); renderDirections(); setTimeout(() => $(S.dest ? 'dirFromIn' : 'dirToIn').focus(), 50); };
}
const CHIPS = [
    ['Restaurants', 'food', f => ['restaurant', 'fast_food'].includes(f.class)],
    ['Cafes', 'coffee', f => f.class === 'cafe'],
    ['Pubs & bars', 'pint', f => ['bar', 'beer'].includes(f.class)],
    ['Hotels', 'bed', f => ['lodging', 'campsite'].includes(f.class)],
    ['Petrol', 'fuel', f => f.class === 'fuel'],
    ['Supermarkets', 'basket', f => f.class === 'grocery' || ['supermarket', 'convenience'].includes(f.subclass)],
    ['Chemists', 'pill', f => f.class === 'pharmacy' || f.subclass === 'chemist'],
    ['Things to do', 'star', f => ['attraction', 'museum', 'cinema', 'theatre', 'art_gallery', 'zoo', 'stadium', 'swimming_pool', 'sports'].includes(f.class)],
    ['Banks & ATMs', 'bank', f => ['bank', 'atm'].includes(f.class)]
  ];
async function categorySearch(test, name) {
    window.viFx?.('select');
    if (!PC && S.pos) { setFollow(false); map.jumpTo({ center: S.pos }); }
    if (map.getZoom() < 14.5) { map.easeTo({ zoom: 15, duration: 600 }); await new Promise(r => map.once('idle', r)); }
    const b = map.getBounds(), c = searchCentre(), seen = new Set(), list = [];
    for (const f of map.querySourceFeatures('omt', { sourceLayer: 'poi' })) {
      const p = f.properties; if (!p.name || f.geometry.type !== 'Point' || !test(p)) continue;
      const ll = f.geometry.coordinates; if (!b.contains(ll)) continue;
      const k = p.name + ll.map(v => v.toFixed(4)); if (seen.has(k)) continue; seen.add(k);
      list.push({ name: p.name, sub: (p.subclass || p.class).replace(/_/g, ' '), ll, props: p });
    }
    list.sort((a, b2) => haversine(c, a.ll) - haversine(c, b2.ll));
    results = list.slice(0, 25); selIdx = -1;
    if (!results.length) { $('results').innerHTML = `<li><small>No ${esc(name.toLowerCase())} in this area. Zoom out or move the map.</small></li>`; $('results').classList.add('show'); return; }
    paintResults();
}
if (PC) {
  const G = window.VI_GLYPH || {};
  $('chips').innerHTML = CHIPS.map(([n, g], i) => `<button data-i="${i}"><svg viewBox="0 0 24 24"><path d="${G[g] || ''}" fill="currentColor" fill-rule="evenodd"/></svg>${n}</button>`).join('');
  async function chipSearch(i) {
    const [name, , test] = CHIPS[i];
    const was = document.querySelector(`#chips button[data-i="${i}"]`)?.classList.contains('on');
    if (was) { hideResults(); return; }      // click again to turn it off
    await categorySearch(test, name);
    document.querySelectorAll('#chips button').forEach(b => b.classList.toggle('on', +b.dataset.i === i));
  }
  $('chips').addEventListener('click', e => { const b = e.target.closest('button[data-i]'); if (b) chipSearch(+b.dataset.i); });
}

// a route option changed in Settings: ask again for the driving route on screen
function routeOptsChanged() {
  if (!S.dest || S.profile !== 'car') return;
  route().then(() => { if (S.route && (PC || !S.navActive)) fitRoute(); });
}
window.__vimap = { routeOptsChanged, moveStop, bestOrder, S, map, mini, ringSvg, isRouted: ll => !!((S.dest && haversine(S.dest.ll, ll) < 4) || S.stops.some(st => haversine(st.ll, ll) < 4)), onPos, PC, T, setDest, clearRoute, route, addStop, removeStop, beginAddStop, cancelAddStop, BLIP_COLOURS, openDialog, setFollow, saveBlips, BLIP_TYPES, blipSvg,
  doSearch, searchPlaces, hideResults, paintResults, setResults: r => { results = r; selIdx = -1; }, quickList, categorySearch, CHIPS, searchCentre,
  haversine, fmtDist, fmtTime, toast, esc, remember, getRecents: () => recents, OVERPASS, startNav, stepText, setProfile, modeTimes, setCamMode, fitRoute, openPicker, net, limTiles, probe };   // handy for debugging in the console
})();
