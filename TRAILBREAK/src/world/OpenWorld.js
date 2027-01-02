// The open world at run time (world/maps/world.js): its maps, each a World (world/World.js) in its own frame standing
// at its centre, joined into one ground. It answers as one World does, in world coordinates (the physics, the game,
// and what is drawn across the maps ask it), sending each question to the map whose square holds the point; and it
// gathers what the game shows of them all (beacons, buildings, roads and tracks, events) into world coordinates.
//
// The maps come in one by one as they are built (the one the trucks start on first): until a map is here its ground
// is the far land, and nobody drives onto it.
//
// Across the maps: a beacon's id is its map's place in the world's list times 100 and its own; a tree or roadside
// thing's key carries its map's id ('kerala:t123', world/World.js's key after the colon); an obstacle's index (what
// treesNear finds, for strike) its map's place times OB_STRIDE and its own.

import { SURFACES, SURFACE } from '../physics/Surfaces.js';
import { World } from './World.js';
import { WINCH_CAP } from './Breakables.js';
import { REGIONS, WORLD, useWorld } from './maps/world.js';
import { gridOf } from './maps/index.js';
import { eventsFor } from '../game/Events.js';
import { racesFor } from '../game/Races.js';
import { modesFor } from '../game/Modes.js';

/**
 * Where the generator puts each map's deep bogs ([x, z, r] in its own frame, in the order of its map.deepBogs), so they
 * can be listed to go to before the map is in (offroad). Kept here, not in the map's definition: that is part of what
 * the world is built from, and a change to it has every player's world built again. test/world.test.mjs checks they
 * agree with what is built.
 */
export const BOG_SPOTS = {
  coast: [[-1819.9, -692.7, 56.5], [-1753.6, -537, 36]], ashwood: [[-193.2, 474.8, 26.8]], borli: [[-144.3, -255.1, 33.7]],
  deccan: [[442.5, -1365.3, 35.9]], forest: [[-237.1, 479.8, 52.4]], ghat: [[-239.8, 112.8, 55.7]], glen: [[-52, 519.7, 33.6]],
  kerala: [[-3.5, 284.9, 47.9]], korlai: [[308.2, -430.8, 41.3]], pass: [[79.3, 568.1, 47]], tableland: [[86.5, -557.6, 48.3]],
  taiga: [[210.5, 226.7, 56.9]], windfarm: [[147.1, -470.5, 41.7]],
  highfell: [[-523.1, 503.9, 36], [-563, 234, 46], [570.1, 207, 30]],
  mudwater: [[147.3, 482.4, 27], [-73.7, 230.4, 32], [-142.3, -276.7, 36], [-164.9, -536.5, 44], [-458.4, -223.3, 62], [-351.2, -584.8, 34], [-622.3, -637.8, 42], [-783.8, -429.8, 48], [-487.6, 523.8, 32], [275.6, -2.9, 40]],
  redledges: [[-57.1, 512.8, 28]],
  maw: [[-471.5, -27.5, 30], [-110.3, 283.7, 38], [776.3, 114.3, 34], [-234.1, -71.7, 52], [-40.6, -71.3, 76], [183.4, -58.7, 62], [-250.7, -223.9, 40], [-40.1, -231.4, 48], [165.6, -219, 52], [-60.7, 65.5, 42], [203.3, 59.8, 46], [-430.5, 728.3, 46], [-622.2, 722.9, 44], [-786.9, 257.7, 36], [-188, -436.3, 32], [-119.4, 828.1, 34]],
  redback: [[-840.5, 192.3, 32], [-141.7, 55.4, 32], [-170.5, 329.2, 13], [70.5, 332, 14], [-472.2, 704.4, 44], [-52, 693.8, 46], [-557.2, -519.3, 36]],
  tailings: [[-283.8, 769.3, 30], [-62, -212.2, 34], [663.9, 19, 30], [-349.9, -76.1, 58], [-540.3, -76.4, 76], [801.3, 61.1, 16], [264, 36, 30], [-61.9, -752.5, 36]],
  kettle: [[-231.5, 29, 60], [-381.2, -131.1, 36]], kaadu: [[-789.8, 559.8, 26], [-237.4, -578.1, 22]],
  slackwater: [[-243.7, 637.4, 30], [-540.8, -400.3, 22]], ngurumo: [[640, 739.6, 34], [-439, 230.2, 20]],
  timberfall: [[-215.1, 180.2, 30], [-718.4, -490, 46], [-430.5, -324.3, 34]],
};

export const OB_STRIDE = 1 << 24;
export const BEACON_STRIDE = 100;
const FAR_FADE = 160;            // m: how far out the far land takes over from a map's own edge

/** The world's bounds (all its maps' squares): { x0, z0, x1, z1 }. */
export function worldBox() {
  const b = { x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity };
  for (const R of REGIONS) {
    const h = gridOf(R.map).half;
    b.x0 = Math.min(b.x0, R.at[0] - h); b.x1 = Math.max(b.x1, R.at[0] + h);
    b.z0 = Math.min(b.z0, R.at[1] - h); b.z1 = Math.max(b.z1, R.at[1] + h);
  }
  return b;
}

const moveXZ = (p, cx, cz) => ({ ...p, x: p.x + cx, z: p.z + cz });
const movePts = (pts, cx, cz) => pts.map(([x, z, ...rest]) => [x + cx, z + cz, ...rest]);

/** An event of a map (game/Events.js, Races.js, Modes.js) moved into the world. */
function moveEvent(e, cx, cz) {
  const out = { ...e, start: moveXZ(e.start, cx, cz), gates: e.gates.map((g) => moveXZ(g, cx, cz)) };
  if (e.line) out.line = movePts(e.line, cx, cz);
  if (e.center) out.center = moveXZ(e.center, cx, cz);
  if (e.hill) out.hill = moveXZ(e.hill, cx, cz);
  return out;
}

/** A map's own races, laid out once (their courses are found on its tracks: a twentieth of a second and more on the biggest). */
const racesOf = (world) => (world.racesHere ||= racesFor(world));

export class OpenWorld {
  /** home: where this driver's truck starts ({ x, z, yaw, name }: world/homes.js), else the start map's own spawn. */
  constructor(def = WORLD, home = null) {
    this.def = def;
    useWorld(def.id);
    this.regions = [];
    this.byId = new Map();
    this.last = null;
    this.box = worldBox();
    // a square round it all (the maps of it are drawn on one)
    const size = Math.max(this.box.x1 - this.box.x0, this.box.z1 - this.box.z0);
    this.mapBox = { x0: (this.box.x0 + this.box.x1 - size) / 2, z0: (this.box.z0 + this.box.z1 - size) / 2, size };
    this.half = size / 2;
    const S = REGIONS.find((R) => R.id === def.start), M = S.map;
    // the air over most of it: the start map's (a map with its own takes over inside it: airAt)
    this.air0 = { fog: M.atmosphere?.fog ?? 0.00038, cover: M.atmosphere?.cover ?? 0.47, sun: 1, sat: 1 };
    this.airOut = { ...this.air0 };
    // where the truck starts: its home, or the start map's own spawn and station
    this.map = {
      ...def, mudTint: M.mudTint, dust: M.dust, snowLine: M.snowLine,
      spawn: home ? { x: home.x, z: home.z, yaw: home.yaw, name: home.name } : moveXZ(M.spawn, ...S.at), station: moveXZ(M.station, ...S.at),
    };
    this.beacons = []; this.landmarks = []; this.data = { trails: [], map: this.map }; this.hubs = [];
    this.obPool = [];
    for (let k = 0; k < 64; k++) this.obPool.push({ x: 0, y: 0, z: 0, r: 0, cap: Infinity, top: 0, u: -1, i: 0, tree: false });
    this.tmpOb = [];
    this.onRegion = [];          // (called with each map as it comes in)
    this.propList = []; this.props = [];
    // the ruts pressed on each map, for its renderers (render/WorldView.js): map id -> chunk keys, or null
    this.skin = {
      takeDirty: () => {
        let out = null;
        for (const r of this.regions) { const d = r.world.skin.takeDirty(); if (d) (out ||= new Map()).set(r.id, d); }
        return out;
      },
    };
  }

  /** The station yard nearest a point, of the maps in: { x, z, yaw, name } (where a truck is towed back to). */
  spawnNear(p) {
    let best = null, bd = Infinity;
    for (const r of this.regions) {
      const M = r.map;
      if (!M.spawn || !M.station) continue;
      const d = Math.hypot(M.station.x + r.cx - p.x, M.station.z + r.cz - p.z);
      if (d < bd) { bd = d; best = { x: M.spawn.x + r.cx, z: M.spawn.z + r.cz, yaw: M.spawn.yaw, name: M.station.name }; }
    }
    return best;
  }

  /** A map's station yard, in the world: { x, z, yaw, name } (null while that map isn't in). */
  spawnOf(id) {
    const r = this.byId.get(id), M = r?.map;
    return M?.spawn && M.station ? { x: M.spawn.x + r.cx, z: M.spawn.z + r.cz, yaw: M.spawn.yaw, name: M.station.name } : null;
  }

  /** Every map's station, in the world, whether its map is in yet or not: { region, name, mapName, x, z }. */
  stations() {
    return REGIONS.filter((R) => R.map.station).map((R) => ({ region: R.id, name: R.map.station.name, mapName: R.map.name, x: R.map.station.x + R.at[0], z: R.map.station.z + R.at[1] }));
  }

  /**
   * The tors on the maps that are in (their rocky hills, world/WorldGen.js): the stacks of jointed blocks on their
   * most prominent crests, bare rock round them. { region, mapName, n (its number on its map), x, z, r }.
   */
  tors() {
    return this.regions.flatMap((r) => (r.world.data.tors || []).map(([x, z, tr], i) => ({ region: r.id, mapName: r.map.name, n: i + 1, x: x + r.cx, z: z + r.cz, r: tr })));
  }

  /**
   * Where to go off-road: the deep bogs (world/WorldGen.js: on a map that is in, where it put them; on one that isn't
   * yet, where it will: BOG_SPOTS), and the places a map marks for it whether it is in
   * yet or not (map.offroad: Kundalika Rocks). { type ('bog', 'rocks'), region, mapName, name, x, z, r, from: [x, z, r]
   * where a truck is set down to go in, facing it }.
   */
  offroad() {
    const out = [];
    const bog = (R, i, x, z, br) => out.push({ type: 'bog', region: R.id, mapName: R.map.name, name: R.map.deepBogs?.[i]?.name || `${R.map.name} bog`,
      x, z, r: br, from: [x, z, br * 1.15] });
    for (const r of this.regions) (r.world.data.deepBogs || []).forEach(([x, z, br], i) => bog(r, i, x + r.cx, z + r.cz, br));
    for (const R of REGIONS) {
      if (this.byId.has(R.id)) continue;
      (BOG_SPOTS[R.id] || []).forEach(([x, z, br], i) => bog(R, i, x + R.at[0], z + R.at[1], br));
    }
    for (const R of REGIONS) {
      for (const p of R.map.offroad || []) out.push({ ...p, region: R.id, mapName: R.map.name, x: p.x + R.at[0], z: p.z + R.at[1], from: p.from && [p.from[0] + R.at[0], p.from[1] + R.at[1], p.from[2]] });
    }
    return out;
  }

  /** The map whose square (x, z) is in, whether it is in yet or not (its definition), or null. */
  regionDefAt(x, z) {
    return REGIONS.find((R) => { const h = gridOf(R.map).half; return Math.abs(x - R.at[0]) <= h && Math.abs(z - R.at[1]) <= h; }) || null;
  }

  /** A map of the world's definition (world/maps/world.js), by id. */
  regionDef(id) { return REGIONS.find((R) => R.id === id); }

  /** How far (m) a point is from the nearest map that is not in yet (its square); Infinity once they all are. */
  unbuiltWithin(x, z) {
    let best = Infinity;
    if (this.complete) return best;
    for (const R of REGIONS) {
      if (this.byId.has(R.id)) continue;
      const h = gridOf(R.map).half;
      best = Math.min(best, Math.hypot(Math.max(0, Math.abs(x - R.at[0]) - h), Math.max(0, Math.abs(z - R.at[1]) - h)));
    }
    return best;
  }

  /** A map built (its generated data, world/WorldGen.js, in its own frame): it joins the world. */
  add(id, data) {
    const R = REGIONS.find((q) => q.id === id), index = REGIONS.indexOf(R), [cx, cz] = R.at;
    const world = data instanceof World ? data : new World(data);
    if (this.wet || this.pond) world.setWet(this.wet, this.pond);
    for (const e of racesOf(world)) world.firm(e.start.x, e.start.z);   // (before it is drawn: the ground looks as it drives)
    const region = { id, index, cx, cz, half: world.half, world, map: world.map };
    this.regions.push(region);
    this.regions.sort((a, b) => a.index - b.index);
    this.byId.set(id, region);
    this.beacons.push(...world.beacons.map((b) => ({ ...moveXZ(b, cx, cz), id: index * BEACON_STRIDE + b.id, local: b.id, region: id })));
    this.landmarks.push(...world.landmarks.map((L) => ({ ...moveXZ(L, cx, cz), region: id })));
    this.data.trails.push(...(world.data.trails || []).map((t) => ({ ...t, points: movePts(t.points, cx, cz), region: id })));
    this.boulderList = null;
    if (this.propList.length) this.setProps(this.propList);
    if (this.boardList?.length) this.setBoards(this.boardList);
    if (world.map.station) this.hubs.push({ x: world.map.station.x + cx, z: world.map.station.z + cz, r: 90 });
    for (const fn of this.onRegion) fn(region);
    return region;
  }

  /** The map whose square holds (x, z) (on a seam, either), or null. */
  regionAt(x, z) {
    const r = this.last;
    if (r && Math.abs(x - r.cx) <= r.half && Math.abs(z - r.cz) <= r.half) return r;
    for (const q of this.regions) if (Math.abs(x - q.cx) <= q.half && Math.abs(z - q.cz) <= q.half) return (this.last = q);
    return null;
  }

  /** Is every map built? */
  /** All in (missing: those that could not be built, which are not waited for). */
  get complete() { return this.regions.length + (this.missing || 0) >= REGIONS.length; }
  /** Every map of the world, in yet or not: [{ id, map, cx, cz, half }]. */
  maps() { return REGIONS.map((R) => ({ id: R.id, map: R.map, cx: R.at[0], cz: R.at[1], half: gridOf(R.map).half })); }
  /** How many maps the world has in all. */
  get total() { return REGIONS.length; }

  // ---------------------------------------------------------------- the ground
  terrain(x, z) { const r = this.regionAt(x, z); return r ? r.world.terrain(x - r.cx, z - r.cz) : this.farHeight(x, z); }
  height(x, z) { const r = this.regionAt(x, z); return r ? r.world.height(x - r.cx, z - r.cz) : this.farHeight(x, z); }
  surfaceId(x, z) { const r = this.regionAt(x, z); return r ? r.world.surfaceId(x - r.cx, z - r.cz) : SURFACE.ROCK; }
  surfaceAt(x, z) { const r = this.regionAt(x, z); return r ? r.world.surfaceAt(x - r.cx, z - r.cz) : SURFACES[SURFACE.ROCK]; }
  water(x, z) { const r = this.regionAt(x, z); return r ? r.world.water(x - r.cx, z - r.cz) : -Infinity; }
  flow(x, z, out) { const r = this.regionAt(x, z); if (r) return r.world.flow(x - r.cx, z - r.cz, out); out.x = 0; out.z = 0; return 0; }
  /** The tide on every map that has one, at `level` m about the mean, its clock at `clock` s (world/Tide.js). */
  setTide(level, clock) { this.tide = level; for (const r of this.regions) r.world.setTide(level, clock); }
  setFlood(k) { this.flood = k; for (const r of this.regions) r.world.setFlood(k); }
  setClock(t) { this.clock = t; for (const r of this.regions) r.world.setClock(t); }
  /** The haul trucks of the map at (x, z), and where its middle is: { H, cx, cz }, or null. */
  haulersAt(x, z) { const r = this.regionAt(x, z), H = r?.world.haulers; return H ? { H, cx: r.cx, cz: r.cz } : null; }
  lavaAt(x, z) { const r = this.regionAt(x, z); return r ? r.world.lavaAt(x - r.cx, z - r.cz) : 1e9; }
  runAt(x, z, out) { const r = this.regionAt(x, z); if (r) return r.world.runAt(x - r.cx, z - r.cz, out); out.x = 0; out.z = 0; return 0; }
  altitudeAt(x, z, y) { const r = this.regionAt(x, z); return r ? r.world.altitudeAt(x, z, y) : 0; }
  /** How wet the ground is, and how full the ruts, over every map (World.js setWet); the maps added after take it too. */
  setWet(wet, pond = 0) { this.wet = wet; this.pond = pond; for (const r of this.regions) r.world.setWet(wet, pond); }
  holeWater(x, z) { const r = this.regionAt(x, z); return r ? r.world.holeWater(x - r.cx, z - r.cz) : -Infinity; }
  rainWater(x, z) { const r = this.regionAt(x, z); return r ? r.world.rainWater(x - r.cx, z - r.cz) : -Infinity; }
  waterSurface(x, z) { const r = this.regionAt(x, z); return r ? r.world.waterSurface(x - r.cx, z - r.cz) : -Infinity; }
  boulderTop(x, z) { const r = this.regionAt(x, z); return r ? r.world.boulderTop(x - r.cx, z - r.cz) : -Infinity; }
  maxSinkAt(x, z) { const r = this.regionAt(x, z); return r ? r.world.maxSinkAt(x - r.cx, z - r.cz) : 0; }
  softness(x, z) { const r = this.regionAt(x, z); return r ? r.world.softness(x - r.cx, z - r.cz) : 1; }
  deform(x, z, fx, fz, hw, hl, press, dig, side = 0) { const r = this.regionAt(x, z); return r ? r.world.deform(x - r.cx, z - r.cz, fx, fz, hw, hl, press, dig, side) : 0; }
  fill(x, z, r, up) { const rg = this.regionAt(x, z); rg?.world.fill(x - rg.cx, z - rg.cz, r, up); }
  give(x, z) { const r = this.regionAt(x, z); return r ? r.world.give(x - r.cx, z - r.cz) : 0; }
  shove(x, z, fx, fz, hw, r, deep, k, side = 0) { const rg = this.regionAt(x, z); rg?.world.shove(x - rg.cx, z - rg.cz, fx, fz, hw, r, deep, k, side); }
  /** Soft mud closing over its ruts on every map (World.js settle), over dt s; keep: the trucks near by ([{ x, z }]). */
  settle(dt, keep = []) {
    let n = 0;
    for (const r of this.regions) if (r.world.deformGrid.fresh.size || r.world.skin.fresh.size) n += r.world.settle(dt, keep.map((p) => ({ x: p.x - r.cx, z: p.z - r.cz })));
    return n;
  }
  rutsAcross(x, z, ax, az, n, step, out) { const r = this.regionAt(x, z); return r ? r.world.rutsAcross(x - r.cx, z - r.cz, ax, az, n, step, out) : out.fill(0); }

  /**
   * The land beyond the maps: the nearest map's own far land (each map's landform carried on past its edge), lifted
   * or lowered near its edge to meet the ground drawn there; between two maps' far lands, a blend, each weighted as
   * the inverse square of how far off its square is, so at a map's edge the land is that map's own and nothing steps
   * there (a blend that gave a map 200 m off nearly the weight of the one at hand stood the far land metres above or
   * below a map's edge, and as the far land isn't drawn over a map, a gap showed under it). Maps much further off than
   * the nearest fade out of it smoothly.
   */
  farHeight(x, z) {
    const n = this.regions.length;
    if (this.farD?.length !== n) { this.farD = new Float64Array(n); this.farW = new Float64Array(n); }
    const D = this.farD, Wt = this.farW;
    let dmin = Infinity;
    for (let i = 0; i < n; i++) {
      const r = this.regions[i], ex = Math.max(0, Math.abs(x - r.cx) - r.half), ez = Math.max(0, Math.abs(z - r.cz) - r.half);
      D[i] = Math.sqrt(ex * ex + ez * ez); if (D[i] < dmin) dmin = D[i];
    }
    let wmax = 0;
    for (let i = 0; i < n; i++) {
      const d = D[i], t = Math.min(1, Math.max(0, (d - dmin - 1500) / 1500));
      Wt[i] = (1 - t * t * (3 - 2 * t)) / (1 + d * d); if (Wt[i] > wmax) wmax = Wt[i];
    }
    // (a map whose weight is under a ten-thousandth of the nearest's adds nothing to see: left out, faded out over
    // a decade of weight so the land doesn't step where it drops out; and a map's own edge matters only within a
    // kilometre or so of it, FAR_FADE)
    let h = 0, wsum = 0;
    for (let i = 0; i < n; i++) {
      const q = Wt[i] / wmax, k = q >= 1e-3 ? 1 : q <= 1e-4 ? 0 : (q - 1e-4) / 9e-4;
      if (k <= 0) continue;
      const r = this.regions[i], d = D[i], w = Wt[i] * k * k * (3 - 2 * k);
      const lx = x - r.cx, lz = z - r.cz, W = r.world, fade = Math.exp(-d / FAR_FADE);
      let f = W.farHeight(lx, lz);
      if (fade > 1e-3) { const ox = Math.max(-r.half, Math.min(r.half, lx)), oz = Math.max(-r.half, Math.min(r.half, lz)); f += (W.terrain(ox, oz) - W.farHeight(ox, oz)) * fade; }
      h += f * w; wsum += w;
    }
    return wsum > 0 ? h / wsum : 0;
  }

  /**
   * The air at (x, z): the world's own, or inside a map with its own (map.air: the taiga's fog, overcast and flat
   * light) that map's, coming on from a hundred metres outside its edge to `fade` metres in. (One object, reused.)
   */
  airAt(x, z) {
    const a = this.airOut, b = this.air0;
    a.fog = b.fog; a.cover = b.cover; a.sun = b.sun; a.sat = b.sat;
    for (const r of this.regions) {
      const m = r.world.map.air;
      if (!m) continue;
      const inside = r.half - Math.max(Math.abs(x - r.cx), Math.abs(z - r.cz)), t = Math.min(1, Math.max(0, (inside + 100) / (m.fade + 100)));
      const k = t * t * (3 - 2 * t);
      if (k <= 0) continue;
      a.fog += (m.fog - a.fog) * k; a.cover += (m.cover - a.cover) * k; a.sun += (m.sun - a.sun) * k; a.sat += (m.sat - a.sat) * k;
    }
    return a;
  }

  /**
   * The colour of the open land past the maps at (x, z), into out: the green it was given there, turned towards the
   * colour of the maps nearest it that say what their country is (map.farLand: [r, g, b], linear). A map whose own ground
   * goes on past its edge (map.farGround) colours it as it does its own there (map.tint), at height h: no line between. One that is of two countries
   * says where the other lies, past its edge too (map.farPart: { at(x, z): how much of it, 0 to 1, color }): behind a desert stood green hills.
   */
  farLand(x, z, out, h = 0) {
    let sum = 0, a = 0, b = 0, c = 0, k = 0; const was = this.farC ||= [0, 0, 0];
    for (const r of this.regions) {
      const M = r.world.map; let L = M.farLand; const P = M.farPart, d = P ? P.at(x - r.cx, z - r.cz) : 0;
      if (d > 0) { for (let i = 0; i < 3; i++) was[i] = out[i] + (P.color[i] - out[i]) * d; L = was; }
      if (M.farGround && M.tint) { was[0] = out[0]; was[1] = out[1]; was[2] = out[2]; M.tint(x - r.cx, z - r.cz, M.farGround.low, h, was); L = was; }
      const ex = Math.max(0, Math.abs(x - r.cx) - r.half), ez = Math.max(0, Math.abs(z - r.cz) - r.half), w = 1 / (4e4 + ex * ex + ez * ez);
      sum += w;
      if (L) { a += L[0] * w; b += L[1] * w; c += L[2] * w; k += w; }
    }
    if (k > 0) { out[0] += (a / k - out[0]) * k / sum; out[1] += (b / k - out[1]) * k / sum; out[2] += (c / k - out[2]) * k / sum; }
    return out;
  }

  /** How wooded the far land is at (x, z) (0 to 1): the nearest maps' (their farWoods), weighted as farHeight. */
  farWoods(x, z) {
    if (this.woodD?.length !== this.regions.length) this.woodD = new Float64Array(this.regions.length);
    const D = this.woodD;
    let dmin = Infinity;
    for (let i = 0; i < this.regions.length; i++) {
      const r = this.regions[i], ex = Math.max(0, Math.abs(x - r.cx) - r.half), ez = Math.max(0, Math.abs(z - r.cz) - r.half);
      D[i] = Math.sqrt(ex * ex + ez * ez); if (D[i] < dmin) dmin = D[i];
    }
    let s = 0, wsum = 0;
    for (let i = 0; i < this.regions.length; i++) {
      const t = Math.min(1, Math.max(0, (D[i] - dmin - 1500) / 1500)), w = (1 - t * t * (3 - 2 * t)) / (1 + D[i] * D[i]);
      const M = this.regions[i].world.map, P = M.farPart; s += (M.farWoods ?? 0.65) * (P ? 1 - P.at(x - this.regions[i].cx, z - this.regions[i].cz) : 1) * w; wsum += w;
    }
    return wsum > 0 ? s / wsum : 0.65;
  }

  /** Inside the world (a margin m clear of its outer edges; a seam between two maps is no edge). */
  inBounds(x, z, margin = 0) {
    return !!(this.regionAt(x - margin, z - margin) && this.regionAt(x + margin, z - margin) && this.regionAt(x - margin, z + margin) && this.regionAt(x + margin, z + margin) && this.regionAt(x, z));
  }

  // ---------------------------------------------------------------- what stands on it
  /** Barriers and walls within r of (x, z) (world/Highway.js): the map's they are on. */
  wallsNear(x, z, r, fn) { const R = this.regionAt(x, z); if (R?.world.walls) R.world.walls.near(x - R.cx, z - R.cz, r, R.cx || R.cz ? (a, b, c, d, ...q) => fn(a + R.cx, b + R.cz, c + R.cx, d + R.cz, ...q) : fn); }

  /** Trunks and posts within r of (x, z), from every map they may be in (reuses its result objects, as World's). */
  treesNear(x, z, rad, out) {
    out.length = 0;
    for (const r of this.regions) {
      const lx = x - r.cx, lz = z - r.cz;
      if (Math.abs(lx) > r.half + rad + 8 || Math.abs(lz) > r.half + rad + 8) continue;
      for (const o of r.world.treesNear(lx, lz, rad, this.tmpOb)) {
        if (out.length >= this.obPool.length) break;
        const p = this.obPool[out.length];
        p.x = o.x + r.cx; p.y = o.y; p.z = o.z + r.cz; p.r = o.r; p.cap = o.cap; p.top = o.top; p.u = o.u; p.tree = o.tree;
        p.i = r.index * OB_STRIDE + o.i;
        out.push(p);
      }
    }
    return out;
  }

  strike(i, moment, vx, vz) {
    const r = this.regions.find((q) => q.index === Math.floor(i / OB_STRIDE));
    return r ? r.world.strike(i % OB_STRIDE, moment, vx, vz) : false;
  }

  /** Nearest tree within reach (for the winch), as World.nearestTree. */
  nearestTree(x, z, maxDist, filter = null) {
    let best = null, bd = Infinity;
    for (const t of this.treesNear(x, z, maxDist, [])) {
      if (!t.tree || t.cap < WINCH_CAP) continue;
      if (filter && !filter(t)) continue;
      const d = Math.hypot(t.x - x, t.z - z);
      if (d < bd) { bd = d; best = { ...t }; }
    }
    return best;
  }

  /** Break by key ('kerala:t123'; a friend's break, or the room's list when joining). */
  breakKey(key, dx = 0, dz = 1, v = 0, quiet = false) {
    const m = /^([a-z]{1,10}):(.+)$/.exec(String(key)), r = m && this.byId.get(m[1]);
    return r ? r.world.breakKey(m[2], dx, dz, v, quiet) : false;
  }

  brokenKeys() { return this.regions.flatMap((r) => r.world.brokenKeys().map((k) => `${r.id}:${k}`)); }

  /** A custom layout's props (game/Props.js), each on the map it stands on (they replace any there were). */
  setProps(list) {
    this.propList = list || [];
    for (const r of this.regions) {
      r.world.setProps(this.propList.filter((p) => Math.abs(p.x - r.cx) <= r.half && Math.abs(p.z - r.cz) <= r.half).map((p) => ({ ...p, x: p.x - r.cx, z: p.z - r.cz })));
    }
    this.props = this.regions.flatMap((r) => r.world.props.map((p) => ({ ...p, x: p.x + r.cx, z: p.z + r.cz })));
  }

  /** The recovery boards a truck has laid (game/Boards.js, in the world): each on the maps it lies on. */
  setBoards(list) {
    this.boardList = list || [];
    for (const r of this.regions) {
      r.world.setBoards(this.boardList.filter((b) => Math.abs(b.x - r.cx) <= r.half + 2 && Math.abs(b.z - r.cz) <= r.half + 2)
        .map((b) => ({ ...b, x0: b.x0 - r.cx, z0: b.z0 - r.cz, x: b.x - r.cx, z: b.z - r.cz })));
    }
  }

  // ---------------------------------------------------------------- events
  /**
   * Every map's events, races and party modes (game/Events.js, Races.js, Modes.js), moved into the world (each map's
   * party modes its own: 'elimination-kerala').
   */
  eventsOf(region) {
    const W = region.world, list = [...eventsFor(W), ...racesOf(W), ...modesFor(W)];
    return list.map((e) => {
      const out = moveEvent(e, region.cx, region.cz);
      if (e.mode) { out.id = `${e.id}-${region.id}`; out.name = `${e.name} · ${region.map.short || region.map.name}`; }
      out.region = region.id;
      return out;
    });
  }

  /**
   * The world's own races, across its maps (world/maps/world.js WORLD.races): once every map is in (their courses
   * run over all of them).
   */
  worldEvents() {
    if (!this.complete) return [];
    const W = { map: { races: this.def.races || [] }, data: { trails: this.data.trails }, hubs: this.hubs, sheer: Math.max(0, ...this.maps().map((m) => m.map.sheer || 0)), terrain: (x, z) => this.terrain(x, z) };
    return racesFor(W).map((e) => ({ ...e, region: null, world: true }));
  }

  events() { return [...this.regions.flatMap((r) => this.eventsOf(r)), ...this.worldEvents()]; }

  /** The boulders of every map, in the world (for the start grids: game/Events.js gridFor). */
  get boulders() {
    return (this.boulderList ||= this.regions.flatMap((r) => r.world.boulders.map((b) => ({ x: b.x + r.cx, z: b.z + r.cz, rx: b.rx, rz: b.rz }))));
  }
}
