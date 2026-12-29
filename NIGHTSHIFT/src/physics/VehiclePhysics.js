// VehiclePhysics: arcade-realistic single-track (bicycle) tire model with weight transfer,
// friction circle, handbrake drifting with assists, automatic gearbox, nitrous, a body standing on a spring and a
// damper at every wheel (heave/pitch/roll; droop, bump stops, wheels that leave the road), flight and collisions.
//
// Frame: yaw θ, forward f = (sinθ, 0, cosθ), left l = (cosθ, 0, -sinθ).
// Positive steer input = right; positive δ (wheel angle) = left (ISO convention).
import { clamp, lerp, sign, approach } from '../core/util.js';
import { obbOverlap, contactPoint } from './Collision.js';
import { meetEdge, bodywork, unstick, hurtOf, knock, liftCorner, crashDamage, SQUASH } from './Contact.js';

const G = 9.81;
// What an engine gives from idling to its red line, as a share of its best: its pull (torque) at each tenth of the revs,
// times the revs. (It was nearly the same all the way: a car pulled like an electric one, no surge, no gear to hear and feel)
const pull = (...T) => { const P = T.map((t, i) => t * i / 10), m = Math.max(...P); return (x) => { const k = Math.min(Math.max(x, 0.12), 1) * 10, i = Math.min(9, Math.floor(k)); return (P[i] + (P[i + 1] - P[i]) * (k - i)) / m * (x > 1 ? 0.2 : 1); }; };
const PULL = {
  petrol: pull(0.6, 0.7, 0.8, 0.88, 0.94, 0.98, 1, 0.99, 0.96, 0.9, 0.8),       // an ordinary four
  revs: pull(0.5, 0.55, 0.62, 0.7, 0.78, 0.86, 0.93, 0.98, 1, 0.97, 0.88),       // one that wakes up high: a VTEC, a superbike
  turbo: pull(0.4, 0.45, 0.62, 0.9, 1, 1, 0.99, 0.95, 0.88, 0.8, 0.68),
  bigtwin: pull(0.7, 0.8, 0.92, 0.98, 1, 1, 0.97, 0.92, 0.85, 0.76, 0.65),       // a long-stroke single or twin, a big V8
  diesel: pull(0.4, 0.5, 0.75, 0.96, 1, 1, 0.98, 0.9, 0.78, 0.62, 0.42),
};
const LOW = [];
const TOP = 0.015;   // (a wheel at the end of its travel up: any further, it came out through the wing)
const DROOP = 0.12, BUMP = 0.085, CRUSH = 0.17; // the springs' travel down and up from rest, and the very end of it, m
const NO_CONTROL = Object.freeze({ throttle: 0, brake: 0, steer: 0, handbrake: 0, nitro: false });
const TMP = [];

export const DEFAULT_PARAMS = {
  mass: 1450, enginePower: 300, maxSpeed: 78, acceleration: 1, brakingForce: 16000, steeringAngle: 0.56,
  grip: 1.25, driftGrip: 0.42, drag: 0, downforce: 1.4, suspensionStrength: 2.1, suspensionDamping: 0.45,
  wheelRadius: 0.34, wheelBase: 2.62, trackWidth: 1.6, cgHeight: 0.48, frontWeight: 0.53,
  gears: [3.2, 2.2, 1.65, 1.3, 1.05, 0.86], finalDrive: 3.7, redline: 7600, idle: 850, drive: 'RWD',
  nitroPower: 0.6, nitroCapacity: 5, length: 4.45, width: 1.9, driftAssist: 1, powerOversteer: 1,
};

export class VehicleState {
  constructor() {
    this.x = 0; this.y = 0; this.z = 0; this.yaw = 0;
    this.vx = 0; this.vy = 0; this.vz = 0;        // world velocity
    this.yawRate = 0;
    this.pitch = 0; this.roll = 0;                // visual body angles (rad)
    this.rpm = 850; this.gear = 1; this.speed = 0; // speed m/s (signed forward)
    this.steer = 0; this.throttle = 0; this.brake = 0; this.handbrake = 0;
    this.nitro = 1; this.nitroActive = false;
    this.damage = 0; this.onGround = true; this.drifting = false; this.slip = 0;
    this.wheelAngle = [0, 0, 0, 0]; this.wheelComp = [0, 0, 0, 0]; this.wheelOff = [0, 0, 0, 0]; this.wheelSpin = 0; this.wheelSpinF = 0; this.groundY = 0;
  }
  toJSON() { return { p: [this.x, this.y, this.z], yaw: this.yaw, v: [this.vx, this.vy, this.vz], r: this.yawRate, rpm: this.rpm, g: this.gear, s: this.steer, n: this.nitroActive, d: this.damage }; }
}

export class VehiclePhysics {
  constructor(params = {}, world = null) {
    // (fine: your own car, whose tyres, bumpers and floor meet every edge: Contact.js. low: the low solid things about it)
    this.fine = false; this.low = []; this.edges = []; this.struckAt = []; this.clock = 0; this.hurt = hurtOf({ s: {} });
    this.p = { ...DEFAULT_PARAMS, ...params };
    this.world = world;           // {layout, collision}
    this.s = new VehicleState();
    this.derive();
    // internal
    this.vUp = 0; this.pitchA = 0; this.pitchVel = 0; this.rollA = 0; this.rollVel = 0;   // the body's rise, nose-up and lean
    this.swayP = 0; this.swayPV = 0; this.swayR = 0; this.swayRV = 0;
    this.load = 1; this.grade = 0; this.bank = 0; // weight on the tyres (1 = its own), the road's slope along and across
    this.axPrev = 0; this.ayPrev = 0; this.delta = 0; this.shiftTimer = 0; this.airTime = 0;
    this.rearGripMul = 1; this.reverse = false; this.wheelspin = 0;
    this.events = [];
    this.lastImpact = 0;
    this.setHubs(null); this.setUnder(null);
  }

  // how high its bumpers and its floor are over the road, standing (the model's own, or what's usual)
  setUnder(u) { const p = this.p, g = clamp(p.wheelRadius * 0.5, 0.13, 0.3); this.under = u || { front: { z: p.length / 2 - 0.05, h: g }, rear: { z: -p.length / 2 + 0.05, h: g + 0.03 }, mid: g }; this.clear = Math.max(0.1, Math.min(this.under.front.h, 0.45)); }
  hurtOf() { hurtOf(this); }

  // Where the wheels are: [{ f (metres ahead of the middle), l (to the left) }, ...], front left, front right, rear left,
  // rear right, then any more (a lorry's other axles); two for a motorcycle, front and rear. The model's own, or without
  // one the axles of the catalog. Each carries its share of the weight on a spring as stiff as that share, so that the
  // car stands level on level ground whatever the wheels
  setHubs(hubs) {
    const p = this.p, hw = p.trackWidth / 2;
    this.hubs = (hubs?.length >= 2 ? hubs : p.bike ? [{ f: p.a, l: 0 }, { f: -p.b, l: 0 }] : [{ f: p.a, l: hw }, { f: p.a, l: -hw }, { f: -p.b, l: hw }, { f: -p.b, l: -hw }]).map((h) => ({ f: h.f, l: h.l, share: 0 }));
    const H = this.hubs, n = H.length; this.softW = null;
    let S1 = 0, S2 = 0; for (const h of H) { S1 += h.f; S2 += h.f * h.f; }
    const det = n * S2 - S1 * S1;
    let sum = 0; for (const h of H) { h.share = det > 1e-6 ? Math.max(0.03, (S2 - S1 * h.f) / det) : 1 / n; sum += h.share; }
    let ff = 0, ll = 0; this.fMean = S1 / n; let vf = 0;
    for (const h of H) { h.share /= sum; ff += h.share * h.f * h.f; ll += h.share * h.l * h.l; vf += (h.f - this.fMean) ** 2; }
    this.ff = ff; this.ll = ll; this.varF = vf; this.lMean = H.reduce((a, h) => a + h.l, 0) / n; this.varL = H.reduce((a, h) => a + (h.l - this.lMean) ** 2, 0);
    this.corners = H.map(() => [0, 0]); this.groundH = H.map(() => 0); this.tyreH = null;
    const s = this.s; s.wheelComp = H.map(() => 0); s.wheelOff = H.map(() => 0);
  }

  derive() {
    const p = this.p;
    p.a = p.wheelBase * (1 - p.frontWeight); // CG -> front axle
    p.b = p.wheelBase * p.frontWeight;       // CG -> rear axle
    p.inertia = p.mass * (p.length * p.length + p.width * p.width) / 12 * 1.1;
    p.powerW = p.enginePower * 1000 * p.acceleration;
    // aerodynamic drag chosen so power-limited top speed equals maxSpeed
    p.cd = p.drag > 0 ? p.drag : p.powerW * 0.93 / (p.maxSpeed ** 3);
    p.hx = p.width / 2; p.hz = p.length / 2;
    // the springs: how often a second the body bounces on them, how soon that dies away (a damper's share of what would stop
    // it dead), how far it leans in a corner and dives under the brakes, degrees per g, and how far a wheel can travel up
    // and down. Each kind of vehicle its own (VehicleCatalog's RIDE); better springs from the garage make it stiffer
    const stiffer = p.ride ? p.suspensionStrength / (p.ride.of ?? p.suspensionStrength) : 1, q = p.ride || { hz: p.suspensionStrength * 0.72, zeta: p.suspensionDamping * 0.75, lean: 4.4 * 2.2 / p.suspensionStrength, dive: 3 * 2.2 / p.suspensionStrength };
    p.suspOmega = q.hz * Math.sqrt(stiffer) * Math.PI * 2; p.zeta = Math.min(0.75, q.zeta * 1.3 * Math.sqrt(stiffer));   // (1.3: the wheel's own give, and a damper soft on the way up, take that much)
    p.leanG = q.lean / stiffer * Math.PI / 180 / G; p.diveG = q.dive / stiffer * Math.PI / 180 / G;
    p.bump = q.bump ?? BUMP; p.droop = q.droop ?? DROOP;
    p.pull = PULL[p.engine] || PULL.petrol;
    // how slowly it can go with the engine pulling at its best: what first gear is for (a sports car's is a tall one; an auto's
    // or a loaded bus's is good for a walking pace, and hauls it up a hill or off a soft verge)
    p.crawl = p.lowGear > 1 ? p.lowGear : p.lowGear ? clamp(p.redline * 2 * Math.PI / 60 * p.wheelRadius / (p.gears[0] * p.finalDrive) * 0.75, 2.4, 9) : 9;
  }

  setParams(params) { Object.assign(this.p, params); this.derive(); }

  place(x, z, yaw, y) {
    const s = this.s;
    s.x = x; s.z = z; s.yaw = yaw;
    s.y = y ?? (this.world ? this.world.layout.groundHeight(x, z) : 0);
    s.vx = s.vy = s.vz = 0; s.yawRate = 0; this.vUp = 0; s.speed = 0; s.gear = 1; if (this.rig) this.rig.on = false; s.rig = s.over = s.stuck = false; s.pitch = s.roll = 0;
    this.pitchVel = this.rollVel = this.swayP = this.swayPV = this.swayR = this.swayRV = 0; this.load = 1; this.stuck = null; this.freeing = false; this.tyreH = null; this.edges.length = 0; // (stood on its wheels at the next step)
    s.onGround = true; this.airTime = 0;
    this.down = null; this.lean = 0; this.leanVel = 0;
    // (put down where the map isn't built yet - a saved game far off, a teleport - it stood on whatever was there, the
    // bare hillside or nothing, and dropped onto the road when the road came in: held where it is until it's built)
    this.held = !!this.world?.kerala && y === undefined && !this.world.tileAt?.(x, z)?.ready;
  }

  // Motorcycle crash: the bike goes down on its side (side +1 = falls to its left) and slides to a stop with no
  // control until place() picks it back up.
  crashBike(side) { if (this.p.bike && !this.down) this.down = { side: side >= 0 ? 1 : -1, t: 0 }; }

  // controls: {throttle, brake, steer, handbrake, nitro}
  /** Is any of it no number? Then all such at nought (it is to be put down somewhere: place()). */
  mend() {
    let bad = false; const fix = (o) => { for (const k of Object.keys(o)) { const v = o[k]; if (typeof v === 'number') { if (!Number.isFinite(v)) { o[k] = 0; bad = true; } } else if (Array.isArray(v) && typeof v[0] === 'number') for (let i = 0; i < v.length; i++) if (!Number.isFinite(v[i])) { v[i] = 0; bad = true; } } };
    fix(this); fix(this.s); for (const c of this.corners) fix(c); if (bad) this.tyreH = null; return bad;
  }
  step(dt, c) {
    if (!(dt > 1e-5)) return;   // (two pictures at the same instant, after a stutter: nothing has moved. The springs divided nought by nought, and the car was nowhere)
    const p = this.p, s = this.s;
    if (this.held) {
      if (!this.world.tileAt?.(s.x, s.z)?.ready) { s.vx = s.vz = s.vy = 0; s.yawRate = 0; s.speed = 0; this.vUp = 0; return; }
      this.held = false; s.y = this.world.layout.groundHeight(s.x, s.z); s.onGround = true; this.tyreH = null;
    }
    // (a 4x4 of yours off the road: the off-road simulation has it - offroad/Rig.js - till it's back on it)
    if (this.rigId && this.fine) { const W = this.world?.wild, R = W?.rig(this); if (R) { if (!R.on && W.takes(this)) R.enter(); if (R.on) { this.clock += dt; if (s.hurt && s.damage === 0) { s.hurt = null; hurtOf(this); } R.step(dt, c); this._collide(dt); return; } } }
    if (this.down) { this.down.t += dt; c = NO_CONTROL; }
    s.down = !!this.down;
    this.steerIn = c.steer;
    const sinY = Math.sin(s.yaw), cosY = Math.cos(s.yaw);
    const fx = sinY, fz = cosY, lx = cosY, lz = -sinY;
    let vx = s.vx * fx + s.vz * fz;   // forward
    let vy = s.vx * lx + s.vz * lz;   // left
    let r = s.yawRate;
    const speed = Math.hypot(vx, vy);
    const dmg = s.damage; this.clock += dt;
    if (s.hurt && dmg === 0) { s.hurt = null; hurtOf(this); }   // (mended, wheels and all)
    const hurt = this.hurt;

    // ---------------------------------------------------------------- inputs
    let throttle = c.throttle, brake = c.brake;
    // (not with the handbrake on: brake and handbrake held together at a standstill, the car crept off backwards
    // against its own handbrake. Backing already, the handbrake swings it round as before)
    const parked = c.handbrake > 0 && Math.abs(vx) < 0.8;
    // a motorcycle has no reverse gear: the brake at a standstill holds it. Held on for a good second, with nowhere to go, the rider pushes it back
    // with their feet, at a slow walk, the engine ticking over
    if (p.bike) { this.heldT = brake > 0.5 && Math.abs(vx) < 0.8 && throttle < 0.1 && !parked ? (this.heldT || 0) + dt : 0; if (!this.reverse && this.heldT > 1.1) this.reverse = true; if (this.reverse && !(brake > 0.1)) this.reverse = false; }
    else if (!this.reverse && brake > 0.1 && vx < 0.8 && throttle < 0.1 && !parked) this.reverse = true;
    if (this.reverse && (throttle > 0.1 || vx > 1.5 || parked)) this.reverse = false;
    let driveIn = throttle, brakeIn = brake;
    if (this.reverse) { driveIn = -brake; brakeIn = throttle; }
    if (vx < -0.5 && throttle > 0.1) { brakeIn = throttle; driveIn = 0; }
    s.throttle = p.bike && driveIn < 0 ? 0 : Math.abs(driveIn); s.brake = p.bike && driveIn < 0 ? 0 : brakeIn; s.handbrake = c.handbrake;
    // vehicle character from its weight: light sports cars bite and turn in quickly, big SUVs / vans / trucks / buses
    // build brake pressure and steering slowly
    const heft = p.bike ? 1 : clamp(Math.pow(1500 / p.mass, 0.3), 0.55, 1.25);
    const brakeRate = p.bike ? 9 : clamp(9 - (p.mass - 1200) / 1200, 2.5, 9);
    this.brakeS = approach(this.brakeS ?? 0, brakeIn, dt * (brakeIn > (this.brakeS ?? 0) ? brakeRate : brakeRate * 1.6));

    // speed-sensitive steering, extra lock allowed while drifting for counter-steer
    const beta = Math.atan2(vy, Math.max(Math.abs(vx), 0.5));
    const slipAngle = Math.abs(beta);
    // speed-sensitive lock: full lock only at parking speeds, progressively less at speed
    const speedK = clamp(speed / (p.bike ? 32 : 55), 0, 1);
    // bikes steer by leaning at speed: the bars barely turn, arcs widen as the speed builds (GTA-like)
    let maxLock = p.steeringAngle * lerp(1, p.bike ? 0.16 : 0.34, speedK * (2 - speedK));
    if (this.driftMode) maxLock *= 1 + clamp(slipAngle * 1.1, 0, 0.7); // room to counter-steer a slide
    const targetDelta = -c.steer * maxLock + hurt.pull * clamp(vx / 8, -1, 1);   // (a burst tyre pulls to its side)
    // steering rack speed: quick when parking, calmer at speed (prevents twitchy yaw overshoot)
    this.delta = approach(this.delta, targetDelta, lerp(3.4, 0.9, speedK) * heft * dt);
    const delta = this.delta;
    s.steer = c.steer;

    // ---------------------------------------------------------------- nitrous
    const wantNitro = c.nitro && s.nitro > 0.02 && driveIn > 0.1 && !this.reverse;
    s.nitroActive = wantNitro;
    if (wantNitro) s.nitro = Math.max(0, s.nitro - dt / p.nitroCapacity);

    // ---------------------------------------------------------------- loads
    const L = p.wheelBase, m = p.mass;
    const down = p.downforce * speed * speed;
    const transfer = m * this.axPrev * p.cgHeight / L;
    let Fzf = m * G * p.frontWeight - transfer + down * 0.45;
    let Fzr = m * G * (1 - p.frontWeight) + transfer + down * 0.55;
    Fzf = Math.max(Fzf, 200); Fzr = Math.max(Fzr, 200);
    // light over a crest, heavy in a dip: the tyres hold as much as the springs press on them
    const ld = clamp(this.load, 0.25, 1.3); Fzf *= ld; Fzr *= ld;
    if (!s.onGround) { Fzf = 0; Fzr = 0; }

    // ---------------------------------------------------------------- engine & gearbox
    const R = p.wheelRadius;
    const gears = p.gears;
    const ratio = () => gears[s.gear - 1] * p.finalDrive;
    const wheelRpm = Math.abs(vx) / R * 60 / (2 * Math.PI);
    if (this.reverse) s.gear = 1;
    if (this.shiftTimer > 0) this.shiftTimer -= dt;
    else if (!this.reverse && s.onGround) {
      const rpmNow = wheelRpm * ratio();
      // (gently, the next gear goes in early; off the pedal it stays in gear and the revs fall; foot down again, it changes down. It
      // held the engine between 65 and 93 % of its red line whatever the pedal did: every car, always, at one high note)
      // shiftTime/shiftFill: manual ~0.3 s with the drive cut; dual-clutch ~0.08 s with torque fill
      if (rpmNow > p.redline * (0.36 + 0.57 * clamp((driveIn - 0.2) / 0.65, 0, 1)) && s.gear < gears.length && driveIn > 0.05) { s.gear++; this.shiftTimer = p.shiftTime ?? 0.22; this.events.push({ type: 'gearUp' }); }
      else if (s.gear > 1 && wheelRpm * gears[s.gear - 2] * p.finalDrive < p.redline * (0.26 + 0.46 * clamp((Math.abs(driveIn) - 0.45) / 0.4, 0, 1))) { s.gear--; this.shiftTimer = Math.min(0.12, p.shiftTime ?? 0.12); this.events.push({ type: 'gearDown' }); }
    }
    let targetRpm = wheelRpm * ratio();
    // clutch slip at launch / wheelspin keeps revs up
    const launch = Math.max(0, 1 - Math.abs(vx) / 8) * (p.bike ? Math.max(0, driveIn) : Math.abs(driveIn));
    targetRpm = Math.max(targetRpm, p.idle + launch * p.redline * 0.55 + this.wheelspin * 1800);
    if (!s.onGround) targetRpm = lerp(s.rpm, p.idle + Math.abs(driveIn) * p.redline, 0.08);
    if (this.shiftTimer > Math.min(0.08, (p.shiftTime ?? 0.22) * 0.4)) targetRpm *= 0.97;
    s.rpm = clamp(lerp(s.rpm, targetRpm, 1 - Math.exp(-dt * (this.shiftTimer > 0 && (p.shiftTime ?? 0.22) > 0.15 ? 9 : 18))), p.idle * 0.9, p.redline * 1.02);
    // torque curve shape (normalized)
    const x = s.rpm / p.redline;
    const curve = p.pull(x);
    let power = p.powerW * curve * (1 - dmg * 0.06 * clamp(p.powerW / p.mass / 60, 0, 1)) * (wantNitro ? 1 + p.nitroPower : 1);
    let Fdrive = 0;
    if (s.onGround) {
      // (uphill in a lower gear: more pull at a crawl, or a loaded bus stood still on a steep road)
      if (driveIn > 0) Fdrive = driveIn * power / Math.max(Math.abs(vx), Math.min(p.crawl, 9 - 6 * clamp((this.grade - 0.02) / 0.1, 0, 1)));
      else if (driveIn < 0 && p.bike) Fdrive = driveIn * m * 0.7 * clamp((vx + 0.6) / 0.25, 0, 1); // (pushed back with the feet: 2 km/h)
      else if (driveIn < 0) Fdrive = driveIn * power * 0.45 / Math.max(Math.abs(vx), 6) * clamp((vx + 10.5) / 2, 0, 1); // reverse tops out ~36 km/h
      if (this.shiftTimer > 0) Fdrive *= p.shiftFill ?? 0.25;
      Fdrive = clamp(Fdrive, -m * G * 0.95, m * G * (p.launchG ?? 0.95) * (wantNitro ? 1.15 : 1));
    }
    // engine braking + rolling resistance + aero drag
    const moving = Math.abs(vx) > 0.05 ? sign(vx) : 0;
    let Fresist = -p.cd * vx * Math.abs(vx) - (0.013 * G + hurt.drag * Math.min(1, Math.abs(vx) / 2)) * m * moving;
    if (driveIn === 0 && s.onGround) Fresist -= moving * m * 0.9 * (s.rpm / p.redline);
    // grass, dirt and rock: soft ground drags hard at speed (roughly 130-150 km/h flat out) and grips less
    const off = s.onGround && !p.bike && this.world?.layout?.offRoad?.(s.x, s.z);
    this.offRoadK = approach(this.offRoadK ?? 0, off ? 1 : 0, dt * 4);
    if (this.offRoadK > 0) Fresist -= moving * m * this.offRoadK * (0.7 + 0.5 * Math.min(1, Math.abs(vx) / 8) + 0.0032 * vx * vx);
    // what each wheel runs on, one of them looked up at a time: for the dust, the mud and the tracks (Grime.js, Ground.js)
    { const Y = this.world?.layout, S = this.softW ||= this.hubs.map(() => 0), i = this.softI = ((this.softI ?? 0) + 1) % S.length; if (Y?.soilAt || Y?.offRoad) { const c = this.corners[i]; S[i] = !s.onGround ? 0 : Y.soilAt ? Y.soilAt(c[0], c[1]) : Y.offRoad(c[0], c[1]) ? 1 : 0; } let q = 0; for (let j = 0; j < S.length; j++) q += S[j]; s.soft = q / S.length; }
    // brakes
    let Fbrake = 0;
    if (s.onGround && this.brakeS > 0.001) Fbrake = -moving * this.brakeS * p.brakingForce;
    const hb = c.handbrake > 0 && s.onGround;
    if (hb) Fbrake += -moving * p.brakingForce * 0.35;
    // distribute: brake 65/35, drive by layout
    const awd = p.drive === 'AWD';
    let Fxf = Fbrake * (hb ? 0.3 : 0.65) + (awd ? Fdrive * 0.4 : 0);
    let Fxr = Fbrake * (hb ? 0.7 : 0.35) + (awd ? Fdrive * 0.6 : Fdrive);

    // ---------------------------------------------------------------- lateral tire forces
    this.rearGripMul = approach(this.rearGripMul, hb ? p.driftGrip : 1, dt * (hb ? 6 : 1.6));
    // wet roads (monsoon): less grip, more so on two wheels
    const wet = this.world?.wet || 0;
    const mu = p.grip * (1 - dmg * 0.04) * (1 - 0.15 * (this.offRoadK ?? 0)) * (1 - wet * (p.bike ? 0.24 : 0.17));
    // nose-heavy cars (FWD hatchbacks, SUVs, vans) push wide; tail-heavy ones turn in eagerly
    const understeer = p.bike ? 0 : clamp((p.frontWeight - 0.5) * 0.8, -0.05, 0.12);
    const muF = mu * 1.02 * (1 - understeer) * hurt.front, muR = mu * this.rearGripMul * hurt.rear;
    let Fyf = 0, Fyr = 0;
    const vxa = Math.max(Math.abs(vx), 1.0);
    // (the steer angle as the floored speed sees it: rolling round at full lock below 1 m/s read as the front tyres
    // sliding sideways, a brake - a lorry crawling round a tight corner stopped dead on the throttle)
    const dEff = Math.atan2(Math.abs(vx) * Math.tan(delta), vxa);
    const af = Math.atan2(vy + p.a * r, vxa) - dEff * sign(vx || 1);
    const ar = Math.atan2(vy - p.b * r, vxa);
    const tire = (alpha) => Math.sin(1.45 * Math.atan(11 * alpha));
    // friction circle on the rear: wheelspin under power (power oversteer)
    const maxR = muR * Fzr, maxF = muF * Fzf;
    this.wheelspin = 0;
    if (Math.abs(Fxr) > maxR * 0.95) { this.wheelspin = clamp((Math.abs(Fxr) - maxR * 0.95) / maxR, 0, 1); Fxr = sign(Fxr) * maxR * 0.95; }
    if (Math.abs(Fxf) > maxF * 0.95) Fxf = sign(Fxf) * maxF * 0.95;
    const latR = Math.sqrt(Math.max(0, maxR * maxR - (Fxr * p.powerOversteer) ** 2 * 0.85));
    const latF = Math.sqrt(Math.max(0, maxF * maxF - Fxf * Fxf * 0.6));
    Fyf = -tire(af) * Math.max(latF, maxF * 0.3);
    Fyr = -tire(ar) * Math.max(latR, maxR * 0.35);

    // ---------------------------------------------------------------- integrate planar dynamics
    const cosD = Math.cos(delta), sinD = Math.sin(delta);
    let ax = (Fxf * cosD - Fyf * sinD + Fxr + Fresist) / m;
    let ay = (Fxf * sinD + Fyf * cosD + Fyr) / m;
    // the pull of a hill, along the road and across it (stopped, or nearly, with nothing pressed it is held: nobody
    // leaves a car to roll away)
    if (s.onGround && !(this.down)) {
      const still = driveIn === 0 && Math.abs(vx) < 0.5;
      if (!still) ax -= G * Math.sin(this.grade);
      ay -= G * Math.sin(this.bank) * clamp((Math.abs(vx) - 1.5) / 4, 0, 1);
    }
    let rdot = (p.a * (Fyf * cosD + Fxf * sinD) - p.b * Fyr) / p.inertia;

    // --- stability control (grip mode): never rotate faster than the tires can carry the car,
    // and pull the nose back toward the direction of travel when the rear starts to step out.
    const vAbs = Math.max(speed, 0.1);
    if (s.onGround && !this.driftMode && !hb && speed > 5) {
      const po = p.powerOversteer || 1;
      const rGrip = (mu * G * 0.97) / vAbs;
      const rKin = clamp(vx * Math.tan(delta) / L, -rGrip, rGrip);
      // (GTA-like: the car may rotate a little past the kinematic line and the rear may step out a few
      // degrees before the assist catches it, so turns carve and settle instead of running on rails)
      const give = p.bike ? 1.02 : 1.05; // bikes turn by lean: keep their yaw tight
      const over = Math.abs(r) > Math.abs(rKin) * give;
      if (over) rdot += (rKin * give - r) * (p.bike ? 24 : 16);
      // slip correction (weaker on power-oversteer cars under throttle so muscle cars can slide)
      const allow = 0.09 + (driveIn > 0.6 ? 0.9 * (po - 1) : 0);
      if (slipAngle > allow) rdot += beta * (7 / po) * clamp(speed / 20, 0.3, 1);
    }
    const betaOld = Math.atan2(vy, Math.max(Math.abs(vx), 0.5));
    const vOld = Math.hypot(vx, vy);
    // integrate (local frame with centripetal terms)
    // (the frame turns under it: turned exactly. Added on bit by bit, a car in a fast spin at twenty frames a second gained speed at every step, and shot off)
    r = clamp(r, -9, 9); { const a = r * dt, c0 = Math.cos(a), s0 = Math.sin(a), u = vx + ax * dt, w = vy + ay * dt; vx = u * c0 + w * s0; vy = w * c0 - u * s0; }
    r += rdot * dt;
    // low-speed: blend to kinematic steering to avoid numeric jitter
    const k = clamp((Math.abs(vx) - 0.8) / 4, 0, 1);
    if (s.onGround) {
      const rKin = vx * Math.tan(delta) / L;
      r = lerp(rKin, r, k);
      // (sideways at what rolling round that turn takes - the body's centre swings out about the rear axle - not
      // nothing: held at nothing, both axles slid and the front tyres braked the car at full lock)
      const vyKin = p.b * r;
      vy = lerp(vyKin + (vy - vyKin) * 0.85, vy, k);
      if (Math.abs(vx) < 0.15 && driveIn === 0) { vx *= 0.9; }
      // motorcycles turn by leaning: above walking pace the turn rate is what the lean supports
      // (ay = g tan(lean)), so the bike tips in first and then carves, and it does not slide sideways
      if (p.bike && !this.down) {
        const kL = clamp((vx - 3) / 6, 0, 1);
        if (kL > 0) {
          r = lerp(r, -G * Math.tan(this.lean || 0) / Math.max(vx, 3), kL);
          vy = lerp(vy, 0, kL * clamp(dt * 10, 0, 1));
        }
      }
    } else {
      r *= 1 - dt * 0.8; // air: keep rotation, slowly damp
    }

    // --- arcade drift controller ---
    // The physics decides where the car travels; the driver controls the slip angle (nose vs.
    // travel direction). Steering into the slide builds angle, neutral lets it decay, counter-steer
    // straightens the car quickly. Throttle holds the slide, lifting ends it.
    if (s.onGround && vx > 0) {
      const spd = Math.hypot(vx, vy);
      const betaNew = Math.atan2(vy, vx);
      if (!this.driftMode) {
        const hbEntry = hb && spd > 9 && (Math.abs(c.steer) > 0.2 || Math.abs(betaNew) > 0.06);
        const powerEntry = Math.abs(betaNew) > 0.3 && spd > 9 && driveIn > 0.6;
        if (hbEntry || powerEntry) { this.driftMode = true; this.driftAngle = Math.max(Math.abs(betaNew), hbEntry ? 0.25 : 0.3); }
      }
      if (this.driftMode) {
        let dir = Math.sign(betaNew) || -Math.sign(c.steer) || 1;
        if (Math.abs(betaNew) < 0.05 && Math.abs(c.steer) > 0.2) dir = Math.sign(c.steer); // handbrake flick
        const into = c.steer * dir;
        let a = this.driftAngle ?? 0.3;
        const throttleHold = Math.max(0, driveIn);
        const maxA = p.maxDrift ?? 0.85; // bikes only back it in a little
        // handbrake: a controlled flick (~17-24 degrees), not a spin; it builds gently and stops growing
        if (hb) a = approach(a, Math.min(0.3 + 0.12 * Math.abs(c.steer), maxA), dt * 1.1);
        else if (into > 0.15) a = approach(a, 0.34 + 0.24 * into, dt * (0.9 + into));
        else if (into < -0.15) a = approach(a, 0, dt * (0.9 + 1.6 * -into));
        else a = approach(a, throttleHold > 0.5 ? 0.18 : 0, dt * (throttleHold > 0.5 ? 0.25 : 0.7));
        if (driveIn < 0.1 && !hb) a = approach(a, 0, dt * 1.0);
        this.driftAngle = a = clamp(a, 0, Math.min(maxA, 0.6));
        const bt = a * dir;
        const assist = clamp(0.85 * p.driftAssist, 0, 1);
        const rate = hb ? 2.4 : 2.6;
        const betaCtl = betaOld + (bt - betaOld) * (1 - Math.exp(-dt * rate));
        let bb = clamp(lerp(betaNew, betaCtl, assist), -0.9, 0.9);
        // extra path curvature while sliding so drifts can take city corners
        const turnAssist = (0.18 + 0.42 * Math.max(0, into) + (hb ? 0.08 : 0)) * clamp(spd / 18, 0, 1) * p.driftAssist;
        const headV = s.yaw + r * dt + betaNew - dir * turnAssist * dt;
        r = (headV - bb - s.yaw) / dt;
        // keep momentum while sliding on throttle (arcade)
        let sp2 = spd;
        const maxLoss = (hb ? 3.5 : driveIn > 0.1 ? 0.8 : 4) * dt;
        if (sp2 < vOld - maxLoss) sp2 = vOld - maxLoss;
        vx = sp2 * Math.cos(bb); vy = sp2 * Math.sin(bb);
        if ((Math.abs(bb) < 0.06 && a < 0.08 && !hb) || spd < 5) { this.driftMode = false; this.driftAngle = 0; }
      }
    } else this.driftMode = false;
    s.drifting = this.driftMode && Math.abs(Math.atan2(vy, Math.max(vx, 0.5))) > 0.12;
    this.axPrev = lerp(this.axPrev, clamp(ax, -14, 12), 0.2);
    this.ayPrev = lerp(this.ayPrev, clamp(ay, -14, 14), 0.2);

    // a downed bike scrapes along on its side: hard friction, it spins down slowly
    if (this.down && s.onGround) {
      const sp = Math.hypot(vx, vy), dec = Math.min(sp, 7.5 * dt);
      if (sp > 1e-4) { vx -= vx / sp * dec; vy -= vy / sp * dec; }
      r *= Math.exp(-dt * 1.5);
      this.driftMode = false;
    }
    // back to world
    s.yawRate = r;
    s.yaw += r * dt;
    const sn = Math.sin(s.yaw), cs = Math.cos(s.yaw);
    s.vx = vx * sn + vy * cs;
    s.vz = vx * cs - vy * sn;
    s.x += s.vx * dt;
    s.z += s.vz * dt;
    s.speed = vx;
    s.slip = slipAngle;

    // ---------------------------------------------------------------- vertical / suspension
    this.goes = c.throttle > 0.4 ? 1 : c.brake > 0.4 ? -1 : 0;
    this._vertical(dt, sn, cs);

    // ---------------------------------------------------------------- wheels (visual)
    // (the front wheels roll with the road; the driven back ones spin up under power, and the handbrake holds them)
    const wheelSpeed = vx / R + (this.wheelspin * 25 + (hb ? -vx / R * 0.9 : 0)) * (s.onGround ? 1 : 0);
    s.wheelSpin += (s.onGround ? wheelSpeed : lerp(0, wheelSpeed, 0.98)) * dt;
    s.wheelSpinF = (s.wheelSpinF ?? s.wheelSpin) + (vx / R + (p.drive === 'FWD' || awd ? this.wheelspin * 25 * (s.onGround ? 1 : 0) : 0)) * dt;
    s.wheelSteer = delta;
    this.lastWheelspin = this.wheelspin;

    // ---------------------------------------------------------------- collisions
    if (this.world) this._collide(dt);
  }

  // The body on its wheels. Each tyre follows the ground under it; between tyre and body a spring (as stiff as the weight
  // it carries, `suspOmega` the body's own rate of bounce), a damper, a stop at each end of its travel. A wheel whose
  // spring has run out carries nothing and hangs; with all of them hanging the car flies. The body's rise, its nose-up and
  // its lean are what those forces, and braking, power and cornering, make of it
  _vertical(dt, sn, cs) {
    const p = this.p, s = this.s, H = this.hubs, n = H.length, gh = this.groundH, layout = this.world?.layout;
    let mean = 0, pf = 0, rl = 0;
    if (this.fine && this.world?.collision) { const e = p.length / 2 + 0.8, low = this.low; low.length = 0; for (const c of this.world.collision.query(s.x - e, s.z - e, s.x + e, s.z + e, LOW)) if (c.h < s.y + this.clear + 0.07 && c.h > s.y - 0.6 && c.kind !== 'pole' && c.kind !== 'none' && !c.broken && !c.off) low.push(c); }
    for (let i = 0; i < n; i++) {
      const h = H[i], c = this.corners[i];
      c[0] = s.x + sn * h.f + cs * h.l; c[1] = s.z + cs * h.f - sn * h.l;
      const g = gh[i] = !layout ? 0 : this.fine ? meetEdge(this, i, c[0], c[1], sn, cs, dt) : layout.tyreY ? layout.tyreY(c[0], c[1], s.y) : layout.groundHeight(c[0], c[1], s.y);
      mean += g / n; pf += g * (h.f - this.fMean); rl += g * (h.l - this.lMean);
    }
    // the ground the wheels stand on, as a plane: its slope along and across, its height under the middle. (Across, about the middle of
    // the wheels, not of the model: in 21 models those aren't the same, by 3.4 cm in the KSRTC bus's, and that times the height over the
    // sea, 21 m in Kannur, had it set down leaning 27 degrees with its body 31 cm up, each time one came near)
    const tp = clamp(pf / this.varF, -0.7, 0.7), tr = this.varL > 1e-4 ? clamp(rl / this.varL, -0.6, 0.6) : 0, hg = mean - tp * this.fMean - tr * this.lMean;
    const w = p.suspOmega, w2 = w * w;
    if (!this.tyreH) { // just put down: standing on its wheels, at rest
      this.tyreH = gh.slice(); s.y = Math.abs(s.y - hg) < 1.5 ? hg : s.y; this.pitchA = Math.atan(tp); this.rollA = Math.atan(tr); this.vUp = this.pitchVel = this.rollVel = 0; this.load = 1;
    }
    this.grade += (Math.atan(tp) - this.grade) * Math.min(1, dt * 10); this.bank += (Math.atan(tr) - this.bank) * Math.min(1, dt * 10);
    // (nose and lean rock a little quicker than the whole body bounces, as on real cars, and are held a little better)
    const kp = w2 * 1.3, cp = 2 * Math.min(0.7, p.zeta * 1.25) * Math.sqrt(kp), z = 2 * p.zeta * w, BUMPS = p.bump, HANG = p.droop;
    const sP = Math.sin(this.pitchA), cP = Math.cos(this.pitchA), sR = Math.sin(this.rollA), cR = Math.cos(this.rollA), TH = this.tyreH;
    const smooth = 1 - Math.exp(-dt * 55), wasGround = s.onGround;
    let F = 0, Tp = 0, Tr = 0, touching = 0, deep = 0, vg = 0, hard = false;
    for (let i = 0; i < n; i++) {
      const h = H[i];
      // (a tyre rolls over a sharp edge, it is not thrown up it in an instant)
      const was = TH[i], d = gh[i] - was; TH[i] = Math.abs(d) > 1 ? gh[i] : this.fine ? Math.max(was + d * smooth, gh[i] - SQUASH) : was + d * smooth;
      const up = clamp((TH[i] - was) / dt, -7, 7), body = s.y + h.f * sP + h.l * sR, x = TH[i] - body;
      s.wheelComp[i] = x; vg += up * h.share;
      if (TH[i] - body > deep) deep = TH[i] - body;
      if (this.fine && x > BUMPS + TOP) hard = true;
      if (x < -HANG) continue;                                  // (hanging: the road is further down than it reaches)
      touching++;
      const v = up - (this.vUp + h.f * cP * this.pitchVel + h.l * cR * this.rollVel);
      // (a damper holds the spring back harder than the wheel: soft on the way up, so a bump is swallowed, firm on the way out)
      let a = G + w2 * x + z * (v > 0 ? v * 0.72 / (1 + v * 0.45) : v * 1.28);
      if (x > BUMPS) a += (x - BUMPS) * (w2 * 5 + (x - BUMPS) * 3000);                    // on the bump stop
      if (a <= 0) continue;                                      // (a tyre can't pull the car down)
      a *= h.share; F += a; Tp += a * h.f; Tr += a * h.l;
    }
    // the bumpers: over a crest, or where a slope steepens, the nose or tail would dig into the road. They scrape and ride over
    if (layout && !p.bike && !this.fine) for (let k = 0; k < 2; k++) {
      const f = (k ? -1 : 1) * (p.length / 2 - 0.1), x = layout.groundHeight(s.x + sn * f, s.z + cs * f, s.y) - 0.16 - (s.y + f * sP);
      if (x > 0 && x < 1) {
        const a = Math.max(0, w2 * 4 * x - z * 0.6 * (this.vUp + f * this.pitchVel));
        F += a; Tp += a * f * 0.6; touching++;   // (resting on it, its wheels still have some hold: it can get itself off)
      }
    }
    s.onGround = touching > 0;
    this.load += ((s.onGround ? F / G : 0) - this.load) * (1 - Math.exp(-dt * 14));
    if (s.onGround && !wasGround) {
      const impact = vg - this.vUp;
      if (impact > 2.5) this.events.push({ type: 'landing', intensity: clamp(impact / 12, 0, 1) });
      this.airTime = 0;
    } else if (!s.onGround) this.airTime += dt;
    this.vUp += (F - (F < 0.5 ? G * (this.gravK ?? 1) : G)) * dt;   // (gravK: as light as on the moon, a cheat; only in the air)
    if (this.vUp > 13) this.vUp = 13;   // (nothing throws a car up faster than that: pushed out from deep in the ground it flew over the houses)
    s.y += this.vUp * dt;
    // (the last of the travel is metal: the body never goes down onto its wheels further than this)
    if (deep > CRUSH) { s.y += deep - CRUSH; if (this.vUp < Math.min(vg, 1)) this.vUp = Math.min(vg, 1); }
    // (your own car: the corner whose wheel is at the end of its travel goes up with it, and doesn't go down onto it)
    if (hard) for (let i = 0; i < n; i++) { const h = H[i], over = TH[i] - (s.y + h.f * Math.sin(this.pitchA) + h.l * Math.sin(this.rollA)) - BUMPS - TOP; if (over > 0) { liftCorner(this, h.f, h.l, over); if (this.vUp < 0.6) this.vUp = Math.min(0.6, this.vUp + over * 12); } }
    // nose up and lean: the springs' own turning force (their arm chosen so the body rocks at the rate the car was tuned to)
    const Ip = w2 * this.ff / kp, Ir = this.ll > 1e-4 ? w2 * this.ll / kp : 0, own = z * kp / w2;   // (own: the dampers' share of the damping)
    let aP = Tp / Ip, aR = Ir ? Tr / Ir : 0;
    if (s.onGround) { aP -= Math.max(0, cp - own) * this.pitchVel; aR -= Math.max(0, cp - own) * this.rollVel; }
    else {
      // in the air it keeps its attitude, the nose eased a little toward the way it flies
      const want = clamp(Math.atan2(this.vUp, Math.max(Math.hypot(s.vx, s.vz), 5)) * 0.6, -0.4, 0.4);
      aP = (want - this.pitchA) * 5 - this.pitchVel * 2.5; aR = -this.rollVel * 1.2;
    }
    this.pitchVel = clamp(this.pitchVel + aP * dt, -4, 4); this.rollVel = clamp(this.rollVel + aR * dt, -4, 4);
    this.pitchA = clamp(this.pitchA + this.pitchVel * dt, -0.75, 0.75); this.rollA = clamp(this.rollA + this.rollVel * dt, -0.6, 0.6);
    // and on top of it the sway the driver makes: squat and dive with the pedals, roll in the corners
    const pitchT = s.onGround ? clamp(this.axPrev * p.diveG, -0.085, 0.07) : 0, rollT = s.onGround ? clamp(this.ayPrev * p.leanG, -0.13, 0.13) : 0;
    this.swayPV += (kp * (pitchT - this.swayP) - cp * this.swayPV) * dt; this.swayP = clamp(this.swayP + this.swayPV * dt, -0.25, 0.25);
    this.swayRV += (kp * (rollT - this.swayR) - cp * this.swayRV) * dt; this.swayR = clamp(this.swayR + this.swayRV * dt, -0.25, 0.25);
    if (p.bike) this._bikeAttitude(dt); else { s.pitch = this.pitchA + this.swayP; s.roll = this.rollA + this.swayR; }
    // where each wheel is drawn, above or below its place in a car standing level at s.y: on the ground under it, or
    // hanging at the end of its spring
    const qP = Math.sin(p.bike ? this.pitchA + this.swayP * 0.5 : s.pitch), qR = p.bike ? 0 : Math.sin(s.roll);
    // (as the tyre has it, not the bare ground under it, and never further up than its spring goes: at an edge it jumped up into the wing)
    for (let i = 0; i < n; i++) { const b = H[i].f * qP + H[i].l * qR; s.wheelOff[i] = clamp(TH[i] - s.y, b - HANG, b + BUMPS + TOP); }
    s.sway = p.bike ? 0 : this.swayR;
    if (this.fine && layout && !p.bike) { bodywork(this, dt, sn, cs); unstick(this, dt, (this.goes ?? 0)); }
    s.groundY = hg;
  }

  // Motorcycles: lean into the turn (tan(lean) = lateral g) instead of rolling out, wheelie when the
  // drive force would lift the front (a > g * rear-lever / cg height), stoppie under very hard braking.
  _bikeAttitude(dt) {
    const p = this.p, s = this.s;
    // lean = lateral g, plus the rider tipping it in on the steering input (counter-steer) so the bike
    // leans the moment you steer and then carves, like GTA; nearly upright at walking pace
    // lean = what the turn needs (tan(lean) = lateral g) plus a little anticipation on the bars, so the
    // bike tips in as you steer and then carves; nearly upright at walking pace
    // Above walking pace the rider leans the bike to the angle asked for by the steering (up to what the tyres can
    // hold, ~48 degrees) and the turn follows the lean (step()); at walking pace the bars steer and the lean is just the
    // lateral g. The roll is a damped spring that gets slower at high speed (gyroscopic wheels).
    const v = Math.abs(s.speed);
    const kS = clamp((v - 3) / 6, 0, 1);
    const maxL = (p.maxLean ?? 0.84) * Math.pow(clamp((v - 2) / 10, 0, 1), 0.8);
    let leanT = s.onGround ? lerp(-Math.atan(this.ayPrev / G), clamp(this.steerIn || 0, -1, 1) * maxL, kS) : this.lean ?? 0;
    // (over in about three quarters of a second, as a rider brings a real one over: at once, it threw itself on its side at every touch of the keys. Up again
    // a little quicker, and a heavy one slower than a light one)
    const up = Math.abs(leanT) < Math.abs(this.lean || 0); let kSpring = (up ? 30 : 21) * clamp(1.2 - v / 90, 0.65, 1.1) * clamp(Math.pow(230 / p.mass, 0.35), 0.8, 1.15), lim = p.maxLean ?? 0.84;
    if (this.down) { leanT = this.down.side * 1.42; kSpring = 30; lim = 1.45; } // falls over onto its side
    this.leanVel = (this.leanVel || 0) + (kSpring * (clamp(leanT, -lim, lim) - (this.lean || 0)) - 2 * 0.85 * Math.sqrt(kSpring) * (this.leanVel || 0)) * dt;
    if (!this.down) this.leanVel = clamp(this.leanVel, -1.9, 1.9);   // (at most some 110 degrees a second, from one side right over to the other)
    this.lean = (this.lean || 0) + this.leanVel * dt;
    if (this.down && Math.abs(this.lean) > 1.42) { this.lean = Math.sign(this.lean) * 1.42; this.leanVel = 0; }
    const wheelieG = G * p.wheelBase * (1 - p.frontWeight) / p.cgHeight * 0.62;
    const lift = s.onGround ? (this.axPrev > wheelieG ? clamp((this.axPrev - wheelieG) * 0.12, 0, 0.42) : this.axPrev < -G * 0.95 ? clamp((this.axPrev + G * 0.95) * 0.05, -0.16, 0) : 0) : 0;
    this.wheelie = approach(this.wheelie || 0, lift, dt * (lift > (this.wheelie || 0) ? 0.9 : 1.6));
    s.pitch = this.pitchA + this.swayP * 0.5 + this.wheelie;
    s.roll = this.lean;
    s.wheelie = this.wheelie;
  }

  // full: its whole size and a hand's breadth (for those that only ever pass each other: a few centimetres less, a long lorry's end stood in the next one's)
  obb(full = false) {
    const s = this.s, p = this.p;
    // (a bike leant over, or down on its side, with its rider: it reaches that much further to that side. By its width alone it lay in the wall it had hit)
    if (p.bike) { const l = Math.sin(this.lean || 0), top = 1.15, h = this.down ? 0.95 : top, w = p.hx * 0.8, a = Math.min(-w, -l * h), b = Math.max(w, -l * h), m = (a + b) / 2, c = Math.cos(s.yaw), n = Math.sin(s.yaw); return { cx: s.x + c * m, cz: s.z - n * m, hx: (b - a) / 2, hz: p.hz * 0.97, cos: c, sin: n }; }
    return { cx: s.x, cz: s.z, hx: full ? p.hx + 0.05 : p.hx * 0.96, hz: full ? p.hz + 0.05 : p.hz * 0.97, cos: Math.cos(s.yaw), sin: Math.sin(s.yaw) };
  }

  _collide() {
    const s = this.s, p = this.p;
    const box = this.obb();
    const ext = p.hz + 1;
    const list = this.world.collision.query(s.x - ext, s.z - ext, s.x + ext, s.z + ext, TMP);
    for (const c of list) {
      if (c.kind === 'none' || c.broken) continue;
      if (c.h < s.y + (this.fine ? this.clear + 0.07 : 0.25) && c.kind !== 'pole') continue; // drove over it (e.g. low barriers when airborne)
      const hit = obbOverlap(box, c);
      if (!hit) continue;
      if (c.breakable && this._tryBreak(c, hit, box)) continue;
      this.resolveStatic(hit, c.kind, box);
      box.cx = s.x; box.cz = s.z;
    }
  }

  // Breakaway street furniture: lamp posts snap above ~18 km/h (a speed penalty and a nudge instead
  // of a dead stop); small clutter is always knocked away. Returns false to collide as solid.
  _tryBreak(c, hit, box) {
    const s = this.s;
    const sp = Math.hypot(s.vx, s.vz);
    const vn = -(s.vx * hit.nx + s.vz * hit.nz); // closing speed along the contact normal
    const small = c.kind === 'small';
    if (small ? sp < 1.2 : vn < 5) return false;
    c.broken = true;
    const loss = small ? Math.min(sp * 0.08, 0.7) : Math.min(sp * 0.22, 3.2);
    const k = (sp - loss) / sp;
    s.vx *= k; s.vz *= k;
    if (!small) {
      // off-center hits twist the car a little
      const [cx, cz] = contactPoint(box, hit.nx, hit.nz);
      const torque = ((cz - s.z) * hit.nx - (cx - s.x) * hit.nz) * vn;
      s.yawRate += clamp(torque * 0.02, -0.5, 0.5);
      s.damage = clamp(s.damage + 0.01, 0, 1);
    }
    this.events.push({ type: 'break', kind: c.kind, speed: sp });
    this.world.breakCollider?.(c, s.vx, s.vz, sp);
    return true;
  }

  resolveStatic(hit, kind, box) {
    const s = this.s, p = this.p;
    const { nx, nz, depth } = hit;
    s.x += nx * depth; s.z += nz * depth;
    const vn = s.vx * nx + s.vz * nz;
    if (vn >= 0) return;
    const e = kind === 'pole' || kind === 'tree' ? 0.08 : 0.12;
    // tangential friction scrubs speed on glancing hits (grazing a wall keeps most of the speed)
    const tx = -nz, tz = nx;
    const vt = s.vx * tx + s.vz * tz;
    const glance = Math.abs(vt) / (Math.abs(vn) + Math.abs(vt) + 1e-3);
    // Coulomb friction: tangential loss proportional to the normal impulse, so a hard hit scrubs a
    // lot while scraping along a wall (tiny repeated contacts) keeps most of the speed
    const muWall = kind === 'pole' || kind === 'tree' ? 0.5 : 0.22;
    const vtNew = vt - Math.sign(vt) * Math.min(Math.abs(vt), muWall * -vn * (1 + e));
    s.vx = tx * vtNew - nx * vn * e;
    s.vz = tz * vtNew - nz * vn * e;
    // glancing hits steer the car along the wall instead of leaving it nosed into it
    if (glance > 0.55 && Math.abs(vt) > 3) {
      const along = Math.atan2(tx * Math.sign(vt), tz * Math.sign(vt));
      let d = along - s.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
      if (Math.abs(d) < 1.2) s.yawRate = lerp(s.yawRate, d * 5, 0.5 * glance);
    }
    // spin from off-center impact
    const [cx, cz] = contactPoint(box, nx, nz);
    const rx = cx - s.x, rz = cz - s.z;
    const torque = (rz * nx - rx * nz) * -vn; // r x J (y component), J = -vn * n
    s.yawRate += clamp(torque * p.mass / p.inertia * 0.35, -3, 3);
    const impact = -vn;
    if (impact > 1.2) {
      s.damage = clamp(s.damage + (this.fine ? crashDamage(impact) * (kind === 'pole' || kind === 'tree' ? 1.2 : 1) : Math.max(0, impact - 4) * 0.006), 0, 1);
      if (this.fine) knock(this, cx, cz, impact);
      this.events.push({ type: 'collision', kind, intensity: clamp(impact / 25, 0, 1), x: cx, z: cz, nx, nz, speed: impact });
    }
  }

  // Impulse exchange between two dynamic vehicles (both VehiclePhysics or kinematic proxies).
  static resolvePair(A, B, full = false) {
    const a = A.obb(full), b = B.obb(full);
    const hit = obbOverlap(a, b);
    if (!hit) return null;
    const { nx, nz, depth } = hit;
    const ma = A.p.mass, mb = B.p.mass, tot = ma + mb;
    A.s.x += nx * depth * (mb / tot); A.s.z += nz * depth * (mb / tot);
    B.s.x -= nx * depth * (ma / tot); B.s.z -= nz * depth * (ma / tot);
    const rvx = A.s.vx - B.s.vx, rvz = A.s.vz - B.s.vz;
    const vn = rvx * nx + rvz * nz;
    if (vn >= 0) return { impact: 0 };
    const e = 0.3;
    const j = -(1 + e) * vn / (1 / ma + 1 / mb);
    A.s.vx += (j / ma) * nx; A.s.vz += (j / ma) * nz;
    B.s.vx -= (j / mb) * nx; B.s.vz -= (j / mb) * nz;
    const [cx, cz] = contactPoint(a, nx, nz);
    const ta = ((cz - A.s.z) * nx - (cx - A.s.x) * nz) * j / A.p.inertia * 0.5;
    const tb = ((cz - B.s.z) * nx - (cx - B.s.x) * nz) * j / B.p.inertia * 0.5;
    A.s.yawRate += clamp(ta, -2.5, 2.5); B.s.yawRate -= clamp(tb, -2.5, 2.5);
    const impact = -vn;
    // (your own: as much as running into a wall at the speed the hit changed it by)
    A.s.damage = clamp(A.s.damage + (A.fine ? crashDamage(impact * 1.15 * mb / tot) : Math.max(0, impact - 5) * 0.004 * (mb / tot) * 2), 0, 1);
    B.s.damage = clamp(B.s.damage + (B.fine ? crashDamage(impact * 1.15 * ma / tot) : Math.max(0, impact - 5) * 0.004 * (ma / tot) * 2), 0, 1);
    return { impact, x: cx, z: cz, nx, nz };
  }
}
