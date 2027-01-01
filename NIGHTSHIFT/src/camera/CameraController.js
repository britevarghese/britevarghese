// CameraController: cinematic spring-damped chase camera (3 distances) plus bumper, hood and
// cockpit views. Speed-based FOV, road vibration, collision/landing shake, drift follow,
// braking dive / acceleration lift, mouse & right-stick look-around, look-back.
import * as THREE from 'three';
import { clamp, lerp, damp } from '../core/util.js';

export const CAMERA_MODES = [
  { name: 'Close Chase', dist: 4.9, height: 1.55, look: 0.95, fov: 64 },
  { name: 'Chase', dist: 6.6, height: 2.0, look: 1.0, fov: 62 },
  { name: 'Far Chase', dist: 9.5, height: 2.9, look: 1.1, fov: 58 },
  { name: 'Bumper', marker: 'eye_bumper', fov: 70 },
  { name: 'Hood', marker: 'eye_hood', fov: 68 },
  { name: 'First Person', marker: 'eye_cockpit', fov: 72 },
];

// How far a camera at P has to rise to stand over the ground there (room: clear of it by so much), and to see what it looks at (x, y, z) over whatever ground rises between the two.
// (It was kept 0.6 m over the car it followed, no more: beside a road lower than the field next to it, it stood in the field, and a slice of the ground was a dark bar right across the car.)
export function overGround(world, P, x, y, z, room = 0.42) {
  const L = world?.layout; if (!L?.groundHeight) return 0; const top = Math.max(P.y, y) + 0.5, dx = P.x - x, dz = P.z - z, d = Math.hypot(dx, dz), a = d > 1 ? 0.6 / d : 0;
  let need = Math.max(L.groundHeight(P.x, P.z, top), L.groundHeight(P.x - dx * a, P.z - dz * a, top)) + room - P.y;
  if (d > 2.5) for (const f of SIGHT) { const g = L.groundHeight(x + dx * f, z + dz * f, top) + 0.22; if (g > y + (P.y - y) * f) need = Math.max(need, Math.min(5, y + (g - y) / f - P.y)); }
  return Number.isFinite(need) ? Math.max(0, need) : 0;
}
const SIGHT = [0.4, 0.6, 0.8];
// The hood's view where the model's own marker is inside the bodywork (all black in the SUV, the load's wall in the box truck, the seats in the city bus) or behind a handlebar's
// cowl: [how high, how far ahead of the middle], from the tops of them as measured (tools/dev/hood.mjs). Those with a flat front have it at the front, over the lamps.
// And the bumper's, where a number plate sticks out further than the marker.
const HOOD = { suv: [1.52, 1.02], van: [1.78, 1.92], truck: [2, 3.62], lorry: [2.05, 4.2], bus: [2, 5.78], ksrtc: [2, 5.5], pvtbus: [1.95, 4.85], pvtbus2: [1.95, 5.15], minitruck: [1.62, 1.85], auto: [1.35, 1.14], scooter: [1.36, 0], scooty: [1.34, 0.05], commuter: [1.2, 0.05], streetbike: [1.2, 0.05], bullet: [1.17, 0.05], harley_iron_883: [1.22, 0.05], yamaha_r1: [1.32, 0.05], suzuki_hayabusa: [1.31, 0.05], kawasaki_zx6r: [1.25, 0.05], bmw_s1000rr: [1.21, 0.05], ducati_panigale_v4r: [1.34, 0], kawasaki_ninja_h2: [1.18, 0.05] }, BUMPER = { lamborghini_huracan_tt: [0.55, 2.44] };
const _v = new THREE.Vector3(), _t = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();

export class CameraController {
  constructor(camera, settings) {
    this.camera = camera;
    this.settings = settings;
    this.mode = settings.gameplay.defaultCamera ?? 1;
    this.pos = new THREE.Vector3(0, 5, -10);
    this.look = new THREE.Vector3();
    this.heading = 0;           // smoothed follow heading
    this.shake = 0;             // impulse shake amount
    this.fovBase = 62;
    this.fov = 62;
    this.orbitX = 0; this.orbitY = 0;
    this.time = 0;
    this.pitchLag = 0;
    this.vel = new THREE.Vector3();
    this.cinematic = null;      // {pos, target, t}
  }

  // fraction (0..1) of the camera offset that is free of solid colliders
  _clearance(x, y, z, off) {
    const col = this.world.collision;
    const steps = 12;
    const tmp = this._tmp || (this._tmp = []);
    for (let i = 2; i <= steps; i++) {
      const f = i / steps;
      const px = x + off.x * f, pz = z + off.z * f, py = y + (off.y - 1.3) * f;
      col.query(px - 0.4, pz - 0.4, px + 0.4, pz + 0.4, tmp);
      for (const c of tmp) {
        if (c.kind === 'pole' || c.kind === 'tree' || c.kind === 'rail' || c.kind === 'barrier' || c.h < py) continue;
        const lx = (px - c.cx) * c.cos - (pz - c.cz) * c.sin, lz = (px - c.cx) * c.sin + (pz - c.cz) * c.cos;
        if (Math.abs(lx) <= c.hx + 0.35 && Math.abs(lz) <= c.hz + 0.35) return Math.max(0.3, (i - 1.5) / steps);
      }
    }
    return 1;
  }

  // how far the camera at (x, y, z) has to rise to be clear of the vehicles about: a car queued close behind the
  // player's had the camera sat inside its body, the screen full of the inside of it. Over its roof instead (pulled in,
  // as for a wall, the view jumped about with every tall car that came up behind in traffic)
  // (and over one that's between the two of you: a bus drawn up behind had the camera on its far side, looking through its
  // windows. from: your roof. As high as the line from there over its near edge goes, 5 m more at the most)
  _carLift(x, y, z, from) {
    const list = this.vehicles?.();
    let need = 0; this.inside = false;
    for (const v of list || []) {
      if (Math.abs(v.x - x) > 14 || Math.abs(v.z - z) > 14) continue;
      const top = v.y + v.h + 0.3;
      const dx = x - v.x, dz = z - v.z, cs = Math.cos(v.yaw), sn = Math.sin(v.yaw), lx = dx * cs - dz * sn, lz = dx * sn + dz * cs, hw = v.w / 2, hl = v.l / 2;
      if (top > y + need && Math.abs(lx) <= hw + 0.35 && Math.abs(lz) <= hl + 0.35) { need = top - y; this.inside = true; }
      if (!from || v.y + v.h < from.y) continue;
      // (where the line from your car, t 0, to the camera, t 1, goes in under its roof)
      const fx = from.x - v.x, fz = from.z - v.z, ax = fx * cs - fz * sn, az = fx * sn + fz * cs, ex = lx - ax, ez = lz - az; let t0 = 0, t1 = 1;
      for (const [a, e, h] of [[ax, ex, hw + 0.1], [az, ez, hl + 0.1]]) { if (Math.abs(e) < 1e-6) { if (Math.abs(a) > h) t1 = -1; continue; } const p = (-h - a) / e, q = (h - a) / e; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); }
      if (t1 > t0 && t0 > 0.08) need = Math.max(need, Math.min(5, from.y + (v.y + v.h + 0.15 - from.y) / t0 - y));
    }
    return need;
  }

  next() { this.mode = (this.mode + 1) % CAMERA_MODES.length; return CAMERA_MODES[this.mode].name; }

  // the rear end of a vehicle's body, in body space (cached on the renderer)
  _rearZ(r) {
    if (r._rearZ !== undefined) return r._rearZ;
    const inv = _m.copy(r.body.matrixWorld).invert(), box = new THREE.Box3(), tb = new THREE.Box3(), M = new THREE.Matrix4();
    (r.lod0 || r.body).traverse((o) => {
      if (!o.isMesh || !o.geometry) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      // (mesh -> body in one matrix: a box taken out to the world and back grows with the car's heading)
      tb.copy(o.geometry.boundingBox).applyMatrix4(M.multiplyMatrices(inv, o.matrixWorld)); box.union(tb);
    });
    const L = r.vehicle?.p?.length || 4.4;
    r._rearZ = box.isEmpty() || box.min.z < -L ? -L / 2 : box.min.z; r._topY = box.isEmpty() ? 1.5 : Math.min(4.2, box.max.y);
    return r._rearZ;
  }
  addShake(a) { this.shake = Math.min(1.5, this.shake + a); }

  // how much further back, and higher, for a vehicle longer and taller than a car: [m, m]. (A bus filled the whole view with its back)
  _big(vehicle) { if (vehicle.physics?.p?.bike) return [0, 0]; const L = vehicle.p?.length || 4.4; if (vehicle.renderer?.body) this._rearZ(vehicle.renderer); return [Math.max(0, L - 4.95) * 0.82, Math.max(0, (vehicle.renderer?._topY || 1.5) - 1.95)]; }

  snap(vehicle) {
    const s = vehicle.state;
    this.heading = s.yaw;
    const m = CAMERA_MODES[1], [bl, bh] = this._big(vehicle), d = m.dist + bl;
    this.pos.set(s.x - Math.sin(s.yaw) * d, s.y + m.height + bh, s.z - Math.cos(s.yaw) * d);
    this.look.set(s.x, s.y + 1, s.z);
    this.off = null; this.baseY = s.y; this.hVel = 0; this.gLag = 0; this.clear = 1; this.over = 0;
  }

  // (something it remembers was no number: all of it afresh, or every picture after would be black too)
  mend() { for (const k of Object.keys(this)) { const v = this[k]; if (typeof v === 'number' && !Number.isFinite(v)) this[k] = 0; else if (v?.isVector3 && !Number.isFinite(v.x + v.y + v.z)) v.set(0, 0, 0); } if (!(this.fov > 10)) this.fov = 62; this.cinematic = null; }
  update(dt, vehicle, controls, fx = {}) {
    const cam = this.camera;
    this.time += dt;
    const s = vehicle.state;
    const speed = Math.hypot(s.vx, s.vz);
    const mode = CAMERA_MODES[this.mode];
    // look-around, as in GTA: the mouse (or right stick) swings the view round the car (mouse right looks right),
    // smoothly; let go and it stays a moment, then eases back behind the car once it is moving (parked, it stays)
    this.orbitXT ??= 0; this.orbitYT ??= 0;
    if (controls.mouseLook || Math.abs(controls.lookX) > 0.01 || Math.abs(controls.lookY) > 0.01) {
      const k = controls.mouseLook ? 1 : dt * 3;
      this.orbitXT -= controls.lookX * k;
      while (this.orbitXT - this.orbitX > Math.PI) this.orbitXT -= Math.PI * 2;
      while (this.orbitXT - this.orbitX < -Math.PI) this.orbitXT += Math.PI * 2;
      this.orbitYT = clamp(this.orbitYT + controls.lookY * (controls.mouseLook ? 1 : dt * 2), -0.3, 0.75);
      if (Math.abs(controls.lookX) > 1e-4 || Math.abs(controls.lookY) > 1e-4) this.lookIdle = 0;
    }
    this.lookIdle = (this.lookIdle || 0) + dt;
    if (this.lookIdle > 1.2 && speed > 2.5) {
      const r = clamp((speed - 2.5) / 6, 0, 1) * 2.4;
      this.orbitXT = damp(this.orbitXT, 0, r, dt); this.orbitYT = damp(this.orbitYT, 0, r, dt);
    }
    this.orbitX = damp(this.orbitX, this.orbitXT, 16, dt); this.orbitY = damp(this.orbitY, this.orbitYT, 16, dt);
    if (Math.abs(this.orbitX) > Math.PI) { const w = Math.sign(this.orbitX) * Math.PI * 2; this.orbitX -= w; this.orbitXT -= w; }
    const lookBack = controls.lookBack;

    if (this.cinematic) {
      const c = this.cinematic;
      c.t += dt;
      const a = c.t * 0.25;
      _v.set(s.x + Math.sin(a) * c.r, s.y + c.h, s.z + Math.cos(a) * c.r);
      _v.y += overGround(this.world, _v, s.x, s.y + 1, s.z); this.pos.lerp(_v, 1 - Math.exp(-dt * 3));
      cam.position.copy(this.pos);
      cam.lookAt(s.x, s.y + 0.8, s.z);
      this.fov = damp(this.fov, 50, 3, dt);
      cam.fov = this.fov; cam.updateProjectionMatrix();
      return;
    }

    if (mode.marker && vehicle.renderer) {
      // attached views follow the sprung body (pitch/roll) with light smoothing
      const mk = vehicle.renderer.markers[mode.marker];
      const eye = mode.marker === 'eye_cockpit' ? vehicle.renderer.cockpitEye?.() : null;
      vehicle.renderer.body.updateWorldMatrix(true, true); // parents too: the car group moved this frame
      if (mk || eye) {
        _v.copy(eye || mk.position); const at = eye ? null : (mode.marker === 'eye_hood' ? HOOD : BUMPER)[vehicle.renderer.carId]; if (at) { _v.y = at[0]; _v.z = at[1]; }
        // looking back: the matching view from the other end of the car (bumper -> rear bumper, hood -> over the
        // boot lid; first person -> the rear window at head height), never turned round inside the cabin
        if (lookBack) {
          const rz = this._rearZ(vehicle.renderer);
          if (mode.marker === 'eye_bumper') _v.z = -_v.z;
          else if (mode.marker === 'eye_hood') { _v.z = vehicle.renderer._topY > 1.9 ? rz - 0.15 : Math.min(-Math.abs(_v.z), rz + 0.6); _v.y += 0.12; }
          else { _v.x = 0; _v.y += 0.06; _v.z = rz + 0.35; }
        }
        _v.applyMatrix4(vehicle.renderer.body.matrixWorld);
        cam.position.copy(_v);
        vehicle.renderer.body.getWorldQuaternion(_q);
        // the head follows the body's pitch and roll a touch softly (no frame-to-frame jitter)
        if (!this.headQ || this.headMode !== this.mode) { this.headQ = _q.clone(); this.headMode = this.mode; }
        this.headQ.slerp(_q, 1 - Math.exp(-dt * 18));
        cam.quaternion.copy(this.headQ);
        cam.rotateY(Math.PI + (lookBack ? Math.PI : 0) + this.orbitX);
        // first person looks slightly down, like GTA, so the road shows over the dash
        cam.rotateX(-this.orbitY * 0.5 - (eye ? 0.07 + (vehicle.renderer.cockpitPitch?.() || 0) : 0));
        // smooth road vibration + impact shake (was random per frame, which read as glitching)
        const t = this.time, vib = Math.min(1, speed / 60) * 0.0025 + this.shake * 0.015;
        cam.position.x += (Math.sin(t * 31.7) + Math.sin(t * 17.3)) * 0.5 * vib;
        cam.position.y += (Math.sin(t * 27.1) + Math.sin(t * 13.9)) * 0.5 * vib;
        vehicle.renderer.lod0.getObjectByName('interior') && (vehicle.renderer.lod0.getObjectByName('interior').visible = mode.marker === 'eye_cockpit');
        vehicle.renderer.setCockpitArms?.(!!eye && !lookBack);
        // the cabin is only drawn from inside it
        if (eye && lookBack) { const intr = vehicle.renderer.lod0.getObjectByName('interior'); if (intr) intr.visible = false; }
      }
      this.fov = damp(this.fov, mode.fov + Math.min(14, speed * 0.16) + (fx.nitro || 0) * 8, 4, dt);
      this.shake = damp(this.shake, 0, 5, dt);
      cam.fov = this.fov; cam.near = 0.05; cam.updateProjectionMatrix();
      this.pos.copy(cam.position);
      return;
    }
    cam.near = 0.2;
    // --- chase camera ---
    // The camera offset is smoothed in car-relative space, so at constant speed the car stays put
    // in the frame (no ever-growing positional lag); rotation follows through a critically damped
    // angular spring, and g-forces nudge the distance (accel pulls back, braking pushes in).
    const velHeading = Math.atan2(s.vx, s.vz);
    let target = s.yaw;
    if (speed > 4 && s.speed > 0) {
      let diff = velHeading - s.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2; while (diff < -Math.PI) diff += Math.PI * 2;
      target = s.yaw + diff * (s.drifting ? 0.62 : 0.4); // swing out to show the drift angle
    }
    let dh = target - this.heading;
    while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2;
    const wH = s.onGround ? 6.5 : 2.5;
    this.hVel = (this.hVel || 0) + (wH * wH * dh - 2 * wH * (this.hVel || 0)) * dt;
    this.heading += this.hVel * dt;
    const h = this.heading + this.orbitX + (lookBack ? Math.PI : 0);
    const sk = clamp(speed / 75, 0, 1);
    const ease = sk * sk * (3 - 2 * sk);
    const nitro = fx.nitro || 0;
    const ax = vehicle.physics?.axPrev || 0;
    this.gLag = damp(this.gLag || 0, clamp(ax * 0.07, -0.55, 0.7), 3.5, dt);
    // bikes: a closer, lower chase that ignores wheelies (the bike pitches, not the view)
    const bike = !!vehicle.physics?.p.bike;
    const [bl, bh] = this._big(vehicle), dist = mode.dist * (bike ? 0.72 : 1) * (1 + 0.08 * ease) + bl + this.gLag + nitro * 0.45;
    this.pitchLag = damp(this.pitchLag, bike ? 0 : s.pitch, 6, dt);
    // looking up or down swings the camera over the car on a sphere (down: higher, up: lower toward the road)
    const h0 = mode.height * (bike ? 0.8 : 1) + bh * 0.9, d3 = Math.hypot(dist, h0), pch = clamp(Math.atan2(h0, dist) + this.orbitY * 0.9, 0.02, 1.25);
    const flat = d3 * Math.cos(pch);
    const height = d3 * Math.sin(pch) - this.pitchLag * 1.6 + (s.onGround ? 0 : 0.35);
    // desired offset from the car, smoothed (no lag at constant velocity)
    const ox = -Math.sin(h) * flat, oz = -Math.cos(h) * flat;
    // look-back cuts straight to the view from the front (the offset would otherwise swing through the car)
    const cut = this._lb !== undefined && this._lb !== !!lookBack;
    this._lb = !!lookBack;
    if (!this.off || cut) this.off = new THREE.Vector3(ox, height, oz);
    if (cut) this.clear = 1;
    // (looking around is already smoothed: follow it closely)
    const orb = clamp(Math.max(Math.abs(this.orbitX) / 0.5, Math.abs(this.orbitY) / 0.35), 0, 1);
    this.off.x = damp(this.off.x, ox, 12 + 18 * orb, dt); this.off.z = damp(this.off.z, oz, 12 + 18 * orb, dt); this.off.y = damp(this.off.y, height, 6 + 14 * orb, dt);
    // vertical follow is softer so suspension bounce doesn't shake the whole view
    this.baseY = this.baseY === undefined ? s.y : damp(this.baseY, s.y, s.onGround ? 7 : 2.5, dt);
    // camera collision: pull in when a building/wall blocks the line from the car to the camera
    let k = 1;
    if (this.world) k = this._clearance(s.x, this.baseY + 1.3, s.z, this.off);
    this.clear = damp(this.clear ?? 1, k, k < (this.clear ?? 1) ? 25 : 4, dt);
    this.pos.set(s.x + this.off.x * this.clear, Math.max(this.baseY + this.off.y * (0.6 + 0.4 * this.clear), s.y + 0.6), s.z + this.off.z * this.clear);
    // (and pulled in as far as one's own car - backed up to a wall, say - up over its roof: it went on into the boot, and
    // looked out through the back of the seats)
    if (!bike && vehicle.renderer?.body) {
      this._rearZ(vehicle.renderer); const dx = this.pos.x - s.x, dz = this.pos.z - s.z, cs = Math.cos(s.yaw), sn = Math.sin(s.yaw), gap = Math.max(Math.abs(dx * cs - dz * sn) - vehicle.p.width / 2, Math.abs(dx * sn + dz * cs) - vehicle.p.length / 2), up = s.y + vehicle.renderer._topY + 0.5 - this.pos.y;
      const t = clamp((1 - gap) / 0.8, 0, 1); if (up > 0 && t > 0) this.pos.y += up * t * t * (3 - 2 * t);
    }
    { const need = this._carLift(this.pos.x, this.pos.y, this.pos.z, lookBack ? null : (this._from ||= new THREE.Vector3()).set(s.x, s.y + 1.25, s.z)); /* (out of its body at once; to see over it, in its own time) */ const up = this.inside ? 14 : clamp(2 + (need - (this.lift || 0)) * 0.6, 2, 4); this.lift = damp(this.lift || 0, need, need > (this.lift || 0) ? up : 2, dt); this.pos.y += this.lift; }
    { const need = overGround(this.world, this.pos, s.x, s.y + 0.95, s.z); this.over = damp(this.over || 0, need, need > (this.over || 0) ? 12 : 2.5, dt); if (this.over < 0.002) this.over = 0; this.pos.y += this.over; }
    const lookAhead = 3 + 8 * ease + bl * 0.5;
    const lh = this.heading + (lookBack ? Math.PI : 0);
    _t.set(s.x + Math.sin(lh) * lookAhead, this.baseY + mode.look + bh * 0.55 + 0.35 + (s.onGround ? 0 : 0.25), s.z + Math.cos(lh) * lookAhead);
    // looking around: the view turns about the car itself, not a point down the road ahead of it
    if (orb > 0) { _t.x += (s.x - _t.x) * orb; _t.z += (s.z - _t.z) * orb; }
    if (cut) this.look.copy(_t); else this.look.lerp(_t, 1 - Math.exp(-dt * (14 + 16 * orb)));
    cam.position.copy(this.pos);
    // shake: fine road vibration that grows with speed + low-frequency sway + impacts
    const t = this.time;
    const vib = ease * ease * 0.02 + this.shake * 0.22 + nitro * 0.02;
    cam.position.x += (Math.sin(t * 37.1) + Math.sin(t * 23.3)) * 0.5 * vib + Math.sin(t * 1.3) * 0.02 * ease;
    cam.position.y += (Math.sin(t * 43.3) + Math.sin(t * 19.7)) * 0.5 * vib + Math.sin(t * 0.9) * 0.015 * ease;
    cam.lookAt(this.look);
    // slight roll into turns/drifts
    const rollT = bike ? clamp(-s.roll * 0.14, -0.12, 0.12) : clamp(-s.yawRate * 0.025 * ease - (s.drifting ? Math.sign(s.yawRate) * 0.02 : 0), -0.06, 0.06);
    this.roll = damp(this.roll || 0, rollT, 4, dt);
    cam.rotateZ(this.roll);
    this.shake = damp(this.shake, 0, 4, dt);
    this.fov = damp(this.fov, mode.fov + ease * 13 + nitro * 7, 3.5, dt);
    cam.fov = this.fov;
    cam.updateProjectionMatrix();
    if (vehicle.renderer) { const intr = vehicle.renderer.lod0.getObjectByName('interior'); if (intr) intr.visible = true; vehicle.renderer.setCockpitArms?.(false); }
  }
}
