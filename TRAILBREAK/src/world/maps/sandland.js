// The desert (world/maps/dunes.js): what its two maps share. Dunes heaped by one wind: a long hard back up it, a crest,
// and a slip face down the far side as steep as dry sand lies; the gravel plains between them; bare bedded rock; and a
// sky with nothing in it.
//
// How it drives: the wind packs a dune's back, so a truck runs up it; what falls over the crest lies loose, and there it
// digs (World.powderAt, map.powder: how loose the sand is by place). At road pressure a stock truck stops in it; let
// down to 12 psi it goes. A crest is taken straight, never along it, and nobody can see over one. The tyre for it is in the
// garage (physics/Upgrades.js TREADS: sand).
import { SURFACE } from '../../physics/Surfaces.js';
import { COAST } from './coast.js';
import { desert, DESERT, TROPICAL, plant } from './country.js';
import { WILD, vnoise, fbm, ridged, smoothstep, clamp, lerp, hyp } from './wildland.js';

export const WIND = [0.8, 0.6];

/**
 * Transverse dunes at (x, z): { h: their height (m), k: 0 at the foot of a dune's back to 1 at its crest and back to 0
 * down its slip face, slip: how much of it is slip face }. len: crest to crest (m); amp: their height; lee: the share of
 * it the slip face takes.
 */
export function dunes(x, z, seed, { len = 150, amp = 17, lee = 0.17, bend = 34 } = {}) {
  const w = bend * fbm(x / 230, z / 230, 2, seed + 1) + 7 * fbm(x / 46, z / 46, 2, seed + 2);
  const u = (x * WIND[0] + z * WIND[1]) + w, v = -x * WIND[1] + z * WIND[0];
  // (no two rows alike, and each breaks up along its crest)
  const q = u / len + 0.35 * vnoise(u / (len * 2.6), v / 420, seed + 3), row = Math.floor(q), f = q - row, up = 1 - lee;
  const big = 0.45 + 0.75 * vnoise(row * 3.71 + v / 210, row * 1.3, seed + 4);
  const k = f < up ? smoothstep(-0.12, 1.06, f / up) : 1 - smoothstep(0, 1, (f - up) / lee) * 0.985;
  return { h: amp * big * (k - 0.1), k: f < up ? f / up : 1 - (f - up) / lee, slip: f < up ? 0 : smoothstep(0, 0.12, (f - up) / lee) * smoothstep(1, 0.86, (f - up) / lee), big };
}

/** What each of its maps starts from. */
export const ARID = {
  ...WILD, ...TROPICAL, roadside: { ...WILD.roadside, markers: 60, gauges: false }, ground: 'desert', trees: 'dunes', farWoods: 0, trailWoods: false, bareTracks: true, build: 'adobe',
  under: null, scrub: 0.05, litter: [0.3, 0, 0.1], treeStrength: [0.9, 0.12, 0.35, 1.2], farLand: [0.52, 0.29, 0.11], farGround: { low: 'sand', steep: 0.5 }, res: 1,
  pads: { ...WILD.pads, tent: 5, well: 3, mast: 6 }, windDir: WIND,
  // (loose sand is what stops a truck here, as mud is elsewhere)
  loose: SURFACE.SAND, trodden: 1.1, yard: 0.15,
  crossings: true, mudTracks: 0, puddles: 0, mudFields: 0, wornTracks: true, roadSurface: SURFACE.GRAVEL,
  atmosphere: { fog: 0.00034, cover: 0.95 }, air: { fog: 0.00034, cover: 0.95, sun: 1.06, sat: 1.14, fade: 230 },
  mudTint: [0.42, 0.31, 0.21],
  dust: { ...COAST.dust, [SURFACE.SAND]: [0.78, 0.42, 0.18], [SURFACE.DIRT]: [0.72, 0.6, 0.45], [SURFACE.GRAVEL]: [0.58, 0.44, 0.31], [SURFACE.ROCK]: [0.52, 0.38, 0.27], [SURFACE.GRASS]: [0.6, 0.45, 0.3] },
};

/** A warm sand, redder where it is old and off the crests, over whatever else lies; its scrub dry straw, not a lawn. */
export const sandTint = (seed, more) => (x, z, layer, h, c) => {
  const v = 0.94 + 0.12 * vnoise(x / 31, z / 31, seed + 30), old = smoothstep(0.35, 0.7, vnoise(x / 310, z / 310, seed + 31));
  let k = layer === 'sand' ? [lerp(1.1, 1.14, old), lerp(0.86, 0.74, old), lerp(0.6, 0.45, old)] : layer === 'rock' ? [1.12, 0.92, 0.74] : layer === 'gravel' ? [1.12, 0.94, 0.76] : layer === 'dirt' ? [1.12, 1.0, 0.86] : layer === 'grass' ? [1.42, 1.02, 0.86] : [1.02, 0.86, 0.68];
  k = more?.(x, z, layer, h, k) || k;
  for (let i = 0; i < 3; i++) c[i] *= k[i] * v;
};

/** Its few trees: babul and thorn in the washes, date palms (3) only where there is water. */
export const thorns = (ctx, at) => plant(ctx, 8, (x, z, s, h, R, roll) => {
  if (s === SURFACE.ROCK || roll > at(x, z, s, h)) return null;
  const pick = R();
  return desert(pick < 0.72 ? DESERT.acacia : pick < 0.82 ? DESERT.thor : DESERT.dead, R);
}, 2);
export const palms = (ctx, at) => plant(ctx, 4.5, (x, z, s, h, R, roll) => (roll > at(x, z, s, h) ? null : [3, 6.5 + R() * 6.5, 0.2 + R() * 0.05]), 2.2);
export { ridged, clamp, hyp };
export * from './wildland.js';
