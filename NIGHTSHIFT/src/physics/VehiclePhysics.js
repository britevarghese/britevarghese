// VehiclePhysics: arcade-realistic single-track (bicycle) tire model with weight transfer,
// friction circle, handbrake drifting with assists, automatic gearbox, nitrous, a 3-DOF
// sprung body (heave/pitch/roll) for visible suspension, airborne flight and collisions.
//
// Frame: yaw θ, forward f = (sinθ, 0, cosθ), left l = (cosθ, 0, -sinθ).
// Positive steer input = right; positive δ (wheel angle) = left (ISO convention).
import { clamp, lerp, sign, approach } from '../core/util.js';
import { obbOverlap, contactPoint } from './Collision.js';

const G = 9.81;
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
    this.wheelAngle = [0, 0, 0, 0]; this.wheelComp = [0, 0, 0, 0]; this.wheelOff = [0, 0, 0, 0]; this.wheelSpin = 0; this.groundY = 0;
  }
  toJSON() { return { p: [this.x, this.y, this.z], yaw: this.yaw, v: [this.vx, this.vy, this.vz], r: this.yawRate, rpm: this.rpm, g: this.gear, s: this.steer, n: this.nitroActive, d: this.damage }; }
}

export class VehiclePhysics {
  constructor(params = {}, world = null) {
    this.p = { ...DEFAULT_PARAMS, ...params };
    this.world = world;           // {layout, collision}
    this.s = new VehicleState();
    this.derive();
    // internal
    this.vUp = 0; this.pitchDyn = 0; this.pitchVel = 0; this.rollDyn = 0; this.rollVel = 0;
    this.axPrev = 0; this.ayPrev = 0; this.delta = 0; this.shiftTimer = 0; this.airTime = 0;
    this.rearGripMul = 1; this.reverse = false; this.wheelspin = 0; this.airPitch = 0;
    this.groundPrev = 0; this.events = [];
    this.lastImpact = 0;
    this.corners = [[0, 0], [0, 0], [0, 0], [0, 0]];
    this.groundH = [0, 0, 0, 0];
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
    p.suspOmega = p.suspensionStrength * Math.PI * 2;
  }

  setParams(params) { Object.assign(this.p, params); this.derive(); }

  place(x, z, yaw, y) {
    const s = this.s;
    s.x = x; s.z = z; s.yaw = yaw;
    s.y = y ?? (this.world ? this.world.layout.groundHeight(x, z) : 0);
    s.vx = s.vy = s.vz = 0; s.yawRate = 0; this.vUp = 0; s.speed = 0; s.gear = 1;
    this.pitchDyn = this.rollDyn = this.pitchVel = this.rollVel = 0;
    s.onGround = true; this.airTime = 0;
    this.down = null; this.lean = 0; this.leanVel = 0; this.attP = this.attR = undefined;
    // (put down where the map isn't built yet - a saved game far off, a teleport - it stood on whatever was there, the
    // bare hillside or nothing, and dropped onto the road when the road came in: held where it is until it's built)
    this.held = !!this.world?.kerala && y === undefined && !this.world.tileAt?.(x, z)?.ready;
  }

  // Motorcycle crash: the bike goes down on its side (side +1 = falls to its left) and slides to a stop with no
  // control until place() picks it back up.
  crashBike(side) { if (this.p.bike && !this.down) this.down = { side: side >= 0 ? 1 : -1, t: 0 }; }

  // controls: {throttle, brake, steer, handbrake, nitro}
  step(dt, c) {
    const p = this.p, s = this.s;
    if (this.held) {
      if (!this.world.tileAt?.(s.x, s.z)?.ready) { s.vx = s.vz = s.vy = 0; s.yawRate = 0; s.speed = 0; this.vUp = 0; return; }
      this.held = false; s.y = this.world.layout.groundHeight(s.x, s.z); s.onGround = true;
    }
    if (this.down) { this.down.t += dt; c = NO_CONTROL; }
    s.down = !!this.down;
    this.steerIn = c.steer;
    const sinY = Math.sin(s.yaw), cosY = Math.cos(s.yaw);
    const fx = sinY, fz = cosY, lx = cosY, lz = -sinY;
    let vx = s.vx * fx + s.vz * fz;   // forward
    let vy = s.vx * lx + s.vz * lz;   // left
    let r = s.yawRate;
    const speed = Math.hypot(vx, vy);
    const dmg = s.damage;

    // ---------------------------------------------------------------- inputs
    let throttle = c.throttle, brake = c.brake;
    // (not with the handbrake on: brake and handbrake held together at a standstill, the car crept off backwards
    // against its own handbrake. Backing already, the handbrake swings it round as before)
    const parked = c.handbrake > 0 && Math.abs(vx) < 0.8;
    if (!this.reverse && brake > 0.1 && vx < 0.8 && throttle < 0.1 && !parked) this.reverse = true;
    if (this.reverse && (throttle > 0.1 || vx > 1.5 || parked)) this.reverse = false;
    let driveIn = throttle, brakeIn = brake;
    if (this.reverse) { driveIn = -brake; brakeIn = throttle; }
    if (vx < -0.5 && throttle > 0.1) { brakeIn = throttle; driveIn = 0; }
    s.throttle = Math.abs(driveIn); s.brake = brakeIn; s.handbrake = c.handbrake;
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
    const targetDelta = -c.steer * maxLock;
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
      // shiftTime/shiftFill: manual ~0.3 s with the drive cut; dual-clutch ~0.08 s with torque fill
      if (rpmNow > p.redline * 0.93 && s.gear < gears.length && driveIn > 0.2) { s.gear++; this.shiftTimer = p.shiftTime ?? 0.22; this.events.push({ type: 'gearUp' }); }
      else if (s.gear > 1 && wheelRpm * gears[s.gear - 2] * p.finalDrive < p.redline * 0.72) { s.gear--; this.shiftTimer = Math.min(0.12, p.shiftTime ?? 0.12); this.events.push({ type: 'gearDown' }); }
    }
    let targetRpm = wheelRpm * ratio();
    // clutch slip at launch / wheelspin keeps revs up
    const launch = Math.max(0, 1 - Math.abs(vx) / 8) * Math.abs(driveIn);
    targetRpm = Math.max(targetRpm, p.idle + launch * p.redline * 0.55 + this.wheelspin * 1800);
    if (!s.onGround) targetRpm = lerp(s.rpm, p.idle + Math.abs(driveIn) * p.redline, 0.08);
    if (this.shiftTimer > Math.min(0.08, (p.shiftTime ?? 0.22) * 0.4)) targetRpm *= 0.97;
    s.rpm = clamp(lerp(s.rpm, targetRpm, 1 - Math.exp(-dt * 18)), p.idle * 0.9, p.redline * 1.02);
    // torque curve shape (normalized)
    const x = s.rpm / p.redline;
    const curve = clamp(0.55 + 0.75 * x - 0.45 * x * x, 0.35, 1) * (x > 1 ? 0.2 : 1);
    let power = p.powerW * curve * (1 - dmg * 0.35) * (wantNitro ? 1 + p.nitroPower : 1);
    let Fdrive = 0;
    if (s.onGround) {
      if (driveIn > 0) Fdrive = driveIn * power / Math.max(Math.abs(vx), 9);
      else if (driveIn < 0 && p.bike) Fdrive = driveIn * m * 1.2 * clamp((vx + 1.3) / 0.5, 0, 1); // no reverse gear: the rider paddles it back at walking pace
      else if (driveIn < 0) Fdrive = driveIn * power * 0.45 / Math.max(Math.abs(vx), 6) * clamp((vx + 10.5) / 2, 0, 1); // reverse tops out ~36 km/h
      if (this.shiftTimer > 0) Fdrive *= p.shiftFill ?? 0.25;
      Fdrive = clamp(Fdrive, -m * G * 0.95, m * G * (p.launchG ?? 0.95) * (wantNitro ? 1.15 : 1));
    }
    // engine braking + rolling resistance + aero drag
    const moving = Math.abs(vx) > 0.05 ? sign(vx) : 0;
    let Fresist = -p.cd * vx * Math.abs(vx) - 0.013 * m * G * moving;
    if (driveIn === 0 && s.onGround) Fresist -= moving * m * 0.9 * (s.rpm / p.redline);
    // grass, dirt and rock: soft ground drags hard at speed (roughly 130-150 km/h flat out) and grips less
    const off = s.onGround && !p.bike && this.world?.layout?.offRoad?.(s.x, s.z);
    this.offRoadK = approach(this.offRoadK ?? 0, off ? 1 : 0, dt * 4);
    if (this.offRoadK > 0) Fresist -= moving * m * this.offRoadK * (1.2 + 0.0032 * vx * vx);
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
    const mu = p.grip * (1 - dmg * 0.15) * (1 - 0.15 * (this.offRoadK ?? 0)) * (1 - wet * (p.bike ? 0.24 : 0.17));
    // nose-heavy cars (FWD hatchbacks, SUVs, vans) push wide; tail-heavy ones turn in eagerly
    const understeer = p.bike ? 0 : clamp((p.frontWeight - 0.5) * 0.8, -0.05, 0.12);
    const muF = mu * 1.02 * (1 - understeer), muR = mu * this.rearGripMul;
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
    vx += (ax + vy * r) * dt;
    vy += (ay - vx * r) * dt;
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
    this._vertical(dt, sn, cs);

    // ---------------------------------------------------------------- wheels (visual)
    const wheelSpeed = vx / R + (this.wheelspin * 25 + (hb ? -vx / R * 0.9 : 0)) * (s.onGround ? 1 : 0);
    s.wheelSpin += (s.onGround ? wheelSpeed : lerp(0, wheelSpeed, 0.98)) * dt;
    s.wheelSteer = delta;
    this.lastWheelspin = this.wheelspin;

    // ---------------------------------------------------------------- collisions
    if (this.world) this._collide(dt);
  }

  _vertical(dt, sn, cs) {
    const p = this.p, s = this.s;
    const hw = p.trackWidth / 2, a = p.a, b = p.b;
    // wheel ground heights: FL, FR, RL, RR (left = +l)
    const pts = [[a, hw], [a, -hw], [-b, hw], [-b, -hw]];
    const layout = this.world?.layout;
    let hs = 0;
    for (let i = 0; i < 4; i++) {
      const [f, l] = pts[i];
      const wx = s.x + sn * f + cs * l, wz = s.z + cs * f - sn * l;
      this.corners[i][0] = wx; this.corners[i][1] = wz;
      const h = layout ? layout.groundHeight(wx, wz, s.y) : 0;
      this.groundH[i] = h; hs += h;
    }
    const gh = this.groundH;
    // (the body rests at about the average of its wheels and leans with the ground: one side on a verge lower than the
    // road leaves the car tilted, not held at road height with two wheels in the air; only a step too high for a tyre
    // to sink into, more than 0.3 m, lifts it)
    let hg = Math.max(hs / 4, Math.max(gh[0], gh[1], gh[2], gh[3]) - 0.3);
    const terrainPitch = Math.atan2((gh[0] + gh[1]) / 2 - (gh[2] + gh[3]) / 2, a + b);
    // bumper clearance: only the four wheels touch the ground, so on a crest or where a slope steepens the nose or tail
    // would dig into the hill. Sample the ground under both ends and lift the body enough to clear it (never more than 0.45 m)
    if (layout && !p.bike) {
      const ends = [p.length / 2 - 0.1, -(p.length / 2 - 0.1)];
      const tp = Math.tan(clamp(terrainPitch, -0.6, 0.6));
      let need = hg;
      for (const f of ends) {
        const gE = layout.groundHeight(s.x + sn * f, s.z + cs * f, s.y);
        need = Math.max(need, gE - f * tp - 0.16);
      }
      hg = Math.min(need, hg + 0.45);
    }
    const terrainRoll = Math.atan2((gh[0] + gh[2]) / 2 - (gh[1] + gh[3]) / 2, hw * 2);
    const vg = (hg - this.groundPrev) / dt;
    this.groundPrev = hg;
    const gap = s.y - hg;
    const wasGround = s.onGround;
    if (gap > 0.2 || (!wasGround && gap > 0.0)) {
      // airborne
      s.onGround = false;
      this.vUp -= G * dt;
      this.airTime += dt;
      // nose follows trajectory a little
      const vh = Math.hypot(s.vx, s.vz);
      this.airPitch = lerp(this.airPitch, clamp(Math.atan2(this.vUp, Math.max(vh, 5)) * 0.6, -0.4, 0.4), dt * 2);
    } else {
      if (!wasGround) {
        const impact = -this.vUp;
        if (impact > 2.5) this.events.push({ type: 'landing', intensity: clamp(impact / 12, 0, 1) });
        this.pitchVel += clamp(-impact * 0.25, -1.5, 1.5) * (this.airPitch > 0 ? -1 : 1); // a thump, not a somersault
        this.airTime = 0;
      }
      s.onGround = true;
      const w = p.suspOmega;
      const acc = w * w * (hg - s.y) - 2 * p.suspensionDamping * w * (this.vUp - clamp(vg, -6, 6));
      this.vUp += acc * dt;
      this.airPitch = lerp(this.airPitch, 0, dt * 8);
      if (s.y < hg - 0.25) { s.y = hg - 0.25; this.vUp = Math.max(this.vUp, 0); }
    }
    s.y += this.vUp * dt;
    // sprung body dynamics (squat/dive/roll) — second-order springs
    // stiffer suspension (car setup / upgrades) = less roll and dive, quicker and better damped
    const stiff = (p.suspensionStrength || 2.2) / 2.2;
    // softer, GTA-like body: visible roll into corners (up to ~7 deg), dive and squat, a slight sway
    const kp = 85 * stiff, cp = 2 * 0.46 * Math.sqrt(kp);
    const pitchT = clamp(this.axPrev * 0.0058 / stiff, -0.075, 0.06);
    const rollT = clamp(this.ayPrev * 0.0078 / stiff, -0.12, 0.12);
    this.pitchVel += (kp * (pitchT - this.pitchDyn) - cp * this.pitchVel) * dt;
    this.pitchDyn += this.pitchVel * dt;
    this.rollVel += (kp * (rollT - this.rollDyn) - cp * this.rollVel) * dt;
    this.rollDyn += this.rollVel * dt;
    if (p.bike) this._bikeAttitude(dt, terrainPitch);
    else {
      // the body follows the ground through a smoothing filter (raw 4-wheel angles jump on steep facets at speed and
      // flung the car about); in the air it keeps its attitude, eases toward the flight path and levels out slowly
      const tp = clamp(s.onGround ? terrainPitch : this.airPitch, -0.55, 0.55), tr = clamp(s.onGround ? terrainRoll : 0, -0.4, 0.4);
      this.pitchDyn = clamp(this.pitchDyn, -0.25, 0.25); this.rollDyn = clamp(this.rollDyn, -0.25, 0.25);
      const kAtt = 1 - Math.exp(-dt * (s.onGround ? 16 : 2.5));
      this.attP = (this.attP ?? tp) + (tp - (this.attP ?? tp)) * kAtt;
      this.attR = (this.attR ?? tr) + (tr - (this.attR ?? tr)) * (1 - Math.exp(-dt * (s.onGround ? 16 : 1.2)));
      s.pitch = this.attP + this.pitchDyn;
      s.roll = this.attR + this.rollDyn;
    }
    // per-wheel suspension compression (visual) : positive = compressed
    for (let i = 0; i < 4; i++) {
      const [f, l] = pts[i];
      const bodyY = s.y + f * Math.sin(s.pitch) + l * Math.sin(s.roll) * (1);
      const comp = gh[i] - bodyY - (i < 2 ? -this.pitchDyn * 0 : 0);
      s.wheelComp[i] = clamp(s.onGround ? comp : -0.12, -0.13, 0.12);
      s.wheelOff[i] = s.onGround ? clamp(gh[i] - s.y, -0.16, 0.7) : Math.max(-0.14, s.wheelOff[i] - 0.02);
    }
    s.groundY = hg;
  }

  // Motorcycles: lean into the turn (tan(lean) = lateral g) instead of rolling out, wheelie when the
  // drive force would lift the front (a > g * rear-lever / cg height), stoppie under very hard braking.
  _bikeAttitude(dt, terrainPitch) {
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
    let kSpring = 70 * clamp(1.25 - v / 80, 0.6, 1.1), lim = p.maxLean ?? 0.84;
    if (this.down) { leanT = this.down.side * 1.42; kSpring = 30; lim = 1.45; } // falls over onto its side
    this.leanVel = (this.leanVel || 0) + (kSpring * (clamp(leanT, -lim, lim) - (this.lean || 0)) - 2 * 0.85 * Math.sqrt(kSpring) * (this.leanVel || 0)) * dt;
    this.lean = (this.lean || 0) + this.leanVel * dt;
    if (this.down && Math.abs(this.lean) > 1.42) { this.lean = Math.sign(this.lean) * 1.42; this.leanVel = 0; }
    const wheelieG = G * p.wheelBase * (1 - p.frontWeight) / p.cgHeight * 0.62;
    const lift = s.onGround ? (this.axPrev > wheelieG ? clamp((this.axPrev - wheelieG) * 0.12, 0, 0.42) : this.axPrev < -G * 0.95 ? clamp((this.axPrev + G * 0.95) * 0.05, -0.16, 0) : 0) : 0;
    this.wheelie = approach(this.wheelie || 0, lift, dt * (lift > (this.wheelie || 0) ? 0.9 : 1.6));
    s.pitch = (s.onGround ? terrainPitch : this.airPitch) + this.pitchDyn * 0.5 + this.wheelie;
    s.roll = this.lean;
    s.wheelie = this.wheelie;
  }

  obb() {
    const s = this.s, p = this.p;
    return { cx: s.x, cz: s.z, hx: p.hx * 0.96, hz: p.hz * 0.97, cos: Math.cos(s.yaw), sin: Math.sin(s.yaw) };
  }

  _collide() {
    const s = this.s, p = this.p;
    const box = this.obb();
    const ext = p.hz + 1;
    const list = this.world.collision.query(s.x - ext, s.z - ext, s.x + ext, s.z + ext, TMP);
    for (const c of list) {
      if (c.kind === 'none' || c.broken) continue;
      if (c.h < s.y + 0.25 && c.kind !== 'pole') continue; // drove over it (e.g. low barriers when airborne)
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
      s.damage = clamp(s.damage + Math.max(0, impact - 4) * 0.006, 0, 1);
      this.events.push({ type: 'collision', kind, intensity: clamp(impact / 25, 0, 1), x: cx, z: cz, nx, nz, speed: impact });
    }
  }

  // Impulse exchange between two dynamic vehicles (both VehiclePhysics or kinematic proxies).
  static resolvePair(A, B) {
    const a = A.obb(), b = B.obb();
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
    A.s.damage = clamp(A.s.damage + Math.max(0, impact - 5) * 0.004 * (mb / tot) * 2, 0, 1);
    B.s.damage = clamp(B.s.damage + Math.max(0, impact - 5) * 0.004 * (ma / tot) * 2, 0, 1);
    return { impact, x: cx, z: cz, nx, nz };
  }
}
