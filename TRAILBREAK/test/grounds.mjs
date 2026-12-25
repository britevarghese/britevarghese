// Synthetic grounds for the physics tests: the same interface the game world provides (height, surfaceAt,
// optional deform / water / treesNear).
import { SURFACES, SURFACE, WET_SURFACES, WET_MUD } from '../src/physics/Surfaces.js';
import { DeformGrid } from '../src/world/Deform.js';
import { WornTracks, wearOf } from '../src/world/Worn.js';
import { boardsTop } from '../src/game/Boards.js';
import { RouteGraph } from '../src/game/Route.js';
import { gridFor } from '../src/game/Events.js';

export function flat(surface = SURFACE.DIRT, h = 0) {
  return { height: () => h, surfaceAt: () => SURFACES[surface] };
}

/** A plane rising toward +z (uphill) at `deg` degrees; with `side`, rising toward +x instead. */
export function slope(deg, surface = SURFACE.DIRT, side = false) {
  const t = Math.tan(deg * Math.PI / 180);
  return {
    height: (x, z) => (side ? x : z) * t,
    surfaceAt: () => SURFACES[surface],
  };
}

// the ruts pressed into a grid at the points across a tyre (world/World.js rutsAcross)
const across = (grid) => (x, z, ax, az, n, step, out) => {
  for (let k = -n; k <= n; k++) out[k + n] = grid.get(x + ax * k * step, z + az * k * step);
  return out;
};

/** Soft ground that keeps ruts (or firm ground a spinning tyre digs into); softness: a map's deep mud (world/World.js
 * softness), so much softer than its kind; wet: wet through with rain (World.js setWet). */
export function soft(surface = SURFACE.MUD, h = 0, softness = 1, wet = false) {
  const grid = new DeformGrid();
  const s = (wet ? WET_SURFACES : SURFACES)[surface];
  if (wet && surface === SURFACE.MUD) softness *= WET_MUD;
  return {
    grid,
    height: (x, z) => h - grid.get(x, z),
    surfaceAt: () => s,
    softness: () => softness,
    deform: (x, z, fx, fz, hw, hl, press, dig) => grid.stamp(x, z, fx, fz, hw, hl, press, dig, () => Math.max(s.maxSink * Math.sqrt(softness), s.loose || 0)),
    shove: (x, z, fx, fz, hw, r, deep, part) => grid.shove(x, z, fx, fz, hw, r, deep, part, () => Math.max(s.maxSink * Math.sqrt(softness), s.loose || 0)),
    fill: (x, z, r, up) => grid.fill(x, z, r, up),
    rutsAcross: across(grid),
  };
}

/** Soft ground that keeps ruts, rising toward +z at `deg` degrees. */
export function softSlope(deg, surface = SURFACE.SAND) {
  const grid = new DeformGrid();
  const s = SURFACES[surface], t = Math.tan(deg * Math.PI / 180);
  return {
    grid,
    height: (x, z) => z * t - grid.get(x, z),
    surfaceAt: () => s,
    deform: (x, z, fx, fz, hw, hl, press, dig) => grid.stamp(x, z, fx, fz, hw, hl, press, dig, () => Math.max(s.maxSink, s.loose || 0)),
    shove: (x, z, fx, fz, hw, r, deep, part) => grid.shove(x, z, fx, fz, hw, r, deep, part, () => Math.max(s.maxSink, s.loose || 0)),
    rutsAcross: across(grid),
  };
}

/** A worn track down z on firm ground: its two ruts (world/Worn.js), `depth` deep, either side of x = 0. */
export function worn(depth, surface = SURFACE.DIRT) {
  const s = SURFACES[surface];
  return {
    height: (x) => -WornTracks.profile(x, depth),
    surfaceAt: () => s,
    rutsAcross: (x, z, ax, az, n, step, out) => {
      for (let k = -n; k <= n; k++) out[k + n] = WornTracks.profile(x + ax * k * step, depth);
      return out;
    },
  };
}

/** A slope with pits (holes) at the given [x0, z0, x1, z1] rectangles. */
export function slopeWithPits(deg, pits, depth = 0.8, surface = SURFACE.DIRT) {
  const t = Math.tan(deg * Math.PI / 180);
  return {
    height: (x, z) => {
      let h = z * t;
      for (const [x0, z0, x1, z1] of pits) if (x >= x0 && x <= x1 && z >= z0 && z <= z1) return h - depth;
      return h;
    },
    surfaceAt: () => SURFACES[surface],
  };
}

/** Flat ground with a step (ledge) of height h starting at z = z0. */
export function ledge(z0, h, surface = SURFACE.ROCK) {
  return { height: (x, z) => (z >= z0 ? h : 0), surfaceAt: () => SURFACES[surface] };
}

/** A slope with ice on the given [x0, z0, x1, z1] rectangles (split friction). */
export function slopeWithIce(deg, patches, surface = SURFACE.DIRT) {
  const t = Math.tan(deg * Math.PI / 180);
  return {
    height: (x, z) => z * t,
    surfaceAt: (x, z) => {
      for (const [x0, z0, x1, z1] of patches) if (x >= x0 && x <= x1 && z >= z0 && z <= z1) return SURFACES[SURFACE.ICE];
      return SURFACES[surface];
    },
  };
}

/** Flat ground with a block of rock (x0..x1, z0..z1, h high) on it: a boulder between the wheels. */
export function block(x0, x1, z0, z1, h, surface = SURFACE.DIRT) {
  return {
    height: (x, z) => (x >= x0 && x <= x1 && z >= z0 && z <= z1 ? h : 0),
    surfaceAt: (x, z) => SURFACES[x >= x0 && x <= x1 && z >= z0 && z <= z1 ? SURFACE.ROCK : surface],
  };
}

/** Any ground under water at `level` (water(x, z) as the game world gives it). */
export function flooded(ground, level) {
  return { ...ground, water: () => level };
}

/**
 * A rough track (world/Worn.js rough: an old logging trail) straight down z through x = 0, worn into `surface`; rain:
 * with the rain standing in its holes (holeWater, as the game world gives it).
 */
export function rough(surface = SURFACE.DIRT, roughness = 1, rain = false) {
  const s = SURFACES[surface], wearAt = () => wearOf(surface);
  const G = new WornTracks({ trails: [{ name: 'rough', kind: 'trail', rough: roughness, points: [[0, -40], [0, 200], [0, 440]] }] }, 1000);
  const g = {
    worn: G,
    height: (x, z) => -G.depth(x, z, wearAt),
    surfaceAt: () => s,
    rutsAcross: (x, z, ax, az, n, step, out) => G.across(x, z, ax, az, n, step, out.fill(0), wearAt),
  };
  if (rain) g.holeWater = (x, z) => { const d = G.holeWater(x, z, wearAt); return d > 0 ? g.height(x, z) + d : -Infinity; };
  return g;
}

/**
 * Soft mud that keeps ruts, `soft` times as soft as its kind within `half` m of z = 0 and `out` times past it (a bog's
 * heart and its firmer edge), with recovery boards on it as the game's world has them (world/World.js: over a board,
 * its top, the mud under it dug out; and firm, gripping going: game/Boards.js).
 */
export function bogPatch(soft = 4, out = 1.2, half = 3) {
  const grid = new DeformGrid(), s = SURFACES[SURFACE.MUD], k = (x, z) => (Math.abs(z) < half ? soft : out);
  const g = {
    grid, boards: [],
    height: (x, z) => { const t = boardsTop(g.boards, x, z); return t > -Infinity ? t : -grid.get(x, z); },
    surfaceAt: (x, z) => (boardsTop(g.boards, x, z) > -Infinity ? SURFACES[SURFACE.ROAD] : s),
    softness: k,
    deform: (x, z, fx, fz, hw, hl, press, dig) => grid.stamp(x, z, fx, fz, hw, hl, press, dig, (px, pz) => Math.max(s.maxSink * Math.sqrt(k(px, pz)), s.loose || 0)),
    shove: (x, z, fx, fz, hw, r, deep, part) => grid.shove(x, z, fx, fz, hw, r, deep, part, (px, pz) => Math.max(s.maxSink * Math.sqrt(k(px, pz)), s.loose || 0)),
    rutsAcross: across(grid),
  };
  return g;
}

/**
 * What is wrong with the King of the Hill starts of an open world (world/OpenWorld.js), all four trucks': off the tracks, on a slope, or facing away
 * from the way to the hill, as the game's satnav has it: over the edge, on a mountain track, before the truck has turned.
 */
export function hillFaults(O) {
  const G = new RouteGraph(O.data.trails, { hubs: O.hubs, sheer: Math.max(0, ...O.maps().map((m) => m.map.sheer || 0)) });
  const bad = [], tracks = O.data.trails.flatMap((t) => t.points.map((q) => [q.x ?? q[0], q.z ?? q[1]]));
  for (const e of O.events()) {
    if (!e.mode || !e.hill) continue;
    const grid = gridFor(O, e), { x, z } = grid[0];
    // (all four of its places: the first is where whoever drives alone starts)
    grid.forEach((g, k) => {
      const off = Math.min(...tracks.map(([a, b]) => Math.hypot(a - g.x, b - g.z))), slope = Math.abs(O.terrain(g.x + 2 * Math.sin(g.yaw), g.z + 2 * Math.cos(g.yaw)) - O.terrain(g.x - 2 * Math.sin(g.yaw), g.z - 2 * Math.cos(g.yaw))) / 4;
      if (off > 5) bad.push(`${e.id}: place ${k + 1} is ${off.toFixed(0)} m off the tracks`);
      if (slope > 0.4) bad.push(`${e.id}: place ${k + 1} is on a slope of ${slope.toFixed(2)}`);
      if (k && Math.hypot(g.x - x, g.z - z) > 60) bad.push(`${e.id}: place ${k + 1} is ${Math.hypot(g.x - x, g.z - z).toFixed(0)} m from the first`);
    });
    const R = G.route(x, z, e.hill.x, e.hill.z), P = R.points, off = (g, to) => Math.abs(((Math.atan2(to[0] - g.x, to[1] - g.z) - g.yaw) * 180 / Math.PI + 540) % 360 - 180);
    let i = 1, s = 0;
    while (i < P.length - 1 && s < 14) { s += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); i++; }
    if (off(grid[0], P[i]) > 35) bad.push(`${e.id}: faces ${off(grid[0], P[i]).toFixed(0)} degrees off its way`);
    if (R.length > 700 && e.par.gold <= 100) bad.push(`${e.id}: ${R.length.toFixed(0)} m from its hill`);
  }
  return bad;
}
