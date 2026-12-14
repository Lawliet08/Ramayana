// Ashwatthama: The Undying — game flow, screens, cinematics and the main loop.
import * as THREE from 'three';
import { renderer, scene, camera, input, pollKeys, clearPresses, initAudio, audio, setMuted, SFX, musicTick, musicSet, store, quality, setQuality, rand, lerp, TAU, share } from './engine.js';
import { S, parts, newRun, spawnPlayer, startChamber, beginBossFight, openPortal, applyBoon, boonChoices, update, clearActors, getBossInfo, lvl, stats, hurtEnemy } from './combat.js';
import { buildEra, clearWorld, updateWorld, ARENA_R, LOOK } from './world.js';
import { makeHero, makeHumanoid, makeBoss, animate, glowSprite, mesh, G } from './models.js';
import { PROLOGUE, HOWTO, ERAS, ENDING, BOONS, UPGRADES, DEATH_LINES, RUN_LOST } from './story.js';
import * as UI from './ui.js';
import { makeHeroActor, tickActor } from './actors.js';

const $ = UI.$;
let state = 'title';
const meta = {
  shards: store.get('shards', 0), up: store.get('upgrades', {}), unlocked: store.get('unlocked', 0), cleared: store.get('cleared', []),
  years: store.get('years', 0), runs: store.get('runs', 0), bestDepth: store.get('bestDepth', 0), seenPrologue: store.get('seenPrologue', false), seenEra: store.get('seenEra', []), finished: store.get('finished', false),
};
function saveMeta() { for (const k in meta) store.set(k === 'up' ? 'upgrades' : k, meta[k]); }

/* ---------------- cinematics (title, story, shrine backdrops) ---------------- */
let cine = null;
function endCine() { if (!cine) return; for (const o of cine.objs) scene.remove(o); cine = null; }
function setCine(key, eraForIntro) {
  endCine();
  clearActors();
  if (S.p) { scene.remove(S.p.h.root, S.p.blob, S.p.slash, S.p.fill); }
  const c = { key, t: 0, objs: [], world: null };
  const add = o => { scene.add(o); c.objs.push(o); return o; };
  const hero = makeHeroActor(); add(hero.root); c.hero = hero;
  const worldEra = { pyre: 0, title: 0, shards: 0, light: 1, hero: 1, shrine: 1, kali: 3, gem: 3, intro: eraForIntro ?? 0 }[key] ?? 0;
  c.world = buildEra(worldEra, 9);
  c.heroPos = new THREE.Vector3(0, 0, 3); c.heroFace = Math.PI; c.heroMove = 0;
  if (key === 'light') {
    const k = makeHumanoid({ skin: '#4a6ac8', cloth: '#e8b020', cloth2: '#c08010', crown: '#ffd040', hair: 'long', sash: '#e8e0c0', eyes: '#201810', scale: 1.05, garland: true });
    // peacock feather
    const f = mesh(G.box(0.05, 0.4, 0.02), new THREE.MeshBasicMaterial({ color: '#20a080' }), 0.08, 0.42, -0.05, k.head); f.rotation.z = -0.3;
    const eye = mesh(G.ico(0.06, 0), new THREE.MeshBasicMaterial({ color: '#2040c0' }), 0, 0.18, 0, f);
    k.root.position.set(0, 0, -1.5); add(k.root); c.krishna = k;
    const halo = glowSprite('#ffe8a0', 7, 0.9); halo.position.set(0, 1.6, -1.8); add(halo); c.halo = halo;
    const l = new THREE.PointLight('#ffe0a0', 25, 14, 1.5); l.position.set(0, 2, -0.5); add(l);
    c.heroPos.set(0, 0, 2.2); c.heroFace = Math.PI;
  }
  if (key === 'shards') { c.shards = [0, 1, 2, 3].map(i => { const g = glowSprite('#ff6a3a', 1.2, 1); add(g); return g; }); }
  if (key === 'kali' || (key === 'intro' && eraForIntro === 3)) {
    const k = makeBoss('kali'); k.root.position.set(0, 1, -(ARENA_R + 2)); k.root.scale.multiplyScalar(1.2); add(k.root); c.villain = k;
  } else if (key === 'intro') {
    const k = makeBoss(ERAS[eraForIntro].boss.type); k.root.position.set(0, 0, -ARENA_R + 3); add(k.root); c.villain = k;
    if (k.isStorm) k.root.position.y = 1;
  }
  if (key === 'gem') { const g = glowSprite('#ff7a3a', 1.6, 1); add(g); c.gem = g; c.heroPos.set(0, 0, 0); }
  if (key === 'shrine') { c.heroPos.set(0, 0, -ARENA_R + 0.6); c.heroFace = Math.PI; }
  if (key === 'hero') { c.heroMove = 0.55; }
  if (key === 'title') { c.heroPos.set(0, 0, 4); c.heroFace = 0.25; }
  musicSet(key === 'title' || key === 'shrine' ? 'calm' : 'calm', LOOK[worldEra].root);
  cine = c;
}
function updateCine(dt) {
  const c = cine; if (!c) return;
  c.t += dt;
  const h = c.hero, t = c.t;
  if (c.key === 'hero') { c.heroPos.x = ((t * 1.3) % 24) - 12; c.heroPos.z = 2; c.heroFace = Math.PI / 2; }
  h.root.position.copy(c.heroPos); h.root.rotation.y = c.heroFace;
  h.an.play(c.key === 'gem' ? 'hold' : c.heroMove > 0 ? 'tiredWalk' : c.key === 'title' || c.key === 'shrine' ? 'tiredIdle' : 'idle', { fade: 0.3 });
  tickActor(h, dt);
  h.wound.light.intensity = 2 + Math.sin(t * 3); h.wound.glow.scale.setScalar(0.3 + Math.sin(t * 3) * 0.05);
  if (c.krishna) { c.krishna.root.rotation.y = 0; animate(c.krishna, { t: t * 0.6, move: 0 }); c.halo.material.opacity = 0.75 + Math.sin(t * 2) * 0.15; }
  if (c.villain) { if (c.villain.isStorm) { c.villain.body.position.y = 3 + Math.sin(t) * 0.3; } else animate(c.villain, { t, move: 0, float: c.villain.spec.legs === false }); }
  if (c.shards) c.shards.forEach((g, i) => { const a = i * TAU / 4 + t * 0.4; const k = Math.min(1, t / 4); g.position.set(Math.cos(a) * (0.3 + k * 8), 2 + k * 10 + Math.sin(t + i), 2 + Math.sin(a) * (0.3 + k * 8)); });
  if (c.gem) { c.gem.position.set(c.heroPos.x, 1.35, c.heroPos.z + 0.45); c.gem.scale.setScalar(1.4 + Math.sin(t * 4) * 0.2); }
  // camera
  const P = c.heroPos;
  if (c.key === 'title') { camera.position.set(Math.sin(t * 0.08) * 7, 2.2 + Math.sin(t * 0.2) * 0.3, P.z + 7.5); camera.lookAt(0, 1.8, P.z - 1); }
  else if (c.key === 'shrine') { const a = 0.4 + Math.sin(t * 0.1) * 0.5; camera.position.set(Math.sin(a) * 9, 4.5, P.z + Math.cos(a) * 9); camera.lookAt(0, 1.6, P.z - 1.5); }
  else if (c.key === 'light') { camera.position.set(2.4 + Math.sin(t * 0.2) * 0.5, 1.7, 5.2); camera.lookAt(-0.3, 1.45, 0); }
  else if (c.key === 'shards') { camera.position.set(0, 1.5, 11); camera.lookAt(0, 3 + Math.min(1, t / 4) * 4, 0); }
  else if (c.key === 'kali') { camera.position.set(Math.sin(t * 0.1) * 4, 2, -ARENA_R + 6); camera.lookAt(0, 4, -ARENA_R - 2); }
  else if (c.key === 'hero') { camera.position.set(c.heroPos.x - 1, 1.8, 8); camera.lookAt(c.heroPos.x + 1, 1.3, 1); }
  else if (c.key === 'gem') { const a = t * 0.15; camera.position.set(Math.sin(a) * 3.5, 1.9, Math.cos(a) * 3.5); camera.lookAt(0, 1.4, 0); }
  else if (c.key === 'intro') { const a = t * 0.12; camera.position.set(Math.sin(a) * 9, 4 + Math.sin(t * 0.3), Math.cos(a) * 9 + 3); camera.lookAt(0, 1.5, -2); }
  else { const a = t * 0.15; camera.position.set(Math.sin(a) * 6 + P.x, 2.4, Math.cos(a) * 6 + P.z); camera.lookAt(P.x, 1.4, P.z); }
  updateWorld(c.world, dt, t, P, parts);
  parts.update(dt);
}

/* ---------------- story pages ---------------- */
let story = null;
function playStory(pages, onDone, title, introEra) {
  story = { pages, i: -1, onDone, title, typed: 0, introEra };
  state = 'story'; UI.showOnly('story');
  $('storytitle').textContent = title || '';
  nextPage();
}
function nextPage() {
  story.i++;
  if (story.i >= story.pages.length) { const f = story.onDone; story = null; f(); return; }
  const pg = story.pages[story.i];
  if (!cine || cine.key !== (pg.cam || 'intro') || (pg.cam === undefined && cine.eraIntro !== story.introEra)) { setCine(pg.cam || 'intro', story.introEra); cine.eraIntro = story.introEra; }
  $('speaker').textContent = pg.speaker || ''; $('speaker').style.display = pg.speaker ? '' : 'none';
  story.typed = 0; story.full = pg.text; $('storytext').textContent = '';
  $('storydots').textContent = story.pages.map((_, i) => i === story.i ? '●' : '○').join(' ');
  SFX.ui();
}
function storyTap() {
  if (!story) return;
  if (story.typed < story.full.length) { story.typed = story.full.length; $('storytext').textContent = story.full; return; }
  nextPage();
}
$('story').addEventListener('pointerdown', e => { if (e.target.id === 'skip') return; initAudio(); storyTap(); });
$('skip').addEventListener('pointerdown', e => { e.stopPropagation(); if (!story) return; const f = story.onDone; story = null; f(); });

/* ---------------- title & shrine ---------------- */
function toTitle() {
  state = 'title'; setCine('title'); UI.showOnly('title');
  $('btnSound').textContent = audio.muted ? 'Sound: off' : 'Sound: on';
  $('btnQuality').textContent = 'Graphics: ' + (quality === 'high' ? 'high' : 'fast');
}
$('btnPlay').addEventListener('click', () => {
  initAudio(); SFX.ui();
  if (!meta.seenPrologue) playStory(PROLOGUE, () => { meta.seenPrologue = true; saveMeta(); showHowto(toShrine); }, 'Prologue · The Curse');
  else toShrine();
});
$('btnSound').addEventListener('click', () => { initAudio(); setMuted(!audio.muted); $('btnSound').textContent = audio.muted ? 'Sound: off' : 'Sound: on'; });
$('btnQuality').addEventListener('click', () => { setQuality(quality === 'high' ? 'low' : 'high'); location.reload(); });
function showHowto(next) { $('howtotext').textContent = HOWTO; UI.showOnly('controls'); state = 'howto'; $('controls').onclick = () => { SFX.ui(); next(); }; }

function toShrine() {
  state = 'shrine'; setCine('shrine'); UI.showOnly('shrine'); renderShrine();
  musicSet('calm', 55);
}
function renderShrine() {
  $('mshards').textContent = meta.shards;
  $('myears').textContent = meta.years.toLocaleString('en-IN');
  $('mruns').textContent = meta.runs;
  const eras = $('eras'); eras.innerHTML = '';
  ERAS.forEach((er, i) => {
    const open = i <= meta.unlocked, done = meta.cleared.includes(i);
    const b = UI.el('button', 'era' + (open ? '' : ' locked') + (done ? ' done' : ''), `<b>${open ? er.name : '???'}</b><small>${open ? er.sub : 'Reclaim the previous shard'}</small>${done ? '<i>💎 shard reclaimed</i>' : ''}`);
    b.style.setProperty('--c', LOOK[i].sky[2]);
    if (open) b.onclick = () => { SFX.ui(); startRun(i, false); };
    eras.appendChild(b);
  });
  const en = UI.el('button', 'era endless' + (meta.finished ? '' : ' locked'), `<b>${meta.finished ? 'Endless Wandering' : '???'}</b><small>${meta.finished ? 'Best: chamber ' + meta.bestDepth : 'Reclaim all four shards'}</small>`);
  if (meta.finished) en.onclick = () => { SFX.ui(); startRun(0, true); };
  eras.appendChild(en);
  const ups = $('upgrades'); ups.innerHTML = '';
  for (const u of UPGRADES) {
    const l = meta.up[u.key] || 0, max = l >= u.max, cost = u.cost(l);
    const row = UI.el('div', 'up', `<div><b>${u.name}</b> <span class="lv">${'◆'.repeat(l)}${'◇'.repeat(u.max - l)}</span><small>${u.desc}</small></div>`);
    const btn = UI.el('button', 'buy' + (max ? ' max' : meta.shards >= cost ? '' : ' poor'), max ? 'MAX' : `💎 ${cost}`);
    if (!max) btn.onclick = () => { if (meta.shards < cost) { UI.toast('Not enough shards'); return; } meta.shards -= cost; meta.up[u.key] = l + 1; saveMeta(); SFX.boon(); renderShrine(); };
    row.appendChild(btn); ups.appendChild(row);
  }
}
$('btnShrineBack').addEventListener('click', () => { SFX.ui(); toTitle(); });

/* ---------------- runs ---------------- */
function startRun(era, endless) {
  newRun(era, endless);
  S.run.up = meta.up;
  const go = () => {
    endCine();
    spawnPlayer();
    S.onEvent = onEvent;
    startChamber();
    UI.resetHud(); state = 'play'; UI.showOnly('hud');
    UI.banner(endless ? 'Endless Wandering' : ERAS[era].name, endless ? 'How far can the undying walk?' : ERAS[era].sub, 2600, 'era');
  };
  if (!endless && !meta.seenEra.includes(era)) { meta.seenEra.push(era); saveMeta(); playStory(ERAS[era].intro, go, `${ERAS[era].name} · ${ERAS[era].sub}`, era); }
  else go();
}
function onEvent(type, arg) {
  if (type === 'cleared') {
    const heal = 8 * (meta.up.heal || 0); if (heal) { S.p.hp = Math.min(S.p.maxHp, S.p.hp + heal); }
    showBoons();
  } else if (type === 'portal') {
    UI.fade(true, 350).then(() => {
      if (S.run.endless) S.run.depth++; else S.run.chamber++;
      startChamber(); UI.fade(false, 400);
    });
  } else if (type === 'bossintro') {
    UI.banner(arg.name, arg.title, 2600, 'boss');
    SFX.roar();
    setTimeout(() => { if (state === 'play' || state === 'pause') beginBossFight(); }, 2600);
  } else if (type === 'bossdown') {
    setTimeout(eraCleared, 2600);
  } else if (type === 'wound') {
    const w = $('wound');
    $('woundtitle').textContent = arg >= 4 ? 'The fourth wound' : `Wound ${arg} of 4`;
    $('woundline').textContent = arg >= 4 ? 'He cannot hold himself together any longer.' : DEATH_LINES[(arg - 1) % DEATH_LINES.length];
    w.classList.add('on'); setTimeout(() => w.classList.remove('on'), 1500);
  } else if (type === 'runover') {
    setTimeout(runOver, 600);
  }
}
function showBoons() {
  state = 'boon'; UI.setOn('boon', true);
  const choices = boonChoices();
  const box = $('booncards'); box.innerHTML = '';
  for (const b of choices) {
    const l = lvl(b.key);
    const card = UI.el('button', 'card' + (b.astra ? ' astra' : ''), `<div class="ic">${b.icon}</div><b>${b.name}</b><span class="lv">${l ? 'Level ' + (l + 1) : b.astra ? 'Astra' : 'New'}</span><p>${b.desc(l + 1)}</p><small>${b.lore}</small>`);
    card.onclick = () => { applyBoon(b.key); UI.setOn('boon', false); state = 'play'; openPortal(); UI.toast('Walk into the light to go on'); };
    box.appendChild(card);
  }
  const rr = $('reroll'); rr.textContent = `Reroll (${S.run.rerolls})`; rr.disabled = S.run.rerolls <= 0;
  rr.onclick = () => { if (S.run.rerolls <= 0) return; S.run.rerolls--; SFX.ui(); showBoons(); };
  const owned = Object.entries(S.run.boons).map(([k, v]) => { const b = BOONS.find(x => x.key === k); return `<span>${b.icon} ${b.name}${v > 1 ? ' ' + v : ''}</span>`; }).join('');
  $('owned').innerHTML = owned || '<span>No blessings yet</span>';
}
function bank() {
  meta.shards += S.run.shards; meta.runs++;
  const yrs = Math.round(rand(40, 130));
  meta.years += yrs;
  if (S.run.endless) meta.bestDepth = Math.max(meta.bestDepth, S.run.depth + 1);
  saveMeta();
  return yrs;
}
let lastShare = '';
function runOver() {
  state = 'runover'; musicSet('calm');
  const yrs = bank();
  const where = S.run.endless ? `Endless chamber ${S.run.depth + 1}` : `${ERAS[S.run.era].name}, ${S.run.chamber >= 4 ? 'the guardian' : 'chamber ' + (S.run.chamber + 1)}`;
  $('rotext').textContent = RUN_LOST[Math.floor(Math.random() * RUN_LOST.length)];
  $('rostats').innerHTML = `<div><b>${where}</b><small>reached</small></div><div><b>${S.run.kills}</b><small>foes</small></div><div><b>💎 ${S.run.shards}</b><small>shards kept</small></div><div><b>+${yrs}</b><small>years wandered</small></div>`;
  $('rototal').textContent = `${meta.years.toLocaleString('en-IN')} of 3,000 years wandered`;
  lastShare = `I've wandered ${meta.years.toLocaleString('en-IN')} years as Ashwatthama, the Undying. Four wounds took me down at ${where}. Can you break the curse? #Ashwatthama #TheUndying`;
  UI.showOnly('runover');
}
function eraCleared() {
  if (S.run.endless) { S.phase = 'cleared'; onEvent('cleared'); return; }
  state = 'victory'; musicSet('calm'); SFX.shard();
  const era = S.run.era;
  const yrs = bank();
  if (!meta.cleared.includes(era)) meta.cleared.push(era);
  meta.unlocked = Math.max(meta.unlocked, Math.min(3, era + 1));
  saveMeta();
  $('vtitle').textContent = `Shard ${era + 1} of 4 reclaimed`;
  $('vtext').textContent = ERAS[era].shardLine;
  $('vstats').innerHTML = `<div><b>${S.run.wounds}</b><small>wounds</small></div><div><b>${S.run.kills}</b><small>foes</small></div><div><b>💎 ${S.run.shards}</b><small>shards</small></div><div><b>${Object.keys(S.run.boons).length}</b><small>blessings</small></div>`;
  lastShare = `I defeated ${ERAS[era].boss.name}, ${ERAS[era].boss.title}, with ${S.run.wounds} wound${S.run.wounds === 1 ? '' : 's'} and reclaimed shard ${era + 1} of the Mani. Ashwatthama: The Undying. #Ashwatthama #TheUndying`;
  $('btnVContinue').textContent = era === 3 && !meta.finished ? 'The end of the curse' : 'Return to the shrine';
  UI.showOnly('victory');
}
$('btnVContinue').addEventListener('click', () => {
  SFX.ui();
  if (S.run.era === 3 && !meta.finished) { meta.finished = true; saveMeta(); clearActors(); playStory(ENDING, () => { UI.toast('Endless Wandering unlocked', 2600); toShrine(); }, 'Epilogue · The Way Home'); }
  else { clearActors(); toShrine(); }
});
$('btnRORise').addEventListener('click', () => { SFX.ui(); clearActors(); toShrine(); });
for (const id of ['btnROShare', 'btnVShare']) $(id).addEventListener('click', () => { const r = share(lastShare); if (r === 'copied') UI.toast('Copied to clipboard'); });

/* ---------------- pause ---------------- */
function pause() { if (state !== 'play') return; state = 'pause'; UI.setOn('pause', true); $('pSound').textContent = audio.muted ? 'Sound: off' : 'Sound: on'; renderPauseBoons(); }
function resume() { if (state !== 'pause') return; state = 'play'; UI.setOn('pause', false); }
function renderPauseBoons() { $('pboons').innerHTML = Object.entries(S.run.boons).map(([k, v]) => { const b = BOONS.find(x => x.key === k); return `<div>${b.icon} <b>${b.name}${v > 1 ? ' ' + v : ''}</b> <small>${b.desc(v)}</small></div>`; }).join('') || '<small>No blessings yet</small>'; }
$('btnPause').addEventListener('pointerdown', e => { e.stopPropagation(); pause(); });
$('pResume').addEventListener('click', resume);
$('pSound').addEventListener('click', () => { setMuted(!audio.muted); $('pSound').textContent = audio.muted ? 'Sound: off' : 'Sound: on'; });
$('pQuit').addEventListener('click', () => { UI.setOn('pause', false); runOver(); });

/* ---------------- touch controls ---------------- */
const stickEl = $('stick'), knob = $('knob');
const zone = $('touchzone');
zone.addEventListener('pointerdown', e => {
  initAudio();
  if (input.stick) return;
  input.usingTouch = true;
  input.stick = { id: e.pointerId, ox: e.clientX, oy: e.clientY };
  try { zone.setPointerCapture(e.pointerId); } catch (er) { }
  stickEl.style.left = e.clientX + 'px'; stickEl.style.top = e.clientY + 'px'; stickEl.classList.add('on'); knob.style.transform = 'translate(-50%,-50%)';
});
zone.addEventListener('pointermove', e => {
  const s = input.stick; if (!s || s.id !== e.pointerId) return;
  let dx = e.clientX - s.ox, dy = e.clientY - s.oy; const max = 55, d = Math.hypot(dx, dy);
  if (d > max) { s.ox += dx / d * (d - max); s.oy += dy / d * (d - max); stickEl.style.left = s.ox + 'px'; stickEl.style.top = s.oy + 'px'; dx = e.clientX - s.ox; dy = e.clientY - s.oy; }
  const m = Math.min(1, d / max);
  input.mx = d > 6 ? dx / Math.max(d, 1) * m : 0; input.my = d > 6 ? dy / Math.max(d, 1) * m : 0;
  knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
});
const endStick = e => { const s = input.stick; if (!s || s.id !== e.pointerId) return; input.stick = null; input.mx = input.my = 0; stickEl.classList.remove('on'); };
zone.addEventListener('pointerup', endStick); zone.addEventListener('pointercancel', endStick);
function holdBtn(id, down, up) {
  const b = $(id);
  b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); initAudio(); input.usingTouch = true; b.classList.add('down'); down(); try { b.setPointerCapture(e.pointerId); } catch (er) { } });
  const u = e => { b.classList.remove('down'); if (up) up(); };
  b.addEventListener('pointerup', u); b.addEventListener('pointercancel', u);
}
holdBtn('btnAtk', () => { input.attack = true; input.attackPressed = true; }, () => { input.attack = false; });
holdBtn('btnDash', () => { input.dashPressed = true; });
holdBtn('btnAstra', () => { input.astraPressed = true; });
document.addEventListener('contextmenu', e => e.preventDefault());
window.addEventListener('keydown', e => { initAudio(); if (e.code === 'Escape' || e.code === 'KeyP') { if (state === 'play') pause(); else if (state === 'pause') resume(); } if ((e.code === 'Enter' || e.code === 'Space') && state === 'story') storyTap(); });

/* ---------------- Android hooks ---------------- */
window.onAndroidBack = () => {
  if (state === 'play') { pause(); return true; }
  if (state === 'pause') { resume(); return true; }
  if (state === 'story') { storyTap(); return true; }
  if (state === 'shrine') { toTitle(); return true; }
  if (state === 'title') return false;
  return true;
};
window.onAndroidPause = () => { pause(); if (audio.ctx) audio.ctx.suspend(); };
window.onAndroidResume = () => { if (audio.ctx) audio.ctx.resume(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) window.onAndroidPause(); else window.onAndroidResume(); });

/* ---------------- main loop ---------------- */
let last = performance.now(), fpsAcc = 0, fpsN = 0, fps = 60;
function loop(now) {
  const rdt = Math.min(0.05, (now - last) / 1000); last = now;
  fpsAcc += rdt; fpsN++; if (fpsAcc > 1) { fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; }
  pollKeys();
  if (state === 'play' || state === 'boon' && false) {
    update(rdt);
    UI.hud(S.p, S.run, getBossInfo());
  } else if (state === 'boon' || state === 'pause' || state === 'victory' || state === 'runover') {
    // world frozen behind the overlay; keep ambient particles alive
    parts.update(rdt * 0.2);
  } else if (cine) updateCine(rdt);
  if (story && story.typed < story.full.length) { story.typed = Math.min(story.full.length, story.typed + rdt * 55); $('storytext').textContent = story.full.slice(0, Math.floor(story.typed)); }
  UI.updateFloats(rdt);
  musicTick();
  renderer.render(scene, camera);
  clearPresses();
  requestAnimationFrame(loop);
}
toTitle();
requestAnimationFrame(loop);

/* ---------------- test hook ---------------- */
window.__undying = {
  get state() { return state; }, S, meta, startRun, toShrine, toTitle, playStory, pause, resume, onEvent, get fps() { return fps; },
  god(v = true) { S.god = v; }, killAll() { for (const e of S.enemies) if (!e.dead && e.state !== 'spawn' && e.state !== 'intro') hurtEnemy(e, e.hp + 1, {}); },
  setCine, PROLOGUE, ENDING, ERAS, input,
};
