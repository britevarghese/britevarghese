// How the people of the world drive (pure: the tests drive with it): a truck of the game's own physics, along a way
// (game/Route.js), by its pedals, wheel and levers alone, as a player's is. A pilot looks along the track, knows what
// is coming (a bend, a climb, a bog, a ford, a ledge, somebody on the track, another truck) and takes it one way or
// another: how is for their mind to say (game/Mind.js at the wheel; TAKES until it has, or without one). The driving
// knowledge that keeps them on the track whatever they decide is here: no faster into a bend than it can be braked for,
// low range picked before the mud and not in it, no stopping in the water, a line clear of the trees; stuck, some air out of
// the tyres, back out the way they came and at it again, and at the last the winch to a tree; room for people and for you.
import { GRAVITY } from '../physics/Vehicle.js';

/** What can be ahead, and the ways to take each: the first is what a driver does without thinking. */
export const TAKES = {
  open: ['cruise', 'push', 'ease', 'horn'], bend: ['ease', 'cruise', 'push', 'horn'], climb: ['low', 'cruise', 'push'], descent: ['ease', 'low'], mire: ['low', 'push'], water: ['wade', 'ease'],
  ledge: ['low', 'ease'], folk: ['ease', 'yield', 'horn'], rival: ['yield', 'ease', 'horn'], stuck: ['back', 'low'], there: ['park', 'home'],
};
/** Each way of driving: how fast (m/s, on a road and on a track), how hard through the bends (g), in low range or not. */
const WAYS = {
  cruise: { road: 14, trail: 8.5, lat: 0.3 }, push: { road: 18, trail: 11, lat: 0.4 }, ease: { road: 9, trail: 5, lat: 0.22 }, horn: { road: 11, trail: 6.5, lat: 0.26 }, low: { road: 6, trail: 4.6, lat: 0.25, low: true },
  wade: { road: 2.2, trail: 2.2, lat: 0.25, low: true }, yield: { road: 3, trail: 2.4, lat: 0.25 }, back: { road: 4, trail: 4, lat: 0.25, low: true }, park: { road: 0, trail: 0, lat: 0.2 }, home: { road: 8, trail: 5, lat: 0.25 },
};
const STEP = 2.5, BRAKE = 0.42 * GRAVITY, clamp = (x, a, b) => (x < a ? a : x > b ? b : x), wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

/** A way's points with one every STEP m: [[x, z, how far along], ...]. */
export function paced(points) {
  const out = [[...points[0].slice(0, 2), 0]]; let s = 0;
  for (let k = 1; k < points.length; k++) {
    const [ax, az] = points[k - 1], [bx, bz] = points[k], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / STEP));
    if (l < 0.05) continue;
    for (let j = 1; j <= n; j++) out.push([ax + (bx - ax) * j / n, az + (bz - az) * j / n, s + l * j / n]);
    s += l;
  }
  return out;
}

export class Pilot {
  /** v: a physics/Vehicle.js; world: the ground; way: a route's points; road: whether it is one, there, (i) => true. */
  constructor(v, world, way, { road = () => false } = {}) {
    this.v = v; this.world = world; this.way = paced(way); this.road = road;
    this.at = 0; this.take = 'cruise'; this.ahead = 'open'; this.going = 'rolling'; this.news = true;
    this.ctrl = { throttle: 0, brake: 0, steer: 0, handbrake: 0, hold: 0 };
    this.look = 0; this.slow = 0; this.tries = 0; this.backing = 0; this.side = 0; this.bias = 0; this.turning = null; this.waited = 0; this.horn = 0; this.lost = 0; this.t = 0;
    this.stop = Infinity; this.grade = 0; this.free = 0; this.folk = []; this.whom = null;
  }

  get left() { return this.way.at(-1)[2] - this.way[this.at][2]; }

  /** How they take what is ahead: their mind's word for it, if it is one of the ways there are. */
  decide(take) {
    if (!TAKES[this.going === 'rolling' ? this.ahead : this.going]?.includes(take)) return false;
    this.take = take; if (take === 'horn') this.horn = 0.5;
    return true;
  }

  /** The pedals, the wheel and the levers for dt s. folk: [{ x, z }], trucks: [{ x, z, vx, vz, l, w }], those about. */
  drive(dt, folk = [], trucks = []) {
    const { v, ctrl: c, way, world } = this, p = v.pos, sp = v.vel.dot(v.fwd); this.t += dt; this.horn = Math.max(0, this.horn - dt);
    c.throttle = c.brake = c.steer = c.handbrake = c.hold = 0;
    // where on the way: the nearest point a little on
    let best = this.at, bd = Infinity;
    for (let k = Math.max(0, this.at - 2); k < way.length && way[k][2] - way[this.at][2] < 14; k++) { const d = Math.hypot(way[k][0] - p.x, way[k][1] - p.z); if (d < bd) { bd = d; best = k; } }
    this.at = best;
    this.folk = folk;
    if ((this.look -= dt) <= 0) { this.look = 0.2; this.survey(folk, trucks, sp); }
    if (this.left < 3 && Math.abs(sp) < 1 && this.going !== 'there') { this.going = 'there'; this.news = true; }
    if (this.going === 'there') { c.hold = 0.9; if (Math.abs(sp) < 0.4) c.handbrake = 1; return c; }
    if (v.up.y < 0.35) { this.lost += dt; c.hold = 0.8; return c; }
    // the wheel: for a point ahead on it, the further the faster, over to one side where that is the way round something
    const reach = clamp(3.4 + Math.abs(sp) * 0.62, 4.2, 11.5); let j = this.at;
    while (j < way.length - 1 && way[j][2] - way[this.at][2] < reach) j++;
    const a = way[Math.max(0, j - 1)], b = way[j], dir = Math.atan2(b[0] - a[0], b[1] - a[1]), off = this.side + this.bias, tx = b[0] + Math.cos(dir) * off, tz = b[1] - Math.sin(dir) * off;
    const diff = wrap(Math.atan2(tx - p.x, tz - p.z) - Math.atan2(v.fwd.x, v.fwd.z));
    if (this.turning || (Math.abs(diff) > 1.75 && Math.abs(sp) < 3 && this.backing <= 0)) return this.turnRound(dt, diff, sp);
    c.steer = -clamp(diff * 2.2, -1, 1);
    if (v.winch.attached) return this.haul(dt, sp);
    const W = WAYS[this.take] || WAYS.cruise, on = this.road(this.at); let target = on ? W.road : W.trail;
    // no faster than the bends ahead can be braked for
    for (let q = this.at + 1; q < way.length - 1 && way[q][2] - way[this.at][2] < 12 + sp * sp / (2 * BRAKE) + 10; q++) {
      const A = way[q - 1], B = way[q], D = way[q + 1], turn = Math.abs(wrap(Math.atan2(D[0] - B[0], D[1] - B[1]) - Math.atan2(B[0] - A[0], B[1] - A[1])));
      if (turn < 0.02) continue;
      const R = STEP / turn, gap = Math.max(0, B[2] - way[this.at][2] - 4); target = Math.min(target, Math.sqrt(W.lat * GRAVITY * Math.max(4, R) + 2 * BRAKE * gap));
    }
    if (Math.abs(diff) > 0.6) target = Math.min(target, 2.6);
    if (bd > 5) target = Math.min(target, 3.5);
    // no faster down a hill than the brakes like; stopped short of whoever is on the track, and at the end of the way
    if (this.grade < -0.14) target = Math.min(target, 5.2 + 12 * Math.max(-0.3, this.grade + 0.14));
    target = Math.min(target, Math.sqrt(2 * 2.2 * Math.max(0, Math.min(this.stop, this.left - 1.5))));
    // the levers: four-wheel drive off the road; low range and the lockers for the hard bits, taken before them (all but stopped)
    const D = v.dt, low = !!W.low && !on;
    D.setFourWD?.(!on || low, sp);
    if (D.t.low > 1) {
      if (low && !D.low) { if (this.ahead !== 'water' || !this.wet) target = Math.min(target, 2.4); D.setRange(true, sp); } else if (!low && D.low && this.free > 3) { target = Math.min(target, 2.6); D.setRange(false, sp); }
    }
    this.free = low ? 0 : this.free + dt;
    D.setLocker?.('rear', low && D.low && Math.abs(diff) < 0.5, sp); if (this.tries > 0) D.setLocker?.('front', low && D.low && Math.abs(diff) < 0.3, sp);
    // backing out, a new line, and at it again
    if (this.backing > 0) {
      if (!this.shy(-1)) this.backing -= dt; else { c.hold = 0.8; return c; }           // (not over somebody behind)
      if (sp > 0.5) { c.brake = 0.6; } else c.brake = 0.75;
      c.steer = clamp(diff * 1.2, -0.6, 0.6);
      if (this.backing <= 0 || (this.backing < 2 && this.behind())) { this.backing = 0; this.slow = 0; this.run = 2.5; }
      return c;
    }
    this.run = Math.max(0, (this.run || 0) - dt);
    if (this.run > 0 && this.stop > 8) target = Math.max(target, 5);
    // the pedals
    if (target < 0.35) { if (sp > 0.8) c.brake = clamp(0.25 + sp * 0.2, 0, 1); else c.hold = 0.8; this.slow = 0; this.waited += dt; return c; }
    this.waited = Math.max(0, this.waited - dt * 2);
    const heavy = clamp(this.grade * 1.7, -0.3, 0.6) + (this.soft ? 0.22 : 0);
    if (sp > target + 0.7) c.brake = clamp((sp - target) * 0.33, 0, 0.9);
    else c.throttle = clamp((target - sp) * 0.5 + 0.2 + heavy, 0, this.take === 'wade' ? 0.75 : 1);
    // not getting anywhere
    this.slow = Math.abs(sp) < 0.35 && c.throttle > 0.25 ? this.slow + dt : Math.max(0, this.slow - dt);
    if (this.going === 'stuck' && sp > 1.5) { this.going = 'rolling'; this.news = true; }
    if (this.tries && this.way[this.at][2] - this.stuckAt > 12) { this.tries = 0; this.bias = 0; }
    if (this.slow > 2.2) {
      this.slow = 0; if (!this.tries) this.stuckAt = this.way[this.at][2];
      this.tries++; this.going = 'stuck'; this.take = 'back'; this.news = true;
      // (the first time in the soft: some air out of the tyres; not out in three goes: the winch)
      if (this.soft && this.tries === 1) v.setPressure?.(Math.min(v.psi ?? 30, 16));
      if (this.tries > 3 && this.hook()) return c;
      this.bias = this.clear(this.tries < 2 ? 0 : (this.tries % 2 ? 1 : -1) * 0.9);
      if (!this.behind()) this.backing = 2.2 + 0.4 * this.tries; else this.run = 2.5;
    }
    if (this.tries > 7) this.lost += dt;
    return c;
  }

  /** What is coming, over the next stretch of the way. */
  survey(folk, trucks, sp) {
    const { v, world, way } = this, from = way[this.at][2], far = 14 + Math.abs(sp) * 2.2, p = v.pos;
    let ahead = 'open', near = Infinity, h0 = null, soft = 0, wet = 0; this.stop = Infinity;
    const see = (what, d) => { if (ahead === 'open' || (ahead === 'bend' && what !== 'bend') || d < near - 6) { ahead = what; near = d; } };
    const w = v.spec.hull[0].h[0];
    for (let q = this.at; q < way.length && way[q][2] - from < far; q++) {
      const [x, z, s] = way[q], d = s - from, h = world.height(x, z), wl = world.water(x, z), deep = wl > -1e8 ? wl - h : 0, on = world.surfaceAt(x, z);
      if (deep > 0.14) { see('water', d); if (d < 4) wet = 1; } else if (on.name === 'mud') { see('mire', d); if (d < 5) soft = 1; }
      if (q + 3 < way.length) {
        const up = (world.height(way[q + 3][0], way[q + 3][1]) - h) / (3 * STEP); if (d < 3) this.grade = this.grade * 0.6 + up * 0.4;
        if (up > 0.2) see('climb', d); else if (up < -0.2) see('descent', d);
        if (h0 !== null && Math.abs(h - h0) > 0.75 && on.name === 'rock') see('ledge', d);
      }
      if (q > this.at && q + 2 < way.length) { const A = way[q - 1], B = way[q], D = way[q + 2], turn = Math.abs(wrap(Math.atan2(D[0] - B[0], D[1] - B[1]) - Math.atan2(B[0] - A[0], B[1] - A[1]))); if (turn > 0.2 && ahead === 'open') see('bend', d); }
      h0 = h;
    }
    this.soft = soft; this.wet = wet;
    if (!this.tries) { const o = this.clear(this.bias * 0.5); this.bias = Math.abs(o) < 0.1 && Math.abs(this.bias) < 0.4 ? 0 : o; }
    // whoever is on the track: people stop them well short, if they do not step aside; a truck standing there is gone round,
    // one coming is given its half
    this.whom = null;                                          // (who they stop for, where on the way, and which way it goes there)
    let who = null, gap = Infinity; const sight = 6 + sp * sp / 7;          // (as far as it takes to stop, and then some)
    const front = v.spec.hull[0].h[2] + 0.4, fx = v.fwd.x, fz = v.fwd.z, along = (x, z) => (x - p.x) * fx + (z - p.z) * fz, across = (x, z) => (x - p.x) * fz - (z - p.z) * fx;
    for (const f of folk) { const a = along(f.x, f.z) - front, r = Math.abs(across(f.x, f.z)); if (a > -0.5 && a < Math.max(16, sight) && r < w + 0.7 + a * 0.08 && a < gap) { gap = a; who = 'folk'; this.whom = { who: f, x: p.x + fx * (a + front), z: p.z + fz * (a + front), ux: fx, uz: fz }; } }
    // (and by the way itself, round the bend they are about to take, not only straight ahead)
    for (const f of folk) {
      if (Math.hypot(f.x - p.x, f.z - p.z) > 18) continue;
      for (let q = this.at; q < way.length - 1 && way[q][2] - from < 14; q++) {
        const A = way[q], B = way[q + 1], ux = B[0] - A[0], uz = B[1] - A[1], l2 = ux * ux + uz * uz, k = clamp(((f.x - A[0]) * ux + (f.z - A[1]) * uz) / l2, 0, 1), a = A[2] + k * Math.sqrt(l2) - from - front;
        if (Math.hypot(A[0] + ux * k - f.x, A[1] + uz * k - f.z) < w + 0.75 && a > -front * 0.6 && a < gap) { gap = Math.max(-0.4, a); who = 'folk'; const l = Math.sqrt(l2); this.whom = { who: f, x: A[0] + ux * k, z: A[1] + uz * k, ux: ux / l, uz: uz / l }; }
      }
    }
    let side = 0;
    for (const T of trucks) {
      const a = along(T.x, T.z) - front - (T.l || 2.2), vt = T.vx * fx + T.vz * fz, coming = vt < -1, still = Math.hypot(T.vx, T.vz) < 0.6;
      // (till the tail is past it too)
      if (a < -(T.l || 2.2) * 2 - front * 2 - 0.6 || a > Math.max(coming ? 36 : 24, sight)) continue;
      // how far to the left of the way it is, where it is; clear of us as we go by?
      let q = this.at, dq = Infinity; for (let k = Math.max(0, this.at - 5); k < way.length - 1 && way[k][2] - from < Math.max(42, sight + 6); k++) { const e = Math.hypot(way[k][0] - T.x, way[k][1] - T.z); if (e < dq) { dq = e; q = k; } }
      const dir = Math.atan2(way[q + 1][0] - way[q][0], way[q + 1][1] - way[q][1]), r = (T.x - way[q][0]) * Math.cos(dir) - (T.z - way[q][1]) * Math.sin(dir), apart = w + (T.w || 1) + 0.75;
      if (Math.abs(r - this.bias) > apart) continue;
      const by = coming || still ? [r + apart, r - apart].sort((m, n) => Math.abs(m) - Math.abs(n)).find((o) => this.open(q, o)) : undefined;
      if (by !== undefined) side = by - this.bias;
      // (behind it, or no way round)
      if (a > -1 && a < gap && (by === undefined || Math.abs(across(T.x, T.z)) < apart - 0.35)) { gap = a; who = 'rival'; } else if (by !== undefined && !who) who = 'rival';
    }
    this.side += (side - this.side) * (side ? 0.5 : 0.2);
    if (who) {
      ahead = who; const passing = who === 'rival' && Math.abs(side) > 0.3 && gap > 3.4;
      // (they wait a while; then a little nearer at a crawl, never up against them: game/Rides.js gives it up in the end)
      this.stop = passing || gap === Infinity ? Infinity : Math.max(0, gap - (who === 'folk' ? 2.6 : 2.4)); if (!passing && this.waited > (who === 'folk' ? 2.5 : 7)) this.stop = gap > 1.2 ? 0.12 : 0;
    }
    if (this.going === 'rolling' && ahead !== this.ahead) { this.ahead = ahead; this.take = TAKES[ahead][0]; this.news = true; } else this.ahead = ahead;
  }

  /** The offset nearest `want` (m, to the left) at which the next stretch of the way is clear of trunks and posts. */
  clear(want = 0) {
    const { v, world, way } = this, r = v.spec.hull[0].h[0] + 0.3, t = (this._t ||= []);
    let best = 0, least = Infinity;
    for (const o of [0, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2]) {
      let hits = 0;
      for (let q = this.at + 1; q < way.length - 1 && way[q][2] - way[this.at][2] < 15; q++) { const d = Math.atan2(way[q + 1][0] - way[q][0], way[q + 1][1] - way[q][1]); hits += world.treesNear(way[q][0] + Math.cos(d) * o, way[q][1] - Math.sin(d) * o, r, t).length ? 1 : 0; }
      const cost = hits * 5 + Math.abs(o - want); if (cost < least) { least = cost; best = o; }
    }
    return best;
  }

  /** The winch to a tree ahead (true if there is one in reach). */
  hook() {
    const { v, world } = this, p = v.pos, near = []; let best = null, least = Infinity;
    world.treesNear(p.x + v.fwd.x * 11, p.z + v.fwd.z * 11, 12, near);
    for (const o of near) {
      const a = (o.x - p.x) * v.fwd.x + (o.z - p.z) * v.fwd.z, r = Math.abs((o.x - p.x) * v.fwd.z - (o.z - p.z) * v.fwd.x), cost = r + Math.abs(a - 14) * 0.3;
      if (!o.tree || o.r < 0.12 || a < 6 || r > a * 0.8 || cost > least) continue;
      least = cost; best = { x: o.x, z: o.z };
    }
    if (!best || !v.attachWinch('tree', new v.pos.constructor(best.x, world.height(best.x, best.z) + 0.9, best.z))) return false;
    this.hooked = { x: p.x, z: p.z, t: 0 }; this.backing = 0; return true;
  }

  /** On the winch: reeled in, the wheels helping, till they are on their way. */
  haul(dt, sp) {
    const { v, ctrl: c } = this, H = this.hooked, d = Math.hypot(v.pos.x - H.x, v.pos.z - H.z); H.t += dt;
    v.winch.motor = 1; c.throttle = sp < 1 ? 0.35 : 0.15; c.steer *= 0.5;
    if (d > 7 || v.winch.len < 3.5 || H.t > 40) { v.detachWinch(); this.slow = 0; this.run = 2; this.bias = this.clear(0); this.tries = d > 3 ? 0 : this.tries + 1; if (d > 3) { this.going = 'rolling'; this.news = true; } }
    return c;
  }

  /** Whether there is room at o m to the left of the way, round point q of it. */
  open(q, o) {
    const { v, world, way } = this, r = v.spec.hull[0].h[0] + 0.15, t = (this._t ||= []);
    for (let k = Math.max(1, q - 3); k <= Math.min(way.length - 2, q + 3); k++) { const d = Math.atan2(way[k + 1][0] - way[k][0], way[k + 1][1] - way[k][1]), x = way[k][0] + Math.cos(d) * o, z = way[k][1] - Math.sin(d) * o, h = world.height(x, z); if (world.treesNear(x, z, r, t).length || world.water(x, z) > h + 0.3 || Math.abs(h - world.height(way[k][0], way[k][1])) > 1) return false; }
    return true;
  }

  /** Whether somebody stands close by the end of the truck that goes first (on: 1 ahead, -1 backwards). */
  shy(on) { const { v } = this, h = v.spec.hull[0].h; return this.folk.some((f) => { const dx = f.x - v.pos.x, dz = f.z - v.pos.z, a = (dx * v.fwd.x + dz * v.fwd.z) * on; return a > 0 && a < h[2] + 2.2 && Math.abs(dx * v.fwd.z - dz * v.fwd.x) < h[0] + 1; }); }

  /** Whether something is close behind. */
  behind(d = 3.4) { const { v, world } = this, p = v.pos; return world.treesNear(p.x - v.fwd.x * d, p.z - v.fwd.z * d, 1, (this._t ||= [])).length > 0; }

  /** Round on the spot, forward on one lock and back on the other, till they face the way. */
  turnRound(dt, diff, sp) {
    const { v, world, ctrl: c } = this, T = (this.turning ||= { on: 1, t: 0, all: 0, moved: 0, sd: Math.sign(diff) || 1 }), p = v.pos, d = v.spec.hull[0].h[2] + 1.5;
    T.t += dt; T.all += dt; if (sp * T.on > 0.4) T.moved += dt;
    if (Math.abs(diff) < 0.75) { this.turning = null; this.slow = 0; return c; }
    // (a trunk, a drop or a bank, or water a good deal deeper than what they stand in)
    const x = p.x + v.fwd.x * d * T.on, z = p.z + v.fwd.z * d * T.on, h = world.height(x, z), h0 = world.height(p.x, p.z), deep = (q, r, y) => Math.max(0, world.water(q, r) - y);
    const blocked = this.shy(T.on) || world.treesNear(x, z, 1.1, (this._t ||= [])).length > 0 || deep(x, z, h) > Math.max(0.45, deep(p.x, p.z, h0) + 0.2) || Math.abs(h - h0) > 1.3;
    // the other way once they have gone this way a while, or can't: never before they have had the time to get moving
    if (T.moved > 2.4 || (blocked && (T.moved > 0.3 || T.t > 1.6)) || (T.t > 3.2 && Math.abs(sp) < 0.15) || T.t > 7) { T.on = -T.on; T.t = T.moved = 0; }
    c.steer = clamp(-T.sd * T.on, -1, 1);
    const stiff = clamp(T.t * 0.25, 0, 0.45);                       // (more of it, the longer it takes to get going)
    if (T.on > 0) c.throttle = sp < 1.8 ? 0.4 + stiff : 0.05; else if (sp > 0.5) c.brake = 0.7; else c.brake = sp > -1.8 ? 0.45 + stiff : 0.05;
    if (T.on > 0 && sp < -0.5) { c.throttle = 0; c.hold = 0.7; }
    if (T.all > 45) this.lost += dt * 3;
    return c;
  }
}
