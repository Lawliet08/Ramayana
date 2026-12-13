// Renderer, input, audio, particles and small helpers.
import * as THREE from 'three';

export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = arr => arr[Math.floor(Math.random() * arr.length)];
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const TAU = Math.PI * 2;

/* ---------------- storage ---------------- */
export const store = {
  get(k, d) { try { const v = localStorage.getItem('undying_' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('undying_' + k, JSON.stringify(v)); } catch (e) { } },
};

/* ---------------- renderer ---------------- */
export const canvas = document.getElementById('game');
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.3;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.5, 260);
export let quality = store.get('quality', 'high');
export function setQuality(q) {
  quality = q; store.set('quality', q);
  renderer.shadowMap.enabled = q === 'high';
  scene.traverse(o => { if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(m => m.needsUpdate = true); } });
  resize();
}
export function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  const pr = Math.min(window.devicePixelRatio || 1, quality === 'high' ? 1.75 : 1.1);
  renderer.setPixelRatio(pr);
  renderer.setSize(w, h, false);
  canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
  camera.aspect = w / h;
  // keep the arena framed on narrow screens
  camera.fov = w / h < 1.5 ? 58 : 50;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();
setQuality(quality);

/* ---------------- input ---------------- */
export const input = {
  mx: 0, my: 0,            // movement, -1..1 (x = right, y = toward camera)
  attack: false, attackPressed: false,
  dashPressed: false, astraPressed: false,
  stick: null,             // {id, ox, oy, x, y} for the on-screen joystick
  usingTouch: false,
};
const keys = new Set();
window.addEventListener('keydown', e => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'KeyJ' || e.code === 'Space') { input.attack = true; input.attackPressed = true; }
  if (e.code === 'KeyK' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') input.dashPressed = true;
  if (e.code === 'KeyL' || e.code === 'KeyE') input.astraPressed = true;
  input.usingTouch = false;
});
window.addEventListener('keyup', e => {
  keys.delete(e.code);
  if (e.code === 'KeyJ' || e.code === 'Space') input.attack = false;
});
export function pollKeys() {
  if (input.stick) return;
  let x = 0, y = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
  const l = Math.hypot(x, y) || 1;
  input.mx = x / l; input.my = y / l;
}
export function clearPresses() { input.attackPressed = false; input.dashPressed = false; input.astraPressed = false; }

/* ---------------- audio (all synthesized) ---------------- */
export const audio = { ctx: null, master: null, music: null, sfx: null, muted: store.get('muted', false), musicOn: false };
export function initAudio() {
  if (audio.ctx) { if (audio.ctx.state === 'suspended') audio.ctx.resume(); return; }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    audio.ctx = new AC();
    audio.master = audio.ctx.createGain(); audio.master.gain.value = audio.muted ? 0 : 0.8;
    const comp = audio.ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5;
    audio.master.connect(comp); comp.connect(audio.ctx.destination);
    audio.music = audio.ctx.createGain(); audio.music.gain.value = 0.55; audio.music.connect(audio.master);
    audio.sfx = audio.ctx.createGain(); audio.sfx.gain.value = 0.9; audio.sfx.connect(audio.master);
    const len = audio.ctx.sampleRate;
    audio.noise = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
    const d = audio.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  } catch (e) { audio.ctx = null; }
}
export function setMuted(m) { audio.muted = m; store.set('muted', m); if (audio.master) audio.master.gain.value = m ? 0 : 0.8; }
function tone(freq, dur, type = 'sine', vol = 0.2, slide = 0, at = 0, bus) {
  const a = audio; if (!a.ctx) return;
  const t = a.ctx.currentTime + at;
  const o = a.ctx.createOscillator(), g = a.ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(bus || a.sfx); o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, vol, f0, f1, q = 1, at = 0, type = 'bandpass', bus) {
  const a = audio; if (!a.ctx) return;
  const t = a.ctx.currentTime + at;
  const s = a.ctx.createBufferSource(); s.buffer = a.noise; s.loop = true;
  const f = a.ctx.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t);
  if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = a.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(bus || a.sfx); s.start(t, Math.random()); s.stop(t + dur + 0.05);
}
export const SFX = {
  swing(n = 0) { noise(0.16, 0.25, 900 + n * 300, 3800, 1.2); },
  hit(crit) { tone(crit ? 220 : 150, 0.12, 'triangle', 0.35, 60); noise(0.08, 0.3, 2500, 600, 0.8); if (crit) tone(1400, 0.15, 'square', 0.06, 900); },
  hurt() { tone(110, 0.25, 'sawtooth', 0.22, 50); noise(0.2, 0.2, 400, 120, 1); },
  kill() { noise(0.35, 0.3, 300, 60, 0.7, 0, 'lowpass'); tone(90, 0.3, 'sine', 0.3, 40); },
  dash() { noise(0.22, 0.2, 400, 2400, 0.9); },
  astra() { tone(55, 1.6, 'sawtooth', 0.3, 30); noise(1.4, 0.4, 3000, 100, 0.5, 0, 'lowpass'); [261.6, 329.6, 392, 523.3].forEach((f, i) => tone(f, 1.8, 'triangle', 0.06, 0, 0.05 * i)); },
  wound() { tone(60, 0.18, 'sine', 0.6, 45); tone(60, 0.22, 'sine', 0.6, 40, 0.28); noise(1.2, 0.2, 200, 80, 2, 0.1, 'lowpass'); },
  pickup() { tone(880, 0.12, 'sine', 0.12, 1320); tone(1320, 0.18, 'sine', 0.08, 1760, 0.06); },
  heal() { tone(523, 0.3, 'sine', 0.12, 784); },
  boon() { [392, 523, 659, 784].forEach((f, i) => tone(f, 0.5, 'triangle', 0.09, 0, i * 0.07)); },
  ui() { tone(660, 0.08, 'triangle', 0.1, 880); },
  spawn() { noise(0.6, 0.12, 120, 600, 3, 0, 'bandpass'); },
  slam() { tone(45, 0.5, 'sine', 0.6, 30); noise(0.5, 0.4, 600, 80, 0.6, 0, 'lowpass'); },
  zap() { noise(0.4, 0.5, 5000, 300, 0.4, 0, 'highpass'); tone(80, 0.5, 'sawtooth', 0.25, 40); },
  shot() { tone(500, 0.2, 'square', 0.05, 200); },
  bell() { [1046, 1568, 2093].forEach((f, i) => tone(f, 2.2, 'sine', 0.06 / (i + 1))); },
  roar() { tone(80, 1.2, 'sawtooth', 0.3, 50); noise(1.1, 0.3, 300, 900, 1.5, 0, 'bandpass'); },
  shard() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 1.4, 'sine', 0.1, 0, i * 0.09)); },
};

/* Procedural music: a dark drone with dhol and khol-like percussion that intensifies with combat. */
const music = { next: 0, step: 0, intensity: 0, root: 55, mode: 'calm', drone: null };
export function musicSet(mode, root) { music.mode = mode; if (root) music.root = root; }
export function musicTick() {
  const a = audio; if (!a.ctx || a.muted) return;
  const now = a.ctx.currentTime;
  if (!music.drone && music.mode !== 'off') startDrone();
  if (music.drone) {
    const target = music.mode === 'off' ? 0.0001 : music.mode === 'calm' ? 0.06 : 0.09;
    music.drone.g.gain.setTargetAtTime(target, now, 0.8);
    music.drone.oscs[0].frequency.setTargetAtTime(music.root, now, 0.5);
    music.drone.oscs[1].frequency.setTargetAtTime(music.root * 1.5, now, 0.5);
    music.drone.oscs[2].frequency.setTargetAtTime(music.root * 2.003, now, 0.5);
  }
  if (music.mode === 'off' || music.mode === 'calm') { music.next = Math.max(music.next, now); return; }
  const bpm = music.mode === 'boss' ? 132 : 112, spb = 60 / bpm / 2;
  if (music.next < now) music.next = now + 0.05;
  while (music.next < now + 0.2) {
    const s = music.step % 16, t = music.next - now;
    // dhol: low on 1,4,7,11 ; high taps elsewhere
    if ([0, 3, 6, 10].includes(s)) { tone(70, 0.3, 'sine', 0.45, 42, t, a.music); noise(0.06, 0.15, 180, 0, 1, t, 'lowpass', a.music); }
    if ([4, 12].includes(s)) noise(0.09, 0.22, 1800, 0, 1.5, t, 'bandpass', a.music);
    if (s % 2 === 1 && Math.random() < 0.7) noise(0.03, 0.06, 6000, 0, 1, t, 'highpass', a.music);
    if (music.mode === 'boss' && s % 4 === 2) tone(music.root * 4, 0.18, 'triangle', 0.05, 0, t, a.music);
    if (s === 0 && music.step % 64 === 0) { const f = music.root * 4 * [1, 1.2, 1.5, 1.335][(music.step / 64) % 4 | 0]; tone(f, 2.4, 'sawtooth', 0.025, 0, t, a.music); }
    music.step++; music.next += spb;
  }
}
function startDrone() {
  const a = audio, g = a.ctx.createGain(); g.gain.value = 0.0001;
  const f = a.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700; f.Q.value = 2;
  const lfo = a.ctx.createOscillator(), lg = a.ctx.createGain(); lfo.frequency.value = 0.08; lg.gain.value = 300; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
  const oscs = [music.root, music.root * 1.5, music.root * 2.003].map((fr, i) => { const o = a.ctx.createOscillator(); o.type = i === 1 ? 'triangle' : 'sawtooth'; o.frequency.value = fr; o.connect(f); o.start(); return o; });
  f.connect(g); g.connect(a.music);
  music.drone = { g, oscs };
}

/* ---------------- particles ---------------- */
const P_VERT = `
attribute float size; attribute float alpha; attribute vec3 pcolor;
varying float vA; varying vec3 vC;
uniform float uScale;
void main(){ vA = alpha; vC = pcolor; vec4 mv = modelViewMatrix * vec4(position,1.0);
  gl_PointSize = size * uScale / -mv.z; gl_Position = projectionMatrix * mv; }`;
const P_FRAG = `
varying float vA; varying vec3 vC;
void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d); if (r > 0.5) discard;
  float f = smoothstep(0.5, 0.0, r); gl_FragColor = vec4(vC * (0.6 + f), vA * f); }`;
export class Particles {
  constructor(cap = 1600, additive = true) {
    this.cap = cap; this.n = 0;
    this.pos = new Float32Array(cap * 3); this.col = new Float32Array(cap * 3);
    this.size = new Float32Array(cap); this.alpha = new Float32Array(cap);
    this.vel = new Float32Array(cap * 3); this.life = new Float32Array(cap); this.max = new Float32Array(cap);
    this.grav = new Float32Array(cap); this.drag = new Float32Array(cap); this.s0 = new Float32Array(cap); this.grow = new Float32Array(cap);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('pcolor', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({ vertexShader: P_VERT, fragmentShader: P_FRAG, uniforms: { uScale: { value: 400 } }, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = 5;
    this.geo = g;
  }
  emit(x, y, z, o = {}) {
    if (this.n >= this.cap) return;
    const i = this.n++, c = o.color || [1, 0.6, 0.2], sp = o.speed ?? 4, up = o.up ?? 0.5;
    const a = Math.random() * TAU, e = (Math.random() - 0.3) * Math.PI * up;
    const s = sp * (0.3 + Math.random() * 0.7);
    const dir = o.dir;
    this.pos[i * 3] = x + (o.spread ? rand(-o.spread, o.spread) : 0); this.pos[i * 3 + 1] = y + (o.spreadY ? rand(-o.spreadY, o.spreadY) : 0); this.pos[i * 3 + 2] = z + (o.spread ? rand(-o.spread, o.spread) : 0);
    if (dir) { this.vel[i * 3] = dir[0] * s + rand(-1, 1) * (o.jitter || 0); this.vel[i * 3 + 1] = dir[1] * s + rand(-1, 1) * (o.jitter || 0); this.vel[i * 3 + 2] = dir[2] * s + rand(-1, 1) * (o.jitter || 0); }
    else { this.vel[i * 3] = Math.cos(a) * Math.cos(e) * s; this.vel[i * 3 + 1] = Math.sin(e) * s + (o.lift || 0); this.vel[i * 3 + 2] = Math.sin(a) * Math.cos(e) * s; }
    this.col[i * 3] = c[0]; this.col[i * 3 + 1] = c[1]; this.col[i * 3 + 2] = c[2];
    this.s0[i] = o.size ?? 0.35; this.size[i] = this.s0[i]; this.grow[i] = o.grow ?? -0.6;
    this.max[i] = this.life[i] = (o.life ?? 0.6) * (0.6 + Math.random() * 0.4);
    this.alpha[i] = o.alpha ?? 1; this.grav[i] = o.grav ?? -6; this.drag[i] = o.drag ?? 1.5;
  }
  burst(x, y, z, n, o) { for (let k = 0; k < n; k++) this.emit(x, y, z, o); }
  update(dt) {
    let j = 0;
    for (let i = 0; i < this.n; i++) {
      const l = this.life[i] - dt; if (l <= 0) continue;
      const i3 = i * 3, j3 = j * 3, d = Math.exp(-this.drag[i] * dt);
      this.vel[j3] = this.vel[i3] * d; this.vel[j3 + 1] = this.vel[i3 + 1] * d + this.grav[i] * dt; this.vel[j3 + 2] = this.vel[i3 + 2] * d;
      this.pos[j3] = this.pos[i3] + this.vel[j3] * dt; this.pos[j3 + 1] = this.pos[i3 + 1] + this.vel[j3 + 1] * dt; this.pos[j3 + 2] = this.pos[i3 + 2] + this.vel[j3 + 2] * dt;
      this.col[j3] = this.col[i3]; this.col[j3 + 1] = this.col[i3 + 1]; this.col[j3 + 2] = this.col[i3 + 2];
      const k = l / this.max[i];
      this.life[j] = l; this.max[j] = this.max[i]; this.grav[j] = this.grav[i]; this.drag[j] = this.drag[i]; this.s0[j] = this.s0[i]; this.grow[j] = this.grow[i];
      this.size[j] = Math.max(0.01, this.s0[i] * (1 + this.grow[i] * (1 - k)));
      this.alpha[j] = Math.min(1, k * 2.2);
      j++;
    }
    this.n = j;
    this.geo.setDrawRange(0, j);
    for (const a of ['position', 'pcolor', 'size', 'alpha']) this.geo.attributes[a].needsUpdate = true;
    this.mat.uniforms.uScale.value = window.innerHeight * renderer.getPixelRatio() * 0.9;
  }
  clear() { this.n = 0; this.geo.setDrawRange(0, 0); }
}

/* ---------------- small helpers ---------------- */
export function haptic(ms = 20) {
  try { if (window.AndroidBridge) window.AndroidBridge.vibrate(ms); else if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { }
}
export function share(text) {
  try {
    if (window.AndroidBridge) { window.AndroidBridge.share(text); return 'shared'; }
    if (navigator.share) { navigator.share({ text }).catch(() => { }); return 'shared'; }
    navigator.clipboard.writeText(text); return 'copied';
  } catch (e) { return 'failed'; }
}
