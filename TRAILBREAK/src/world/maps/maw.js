// Ultra Pro (world/maps/ultra.js), south-west: the Maw. The low end of the monsoon country, where all of its water and
// all of its mud end up: a drowned basin half a kilometre across, its forest dead on its feet, with no bottom that
// anyone has found. Every way through it is worse than the one before.
//
//   Drown Road       round the basin's south side to the red hills: the best road there is here, and it is under water
//   Corduroy         the old log road over the south arm, laid sixty years ago; most of it has gone down
//   Sinkers Line     the north arm: three bogs in a row, a hard place to stand between them
//   The Throat       straight across the middle. Nothing has a bottom. Bring mud tyres, and the winch
//   Gullet Climb     out of the basin the short way: a bank of wet clay a truck and a half high, thirty times over
//   Hungry Mile      the drowned valley to the south-west: knee-deep water, and no telling what is under it
//   Leech Run        up the bed of the river
//   Rim Track        the long way round by the north, up out of the wet: the way to go home
import { SURFACE } from '../../physics/Surfaces.js';
import { graded } from './seams.js';
import { KERALA_WALLS } from './kerala.js';
import { stretch, trailsOf, gauss } from './country.js';
import { SOAKED, SNAG, TROPIC, jungle, mix, winchTrunks, churned, oval, along, nearTo, rim, track, climb, flood, unmade, clamp, lerp, smoothstep, fbm, ridged, rounded, vnoise, hyp } from './monsoon.js';

const SEED = 9110;
export const MAW_AT = [0, 0];
const CAMP = { x: -640, z: -250 }, BREAKER = { x: 90, z: 690 }, FELLERS = { x: 640, z: 60 };
/** The basin; and its floor (m). */
const BASIN = { x: 40, z: -60, rx: 330, rz: 225, rot: 0.16 }, FLOOR = 52;
const inBasin = oval(BASIN, 0.34);
/** The river: in from the north-east, round the basin's east and south sides on a bank of its own making, out to the west. */
export const MAW_RIVER = [[760, -720], [700, -590], [620, -470], [575, -330], [560, -190], [545, -40], [515, 110], [430, 250], [300, 345], [140, 395], [-40, 420], [-220, 470], [-400, 520], [-590, 530], [-780, 600], [-900, 690], [-1024, 720]];
export const MAW_FORDS = [[545, -40], [-220, 470], [-780, 600], [620, -470]];
const nearRiver = nearTo(MAW_RIVER, 110);
/** The drowned valley of the Hungry Mile: a dish the river backs up into. */
const MILE = { x: -470, z: 730, rx: 215, rz: 74, rot: 0.1 }, inMile = oval(MILE, 0.3);
/** And the flat the Drown Road goes under on, between the basin and the river. */
const DROWN = { x: 30, z: 288, rx: 205, rz: 34, rot: -0.02 }, inDrown = oval(DROWN, 0.25);

export const mawGround = (x, z) => {
  const wx = x + 55 * fbm(x / 400, z / 400, 2, SEED + 1), wz = z + 55 * fbm(x / 400 + 3.1, z / 400 - 1.7, 2, SEED + 2);
  let h = 66 + 9 * fbm(wx / 300, wz / 300, 3, SEED + 3) + 4.5 * fbm(wx / 90, wz / 90, 2, SEED + 4) + 1.1 * fbm(x / 26, z / 26, 2, SEED + 5);
  h += rim(x, z, { west: 105, south: 110 }) * (0.65 + 0.5 * ridged(x / 210, z / 210, 3, SEED + 6)) * (1 - 0.9 * gauss(z - 720, 130) * smoothstep(-650, -950, x));
  h += 46 * smoothstep(-600, -1024, z) * (0.7 + 0.5 * fbm(x / 200, z / 200, 2, SEED + 7)) + 30 * smoothstep(690, 1024, x) * (0.8 + 0.5 * fbm(x / 190, z / 190, 2, SEED + 8));
  // (Breaker Hill, over the river: its north face is the climb)
  const b = hyp((x - BREAKER.x) * 0.8, z - BREAKER.z) * (1 + 0.14 * fbm(x / 80, z / 80, 2, SEED + 9));
  h += 30 * smoothstep(235, 14, b);
  // (the basin: a lip round it, a bank down, a floor all hummock and hole)
  const e = inBasin(x, z);
  if (e < 1.9) {
    h = lerp(h, FLOOR + 14.5 + 2.5 * fbm(x / 60, z / 60, 2, SEED + 10), 0.8 * smoothstep(1.9, 1.4, e));
    h = lerp(h, FLOOR + 0.55 * fbm(x / 34, z / 34, 2, SEED + 11), smoothstep(1.29, 0.98, e));
  }
  const m = inMile(x, z), w = inDrown(x, z);
  if (m < 1.6) h = lerp(h, 55, smoothstep(1.6, 1.0, m));
  if (w < 1.7) h = lerp(h, 62, smoothstep(1.7, 1.05, w));
  const c = hyp(x - CAMP.x, z - CAMP.z);
  return c < 170 ? lerp(h, 78, smoothstep(170, 50, c)) : h;
};

const THROAT = [[-420, -60], [-330, -78], [-235, -70], [-150, -96], [-60, -72], [40, -88], [130, -56], [225, -78], [320, -44], [400, -52], [470, -48], [545, -40]];
const SINKERS = [[-360, -215], [-250, -226], [-140, -206], [-40, -232], [60, -205], [165, -222], [265, -186], [350, -196], [430, -250], [505, -330]];
const CORDUROY = [[-330, 130], [-230, 92], [-130, 66], [-30, 72], [60, 48], [150, 66], [240, 40], [330, 74], [400, 50], [470, -48]];
/** Its ways across, and the level its water stands at (m). */
const WET = FLOOR - 0.06, WAYS = [THROAT, SINKERS, CORDUROY].map((l) => nearTo(l, 16)), NONE = { d: 1e9 };
const nearWays = (x, z) => { let b = NONE; for (const n of WAYS) { const q = n(x, z); if (q.d < b.d) b = { d: q.d }; } return b; };
export const MAW_ROUTES = {
  'Drown Road': track([[CAMP.x + 10, CAMP.z + 34], [-560, -110], [-440, -10], [-390, 90], [-330, 200], [-190, 270], [-30, 290], [150, 285], [300, 215], [420, 130], [545, -40], [690, 40], [830, 150], [1024, 180]], { width: 2.3, extend: [0, 8], ford: 0.5 }),
  'The Throat': track([[-440, -10, 'Drown Road'], ...THROAT], { wander: 3, width: 2.3, cut: 0.6, grade: 0.5, smooth: 4, routeGrade: 0.6, ford: 0.6 }),
  'Sinkers Line': track([[-560, -110, 'Drown Road'], ...SINKERS, [620, -470]], { wander: 3, width: 2.2, cut: 0.8, grade: 0.5, smooth: 4, routeGrade: 0.6 }),
  'Corduroy': track([[-390, 90, 'Drown Road'], ...CORDUROY, [545, -40, 'Drown Road']], { wander: 1.5, width: 2.1, cut: 0.8, grade: 0.5, smooth: 4, routeGrade: 0.6 }),
  'Rim Track': track([[CAMP.x + 20, CAMP.z - 30], [-540, -420], [-380, -480], [-190, -430], [0, -480], [200, -440], [400, -500], [530, -480], [620, -470], [760, -380], [800, -190], [690, 40]], { wander: 4, ford: 0.5 }),
  'Pithead Track': track([[-540, -420, 'Rim Track'], [-640, -600], [-560, -760], [-420, -860], [-380, -1024]], { width: 2.2, extend: [0, 8] }),
  'Gullet Climb': climb([[-20, 60, 'Corduroy'], [-24, 110], [-20, 160], [-26, 215], [-30, 290, 'Drown Road']], { width: 2.4, grade: 0.6 }),
  'Breaker Hill': climb([[-30, 290, 'Drown Road'], [-10, 350], [10, 420], [30, 490], [52, 570], [BREAKER.x - 6, BREAKER.z - 8]], { ford: 0.55 }),
  'Breaker Back Track': track([[BREAKER.x - 6, BREAKER.z - 8], [190, 770], [330, 700], [420, 560], [400, 420], [470, 300], [560, 180], [690, 40]], { wander: 3, routeGrade: 0.28, ford: 0.55 }),
  'Hungry Mile': track([[-330, 200, 'Drown Road'], [-260, 350], [-220, 470], [-260, 640], [-330, 712], [-430, 725], [-540, 745], [-640, 715], [-740, 690], [-780, 600], [-800, 430], [-760, 200], [-740, 0], [-700, -140], [CAMP.x - 26, CAMP.z + 26]], { wander: 3, width: 2.2, ford: 0.6 }),
  'Leech Run': climb([...rounded([[420, 130], [455, 178], [430, 250]], 2), ...along(MAW_RIVER, [410, 268], [-210, 467]), ...rounded([[-220, 470], [-250, 440], [-260, 350]], 1)], { width: 2.2, ford: 0.5, grade: 0.35, natural: false, smooth: 4 }),
  'Fellers Track': track([[190, 770, 'Breaker Back Track'], [60, 850], [-120, 830], [-250, 760], [-260, 640]], { wander: 4 }),
};

const wetness = (x, z, h) => Math.max(0.7 * smoothstep(70, 14, nearRiver(x, z).d), 0.6 * smoothstep(69, 57, h)) + 0.95 * (fbm(x / 40, z / 40, 2, SEED + 20) - 0.02);
/** The hummocks in the basin: rafts of root and peat, high enough to be dry, a tree or two alive on some. */
const raft = (x, z) => smoothstep(0.2, 0.42, fbm(x / 38 + 5, z / 38 - 3, 2, SEED + 21));
const tint = (x, z, layer, h, c) => {
  const v = 0.92 + 0.14 * vnoise(x / 23, z / 23, SEED + 30), deep = smoothstep(1.25, 0.9, inBasin(x, z));
  // (black in the bottoms, brown on the banks, red where the hills begin)
  const red = smoothstep(500, 1024, x);
  const k = layer === 'grass' ? [0.7, 0.86, 0.6] : layer === 'mud' ? [lerp(lerp(0.62, 1, red), 0.31, deep), lerp(lerp(0.66, 0.62, red), 0.45, deep), lerp(lerp(0.66, 0.5, red), 0.52, deep)]
    : layer === 'dirt' ? [lerp(0.6, 0.95, red), lerp(0.62, 0.66, red), lerp(0.62, 0.54, red)] : [0.84, 0.88, 0.8];
  for (let i = 0; i < 3; i++) c[i] *= k[i] * (layer === 'mud' ? 1 : v);
};
/** In the mud: the basin, its bogs, the drowned valley. */
const miry = (x, z) => inBasin(x, z) < 1.12 || inMile(x, z) < 1.35 || inDrown(x, z) < 1.3;

/** What its ground is, but beside its tracks. */
function lie(x, z, h, sl, s) {
  const e = inBasin(x, z);
  if (e < 1.03) return raft(x, z) > 0.62 ? (vnoise(x / 5, z / 5, SEED + 22) > 0.4 ? SURFACE.GRASS : SURFACE.DIRT) : SURFACE.MUD;
  if (inMile(x, z) < 1.2 || inDrown(x, z) < 1.18) return SURFACE.MUD;
  if (s === SURFACE.ROCK || s === SURFACE.RIVERBED || s === SURFACE.SAND || s === SURFACE.GRAVEL) return s;
  if (hyp(x - CAMP.x, z - CAMP.z) < 34 + 9 * fbm(x / 13, z / 13, 2, SEED + 23)) return vnoise(x / 9, z / 9, SEED + 24) > 0.5 ? SURFACE.DIRT : SURFACE.MUD;
  // (its banks bare clay, slid)
  if (e < 1.42 && vnoise(x / 17, z / 17, SEED + 25) > 0.34) return sl < 0.2 ? SURFACE.MUD : SURFACE.DIRT;
  return sl < 0.35 && wetness(x, z, h) > 0.5 ? SURFACE.MUD : s === SURFACE.DIRT && vnoise(x / 9, z / 9, SEED + 26) > 0.45 ? SURFACE.GRASS : s;
}

export const MAW = stretch({
  ease: [['Breaker Hill', 3, 395, 4], ['Breaker Hill', 13, 431, 4]],
  ...SOAKED, mudBed: true, id: 'maw', name: 'The Maw', short: 'The Maw', seed: SEED, water: { peat: 0.9 },
  blurb: 'A drowned basin half a kilometre across: the deepest mud there is, dead trees, a sunken log road.',
  station: { x: CAMP.x, z: CAMP.z, name: 'Last Dry Camp' }, spawn: { x: CAMP.x + 8, z: CAMP.z + 28, yaw: 0.6 }, dealer: 'Last Dry Camp',
  baseHeight: mawGround, roughOf: (h) => clamp((h - 45) / 130, 0.3, 0.85), tint, tintRange: 2,
  mudTint: [0.1, 0.07, 0.045],
  dust: { [SURFACE.MUD]: [0.1, 0.075, 0.055], [SURFACE.DIRT]: [0.24, 0.15, 0.1], [SURFACE.SAND]: [0.36, 0.29, 0.21], [SURFACE.ROAD]: [0.3, 0.29, 0.27] },
  // soft: how soft its heart is (world/World.js softness); bed: how soft the track itself is through it (none: trodden
  // to something of a bottom). What stops what is in README, "Ultra Pro"
  deepBogs: [
    { soft: 3.2, bed: 2.2, name: 'Welcome Mat', on: 'Drown Road', near: [-470, -30], r: 30 }, { soft: 4, bed: 2.6, name: 'The Gravy', on: 'Drown Road', near: [-110, 285], r: 38 }, { soft: 3.6, bed: 2.4, name: 'Toll Gate', on: 'Drown Road', near: [780, 110], r: 34 },
    { soft: 11, bed: 8, name: 'The Lips', on: 'The Throat', near: [-235, -70], r: 52 }, { soft: 16, bed: 12, name: 'The Maw', on: 'The Throat', near: [-40, -76], r: 76 }, { soft: 13, bed: 10, name: 'The Gullet', on: 'The Throat', near: [180, -66], r: 62 },
    { soft: 9, bed: 6, name: 'First Sinker', on: 'Sinkers Line', near: [-250, -226], r: 40 }, { soft: 10, bed: 7.2, name: 'Second Sinker', on: 'Sinkers Line', near: [-40, -232], r: 48 }, { soft: 12, bed: 9, name: 'Third Sinker', on: 'Sinkers Line', near: [165, -222], r: 52 },
    { soft: 6, bed: 4, name: 'Lost Logs', on: 'Corduroy', near: [-60, 72], r: 42 }, { soft: 7, bed: 4.6, name: 'The Gap', on: 'Corduroy', near: [200, 52], r: 46 },
    { soft: 5.5, bed: 3.6, name: 'Boot Thief', on: 'Hungry Mile', near: [-430, 725], r: 46 }, { soft: 6, bed: 4, name: 'Hungry Bottom', on: 'Hungry Mile', near: [-620, 720], r: 44 }, { soft: 4.2, bed: 2.8, name: 'Old Faithful', on: 'Hungry Mile', near: [-770, 260], r: 36 },
    { soft: 3.4, bed: 2.3, name: 'Rim Slough', on: 'Rim Track', near: [-190, -430], r: 32 }, { soft: 3.8, bed: 2.5, name: 'Fellers Sump', on: 'Fellers Track', near: [-120, 830], r: 34 },
  ],
  // (what went in and did not come out)
  strays: [['car', -254, -58, 0.9, 0.62, 0.1], ['car', -78, -96, 2.3, 0.8, -0.16], ['car', 58, -46, 4.1, 0.95, 0.2], ['car', 176, -206, 1.2, 0.7, 0.08], ['car', -104, 86, 5.2, 0.66, -0.1], ['car', -120, 270, 0.3, 0.55, 0.06],
    ['car', -452, 741, 2.8, 0.6, 0.12], ['rustdrum', -248, -62, 0.4, 0.4, 0.5], ['tyre', -92, -60, 1, 0.12], ['drum', 66, -52, 2, 0.5, 0.35], ['tyre', 190, -52, 0.2, 0.1], ['rustdrum', -58, 80, 1.1, 0.45, 0.3], ['tyre', -440, 716, 1.9, 0.1]],
  firm: (x, z) => hyp(x - BREAKER.x, z - BREAKER.z) < 270,
  river: { points: MAW_RIVER, widthStart: 9, widthEnd: 20, depthStart: 0.75, depthEnd: 1.6, fords: MAW_FORDS, cut: 2.4, minDrop: 0.003,
    shallows: [{ x: 200, z: 385, r: 190, depth: 0.5, widen: 0.5 }, { x: -60, z: 425, r: 130, depth: 0.5, widen: 0.5 }] },
  trails: trailsOf('maw', MAW_ROUTES),
  landmarks: [
    { type: 'station', style: 'kerala', x: CAMP.x, z: CAMP.z, yaw: 0, sign: 'LAST DRY CAMP' }, { type: 'garage', style: 'kerala', x: CAMP.x - 27, z: CAMP.z - 2, yaw: 0 },
    { type: 'chaistall', x: CAMP.x + 27, z: CAMP.z + 2, yaw: -0.5 }, { type: 'house', x: CAMP.x + 38, z: CAMP.z - 22, yaw: -0.8 }, { type: 'house', x: CAMP.x - 14, z: CAMP.z - 34, yaw: 0.2 }, { type: 'flag', x: CAMP.x + 16, z: CAMP.z + 14, yaw: 0 }, { type: 'logs', x: CAMP.x - 48, z: CAMP.z + 16, yaw: 0.5 },
    { type: 'lookout', name: 'Breaker Hill', x: BREAKER.x + 14, z: BREAKER.z + 12, yaw: 2.6 },
    { type: 'house', name: 'the Fellers\' Hut', x: FELLERS.x + 74, z: FELLERS.z + 26, yaw: -1.2 }, { type: 'logs', x: FELLERS.x + 34, z: FELLERS.z + 24, yaw: 0.9 }, { type: 'logs', x: -360, z: 168, yaw: 0.3 },
  ],
  beacons: [
    { id: 0, name: 'The Maw', x: -40, z: -70 }, { id: 1, name: 'Third Sinker', x: 165, z: -215 }, { id: 2, name: 'Lost Logs', x: -60, z: 66 }, { id: 3, name: 'Breaker Hill', x: BREAKER.x - 2, z: BREAKER.z - 4 },
    { id: 4, name: 'Hungry Mile', x: -480, z: 730 }, { id: 5, name: 'East Ford', x: 552, z: -36 }, { id: 6, name: 'North Rim', x: 200, z: -436 },
  ],
  races: [
    { id: 'drownroad', kind: 'rally', name: 'Drown Road', desc: 'The easy one. Round the south of the basin and over the river to the red hills, most of it under water.',
      trail: 'Drown Road', from: [-560, -110], to: [830, 150], cps: 7, r: 10, par: { gold: 325, silver: 385, bronze: 520 }, prize: 2.4 },
    { id: 'thethroat', kind: 'rally', name: 'The Throat', desc: 'Straight across the Maw. Nothing under you for six hundred metres. No shame in the winch.',
      trail: 'The Throat', from: [-420, -60], to: [470, -48], cps: 5, r: 11, par: { gold: 350, silver: 480, bronze: 780 }, prize: 6 },
    { id: 'hungrymile', kind: 'rally', name: 'Hungry Mile', desc: 'Down the drowned valley, knee deep, with two bogs under the water where you can\'t see them.',
      trail: 'Hungry Mile', from: [-260, 350], to: [-800, 430], cps: 6, r: 10, par: { gold: 285, silver: 335, bronze: 450 }, prize: 4 },
  ],
  modes: { arena: { x: -130, z: 560, yaw: 0 }, hill: { x: BREAKER.x - 2, z: BREAKER.z - 2, r: 16, name: 'Breaker Hill' }, hillStart: [16, 441, 0.28] },
  gen: graded([], {
    track: unmade,
    plain: (x, z) => inBasin(x, z) < 0.95,
    noField: (x, z, r) => miry(x, z) || hyp(x - BREAKER.x, z - BREAKER.z) < 120 || inBasin(x, z) < 1.5,
    prepare({ K, coarseAt }) { K.mile = coarseAt(MILE.x, MILE.z) - 0.5; K.drown = coarseAt(DROWN.x, DROWN.z) - 0.3; },
    fine(x, z, h, K) {
      const e = inBasin(x, z);
      if (e < 1.06) {
        // (its floor: mud in lumps and sags, rafts standing out of it; where a track goes, never more than knee deep)
        let f = FLOOR + 0.62 * fbm(x / 30, z / 30, 3, SEED + 11) + 0.16 * fbm(x / 6, z / 6, 2, SEED + 40) + 1.25 * raft(x, z);
        const d = nearWays(x, z).d;
        if (d < 14) f = lerp(f, clamp(f, WET - 0.3, WET + 0.45), smoothstep(14, 6, d));
        h = lerp(h, f, smoothstep(1.06, 0.93, e));
      }
      const m = inMile(x, z);
      if (m < 1.45) h = lerp(h, K.mile + 0.24 * fbm(x / 10, z / 10, 2, SEED + 41), smoothstep(1.45, 0.95, m));
      const w = inDrown(x, z);
      if (w < 1.4) h = lerp(h, K.drown + 0.2 * fbm(x / 9, z / 9, 2, SEED + 42), smoothstep(1.4, 0.95, w));
      return h;
    },
    water(ctx) {
      const { K, waterRes, setWater } = ctx;
      flood(ctx, MILE, (x, z) => inMile(x, z) < 1.25, K.mile + 0.1);
      flood(ctx, DROWN, (x, z) => inDrown(x, z) < 1.22, K.drown + 0.03);
      // (the basin's water, laid on under the ground that stands over it, so it ends where the two meet: brown, standing in all its low places, ankle deep to knee deep over its tracks)
      for (let x = BASIN.x - 460; x <= BASIN.x + 460; x += waterRes) for (let z = BASIN.z - 380; z <= BASIN.z + 380; z += waterRes) if (inBasin(x, z) < 1.12) setWater(x, z, WET);
    },
    surface: (x, z, h, sl, s, idx, ctx) => churned(ctx, idx, x, z, sl, lie(x, z, h, sl, s), SEED),
    trees(ctx) {
      jungle(ctx, {
        density(x, z, s, h) {
          const e = inBasin(x, z);
          if (hyp(x - CAMP.x, z - CAMP.z) < 40) return 0;
          // (what still lives in the basin lives on its rafts)
          if (e < 1.05) return raft(x, z) > 0.6 ? 0.3 : 0;
          return 0.3 + 0.42 * smoothstep(-0.2, 0.2, fbm(x / 190, z / 190, 2, SEED + 27));
        },
        kind: (pick, x, z, h) => (inBasin(x, z) < 1.05 ? (pick < 0.55 ? SNAG : pick < 0.8 ? TROPIC.bamboo : TROPIC.mango) : mix(pick, wetness(x, z, h) > 0.4 ? 1 : 0)),
      });
      // (the forest that was there: dead on its feet, out in the mud, thicker towards the edges)
      const { trees: T, hAt, trailD, trailW, cellOf, R } = ctx;
      const dead = (box, step, thick) => {
        for (let z = box[2]; z < box[3]; z += step) for (let x = box[0]; x < box[1]; x += step) {
          const px = x + (R() - 0.5) * step, pz = z + (R() - 0.5) * step, roll = R(), h = 4 + 10 * R() * R(), r = 0.12 + h * 0.015, c = cellOf(px, pz);
          if (roll > thick(px, pz) || trailD(c) < trailW(c) + 1.8) continue;
          T.x.push(px); T.y.push(hAt(px, pz) - 0.15); T.z.push(pz); T.h.push(h); T.r.push(r); T.type.push(SNAG);
        }
      };
      dead([-400, 480, -400, 270], 6.5, (x, z) => { const e = inBasin(x, z); return e < 1.03 && raft(x, z) < 0.5 ? 0.05 + 0.3 * smoothstep(0.42, 0.75, vnoise(x / 34, z / 34, SEED + 28)) * smoothstep(0.1, 0.9, e) : 0; });
      dead([-730, -210, 610, 850], 6, (x, z) => (inMile(x, z) < 1.2 ? 0.1 + 0.45 * smoothstep(0.35, 0.65, vnoise(x / 26, z / 26, SEED + 29)) : 0));
      winchTrunks(ctx);
    },
    walls: { ...KERALA_WALLS, logs: (L, wall) => wall(L, -4.2, 0, 4.2, 0, 1.0) },
  }),
});
