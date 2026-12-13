/* Samudra Manthan: The Churning of the Ocean
 * A two-lane rhythm game. Asuras pull Vasuki's head (left), devas pull the tail (right).
 * Pure HTML5 canvas + WebAudio: all art and music are generated in code. */
'use strict';
(() => {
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
}
window.addEventListener('resize', resize);
resize();

/* ---------------- helpers ---------------- */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
function rng(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) >>> 0) / 4294967296; };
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
function text(s, x, y, size, color, align = 'center', bold = true, stroke = null) {
  ctx.font = (bold ? 'bold ' : '') + size + 'px Georgia, "Times New Roman", serif';
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  if (stroke) { ctx.lineWidth = Math.max(3, size / 6); ctx.strokeStyle = stroke; ctx.lineJoin = 'round'; ctx.strokeText(s, x, y); }
  ctx.fillStyle = color; ctx.fillText(s, x, y);
}
function wrap(s, maxW, size) {
  ctx.font = size + 'px Georgia, serif';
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
let best = store.get('best', {});       // { "0n": {score, stars} }
let muted = store.get('muted', false);
let easy = store.get('easy', false);
let offsetMs = store.get('offset', 0);

/* ---------------- audio ---------------- */
let AC = null, master = null, musicBus = null;
function initAudio() {
  if (AC) { if (AC.state === 'suspended' && state !== 'pause') AC.resume(); return; }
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
// sitar-like pluck for the melody the player creates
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
const SFX = {
  select() { if (!AC) return; const t = AC.currentTime; osc(t, 660, 0.08, 'sine', 0.12); osc(t + 0.05, 990, 0.1, 'sine', 0.1); },
  miss() { if (!AC) return; const t = AC.currentTime; osc(t, 110, 0.2, 'square', 0.05, 70); },
  poison() { if (!AC) return; const t = AC.currentTime; osc(t, 180, 0.45, 'sawtooth', 0.12, 90); osc(t, 190, 0.45, 'sawtooth', 0.1, 95); noiseAt(t, 0.3, 0.15, 500); },
  treasure() { if (!AC) return; const t = AC.currentTime; [0, 4, 7, 12, 16].forEach((s, i) => pluck(CUR_SA * 2 * Math.pow(2, s / 12), t + i * 0.09, 0.12)); osc(t, CUR_SA * 4, 1.5, 'sine', 0.05); },
  conch() { if (!AC) return; const t = AC.currentTime; osc(t, 233, 1.6, 'sawtooth', 0.06, 247); osc(t, 466, 1.6, 'triangle', 0.05, 494); },
  win() { if (!AC) return; const t = AC.currentTime; [0, 2, 4, 7, 9, 12].forEach((s, i) => pluck(293.66 * Math.pow(2, s / 12), t + i * 0.12, 0.14)); },
  fail() { if (!AC) return; const t = AC.currentTime; [7, 5, 3, 0].forEach((s, i) => pluck(196 * Math.pow(2, s / 12), t + i * 0.18, 0.12)); }
};
let CUR_SA = 146.83;
function setMuted(m) { muted = m; store.set('muted', m); if (master) master.gain.value = m ? 0 : 0.7; }

/* ---------------- stages ---------------- */
// scale degrees as semitones from Sa
const RAGAS = {
  bhupali: [0, 2, 4, 7, 9, 12, 14, 16],
  yaman: [0, 2, 4, 6, 7, 9, 11, 12],
  bhairav: [0, 1, 4, 5, 7, 8, 11, 12],
  malkauns: [0, 3, 5, 8, 10, 12, 15, 17]
};
const TREASURES = {
  kamadhenu: { name: 'Kamadhenu', desc: 'the wish-fulfilling cow', draw: 'cow' },
  horse: { name: 'Uchchaihshravas', desc: 'the seven-headed flying horse', draw: 'horse' },
  airavata: { name: 'Airavata', desc: 'the white elephant, mount of Indra', draw: 'elephant' },
  kaustubha: { name: 'Kaustubha', desc: 'the jewel that adorns Vishnu\'s chest', draw: 'gem' },
  parijata: { name: 'Parijata', desc: 'the heavenly tree whose flowers never fade', draw: 'tree' },
  apsaras: { name: 'The Apsaras', desc: 'celestial dancers of the heavens', draw: 'dancer' },
  chandra: { name: 'Chandra', desc: 'the moon, who came to rest on Shiva\'s brow', draw: 'moon' },
  lakshmi: { name: 'Lakshmi', desc: 'goddess of fortune, seated on a lotus', draw: 'lakshmi' },
  amrita: { name: 'Dhanvantari and the Amrita', desc: 'the physician of the gods, bearing the nectar of immortality', draw: 'amrita' }
};
const STAGES = [
  {
    name: 'The Churning Begins', bpm: 88, beats: 104, seed: 11, raga: 'bhupali', sa: 146.83, sky: ['#f6a56b', '#fde3c0'],
    patterns: { alt4: 5, alt3: 3, eighths: 1 },
    treasures: [[0.22, 'kamadhenu'], [0.52, 'horse'], [0.82, 'airavata']], kurma: 'none',
    story: [
      'Long ago, a curse from the sage Durvasa drained the devas of their strength, and the asuras grew bold.',
      'Vishnu gave counsel: churn the Ocean of Milk and the nectar of immortality, amrita, would rise. But the devas could not churn alone, so they made a truce with the asuras.',
      'Mount Mandara became the churning rod and Vasuki, king of serpents, the rope. When a note reaches its ring, tap LEFT to pull with the asuras and RIGHT to pull with the devas.'
    ]
  },
  {
    name: 'The Sinking Mountain', bpm: 98, beats: 120, seed: 22, raga: 'yaman', sa: 155.56, sky: ['#5fb3d9', '#e4f6ff'],
    patterns: { alt4: 4, alt3: 2, eighths: 2, hold: 3, double: 2 },
    treasures: [[0.38, 'kaustubha'], [0.62, 'parijata'], [0.86, 'apsaras']], kurma: 'rise',
    story: [
      'The churning grew mighty. But the mountain had nothing to stand on, and Mandara began to sink into the ocean floor.',
      'Vishnu took the form of Kurma, a giant tortoise, dove beneath the waves and lifted the mountain on his shell.',
      'New notes: HOLD a long note until its trail ends. When both rings light up together, tap BOTH sides at once.'
    ]
  },
  {
    name: 'Halahala', bpm: 106, beats: 136, seed: 33, raga: 'bhairav', sa: 138.59, sky: ['#3b2a5a', '#b57fa8'],
    patterns: { alt4: 4, alt3: 2, eighths: 2, hold: 2, double: 2, poison: 3 },
    treasures: [[0.76, 'chandra'], [0.9, 'lakshmi']], kurma: 'present', halahala: true,
    story: [
      'From the depths rose Halahala, a poison so deadly that its fumes began to choke the three worlds.',
      'Devas and asuras alike begged Shiva for help. He gathered the poison and drank it. Parvati held his throat so it went no further, and it turned blue. Shiva became Neelakantha, the blue-throated one.',
      'Do NOT tap the purple poison notes. Let them pass by, or the mountain will shake.'
    ]
  },
  {
    name: 'Amrita', bpm: 116, beats: 152, seed: 44, raga: 'malkauns', sa: 146.83, sky: ['#1a1446', '#d68a3a'],
    patterns: { alt4: 3, alt3: 1, eighths: 3, hold: 2, double: 3, poison: 2, gallop: 2 },
    treasures: [[0.9, 'amrita']], kurma: 'present',
    story: [
      'One wonder after another rose from the ocean, and the churning reached its peak.',
      'The ocean glowed gold. Something sacred was rising from the deep.',
      'This is the final churning. Keep the rhythm steady and bring forth the nectar of immortality!'
    ]
  }
];
const ENDING = [
  'At last Dhanvantari rose from the ocean, carrying the pot of amrita. The asuras snatched it at once and began to fight over it.',
  'Then Vishnu appeared as Mohini, an enchantress so lovely that the asuras forgot their quarrel and let her share out the nectar.',
  'Mohini poured the amrita for the devas, and their strength returned. Balance came back to the three worlds.',
  'And so the great churning is remembered: rivals pulling together, patience through poison, and wonders rising from the deep.'
];

/* ---------------- chart generation ---------------- */
// pattern events: [beatOffset, laneSpec, kind, holdBeats]   laneSpec: 'a' | 'b' | 'both'
const PATTERNS = {
  alt4: { len: 4, ev: [[0, 'a'], [1, 'b'], [2, 'a'], [3, 'b']] },
  alt3: { len: 4, ev: [[0, 'a'], [1, 'b'], [2, 'a']] },
  eighths: { len: 4, ev: [[0, 'a'], [0.5, 'b'], [1, 'a'], [1.5, 'b'], [2, 'a'], [3, 'b']] },
  hold: { len: 4, ev: [[0, 'a', 'hold', 2], [1, 'b'], [2, 'b'], [3, 'a']] },
  double: { len: 4, ev: [[0, 'a'], [1, 'b'], [2, 'both'], [3, 'a']] },
  poison: { len: 4, ev: [[0, 'a'], [1, 'b'], [2, 'a', 'poison'], [3, 'b']] },
  gallop: { len: 4, ev: [[0, 'a'], [0.5, 'a'], [1, 'b'], [2, 'b'], [2.5, 'b'], [3, 'a']] }
};
const INTRO_BEATS = 8;
function makeChart(si) {
  const st = STAGES[si], spb = 60 / st.bpm, R = rng(st.seed);
  const motif = []; for (let i = 0; i < 16; i++) motif.push(Math.floor(R() * 6));
  const notes = [];
  const end = st.beats - 4;
  let b = INTRO_BEATS;
  while (b + 4 <= end) {
    const prog = (b - INTRO_BEATS) / (end - INTRO_BEATS);
    const w = Object.assign({}, st.patterns);
    if (st.halahala) w.poison = (prog > 0.25 && prog < 0.6) ? 8 : 1.5;
    if (prog < 0.12) { delete w.hold; delete w.poison; delete w.gallop; delete w.double; }
    let total = 0; for (const k in w) total += w[k];
    let r = R() * total, name = 'alt4';
    for (const k in w) { r -= w[k]; if (r <= 0) { name = k; break; } }
    const pat = PATTERNS[name];
    const a = R() < 0.5 ? 0 : 1;
    for (const e of pat.ev) {
      if (easy && e[0] % 1 !== 0) continue;
      const beat = b + e[0];
      const lanes = e[1] === 'both' ? (easy ? [a] : [0, 1]) : [e[1] === 'a' ? a : 1 - a];
      for (const lane of lanes) {
        const deg = motif[(Math.floor(beat * 2) + lane * 5) % motif.length];
        const n = { t: beat * spb, beat, lane, kind: e[2] || 'tap', p: deg, done: false };
        if (n.kind === 'hold') n.end = (beat + e[3]) * spb;
        notes.push(n);
      }
    }
    b += pat.len;
  }
  notes.sort((x, y) => x.t - y.t);
  return { notes, spb, motif, lastT: st.beats * spb };
}

/* ---------------- game state ---------------- */
let state = 'title';   // title, select, story, play, pause, results, over
let stateT = 0, time = 0;
let stageIdx = 0;
let storyPage = 0, storyLines = [], storyNext = null;
let uiButtons = [];
let G = null;          // current run
let parts = [], pops = [];

function setState(s) { state = s; stateT = 0; uiButtons = []; }

// clock: uses the audio clock so notes stay locked to the music; falls back to performance.now
let perfStart = 0, perfPausedAt = 0;
function nowAbs() { return AC ? AC.currentTime : performance.now() / 1000; }
function songTime() {
  if (!G) return 0;
  const lat = AC ? (AC.outputLatency || AC.baseLatency || 0) : 0;
  return nowAbs() - G.start - lat;
}
const judgeTime = () => songTime() - offsetMs / 1000;

function startStage(si) {
  initAudio();
  if (AC && AC.state === 'suspended') AC.resume();
  stageIdx = si;
  const st = STAGES[si];
  CUR_SA = st.sa;
  const chart = makeChart(si);
  G = {
    si, st, chart, notes: chart.notes, start: nowAbs() + 0.6, schedBeat: 0,
    score: 0, combo: 0, maxCombo: 0, stab: 100, counts: { perfect: 0, great: 0, good: 0, miss: 0, poison: 0, hold: 0, dodge: 0 },
    hold: [null, null], laneDown: [0, 0], pull: [0, 0], ropePhase: 0, spin: 0, spinV: 0,
    treasures: [], shownT: new Set(), banner: null, sink: 0, kurma: st.kurma === 'present' ? 1 : 0,
    cloud: 0, shiva: 0, shivaDrink: 0, ended: false, approach: easy ? 1.7 : 1.4, flash: 0, shake: 0, failT: 0
  };
  parts = []; pops = [];
  setState('play');
}

/* ---------------- input ---------------- */
const keyLane = { KeyF: 0, KeyD: 0, KeyS: 0, KeyA: 0, ArrowLeft: 0, KeyJ: 1, KeyK: 1, KeyL: 1, Semicolon: 1, ArrowRight: 1 };
const keysDown = new Set();
const pointerLane = new Map();
let tapQueue = [];

function pauseBtn() { return { x: VW - 28, y: 26, r: 20 }; }
function toLogical(e) { return { x: (e.clientX * dpr - offX) / scale, y: (e.clientY * dpr - offY) / scale }; }

window.addEventListener('keydown', e => {
  initAudio();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'Escape' || e.code === 'KeyP') { onBack(); return; }
  if (state === 'play' && e.code in keyLane) {
    keysDown.add(e.code);
    press(keyLane[e.code]);
    return;
  }
  if (e.code === 'Enter' || e.code === 'Space') tapQueue.push({ key: true });
});
window.addEventListener('keyup', e => {
  if (!keysDown.has(e.code)) return;
  keysDown.delete(e.code);
  if (state === 'play') maybeRelease(keyLane[e.code]);
});
cv.addEventListener('pointerdown', e => {
  e.preventDefault(); initAudio();
  const p = toLogical(e);
  try { cv.setPointerCapture(e.pointerId); } catch (err) { }
  if (state === 'play') {
    const pb = pauseBtn();
    if (Math.hypot(p.x - pb.x, p.y - pb.y) < pb.r * 1.5) { pause(); return; }
    const lane = p.x < VW / 2 ? 0 : 1;
    pointerLane.set(e.pointerId, lane);
    press(lane);
    return;
  }
  tapQueue.push(p);
});
const endPointer = e => {
  if (!pointerLane.has(e.pointerId)) return;
  const lane = pointerLane.get(e.pointerId);
  pointerLane.delete(e.pointerId);
  if (state === 'play') maybeRelease(lane);
};
cv.addEventListener('pointerup', endPointer);
cv.addEventListener('pointercancel', endPointer);
cv.addEventListener('contextmenu', e => e.preventDefault());

function laneHeld(lane) {
  for (const k of keysDown) if (keyLane[k] === lane) return true;
  for (const l of pointerLane.values()) if (l === lane) return true;
  return false;
}
function maybeRelease(lane) { if (!laneHeld(lane)) release(lane); }

/* ---------------- judging ---------------- */
const WIN = { perfect: 0.055, great: 0.1, good: 0.15 };
function addPop(lane, s, color, big = false) { pops.push({ x: lane === 0 ? ringX(0) : ringX(1), y: ropeY() - 46, s, color, life: 0.8, big }); }
function burst(x, y, n, colors, spd = 150, life = 0.6, size = 3, grav = 120) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = Math.random() * spd;
    parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: life * rand(0.5, 1), max: life, color: colors[i % colors.length], size: size * rand(0.6, 1.3), grav });
  }
}
function scoreHit(base) { const mult = 1 + Math.min(G.combo, 50) / 50; G.score += Math.round(base * mult); }
function changeStab(d) {
  if (d < 0 && easy) d *= 0.5;
  G.stab = clamp(G.stab + d, 0, 100);
  if (G.stab <= 0 && !G.failT) { G.failT = 2.2; SFX.fail(); G.shake = 14; }
}
function press(lane) {
  if (!G || G.ended || G.failT) return;
  const jt = judgeTime();
  G.pull[lane] = 1; G.laneDown[lane] = 1;
  let bestN = null, bestD = 1;
  for (const n of G.notes) {
    if (n.done || n.lane !== lane) continue;
    const d = Math.abs(n.t - jt);
    if (d < bestD) { bestD = d; bestN = n; }
    if (n.t - jt > 0.3) break;
  }
  if (!bestN || bestD > WIN.good + (bestN.kind === 'poison' ? -0.04 : 0)) return;
  const n = bestN; n.done = true;
  const rx = ringX(lane), ry = ropeY();
  if (n.kind === 'poison') {
    G.combo = 0; G.counts.poison++; changeStab(-14); SFX.poison(); G.flash = 0.3; G.shake = 8;
    addPop(lane, 'Poison!', '#d27bff', true);
    burst(rx, ry, 18, ['#7b2fa0', '#b25be0', '#3a1050'], 160, 0.8, 4, -40);
    return;
  }
  let j, base, col;
  if (bestD <= WIN.perfect) { j = 'Perfect'; base = 300; col = '#ffe27a'; G.counts.perfect++; changeStab(1.5); }
  else if (bestD <= WIN.great) { j = 'Great'; base = 200; col = '#9ff0ff'; G.counts.great++; changeStab(1); }
  else { j = 'Good'; base = 100; col = '#c8f7b0'; G.counts.good++; changeStab(0.3); }
  G.combo++; G.maxCombo = Math.max(G.maxCombo, G.combo);
  scoreHit(base);
  const st = G.st, deg = RAGAS[st.raga][n.p] + (lane === 1 ? 12 : 0);
  if (AC) pluck(st.sa * 2 * Math.pow(2, deg / 12), AC.currentTime, j === 'Good' ? 0.1 : 0.16);
  addPop(lane, j, col);
  burst(rx, ry, j === 'Perfect' ? 14 : 8, lane === 0 ? ['#ffd27a', '#ff9a5a', '#fff'] : ['#fff3b0', '#ffd700', '#fff'], 150, 0.5, 3, 60);
  G.spinV += (lane === 0 ? -1 : 1) * 2.2;
  if (n.kind === 'hold') { n.holding = true; G.hold[lane] = n; }
}
function release(lane) {
  if (!G) return;
  G.laneDown[lane] = 0;
  const n = G.hold[lane];
  if (!n) return;
  G.hold[lane] = null; n.holding = false;
  if (judgeTime() >= n.end - 0.15) completeHold(n);
  else { n.broken = true; G.combo = 0; changeStab(-5); addPop(lane, 'Slipped', '#ff9a8a'); SFX.miss(); }
}
function completeHold(n) {
  n.holding = false; n.complete = true; G.hold[n.lane] = null;
  G.counts.hold++; G.combo++; G.maxCombo = Math.max(G.maxCombo, G.combo);
  scoreHit(150); changeStab(1);
  addPop(n.lane, 'Held!', '#ffe27a');
  burst(ringX(n.lane), ropeY(), 16, ['#ffe27a', '#fff'], 180, 0.6, 3, 40);
  if (AC) pluck(G.st.sa * 4, AC.currentTime, 0.12);
}

/* ---------------- update ---------------- */
function scheduleMusic() {
  if (!AC || !G) return;
  const spb = G.chart.spb, st = G.st, R = RAGAS[st.raga];
  const horizon = AC.currentTime + 0.25;
  while (G.schedBeat < st.beats + 2 && G.start + G.schedBeat * spb < horizon) {
    const b = G.schedBeat, at = G.start + b * spb;
    if (at >= AC.currentTime - 0.02 && !muted) {
      if (b >= st.beats) { if (b === st.beats) { tabla.dha(at); tabla.ge(at); } }
      else if (b < 4) { tabla.ta(at); }
      else {
        const bol = THEKA[b % 16];
        tabla[bol](at);
        if (b % 16 === 0) tabla.ge(at);
        if (st.bpm > 95 && b % 2 === 1) tabla.ta(at + spb / 2);
        if (si3(st) && b % 4 === 2) tabla.tin(at + spb * 0.75);
        // tanpura cycle: Pa Sa' Sa' Sa
        const tp = [7, 12, 12, 0][b % 4];
        osc(at, st.sa / 2 * Math.pow(2, tp / 12), spb * 3.5, 'triangle', 0.045, 0, musicBus);
        osc(at, st.sa * Math.pow(2, tp / 12), spb * 2.5, 'sine', 0.02, 0, musicBus);
        // soft bass on the first beat of each bar
        if (b % 4 === 0) osc(at, st.sa / 2 * Math.pow(2, R[(Math.floor(b / 8)) % 3 === 2 ? 3 : 0] / 12), spb * 3, 'sine', 0.08, 0, musicBus);
      }
    }
    G.schedBeat++;
  }
}
const si3 = st => st.bpm >= 106;

function ringX(lane) { return lane === 0 ? 132 : VW - 132; }
function ropeY() { return Math.round(H * 0.5); }
function seaY() { return Math.round(H * 0.67); }
function spawnX(lane) { return lane === 0 ? VW / 2 - 54 : VW / 2 + 54; }
function noteX(lane, dt) {
  const f = clamp(dt / G.approach, 0, 1.15);
  return lerp(ringX(lane), spawnX(lane), f);
}

function update(dt) {
  for (const q of parts) { q.vy += q.grav * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; }
  parts = parts.filter(q => q.life > 0);
  if (parts.length > 600) parts.splice(0, parts.length - 600);
  for (const p of pops) { p.life -= dt; p.y -= 26 * dt; }
  pops = pops.filter(p => p.life > 0);
  if (state !== 'play' || !G) return;
  scheduleMusic();
  const jt = judgeTime(), t = songTime(), st = G.st;
  const prog = clamp((t - INTRO_BEATS * G.chart.spb) / ((st.beats - INTRO_BEATS) * G.chart.spb), 0, 1);
  G.prog = prog;
  // misses
  for (const n of G.notes) {
    if (n.t - jt > 0.2) break;
    if (n.done) continue;
    if (jt - n.t > WIN.good) {
      n.done = true;
      if (n.kind === 'poison') { G.counts.dodge++; G.score += 50; addPop(n.lane, 'Avoided', '#c9a7ff'); }
      else { n.missed = true; G.counts.miss++; G.combo = 0; changeStab(-8); addPop(n.lane, 'Miss', '#ff7a7a'); SFX.miss(); G.shake = 3; }
    }
  }
  for (const lane of [0, 1]) {
    const n = G.hold[lane];
    if (n) {
      if (jt >= n.end) completeHold(n);
      else { G.pull[lane] = Math.max(G.pull[lane], 0.6); G.ropePhase += (lane === 0 ? -1 : 1) * 60 * dt; if (Math.random() < 0.5) burst(ringX(lane), ropeY(), 1, ['#fff3b0'], 60, 0.4, 2, 0); }
    }
    G.pull[lane] = Math.max(0, G.pull[lane] - dt * 4);
  }
  // spinning mountain & rope
  G.spinV *= Math.pow(0.08, dt);
  G.spin += G.spinV * dt;
  G.ropePhase += G.spinV * 18 * dt;
  // story events
  if (st.kurma === 'rise') {
    G.sink = prog < 0.15 ? ease(prog / 0.12) * 26 : 26 * (1 - ease((prog - 0.15) / 0.06));
    G.kurma = ease((prog - 0.13) / 0.08);
    if (prog > 0.03 && !G.shownT.has('sink')) { G.shownT.add('sink'); G.banner = { title: 'Mandara is sinking!', sub: 'The mountain has nothing to rest on...', t: 3.2 }; }
    if (prog > 0.14 && !G.shownT.has('kurma')) { G.shownT.add('kurma'); G.banner = { title: 'Kurma, the great tortoise', sub: 'Vishnu lifts the mountain upon his shell', t: 3.5 }; SFX.conch(); burst(VW / 2, seaY(), 40, ['#fff', '#bfe6ff', '#9fd18a'], 220, 1, 4, 80); }
  }
  if (st.halahala) {
    G.cloud = prog < 0.22 ? 0 : prog < 0.42 ? ease((prog - 0.22) / 0.2) : prog < 0.56 ? 1 : 1 - ease((prog - 0.56) / 0.1);
    G.shiva = prog < 0.44 ? 0 : prog < 0.74 ? ease((prog - 0.44) / 0.06) : 1 - ease((prog - 0.74) / 0.06);
    G.shivaDrink = ease((prog - 0.56) / 0.1);
    if (prog > 0.23 && !G.shownT.has('poison')) { G.shownT.add('poison'); G.banner = { title: 'Halahala rises!', sub: 'Do not touch the purple poison notes', t: 3.5 }; SFX.poison(); }
    if (prog > 0.45 && !G.shownT.has('shiva')) { G.shownT.add('shiva'); G.banner = { title: 'Shiva comes to save the worlds', sub: 'He gathers the poison in his palm...', t: 3.2 }; SFX.conch(); }
    if (prog > 0.66 && !G.shownT.has('neel')) { G.shownT.add('neel'); G.banner = { title: 'Neelakantha!', sub: 'The poison stays in his throat, which turns blue', t: 3.2 }; }
    if (G.cloud > 0.2 && Math.random() < dt * 20 * G.cloud) parts.push({ x: VW / 2 + rand(-120, 120), y: seaY() + rand(-5, 10), vx: rand(-10, 10), vy: rand(-60, -20), life: 2, max: 2, color: Math.random() < 0.5 ? '#5a2a7a' : '#7b3fa0', size: rand(4, 8), grav: -10 });
  }
  for (const [at, key] of st.treasures) {
    if (prog >= at && !G.shownT.has(key)) {
      G.shownT.add(key);
      const tr = TREASURES[key];
      G.treasures.push({ key, tr, age: 0, side: G.treasures.length % 2 ? 1 : -1 });
      G.banner = { title: tr.name, sub: tr.desc, t: 4, treasure: true };
      SFX.treasure(); G.score += 500;
    }
  }
  for (const tr of G.treasures) tr.age += dt;
  G.treasures = G.treasures.filter(tr => tr.age < 7);
  if (G.banner) { G.banner.t -= dt; if (G.banner.t <= 0) G.banner = null; }
  if (G.flash > 0) G.flash -= dt;
  G.shake = Math.max(0, G.shake - dt * 25);
  // fail / finish
  if (G.failT) { G.failT -= dt; G.sink = Math.min(80, G.sink + dt * 50); if (G.failT <= 0) { if (AC) AC.suspend(); setState('over'); } return; }
  if (!G.ended && t > G.chart.lastT + 0.8) {
    G.ended = true;
    const c = G.counts, judged = c.perfect + c.great + c.good + c.miss + c.poison;
    G.acc = judged ? (c.perfect + c.great * 0.7 + c.good * 0.4) / judged : 1;
    G.stars = G.acc >= 0.93 ? 3 : G.acc >= 0.8 ? 2 : 1;
    const key = stageIdx + (easy ? 'e' : 'n');
    const prev = best[key];
    G.newBest = !prev || G.score > prev.score;
    if (G.newBest) best[key] = { score: G.score, stars: Math.max(G.stars, prev ? prev.stars : 0) };
    else if (G.stars > prev.stars) best[key].stars = G.stars;
    store.set('best', best);
    if (stageIdx + 1 > unlocked && stageIdx + 1 < STAGES.length) { unlocked = stageIdx + 1; store.set('unlocked', unlocked); }
    if (stageIdx === STAGES.length - 1) store.set('finished', true);
    SFX.win();
    setState('results');
  }
}

/* ---------------- drawing: scene ---------------- */
function drawSky(colors, darken = 0) {
  const g = ctx.createLinearGradient(0, 0, 0, seaY());
  g.addColorStop(0, colors[0]); g.addColorStop(1, colors[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, VW, H);
  const night = colors[0] === '#1a1446' || colors[0] === '#3b2a5a' || colors[0] === '#0d1b3a';
  if (night) for (let i = 0; i < 50; i++) { const s = hash(i, 9); circle(hash(i, 1) * VW, hash(i, 2) * seaY() * 0.7, s * 1.3, 'rgba(255,255,255,' + (0.3 + 0.5 * Math.abs(Math.sin(time * (0.5 + s) + i))) + ')'); }
  // soft clouds
  for (let i = 0; i < 6; i++) {
    const x = ((hash(i, 3) * VW * 1.4 + time * (6 + i * 2)) % (VW + 200)) - 100, y = 30 + hash(i, 4) * 90;
    ctx.fillStyle = night ? 'rgba(200,180,255,0.08)' : 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.ellipse(x, y, 50, 12, 0, 0, Math.PI * 2); ctx.ellipse(x + 26, y - 8, 28, 12, 0, 0, Math.PI * 2); ctx.fill();
  }
  if (darken > 0) { ctx.fillStyle = 'rgba(40,0,60,' + darken * 0.45 + ')'; ctx.fillRect(0, 0, VW, H); }
}
function drawOcean(spin, glow = 0) {
  const sy = seaY();
  const g = ctx.createLinearGradient(0, sy, 0, H);
  g.addColorStop(0, '#f4f8ff'); g.addColorStop(1, '#bcd6ee');
  ctx.fillStyle = g; ctx.fillRect(0, sy, VW, H - sy);
  if (glow > 0) { const gg = ctx.createRadialGradient(VW / 2, sy + 20, 5, VW / 2, sy + 20, 260); gg.addColorStop(0, 'rgba(255,210,90,' + 0.6 * glow + ')'); gg.addColorStop(1, 'rgba(255,210,90,0)'); ctx.fillStyle = gg; ctx.fillRect(0, sy, VW, H - sy); }
  // swirling rings around the mountain
  const cx = VW / 2;
  ctx.lineWidth = 2;
  for (let k = 0; k < 6; k++) {
    const rx = 90 + k * 55, ry = 10 + k * 7;
    ctx.strokeStyle = 'rgba(140,180,215,' + (0.5 - k * 0.07) + ')';
    for (let s = 0; s < 3; s++) {
      const a0 = spin * (1.2 - k * 0.12) + s * 2.1 + k;
      ctx.beginPath(); ctx.ellipse(cx, sy + 14 + k * 6, rx, ry, 0, a0, a0 + 1.1); ctx.stroke();
    }
  }
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 30; i++) {
    const a = hash(i, 5) * 6.28 + spin * (0.6 + hash(i, 6));
    const r = 60 + hash(i, 7) * 300;
    ctx.fillRect(cx + Math.cos(a) * r - 3, sy + 14 + Math.sin(a) * r * 0.12 + r * 0.06, 6, 2);
  }
}
function drawMountain(spin, sink) {
  const cx = VW / 2, sy = seaY() + 14 + sink, py = H * 0.1 + sink;
  const hw = y => 12 + (y - py) / (sy - py) * 68;
  // body
  const g = ctx.createLinearGradient(cx - 80, 0, cx + 80, 0);
  g.addColorStop(0, '#5a4636'); g.addColorStop(0.45, '#8c705a'); g.addColorStop(1, '#4a3a2c');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(cx - hw(sy), sy); ctx.lineTo(cx - 12, py); ctx.quadraticCurveTo(cx, py - 10, cx + 12, py); ctx.lineTo(cx + hw(sy), sy); ctx.closePath(); ctx.fill();
  // ridges rotate with the churn
  for (let i = 0; i < 9; i++) {
    const ph = i / 9 * Math.PI * 2 + spin;
    const c = Math.cos(ph); if (c < 0.05) continue;
    ctx.strokeStyle = 'rgba(40,28,20,' + 0.45 * c + ')'; ctx.lineWidth = 1.5 + c * 1.5;
    ctx.beginPath();
    for (let k = 0; k <= 10; k++) {
      const y = lerp(py + 6, sy, k / 10), x = cx + Math.sin(ph) * hw(y) * 0.95;
      if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // trees on the slopes, rotating too
  for (let i = 0; i < 16; i++) {
    const ph = hash(i, 1) * 6.28 + spin, c = Math.cos(ph);
    if (c < 0.1) continue;
    const y = lerp(py + 20, sy - 10, hash(i, 2)), x = cx + Math.sin(ph) * hw(y) * 0.85;
    circle(x, y, 3 + c * 3, c > 0.6 ? '#4f8a3e' : '#3a6a2e');
  }
  // snow-white peak with a glow
  poly([cx - 12, py, cx, py - 10, cx + 12, py, cx + 6, py + 10, cx - 6, py + 8], '#f2ece0');
  return { py, sy, hw };
}
function snakeBody(x1, x2, y, phase, thick = 12) {
  // scaled serpent body between x1 and x2 at height y, with a gentle wave
  ctx.strokeStyle = '#2c7a5c'; ctx.lineWidth = thick; ctx.lineCap = 'round';
  ctx.beginPath();
  const n = Math.max(2, Math.floor(Math.abs(x2 - x1) / 8));
  for (let i = 0; i <= n; i++) { const x = lerp(x1, x2, i / n); const yy = y + Math.sin(x * 0.05 + time * 2) * 1.5; if (i === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy); }
  ctx.stroke();
  ctx.strokeStyle = '#9fd6a0'; ctx.lineWidth = thick * 0.3;
  ctx.beginPath(); ctx.moveTo(x1, y + thick * 0.22); ctx.lineTo(x2, y + thick * 0.22); ctx.stroke();
  // moving scale marks show the rope being pulled
  ctx.fillStyle = '#1d5a42';
  const step = 14, off = ((phase % step) + step) % step;
  const lo = Math.min(x1, x2), hi = Math.max(x1, x2);
  for (let x = lo + off; x < hi; x += step) { ctx.beginPath(); ctx.moveTo(x, y - thick * 0.45); ctx.lineTo(x + 5, y - thick * 0.1); ctx.lineTo(x - 5, y - thick * 0.1); ctx.fill(); }
}
function drawSnakeHead(x, y) {
  ctx.save(); ctx.translate(x, y);
  ellipse(0, -10, 18, 20, '#2c7a5c');
  ellipse(0, -8, 11, 14, '#9fd6a0');
  for (let k = 0; k < 3; k++) ellipse(0, -16 + k * 7, 5, 2, '#2c7a5c');
  ellipse(8, -24, 9, 7, '#2c7a5c', 0.3);
  circle(10, -27, 2.4, '#ffe14a'); circle(10.5, -27, 1, '#000');
  ctx.strokeStyle = '#d42a3a'; ctx.lineWidth = 1.3;
  const tf = Math.sin(time * 9) > 0.3 ? 6 : 0;
  line(16, -22, 16 + tf, -22); line(16 + tf, -22, 19 + tf, -24); line(16 + tf, -22, 19 + tf, -20);
  ctx.restore();
}
function drawCliffs() {
  const ry = ropeY(), y = ry + 40;
  poly([0, y, 160, y, 176, seaY() + 12, 168, H, 0, H], '#6d5240');
  poly([0, y, 160, y, 150, y + 8, 0, y + 10], '#8a6a52');
  poly([VW, y, VW - 160, y, VW - 176, seaY() + 12, VW - 168, H, VW, H], '#6d5240');
  poly([VW, y, VW - 160, y, VW - 150, y + 8, VW, y + 10], '#8a6a52');
}
function drawFigure(x, y, f, lean, kind, i) {
  // a puller seen from the side; f = facing (+1 faces right, toward the mountain)
  ctx.save(); ctx.translate(x, y); ctx.scale(f, 1);
  ctx.rotate(-lean);
  const asura = kind === 'asura';
  const skin = asura ? ['#7a3b5a', '#3d6b4a', '#8a3a2a'][i % 3] : ['#e8b68a', '#f0c49a', '#dca57a'][i % 3];
  const cloth = asura ? '#2a2a3a' : ['#f4c430', '#f08a2e', '#ffffff'][i % 3];
  ctx.strokeStyle = skin; ctx.lineWidth = 5; ctx.lineCap = 'round';
  line(-2, -16, -8, 0); line(3, -16, 6, 0);
  poly([-8, -27, 8, -27, 8, -14, -8, -14], cloth);
  ctx.fillStyle = skin; rrect(-7, -42, 14, 16, 4); ctx.fill();
  circle(1, -48, 7, skin);
  if (asura) {
    poly([-3, -54, -7, -63, 0, -55], '#efe6cc'); poly([4, -55, 8, -63, 6, -53], '#efe6cc');
    ctx.fillStyle = '#ffe14a'; ctx.fillRect(4, -50, 3, 2);
    poly([5, -44, 6, -41, 7, -44], '#fff');
  } else {
    poly([-5, -53, 7, -53, 6, -61, 1, -65, -4, -61], '#f2c230');
    ctx.fillStyle = '#111'; ctx.fillRect(4, -50, 1.6, 2);
  }
  // arms reaching forward to the rope
  ctx.strokeStyle = skin; ctx.lineWidth = 4;
  line(3, -38, 15, -36); line(1, -35, 14, -33);
  ctx.restore();
}
function drawPullers(pull) {
  const ry = ropeY(), fy = ry + 40;
  for (let i = 0; i < 3; i++) {
    const l = 0.18 + pull[0] * 0.25 + Math.sin(time * 2 + i) * 0.02;
    drawFigure(ringX(0) - 28 - i * 29, fy, 1, l, 'asura', i);
  }
  for (let i = 0; i < 3; i++) {
    const l = 0.18 + pull[1] * 0.25 + Math.sin(time * 2 + i + 1) * 0.02;
    drawFigure(ringX(1) + 28 + i * 29, fy, -1, l, 'deva', i);
  }
}
function drawKurma(k, sink) {
  if (k <= 0) return;
  const cx = VW / 2, sy = seaY() + 30 + (1 - k) * 60;
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, VW, seaY() + 40); ctx.clip();
  ellipse(cx - 118, sy - 4, 20, 13, '#6f9a5a');   // head
  circle(cx - 126, sy - 8, 2.5, '#111');
  ctx.fillStyle = '#4f7a3e'; ctx.beginPath(); ctx.ellipse(cx, sy + 6, 110, 40, 0, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = '#3a5a2e'; ctx.lineWidth = 2;
  for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.ellipse(cx + i * 28, sy - 10, 13, 11, 0, 0, Math.PI * 2); ctx.stroke(); }
  ctx.fillStyle = 'rgba(255,240,180,' + 0.25 * k + ')'; ctx.beginPath(); ctx.ellipse(cx, sy - 4, 120, 46, 0, Math.PI, 0); ctx.fill();
  ctx.restore();
}
function drawShiva(a, drink) {
  if (a <= 0) return;
  const x = VW * 0.22, y = H * 0.36;
  ctx.save(); ctx.globalAlpha = a;
  const g = ctx.createRadialGradient(x, y, 10, x, y, 110); g.addColorStop(0, 'rgba(200,220,255,0.6)'); g.addColorStop(1, 'rgba(200,220,255,0)');
  ctx.fillStyle = g; ctx.fillRect(x - 110, y - 110, 220, 220);
  // trident
  ctx.strokeStyle = '#d8dde6'; ctx.lineWidth = 3; line(x + 40, y - 70, x + 40, y + 60);
  ctx.beginPath(); ctx.moveTo(x + 30, y - 78); ctx.quadraticCurveTo(x + 30, y - 64, x + 40, y - 64); ctx.quadraticCurveTo(x + 50, y - 64, x + 50, y - 78); ctx.stroke(); line(x + 40, y - 64, x + 40, y - 84);
  // body
  ellipse(x, y + 30, 26, 34, '#6c8fd8');
  poly([x - 26, y + 40, x + 26, y + 40, x + 30, y + 70, x - 30, y + 70], '#c8924a'); // tiger skin
  for (let i = 0; i < 4; i++) ctx.fillRect(x - 22 + i * 13, y + 48, 4, 10);
  ctx.strokeStyle = '#6c8fd8'; ctx.lineWidth = 7; line(x + 20, y + 14, x + 38, y - 4); line(x - 20, y + 14, x - 34, y + 34);
  circle(x, y - 12, 18, '#6c8fd8');
  // throat turns deep blue as he drinks
  ctx.fillStyle = 'rgba(30,40,140,' + (0.2 + 0.8 * drink) + ')'; ctx.fillRect(x - 8, y + 2, 16, 8);
  // matted hair and crescent
  ellipse(x, y - 34, 14, 12, '#3a2a1e');
  ctx.strokeStyle = '#3a2a1e'; ctx.lineWidth = 4; line(x - 10, y - 28, x - 22, y - 2); line(x + 10, y - 28, x + 22, y - 2);
  ctx.fillStyle = '#fff8d8'; ctx.beginPath(); ctx.arc(x + 8, y - 42, 7, 0.4, 3.6); ctx.arc(x + 10, y - 44, 6, 3.6, 0.4, true); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillRect(x - 7, y - 16, 4, 1.5); ctx.fillRect(x + 3, y - 16, 4, 1.5);
  ctx.fillStyle = '#e0313d'; ctx.fillRect(x - 1, y - 24, 2, 5);
  ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 1.5; for (let i = 0; i < 3; i++) line(x - 7, y - 21 - i * 2, x + 7, y - 21 - i * 2);
  // snake around neck
  ctx.strokeStyle = '#2c7a5c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y + 2, 14, 0.2, 2.9); ctx.stroke();
  ctx.restore();
}
function drawCloud(c, drink) {
  if (c <= 0.01) return;
  const toward = ease(drink);
  const x = lerp(VW / 2, VW * 0.22, toward), y = lerp(H * 0.32, H * 0.36, toward);
  const r = 90 * c * (1 - toward * 0.85);
  ctx.save(); ctx.globalAlpha = 0.75 * c;
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * 6.28 + time * 0.6, rr = r * (0.5 + 0.3 * Math.sin(time * 2 + i));
    circle(x + Math.cos(a) * rr * 0.9, y + Math.sin(a) * rr * 0.5, r * 0.45, i % 2 ? '#4a1a6a' : '#6a2a8a');
  }
  circle(x, y, r * 0.5, '#2a0a3a');
  if (r > 25) { circle(x - 12, y - 6, 5, '#d27bff'); circle(x + 12, y - 6, 5, '#d27bff'); }
  ctx.restore();
}

/* ---------------- drawing: treasures ---------------- */
function drawTreasureIcon(kind, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 56); g.addColorStop(0, 'rgba(255,240,180,0.9)'); g.addColorStop(1, 'rgba(255,240,180,0)');
  ctx.fillStyle = g; ctx.fillRect(-56, -56, 112, 112);
  ctx.save(); ctx.rotate(time * 0.5); ctx.fillStyle = 'rgba(255,230,140,0.25)';
  for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); ctx.fillRect(-2, -54, 4, 18); }
  ctx.restore();
  const W = '#fbf8f0', Wd = '#d9d2c2';
  ctx.strokeStyle = Wd; ctx.lineCap = 'round';
  switch (kind) {
    case 'cow':
      ctx.lineWidth = 4; line(-14, 6, -15, 22); line(-6, 6, -6, 22); line(10, 6, 10, 22); line(16, 6, 17, 22);
      ellipse(0, 0, 22, 12, W); ellipse(-6, -2, 5, 4, '#c98a5a'); ellipse(8, 3, 4, 3, '#c98a5a');
      ellipse(24, -8, 8, 7, W); poly([20, -14, 17, -22, 23, -15], '#e0b030'); poly([27, -14, 30, -22, 25, -15], '#e0b030');
      circle(27, -9, 1.5, '#111'); ellipse(4, 10, 5, 3, '#f5a3b8');
      ctx.strokeStyle = Wd; ctx.lineWidth = 2; line(-22, -2, -28, 8);
      break;
    case 'horse':
      ctx.lineWidth = 4; line(-14, 6, -16, 24); line(-6, 6, -5, 24); line(10, 6, 12, 24); line(16, 6, 19, 22);
      ellipse(0, 0, 22, 11, W);
      for (let k = -1; k <= 1; k++) { poly([14, -4, 20 + k * 6, -26 - Math.abs(k) * 2, 28 + k * 6, -24 - Math.abs(k) * 2, 22, -2], W); ellipse(28 + k * 6, -24 - Math.abs(k) * 2, 7, 4, W, 0.4); circle(28 + k * 6, -26 - Math.abs(k) * 2, 1.2, '#111'); }
      ctx.strokeStyle = '#e8c06a'; ctx.lineWidth = 3; line(14, -10, 22, -22);
      ctx.strokeStyle = '#e8c06a'; line(-22, -2, -30, 10);
      // wings
      poly([-6, -6, -24, -28, -10, -22, 0, -26, 4, -8], '#fff3d0');
      break;
    case 'elephant':
      ellipse(0, 0, 26, 18, W);
      ctx.fillStyle = W; ctx.fillRect(-18, 8, 9, 16); ctx.fillRect(-4, 8, 9, 16); ctx.fillRect(8, 8, 9, 16);
      ellipse(22, -8, 14, 14, W); ellipse(16, -8, 9, 12, Wd);
      ctx.strokeStyle = W; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(32, -4); ctx.quadraticCurveTo(38, 10, 32, 18); ctx.stroke();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; line(30, 2, 40, 6); line(29, 4, 38, 10);
      circle(26, -12, 1.6, '#111');
      poly([10, -22, 30, -22, 26, -28, 14, -28], '#d1362f'); ctx.fillStyle = '#e0b030'; ctx.fillRect(10, -23, 20, 2);
      break;
    case 'gem':
      ctx.strokeStyle = '#e0b030'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.stroke();
      poly([0, -18, 16, -4, 0, 20, -16, -4], '#e0213d'); poly([0, -18, 7, -4, 0, 20, -7, -4], '#ff6a7a'); poly([-16, -4, 16, -4, 0, -1], '#ffb0b8');
      break;
    case 'tree':
      ctx.fillStyle = '#7a4a22'; ctx.fillRect(-4, 0, 8, 26);
      circle(0, -10, 22, '#3d8a4a'); circle(-16, -2, 14, '#3d8a4a'); circle(16, -2, 14, '#3d8a4a');
      for (let i = 0; i < 14; i++) circle(hash(i, 1) * 44 - 22, hash(i, 2) * 30 - 24, 3, i % 2 ? '#fff' : '#ff9a2e');
      break;
    case 'dancer': {
      const sw = Math.sin(time * 4) * 0.2;
      ctx.rotate(sw);
      poly([-12, 22, 12, 22, 5, 0, -5, 0], '#e0478a'); ellipse(0, -6, 6, 9, '#f0c49a'); circle(0, -20, 6, '#f0c49a');
      ellipse(-1, -22, 7, 5, '#1b1430'); ctx.strokeStyle = '#f0c49a'; ctx.lineWidth = 3; line(4, -10, 16, -22); line(-4, -10, -16, -4);
      ctx.strokeStyle = '#8fd6ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(16, -22); ctx.quadraticCurveTo(0, -36, -16, -4); ctx.stroke();
      ctx.fillStyle = '#f2c230'; ctx.fillRect(-4, -28, 8, 2);
      break;
    }
    case 'moon':
      ctx.fillStyle = '#fff8d8'; ctx.beginPath(); ctx.arc(0, 0, 22, 0.5, 5.8); ctx.arc(8, -4, 18, 5.6, 0.7, true); ctx.fill();
      circle(-10, 2, 2, '#efe2b0'); circle(-6, 10, 1.5, '#efe2b0');
      break;
    case 'lakshmi':
      for (let i = -3; i <= 3; i++) { ctx.save(); ctx.translate(0, 18); ctx.rotate(i * 0.4); ellipse(0, -10, 6, 14, i % 2 ? '#ff8fbf' : '#ffb3d4'); ctx.restore(); }
      poly([-12, 14, 12, 14, 8, -8, -8, -8], '#d1202f'); ctx.fillStyle = '#e0b030'; ctx.fillRect(-12, 10, 24, 3);
      ellipse(0, -14, 6, 8, '#f0c49a'); circle(0, -26, 7, '#f0c49a');
      poly([-6, -32, 6, -32, 4, -40, 0, -44, -4, -40], '#f2c230');
      ctx.strokeStyle = '#f0c49a'; ctx.lineWidth = 3; line(-5, -16, -16, -10); line(5, -16, 16, -10);
      for (let i = 0; i < 4; i++) circle(-16 - i * 3 + Math.sin(time * 3 + i) * 2, -6 + i * 6, 2.5, '#ffd700');
      break;
    case 'amrita':
      // Dhanvantari holding the golden pot
      ellipse(-12, 0, 12, 18, '#4a78d0'); circle(-12, -24, 9, '#4a78d0');
      poly([-19, -31, -5, -31, -7, -41, -12, -45, -17, -41], '#f2c230');
      poly([-24, 14, 0, 14, 2, 26, -26, 26], '#f4c430');
      ctx.strokeStyle = '#4a78d0'; ctx.lineWidth = 4; line(-4, -8, 8, -2); line(-20, -8, -28, -20);
      ellipse(14, 4, 13, 12, '#e0b030'); ctx.fillStyle = '#e0b030'; ctx.fillRect(7, -12, 14, 8); ellipse(14, -13, 9, 3, '#f8e08a');
      ctx.fillStyle = '#c9302c'; ctx.fillRect(4, 2, 20, 3);
      for (let i = 0; i < 5; i++) circle(14 + Math.sin(time * 3 + i) * 6, -18 - ((time * 20 + i * 8) % 30), 2, 'rgba(255,250,200,0.9)');
      break;
  }
  ctx.restore();
}
function drawTreasures() {
  for (const tr of G.treasures) {
    const a = tr.age;
    const sx = VW / 2 + tr.side * 150, sy = seaY() + 20;
    let x = sx, y, s = 1, alpha = 1;
    if (a < 1.6) { y = lerp(sy + 30, H * 0.4, ease(a / 1.6)); s = 0.6 + 0.4 * ease(a / 1.6); }
    else if (a < 4.5) { y = H * 0.4 + Math.sin(a * 2) * 4; }
    else { const k = ease((a - 4.5) / 2.5); y = lerp(H * 0.4, -40, k); x = lerp(sx, VW - 60, k); alpha = 1 - k * 0.6; s = 1 - k * 0.4; }
    ctx.globalAlpha = alpha;
    drawTreasureIcon(tr.tr.draw, x, y, s);
    ctx.globalAlpha = 1;
    if (a < 1.6 && Math.random() < 0.6) parts.push({ x: sx + rand(-20, 20), y: sy, vx: rand(-30, 30), vy: rand(-140, -60), life: 0.8, max: 0.8, color: '#ffffff', size: 3, grav: 200 });
  }
}

/* ---------------- drawing: notes & HUD ---------------- */
function drawRing(lane) {
  const x = ringX(lane), y = ropeY(), down = G.laneDown[lane] || G.hold[lane];
  const glow = G.pull[lane];
  circle(x, y, 26 + glow * 4, 'rgba(255,240,180,' + (0.15 + glow * 0.3) + ')');
  ctx.strokeStyle = down ? '#fff3b0' : 'rgba(255,240,200,0.9)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y, 22, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = lane === 0 ? 'rgba(255,150,90,0.9)' : 'rgba(255,215,90,0.9)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, 17, 0, Math.PI * 2); ctx.stroke();
}
function drawNote(n, jt) {
  const dt = n.t - jt;
  if (dt > G.approach * 1.1) return;
  const x = noteX(n.lane, dt), y = ropeY();
  const appear = clamp((G.approach * 1.1 - dt) / 0.25, 0, 1);
  ctx.globalAlpha = appear;
  if (n.kind === 'hold') {
    const xe = noteX(n.lane, n.end - jt);
    const x0 = n.holding ? ringX(n.lane) : x;
    if (!n.broken) {
      ctx.strokeStyle = n.holding ? 'rgba(255,235,140,0.95)' : 'rgba(255,220,120,0.65)'; ctx.lineWidth = 14; ctx.lineCap = 'round';
      line(x0, y, xe, y);
      ctx.strokeStyle = '#fff8d8'; ctx.lineWidth = 4; line(x0, y, xe, y);
      circle(xe, y, 8, '#ffd76b');
    }
    if (n.holding || n.done) { ctx.globalAlpha = 1; return; }
  }
  if (n.kind === 'poison') {
    circle(x, y, 15, 'rgba(120,40,160,0.35)');
    circle(x, y, 12, '#5a1a7a');
    ctx.fillStyle = '#d27bff'; ctx.fillRect(x - 5, y - 4, 3, 3); ctx.fillRect(x + 2, y - 4, 3, 3);
    ctx.strokeStyle = '#d27bff'; ctx.lineWidth = 1.5; line(x - 5, y + 4, x + 5, y + 4);
    for (let k = 0; k < 3; k++) circle(x + Math.sin(time * 5 + k * 2) * 6, y - 14 - k * 4, 2.5 - k * 0.6, 'rgba(160,80,200,0.7)');
  } else {
    const c1 = n.lane === 0 ? '#ff8a3d' : '#ffd23f';
    circle(x, y, 14, 'rgba(255,255,255,0.35)');
    circle(x, y, 12, c1);
    circle(x - 3, y - 3, 4.5, 'rgba(255,255,255,0.75)');
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.stroke();
    if (n.kind === 'hold') { ctx.fillStyle = '#7a3a00'; ctx.fillRect(x - 1.5, y - 6, 3, 12); }
  }
  // twin notes get a connecting glow so players read them as "tap both"
  ctx.globalAlpha = 1;
}
function drawPlay() {
  const st = G.st, jt = judgeTime();
  ctx.save();
  if (G.shake) ctx.translate(rand(-G.shake, G.shake), rand(-G.shake, G.shake));
  drawSky(st.sky, G.cloud);
  drawShiva(G.shiva, G.shivaDrink);
  drawCloud(G.cloud, G.shivaDrink);
  const amritaGlow = G.treasures.some(t => t.key === 'amrita') ? 1 : 0;
  drawOcean(G.spin, amritaGlow);
  drawKurma(G.kurma, G.sink);
  const m = drawMountain(G.spin, G.sink);
  // Vasuki coils across the front of the mountain
  const ry = ropeY();
  for (let k = 0; k < 3; k++) {
    const y1 = ry - 50 + k * 34 + G.sink, y2 = y1 + 22;
    const w1 = m.hw(y1), w2 = m.hw(y2);
    ctx.strokeStyle = '#2c7a5c'; ctx.lineWidth = 11; ctx.lineCap = 'round';
    line(VW / 2 - w1, y1, VW / 2 + w2, y2);
    ctx.strokeStyle = '#9fd6a0'; ctx.lineWidth = 3; line(VW / 2 - w1, y1 + 3, VW / 2 + w2, y2 + 3);
  }
  drawCliffs();
  // rope: head end on the asura side (left), tail on the deva side (right)
  snakeBody(18, VW / 2 - m.hw(ry) + 4, ry, G.ropePhase);
  snakeBody(VW / 2 + m.hw(ry) - 4, VW - 22, ry, G.ropePhase);
  ctx.strokeStyle = '#2c7a5c'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(VW - 22, ry); ctx.quadraticCurveTo(VW - 6, ry - 6, VW - 12, ry - 22 + Math.sin(time * 3) * 3); ctx.stroke();
  drawSnakeHead(14, ry + 8);
  drawRing(0); drawRing(1);
  // notes
  const vis = [];
  for (const n of G.notes) {
    if (n.t - jt > G.approach * 1.1) break;
    if ((n.done && !(n.kind === 'hold' && (n.holding))) ) continue;
    vis.push(n);
  }
  // highlight simultaneous pairs
  for (let i = 0; i + 1 < vis.length; i++) {
    const a = vis[i], b = vis[i + 1];
    if (Math.abs(a.t - b.t) < 0.01 && a.lane !== b.lane && a.kind !== 'poison' && b.kind !== 'poison' && !a.done && !b.done) {
      const dt = a.t - jt;
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; ctx.setLineDash([4, 5]);
      line(noteX(0, dt), ry - 18, noteX(1, dt), ry - 18); ctx.setLineDash([]);
    }
  }
  for (const n of vis) drawNote(n, jt);
  drawPullers(G.pull);
  drawTreasures();
  for (const q of parts) { ctx.globalAlpha = clamp(q.life / q.max, 0, 1); ctx.fillStyle = q.color; ctx.fillRect(q.x - q.size / 2, q.y - q.size / 2, q.size, q.size); }
  ctx.globalAlpha = 1;
  ctx.restore();
  if (G.flash > 0) { ctx.fillStyle = 'rgba(120,30,160,' + G.flash + ')'; ctx.fillRect(0, 0, VW, H); }
  drawHUD(jt);
}
function drawHUD(jt) {
  // score & combo
  ctx.fillStyle = 'rgba(10,15,40,0.45)'; rrect(8, 8, 170, 50, 10); ctx.fill();
  text('' + G.score, 18, 24, 18, '#fff3c4', 'left', true);
  text(G.st.name + (easy ? ' · Easy' : ''), 18, 45, 11, '#dde', 'left', false);
  // stability
  const bx = VW - 230, by = 14;
  ctx.fillStyle = 'rgba(10,15,40,0.45)'; rrect(bx - 8, 8, 176, 40, 10); ctx.fill();
  text('Mountain stability', bx, by + 6, 10, '#dde', 'left', false);
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; rrect(bx, by + 16, 160, 9, 4.5); ctx.fill();
  const sc = G.stab > 60 ? '#7fe07a' : G.stab > 30 ? '#ffd23f' : '#ff5a4a';
  if (G.stab > 0) { ctx.fillStyle = sc; rrect(bx, by + 16, Math.max(9, 1.6 * G.stab), 9, 4.5); ctx.fill(); }
  // progress with treasure markers
  const pw = Math.min(260, VW - 470), px = VW / 2 - pw / 2;
  if (pw > 80) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; rrect(px, 14, pw, 6, 3); ctx.fill();
    ctx.fillStyle = '#ffe9a8'; rrect(px, 14, Math.max(6, pw * (G.prog || 0)), 6, 3); ctx.fill();
    for (const [at, key] of G.st.treasures) {
      const got = G.shownT.has(key);
      poly([px + pw * at, 9, px + pw * at + 5, 17, px + pw * at, 25, px + pw * at - 5, 17], got ? '#ffd700' : 'rgba(255,255,255,0.5)');
    }
  }
  if (G.combo >= 5) text(G.combo + ' combo', VW / 2, 40, 15 + Math.min(6, G.combo / 20), '#fff', 'center', true, 'rgba(0,0,0,0.5)');
  // pause button
  const pb = pauseBtn();
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(pb.x, pb.y, pb.r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillRect(pb.x - 6, pb.y - 8, 4, 16); ctx.fillRect(pb.x + 2, pb.y - 8, 4, 16);
  // judgement pops
  for (const p of pops) {
    ctx.globalAlpha = clamp(p.life * 2, 0, 1);
    text(p.s, p.x, p.y, p.big ? 20 : 16, p.color, 'center', true, 'rgba(0,0,0,0.6)');
  }
  ctx.globalAlpha = 1;
  // banner
  if (G.banner) {
    const b = G.banner, a = clamp(b.t * 2, 0, 1) * clamp((4 - b.t) * 4 + 1, 0, 1);
    ctx.globalAlpha = a;
    const w = Math.min(VW - 80, 440);
    ctx.fillStyle = 'rgba(20,10,40,0.7)'; rrect(VW / 2 - w / 2, 66, w, 52, 12); ctx.fill();
    ctx.strokeStyle = '#e0b030'; ctx.lineWidth = 2; rrect(VW / 2 - w / 2, 66, w, 52, 12); ctx.stroke();
    text(b.title, VW / 2, 84, 18, '#ffd76b');
    text(b.sub, VW / 2, 104, 12, '#fff3e0', 'center', false);
    ctx.globalAlpha = 1;
  }
  // countdown during the intro
  const spb = G.chart.spb, t = songTime();
  const beat = Math.floor(t / spb);
  if (t < INTRO_BEATS * spb + 0.3) {
    const labels = { 4: '3', 5: '2', 6: '1', 7: 'Pull!' };
    const lbl = beat < 4 ? 'Get ready' : labels[beat] || 'Pull!';
    const fr = (t / spb) % 1;
    text(lbl, VW / 2, H * 0.3, beat < 4 ? 22 : 40 - fr * 8, '#fff3c4', 'center', true, '#3a1a08');
    if (stateT < 5) {
      text('◀ tap the LEFT half  ·  RIGHT half ▶', VW / 2, H - 22, 13, '#fff', 'center', true, 'rgba(0,0,0,0.6)');
      text('Keys: F / J  (or ← / →)', VW / 2, H - 6, 10, '#eef', 'center', false, 'rgba(0,0,0,0.6)');
    }
  }
  if (G.failT) {
    ctx.fillStyle = 'rgba(0,0,0,' + (0.5 - G.failT * 0.2) + ')'; ctx.fillRect(0, 0, VW, H);
    text('The mountain sinks...', VW / 2, H * 0.35, 26, '#ff9a8a', 'center', true, '#000');
  }
}

/* ---------------- menus ---------------- */
function button(id, x, y, w, h, label, primary = true, enabled = true) {
  uiButtons.push({ id, x, y, w, h, enabled });
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  if (!enabled) { g.addColorStop(0, '#555'); g.addColorStop(1, '#333'); }
  else if (primary) { g.addColorStop(0, '#ffe08a'); g.addColorStop(1, '#e8a21e'); }
  else { g.addColorStop(0, '#2c5f8a'); g.addColorStop(1, '#183a5c'); }
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; rrect(x + 2, y + 4, w, h, 12); ctx.fill();
  ctx.fillStyle = g; rrect(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = enabled ? '#fff3c4' : '#777'; ctx.lineWidth = 2; ctx.stroke();
  text(label, x + w / 2, y + h / 2 + 1, Math.min(19, h * 0.45), primary && enabled ? '#3a1a08' : '#fff3c4');
}
function frame(x, y, w, h) {
  ctx.fillStyle = 'rgba(10,20,50,0.85)'; rrect(x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = '#e0b030'; ctx.lineWidth = 3; rrect(x, y, w, h, 16); ctx.stroke();
  ctx.strokeStyle = 'rgba(224,176,48,0.45)'; ctx.lineWidth = 1; rrect(x + 6, y + 6, w - 12, h - 12, 12); ctx.stroke();
  for (const [cx, cy] of [[x + 14, y + 14], [x + w - 14, y + 14], [x + 14, y + h - 14], [x + w - 14, y + h - 14]]) {
    for (let k = 0; k < 8; k++) { ctx.save(); ctx.translate(cx, cy); ctx.rotate(k * Math.PI / 4); ellipse(0, -5, 1.8, 4, '#e0b030'); ctx.restore(); }
  }
}
function backdrop(sky, spin, kurma = 1) {
  drawSky(sky);
  drawOcean(spin);
  drawKurma(kurma, 0);
  const m = drawMountain(spin, 0);
  const ry = ropeY();
  for (let k = 0; k < 3; k++) {
    const y1 = ry - 50 + k * 34, y2 = y1 + 22;
    ctx.strokeStyle = '#2c7a5c'; ctx.lineWidth = 11; ctx.lineCap = 'round';
    line(VW / 2 - m.hw(y1), y1, VW / 2 + m.hw(y2), y2);
  }
  drawCliffs();
  snakeBody(18, VW / 2 - m.hw(ry) + 4, ry, time * 20);
  snakeBody(VW / 2 + m.hw(ry) - 4, VW - 22, ry, time * 20);
  drawSnakeHead(14, ry + 8);
  const pl = [Math.max(0, Math.sin(time * 3)), Math.max(0, -Math.sin(time * 3))];
  drawPullers(pl);
}
function drawTitle() {
  backdrop(['#0d1b3a', '#f0a45a'], Math.sin(time * 1.5) * 1.2);
  const tg = ctx.createLinearGradient(0, 30, 0, 80);
  tg.addColorStop(0, '#fff6c8'); tg.addColorStop(1, '#e8a21e');
  ctx.font = 'bold 44px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 8; ctx.strokeStyle = '#1a0a30'; ctx.strokeText('SAMUDRA MANTHAN', VW / 2, 48);
  ctx.fillStyle = tg; ctx.fillText('SAMUDRA MANTHAN', VW / 2, 48);
  text('The Churning of the Ocean', VW / 2, 84, 17, '#fff3c4', 'center', false, '#1a0a30');
  const bw = 196, x = VW / 2 - bw / 2;
  button('play', x, 104, bw, 42, unlocked > 0 ? 'Continue' : 'Begin the Churning');
  button('stages', x, 152, bw, 34, 'Stages', false);
  const sw = 94;
  button('easy', x, 192, sw, 30, easy ? 'Easy' : 'Normal', false);
  button('sound', x + bw - sw, 192, sw, 30, muted ? 'Sound off' : 'Sound on', false);
  button('offset', x, 228, bw, 30, 'Tap timing: ' + (offsetMs > 0 ? '+' : '') + offsetMs + ' ms', false);
}
function drawSelect() {
  backdrop(['#0d1b3a', '#4a6aa8'], time * 0.6);
  ctx.fillStyle = 'rgba(5,10,30,0.55)'; ctx.fillRect(0, 0, VW, H);
  text('Choose a Stage', VW / 2, 30, 24, '#ffe9a8', 'center', true, '#000');
  const cols = 2, bw = Math.min(250, (VW - 70) / 2), bh = 104, gap = 14;
  const x0 = VW / 2 - (cols * bw + gap) / 2;
  STAGES.forEach((st, i) => {
    const x = x0 + (i % cols) * (bw + gap), y = 56 + Math.floor(i / cols) * (bh + gap);
    const open = i <= unlocked;
    uiButtons.push({ id: 'st' + i, x, y, w: bw, h: bh, enabled: open });
    ctx.fillStyle = open ? 'rgba(20,40,80,0.9)' : 'rgba(30,30,30,0.85)'; rrect(x, y, bw, bh, 12); ctx.fill();
    ctx.strokeStyle = open ? '#e0b030' : '#555'; ctx.lineWidth = 2; rrect(x, y, bw, bh, 12); ctx.stroke();
    text('Stage ' + (i + 1) + '  ·  ' + st.bpm + ' BPM', x + bw / 2, y + 18, 11, open ? '#e0b030' : '#777');
    text(st.name, x + bw / 2, y + 40, 17, open ? '#fff3c4' : '#888');
    const b = best[i + (easy ? 'e' : 'n')];
    if (open) {
      for (let s = 0; s < 3; s++) drawStar(x + bw / 2 - 22 + s * 22, y + 66, 8, b && b.stars > s);
      text(b ? 'Best ' + b.score : 'Not yet played', x + bw / 2, y + 88, 11, '#cbd', 'center', false);
    } else text('Locked', x + bw / 2, y + 72, 13, '#777', 'center', false);
  });
  button('back', 16, H - 48, 100, 34, 'Back', false);
  text(easy ? 'Easy mode' : 'Normal mode', VW - 20, H - 30, 12, '#cbd', 'right', false);
}
function drawStar(x, y, r, on) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.closePath(); ctx.fillStyle = on ? '#ffd23f' : 'rgba(255,255,255,0.18)'; ctx.fill();
}
function drawStory() {
  const ending = storyLines === ENDING;
  const st = STAGES[stageIdx];
  backdrop(ending ? ['#1a1446', '#d68a3a'] : st.sky, time * 0.5, stageIdx >= 1 || ending ? 1 : 0);
  if (ending) {
    drawTreasureIcon('amrita', VW / 2 + 150, H * 0.42, 1);
    // Mohini
    const x = VW / 2 - 150, y = H * 0.62;
    poly([x - 14, y, x + 14, y, x + 8, y - 34, x - 8, y - 34], '#e0478a');
    ellipse(x, y - 42, 8, 11, '#f0c49a'); circle(x, y - 58, 8, '#f0c49a'); ellipse(x - 2, y - 61, 9, 6, '#1b1430');
    ctx.fillStyle = '#f2c230'; ctx.fillRect(x - 6, y - 68, 12, 3);
    ellipse(x + 14, y - 40, 7, 6, '#e0b030');
  } else if (stageIdx === 2) drawShiva(1, 1);
  const bw = Math.min(VW - 60, 560), bx = VW / 2 - bw / 2, by = 14;
  const lines = wrap(storyLines[storyPage], bw - 50, 15);
  const bh = 58 + lines.length * 21;
  frame(bx, by, bw, bh);
  text(ending ? 'The Nectar of Immortality' : 'Stage ' + (stageIdx + 1) + ': ' + st.name, VW / 2, by + 22, 15, '#e0b030');
  ctx.globalAlpha = clamp(stateT * 3, 0, 1);
  lines.forEach((l, i) => text(l, VW / 2, by + 46 + i * 21, 15, '#fff6e0', 'center', false));
  ctx.globalAlpha = 1;
  text(storyLines.map((_, i) => i === storyPage ? '●' : '○').join(' '), VW / 2, by + bh - 12, 10, '#e0b030', 'center', false);
  const last = storyPage >= storyLines.length - 1;
  if (Math.floor(time * 2) % 2 || stateT < 0.5) text(last ? (ending ? 'Tap to return to the title' : 'Tap to begin') : 'Tap to continue', VW / 2, H - 14, 13, '#fff', 'center', true, 'rgba(0,0,0,0.6)');
  button('skip', VW - 92, H - 50, 76, 30, 'Skip', false);
}
function drawOverlay(title, lines, buttons) {
  ctx.fillStyle = 'rgba(5,5,20,0.6)'; ctx.fillRect(0, 0, VW, H);
  const bw = 360, bh = 70 + lines.length * 20 + buttons.length * 46;
  const bx = VW / 2 - bw / 2, by = H / 2 - bh / 2;
  frame(bx, by, bw, bh);
  text(title, VW / 2, by + 30, 24, '#ffd76b', 'center', true, '#1a0a30');
  lines.forEach((l, i) => text(l, VW / 2, by + 58 + i * 20, 13, '#fff3c4', 'center', false));
  const y0 = by + 64 + lines.length * 20;
  buttons.forEach((b, i) => button(b[0], VW / 2 - 110, y0 + i * 46, 220, 38, b[1], i === 0));
}
function drawResults() {
  drawPlay();
  ctx.fillStyle = 'rgba(5,5,20,0.6)'; ctx.fillRect(0, 0, VW, H);
  const bw = 380, bh = 300, bx = VW / 2 - bw / 2, by = H / 2 - bh / 2;
  frame(bx, by, bw, bh);
  text('Stage Complete!', VW / 2, by + 28, 22, '#ffd76b', 'center', true, '#1a0a30');
  for (let s = 0; s < 3; s++) {
    const show = stateT > 0.4 + s * 0.3;
    drawStar(VW / 2 - 40 + s * 40, by + 64, show && G.stars > s ? 16 + Math.max(0, 1 - (stateT - 0.4 - s * 0.3) * 4) * 6 : 16, show && G.stars > s);
  }
  const c = G.counts;
  text('Score ' + G.score + (G.newBest ? '  · New best!' : ''), VW / 2, by + 96, 16, '#fff');
  text('Accuracy ' + Math.round(G.acc * 100) + '%   ·   Max combo ' + G.maxCombo, VW / 2, by + 118, 13, '#fff3c4', 'center', false);
  text('Perfect ' + c.perfect + '   Great ' + c.great + '   Good ' + c.good + '   Miss ' + (c.miss + c.poison), VW / 2, by + 138, 12, '#cde', 'center', false);
  text('Holds ' + c.hold + '   ·   Poison avoided ' + c.dodge, VW / 2, by + 156, 12, '#cde', 'center', false);
  const lastSt = stageIdx >= STAGES.length - 1;
  button('next', VW / 2 - 110, by + 172, 220, 36, lastSt ? 'The Nectar of Immortality' : 'Next Stage');
  button('retry', VW / 2 - 110, by + 214, 105, 34, 'Replay', false);
  button('menu', VW / 2 + 5, by + 214, 105, 34, 'Menu', false);
  text('Treasures rise as you churn. Hit notes on the beat to fill the stars.', VW / 2, by + 270, 10, '#aab', 'center', false);
}

/* ---------------- flow ---------------- */
function openStory(si) { stageIdx = si; storyLines = STAGES[si].story; storyPage = 0; storyNext = () => startStage(si); setState('story'); }
function openEnding() { storyLines = ENDING; storyPage = 0; storyNext = () => setState('title'); setState('story'); }
function pause() { if (state !== 'play' || !G || G.ended) return; setState('pause'); if (AC) AC.suspend(); else perfPausedAt = performance.now(); }
function resume() {
  setState('play');
  if (AC) AC.resume();
  else if (perfPausedAt) { G.start += (performance.now() - perfPausedAt) / 1000; perfPausedAt = 0; }
  G.hold = [null, null]; G.laneDown = [0, 0];
  for (const n of G.notes) if (n.holding) { n.holding = false; n.broken = true; }
}
function quitToMenu() { if (AC && AC.state === 'suspended') AC.resume(); G = null; setState('title'); }
function onBack() {
  if (state === 'play') { pause(); return true; }
  if (state === 'pause') { resume(); return true; }
  if (state === 'title') return false;
  quitToMenu(); return true;
}
window.onAndroidBack = () => onBack();
function onHide() { if (state === 'play') pause(); else if (AC) AC.suspend(); }
function onShow() { if (AC && state !== 'pause' && state !== 'over') AC.resume(); }
window.onAndroidPause = onHide; window.onAndroidResume = onShow;
document.addEventListener('visibilitychange', () => { if (document.hidden) onHide(); else onShow(); });

function handleTaps() {
  const taps = tapQueue; tapQueue = [];
  for (const t of taps) {
    if (state === 'story') {
      const hit = !t.key && uiButtons.find(b => t.x >= b.x && t.x <= b.x + b.w && t.y >= b.y && t.y <= b.y + b.h);
      if (hit && hit.id === 'skip') { SFX.select(); storyNext(); return; }
      if (stateT < 0.25) continue;
      SFX.select();
      if (storyPage < storyLines.length - 1) { storyPage++; stateT = 0; } else { storyNext(); return; }
      continue;
    }
    const hit = t.key ? uiButtons.find(b => b.enabled) : uiButtons.find(b => b.enabled && t.x >= b.x && t.x <= b.x + b.w && t.y >= b.y && t.y <= b.y + b.h);
    if (!hit || stateT < 0.25) continue;
    SFX.select();
    const id = hit.id;
    if (id === 'play') { openStory(Math.min(unlocked, STAGES.length - 1)); return; }
    if (id === 'stages') { setState('select'); return; }
    if (id === 'easy') { easy = !easy; store.set('easy', easy); return; }
    if (id === 'sound') { setMuted(!muted); return; }
    if (id === 'offset') { offsetMs = offsetMs >= 120 ? -120 : offsetMs + 20; store.set('offset', offsetMs); return; }
    if (id === 'back' || id === 'menu') { quitToMenu(); return; }
    if (id.startsWith('st')) { openStory(+id.slice(2)); return; }
    if (id === 'resume') { resume(); return; }
    if (id === 'retry') { if (AC && AC.state === 'suspended') AC.resume(); startStage(stageIdx); return; }
    if (id === 'next') { if (stageIdx >= STAGES.length - 1) openEnding(); else openStory(stageIdx + 1); return; }
  }
}

/* ---------------- main loop ---------------- */
let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  time += dt; stateT += dt;
  handleTaps();
  update(dt);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.setTransform(scale, 0, 0, scale, offX, offY);
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, VW, H); ctx.clip();
  uiButtons = [];
  if (state === 'title') drawTitle();
  else if (state === 'select') drawSelect();
  else if (state === 'story') drawStory();
  else if (state === 'results') drawResults();
  else if (G) {
    drawPlay();
    if (state === 'pause') drawOverlay('Paused', [G.st.name], [['resume', 'Resume'], ['retry', 'Restart Stage'], ['menu', 'Main Menu']]);
    if (state === 'over') drawOverlay('Mandara has sunk', ['Too many beats were missed.', 'Steady the rhythm and churn again.'], [['retry', 'Try Again'], ['menu', 'Main Menu']]);
  }
  if (window.innerHeight > window.innerWidth * 1.05) {
    ctx.fillStyle = 'rgba(0,0,0,0.85)'; ctx.fillRect(0, 0, VW, H);
    text('Please rotate your device', VW / 2, H / 2 - 10, 22, '#ffd76b');
    text('This game is played in landscape', VW / 2, H / 2 + 20, 14, '#fff', 'center', false);
  }
  ctx.restore();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// hook for automated testing
window.__manthan = {
  get state() { return state; }, get G() { return G; }, startStage, openStory, press, release, judgeTime,
  setEasy(v) { easy = v; }
};
})();
