/* Ramayana: The Journey of Rama
 * A side-scrolling action game told in six chapters.
 * Pure HTML5 canvas, all art drawn procedurally. */
'use strict';
(() => {
const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
const H = 360, T = 32;
let VW = 640, scale = 1, dpr = 1, offX = 0, offY = 0;
const IS_TOUCH = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const w = window.innerWidth, h = window.innerHeight;
  VW = Math.round(Math.min(Math.max(H * w / h, 520), 860));
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  cv.style.width = w + 'px'; cv.style.height = h + 'px';
  scale = Math.min(cv.width / VW, cv.height / H);
  offX = (cv.width - VW * scale) / 2; offY = (cv.height - H * scale) / 2;
}
window.addEventListener('resize', resize);
resize();

/* ---------------- utilities ---------------- */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
function rng(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) >>> 0) / 4294967296; };
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

function rrect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
}
function circle(x, y, r, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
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
  get(k, d) { try { const v = localStorage.getItem('ramayana_' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('ramayana_' + k, JSON.stringify(v)); } catch (e) { } }
};
let unlocked = store.get('unlocked', 0);
let best = store.get('best', {});
let muted = store.get('muted', false);

/* ---------------- audio ---------------- */
let AC = null, master = null, musicOn = false, musicTimer = null, nextNote = 0, melodyIdx = 0, drone = null;
function initAudio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain(); master.gain.value = muted ? 0 : 0.55; master.connect(AC.destination);
  } catch (e) { AC = null; }
}
function tone(freq, dur, type = 'sine', vol = 0.2, slide = 0, delay = 0) {
  if (!AC || muted) return;
  const t = AC.currentTime + delay;
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
}
let noiseBuf = null;
function noise(dur, vol, freq = 1200, delay = 0) {
  if (!AC || muted) return;
  if (!noiseBuf) { noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const t = AC.currentTime + delay;
  const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.05);
}
const SFX = {
  shoot() { tone(1100, 0.12, 'triangle', 0.12, -600); noise(0.06, 0.08, 3000); },
  jump() { tone(320, 0.14, 'square', 0.05, 260); },
  hit() { noise(0.09, 0.25, 900); tone(180, 0.08, 'square', 0.06, -60); },
  kill() { noise(0.25, 0.3, 500); tone(300, 0.25, 'sawtooth', 0.08, -220); },
  hurt() { tone(260, 0.35, 'sawtooth', 0.14, -170); noise(0.15, 0.2, 400); },
  lotus() { tone(988, 0.1, 'sine', 0.13); tone(1480, 0.18, 'sine', 0.1, 0, 0.07); },
  jewel() { [1319, 1568, 1976, 2637].forEach((f, i) => tone(f, 0.18, 'sine', 0.09, 0, i * 0.06)); },
  heal() { [523, 659, 784].forEach((f, i) => tone(f, 0.2, 'triangle', 0.1, 0, i * 0.07)); },
  astra() { tone(200, 1.0, 'sawtooth', 0.15, 1400); noise(0.8, 0.3, 2500); tone(100, 1.2, 'sine', 0.3, -40); },
  boss() { tone(110, 1.2, 'sawtooth', 0.15, -40); tone(116, 1.2, 'sawtooth', 0.12, -40); noise(1, 0.15, 200); },
  win() { [587, 659, 740, 880, 988, 1175].forEach((f, i) => tone(f, 0.3, 'triangle', 0.12, 0, i * 0.11)); },
  select() { tone(660, 0.08, 'sine', 0.12); tone(990, 0.1, 'sine', 0.1, 0, 0.05); },
  fire() { noise(0.3, 0.15, 700); tone(160, 0.3, 'sawtooth', 0.05, -80); },
  splash() { noise(0.4, 0.25, 600); }
};
// Light background music: raga Bhupali (S R G P D) over a tanpura-like drone
const SA = 146.83, SCALE = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4, 5 / 2];
function startMusic() {
  if (!AC || musicOn) return;
  musicOn = true; nextNote = AC.currentTime + 0.1;
  try {
    drone = [];
    [SA / 2, SA * 3 / 4, SA].forEach((f, i) => {
      const o = AC.createOscillator(), g = AC.createGain();
      o.type = 'triangle'; o.frequency.value = f; g.gain.value = i === 2 ? 0.012 : 0.025;
      o.connect(g); g.connect(master); o.start(); drone.push(o);
    });
  } catch (e) { }
  musicTimer = setInterval(() => {
    if (!AC || muted) return;
    while (nextNote < AC.currentTime + 0.4) {
      const beat = melodyIdx % 16;
      // tabla-like pulse
      if (beat % 4 === 0) noise(0.12, 0.06, 180, nextNote - AC.currentTime);
      if (beat % 4 === 2) noise(0.06, 0.035, 2200, nextNote - AC.currentTime);
      if (Math.random() < 0.55) {
        melodyIdx += 0;
        const step = SCALE[Math.floor(hash(melodyIdx, 7) * SCALE.length)];
        tone(SA * 2 * step, 0.45, 'sine', 0.035, 0, nextNote - AC.currentTime);
      }
      melodyIdx++;
      nextNote += 0.27;
    }
  }, 120);
}
function setMuted(m) {
  muted = m; store.set('muted', m);
  if (master) master.gain.value = m ? 0 : 0.55;
}

/* ---------------- input ---------------- */
const keys = {};
const input = { left: false, right: false, jump: false, shoot: false, astra: false };
const prev = { jump: false, shoot: false, astra: false };
const pressed = { jump: false, shoot: false, astra: false };
let touches = new Map();
let tapQueue = [];
let showTouchUI = IS_TOUCH;

window.addEventListener('keydown', e => {
  initAudio();
  keys[e.code] = true;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.code === 'Escape' || e.code === 'KeyP') onBack();
  if (e.code === 'Enter' || (e.code === 'Space' && state !== 'play')) tapQueue.push({ key: 'enter' });
  showTouchUI = false;
});
window.addEventListener('keyup', e => { keys[e.code] = false; });

function toLogical(e) {
  return { x: (e.clientX * dpr - offX) / scale, y: (e.clientY * dpr - offY) / scale };
}
cv.addEventListener('pointerdown', e => {
  e.preventDefault(); initAudio();
  if (e.pointerType === 'touch') showTouchUI = true;
  const p = toLogical(e);
  touches.set(e.pointerId, p);
  tapQueue.push(p);
  try { cv.setPointerCapture(e.pointerId); } catch (err) { }
});
cv.addEventListener('pointermove', e => { if (touches.has(e.pointerId)) touches.set(e.pointerId, toLogical(e)); });
const endTouch = e => { touches.delete(e.pointerId); };
cv.addEventListener('pointerup', endTouch);
cv.addEventListener('pointercancel', endTouch);
cv.addEventListener('contextmenu', e => e.preventDefault());

function btnLayout() {
  return {
    left: { x: 62, y: H - 62, r: 40 },
    right: { x: 158, y: H - 62, r: 40 },
    jump: { x: VW - 66, y: H - 70, r: 44 },
    shoot: { x: VW - 162, y: H - 52, r: 38 },
    astra: { x: VW - 122, y: H - 152, r: 32 },
    pause: { x: VW - 28, y: 26, r: 20 }
  };
}
function readInput() {
  input.left = !!(keys.ArrowLeft || keys.KeyA);
  input.right = !!(keys.ArrowRight || keys.KeyD);
  input.jump = !!(keys.ArrowUp || keys.KeyW || keys.Space || keys.KeyZ);
  input.shoot = !!(keys.KeyJ || keys.KeyX || keys.ControlLeft || keys.KeyF);
  input.astra = !!(keys.KeyK || keys.KeyC || keys.ShiftLeft);
  const b = btnLayout();
  for (const p of touches.values()) {
    if (state === 'play' && level && level.kind === 'fly') {
      if (Math.hypot(p.x - b.astra.x, p.y - b.astra.y) < b.astra.r * 1.3) input.astra = true;
      else if (Math.hypot(p.x - b.pause.x, p.y - b.pause.y) > b.pause.r * 1.4) input.jump = true;
      continue;
    }
    if (p.x < 220 && p.y > H * 0.45) {
      if (p.x < (b.left.x + b.right.x) / 2) input.left = true; else input.right = true;
    }
    for (const k of ['jump', 'shoot', 'astra']) {
      const c = b[k];
      if (Math.hypot(p.x - c.x, p.y - c.y) < c.r * 1.3) input[k] = true;
    }
  }
  for (const k of ['jump', 'shoot', 'astra']) { pressed[k] = input[k] && !prev[k]; prev[k] = input[k]; }
}

/* ---------------- themes & chapters ---------------- */
const THEMES = {
  forest: { sky: ['#6fbbe8', '#dff3ff'], sun: '#fff6c8', far: '#7fb08a', mid: '#3f7d4f', near: '#2c5e39', earth: '#6b4a2b', earth2: '#5a3d22', top: '#5cb85c', top2: '#3e8e41', plat: '#8d6e46', deco: 'trees' },
  dusk: { sky: ['#e9774a', '#ffd9a0'], sun: '#fff0b0', far: '#b86a4e', mid: '#6d3b2e', near: '#4a261f', earth: '#5e3b24', earth2: '#4d301d', top: '#c9a227', top2: '#9c7c17', plat: '#7a5634', deco: 'trees' },
  rock: { sky: ['#f2ad68', '#fde7c3'], sun: '#fff3d0', far: '#c7905d', mid: '#94603a', near: '#6e4528', earth: '#8a6a4f', earth2: '#76583f', top: '#9bb35a', top2: '#7a9142', plat: '#a08b74', deco: 'rocks' },
  lanka: { sky: ['#230c2b', '#9a3324'], sun: '#ffcf7a', far: '#4a1b37', mid: '#2a0e25', near: '#170715', earth: '#4d3a36', earth2: '#3b2c29', top: '#c9a227', top2: '#8d7018', plat: '#b8962e', deco: 'towers' },
  ocean: { sky: ['#3d93d8', '#d3efff'], sun: '#fffbe0' }
};

const CHAPTERS = [
  {
    name: 'Exile to Dandaka', theme: 'forest', kind: 'plat', end: 'goal', goalType: 'ashram',
    gen: { seed: 101, len: 150, types: ['r', 'r', 'b'], enemyP: 0.55, gapP: 0.12, thornP: 0.1 },
    story: [
      'Ayodhya rejoiced: Prince Rama was to be crowned king. But Queen Kaikeyi claimed two old boons from King Dasharatha, and Rama was sent to live fourteen years in the forest.',
      'Rama accepted his exile with a calm heart. Sita, his wife, and Lakshmana, his loyal brother, walked beside him into the deep Dandaka forest.',
      'Rakshasas haunted these woods, troubling the gentle sages. Protect the forest and reach the hermitage of the sages!'
    ],
    scene: 'exile'
  },
  {
    name: 'The Golden Deer', theme: 'dusk', kind: 'plat', end: 'deer',
    gen: { seed: 202, len: 110, types: ['r', 'b', 'a'], enemyP: 0.6, gapP: 0.14, thornP: 0.12 },
    story: [
      'In Panchavati, a wondrous golden deer with silver spots wandered near the hut. Sita wished to have it.',
      'But it was no deer. It was the demon Maricha in disguise, sent by Ravana, the ten-headed king of Lanka.',
      'Chase the golden deer and strike it with your arrows. Beware: it can vanish and reappear!'
    ],
    scene: 'deer'
  },
  {
    name: 'Kishkindha', theme: 'rock', kind: 'plat', end: 'goal', goalType: 'hanuman', jewels: 5,
    gen: { seed: 303, len: 170, types: ['r', 'a', 'b', 'r'], enemyP: 0.6, gapP: 0.16, thornP: 0.12 },
    story: [
      'Maricha fell, crying out in Rama\'s voice. While the brothers were away, Ravana seized Sita and carried her off to Lanka in his flying chariot.',
      'As she was taken, Sita dropped her jewels to the earth, leaving a trail for Rama to follow.',
      'Follow the trail through the rocky hills of Kishkindha, land of the vanaras. Gather Sita\'s jewels and find Hanuman!'
    ],
    scene: 'kishkindha'
  },
  {
    name: "Hanuman's Leap", theme: 'ocean', kind: 'fly', distance: 11500,
    story: [
      'Sugriva, king of the vanaras, became Rama\'s ally. Mighty Hanuman, son of the Wind, offered to cross the ocean to Lanka.',
      'Hanuman grew to the size of a mountain and leapt into the sky from Mount Mahendra.',
      'Hold to fly higher, release to glide down. Dodge the rocks and sea demons, and beware the serpent Surasa!'
    ],
    scene: 'leap'
  },
  {
    name: 'Siege of Lanka', theme: 'lanka', kind: 'plat', end: 'goal', goalType: 'gate',
    gen: { seed: 404, len: 190, types: ['r', 'a', 'b', 'g', 'g'], enemyP: 0.7, gapP: 0.16, thornP: 0.14 },
    story: [
      'Hanuman found Sita in the Ashoka grove and gave her Rama\'s ring. Then he set Lanka ablaze with his burning tail and returned with the news.',
      'The vanara army built a bridge of floating stones across the sea. Ravana\'s brother Vibhishana, a man of dharma, joined Rama.',
      'The great war has begun. Fight through the ramparts of golden Lanka!'
    ],
    scene: 'bridge'
  },
  {
    name: 'Ravana', theme: 'lanka', kind: 'plat', end: 'ravana',
    gen: { seed: 505, len: 26, types: ['r'], enemyP: 0, gapP: 0, thornP: 0 },
    story: [
      'Ravana\'s generals had fallen, and the giant Kumbhakarna too. At last the ten-headed king himself strode onto the battlefield.',
      'Vibhishana warned: "His heads grow back each time they are cut. Only the Brahmastra, the weapon of Brahma, can end him."',
      'Fill your divine meter with lotuses and strike Ravana down with the Brahmastra!'
    ],
    scene: 'ravana'
  }
];
const ENDING = [
  'Ravana fell, and the war was over. Sita was free at last, and Vibhishana was crowned king of Lanka.',
  'The fourteen years of exile had ended. Rama, Sita, Lakshmana and Hanuman flew home to Ayodhya in the Pushpaka chariot.',
  'The people lit endless rows of lamps to welcome them home, and the whole city glowed. That night is remembered still, as Diwali, the festival of lights.',
  'Rama ruled with justice and kindness, and his reign was remembered as Rama Rajya. Jai Shri Ram!'
];

/* ---------------- game state ---------------- */
let state = 'title';       // title, select, story, play, pause, over, clear, ending
let chapterIdx = 0;
let storyPage = 0, storyLines = [], storyNext = null;
let level = null;
let player = null;
let ents = [], arrows = [], shots = [], parts = [], floats = [], pickups = [];
let cam = { x: 0, y: 0, shake: 0 };
let time = 0, stateT = 0, flash = 0, msg = null;
let score = 0;
let uiButtons = [];
let godMode = false;
let last = performance.now();

function setState(s) { state = s; stateT = 0; uiButtons = []; }

/* ---------------- level generation ---------------- */
function buildLevel(ci) {
  const ch = CHAPTERS[ci], g = ch.gen, R = rng(g.seed);
  const rows = 14;
  const arenaW = 26;
  const extra = ch.end === 'goal' ? 14 : arenaW + 1;
  const cols = g.len + extra;
  const map = new Uint8Array(rows * cols);
  const L = { ci, ch, kind: 'plat', rows, cols, map, theme: THEMES[ch.theme], spawns: [], arena: null, w: cols * T, h: rows * T, jewels: 0, jewelsTotal: ch.jewels || 0 };
  const set = (c, r, v) => { if (c >= 0 && c < cols && r >= 0 && r < rows) map[r * cols + c] = v; };
  const fillCol = (c, h) => { for (let r = rows - h; r < rows; r++) set(c, r, 1); };
  const gy = h => (rows - h) * T; // y of ground top
  let h = 3, c = 0;
  for (; c < 10; c++) fillCol(c, h);
  L.start = { x: 3 * T, y: gy(h) - 44 };
  let lastGap = false;
  const flatSeg = (n, allowStuff) => {
    const s = c;
    for (let i = 0; i < n; i++) fillCol(c++, h);
    if (!allowStuff) return;
    let usedMid = false;
    if (n >= 6 && R() < g.thornP) {
      const tc = s + 2 + Math.floor(R() * (n - 4));
      set(tc, rows - h - 1, 3); usedMid = true;
      if (R() < 0.4 && tc + 1 < s + n - 1) set(tc + 1, rows - h - 1, 3);
      L.spawns.push({ t: 'lotus', x: tc * T + 16, y: gy(h) - 110 });
    }
    if (n >= 5 && R() < g.enemyP) {
      const type = g.types[Math.floor(R() * g.types.length)];
      const ec = usedMid ? s + n - 2 : s + Math.floor(n / 2);
      if (type === 'b') L.spawns.push({ t: 'b', x: ec * T, y: gy(h) - 110 - R() * 40 });
      else L.spawns.push({ t: type, x: ec * T, y: gy(h) - 60 });
    }
    if (R() < 0.55) {
      const lc = s + 1 + Math.floor(R() * (n - 1));
      const k = R() < 0.5 ? 3 : 1;
      for (let i = 0; i < k; i++) L.spawns.push({ t: 'lotus', x: (lc + i) * T + 16 - (k - 1) * 16, y: gy(h) - 40 - (k === 3 && i === 1 ? 20 : 0) });
    }
    if (R() < 0.07) L.spawns.push({ t: 'mango', x: (s + 1) * T + 16, y: gy(h) - 30 });
  };
  while (c < g.len) {
    const k = R();
    if (k < g.gapP && !lastGap) {
      const gw = 2 + (R() < 0.45 ? 1 : 0);
      if (R() < 0.35) { // platform bridging a wide gap with a lotus
        for (let i = 0; i < gw + 1; i++) set(c + i, rows - h - 2, 2);
        L.spawns.push({ t: 'lotus', x: (c + 1) * T + 16, y: gy(h + 2) - 30 });
        c += gw + 1;
      } else c += gw;
      for (let i = 0; i < 3; i++) fillCol(c++, h);
      lastGap = true; continue;
    }
    lastGap = false;
    if (k < g.gapP + 0.22) {
      const d = [-2, -1, 1, 2][Math.floor(R() * 4)];
      h = clamp(h + d, 2, 6);
      flatSeg(4 + Math.floor(R() * 4), true);
    } else if (k < g.gapP + 0.38) {
      const n = 7;
      const s = c;
      flatSeg(n, false);
      const pr = rows - h - 3;
      for (let i = 1; i < 5; i++) set(s + i, pr, 2);
      for (let i = 1; i < 5; i++) L.spawns.push({ t: 'lotus', x: (s + i) * T + 16, y: pr * T - 22 });
      if (R() < 0.5 && g.enemyP > 0) L.spawns.push({ t: g.types[Math.floor(R() * g.types.length)], x: (s + 5) * T, y: gy(h) - 60 });
    } else flatSeg(5 + Math.floor(R() * 5), true);
  }
  // jewels spread evenly along the route
  if (ch.jewels) {
    for (let i = 0; i < ch.jewels; i++) {
      const jc = Math.floor(12 + (g.len - 20) * (i + 0.5) / ch.jewels);
      let top = rows; for (let r = 0; r < rows; r++) if (map[r * cols + jc] === 1) { top = r; break; }
      if (top >= rows) { top = rows - 3; set(jc, top, 2); }
      L.spawns.push({ t: 'jewel', x: jc * T + 16, y: top * T - 44 });
    }
  }
  if (ch.end === 'goal') {
    while (c < cols) fillCol(c++, h);
    L.goal = { x: (cols - 7) * T, y: gy(h) - 80, w: 64, h: 80, type: ch.goalType };
  } else {
    h = 3;
    const a0 = c;
    while (c < cols) fillCol(c++, h);
    for (let r = 0; r < rows; r++) set(cols - 1, r, 1);
    L.arena = { x0: a0 * T, x1: (cols - 1) * T, trigger: (a0 + 3) * T, ground: gy(h), active: false, boss: ch.end };
    if (ch.end === 'ravana') L.start = { x: (a0 - 12) * T, y: gy(h) - 44 };
  }
  return L;
}
const tileAt = (c, r) => (c < 0 || r < 0 || r >= level.rows || c >= level.cols) ? (c < 0 || c >= level.cols ? 1 : 0) : level.map[r * level.cols + c];
const solidAt = (c, r) => tileAt(c, r) === 1;

/* ---------------- physics ---------------- */
function moveBody(b, dt, oneWay = true) {
  b.hitWall = false;
  b.x += b.vx * dt;
  const top = Math.floor((b.y + 2) / T), bot = Math.floor((b.y + b.h - 2) / T);
  if (b.vx > 0) {
    const c = Math.floor((b.x + b.w) / T);
    for (let r = top; r <= bot; r++) if (solidAt(c, r)) { b.x = c * T - b.w - 0.01; b.vx = 0; b.hitWall = true; break; }
  } else if (b.vx < 0) {
    const c = Math.floor(b.x / T);
    for (let r = top; r <= bot; r++) if (solidAt(c, r)) { b.x = (c + 1) * T + 0.01; b.vx = 0; b.hitWall = true; break; }
  }
  if (level.arena && level.arena.active) {
    if (b.x < level.arena.x0) { b.x = level.arena.x0; b.vx = 0; b.hitWall = true; }
  }
  const prevBottom = b.y + b.h;
  b.y += b.vy * dt;
  b.onGround = false;
  const l = Math.floor((b.x + 1) / T), rr = Math.floor((b.x + b.w - 1) / T);
  if (b.vy >= 0) {
    const r = Math.floor((b.y + b.h) / T);
    for (let c = l; c <= rr; c++) {
      const t = tileAt(c, r);
      if (t === 1 || (oneWay && t === 2 && prevBottom <= r * T + 1 && !b.dropping)) {
        b.y = r * T - b.h; b.vy = 0; b.onGround = true; b.groundTile = t; break;
      }
    }
  } else {
    const r = Math.floor(b.y / T);
    for (let c = l; c <= rr; c++) if (solidAt(c, r)) { b.y = (r + 1) * T; b.vy = 0; break; }
  }
}

/* ---------------- entities ---------------- */
function makeEnemy(s) {
  const base = { type: s.t, x: s.x, y: s.y, vx: 0, vy: 0, dir: -1, t: Math.random() * 10, hurtT: 0, dead: false, cool: rand(1, 2.5) };
  switch (s.t) {
    case 'r': return Object.assign(base, { w: 24, h: 42, hp: 2, speed: 55, color: Math.random() < 0.5 ? '#b83a2f' : '#3f8a4a' });
    case 'a': return Object.assign(base, { w: 24, h: 42, hp: 2, speed: 0 });
    case 'b': return Object.assign(base, { w: 30, h: 20, hp: 1, by: s.y, ox: s.x, speed: 70 });
    case 'g': return Object.assign(base, { w: 34, h: 54, hp: 5, speed: 40, charge: 0 });
    case 'deer': return Object.assign(base, { w: 46, h: 38, hp: 14, max: 14, speed: 210, phaseT: 4, ghost: 0, boss: true, name: 'Maricha, the Golden Deer' });
    case 'ravana': return Object.assign(base, { w: 84, h: 156, hp: 60, max: 60, boss: true, name: 'Ravana, King of Lanka', tx: s.x, moveT: 3, atkT: 2.5, pat: 0, final: false, lostHeads: 0, regrowT: 0 });
  }
}
function startLevel(ci) {
  chapterIdx = ci;
  const ch = CHAPTERS[ci];
  ents = []; arrows = []; shots = []; parts = []; floats = []; pickups = [];
  score = 0; flash = 0; msg = null;
  if (ch.kind === 'fly') {
    level = { ci, ch, kind: 'fly', theme: THEMES.ocean, dist: 0, goal: ch.distance, obstacles: [], spawnT: 1.5, surasa: false, done: false, lotusT: 2 };
    player = { x: 190, y: 170, vy: 0, hp: 5, maxHp: 5, inv: 0, meter: 0, lotus: 0, r: 16, t: 0, dead: false };
    cam = { x: 0, y: 0, shake: 0 };
  } else {
    level = buildLevel(ci);
    player = { x: level.start.x, y: level.start.y, w: 18, h: 44, vx: 0, vy: 0, face: 1, onGround: false, hp: 5, maxHp: 5, inv: 0, meter: ci === 5 ? 40 : 0, lotus: 0, coyote: 0, jumpBuf: 0, shootT: 0, shootAnim: 0, t: 0, dead: false, safe: { x: level.start.x, y: level.start.y } };
    for (const s of level.spawns) {
      if (s.t === 'lotus' || s.t === 'mango' || s.t === 'jewel') pickups.push({ t: s.t, x: s.x - 10, y: s.y - 10, w: 20, h: 20, by: s.y - 10, ph: Math.random() * 6 });
      else ents.push(makeEnemy(s));
    }
    cam = { x: clamp(player.x - VW * 0.35, 0, level.w - VW), y: level.h - H, shake: 0 };
  }
  setState('play');
  startMusic();
}

function addParts(x, y, n, color, spd = 160, life = 0.6, size = 3, grav = 300) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = Math.random() * spd;
    parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - spd * 0.3, life: life * rand(0.6, 1), max: life, color, size: size * rand(0.6, 1.3), grav });
  }
}
function addFloat(x, y, s, color = '#ffe27a') { floats.push({ x, y, s, color, life: 1.1 }); }
function showMsg(s, dur = 3, color = '#fff') { msg = { s, t: dur, color }; }

function hurtPlayer(src) {
  if (player.inv > 0 || player.dead || godMode) return;
  player.hp--; player.inv = 1.3; flash = 0.25; cam.shake = 8;
  SFX.hurt();
  if (level.kind === 'plat') {
    const dir = src ? Math.sign(player.x + player.w / 2 - (src.x + (src.w || 0) / 2)) || -player.face : -player.face;
    player.vx = dir * 260; player.vy = -320; player.knockT = 0.25;
    addParts(player.x + 9, player.y + 20, 12, '#ff6b6b');
  } else addParts(player.x, player.y, 12, '#ff6b6b');
  if (player.hp <= 0) { player.dead = true; player.deadT = 1.4; }
}
function damageEnemy(e, dmg, a) {
  if (e.dead) return;
  if (e.type === 'deer' && e.ghost > 0) { addParts(e.x + e.w / 2, e.y + 10, 5, '#fff7c2', 80); return; }
  if (e.type === 'ravana') {
    if (e.final && !(a && a.astra)) {
      e.regrowT = 0.4; addParts(e.x + e.w / 2, e.y + 30, 8, '#ffd76b', 120);
      if (!e.hintT || e.hintT <= 0) { showMsg('His heads grow back! Use the Brahmastra!', 2.5, '#ffd76b'); e.hintT = 4; }
      return;
    }
  }
  e.hp -= dmg; e.hurtT = 0.15;
  if (!e.boss) { e.vx += (a ? Math.sign(a.vx) : 1) * 80; }
  SFX.hit();
  addParts(e.x + e.w / 2, e.y + e.h / 2, 6, e.type === 'deer' ? '#ffd700' : '#ff8a3d', 140, 0.4);
  if (e.type === 'ravana') {
    const lost = Math.floor((1 - e.hp / e.max) * 9);
    if (lost > e.lostHeads) { e.lostHeads = lost; cam.shake = 10; addParts(e.x + e.w / 2, e.y + 10, 25, '#ffcf5a', 220, 0.8, 4); SFX.boss(); }
    if (e.hp <= 0 && !e.final) {
      e.final = true; e.hp = 1; e.lostHeads = 0; e.regrowT = 1;
      showMsg('Ravana\'s heads grow back! Vibhishana: "Strike with the Brahmastra!"', 4.5, '#ffd76b');
      SFX.boss(); cam.shake = 14;
      return;
    }
    if (e.final && a && a.astra) { killEnemy(e); }
    return;
  }
  if (e.hp <= 0) killEnemy(e);
}
function killEnemy(e) {
  e.dead = true;
  SFX.kill();
  const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
  addParts(cx, cy, e.boss ? 60 : 18, e.boss ? '#ffd700' : '#5a2a5a', e.boss ? 300 : 180, e.boss ? 1.4 : 0.7, 4);
  addParts(cx, cy, 10, '#ffe9a8', 120, 0.6, 2);
  const pts = e.boss ? 1000 : e.type === 'g' ? 150 : 100;
  score += pts; addFloat(cx, e.y - 6, '+' + pts);
  player.meter = Math.min(100, player.meter + (e.boss ? 0 : 8));
  if (!e.boss && Math.random() < 0.12) pickups.push({ t: 'mango', x: cx - 10, y: e.y + e.h - 26, w: 20, h: 20, by: e.y + e.h - 26, ph: 0 });
  if (e.type === 'deer') {
    showMsg('The deer was Maricha in disguise!', 3, '#ffd76b');
    level.bossDown = 2.8; cam.shake = 16;
  }
  if (e.type === 'ravana') {
    level.bossDown = 4; cam.shake = 25; flash = 0.8; SFX.win();
    showMsg('Ravana is defeated! Victory to Rama!', 4, '#ffd76b');
    for (const o of ents) if (o !== e && !o.dead) killEnemy(o);
    shots = [];
  }
}

/* ---------------- update: platform levels ---------------- */
function updatePlat(dt) {
  const p = player;
  p.t += dt;
  if (p.dead) {
    p.deadT -= dt; p.vy += 900 * dt; p.y += p.vy * dt * 0.3;
    if (p.deadT <= 0) setState('over');
    updateFx(dt); return;
  }
  // horizontal
  const ax = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const accel = p.onGround ? 1600 : 1000, max = 200;
  if (ax) { p.vx += ax * accel * dt; p.face = ax; }
  else { const f = (p.onGround ? 1500 : 400) * dt; p.vx = Math.abs(p.vx) <= f ? 0 : p.vx - Math.sign(p.vx) * f; }
  if (p.knockT > 0) p.knockT -= dt; else p.vx = clamp(p.vx, -max, max);
  // jump
  p.coyote = p.onGround ? 0.09 : p.coyote - dt;
  p.jumpBuf = pressed.jump ? 0.12 : p.jumpBuf - dt;
  if (p.jumpBuf > 0 && p.coyote > 0) { p.vy = -640; p.coyote = 0; p.jumpBuf = 0; p.jumpHeld = true; SFX.jump(); addParts(p.x + 9, p.y + p.h, 5, '#d9c9a3', 60, 0.3, 2, 100); }
  if (!input.jump && p.vy < -200 && p.jumpHeld) { p.vy = -200; p.jumpHeld = false; }
  if (p.vy >= 0) p.jumpHeld = false;
  p.vy = Math.min(p.vy + 1800 * dt, 900);
  moveBody(p, dt);
  if (p.onGround && p.groundTile === 1) {
    const c = Math.floor((p.x + p.w / 2) / T), r = Math.floor((p.y + p.h + 2) / T);
    if (solidAt(c, r) && solidAt(Math.floor(p.x / T), r) && solidAt(Math.floor((p.x + p.w) / T), r)) p.safe = { x: p.x, y: p.y };
  }
  // fell
  if (p.y > level.h + 40) {
    hurtPlayer(null);
    if (!p.dead) { p.x = p.safe.x; p.y = p.safe.y - 4; p.vx = 0; p.vy = 0; }
  }
  // thorns
  {
    const l = Math.floor((p.x + 3) / T), r2 = Math.floor((p.x + p.w - 3) / T), rr = Math.floor((p.y + p.h - 4) / T);
    for (let c = l; c <= r2; c++) if (tileAt(c, rr) === 3 && (p.y + p.h) > rr * T + 14) hurtPlayer({ x: c * T, w: T });
  }
  // shooting
  p.shootT -= dt; p.shootAnim -= dt;
  if ((pressed.shoot || (input.shoot && p.shootT < -0.15)) && p.shootT <= 0) {
    arrows.push({ x: p.face > 0 ? p.x + p.w : p.x - 26, y: p.y + 18, w: 26, h: 4, vx: p.face * 560, life: 0.9, dmg: 1 });
    p.shootT = 0.28; p.shootAnim = 0.15; SFX.shoot();
  }
  if (pressed.astra) {
    if (p.meter >= 100) {
      p.meter = 0;
      arrows.push({ x: p.face > 0 ? p.x + p.w : p.x - 60, y: p.y + 8, w: 60, h: 22, vx: p.face * 620, life: 1.6, dmg: 12, astra: true, hits: new Set() });
      SFX.astra(); flash = 0.35; cam.shake = 12; p.shootAnim = 0.3;
      showMsg('BRAHMASTRA!', 1.4, '#9fe8ff');
    } else if (!msg || msg.t < 0.5) showMsg('Collect lotuses to charge the divine meter', 1.6, '#cde');
  }
  if (p.inv > 0) p.inv -= dt;

  // arena trigger
  const A = level.arena;
  if (A && !A.active && p.x > A.trigger) {
    A.active = true;
    if (A.boss === 'deer') { ents.push(makeEnemy({ t: 'deer', x: A.x1 - 160, y: A.ground - 60 })); showMsg('The golden deer appears!', 2.5, '#ffd76b'); }
    else { const r = makeEnemy({ t: 'ravana', x: A.x1 - 200, y: A.ground - 156 }); ents.push(r); showMsg('Ravana, the ten-headed king!', 3, '#ff9a7a'); level.lotusRain = 4; }
    SFX.boss(); cam.shake = 10;
  }
  if (A && A.active && A.boss === 'ravana' && !level.bossDown) {
    level.lotusRain -= dt;
    const boss = ents.find(e => e.type === 'ravana');
    const rate = boss && boss.final ? 2.2 : 5.5;
    if (level.lotusRain <= 0) {
      level.lotusRain = rate;
      const x = rand(A.x0 + 40, Math.min(A.x1 - 40, A.x0 + VW - 60));
      pickups.push({ t: 'lotus', x, y: A.ground - 160 - rand(0, 60), w: 20, h: 20, by: A.ground - 34, ph: 0, falling: true, vy: 0 });
    }
  }

  // enemies
  for (const e of ents) {
    if (e.dead) continue;
    if (Math.abs(e.x - p.x) > VW * 1.3 && !e.boss) continue;
    e.t += dt; e.hurtT -= dt;
    updateEnemy(e, dt);
    if (!e.dead && p.inv <= 0) {
      const hb = e.type === 'ravana' ? { x: e.x + 14, y: e.y + 30, w: e.w - 28, h: e.h - 30 } : e;
      if ((e.type !== 'deer' || e.ghost <= 0) && overlap(p, hb)) hurtPlayer(e);
    }
  }
  ents = ents.filter(e => !e.dead);
  // arrows
  for (const a of arrows) {
    a.x += a.vx * dt; a.life -= dt;
    if (a.astra) { if (Math.random() < 0.9) parts.push({ x: a.x + (a.vx > 0 ? 0 : a.w), y: a.y + rand(0, a.h), vx: -a.vx * 0.1, vy: rand(-40, 40), life: 0.5, max: 0.5, color: Math.random() < 0.5 ? '#9fe8ff' : '#fff', size: 4, grav: 0 }); }
    else {
      const c = Math.floor((a.x + (a.vx > 0 ? a.w : 0)) / T), r = Math.floor((a.y + 2) / T);
      if (solidAt(c, r)) { a.life = 0; addParts(a.x + (a.vx > 0 ? a.w : 0), a.y, 4, '#c8a46a', 80, 0.3, 2); }
    }
    for (const e of ents) {
      if (e.dead) continue;
      const hb = e.type === 'ravana' ? { x: e.x + 10, y: e.y, w: e.w - 20, h: e.h } : e;
      if (overlap(a, hb)) {
        if (a.astra) { if (!a.hits.has(e)) { a.hits.add(e); damageEnemy(e, a.dmg, a); } }
        else { damageEnemy(e, a.dmg, a); a.life = 0; break; }
      }
    }
    if (a.astra) for (const s of shots) if (overlap(a, s)) s.life = 0;
  }
  arrows = arrows.filter(a => a.life > 0);
  // enemy shots
  for (const s of shots) {
    s.t = (s.t || 0) + dt;
    if (s.kind === 'meteor' && s.t < s.warn) continue;
    s.vy += (s.grav || 0) * dt;
    s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
    if (s.kind === 'wave') { if (Math.random() < 0.6) parts.push({ x: s.x + rand(0, s.w), y: s.y + s.h, vx: rand(-20, 20), vy: rand(-120, -40), life: 0.5, max: 0.5, color: Math.random() < 0.5 ? '#ff7b22' : '#ffd23f', size: 4, grav: -50 }); }
    else if (s.kind !== 'meteor') { const c = Math.floor((s.x + s.w / 2) / T), r = Math.floor((s.y + s.h / 2) / T); if (solidAt(c, r)) { s.life = 0; addParts(s.x, s.y, 5, '#ff8a3d', 80, 0.3); } }
    else if (s.y + s.h > level.arena.ground) { s.life = 0; addParts(s.x + s.w / 2, level.arena.ground, 14, '#ff8a3d', 160, 0.5); SFX.fire(); cam.shake = 4; }
    if (s.life > 0 && overlap(p, { x: s.x + 3, y: s.y + 3, w: s.w - 6, h: s.h - 6 })) { hurtPlayer(s); if (s.kind !== 'wave') s.life = 0; }
  }
  shots = shots.filter(s => s.life > 0);
  // pickups
  for (const k of pickups) {
    if (k.falling) { k.vy += 300 * dt; k.y += k.vy * dt; if (k.y >= k.by) { k.y = k.by; k.falling = false; } }
    else k.y = k.by + Math.sin(time * 3 + k.ph) * 3;
    if (!k.got && overlap(p, k)) {
      k.got = true;
      if (k.t === 'lotus') { p.lotus++; score += 10; p.meter = Math.min(100, p.meter + (level.arena && level.arena.boss === 'ravana' ? 25 : 10)); SFX.lotus(); addParts(k.x + 10, k.y + 10, 8, '#ff9ec7', 90, 0.5, 2, 0); if (p.meter >= 100 && !p.readyShown) { p.readyShown = true; showMsg('Divine meter full! Press the ASTRA button', 2.5, '#9fe8ff'); } }
      else if (k.t === 'mango') { p.hp = Math.min(p.maxHp, p.hp + 1); score += 20; SFX.heal(); addFloat(k.x + 10, k.y, '+1 life', '#9f9'); }
      else if (k.t === 'jewel') { level.jewels++; score += 250; SFX.jewel(); addFloat(k.x + 10, k.y, 'Sita\'s jewel ' + level.jewels + '/' + level.jewelsTotal, '#bdf'); addParts(k.x + 10, k.y + 10, 16, '#9fdcff', 140, 0.6, 2, 0); }
    }
  }
  pickups = pickups.filter(k => !k.got);
  if (p.meter < 100) p.readyShown = false;

  // goal
  if (level.goal && !level.finished && overlap(p, level.goal)) { level.finished = true; finishLevel(); }
  if (level.bossDown) { level.bossDown -= dt; if (level.bossDown <= 0 && !level.finished) { level.finished = true; finishLevel(); } }

  // camera
  let minX = 0, maxX = level.w - VW;
  if (A && A.active) { minX = A.x0; maxX = Math.max(A.x0, A.x1 + T - VW); }
  const tx = clamp(p.x + p.w / 2 - VW * 0.4 + p.face * 30, minX, maxX);
  cam.x = A && A.active ? lerp(cam.x, tx, Math.min(1, dt * 3)) : lerp(cam.x, tx, Math.min(1, dt * 6));
  cam.x = clamp(cam.x, minX, maxX);
  const ty = clamp(p.y - H * 0.55, 0, level.h - H);
  cam.y = lerp(cam.y, ty, Math.min(1, dt * 5));
  updateFx(dt);
}

function groundAhead(e) {
  const c = Math.floor((e.dir > 0 ? e.x + e.w + 2 : e.x - 2) / T), r = Math.floor((e.y + e.h + 4) / T);
  return tileAt(c, r) === 1 || tileAt(c, r) === 2;
}
function updateEnemy(e, dt) {
  const p = player;
  const dx = (p.x + p.w / 2) - (e.x + e.w / 2), dy = (p.y + p.h / 2) - (e.y + e.h / 2);
  switch (e.type) {
    case 'r': {
      const chase = Math.abs(dx) < 220 && Math.abs(dy) < 60;
      if (chase && e.onGround) e.dir = Math.sign(dx) || e.dir;
      const sp = chase ? 85 : e.speed;
      e.vx = lerp(e.vx, e.dir * sp, Math.min(1, dt * 6));
      e.vy = Math.min(e.vy + 1800 * dt, 900);
      moveBody(e, dt);
      if (e.onGround && (e.hitWall || !groundAhead(e))) { e.dir *= -1; e.vx = 0; }
      break;
    }
    case 'a': {
      e.dir = Math.sign(dx) || -1;
      e.vy = Math.min(e.vy + 1800 * dt, 900); e.vx = lerp(e.vx, 0, dt * 5);
      moveBody(e, dt);
      e.cool -= dt;
      if (e.cool <= 0 && Math.abs(dx) < 420 && Math.abs(dy) < 160) {
        e.cool = rand(2, 2.8);
        const a = Math.atan2(dy - 6, dx);
        shots.push({ x: e.x + e.w / 2 - 7, y: e.y + 14, w: 14, h: 14, vx: Math.cos(a) * 190, vy: Math.sin(a) * 190, life: 3, kind: 'orb' });
        SFX.fire();
      }
      break;
    }
    case 'b': {
      if (Math.abs(dx) < 260 && Math.abs(dy) < 200) {
        e.dir = Math.sign(dx) || 1;
        e.x += e.dir * 75 * dt;
        e.by = lerp(e.by, p.y - 10, dt * 0.8);
      } else {
        e.x += e.dir * e.speed * dt;
        if (Math.abs(e.x - e.ox) > 110) e.dir = Math.sign(e.ox - e.x);
      }
      e.y = e.by + Math.sin(e.t * 3.2) * 22;
      if (e.vx) { e.x += e.vx * dt; e.vx = lerp(e.vx, 0, dt * 4); }
      break;
    }
    case 'g': {
      e.cool -= dt;
      if (e.charge > 0) { e.charge -= dt; e.vx = e.dir * 230; }
      else {
        if (Math.abs(dx) < 240 && Math.abs(dy) < 60 && e.cool <= 0) { e.dir = Math.sign(dx) || e.dir; e.charge = 0.9; e.cool = 2.5; tone(90, 0.3, 'sawtooth', 0.08, -30); }
        e.vx = lerp(e.vx, e.dir * e.speed, Math.min(1, dt * 5));
      }
      e.vy = Math.min(e.vy + 1800 * dt, 900);
      moveBody(e, dt);
      if (e.onGround && (e.hitWall || !groundAhead(e))) { e.dir *= -1; e.vx = 0; e.charge = 0; }
      break;
    }
    case 'deer': {
      const A = level.arena;
      e.phaseT -= dt;
      if (e.ghost > 0) {
        e.ghost -= dt;
        if (e.ghost <= 0) { e.x = Math.random() < 0.5 ? A.x0 + 40 : Math.min(A.x1, A.x0 + VW) - 90; e.dir = e.x < p.x ? 1 : -1; addParts(e.x + e.w / 2, e.y + e.h / 2, 20, '#ffd700', 140); }
      } else if (e.phaseT <= 0 && e.hp < e.max * 0.85) {
        e.ghost = 1.3; e.phaseT = rand(3.5, 5.5);
        addParts(e.x + e.w / 2, e.y + e.h / 2, 20, '#fff4b0', 140);
      }
      const rage = e.hp < e.max / 2 ? 1.35 : 1;
      e.vx = e.dir * e.speed * rage;
      e.vy = Math.min(e.vy + 1700 * dt, 900);
      if (e.onGround && Math.random() < dt * 1.2) { e.vy = -rand(420, 600); }
      const rightLimit = Math.min(A.x1, A.x0 + VW) - e.w - 4;
      moveBody(e, dt);
      if (e.x > rightLimit) { e.x = rightLimit; e.dir = -1; }
      if (e.hitWall || e.x <= A.x0 + 2) e.dir = e.x < A.x0 + 40 ? 1 : -1;
      break;
    }
    case 'ravana': updateRavana(e, dt, dx); break;
  }
}
function updateRavana(e, dt, dx) {
  const A = level.arena, p = player;
  if (level.bossDown) return;
  const right = Math.min(A.x1, A.x0 + VW) - e.w - 10;
  e.moveT -= dt; e.regrowT -= dt; if (e.hintT) e.hintT -= dt;
  if (e.moveT <= 0) { e.moveT = rand(2.5, 4.5); e.tx = rand(A.x0 + VW * 0.45, right); }
  e.x = lerp(e.x, e.tx, dt * 0.8);
  e.y = A.ground - e.h + Math.sin(e.t * 1.6) * 4 - 6;
  e.dir = dx < 0 ? -1 : 1;
  const hpFrac = e.final ? 0.2 : e.hp / e.max;
  e.atkT -= dt * (1.6 - hpFrac * 0.6);
  if (e.atkT <= 0) {
    e.atkT = 2.2;
    const pat = e.pat++ % 4;
    const hx = e.x + e.w / 2, hy = e.y + 24;
    if (pat === 0 || pat === 2 && Math.random() < 0.5) {
      const n = hpFrac < 0.5 ? 5 : 3;
      const base = Math.atan2(p.y + 20 - hy, p.x + 9 - hx);
      for (let i = 0; i < n; i++) {
        const a = base + (i - (n - 1) / 2) * 0.22;
        shots.push({ x: hx - 9, y: hy - 9, w: 18, h: 18, vx: Math.cos(a) * 210, vy: Math.sin(a) * 210, life: 4, kind: 'orb' });
      }
      SFX.fire();
    } else if (pat === 1) {
      const dir = p.x < e.x ? -1 : 1;
      shots.push({ x: dir < 0 ? e.x - 30 : e.x + e.w, y: A.ground - 30, w: 30, h: 30, vx: dir * 230, vy: 0, life: 4, kind: 'wave' });
      SFX.fire(); cam.shake = 5;
    } else if (pat === 2) {
      const n = ents.filter(o => o.type === 'b').length;
      if (n < 3) for (let i = 0; i < 2; i++) { const b = makeEnemy({ t: 'b', x: hx + rand(-40, 40), y: e.y + 10 }); b.by = e.y - 20 - i * 30; ents.push(b); }
      showMsg('Ravana summons his demons!', 1.6, '#f9a');
    } else {
      for (let i = 0; i < 4; i++) {
        const x = clamp(p.x + rand(-160, 160), A.x0 + 10, A.x0 + VW - 30);
        shots.push({ x, y: cam.y - 40, w: 22, h: 26, vx: 0, vy: 380, life: 4, kind: 'meteor', warn: 0.6 + i * 0.25 });
      }
    }
  }
}

function updateFx(dt) {
  for (const q of parts) { q.vy += q.grav * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; }
  parts = parts.filter(q => q.life > 0);
  if (parts.length > 500) parts.splice(0, parts.length - 500);
  for (const f of floats) { f.y -= 30 * dt; f.life -= dt; }
  floats = floats.filter(f => f.life > 0);
  if (msg) { msg.t -= dt; if (msg.t <= 0) msg = null; }
  if (flash > 0) flash -= dt;
  cam.shake = Math.max(0, cam.shake - dt * 30);
}

/* ---------------- update: flight level ---------------- */
function updateFly(dt) {
  const p = player, L = level;
  p.t += dt;
  if (p.dead) { p.deadT -= dt; p.vy += 600 * dt; p.y += p.vy * dt; if (p.deadT <= 0) setState('over'); updateFx(dt); return; }
  const speed = 190 + Math.min(70, L.dist / 160);
  if (!L.done) L.dist += speed * dt;
  if (input.jump) p.vy -= 1500 * dt;
  p.vy += 750 * dt;
  p.vy = clamp(p.vy, -330, 300);
  p.y += p.vy * dt;
  if (p.y < 22) { p.y = 22; p.vy = Math.max(0, p.vy); }
  const sea = H - 34;
  if (p.y > sea - 6) { p.y = sea - 6; p.vy = -380; if (p.inv <= 0) { SFX.splash(); addParts(p.x, sea, 16, '#bfe6ff', 160, 0.6, 3); } hurtPlayer(null); }
  if (p.inv > 0) p.inv -= dt;
  if (pressed.astra && p.meter >= 100) {
    p.meter = 0; SFX.astra(); flash = 0.4; cam.shake = 10;
    for (const o of L.obstacles) if (o.kind !== 'surasa' && o.kind !== 'lotus' && o.x < VW + 40) { o.dead = true; addParts(o.x, o.y, 14, '#ffd27a', 160); }
    showMsg('Hanuman roars! The way is cleared!', 2, '#ffd76b');
  }
  // spawning
  const prog = L.dist / L.goal;
  L.spawnT -= dt;
  if (!L.done && prog < 0.96 && L.spawnT <= 0) {
    const r = Math.random();
    L.spawnT = rand(0.85, 1.35) - prog * 0.35;
    if (r < 0.38) L.obstacles.push({ kind: 'rock', x: VW + 40, y: rand(50, sea - 70), r: rand(16, 26), bob: Math.random() * 6, vx: -rand(0, 60), rot: 0 });
    else if (r < 0.6) {
      const gapC = rand(110, sea - 110), gap = 150 - prog * 25;
      L.obstacles.push({ kind: 'cloudTop', x: VW + 40, y: 0, w: 60, h: gapC - gap / 2 });
      L.obstacles.push({ kind: 'stack', x: VW + 40, y: gapC + gap / 2, w: 60, h: sea - (gapC + gap / 2) + 30 });
      L.spawnT += 0.5;
    } else if (r < 0.82) L.obstacles.push({ kind: 'serpent', x: VW + rand(40, 160), y: sea + 30, vy: -rand(380, 470), r: 18, t: 0 });
    else L.obstacles.push({ kind: 'bird', x: VW + 40, y: rand(40, sea - 100), r: 14, t: 0, by: 0 });
  }
  L.lotusT -= dt;
  if (!L.done && L.lotusT <= 0) { L.lotusT = rand(1.2, 2); L.obstacles.push({ kind: 'lotus', x: VW + 40, y: rand(50, sea - 60), r: 12 }); }
  if (!L.surasa && prog > 0.45) {
    L.surasa = true;
    L.obstacles.push({ kind: 'surasa', x: VW + 60, y: 150, w: 230, h: sea - 150 + 40, t: 0 });
    showMsg('Surasa, mother of serpents, rises from the sea! Fly high!', 3.5, '#ffb0b0');
    SFX.boss();
    L.spawnT = 2.8;
  }
  for (const o of L.obstacles) {
    o.x -= (speed + (o.vx ? -o.vx : 0)) * dt;
    if (o.kind === 'rock') { o.y += Math.sin(time * 2 + o.bob) * 20 * dt; o.rot += dt; }
    if (o.kind === 'serpent') { o.t += dt; o.vy += 520 * dt; o.y += o.vy * dt; if (o.y > sea + 60 && o.vy > 0) o.dead = true; }
    if (o.kind === 'bird') { o.t += dt; o.y += Math.sin(o.t * 4) * 40 * dt + Math.sign(p.y - o.y) * 30 * dt; }
    if (o.kind === 'surasa') { o.t += dt; o.y = 150 + Math.sin(o.t * 1.5) * 12; }
    if (o.x < -300) o.dead = true;
    if (o.dead) continue;
    let hit = false;
    if (o.r) hit = Math.hypot(o.x - p.x, o.y - p.y) < o.r + p.r - 4;
    else hit = p.x + p.r - 4 > o.x && p.x - p.r + 4 < o.x + o.w && p.y + p.r - 4 > o.y && p.y - p.r + 4 < o.y + o.h;
    if (hit) {
      if (o.kind === 'lotus') { o.dead = true; p.lotus++; score += 10; p.meter = Math.min(100, p.meter + 12); SFX.lotus(); addParts(o.x, o.y, 8, '#ff9ec7', 90, 0.5, 2, 0); if (p.meter >= 100 && !p.readyShown) { p.readyShown = true; showMsg('Meter full! Tap ASTRA to clear the way', 2.2, '#9fe8ff'); } }
      else hurtPlayer(o);
    }
  }
  if (p.meter < 100) p.readyShown = false;
  L.obstacles = L.obstacles.filter(o => !o.dead);
  if (!L.done && L.dist >= L.goal) { L.done = true; L.doneT = 2.5; showMsg('Hanuman lands in Lanka!', 2.5, '#ffd76b'); SFX.win(); score += 500; }
  if (L.done) { L.doneT -= dt; p.x += 80 * dt; if (L.doneT <= 0 && !L.finished) { L.finished = true; finishLevel(); } }
  updateFx(dt);
}

function finishLevel() {
  const ci = chapterIdx;
  if (level.kind === 'plat' && level.jewelsTotal) score += 0;
  score += player.hp * 100;
  if (!best[ci] || score > best[ci]) { best[ci] = score; store.set('best', best); }
  if (ci + 1 > unlocked && ci + 1 < CHAPTERS.length) { unlocked = ci + 1; store.set('unlocked', unlocked); }
  if (ci === CHAPTERS.length - 1) { store.set('finished', true); }
  SFX.win();
  setState('clear');
}

/* ---------------- drawing: characters ---------------- */
function drawRama(x, y, f, t, opts = {}) {
  const { moving = false, air = false, shooting = false, skin = '#3d6fd6', skinD = '#2c56b0', cloth = '#f4c430', sash = '#d1362f', bow = true } = opts;
  ctx.save(); ctx.translate(x, y); ctx.scale(f, 1);
  const sw = moving && !air ? Math.sin(t * 14) : 0;
  ctx.lineCap = 'round';
  // back leg & arm
  ctx.strokeStyle = skinD; ctx.lineWidth = 5;
  if (air) { line(-2, -16, -7, -5); line(-7, -5, -3, 0); } else line(-2, -16, -2 - sw * 7, -1);
  // quiver
  ctx.save(); ctx.rotate(-0.35); ctx.fillStyle = '#7a4a22'; ctx.fillRect(-15, -44, 6, 20);
  ctx.fillStyle = '#e8d9b0'; ctx.fillRect(-15, -48, 2, 5); ctx.fillRect(-12, -49, 2, 6); ctx.restore();
  // front leg
  ctx.strokeStyle = skin;
  if (air) { line(3, -16, 7, -8); line(7, -8, 4, -1); } else line(3, -16, 3 + sw * 7, -1);
  // dhoti
  poly([-8, -26, 8, -26, 9, -14, 2, -11, -9, -14], cloth);
  ctx.fillStyle = sash; ctx.fillRect(-8, -27, 16, 3);
  // torso
  ctx.fillStyle = skin; rrect(-7, -40, 14, 15, 4); ctx.fill();
  ctx.strokeStyle = '#f7e7b0'; ctx.lineWidth = 1.2; line(-5, -39, 5, -27); // sacred thread
  ctx.fillStyle = '#f4c430'; ctx.fillRect(-6, -40, 12, 2);  // necklace
  // head
  circle(0, -46, 7, skin);
  ctx.fillStyle = '#1b1430'; ctx.beginPath(); ctx.arc(-1, -46, 7.5, Math.PI * 0.6, Math.PI * 1.6); ctx.fill();
  // crown (mukut)
  poly([-6, -51, 6, -51, 5, -60, 1, -64, -3, -60, -6, -58], '#f2c230');
  circle(0, -57, 1.8, '#e0313d');
  ctx.fillStyle = '#fff'; ctx.fillRect(3, -48, 2.5, 2); ctx.fillStyle = '#111'; ctx.fillRect(4, -48, 1.5, 2);
  ctx.fillStyle = '#e8b04a'; ctx.fillRect(-1, -42, 1.5, 3); // earring
  // bow arm
  ctx.strokeStyle = skin; ctx.lineWidth = 4;
  const ext = shooting ? 15 : 11;
  line(3, -37, ext, -32);
  if (bow) {
    ctx.strokeStyle = '#8b4a1a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(ext - 8, -32, 16, -1.05, 1.05); ctx.stroke();
    ctx.strokeStyle = '#eee'; ctx.lineWidth = 0.8;
    const bx = ext - 8 + Math.cos(1.05) * 16, by = Math.sin(1.05) * 16;
    const pull = shooting ? -6 : 0;
    ctx.beginPath(); ctx.moveTo(bx, -32 - by); ctx.lineTo(ext - 8 + pull + 4, -32); ctx.lineTo(bx, -32 + by); ctx.stroke();
  }
  ctx.restore();
}
function drawSita(x, y, f) {
  ctx.save(); ctx.translate(x, y); ctx.scale(f, 1);
  poly([-9, 0, 9, 0, 6, -26, -6, -26], '#c8202f');
  ctx.fillStyle = '#f2c230'; ctx.fillRect(-9, -3, 18, 3);
  ctx.fillStyle = '#e8b68a'; rrect(-6, -38, 12, 13, 4); ctx.fill();
  poly([-7, -38, 7, -38, 8, -20, -2, -26], '#e0483a');
  circle(0, -44, 6.5, '#e8b68a');
  ctx.fillStyle = '#1b1430'; ctx.beginPath(); ctx.arc(-1, -45, 7, Math.PI * 0.8, Math.PI * 1.9); ctx.fill();
  ctx.fillRect(-9, -44, 4, 22);
  circle(1.5, -48, 1.2, '#d01d2c');
  ctx.fillStyle = '#f2c230'; ctx.fillRect(-4, -52, 8, 2);
  ctx.fillStyle = '#111'; ctx.fillRect(3, -45, 1.5, 1.5);
  ctx.restore();
}
function drawHanuman(x, y, f, t, flying = false) {
  ctx.save(); ctx.translate(x, y); ctx.scale(f, 1);
  const fur = '#d9772b', furD = '#b65c1b', face = '#f0b27a';
  // tail
  ctx.strokeStyle = furD; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-6, -18);
  if (flying) ctx.bezierCurveTo(-24, -14, -30, -30 + Math.sin(t * 6) * 6, -20, -40);
  else ctx.bezierCurveTo(-22, -12, -26, -36, -16, -44 + Math.sin(t * 3) * 3);
  ctx.stroke();
  if (flying) {
    // stretched flying pose: body horizontal-ish
    ctx.rotate(-0.25);
  }
  ctx.strokeStyle = fur; ctx.lineWidth = 6;
  if (flying) { line(-4, -14, -16, -8); line(2, -14, -12, -4); }
  else { line(-4, -16, -5, -1); line(4, -16, 5, -1); }
  poly([-9, -26, 9, -26, 8, -13, -8, -13], '#c9302c');
  ctx.fillStyle = '#f2c230'; ctx.fillRect(-9, -27, 18, 3);
  ctx.fillStyle = fur; rrect(-9, -42, 18, 17, 6); ctx.fill();
  ctx.fillStyle = '#f2c230'; ctx.fillRect(-7, -42, 14, 2);
  circle(0, -49, 8, fur);
  ctx.fillStyle = face; ctx.beginPath(); ctx.ellipse(3, -47, 5.5, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#111'; ctx.fillRect(3, -51, 1.8, 1.8);
  ctx.strokeStyle = '#8a3b12'; ctx.lineWidth = 1; line(2, -45, 6, -45);
  poly([-6, -55, 6, -55, 4, -62, 0, -64, -4, -62], '#f2c230');
  // arm with mace (gada)
  ctx.strokeStyle = fur; ctx.lineWidth = 5;
  if (flying) { line(4, -38, 18, -48); ctx.strokeStyle = '#8a6a1a'; ctx.lineWidth = 3; line(18, -48, 26, -58); circle(28, -61, 7, '#e2b231'); circle(28, -61, 3, '#f8e08a'); }
  else { line(5, -37, 12, -30); ctx.strokeStyle = '#8a6a1a'; ctx.lineWidth = 3; line(12, -30, 14, -48); circle(14, -52, 7, '#e2b231'); circle(14, -52, 3, '#f8e08a'); }
  ctx.restore();
}
function drawRakshasa(e) {
  const x = e.x + e.w / 2, y = e.y + e.h, f = e.dir, t = e.t;
  ctx.save(); ctx.translate(x, y); ctx.scale(f, 1);
  const skin = e.type === 'a' ? '#7b3fa0' : e.color || '#b83a2f';
  const dark = e.type === 'a' ? '#5a2c78' : '#7a2620';
  const sw = Math.sin(t * 10);
  ctx.strokeStyle = dark; ctx.lineWidth = 6; ctx.lineCap = 'round';
  line(-4, -14, -4 - sw * 5, -1); line(4, -14, 4 + sw * 5, -1);
  poly([-10, -24, 10, -24, 9, -12, -9, -12], '#2a2a2a');
  ctx.fillStyle = skin; rrect(-10, -38, 20, 16, 5); ctx.fill();
  circle(0, -43, 9, skin);
  // horns
  poly([-6, -49, -10, -58, -3, -51], '#f1ead2'); poly([4, -51, 9, -59, 7, -49], '#f1ead2');
  // eyes & tusks
  ctx.fillStyle = '#ffe14a'; ctx.fillRect(2, -46, 4, 3); ctx.fillStyle = '#000'; ctx.fillRect(4, -46, 1.6, 3);
  poly([3, -39, 5, -35, 6, -39], '#fff'); poly([7, -39, 8, -36, 9, -39], '#fff');
  ctx.fillStyle = '#300'; ctx.fillRect(2, -40, 7, 1.5);
  if (e.type === 'a') {
    ctx.strokeStyle = skin; ctx.lineWidth = 4; line(4, -34, 13, -32);
    ctx.strokeStyle = '#3a2410'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(6, -32, 13, -1.1, 1.1); ctx.stroke();
  } else {
    ctx.strokeStyle = skin; ctx.lineWidth = 5; line(6, -34, 12, -26 + sw * 2);
    ctx.save(); ctx.translate(12, -26); ctx.rotate(-0.9 + sw * 0.3);
    ctx.fillStyle = '#5b3a1e'; ctx.fillRect(-2, -20, 5, 22); circle(0.5, -22, 5.5, '#4a2e17');
    ctx.restore();
  }
  ctx.restore();
}
function drawBrute(e) {
  const x = e.x + e.w / 2, y = e.y + e.h, f = e.dir, t = e.t;
  ctx.save(); ctx.translate(x, y); ctx.scale(f, 1);
  const sw = Math.sin(t * (e.charge > 0 ? 18 : 7));
  ctx.strokeStyle = '#3c4a34'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  line(-7, -18, -7 - sw * 6, -1); line(7, -18, 7 + sw * 6, -1);
  poly([-15, -30, 15, -30, 14, -15, -14, -15], '#6b1f1f');
  ctx.fillStyle = '#5d7350'; rrect(-16, -50, 32, 22, 8); ctx.fill();
  ctx.fillStyle = '#c9a227'; ctx.fillRect(-16, -32, 32, 4);
  circle(2, -55, 11, '#5d7350');
  poly([-6, -62, -14, -74, -2, -65], '#efe6cc'); poly([6, -64, 13, -75, 10, -61], '#efe6cc');
  ctx.fillStyle = e.charge > 0 ? '#ff3b3b' : '#ffd23f'; ctx.fillRect(5, -59, 5, 3);
  poly([6, -49, 8, -44, 10, -49], '#fff'); poly([11, -49, 12, -45, 14, -49], '#fff');
  ctx.strokeStyle = '#5d7350'; ctx.lineWidth = 7; line(10, -44, 20, -34);
  ctx.save(); ctx.translate(20, -34); ctx.rotate(-0.6 + (e.charge > 0 ? 0.6 : sw * 0.2));
  ctx.fillStyle = '#6d6d6d'; ctx.fillRect(-2, -28, 5, 30); circle(0.5, -30, 9, '#8a8a8a'); circle(0.5, -30, 4, '#5a5a5a');
  ctx.restore();
  ctx.restore();
}
function drawBat(e) {
  const x = e.x + e.w / 2, y = e.y + e.h / 2, fl = Math.sin(e.t * 18);
  ctx.save(); ctx.translate(x, y); ctx.scale(e.dir, 1);
  poly([0, 0, -18, -6 - fl * 10, -24, 4, -12, 2, -6, 8], '#3b1f4a');
  poly([0, 0, 18, -6 - fl * 10, 24, 4, 12, 2, 6, 8], '#3b1f4a');
  circle(0, 0, 8, '#5a2c6e');
  poly([-4, -6, -6, -13, -1, -7], '#5a2c6e'); poly([4, -6, 6, -13, 1, -7], '#5a2c6e');
  ctx.fillStyle = '#ff4040'; ctx.fillRect(1, -3, 3, 2.5); ctx.fillRect(-4, -3, 3, 2.5);
  ctx.restore();
}
function drawDeer(e) {
  const x = e.x + e.w / 2, y = e.y + e.h, t = e.t;
  ctx.save(); ctx.translate(x, y); ctx.scale(e.dir, 1);
  if (e.ghost > 0) ctx.globalAlpha = 0.25 + Math.sin(time * 30) * 0.1;
  ctx.shadowColor = '#ffd700'; ctx.shadowBlur = 14;
  const sw = e.onGround ? Math.sin(t * 16) : 0.6;
  ctx.strokeStyle = '#c9971c'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  line(-14, -16, -16 - sw * 7, -1); line(-8, -16, -8 + sw * 7, -1); line(10, -16, 9 + sw * 7, -1); line(15, -16, 17 - sw * 7, -1);
  ctx.fillStyle = '#f2c230'; ctx.beginPath(); ctx.ellipse(0, -22, 20, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#f5f5ff'; for (let i = 0; i < 6; i++) circle(-12 + i * 5, -24 + (i % 2) * 5, 1.8, '#f0f4ff');
  poly([14, -26, 24, -40, 30, -36, 20, -22], '#f2c230');
  ctx.fillStyle = '#f2c230'; ctx.beginPath(); ctx.ellipse(28, -40, 7, 5, 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#111'; ctx.fillRect(29, -42, 2, 2);
  ctx.strokeStyle = '#e8e0c0'; ctx.lineWidth = 2;
  line(25, -44, 22, -56); line(22, -56, 18, -60); line(23, -52, 28, -58); line(28, -44, 30, -56); line(30, -56, 34, -59);
  poly([-20, -24, -26, -28, -22, -20], '#fff');
  ctx.restore();
}
function drawRavana(e) {
  const x = e.x + e.w / 2, y = e.y + e.h, t = e.t;
  ctx.save(); ctx.translate(x, y); ctx.scale(e.dir, 1);
  if (e.hurtT > 0) ctx.filter = 'brightness(1.8)';
  // aura
  const g = ctx.createRadialGradient(0, -90, 10, 0, -90, 110);
  g.addColorStop(0, e.final ? 'rgba(255,60,60,0.35)' : 'rgba(255,140,40,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(-120, -210, 240, 220);
  // legs
  ctx.strokeStyle = '#2d4a7a'; ctx.lineWidth = 13; ctx.lineCap = 'round';
  line(-14, -50, -18, -2); line(14, -50, 18, -2);
  ctx.fillStyle = '#c9a227'; ctx.fillRect(-26, -6, 16, 6); ctx.fillRect(10, -6, 16, 6);
  // dhoti
  poly([-30, -80, 30, -80, 34, -42, 0, -36, -34, -42], '#7a1020');
  ctx.fillStyle = '#e0b030'; ctx.fillRect(-30, -82, 60, 6);
  // torso + armor
  ctx.fillStyle = '#3a5a8c'; rrect(-30, -122, 60, 44, 12); ctx.fill();
  poly([-24, -120, 24, -120, 18, -92, 0, -84, -18, -92], '#d4a72c');
  circle(0, -104, 6, '#e0313d');
  // arms (twenty arms suggested by six)
  ctx.strokeStyle = '#3a5a8c'; ctx.lineWidth = 9;
  const s = Math.sin(t * 2) * 0.15;
  for (let i = 0; i < 3; i++) {
    const a1 = -0.6 + i * 0.5 + s;
    line(-26, -112, -26 - Math.cos(a1) * 34, -112 + Math.sin(a1) * 30);
    line(26, -112, 26 + Math.cos(a1) * 34, -112 + Math.sin(a1) * 30);
  }
  // sword
  ctx.save(); ctx.translate(58, -120); ctx.rotate(-0.5 + Math.sin(t * 2) * 0.2);
  ctx.fillStyle = '#d8dde6'; poly([-3, 0, 3, 0, 2, -52, 0, -60, -2, -52], '#d8dde6');
  ctx.fillStyle = '#c9a227'; ctx.fillRect(-8, -2, 16, 4); ctx.fillRect(-2, 0, 4, 12);
  ctx.restore();
  // shield
  circle(-62, -96, 16, '#8a6a1a'); circle(-62, -96, 11, '#c9a227'); circle(-62, -96, 4, '#e0313d');
  // ten heads in an arc; outer heads are cut away first as he weakens
  const lost = e.lostHeads || 0;
  for (let idx = 0; idx < 10; idx++) {
    const off = idx - 4.5, rank = Math.abs(off);
    const hx = off * 14, hy = -134 - (4.5 - rank) * 2.5;
    const order = [0, 2, 4, 6, 8, 9, 7, 5, 3, 1].indexOf(idx); // removal order: outermost first
    const headLost = order < lost;
    if (headLost) { circle(hx, hy + 6, 4, e.regrowT > 0 ? '#ffd76b' : '#5a1010'); continue; }
    const sz = rank < 1 ? 11 : 9.5;
    circle(hx, hy, sz, '#3a5a8c');
    ctx.fillStyle = '#ffe14a'; ctx.fillRect(hx + 2, hy - 3, 4, 3);
    ctx.fillStyle = '#111'; ctx.fillRect(hx + 4, hy - 3, 1.5, 3);
    ctx.fillStyle = '#1a1a2a'; ctx.fillRect(hx - 1, hy + 4, 7, 2);
    poly([hx - sz * 0.7, hy - sz + 2, hx + sz * 0.7, hy - sz + 2, hx + sz * 0.55, hy - sz - 11, hx, hy - sz - 16, hx - sz * 0.55, hy - sz - 11], '#e0b030');
    circle(hx, hy - sz - 5, 2, '#e0313d');
  }
  ctx.filter = 'none';
  ctx.restore();
}
function drawLotus(x, y, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  for (let i = -2; i <= 2; i++) {
    ctx.save(); ctx.rotate(i * 0.42);
    ctx.fillStyle = i % 2 ? '#ff8fbf' : '#ffb3d4';
    ctx.beginPath(); ctx.ellipse(0, -6, 3.6, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  circle(0, 0, 2.6, '#ffd23f');
  ctx.fillStyle = '#3c9a5a'; ctx.beginPath(); ctx.ellipse(0, 3, 9, 2.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
function drawMango(x, y) {
  ctx.fillStyle = '#ffb02e'; ctx.beginPath(); ctx.ellipse(x, y, 8, 9.5, 0.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff7a2e'; ctx.beginPath(); ctx.ellipse(x + 2, y + 3, 5, 5, 0.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3c9a5a'; ctx.beginPath(); ctx.ellipse(x + 4, y - 10, 5, 2.5, -0.5, 0, Math.PI * 2); ctx.fill();
}
function drawJewel(x, y) {
  ctx.save(); ctx.translate(x, y);
  ctx.shadowColor = '#9fdcff'; ctx.shadowBlur = 12;
  poly([0, -11, 9, -3, 0, 11, -9, -3], '#5ec8ff');
  poly([0, -11, 4, -3, 0, 11, -4, -3], '#c9f0ff');
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#f2c230'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

/* ---------------- drawing: world ---------------- */
function drawSky(th, w) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, th.sky[0]); g.addColorStop(1, th.sky[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, H);
}
function hills(base, amp, color, off, freq, seed) {
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, H);
  for (let x = 0; x <= VW + 20; x += 16) {
    const X = x + off;
    const y = base - (Math.sin(X * freq + seed) * 0.6 + Math.sin(X * freq * 2.3 + seed * 2) * 0.3 + Math.sin(X * freq * 5.1) * 0.1) * amp;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(VW + 20, H); ctx.closePath(); ctx.fill();
}
function drawBackground(th, cx, cy) {
  drawSky(th, VW);
  const yo = -cy * 0.05;
  ctx.save(); ctx.translate(0, yo);
  // sun / moon
  const sx = VW * 0.78 - cx * 0.02;
  if (th === THEMES.lanka) {
    circle(sx, 70, 26, '#ffe6b0'); circle(sx + 9, 64, 24, th.sky[0]);
    for (let i = 0; i < 40; i++) { const s = hash(i, 3); circle((hash(i, 1) * VW * 1.2 - cx * 0.01) % VW, hash(i, 2) * 150, s * 1.4, 'rgba(255,255,255,' + (0.3 + s * 0.6) + ')'); }
  } else {
    const g = ctx.createRadialGradient(sx, 70, 5, sx, 70, 70);
    g.addColorStop(0, th.sun); g.addColorStop(0.35, th.sun); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(sx - 70, 0, 140, 140);
  }
  hills(H * 0.55, 60, th.far, cx * 0.15, 0.006, 1);
  // mid layer decoration
  const off = cx * 0.4;
  if (th.deco === 'towers') {
    ctx.fillStyle = th.mid;
    for (let i = Math.floor(off / 70) - 1; i < Math.floor(off / 70) + VW / 70 + 2; i++) {
      const x = i * 70 - off, h1 = 60 + hash(i, 9) * 90, w1 = 30 + hash(i, 4) * 20, base = H * 0.72;
      ctx.fillRect(x, base - h1, w1, h1 + 200);
      poly([x - 4, base - h1, x + w1 + 4, base - h1, x + w1 / 2, base - h1 - 30 - hash(i, 5) * 20], th.mid);
      ctx.fillStyle = 'rgba(255,190,80,0.55)';
      for (let k = 0; k < 4; k++) if (hash(i, k + 20) > 0.4) ctx.fillRect(x + 6 + (k % 2) * (w1 - 16), base - h1 + 16 + Math.floor(k / 2) * 22, 5, 8);
      ctx.fillStyle = th.mid;
    }
    // fire glow
    const g = ctx.createLinearGradient(0, H * 0.5, 0, H);
    g.addColorStop(0, 'rgba(255,90,20,0)'); g.addColorStop(1, 'rgba(255,90,20,0.25)');
    ctx.fillStyle = g; ctx.fillRect(0, H * 0.5, VW, H * 0.5);
  } else if (th.deco === 'rocks') {
    hills(H * 0.66, 70, th.mid, cx * 0.35, 0.011, 4);
    for (let i = Math.floor(off / 110) - 1; i < Math.floor(off / 110) + VW / 110 + 2; i++) {
      const x = i * 110 - off + hash(i, 1) * 40, hh = 40 + hash(i, 2) * 60;
      poly([x, H * 0.8, x + 14, H * 0.8 - hh, x + 34, H * 0.8 - hh - 10, x + 50, H * 0.8], th.near);
    }
  } else {
    hills(H * 0.68, 40, th.mid, cx * 0.3, 0.01, 3);
    for (let i = Math.floor(off / 60) - 1; i < Math.floor(off / 60) + VW / 60 + 2; i++) {
      const x = i * 60 - off + hash(i, 7) * 30, hh = 70 + hash(i, 8) * 60, base = H * 0.82;
      ctx.fillStyle = th.near; ctx.fillRect(x - 3, base - hh * 0.5, 6, hh * 0.5 + 100);
      if (hash(i, 6) > 0.5) { // palm-like
        for (let k = 0; k < 5; k++) { ctx.save(); ctx.translate(x, base - hh * 0.5); ctx.rotate(-1.3 + k * 0.65); ctx.fillStyle = th.near; ctx.beginPath(); ctx.ellipse(18, 0, 20, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
      } else {
        circle(x, base - hh * 0.55, 22 + hash(i, 3) * 10, th.near);
        circle(x - 14, base - hh * 0.45, 16, th.near); circle(x + 14, base - hh * 0.45, 16, th.near);
      }
    }
  }
  ctx.restore();
}
function drawTiles() {
  const th = level.theme;
  const c0 = Math.floor(cam.x / T) - 1, c1 = Math.ceil((cam.x + VW) / T) + 1;
  const r0 = Math.max(0, Math.floor(cam.y / T)), r1 = Math.min(level.rows - 1, Math.ceil((cam.y + H) / T));
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    const t = tileAt(c, r); if (!t || c < 0 || c >= level.cols) continue;
    const x = c * T, y = r * T;
    if (t === 1) {
      ctx.fillStyle = (c + r) % 2 ? th.earth : th.earth2; ctx.fillRect(x, y, T, T);
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      if (hash(c, r) > 0.5) ctx.fillRect(x + hash(c, r + 1) * 22, y + hash(c + 1, r) * 22, 6, 4);
      if (!solidAt(c, r - 1)) {
        ctx.fillStyle = th.top; ctx.fillRect(x, y, T, 8);
        ctx.fillStyle = th.top2; ctx.fillRect(x, y + 8, T, 3);
        if (th === THEMES.forest || th === THEMES.dusk || th === THEMES.rock) { ctx.fillStyle = th.top; for (let k = 0; k < 4; k++) ctx.fillRect(x + 3 + k * 8, y - 3, 2, 4); }
        if (th === THEMES.lanka) { ctx.fillStyle = '#8d7018'; ctx.fillRect(x + 14, y + 2, 4, 4); }
      }
    } else if (t === 2) {
      ctx.fillStyle = th.plat; ctx.fillRect(x, y, T, 10);
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x, y + 8, T, 3);
      ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x, y, T, 2);
      ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(x + T - 2, y, 2, 10);
    } else if (t === 3) {
      for (let k = 0; k < 4; k++) poly([x + k * 8, y + T, x + k * 8 + 4, y + 12, x + k * 8 + 8, y + T], th === THEMES.lanka ? '#9aa0aa' : '#4a6b2f');
      for (let k = 0; k < 4; k++) poly([x + k * 8 + 3, y + 18, x + k * 8 + 4, y + 12, x + k * 8 + 5, y + 18], '#e8e0d0');
    }
  }
}
function drawGoal(g) {
  const x = g.x, y = g.y + g.h;
  if (g.type === 'ashram') {
    poly([x - 10, y - 46, x + 32, y - 80, x + 74, y - 46], '#a77a3c');
    poly([x - 4, y - 50, x + 32, y - 76, x + 68, y - 50], '#c99a52');
    ctx.fillStyle = '#d9b77a'; ctx.fillRect(x, y - 46, 64, 46);
    ctx.fillStyle = '#4a2e17'; ctx.fillRect(x + 24, y - 30, 16, 30);
    ctx.fillStyle = '#e74'; ctx.fillRect(x + 58, y - 98, 3, 52); poly([x + 61, y - 98, x + 82, y - 92, x + 61, y - 86], '#ff8a1e');
    // sage
    circle(x + 80, y - 26, 6, '#e8b68a'); poly([x + 72, y, x + 88, y, x + 84, y - 20, x + 76, y - 20], '#ff9a2e');
    ctx.fillStyle = '#fff'; ctx.fillRect(x + 76, y - 24, 8, 8);
  } else if (g.type === 'hanuman') {
    drawHanuman(x + 34, y, -1, time);
    ctx.fillStyle = '#e74'; ctx.fillRect(x + 4, y - 96, 3, 96); poly([x + 7, y - 96, x + 28, y - 90, x + 7, y - 84], '#ff8a1e');
  } else {
    ctx.fillStyle = '#6a4a1a'; ctx.fillRect(x - 10, y - 110, 84, 110);
    ctx.fillStyle = '#c9a227'; ctx.fillRect(x - 14, y - 116, 92, 10);
    for (let k = 0; k < 5; k++) poly([x - 14 + k * 20, y - 116, x - 4 + k * 20, y - 132, x + 6 + k * 20, y - 116], '#c9a227');
    ctx.fillStyle = '#2a1608'; ctx.beginPath(); ctx.moveTo(x + 8, y); ctx.lineTo(x + 8, y - 60); ctx.arc(x + 32, y - 60, 24, Math.PI, 0); ctx.lineTo(x + 56, y); ctx.fill();
    ctx.fillStyle = '#e74'; ctx.fillRect(x + 31, y - 170, 3, 54); poly([x + 34, y - 170, x + 56, y - 163, x + 34, y - 156], '#ff8a1e');
  }
  // glow beacon
  const a = 0.3 + Math.sin(time * 4) * 0.15;
  ctx.fillStyle = 'rgba(255,230,140,' + a + ')';
  ctx.beginPath(); ctx.ellipse(x + 32, y - 4, 50, 8, 0, 0, Math.PI * 2); ctx.fill();
}
function drawShot(s) {
  if (s.kind === 'meteor') {
    if (s.t < s.warn) {
      const a = 0.3 + 0.3 * Math.sin(time * 20);
      ctx.fillStyle = 'rgba(255,60,30,' + a + ')';
      ctx.beginPath(); ctx.ellipse(s.x + s.w / 2, level.arena.ground - 3, 18, 5, 0, 0, Math.PI * 2); ctx.fill();
      return;
    }
    poly([s.x + 4, s.y, s.x + s.w - 4, s.y, s.x + s.w / 2, s.y - 30], 'rgba(255,170,40,0.6)');
    circle(s.x + s.w / 2, s.y + s.h / 2, 12, '#ff6a1e'); circle(s.x + s.w / 2, s.y + s.h / 2, 6, '#ffe36b');
    return;
  }
  if (s.kind === 'wave') {
    for (let k = 0; k < 3; k++) {
      const fx = s.x + k * 10, fh = 22 + Math.sin(time * 25 + k) * 7;
      poly([fx, s.y + s.h, fx + 5, s.y + s.h - fh, fx + 12, s.y + s.h], k % 2 ? '#ffd23f' : '#ff6a1e');
    }
    return;
  }
  const cx = s.x + s.w / 2, cy = s.y + s.h / 2;
  circle(cx, cy, s.w / 2 + 3, 'rgba(255,100,30,0.35)');
  circle(cx, cy, s.w / 2, '#ff5a1e'); circle(cx, cy, s.w / 4, '#ffe36b');
}
function drawArrow(a) {
  if (a.astra) {
    ctx.save();
    ctx.shadowColor = '#9fe8ff'; ctx.shadowBlur = 20;
    const d = Math.sign(a.vx), tip = d > 0 ? a.x + a.w : a.x, tail = d > 0 ? a.x : a.x + a.w, cy = a.y + a.h / 2;
    ctx.fillStyle = 'rgba(160,230,255,0.5)'; ctx.beginPath(); ctx.ellipse(a.x + a.w / 2, cy, a.w / 2 + 6, a.h / 2 + 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; line(tail, cy, tip, cy);
    poly([tip + d * 16, cy, tip, cy - 10, tip, cy + 10], '#fff');
    ctx.restore(); return;
  }
  const d = Math.sign(a.vx), cy = a.y + 2, tip = d > 0 ? a.x + a.w : a.x, tail = d > 0 ? a.x : a.x + a.w;
  ctx.strokeStyle = '#7a4a22'; ctx.lineWidth = 2; line(tail, cy, tip, cy);
  poly([tip + d * 6, cy, tip, cy - 3.5, tip, cy + 3.5], '#d8dde6');
  ctx.fillStyle = '#d1362f'; ctx.fillRect(d > 0 ? tail : tail - 5, cy - 3, 5, 6);
}
function drawPickup(k) {
  if (k.t === 'lotus') drawLotus(k.x + 10, k.y + 12);
  else if (k.t === 'mango') drawMango(k.x + 10, k.y + 10);
  else drawJewel(k.x + 10, k.y + 10);
}
function drawPlat() {
  const th = level.theme;
  drawBackground(th, cam.x, cam.y);
  ctx.save();
  const sx = cam.shake ? rand(-cam.shake, cam.shake) : 0, sy = cam.shake ? rand(-cam.shake, cam.shake) : 0;
  ctx.translate(-Math.round(cam.x) + sx, -Math.round(cam.y) + sy);
  drawTiles();
  if (level.goal) drawGoal(level.goal);
  if (level.arena && level.arena.active && !level.bossDown) {
    // glowing barrier on left of arena
    const x = level.arena.x0;
    ctx.fillStyle = 'rgba(255,120,60,' + (0.25 + Math.sin(time * 6) * 0.1) + ')';
    ctx.fillRect(x - 6, cam.y, 6, H);
  }
  for (const k of pickups) drawPickup(k);
  for (const e of ents) {
    if (e.x > cam.x + VW + 80 || e.x + e.w < cam.x - 80) continue;
    if (e.hurtT > 0 && e.type !== 'ravana') ctx.globalAlpha = 0.6;
    if (e.type === 'r' || e.type === 'a') drawRakshasa(e);
    else if (e.type === 'b') drawBat(e);
    else if (e.type === 'g') drawBrute(e);
    else if (e.type === 'deer') drawDeer(e);
    else if (e.type === 'ravana') drawRavana(e);
    ctx.globalAlpha = 1;
  }
  const p = player;
  if (!(p.inv > 0 && Math.floor(time * 20) % 2) || p.dead) {
    ctx.save();
    if (p.dead) { ctx.translate(p.x + 9, p.y + 44); ctx.rotate(-p.face * Math.min(1.4, (1.4 - p.deadT) * 3)); ctx.translate(-(p.x + 9), -(p.y + 44)); }
    drawRama(p.x + 9, p.y + 44, p.face, p.t, { moving: Math.abs(p.vx) > 20, air: !p.onGround, shooting: p.shootAnim > 0 });
    ctx.restore();
  }
  for (const a of arrows) drawArrow(a);
  for (const s of shots) drawShot(s);
  drawParts();
  ctx.restore();
}
function drawParts() {
  for (const q of parts) {
    ctx.globalAlpha = clamp(q.life / q.max, 0, 1);
    ctx.fillStyle = q.color; ctx.fillRect(q.x - q.size / 2, q.y - q.size / 2, q.size, q.size);
  }
  ctx.globalAlpha = 1;
  for (const f of floats) {
    ctx.globalAlpha = clamp(f.life, 0, 1);
    text(f.s, f.x, f.y, 13, f.color, 'center', true, 'rgba(0,0,0,0.6)');
  }
  ctx.globalAlpha = 1;
}
function drawFly() {
  const L = level, th = THEMES.ocean, p = player;
  drawSky(th, VW);
  const off = L.dist;
  // sun & clouds
  const g = ctx.createRadialGradient(VW * 0.8, 60, 5, VW * 0.8, 60, 80);
  g.addColorStop(0, '#fffbe0'); g.addColorStop(0.3, '#fff4c0'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(VW * 0.8 - 80, 0, 160, 160);
  for (let i = Math.floor(off * 0.2 / 160) - 1; i < Math.floor(off * 0.2 / 160) + VW / 160 + 2; i++) {
    const x = i * 160 - off * 0.2 + hash(i, 1) * 60, y = 40 + hash(i, 2) * 90;
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.ellipse(x, y, 40, 12, 0, 0, Math.PI * 2); ctx.ellipse(x + 20, y - 8, 24, 12, 0, 0, Math.PI * 2); ctx.fill();
  }
  // distant Lanka when close
  const prog = L.dist / L.goal;
  if (prog > 0.75) {
    const lx = VW + 40 - (prog - 0.75) / 0.25 * (VW * 0.55);
    ctx.fillStyle = '#6a8a3a'; ctx.beginPath(); ctx.ellipse(lx + 120, H - 34, 200, 50, 0, Math.PI, 0); ctx.fill();
    for (let k = 0; k < 7; k++) {
      const tx = lx + 20 + k * 30, th2 = 40 + hash(k, 5) * 50;
      ctx.fillStyle = '#d4a72c'; ctx.fillRect(tx, H - 70 - th2, 18, th2);
      poly([tx - 3, H - 70 - th2, tx + 21, H - 70 - th2, tx + 9, H - 90 - th2], '#e8c04a');
    }
  }
  // sea
  const sea = H - 34;
  const sg = ctx.createLinearGradient(0, sea, 0, H);
  sg.addColorStop(0, '#2c7fc0'); sg.addColorStop(1, '#0f4a80');
  ctx.fillStyle = sg; ctx.fillRect(0, sea, VW, 40);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let x = -((off * 1.0) % 40); x < VW; x += 40) ctx.fillRect(x, sea + 3 + Math.sin(x * 0.1 + time * 3) * 2, 18, 2);
  // obstacles
  for (const o of L.obstacles) {
    if (o.kind === 'rock') {
      ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.rot);
      poly([-o.r, 0, -o.r * 0.6, -o.r * 0.9, o.r * 0.3, -o.r, o.r, -o.r * 0.2, o.r * 0.6, o.r * 0.8, -o.r * 0.4, o.r * 0.9], '#7d6a5a');
      poly([-o.r * 0.5, -o.r * 0.5, o.r * 0.2, -o.r * 0.7, o.r * 0.4, -o.r * 0.1], '#9d8a7a');
      ctx.restore();
    } else if (o.kind === 'cloudTop') {
      ctx.fillStyle = '#5b5f73'; ctx.fillRect(o.x, o.y, o.w, o.h);
      for (let k = 0; k < 3; k++) circle(o.x + 10 + k * 20, o.y + o.h, 14, '#5b5f73');
      ctx.fillStyle = '#ffe14a'; poly([o.x + 30, o.y + o.h + 8, o.x + 24, o.y + o.h + 24, o.x + 32, o.y + o.h + 22, o.x + 26, o.y + o.h + 38, o.x + 40, o.y + o.h + 16, o.x + 32, o.y + o.h + 18], '#ffe14a');
    } else if (o.kind === 'stack') {
      ctx.fillStyle = '#6d5a4a'; ctx.beginPath(); ctx.moveTo(o.x - 6, o.y + o.h); ctx.lineTo(o.x + 6, o.y + 10); ctx.lineTo(o.x + 30, o.y); ctx.lineTo(o.x + o.w - 6, o.y + 14); ctx.lineTo(o.x + o.w + 6, o.y + o.h); ctx.fill();
      ctx.fillStyle = '#4c8a46'; ctx.fillRect(o.x + 10, o.y + 4, o.w - 20, 5);
    } else if (o.kind === 'serpent') {
      ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(Math.atan2(o.vy, -200) + Math.PI);
      ctx.strokeStyle = '#2f8a6a'; ctx.lineWidth = 12; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-20, 10 * Math.sin(o.t * 10), -40, 0); ctx.stroke();
      circle(4, 0, 11, '#3aa57e'); ctx.fillStyle = '#ff3'; ctx.fillRect(6, -5, 3, 3);
      ctx.restore();
    } else if (o.kind === 'bird') {
      ctx.save(); ctx.translate(o.x, o.y); const fl = Math.sin(o.t * 16);
      poly([0, 0, 14, -12 * fl, 6, 2], '#2a2a3a'); poly([0, 0, -14, -12 * fl, -6, 2], '#2a2a3a');
      circle(0, 0, 6, '#3a3a4a'); poly([-6, -1, -13, 1, -6, 3], '#f2c230'); ctx.fillStyle = '#f33'; ctx.fillRect(-4, -3, 2, 2);
      ctx.restore();
    } else if (o.kind === 'lotus') drawLotus(o.x, o.y, 1.1);
    else if (o.kind === 'surasa') {
      const x = o.x, y = o.y;
      ctx.fillStyle = '#2f7a5a'; ctx.beginPath(); ctx.moveTo(x, H); ctx.quadraticCurveTo(x - 10, y + 40, x + 40, y); ctx.lineTo(x + o.w, y + 10); ctx.lineTo(x + o.w, H); ctx.fill();
      ctx.fillStyle = '#5a0e1a'; ctx.beginPath(); ctx.ellipse(x + 90, y + 60, 60, 40 + Math.sin(o.t * 4) * 10, 0, 0, Math.PI * 2); ctx.fill();
      for (let k = 0; k < 6; k++) { poly([x + 40 + k * 18, y + 24, x + 48 + k * 18, y + 44, x + 56 + k * 18, y + 24], '#fff'); }
      circle(x + 70, y + 10, 8, '#ffe14a'); circle(x + 72, y + 10, 3, '#000');
      circle(x + 130, y + 12, 8, '#ffe14a'); circle(x + 132, y + 12, 3, '#000');
      for (let k = 0; k < 5; k++) poly([x + 30 + k * 40, y + 2, x + 44 + k * 40, y - 22, x + 54 + k * 40, y + 6], '#e0b030');
    }
  }
  // Hanuman
  ctx.save();
  if (!(p.inv > 0 && Math.floor(time * 20) % 2)) {
    ctx.translate(p.x, p.y + 20); ctx.rotate(clamp(p.vy / 900, -0.3, 0.3));
    drawHanuman(0, 10, 1, time, true);
  }
  ctx.restore();
  drawParts();
}

/* ---------------- HUD & UI ---------------- */
function drawHeart(x, y, full) {
  ctx.fillStyle = full ? '#e8313d' : 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.moveTo(x, y + 4);
  ctx.bezierCurveTo(x, y, x - 7, y - 3, x - 7, y + 2); ctx.bezierCurveTo(x - 7, y + 7, x, y + 10, x, y + 13);
  ctx.bezierCurveTo(x, y + 10, x + 7, y + 7, x + 7, y + 2); ctx.bezierCurveTo(x + 7, y - 3, x, y, x, y + 4); ctx.fill();
  if (full) { ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(x - 5, y + 1, 2, 3); }
}
function drawHUD() {
  const p = player;
  ctx.fillStyle = 'rgba(20,10,20,0.45)'; rrect(8, 8, 172, 48, 10); ctx.fill();
  for (let i = 0; i < p.maxHp; i++) drawHeart(24 + i * 18, 14, i < p.hp);
  // divine meter
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; rrect(16, 36, 100, 10, 5); ctx.fill();
  const full = p.meter >= 100;
  ctx.fillStyle = full ? (Math.floor(time * 6) % 2 ? '#bff2ff' : '#6fd6ff') : '#6fb6ff';
  if (p.meter > 0) { rrect(16, 36, Math.max(10, p.meter), 10, 5); ctx.fill(); }
  text('ASTRA', 120, 41, 9, full ? '#bff2ff' : '#cde', 'left');
  drawLotus(166, 24, 0.8);
  text('' + p.lotus, 150, 25, 12, '#fff', 'right');
  // chapter / score
  text(CHAPTERS[chapterIdx].name, VW / 2, 16, 13, '#fff3c4', 'center', true, 'rgba(0,0,0,0.6)');
  text('Score ' + score, VW / 2, 34, 11, '#fff', 'center', false, 'rgba(0,0,0,0.6)');
  if (level.kind === 'plat' && level.jewelsTotal) { drawJewel(200, 24); text(level.jewels + '/' + level.jewelsTotal, 216, 25, 12, '#dff', 'left', true, 'rgba(0,0,0,0.5)'); }
  if (level.kind === 'fly') {
    const prog = clamp(level.dist / level.goal, 0, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; rrect(VW / 2 - 100, 46, 200, 8, 4); ctx.fill();
    ctx.fillStyle = '#ffcf5a'; rrect(VW / 2 - 100, 46, 200 * prog, 8, 4); ctx.fill();
    text('Lanka', VW / 2 + 108, 50, 10, '#ffe9a8', 'left');
  }
  // boss bar
  const boss = level.kind === 'plat' && ents.find(e => e.boss && !e.dead);
  if (boss) {
    const bw = Math.min(320, VW - 260);
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; rrect(VW / 2 - bw / 2, 56, bw, 12, 6); ctx.fill();
    ctx.fillStyle = boss.final ? '#ffd76b' : '#d8313d';
    rrect(VW / 2 - bw / 2, 56, Math.max(8, bw * (boss.final ? 1 : boss.hp / boss.max)), 12, 6); ctx.fill();
    text(boss.name + (boss.final ? ' (immortal - use Brahmastra!)' : ''), VW / 2, 77, 11, '#fff', 'center', true, 'rgba(0,0,0,0.7)');
  }
  if (msg) {
    ctx.globalAlpha = clamp(msg.t * 2, 0, 1);
    const lines = wrap(msg.s, VW - 120, 16);
    lines.forEach((l, i) => text(l, VW / 2, 112 + i * 22, 16, msg.color, 'center', true, 'rgba(0,0,0,0.75)'));
    ctx.globalAlpha = 1;
  }
  // touch controls
  const b = btnLayout();
  if (showTouchUI) {
    const btn = (c, label, on, color = 'rgba(255,255,255,0.18)') => {
      ctx.fillStyle = on ? 'rgba(255,230,150,0.45)' : color;
      ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2; ctx.stroke();
      text(label, c.x, c.y + 1, label.length > 2 ? 12 : 22, '#fff', 'center', true, 'rgba(0,0,0,0.4)');
    };
    if (level.kind === 'plat') {
      btn(b.left, '◀', input.left); btn(b.right, '▶', input.right);
      btn(b.jump, 'JUMP', input.jump); btn(b.shoot, 'BOW', input.shoot);
      btn(b.astra, 'ASTRA', input.astra, p.meter >= 100 ? 'rgba(120,220,255,' + (0.35 + Math.sin(time * 8) * 0.15) + ')' : 'rgba(255,255,255,0.08)');
    } else {
      btn(b.astra, 'ROAR', input.astra, p.meter >= 100 ? 'rgba(255,200,90,' + (0.35 + Math.sin(time * 8) * 0.15) + ')' : 'rgba(255,255,255,0.08)');
      if (stateT < 4) text('Hold anywhere to fly up', VW / 2, H - 60, 15, '#fff', 'center', true, 'rgba(0,0,0,0.6)');
    }
  } else if (stateT < 6) {
    const hint = level.kind === 'plat' ? 'Arrows/A-D move   Up/W/Space jump   J/X shoot   K/C Brahmastra   P pause' : 'Hold Up/Space to fly   K/C Hanuman\'s roar (when meter is full)';
    text(hint, VW / 2, H - 16, 11, '#fff', 'center', false, 'rgba(0,0,0,0.6)');
  }
  // pause button
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(b.pause.x, b.pause.y, b.pause.r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillRect(b.pause.x - 6, b.pause.y - 8, 4, 16); ctx.fillRect(b.pause.x + 2, b.pause.y - 8, 4, 16);
}

function button(id, x, y, w, h, label, primary = true, enabled = true) {
  uiButtons.push({ id, x, y, w, h, enabled });
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  if (!enabled) { g.addColorStop(0, '#555'); g.addColorStop(1, '#333'); }
  else if (primary) { g.addColorStop(0, '#ffd76b'); g.addColorStop(1, '#e08a1e'); }
  else { g.addColorStop(0, '#7a3b6a'); g.addColorStop(1, '#4a1f45'); }
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; rrect(x + 2, y + 4, w, h, 12); ctx.fill();
  ctx.fillStyle = g; rrect(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = enabled ? '#fff3c4' : '#777'; ctx.lineWidth = 2; ctx.stroke();
  text(label, x + w / 2, y + h / 2 + 1, Math.min(20, h * 0.45), primary && enabled ? '#4a1a08' : '#fff3c4');
}
function ornateFrame(x, y, w, h) {
  ctx.fillStyle = 'rgba(30,10,30,0.82)'; rrect(x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = '#e0b030'; ctx.lineWidth = 3; rrect(x, y, w, h, 16); ctx.stroke();
  ctx.strokeStyle = 'rgba(224,176,48,0.5)'; ctx.lineWidth = 1; rrect(x + 6, y + 6, w - 12, h - 12, 12); ctx.stroke();
  for (const [cx, cy] of [[x + 14, y + 14], [x + w - 14, y + 14], [x + 14, y + h - 14], [x + w - 14, y + h - 14]]) {
    for (let k = 0; k < 8; k++) { ctx.save(); ctx.translate(cx, cy); ctx.rotate(k * Math.PI / 4); ctx.fillStyle = '#e0b030'; ctx.beginPath(); ctx.ellipse(0, -5, 1.8, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
  }
}
function drawDiya(x, y, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const fl = Math.sin(time * 12 + x) * 1.5;
  const g = ctx.createRadialGradient(0, -10, 1, 0, -10, 22); g.addColorStop(0, 'rgba(255,200,80,0.6)'); g.addColorStop(1, 'rgba(255,200,80,0)');
  ctx.fillStyle = g; ctx.fillRect(-22, -32, 44, 44);
  ctx.fillStyle = '#b5532a'; ctx.beginPath(); ctx.ellipse(0, 0, 10, 5, 0, 0, Math.PI); ctx.fill(); ctx.fillRect(-10, -2, 20, 3);
  poly([-3, -2, 0, -14 + fl, 3, -2], '#ffb52e'); poly([-1.5, -2, 0, -9 + fl, 1.5, -2], '#fff3a0');
  ctx.restore();
}

function drawScene(name) {
  // illustration for the story pages
  const th = { exile: THEMES.forest, deer: THEMES.dusk, kishkindha: THEMES.rock, leap: THEMES.rock, bridge: THEMES.lanka, ravana: THEMES.lanka, ending: THEMES.lanka }[name];
  drawBackground(th, time * 20, 0);
  const gy = H - 40;
  ctx.fillStyle = th.earth; ctx.fillRect(0, gy, VW, 40); ctx.fillStyle = th.top; ctx.fillRect(0, gy, VW, 6);
  const cx = VW * 0.5;
  if (name === 'exile') {
    drawRama(cx + 60, gy, 1, time, { moving: true });
    drawSita(cx + 20, gy, 1);
    drawRama(cx - 20, gy, 1, time + 0.3, { moving: true, skin: '#e8b68a', skinD: '#c9946a', cloth: '#f08a2e' });
  } else if (name === 'deer') {
    drawDeer({ x: cx + 80, y: gy - 38, w: 46, h: 38, dir: -1, t: time, onGround: true, ghost: 0 });
    drawSita(cx - 40, gy, 1); drawRama(cx - 80, gy, 1, time);
  } else if (name === 'kishkindha') {
    drawRama(cx - 60, gy, 1, time, { moving: true });
    drawRama(cx - 100, gy, 1, time + 0.3, { moving: true, skin: '#e8b68a', skinD: '#c9946a', cloth: '#f08a2e' });
    drawJewel(cx + 40, gy - 20); drawJewel(cx + 100, gy - 30); drawJewel(cx + 160, gy - 16);
  } else if (name === 'leap') {
    drawHanuman(cx, 130 + Math.sin(time * 2) * 8, 1, time, true);
  } else if (name === 'bridge') {
    ctx.fillStyle = '#2c7fc0'; ctx.fillRect(0, gy, VW, 40);
    for (let i = 0; i < VW / 26 + 1; i++) { ctx.fillStyle = i % 2 ? '#8a8a8a' : '#9d9d9d'; rrect(i * 26 - 4, gy - 8, 24, 14, 5); ctx.fill(); text('राम', i * 26 + 8, gy - 1, 8, '#e0b030', 'center', true); }
    drawRama(cx - 40, gy - 8, 1, time, { moving: true });
    drawHanuman(cx + 10, gy - 8, 1, time);
    drawHanuman(cx - 100, gy - 8, 1, time + 1);
  } else if (name === 'ravana') {
    drawRama(cx - 140, gy, 1, time);
    drawRavana({ x: cx + 60, y: gy - 156, w: 84, h: 156, dir: -1, t: time, lostHeads: 0, hurtT: 0 });
  } else if (name === 'ending') {
    drawRama(cx - 30, gy, 1, time, {});
    drawSita(cx + 10, gy, -1);
    drawRama(cx - 70, gy, 1, time, { skin: '#e8b68a', skinD: '#c9946a', cloth: '#f08a2e' });
    drawHanuman(cx + 60, gy, -1, time);
    for (let i = 0; i < 14; i++) drawDiya(20 + i * (VW - 40) / 13, gy + 14, 1);
  }
}

function drawTitle() {
  drawBackground(THEMES.dusk, time * 15, 0);
  const gy = H - 40;
  ctx.fillStyle = THEMES.dusk.earth; ctx.fillRect(0, gy, VW, 40); ctx.fillStyle = THEMES.dusk.top; ctx.fillRect(0, gy, VW, 6);
  drawRama(VW * 0.18, gy, 1, time, { shooting: Math.sin(time * 1.5) > 0.6 });
  drawHanuman(VW * 0.84, gy, -1, time);
  for (let i = 0; i < 7; i++) drawDiya(VW / 2 - 150 + i * 50, gy + 16, 0.9);
  const tg = ctx.createLinearGradient(0, 40, 0, 100);
  tg.addColorStop(0, '#fff3b0'); tg.addColorStop(1, '#e8a21e');
  ctx.font = 'bold 54px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 8; ctx.strokeStyle = '#4a1208'; ctx.strokeText('RAMAYANA', VW / 2, 70);
  ctx.fillStyle = tg; ctx.fillText('RAMAYANA', VW / 2, 70);
  text('The Journey of Rama', VW / 2, 112, 18, '#fff3c4', 'center', false, '#4a1208');
  const hasProgress = unlocked > 0;
  button('play', VW / 2 - 100, 140, 200, 46, hasProgress ? 'Continue' : 'Begin the Journey');
  button('chapters', VW / 2 - 100, 196, 200, 40, 'Chapters', false);
  button('sound', VW / 2 - 100, 246, 200, 36, muted ? 'Sound: Off' : 'Sound: On', false);
}
function drawSelect() {
  drawBackground(THEMES.lanka, time * 10, 0);
  text('Choose a Chapter', VW / 2, 34, 24, '#ffe9a8', 'center', true, '#3a0a10');
  const cols = 3, bw = Math.min(180, (VW - 80) / 3), bh = 92, gap = 14;
  const x0 = VW / 2 - (cols * bw + (cols - 1) * gap) / 2;
  CHAPTERS.forEach((ch, i) => {
    const x = x0 + (i % cols) * (bw + gap), y = 62 + Math.floor(i / cols) * (bh + gap);
    const open = i <= unlocked;
    uiButtons.push({ id: 'ch' + i, x, y, w: bw, h: bh, enabled: open });
    ctx.fillStyle = open ? 'rgba(60,20,50,0.85)' : 'rgba(30,30,30,0.8)'; rrect(x, y, bw, bh, 12); ctx.fill();
    ctx.strokeStyle = open ? '#e0b030' : '#555'; ctx.lineWidth = 2; rrect(x, y, bw, bh, 12); ctx.stroke();
    text('Chapter ' + (i + 1), x + bw / 2, y + 20, 12, open ? '#e0b030' : '#777');
    text(ch.name, x + bw / 2, y + 44, 15, open ? '#fff3c4' : '#888');
    text(open ? (best[i] ? 'Best: ' + best[i] : 'Not yet played') : 'Locked', x + bw / 2, y + 70, 11, open ? '#cbb' : '#666', 'center', false);
  });
  button('back', 20, H - 52, 110, 36, 'Back', false);
}
function drawStory() {
  const sceneName = storyLines === ENDING ? 'ending' : CHAPTERS[chapterIdx].scene;
  drawScene(sceneName);
  const bw = Math.min(VW - 60, 560), bx = VW / 2 - bw / 2, by = 16;
  const lines = wrap(storyLines[storyPage], bw - 50, 16);
  const bh = 58 + lines.length * 22;
  ornateFrame(bx, by, bw, bh);
  text(storyLines === ENDING ? 'The Return to Ayodhya' : 'Chapter ' + (chapterIdx + 1) + ': ' + CHAPTERS[chapterIdx].name, VW / 2, by + 22, 15, '#e0b030');
  ctx.globalAlpha = clamp(stateT * 3, 0, 1);
  lines.forEach((l, i) => text(l, VW / 2, by + 48 + i * 22, 16, '#fff6e0', 'center', false));
  ctx.globalAlpha = 1;
  const last = storyPage >= storyLines.length - 1;
  const dots = storyLines.map((_, i) => i === storyPage ? '●' : '○').join(' ');
  text(dots, VW / 2, by + bh - 12, 10, '#e0b030', 'center', false);
  if (Math.floor(time * 2) % 2 || stateT < 0.5) text(last ? (storyLines === ENDING ? 'Tap to return to the title' : 'Tap to begin') : 'Tap to continue', VW / 2, H - 14, 13, '#fff', 'center', true, 'rgba(0,0,0,0.6)');
  button('skip', VW - 92, H - 50, 76, 30, 'Skip', false);
}
function drawOverlay(title, sub, buttons) {
  ctx.fillStyle = 'rgba(10,0,15,0.6)'; ctx.fillRect(0, 0, VW, H);
  const bw = 340, bh = 90 + buttons.length * 50;
  const bx = VW / 2 - bw / 2, by = H / 2 - bh / 2;
  ornateFrame(bx, by, bw, bh);
  text(title, VW / 2, by + 32, 24, '#ffd76b', 'center', true, '#3a0a10');
  if (sub) text(sub, VW / 2, by + 60, 13, '#fff3c4', 'center', false);
  buttons.forEach((b, i) => button(b[0], VW / 2 - 110, by + 80 + i * 50, 220, 40, b[1], i === 0));
}

/* ---------------- flow ---------------- */
function openStory(ci) {
  chapterIdx = ci; storyLines = CHAPTERS[ci].story; storyPage = 0;
  storyNext = () => startLevel(ci);
  setState('story');
}
function openEnding() { storyLines = ENDING; storyPage = 0; storyNext = () => setState('title'); setState('story'); }
function onBack() {
  if (state === 'play') { setState('pause'); return true; }
  if (state === 'pause') { setState('play'); return true; }
  if (state === 'title') return false;
  setState('title'); return true;
}
window.onAndroidBack = () => onBack();
function onHide() { if (state === 'play') setState('pause'); if (AC) AC.suspend(); }
function onShow() { if (AC && !muted) AC.resume(); last = performance.now(); }
window.onAndroidPause = onHide; window.onAndroidResume = onShow;
document.addEventListener('visibilitychange', () => { if (document.hidden) onHide(); else onShow(); });

function handleTaps() {
  const taps = tapQueue; tapQueue = [];
  for (const t of taps) {
    if (state === 'play') {
      const b = btnLayout().pause;
      if (t.x !== undefined && Math.hypot(t.x - b.x, t.y - b.y) < b.r * 1.4) { setState('pause'); SFX.select(); }
      continue;
    }
    if (state === 'story') {
      const hit = uiButtons.find(b => t.x >= b.x && t.x <= b.x + b.w && t.y >= b.y && t.y <= b.y + b.h);
      if (hit && hit.id === 'skip') { SFX.select(); storyNext(); return; }
      if (stateT < 0.25) continue;
      SFX.select();
      if (storyPage < storyLines.length - 1) { storyPage++; stateT = 0; }
      else { storyNext(); return; }
      continue;
    }
    let hit = null;
    if (t.key === 'enter') hit = uiButtons.find(b => b.enabled);
    else hit = uiButtons.find(b => b.enabled && t.x >= b.x && t.x <= b.x + b.w && t.y >= b.y && t.y <= b.y + b.h);
    if (!hit || stateT < 0.2) continue;
    SFX.select();
    const id = hit.id;
    if (id === 'play') { openStory(Math.min(unlocked, CHAPTERS.length - 1)); return; }
    if (id === 'chapters') { setState('select'); return; }
    if (id === 'sound') { setMuted(!muted); if (!muted) { initAudio(); startMusic(); } return; }
    if (id === 'back' || id === 'menu') { setState('title'); return; }
    if (id.startsWith('ch')) { openStory(+id.slice(2)); return; }
    if (id === 'resume') { setState('play'); return; }
    if (id === 'retry') { startLevel(chapterIdx); return; }
    if (id === 'next') {
      if (chapterIdx >= CHAPTERS.length - 1) openEnding();
      else openStory(chapterIdx + 1);
      return;
    }
  }
}

/* ---------------- main loop ---------------- */
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000); last = now;
  time += dt; stateT += dt;
  readInput();
  handleTaps();
  if (state === 'play') { if (level.kind === 'fly') updateFly(dt); else updatePlat(dt); }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.setTransform(scale, 0, 0, scale, offX, offY);
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, VW, H); ctx.clip();
  uiButtons = [];
  if (state === 'title') drawTitle();
  else if (state === 'select') drawSelect();
  else if (state === 'story') drawStory();
  else if (level) {
    if (level.kind === 'fly') drawFly(); else drawPlat();
    if (flash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + Math.min(0.7, flash) + ')'; ctx.fillRect(0, 0, VW, H); }
    drawHUD();
    if (state === 'pause') drawOverlay('Paused', CHAPTERS[chapterIdx].name, [['resume', 'Resume'], ['retry', 'Restart Chapter'], ['menu', 'Main Menu']]);
    if (state === 'over') drawOverlay('You have fallen', 'Rise again, and do your dharma.', [['retry', 'Try Again'], ['menu', 'Main Menu']]);
    if (state === 'clear') {
      const lastCh = chapterIdx >= CHAPTERS.length - 1;
      drawOverlay('Chapter Complete!', 'Score ' + score + '   ·   Lotuses ' + player.lotus + (best[chapterIdx] === score ? '   ·   New best!' : ''), [['next', lastCh ? 'The Return Home' : 'Next Chapter'], ['retry', 'Replay'], ['menu', 'Main Menu']]);
    }
  }
  if (window.innerHeight > window.innerWidth * 1.05) {
    ctx.fillStyle = 'rgba(0,0,0,0.85)'; ctx.fillRect(0, 0, VW, H);
    text('Please rotate your device', VW / 2, H / 2 - 10, 22, '#ffd76b');
    text('This game is played in landscape', VW / 2, H / 2 + 20, 14, '#fff', 'center', false);
  }
  ctx.restore();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// expose a tiny hook for automated testing
window.__ramayana = { get state() { return state; }, startLevel, openStory, get player() { return player; }, get level() { return level; }, get ents() { return ents; }, setInput: (k, v) => { keys[k] = v; }, set god(v) { godMode = v; } };
})();
