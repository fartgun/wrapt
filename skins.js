// Skins: everything a map style draws apart from the map itself, for the styles that came after
// Pixel Quest. One entry per ui: place badges, blips, player, waypoint, cursor, bubble icons,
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

window.VI_SKINS = { snow, syn };

// each skin's cursor sits in the shared cursor element; skins.css shows the one that matches the style
const box = document.querySelector('#gtaCursor svg');
if (box) for (const [ui, s] of Object.entries(window.VI_SKINS)) box.insertAdjacentHTML('beforeend', `<g class="skc skc-${ui}">${s.cursor}</g>`);
})();
