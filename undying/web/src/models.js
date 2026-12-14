// Procedural low-poly characters: a simple rig animated in code.
import * as THREE from 'three';
import { lerp, clamp, TAU } from './engine.js';

const geoCache = new Map();
function geo(key, make) { if (!geoCache.has(key)) geoCache.set(key, make()); return geoCache.get(key); }
export const G = {
  box: (w, h, d) => geo(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)),
  cyl: (r1, r2, h, s = 6) => geo(`c${r1},${r2},${h},${s}`, () => new THREE.CylinderGeometry(r1, r2, h, s)),
  ico: (r, d = 0) => geo(`i${r},${d}`, () => new THREE.IcosahedronGeometry(r, d)),
  cone: (r, h, s = 5) => geo(`k${r},${h},${s}`, () => new THREE.ConeGeometry(r, h, s)),
  sph: (r, w = 8, h = 6) => geo(`s${r},${w},${h}`, () => new THREE.SphereGeometry(r, w, h)),
  plane: (w, h, sx = 1, sy = 1) => geo(`p${w},${h},${sx},${sy}`, () => new THREE.PlaneGeometry(w, h, sx, sy)),
  torus: (r, t, rs = 5, ts = 10, arc = TAU) => geo(`t${r},${t},${rs},${ts},${arc}`, () => new THREE.TorusGeometry(r, t, rs, ts, arc)),
};
export function lambert(color, o = {}) {
  return new THREE.MeshLambertMaterial(Object.assign({ color, flatShading: true }, o));
}
const shared = new Map();
export function smat(color, o = {}) { const k = color + JSON.stringify(o); if (!shared.has(k)) shared.set(k, lambert(color, o)); return shared.get(k); }
export function mesh(g, m, x = 0, y = 0, z = 0, parent) {
  const me = new THREE.Mesh(g, m); me.position.set(x, y, z); me.castShadow = true; if (parent) parent.add(me); return me;
}

/* ---------- glow sprites ---------- */
let glowTex = null;
export function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  glowTex = new THREE.CanvasTexture(c); glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}
export function glowSprite(color, size = 1, opacity = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.scale.set(size, size, size); s.renderOrder = 4; return s;
}

/* ---------- humanoid rig ---------- */
// Faces +Z. Character's right side is -X.
export function makeHumanoid(spec) {
  const s = Object.assign({ skin: '#7a5238', cloth: '#5a3a28', cloth2: '#2a1a14', scale: 1, bulk: 1, hunch: 0, arms: 1, legs: true, eyes: null }, spec);
  const mats = [];
  const M = (c, o) => { const m = lambert(c, o); mats.push(m); return m; };
  const skin = M(s.skin, s.skinEmissive ? { emissive: s.skinEmissive, emissiveIntensity: s.skinEI || 0.6 } : {});
  const cloth = M(s.cloth), cloth2 = M(s.cloth2);
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const B = s.bulk;
  const hipY = s.legs ? 0.92 : 0.9;
  body.position.y = hipY;
  // hips / lower garment
  const hips = mesh(G.cyl(0.2 * B, 0.27 * B, 0.36, 6), cloth, 0, -0.06, 0, body);
  // torso
  const torso = new THREE.Group(); torso.position.y = 0.1; body.add(torso);
  torso.rotation.x = s.hunch * 0.5;
  mesh(G.cyl(0.25 * B, 0.18 * B, 0.58, 6), skin, 0, 0.3, 0, torso);
  if (s.armor) mesh(G.cyl(0.27 * B, 0.21 * B, 0.36, 6), M(s.armor), 0, 0.36, 0, torso);
  if (s.sash) { const sash = mesh(G.box(0.09, 0.66, 0.5 * B), M(s.sash), 0, 0.3, 0, torso); sash.rotation.z = 0.75; }
  // head
  const head = new THREE.Group(); head.position.set(0, 0.68, 0.02 + s.hunch * 0.12); torso.add(head);
  const skull = mesh(G.ico(0.15 * (s.headScale || 1), 1), skin, 0, 0.1, 0, head);
  skull.scale.set(1, 1.12, 1.02);
  mesh(G.cyl(0.06, 0.07, 0.14, 5), skin, 0, -0.04, 0, head);
  const eyeMat = s.eyes ? new THREE.MeshBasicMaterial({ color: s.eyes }) : smat('#140a08');
  mesh(G.box(0.05, 0.025, 0.02), eyeMat, 0.055, 0.12, 0.135, head).castShadow = false;
  mesh(G.box(0.05, 0.025, 0.02), eyeMat, -0.055, 0.12, 0.135, head).castShadow = false;
  if (s.hair === 'bun' || s.hair === 'jata') {
    const hm = M(s.hairColor || '#15100e');
    mesh(G.ico(0.16, 1), hm, 0, 0.15, -0.03, head).scale.set(1.04, 0.9, 1.05);
    mesh(G.ico(0.1, 0), hm, 0, 0.3, -0.06, head);
    if (s.hair === 'jata') for (let i = 0; i < 5; i++) { const st = mesh(G.cyl(0.025, 0.015, 0.42, 4), hm, -0.12 + i * 0.06, -0.02, -0.12, head); st.rotation.x = 0.25; }
  }
  if (s.hair === 'long') {
    const hm = M(s.hairColor || '#0e0a0c');
    mesh(G.ico(0.165, 1), hm, 0, 0.14, -0.03, head);
    const hb = mesh(G.box(0.3, 0.6, 0.08), hm, 0, -0.18, -0.12, head); hb.rotation.x = 0.12;
  }
  if (s.bandage) { const bd = mesh(G.torus(0.155, 0.025, 4, 10), M('#bdb39a'), 0, 0.17, 0, head); bd.rotation.x = Math.PI / 2 - 0.1; }
  if (s.horns) for (const sx of [1, -1]) { const h = mesh(G.cone(0.05, 0.3, 5), M(s.hornColor || '#e8dcc0'), sx * 0.1, 0.3, 0, head); h.rotation.z = -sx * 0.5; }
  if (s.tusks) for (const sx of [1, -1]) { const t = mesh(G.cone(0.02, 0.1, 4), smat('#f4ecd8'), sx * 0.05, 0.0, 0.13, head); t.rotation.x = Math.PI; }
  if (s.crown) {
    const cm = M(s.crown, { emissive: s.crown, emissiveIntensity: 0.35 });
    mesh(G.cyl(0.15, 0.17, 0.07, 7), cm, 0, 0.25, 0, head);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; const sp = mesh(G.cone(0.035, s.spiky ? 0.3 : 0.14, 4), cm, Math.sin(a) * 0.14, 0.34, Math.cos(a) * 0.14, head); sp.rotation.z = -Math.sin(a) * 0.3; sp.rotation.x = Math.cos(a) * 0.3; }
  }
  // arms: pairs of shoulder pivots
  const arms = [];
  for (let p = 0; p < s.arms; p++) {
    for (const side of [1, -1]) {
      const sh = new THREE.Group(); sh.position.set(side * (0.27 * B + p * 0.04), 0.54 - p * 0.14, -p * 0.05); torso.add(sh);
      const armLen = s.longArms ? 1.3 : 1;
      mesh(G.cyl(0.07 * Math.sqrt(B), 0.06 * Math.sqrt(B), 0.32 * armLen, 5), skin, 0, -0.16 * armLen, 0, sh);
      const el = new THREE.Group(); el.position.y = -0.32 * armLen; sh.add(el);
      mesh(G.cyl(0.06 * Math.sqrt(B), 0.05 * Math.sqrt(B), 0.3 * armLen, 5), skin, 0, -0.15 * armLen, 0, el);
      if (s.bracers) mesh(G.cyl(0.065, 0.065, 0.1, 6), M(s.bracers), 0, -0.22 * armLen, 0, el);
      const hand = new THREE.Group(); hand.position.y = -0.31 * armLen; el.add(hand);
      mesh(G.ico(0.055 * Math.sqrt(B), 0), skin, 0, 0, 0, hand);
      if (s.claws) for (let k = -1; k <= 1; k++) { const c = mesh(G.cone(0.015, 0.14, 3), smat('#e8e0d0'), k * 0.025, -0.08, 0.02, hand); c.rotation.x = Math.PI; }
      arms.push({ sh, el, hand, side, pair: p });
    }
  }
  // legs
  const legs = [];
  if (s.legs) {
    for (const side of [1, -1]) {
      const hp = new THREE.Group(); hp.position.set(side * 0.12 * B, -0.08, 0); body.add(hp);
      mesh(G.cyl(0.1 * Math.sqrt(B), 0.075 * Math.sqrt(B), 0.44, 5), s.pants ? cloth : skin, 0, -0.22, 0, hp);
      const kn = new THREE.Group(); kn.position.y = -0.44; hp.add(kn);
      mesh(G.cyl(0.07 * Math.sqrt(B), 0.055, 0.42, 5), skin, 0, -0.21, 0, kn);
      mesh(G.box(0.1, 0.06, 0.2), s.feet ? M(s.feet) : skin, 0, -0.43, 0.04, kn);
      legs.push({ hp, kn, side });
    }
    // dhoti flaps
    if (s.dhoti !== false) { const fl = mesh(G.box(0.36 * B, 0.36, 0.05), cloth, 0, -0.32, 0.12, body); fl.rotation.x = -0.08; }
  } else {
    // floating spirits: tattered tail instead of legs
    for (let i = 0; i < 4; i++) { const t = mesh(G.cone(0.12 * B, 0.9, 4), cloth, (i - 1.5) * 0.08, -0.55, 0, body); t.rotation.x = Math.PI; t.rotation.z = (i - 1.5) * 0.15; }
  }
  // cloak
  let cloak = null;
  if (s.cloak) {
    cloak = new THREE.Group(); cloak.position.set(0, 0.6, -0.17 * B); torso.add(cloak);
    const cm = M(s.cloak, { side: THREE.DoubleSide });
    const cp = mesh(G.plane(0.62 * B, 1.15, 1, 3), cm, 0, -0.56, 0, cloak);
    cp.geometry = cp.geometry.clone();
    const pos = cp.geometry.attributes.position; // ragged hem
    for (let i = 0; i < pos.count; i++) if (pos.getY(i) < -0.5) pos.setY(i, pos.getY(i) - Math.random() * 0.15);
  }
  // wings (vetala)
  let wings = null;
  if (s.wings) {
    wings = [];
    for (const side of [1, -1]) {
      const w = new THREE.Group(); w.position.set(side * 0.12, 0.5, -0.15); torso.add(w);
      const wm = M(s.wings, { side: THREE.DoubleSide });
      const shape = new THREE.Shape(); shape.moveTo(0, 0); shape.lineTo(side * 0.9, 0.35); shape.lineTo(side * 0.75, -0.1); shape.lineTo(side * 0.6, -0.05); shape.lineTo(side * 0.5, -0.35); shape.lineTo(side * 0.3, -0.15); shape.lineTo(side * 0.15, -0.45); shape.lineTo(0, -0.2);
      mesh(new THREE.ShapeGeometry(shape), wm, 0, 0, 0, w);
      wings.push({ g: w, side });
    }
  }
  // weapons
  let weapon = null, trailTip = null;
  const rightHand = arms.find(a => a.side === -1 && a.pair === 0).hand;
  if (s.weapon === 'sword') {
    weapon = new THREE.Group(); weapon.rotation.x = -Math.PI / 2; rightHand.add(weapon);
    mesh(G.box(0.05, 0.16, 0.05), smat('#3a2216'), 0, 0, 0, weapon);
    mesh(G.box(0.22, 0.04, 0.06), smat('#c8a040', { emissive: '#3a2a00' }), 0, 0.09, 0, weapon);
    const blade = mesh(G.box(0.06, 0.95, 0.018), lambert('#d8dde8', { emissive: '#40506a', emissiveIntensity: 0.5 }), 0, 0.58, 0, weapon);
    mats.push(blade.material);
    const tipG = new THREE.Object3D(); tipG.position.y = 1.0; weapon.add(tipG); trailTip = tipG;
    weapon.blade = blade;
  } else if (s.weapon === 'club' || s.weapon === 'mace') {
    weapon = new THREE.Group(); weapon.rotation.x = -Math.PI / 2; rightHand.add(weapon);
    mesh(G.cyl(0.04, 0.06, 0.9, 5), smat('#4a3020'), 0, 0.4, 0, weapon);
    if (s.weapon === 'mace') mesh(G.ico(0.2, 0), lambert('#5a5048', s.weaponGlow ? { emissive: s.weaponGlow, emissiveIntensity: 0.8 } : {}), 0, 0.9, 0, weapon);
    else mesh(G.cyl(0.13, 0.08, 0.45, 6), smat('#5a3a24'), 0, 0.85, 0, weapon);
    weapon.scale.setScalar(s.weaponScale || 1);
  } else if (s.weapon === 'trident') {
    weapon = new THREE.Group(); weapon.rotation.x = -Math.PI / 2; rightHand.add(weapon);
    mesh(G.cyl(0.03, 0.03, 1.6, 5), smat('#2a2230'), 0, 0.4, 0, weapon);
    const tm = lambert('#c060ff', { emissive: '#7020c0', emissiveIntensity: 1 }); mats.push(tm);
    for (const x of [-0.12, 0, 0.12]) mesh(G.cone(0.04, 0.3, 4), tm, x, 1.3 + (x ? 0 : 0.08), 0, weapon);
    mesh(G.box(0.3, 0.04, 0.04), tm, 0, 1.17, 0, weapon);
  }
  if (s.garland) for (let i = 0; i < 9; i++) { const a = -1.2 + i * 0.3; mesh(G.ico(0.045, 0), smat('#e8e0cc'), Math.sin(a) * 0.24 * B, 0.48 - Math.cos(a) * 0.18, 0.2 * B, torso); }
  root.scale.setScalar(s.scale);
  root.traverse(o => { if (o.isMesh) o.castShadow = true; });
  for (const m of mats) m.userData.e0 = m.emissive.clone();
  return { root, body, torso, head, hips, arms, legs, cloak, wings, weapon, trailTip, mats, spec: s, flash: 0 };
}

const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
const easeOut = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);

/* Animate a humanoid. a = {t, move, atk:{k,n}|null, windup, dash, hurt, dead, float, cast} */
export function animate(h, a) {
  const t = a.t, mv = a.move || 0, s = h.spec;
  const cyc = t * (7 + mv * 4);
  // reset
  h.body.rotation.set(0, 0, 0);
  h.torso.rotation.set(s.hunch * 0.5, 0, 0);
  h.head.rotation.set(0, 0, 0);
  h.body.position.y = (s.legs ? 0.92 : 0.9) + Math.abs(Math.sin(cyc)) * 0.06 * mv + Math.sin(t * 2) * 0.012;
  if (a.float) h.body.position.y += 0.5 + Math.sin(t * 2.2) * 0.12;
  for (const L of h.legs) {
    const ph = L.side > 0 ? 0 : Math.PI;
    L.hp.rotation.set(Math.sin(cyc + ph) * 0.75 * mv, 0, 0);
    L.kn.rotation.set(Math.max(0, -Math.sin(cyc + ph)) * 0.9 * mv + 0.05, 0, 0);
  }
  for (const A of h.arms) {
    const ph = A.side > 0 ? Math.PI : 0;
    A.sh.rotation.set(Math.sin(cyc + ph) * 0.55 * mv + (s.longArms ? 0.25 : 0), 0, A.side * (0.12 + A.pair * 0.35));
    A.el.rotation.set(-0.25 - mv * 0.3, 0, 0);
  }
  if (h.cloak) h.cloak.rotation.x = 0.12 + mv * 0.55 + Math.sin(t * 9) * 0.05 * (0.4 + mv);
  if (h.wings) for (const w of h.wings) { w.g.rotation.y = w.side * (0.35 + Math.sin(t * (a.float ? 7 : 3)) * 0.45); }
  const R = h.arms.find(x => x.side === -1 && x.pair === 0), Lh = h.arms.find(x => x.side === 1 && x.pair === 0);
  // attacks
  if (a.atk) {
    const k = a.atk.k, n = a.atk.n, w = 0.22; // windup fraction
    const e = k < w ? -ease(k / w) * 0.25 : easeOut((k - w) / (1 - w));
    if (n === 0) { h.torso.rotation.y = lerp(1.0, -1.1, Math.max(0, e)) + (e < 0 ? 0.25 * -e * 4 : 0); R.sh.rotation.set(-1.45, 0, -0.3); R.el.rotation.x = -0.15; }
    else if (n === 1) { h.torso.rotation.y = lerp(-1.1, 1.0, Math.max(0, e)); R.sh.rotation.set(-1.5, 0, 0.2); R.el.rotation.x = -0.2; }
    else { R.sh.rotation.set(lerp(-3.1, -0.55, Math.max(0, e)), 0, -0.1); R.el.rotation.x = -0.1; h.torso.rotation.x = lerp(-0.25, 0.45, Math.max(0, e)); h.body.position.y -= Math.max(0, e) * 0.12; }
    if (Lh) Lh.sh.rotation.set(-0.6, 0, 0.6);
  }
  if (a.windup) { // enemy windup / strike
    const k = a.windup;
    for (const A of h.arms) { A.sh.rotation.x = -2.6 * ease(Math.min(1, k * 1.4)) + (a.strike ? 2.4 * a.strike : 0); A.el.rotation.x = -0.4; }
    h.torso.rotation.x = s.hunch * 0.5 - 0.25 * k + (a.strike || 0) * 0.6;
  }
  if (a.cast) for (const A of h.arms) { A.sh.rotation.set(-1.6 - Math.sin(t * 12) * 0.1, 0, A.side * 0.5); A.el.rotation.x = -0.3; }
  if (a.dash) { h.body.rotation.x = 0.55; for (const A of h.arms) A.sh.rotation.x = 0.9; if (h.cloak) h.cloak.rotation.x = 1.2; }
  if (a.hurt) { h.torso.rotation.x -= a.hurt * 0.5; h.head.rotation.x = -a.hurt * 0.4; }
  if (a.dead) { const d = ease(a.dead); h.body.rotation.x = -d * 1.45; h.body.position.y = lerp(h.body.position.y, 0.2, d); }
  // hit flash
  if (h.flash > 0) { for (const m of h.mats) { m.emissive.setRGB(h.flash, h.flash * 0.9, h.flash * 0.8); } }
  else if (h.flashWas) { for (const m of h.mats) m.emissive.copy(m.userData.e0); }
  h.flashWas = h.flash > 0;
}

/* ---------- specific characters ---------- */
export function makeHero() {
  const h = makeHumanoid({ skin: '#7a5238', cloth: '#9a4e1c', cloth2: '#3a1d1d', hair: 'jata', bandage: true, sash: '#5e1f1a', cloak: '#2a1418', weapon: 'sword', bracers: '#7a6030', feet: '#2a1a12', eyes: '#ffd9a0' });
  // the wound: a glowing red-gold gem socket on the forehead
  const wound = mesh(G.ico(0.035, 0), new THREE.MeshBasicMaterial({ color: '#ff5a3a' }), 0, 0.16, 0.15, h.head);
  wound.castShadow = false;
  const glow = glowSprite('#ff3a1a', 0.5, 0.9); glow.position.set(0, 0.16, 0.17); h.head.add(glow);
  const light = new THREE.PointLight('#ff4a2a', 2.2, 5, 2); light.position.set(0, 0.2, 0.3); h.head.add(light);
  h.wound = { mesh: wound, glow, light };
  // a faint aura so the hero reads against dark ground
  return h;
}

export const ENEMY_SPECS = {
  preta: { skin: '#76806c', cloth: '#3a3328', cloth2: '#2a241c', bulk: 0.72, hunch: 0.6, longArms: true, claws: true, eyes: '#d8ff6a', hair: 'long', hairColor: '#2a2a22', scale: 0.95, dhoti: true },
  vetala: { skin: '#d6ccb8', cloth: '#4a3a44', cloth2: '#2a1e28', bulk: 0.8, legs: false, wings: '#3a2436', eyes: '#ff3030', hair: 'long', hairColor: '#e8e4dc', claws: true, scale: 1.0 },
  rakshasa: { skin: '#7a2f2f', cloth: '#3a2a50', cloth2: '#2a1a30', bulk: 1.55, horns: true, tusks: true, eyes: '#ffd23a', weapon: 'club', scale: 1.45, hair: 'bun', bracers: '#a08030', garland: true },
  dakini: { skin: '#3d2c42', cloth: '#5a1530', cloth2: '#2a0a18', bulk: 0.85, claws: true, eyes: '#ff2a6a', hair: 'long', scale: 1.05, longArms: true },
};
export function makeEnemy(type, eraTint) {
  const sp = Object.assign({}, ENEMY_SPECS[type]);
  if (eraTint && type !== 'vetala') sp.skin = '#' + new THREE.Color(sp.skin).lerp(new THREE.Color(eraTint), 0.25).getHexString();
  return makeHumanoid(sp);
}

export function makeBoss(type) {
  let h;
  if (type === 'pyre') {
    h = makeHumanoid({ skin: '#3a2e2a', skinEmissive: '#ff4a08', skinEI: 0.22, cloth: '#3a1a10', cloth2: '#1a0a08', bulk: 1.9, horns: true, hornColor: '#2a1a14', tusks: true, eyes: '#ffb000', weapon: 'mace', weaponGlow: '#ff4000', weaponScale: 1.5, scale: 2.5, garland: true, crown: '#ff7a20', spiky: true, bracers: '#ff7a20' });
  } else if (type === 'vetala') {
    h = makeHumanoid({ skin: '#e0d8c4', cloth: '#3a2a3a', cloth2: '#1a101a', bulk: 1.1, legs: false, wings: '#2a1630', eyes: '#ff2020', hair: 'long', hairColor: '#f0ece4', claws: true, crown: '#c0c8d0', scale: 2.3, longArms: true });
  } else if (type === 'brahma') {
    h = makeHumanoid({ skin: '#5a6a7a', cloth: '#b89050', cloth2: '#6a5030', bulk: 1.0, legs: false, arms: 2, eyes: '#40d8ff', hair: 'bun', hairColor: '#e8e8e0', crown: '#40d8ff', scale: 2.1, sash: '#e8e0d0' });
  } else if (type === 'makara') {
    h = makeMakaraBody();
  } else if (type === 'storm') {
    h = makeStormBody();
  } else {
    h = makeHumanoid({ skin: '#2a2436', skinEmissive: '#6a10c0', skinEI: 0.3, cloth: '#14101c', cloth2: '#0a0810', bulk: 1.5, horns: true, hornColor: '#0a0a10', eyes: '#ff3a3a', crown: '#9040ff', spiky: true, arms: 2, weapon: 'trident', cloak: '#1a0a20', scale: 2.7, armor: '#2a2236', bracers: '#9040ff' });
  }
  return h;
}

/* Makara: a sea-beast of the drowned city, crocodile body, elephant trunk, fish tail. Shares the humanoid interface. */
function makeMakaraBody() {
  const mats = [];
  const sk = lambert('#2a5a5a', { emissive: '#06201e', emissiveIntensity: 0.6 }); mats.push(sk);
  const belly = lambert('#8aa890'); mats.push(belly);
  const fin = lambert('#3a8a8a', { side: THREE.DoubleSide }); mats.push(fin);
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body); body.position.y = 1.2;
  const segs = [];
  for (let i = 0; i < 9; i++) {
    const r = i < 3 ? 1.0 - i * 0.05 : 0.9 - (i - 3) * 0.12;
    const s = mesh(G.ico(r, 1), sk, 0, 0, -i * 0.95, body); s.scale.set(1.1, 0.75, 1.0);
    mesh(G.ico(r * 0.8, 1), belly, 0, -r * 0.35, 0, s).scale.set(1, 0.6, 1);
    for (let k = 0; k < 2; k++) mesh(G.cone(0.14, 0.5, 4), fin, 0, r * 0.72, (k - 0.5) * 0.45, s);
    segs.push(s);
  }
  const tail = mesh(G.cone(0.9, 1.6, 4), fin, 0, 0, -9.2, body); tail.rotation.x = -Math.PI / 2; tail.scale.set(1.8, 1, 0.25);
  const head = new THREE.Group(); head.position.set(0, 0.2, 1.1); body.add(head);
  mesh(G.ico(0.95, 1), sk, 0, 0, 0, head).scale.set(1.1, 0.8, 1.3);
  const jaw = mesh(G.box(1.1, 0.25, 1.6), belly, 0, -0.45, 0.8, head);
  const trunk = new THREE.Group(); trunk.position.set(0, 0.2, 1.2); head.add(trunk);
  for (let k = 0; k < 6; k++) mesh(G.cyl(0.26 - k * 0.03, 0.28 - k * 0.03, 0.42, 7), sk, 0, -k * 0.36, k * 0.12, trunk).rotation.x = 0.35;
  for (const sx of [1, -1]) { const tk = mesh(G.cone(0.08, 0.7, 5), smat('#e8e0c8'), sx * 0.4, -0.3, 1.1, head); tk.rotation.x = 1.9; }
  const eyeM = new THREE.MeshBasicMaterial({ color: '#7affe8' });
  for (const sx of [1, -1]) { mesh(G.ico(0.11, 0), eyeM, sx * 0.55, 0.35, 0.65, head); const g = glowSprite('#5affe0', 0.7, 0.8); g.position.set(sx * 0.55, 0.35, 0.72); head.add(g); }
  const legs = [];
  const torso = new THREE.Group(); body.add(torso);
  for (const m of mats) m.userData.e0 = m.emissive.clone();
  return { root, body, torso, head, hips: null, arms: [], legs, cloak: null, wings: null, weapon: null, mats, spec: { legs: false, hunch: 0, scale: 1.6 }, flash: 0, segs, jaw, trunk, isMakara: true };
}

/* Megha-Asura: a living storm cloud with lightning arms. Shares the humanoid interface. */
function makeStormBody() {
  const mats = [];
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body); body.position.y = 3;
  const cm = lambert('#3a4258', { emissive: '#101830' }); mats.push(cm);
  const cm2 = lambert('#525c78', { emissive: '#101830' }); mats.push(cm2);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU, r = 0.6 + (i % 3) * 0.35;
    mesh(G.ico(0.7 + (i % 4) * 0.18, 1), i % 2 ? cm : cm2, Math.cos(a) * r * 1.3, Math.sin(i * 1.7) * 0.5, Math.sin(a) * r, body);
  }
  const torso = new THREE.Group(); body.add(torso);
  const head = new THREE.Group(); head.position.set(0, 0.6, 1.0); body.add(head);
  const eyeM = new THREE.MeshBasicMaterial({ color: '#bfe8ff' });
  for (const x of [-0.45, 0.45]) { mesh(G.ico(0.16, 0), eyeM, x, 0, 0.25, head); const g = glowSprite('#7ac8ff', 1.2, 0.9); g.position.set(x, 0, 0.3); head.add(g); }
  const core = glowSprite('#7affd8', 2.2, 0.8); core.position.set(0, -0.3, 0.9); body.add(core);
  const arms = [];
  for (const side of [1, -1]) {
    const sh = new THREE.Group(); sh.position.set(side * 1.6, 0, 0.3); body.add(sh);
    for (let k = 0; k < 4; k++) mesh(G.ico(0.45 - k * 0.08, 0), cm2, 0, -0.45 * k, 0.2 * k, sh);
    const el = new THREE.Group(); el.position.y = -1.5; sh.add(el);
    const hand = new THREE.Group(); el.add(hand);
    arms.push({ sh, el, hand, side, pair: 0 });
  }
  const light = new THREE.PointLight('#7ac8ff', 6, 14, 2); light.position.set(0, 0, 1.5); body.add(light);
  return { root, body, torso, head, hips: null, arms, legs: [], cloak: null, wings: null, weapon: null, mats, spec: { legs: false, hunch: 0, storm: true }, flash: 0, light, isStorm: true };
}
export function animateMakara(h, t, a) {
  h.body.position.y = 0.95 + Math.sin(t * 1.3) * 0.12 - (a.dead || 0) * 1.4;
  h.body.rotation.z = (a.dead || 0) * 1.1;
  h.segs.forEach((s, i) => { s.position.x = Math.sin(t * 2.2 - i * 0.6) * 0.3 * (i / 8 + 0.2); s.rotation.y = Math.cos(t * 2.2 - i * 0.6) * 0.18; });
  h.jaw.rotation.x = (a.cast || a.windup) ? 0.4 : 0.05 + Math.sin(t * 2) * 0.04;
  h.trunk.rotation.x = Math.sin(t * 1.7) * 0.25 + (a.windup ? -0.7 : 0);
  if (h.flash > 0) { for (const m of h.mats) m.emissive.setRGB(h.flash, h.flash * 0.9, h.flash * 0.8); h.flashWas = true; }
  else if (h.flashWas) { for (const m of h.mats) m.emissive.copy(m.userData.e0 || new THREE.Color(0)); h.flashWas = false; }
}
export function animateStorm(h, t, a) {
  h.body.position.y = 3.2 + Math.sin(t * 1.4) * 0.3;
  h.body.rotation.y = Math.sin(t * 0.5) * 0.2;
  h.body.children.forEach((c, i) => { if (c.isMesh) c.position.y += Math.sin(t * 2 + i) * 0.003; });
  for (const A of h.arms) { A.sh.rotation.z = A.side * (0.4 + Math.sin(t * 2 + A.side) * 0.2) + (a.cast ? -A.side * 1.2 : 0); A.sh.rotation.x = a.windup ? -1.5 * a.windup : 0; }
  if (h.flash > 0) for (const m of h.mats) m.emissive.setRGB(h.flash, h.flash, h.flash);
  else for (const m of h.mats) m.emissive.set('#101830');
  h.light.intensity = 5 + Math.random() * 2;
}

/* A slash arc shown briefly on each sword swing. */
export function makeSlash(color = '#ffe0a0') {
  const g = new THREE.RingGeometry(1.0, 2.35, 24, 1, -0.9, 1.8);
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false });
  const me = new THREE.Mesh(g, m); me.rotation.x = -Math.PI / 2; me.renderOrder = 6;
  return me;
}

/* Ground decal ring used for telegraphs, pickups and shockwaves. */
export function makeRing(color, r1 = 0.8, r2 = 1, opacity = 0.6) {
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const me = new THREE.Mesh(new THREE.RingGeometry(r1, r2, 40), m); me.rotation.x = -Math.PI / 2; me.position.y = 0.05; me.renderOrder = 3;
  return me;
}
export function makeDisc(color, opacity = 0.35) {
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
  const me = new THREE.Mesh(new THREE.CircleGeometry(1, 32), m); me.rotation.x = -Math.PI / 2; me.position.y = 0.04; me.renderOrder = 2;
  return me;
}
