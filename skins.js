// Skins: everything a map style draws apart from the map itself, for the styles that came after
// Pixel Quest. Anything a skin leaves out falls back to the standard look. One entry per ui: place badges, blips, player, waypoint, cursor, bubble icons,
// map textures, sounds and voice. app.js, mapstyle.js, gta.js, places.js and voice.js look here first.
// To add a style: theme + family in mapstyle.js, an entry here, and its look in skins.css.
(function () {
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const image = (c, g) => { const d = g.getImageData(0, 0, c.width, c.height); return { width: c.width, height: c.height, data: new Uint8Array(d.data.buffer) }; };
const text = (n, font, size, y, fill) => `<text x="17" y="${y}" text-anchor="middle" font-family="${font},sans-serif" font-weight="800" font-size="${size}" fill="${fill}">${n}</text>`;
const lightC = c => { const n = parseInt(c.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 150; };
const ARROW = 'M20 8l8 20-8-4.5-8 4.5z';

// ---------- Winter ----------
// a cap of snow sitting on a round badge (32 x 32 box, circle radius 13 at 16,16)
const CAP = 'M3.6 12.4A13 13 0 0128.4 12.4C27.4 14.4 25.6 14 24.6 12.2C23.4 10.4 21.8 10.8 20.8 12.2C19.6 13.8 17.6 13.4 16.6 11.6C15.4 9.8 13.6 10.2 12.8 11.8C11.8 13.6 9.8 13.8 8.8 12.4C7.6 11 5.6 14.6 3.6 12.4Z';
// six-armed snowflake centred on 0,0, about 10 units to each tip
const FLAKE = [0, 60, 120, 180, 240, 300].map(a => `<path d="M0 0V-10M-3.2 -8.4L0 -5.6L3.2 -8.4" transform="rotate(${a})"/>`).join('');
const HEX = r => [0, 1, 2, 3, 4, 5].map(i => { const a = (i * 60 - 90) * Math.PI / 180; return `${i ? 'L' : 'M'}${(32 + r * Math.cos(a)).toFixed(1)} ${(32 + r * Math.sin(a)).toFixed(1)}`; }).join('') + 'Z';
const snow = {
  darkUi: false,
  badge(g, S, R, glyph, tint) {
    g.scale(R, R);
    g.beginPath(); g.arc(16, 17.2, 13, 0, 7); g.fillStyle = 'rgba(16,40,70,.35)'; g.fill();
    g.beginPath(); g.arc(16, 16, 13, 0, 7); g.fillStyle = '#ffffff'; g.fill();
    g.beginPath(); g.arc(16, 16, 11.4, 0, 7); g.fillStyle = tint[1]; g.fill();
    g.save(); g.translate(8.9, 10.2); g.scale(14.2 / 24, 14.2 / 24); g.fillStyle = '#ffffff'; g.fill(glyph, 'evenodd'); g.restore();
    // snow on top, with a thin blue shadow under it so it reads against the badge
    const cap = new Path2D(CAP);
    g.save(); g.translate(0, -2.6);
    g.save(); g.translate(0, .9); g.fillStyle = 'rgba(16,40,70,.3)'; g.fill(cap); g.restore();
    g.fillStyle = '#ffffff'; g.fill(cap); g.lineWidth = .7; g.strokeStyle = '#b9d0e6'; g.stroke(cap); g.restore();
  },
  blip: (c, d, light) => `<svg viewBox="0 0 32 32"><circle cx="16" cy="17.4" r="14" fill="rgba(16,40,70,.35)"/><circle cx="16" cy="16" r="14" fill="#fff"/><circle cx="16" cy="16" r="12.2" fill="${c}"${lightC(c) ? ' stroke="#16324f" stroke-opacity=".25" stroke-width=".8"' : ''}/>` +
    `<path d="${d}" fill="${light ? '#16324f' : '#fff'}" fill-rule="evenodd" transform="translate(8.2 10) scale(.65)"/>` +
    `<g transform="translate(-1.1 -3.7) scale(1.07)"><path d="${CAP}" fill="#fff" stroke="#b9d0e6" stroke-width=".7"/></g></svg>`,
  player: `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="#16324f" stroke="#fff" stroke-width="3"/><path d="${ARROW}" fill="#fff"/></svg>`,
  // destination: a big snowflake on a round button (stops carry their number)
  waypoint: (c, n) => `<svg viewBox="0 0 34 34"><circle cx="17" cy="17" r="15.5" fill="#fff"/><circle cx="17" cy="17" r="13" fill="${c}"/>` +
    (n ? text(n, 'Nunito', 16, 22.6, lightC(c) ? '#16324f' : '#fff') : `<g transform="translate(17 17)" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${FLAKE}</g>`) + '</svg>',
  // rings and cursor: a six-sided ice crystal with a gap in the middle of each side
  ring: c => `<svg viewBox="0 0 64 64"><g fill="none" stroke-linejoin="round" stroke-linecap="round"><path d="${HEX(27)}" pathLength="120" stroke-dasharray="12 8" stroke-dashoffset="6" stroke="#16324f" stroke-opacity=".6" stroke-width="7.5"/>` +
    `<path d="${HEX(27)}" pathLength="120" stroke-dasharray="12 8" stroke-dashoffset="6" stroke="${c}" stroke-width="4"/></g></svg>`,
  cursor: `<g fill="none" stroke-linejoin="round" stroke-linecap="round"><g class="spin"><path d="${HEX(21)}" pathLength="120" stroke-dasharray="12 8" stroke-dashoffset="6" stroke="#16324f" stroke-width="7.5"/>` +
    `<path d="${HEX(21)}" pathLength="120" stroke-dasharray="12 8" stroke-dashoffset="6" stroke="#fff" stroke-width="4"/></g><g class="mid"><g transform="translate(32 32) scale(.62)"><g stroke="#16324f" stroke-width="7">${FLAKE}</g><g stroke="#fff" stroke-width="3">${FLAKE}</g></g></g></g>`,
  turn: t => ({ fill: '#ffffff', cas: t.mode === 'dark' ? '#14213a' : '#16324f' }),
  icons: {
    sig: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#fff"/><rect x="8" y="3.6" width="8" height="16.8" rx="4" fill="#16324f"/><circle cx="12" cy="7.6" r="1.8" fill="#ff5468"/><circle cx="12" cy="12" r="1.8" fill="#ffc04d"/><circle cx="12" cy="16.4" r="1.8" fill="#5fd394"/></svg>',
    round: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#fff"/><path d="M12 6a6 6 0 105.7 4.2" fill="none" stroke="#1b62c4" stroke-width="2.6" stroke-linecap="round"/><path d="M14.4 10.2l3.4.4.6-3.3" fill="none" stroke="#1b62c4" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  },
  // woods: rows of little pines with snow on them
  pattern(t) {
    const S = 128, [c, g] = canvas(S, S), night = t.mode === 'dark';
    const pine = (x, y, k) => {
      g.save(); g.translate(x, y); g.scale(k, k);
      const tier = (y0, w, h, col) => { g.beginPath(); g.moveTo(0, y0); g.lineTo(w, y0 + h); g.lineTo(-w, y0 + h); g.closePath(); g.fillStyle = col; g.fill(); };
      const green = night ? '#2f6a63' : '#6fa892', cap = night ? '#c3d8f0' : '#ffffff';
      tier(-6, 13, 20, green); tier(-18, 10, 18, green);
      tier(-6, 5.2, 8, cap); tier(-18, 5.6, 10, cap);
      g.restore();
    };
    pine(32, 40, 1); pine(96, 104, 1); pine(98, 34, .72); pine(30, 104, .72);
    return image(c, g);
  },
  // soft glassy bells, and a crunch of snow as the map moves
  fx: ({ tone, burst }) => {
    const bell = (f, d = 0, v = .09) => { tone('sine', f, f, .5, v, d); tone('sine', f * 2.76, f * 2.76, .18, v * .35, d); };
    return {
      tick: () => { burst(900 + Math.random() * 400, 1.4, .045, .16); burst(2400, 2, .025, .06, .02); },
      zoom: () => burst(1300 + Math.random() * 300, 1.2, .07, .16),
      hover: () => bell(1568, 0, .05),
      select: () => { bell(1319, 0, .07); bell(1976, .06, .06); },
      waypoint: () => [784, 988, 1175, 1568].forEach((f, i) => bell(f, i * .08)),
      clear: () => [1175, 880, 698].forEach((f, i) => bell(f, i * .07, .07)),
      open: () => { burst(1800, .8, .2, .08); bell(1047, .03, .05); },
      close: () => { burst(1200, .8, .16, .08); bell(784, .02, .05); }
    };
  },
  voice: { rate: 0.98, pitch: 1.05, start: d => `Wrap up warm. Heading to ${d}.`, arrive: d => `You have arrived at ${d}. Time to warm up.` }
};

// ---------- Night Drive ----------
let sunN = 0;
const syn = {
  darkUi: true,
  // neon sign: dark tile, glowing outline and glyph in the place's colour
  badge(g, S, R, glyph, tint) {
    const tile = () => { g.beginPath(); const x = 4.5, y = 4.5, w = 23, r = 6; g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + w, r); g.arcTo(x + w, y + w, x, y + w, r); g.arcTo(x, y + w, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
    g.scale(R, R);
    g.save(); g.shadowColor = tint[0]; g.shadowBlur = 4 * R; tile(); g.fillStyle = '#150a2e'; g.fill(); g.restore();
    tile(); g.lineWidth = 1.8; g.strokeStyle = tint[0]; g.stroke();
    g.save(); g.translate(8.8, 8.8); g.scale(.6, .6); g.fillStyle = tint[0]; g.fill(glyph, 'evenodd'); g.restore();
  },
  blip: (c, d) => { const k = c.toLowerCase() === '#111111' ? '#ffffff' : c;   // black on a dark tile would vanish
    return `<svg viewBox="0 0 32 32"><rect x="2" y="2" width="28" height="28" rx="8" fill="${k}" opacity=".35"/><rect x="4" y="4" width="24" height="24" rx="6" fill="${k}" stroke="#150a2e" stroke-width="1.6"/>` +
      `<path d="${d}" fill="${lightC(k) ? '#150a2e' : '#fff'}" fill-rule="evenodd" transform="translate(7.8 7.8) scale(.683)"/></svg>`; },
  player: `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="19" fill="#ff2d95" opacity=".4"/><circle cx="20" cy="20" r="16" fill="#150a2e" stroke="#fff" stroke-width="2.5"/><path d="M20 8.5l7.5 19-7.5-4.3z" fill="#ff2d95"/><path d="M20 8.5l-7.5 19 7.5-4.3z" fill="#ff8ac4"/></svg>`,
  // destination: the striped setting sun (stops carry their number)
  waypoint: (c, n) => { const id = 'syn' + (sunN++);
    return `<svg viewBox="0 0 34 34"><defs><clipPath id="${id}"><circle cx="17" cy="17" r="12"/></clipPath></defs><circle cx="17" cy="17" r="16" fill="${c}" opacity=".35"/><circle cx="17" cy="17" r="13.6" fill="#150a2e"/>` +
      `<g clip-path="url(#${id})"><rect x="4" y="4" width="26" height="26" fill="${c}"/><rect x="4" y="4" width="26" height="10" fill="#fff" opacity=".35"/>` +
      (n ? '' : '<path d="M4 17.4h26v1.3H4zM4 20.8h26v1.8H4zM4 24.6h26v2.4H4z" fill="#150a2e"/>') + '</g>' + (n ? text(n, 'Exo 2', 16, 22.6, '#150a2e') : '') + '</svg>'; },
  ring: c => `<svg viewBox="0 0 64 64"><g fill="none" stroke-linecap="round"><circle cx="32" cy="32" r="26" stroke="${c}" stroke-width="10" opacity=".3"/><circle cx="32" cy="32" r="26" stroke="#150a2e" stroke-width="6.5"/><circle cx="32" cy="32" r="26" stroke="${c}" stroke-width="3"/>` +
    `<path d="M32 1v8M32 55v8M1 32h8M55 32h8" stroke="#150a2e" stroke-width="6.5"/><path d="M32 1v8M32 55v8M1 32h8M55 32h8" stroke="${c}" stroke-width="3"/></g></svg>`,
  // an arcade gunsight: neon arcs with four ticks and a dot
  cursor: `<g fill="none" stroke-linecap="round"><g class="spin"><circle cx="32" cy="32" r="19" stroke="#150a2e" stroke-width="7" pathLength="100" stroke-dasharray="17 8" stroke-dashoffset="8.5"/><circle cx="32" cy="32" r="19" stroke="#2be4ff" stroke-width="3.4" pathLength="100" stroke-dasharray="17 8" stroke-dashoffset="8.5"/></g>` +
    `<g class="mid"><path d="M32 7v9M32 48v9M7 32h9M48 32h9" stroke="#150a2e" stroke-width="7"/><path d="M32 7v9M32 48v9M7 32h9M48 32h9" stroke="#ff2d95" stroke-width="3.4"/></g><circle cx="32" cy="32" r="2.6" fill="#fff" stroke="#150a2e" stroke-width="1.5"/></g>`,
  turn: () => ({ fill: '#ffffff', cas: '#1d0a30' }),
  icons: {
    sig: '<svg viewBox="0 0 24 24"><rect x="1.5" y="1.5" width="21" height="21" rx="6" fill="#150a2e" stroke="#ffd84d" stroke-width="1.8"/><circle cx="12" cy="6.8" r="2.1" fill="#ff4d6d"/><circle cx="12" cy="12" r="2.1" fill="#ffd84d"/><circle cx="12" cy="17.2" r="2.1" fill="#4dffa6"/></svg>',
    round: '<svg viewBox="0 0 24 24"><rect x="1.5" y="1.5" width="21" height="21" rx="6" fill="#150a2e" stroke="#2be4ff" stroke-width="1.8"/><path d="M12 6.6a5.4 5.4 0 105.1 3.8" fill="none" stroke="#2be4ff" stroke-width="2.3" stroke-linecap="round"/><path d="M14.2 10.4l3 .5.6-3" fill="none" stroke="#2be4ff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  },
  // the sea: a neon wireframe grid by night, bands of sunset light by day
  pattern(t) {
    const S = 128, [c, g] = canvas(S, S);
    if (t.mode === 'dark') {
      for (const [w, a] of [[9, .1], [5, .16], [1.6, .75]]) { g.strokeStyle = `rgba(200,50,255,${a})`; g.lineWidth = w; g.beginPath(); g.moveTo(64, 0); g.lineTo(64, S); g.moveTo(0, 64); g.lineTo(S, 64); g.stroke(); }
    } else for (const [y, h, a] of [[8, 5, .5], [40, 4, .38], [72, 5, .5], [104, 4, .38]]) { g.fillStyle = `rgba(255,190,110,${a})`; g.fillRect(0, y, S, h); }
    return image(c, g);
  },
  // analogue synth: detuned saws and a low pulse
  fx: ({ tone, burst, note }) => {
    const saw = (f, d = 0, dur = .12, v = .045) => { note('sawtooth', f, dur, v, d); note('sawtooth', f * 1.008, dur, v * .8, d); };
    return {
      tick: () => note('triangle', 220, .03, .09),
      zoom: () => tone('sawtooth', 180, 260, .05, .035),
      hover: () => { note('triangle', 880, .05, .08); note('triangle', 1319, .07, .06, .03); },
      select: () => { saw(440, 0, .06); saw(659, .05, .1); },
      waypoint: () => { [220, 277, 330, 440, 554].forEach((f, i) => saw(f, i * .055, .16, .04)); note('triangle', 110, .5, .16); },
      clear: () => [554, 440, 330].forEach((f, i) => saw(f, i * .055, .09, .035)),
      open: () => { tone('sawtooth', 110, 440, .18, .04); burst(1500, .8, .15, .04); },
      close: () => tone('sawtooth', 440, 110, .16, .04)
    };
  },
  voice: { rate: 1.03, pitch: 0.8, start: d => `Engines on. Night drive to ${d}.`, arrive: d => `End of the line. You have reached ${d}.` }
};

// ---------- USA Roads ----------
// place signs like the ones by the highway: blue for services, brown for days out, yellow diamonds for warnings
const OUTDOORS = new Set(['star', 'tree', 'castle', 'monument', 'umbrella', 'camera', 'paw', 'flag', 'ball', 'film', 'anchor', 'bike']);
const WARN = new Set(['speedcam', 'mobcam']);
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
const put = (g, glyph, col, size, cx = 16, cy = 16) => { g.save(); g.translate(cx - size / 2, cy - size / 2); g.scale(size / 24, size / 24); g.fillStyle = col; g.fill(glyph, 'evenodd'); g.restore(); };
const diamond = 'M14.2 2.7a2.6 2.6 0 013.6 0L29.3 14.2a2.6 2.6 0 010 3.6L17.8 29.3a2.6 2.6 0 01-3.6 0L2.7 17.8a2.6 2.6 0 010-3.6z';
const octagon = r => [0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = (i * 45 + 22.5) * Math.PI / 180; return `${i ? 'L' : 'M'}${(17 + r * Math.cos(a)).toFixed(1)} ${(17 + r * Math.sin(a)).toFixed(1)}`; }).join('') + 'Z';
// a road number sign that stretches to fit its number: draw at 2x, stretch only the plain parts
function sign(w, h, draw, stretchX, stretchY, content) {
  const R = 2, [c, g] = canvas(w * R, h * R); g.scale(R, R); g.lineJoin = 'round'; draw(g);
  const x2 = a => a.map(v => Array.isArray(v) ? v.map(n => n * R) : v * R);
  return { img: image(c, g), opts: { pixelRatio: R, stretchX: x2(stretchX), stretchY: x2(stretchY), content: x2(content) } };
}
const plate = (fill, edge, line, r = 4) => sign(26, 24, g => { rr(g, 1, 1, 24, 22, r); g.fillStyle = edge; g.fill(); rr(g, 2, 2, 22, 20, r - 1); g.fillStyle = fill; g.fill(); g.lineWidth = 1.4; g.strokeStyle = line; rr(g, 3, 3, 20, 18, r - 1.4); g.stroke(); }, [[8, 18]], [[8, 16]], [5, 4.5, 21, 19.5]);
const usa = {
  darkUi: false,
  badge(g, S, R, glyph, tint, key) {
    g.scale(R, R);
    if (WARN.has(key)) {
      const d = new Path2D(diamond); g.fillStyle = '#ffcd00'; g.fill(d); g.lineWidth = 1.6; g.strokeStyle = '#111'; g.save(); g.translate(1.6, 1.6); g.scale(.9, .9); g.stroke(d); g.restore();
      put(g, glyph, '#111', 14); return;
    }
    rr(g, 3.5, 4.5, 25, 25, 4); g.fillStyle = 'rgba(0,0,0,.28)'; g.fill();
    rr(g, 3.5, 3.5, 25, 25, 4); g.fillStyle = '#fff'; g.fill();
    rr(g, 5, 5, 22, 22, 3); g.fillStyle = OUTDOORS.has(key) ? '#6b3f1d' : '#0b4ea2'; g.fill();
    put(g, glyph, '#fff', 16);
  },
  // your blips: warning-sign diamonds in the blip's own colour
  blip: (c, d, light) => { const ink = light ? '#111' : '#fff';
    return `<svg viewBox="0 0 32 32"><path d="${diamond}" transform="translate(0 1.2)" fill="rgba(0,0,0,.3)"/><path d="${diamond}" fill="${c}" stroke="#fff" stroke-width="1"/><path d="${diamond}" fill="none" stroke="${ink}" stroke-width="1.5" transform="translate(2.1 2.1) scale(.87)"/>` +
      `<path d="${d}" fill="${ink}" fill-rule="evenodd" transform="translate(9 9) scale(.583)"/></svg>`; },
  player: `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="#006747" stroke="#fff" stroke-width="3"/><path d="${ARROW}" fill="#fff"/></svg>`,
  // destination: a stop sign (stops are numbered signs in their leg's colour)
  waypoint: (c, n) => `<svg viewBox="0 0 34 34"><path d="${octagon(16.4)}" fill="#fff"/><path d="${octagon(14.6)}" fill="${n ? c : '#c1121f'}"/>` +
    (n ? text(n, 'Overpass', 16, 22.8, lightC(c) ? '#111' : '#fff') : text('STOP', 'Overpass', 9.4, 20.6, '#fff')) + '</svg>',
  turn: () => ({ fill: '#ffffff', cas: '#111111' }),
  icons: {
    sig: `<svg viewBox="0 0 32 32"><path d="${diamond}" fill="#ffcd00"/><path d="${diamond}" fill="none" stroke="#111" stroke-width="1.6" transform="translate(1.6 1.6) scale(.9)"/><rect x="12" y="7.4" width="8" height="17.2" rx="2.4" fill="#111"/><circle cx="16" cy="11.2" r="2" fill="#e5383b"/><circle cx="16" cy="16" r="2" fill="#ffcd00"/><circle cx="16" cy="20.8" r="2" fill="#2dc653"/></svg>`,
    round: `<svg viewBox="0 0 32 32"><path d="${diamond}" fill="#ffcd00"/><path d="${diamond}" fill="none" stroke="#111" stroke-width="1.6" transform="translate(1.6 1.6) scale(.9)"/><path d="M16 10.4a5.6 5.6 0 105.4 4" fill="none" stroke="#111" stroke-width="2.6" stroke-linecap="round"/><path d="M18.4 14.4l3.2.5.6-3.2" fill="none" stroke="#111" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`
  },
  shield(id) {
    if (id === 'shield-town') return plate('#006747', '#006747', '#ffffff');
    if (id === 'shield-m') {   // interstate: blue shield, red band across the top
      const body = new Path2D('M4 2.5C7.5 4.4 11.5 4 15 2C18.5 4 22.5 4.4 26 2.5C28.6 6 29.3 10 28.4 14.4C27.3 20.4 21.5 24.4 15 27.5C8.5 24.4 2.7 20.4 1.6 14.4C.7 10 1.4 6 4 2.5Z');
      return sign(30, 29, g => { g.fillStyle = '#fff'; g.fill(body); g.lineWidth = 1; g.strokeStyle = '#123'; g.stroke(body); g.save(); g.translate(1.5, 1.4); g.scale(.9, .9); g.clip(body); g.fillStyle = '#1f4e9e'; g.fillRect(0, 0, 32, 32); g.fillStyle = '#c0273a'; g.fillRect(0, 0, 32, 7); g.fillStyle = '#fff'; g.fillRect(0, 7, 32, 1.3); g.restore(); },
        [[9, 13], [17, 21]], [[12, 16]], [6, 9, 24, 21.5]);
    }
    if (id === 'shield-b') return sign(28, 24, g => { g.beginPath(); g.ellipse(14, 12, 13, 11, 0, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 1.8; g.strokeStyle = '#111'; g.stroke(); }, [[12, 16]], [[11, 13]], [5, 5, 23, 19]);
    // US route: white shield on a black plate
    const us = new Path2D('M5.4 3.6C8.4 5 11.6 4.8 15 3.2C18.4 4.8 21.6 5 24.6 3.6L27 7.2C25.6 10 26 12.4 27 15.2C27.4 19.6 23 22 19.4 22.6C17.4 23 16 23.6 15 24.8C14 23.6 12.6 23 10.6 22.6C7 22 2.6 19.6 3 15.2C4 12.4 4.4 10 3 7.2Z');
    return sign(30, 28, g => { rr(g, .8, .8, 28.4, 26.4, 3.4); g.fillStyle = '#111'; g.fill(); g.fillStyle = '#fff'; g.fill(us); }, [[9, 13], [17, 21]], [[11, 15]], [6, 6.5, 24, 21]);
  },
  voice: { lang: 'en-US', rate: 1, pitch: 0.95, start: d => `Buckle up. Heading to ${d}.`, arrive: d => `You made it. ${d}.` }
};

// the European warning triangle (Germany, France)
function warnTri(g, glyph) {
  g.beginPath(); g.moveTo(16, 4); g.lineTo(29, 26.4); g.lineTo(3, 26.4); g.closePath(); g.lineJoin = 'round'; g.lineWidth = 5; g.strokeStyle = '#fff'; g.stroke(); g.lineWidth = 3.4; g.strokeStyle = '#d4002a'; g.stroke(); g.fillStyle = '#fff'; g.fill();
  put(g, glyph, '#111', 11.5, 16, 20);
}

// ---------- Germany ----------
const ger = {
  darkUi: false, roadSigns: true, iconsFrom: 'uk',   // same European warning signs as the UK set
  // services: blue sign with a white panel and black symbol. Days out: brown tourist signs. Cameras: red warning triangle
  badge(g, S, R, glyph, tint, key) {
    g.scale(R, R);
    if (WARN.has(key)) { warnTri(g, glyph); return; }
    const brown = OUTDOORS.has(key);
    rr(g, 4, 4.8, 24, 24, 3.4); g.fillStyle = 'rgba(0,0,0,.28)'; g.fill();
    rr(g, 4, 4, 24, 24, 3.4); g.fillStyle = '#fff'; g.fill();
    rr(g, 5, 5, 22, 22, 2.8); g.fillStyle = brown ? '#7a4a21' : '#0a57a4'; g.fill();
    if (!brown) { rr(g, 7.4, 7.4, 17.2, 17.2, 1.2); g.fillStyle = '#fff'; g.fill(); }
    put(g, glyph, brown ? '#fff' : '#111', brown ? 16 : 14);
  },
  blip: (c, d) => `<svg viewBox="0 0 32 32"><rect x="2.5" y="3.7" width="27" height="27" rx="4" fill="rgba(0,0,0,.3)"/><rect x="2.5" y="2.5" width="27" height="27" rx="4" fill="#fff"/><rect x="3.7" y="3.7" width="24.6" height="24.6" rx="3" fill="${c.toLowerCase() === '#ffffff' ? '#8d9089' : c}"/>` +
    `<rect x="6.9" y="6.9" width="18.2" height="18.2" rx="1.4" fill="#fff"/><path d="${d}" fill="#111" fill-rule="evenodd" transform="translate(8.6 8.6) scale(.617)"/></svg>`,
  // destination: a yellow town sign on a post (stops carry their number)
  waypoint: (c, n) => `<svg viewBox="0 0 34 34"><rect x="15.4" y="22" width="3.2" height="11" rx="1" fill="#6f7378" stroke="#fff" stroke-width=".8"/><rect x="1.5" y="3" width="31" height="21" rx="3.4" fill="${n ? '#fff' : '#ffcc00'}" stroke="#fff" stroke-width="1"/><rect x="3" y="4.5" width="28" height="18" rx="2.2" fill="${n ? c : '#ffcc00'}" stroke="${n ? '#fff' : '#111'}" stroke-width="1.6"/>` +
    (n ? text(n, 'DINish', 15, 19, lightC(c) ? '#111' : '#fff') : '<path d="M12.6 8v11.4M12.6 8.6h9.6l-2.2 3 2.2 3h-9.6z" fill="#111" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/>') + '</svg>',
  turn: () => ({ fill: '#ffffff', cas: '#111111' }),
  shield(id) {
    if (id === 'shield-town') return plate('#ffcc00', '#ffcc00', '#111111');
    if (id === 'shield-m') {   // Autobahn: blue hexagon with a white line round it
      const hex = (g, k) => { g.beginPath(); g.moveTo(8 + k * .4, 1 + k); g.lineTo(24 - k * .4, 1 + k); g.lineTo(31 - k * 1.2, 12); g.lineTo(24 - k * .4, 23 - k); g.lineTo(8 + k * .4, 23 - k); g.lineTo(1 + k * 1.2, 12); g.closePath(); };
      return sign(32, 24, g => { hex(g, 0); g.fillStyle = '#0a57a4'; g.fill(); hex(g, 2); g.lineWidth = 1.5; g.strokeStyle = '#fff'; g.stroke(); }, [[13, 19]], [[11, 13]], [6.5, 4.5, 25.5, 19.5]);
    }
    return id === 'shield-b' ? plate('#ffffff', '#ffffff', '#111111', 3.4) : plate('#ffcc00', '#ffcc00', '#111111', 3.4);
  },
  voice: { rate: 1, pitch: 0.95, start: d => `Route to ${d}. Have a good trip.`, arrive: d => `Destination reached. ${d}.` }
};

// ---------- France ----------
const FOOD = new Set(['food', 'burger', 'coffee', 'bread', 'icecream', 'cocktail', 'pint']);
const crossPath = 'M12.2 4h7.6v8.2H28v7.6h-8.2V28h-7.6v-8.2H4v-7.6h8.2z';
const fra = {
  darkUi: false, roadSigns: true, iconsFrom: 'uk',
  // blue service signs, brown for days out, wine red awnings for food and drink, and the green cross outside every pharmacy
  badge(g, S, R, glyph, tint, key) {
    g.scale(R, R);
    if (WARN.has(key)) { warnTri(g, glyph); return; }
    if (key === 'pill') {
      const x = new Path2D(crossPath); g.lineJoin = 'round';
      g.save(); g.translate(0, .9); g.fillStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.28)'; g.stroke(x); g.restore();
      g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(x); g.fillStyle = '#00914d'; g.fill(x);
      g.lineWidth = 1.3; g.strokeStyle = '#fff'; g.save(); g.translate(3.4, 3.4); g.scale(.79, .79); g.stroke(x); g.restore(); return;
    }
    const food = FOOD.has(key);
    rr(g, 4, 4.9, 24, 24, 5); g.fillStyle = 'rgba(0,0,0,.28)'; g.fill();
    rr(g, 4, 4, 24, 24, 5); g.fillStyle = '#fff'; g.fill();
    rr(g, 5.3, 5.3, 21.4, 21.4, 3.8); g.fillStyle = food ? '#8c1c34' : OUTDOORS.has(key) ? '#75451f' : '#0b4da2'; g.fill();
    if (food) {   // awning: striped, with a scalloped edge
      for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#d8506a' : '#fff'; const x = 7 + i * 3.6; g.fillRect(x, 7, 3.6, 2.4); g.beginPath(); g.arc(x + 1.8, 9.3, 1.8, 0, Math.PI); g.fill(); }
       put(g, glyph, '#fff', 13.6, 16, 19);
    } else put(g, glyph, '#fff', 16);
  },
  // your blips: enamel house number plaques in the blip's own colour
  blip: (c, d, light) => { const ink = light ? '#111' : '#fff';
    return `<svg viewBox="0 0 32 32"><rect x="2" y="3.2" width="28" height="28" rx="6" fill="rgba(0,0,0,.3)"/><rect x="2" y="2" width="28" height="28" rx="6" fill="${light ? '#1c1b19' : '#fff'}"/><rect x="3.4" y="3.4" width="25.2" height="25.2" rx="4.8" fill="${c}"/>` +
      `<rect x="5.6" y="5.6" width="20.8" height="20.8" rx="3" fill="none" stroke="${ink}" stroke-width="1.1"/><path d="${d}" fill="${ink}" fill-rule="evenodd" transform="translate(8.2 8.2) scale(.65)"/></svg>`; },
  player: `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="#0b4da2" stroke="#fff" stroke-width="3"/><path d="${ARROW}" fill="#fff"/></svg>`,
  // destination: a town sign, white with a red edge, with a chequered flag on it (stops carry their number)
  waypoint: (c, n) => `<svg viewBox="0 0 34 34"><rect x="15.4" y="22" width="3.2" height="11" rx="1" fill="#6f7378" stroke="#fff" stroke-width=".8"/><rect x="1" y="2.6" width="32" height="21.6" rx="4.4" fill="#fff"/><rect x="3" y="4.6" width="28" height="17.6" rx="2.8" fill="${n ? c : '#fff'}" stroke="${n ? '#fff' : '#d4121a'}" stroke-width="${n ? 1.4 : 2.8}"/>` +
    (n ? text(n, 'Barlow', 15, 18.8, lightC(c) ? '#111' : '#fff') : '<path d="M10 8.4h14v10H10z" fill="#111"/><path d="M13.5 8.4h3.5v3.33h-3.5zM20.5 8.4H24v3.33h-3.5zM10 11.73h3.5v3.33H10zM17 11.73h3.5v3.33H17zM13.5 15.06h3.5v3.34h-3.5zM20.5 15.06H24v3.34h-3.5z" fill="#fff"/><path d="M10 8.4h14v10H10z" fill="none" stroke="#111" stroke-width=".9"/>') + '</svg>',
  turn: () => ({ fill: '#ffffff', cas: '#1c1b19' }),
  shield(id) {
    if (id === 'shield-town') return plate('#ffffff', '#ffffff', '#d4121a', 5);
    if (id === 'shield-m') return sign(30, 26, g => { rr(g, .6, .6, 28.8, 24.8, 5); g.fillStyle = '#fff'; g.fill(); rr(g, 1.6, 1.6, 26.8, 22.8, 4.2); g.fillStyle = '#0b4da2'; g.fill(); rr(g, 4, 4, 22, 18, 2.6); g.fillStyle = '#fff'; g.fill(); rr(g, 5, 5, 20, 16, 1.8); g.fillStyle = '#d4121a'; g.fill(); }, [[10, 20]], [[9, 17]], [7, 6, 23, 20]);   // autoroute: red number on a blue panel
    return id === 'shield-b' ? plate('#ffdd3c', '#1c1b19', '#ffdd3c', 4) : plate('#d4121a', '#ffffff', '#ffffff', 4);   // D roads yellow, N roads red
  },
  voice: { rate: 1, pitch: 1, start: d => `En route to ${d}.`, arrive: d => `Voilà. You have arrived at ${d}.` }
};

// ---------- High Contrast ----------
// black tiles with a white edge, one bright symbol: nothing that glows more than it has to
const hc = {
  darkUi: true,
  badge(g, S, R, glyph, tint, key) {
    g.scale(R, R);
    const warn = WARN.has(key), sq = () => rr(g, 3, 3, 26, 26, 7);
    sq(); g.lineWidth = 5; g.strokeStyle = '#000'; g.stroke(); g.fillStyle = warn ? '#ffe100' : '#000'; g.fill();
    g.lineWidth = 2; g.strokeStyle = warn ? '#000' : '#fff'; rr(g, 4, 4, 24, 24, 6); g.stroke();
    put(g, glyph, warn ? '#000' : tint[0], 17.5);
  },
  blip: (c, d) => { const k = c.toLowerCase() === '#111111' ? '#000000' : c;
    return `<svg viewBox="0 0 32 32"><rect x=".8" y=".8" width="30.4" height="30.4" rx="9" fill="#000"/><rect x="2.8" y="2.8" width="26.4" height="26.4" rx="7" fill="${k}" stroke="#fff" stroke-width="2.2"/><path d="${d}" fill="${lightC(k) ? '#000' : '#fff'}" fill-rule="evenodd" transform="translate(7.4 7.4) scale(.717)"/></svg>`; },
  player: `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="19.4" fill="#000"/><circle cx="20" cy="20" r="17" fill="#fff"/><path d="${ARROW}" fill="#000" stroke="#000" stroke-width="1.6" stroke-linejoin="round"/></svg>`,
  waypoint: (c, n) => `<svg viewBox="0 0 34 34"><circle cx="17" cy="17" r="16.6" fill="#000"/><circle cx="17" cy="17" r="14.6" fill="#fff"/>` +
    (n ? `<circle cx="17" cy="17" r="12.2" fill="${c}"/>` + text(n, 'Atkinson Next', 17, 23, lightC(c) ? '#000' : '#fff') : `<circle cx="17" cy="17" r="11.4" fill="#000"/><circle cx="17" cy="17" r="6.6" fill="${c}"/>`) + '</svg>',
  ring: c => `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="26" fill="none" stroke="#000" stroke-width="10"/><circle cx="32" cy="32" r="26" fill="none" stroke="${c}" stroke-width="5"/></svg>`,
  turn: () => ({ fill: '#ffffff', cas: '#000000' }),
  icons: {
    sig: '<svg viewBox="0 0 24 24"><rect x="6" y="1" width="12" height="22" rx="5" fill="#000" stroke="#fff" stroke-width="1.6"/><circle cx="12" cy="6.4" r="2.5" fill="#ff5a5a"/><circle cx="12" cy="12" r="2.5" fill="#ffe100"/><circle cx="12" cy="17.6" r="2.5" fill="#3dff8f"/></svg>',
    round: '<svg viewBox="0 0 24 24"><path d="M12 4.4a7.6 7.6 0 107.2 5.2" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path d="M15 9.8l4.4.6.8-4.2" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  },
  shield(id) {   // motorways white, main roads yellow, the rest outlined
    if (id === 'shield-town') return null;
    return id === 'shield-m' ? plate('#000000', '#ffffff', '#7cc8ff', 5) : id === 'shield-b' ? plate('#000000', '#000000', '#bdbdbd', 5) : plate('#000000', '#000000', '#ffe100', 5);
  },
  voice: { rate: 0.97, pitch: 1, start: d => `Starting route to ${d}.`, arrive: d => `You have arrived at ${d}.` }
};

// ---------- Paper Atlas ----------
const INK = '#33241a', PAPER = '#fbf3dc';
// a place's own colour, dulled to look like old printing ink
const inked = c => { const n = parseInt(c.slice(1), 16), k = [60, 36, 20]; return '#' + [n >> 16, (n >> 8) & 255, n & 255].map((v, i) => Math.round(v * .62 + k[i] * .38).toString(16).padStart(2, '0')).join(''); };
// wax seal edge: a circle that wobbles a little (centred on 17,17)
const SEAL = r => { let p = ''; for (let i = 0; i < 24; i++) { const a = i / 24 * 2 * Math.PI, q = r + Math.sin(i * 2.4) * .75; p += `${i ? 'L' : 'M'}${(17 + q * Math.cos(a)).toFixed(1)} ${(17 + q * Math.sin(a)).toFixed(1)}`; } return p + 'Z'; };
// the same scatter every time, so the paper doesn't change between visits
const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const paper = {
  darkUi: false,
  // printed stamps: a cream disc with a fine double ring and the symbol in dull ink
  badge(g, S, R, glyph, tint, key) {
    g.scale(R, R);
    const k = inked(WARN.has(key) ? '#d4121a' : tint[1]);
    g.beginPath(); g.arc(16, 16.8, 13.4, 0, 7); g.fillStyle = 'rgba(60,36,20,.3)'; g.fill();
    g.beginPath(); g.arc(16, 16, 13.4, 0, 7); g.fillStyle = PAPER; g.fill();
    g.beginPath(); g.arc(16, 16, 12.6, 0, 7); g.lineWidth = 1.5; g.strokeStyle = k; g.stroke();
    g.beginPath(); g.arc(16, 16, 10.6, 0, 7); g.lineWidth = .6; g.stroke();
    put(g, glyph, k, 14);
  },
  // your blips: wax seals
  blip: (c, d, light) => { const ink = light ? INK : '#fff';
    return `<svg viewBox="0 0 34 34"><path d="${SEAL(15)}" fill="rgba(60,36,20,.35)" transform="translate(0 1.3)"/><path d="${SEAL(15)}" fill="${c}" stroke="${light ? INK : PAPER}" stroke-width="1.1"/><circle cx="17" cy="17" r="11.4" fill="#000" fill-opacity=".1" stroke="${ink}" stroke-opacity=".55" stroke-width=".9"/>` +
      `<path d="${d}" fill="${ink}" fill-rule="evenodd" transform="translate(9 9) scale(.667)"/></svg>`; },
  // you: a compass needle in a brass case
  player: `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="18.6" fill="${INK}"/><circle cx="20" cy="20" r="17" fill="#c99a3e"/><circle cx="20" cy="20" r="14.4" fill="${PAPER}" stroke="${INK}" stroke-width="1"/><path d="M20 6.6l5.4 13.4-5.4-1.6z" fill="#8f1d1d"/><path d="M20 6.6l-5.4 13.4 5.4-1.6z" fill="#c9372c"/><path d="M20 33.4l5.4-13.4-5.4-1.6-5.4 1.6z" fill="${INK}"/><circle cx="20" cy="19.6" r="1.8" fill="#c99a3e" stroke="${INK}" stroke-width=".7"/></svg>`,
  // destination: X marks the spot (stops are numbered seals)
  waypoint: (c, n) => n ? `<svg viewBox="0 0 34 34"><path d="${SEAL(15.4)}" fill="${c}" stroke="${PAPER}" stroke-width="1.6"/>${text(n, 'Alegreya', 18, 22.8, lightC(c) ? INK : '#fff')}</svg>`
    : `<svg viewBox="0 0 34 34"><circle cx="17" cy="17" r="15.6" fill="${PAPER}" stroke="${INK}" stroke-width="1.4"/><circle cx="17" cy="17" r="13" fill="none" stroke="${INK}" stroke-width=".7" stroke-dasharray="2 1.4"/><path d="M10.4 9.8c4 3.6 8.6 9 13 14.6M23.8 10c-4.6 4-9 9-13.2 14.2" fill="none" stroke="#b3201c" stroke-width="4" stroke-linecap="round"/></svg>`,
  ring: c => `<svg viewBox="0 0 64 64"><g fill="none"><circle cx="32" cy="32" r="26" stroke="${PAPER}" stroke-width="8"/><circle cx="32" cy="32" r="26" stroke="${c}" stroke-width="3.4"/><circle cx="32" cy="32" r="21.6" stroke="${INK}" stroke-width="1.1" stroke-dasharray="3 2.4"/></g></svg>`,
  turn: () => ({ fill: '#fffaf0', cas: INK }),
  icons: {
    sig: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="${PAPER}" stroke="${INK}" stroke-width="1.3"/><rect x="8.2" y="4" width="7.6" height="16" rx="3.4" fill="${INK}"/><circle cx="12" cy="7.6" r="1.7" fill="#d8503f"/><circle cx="12" cy="12" r="1.7" fill="#e9b93f"/><circle cx="12" cy="16.4" r="1.7" fill="#7fb06a"/></svg>`,
    round: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="${PAPER}" stroke="${INK}" stroke-width="1.3"/><path d="M12 6a6 6 0 105.7 4.2" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/><path d="M14.4 10.2l3.4.4.6-3.3" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`
  },
  shield(id) {
    return id === 'shield-m' ? plate('#a83232', PAPER, PAPER, 3) : id === 'shield-b' ? plate(PAPER, PAPER, '#7d5a1c', 3) : plate('#4c6a3c', PAPER, PAPER, 3);
  },
  pattern(t, id) {
    const S = 256, [c, g] = canvas(S, S), rnd = seeded(77);
    if (id === 'pat-paper-grain') {   // fibres and foxing, faint enough to read through
      for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '110,78,40' : '255,250,232'},${(.05 + rnd() * .1).toFixed(3)})`; g.fillRect(rnd() * S, rnd() * S, 1 + rnd() * 2, 1 + rnd() * 2); }
      g.lineWidth = 1; for (let i = 0; i < 46; i++) { const x = 12 + rnd() * (S - 40), y = 12 + rnd() * (S - 24); g.strokeStyle = `rgba(110,78,40,${(.06 + rnd() * .08).toFixed(3)})`; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 8 * rnd(), y + 6 * rnd() - 3, x + 6 + 14 * rnd(), y + 10 * rnd() - 5); g.stroke(); }
    } else if (id === 'pat-paper-sea') {   // engraved ripples
      g.strokeStyle = 'rgba(47,96,99,.42)'; g.lineWidth = 1.5; g.lineCap = 'round';
      const wave = (x, y) => { g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 3; k++) g.quadraticCurveTo(x + 7 + k * 14, y - 7, x + 14 + k * 14, y); g.stroke(); };
      for (let r = 0; r < 4; r++) for (let q = 0; q < 2; q++) wave(20 + q * 128 + (r % 2) * 64, 36 + r * 64);
    } else {   // round engraved trees with a shaded side
      const tree = (x, y, k) => { g.save(); g.translate(x, y); g.scale(k, k); g.strokeStyle = 'rgba(66,78,34,.75)'; g.lineWidth = 1.7; g.beginPath(); g.arc(0, 0, 9, 0, 7); g.fillStyle = '#b4c07f'; g.fill(); g.stroke();
        g.beginPath(); for (const d of [2, 5]) { const h = Math.sqrt(81 - d * d) * .8; g.moveTo(d, -h); g.lineTo(d, h); } g.lineWidth = 1.2; g.stroke(); g.beginPath(); g.moveTo(0, 9); g.lineTo(0, 15); g.lineWidth = 2; g.stroke(); g.restore(); };
      for (const [x, y, k] of [[34, 40, 1], [98, 24, .8], [160, 52, 1.05], [222, 30, .85], [64, 104, .9], [128, 112, 1], [196, 100, .9], [28, 168, 1], [92, 176, .85], [156, 164, .95], [226, 170, 1], [60, 230, .9], [124, 226, 1], [190, 232, .85]]) tree(x, y, k);
    }
    return image(c, g);
  },
  voice: { rate: 0.95, pitch: 0.95, start: d => `The route to ${d} is charted. Safe travels.`, arrive: d => `X marks the spot. You have arrived at ${d}.` }
};

// ---------- Blueprint ----------
const CYAN = '#0e3768';
const blue = {
  darkUi: true,
  // drawing symbols: a white ring on blue with four short centre marks
  badge(g, S, R, glyph, tint, key) {
    g.scale(R, R);
    const k = WARN.has(key) ? '#ffd21f' : '#fff';
    g.beginPath(); g.arc(16, 16, 13.8, 0, 7); g.fillStyle = CYAN; g.fill();
    g.lineWidth = 1.5; g.strokeStyle = k; g.beginPath(); g.arc(16, 16, 12, 0, 7); g.stroke();
    g.beginPath(); for (const [x, y, u, v] of [[16, .8, 16, 5.6], [16, 26.4, 16, 31.2], [.8, 16, 5.6, 16], [26.4, 16, 31.2, 16]]) { g.moveTo(x, y); g.lineTo(u, v); } g.lineWidth = 1.3; g.stroke();
    put(g, glyph, WARN.has(key) ? '#ffd21f' : tint[0], 14);
  },
  // your blips: colour tiles with corner marks, like a dimensioned part
  blip: (c, d, light) => { const k = c.toLowerCase() === '#111111' ? CYAN : c;
    return `<svg viewBox="0 0 32 32"><rect x="1" y="1" width="30" height="30" fill="${CYAN}"/><path d="M2 8V2h6M24 2h6v6M30 24v6h-6M8 30H2v-6" fill="none" stroke="#fff" stroke-width="1.5"/><rect x="5" y="5" width="22" height="22" fill="${k}" stroke="#fff" stroke-width="1"/><path d="${d}" fill="${light ? CYAN : '#fff'}" fill-rule="evenodd" transform="translate(8 8) scale(.667)"/></svg>`; },
  player: `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="18.4" fill="${CYAN}"/><circle cx="20" cy="20" r="16.4" fill="#fff"/><circle cx="20" cy="20" r="14.2" fill="none" stroke="${CYAN}" stroke-width=".8"/><path d="${ARROW}" fill="${CYAN}"/></svg>`,
  // destination: the quartered circle that marks a datum on a drawing (stops are numbered balloons)
  waypoint: (c, n) => `<svg viewBox="0 0 34 34"><circle cx="17" cy="17" r="13.6" fill="${CYAN}"/><path d="M17 .6v32.8M.6 17h32.8" stroke="${CYAN}" stroke-width="4"/><path d="M17 1v32M1 17h32" stroke="#fff" stroke-width="1.5"/>` +
    (n ? `<circle cx="17" cy="17" r="11.4" fill="${c}" stroke="#fff" stroke-width="1.6"/>${text(n, 'Wrapt Draft', 16, 22.6, lightC(c) ? CYAN : '#fff')}` : `<circle cx="17" cy="17" r="11" fill="#fff"/><path d="M17 17V6A11 11 0 0128 17zM17 17v11A11 11 0 016 17z" fill="${c}"/><circle cx="17" cy="17" r="11" fill="none" stroke="${CYAN}" stroke-width="1.2"/>`) + '</svg>',
  ring: c => `<svg viewBox="0 0 64 64"><g fill="none"><circle cx="32" cy="32" r="24" stroke="${CYAN}" stroke-width="7"/><path d="M32 0v14M32 50v14M0 32h14M50 32h14" stroke="${CYAN}" stroke-width="6"/><circle cx="32" cy="32" r="24" stroke="${c}" stroke-width="2.6" stroke-dasharray="9 3.57"/><path d="M32 1v12M32 51v12M1 32h12M51 32h12" stroke="${c}" stroke-width="2.4"/></g></svg>`,
  turn: () => ({ fill: '#ffffff', cas: '#08234a' }),
  icons: {
    sig: `<svg viewBox="0 0 24 24"><rect x="1.5" y="1.5" width="21" height="21" fill="${CYAN}" stroke="#fff" stroke-width="1.4"/><circle cx="12" cy="6.6" r="2.1" fill="#ff7a6b"/><circle cx="12" cy="12" r="2.1" fill="#ffd21f"/><circle cx="12" cy="17.4" r="2.1" fill="#6fe8ac"/></svg>`,
    round: `<svg viewBox="0 0 24 24"><rect x="1.5" y="1.5" width="21" height="21" fill="${CYAN}" stroke="#fff" stroke-width="1.4"/><path d="M12 6.6a5.4 5.4 0 105.1 3.8" fill="none" stroke="#fff" stroke-width="2"/><path d="M14.2 10.4l3 .5.6-3" fill="none" stroke="#fff" stroke-width="2"/></svg>`
  },
  shield(id) {
    return id === 'shield-m' ? plate('#ffffff', CYAN, CYAN, 1.6) : id === 'shield-b' ? plate(CYAN, CYAN, '#a9cdf2', 1.6) : plate('#1f62b3', CYAN, '#ffffff', 1.6);
  },
  pattern(t, id) {
    const S = 128, [c, g] = canvas(S, S);
    if (id === 'pat-blue-grid') {   // squared paper: a heavier line every fourth square
      for (let i = 0; i < 4; i++) { g.fillStyle = `rgba(214,233,255,${i ? .15 : .34})`; g.fillRect(i * 32, 0, 2, S); g.fillRect(0, i * 32, S, 2); }
    } else {   // hatching: one way for the sea, dotted the other way for woods
      g.strokeStyle = id === 'pat-blue-sea' ? 'rgba(150,196,242,.3)' : 'rgba(170,220,200,.5)'; g.lineWidth = 1.5; if (id !== 'pat-blue-sea') g.setLineDash([5.657, 5.657]);
      const k = id === 'pat-blue-sea' ? 32 : 16; g.beginPath();
      for (let i = -S; i <= S; i += k) { if (id === 'pat-blue-sea') { g.moveTo(i, S); g.lineTo(i + S, 0); } else { g.moveTo(i, 0); g.lineTo(i + S, S); } }
      g.stroke();
    }
    return image(c, g);
  },
  voice: { rate: 1, pitch: 0.92, start: d => `Plan approved. Heading to ${d}.`, arrive: d => `Plan complete. You have arrived at ${d}.` }
};

window.VI_SKINS = { usa, ger, snow, syn, fra, hc, paper, blue };

// each skin's cursor sits in the shared cursor element; skins.css shows the one that matches the style
const box = document.querySelector('#gtaCursor svg');
if (box) for (const [ui, s] of Object.entries(window.VI_SKINS)) if (s.cursor) box.insertAdjacentHTML('beforeend', `<g class="skc skc-${ui}">${s.cursor}</g>`);
})();
