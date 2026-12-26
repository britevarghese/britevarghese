// A quick driver (pure): takes a car along a line on the game's own physics as fast as its tyres allow: how fast it can go
// round each bend and brake for the next worked out ahead, the wheel turned for a point further on the faster it goes,
// round what is slower. The police drive like this (game/Pursuit.js), and it is how the medal times of the fast roads were
// found (tools/pars.mjs).
import { GRAVITY } from '../physics/Vehicle.js';
import { gripOn } from '../physics/Tire.js';
import { stations } from '../world/Highway.js';
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), hyp = Math.hypot, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** How hard (in g) a car holds a bend on tarmac, near enough: its tyres' grip, less what a tall one can lean on. */
export const holds = (v, surf) => Math.min(gripOn(surf, v.spec.tyre) * 0.84, (v.tipG || 9) * 0.68);

/**
 * A line to drive: points ([[x, z], ...]) every 5 m or so with how they bend, moved in to the inside of its bends by up to
 * `room` m, and `fast`: the speed for each, none faster than can be braked for the next (lat, brake: in g).
 */
export function raceLine(points, { room = 0, lat = 0.9, brake = 0.8, top = 95, loop = false } = {}) {
  let P = stations(points, 5); const n = P.length;
  if (room) {
    const o = P.map((p, i) => { let k = 0, c = 0; for (let q = -9; q <= 9; q++) { const w = P[loop ? (i + q + n) % n : i + q]; if (w) { k += w.k; c++; } } return clamp(k / c * 420, -1, 1) * room; });
    const pts = P.map((p, i) => { let s = 0, c = 0; for (let q = -8; q <= 8; q++) if (o[i + q] !== undefined) { s += o[i + q]; c++; } return [p.x + p.tz * s / c, p.z - p.tx * s / c]; }); P = stations(pts, 5);
  }
  const g = GRAVITY, v = P.map((p) => Math.min(top, Math.sqrt(lat * g / Math.max(1e-4, Math.abs(p.k)))));
  // (eased: a bend's speed held a little before it and after)
  const w = v.map((_, i) => Math.min(v[Math.max(0, i - 2)], v[Math.max(0, i - 1)], v[i], v[Math.min(v.length - 1, i + 1)], v[Math.min(v.length - 1, i + 2)]));
  for (let pass = 0; pass < (loop ? 2 : 1); pass++) for (let i = w.length - 1; i >= 0; i--) { const q = i + 1 < w.length ? i + 1 : loop ? 0 : i; if (q !== i) w[i] = Math.min(w[i], Math.sqrt(w[q] * w[q] + 2 * brake * g * 5)); }
  P.forEach((p, i) => { p.fast = w[i]; }); P.loop = loop; return P;
}

export class Racer {
  /** v: the car (physics/Vehicle.js); line: raceLine's; pace: 0 to 1, how much of it is used. */
  constructor(v, line, { pace = 1 } = {}) { Object.assign(this, { v, line, pace, at: 0, side: 0, want: 0, stuck: 0, back: 0, over: 0 }); this.ctrl = { throttle: 0, brake: 0, steer: 0, handbrake: 0, analogSteer: true }; this.seek(true); }

  /** Its nearest place on the line: looked for all along it (anew), or just ahead of the last. */
  seek(anew = false) {
    const { line: P, v } = this, n = P.length; let best = Infinity, b = this.at;
    for (let q = anew ? 0 : -4; q < (anew ? n : 14); q++) { const i = anew ? q : P.loop ? (this.at + q + n) % n : this.at + q; if (i < 0 || i >= n) continue; const d = (P[i].x - v.pos.x) ** 2 + (P[i].z - v.pos.z) ** 2; if (d < best) { best = d; b = i; } }
    this.at = b; this.off = Math.sqrt(best); return b;
  }
  /** The point s m further on. */
  on(s) { const P = this.line, n = P.length, i = this.at + s / 5, a = Math.floor(i), t = i - a, p = P[P.loop ? a % n : Math.min(n - 1, a)], q = P[P.loop ? (a + 1) % n : Math.min(n - 1, a + 1)]; const o = (this._on ||= {}); o.x = p.x + (q.x - p.x) * t; o.z = p.z + (q.z - p.z) * t; o.tx = p.tx; o.tz = p.tz; o.k = p.k; o.fast = p.fast; return o; }
  get left() { return this.line.loop ? Infinity : (this.line.length - 1 - this.at) * 5; }

  /** What it does with the pedals and the wheel this moment. others: [{ x, z, vx, vz, l, w }]; room: m it may move over either way. */
  drive(dt, others = [], { room = 0, cap = Infinity } = {}) {
    const { v, ctrl: c } = this, sp = v.vel.dot(v.fwd), P = this.line; this.seek();
    // what is in the way: over to the side with more room, or behind it
    let slow = Infinity, want = this.want;
    if (others.length) {
      const h = this.on(0), reach = 18 + Math.max(0, sp) * 1.7; let near = Infinity, o = null;
      for (const T of others) {
        const dx = T.x - v.pos.x, dz = T.z - v.pos.z, f = dx * h.tx + dz * h.tz; if (f < 1 || f > reach) continue; const q = this.on(f), a = (T.x - q.x) * q.tz - (T.z - q.z) * q.tx, going = T.vx * h.tx + T.vz * h.tz, close = sp - going;
        if (Math.abs(a - this.side) > T.w + v.spec.hull[0].h[0] + 0.8 || close < 0.5 || f / close > 3.4) continue; if (f < near) { near = f; o = { T, a, going, f }; }
      }
      if (o) { const need = o.T.w + v.spec.hull[0].h[0] + 0.9, L = o.a + need, R = o.a - need, canL = L <= room, canR = R >= -room; if (canL || canR) want = canL && (!canR || Math.abs(L - this.side) < Math.abs(R - this.side)) ? L : R; else slow = Math.sqrt(Math.max(0, o.going) ** 2 + 2 * 7 * Math.max(0, o.f - o.T.l - 5)); this.over = 1.2; } else if ((this.over -= dt) <= 0) want = 0;
    } else want = 0;
    this.want = want; this.side += clamp(want - this.side, -1, 1) * Math.min(1, dt * (2.2 + sp * 0.05)) * (Math.abs(want - this.side) > 1 ? 1.6 : 1);
    // how fast: the line's own pace a little way on (what the car does now shows a moment later)
    const fast = Math.min(this.on(Math.max(0, sp) * 0.18).fast, this.on(Math.max(0, sp) * 0.6).fast + 5) * Math.sqrt(this.pace), go = Math.min(fast, slow, cap, this.off > 6 + Math.abs(this.side) ? Math.max(14, fast * 0.55) : 1e9), e = go - sp;
    c.throttle = clamp(e * 0.45 + (e > 0 ? 0.12 : 0), 0, 1); c.brake = e < -0.6 ? clamp(-e * 0.16, 0, 1) : 0; c.handbrake = 0;
    // the wheel: for a point ahead, and the turn it asks for held to
    const look = clamp(5 + sp * 0.62, 7, 58), t = this.on(look), away = this.side + (this.sway || 0), tx = t.x + t.tz * away, tz = t.z - t.tx * away, dx = tx - v.pos.x, dz = tz - v.pos.z, L = hyp(dx, dz) || 1;
    // (off the way it is going, not the way it points: a car a little sideways is not lost)
    const way = sp > 6 ? Math.atan2(v.vel.x, v.vel.z) : Math.atan2(v.fwd.x, v.fwd.z), al = wrap(Math.atan2(dx, dz) - way), wb = v.axles[0].zc - v.axles[1].zc, turn = Math.abs(al) > 1.4, k = 2 * (turn ? Math.sign(al) : Math.sin(al)) / L, yaw = v.angVel.dot(v.up), V = Math.max(3, sp);
    const slip = sp > 6 ? wrap(Math.atan2(v.fwd.x, v.fwd.z) - way) : 0, d = Math.atan(wb * k) + 0.0016 * k * V * V + clamp((k * V - yaw) * 0.09, -0.12, 0.12) - slip * 0.35;
    c.steer = clamp(-d / v.axles[0].spec.steer, -1, 1);
    if (Math.abs(slip) > 0.16 && sp > 8) c.throttle *= 0.35;
    // (pointing the wrong way: round first, gently)
    if (turn) { const e2 = 7 - sp; c.throttle = clamp(e2 * 0.3, 0, 0.6); c.brake = e2 < -1.5 ? clamp(-e2 * 0.15, 0, 1) : 0; }
    // stood against something: back, the wheel the other way, and on again
    if (this.back > 0) { this.back -= dt; c.throttle = 0; c.brake = 0.8; c.steer = clamp(wrap(Math.atan2(dx, dz) - Math.atan2(v.fwd.x, v.fwd.z)) * 1.5, -1, 1); return c; }
    this.stuck = Math.abs(sp) < 1 && go > 4 ? this.stuck + dt : 0; if (this.stuck > 1.6) { this.stuck = 0; this.back = 1.5; }
    return c;
  }
}
