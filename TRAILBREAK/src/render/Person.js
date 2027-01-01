// The driver, a real person (game/Drivers.js, render/DriverAssets.js) in the driver's seat. He, or she, sits on the seat
// (render/Seats.js, render/Cockpit.js) as they are built (DriverAssets buildOf): hips down in its cushion, back along its
// backrest, feet on the floor;
// belted (render/Belt.js). His arms reach the steering wheel with two-bone IK and his fingers lie round its rim; the
// hands go round with the wheel and take new grips (render/Hands.js). His eyes and lids live (render/Posture.js face,
// render/Face.js). In the cab view the camera is where his eyes are: his head folds away, and it is his own arms, chest
// and lap you see. The posing began as NIGHTSHIFT's (vehicles/Driver.js), in the truck body's design frame: +z forward,
// +x left, y up.
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { Hands } from './Hands.js';
import { Posture } from './Posture.js';
import { shaded } from './Face.js';
import { Belt } from './Belt.js';
import { Expression } from './Expression.js';

// m: how far the cushion and the backrest give under him, and the lining and the air over his hair
const SIT = { sink: 0.035, press: 0.02, room: 0.05 };
const REST = 0.045;                        // m: how far out from the backrest a headrest stands
const HAND = 0.088;                        // m, the wrist to the knuckles: the hand the holds below are for
const FINGERS = ['Index', 'Middle', 'Ring', 'Pinky'];
export const pos = (o, out) => out.setFromMatrixPosition(o.matrixWorld);
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const _p = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _k = new THREE.Vector3();
const _id = new THREE.Vector3(), _ik = new THREE.Vector3();
const _q = new THREE.Quaternion(), _qp = new THREE.Quaternion(), _qd = new THREE.Quaternion();

/** Two-bone IK: the joint between root a and target t (lengths l1, l2), bending toward `hint`. */
export function ik(a, t, l1, l2, hint, out) {
  _id.subVectors(t, a);
  const d = clamp(_id.length(), 0.05, l1 + l2 - 1e-3);
  _id.normalize();
  const cosA = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  _ik.copy(hint).addScaledVector(_id, -hint.dot(_id)).normalize();
  return out.copy(a).addScaledVector(_id, l1 * cosA).addScaledVector(_ik, l1 * Math.sqrt(1 - cosA * cosA));
}

/** rad: how far a hand at ease is cocked back off its forearm, and dips toward the little finger; how far the rim may lie aslant across the palm. */
const COCK = 0.14, DIP = 0.16, ASLANT = 0.66;
/**
 * Where a hand holds the rim, as one at ease does: `at` rad round it (0 at the driver's left, pi/2 at the top), sd 1 the left
 * hand and -1 the right, loosened on it by `lift` (0..1, sliding to a new grip), its forearm coming along `f` (none: straight along the
 * column). A hand goes round a bar whichever way its arm comes: the palm turned round the rim to it, and the rim aslant across
 * the palm, from the root of the forefinger to the heel under the little one, so the wrist stays all but straight. (Held square
 * to the rim, palm on its outside, every wrist was bent 40 to 75 degrees: the arms come up to a wheel that leans away.) The thumb
 * lies along it toward the top. W: the wheel, { hub, axis (toward the driver), up0 (its top, straight ahead), right0 (the driver's
 * right), R (the rim's radius), tube (its thickness's) }; big: his hand's size, 1 as HAND. Returns the wrist, the knuckles, across
 * (the line of the knuckles, to the forefinger) and what the fingers go round (grip, radial, axis, tang along it, round, slant; thumb: how far off the rim's middle the thumb lies).
 */
export function rimHold(W, at, sd, lift, big = 1, f = null) {
  const radial = W.up0.clone().multiplyScalar(Math.sin(at)).addScaledVector(W.right0, -Math.cos(at));
  const grip = W.hub.clone().addScaledVector(radial, W.R).addScaledVector(W.axis, 0.02 * lift);
  const tang = W.right0.clone().multiplyScalar(Math.sin(at)).addScaledVector(W.up0, Math.cos(at)).multiplyScalar(sd).normalize();   // (along the rim, the thumb's way)
  const round = W.tube + 0.0095 + 0.018 * lift;      // (how far off the rim's middle the middles of his fingers lie, round it; loosened, to slide along it)
  const roll = f ? clamp(Math.atan2(f.dot(radial), -f.dot(W.axis)) + COCK, -0.5, 0.95) : 0.2, s = f ? Math.asin(clamp(f.dot(tang), -1, 1)) : 0;
  const aslant = Math.sign(s) * clamp(Math.abs(s) - DIP, 0, s > 0 ? ASLANT : ASLANT * 0.6);
  const on = radial.clone().multiplyScalar(Math.sin(roll)).addScaledVector(W.axis, -Math.cos(roll)), palm = radial.clone().multiplyScalar(-Math.cos(roll)).addScaledVector(W.axis, -Math.sin(roll));
  const dir = on.clone().multiplyScalar(Math.cos(aslant)).addScaledVector(tang, Math.sin(aslant)), across = tang.clone().multiplyScalar(Math.cos(aslant)).addScaledVector(on, -Math.sin(aslant));
  const knuck = grip.clone().addScaledVector(palm, -round * 1.02 - 0.004).addScaledVector(dir, 0.012);
  const wrist = knuck.clone().addScaledVector(dir, -0.087 * big).addScaledVector(palm, -0.01 * big);
  return { radial, grip, tang, wrist, knuck, across, round, thumb: (W.tube + 0.0095 + 0.005 * lift) * 1.13, slant: aslant * 0.55, axis: W.axis };
}

/**
 * A hand resting on the gear lever's knob (or his knee) at `at`: over it, palm down, the fingers curling round its far
 * side, the thumb on his side. sd as rimHold.
 */
export function knobHold(at, sd, big = 1, f = null) {
  const grip = at.clone(), up = new THREE.Vector3(0, 1, 0), fwd = f ? new THREE.Vector3(f.x, clamp(f.y, -0.5, 0.1), f.z) : new THREE.Vector3(-0.25 * sd, -0.12, 1); fwd.normalize();
  const knuck = grip.clone().addScaledVector(up, 0.035).addScaledVector(fwd, 0.015);
  const wrist = knuck.clone().addScaledVector(fwd, -0.09 * big).addScaledVector(up, 0.012), across = new THREE.Vector3().crossVectors(up, fwd).multiplyScalar(-sd).normalize();
  return { radial: up, grip, tang: across, wrist, knuck, across };
}
/** Between two holds, k of the way (0: a's), lifted clear on the way. */
export function between(a, b, k) {
  if (k <= 0) return a;
  const up = Math.sin(Math.PI * k) * 0.06, mix = (n, l = 0) => a[n].clone().lerp(b[n], k).add(new THREE.Vector3(0, l, -l * 0.4));
  return { grip: mix('grip', up), knuck: mix('knuck', up), wrist: mix('wrist', up), radial: mix('radial').normalize(), tang: mix('tang').normalize(), across: mix('across').normalize() };
}

/** Turning bones in world space (here: the truck body's frame), and a hand round the rim. */
export class Poser {
  constructor() { this.curl = new Map(); }       // which way each finger joint curls (found on the first pose)

  // rotate `bone` about world `axis` by `th`, the way that brings `tip` closest to `c`
  _curl(bone, tip, axis, th, c) {
    let sgn = this.curl.get(bone);
    if (sgn === undefined) {
      let bd = 1e9;
      for (const s of [1, -1]) {
        const save = bone.quaternion.clone();
        this._rotW(bone, _qd.setFromAxisAngle(axis, th * s));
        const d = pos(tip, _c).distanceTo(c);
        if (d < bd) { bd = d; sgn = s; }
        bone.quaternion.copy(save); bone.updateWorldMatrix(false, true);
      }
      this.curl.set(bone, sgn);
    }
    this._rotW(bone, _qd.setFromAxisAngle(axis, th * sgn));
  }

  // rotate `bone` (its children with it) so the joint `tip` moves onto `target`
  _aim(bone, tip, target) {
    bone.updateWorldMatrix(true, false);
    pos(bone, _p); pos(tip, _c);
    _d.subVectors(_c, _p).normalize(); _k.subVectors(target, _p).normalize();
    this._rotW(bone, _qd.setFromUnitVectors(_d, _k));
  }

  // apply a world-space rotation to a bone
  _rotW(bone, qw) {
    bone.getWorldQuaternion(_q).premultiply(qw);
    bone.parent.getWorldQuaternion(_qp).invert();
    bone.quaternion.copy(_qp.multiply(_q));
    bone.updateWorldMatrix(false, true);
  }

  // roll `bone` about its own axis (toward `tip`) so that `ref` points as near `dir` as it can
  _twist(bone, tip, ref, dir, share = 1) {
    bone.updateWorldMatrix(true, false);
    const o = pos(bone, new THREE.Vector3()), ax = pos(tip, new THREE.Vector3()).sub(o).normalize();
    const r = pos(ref, new THREE.Vector3()).sub(o);
    r.addScaledVector(ax, -r.dot(ax)).normalize();
    const w = dir.clone().addScaledVector(ax, -dir.dot(ax)).normalize();
    const ang = Math.atan2(ax.dot(_d.crossVectors(r, w)), r.dot(w));
    this._rotW(bone, _qd.setFromAxisAngle(ax, ang * share));
  }

  // roll `bone` about its own axis (toward `tip`) so that the hand's line of knuckles, the little finger's to the forefinger's, lies along `dir`
  _palm(B, S, bone, tip, dir, share = 1) {
    const i = B[S + 'HandIndex1'], p = B[S + 'HandPinky1']; if (!i || !p) return;
    bone.updateWorldMatrix(true, true);
    const ax = pos(tip, new THREE.Vector3()).sub(pos(bone, _p)).normalize(), r = pos(i, new THREE.Vector3()).sub(pos(p, _p));
    r.addScaledVector(ax, -r.dot(ax)).normalize();
    const w = dir.clone().addScaledVector(ax, -dir.dot(ax)).normalize();
    this._rotW(bone, _qd.setFromAxisAngle(ax, Math.atan2(ax.dot(_d.crossVectors(r, w)), r.dot(w)) * share));
  }

  // turn `bone` by `a` (rad) about a world axis
  _turn(bone, axis, a) { if (bone && a) this._rotW(bone, _qd.setFromAxisAngle(axis, a)); }

  // a hand on the rim (rimHold): palm on it, thumb along it, fingers over and round behind it. B: bones by the usual
  // names ('Left' / 'Right' + Hand, HandMiddle1, HandIndex1..4, HandThumb1..4)
  _gripRim(B, S, h) {
    if (!B[S + 'HandMiddle1']) return;
    this._aim(B[S + 'Hand'], B[S + 'HandMiddle1'], h.knuck);
    this._palm(B, S, B[S + 'Hand'], B[S + 'HandMiddle1'], h.across);
    // on the rim: each finger laid round it, joint after joint as far on as the bone between them reaches, from the
    // knuckles outside over the far side to its tip on the inside, aslant as the hand lies on it; the thumb the other way, over
    // the near side and along it
    if (h.round) {
      const lay = (f, from, way, slant) => {
        for (let j = from; j <= 3; j++) {
          const bone = B[S + 'Hand' + f + j], tip = B[S + 'Hand' + f + (j + 1)];
          if (!bone || !tip) break;
          const p = pos(bone, new THREE.Vector3()), L0 = p.distanceTo(pos(tip, _c)), L = L0 * Math.cos(slant), d = p.clone().sub(h.grip), along = d.dot(h.tang) + L0 * Math.sin(slant), r = Math.max(Math.hypot(d.dot(h.radial), d.dot(h.axis)), h.round * 0.98);
          const a = Math.atan2(-d.dot(h.axis), d.dot(h.radial)), R1 = f === 'Thumb' ? h.thumb : h.round, c = clamp((r * r + R1 * R1 - L * L) / (2 * r * R1), -0.8, 0.999), b = a + way * Math.acos(c);
          this._aim(bone, tip, h.grip.clone().addScaledVector(h.tang, along).addScaledVector(h.radial, Math.cos(b) * R1).addScaledVector(h.axis, -Math.sin(b) * R1));
        }
      };
      for (const f of FINGERS) lay(f, 1, 1, h.slant);
      // (the thumb brought in to the rim from its root, then laid along its near side)
      const t1 = B[S + 'HandThumb1'], t2 = B[S + 'HandThumb2'];
      if (t1 && t2) {
        const p = pos(t1, new THREE.Vector3()), L = p.distanceTo(pos(t2, _c)), d = p.clone().sub(h.grip), a = Math.atan2(-d.dot(h.axis), d.dot(h.radial)) + 0.15;
        const side = h.radial.clone().multiplyScalar(Math.cos(a)).addScaledVector(h.axis, -Math.sin(a)), near = h.grip.clone().addScaledVector(side, h.thumb * 1.1), along = (d.dot(h.tang) + 0.8 * L);
        this._aim(t1, t2, near.addScaledVector(h.tang, along));
      }
      lay('Thumb', 2, -1, 0.8);
      return;
    }
    // each finger joint curls about the rim's direction, whichever way brings the fingertip round toward the rim
    for (const f of FINGERS) {
      for (let j = 1; j <= 3; j++) {
        const bone = B[S + 'Hand' + f + j], tip = B[S + 'Hand' + f + (j + 1)];
        if (!bone || !tip) break;
        this._curl(bone, tip, h.tang, this.curlAng[j - 1], h.grip);
      }
    }
    // the thumb round the rim from inside
    for (let j = 2; j <= 3; j++) {
      const bone = B[S + 'HandThumb' + j], tip = B[S + 'HandThumb' + (j + 1)];
      if (bone && tip) this._curl(bone, tip, h.radial, this.thumbAng * (j === 1 ? 0.6 : 1), h.grip);
    }
  }
}

const STILL = { lean: 0, nod: 0, bob: 0, twist: 0, turn: 0, look: 0, tilt: 0, brace: 0, breath: 0, gas: 0, brake: 0, eyeX: 0, eyeY: 0, lid: 0.2 };
/** The man in the seat (a Mixamo-named rig: Hips, Spine, ..., LeftHandIndex1..3). */
export class Man extends Poser {
  /** template, build: a driver's (render/DriverAssets.js); inside: in a closed cabin. */
  constructor(template, build, inside = true, mood = 0.12) {
    super();
    this.build = build;
    this.curlAng = [0.9, 1.05, 0.7]; this.thumbAng = 0.5;
    this.X = new THREE.Vector3(1, 0, 0); this.Y = new THREE.Vector3(0, 1, 0); this.Z = new THREE.Vector3(0, 0, 1);
    this.model = SkeletonUtils.clone(template);
    const faces = [];                      // (the meshes his face moves: render/Expression.js, render/Face.js)
    this.hair = [];                        // (long hair hangs on his neck and back too: hidden with his head)
    const B = (this.B = {});
    this.model.traverse((o) => {
      if (o.isBone) B[o.name.replace(/_\d+$/, '')] ||= o;
      // (posed far from its bind pose: never culled by its bind-pose bounds; it lives inside the cab, in its shade)
      if (o.isMesh) { o.frustumCulled = false; o.castShadow = false; o.receiveShadow = true; if (o.morphTargetInfluences) faces.push(o); if (o.name === 'pack') o.visible = false; if (o.material.name === 'hair') this.hair.push(o); if (inside) o.material = shaded(o.material); }
    });
    this.look = new Expression(faces, { lids: build.lids, mood, seed: 0.3 });
    // joints this rig lacks, to aim with: the top of the head, the fingertips (nothing is skinned to them)
    const add = (parent, name, at) => { const b = new THREE.Bone(); b.name = name; b.position.copy(at); parent.add(b); return b; };
    // (over the head as it is held looking straight ahead: up, on a rig whose bones are squared to the world)
    if (B.Head && !B.HeadTop_End) B.HeadTop_End = add(B.Head, 'HeadTop_End', build.square ? new THREE.Vector3(0, 0.2, 0.004) : B.Head.position.clone().multiplyScalar(1.8));
    for (const S of ['Left', 'Right']) for (const f of [...FINGERS, 'Thumb']) {
      const j3 = B[S + 'Hand' + f + '3'];
      if (j3 && !B[S + 'Hand' + f + '4']) B[S + 'Hand' + f + '4'] = add(j3, S + 'Hand' + f + '4', j3.position.clone().multiplyScalar(0.8));
    }
    this.bones = [];
    this.model.traverse((o) => { if (o.isBone) { o.userData.rest = o.quaternion.clone(); o.userData.restS = o.scale.clone(); this.bones.push(o); } });
    // (the bones whose places make his arms' lengths, and how much longer than his own he needs them, by view: pose)
    this.reach = ['LeftForeArm', 'LeftHand', 'RightForeArm', 'RightHand'].map((k) => B[k]).filter(Boolean); this.long = {}; this.tries = {}; this.fit = this.slide = this.ahead = 0;
    for (const b of this.reach) b.userData.restP = b.position.clone();
    // to his height
    this.model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(this.model);
    this.model.scale.multiplyScalar(build.unit ?? build.tall / (box.max.y - box.min.y));
    // (his eyes turn in his head: across and up as the head has them)
    this.eyes = [B.LeftEye, B.RightEye].filter(Boolean).map((b) => { const q = b.parent.getWorldQuaternion(new THREE.Quaternion()).invert(); return { b, rest: b.quaternion.clone(), up: this.Y.clone().applyQuaternion(q), side: this.X.clone().applyQuaternion(q) }; });
  }

  /** His eyes and lids just now (P: render/Posture.js out): apart from the rest of him, which holds still far longer. */
  face(P, dt = 0, line = null) {
    for (const e of this.eyes) e.b.quaternion.setFromAxisAngle(e.up, P.eyeX).multiply(_q.setFromAxisAngle(e.side, P.eyeY)).multiply(e.rest);
    // (braced for it, his teeth set and his eyes narrowed)
    this.look.update(Math.min(dt, 0.25), { lid: P.lid, act: 'drive', line, effort: clamp((P.brace || 0) * 0.8, 0, 0.8) });
  }

  /** The highest his eyes can be (m) under the roof of the cabin he sits in (sit), at z: the cab view's, or his own. */
  under(eye, sit, z = eye.z) {
    if (sit.open) return Infinity;
    return Math.min(eye.y + 0.07, ((z === eye.z ? null : sit.over?.(z)) ?? sit.roof ?? Infinity) - this.build.crown - SIT.room);
  }

  /**
   * In his seat (render/Seats.js): his hips down on the cushion and back against the backrest, his back along it, his
   * head under the roof (`eye`: the cab view's, no more than a little below his own). near: how far (rad) he leans off
   * it to the wheel; ahead: how far (m) he has slid forward to it, or in the cab view his body has come on under the
   * camera. Returns his feet: how far below his hips and ahead of them his ankles are, on the floor.
   */
  sitDown(eye, sit, near, cab, ahead = 0) {
    const B = this.B, m = this.model, X = this.X, b = this.build, hips = new THREE.Vector3(eye.x, sit.y + b.under - SIT.sink, sit.z + (b.back - SIT.press) / Math.cos(sit.lean) + 0.125 * Math.tan(sit.lean) + (cab ? 0 : ahead));
    m.position.add(hips).sub(pos(B.Hips, _p));
    m.updateMatrixWorld(true);
    // (the pelvis rolled back, the small of the back along the seat, the chest and the neck coming forward off it)
    this._turn(B.Hips, X, -0.9 * sit.lean);
    this._turn(B.Spine1, X, 0.05); this._turn(B.Spine2, X, 0.11); this._turn(B.Neck, X, 0.12);
    // (his hair and the lining between his eyes and the roof)
    const most = this.under(eye, sit);
    for (let t = sit.lean + 0.02, k = 0; k < 8; k++, t += 0.04) {
      this._aim(B.Spine, B.Head, pos(B.Spine, new THREE.Vector3()).add(new THREE.Vector3(0, Math.cos(t), -Math.sin(t))));
      if (pos(B.Head, _p).y + b.eye <= most) break;
    }
    const over = pos(B.Head, _p).y + b.eye - most;                // (still too tall for it: slid down in the seat)
    if (over > 0) { m.position.y -= over; hips.y -= over; m.updateMatrixWorld(true); }
    // (in the cab view: his eyes where the camera is, whichever is out; only his arms, chest and lap are seen)
    if (cab) { const h = pos(B.Head, _p); m.position.y += eye.y - b.eye - h.y; m.position.z += Math.min(0, eye.z - b.on - 0.051 - h.z) + ahead; m.updateMatrixWorld(true); }
    // (and off it as far as keeps the back of his head clear of the headrest, which stands a little out from the backrest)
    if (!cab) { const h = pos(B.Head, _p), off = (h.z - sit.z + (h.y - sit.y) * Math.tan(sit.lean)) * Math.cos(sit.lean); near = Math.max(near, (b.skull + REST - off) / 0.79); }
    this._turn(B.Spine, X, near * 0.95); this._turn(B.Spine1, X, near * 0.6);
    // on the floor, his legs the straighter the lower he sits
    const hp = pos(B.LeftUpLeg, new THREE.Vector3()), L = this.leg ||= hp.distanceTo(pos(B.LeftLeg, _c)) + pos(B.LeftLeg, _p).distanceTo(pos(B.LeftFoot, _c));
    const down = Math.max(0.03, hp.y - sit.floor - b.ankle + 0.006), r = L * (0.93 - 0.11 * clamp((down - 0.2) / 0.25, 0, 1));
    // (his feet by the pedals still, slid forward: his knees come up)
    return [down, Math.max(0.24, Math.sqrt(Math.max(0.05, r * r - down * down)) - (cab ? 0 : ahead))];
  }

  /**
   * Seated in `sit` (render/Seats.js), his hands at holds: [left, right], each the hold (rimHold, knobHold) for a forearm coming along f; eye: the cab view's; cab:
   * that view, his head folded away. P: how he sits just now (render/Posture.js out).
   */
  pose(eye, holds, cab, P, sit) {
    const B = this.B, m = this.model, X = this.X, Y = this.Y, Z = this.Z;
    for (const b of this.bones) { b.quaternion.copy(b.userData.rest); b.scale.copy(b.userData.restS); }
    for (const b of this.reach) b.position.copy(b.userData.restP).multiplyScalar(this.long[cab] || 1);
    m.position.set(0, 0, 0);
    m.updateMatrixWorld(true);
    // (in the cab view the camera is where his eyes are: still, out of its way)
    if (cab) P = STILL;
    // (he sits up to the wheel as far as it takes to hold it with his elbows bent, found below the first time: fit, rad,
    // leaning to it, and slide, m, forward on his seat; in the cab view the camera is his eyes: his body comes on under
    // it, ahead, m)
    const feet = this.sitDown(eye, sit, cab ? 0 : this.fit, cab, cab ? this.ahead : this.slide);
    // thrown about by the truck, from the hips up; breathing
    this._turn(B.Spine, Z, P.lean * -0.45); this._turn(B.Spine1, Z, P.lean * -0.35); this._turn(B.Spine2, Z, P.lean * -0.2);
    this._turn(B.Spine, X, P.nod * 0.6); this._turn(B.Spine1, X, P.nod * 0.4 - P.breath * 0.006);
    this._turn(B.Spine1, Y, P.twist * 0.45); this._turn(B.Spine2, Y, P.twist * 0.55);
    m.position.y += P.bob;
    m.updateMatrixWorld(true);
    // the head held up and turned by the neck and the head between them
    this._aim(B.Neck, B.HeadTop_End, pos(B.Neck, new THREE.Vector3()).add(new THREE.Vector3(0, 1, 0.36)));
    this._aim(B.Head, B.HeadTop_End, pos(B.Head, new THREE.Vector3()).add(new THREE.Vector3(0, 1, 0.17)));
    for (const [b, k] of [[B.Neck, 0.4], [B.Head, 0.6]]) { this._turn(b, Z, -P.tilt * k); this._turn(b, X, P.look * k); this._turn(b, Y, P.turn * k); }
    // (up off the seat to the wheel, thrown up by a bump: under the roof all the same)
    const over = cab ? 0 : pos(B.Head, _p).y + this.build.eye - this.under(eye, sit, _p.z + this.build.on);
    if (over > 0) { m.position.y -= over; m.updateMatrixWorld(true); feet[0] = Math.max(0.03, feet[0] - over); }
    const held = [];
    for (const [i, sd] of [[0, 1], [1, -1]]) {
      const S = sd > 0 ? 'Left' : 'Right'; let h = holds[i](null);
      // the shoulder hangs, and goes forward with the reach and up with a hand held high; up too where he braces
      const sh = B[S + 'Shoulder'], a0 = pos(B[S + 'Arm'], new THREE.Vector3());
      if (sh) {
        const high = clamp((h.wrist.y - a0.y) * 0.9 + 0.1, 0, 0.3), far = clamp((h.wrist.distanceTo(a0) - 0.36) * 1.2, 0.02, 0.3);
        this._turn(sh, Z, sd * (high * 0.6 + P.brace * 0.07 + P.breath * 0.008 - 0.13)); this._turn(sh, Y, -sd * (0.1 + far));
      }
      const a = pos(B[S + 'Arm'], new THREE.Vector3());
      const l1 = a.distanceTo(pos(B[S + 'ForeArm'], _c)), l2 = pos(B[S + 'ForeArm'], _p).distanceTo(pos(B[S + 'Hand'], _c));
      // (the elbows heavy, hanging by his sides; out a little where he holds on hard, or where the wrist would be bent still:
      // where the hand holds is as its forearm comes, and that as the hand holds, so a few times over)
      const elbow = new THREE.Vector3(), f = new THREE.Vector3(); let out = 0;
      for (let k = 0; k < 5; k++) {
        ik(a, h.wrist, l1, l2, new THREE.Vector3(sd * (0.3 + 0.35 * P.brace + out), -1, -0.22), elbow);
        f.subVectors(h.wrist, elbow).normalize(); h = holds[i](f);
        out += (clamp((f.angleTo(_d.subVectors(h.knuck, h.wrist)) - 0.3) * 1.6, 0, 0.9) - out) * 0.6;
      }
      held[i] = h;
      this._aim(B[S + 'Arm'], B[S + 'ForeArm'], elbow);
      this._aim(B[S + 'ForeArm'], B[S + 'Hand'], h.wrist);
      // (half the hand's roll is the forearm's: all of it at the wrist wrung the sleeve's cuff)
      this._aim(B[S + 'Hand'], B[S + 'HandMiddle1'], h.knuck);
      this._palm(B, S, B[S + 'ForeArm'], B[S + 'Hand'], h.across, 0.5);
      this._gripRim(B, S, h);
    }
    if (this.long[cab] === undefined) {
      // (how much too far the further hand is for a comfortable reach, and how far it is for his arms at all)
      let short = 0, k = 1;
      for (const [i, S] of [[0, 'Left'], [1, 'Right']]) {
        const a = pos(B[S + 'Arm'], new THREE.Vector3()), e = pos(B[S + 'ForeArm'], new THREE.Vector3()), arm = a.distanceTo(e) + e.distanceTo(pos(B[S + 'Hand'], _c)), d = a.distanceTo(held[i].wrist);
        short = Math.max(short, d - (cab ? 0.95 : 0.915) * arm); k = Math.max(k, d / (arm * 0.985));
      }
      const tries = (this.tries[cab] = (this.tries[cab] || 0) + 1);
      if (short > 0.006 && tries < 9) {
        // off the backrest a little, then forward on the seat, then leaning further
        const was = this.fit + this.slide + this.ahead;
        if (cab) this.ahead = Math.min(this.ahead + short * 1.15, 0.3);
        else if (this.fit < 0.1) this.fit = Math.min(this.fit + short * 1.6, 0.1);
        else if (this.slide < 0.24) this.slide = Math.min(this.slide + short * 1.1, 0.24);
        else this.fit = Math.min(this.fit + short * 1.6, 0.32);
        if (this.fit + this.slide + this.ahead > was + 1e-4) return this.pose(eye, holds, cab, P, sit);
      }
      // (still short of a wheel set far out: his arms that much longer, a centimetre or two, rather than hands in the air)
      this.long[cab] = Math.min(k, 1.3);
      if (k > 1.005) return this.pose(eye, holds, cab, P, sit);
    }
    // the legs: knees bent and fallen a little apart; the right foot on a pedal, its heel on the floor, the left one flat
    // on the footrest further out
    for (const sd of [1, -1]) {
      const S = sd > 0 ? 'Left' : 'Right', right = sd < 0;
      if (!B[S + 'UpLeg']) continue;
      const hp = pos(B[S + 'UpLeg'], new THREE.Vector3());
      // (the pedals to the right of the middle of his seat, the brake left of the throttle)
      const press = Math.max(P.gas, P.brake), over = right ? -0.03 + 0.09 * Math.min(1, P.brake * 3) : 0.09;
      const ankle = new THREE.Vector3(hp.x + over, hp.y - feet[0] + (right ? 0.015 : 0), hp.z + feet[1] + (right ? press * 0.02 : -0.05));
      const l1 = hp.distanceTo(pos(B[S + 'Leg'], _c)), l2 = pos(B[S + 'Leg'], _p).distanceTo(pos(B[S + 'Foot'], _c));
      const knee = ik(hp, ankle, l1, l2, new THREE.Vector3(sd * (right ? 0.16 : 0.34), 1, 0.2), new THREE.Vector3());
      this._aim(B[S + 'UpLeg'], B[S + 'Leg'], knee);
      this._aim(B[S + 'Leg'], B[S + 'Foot'], ankle);
      if (B[S + 'ToeBase']) this._aim(B[S + 'Foot'], B[S + 'ToeBase'], pos(B[S + 'Foot'], new THREE.Vector3()).add(new THREE.Vector3(sd * (right ? 0.1 : 0.25), right ? 0.32 - 0.5 * press : 0.12, 1)));
    }
    if (cab) { B.Head.scale.setScalar(0.001); B.Head.updateWorldMatrix(false, true); }
    for (const o of this.hair) o.visible = !cab;
  }
}

/**
 * The driver for a truck: assets (render/DriverAssets.js), the steering wheel's group (in the body: its position and
 * rotation, the column's), the rim's radius (m), the driver's eye [x, y, z] (the design frame), his seat (render/Seats.js).
 * The same calls as render/Driver.js (drawn instead while the model loads): group, update(wheel, dt), setSeatView(on).
 */
export class Person {
  /** o: { lever: its gear lever's knob [x, y, z], if it has one; tube: the rim's thickness, half of it (m) }. */
  constructor(assets, wheel, rimR, eye, seat, o = {}) {
    const q = new THREE.Quaternion().setFromEuler(wheel.rotation);
    this.W = {
      hub: wheel.position.clone(), R: rimR, tube: o.tube || 0.0165,
      axis: new THREE.Vector3(0, 0, -1).applyQuaternion(q), up0: new THREE.Vector3(0, 1, 0).applyQuaternion(q), right0: new THREE.Vector3(-1, 0, 0).applyQuaternion(q),
    };
    this.eye = new THREE.Vector3(...eye); this.sit = seat;
    this.side = Math.sign(eye[0]) || 1;
    this.hands = new Hands();
    this.posture = new Posture(this.side, (Math.abs(Math.sin(eye[0] * 91.7 + eye[1] * 37.3 + seat.z * 17.1)) * 7.13) % 1);
    // the hand by the middle of the car goes to the lever, or down on his thigh
    this.near = this.side > 0 ? 1 : 0;
    this.big = assets.build.hand / HAND;
    const lever = new THREE.Vector3(...(o.lever || [eye[0] - this.side * 0.12, seat.y + 0.16, seat.z + 0.42]));
    this.knob = (f) => knobHold(lever, this.near ? -1 : 1, this.big, f);
    this.group = new THREE.Group();
    this.man = new Man(assets.man, assets.build, !seat.open);
    this.group.add(this.man.model);
    // (belted in, but for an open Willys: they had none)
    const belt = !seat.open && assets.belt(this.side);
    if (belt) {
      this.belt = new Belt(this.man.model, belt); this.group.add(this.belt.free);
      this.slot = seat.slot || [eye[0] + this.side * 0.25, Math.min(eye[1] - 0.1, (seat.roof ?? 9) - 0.22), seat.z - 0.24];
    }
    this.seat = false;
    this.key = '';
    this.update(0, 0);
  }

  /** What they are saying at the wheel (null: nothing): their lips go with it. */
  says(line) { this.line = line; }

  /** The cab view: the camera is in his head. */
  setSeatView(on) {
    if (on === this.seat) return;
    this.seat = on;
    this.key = '';
  }

  /**
   * The steering wheel turned to `wheel` (rad about its column), dt s on; feel: the truck as he feels it (Posture.update).
   * Posed again when anything moved enough to see.
   */
  update(wheel, dt, feel) {
    this.hands.update(wheel, dt);
    const P = this.posture.update(dt || 0, feel ? { ...feel, steer: wheel } : { steer: wheel }), away = this.hands.ask(P.rest ? this.near : null, dt || 0);
    if (!this.seat) this.man.face(P, dt || 0, this.line);
    const H = this.hands.hands, n = (x, k = 300) => Math.round(x * k);
    // (in the cab view his body and head aren't seen: his hands alone)
    const key = `${this.seat}|${n(H[0].at, 700)},${n(H[0].lift, 90)}|${n(H[1].at, 700)},${n(H[1].lift, 90)}|${n(away, 200)}` + (this.seat ? '' : `|${n(P.lean)},${n(P.nod)},${n(P.twist)},${n(P.bob, 900)}|${n(P.turn, 200)},${n(P.look, 200)},${n(P.tilt, 200)}|${n(P.brace, 30)},${n(P.breath, 6)},${n(P.gas, 20)},${n(P.brake, 20)}`);
    if (key === this.key) return;
    this.key = key;
    const holds = H.map((h, i) => (f) => { const g = rimHold(this.W, h.at, i ? -1 : 1, h.lift, this.big, f); return away > 0 && i === this.hands.off ? between(g, this.knob(f), away) : g; });
    // posed in the body's frame: out of it meanwhile, its world the body's
    const parent = this.group.parent;
    parent?.remove(this.group);
    this.group.updateMatrixWorld(true);
    this.man.pose(this.eye, holds, this.seat, P, this.sit);
    if (!this.seat) this.man.face(P, 0, this.line);
    if (this.belt) { this.group.updateMatrixWorld(true); this.belt.hang(this.slot); }
    parent?.add(this.group);
  }

  /** Out of the truck: what is this copy's alone let go of (the model's own is shared: DriverAssets). */
  dispose() {
    this.group.traverse((o) => o.skeleton?.dispose());
    this.belt?.free.geometry.dispose();
  }
}
