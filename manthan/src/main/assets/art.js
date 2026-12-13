/* Samudra Manthan: procedural art. Figures, creatures, icons, world layers and story scenes.
 * Figures are drawn facing right with their feet at (x, y); a scale of 1 is about 80px tall with crown. */
'use strict';

/* ================= held items ================= */
function drawItem(kind, x, y, t) {
  if (!kind) return;
  ctx.save(); ctx.translate(x, y);
  switch (kind) {
    case 'chakra': {
      glow(0, 0, 14, '#ffd76b', 0.6);
      ctx.rotate(t * 7);
      ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; line(0, 0, Math.cos(a) * 6, Math.sin(a) * 6); poly([Math.cos(a) * 6.5, Math.sin(a) * 6.5, Math.cos(a + 0.25) * 9.5, Math.sin(a + 0.25) * 9.5, Math.cos(a + 0.35) * 6.5, Math.sin(a + 0.35) * 6.5], '#ff9a2e'); }
      circle(0, 0, 1.8, '#fff6c8');
      break;
    }
    case 'conch':
      ctx.rotate(-0.5);
      ellipse(0, -3, 3.6, 6.5, '#fbf6ea'); poly([-2, -8, 2, -8, 0, -13], '#efe6d0');
      ctx.strokeStyle = '#d9cbb0'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(0, -3, 2.4, 0, 4.5); ctx.stroke();
      ellipse(1.2, 1.5, 2, 1.4, '#f5c6a5');
      break;
    case 'gada':
      ctx.strokeStyle = '#b8862a'; ctx.lineWidth = 2; line(0, 4, 2, -16);
      circle(2.5, -19, 5, '#e0b030'); circle(1.3, -20.5, 2, '#fff3b0');
      ctx.strokeStyle = '#a06e14'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(2.5, -19, 5, 0.3, 2.8); ctx.stroke();
      break;
    case 'lotus':
      for (let i = -2; i <= 2; i++) { ctx.save(); ctx.translate(0, -2); ctx.rotate(i * 0.42); ellipse(0, -4, 2, 5, i % 2 ? '#ff8fbf' : '#ffc1dc'); ctx.restore(); }
      circle(0, -2, 1.3, '#ffd23f');
      break;
    case 'vajra':
      ctx.rotate(-0.6);
      poly([0, -10, 2.5, -5, 0, -2, -2.5, -5], '#ffd23f'); poly([0, 10, 2.5, 5, 0, 2, -2.5, 5], '#ffd23f');
      circle(0, 0, 2, '#e0b030'); glow(0, 0, 12, '#bfe8ff', 0.5);
      break;
    case 'trident':
      ctx.strokeStyle = '#d8dde6'; ctx.lineWidth = 1.8; line(0, 26, 0, -34);
      ctx.beginPath(); ctx.moveTo(-6, -40); ctx.quadraticCurveTo(-6, -31, 0, -31); ctx.quadraticCurveTo(6, -31, 6, -40); ctx.stroke(); line(0, -31, 0, -44);
      ctx.fillStyle = '#c0392b'; ctx.fillRect(-2, -28, 4, 3);
      break;
    case 'pot':
      glow(0, -4, 16, '#fff3b0', 0.6);
      ellipse(0, 0, 6, 5.5, '#e0b030'); ctx.fillStyle = '#e0b030'; ctx.fillRect(-3, -8, 6, 4); ellipse(0, -8, 4.5, 1.6, '#fff3b0');
      ctx.fillStyle = '#c0392b'; ctx.fillRect(-6, -1, 12, 1.6);
      for (let i = 0; i < 3; i++) circle(Math.sin(t * 3 + i * 2) * 3, -11 - ((t * 14 + i * 5) % 14), 1.1, 'rgba(255,250,210,0.9)');
      break;
    case 'garland':
      for (let i = 0; i < 11; i++) { const a = Math.PI * 0.15 + i / 10 * Math.PI * 0.7; circle(Math.cos(a) * 8 - 2, Math.sin(a) * 12 - 2, 1.8, ['#ff9a2e', '#fff', '#ff5a7a'][i % 3]); }
      break;
    case 'staff':
      ctx.strokeStyle = '#7a4a22'; ctx.lineWidth = 2; line(0, 30, 2, -30);
      break;
    case 'kamandalu':
      ellipse(0, 3, 4.5, 4, '#8a5a2a'); ctx.strokeStyle = '#8a5a2a'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0, -1, 4, Math.PI, 0); ctx.stroke();
      break;
    case 'bow':
      ctx.strokeStyle = '#a0621a'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(-6, 0, 16, -1.1, 1.1); ctx.stroke();
      ctx.strokeStyle = '#eee'; ctx.lineWidth = 0.6; line(-6 + Math.cos(1.1) * 16, -Math.sin(1.1) * 16, -6 + Math.cos(1.1) * 16, Math.sin(1.1) * 16);
      break;
    case 'cup':
      poly([-3, -4, 3, -4, 2, 1, -2, 1], '#e0b030'); ctx.fillStyle = '#e0b030'; ctx.fillRect(-0.6, 1, 1.2, 3); ctx.fillRect(-2, 4, 4, 1);
      ellipse(0, -4, 3, 1, '#8a1a4a');
      break;
    case 'club':
      ctx.save(); ctx.rotate(-0.4); ctx.fillStyle = '#4a2e17'; ctx.fillRect(-1.5, -22, 3.5, 26); ellipse(0.3, -23, 4.5, 6.5, '#3a2210');
      ctx.fillStyle = '#9a9a9a'; for (let i = 0; i < 3; i++) poly([3.5, -26 + i * 4, 6.5, -25 + i * 4, 3.5, -24 + i * 4], '#bbb');
      ctx.restore();
      break;
    case 'sword':
      ctx.rotate(-0.8); poly([-1.2, 0, 1.2, 0, 0.6, -24, 0, -27, -0.6, -24], '#d8dde6'); ctx.fillStyle = '#e0b030'; ctx.fillRect(-4, -1, 8, 2);
      break;
    case 'herbs':
      ctx.strokeStyle = '#3a8a3a'; ctx.lineWidth = 1; for (let i = -1; i <= 1; i++) { line(0, 2, i * 4, -9); ellipse(i * 4, -9, 1.8, 3, '#4caf50', i * 0.4); }
      break;
    case 'coins':
      for (let i = 0; i < 4; i++) circle(Math.sin(t * 2 + i) * 1.5, 3 + ((t * 18 + i * 6) % 22), 1.8, '#ffd700');
      break;
    case 'namaste': break;
  }
  ctx.restore();
}

/* ================= figures ================= */
const ARM_POSES = {
  stand: () => [{ to: [-7, -27], back: true }, { to: [8, -27] }],
  pull: () => [{ to: [15, -38], back: true }, { to: [17, -35] }],
  offer: () => [{ to: [12, -37], back: true }, { to: [15, -35] }],
  namaste: () => [{ to: [8, -42], back: true }, { to: [9, -42] }],
  bless: () => [{ to: [-7, -27], back: true }, { to: [11, -47] }],
  drink: () => [{ to: [-7, -27], back: true }, { to: [7, -52] }],
  cower: () => [{ to: [-3, -66], back: true }, { to: [7, -64] }],
  run: t => { const k = Math.sin(t * 12); return [{ to: [-10 + k * 6, -30], back: true }, { to: [10 - k * 6, -30] }]; },
  dance: t => { const k = Math.sin(t * 3); return [{ to: [-15 + k * 2, -60 + k * 3], back: true }, { to: [16, -48 + k * 5] }]; },
  four: () => [{ to: [-13, -64], back: true }, { to: [-14, -33], back: true }, { to: [14, -64] }, { to: [13, -31] }],
  sit: () => [{ to: [-8, -26], back: true }, { to: [9, -27] }],
  raise: () => [{ to: [-8, -27], back: true }, { to: [12, -62] }]
};
const HAIR = '#1b1430';
function drawArm(a, col, back, t) {
  const sx = back ? -5 : 5, sy = -45, hx = a.to[0], hy = a.to[1];
  const ex = (sx + hx) / 2 + (back ? -3 : 3) * (hy < sy ? -1 : 1) * 0.6, ey = (sy + hy) / 2 + 3;
  ctx.strokeStyle = col; ctx.lineWidth = 4.2;
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(ex, ey, hx, hy); ctx.stroke();
  // armband & bracelet
  const ax = lerp(sx, ex, 0.55), ay = lerp(sy, ey, 0.55);
  circle(ax, ay, 2.2, '#e8b830');
  const bx = lerp(ex, hx, 0.8), by = lerp(ey, hy, 0.8);
  circle(bx, by, 2.1, '#e8b830');
  circle(hx, hy, 2.3, col);
  drawItem(a.item, hx, hy, t);
}
function drawFigure(x, y, o) {
  const s = o.s || 1, f = o.f || 1, t = time + (o.ph || 0);
  const skin = o.skin || '#f0c08e', sd = shade(skin, -0.28);
  ctx.save(); ctx.translate(x, y); ctx.scale(f * s, s);
  if (o.alpha != null) ctx.globalAlpha *= o.alpha;
  if (o.aura) glow(0, -42, 54, o.aura, o.auraA || 0.5);
  if (o.lean) ctx.rotate(-o.lean);
  if (o.wings) drawWings(t, o.wings);
  const pose = o.pose || 'stand';
  const arms = (o.arms || (ARM_POSES[pose] || ARM_POSES.stand)(t)).map((a, i) => Object.assign({ item: o.items ? o.items[i] : null }, a));
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const W = o.big ? 1.35 : o.thin ? 0.8 : 1;
  // scarf trailing behind
  if (o.scarf) {
    ctx.strokeStyle = o.scarf; ctx.lineWidth = 2.6;
    const w = Math.sin(t * 2.2) * 3;
    ctx.beginPath(); ctx.moveTo(-6, -44); ctx.bezierCurveTo(-16, -40 + w, -14, -24, -20 - w, -12); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(6, -44); ctx.bezierCurveTo(14, -36, 18, -28 + w, 22, -22 - w); ctx.stroke();
  }
  for (const a of arms) if (a.back) drawArm(a, sd, true, t);
  // ---- lower body ----
  if (o.female) {
    const dc = o.cloth || '#d1202f';
    if (pose === 'sit') {
      ellipse(0, -8, 15, 8, shade(dc, -0.1)); ellipse(0, -12, 12, 9, dc);
      ctx.fillStyle = '#e8b830'; ctx.fillRect(-14, -6, 28, 1.5);
    } else {
      const sw = pose === 'dance' ? Math.sin(t * 3) * 4 : pose === 'run' ? Math.sin(t * 12) * 3 : 0;
      ctx.fillStyle = lgrad(-11, 0, 11, 0, [shade(dc, -0.25), dc, shade(dc, -0.3)]);
      ctx.beginPath(); ctx.moveTo(-8, -31); ctx.lineTo(8, -31); ctx.quadraticCurveTo(10, -16, 12 + sw, 0); ctx.lineTo(-12 + sw * 0.6, 0); ctx.quadraticCurveTo(-10, -16, -8, -31); ctx.fill();
      ctx.strokeStyle = shade(dc, -0.4); ctx.lineWidth = 0.7;
      for (let i = -1; i <= 2; i++) line(2 + i * 2.5, -28, 3 + i * 3 + sw * 0.5, -1);
      ctx.fillStyle = '#e8b830'; ctx.fillRect(-12 + sw * 0.6, -2.5, 24 + sw * 0.4, 2.5);
      circle(-4 + sw * 0.3, 0.5, 1.8, sd); circle(5 + sw * 0.6, 0.5, 1.8, sd);
    }
  } else {
    let l1 = [-3, -22, -4, 0], l2 = [3, -22, 4, 0];
    if (pose === 'pull') { l1 = [-2, -22, -13, 0]; l2 = [3, -22, 10, -1]; }
    else if (pose === 'run') { const k = Math.sin(t * 12); l1 = [-1, -22, -9 * k, -1]; l2 = [2, -22, 9 * k, 0]; }
    else if (pose === 'sit') { l1 = [-5, -14, -14, -6]; l2 = [5, -14, 14, -6]; }
    else if (pose === 'cower') { l1 = [-2, -22, -8, 0]; l2 = [3, -22, 7, -6]; }
    if (pose !== 'sit') {
      ctx.strokeStyle = sd; ctx.lineWidth = 5.5 * W; line(l1[0], l1[1], l1[2], l1[3]);
      ctx.strokeStyle = skin; line(l2[0], l2[1], l2[2], l2[3]);
      ctx.fillStyle = '#e8b830'; ctx.fillRect(l1[2] - 2.5, l1[3] - 3, 5, 1.6); ctx.fillRect(l2[2] - 2.5, l2[3] - 3, 5, 1.6);
    } else { ellipse(0, -8, 16, 7, sd); ellipse(-11, -5, 4, 3, sd); ellipse(11, -5, 4, 3, skin); }
    const dc = o.cloth || '#f4c430';
    ctx.fillStyle = lgrad(-11, 0, 11, 0, [shade(dc, -0.25), dc, shade(dc, -0.3)]);
    const bot = pose === 'sit' ? -9 : -11;
    ctx.beginPath(); ctx.moveTo(-10 * W, -31); ctx.lineTo(10 * W, -31); ctx.lineTo(11 * W, bot); ctx.lineTo(3, bot + 3); ctx.lineTo(0, -17); ctx.lineTo(-3, bot + 3); ctx.lineTo(-10 * W, bot); ctx.closePath(); ctx.fill();
    if (o.tiger) { ctx.strokeStyle = '#3a2410'; ctx.lineWidth = 1.4; for (let i = 0; i < 4; i++) line(-8 + i * 5, -28, -6 + i * 5, -20); }
    ctx.strokeStyle = shade(dc, -0.4); ctx.lineWidth = 0.7; line(-4, -29, -5, bot + 1); line(4, -29, 6, bot + 1);
    ctx.fillStyle = o.sash || '#c0392b'; ctx.fillRect(-10 * W, -32, 20 * W, 3);
    poly([2, -30, 6, -30, 5, -15, 2, -16], o.sash || '#c0392b');
  }
  // ---- torso ----
  ctx.fillStyle = lgrad(-9 * W, 0, 9 * W, 0, [sd, skin, skin, sd]);
  rrect(-8 * W, -48, 16 * W, 19, 6); ctx.fill();
  if (o.female) {
    ctx.fillStyle = o.blouse || shade(o.cloth || '#d1202f', -0.2); rrect(-7, -47, 14, 8, 4); ctx.fill();
    poly([-7, -47, -3, -48, 9, -31, 4, -30], o.cloth || '#d1202f');   // pallu
    ctx.fillStyle = '#e8b830'; ctx.fillRect(-8, -32, 16, 1.6);
  } else {
    ctx.strokeStyle = sd; ctx.lineWidth = 0.6; line(0, -44, 0, -38); circle(1, -33, 0.7, sd);
  }
  if (o.armor) {
    ellipse(-9 * W, -45, 5, 3.6, '#8d7018'); ellipse(9 * W, -45, 5, 3.6, '#b8962e');
    ctx.fillStyle = '#5a4a2a'; ctx.fillRect(-9 * W, -34, 18 * W, 3);
    circle(0, -33, 2, '#c0392b');
  }
  if (o.thread) { ctx.strokeStyle = '#f7e7b0'; ctx.lineWidth = 0.9; line(-6, -47, 6, -31); }
  if (o.rudraksha) { for (let i = 0; i < 9; i++) { const a = 0.4 + i / 8 * (Math.PI - 0.8); circle(Math.cos(a) * 7, -47 + Math.sin(a) * 9, 1, '#6a3a1a'); } }
  else if (!o.asura || o.crown === 'asuracrown') {
    ctx.strokeStyle = '#e8b830'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, -48, 6, 0.4, Math.PI - 0.4); ctx.stroke();
    circle(0, -42, 1.4, '#e0213d');
  }
  if (o.mala) { for (let i = 0; i < 13; i++) { const a = 0.35 + i / 12 * (Math.PI - 0.7); circle(Math.cos(a) * 9, -47 + Math.sin(a) * 16, 1.4, ['#ff5a7a', '#fff', '#ffd23f', '#5ac46a'][i % 4]); } }
  if (o.kaustubha) { circle(2, -40, 2.4, '#e0213d'); glow(2, -40, 8, '#ff6a7a', 0.5); }
  if (o.snake) { ctx.strokeStyle = '#2c8a5c'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(0, -47, 7, 0.1, Math.PI - 0.1); ctx.stroke(); ellipse(7, -49, 2.5, 3.5, '#2c8a5c'); circle(7.6, -50, 0.6, '#ffe14a'); }
  // ---- neck & head ----
  ctx.fillStyle = skin; ctx.fillRect(-2.5, -52, 5, 5);
  if (o.neel) { ctx.fillStyle = 'rgba(30,50,160,' + o.neel + ')'; ctx.fillRect(-2.6, -52, 5.2, 5); }
  const hy = -58;
  if (o.halo) { ctx.strokeStyle = 'rgba(255,215,90,0.85)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, hy - 4, 15, 0, Math.PI * 2); ctx.stroke(); glow(0, hy - 4, 20, '#ffe9a0', 0.35); }
  if (o.female) {
    ctx.strokeStyle = HAIR; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(-4, hy + 2); ctx.quadraticCurveTo(-10, hy + 14, -7 + Math.sin(t * 2) * 1.5, -30); ctx.stroke();
    circle(-7 + Math.sin(t * 2) * 1.5, -30, 2, '#fff');
    ellipse(-1.5, hy + 1, 7.5, 8.5, HAIR);
  }
  if (o.crown === 'jata') { ctx.strokeStyle = '#4a3020'; ctx.lineWidth = 2.4; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-3, hy - 2); ctx.quadraticCurveTo(-9 - i * 2, hy + 6, -8 - i * 1.5 + Math.sin(t * 1.5 + i) * 1.5, -34 + i * 2); ctx.stroke(); } }
  ellipse(0.5, hy, 6.6, 7.6, skin);
  ctx.globalAlpha *= 0.35; ellipse(-2.2, hy + 1, 4, 6.4, sd); ctx.globalAlpha /= 0.35;
  poly([6.6, hy - 1, 8.3, hy + 2.2, 6.3, hy + 2.8], skin);
  // eye, brow, mouth
  ellipse(3.7, hy - 1, 2.1, 1.15, o.asura ? '#ffe14a' : '#fff');
  circle(4.1, hy - 1, 0.95, o.asura ? '#c01010' : '#1a1a1a');
  ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 0.6; line(1.6, hy - 1.7, 6, hy - 1.3);
  ctx.strokeStyle = o.asura ? '#1a1a1a' : HAIR; ctx.lineWidth = o.asura ? 1.4 : 0.8;
  if (o.asura) line(1.2, hy - 4.6, 6.2, hy - 2.6); else { ctx.beginPath(); ctx.moveTo(1.6, hy - 3.2); ctx.quadraticCurveTo(3.8, hy - 4.2, 6, hy - 3.2); ctx.stroke(); }
  ctx.strokeStyle = o.female ? '#c2185b' : shade(skin, -0.45); ctx.lineWidth = 0.9; line(4.3, hy + 4, 6.1, hy + 3.7);
  if (o.asura) { poly([5, hy + 4, 6.2, hy + 4, 5.8, hy + 7.4], '#fff'); }
  if (o.mustache) { ctx.strokeStyle = HAIR; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(3.8, hy + 3.3); ctx.quadraticCurveTo(6, hy + 2.4, 7.6, hy + 3.6); ctx.stroke(); }
  if (o.female) circle(4.4, hy - 4.7, 0.9, '#d01d2c');
  if (o.tilak === 'vishnu') { ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(3.6, hy - 7.5); ctx.lineTo(3.9, hy - 4); ctx.lineTo(5.4, hy - 4); ctx.lineTo(5.6, hy - 7.5); ctx.stroke(); ctx.strokeStyle = '#e0213d'; line(4.6, hy - 7.5, 4.6, hy - 4.6); }
  if (o.tilak === 'shiva') { ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.6; for (let i = 0; i < 3; i++) line(1.5, hy - 6.6 + i * 1.1, 6.6, hy - 6.6 + i * 1.1); circle(4.6, hy - 5.5, 0.7, '#e0213d'); }
  // ear & earring
  ellipse(-2.6, hy + 0.5, 1.6, 2.5, sd);
  if (o.earring !== false) { circle(-2.6, hy + 4.6, 1.8, '#e8b830'); circle(-2.6, hy + 4.6, 0.8, '#e0213d'); }
  if (o.beard) { ctx.fillStyle = '#ece8e0'; ctx.beginPath(); ctx.moveTo(-2, hy + 2); ctx.quadraticCurveTo(2, hy + 18, 6, hy + 14); ctx.lineTo(7.4, hy + 3); ctx.lineTo(4, hy + 5); ctx.closePath(); ctx.fill(); }
  // ---- hair & crowns ----
  const c = o.crown;
  const gold = lgrad(-6, 0, 7, 0, ['#c9921e', '#ffe08a', '#d9a32a']);
  if (c !== 'jata' && c !== 'bun') { ctx.fillStyle = o.asura ? '#1a1010' : HAIR; ctx.beginPath(); ctx.arc(0.3, hy - 1, 7.3, Math.PI * 0.92, Math.PI * 2.05); ctx.fill(); ctx.fillRect(-7, hy - 2, 3, 7); }
  if (c === 'mukut') {
    poly([-6, hy - 4, 7, hy - 4, 6, hy - 12, 3, hy - 17, 0.5, hy - 22, -2, hy - 17, -5, hy - 12], gold);
    circle(0.5, hy - 10, 1.7, '#e0213d'); ctx.fillStyle = '#fff3c0'; ctx.fillRect(-6, hy - 5.5, 13, 1.5);
  } else if (c === 'kirita') {
    poly([-6.5, hy - 4, 7.5, hy - 4, 6.5, hy - 15, 4, hy - 25, 1, hy - 33, -2, hy - 25, -5, hy - 15], gold);
    ctx.strokeStyle = '#a06e14'; ctx.lineWidth = 0.6; for (let i = 0; i < 3; i++) line(-5 + i * 0.8, hy - 11 - i * 7, 6 - i * 1.4, hy - 11 - i * 7);
    circle(0.5, hy - 9, 1.9, '#e0213d'); circle(1, hy - 19, 1.3, '#2a7ad8'); circle(1, hy - 28, 1.1, '#5ac46a');
    ctx.fillStyle = '#fff3c0'; ctx.fillRect(-6.5, hy - 5.5, 14, 1.5);
  } else if (c === 'jata') {
    ellipse(-0.5, hy - 9, 6.5, 5, '#4a3020'); ellipse(-1, hy - 15, 4.5, 4.2, '#4a3020'); ellipse(0.3, hy - 4, 7.4, 3.4, '#4a3020');
    ctx.strokeStyle = '#6a4a30'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.arc(-1, hy - 13, 3, 0, 5); ctx.stroke();
    if (o.moon) { ctx.fillStyle = '#fff8d8'; ctx.beginPath(); ctx.arc(4, hy - 13, 3.6, 0.6, 3.9); ctx.arc(5, hy - 14.2, 3, 3.9, 0.6, true); ctx.fill(); glow(4, hy - 13, 8, '#fffbe0', 0.4); }
    if (o.ganga) { ctx.strokeStyle = 'rgba(150,210,255,0.8)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-2, hy - 18); ctx.quadraticCurveTo(-8, hy - 26, -12, hy - 20 + Math.sin(t * 4)); ctx.stroke(); }
  } else if (c === 'bun') {
    ellipse(0, hy - 6, 6.8, 3.8, '#d8d4cc'); ellipse(-0.5, hy - 11, 4, 3.6, '#d8d4cc');
  } else if (c === 'horns') {
    ctx.fillStyle = '#e0b030'; ctx.fillRect(-6.5, hy - 5, 13.5, 2);
    poly([-4, hy - 5, -9, hy - 13, -11, hy - 19, -6, hy - 12, -1, hy - 6], '#efe6cc');
    poly([3, hy - 6, 7, hy - 13, 10, hy - 19, 9, hy - 11, 6, hy - 5], '#efe6cc');
  } else if (c === 'asuracrown') {
    poly([-6.5, hy - 4, 7.5, hy - 4, 8, hy - 14, 5, hy - 9, 3, hy - 18, 0.5, hy - 10, -2, hy - 18, -4, hy - 9, -7, hy - 14], lgrad(-6, 0, 7, 0, ['#5a3a0a', '#d9a32a', '#5a3a0a']));
    poly([-6, hy - 6, -12, hy - 14, -13, hy - 22, -8, hy - 13], '#efe6cc'); poly([7, hy - 6, 12, hy - 14, 14, hy - 22, 10, hy - 12], '#efe6cc');
    circle(0.5, hy - 8, 1.8, '#00c853');
  } else if (c === 'tiara') {
    poly([-5, hy - 5, 6, hy - 5, 5, hy - 10, 2.5, hy - 8, 0.5, hy - 13, -1.5, hy - 8, -4, hy - 10], gold);
    circle(0.5, hy - 7.5, 1.2, '#e0213d');
    for (let i = 0; i < 4; i++) circle(-6 - i * 0.5, hy - 3 + i * 2.2, 1.3, '#fff');
  } else if (c === 'mukutF') {
    poly([-5.5, hy - 5, 6.5, hy - 5, 5.5, hy - 13, 3, hy - 18, 0.5, hy - 23, -2, hy - 18, -4.5, hy - 13], gold);
    circle(0.5, hy - 11, 1.6, '#e0213d');
  } else if (c === 'beak') {
    ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.arc(0.3, hy - 1, 7.5, Math.PI * 0.85, Math.PI * 2.1); ctx.fill();
    poly([5, hy - 3, 13, hy + 1, 6, hy + 4], '#f2c230');
    poly([-5, hy - 7, 7, hy - 7, 5, hy - 15, 1, hy - 19, -3, hy - 15], gold);
  }
  for (const a of arms) if (!a.back) drawArm(a, skin, false, t);
  ctx.restore();
}
function drawWings(t, color) {
  const flap = Math.sin(t * 5) * 0.25;
  for (const side of [-1, 1]) {
    ctx.save(); ctx.translate(side * 3, -44); ctx.rotate(side * (0.25 + flap));
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 - side * (0.3 + i * 0.22);
      const L = 34 - i * 3;
      ctx.fillStyle = i % 2 ? color : shade(color, -0.2);
      ctx.beginPath(); ctx.ellipse(Math.cos(a) * L / 2, Math.sin(a) * L / 2, L / 2, 4.5, a, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}

// cast presets
const CH = {
  deva: i => ({ skin: ['#f0c08e', '#f3c9a0', '#e6b07e'][i % 3], cloth: ['#f4c430', '#f08a2e', '#f5f0e6'][i % 3], sash: '#c0392b', crown: 'mukut', thread: true, scarf: ['#d1362f', '#3a8fd8', '#2fa86a'][i % 3] }),
  asura: i => ({ skin: ['#7a3b5a', '#3d6b4a', '#8a3a2a'][i % 3], cloth: ['#2a2a3a', '#5a1a1a', '#1f3a2a'][i % 3], sash: '#e0b030', crown: 'horns', asura: true, armor: true, big: true }),
  indra: () => ({ skin: '#f0c08e', cloth: '#f4c430', sash: '#c0392b', crown: 'mukut', scarf: '#d1362f', thread: true, mustache: true, items: [null, 'vajra'] }),
  vishnu: () => ({ skin: '#3f6fd1', cloth: '#f4c430', sash: '#e08a20', crown: 'kirita', halo: true, mala: true, kaustubha: true, tilak: 'vishnu', scarf: '#f08a2e', pose: 'four', items: ['conch', 'lotus', 'chakra', 'gada'], aura: '#ffd76b' }),
  shiva: () => ({ skin: '#9cbbe8', cloth: '#d8963c', tiger: true, sash: '#7a4a22', crown: 'jata', moon: true, ganga: true, snake: true, tilak: 'shiva', rudraksha: true, items: [null, 'trident'], earring: true }),
  parvati: () => ({ female: true, skin: '#f0c49a', cloth: '#2f9a5a', blouse: '#d1362f', crown: 'tiara' }),
  lakshmi: () => ({ female: true, skin: '#f3c9a0', cloth: '#d81b3a', blouse: '#f2c230', crown: 'mukutF', pose: 'four', items: ['lotus', 'coins', 'lotus', 'coins'], aura: '#ffd76b' }),
  mohini: () => ({ female: true, skin: '#f3c9a0', cloth: '#c2185b', blouse: '#7b1fa2', crown: 'tiara', pose: 'dance', scarf: '#ffb3d4', items: [null, 'pot'] }),
  durvasa: () => ({ skin: '#c98e5e', cloth: '#e8792e', sash: '#b8541a', crown: 'bun', beard: true, rudraksha: true, thin: true, items: ['staff', 'garland'] }),
  dhanvantari: () => ({ skin: '#4a7ad8', cloth: '#f4c430', crown: 'kirita', pose: 'four', items: ['conch', 'herbs', 'chakra', 'pot'], halo: true, aura: '#fff3b0', mala: true }),
  bali: () => Object.assign(CH.asura(0), { crown: 'asuracrown', items: [null, 'club'], skin: '#6a2f6a' }),
  varuni: () => ({ female: true, skin: '#e9b48a', cloth: '#6a1b9a', blouse: '#e0b030', crown: 'tiara', items: [null, 'cup'] }),
  apsara: i => ({ female: true, skin: '#f3c9a0', cloth: ['#ff6f91', '#4fc3f7', '#ffd54f'][i % 3], blouse: '#fff3e0', crown: 'tiara', pose: 'dance', scarf: '#fff3b0', ph: i * 1.3 }),
  garuda: () => ({ skin: '#e8a24a', cloth: '#c0392b', sash: '#e0b030', crown: 'beak', wings: '#d8662a', earring: true })
};

/* ================= creatures ================= */
function drawElephant(x, y, s, o = {}) {
  const t = time + (o.ph || 0);
  ctx.save(); ctx.translate(x, y); ctx.scale((o.f || 1) * s, s);
  const W = o.color || '#f4f1ea', Wd = shade(W, -0.16);
  for (const [lx, d] of [[-20, 1], [14, 1]]) { ctx.fillStyle = Wd; rrect(lx, -22, 10, 22, 3); ctx.fill(); }
  ctx.fillStyle = lgrad(0, -50, 0, -10, [W, Wd]); ctx.beginPath(); ctx.ellipse(0, -30, 32, 21, 0, 0, Math.PI * 2); ctx.fill();
  for (const lx of [-14, 20]) { ctx.fillStyle = W; rrect(lx, -20, 10, 20, 3); ctx.fill(); ctx.fillStyle = '#e8b830'; ctx.fillRect(lx, -6, 10, 2); }
  // caparison
  if (o.ornate !== false) {
    ctx.fillStyle = '#b71c1c'; ctx.beginPath(); ctx.moveTo(-18, -48); ctx.lineTo(14, -48); ctx.lineTo(16, -26); ctx.lineTo(-20, -26); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8b830'; ctx.fillRect(-20, -28, 36, 2.5); for (let i = 0; i < 7; i++) circle(-17 + i * 5.5, -24, 1.6, '#e8b830');
    ctx.strokeStyle = '#e8b830'; ctx.lineWidth = 0.8; ctx.strokeRect(-14, -45, 24, 14);
  }
  // head, ear, trunk, tusks
  ellipse(30, -36, 15, 15, W);
  ellipse(23, -36, 10, 14, Wd);
  const sw = Math.sin(t * 1.6) * 3;
  ctx.strokeStyle = W; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(40, -30); ctx.quadraticCurveTo(48 + sw, -12, 42 + sw, -2); ctx.stroke();
  ctx.lineWidth = 4.5; ctx.beginPath(); ctx.moveTo(42 + sw, -2); ctx.quadraticCurveTo(38 + sw, 2, 37 + sw, -3); ctx.stroke();
  ctx.strokeStyle = '#fffdf6'; ctx.lineWidth = 2.6;
  line(36, -26, 48, -22); line(35, -24, 45, -16);
  if (o.four) { line(33, -25, 44, -18); line(33, -27, 43, -27); }
  circle(34, -40, 1.6, '#1a1a1a');
  // headdress
  poly([22, -48, 38, -48, 36, -40, 24, -40], '#e8b830'); circle(30, -44, 2, '#e0213d');
  ctx.restore();
}
function drawCow(x, y, s, o = {}) {
  const t = time + (o.ph || 0);
  ctx.save(); ctx.translate(x, y); ctx.scale((o.f || 1) * s, s);
  if (o.winged) {
    for (let i = 0; i < 7; i++) { const a = Math.PI * 1.05 + i * 0.16; ctx.strokeStyle = '#2a8a6a'; ctx.lineWidth = 1; line(-24, -26, -24 + Math.cos(a) * 30, -26 + Math.sin(a) * 30); circle(-24 + Math.cos(a) * 30, -26 + Math.sin(a) * 30, 4, '#1e88e5'); circle(-24 + Math.cos(a) * 30, -26 + Math.sin(a) * 30, 2, '#ffd23f'); }
    ctx.save(); ctx.translate(-2, -36); ctx.rotate(-0.4 + Math.sin(t * 4) * 0.15);
    for (let i = 0; i < 4; i++) ellipse(-6 - i * 4, -10 - i * 3, 12 - i, 3.5, i % 2 ? '#fff3d0' : '#ffe0a0', -0.6);
    ctx.restore();
  }
  ctx.strokeStyle = '#ddd6c6'; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
  line(-14, -16, -15, 0); line(-6, -16, -6, 0); line(10, -16, 10, 0); line(16, -16, 17, 0);
  ellipse(0, -24, 23, 12, '#fbf8f0'); ellipse(-7, -26, 5, 4, '#c98a5a'); ellipse(8, -21, 4, 3, '#c98a5a');
  ellipse(6, -34, 6, 4, '#fbf8f0');
  ellipse(25, -31, 8, 7, '#fbf8f0'); ellipse(30, -28, 4, 3.5, '#f5c6a5');
  poly([21, -37, 17, -46, 23, -38], '#e0b030'); poly([27, -37, 30, -46, 25, -38], '#e0b030');
  circle(27, -33, 1.4, '#111');
  ellipse(4, -13, 5, 3, '#f5a3b8');
  ctx.strokeStyle = '#ddd6c6'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-22, -26); ctx.quadraticCurveTo(-28, -16, -25, -8); ctx.stroke();
  for (let i = 0; i < 7; i++) circle(18 + i * 1.4, -27 + i * 2, 1.4, ['#ff9a2e', '#fff', '#ff5a7a'][i % 3]);
  ctx.restore();
}
function drawHorse(x, y, s, o = {}) {
  const t = time + (o.ph || 0);
  ctx.save(); ctx.translate(x, y); ctx.scale((o.f || 1) * s, s);
  ctx.save(); ctx.translate(-4, -34); ctx.rotate(-0.5 + Math.sin(t * 5) * 0.2);
  for (let i = 0; i < 5; i++) ellipse(-6 - i * 5, -8 - i * 3, 14 - i, 3.4, i % 2 ? '#fffdf0' : '#e8f0ff', -0.7);
  ctx.restore();
  ctx.strokeStyle = '#e4e4ea'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  const g = Math.sin(t * 6) * 4;
  line(-15, -18, -17 - g, 0); line(-7, -18, -6 + g, 0); line(10, -18, 13 + g, -2); line(16, -18, 20 - g, 0);
  ellipse(0, -25, 22, 10, '#fbfbff');
  for (let k = -3; k <= 3; k++) {
    const hx = 26 + k * 3.2, hy = -44 - Math.abs(k) * -1.2 - (3 - Math.abs(k)) * 2;
    ctx.strokeStyle = '#fbfbff'; ctx.lineWidth = 4.5; line(14, -28, hx - 3, hy + 4);
    ellipse(hx, hy, 6, 3.5, '#fbfbff', 0.5);
    circle(hx + 1, hy - 1.5, 0.8, '#111');
    ctx.strokeStyle = '#e8c06a'; ctx.lineWidth = 1.6; line(hx - 6, hy - 1, hx - 9, hy + 5);
  }
  ctx.strokeStyle = '#e8c06a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-22, -26); ctx.quadraticCurveTo(-32, -22, -30, -10); ctx.stroke();
  ctx.restore();
}
function drawTortoise(x, y, s, o = {}) {
  const t = time + (o.ph || 0);
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ellipse(-58, -6 + Math.sin(t) * 1.5, 16, 11, '#7aa65a'); circle(-66, -10 + Math.sin(t) * 1.5, 2.2, '#111');
  ellipse(-40, 8, 16, 7, '#6f9a52', -0.4); ellipse(42, 8, 16, 7, '#6f9a52', 0.4);
  ctx.fillStyle = lgrad(0, -46, 0, 6, ['#9cc46a', '#4f7a3e', '#2f5a2e']);
  ctx.beginPath(); ctx.ellipse(0, 4, 54, 46, 0, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = '#2a4a22'; ctx.lineWidth = 1.6;
  for (let r = 0; r < 2; r++) for (let i = -2 + r * 0.5; i <= 2 - r * 0.5; i++) {
    const cx = i * 20, cy = -10 - r * 18;
    ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; ctx.lineTo(cx + Math.cos(a) * 9, cy + Math.sin(a) * 8); } ctx.closePath(); ctx.stroke();
  }
  ctx.fillStyle = '#d9b84a'; ctx.fillRect(-54, 1, 108, 4);
  glow(0, -20, 70, '#fff3b0', o.glow || 0.15);
  ctx.restore();
}
function drawGarudaFlying(x, y, s, carry) {
  if (carry) {
    ctx.save(); ctx.translate(x + 4 * s, y + 18 * s); ctx.scale(s, s);
    ctx.fillStyle = lgrad(-30, 0, 30, 0, ['#5a4636', '#8c705a', '#4a3a2c']);
    ctx.beginPath(); ctx.moveTo(-30, 40); ctx.lineTo(-6, -10); ctx.lineTo(6, -10); ctx.lineTo(30, 40); ctx.closePath(); ctx.fill();
    for (let i = 0; i < 8; i++) circle(-16 + hash(i, 1) * 32, 4 + hash(i, 2) * 30, 3, '#4f8a3e');
    ctx.strokeStyle = '#8a6a4a'; ctx.lineWidth = 1; for (let i = 0; i < 5; i++) line(-20 + i * 9, 40, -18 + i * 9 + hash(i, 3) * 6, 50 + hash(i, 4) * 8);
    ctx.restore();
  }
  drawFigure(x, y, Object.assign(CH.garuda(), { s, pose: 'raise', lean: -0.5, arms: [{ to: [2, -24], back: true }, { to: [6, -24] }] }));
}
function drawSerpentBody(x1, x2, y, phase, thick, glowA = 0) {
  if (glowA > 0) { ctx.strokeStyle = 'rgba(255,220,120,' + 0.45 * glowA + ')'; ctx.lineWidth = thick + 8; ctx.lineCap = 'round'; line(x1, y, x2, y); }
  ctx.strokeStyle = lgrad(0, y - thick / 2, 0, y + thick / 2, ['#1d5a42', '#3aa57e', '#1d5a42']); ctx.lineWidth = thick; ctx.lineCap = 'round';
  ctx.beginPath();
  const n = Math.max(2, Math.floor(Math.abs(x2 - x1) / 8));
  for (let i = 0; i <= n; i++) { const x = lerp(x1, x2, i / n); const yy = y + Math.sin(x * 0.05 + time * 2) * 1.2; if (i === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy); }
  ctx.stroke();
  ctx.strokeStyle = '#c8ecb0'; ctx.lineWidth = thick * 0.28; line(x1, y + thick * 0.24, x2, y + thick * 0.24);
  ctx.fillStyle = '#16463a';
  const step = 12, off = ((phase % step) + step) % step;
  const lo = Math.min(x1, x2), hi = Math.max(x1, x2);
  for (let x = lo + off; x < hi; x += step) { ctx.beginPath(); ctx.moveTo(x, y - thick * 0.45); ctx.lineTo(x + 4.5, y - thick * 0.08); ctx.lineTo(x - 4.5, y - thick * 0.08); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,230,140,0.5)';
  for (let x = lo + off + 6; x < hi; x += step * 2) circle(x, y - thick * 0.2, 1.1, 'rgba(255,230,140,0.6)');
}
function drawVasukiHead(x, y, s, o = {}) {
  const t = time;
  ctx.save(); ctx.translate(x, y); ctx.scale((o.f || 1) * s, s);
  if (o.fire > 0) { for (let i = 0; i < 3; i++) glow(26 + i * 10, -14, 18, '#ff7a2a', 0.35 * o.fire); }
  // five hoods fanned behind the head
  for (let k = -2; k <= 2; k++) {
    const hx = k * 8, hy = -18 - (2 - Math.abs(k)) * 4;
    ellipse(hx, hy, 9, 15, '#2c7a5c'); ellipse(hx, hy + 2, 5.5, 10, '#9fd6a0');
    for (let j = 0; j < 3; j++) ellipse(hx, hy - 4 + j * 5, 3, 1.2, '#2c7a5c');
  }
  circle(0, -34, 3, '#e0213d'); glow(0, -34, 10, '#ff5a6a', 0.6);
  ellipse(10, -22, 11, 8, '#2c7a5c', 0.25);
  circle(13, -25, 2.4, '#ffe14a'); ellipse(13.5, -25, 0.8, 2, '#000');
  const open = o.open || 0;
  poly([16, -20, 26, -18 + open * 2, 16, -16 + open * 4], '#2c7a5c');
  if (open > 0.2) { poly([18, -18, 19, -14, 20, -18], '#fff'); }
  ctx.strokeStyle = '#d42a3a'; ctx.lineWidth = 1.2;
  const tf = Math.sin(t * 9) > 0.3 ? 6 : 0;
  line(24, -18, 24 + tf, -18); line(24 + tf, -18, 27 + tf, -20); line(24 + tf, -18, 27 + tf, -16);
  ctx.restore();
}
function drawSunFace(x, y, r, o = {}) {
  ctx.save(); ctx.translate(x, y);
  glow(0, 0, r * 2.6, '#ffd76b', 0.55);
  ctx.save(); ctx.rotate(time * 0.3);
  for (let i = 0; i < 16; i++) { ctx.rotate(Math.PI / 8); poly([-r * 0.18, -r * 1.05, r * 0.18, -r * 1.05, 0, -r * (i % 2 ? 1.45 : 1.7)], '#ffb52e'); }
  ctx.restore();
  ctx.fillStyle = lgrad(0, -r, 0, r, ['#fff3a0', '#ffc52e']); ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  if (o.face !== false) {
    ctx.strokeStyle = '#b8701a'; ctx.lineWidth = r * 0.07;
    ctx.beginPath(); ctx.arc(-r * 0.35, -r * 0.1, r * 0.14, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    ctx.beginPath(); ctx.arc(r * 0.35, -r * 0.1, r * 0.14, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    ctx.beginPath(); if (o.shout) ctx.ellipse(0, r * 0.38, r * 0.16, r * 0.2, 0, 0, Math.PI * 2); else ctx.arc(0, r * 0.2, r * 0.3, 0.3, Math.PI - 0.3); ctx.stroke();
    circle(-r * 0.55, r * 0.2, r * 0.12, 'rgba(255,120,60,0.4)'); circle(r * 0.55, r * 0.2, r * 0.12, 'rgba(255,120,60,0.4)');
  }
  ctx.restore();
}
function drawMoonFace(x, y, r, o = {}) {
  ctx.save(); ctx.translate(x, y);
  glow(0, 0, r * 2.2, '#e8f0ff', 0.4);
  ctx.fillStyle = lgrad(-r, -r, r, r, ['#ffffff', '#cfd8e8']); ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  circle(-r * 0.4, -r * 0.4, r * 0.16, 'rgba(160,170,200,0.35)'); circle(r * 0.45, r * 0.45, r * 0.12, 'rgba(160,170,200,0.35)');
  if (o.face !== false) {
    ctx.strokeStyle = '#6a7aa0'; ctx.lineWidth = r * 0.06;
    ctx.beginPath(); ctx.arc(-r * 0.32, -r * 0.05, r * 0.12, 0.2, Math.PI - 0.2); ctx.stroke();
    ctx.beginPath(); ctx.arc(r * 0.32, -r * 0.05, r * 0.12, 0.2, Math.PI - 0.2); ctx.stroke();
    ctx.beginPath(); if (o.shout) ctx.ellipse(0, r * 0.38, r * 0.14, r * 0.18, 0, 0, Math.PI * 2); else ctx.arc(0, r * 0.25, r * 0.22, 0.4, Math.PI - 0.4); ctx.stroke();
  }
  ctx.restore();
}
function drawRahu(x, y, s, a = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.globalAlpha *= a;
  for (let i = 0; i < 5; i++) circle(-14 - i * 7 + Math.sin(time * 3 + i) * 2, 10 + i * 4, 9 - i, 'rgba(40,20,60,' + (0.5 - i * 0.08) + ')');
  ellipse(0, 0, 20, 22, '#2a2f6a');
  poly([-16, -12, 18, -12, 20, -28, 12, -20, 8, -34, 2, -22, -4, -34, -8, -20, -18, -28], lgrad(-16, 0, 16, 0, ['#4a2a0a', '#d9a32a', '#4a2a0a']));
  ellipse(6, -4, 4, 2.4, '#ffe14a'); circle(7, -4, 1.4, '#c01010');
  ellipse(-6, -4, 4, 2.4, '#ffe14a'); circle(-5, -4, 1.4, '#c01010');
  ctx.fillStyle = '#12082a'; ctx.beginPath(); ctx.ellipse(0, 10, 10, 6 + Math.sin(time * 4) * 2, 0, 0, Math.PI * 2); ctx.fill();
  poly([-6, 5, -4, 11, -2, 5], '#fff'); poly([2, 5, 4, 11, 6, 5], '#fff');
  ctx.restore();
}
function drawKetu(x, y, s, a = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.globalAlpha *= a;
  ctx.strokeStyle = '#3a2a6a'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0);
  for (let i = 1; i < 8; i++) ctx.lineTo(i * 8, Math.sin(time * 3 + i * 0.8) * 8);
  ctx.stroke();
  ctx.fillStyle = '#ff7a2a'; for (let i = 0; i < 6; i++) circle(-4 - i * 3, Math.sin(time * 9 + i) * 3, 4 - i * 0.5, i % 2 ? '#ffd23f' : '#ff7a2a');
  ctx.restore();
}
function drawSudarshana(x, y, r, a = 1) {
  ctx.save(); ctx.translate(x, y); ctx.globalAlpha *= a;
  glow(0, 0, r * 3, '#ffd76b', 0.6);
  ctx.rotate(time * 18);
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = r * 0.18; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 12; i++) { const an = i * Math.PI / 6; ctx.lineWidth = r * 0.06; line(0, 0, Math.cos(an) * r, Math.sin(an) * r); poly([Math.cos(an) * r * 1.05, Math.sin(an) * r * 1.05, Math.cos(an + 0.25) * r * 1.6, Math.sin(an + 0.25) * r * 1.6, Math.cos(an + 0.4) * r * 1.05, Math.sin(an + 0.4) * r * 1.05], '#ff9a2e'); }
  circle(0, 0, r * 0.25, '#fff6c8');
  ctx.restore();
}
function drawPalace(x, y, s, col = '#e8b830', a = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.globalAlpha *= a;
  const dk = shade(col, -0.3);
  ctx.fillStyle = dk; ctx.fillRect(-40, -18, 80, 18);
  ctx.fillStyle = col; for (let i = 0; i < 9; i++) ctx.fillRect(-38 + i * 9.5, -16, 3, 14);
  ctx.fillStyle = shade(col, 0.2); ctx.fillRect(-42, -20, 84, 3);
  for (const [tx, th, tw] of [[-26, 30, 14], [26, 30, 14], [0, 52, 22]]) {
    ctx.fillStyle = lgrad(tx - tw, 0, tx + tw, 0, [dk, col, dk]);
    ctx.beginPath(); ctx.moveTo(tx - tw, -20); ctx.quadraticCurveTo(tx - tw * 0.8, -20 - th * 0.7, tx, -20 - th); ctx.quadraticCurveTo(tx + tw * 0.8, -20 - th * 0.7, tx + tw, -20); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.15)'; ctx.lineWidth = 0.8; for (let k = 1; k < 4; k++) line(tx - tw * (1 - k * 0.22), -20 - th * k * 0.22, tx + tw * (1 - k * 0.22), -20 - th * k * 0.22);
    circle(tx, -22 - th, 2.6, '#fff3b0');
    ctx.strokeStyle = '#7a4a22'; ctx.lineWidth = 0.8; line(tx, -24 - th, tx, -36 - th);
    poly([tx, -36 - th, tx + 9, -33 - th + Math.sin(time * 4 + tx) * 1, tx, -31 - th], '#ff7a1a');
  }
  ctx.fillStyle = '#3a2210'; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-6, -10); ctx.arc(0, -10, 6, Math.PI, 0); ctx.lineTo(6, 0); ctx.fill();
  ctx.restore();
}
function drawCloudBank(x, y, w, col, a = 1) {
  ctx.save(); ctx.globalAlpha *= a;
  for (let i = 0; i < 7; i++) {
    const cx = x + (i - 3) * w / 7, r = w / 7 * (0.9 + hash(i, Math.round(x)) * 0.6);
    ctx.fillStyle = lgrad(0, y - r, 0, y + r, [col, shade(col, -0.12)]);
    ctx.beginPath(); ctx.arc(cx, y - Math.sin(i / 6 * Math.PI) * r * 0.6, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = col; ctx.fillRect(x - w / 2, y, w, w * 0.08);
  ctx.restore();
}
function drawBigLotus(x, y, s, open = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ellipse(-26, 4, 22, 6, '#2f8a4a', -0.15); ellipse(26, 4, 22, 6, '#2f8a4a', 0.15);
  for (let layer = 0; layer < 3; layer++) {
    const n = 9 - layer * 2, spread = (1.3 - layer * 0.3) * open, len = 24 - layer * 5;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (i - (n - 1) / 2) * (spread / (n - 1)) * 2;
      ctx.save(); ctx.rotate(a + Math.PI / 2);
      ctx.fillStyle = lgrad(0, 0, 0, -len, [layer === 2 ? '#ff8fbf' : '#ff6fa8', '#ffe0ee']);
      ctx.beginPath(); ctx.ellipse(0, -len / 2, 6 - layer, len / 2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
  circle(0, -3, 4, '#ffd23f');
  ctx.restore();
}
function drawPoisonCloud(x, y, r, a = 1, eyes = true) {
  if (r < 1) return;
  ctx.save(); ctx.globalAlpha *= a;
  glow(x, y, r * 1.6, '#6a2a8a', 0.4);
  for (let i = 0; i < 10; i++) {
    const an = i / 10 * 6.28 + time * 0.5, rr = r * (0.5 + 0.25 * Math.sin(time * 2 + i));
    circle(x + Math.cos(an) * rr, y + Math.sin(an) * rr * 0.55, r * 0.42, i % 2 ? '#3a1050' : '#5a1a7a');
  }
  circle(x, y, r * 0.55, '#1e0630');
  if (eyes && r > 18) { ellipse(x - r * 0.2, y - r * 0.08, r * 0.09, r * 0.05, '#d27bff'); ellipse(x + r * 0.2, y - r * 0.08, r * 0.09, r * 0.05, '#d27bff'); }
  ctx.restore();
}
function drawConchBig(x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.rotate(-0.4);
  ctx.fillStyle = lgrad(-14, -20, 14, 20, ['#ffffff', '#efe4cc']); ctx.beginPath(); ctx.moveTo(0, -26); ctx.quadraticCurveTo(18, -12, 12, 14); ctx.quadraticCurveTo(0, 24, -12, 14); ctx.quadraticCurveTo(-18, -12, 0, -26); ctx.fill();
  ctx.strokeStyle = '#d9c7a0'; ctx.lineWidth = 1.4; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(0, -10 + i * 7, 9 - i, 0.3, Math.PI - 0.3); ctx.stroke(); }
  ellipse(2, 10, 6, 4, '#f5c6a5');
  ctx.fillStyle = '#e8b830'; ctx.fillRect(-12, -2, 24, 2);
  ctx.restore();
}
function drawBowBig(x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.strokeStyle = lgrad(0, -30, 0, 30, ['#e8b830', '#8a4a1a', '#e8b830']); ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-6, -30); ctx.quadraticCurveTo(22, -16, 8, 0); ctx.quadraticCurveTo(22, 16, -6, 30); ctx.stroke();
  ctx.strokeStyle = '#f0f0f0'; ctx.lineWidth = 1; line(-6, -30, -6, 30);
  ctx.strokeStyle = '#7a4a22'; ctx.lineWidth = 1.6; line(-18, 0, 26, 0); poly([30, 0, 24, -3, 24, 3], '#d8dde6');
  circle(8, 0, 3, '#e0213d');
  ctx.restore();
}
function drawGem(x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  glow(0, 0, 30, '#ff6a7a', 0.6);
  ctx.strokeStyle = '#e0b030'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 2, 20, 0, Math.PI * 2); ctx.stroke();
  poly([0, -16, 15, -3, 0, 20, -15, -3], '#d0102d'); poly([0, -16, 7, -3, 0, 20, -7, -3], '#ff5a6a'); poly([-15, -3, 15, -3, 0, 0], '#ffb0b8');
  ctx.save(); ctx.rotate(time); ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillRect(-1, -24, 2, 8); ctx.restore();
  ctx.restore();
}
function drawTree(x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = '#6a3e1a'; ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(-3, -24); ctx.lineTo(3, -24); ctx.lineTo(5, 0); ctx.fill();
  ctx.strokeStyle = '#6a3e1a'; ctx.lineWidth = 2.5; line(0, -18, -12, -28); line(0, -20, 12, -30);
  for (let i = 0; i < 9; i++) circle(Math.cos(i * 0.7) * 16, -34 + Math.sin(i * 1.3) * 9, 10, i % 2 ? '#2f8a4a' : '#3da35a');
  for (let i = 0; i < 18; i++) circle(hash(i, 1) * 40 - 20, -46 + hash(i, 2) * 26, 2.2, ['#fff', '#ff9a2e', '#ffd23f'][i % 3]);
  ctx.restore();
}
function drawPot(x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  glow(0, -6, 34, '#fff3b0', 0.7);
  ctx.fillStyle = lgrad(-16, 0, 16, 0, ['#a06e14', '#ffe08a', '#b8862a']);
  ctx.beginPath(); ctx.ellipse(0, 2, 16, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(-7, -20, 14, 10); ellipse(0, -20, 11, 3.5, '#ffe08a'); ellipse(0, -20, 8, 2.2, '#fff6c8');
  ctx.fillStyle = '#c0392b'; ctx.fillRect(-16, 0, 32, 3);
  for (let i = 0; i < 5; i++) poly([-12 + i * 6, 3, -9 + i * 6, 9, -6 + i * 6, 3], '#e0b030');
  for (let i = 0; i < 6; i++) circle(Math.sin(time * 3 + i) * 6, -24 - ((time * 20 + i * 7) % 30), 1.8, 'rgba(255,250,210,0.9)');
  ctx.restore();
}

/* ================= codex / treasure icons ================= */
function drawIcon(key, x, y, s = 1, plain = false) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  if (!plain) {
    glow(0, 0, 54, '#fff0b4', 0.75);
    ctx.save(); ctx.rotate(time * 0.4); ctx.fillStyle = 'rgba(255,230,140,0.22)';
    for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); poly([-3, -26, 3, -26, 0, -56], 'rgba(255,230,140,0.22)'); }
    ctx.restore();
  }
  switch (key) {
    case 'halahala': drawPoisonCloud(0, 0, 26, 1); break;
    case 'kamadhenu': drawCow(-2, 22, 0.9, { winged: true }); break;
    case 'horse': drawHorse(-2, 22, 0.85); break;
    case 'airavata': drawElephant(-8, 26, 0.72, { four: true }); break;
    case 'kaustubha': drawGem(0, 0, 0.9); break;
    case 'parijata': drawTree(0, 26, 0.85); break;
    case 'apsaras': drawFigure(-10, 30, Object.assign(CH.apsara(0), { s: 0.62 })); drawFigure(10, 32, Object.assign(CH.apsara(1), { s: 0.55, f: -1 })); break;
    case 'varuni': drawFigure(0, 32, Object.assign(CH.varuni(), { s: 0.68 })); break;
    case 'chandra': drawMoonFace(0, 0, 20); ctx.fillStyle = 'rgba(20,20,60,0.0)'; break;
    case 'panchajanya': drawConchBig(0, 0, 0.9); break;
    case 'sharanga': drawBowBig(0, 0, 0.9); break;
    case 'lakshmi': drawBigLotus(0, 30, 0.75); drawFigure(0, 26, Object.assign(CH.lakshmi(), { s: 0.55, pose: 'four', aura: null })); break;
    case 'dhanvantari': drawFigure(0, 32, Object.assign(CH.dhanvantari(), { s: 0.62, aura: null })); break;
    case 'amrita': drawPot(0, 6, 0.9); break;
    case 'kurma': drawTortoise(0, 18, 0.48, { glow: 0.3 }); break;
    case 'neelakantha': drawFigure(0, 32, Object.assign(CH.shiva(), { s: 0.62, neel: 1, pose: 'bless' })); break;
    case 'mohini': drawFigure(0, 32, Object.assign(CH.mohini(), { s: 0.62 })); break;
    case 'rahuketu': drawRahu(-8, -4, 0.8); drawKetu(10, 16, 0.6); break;
  }
  ctx.restore();
}

/* ================= world: sky, ocean, mountain, shores ================= */
const LOOKS = {
  dawn: { sky: ['#2a1f4e', '#c8607a', '#f7a86a', '#ffe0a8'], far: ['#7a5a8a', '#9a6a7a'], sun: [0.17, 0.32, '#fff1c1'], palace: true },
  day: { sky: ['#2f7fcf', '#6fbde8', '#c8ecfb', '#f2fbff'], far: ['#7f9fc4', '#a5c0d8'], sun: [0.84, 0.16, '#fffbe0'], palace: true, birds: true },
  dusk: { sky: ['#120a24', '#3a1a4a', '#7a3a6a', '#c47a8a'], far: ['#3a1f4a', '#5a2a5a'], sun: [0.8, 0.44, '#ffb38a'], stars: true },
  gold: { sky: ['#4a2010', '#b8581a', '#f0a03a', '#ffe9b0'], far: ['#a8602a', '#c8803a'], sun: [0.5, 0.12, '#fff3c0'], palace: true, rays: true },
  night: { sky: ['#03061a', '#0e1446', '#2a2a6a', '#5a3a7a'], far: ['#1e1e4a', '#2a2a5a'], stars: true, aurora: true, moon: [0.86, 0.2] }
};
const seaY = () => Math.round(H * 0.67);
const ropeY = () => Math.round(H * 0.5);
function buildSky(look) {
  const key = look + VW + '_' + scale.toFixed(2);
  if (skyCache.key === key) return skyCache.canvas;
  const L = LOOKS[look];
  const c = skyCache.canvas || document.createElement('canvas');
  c.width = Math.ceil(VW * scale); c.height = Math.ceil(H * scale);
  const saved = ctx;
  const cx2 = c.getContext('2d');
  // temporarily draw into the cache with the same helpers
  window.__ctxSwap = cx2;
  drawSkyStatic(cx2, L);
  skyCache.key = key; skyCache.canvas = c;
  return c;
}
function drawSkyStatic(c2, L) {
  c2.setTransform(scale, 0, 0, scale, 0, 0);
  const sy = seaY();
  const g = c2.createLinearGradient(0, 0, 0, sy);
  L.sky.forEach((col, i) => g.addColorStop(i / (L.sky.length - 1), col));
  c2.fillStyle = g; c2.fillRect(0, 0, VW, H);
  if (L.stars) for (let i = 0; i < 120; i++) { const s = hash(i, 9); c2.fillStyle = 'rgba(255,255,255,' + (0.2 + s * 0.7) + ')'; c2.beginPath(); c2.arc(hash(i, 1) * VW, hash(i, 2) * sy * 0.8, s * 1.3, 0, 7); c2.fill(); }
  if (L.sun) { const [fx, fy, col] = L.sun; const x = fx * VW, y = fy * H; const rg = c2.createRadialGradient(x, y, 0, x, y, 130); rg.addColorStop(0, col); rg.addColorStop(0.18, col); rg.addColorStop(0.19, rgba(col.length === 7 ? col : '#ffffff', 0.5)); rg.addColorStop(1, 'rgba(255,255,255,0)'); c2.fillStyle = rg; c2.fillRect(x - 130, y - 130, 260, 260); }
  if (L.moon) { const x = L.moon[0] * VW, y = L.moon[1] * H; const rg = c2.createRadialGradient(x, y, 0, x, y, 70); rg.addColorStop(0, 'rgba(230,240,255,0.5)'); rg.addColorStop(1, 'rgba(230,240,255,0)'); c2.fillStyle = rg; c2.fillRect(x - 70, y - 70, 140, 140); c2.fillStyle = '#f4f6ff'; c2.beginPath(); c2.arc(x, y, 16, 0, 7); c2.fill(); c2.fillStyle = L.sky[1]; c2.beginPath(); c2.arc(x + 7, y - 4, 14, 0, 7); c2.fill(); }
  // two layers of distant ranges
  L.far.forEach((col, k) => {
    c2.fillStyle = col; c2.beginPath(); c2.moveTo(0, sy);
    for (let x = 0; x <= VW + 10; x += 10) { const yy = sy - 30 - k * -12 - (Math.sin(x * 0.012 + k * 3) * 0.5 + Math.sin(x * 0.031 + k) * 0.3 + Math.sin(x * 0.07) * 0.1) * (40 - k * 12); c2.lineTo(x, yy); }
    c2.lineTo(VW, sy); c2.closePath(); c2.fill();
    c2.fillStyle = 'rgba(255,255,255,' + (0.08 + k * 0.05) + ')'; c2.fillRect(0, sy - 18 + k * 6, VW, 18);
  });
}
function drawSkyDynamic(look, darken = 0) {
  const L = LOOKS[look];
  if (L.rays) { ctx.save(); ctx.translate(L.sun[0] * VW, L.sun[1] * H); ctx.rotate(time * 0.05); for (let i = 0; i < 14; i++) { ctx.rotate(Math.PI / 7); poly([-6, 0, 6, 0, 30, -VW], 'rgba(255,240,190,0.06)'); } ctx.restore(); }
  if (L.aurora) {
    for (let k = 0; k < 3; k++) {
      ctx.fillStyle = ['rgba(90,220,170,0.09)', 'rgba(140,120,255,0.08)', 'rgba(255,120,200,0.06)'][k];
      ctx.beginPath(); ctx.moveTo(0, 40 + k * 18);
      for (let x = 0; x <= VW; x += 20) ctx.lineTo(x, 40 + k * 18 + Math.sin(x * 0.01 + time * 0.4 + k) * 16);
      for (let x = VW; x >= 0; x -= 20) ctx.lineTo(x, 80 + k * 18 + Math.sin(x * 0.013 + time * 0.3 + k) * 14);
      ctx.fill();
    }
  }
  if (L.palace) {
    const a = look === 'day' ? 0.55 : 0.4;
    drawCloudBank(VW * 0.12, 92, 150, look === 'dawn' ? '#ffd2c0' : '#ffffff', a + 0.1);
    drawPalace(VW * 0.12, 90, 0.55, '#f2c84a', a);
  }
  const night = look === 'night' || look === 'dusk';
  for (let i = 0; i < 5; i++) {
    const x = ((hash(i, 3) * VW * 1.4 + time * (5 + i * 2)) % (VW + 240)) - 120, y = 40 + hash(i, 4) * 100;
    drawCloudBank(x, y, 70 + hash(i, 5) * 60, night ? '#3a3060' : look === 'gold' ? '#ffe0b0' : '#ffffff', night ? 0.35 : 0.55);
  }
  if (L.birds) for (let i = 0; i < 4; i++) { const x = (time * 30 + i * 70) % (VW + 100) - 50, y = 70 + i * 8 + Math.sin(time + i) * 5, w = Math.sin(time * 8 + i) * 3; ctx.strokeStyle = 'rgba(30,40,60,0.6)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x - 5, y - w); ctx.lineTo(x, y); ctx.lineTo(x + 5, y - w); ctx.stroke(); }
  if (darken > 0) { ctx.fillStyle = 'rgba(30,0,50,' + darken + ')'; ctx.fillRect(0, 0, VW, seaY()); }
}
function drawOcean(spin, look, o = {}) {
  const sy = seaY(), cx = VW / 2;
  const night = look === 'night' || look === 'dusk';
  ctx.fillStyle = lgrad(0, sy, 0, H, night ? ['#c8cce8', '#8a90c0', '#6a6aa0'] : look === 'gold' ? ['#fff4dc', '#f4d8a8', '#e0b880'] : ['#fbfdff', '#e4eefa', '#bcd6ee']);
  ctx.fillRect(0, sy, VW, H - sy);
  if (o.dark) { ctx.fillStyle = 'rgba(30,5,45,' + o.dark * 0.7 + ')'; ctx.fillRect(0, sy, VW, H - sy); }
  if (o.glow) glow(cx, sy + 30, 280, '#ffd25a', 0.6 * o.glow);
  // shimmer bands
  for (let i = 0; i < 9; i++) {
    const y = sy + 8 + i * i * 1.9, a = 0.25 - i * 0.02;
    ctx.fillStyle = 'rgba(255,255,255,' + a + ')';
    for (let x = -((time * (10 + i * 4)) % 60); x < VW; x += 60) ctx.fillRect(x + hash(i, Math.floor(x)) * 20, y, 16 + i * 2, 1.2);
  }
  // reflection of the mountain
  ctx.save(); ctx.globalAlpha = 0.12; ctx.fillStyle = '#5a4636';
  ctx.beginPath(); ctx.moveTo(cx - 80, sy + 14); ctx.lineTo(cx, sy + 110); ctx.lineTo(cx + 80, sy + 14); ctx.fill(); ctx.restore();
  // churning swirls
  const s = o.surge || 0;
  ctx.lineWidth = 2;
  for (let k = 0; k < 6; k++) {
    const rx = 90 + k * 55, ry = 10 + k * 7;
    ctx.strokeStyle = s > 0 ? 'rgba(255,200,90,' + (0.55 - k * 0.07) + ')' : 'rgba(130,170,210,' + (0.5 - k * 0.07) + ')';
    for (let j = 0; j < 3; j++) { const a0 = spin * (1.2 - k * 0.12) + j * 2.1 + k; ctx.beginPath(); ctx.ellipse(cx, sy + 14 + k * 6, rx, ry, 0, a0, a0 + 1.1); ctx.stroke(); }
  }
  for (let i = 0; i < 36; i++) {
    const a = hash(i, 5) * 6.28 + spin * (0.6 + hash(i, 6)), r = 60 + hash(i, 7) * 300;
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(cx + Math.cos(a) * r - 3, sy + 14 + Math.sin(a) * r * 0.12 + r * 0.06, 6, 2);
  }
  // foam ring at the base
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2 + spin * 2; circle(cx + Math.cos(a) * 78, sy + 16 + Math.sin(a) * 7, 4 + Math.sin(time * 4 + i) * 1.5, 'rgba(255,255,255,0.9)'); }
}
function mountainGeom(sink) {
  const cx = VW / 2, sy = seaY() + 14 + sink, py = H * 0.1 + sink;
  return { cx, sy, py, hw: y => 12 + (y - py) / (sy - py) * 70 };
}
function drawMountain(spin, sink, o = {}) {
  const m = mountainGeom(sink), { cx, sy, py, hw } = m;
  ctx.fillStyle = lgrad(cx - 82, 0, cx + 82, 0, ['#3e3026', '#6a5444', '#9a7e64', '#7a6250', '#3a2c22']);
  ctx.beginPath(); ctx.moveTo(cx - hw(sy), sy); ctx.lineTo(cx - 12, py); ctx.quadraticCurveTo(cx, py - 10, cx + 12, py); ctx.lineTo(cx + hw(sy), sy); ctx.closePath(); ctx.fill();
  // rock strata
  ctx.save(); ctx.clip();
  for (let k = 0; k < 9; k++) { const y = lerp(py + 20, sy, k / 9); ctx.fillStyle = 'rgba(0,0,0,' + (0.06 + (k % 2) * 0.04) + ')'; ctx.fillRect(cx - 90, y, 180, 5); }
  for (let i = 0; i < 40; i++) { const ph = hash(i, 11) * 6.28 + spin, c = Math.cos(ph); if (c < 0.1) continue; const y = lerp(py + 10, sy, hash(i, 12)); circle(cx + Math.sin(ph) * hw(y) * 0.9, y, 1.5 + c * 1.5, 'rgba(40,28,20,0.35)'); }
  ctx.restore();
  // rotating ridges
  for (let i = 0; i < 9; i++) {
    const ph = i / 9 * Math.PI * 2 + spin, c = Math.cos(ph); if (c < 0.05) continue;
    ctx.strokeStyle = 'rgba(30,20,14,' + 0.42 * c + ')'; ctx.lineWidth = 1.2 + c * 1.6;
    ctx.beginPath();
    for (let k = 0; k <= 10; k++) { const y = lerp(py + 6, sy, k / 10), x = cx + Math.sin(ph) * hw(y) * 0.95; if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
    ctx.stroke();
  }
  // pines that turn with the mountain
  for (let i = 0; i < 22; i++) {
    const ph = hash(i, 1) * 6.28 + spin, c = Math.cos(ph); if (c < 0.12) continue;
    const y = lerp(py + 24, sy - 12, hash(i, 2)), x = cx + Math.sin(ph) * hw(y) * 0.85, h = 6 + c * 5;
    poly([x - h * 0.45, y, x + h * 0.45, y, x, y - h * 1.3], c > 0.6 ? '#4f8a3e' : '#35632a');
  }
  // snow cap with a golden glint
  poly([cx - 12, py, cx, py - 10, cx + 12, py, cx + 7, py + 12, cx + 2, py + 7, cx - 4, py + 13, cx - 8, py + 8], '#f4efe4');
  glow(cx, py - 2, 26, '#ffe9a0', 0.35 + (o.peakGlow || 0) * 0.5);
  // mist at the base
  ctx.fillStyle = lgrad(0, sy - 26, 0, sy, ['rgba(255,255,255,0)', 'rgba(255,255,255,0.55)']); ctx.fillRect(cx - 90, sy - 26, 180, 26);
  return m;
}
function drawCoils(m, phase, glowA = 0) {
  const ry = ropeY();
  for (let k = 0; k < 3; k++) {
    const y1 = ry - 50 + k * 34 + (m.sy - seaY() - 14), y2 = y1 + 22;
    const x1 = m.cx - m.hw(y1), x2 = m.cx + m.hw(y2);
    if (glowA) { ctx.strokeStyle = 'rgba(255,220,120,' + 0.4 * glowA + ')'; ctx.lineWidth = 18; ctx.lineCap = 'round'; line(x1, y1, x2, y2); }
    ctx.strokeStyle = lgrad(0, y1 - 6, 0, y1 + 6, ['#1d5a42', '#3aa57e', '#1d5a42']); ctx.lineWidth = 11; ctx.lineCap = 'round'; line(x1, y1, x2, y2);
    ctx.strokeStyle = '#c8ecb0'; ctx.lineWidth = 3; line(x1, y1 + 3, x2, y2 + 3);
    ctx.fillStyle = '#16463a';
    const n = 7, off = ((phase / 12) % 1 + 1) % 1;
    for (let j = 0; j < n; j++) { const f = (j + off) / n, x = lerp(x1, x2, f), y = lerp(y1, y2, f); circle(x, y - 2, 1.6, '#16463a'); }
  }
}
function drawShores(look) {
  const y = ropeY() + 38, sy = seaY();
  // asura shore: dark basalt with ember grass and a black banner
  ctx.fillStyle = lgrad(0, y, 0, H, ['#3a2c30', '#251a20']);
  ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(162, y); ctx.lineTo(178, sy + 12); ctx.lineTo(170, H); ctx.lineTo(0, H); ctx.fill();
  ctx.fillStyle = '#5a2a2a'; ctx.fillRect(0, y, 162, 4);
  for (let i = 0; i < 16; i++) poly([i * 10, y, i * 10 + 3, y - 4 - hash(i, 2) * 3, i * 10 + 6, y], '#7a3a2a');
  // devas shore: green with flowers and a golden banner
  ctx.fillStyle = lgrad(0, y, 0, H, ['#6d5240', '#4a3628']);
  ctx.beginPath(); ctx.moveTo(VW, y); ctx.lineTo(VW - 162, y); ctx.lineTo(VW - 178, sy + 12); ctx.lineTo(VW - 170, H); ctx.lineTo(VW, H); ctx.fill();
  ctx.fillStyle = '#4caf50'; ctx.fillRect(VW - 162, y, 162, 5);
  for (let i = 0; i < 16; i++) { poly([VW - i * 10, y, VW - i * 10 - 3, y - 5 - hash(i, 3) * 3, VW - i * 10 - 6, y], '#3e8e41'); if (i % 3 === 0) circle(VW - i * 10 - 3, y - 6, 1.8, ['#fff', '#ffd23f', '#ff7aa0'][i % 3]); }
  // banners
  const wave = Math.sin(time * 3);
  ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 2;
  line(150, y, 150, y - 74);
  ctx.fillStyle = '#1a0e14'; ctx.beginPath(); ctx.moveTo(150, y - 74); ctx.quadraticCurveTo(136, y - 70 + wave * 3, 124, y - 72 + wave * 2); ctx.lineTo(126, y - 54 + wave * 2); ctx.quadraticCurveTo(138, y - 54 + wave * 3, 150, y - 56); ctx.fill();
  circle(137, y - 64 + wave * 2, 4, '#c0392b');
  line(VW - 150, y, VW - 150, y - 74);
  ctx.fillStyle = '#e8b830'; ctx.beginPath(); ctx.moveTo(VW - 150, y - 74); ctx.quadraticCurveTo(VW - 136, y - 70 + wave * 3, VW - 124, y - 72 + wave * 2); ctx.lineTo(VW - 126, y - 54 + wave * 2); ctx.quadraticCurveTo(VW - 138, y - 54 + wave * 3, VW - 150, y - 56); ctx.fill();
  circle(VW - 137, y - 64 + wave * 2, 4, '#fff6c8');
}

/* ================= story scene backdrops ================= */
const GY = H - 104; // ground line above the story panel
function sceneSky(kind) {
  const P = {
    svarga: ['#5a3a8a', '#e07aa0', '#ffd0a0'], ocean: ['#3a8ad0', '#9fd6f2', '#f0fbff'], poison: ['#0e0418', '#2a0e3a', '#5a2a5a'],
    kailasa: ['#1a2a5a', '#6a7ab8', '#d0d8f0'], ghats: ['#3a2a6a', '#e0806a', '#ffd8a0'], cosmos: ['#020414', '#0e1240', '#2a1a5a'], gold: ['#5a2010', '#d07a2a', '#ffe0a0']
  }[kind];
  ctx.fillStyle = lgrad(0, 0, 0, H, P); ctx.fillRect(0, 0, VW, H);
  if (kind === 'cosmos' || kind === 'poison' || kind === 'kailasa') for (let i = 0; i < 90; i++) circle(hash(i, 1) * VW, hash(i, 2) * H * 0.7, hash(i, 3) * 1.3, 'rgba(255,255,255,' + (0.3 + 0.5 * Math.abs(Math.sin(time + i))) + ')');
}
function sceneSea(dark = 0, gold = 0) {
  const sy = GY - 10;
  ctx.fillStyle = lgrad(0, sy, 0, H, dark ? ['#2a0e3a', '#12041c'] : gold ? ['#fff0c8', '#e8c088'] : ['#fbfdff', '#c8dcf0']);
  ctx.fillRect(0, sy, VW, H - sy);
  for (let i = 0; i < 8; i++) { ctx.fillStyle = dark ? 'rgba(160,80,200,0.2)' : 'rgba(255,255,255,0.6)'; for (let x = -((time * (8 + i * 3)) % 50); x < VW; x += 50) ctx.fillRect(x, sy + 6 + i * 9, 18, 1.4); }
  return sy;
}
function sceneCloudFloor(col = '#fff6f0') {
  for (let i = 0; i < 9; i++) drawCloudBank(i * VW / 8, GY + 10, 140, col, 0.95);
  ctx.fillStyle = col; ctx.fillRect(0, GY + 14, VW, H - GY);
}
function sceneGround(c1 = '#5a8a3a', c2 = '#3a5a2a') {
  ctx.fillStyle = lgrad(0, GY, 0, H, [c1, c2]); ctx.fillRect(0, GY, VW, H - GY);
  for (let i = 0; i < VW / 8; i++) poly([i * 8, GY, i * 8 + 3, GY - 4 - hash(i, 7) * 3, i * 8 + 6, GY], c1);
}
function mountainSilhouette(x, y, w, h, col = '#6a5444') {
  ctx.fillStyle = lgrad(x - w / 2, 0, x + w / 2, 0, [shade(col, -0.3), col, shade(col, -0.35)]);
  ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.lineTo(x - 8, y - h); ctx.quadraticCurveTo(x, y - h - 8, x + 8, y - h); ctx.lineTo(x + w / 2, y); ctx.fill();
  poly([x - 8, y - h, x, y - h - 7, x + 8, y - h, x + 5, y - h + 9, x - 5, y - h + 8], '#f4efe4');
  for (let i = 0; i < 12; i++) { const yy = y - h * (0.15 + hash(i, 1) * 0.7), hw = 8 + (y - yy) / h * w / 2 * 0.9, xx = x + (hash(i, 2) - 0.5) * hw * 1.4; poly([xx - 4, yy, xx + 4, yy, xx, yy - 9], '#3f7a32'); }
}
function miniRope(y, notes, t) {
  // a slice of the gameplay used by the "how to" scenes
  const L = VW * 0.2, R = VW * 0.8, cx = VW / 2;
  mountainSilhouette(cx, y + 70, 140, 150);
  drawSerpentBody(40, cx - 40, y, t * 30, 11); drawSerpentBody(cx + 40, VW - 40, y, t * 30, 11);
  for (const x of [L, R]) { ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 20, 0, Math.PI * 2); ctx.stroke(); }
  const period = 2.4, ph = (t % period) / period;
  for (const n of notes) {
    const f = ((ph - n.at) % 1 + 1) % 1; // 0 = spawn, 1 = at ring
    if (f > 1) continue;
    const x = n.lane === 0 ? lerp(cx - 44, L, f) : lerp(cx + 44, R, f);
    if (n.hold) { ctx.strokeStyle = 'rgba(255,220,120,0.8)'; ctx.lineWidth = 12; ctx.lineCap = 'round'; line(x, y, n.lane === 0 ? Math.min(x + 60, cx - 44) : Math.max(x - 60, cx + 44), y); }
    if (n.poison) { circle(x, y, 12, '#5a1a7a'); ctx.fillStyle = '#d27bff'; ctx.fillRect(x - 5, y - 4, 3, 3); ctx.fillRect(x + 2, y - 4, 3, 3); }
    else { circle(x, y, 12, n.lane === 0 ? '#ff8a3d' : '#ffd23f'); circle(x - 3, y - 3, 4, 'rgba(255,255,255,0.7)'); }
    if (f > 0.9 && !n.poison) {
      const hx = n.lane === 0 ? L : R;
      ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.arc(hx + 8, y + 26, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(hx + 4, y + 10, 8, 18);
      glow(hx, y, 34, '#fff3b0', 0.6);
    }
    if (n.poison && f > 0.85) { ctx.strokeStyle = '#ff5a5a'; ctx.lineWidth = 3; const hx = n.lane === 0 ? L : R; line(hx - 10, y - 30, hx + 10, y - 14); line(hx + 10, y - 30, hx - 10, y - 14); }
  }
}

/* ================= story scenes ================= */
function drawScene(name, t) {
  const cx = VW / 2;
  switch (name) {
    case 'durvasa': case 'curse': {
      sceneSky('svarga'); drawPalace(VW * 0.78, GY - 40, 1.1, '#f2c84a', 0.5); sceneCloudFloor('#ffe8e0');
      const angry = name === 'curse';
      drawFigure(cx - 150, GY, Object.assign(CH.durvasa(), { s: 1.35, aura: angry ? '#ff3b2a' : null, auraA: 0.4 + Math.sin(t * 8) * 0.15, items: angry ? ['staff', null] : ['staff', 'garland'], pose: angry ? 'raise' : 'offer', arms: angry ? [{ to: [-8, -26], back: true }, { to: [12, -64] }] : null }));
      drawElephant(cx + 60, GY, 1.3, { four: true, f: -1 });
      drawFigure(cx + 70, GY - 54, Object.assign(CH.indra(), { s: 1.0, f: -1, pose: 'sit' }));
      if (angry) { // trampled garland and scattered petals
        for (let i = 0; i < 12; i++) circle(cx - 40 + i * 6, GY - 2 - hash(i, 3) * 3, 2.2, ['#ff9a2e', '#fff', '#ff5a7a'][i % 3]);
        for (let i = 0; i < 5; i++) { const k = (t * 0.6 + i * 0.2) % 1; circle(cx - 120 + i * 20, GY - 120 + k * 110, 2.5, 'rgba(255,90,90,' + (1 - k) + ')'); }
      } else {
        const k = (t * 0.25) % 1;
        drawItem('garland', lerp(cx - 120, cx + 30, ease(k)), GY - 70 - Math.sin(k * Math.PI) * 30, t);
      }
      break;
    }
    case 'svarga': {
      sceneSky('svarga'); ctx.fillStyle = 'rgba(40,0,40,0.35)'; ctx.fillRect(0, 0, VW, H);
      drawPalace(cx + 140, GY - 20, 1.5, '#a08a5a', 0.8); sceneCloudFloor('#d8c8d8');
      for (let i = 0; i < 3; i++) drawFigure(cx - 200 + i * 50, GY, Object.assign(CH.asura(i), { s: 1.25, pose: 'run', items: [null, i === 1 ? 'sword' : 'club'], ph: i }));
      drawFigure(cx - 30, GY, Object.assign(CH.bali(), { s: 1.45, pose: 'raise', items: [null, 'club'], arms: [{ to: [-8, -27], back: true }, { to: [12, -62] }] }));
      for (let i = 0; i < 3; i++) drawFigure(cx + 120 + i * 40, GY, Object.assign(CH.deva(i), { s: 1.05, f: -1, pose: 'run', alpha: 0.75, ph: i }));
      const k = (t * 0.3) % 1;
      drawFigure(cx + 240, GY - 40 - k * 120, Object.assign(CH.lakshmi(), { s: 0.8, alpha: 1 - k, aura: '#ffd76b', f: -1 }));
      break;
    }
    case 'council': {
      sceneSky('cosmos');
      for (let i = 0; i < 40; i++) { const a = i / 40 * 6.28 + t * 0.2; ctx.strokeStyle = 'rgba(120,180,255,0.15)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(cx + 70, GY - 20, 200, 40, 0, a, a + 0.05); ctx.stroke(); }
      sceneSea(); ctx.fillStyle = 'rgba(10,20,60,0.35)'; ctx.fillRect(0, GY - 10, VW, H);
      // Shesha coils under Vishnu
      for (let i = 0; i < 3; i++) ellipse(cx + 80, GY - 6 - i * 10, 70 - i * 12, 9, i % 2 ? '#d8d0b8' : '#f0e8d0');
      for (let k = -3; k <= 3; k++) { ellipse(cx + 80 + k * 10, GY - 150 - (3 - Math.abs(k)) * 5, 9, 14, '#e8e0c8'); circle(cx + 80 + k * 10, GY - 150 - (3 - Math.abs(k)) * 5, 3, '#c8b890'); }
      drawFigure(cx + 80, GY - 30, Object.assign(CH.vishnu(), { s: 1.55 }));
      for (let i = 0; i < 3; i++) drawFigure(cx - 160 + i * 46, GY, Object.assign(CH.deva(i), { s: 1.1, pose: 'namaste', lean: -0.25 }));
      drawFigure(cx - 220, GY, Object.assign(CH.indra(), { s: 1.2, pose: 'namaste', lean: -0.2, items: null }));
      break;
    }
    case 'garuda': {
      sceneSky('ocean'); sceneSea();
      for (let i = 0; i < 4; i++) drawCloudBank(((i * 220 - t * 40) % (VW + 300)) + 100, 70 + i * 12, 120, '#ffffff', 0.7);
      drawGarudaFlying(lerp(-80, VW + 80, (t * 0.07) % 1), 150 + Math.sin(t * 2) * 6, 1.25, true);
      break;
    }
    case 'vasuki': case 'vasukifire': {
      sceneSky('ocean'); const sy = sceneSea();
      mountainSilhouette(cx, sy + 20, 170, 200);
      const y = sy - 70;
      drawSerpentBody(110, cx - 50, y, t * 20, 14); drawSerpentBody(cx + 50, VW - 70, y, t * 20, 14);
      for (let k = 0; k < 3; k++) { ctx.strokeStyle = '#2c7a5c'; ctx.lineWidth = 12; line(cx - 50 + k * 4, y - 40 + k * 30, cx + 50 - k * 4, y - 22 + k * 30); }
      const fire = name === 'vasukifire' ? 1 : 0;
      drawVasukiHead(92, y + 6, 1.7, { f: 1, open: fire, fire });
      for (let i = 0; i < 3; i++) drawFigure(150 + i * 34, sy + 12, Object.assign(CH.asura(i), { s: 1.1, pose: fire ? 'cower' : 'pull', lean: fire ? -0.1 : 0.25, ph: i }));
      for (let i = 0; i < 3; i++) drawFigure(VW - 110 - i * 34, sy + 12, Object.assign(CH.deva(i), { s: 1.05, f: -1, pose: 'pull', lean: 0.25, ph: i }));
      if (fire) {
        for (let i = 0; i < 14; i++) { const k = (t * 1.5 + i / 14) % 1; circle(lerp(130, 230, k), y - 10 + Math.sin(i * 3) * 10 + k * 20, 6 * (1 - k) + 2, ['#ff5a1e', '#ffd23f', '#ff9a2e'][i % 3]); }
        for (let i = 0; i < 3; i++) drawCloudBank(VW - 120 + i * 30, 60 + i * 6, 90, '#7a8aa8', 0.8);
        for (let i = 0; i < 20; i++) { const k = (t * 1.2 + i / 20) % 1; ctx.strokeStyle = 'rgba(160,200,255,0.7)'; ctx.lineWidth = 1; line(VW - 180 + hash(i, 1) * 150, 70 + k * 120, VW - 182 + hash(i, 1) * 150, 78 + k * 120); }
      }
      break;
    }
    case 'sinking': case 'kurma': {
      sceneSky('ocean'); const sy = sceneSea();
      const kur = name === 'kurma';
      const sink = kur ? 0 : 30 + Math.sin(t * 1.5) * 6;
      if (kur) drawTortoise(cx, sy + 26, 1.6, { glow: 0.3 + Math.sin(t * 2) * 0.1 });
      mountainSilhouette(cx, sy + 10 + sink - (kur ? 40 : 0), 180, 210);
      if (!kur) for (let i = 0; i < 10; i++) { const k = (t * 0.8 + i / 10) % 1; circle(cx - 60 + hash(i, 1) * 120, sy + 30 - k * 40, 2 + hash(i, 2) * 3, 'rgba(255,255,255,' + (1 - k) + ')'); }
      if (kur) { ctx.fillStyle = lgrad(0, sy - 10, 0, H, ['rgba(255,255,255,0)', 'rgba(220,236,250,0.65)']); ctx.fillRect(0, sy - 10, VW, H - sy + 10); }
      for (let i = 0; i < 2; i++) drawFigure(80 + i * 40, sy + 4, Object.assign(CH.asura(i), { s: 1, pose: kur ? 'stand' : 'cower', ph: i }));
      for (let i = 0; i < 2; i++) drawFigure(VW - 80 - i * 40, sy + 4, Object.assign(CH.deva(i), { s: 1, f: -1, pose: kur ? 'namaste' : 'cower', ph: i }));
      break;
    }
    case 'halahala': case 'fleeing': {
      sceneSky('poison'); const sy = sceneSea(1);
      mountainSilhouette(cx, sy + 20, 170, 190, '#3a2a3a');
      const r = name === 'halahala' ? 60 + Math.sin(t) * 6 : 80;
      drawPoisonCloud(cx, sy - 120, r, 1);
      for (let i = 0; i < 6; i++) { if (Math.sin(t * 3 + i * 2) > 0.92) { ctx.strokeStyle = '#d27bff'; ctx.lineWidth = 2; ctx.beginPath(); let x = cx - 100 + i * 40, y = sy - 160; ctx.moveTo(x, y); for (let k = 0; k < 5; k++) { x += rand(-10, 10); y += 18; ctx.lineTo(x, y); } ctx.stroke(); } }
      if (name === 'fleeing') {
        for (let i = 0; i < 3; i++) drawFigure(140 - i * 40 - (t * 20 % 30), sy + 8, Object.assign(CH.asura(i), { s: 1.05, f: -1, pose: 'run', ph: i }));
        for (let i = 0; i < 3; i++) drawFigure(VW - 140 + i * 40 + (t * 20 % 30), sy + 8, Object.assign(CH.deva(i), { s: 1.0, pose: 'run', ph: i }));
      }
      break;
    }
    case 'shiva': {
      sceneSky('kailasa');
      for (let i = 0; i < 5; i++) { const x = i * VW / 4, h = 120 + hash(i, 1) * 80; poly([x - 120, GY, x, GY - h, x + 120, GY], '#8a9ac8'); poly([x - 30, GY - h + 34, x, GY - h, x + 30, GY - h + 34, x + 10, GY - h + 28, x - 6, GY - h + 36], '#ffffff'); }
      ctx.fillStyle = lgrad(0, GY, 0, H, ['#e8eef8', '#b8c4e0']); ctx.fillRect(0, GY, VW, H);
      const drink = clamp(t / 4, 0, 1);
      drawPoisonCloud(lerp(cx + 160, cx + 22, ease(drink)), lerp(GY - 150, GY - 112, ease(drink)), 50 * (1 - drink * 0.85), 1, drink < 0.7);
      drawFigure(cx, GY, Object.assign(CH.shiva(), { s: 1.75, neel: drink, pose: 'drink', items: [null, null], aura: '#c8d8ff' }));
      drawFigure(cx - 70, GY, Object.assign(CH.parvati(), { s: 1.4, pose: 'offer', arms: [{ to: [10, -42], back: true }, { to: [14, -48] }] }));
      ctx.strokeStyle = '#d8dde6'; ctx.lineWidth = 3; line(cx + 70, GY, cx + 70, GY - 150);
      ctx.beginPath(); ctx.moveTo(cx + 58, GY - 160); ctx.quadraticCurveTo(cx + 58, GY - 146, cx + 70, GY - 146); ctx.quadraticCurveTo(cx + 82, GY - 146, cx + 82, GY - 160); ctx.stroke(); line(cx + 70, GY - 146, cx + 70, GY - 168);
      break;
    }
    case 'drops': {
      sceneSky('kailasa'); sceneGround('#4a6a3a', '#2a3a22');
      for (let i = 0; i < 6; i++) { const k = (t * 0.5 + i / 6) % 1; circle(cx - 150 + i * 60, lerp(40, GY - 6, k), 4, '#7b2fa0'); glow(cx - 150 + i * 60, lerp(40, GY - 6, k), 10, '#b25be0', 0.5); }
      // a cobra, a scorpion and a thorny herb
      ctx.save(); ctx.translate(cx - 140, GY); ctx.strokeStyle = '#3a6a2a'; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-30, -2); ctx.quadraticCurveTo(0, -4, 0, -30); ctx.stroke(); ellipse(0, -40, 10, 14, '#3a6a2a'); ellipse(0, -38, 6, 9, '#a8d090'); circle(3, -46, 1.6, '#ffe14a'); ctx.restore();
      ctx.save(); ctx.translate(cx, GY - 6); ellipse(0, 0, 14, 6, '#5a2a10'); ctx.strokeStyle = '#5a2a10'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-12, 0); ctx.quadraticCurveTo(-30, -20, -14, -28); ctx.stroke(); poly([-14, -28, -8, -30, -12, -24], '#5a2a10'); for (let i = 0; i < 4; i++) { line(-6 + i * 5, 3, -10 + i * 6, 10); } ctx.restore();
      ctx.save(); ctx.translate(cx + 140, GY); ctx.strokeStyle = '#2a5a2a'; ctx.lineWidth = 2; for (let i = -2; i <= 2; i++) { line(0, 0, i * 10, -40); ellipse(i * 10, -40, 4, 8, '#3a7a3a', i * 0.3); } ctx.restore();
      break;
    }
    case 'treasures': {
      sceneSky('gold'); const sy = sceneSea(0, 1);
      mountainSilhouette(cx, sy + 30, 170, 200);
      const keys = ['kamadhenu', 'horse', 'airavata', 'kaustubha', 'parijata', 'chandra'];
      keys.forEach((k, i) => { const a = i / keys.length * Math.PI * 2 + t * 0.4; drawIcon(k, cx + Math.cos(a) * 220, sy - 100 + Math.sin(a) * 60, 0.62, true); });
      break;
    }
    case 'lakshmi': case 'lakshmichoice': {
      sceneSky('gold'); const sy = sceneSea(0, 1);
      if (name === 'lakshmi') {
        const rise = ease(clamp(t / 3, 0, 1));
        drawBigLotus(cx, sy + 20 - rise * 40, 1.7);
        drawFigure(cx, sy + 6 - rise * 40, Object.assign(CH.lakshmi(), { s: 1.4, pose: 'four', items: ['lotus', 'coins', 'lotus', 'garland'] }));
        for (let i = 0; i < 2; i++) drawFigure(80 + i * 46, sy + 6, Object.assign(CH.asura(i), { s: 1.05, pose: 'namaste', ph: i }));
        for (let i = 0; i < 2; i++) drawFigure(VW - 80 - i * 46, sy + 6, Object.assign(CH.deva(i), { s: 1.05, f: -1, pose: 'namaste', ph: i }));
      } else {
        drawFigure(cx + 50, sy + 6, Object.assign(CH.vishnu(), { s: 1.5, f: -1 }));
        drawFigure(cx - 40, sy + 6, Object.assign(CH.lakshmi(), { s: 1.35, pose: 'offer', items: [null, 'garland'], arms: null }));
        for (let i = 0; i < 20; i++) { const k = (t * 0.3 + i / 20) % 1; circle(hash(i, 1) * VW, k * GY, 2, ['#ff8fbf', '#ffd23f', '#fff'][i % 3]); }
      }
      break;
    }
    case 'dhanvantari': {
      sceneSky('gold'); const sy = sceneSea(0, 1);
      const rise = ease(clamp(t / 3, 0, 1));
      for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28 + t; ctx.strokeStyle = 'rgba(255,230,150,0.5)'; ctx.lineWidth = 2; line(cx, sy - 40, cx + Math.cos(a) * 200, sy - 40 + Math.sin(a) * 200); }
      drawFigure(cx, sy + 40 - rise * 50, Object.assign(CH.dhanvantari(), { s: 1.6 }));
      break;
    }
    case 'snatch': {
      sceneSky('svarga'); sceneGround('#5a4a3a', '#3a2a22');
      const run = (t * 60) % (VW + 200) - 100;
      for (let i = 0; i < 4; i++) drawFigure(run - i * 46, GY, Object.assign(CH.asura(i), { s: 1.2, pose: 'run', items: i === 0 ? [null, null] : [null, 'club'], ph: i }));
      drawPot(run + 18, GY - 62, 0.6);
      for (let i = 0; i < 2; i++) drawFigure(VW - 60 - i * 44, GY, Object.assign(CH.deva(i), { s: 1.1, f: -1, pose: 'stand', alpha: 0.85 }));
      break;
    }
    case 'mohini': case 'howto5': {
      sceneSky('cosmos'); sceneGround('#3a3a6a', '#1a1a3a');
      for (let i = 0; i < 30; i++) { const k = (t * 0.2 + i / 30) % 1; circle(hash(i, 1) * VW, k * GY, 1.5, 'rgba(255,190,230,0.8)'); }
      if (name === 'howto5') { miniRope(GY - 50, [{ lane: 0, at: 0 }, { lane: 1, at: 0.25 }, { lane: 0, at: 0.5 }, { lane: 1, at: 0.75 }], t); drawFigure(cx, GY - 110, Object.assign(CH.mohini(), { s: 1.2, aura: '#ff8fd0', alpha: 0.9 })); break; }
      drawFigure(cx, GY, Object.assign(CH.mohini(), { s: 1.7, aura: '#ff8fd0' }));
      for (let i = 0; i < 3; i++) drawFigure(cx - 200 + i * 44, GY, Object.assign(CH.asura(i), { s: 1.1, pose: 'namaste', lean: -0.2, ph: i }));
      for (let i = 0; i < 3; i++) drawFigure(cx + 120 + i * 44, GY, Object.assign(CH.deva(i), { s: 1.05, f: -1, pose: 'sit', ph: i }));
      break;
    }
    case 'rahu': case 'chakra': {
      sceneSky('cosmos'); sceneGround('#2a2a4a', '#12122a');
      drawSunFace(cx - 150, 80, 28, { shout: name === 'rahu' && Math.sin(t * 3) > 0 });
      drawMoonFace(cx + 150, 80, 24, { shout: name === 'rahu' && Math.sin(t * 3 + 1) > 0 });
      for (let i = 0; i < 4; i++) drawFigure(cx - 210 + i * 56, GY, Object.assign(CH.deva(i), { s: 1.0, pose: 'sit' }));
      if (name === 'rahu') {
        drawFigure(cx + 20, GY, Object.assign(CH.deva(2), { s: 1.05, pose: 'drink', items: [null, 'cup'], aura: '#3a1a5a', auraA: 0.5 + Math.sin(t * 6) * 0.2 }));
        drawFigure(cx + 140, GY, Object.assign(CH.mohini(), { s: 1.3, f: -1, pose: 'offer', items: [null, 'pot'] }));
      } else {
        const k = clamp(t / 1.5, 0, 1);
        if (k < 1) { drawSudarshana(lerp(VW + 40, cx + 20, ease(k)), lerp(40, GY - 54, ease(k)), 14); drawFigure(cx + 20, GY, Object.assign(CH.deva(2), { s: 1.05, pose: 'drink' })); }
        else {
          const u = clamp((t - 1.5) / 2, 0, 1);
          ctx.fillStyle = 'rgba(255,255,255,' + Math.max(0, 0.8 - (t - 1.5) * 2) + ')'; ctx.fillRect(0, 0, VW, H);
          drawRahu(cx + 20, lerp(GY - 60, 120, u), 1.2 + u * 0.4);
          drawKetu(cx + 10, lerp(GY - 20, GY - 40, u), 1.2);
          drawSudarshana(cx + 80 + u * 200, GY - 100 - u * 100, 12, 1 - u);
        }
      }
      break;
    }
    case 'eclipse': {
      sceneSky('cosmos');
      const k = (Math.sin(t * 0.6) + 1) / 2;
      drawSunFace(cx, 120, 40, { face: true });
      ctx.fillStyle = '#06061a'; ctx.beginPath(); ctx.arc(cx + lerp(90, 0, k), 120, 40, 0, Math.PI * 2); ctx.fill();
      drawRahu(cx + lerp(90, 0, k) + 40, 120, 1.6, 0.9);
      sceneGround('#1a2a1a', '#0a120a');
      for (let i = 0; i < 6; i++) drawFigure(80 + i * 110, GY, Object.assign(CH.deva(i), { s: 0.8, pose: 'namaste', alpha: 0.7 }));
      break;
    }
    case 'restored': {
      sceneSky('svarga'); drawPalace(cx, GY - 30, 2, '#ffd04a', 1); sceneCloudFloor('#fff6f0');
      glow(cx, GY - 140, 220, '#fff3b0', 0.4);
      drawFigure(cx - 160, GY, Object.assign(CH.indra(), { s: 1.4, pose: 'raise', items: [null, 'vajra'], arms: [{ to: [-8, -27], back: true }, { to: [12, -64] }] }));
      drawElephant(cx - 260, GY, 1.0, { four: true });
      for (let i = 0; i < 3; i++) drawFigure(cx + 120 + i * 44, GY, Object.assign(CH.deva(i), { s: 1.1, f: -1, pose: 'raise', ph: i, arms: [{ to: [-8, -27], back: true }, { to: [10, -62] }] }));
      drawFigure(cx, GY - 140, Object.assign(CH.lakshmi(), { s: 0.9, alpha: 0.9 }));
      break;
    }
    case 'kumbh': {
      sceneSky('ghats');
      drawSunFace(VW * 0.75, 110, 26, { face: false });
      drawPalace(VW * 0.2, GY - 34, 1.1, '#e8a040', 0.9); drawPalace(VW * 0.5, GY - 40, 0.8, '#d89040', 0.8);
      ctx.fillStyle = '#8a6a4a'; for (let i = 0; i < 5; i++) ctx.fillRect(0, GY - 34 + i * 7, VW, 5);
      ctx.fillStyle = lgrad(0, GY, 0, H, ['#5a8ab8', '#2a4a7a']); ctx.fillRect(0, GY, VW, H - GY);
      for (let i = 0; i < 20; i++) { const x = (hash(i, 1) * VW + t * 6) % VW, y = GY + 8 + hash(i, 2) * 80; circle(x, y, 3, '#ffb52e'); glow(x, y, 10, '#ffd76b', 0.6); }
      for (let i = 0; i < 4; i++) { const k = (t * 0.35 + i / 4) % 1; circle(VW * (0.2 + i * 0.2), lerp(30, GY, k), 4, '#fff6c8'); glow(VW * (0.2 + i * 0.2), lerp(30, GY, k), 14, '#fff3b0', 0.8); }
      drawPot(VW * 0.5, 50 + Math.sin(t) * 4, 0.7);
      break;
    }
    case 'howto': case 'howto2': case 'howto3': case 'howto4': {
      sceneSky(name === 'howto3' ? 'poison' : name === 'howto4' ? 'gold' : 'ocean'); sceneSea(name === 'howto3' ? 1 : 0, name === 'howto4' ? 1 : 0);
      const notes = {
        howto: [{ lane: 0, at: 0 }, { lane: 1, at: 0.25 }, { lane: 0, at: 0.5 }, { lane: 1, at: 0.75 }],
        howto2: [{ lane: 0, at: 0, hold: true }, { lane: 1, at: 0.5 }, { lane: 0, at: 0.5 }],
        howto3: [{ lane: 0, at: 0 }, { lane: 1, at: 0.25 }, { lane: 0, at: 0.5, poison: true }, { lane: 1, at: 0.75 }],
        howto4: [{ lane: 0, at: 0 }, { lane: 0, at: 0.12 }, { lane: 1, at: 0.4 }, { lane: 1, at: 0.52 }]
      }[name];
      miniRope(GY - 60, notes, t);
      text('ASURAS', VW * 0.2, GY - 100, 13, '#ffb38a', 'center', true, 'rgba(0,0,0,0.6)');
      text('DEVAS', VW * 0.8, GY - 100, 13, '#ffe08a', 'center', true, 'rgba(0,0,0,0.6)');
      break;
    }
    default: sceneSky('ocean');
  }
}
