// Combat: the hero, enemies, bosses, astras, telegraphed attacks, pickups and the camera.
import * as THREE from 'three';
import { scene, camera, input, clamp, lerp, rand, pick, damp, TAU, SFX, Particles, haptic, store, musicSet } from './engine.js';
import { makeEnemy, makeBoss, animate, animateStorm, animateMakara, makeSlash, makeRing, makeDisc, glowSprite, mesh, G, smat, lambert } from './models.js';
import { buildEra, updateWorld, ARENA_R, LOOK } from './world.js';
import { ERAS, BOONS } from './story.js';
import * as UI from './ui.js';
import { makeHeroActor, makeFoeActor, tickActor } from './actors.js';
import { modelInfo } from './assets.js';

export const parts = new Particles(2200, true);
scene.add(parts.points);

export const S = {
  run: null, p: null, enemies: [], projs: [], zones: [], waves: [], pickups: [], timers: [], decoys: [], pwaves: [],
  world: null, phase: 'idle', waveIdx: 0, timeScale: 1, tsTarget: 1, freeze: 0, shake: 0, t: 0, portal: null, boss: null,
  onEvent: () => { }, god: false, camMode: 'follow', camT: 0,
};
const ERA_TINT = ['#a04020', '#306070', '#504070', '#607080', '#3a5080', '#602080'];
// skinned models from the pack, where they exist (the makara and the storm stay procedural)
const FOE_MODEL = { preta: 'preta', vetala: 'vetala', dakini: 'dakini', rakshasa: 'rakshasa', drowned: 'drowned' };
const BOSS_MODEL = { pyre: 'kapala', vetala: 'vetala_raja', brahma: 'brahmarakshasa', kali: 'kali' };
const hasModel = n => !!(n && modelInfo(n));
const NERA = ERAS.length;
// the colour of each guardian's attacks
const BCOL = { pyre: '#ff6a1a', makara: '#3ad0ff', vetala: '#ff3050', brahma: '#40d8ff', storm: '#5ab8ff', kali: '#c040ff' };
const ETYPES = {
  preta: { hp: 34, spd: 3.5, dmg: 9, r: 0.45, shards: 1, pts: 1 },
  vetala: { hp: 28, spd: 2.6, dmg: 10, r: 0.5, shards: 1, pts: 1.5 },
  dakini: { hp: 44, spd: 4.3, dmg: 13, r: 0.45, shards: 2, pts: 2 },
  rakshasa: { hp: 130, spd: 2.1, dmg: 22, r: 0.85, shards: 3, pts: 3.5, heavy: true },
  drowned: { hp: 62, spd: 2.6, dmg: 15, r: 0.55, shards: 2, pts: 2.2, ai: 'preta' },
};
const BOSS = { pyre: 950, makara: 1150, vetala: 1250, brahma: 1400, storm: 1600, kali: 2100 };

/* ---------------- run & stats ---------------- */
export function newRun(era, endless = false) {
  const up = store.get('upgrades', {});
  S.run = { era, endless, chamber: 0, depth: 0, boons: {}, astra: null, wounds: 0, shards: 0, kills: 0, rerolls: 1 + (up.reroll || 0), up, startTime: Date.now() };
  return S.run;
}
export const lvl = k => (S.run && S.run.boons[k]) || 0;
export function stats() {
  const up = S.run.up, w = S.run.wounds;
  return {
    maxHp: 100 + 12 * (up.hp || 0) + 25 * lvl('bhishma'),
    dmg: (1 + 0.08 * (up.dmg || 0)) * (1 + 0.12 * lvl('rudra') * w) * (1 + w * 0.05),
    atkSpd: 1 + 0.15 * lvl('vayu'),
    crit: 0.05 + 0.12 * lvl('drona'),
    taken: 1 - 0.12 * lvl('kripa'),
    move: 6.3 * (1 + 0.1 * lvl('ashwa')),
    dashCd: 0.85 * (1 - 0.1 * (up.dash || 0)) * (1 - 0.12 * lvl('ashwa')),
  };
}
export function applyBoon(key) {
  const b = BOONS.find(x => x.key === key);
  S.run.boons[key] = (S.run.boons[key] || 0) + 1;
  if (b.astra) { for (const o of BOONS) if (o.astra && o.key !== key) delete S.run.boons[o.key]; S.run.astra = key; }
  const st = stats(), p = S.p;
  if (key === 'bhishma') { p.maxHp = st.maxHp; p.hp = p.maxHp; } else p.maxHp = st.maxHp;
  SFX.boon();
}
export function boonChoices() {
  const avail = BOONS.filter(b => lvl(b.key) < b.max && !(b.astra && S.run.astra && S.run.astra !== b.key && Math.random() < 0.5));
  const out = [];
  const pool = avail.slice();
  // weight toward boons already owned (builds feel like they grow)
  while (out.length < 3 && pool.length) {
    let tot = 0; const ws = pool.map(b => { const w = (lvl(b.key) ? 2.2 : 1) * (b.astra && !S.run.astra ? 1.6 : 1); tot += w; return w; });
    let r = Math.random() * tot, i = 0; for (; i < pool.length - 1; i++) { r -= ws[i]; if (r <= 0) break; }
    out.push(pool.splice(i, 1)[0]);
  }
  return out;
}

/* ---------------- player ---------------- */
function blob(r = 0.6) { const d = makeDisc('#000000', 0.35); d.scale.setScalar(r); return d; }
export function spawnPlayer() {
  if (S.p) { scene.remove(S.p.h.root); scene.remove(S.p.blob); scene.remove(S.p.slash); scene.remove(S.p.fill); }
  const h = makeHeroActor(), st = stats();
  scene.add(h.root);
  const p = { h, riseT: 0, x: 0, z: ARENA_R - 3, vx: 0, vz: 0, face: Math.PI, hp: st.maxHp, maxHp: st.maxHp, atk: null, nextN: 0, comboT: 0, queued: false, dashT: 0, dashCd: 0, dashCdMax: st.dashCd, dashDir: [0, 0], inv: 0, astra: 25 * (S.run.up.astra || 0), hurtT: 0, karnaUsed: false, downT: 0, moveBlend: 0, t: 0 };
  p.blob = blob(0.7); scene.add(p.blob);
  p.slash = makeSlash(); scene.add(p.slash);
  p.fill = new THREE.PointLight('#ffe0c0', 14, 11, 1.4); scene.add(p.fill);
  h.root.position.set(p.x, 0, p.z);
  S.p = p;
  return p;
}
function nearestEnemy(x, z, maxD = 99) {
  let best = null, bd = maxD;
  for (const e of S.enemies) { if (e.dead || e.state === 'spawn') continue; const d = Math.hypot(e.x - x, e.z - z) - e.r; if (d < bd) { bd = d; best = e; } }
  return best;
}
function startAttack(n) {
  const p = S.p, st = stats();
  const durs = [0.34, 0.34, 0.5];
  p.atk = { n, k: 0, dur: durs[n] / st.atkSpd, hit: false };
  const tgt = nearestEnemy(p.x, p.z, 5.5);
  if (tgt) p.face = Math.atan2(tgt.x - p.x, tgt.z - p.z);
  else if (Math.hypot(input.mx, input.my) > 0.2) p.face = Math.atan2(input.mx, input.my);
  const lunge = n === 2 ? 1.4 : 0.8;
  p.vx += Math.sin(p.face) * lunge * 6; p.vz += Math.cos(p.face) * lunge * 6;
  SFX.swing(n);
}
function attackHit() {
  const p = S.p, st = stats(), n = p.atk.n;
  const range = n === 2 ? 2.9 : 2.6, arc = n === 2 ? 1.0 : 1.25;
  const base = [14, 14, 28][n], kb = [3, 3, 8][n];
  let any = false;
  for (const e of S.enemies) {
    if (e.dead || e.state === 'spawn') continue;
    const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz);
    if (d > range + e.r) continue;
    let da = Math.atan2(dx, dz) - p.face; da = Math.atan2(Math.sin(da), Math.cos(da));
    if (Math.abs(da) > arc && d > e.r + 0.6) continue;
    const crit = Math.random() < st.crit;
    const dmg = base * st.dmg * (crit ? 2 : 1) * rand(0.92, 1.08);
    hurtEnemy(e, dmg, { crit, kb, dx: dx / (d || 1), dz: dz / (d || 1), burn: lvl('agni') ? 6 * lvl('agni') : 0 });
    any = true;
  }
  // slash arc visual
  const sl = p.slash; sl.position.set(p.x, 1.0, p.z); sl.rotation.set(-Math.PI / 2, 0, p.face - Math.PI / 2);
  sl.material.opacity = 0.85; sl.material.color.set(n === 2 ? '#ffb060' : '#ffe8b0'); sl.scale.set(n === 2 ? 1.15 : 1, n === 1 ? -1 : 1, 1);
  if (any) { S.freeze = Math.max(S.freeze, n === 2 ? 0.075 : 0.045); S.shake = Math.max(S.shake, n === 2 ? 0.35 : 0.15); haptic(n === 2 ? 30 : 12); }
}
function startDash() {
  const p = S.p, st = stats();
  let dx = input.mx, dz = input.my; const l = Math.hypot(dx, dz);
  if (l < 0.2) { dx = Math.sin(p.face); dz = Math.cos(p.face); } else { dx /= l; dz /= l; }
  p.dashDir = [dx, dz]; p.dashT = 0.17; p.inv = Math.max(p.inv, 0.28); p.dashCd = st.dashCd; p.dashCdMax = st.dashCd; p.atk = null;
  p.face = Math.atan2(dx, dz);
  SFX.dash();
  parts.burst(p.x, 0.3, p.z, 10, { color: [0.6, 0.5, 0.7], speed: 3, grav: 0, life: 0.4, size: 0.6 });
  if (lvl('varuna')) addPWave(p.x, p.z, 4.2, 14, 18 * lvl('varuna'), '#5ac8ff', 6);
  if (lvl('chhaya')) {
    const d = { x: p.x, z: p.z, t: 0.55, dmg: 22 * lvl('chhaya'), g: glowSprite('#7a3aff', 1.8, 0.8) };
    d.g.position.set(p.x, 1, p.z); scene.add(d.g); S.decoys.push(d);
  }
}
function addPWave(x, z, maxR, speed, dmg, color, kb = 4) {
  const ring = makeRing(color, 0.85, 1, 0.8); ring.position.set(x, 0.1, z); scene.add(ring);
  S.pwaves.push({ x, z, r: 0.3, maxR, speed, dmg, kb, hit: new Set(), ring });
}
function useAstra() {
  const p = S.p; if (p.astra < 100) return;
  p.astra = 0; SFX.astra(); haptic(60);
  const st = stats(), k = S.run.astra, l = lvl(k || 'none');
  S.tsTarget = 0.35; setTimeout(() => S.tsTarget = 1, 450);
  UI.flashScreen('rgba(255,220,160,0.7)', 400);
  if (k === 'narayana') {
    UI.banner('Narayanastra', 'fire rains on every foe', 1400, 'astra');
    for (let v = 0; v < 8; v++) S.timers.push({ t: 0.25 + v * 0.22, fn: () => {
      for (const e of S.enemies) if (!e.dead && e.state !== 'spawn') { arrowStreak(e.x, e.z); hurtEnemy(e, (10 + 6 * l) * st.dmg, { kb: 1, dx: 0, dz: 0, burn: 4, silent: true }); }
      SFX.shot();
    } });
  } else if (k === 'sammohana') {
    UI.banner('Sammohana', 'the astra of bewilderment', 1400, 'astra');
    for (const e of S.enemies) if (!e.dead) { e.stunT = 2 + l; hurtEnemy(e, (30 + 15 * l) * st.dmg, { kb: 0, dx: 0, dz: 0 }); parts.burst(e.x, 2, e.z, 12, { color: [0.8, 0.6, 1], speed: 2, grav: 0, life: 1, size: 0.4 }); }
  } else {
    const dmg = (k === 'brahma' ? 90 + 45 * l : 70) * st.dmg, R = k === 'brahma' ? 7.5 : 5.5;
    UI.banner('Brahmashirsha', k === 'brahma' ? 'the astra that cost him everything' : 'a fragment of the forbidden astra', 1400, 'astra');
    addPWave(p.x, p.z, R, 16, dmg, '#ffd070', 9);
    parts.burst(p.x, 1, p.z, 80, { color: [1, 0.75, 0.3], speed: 14, grav: 0, life: 0.7, size: 0.7, up: 0.15 });
    const col = glowSprite('#ffe0a0', 12, 1); col.position.set(p.x, 2, p.z); scene.add(col);
    S.timers.push({ t: 0.5, fn: () => scene.remove(col) });
  }
  S.shake = 0.8;
}
function arrowStreak(x, z) {
  for (let i = 0; i < 6; i++) parts.emit(x + rand(-0.4, 0.4), 6 + i * 0.6, z + rand(-0.4, 0.4), { dir: [0, -1, 0], speed: 30, grav: 0, life: 0.2, size: 0.5, color: [1, 0.6, 0.2], drag: 0 });
  parts.burst(x, 0.3, z, 5, { color: [1, 0.5, 0.1], speed: 3, life: 0.4, size: 0.4 });
}

export function hurtPlayer(dmg, sx, sz) {
  const p = S.p;
  if (p.inv > 0 || p.downT > 0 || S.phase === 'cleared' || S.phase === 'portal') return false;
  dmg *= stats().taken * (S.god ? 0 : 1);
  if (dmg <= 0) { p.inv = 0.3; return true; }
  p.hp -= dmg; p.inv = 0.55; p.hurtT = 0.3; p.h.flash = 0.8;
  const dx = p.x - sx, dz = p.z - sz, d = Math.hypot(dx, dz) || 1;
  p.vx += dx / d * 7; p.vz += dz / d * 7;
  SFX.hurt(); haptic(40); S.shake = Math.max(S.shake, 0.45);
  UI.floatText(p.x, 2.2, p.z, '-' + Math.round(dmg), 'hurt');
  parts.burst(p.x, 1.3, p.z, 10, { color: [0.8, 0.05, 0.05], speed: 4, life: 0.5, size: 0.3 });
  if (p.hp <= 0) fall();
  return true;
}
function fall() {
  const p = S.p;
  if (lvl('karna') && !p.karnaUsed) { p.karnaUsed = true; p.hp = 1; p.inv = 1.5; UI.banner('Karna\'s Resolve', 'not yet', 1300, 'astra'); SFX.bell(); return; }
  S.run.wounds++;
  p.hp = 0; p.downT = 1.6; p.atk = null;
  S.tsTarget = 0.25;
  SFX.wound(); haptic(120);
  S.onEvent('wound', S.run.wounds);
}
function rise() {
  const p = S.p, st = stats();
  p.maxHp = st.maxHp; p.hp = p.maxHp; p.inv = 2.2; p.downT = 0; p.riseT = 0.62;
  S.tsTarget = 1;
  // rising from death throws back everything near him
  addPWave(p.x, p.z, 6.5, 14, 40 * st.dmg, '#ff4a2a', 10);
  parts.burst(p.x, 1, p.z, 60, { color: [1, 0.2, 0.1], speed: 10, grav: 0, life: 0.8, size: 0.6, up: 0.2 });
  SFX.roar(); S.shake = 0.7;
  UI.flashScreen('rgba(255,40,20,0.55)', 500);
}

/* ---------------- enemies ---------------- */
export function spawnEnemy(type, x, z, delay = 0) {
  const era = S.run.era, ch = S.run.chamber, T = ETYPES[type];
  const endless = S.run.endless ? 1 + S.run.depth * 0.12 : 1;
  const hpMul = (1 + era * 0.32 + ch * 0.1) * endless, dmgMul = (1 + era * 0.19 + ch * 0.05) * Math.sqrt(endless);
  const h = hasModel(FOE_MODEL[type]) ? makeFoeActor(FOE_MODEL[type], { tint: type !== 'vetala' ? { color: ERA_TINT[era % ERA_TINT.length], k: 0.16 } : null })
    : makeEnemy(type, ERA_TINT[era]);
  h.root.position.set(x, -2, z);
  const e = { type, h, x, z, vx: 0, vz: 0, hp: T.hp * hpMul, maxHp: T.hp * hpMul, r: T.r * (h.spec.scale), spd: T.spd * rand(0.9, 1.1), dmg: T.dmg * dmgMul, heavy: !!T.heavy, shards: T.shards, state: 'spawn', t: -delay, face: 0, stunT: 0, burn: null, deadT: 0, cd: rand(0.5, 1.5), strafe: Math.random() < 0.5 ? 1 : -1, ph: rand(0, 10) };
  e.blob = blob(e.r * 1.3); e.blob.position.set(x, 0.03, z);
  e.portal = makeRing('#9a40ff', 0.2, 1.2, 0.9); e.portal.position.set(x, 0.06, z); e.portal.scale.setScalar(0.01);
  scene.add(h.root); scene.add(e.blob); scene.add(e.portal);
  S.enemies.push(e);
  return e;
}
export function spawnBoss(type) {
  const endless = S.run.endless ? 1 + S.run.depth * 0.1 : 1;
  const h = hasModel(BOSS_MODEL[type]) ? makeFoeActor(BOSS_MODEL[type]) : makeBoss(type);
  const z = -ARENA_R + 4;
  h.root.position.set(0, 0, z);
  const e = { type: 'boss', boss: type, h, x: 0, z, vx: 0, vz: 0, hp: BOSS[type] * endless, maxHp: BOSS[type] * endless, r: type === 'storm' ? 2.2 : type === 'makara' ? 2.0 : 1.3, spd: type === 'kali' ? 3.2 : type === 'makara' ? 3.0 : 2.6, dmg: 24 * Math.sqrt(endless), heavy: true, shards: 25, state: 'intro', t: 0, face: 0, stunT: 0, burn: null, deadT: 0, cd: 1.5, pat: 0, ph: 0, phase2: false, float: type === 'vetala' || type === 'storm' || type === 'brahma' };
  e.blob = blob(e.r * 1.4); e.blob.position.set(0, 0.03, z); scene.add(e.blob);
  scene.add(h.root);
  if (type === 'pyre') { e.aura = new THREE.PointLight('#ff5010', 20, 10, 1.6); h.body.add(e.aura); }
  if (type === 'kali') { e.aura = new THREE.PointLight('#a020ff', 16, 10, 1.6); h.body.add(e.aura); }
  S.enemies.push(e); S.boss = e;
  return e;
}
export function hurtEnemy(e, dmg, o = {}) {
  if (e.dead || e.state === 'spawn' || e.state === 'intro') return;
  e.hp -= dmg; e.h.flash = e.type === 'boss' ? 0.4 : 1;
  const big = o.crit || dmg >= 40;
  UI.floatText(e.x, (e.type === 'boss' ? 4 : 2) + rand(0, 0.4), e.z, Math.round(dmg) + (o.crit ? '!' : ''), (o.crit ? 'crit ' : '') + (big ? 'big' : ''));
  if (!o.silent) SFX.hit(o.crit);
  const kbm = e.type === 'boss' ? 0.08 : e.heavy ? 0.35 : 1;
  e.vx += (o.dx || 0) * (o.kb || 0) * 3 * kbm; e.vz += (o.dz || 0) * (o.kb || 0) * 3 * kbm;
  if (!e.heavy && o.kb >= 6 && e.state !== 'stun') { e.state = 'recover'; e.t = 0; }
  if (o.burn) e.burn = { t: 3, dps: o.burn };
  const col = e.type === 'boss' ? new THREE.Color(BCOL[e.boss]).toArray() : [0.6, 0.2, 0.9];
  parts.burst(e.x, 1.2 * (e.type === 'boss' ? 2 : 1), e.z, o.crit ? 16 : 9, { color: col, speed: 6, life: 0.45, size: 0.32 });
  parts.burst(e.x, 1.2, e.z, 4, { color: [1, 0.9, 0.6], speed: 9, life: 0.2, size: 0.25, grav: 0 });
  if (S.p) S.p.astra = Math.min(100, S.p.astra + (o.silent ? 1 : 4));
  if (e.hp <= 0) killEnemy(e);
}
function killEnemy(e) {
  e.dead = true; e.deadT = 0; e.state = 'dead';
  S.run.kills++;
  if (S.p) S.p.astra = Math.min(100, S.p.astra + 8);
  if (lvl('mani') && S.p) { S.p.hp = Math.min(S.p.maxHp, S.p.hp + 3 * lvl('mani')); }
  SFX.kill();
  parts.burst(e.x, 1, e.z, 26, { color: [0.35, 0.1, 0.5], speed: 5, lift: 2, grav: -1, life: 0.9, size: 0.55 });
  for (let i = 0; i < e.shards; i++) dropPickup('shard', e.x + rand(-0.6, 0.6), e.z + rand(-0.6, 0.6));
  if (Math.random() < 0.1 && e.type !== 'boss') dropPickup('heal', e.x, e.z);
  if (e.type === 'boss') { for (const o of S.enemies) if (o !== e && !o.dead) { o.state = o.state === 'spawn' ? 'chase' : o.state; killEnemy(o); } S.tsTarget = 0.2; S.timers.push({ t: 0.5, fn: () => S.tsTarget = 1 }); S.shake = 1; UI.flashScreen('rgba(255,255,255,0.9)', 900); S.onEvent('bossdown', e); }
}
function removeEnemy(e) {
  scene.remove(e.h.root); scene.remove(e.blob); if (e.portal) scene.remove(e.portal); if (e.tele) scene.remove(e.tele);
  e.h.mats.forEach(m => m.dispose());
}

function dropPickup(kind, x, z) {
  const g = new THREE.Group(); g.position.set(x, 0.6, z);
  if (kind === 'shard') { mesh(G.ico(0.16, 0), new THREE.MeshBasicMaterial({ color: '#ff6a4a' }), 0, 0, 0, g); g.add(glowSprite('#ff6a3a', 0.9, 0.8)); }
  else { mesh(G.ico(0.2, 0), new THREE.MeshBasicMaterial({ color: '#6aff8a' }), 0, 0, 0, g); g.add(glowSprite('#5aff7a', 1.3, 0.8)); }
  scene.add(g);
  S.pickups.push({ kind, x, z, g, vy: rand(3, 5), y: 0.6, t: 0, vx: rand(-2, 2), vz: rand(-2, 2) });
}

/* telegraphed zones */
function zone(o) {
  const z = Object.assign({ t: 0, fired: false, life: 0.35, persist: 0 }, o);
  if (z.shape === 'circle') { z.mesh = makeDisc(z.color || '#ff2a1a', 0.25); z.mesh.scale.setScalar(z.r); z.edge = makeRing(z.color || '#ff3a2a', 0.93, 1, 0.8); z.edge.scale.setScalar(z.r); z.edge.position.set(z.x, 0.07, z.z); scene.add(z.edge); }
  else if (z.shape === 'rect') { z.mesh = new THREE.Mesh(new THREE.PlaneGeometry(z.w, z.len), new THREE.MeshBasicMaterial({ color: z.color || '#ff2a1a', transparent: true, opacity: 0.28, depthWrite: false })); z.mesh.rotation.set(-Math.PI / 2, 0, z.ang); z.mesh.renderOrder = 2; z.cx = z.x + Math.sin(z.ang) * z.len / 2; z.cz = z.z + Math.cos(z.ang) * z.len / 2; z.mesh.rotation.z = z.ang; }
  else if (z.shape === 'ring') { z.mesh = makeRing(z.color || '#ff5a1a', 0.88, 1, 0.85); z.rr = 0.5; }
  if (z.shape === 'rect') z.mesh.position.set(z.cx, 0.05, z.cz); else z.mesh.position.set(z.x, 0.05, z.z);
  scene.add(z.mesh); S.zones.push(z);
  return z;
}
function inZone(z, x, y) {
  if (z.shape === 'circle') return Math.hypot(x - z.x, y - z.z) < z.r;
  if (z.shape === 'rect') { const dx = x - z.x, dz = y - z.z, f = dx * Math.sin(z.ang) + dz * Math.cos(z.ang), s = dx * Math.cos(z.ang) - dz * Math.sin(z.ang); return f > 0 && f < z.len && Math.abs(s) < z.w / 2; }
  return false;
}
function updateZones(dt) {
  const p = S.p;
  for (let i = S.zones.length - 1; i >= 0; i--) {
    const z = S.zones[i]; z.t += dt;
    if (z.shape === 'ring') {
      z.rr += z.speed * dt; z.mesh.scale.setScalar(z.rr);
      const d = Math.hypot(p.x - z.x, p.z - z.z);
      if (!z.fired && Math.abs(d - z.rr) < 0.55 && p.downT <= 0) { if (hurtPlayer(z.dmg, z.x, z.z)) z.fired = true; }
      if (Math.random() < 0.6) { const a = rand(0, TAU); parts.emit(z.x + Math.cos(a) * z.rr, 0.3, z.z + Math.sin(a) * z.rr, { color: [1, 0.4, 0.1], speed: 1, lift: 2, life: 0.4, size: 0.5 }); }
      if (z.rr > z.maxR) { scene.remove(z.mesh); S.zones.splice(i, 1); }
      continue;
    }
    if (!z.fired) {
      const k = z.t / z.delay;
      z.mesh.material.opacity = 0.18 + 0.25 * k + Math.sin(z.t * 30) * 0.05 * k;
      if (z.edge) z.edge.material.opacity = 0.5 + 0.5 * Math.sin(z.t * 20);
      if (z.t >= z.delay) {
        z.fired = true; z.t = 0;
        if (inZone(z, p.x, p.z)) hurtPlayer(z.dmg, z.x, z.z);
        if (z.onFire) z.onFire(z);
        if (z.edge) { scene.remove(z.edge); z.edge = null; }
        if (z.persist) { z.mesh.material.color.set('#ff6a10'); z.mesh.material.opacity = 0.35; }
      }
    } else {
      if (z.persist) {
        if (inZone(z, p.x, p.z) && p.inv <= 0) hurtPlayer(z.persistDmg || 8, z.x, z.z);
        if (Math.random() < dt * 25) parts.emit(z.x + rand(-z.r, z.r) * 0.7, 0.2, z.z + rand(-z.r, z.r) * 0.7, { color: [1, 0.45, 0.1], speed: 0.4, lift: 2.5, grav: 1, life: 0.7, size: 0.6 });
      }
      z.mesh.material.opacity *= z.persist ? 1 : 0.85;
      if (z.t > (z.persist || z.life)) { scene.remove(z.mesh); S.zones.splice(i, 1); }
    }
  }
}
function slamFx(x, z, r, color = [1, 0.5, 0.15]) {
  parts.burst(x, 0.3, z, 30 + r * 8, { color, speed: r * 3.5, grav: 0, life: 0.5, size: 0.6, up: 0.1 });
  parts.burst(x, 0.3, z, 14, { color: [0.4, 0.35, 0.3], speed: r * 2, lift: 2, life: 0.8, size: 1, grow: 0.8 });
  SFX.slam(); S.shake = Math.max(S.shake, 0.5);
}
function lightning(x, z) {
  const bolt = new THREE.Group();
  let px = x, py = 18, pz = z;
  const m = new THREE.MeshBasicMaterial({ color: '#dff4ff', transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false });
  for (let i = 0; i < 7; i++) {
    const nx = x + rand(-1, 1) * (i < 6 ? 1 : 0), ny = py - 18 / 7, nz = z + rand(-1, 1) * (i < 6 ? 1 : 0);
    const len = Math.hypot(nx - px, ny - py, nz - pz);
    const seg = new THREE.Mesh(G.box(0.12, 1, 0.12), m); seg.scale.y = len;
    seg.position.set((px + nx) / 2, (py + ny) / 2, (pz + nz) / 2); seg.lookAt(nx, ny, nz); seg.rotateX(Math.PI / 2);
    bolt.add(seg); px = nx; py = ny; pz = nz;
  }
  const g = glowSprite('#9ad8ff', 5, 1); g.position.set(x, 0.5, z); bolt.add(g);
  scene.add(bolt);
  let t = 0; S.timers.push({ t: 0.25, fn: () => { scene.remove(bolt); m.dispose(); } });
  parts.burst(x, 0.3, z, 20, { color: [0.7, 0.9, 1], speed: 6, life: 0.4, size: 0.4 });
  if (S.world) S.world.flash = 0.6;
  SFX.zap();
}
function shoot(x, z, ang, speed, dmg, color = '#c040ff', size = 0.9) {
  const g = new THREE.Group(); g.position.set(x, 1.1, z);
  g.add(glowSprite(color, size * 1.6, 0.9));
  mesh(G.ico(0.18 * size, 0), new THREE.MeshBasicMaterial({ color: '#ffffff' }), 0, 0, 0, g).castShadow = false;
  scene.add(g);
  S.projs.push({ x, z, vx: Math.sin(ang) * speed, vz: Math.cos(ang) * speed, dmg, g, life: 5, r: 0.35 * size, color });
}

/* ---------------- enemy AI ---------------- */
function aiEnemy(e, dt) {
  const p = S.p, dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz), toP = Math.atan2(dx, dz);
  const turn = (a, k = 8) => { let da = a - e.face; da = Math.atan2(Math.sin(da), Math.cos(da)); e.face += da * Math.min(1, k * dt); };
  const move = (ang, spd) => { e.vx += (Math.sin(ang) * spd - e.vx) * Math.min(1, dt * 8); e.vz += (Math.cos(ang) * spd - e.vz) * Math.min(1, dt * 8); };
  e.t += dt; e.cd -= dt;
  const pDown = p.downT > 0;
  switch (ETYPES[e.type].ai || e.type) {
    case 'preta':
      if (e.state === 'chase') { turn(toP); move(toP, pDown ? 0 : e.spd); if (d < 1.9 && e.cd <= 0 && !pDown) { e.state = 'windup'; e.t = 0; } }
      else if (e.state === 'windup') { turn(toP, 4); move(0, 0); e.vx *= 0.8; e.vz *= 0.8; if (e.t > 0.42) { e.state = 'strike'; e.t = 0; e.vx = Math.sin(e.face) * 9; e.vz = Math.cos(e.face) * 9; e.didHit = false; } }
      else if (e.state === 'strike') { if (!e.didHit && d < 1.3 + e.r) { e.didHit = true; hurtPlayer(e.dmg, e.x, e.z); } if (e.t > 0.18) { e.state = 'recover'; e.t = 0; e.cd = rand(0.8, 1.4); } }
      else if (e.state === 'recover') { e.vx *= 0.85; e.vz *= 0.85; if (e.t > 0.5) e.state = 'chase'; }
      break;
    case 'dakini':
      if (e.state === 'chase') {
        turn(toP);
        const want = d > 6.5 ? toP : d < 4.5 ? toP + Math.PI : toP + e.strafe * Math.PI / 2;
        move(want, e.spd * 0.8);
        if (e.cd <= 0 && d < 9 && !pDown) {
          e.state = 'windup'; e.t = 0; e.dashAng = toP;
          e.tele = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 8), new THREE.MeshBasicMaterial({ color: '#ff2a6a', transparent: true, opacity: 0.3, depthWrite: false }));
          e.tele.rotation.set(-Math.PI / 2, 0, toP); e.tele.position.set(e.x + Math.sin(toP) * 4, 0.06, e.z + Math.cos(toP) * 4); scene.add(e.tele);
        }
      } else if (e.state === 'windup') {
        e.vx *= 0.8; e.vz *= 0.8; e.face = e.dashAng;
        if (e.tele) e.tele.material.opacity = 0.2 + 0.3 * (e.t / 0.6);
        if (e.t > 0.6) { e.state = 'strike'; e.t = 0; e.didHit = false; if (e.tele) { scene.remove(e.tele); e.tele = null; } }
      } else if (e.state === 'strike') {
        e.vx = Math.sin(e.dashAng) * 17; e.vz = Math.cos(e.dashAng) * 17;
        parts.emit(e.x, 1, e.z, { color: [0.8, 0.1, 0.4], speed: 0.5, grav: 0, life: 0.3, size: 0.5 });
        if (!e.didHit && d < 1.1 + e.r) { e.didHit = true; hurtPlayer(e.dmg, e.x, e.z); }
        if (e.t > 0.45) { e.state = 'recover'; e.t = 0; e.cd = rand(1.8, 2.8); }
      } else if (e.state === 'recover') { e.vx *= 0.82; e.vz *= 0.82; if (e.t > 0.7) { e.state = 'chase'; e.strafe = -e.strafe; } }
      break;
    case 'vetala':
      if (e.state === 'chase') {
        turn(toP);
        const want = d > 9 ? toP : d < 6 ? toP + Math.PI : toP + e.strafe * Math.PI / 2;
        move(want, e.spd);
        if (e.cd <= 0 && !pDown) { e.state = 'cast'; e.t = 0; }
      } else if (e.state === 'cast') {
        e.vx *= 0.85; e.vz *= 0.85; turn(toP, 10);
        if (Math.random() < 0.5) parts.emit(e.x, 1.9, e.z, { color: [0.9, 0.2, 0.3], speed: 1.5, grav: 0, life: 0.3, size: 0.3 });
        if (e.t > 0.6) {
          const n = S.run.era >= 3 ? 3 : 1;
          for (let k = 0; k < n; k++) shoot(e.x, e.z, toP + (k - (n - 1) / 2) * 0.28, 7.5, e.dmg, '#ff3050');
          SFX.shot(); e.state = 'recover'; e.t = 0; e.cd = rand(1.8, 2.6);
        }
      } else { e.vx *= 0.9; e.vz *= 0.9; if (e.t > 0.4) { e.state = 'chase'; if (Math.random() < 0.4) e.strafe = -e.strafe; } }
      break;
    case 'rakshasa':
      if (e.state === 'chase') { turn(toP, 4); move(toP, pDown ? 0 : e.spd); if (d < 3.2 && e.cd <= 0 && !pDown) { e.state = 'windup'; e.t = 0; const tx = e.x + Math.sin(e.face) * 1.8, tz = e.z + Math.cos(e.face) * 1.8; e.z0 = zone({ shape: 'circle', x: tx, z: tz, r: 2.6, delay: 0.95, dmg: e.dmg, onFire: z => slamFx(z.x, z.z, 2.6) }); } }
      else if (e.state === 'windup') { e.vx *= 0.8; e.vz *= 0.8; if (e.t > 0.95) { e.state = 'strike'; e.t = 0; } }
      else if (e.state === 'strike') { if (e.t > 0.25) { e.state = 'recover'; e.t = 0; e.cd = rand(1.2, 2); } }
      else if (e.state === 'recover') { e.vx *= 0.85; e.vz *= 0.85; if (e.t > 0.9) e.state = 'chase'; }
      break;
  }
}

/* ---------------- bosses ---------------- */
function aiBoss(e, dt) {
  const p = S.p, dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz), toP = Math.atan2(dx, dz);
  e.t += dt; e.cd -= dt;
  if (!e.phase2 && e.hp < e.maxHp * 0.5) { e.phase2 = true; UI.banner(e.h === null ? '' : ERAS[S.run.era % NERA].boss.name + ' rages', 'Phase two', 1600, 'boss'); SFX.roar(); S.shake = 0.6; e.cd = 1; }
  const sp = e.phase2 ? 1.3 : 1;
  const turn = (a, k = 5) => { let da = a - e.face; da = Math.atan2(Math.sin(da), Math.cos(da)); e.face += da * Math.min(1, k * dt); };
  const move = (ang, spd) => { e.vx += (Math.sin(ang) * spd - e.vx) * Math.min(1, dt * 5); e.vz += (Math.cos(ang) * spd - e.vz) * Math.min(1, dt * 5); };
  if (e.state === 'act') { e.act(dt); return; }
  // idle/chase between attacks
  turn(toP);
  const want = d > 5 ? toP : toP + Math.PI / 2;
  move(want, (d > 3.5 ? e.spd : e.spd * 0.4) * sp);
  if (e.cd > 0 || p.downT > 0) return;
  const pats = { pyre: ['slam', 'rings', 'slam', 'summon', 'charge'], makara: ['charge', 'rings', 'volley', 'summon', 'charge', 'spiral'], vetala: ['volley', 'blink', 'volley', 'summon', 'spiral'], brahma: ['volley', 'bolts', 'blink', 'summon', 'spiral', 'rings'], storm: ['bolts', 'hail', 'bolts', 'summon', 'chase'], kali: ['thrust', 'rings', 'bolts', 'volley', 'summon', 'thrust', 'spiral', 'slam'] }[e.boss];
  const name = pats[e.pat++ % pats.length];
  startBossAct(e, name, sp);
}
function startBossAct(e, name, sp) {
  const p = S.p;
  e.state = 'act'; e.t = 0;
  const done = (cd = 1.2) => { e.state = 'chase'; e.t = 0; e.cd = cd / sp; e.anim = null; };
  const toP = () => Math.atan2(p.x - e.x, p.z - e.z);
  if (name === 'slam') {
    e.anim = 'windup'; e.face = toP();
    const tx = e.x + Math.sin(e.face) * 2.6, tz = e.z + Math.cos(e.face) * 2.6;
    zone({ shape: 'circle', x: tx, z: tz, r: 3.6, delay: 1.0 / sp, dmg: e.dmg * 1.2, onFire: z => { slamFx(z.x, z.z, 3.6); if (e.phase2 && (e.boss === 'pyre' || e.boss === 'kali')) zone({ shape: 'circle', x: z.x, z: z.z, r: 2.4, delay: 0, dmg: 0, persist: 4, persistDmg: 6 }); } });
    e.act = dt => { e.vx *= 0.8; e.vz *= 0.8; if (e.t > 1.0 / sp) e.anim = 'strike'; if (e.t > 1.5 / sp) done(); };
  } else if (name === 'rings') {
    e.anim = 'cast'; let n = 0;
    e.act = dt => { e.vx *= 0.8; e.vz *= 0.8; if (e.t > 0.6 + n * 0.75 / sp && n < (e.phase2 ? 4 : 3)) { n++; zone({ shape: 'ring', x: e.x, z: e.z, speed: 6.5 * sp, maxR: 20, dmg: e.dmg * 0.8, color: BCOL[e.boss] }); SFX.slam(); } if (e.t > 0.9 + 3 * 0.75 / sp) done(1.0); };
  } else if (name === 'summon') {
    e.anim = 'cast';
    const types = { pyre: ['preta', 'preta', 'preta'], makara: ['drowned', 'drowned', 'preta'], brahma: ['preta', 'vetala', 'dakini'], vetala: ['vetala', 'vetala', 'preta'], storm: ['dakini', 'dakini', 'vetala'], kali: ['rakshasa', 'dakini', 'vetala'] }[e.boss];
    const alive = S.enemies.filter(x => !x.dead && x.type !== 'boss').length;
    if (alive < 4) types.forEach((t, i) => { const a = (i / types.length) * TAU + rand(0, 1); spawnEnemy(t, clamp(Math.cos(a) * 9, -11, 11), clamp(Math.sin(a) * 9, -11, 11), i * 0.25); });
    SFX.spawn(); SFX.roar();
    e.act = dt => { e.vx *= 0.8; e.vz *= 0.8; if (e.t > 1.2) done(1.4); };
  } else if (name === 'charge') {
    e.anim = 'windup'; e.face = toP(); const ang = e.face;
    zone({ shape: 'rect', x: e.x, z: e.z, ang, len: 14, w: 2.6, delay: 0.9 / sp, dmg: e.dmg });
    e.act = dt => {
      if (e.t < 0.9 / sp) { e.vx *= 0.8; e.vz *= 0.8; return; }
      e.anim = 'strike';
      if (e.t < 1.5 / sp) { e.vx = Math.sin(ang) * 22; e.vz = Math.cos(ang) * 22; parts.emit(e.x, 1, e.z, { color: [1, 0.4, 0.1], speed: 2, life: 0.4, size: 0.9 }); }
      else { e.vx *= 0.8; e.vz *= 0.8; if (e.t > 2.1 / sp) done(); }
    };
  } else if (name === 'volley') {
    e.anim = 'cast'; let n = 0;
    e.act = dt => {
      e.vx *= 0.85; e.vz *= 0.85;
      if (e.t > 0.5 + n * 0.45 / sp && n < 3) { n++; const a = toP(), c = e.phase2 ? 9 : 7; for (let k = 0; k < c; k++) shoot(e.x, e.z, a + (k - (c - 1) / 2) * 0.17, 8.5, e.dmg * 0.6, BCOL[e.boss], 1.1); SFX.shot(); }
      if (e.t > 0.6 + 3 * 0.45 / sp) done(0.9);
    };
  } else if (name === 'spiral') {
    e.anim = 'cast'; let acc = 0, a0 = 0;
    e.act = dt => {
      e.vx *= 0.8; e.vz *= 0.8; acc += dt; a0 += dt * 2.2;
      while (acc > 0.11) { acc -= 0.11; for (let k = 0; k < 4; k++) shoot(e.x, e.z, a0 + k * TAU / 4, 6.5, e.dmg * 0.55, BCOL[e.boss], 0.9); }
      if (e.t > 2.6) done(1.2);
    };
  } else if (name === 'blink') {
    e.anim = 'cast'; let phase = 0;
    e.act = dt => {
      if (phase === 0 && e.t > 0.4) { phase = 1; parts.burst(e.x, 2, e.z, 30, { color: [0.6, 0.1, 0.3], speed: 5, life: 0.6, size: 0.6 }); const a = rand(0, TAU); e.x = clamp(p.x + Math.cos(a) * 2.5, -11, 11); e.z = clamp(p.z + Math.sin(a) * 2.5, -11, 11); e.face = toP(); zone({ shape: 'circle', x: e.x, z: e.z, r: 3.4, delay: 0.75 / sp, dmg: e.dmg, onFire: z => slamFx(z.x, z.z, 3.4, [0.9, 0.2, 0.4]) }); e.anim = 'windup'; SFX.spawn(); }
      if (phase === 1 && e.t > 0.4 + 0.75 / sp) { e.anim = 'strike'; phase = 2; }
      if (phase === 2 && e.t > 1.6) done(1.0);
    };
  } else if (name === 'bolts') {
    e.anim = 'cast'; let n = 0;
    const count = e.phase2 ? 7 : 5;
    e.act = dt => {
      e.vx *= 0.85; e.vz *= 0.85;
      if (e.t > 0.3 + n * 0.28 && n < count) { n++; const lead = n === 1 ? 0 : 1; zone({ shape: 'circle', x: clamp(p.x + p.vx * 0.25 * lead + rand(-1.2, 1.2), -13, 13), z: clamp(p.z + p.vz * 0.25 * lead + rand(-1.2, 1.2), -13, 13), r: 1.7, delay: 0.95 / sp, dmg: e.dmg * 0.9, color: '#5ab8ff', onFire: z => lightning(z.x, z.z) }); }
      if (e.t > 0.3 + count * 0.28 + 1.2) done(0.8);
    };
  } else if (name === 'hail') {
    e.anim = 'cast'; let acc = 0;
    e.act = dt => {
      e.vx *= 0.85; e.vz *= 0.85; acc += dt;
      while (acc > 0.12) { acc -= 0.12; const x = rand(-12, 12), z = rand(-12, 12); if (Math.hypot(x, z) < 13) zone({ shape: 'circle', x, z, r: 1.1, delay: 0.8, dmg: e.dmg * 0.5, color: '#9ad8ff', onFire: zz => parts.burst(zz.x, 0.3, zz.z, 10, { color: [0.8, 0.9, 1], speed: 4, life: 0.4, size: 0.35 }) }); }
      if (e.t > 2.4) done(1.0);
    };
  } else if (name === 'chase') {
    e.anim = 'cast'; let n = 0;
    e.act = dt => { e.vx *= 0.85; e.vz *= 0.85; if (e.t > 0.2 + n * 0.35 && n < 8) { n++; zone({ shape: 'circle', x: p.x, z: p.z, r: 1.5, delay: 0.7, dmg: e.dmg * 0.8, color: '#5ab8ff', onFire: z => lightning(z.x, z.z) }); } if (e.t > 3.8) done(1.2); };
  } else if (name === 'thrust') {
    e.anim = 'windup'; e.face = toP();
    const angs = e.phase2 ? [e.face - 0.5, e.face, e.face + 0.5] : [e.face];
    for (const a of angs) zone({ shape: 'rect', x: e.x, z: e.z, ang: a, len: 13, w: 1.8, delay: 0.85 / sp, dmg: e.dmg, color: '#c040ff', onFire: z => { for (let k = 0; k < 12; k++) parts.emit(z.x + Math.sin(z.ang) * k, 0.4, z.z + Math.cos(z.ang) * k, { color: [0.7, 0.2, 1], speed: 2, lift: 2, life: 0.5, size: 0.6 }); SFX.zap(); } });
    e.act = dt => { e.vx *= 0.8; e.vz *= 0.8; if (e.t > 0.85 / sp) e.anim = 'strike'; if (e.t > 1.4 / sp) done(0.9); };
  }
}

/* skinned enemies: gameplay state -> animation clip */
function foeAnim(e, dt, spd) {
  const h = e.h, an = h.an, st = e.state, anim = e.anim, heavy = e.type === 'boss' || e.heavy, floats = h.floats || e.float;
  an.layers.speed = clamp(spd, 0, 1);
  if (e.dead) an.play('fall', { fade: 0.08, speed: e.type === 'boss' ? 0.9 : 1.5 });
  else if (st === 'spawn') an.play(floats ? 'float' : 'idle', { fade: 0 });
  else if (st === 'intro') an.play('roar', { fade: 0.2 });
  else if (e.stunT > 0) an.play('stagger', { fade: 0.12 });
  else if (st === 'windup' || anim === 'windup') an.scrub(heavy ? 'windup' : 'clawWind', clamp(e.t / (heavy ? 0.9 : 0.45), 0, 1));
  else if (st === 'strike' || anim === 'strike') an.play(heavy ? 'slam' : 'claw', { fade: 0.04, speed: heavy ? 1.3 : 2 });
  else if (st === 'cast' || anim === 'cast') an.play(e.type === 'boss' ? 'castUp' : 'castLoop', { fade: 0.15 });
  else if (h.flash > 0.55 && e.type !== 'boss') an.play('hurt', { fade: 0.03, restart: h.flash > 0.95 });
  else if (floats) an.play('float', { fade: 0.3 });
  else if (spd > 0.12) an.play(heavy || spd < 0.55 ? 'walk' : 'run', { fade: 0.2, speed: 0.7 + clamp(spd, 0, 1.2) * (heavy ? 0.6 : 0.7) });
  else an.play('idle', { fade: 0.3 });
  tickActor(h, dt);
  if (floats && !e.dead) h.root.position.y += 0.35 + Math.sin(S.t * 2.2 + (e.ph || 0)) * 0.12;
}

/* ---------------- waves ---------------- */
function makeWaves(era, chamber) {
  const nWaves = chamber === 0 ? 2 : 3, waves = [];
  const pool = [['preta', 'preta', 'preta', 'dakini', chamber >= 2 ? 'rakshasa' : 'preta'],
  ['drowned', 'drowned', 'preta', 'dakini', chamber >= 2 ? 'rakshasa' : 'drowned'],
  ['preta', 'vetala', 'vetala', 'dakini', 'rakshasa'],
  ['preta', 'vetala', 'dakini', 'dakini', 'rakshasa'],
  ['preta', 'dakini', 'dakini', 'vetala', 'rakshasa'],
  ['preta', 'dakini', 'vetala', 'rakshasa', 'rakshasa']][era % NERA];
  for (let w = 0; w < nWaves; w++) {
    let budget = 3.5 + era * 0.85 + chamber * 1.1 + w * 1.2 + (S.run.endless ? S.run.depth * 0.4 : 0);
    const list = [];
    while (budget > 0.9 && list.length < 10) { const t = pick(pool); if (ETYPES[t].pts > budget + 0.6) { if (budget < 1.1) break; continue; } list.push(t); budget -= ETYPES[t].pts; }
    waves.push(list);
  }
  return waves;
}
function spawnWave(list) {
  const p = S.p;
  list.forEach((t, i) => {
    let x, z, tries = 0;
    do { const a = rand(0, TAU), r = rand(4, ARENA_R - 1.5); x = Math.cos(a) * r; z = Math.sin(a) * r; tries++; } while (Math.hypot(x - p.x, z - p.z) < 5.5 && tries < 20);
    spawnEnemy(t, x, z, i * 0.18);
  });
  SFX.spawn();
}

/* ---------------- chamber flow ---------------- */
export function clearActors() {
  for (const e of S.enemies) removeEnemy(e);
  for (const pr of S.projs) scene.remove(pr.g);
  for (const z of S.zones) { scene.remove(z.mesh); if (z.edge) scene.remove(z.edge); }
  for (const pk of S.pickups) scene.remove(pk.g);
  for (const d of S.decoys) scene.remove(d.g);
  for (const w of S.pwaves) scene.remove(w.ring);
  if (S.portal) { scene.remove(S.portal.g); S.portal = null; }
  S.enemies = []; S.projs = []; S.zones = []; S.pickups = []; S.timers = []; S.decoys = []; S.pwaves = []; S.boss = null;
  parts.clear(); UI.clearFloats();
}
export function startChamber() {
  clearActors();
  const run = S.run, era = run.era % NERA;
  const isBoss = run.endless ? (run.depth % 5 === 4) : run.chamber === 4;
  S.world = buildEra(era, run.endless ? run.depth : run.chamber);
  if (!S.p) spawnPlayer(); else scene.add(S.p.h.root, S.p.blob, S.p.slash, S.p.fill);
  const p = S.p, st = stats();
  p.x = 0; p.z = ARENA_R - 3; p.vx = p.vz = 0; p.face = Math.PI; p.atk = null; p.dashT = 0; p.inv = 1; p.karnaUsed = false; p.downT = 0;
  p.maxHp = st.maxHp; p.hp = Math.min(p.hp, p.maxHp); p.astra = Math.max(p.astra, 25 * (run.up.astra || 0));
  S.camPos = null;
  if (isBoss) {
    S.phase = 'bossintro'; S.waves = []; S.waveIdx = 0;
    const b = ERAS[era].boss;
    spawnBoss(b.type);
    musicSet('calm', LOOK[era].root);
    S.onEvent('bossintro', b);
  } else {
    S.phase = 'fight'; S.waves = makeWaves(era, run.endless ? Math.min(3, run.depth % 5) : run.chamber); S.waveIdx = 0;
    S.timers.push({ t: 0.9, fn: () => spawnWave(S.waves[S.waveIdx++]) });
    musicSet('fight', LOOK[era].root);
  }
  UI.chamberLabel(run.endless ? `Endless · Chamber ${run.depth + 1}` : `${ERAS[era].name} · ${isBoss ? 'Guardian' : 'Chamber ' + (run.chamber + 1) + ' / 4'}`);
}
export function beginBossFight() {
  if (!S.boss) return;
  S.boss.state = 'chase'; S.boss.cd = 1.2; S.phase = 'fight';
  musicSet('boss', LOOK[S.run.era % NERA].root * 0.75);
}
export function openPortal() {
  const g = new THREE.Group(); g.position.set(0, 0, -ARENA_R + 2.5);
  const ring = makeRing('#ffb040', 0.7, 1.4, 0.9); ring.position.y = 0.08; g.add(ring);
  const col = glowSprite('#ffc060', 3.5, 0.9); col.position.y = 1.6; g.add(col);
  const pl = new THREE.PointLight('#ffb040', 8, 8, 2); pl.position.y = 1.5; g.add(pl);
  scene.add(g); S.portal = { g, ring, col, t: 0 };
  S.phase = 'portal';
}

/* ---------------- hero animation ---------------- */
const ATK_CLIPS = ['atk1', 'atk2', 'atk3'];
// the blow lands at k = 0.3 of the attack; the clips put the hit pose at 0.36
const atkTime = k => k < 0.3 ? k / 0.3 * 0.36 : 0.36 + (k - 0.3) / 0.7 * 0.64;
function heroAnim(p, dt, rdt) {
  const an = p.h.an;
  let sdt = dt;
  if (p.downT > 0) { an.play(p.downT > 50 ? 'dead' : 'fall', { fade: 0.08 }); sdt = rdt; }
  else if (p.riseT > 0) { an.play('rise', { fade: 0.06, speed: 1.7 }); sdt = rdt; }
  else if (p.dashT > 0) an.play('dash', { fade: 0.05 });
  else if (p.atk) an.scrub(ATK_CLIPS[p.atk.n], atkTime(p.atk.k), p.atk.k < 0.05 ? 0.08 : 0.05);
  else if (p.hurtT > 0.12) an.play('hurt', { fade: 0.05 });
  else if (p.moveBlend > 0.12) an.play('run', { fade: 0.15, speed: 0.6 + 0.75 * p.moveBlend });
  else an.play(S.enemies.some(e => !e.dead && e.state !== 'spawn') ? 'guard' : 'idle', { fade: 0.25 });
  an.layers.speed = p.dashT > 0 ? 1.4 : p.moveBlend;
  tickActor(p.h, sdt);
}

/* ---------------- main update ---------------- */
export function update(rdt) {
  S.timeScale = damp(S.timeScale, S.tsTarget, 6, rdt);
  let dt = rdt * S.timeScale;
  if (S.freeze > 0) { S.freeze -= rdt; dt = 0; }
  S.t += dt;
  const p = S.p, st = stats();
  // timers
  for (let i = S.timers.length - 1; i >= 0; i--) { const tm = S.timers[i]; tm.t -= dt; if (tm.t <= 0) { S.timers.splice(i, 1); tm.fn(); } }

  /* player */
  p.t += dt;
  p.inv -= dt; p.dashCd -= dt; p.hurtT = Math.max(0, p.hurtT - dt); p.h.flash = Math.max(0, p.h.flash - dt * 5);
  if (p.downT > 0) {
    p.downT -= rdt; // real time
    p.vx *= 0.9; p.vz *= 0.9;
    if (p.downT <= 0) { if (S.run.wounds >= 4) { S.onEvent('runover'); p.downT = 99; } else rise(); }
  } else if (p.riseT > 0) {
    p.riseT -= rdt; p.vx *= 0.8; p.vz *= 0.8;
  } else if (S.phase !== 'bossintro' && S.phase !== 'done') {
    if (input.dashPressed && p.dashCd <= 0) startDash();
    if (input.astraPressed) useAstra();
    if (p.dashT > 0) {
      p.dashT -= dt;
      p.vx = p.dashDir[0] * 24; p.vz = p.dashDir[1] * 24;
      if (Math.random() < 0.8) parts.emit(p.x, 1, p.z, { color: [0.5, 0.2, 0.6], speed: 0.4, grav: 0, life: 0.3, size: 0.7 });
    } else {
      // attacks
      if (p.atk) {
        p.atk.k += dt / p.atk.dur;
        if (!p.atk.hit && p.atk.k >= 0.3) { p.atk.hit = true; attackHit(); }
        if ((input.attackPressed || input.attack) && p.atk.k > 0.45) p.queued = true;
        if (p.atk.k >= 1) { const n = p.atk.n; p.atk = null; p.comboT = 0.32; p.nextN = (n + 1) % 3; if (p.queued) { p.queued = false; startAttack(p.nextN); } }
      } else {
        p.comboT -= dt;
        if (input.attackPressed || input.attack) startAttack(p.comboT > 0 ? p.nextN : 0);
      }
      const mv = Math.hypot(input.mx, input.my), slow = p.atk ? 0.25 : 1;
      const tx = input.mx * st.move * slow, tz = input.my * st.move * slow;
      p.vx = damp(p.vx, tx, p.atk ? 6 : 14, dt); p.vz = damp(p.vz, tz, p.atk ? 6 : 14, dt);
      if (mv > 0.1 && !p.atk) { let da = Math.atan2(input.mx, input.my) - p.face; da = Math.atan2(Math.sin(da), Math.cos(da)); p.face += da * Math.min(1, dt * 16); }
    }
  }
  p.x += p.vx * dt; p.z += p.vz * dt;
  collide(p, 0.45);
  p.moveBlend = damp(p.moveBlend, clamp(Math.hypot(p.vx, p.vz) / 6, 0, 1), 10, dt);
  p.h.root.position.set(p.x, 0, p.z); p.h.root.rotation.y = p.face;
  p.blob.position.set(p.x, 0.03, p.z);
  p.fill.position.set(p.x, 4.5, p.z + 2.5);
  heroAnim(p, dt, rdt);
  p.h.root.visible = !(p.inv > 0 && p.downT <= 0 && p.dashT <= 0 && Math.floor(p.t * 20) % 2 && p.inv < 1.8 && p.hurtT > 0);
  // the wound glows brighter with each wound
  const w = S.run.wounds, pulse = 0.5 + 0.5 * Math.sin(p.t * (3 + w * 2));
  p.h.wound.glow.scale.setScalar(0.28 + w * 0.13 + pulse * 0.05 * (1 + w));
  p.h.wound.light.intensity = 1.6 + w * 1.4 + pulse;
  if (w >= 2 && Math.random() < dt * (w * 4)) parts.emit(p.x, 1.85, p.z, { color: [1, 0.15, 0.05], speed: 0.4, grav: -3, life: 0.5, size: 0.15 });
  p.slash.material.opacity *= Math.pow(0.0005, dt);

  /* enemies */
  for (let i = S.enemies.length - 1; i >= 0; i--) {
    const e = S.enemies[i];
    e.h.flash = Math.max(0, e.h.flash - dt * 6);
    if (e.dead) {
      e.deadT += dt;
      if (e.type === 'boss' && e.boss === 'storm') { e.h.root.position.y -= dt * 2; e.h.root.scale.multiplyScalar(1 - dt * 0.5); }
      else if (e.h.isMakara) animateMakara(e.h, S.t, { dead: Math.min(1, e.deadT) });
      else if (e.h.isFoe) foeAnim(e, dt, 0);
      else animate(e.h, { t: S.t, dead: Math.min(1, e.deadT * 2.5), float: e.float });
      if (e.deadT > 0.6) e.h.root.position.y -= dt * 1.5;
      if (e.deadT > (e.type === 'boss' ? 2.5 : 1.3)) { removeEnemy(e); S.enemies.splice(i, 1); }
      continue;
    }
    if (e.state === 'spawn') {
      e.t += dt;
      const k = clamp(e.t / 0.9, 0, 1);
      e.portal.scale.setScalar(Math.max(0.01, Math.sin(k * Math.PI) * 1.4 * e.h.spec.scale));
      e.portal.rotation.z += dt * 4;
      if (e.t > 0 && Math.random() < 0.6) parts.emit(e.x + rand(-0.6, 0.6), 0.2, e.z + rand(-0.6, 0.6), { color: [0.6, 0.2, 1], speed: 0.5, lift: 3, grav: 0, life: 0.6, size: 0.4 });
      e.h.root.position.set(e.x, lerp(-2.2, 0, clamp(e.t / 0.7, 0, 1)), e.z);
      e.face = Math.atan2(p.x - e.x, p.z - e.z); e.h.root.rotation.y = e.face;
      if (e.h.isFoe) foeAnim(e, dt, 0);
      if (e.t >= 0.9) { e.state = 'chase'; e.t = 0; scene.remove(e.portal); e.portal = null; }
      continue;
    }
    if (e.burn) { e.burn.t -= dt; const bd = e.burn.dps * dt; e.hp -= bd; e.burnAcc = (e.burnAcc || 0) + bd; if (e.burnAcc >= 5) { UI.floatText(e.x, 2, e.z, Math.round(e.burnAcc), 'burn'); e.burnAcc = 0; } if (Math.random() < 0.5) parts.emit(e.x, 1, e.z, { color: [1, 0.45, 0.1], speed: 0.6, lift: 2, life: 0.4, size: 0.4 }); if (e.hp <= 0) { killEnemy(e); continue; } if (e.burn.t <= 0) e.burn = null; }
    if (e.state === 'intro') { e.t += dt; }
    else if (e.stunT > 0) { e.stunT -= dt; e.vx *= 0.8; e.vz *= 0.8; if (Math.random() < 0.2) parts.emit(e.x, 2.2 * e.h.spec.scale, e.z, { color: [1, 1, 0.5], speed: 1, grav: 0, life: 0.4, size: 0.25 }); }
    else if (e.type === 'boss') aiBoss(e, dt);
    else aiEnemy(e, dt);
    e.x += e.vx * dt; e.z += e.vz * dt;
    if (e.type !== 'boss' || e.state !== 'act') { e.vx *= Math.pow(0.02, dt); e.vz *= Math.pow(0.02, dt); }
    collide(e, e.r);
    // separation
    for (const o of S.enemies) { if (o === e || o.dead) continue; const dx = e.x - o.x, dz = e.z - o.z, d = Math.hypot(dx, dz), m = e.r + o.r; if (d < m && d > 0.001) { const push = (m - d) * 0.5; e.x += dx / d * push; e.z += dz / d * push; } }
    { const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz), m = e.r + 0.45; if (d < m && d > 0.001 && p.dashT <= 0) { const push = (m - d); if (e.type === 'boss') { p.x -= dx / d * push; p.z -= dz / d * push; } else { e.x += dx / d * push * 0.6; p.x -= dx / d * push * 0.4; e.z += dz / d * push * 0.6; p.z -= dz / d * push * 0.4; } } }
    e.h.root.position.set(e.x, 0, e.z); e.h.root.rotation.y = e.face; e.blob.position.set(e.x, 0.03, e.z);
    const spd = Math.hypot(e.vx, e.vz) / Math.max(1, e.spd);
    if (e.h.isStorm) animateStorm(e.h, S.t, { cast: e.anim === 'cast', windup: e.anim === 'windup' ? 1 : 0 });
    else if (e.h.isMakara) animateMakara(e.h, S.t, { cast: e.anim === 'cast', windup: e.anim === 'windup' });
    else if (e.h.isFoe) foeAnim(e, dt, spd);
    else {
      const st2 = e.state, an = e.anim;
      animate(e.h, {
        t: S.t + e.ph, move: clamp(spd, 0, 1), float: e.float || e.type === 'vetala',
        windup: st2 === 'windup' || an === 'windup' ? clamp(e.t / 0.6, 0, 1) : (st2 === 'strike' || an === 'strike') ? 1 : 0,
        strike: st2 === 'strike' || an === 'strike' ? 1 : 0,
        cast: st2 === 'cast' || an === 'cast', hurt: e.h.flash * 0.6,
      });
    }
    if (e.aura) e.aura.intensity = (e.boss === 'pyre' ? 16 : 12) + Math.random() * 6;
    if (e.type === 'boss' && e.boss === 'pyre' && Math.random() < 0.7) parts.emit(e.x + rand(-1, 1), rand(1, 5), e.z + rand(-1, 1), { color: [1, rand(0.3, 0.6), 0.1], speed: 0.5, lift: 3, grav: 0.5, life: 0.7, size: 0.8 });
    if (e.type === 'boss' && e.boss === 'kali' && Math.random() < 0.5) parts.emit(e.x + rand(-1, 1), rand(1, 6), e.z + rand(-1, 1), { color: [0.6, 0.1, 1], speed: 0.4, lift: 2, grav: 0, life: 0.8, size: 0.7 });
  }

  /* projectiles */
  for (let i = S.projs.length - 1; i >= 0; i--) {
    const pr = S.projs[i]; pr.life -= dt;
    pr.x += pr.vx * dt; pr.z += pr.vz * dt; pr.g.position.set(pr.x, 1.1, pr.z);
    let dead = pr.life <= 0 || Math.hypot(pr.x, pr.z) > ARENA_R + 4;
    if (!dead && Math.hypot(pr.x - p.x, pr.z - p.z) < pr.r + 0.45 && p.dashT <= 0) { if (hurtPlayer(pr.dmg, pr.x - pr.vx, pr.z - pr.vz) || p.inv > 0) dead = true; }
    if (dead) { scene.remove(pr.g); S.projs.splice(i, 1); parts.burst(pr.x, 1.1, pr.z, 5, { color: [0.9, 0.3, 0.6], speed: 2, life: 0.3, size: 0.3 }); }
  }
  updateZones(dt);
  /* player waves (varuna, brahmashirsha, rising burst) */
  for (let i = S.pwaves.length - 1; i >= 0; i--) {
    const w = S.pwaves[i]; w.r += w.speed * dt; w.ring.scale.setScalar(w.r); w.ring.material.opacity = 0.8 * (1 - w.r / w.maxR);
    for (const e of S.enemies) { if (e.dead || w.hit.has(e) || e.state === 'spawn') continue; const d = Math.hypot(e.x - w.x, e.z - w.z); if (d < w.r + e.r) { w.hit.add(e); hurtEnemy(e, w.dmg, { kb: w.kb, dx: (e.x - w.x) / (d || 1), dz: (e.z - w.z) / (d || 1) }); } }
    if (w.r >= w.maxR) { scene.remove(w.ring); S.pwaves.splice(i, 1); }
  }
  /* shadow decoys */
  for (let i = S.decoys.length - 1; i >= 0; i--) {
    const d = S.decoys[i]; d.t -= dt; d.g.material.opacity = 0.5 + Math.sin(d.t * 40) * 0.3;
    if (d.t <= 0) { scene.remove(d.g); S.decoys.splice(i, 1); addPWave(d.x, d.z, 3, 18, d.dmg * stats().dmg, '#8a4aff', 4); parts.burst(d.x, 1, d.z, 20, { color: [0.5, 0.2, 1], speed: 6, life: 0.5, size: 0.5 }); }
  }
  /* pickups */
  for (let i = S.pickups.length - 1; i >= 0; i--) {
    const pk = S.pickups[i]; pk.t += dt;
    const dx = p.x - pk.x, dz = p.z - pk.z, d = Math.hypot(dx, dz);
    const magnet = (S.phase !== 'fight' || d < 3.5) && pk.t > 0.6;
    if (magnet) { const sp = 14 + pk.t * 4; pk.x += dx / (d || 1) * sp * dt; pk.z += dz / (d || 1) * sp * dt; }
    else { pk.x += pk.vx * dt; pk.z += pk.vz * dt; pk.vx *= 0.95; pk.vz *= 0.95; }
    pk.vy -= 14 * dt; pk.y = Math.max(0.5, pk.y + pk.vy * dt); if (pk.y === 0.5) pk.vy = Math.abs(pk.vy) * 0.4;
    pk.g.position.set(pk.x, pk.y + Math.sin(pk.t * 4) * 0.08, pk.z); pk.g.rotation.y += dt * 3;
    if (d < 0.7 && pk.t > 0.4) {
      if (pk.kind === 'shard') { S.run.shards++; SFX.pickup(); }
      else { p.hp = Math.min(p.maxHp, p.hp + 15); SFX.heal(); UI.floatText(p.x, 2.2, p.z, '+15', 'heal'); }
      scene.remove(pk.g); S.pickups.splice(i, 1);
    }
  }
  /* waves & chamber state */
  if (S.phase === 'fight' && !S.boss) {
    const alive = S.enemies.filter(e => !e.dead).length;
    const pending = S.timers.length > 0;
    if (!pending && alive <= (S.waveIdx < S.waves.length ? 1 : 0)) {
      if (S.waveIdx < S.waves.length) { const wv = S.waves[S.waveIdx++]; S.timers.push({ t: 0.6, fn: () => spawnWave(wv) }); }
      else { S.phase = 'cleared'; S.timers.push({ t: 1.1, fn: () => S.onEvent('cleared') }); musicSet('calm'); SFX.bell(); }
    }
  }
  if (S.phase === 'fight' && S.boss && S.boss.dead) { S.phase = 'done'; }
  if (S.portal) {
    S.portal.t += dt; S.portal.ring.rotation.z += dt * 2; S.portal.col.scale.setScalar(3.2 + Math.sin(S.portal.t * 4) * 0.4);
    if (Math.random() < 0.6) parts.emit(S.portal.g.position.x + rand(-0.8, 0.8), 0.2, S.portal.g.position.z + rand(-0.8, 0.8), { color: [1, 0.7, 0.3], speed: 0.4, lift: 3, grav: 0, life: 0.8, size: 0.35 });
    if (Math.hypot(p.x - S.portal.g.position.x, p.z - S.portal.g.position.z) < 1.4) { S.onEvent('portal'); scene.remove(S.portal.g); S.portal = null; }
  }

  if (S.world) updateWorld(S.world, dt, S.t, p, parts);
  parts.update(rdt * Math.max(0.3, S.timeScale) * (S.freeze > 0 ? 0.2 : 1));
  updateCamera(rdt);
  UI.vignette(p.hurtT * 2, S.run.wounds);
}

function collide(o, r) {
  const d = Math.hypot(o.x, o.z), lim = ARENA_R - r;
  if (d > lim) { o.x *= lim / d; o.z *= lim / d; }
  if (S.world) for (const c of S.world.colliders) { const dx = o.x - c.x, dz = o.z - c.z, dd = Math.hypot(dx, dz), m = c.r + r; if (dd < m && dd > 0.001) { o.x = c.x + dx / dd * m; o.z = c.z + dz / dd * m; } }
}

/* ---------------- camera ---------------- */
const camTmp = new THREE.Vector3(), lookTmp = new THREE.Vector3();
export function updateCamera(dt) {
  const p = S.p; if (!p) return;
  const aspect = window.innerWidth / window.innerHeight;
  const tall = S.boss && !S.boss.dead && S.boss.h.isFoe ? 1 : 0;   // a giant boss: pull back so his head stays in frame
  const back = (aspect < 1.5 ? 9 : 7.4) + tall * 1.4, up = (aspect < 1.5 ? 11 : 9.4) + tall * 0.8;
  let fx = p.x, fz = p.z;
  if (S.boss && !S.boss.dead && S.phase !== 'bossintro') { fx = lerp(p.x, S.boss.x, 0.3); fz = lerp(p.z, S.boss.z, 0.3); }
  if (S.phase === 'bossintro' && S.boss) { fx = S.boss.x; fz = S.boss.z + 2; }
  camTmp.set(fx * 0.95, up, fz * 0.95 + back);
  if (S.phase === 'bossintro') camTmp.set(S.boss.x, 4.5, S.boss.z + 9);
  if (!S.camPos) S.camPos = camTmp.clone();
  S.camPos.lerp(camTmp, 1 - Math.exp(-5 * dt));
  camera.position.copy(S.camPos);
  if (S.shake > 0) { camera.position.x += rand(-1, 1) * S.shake * 0.4; camera.position.y += rand(-1, 1) * S.shake * 0.3; S.shake = Math.max(0, S.shake - dt * 2.5); }
  lookTmp.set(S.camPos.x / 0.9 * (S.phase === 'bossintro' ? 1 : 1), S.phase === 'bossintro' ? 3 : 0.6, (S.phase === 'bossintro' ? S.boss.z : S.camPos.z - back));
  if (S.phase !== 'bossintro') lookTmp.set(fx, 0.6 + tall * 0.9, fz - 0.5);
  camera.lookAt(lookTmp);
}
export function getBossInfo() { if (!S.boss || S.boss.dead && S.boss.deadT > 1) return null; const b = ERAS[S.run.era % NERA].boss; return { name: b.name + ' · ' + b.title, hp: S.boss.hp, max: S.boss.maxHp }; }
export function down() { return S.p && S.p.downT > 0; }
