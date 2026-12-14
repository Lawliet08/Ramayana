// Ashwatthama: The Undying — game flow, screens, cinematics and the main loop.
import * as THREE from 'three';
import { renderer, scene, camera, input, pollKeys, clearPresses, initAudio, audio, setMuted, SFX, musicTick, musicSet, store, quality, setQuality, rand, lerp, TAU, share } from './engine.js';
import { S, parts, newRun, spawnPlayer, startChamber, beginBossFight, openPortal, applyBoon, boonChoices, update, clearActors, getBossInfo, lvl, stats, hurtEnemy, spawnEnemy, spawnBoss } from './combat.js';
import { buildEra, clearWorld, updateWorld, ARENA_R, LOOK } from './world.js';
import { HOWTO, ERAS, LAST_ERA, BOONS, UPGRADES, DEATH_LINES, RUN_LOST } from './story.js';
import { SCENES, PROLOGUE_SCENES, CHAPTER_SCENES } from './scenes.js';
import { playCutscene, updateCutscene, cutsceneTap, endCutscene, cutsceneOn } from './cutscene.js';
import * as UI from './ui.js';
import { makeHeroActor, tickActor } from './actors.js';

const $ = UI.$;
let state = 'title';
const meta = {
  shards: store.get('shards', 0), up: store.get('upgrades', {}), unlocked: store.get('unlocked', 0), cleared: store.get('cleared', []),
  years: store.get('years', 0), runs: store.get('runs', 0), bestDepth: store.get('bestDepth', 0), seenPrologue: store.get('seenPrologue', false), seenEra: store.get('seenEra', []), finished: store.get('finished', false), seen: store.get('seen', []),
};
function saveMeta() { for (const k in meta) store.set(k === 'up' ? 'upgrades' : k, meta[k]); }

/* ---------------- cinematics (title, story, shrine backdrops) ---------------- */
let cine = null;
function endCine() { if (!cine) return; for (const o of cine.objs) scene.remove(o); cine = null; }
function setCine(key) {
  endCine();
  clearActors();
  if (S.p) { scene.remove(S.p.h.root, S.p.blob, S.p.slash, S.p.fill); }
  const c = { key, t: 0, objs: [], world: null };
  const hero = makeHeroActor(); scene.add(hero.root); c.objs.push(hero.root); c.hero = hero;
  const worldEra = key === 'shrine' ? 3 : 0;
  c.world = buildEra(worldEra, 9);
  c.heroPos = key === 'shrine' ? new THREE.Vector3(0, 0, -ARENA_R + 0.6) : new THREE.Vector3(0, 0, 4);
  c.heroFace = key === 'shrine' ? Math.PI : 0.25;
  musicSet('calm', LOOK[worldEra].root);
  cine = c;
}
function updateCine(dt) {
  const c = cine; if (!c) return;
  c.t += dt;
  const h = c.hero, t = c.t, P = c.heroPos;
  h.root.position.copy(P); h.root.rotation.y = c.heroFace;
  h.an.play('tiredIdle', { fade: 0.3 });
  tickActor(h, dt);
  h.wound.light.intensity = 2 + Math.sin(t * 3); h.wound.glow.scale.setScalar(0.3 + Math.sin(t * 3) * 0.05);
  if (c.key === 'title') { camera.position.set(Math.sin(t * 0.08) * 7, 2.2 + Math.sin(t * 0.2) * 0.3, P.z + 7.5); camera.lookAt(0, 1.8, P.z - 1); }
  else { const a = 0.4 + Math.sin(t * 0.1) * 0.5; camera.position.set(Math.sin(a) * 9, 4.5, P.z + Math.cos(a) * 9); camera.lookAt(0, 1.6, P.z - 1.5); }
  updateWorld(c.world, dt, t, P, parts);
  parts.update(dt);
}

/* ---------------- cutscenes ---------------- */
let chain = null;
function playScenes(ids, onDone) {
  ids = (ids || []).filter(id => SCENES[id]);
  if (!ids.length) { onDone(); return; }
  endCine(); clearActors();
  if (S.p) scene.remove(S.p.h.root, S.p.blob, S.p.slash, S.p.fill);
  state = 'story';
  chain = { ids, i: 0, onDone };
  const step = () => {
    if (!chain) return;
    const id = chain.ids[chain.i++];
    if (!id) { const f = chain.onDone; chain = null; f(); return; }
    if (!meta.seen.includes(id)) { meta.seen.push(id); saveMeta(); }
    playCutscene(SCENES[id], step);
  };
  step();
}
function skipScenes() { if (!chain) return; const f = chain.onDone; chain = null; endCutscene(false); f(); }
const unseen = ids => (ids || []).filter(id => !meta.seen.includes(id));
$('story').addEventListener('pointerdown', e => { if (e.target.id === 'skip') return; initAudio(); cutsceneTap(); });
$('skip').addEventListener('pointerdown', e => { e.stopPropagation(); skipScenes(); });

/* ---------------- title & shrine ---------------- */
function toTitle() {
  state = 'title'; setCine('title'); UI.showOnly('title');
  $('btnSound').textContent = audio.muted ? 'Sound: off' : 'Sound: on';
  $('btnQuality').textContent = 'Graphics: ' + (quality === 'high' ? 'high' : 'fast');
}
$('btnPlay').addEventListener('click', () => {
  initAudio(); SFX.ui();
  if (!meta.seenPrologue) playScenes(PROLOGUE_SCENES, () => { meta.seenPrologue = true; saveMeta(); showHowto(toShrine); });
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
  if (!endless && !meta.seenEra.includes(era)) { meta.seenEra.push(era); saveMeta(); playScenes(CHAPTER_SCENES[era].intro, go); }
  else go();
}
function onEvent(type, arg) {
  if (type === 'cleared') {
    const heal = 8 * (meta.up.heal || 0); if (heal) { S.p.hp = Math.min(S.p.maxHp, S.p.hp + heal); }
    showBoons();
  } else if (type === 'portal') {
    UI.fade(true, 350).then(() => {
      if (S.run.endless) { S.run.depth++; S.run.era = Math.floor(S.run.depth / 5) % ERAS.length; } else S.run.chamber++;
      const pre = !S.run.endless && S.run.chamber === 4 ? unseen(CHAPTER_SCENES[S.run.era].boss) : [];
      const go = () => { if (S.p) scene.add(S.p.h.root, S.p.blob, S.p.slash, S.p.fill); startChamber(); UI.resetHud(); state = 'play'; UI.showOnly('hud'); UI.fade(false, 400); };
      if (pre.length) { UI.fade(false, 0); playScenes(pre, go); } else go();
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
  meta.unlocked = Math.max(meta.unlocked, Math.min(LAST_ERA, era + 1));
  saveMeta();
  $('vtitle').textContent = `Shard ${era + 1} of 4 reclaimed`;
  $('vtext').textContent = ERAS[era].shardLine;
  $('vstats').innerHTML = `<div><b>${S.run.wounds}</b><small>wounds</small></div><div><b>${S.run.kills}</b><small>foes</small></div><div><b>💎 ${S.run.shards}</b><small>shards</small></div><div><b>${Object.keys(S.run.boons).length}</b><small>blessings</small></div>`;
  lastShare = `I defeated ${ERAS[era].boss.name}, ${ERAS[era].boss.title}, with ${S.run.wounds} wound${S.run.wounds === 1 ? '' : 's'} and reclaimed shard ${era + 1} of the Mani. Ashwatthama: The Undying. #Ashwatthama #TheUndying`;
  $('btnVContinue').textContent = era === LAST_ERA && !meta.finished ? 'The end of the curse' : unseen(CHAPTER_SCENES[era].outro).length ? 'Continue the story' : 'Return to the shrine';
  UI.showOnly('victory');
}
$('btnVContinue').addEventListener('click', () => {
  SFX.ui();
  clearActors();
  if (S.run.era === LAST_ERA && !meta.finished) { meta.finished = true; saveMeta(); playScenes(CHAPTER_SCENES[LAST_ERA].outro, () => { UI.toast('Endless Wandering unlocked', 2600); toShrine(); }); }
  else playScenes(unseen(CHAPTER_SCENES[S.run.era].outro), toShrine);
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
window.addEventListener('keydown', e => { initAudio(); if (e.code === 'Escape' || e.code === 'KeyP') { if (state === 'play') pause(); else if (state === 'pause') resume(); } if ((e.code === 'Enter' || e.code === 'Space') && state === 'story') cutsceneTap(); });

/* ---------------- Android hooks ---------------- */
window.onAndroidBack = () => {
  if (state === 'play') { pause(); return true; }
  if (state === 'pause') { resume(); return true; }
  if (state === 'story') { cutsceneTap(); return true; }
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
  } else if (cutsceneOn()) updateCutscene(rdt);
  else if (cine) updateCine(rdt);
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
  get state() { return state; }, S, meta, startRun, toShrine, toTitle, playScenes, pause, resume, onEvent, get fps() { return fps; },
  god(v = true) { S.god = v; }, killAll() { for (const e of S.enemies) if (!e.dead && e.state !== 'spawn' && e.state !== 'intro') hurtEnemy(e, e.hp + 1, {}); },
  setCine, SCENES, ERAS, input, cutsceneTap, spawnEnemy, spawnBoss,
};
