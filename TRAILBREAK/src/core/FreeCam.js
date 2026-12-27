// A camera flown by hand about the truck while the game stands still (ui/PhotoMode.js): forward the way it looks, sideways, up and
// down, turned and tilted, kept out of the ground and the water and near the truck. And the lens it looks through: a real lens is as
// wide as its opening, and what lies off the distance it is set to is seen from all over it at once, a soft disc; so the picture is the
// mean of many, each from another point of the lens, all turned to agree at that distance (render/Darkroom.js adds them up).
import * as THREE from 'three';

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
/** How far from the truck it may be flown (m), how high over the ground, and how near to it. */
export const REACH = 70, CEILING = 45, FLOOR = 0.22;

export class FreeCam {
  constructor(world) {
    this.world = world; this.pos = new THREE.Vector3(); this.at = new THREE.Vector3(); this.vel = new THREE.Vector3();
    this.yaw = 0; this.pitch = 0; this.roll = 0; this.fov = 50;
    this._q = new THREE.Quaternion(); this._e = new THREE.Euler(0, 0, 0, 'YXZ'); this._v = new THREE.Vector3(); this._r = new THREE.Vector3(); this._u = new THREE.Vector3();
  }

  /** From where the camera is now; about the truck at `at`. inside: the view was from the seat or the body, so from outside behind it instead, along fwd. */
  start(camera, at, inside = null) {
    this.at.copy(at); this.vel.set(0, 0, 0); this.roll = 0; this.fov = clamp(camera.fov, 15, 75);
    if (inside) {
      const a = Math.atan2(inside.x, inside.z) + Math.PI - 0.7;
      this.pos.set(at.x + Math.sin(a) * 6.4, at.y + 1.3, at.z + Math.cos(a) * 6.4); this.keep(); this.lookAt(at);
      return;
    }
    this.pos.copy(camera.position); this._e.setFromQuaternion(camera.quaternion, 'YXZ'); this.yaw = this._e.y; this.pitch = clamp(this._e.x, -1.5, 1.5); this.keep();
  }

  lookAt(p) { const dx = p.x - this.pos.x, dy = p.y + 0.35 - this.pos.y, dz = p.z - this.pos.z; this.yaw = Math.atan2(-dx, -dz); this.pitch = clamp(Math.atan2(dy, Math.hypot(dx, dz)), -1.5, 1.5); }

  /** Out of the ground and the water, and within reach of the truck. */
  keep() {
    const p = this.pos, dx = p.x - this.at.x, dz = p.z - this.at.z, d = Math.hypot(dx, dz);
    if (d > REACH) { p.x = this.at.x + dx / d * REACH; p.z = this.at.z + dz / d * REACH; }
    const g = this.world.height(p.x, p.z), floor = Math.max(g, this.world.water?.(p.x, p.z) ?? -Infinity) + FLOOR;
    p.y = clamp(p.y, floor, Math.max(floor, g + CEILING, this.at.y + CEILING));
  }

  /** dt s on. move: { x: right, y: up, z: ahead } each -1..1, look: { x, y } (rad), fast. True if it moved or turned. */
  update(dt, move, look, fast = false) {
    const e = this._e.set(this.pitch, this.yaw, 0, 'YXZ'); this._q.setFromEuler(e);
    const want = this._v.set(move.x, 0, -move.z).applyQuaternion(this._q); want.y += move.y; const l = want.length(); if (l > 1) want.multiplyScalar(1 / l);
    // (slow close to the truck, where a hand's breadth shows, quicker farther off)
    want.multiplyScalar((1.2 + 0.35 * Math.min(16, this.pos.distanceTo(this.at))) * (fast ? 3 : 1));
    this.vel.lerp(want, 1 - Math.exp(-dt * 9)); if (this.vel.lengthSq() < 1e-4) this.vel.set(0, 0, 0);
    const k = Math.min(1, this.fov / 55), turned = Math.abs(look.x) + Math.abs(look.y) > 1e-5;
    this.yaw -= look.x * k; this.pitch = clamp(this.pitch - look.y * k, -1.5, 1.5);
    if (this.vel.lengthSq() > 0) { this.pos.addScaledVector(this.vel, dt); this.keep(); }
    return turned || this.vel.lengthSq() > 0;
  }

  /** The camera put there, at the point (dx, dy) m off the middle of its lens, turned to agree at `focus` m; (jx, jy): a share of a pixel aside. */
  place(camera, W, H, dx = 0, dy = 0, focus = 10, jx = 0, jy = 0) {
    this._e.set(this.pitch, this.yaw, this.roll, 'YXZ'); camera.quaternion.setFromEuler(this._e); camera.position.copy(this.pos);
    if (dx || dy) { this._r.set(1, 0, 0).applyQuaternion(camera.quaternion); this._u.set(0, 1, 0).applyQuaternion(camera.quaternion); camera.position.addScaledVector(this._r, dx).addScaledVector(this._u, dy); }
    camera.fov = this.fov; camera.aspect = W / H; camera.near = 0.06; const [ox, oy] = shear(this.fov, H, dx, dy, focus);
    if (ox || oy || jx || jy) camera.setViewOffset(W, H, ox + jx, oy + jy, W, H); else camera.clearViewOffset();
    camera.updateMatrixWorld();
  }

  /** How far off a point is, the way it looks (m): what the lens is set to for it to be sharp. */
  depth(p) { this._q.setFromEuler(this._e.set(this.pitch, this.yaw, this.roll, 'YXZ')); return this._v.copy(p).sub(this.pos).dot(this._r.set(0, 0, -1).applyQuaternion(this._q)); }

  /** The ground (or the water) a ray from the camera meets, or null: dir: which way (a unit vector). */
  ground(dir, far = 600) {
    const p = this._v; let step = 0.25;
    for (let t = 0.1; t < far; t += step, step = 0.25 + t * 0.02) {
      p.copy(this.pos).addScaledVector(dir, t); const h = Math.max(this.world.height(p.x, p.z), this.world.water?.(p.x, p.z) ?? -Infinity);
      if (p.y < h) return p.clone();
    }
    return null;
  }
}

/** How many pixels the picture is slid so that what is `focus` m off stays where it was, seen from (dx, dy) m aside. */
export function shear(fov, H, dx, dy, focus) { const f = H / 2 / Math.tan(fov * Math.PI / 360) / Math.max(0.2, focus); return [-dx * f, dy * f]; }

/** The k-th of n points spread evenly over a round opening of radius r (m). */
export function lensPoint(k, n, r) { const s = r * Math.sqrt((k + 0.5) / n), a = k * 2.399963; return [Math.cos(a) * s, Math.sin(a) * s]; }

/** How wide the lens is opened (radius, m) for a blur of 0..1 set for `focus` m: the far distance as soft whether the truck is near or far off. */
export function opening(blur, focus) { return blur <= 0 ? 0 : Math.min(0.4, Math.pow(blur, 1.5) * 0.026 * Math.max(0.5, focus)); }

/** How many pictures it takes: a wide blur is of many, or they are told apart in it; without any, enough to smooth the edges. */
export function shots(blur) { return blur <= 0 ? 8 : Math.round(24 + 72 * Math.min(1, blur)); }
