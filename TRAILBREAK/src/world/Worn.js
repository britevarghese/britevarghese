// Worn tracks: what years of trucks have done to a map's tracks (its trails; map.wornTracks). Two ruts worn into the
// bed where the wheels run, a little over a metre and a half apart and wandering from side to side down the track,
// deep in earth, shallow on gravel and hardly there on rock; the hump between them
// left standing, the grass growing on it (render/Terrain.js, render/Grass.js); the spoil a little proud of the ground
// beside them; and potholes across the track here and there. Worn as a stock truck can still drive: the ruts 5 to 15
// cm deep on earth, shallower in the mud (where trucks press their own deeper as they pass: world/Deform.js), so its
// axles clear the hump between them, and wandering only a little off the track's middle, so a truck keeping to it
// rides in them rather than with a wheel on the hump. Too fine for the ground's grid (a rut is 60 cm across):
// reckoned at each point from the track's line, for the physics (world/World.js terrain) and the renderer alike.
//
// Near a map's edge (where its track runs on into the next map's) the ruts run straight down the middle at an even
// depth and there are no potholes, so the two maps' ruts meet.
//
// A rough track (its trail's `rough`, 0 to 1: an old logging trail left to rot) is worn far past that, as a truck has
// to crawl: on firm ground its ruts 13 to 29 cm deep (some deeper than a stock truck's diffs clear; in mud a truck's
// own sinking makes them), holes one after another down it, on alternate sides so the truck rocks from one corner to
// the other with a wheel in the air (an axle twister), now and then a hole right across, and on its firm ground roots
// across it that a truck at speed hammers over.
//
// And a graded trail's obstacles (its `hard`, world/Obstacles.js: ledges, axle twisters, washouts, mud holes, logs),
// planned as the map is made and kept with its data (setObstacles), are part of its shape: `lift`, how far they raise
// the ground.
import { spline } from './WorldGen.js';
import { vnoise, hash2 } from './Noise.js';
import { tn } from './Bedrock.js';
import { REACH_OUT, liftOf, obstacleAt } from './Obstacles.js';

const STEP = 2;                 // m between the points of a track's line
const CELL = 16;                // m: the buckets of segments
export const GAUGE = 0.8;       // m from the middle of the wheel line to each rut's middle
export const RUT = 0.3;         // m: half a rut's width
export const VERGE_OUT = 2.55;  // m off it that the verge's grass reaches, about (render/Terrain.js, render/Grass.js)
const REACH = 3.4;              // m off the line that anything reaches (the wander, the ruts and their spoil, potholes)
const EDGE = 40;                // m in from a map's edge the ruts come round to straight and even
const BIN = 28;                 // m of track to a pothole (at most)
const OUT = 2.6;                // m off the line past which nothing is worn (the wander, a rut's spoil, a pothole's side)
// a rough track: a hole every so many metres (at most), and a root across it; how deep the ruts are worn
const BIN_ROUGH = 6.5, ROOT_BIN = 5;
const HOLE_RIM = 0.1;           // m below a rough track's hole's rim the rain stands in it
const RAIN_FILL = 0.65;         // how far up its ruts the rain fills a worn track (a share of their depth), at most
// how deep each ground wears (a track's ruts as deep as it is soft): none on tarmac or ice
const WEAR = [1, 1, 0.45, 0.15, 0.8, 0.6, 0.7, 0, 0.3, 0, 0.6];
// washboard: the ripples traffic beats across a dry track's earth, gravel and sand, crest to crest RIPPLE m (field
// observations put it at 0.5 to 1 m), RIPPLE_H m high either side of the ground where they are worst (a surveyed
// unpaved road's averaged 21 mm from crest to trough); by ground, how much of it there is: none on grass, whose roots
// hold it, nor in mud, nor on rock and tarmac
export const RIPPLE = 0.72, RIPPLE_H = 0.011;
const RIPPLE_ON = [0, 1, 1, 0, 0, 0.7, 0, 0, 0, 0, 0];

// how firm each ground is, for the shape of a rut in it: earth, turf and gravel hold a rut's steep sides; mud, sand,
// snow and a river's bed run down into it
const FIRM = [1, 1, 1, 1, 0, 0, 0, 1, 0, 1, 1];

// one rut, r off its middle: its floor, and the spoil pushed out of it a little proud of the ground either side; in
// firm ground (firm 1) or in loose (0)
function rut(r, depth, firm) {
  r = Math.abs(r);
  // (firm: its floor flat, as wide as the tread that wore it, its sides steep; a round one, and a tyre stood on its two
  // edges. Loose: rounded, as it lies; steep sides in sand would steer a tyre and stop it)
  if (r < RUT) { const x2 = (r / RUT) ** 2, a = 1 - x2 * x2, b = 1 - x2; return depth * (firm * a * a + (1 - firm) * b * b); }
  return r < RUT + 0.4 ? -depth * 0.18 * Math.sin((r - RUT) / 0.4 * Math.PI) : 0;
}
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export class WornTracks {
  /** map: the map's definition (its trails, in its own frame); half: its half-size. */
  constructor(map, half) {
    this.half = half;
    const xs = [], zs = [], ss = [], ts = [], lines = [];
    for (const tr of map.trails) {
      if (tr.kind !== 'trail' || tr.bridge) continue;
      const pts = spline(tr.points, STEP), t = lines.length, seed = 7919 * (t + 1);
      // (a track's end that is at the map's edge runs on into the next map: its ruts don't fade out there, but run
      // straight on over the edge, as its bed does, to meet the next map's)
      const atEdge = (q) => Math.max(Math.abs(q[0]), Math.abs(q[1])) > half - 12;
      const open0 = atEdge(pts[0]), open1 = atEdge(pts[pts.length - 1]);
      const on = (a, b) => { const l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; return [1, 2, 3, 4, 5, 6, 7, 8].map((k) => [a[0] + (a[0] - b[0]) / l * STEP * k, a[1] + (a[1] - b[1]) / l * STEP * k]); };
      if (open0) pts.unshift(...on(pts[0], pts[1]).reverse());
      if (open1) pts.push(...on(pts[pts.length - 1], pts[pts.length - 2]));
      const start = xs.length;
      let s = 0;
      for (let p = 0; p < pts.length; p++) {
        if (p) s += Math.hypot(pts[p][0] - pts[p - 1][0], pts[p][1] - pts[p - 1][1]);
        xs.push(pts[p][0]); zs.push(pts[p][1]); ss.push(s); ts.push(t);
      }
      lines.push({ start, end: xs.length - 1, len: s, seed, open0, open1, rough: tr.rough || 0, name: tr.name, hard: tr.hard || 0, width: tr.width, reach: tr.hard > 1 ? REACH_OUT : REACH, obs: null });
    }
    this.x = Float64Array.from(xs); this.z = Float64Array.from(zs); this.s = Float64Array.from(ss); this.t = Int32Array.from(ts);
    this.lines = lines;
    // segments (by their first point) in buckets, each in every bucket within REACH of it: the buckets' lists one
    // after another in `items`, bucket b's from first[b] to first[b + 1]
    const n = this.n = Math.ceil((2 * half + 2 * CELL) / CELL), o = this.o = -half - CELL;
    const count = new Int32Array(n * n + 1);
    const each = (fn) => {
      for (const L of lines) {
        for (let p = L.start; p < L.end; p++) {
          const x0 = Math.min(this.x[p], this.x[p + 1]) - L.reach, x1 = Math.max(this.x[p], this.x[p + 1]) + L.reach;
          const z0 = Math.min(this.z[p], this.z[p + 1]) - L.reach, z1 = Math.max(this.z[p], this.z[p + 1]) + L.reach;
          for (let k = Math.max(0, Math.floor((z0 - o) / CELL)); k <= Math.min(n - 1, Math.floor((z1 - o) / CELL)); k++) {
            for (let i = Math.max(0, Math.floor((x0 - o) / CELL)); i <= Math.min(n - 1, Math.floor((x1 - o) / CELL)); i++) fn(k * n + i, p);
          }
        }
      }
    };
    each((b) => { count[b + 1]++; });
    for (let b = 0; b < n * n; b++) count[b + 1] += count[b];
    this.first = count;
    this.items = new Int32Array(count[n * n]);
    const fill = count.slice(0, n * n);
    each((b, p) => { this.items[fill[b]++] = p; });
    this.hit = { u: 0, s: 0, t: -1, d: 0, ax: 0, az: 0 };
    this.look = { u: 0, s: 0, depth: 0, W: 0, pot: 0, t: -1 };
    this.pots = new Float64Array(15);
    this.roots = new Float64Array(12);
  }

  /** Is anything worn within r of the square [x0, x0 + size] x [z0, z0 + size]? */
  near(x0, z0, size, r = 0) {
    const { n, o, first } = this;
    for (let k = Math.max(0, Math.floor((z0 - r - o) / CELL)); k <= Math.min(n - 1, Math.floor((z0 + size + r - o) / CELL)); k++) {
      for (let i = Math.max(0, Math.floor((x0 - r - o) / CELL)); i <= Math.min(n - 1, Math.floor((x0 + size + r - o) / CELL)); i++) if (first[k * n + i + 1] > first[k * n + i]) return true;
    }
    return false;
  }

  /**
   * The nearest track's line to (x, z), within its reach (REACH; a graded trail's further, for its obstacles): into this.hit { u (m to the left of it, signed), s (m along it),
   * t (which track), d (|u|), ax, az (the way across it, to the left) }; null if none.
   */
  nearest(x, z) {
    const { n, o } = this, i = Math.floor((x - o) / CELL), k = Math.floor((z - o) / CELL);
    if (i < 0 || k < 0 || i >= n || k >= n) return null;
    const b = k * n + i, j0 = this.first[b], j1 = this.first[b + 1];
    if (j0 === j1) return null;
    const X = this.x, Z = this.z, items = this.items;
    let best = REACH_OUT * REACH_OUT, bp = -1, bt = 0;
    for (let j = j0; j < j1; j++) {
      const p = items[j], dx = X[p + 1] - X[p], dz = Z[p + 1] - Z[p], ex = x - X[p], ez = z - Z[p];
      let t = (ex * dx + ez * dz) / (dx * dx + dz * dz || 1);
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = ex - dx * t, qz = ez - dz * t, d2 = qx * qx + qz * qz;
      if (d2 < best) { const r = this.lines[this.t[p]].reach; if (d2 < r * r) { best = d2; bp = p; bt = t; } }
    }
    if (bp < 0) return null;
    const dx = X[bp + 1] - X[bp], dz = Z[bp + 1] - Z[bp], l = Math.sqrt(dx * dx + dz * dz) || 1, h = this.hit;
    // (the way across, to the left of the way along)
    h.ax = -dz / l; h.az = dx / l;
    h.u = (x - X[bp]) * h.ax + (z - Z[bp]) * h.az;
    h.s = this.s[bp] + bt * (this.s[bp + 1] - this.s[bp]);
    h.t = this.t[bp]; h.d = Math.sqrt(best);
    return h;
  }

  /** The obstacles planned for the tracks (world/Obstacles.js plan): { track's name: [obstacles, in order along it] }. */
  setObstacles(by) {
    for (const L of this.lines) L.obs = by?.[L.name]?.length ? by[L.name] : null;
    this.obstacles = this.lines.some((L) => L.obs);
    return this;
  }

  /** How far (m, up) the obstacles of track hit h (this.hit) raise the ground there (its logs are not ground: world/World.js layLogs). */
  lift(h, x, z) {
    const L = this.lines[h.t];
    if (!L.obs) return 0;
    const o = obstacleAt(L.obs, h.s);
    return o && o.k !== 'log' && o.k !== 'corduroy' ? liftOf(o, h.s, h.u - WornTracks.wander(L, h.s) * this.free(x, z)) : 0;
  }

  /** Is track hit h (this.hit) in a mud hole? */
  holeAt(h) { const L = this.lines[h.t]; return !!L.obs && obstacleAt(L.obs, h.s)?.k === 'hole'; }

  /** How freely the ruts wander and vary at (x, z): 0 at the map's edge, 1 from EDGE m in. */
  free(x, z) { return sstep(0, EDGE, this.half - Math.max(Math.abs(x), Math.abs(z))); }

  /**
   * The wear at (x, z) of track hit h (this.hit): into this.look { u (m off the wheel line's middle), s, depth (the
   * ruts' depth there, m, scaled by the ground: wear), W (m off the wheel line that the bare earth reaches), pot (the
   * potholes' depth at the point) }.
   */
  shape(h, x, z, wear) {
    const L = this.lines[h.t], s = h.s, f = this.free(x, z), q = this.look;
    // the wheel line wanders from side to side, over tens of metres; the ruts' depth and the bare earth's width vary
    const wander = WornTracks.wander(L, s) * f;
    const vary = vnoise(s / 17, 0.5, L.seed + 2);
    // (the ends of a track: fading in over 10 m, unless it runs on into the next map)
    const end = (L.open0 ? 1 : sstep(0, 10, s)) * (L.open1 ? 1 : sstep(0, 10, L.len - s));
    q.u = h.u - wander; q.s = s; q.t = h.t; q.end = end * f;
    // (a rough track's ruts the deeper on firm ground, 13 to 29 cm; in mud a truck's own sinking makes them)
    q.depth = (0.1 * (1 - f) + f * (0.05 + 0.1 * vary + L.rough * (0.08 + 0.06 * vary) * sstep(0.82, 0.95, wear))) * wear * end;
    // (none where logs are laid side by side: the ruts were filled to bed them)
    if (L.obs) {
      const o = obstacleAt(L.obs, s);
      if (o?.k === 'corduroy') q.depth *= 1 - sstep(o.a, o.a + 0.5, s) * (1 - sstep(o.b - 0.7, o.b, s));
    }
    q.W = GAUGE + RUT + 0.35 + f * (vnoise(s / 6, 0.5, L.seed + 3) - 0.3) * 0.7;
    q.pot = f > 0 ? this.potDepth(this.potsAt(L, s), s, q.u, wear * f) : 0;
    // (and its roots, raised, where there is no hole)
    if (L.rough && f > 0 && q.pot <= 0) q.pot = -this.rootHeight(this.rootsAt(L, s), s, q.u, wear * f * end);
    return q;
  }

  /**
   * The potholes within `reach` of s along track L (up to one a stretch, across the track or one side of it): into
   * this.pots, five numbers each (its middle off the wheel line, its half width, its depth, where it is along the track
   * and its half length); returns how many numbers.
   */
  potsAt(L, s, reach = 0) {
    const P = this.pots, rough = L.rough > 0, bin = rough ? BIN_ROUGH : BIN, b0 = Math.floor(s / bin);
    let n = 0;
    for (let b = b0 - 1; b <= b0 + 1; b++) {
      if (rough) {
        // (a rough track's: most stretches a hole, in one rut and then the other, 18 to 40 cm deep; one in five right
        // across the track, a little shallower)
        if (hash2(b, L.seed, 41) > 0.15 + 0.7 * L.rough) continue;
        const across = hash2(b, L.seed, 42) < 0.2, c = (b + 0.3 + 0.4 * hash2(b, L.seed, 43)) * bin, len = 0.9 + 0.7 * hash2(b, L.seed, 44);
        if (Math.abs(s - c) > len + reach) continue;
        P[n++] = across ? 0 : (b & 1 ? 1 : -1) * (GAUGE + 0.1 * (hash2(b, L.seed, 45) - 0.5)); P[n++] = across ? 1.6 : 0.55 + 0.2 * hash2(b, L.seed, 46);
        P[n++] = (across ? 0.14 : 0.18) + 0.22 * L.rough * hash2(b, L.seed, 47); P[n++] = c; P[n++] = len;
        continue;
      }
      if (hash2(b, L.seed, 31) > 0.55) continue;
      const c = (b + 0.2 + 0.6 * hash2(b, L.seed, 32)) * BIN, len = 1.1 + 1.1 * hash2(b, L.seed, 33);
      if (Math.abs(s - c) > len + reach) continue;
      P[n++] = (hash2(b, L.seed, 34) - 0.5) * 1.4; P[n++] = 0.7 + 0.6 * hash2(b, L.seed, 35);
      P[n++] = 0.05 + 0.08 * hash2(b, L.seed, 36); P[n++] = c; P[n++] = len;
    }
    return n;
  }

  /**
   * A rough track's roots within `reach` of s along track L (up to one a stretch, across the track at a slant): into
   * this.roots, four numbers each (where it crosses the wheel line's middle, along; its slant, m along a m across; its
   * height; its half thickness); returns how many numbers.
   */
  rootsAt(L, s, reach = 0) {
    const P = this.roots, b0 = Math.floor(s / ROOT_BIN);
    let n = 0;
    for (let b = b0 - 1; b <= b0 + 1; b++) {
      if (hash2(b, L.seed, 51) > 0.6 * L.rough) continue;
      const c = (b + 0.5 * hash2(b, L.seed, 52) + 0.25) * ROOT_BIN, slant = (hash2(b, L.seed, 53) - 0.5) * 1.2;
      if (Math.abs(s - c) > Math.abs(slant) * OUT + 0.3 + reach) continue;
      P[n++] = c; P[n++] = slant; P[n++] = 0.07 + 0.08 * hash2(b, L.seed, 54); P[n++] = 0.16 + 0.06 * hash2(b, L.seed, 55);
    }
    return n;
  }

  /**
   * Those roots' height (the first n numbers of this.roots) at s along, u off the wheel line, in ground that wears
   * `wear`: only on firm ground (earth and turf: in mud they are buried, on rock there are none); rounded, a little
   * under the track's edges.
   */
  rootHeight(n, s, u, wear) {
    const firm = sstep(0.82, 0.95, wear);
    if (n === 0 || firm <= 0) return 0;
    const P = this.roots;
    let top = 0;
    for (let i = 0; i < n; i += 4) {
      const d = Math.abs(s - P[i] - u * P[i + 1]);
      if (d > P[i + 3]) continue;
      const k = Math.cos(d / P[i + 3] * Math.PI / 2);
      top = Math.max(top, P[i + 2] * k * k * (1 - sstep(1.3, 2.2, Math.abs(u))));
    }
    return top * firm;
  }

  /** Those potholes' depth (the first n numbers of this.pots) at s along, u off the wheel line, in ground that wears `wear`. */
  potDepth(n, s, u, wear) {
    const P = this.pots;
    let pot = 0;
    for (let i = 0; i < n; i += 5) {
      const along = Math.abs(s - P[i + 3]), across = Math.abs(u - P[i]);
      if (along > P[i + 4] || across > P[i + 1]) continue;
      const ca = Math.cos(along / P[i + 4] * Math.PI / 2), cc = Math.cos(across / P[i + 1] * Math.PI / 2);
      pot = Math.max(pot, P[i + 2] * ca * ca * cc * cc * wear);
    }
    return pot;
  }

  /** How far (m, to the left) the wheel line of track L has wandered off its line at s along it. */
  static wander(L, s) { return (vnoise(s / 31, 0.5, L.seed) * 2 - 1) * 0.18 + (vnoise(s / 9, 0.5, L.seed + 1) * 2 - 1) * 0.03; }

  /**
   * Where track L runs at s along it: into out { x, z (its line there), dx, dz (the way along) }; null past its ends.
   */
  pointAt(L, s, out) {
    if (s < 0 || s > L.len) return null;
    let a = L.start, b = L.end;
    while (b - a > 1) { const m = (a + b) >> 1; if (this.s[m] <= s) a = m; else b = m; }
    const ds = this.s[b] - this.s[a] || 1, t = (s - this.s[a]) / ds, dx = this.x[b] - this.x[a], dz = this.z[b] - this.z[a], l = Math.hypot(dx, dz) || 1;
    out.x = this.x[a] + dx * t; out.z = this.z[a] + dz * t; out.dx = dx / l; out.dz = dz / l;
    return out;
  }

  /** The ruts' and their spoil's depth (m, > 0 down) at u off the wheel line, for ruts `depth` deep in ground as firm as `firm` (1 firm, 0 loose). */
  static profile(u, depth, firm = 1) { return rut(u + GAUGE, depth, firm) + rut(u - GAUGE, depth, firm); }

  /** How firm the ground is at (x, z) under a rut there (firmAt: World.js sets it, by its cells; firm if nothing does). */
  firm(x, z) { return this.firmAt ? this.firmAt(x, z) : 1; }

  /**
   * The wear's depth (as depth gives it) added into out[0 .. 2n] at the 2n + 1 points step apart along (ax, az)
   * through (x, z), -n to n: a tyre's breadth and a little more, all off the same stretch of the nearest track (its
   * line, wander and depth found once, at (x, z); each point's own ground's wear).
   */
  across(x, z, ax, az, n, step, out, wearAt) {
    const h = this.nearest(x, z);
    if (!h || h.d > OUT + n * step) return out;
    // (each point's way off the track's line, and along it)
    const du = (ax * h.ax + az * h.az) * step, ds = (ax * h.az - az * h.ax) * step;
    const L = this.lines[h.t], q = this.shape(h, x, z, 1), f = this.free(x, z), np = f > 0 ? this.potsAt(L, q.s, Math.abs(ds) * n) : 0;
    const nr = f > 0 && L.rough ? this.rootsAt(L, q.s, Math.abs(ds) * n) : 0;
    for (let k = -n; k <= n; k++) {
      const u = h.u + k * du;
      if (Math.abs(u) > OUT) continue;
      const wear = wearAt(x + ax * k * step, z + az * k * step);
      if (wear <= 0) continue;
      const uw = q.u + k * du, pot = np ? this.potDepth(np, q.s + k * ds, uw, wear * f) : 0;
      out[k + n] += WornTracks.profile(uw, q.depth * wear, this.firm(x + ax * k * step, z + az * k * step)) + (pot > 0 ? pot : nr ? -this.rootHeight(nr, q.s + k * ds, uw, wear * f) : 0);
    }
    return out;
  }

  /**
   * The wear's depth at (x, z) (m, > 0 down): of the nearest track, its ground's wear blended across the cells (wearAt);
   * less what its obstacles raise it (lift); and its washboard (ripple), where the ground takes it as much as rippleAt
   * says (not on a rough track: nothing drives it fast enough to beat it into ripples).
   */
  depth(x, z, wearAt, rippleAt = null) {
    const h = this.nearest(x, z);
    if (!h) return 0;
    const up = this.obstacles ? this.lift(h, x, z) : 0;
    if (h.d > OUT) return -up;
    const wear = wearAt(x, z);
    if (wear <= 0) return -up;
    const q = this.shape(h, x, z, wear);
    const d = WornTracks.profile(q.u, q.depth, Math.abs(Math.abs(q.u) - GAUGE) < RUT ? this.firm(x, z) : 1) + q.pot - up;
    if (!rippleAt || this.lines[h.t].rough) return d;
    const r = rippleAt(x, z);
    return r > 0 ? d + r * q.end * WornTracks.ripple(q.s, q.u, q.W) : d;
  }

  /**
   * The washboard's depth at s along a track, u off its wheel line's middle (W: how far off its bare earth reaches): in
   * patches along about half its length, tens of metres long, across the whole of its earth (render/Terrain.js draws
   * the same from the same noise, tn).
   */
  static ripple(s, u, W) {
    const patch = sstep(0.42, 0.62, tn(s * 0.045, 11.3)) * (0.8 + 0.4 * (tn(s * 0.09, 4.7) - 0.5));
    if (patch <= 0) return 0;
    return RIPPLE_H * patch * (1 - sstep(W - 0.3, W + 0.15, Math.abs(u))) * Math.sin(2 * Math.PI * s / RIPPLE);
  }

  /**
   * The rain standing in a rough track's hole at (x, z) (m deep, 0 where there is none): dug down through the turf
   * into the clay under it, most of its holes hold it to HOLE_RIM below their rim; the odd one is drained (holds).
   */
  holeWater(x, z, wearAt) {
    const h = this.nearest(x, z);
    if (!h) return 0;
    // (a mud hole's: full to HOLE_RIM below its rim, always)
    const L = this.lines[h.t], o = L.obs && obstacleAt(L.obs, h.s);
    if (o?.k === 'hole') return Math.max(0, -this.lift(h, x, z) - HOLE_RIM);
    if (h.d > OUT || !L.rough) return 0;
    const wear = wearAt(x, z);
    if (wear <= 0) return 0;
    const pot = this.shape(h, x, z, wear).pot;
    return pot > HOLE_RIM ? (pot - HOLE_RIM) * WornTracks.holds(x, z) : 0;
  }

  /**
   * The rain standing in a worn track's ruts at (x, z) (m deep, 0 where there is none), as render/Terrain.js draws it:
   * along about half their length, in puddles 3 to 13 m long (the shader's noise, tn), filled up from the rut's
   * floor to as much as RAIN_FILL of its depth as the rain has filled them (pond, 0 to 1); deeper over a pothole in
   * the rut. On any ground: the caller keeps it to bare earth and mud.
   */
  rainWater(x, z, wearAt, pond) {
    const h = this.nearest(x, z);
    if (!h || h.d > OUT) return 0;
    const wear = wearAt(x, z);
    if (wear <= 0) return 0;
    const q = this.shape(h, x, z, wear);
    if (q.depth < 0.02 || Math.abs(Math.abs(q.u) - GAUGE) >= RUT) return 0;
    const fill = pond * sstep(0.48, 0.6, tn(q.s * 0.32, 7.1 + Math.sign(q.u) * 5));
    if (fill <= 0) return 0;
    return WornTracks.profile(q.u, q.depth, this.firm(x, z)) + Math.max(0, q.pot) - q.depth * (1 - RAIN_FILL * fill);
  }

  /** How full the rain keeps a rough track's holes about (x, z): 1 full (most of them) to 0 drained. */
  static holds(x, z) { return 1 - sstep(0.7, 0.8, vnoise(x / 5, z / 5, 915)); }
}

/** A ground's wear (how deep a track's ruts are worn in it, relative): by surface id. */
export const wearOf = (s) => WEAR[s] ?? 1;
/** How firm a ground is under a rut (1: it holds the rut's sides; 0: they run in): by surface id. */
export const firmOf = (s) => FIRM[s] ?? 1;
/** How much washboard a ground takes (0 to 1): by surface id. */
export const rippleOf = (s) => RIPPLE_ON[s] ?? 0;
