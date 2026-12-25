// A track's obstacles: what makes an off-road trail one. Each is something to read from the driver's seat and pick a
// line over, with a stretch of easy going between it and the next, as many and as big as the track is hard (a trail's
// `hard`, 1 to 6, world/maps/grades.js), sized from how real trails are graded (ledges under 30 cm on an easy one,
// under 45 on a hard one, to 60 and past it on the worst: README, "How hard a trail is"):
//
//   ledges    beds of rock standing across the track in steps, lower on one side than the other: that side is the line
//   twist     humps left and right by turns, a wheelbase apart, that stand a truck on two opposite wheels
//   camber    the bed tilted sideways, towards the drop where there is one
//   whoops    rollers across the track, beaten up by trucks at speed
//   washout   a gully the rain has cut across it at a slant: take it square, or one wheel at a time
//   hole      a basin of brown water and mud the width of the track
//   log       a fallen trunk to climb over; corduroy: logs laid side by side over soft ground
//   trench    ruts worn down past a truck's clearance by winters of trucks spinning in them, the clay between them left
//             standing for its belly to hang on: straddle them, one wheel up on the middle, or go in and hope (grade 6)
//   rocks     a stretch strewn with stones bedded in it, some to straddle, some to put a tyre on (the map's boulders,
//             world/WorldGen.js, so only their ground is worked out here)
//
// Planned once as a map is made (plan), kept with its data, and worked out from the track's line at each point like
// its ruts (world/Worn.js), for the physics and the renderer alike. Pure logic: runs in Node for the tests.
import { hash2, vnoise } from './Noise.js';

export const KINDS = ['ledges', 'twist', 'camber', 'whoops', 'washout', 'hole', 'log', 'corduroy', 'rocks', 'trench'];
/** What a trail's `hard` is called, and the colour it has on the map and its sign. */
export const GRADES = [null, { name: 'Easy', color: '#5fae5a' }, { name: 'Moderate', color: '#4a90d9' }, { name: 'Hard', color: '#e0a52e' }, { name: 'Severe', color: '#d9572f' }, { name: 'Extreme', color: '#b3243c' }, { name: 'Ultra Pro', color: '#8f3fe0' }];

const FADE = 1.3;                 // m past an obstacle's half-width it comes back to the bed over
export const REACH_OUT = 6.4;     // m off a track's line that any obstacle reaches (its half-width at most 5)
const RISER = 0.24;               // m that a ledge's face stands over
export const LOG_HALF = 2.5;      // m: half a log's length
export const LOG_GAP = 0.34;      // m between a corduroy's logs

const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const bump = (d, w) => { if (d >= w) return 0; const k = Math.cos(d / w * Math.PI / 2); return k * k; };

/**
 * The height (m, up) that obstacle o raises the ground at s m along its track and u m to the left of its wheel line.
 * o: { k (kind), a, b (m along that it starts and ends), h (its size, m), w (half its width), ... }.
 */
export function liftOf(o, s, u) {
  if (s <= o.a || s >= o.b) return 0;
  const au = Math.abs(u), side = 1 - sstep(o.w, o.w + FADE, au);
  if (side <= 0 && o.k !== 'camber') return 0;
  switch (o.k) {
    case 'ledges': {
      // t: along the way the steps climb, from the first one's foot; each one's face crooked, and at a slant
      const t = (o.up > 0 ? s - o.a : o.b - s) - 2 - o.skew * u - 0.3 * (vnoise(u * 0.9, 1.7, o.seed) - 0.5);
      const k = Math.floor(t / o.run), low = sstep(-0.5, 1.3, u * o.line);
      const hk = (i) => (i < 0 || i >= o.n ? 0 : o.h * (0.8 + 0.4 * hash2(i, o.seed, 61)) * (1 - 0.5 * low) * (0.9 + 0.2 * vnoise(u * 1.3, i * 3.1, o.seed + 5)));
      // (up its face, back down along the slab to the foot of the next one, a third of a step under the bed)
      const at = t - k * o.run, h = hk(k), next = hk(k + 1);
      let y;
      if (t < 0) y = -0.35 * next * sstep(-1.8, 0, t);
      else if (k >= o.n) y = 0;
      else { const top = 0.65 * h, foot = k + 1 < o.n ? -0.35 * next : 0, f = Math.max(0, at - RISER) / (o.run - RISER); y = at < RISER ? -0.35 * h + h * sstep(0, RISER, at) : top + (foot - top) * f; }
      return y * side;
    }
    case 'twist': {
      // (up on the left while it is down on the right, and the other way a wheelbase on; coming in and out over one)
      const t = s - o.a, env = sstep(0, o.run * 0.6, t) * sstep(0, o.run * 0.6, o.b - s);
      return o.h * Math.sin(Math.PI * t / o.run) * Math.max(-1, Math.min(1, u / 0.75)) * env * side;
    }
    case 'camber': {
      const env = sstep(0, 6, s - o.a) * sstep(0, 6, o.b - s), v = Math.max(-o.w, Math.min(o.w, u));
      return -o.line * o.h * v * env * (1 - sstep(o.w, o.w + FADE, au));
    }
    case 'whoops': {
      const t = s - o.a, len = o.b - o.a;
      return o.h * (0.5 - 0.5 * Math.cos(2 * Math.PI * t / o.run) - 0.42) * sstep(0, 2, t) * sstep(0, 2, len - t) * (0.85 + 0.3 * vnoise(t / 4, u * 0.5, o.seed)) * side;
    }
    case 'washout': {
      // (deeper the way the water ran, its walls steeper on the uphill side; the earth out of it thrown up beside it)
      const t = s - (o.a + o.b) / 2 - o.skew * u - 0.35 * (vnoise(u * 0.8, 2.3, o.seed) - 0.5) * 2, w = o.run * (0.85 + 0.3 * vnoise(u * 0.7, 5.1, o.seed));
      const deep = o.h * (0.75 + 0.18 * Math.max(-1.6, Math.min(1.6, u * o.line))), d = Math.abs(t);
      return (d < w ? -deep * Math.pow(bump(d, w), 0.8) : 0.12 * deep * bump(Math.abs(d - w - 0.35), 0.35)) * side;
    }
    case 'hole': {
      const mid = (o.a + o.b) / 2, half = (o.b - o.a) / 2, e = Math.hypot((s - mid) / half, u / (o.w + 0.3)) + 0.22 * (vnoise(s * 0.7, u * 0.7, o.seed) - 0.5);
      return -o.h * (1 - sstep(0.5, 1, e));
    }
    case 'trench': {
      // (each rut wide enough for a mud tyre, its walls clay a tyre can climb; the one on the line's side the shallower;
      // the clay thrown out of them heaped along both sides)
      const env = sstep(0, 3.2, s - o.a) * sstep(0, 3.2, o.b - s) * (0.82 + 0.36 * vnoise(s / 3.7, 0.5, o.seed)), wide = 0.24 + 0.05 * vnoise(s / 2.9, 7.7, o.seed);
      const r = Math.min(Math.abs(u - 0.8), Math.abs(u + 0.8)), deep = o.h * (u * o.line > 0 ? 0.72 : 1);
      // (and the top of the clay between them scraped off by every axle that has been through)
      return (0.16 * o.h * bump(Math.abs(au - 1.55), 0.45) - deep * (1 - sstep(wide, wide + 0.26, r)) - 0.3 * o.h * (1 - sstep(0.2, 0.5, au))) * env * side;
    }
    // (its logs lie on the ground, no part of it: world/World.js layLogs)
    default: return 0;
  }
}
/** The radius of a log that stands h out of the ground: a little more than half of it above. */
export const logR = (h) => 1.28 * h;

/** The obstacle of a line's list (in order along it, none overlapping) that s falls in, or null. */
export function obstacleAt(list, s) {
  let a = 0, b = list.length - 1;
  while (a <= b) { const m = (a + b) >> 1, o = list[m]; if (s <= o.a) b = m - 1; else if (s >= o.b) a = m + 1; else return o; }
  return null;
}

// how big each kind is by how hard the track is (1 to 6; none on an easy one), m; and how far apart they come
const SIZE = {
  ledges: [0, 0, 0.14, 0.22, 0.31, 0.4, 0.46], twist: [0, 0, 0.1, 0.16, 0.23, 0.3, 0.36], camber: [0, 0, 0.1, 0.16, 0.22, 0.28, 0.3],
  whoops: [0, 0, 0.22, 0.32, 0.4, 0.48, 0.5], washout: [0, 0, 0.18, 0.3, 0.42, 0.56, 0.66], hole: [0, 0, 0.2, 0.27, 0.34, 0.42, 0.55],
  log: [0, 0, 0.1, 0.16, 0.22, 0.3, 0.34], corduroy: [0, 0, 0.07, 0.09, 0.11, 0.12, 0.13], rocks: [0, 0, 0.17, 0.26, 0.34, 0.4, 0.44],
  trench: [0, 0, 0, 0, 0, 0, 0.33],
};
const GAP = [0, 0, [38, 70], [18, 36], [10, 22], [7, 15], [6, 12]];

/**
 * A track's obstacles: L its line (world/Worn.js lines), at(s): what the ground is like s m along it { ground ('rock',
 * 'earth', 'mud', 'sand', 'snow'), grade (how steep it climbs, up > 0), fall (which side drops away, 1 left, -1 right,
 * 0 neither), woods (trees by it), dry (a map with no mud), clay (a map of wet clay), ok (nothing in the way of an obstacle: a junction, water, a yard, the map's edge) }.
 */
export function plan(L, at, crawl = 0) {
  const D = L.hard | 0, out = [];
  if (D < 2) return out;
  const seed = L.seed + 77, H = (i, k) => hash2(i, seed, 900 + k), [g0, g1] = GAP[D].map((v) => (crawl ? v / (crawl * 1.7) : v));
  let s = 18 + 14 * H(0, 1), last = '', before = '';
  for (let i = 1; s < L.len - 16 && i < 4000; i++) {
    const g = at(s + 4);
    if (!g.ok) { s += 5; continue; }
    const steep = Math.abs(g.grade), W = weights(g, steep, D);
    // (a crawling valley's tracks, map.crawl: stone and nothing else, that many times the size, one after the other)
    if (crawl) for (const k in W) if (!STONE.has(k)) W[k] = 0;
    // (never the one just had, seldom the one before it)
    if (W[last]) W[last] = 0;
    if (W[before]) W[before] *= 0.35;
    let sum = 0;
    for (const k of KINDS) sum += W[k] || 0;
    if (sum <= 0) { s += 8; continue; }
    let r = H(i, 2) * sum, k = null;
    for (const q of KINDS) { r -= W[q] || 0; if (W[q] && r <= 0) { k = q; break; } }
    const o = make(k || 'twist', s, D, g, L, i, H, crawl || 1);
    // (all of it on ground fit for it)
    let fit = o.b < L.len - 12;
    for (let q = o.a; fit && q <= o.b + 2; q += 2) fit = at(q).ok;
    // (a mud hole with a way out of it that climbs is a trap for a stock truck: its tyres are full of mud by then)
    if (fit && o.k === 'hole' && D < 4) fit = Math.abs(at(Math.max(0, o.a - 7)).grade) < 0.09 && Math.abs(at(o.b + 7).grade) < 0.09;
    if (!fit) { s += 6; continue; }
    out.push(o);
    before = last; last = o.k;
    s = o.b + g0 + (g1 - g0) * H(i, 3);
  }
  return out;
}

function weights(g, steep, D) {
  const W = {};
  // (a pitch this steep is the obstacle: a stock truck has no grip left over for another on it)
  if (steep > (g.ground === 'snow' ? 0.16 : 0.26) && D < 5) return W;
  // (nor has any truck, up wet clay as steep: it wants a run at it, and rocks at its foot take that away)
  if (steep > 0.26 && g.clay && g.ground === 'earth' && !g.rocky) return { trench: 1 };
  if (g.ground === 'snow') return { twist: 1, whoops: 0.6 };
  if (g.ground === 'sand') return steep < 0.1 ? { whoops: 1.4, twist: 0.7, washout: 0.5 } : { twist: 1, washout: 0.6 };
  const rock = g.ground === 'rock' || g.rocky;
  W.ledges = (rock ? 2.6 : 0.7) * (steep > 0.05 ? 1.5 : 0.8);
  W.rocks = rock ? 2 : 0.8;
  W.twist = steep < 0.2 ? 1.3 : 0.5;
  W.camber = steep < 0.14 ? (g.fall ? 1.2 : 0.5) : 0;
  W.washout = rock ? 0.3 : steep > 0.07 ? 1.6 : 0.6;
  // (a hole full of water and mud: not where it never rains, nor where it is frozen)
  if (!rock && steep < 0.05 && !g.dry) W.hole = g.ground === 'mud' ? 2 : 1.1;
  if (!rock && steep < 0.08 && D < 5) W.whoops = 0.6;
  if (g.woods && !rock) { W.log = 1.1; if (steep < 0.05) W.corduroy = g.ground === 'mud' ? 2 : 0.4; }
  if (D > 5 && !rock) W.trench = steep < 0.34 ? 2.6 : 1;
  // (humps in mud only hang a truck up on its belly)
  if (g.ground === 'mud') { W.ledges = 0; W.camber = 0; W.rocks = 0.3; W.washout = 0; W.twist = 0; W.whoops = 0; }
  return W;
}

const STONE = new Set(['ledges', 'rocks', 'twist', 'camber']);
function make(k, s, D, g, L, i, H, big = 1) {
  const size = SIZE[k][D] * big * (0.82 + 0.36 * H(i, 4)), w = Math.min(5, Math.max(2.3, (L.width || 2.3) * 0.95)), line = H(i, 5) < 0.5 ? -1 : 1;
  const o = { k, a: s, b: s, h: size, w, line, seed: (L.seed + i * 13) % 100000 };
  switch (k) {
    case 'ledges': o.n = 1 + Math.floor(H(i, 6) * (D >= 4 ? 3.4 : 2.6)); o.run = 2.7 + 1.6 * H(i, 7); o.skew = (H(i, 8) - 0.5) * 0.5; o.up = g.grade > 0.03 ? 1 : g.grade < -0.03 ? -1 : line; o.b = s + 4 + o.n * o.run + 1; break;
    case 'twist': o.run = 2.4 + 0.5 * H(i, 7); o.n = 3 + Math.floor(H(i, 6) * 3); o.b = s + o.n * o.run; break;
    case 'camber': o.b = s + 18 + 14 * H(i, 6); if (g.fall) o.line = g.fall; break;
    case 'whoops': o.run = 5 + 1.8 * H(i, 7); o.n = 3 + Math.floor(H(i, 6) * 4); o.b = s + o.n * o.run; break;
    case 'washout': o.run = 0.75 + 0.25 * D * 0.4 + 0.3 * H(i, 7); o.skew = (H(i, 8) < 0.5 ? -1 : 1) * (0.35 + 0.5 * H(i, 9)); o.b = s + 2 * (o.run + 0.8 + Math.abs(o.skew) * (w + 1)); if (g.fall) o.line = g.fall; break;
    case 'hole': o.b = s + 5 + 1.1 * D + 3 * H(i, 6); break;
    case 'log': o.skew = (H(i, 8) - 0.5) * 0.7; o.b = s + 2 * (logR(size) + Math.abs(o.skew) * LOG_HALF + 0.3); break;
    case 'corduroy': o.n = 9 + Math.floor(H(i, 6) * 12); o.b = s + 1.2 + o.n * LOG_GAP; break;
    case 'rocks': o.b = s + 9 + 3 * D + 8 * H(i, 6); break;
    case 'trench': o.b = s + 11 + 13 * H(i, 6); break;
  }
  return o;
}

/**
 * The stones of a 'rocks' stretch: [{ s, u (where along and across), size (half its width, m), top (m it stands out of
 * the ground) }]. Bedded down, bigger ones between the wheels' lines and beside them; on each stretch one side has the
 * smaller ones, for the line.
 */
export function stonesOf(o) {
  const out = [], n = Math.round((o.b - o.a) * (1.5 + o.h * 2));
  for (let j = 0; j < n; j++) {
    const r = (k) => hash2(j, o.seed, 700 + k), s = o.a + 0.8 + (o.b - o.a - 1.6) * r(1), u = (r(2) * 2 - 1) * (o.w + 0.6);
    const easy = u * o.line > 0.1 && Math.abs(u) < 2.2 ? 0.5 : 1, top = o.h * (0.45 + 0.75 * r(3)) * easy;
    out.push({ s, u, size: 0.16 + top * (0.95 + 0.6 * r(4)), top, yaw: r(5) * 6.283, shade: r(6) });
  }
  // (and beside it, off the wheels' way, blocks as big again and more, half sunk)
  for (let j = 0; j < (o.b - o.a) * 0.45; j++) {
    const r = (k) => hash2(j, o.seed, 720 + k), top = o.h * (0.9 + 1.7 * r(3) * r(4));
    out.push({ s: o.a + (o.b - o.a) * r(1), u: (r(2) < 0.5 ? -1 : 1) * (o.w + 1 + top * 1.2 + 2.6 * r(6)), size: 0.2 + top * (1 + 0.5 * r(4)), top, yaw: r(5) * 6.283, shade: r(6) });
  }
  return out;
}
