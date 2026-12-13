// DOM overlay: HUD, floating numbers, banners and screens.
import * as THREE from 'three';
import { camera } from './engine.js';

export const $ = id => document.getElementById(id);
export function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; }

const screens = ['title', 'story', 'shrine', 'hud', 'boon', 'pause', 'wound', 'runover', 'victory', 'controls'];
export function showOnly(...ids) { for (const s of screens) { const e = $(s); if (e) e.classList.toggle('on', ids.includes(s)); } }
export function setOn(id, on) { $(id).classList.toggle('on', on); }

/* ---- HUD ---- */
let lastHud = {};
export function hud(p, run, bossInfo) {
  const hpPct = Math.max(0, p.hp / p.maxHp) * 100;
  if (lastHud.hp !== hpPct) { $('hpfill').style.width = hpPct + '%'; $('hptext').textContent = Math.ceil(Math.max(0, p.hp)) + ' / ' + p.maxHp; lastHud.hp = hpPct; }
  $('hpfill').classList.toggle('low', hpPct < 30);
  if (lastHud.w !== run.wounds) {
    $('wounds').innerHTML = [0, 1, 2, 3].map(i => `<span class="pip ${i < run.wounds ? 'on' : ''}"></span>`).join('');
    lastHud.w = run.wounds;
  }
  const a = Math.min(100, p.astra);
  if (lastHud.a !== Math.floor(a)) { $('btnAstra').style.setProperty('--p', a + '%'); $('btnAstra').classList.toggle('ready', a >= 100); lastHud.a = Math.floor(a); }
  if (lastHud.sh !== run.shards) { $('shards').textContent = run.shards; lastHud.sh = run.shards; }
  $('dashcd').style.setProperty('--p', (1 - Math.max(0, p.dashCd) / p.dashCdMax) * 100 + '%');
  if (bossInfo) { $('bossbar').classList.add('on'); $('bossname').textContent = bossInfo.name; $('bossfill').style.width = Math.max(0, bossInfo.hp / bossInfo.max * 100) + '%'; }
  else $('bossbar').classList.remove('on');
}
export function resetHud() { lastHud = {}; }
export function chamberLabel(t) { $('chamber').textContent = t; }

/* ---- floating numbers ---- */
const pool = [], live = [];
const v3 = new THREE.Vector3();
export function floatText(x, y, z, text, cls = '') {
  const e = pool.pop() || el('div', 'fnum');
  e.className = 'fnum ' + cls; e.textContent = text;
  $('fx').appendChild(e);
  live.push({ e, x: x + (Math.random() - 0.5) * 0.4, y, z, t: 0, life: cls.includes('big') ? 1.1 : 0.8 });
  if (live.length > 40) { const o = live.shift(); o.e.remove(); pool.push(o.e); }
}
export function updateFloats(dt) {
  const w = window.innerWidth, h = window.innerHeight;
  for (let i = live.length - 1; i >= 0; i--) {
    const f = live[i]; f.t += dt;
    if (f.t >= f.life) { f.e.remove(); pool.push(f.e); live.splice(i, 1); continue; }
    v3.set(f.x, f.y + f.t * 1.6, f.z).project(camera);
    const k = f.t / f.life;
    f.e.style.transform = `translate(${(v3.x * 0.5 + 0.5) * w}px, ${(-v3.y * 0.5 + 0.5) * h}px) translate(-50%,-50%) scale(${k < 0.15 ? 0.6 + k * 4 : 1.2 - k * 0.3})`;
    f.e.style.opacity = k > 0.6 ? (1 - k) / 0.4 : 1;
  }
}
export function clearFloats() { for (const f of live) { f.e.remove(); pool.push(f.e); } live.length = 0; }

/* ---- banners & toasts ---- */
let bannerT = 0;
export function banner(title, sub = '', ms = 2200, cls = '') {
  const b = $('banner'); b.className = 'on ' + cls;
  b.innerHTML = `<div class="bt">${title}</div>${sub ? `<div class="bs">${sub}</div>` : ''}`;
  clearTimeout(bannerT); bannerT = setTimeout(() => b.className = '', ms);
}
let toastT = 0;
export function toast(text, ms = 1800) {
  const t = $('toast'); t.textContent = text; t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms);
}
export function vignette(hurt, wounds) {
  $('vig').style.opacity = Math.min(1, hurt + wounds * 0.12);
}
export function flashScreen(color = 'rgba(255,255,255,0.8)', ms = 120) {
  const f = $('flash'); f.style.transition = 'none'; f.style.background = color; f.style.opacity = 1;
  requestAnimationFrame(() => { f.style.transition = `opacity ${ms}ms ease-out`; f.style.opacity = 0; });
}
export function fade(on, ms = 400) { const f = $('fade'); f.style.transition = `opacity ${ms}ms`; f.style.opacity = on ? 1 : 0; return new Promise(r => setTimeout(r, ms)); }
