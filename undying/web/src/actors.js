// Skinned characters from the Blender pack, wrapped with an Animator and the bits
// gameplay and cutscenes need (hit flash, the hero's glowing wound).
import * as THREE from 'three';
import { makeModel, setFlash, setOpacity } from './assets.js';
import { Animator } from './anim.js';
import { glowSprite } from './models.js';

export function makeActor(name, o = {}) {
  const m = makeModel(name, o);
  const an = new Animator(m);
  if (o.hunch) an.layers.hunch = o.hunch;
  const a = { name, m, an, root: m.root, mats: m.mats, bones: m.bones, pts: m.pts, props: m.props, height: m.height, flash: 0, flashColor: null, isActor: true };
  an.update(0);
  return a;
}

// The hero: the wound in his brow carries a halo and a small light that grow with every wound.
export function makeHeroActor(name = 'ash') {
  const a = makeActor(name);
  const brow = a.pts.brow;
  const glow = glowSprite('#ff6a2a', 0.3, 0.85); glow.position.set(0, -0.005, 0.03); brow.add(glow);
  const light = new THREE.PointLight('#ff4a2a', 2, 5, 2); light.position.set(0, 0.35, 0.7); brow.add(light);   // out in front, so it lights the ground more than his face
  a.wound = { glow, light };
  return a;
}

// An enemy or boss from the pack, with the handle combat expects of the old procedural bodies:
// root, spec.scale (size relative to the old 1.95 m humanoid, for collision and effects), mats, flash, body (where the aura hangs).
export function makeFoeActor(name, o = {}) {
  const a = makeActor(name, o);
  const info = a.m.info;
  a.spec = { scale: a.height / 1.95, legs: !info.floats, hunch: info.hunch || 0 };
  a.body = a.bones.chest;
  a.floats = !!info.floats;
  a.isFoe = true;
  if (info.hunch) a.an.layers.hunch = info.hunch;
  return a;
}

export function tickActor(a, dt) {
  a.an.update(dt);
  setFlash(a.m, a.flash, a.flashColor);
}
export function actorOpacity(a, k) { setOpacity(a.m, k); }
