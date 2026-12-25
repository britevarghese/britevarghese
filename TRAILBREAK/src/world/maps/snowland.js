// The frozen north (world/maps/frost.js): what its two maps share. Snow over everything, months deep: packed hard on
// the tracks, polished to ice where they are shaded and steep, light and bottomless off them; and a sky low and pale.
//
// How it drives: snow a truck sinks in by what its tyres press on it with (world/World.js powderAt): at road pressure a
// stock truck goes a car's length off the track; let down it floats. Ice grips a tenth of what tarmac does. The tyres
// for it are in the garage (physics/Upgrades.js TREADS: winter, studs, chains).
import { SURFACE } from '../../physics/Surfaces.js';
import { WILD, ALPINE, woods, vnoise, fbm, ridged, smoothstep, clamp, hyp } from './wildland.js';

/** What each of its maps starts from. */
export const NORTH = {
  ...WILD, ground: 'arctic', trees: 'frost', farWoods: 0.5, trailWoods: true, bareTracks: true, snowWoods: true,
  under: null, pads: { ...WILD.pads, icehut: 3, mast: 6 },
  snowLine: -200, snowLineAt: () => -200, farLand: [0.62, 0.68, 0.76],
  // (colder than anywhere else here: its ice a little less slippery than ice at the thaw, its snow dry)
  grip: { ice: 1.12, snow: 0.9 }, trodden: 0.12, unbrokenMax: 2.6,
  crossings: true, mudTracks: 0, puddles: 0, mudFields: 0, rockFields: 0.4, looseRocks: 1.6, dustiness: 0,
  roadside: { ...WILD.roadside, markers: 42, gauges: false },
  atmosphere: { fog: 0.00075, cover: 0.3 }, air: { fog: 0.00075, cover: 0.3, sun: 0.92, sat: 0.92, fade: 260 },
  mudTint: [0.62, 0.66, 0.72],
  dust: { [SURFACE.SNOW]: [0.92, 0.94, 0.98], [SURFACE.DIRT]: [0.36, 0.31, 0.26], [SURFACE.GRAVEL]: [0.42, 0.42, 0.43], [SURFACE.ROAD]: [0.8, 0.83, 0.88] },
};

/**
 * Its tracks' ground: snow driven hard, and in patches a few metres long, where it has thawed and frozen or been polished
 * by spinning tyres, glaze ice: on the level and in the dips, where the melt stands (up a slope of it nothing climbs). `glaze`: how much of that, 0 to 1.
 */
export const trodden = (seed, glaze = 0.3, bare = () => false) => (s, sl, x, z) => {
  if (s === SURFACE.ICE || s === SURFACE.ROCK || s === SURFACE.GRAVEL) return s;
  if (x === undefined) return SURFACE.SNOW;
  if (bare(x, z)) return SURFACE.GRAVEL;
  return vnoise(x / 11, z / 11, seed + 81) * 0.75 + vnoise(x / 3.4, z / 3.4, seed + 82) * 0.25 > 1 - glaze * Math.max(0.05, 0.95 - 3 * sl) ? SURFACE.ICE : SURFACE.SNOW;
};

/** Its snow by place: deep in the lee and the hollows, scoured thin on the backs of the hills. h at (x, z) by `ground`. */
export const drifted = (ground, seed, { low = 2.2, high = 7, wind = [0.86, 0.51] } = {}) => (x, z) => {
  const e = 26, up = ground(x, z) - 0.5 * (ground(x + wind[0] * e, z + wind[1] * e) + ground(x - wind[0] * e, z - wind[1] * e));
  const lee = smoothstep(1.6, -2.2, up), n = fbm(x / 55, z / 55, 2, seed + 83);
  return clamp(low + (high - low) * (0.75 * lee + 0.25 * (n + 0.5)), 1, 12);
};

/** The snow's own surface (m): drifts a truck's length across, steep to the wind, and sharper ridges cut over them. */
export const drift = (x, z, seed) => {
  const u = 0.86 * x + 0.51 * z, v = -0.51 * x + 0.86 * z;
  return 0.42 * ridged(u / 21, v / 9, 2, seed + 91) * smoothstep(0.35, 0.7, vnoise(x / 60, z / 60, seed + 92)) + 0.14 * ridged(u / 8, v / 3.6, 2, seed + 93) - 0.12;
};

/** How much of the drifts lie at (x, z): none in a camp's yard, ploughed level round where its trucks stand (at: [x, z]). */
export const ploughed = (x, z, at) => smoothstep(34, 64, hyp(x - at[0], z - at[1]));

/** Its woods: spruce and fir, bent under it; birch by the water, dead stems. */
export const taiga = (ctx, density) => woods(ctx, {
  step: 5.6, near: 1.8, density,
  kind: (pick) => (pick < 0.5 ? ALPINE.spruce : pick < 0.78 ? ALPINE.fir : pick < 0.88 ? ALPINE.pine : pick < 0.95 ? ALPINE.birch : ALPINE.snag),
});
export { hyp };
export * from './wildland.js';
