// The people about the place, drawn (game/Folk.js: who stands where, and what they do), each as their look has them
// (game/Looks.js, render/Individual.js), on their feet: standing with their weight on one leg, their arms hanging, a hand on the hip or
// both in front of them, looking about; walking and running with each foot planted as long as it bears; and at whatever
// their mind (game/Mind.js) has them at: sitting on the porch's edge or a bench, drinking, on the phone, crouched over a
// track, arms folded, pointing, laughing (GESTURES), one eased into the next, each in their own way of going about it. Their
// faces go with it, and their lips with what they say (render/Expression.js), which is over their heads. Only those
// near enough to be seen are there at all: their models loaded as you come up to them, in the time between frames, and let
// go of behind you.
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { Poser, ik, pos } from './Person.js';
import { loadDriverAssets, dropLook } from './DriverAssets.js';
import { Expression } from './Expression.js';
import { warmTextures } from './Textures.js';
import { folkOf, footing, onPorch, Bystander, Company } from '../game/Folk.js';
import { placeOf, spoken } from '../game/Mind.js';
import { bubbleCanvas } from '../ui/Chat.js';
import { idle } from '../core/Idle.js';

const LOAD = 190, GONE = 320, SHOW = 130, SHADOW = 45;  // m: loaded from, let go of beyond, drawn within, casting a shadow within
const MOST = { low: 5, medium: 7, high: 9, ultra: 12, max: 16 };  // the nearest so many at once, by the graphics level
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const V = () => new THREE.Vector3(), _a = V(), _b = V(), _c = V(), _t = V(), _h = V(), _q = new THREE.Quaternion();
const FINGERS = ['Index', 'Middle', 'Ring', 'Pinky'];
const HEAR = 30;                                       // m: within this what they say is seen

/**
 * What each thing they can be at (game/Folk.js BUSY) does to them, t s into it (o: Bystander.out): L, R: that wrist, m from
 * the middle of the shoulders (x to their left, y up, z ahead) for an arm of 0.53 m, then where the elbow goes, then where
 * the thumb points; drop: the hips down; lean, look: the back and the head forward (rad); legs: sat, crouched or kicking;
 * prop: what is in the right hand.
 */
const GESTURES = {
  drink: (t) => { const s = Math.sin(clamp(((t + 2.4) % 4.6) / 1.7, 0, 1) * Math.PI) ** 0.7; return { R: [-0.19 + 0.09 * s, -0.27 + 0.38 * s, 0.25 - 0.05 * s, -0.6, -1, -0.1, 0.2, 1, 0], look: -0.16 * s, prop: 'cup', tip: s }; },
  phone: (t) => ({ R: [-0.09 + 0.006 * Math.sin(t * 5), -0.17, 0.29, -0.5, -1, -0.2, -1, 0.5, 0], look: 0.42, prop: 'phone' }),
  photo: (t) => ({ R: [-0.1, 0.13 + 0.01 * Math.sin(t), 0.28, -0.7, -1, 0, 0.2, 1, 0], L: [0.1, 0.13 + 0.01 * Math.sin(t), 0.28, 0.7, -1, 0, -0.2, 1, 0], prop: 'camera' }),
  stretch: (t) => { const u = smooth(0, 0.9, t) * (1 - smooth(2.6, 3.4, t)); return u < 0.05 ? {} : { L: [0.17, 0.49 * u - 0.2 * (1 - u), 0.03, 1, 0.1, -0.2, 0, 0, -1], R: [-0.17, 0.49 * u - 0.2 * (1 - u), 0.03, -1, 0.1, -0.2, 0, 0, -1], look: -0.24 * u, lean: -0.1 * u }; },
  rub: (t) => { const m = 0.02 * Math.sin(t * 11); return { L: [0.035, -0.2 + m, 0.26, 1, -0.7, 0, 0, 1, 0.3], R: [-0.035, -0.2 - m, 0.26, -1, -0.7, 0, 0, 1, 0.3], look: 0.12, lean: 0.06 }; },
  crouch: (t) => ({ R: [-0.13 + 0.05 * Math.sin(t * 0.9), -0.5, 0.34, -0.5, 0.2, -1, 0.8, 0.3, 0.3], L: [0.19, -0.3, 0.3, 1, 0, -0.4, -1, 0, 0.2], drop: 0.47, lean: 0.3, look: 0.42, legs: 'crouch' }),
  kick: (t) => ({ legs: 'kick', swing: Math.sin(clamp((t - 0.3) / 0.55, 0, 1) * Math.PI), look: 0.3 * (1 - smooth(0.5, 0.9, t)) }),
  point: (t, o, sh) => { const sd = o.aim > 0.4 ? 1 : -1, a = clamp(o.aim, -1.7, 1.7); return { [sd > 0 ? 'L' : 'R']: [sd * sh + 0.5 * Math.sin(a), 0.03, 0.5 * Math.cos(a), sd, -0.6, -0.3, -sd * Math.cos(a), 0.5, sd * Math.sin(a)], open: true }; },
  talk: (t) => { const e = smooth(0, 0.5, t); return { R: [-0.2 - 0.05 * Math.sin(t * 1.9), -0.2 + 0.07 * Math.sin(t * 3.1) * e, 0.27 + 0.03 * Math.sin(t * 2.3), -0.5, -1, -0.3, -0.5, 1, 0], L: Math.sin(t * 0.8) > -0.2 ? [0.2 + 0.04 * Math.sin(t * 2.2), -0.25 + 0.05 * Math.sin(t * 2.7 + 1) * e, 0.23, 0.5, -1, -0.3, 0.5, 1, 0] : null, look: 0.05 * Math.sin(t * 2.6) }; },
  laugh: (t) => { const u = 1 - smooth(1.8, 2.8, t); return { L: [0.0, -0.3, 0.2, 1, -0.5, -0.1, 0, 1, 0], look: (-0.14 + 0.05 * Math.sin(t * 24)) * u, lean: 0.06 * Math.sin(t * 24) * u - 0.05 * u }; },
  shrug: (t) => { const u = Math.sin(clamp(t / 1.7, 0, 1) * Math.PI); return { L: [0.31, -0.21 + 0.05 * u, 0.2, 0.6, -1, -0.4, 1, 0.1, 0.2], R: [-0.31, -0.21 + 0.05 * u, 0.2, -0.6, -1, -0.4, -1, 0.1, 0.2], up: 0.22 * u, look: 0.04 }; },
  fold: () => ({ L: [-0.11, -0.2, 0.17, 1, -0.75, 0.25, 0, 1, 0], R: [0.09, -0.155, 0.225, -1, -0.75, 0.25, 0, 1, 0] }),
  yawn: (t) => { const u = Math.sin(clamp(t / 2.6, 0, 1) * Math.PI); return { R: [-0.05, 0.13, 0.2, -0.8, -0.8, 0, 0.3, 1, 0], look: -0.22 * u, lean: -0.05 * u, eyes: u }; },
  dance: (t) => { const b = Math.sin(t * 7.2); return { L: [0.23, -0.2 + 0.07 * b, 0.2, 1, -0.8, 0, -0.3, 1, 0], R: [-0.23, -0.2 - 0.07 * b, 0.2, -1, -0.8, 0, 0.3, 1, 0], drop: 0.025 + 0.02 * Math.abs(b), swing: 0.055 * Math.sin(t * 3.6), look: 0.07 * b, legs: 'dance' }; },
  // (at the bench: one hand steadies it, the other works at it, a turn and back, and now and then they stop and look)
  work: (t) => { const u = smooth(0, 0.4, Math.sin(t * 0.55) + 0.75), a = t * 4.6; return { L: [0.13, -0.42, 0.33, 1, -0.4, -0.5, -0.6, 0.8, 0.2], R: [-0.1 - 0.05 * Math.sin(a) * u, -0.39 + 0.035 * Math.cos(a) * u, 0.37 + 0.03 * Math.cos(a) * u, -1, -0.3 - 0.2 * Math.sin(a) * u, -0.5, 0.7, 0.7, 0.2], look: 0.46 - 0.12 * (1 - u), lean: 0.17 }; },
  inspect: (t) => ({ L: [0.2, -0.46, -0.02, 1, 0.2, -0.4, 0, 0, -1], look: 0.28 + 0.1 * Math.sin(t * 0.8), lean: 0.14 }),
  sit: (t, o) => (o.warm && Math.sin(t * 0.31) > -0.35 ? { L: [0.14, -0.3 + 0.012 * Math.sin(t * 1.3), 0.45, 1, -0.7, -0.3, -0.7, 0.7, 0], R: [-0.14, -0.3 + 0.012 * Math.sin(t * 1.3 + 1), 0.45, -1, -0.7, -0.3, 0.7, 0.7, 0], legs: 'sit', lean: 0.24, look: 0.1 } : o.seat < 0.2 ? { L: [0.05, -0.23, 0.36, 1, -0.6, -0.1, 0, 1, 0], R: [-0.05, -0.25, 0.37, -1, -0.6, -0.1, 0, 1, 0], legs: 'sit', lean: 0.12 } : { L: [0.15, -0.345, 0.3, 0.7, -0.2, -1, -1, 0, 0.3], R: [-0.13, -0.35, 0.29, -0.7, -0.2, -1, 1, 0, 0.3], legs: 'sit', lean: 0.12 }),
};

let props = null;
/** What they hold: a steel tumbler, a phone and a small camera. */
function propMeshes() {
  if (!props) {
    const steel = new THREE.MeshStandardMaterial({ color: 0xc9ccce, roughness: 0.32, metalness: 0.85 }), black = new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.4 }), lit = new THREE.MeshStandardMaterial({ color: 0x0b1016, roughness: 0.2, emissive: 0x9fc4e8, emissiveIntensity: 0.35 });
    const cup = [[new THREE.CylinderGeometry(0.037, 0.03, 0.09, 14, 1, false), steel]], phone = [[new THREE.BoxGeometry(0.074, 0.15, 0.009), black], [new THREE.PlaneGeometry(0.066, 0.138).translate(0, 0, 0.0052), lit]];
    const camera = [[new THREE.BoxGeometry(0.125, 0.078, 0.05), black], [new THREE.CylinderGeometry(0.03, 0.033, 0.05, 16).rotateX(Math.PI / 2).translate(0, 0, 0.05), black]];
    props = { cup, phone, camera };
  }
  const out = {};
  for (const [k, list] of Object.entries(props)) { const g = new THREE.Group(); for (const [geo, m] of list) { geo.userData.cached = true; const o = new THREE.Mesh(geo, m); o.castShadow = false; g.add(o); } g.visible = false; g.name = k; out[k] = g; }
  return out;
}

/**
 * How they hold their hands with nothing to do, by stance (0-1): hanging; both in their pockets, or one; one on the hip;
 * clasped in front of them. A hand: [wrist (m from the hips' middle), where the elbow goes, where the fingers point, how
 * curled]; null: hanging.
 */
const HOLD = [
  [0.24, () => null],
  [0.46, (sd) => [sd * 0.195, 0.005, 0.075, sd * 0.9, 0, -1, -sd * 0.22, -1, 0.12, 0.75]],
  [0.6, (sd) => (sd > 0 ? null : [sd * 0.195, 0.005, 0.075, sd * 0.9, 0, -1, -sd * 0.22, -1, 0.12, 0.75])],
  [0.78, (sd) => (sd > 0 ? [sd * 0.185, 0.07, 0, sd, 0.1, -0.35, 0, 0, 0, 0.4] : null)],
  [1.01, (sd) => [sd * 0.05, -0.005, 0.2, sd, -0.25, -0.35, -sd * 0.6, -1, 0.15, 0.5]],
];

/** One person on their feet: posed at the origin facing +z, the group put where they are. */
export class Figure extends Poser {
  constructor(assets) {
    super();
    const build = (this.build = assets.build), B = (this.B = {});
    this.group = new THREE.Group();
    this.model = SkeletonUtils.clone(assets.man);
    this.meshes = []; const G = assets.genes; this.own = { stride: 1, stoop: 0, arms: 1, hips: 1, bounce: 1, wide: 1, out: 1, chin: 0, ...G?.gait };
    this.model.traverse((o) => {
      if (o.isBone) B[o.name.replace(/_\d+$/, '')] ||= o;
      if (o.isMesh) { o.frustumCulled = false; o.receiveShadow = true; this.meshes.push(o); }
    });
    const add = (parent, name, at) => { const b = new THREE.Bone(); b.name = name; b.position.copy(at); parent.add(b); return b; };
    B.HeadTop_End ||= add(B.Head, 'HeadTop_End', build.square ? V().set(0, 0.2, 0.004) : B.Head.position.clone().multiplyScalar(1.8));
    for (const S of ['Left', 'Right']) for (const f of FINGERS) { const j3 = B[S + 'Hand' + f + '3']; if (j3) B[S + 'Hand' + f + '4'] ||= add(j3, S + 'Hand' + f + '4', j3.position.clone().multiplyScalar(0.8)); }
    this.face = new Expression(this.meshes, { lids: build.lids, mood: G?.mood ?? 0.1, seed: G ? Math.abs(G.face.nose * 7.3 + G.skin) % 1 : 0.4 }); this.dark = G?.wears.glasses === 2 || G?.wears.head === 'brim';
    this.bones = [];
    this.model.traverse((o) => { if (o.isBone) { o.userData.rest = o.quaternion.clone(); this.bones.push(o); } });
    this.model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(this.model);
    this.model.scale.multiplyScalar(build.unit ?? build.tall / (box.max.y - box.min.y));   // (unit: whoever came in metres)
    this.model.updateMatrixWorld(true);
    this.base = -new THREE.Box3().setFromObject(this.model).min.y;
    this.model.position.y = this.base;
    this.group.add(this.model);
    this.model.updateMatrixWorld(true);
    this.hip = pos(B.Hips, V()).clone(); this.model.position.x -= this.hip.x; this.model.position.z -= this.hip.z;
    this.home = this.model.position.clone();
    this.model.updateMatrixWorld(true);
    this.wide = Math.abs(pos(B.LeftUpLeg, _a).x) + 0.01;
    this.toe = pos(B.LeftToeBase, _a).y;
    this.leg = [pos(B.LeftUpLeg, _a).distanceTo(pos(B.LeftLeg, _b)), pos(B.LeftLeg, _a).distanceTo(pos(B.LeftFoot, _b))];
    this.arm = [pos(B.LeftArm, _a).distanceTo(pos(B.LeftForeArm, _b)), pos(B.LeftForeArm, _a).distanceTo(pos(B.LeftHand, _b))];
    this.eyes = [B.LeftEye, B.RightEye].map((b) => { const q = b.parent.getWorldQuaternion(new THREE.Quaternion()).invert(); return { b, rest: b.quaternion.clone(), up: Y.clone().applyQuaternion(q), side: X.clone().applyQuaternion(q) }; });
    this.curled = {};
    this.span = pos(B.LeftArm, _a).x; this.reach = (this.arm[0] + this.arm[1]) / 0.53;
    this.props = propMeshes(); for (const g of Object.values(this.props)) this.group.add(g);
    // (where their hands and all have got to, on the way from one thing to the next)
    this.now = { drop: 0, lean: 0, look: 0, up: 0, sit: 0, crouch: 0, seat: 0.4, swing: 0, L: { w: 0, p: V(), e: V(), th: V() }, R: { w: 0, p: V(), e: V(), th: V() } };
    this.held = { L: { w: 0, p: V(), e: V(), f: V(), curl: 0.4 }, R: { w: 0, p: V(), e: V(), f: V(), curl: 0.4 } };
  }

  /**
   * o: Bystander.out; gait (rad), speed (m/s), stance (0..1), t (s: the wave's); to, down: how far their eyes go on past the head (rad, to
   * their left, down); dt: s since they were last posed; more: what their face is told besides (render/Expression.js): { line, sun, fright }.
   */
  pose(o, gait, speed, stance, t, to = 0, dt = 10, down = 0, more = {}) {
    const Q = this.own, B = this.B, m = this.model, walk = smooth(0.05, 0.9, speed), run = smooth(2, 3.6, speed), still = 1 - walk;
    for (const b of this.bones) b.quaternion.copy(b.userData.rest);
    // what they are at, eased to from what they were at
    const G = (o.act && GESTURES[o.act]?.(o.at, o, this.span / this.reach)) || {}, N = this.now, ease = (k, v, rate = 7) => { N[k] += (v - N[k]) * (1 - Math.exp(-rate * dt)); return N[k]; };
    const sat = ease('sit', G.legs === 'sit' ? 1 : 0, 5), low = ease('crouch', G.legs === 'crouch' ? 1 : 0, 5), lean = ease('lean', G.lean || 0), nod = ease('look', G.look || 0, 9), swing = ease('swing', G.swing || 0, 16);
    if (o.seat) N.seat = o.seat;
    ease('drop', G.drop || 0, 6); ease('up', G.up || 0, 10);
    // the hips over the foot that bears: from one to the other standing, up and down with each step walking
    const sway = o.sway * still * (1 - sat) * (1 - low), stride = Q.stride * (this.build.unit ?? 1) * (Math.PI / (3.1 * run + 4.3 * (1 - run))) * (0.35 + 0.65 * smooth(0, 1.2, speed));
    m.position.copy(this.home);
    m.position.x += 0.052 * sway;
    m.position.x += G.legs === 'dance' ? swing : 0;
    m.position.y -= (this.hip.y - (N.seat > 0.2 ? N.seat + this.build.under - 0.02 : 0.13)) * sat + N.drop * this.hip.y / 0.9;
    m.position.y -= 0.012 + 0.011 * Math.abs(sway) + walk * (0.022 + 0.035 * run + (0.016 * Q.bounce + 0.02 * run) * Math.cos(2 * gait));
    m.updateMatrixWorld(true);
    this._turn(B.Hips, Z, -0.085 * sway + 0.036 * Q.hips * walk * Math.sin(gait)); this._turn(B.Hips, Y, 0.1 * walk * Math.cos(gait));
    this._turn(B.Spine, Z, 0.08 * sway); this._turn(B.Spine1, Z, 0.045 * sway);
    this._turn(B.Spine, X, 0.05 * walk + 0.16 * run - 0.01 + lean * 0.6 + Q.stoop * 0.35); this._turn(B.Spine1, X, lean * 0.4 - 0.008 * o.breath + Q.stoop * 0.4); this._turn(B.Spine2, X, Q.stoop * 0.5); this._turn(B.Spine2, Y, -0.16 * walk * Math.cos(gait) + o.turn * 0.14 * still);
    this._aim(B.Neck, B.HeadTop_End, pos(B.Neck, _t).add(_h.set(0, 1, 0.2 + 0.1 * walk + Q.stoop * 1.1)));
    this._aim(B.Head, B.HeadTop_End, pos(B.Head, _t).add(_h.set(0, 1, 0.04 + Q.chin)));
    for (const [b, k] of [[B.Neck, 0.4], [B.Head, 0.6]]) { this._turn(b, X, (o.look * (G.look ? 0.3 : 1) + nod) * k); this._turn(b, Y, (o.turn - o.turn * 0.14 * still) * k); }
    // the legs: a foot planted goes back under them as fast as they go forward, then lifts and swings on ahead
    for (const [S, sd, ph] of [['Left', 1, gait], ['Right', -1, gait + Math.PI]]) {
      const p = ((ph % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI), bears = p < Math.PI, k = bears ? p / Math.PI : (p - Math.PI) / Math.PI;
      const fz = stride * (bears ? 0.5 - k : -0.5 + 0.5 * (1 - Math.cos(Math.PI * k))) * walk, lift = bears ? 0 : Math.sin(Math.PI * k) * (0.07 + 0.16 * run) * walk;
      const heel = bears ? 0 : (1 - k) * (0.05 + 0.12 * run) * walk;      // (rolled off its toe)
      const hp = pos(B[S + 'UpLeg'], V()), foot = V().set(sd * (this.wide * (1 - 0.35 * walk) * (0.6 + 0.4 * Q.wide) + 0.035 * still * Q.wide), this.build.ankle + lift + heel, fz - 0.03 * still * (sd > 0 ? 1 : -0.4) - 0.02);
      // (the leg that bears nothing: its foot a little out and ahead, turned out, its knee loose)
      const loose = clamp(-sd * sway, 0, 1); foot.x += sd * 0.035 * loose; foot.z += 0.075 * loose;
      // (sat: the feet out in front of the knees, or drawn up on the ground; crouched: one ahead, one back on its toes)
      if (sat > 0.01) foot.lerp(_t.set(sd * 0.12, this.build.ankle, N.seat > 0.2 ? this.leg[0] * 0.98 + (sd > 0 ? 0.05 : -0.03) : 0.47 + (sd > 0 ? 0.03 : -0.02)), sat);
      const toes = low * (sd > 0 ? 0 : 0.09);
      if (low > 0.01) foot.lerp(_t.set(sd * 0.11, this.build.ankle + toes, sd > 0 ? 0.17 : -0.14), low);
      if (G.legs === 'kick' && sd < 0) { foot.z += 0.52 * swing; foot.y += 0.16 * swing; }
      const knee = ik(hp, foot, this.leg[0], this.leg[1], _h.set(sd * (0.12 * still + 0.25 * low), sat * (N.seat > 0.2 ? 0.8 : 2), 1), V());
      this._aim(B[S + 'UpLeg'], B[S + 'Leg'], knee);
      this._aim(B[S + 'Leg'], B[S + 'Foot'], foot);
      this._aim(B[S + 'Foot'], B[S + 'ToeBase'], _t.copy(foot).add(_h.set(sd * (0.05 + 0.12 * (Q.out - 0.5) + (0.2 * Q.out + 0.3 * loose) * still) * 0.14, this.toe - this.build.ankle - heel * 1.4 - toes * 1.2 + (bears && k < 0.2 ? (0.2 - k) * 0.25 * walk : 0), 0.14)));
      // the arms: hanging, swung against the legs, or as they like to stand; a wave
      if (N.up > 0.01) this._turn(B[S + 'Shoulder'], Z, sd * N.up);
      const a = pos(B[S + 'Arm'], V()), L = this.arm[0] + this.arm[1], swung = -Math.cos(ph) * (0.42 * Q.arms + 0.35 * run) * walk;
      const wrist = V().set(a.x + sd * 0.055, a.y - L * (0.965 - 0.03 * walk) * Math.cos(swung) + 0.2 * run * L, a.z + 0.05 + L * Math.sin(swung) * 0.8 + 0.12 * run), out = V().set(sd * 0.35, -0.2, -1);
      // (with nothing in hand: as they like to hold them, HOLD, each eased to from the last)
      const D = this.held[S[0]], own = still > 0.4 && sat < 0.5 && low < 0.5 && !G[S[0]] ? HOLD.find(([k]) => stance < k)[1](sd) : null;
      if (own) {
        const f = D.w < 0.03 ? 1 : 1 - Math.exp(-4 * dt);
        D.p.lerp(_t.set(own[0] + 0.052 * sway * 0.5, own[1], own[2]), f); D.e.lerp(_h.set(own[3], own[4], own[5]), f); D.f.lerp(_c.set(own[6], own[7], own[8]), f); D.curl = own[9];
      }
      D.w += ((own ? 1 : 0) - D.w) * (1 - Math.exp(-3.4 * dt));
      if (D.w > 0.01) { const k = smooth(0, 1, D.w) * still; wrist.lerp(_t.copy(D.p).add(_h.set(0, this.hip.y + (m.position.y - this.home.y), 0)), k); out.lerp(D.e, k); }
      // (what their hands are at: their place, the elbow's, the thumb's, each followed there)
      const H = N[S[0]], g = G[S[0]];
      if (g) {
        const k = this.reach; _t.set(g[0] * k, g[1] * k, g[2] * k);
        const f = H.w < 0.03 ? 1 : 1 - Math.exp(-11 * dt); H.p.lerp(_t, f); H.e.lerp(_h.set(g[3], g[4], g[5]), f); H.th.lerp(_h.set(g[6], g[7], g[8]), f);
      }
      H.w += ((g ? 1 : 0) - H.w) * (1 - Math.exp(-6 * dt));
      if (H.w > 0.01) { const mid = pos(B.LeftArm, V()).add(pos(B.RightArm, _c)).multiplyScalar(0.5); wrist.lerp(mid.add(H.p), H.w); out.lerp(H.e, H.w); }
      if (sd < 0 && o.wave > 0) { const w = smooth(0, 1, o.wave); wrist.lerp(_t.set(a.x - 0.2 + 0.09 * Math.sin(t * 9.5), a.y + 0.33, a.z + 0.2), w); out.lerp(_t.set(-1, -0.7, 0.1), w); }
      const elbow = ik(a, wrist, this.arm[0], this.arm[1], out, V());
      this._aim(B[S + 'Arm'], B[S + 'ForeArm'], elbow);
      this._aim(B[S + 'ForeArm'], B[S + 'Hand'], wrist);
      if (H.w > 0.05 && H.th.lengthSq() > 0.01) { this._twist(B[S + 'ForeArm'], B[S + 'Hand'], B[S + 'HandThumb1'], H.th, 0.65 * H.w); this._twist(B[S + 'Hand'], B[S + 'HandMiddle1'], B[S + 'HandThumb1'], H.th, H.w); }
      if (sd < 0 && o.wave > 0.02) {
        // (the open palm to them, the fingers up)
        const w = smooth(0, 1, o.wave), up = _t.copy(wrist).add(_h.set(0.03 * Math.sin(t * 9.5 + 0.6), 1, 0.05)), q0 = B[S + 'ForeArm'].quaternion.clone(), h0 = B[S + 'Hand'].quaternion.clone();
        this._twist(B[S + 'ForeArm'], B[S + 'Hand'], B[S + 'HandThumb1'], V().set(1, 0, 0), 0.8); this._aim(B[S + 'Hand'], B[S + 'HandMiddle1'], up); this._twist(B[S + 'Hand'], B[S + 'HandMiddle1'], B[S + 'HandThumb1'], V().set(1, 0, 0.1));
        const q1 = B[S + 'ForeArm'].quaternion.clone(), h1 = B[S + 'Hand'].quaternion.clone(); B[S + 'ForeArm'].quaternion.slerpQuaternions(q0, q1, w); B[S + 'Hand'].quaternion.slerpQuaternions(h0, h1, w);
        B[S + 'ForeArm'].updateWorldMatrix(false, true);
      } else if (still > 0.05 && H.w < 0.6) {
        // (the fingers down into the pocket, or over the other hand; hanging, the palm to the thigh, the thumb ahead)
        const k = smooth(0, 1, D.w) * still * (1 - H.w), F = B[S + 'ForeArm'], P = B[S + 'Hand'], hang = (1 - smooth(0, 1, D.w)) * still * (1 - H.w);
        if (hang > 0.02) this._twist(F, P, B[S + 'HandThumb1'], _h.set(-sd * 0.25, 0, 1), 0.7 * hang);
        if (k > 0.02 && D.f.lengthSq() > 0.01) { const h0 = P.quaternion.clone(); this._aim(P, B[S + 'HandMiddle1'], _t.copy(wrist).add(D.f)); const h1 = P.quaternion.clone(); P.quaternion.slerpQuaternions(h0, h1, k); P.updateWorldMatrix(false, true); }
      }
      this.rest(S, sd, (G.open && g ? 0.12 : G.prop && g ? 0.85 : 0.42 + (D.curl - 0.42) * D.w) * (1 - (sd < 0 ? o.wave : 0)));
    }
    // (the eyes: where they look, and never quite still on it; the lids go down with them)
    const D = this.face.dart(dt), ey = clamp(down - D.y, -0.3, 0.4);
    for (const e of this.eyes) e.b.quaternion.setFromAxisAngle(e.up, clamp(to + D.x, -0.5, 0.5)).multiply(_q.setFromAxisAngle(e.side, ey)).multiply(e.rest);
    this.hold(G);
    this.face.update(Math.min(dt, 0.25), { lid: 0.2 + 0.5 * Math.max(0, ey) + (0.8 - 0.5 * Math.max(0, ey)) * Math.max(o.lid, G.eyes || 0), act: o.act, at: o.at, ...more });
  }

  /** What is in their hand, put there. */
  hold(G) {
    const B = this.B, h = this.now.R.w;
    for (const [k, g] of Object.entries(this.props)) g.visible = G.prop === k && h > 0.55;
    const g = this.props[G.prop];
    if (!g?.visible) return;
    const a = pos(B.RightHand, _a), f = pos(B.RightHandMiddle1, _b), head = pos(B.Head, _c);
    if (G.prop === 'cup') { g.position.copy(a).lerp(f, 1.05).add(_t.set(0.038, 0.0, 0.012)); g.rotation.set(-0.95 * G.tip, 0, 0); } else if (G.prop === 'phone') {
      g.position.copy(a).lerp(f, 1.1).add(_t.set(0.012, 0.02, -0.022)); g.lookAt(_t.copy(head).add(_h.set(0, 0.08, 0.06)));
    } else { g.position.copy(a).lerp(pos(B.LeftHand, _t), 0.5); g.position.y += 0.045; g.position.z += 0.055; g.rotation.set(0, 0, 0); }
  }

  /** A hand at rest: the fingers a little curled, toward the palm (worked out once: turned the same in the hand each time). */
  rest(S, sd, much) {
    const B = this.B;
    let C = this.curled[S];
    if (!C) {
      // (the palm is the side the thumb folds to)
      const h = pos(B[S + 'Hand'], V()), i1 = pos(B[S + 'HandIndex1'], V()), p1 = pos(B[S + 'HandPinky1'], V()), along = i1.clone().add(p1).multiplyScalar(0.5).sub(h).normalize(), across = i1.clone().sub(p1).normalize();
      const palm = V().crossVectors(along, across).normalize(), th = pos(B[S + 'HandThumb3'], V()).sub(h); if (th.dot(palm) < 0) palm.negate();
      const axis = V().crossVectors(along, palm).normalize();
      C = this.curled[S] = [];
      for (const f of FINGERS) for (let j = 1; j <= 3; j++) { const b = B[S + 'Hand' + f + j]; if (b) C.push({ b, axis: axis.clone().applyQuaternion(b.parent.getWorldQuaternion(new THREE.Quaternion()).invert()), k: [0.7, 1.1, 0.8][j - 1] * (f === 'Index' ? 0.75 : f === 'Pinky' ? 1.15 : 1) }); }
    }
    for (const c of C) c.b.quaternion.premultiply(_q.setFromAxisAngle(c.axis, much * c.k));
  }

  shadow(on) { for (const o of this.meshes) o.castShadow = on; }

  dispose() { this.hush(); this.group.traverse((o) => o.skeleton?.dispose()); }

  /** What they say, over their head (null: nothing any more). */
  hush() { if (this.bubble) { this.group.remove(this.bubble); this.bubble.material.map.dispose(); this.bubble.material.dispose(); this.bubble = null; } }
  say(text) {
    this.hush();
    const c = bubbleCanvas(text, 3), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    this.bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, fog: false }));
    this.bubble.renderOrder = 6; this.bubble.userData = { w: c.width / 190, h: c.height / 190, text };
    this.group.add(this.bubble);
  }
}

/** The people of the open world, as you drive it. */
export class People {
  /** renderer: render/Renderer.js; keep(region): [x, z, r] places to leave clear, in its frame. */
  constructor(world, renderer, keep = () => []) {
    this.world = world; this.renderer = renderer; this.keep = keep;
    this.all = []; this.known = new Set();
    this.here = [];                                         // (those drawn just now, on their feet)
    this.busy = false; this.next = 0;
    this.shared = null;                                     // (game/Shared.js: whose game each camp of them lives in)
    this.group = new THREE.Group(); this.group.name = 'people'; renderer.scene.add(this.group);
    this.free = (x, z) => footing(world, x, z);
    this.company = null; this.now = { hour: 12, rain: false }; this.talk = true;
    this.waiting = new Map(); this.asked = 0; this.took = [];
  }

  /**
   * Their minds (game/mindWorker.js): the model read and kept in a worker. Until it is there, or if it can't be, they stand
   * about, watch the trucks and wave.
   */
  wake(url) {
    if (this.worker || typeof Worker === 'undefined') return;
    try { this.worker = new Worker(new URL('../game/mindWorker.js', import.meta.url), { type: 'module' }); } catch (e) { console.warn('people', e); return; }
    this.worker.onerror = (e) => { console.warn('people', e.message || 'no mind'); this.company = null; };
    this.worker.onmessage = ({ data: m }) => {
      if ('ready' in m) {
        if (!m.ready) { console.warn('people', m.why); return; }
        this.company = new Company({
          world: this.world, placeOf: (p) => (p.place ||= placeOf(p.region)), beaconsBy: (p) => p.beacons || [],
          tell: (p, words, mate, place) => spoken(words, place, mate?.called || mate?.id, () => p.rand()),
          ask: (moment, options) => new Promise((resolve) => { const id = ++this.asked; this.waiting.set(id, resolve); this.worker.postMessage({ id, moment, options }); }),
          rides: this.rides,
        });
        if (this.rides) Object.assign(this.rides, { ask: this.company.ask, tell: this.company.tell });
        return;
      }
      if (m.why) console.warn('people', m.why);
      if (m.ms) { this.took.push(m.ms); if (this.took.length > 50) this.took.shift(); }
      this.waiting.get(m.id)?.(m.thought); this.waiting.delete(m.id);
    };
    this.worker.postMessage({ load: url });
  }

  /** The people of the maps that have come in since. */
  join() {
    for (const r of this.world.regions) {
      if (this.known.has(r.id)) continue;
      this.known.add(r.id);
      const those = [], marks = (r.map.landmarks || []).map((l) => ({ type: l.type, x: l.x + r.cx, z: l.z + r.cz }));
      for (const p of folkOf(r.world, r.map.landmarks || [], this.keep(r))) {
        const D = p.benches[0]?.door, door = D ? { x: D.x + r.cx, z: D.z + r.cz } : null, beacons = (r.map.beacons || []).map((b) => ({ name: b.name, x: b.x + r.cx, z: b.z + r.cz })), porch = p.porch && { ...p.porch, x: p.porch.x + r.cx, z: p.porch.z + r.cz };
        this.all.push({ who: new Bystander({ ...p, x: p.x + r.cx, z: p.z + r.cz, porch, seats: p.seats.map(([x, z, h, yaw, o]) => [x + r.cx, z + r.cz, h, yaw, o]), benches: p.benches.map((b) => ({ ...b, x: b.x + r.cx, z: b.z + r.cz, door })), region: r.id, beacons, marks }), fig: null, skip: 0, dt: 0, y: null });
        those.push(this.all.at(-1).who);
      }
      this.shared?.add(r.id, those);
    }
  }

  /**
   * dt s on: eyes (the camera's place, and where our friends are), trucks as Bystander.update has them (kind, dirty,
   * dented too: Company.moment); now: { hour, rain }. Those near a friend live on too, seen from here or not.
   */
  update(dt, eyes, trucks, now = this.now) {
    const here = this.here, E = [eyes].flat(), eye = E[0], among = E.length > 1; here.length = 0;
    if ((this.next -= dt) <= 0) { this.next = 0.5; if (this.known.size !== this.world.regions.length) this.join(); this.fetch(eye); }
    for (const p of this.all) {
      const lives = among && p.who.camp?.any < LOAD;
      if (!p.fig && !lives) continue;
      // (at the wheel of their truck: core/Game.js draws them there)
      if (p.who.riding) { if (p.fig) { p.fig.group.visible = false; p.fig.hush(); } p.dt = 0; continue; }
      const w = p.who, d = Math.hypot(w.x - eye.x, w.z - eye.z), near = trucks.filter((T) => Math.abs(T.x - w.x) < 60 && Math.abs(T.z - w.z) < 60);
      const o = w.update(Math.min(dt, 0.1), near, this.free);
      o.warm = o.seat > 0 && !!w.seat?.[4]?.fire && !now?.rain && (now?.hour < 6.2 || now?.hour > 18.6);
      if (p.ready || lives) here.push(w);
      if (!p.fig) continue;
      const g = p.fig.group; p.dt += dt;
      g.visible = d < SHOW && p.ready;
      if (!g.visible) continue;
      // (up and down a porch's edge, and onto a seat, in a moment, not at once)
      const y = this.floor(w); p.y = p.y === null || Math.abs(y - p.y) > 1.2 ? y : p.y + (y - p.y) * (1 - Math.exp(-14 * dt));
      g.position.set(w.x, p.y, w.z); g.rotation.y = w.yaw;
      this.speech(p, d);
      // (posed every frame close by; further off, and standing still, less often)
      const every = w.speed > 0.05 || o.wave > 0.02 || d < 14 || (w.line && d < 25) ? 1 : d < 40 ? 2 : 4; p.fig.shadow(d < SHADOW);
      if (p.skip++ % every) continue;
      const parent = g.parent, turned = g.rotation.y, at = g.position.clone();
      parent?.remove(g); g.position.set(0, 0, 0); g.rotation.y = 0; g.updateMatrixWorld(true);
      // (their eyes: on where the head is going; on yours, when you are near and before them, as often as not)
      let to = (w.gaze.turn - o.turn) * 0.25, down = 0;
      if (d < 9 && o.act !== 'phone' && Math.sin(w.t * 0.37 + w.seed * 20) > -0.35) { const a = Math.atan2(eye.x - w.x, eye.z - w.z) - w.yaw, q = a - 2 * Math.PI * Math.round(a / (2 * Math.PI)) - o.turn; if (Math.abs(q) < 0.75) { to = q; down = Math.atan2(p.y + p.fig.build.tall - 0.12 - (eye.y ?? p.y + 1.6), Math.max(d, 0.6)) - o.look; } }
      const S = this.renderer.sky?.sunDir, sun = S && S.y > 0.05 && !now?.rain && !p.fig.dark ? clamp((S.x * Math.sin(w.yaw + o.turn) + S.z * Math.cos(w.yaw + o.turn)) * 1.6 - 0.5, 0, 1) * clamp(1.4 - S.y, 0, 1) : 0;
      p.fig.pose(o, w.gait, w.speed, w.stance, w.t, to, p.dt, down, { line: w.line?.text || null, sun, fright: w.fright }); p.dt = 0;
      g.position.copy(at); g.rotation.y = turned; parent?.add(g);
    }
    // (those whose camp lives here think here; with friends about, what they say is for them as well)
    if (this.company) { this.company.talk = this.talk || among; this.company.update(dt, here.filter((w) => w.camp?.mine !== false), E, now); }
  }

  /** What they are saying, over their head: as big as can be read from here. */
  speech(p, d) {
    const L = this.talk && d < HEAR ? p.who.line : null, f = p.fig;
    if (!L) { f.hush(); return; }
    if (f.bubble?.userData.text !== L.text) f.say(L.text);
    const b = f.bubble, k = clamp(d / 6.2, 0.8, 3.6);
    b.scale.set(b.userData.w * k, b.userData.h * k, 1);
    b.position.set(0, (p.who.out.seat ? f.build.tall * 0.5 + p.who.out.seat : f.build.tall) + 0.12 + b.userData.h * k * 0.5, 0);
    b.material.opacity = clamp(L.left / 0.4, 0, 1) * clamp((HEAR - d) / 4, 0, 1);
  }

  /** What they stand on: the ground, or the porch they are on; sat on its edge, the ground under their feet. */
  floor(w) {
    const sat = w.out.seat > 0.2 && w.porch && !w.seat?.[4];
    const up = sat ? 0 : onPorch(w.porch, w.x, w.z);
    if (up > 0) return Math.max(this.world.height(w.x, w.z), this.world.terrain(w.porch.x, w.porch.z) + up);
    const h = sat ? this.world.terrain(w.porch.x, w.porch.z) : this.world.height(w.x, w.z);
    return !sat && this.world.surfaceAt(w.x, w.z).name === 'mud' ? h - 0.035 : h;   // (their boots in it)
  }

  /** The nearest of those coming up made ready, one at a time; those left far behind let go of. */
  fetch(eye) {
    let best = null, bd = LOAD, last = null, ld = 0, n = 0;
    for (const p of this.all) {
      const d = Math.hypot(p.who.x - eye.x, p.who.z - eye.z);
      if (p.fig && p.ready && !p.who.riding && d > GONE) this.leave(p);
      else if (!p.fig && d < bd) { bd = d; best = p; }
      if (p.fig) { n++; if (d > ld && !p.who.riding) { ld = d; last = p; } }
    }
    // (as many as there may be: one nearer takes the place of the furthest, once that is well off)
    const most = MOST[this.renderer.quality] ?? 8;
    if (n > most || (n === most && best && ld > 70 && ld > bd + 25)) { this.leave(last); n--; }
    if (best && !this.busy && n < most) { this.busy = true; this.bring(best).catch((e) => console.warn('people', e)).finally(() => { this.busy = false; }); }
  }

  async bring(p) {
    p.as = p.who.look;
    const A = await loadDriverAssets(p.as);
    if (!A) { this.all.splice(this.all.indexOf(p), 1); return; }
    await idle(8);
    const f = new Figure(A);
    f.pose(p.who.out, 0, 0, p.who.stance, 0);
    f.group.visible = false;
    await idle(8);
    this.group.add(f.group);
    p.fig = f; p.ready = false;
    for (const g of Object.values(f.props)) g.visible = true;       // (their shaders with the rest)
    f.shadow(true);
    await this.renderer.warm(f.group).catch(() => {});
    await warmTextures(this.renderer.renderer, f.group, () => idle(6));
    p.ready = true;
  }

  leave(p) {
    this.group.remove(p.fig.group);
    const f = p.fig; p.fig = null; p.ready = false;
    f.dispose(); dropLook(p.as);
  }
}
