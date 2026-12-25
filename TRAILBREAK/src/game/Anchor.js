// A ground anchor for the winch where there's no tree in reach: the spare wheel buried as a deadman, flat in a trench
// dug across the line, the strap round it and out through a slot cut toward the truck. What holds it is the soil in
// front of it, pushed up and out in a wedge (its passive resistance, as Rankine has it for a wall pushed into earth:
// half gamma Kp H squared, and twice c root Kp H for the soil's cohesion, Kp = tan squared of 45 degrees and half its
// friction angle), over the face the wheel turns to the line: as wide as the wheel is across, as tall as its tread, its
// bottom 0.76 m down (30 in, as the field pull tests buried theirs). A short anchor drags more soil than its own width
// with it, the wedges at its ends: half as much again (a shape factor of 1.5, fitted to those tests: a stock spare in
// sand 30 in down held about half what a purpose-made deadman did, some 2,300 to 2,400 lb, 10.5 kN; in firm earth a
// buried spare holds 3,000 to 5,000 lb). So it holds best in firm earth, less in loose dry sand (no cohesion), little
// in soft mud (a very soft clay: the softer, the less), and not at all where there's rock, tarmac or water over the
// ground to dig in. Pulled harder than that it ploughs toward the truck, held back by the disturbed soil at 86% of it
// (the tests' sustained against their peak), and once it has ploughed out of its trench it's out of the ground
// (physics/Vehicle.js winchStep). Pure logic: runs in Node for the tests.
import { SURFACE, SURFACES } from '../physics/Surfaces.js';
import { WINCH_CAP } from '../world/Breakables.js';

/** How deep the bottom of the buried spare is (m). */
export const BURY = 0.76;
/** The soil wedges at a short anchor's ends: its hold half as much again as its face's alone. */
const SHAPE = 1.5;
/** How far it ploughs (m) before it's out of its trench. */
export const PLOUGH_OUT = 0.6;
/** The disturbed soil's hold, ploughing, against the undisturbed's. */
export const SUSTAIN = 0.86;

// the soils it can be dug into: unit weight (kN/m3), friction angle (degrees), cohesion (kPa); typical values: sand
// loose and dry, gravel, earth a firm sandy clay (the laterite and the forest floor under grass, tea and dirt), mud a
// very soft clay (its undrained strength, no friction to count on), snow settled
const SOIL = {
  [SURFACE.DIRT]: { g: 18, phi: 28, c: 10 },
  [SURFACE.GRASS]: { g: 18, phi: 28, c: 10 },
  [SURFACE.TEA]: { g: 17, phi: 28, c: 8 },
  [SURFACE.GRAVEL]: { g: 18, phi: 38, c: 0 },
  [SURFACE.SAND]: { g: 16, phi: 32, c: 0 },
  [SURFACE.MUD]: { g: 16, phi: 0, c: 12 },
  [SURFACE.SNOW]: { g: 4, phi: 20, c: 2 },
};

// (what it's dug into, in words)
const SOIL_NAME = { [SURFACE.DIRT]: 'earth', [SURFACE.GRASS]: 'earth under the turf', [SURFACE.TEA]: 'garden soil' };

/**
 * How hard (N) a spare wheel buried at a spot holds: its soil (a surface id), the wheel's size (d across, w its tread),
 * how soft the ground is there (World.js softness: a map's deep mud, a bog) and how wet (0 dry to 1 wet through: mud
 * softer, damp sand's grains bound by the water, earth weaker). null where it can't be dug in.
 */
export function anchorHold(surfaceId, { d = 0.8, w = 0.27, softness = 1, wet = 0 } = {}) {
  const s = SOIL[surfaceId];
  if (!s) return null;
  let c = s.c;
  if (surfaceId === SURFACE.MUD) c /= Math.max(1, softness) * (1 + 0.25 * wet);
  else if (surfaceId === SURFACE.SAND) c += 3 * wet;
  else c *= 1 - 0.4 * wet;
  const Kp = Math.tan(Math.PI / 4 + s.phi * Math.PI / 360) ** 2, Hb = BURY, Ht = BURY - Math.min(w, BURY);
  const perM = 0.5 * s.g * Kp * (Hb * Hb - Ht * Ht) + 2 * c * Math.sqrt(Kp) * (Hb - Ht);
  return 1000 * SHAPE * d * perM;
}

/**
 * Where to bury it: straight out ahead of the fairlead (fx, fz along dir), within the winch's reach, on the firmest
 * ground there (walking the line out to it), the farther of two as good. null if there's nowhere to dig. ground: the
 * world (surfaceId, softness, height, terrain, water, boulderTop); tyre: the truck's ({ radius, width }).
 */
export function pickAnchor(ground, fx, fz, dx, dz, reach, tyre = {}, wet = 0) {
  const l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
  let best = null;
  for (let s = 6; s <= reach - 1.5; s += 1.5) {
    const x = fx + ux * s, z = fz + uz * s, h = ground.terrain ? ground.terrain(x, z) : ground.height(x, z);
    if (ground.water && ground.water(x, z) > h - 0.05) continue;                      // under water
    if (ground.boulderTop && ground.boulderTop(x, z) > h + 0.05) continue;            // a boulder
    const id = ground.surfaceId ? ground.surfaceId(x, z) : ground.surfaceAt(x, z).id;
    const hold = anchorHold(id, { d: 2 * (tyre.radius || 0.4), w: tyre.width || 0.27, softness: ground.softness ? ground.softness(x, z) : 1, wet });
    if (hold === null) continue;
    if (!best || hold >= best.hold * 0.97) best = { x, z, y: ground.height(x, z), hold, dist: s, surface: id, name: SOIL_NAME[id] || SURFACES[id].name };
  }
  return best;
}

/** How good a thing to hook is, less being better: how far to the side of where the bumper points it is, and how far from a good
 * line's length ahead (15 m); beside the bumper there is nothing to reel in. */
const pullOf = (along, across) => across + Math.abs(along - 15) * 0.3 + Math.max(0, 6 - along) * 2;

/**
 * The tree to hook, from the fairlead (fx, fz) with the bumper pointing along (dx, dz): one that holds the pull (WINCH_CAP), within
 * reach and 70 degrees, that draws the truck the way it points and has some line to reel in. A trunk at the bumper's corner or
 * well off to the side only drags it off its track. null if there is none.
 */
export function pickTree(world, fx, fz, dx, dz, reach) {
  const l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, near = [], seen = new Set(), S = 9;
  let best = null;
  // (looked for a patch at a time: thick woods have more trunks in the winch's whole reach than treesNear gives at once)
  for (let a = 0; a <= reach; a += S) for (let c = -Math.ceil(reach / S) * S; c <= reach; c += S) {
    if (Math.hypot(Math.max(0, a - S), Math.max(0, Math.abs(c) - S)) > reach) continue;
    for (const t of world.treesNear(fx + ux * a + uz * c, fz + uz * a - ux * c, S * 0.75, near)) {
      if (!t.tree || t.cap < WINCH_CAP || seen.has(t.i)) continue;
      seen.add(t.i);
      const x = t.x - fx, z = t.z - fz, d = Math.hypot(x, z), along = x * ux + z * uz;
      if (d < 1 || d > reach - 1 || along < 0.35 * d) continue;
      const cost = pullOf(along, Math.abs(x * uz - z * ux));
      if (!best || cost < best.cost) best = { x: t.x, y: t.y, z: t.z, dist: d, along, cost };
    }
  }
  return best;
}

/**
 * What the winch hooks with nobody else's truck in reach: { tree } or { dig } (pickAnchor's), or null. The tree, unless the best
 * one stands more than 50 degrees off the bumper or right beside it and the spare dug in straight ahead holds the truck (mass, kg).
 */
export function pickHook(world, fx, fz, dx, dz, reach, tyre = {}, wet = 0, mass = 2000) {
  const tree = pickTree(world, fx, fz, dx, dz, reach);
  if (tree && tree.along > 0.64 * tree.dist && tree.along > 4) return { tree };
  const dig = pickAnchor(world, fx, fz, dx, dz, reach, tyre, wet);
  return dig && (!tree || dig.hold > 1.1 * mass * 9.81) ? { dig } : tree ? { tree } : null;
}
