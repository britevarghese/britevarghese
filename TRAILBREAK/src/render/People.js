// The people about the place, drawn (game/Folk.js: who stands where, and what they do). The drivers' models
// (render/DriverAssets.js) on their feet: standing with their weight on one leg, their arms hanging, a hand on the hip or
// both in front of them, looking about; walking and running with each foot planted as long as it bears; waving. Only
// those near enough to be seen are there at all: their models loaded as you come up to them, in the time between frames,
// and let go of behind you.
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { Poser, ik, pos } from './Person.js';
import { loadDriverAssets } from './DriverAssets.js';
import { warmTextures } from './WorldView.js';
import { folkOf, footing, Bystander } from '../game/Folk.js';
import { DRIVER_IDS } from '../game/Drivers.js';
import { idle } from '../core/Idle.js';

const LOAD = 190, GONE = 320, SHOW = 130, SHADOW = 45;  // m: loaded from, let go of beyond, drawn within, casting a shadow within
const MOST = { low: 3, medium: 5, high: 8, ultra: 12 };  // the nearest so many at once, by the graphics level
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const V = () => new THREE.Vector3(), _a = V(), _b = V(), _c = V(), _t = V(), _h = V(), _q = new THREE.Quaternion();
const FINGERS = ['Index', 'Middle', 'Ring', 'Pinky'];

/** One person on their feet: posed at the origin facing +z, the group put where they are. */
export class Figure extends Poser {
  constructor(assets) {
    super();
    const build = (this.build = assets.build), B = (this.B = {});
    this.group = new THREE.Group();
    this.model = SkeletonUtils.clone(assets.man);
    this.meshes = []; this.lids = [];
    this.model.traverse((o) => {
      if (o.isBone) B[o.name.replace(/_\d+$/, '')] ||= o;
      if (o.isMesh) { o.frustumCulled = false; o.receiveShadow = true; this.meshes.push(o); if (o.morphTargetInfluences) this.lids.push(o); }
    });
    const add = (parent, name, at) => { const b = new THREE.Bone(); b.name = name; b.position.copy(at); parent.add(b); return b; };
    B.HeadTop_End ||= add(B.Head, 'HeadTop_End', build.square ? V().set(0, 0.2, 0.004) : B.Head.position.clone().multiplyScalar(1.8));
    for (const S of ['Left', 'Right']) for (const f of FINGERS) { const j3 = B[S + 'Hand' + f + '3']; if (j3) B[S + 'Hand' + f + '4'] ||= add(j3, S + 'Hand' + f + '4', j3.position.clone().multiplyScalar(0.8)); }
    this.bones = [];
    this.model.traverse((o) => { if (o.isBone) { o.userData.rest = o.quaternion.clone(); this.bones.push(o); } });
    this.model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(this.model);
    this.model.scale.multiplyScalar(build.tall / (box.max.y - box.min.y));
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
    this.eyes = [B.LeftEye, B.RightEye].map((b) => { const q = b.parent.getWorldQuaternion(new THREE.Quaternion()).invert(); return { b, rest: b.quaternion.clone(), up: Y.clone().applyQuaternion(q) }; });
    this.curled = {};
  }

  /** o: Bystander.out; gait (rad), speed (m/s), stance (0..1), t (s: the wave's), to: how far their eyes go on past the head (rad). */
  pose(o, gait, speed, stance, t, to = 0) {
    const B = this.B, m = this.model, walk = smooth(0.05, 0.9, speed), run = smooth(2, 3.6, speed), still = 1 - walk;
    for (const b of this.bones) b.quaternion.copy(b.userData.rest);
    // the hips over the foot that bears: from one to the other standing, up and down with each step walking
    const sway = o.sway * still, stride = (Math.PI / (3.1 * run + 4.3 * (1 - run))) * (0.35 + 0.65 * smooth(0, 1.2, speed));
    m.position.copy(this.home);
    m.position.x += 0.035 * sway;
    m.position.y -= 0.012 + 0.006 * Math.abs(sway) + walk * (0.022 + 0.035 * run + (0.016 + 0.02 * run) * Math.cos(2 * gait));
    m.updateMatrixWorld(true);
    this._turn(B.Hips, Z, -0.05 * sway + 0.03 * walk * Math.sin(gait)); this._turn(B.Hips, Y, 0.1 * walk * Math.cos(gait));
    this._turn(B.Spine, Z, 0.05 * sway); this._turn(B.Spine1, Z, 0.03 * sway);
    this._turn(B.Spine, X, 0.05 * walk + 0.16 * run - 0.01); this._turn(B.Spine1, X, -0.008 * o.breath); this._turn(B.Spine2, Y, -0.16 * walk * Math.cos(gait) + o.turn * 0.14 * still);
    this._aim(B.Neck, B.HeadTop_End, pos(B.Neck, _t).add(_h.set(0, 1, 0.2 + 0.1 * walk)));
    this._aim(B.Head, B.HeadTop_End, pos(B.Head, _t).add(_h.set(0, 1, 0.04)));
    for (const [b, k] of [[B.Neck, 0.4], [B.Head, 0.6]]) { this._turn(b, X, o.look * k); this._turn(b, Y, (o.turn - o.turn * 0.14 * still) * k); }
    // the legs: a foot planted goes back under them as fast as they go forward, then lifts and swings on ahead
    for (const [S, sd, ph] of [['Left', 1, gait], ['Right', -1, gait + Math.PI]]) {
      const p = ((ph % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI), bears = p < Math.PI, k = bears ? p / Math.PI : (p - Math.PI) / Math.PI;
      const fz = stride * (bears ? 0.5 - k : -0.5 + 0.5 * (1 - Math.cos(Math.PI * k))) * walk, lift = bears ? 0 : Math.sin(Math.PI * k) * (0.07 + 0.16 * run) * walk;
      const heel = bears ? 0 : (1 - k) * (0.05 + 0.12 * run) * walk;      // (rolled off its toe)
      const hp = pos(B[S + 'UpLeg'], V()), foot = V().set(sd * (this.wide * (1 - 0.35 * walk) + 0.035 * still), this.build.ankle + lift + heel, fz - 0.03 * still * (sd > 0 ? 1 : -0.4) - 0.02);
      const knee = ik(hp, foot, this.leg[0], this.leg[1], _h.set(sd * 0.12 * still, 0, 1), V());
      this._aim(B[S + 'UpLeg'], B[S + 'Leg'], knee);
      this._aim(B[S + 'Leg'], B[S + 'Foot'], foot);
      this._aim(B[S + 'Foot'], B[S + 'ToeBase'], _t.copy(foot).add(_h.set(sd * (0.05 + 0.2 * still) * 0.14, this.toe - this.build.ankle - heel * 1.4 + (bears && k < 0.2 ? (0.2 - k) * 0.25 * walk : 0), 0.14)));
      // the arms: hanging, swung against the legs, or as they like to stand; a wave
      const a = pos(B[S + 'Arm'], V()), L = this.arm[0] + this.arm[1], swing = -Math.cos(ph) * (0.42 + 0.35 * run) * walk;
      const wrist = V().set(a.x + sd * 0.07, a.y - L * (0.965 - 0.03 * walk) * Math.cos(swing) + 0.2 * run * L, a.z + 0.05 + L * Math.sin(swing) * 0.8 + 0.12 * run), out = V().set(sd * 0.35, -0.2, -1);
      if (still > 0) {
        const own = stance < 0.45 ? null : stance < 0.72 ? (sd > 0 ? [sd * 0.185, this.hip.y + 0.07, 0.0, sd, 0.1, -0.35] : null) : [sd * 0.055, this.hip.y - 0.0, 0.2, sd, -0.25, -0.35];
        if (own) { wrist.lerp(_t.set(own[0], own[1], own[2]), still); out.lerp(_t.set(own[3], own[4], own[5]), still); }
      }
      if (sd < 0 && o.wave > 0) { const w = smooth(0, 1, o.wave); wrist.lerp(_t.set(a.x - 0.2 + 0.09 * Math.sin(t * 9.5), a.y + 0.33, a.z + 0.2), w); out.lerp(_t.set(-1, -0.7, 0.1), w); }
      const elbow = ik(a, wrist, this.arm[0], this.arm[1], out, V());
      this._aim(B[S + 'Arm'], B[S + 'ForeArm'], elbow);
      this._aim(B[S + 'ForeArm'], B[S + 'Hand'], wrist);
      if (sd < 0 && o.wave > 0.02) {
        // (the open palm to them, the fingers up)
        const w = smooth(0, 1, o.wave), up = _t.copy(wrist).add(_h.set(0.03 * Math.sin(t * 9.5 + 0.6), 1, 0.05)), q0 = B[S + 'ForeArm'].quaternion.clone(), h0 = B[S + 'Hand'].quaternion.clone();
        this._twist(B[S + 'ForeArm'], B[S + 'Hand'], B[S + 'HandThumb1'], V().set(1, 0, 0), 0.8); this._aim(B[S + 'Hand'], B[S + 'HandMiddle1'], up); this._twist(B[S + 'Hand'], B[S + 'HandMiddle1'], B[S + 'HandThumb1'], V().set(1, 0, 0.1));
        const q1 = B[S + 'ForeArm'].quaternion.clone(), h1 = B[S + 'Hand'].quaternion.clone(); B[S + 'ForeArm'].quaternion.slerpQuaternions(q0, q1, w); B[S + 'Hand'].quaternion.slerpQuaternions(h0, h1, w);
        B[S + 'ForeArm'].updateWorldMatrix(false, true);
      } else if (stance >= 0.72 && still > 0.3) this._aim(B[S + 'Hand'], B[S + 'HandMiddle1'], _t.copy(wrist).add(_h.set(-sd * 0.6, -1, 0.15)));
      this.rest(S, sd, 0.32 * (1 - (sd < 0 ? o.wave : 0)));
    }
    for (const e of this.eyes) e.b.quaternion.setFromAxisAngle(e.up, clamp(to, -0.45, 0.45)).multiply(e.rest);
    const shut = this.build.lids, lid = 0.2 + 0.8 * o.lid;
    for (const q of this.lids) q.morphTargetInfluences[0] = Math.max(0, (lid - shut) / (1 - shut));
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

  dispose() { this.group.traverse((o) => o.skeleton?.dispose()); }
}

/** The people of the open world, as you drive it. */
export class People {
  /** renderer: render/Renderer.js; keep(region): [x, z, r] places to leave clear, in its frame. */
  constructor(world, renderer, keep = () => []) {
    this.world = world; this.renderer = renderer; this.keep = keep;
    this.all = []; this.known = new Set(); this.using = new Map();
    this.busy = false; this.next = 0; this.own = null;       // (own: our driver)
    this.group = new THREE.Group(); this.group.name = 'people'; renderer.scene.add(this.group);
    this.free = (x, z) => footing(world, x, z);
  }

  /** The people of the maps that have come in since. */
  join() {
    for (const r of this.world.regions) {
      if (this.known.has(r.id)) continue;
      this.known.add(r.id);
      for (const p of folkOf(r.world, r.map.landmarks || [], this.keep(r))) this.all.push({ who: new Bystander({ ...p, x: p.x + r.cx, z: p.z + r.cz }), fig: null, skip: 0 });
    }
  }

  /** dt s on: eye (the camera's place), trucks as Bystander.update has them. */
  update(dt, eye, trucks) {
    if ((this.next -= dt) <= 0) { this.next = 0.5; if (this.known.size !== this.world.regions.length) this.join(); this.fetch(eye); }
    for (const p of this.all) {
      if (!p.fig) continue;
      const w = p.who, d = Math.hypot(w.x - eye.x, w.z - eye.z), near = trucks.filter((T) => Math.abs(T.x - w.x) < 60 && Math.abs(T.z - w.z) < 60);
      const o = w.update(Math.min(dt, 0.1), near, this.free), g = p.fig.group;
      g.visible = d < SHOW && p.ready;
      if (!g.visible) continue;
      g.position.set(w.x, this.floor(w), w.z); g.rotation.y = w.yaw;
      // (posed every frame close by; further off, and standing still, less often)
      const every = w.speed > 0.05 || o.wave > 0.02 || d < 14 ? 1 : d < 40 ? 2 : 4;
      if (p.skip++ % every) continue;
      const parent = g.parent, y = g.rotation.y, at = g.position.clone();
      parent?.remove(g); g.position.set(0, 0, 0); g.rotation.y = 0; g.updateMatrixWorld(true);
      p.fig.pose(o, w.gait, w.speed, w.stance, w.t, (w.gaze.turn - o.turn) * 0.25);
      g.position.copy(at); g.rotation.y = y; parent?.add(g);
      p.fig.shadow(d < SHADOW);
    }
  }

  /** What they stand on: the ground, or the porch they are on. */
  floor(w) {
    const h = this.world.height(w.x, w.z);
    if (!w.deck && this.world.surfaceAt(w.x, w.z).name === 'mud') return h - 0.035;   // (their boots in it)
    return w.deck ? Math.max(h, this.world.terrain(w.home.x, w.home.z) + w.deck * smooth(1.2, 0.3, Math.hypot(w.x - w.home.x, w.z - w.home.z))) : h;
  }

  /** The nearest of those coming up made ready, one at a time; those left far behind let go of. */
  fetch(eye) {
    let best = null, bd = LOAD, last = null, ld = 0, n = 0;
    for (const p of this.all) {
      const d = Math.hypot(p.who.x - eye.x, p.who.z - eye.z);
      if (p.fig && d > GONE) this.leave(p);
      else if (!p.fig && d < bd) { bd = d; best = p; }
      if (p.fig) { n++; if (d > ld) { ld = d; last = p; } }
    }
    // (as many as there may be: one nearer takes the place of the furthest, once that is well off)
    const most = MOST[this.renderer.quality] ?? 8;
    if (n > most || (n === most && best && ld > 70 && ld > bd + 25)) { this.leave(last); n--; }
    if (best && !this.busy && n < most) { this.busy = true; this.bring(best).catch((e) => console.warn('people', e)).finally(() => { this.busy = false; }); }
  }

  async bring(p) {
    // (someone else where our own driver would stand)
    p.as = p.who.id === this.own ? DRIVER_IDS[(DRIVER_IDS.indexOf(p.who.id) + 7) % DRIVER_IDS.length] : p.who.id;
    const A = await loadDriverAssets(p.as);
    if (!A) { this.all.splice(this.all.indexOf(p), 1); return; }
    await idle(8);
    const f = new Figure(A);
    f.pose(p.who.out, 0, 0, p.who.stance, 0);
    f.group.visible = false;
    await idle(8);
    this.group.add(f.group);
    p.fig = f; p.ready = false;
    this.using.set(p.as, (this.using.get(p.as) || 0) + 1);
    f.shadow(true);
    await this.renderer.warm(f.group).catch(() => {});
    await warmTextures(this.renderer.renderer, f.group, () => idle(6));
    p.ready = true;
  }

  leave(p) {
    this.group.remove(p.fig.group);
    const n = this.using.get(p.as) - 1, f = p.fig;
    this.using.set(p.as, n); p.fig = null; p.ready = false;
    // (their pictures off the graphics card with the last of them; put back on it when one is met again, or if one drives)
    if (!n) for (const o of f.meshes) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) o.material[k]?.dispose();
    f.dispose();
  }
}
