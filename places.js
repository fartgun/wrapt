// Place cards, Map Details, phone home sheet, voice search. Works in every map style.
(() => {
'use strict';
const V = window.__vimap; if (!V) return;
const { S, map, PC } = V;
const $ = id => document.getElementById(id);
const esc = V.esc;
const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
const svg = (d, extra = '') => `<svg viewBox="0 0 24 24" ${extra}><path d="${d}" fill="currentColor" fill-rule="evenodd"/></svg>`;
const IC = {
  dir: 'M21.7 11.3l-9-9a1 1 0 00-1.4 0l-9 9a1 1 0 000 1.4l9 9a1 1 0 001.4 0l9-9a1 1 0 000-1.4zM14 14.5V12h-4v3H8v-4a1 1 0 011-1h5V7.5l3.5 3.5z',
  phone: 'M6.6 10.8a15.1 15.1 0 006.6 6.6l2.2-2.2a1 1 0 011-.25 11.4 11.4 0 003.6.57 1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.45.57 3.57a1 1 0 01-.25 1z',
  save: 'M6 3h12a1 1 0 011 1v17l-7-4-7 4V4a1 1 0 011-1zm1 2v12.6l5-2.9 5 2.9V5z',
  saved: 'M6 3h12a1 1 0 011 1v17l-7-4-7 4V4a1 1 0 011-1z',
  share: 'M12 2.6l4.7 4.7-1.4 1.4L13 6.4V15h-2V6.4L8.7 8.7 7.3 7.3zM5 11h3v2H6v7h12v-7h-2v-2h3a1 1 0 011 1v9a1 1 0 01-1 1H5a1 1 0 01-1-1v-9a1 1 0 011-1z',
  web: 'M12 2a10 10 0 110 20 10 10 0 010-20zm-1.5 2.2A8 8 0 004.1 11H8a15 15 0 012.5-6.8zm3 0A15 15 0 0116 11h3.9a8 8 0 00-6.4-6.8zM10 11h4a13 13 0 00-2-6 13 13 0 00-2 6zm-5.9 2a8 8 0 006.4 6.8A15 15 0 018 13zm5.9 0a13 13 0 002 6 13 13 0 002-6zm6 0a15 15 0 01-2.5 6.8 8 8 0 006.4-6.8z',
  x: 'M6.4 5l5.6 5.6L17.6 5 19 6.4 13.4 12l5.6 5.6-1.4 1.4-5.6-5.6L6.4 19 5 17.6l5.6-5.6L5 6.4z',
  mic: 'M12 2a3 3 0 013 3v6a3 3 0 01-6 0V5a3 3 0 013-3zM5 10h2a5 5 0 0010 0h2a7 7 0 01-6 6.9V20h3v2H8v-2h3v-3.1A7 7 0 015 10z',
  globe: 'M12 2a10 10 0 110 20 10 10 0 010-20zm-1.5 2.2A8 8 0 004.1 11H8a15 15 0 012.5-6.8zm3 0A15 15 0 0116 11h3.9a8 8 0 00-6.4-6.8zM10 11h4a13 13 0 00-2-6 13 13 0 00-2 6zm-5.9 2a8 8 0 006.4 6.8A15 15 0 018 13zm5.9 0a13 13 0 002 6 13 13 0 002-6zm6 0a15 15 0 01-2.5 6.8 8 8 0 006.4-6.8z',
  layers: 'M12 2l10 5-10 5L2 7zm-7.5 8.6L12 14.4l7.5-3.8L22 12l-10 5-10-5zm0 5L12 19.4l7.5-3.8L22 17l-10 5-10-5z',
  clock: 'M12 2a10 10 0 110 20 10 10 0 010-20zm0 2a8 8 0 100 16 8 8 0 000-16zm-1 3h2v5.4l3.6 2.1-1 1.7L11 13.6z',
  pin: 'M12 2a7 7 0 017 7c0 5-7 13-7 13S5 14 5 9a7 7 0 017-7zm0 4.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5z',
  home: 'M12 3l9 8h-3v9h-5v-6h-2v6H6v-9H3z',
  work: 'M9 3h6a2 2 0 012 2v2h3a2 2 0 012 2v10a2 2 0 01-2 2H4a2 2 0 01-2-2V9a2 2 0 012-2h3V5a2 2 0 012-2zm0 2v2h6V5z',
  back: 'M20 11H7.8l5.6-5.6L12 4l-8 8 8 8 1.4-1.4L7.8 13H20z',
  addStop: 'M12 2a7 7 0 017 7c0 1.2-.3 2.4-.8 3.6A6 6 0 0012 19.5c-.5.8-1 1.5-1.4 2C8.3 18.4 5 13.2 5 9a7 7 0 017-7zm0 4.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5zM18 14h2v3h3v2h-3v3h-2v-3h-3v-2h3z'
};

// ============ settings: Map Details ============
const LS_D = 'vimap.details.v1';
const D = Object.assign({ crosshair: true, places: true, b3d: true, transit: false, bike: false, parking: false, saved: true, lights: false, traffic: true, limit: true, cams: true, camAlerts: true, mobCams: false, camSound: true, quietNav: true, laneGuide: true, avoidTolls: false, avoidMotorways: false, avoidFerries: false, avoidUnpaved: false, avoidLanes: false }, store.get(LS_D, {}));
window.viDetails = D;
// speed camera state (declared early: the map layer code below uses it on load)
const LS_CAM = 'vimap.cams.v3', CELL = 0.5, CAM_DAYS = 14;
let camStore = store.get(LS_CAM, {});
const camLoading = new Set();
let camT;
let mobCams = null;   // possible mobile camera sites (mobile-cams.json), loaded when the setting is on
const saveD = () => store.set(LS_D, D);

// ============ opening hours (common OSM formats) ============
const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
function parseHours(oh) {
  if (!oh) return null;
  oh = oh.trim();
  if (oh === '24/7') return Array.from({ length: 7 }, () => [[0, 1440]]);
  const week = Array.from({ length: 7 }, () => null);
  for (let rule of oh.split(';')) {
    rule = rule.trim(); if (!rule) continue;
    const m = rule.match(/^((?:(?:Mo|Tu|We|Th|Fr|Sa|Su|PH)(?:\s*-\s*(?:Mo|Tu|We|Th|Fr|Sa|Su))?\s*,?\s*)+)?\s*(.*)$/);
    if (!m) return null;
    let days = [];
    if (m[1]) {
      for (const part of m[1].split(',')) {
        const p = part.trim(); if (!p || p === 'PH') continue;
        const [a, b] = p.split('-').map(x => DAYS.indexOf(x.trim()));
        if (a < 0) return null;
        if (b == null || isNaN(b)) days.push(a); else for (let d = a; ; d = (d + 1) % 7) { days.push(d); if (d === b) break; }
      }
      if (!days.length) continue;         // a public-holiday-only rule
    } else days = [0, 1, 2, 3, 4, 5, 6];
    const t = m[2].trim();
    let iv = [];
    if (/^(off|closed)$/i.test(t)) iv = [];
    else if (t === '24/7' || t === '00:00-24:00') iv = [[0, 1440]];
    else {
      for (const r of t.split(',')) {
        const x = r.trim().match(/^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})\+?$/);
        if (!x) return null;
        const s = +x[1] * 60 + +x[2]; let e = +x[3] * 60 + +x[4]; if (e <= s) e += 1440;
        iv.push([s, e]);
      }
    }
    for (const d of days) week[d] = iv;
  }
  return week.map(w => w || []);
}
const hhmm = m => { m = ((m % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
function hoursStatus(oh) {
  const w = parseHours(oh); if (!w) return null;
  const now = new Date(), d = (now.getDay() + 6) % 7, t = now.getHours() * 60 + now.getMinutes();
  // open now? (today, or a late shift carried over from yesterday)
  for (const [s, e] of w[d]) if (t >= s && t < e) return { open: true, text: e - s >= 1440 ? 'Open 24 hours' : 'Closes ' + hhmm(e) };
  for (const [s, e] of w[(d + 6) % 7]) if (e > 1440 && t < e - 1440) return { open: true, text: 'Closes ' + hhmm(e) };
  for (let k = 0; k < 7; k++) {
    const dd = (d + k) % 7;
    const next = w[dd].map(i => i[0]).filter(s => k > 0 || s > t).sort((a, b) => a - b)[0];
    if (next != null) return { open: false, text: 'Opens ' + (k === 0 ? '' : k === 1 ? 'tomorrow ' : DAY_NAMES[dd] + ' ') + hhmm(next) };
  }
  return { open: false, text: 'Closed' };
}
window.viHours = hoursStatus;   // for tests

// ============ extra details from OpenStreetMap (hours, phone, website, photo) ============
let opIdx = +(localStorage.getItem('vimap.opIdx') || 0) || 0;   // remember the server that worked last time
async function overpass(q, signal) {
  const L = V.OVERPASS;
  for (let i = 0; i < L.length; i++) {
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 10000);
    signal?.addEventListener('abort', () => ctl.abort());
    try {
      const r = await fetch(L[opIdx % L.length] + '?data=' + encodeURIComponent(q), { signal: ctl.signal });
      if (r.ok) { const j = await r.json(); clearTimeout(tm); try { localStorage.setItem('vimap.opIdx', opIdx); } catch {} return j; }
    } catch (e) { if (signal?.aborted) { clearTimeout(tm); throw e; } }
    clearTimeout(tm);
    opIdx = (opIdx + 1) % L.length;
  }
  return null;
}
const detailCache = new Map();
const llOf = el => el.center ? [el.center.lon, el.center.lat] : el.lat != null ? [el.lon, el.lat] : null;
let nomLast = 0;
async function nominatimTags(p, signal) {
  const wait = nomLast + 1100 - Date.now(); if (wait > 0) await new Promise(r => setTimeout(r, wait));
  nomLast = Date.now();
  const d = 0.004, ll = p.ll;
  const vb = [ll[0] - d, ll[1] + d, ll[0] + d, ll[1] - d].map(v => v.toFixed(5)).join(',');
  const j = await (await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&extratags=1&addressdetails=1&limit=5&bounded=1&viewbox=${vb}&q=${encodeURIComponent(p.name)}`, { signal })).json();
  if (!Array.isArray(j) || !j.length) return null;
  const x = j.sort((a, b) => V.haversine(ll, [+a.lon, +a.lat]) - V.haversine(ll, [+b.lon, +b.lat]))[0];
  if (V.haversine(ll, [+x.lon, +x.lat]) > 250) return null;
  const a = x.address || {}, t = { ...(x.extratags || {}) };
  if (a.house_number) t['addr:housenumber'] = a.house_number;
  if (a.road) t['addr:street'] = a.road;
  t['addr:city'] = a.city || a.town || a.village || a.suburb;
  if (a.postcode) t['addr:postcode'] = a.postcode;
  t[x.category] = x.type;
  t._osm = x.osm_type + '/' + x.osm_id;
  t._ll = [+x.lon, +x.lat];
  return t;
}
// quick Overpass lookup for a place card: ask the server that worked last time, and if it hasn't answered
// within 2.5 s ask the others too; first good answer wins. null when none answer in time.
function overpassFast(q, signal, ms = 12000) {
  const L = V.OVERPASS, ctl = new AbortController(), timers = [];
  signal?.addEventListener('abort', () => ctl.abort());
  return new Promise(resolve => {
    let left = L.length, done = false;
    const finish = j => { if (done) return; done = true; timers.forEach(clearTimeout); ctl.abort(); resolve(j); };
    const ask = i => fetch(L[i] + '?data=' + encodeURIComponent(q), { signal: ctl.signal })
      .then(r => r.ok ? r.json() : null).catch(() => null)
      .then(j => { if (j && Array.isArray(j.elements)) { opIdx = i; try { localStorage.setItem('vimap.opIdx', i); } catch {} finish(j); } else if (--left === 0) finish(null); });
    const first = opIdx % L.length;
    ask(first);
    timers.push(setTimeout(() => L.forEach((_, i) => i !== first && ask(i)), 2500));
    timers.push(setTimeout(() => finish(null), ms));
  });
}
async function overpassTags(p, signal) {
  const nm = p.name.replace(/[\\^$.|?*+()[\]{}]/g, '\\$&').replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  const q = `[out:json][timeout:10];nwr(around:120,${p.ll[1]},${p.ll[0]})["name"~"^${nm}$",i];out tags center 5;`;
  const j = await overpassFast(q, signal);
  if (!j) return undefined;   // couldn't ask (servers down or slow)
  const els = (j.elements || []).filter(e => e.tags);
  const el = els.find(e => e.tags.opening_hours) || els.sort((a, b) => Object.keys(b.tags).length - Object.keys(a.tags).length)[0];
  if (!el) return null;
  return { ...el.tags, _osm: el.type + '/' + el.id, _ll: llOf(el) };
}
// returns tags, null (looked, nothing found) or undefined (couldn't look: every source failed)
async function placeTags(p, signal) {
  const k = p.name + p.ll.map(v => v.toFixed(4));
  if (detailCache.has(k)) return detailCache.get(k);
  let tags = null, nomOk = true;
  try { tags = await nominatimTags(p, signal); } catch (e) { if (e.name === 'AbortError') throw e; nomOk = false; }
  // Nominatim often matches a different object (the building, a brand page) with no hours on it,
  // so ask Overpass as well whenever we still don't have opening hours
  if (!tags || !tags.opening_hours) {
    const o = await overpassTags(p, signal);
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    if (o) tags = tags ? { ...tags, ...o, _osm: o.opening_hours ? o._osm : tags._osm } : o;
    else if (o === undefined && !tags && !nomOk) return undefined;   // don't cache a network failure
  }
  detailCache.set(k, tags);
  return tags;
}
async function photoFor(tags, signal) {
  if (!tags) return null;
  const file = (tags.wikimedia_commons || '').match(/^File:(.+)/)?.[1];
  if (file) return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=640`;
  if (/^https:\/\/upload\.wikimedia\.org\//.test(tags.image || '')) return tags.image;
  if (tags.wikidata) {
    try {
      const j = await (await fetch(`https://www.wikidata.org/wiki/Special:EntityData/${tags.wikidata}.json`, { signal })).json();
      const f = j.entities?.[tags.wikidata]?.claims?.P18?.[0]?.mainsnak?.datavalue?.value;
      if (f) return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(f)}?width=640`;
    } catch (e) { if (e.name === 'AbortError') throw e; }
  }
  return null;
}
const addrOf = t => t && [[t['addr:housenumber'], t['addr:street']].filter(Boolean).join(' '), t['addr:city'] || t['addr:town'] || t['addr:village'], t['addr:postcode']].filter(Boolean).join(', ');

// ============ place sheet ============
const sheet = document.createElement('section');
sheet.id = 'placeSheet'; sheet.hidden = true;
sheet.innerHTML = `<div class="grab"></div>
  <div class="ps-head"><div><h2 id="psName"></h2><small id="psType"></small></div><button class="ps-x" id="psClose" aria-label="Close">${svg(IC.x)}</button></div>
  <p id="psLink" class="ps-link" hidden></p>
  <div class="ps-stats"><div class="ps-stat" id="psHours" hidden></div><div class="ps-stat" id="psDist" hidden></div></div>
  <div id="psPhotos" class="ps-photos" hidden></div>
  <div id="psWeek" class="ps-week" hidden><button id="psWeekBtn"><i></i><b></b><span></span><em>${svg('M7 10l5 5 5-5z')}</em></button><ol></ol></div>
  <div id="psContact" class="ps-contact" hidden></div>
  <div id="psTags" class="ps-tags" hidden></div>
  <div class="ps-acts">
    <button id="psGo" class="ps-main">${svg(IC.dir)}<span></span></button>
    <button id="psStop" class="ps-round" title="Add as a stop on your route" hidden>${svg(IC.addStop)}</button>
    <button id="psCall" class="ps-round" title="Call" hidden>${svg(IC.phone)}</button>
    <button id="psSave" class="ps-round" title="Save as a blip">${svg(IC.save)}</button>
    <button id="psShare" class="ps-round" title="Share">${svg(IC.share)}</button>
  </div>
  <p id="psSrc" class="ps-src"></p>`;
document.body.appendChild(sheet);
let cur = null, detAbort = null, pin = null;

const clearCard = () => ['psHours', 'psPhotos', 'psWeek', 'psContact', 'psTags', 'psCall'].forEach(id => $(id).hidden = true);
function distText(ll) {
  const from = S.pos || (PC ? null : null);
  return from ? V.fmtDist(V.haversine(from, ll)) : null;
}
function open(p) {
  if (!p || !p.ll) return;
  closeDetails(); V.hideResults(true); endSearch();
  if (p.kind === 'blip' && !p.blip) p.blip = S.blips.find(b => V.haversine(b.ll, p.ll) < 4) || null;
  if (p.blip?.place) p.sub = p.blip.place.cat ? cap(p.blip.place.cat) : p.sub;
  cur = p;
  document.body.classList.add('placeOpen');
  $('psName').textContent = p.name || 'Dropped pin';
  $('psType').textContent = p.sub || '';
  $('psGo').querySelector('span').textContent = S.addingStop && S.dest ? 'Add stop' : PC ? 'Directions' : 'Get Directions';
  $('psStop').hidden = !S.dest || S.addingStop;
  const d = distText(p.ll);
  $('psDist').hidden = !d; if (d) $('psDist').innerHTML = `<b>${esc(d)}</b><small>Distance</small>`;
  clearCard();
  $('psWeek').classList.remove('open'); $('psSrc').textContent = ''; $('psLink').hidden = true;
  const isBlip = !!p.blip;
  $('psSave').innerHTML = svg(isBlip ? IC.saved : IC.save); $('psSave').title = isBlip ? 'Edit blip' : 'Save as a blip';
  $('psSave').classList.toggle('on', isBlip);
  sheet.hidden = false;
  requestAnimationFrame(() => sheet.classList.add('up'));
  // show the place above the sheet
  if (!PC) { V.setFollow(false); map.easeTo({ center: p.ll, padding: { top: 0, bottom: Math.round(sheet.offsetHeight * 0.9), left: 0, right: 0 }, duration: 450 }); }
  else { map.easeTo({ center: p.ll, padding: { left: 420, top: 0, right: 0, bottom: 0 }, duration: 450 }); }
  showPin(p.ll);
  // extra details from OSM, when it's a real named place
  detAbort?.abort(); detAbort = new AbortController();
  if (p.blip?.place) loadSaved(p, detAbort.signal);
  else if (p.kind !== 'blip' && p.name && !/^(Waypoint|Dropped pin|Unmarked location)$/.test(p.name)) loadDetails(p, detAbort.signal);
}
const cap = t => t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
// ---- details: one shape, whichever source it came from ----
// { status: {open, text} | null, week: [[day, text]] | null, phone, website, address, photos: [{src, credit}], chips: [], type, source, editUrl }
function fromOsm(p, t) {
  const d = { photos: [], chips: [], source: 'OpenStreetMap' };
  d.status = hoursStatus(t.opening_hours);
  const w = parseHours(t.opening_hours);
  if (w) d.week = DAY_LONG.map((n, i) => [n, w[i].length ? w[i].map(([a, b]) => b - a >= 1440 ? 'Open 24 hours' : hhmm(a) + '–' + hhmm(b)).join(', ') : 'Closed']);
  else if (t.opening_hours) d.raw = t.opening_hours;
  d.phone = (t.phone || t['contact:phone'] || '').split(';')[0].trim() || null;
  const web = t.website || t['contact:website']; d.website = web && /^https?:\/\//.test(web) ? web : null;
  d.address = addrOf(t) || null;
  d.type = (t.shop || t.amenity || t.tourism || t.leisure || '').replace(/_/g, ' ');
  if (t.cuisine) d.chips.push(t.cuisine.split(';').slice(0, 2).map(c => c.replace(/_/g, ' ')).join(', '));
  if (t.takeaway === 'yes' || t.takeaway === 'only') d.chips.push(t.takeaway === 'only' ? 'Takeaway only' : 'Takeaway');
  if (t.delivery === 'yes') d.chips.push('Delivery');
  if (t.indoor_seating === 'yes') d.chips.push('Indoor seating');
  if (t.outdoor_seating === 'yes') d.chips.push('Outdoor seating');
  if (t.wheelchair === 'yes') d.chips.push('Wheelchair access');
  if (t.drive_through === 'yes') d.chips.push('Drive-through');
  if (t['fhrs:id']) d.hygiene = `https://ratings.food.gov.uk/business/${encodeURIComponent(t['fhrs:id'])}`;
  d.editUrl = t._osm ? `https://www.openstreetmap.org/${t._osm}` : `https://www.openstreetmap.org/#map=19/${p.ll[1]}/${p.ll[0]}`;
  d._tags = t;
  return d;
}
const DAY_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
function render(p, d) {
  p._det = d;
  if (d.type && !p.sub) $('psType').textContent = d.type;
  if (d.status) { $('psHours').innerHTML = `<b class="${d.status.open ? 'open' : 'shut'}">${d.status.open ? 'Open' : 'Closed'}</b><small>${esc(d.status.text)}</small>`; $('psHours').hidden = false; }
  else { $('psHours').innerHTML = `<b>Hours</b><small>${d.raw ? esc(d.raw.slice(0, 30)) : 'Not listed'}</small>`; $('psHours').hidden = false; }
  // weekly hours row (expands)
  if (d.week) {
    const today = (new Date().getDay() + 6) % 7;
    const btn = $('psWeekBtn');
    btn.querySelector('i').innerHTML = svg(IC.clock);
    btn.querySelector('b').textContent = d.status ? (d.status.open ? 'Open' : 'Closed') : 'Hours';
    btn.querySelector('b').className = d.status ? (d.status.open ? 'open' : 'shut') : '';
    btn.querySelector('span').textContent = d.week[today][1];
    $('psWeek').querySelector('ol').innerHTML = d.week.map(([n, t], i) => `<li class="${i === today ? 'today' : ''}"><span>${n}</span><span>${esc(t)}</span></li>`).join('');
    $('psWeek').hidden = false;
  }
  // contact block
  const rows = [];
  if (d.phone) rows.push(`<a href="tel:${esc(d.phone.replace(/\s/g, ''))}">${svg(IC.phone)}<span class="lnk">${esc(d.phone)}</span></a>`);
  if (d.website) rows.push(`<a href="${esc(d.website)}" target="_blank" rel="noopener">${svg(IC.web)}<span class="lnk">${esc(d.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/.*$/, ''))}</span></a>`);
  if (d.address) rows.push(`<div>${svg(IC.pin)}<span>${esc(d.address)}</span></div>`);
  if (rows.length) { $('psContact').innerHTML = rows.join(''); $('psContact').hidden = false; }
  if (d.phone) { $('psCall').hidden = false; $('psCall').dataset.tel = d.phone; }
  // photos strip
  if (d.photos?.length) {
    $('psPhotos').innerHTML = d.photos.map(ph => `<figure><img src="${esc(ph.src)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.remove()">${ph.credit ? `<figcaption>${ph.credit}</figcaption>` : ''}</figure>`).join('');
    $('psPhotos').hidden = false;
  }
  let html = (d.chips || []).map(c => `<span>${esc(c)}</span>`).join('');
  if (d.hygiene) html += `<a href="${d.hygiene}" target="_blank" rel="noopener">Food hygiene rating ↗</a>`;
  if (html) { $('psTags').innerHTML = html; $('psTags').hidden = false; }
  $('psSrc').innerHTML = d.saved ? `Your saved copy from ${esc(d.saved)}` : d.source === 'Google'
    ? `<span class="glogo">Google</span> Details and photos from Google Maps`
    : `Details from OpenStreetMap · <a href="${d.editUrl}" target="_blank" rel="noopener">Missing info? Add it</a>`;
}
$('psWeekBtn').onclick = () => $('psWeek').classList.toggle('open');
async function loadDetails(p, signal) {
  $('psHours').innerHTML = '<b>Hours</b><small>Checking…</small>'; $('psHours').hidden = false;
  try {
    // 1) Google, if a key is set up and today's allowance isn't used up
    const g = await googleDetails(p, signal).catch(e => { if (e.name === 'AbortError') throw e; return null; });
    if (cur !== p) return;
    if (g) { render(p, g); return; }
    // 2) OpenStreetMap
    const t = await placeTags(p, signal);
    if (cur !== p) return;
    if (t === undefined) { $('psHours').innerHTML = '<b>Hours</b><small>Couldn\'t check</small>'; $('psHours').hidden = false;
      $('psSrc').textContent = 'Couldn\'t reach OpenStreetMap right now, try again in a minute'; return; }
    if (!t) { $('psHours').innerHTML = '<b>Hours</b><small>Not listed</small>'; $('psHours').hidden = false;
      $('psSrc').innerHTML = `No extra details on OpenStreetMap yet · <a href="https://www.openstreetmap.org/#map=19/${p.ll[1]}/${p.ll[0]}" target="_blank" rel="noopener">Add them</a>`; return; }
    const d = fromOsm(p, t); render(p, d);
    const ph = await photoFor(t, signal);
    if (cur === p && ph) { d.photos = [{ src: ph, credit: 'Wikimedia Commons' }]; render(p, d); }
  } catch (e) {
    if (e.name === 'AbortError' || cur !== p) return;
    if (/Checking/.test($('psHours').textContent)) $('psHours').innerHTML = '<b>Hours</b><small>Couldn\'t check</small>';
    $('psSrc').textContent = 'Couldn\'t load extra details right now';
  }
}

// ---- Google Places (optional): needs your own API key, capped per day so it stays inside Google's free allowance ----
const LS_G = 'vimap.google.v1';
const gCfg = () => store.get(LS_G, { key: '', daily: 30 });
function gUsage() { const u = store.get('vimap.google.use', {}); const day = new Date().toISOString().slice(0, 10); return u.day === day ? u : { day, n: 0 }; }
const gCache = new Map();
async function googleDetails(p, signal) {
  const cfg = gCfg(); if (!cfg.key) return null;
  const k = p.name + p.ll.map(v => v.toFixed(4)).join();
  if (gCache.has(k)) return gCache.get(k);
  const u = gUsage(); if (u.n >= (cfg.daily || 30)) return null;
  u.n++; store.set('vimap.google.use', u);
  const r = await fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST', signal,
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': cfg.key,
      'X-Goog-FieldMask': G_FIELDS.map(f => 'places.' + f).join() },
    body: JSON.stringify({ textQuery: p.name, maxResultCount: 1, locationBias: { circle: { center: { latitude: p.ll[1], longitude: p.ll[0] }, radius: 250 } } })
  });
  if (!r.ok) { if (r.status === 403 || r.status === 400) V.toast('Google key problem: check it in the menu'); return null; }
  const pl = (await r.json()).places?.[0]; if (!pl) { gCache.set(k, null); return null; }
  if (pl.location && V.haversine(p.ll, [pl.location.longitude, pl.location.latitude]) > 300) { gCache.set(k, null); return null; }
  const d = gDetails(pl, cfg);
  gCache.set(k, d);
  return d;
}
const G_FIELDS = ['id', 'displayName', 'formattedAddress', 'nationalPhoneNumber', 'websiteUri', 'regularOpeningHours', 'currentOpeningHours', 'photos', 'location', 'primaryTypeDisplayName', 'businessStatus'];
// Google's opening periods (0 = Sunday) as an OSM opening_hours string, so saved places can work out open/closed offline
function gHours(periods) {
  if (!Array.isArray(periods) || !periods.length) return null;
  if (periods.length === 1 && periods[0].open && !periods[0].close) return '24/7';
  const tm = o => String(o.hour || 0).padStart(2, '0') + ':' + String(o.minute || 0).padStart(2, '0');
  const days = Array.from({ length: 7 }, () => []);
  for (const pr of periods) {
    if (!pr.open || !pr.close) continue;
    const d = (pr.open.day + 6) % 7; let e = tm(pr.close);
    if (pr.close.day !== pr.open.day && e === '00:00') e = '24:00';
    days[d].push(tm(pr.open) + '-' + e);
  }
  return DAYS.map((n, i) => n + ' ' + (days[i].length ? days[i].join(',') : 'off')).join('; ');
}
function gDetails(pl, cfg) {
  const d = { photos: [], chips: [], source: 'Google', phone: pl.nationalPhoneNumber || null, website: pl.websiteUri || null, address: pl.formattedAddress || null,
    type: pl.primaryTypeDisplayName?.text || '' };
  const cur0 = pl.currentOpeningHours;
  const t2 = iso => { try { return new Date(iso).toTimeString().slice(0, 5); } catch { return ''; } };
  if (cur0) d.status = cur0.openNow ? { open: true, text: cur0.nextCloseTime ? 'Closes ' + t2(cur0.nextCloseTime) : 'Open now' } : { open: false, text: cur0.nextOpenTime ? 'Opens ' + t2(cur0.nextOpenTime) : 'Closed' };
  const wd = pl.regularOpeningHours?.weekdayDescriptions;
  if (wd?.length === 7) d.week = wd.map(line => { const i = line.indexOf(':'); return [line.slice(0, i), line.slice(i + 1).trim().replace(/ /g, ' ')]; });
  // one photo per card keeps photos inside the free allowance
  const ph = pl.photos?.[0];
  if (ph) d.photos = [{ src: `https://places.googleapis.com/v1/${ph.name}/media?maxWidthPx=800&key=${encodeURIComponent(cfg.key)}`,
    credit: (ph.authorAttributions || []).map(a => `<a href="${esc(a.uri)}" target="_blank" rel="noopener">${esc(a.displayName)}</a>`).join(', ') }];
  d.gid = pl.id || null; d.hours = gHours(pl.regularOpeningHours?.periods);
  d.name = pl.displayName?.text || null; d.gone = pl.businessStatus === 'CLOSED_PERMANENTLY';
  if (pl.location) d.ll = [pl.location.longitude, pl.location.latitude];
  return d;
}
// a saved place we already know the Google id of: one cheap lookup, no searching
async function googleById(gid, signal) {
  const cfg = gCfg(); if (!cfg.key || !gid) return null;
  const u = gUsage(); if (u.n >= (cfg.daily || 30)) return null;
  u.n++; store.set('vimap.google.use', u);
  const r = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(gid)}`, { signal, headers: { 'X-Goog-Api-Key': cfg.key, 'X-Goog-FieldMask': G_FIELDS.join() } });
  if (r.status === 404) return { gone: true };
  if (!r.ok) return null;
  return gDetails(await r.json(), cfg);
}
window.viGoogle = { cfg: gCfg, set: c => store.set(LS_G, { ...gCfg(), ...c }), usage: gUsage };

// ============ saved places: a blip dropped on a business stays linked to it ============
// blip.place = { osm: 'node/123', gid: Google place id, name, ll, cat, at: when saved, seen: last checked,
//   tags: saved copy of its OSM tags, g: saved copy of its Google details, hours: opening_hours (OSM format), gone: when it left the map }
// The saved copy is the backup: if the business is deleted or edited on the map, the blip still shows what you saved.
const KEEP = /^(name|brand|opening_hours|phone|contact:phone|website|contact:website|addr:.+|amenity|shop|tourism|leisure|craft|office|healthcare|cuisine|takeaway|delivery|drive_through|wheelchair|indoor_seating|outdoor_seating|fhrs:id|wikidata|wikimedia_commons)$/;
const keepTags = t => { const o = {}; for (const k in t || {}) if (KEEP.test(k) && typeof t[k] === 'string') o[k] = t[k].slice(0, 300); return o; };
const OSM_T = { 1: 'node', 2: 'way', 3: 'relation' };
// map tiles number their places osm_id * 10 + type; only a hint, checked against the name before it's trusted
const fidOsm = id => Number.isSafeInteger(id) && id > 10 && OSM_T[id % 10] ? OSM_T[id % 10] + '/' + Math.floor(id / 10) : null;
const squash = x => (x || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '');
const sameName = (a, b) => { const x = squash(a), y = squash(b); return !!x && !!y && (x === y || (Math.min(x.length, y.length) >= 4 && (x.includes(y) || y.includes(x)))); };
const savedOn = pl => new Date(pl.at || Date.now()).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
function linkFor(p) {
  if (!p?.ll || !p.name || ['blip', 'waypoint', 'mine', 'recent'].includes(p.kind) || /^(Waypoint|Dropped pin|Unmarked location|Near )/.test(p.name)) return null;
  const d = p._det, t = d?._tags;
  const pl = { name: p.name, ll: p.ll.slice(), cat: (d?.type || (p.kind === 'poi' ? p.sub : p.cat) || '').toLowerCase() };
  if (t) { pl.tags = keepTags(t); if (t._osm) pl.osm = t._osm; if (t.opening_hours) pl.hours = t.opening_hours; }
  if (d?.source === 'Google') { pl.gid = d.gid || undefined; pl.g = { phone: d.phone, website: d.website, address: d.address, type: d.type, week: d.week }; if (d.hours) pl.hours = d.hours; }
  if (!pl.osm && p.osm) pl.osm = p.osm;
  if (!pl.osm && p.props) { const o = fidOsm(p.props._fid); if (o) { pl.osm = o; pl.guess = 1; } }
  if (!pl.osm && !pl.gid && !t && p.kind !== 'poi') return null;   // a plain address or pin: an ordinary blip
  pl.at = Date.now();
  return pl;
}
// pick a blip icon that suits the place
const TYPE_BY = [[/parking/, 'parking'], [/fuel|charging/, 'fuel'], [/restaurant|fast.?food|food|takeaway|pizza|chip|burger|kebab/, 'food'], [/cafe|coffee/, 'coffee'],
  [/\bbar\b|\bpub\b|beer|biergarten|nightclub/, 'bar'], [/fitness|gym|sports.?centre|swimming/, 'gym'], [/school|college|university|kindergarten/, 'school'],
  [/hospital|doctor|clinic|pharmacy|chemist|dentist/, 'health'], [/bank|atm/, 'bank'], [/beach/, 'beach'], [/\bvet|pet/, 'pet'], [/cinema|theatre|music/, 'music'],
  [/airport|aerodrome/, 'airport'], [/car.?(repair|wash|dealer|rental)|garage|\bcar\b/, 'car'], [/\bpark\b|garden|nature/, 'park'],
  [/shop|supermarket|grocery|convenience|mall|clothes|retail|store|bakery|butcher/, 'shop']];
function typeFor(p) {
  const t = p._det?._tags || {}, pr = p.props || {};
  const s = [pr.class, pr.subclass, t.amenity, t.shop && 'shop ' + t.shop, t.leisure, t.tourism, p.cat, p._det?.type, p.kind === 'poi' && p.sub].filter(Boolean).join(' ').toLowerCase().replace(/_/g, ' ');
  for (const [re, k] of TYPE_BY) if (re.test(s)) return k;
  return 'star';
}
// look the place up by its OSM id: tags, null (deleted or no longer a named place) or undefined (couldn't ask)
async function osmById(osm, signal) {
  const [type, id] = (osm || '').split('/');
  if (!/^(node|way|relation)$/.test(type) || !/^\d+$/.test(id || '')) return null;
  const j = await overpassFast(`[out:json][timeout:10];${type}(${id});out tags center;`, signal);
  if (!j) return undefined;
  const el = (j.elements || [])[0];
  if (!el?.tags?.name) return null;
  return { ...el.tags, _osm: osm, _ll: llOf(el) };
}
// check a saved place against the live map. Updates b.place (and moves the blip if the business moved a little).
// state: ok | renamed | gone | off (couldn't check) | lost (never linked, and nothing found by name)
async function livePlace(b, signal) {
  const pl = b.place, was = pl.name;
  let d = null, state = 'ok', at = null;
  // the map's own copy (OSM) decides where the blip sits; Google pins can be 100 m off what the map draws
  let t = pl.osm ? await osmById(pl.osm, signal) : null;
  if (t && pl.guess && !sameName(t.name, pl.name)) t = null;   // the tile's id didn't point at this place
  if (pl.gid && gCfg().key) {
    const g = await googleById(pl.gid, signal).catch(e => { if (e.name === 'AbortError') throw e; return null; });
    if (g?.gone) state = 'gone';
    else if (g) { d = g; pl.g = { phone: g.phone, website: g.website, address: g.address, type: g.type, week: g.week }; if (g.hours) pl.hours = g.hours; if (g.name) pl.name = g.name; }
  }
  if (d) {   // details from Google; still keep the OSM link and its position up to date when we can
    if (!t && t !== undefined) { const f = await placeTags({ name: pl.name, ll: pl.ll }, signal).catch(e => { if (e.name === 'AbortError') throw e; return undefined; }); if (f && (!f.name || sameName(f.name, pl.name))) t = f; }
    if (t) { pl.osm = t._osm || pl.osm; delete pl.guess; pl.tags = keepTags(t); at = t._ll; }
  } else if (state !== 'gone') {
    if (t === undefined) return { state: 'off' };
    if (!t) {   // gone, or never linked: it may have been mapped again, so look for it by name where it was
      const f = await placeTags({ name: pl.name, ll: pl.ll }, signal);
      if (f === undefined) return { state: 'off' };
      if (f && (!f.name || sameName(f.name, pl.name))) t = f;
      else if (pl.osm && !pl.guess) state = 'gone';
      else { delete pl.osm; delete pl.guess; pl.seen = Date.now(); V.saveBlips(); return { state: 'lost' }; }
    }
    if (t) {
      pl.osm = t._osm || pl.osm; delete pl.guess;
      pl.tags = keepTags(t); if (!pl.g) pl.hours = t.opening_hours || null;
      if (t.name && !sameName(t.name, pl.name)) { state = 'renamed'; pl.name = t.name; }
      at = t._ll; d = fromOsm({ ll: b.ll }, t);
    }
  }
  let moved = false;
  if (at && state !== 'gone') {
    const m = V.haversine(at, b.ll);
    if (m > 25 && m < 1000) { b.ll = at.slice(); pl.ll = at.slice(); moved = true; }
  }
  pl.seen = Date.now();
  if (state === 'gone') pl.gone = pl.gone || Date.now(); else delete pl.gone;
  V.saveBlips();
  return { d, state, was, moved };
}
// what we saved, in the card's shape
function savedDetails(p, pl) {
  const d = pl.g ? { photos: [], chips: [], source: 'Google', ...pl.g } : fromOsm(p, { ...(pl.tags || {}), _osm: pl.osm && !pl.guess ? pl.osm : undefined });
  if (pl.hours) {
    d.status = hoursStatus(pl.hours);
    const w = parseHours(pl.hours);
    if (!d.week && w) d.week = DAY_LONG.map((n, i) => [n, w[i].length ? w[i].map(([a, b]) => b - a >= 1440 ? 'Open 24 hours' : hhmm(a) + '–' + hhmm(b)).join(', ') : 'Closed']);
  }
  return d;
}
const WARN_IC = 'M12 2l10 18H2zm-1 7v5h2V9zm0 7v2h2v-2z';
function linkNote(html, kind) { const n = $('psLink'); n.className = 'ps-link ' + (kind || ''); n.innerHTML = svg(kind === 'warn' ? WARN_IC : IC.saved) + `<span>${html}</span>`; n.hidden = false; }
async function loadSaved(p, signal) {
  const b = p.blip, pl = b.place, src = pl.gid && gCfg().key ? 'Google Maps' : 'OpenStreetMap';
  const showSaved = () => { clearCard(); const d = savedDetails(p, pl); d.saved = savedOn(pl); render(p, d); };
  showSaved();
  linkNote('Saved place. Checking for changes…', 'wait');
  let r;
  try { r = await livePlace(b, signal); } catch (e) { if (e.name === 'AbortError') return; r = { state: 'off' }; }
  if (cur !== p) return;
  if (r.state === 'off') { linkNote(`Couldn't check for changes right now. Showing what you saved on ${esc(savedOn(pl))}.`, 'warn'); return; }
  if (r.state === 'gone') { showSaved(); linkNote(`This place has gone from the map. Showing what you saved on ${esc(savedOn(pl))}.`, 'warn'); return; }
  if (r.state === 'lost') { linkNote(`Couldn't find this place on the map. Showing what you saved on ${esc(savedOn(pl))}.`, 'warn'); return; }
  clearCard(); render(p, r.d); p._det = r.d;
  if (r.moved) showPin(b.ll);
  if (r.state === 'renamed') linkNote(`Now called <b>${esc(pl.name)}</b> on the map (was ${esc(r.was)}).`, 'warn');
  else linkNote(`Saved place, linked to ${src}.${r.moved ? ' Moved to where it is on the map now.' : ''}`);
  if (r.d?.source !== 'Google' && pl.tags) { const ph = await photoFor(pl.tags, signal).catch(() => null); if (cur === p && ph) { r.d.photos = [{ src: ph, credit: 'Wikimedia Commons' }]; render(p, r.d); } }
}
// a new blip linked to a place: fill in its id and saved copy in the background
function linked(b) {
  const pl = b?.place; if (!pl || pl.tags || pl.g) return;   // already has its saved copy from the card
  livePlace(b).catch(() => {});
}
// open / closed badge on linked blips, worked out on the phone from the saved hours (no network)
const blipStatus = b => b?.place && !b.place.gone ? hoursStatus(b.place.hours) : null;
function paintBlipStatus() {
  document.querySelectorAll('#map .blip').forEach(el => {
    const b = el._blip, st = blipStatus(b), gone = !!b?.place?.gone;
    let i = el.querySelector('.bst');
    if (!st && !gone) { i?.remove(); return; }
    if (!i) { i = document.createElement('i'); el.appendChild(i); }
    i.className = 'bst ' + (gone ? 'gone' : st.open ? 'open' : 'shut');
    el.title = b.name + (gone ? ' (gone from the map)' : ` (${st.open ? 'Open' : 'Closed'}, ${st.text})`);
  });
}
window.viBlipsDrawn = paintBlipStatus;
setInterval(paintBlipStatus, 60000);
function close() {
  if (!cur && sheet.hidden) return;
  cur = null; detAbort?.abort();
  sheet.classList.remove('up'); document.body.classList.remove('placeOpen');
  setTimeout(() => { if (!cur) sheet.hidden = true; }, 220);
  hidePin();
}
let pinM = null;
let ringM = null;
function showPin(ll) {
  hidePin();
  const ui = document.body.dataset.ui;
  if (V.T().game) {   // game styles: white cursor ring, like picking something on the game map
    if (V.isRouted(ll)) return;               // it already has its coloured destination ring
    if (!ringM) { const el = document.createElement('div'); el.className = 'selRing'; ringM = new maplibregl.Marker({ element: el }); }
    ringM.getElement().innerHTML = V.ringSvg('#ffffff', ui);
    ringM.setLngLat(ll).addTo(map); return;
  }
  if (!pinM) { const el = document.createElement('div'); el.className = 'selPin'; pinM = new maplibregl.Marker({ element: el, anchor: 'bottom' }); }
  pinM.setLngLat(ll).addTo(map);
}
function hidePin() { pinM?.remove(); ringM?.remove(); }
$('psClose').onclick = () => { window.viFx?.('close'); close(); V.cancelAddStop(); };
$('psStop').onclick = () => { const p = cur; if (!p) return; window.viFx?.('select'); close(); V.addStop(p.ll, p.name); };
$('psGo').onclick = () => {
  const p = cur; if (!p) return; window.viFx?.('select');
  close(); V.setDest(p.ll, p.name);
};
$('psCall').onclick = () => { location.href = 'tel:' + $('psCall').dataset.tel.replace(/\s/g, ''); };
$('psSave').onclick = () => {
  const p = cur; if (!p) return;
  if (p.blip) { V.openDialog(p.blip); return; }
  const place = linkFor(p);   // dropped on a business or map feature: keep a link to it, plus a copy of its details
  V.openDialog(null, p.ll, { name: (p.name || '').slice(0, 40), type: place ? typeFor(p) : undefined, place });
};
$('psShare').onclick = async () => {
  const p = cur; if (!p) return;
  const url = `https://www.openstreetmap.org/?mlat=${p.ll[1].toFixed(5)}&mlon=${p.ll[0].toFixed(5)}#map=18/${p.ll[1].toFixed(5)}/${p.ll[0].toFixed(5)}`;
  try { if (navigator.share) { await navigator.share({ title: p.name, text: p.name, url }); return; } } catch { return; }
  try { await navigator.clipboard.writeText(`${p.name} ${url}`); V.toast('Link copied'); } catch { V.toast(url, 5000); }
};
// drag the sheet down to close (phone)
(() => {
  let y0 = null;
  sheet.addEventListener('touchstart', e => { if (e.target.closest('button')) return; y0 = e.touches[0].clientY; }, { passive: true });
  sheet.addEventListener('touchmove', e => { if (y0 == null) return; const dy = Math.max(0, e.touches[0].clientY - y0); sheet.style.transform = `translateY(${dy}px)`; }, { passive: true });
  sheet.addEventListener('touchend', e => {
    if (y0 == null) return; const dy = e.changedTouches[0].clientY - y0; y0 = null; sheet.style.transform = '';
    if (dy > 80) close();
  });
})();
window.viPlace = { open, close, isOpen: () => !!cur, linkFor, typeFor, linked, status: blipStatus, live: livePlace };
paintBlipStatus();
document.addEventListener('keydown', e => { if (e.key === 'Escape') { close(); closeDetails(); } });

// ============ globe (style) + layers (Map Details) buttons ============
$('styleBtn').innerHTML = svg(IC.globe); $('styleBtn').title = 'Map style (S)';
const detBtn = document.createElement('button');
detBtn.id = 'detailsBtn'; detBtn.className = 'fab round'; detBtn.title = 'Map details (L)'; detBtn.innerHTML = svg(IC.layers);
$('styleBtn').after(detBtn);

const TILES = [
  ['places', 'Places', `<svg viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#3b4250"/><path d="M0 40h64M24 0v64" stroke="#9aa3b2" stroke-width="7"/><path d="M41 12a9 9 0 019 9c0 7-9 17-9 17s-9-10-9-17a9 9 0 019-9z" fill="#ff6fa8" stroke="#111" stroke-width="2"/><circle cx="41" cy="21" r="3.4" fill="#111"/></svg>`],
  ['b3d', '3D Buildings', `<svg viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#3b4250"/><path d="M12 48V26l12-6 12 6v22z" fill="#7f9ce8"/><path d="M24 20v28M36 48V30l10-5 8 4v19z" fill="#5d79c6"/><path d="M12 26l12-6 12 6-12 6z" fill="#a9bdf2"/><path d="M0 52h64" stroke="#9aa3b2" stroke-width="5"/></svg>`],
  ['transit', 'Public Transport', `<svg viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#3b4250"/><path d="M0 46l64-12M0 54l64-12" stroke="#6fc3ff" stroke-width="4"/><rect x="14" y="10" width="36" height="26" rx="8" fill="#e8eefc" stroke="#111" stroke-width="2.5"/><path d="M18 16h28v8H18z" fill="#3b4250"/><circle cx="22" cy="30" r="2.5" fill="#111"/><circle cx="42" cy="30" r="2.5" fill="#111"/></svg>`],
  ['bike', 'Bicycle', `<svg viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#3b4250"/><path d="M40 0v64M0 40h64" stroke="#5be36a" stroke-width="4"/><circle cx="18" cy="42" r="9" fill="#e8eefc" stroke="#111" stroke-width="2.5"/><circle cx="40" cy="42" r="9" fill="#e8eefc" stroke="#111" stroke-width="2.5"/><path d="M18 42l8-14h10l4 14M26 28l-3-6" stroke="#111" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="34" cy="17" r="4" fill="#e8eefc" stroke="#111" stroke-width="2"/></svg>`],
  ['parking', 'Parking', `<svg viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#3b4250"/><path d="M44 10v54M54 10v54" stroke="#f2c84b" stroke-width="3"/><circle cx="24" cy="24" r="15" fill="#fff" stroke="#111" stroke-width="3"/><path d="M19 33V15h7a5.5 5.5 0 010 11h-7" stroke="#111" stroke-width="4" fill="none"/></svg>`],
  ['lights', 'Traffic Lights', `<svg viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#3b4250"/><path d="M34 0v64M0 40h64" stroke="#9aa3b2" stroke-width="6"/><rect x="12" y="8" width="16" height="40" rx="8" fill="#e8eefc" stroke="#111" stroke-width="2.5"/><circle cx="20" cy="17" r="4.5" fill="#ef4040"/><circle cx="20" cy="28" r="4.5" fill="#f5c623"/><circle cx="20" cy="39" r="4.5" fill="#3cd86a"/></svg>`],
  ['cams', 'Speed Cameras', `<svg viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#3b4250"/><path d="M0 48h64" stroke="#9aa3b2" stroke-width="6"/><path d="M30 30v18" stroke="#e8eefc" stroke-width="4"/><rect x="10" y="12" width="32" height="20" rx="3" fill="#e8eefc" stroke="#111" stroke-width="2.5"/><circle cx="20" cy="22" r="5" fill="#111"/><path d="M43 16l11-5v22l-11-5z" fill="#e8eefc" stroke="#111" stroke-width="2.5" stroke-linejoin="round"/><rect x="14" y="6" width="12" height="6" rx="1.5" fill="#ff5a5a" stroke="#111" stroke-width="2"/></svg>`],
  ['saved', 'Saved Blips', `<svg viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#3b4250"/><path d="M36 0v64M36 30h28" stroke="#9aa3b2" stroke-width="6"/><path d="M12 10h18v26l-9-6-9 6z" fill="#e8eefc" stroke="#111" stroke-width="2.5"/><path d="M21 40l6 14h-12z" fill="#2f8cff"/></svg>`],
  ['traffic', 'Live Traffic', `<svg viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#3b4250"/><path d="M20 64V0M44 64V0" stroke="#9aa3b2" stroke-width="14"/><path d="M20 64V34" stroke="#ef4040" stroke-width="6"/><path d="M20 34V0" stroke="#f5c623" stroke-width="6"/><path d="M44 64V0" stroke="#3cd86a" stroke-width="6"/></svg>`],   // only offered with a TomTom key
];
const det = document.createElement('section');
det.id = 'detailsSheet'; det.hidden = true;
det.innerHTML = `<div class="grab"></div>
  <div class="ps-head"><div><h2>Map Details</h2></div><button class="ps-x" id="detClose" aria-label="Close">${svg(IC.x)}</button></div>
  <div class="det-grid">${TILES.map(([k, l, art]) => `<button class="det-tile" data-k="${k}"><span class="art">${art}</span><span class="lbl">${l}</span></button>`).join('')}</div>
  <div id="trafficKey" hidden></div>
`;
document.body.appendChild(det);
function paintDetails() {
  det.querySelectorAll('.det-tile').forEach(b => b.classList.toggle('on', !!D[b.dataset.k]));
  det.querySelector('[data-k="traffic"]').hidden = !store.get(TT_KEY, '');
}
function openDetails() {
  close(); V.hideResults(); endSearch();
  paintDetails(); det.hidden = false; document.body.classList.add('detailsOpen');
  requestAnimationFrame(() => det.classList.add('up')); window.viFx?.('open');
}
function closeDetails() {
  if (det.hidden) return;
  det.classList.remove('up'); document.body.classList.remove('detailsOpen');
  setTimeout(() => { if (!det.classList.contains('up')) det.hidden = true; }, 220);
}
detBtn.onclick = () => det.hidden ? openDetails() : (window.viFx?.('close'), closeDetails());
$('detClose').onclick = () => { window.viFx?.('close'); closeDetails(); };
det.addEventListener('click', e => {
  const t = e.target.closest('.det-tile'); if (!t) return;
  D[t.dataset.k] = !D[t.dataset.k]; saveD(); paintDetails(); applyDetails(); window.viFx?.('select');
});

// ============ Settings ============
const sw = (id, label, sub, icon, cls = '') => `<label class="det-row ${cls}"><span class="ic">${svg(icon)}</span><span class="t">${label}<small>${sub}</small></span><input type="checkbox" id="${id}"><i class="sw"></i></label>`;
const setS = document.createElement('section');
setS.id = 'settingsSheet'; setS.hidden = true;
setS.innerHTML = `<div class="grab"></div>
  <div class="ps-head"><div><h2>Settings</h2></div><button class="ps-x" id="setClose" aria-label="Close">${svg(IC.x)}</button></div>
  <h4 class="set-h phone-only">Driving</h4>
  <div class="det-rows phone-only">
    ${sw('setCamAlerts', 'Speed camera alerts', 'Warns you when driving towards a camera', (window.VI_GLYPH || {}).speedcam || '')}
    ${sw('setMobCams', 'Possible mobile cameras', 'Off by default. Warns near spots where mobile camera vans work (official lists for <span id="mobAreas">Wales</span>, updated weekly). A van may not be there.', (window.VI_GLYPH || {}).speedcam || '')}
    ${sw('setCamSound', 'Alert sound', 'Beep and vibrate with the warning', 'M3 9h4l5-4v14l-5-4H3zm13.5 3a4.5 4.5 0 00-2.5-4v8a4.5 4.5 0 002.5-4z')}
    ${sw('setVoice', 'Spoken directions', 'Read out each turn while you drive', 'M12 2a3 3 0 013 3v6a3 3 0 01-6 0V5a3 3 0 013-3zm-7 9h2a5 5 0 0010 0h2a7 7 0 01-6 6.9V21h-2v-3.1A7 7 0 015 11z')}
    ${sw('setLaneGuide', 'Lane guidance', 'Show which lane to be in at junctions and roundabouts, where lanes are mapped', 'M3 3h2v18H3zm16 0h2v18h-2zM11 21v-9H8l4-6 4 6h-3v9z')}
    ${sw('setQuiet', 'Quiet map while driving', 'Only show fuel, car parks and big landmarks during a route', 'M12 2a7 7 0 017 7c0 5-7 13-7 13S5 14 5 9a7 7 0 017-7zm0 4.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5z')}
    ${sw('setLimit', 'Speed limit sign', 'Show the limit for the road you are on', 'M12 2a10 10 0 110 20 10 10 0 010-20zm0 3a7 7 0 100 14 7 7 0 000-14z')}
  </div>
  <div class="set-g phone-only" id="setVoiceBox">
    <label>Voice <select id="setVoiceName"></select></label>
    <button type="button" class="btn ghost" id="setVoiceTest">Test voice</button>
  </div>
  <h4 class="set-h">Navigation preferences</h4>
  <div class="det-rows" id="setRouteOpts">
    ${sw('setAvoidTolls', 'Avoid tolls', 'Skip toll roads and toll bridges when there is another way', 'M4 3h3v18H4zm5 6h11v4H9zm2 1v2h2v-2zm4 0v2h2v-2z')}
    ${sw('setAvoidMotorways', 'Avoid motorways', 'Use other roads instead of motorways where possible', 'M9 2h2l-2 20H7zm4 0h2l2 20h-2zM11.2 6h1.6v3h-1.6zm0 5h1.6v3h-1.6zm0 5h1.6v3h-1.6z')}
    ${sw('setAvoidFerries', 'Avoid ferries', 'Drive round instead of taking a car ferry', 'M4 15l1.5-5H11V5h2v5h5.5L20 15zM2 18c2 0 2-1.2 4-1.2s2 1.2 4 1.2 2-1.2 4-1.2 2 1.2 4 1.2 2-1.2 4-1.2V19c-2 0-2 1.2-4 1.2S16 19 14 19s-2 1.2-4 1.2S8 19 6 19s-2 1.2-4 1.2z')}
    ${sw('setAvoidUnpaved', 'Avoid unpaved roads', 'Never route down dirt or gravel tracks', 'M3 20L9 4h2l-1.5 16zm18 0L15 4h-2l1.5 16zM11 20l.4-4h1.2l.4 4z')}
    ${sw('setAvoidLanes', 'Avoid back lanes', 'Stick to A and B roads, even if it takes a little longer', 'M12 2l9 9-9 11-9-11zm0 3.2L6 11l6 7.4 6-7.4z')}
  </div>
  <p class="set-note">These apply to driving routes.</p>
  <h4 class="set-h">Traffic and road closures (optional)</h4>
  <div class="set-g">
    <p>Paste a free TomTom API key to see live traffic on the map and to route around roads that are closed right now (roadworks, crashes, events). Get one at developer.tomtom.com, no card needed. Turn traffic on or off in Map Details. While you drive, only slow and closed roads are coloured. Leave empty for no traffic and only the closures mapped on OpenStreetMap.</p>
    <input id="setTKey" type="password" placeholder="TomTom API key" autocomplete="off" spellcheck="false">
    <small id="setTUse"></small>
  </div>
  <h4 class="set-h gta-only">Game style</h4>
  <div class="det-rows gta-only">
    ${sw('setCross', 'Crosshair', 'Snap to places with a cursor', 'M12 2a10 10 0 110 20 10 10 0 010-20zm0 2.2a7.8 7.8 0 100 15.6 7.8 7.8 0 000-15.6zM11 1h2v5h-2zm0 17h2v5h-2zM1 11h5v2H1zm17 0h5v2h-5z')}
    ${sw('setSound', 'Map sounds', 'Menu and cursor sound effects', 'M3 9h4l5-4v14l-5-4H3zm13.5 3a4.5 4.5 0 00-2.5-4v8a4.5 4.5 0 002.5-4zM14 3.2v2.1a7 7 0 010 13.4v2.1a9 9 0 000-17.6z')}
  </div>
  <h4 class="set-h">Place details (optional)</h4>
  <div class="set-g">
    <p>Paste a Google Places API key to get opening hours, phone numbers and photos for nearly every business. Leave empty to use free OpenStreetMap data.</p>
    <input id="setGKey" type="password" placeholder="Google API key" autocomplete="off" spellcheck="false">
    <label>Max lookups per day <input id="setGDaily" type="number" min="0" max="500" step="5"></label>
    <small id="setGUse"></small>
  </div>`;
document.body.appendChild(setS);
function paintSettings() {
  $('setCamAlerts').checked = !!D.camAlerts; $('setMobCams').checked = !!D.mobCams; $('setCamSound').checked = D.camSound !== false; $('setLimit').checked = D.limit !== false; $('setQuiet').checked = D.quietNav !== false; $('setLaneGuide').checked = D.laneGuide !== false;
  Object.entries(AVOID).forEach(([id, k]) => { $(id).checked = !!D[k]; });
  const tk = store.get(TT_KEY, ''), tu = store.get('vimap.ttuse.v1', {});
  $('setTKey').value = tk;
  $('setTUse').textContent = tk ? `Used on this device this month: ${tu.m === new Date().toISOString().slice(0, 7) ? tu.n : 0} closure lookups (2,500 free), ${(window.viTraffic?.usage() || 0).toLocaleString('en-GB')} traffic map tiles (200,000 free)` : '';
  const vo = window.viVoice;
  $('setVoice').checked = !!vo?.on; $('setVoiceBox').hidden = !vo?.supported;
  if (vo) $('setVoiceName').innerHTML = '<option value="">Automatic (British English)</option>' + vo.list().map(v => `<option value="${esc(v.uri)}"${v.uri === vo.voice ? ' selected' : ''}>${esc(v.name)} (${esc(v.lang)})</option>`).join('');
  $('setCross').checked = D.crosshair !== false; $('setSound').checked = store.get('vimap.sound.v1', true) !== false;
  const g = window.viGoogle.cfg(); $('setGKey').value = g.key || ''; $('setGDaily').value = g.daily || 30;
  $('setGUse').textContent = g.key ? `Used today: ${window.viGoogle.usage().n} of ${g.daily || 30}` : '';
}
function openSettings() {
  close(); closeDetails(); V.hideResults(); endSearch();
  if (V.S.mode === 'pause') document.getElementById('modeBtn').click();
  paintSettings(); setS.hidden = false; document.body.classList.add('detailsOpen');
  requestAnimationFrame(() => setS.classList.add('up'));
}
function closeSettings() { setS.classList.remove('up'); document.body.classList.remove('detailsOpen'); setTimeout(() => { if (!setS.classList.contains('up')) setS.hidden = true; }, 220); }
window.viSettings = openSettings;
$('setClose').onclick = closeSettings;
$('setCamAlerts').onchange = e => { D.camAlerts = e.target.checked; saveD(); };
$('setMobCams').onchange = e => { D.mobCams = e.target.checked; saveD(); if (D.mobCams) loadMobCams(); applyDetails(); };
$('setCamSound').onchange = e => { D.camSound = e.target.checked; saveD(); };
$('setVoice').onchange = e => { window.viVoice?.setOn(e.target.checked); if (e.target.checked) window.viVoice?.test(); };
$('setVoiceName').onchange = e => window.viVoice?.setVoice(e.target.value);
$('setVoiceTest').onclick = () => window.viVoice?.test();
// route options: app.js reads them through viRouteOpts and asks for a new route when one changes
const AVOID = { setAvoidTolls: 'avoidTolls', setAvoidMotorways: 'avoidMotorways', setAvoidFerries: 'avoidFerries', setAvoidUnpaved: 'avoidUnpaved', setAvoidLanes: 'avoidLanes' };
const TT_KEY = 'vimap.tomtom.v1';
window.viRouteOpts = () => ({ tomtom: store.get(TT_KEY, ''), tolls: !!D.avoidTolls, motorways: !!D.avoidMotorways, ferries: !!D.avoidFerries, unpaved: !!D.avoidUnpaved, lanes: !!D.avoidLanes });
$('setTKey').onchange = e => { store.set(TT_KEY, e.target.value.trim()); paintSettings(); applyDetails(); window.__vimap?.routeOptsChanged?.(); };
Object.entries(AVOID).forEach(([id, k]) => { $(id).onchange = e => { D[k] = e.target.checked; saveD(); window.__vimap?.routeOptsChanged?.(); }; });
$('setQuiet').onchange = e => { D.quietNav = e.target.checked; saveD(); applyDetails(); };
$('setLaneGuide').onchange = e => { D.laneGuide = e.target.checked; saveD(); };
$('setLimit').onchange = e => { D.limit = e.target.checked; saveD(); applyDetails(); };
$('setCross').onchange = e => { D.crosshair = e.target.checked; saveD(); };
$('setSound').onchange = () => { $('soundBtn').click(); setTimeout(paintSettings, 0); };
$('setGKey').onchange = e => { window.viGoogle.set({ key: e.target.value.trim() }); paintSettings(); };
$('setGDaily').onchange = e => { window.viGoogle.set({ daily: Math.max(0, Math.min(500, +e.target.value || 0)) }); paintSettings(); };
const setBtn = document.createElement('button'); setBtn.className = 'btn wide ghost'; setBtn.id = 'settingsBtn'; setBtn.textContent = 'Settings';
$('legendStyle').after(setBtn); setBtn.onclick = openSettings;
document.addEventListener('keydown', e => {
  if (e.target.closest('input,textarea')) return;
  if (e.key === 'l' || e.key === 'L') detBtn.click();
});
map.on('click', () => { if (!det.hidden) closeDetails(); });

// ============ apply details to the map ============
const vis = (id, on) => { try { if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none'); } catch {} };
const T = () => V.T();
function ensureLayers() {
  let st; try { st = map.getStyle(); } catch { return; } if (!st?.layers?.length || !map.getSource('omt')) return;
  const beforeLabels = map.getLayer('road-label') ? 'road-label' : undefined;
  const c = T().c || {};
  try {
    if (!map.getLayer('x-bike')) map.addLayer({ id: 'x-bike', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom: 12,
      filter: ['any', ['==', ['get', 'subclass'], 'cycleway'], ['match', ['get', 'bicycle'], ['designated'], true, false]],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#2fbf4a', 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 1.4, 17, 4.5], 'line-dasharray': [3, 1.2] } }, beforeLabels);
    if (!map.getLayer('x-rail')) map.addLayer({ id: 'x-rail', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom: 8,
      filter: ['all', ['match', ['get', 'class'], ['rail', 'transit'], true, false], ['!', ['has', 'service']]],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#3d8bff', 'line-width': ['interpolate', ['linear'], ['zoom'], 8, 1.5, 16, 5] } }, beforeLabels);
    const sym = (id, test, minz) => {
      if (map.getLayer(id)) return;
      map.addLayer({ id, type: 'symbol', source: 'omt', 'source-layer': 'poi', minzoom: minz, filter: test,
        layout: { 'icon-image': ['concat', 'poi-', ['get', 'class'], '-', ['coalesce', ['get', 'subclass'], '']], 'icon-size': 0.8,
          'icon-allow-overlap': false, 'text-field': ['get', 'name'], 'text-font': [T().font || 'Inter Regular'], 'text-size': 11,
          'text-offset': [0, 1.3], 'text-anchor': 'top', 'text-optional': true, 'text-max-width': 8,
          ...(T().upper ? { 'text-transform': 'uppercase' } : {}) },
        paint: { 'text-color': c.label || '#333', 'text-halo-color': c.halo || '#fff', 'text-halo-width': 1.4 } });
    };
    sym('x-transit', ['match', ['get', 'class'], ['bus', 'railway', 'aerialway', 'ferry_terminal'], true, false], 14);
    sym('x-parking', ['match', ['get', 'class'], ['parking'], true, false], 14);
    if (!map.getSource('x-cams')) map.addSource('x-cams', { type: 'geojson', data: camData() });
    const camImg = T().ui === 'uk' ? 'x-cam-uk' : 'poi-speed_camera-';
    if (T().ui === 'uk' && !map.hasImage('x-cam-uk')) map.addImage('x-cam-uk', ukCamSign(), { pixelRatio: 2 });
    if (!map.getLayer('x-cams')) map.addLayer({ id: 'x-cams', type: 'symbol', source: 'x-cams', minzoom: 10,
      layout: { 'icon-image': camImg, 'icon-size': ['interpolate', ['linear'], ['zoom'], 10, 0.6, 15, 0.95], 'icon-allow-overlap': true, 'symbol-sort-key': 0 } });
    if (!map.getSource('x-mobcams')) map.addSource('x-mobcams', { type: 'geojson', data: mobData() });
    if (!map.getLayer('x-mobcams')) map.addLayer({ id: 'x-mobcams', type: 'symbol', source: 'x-mobcams', minzoom: 10,
      layout: { 'icon-image': 'poi-mobile_camera-', 'icon-size': ['interpolate', ['linear'], ['zoom'], 10, 0.6, 15, 0.95], 'icon-allow-overlap': true } }, 'x-cams');
    if (!map.getSource('x-lights')) map.addSource('x-lights', { type: 'geojson', data: lightsData() });
    if (!map.hasImage('x-light')) map.addImage('x-light', lightIcon(), { pixelRatio: 2 });
    if (!map.getLayer('x-lights')) map.addLayer({ id: 'x-lights', type: 'symbol', source: 'x-lights', minzoom: 14,
      layout: { 'icon-image': 'x-light', 'icon-size': ['interpolate', ['linear'], ['zoom'], 14, 0.6, 18, 1], 'icon-allow-overlap': true } });
  } catch (e) { /* style still loading; try again on the next styledata */ }
  applyDetails();
}
// what's left on the map while navigating: things a driver might stop for, plus big landmarks
const TRANSIT = ['bus', 'railway', 'aerialway', 'ferry_terminal'];
const NAV_KEEP = ['fuel', 'hospital', 'attraction', 'museum', 'castle', 'stadium', 'zoo', 'theme_park', 'railway', 'ferry_terminal', 'airport'];
const isMatch = list => ['match', ['get', 'class'], list, true, false];
const baseF = {};   // each layer's own filter from the style, so ours can be added on top
function setF(id, extra) {
  if (!map.getLayer(id)) return;
  if (!baseF[id] || baseF[id].style !== map.style) baseF[id] = { style: map.style, f: map.getFilter(id) };
  const f = extra.length ? ['all', ...(baseF[id].f ? [baseF[id].f] : []), ...extra] : baseF[id].f;
  try { map.setFilter(id, f || null); } catch {}
}
const quiet = () => !!(V.S.navActive && D.quietNav !== false);
function applyDetails() {
  const q = quiet(), noTransit = ['!', isMatch(TRANSIT)];
  ['poi-15', 'poi-16', 'poi-17'].forEach(id => {
    vis(id, D.places);
    // bus stops and stations only appear with Public transport switched on (they have their own layer then)
    setF(id, [noTransit, ...(q ? [isMatch(NAV_KEEP)] : [])]);
  });
  // while navigating: no bus stops, even with Public transport on; car parks always show
  setF('x-transit', q ? [['!', isMatch(['bus'])]] : []);
  vis('buildings-3d', D.b3d);
  vis('x-bike', D.bike); vis('x-rail', D.transit); vis('x-transit', D.transit); vis('x-parking', D.parking || q);
  vis('x-lights', D.lights); vis('x-cams', D.cams); vis('x-mobcams', D.cams && D.mobCams);
  window.viTraffic?.set(D.traffic, store.get(TT_KEY, ''));
  if (D.cams) loadCams();
  document.body.classList.toggle('hideBlips', !D.saved);
  document.body.classList.toggle('noLimit', !D.limit);
  if (D.lights) loadLights();
}
window.viNavChange = () => { try { applyDetails(); } catch {} };
map.on('styledata', () => { if (!map.getLayer('x-bike') || !map.getLayer('x-lights') || !map.getLayer('x-cams') || !map.getLayer('x-mobcams')) ensureLayers(); });
map.on('load', ensureLayers);
if (map.isStyleLoaded()) ensureLayers();

// traffic lights from OpenStreetMap, fetched per area as you browse
const lightCells = new Map(); let lightFeats = [];
function lightsData() { return { type: 'FeatureCollection', features: lightFeats }; }
function lightIcon() {
  const cv = document.createElement('canvas'); cv.width = 28; cv.height = 52; const g = cv.getContext('2d');
  g.fillStyle = '#f4f6fb'; g.strokeStyle = '#111'; g.lineWidth = 3;
  g.beginPath(); g.roundRect(3, 2, 22, 48, 9); g.fill(); g.stroke();
  [['#ef4040', 13], ['#f5c623', 26], ['#3cd86a', 39]].forEach(([col, y]) => { g.fillStyle = col; g.beginPath(); g.arc(14, y, 5.5, 0, 7); g.fill(); });
  return g.getImageData(0, 0, 28, 52);
}
let lightT;
function loadLights() {
  if (lightT) return;
  lightT = setTimeout(async () => {
    lightT = null;
    if (!D.lights || map.getZoom() < 14) return;
    const b = map.getBounds(), cell = 0.02;
    const cells = [];
    for (let x = Math.floor(b.getWest() / cell); x <= Math.floor(b.getEast() / cell); x++)
      for (let y = Math.floor(b.getSouth() / cell); y <= Math.floor(b.getNorth() / cell); y++) {
        const k = x + ',' + y; if (!lightCells.has(k)) cells.push([x, y, k]);
      }
    for (const [x, y, k] of cells.slice(0, 6)) {
      lightCells.set(k, 'loading');
      const bb = `${(y * cell).toFixed(3)},${(x * cell).toFixed(3)},${((y + 1) * cell).toFixed(3)},${((x + 1) * cell).toFixed(3)}`;
      const j = await overpass(`[out:json][timeout:10];node["highway"="traffic_signals"](${bb});out;`).catch(() => null);
      if (!j) { lightCells.delete(k); continue; }
      lightCells.set(k, true);
      for (const n of j.elements || []) lightFeats.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [n.lon, n.lat] }, properties: {} });
      map.getSource('x-lights')?.setData(lightsData());
    }
  }, 500);
}
map.on('moveend', () => { if (D.lights) loadLights(); });

// ============ fixed speed cameras (OpenStreetMap), with a warning on approach ============
function camPoints() { const out = gbCams ? gbCams.slice() : []; for (const [k, c] of Object.entries(camStore)) if (!inGB(...k.split(',').map(Number))) out.push(...(c.p || [])); return out; }
function camData() {
  return { type: 'FeatureCollection', features: camPoints().map(([lon, lat, sp]) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat] }, properties: { sp: sp || '' } })) };
}
function ukCamSign() {
  // UK traffic sign 880 (speed camera): drawn from the sign's own proportions (800 x 660 units)
  const W = 64, H = 53, k = W / 800, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
  g.scale(k, k);
  g.fillStyle = '#000'; g.beginPath(); g.roundRect(0, 0, 800, 660, 40); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.roundRect(24, 24, 752, 612, 22); g.fill();
  g.fillStyle = '#000';
  g.beginPath(); g.roundRect(72, 85, 410, 490, 52); g.fill();                    // camera body
  g.fillRect(503, 170, 30, 280); g.fillRect(555, 185, 30, 265);                  // bars
  g.fillRect(608, 225, 30, 275); g.fillRect(503, 470, 135, 30);                  // stepped bracket
  g.fillRect(640, 270, 88, 155);                                                 // lens hood
  g.strokeStyle = '#fff'; g.lineWidth = 26;
  g.beginPath(); g.arc(364, 175, 44, 0, 7); g.stroke();                          // small ring
  g.beginPath(); g.arc(235, 420, 88, 0, 7); g.stroke();                          // big ring
  return g.getImageData(0, 0, W, H);
}
async function loadCell(x, y) {
  const k = x + ',' + y; if (camLoading.has(k)) return; camLoading.add(k);
  const bb = `${(y * CELL).toFixed(2)},${(x * CELL).toFixed(2)},${((y + 1) * CELL).toFixed(2)},${((x + 1) * CELL).toFixed(2)}`;
  const j = await overpass(`[out:json][timeout:20];(node["highway"="speed_camera"](${bb});rel["type"="enforcement"]["enforcement"~"^(maxspeed|average_speed)$"](${bb});)->.a;(node.a;node(r.a:"device");node(r.a:"from");node(r.a:"to");node(r.a:"force"););out;rel.a;out tags;`).catch(() => null);
  camLoading.delete(k);
  if (!j) return;
  const els = j.elements || [], seen = new Set();
  const rels = els.filter(e => e.type === 'relation');
  const avg = rels.some(r => r.tags?.enforcement === 'average_speed');
  const pts = [];
  for (const n of els) {
    if (n.type !== 'node' || seen.has(n.id)) continue; seen.add(n.id);
    pts.push([n.lon, n.lat, (n.tags?.maxspeed || rels.find(r => r.tags?.maxspeed)?.tags.maxspeed || '').replace(' mph', ''), n.tags?.['speed_camera:type'] === 'average' || /average|specs/i.test((n.tags?.description || '') + (n.tags?.note || '')) || (avg && !n.tags?.highway) ? 1 : 0]);
  }
  camStore[k] = { t: Date.now(), p: pts };
  store.set(LS_CAM, camStore);
  map.getSource('x-cams')?.setData(camData());
}
// the whole of GB + Ireland comes from cams-gb.json (refreshed weekly by a GitHub job); live lookups only elsewhere
let gbCams = null, gbBox = null, gbTried = false;   // gbTried: no live lookups before we know whether the file loaded
const loadGbCams = () => fetch('cams-gb.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(j => {
  if (!j?.p?.length) return; gbCams = j.p; gbBox = j.bbox; map.getSource('x-cams')?.setData(camData());
}).catch(() => {}).finally(() => { gbTried = true; if (D.cams) loadCams(); });
loadGbCams();
setInterval(() => { if (!gbCams) loadGbCams(); }, 60000);   // no signal at start: try again
const inGB = (x, y) => gbBox && (x + 0.5) * CELL > gbBox[0] && (x + 0.5) * CELL < gbBox[2] && (y + 0.5) * CELL > gbBox[1] && (y + 0.5) * CELL < gbBox[3];
function loadCams() {
  if (camT) return;                      // one queued check is enough (the map moves every frame while following)
  camT = setTimeout(() => {
    camT = null;
    if (!D.cams || !gbTried) return;
    const want = [];
    const add = (lon, lat) => { const x = Math.floor(lon / CELL), y = Math.floor(lat / CELL); for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) if (!want.some(w => w[0] === x + dx && w[1] === y + dy)) want.push([x + dx, y + dy]); };   // nearest first
    if (S.pos) add(S.pos[0], S.pos[1]);
    if (map.getZoom() >= 10) add(map.getCenter().lng, map.getCenter().lat);
    const fresh = Date.now() - CAM_DAYS * 864e5;
    const todo = want.filter(([x, y]) => !inGB(x, y) && !(camStore[x + ',' + y]?.t > fresh));
    (async () => { for (const [x, y] of todo.slice(0, 9)) await loadCell(x, y); })();
  }, 600);
}
map.on('moveend', () => { if (D.cams) loadCams(); });
setInterval(() => { if (D.cams && S.pos) loadCams(); }, 60000);
map.getSource('x-cams')?.setData(camData());
// warning when driving towards one (works in every style, not just GTA)
let actx; function beep(n = 2) { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); [0, 0.22].slice(0, n).forEach(t => { const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = 1320; o.type = 'sine'; g.gain.setValueAtTime(0.0001, actx.currentTime + t); g.gain.exponentialRampToValueAtTime(0.35, actx.currentTime + t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + t + 0.16); o.connect(g).connect(actx.destination); o.start(actx.currentTime + t); o.stop(actx.currentTime + t + 0.18); }); } catch {} }
const camBox = document.createElement('div'); camBox.id = 'camAlert'; camBox.hidden = true; document.body.appendChild(camBox);
const camWarned = new Map();   // camera -> when we last warned. Coming back past it later warns again; two poles at one site warn once
const CAM_AGAIN = 3 * 60000;
function camSeen(c) {
  const now = Date.now(); let seen = false;
  for (const [k, w] of camWarned) { if (now - w.t > CAM_AGAIN) camWarned.delete(k); else if (V.haversine(w.c, c) < 120) { w.t = now; seen = true; } }
  if (!seen) camWarned.set(c.slice(0, 2).join(), { c, t: now });
  return seen;
}
const brg = (a, b) => { const r = Math.PI / 180, y = Math.sin((b[0] - a[0]) * r) * Math.cos(b[1] * r), x = Math.cos(a[1] * r) * Math.sin(b[1] * r) - Math.sin(a[1] * r) * Math.cos(b[1] * r) * Math.cos((b[0] - a[0]) * r); return (Math.atan2(y, x) / r + 360) % 360; };
// possible mobile camera sites (official lists, see tools/fetch_mobile_cams.py), opt-in: a van parks somewhere along the stretch, so the warning is wider and softer
// sites are drawn on the map (with Speed Cameras on in Map Details) so you can see exactly where each one is
function mobData() { return { type: 'FeatureCollection', features: (mobCams || []).map(([lon, lat, sp, name]) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat] }, properties: { sp: sp || '', name: name || '' } })) }; }
let mobLoading = false;
function loadMobCams() {
  if (mobCams?.length || mobLoading || PC) return; mobLoading = true;
  fetch('mobile-cams.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(j => { if (j?.p?.length) { mobCams = j.p; const a = Object.keys(j.areas || {}); if (a.length) $('mobAreas').textContent = a.join(', ').replace(/, ([^,]*)$/, ' and $1'); map.getSource('x-mobcams')?.setData(mobData()); } })
    .catch(() => {}).finally(() => { mobLoading = false; });
}
setInterval(() => { if (D.mobCams && !mobCams?.length) loadMobCams(); }, 60000);   // no signal at start: try again
if (D.mobCams) loadMobCams();
function nearestAhead(list, max, cone) {
  let best = null;
  for (const c of list) {
    if (Math.abs(c[1] - S.pos[1]) > 0.012) continue;   // well over 1 km away: skip the sums (there are thousands, every second)
    const d = V.haversine(S.pos, c); if (d > max || d < 15) continue;
    const off = Math.abs(((brg(S.pos, c) - (S.heading || 0)) + 540) % 360 - 180);
    if (off < cone && (!best || d < best.d)) best = { c, d };
  }
  return best;
}
setInterval(() => {
  if (PC || !S.pos || !(S.speed > 4)) { camBox.hidden = true; return; }
  let best = D.camAlerts ? nearestAhead(camPoints(), 600, 35) : null, mob = false;
  if (!best && D.mobCams && mobCams?.length) { best = nearestAhead(mobCams, 800, 45); mob = !!best; }
  if (!best) { camBox.hidden = true; return; }
  const sp = best.c[2];
  const title = mob ? 'Possible mobile camera' : best.c[3] ? 'Average speed camera' : 'Speed camera';
  camBox.classList.toggle('mob', mob);
  const where = mob && best.c[3] ? String(best.c[3]).replace(/,?\s*(Denbighshire|Flintshire|Conwy|Gwynedd|Anglesey|Wrexham|Powys)\s*$/i, '') : '';
  camBox.innerHTML = `<i>${svg((window.VI_GLYPH || {})[mob ? 'mobcam' : 'speedcam'] || '')}</i><div><b>${title}</b><small>${V.fmtDist(best.d)}${sp ? ' · ' + esc(sp) + ' limit' : ''}</small>${where ? `<em>${esc(where)}</em>` : ''}</div>`;
  camBox.hidden = false;
  if (!camSeen(best.c)) {
    if (D.camSound !== false) { beep(mob ? 1 : 2); try { navigator.vibrate?.(mob ? [150] : [150, 80, 150]); } catch {} }
    if (S.navActive) setTimeout(() => window.viSay?.(mob ? `Possible mobile speed camera ahead${sp ? ', ' + String(sp).replace(/\D+$/, '') + ' limit' : ''}.` : `${title} ahead${sp ? ', ' + String(sp).replace(/\D+$/, '') + ' limit' : ''}.`), 500);
  }
}, 1000);
window.__mobCams = () => mobCams;

// ============ voice search ============
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const mic = document.createElement('button');
mic.id = 'micBtn'; mic.type = 'button'; mic.title = 'Search by voice'; mic.innerHTML = svg(IC.mic);
$('search').after(mic);
if (!SR) mic.hidden = true;
let rec = null;
mic.onclick = () => {
  if (rec) { rec.stop(); return; }
  try {
    rec = new SR(); rec.lang = navigator.language || 'en-GB'; rec.interimResults = true; rec.maxAlternatives = 1;
  } catch { V.toast('Voice search is not supported in this browser'); return; }
  mic.classList.add('on'); window.viFx?.('open');
  const before = $('search').placeholder; $('search').placeholder = 'Listening...';
  rec.onresult = e => {
    const txt = Array.from(e.results).map(r => r[0].transcript).join(' ').trim();
    $('search').value = txt;
    if (e.results[e.results.length - 1].isFinal && txt.length >= 2) { startSearch(); V.doSearch(txt); }
  };
  rec.onerror = e => { if (e.error === 'not-allowed') V.toast('Allow the microphone to search by voice'); else if (e.error !== 'no-speech' && e.error !== 'aborted') V.toast('Voice search failed'); };
  rec.onend = () => { mic.classList.remove('on'); $('search').placeholder = before; rec = null; };
  try { rec.start(); } catch { mic.classList.remove('on'); rec = null; }
};

// ============ phone: search becomes a full sheet with Home / Work / Saved, recents and nearby categories ============
const home = document.createElement('div');
home.id = 'homePanel';
const CATS = [
  ['Petrol', 'fuel', p => p.class === 'fuel'],
  ['Restaurant', 'food', p => ['restaurant', 'fast_food'].includes(p.class)],
  ['Coffee', 'coffee', p => p.class === 'cafe'],
  ['Pubs', 'pint', p => ['bar', 'beer'].includes(p.class)],
  ['Supermarket', 'basket', p => p.class === 'grocery' || ['supermarket', 'convenience'].includes(p.subclass)],
  ['Pharmacy', 'pill', p => p.class === 'pharmacy' || p.subclass === 'chemist'],
  ['Hotel', 'bed', p => ['lodging', 'campsite'].includes(p.class)],
  ['Parking', 'parking', p => p.class === 'parking'],
  ['EV charging', 'fuel', p => p.class === 'charging_station' || p.subclass === 'charging_station'],
  ['Hospital', 'hospital', p => ['hospital', 'doctors'].includes(p.class)],
  ['Bank', 'bank', p => ['bank', 'atm'].includes(p.class)],
  ['Things to do', 'star', p => ['attraction', 'museum', 'cinema', 'theatre', 'zoo', 'stadium', 'swimming_pool'].includes(p.class)]
];
const G = window.VI_GLYPH || {};
function paintHome() {
  const hb = S.blips.find(b => b.type === 'home'), wb = S.blips.find(b => b.type === 'work');
  home.innerHTML = `<div class="hp-chips">
      <button data-h="home">${svg(IC.home)}${hb ? 'Home' : 'Add Home'}</button>
      <button data-h="work">${svg(IC.work)}${wb ? 'Work' : 'Add Work'}</button>
      <button data-h="saved">${svg(IC.saved)}Saved</button></div>
    <h4>Nearby</h4>
    <div class="hp-grid">${CATS.map(([n, g], i) => `<button data-c="${i}"><span>${svg(G[g] || IC.pin)}</span>${n}</button>`).join('')}</div>`;
}
$('results').after(home);
function startSearch() {
  if (PC) { close(); closeDetails(); return; }
  close(); closeDetails();
  document.body.classList.add('searching'); paintHome();
  document.body.classList.toggle('typing', $('search').value.trim().length >= 2);
}
function endSearch() {
  if (!document.body.classList.contains('searching')) return;
  document.body.classList.remove('searching', 'typing');
  if (!PC) { $('search').value = ''; $('search').blur(); }
}
const back = document.createElement('button');
back.id = 'searchBack'; back.type = 'button'; back.innerHTML = svg(IC.back); back.title = 'Back';
$('search').before(back);
back.onclick = () => { $('search').value = ''; V.hideResults(); $('search').blur(); endSearch(); V.cancelAddStop(); };
$('search').addEventListener('focus', startSearch);
$('search').addEventListener('input', () => { if (!PC) document.body.classList.toggle('typing', $('search').value.trim().length >= 2); });
// tapping the map closes the search sheet
document.addEventListener('pointerdown', e => {
  if (PC || !document.body.classList.contains('searching')) return;
  if (!e.target.closest('#top,#dlgBack')) endSearch();
});
home.addEventListener('click', async e => {
  const c = e.target.closest('[data-c]'), h = e.target.closest('[data-h]');
  if (c) {
    const [n, , test] = CATS[+c.dataset.c];
    $('search').value = n; document.body.classList.add('typing');
    await V.categorySearch(test, n);
    return;
  }
  if (!h) return;
  const k = h.dataset.h;
  if (k === 'saved') {
    const list = S.blips.map(b => {
      const st = blipStatus(b), pl = b.place;
      const sub = pl ? [pl.cat ? cap(pl.cat) : '', pl.gone ? 'Gone from the map' : st ? (st.open ? 'Open' : 'Closed') + ' · ' + st.text : ''].filter(Boolean).join(' · ') : '';
      return { name: b.name, sub: sub || V.BLIP_TYPES[b.type]?.label || 'Your blip', ll: b.ll, kind: 'blip' };
    });
    if (!list.length) { V.toast('No saved blips yet. Tap a place, then the bookmark.'); return; }
    V.setResults(list); document.body.classList.add('typing'); V.paintResults(); return;
  }
  const b = S.blips.find(x => x.type === k);
  if (b) { $('search').blur(); endSearch(); open({ name: b.name, sub: V.BLIP_TYPES[k].label, ll: b.ll, kind: 'blip', blip: b }); return; }
  startPickHome(k);
});
// pick Home / Work: move the map so the crosshair sits on it, then confirm
const pickBar = document.createElement('div');
pickBar.id = 'pickBar'; pickBar.hidden = true;
pickBar.innerHTML = `<b></b><small>Move the map so the pin is on it</small><div><button class="ghost" id="pickCancel">Cancel</button><button id="pickOk">Set here</button></div>`;
document.body.appendChild(pickBar);
let picking = null;
function startPickHome(k) {
  picking = k; $('search').blur(); endSearch(); V.hideResults();
  if (S.pos) { V.setFollow(false); map.easeTo({ center: S.pos, zoom: Math.max(map.getZoom(), 17), pitch: 0, duration: 500 }); }
  pickBar.querySelector('b').textContent = k === 'home' ? 'Set your home' : 'Set your work';
  pickBar.hidden = false; document.body.classList.add('pickHome');
}
function endPick() { picking = null; pickBar.hidden = true; document.body.classList.remove('pickHome'); }
$('pickCancel').onclick = endPick;
$('pickOk').onclick = () => {
  const k = picking; if (!k) return;
  const ll = map.getCenter().toArray();
  S.blips = S.blips.filter(b => b.type !== k);
  S.blips.push({ id: Date.now(), ll, name: k === 'home' ? 'Home' : 'Work', type: k });
  V.saveBlips(); endPick(); window.viFx?.('waypoint'); V.toast(k === 'home' ? 'Home saved' : 'Work saved');
};

// ============ route preview: travel-mode buttons on the phone ============
// (the buttons themselves are painted by app.js)

// ============ app feel ============
// status bar colour follows the map style
const meta = document.querySelector('meta[name=theme-color]');
const paintBar = () => { const dark = document.body.dataset.mode === 'dark' || document.body.dataset.ui === 'gta' || document.body.dataset.ui === 'px' || !!window.VI_SKINS?.[document.body.dataset.ui]?.darkUi; if (meta) meta.content = dark ? '#0f0f14' : '#ffffff'; };
new MutationObserver(paintBar).observe(document.body, { attributes: true, attributeFilter: ['data-ui', 'data-mode'] }); paintBar();
// one-time tip to install as an app (only in a normal browser tab on a phone)
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
if (!PC && !standalone && !store.get('vimap.installTip', false)) setTimeout(() => {
  store.set('vimap.installTip', true);
  V.toast(/iPhone|iPad/.test(navigator.userAgent) ? 'Tip: tap Share, then "Add to Home Screen" to use Wrapt as an app' : 'Tip: open the browser menu and tap "Install app" or "Add to Home screen" for the full Wrapt app', 7000);
}, 4000);
// home-screen shortcuts
const go = new URLSearchParams(location.search).get('go');
if (go === 'search') setTimeout(() => $('search').focus(), 600);
if (go === 'home') setTimeout(() => { const h = S.blips.find(b => b.type === 'home'); if (h) V.setDest(h.ll, h.name); else V.toast('Set your home first: tap search, then Add Home'); }, 1500);

// ============ links from other apps ============
// The Android app hands over geo: / google.navigation: links as ?nav=<the link>. Plain "lat,lng" or an address works too,
// so wrapt/?nav=53.34,-3.41 or ?nav=10 High Street, Prestatyn can be tested in any browser.
function parseNavLink(raw) {
  let s = String(raw || '').trim(), q = '', label = '';
  const num = '(-?\\d+(?:\\.\\d+)?)', LL = new RegExp('^' + num + '\\s*,\\s*' + num);
  const dec = t => { try { return decodeURIComponent(t.replace(/\+/g, ' ')); } catch { return t; } };
  const param = (qs, k) => { const m = qs.match(new RegExp('(?:^|[?&;])' + k + '=([^&]*)')); return m ? dec(m[1]) : ''; };
  let scheme = (s.match(/^([a-z][a-z0-9.+-]*):/i) || [])[1]?.toLowerCase() || '';
  if (scheme === 'http' || scheme === 'https') {   // Google Maps web links: ?destination= / ?daddr= / ?q= / ?ll=
    const qs = s.split('?')[1] || '';
    s = param(qs, 'destination') || param(qs, 'daddr') || param(qs, 'q') || param(qs, 'll') || s;
    scheme = '';
  }
  if (scheme === 'geo') {
    const body = s.slice(4), [path, qs = ''] = body.split('?');
    q = param(qs, 'q');
    const m = path.match(LL);
    if (m && !(+m[1] === 0 && +m[2] === 0)) {   // real coordinates win; an address alongside them becomes the label
      const lab = q.match(/\(([^)]*)\)\s*$/);
      return { ll: [+m[2], +m[1]], name: lab ? lab[1].trim() : (LL.test(q) ? '' : q) };
    }
  } else if (scheme === 'google.navigation') {
    const qs = s.slice(18);
    q = param(qs, 'q') || param(qs, 'll') || dec(qs.split('&')[0]);
    if (/^q=/.test(q)) q = q.slice(2);
  } else if (scheme) return null;
  else q = s;
  // "lat,lng(Label)" or "lat,lng" or an address
  const lm = q.match(/\(([^)]*)\)\s*$/); if (lm) { label = lm[1].trim(); q = q.slice(0, lm.index).trim(); }
  const m = q.match(LL);
  if (m && Math.abs(+m[1]) <= 90 && Math.abs(+m[2]) <= 180 && q.replace(LL, '').trim() === '') return { ll: [+m[2], +m[1]], name: label };
  q = q.replace(/\s+/g, ' ').trim();
  return q ? { q, name: label } : null;
}
V.parseNavLink = parseNavLink;
const navRaw = new URLSearchParams(location.search).get('nav');
if (navRaw) {
  history.replaceState(null, '', location.pathname);   // a reload shouldn't route again
  const target = parseNavLink(navRaw);
  if (!target) V.toast("Couldn't read that link");
  else (async () => {
    // wait for the map, and (on a phone) a GPS fix so the route preview can open straight away
    await new Promise(r => { if (map.loaded()) r(); map.once('load', r); setTimeout(r, 10000); });
    for (let i = 0; i < 40 && !PC && !S.pos; i++) await new Promise(r => setTimeout(r, 250));
    if (target.ll) { V.setDest(target.ll, target.name || 'Delivery'); return; }
    try {
      const found = (await V.searchPlaces(target.q, undefined)).filter(r => r.ll && r.kind !== 'blip' && r.kind !== 'recent');
      if (found[0]) { V.remember(target.q, found[0].ll); V.setDest(found[0].ll, target.name || target.q); return; }
    } catch {}
    // nothing certain: show the search so the driver can pick
    $('search').value = target.q; V.doSearch(target.q);
    V.toast('Pick the right address from the list');
  })();
}
})();
