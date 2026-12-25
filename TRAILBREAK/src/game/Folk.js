// The people about the place (pure: render/People.js draws them, the tests drive them): at the camps, the garages, the
// mills and the villages, a few to each, standing where one would: on the porch, by the garage door, off the track. What
// they do is their own: each asks a small language model (game/Mind.js) what to do next, telling it their moment (who and
// where they are, the hour, the weather, the truck by them, what was just said to them), and does it: strolls, sits down,
// drinks their tea, takes a photo, looks a truck over, talks to whoever is by them (Company). Whatever they are at, they
// get out of the way of a truck that comes at them, and nobody is ever run over. Without the model they stand about, watch
// the trucks and wave.
import { DRIVER_IDS } from './Drivers.js';
import { yardSeats, houseKind } from '../world/Yards.js';
import { someone, genes, modelOf } from './Looks.js';

const ALL = DRIVER_IDS.map((_, i) => i), TAU = Math.PI * 2, clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const wrap = (a) => a - TAU * Math.round(a / TAU);
/** A steady number (0..1) of a place: the same people in the same places for everyone. */
const roll = (x, z, k) => { const s = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453; return s - Math.floor(s); };

// where they stand round each kind of building, in its own frame (x, z m; face: which way, 0 out of its front, +z), and
// how likely each is to be there (stay: behind walls or a counter, where no truck comes, and they don't leave)
const SPOTS = {
  station: [{ x: -2.6, z: 5.5, face: 0.2, p: 1, deck: true, job: 'ranger' }, { x: 5.9, z: 9.4, face: -0.6, p: 1, job: 'traveller' }, { x: 7.1, z: 9.9, face: -2.2, p: 0.75, job: 'ranger' }],
  garage: [{ x: 2.9, z: 4.1, face: 0.35, p: 1, job: 'mechanic' }, { x: -3.6, z: 4.6, face: 0.9, p: 0.35, job: 'mechanic' }],
  cabin: [{ x: 1.9, z: 5.2, face: 0.1, p: 0.6, job: 'traveller' }],
  sawmill: [{ x: 4.2, z: 8.2, face: 0.4, p: 1, job: 'sawyer' }, { x: 5.4, z: 8.9, face: -2.4, p: 0.6, job: 'sawyer' }],
  chaistall: [{ x: 0.35, z: 0.55, face: 0, p: 1, stay: true, job: 'seller' }, { x: 1.9, z: 2.5, face: -2.7, p: 0.8, job: 'traveller' }, { x: -0.5, z: 4.1, face: 2.9, p: 0.6, job: 'villager' }],
  busstop: [{ x: 0.7, z: 0.5, face: 0.3, p: 0.7, job: 'waiting' }, { x: -1.0, z: 0.7, face: 0.9, p: 0.4, job: 'waiting' }],
  house: [{ x: 1.4, z: 4.2, face: 0.3, p: 0.16, deck: true, job: 'villager' }, { x: -2.4, z: 8.4, face: 1.4, p: 0.2, job: 'walker' }, { x: 1.8, z: 6.6, face: 0.2, p: 0.1, job: 'villager' }],
  // (whoever keeps the shop, behind the counter; who has come to buy, or to stand about; and who is on their way past)
  shop: [{ x: -1.6, z: 1.55, face: 0, p: 1, stay: true, job: 'seller' }, { x: -1.0, z: 3.5, face: 3.0, p: 0.75, deck: true, job: 'villager' }, { x: 1.4, z: 6.3, face: -0.6, p: 0.5, job: 'villager' }, { x: -3.2, z: 7.6, face: 1.5, p: 0.45, job: 'walker' }],
  // (the high pass's, the tide's, the pit's, the plains': the herders, the monks, the village on legs, the truck shop, the ring of thorn)
  tent: [{ x: 1.6, z: 3.8, face: 0.3, p: 0.75, job: 'villager' }], gompa: [{ x: 3.4, z: 17, face: 0.2, p: 1, job: 'villager' }, { x: -4.2, z: 18.4, face: 0.9, p: 0.6, job: 'walker' }], stilthouse: [{ x: 1.9, z: 5.8, face: 0.2, p: 0.42, job: 'villager' }],
  workshop: [{ x: 5.6, z: 16.5, face: 0.4, p: 1, job: 'mechanic' }, { x: 6.8, z: 17.4, face: -2.5, p: 0.8, job: 'mechanic' }], boma: [{ x: 1.8, z: 20.6, face: 0, p: 1, job: 'villager' }, { x: -2.6, z: 21.6, face: 0.7, p: 0.85, job: 'walker' }, { x: 3.6, z: 10.4, face: 2.4, p: 0.6, job: 'villager' }],
  teafactory: [{ x: 4, z: 15.5, face: 0.3, p: 0.9, job: 'picker' }, { x: 5.2, z: 16.2, face: -2.3, p: 0.6, job: 'picker' }],
};
// the porches one can stand on, and what one can sit on (the porch's edge, a bench): in the building's frame, m
const porch = (w, z0, z1, h) => ({ w: w / 2, z0, z1, h });
const PORCH = { station: porch(10.6, 3.9, 6.9, 0.42), kerala: porch(10, 3.5, 6.1, 0.4), house: porch(6, 3, 5, 0.4), shop: porch(7.8, -3, 4.9, 0.4), cabin: porch(6, 2.5, 4.1, 0.3), garage: porch(7.2, -3.2, 4.1, 0.06) };
const SEATS = {
  station: [[-3.3, 6.84, 0.43], [2.5, 6.84, 0.43], [3.7, 6.84, 0.43]], kerala: [[-3.4, 6.04, 0.4], [1.3, 6.04, 0.4]], house: [[-1.5, 4.94, 0.4], [1.4, 4.94, 0.4]],
  chaistall: [[-0.6, 3.05, 0.49], [0.6, 3.05, 0.49]], busstop: [[-0.8, -0.42, 0.52], [0.5, -0.42, 0.52]], shop: [[1.3, 4.84, 0.41], [2.6, 4.84, 0.41]],
};

// (the camps built in a manner of their own, a map's `build`, render/Landmarks.js: the floor there is to stand on at each, and where on
// it; up: so high over the ground that whoever is on it stays there)
const STYLED = {
  himal: { station: { porch: null, z: 8.3 }, cabin: { porch: null } }, field: { station: { porch: porch(10.2, 3.05, 4.75, 0.79), z: 3.9, up: true }, cabin: { porch: null } },
  tidal: { station: { porch: porch(10.8, 2.75, 6.35, 1.28), z: 4.7, up: true }, cabin: { porch: null } }, bush: { station: { porch: porch(12, -1.1, 4.1, 0.47), x: -0.9, z: 3.1 }, cabin: { porch: null } },
};
const styled = (L, world) => STYLED[world.map?.build]?.[L.type] || null;

// Where the work is: by a workshop's bench, a mill's rollers, the counter ([x, z, which way]), and the way in to it from
// outside, if it is within walls; whose work it is. And how likely someone is already sat by a building's fire or table.
const BENCH = {
  garage: { door: [0.9, 4.2], at: [[-1.9, -1.72, Math.PI], [-0.6, -1.72, Math.PI], [0.7, -1.72, Math.PI], [-2.35, -0.6, -Math.PI / 2]] }, sawmill: { at: [[4.7, 1.2, Math.PI], [3.0, 1.2, Math.PI]] },
  chaistall: { at: [[-0.75, 0.62, 0], [0.35, 0.6, 0]] }, shop: { at: [[-2.3, 1.6, 0], [-0.8, 1.6, 0]] },
};
const TRADE = new Set(['mechanic', 'sawyer', 'seller']), SAT = { station: 0.85, cabin: 0.45, sawmill: 0.4, lookout: 0.35, teafactory: 0.5, house: 0.16, shop: 0.45, bungalow: 0.6 };
// what a building is to the people about it: a house may be a shop
const kindOf = (L, all) => (L.type === 'house' && houseKind(L, all) === 'shop' ? 'shop' : L.type);

// (dressed for the work, at the mills, the garages and behind the counter)
const WOMEN = new Set(['freya', 'amara', 'nina', 'zoe']);
const HANDS = ['tomas', 'walter', 'ravi', 'marcus', 'kenji'].map((k) => DRIVER_IDS.indexOf(k)), AT_WORK = new Set(['garage', 'sawmill']);
// how far (m) from another building's middle is clear of it
const ROOM = { station: 8, garage: 6, cabin: 5.5, sawmill: 9.5, house: 7, chaistall: 4, busstop: 2.6, teafactory: 17, bungalow: 9, firetower: 3.5, logs: 4, stilthouse: 5, tent: 3, gompa: 14, workshop: 24, boma: 20 };

/**
 * The people of a map: [{ id (whose turn of mind: one of the ten the mind was taught, game/Mind.js), look (who they are to look
 * at) and called (their name: game/Looks.js), no two alike, x, z, yaw (0 facing +z), stay, job, by (which building), porch (the one by them: its
 * frame and size), seats ([x, z, height, yaw]), stance (0..1: how they stand), seed }], in its frame. world: a map's own (landmarks, height, water, surfaceAt,
 * treesNear, boulderTop); keep: [x, z, r] places to leave clear (where trucks start and park).
 */
export function folkOf(world, landmarks, keep = []) {
  const out = [], tmp = [], late = [], map = world.map?.id, names = new Set();
  const who = (L, k, job, id, x, z) => {
    // (nobody made from the same model as anyone within sight of them)
    const near = new Set(out.filter((p) => Math.hypot(p.x - x, p.z - z) < 130).map((p) => modelOf(p.look))), S = someone(map, job, AT_WORK.has(L.type) && roll(L.x, L.z, k + 61) < 0.3 ? null : WOMEN.has(id), roll(L.x, L.z, k + 51), near, names);
    names.add(S.called); return S;
  };
  for (const L of landmarks) {
    const here = new Set(late.slice(-5));              // (nobody twice at one place, or at the next ones)
    const kind = kindOf(L, landmarks);
    const Y = styled(L, world);
    for (let [k, S] of (SPOTS[kind] || []).entries()) {
      if (Y && S.deck) S = { ...S, x: Y.x ?? S.x, z: Y.z ?? S.z, stay: !!Y.up };
      if (roll(L.x, L.z, k) >= S.p) continue;
      const at = place(world, L, S, keep, out, tmp, landmarks);
      if (!at) continue;
      const [x, z] = at;
      const from = AT_WORK.has(L.type) || S.stay ? HANDS : ALL, start = Math.floor(roll(L.x, L.z, k + 11) * from.length);
      let one = from[start];
      for (let j = 0; j < from.length; j++) if (!here.has(from[(start + j) % from.length])) { one = from[(start + j) % from.length]; break; }
      here.add(one); late.push(one);
      out.push({ id: DRIVER_IDS[one], ...who(L, k, S.job, DRIVER_IDS[one], x, z), x, z, yaw: wrap((L.yaw || 0) + S.face), deck: !!S.deck, stay: !!S.stay, job: S.job, by: `${L.type} ${Math.round(L.x)},${Math.round(L.z)}`, ...byThem(L, world, landmarks), stance: roll(L.x, L.z, k + 23), seed: roll(L.x, L.z, k + 31) });
    }
  }
  // someone sat by the fire already, or at the table (after all the rest: whose truck stands by a building is as it was)
  for (const L of landmarks) {
    const kind = kindOf(L, landmarks); if (!(roll(L.x, L.z, 41) < (SAT[kind] || 0))) continue;
    const T = byThem(L, world, landmarks), home = kind === 'house' || kind === 'shop' || kind === 'bungalow', from = Math.floor(roll(L.x, L.z, 42) * T.seats.length);
    for (let j = 0; j < T.seats.length; j++) {
      const k = (from + j) % T.seats.length, q = T.seats[k], x = q[0] + Math.sin(q[3]) * (q[4]?.from ?? 0), z = q[1] + Math.cos(q[3]) * (q[4]?.from ?? 0);
      if (home ? !(q[4]?.chair || !q[4]) : !q[4] || q[4].chair || !clearWay(world, [x, z], [x + 0.01, z], tmp) || keep.some(([kx, kz, kr]) => Math.hypot(kx - x, kz - z) < kr)) continue;
      const here = new Set(out.filter((p) => Math.hypot(p.x - x, p.z - z) < 60).map((p) => p.id)), start = Math.floor(roll(L.x, L.z, 43) * DRIVER_IDS.length);
      const id = DRIVER_IDS.map((_, n) => DRIVER_IDS[(start + n) % DRIVER_IDS.length]).find((n) => !here.has(n)) || DRIVER_IDS[start];
      out.push({ id, ...who(L, 90, 'traveller', id, x, z), x, z, yaw: q[3], deck: false, stay: false, job: 'traveller', by: `${L.type} ${Math.round(L.x)},${Math.round(L.z)}`, ...T, sits: k, stance: roll(L.x, L.z, 44), seed: roll(L.x, L.z, 45) });
      break;
    }
  }
  return out;
}

/** What there is by a building (L) to stand, sit and work at: { porch: { x, z, yaw, w, z0, z1, h } or null, seats, benches: [{ x, z, yaw, door }] }. */
function byThem(L, world, all) {
  const kind = L.type === 'station' && L.style === 'kerala' ? 'kerala' : kindOf(L, all), Y = styled(L, world), P = Y ? Y.porch : PORCH[kind], yaw = L.yaw || 0, c = Math.cos(yaw), s = Math.sin(yaw);
  const at = (a, d) => [L.x + a * c + d * s, L.z - a * s + d * c], W = BENCH[kind], out = W?.door && at(...W.door), door = out ? { x: out[0], z: out[1] } : null;
  // (a chair a truck has sent flying is no seat)
  const yard = yardSeats(world.roadside || [], `${L.type} ${Math.round(L.x)},${Math.round(L.z)}`); for (const q of yard) { const { i } = q[4]; q[4].gone = () => !!world.broken?.[world.trees.count + i]; }
  return {
    porch: P ? { x: L.x, z: L.z, yaw, ...P } : null, seats: [...(Y ? [] : SEATS[kind] || []).map(([a, d, h]) => [...at(a, d), h, yaw]), ...yard],
    benches: (W?.at || []).map(([a, d, face]) => { const [x, z] = at(a, d); return { x, z, yaw: wrap(yaw + face), door }; }),
  };
}

/** How high (m) someone at (x, z) stands on a porch over the ground: up its edge in a step. */
export function onPorch(P, x, z) {
  if (!P) return 0;
  const dx = x - P.x, dz = z - P.z, c = Math.cos(P.yaw), s = Math.sin(P.yaw), a = Math.abs(dx * c - dz * s), d = dx * s + dz * c;
  return P.h * clamp(Math.min(P.w - a, d - P.z0 + 1, P.z1 - d) / 0.22 + 0.5, 0, 1);
}

/**
 * Where one stands at a building (L) for their spot by it (S): there, or the best place within a few steps: on bare ground
 * sooner than in the grass and its bushes, in front of the building still, a pace from anyone else ([x, z], or null).
 */
function place(world, L, S, keep, others, tmp, landmarks) {
  const c = Math.cos(L.yaw || 0), s = Math.sin(L.yaw || 0), at = (a, d) => [L.x + a * c + d * s, L.z - a * s + d * c];
  if (S.stay || S.deck) return at(S.x, S.deck && L.style === 'kerala' && L.type === 'station' ? 4.9 : S.z);
  let best = null, least = Infinity;
  for (const r of [0, 0.9, 1.8, 2.8, 4, 5.5]) for (let i = 0; i < (r ? 10 : 1); i++) {
    const dz = r * Math.cos(i * TAU / 10), [x, z] = at(S.x + r * Math.sin(i * TAU / 10), S.z + dz);
    if (dz < -0.5 || keep.some(([kx, kz, kr]) => Math.hypot(kx - x, kz - z) < kr) || others.some((o) => Math.hypot(o.x - x, o.z - z) < 1.15)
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

/** Whether one can walk straight from a to b ([x, z]): no wall, post, rock, water or drop in the way. */
export function clearWay(world, [ax, az], [bx, bz], tmp = []) {
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.6)); let was = world.height(ax, az);
  for (let i = 1; i <= n; i++) {
    const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n, h = world.height(x, z);
    tmp.length = 0;
    if (Math.abs(h - was) > 0.4 || world.water(x, z) > h - 0.02 || world.boulderTop(x, z) > h + 0.12 || world.treesNear(x, z, 0.32, tmp).length) return false;
    was = h;
  }
  return true;
}

const WALK = 1.35, RUN = 4.6;                        // m/s
const SEEN = 26, HAIL = 11;                          // m: a truck they watch, one near enough to wave to
const TETHER = 9, BY = 3.4;                          // m: how far from their place they wander; how near another is to talk to

/** What they can be at, and how long for (s, from and to). */
export const BUSY = {
  stand: [8, 18], look: [7, 15], sky: [6, 11], stroll: [5, 12], visit: [2, 4], sit: [22, 50], drink: [14, 26], phone: [13, 26], photo: [6, 11], stretch: [3.4, 4.4], rub: [5, 9], crouch: [7, 13],
  kick: [1.5, 1.7], point: [3, 4.6], wave: [2.2, 3.1], talk: [3, 5], laugh: [2.3, 3.2], shrug: [1.8, 2.4], fold: [12, 26], inspect: [9, 17], dance: [8, 14], yawn: [2.8, 3.4], drive: [60, 60],
  // (their trade, of itself: not among what the model chooses from)
  work: [14, 32],
};
// (at these they look at the truck by them, or at who they talk to; at the others, at what they are doing)
const WATCHES = new Set(['stand', 'look', 'fold', 'wave', 'talk', 'sit', 'rub', 'laugh', 'shrug', 'stroll', 'drink']);

/** One of them, moment to moment. */
export class Bystander {
  constructor(p) {
    Object.assign(this, p);
    this.home = { x: p.x, z: p.z, yaw: p.yaw }; this.post = { ...this.home };         // (their place, and where they are just now)
    this.t = p.seed * 50; this.n = Math.floor(p.seed * 1e4) + 1;
    this.speed = 0; this.gait = 0;                    // m/s, and how far through a pair of steps (rad)
    this.waving = 0; this.waved = false;
    this.fleeing = 0;
    // (their own way of going: how briskly, how long a step for their legs)
    const G = p.look ? genes(p.look) : null; this.brisk = G ? G.gait.pace : 1; this.step = G ? G.gait.stride * G.tall : 1; this.fright = 0;
    this.gaze = { t: 0, turn: 0, look: 0 }; this.blinkIn = 2 * p.seed; this.shut = -1;
    // what they are at: act (BUSY), for how much longer, how long so far; seat: what they sit on; mate: who they are with
    this.act = 'stand'; this.left = 2 + 6 * p.seed; this.at = 0; this.last = 'stand'; this.seat = null; this.mate = null; this.aim = null;
    this.minded = false; this.line = null; this.heard = null; this.turn = 0; this.quiet = 4 * p.seed;
    this.truck = 'none'; this.near = null; this.still = 0; this.met = 0; this.jumped = 0;
    this.path = []; this.inside = null; this.shift = 9 * p.seed; this.leg = p.seed > 0.5 ? 0.8 : -0.8;
    this.out = { turn: 0, look: 0, sway: 0, wave: 0, breath: 0, lid: 0, act: 'stand', at: 0, seat: 0, aim: 0 };
    if (p.sits !== undefined) { const q = p.seats[p.sits]; this.x = q[0]; this.z = q[1]; this.begin('sit', { seat: q, goal: { x: q[0], z: q[1], yaw: q[3] } }); }
  }

  rand() { this.n = (this.n * 9301 + 49297) % 233280; return this.n / 233280; }

  /** Whether they have nothing on: time for a thought. */
  get idle() { return this.left <= 0 && this.fleeing <= 0 && this.speed < 0.05; }

  /** At something else: act, for its time (or `secs`), at a place to walk to first (goal: { x, z, yaw }), if it has one. */
  begin(act, { secs = 0, goal = null, seat = null, mate = null, aim = null } = {}) {
    const [a, b] = BUSY[act];
    if (act !== this.act) this.last = this.act;
    this.act = act; this.at = 0; this.left = secs || a + (b - a) * this.rand(); this.seat = seat; this.aim = aim;
    if (mate) this.mate = mate;
    // (in and out of a workshop by its door)
    if (goal) {
      const way = [...(this.inside && goal.door !== this.inside ? [this.inside] : []), ...(goal.door && goal.door !== this.inside ? [goal.door] : []), goal].map((q) => ({ yaw: this.yaw, ...q }));
      this.post = way.shift(); this.path = way; this.inside = goal.door || null;
    }
  }

  /**
   * dt s on. trucks: [{ x, z, vx, vz, yaw, l, w (half its length and width) }], in the same frame. free(x, z): whether
   * they can walk there. Moves x, z, yaw; out: { turn, look (rad, the head: to their left, down), sway (-1..1, the weight
   * from foot to foot), wave (0..1), breath (-1..1), lid (0 open to 1 shut), act (what they are at, once they are where
   * they do it), at (s into it), seat (m: how high they sit; 0 on their feet), aim (rad, to their left: where they point) }.
   */
  update(dt, trucks, free = () => true) {
    this.t += dt; this.quiet -= dt; this.jumped -= dt;
    let near = null, d = Infinity;
    // (a truck standing empty is part of the yard)
    for (const T of trucks) { if (T.idle) continue; const q = Math.hypot(T.x - this.x, T.z - this.z); if (q < d) { d = q; near = T; } }
    this.notice(dt, near, d);
    if (this.dodge(dt, trucks, free)) { this.jumped = 4; if (this.seat) this.post = { ...this.home }; if (this.act !== 'stand') this.begin('stand', { secs: 1.2 }); this.left = 1.2; this.line = null; }
    // where they mean to go: out of the way, to where they do what they are at, or nowhere
    const back = Math.hypot(this.post.x - this.x, this.post.z - this.z);
    let go = null, pace = 0;
    if (this.fleeing > 0) { go = this.to; pace = RUN; this.fleeing -= dt; } else if (back > 0.15 && (!near || d > 7 || Math.hypot(near.vx, near.vz) < 0.3) && !this.blocked(trucks, this.post.x, this.post.z, this.act === 'inspect' || this.act === 'drive' ? 0.3 : 0.9)) { go = this.round(trucks, this.post); pace = WALK * this.brisk; }
    const dist = go ? Math.hypot(go.x - this.x, go.z - this.z) : 0;
    if (dist < 0.05) go = null;
    this.speed += clamp((go ? Math.min(pace, dist * 4 + 0.2) : 0) - this.speed, -9 * dt, (pace === RUN ? 16 : 3) * dt);
    if (this.speed < 0.02 && !go) this.speed = 0;
    let there = !go || dist < 0.15;
    if (there && this.path.length && this.fleeing <= 0 && back < 0.2) { this.post = this.path.shift(); there = false; }
    if (there) { this.at += dt; this.left -= dt; }
    // which way they face: where they go; who they talk to; the seat's way; a truck that comes near
    const o = this.out, mate = this.mate && Math.hypot(this.mate.x - this.x, this.mate.z - this.z) < BY + 1 ? this.mate : null, heed = !this.minded || WATCHES.has(this.act);
    let face = this.post.yaw;
    if (go) face = Math.atan2(go.x - this.x, go.z - this.z);
    else if (this.seat) face = this.seat[3];
    else if (this.aim !== null) face = this.aim;
    else if (mate && this.act !== 'phone') face = Math.atan2(mate.x - this.x, mate.z - this.z);
    else if (near && d < SEEN * 0.6 && heed) face = this.turnTo(Math.atan2(near.x - this.x, near.z - this.z));
    const turn = wrap(face - this.yaw), rate = go ? 9 : 1.9;
    if (go || Math.abs(turn) > 0.02) this.yaw = wrap(this.yaw + clamp(turn * 4, -rate, rate) * dt);
    if (go && this.speed > 0) {
      const k = Math.min(1, this.speed * dt / dist);
      this.x += (go.x - this.x) * k; this.z += (go.z - this.z) * k;
    }
    // (told where they are by whoever's game they live in: put right as they go, game/Shared.js)
    if (this.drift) { const k = Math.min(1, dt * 1.5), D = this.drift; this.x += D.x * k; this.z += D.z * k; D.x *= 1 - k; D.z *= 1 - k; if (Math.hypot(D.x, D.z) < 0.03) this.drift = null; }
    this.gait += this.speed * dt * (this.speed > 2.2 ? 3.1 : 4.3) / this.step;
    this.fright += ((this.fleeing > 0 || this.jumped > 2.6 ? 1 : 0) - this.fright) * (1 - Math.exp(-dt * (this.fleeing > 0 ? 14 : 1.6)));
    this.clear(trucks);
    // the head: a truck near them, who they are with, what they are at, or here and there
    const G = this.gaze, wide = this.act === 'look' ? 1.7 : 1;
    if ((G.t -= dt) <= 0) { G.t = (1.5 + 4 * this.rand()) / wide; G.turn = (this.rand() - 0.5) * 1.3 * wide; G.look = (this.rand() - 0.35) * 0.25; }
    let to = G.turn, look = G.look;
    const eye = (q, down) => { const a = wrap(Math.atan2(q.x - this.x, q.z - this.z) - this.yaw); if (Math.abs(a) < 1.9) { to = a; look = down; } };
    if (mate && heed) eye(mate, 0);
    // (a glance now and then, not a stare, once they have seen it)
    if (near && d < SEEN && heed && !(mate && (mate.line || this.line)) && !(this.minded && this.still > 14 && Math.sin(this.t * 0.7) < 0.5)) eye(near, d < 5 ? 0.1 : 0.03);
    if (this.aim !== null) { to = wrap(this.aim - this.yaw); look = -0.04; }
    if (this.speed > 0.5) { to *= 0.4; look = 0.08; }
    const ease = 1 - Math.exp(-dt * 5);
    o.turn += (clamp(to, -1.15, 1.15) - o.turn) * ease; o.look += (look - o.look) * ease;
    // a wave to someone who stops by them or crawls past: once each time (of themselves, with no mind of their own)
    if (!this.minded && near && d < HAIL && Math.hypot(near.vx, near.vz) < 4 && Math.abs(wrap(Math.atan2(near.x - this.x, near.z - this.z) - this.yaw)) < 1.2 && !this.waved && this.speed < 0.1) { this.waved = true; this.waving = 2.1 + this.rand(); }
    if (d > SEEN * 1.6) this.waved = false;
    if (this.speed > 0.5) this.waving = 0;
    this.waving = Math.max(0, this.waving - dt);
    o.wave += ((this.waving > 0 || (this.act === 'wave' && there && this.left > 0.3) ? 1 : 0) - o.wave) * (1 - Math.exp(-dt * 6));
    if (this.shut < 0 && (this.blinkIn -= dt) <= 0) { this.shut = 0; this.blinkIn = 1.8 + 4.5 * this.rand(); }
    o.lid = 0;
    if (this.shut >= 0) { this.shut += dt; o.lid = this.shut < 0.09 ? this.shut / 0.09 : Math.max(0, 1 - (this.shut - 0.09) / 0.17); if (this.shut > 0.26) this.shut = -1; }
    // the weight from one foot to the other every so often; breathing
    // (settled on one leg for a while, then over on to the other; and how they hold their hands, another way now and then)
    if ((this.shift -= dt) <= 0) { this.shift = 5 + 11 * this.rand(); this.leg = (this.leg > 0 ? -1 : 1) * (0.55 + 0.45 * this.rand()); if (this.rand() < 0.45) this.stance = this.rand(); }
    o.sway += (this.leg + 0.05 * Math.sin(this.t * 0.6 + this.seed * 9) - o.sway) * (1 - Math.exp(-dt * 2.1)); o.breath = Math.sin(this.t * 1.55);
    // what they are at, once they are there and as long as it lasts
    const on = there && this.fleeing <= 0 && this.speed < 0.3 && (this.left > 0 || this.act === 'sit' || this.act === 'fold');
    o.act = on ? this.act : 'stand'; o.at = this.at; o.seat = on && this.act === 'sit' ? (this.seat ? this.seat[2] : 0.12) : 0;
    o.aim = this.aim === null ? 0 : wrap(this.aim - this.yaw);
    if (this.line && (this.line.left -= dt) <= 0) this.line = null;
    return o;
  }

  /** What the truck nearest them is to them just now: none, far, passing, close, stopped, parked or again. */
  notice(dt, T, d) {
    const v = T ? Math.hypot(T.vx, T.vz) : 0, was = this.truck;
    this.near = d < 60 ? T : null;
    if (d > 45) { if (this.met > 0) this.met = -1; }        // (gone: if it comes back, it is back again)
    this.still = d < 15 && v < 0.7 ? this.still + dt : 0;
    let now = 'none';
    if (this.jumped > 0) now = 'close';
    else if (this.still > 0.8) { now = this.still > 14 ? 'parked' : this.met < 0 ? 'again' : 'stopped'; } else if (T && d < 24 && v > 3.5) now = 'passing';
    else if (T && d < 65 && d > 30 && v > 3) now = 'far';
    else if (T && d < 15) now = was === 'none' || was === 'far' ? 'none' : was;
    if (this.still > 14) this.met = 1;
    if (d > 45) this.greeted = false;
    if (now !== was) { this.truck = now; this.news = now === 'close' || now === 'stopped' || now === 'again' || (now === 'passing' && this.rand() < 0.6); }
  }

  /** Turned as far to a truck as is easy from where they stand: half round, the head the rest. */
  turnTo(to) { return this.post.yaw + clamp(wrap(to - this.post.yaw) * 0.6, -1.1, 1.1); }

  /** Whether a truck stands on, or is about to be on, a place. */
  blocked(trucks, x, z, room = 0.9) {
    return trucks.some((T) => { const [f, r] = inFrame(T, x, z); return Math.abs(f) < T.l + room && Math.abs(r) < T.w + room; });
  }

  /** Where to walk to next on the way to `to`: itself, or a corner of a truck standing in between. */
  round(trucks, to) {
    for (const T of trucks) {
      if (Math.hypot(T.vx, T.vz) > 0.4 || Math.hypot(T.x - this.x, T.z - this.z) > 9) continue;
      const me = inFrame(T, this.x, this.z), it = inFrame(T, to.x, to.z), off = ([f, r]) => Math.max(Math.abs(f) - T.l, Math.abs(r) - T.w);
      // (as near by as they and the place are already, but no nearer)
      const room = Math.max(0.05, Math.min(0.36, off(me) - 0.02, off(it) - 0.02)), shut = (a, b) => through(a, b, T.l + room, T.w + room);
      if (!shut(me, it)) continue;
      // (the shortest way round, by one corner of it or two)
      const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), at = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([f, r]) => [f * (T.l + 0.6), r * (T.w + 0.6)]);
      const on = at.map((c) => (shut(c, it) ? Infinity : far(c, it))), all = at.map((c, n) => Math.min(on[n], ...at.map((e, m) => (m === n || shut(c, e) ? Infinity : far(c, e) + on[m]))));
      let best = null, least = Infinity;
      at.forEach((c, n) => { const d = far(me, c); if (d > 0.15 && d + all[n] < least && !shut(me, c)) { least = d + all[n]; best = c; } });
      if (best) { const s = Math.sin(T.yaw), c = Math.cos(T.yaw); return { x: T.x + s * best[0] + c * best[1], z: T.z + c * best[0] - s * best[1] }; }
    }
    return to;
  }

  /** A truck coming at them: off to the side of its way, the nearer one they can stand on. True as they start. */
  dodge(dt, trucks, free) {
    if (this.stay) return false;
    for (const T of trucks) {
      const v = Math.hypot(T.vx, T.vz), W = T.waits?.who === this ? T.waits : null;
      const dx = this.x - (W || T).x, dz = this.z - (W || T).z;
      let ux, uz, reach;
      // (one that waits for them: off its way. At a crawl or standing, too close to it: away from its side)
      if (W) { ux = W.ux; uz = W.uz; reach = Infinity; } else if (v < 0.6) { if (!this.blocked([T], this.x, this.z, this.act === 'inspect' ? 0.2 : 0.45)) continue; ux = Math.sin(T.yaw); uz = Math.cos(T.yaw); reach = Infinity; } else { ux = T.vx / v; uz = T.vz / v; reach = T.l + 2.5 + v * 1.7; }
      const ahead = dx * ux + dz * uz, off = dx * uz - dz * ux, wide = T.w + 1.0 + Math.min(1, v * 0.05);
      if (ahead < -T.l - 0.5 || ahead > reach || Math.abs(off) > wide) continue;
      if (this.fleeing > 0.4) return false;
      const step = (sd) => ({ x: this.x + uz * sd * (wide + 0.9 - off * sd), z: this.z - ux * sd * (wide + 0.9 - off * sd) });
      const a = off >= 0 ? 1 : -1, A = step(a), B = step(-a);
      this.to = free(A.x, A.z) || !free(B.x, B.z) ? A : B;
      this.fleeing = 1.6;
      return v > 1.5;
    }
    return false;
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

/** Whether the line from a to b goes through a box of half length l and half width w about the middle (all [ahead, across]). */
function through(a, b, l, w) {
  let from = 0, till = 1;
  for (const [p, q, h] of [[a[0], b[0], l], [a[1], b[1], w]]) {
    const d = q - p;
    if (Math.abs(d) < 1e-9) { if (Math.abs(p) >= h) return false; continue; }
    const u = (-h - p) / d, v = (h - p) / d; from = Math.max(from, Math.min(u, v)); till = Math.min(till, Math.max(u, v));
  }
  return till - from > 1e-6;
}

/** The hour (0 to 24) as they call it. */
export const hourName = (h) => (h < 5 || h >= 20 ? 'night' : h < 7 ? 'dawn' : h < 11 ? 'morning' : h < 14 ? 'noon' : h < 17.5 ? 'afternoon' : 'dusk');

const TO_DRIVER = new Set(['hello', 'road', 'close', 'again']), THINK = 60, TALK = 32;     // m: who thinks at all, who is near enough to be heard

/**
 * The lot of them, each with a mind: whoever has nothing on is given a thought, one at a time, the nearest first, and what
 * they say is heard by whoever is with them, who answers.
 */
export class Company {
  /**
   * ask(moment, options): a promise of a thought (game/Mind.js think; in the game its worker's). world: the game's, for
   * where they can walk; placeOf(p): their map's place names (Mind.js placeOf); beaconsBy(p): [{ name, x, z }], what they
   * can point at. tell(p, words, about, place): what they say as it is written (Mind.js spoken). rides: their trucks (game/Rides.js), if they have any.
   */
  constructor({ ask, world, placeOf, beaconsBy = () => [], tell, rides = null }) {
    Object.assign(this, { ask, world, placeOf, beaconsBy, tell, rides });
    this.recent = [];                                         // (what has been said lately: not again)
    this.asking = 0; this.talk = true; this.thoughts = 0; this.sayT = 0;
  }

  /** dt s on: folk (those about), eyes (who hears them: { x, z }, or a list of them), now: { hour, rain }. After their own update. */
  update(dt, folk, eyes, now) {
    this.hour = now.hour; this.sayT -= dt; const E = [eyes].flat(), hears = (p) => E.reduce((d, e) => Math.min(d, Math.hypot(p.x - e.x, p.z - e.z)), Infinity);
    let best = null, least = Infinity;
    for (const p of folk) {
      p.minded = true;
      if (p.ride?.state === 'boarding') continue;            // (off to their truck: nothing else till they are in it)
      const d = hears(p);
      if (d > THINK) { if (p.idle) p.left = 5; continue; }
      // (what a truck does by them comes before what they were at)
      if (p.news && p.fleeing <= 0 && p.speed < 2 && (p.at > 1.2 || p.act === 'stand') && !(p.line && p.line.left > 0.6)) { p.news = false; p.left = 0; p.path = []; p.post = { x: p.x, z: p.z, yaw: p.yaw }; }
      if (p.asked || !p.idle || p.jumped > 2.6) continue;
      if (p.heard && p.heard.from.line) continue;           // (they hear them out first)
      const w = d - (p.heard ? 30 : 0) - (p.truck === 'none' ? 0 : 15);
      if (w < least) { least = w; best = p; }
    }
    if (best && this.asking < 1) this.wonder(best, folk, hears(best), now);
  }

  /** Their moment, as the model was taught them (tools/mind/corpus.py). */
  moment(p, folk, now) {
    const T = p.truck === 'none' ? null : p.near, seen = p.truck === 'stopped' || p.truck === 'parked' || p.truck === 'again', mate = this.by(p, folk);
    return {
      me: p.name || p.id, job: p.job === 'walker' ? 'villager' : p.job || 'traveller', land: this.placeOf(p).land, time: hourName(now.hour), sky: now.rain ? 'rain' : 'clear', truck: p.truck, rig: T && p.truck !== 'far' ? T.kind || 'truck' : 'none',
      dirt: seen && T?.dirty ? 'muddy' : 'clean', dmg: seen && T?.dented ? 'dented' : 'fine', with: mate ? 'friend' : 'alone', last: p.act === 'work' ? 'inspect' : p.act, turn: p.heard ? p.turn : 0, heard: p.heard ? { about: p.heard.about, words: p.heard.words } : null, mate,
    };
  }

  /** Who is by them, near enough to talk to. */
  by(p, folk) {
    let best = null, least = BY;
    for (const q of folk) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (q !== p && q.fleeing <= 0 && d < least) { least = d; best = q; } }
    return best;
  }

  /** What there is for them to do where they are. */
  can(p, m, folk) {
    const no = new Set(['work']), T = p.near, still = T && Math.hypot(T.vx, T.vz) < 0.5 && Math.hypot(T.x - p.x, T.z - p.z) < 13;
    if (p.stay) for (const a of ['stroll', 'visit', 'sit', 'inspect', 'kick', 'crouch', 'dance']) no.add(a);
    if (!still) no.add('inspect');
    if (m.mate || !folk.some((q) => q !== p && !q.mate && q.fleeing <= 0 && Math.hypot(q.x - p.home.x, q.z - p.home.z) < 14)) no.add('visit');
    if (!m.mate && m.truck === 'none') for (const a of ['talk', 'wave', 'laugh', 'shrug', 'point']) no.add(a);
    if (!p.stay && !this.seatFor(p, folk) && !this.ground(p, m)) no.add('sit');
    if (p.act === 'sit') no.add('sit');
    if (!this.rides?.ready(p)) no.add('drive');
    if (p.greeted) no.add('wave');                            // (once is enough)
    return Object.keys(BUSY).filter((a) => !no.has(a));
  }

  /** The nearest free seat to them, or null: after dark one by the fire before any other. */
  seatFor(p, folk) {
    let best = null, least = TETHER; const dark = this.hour !== undefined && (this.hour < 6.2 || this.hour > 18.6);
    for (const s of p.seats || []) { const d = Math.hypot(s[0] - p.x, s[1] - p.z) * (dark && s[4]?.fire ? 0.5 : 1), f = s[4]?.from ?? 0.3; if (d < least && !s[4]?.gone?.() && !folk.some((q) => q !== p && Math.hypot(q.post.x - s[0], q.post.z - s[1]) < 0.55) && clearWay(this.world, [p.x, p.z], [s[0] + Math.sin(s[3]) * f, s[1] + Math.cos(s[3]) * f])) { least = d; best = s; } }
    return best;
  }

  /** Whether they would sit down on the ground where they are. */
  ground(p, m) { return m.sky !== 'rain' && onPorch(p.porch, p.x, p.z) < 0.1 && !/mud|snow|road|ice/.test(this.world.surfaceAt(p.x, p.z).name); }

  /** A free place at their work, or null. */
  benchFor(p, folk) {
    const free = (p.benches || []).filter((b) => !folk.some((q) => q !== p && Math.hypot(q.post.x - b.x, q.post.z - b.z) < 0.9) && (p.inside ? true : p.stay || clearWay(this.world, [p.x, p.z], b.door ? [b.door.x, b.door.z] : [b.x, b.z])));
    return free.length ? free[Math.floor(p.rand() * free.length)] : null;
  }

  /** Somewhere down the street from someone on their way (or back up it): past the houses' fronts, a clear way there. */
  along(p, folk) {
    const face = p.home.yaw - 1.45, s = Math.sin(face), c = Math.cos(face), at = (p.x - p.home.x) * c - (p.z - p.home.z) * s, on = at > 12 ? -1 : at < -12 ? 1 : p.rand() < 0.5 ? 1 : -1;
    for (let i = 0; i < 9; i++) {
      const far = on * (i % 3 === 2 ? -1 : 1) * (28 - 2.6 * i - 6 * p.rand()), out = (p.rand() - 0.5) * 3.4, x = p.home.x + far * c + out * s, z = p.home.z - far * s + out * c;
      if (Math.hypot(x - p.x, z - p.z) > 5 && !folk.some((q) => q !== p && Math.hypot(q.post.x - x, q.post.z - z) < 1.2) && footing(this.world, x, z) && clearWay(this.world, [p.x, p.z], [x, z])) return { x, z, yaw: Math.atan2(x - p.x, z - p.z) };
    }
    return null;
  }

  async wonder(p, folk, d, now) {
    const m = this.moment(p, folk, now), mate = m.mate, place = this.placeOf(p); m.mate = undefined;
    // (not all at once, not when nobody could hear, and seldom to themselves)
    const driver = m.truck !== 'none' && m.truck !== 'far', hush = !this.talk || d > TALK || (!p.heard && (this.sayT > 0 || p.quiet > 0 || (!driver && p.rand() < 0.35)));
    p.asked = true; this.asking++;
    try {
      const options = { can: this.can(p, { ...m, mate }, folk), hush, done: p.greeted ? ['hello', 'again'] : [], without: ['FORD', 'HILL', 'BOG', 'SPOT', 'HOME'].filter((k) => !place[k]) };
      // (a truck standing ready is a temptation: a drive in a minute or two, not once in five)
      options.lean = { '#drive': options.can.includes('drive') ? 4 : 1, '%weather': now.rain ? 2.5 : 1, '#sit': options.can.includes('sit') && !now.rain && this.seatFor(p, folk)?.[4]?.fire && (now.hour < 6.2 || now.hour > 18.6) ? 5 : 1 };          // (and so is rain a thing to speak of)
      let th = await this.ask(m, options);
      // (said just lately, here: something else, or nothing)
      for (let i = 0; i < 2 && th && this.recent.includes(th.words.join(' ')); i++) th = await this.ask(m, i ? { ...options, hush: true } : options);
      if (th?.words.length) { this.recent.push(th.words.join(' ')); if (this.recent.length > 40) this.recent.shift(); }
      if (th && p.fleeing <= 0 && !p.riding && p.ride?.state !== 'boarding') { this.thoughts++; this.live(p, th, m, mate, folk, place); }
    } finally { p.asked = false; this.asking--; p.heard = null; if (p.idle) p.left = 1; }
  }

  /** A thought lived out. */
  live(p, th, m, mate, folk, place) {
    let { act } = th, o = {};
    if (act === 'drive' && p.ride) place = this.rides.reach(p, place);
    if (act === 'wave' || th.about === 'hello' || th.about === 'again') p.greeted = true;
    const step = (r, n = 10) => {
      // somewhere near their place that they can get to and stand on
      for (let i = 0; i < n; i++) {
        const a = p.rand() * TAU, k = r * (0.45 + 0.55 * p.rand()), x = p.home.x + Math.sin(a) * k, z = p.home.z + Math.cos(a) * k;
        if (Math.hypot(x - p.x, z - p.z) > 1.2 && !folk.some((q) => q !== p && Math.hypot(q.post.x - x, q.post.z - z) < 1) && footing(this.world, x, z) && clearWay(this.world, [p.x, p.z], [x, z])) return { x, z, yaw: p.home.yaw + (p.rand() - 0.5) * 2 };
      }
      return null;
    };
    if (p.act === 'sit' && !['stroll', 'visit', 'inspect', 'stretch', 'crouch', 'kick', 'dance', 'photo'].includes(act)) {
      // (they stay sat down for what one does sitting)
      o.seat = p.seat; act = 'sit'; o.secs = 7 + 12 * p.rand();
    }
    // (whoever has a trade gets on with it when nothing better is on; and comes out again after)
    if (!th.words.length && !m.heard && TRADE.has(p.job) && ['stand', 'look', 'fold', 'stroll', 'crouch', 'rub', 'sky', 'stretch', 'yawn'].includes(act) && p.rand() < 0.6) { const b = this.benchFor(p, folk); if (b) { p.begin('work', { goal: b }); p.mate = null; return; } }
    if (p.inside && (act === 'stroll' || act === 'visit' || p.rand() < 0.5)) { p.begin('stand', { goal: { ...p.home } }); return; }
    // (whoever is on their way somewhere goes on down the street, some tens of metres, and back by and by)
    if (p.job === 'walker' && !th.words.length && !m.heard && !mate && ['stand', 'look', 'stroll', 'visit', 'sky', 'fold', 'stretch', 'phone', 'yawn'].includes(act) && p.rand() < 0.75) { o.goal = this.along(p, folk); if (o.goal) { p.begin('stroll', { goal: o.goal, secs: 2 + 5 * p.rand() }); p.mate = null; return; } }
    if (act === 'stroll') { o.goal = step(p.rand() < 0.25 ? 2.5 : 7); if (!o.goal) act = 'look'; }
    if (act === 'visit') {
      const q = folk.filter((f) => f !== p && f.fleeing <= 0 && !f.mate && Math.hypot(f.x - p.home.x, f.z - p.home.z) < 14).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
      const a = q && Math.atan2(p.x - q.x, p.z - q.z), spot = q && [0, 0.6, -0.6, 1.2, -1.2].map((k) => [q.x + Math.sin(a + k) * 1.3, q.z + Math.cos(a + k) * 1.3]).find(([x, z]) => footing(this.world, x, z) && clearWay(this.world, [p.x, p.z], [x, z]));
      if (spot) o = { goal: { x: spot[0], z: spot[1], yaw: a + Math.PI }, mate: q }; else act = 'look';
    }
    if (act === 'sit' && !o.seat && p.act !== 'sit') { o.seat = this.seatFor(p, folk); if (o.seat) o.goal = { x: o.seat[0], z: o.seat[1], yaw: o.seat[3] }; }
    if (act === 'inspect' && p.near) {
      const T = p.near, [, r] = inFrame(T, p.x, p.z), sd = r >= 0 ? 1 : -1, f = (p.rand() - 0.3) * T.l * 1.2, c = Math.cos(T.yaw), s = Math.sin(T.yaw), off = sd * (T.w + 0.75), x = T.x + s * f + c * off, z = T.z + c * f - s * off;
      if (clearWay(this.world, [p.x, p.z], [x, z])) o = { goal: { x, z, yaw: Math.atan2(T.x - x, T.z - z) } }; else act = 'look';
    }
    if (th.words.length) {
      const text = this.tell(p, th.words, mate, place), secs = clamp(1.6 + text.length * 0.062, 2.4, 7);
      p.line = { text, left: secs, words: th.words, about: th.about }; p.quiet = 7 + 10 * p.rand(); this.sayT = secs + 0.8;
      if (act === 'talk' || act === 'point' || (act === 'sit' && p.act === 'sit')) o.secs = secs + 0.3 + (act === 'sit' ? 4 : 0);
      // they point at the very place they speak of
      const at = this.beaconsBy(p).find((b) => text.toLowerCase().includes(b.name.toLowerCase().replace(/^the /, '')));
      if (at && !o.goal && !o.seat && (act === 'point' || act === 'talk')) { act = 'point'; o.aim = Math.atan2(at.x - p.x, at.z - p.z); }
      const heard = mate && !(TO_DRIVER.has(th.about) && m.truck !== 'none') && th.about !== 'bye';
      if (heard && !o.goal) {
        p.mate = mate; mate.mate = p; mate.heard = { about: th.about, words: th.words, from: p }; mate.turn = Math.min(3, (m.turn || 0) + 1);
        if (mate.act !== 'sit') mate.left = Math.min(mate.left, secs * 0.8);
        else mate.left = Math.min(mate.left, secs);
      } else if (mate && th.about === 'bye') { p.mate = null; mate.mate = null; mate.quiet = p.quiet = 14 + 10 * p.rand(); }
    } else if (m.heard) { p.mate = null; }
    if (act === 'drive') { if (this.rides?.go(p, p.line?.text || '')) return; act = 'look'; }
    if (act === 'point' && !o.aim && p.near) o.aim = Math.atan2(p.near.x - p.x, p.near.z - p.z);
    if (act === 'photo' && o.aim === undefined) o.aim = p.near && m.truck !== 'none' && p.rand() < 0.6 ? Math.atan2(p.near.x - p.x, p.near.z - p.z) : p.home.yaw + (p.rand() - 0.5) * 2.4;
    if (o.goal && !o.mate) p.mate = null;
    if (!o.goal && !o.seat && p.act === 'sit' && act !== 'sit') { /* up from the seat, and a step off it */ const s = p.seat, f = s?.[4]?.from ?? 0.45; if (s) o.goal = { x: s[0] + Math.sin(s[3]) * f, z: s[1] + Math.cos(s[3]) * f, yaw: s[3] }; }
    p.begin(act, o);
  }
}
