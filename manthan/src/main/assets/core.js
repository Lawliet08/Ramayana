/* Samudra Manthan: core canvas setup, helpers, save data and audio.
 * Scripts share one global scope: core.js -> lore.js -> art.js -> game.js */
'use strict';
const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
const H = 360;
let VW = 640, scale = 1, dpr = 1, offX = 0, offY = 0;

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const w = window.innerWidth, h = window.innerHeight;
  VW = Math.round(Math.min(Math.max(H * w / h, 560), 860));
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  cv.style.width = w + 'px'; cv.style.height = h + 'px';
  scale = Math.min(cv.width / VW, cv.height / H);
  offX = (cv.width - VW * scale) / 2; offY = (cv.height - H * scale) / 2;
  skyCache.key = '';
}
const skyCache = { key: '', canvas: null };
window.addEventListener('resize', resize);

/* ---------------- helpers ---------------- */
let time = 0;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
const win01 = (p, a, b, fade = 0.04) => ease((p - a) / fade) * (1 - ease((p - b) / fade)); // 0..1 inside [a,b]
function rng(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) >>> 0) / 4294967296; };
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255;
  const f = amt < 0 ? c => Math.round(c * (1 + amt)) : c => Math.round(c + (255 - c) * amt);
  return 'rgb(' + f(r) + ',' + f(g) + ',' + f(b) + ')';
}
function rgba(hex, a) { const n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')'; }
function rrect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
}
function circle(x, y, r, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2); ctx.fill(); }
function ellipse(x, y, rx, ry, c, rot = 0) { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, Math.PI * 2); ctx.fill(); }
function line(x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
function poly(pts, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); ctx.fill(); }
function glow(x, y, r, color, a = 0.6) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, a)); g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
}
function lgrad(x0, y0, x1, y1, stops) { const g = ctx.createLinearGradient(x0, y0, x1, y1); stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c)); return g; }
const FONT = 'Georgia, "Times New Roman", serif';
function text(s, x, y, size, color, align = 'center', bold = true, stroke = null) {
  ctx.font = (bold ? 'bold ' : '') + size + 'px ' + FONT;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  if (stroke) { ctx.lineWidth = Math.max(3, size / 6); ctx.strokeStyle = stroke; ctx.lineJoin = 'round'; ctx.strokeText(s, x, y); }
  ctx.fillStyle = color; ctx.fillText(s, x, y);
}
function wrap(s, maxW, size, bold = false) {
  ctx.font = (bold ? 'bold ' : '') + size + 'px ' + FONT;
  const words = s.split(' '), lines = []; let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}

/* ---------------- save data ---------------- */
const store = {
  get(k, d) { try { const v = localStorage.getItem('manthan_' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('manthan_' + k, JSON.stringify(v)); } catch (e) { } }
};
let unlocked = store.get('unlocked', 0);
let best = store.get('best', {});
let muted = store.get('muted', false);
let easy = store.get('easy', false);
let offsetMs = store.get('offset', 0);
let codexSeen = new Set(store.get('codex', []));
function discover(key) {
  if (codexSeen.has(key)) return false;
  codexSeen.add(key); store.set('codex', [...codexSeen]);
  return true;
}

/* ---------------- audio ---------------- */
let AC = null, master = null, musicBus = null;
function initAudio(allowResume = true) {
  if (AC) { if (allowResume && AC.state === 'suspended') AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain(); master.gain.value = muted ? 0 : 0.7; master.connect(AC.destination);
    musicBus = AC.createGain(); musicBus.gain.value = 0.9; musicBus.connect(master);
  } catch (e) { AC = null; }
}
function osc(at, freq, dur, type, vol, slideTo, bus) {
  if (!AC) return;
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, at);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, at + dur);
  g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g); g.connect(bus || master); o.start(at); o.stop(at + dur + 0.05);
}
let noiseBuf = null;
function noiseAt(at, dur, vol, freq, q = 1, bus) {
  if (!AC) return;
  if (!noiseBuf) { noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  s.connect(f); f.connect(g); g.connect(bus || master); s.start(at); s.stop(at + dur + 0.05);
}
function pluck(freq, at, vol = 0.16) {
  if (!AC) return;
  const o = AC.createOscillator(), f = AC.createBiquadFilter(), g = AC.createGain();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(freq * 1.012, at); o.frequency.exponentialRampToValueAtTime(freq, at + 0.08);
  f.type = 'lowpass'; f.frequency.setValueAtTime(freq * 8, at); f.frequency.exponentialRampToValueAtTime(freq * 1.5, at + 0.7); f.Q.value = 6;
  g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.9);
  o.connect(f); f.connect(g); g.connect(master); o.start(at); o.stop(at + 1);
  osc(at, freq * 2, 0.5, 'sine', vol * 0.25);
}
const tabla = {
  dha(at) { osc(at, 140, 0.45, 'sine', 0.32, 70, musicBus); noiseAt(at, 0.06, 0.12, 2800, 1, musicBus); osc(at, 330, 0.3, 'triangle', 0.05, 0, musicBus); },
  dhin(at) { osc(at, 120, 0.3, 'sine', 0.22, 75, musicBus); osc(at, 300, 0.35, 'triangle', 0.07, 0, musicBus); },
  tin(at) { osc(at, 300, 0.22, 'triangle', 0.08, 0, musicBus); noiseAt(at, 0.04, 0.06, 3500, 1, musicBus); },
  ta(at) { noiseAt(at, 0.05, 0.12, 3800, 2, musicBus); osc(at, 660, 0.08, 'sine', 0.05, 0, musicBus); },
  ge(at) { osc(at, 95, 0.35, 'sine', 0.2, 60, musicBus); }
};
const THEKA = ['dha', 'dhin', 'dhin', 'dha', 'dha', 'dhin', 'dhin', 'dha', 'dha', 'tin', 'tin', 'ta', 'ta', 'dhin', 'dhin', 'dha'];
let CUR_SA = 146.83;
const now0 = () => AC ? AC.currentTime : 0;
const SFX = {
  select() { if (!AC) return; const t = now0(); osc(t, 660, 0.08, 'sine', 0.12); osc(t + 0.05, 990, 0.1, 'sine', 0.1); },
  page() { if (!AC) return; const t = now0(); noiseAt(t, 0.12, 0.05, 1800, 0.7); },
  miss() { if (!AC) return; osc(now0(), 110, 0.2, 'square', 0.05, 70); },
  poison() { if (!AC) return; const t = now0(); osc(t, 180, 0.45, 'sawtooth', 0.12, 90); osc(t, 190, 0.45, 'sawtooth', 0.1, 95); noiseAt(t, 0.3, 0.15, 500); },
  treasure() { if (!AC) return; const t = now0(); [0, 4, 7, 12, 16].forEach((s, i) => pluck(CUR_SA * 2 * Math.pow(2, s / 12), t + i * 0.09, 0.12)); osc(t, CUR_SA * 4, 1.5, 'sine', 0.05); },
  conch() { if (!AC) return; const t = now0(); osc(t, 233, 1.8, 'sawtooth', 0.06, 247); osc(t, 466, 1.8, 'triangle', 0.05, 494); osc(t, 699, 1.4, 'sine', 0.02); },
  bell() { if (!AC) return; const t = now0(); [1, 2.76, 5.4].forEach((m, i) => osc(t, 520 * m, 2 - i * 0.5, 'sine', 0.07 / (i + 1))); },
  surge() { if (!AC) return; const t = now0(); osc(t, 220, 0.8, 'sawtooth', 0.05, 880); noiseAt(t, 0.6, 0.08, 2000, 0.5); },
  chakra() { if (!AC) return; const t = now0(); noiseAt(t, 0.7, 0.25, 1500, 2); osc(t, 300, 0.7, 'sawtooth', 0.06, 1200); },
  gong() { if (!AC) return; const t = now0(); osc(t, 98, 3, 'sine', 0.25, 92); osc(t, 196.5, 2.5, 'sine', 0.1); osc(t, 311, 2, 'triangle', 0.04); },
  win() { if (!AC) return; const t = now0(); [0, 2, 4, 7, 9, 12].forEach((s, i) => pluck(293.66 * Math.pow(2, s / 12), t + i * 0.12, 0.14)); },
  fail() { if (!AC) return; const t = now0(); [7, 5, 3, 0].forEach((s, i) => pluck(196 * Math.pow(2, s / 12), t + i * 0.18, 0.12)); }
};
function setMuted(m) { muted = m; store.set('muted', m); if (master) master.gain.value = m ? 0 : 0.7; }
