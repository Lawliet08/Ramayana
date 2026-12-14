// Era arenas: sky, ground, props, lights and weather, all built in code.
import * as THREE from 'three';
import { scene, rand, TAU, quality } from './engine.js';
import { G, lambert, smat, mesh, glowSprite } from './models.js';

export const ARENA_R = 14;

function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export const LOOK = [
  { sky: ['#120404', '#7a1e0c', '#e0602a'], fog: '#3a1006', fogD: 0.022, hemi: ['#ffb88a', '#4a2010', 1.9], sun: ['#ffc090', 2.2, [-12, 20, -8]], ground: ['#6a4430', '#5a3826', '#7a5034'], floor: '#6a4632', root: 49 },
  { sky: ['#1a2440', '#c0604a', '#ffb070'], fog: '#5a4450', fogD: 0.016, hemi: ['#ffd8b8', '#3a5060', 1.7], sun: ['#ffb070', 2.4, [26, 12, -30]], ground: ['#8a7a66', '#7a6a58', '#9a8a72'], floor: '#8c7c68', root: 52 },
  { sky: ['#04040a', '#181030', '#4a2630'], fog: '#160e1a', fogD: 0.028, hemi: ['#a098d8', '#2a1a1a', 1.5], sun: ['#b8c0ff', 1.5, [10, 20, 8]], ground: ['#3a3229', '#2f2820', '#463b30'], floor: '#40362c', root: 50 },
  { sky: ['#0e1630', '#4a4a78', '#e89a6a'], fog: '#4a4a66', fogD: 0.02, hemi: ['#c8d4ff', '#4a4038', 1.35], sun: ['#ffd8b0', 2.0, [14, 18, -14]], ground: ['#6a6058', '#57504a', '#7a7064'], floor: '#6e6458', root: 55 },
  { sky: ['#03050c', '#12182c', '#3a3050'], fog: '#141a2a', fogD: 0.024, hemi: ['#9ab0ff', '#2a2a34', 1.7], sun: ['#c0ccff', 1.6, [8, 20, 10]], ground: ['#3a3c42', '#2e3036', '#46484e'], floor: '#5a5c62', root: 46 },
  { sky: ['#050208', '#2a0830', '#7a1040'], fog: '#1a0620', fogD: 0.022, hemi: ['#d0a0ff', '#2a1430', 1.7], sun: ['#ff8090', 1.8, [-10, 18, 12]], ground: ['#2e2636', '#262030', '#3a3044'], floor: '#342c3e', root: 41 },
];

let current = null;
export function clearWorld() {
  if (!current) return;
  scene.remove(current.group);
  current.group.traverse(o => { if (o.geometry && o.userData.own) o.geometry.dispose(); });
  scene.fog = null;
  current = null;
}

function skyDome(cols) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(cols[0]) }, mid: { value: new THREE.Color(cols[1]) }, bot: { value: new THREE.Color(cols[2]) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top, mid, bot; varying vec3 vP; void main(){ float h = vP.y; vec3 c = h > 0.08 ? mix(mid, top, smoothstep(0.08, 0.6, h)) : mix(bot, mid, smoothstep(-0.05, 0.08, h)); gl_FragColor = vec4(c, 1.0); }',
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(200, 24, 12), m); s.userData.own = true; s.renderOrder = -10;
  return s;
}
function stars(n, color = '#ffffff', size = 1.2) {
  const p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const a = Math.random() * TAU, e = 0.08 + Math.random() * 1.3; p[i * 3] = Math.cos(a) * Math.cos(e) * 190; p[i * 3 + 1] = Math.sin(e) * 190; p[i * 3 + 2] = Math.sin(a) * Math.cos(e) * 190; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ color, size, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85 }));
  pts.userData.own = true; return pts;
}
function ground(cols, R, floor) {
  const g = new THREE.CircleGeometry(80, 64, 0, TAU);
  // rough terrain beyond the arena
  const pos = g.attributes.position, col = [];
  const c0 = new THREE.Color(cols[0]), c1 = new THREE.Color(cols[1]), c2 = new THREE.Color(cols[2]), tmp = new THREE.Color();
  g.rotateX(-Math.PI / 2);
  const g2 = new THREE.PlaneGeometry(160, 160, 60, 60); g2.rotateX(-Math.PI / 2);
  const p2 = g2.attributes.position;
  for (let i = 0; i < p2.count; i++) {
    const x = p2.getX(i), z = p2.getZ(i), d = Math.hypot(x, z);
    const hill = d > R + 6 ? Math.pow((d - R - 6) / 20, 1.6) * 6 * (0.6 + 0.4 * Math.sin(x * 0.15) * Math.cos(z * 0.13)) : 0;
    p2.setY(i, hill + (d > R + 1 ? Math.random() * 0.25 : 0));
    tmp.copy(Math.random() < 0.5 ? c0 : c1).lerp(c2, Math.random() * 0.4);
    col.push(tmp.r, tmp.g, tmp.b);
  }
  g2.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g2.computeVertexNormals();
  const m = new THREE.Mesh(g2, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  m.receiveShadow = true; m.userData.own = true;
  g.dispose();
  const grp = new THREE.Group(); grp.add(m);
  if (floor) {
    const f = new THREE.Mesh(new THREE.CircleGeometry(R + 0.6, 48), new THREE.MeshLambertMaterial({ color: floor }));
    f.rotation.x = -Math.PI / 2; f.position.y = 0.02; f.receiveShadow = true; f.userData.own = true; grp.add(f);
  }
  return grp;
}
function textTexture(text, color, bg = 'rgba(0,0,0,0)', font = 'bold 72px sans-serif', w = 512, h = 128) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = color; g.shadowBlur = 24; g.fillStyle = color; g.fillText(text, w / 2, h / 2 + 4); g.fillText(text, w / 2, h / 2 + 4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* ---- prop builders ---- */
function pyre(grp, x, z, s, fx) {
  const g = new THREE.Group(); g.position.set(x, 0, z); grp.add(g);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const l = mesh(G.cyl(0.12, 0.12, 2.2, 5), smat('#3a2414'), 0, 0.15 + i * 0.24, (j - 1) * 0.32, g); l.rotation.z = Math.PI / 2; l.rotation.y = i % 2 ? Math.PI / 2 : 0; }
  mesh(G.cone(0.9, 0.5, 6), smat('#1a1210'), 0, 1.15, 0, g);
  const light = new THREE.PointLight('#ff6a20', 18 * s, 14, 1.6); light.position.set(0, 2.2, 0); g.add(light);
  const gl = glowSprite('#ff5a10', 4 * s, 0.7); gl.position.y = 1.8; g.add(gl);
  g.scale.setScalar(s);
  fx.push((dt, t) => { light.intensity = (14 + Math.sin(t * 17 + x) * 3 + Math.random() * 3) * s; gl.material.opacity = 0.55 + Math.random() * 0.15; });
  return { x, z, y: 1.4 * s, fire: s };
}
function chariot(grp, x, z, rot, broken) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; grp.add(g);
  const wood = smat('#5a3a22'), gold = smat('#8a6a30');
  mesh(G.box(1.6, 0.18, 1.2), wood, 0, 0.75, 0, g).rotation.z = broken ? 0.3 : 0;
  mesh(G.box(1.6, 0.6, 0.08), wood, 0, 1.0, -0.58, g).rotation.z = broken ? 0.3 : 0;
  for (const sx of [1, -1]) { const w = mesh(G.torus(0.6, 0.07, 4, 12), gold, 0.1, 0.62, sx * 0.7, g); if (broken && sx < 0) { w.rotation.x = Math.PI / 2; w.position.set(1.4, 0.08, 0.9); } for (let k = 0; k < 4; k++) { const sp = mesh(G.box(0.05, 1.15, 0.05), wood, 0, 0, 0, w); sp.rotation.z = k * Math.PI / 4; } }
  const pole = mesh(G.cyl(0.04, 0.04, 2.6, 4), wood, -0.5, 1.6, 0, g); pole.rotation.z = broken ? 0.9 : 0.1;
  return { x, z, r: 1.1 };
}
function banner(grp, x, z, color, fx) {
  const g = new THREE.Group(); g.position.set(x, 0, z); grp.add(g);
  const pole = mesh(G.cyl(0.04, 0.05, 4.2, 4), smat('#4a3020'), 0, 2.1, 0, g); pole.rotation.z = rand(-0.2, 0.2);
  const cloth = mesh(G.plane(1.0, 0.7, 4, 1), lambert(color, { side: THREE.DoubleSide }), 0.5, 3.6, 0, g);
  cloth.geometry = cloth.geometry.clone(); cloth.userData.own = true;
  const p = cloth.geometry.attributes.position, base = Float32Array.from(p.array);
  fx.push((dt, t) => { for (let i = 0; i < p.count; i++) { const xx = base[i * 3]; p.setZ(i, Math.sin(t * 4 + xx * 4 + x) * 0.12 * (xx + 0.5)); } p.needsUpdate = true; });
}
function spear(grp, x, z) { const s = mesh(G.cyl(0.025, 0.025, 2.4, 4), smat('#5a4030'), x, 0.9, z, grp); s.rotation.set(rand(-0.6, 0.6), 0, rand(-0.6, 0.6)); const tip = mesh(G.cone(0.05, 0.25, 4), smat('#888890'), 0, 1.3, 0, s); return s; }
function rock(grp, x, z, s, color = '#4a4440') { const r = mesh(G.ico(1, 0), smat(color), x, s * 0.4, z, grp); r.scale.set(s, s * 0.7, s * 0.9); r.rotation.y = rand(0, 6); r.receiveShadow = true; return { x, z, r: s * 0.9 }; }
function wallSeg(grp, a0, a1, R, h, color, crenel = true) {
  const n = Math.ceil((a1 - a0) * R / 2.2);
  for (let i = 0; i < n; i++) {
    const a = a0 + (i + 0.5) * (a1 - a0) / n, x = Math.cos(a) * R, z = Math.sin(a) * R;
    const w = mesh(G.box(2.3, h, 1.4), smat(color), x, h / 2, z, grp); w.rotation.y = -a + Math.PI / 2; w.receiveShadow = true;
    if (crenel) for (const o of [-0.7, 0.7]) { const c = mesh(G.box(0.6, 0.6, 1.4), smat(color), 0, h / 2 + 0.3, 0, w); c.position.x = o; }
  }
}
function tower(grp, x, z, h, color) {
  const t = mesh(G.cyl(1.6, 1.9, h, 8), smat(color), x, h / 2, z, grp); t.receiveShadow = true;
  mesh(G.cyl(1.9, 1.7, 0.6, 8), smat(color), 0, h / 2 + 0.3, 0, t);
  mesh(G.cone(1.4, 1.8, 8), smat('#8a5a3a'), 0, h / 2 + 1.5, 0, t);
}
function shrine(grp, x, z, fx) {
  const g = new THREE.Group(); g.position.set(x, 0, z); grp.add(g);
  const st = smat('#9a8a78');
  mesh(G.box(4, 0.5, 4), st, 0, 0.25, 0, g); mesh(G.box(3.2, 0.5, 3.2), st, 0, 0.75, 0, g);
  mesh(G.box(2.4, 2.2, 2.4), st, 0, 2.1, 0, g);
  for (let i = 0; i < 5; i++) mesh(G.cyl(1.2 - i * 0.22, 1.3 - i * 0.22, 0.6, 8), st, 0, 3.5 + i * 0.55, 0, g);
  mesh(G.ico(0.3, 0), smat('#c8a040'), 0, 6.4, 0, g);
  const flag = mesh(G.plane(0.8, 0.5), lambert('#ff7a20', { side: THREE.DoubleSide }), 0.4, 7.2, 0, g);
  mesh(G.cyl(0.02, 0.02, 1.4, 4), smat('#5a4030'), 0, 6.9, 0, g);
  // the linga and the flower that is always already there
  mesh(G.cyl(0.42, 0.5, 0.18, 10), smat('#3a3638'), 0, 1.09, 1.4, g);
  mesh(G.cyl(0.2, 0.22, 0.45, 10), smat('#2a2628'), 0, 1.35, 1.4, g);
  mesh(G.ico(0.09, 0), lambert('#ff4a7a', { emissive: '#ff2a5a', emissiveIntensity: 0.6 }), 0.05, 1.6, 1.45, g);
  for (const sx of [-1, 1]) {
    const lamp = mesh(G.cyl(0.08, 0.05, 0.08, 6), smat('#c08040'), sx * 0.8, 1.05, 1.9, g);
    const f = glowSprite('#ffb040', 0.6, 0.9); f.position.set(sx * 0.8, 1.2, 1.9); g.add(f);
    fx.push((dt, t) => { f.scale.setScalar(0.5 + Math.sin(t * 20 + sx) * 0.05 + Math.random() * 0.05); });
  }
  const l = new THREE.PointLight('#ffb050', 6, 8, 2); l.position.set(0, 1.6, 2.4); g.add(l);
  return g;
}
function banyan(grp, x, z, s, fx) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); grp.add(g);
  const bark = smat('#4a3a2c');
  mesh(G.cyl(0.6, 0.9, 4, 7), bark, 0, 2, 0, g);
  for (let i = 0; i < 4; i++) { const b = mesh(G.cyl(0.18, 0.3, 3.5, 5), bark, 0, 3.6, 0, g); b.rotation.set(0.9, i * 1.6, 0); b.position.set(Math.cos(i * 1.6) * 1.1, 4.0, Math.sin(i * 1.6) * 1.1); }
  const leaf = smat('#2a4a2a'), leaf2 = smat('#35583a');
  for (let i = 0; i < 9; i++) { const a = i * 0.7; mesh(G.ico(1.6 + (i % 3) * 0.4, 0), i % 2 ? leaf : leaf2, Math.cos(a) * 2.2, 5 + Math.sin(i) * 0.7, Math.sin(a) * 2.2, g); }
  for (let i = 0; i < 14; i++) { const a = rand(0, TAU), r = rand(1, 3.2); mesh(G.cyl(0.03, 0.03, 3.6, 3), bark, Math.cos(a) * r, 2.6, Math.sin(a) * r, g); }
  return { x, z, r: 1.0 * s };
}
function waterTank(grp, x, z) {
  const t = mesh(G.cyl(0.9, 0.9, 1.6, 10), smat('#1a1a1e'), x, 1.7, z, grp);
  for (const sx of [-0.6, 0.6]) for (const sz of [-0.6, 0.6]) mesh(G.box(0.1, 0.9, 0.1), smat('#555'), x + sx, 0.45, z + sz, grp);
  mesh(G.cyl(0.3, 0.3, 0.12, 8), smat('#222'), x, 2.55, z, grp);
  return { x, z, r: 1.1 };
}
function neon(grp, x, y, z, rotY, text, color, fx) {
  const tex = textTexture(text, color, 'rgba(10,10,20,0.85)');
  const m = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(4, 1), m); p.userData.own = true; p.position.set(x, y, z); p.rotation.y = rotY; grp.add(p);
  const l = new THREE.PointLight(color, 5, 9, 2); l.position.set(x + Math.sin(rotY) * 1, y, z + Math.cos(rotY) * 1); grp.add(l);
  const ph = Math.random() * 10;
  fx.push((dt, t) => { const on = Math.sin(t * 13 + ph) > -0.95 || Math.random() > 0.3; m.opacity = on ? 1 : 0.35; l.intensity = on ? 5 : 1; });
}
function skyline(grp, R, n, color, winColor, seed) {
  const r = rng(seed);
  const winGeo = [];
  const bm = smat(color);
  const wm = new THREE.MeshBasicMaterial({ color: winColor });
  const winBox = new THREE.PlaneGeometry(0.5, 0.6);
  const im = new THREE.InstancedMesh(winBox, wm, 900); im.userData.own = true; let wi = 0;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1), ps = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + r() * 0.1, d = R + r() * 14, w = 4 + r() * 5, h = 8 + r() * 26;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    const b = mesh(G.box(w, h, w), bm, x, h / 2 - 2, z, grp); b.rotation.y = -a; b.castShadow = false;
    q.setFromEuler(new THREE.Euler(0, -a - Math.PI / 2, 0));
    for (let k = 0; k < 14 && wi < 900; k++) {
      if (r() < 0.45) continue;
      const fx = (r() - 0.5) * (w - 1), fy = 1 + r() * (h - 4);
      ps.set(x - Math.cos(a) * (w / 2 + 0.05) + Math.sin(a) * fx, fy - 2, z - Math.sin(a) * (w / 2 + 0.05) - Math.cos(a) * fx);
      m4.compose(ps, q, sc); im.setMatrixAt(wi++, m4);
    }
  }
  im.count = wi; grp.add(im);
}
function statue(grp, x, z, s, rot, kind) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; g.scale.setScalar(s); grp.add(g);
  const st = smat('#3a3440');
  if (kind === 0) { // fallen crowned head
    const h = mesh(G.ico(1.4, 1), st, 0, 1.1, 0, g); h.rotation.z = 0.5;
    for (let i = 0; i < 6; i++) { const c = mesh(G.cone(0.3, 1, 4), st, Math.cos(i) * 0.9 - 0.6, 2.2 + Math.sin(i) * 0.3, Math.sin(i) * 0.9, g); c.rotation.z = 0.9; }
  } else if (kind === 1) { // broken standing figure
    mesh(G.box(1.6, 0.8, 1.6), st, 0, 0.4, 0, g);
    mesh(G.cyl(0.5, 0.6, 3.2, 6), st, 0, 2.4, 0, g);
    const arm = mesh(G.cyl(0.18, 0.18, 1.6, 5), st, 0.8, 3.3, 0, g); arm.rotation.z = -0.8;
  } else { // pillar stump
    mesh(G.cyl(0.7, 0.8, 2 + Math.random() * 3, 7), st, 0, 1.6, 0, g);
  }
  return { x, z, r: 1.3 * s };
}

/* ---- era builders ---- */
export function buildEra(era, chamber, opts = {}) {
  clearWorld();
  const L = LOOK[era];
  const grp = new THREE.Group(), fx = [], colliders = [], hazards = [];
  const R = ARENA_R, r = rng(era * 100 + chamber * 7 + 3);
  grp.add(skyDome(L.sky));
  scene.fog = new THREE.FogExp2(L.fog, L.fogD);
  const hemi = new THREE.HemisphereLight(L.hemi[0], L.hemi[1], L.hemi[2]); grp.add(hemi);
  const sun = new THREE.DirectionalLight(L.sun[0], L.sun[1]); sun.position.set(...L.sun[2]);
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 60 }); sun.shadow.bias = -0.0008;
  grp.add(sun); grp.add(sun.target);
  const amb = new THREE.AmbientLight('#ffffff', 0.3); grp.add(amb);
  const lowFx = quality !== 'high';
  // interior obstacle spots: keep the centre corridor (spawn to portal) open and keep apart
  const spot = (dmin, dmax) => { for (let k = 0; k < 40; k++) { const a = r() * TAU, d = dmin + r() * (dmax - dmin), x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.abs(x) < 3.2) continue; if (colliders.some(c => Math.hypot(c.x - x, c.z - z) < c.r + 3)) continue; return [x, z]; } return [8, 0]; };
  const world = { group: grp, fx, colliders, hazards, hemi, sun, era, chamber, fires: [], rain: null, flash: 0, throne: null, emitters: [] };

  if (era === 0) {
    grp.add(stars(400, '#ffd8c0'));
    const moon = glowSprite('#ff7040', 40, 0.6); moon.position.set(-60, 50, -120); grp.add(moon);
    grp.add(ground(L.ground, R, L.floor));
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4 + r() * 0.3; world.fires.push(pyre(grp, Math.cos(a) * (R + 1.5), Math.sin(a) * (R + 1.5), 1.1, fx)); }
    for (let i = 0; i < 12; i++) { const a = r() * TAU, d = 28 + r() * 30; const g = glowSprite('#ff6a20', 3 + r() * 4, 0.5); g.position.set(Math.cos(a) * d, 2 + r() * 3, Math.sin(a) * d); grp.add(g); }
    for (let i = 0; i < 3; i++) { const [x, z] = spot(4, 10); colliders.push(chariot(grp, x, z, r() * 6, r() < 0.6)); }
    for (let i = 0; i < 6; i++) { const a = r() * TAU, d = R + 2 + r() * 8; chariot(grp, Math.cos(a) * d, Math.sin(a) * d, r() * 6, true); }
    for (let i = 0; i < 26; i++) { const a = r() * TAU, d = 2 + r() * (R + 6); spear(grp, Math.cos(a) * d, Math.sin(a) * d); }
    const bcol = ['#c8a020', '#a02020', '#2050a0', '#e0e0d0', '#20803a'];
    for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + r(), d = R + 0.5 + r() * 3; banner(grp, Math.cos(a) * d, Math.sin(a) * d, bcol[i % 5], fx); }
    for (let i = 0; i < 2; i++) { const [x, z] = spot(5, 11); colliders.push(rock(grp, x, z, 0.9 + r() * 0.5, '#5a4232')); }
    world.emitters.push({ kind: 'embers', rate: lowFx ? 20 : 45 });
  } else if (era === 1) {   // Dvaraka: a plaza of the drowning city, the sea closing in
    grp.add(stars(120, '#ffe0d0', 1));
    const sunG = glowSprite('#ffa060', 50, 0.85); sunG.position.set(40, 7, -120); grp.add(sunG);
    const sea = mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshLambertMaterial({ color: '#24505e', emissive: '#10303c', emissiveIntensity: 0.5 }), 0, -0.3, 0, grp);
    sea.rotation.x = -Math.PI / 2; sea.receiveShadow = true; sea.castShadow = false;
    const glint = mesh(new THREE.PlaneGeometry(14, 120), new THREE.MeshBasicMaterial({ color: '#ffb070', transparent: true, opacity: 0.22, depthWrite: false }), 30, -0.28, -70, grp);
    glint.rotation.x = -Math.PI / 2; glint.rotation.z = -0.25; glint.castShadow = false;
    const floor = mesh(new THREE.CylinderGeometry(R + 0.8, R + 1.6, 0.8, 48), smat(L.floor), 0, -0.38, 0, grp); floor.receiveShadow = true;
    for (let i = 0; i < 36; i++) { const a = (i / 36) * TAU; const st = mesh(G.box(2.4, 0.16, 1.1), smat(i % 2 ? '#9a8a74' : '#857560'), Math.cos(a) * (R + 0.4), 0.06, Math.sin(a) * (R + 0.4), grp); st.rotation.y = -a + Math.PI / 2; st.receiveShadow = true; }
    const foam = mesh(new THREE.RingGeometry(R + 1.5, R + 2.6, 56), new THREE.MeshBasicMaterial({ color: '#e8f4f8', transparent: true, opacity: 0.3, depthWrite: false }), 0, -0.24, 0, grp);
    foam.rotation.x = -Math.PI / 2; foam.castShadow = false;
    fx.push((dt, t) => { foam.material.opacity = 0.18 + Math.sin(t * 1.3) * 0.12; foam.scale.setScalar(1 + Math.sin(t * 1.3) * 0.02); sea.position.y = -0.3 + Math.sin(t * 0.7) * 0.06; });
    const stone = smat('#b8a68a'), gold = smat('#c89a40');
    // broken colonnade on the rim, chhatri pavilions and a palace sinking into the sea
    for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU + 0.12, d = R + 0.7, h = r() < 0.35 ? 1 + r() * 1.5 : 4.2; const c = mesh(G.cyl(0.32, 0.38, h, 8), stone, Math.cos(a) * d, h / 2, Math.sin(a) * d, grp); if (h > 4) mesh(G.box(0.9, 0.3, 0.9), stone, 0, h / 2 + 0.15, 0, c); }
    const chhatri = (x, z, s, tilt) => { const g = new THREE.Group(); g.position.set(x, -0.3, z); g.scale.setScalar(s); g.rotation.z = tilt; grp.add(g); for (const [px, pz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) mesh(G.cyl(0.14, 0.16, 2.4, 6), stone, px, 1.2, pz, g); mesh(G.box(2.6, 0.3, 2.6), stone, 0, 2.5, 0, g); mesh(G.sph(1.1, 12, 6), gold, 0, 2.7, 0, g).scale.y = 0.9; mesh(G.cone(0.12, 0.7, 6), gold, 0, 3.9, 0, g); };
    for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + 0.5 + r() * 0.3, d = R + 6 + r() * 10; chhatri(Math.cos(a) * d, Math.sin(a) * d, 1 + r() * 0.7, (r() - 0.5) * 0.4); }
    const pal = new THREE.Group(); pal.position.set(-10, -2.5, -42); pal.rotation.set(0.06, 0.4, -0.12); grp.add(pal);
    mesh(G.box(22, 8, 10), stone, 0, 4, 0, pal); mesh(G.box(16, 4, 8), stone, 0, 10, 0, pal);
    for (const x of [-8, 0, 8]) { mesh(G.sph(3, 14, 8), gold, x, 12.5, 0, pal); mesh(G.cone(0.4, 3, 6), gold, x, 16, 0, pal); }
    for (let i = 0; i < 4; i++) { const [x, z] = spot(5, 10); const h = 0.9 + r() * 0.8; const c = mesh(G.cyl(0.4, 0.45, h, 8), stone, x, h / 2, z, grp); c.receiveShadow = true; colliders.push({ x, z, r: 0.55 }); }
    { const [x, z] = spot(5, 10); const f = mesh(G.cyl(0.38, 0.38, 3.6, 8), stone, x, 0.38, z, grp); f.rotation.z = Math.PI / 2; f.rotation.y = r() * 6; colliders.push({ x, z, r: 1.2 }); }
    world.emitters.push({ kind: 'spray', rate: lowFx ? 6 : 14 }, { kind: 'mist', rate: lowFx ? 2 : 5 });
  } else if (era === 2) {   // Ujjain: the cremation ground by the Shipra, under the banyans
    grp.add(stars(320, '#d8d0ff', 1.1));
    const moon = glowSprite('#d8e0ff', 26, 0.7); moon.position.set(-40, 55, -110); grp.add(moon);
    grp.add(ground(L.ground, R, L.floor));
    const river = mesh(new THREE.PlaneGeometry(200, 26), new THREE.MeshLambertMaterial({ color: '#141c2a', emissive: '#0a0e18', emissiveIntensity: 0.6 }), 0, 0.08, -(R + 16), grp); river.rotation.x = -Math.PI / 2; river.castShadow = false;
    const ghat = smat('#5a5048');
    for (let i = 0; i < 5; i++) { const st = mesh(G.box(40, 0.3, 1.2), ghat, 0, 0.15 + (4 - i) * 0.0, -(R + 2.2 + i * 1.2), grp); st.position.y = 0.6 - i * 0.14; st.receiveShadow = true; }
    const temple = shrine(grp, 14, -(R + 9), fx); temple.scale.setScalar(2.4); temple.rotation.y = -0.5;
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.9 + r() * 0.3; world.fires.push(pyre(grp, Math.cos(a) * (R + 2.2), Math.sin(a) * (R + 2.2), 0.55, fx)); }
    const shroud = lambert('#d8d0c0');
    const tree = (x, z, s) => { banyan(grp, x, z, s, fx); for (let k = 0; k < 3; k++) { const a = r() * TAU, d = 1.6 + r() * 1.2; const b = mesh(G.cyl(0.12, 0.05, 1.3, 5), shroud, x + Math.cos(a) * d * s, 3.4 * s, z + Math.sin(a) * d * s, grp); mesh(G.cyl(0.004, 0.004, 1.2, 3), smat('#2a2018'), 0, 1.2, 0, b); const ph = r() * 6; fx.push((dt, t) => { b.rotation.z = Math.sin(t * 0.9 + ph) * 0.12; }); } };
    tree(-R - 4, 3, 1.15); tree(R + 5, 6, 1.3); tree(-R - 6, -8, 1.0); tree(R + 3, -9, 1.1); tree(2, R + 7, 1.2);
    for (let i = 0; i < 3; i++) { const [x, z] = spot(4, 10); const pl = mesh(G.box(1.6, 0.35, 1.0), smat('#4a4038'), x, 0.17, z, grp); pl.rotation.y = r() * 6; pl.receiveShadow = true; mesh(G.box(1.4, 0.08, 0.8), smat('#1a1614'), 0, 0.2, 0, pl); colliders.push({ x, z, r: 0.85 }); }
    { const [x, z] = spot(5, 10); colliders.push(rock(grp, x, z, 0.8, '#4a4440')); }
    world.emitters.push({ kind: 'embers', rate: lowFx ? 8 : 18 }, { kind: 'mist', rate: lowFx ? 4 : 10 }, { kind: 'fireflies', rate: lowFx ? 2 : 4 });
  } else if (era === 3) {
    grp.add(stars(250, '#e0e8ff', 1));
    const sunG = glowSprite('#ffb080', 30, 0.7); sunG.position.set(40, 6, -110); grp.add(sunG);
    grp.add(ground(L.ground, R, L.floor));
    // flagstones ring
    for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU; const s = mesh(G.box(2.6, 0.12, 1.2), smat(i % 2 ? '#7a6e62' : '#6a5e52'), Math.cos(a) * (R + 0.3), 0.06, Math.sin(a) * (R + 0.3), grp); s.rotation.y = -a + Math.PI / 2; s.receiveShadow = true; }
    wallSeg(grp, Math.PI * 0.85, Math.PI * 2.15, R + 4.5, 4.5, '#8a7a68');
    tower(grp, Math.cos(Math.PI * 0.85) * (R + 4.5), Math.sin(Math.PI * 0.85) * (R + 4.5), 6.5, '#8a7a68');
    tower(grp, Math.cos(Math.PI * 2.15) * (R + 4.5), Math.sin(Math.PI * 2.15) * (R + 4.5), 6.5, '#8a7a68');
    tower(grp, Math.cos(Math.PI * 1.5) * (R + 5), Math.sin(Math.PI * 1.5) * (R + 5), 8, '#8a7a68');
    shrine(grp, 0, -(R + 1.5), fx).rotation.y = 0;
    { const [x, z] = spot(5, 10); colliders.push(rock(grp, x, z, 1.1, '#6a6258')); }
    banyan(grp, -R - 4, R * 0.4, 1.0, fx);
    banyan(grp, R + 6, 4, 1.2, fx); banyan(grp, -R - 7, -3, 1.1, fx);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.3, d = R + 1; const t = mesh(G.cyl(0.06, 0.06, 2, 4), smat('#4a3020'), Math.cos(a) * d, 1, Math.sin(a) * d, grp); const f = glowSprite('#ffa040', 1.2, 0.9); f.position.set(Math.cos(a) * d, 2.1, Math.sin(a) * d); grp.add(f); if (i % 2 === 0) { const l = new THREE.PointLight('#ff9a40', 5, 8, 2); l.position.copy(f.position); grp.add(l); fx.push((dt, t) => { l.intensity = 4.5 + Math.random(); }); } }
    for (let i = 0; i < 3; i++) { const [x, z] = spot(4, 11); colliders.push(rock(grp, x, z, 0.7 + r() * 0.4, '#6a6258')); }
    // pyre of the cremation ground, beyond the walls
    for (let i = 0; i < 3; i++) { const g = glowSprite('#ff7a30', 4, 0.5); g.position.set(-25 + i * 8, 1.5, 22 + i * 3); grp.add(g); }
    world.emitters.push({ kind: 'mist', rate: lowFx ? 4 : 10 }, { kind: 'fireflies', rate: lowFx ? 3 : 8 });
  } else if (era === 4) {
    grp.add(stars(80, '#8890a0', 1));
    grp.add(ground(['#1a1c22', '#16181c', '#202228'], R + 30, null));
    // rooftop slab with parapet
    const roof = mesh(G.box(34, 1, 34), smat(L.floor), 0, -0.48, 0, grp); roof.receiveShadow = true;
    for (const [x, z, w, d] of [[0, 17, 34, 0.5], [0, -17, 34, 0.5], [17, 0, 0.5, 34], [-17, 0, 0.5, 34]]) mesh(G.box(w, 1.1, d), smat('#5a5c62'), x, 0.55, z, grp);
    for (let i = 0; i < 9; i++) { const p = mesh(new THREE.CircleGeometry(1, 10), new THREE.MeshLambertMaterial({ color: '#283040', emissive: '#18243a', emissiveIntensity: 0.5, transparent: true, opacity: 0.7 }), rand(-R + 2, R - 2), 0.03, rand(-R + 2, R - 2), grp); p.rotation.x = -Math.PI / 2; p.scale.set(rand(0.8, 1.6), rand(0.5, 1), 1); p.castShadow = false; p.receiveShadow = true; }
    skyline(grp, 30, 26, '#12141c', '#ffd890', era * 31 + chamber);
    for (const [x, z] of [[-R - 0.5, -R + 3], [R + 0.5, R - 2], [R - 1, -R - 0.5]]) waterTank(grp, x, z);
    { const [x, z] = spot(4, 9); colliders.push(waterTank(grp, x, z)); }
    for (let i = 0; i < 4; i++) { const a = mesh(G.cyl(0.03, 0.03, 3 + r() * 2, 3), smat('#777'), rand(-R, R), 1.8, rand(-R, R), grp); a.position.set(Math.cos(i * 1.7) * (R + 2), 2, Math.sin(i * 1.7) * (R + 2)); }
    const signs = [['VADA PAV', '#ff3a6a'], ['CHAI · ₹10', '#3affd0'], ['RAJ CINEMA', '#ffb030'], ['JAI MAHARASHTRA LODGE', '#6a8aff']];
    signs.forEach(([t, c], i) => { const a = (i / 4) * TAU + 0.6; neon(grp, Math.cos(a) * (R + 3.4), 2.4 + (i % 2), Math.sin(a) * (R + 3.4), -a - Math.PI / 2, t, c, fx); });
    // clothes line
    const lineM = smat('#ccc');
    for (let k = 0; k < 6; k++) { const c = mesh(G.plane(0.7, 0.9), lambert(['#d03030', '#3050d0', '#e0c020', '#20a060'][k % 4], { side: THREE.DoubleSide }), -6 + k * 1.1, 2.1, -R + 1.5, grp); const ph = k; fx.push((dt, t) => { c.rotation.x = Math.sin(t * 3 + ph) * 0.3; }); }
    mesh(G.box(8, 0.02, 0.02), lineM, -3.3, 2.6, -R + 1.5, grp);
    world.rain = makeRain(lowFx ? 500 : 1100); grp.add(world.rain.lines);
    world.lightning = true;
  } else {
    grp.add(stars(300, '#ff9ac8', 1.2));
    const moon = glowSprite('#ff2040', 34, 0.8); moon.position.set(50, 60, -110); grp.add(moon);
    const moonCore = mesh(G.sph(7, 16, 12), new THREE.MeshBasicMaterial({ color: '#120408', fog: false }), 50, 60, -112, grp); moonCore.castShadow = false;
    grp.add(ground(L.ground, R, L.floor));
    // glowing cracks
    const cm = new THREE.MeshBasicMaterial({ color: '#7a20c0' });
    for (let i = 0; i < 9; i++) { const a = r() * TAU, d = r() * R; const c = mesh(G.box(0.05, 0.02, 1.2 + r() * 2), cm, Math.cos(a) * d, 0.05, Math.sin(a) * d, grp); c.rotation.y = r() * 6; c.castShadow = false; }
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + r() * 0.3, d = R + 2 + r() * 6; statue(grp, Math.cos(a) * d, Math.sin(a) * d, 1 + r() * 0.8, r() * 6, i % 3); }
    for (let i = 0; i < 3; i++) { const [x, z] = spot(4, 10); colliders.push(statue(grp, x, z, 0.6, r() * 6, 2)); }
    // floating rocks
    for (let i = 0; i < 10; i++) { const a = r() * TAU, d = R + 5 + r() * 20; const fr = mesh(G.ico(1 + r() * 2, 0), smat('#2a2232'), Math.cos(a) * d, 6 + r() * 10, Math.sin(a) * d, grp); const ph = r() * 6, y0 = fr.position.y; fx.push((dt, t) => { fr.position.y = y0 + Math.sin(t * 0.6 + ph) * 0.8; fr.rotation.y += dt * 0.1; }); }
    // the throne of broken things
    const th = new THREE.Group(); th.position.set(0, 0, -(R + 3)); grp.add(th);
    const tm = smat('#20182a');
    mesh(G.box(5, 1, 3), tm, 0, 0.5, 0, th); mesh(G.box(3, 5, 0.8), tm, 0, 3, -1, th);
    for (let i = 0; i < 7; i++) { const sp = mesh(G.cone(0.3, 2 + r() * 2, 4), tm, -1.5 + i * 0.5, 5.8, -1, th); sp.rotation.z = (i - 3) * 0.15; }
    const tg = glowSprite('#a020ff', 6, 0.6); tg.position.set(0, 3, 0); th.add(tg);
    world.throne = th;
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.8, d = R + 1; const g = glowSprite('#b040ff', 2.2, 0.8); g.position.set(Math.cos(a) * d, 1.5, Math.sin(a) * d); grp.add(g); const l = new THREE.PointLight('#a040ff', 6, 10, 2); l.position.copy(g.position); grp.add(l); }
    world.emitters.push({ kind: 'ash', rate: lowFx ? 18 : 40 });
  }
  scene.add(grp);
  current = world;
  return world;
}

function makeRain(n) {
  const pos = new Float32Array(n * 6), g = new THREE.BufferGeometry();
  for (let i = 0; i < n; i++) { const x = rand(-22, 22), y = rand(0, 18), z = rand(-22, 22); pos.set([x, y, z, x + 0.06, y - 0.7, z + 0.03], i * 6); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#9ab0d8', transparent: true, opacity: 0.45 }));
  lines.frustumCulled = false; lines.userData.own = true;
  return { lines, n, pos };
}

export function updateWorld(world, dt, t, focus, parts) {
  for (const f of world.fx) f(dt, t);
  if (world.rain) {
    const p = world.rain.pos;
    for (let i = 0; i < world.rain.n; i++) {
      const o = i * 6; p[o + 1] -= 26 * dt; p[o + 4] -= 26 * dt; p[o] += 1.5 * dt; p[o + 3] += 1.5 * dt;
      if (p[o + 4] < 0) { const x = focus.x + rand(-22, 22), y = rand(14, 20), z = focus.z + rand(-22, 22); p[o] = x; p[o + 1] = y; p[o + 2] = z; p[o + 3] = x + 0.06; p[o + 4] = y - 0.7; p[o + 5] = z + 0.03; }
    }
    world.rain.lines.geometry.attributes.position.needsUpdate = true;
  }
  if (world.lightning) {
    world.flash = Math.max(0, world.flash - dt * 3);
    if (Math.random() < dt * 0.12) world.flash = 1;
    world.hemi.intensity = LOOK[4].hemi[2] + world.flash * 2.5 * (Math.random() < 0.7 ? 1 : 0.3);
  }
  for (const e of world.emitters) {
    let n = e.rate * dt; while (n > 0) { if (Math.random() < n) spawnAmbient(e.kind, focus, parts, world); n -= 1; }
  }
  for (const f of world.fires) if (Math.random() < dt * 30) parts.emit(f.x + rand(-0.5, 0.5), f.y, f.z + rand(-0.5, 0.5), { color: [1, rand(0.3, 0.6), 0.1], speed: 0.6, lift: 3.5, grav: 1, life: 1, size: 1.1, grow: -0.7, drag: 0.5 });
}
function spawnAmbient(kind, focus, parts) {
  const x = focus.x + rand(-18, 18), z = focus.z + rand(-16, 14);
  if (kind === 'embers') parts.emit(x, rand(0, 3), z, { color: [1, 0.45, 0.1], speed: 0.3, lift: 1.2, grav: 0.2, life: 3, size: 0.18, grow: 0, drag: 0.3 });
  else if (kind === 'ash') parts.emit(x, rand(6, 10), z, { color: [0.55, 0.45, 0.6], speed: 0.2, lift: -1, grav: 0, life: 6, size: 0.14, grow: 0, drag: 0 });
  else if (kind === 'fireflies') parts.emit(x, rand(0.5, 2.5), z, { color: [0.9, 1, 0.4], speed: 0.6, grav: 0, life: 3, size: 0.16, grow: 0, drag: 0.2 });
  else if (kind === 'spray') parts.emit(x, 0.1, z, { color: [0.85, 0.95, 1], speed: 1.2, lift: 2.2, grav: 3, life: 0.9, size: 0.22, grow: 0.3, drag: 0.2 });
  else if (kind === 'mist') parts.emit(x, rand(0.2, 1), z, { color: [0.07, 0.07, 0.09], speed: 0.3, grav: 0, life: 5, size: 4, grow: 0.5, drag: 0.2 });
}

// set pieces for cutscenes
export const PROPS = { pyre, chariot, banner, spear, rock, tower, shrine, banyan, statue, wallSeg, waterTank };
