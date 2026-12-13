// Dev-only model/animation viewer used for screenshots: node tools/shot.js
import * as THREE from 'three';
import { makeModel, modelNames, rim } from '../src/assets.js';
import { Animator, CLIPS } from '../src/anim.js';

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.3;
renderer.shadowMap.enabled = true;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#2a1a1a');
scene.add(new THREE.HemisphereLight('#ffd8b8', '#4a3020', 1.6));
const sun = new THREE.DirectionalLight('#ffd0a0', 2.2); sun.position.set(-4, 8, 6); sun.castShadow = true; scene.add(sun);
scene.add(new THREE.AmbientLight('#ffffff', 0.3));
const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshLambertMaterial({ color: '#5a4434' })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
let actors = [];
window.names = modelNames();
window.clips = Object.keys(CLIPS);
window.show = function (o) {
  for (const a of actors) scene.remove(a.m.root);
  actors = [];
  const W = o.w || 1200, Hh = o.h || 700;
  renderer.setSize(W, Hh, false); camera.aspect = W / Hh; camera.updateProjectionMatrix();
  const items = o.items;
  const gap = o.gap || 1.2;
  items.forEach((it, i) => {
    const m = makeModel(it.model, { scale: it.scale || 1 });
    const an = new Animator(m);
    if (it.hunch) an.layers.hunch = it.hunch;
    const x = (i - (items.length - 1) / 2) * gap;
    m.root.position.set(x, 0, 0); m.root.rotation.y = it.rot ?? 0;
    scene.add(m.root);
    if (it.clip) { const a = an.play(it.clip, { fade: 0 }); a.time = (it.t || 0) * a.getClip().duration; an.update(0); an.update(0.0001); }
    else an.update(0);
    actors.push({ m, an });
  });
  const cy = o.cy ?? 0.95;
  camera.position.set(o.cx ?? 0, o.camY ?? 1.2, o.dist ?? (items.length * gap * 1.1 + 2));
  camera.lookAt(o.cx ?? 0, cy, 0);
  if (o.cam) { camera.position.set(...o.cam); camera.lookAt(...o.look); }
  rim.value.set(o.rim || '#ff9a60');
  renderer.render(scene, camera);
  return true;
};
window.ready = true;
