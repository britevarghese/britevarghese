// Rescue calls: somebody of the country has driven off the track into ground too soft for them, or stands beside it out of fuel, with a flat battery or
// a tyre down and no jack. They call on the radio; you go there, and winch or tow them out, or stop beside them and lend a hand. Nothing about it is
// pretended: their truck is a truck on the game's physics (physics/Vehicle.js), driven into the soft by its own wheels until it will not come out, and it
// is out when your rope has brought it to where its wheels stand on firm ground. While you drive alone: friends have their own way of asking (T).
import { Vehicle, simulate } from '../physics/Vehicle.js';
import { truckSpec } from '../physics/trucks.js';
import { someone, countryOf } from './Looks.js';
import { chance } from './Director.js';

export const SOS = 'sos';
const hyp = Math.hypot, clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const FIRST = 200, EVERY = [330, 540], WAIT = 75, NEAR = 130;          // s to the first call, between two, that one waits for an answer; m from it that its truck is on the physics
const CARS = { d: ['prado', 'cruiser', 'drover'], s: ['gecko', 'drover', 'ranger'], n: ['ranger', 'wrangler', 'drover', 'gecko'], i: ['thar', 'gecko', 'roxx', 'ranger'],
  m: ['thar', 'drover', 'gecko', 'roxx'], g: ['cruiser', 'prado', 'ranger', 'drover'], a: ['cruiser', 'drover', 'gecko', 'prado'], h: ['gecko', 'thar', 'drover', 'roxx'] }, PAINTS = ['#8c2f2f', '#3d6b8c', '#e6e1d3', '#5d6b52', '#c9a227', '#4a4a4a'];
/** What has happened to them, and what they say of it: on the radio, when you come, and after. */
export const KINDS = {
  bog: { call: ['I went off the track into the soft stuff. Can somebody pull me out?', 'She is in to the axles and digging. Has anybody a winch?', 'I thought it would carry me. It did not. Can anybody bring a rope?'], here: ['Am I glad to see you! Hook on to me and pull.', 'Mind the soft ground, stay on the track. Hook on!'], done: ['She is out! I owe you one.', 'Firm ground! Thank you, friend.', 'You have done that before. Thank you!'] },
  fuel: { call: ['I have run dry. Has anybody a can of diesel to spare?', 'The gauge lied to me. No fuel, no signal, nice view.'], here: ['Pull up beside me, the cap is on this side.'], done: ['That will get me home. Thank you!'], work: 'Filling the tank from your can' },
  battery: { call: ['I left the lights on over lunch. Has anybody jump leads?', 'Not a click out of her. The battery is flat.'], here: ['Bonnet is open. Bring yours up close.'], done: ['Listen to that! Thank you.'], work: 'Jump leads on, giving it a minute' },
  tyre: { call: ['A tyre is down and my jack is in the garage. Can somebody lend me one?', 'Two flats and one spare. I need a hand here.'], here: ['Stop next to me, I will take the jack.'], done: ['Wheel is on. You are a good one!'], work: 'Your jack is under it, the wheel is coming off' },
};
const pick = (L, r) => L[Math.floor(r() * L.length)];

/** Whether a truck stands well there: no water to speak of, no trunk against it, not on a slope. */
function room(W, x, z, yaw) {
  const s = Math.sin(yaw), c = Math.cos(yaw), h = [[1.4, 0.75], [1.4, -0.75], [-1.4, 0.75], [-1.4, -0.75]].map(([f, l]) => { const px = x + s * f + c * l, pz = z + c * f - s * l; return [W.height(px, pz), W.water(px, pz), W.surfaceAt(px, pz)]; });
  const hs = h.map((q) => q[0]); if (Math.max(...hs) - Math.min(...hs) > 0.55 || h.some((q) => q[1] - q[0] > 0.18) || W.treesNear(x, z, 3.4, []).length) return null; return h.map((q) => q[2]);
}

/**
 * Somewhere for it to have happened: beside one of the tracks (trails: { name, points, hard, width }), between least and most m from (x, z): soft: in ground that takes a
 * wheel in, a few metres off a way that doesn't. { x, z, yaw, on: the track's name, tx, tz: the place on the track beside it } or null.
 */
export function findSpot(W, trails, { x, z, least = 250, most = 1300, soft = true, half = 1e9, cx = 0, cz = 0, tries = 260 }, r) {
  const L = trails.filter((t) => !(t.hard > 4) && t.points.length > 3); if (!L.length) return null;
  for (let n = 0; n < tries; n++) {
    const t = pick(L, r), i = Math.floor(r() * (t.points.length - 1)), a = t.points[i], b = t.points[i + 1], ax = a.x ?? a[0], az = a.z ?? a[1], bx = b.x ?? b[0], bz = b.z ?? b[1], l = hyp(bx - ax, bz - az); if (l < 0.5) continue; const k = r(), tx = ax + (bx - ax) * k, tz = az + (bz - az) * k, d = hyp(tx - x, tz - z);
    if (d < least || d > most || Math.abs(tx - cx) > half - 60 || Math.abs(tz - cz) > half - 60) continue; const side = r() < 0.5 ? 1 : -1, off = (t.width || 4) / 2 + (soft ? 2.8 + 3.6 * r() : 1.9), fx = (bx - ax) / l, fz = (bz - az) / l, px = tx + fz * off * side, pz = tz - fx * off * side;
    const yaw = Math.atan2(fx, fz) + (soft ? (r() - 0.5) * 1.3 + side * 0.3 : (r() - 0.5) * 0.15), S = room(W, px, pz, yaw); if (!S || Math.abs(W.height(px, pz) - W.height(tx, tz)) > 1.5 || W.water(tx, tz) > W.height(tx, tz) + 0.15) continue;
    const deep = S.filter((s) => s.sink > 0).length, way = W.surfaceAt(tx, tz); if (soft ? deep < 4 || way.sink > 0 : deep > 1) continue; return { x: px, z: pz, yaw, on: t.name, tx, tz, fx, fz };
  }
  return null;
}

const ENOUGH = 5;
/**
 * Whether a truck is out of the soft: the right way up, some way from where it lay (from), and either its wheels on ground that carries it, or hardly sunk, or it
 * stands on the track again (spot: findSpot's, with the way it lies beside); or so far from its own holes (ENOUGH m) that it can go on by itself.
 */
export function isOut(v, W, from, spot = null) {
  const far = hyp(v.pos.x - from.x, v.pos.z - from.z); if (v.up.y < 0.75 || far < 2.2) return false; if (far > ENOUGH) return true; if (v.wheels.filter((w) => w.contact && (W.surfaceAt(w.hub.x, w.hub.z).sink === 0 || (w.sink || 0) < 0.035)).length >= 3) return true;
  return !!spot && Math.abs((v.pos.x - spot.tx) * spot.fz - (v.pos.z - spot.tz) * spot.fx) < 1.9 && Math.abs((v.pos.x - spot.tx) * spot.fx + (v.pos.z - spot.tz) * spot.fz) < 25;
}

/** Their truck there, and their try at getting it out: step(dt) until it says: 'stuck' (it stays), or 'free' (it drove off: no call from there). */
export class Bogged {
  constructor(W, spot, id) { this.W = W; this.spot = spot; this.v = new Vehicle(truckSpec(id)); this.v.damage.setLevel('cosmetic'); this.v.place(W, spot.x, spot.z, spot.yaw); this.v.dt.start?.(); this.v.dt.setFourWD?.(false, 0); this.t = 0; this.carry = 0; this.c = { throttle: 0, brake: 0, steer: 0, handbrake: 0, hold: 0 }; }
  step(dt) {
    // (in two-wheel drive on road tyres pumped hard, and as anybody does it: too much throttle, forward, then back, then forward again)
    this.t += dt; const f = this.t % 5, c = this.c; c.throttle = f < 3.2 ? 1 : 0; c.brake = f > 3.6 ? 1 : 0; c.steer = Math.sin(this.t * 1.7) * 0.5; c.handbrake = 0; this.carry = simulate(this.v, c, this.W, dt, this.carry);
    if (hyp(this.v.pos.x - this.spot.x, this.v.pos.z - this.spot.z) > 5.5) return 'free'; return this.t > (this.long || 5.2) ? 'stuck' : null;
  }
  /** What its driver has done by the time you are there: the air let down, and the earth in front of the wheels and behind them dug away to a ramp. */
  dig() {
    const v = this.v, W = this.W; v.psiTarget = Math.min(v.psi ?? 30, v.spec.tyre.minPsi || 14); v.setPressure?.(v.psiTarget); if (!W.fill) return;
    for (const w of v.wheels) for (const k of [-0.75, 0.75]) W.fill(w.hub.x + v.fwd.x * k, w.hub.z + v.fwd.z * k, 0.55, 0.6);
  }

  /** Standing there; with a rope on it that pulls (v.pulls: physics/Vehicle.js), its driver goes with it: gently on the throttle, in four-wheel drive now, the way the rope has it. */
  rest(dt, others = []) {
    const v = this.v, c = this.c, P = v.pulls[0], felt = P?.felt || 0; this.went = felt > 1800 ? 1.2 : Math.max(0, (this.went || 0) - dt); const go = this.went > 0 && P; c.neutral = false; c.steer = 0; c.throttle = 0; c.brake = 0; c.handbrake = go ? 0 : 1; c.hold = go ? 0 : 1; v.others = others;
    if (go) {
      const dx = P.target.x - v.pos.x, dz = P.target.z - v.pos.z, l = hyp(dx, dz) || 1, on = (dx * v.fwd.x + dz * v.fwd.z) / l, side = (dx * v.left.x + dz * v.left.z) / l, sp = v.vel.dot(v.fwd); v.dt.setFourWD?.(true, 0);
      if (on > 0) c.throttle = sp < 1.3 ? 0.42 : 0; else c.brake = sp > -1.3 ? 0.42 : 0; c.steer = clamp(-side * (on > 0 ? 1.6 : -1.6), -1, 1);
    }
    this.carry = simulate(v, c, this.W, dt, this.carry);
  }
}
export { FIRST, EVERY, WAIT, NEAR, CARS, PAINTS, pick, clamp, chance, someone, countryOf };
