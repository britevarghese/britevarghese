// How a driver's body answers the truck (pure: render/Person.js poses the man by it, the tests drive it). A person at
// the wheel isn't bolted to the seat: in a bend his body is thrown outward and he leans against it, under the brakes he
// tips forward, over bumps he bobs; through it all his neck keeps his head level and his eyes where he is going: into
// the bend before the truck is there, over his shoulder backing up, a glance at a mirror or the dials now and then on
// the straight. He breathes, and never sits quite still. On a long easy straight a hand comes off the wheel to rest on
// the lever; changing gear, it goes there. His eyes go where he looks before his head does, and are never still: from
// one thing to the next, a few times in a second or two; and he blinks, more as he looks somewhere else.
//
// Everything eases toward where it is wanted as muscles take it there (Ease: a damped spring, no faster than people
// move), so nothing jumps however the truck does.

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const TAU = Math.PI * 2;

/** Toward a target like a limb: w (rad/s, how quick), z (damping, 1: no overshoot), most (its top speed). */
export class Ease {
  constructor(w, z = 1, most = Infinity) { this.w = w; this.z = z; this.most = most; this.x = 0; this.v = 0; }
  to(target, dt) {
    // (in steps a spring this stiff stays stable in)
    const n = Math.max(1, Math.ceil(dt * this.w * 2)), h = dt / n;
    for (let k = 0; k < n; k++) {
      this.v += (this.w * this.w * (target - this.x) - 2 * this.z * this.w * this.v) * h;
      this.v = clamp(this.v, -this.most, this.most);
      this.x += this.v * h;
    }
    return this.x;
  }
}

/** Where a glance goes: turn (rad, + to the driver's left), nod (+ down), how long it stays (s), how often. */
const GLANCES = [
  { turn: 0.62, nod: 0.1, for: 0.55, odds: 0.3 },             // the door mirror on his own side
  { turn: -0.42, nod: -0.06, for: 0.45, odds: 0.3 },          // the rear-view mirror
  { turn: 0.02, nod: 0.3, for: 0.4, odds: 0.25 },             // the dials
  { turn: -0.75, nod: 0.08, for: 0.5, odds: 0.15 },           // the far mirror
];
/** s: on an easy straight this long, a hand comes off the wheel to rest. */
export const EASY = 6;
/** s: how long a hand stays on the lever for a change of gear. */
export const SHIFT_T = 0.42;

export class Posture {
  /** side: 1 with the driver on the truck's left, -1 on its right; seed: his own rhythm (two drivers aren't in step). */
  constructor(side = 1, seed = 0.37) {
    this.side = side; this.t = seed * 40; this.seed = seed;
    this.s = {
      lean: new Ease(6.5, 0.6), nod: new Ease(6, 0.65), bob: new Ease(15, 0.45), twist: new Ease(5, 0.95, 2.2),
      turn: new Ease(9, 0.95, 4.5), look: new Ease(8, 0.95, 4), tilt: new Ease(7, 0.85), brace: new Ease(4, 1),
      gas: new Ease(16, 1), brake: new Ease(16, 1), eyeX: new Ease(45, 1, 9), eyeY: new Ease(45, 1, 9), squint: new Ease(3, 1),
    };
    this.next = 4 + seed * 5; this.glance = null; this.easy = 0; this.back = 0; this.shift = 0; this.gear = null;
    this.fix = { x: 0, y: 0, t: 0 }; this.blinkIn = 1 + seed * 3; this.shut = -1; this.was = 0;
    this.out = { eyeX: 0, eyeY: 0, lid: 0.14, lean: 0, nod: 0, bob: 0, twist: 0, turn: 0, look: 0, tilt: 0, brace: 0, breath: 0, gas: 0, brake: 0, rest: false };
  }

  /**
   * dt s on. m, the truck as its driver feels it: speed (m/s, + forward), ax, ay, az (m/s2 in its frame: to its left, up,
   * forward), yaw (rad/s, + turning left), roll (rad, + leaning over to its right), pitch (rad, + nose up), steer (rad,
   * the wheel's turn, + to the left), gas and brake (0 to 1), gear. Returns out:
   *   lean (rad, the body over to his left), nod (the body forward), twist (the shoulders round to the left), bob (m up)
   *   turn, look, tilt: the head round to the left, down, and over to the left, on the body
   *   eyeX, eyeY (rad, the eyes in the head: to his left, down), lid (0 as wide as they go to 1 shut)
   *   brace (0 to 1: held on tighter, the shoulders up), breath (-1 to 1), gas, brake (the feet), rest (a hand off the wheel)
   */
  update(dt, m = {}) {
    const { speed = 0, ax = 0, ay = 0, az = 0, yaw = 0, roll = 0, pitch = 0, steer = 0, gas = 0, brake = 0, gear = null } = m, S = this.s, o = this.out;
    if (!(dt > 0)) return o;
    dt = Math.min(dt, 0.1);
    this.t += dt;
    const t = this.t, go = Math.abs(speed), wander = (f, p) => Math.sin(t * f * TAU + p) * 0.6 + Math.sin(t * f * 2.31 * TAU + p * 1.7) * 0.4;
    // thrown outward in a bend (and down a side slope), and leaning a little against it
    const side = clamp(-ax * 0.014 - Math.sin(roll) * 0.16, -0.2, 0.2);
    o.lean = S.lean.to(side + wander(0.07, this.seed * 9) * 0.012, dt);
    // tipped forward by the brakes, back by the throttle; forward up a hill; over the wheel, to see, where it is slow and rough
    const rough = this.rough = (this.rough || 0) + ((Math.abs(ay) > 2.5 || Math.abs(pitch) > 0.18 || Math.abs(roll) > 0.15 ? 1 : 0) - (this.rough || 0)) * Math.min(1, dt * 0.9);
    const peer = rough * clamp(1 - go / 8, 0, 1);
    o.nod = S.nod.to(clamp(-az * 0.013, -0.09, 0.14) + clamp(pitch * 0.35, -0.08, 0.16) + peer * 0.09 + wander(0.05, this.seed * 5) * 0.008, dt);
    o.bob = S.bob.to(clamp(-ay * 0.0022, -0.028, 0.028), dt);
    o.brace = S.brace.to(clamp(Math.hypot(ax, az) / 9 + rough * 0.6, 0, 1), dt);
    o.breath = Math.sin(t * (0.24 + 0.1 * o.brace) * TAU);
    // the eyes lead: round the bend, further the tighter it is; standing or crawling, the way the wheels are turned
    const bend = clamp(yaw * 0.75, -0.6, 0.6), crawl = clamp(1 - go / 5, 0, 1) * clamp(steer * 0.09, -0.32, 0.32);
    let turn = bend + crawl, look = 0.03 + peer * 0.12, twist = turn * 0.18;
    // backing up: over his shoulder, to the middle of the car, his arm and shoulders round with him
    this.back = speed < -0.35 ? this.back + dt : Math.max(0, this.back - dt * 3);
    if (this.back > 0.3) { turn = -this.side * 1.12; twist = -this.side * 0.38; look = 0.05; this.glance = null; }
    else if (this.glance) {
      // (a glance: there, a moment, and back to the road)
      this.glance.t -= dt;
      turn = this.glance.turn; look = this.glance.nod;
      if (this.glance.t <= 0) { this.glance = null; this.next = 4 + 7 * this.rand(); }
    } else if (go > 3 && Math.abs(yaw) < 0.12 && rough < 0.3) {
      this.next -= dt;
      if (this.next <= 0) {
        let r = this.rand(), g = GLANCES[0];
        for (const q of GLANCES) { g = q; if ((r -= q.odds) <= 0) break; }
        this.glance = { turn: g.turn * this.side, nod: g.nod, t: g.for * (0.8 + 0.5 * this.rand()) + 0.25 };
      }
    }
    this.face(dt, turn, look + (this.back > 0.3 || this.glance ? 0 : 0.02), rough, o);
    o.twist = S.twist.to(twist, dt);
    o.turn = S.turn.to(turn + wander(0.11, this.seed * 3) * 0.03, dt);
    o.look = S.look.to(look + o.nod * -0.75 + clamp(-pitch * 0.3, -0.12, 0.12) + wander(0.09, this.seed * 7) * 0.02, dt);
    // the head kept level as the truck and the body lean (most of the way)
    o.tilt = S.tilt.to(clamp(-o.lean * 0.8 + Math.sin(roll) * 0.45, -0.35, 0.35), dt);
    o.gas = S.gas.to(gas, dt); o.brake = S.brake.to(brake, dt);
    // a hand off the wheel: to the lever for a change of gear, or to rest on an easy straight
    if (gear !== this.gear) { if (this.gear !== null && gear !== null) this.shift = SHIFT_T; this.gear = gear; }
    this.shift = Math.max(0, this.shift - dt);
    this.easy = go > 4 && Math.abs(yaw) < 0.08 && Math.abs(steer) < 0.35 && rough < 0.2 && o.brace < 0.35 ? this.easy + dt : 0;
    o.rest = this.shift > 0 || this.easy > EASY;
    return o;
  }

  /** The eyes and the lids: `turn`, `look` where he means to look (the head on its way there: out.turn, out.look). */
  face(dt, turn, look, rough, o) {
    const S = this.s, F = this.fix;
    if ((F.t -= dt) <= 0) { F.t = 0.25 + 1.9 * this.rand() ** 2; F.x = (this.rand() - 0.5) * 0.17; F.y = (this.rand() - 0.5) * 0.07; }
    o.eyeX = S.eyeX.to(clamp(turn - o.turn, -0.5, 0.5) + F.x, dt);
    o.eyeY = S.eyeY.to(clamp(look - o.look, -0.25, 0.3) + F.y, dt);
    // a blink: a tenth of a second down, twice that up; every few seconds, and most times the eyes go somewhere else
    if (this.shut < 0) {
      this.blinkIn -= dt;
      if (Math.abs(turn - this.was) > 0.3 && this.rand() < 0.7) this.blinkIn = Math.min(this.blinkIn, 0.04);
      if (this.blinkIn <= 0) { this.shut = 0; this.blinkIn = this.rand() < 0.15 ? 0.12 : 1.8 + 4.5 * this.rand(); }
    }
    this.was = turn;
    let blink = 0;
    if (this.shut >= 0) {
      this.shut += dt;
      blink = this.shut < 0.09 ? this.shut / 0.09 : Math.max(0, 1 - (this.shut - 0.09) / 0.17);
      if (this.shut > 0.26) this.shut = -1;
      blink = blink * blink * (3 - 2 * blink);
    }
    // (at rest the lids lie over the top of the iris; lower as he looks down, and as he screws them up over rough ground)
    const rest = 0.2 + S.squint.to(0.12 * clamp(rough, 0, 1), dt) + 0.55 * Math.max(0, o.eyeY);
    o.lid = rest + (1 - rest) * blink;
  }

  rand() { this.seed = (this.seed * 9301 + 0.2113) % 1; return this.seed; }
}
