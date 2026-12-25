// The Wilds (world/maps/wilds.js), north-west: High Fell, above the trees. The higher, the worse, and snow on the top.
//
//   Fell Road        up from Mudwater to the hut, and across the moor to the red rock
//   Peat Hags        the moor itself: black trenches a truck deep between islands of heather, no line in sight
//   Shelf Road       cut across a scree slope, a truck wide, nothing on the outside
//   Tarn Track       over the ice of the high tarn, polished and thin at the edges
//   Summit Push      snow, rock and the last three hundred metres
//   Scree Shoot      straight down the loose stuff: steer early
import { SURFACE } from '../../physics/Surfaces.js';
import { graded } from './seams.js';
import { stretch, trailsOf } from './country.js';
import { WILD, ALPINE, oval, rim, track, climb, woods, unmade, clamp, lerp, smoothstep, fbm, ridged, rounded, vnoise, hyp } from './wildland.js';

const SEED = 7640;
export const HIGHFELL_AT = [0, -2048];
const HUT = { x: -90, z: 470 }, TOP = { x: -210, z: -420 }, SECOND = { x: 520, z: -560 };
// (where the Shelf Road and the shoot part)
const SHOOT = [-150, 150], FOOT = [-172, 22, 'Shelf Road'];
const TARN = { x: 210, z: -120, rx: 135, rz: 92, rot: 0.5 }, inTarn = oval(TARN, 0.2);
const MOOR = { x: -560, z: 330, rx: 330, rz: 300, rot: 0.1 }, inMoor = oval(MOOR);

/** Moor at the bottom, a cirque with a tarn in it, and two tops with a shoulder between them. */
export const highfellGround = (x, z) => {
  const wx = x + 80 * fbm(x / 420, z / 420, 2, SEED + 1), wz = z + 80 * fbm(x / 420 + 1.7, z / 420 - 4.4, 2, SEED + 2);
  let h = 118 + 78 * smoothstep(1000, 100, z) + 14 * fbm(wx / 260, wz / 260, 3, SEED + 3) + 30 * ridged(wx / 430, wz / 430, 2, SEED + 4) * smoothstep(700, 100, z);
  const peak = (p, r, top) => { const d = hyp(x - p.x, z - p.z) * (1 + 0.22 * fbm(x / 170, z / 170, 2, SEED + 5)); return top * Math.pow(smoothstep(r, 0, d), 1.12) * (0.9 + 0.16 * ridged(x / 210, z / 210, 2, SEED + 6)); };
  h += peak(TOP, 620, 190) + peak(SECOND, 430, 120);
  h += rim(x, z, { west: 60, north: 110 }) * (0.7 + 0.5 * ridged(x / 210, z / 210, 3, SEED + 7));
  // (the cirque: scooped out under the summit, a level floor for its tarn)
  // (its tops are flat enough to turn round on)
  for (const [p, y] of [[TOP, 383], [SECOND, 311]]) { const d = hyp(x - p.x, z - p.z); if (d < 75) h = lerp(h, y, smoothstep(75, 26, d)); }
  const t = inTarn(x, z);
  h = lerp(h, 226, smoothstep(2.1, 1.0, t));
  const m = inMoor(x, z);
  h = lerp(h, 152 + 5 * fbm(x / 130, z / 130, 2, SEED + 8), 0.9 * smoothstep(1.35, 0.8, m));
  return h;
};

export const HIGHFELL_ROUTES = {
  'Fell Road': track([[-150, 1024], [-190, 760], [HUT.x, HUT.z + 34], [60, 400], [250, 340], [640, 100], [1024, -100]], { width: 2.3, routeGrade: 0.18, extend: [8, 8] }),
  'Peat Hags': track([[-190, 760], [-360, 640], [-520, 520], [-640, 380], [-560, 230], [-400, 170], [-250, 260], [HUT.x - 30, HUT.z - 6]], { wander: 6 }),
  'Shelf Road': track([[60, 400, 'Fell Road'], SHOOT, [-370, 0], [-480, -330], [-330, -480]], { width: 2, wander: 1.5, cut: 4, grade: 0.24, routeGrade: 0.2, shoulder: 3.5 }),
  'Summit Push': track([[-330, -480, 'Shelf Road'], [TOP.x - 6, TOP.z + 6]], { wander: 1.5, grade: 0.34, cut: 2.5, routeGrade: 0.22 }),
  'Tarn Track': track([[250, 340, 'Fell Road'], [TARN.x + 20, TARN.z + 50], [TARN.x, TARN.z], [180, -230], [-20, -530, 'Shelf Road']], { wander: 2, routeGrade: 0.24, grade: 0.36, cut: 4 }),
  'East Top Track': track([[640, 100, 'Fell Road'], [690, -330], [SECOND.x, SECOND.z]], { wander: 2.5, grade: 0.34, routeGrade: 0.22 }),
  'Col Track': track([[SECOND.x, SECOND.z], [200, -330, 'Tarn Track']], { wander: 3, grade: 0.46, routeGrade: 0.36 }),
  'Scree Shoot': climb([FOOT, [-184, -40], [-191, -100], [-196, -200], [-204, -310], [TOP.x - 6, TOP.z + 6]], { natural: false, grade: 0.5, cut: 10, smooth: 12 }),
  'Low Fell Track': track([[-150, 900], [100, 860], [340, 760], [560, 640], [760, 430], [800, 180], [800, 0, 'Fell Road']], { wander: 4 }),
  'West Gill Track': track([[-640, 380, 'Peat Hags'], [-800, 560], [-720, 790], [-450, 850], [-190, 760]], { wander: 4 }),
  'Scree Foot Track': track([[-400, 170, 'Peat Hags'], [-290, 190], SHOOT], { wander: 2 }),
};

const snowAt = () => 292;
/** The hags: trenches the rain has cut through the peat, between islands of it that stand a metre and more over them. */
const hag = (x, z) => {
  const m = inMoor(x, z);
  if (m > 1.1) return 0;
  const n = Math.abs(fbm(x / 21 + 1.3 * fbm(x / 40, z / 40, 2, SEED + 40), z / 21, 2, SEED + 41));
  return smoothstep(0.17, 0.05, n) * smoothstep(1.1, 0.85, m);
};
const tint = (x, z, layer, h, c) => {
  const v = 0.9 + 0.16 * vnoise(x / 24, z / 24, SEED + 30), moor = smoothstep(260, 150, h);
  // (the tarn's ice: blue-grey under its dusting of snow)
  if (layer === 'snow' && inTarn(x, z) < 1.02) { const k = 0.42 + 0.3 * vnoise(x / 15, z / 15, SEED + 31); c[0] *= k * 0.82; c[1] *= k * 0.98; c[2] *= k * 1.12; return; }
  const heather = layer === 'grass' ? smoothstep(0.45, 0.7, vnoise(x / 32, z / 32, SEED + 32)) * moor : 0;
  const k = layer === 'grass' ? [lerp(1.04, 0.98, heather), lerp(0.84, 0.62, heather), lerp(0.52, 0.7, heather)] : layer === 'mud' ? [0.56, 0.5, 0.46] : layer === 'dirt' ? [0.8, 0.74, 0.7] : layer === 'snow' ? [1, 1, 1] : [0.86, 0.88, 0.92];
  for (let i = 0; i < 3; i++) c[i] *= k[i] * (layer === 'snow' || layer === 'mud' ? 1 : v);
};

export const HIGHFELL = stretch({
  ...WILD, id: 'highfell', water: { peat: 0.6 }, under: { heather: 0.5, bush: 0.1, fern: 0.3, reed: 0.5 }, name: 'High Fell', short: 'High Fell', seed: SEED, trailWoods: false, farWoods: 0.1, farLand: [0.16, 0.15, 0.075],
  blurb: 'Above the trees: peat hags, scree shelves, a frozen tarn and a summit in the snow.',
  station: { x: HUT.x, z: HUT.z, name: 'Fell Hut' }, spawn: { x: HUT.x + 4, z: HUT.z + 32, yaw: Math.PI / 2 }, dealer: 'Fell Hut',
  baseHeight: highfellGround, roughOf: (h) => clamp((h - 90) / 190, 0.35, 1), tint, vergeTint: [1.27, 1.13, 0.75], tintRange: 2, snowLine: 292, snowLineAt: snowAt,
  puddles: 12, mudFields: 1.6, rockFields: 3, mudTracks: 0.45, deepMud: 1.2, tors: 7, looseRocks: 8, talus: 1.6,
  deepBogs: [
    { soft: 2.5, name: 'Black Hag', on: 'Peat Hags', near: [-520, 500], r: 36 }, { soft: 2.9, name: 'The Sponge', on: 'Peat Hags', near: [-560, 240], r: 46 }, { soft: 2.3, name: 'Gate Moss', on: 'Fell Road', near: [570, 207], r: 30 },
  ],
  mudTint: [0.15, 0.12, 0.095],
  dust: { ...WILD.dust, [SURFACE.MUD]: [0.085, 0.07, 0.055] }, dustiness: 0.35,
  atmosphere: { fog: 0.0009, cover: 0.24 }, air: { fog: 0.0009, cover: 0.24, sun: 0.78, sat: 0.88, fade: 260 },
  trails: trailsOf('highfell', HIGHFELL_ROUTES),
  landmarks: [
    { type: 'station', x: HUT.x, z: HUT.z, yaw: 0, sign: 'FELL HUT' }, { type: 'cabin', x: HUT.x + 30, z: HUT.z - 12, yaw: 0.6 }, { type: 'flag', x: HUT.x + 12, z: HUT.z + 16, yaw: 0 },
    { type: 'mast', name: 'the summit mast', x: TOP.x + 12, z: TOP.z - 10, yaw: 0 }, { type: 'cabin', x: TARN.x + 150, z: TARN.z + 20, yaw: -1.2 }, { type: 'lookout', x: SECOND.x - 22, z: SECOND.z - 16, yaw: 0.6 },
  ],
  beacons: [
    { id: 0, name: 'High Fell Summit', x: TOP.x + 2, z: TOP.z + 2 }, { id: 1, name: 'East Top', x: SECOND.x + 4, z: SECOND.z + 6 }, { id: 2, name: 'The Tarn', x: TARN.x + 6, z: TARN.z + 8 },
    { id: 3, name: 'Peat Hags', x: -613, z: 328 }, { id: 4, name: 'The Shelf', x: -388, z: -18 }, { id: 5, name: 'Fell Gate', x: -160, z: 820 },
  ],
  races: [
    { id: 'peathags', kind: 'rally', name: 'Peat Hags', desc: 'Across the moor, in and out of its black trenches. The heather holds; the peat does not.', trail: 'Peat Hags', cps: 7, r: 10, par: { gold: 225, silver: 265, bronze: 315 }, prize: 2.2 },
    { id: 'shelfroad', kind: 'rally', name: 'Shelf Road', desc: 'Up across the scree on a ledge a truck wide.', trail: 'Shelf Road', cps: 6, r: 9, par: { gold: 340, silver: 415, bronze: 520 }, prize: 1.9 },
    { id: 'summitpush', kind: 'rally', name: 'Over the Ice', desc: 'Across the frozen tarn and up the back of the cirque to the snow line.', trail: 'Tarn Track', cps: 6, r: 10, par: { gold: 330, silver: 390, bronze: 475 }, prize: 2.4 },
  ],
  modes: { arena: { x: -172, z: 648, yaw: 0 }, hill: { x: TOP.x, z: TOP.z + 4, r: 16, name: 'High Fell Summit' }, hillStart: [-350, -604], hillPar: { gold: 110, silver: 135, bronze: 175 } },
  gen: graded([], {
    track: unmade,
    plain: (x, z) => inTarn(x, z) < 1.2 || inMoor(x, z) < 0.95,
    noField: (x, z, r) => inTarn(x, z) < 1.3 + r / 90,
    prepare({ K, coarseAt }) { K.ice = coarseAt(TARN.x, TARN.z) - 0.6; },
    detail: (x, z) => (inTarn(x, z) < 1.05 ? 0.03 : 1),
    fine(x, z, h, K) {
      const t = inTarn(x, z);
      if (t < 1.25) h = lerp(h, K.ice, smoothstep(1.25, 1.0, t));
      return h - 1.15 * hag(x, z);
    },
    // (black water standing in the deepest of the hags)
    water(ctx) {
      const { hAt, cellOf, trailD, trailW, setWater, waterRes } = ctx;
      for (let x = MOOR.x - 340; x <= MOOR.x + 340; x += waterRes) for (let z = MOOR.z - 340; z <= MOOR.z + 340; z += waterRes) {
        const i = cellOf(x, z);
        if (trailD(i) < trailW(i) + 1.5 || hag(x, z) < 0.93 || vnoise(x / 27, z / 27, SEED + 42) < 0.62) continue;
        setWater(x, z, hAt(x, z) + 0.16);
      }
    },
    surface(x, z, h, sl, s) {
      if (inTarn(x, z) < 1.0) return SURFACE.ICE;
      if (inTarn(x, z) < 1.22 && sl < 0.5) return vnoise(x / 7, z / 7, SEED + 20) > 0.4 ? SURFACE.GRAVEL : SURFACE.SNOW;
      if (s === SURFACE.SNOW || s === SURFACE.RIVERBED) return s;
      if (hag(x, z) > 0.35) return SURFACE.MUD;
      // (scree on every slope steep enough to shed it, bare rock where it is steeper)
      if (h > 175 && sl > 0.42 && sl < 0.95 && vnoise(x / 17, z / 17, SEED + 21) > 0.34) return SURFACE.GRAVEL;
      if (s === SURFACE.ROCK) return s;
      if (h > 205 && vnoise(x / 10, z / 10, SEED + 22) > 0.55) return vnoise(x / 4, z / 4, SEED + 23) > 0.5 ? SURFACE.ROCK : SURFACE.GRAVEL;
      return s;
    },
    trees(ctx) {
      // (stunted pine and spruce in the lower gills, nothing above them)
      woods(ctx, { near: 1.8,
        density: (x, z, s, h) => (inMoor(x, z) < 1.05 || hyp(x - HUT.x, z - HUT.z) < 60 ? 0.004 : 0.4 * smoothstep(205, 140, h) * smoothstep(0, 0.25, fbm(x / 150, z / 150, 2, SEED + 24) + 0.25 * smoothstep(500, 1000, z))),
        kind: (pick) => (pick < 0.5 ? ALPINE.pine : pick < 0.8 ? ALPINE.spruce : ALPINE.snag) });
    },
  }),
});
