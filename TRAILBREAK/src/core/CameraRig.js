// Camera: chase (near / far), the truck seen from in front of it and from its side (each following it round, as the
// chase does from behind), bonnet and driver's seat views, and cameras fixed to the body as a film crew would rig
// them: in the driver's door mirror looking back along the side, low beside a front wheel looking along the tyre and
// its suspension at work, and on the front bumper. Drag the mouse (or the right stick) to look around; the chase view
// drifts back behind the truck when you stop. The camera keeps above the ground. Look back held (Input.js: Z), whichever the
// view, it shows what is behind: round in front of the truck looking back past it, or, from the seat, from its tail.
import * as THREE from 'three';

const MODES = ['chase', 'far', 'front', 'side', 'hood', 'cab', 'mirror', 'wheel', 'bumper'];
const LABELS = { chase: 'chase', far: 'far', front: 'front', side: 'side', hood: 'bonnet', cab: "driver's seat", mirror: 'side mirror', wheel: 'wheel', bumper: 'bumper' };
// the views that follow the truck from outside it: how far off (m), how high over its centre they look at (m), and
// which way round from its tail (rad: 0 behind, pi in front, pi / 2 off its left side)
const ORBIT = { chase: [7.4, 1.0, 0], far: [13, 2.0, 0], front: [7.2, 0.9, Math.PI], side: [6.6, 0.85, Math.PI / 2] };
// (looking a little down on it: lower than it was, the truck more in the picture than the ground ahead)
const PITCH = 0.11;
// a camera on the truck: how far clear of the ground it stays (m: low down its picture starts
// NEAR_LOW in front of it, or it looked in under the ground beside it), and where
// about it the ground is felt (m ahead, m to its left)
// a driver's head on their neck: how soon it goes with the cab's nod and lean (1/s): the slow ones wholly, the quick shakes
// of the ground hardly, the eyes held on the road ahead as a real driver's are
const HEAD = 9;
const CLEAR = 0.13, NEAR = 0.2, NEAR_LOW = 0.04, ROUND = [[0, 0], [0.3, 0], [0.6, 0], [0.25, 0.25], [0.25, -0.25], [-0.2, 0]];

export class CameraRig {
  constructor(camera, world) {
    this.camera = camera;
    this.world = world;
    this.mode = 'chase';
    this.yaw = 0;          // orbit offset around the truck
    this.pitch = PITCH;
    this.heading = null;   // smoothed truck heading for the chase view
    this.pos = new THREE.Vector3();
    this.look = new THREE.Vector3();
    this._v = new THREE.Vector3(); this._f = new THREE.Vector3(); this._q = new THREE.Quaternion(); this._q2 = new THREE.Quaternion();
    this.shake = 0;
    this.jitter = 0;
    this.back = false;     // looking back
    this.nod = this.lean = null;
  }

  /** Out to look at a view (V: { p: [x, y, z], yaw, sweep, down }), or back to the truck (null). */
  lookFrom(V) { const c = this.camera; if (V) this.vista = { ...V, t: 0, turn: 0, tilt: 0, from: c.position.clone(), as: c.quaternion.clone(), fov: c.fov }; else if (this.vista) { this.vista = null; this.pos.set(1e9, 0, 0); this.nod = null; c.userData.cut = true; } }
  /** The view: out to where it is seen from in a couple of seconds, and slowly from side to side of it; the mouse or the stick turns it. */
  gaze(dt, controls) {
    const V = this.vista, c = this.camera; V.t += dt; if (controls) { V.turn -= controls.lookX; V.tilt = Math.max(-0.5, Math.min(0.4, V.tilt + controls.lookY * 0.6)); }
    const k = THREE.MathUtils.smootherstep(V.t, 0, 2.6), a = V.yaw + V.turn - V.sweep * Math.cos(Math.max(0, V.t - 1.5) * 0.11);
    this._q.setFromAxisAngle(this._v.set(0, 1, 0), a + Math.PI).multiply(this._q2.setFromAxisAngle(this._v.set(1, 0, 0), -V.down - V.tilt));
    c.position.copy(V.from).lerp(this._v.set(...V.p), k); c.position.y += Math.sin(Math.PI * k) * 3; c.quaternion.copy(V.as).slerp(this._q, k); c.fov = V.fov + (52 - V.fov) * k; c.near = NEAR; c.updateProjectionMatrix();
  }

  /** Look back (on), or ahead again: a cut, as a glance in a mirror is. */
  lookBack(on) {
    if (on === this.back) return;
    this.back = on; this.lift = 0; this.nod = null;
    this.camera.userData.cut = true;
    this.pos.set(1e9, 0, 0);               // (the outside views go straight there, and straight back)
  }

  /** A trunk on the line from the truck out to the camera (or at the camera): the camera comes in, in front of it, as
   *  a camera crew would stand, rather than looking from inside a tree. */
  clearTrees(target, want) {
    const dx = want.x - target.x, dz = want.z - target.z, L = Math.hypot(dx, dz);
    if (L < 3.5 || !this.world.treesNear) return;
    const trees = this.world.treesNear((target.x + want.x) / 2, (target.z + want.z) / 2, L / 2 + 1.5, this.tmpTrees || (this.tmpTrees = []));
    let s = 1;
    for (const t of trees) {
      const px = t.x - target.x, pz = t.z - target.z;
      const along = (px * dx + pz * dz) / L, off = Math.abs(px * dz - pz * dx) / L, clear = t.r + 0.55;
      if (along < 2.5 || along > L + clear || off > clear) continue;          // (the trees the truck itself is against)
      if (target.y + (want.y - target.y) * Math.min(1, along / L) > t.y + 7) continue;   // (over the low trees)
      s = Math.min(s, (along - Math.sqrt(clear * clear - off * off) - 0.3) / L);
    }
    if (s < 1) {
      s = Math.max(3.2 / L, s);
      want.set(target.x + dx * s, target.y + (want.y - target.y) * s, target.z + dz * s);
    }
  }

  /** Whether the view follows the truck from outside it (not a seat or a camera on the body). */
  get orbit() { return this.mode in ORBIT; }

  next() {
    this.mode = MODES[(MODES.indexOf(this.mode) + 1) % MODES.length];
    this.yaw = 0;
    this.camera.userData.cut = true;       // (a cut to another view: the motion blur takes it for no motion)
    return LABELS[this.mode];
  }

  /**
   * How high a camera on the truck at (x, z) has to be to stand clear of the ground and the water: over what is under it
   * and round it, and just ahead the way it looks (turn from the truck's nose, fwd): CLEAR over the highest.
   */
  clear(x, z, fwd, turn) {
    const w = this.world, c = Math.cos(turn), s = Math.sin(turn), l = Math.hypot(fwd.x, fwd.z) || 1, fx = (fwd.x * c + fwd.z * s) / l, fz = (fwd.z * c - fwd.x * s) / l;
    let top = -Infinity;
    for (const [a, b] of ROUND) top = Math.max(top, w.height(x + fx * a + fz * b, z + fz * a - fx * b));
    return Math.max(top, w.water?.(x, z) ?? -Infinity) + CLEAR;
  }

  /** Where a body-mounted camera sits, in the truck's frame (m: x left, height above the ground at rest, z forward),
   *  which way it looks (rad about the vertical, 0 ahead) and its field of view. */
  mount(spec) {
    const e = spec.eye || [0.36, 1.6, 0], side = Math.sign(e[0]) || 1, a = spec.axles[0], r = spec.tyre.radius;
    const half = Math.max(a.track / 2 + spec.tyre.width / 2, spec.hull?.[0] ? spec.hull[0].h[0] : 0);
    const raise = spec.raise || 0;
    // (looking back from the seat or the body: from its tail, over the spare wheel if it has one there, nothing of the car in it)
    if (this.back) { const b = spec.hull?.[0], z = b ? b.c[2] - b.h[2] : -2.2, y = b ? b.c[1] + b.h[1] : e[1] - 0.3; return [0, Math.max(0.95, Math.min(y + 0.12, e[1])) + raise, z - 0.4, Math.PI, 68]; }
    switch (this.mode) {
      case 'hood': { const h = spec.hoodEye || e; return [h[0], h[1] + raise, h[2], 0, 64]; }
      // (the mirror ahead of the driver, out past the door, looking back past the flank and the rear wheel)
      case 'mirror': return [side * (half + 0.12), e[1] + raise - 0.12, e[2] + 0.55, Math.PI - side * 0.1, 52];
      // (out past the driver's front wheel at hub height, behind it, looking forward along the tyre)
      case 'wheel': return [side * (half + 0.3), r + 0.08, a.z - 1.05, side * 0.2, 75];
      case 'bumper': return [0, Math.min(0.75, r + 0.25), (spec.noseZ ?? a.z + 0.9) + 0.12, 0, 72];
      default: return [e[0], e[1] + raise, e[2], 0, 70];
    }
  }

  /**
   * The driver's head (into the camera's quaternion, before it turns to look): the cab's heading, and of its nod and lean
   * what a head on a neck goes with. Bolted to the cab the whole view shook with every stone under the wheels.
   */
  head(dt, q, fwd, yaw) {
    const nod = Math.asin(Math.max(-1, Math.min(1, fwd.y))), l = this._v.set(1, 0, 0).applyQuaternion(q), up = this._f.set(0, 1, 0).applyQuaternion(q).y;
    const lean = Math.atan2(l.y, up), cam = this.camera.quaternion;
    // (upside down, or standing on its nose, the head goes with the cab)
    if (up < 0.35 || Math.abs(nod) > 1.2) { this.nod = null; return cam.copy(q); }
    if (this.nod === null) { this.nod = [nod, nod]; this.lean = [lean, lean]; }
    const k = 1 - Math.exp(-dt * HEAD * 2);
    for (const [s, to] of [[this.nod, nod], [this.lean, lean]]) { s[0] += (to - s[0]) * k; s[1] += (s[0] - s[1]) * k; }
    cam.setFromAxisAngle(this._v.set(0, 1, 0), yaw);
    cam.multiply(this._q2.setFromAxisAngle(this._v.set(1, 0, 0), -this.nod[1]));
    return cam.multiply(this._q2.setFromAxisAngle(this._v.set(0, 0, 1), this.lean[1]));
  }

  update(dt, truck, controls) {
    if (this.vista) { if (this.vista.fly) this.vista.fly(this.camera, dt); else this.gaze(dt, controls); return; }
    const cam = this.camera;
    this.lookBack(!!controls?.back);
    const p = truck.root.position, q = truck.root.quaternion;
    const fwd = this._f.set(0, 0, 1).applyQuaternion(q);
    const yawTruck = Math.atan2(fwd.x, fwd.z);
    if (this.heading === null) this.heading = yawTruck;
    // the chase view turns with the truck's heading, lagging a little (and not at all when it's upside down); less at
    // speed, where trailing round a fast bend would show the truck's side as if it were sliding
    let dh = yawTruck - this.heading;
    while (dh > Math.PI) dh -= Math.PI * 2;
    while (dh < -Math.PI) dh += Math.PI * 2;
    const moved = this.lastP ? Math.hypot(p.x - this.lastP.x, p.z - this.lastP.z) / Math.max(dt, 1e-3) : 0;
    (this.lastP ||= new THREE.Vector3()).copy(p);
    this.speedLP = (this.speedLP || 0) + (Math.min(moved, 80) - (this.speedLP || 0)) * Math.min(1, dt * 2);
    const follow = 3.2 + 3.3 * THREE.MathUtils.smoothstep(this.speedLP, 8, 28);
    this.heading += dh * (1 - Math.exp(-dt * follow));
    // look around
    if (controls) {
      this.yaw -= controls.lookX * 1.0;
      this.pitch = Math.max(-0.35, Math.min(1.25, this.pitch + controls.lookY * 0.8));
      if (!controls.looking) {
        this.yaw *= Math.exp(-dt * 1.4);
        this.pitch += (PITCH - this.pitch) * (1 - Math.exp(-dt * 0.8));
      }
    }
    if (this.orbit) {
      const [dist, h, round] = ORBIT[this.mode];
      const a = this.heading + Math.PI + (this.back ? Math.PI : round) + (this.back ? 0 : this.yaw);
      const pitch = this.pitch + (this.mode === 'far' ? 0.08 : 0);
      const target = this.look.set(p.x, p.y + h, p.z);
      const want = this._v.set(p.x + Math.sin(a) * Math.cos(pitch) * dist, p.y + h + Math.sin(pitch) * dist, p.z + Math.cos(a) * Math.cos(pitch) * dist);
      // out of the trees (a trunk between the truck and the camera brings it in, in front of the trunk), and above the
      // ground (looking over a ridge rather than through it)
      this.clearTrees(target, want);
      const g = this.world.height(want.x, want.z);
      if (want.y < g + 0.9) want.y = g + 0.9;
      const k = 1 - Math.exp(-dt * 10);
      if (this.pos.distanceToSquared(want) > 400) this.pos.copy(want); else this.pos.lerp(want, k);
      cam.position.copy(this.pos);
      cam.lookAt(target);
      cam.fov = 62;
    } else {
      // seats and mounts in the truck's frame (heights above the ground at rest: the frame's origin is the centre of
      // gravity), moving with the body: over bumps the wheels and the ground move in the picture, not the truck
      const spec = truck.spec;
      const [x, h, z, look, fov] = this.mount(spec);
      const eye = this._v.set(x, h - spec.cgHeight, z - (spec.cgZ || 0));
      eye.applyQuaternion(q).add(p);
      // (kept out of the ground: beside a wheel down in a rut the bank stands higher than the camera, and it looked out
      // from under the map; and out of the water. Up at once, down gently)
      const seat = this.mode === 'cab' && !this.back, turn = look + (this.back ? 0 : this.yaw);
      if (!seat) {
        const need = this.clear(eye.x, eye.z, fwd, turn) - eye.y;
        this.lift = need > (this.lift || 0) ? need : Math.max(0, need, (this.lift || 0) * Math.exp(-dt * 3));
        eye.y += Math.max(0, this.lift);
      } else this.lift = 0;
      cam.position.copy(eye);
      this._q.setFromAxisAngle(this._v.set(0, 1, 0), Math.PI + turn);
      if (seat) this.head(dt, q, fwd, yawTruck).multiply(this._q); else cam.quaternion.copy(q).multiply(this._q);
      // a little pitch from looking
      this._q.setFromAxisAngle(this._v.set(1, 0, 0), -(this.pitch - PITCH) * 0.8);
      cam.quaternion.multiply(this._q);
      // (raised off a bank beside the wheel it looks on, it still looks at it)
      if (this.mode === 'wheel' && !this.back && this.lift > 0) { this._q.setFromAxisAngle(this._v.set(1, 0, 0), -Math.atan2(this.lift, 1.1)); cam.quaternion.multiply(this._q); }
      cam.fov = fov;
      this.pos.copy(cam.position);
    }
    cam.near = this.mode === 'wheel' || this.mode === 'bumper' ? NEAR_LOW : NEAR;
    // (none of it from the seat: a camera moved about in the cab shook the dash, the wheel and the pillars before one's eyes,
    // by a centimetre on a rough track; there the car's own movement is what is felt. A little from the bonnet and the like)
    if (this.mode === 'cab') this.shake = 0;
    if (this.jitter > 0 && this.mode !== 'cab') {
      // the ground's tremble: a few fast incommensurate wobbles
      const t = performance.now() / 1000, j = this.jitter;
      cam.position.x += (Math.sin(t * 71.0) * 0.5 + Math.sin(t * 113.0) * 0.3 + Math.sin(t * 37.0) * 0.2) * j;
      cam.position.y += (Math.sin(t * 83.0) * 0.5 + Math.sin(t * 131.0) * 0.3 + Math.sin(t * 29.0) * 0.2) * j;
      cam.position.z += Math.sin(t * 97.0) * 0.4 * j;
    }
    if (this.shake > 0) {
      cam.position.x += (Math.random() - 0.5) * this.shake;
      cam.position.y += (Math.random() - 0.5) * this.shake;
      this.shake *= Math.exp(-dt * 10);
      if (this.shake < 1e-3) this.shake = 0;
    }
    cam.updateProjectionMatrix();
  }
}
