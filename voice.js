// Spoken turn-by-turn directions (phone only). Uses the browser's own speech voices.
// Each map style has its own voice settings and a few of its own lines.
(() => {
const V = window.__vimap; if (!V || V.PC) { window.viSay = () => {}; return; }
const { S } = V;
const synth = window.speechSynthesis;
const LS = 'vimap.voice.v1';
const cfg = Object.assign({ on: true, voice: '' }, (() => { try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch { return {}; } })());
const save = () => { try { localStorage.setItem(LS, JSON.stringify(cfg)); } catch {} };

// ---------- voices ----------
let voices = [];
function loadVoices() { voices = synth ? synth.getVoices().filter(v => /^en/i.test(v.lang)) : []; }
if (synth) { loadVoices(); synth.addEventListener?.('voiceschanged', loadVoices); }
function pickVoice() {
  if (cfg.voice) { const v = voices.find(x => x.voiceURI === cfg.voice); if (v) return v; }
  const own = look().lang && voices.find(v => v.lang.replace('_', '-') === look().lang);   // USA Roads: an American voice if the phone has one
  if (own) return own;
  // prefer a British voice, then any English one
  return voices.find(v => /en[-_]GB/i.test(v.lang) && v.localService) || voices.find(v => /en[-_]GB/i.test(v.lang)) || voices.find(v => v.default) || voices[0] || null;
}
// per style: how it sounds and its own opening / arrival lines
const STYLE = {
  std: { rate: 1, pitch: 1, start: d => `Starting route to ${d}.`, arrive: d => `You have arrived at ${d}.` },
  uk: { rate: 0.95, pitch: 0.95, start: d => `Route to ${d}. Drive safely.`, arrive: d => `You have reached ${d}.` },
  gta: { rate: 1.08, pitch: 0.85, start: d => `Route set to ${d}. Let's go.`, arrive: d => `Destination reached. ${d}.` },
  px: { rate: 1.02, pitch: 1.1, start: d => `New quest. Head to ${d}.`, arrive: d => `Quest complete. You have reached ${d}.` }
};
const look = () => STYLE[V.T().ui] || window.VI_SKINS?.[V.T().ui]?.voice || STYLE.std;

function say(text, urgent) {
  if (!synth || !cfg.on || !text) return;
  const st = look();
  const go = () => {
    const u = new SpeechSynthesisUtterance(text);
    const v = pickVoice(); if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-GB';
    u.rate = st.rate; u.pitch = st.pitch; u.volume = 1;
    synth.speak(u);
  };
  if (urgent && (synth.speaking || synth.pending)) { synth.cancel(); setTimeout(go, 60); } else go();
}
window.viSay = say;

// ---------- words ----------
const ORD = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth'];
// "A548" reads as "A five four eight", the way people say it; "A55" stays "A fifty-five"
const roads = t => t.replace(/\b([ABM])(\d{3,4})\b/g, (_, l, n) => `${l} ${n.split('').join(' ')}`);
function spokenDist(m) {
  const yd = m * 1.09361, mi = m / 1609.34;
  if (yd < 60) return '';
  if (yd < 400) return `${Math.round(yd / 50) * 50} yards`;
  if (mi < 0.35) return 'a quarter of a mile';
  if (mi < 0.62) return 'half a mile';
  if (mi < 0.87) return 'three quarters of a mile';
  if (mi < 1.25) return 'one mile';
  if (mi < 10) return `${(Math.round(mi * 2) / 2).toString().replace('.5', ' and a half')} miles`;
  return `${Math.round(mi)} miles`;
}
const isStop = st => st.leg < (S.route?.legs?.length || 1) - 1;
function instr(st) {
  const m = st.maneuver, ref = (st.ref || '').split(';')[0];
  const road = st.name || (ref ? 'the ' + ref : '');
  if (m.type === 'arrive') return isStop(st) ? 'you will reach your stop' : 'you will arrive at your destination';
  if (/roundabout|rotary/.test(m.type)) return `at the roundabout, take the ${ORD[(m.exit || 1) - 1] || 'next'} exit${road ? ' onto ' + road : ''}`;
  let t = V.stepText(st).txt;
  if (!st.name && ref && !/ onto | to /.test(t)) t += ' onto ' + road;
  return t.charAt(0).toLowerCase() + t.slice(1);
}
const cap = t => roads(t.charAt(0).toUpperCase() + t.slice(1));

// ---------- when to speak ----------
// far = early heads-up, near = "turn now" (by travel mode and speed, in metres)
function zones() {
  const sp = S.speed || 0;
  if (S.profile === 'foot') return { far: 150, near: 25, chain: 40 };
  if (S.profile === 'bike') return { far: 300, near: 45, chain: 80 };
  return { far: sp > 22 ? 1700 : sp > 13 ? 850 : 420, near: Math.min(260, Math.max(70, sp * 7)), chain: Math.max(120, sp * 9) };
}
let key = '', said = 0, wasNav = false, lastCont = '';
const stepKey = st => st.maneuver.location.join(',') + st.maneuver.type;

function nextSteps() {
  const R = S.route; if (!R) return [];
  return [R.steps[Math.min(S.stepIdx + 1, R.steps.length - 1)], R.steps[S.stepIdx + 2]];
}
function phrase(st, then, withDist, d) {
  const dist = withDist ? spokenDist(d) : '';
  let t = (dist ? `In ${dist}, ` : '') + instr(st);
  if (then) t += `, then ${instr(then)}`;
  return cap(t) + '.';
}
function tick() {
  const nav = !!(S.navActive && S.route && S.pos);
  btn.hidden = !nav;
  if (!nav) { if (wasNav) synth?.cancel(); wasNav = false; key = ''; return; }
  const [st, after] = nextSteps(); if (!st) return;
  const d = S.nextDist ?? V.haversine(S.pos, st.maneuver.location), z = zones();   // along the road
  const k = stepKey(st);
  if (k !== key) {
    key = k; said = 0;
    // long stretch ahead: say how far to follow the road
    if (wasNav && d > z.far * 2 && S.profile === 'car' && lastCont !== k) { lastCont = k; say(`Continue for ${spokenDist(d)}.`); }
  }
  wasNav = true;
  const chained = after && st.maneuver.type !== 'arrive' && (st.distance ?? V.haversine(st.maneuver.location, after.maneuver.location)) < z.chain ? after : null;
  if (said < 2 && d <= z.near) { said = 2; say(st.maneuver.type === 'arrive' ?  (isStop(st) ? 'Your stop is ahead.' : 'Your destination is ahead.') : phrase(st, chained, false), true); }
  else if (said < 1 && d <= z.far && d > z.near * 1.6) { said = 1; say(phrase(st, chained, true, d)); }
}
setInterval(tick, 700);

// START button: speak straight away (browsers only allow speech after a tap)
document.getElementById('tripStart')?.addEventListener('click', () => {
  if (!cfg.on || !synth) return;
  setTimeout(() => {
    if (!S.navActive || !S.route) return;
    const [st, after] = nextSteps(); if (!st) return;
    const d = S.nextDist ?? 0, z = zones();
    key = stepKey(st); wasNav = true; said = d <= z.near ? 2 : 1;
    const first = S.route.steps[0], road = first?.name || (first?.ref || '').split(';')[0];
    let t = look().start(S.dest?.name || 'your destination') + ' ';
    if (d > z.far * 2 && road) t += `Follow ${road} for ${spokenDist(d)}, then ${instr(st)}.`;
    else t += phrase(st, null, true, d);
    synth.cancel(); say(roads(t));
  }, 0);
});
// arrival (app.js ends the route itself)
window.viArrived = name => { key = ''; wasNav = false; say(look().arrive(name || 'your destination'), true); };

// ---------- mute button while driving ----------
const ICON_ON = '<svg viewBox="0 0 24 24"><path d="M3 9h4l5-4v14l-5-4H3zm13.5 3a4.5 4.5 0 00-2.5-4v8a4.5 4.5 0 002.5-4zM14 3.2v2.1a7 7 0 010 13.4v2.1a9 9 0 000-17.6z" fill="currentColor"/></svg>';
const ICON_OFF = '<svg viewBox="0 0 24 24"><path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor"/><path d="M15.5 9.5l5 5m0-5l-5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const btn = document.createElement('button');
btn.id = 'voiceBtn'; btn.className = 'fab'; btn.hidden = true;
document.getElementById('fabs')?.prepend(btn);
function paintBtn() {
  btn.innerHTML = cfg.on ? ICON_ON : ICON_OFF; btn.classList.toggle('on', cfg.on);
  btn.title = cfg.on ? 'Voice on (tap to mute)' : 'Voice muted (tap to turn on)';
  btn.setAttribute('aria-label', btn.title);
}
function setOn(on) {
  cfg.on = !!on; save(); paintBtn();
  if (!cfg.on) synth?.cancel(); else if (S.navActive) { key = ''; said = 0; }
}
btn.onclick = () => { setOn(!cfg.on); V.toast(cfg.on ? 'Voice on' : 'Voice muted', 1500); if (cfg.on) say('Voice on.'); };
paintBtn();

// for Settings (places.js)
window.viVoice = {
  supported: !!synth,
  get on() { return cfg.on; }, setOn,
  get voice() { return cfg.voice; },
  setVoice(uri) { cfg.voice = uri || ''; save(); say(cap(roads(`in 300 yards, turn left onto the A548.`)), true); },
  list() { loadVoices(); return voices.map(v => ({ uri: v.voiceURI, name: v.name.replace(/^(Microsoft|Google) /, ''), lang: v.lang })); },
  test() { say(cap(roads('in 300 yards, turn left onto the A548.')), true); }
};
})();
