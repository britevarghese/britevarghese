// The scout drone: how it flies. It goes where the sticks say as a camera drone does (it holds its height and its place let go of), keeps itself off the ground, the water and the trees, has a battery
// and a radio that reaches so far, and comes home by itself while there is still enough in it to get there. Pure: the land is told to it. core/Scout.js flies it, shows its picture and hears it.
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), ease = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Battery (s of hovering), how much sooner it is full again than it was empty, how far its radio reaches (m), how high it may go over the ground (m). */
export const BATTERY = 210, CHARGE = 2.5, REACH = 480, CEILING = 110;
const FAST = 19, CRUISE = 11, HOME = 13, PUSH = 7.5, CLEAR = 1.4;

export class Drone {
  /** land: { ground(x, z): the ground or the water on it (m), trunks(x, z, r): [{ x, z, r, y, h }] (y: its foot; h: a tree's height, none for a post) }. */
  constructor(land) { this.land = land; this.state = 'off'; this.charge = BATTERY; this.p = { x: 0, y: 0, z: 0 }; this.v = { x: 0, y: 0, z: 0 }; this.yaw = 0; this.look = -0.3; this.t = 0; this.home = { x: 0, y: 0, z: 0 }; this.turn = 0; this.why = ''; }
  get flying() { return this.state !== 'off'; }
  /** How far it is from the car, over the ground (m). */
  get away() { return Math.hypot(this.p.x - this.home.x, this.p.z - this.home.z); }
  /** How good its picture still is, 1 to 0. */
  get signal() { return 1 - 0.92 * ease(REACH * 0.68, REACH * 1.04, this.away); }
  /** What it needs to get home from here (s of battery): the climb, the way, the landing, and a little over. */
  get needs() { const top = this.over(); return this.away / HOME * 1.15 + Math.max(0, top - this.p.y) / 5 + (Math.max(top, this.p.y) - this.home.y) / 3.2 + 9; }

  /** Up from the car's roof (x, y, z), its nose the way yaw says. False: it is not charged enough. */
  launch(x, y, z, yaw) { if (this.flying || this.charge < BATTERY * 0.2) return false; Object.assign(this.p, { x, y, z }); Object.assign(this.home, { x, y, z }); this.v.x = this.v.y = this.v.z = 0; this.yaw = yaw; this.look = -0.25; this.turn = 0; this.t = 0; this.state = 'up'; this.why = ''; return true; }
  /** Home, for a reason ('' asked; 'battery'). */
  recall(why = '') { if (this.state === 'fly' || this.state === 'up') { this.state = 'home'; this.why = why; this.safe = this.over(); } }
  /** The height that clears all that is on the way home. */
  over() { let y = this.home.y + 6; const n = Math.max(2, Math.ceil(this.away / 14)); for (let i = 0; i <= n; i++) { const k = i / n; y = Math.max(y, this.land.ground(this.p.x + (this.home.x - this.p.x) * k, this.p.z + (this.home.z - this.p.z) * k) + 22); } return y; }

  /** dt s on, the car where it is (it may be towed, or roll). c: { ahead, turn, rise: -1 to 1, fast, lookX, lookY: rad }. */
  step(dt, c, car = null) {
    if (this.state === 'off') { this.charge = Math.min(BATTERY, this.charge + dt * CHARGE); return; } if (car) Object.assign(this.home, car);
    const P = this.p, V = this.v; this.t += dt; const going = Math.hypot(V.x, V.z); this.charge = Math.max(0, this.charge - dt * (1 + 0.35 * ease(CRUISE, FAST, going) + 0.12 * clamp(V.y / 5, 0, 1)));
    let wx = 0, wz = 0, wy = 0, hold = PUSH;
    if (this.state === 'up') { wy = 3.2; if (P.y > this.home.y + 3.4) this.state = 'fly'; }
    if (this.state === 'fly' || this.state === 'up') {
      this.turn += (clamp(-(c.turn || 0), -1, 1) * 1.55 - this.turn) * Math.min(1, dt * 6); this.yaw += this.turn * dt - (c.lookX || 0); this.look = clamp(this.look - (c.lookY || 0), -1.5, 0.45);
      if (this.state === 'fly') { const s = clamp(c.ahead || 0, -1, 1) * (c.fast ? FAST : CRUISE); wx = Math.sin(this.yaw) * s; wz = Math.cos(this.yaw) * s; wy = clamp(c.rise || 0, -1, 1) * (c.rise > 0 ? 5 : 4); }
      // (its radio's reach: no further out, only back or round)
      const d = this.away; if (d > REACH) { const ox = (P.x - this.home.x) / d, oz = (P.z - this.home.z) / d, out = wx * ox + wz * oz; if (out > 0) { wx -= out * ox; wz -= out * oz; } if (d > REACH + 6) { wx -= ox * 2; wz -= oz * 2; } }
      if (this.charge < this.needs) this.recall('battery');
    }
    if (this.state === 'home') {
      const dx = this.home.x - P.x, dz = this.home.z - P.z, d = Math.hypot(dx, dz); this.look += (-0.35 - this.look) * Math.min(1, dt * 1.5);
      if (d > 1.2 && P.y < this.safe - 1.5 && d > 8) wy = 5; else if (d > 0.35) { const s = Math.min(HOME, Math.max(0.6, d * 0.7)); wx = dx / d * s; wz = dz / d * s; if (d > 8) { wy = clamp(this.safe - P.y, -2, 5); let a = Math.atan2(dx, dz) - this.yaw; a -= Math.PI * 2 * Math.round(a / (Math.PI * 2)); this.yaw += clamp(a, -1.6 * dt, 1.6 * dt); } }
      if (d < 2.5) { const up = P.y - this.home.y; wy = -clamp(up * 0.7, 0.55, 4.5); if (up < 0.12 && d < 1) { this.state = 'off'; V.x = V.y = V.z = 0; return; } hold = 5; }
      else if (d <= 8) wy = clamp(this.safe - P.y, -1.5, 3);
    }
    if (this.state === 'fly') wy = Math.min(wy, (this.land.ground(P.x, P.z) + CEILING - P.y) * 0.8);
    // over the crowns: flown into one it climbs, unless told to go down (low enough, it goes along under them)
    if (this.state === 'fly' && !(c.rise < 0) && (wx || wz)) { const s = Math.hypot(wx, wz); for (const t of this.land.trunks(P.x + wx / s * 5, P.z + wz / s * 5, 6)) { if (!t.h || P.y > t.y + t.h + 0.8 || P.y < t.y + t.h * 0.3) continue; const dx = t.x - P.x, dz = t.z - P.z, on = (dx * wx + dz * wz) / s, off = Math.abs(dx * wz - dz * wx) / s, r = 1 + t.h * 0.17; if (on > -r && on < r + 6 && off < r) { wy = Math.max(wy, 5); if (on > 0) { wx *= 0.45; wz *= 0.45; } break; } } }
    // off the trunks: it turns aside, and stops short of one it is flown straight at
    if (P.y < this.land.ground(P.x, P.z) + 26) for (const t of this.land.trunks(P.x, P.z, 7)) { const dx = P.x - t.x, dz = P.z - t.z, d = Math.hypot(dx, dz) || 1e-3, gap = d - t.r - 0.45; if (gap > 5) continue; const nx = dx / d, nz = dz / d, most = Math.max(0, gap) * 1.6, at = -(wx * nx + wz * nz); if (at > most) { wx += (at - most) * nx; wz += (at - most) * nz; } const now = -(V.x * nx + V.z * nz); if (now > most + 1) { const k = Math.min(now - most, 30 * dt); V.x += nx * k; V.z += nz * k; } if (gap < 0) { P.x -= nx * gap; P.z -= nz * gap; if (now > 0) { V.x += nx * now; V.z += nz * now; } } }
    const step = (a, b) => a + clamp(b - a, -hold * dt, hold * dt); V.x = step(V.x, wx); V.z = step(V.z, wz); V.y = step(V.y, wy); P.x += V.x * dt; P.y += V.y * dt; P.z += V.z * dt;
    // off the ground: up in time where it rises ahead, and never closer than a man's height is from it (but by the car, to land)
    const landing = this.state === 'home' && this.away < 2.5, floor = landing ? this.home.y : Math.max(this.land.ground(P.x, P.z), this.land.ground(P.x + V.x * 0.55, P.z + V.z * 0.55), this.land.ground(P.x + V.x * 1.1, P.z + V.z * 1.1) - 1.5) + CLEAR;
    if (P.y < floor && !(this.state === 'up' && this.t < 3)) { const lift = Math.min(floor - P.y, Math.max(6, going * 0.95) * dt); P.y += lift; V.y = Math.max(V.y, 0); const under = this.land.ground(P.x, P.z) + (landing ? 0 : 0.5); if (!landing && P.y < under) P.y = under; }
    if (this.charge <= 0 && this.state !== 'home') this.recall('battery');
  }
}

/** Where a look from (x, y, z) along (dx, dy, dz) meets the ground: { x, z, d }, or null (the sky, or too far). */
export function meets(ground, x, y, z, dx, dy, dz, most = 700) { let was = 0; for (let d = 1.5; d < most; d += Math.max(0.8, d * 0.025)) { if (y + dy * d < ground(x + dx * d, z + dz * d)) { let a = was, b = d; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (y + dy * m < ground(x + dx * m, z + dz * m)) b = m; else a = m; } return { x: x + dx * b, z: z + dz * b, d: b }; } was = d; } return null; }
