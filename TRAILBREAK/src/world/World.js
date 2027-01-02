// A map's world at run time: the ground the physics drives on (heights with ruts and boulders, surfaces, water,
// trees and walls to hit) and the data the renderer draws.
//
// Ground interface used by physics/Vehicle.js:
//   height(x, z)                 ground height: terrain (with a worn track's ruts) - ruts pressed since, or the top of a
//                                boulder
//   surfaceAt(x, z)              surface record (physics/Surfaces.js)
//   water(x, z)                  water surface height there, or -Infinity
//   flow(x, z, out)              the river's current there, into out.x, out.z (m/s); returns its speed (0 in still
//                                water and on dry ground)
//   setWet(wet, pond)            how wet the ground is (0 dry to 1): its grounds' grip and give (physics/Surfaces.js
//                                wetSurfaces); and how full the rain has filled its tracks' ruts (pond, 0 to 1)
//   holeWater(x, z)              the surface of the rain standing in a rough track's hole there, or -Infinity
//   rainWater(x, z)              the surface of the rain standing in a worn track's ruts there, or -Infinity
// (and for the renderer, waterSurface(x, z): the water's surface as it is drawn)
//   deform(x, z, fx, fz, hw, hl, press, dig)   press soft ground under a tyre (and dig where it spins, firm ground's
//                                loose layer too), returns the rut depth
//   rutsAcross(x, z, ax, az, n, step, out)   how deep the ruts are (pressed, and a worn track's) at 2n + 1 points
//   treesNear(x, z, r, out)      trunks, wall posts and roadside posts { x, y, z, r, cap, top, u, i, tree } near (x, z)
//   strike(i, moment, vx, vz)    a truck bends obstacle i that hard (N m): breaks it if it gives way (true)
// (a custom layout's props, from the map builder, are part of the ground: setProps; game/Props.js)
//
// What breaks (world/Breakables.js): the trees slender enough, the young trees and the roadside things, each a unit
// (a tree, or a whole fence panel, sign or barrel) by key ('t' + tree, 'o' + roadside thing). Breaks queue in
// `breaks` for the game to draw, sound and share with the room ({ key, x, y, z, dx, dz, v, local, quiet }).

import { decksOf, deckTop } from './Decks.js';
import { layHighway, indexed, viaductTop, postsOf, Walls } from './Highway.js';
import { Haulers } from './Haulers.js';
import { lavaField } from './Lava.js';
import { SURFACES, SURFACE, WET_MUD, WET_SURFACES, RIVER_ROCK, LOG_WOOD, LOG_WET, wetSurfaces } from '../physics/Surfaces.js';
import { DeformGrid, DEFORM_CELL } from './Deform.js';
import { MudSkin, SKIN_CELL } from './MudSkin.js';
import { WornTracks, wearOf, rippleOf, firmOf } from './Worn.js';
import { LOG_HALF, LOG_GAP, logR } from './Obstacles.js';
import { rockLift } from './Bedrock.js';
import { hash2 } from './Noise.js';
import { NO_WATER } from './WorldGen.js';
import { MAP_HALF, mapById } from './maps/index.js';
import { rockTop, shapeOf } from './RockShapes.js';
import { PROP_TYPES, propTop, paintAt, reach, settle } from '../game/Props.js';
import { boardsTop } from '../game/Boards.js';
import { growYoung, placeRoadside, placedObstacles, trunkCap, WINCH_CAP } from './Breakables.js';

// a track through deep snow or sand: packed this far from the middle of it, as deep as beside it from there (m); and round a
// camp, from its middle and from where its trucks stand
const TROD = [2.4, 5], YARD = [36, 56];
const OB_CELL = 16;          // obstacle (tree, post) grid cell (m)
const BO_CELL = 8;           // boulder grid cell (m)
const LOG_CELL = 4;          // log grid cell (m)
// where a log across a trail rests on the ground (m off the wheel line), and how much each place counts (layLogs)
const LOG_BED = [[-2.3, 1], [-0.8, 4], [0, 1], [0.8, 4], [2.3, 1]];
// (the water's edge: offsets to look for its level from a point on dry ground, as render/Terrain.js draws it wet)
const SHORE = [2.5, 0, -2.5, 0, 0, 2.5, 0, -2.5, 5, 0, -5, 0, 0, 5, 0, -5];

/**
 * How fast a river runs (m/s) where it is this deep (m) and its surface falls this steeply (m per m): Manning's equation,
 * v = R^(2/3) S^(1/2) / n, with the roughness of a steep stony stream as Jarrett measured it on high-gradient streams
 * (1984; as the US Army Corps of Engineers' HEC-RAS manual gives it, n = 0.39 S^0.38 R^-0.16, R in feet): the steeper
 * and shallower, the rougher (boulders and steps in the flow), so the water hardly runs faster down a steeper bed. R,
 * the hydraulic radius, is the depth there (a channel far wider than it is deep); S held to the 0.2 to 4% it was
 * measured on (a steeper reach is steps and pools, no faster). So a knee-deep ford runs at about 1 m/s, a ford a metre
 * deep at 2, a river's 2 m deep channel at 3: never more than white water's 3.5.
 */
export function currentSpeed(depth, slope) {
  if (!(depth > 0) || !(slope > 1e-4)) return 0;
  const S = Math.min(0.04, Math.max(0.002, slope));
  return Math.min(3.5, Math.pow(depth, 2 / 3 + 0.16) * Math.pow(S, 0.5 - 0.38) / (0.39 * Math.pow(3.281, -0.16)));
}

/** How much softer than its kind the mud in a graded trail's mud hole is; the squares deep mud is found by (m). */
const HOLE_SOFT = 1.7, TRACK_SOFT = 1.45, SOFT_CELL = 64;

// how much of what a tyre presses out of each ground piles up beside its rut, and in how rough lumps (world/MudSkin.js heap; the rest is packed down under it)
const PILES = { [SURFACE.MUD]: [0.62, 1], [SURFACE.SAND]: [0.5, 0.1], [SURFACE.SNOW]: [0.42, 0.7], [SURFACE.RIVERBED]: [0.4, 0.6] }, PILE = [0.3, 0.8];

export class World {
  /**
   * slowly: only begun, for a map joining a world that is being driven: what is left is done a piece at a time by whoever asked for it
   * (`building`, World.make). All at once it held a frame up for a tenth of a second and more.
   */
  constructor(data, slowly = false) {
    const steps = this.setUp(data);
    if (slowly) this.building = steps; else while (!steps.next().done);
  }

  /** A world made a few ms at a time, turn() awaited between. */
  static async make(data, turn, slice = 4) {
    const w = new World(data, true);
    for (let t0 = performance.now(); !w.building.next().done;) if (performance.now() - t0 > slice) { await turn(); t0 = performance.now(); }
    w.building = null;
    return w;
  }

  * setUp(data) {
    this.data = data;
    this.map = data.map || mapById();
    this.farHeight = data.farHeight;
    this.N = data.N; this.origin = data.origin;
    // the map's half-size and its fine grid's cell (m): a 2 km map's 1 m, a big map's bigger
    this.half = data.half ?? MAP_HALF; this.res = data.res ?? 1;
    this.H = data.heights; this.S = data.surface;
    this.W = data.water; this.WN = data.waterN; this.WR = data.waterRes;
    this.deformGrid = new DeformGrid(); this.skin = new MudSkin();
    this.lava = lavaField(this.map.lava);
    yield;
    // (a map on tidal water: every point of its grid at mean level, 0, stands `tide` m higher or lower as it comes and goes)
    this.tidal = !!this.map.tide; this.tide = 0;
    // (a dry river, map.spate: { drop, still(x, z) }: its water stands `low` m under where a flood brings it, setFlood; not the still pools')
    if (this.map.spate) { const Q = this.dry = new Uint8Array(this.W.length), still = this.map.spate.still || (() => false); for (let i = 0; i < Q.length; i++) if (this.W[i] !== NO_WATER && !still(this.origin + (i % this.WN) * this.WR, this.origin + Math.floor(i / this.WN) * this.WR)) Q[i] = 1; } this.low = this.map.spate?.drop || 0;
    // (a map whose tracks are worn: their ruts, hump and potholes, finer than the grid; world/Worn.js)
    this.worn = this.map.wornTracks ? new WornTracks(this.map, this.half).setObstacles(data.obstacles) : null;
    yield;
    this.rough = !!this.worn?.lines.some((l) => l.rough || l.obs?.some((o) => o.k === 'hole'));
    // (its deep mud, deepAt: [x, z, r, how many times softer than mud, how much of r is as soft as its heart])
    this.deepBogs = data.deepBogs?.length ? data.deepBogs : null;
    yield;
    this.softSpots(data);
    yield;
    // (the recovery boards a truck has laid on it, game/Boards.js: firm, gripping ground over the mud, setBoards)
    this.boards = [];
    // (the grounds as they are now: dry, or wet with the rain, setWet; and the rain standing in the ruts)
    this.wet = 0; this.pond = 0; this.surfaces = this.own(SURFACES);
    this.wearAt = (x, z) => this.wear(x, z);
    if (this.worn) this.worn.firmAt = (x, z) => this.wear(x, z, firmOf);
    // (and how much washboard its ground takes, world/Worn.js ripple)
    this.rippleAt = (x, z) => this.wear(x, z, rippleOf);
    // (a map whose bare rock stands in relief: its beds' ledges and its joints' blocks, finer than the grid, as strong
    // as its beds are, world/Bedrock.js)
    this.rockRelief = this.map.rockRelief ? Math.min(1, this.map.rockBeds ?? 1) : 0;
    this.props = []; this.paints = []; this.propCells = new Map();
    // the young trees (joining the map's own) and the roadside things, once the ground is there to stand them on (an
    // open world's map has them already, placed off the main thread: world/worldWorker.js)
    yield;
    growYoung(data, this);
    yield;
    this.roadside = data.roadside ?? placeRoadside(data, this);
    this.trees = data.trees;
    this.boulders = data.boulders;
    this.beacons = data.beacons;
    this.landmarks = data.landmarks;
    yield;
    { const D = decksOf(data.landmarks, (x, z) => this.terrainBase(x, z)); this.decks = D.length ? D : null; }
    // (a highway map's barriers, bridges, tunnels, lamps and signs: made with the map off the main thread, world/worldWorker.js)
    if (this.map.highway) {
      yield;
      const G = this.highway = data.highway ?? layHighway(this.map, data.trails, (x, z) => this.terrainBase(x, z));
      for (const V of G.viaducts) if (!V.at) indexed(V);
      if (G.viaducts.length) this.viaducts = G.viaducts;
      this.walls = new Walls(G.walls);
    }
    this.lake = data.lake;
    this.trails = data.trails;

    // obstacles: trees, wall posts, then the roadside things' posts, bucketed by cell (counting sort into flat arrays);
    // each with what it takes to break (N m at its foot; Infinity: nothing does), how tall it stands, and the unit it
    // breaks with (-1: a wall's)
    yield;
    const T = data.trees, P = this.highway ? [...data.posts, ...postsOf(this.highway)] : data.posts, road = [];
    for (const it of this.roadside) { road.push(placedObstacles(it, (x, z) => this.terrain(x, z))); if (road.length % 24 === 0) yield; }
    const n = T.count + P.length + road.reduce((a, l) => a + l.length, 0);
    this.ob = { x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), r: new Float32Array(n), cap: new Float32Array(n), top: new Float32Array(n), unit: new Int32Array(n) };
    const ob = this.ob;
    for (let i = 0; i < T.count; i++) { ob.x[i] = T.x[i]; ob.y[i] = T.y[i]; ob.z[i] = T.z[i]; ob.r[i] = T.r[i]; ob.cap[i] = trunkCap(this.map, T.type[i], T.r[i]); ob.top[i] = T.h[i]; ob.unit[i] = i; }
    yield;
    P.forEach((p, k) => { const i = T.count + k; ob.x[i] = p.x; ob.y[i] = p.y; ob.z[i] = p.z; ob.r[i] = p.r; ob.cap[i] = Infinity; ob.top[i] = 6; ob.unit[i] = -1; });
    let i = T.count + P.length;
    road.forEach((list, j) => { for (const o of list) { ob.x[i] = o.x; ob.y[i] = o.y; ob.z[i] = o.z; ob.r[i] = o.r; ob.cap[i] = o.cap; ob.top[i] = o.top; ob.unit[i] = T.count + j; i++; } });
    this.broken = new Uint8Array(T.count + this.roadside.length);
    this.breaks = [];
    yield;
    const HALF = this.half;
    this.obN = Math.ceil(HALF * 2 / OB_CELL);
    const cellOf = (x, z) => Math.min(this.obN - 1, Math.max(0, Math.floor((z + HALF) / OB_CELL))) * this.obN + Math.min(this.obN - 1, Math.max(0, Math.floor((x + HALF) / OB_CELL)));
    const counts = new Uint32Array(this.obN * this.obN + 1);
    for (let k = 0; k < n; k++) counts[cellOf(ob.x[k], ob.z[k]) + 1]++;
    for (let c = 1; c < counts.length; c++) counts[c] += counts[c - 1];
    this.obStart = counts;
    yield;
    this.obIdx = new Uint32Array(n);
    const fill = counts.slice();
    for (let k = 0; k < n; k++) this.obIdx[fill[cellOf(ob.x[k], ob.z[k])]++] = k;
    this.obPool = [];
    for (let k = 0; k < 64; k++) this.obPool.push({ x: 0, y: 0, z: 0, r: 0, cap: Infinity, top: 0, u: -1, i: 0, tree: false });

    // boulders: each listed in every cell its footprint touches
    this.boN = Math.ceil(HALF * 2 / BO_CELL);
    this.boCells = new Map();
    yield;
    for (let i = 0; i < this.boulders.length; i++) {
      if (i % 200 === 199) yield;
      const b = this.boulders[i], R = Math.max(b.rx, b.rz);
      b.cos = Math.cos(b.yaw); b.sin = Math.sin(b.yaw);
      b.shape = shapeOf(i, b);
      // (on bare rock in relief, seated on it: from where the generator set it, so a world made twice over the same
      // boulders, as a map's worker and the game do, seats them once)
      if (this.rockRelief) { b.y0 ??= b.y; b.y = b.y0 + this.rockAt(b.x, b.z, this.terrainBase(b.x, b.z)); }
      const i0 = Math.floor((b.x - R + HALF) / BO_CELL), i1 = Math.floor((b.x + R + HALF) / BO_CELL);
      const k0 = Math.floor((b.z - R + HALF) / BO_CELL), k1 = Math.floor((b.z + R + HALF) / BO_CELL);
      for (let k = k0; k <= k1; k++) for (let ii = i0; ii <= i1; ii++) {
        const key = k * this.boN + ii;
        let list = this.boCells.get(key);
        if (!list) { list = []; this.boCells.set(key, list); }
        list.push(i);
      }
    }
    yield;
    this.layLogs();
  }

  /**
   * Terrain height without ruts pressed since or boulders: the grid's, with the relief of its bare rock (rockRelief),
   * less the wear of a track there (worn).
   */
  terrain(x, z) {
    let h = this.terrainBase(x, z);
    if (this.rockRelief) h += this.rockAt(x, z, h);
    return this.worn ? h - this.worn.depth(x, z, this.wearAt, this.rippleAt) : h;
  }

  /**
   * The height bare rock's relief adds at (x, z) over its base height h (world/Bedrock.js): worn smoother on a track,
   * and none at the map's edge (each map's is its own: so it meets the next map, or the far land, as its ground does).
   */
  rockAt(x, z, h) {
    const edge = this.half - Math.max(Math.abs(x), Math.abs(z));
    if (edge < 1) return 0;
    let w = this.rockWeight(x, z);
    if (w <= 0) return 0;
    if (edge < 7) w *= (edge - 1) / 6;
    // (the slope across the cell's corners round the point)
    const fx = (x - this.origin) / this.res, fz = (z - this.origin) / this.res, N = this.N, H = this.H;
    const i = Math.min(N - 2, Math.max(0, Math.floor(fx))), k = Math.min(N - 2, Math.max(0, Math.floor(fz))), o = k * N + i, tx = fx - i, tz = fz - k;
    const gx = ((H[o + 1] - H[o]) * (1 - tz) + (H[o + N + 1] - H[o + N]) * tz) / this.res, gz = ((H[o + N] - H[o]) * (1 - tx) + (H[o + N + 1] - H[o + 1]) * tx) / this.res;
    let lift = rockLift(x, h, z, gx, gz) * w * this.rockRelief;
    const t = this.worn?.nearest(x, z);
    if (t && t.d < 2.5) lift *= 0.35 + 0.65 * Math.max(0, t.d - 1.5);
    return lift;
  }

  /** How much of the ground at (x, z) is bare rock (0 to 1), blended across the cells round it. */
  rockWeight(x, z) {
    const fx = (x - this.origin) / this.res, fz = (z - this.origin) / this.res, i = Math.floor(fx), k = Math.floor(fz), tx = fx - i, tz = fz - k;
    const N = this.N, S = this.S, RK = SURFACE.ROCK;
    if (i < 0 || k < 0 || i >= N - 1 || k >= N - 1) return 0;
    const o = k * N + i, a = S[o] === RK ? 1 : 0, b = S[o + 1] === RK ? 1 : 0, c = S[o + N] === RK ? 1 : 0, d = S[o + N + 1] === RK ? 1 : 0;
    if (a + b + c + d === 0) return 0;
    return (a * (1 - tx) + b * tx) * (1 - tz) + (c * (1 - tx) + d * tx) * tz;
  }

  /**
   * How deep a track wears at (x, z) (world/Worn.js): its ground's, blended across the cells round it (of: by ground,
   * how much; or how much washboard it takes, rippleOf).
   */
  wear(x, z, of = wearOf) {
    const fx = (x - this.origin) / this.res, fz = (z - this.origin) / this.res, i = Math.floor(fx), k = Math.floor(fz), tx = fx - i, tz = fz - k;
    const N = this.N, S = this.S, m = (a, b) => (a < 0 || b < 0 || a >= N || b >= N ? 0 : of(S[b * N + a]));
    return (m(i, k) * (1 - tx) + m(i + 1, k) * tx) * (1 - tz) + (m(i, k + 1) * (1 - tx) + m(i + 1, k + 1) * tx) * tz;
  }

  /** The grid's height at (x, z) (bilinear on the fine grid, the far landform outside it). */
  terrainBase(x, z) {
    const fx = (x - this.origin) / this.res, fz = (z - this.origin) / this.res;
    const N = this.N;
    if (fx < 0 || fz < 0 || fx > N - 1 || fz > N - 1) return this.farHeight(x, z);
    // (the grid's last row and column its own: in the open world they are the next map's first)
    const i = Math.min(N - 2, Math.floor(fx)), k = Math.min(N - 2, Math.floor(fz)), tx = fx - i, tz = fz - k;
    const o = k * N + i, H = this.H;
    return (H[o] * (1 - tx) + H[o + 1] * tx) * (1 - tz) + (H[o + N] * (1 - tx) + H[o + N + 1] * tx) * tz;
  }

  /** A custom layout's props (game/Props.js), each settled on the ground; they replace any there were. */
  setProps(list) {
    this.forgetSinks();
    this.props = (list || []).filter((p) => PROP_TYPES[p.type]).map((p) => settle({ type: p.type, x: p.x, z: p.z, yaw: p.yaw || 0 }, (x, z) => this.terrain(x, z)));
    this.paints = this.props.filter((p) => PROP_TYPES[p.type].shape === 'paint');
    this.propCells = new Map();
    this.props.forEach((p, i) => {
      const R = reach(p.type);
      for (let k = Math.floor((p.z - R + this.half) / BO_CELL); k <= Math.floor((p.z + R + this.half) / BO_CELL); k++) {
        for (let c = Math.floor((p.x - R + this.half) / BO_CELL); c <= Math.floor((p.x + R + this.half) / BO_CELL); c++) {
          const key = k * this.boN + c;
          let list = this.propCells.get(key);
          if (!list) this.propCells.set(key, (list = []));
          list.push(i);
        }
      }
    });
  }

  /** The prop whose top is highest at (x, z), and that top: { p, top }, or null. */
  propAt(x, z) {
    if (!this.props.length) return null;
    const list = this.propCells.get(Math.floor((z + this.half) / BO_CELL) * this.boN + Math.floor((x + this.half) / BO_CELL));
    if (!list) return null;
    let best = null, top = -Infinity;
    for (let n = 0; n < list.length; n++) {
      const p = this.props[list[n]], t = propTop(p, x, z);
      if (t > top) { top = t; best = p; }
    }
    return best ? { p: best, top } : null;
  }

  /** Top of the highest boulder at (x, z), or -Infinity. */
  boulderTop(x, z) {
    const key = Math.floor((z + this.half) / BO_CELL) * this.boN + Math.floor((x + this.half) / BO_CELL);
    const list = this.boCells.get(key);
    if (!list) return -Infinity;
    let top = -Infinity;
    for (let n = 0; n < list.length; n++) {
      const b = this.boulders[list[n]];
      const dx = x - b.x, dz = z - b.z;
      const u = (dx * b.cos - dz * b.sin) / b.rx, v = (dx * b.sin + dz * b.cos) / b.rz;
      if (u * u + v * v >= 1) continue;
      const y = b.y + b.ry * rockTop(b.shape, u, v);
      if (y > top) top = y;
    }
    return top;
  }

  /**
   * The logs across its graded trails (world/Obstacles.js log, corduroy), each a rigid, straight trunk lying as the
   * ground under it lets it, above all where the wheels go: into this.logs { x, z (one end), dx, dz (the way it lies),
   * len, y, dy (its middle line's height at that end, and its rise a metre), r0, r1 (its radius at either end), u0 (how
   * far that end is off the wheel line), h, seed }. The tyres stand on them (logTop) and render/Roots.js draws the same.
   * They are no part of the ground: as a bump in it, a tyre pressed a log into the mud as it does mud, and stood
   * hub-deep in the one drawn.
   */
  layLogs() {
    this.logs = []; this.logCells = null;
    const G = this.worn, p = {};
    if (!G?.obstacles) return;
    const lay = (L, s0, skew, h, seed) => {
      const R = (k) => hash2(k, seed, 811), l0 = -LOG_HALF - 0.5 * R(1), l1 = LOG_HALF + 0.5 * R(2), r = logR(h), taper = (R(3) - 0.5) * 0.12;
      const at = (u) => {
        const s = Math.max(0, Math.min(L.len, s0 + skew * u));
        if (!G.pointAt(L, s, p)) return null;
        const off = WornTracks.wander(L, s) * G.free(p.x, p.z) + u;
        return [p.x - p.dz * off, p.z + p.dx * off];
      };
      const a = at(l0), b = at(l1);
      if (!a || !b) return;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len;
      // (the straight line that best fits the ground along it, the wheels' places counting the most)
      let W = 0, U = 0, Y = 0, UU = 0, UY = 0;
      for (const [u, w] of LOG_BED) { const t = u - l0, y = this.terrain(a[0] + dx * t, a[1] + dz * t); W += w; U += w * t; Y += w * y; UU += w * t * t; UY += w * t * y; }
      const dy = (W * UY - U * Y) / (W * UU - U * U), y = (Y - dy * U) / W + h - r;
      const o = { x: a[0], z: a[1], dx, dz, len, y, dy, r0: r * (1 - taper), r1: r * (1 + taper), u0: l0, h, seed }, i = this.logs.push(o) - 1;
      for (let t = 0; t <= len + 1; t += 1) for (const c of [-r, r]) {
        const q = Math.min(t, len), key = Math.floor((a[0] + dx * q - dz * c) / LOG_CELL) * 65536 + Math.floor((a[1] + dz * q + dx * c) / LOG_CELL);
        const list = this.logCells.get(key);
        if (!list) this.logCells.set(key, [i]); else if (list.at(-1) !== i && !list.includes(i)) list.push(i);
      }
    };
    this.logCells = new Map();
    for (const L of G.lines) for (const o of L.obs || []) {
      if (o.k === 'log') lay(L, (o.a + o.b) / 2, o.skew, o.h, o.seed);
      else if (o.k === 'corduroy') for (let j = 0; j < o.n; j++) lay(L, o.a + 0.6 + j * LOG_GAP, 0, o.h, o.seed + j * 7);
    }
    if (!this.logs.length) this.logCells = null;
  }

  /** The top of the log lying at (x, z), or -Infinity. */
  logTop(x, z) {
    const list = this.logCells?.get(Math.floor(x / LOG_CELL) * 65536 + Math.floor(z / LOG_CELL));
    let top = -Infinity;
    if (list) for (let n = 0; n < list.length; n++) {
      const o = this.logs[list[n]], ex = x - o.x, ez = z - o.z, t = ex * o.dx + ez * o.dz;
      if (t < 0 || t > o.len) continue;
      const d = ex * o.dz - ez * o.dx, r = o.r0 + (o.r1 - o.r0) * t / o.len, q = r * r - d * d;
      if (q > 0) top = Math.max(top, o.y + o.dy * t + Math.sqrt(q));
    }
    return top;
  }

  height(x, z) {
    let h = this.terrain(x, z);
    if (this.deformGrid.chunks.size) h -= this.deformGrid.get(x, z);
    if (this.logCells) { const t = this.logTop(x, z); if (t > h) h = t; }
    if (this.decks) { const t = deckTop(this.decks, x, z); if (t > h) h = t; }
    if (this.viaducts) { const t = viaductTop(this.viaducts, x, z); if (t > h) h = t; }
    const b = this.boulderTop(x, z);
    if (b > h) h = b;
    if (this.props.length) { const q = this.propAt(x, z); if (q && q.top > h) h = q.top; }
    // (a recovery board: its top, the ground dug out under it, game/Boards.js)
    if (this.boards.length) { const t = boardsTop(this.boards, x, z); if (t > -Infinity) h = Math.max(t, Math.min(h, this.boulderTop(x, z))); }
    return h;
  }

  /** The recovery boards laid on it (game/Boards.js, in its frame): the tyres climb onto them, as onto firm ground. */
  setBoards(list) { this.boards = list || []; }

  /**
   * The ground round a race's start line, made firm: its mud trodden to earth, r m about (x, z). (The line falls where its
   * track begins, and on a track of mud holes that was in one: a truck stood to its axles before the count was over.)
   */
  firm(x, z, r = 12) {
    const at = (v) => Math.round((v - this.origin) / this.res), R = Math.ceil(r / this.res), i0 = at(x), k0 = at(z);
    for (let k = Math.max(0, k0 - R); k <= Math.min(this.N - 1, k0 + R); k++) for (let i = Math.max(0, i0 - R); i <= Math.min(this.N - 1, i0 + R); i++) {
      const n = k * this.N + i; if (this.S[n] === SURFACE.MUD && Math.hypot(i - i0, k - k0) * this.res < r * (0.85 + 0.15 * Math.sin(i * 1.7 + k * 2.3))) this.S[n] = SURFACE.DIRT;
    }
  }

  surfaceId(x, z) {
    for (let n = 0; n < this.paints.length; n++) if (paintAt(this.paints[n], x, z)) return PROP_TYPES[this.paints[n].type].surface;
    const i = Math.round((x - this.origin) / this.res), k = Math.round((z - this.origin) / this.res);
    if (i < 0 || k < 0 || i >= this.N || k >= this.N) return SURFACE.ROCK;
    return this.S[k * this.N + i];
  }

  surfaceAt(x, z) {
    const S = this.surfaces;
    // (a recovery board on top: its cleats grip, wet or dry, and it doesn't give)
    if (this.boards.length && boardsTop(this.boards, x, z) >= this.height(x, z) - 0.005) return SURFACES[SURFACE.ROAD];
    if (this.props.length) { const q = this.propAt(x, z); if (q && q.top > this.terrain(x, z) - 0.02) return S[PROP_TYPES[q.p.type].surface]; }
    const t = this.terrain(x, z), top = this.boulderTop(x, z);
    if (this.viaducts && viaductTop(this.viaducts, x, z) > t - 0.02) return S[SURFACE.ROAD];
    if (this.decks && deckTop(this.decks, x, z) > t - 0.02) return this.wet > 0.3 ? LOG_WET : LOG_WOOD;
    // (a log across the trail, where it stands out of the ground, or a rut dug down to it)
    if (this.logCells) { const l = this.logTop(x, z); if (l > top && l > t - this.deformGrid.get(x, z) - 0.02) return this.wet > 0.3 || this.shoreLevel(x, z) > l - 0.3 ? LOG_WET : LOG_WOOD; }
    if (top > t - 0.02) return this.stone(x, z, top);
    const id = this.surfaceId(x, z);
    return id === SURFACE.ROCK ? this.stone(x, z, t) : id === SURFACE.SAND ? this.sand(x, z, t) : S[id];
  }

  /** How far (m) the nearest lava's edge is, negative in it (map.lava, world/Lava.js); 1e9 where there is none about. */
  lavaAt(x, z) { return this.lava ? this.lava(x, z) : 1e9; }

  /**
   * Loose ash on a slope steeper than it cares to lie (map.runs: m/s for each unit of slope past 0.3): stirred, it runs
   * away downhill, and what stands on it goes with it. The way it runs at (x, z) into out.x, out.z, flat out (m/s); its
   * speed. (On the track, where it has been rolled, a third of it.)
   */
  runAt(x, z, out) {
    out.x = 0; out.z = 0;
    if (!this.map.runs || this.surfaceId(x, z) !== this.map.loose) return 0;
    const fx = (x - this.origin) / this.res, fz = (z - this.origin) / this.res, N = this.N, H = this.H, i = Math.min(N - 2, Math.max(0, Math.floor(fx))), k = Math.min(N - 2, Math.max(0, Math.floor(fz))), o = k * N + i;
    const gx = (H[o + 1] - H[o] + H[o + N + 1] - H[o + N]) / (2 * this.res), gz = (H[o + N] - H[o] + H[o + N + 1] - H[o + 1]) / (2 * this.res), g = Math.sqrt(gx * gx + gz * gz);
    if (g < 0.3) return 0;
    const h = this.worn?.nearest(x, z), v = this.map.runs * Math.min(0.5, g - 0.3) * (h && h.d < 2.2 ? 0.35 : 1);
    out.x = -gx / g * v; out.z = -gz / g * v; return v;
  }

  /** How high above the sea height y is on this map (map.altitude: its y = 0). */
  altitudeAt(x, z, y) { return this.map.altitude ? this.map.altitude + y : 0; }

  /** The level of the water at (x, z), or at its edge a few metres off (as render/Terrain.js draws the ground wet), or -Infinity. */
  shoreLevel(x, z) {
    let wl = this.water(x, z);
    if (!(wl > -1e8)) for (let j = 0; j < SHORE.length; j += 2) wl = Math.max(wl, this.water(x + SHORE[j], z + SHORE[j + 1]));
    return wl;
  }

  /**
   * Sand at (x, z), its surface at height h: damp at the water's edge, from the waterline up 0.6 m (as it is drawn wet:
   * render/Terrain.js), the water binding its grains: firmer, as in the rain (WET_SURFACES). The US Army's trials on
   * beach and desert sands (Waterways Experiment Station, TM 3-240, 15th supplement, 1959) found wet sands more
   * trafficable than dry to moist ones. Under the water, saturated, it's as soft as dry (it can liquefy under a wheel).
   */
  sand(x, z, h) {
    const wl = this.shoreLevel(x, z);
    return wl > h - 0.6 && wl < h + 0.05 ? WET_SURFACES[SURFACE.SAND] : this.surfaces[SURFACE.SAND];
  }

  /**
   * Rock at (x, z), its face at height top: under the water, worn smooth and slimy (RIVER_ROCK); at its edge, within
   * 0.6 m above it, wet (as it is drawn: render/Terrain.js, render/Rocks.js); otherwise as the weather has it.
   */
  stone(x, z, top) {
    const wl = this.shoreLevel(x, z);
    if (wl > top - 0.02) return RIVER_ROCK;
    return wl > top - 0.6 ? WET_SURFACES[SURFACE.ROCK] : this.surfaces[SURFACE.ROCK];
  }

  /**
   * The grounds S as this map's are (map.grip: { a ground's name: how much of its usual grip it has here }): snow that is
   * dry and cold as sand, or wet; a lake's ice at eighteen below, or a glacier's under its own melt.
   */
  own(S) {
    const G = this.map?.grip;
    return G ? S.map((s) => (G[s.name] ? { ...s, mu: s.mu * G[s.name] } : s)) : S;
  }

  /** How a map says its snow lies, P(x, z), kept by 8 m squares as they are asked for. */
  powderGrid(P, x, z) {
    const C = 8, n = Math.ceil(2 * this.half / C) + 2, G = this._powder ||= new Float32Array(n * n).fill(-1);
    const fx = (Math.min(this.half, Math.max(-this.half, x)) + this.half) / C, fz = (Math.min(this.half, Math.max(-this.half, z)) + this.half) / C, i = Math.floor(fx), k = Math.floor(fz), u = fx - i, v = fz - k;
    const at = (a, b) => { const q = b * n + a; if (G[q] < 0) G[q] = P(a * C - this.half, b * C - this.half); return G[q]; };
    return (at(i, k) * (1 - u) + at(i + 1, k) * u) * (1 - v) + (at(i, k + 1) * (1 - u) + at(i + 1, k + 1) * u) * v;
  }

  /**
   * How deep and light the snow lies at (x, z), against wind-packed snow's 1 (map.powder: a number, or how it lies by
   * place; or the sand of a desert, map.loose saying which ground it is): a tyre sinks in it the deeper, as in a map's soft mud. A track through it
   * is trodden (map.trodden: packed snow, under 1), and so is its camp's yard (map.yard, or as its tracks are).
   */
  powderAt(x, z) {
    const M = this.map, P = M.powder;
    if (!P) return 1;
    let p = Math.max(1, typeof P === 'function' ? this.powderGrid(P, x, z) : P);
    const ease = (t, low) => { const u = Math.min(1, Math.max(0, t)); return low + (p - low) * u * u * (3 - 2 * u); };
    // (a line nobody has driven is as the wind left it, but no deeper than a truck on soft tyres can get through, M.unbrokenMax)
    const h = this.worn?.nearest(x, z), raw = h && M.unbroken?.includes(this.worn.lines[h.t].name);
    if (h && h.d < TROD[1] && !(raw && !M.unbrokenMax)) p = Math.min(p, ease((h.d - TROD[0]) / (TROD[1] - TROD[0]), raw ? M.unbrokenMax : M.trodden || 1));
    // (and a camp's yard is driven over all day: trucks started in snow to their doors there, and never moved)
    // (and the ground before the doors of a garage, where one is handed over)
    const Y = this._yards ||= [M.spawn, M.station, ...(M.landmarks || []).filter((L) => /garage|station|dealer/.test(L.type || '')).map((L) => ({ x: L.x + 14 * Math.sin(L.yaw || 0), z: L.z + 14 * Math.cos(L.yaw || 0) }))].filter(Boolean);
    for (const y of Y) {
      const dx = x - y.x, dz = z - y.z; if (Math.abs(dx) > YARD[1] || Math.abs(dz) > YARD[1]) continue;
      p = Math.min(p, ease((Math.hypot(dx, dz) - YARD[0]) / (YARD[1] - YARD[0]), M.yard ?? M.trodden ?? 1));
    }
    return p;
  }

  /**
   * How wet the ground is (wet, 0 dry to 1 wet through: earth and grass slick, mud softer; physics/Surfaces.js
   * wetSurfaces), and how full the rain has filled the worn tracks' ruts (pond, 0 to 1: rainWater).
   */
  setWet(wet, pond = 0) {
    if (wet !== this.wet) this.forgetSinks();
    this.wet = Math.min(1, Math.max(0, wet)); this.pond = Math.min(1, Math.max(0, pond));
    const S = this.own(wetSurfaces(this.wet)), k = this.map.slick;
    // (a map whose clay goes to grease when it is wet, map.slick: its earth and turf with that much of their grip then)
    this.surfaces = k ? S.map((s) => (s.id === SURFACE.DIRT || s.id === SURFACE.GRASS ? { ...s, mu: s.mu * (1 - (1 - k) * this.wet), slip: s.slip * (1 + 0.5 * this.wet) } : s)) : S;
  }

  water(x, z) {
    const i = Math.round((x - this.origin) / this.WR), k = Math.round((z - this.origin) / this.WR);
    if (i < 0 || k < 0 || i >= this.WN || k >= this.WN) return -Infinity;
    const n = k * this.WN + i, w = this.W[n];
    return w === NO_WATER ? -Infinity : this.tidal && w === 0 ? this.tide : this.dry?.[n] ? w - this.low : w;
  }

  /** The clock (s) all that keeps its own time here goes by (the haul trucks, the shovel): a room's, the same for everyone in it. */
  setClock(t) { this.clock = t; }
  /** The mine's trucks (map.haul, world/Haulers.js), or null. */
  get haulers() { return this._haulers === undefined ? (this._haulers = this.map.haul ? new Haulers({ ...this.map.haul, path: this.data.trails?.find((t) => t.name === this.map.haul.on)?.points.map((p) => [p.x ?? p[0], p.z ?? p[1]]) || this.map.haul.path }, (x, z) => this.terrain(x, z)) : null) : this._haulers; }

  /** A dry river's flood: 0 sand, 1 as high as it comes (map.spate). */
  setFlood(k) { if (this.dry) { this.flood = k; this.low = this.map.spate.drop * (1 - k); } }

  /** The sea at this height (m) about its mean (map.tide, world/Tide.js). */
  setTide(level, clock = 0) { if (this.tidal) { this.tide = level; this.tideClock = clock; } }

  /**
   * The river's current at (x, z): down the slope of the water's surface (the grid's, blended between its points), as
   * fast as water that deep runs down that slope (currentSpeed), into out.x, out.z (m/s). A lake, the sea and the
   * puddles lie level: still. Returns its speed.
   */
  flow(x, z, out) {
    out.x = 0; out.z = 0;
    const R = this.WR, fx = (x - this.origin) / R, fz = (z - this.origin) / R;
    const i0 = Math.floor(fx), k0 = Math.floor(fz), u = fx - i0, v = fz - k0;
    let gx = 0, gz = 0, wsum = 0;
    for (let c = 0; c < 4; c++) {
      const i = i0 + (c & 1), k = k0 + (c >> 1), wt = (c & 1 ? u : 1 - u) * (c >> 1 ? v : 1 - v);
      const h = this.level(i, k);
      if (!(wt > 0) || h === null) continue;
      gx += wt * this.slopeAt(h, this.level(i - 1, k), this.level(i + 1, k));
      gz += wt * this.slopeAt(h, this.level(i, k - 1), this.level(i, k + 1));
      wsum += wt;
    }
    if (!wsum) return 0;
    gx /= wsum * R; gz /= wsum * R;
    const s = Math.hypot(gx, gz), wl = this.water(x, z), sp = wl > -1e8 ? currentSpeed(wl - this.terrain(x, z), s) : 0;
    if (sp > 0) { out.x = -gx / s * sp; out.z = -gz / s * sp; }
    return sp;
  }

  /** The water grid's level at point (i, k), or null where there's none. */
  level(i, k) {
    const N = this.WN;
    if (i < 0 || k < 0 || i >= N || k >= N) return null;
    const n = k * N + i, w = this.W[n];
    return w === NO_WATER ? null : this.tidal && w === 0 ? this.tide : this.dry?.[n] ? w - this.low : w;
  }

  /** How much the level rises across a grid point (per point), from its neighbours either side (a, b) where it has them. */
  slopeAt(h, a, b) { return a !== null && b !== null ? (b - a) / 2 : b !== null ? b - h : a !== null ? h - a : 0; }

  /** The surface of the rain standing in a rough track's hole at (x, z) (world/Worn.js holeWater), or -Infinity. */
  holeWater(x, z) {
    const d = this.rough ? this.worn.holeWater(x, z, this.wearAt) : 0;
    return d > 0 ? this.terrain(x, z) + d : -Infinity;
  }

  /**
   * The surface of the rain standing in a worn track's ruts at (x, z), on its bare earth and mud (world/Worn.js
   * rainWater, as full as setWet's pond), or -Infinity.
   */
  rainWater(x, z) {
    if (!(this.pond > 0) || !this.worn) return -Infinity;
    const s = this.surfaceId(x, z);
    if (s !== SURFACE.DIRT && s !== SURFACE.MUD) return -Infinity;
    const d = this.worn.rainWater(x, z, this.wearAt, this.pond);
    return d > 0 ? this.terrain(x, z) + d : -Infinity;
  }

  /**
   * The water's surface as render/Water.js draws it: across the triangles between its grid points (each cell cut
   * corner (i+1, k) to (i, k+1)), so what floats on it (foam, ripples) sits on the drawn surface, not under it.
   */
  waterSurface(x, z) {
    const fx = (x - this.origin) / this.WR, fz = (z - this.origin) / this.WR, i = Math.floor(fx), k = Math.floor(fz), u = fx - i, v = fz - k;
    const N = this.WN, W = this.W;
    if (i < 0 || k < 0 || i + 1 >= N || k + 1 >= N) return this.water(x, z);
    const a = W[k * N + i], b = W[k * N + i + 1], c = W[(k + 1) * N + i], e = W[(k + 1) * N + i + 1];
    if (this.tidal || (this.dry && this.low > 0 && this.dry[k * N + i])) return this.water(x, z);
    if (a === NO_WATER || b === NO_WATER || c === NO_WATER || e === NO_WATER) return this.water(x, z);
    return u + v <= 1 ? a + (b - a) * u + (c - a) * v : e + (c - e) * (1 - u) + (b - e) * (1 - v);
  }

  /**
   * The deepest a rut can go at a point: each ground's own, blended across its cells, so a rut in mud runs out
   * onto firm ground up a ramp (as the mud thins out at its edge) rather than ending at a wall. (key 'loose': how
   * deep a spinning tyre can dig into firm ground's loose layer, physics/Surfaces.js)
   */
  maxSinkAt(x, z, key = 'maxSink') {
    const S = this.surfaces;
    // (under a log the ground is carried by it: nothing presses it)
    if (this.logCells && this.logTop(x, z) > -Infinity) return 0;
    if (this.decks && deckTop(this.decks, x, z) > -Infinity) return 0;
    if (this.viaducts && viaductTop(this.viaducts, x, z) > -Infinity) return 0;
    for (let n = 0; n < this.paints.length; n++) if (paintAt(this.paints[n], x, z)) return S[PROP_TYPES[this.paints[n].type].surface][key] || 0;
    const fx = (x - this.origin) / this.res, fz = (z - this.origin) / this.res, i = Math.floor(fx), k = Math.floor(fz), tx = fx - i, tz = fz - k;
    // (a map's deep mud, softness: its ruts the deeper, as the square root of how much softer it is; and in the rain)
    const deep = key === 'maxSink' ? Math.sqrt(this.deepAt(x, z) * (1 + (WET_MUD - 1) * this.wet)) : 1;
    const powder = this.map.powder && key === 'maxSink' ? Math.sqrt(this.powderAt(x, z)) : 1;
    const m = (a, b) => { if (a < 0 || b < 0 || a >= this.N || b >= this.N) return 0; const s = this.S[b * this.N + a]; return (S[s][key] || 0) * (s === SURFACE.MUD ? deep : s === (this.map.loose ?? SURFACE.SNOW) ? powder : 1); };
    return (m(i, k) * (1 - tx) + m(i + 1, k) * tx) * (1 - tz) + (m(i, k + 1) * (1 - tx) + m(i + 1, k + 1) * tx) * tz;
  }

  /**
   * Where the map's mud is deep, for deepAt, by 64 m squares: its deep bogs (world/WorldGen.js); its open mud fields,
   * each half as soft again to nearly three times (a field's own, by where it is); and the mud holes on its graded
   * trails (world/Obstacles.js), which every truck that went through has churned.
   */
  softSpots(data) {
    const all = [...(data.deepBogs || [])], bog = new Set(all.map((b) => `${b[0]},${b[1]}`));
    for (const [x, z, r] of data.mudFields || []) if (!bog.has(`${x},${z}`)) all.push([x, z, r, 1.6 + 1.1 * hash2(Math.round(x), Math.round(z), 97)]);
    const P = {};
    for (const L of this.worn?.lines || []) for (const o of L.obs || []) {
      if (o.k === 'hole' && this.worn.pointAt(L, (o.a + o.b) / 2, P)) all.push([P.x, P.z, (o.b - o.a) / 2 + 0.8, HOLE_SOFT, 0.8]);
    }
    this.soft = all.length ? new Map() : null;
    for (const b of all) {
      const R = b[2] * 1.1, S = SOFT_CELL;
      for (let i = Math.floor((b[0] - R) / S); i <= Math.floor((b[0] + R) / S); i++) for (let k = Math.floor((b[1] - R) / S); k <= Math.floor((b[1] + R) / S); k++) {
        const key = i * 65536 + k;
        if (this.soft.has(key)) this.soft.get(key).push(b); else this.soft.set(key, [b]);
      }
    }
  }

  /**
   * How much softer the ground is at (x, z) than its kind's own (1): a map's deep mud (map.deepMud: a mud-and-timber
   * map's logging tracks and bogs, where a truck sinks to its axles), on its mud alone; and any mud in the rain.
   */
  softness(x, z) {
    const s = this.surfaceId(x, z);
    if (s === (this.map.loose ?? SURFACE.SNOW) && this.map.powder) return this.powderAt(x, z);
    if (s !== SURFACE.MUD) return 1;
    return this.deepAt(x, z) * (1 + (WET_MUD - 1) * this.wet);
  }

  /**
   * How much softer a map's mud is at (x, z) (map.deepMud), or a deep bog's, a mud field's or a mud hole's (softSpots: in
   * its middle all of it, easing off to its kind's own at its edge): all of it on the level and in the hollows, where the water stands; a bank
   * drains, its mud a slick skin over firmer ground (from a grade of 6% to 16%, none of it).
   */
  deepAt(x, z) {
    let d = this.map.deepMud || 1, hole = false, floor = this.map.trackSoft || TRACK_SOFT;
    const spots = this.soft?.get(Math.floor(x / SOFT_CELL) * 65536 + Math.floor(z / SOFT_CELL));
    if (spots) {
      for (const [bx, bz, br, bk, core = 0.6, bed = 0] of spots) {
        const dx = x - bx, dz = z - bz;
        if (dx * dx + dz * dz > br * br * 1.21) continue;
        const t = Math.min(1, Math.max(0, (Math.sqrt(dx * dx + dz * dz) / br - core) / (1.1 - core)));
        const in_ = 1 - t * t * (3 - 2 * t);
        d = Math.max(d, 1 + (bk - 1) * in_);
        // (a bog with no bottom to it, a map's hardest: its track as soft as `bed`)
        if (bed > 1) floor = Math.max(floor, 1 + (bed - 1) * in_);
        if (core !== 0.6) hole = true;
      }
    }
    if (d === 1) return 1;
    // (a track through it, driven for years, has trodden a firmer bottom down its line: a truck in its ruts sinks to
    // its axles, one that leaves them to its belly)
    const cap = Math.max(floor, hole ? HOLE_SOFT : 0);
    if (d > cap) {
      const h = this.worn?.nearest(x, z);
      if (h && h.d < 3.4) { const t = Math.max(0, h.d - 1.8) / 1.6; d = cap + (d - cap) * t * t * (3 - 2 * t); }
    }
    const fx = (x - this.origin) / this.res, fz = (z - this.origin) / this.res, N = this.N, H = this.H;
    const i = Math.min(N - 2, Math.max(0, Math.floor(fx))), k = Math.min(N - 2, Math.max(0, Math.floor(fz))), o = k * N + i;
    const gx = (H[o + 1] - H[o] + H[o + N + 1] - H[o + N]) / (2 * this.res), gz = (H[o + N] - H[o] + H[o + N + 1] - H[o + 1]) / (2 * this.res);
    const t = Math.min(1, Math.max(0, (Math.sqrt(gx * gx + gz * gz) - 0.06) / 0.1));
    return 1 + (d - 1) * (1 - t * t * (3 - 2 * t));
  }

  /**
   * maxSinkAt at the middle of a cell of C metres, kept: a tyre presses the same few cells eight times a frame, and each time it was worked out anew, from
   * the logs, the tracks and the bogs round it. Forgotten as the rain makes it softer or something is laid there (forgetSinks).
   */
  sinks(C, dug) {
    const S = new Map(), N = 64; let key = NaN, last = null;
    const at = (x, z) => {
      const ix = Math.floor(x / C), iz = Math.floor(z / C), cx = Math.floor(ix / N), cz = Math.floor(iz / N), k = cx * 65536 + cz;
      if (k !== key) { last = S.get(k); if (!last) { if (S.size > 24) S.clear(); S.set(k, last = new Float32Array(N * N).fill(-1)); } key = k; }
      const i = (iz - cz * N) * N + ix - cx * N; let v = last[i];
      if (v < 0) { v = this.maxSinkAt(x, z); if (dug) v = Math.max(v, this.maxSinkAt(x, z, 'loose')); last[i] = v; }
      return v;
    };
    at.forget = () => { S.clear(); key = NaN; last = null; };
    return at;
  }
  /** What can be pressed in the ground's own cells and the skin's: by a tyre pressing it, and by one digging (the loose layer on top of firm ground too). */
  get sinkers() { return (this._sinkers ||= { press: this.sinks(DEFORM_CELL, false), dig: this.sinks(DEFORM_CELL, true), skin: this.sinks(SKIN_CELL, false), skinDig: this.sinks(SKIN_CELL, true) }); }
  forgetSinks() { if (this._sinkers) for (const k in this._sinkers) this._sinkers[k].forget(); }

  /**
   * Ground pressed under a tyre (world/Deform.js stamp), and its skin as deep as that leaves it (world/MudSkin.js); side: how much it slides to the left of
   * the way it points (-1 to 1), and pushes that way what it presses out. A tyre spinning on firm ground, pressing none of it, digs as deep as the loose
   * layer on top, or a rut there.
   */
  deform(x, z, fx, fz, hw, hl, press, dig, side = 0) {
    const S = this.sinkers, firm = !(press > 0), deep = this.deformGrid.stamp(x, z, fx, fz, hw, hl, firm ? 0 : press, dig, firm ? S.dig : S.press);
    if (deep > 0.002) { const [pile, rough] = PILES[this.surfaceId(x, z)] || PILE; this.skin.stamp(x, z, fx, fz, hw, hl, deep, 0, firm ? S.skinDig : S.skin, pile, side, rough); }
    return deep;
  }

  /** How much further (m) the ground at (x, z) can be pressed down. */
  give(x, z) { return Math.max(0, this.maxSinkAt(x, z) - this.deformGrid.get(x, z)); }

  /** A tyre r in radius, its hub over (x, z), sunk `deep` in soft mud, shoving it aside ahead (world/Deform.js shove). */
  shove(x, z, fx, fz, hw, r, deep, k, side = 0) {
    this.deformGrid.shove(x, z, fx, fz, hw, r, deep, k, this.sinkers.press);
    const [pile, rough] = PILES[this.surfaceId(x, z)] || PILE; this.skin.shove(x, z, fx, fz, hw, r, deep, k, this.sinkers.skin, pile, side, rough);
  }

  fill(x, z, r, up) { this.deformGrid.fill(x, z, r, up); this.skin.fill(x, z, r, up); }

  /**
   * Soft mud closing over the ruts pressed in it, over dt seconds: call it a frame, with the trucks near by (keep:
   * [{ x, z }], left as they are round each: it holds a truck standing in it). The softer it is the more it runs, for a
   * while after it was last pressed (world/Deform.js settle); dry sand runs down to as steep as it lies; firm mud and snow keep their ruts.
   */
  settle(dt, keep = []) {
    const slump = (this._slumpAt ||= (x, z) => (this.surfaceId(x, z) === SURFACE.MUD ? Math.min(1, Math.max(0, (this.softness(x, z) - 1.3) / 1.2)) : 0));
    // (dry sand lies no steeper than 33 degrees; damp, or rained on, it holds its walls)
    const lies = this.wet > 0.3 ? null : (this._liesAt ||= (x, z) => (this.surfaceId(x, z) === SURFACE.SAND ? 0.16 : 0)), fine = lies && (this._liesFine ||= (x, z) => lies(x, z) / 2);
    return this.deformGrid.settle(dt, keep, slump, lies) + this.skin.settle(dt, keep, slump, fine);
  }

  /**
   * How deep the ruts are that steer a tyre (m: the ruts alone, not the lie of the land) at the 2n + 1 points step
   * apart along (ax, az) through (x, z), -n to n, into out[0 .. 2n]: those pressed since, and a worn track's. Not a
   * worn track's in mud or a river bed: water stands in those old ruts and their walls slump (the ruts a truck presses
   * there as it goes, pressed firm, hold it).
   */
  rutsAcross(x, z, ax, az, n, step, out) {
    const g = this.deformGrid, any = g.chunks.size > 0;
    for (let k = -n; k <= n; k++) out[k + n] = any ? g.get(x + ax * k * step, z + az * k * step) : 0;
    if (!this.worn) return out;
    const s = this.surfaceId(x, z);
    return s === SURFACE.MUD || s === SURFACE.RIVERBED ? out : this.worn.across(x, z, ax, az, n, step, out, this.wearAt);
  }

  /** The ground, or the road carried over it (world/Highway.js): what is painted on a road lies on this. */
  roadTop(x, z) { const t = this.terrain(x, z); return this.viaducts ? Math.max(t, viaductTop(this.viaducts, x, z)) : t; }

  /** Barriers and walls within r of (x, z) (world/Highway.js Walls.near). */
  wallsNear(x, z, r, fn) { this.walls?.near(x, z, r, fn); }

  /** Trunks and posts within r of (x, z) (reuses its result objects: copy what you keep). */
  treesNear(x, z, r, out) {
    out.length = 0;
    const c0 = Math.floor((x - r + this.half) / OB_CELL), c1 = Math.floor((x + r + this.half) / OB_CELL);
    const k0 = Math.floor((z - r + this.half) / OB_CELL), k1 = Math.floor((z + r + this.half) / OB_CELL);
    const ob = this.ob;
    for (let k = Math.max(0, k0); k <= Math.min(this.obN - 1, k1); k++) {
      for (let c = Math.max(0, c0); c <= Math.min(this.obN - 1, c1); c++) {
        const cell = k * this.obN + c;
        for (let s = this.obStart[cell]; s < this.obStart[cell + 1]; s++) {
          const i = this.obIdx[s], u = ob.unit[i];
          if (u >= 0 && this.broken[u]) continue;
          const dx = ob.x[i] - x, dz = ob.z[i] - z, rr = r + ob.r[i];
          if (dx * dx + dz * dz > rr * rr || out.length >= this.obPool.length) continue;
          const o = this.obPool[out.length];
          o.x = ob.x[i]; o.y = ob.y[i]; o.z = ob.z[i]; o.r = ob.r[i]; o.cap = ob.cap[i]; o.top = ob.top[i]; o.u = u; o.i = i; o.tree = i < this.trees.count;
          out.push(o);
        }
      }
    }
    return out;
  }

  /**
   * A truck bends obstacle i (its trunk, or a roadside thing's post) with `moment` N m at its foot, going (vx, vz):
   * if it gives way, its unit breaks (true).
   */
  strike(i, moment, vx, vz) {
    const u = this.ob.unit[i];
    if (u < 0 || this.broken[u] || !(moment >= this.ob.cap[i])) return false;
    this.breakUnit(u, vx, vz, true, false);
    return true;
  }

  /** Break a unit (a tree, or a roadside thing): it stops being in the way, and the game hears of it in `breaks`. */
  breakUnit(u, vx = 0, vz = 0, local = false, quiet = false) {
    if (u < 0 || u >= this.broken.length || this.broken[u]) return false;
    this.broken[u] = 1;
    const T = this.trees, tree = u < T.count, it = tree ? null : this.roadside[u - T.count];
    const v = Math.hypot(vx, vz), x = tree ? T.x[u] : it.x, z = tree ? T.z[u] : it.z;
    this.breaks.push({ key: tree ? 't' + u : 'o' + (u - T.count), tree: tree ? u : -1, item: tree ? -1 : u - T.count, x, y: tree ? T.y[u] : it.y, z, dx: v > 0.01 ? vx / v : 0, dz: v > 0.01 ? vz / v : 1, v, local, quiet });
    return true;
  }

  /** Break by key (a friend's break, or the room's list when joining); false if there is no such thing or it is gone. */
  breakKey(key, dx = 0, dz = 1, v = 0, quiet = false) {
    const m = /^([to])(\d{1,7})$/.exec(String(key));
    if (!m) return false;
    const u = m[1] === 't' ? Number(m[2]) : this.trees.count + Number(m[2]);
    if (m[1] === 't' && u >= this.trees.count) return false;
    return this.breakUnit(u, dx * v, dz * v, false, quiet);
  }

  /** Every broken unit's key (for the room). */
  brokenKeys() {
    const out = [], n = this.trees.count;
    for (let u = 0; u < this.broken.length; u++) if (this.broken[u]) out.push(u < n ? 't' + u : 'o' + (u - n));
    return out;
  }

  /** Nearest tree (not a wall post, not one too slender to hold the pull, not a broken one) within reach of a point, for the winch. */
  nearestTree(x, z, maxDist, filter = null) {
    const out = this.treesNear(x, z, maxDist, []);
    let best = null, bd = Infinity;
    for (const t of out) {
      if (!t.tree || t.cap < WINCH_CAP) continue;
      if (filter && !filter(t)) continue;
      const d = Math.hypot(t.x - x, t.z - z);
      if (d < bd) { bd = d; best = { ...t }; }
    }
    return best;
  }

  inBounds(x, z, margin = 0) { return Math.abs(x) < this.half - margin && Math.abs(z) < this.half - margin; }

  /** The square the maps draw: { x0, z0, size } (the open world's is round all its maps). */
  get mapBox() { return { x0: -this.half, z0: -this.half, size: 2 * this.half }; }
}
