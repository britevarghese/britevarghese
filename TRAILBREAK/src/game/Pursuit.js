// The police of a highway map (pure: core/Game.js draws them and tells the player). Patrol cars stand by the fast roads. One that
// clocks you well over the limit, or that you run into, comes after you, and calls for more the longer it goes on: cars from
// behind and ahead, faster ones, roads blocked, spikes across the gap. They are cars like yours, on the same physics, driven
// by game/Racer.js along the way you took. Stopped with one of them beside you, you are caught and pay; out of their sight
// long enough, you have got away, and are paid for it.
import { Vehicle, simulate } from '../physics/Vehicle.js';
import { truckSpec, truckBase } from '../physics/trucks.js';
import { presetBuild } from '../physics/Upgrades.js';
import { SURFACE, SURFACES } from '../physics/Surfaces.js';
import { Racer, raceLine, holds } from './Racer.js';
import { place, laneAt } from './Traffic.js';

const hyp = Math.hypot, clamp = (x, a, b) => (x < a ? a : x > b ? b : x), wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
/** The limits (km/h) and how far a patrol's radar reads (m). */
export const LIMIT = { fast: 130, small: 90 }, RADAR = 150;
/** What they drive: the usual patrol car, and the fast one that comes when it goes on (both have been one, in Japan; and both are light to draw, five at a time). */
export const CARS = { patrol: ['nsx', 'track'], fast: ['r34', 'max'] };
/** How many at a time by heat (1 to 5); s in a row unseen to have got away; $ for getting away, and to pay when caught. */
export const UNITS = [0, 1, 2, 3, 4, 5], HIDE = [0, 9, 12, 15, 19, 24], REWARD = [0, 250, 600, 1200, 2200, 3800], FINE = [0, 150, 300, 500, 800, 1200];
const SIGHT = 320, FOLLOW = 44, CRUMB = 7, CAUGHT = 3.2;       // m; m; m between the marks of where you went; s stood still beside one

export class Pursuit {
  /**
   * world: the ground (heights, walls: a memoGround); roads: Traffic.js network's; spots: where patrols stand ([{ x, z, yaw }]); most: cars at a time at most;
   * on(what, more): told of: clocked, chase, more, block, spikes, wreck, evade, seen, caught, away.
   */
  constructor({ world, roads, spots = [], most = 5, rand = Math.random, on = () => {} }) { Object.assign(this, { world, roads, spots, most, rand, on }); this.units = []; this.gone = []; this.n = 0; this.state = 'calm'; this.heat = 0; this.t = 0; this.unseen = 0; this.bust = 0; this.crumbs = []; this.rest = 0; this.over = 0; this.wrecks = 0; this.blocks = []; this.nextUnit = 0; this.nextBlock = 0; this.next = 0; for (const k of Object.keys(CARS)) this.specOf(k); this.budget = 99; this.enabled = true; this.last = null; this.passed = 0; }
  // (worked out once, ahead: not as the first of them is called)
  specOf(kind) { const [truck, build] = CARS[kind]; return ((this.specs ||= {})[kind] ||= truckSpec(truck, presetBuild(truckBase(truck), build))); }

  get level() { return clamp(Math.floor(this.heat), 0, 5); }
  get active() { return this.state === 'chase' || this.state === 'evade'; }
  /** The share of the time out of sight that is done, 0 to 1. */
  get hidden() { return this.state === 'evade' ? clamp(this.unseen / HIDE[this.level], 0, 1) : 0; }

  /** A car of theirs at (x, z), facing yaw, going sp m/s. */
  unit(kind, x, z, yaw, sp = 0, role = 'chase') {
    const [truck] = CARS[kind], spec = this.specOf(kind), v = new Vehicle(spec); v.damage.setLevel('cosmetic'); v.id = 9000 + this.n; v.place(this.world, x, z, yaw); v.dt.start?.();
    const u = { id: 9000 + this.n++, kind, truckId: truck, spec, v, role, carry: 0, racer: null, dents: 0, down: 0, lights: role !== 'patrol', bias: this.rand() < 0.5 ? -1 : 1, mood: this.rand(), ram: 0, asleep: role !== 'chase', seen: 0, cost: 0.4, ctrl: { throttle: 0, brake: 0, steer: 0 }, stuck: 0, x, z };
    if (sp) this.roll(v, sp); this.units.push(u); return u;
  }
  roll(v, sp) { const R = v.spec.tyre.radius, D = v.dt; v.vel.copy(v.fwd).scale(sp); for (const w of v.wheels) w.omega = sp / R; if (!D.electric) { let g = 1; const out = sp / R * D.axleGear; while (g < D.t.gears.length && out * D.t.gears[g - 1] * 9.55 > 0.6 * (D.e.redline || 5000)) g++; D.gear = g; D.wEngine = Math.max(out * D.t.gears[g - 1], 90); } }

  /** Which road (x, z) is on: { r, s, o, dir (as (vx, vz) goes along it) }, or null. */
  road(x, z, vx = 0, vz = 0) {
    let best = null; const L = this.last;
    const look = (r, a, b) => { for (let i = a; i < b; i++) { const p = r.P[r.loop ? (i + r.P.length) % r.P.length : i]; if (!p) continue; const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (!best || d < best.d) best = { d, r, p, s: p.s }; } };
    // (near where it was last, first; all of them only if it is not)
    if (L && hyp(L.x - x, L.z - z) < 60) { const i = Math.round(L.s / L.r.L * (L.r.P.length - 1)); look(L.r, i - 14, i + 15); if (best && best.d > (L.r.width + 6) ** 2) best = null; }
    if (!best) for (const r of this.roads) look(r, 0, r.P.length);
    if (!best || best.d > (best.r.width + 22) ** 2) return (this.last = null); const p = best.p, out = { r: best.r, s: best.s, o: (x - p.x) * p.tz - (z - p.z) * p.tx, dir: vx * p.tx + vz * p.tz >= 0 ? 1 : -1, x, z }; return (this.last = out);
  }

  /** Can one at (x, z) see the player: near enough, and no hill between them. */
  sees(u, E) { const d = hyp(u.x - E.x, u.z - E.z); if (d > SIGHT) return false; if (d < 25) return true; const a = u.v.pos.y + 0.6, b = E.y + 0.6; for (let i = 1; i < 8; i++) { const t = i / 8; if (this.world.height(u.x + (E.x - u.x) * t, u.z + (E.z - u.z) * t) > a + (b - a) * t + 0.4) return false; } return true; }

  /** They come after you: heat, 1 to 5. */
  start(heat = 1, why = 'clocked') { if (this.active) { this.heat = Math.min(5.9, Math.max(this.heat, heat)); return; } this.state = 'chase'; this.heat = heat; this.t = 0; this.unseen = 0; this.bust = 0; this.wrecks = 0; this.passed = 0; this.met = false; this.nextUnit = 4; if (!this.units.some((u) => u.role === 'patrol' && !u.down && u.d < 260)) this.nextUnit = 0.2; this.nextBlock = 24; this.on('chase', { why, level: this.level }); for (const u of this.units) if (u.role === 'patrol' && !u.down) this.wake(u); }
  wake(u) { if (u.asleep || u.role !== 'chase') { u.asleep = false; u.role = 'chase'; u.lights = true; u.racer = null; u.stuck = 0; } }
  /** Called off (a race begins, the world is left): those out here let go. */
  clear() { this.state = 'calm'; this.heat = 0; for (const u of this.units) this.gone.push(u); this.units.length = 0; this.blocks.length = 0; this.crumbs.length = 0; this.bust = 0; this.rest = 6; }

  /**
   * dt s on. E: the player ({ x, y, z, vx, vz, yaw, l, w, mass, v: their Vehicle }); others: what else is on the road, as bodies (Traffic's); ms: time for their physics a frame.
   */
  update(dt, E, others = [], ms = 4) {
    const sp = hyp(E.vx, E.vz); this.E = E; this.rest = Math.max(0, this.rest - dt);
    const c = this.crumbs.at(-1); if (!c || hyp(c[0] - E.x, c[1] - E.z) > CRUMB) { if (c && hyp(c[0] - E.x, c[1] - E.z) > 120) { this.crumbs.length = 0; if (this.active) { this.off(); this.on('gone'); } }           // (towed, or travelled: no getting away, that)
      this.crumbs.push([E.x, E.z]); if (this.crumbs.length > 130) this.crumbs.shift(); }
    if ((this.next -= dt) <= 0) { this.next = 0.4; this.here = this.road(E.x, E.z, E.vx, E.vz); this.muster(E); }
    if (this.state === 'calm') this.watch(dt, E, sp); else if (this.active) this.chase(dt, E, sp);
    // their cars: the nearest first, as many as there is time for (one with no time for it stays as it is, out of sight)
    for (const u of this.units) { u.x = u.v.pos.x; u.z = u.v.pos.z; u.d = hyp(u.x - E.x, u.z - E.z); }
    this.units.sort((a, b) => a.d - b.d); let spent = 0; const all = this.units.map((u) => this.body(u));
    for (const u of this.units) { if (u.asleep && !(u.d < 9 && sp > 0.5) && !(u.nudged > 0)) { u.ctrl = { throttle: 0, brake: 0, steer: 0 }; continue; } if (u.asleep && u.d < 9) u.nudged = 2; u.nudged = Math.max(0, (u.nudged || 0) - dt); spent += u.cost; if (spent > ms && u.d > 60) continue; this.run(u, dt, E, sp, all, others); }
    for (const b of this.blocks) this.spike(b, E);
    for (let i = this.units.length - 1; i >= 0; i--) { const u = this.units[i]; if (this.idle(u, E, sp)) { this.units.splice(i, 1); this.gone.push(u); } }
  }

  /** The patrols standing by the road near you, and the cars called up. */
  muster(E) {
    if (!this.enabled) return;
    if (this.state === 'calm' && !this.rest) {
      const near = this.spots.filter((s) => { const d = hyp(s.x - E.x, s.z - E.z); return d < 850 && d > 170 && (!(hyp(E.vx, E.vz) > 8) || Math.sin(s.yaw) * E.vx + Math.cos(s.yaw) * E.vz > 0); }).sort((a, b) => hyp(a.x - E.x, a.z - E.z) - hyp(b.x - E.x, b.z - E.z));
      for (const s of near.slice(0, 2)) if (this.units.length < Math.min(2, this.most) && !this.units.some((u) => hyp(u.x - s.x, u.z - s.z) < 60) && !(s.till > this.clock)) this.unit('patrol', s.x, s.z, s.yaw, 0, 'patrol');
    }
  }

  /** Nobody after you: is anyone clocked? */
  watch(dt, E, sp) {
    this.clock = (this.clock || 0) + dt; if (this.rest || !this.enabled) return; const lim = (this.here ? (this.here.r.lanes >= 4 ? LIMIT.fast : LIMIT.small) : LIMIT.fast) / 3.6 * 1.08, by = this.units.find((u) => !u.down && u.role === 'patrol' && u.d < RADAR);
    this.over = by && sp > lim && this.sees(by, E) ? this.over + dt : 0; if (this.over > 0.45) { this.over = 0; this.on('clocked', { kmh: Math.round(sp * 3.6), limit: this.here?.r.lanes >= 4 ? LIMIT.fast : LIMIT.small }); this.start(sp > lim * 1.6 ? 2 : 1, 'speed'); this.wake(by); }
  }

  chase(dt, E, sp) {
    this.t += dt; const L = this.level, up = this.units.filter((u) => u.role === 'chase' && !u.down), eyes = up.concat(this.units.filter((u) => u.role === 'block')); let seen = false; for (const u of eyes) { if ((u.look = (u.look || 0) - dt) <= 0) { u.look = 0.25; u.sees = this.sees(u, E); } if (u.sees) seen = true; }
    if (seen) { this.met = true; this.unseen = 0; this.lastSeen = { x: E.x, z: E.z }; if (this.state === 'evade') { this.state = 'chase'; this.on('seen'); } } else { this.unseen += dt; if (this.state === 'chase' && this.unseen > 2.5 && (this.met || this.t > 30) && !(this.t < 14 && up.length)) { this.state = 'evade'; this.unseen = 0; this.on('evade', { secs: HIDE[L] }); } }
    if (this.state === 'evade' && this.unseen > HIDE[L]) { this.end('away'); return; }
    if (this.state === 'chase') { const was = L; this.heat = Math.min(5.9, this.heat + dt / (42 + 10 * L)); if (this.level > was) this.on('more', { level: this.level }); }
    // caught: stood still with one of them by you
    const by = up.some((u) => u.d < 11); this.bust = clamp(this.bust + (by && sp < 2.2 ? dt / CAUGHT : -dt / 1.5), 0, 1); if (this.bust >= 1) { this.end('caught'); return; }
    // more of them, from behind and (when it has gone on) from ahead
    const want = Math.min(UNITS[L], this.most); this.nextUnit -= dt; // (all of them out of it is no getting away: others come, and to one who stands and waits for the time to pass, surely)
    if (sp < 8 && this.state === 'evade' && this.most) this.unseen = Math.min(this.unseen, HIDE[L] * 0.6);
    if ((this.state === 'chase' || this.unseen < 3 || (!up.length && (sp < 8 || this.unseen < HIDE[L] * 0.6))) && up.length < want && this.nextUnit <= 0) { this.nextUnit = 6 + 4 * this.rand(); this.call(E, sp, L); }
    this.nextBlock -= dt; if (this.state === 'chase' && L >= 3 && this.nextBlock <= 0 && sp > 16) { this.nextBlock = this.block(E, L) ? 30 + 14 * this.rand() - 3 * L : 4; }
  }

  /** Called off, theirs driving away. */
  off() { for (const u of this.units) { u.role = 'leave'; u.lights = false; u.racer = null; } this.blocks.length = 0; this.state = 'calm'; this.heat = 0; this.rest = 10; this.bust = 0; }
  end(how) {
    const L = this.level; this.state = 'calm'; this.rest = how === 'caught' ? 14 : 8; this.over = 0; this.bust = 0; this.unseen = 0; const m = { level: L, secs: this.t, wrecks: this.wrecks, blocks: this.passed, pay: how === 'away' ? REWARD[L] + Math.round(this.t) * 4 + this.wrecks * 200 : 0, fine: how === 'caught' ? FINE[L] + this.wrecks * 60 : 0 };
    for (const u of this.units) { u.role = 'leave'; u.lights = false; u.racer = null; u.asleep = u.asleep || how === 'caught'; } this.blocks.length = 0; this.heat = 0; this.on(how, m);
  }

  /** Never more of them than so many (the cars to draw them are made before the drive): is there room for n? One wrecked, or done, and out of the way gives up its place. */
  get cap() { return Math.min(this.most + 2, 7); }
  room(n = 1) {
    while (this.units.length + n > this.cap) { const u = this.units.filter((q) => (q.down || q.role === 'leave' || q.role === 'block') && q.d > 90 && !this.blocks.some((b) => !b.passed && hyp(b.x - q.x, b.z - q.z) < 40)).sort((a, b) => b.d - a.d)[0]; if (!u) return false; this.units.splice(this.units.indexOf(u), 1); this.gone.push(u); }
    return true;
  }

  /** One more of them on the road: back along the way you came, or ahead and coming in as you pass. */
  call(E, sp, L) {
    if (!this.room()) return null;
    const kind = L >= 3 && this.rand() < 0.75 ? 'fast' : 'patrol', H = this.here;
    if (H && L >= 2 && this.rand() < 0.38) { const s = H.s + H.dir * (330 + 160 * this.rand()), at = this.at(H.r, s, H.dir, H.r.width + (H.r.lanes >= 4 ? -1.4 : -1)); if (at && this.free(at.x, at.z)) { const u = this.unit(kind, at.x, at.z, at.yaw, Math.min(20, sp * 0.5)); u.ahead = true; return u; } }
    // (behind: on your own marks, far enough back)
    const C = this.crumbs; for (let i = C.length - 1, d = 0; i > 1; i--) { d += hyp(C[i][0] - C[i - 1][0], C[i][1] - C[i - 1][1]); if (d < 175) continue; const a = C[i - 1], b = C[i]; if (d > 420) break; if (!this.free(a[0], a[1])) continue; return this.unit(kind, a[0], a[1], Math.atan2(b[0] - a[0], b[1] - a[1]), clamp(sp + 6, 12, 62)); }
    if (H) { const at = this.at(H.r, H.s - H.dir * 230, H.dir, H.r.width * 0.5); if (at && this.free(at.x, at.z)) return this.unit(kind, at.x, at.z, at.yaw, clamp(sp + 6, 12, 60)); } return null;
  }
  /** A place on a road, `out` m to the right of its middle as dir goes. */
  at(r, s, dir, out = 0) { if (!r.loop && (s < 30 || s > r.L - 30)) return null; const p = place(r, s, {}), o = -dir * out; return { x: p.x + p.tz * o, z: p.z - p.tx * o, yaw: Math.atan2(p.tx * dir, p.tz * dir), tx: p.tx * dir, tz: p.tz * dir }; }
  free(x, z) { return this.units.every((u) => hyp(u.x - x, u.z - z) > 14) && !(this.traffic || []).some((c) => hyp(c.x - x, c.z - z) < 9); }

  /** The road shut ahead of you: cars across it, a gap left, and from heat 4 spikes in the gap. */
  block(E, L) {
    const H = this.here; if (!H || this.units.filter((u) => u.role === 'block').length) return false; const s = H.s + H.dir * (470 + 120 * this.rand()), r = H.r; if (!r.loop && (s < 150 || s > r.L - 150)) return false; if (r.joins.some((j) => Math.abs(j.s - s) < 90) || Math.abs(place(r, s, {}).k) > 0.006) return false;
    const four = r.lanes >= 4, W = r.width, n = four ? 3 : 1, slots = four ? [-W * 0.76, -W * 0.26, W * 0.26, W * 0.76] : [-W * 0.48, W * 0.48], gap = Math.floor(this.rand() * slots.length); let k = 0; const p = place(r, s, {}); if (!this.room(n)) return false;
    slots.forEach((o, i) => { if (i === gap || k >= n) return; const x = p.x + p.tz * o, z = p.z - p.tx * o; if (!this.free(x, z)) return; const u = this.unit(i % 2 ? 'patrol' : L >= 4 ? 'fast' : 'patrol', x, z, Math.atan2(p.tz, -p.tx) + (this.rand() - 0.5) * 0.4 + (this.rand() < 0.5 ? Math.PI : 0), 0, 'block'); u.lights = true; k++; });
    const b = { x: p.x, z: p.z, tx: p.tx, tz: p.tz, r, s, dir: H.dir, passed: false, spikes: null }; if (L >= 4) { const o = slots[gap], half = four ? W * 0.27 : W * 0.5, back = -H.dir * 9; b.spikes = { a: [p.x + p.tz * (o - half) + p.tx * back, p.z - p.tx * (o - half) + p.tz * back], b: [p.x + p.tz * (o + half) + p.tx * back, p.z - p.tx * (o + half) + p.tz * back] }; }
    this.blocks.push(b); if (this.blocks.length > 2) this.blocks.shift(); this.on('block', { spikes: !!b.spikes, m: Math.abs(s - H.s) }); return true;
  }
  /** The spikes under the player's tyres; a block gone past. */
  spike(b, E) {
    if (!b.passed) { const d = ((E.x - b.x) * b.tx + (E.z - b.z) * b.tz) * b.dir; if (d > 12 && d < 90 && hyp(E.x - b.x, E.z - b.z) < 95) { b.passed = true; this.passed++; this.heat = Math.min(5.9, this.heat + 0.15); for (const u of this.units) if (u.role === 'block' && hyp(u.x - b.x, u.z - b.z) < 40) this.wake(u); this.on('passed'); } }
    const S = b.spikes, v = E.v; if (!S || !v || hyp(E.x - S.a[0], E.z - S.a[1]) > 30) return; const dx = S.b[0] - S.a[0], dz = S.b[1] - S.a[1], l = hyp(dx, dz) || 1;
    for (const w of v.wheels) { if (!w.contact || v.damage.flat[w.index]) continue; const p = this._w ||= { x: 0, z: 0 }; p.x = w.cx; p.z = w.cz; const f = ((p.x - S.a[0]) * dx + (p.z - S.a[1]) * dz) / l, side = ((p.x - S.a[0]) * dz - (p.z - S.a[1]) * dx) / l, was = (S.was ||= {})[w.index]; S.was[w.index] = side; if (was !== undefined && was * side < 0 && f > 0 && f < l && Math.abs(was - side) < 6) { v.damage.goFlat(w.index, 'spikes'); this.on('spikes'); } }
  }

  /** Whether a car of theirs is done with: left behind out of sight, or its work over and it well away. */
  idle(u, E) { if (u.role === 'patrol') return u.d > 1000; if (u.role === 'leave') return u.d > 260 && !this.onScreen?.(u); if (u.down) return u.down > 9 && u.d > 160; if (u.role === 'block') return u.d > 750 || (this.state === 'calm' && u.d > 200); return u.d > 560 || (u.lost > 7 && u.d > 170); }

  run(u, dt, E, sp, all, others) {
    const v = u.v, own = v.vel.dot(v.fwd); let c = u.ctrl; const near = all.filter((b) => b !== u._b && hyp(b.x - u.x, b.z - u.z) < 60).concat(others.filter((b) => hyp(b.x - u.x, b.z - u.z) < 90));
    // out of it: on its roof, or hit too hard
    if (u.down) { u.down += dt; c = { throttle: 0, brake: 0.4, steer: 0, handbrake: 1 }; }
    else if (u.asleep || u.role === 'leave') { if (u.role === 'leave' && !u.asleep) c = this.leave(u, dt, near); else c = { throttle: 0, brake: 0, steer: 0, handbrake: 1, hold: 0.9 }; }
    else c = this.hunt(u, dt, E, sp, near, own);
    if (!u.down && (v.up.y < 0.35 || u.hurt > 1)) { u.down = 0.01; u.lights = false; if (this.active) { this.wrecks++; this.heat = Math.min(5.9, this.heat + 0.25); this.on('wreck', { n: this.wrecks }); } }
    // (what it can touch: you, its own, the traffic by it)
    const T = near.filter((b) => b.spheres && hyp(b.x - u.x, b.z - u.z) < 12); if (u.d < 14) T.push(E.body); v.others = T;
    const t = performance.now(); v.impact = 0; u.ctrl = c; u.carry = simulate(v, c, this.world, Math.min(dt, 0.05), u.carry, 24); u.cost += (performance.now() - t - u.cost) * 0.05;
    // (knocked about: a hard one puts it out)
    if (v.impact > 4.2 && !(u.shook > 0)) { u.hurt = (u.hurt || 0) + (v.impact - 3.6) * 0.15; u.shook = 0.4; } u.shook = Math.max(0, (u.shook || 0) - dt);
    // (left behind, with a clear road: it makes up ground a little faster than its engine would, as nobody sees it do)
    if (u.role === 'chase' && !u.down && u.d > 60 && c.throttle > 0.85 && own > 5 && own < sp + 18 && v.wheels[2].contact && v.wheels[3].contact) { const k = Math.min(7, (u.d - 60) * 0.06) * dt; v.vel.x += v.fwd.x * k; v.vel.z += v.fwd.z * k; }
  }

  /** After you: along the way you went, then by you, behind you, or into you, as hard as the heat is. */
  hunt(u, dt, E, sp, near, own) {
    const v = u.v, L = this.level, to = u.d, dx = E.x - v.pos.x, dz = E.z - v.pos.z, ahead = dx * v.fwd.x + dz * v.fwd.z; u.lost = this.state === 'evade' || to > 330 ? (u.lost || 0) + dt : 0;
    const lat = (u.lat ||= holds(v, SURFACES[SURFACE.ROAD])), stop = sp < 4;
    if (to > FOLLOW || (ahead < -4 && to > 16)) {
      // the way there: your marks from the one by it on; none near: the road, or straight to you
      if (!u.racer || (u.again = (u.again || 0) - dt) <= 0) {
        u.again = 0.5; const C = this.crumbs, goal = this.state === 'evade' && this.lastSeen ? this.lastSeen : E; let i = -1, best = 26 * 26; for (let q = 0; q < C.length; q++) { const d = (C[q][0] - v.pos.x) ** 2 + (C[q][1] - v.pos.z) ** 2; if (d < best) { best = d; i = q; } }
        let pts = null; if (i >= 0 && C.length - i > 3) pts = C.slice(Math.max(0, i - 1)); else { const a = this.road(v.pos.x, v.pos.z), h = this.here; this.last = h ? { ...h, x: E.x, z: E.z } : null; if (a && h && a.r === h.r) { const g = a.r.loop ? (h.s - a.s) - a.r.L * Math.round((h.s - a.s) / a.r.L) : h.s - a.s, n = Math.max(3, Math.round(Math.abs(g) / 8)); pts = []; for (let q = 0; q <= n; q++) { const p = place(a.r, a.s + g * q / n, {}), o = laneAt(a.r, Math.sign(g) || 1, 0); pts.push([p.x + p.tz * o, p.z - p.tx * o]); } } }
        if (!pts || pts.length < 4) pts = [0, 0.34, 0.67, 1].map((t) => [v.pos.x + (goal.x - v.pos.x) * t, v.pos.z + (goal.z - v.pos.z) * t]);
        // (the marks evened out: a line of them has every twitch of your wheel in it)
        const S = pts.map((_, q) => { let x = 0, z = 0, n = 0; for (let w = -2; w <= 2; w++) { const p = pts[q + w]; if (p) { x += p[0]; z += p[1]; n++; } } return [x / n, z / n]; }); const line = raceLine(S, { lat: lat * (0.9 + 0.02 * L), brake: lat * 0.6, top: 90 }); if (u.racer) { u.racer.line = line; u.racer.seek(true); } else u.racer = new Racer(v, line);
      }
      const evade = this.state !== 'evade' ? 1e9 : this.unseen < 5 ? 62 : 30; return u.racer.drive(dt, near, { room: 5, cap: Math.min(evade, stop ? 8 + to * 0.35 : sp + 7 + to * 0.12) });
    }
    // by you: a place beside or behind you, or your back corner
    u.racer = null; const fx = Math.sin(E.yaw), fz = Math.cos(E.yaw), lx = Math.cos(E.yaw), lz = -Math.sin(E.yaw), rank = this.units.filter((q) => q.role === 'chase' && !q.down && !q.asleep).indexOf(u);
    if ((u.ram -= dt) < -(6.5 - L) - 3 * u.mood && L >= 2 && !stop) u.ram = 1.5; const hit = u.ram > 0; let back, side, want;
    if (stop) { back = rank === 0 ? -E.l - 3.4 : rank === 1 ? 1 : -E.l - 7; side = rank === 0 ? 0 : rank === 1 ? (E.w + 1.7) * u.bias : (rank % 2 ? 2.4 : -2.4); if (rank === 2) { back = E.l + 4; side = 0; } want = 0; }
    else if (hit) { back = L >= 3 ? -E.l * 0.7 : -E.l; side = (E.w + 0.2) * u.bias * (L >= 3 ? 0.9 : 0.3); want = 6 + L; } else if (rank === 0 || L < 3) { back = -E.l - 7 - 5 * rank; side = rank % 2 ? 2.6 * u.bias : 0; want = 0; } else { back = rank === 1 ? 1 : -E.l - 8; side = (E.w + 1.9) * (rank % 2 ? 1 : -1); want = 1; }
    const gx = E.x + fx * back + lx * side, gz = E.z + fz * back + lz * side, lead = clamp(to / Math.max(10, own) , 0.25, 1.1), px = gx + E.vx * lead, pz = gz + E.vz * lead, ex = px - v.pos.x, ez = pz - v.pos.z, D = hyp(ex, ez) || 1, along = (gx - v.pos.x) * v.fwd.x + (gz - v.pos.z) * v.fwd.z;
    let go = stop ? Math.min(12, Math.max(0, along) * 0.7) : sp + want + clamp(along * 0.55, -9, 15); const way = own > 6 ? Math.atan2(v.vel.x, v.vel.z) : Math.atan2(v.fwd.x, v.fwd.z), al = wrap(Math.atan2(ex, ez) - way), wb = v.axles[0].zc - v.axles[1].zc, k = clamp(2 * Math.sin(al) / Math.max(9, D), -0.2, 0.2), kmax = lat * 9.81 / Math.max(25, own * own), K = clamp(k, -kmax, kmax), yaw = v.angVel.dot(v.up), slip = own > 6 ? wrap(Math.atan2(v.fwd.x, v.fwd.z) - way) : 0;
    // (another of them, or a car, right ahead: not into its back)
    for (const b of near) { const bx = b.x - v.pos.x, bz = b.z - v.pos.z, f = bx * v.fwd.x + bz * v.fwd.z, s = Math.abs(bx * v.left.x + bz * v.left.z); if (f > 1 && f < 9 + own * 0.9 && s < 2) go = Math.min(go, Math.max(0, b.vx * v.fwd.x + b.vz * v.fwd.z) + Math.max(0, f - 6) * 0.7); }
    const e = go - own, c = u.ctrl2 ||= { throttle: 0, brake: 0, steer: 0, handbrake: 0, hold: 0, analogSteer: true }; c.throttle = clamp(e * 0.4 + (e > 0 ? 0.15 : 0), 0, 1); c.brake = e < -0.8 && own > 0.5 ? clamp(-e * 0.18, 0, 1) : 0; c.hold = stop && along < 1.5 && own < 2 ? 0.8 : 0; if (c.hold) c.throttle = 0;
    const d = Math.atan(wb * K) + 0.0016 * K * own * own + clamp((K * Math.max(3, own) - yaw) * 0.08, -0.12, 0.12) - slip * 0.35; c.steer = clamp(-d / v.axles[0].spec.steer, -1, 1);
    // (stood against something: back a little, and on)
    if (u.back > 0) { u.back -= dt; c.throttle = 0; c.brake = 0.8; c.steer = -c.steer; c.hold = 0; } else { u.stuck = Math.abs(own) < 0.8 && go > 4 ? u.stuck + dt : 0; if (u.stuck > 1.4) { u.stuck = 0; u.back = 1.3; } } return c;
  }

  /** Its work done: off along the road, away from you. */
  leave(u, dt, near) {
    if (!u.racer) { const v = u.v, a = this.road(v.pos.x, v.pos.z, v.fwd.x, v.fwd.z); this.last = null; if (!a) { u.asleep = true; return u.ctrl; } const dir = a.dir, pts = [[v.pos.x, v.pos.z]]; for (let q = 3; q < 200; q++) { const s = a.s + dir * q * 8; if (!a.r.loop && (s < 20 || s > a.r.L - 20)) break; const p = place(a.r, s, {}), o = laneAt(a.r, dir, a.r.lanes >= 4 ? 1 : 0); pts.push([p.x + p.tz * o, p.z - p.tx * o]); } if (pts.length < 6) { u.asleep = true; return u.ctrl; } u.racer = new Racer(v, raceLine(pts, { lat: 0.4, brake: 0.4, top: 25 })); }
    if (u.racer.left < 20) { u.asleep = true; } return u.racer.drive(dt, near, { room: 3 });
  }

  /** One as the others see it (Vehicle.others, Traffic's bodies). */
  body(u) { const v = u.v, B = (u._b ||= { id: u.id, l: u.spec.hull[0].h[2], w: u.spec.hull[0].h[0], mass: u.spec.mass, spheres: v.hullSpheres, pos: v.pos, quat: v.quat, vel: v.vel }); B.x = v.pos.x; B.y = v.pos.y; B.z = v.pos.z; B.vx = v.vel.x; B.vz = v.vel.z; B.yaw = Math.atan2(v.fwd.x, v.fwd.z); B.siren = u.lights && u.role === 'chase' && !u.down; return B; }
}

/** Places a patrol car can stand by the fast roads: on the verge, level, clear of the barriers and the trees, every kilometre and a half or so, one side and the other. */
export function trapsOn(world, roads) {
  const out = [], t = []; for (const r of roads) { if (r.lanes < 4 && r.L < 2500) continue; let side = 1; for (let s = 500, last = -1e9; s < r.L - 300; s += 45) { if (s - last < 1500) continue; const p = place(r, s, {}); if (Math.abs(p.k) > 0.004) continue; side = -side; let ok = false;
    for (const o of [r.width + 3.2, r.width + 4.4, r.width + 1.9]) { const x = p.x + p.tz * o * side, z = p.z - p.tx * o * side, h = [[2.2, 0.9], [2.2, -0.9], [-2.2, 0.9], [-2.2, -0.9]].map(([f, q]) => world.height(x + p.tx * f + p.tz * q, z + p.tz * f - p.tx * q)); let wall = false; world.wallsNear?.(x, z, 2.2, () => { wall = true; }); if (wall || Math.max(...h) - Math.min(...h) > 0.5 || world.treesNear(x, z, 3, t).length || world.water(x, z) > h[0]) continue; const dir = -side; out.push({ x, z, yaw: Math.atan2(p.tx * dir, p.tz * dir), r: r.name, s }); ok = true; break; } if (ok) last = s; } }
  return out;
}
