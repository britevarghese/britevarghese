// A 4x4 off the road, on TRAILBREAK's physics (phys/): a rigid body on two real axles, tyres that find the ground with rays, a gearbox with a low range,
// diffs that lock, soil that gives way; 480 steps a second. On the road the car keeps the physics it was tuned on (physics/VehiclePhysics.js). This takes it
// over as it leaves the tar, as it is - its place, its speed, how it's turning and leaning - and gives it back once it stands on the road again. Everything
// else in the game goes on reading the one state (VehicleState), and may push it (a wall, another car): what changed it from outside is taken in.
import { Vehicle, PHYS_DT } from './phys/Vehicle.js';
import { TRUCKS } from './phys/trucks.js';
import { buildSpec, stockBuild } from './phys/Upgrades.js';
import { SURFACE, wetSurfaces, WET_MUD } from './phys/Surfaces.js';
import { V3 } from './phys/math.js';
import { Patch } from './Patch.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), wrapA = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
// which of ours is one, and which of TRAILBREAK's it's built like: its axles, springs, gearbox and diffs, on this one's own wheelbase, track, tyres and weight
const KIND = { thar: { as: 'thar' }, bolero: { as: 'thar', diffs: 2 }, scorpio: { as: 'thar', diffs: 2 }, suv: { as: 'cruiser', diffs: 3 } };   // (diffs 2: a rear one that locks, 3: both)
export const isRig = (id) => Object.hasOwn(KIND, id);
const SPECS = new Map();

/** The simulation's own description of car `id`, p its road params, hubs where its wheels are, under how high its bumpers and floor are (VehiclePhysics). */
export function specOf(id, p, hubs, under) {
  if (SPECS.has(id)) return SPECS.get(id);
  const K = KIND[id], b = JSON.parse(JSON.stringify(TRUCKS[K.as])), F = hubs.filter((h) => h.f > 0), R = hubs.filter((h) => h.f <= 0), mid = (L, k) => L.reduce((a, h) => a + Math.abs(h[k]) * (k === 'f' ? Math.sign(h.f) : 1), 0) / L.length;
  const zf = mid(F, 'f'), zr = mid(R, 'f'), z0 = (zf + zr) / 2, own = id === K.as, m = own ? b.mass : p.mass + 150, k = m / b.mass, L0 = b.axles[0].z - b.axles[1].z, L = zf - zr;
  b.axles.forEach((a, i) => { a.z = i ? zr : zf; a.springTrack *= 2 * mid(i ? R : F, 'l') / a.track; a.track = 2 * mid(i ? R : F, 'l'); for (const q of ['rate', 'bump', 'rebound', 'swayBar', 'brake', 'handbrake']) if (a[q]) a[q] *= k; });
  b.mass = m; b.cgZ = b.cgZ * L / L0 + z0; b.cgHeight = own ? b.cgHeight : p.cgHeight; b.inertiaBox[2] *= L / L0;
  const r = p.wheelRadius, w = b.stockTyre?.width ?? 0.255; b.stockTyre = { ...(b.stockTyre || {}), radius: r, width: w };
  // (its body: bumper to bumper, as wide as it is, its lower edge where this model's is; the belly under the middle, the roof over the back)
  const [body, belly, top] = b.hull, hl = p.length / 2, f = under?.front?.h ?? 0.35, q = under?.rear?.h ?? 0.35, low = Math.max(0.3, Math.min(f, q)) + 0.02, y1 = 1.05;
  body.c = [0, (low + y1) / 2, z0 * 0.2]; body.h = [p.width / 2 - 0.03, (y1 - low) / 2, hl - 0.04]; const by = Math.max(0.24, Math.min(under?.mid ?? 0.31, belly.c[1] - belly.h[1])); belly.c = [0, by + belly.h[1], z0]; belly.h[2] = L * 0.36; if (top) { top.c[2] = z0 - L * 0.22; top.h[2] = Math.min(top.h[2], hl * 0.62); }
  b.winch.fairlead = [0, low + 0.14, hl - 0.05]; const build = stockBuild(b); if (K.diffs !== undefined) build.diffs = K.diffs;
  const s = buildSpec(b, build); s.winch.maxLen = Math.max(s.winch.maxLen || 0, 28); s.winch.lineSpeed *= 1.6; SPECS.set(id, s); return s;
}

/** The ground as the simulation asks for it, over the patch about you and the world's water. One for all. */
export class RigGround {
  constructor(world, patch) { this.world = world; this.patch = patch; this.wet = 0; this.o = {}; this.S = wetSurfaces(0); this.deform = this.deform.bind(this); this._sink = (x, z) => this.maxSink(x, z); this._dig = (x, z) => Math.max(this.maxSink(x, z), this.surfaceAt(x, z).loose || 0); this._run = (x, z) => (this.id(x, z) === SURFACE.MUD ? clamp((this.softness(x, z) - 1.3) / 1.2, 0, 1) : 0); }
  tick(wet) { if (Math.abs(wet - this.wet) > 0.02) { this.wet = wet; this.S = wetSurfaces(wet); } }
  height(x, z) { return this.patch.height(x, z); }
  id(x, z) {
    const o = this.patch.kind(x, z, this.o); if (!o) return SURFACE.DIRT;
    if (this.patch.stone(x, z)) return SURFACE.ROCK; if (o.free < 0.05) { const s = this.world.soilAt(x, z); return s < 0.3 ? SURFACE.ROAD : SURFACE.DIRT; }
    if (Patch.mud(o.damp, this.wet) > 0.5) return SURFACE.MUD; if (o.rock > 0.5) return SURFACE.ROCK; if (o.sand > 0.5) return SURFACE.SAND; return o.grass > 0.5 ? SURFACE.GRASS : SURFACE.DIRT;
  }
  surfaceAt(x, z) { return this.S[this.id(x, z)]; }
  softness(x, z) { const o = this.patch.kind(x, z, this.o); return o ? 1 + (WET_MUD - 1) * this.wet + 1.1 * Math.max(0, Patch.mud(o.damp, this.wet) - 0.5) * 2 * o.damp * (1 - 0.7 * o.track) : 1; }
  maxSink(x, z) { const o = this.patch.kind(x, z, this.o); if (!o || o.free < 0.05) return 0; const S = this.surfaceAt(x, z); if (!S.maxSink) return 0; const k = S.id === SURFACE.MUD ? this.softness(x, z) : 1; return S.maxSink * Math.sqrt(k) * Math.min(1, o.free * 2) * (1 - 0.68 * o.track); }   // (a track has a trodden bottom under its mud)
  deform(x, z, fx, fz, hw, hl, press, dig) { return this.patch.ruts.stamp(x, z, fx, fz, hw, hl, press, dig, press > 0 ? this._sink : this._dig); }
  shove(x, z, fx, fz, hw, r, deep, k) { this.patch.ruts.shove(x, z, fx, fz, hw, r, deep, k, this._sink); }
  fill(x, z, r, up) { this.patch.ruts.fill(x, z, r, up); }
  give(x, z) { return Math.max(0, this.maxSink(x, z) - this.patch.ruts.get(x, z)); }
  rutsAcross(x, z, ax, az, n, step, out) { const g = this.patch.ruts, any = g.chunks.size > 0; for (let k = -n; k <= n; k++) out[k + n] = any ? g.get(x + ax * k * step, z + az * k * step) : 0; return out; }
  water(x, z) { return this.world.waterAt?.(x, z) ?? -Infinity; }
  settle(dt, at) { this.patch.ruts.settle(dt, at, this._run); }
}

const _v = new V3(), _o = new V3(), CTL = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
export class Rig {
  constructor(V, id, ground) {
    this.V = V; this.id = id; this.ground = ground; this.on = false; this.spec = specOf(id, V.p, V.hubs, V.under); this.v = new Vehicle(this.spec); this.carry = 0; this.clear = 0; this.out = { x: 0, z: 0, vx: 0, vz: 0, r: 0, yaw: 0, y: 0 };
    this.low = false; this.locked = false; this.soft = false; this.home = new V3(0, -this.v.cg.y, -this.v.cg.z); V.s.travel = [0, 0, 0, 0]; this.over = 0; this.held = 0;
  }
  // ---- taking the car over, as it goes
  enter() {
    const V = this.V, s = V.s, v = this.v, cp = Math.cos(s.pitch), f = new V3(Math.sin(s.yaw) * cp, Math.sin(s.pitch), Math.cos(s.yaw) * cp), l = new V3(Math.cos(s.yaw), 0, -Math.sin(s.yaw)), u = new V3().crossVectors(f, l);
    const cr = Math.cos(s.roll), sr = Math.sin(s.roll), l2 = new V3(l.x * cr + u.x * sr, l.y * cr + u.y * sr, l.z * cr + u.z * sr), u2 = new V3().crossVectors(f, l2);
    v.quat.setFromBasis(l2, u2, f); v.updateBasis(); v.pos.set(s.x, s.y, s.z); v.toWorld(this.home, _v); v.pos.x += s.x - _v.x; v.pos.y += s.y - _v.y; v.pos.z += s.z - _v.z;
    v.vel.set(s.vx, V.vUp || 0, s.vz); v.angVel.set(0, s.yawRate, 0); v.angVel.addScaled(v.left, -(V.pitchVel || 0)).addScaled(v.fwd, V.rollVel || 0); v.acc.set(0, 0, 0); v.angAcc.set(0, 0, 0);
    const T = this.spec.tyre, sag = T.radius - this.v.mass * 9.81 / 4 / T.stiffness, fwd = v.vel.dot(v.fwd);
    // (each wheel where the ground under it has it, turning as fast as it rolls)
    v.wheels.forEach((w) => { const ax = w.axle, k = w.side > 0 ? 'zL' : 'zR'; ax[k] = ax.spec.sag; v.hubLocal(w, _o); v.toWorld(_o, _v); const g = this.ground.height(_v.x, _v.z); ax[k] = clamp(ax.spec.sag + (g + sag - _v.y) / Math.max(0.5, v.up.y), 0.005, (ax.spec.bumpTravel ?? ax.spec.travel) - 0.01); ax[w.side > 0 ? 'vL' : 'vR'] = 0; w.omega = fwd / T.radius; w.dx = w.dy = 0; w.angle = w.index < 2 ? s.wheelSpinF || 0 : s.wheelSpin || 0; });
    const d = v.dt, top = d.t.gears.length; d.running = true; d.shiftT = 0; d.low = this.low && Math.abs(fwd) < 8; this.low = d.low; d.fourWD = true; let g = 1; const rpm = (n) => Math.abs(fwd) / T.radius * d.t.gears[n - 1] * d.axleGear * 9.549; while (g < top && rpm(g) > d.e.redline * 0.62) g++; d.gear = fwd < -0.6 ? -1 : g; d.wEngine = Math.max(d.e.idleRpm, rpm(g)) / 9.549; d.wOut = fwd / T.radius * d.axleGear; if ('clutch' in d) d.clutch = Math.abs(fwd) > 2 ? 1 : 0;
    v.steerAngle = s.wheelSteer || 0; v.detachWinch(); v.others.length = 0; this.carry = 0; this.clear = 0; this.over = 0; this.on = true; this._keep(); this._lock();
  }
  // ---- and giving it back
  leave() {
    const V = this.V, s = V.s, v = this.v; this.on = false; s.rig = false; V.vUp = v.vel.y; V.pitchA = s.pitch; V.rollA = s.roll; V.pitchVel = -v.angVel.dot(v.left); V.rollVel = v.angVel.dot(v.fwd); V.swayP = V.swayPV = V.swayR = V.swayRV = 0; V.axPrev = V.ayPrev = 0; V.delta = v.steerAngle || 0;
    V.tyreH = v.wheels.map((w) => V.world.layout.groundHeight(w.hub.x, w.hub.z, s.y)); V.driftMode = false; V.reverse = v.dt.gear < 0; V.load = 1; V.edges.length = 0; V.stuck = null; V.offRoadK = 0; s.gear = Math.max(1, Math.min(V.p.gears.length, v.dt.gear));
  }
  _keep() { const o = this.out, s = this.V.s; o.x = s.x; o.z = s.z; o.y = s.y; o.vx = s.vx; o.vz = s.vz; o.r = s.yawRate; o.yaw = s.yaw; }
  // (low range by itself, as a driver would: floored and getting nowhere it goes in; run out of revs in it, or well on the way, out again. Not if you've picked it yourself)
  _range(dt, c) {
    if (this.pick) return; const d = this.v.dt, sp = Math.abs(this.v.speed), go = Math.max(c.throttle || 0, c.brake || 0); this.slow = sp < 1.3 && go > 0.45 && !(c.handbrake > 0) ? (this.slow || 0) + dt : Math.max(0, (this.slow || 0) - dt * 2); this.quick = sp > 4.6 ? (this.quick || 0) + dt : 0;
    if (!this.low && this.slow > 0.9) { this.slow = 0; if (d.setRange(true, this.v.speed)) this.low = true; } else if (this.low && this.quick > 0.4) { d.low = false; d.shiftT = d.t.shiftTime; d.lockupOn = false; this.low = false; }
  }
  _lock() { const d = this.v.dt; d.setLocker?.('rear', this.locked && d.diffs.rear !== 'open', 0); d.setLocker?.('front', this.locked && d.diffs.front === 'locker', 0); }

  /** What the driver sets: { low, locked, soft } (low range only at a crawl); returns what's so now. */
  set(o) {
    const d = this.v.dt; if (o.low !== undefined) this.pick = true; if (o.auto) this.pick = false; if (o.low !== undefined && o.low !== this.low) { if (!this.on || d.setRange(o.low, this.v.speed)) this.low = o.low; }
    if (o.locked !== undefined) { this.locked = o.locked; if (this.on) this._lock(); } if (o.soft !== undefined) { this.soft = o.soft; this.v.psiTarget = o.soft ? 17 : this.spec.tyre.psiStock || 30; if (!this.on) this.v.setPressure(this.v.psiTarget); } return this;
  }

  step(dt, c) {
    const V = this.V, s = V.s, v = this.v, o = this.out;
    // (what pushed it since: a wall, a car, a hand)
    const dx = s.x - o.x, dz = s.z - o.z, dy = s.y - o.y; if (dx || dz || dy) { v.pos.x += dx; v.pos.z += dz; v.pos.y += dy; } if (s.vx !== o.vx || s.vz !== o.vz) { v.vel.x += s.vx - o.vx; v.vel.z += s.vz - o.vz; } if (s.yawRate !== o.r) v.angVel.y += s.yawRate - o.r;
    if (s.yaw !== o.yaw) { const a = wrapA(s.yaw - o.yaw) / 2, S = Math.sin(a), Q = v.quat, w = Math.cos(a), x = Q.x, y = Q.y, z = Q.z, q = Q.w; Q.x = w * x + S * z; Q.y = w * y + S * q; Q.z = w * z - S * x; Q.w = w * q - S * y; }
    this._range(dt, c);
    CTL.throttle = c.throttle || 0; CTL.brake = c.brake || 0; CTL.steer = c.steer || 0; CTL.handbrake = c.handbrake || 0; const pw = s.nitroActive = !!c.nitro && s.nitro > 0.02 && CTL.throttle > 0.1; if (pw) s.nitro = Math.max(0, s.nitro - dt / V.p.nitroCapacity);
    this.carry += dt; let n = 0; while (this.carry >= PHYS_DT * 0.999 && n < 24) { v.step(CTL, this.ground); this.carry -= PHYS_DT; n++; } if (n >= 24) this.carry = 0;
    this._write(dt, c);
  }
  _write(dt, c) {
    const V = this.V, s = V.s, v = this.v, W = v.wheels, T = this.spec.tyre; v.updateBasis(); v.toWorld(this.home, _v); s.x = _v.x; s.y = _v.y; s.z = _v.z; s.vx = v.vel.x; s.vy = v.vel.y; s.vz = v.vel.z; V.vUp = v.vel.y;
    const f = v.fwd, l = v.left, u = v.up; if (f.x * f.x + f.z * f.z > 0.02) s.yaw += wrapA(Math.atan2(f.x, f.z) - s.yaw); s.pitch = Math.asin(clamp(f.y, -1, 1)); s.roll = Math.atan2(l.y, u.y); s.yawRate = v.angVel.y; s.sway = 0; s.speed = v.vel.dot(f); s.slip = Math.abs(Math.atan2(v.vel.dot(l), Math.max(1, Math.abs(s.speed)))); s.drifting = false;
    const d = v.dt; s.rpm = clamp(d.rpm / d.e.redline, 0, 1.02) * V.p.redline; s.gear = Math.max(1, d.gear); V.reverse = d.gear < 0; s.low = this.low; s.throttle = c.throttle; s.brake = d.gear < 0 ? c.throttle : c.brake; s.handbrake = c.handbrake; s.steer = c.steer; s.wheelSteer = v.steerAngle || 0; V.delta = s.wheelSteer; if (s.throttle < 0.05 && d.gear < 0) s.throttle = c.brake;
    let on = 0, spin = 0, soft = 0; s.rig = true; const S = V.softW ||= [0, 0, 0, 0];
    // (the model's wheels in its own order: front left, front right, back left, back right)
    for (let i = 0; i < 4; i++) { const w = W[i], ax = w.axle, z = w.side > 0 ? ax.zL : ax.zR; s.travel[i] = z - ax.spec.sag; s.wheelComp[i] = s.travel[i]; const C = V.corners[i]; C[0] = w.hub.x; C[1] = w.hub.z; V.groundH[i] = w.contact ? w.cy : w.hub.y - T.radius; s.wheelOff[i] = V.groundH[i] - s.y; if (w.contact) on++; const sp = Math.abs(w.spin || 0); if (w.contact && w.index >= 0 && sp > spin) spin = sp; const o = this.ground.patch.kind(w.hub.x, w.hub.z, this.ground.o); S[i] = !w.contact ? 0 : o && o.free > 0.05 ? 1 : this.V.world.soilAt(w.hub.x, w.hub.z); soft += S[i] / 4; }
    s.lean = [0, 1].map((i) => { const ax = v.axles[i]; return ax.ifs ? 0 : Math.atan((ax.zL - ax.zR) / ax.T); });
    s.wheelSpin = (W[2].angle + W[3].angle) / 2; s.wheelSpinF = (W[0].angle + W[1].angle) / 2; s.onGround = on > 0; s.soft = soft; V.airTime = on ? 0 : V.airTime + dt; V.wheelspin = V.lastWheelspin = clamp((spin - 1.2) / 7, 0, 1); s.groundY = s.y; V.load = 1;
    // hard knocks underneath and on its corners: heard, and felt by the car
    if (v.knockPeak > 1.6) { const hit = v.knockPeak; if (V.clock - (V.scrapedAt ?? -9) > 0.25) { V.scrapedAt = V.clock; V.events.push({ type: 'scrape', x: s.x, z: s.z, speed: hit }); s.damage = clamp(s.damage + 0.0012 * Math.max(0, hit - 2.5) ** 2, 0, 1); } } v.knockPeak = 0; v.hullPeak = 0; v.touch.clear();
    // on its side or its roof, and going nowhere
    const sp = Math.sqrt(s.vx * s.vx + s.vz * s.vz + s.vy * s.vy); this.over = u.y < 0.45 && sp < 1.5 ? this.over + dt : 0; s.over = this.over > 1.2;
    // held fast: wheels turning, the car not
    this.held = Math.max(0, this.held + (sp < 0.5 && spin > 1.5 && (c.throttle > 0.4 || c.brake > 0.4) ? dt : -dt * 2)); s.stuck = this.held > 1.6; if (this.held > 4) this.held = 4;
    // (back on the road with all four for a moment, and level: it's done here)
    this.clear = soft < 0.02 && on >= 3 && Math.abs(s.roll) < 0.35 && !v.winch.attached ? this.clear + dt : 0; this._keep(); if (this.clear > 1.1) this.leave();
  }
  /** Set on its wheels where it lies (rolled over). */
  upright() { const v = this.v, s = this.V.s; v.rightSideUp(this.ground); s.vx = s.vz = s.vy = 0; s.yawRate = 0; this.over = 0; this._write(0, CTL); }
}
