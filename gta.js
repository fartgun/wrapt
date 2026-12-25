// GTA-style map cursor + interface sounds (VI styles only).
// Sounds are synthesised live with Web Audio: no audio files, no game assets.
(() => {
'use strict';
const V = window.__vimap; if (!V) return;
const { S, map, PC } = V;
const $ = id => document.getElementById(id);
const LS_SOUND = 'vimap.sound.v1';
const isGta = () => !!V.T().game;   // every game style (GTA VI, Pixel Quest)
const isPx = () => V.T().ui === 'px';

// ---------- sounds ----------
let ac = null, master = null, soundOn = true;
try { soundOn = JSON.parse(localStorage.getItem(LS_SOUND) ?? 'true'); } catch {}
function audio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return ac; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
  ac = new C(); master = ac.createGain(); master.gain.value = 0.55; master.connect(ac.destination);
  return ac;
}
['pointerdown', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, () => audio(), { passive: true }));
let noiseBuf = null;
function noise() {
  if (noiseBuf) return noiseBuf;
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.3, ac.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuf;
}
function tone(type, f0, f1, dur, vol, delay = 0) {
  const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function burst(freq, q, dur, vol, delay = 0) {
  const t = ac.currentTime + delay, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noise(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(master); s.start(t, Math.random() * 0.2); s.stop(t + dur + 0.02);
}
const FX = {
  tick: () => burst(2600 + Math.random() * 900, 9, 0.028, 0.22),             // map scrolling
  zoom: () => burst(1500 + Math.random() * 300, 6, 0.045, 0.2),               // zoom step
  hover: () => { tone('sine', 1250, 1650, 0.05, 0.09); burst(4200, 12, 0.02, 0.06); },  // cursor locks on
  select: () => { tone('square', 820, 760, 0.028, 0.05); tone('sine', 1760, 1700, 0.05, 0.1, 0.012); },
  waypoint: () => { tone('triangle', 660, 680, 0.07, 0.14); tone('triangle', 990, 1000, 0.11, 0.14, 0.07); burst(5000, 10, 0.03, 0.05, 0.07); },
  clear: () => { tone('triangle', 820, 520, 0.09, 0.13); tone('sine', 400, 300, 0.08, 0.08, 0.06); },
  open: () => { burst(900, 1.2, 0.16, 0.14); tone('sine', 300, 520, 0.12, 0.06); },
  close: () => { burst(700, 1.2, 0.14, 0.12); tone('sine', 520, 300, 0.1, 0.05); }
};
// Pixel Quest: chiptune bleeps (square and triangle waves only, like an old console)
const note = (type, f, dur, vol, delay) => tone(type, f, f * 1.001, dur, vol, delay);
const PX = {
  tick: () => note('square', 1480, 0.018, 0.025),
  zoom: () => note('square', 740 + Math.random() * 60, 0.03, 0.035),
  hover: () => { note('square', 1175, 0.035, 0.04); note('square', 1568, 0.05, 0.04, 0.035); },
  select: () => { note('square', 1047, 0.04, 0.05); note('square', 1568, 0.08, 0.05, 0.04); },
  waypoint: () => { [523, 659, 784, 1047].forEach((f, i) => note('square', f, 0.07, 0.045, i * 0.06)); note('triangle', 262, 0.25, 0.12, 0); },
  clear: () => { [784, 659, 523].forEach((f, i) => note('square', f, 0.06, 0.04, i * 0.055)); },
  open: () => { tone('square', 330, 880, 0.09, 0.035); },
  close: () => { tone('square', 880, 330, 0.08, 0.03); }
};
window.viFx = name => {
  if (!soundOn || !isGta() || !FX[name]) return;
  if (!audio() || ac.state !== 'running') return;
  const own = window.VI_SKINS?.[V.T().ui]?.fx?.({ tone, burst, note });
  try { (own || (isPx() ? PX : FX))[name](); } catch {}
};
function paintSoundBtn() { $('soundBtn').textContent = 'Map sounds: ' + (soundOn ? 'on' : 'off'); $('soundBtn').hidden = !isGta(); }
$('soundBtn').addEventListener('click', () => {
  soundOn = !soundOn; try { localStorage.setItem(LS_SOUND, JSON.stringify(soundOn)); } catch {}
  paintSoundBtn(); if (soundOn) { audio(); setTimeout(() => window.viFx('select'), 30); }
});

// movement ticks: one tick per ~70 px of panning, one per quarter zoom level
let lastC = null, lastZ = null, travel = 0, zoomAcc = 0, lastTick = 0;
map.on('movestart', e => { lastC = map.project(map.getCenter()); lastZ = map.getZoom(); });
map.on('move', e => {
  if (!e.originalEvent && !S.touching) { lastC = null; return; }
  const c = map.getCenter(), z = map.getZoom();
  if (lastC) {
    const p = map.project(c);
    travel += Math.hypot(p.x - lastC.x, p.y - lastC.y) * Math.pow(2, (lastZ ?? z) - z);
    zoomAcc += Math.abs(z - (lastZ ?? z));
  }
  lastC = map.project(c); lastZ = z;
  const now = performance.now();
  if (now - lastTick < 45) return;
  if (zoomAcc > 0.25) { zoomAcc = 0; lastTick = now; window.viFx('zoom'); }
  else if (travel > 70) { travel = 0; lastTick = now; window.viFx('tick'); }
});

// ---------- cursor ----------
const cur = $('gtaCursor'), tip = cur.querySelector('.tip');
const POI_LAYERS = ['poi-15', 'poi-16', 'poi-17'];
const SNAP_PX = PC ? 26 : 34;
let target = null, mouse = null, cardFor = '';

const TYPE_NAMES = { restaurant: 'Restaurant', fast_food: 'Fast food', cafe: 'Cafe', bar: 'Bar', beer: 'Pub', lodging: 'Hotel',
  grocery: 'Supermarket', fuel: 'Petrol station', bank: 'Bank', pharmacy: 'Pharmacy', doctors: 'Doctors', dentist: 'Dentist',
  hospital: 'Hospital', place_of_worship: 'Church', school: 'School', college: 'College', library: 'Library', post: 'Post office',
  police: 'Police', town_hall: 'Council', bus: 'Bus stop', railway: 'Station', cinema: 'Cinema', car: 'Car dealer',
  car_repair: 'Garage', hairdresser: 'Hair salon', attraction: 'Attraction', museum: 'Museum' };
const pretty = (cls, sub) => {
  if (sub && sub !== cls) { const t = sub.replace(/_/g, ' '); return t.charAt(0).toUpperCase() + t.slice(1); }
  return TYPE_NAMES[cls] || (cls || 'Place').replace(/_/g, ' ');
};

// what's near this screen point? places, your blips, or the waypoint
function findTarget(pt) {
  let best = null, bd = SNAP_PX;
  const consider = (ll, kind, name, sub, data) => {
    const q = map.project(ll), d = Math.hypot(q.x - pt.x, q.y - pt.y);
    if (d < bd) { bd = d; best = { ll, kind, name, sub, data, pt: q }; }
  };
  if (S.dest) consider(S.dest.ll, 'waypoint', S.dest.name, 'Waypoint');
  for (const b of S.blips) consider(b.ll, 'blip', b.name, 'Your blip', b);
  if (!best || best.kind === 'poi') {
    const box = [[pt.x - SNAP_PX, pt.y - SNAP_PX], [pt.x + SNAP_PX, pt.y + SNAP_PX]];
    let fs = []; try { fs = map.queryRenderedFeatures(box, { layers: POI_LAYERS.filter(l => map.getLayer(l)) }); } catch {}
    for (const f of fs) if (f.geometry.type === 'Point') consider(f.geometry.coordinates, 'poi', f.properties.name, pretty(f.properties.class, f.properties.subclass), { ...f.properties, _fid: f.id });
  }
  return best;
}
window.viFind = findTarget;
// for the cursor loop: searching the map 60 times a second is wasted work while nothing moves
let seenKey = '', seenAt = 0, seen = null;
function findStill(pt) {
  const c = map.getCenter(), now = performance.now(), k = [pt.x.toFixed(1), pt.y.toFixed(1), c.lng, c.lat, map.getZoom(), map.getBearing(), map.getPitch()].join();
  if (k !== seenKey || now - seenAt > 250) { seenKey = k; seenAt = now; seen = findTarget(pt); }
  return seen;
}
const curOn = () => isGta() && (window.viDetails ? window.viDetails.crosshair !== false : true);   // game styles only
const sheetUp = () => /\b(placeOpen|detailsOpen|searching|picking|pickHome)\b/.test(document.body.className);
const openT = t => window.viPlace?.open({ name: t.name, sub: t.sub, ll: t.ll, kind: t.kind, props: t.data, blip: t.kind === 'blip' ? t.data : null });
const keyOf = t => t ? t.kind + ':' + t.name + ':' + t.ll.map(v => v.toFixed(5)).join(',') : '';

function place(x, y) { cur.style.transform = `translate(${x}px, ${y}px)`; }
function setTarget(t) {
  const changed = keyOf(t) !== keyOf(target);
  target = t;
  cur.classList.toggle('snap', !!t);
  tip.textContent = t ? t.name : '';
  tip.hidden = !t;
  if (changed && t) window.viFx('hover');
}

// PC: the mouse pointer becomes the cursor
if (PC) {
  const box = map.getCanvasContainer();
  box.addEventListener('mousemove', e => {
    if (!curOn()) { mouse = null; return; }
    const r = box.getBoundingClientRect(); mouse = { x: e.clientX - r.left, y: e.clientY - r.top };
  });
  box.addEventListener('mouseleave', () => { mouse = null; });
  map.on('click', e => {
    if (map.getLayer('route-alts') && map.queryRenderedFeatures(e.point, { layers: ['route-alts'] }).length) return;   // picking another route
    const t = findTarget(e.point);
    if (t && t.kind === 'waypoint') { if (curOn()) V.clearRoute(); return; }   // click the waypoint again to remove it
    if (t) { window.viFx('select'); openT(t); return; }                         // any style: click a place for its card
    if (window.viPlace?.isOpen()) { window.viPlace.close(); return; }
    if (curOn() && isGta()) { window.viFx('select'); V.setDest(e.lngLat.toArray(), 'Waypoint'); }
  });
}

// PC: clicks that land on a blip or the waypoint pin (they sit above the map) act like the cursor too
if (PC) document.addEventListener('click', e => {
  if (!curOn()) return;
  const wp = e.target.closest('.wpMark'), bl = e.target.closest('#map .blip');
  if (!wp && !bl) return;
  e.stopPropagation(); e.preventDefault();
  if (wp) { V.clearRoute(); return; }
  const t = mouse && findTarget(mouse);
  if (t && t.kind === 'waypoint') { V.clearRoute(); return; }
  window.viFx('select');
  if (t) openT(t);
}, true);

// phone: fixed centre cursor while browsing, plus a GTA info card
function cardShow(t) {
  const c = map.getCenter().toArray();
  const k = t ? keyOf(t) : 'free';
  if (!t) $('scType').textContent = `${c[1].toFixed(4)}, ${c[0].toFixed(4)}`;   // empty map: live coordinates as you pan
  if (k === cardFor && !$('selCard').hidden) return;
  cardFor = k;
  $('selCard').classList.toggle('info', !!(t && t.kind !== 'waypoint'));
  $('scName').textContent = t ? t.name : 'Unmarked location';
  $('scType').textContent = t ? t.sub : `${c[1].toFixed(4)}, ${c[0].toFixed(4)}`;
  $('scWp').textContent = t && t.kind === 'waypoint' ? 'REMOVE WAYPOINT' : 'SET WAYPOINT';
  $('scBlip').hidden = !!(t && (t.kind === 'blip' || t.kind === 'waypoint'));
  $('selCard').hidden = false;
}
$('scWp').addEventListener('click', () => {
  const t = target, c = map.getCenter().toArray();
  if (t && t.kind === 'waypoint') { V.clearRoute(); cardFor = ''; return; }
  window.viFx('select');
  V.setDest(t ? t.ll : c, t ? t.name : 'Waypoint');
});
$('selCard').querySelector('.sc-t').addEventListener('click', () => { if (target && target.kind !== 'waypoint') { window.viFx('select'); openT(target); } });
$('scBlip').addEventListener('click', () => {
  window.viFx('select'); const t = target;
  if (t?.kind === 'poi' && t.name && window.viPlace) {   // on a business: the blip stays linked to it
    const p = { name: t.name, sub: t.sub, ll: t.ll, kind: 'poi', props: t.data };
    V.openDialog(null, t.ll, { name: t.name.slice(0, 40), type: window.viPlace.typeFor(p), place: window.viPlace.linkFor(p) });
  } else V.openDialog(null, t ? t.ll : map.getCenter().toArray());
});
if (!PC) {
  // tapping a place glides it under the cursor
  map.on('click', e => {
    if (S.mode === 'pause') return;
    const t = findTarget(e.point);
    if (!t) { window.viPlace?.close(); return; }
    if (t.kind === 'waypoint') return;
    window.viFx('select'); openT(t);
  });
}

// one loop keeps the cursor and card in sync
function loop() {
  const gta = curOn();
  document.body.classList.toggle('gtacur', gta && PC);
  if (!gta) { cur.hidden = true; $('selCard').hidden = true; if (target) setTarget(null); requestAnimationFrame(loop); return; }
  if (PC) {
    if (!mouse) { cur.hidden = true; }
    else {
      const t = findStill(mouse); setTarget(t);
      cur.hidden = false; const p = t ? t.pt : mouse; place(p.x, p.y);
    }
  } else {
    const browsing = !S.follow && S.mode !== 'pause' && document.body.classList.contains('phone') && !sheetUp() && !document.body.classList.contains('routing');
    cur.hidden = !browsing && !document.body.classList.contains('pickHome'); $('selCard').hidden = !browsing;
    if (!browsing && document.body.classList.contains('pickHome')) { const c = map.project(map.getCenter()); place(c.x, c.y); }
    if (browsing) {
      const c = map.project(map.getCenter()); const t = findStill(c); setTarget(t);
      const p = t ? t.pt : c; place(p.x, p.y); cardShow(t);
    } else { cardFor = ''; if (target) setTarget(null); }
  }
  requestAnimationFrame(loop);
}
// keep a snapped cursor (and its name label) locked to the place while the map moves. The loop above runs on its own
// animation frame, which can land before the map applies a drag, so on its own the cursor trailed a frame behind.
map.on('move', () => { if (target && !cur.hidden) { const q = map.project(target.ll); target.pt = q; place(q.x, q.y); } });
paintSoundBtn();
new MutationObserver(paintSoundBtn).observe(document.body, { attributes: true, attributeFilter: ['data-ui'] });
requestAnimationFrame(loop);
})();
