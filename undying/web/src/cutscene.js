// Cutscenes: a staged set with skinned actors, named camera shots that track the actors,
// and subtitled lines the player taps through. Scenes are plain data (see story.js).
import * as THREE from 'three';
import { scene, camera, rand, musicSet } from './engine.js';
import { buildEra, updateWorld, LOOK, PROPS } from './world.js';
import { makeActor, makeHeroActor, tickActor } from './actors.js';
import { modelInfo } from './assets.js';
import { glowSprite, mesh, G, smat, lambert } from './models.js';
import { parts } from './combat.js';
import * as UI from './ui.js';

const D = Math.PI / 180;
const $ = UI.$;
let cs = null;
export const cutsceneOn = () => !!cs;

// Stand-ins for characters whose models are not in the pack yet.
const FALLBACK = { ash_young: 'ash', ash_boy: 'ash' };
function modelFor(m) {
  let k = m, n = 0;
  while (!modelInfo(k) && n++ < 4) k = FALLBACK[k] || 'ash';
  return k;
}

/* ---------- actors ---------- */
function addActor(id, spec) {
  const m = modelFor(spec.m);
  const a = m === 'ash' ? makeHeroActor() : makeActor(m, { scale: spec.scale });
  if ((m === 'ash_young' || m === 'ash_boy') && a.pts.brow) {   // the living jewel
    const g = glowSprite('#bff4ff', m === 'ash_boy' ? 0.07 : 0.09, 0.55); g.position.z = 0.02; a.pts.brow.add(g); a.jewel = g;
  }
  const st = { id, a, x: spec.at?.[0] || 0, z: spec.at?.[1] || 0, y: spec.y || 0, face: typeof spec.face === 'number' ? spec.face * D : 0, faceTo: typeof spec.face === 'string' ? spec.face : null,
    walk: null, bob: spec.bob || 0, ph: rand(0, 6) };
  scene.add(a.root); cs.objs.push(a.root);
  if (spec.hide) a.root.visible = false;
  if (spec.props === false) for (const k in a.props) a.props[k].visible = false;   // e.g. a bow laid aside
  a.an.play(spec.clip || 'idle', { fade: 0 });
  cs.actors[id] = st;
  return st;
}
function snapFacing() {
  for (const id in cs.actors) { const st = cs.actors[id], o = cs.actors[st.faceTo]; if (o) st.face = Math.atan2(o.x - st.x, o.z - st.z); }
}
function act(id, o) {
  const st = cs.actors[id];
  if (!st) return;
  if (typeof o === 'string') o = { clip: o };
  const a = st.a;
  if (o.hide) a.root.visible = false;
  if (o.show) a.root.visible = true;
  if (o.props !== undefined) for (const k in a.props) a.props[k].visible = !!o.props;
  if (o.at) { st.x = o.at[0]; st.z = o.at[1]; }
  if (o.y !== undefined) st.y = o.y;
  if (o.face !== undefined) { if (typeof o.face === 'string') st.faceTo = o.face; else { st.face = o.face * D; st.faceTo = null; } }
  if (o.to) { st.walk = { x: o.to[0], z: o.to[1], speed: o.speed || 1.25, then: o.then || 'idle' }; st.faceTo = null; a.an.play(o.walk || 'walk', { fade: 0.25, speed: o.animSpeed || 1 }); }
  else if (o.clip) a.an.play(o.clip, { fade: o.fade ?? 0.35, speed: o.speed ?? 1, restart: !!o.restart });
}
function headPos(st, out) {
  const b = st.a.bones.head;
  if (b) { b.getWorldPosition(out); out.y += 0.06 * (st.a.m?.scale || 1); } else out.set(st.x, st.y + st.a.height * 0.93, st.z);
  return out;
}

/* ---------- camera shots ---------- */
const V = () => new THREE.Vector3();
const tA = V(), tB = V(), tC = V(), up = new THREE.Vector3(0, 1, 0);
function fwd(st, out) { return out.set(Math.sin(st.face), 0, Math.cos(st.face)); }
const qW = new THREE.Quaternion();
// where the face actually points (kneeling, lying, turned heads), from the head bone
function headFwd(st, out) {
  const b = st.a.bones.head;
  if (!b) return fwd(st, out);
  b.getWorldQuaternion(qW); return out.set(0, 0, 1).applyQuaternion(qW).normalize();
}
// Returns [camPos, lookAt] for shot s at drift k (0..1 over the beat).
function shotAt(s, k, P, L) {
  if (s.pos) { P.fromArray(s.pos); L.fromArray(s.look || [0, 1.2, 0]); if (s.to) P.lerp(tA.fromArray(s.to), k); if (s.lookTo) L.lerp(tA.fromArray(s.lookTo), k); return; }
  const A = cs.actors[s.a], B = cs.actors[s.b];
  if (!A) { P.set(0, 3, 10); L.set(0, 1.2, 0); return; }
  const side = s.side || 1, dist = (s.dist || 1) * Math.max(1, A.a.m?.scale || 1), f = fwd(A, V()), r = V().crossVectors(up, f).multiplyScalar(-side);   // giants need the camera further off
  const H = headPos(A, V()), base = V().set(A.x, A.y, A.z), hgt = A.a.height;
  const push = 1 - 0.1 * k;
  const hf = headFwd(A, V()), lying = Math.abs(hf.y) > 0.75;
  if (!lying) { hf.y = Math.max(-0.25, Math.min(0.25, hf.y)); hf.normalize(); }
  const hr = lying ? r : V().crossVectors(up, V().set(hf.x, 0, hf.z).normalize()).multiplyScalar(-side);
  switch (s.type) {
    case 'close': P.copy(H).addScaledVector(hf, 0.95 * dist * push).addScaledVector(hr, 0.3 * dist).addScaledVector(up, lying ? 0 : 0.02); L.copy(H).addScaledVector(up, lying ? 0 : -0.03); break;
    case 'med': if (lying) { P.copy(H).addScaledVector(up, 1.9 * dist * push).addScaledVector(f, 0.6).addScaledVector(r, 0.5); L.copy(H); }
      else { P.copy(H).addScaledVector(hf, 2.0 * dist * push).addScaledVector(hr, 0.55 * dist).addScaledVector(up, -0.1); L.copy(H).addScaledVector(up, -0.22); } break;
    case 'full': P.copy(base).addScaledVector(f, 4.3 * dist * push).addScaledVector(r, 1.1 * dist).addScaledVector(up, 1.4); L.copy(base).addScaledVector(up, hgt * 0.55); break;
    case 'low': P.copy(base).addScaledVector(f, 2.5 * dist * push).addScaledVector(r, 0.7 * dist).addScaledVector(up, 0.35); L.copy(H).addScaledVector(up, 0.05); break;
    case 'high': P.copy(H).addScaledVector(f, 2.0 * dist * push).addScaledVector(r, 0.4 * dist).addScaledVector(up, 1.9); L.copy(H).addScaledVector(up, -0.35); break;
    case 'back': P.copy(H).addScaledVector(f, -1.7 * dist).addScaledVector(r, 0.45 * dist).addScaledVector(up, 0.35); L.copy(H).addScaledVector(f, 6).addScaledVector(up, -0.3); break;
    case 'orbit': { const a0 = A.face + (s.from || 0.6) * side + cs.beatT * 0.08 * side, d0 = (s.r || 3.2) * dist; P.set(H.x + Math.sin(a0) * d0, H.y + (s.h ?? 0.4), H.z + Math.cos(a0) * d0); L.copy(H).addScaledVector(up, -0.25); break; }
    case 'two': case 'ots': {
      if (!B) { P.copy(H).addScaledVector(f, 2.5); L.copy(H); break; }
      const HB = headPos(B, V()), ab = V().subVectors(HB, H); ab.y = 0; const dAB = Math.max(0.5, ab.length()); ab.normalize();
      const n = V().crossVectors(up, ab).multiplyScalar(side);
      if (s.type === 'two') { const mid = V().addVectors(H, HB).multiplyScalar(0.5); P.copy(mid).addScaledVector(n, Math.max(2.3, dAB * 1.25) * dist * push).addScaledVector(up, 0.15 + (s.h || 0)); L.copy(mid).addScaledVector(up, -0.12); }
      else { P.copy(H).addScaledVector(ab, -0.85 * dist).addScaledVector(n, 0.42 * dist).addScaledVector(up, 0.12 + (s.h || 0)); L.copy(HB).addScaledVector(up, -0.05); }
      break;
    }
    default: P.copy(base).addScaledVector(f, 6).addScaledVector(up, 2.5); L.copy(base).addScaledVector(up, 1.2);
  }
}
function parseShot(c) {
  if (!c) return null;
  if (typeof c === 'string') { const [type, a, b] = c.split(':'); return { type, a, b }; }
  return c;
}

/* ---------- sets ---------- */
function buildSet(set) {
  const w = buildEra(set.era ?? 0, set.chamber ?? 9);
  const t = set.tint;
  if (t) {
    if (t.hemi) { w.hemi.color.set(t.hemi[0]); w.hemi.groundColor.set(t.hemi[1]); w.hemi.intensity = t.hemi[2]; }
    if (t.sun) { w.sun.color.set(t.sun[0]); w.sun.intensity = t.sun[1]; }
    if (t.fog && scene.fog) { scene.fog.color.set(t.fog[0]); scene.fog.density = t.fog[1]; }
    if (t.sky) w.group.children.forEach(o => { if (o.material?.uniforms?.top) { const u = o.material.uniforms; u.top.value.set(t.sky[0]); u.mid.value.set(t.sky[1]); u.bot.value.set(t.sky[2]); } });
  }
  const grp = w.group;
  for (const p of set.props || []) {
    const [kind, ...a] = p;
    if (PROPS[kind]) PROPS[kind](grp, ...a, w.fx);
    else if (kind === 'glow') { const g = glowSprite(a[3] || '#ffb060', a[4] || 2, a[5] ?? 0.8); g.position.set(a[0], a[1], a[2]); grp.add(g); }
    else if (kind === 'light') { const l = new THREE.PointLight(a[3] || '#ffb060', a[4] || 8, a[5] || 10, 2); l.position.set(a[0], a[1], a[2]); grp.add(l); }
    else if (kind === 'water') { const m = mesh(new THREE.CircleGeometry(a[2] || 6, 40), lambert(a[3] || '#10202a', { emissive: a[3] || '#10202a', emissiveIntensity: 0.25, transparent: true, opacity: 0.88 }), a[0], 0.04, a[1], grp); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; m.castShadow = false; }
    else if (kind === 'birds') crows(grp, a[0], a[1], a[2], w.fx);
    else if (kind === 'owl') owl(grp, a[0], a[1], a[2], w.fx);
    else if (kind === 'fire') { const f = PROPS.pyre(grp, a[0], a[1], a[2] || 0.8, w.fx); w.fires.push(f); }
  }
  return w;
}
// roosting crows: dark silhouettes in the branches
function crows(grp, x, y, z, fx) {
  const m = smat('#0c0a0c');
  for (let i = 0; i < 16; i++) {
    const b = new THREE.Group(); b.position.set(x + rand(-2.4, 2.4), y + rand(-0.6, 0.8), z + rand(-1.6, 1.6)); b.rotation.y = rand(0, 6); grp.add(b);
    mesh(G.ico(0.09, 0), m, 0, 0, 0, b).scale.set(0.8, 0.85, 1.4);
    mesh(G.ico(0.05, 0), m, 0, 0.07, 0.1, b);
    mesh(G.cone(0.03, 0.12, 3), m, 0, -0.02, -0.16, b).rotation.x = -1.4;
  }
}

// the owl: a pale shape that glides in a loop through the roost
function owl(grp, x, y, z, fx) {
  const m = lambert('#c8b89a', { emissive: '#3a3020', emissiveIntensity: 0.6 }), b = new THREE.Group(); grp.add(b);
  mesh(G.ico(0.16, 1), m, 0, 0, 0, b).scale.set(1, 0.9, 1.3);
  mesh(G.ico(0.11, 1), m, 0, 0.1, 0.15, b);
  const eyes = new THREE.MeshBasicMaterial({ color: '#ffb020' });
  for (const sx of [-1, 1]) mesh(G.ico(0.025, 0), eyes, sx * 0.045, 0.12, 0.25, b);
  const wings = [-1, 1].map(sx => { const wg = new THREE.Group(); wg.position.set(sx * 0.12, 0.03, 0); b.add(wg); mesh(G.box(0.5, 0.02, 0.22), m, sx * 0.25, 0, 0, wg); return wg; });
  fx.push((dt, t) => {
    const a = t * 0.55; b.position.set(x + Math.sin(a) * 3.2, y + Math.sin(a * 2) * 0.5, z + Math.cos(a) * 1.8);
    b.rotation.y = a + Math.PI / 2; b.rotation.z = -0.3;
    const f = Math.sin(t * 9) * 0.5; wings[0].rotation.z = f; wings[1].rotation.z = -f;
  });
}

/* ---------- playback ---------- */
export function playCutscene(def, onDone) {
  endCutscene(false);
  cs = { def, onDone, i: -1, t: 0, beatT: 0, objs: [], actors: {}, world: null, shot: null, cut: true, shake: 0, typed: 0, full: '', wait: 0 };
  cs.world = buildSet(def.set || {});
  for (const id in def.cast || {}) addActor(id, def.cast[id]);
  snapFacing();
  musicSet(def.music || 'calm', LOOK[(def.set?.era ?? 0) % LOOK.length].root);
  UI.showOnly('story'); $('story').classList.add('cine');
  $('storytitle').textContent = def.title || '';
  UI.fade(true, 0); UI.fade(false, 900);
  nextBeat();
}
function nextBeat() {
  cs.i++;
  const b = cs.def.beats[cs.i];
  if (!b) { endCutscene(true); return; }
  cs.beatT = 0;
  for (const id in b.do || {}) act(id, b.do[id]);
  for (const f of [].concat(b.fx || [])) applyFx(f);
  const sh = parseShot(b.cam);
  if (sh) { cs.shot = sh; cs.cut = !b.blend; }
  $('speaker').textContent = b.who || ''; $('speaker').style.display = b.who ? '' : 'none';
  cs.full = b.text || ''; cs.typed = 0; $('storytext').textContent = '';
  $('storytext').classList.toggle('narr', !b.who);
  cs.wait = b.text ? 0 : (b.wait ?? 2.4);
}
function applyFx(f) {
  if (typeof f === 'string') f = { kind: f };
  const k = f.kind;
  if (k === 'flash') UI.flashScreen(f.color || 'rgba(255,255,255,0.9)', f.ms || 700);
  else if (k === 'fadein') { UI.fade(true, 0); UI.fade(false, f.ms || 1200); }
  else if (k === 'shake') cs.shake = f.amt || 0.5;
  else if (k === 'burst') {
    const st = cs.actors[f.at];
    const p = st ? headPos(st, V()) : new THREE.Vector3(...(f.pos || [0, 1, 0]));
    parts.burst(p.x, p.y, p.z, f.n || 30, { color: f.color || [1, 0.5, 0.2], speed: f.speed || 4, life: f.life || 0.9, size: f.size || 0.4, grav: f.grav ?? 0 });
  } else if (k === 'glow') {
    const st = cs.actors[f.at]; if (!st) return;
    const g = glowSprite(f.color || '#ff6a2a', f.size || 0.6, f.op ?? 0.9); g.position.set(0, 0, 0.05); (st.a.pts[f.pt || 'brow'] || st.a.root).add(g);
  } else if (k === 'jewelOff') { const st = cs.actors[f.at]; if (st?.a.jewel) st.a.jewel.visible = false; }
}
export function cutsceneTap() {
  if (!cs) return;
  if (cs.typed < cs.full.length) { cs.typed = cs.full.length; $('storytext').textContent = cs.full; return; }
  if (cs.full) nextBeat();
}
export function skipCutscene() { if (cs) endCutscene(true); }
export function endCutscene(callDone) {
  if (!cs) return;
  const c = cs; cs = null;
  for (const o of c.objs) scene.remove(o);
  $('story').classList.remove('cine');
  if (callDone && c.onDone) c.onDone();
}

const P = V(), L = V(), cp = V(), cl = V();
export function updateCutscene(dt) {
  if (!cs) return;
  const c = cs;
  c.t += dt; c.beatT += dt;
  if (c.typed < c.full.length) { c.typed = Math.min(c.full.length, c.typed + dt * 48); $('storytext').textContent = c.full.slice(0, Math.floor(c.typed)); }
  else if (!c.full) { c.wait -= dt; if (c.wait <= 0) { nextBeat(); if (!cs) return; } }
  // actors
  for (const id in c.actors) {
    const st = c.actors[id], a = st.a;
    if (st.walk) {
      const dx = st.walk.x - st.x, dz = st.walk.z - st.z, d = Math.hypot(dx, dz);
      if (d < 0.05) { a.an.play(st.walk.then, { fade: 0.35 }); st.walk = null; }
      else { const s = Math.min(d, st.walk.speed * dt); st.x += dx / d * s; st.z += dz / d * s; turnTo(st, Math.atan2(dx, dz), dt, 6); }
    } else if (st.faceTo && c.actors[st.faceTo]) { const o = c.actors[st.faceTo]; turnTo(st, Math.atan2(o.x - st.x, o.z - st.z), dt, 3); }
    a.root.position.set(st.x, st.y + (st.bob ? Math.sin(c.t * 1.6 + st.ph) * st.bob : 0), st.z);
    a.root.rotation.y = st.face;
    tickActor(a, dt);
    if (a.wound) { a.wound.light.intensity = 0.45 + Math.sin(c.t * 3) * 0.15; a.wound.glow.scale.setScalar(0.16 + Math.sin(c.t * 3) * 0.02); }
  }
  // camera: a cut snaps, otherwise ease towards the tracked shot
  if (c.shot) {
    const dur = c.shot.dur || 7, k = Math.min(1, c.beatT / dur), e = k * k * (3 - 2 * k);
    shotAt(c.shot, e, P, L);
    if (c.cut) { cp.copy(P); cl.copy(L); c.cut = false; }
    else { const kk = 1 - Math.exp(-dt * 4); cp.lerp(P, kk); cl.lerp(L, kk); }
    camera.position.copy(cp);
    if (c.shake > 0) { camera.position.x += rand(-1, 1) * c.shake * 0.15; camera.position.y += rand(-1, 1) * c.shake * 0.1; c.shake = Math.max(0, c.shake - dt * 1.5); }
    camera.lookAt(cl);
  }
  updateWorld(c.world, dt, c.t, cl, parts);
  parts.update(dt);
}
function turnTo(st, ang, dt, k) { let da = ang - st.face; da = Math.atan2(Math.sin(da), Math.cos(da)); st.face += da * Math.min(1, dt * k); }
