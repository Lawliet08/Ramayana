/* Samudra Manthan: rhythm engine, stage events, story, codex and menus.
   Loaded after core.js, lore.js and art.js, which share this global scope. */
'use strict';

/* ---------------- chart generation ---------------- */
const PATTERNS = {
  alt4: { len: 4, ev: [[0, 'a'], [1, 'b'], [2, 'a'], [3, 'b']] },
  alt3: { len: 4, ev: [[0, 'a'], [1, 'b'], [2, 'a']] },
  eighths: { len: 4, ev: [[0, 'a'], [0.5, 'b'], [1, 'a'], [1.5, 'b'], [2, 'a'], [3, 'b']] },
  hold: { len: 4, ev: [[0, 'a', 'hold', 2], [1, 'b'], [2, 'b'], [3, 'a']] },
  double: { len: 4, ev: [[0, 'a'], [1, 'b'], [2, 'both'], [3, 'a']] },
  poison: { len: 4, ev: [[0, 'a'], [1, 'b'], [2, 'a', 'poison'], [3, 'b']] },
  gallop: { len: 4, ev: [[0, 'a'], [0.5, 'a'], [1, 'b'], [2, 'b'], [2.5, 'b'], [3, 'a']] }
};
const INTRO_BEATS = 8;
function makeChart(si) {
  const st = STAGES[si], spb = 60 / st.bpm, R = rng(st.seed);
  const motif = []; for (let i = 0; i < 16; i++) motif.push(Math.floor(R() * 6));
  const notes = [], end = st.beats - 4;
  let b = INTRO_BEATS;
  while (b + 4 <= end) {
    const prog = (b - INTRO_BEATS) / (end - INTRO_BEATS);
    const w = Object.assign({}, st.patterns);
    if (st.halahala) w.poison = (prog > 0.25 && prog < 0.6) ? 8 : 1.5;
    if (prog < 0.12) { delete w.hold; delete w.poison; delete w.gallop; delete w.double; }
    let total = 0; for (const k in w) total += w[k];
    let r = R() * total, name = 'alt4';
    for (const k in w) { r -= w[k]; if (r <= 0) { name = k; break; } }
    const pat = PATTERNS[name], a = R() < 0.5 ? 0 : 1;
    for (const e of pat.ev) {
      if (easy && e[0] % 1 !== 0) continue;
      const beat = b + e[0];
      const lanes = e[1] === 'both' ? (easy ? [a] : [0, 1]) : [e[1] === 'a' ? a : 1 - a];
      for (const lane of lanes) {
        const n = { t: beat * spb, beat, lane, kind: e[2] || 'tap', p: motif[(Math.floor(beat * 2) + lane * 5) % motif.length], done: false };
        if (n.kind === 'hold') n.end = (beat + e[3]) * spb;
        notes.push(n);
      }
    }
    b += pat.len;
  }
  notes.sort((x, y) => x.t - y.t);
  return { notes, spb, lastT: st.beats * spb };
}

/* ---------------- state ---------------- */
let state = 'title';   // title, select, story, play, pause, results, over, codex
let stateT = 0, stageIdx = 0;
let storyPages = [], storyPage = 0, storyNext = null, storyTitle = '';
let uiButtons = [], G = null, parts = [], pops = [];
let codexOpen = null;
let perfPausedAt = 0;
function setState(s) { state = s; stateT = 0; uiButtons = []; }

function nowAbs() { return AC ? AC.currentTime : performance.now() / 1000; }
function songTime() { if (!G) return 0; const lat = AC ? (AC.outputLatency || AC.baseLatency || 0) : 0; return nowAbs() - G.start - lat; }
const judgeTime = () => songTime() - offsetMs / 1000;

function startStage(si) {
  initAudio();
  if (AC && AC.state === 'suspended') AC.resume();
  stageIdx = si;
  const st = STAGES[si];
  CUR_SA = st.sa;
  const chart = makeChart(si);
  G = {
    si, st, chart, notes: chart.notes, start: nowAbs() + 0.6, schedBeat: 0,
    score: 0, combo: 0, maxCombo: 0, stab: 100, counts: { perfect: 0, great: 0, good: 0, miss: 0, poison: 0, hold: 0, dodge: 0 },
    hold: [null, null], laneDown: [0, 0], pull: [0, 0], ropePhase: 0, spin: 0, spinV: 0,
    treasures: [], once: new Set(), banner: null, sink: 0, kurma: st.kurma === 'present' ? 1 : 0,
    cloud: 0, shiva: 0, shivaDrink: 0, vishnu: 0, mohini: 0, sunMoon: 0, eclipse: 0, chakraT: -1, svar: 0, rahuT: -1,
    surge: false, fire: 0, ended: false, approach: easy ? 1.7 : 1.4, flash: 0, flashCol: '#7820a0', shake: 0, failT: 0, prog: 0, found: []
  };
  parts = []; pops = [];
  setState('play');
}

/* ---------------- input ---------------- */
const keyLane = { KeyF: 0, KeyD: 0, KeyS: 0, KeyA: 0, ArrowLeft: 0, KeyJ: 1, KeyK: 1, KeyL: 1, Semicolon: 1, ArrowRight: 1 };
const keysDown = new Set(), pointerLane = new Map();
let tapQueue = [];
const pauseBtn = () => ({ x: VW - 28, y: 26, r: 20 });
const toLogical = e => ({ x: (e.clientX * dpr - offX) / scale, y: (e.clientY * dpr - offY) / scale });

window.addEventListener('keydown', e => {
  initAudio(state !== 'pause');
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'Escape' || e.code === 'KeyP') { onBack(); return; }
  if (state === 'play' && e.code in keyLane) { keysDown.add(e.code); press(keyLane[e.code]); return; }
  if (e.code === 'Enter' || e.code === 'Space') tapQueue.push({ key: true });
});
window.addEventListener('keyup', e => { if (!keysDown.has(e.code)) return; keysDown.delete(e.code); if (state === 'play') maybeRelease(keyLane[e.code]); });
cv.addEventListener('pointerdown', e => {
  e.preventDefault(); initAudio(state !== 'pause');
  const p = toLogical(e);
  try { cv.setPointerCapture(e.pointerId); } catch (err) { }
  if (state === 'play') {
    const pb = pauseBtn();
    if (Math.hypot(p.x - pb.x, p.y - pb.y) < pb.r * 1.5) { pause(); return; }
    const lane = p.x < VW / 2 ? 0 : 1;
    pointerLane.set(e.pointerId, lane); press(lane); return;
  }
  tapQueue.push(p);
});
const endPointer = e => { if (!pointerLane.has(e.pointerId)) return; const lane = pointerLane.get(e.pointerId); pointerLane.delete(e.pointerId); if (state === 'play') maybeRelease(lane); };
cv.addEventListener('pointerup', endPointer);
cv.addEventListener('pointercancel', endPointer);
cv.addEventListener('contextmenu', e => e.preventDefault());
function laneHeld(lane) { for (const k of keysDown) if (keyLane[k] === lane) return true; for (const l of pointerLane.values()) if (l === lane) return true; return false; }
function maybeRelease(lane) { if (!laneHeld(lane)) release(lane); }

/* ---------------- judging ---------------- */
const WIN = { perfect: 0.055, great: 0.1, good: 0.15 };
const ringX = lane => lane === 0 ? 132 : VW - 132;
const spawnX = lane => lane === 0 ? VW / 2 - 54 : VW / 2 + 54;
const noteX = (lane, dt) => lerp(ringX(lane), spawnX(lane), clamp(dt / G.approach, 0, 1.15));
function addPop(lane, s, color, big = false) { pops.push({ x: ringX(lane), y: ropeY() - 46, s, color, life: 0.8, big }); }
function burst(x, y, n, colors, spd = 150, life = 0.6, size = 3, grav = 120) {
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = Math.random() * spd; parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: life * rand(0.5, 1), max: life, color: colors[i % colors.length], size: size * rand(0.6, 1.3), grav }); }
}
function scoreHit(base) { const mult = (1 + Math.min(G.combo, 50) / 50) * (G.surge ? 1.5 : 1); G.score += Math.round(base * mult); }
function changeStab(d) {
  if (d < 0 && easy) d *= 0.5;
  G.stab = clamp(G.stab + d, 0, 100);
  if (G.stab <= 0 && !G.failT) { G.failT = 2.2; SFX.fail(); G.shake = 14; }
}
function comboUp() {
  G.combo++; G.maxCombo = Math.max(G.maxCombo, G.combo);
  if (G.combo >= 25 && !G.surge) { G.surge = true; SFX.surge(); addPop(1, 'Manthan Surge! ×1.5', '#ffd76b', true); burst(VW / 2, seaY(), 40, ['#ffd76b', '#fff'], 260, 1, 3, 60); }
}
function comboBreak() { G.combo = 0; G.surge = false; }
function press(lane) {
  if (!G || G.ended || G.failT) return;
  const jt = judgeTime();
  G.pull[lane] = 1; G.laneDown[lane] = 1;
  let bestN = null, bestD = 1;
  for (const n of G.notes) {
    if (n.done || n.lane !== lane) continue;
    const d = Math.abs(n.t - jt);
    if (d < bestD) { bestD = d; bestN = n; }
    if (n.t - jt > 0.3) break;
  }
  if (!bestN || bestD > WIN.good + (bestN.kind === 'poison' ? -0.04 : 0)) return;
  const n = bestN; n.done = true;
  const rx = ringX(lane), ry = ropeY();
  if (n.kind === 'poison') {
    comboBreak(); G.counts.poison++; changeStab(-14); SFX.poison(); G.flash = 0.3; G.flashCol = '#7820a0'; G.shake = 8;
    addPop(lane, 'Poison!', '#d27bff', true);
    burst(rx, ry, 18, ['#7b2fa0', '#b25be0', '#3a1050'], 160, 0.8, 4, -40);
    return;
  }
  let j, base, col;
  if (bestD <= WIN.perfect) { j = 'Perfect'; base = 300; col = '#ffe27a'; G.counts.perfect++; changeStab(1.5); }
  else if (bestD <= WIN.great) { j = 'Great'; base = 200; col = '#9ff0ff'; G.counts.great++; changeStab(1); }
  else { j = 'Good'; base = 100; col = '#c8f7b0'; G.counts.good++; changeStab(0.3); }
  comboUp(); scoreHit(base);
  const st = G.st, deg = RAGAS[st.raga][n.p] + (lane === 1 ? 12 : 0);
  if (AC) pluck(st.sa * 2 * Math.pow(2, deg / 12), AC.currentTime, j === 'Good' ? 0.1 : 0.16);
  addPop(lane, j, col);
  burst(rx, ry, j === 'Perfect' ? 14 : 8, lane === 0 ? ['#ffd27a', '#ff9a5a', '#fff'] : ['#fff3b0', '#ffd700', '#fff'], 150, 0.5, 3, 60);
  G.spinV += (lane === 0 ? -1 : 1) * 2.2;
  if (lane === 0 && G.surge) { G.fire = 1; for (let i = 0; i < 8; i++) parts.push({ x: 40, y: ropeY() - 8, vx: rand(80, 200), vy: rand(-50, 20), life: 0.5, max: 0.5, color: ['#ff5a1e', '#ffd23f', '#ff9a2e'][i % 3], size: rand(3, 6), grav: -40 }); }
  if (n.kind === 'hold') { n.holding = true; G.hold[lane] = n; }
}
function release(lane) {
  if (!G) return;
  G.laneDown[lane] = 0;
  const n = G.hold[lane]; if (!n) return;
  G.hold[lane] = null; n.holding = false;
  if (judgeTime() >= n.end - 0.15) completeHold(n);
  else { n.broken = true; comboBreak(); changeStab(-5); addPop(lane, 'Slipped', '#ff9a8a'); SFX.miss(); }
}
function completeHold(n) {
  n.holding = false; n.complete = true; G.hold[n.lane] = null;
  G.counts.hold++; comboUp(); scoreHit(150); changeStab(1);
  addPop(n.lane, 'Held!', '#ffe27a');
  burst(ringX(n.lane), ropeY(), 16, ['#ffe27a', '#fff'], 180, 0.6, 3, 40);
  if (AC) pluck(G.st.sa * 4, AC.currentTime, 0.12);
}

/* ---------------- music ---------------- */
function scheduleMusic() {
  if (!AC || !G) return;
  const spb = G.chart.spb, st = G.st, R = RAGAS[st.raga];
  const horizon = AC.currentTime + 0.25;
  while (G.schedBeat < st.beats + 2 && G.start + G.schedBeat * spb < horizon) {
    const b = G.schedBeat, at = G.start + b * spb;
    if (at >= AC.currentTime - 0.02 && !muted) {
      if (b >= st.beats) { if (b === st.beats) { tabla.dha(at); tabla.ge(at); } }
      else if (b < 4) tabla.ta(at);
      else {
        tabla[THEKA[b % 16]](at);
        if (b % 16 === 0) tabla.ge(at);
        if (st.bpm > 95 && b % 2 === 1) tabla.ta(at + spb / 2);
        if (st.bpm >= 106 && b % 4 === 2) tabla.tin(at + spb * 0.75);
        const tp = [7, 12, 12, 0][b % 4];
        osc(at, st.sa / 2 * Math.pow(2, tp / 12), spb * 3.5, 'triangle', 0.045, 0, musicBus);
        osc(at, st.sa * Math.pow(2, tp / 12), spb * 2.5, 'sine', 0.02, 0, musicBus);
        if (b % 4 === 0) osc(at, st.sa / 2 * Math.pow(2, R[(Math.floor(b / 8)) % 3 === 2 ? 3 : 0] / 12), spb * 3, 'sine', 0.08, 0, musicBus);
        if (G.surge && b % 2 === 0) osc(at, st.sa * 4 * Math.pow(2, R[(b / 2) % 5] / 12), spb * 0.9, 'sine', 0.025, 0, musicBus);
      }
    }
    G.schedBeat++;
  }
}

/* ---------------- stage events ---------------- */
function banner(title, sub, opts = {}) { G.banner = Object.assign({ title, sub, t: opts.t || 3.4 }, opts); }
function onceAt(prog, at, key, fn) { if (prog >= at && !G.once.has(key)) { G.once.add(key); fn(); } }
function findCodex(key) { if (discover(key)) { if (G) G.found.push(key); return true; } return false; }
const claimTarget = c => ({ asura: [70, ropeY() - 70], deva: [VW - 70, ropeY() - 70], indra: [VW - 70, ropeY() - 70], svarga: [VW - 90, 30], vishnu: [VW / 2, 20], shiva: [VW * 0.2, 70], sages: [60, 40], world: [VW / 2, -60] }[c] || [VW / 2, -60]);
const svarX = () => ringX(1) + 72;
function stageEvents(prog, dt) {
  const st = G.st;
  if (st.kurma === 'rise') {
    G.sink = prog < 0.15 ? ease(prog / 0.12) * 26 : 26 * (1 - ease((prog - 0.15) / 0.06));
    G.kurma = ease((prog - 0.13) / 0.08);
    onceAt(prog, 0.03, 'sink', () => banner('Mandara is sinking!', 'The mountain has nothing to stand on...'));
    onceAt(prog, 0.14, 'kurma', () => { const n = findCodex('kurma'); banner('Kurma, the great tortoise', 'Vishnu lifts the mountain on his shell', { isNew: n }); SFX.conch(); burst(VW / 2, seaY(), 40, ['#fff', '#bfe6ff', '#9fd18a'], 220, 1, 4, 80); });
  }
  if (st.halahala) {
    G.cloud = prog < 0.22 ? 0 : prog < 0.42 ? ease((prog - 0.22) / 0.2) : prog < 0.56 ? 1 : 1 - ease((prog - 0.56) / 0.1);
    G.shiva = win01(prog, 0.44, 0.76, 0.06);
    G.shivaDrink = ease((prog - 0.56) / 0.1);
    onceAt(prog, 0.23, 'poison', () => { const n = findCodex('halahala'); banner('Halahala rises!', 'Do not touch the purple poison notes', { isNew: n }); SFX.poison(); });
    onceAt(prog, 0.45, 'shiva', () => { banner('Shiva answers the call', 'He gathers the poison in his palm...'); SFX.conch(); });
    onceAt(prog, 0.66, 'neel', () => { const n = findCodex('neelakantha'); banner('Neelakantha!', 'The poison stays in his throat, which turns blue', { isNew: n }); SFX.bell(); });
    if (G.cloud > 0.2 && Math.random() < dt * 20 * G.cloud) parts.push({ x: VW / 2 + rand(-120, 120), y: seaY() + rand(-5, 10), vx: rand(-10, 10), vy: rand(-60, -20), life: 2, max: 2, color: Math.random() < 0.5 ? '#5a2a7a' : '#7b3fa0', size: rand(4, 8), grav: -10 });
  }
  if (st.lakshmi) {
    G.vishnu = win01(prog, 0.7, 0.92, 0.05);
    onceAt(prog, 0.7, 'vishnu', () => SFX.conch());
  }
  if (st.mohini) {
    G.mohini = win01(prog, 0.02, 0.99, 0.05);
    onceAt(prog, 0.05, 'mohini', () => { const n = findCodex('mohini'); banner('Mohini shares the amrita', 'She pours for the devas as she dances', { isNew: n }); SFX.bell(); });
    if (prog > 0.4 && G.rahuT < 0) G.svar = ease((prog - 0.4) / 0.04);
    onceAt(prog, 0.41, 'svar', () => banner('A stranger among the devas...', 'Svarbhanu, an asura in disguise, waits for his drop'));
    G.sunMoon = win01(prog, 0.5, 0.84, 0.05);
    onceAt(prog, 0.52, 'cry', () => { banner('The Sun and Moon cry out!', '"He is an asura!"'); SFX.gong(); });
    onceAt(prog, 0.6, 'chakra', () => { G.chakraT = 0; SFX.chakra(); });
    G.eclipse = win01(prog, 0.66, 0.84, 0.05);
  }
  if (G.chakraT >= 0) {
    G.chakraT += dt;
    if (G.chakraT >= 0.9 && G.rahuT < 0) {
      G.rahuT = 0; G.svar = 0; G.flash = 0.7; G.flashCol = '#fff6c8'; G.shake = 12;
      const n = findCodex('rahuketu');
      banner('Sudarshana chakra!', 'Svarbhanu is cut in two: Rahu and Ketu', { isNew: n });
      burst(svarX(), ropeY() - 30, 50, ['#ffd76b', '#fff', '#3a1a5a'], 260, 1, 4, 0);
    }
  }
  if (G.rahuT >= 0) G.rahuT += dt;
  for (const [at, key] of st.treasures) {
    onceAt(prog, at, 'tr_' + key, () => {
      const c = CODEX_BY[key];
      const isNew = findCodex(key);
      G.treasures.push({ key, c, age: 0, side: G.treasures.length % 2 ? 1 : -1, target: claimTarget(c.claim) });
      banner(c.name, c.gloss + '  ·  claimed by ' + CLAIM[c.claim], { t: 4, isNew });
      SFX.treasure(); G.score += 500;
    });
  }
  for (const tr of G.treasures) tr.age += dt;
  G.treasures = G.treasures.filter(tr => tr.age < 7);
}

/* ---------------- update ---------------- */
function update(dt) {
  for (const q of parts) { q.vy += q.grav * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; }
  parts = parts.filter(q => q.life > 0);
  if (parts.length > 700) parts.splice(0, parts.length - 700);
  for (const p of pops) { p.life -= dt; p.y -= 26 * dt; }
  pops = pops.filter(p => p.life > 0);
  if (state !== 'play' || !G) return;
  scheduleMusic();
  const jt = judgeTime(), t = songTime(), st = G.st;
  const prog = clamp((t - INTRO_BEATS * G.chart.spb) / ((st.beats - INTRO_BEATS) * G.chart.spb), 0, 1);
  G.prog = prog;
  for (const n of G.notes) {
    if (n.t - jt > 0.2) break;
    if (n.done) continue;
    if (jt - n.t > WIN.good) {
      n.done = true;
      if (n.kind === 'poison') { G.counts.dodge++; G.score += 50; addPop(n.lane, 'Avoided', '#c9a7ff'); }
      else { n.missed = true; G.counts.miss++; comboBreak(); changeStab(-8); addPop(n.lane, 'Miss', '#ff7a7a'); SFX.miss(); G.shake = 3; }
    }
  }
  for (const lane of [0, 1]) {
    const n = G.hold[lane];
    if (n) {
      if (jt >= n.end) completeHold(n);
      else { G.pull[lane] = Math.max(G.pull[lane], 0.6); G.ropePhase += (lane === 0 ? -1 : 1) * 60 * dt; if (Math.random() < 0.5) burst(ringX(lane), ropeY(), 1, ['#fff3b0'], 60, 0.4, 2, 0); }
    }
    G.pull[lane] = Math.max(0, G.pull[lane] - dt * 4);
  }
  G.spinV *= Math.pow(0.08, dt);
  G.spin += G.spinV * dt;
  G.ropePhase += G.spinV * 18 * dt;
  G.fire = Math.max(0, G.fire - dt * 2);
  if (G.surge && Math.random() < dt * 30) parts.push({ x: VW / 2 + rand(-200, 200), y: seaY() + rand(0, 40), vx: 0, vy: rand(-80, -30), life: 1, max: 1, color: '#ffe9a0', size: 2.5, grav: 0 });
  stageEvents(prog, dt);
  if (G.banner) { G.banner.t -= dt; if (G.banner.t <= 0) G.banner = null; }
  if (G.flash > 0) G.flash -= dt;
  G.shake = Math.max(0, G.shake - dt * 25);
  if (G.failT) { G.failT -= dt; G.sink = Math.min(80, G.sink + dt * 50); if (G.failT <= 0) { if (AC) AC.suspend(); setState('over'); } return; }
  if (!G.ended && t > G.chart.lastT + 0.8) {
    G.ended = true;
    const c = G.counts, judged = c.perfect + c.great + c.good + c.miss + c.poison;
    G.acc = judged ? (c.perfect + c.great * 0.7 + c.good * 0.4) / judged : 1;
    G.stars = G.acc >= 0.93 ? 3 : G.acc >= 0.8 ? 2 : 1;
    const key = stageIdx + (easy ? 'e' : 'n'), prev = best[key];
    G.newBest = !prev || G.score > prev.score;
    if (G.newBest) best[key] = { score: G.score, stars: Math.max(G.stars, prev ? prev.stars : 0) };
    else if (G.stars > prev.stars) best[key].stars = G.stars;
    store.set('best', best);
    if (stageIdx + 1 > unlocked && stageIdx + 1 < STAGES.length) { unlocked = stageIdx + 1; store.set('unlocked', unlocked); }
    if (stageIdx === STAGES.length - 1) { store.set('finished', true); findCodex('amrita'); }
    SFX.win();
    setState('results');
  }
}

/* ---------------- drawing: gameplay ---------------- */
function drawWorld(look, o) {
  ctx.drawImage(buildSky(look), 0, 0, VW, H);
  drawSkyDynamic(look, (o.cloud || 0) * 0.35 + (o.eclipse || 0) * 0.55);
  if (o.sunMoon) {
    ctx.save(); ctx.globalAlpha = o.sunMoon;
    drawSunFace(VW * 0.3, 64, 22, { shout: o.shout });
    drawMoonFace(VW * 0.7, 64, 19, { shout: o.shout });
    if (o.eclipse) circle(VW * 0.3 + lerp(44, 0, ease(o.eclipse * 1.6)), 64, 22, '#05051a');
    ctx.restore();
  }
  if (o.shiva) {
    const drinking = o.shivaDrink > 0 && o.shivaDrink < 1;
    drawFigure(VW * 0.2, ropeY() - 14, Object.assign(CH.shiva(), { s: 1.3, alpha: o.shiva, neel: o.shivaDrink, pose: drinking ? 'drink' : 'bless', aura: '#c8d8ff' }));
  }
  if (o.cloud) {
    const k = ease(o.shivaDrink || 0);
    drawPoisonCloud(lerp(VW / 2, VW * 0.2 + 6, k), lerp(H * 0.3, ropeY() - 86, k), 80 * o.cloud * (1 - k * 0.9), 0.85);
  }
  drawOcean(o.spin, look, { surge: o.surge ? 1 : 0, dark: o.cloud, glow: o.glow });
  if (o.kurma > 0) {
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, VW, seaY() + 40); ctx.clip();
    drawTortoise(VW / 2, seaY() + 34 + (1 - o.kurma) * 60, 1.75, { glow: 0.15 + (o.surge ? 0.2 : 0) });
    ctx.restore();
  }
  if (o.vishnu) { drawCloudBank(VW / 2 + 170, seaY() - 4, 110, '#fff6dc', 0.8 * o.vishnu); drawFigure(VW / 2 + 170, seaY() - 8 + Math.sin(time) * 2, Object.assign(CH.vishnu(), { s: 1.5, alpha: 0.72 * o.vishnu, aura: '#ffe9a0', auraA: 0.7 })); }
  if (o.mohini) { ctx.globalAlpha = o.mohini; drawBigLotus(VW / 2 + 165, seaY() + 2, 0.75); ctx.globalAlpha = 1; drawFigure(VW / 2 + 165, seaY() - 6 + Math.sin(time * 2) * 2, Object.assign(CH.mohini(), { s: 1.45, alpha: 0.78 * o.mohini, pose: 'dance', ph: time, aura: '#ff9ad8', auraA: 0.6 })); }
  const m = drawMountain(o.spin, o.sink || 0, { peakGlow: o.surge ? 1 : 0 });
  drawCoils(m, o.ropePhase, o.surge ? 1 : 0);
  drawShores(look);
  const ry = ropeY();
  drawSerpentBody(18, m.cx - m.hw(ry) + 4, ry, o.ropePhase, 12, o.surge ? 1 : 0);
  drawSerpentBody(m.cx + m.hw(ry) - 4, VW - 22, ry, o.ropePhase, 12, o.surge ? 1 : 0);
  ctx.strokeStyle = '#2c7a5c'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(VW - 22, ry); ctx.quadraticCurveTo(VW - 4, ry - 8, VW - 12, ry - 24 + Math.sin(time * 3) * 3); ctx.stroke();
  drawVasukiHead(18, ry + 12, 0.95, { open: o.fire || 0, fire: o.fire || 0 });
  return m;
}
function drawPullers(pull, svar) {
  const fy = ropeY() + 38;
  if (svar > 0) drawFigure(svarX(), fy, Object.assign(CH.deva(1), { s: 0.92, f: -1, pose: 'sit', alpha: svar, aura: '#2a0a3a', auraA: 0.5 + Math.sin(time * 7) * 0.2 }));
  for (let i = 2; i >= 0; i--) drawFigure(ringX(0) - 30 - i * 28, fy, Object.assign(CH.asura(i), { s: 0.95, pose: 'pull', lean: 0.16 + pull[0] * 0.24 + Math.sin(time * 2 + i) * 0.02, ph: i }));
  for (let i = 2; i >= 0; i--) drawFigure(ringX(1) + 30 + i * 28, fy, Object.assign(CH.deva(i), { s: 0.95, f: -1, pose: 'pull', lean: 0.16 + pull[1] * 0.24 + Math.sin(time * 2 + i + 1) * 0.02, ph: i }));
}
function drawRing(lane) {
  const x = ringX(lane), y = ropeY(), down = G.laneDown[lane] || G.hold[lane], g = G.pull[lane];
  glow(x, y, 34 + g * 8, lane === 0 ? '#ff9a5a' : '#ffd76b', 0.25 + g * 0.35);
  ctx.save(); ctx.translate(x, y); ctx.rotate(time * 0.5 * (lane ? 1 : -1));
  for (let i = 0; i < 8; i++) { ctx.rotate(Math.PI / 4); ellipse(0, -25, 3, 5.5, down ? '#fff3b0' : 'rgba(255,240,200,0.75)'); }
  ctx.restore();
  ctx.strokeStyle = down ? '#fff3b0' : 'rgba(255,240,200,0.95)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 20, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = lane === 0 ? 'rgba(255,150,90,0.9)' : 'rgba(255,215,90,0.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 15, 0, Math.PI * 2); ctx.stroke();
}
function drawNote(n, jt) {
  const dt = n.t - jt;
  if (dt > G.approach * 1.1) return;
  const x = noteX(n.lane, dt), y = ropeY();
  ctx.globalAlpha = clamp((G.approach * 1.1 - dt) / 0.25, 0, 1);
  if (n.kind === 'hold') {
    const xe = noteX(n.lane, n.end - jt), x0 = n.holding ? ringX(n.lane) : x;
    if (!n.broken) {
      ctx.lineCap = 'round';
      ctx.strokeStyle = n.holding ? 'rgba(255,235,140,0.95)' : 'rgba(255,220,120,0.65)'; ctx.lineWidth = 14; line(x0, y, xe, y);
      ctx.strokeStyle = '#fff8d8'; ctx.lineWidth = 4; line(x0, y, xe, y);
      drawItem('lotus', xe, y + 4, time);
    }
    if (n.holding || n.done) { ctx.globalAlpha = 1; return; }
  }
  if (n.kind === 'poison') {
    glow(x, y, 20, '#7820a0', 0.5);
    circle(x, y, 12, '#4a1066');
    ctx.fillStyle = '#d27bff'; ctx.fillRect(x - 5, y - 4, 3, 3); ctx.fillRect(x + 2, y - 4, 3, 3);
    ctx.strokeStyle = '#d27bff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - 5, y + 4); for (let k = 0; k <= 4; k++) ctx.lineTo(x - 5 + k * 2.5, y + 4 + (k % 2 ? -1.5 : 0)); ctx.stroke();
    for (let k = 0; k < 3; k++) circle(x + Math.sin(time * 5 + k * 2) * 6, y - 14 - k * 4, 2.5 - k * 0.6, 'rgba(160,80,200,0.7)');
  } else {
    const c1 = n.lane === 0 ? '#ff8a3d' : '#ffd23f';
    glow(x, y, 20, c1, 0.45);
    ctx.fillStyle = lgrad(x, y - 12, x, y + 12, ['#fff6dc', c1, shade(c1, -0.3)]); ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    circle(x - 3.5, y - 3.5, 3.5, 'rgba(255,255,255,0.8)');
    if (n.kind === 'hold') { ctx.fillStyle = '#7a3a00'; ctx.fillRect(x - 1.5, y - 6, 3, 12); }
  }
  ctx.globalAlpha = 1;
}
function drawTreasures() {
  for (const tr of G.treasures) {
    const a = tr.age, sx = VW / 2 + tr.side * 150, sy = seaY() + 20;
    let x = sx, y, s = 0.9, alpha = 1;
    if (a < 1.6) { y = lerp(sy + 30, H * 0.38, ease(a / 1.6)); s = 0.5 + 0.4 * ease(a / 1.6); }
    else if (a < 4.4) y = H * 0.38 + Math.sin(a * 2) * 4;
    else { const k = ease((a - 4.4) / 2.4); x = lerp(sx, tr.target[0], k); y = lerp(H * 0.38, tr.target[1], k); s = 0.9 - k * 0.5; alpha = 1 - k * 0.7; }
    ctx.globalAlpha = alpha; drawIcon(tr.key, x, y, s * 0.6); ctx.globalAlpha = 1;
    if (a < 1.6 && Math.random() < 0.6) parts.push({ x: sx + rand(-20, 20), y: sy, vx: rand(-30, 30), vy: rand(-140, -60), life: 0.8, max: 0.8, color: '#ffffff', size: 3, grav: 200 });
    if (a > 4.4 && Math.random() < 0.5) parts.push({ x, y, vx: rand(-20, 20), vy: rand(-20, 20), life: 0.6, max: 0.6, color: '#ffe9a0', size: 2, grav: 0 });
  }
}
function drawPlay() {
  const jt = judgeTime(), ry = ropeY();
  ctx.save();
  if (G.shake) ctx.translate(rand(-G.shake, G.shake), rand(-G.shake, G.shake));
  drawWorld(G.st.look, { spin: G.spin, sink: G.sink, kurma: G.kurma, ropePhase: G.ropePhase, surge: G.surge, fire: G.fire, cloud: G.cloud, shiva: G.shiva, shivaDrink: G.shivaDrink, vishnu: G.vishnu, mohini: G.mohini, sunMoon: G.sunMoon, shout: G.prog > 0.52 && G.prog < 0.62, eclipse: G.eclipse, glow: G.treasures.some(t => t.key === 'dhanvantari') ? 1 : 0 });
  drawRing(0); drawRing(1);
  const vis = [];
  for (const n of G.notes) { if (n.t - jt > G.approach * 1.1) break; if (n.done && !n.holding) continue; vis.push(n); }
  for (let i = 0; i + 1 < vis.length; i++) {
    const a = vis[i], b = vis[i + 1];
    if (Math.abs(a.t - b.t) < 0.01 && a.lane !== b.lane && a.kind !== 'poison' && b.kind !== 'poison' && !a.done && !b.done) {
      const dt = a.t - jt; ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2; ctx.setLineDash([4, 5]); line(noteX(0, dt), ry - 18, noteX(1, dt), ry - 18); ctx.setLineDash([]);
    }
  }
  for (const n of vis) drawNote(n, jt);
  drawPullers(G.pull, G.svar);
  if (G.chakraT >= 0 && G.chakraT < 0.9) { const k = ease(G.chakraT / 0.9); drawSudarshana(lerp(VW / 2 + 30, svarX(), k), lerp(110, ry - 30, k), 10); }
  if (G.rahuT >= 0 && G.rahuT < 6) {
    const u = clamp(G.rahuT / 3, 0, 1), fade = 1 - clamp((G.rahuT - 4) / 2, 0, 1);
    drawRahu(lerp(svarX(), VW * 0.3 + 30, ease(u)), lerp(ry - 40, 70, ease(u)), 0.7 + u * 0.4, fade);
    drawKetu(svarX() - 20, ry + 10 - u * 20, 0.8, fade * (1 - u * 0.5));
    if (G.rahuT < 1.2) drawSudarshana(svarX() - G.rahuT * 260, ry - 30 - G.rahuT * 120, 9, 1 - G.rahuT / 1.2);
  }
  drawTreasures();
  for (const q of parts) { ctx.globalAlpha = clamp(q.life / q.max, 0, 1); ctx.fillStyle = q.color; ctx.fillRect(q.x - q.size / 2, q.y - q.size / 2, q.size, q.size); }
  ctx.globalAlpha = 1;
  ctx.restore();
  if (G.flash > 0) { ctx.fillStyle = rgba(G.flashCol, Math.min(0.8, G.flash)); ctx.fillRect(0, 0, VW, H); }
  drawHUD();
}
function hudBox(x, y, w, h) { ctx.fillStyle = 'rgba(12,14,40,0.55)'; rrect(x, y, w, h, 10); ctx.fill(); ctx.strokeStyle = 'rgba(224,176,48,0.7)'; ctx.lineWidth = 1.2; rrect(x, y, w, h, 10); ctx.stroke(); }
function drawHUD() {
  hudBox(8, 8, 172, 48);
  text('' + G.score, 18, 24, 18, '#fff3c4', 'left', true);
  text(G.st.name + (easy ? ' · Easy' : ''), 18, 44, 11, '#dde', 'left', false);
  const bx = VW - 232;
  hudBox(bx - 8, 8, 178, 40);
  text('Mandara', bx, 20, 10, '#dde', 'left', false);
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; rrect(bx, 30, 160, 9, 4.5); ctx.fill();
  const sc = G.stab > 60 ? '#7fe07a' : G.stab > 30 ? '#ffd23f' : '#ff5a4a';
  if (G.stab > 0) { ctx.fillStyle = sc; rrect(bx, 30, Math.max(9, 1.6 * G.stab), 9, 4.5); ctx.fill(); }
  const pw = Math.min(260, VW - 470), px = VW / 2 - pw / 2;
  if (pw > 80) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; rrect(px, 14, pw, 6, 3); ctx.fill();
    ctx.fillStyle = '#ffe9a8'; rrect(px, 14, Math.max(6, pw * G.prog), 6, 3); ctx.fill();
    for (const [at, key] of G.st.treasures) { const got = G.once.has('tr_' + key); poly([px + pw * at, 9, px + pw * at + 5, 17, px + pw * at, 25, px + pw * at - 5, 17], got ? '#ffd700' : 'rgba(255,255,255,0.5)'); }
  }
  if (G.combo >= 5) text(G.combo + ' combo', VW / 2, 40, 15 + Math.min(6, G.combo / 20), G.surge ? '#ffd76b' : '#fff', 'center', true, 'rgba(0,0,0,0.5)');
  const pb = pauseBtn();
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(pb.x, pb.y, pb.r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillRect(pb.x - 6, pb.y - 8, 4, 16); ctx.fillRect(pb.x + 2, pb.y - 8, 4, 16);
  for (const p of pops) { ctx.globalAlpha = clamp(p.life * 2, 0, 1); text(p.s, p.x, p.y, p.big ? 18 : 16, p.color, 'center', true, 'rgba(0,0,0,0.6)'); }
  ctx.globalAlpha = 1;
  if (G.banner) {
    const b = G.banner;
    ctx.globalAlpha = clamp(b.t * 2, 0, 1);
    const w = Math.min(VW - 80, 500);
    ctx.fillStyle = 'rgba(20,10,40,0.75)'; rrect(VW / 2 - w / 2, 64, w, 54, 12); ctx.fill();
    ctx.strokeStyle = '#e0b030'; ctx.lineWidth = 2; rrect(VW / 2 - w / 2, 64, w, 54, 12); ctx.stroke();
    text(b.title, VW / 2, 82, 18, '#ffd76b');
    const sub = wrap(b.sub, w - 24, 12);
    if (sub.length > 1) { text(sub[0], VW / 2, 98, 11, '#fff3e0', 'center', false); text(sub.slice(1).join(' '), VW / 2, 110, 11, '#fff3e0', 'center', false); }
    else text(b.sub, VW / 2, 103, 12, '#fff3e0', 'center', false);
    if (b.isNew) { ctx.fillStyle = '#c0392b'; rrect(VW / 2 + w / 2 - 98, 56, 92, 18, 9); ctx.fill(); text('New in Codex', VW / 2 + w / 2 - 52, 65, 10, '#fff'); }
    ctx.globalAlpha = 1;
  }
  const spb = G.chart.spb, t = songTime(), beat = Math.floor(t / spb);
  if (t < INTRO_BEATS * spb + 0.3) {
    const labels = { 4: '3', 5: '2', 6: '1', 7: 'Pull!' };
    const lbl = beat < 4 ? 'Get ready' : labels[beat] || 'Pull!';
    text(lbl, VW / 2, H * 0.3, beat < 4 ? 22 : 40 - ((t / spb) % 1) * 8, '#fff3c4', 'center', true, '#3a1a08');
    if (stateT < 5) {
      text('◀ tap the LEFT half  ·  RIGHT half ▶', VW / 2, H - 22, 13, '#fff', 'center', true, 'rgba(0,0,0,0.6)');
      text('Keys: F / J  (or ← / →)', VW / 2, H - 6, 10, '#eef', 'center', false, 'rgba(0,0,0,0.6)');
    }
  }
  if (G.failT) { ctx.fillStyle = 'rgba(0,0,0,' + clamp(0.5 - G.failT * 0.2, 0, 1) + ')'; ctx.fillRect(0, 0, VW, H); text('The mountain sinks...', VW / 2, H * 0.35, 26, '#ff9a8a', 'center', true, '#000'); }
}

/* ---------------- menus & UI ---------------- */
function button(id, x, y, w, h, label, primary = true, enabled = true) {
  uiButtons.push({ id, x, y, w, h, enabled });
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  if (!enabled) { g.addColorStop(0, '#555'); g.addColorStop(1, '#333'); }
  else if (primary) { g.addColorStop(0, '#ffe08a'); g.addColorStop(1, '#e8a21e'); }
  else { g.addColorStop(0, '#2c5f8a'); g.addColorStop(1, '#183a5c'); }
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; rrect(x + 2, y + 4, w, h, 12); ctx.fill();
  ctx.fillStyle = g; rrect(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = enabled ? '#fff3c4' : '#777'; ctx.lineWidth = 2; ctx.stroke();
  text(label, x + w / 2, y + h / 2 + 1, Math.min(17, h * 0.45), primary && enabled ? '#3a1a08' : '#fff3c4');
}
function frame(x, y, w, h) {
  ctx.fillStyle = 'rgba(10,20,50,0.9)'; rrect(x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = '#e0b030'; ctx.lineWidth = 3; rrect(x, y, w, h, 16); ctx.stroke();
  ctx.strokeStyle = 'rgba(224,176,48,0.45)'; ctx.lineWidth = 1; rrect(x + 6, y + 6, w - 12, h - 12, 12); ctx.stroke();
  for (const [cx, cy] of [[x + 14, y + 14], [x + w - 14, y + 14], [x + 14, y + h - 14], [x + w - 14, y + h - 14]]) for (let k = 0; k < 8; k++) { ctx.save(); ctx.translate(cx, cy); ctx.rotate(k * Math.PI / 4); ellipse(0, -5, 1.8, 4, '#e0b030'); ctx.restore(); }
}
function drawStar(x, y, r, on) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.closePath(); ctx.fillStyle = on ? '#ffd23f' : 'rgba(255,255,255,0.18)'; ctx.fill();
}
function idleWorld(look) {
  const pl = [Math.max(0, Math.sin(time * 3)), Math.max(0, -Math.sin(time * 3))];
  drawWorld(look, { spin: Math.sin(time * 1.5) * 1.2, kurma: 1, ropePhase: Math.sin(time * 3) * 20 });
  drawPullers(pl, 0);
}
function drawTitle() {
  idleWorld('dawn');
  ctx.fillStyle = 'rgba(10,5,30,0.25)'; ctx.fillRect(0, 0, VW, H);
  ctx.font = 'bold 44px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 8; ctx.lineJoin = 'round'; ctx.strokeStyle = '#1a0a30'; ctx.strokeText('SAMUDRA MANTHAN', VW / 2, 46);
  ctx.fillStyle = lgrad(0, 26, 0, 66, ['#fff6c8', '#e8a21e']); ctx.fillText('SAMUDRA MANTHAN', VW / 2, 46);
  text('The Churning of the Ocean', VW / 2, 80, 16, '#fff3c4', 'center', false, '#1a0a30');
  const bw = 230;
  button('play', VW / 2 - bw / 2, 258, bw, 40, store.get('finished', false) ? 'Churn Again' : unlocked > 0 ? 'Continue' : 'Begin the Tale');
  const row = [['stages', 'Stages'], ['codex', 'Codex ' + codexSeen.size + '/' + CODEX.length], ['easy', easy ? 'Mode: Easy' : 'Mode: Normal'], ['sound', muted ? 'Sound off' : 'Sound on'], ['offset', 'Timing ' + (offsetMs > 0 ? '+' : '') + offsetMs + 'ms']];
  const rw = Math.min(118, (VW - 24 - 6 * 4) / 5), rx = VW / 2 - (rw * 5 + 24) / 2;
  row.forEach((r, i) => button(r[0], rx + i * (rw + 6), 310, rw, 30, r[1], false));
}
function drawSelect() {
  idleWorld('night');
  ctx.fillStyle = 'rgba(5,10,30,0.6)'; ctx.fillRect(0, 0, VW, H);
  text('Choose a Stage', VW / 2, 24, 22, '#ffe9a8', 'center', true, '#000');
  const gap = 12, bw = Math.min(190, (VW - 60) / 3), bh = 128;
  STAGES.forEach((st, i) => {
    const row = i < 3 ? 0 : 1, inRow = row === 0 ? 3 : STAGES.length - 3, col = row === 0 ? i : i - 3;
    const x0 = VW / 2 - (inRow * bw + (inRow - 1) * gap) / 2;
    const x = x0 + col * (bw + gap), y = 42 + row * (bh + 8);
    const open = i <= unlocked;
    uiButtons.push({ id: 'st' + i, x, y, w: bw, h: bh, enabled: open });
    ctx.fillStyle = open ? 'rgba(20,40,80,0.92)' : 'rgba(30,30,30,0.85)'; rrect(x, y, bw, bh, 12); ctx.fill();
    ctx.strokeStyle = open ? '#e0b030' : '#555'; ctx.lineWidth = 2; rrect(x, y, bw, bh, 12); ctx.stroke();
    ctx.save(); rrect(x, y, bw, bh, 12); ctx.clip();
    const icon = ['kamadhenu', 'kurma', 'neelakantha', 'lakshmi', 'mohini'][i];
    if (!open) ctx.filter = 'brightness(0) opacity(0.45)';
    drawIcon(icon, x + bw / 2, y + 56, 0.68, !open);
    ctx.filter = 'none'; ctx.restore();
    text('Stage ' + (i + 1) + ' · Raga ' + st.raga[0].toUpperCase() + st.raga.slice(1) + ' · ' + st.bpm, x + bw / 2, y + 13, 9.5, open ? '#e0b030' : '#777');
    text(st.name, x + bw / 2, y + 96, 14, open ? '#fff3c4' : '#888');
    const b = best[i + (easy ? 'e' : 'n')];
    if (open) { for (let s = 0; s < 3; s++) drawStar(x + bw / 2 - 18 + s * 18, y + 114, 6.5, b && b.stars > s); }
    else text('Locked', x + bw / 2, y + 114, 11, '#777', 'center', false);
  });
  button('back', 16, H - 42, 96, 30, 'Back', false);
  text(easy ? 'Easy mode' : 'Normal mode', VW - 20, H - 27, 12, '#cbd', 'right', false);
}
function drawCodex() {
  idleWorld('night');
  ctx.fillStyle = 'rgba(5,8,28,0.78)'; ctx.fillRect(0, 0, VW, H);
  text('Ratna Codex', VW / 2, 20, 20, '#ffe9a8', 'center', true, '#000');
  text(codexSeen.size + ' of ' + CODEX.length + ' discovered: the fourteen treasures and the legends of the churning', VW / 2, 38, 10, '#cbd', 'center', false);
  const cols = 6, gap = 6, cw = (VW - 40 - gap * (cols - 1)) / cols, chh = 84;
  CODEX.forEach((c, i) => {
    const x = 20 + (i % cols) * (cw + gap), y = 50 + Math.floor(i / cols) * (chh + gap);
    const seen = codexSeen.has(c.key);
    uiButtons.push({ id: 'cx' + i, x, y, w: cw, h: chh, enabled: true });
    ctx.fillStyle = seen ? (c.kind === 'legend' ? 'rgba(60,25,70,0.92)' : 'rgba(20,40,80,0.92)') : 'rgba(25,25,35,0.9)'; rrect(x, y, cw, chh, 10); ctx.fill();
    ctx.strokeStyle = seen ? '#e0b030' : '#444'; ctx.lineWidth = 1.5; rrect(x, y, cw, chh, 10); ctx.stroke();
    ctx.save(); rrect(x, y, cw, chh, 10); ctx.clip();
    if (!seen) ctx.filter = 'brightness(0) opacity(0.5)';
    drawIcon(c.key, x + cw / 2, y + 35, 0.56, !seen);
    ctx.filter = 'none'; ctx.restore();
    if (!seen) text('?', x + cw / 2, y + 36, 22, 'rgba(255,255,255,0.35)');
    text(seen ? c.name : '???', x + cw / 2, y + chh - 11, cw < 100 ? 9 : 10.5, seen ? '#fff3c4' : '#777', 'center', true);
  });
  button('back', 16, H - 40, 90, 30, 'Back', false);
  if (codexOpen !== null) drawCodexEntry(CODEX[codexOpen]);
}
function drawCodexEntry(c) {
  ctx.fillStyle = 'rgba(0,0,10,0.6)'; ctx.fillRect(0, 0, VW, H);
  const w = Math.min(VW - 30, 660), h = 316, x = VW / 2 - w / 2, y = 22;
  frame(x, y, w, h);
  const seen = codexSeen.has(c.key);
  ctx.save(); ctx.beginPath(); ctx.rect(x + 16, y + 16, 170, h - 32); ctx.clip();
  if (!seen) ctx.filter = 'brightness(0) opacity(0.5)';
  drawIcon(c.key, x + 100, y + h / 2 - 6, 1.15, !seen);
  ctx.filter = 'none'; ctx.restore();
  const tx = x + 196, tw = w - 214;
  text(seen ? c.name : 'Undiscovered', tx, y + 32, 21, '#ffd76b', 'left', true);
  text(seen ? c.gloss : 'Keep churning to reveal this ' + (c.kind === 'legend' ? 'legend' : 'treasure') + '.', tx, y + 54, 12, '#cbd', 'left', false);
  if (seen) {
    text(c.claim ? 'Claimed by ' + CLAIM[c.claim] : 'Legend of the churning', tx, y + 73, 12, c.claim ? '#9ff0ff' : '#e0a0ff', 'left', true);
    let size = 13, lines = wrap(c.lore, tw, size);
    if (lines.length > 11) { size = 11.5; lines = wrap(c.lore, tw, size); }
    lines.forEach((l, i) => text(l, tx, y + 96 + i * size * 1.38, size, '#fff6e0', 'left', false));
  }
  text('Tap anywhere to close', VW / 2, y + h - 13, 10, '#aab', 'center', false);
}
function drawStory() {
  const pg = storyPages[storyPage];
  ctx.save(); drawScene(pg.scene, stateT); ctx.restore();
  ctx.fillStyle = 'rgba(10,8,30,0.6)'; rrect(10, 10, Math.min(VW - 120, 16 + storyTitle.length * 7), 24, 12); ctx.fill();
  text(storyTitle, 20, 22, 12, '#ffe9a8', 'left', true);
  const px = 12, pw = VW - 24, py = H - 98, ph = 90;
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; rrect(px + 2, py + 4, pw, ph, 8); ctx.fill();
  ctx.fillStyle = lgrad(0, py, 0, py + ph, ['#f8ecd0', '#ead3a4']); rrect(px, py, pw, ph, 8); ctx.fill();
  ctx.strokeStyle = '#8a5a2a'; ctx.lineWidth = 2; rrect(px, py, pw, ph, 8); ctx.stroke();
  for (const ex of [px, px + pw]) { ctx.fillStyle = lgrad(ex - 7, 0, ex + 7, 0, ['#a0703a', '#e0b070', '#8a5a2a']); rrect(ex - 7, py - 4, 14, ph + 8, 7); ctx.fill(); }
  ctx.strokeStyle = 'rgba(138,90,42,0.35)'; ctx.lineWidth = 1; rrect(px + 8, py + 6, pw - 16, ph - 12, 5); ctx.stroke();
  if (pg.speaker) { ctx.font = 'bold 12px ' + FONT; const sw = ctx.measureText(pg.speaker).width; ctx.fillStyle = '#8a2a1a'; rrect(px + 24, py - 12, sw + 16, 20, 6); ctx.fill(); text(pg.speaker, px + 32, py - 2, 12, '#fff3c4', 'left', true); }
  let size = 15, lines = wrap(pg.text, pw - 60, size, false);
  if (lines.length > 4) { size = 13.5; lines = wrap(pg.text, pw - 60, size, false); }
  if (lines.length > 4) { size = 12.5; lines = wrap(pg.text, pw - 60, size, false); }
  const shown = Math.floor(stateT * 60);
  let used = 0;
  const lh = size * 1.32, y0 = py + ph / 2 - (lines.length - 1) * lh / 2;
  lines.forEach((l, i) => {
    const vis = l.slice(0, Math.max(0, shown - used)); used += l.length + 1;
    if (vis) text(vis, VW / 2, y0 + i * lh, size, '#3a2410', 'center', false);
  });
  const done = shown >= pg.text.length;
  text(storyPages.map((_, i) => i === storyPage ? '●' : '○').join(' '), px + pw - 20, py + ph - 9, 7, '#8a5a2a', 'right', false);
  if (done && Math.floor(time * 2) % 2) text('▸', px + pw - 20, py + ph / 2, 16, '#8a2a1a', 'center');
  button('skip', VW - 84, 8, 72, 28, 'Skip', false);
}
function drawOverlay(title, lines, buttons) {
  ctx.fillStyle = 'rgba(5,5,20,0.6)'; ctx.fillRect(0, 0, VW, H);
  const bw = 360, bh = 70 + lines.length * 20 + buttons.length * 46, bx = VW / 2 - bw / 2, by = H / 2 - bh / 2;
  frame(bx, by, bw, bh);
  text(title, VW / 2, by + 30, 24, '#ffd76b', 'center', true, '#1a0a30');
  lines.forEach((l, i) => text(l, VW / 2, by + 58 + i * 20, 13, '#fff3c4', 'center', false));
  const y0 = by + 64 + lines.length * 20;
  buttons.forEach((b, i) => button(b[0], VW / 2 - 110, y0 + i * 46, 220, 38, b[1], i === 0));
}
function drawResults() {
  drawPlay();
  ctx.fillStyle = 'rgba(5,5,20,0.62)'; ctx.fillRect(0, 0, VW, H);
  const bw = Math.min(VW - 40, 460), bh = 320, bx = VW / 2 - bw / 2, by = H / 2 - bh / 2;
  frame(bx, by, bw, bh);
  text('Stage Complete!', VW / 2, by + 26, 21, '#ffd76b', 'center', true, '#1a0a30');
  for (let s = 0; s < 3; s++) { const show = stateT > 0.4 + s * 0.3; drawStar(VW / 2 - 40 + s * 40, by + 58, show && G.stars > s ? 15 + Math.max(0, 1 - (stateT - 0.4 - s * 0.3) * 4) * 6 : 15, show && G.stars > s); }
  const c = G.counts;
  text('Score ' + G.score + (G.newBest ? '  · New best!' : ''), VW / 2, by + 88, 16, '#fff');
  text('Accuracy ' + Math.round(G.acc * 100) + '%   ·   Max combo ' + G.maxCombo, VW / 2, by + 108, 12, '#fff3c4', 'center', false);
  text('Perfect ' + c.perfect + '   Great ' + c.great + '   Good ' + c.good + '   Miss ' + (c.miss + c.poison) + '   Holds ' + c.hold, VW / 2, by + 126, 11, '#cde', 'center', false);
  if (G.found.length) {
    text('New in the Codex', VW / 2, by + 146, 11, '#ffd76b', 'center', true);
    const n = G.found.length, sp = Math.min(80, (bw - 40) / n);
    G.found.forEach((k, i) => { const x = VW / 2 - (n - 1) * sp / 2 + i * sp; drawIcon(k, x, by + 176, 0.36); text(CODEX_BY[k].name, x, by + 206, 8.5, '#fff3c4', 'center', true); });
  } else text('Every wonder of this stage is already in your Codex.', VW / 2, by + 176, 11, '#aab', 'center', false);
  const lastSt = stageIdx >= STAGES.length - 1;
  button('next', VW / 2 - 120, by + 224, 240, 36, lastSt ? 'The End of the Tale' : 'Next Stage');
  button('retry', VW / 2 - 120, by + 270, 114, 32, 'Replay', false);
  button('menu', VW / 2 + 6, by + 270, 114, 32, 'Menu', false);
}

/* ---------------- flow ---------------- */
function openStory(si) { stageIdx = si; storyPages = STAGES[si].story; storyPage = 0; storyTitle = 'Stage ' + (si + 1) + ' · ' + STAGES[si].name; storyNext = () => startStage(si); setState('story'); }
function openEnding() { storyPages = ENDING; storyPage = 0; storyTitle = 'Epilogue · The Nectar of Immortality'; storyNext = () => { G = null; setState('title'); }; setState('story'); }
function pause() { if (state !== 'play' || !G || G.ended) return; setState('pause'); if (AC) AC.suspend(); else perfPausedAt = performance.now(); }
function resume() {
  setState('play');
  if (AC) AC.resume(); else if (perfPausedAt) { G.start += (performance.now() - perfPausedAt) / 1000; perfPausedAt = 0; }
  G.hold = [null, null]; G.laneDown = [0, 0];
  for (const n of G.notes) if (n.holding) { n.holding = false; n.broken = true; }
}
function quitToMenu() { if (AC && AC.state === 'suspended') AC.resume(); G = null; codexOpen = null; setState('title'); }
function onBack() {
  if (state === 'play') { pause(); return true; }
  if (state === 'pause') { resume(); return true; }
  if (state === 'codex' && codexOpen !== null) { codexOpen = null; return true; }
  if (state === 'title') return false;
  quitToMenu(); return true;
}
window.onAndroidBack = () => onBack();
function onHide() { if (state === 'play') pause(); else if (AC) AC.suspend(); }
function onShow() { if (AC && state !== 'pause' && state !== 'over') AC.resume(); }
window.onAndroidPause = onHide; window.onAndroidResume = onShow;
document.addEventListener('visibilitychange', () => { if (document.hidden) onHide(); else onShow(); });

function handleTaps() {
  const taps = tapQueue; tapQueue = [];
  for (const t of taps) {
    const hitAt = () => !t.key && uiButtons.find(b => b.enabled && t.x >= b.x && t.x <= b.x + b.w && t.y >= b.y && t.y <= b.y + b.h);
    if (state === 'story') {
      const hit = hitAt();
      if (hit && hit.id === 'skip') { SFX.select(); storyNext(); return; }
      if (stateT < 0.2) continue;
      const pg = storyPages[storyPage];
      if (Math.floor(stateT * 60) < pg.text.length) { stateT = pg.text.length / 60 + 0.01; continue; }
      SFX.page();
      if (storyPage < storyPages.length - 1) { storyPage++; stateT = 0; } else { storyNext(); return; }
      continue;
    }
    if (state === 'codex' && codexOpen !== null) { if (stateT > 0.15) { codexOpen = null; SFX.page(); } continue; }
    const hit = t.key ? uiButtons.find(b => b.enabled && !b.id.startsWith('cx')) : hitAt();
    if (!hit || stateT < 0.25) continue;
    SFX.select();
    const id = hit.id;
    if (id === 'play') { openStory(Math.min(unlocked, STAGES.length - 1)); return; }
    if (id === 'stages') { setState('select'); return; }
    if (id === 'codex') { codexOpen = null; setState('codex'); return; }
    if (id.startsWith('cx')) { codexOpen = +id.slice(2); stateT = 0; return; }
    if (id === 'easy') { easy = !easy; store.set('easy', easy); return; }
    if (id === 'sound') { setMuted(!muted); return; }
    if (id === 'offset') { offsetMs = offsetMs >= 120 ? -120 : offsetMs + 20; store.set('offset', offsetMs); return; }
    if (id === 'back' || id === 'menu') { quitToMenu(); return; }
    if (id.startsWith('st')) { openStory(+id.slice(2)); return; }
    if (id === 'resume') { resume(); return; }
    if (id === 'retry') { if (AC && AC.state === 'suspended') AC.resume(); startStage(stageIdx); return; }
    if (id === 'next') { if (stageIdx >= STAGES.length - 1) openEnding(); else openStory(stageIdx + 1); return; }
  }
}

/* ---------------- main loop ---------------- */
let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  time += dt; stateT += dt;
  handleTaps();
  update(dt);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.setTransform(scale, 0, 0, scale, offX, offY);
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, VW, H); ctx.clip();
  uiButtons = [];
  if (state === 'title') drawTitle();
  else if (state === 'select') drawSelect();
  else if (state === 'codex') drawCodex();
  else if (state === 'story') drawStory();
  else if (state === 'results') drawResults();
  else if (G) {
    drawPlay();
    if (state === 'pause') drawOverlay('Paused', [G.st.name], [['resume', 'Resume'], ['retry', 'Restart Stage'], ['menu', 'Main Menu']]);
    if (state === 'over') drawOverlay('Mandara has sunk', ['Too many beats were missed.', 'Steady the rhythm and churn again.'], [['retry', 'Try Again'], ['menu', 'Main Menu']]);
  }
  if (window.innerHeight > window.innerWidth * 1.05) {
    ctx.fillStyle = 'rgba(0,0,0,0.85)'; ctx.fillRect(0, 0, VW, H);
    text('Please rotate your device', VW / 2, H / 2 - 10, 22, '#ffd76b');
    text('This game is played in landscape', VW / 2, H / 2 + 20, 14, '#fff', 'center', false);
  }
  ctx.restore();
  requestAnimationFrame(loop);
}
resize();
requestAnimationFrame(loop);

// hook for automated testing
window.__manthan = {
  get state() { return state; }, get G() { return G; }, startStage, openStory, openEnding, press, release, judgeTime,
  setEasy(v) { easy = v; }, setState,
  showScene(pages, i) { storyPages = pages; storyPage = i; storyTitle = 'Preview'; storyNext = () => { }; setState('story'); stateT = 9; },
  openCodex(i) { setState('codex'); codexOpen = i; stateT = 1; }, unlockAll() { CODEX.forEach(c => codexSeen.add(c.key)); }
};
