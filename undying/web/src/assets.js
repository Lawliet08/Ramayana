// Loads the Blender-built character pack (assets/models.bin) into skinned meshes.
// Every bone rests with an identity rotation, so poses are authored in model axes
// (X = the character's left, Y = up, Z = forward) and shared by every character.
import * as THREE from 'three';
import { unzlibSync } from 'fflate';
import PACK_BYTES from '../assets/models.bin';

let pack = null;
const LIN = new Float32Array(256);
for (let i = 0; i < 256; i++) { const c = i / 255; LIN[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
const geoCache = new Map();

function readPack() {
  if (pack) return pack;
  const u8 = PACK_BYTES, dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  const jl = dv.getUint32(0, true);
  const json = JSON.parse(new TextDecoder().decode(u8.subarray(8, 8 + jl)));
  const blob = unzlibSync(u8.subarray(8 + jl));
  pack = { json, blob };
  return pack;
}
export function modelNames() { return Object.keys(readPack().json); }
export function modelInfo(name) { return readPack().json[name]; }

function geometry(desc, key) {
  if (geoCache.has(key)) return geoCache.get(key);
  const b = readPack().blob;
  let o = desc.off;
  const { n, m, bb, g, skin } = desc;
  const pos = new Float32Array(n * 3), N3 = n * 3;
  const acc = [0, 0, 0];
  for (let i = 0; i < N3; i++) {
    const k = i % 3, d = b[o + i] | (b[o + N3 + i] << 8);
    acc[k] = ((acc[k] + d) << 16) >> 16;
    pos[i] = bb[k] + (acc[k] + 32767) / 65534 * (bb[k + 3] - bb[k]);
  }
  o += N3 * 2;
  const nr = new Int8Array(b.buffer, b.byteOffset + o, N3).slice(); o += N3;
  let col;
  if (desc.vc) {  // sRGB albedo per vertex (channel-major) times the baked AO, to linear floats
    col = new Float32Array(N3);
    const ao = o, c0 = o + n;
    for (let i = 0; i < n; i++) {
      const a = 0.3 + 0.7 * b[ao + i] / 255;   // softened: the baked occlusion is strong on cloth hanging close to the body
      for (let k = 0; k < 3; k++) col[i * 3 + k] = LIN[b[c0 + k * n + i]] * a;
    }
    o += n * 4;
  } else {
    col = new Uint8Array(N3);
    for (let i = 0; i < n; i++) col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = b[o + i];
    o += n;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nr, 3, true));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3, !desc.vc));
  if (skin) {
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(b.slice(o, o + n * 4), 4)); o += n * 4;
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(b.slice(o, o + n * 4), 4, true)); o += n * 4;
  }
  const idx = new Uint16Array(m);
  let pi = 0;
  for (let i = 0; i < m; i++) { pi = (pi + (b[o + i] | (b[o + m + i] << 8))) & 0xffff; idx[i] = pi; }
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.userData.groups = g;
  g.forEach(([slot, start, count], i) => geo.addGroup(start, count, i));
  geo.computeBoundingSphere();
  geoCache.set(key, geo);
  return geo;
}

/* ---------- materials: lambert + vertex AO + a shared rim light ---------- */
export const rim = { value: new THREE.Color('#ff9a60') };
const DEFAULT_COLORS = { skin: '#8a5a3e', cloth: '#6a3a20', cloth2: '#3a2a20', gold: '#c8a040', hair: '#141012', dark: '#201410', eye: '#140a08', glow: '#ff5020', metal: '#b8bcc8', white: '#d8d0c0', wood: '#4a2c18', accent: '#5a2030' };
function charMaterial(slot, color, glowI, side, vc) {
  const glow = slot === 'glow', shiny = slot === 'metal' || slot === 'gold';
  const opts = { color: glow ? '#000000' : color, vertexColors: !glow || !!vc, side: side ? THREE.DoubleSide : THREE.FrontSide };
  const m = shiny ? new THREE.MeshPhongMaterial(Object.assign(opts, { shininess: slot === 'gold' ? 46 : 30,
    specular: new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.35).multiplyScalar(slot === 'gold' ? 0.75 : 0.45) }))
    : new THREE.MeshLambertMaterial(opts);
  if (glow) { m.emissive.set(color); m.emissiveIntensity = glowI; }
  if (shiny) { m.emissive.set(color).multiplyScalar(0.12); }
  m.userData.e0 = m.emissive.clone(); m.userData.ei0 = m.emissiveIntensity; m.userData.slot = slot;
  const glowVC = glow && vc;   // per-vertex glow falloff: the vertex colour scales the emissive colour
  m.onBeforeCompile = sh => {
    sh.uniforms.rimColor = rim;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 rimColor;')
      .replace('#include <emissivemap_fragment>', glowVC ? '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor;' : '#include <emissivemap_fragment>')
      .replace('#include <opaque_fragment>', 'float rimK = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);\noutgoingLight += rimColor * min(vec3(1.0), 0.3 + 1.6 * diffuseColor.rgb) * pow(rimK, 3.0) * 0.55;\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => glowVC ? 'rim-gvc' : 'rim';
  return m;
}
function materialsFor(geo, colors, glowI, tint, vc) {
  return geo.userData.groups.map(([slot]) => {
    let c = colors[slot] || DEFAULT_COLORS[slot];
    if (tint && (slot === 'skin' || slot === 'cloth')) c = '#' + new THREE.Color(c).lerp(new THREE.Color(tint.color), tint.k).getHexString();
    return charMaterial(slot, c, glowI, slot === 'cloth' || slot === 'accent' || slot === 'hair' || slot === 'cloth2', vc);
  });
}

/* ---------- characters ---------- */
// Returns { root, mesh, bones (by name), mats, props, info, height }
export function makeModel(name, opts = {}) {
  const info = modelInfo(name);
  if (!info) throw new Error('no model ' + name);
  const colors = Object.assign({}, info.colors, opts.colors || {});
  const geo = geometry(info.mesh, name);
  const bones = [], byName = {};
  for (const [bn, p, x, y, z] of info.bones) {
    const b = new THREE.Bone(); b.name = bn;
    if (p >= 0) { const P = info.bones[p]; b.position.set(x - P[2], y - P[3], z - P[4]); bones[p].add(b); }
    else b.position.set(x, y, z);
    b.userData.rest = b.position.clone();
    bones.push(b); byName[bn] = b;
  }
  bones[0].updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);
  const mats = materialsFor(geo, colors, info.glow || 1.6, opts.tint, info.mesh.vc);
  const mesh = new THREE.SkinnedMesh(geo, mats);
  mesh.add(bones[0]);
  mesh.bind(skeleton);
  mesh.frustumCulled = false; mesh.castShadow = true;
  const root = new THREE.Group(); root.add(mesh);
  const props = {};
  for (const pr of info.props || []) {
    const pg = geometry(pr.mesh, name + ':' + pr.name);
    const pm = new THREE.Mesh(pg, materialsFor(pg, colors, info.glow || 1.6, null, pr.mesh.vc));
    pm.castShadow = true;
    byName[pr.bone].add(pm);
    props[pr.name] = pm;
    pm.userData.mats = pm.material;
  }
  const allMats = mats.concat(...Object.values(props).map(p => p.material));
  const pts = {};
  for (const k in info.pts) { const [bn, x, y, z] = info.pts[k]; const o = new THREE.Object3D(); o.position.set(x, y, z); byName[bn].add(o); pts[k] = o; }
  const sc = opts.scale ?? info.scale ?? 1;   // bosses carry the size the game shows them at
  if (sc !== 1) root.scale.setScalar(sc);
  return { name, root, mesh, bones: byName, list: bones, mats: allMats, props, pts, info, scale: sc, height: info.height * sc, flash: 0, flashWas: false };
}

export function setFlash(model, k, color) {
  if (k > 0) { for (const m of model.mats) { if (color) m.emissive.set(color).multiplyScalar(k); else m.emissive.setRGB(k, k * 0.9, k * 0.8); m.emissiveIntensity = 1; } model.flashWas = true; }
  else if (model.flashWas) { for (const m of model.mats) { m.emissive.copy(m.userData.e0); m.emissiveIntensity = m.userData.ei0; } model.flashWas = false; }
}
export function setOpacity(model, a) {
  for (const m of model.mats) { m.transparent = a < 1; m.opacity = a; m.depthWrite = a >= 1; }
}
