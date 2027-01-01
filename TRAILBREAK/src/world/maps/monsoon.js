// The monsoon country (world/maps/ultra.js): what its three maps share. Hill forest in the rains, where the hardest
// off-road events there are are held: clay that never dries, red on the hills and black in the bottoms, tracks worn
// into trenches, water standing or running in every one of them. Its trees are Kerala's, with dead trunks standing in
// the swamps and the slides; the ways through its mud have trunks beside them near enough to winch from.
import { SURFACE } from '../../physics/Surfaces.js';
import { COAST } from './coast.js';
import { TROPIC, tropic, plant } from './country.js';
import { WILD, nearTo, clamp, hyp, vnoise } from './wildland.js';

/** Its dead trunks (render/Vegetation.js monsoon: after Kerala's six kinds). */
export const SNAG = 6;
/** A tree of it: Kerala's, or a dead trunk: [kind, height, trunk radius]. */
export function tree(kind, R) {
  if (kind !== SNAG) return tropic(kind, R);
  const h = 6 + R() * 9;
  return [SNAG, h, 0.17 + h * 0.012 + R() * 0.05];
}

/** What each of its maps starts from. */
export const SOAKED = {
  ...WILD, ground: 'coast', trees: 'monsoon', farWoods: 0.85, trailWoods: true, bareTracks: true,
  under: { bush: 0.62, fern: 0.7, reed: 0.7 }, litter: [...COAST.litter, 0.6], treeStrength: [...COAST.treeStrength, 1], young: COAST.young,
  // (its tracks never trodden to a bottom, as drier maps' are: world/World.js deepAt)
  // (and its clay slick as grease under its film of water: how much of wet earth's grip it has, World.js setWet)
  slick: 0.76, clay: true, pads: { ...WILD.pads, ...COAST.pads, mast: 6 },
  deepMud: 1.7, trackSoft: 1.9, mudTracks: 0.9, puddles: 30, mudFields: 1.2, rockFields: 0.4, looseRocks: 3,
  roadside: { ...WILD.roadside, markers: 110, gauges: true },
  // (a low, broken monsoon sky)
  atmosphere: { fog: 0.0014, cover: 0.17 }, air: { fog: 0.0014, cover: 0.17, sun: 0.66, sat: 0.96, fade: 260 },
  dustiness: 0.04, thunder: true,
};

/** How far (m) (x, z) is from the middle of the map's arena (its party modes'), its edge ragged: a clearing, churned by trucks. */
const arenaAt = (ctx, x, z) => { const A = ctx.M.modes?.arena; return A ? hyp(x - A.x, z - A.z) + 13 * (vnoise(x / 17, z / 17, ctx.M.seed + 76) - 0.5) : 1e9; };
/** Its woods (world/maps/country.js plant): density(x, z, s, h) 0 to 1, kind(pick, x, z, h) of `tree`'s, or null. */
export function jungle(ctx, { step = 5.4, near = 1.7, density, kind }) {
  plant(ctx, step, (x, z, s, h, R, roll) => {
    const pit = arenaAt(ctx, x, z);
    if (pit < 52 || roll > density(x, z, s, h) * clamp((pit - 52) / 40, 0, 1)) return null;
    const k = kind(R(), x, z, h);
    return k === null ? null : tree(k, R);
  }, near);
}
/** The usual mix of it: giants over mango, bamboo on the wet side, wild bananas by the tracks and the water. */
export const mix = (pick, wet = 0) => (pick < 0.2 ? TROPIC.giant : pick < 0.62 - 0.2 * wet ? TROPIC.mango : pick < 0.86 ? TROPIC.bamboo : pick < 0.93 ? TROPIC.banana : SNAG);

/**
 * Dead trunks to winch from, along every track of it graded 5 or 6: one every 16 m or 12 m, by turns either side, 5 m or
 * so from its middle, stout enough for the pull; on the bank where the track goes up a river; none where `not` says.
 */
export function winchTrunks(ctx, not = () => false) {
  const { M, trees: T, hAt, waterAt, R, trailD, trailW, cellOf, half } = ctx;
  for (const [n, tr] of M.trails.entries()) {
    if (!(tr.hard >= 5)) continue;
    const every = tr.hard === 6 ? 12 : 16, pts = tr.points;
    let next = 6, side = n % 2 ? 1 : -1, s = 0;
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i], l = hyp(bx - ax, bz - az) || 1e-6, ux = (bx - ax) / l, uz = (bz - az) / l;
      for (; next <= s + l; next += every * (0.8 + 0.4 * R())) {
        const t = next - s, wide = 5 + 1.6 * R(), h = 5 + 6 * R(), roll = R();
        side = -side;
        // (on its own side; where that is another track, too deep or no place for one, on the other, or further out)
        for (const q of [side * wide, -side * wide, side * (wide + 5), -side * (wide + 5)]) {
          const x = ax + ux * t - uz * q, z = az + uz * t + ux * q, c = cellOf(x, z);
          if (Math.max(Math.abs(x), Math.abs(z)) > half - 12 || trailD(c) < trailW(c) + 1.4 || waterAt(x, z) - hAt(x, z) > 0.6 || not(x, z)) continue;
          T.x.push(x); T.y.push(hAt(x, z) - 0.1); T.z.push(z); T.h.push(h); T.r.push(0.2 + 0.09 * roll); T.type.push(SNAG);
          break;
        }
      }
      s += l;
    }
  }
}

/**
 * The ground beside its tracks: torn up for a truck's width and more either side, as it is wherever each one goes round
 * the hole the last one made; mud where it lies, bare clay on the slopes. s: what it was.
 */
export function churned(ctx, idx, x, z, sl, s, seed) {
  // (but not a camp's yard: stamped hard, stoned where it was soft, so a truck stands level on it)
  const C = ctx.M.station, S = ctx.M.spawn, yard = Math.min(hyp(x - C.x, z - C.z), hyp(x - S.x, z - S.z) + 4) + 7 * (vnoise(x / 9, z / 9, seed + 74) - 0.5);
  if (yard < 40 && (s === SURFACE.MUD || s === SURFACE.DIRT || s === SURFACE.GRASS)) return yard < 33 ? (vnoise(x / 6, z / 6, seed + 75) > 0.72 ? SURFACE.GRAVEL : SURFACE.DIRT) : s === SURFACE.GRASS ? s : SURFACE.DIRT;
  // (its rivers' banks clay too, not sand)
  if (s === SURFACE.SAND) s = SURFACE.DIRT;
  if (s !== SURFACE.GRASS && s !== SURFACE.DIRT) return s;
  if (sl < 0.25 && arenaAt(ctx, x, z) < 46) return vnoise(x / 10, z / 10, seed + 77) > 0.55 ? SURFACE.MUD : SURFACE.DIRT;
  // (M.firm: not to mud, where the way needs its run at a hill)
  const d = ctx.trailD(idx) - ctx.trailW(idx) - 0.8 - 5.2 * vnoise(x / 13, z / 13, seed + 71) * vnoise(x / 41, z / 41, seed + 72) * 1.7;
  if (d > 0) return s;
  return sl < 0.2 && !ctx.M.firm?.(x, z) && vnoise(x / 8, z / 8, seed + 73) > 0.4 ? SURFACE.MUD : SURFACE.DIRT;
}

/** A gully the rain has cut: how far (m) it is cut down at (x, z), its line `pts`, `deep` m deep and `wide` m to each lip. */
export const gully = (pts, deep, wide, ends = 60) => {
  const near = nearTo(pts, wide + 2);
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += hyp(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return (x, z) => {
    const n = near(x, z);
    if (n.d > wide) return 0;
    const t = 1 - n.d / wide, k = t * t * (3 - 2 * t), e = clamp(Math.min(n.s, len - n.s) / ends, 0, 1);
    return deep * k * e * (2 - e);
  };
};

export { TROPIC };
export * from './wildland.js';
