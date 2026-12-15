// Skeletal animation: a pose library authored in model axes, turned into AnimationClips
// per model, plus an Animator (crossfades, scrubbing) and procedural layers on top.
import * as THREE from 'three';

const D = Math.PI / 180;
const CORE = ['hips', 'spine', 'chest', 'neck', 'head', 'shL', 'armL', 'foreL', 'handL', 'shR', 'armR', 'foreR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'];

/* ---------- pose helpers ---------- */
const swapLR = k => k.endsWith('L') ? k.slice(0, -1) + 'R' : k.endsWith('R') ? k.slice(0, -1) + 'L' : k;
export function mir(p) {
  const o = {};
  for (const k in p) {
    const v = p[k];
    if (k === 'hip') o.hip = [-v[0], v[1], v[2]];
    else if (k === 'root') o.root = [v[0], -v[1], -v[2]];
    else o[swapLR(k)] = [v[0], -(v[1] || 0), -(v[2] || 0)];
  }
  return o;
}
const mix = (...ps) => Object.assign({}, ...ps);

// Arms hang in the rest pose; these bring them in to a relaxed stance.
const relaxed = { armL: [4, 0, -4], armR: [4, 0, 4], foreL: [-12, 0, 0], foreR: [-12, 0, 0] };
const P = {};
P.stand = mix(relaxed, { spine: [2, 0, 0], neck: [-2, 0, 0] });
P.breathe = mix(relaxed, { spine: [3, 0, 0], chest: [-2, 0, 0], shL: [0, 0, 3], shR: [0, 0, -3], armL: [5, 0, -6], armR: [5, 0, 6] });
P.tired = mix(relaxed, { spine: [12, 0, 0], chest: [6, 0, 0], neck: [6, 0, 0], head: [12, 0, 0], armL: [6, 0, -3], armR: [8, 0, 3], foreR: [-20, 0, 0], thighL: [-4, 0, 0], shinL: [8, 0, 0], hip: [0, -0.02, 0] });
P.guard = { spine: [8, -18, 0], chest: [4, -10, 0], head: [0, 22, 0], neck: [0, 6, 0], armR: [-38, 0, 18], foreR: [-58, 0, 0], handR: [-10, 0, 0], armL: [-20, 0, -18], foreL: [-60, 0, 0], thighL: [-16, 0, 6], shinL: [22, 0, 0], footL: [-6, 0, 0], thighR: [12, 0, -6], shinR: [18, 0, 0], footR: [-2, 0, 0], hip: [0, -0.06, 0] };
P.guardB = mix(P.guard, { spine: [10, -18, 0], chest: [6, -10, 0], hip: [0, -0.075, 0] });
// walk (left foot forward contact, then passing)
const walkA = { hip: [0, -0.03, 0], spine: [4, -5, 0], chest: [0, 8, 0], neck: [0, -3, 0], thighL: [-26, 0, 0], shinL: [6, 0, 0], footL: [-12, 0, 0], thighR: [18, 0, 0], shinR: [14, 0, 0], footR: [16, 0, 0], armL: [20, 0, -5], foreL: [-12, 0, 0], armR: [-22, 0, 5], foreR: [-28, 0, 0] };
const walkB = { hip: [0, 0.012, 0], spine: [4, 0, 0], thighL: [2, 0, 0], shinL: [6, 0, 0], footL: [2, 0, 0], thighR: [-14, 0, 0], shinR: [48, 0, 0], footR: [-4, 0, 0], armL: [4, 0, -5], foreL: [-14, 0, 0], armR: [-4, 0, 5], foreR: [-18, 0, 0] };
const runA = { hip: [0, -0.05, 0], spine: [16, -8, 0], chest: [-2, 14, 0], neck: [-10, -6, 0], thighL: [-46, 0, 0], shinL: [20, 0, 0], footL: [-10, 0, 0], thighR: [30, 0, 0], shinR: [64, 0, 0], footR: [20, 0, 0], armL: [42, 0, -8], foreL: [-70, 0, 0], armR: [-52, 0, 8], foreR: [-84, 0, 0] };
const runB = { hip: [0, 0.05, 0], spine: [16, 0, 0], neck: [-10, 0, 0], thighL: [-6, 0, 0], shinL: [36, 0, 0], footL: [10, 0, 0], thighR: [-34, 0, 0], shinR: [104, 0, 0], footR: [-8, 0, 0], armL: [6, 0, -8], foreL: [-80, 0, 0], armR: [-8, 0, 8], foreR: [-84, 0, 0] };
// sword attacks (right handed)
P.a1wind = { spine: [6, -35, 0], chest: [0, -30, 0], head: [0, 40, 0], neck: [0, 15, 0], armR: [-30, -40, -85], foreR: [-60, 0, 0], handR: [0, 0, 0], armL: [-40, 0, -10], foreL: [-50, 0, 0], thighL: [-24, 0, 6], shinL: [26, 0, 0], thighR: [14, 0, -6], shinR: [20, 0, 0], hip: [0, -0.08, 0] };
P.a1hit = { spine: [12, 30, 0], chest: [4, 30, 0], head: [0, -38, 0], neck: [0, -16, 0], armR: [-88, 10, 30], foreR: [-8, 0, 0], handR: [0, 0, 20], armL: [10, 0, -30], foreL: [-30, 0, 0], thighL: [-34, 0, 6], shinL: [30, 0, 0], footL: [-6, 0, 0], thighR: [26, 0, -6], shinR: [24, 0, 0], hip: [0, -0.12, 0] };
P.a1end = { spine: [14, 45, 0], chest: [6, 30, 0], head: [0, -50, 0], neck: [0, -20, 0], armR: [-60, 30, 50], foreR: [-20, 0, 0], handR: [0, 0, 30], armL: [16, 0, -34], foreL: [-30, 0, 0], thighL: [-34, 0, 6], shinL: [30, 0, 0], thighR: [26, 0, -6], shinR: [24, 0, 0], hip: [0, -0.12, 0] };
P.a2wind = { spine: [8, 40, 0], chest: [2, 25, 0], head: [0, -45, 0], neck: [0, -15, 0], armR: [-80, 30, 55], foreR: [-70, 0, 0], handR: [0, 0, 20], armL: [10, 0, -30], foreL: [-30, 0, 0], thighL: [-20, 0, 6], shinL: [26, 0, 0], thighR: [16, 0, -6], shinR: [22, 0, 0], hip: [0, -0.09, 0] };
P.a2hit = { spine: [12, -30, 0], chest: [4, -26, 0], head: [0, 34, 0], neck: [0, 14, 0], armR: [-80, -20, -60], foreR: [-6, 0, 0], handR: [0, 0, -10], armL: [-30, 0, -20], foreL: [-60, 0, 0], thighL: [26, 0, 6], shinL: [24, 0, 0], thighR: [-34, 0, -6], shinR: [30, 0, 0], footR: [-6, 0, 0], hip: [0, -0.12, 0] };
P.a2end = mix(P.a2hit, { spine: [14, -45, 0], chest: [6, -30, 0], head: [0, 48, 0], armR: [-50, -30, -80], foreR: [-16, 0, 0] });
P.a3wind = { spine: [-18, 0, 0], chest: [-12, 0, 0], neck: [-4, 0, 0], head: [-8, 0, 0], armR: [-175, 0, -8], foreR: [-40, 0, 0], armL: [-160, 0, 10], foreL: [-50, 0, 0], thighL: [-10, 0, 6], shinL: [10, 0, 0], thighR: [14, 0, -6], shinR: [6, 0, 0], hip: [0, 0.02, 0] };
P.a3hit = { spine: [42, 0, 0], chest: [16, 0, 0], neck: [-12, 0, 0], head: [-14, 0, 0], armR: [-70, 0, 6], foreR: [-4, 0, 0], armL: [-66, 0, -6], foreL: [-10, 0, 0], thighL: [-62, 0, 8], shinL: [62, 0, 0], footL: [-4, 0, 0], thighR: [34, 0, -8], shinR: [40, 0, 0], footR: [20, 0, 0], hip: [0, -0.26, 0.12] };
P.a3end = mix(P.a3hit, { spine: [46, 0, 0], armR: [-50, 0, 6], armL: [-46, 0, -6] });
P.dash = { spine: [46, 0, 0], chest: [10, 0, 0], neck: [-22, 0, 0], head: [-18, 0, 0], armR: [50, 0, 12], foreR: [-20, 0, 0], armL: [56, 0, -12], foreL: [-20, 0, 0], thighL: [-56, 0, 0], shinL: [76, 0, 0], footL: [10, 0, 0], thighR: [40, 0, 0], shinR: [50, 0, 0], footR: [30, 0, 0], hip: [0, -0.2, 0] };
P.hurt = mix(relaxed, { spine: [-16, 8, 0], chest: [-8, 0, 0], neck: [-12, 0, 0], head: [-16, -10, 0], armR: [-30, 0, 30], foreR: [-50, 0, 0], armL: [-20, 0, -30], foreL: [-40, 0, 0], thighL: [-8, 0, 0], shinL: [16, 0, 0], hip: [0, -0.05, 0] });
P.cast = { spine: [-12, 0, 0], chest: [-8, 0, 0], neck: [-8, 0, 0], head: [-10, 0, 0], armR: [-178, 0, -6], foreR: [-6, 0, 0], armL: [-84, 0, -8], foreL: [-16, 0, 0], handL: [-50, 0, 0], thighL: [-20, 0, 6], shinL: [22, 0, 0], thighR: [16, 0, -6], shinR: [16, 0, 0], hip: [0, -0.06, 0] };
P.castBoth = { spine: [-6, 0, 0], chest: [-6, 0, 0], head: [-6, 0, 0], armR: [-92, 0, 28], foreR: [-10, 0, 0], handR: [-40, 0, 0], armL: [-92, 0, -28], foreL: [-10, 0, 0], handL: [-40, 0, 0], thighL: [-14, 0, 6], shinL: [18, 0, 0], thighR: [12, 0, -6], shinR: [14, 0, 0], hip: [0, -0.05, 0] };
P.castUp = { spine: [-14, 0, 0], chest: [-10, 0, 0], neck: [-14, 0, 0], head: [-16, 0, 0], armR: [-160, 0, 30], foreR: [-20, 0, 0], armL: [-160, 0, -30], foreL: [-20, 0, 0], hip: [0, 0.02, 0] };
P.roar = { spine: [-14, 0, 0], chest: [-14, 0, 0], neck: [-16, 0, 0], head: [-26, 0, 0], armL: [-30, 0, 70], foreL: [-40, 0, 0], armR: [-30, 0, -70], foreR: [-40, 0, 0], thighL: [-10, 0, 10], shinL: [16, 0, 0], thighR: [10, 0, -10], shinR: [16, 0, 0], hip: [0, -0.07, 0] };
P.slamW = { spine: [-20, 0, 0], chest: [-14, 0, 0], head: [-10, 0, 0], armR: [-170, 0, -20], foreR: [-50, 0, 0], armL: [-170, 0, 20], foreL: [-50, 0, 0], thighL: [-8, 0, 8], shinL: [8, 0, 0], thighR: [8, 0, -8], shinR: [8, 0, 0], hip: [0, 0.03, 0] };
P.slamH = { spine: [52, 0, 0], chest: [18, 0, 0], neck: [-20, 0, 0], head: [-16, 0, 0], armR: [-40, 0, -10], foreR: [-10, 0, 0], armL: [-40, 0, 10], foreL: [-10, 0, 0], thighL: [-50, 0, 12], shinL: [60, 0, 0], thighR: [30, 0, -12], shinR: [46, 0, 0], footR: [16, 0, 0], hip: [0, -0.28, 0.08] };
P.clawW = { spine: [8, -30, 0], chest: [0, -20, 0], head: [0, 30, 0], armR: [-60, -30, -80], foreR: [-60, 0, 0], armL: [-50, 0, -20], foreL: [-40, 0, 0], thighL: [-30, 0, 8], shinL: [40, 0, 0], thighR: [20, 0, -8], shinR: [30, 0, 0], hip: [0, -0.14, 0] };
P.clawH = { spine: [30, 30, 0], chest: [10, 20, 0], head: [-10, -30, 0], armR: [-80, 30, 40], foreR: [-10, 0, 0], armL: [10, 0, -30], foreL: [-30, 0, 0], thighL: [-46, 0, 8], shinL: [40, 0, 0], thighR: [34, 0, -8], shinR: [30, 0, 0], hip: [0, -0.18, 0.1] };
P.crouch = { spine: [30, 0, 0], chest: [10, 0, 0], neck: [-20, 0, 0], head: [-14, 0, 0], armR: [-40, 0, 20], foreR: [-40, 0, 0], armL: [-40, 0, -20], foreL: [-40, 0, 0], thighL: [-70, 0, 10], shinL: [100, 0, 0], footL: [-20, 0, 0], thighR: [-60, 0, -10], shinR: [100, 0, 0], footR: [-20, 0, 0], hip: [0, -0.34, 0] };
P.leap = { spine: [40, 0, 0], neck: [-24, 0, 0], head: [-14, 0, 0], armR: [-100, 0, 20], foreR: [-10, 0, 0], armL: [-100, 0, -20], foreL: [-10, 0, 0], thighL: [-30, 0, 0], shinL: [30, 0, 0], thighR: [30, 0, 0], shinR: [40, 0, 0], footR: [30, 0, 0], hip: [0, 0.05, 0] };
P.float = { spine: [10, 0, 0], neck: [-6, 0, 0], armR: [-30, 0, 16], foreR: [-40, 0, 0], handR: [20, 0, 0], armL: [-30, 0, -16], foreL: [-40, 0, 0], handL: [20, 0, 0], thighL: [-10, 0, 4], shinL: [30, 0, 0], footL: [40, 0, 0], thighR: [-4, 0, -4], shinR: [40, 0, 0], footR: [40, 0, 0] };
P.float2 = mix(P.float, { spine: [6, 0, 0], armR: [-22, 0, 20], armL: [-22, 0, -20], foreR: [-30, 0, 0], foreL: [-30, 0, 0], hip: [0, 0.06, 0] });
// fall and rise
P.kneelOne = { spine: [10, 0, 0], neck: [4, 0, 0], head: [10, 0, 0], armL: [-10, 0, -6], foreL: [-60, 0, 0], armR: [6, 0, 6], foreR: [-20, 0, 0], thighL: [-88, 0, 4], shinL: [92, 0, 0], footL: [-2, 0, 0], thighR: [-4, 0, -4], shinR: [96, 0, 0], footR: [40, 0, 0], hip: [0, -0.42, -0.04] };
P.kneelBoth = { spine: [28, 0, 0], chest: [10, 0, 0], neck: [10, 0, 0], head: [18, 0, 0], armL: [6, 0, -6], foreL: [-10, 0, 0], armR: [6, 0, 6], foreR: [-10, 0, 0], thighL: [-6, 0, 4], shinL: [96, 0, 0], footL: [50, 0, 0], thighR: [-6, 0, -4], shinR: [96, 0, 0], footR: [50, 0, 0], hip: [0, -0.44, -0.08] };
P.sitHeels = { spine: [8, 0, 0], head: [6, 0, 0], armL: [-24, 0, -6], foreL: [-50, 0, 0], armR: [-24, 0, 6], foreR: [-50, 0, 0], thighL: [-78, 0, 8], shinL: [158, 0, 0], footL: [60, 0, 0], thighR: [-78, 0, -8], shinR: [158, 0, 0], footR: [60, 0, 0], hip: [0, -0.72, -0.06] };
P.sitLedge = { spine: [4, 0, 0], armL: [-20, 0, -10], foreL: [-40, 0, 0], armR: [-20, 0, 10], foreR: [-40, 0, 0], thighL: [-88, 0, 6], shinL: [90, 0, 0], thighR: [-88, 0, -6], shinR: [90, 0, 0], hip: [0, -0.44, -0.08] };
P.throne = { spine: [-6, 0, 0], chest: [-4, 0, 0], head: [6, 0, 0], armL: [-30, 0, -24], foreL: [-60, 0, 0], armR: [-30, 0, 24], foreR: [-60, 0, 0], thighL: [-88, 0, 14], shinL: [86, 0, 0], thighR: [-88, 0, -14], shinR: [86, 0, 0], hip: [0, -0.44, -0.1] };
P.dead = { root: [-90, 0, 0], hip: [0, 0.1, -0.05], spine: [-4, 0, 6], head: [-10, 30, 0], armL: [-10, 0, 40], foreL: [-30, 0, 0], armR: [-6, 0, -30], foreR: [-10, 0, 0], thighL: [-10, 0, 8], shinL: [10, 0, 0], thighR: [-2, 0, -4], shinR: [4, 0, 0], footL: [30, 0, 0], footR: [30, 0, 0] };
P.lie = { root: [-90, 0, 0], hip: [0, 0.1, -0.05], spine: [-6, 0, 0], head: [-14, 20, 0], armL: [-14, 0, 20], foreL: [-40, 0, 0], armR: [-60, 0, -20], foreR: [-70, 0, 0], thighL: [-4, 0, 4], thighR: [-8, 0, -4], shinR: [20, 0, 0], footL: [30, 0, 0], footR: [30, 0, 0] };
P.lieSide = { root: [0, 0, 90], hip: [0, 0.12, 0], spine: [10, 0, 0], head: [-10, 0, -20], armL: [-60, 0, -40], foreL: [-60, 0, 0], armR: [-40, 0, 10], foreR: [-50, 0, 0], thighL: [-40, 0, 0], shinL: [60, 0, 0], thighR: [-30, 0, 0], shinR: [50, 0, 0] };
// conversation and story beats
P.talk1 = mix(relaxed, { spine: [2, 4, 0], head: [2, -4, 0], armR: [-26, 0, 10], foreR: [-62, -20, 0], handR: [-20, 0, 10] });
P.talk2 = mix(relaxed, { spine: [3, -3, 0], head: [-3, 5, 0], armR: [-18, 0, 18], foreR: [-48, -30, 0], handR: [-10, 0, 20], armL: [-14, 0, -12], foreL: [-40, 0, 0] });
P.talk3 = mix(relaxed, { spine: [1, 2, 0], head: [4, 0, 0], armL: [-24, 0, -14], foreL: [-60, 20, 0], handL: [-20, 0, -10] });
P.point = mix(relaxed, { spine: [-2, -12, 0], head: [0, -6, 0], armR: [-86, -10, 6], foreR: [-4, 0, 0], handR: [-6, 0, 0] });
P.namaste = { spine: [16, 0, 0], neck: [6, 0, 0], head: [14, 0, 0], armL: [-12, 0, 18], foreL: [-118, 0, -14], handL: [0, -30, 0], armR: [-12, 0, -18], foreR: [-118, 0, 14], handR: [0, 30, 0] };
P.offer = { spine: [10, 0, 0], head: [10, 0, 0], armL: [-46, 0, 12], foreL: [-50, 0, 0], handL: [-30, 0, 0], armR: [-46, 0, -12], foreR: [-50, 0, 0], handR: [-30, 0, 0] };
// a diya carried on the open right palm (the hand turned palm up), and held out
P.lamp = mix(P.stand, { armR: [-20, 0, 2], foreR: [-80, 0, 0], handR: [0, -90, 0] });
P.lampOut = mix(P.lamp, { spine: [8, 0, 0], head: [8, 0, 0], armR: [-48, 0, 0], foreR: [-38, 0, 0] });
P.hold = { spine: [10, 0, 0], neck: [6, 0, 0], head: [22, 0, 0], armL: [-18, 0, 20], foreL: [-96, 0, -10], armR: [-18, 0, -20], foreR: [-96, 0, 10] };
P.raise = { spine: [-12, 0, 0], chest: [-8, 0, 0], neck: [-14, 0, 0], head: [-24, 0, 0], armL: [-168, 0, -8], foreL: [-20, 0, 0], armR: [-168, 0, 8], foreR: [-20, 0, 0] };
P.reach = mix(relaxed, { spine: [14, 0, 0], head: [6, 0, 0], armR: [-72, 0, 6], foreR: [-14, 0, 0], handR: [-14, 0, 0], thighL: [-20, 0, 0], shinL: [20, 0, 0], hip: [0, -0.03, 0] });
P.grief = { spine: [30, 0, 0], chest: [12, 0, 0], neck: [14, 0, 0], head: [20, 0, 0], armL: [-60, 0, 26], foreL: [-128, 0, 0], armR: [-60, 0, -26], foreR: [-128, 0, 0] };
P.lookUp = mix(relaxed, { spine: [-8, 0, 0], chest: [-6, 0, 0], neck: [-18, 0, 0], head: [-26, 0, 0] });
P.lookDown = mix(relaxed, { spine: [10, 0, 0], neck: [10, 0, 0], head: [22, 0, 0] });
P.drink = mix(relaxed, { head: [-18, 0, 0], neck: [-6, 0, 0], armR: [-36, 0, -6], foreR: [-128, 0, 14], handR: [-30, 0, 0], armL: [-24, 0, 14], foreL: [-110, 0, -16] });
// the archer turns side-on from the feet up (a spine twist this large would crush the torso and its cloth)
P.drawBow = { root: [0, -50, 0], spine: [0, -22, 0], chest: [0, -12, 0], head: [0, 70, 0], armL: [-90, 0, -8], foreL: [0, 0, 0], armR: [-88, 0, 28], foreR: [-150, 0, 0], thighL: [-6, 0, 12], thighR: [6, 0, -12] };
P.flute = { spine: [2, 10, 0], head: [8, -20, -12], neck: [0, -6, -6], armR: [-46, 0, -44], foreR: [-112, 0, 0], handR: [0, 0, 0], armL: [-60, 0, -30], foreL: [-104, 0, 0], thighL: [-6, 0, 0], thighR: [10, 0, -6], shinR: [12, 0, 0], footR: [-10, 0, 0] };
P.bless = mix(relaxed, { spine: [-2, 0, 0], head: [6, 0, 0], armR: [-40, 0, 14], foreR: [-80, 0, 0], handR: [40, 0, 0] });
P.armsCrossed = mix(relaxed, { spine: [-3, 0, 0], head: [-4, 0, 0], armL: [-34, 0, 26], foreL: [-110, 0, -40], armR: [-30, 0, -26], foreR: [-108, 0, 40] });
P.surrender = { spine: [6, 0, 0], head: [16, 0, 0], armL: [-34, 0, -26], foreL: [-6, 0, 0], handL: [-40, 0, 0], armR: [-34, 0, 26], foreR: [-6, 0, 0], handR: [-40, 0, 0] };
P.strangle = { spine: [30, 0, 0], head: [12, 0, 0], armL: [-70, 0, 20], foreL: [-60, 0, 0], armR: [-70, 0, -20], foreR: [-60, 0, 0], thighL: [-40, 0, 0], shinL: [50, 0, 0], thighR: [20, 0, 0], shinR: [30, 0, 0], hip: [0, -0.16, 0] };
P.stagger = mix(relaxed, { spine: [24, 10, 6], chest: [8, 0, 0], head: [16, -10, 0], armL: [-10, 0, -20], armR: [-30, 0, 20], foreR: [-80, 0, 0], thighL: [-20, 0, 0], shinL: [30, 0, 0], hip: [0, -0.08, 0] });
P.cower = { spine: [36, 0, 0], neck: [14, 0, 0], head: [20, 0, 0], armL: [-80, 0, 30], foreL: [-110, 0, 0], armR: [-80, 0, -30], foreR: [-110, 0, 0], thighL: [-60, 0, 10], shinL: [90, 0, 0], thighR: [-50, 0, -10], shinR: [90, 0, 0], hip: [0, -0.3, 0] };
P.sit = { spine: [10, 0, 0], neck: [4, 0, 0], head: [8, 0, 0], armL: [-30, 0, -10], foreL: [-60, 0, 0], armR: [-30, 0, 10], foreR: [-60, 0, 0], thighL: [-84, 0, 36], shinL: [140, 0, 0], footL: [40, 0, 0], thighR: [-84, 0, -36], shinR: [140, 0, 0], footR: [40, 0, 0], hip: [0, -0.76, -0.1] };

/* ---------- clips: [time, pose, ease] ---------- */
const C = {
  idle: { dur: 3.2, loop: true, keys: [[0, P.stand], [1.6, P.breathe], [3.2, P.stand]] },
  stand: { dur: 4.4, loop: true, keys: [[0, P.stand], [2.2, P.breathe], [4.4, P.stand]] },   // cutscenes: a slower idle
  tiredIdle: { dur: 3.6, loop: true, keys: [[0, P.tired], [1.8, mix(P.tired, { spine: [14, 0, 0], head: [16, 0, 0], hip: [0, -0.025, 0] })], [3.6, P.tired]] },
  guard: { dur: 1.6, loop: true, keys: [[0, P.guard], [0.8, P.guardB], [1.6, P.guard]] },
  walk: { dur: 1.0, loop: true, keys: [[0, walkA], [0.25, walkB], [0.5, mir(walkA)], [0.75, mir(walkB)], [1, walkA]] },
  tiredWalk: { dur: 1.25, loop: true, keys: [[0, mix(walkA, { spine: [12, -4, 0], head: [12, 0, 0], neck: [6, 0, 0] })], [0.3, mix(walkB, { spine: [12, 0, 0], head: [12, 0, 0] })], [0.625, mix(mir(walkA), { spine: [12, 4, 0], head: [12, 0, 0], neck: [6, 0, 0] })], [0.93, mix(mir(walkB), { spine: [12, 0, 0], head: [14, 0, 0] })], [1.25, mix(walkA, { spine: [12, -4, 0], head: [12, 0, 0], neck: [6, 0, 0] })]] },
  run: { dur: 0.64, loop: true, keys: [[0, runA], [0.16, runB], [0.32, mir(runA)], [0.48, mir(runB)], [0.64, runA]] },
  atk1: { dur: 1, keys: [[0, P.guard], [0.24, P.a1wind, 'out'], [0.36, P.a1hit, 'in'], [0.62, P.a1end, 'out'], [1, P.a1end]] },
  atk2: { dur: 1, keys: [[0, P.a1end], [0.22, P.a2wind, 'out'], [0.34, P.a2hit, 'in'], [0.62, P.a2end, 'out'], [1, P.a2end]] },
  atk3: { dur: 1, keys: [[0, P.a2end], [0.26, P.a3wind, 'out'], [0.36, P.a3hit, 'in'], [0.7, P.a3end, 'out'], [1, P.a3end]] },
  dash: { dur: 0.4, keys: [[0, P.dash], [0.4, P.dash]] },
  hurt: { dur: 0.35, keys: [[0, P.stand], [0.08, P.hurt, 'out'], [0.35, P.stand]] },
  fall: { dur: 1.2, keys: [[0, P.hurt], [0.35, P.kneelBoth, 'in'], [0.6, P.kneelBoth], [1.2, P.dead, 'in']] },
  rise: { dur: 1.0, keys: [[0, P.dead], [0.4, P.kneelOne, 'out'], [0.75, P.crouch], [1.0, P.roar, 'out']] },
  dead: { dur: 1, keys: [[0, P.dead], [1, P.dead]] },
  cast: { dur: 1, keys: [[0, P.guard], [0.25, P.cast, 'out'], [1, P.cast]] },
  castLoop: { dur: 0.8, loop: true, keys: [[0, P.castBoth], [0.4, mix(P.castBoth, { armR: [-98, 0, 24], armL: [-98, 0, -24], spine: [-8, 0, 0] })], [0.8, P.castBoth]] },
  castUp: { dur: 1.2, loop: true, keys: [[0, P.castUp], [0.6, mix(P.castUp, { armR: [-166, 0, 24], armL: [-166, 0, -24], head: [-22, 0, 0] })], [1.2, P.castUp]] },
  roar: { dur: 1.6, keys: [[0, P.stand], [0.4, P.roar, 'out'], [1.3, P.roar], [1.6, P.stand]] },
  roarLoop: { dur: 0.9, loop: true, keys: [[0, P.roar], [0.45, mix(P.roar, { head: [-32, 6, 0], spine: [-16, 4, 0] })], [0.9, P.roar]] },
  windup: { dur: 1, keys: [[0, P.stand], [1, P.slamW, 'out']] },
  slam: { dur: 1, keys: [[0, P.slamW], [0.18, P.slamH, 'in'], [1, P.slamH]] },
  clawWind: { dur: 1, keys: [[0, P.stand], [1, P.clawW, 'out']] },
  claw: { dur: 1, keys: [[0, P.clawW], [0.3, P.clawH, 'in'], [1, P.clawH]] },
  crouch: { dur: 1, keys: [[0, P.stand], [1, P.crouch, 'out']] },
  leap: { dur: 1, keys: [[0, P.crouch], [0.3, P.leap, 'out'], [1, P.leap]] },
  float: { dur: 2.4, loop: true, keys: [[0, P.float], [1.2, P.float2], [2.4, P.float]] },
  kneel: { dur: 1, keys: [[0, P.kneelOne], [1, P.kneelOne]] },
  kneelDown: { dur: 1.2, keys: [[0, P.stand], [1.2, P.kneelOne, 'out']] },
  kneelBoth: { dur: 1, keys: [[0, P.kneelBoth], [1, P.kneelBoth]] },
  fallKnees: { dur: 1.0, keys: [[0, P.stand], [0.55, P.kneelBoth, 'in'], [1.0, P.kneelBoth]] },
  sitHeels: { dur: 1, keys: [[0, P.sitHeels], [1, P.sitHeels]] },
  sit: { dur: 3, loop: true, keys: [[0, P.sit], [1.5, mix(P.sit, { spine: [12, 0, 0], head: [10, 0, 0] })], [3, P.sit]] },
  sitLedge: { dur: 1, keys: [[0, P.sitLedge], [1, P.sitLedge]] },
  throne: { dur: 3, loop: true, keys: [[0, P.throne], [1.5, mix(P.throne, { head: [2, 8, 0] })], [3, P.throne]] },
  lie: { dur: 3, loop: true, keys: [[0, P.lie], [1.5, mix(P.lie, { chest: [-3, 0, 0], head: [-16, 22, 0] })], [3, P.lie]] },
  lieSide: { dur: 1, keys: [[0, P.lieSide], [1, P.lieSide]] },
  talk: { dur: 3, loop: true, keys: [[0, P.talk1], [0.8, P.talk2], [1.6, P.talk3], [2.3, P.talk2], [3, P.talk1]] },
  talkCalm: { dur: 4, loop: true, keys: [[0, P.stand], [1.4, P.talk3], [2.8, mix(relaxed, { head: [4, -6, 0] })], [4, P.stand]] },
  point: { dur: 1.2, keys: [[0, P.stand], [0.4, P.point, 'out'], [1.2, P.point]] },
  namaste: { dur: 1.2, keys: [[0, P.stand], [0.6, P.namaste, 'out'], [1.2, P.namaste]] },
  offer: { dur: 1.2, keys: [[0, P.stand], [0.6, P.offer, 'out'], [1.2, P.offer]] },
  lampStand: { dur: 4.4, loop: true, keys: [[0, P.lamp], [2.2, mix(P.lamp, { spine: [3, 0, 0], chest: [-2, 0, 0], armL: [5, 0, -6] })], [4.4, P.lamp]] },
  lampOffer: { dur: 1.2, keys: [[0, P.lamp], [0.6, P.lampOut, 'out'], [1.2, P.lampOut]] },
  hold: { dur: 3, loop: true, keys: [[0, P.hold], [1.5, mix(P.hold, { head: [26, 0, 0], spine: [12, 0, 0] })], [3, P.hold]] },
  raise: { dur: 1.6, keys: [[0, P.hold], [0.9, P.raise, 'out'], [1.6, P.raise]] },
  reach: { dur: 1.4, keys: [[0, P.stand], [0.8, P.reach, 'out'], [1.4, P.reach]] },
  grief: { dur: 2.4, loop: true, keys: [[0, P.grief], [1.2, mix(P.grief, { spine: [34, 0, 0], head: [24, 0, 0] })], [2.4, P.grief]] },
  lookUp: { dur: 1.5, keys: [[0, P.stand], [1.0, P.lookUp, 'out'], [1.5, P.lookUp]] },
  lookDown: { dur: 1.5, keys: [[0, P.stand], [1.0, P.lookDown, 'out'], [1.5, P.lookDown]] },
  drink: { dur: 2, loop: true, keys: [[0, P.drink], [1, mix(P.drink, { head: [-24, 0, 0] })], [2, P.drink]] },
  drawBow: { dur: 1.2, keys: [[0, P.stand], [0.8, P.drawBow, 'out'], [1.2, P.drawBow]] },
  flute: { dur: 2.6, loop: true, keys: [[0, P.flute], [1.3, mix(P.flute, { spine: [2, 14, 2], head: [10, -24, -14], hip: [0, -0.015, 0] })], [2.6, P.flute]] },
  bless: { dur: 1.2, keys: [[0, P.stand], [0.6, P.bless, 'out'], [1.2, P.bless]] },
  armsCrossed: { dur: 1, keys: [[0, P.armsCrossed], [1, P.armsCrossed]] },
  surrender: { dur: 1.4, keys: [[0, P.stand], [1.0, P.surrender, 'out'], [1.4, P.surrender]] },
  stagger: { dur: 1.6, loop: true, keys: [[0, P.stagger], [0.8, mix(P.stagger, { spine: [28, -6, -6], head: [20, 6, 0] })], [1.6, P.stagger]] },
  cower: { dur: 1.2, loop: true, keys: [[0, P.cower], [0.6, mix(P.cower, { spine: [40, 0, 0] })], [1.2, P.cower]] },
  strangle: { dur: 1.0, loop: true, keys: [[0, P.strangle], [0.5, mix(P.strangle, { spine: [34, 0, 0], armL: [-66, 0, 24], armR: [-66, 0, -24] })], [1, P.strangle]] },
};
export const CLIPS = C;
export const POSES = P;

/* ---------- clip building ---------- */
const ease = { smooth: t => t * t * (3 - 2 * t), lin: t => t, in: t => t * t, out: t => 1 - (1 - t) * (1 - t) };
const qTmp = new THREE.Quaternion(), eTmp = new THREE.Euler();
function poseQuat(pose, bone, out) {
  const r = pose[bone];
  if (!r) return out.identity();
  eTmp.set(r[0] * D, (r[1] || 0) * D, (r[2] || 0) * D, 'YXZ');
  return out.setFromEuler(eTmp);
}
const clipCache = new Map();
export function buildClip(model, name) {
  const key = model.name + '/' + name;
  if (clipCache.has(key)) return clipCache.get(key);
  const def = C[name] || model.extraClips?.[name];
  if (!def) return null;
  const fps = 30, n = Math.max(2, Math.round(def.dur * fps) + 1);
  const times = new Float32Array(n);
  for (let i = 0; i < n; i++) times[i] = Math.min(def.dur, i / fps);
  const tracks = [];
  const bones = (def.bones || CORE).filter(b => model.bones[b]);
  const keys = def.keys;
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  const segAt = t => { let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++; const [t0, p0] = keys[i], [t1, p1, e] = keys[i + 1]; const k = t1 > t0 ? Math.min(1, Math.max(0, (t - t0) / (t1 - t0))) : 1; return [p0, p1, ease[e || 'smooth'](k)]; };
  for (const b of bones) {
    const vals = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const [p0, p1, k] = segAt(times[i]);
      poseQuat(p0, b, qa); poseQuat(p1, b, qb); qa.slerp(qb, k);
      vals.set([qa.x, qa.y, qa.z, qa.w], i * 4);
    }
    tracks.push(new THREE.QuaternionKeyframeTrack(b + '.quaternion', times, vals));
  }
  // hips offset (scaled by leg length) and whole-body root rotation
  const hb = model.bones.hips, rest = hb.userData.rest, sc = rest.y / 0.95;
  const hv = new Float32Array(n * 3), rv = new Float32Array(n * 4);
  let anyRoot = false;
  for (let i = 0; i < n; i++) {
    const [p0, p1, k] = segAt(times[i]);
    const h0 = p0.hip || [0, 0, 0], h1 = p1.hip || [0, 0, 0];
    hv.set([rest.x + (h0[0] + (h1[0] - h0[0]) * k) * sc, rest.y + (h0[1] + (h1[1] - h0[1]) * k) * sc, rest.z + (h0[2] + (h1[2] - h0[2]) * k) * sc], i * 3);
    if (p0.root || p1.root) anyRoot = true;
    poseQuat(p0, 'root', qa); poseQuat(p1, 'root', qb); qa.slerp(qb, k);
    rv.set([qa.x, qa.y, qa.z, qa.w], i * 4);
  }
  tracks.push(new THREE.VectorKeyframeTrack('hips.position', times, hv));
  tracks.push(new THREE.QuaternionKeyframeTrack('root.quaternion', times, rv));
  const clip = new THREE.AnimationClip(name, def.dur, tracks);
  clip.userData = { loop: !!def.loop };
  clipCache.set(key, clip);
  return clip;
}

/* ---------- animator ---------- */
export class Animator {
  constructor(model) {
    this.model = model;
    this.mixer = new THREE.AnimationMixer(model.mesh);
    this.actions = {};
    this.cur = null; this.curName = '';
    this.layers = { hunch: 0, lookYaw: 0, lookPitch: 0, lean: 0, speed: 0, t: Math.random() * 10, armSpread: model.info?.armSpread || 0 };
  }
  get(name) {
    if (this.actions[name]) return this.actions[name];
    const clip = buildClip(this.model, name);
    if (!clip) return null;
    const a = this.mixer.clipAction(clip);
    a.setLoop(clip.userData.loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
    a.clampWhenFinished = true;
    this.actions[name] = a;
    return a;
  }
  play(name, o = {}) {
    const a = this.get(name);
    if (!a) return null;
    const fade = o.fade ?? 0.18;
    if (this.curName === name && !o.restart) { if (o.speed !== undefined) a.timeScale = o.speed; return a; }
    a.reset(); a.paused = false; a.timeScale = o.speed ?? 1; a.setEffectiveWeight(1);
    if (o.at) a.time = o.at * a.getClip().duration;
    a.play();
    if (this.cur && this.cur !== a) { if (fade > 0) this.cur.crossFadeTo(a, fade, false); else this.cur.stop(); }
    for (const k in this.actions) { const b = this.actions[k]; if (b !== a && b !== this.cur && b.isRunning() && fade <= 0) b.stop(); }
    this.cur = a; this.curName = name;
    return a;
  }
  // hold a one-shot clip at normalized time k (attack windups driven by gameplay)
  scrub(name, k, fade = 0.08) {
    const a = this.play(name, { fade, speed: 0 });
    if (a) { a.paused = false; a.timeScale = 0; a.time = Math.min(0.999, Math.max(0, k)) * a.getClip().duration; }
    return a;
  }
  update(dt) {
    this.mixer.update(dt);
    const L = this.layers, B = this.model.bones;
    L.t += dt;
    if (L.hunch && B.spine) { qTmp.setFromAxisAngle(X, L.hunch * 0.5); B.spine.quaternion.multiply(qTmp); qTmp.setFromAxisAngle(X, L.hunch * 0.35); B.chest.quaternion.multiply(qTmp); qTmp.setFromAxisAngle(X, -L.hunch * 0.6); B.neck.quaternion.multiply(qTmp); }
    if ((L.lookYaw || L.lookPitch) && B.head) { eTmp.set(L.lookPitch * 0.6, L.lookYaw * 0.6, 0, 'YXZ'); qTmp.setFromEuler(eTmp); B.head.quaternion.premultiply(qTmp); eTmp.set(L.lookPitch * 0.4, L.lookYaw * 0.4, 0, 'YXZ'); qTmp.setFromEuler(eTmp); B.neck.quaternion.premultiply(qTmp); }
    if (L.armSpread && B.armL && this.cur) { // a broad-chested boss holds his arms out from the body (sheet 28: 25 degrees); only over a clip, which rewrites the arms each frame
      qTmp.setFromAxisAngle(Z, L.armSpread); B.armL.quaternion.premultiply(qTmp);
      qTmp.setFromAxisAngle(Z, -L.armSpread); B.armR.quaternion.premultiply(qTmp);
    }
    if (B.arm2L) { // second pair of arms echoes the first, splayed out (or, on Kali, hanging a little closer in)
      const sp2 = this.model.info?.arm2Splay ?? 0.5;
      B.arm2L.quaternion.copy(B.armL.quaternion); qTmp.setFromAxisAngle(Z, sp2); B.arm2L.quaternion.premultiply(qTmp);
      B.arm2R.quaternion.copy(B.armR.quaternion); qTmp.setFromAxisAngle(Z, -sp2); B.arm2R.quaternion.premultiply(qTmp);
      B.fore2L.quaternion.copy(B.foreL.quaternion); B.fore2R.quaternion.copy(B.foreR.quaternion);
    }
    const sp = L.speed, t = L.t;
    // cloth and hair hanging behind the body trail backwards (+X rotation swings what hangs below a bone towards -Z)
    if (B.capeA) { B.capeA.quaternion.setFromAxisAngle(X, 0.02 + sp * 0.45 + Math.sin(t * 6) * 0.04 * (0.3 + sp)); B.capeB.quaternion.setFromAxisAngle(X, 0.02 + sp * 0.3 + Math.sin(t * 6 - 1) * 0.06 * (0.3 + sp)); }
    if (B.hairA) { B.hairA.quaternion.setFromAxisAngle(X, 0.01 + sp * 0.25 + Math.sin(t * 5) * 0.03); B.hairB.quaternion.setFromAxisAngle(X, 0.01 + sp * 0.2 + Math.sin(t * 5 - 1) * 0.04); }
    if (B.wingL) { const f = Math.sin(t * (L.flap || 3)) * 0.5; eTmp.set(0, -0.3 - f * 0.4, f, 'YXZ'); B.wingL.quaternion.setFromEuler(eTmp); eTmp.set(0, 0.3 + f * 0.4, -f, 'YXZ'); B.wingR.quaternion.setFromEuler(eTmp); }
    if (B.tailA) { B.tailA.quaternion.setFromAxisAngle(Z, Math.sin(t * 2.2) * 0.12 + 0.0); qTmp.setFromAxisAngle(X, -0.2 - sp * 0.6); B.tailA.quaternion.multiply(qTmp); B.tailB.quaternion.setFromAxisAngle(Z, Math.sin(t * 2.2 - 1) * 0.2); }
  }
}
const X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
