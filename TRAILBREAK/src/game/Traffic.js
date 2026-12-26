// The traffic of a highway map (pure: render/TrafficView.js draws it): cars in their lanes on its roads, about as fast as people drive,
// keeping their distance, moving over for a slower one, turning off onto the side roads and out of them, pulling over for a
// siren. They live within a kilometre of the player: let go of behind, put on far ahead. One that is hit slides and spins as
// its weight and yours say, and stands there with its hazards on.
import { V3, Quat } from '../physics/math.js';
import { stations } from '../world/Highway.js';

const hyp = Math.hypot, clamp = (x, a, b) => (x < a ? a : x > b ? b : x), wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI)), STEP = 6;
/** What there is on the road: the car (public/assets/traffic), how many of it there are to others, how fast it goes to most, its paints. */
export const KINDS = [
  { id: 'prado', n: 3, pace: 1 }, { id: 'drover', n: 2, pace: 0.96 }, { id: 'roxx', n: 2, pace: 1 }, { id: 'sti', n: 3, pace: 1.1 }, { id: 'm3e30', n: 3, pace: 1.06 }, { id: 'hauler', n: 1.4, pace: 0.92 }, { id: 'bruiser', n: 1.6, pace: 0.98 }, { id: 'nsx', n: 1, pace: 1.18 }, { id: 'gclass', n: 1.4, pace: 1.08 }, { id: 'rhino', n: 1, pace: 0.72, slow: true },
];
export const PAINTS = [0xe9e9e6, 0xe9e9e6, 0xb9bdc0, 0x8b9094, 0x3a3d41, 0x1c1d20, 0x7c1b1b, 0x234a7c, 0x2f5a48, 0xa8763a, 0x5a6b78, 0xd8d2bf];
const KEEP = 1000, MAKE = [430, 900], GAP = 34;                 // m: let go of beyond; put on between; no nearer to another

/**
 * The roads as traffic takes them: routes ([[name, ...], ...]: roads that carry on into each other; a first that comes round to itself is
 * a ring), trails (the world's), and where one ends on another.
 */
export function network(trails, routes) {
  const R = routes.map((names) => {
    const T = names.map((n) => trails.find((t) => t.name === n)).filter(Boolean); if (!T.length) return null; let pts = [];
    for (const t of T) { const p = t.points.map((q) => [q[0] ?? q.x, q[1] ?? q.z]), e = pts.at(-1); if (!e) pts = [...p]; else { const f = hyp(p[0][0] - e[0], p[0][1] - e[1]), b = hyp(p.at(-1)[0] - e[0], p.at(-1)[1] - e[1]); pts.push(...(b < f ? p.reverse() : p).slice(1)); } }
    const loop = hyp(pts[0][0] - pts.at(-1)[0], pts[0][1] - pts.at(-1)[1]) < 30, P = stations(pts, STEP); return { name: names.join(' + '), P, L: P.at(-1).s, loop, lanes: T[0].lanes, width: T[0].width, joins: [] };
  }).filter(Boolean);
  // (each end of a road that is no ring, and the road it comes to)
  for (const r of R) if (!r.loop) r.ends = [0, 1].map((e) => {
    const p = e ? r.P.at(-1) : r.P[0]; let best = null; for (const q of R) if (q !== r) q.P.forEach((s) => { const d = hyp(s.x - p.x, s.z - p.z); if (d < 26 && (!best || d < best.d)) best = { d, r: q, s: s.s }; });
    if (best) { const m = r.P[e ? Math.max(0, r.P.length - 8) : Math.min(r.P.length - 1, 7)], at = place(best.r, best.s); best.side = Math.sign((m.x - at.x) * at.tz - (m.z - at.z) * at.tx) || 1; best.r.joins.push({ s: best.s, side: best.side, r, e }); } return best;
  });
  return R;
}
/** The point s along a route (round a ring), and the way it runs there. */
export function place(r, s, out = {}) {
  if (r.loop) s = ((s % r.L) + r.L) % r.L; const n = r.P.length, i = clamp(s / r.L * (n - 1), 0, n - 1), a = r.P[Math.min(n - 2, Math.floor(i))], b = r.P[Math.min(n - 1, Math.floor(i) + 1)], t = i - Math.min(n - 2, Math.floor(i));
  out.x = a.x + (b.x - a.x) * t; out.z = a.z + (b.z - a.z) * t; const tx = a.tx + (b.tx - a.tx) * t, tz = a.tz + (b.tz - a.tz) * t, l = hyp(tx, tz) || 1; out.tx = tx / l; out.tz = tz / l; out.k = a.k + (b.k - a.k) * t; return out;
}
/** Where a lane runs: m to the left of the road's middle (everyone keeps right). lane 0: by the middle; 1: the outer one. */
export const laneAt = (r, dir, lane) => -dir * (r.lanes >= 4 ? r.width * (lane ? 0.74 : 0.26) : r.width * 0.5);

const _p = {}, _q = {};
export class Traffic {
  /** world: heights and walls; roads: network's; most: how many cars at a time; cars: { id: { l, w, up, h, mass } } (assets/traffic/cars.json); rand. */
  constructor({ world, roads, cars, most = 18, rand = Math.random }) { Object.assign(this, { world, roads, spec: cars, most, rand }); this.cars = []; this.n = 0; this.next = 0; this.first = true; this.kinds = KINDS.filter((k) => cars[k.id]); this.hits = []; }

  pick() { const all = this.kinds.reduce((a, k) => a + k.n, 0); let q = this.rand() * all; return this.kinds.find((k) => (q -= k.n) <= 0) || this.kinds[0]; }

  /** One put on a road, m from the player within [a, b]; null if this try found no place. */
  add(eye, a, b, bias) {
    const all = this.roads.reduce((s, r) => s + r.L * (r.lanes >= 4 ? 2.2 : 1), 0); let q = this.rand() * all, r = this.roads.find((t) => (q -= t.L * (t.lanes >= 4 ? 2.2 : 1)) <= 0) || this.roads[0];
    // (a place on it near enough: tried a few times)
    for (let i = 0; i < 10; i++) {
      const s = this.rand() * r.L, p = place(r, s, _p), dx = p.x - eye.x, dz = p.z - eye.z, d = hyp(dx, dz); if (d < a || d > b) continue;
      // (more of them ahead of where you are going than behind)
      if (bias && dx * eye.vx + dz * eye.vz < 0 && this.rand() < 0.6) continue; if (!r.loop && (s < 60 || s > r.L - 60)) continue;
      const dir = this.rand() < 0.5 ? 1 : -1, k = this.pick(), lane = r.lanes >= 4 ? (k.slow || this.rand() < 0.55 ? 1 : 0) : 0; if (this.cars.some((c) => c.r === r && c.dir === dir && Math.abs(this.gap(r, c.s, s)) < GAP)) continue;
      const S = this.spec[k.id], c = { id: 8000 + this.n++, kind: k.id, k, S, l: S.l, w: S.w, r, dir, lane, s, paint: PAINTS[Math.floor(this.rand() * PAINTS.length)], mood: 0.9 + 0.22 * this.rand(), v: 0, o: laneAt(r, dir, lane), free: null, still: 0, hazard: 0, brake: 0, exit: null, spun: 0, pos: new V3(), quat: new Quat(), vel: new V3(), vx: 0, vz: 0, yaw: 0, x: 0, z: 0, tilt: 0, lean: 0, y: 0 };
      c.v = this.wish(c); const off = c.o; c.x = p.x + p.tz * off; c.z = p.z - p.tx * off; c.yaw = Math.atan2(p.tx * dir, p.tz * dir); this.cars.push(c); this.stand(c); return c;
    }
    return null;
  }
  /** From s to t along a road, the short way round a ring. */
  gap(r, s, t) { let d = t - s; if (r.loop) d -= r.L * Math.round(d / r.L); return d; }
  /** How fast it would go with nobody about: the lane, the car, its driver, and the bend. */
  wish(c) { const k = Math.abs(place(c.r, c.s + c.dir * 18, _q).k), base = c.r.lanes >= 4 ? (c.lane ? 25.5 : 30.5) : 19; return Math.min(base * c.k.pace * c.mood, Math.sqrt(3 / Math.max(1e-4, k))); }

  /** dt s on. eyes: the players ([{ x, z, vx, vz }], ours first); bodies: what else is on the road ([{ x, z, vx, vz, l, w, yaw, mass, siren, hit(dvx, dvz) }]). */
  update(dt, eyes, bodies = []) {
    const E = eyes[0]; dt = Math.min(dt, 0.05);
    for (let i = this.cars.length - 1; i >= 0; i--) { const c = this.cars[i]; if (eyes.every((e) => hyp(c.x - e.x, c.z - e.z) > (c.still > 12 ? 320 : KEEP)) || c.gone) this.cars.splice(i, 1); }
    if (this.first) { this.first = false; for (let i = 0; i < this.most * 6 && this.cars.length < this.most; i++) this.add(E, 90, MAKE[1]); }
    else if ((this.next -= dt) <= 0) { this.next = 0.25; for (let i = 0; i < 3 && this.cars.length < this.most; i++) if (this.add(E, ...MAKE, hyp(E.vx, E.vz) > 6)) break; }
    for (const c of this.cars) { if (c.free) this.slide(c, dt, bodies); else this.drive(c, dt, bodies); this.stand(c); }
    for (const c of this.cars) for (const b of bodies) this.meet(c, b);
  }

  drive(c, dt, bodies) {
    const r = c.r, h = place(r, c.s, _p), fx = h.tx * c.dir, fz = h.tz * c.dir; let want = this.wish(c), siren = false;
    // whoever is ahead in its lane: at their pace, two seconds behind; the lane beside looked at
    let lead = 1e9, lv = 0, other = 1e9, back = 1e9;
    const seen = (ds, o, v, half) => { const d = ds * c.dir, mine = Math.abs(o - laneAt(r, c.dir, c.lane)) < 1.9 + half, next = r.lanes >= 4 && Math.abs(o - laneAt(r, c.dir, 1 - c.lane)) < 1.9 + half; if (mine && d > 0 && d < lead) { lead = d; lv = v; } if (next) { if (d > 0) other = Math.min(other, d); else back = Math.min(back, -d); } };
    for (const q of this.cars) if (q !== c && q.r === r) { const ds = this.gap(r, c.s, q.s); if (Math.abs(ds) < 140) seen(ds, q.o, q.vx * fx + q.vz * fz, 0); }
    for (const b of bodies) { const dx = b.x - c.x, dz = b.z - c.z; if (dx * dx + dz * dz > 26000) continue; const f = dx * h.tx + dz * h.tz, a = place(r, c.s + f, _q), o = (b.x - a.x) * a.tz - (b.z - a.z) * a.tx; if (Math.abs(o) < r.width + 3) seen(f, o, b.vx * fx + b.vz * fz, b.w - 0.8); if (b.siren && hyp(dx, dz) < 110) siren = true; }
    if (r.lanes >= 4) {
      // moving over: past a slow one, back out again, out of the way of a siren
      if ((c.moved = (c.moved || 0) - dt) <= 0) { const free = other > 30 + c.v && back > 24 + c.v * 0.4; if (c.lane === 1 && !c.k.slow && !siren && !c.exit && lead < 26 + c.v * 1.4 && lv < want - 3 && free) { c.lane = 0; c.moved = 5; } else if (c.lane === 0 && free && (siren || (lead > 90 && this.rand() < dt * 0.12))) { c.lane = 1; c.moved = siren ? 3 : 8; } }
      // turning off: thought of on the way to a side road on its own side
      if (!c.exit) for (const J of r.joins) { const d = this.gap(r, c.s, J.s) * c.dir; if (d > 90 && d < 190 && J.side === -c.dir && J !== c.passed) { c.passed = J; if (this.rand() < 0.22) { c.exit = J; c.lane = 1; } } }
    }
    if (siren) want *= 0.62;
    if (c.exit) { const d = this.gap(r, c.s, c.exit.s) * c.dir; want = Math.min(want, Math.sqrt(64 + 2 * 2.6 * Math.max(0, d - 14))); if (d < 11) { const J = c.exit; c.exit = null; if (d > -16) { c.r = J.r; c.dir = J.e ? -1 : 1; c.s = J.e ? J.r.L - 12 : 12; c.lane = 0; c.turn = 1; } } }
    // the end of its road: onto the one it comes to, once there is room, or away
    if (!r.loop) {
      const e = c.dir > 0 ? 1 : 0, left = e ? r.L - c.s : c.s, J = r.ends[e]; 
      if (left < 130) {
        const dir = J?.side < 0 ? 1 : -1, stop = (J?.r.width || 0) + c.l + 2.5, busy = J && left < 34 && (c.wait || 0) < 9 && (this.cars.some((q) => q !== c && q.r === J.r && q.dir === dir && (() => { const d = this.gap(J.r, J.s, q.s) * dir; return d > -110 && d < 14; })()) || bodies.some((b) => hyp(b.x - c.x, b.z - c.z) < 40 && hyp(b.vx, b.vz) > 4));
        want = Math.min(want, Math.sqrt((busy ? 0 : 30) + 2 * 2.6 * Math.max(0, left - stop))); if (busy && c.v < 1) c.wait = (c.wait || 0) + dt;
        if (left < stop - 1 && !busy) { if (!J) c.gone = true; else { c.wait = 0; c.r = J.r; c.dir = dir; c.s = J.s; c.lane = J.r.lanes >= 4 ? 1 : 0; c.turn = 1; c.passed = null; } }
      }
    }
    const room = lead - 2 * c.l - 1.5; if (room < 90) want = Math.min(want, Math.max(0, lv + (room - Math.max(3, c.v * 1.3)) * 0.45));
    const a = clamp((want - c.v) * 0.9, want < c.v - 6 || room < 6 ? -8.5 : -4.2, 2.1); c.v = Math.max(0, c.v + a * dt); c.brake = a < -0.9 || (c.v < 0.5 && want < 0.5) ? 1 : 0;
    // the wheel: for a point of its lane a little ahead
    const R = c.r, lane = laneAt(R, c.dir, c.lane); c.lay = c.lay === undefined || c.turn ? lane : c.lay + clamp(lane - c.lay, -1.5 * dt, 1.5 * dt); c.turn = 0; const look = 5 + c.v * 0.55, g = place(R, c.s + look * c.dir, _q), tx = g.x + g.tz * c.lay, tz = g.z - g.tx * c.lay, to = wrap(Math.atan2(tx - c.x, tz - c.z) - c.yaw), rate = clamp(to * 2.4, -1, 1) * Math.min(1.1, c.v * 0.19);
    c.yaw += rate * dt; c.x += Math.sin(c.yaw) * c.v * dt; c.z += Math.cos(c.yaw) * c.v * dt; c.vx = Math.sin(c.yaw) * c.v; c.vz = Math.cos(c.yaw) * c.v; c.lean += (clamp(-rate * c.v * 0.006, -0.05, 0.05) - c.lean) * Math.min(1, dt * 5); c.nod = (c.nod || 0) + (clamp(-a * 0.004, -0.016, 0.03) - (c.nod || 0)) * Math.min(1, dt * 6);
    const m = place(R, c.s, _q); c.s += (c.x - m.x) * m.tx + (c.z - m.z) * m.tz; if (R.loop) c.s = ((c.s % R.L) + R.L) % R.L; else c.s = clamp(c.s, 0, R.L); const n = place(R, c.s, _q); c.o = (c.x - n.x) * n.tz - (c.z - n.z) * n.tx; c.spun += c.v * dt;
  }

  /** Knocked loose: it slides on its tyres, turns as it was turned, is stopped by the barriers, and stands. */
  slide(c, dt, bodies) {
    const F = c.free; F.t += dt; let v = hyp(F.vx, F.vz); const f = Math.sin(c.yaw) * F.vx + Math.cos(c.yaw) * F.vz, s = Math.cos(c.yaw) * F.vx - Math.sin(c.yaw) * F.vz, grip = v > 0.05 ? (Math.abs(s) / v * 7.4 + Math.abs(f) / v * (F.t < 0.5 ? 2 : 4.6)) * dt : 0;
    if (v > 0) { const k = Math.max(0, v - grip) / v; F.vx *= k; F.vz *= k; } F.w *= Math.exp(-dt * 1.5); if (Math.abs(F.w) > 0.02) F.w -= Math.sign(F.w) * Math.min(Math.abs(F.w), 0.8 * dt);
    c.x += F.vx * dt; c.z += F.vz * dt; c.yaw += F.w * dt; c.lean += (clamp(s * 0.012, -0.09, 0.09) - c.lean) * Math.min(1, dt * 6); c.nod = (c.nod || 0) * Math.exp(-dt * 4); c.vx = F.vx; c.vz = F.vz; c.v = 0; c.hazard = 1; c.brake = 1;
    this.world.wallsNear?.(c.x, c.z, c.l + 1, (x0, z0, x1, z1, y0, y1, h) => { if (c.y > Math.max(y0, y1) + h) return; const l = hyp(x1 - x0, z1 - z0) || 1, ux = (x1 - x0) / l, uz = (z1 - z0) / l, d = (c.x - x0) * uz - (c.z - z0) * ux, along = (c.x - x0) * ux + (c.z - z0) * uz; if (along < 0 || along > l) return; const side = d > 0 ? 1 : -1, nx = uz * side, nz = -ux * side, half = Math.abs(Math.sin(c.yaw) * nx + Math.cos(c.yaw) * nz) * c.l + Math.abs(Math.cos(c.yaw) * nx - Math.sin(c.yaw) * nz) * c.w, deep = half - Math.abs(d); if (deep <= 0 || deep > half) return; c.x += nx * deep; c.z += nz * deep; const into = F.vx * nx + F.vz * nz; if (into < 0) { F.vx -= nx * into * 1.25; F.vz -= nz * into * 1.25; F.w *= 0.7; } });
    if (v < 0.4 && Math.abs(F.w) < 0.1) { c.still += dt; F.vx = F.vz = F.w = 0; c.vx = c.vz = 0; } else c.still = 0;
    // (a tap, and it is still on its road and pointing along it: on it goes after a while)
    if (c.still > 5 && !F.hard) { let s = c.s, best = 1e9; for (let q = -12; q <= 12; q++) { const p = place(c.r, c.s + q * 6, _p), d = hyp(p.x - c.x, p.z - c.z); if (d < best) { best = d; s = c.s + q * 6; } } const p = place(c.r, s, _q), off = (c.x - p.x) * p.tz - (c.z - p.z) * p.tx; if (Math.abs(off) < c.r.width && Math.abs(wrap(Math.atan2(p.tx * c.dir, p.tz * c.dir) - c.yaw)) < 0.7 && !bodies.some((b) => hyp(b.x - c.x, b.z - c.z) < 9)) { c.s = c.r.loop ? ((s % c.r.L) + c.r.L) % c.r.L : clamp(s, 0, c.r.L); c.free = null; c.hazard = 0; c.still = 0; c.lay = off; } }
  }

  /** Two boxes on the ground, met: this one given its share of the blow. */
  meet(c, b) {
    const dx = c.x - b.x, dz = c.z - b.z, R = c.l + b.l + 0.6; if (dx * dx + dz * dz > R * R || (b.y !== undefined && Math.abs(b.y - c.y) > 2.2)) return;
    const ax = [[Math.sin(c.yaw), Math.cos(c.yaw)], [Math.cos(c.yaw), -Math.sin(c.yaw)], [Math.sin(b.yaw), Math.cos(b.yaw)], [Math.cos(b.yaw), -Math.sin(b.yaw)]], reach = (n, y, l, w) => Math.abs(n[0] * Math.sin(y) + n[1] * Math.cos(y)) * l + Math.abs(n[0] * Math.cos(y) - n[1] * Math.sin(y)) * w; let deep = 1e9, n = null;
    for (const a of ax) { const d = dx * a[0] + dz * a[1], o = reach(a, c.yaw, c.l, c.w) + reach(a, b.yaw, b.l, b.w) - Math.abs(d); if (o <= 0) return; if (o < deep) { deep = o; n = d >= 0 ? a : [-a[0], -a[1]]; } }
    const M = b.mass || 1600, m = c.S.mass, k = M / (M + m), into = (b.vx - c.vx) * n[0] + (b.vz - c.vz) * n[1]; c.x += n[0] * deep * 0.6; c.z += n[1] * deep * 0.6; if (into <= 0.15) { if (!c.free && c.v < 1) c.still = 0; return; }
    const F = (c.free ||= { vx: c.vx, vz: c.vz, w: 0, t: 0, hard: false }), j = into * k * 1.12; F.vx += n[0] * j; F.vz += n[1] * j; F.t = 0; if (into > 7) F.hard = true;
    // (where it was struck, from its middle: turned about it)
    const px = clamp((b.x + n[0] * b.l) - c.x, -c.l, c.l), pz = clamp((b.z + n[1] * b.l) - c.z, -c.l, c.l), cross = pz * n[0] - px * n[1]; F.w = clamp(F.w + cross * j / (c.l * c.l * 1.5), -4.2, 4.2); if (into > 1.2) this.hits.push({ car: c, by: b, speed: into });
  }

  /** Set on the road as it lies there. */
  stand(c) {
    const W = this.world, s = Math.sin(c.yaw), q = Math.cos(c.yaw), a = c.l * 0.62, b = c.w * 0.8, hf = W.height(c.x + s * a, c.z + q * a), hb = W.height(c.x - s * a, c.z - q * a), hl = W.height(c.x + q * b, c.z - s * b), hr = W.height(c.x - q * b, c.z + s * b);
    c.y = (hf + hb) / 2; const pitch = Math.atan2(hb - hf, 2 * a) + (c.nod || 0) * -1, roll = Math.atan2(hl - hr, 2 * b) + c.lean, cy = Math.cos(c.yaw / 2), sy = Math.sin(c.yaw / 2), cp = Math.cos(pitch / 2), sp = Math.sin(pitch / 2), cr = Math.cos(roll / 2), sr = Math.sin(roll / 2);
    // (turned, then nosed, then leaned: YXZ)
    c.quat.set(cy * sp * cr + sy * cp * sr, sy * cp * cr - cy * sp * sr, cy * cp * sr - sy * sp * cr, cy * cp * cr + sy * sp * sr); c.pos.set(c.x, c.y + c.S.up, c.z); c.vel.set(c.vx, 0, c.vz);
  }

  /** One as the cars that may touch it see it: the ball-shaped lumps of its body (physics/Vehicle.js others). */
  body(c) {
    if (!c.spheres) { const L = [], r = Math.min(0.55, c.w * 0.6), y = -c.S.up + 0.35 + r, n = Math.max(3, Math.round(c.l * 2 / 0.9)); for (let i = 0; i <= n; i++) for (const s of [-1, 1]) L.push({ c: new V3(s * (c.w - r), y, -c.l + r + (2 * c.l - 2 * r) * i / n), r }); c.spheres = L; } return c;
  }
}

