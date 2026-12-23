// The people about the place (pure: render/People.js draws them, the tests drive them): at the camps, the garages, the
// mills and the villages, a few to each, standing where one would: on the porch, by the garage door, off the track. They
// shift their weight, look about, watch a truck that comes near, wave to one that stops by them or crawls past, and get
// out of the way of one that comes at them, walking back once it has gone. Nobody is ever run over.
import { DRIVER_IDS } from './Drivers.js';

const ALL = DRIVER_IDS.map((_, i) => i), TAU = Math.PI * 2, clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const wrap = (a) => a - TAU * Math.round(a / TAU);
/** A steady number (0..1) of a place: the same people in the same places for everyone. */
const roll = (x, z, k) => { const s = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453; return s - Math.floor(s); };

// where they stand round each kind of building, in its own frame (x, z m; face: which way, 0 out of its front, +z), and
// how likely each is to be there (stay: behind walls or a counter, where no truck comes, and they don't leave)
const SPOTS = {
  station: [{ x: -2.6, z: 6.1, face: 0.2, p: 1, deck: 0.43 }, { x: 5.9, z: 9.4, face: -0.6, p: 1 }, { x: 7.1, z: 9.9, face: -2.2, p: 0.75 }],
  garage: [{ x: 2.9, z: 4.1, face: 0.35, p: 1 }, { x: -3.6, z: 4.6, face: 0.9, p: 0.35 }],
  cabin: [{ x: 1.9, z: 5.2, face: 0.1, p: 0.6 }],
  sawmill: [{ x: 4.2, z: 8.2, face: 0.4, p: 1 }, { x: 5.4, z: 8.9, face: -2.4, p: 0.6 }],
  chaistall: [{ x: 0.35, z: 0.55, face: 0, p: 1, stay: true }, { x: 1.9, z: 2.5, face: -2.7, p: 0.8 }, { x: -0.5, z: 4.1, face: 2.9, p: 0.6 }],
  busstop: [{ x: 0.7, z: 0.5, face: 0.3, p: 0.7 }, { x: -1.0, z: 0.7, face: 0.9, p: 0.4 }],
  house: [{ x: 1.8, z: 6.6, face: 0.2, p: 0.22 }],
  teafactory: [{ x: 4, z: 15.5, face: 0.3, p: 0.9 }, { x: 5.2, z: 16.2, face: -2.3, p: 0.6 }],
};

// (dressed for the work, at the mills, the garages and behind the counter)
const HANDS = ['tomas', 'walter', 'ravi', 'marcus', 'kenji'].map((k) => DRIVER_IDS.indexOf(k)), AT_WORK = new Set(['garage', 'sawmill']);
// how far (m) from another building's middle is clear of it
const ROOM = { station: 8, garage: 6, cabin: 5.5, sawmill: 9.5, house: 7, chaistall: 4, busstop: 2.6, teafactory: 17, bungalow: 9, firetower: 3.5, logs: 4 };

/**
 * The people of a map: [{ id (whose model: game/Drivers.js), x, z, yaw (0 facing +z), deck (m over the ground, on a porch), stay,
 * stance (0..1: how they stand), seed }], in its frame. world: a map's own (landmarks, height, water, surfaceAt,
 * treesNear, boulderTop); keep: [x, z, r] places to leave clear (where trucks start and park).
 */
export function folkOf(world, landmarks, keep = []) {
  const out = [], tmp = [], late = [];
  for (const L of landmarks) {
    const here = new Set(late.slice(-5));              // (nobody twice at one place, or at the next ones)
    for (const [k, S] of (SPOTS[L.type] || []).entries()) {
      if (roll(L.x, L.z, k) >= S.p) continue;
      const at = place(world, L, S, keep, out, tmp, landmarks);
      if (!at) continue;
      const [x, z] = at;
      const from = AT_WORK.has(L.type) || S.stay ? HANDS : ALL, start = Math.floor(roll(L.x, L.z, k + 11) * from.length);
      let who = from[start];
      for (let j = 0; j < from.length; j++) if (!here.has(from[(start + j) % from.length])) { who = from[(start + j) % from.length]; break; }
      here.add(who); late.push(who);
      out.push({ id: DRIVER_IDS[who], x, z, yaw: wrap((L.yaw || 0) + S.face), deck: S.deck || 0, stay: !!S.stay, stance: roll(L.x, L.z, k + 23), seed: roll(L.x, L.z, k + 31) });
    }
  }
  return out;
}

/**
 * Where one stands at a building (L) for their spot by it (S): there, or the best place within a few steps: on bare ground
 * sooner than in the grass and its bushes, in front of the building still, a pace from anyone else ([x, z], or null).
 */
function place(world, L, S, keep, others, tmp, landmarks) {
  const c = Math.cos(L.yaw || 0), s = Math.sin(L.yaw || 0), at = (a, d) => [L.x + a * c + d * s, L.z - a * s + d * c];
  if (S.stay || S.deck) return at(S.x, S.z);
  let best = null, least = Infinity;
  for (const r of [0, 0.9, 1.8, 2.8, 4, 5.5]) for (let i = 0; i < (r ? 10 : 1); i++) {
    const dz = r * Math.cos(i * TAU / 10), [x, z] = at(S.x + r * Math.sin(i * TAU / 10), S.z + dz);
    if (dz < -0.5 || keep.some(([kx, kz, kr]) => Math.hypot(kx - x, kz - z) < kr) || others.some((o) => Math.hypot(o.x - x, o.z - z) < 0.85)
      || landmarks.some((o) => o !== L && ROOM[o.type] && Math.hypot(o.x - x, o.z - z) < ROOM[o.type])) continue;
    const on = world.surfaceAt(x, z).name, cost = r * 0.3 + (on === 'grass' ? 1.1 : on === 'mud' ? 1.4 : 0);
    if (cost < least && footing(world, x, z, tmp)) { least = cost; best = [x, z]; }
  }
  return best;
}

/** Whether a person can stand at (x, z): dry, near level, clear of trunks, posts, rocks, the roads and the deep bogs (a yard's mud will do). */
export function footing(world, x, z, tmp = []) {
  if (world.inBounds && !world.inBounds(x, z, 4)) return false;
  const h = world.height(x, z);
  if (world.water(x, z) > h - 0.02 || world.boulderTop(x, z) > h + 0.03) return false;
  for (const [dx, dz] of [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]) if (Math.abs(world.height(x + dx, z + dz) - h) > 0.2) return false;
  const on = world.surfaceAt(x, z).name;
  if (on === 'road' || (on === 'mud' && world.maxSinkAt(x, z) > 0.47)) return false;
  tmp.length = 0;
  return !world.treesNear(x, z, 0.9, tmp).length;
}

const WALK = 1.35, RUN = 4.6;                        // m/s
const SEEN = 26, HAIL = 11;                          // m: a truck they watch, one near enough to wave to

/** One of them, moment to moment. */
export class Bystander {
  constructor(p) {
    Object.assign(this, p);
    this.home = { x: p.x, z: p.z, yaw: p.yaw };
    this.t = p.seed * 50; this.n = Math.floor(p.seed * 1e4) + 1;
    this.speed = 0; this.gait = 0;                    // m/s, and how far through a pair of steps (rad)
    this.wave = 0; this.waving = 0; this.waved = false;
    this.fleeing = 0;
    this.gaze = { t: 0, turn: 0, look: 0 }; this.blinkIn = 2 * p.seed; this.shut = -1;
    this.out = { turn: 0, look: 0, sway: 0, wave: 0, breath: 0, lid: 0 };
  }

  rand() { this.n = (this.n * 9301 + 49297) % 233280; return this.n / 233280; }

  /**
   * dt s on. trucks: [{ x, z, vx, vz, yaw, l, w (half its length and width) }], in the same frame. free(x, z): whether
   * they can walk there. Moves x, z, yaw; out: { turn, look (rad, the head: to their left, down), sway (-1..1, the weight
   * from foot to foot), wave (0..1), breath (-1..1), lid (0 open to 1 shut) }.
   */
  update(dt, trucks, free = () => true) {
    this.t += dt;
    let near = null, d = Infinity;
    for (const T of trucks) { const q = Math.hypot(T.x - this.x, T.z - this.z); if (q < d) { d = q; near = T; } }
    this.dodge(dt, trucks, free);
    // where they mean to go: out of the way, back to their place, or nowhere
    const back = Math.hypot(this.home.x - this.x, this.home.z - this.z);
    let go = null, pace = 0;
    if (this.fleeing > 0) { go = this.to; pace = RUN; this.fleeing -= dt; } else if (back > 0.15 && (!near || d > 7 || Math.hypot(near.vx, near.vz) < 0.3) && !this.blocked(trucks, this.home.x, this.home.z)) { go = this.home; pace = WALK; }
    const dist = go ? Math.hypot(go.x - this.x, go.z - this.z) : 0;
    if (dist < 0.05) go = null;
    this.speed += clamp((go ? Math.min(pace, dist * 4 + 0.2) : 0) - this.speed, -9 * dt, (pace === RUN ? 16 : 3) * dt);
    if (this.speed < 0.02 && !go) this.speed = 0;
    let face = this.home.yaw;
    if (go) face = Math.atan2(go.x - this.x, go.z - this.z);
    else if (near && d < SEEN * 0.6) face = this.turnTo(Math.atan2(near.x - this.x, near.z - this.z));
    const turn = wrap(face - this.yaw), rate = go ? 9 : 1.6;
    if (go || Math.abs(turn) > 0.02) this.yaw = wrap(this.yaw + clamp(turn * 4, -rate, rate) * dt);
    if (go && this.speed > 0) {
      const k = Math.min(1, this.speed * dt / dist);
      this.x += (go.x - this.x) * k; this.z += (go.z - this.z) * k;
    }
    this.gait += this.speed * dt * (this.speed > 2.2 ? 3.1 : 4.3);
    this.clear(trucks);
    // the head: a truck near them, or here and there
    const o = this.out, G = this.gaze;
    if ((G.t -= dt) <= 0) { G.t = 1.5 + 4 * this.rand(); G.turn = (this.rand() - 0.5) * 1.3; G.look = (this.rand() - 0.35) * 0.25; }
    let to = G.turn, look = G.look;
    if (near && d < SEEN) { to = wrap(Math.atan2(near.x - this.x, near.z - this.z) - this.yaw); look = d < 5 ? 0.1 : 0.03; if (Math.abs(to) > 1.9) to = G.turn; }
    if (this.speed > 0.5) { to *= 0.4; look = 0.08; }
    const ease = 1 - Math.exp(-dt * 5);
    o.turn += (clamp(to, -1.15, 1.15) - o.turn) * ease; o.look += (look - o.look) * ease;
    // a wave to someone who stops by them or crawls past: once each time
    if (near && d < HAIL && Math.hypot(near.vx, near.vz) < 4 && Math.abs(wrap(Math.atan2(near.x - this.x, near.z - this.z) - this.yaw)) < 1.2 && !this.waved && this.speed < 0.1) { this.waved = true; this.waving = 2.1 + this.rand(); }
    if (d > SEEN * 1.6) this.waved = false;
    if (this.speed > 0.5) this.waving = 0;
    this.waving = Math.max(0, this.waving - dt);
    o.wave += ((this.waving > 0 ? 1 : 0) - o.wave) * (1 - Math.exp(-dt * 6));
    if (this.shut < 0 && (this.blinkIn -= dt) <= 0) { this.shut = 0; this.blinkIn = 1.8 + 4.5 * this.rand(); }
    o.lid = 0;
    if (this.shut >= 0) { this.shut += dt; o.lid = this.shut < 0.09 ? this.shut / 0.09 : Math.max(0, 1 - (this.shut - 0.09) / 0.17); if (this.shut > 0.26) this.shut = -1; }
    // the weight from one foot to the other every so often; breathing
    o.sway = Math.sin(this.t * 0.23 + this.seed * 9) * 0.7 + Math.sin(this.t * 0.61) * 0.3; o.breath = Math.sin(this.t * 1.55);
    return o;
  }

  /** Turned as far to a truck as is easy from where they stand: half round, the head the rest. */
  turnTo(to) { return this.home.yaw + clamp(wrap(to - this.home.yaw) * 0.6, -1.1, 1.1); }

  /** Whether a truck stands on, or is about to be on, a place. */
  blocked(trucks, x, z, room = 0.9) {
    return trucks.some((T) => { const [f, r] = inFrame(T, x, z); return Math.abs(f) < T.l + room && Math.abs(r) < T.w + room; });
  }

  /** A truck coming at them: off to the side of its way, the nearer one they can stand on. */
  dodge(dt, trucks, free) {
    if (this.stay) return;
    for (const T of trucks) {
      const v = Math.hypot(T.vx, T.vz);
      const dx = this.x - T.x, dz = this.z - T.z;
      let ux, uz, reach;
      // (at a crawl or standing, too close to it: away from its side)
      if (v < 0.6) { if (!this.blocked([T], this.x, this.z, 0.45)) continue; ux = Math.sin(T.yaw); uz = Math.cos(T.yaw); reach = Infinity; } else { ux = T.vx / v; uz = T.vz / v; reach = T.l + 2.5 + v * 1.7; }
      const ahead = dx * ux + dz * uz, off = dx * uz - dz * ux, wide = T.w + 1.0 + Math.min(1, v * 0.05);
      if (ahead < -T.l - 0.5 || ahead > reach || Math.abs(off) > wide) continue;
      if (this.fleeing > 0.4) return;
      const step = (sd) => ({ x: this.x + uz * sd * (wide + 0.9 - off * sd), z: this.z - ux * sd * (wide + 0.9 - off * sd) });
      const a = off >= 0 ? 1 : -1, A = step(a), B = step(-a);
      this.to = free(A.x, A.z) || !free(B.x, B.z) ? A : B;
      this.fleeing = 1.6;
      return;
    }
  }

  /** Never inside a truck, however fast it came: put out at its nearer side. */
  clear(trucks) {
    if (this.stay) return;
    for (const T of trucks) {
      const [f, r] = inFrame(T, this.x, this.z), room = 0.38;
      if (Math.abs(f) >= T.l + room || Math.abs(r) >= T.w + room) continue;
      const out = (r >= 0 ? 1 : -1) * (T.w + room) - r, c = Math.cos(T.yaw), s = Math.sin(T.yaw);
      this.x += c * out; this.z -= s * out;
    }
  }
}

/** A place in a truck's frame: how far ahead of its middle, how far to its left (m). */
function inFrame(T, x, z) { const dx = x - T.x, dz = z - T.z, s = Math.sin(T.yaw), c = Math.cos(T.yaw); return [dx * s + dz * c, dx * c - dz * s]; }
