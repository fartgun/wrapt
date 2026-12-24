// Lane guidance: which lane to be in at the next junction or roundabout, drawn as a row of road
// arrows under the turn card while driving. Needs `turn:lanes` mapped on OpenStreetMap; where it
// isn't (most small roads), or where we can't be sure which lane is right, nothing is shown,
// because a wrong lane is worse than none.
//  - Junctions, slip roads: the router's own lane list (Valhalla or OSRM `intersections[].lanes`).
//  - Roundabouts: the routers leave out the lanes at the way in, so they come from the OSM roads the
//    app already downloads along the route for speed limits, matched to the direction of the exit.
(() => {
const V = window.__vimap, S = V.S, dist = V.haversine;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const brg = (a, b) => Math.atan2((b[0] - a[0]) * Math.cos(a[1] * Math.PI / 180), b[1] - a[1]) * 180 / Math.PI;
const turn = (a, b) => ((b - a + 540) % 360 + 360) % 360 - 180;   // -180..180, right is positive
const isRb = st => /^(roundabout|rotary)$/.test(st?.maneuver?.type || '');

// ---------- OSM tags ----------
const OSM_DIR = { through: 'straight', reverse: 'uturn', '': 'none', none: 'none' };
function parse(v, bus) {
  if (!v || /merge/.test(v)) return null;
  const b = (bus || '').split('|');
  return v.split('|').map((l, i) => ({ dirs: l.split(';').map(d => OSM_DIR[d.trim()] || d.trim().replace('_', ' ')), bus: b[i] === 'designated' }));
}
// kept with each downloaded road (app.js): lanes in the direction it's drawn (f) and the other way (b)
function tags(t) {
  if (/^(roundabout|circular)$/.test(t.junction || '')) return undefined;
  const one = t.oneway === 'yes', get = k => t[k + ':lanes:forward'] || (one ? t[k + ':lanes'] : '');
  const f = parse(get('turn'), get('bus') || get('psv'));
  const b = one ? null : parse(t['turn:lanes:backward'], t['bus:lanes:backward'] || t['psv:lanes:backward']);
  return f || b ? { f, b } : undefined;
}

// ---------- which lanes suit a direction ----------
const FAMILY = { left: /left/, right: /right|uturn/, straight: /^(straight|none)$/ };
function pick(lanes, want) {   // null when no lane is marked for that direction
  const out = lanes.map(l => { const use = l.bus ? undefined : l.dirs.find(d => FAMILY[want].test(d)); return { dirs: l.dirs, ok: !!use, use }; });
  return out.some(l => l.ok) ? out : null;
}
// lane arrows before a roundabout point to its exits. Between two directions (a "one o'clock" exit)
// the answer must be the same either way, or we stay quiet.
function pickExit(lanes, ang, st) {
  if (ang == null) return null;
  const a = Math.abs(ang), side = ang < 0 ? 'left' : 'right';
  if (a > 150) return pick(lanes, st.driving_side === 'right' ? 'left' : st.maneuver.exit === 1 ? side : 'right');
  if (a <= 35) return pick(lanes, 'straight');
  if (a >= 55 || (side === 'left' && st.maneuver.exit === 1 && st.driving_side !== 'right')) return pick(lanes, side);   // the first exit, off to the left, is a left turn
  const x = pick(lanes, 'straight'), y = pick(lanes, side);
  return x && y && same(x, y) ? x : null;
}
const same = (x, y) => x.length === y.length && x.every((l, i) => l.ok === y[i].ok);
const useful = ls => !!ls && ls.some(l => l.ok) && ls.some(l => !l.ok);   // every lane fine = nothing to say

// ---------- lanes along a route (worked out once per route) ----------
const cache = new WeakMap();
function build(R) {
  if (cache.has(R)) return cache.get(R);
  const C = R.coords, cum = [0];
  for (let i = 1; i < C.length; i++) cum.push(cum[i - 1] + dist(C[i - 1], C[i]));
  const at = d => {   // the point `d` metres along
    d = clamp(d, 0, cum[cum.length - 1]);
    let i = 1; while (i < C.length - 1 && cum[i] < d) i++;
    const L = cum[i] - cum[i - 1], f = L ? (d - cum[i - 1]) / L : 0;
    return [C[i - 1][0] + (C[i][0] - C[i - 1][0]) * f, C[i - 1][1] + (C[i][1] - C[i - 1][1]) * f];
  };
  let from = 0;
  const locate = p => { for (let i = from; i < C.length; i++) if (Math.abs(C[i][1] - p[1]) < 5e-5 && dist(C[i], p) < 4) { from = i; return cum[i]; } return null; };
  const steps = R.steps.map(st => ({ st, d: locate(st.maneuver.location), xs: (st.intersections || []).map(x => ({ x, d: locate(x.location) })) }));
  const items = [];
  const plain = st => /^(new name|notification)$/.test(st.maneuver.type) || (st.maneuver.type === 'continue' && st.maneuver.modifier === 'straight');
  const nextTurn = k => { let j = k + 1; while (j < steps.length - 1 && plain(steps[j].st)) j++; return steps[j]; };
  // how far round a roundabout sends you, from the road in (before it bends) to the road out
  const exitAngle = k => {
    const s = steps[k], st = s.st;
    const outAt = st.exitAt ? s.xs.find(o => o.d != null && dist(o.x.location, st.exitAt) < 4)?.d : /^exit r/.test(steps[k + 1]?.st.maneuver.type || '') ? steps[k + 1].d : null;
    if (s.d == null || outAt == null) return null;
    const next = nextTurn(/^exit r/.test(steps[k + 1]?.st.maneuver.type || '') ? k + 1 : k)?.d ?? Infinity, prev = steps[k - 1]?.d ?? 0;
    const a0 = Math.max(prev, s.d - 70), a1 = s.d - 15, b0 = outAt + 15, b1 = Math.min(next, outAt + 70);
    if (a1 - a0 < 10 || b1 - b0 < 10) return null;
    return turn(brg(at(a0), at(a1)), brg(at(b0), at(b1)));
  };
  steps.forEach((s, k) => {
    if (s.d == null) return;
    const rb = isRb(s.st), ang = rb ? exitAngle(k) : null;
    if (rb) items.push({ d: s.d, turn: true, rb: { p: s.st.maneuver.location, b: brg(at(s.d - 12), at(s.d - 1)), ang, st: s.st } });
    const next = nextTurn(k);
    s.xs.forEach(({ x, d }, i) => {
      if (!x.lanes?.length || d == null) return;
      // on the ring itself the arrows mean different things at each exit: say nothing until we're off it
      if (rb && (i > 0 && (s.st.ring == null || i <= s.st.ring))) return;
      if (/^exit r/.test(s.st.maneuver.type) && i === 0) return;
      const act = x.lanes.some(l => l.active);
      let lanes = x.lanes.map(l => ({ dirs: l.indications?.length ? l.indications : ['none'], ok: act ? !!l.active : !!l.valid, use: l.valid_indication }));
      const target = i === 0 ? s : next, gap = i === 0 ? 0 : (target?.d ?? Infinity) - d;
      if (target && isRb(target.st) && gap < 300) {   // the arrows are for the roundabout ahead, not this little side road
        const mine = pickExit(lanes, i === 0 ? ang : exitAngle(steps.indexOf(target)), target.st);
        if (!mine || (gap > 60 && !same(mine, lanes))) return;
        lanes = mine;
      } else {
        const mod = i === 0 ? s.st.maneuver.modifier : '';
        lanes.forEach(l => { if (l.ok && !l.dirs.includes(l.use)) l.use = l.dirs.find(q => q === mod) || l.dirs.find(q => q === 'straight') || l.dirs[0]; });
      }
      if (useful(lanes)) items.push({ d, lanes, turn: i === 0 ? !plain(s.st) : gap < 250 && target.st.maneuver.type !== 'arrive' });
    });
  });
  items.sort((a, b) => a.d - b.d);
  const out = { cum, items }; cache.set(R, out); return out;
}
// a roundabout's way in: find the road we arrive on among the downloaded ones
function fromRoads(it, waysAt) {
  const ways = waysAt?.(it.rb.p); if (!ways) return;   // not downloaded yet: look again on the next fix
  it.lanes = null; it.done = true;
  for (const w of ways) {
    if (!w.tl) continue;
    const g = w.g, n = g.length;
    for (const [lanes, a, b] of [[w.tl.f, g[n - 2], g[n - 1]], [w.tl.b, g[1], g[0]]]) {
      if (!lanes || dist(b, it.rb.p) > 4 || Math.abs(turn(brg(a, b), it.rb.b)) > 50) continue;
      const l = pickExit(lanes, it.rb.ang, it.rb.st);
      if (useful(l)) { it.lanes = l; return; }
    }
  }
}

// ---------- drawing ----------
const RIGHT = {   // branches leave the stem at different heights, so shared lanes stay readable
  straight: 'M16 35V5M10.5 10.5L16 4.5l5.5 6',
  right: 'M16 35V26q0-6 6-6h6M23.5 14.5l5.5 5.5-5.5 5.5',
  'slight right': 'M16 35V25l10.5-10.5M19 14h8v8',
  'sharp right': 'M16 35V13l10.5 10.5M27 16v8h-8',
  uturn: 'M10 35V14a6 6 0 0112 0v11M17 20.5l5 5.5 5-5.5',
  none: 'M16 35V6'
};
const arrow = (d, on) => {
  const left = /left/.test(d), p = RIGHT[d.replace('left', 'right')] || RIGHT.none;
  return `<g class="${on ? 'on' : 'off'}"${left ? ' transform="matrix(-1 0 0 1 32 0)"' : ''}><path d="${p}"/></g>`;
};
const laneSvg = l => `<span class="ln${l.ok ? ' ok' : ''}"><svg viewBox="0 0 32 38" aria-hidden="true">${[...l.dirs].sort((a, b) => (a === l.use) - (b === l.use)).map(d => arrow(d, l.ok && d === l.use)).join('')}</svg></span>`;
function words(ls) {   // for screen readers
  const n = ls.length, on = ls.map((l, i) => l.ok ? i : -1).filter(i => i >= 0), k = on.length, run = on[k - 1] - on[0] === k - 1;
  const many = k > 1 ? ` ${k} lanes` : ' lane';
  if (run && on[0] === 0) return 'Use the left' + many;
  if (run && on[k - 1] === n - 1) return 'Use the right' + many;
  if (run && k === 1 && n === 3) return 'Use the middle lane';
  return `Use lane ${on.map(i => i + 1).join(' or ')} from the left`;
}
const nav = document.getElementById('nav'), box = document.createElement('div'); box.id = 'navLanes'; box.hidden = true;
nav.appendChild(box);
// messages and camera alerts sit just under the card, which is taller while lanes show
new ResizeObserver(() => document.body.style.setProperty('--nav-b', Math.round(nav.getBoundingClientRect().bottom) + 'px')).observe(nav);
let shown = '';
function paint(it, away) {
  const cap = it && !it.turn ? 'Keep ahead · ' + V.fmtDist(away) : '';   // a junction you drive straight past, before the turn on the card
  const key = it ? cap + JSON.stringify(it.lanes) : '';
  if (key === shown) return; shown = key;
  box.hidden = !it; document.body.classList.toggle('hasLanes', !!it);
  if (it) {
    box.innerHTML = `<div class="lns" role="img" aria-label="${words(it.lanes)}">${it.lanes.map(laneSvg).join('')}</div>${cap ? `<small>${cap}</small>` : ''}`;
  }
}
// called by app.js on every GPS fix (pr: where we are on the route, waysAt: downloaded roads at a point)
function update(pr, waysAt) {
  const R = S.route;
  if (V.PC || !R || !S.navActive || S.profile !== 'car' || window.viDetails?.laneGuide === false) return paint(null);
  if (!pr || pr.d > 40) return paint(null);   // no fix yet on this route, or off it
  const { cum, items } = build(R), me = cum[pr.i] + dist(R.coords[pr.i], pr.pt), v = S.speed || 0;
  for (const it of items) {
    const away = it.d - me;
    if (away < 0) continue;
    if (away > 900) break;
    if (it.rb && !it.done) fromRoads(it, waysAt);
    if (!it.lanes || away > (it.turn ? clamp(v * 18, 180, 900) : clamp(v * 10, 120, 400))) continue;
    return paint(it, away);
  }
  paint(null);
}
window.viLanes = { update, tags, build };
})();
