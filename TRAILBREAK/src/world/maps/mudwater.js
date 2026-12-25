// The Wilds (world/maps/wilds.js), south-west: Mudwater, where the game starts. A drowned forest on a river's flood
// plain: every way through it is wet, and which way is the question.
//
//   Mudwater Road    the way north, churned to soup by timber trucks: over the river at Camp Ford, past the bogs
//   Esker Track      the dry way round: a gravel ridge the ice left, high above the wet, longer, narrow along its top
//   Drowned Road     the way east, under half a metre of standing water among dead trees for three hundred metres
//   Riverbed Run     up the river itself, in the water, over its stones
//   Blackwater       across the corner of the great bog: momentum, or the winch
//   Swallow Loop     through the deepest bogs of all, one after another
//   The Pits         old clay pits, steep-sided, their floors a metre of slop: a place to play
//   Tower Knoll      a straight hill climb up its face, an easier way down its back
import { SURFACE } from '../../physics/Surfaces.js';
import { graded } from './seams.js';
import { stretch, trailsOf, gauss } from './country.js';
import { WILD, ALPINE, oval, along, nearTo, rim, track, climb, woods, drowned, flood, unmade, clamp, lerp, smoothstep, fbm, ridged, rounded, vnoise, hyp } from './wildland.js';

const SEED = 7310;
export const MUDWATER_AT = [0, 0];
export const LAKE = { x: 520, z: -640, r: 105, lobes: 0.35 };
export const MUDWATER_RIVER = [[470, -575], [410, -470], [330, -390], [190, -315], [30, -240], [-60, -90], [30, 70], [130, 210], [50, 365], [-140, 435], [-330, 385], [-520, 300], [-710, 355], [-870, 465], [-1024, 500]];
export const MUDWATER_FORDS = [[50, 365], [-245, 411], [-520, 300], [-60, -90]];
const BOG = { x: -440, z: -250, rx: 235, rz: 135, rot: 0.3 };
const CAMP = { x: 255, z: 580 }, KNOLL = { x: 730, z: 650 }, MILL = { x: 640, z: -190 }, LANDING = { x: -790, z: 120 };
// the drowned wood: a shallow dish the river backs up into, its water half a metre deep in the middle
const FLOOD = { x: 590, z: 130, rx: 205, rz: 88, rot: -0.12 };
const inFlood = oval(FLOOD);
// the clay pits: [x, z, half-length, half-width, turned, depth m, water m on the floor]
const PITS = [[-420, 720, 44, 26, 0.3, 3.4, 0.25], [-330, 660, 26, 20, 1.1, 2.2, 0], [-505, 655, 30, 19, -0.5, 4.4, 0.5], [-365, 790, 34, 17, 0.1, 2.6, 0.1]]
  .map(([x, z, rx, rz, rot, deep, wet]) => ({ x, z, rx, rz, rot, deep, wet, e: oval({ x, z, rx, rz, rot }, 0.22) }));
const inPits = oval({ x: -412, z: 716, rx: 150, rz: 125 });
// the esker: a ridge of gravel left by a river under the ice, sinuous, steep-sided
const ESKER = rounded([[300, 690], [120, 760], [-90, 720], [-200, 600], [-230, 470], [-250, 330], [-330, 170], [-250, 20], [-310, -80], [-240, -470], [-330, -640], [-300, -800]], 2);
const nearEsker = nearTo(ESKER, 70), nearRiver = nearTo(MUDWATER_RIVER, 90);

/** The flood plain: low, lumpy and wet; the esker across it; a knoll; wooded hills round its outer sides. */
export const mudwaterGround = (x, z) => {
  const wx = x + 50 * fbm(x / 420, z / 420, 2, SEED + 1), wz = z + 50 * fbm(x / 420 + 4.1, z / 420 - 2.7, 2, SEED + 2);
  let h = 40 + 9 * fbm(wx / 300, wz / 300, 3, SEED + 3) + 5.5 * fbm(wx / 95, wz / 95, 2, SEED + 4) + 1.3 * fbm(x / 27, z / 27, 2, SEED + 10);
  // (a gap in the hills where the river leaves, and where the ways on to the other maps go)
  const gap = Math.max(gauss(z - 500, 190) * smoothstep(-500, -900, x), 0);
  h += rim(x, z, { west: 95, south: 105 * (1 - 0.92 * gauss(x + 410, 170) * smoothstep(960, 840, z)) }) * (0.7 + 0.5 * ridged(x / 210, z / 210, 3, SEED + 5)) * (1 - 0.85 * gap);
  h += 42 * smoothstep(-620, -1024, z) * (0.8 + 0.4 * fbm(x / 190, z / 190, 2, SEED + 6)) + 34 * smoothstep(720, 1024, x) * (0.8 + 0.4 * fbm(x / 180, z / 180, 2, SEED + 7));
  const n = nearEsker(x, z), river = nearRiver(x, z).d;
  h += (6.5 + 2.5 * fbm(n.s / 90, 0.5, 2, SEED + 8)) * gauss(n.d, 17) * smoothstep(18, 60, river);
  const k = hyp(x - KNOLL.x, z - KNOLL.z) * (1 + 0.16 * fbm(x / 70, z / 70, 2, SEED + 9));
  h += 60 * smoothstep(210, 20, k);
  return h;
};

export const MUDWATER_ROUTES = {
  'Mudwater Road': track([[CAMP.x, CAMP.z - 32], [130, 470], [50, 365], [-60, 260], [-130, 130], [-165, -40], [-150, -260], [-130, -470], [-190, -700], [-150, -900], [-150, -1024]], { width: 2.3, wander: 3.5, extend: [0, 8] }),
  'Esker Track': track([[CAMP.x - 20, CAMP.z + 20], ...ESKER.slice(1, 3), [-165, 640], [-215, 540], [-243, 455], [-247, 411], [-262, 340], [-330, 170], [-250, 20], [-165, -40]], { width: 1.8, wander: 1.5, surface: SURFACE.GRAVEL, ford: 0.32, mudTracks: 0, mudFields: 0 }),
  'Drowned Road': track([[CAMP.x + 40, CAMP.z - 30], [400, 400], [450, 220], [520, 135], [660, 110], [800, 90], [930, 140], [1024, 150]], { width: 2.1, extend: [0, 8] }),
  'Blackwater Traverse': track([[-130, 130], [-270, -60], [-395, -160], [-500, -300], [-640, -330], [-760, -190], [LANDING.x, LANDING.z - 30]], { wander: 4 }),
  'Widow Ford Track': track([[LANDING.x, LANDING.z - 30], [-700, 230], [-530, 290], [-510, 420], [-470, 560], [-400, 620], [-240, 690], [-90, 640], [80, 640], [CAMP.x - 20, CAMP.z + 20]], { ford: 0.45 }),
  "Sawyer's Track": track([[520, 135], [610, -40], [MILL.x - 30, MILL.z + 20], [690, -420], [680, -640], [600, -800], [420, -790], [240, -690], [40, -640], [-190, -700]], { wander: 4 }),
  'Riverbed Run': climb([...rounded([[MILL.x - 28, MILL.z + 24], [560, -260], [490, -335], [420, -395]], 2), ...along(MUDWATER_RIVER, [352, -405], [-52, -105]), ...rounded([[-85, -62], [-120, -44], [-165, -40]], 2)], { width: 2.2, ford: 0.5, grade: 0.35, natural: false }),
  'Swallow Loop': track([[-190, -700], [-330, -590], [-480, -560], [-620, -640], [-760, -560], [-800, -380], [-760, -190, 'Blackwater Traverse']], { wander: 4.5 }),
  'Pits Track': track([[-400, 620], [-385, 690], [-455, 760], [-400, 830], [-300, 760], [-240, 690]], { wander: 1, grade: 0.5, cut: 0.8, smooth: 4, routeGrade: 0.5 }),
  'Knoll Climb': climb([[560, 470], [600, 520], [640, 562], [690, 612], [KNOLL.x - 12, KNOLL.z - 14]]),
  'Knoll Back Track': track([[KNOLL.x - 12, KNOLL.z - 14], [770, 720], [700, 830], [560, 780], [430, 690], [CAMP.x + 30, CAMP.z + 24]], { wander: 2, routeGrade: 0.3 }),
  'Alder Track': track([[680, -640, "Sawyer's Track"], [830, -720], [880, -520], [800, -340], [880, -140], [800, 90]], { wander: 4 }),
  'North Woods Track': track([[-150, -900], [60, -860], [230, -930], [420, -790]], { wander: 4 }),
  'Heron Track': track([[-130, 130], [60, 20], [230, 40], [330, -110], [500, -110], [610, -40]], { wander: 4, ford: 0.5 }),
  'Knoll Approach': track([[400, 400], [480, 430], [560, 470]], { wander: 1.5 }),
};

const wetness = (x, z, h) => {
  // (wet hollows a truck or three across between wooded hummocks, closer together the lower the land: not a plain of mud)
  const river = smoothstep(60, 12, nearRiver(x, z).d), low = smoothstep(43, 31, h);
  return Math.max(river * 0.7, low * 0.62) + 0.95 * (fbm(x / 38, z / 38, 2, SEED + 20) - 0.06);
};
const tint = (x, z, layer, h, c) => {
  const v = 0.92 + 0.14 * vnoise(x / 23, z / 23, SEED + 30);
  const k = layer === 'grass' ? [0.82, 0.74, 0.52] : layer === 'mud' ? [0.8, 0.72, 0.5] : layer === 'dirt' ? [0.5, 0.41, 0.33]
    : layer === 'forest' ? [0.72, 0.8, 0.86] : layer === 'sand' ? [0.66, 0.64, 0.62] : [0.88, 0.88, 0.86];
  for (let i = 0; i < 3; i++) c[i] *= k[i] * (layer === 'mud' ? 1 : v);
};

export const MUDWATER = stretch({
  ...WILD, id: 'mudwater', water: { peat: 0.85 }, name: 'Mudwater', short: 'Mudwater', seed: SEED,
  blurb: 'A drowned forest on a flood plain: bogs, fords, a road under water.',
  station: { x: CAMP.x, z: CAMP.z, name: 'Mudwater Camp' }, spawn: { x: CAMP.x - 14, z: CAMP.z - 24, yaw: Math.PI }, dealer: 'Mudwater Camp',
  baseHeight: mudwaterGround, roughOf: (h) => clamp((h - 25) / 130, 0.3, 0.8), tint, tintRange: 2,
  puddles: 26, mudFields: 3, rockFields: 0.5, mudTracks: 0.85, deepMud: 1.25,
  deepBogs: [
    { soft: 2.1, name: 'Camp Wallow', on: 'Mudwater Road', near: [150, 480], r: 27 }, { soft: 2.4, name: 'The Pudding', on: 'Mudwater Road', near: [-74, 230], r: 32 },
    { soft: 2.6, name: 'Axle Eater', on: 'Mudwater Road', near: [-150, -280], r: 36 }, { soft: 2.3, name: 'Long Sink', on: 'Mudwater Road', near: [-150, -540], r: 44 },
    { soft: 2.9, name: 'Blackwater', on: 'Blackwater Traverse', near: [-440, -240], r: 62 }, { soft: 2.5, name: 'First Swallow', on: 'Swallow Loop', near: [-350, -580], r: 34 },
    { soft: 2.8, name: 'Second Swallow', on: 'Swallow Loop', near: [-620, -640], r: 42 }, { soft: 3.1, name: 'Old Hungry', on: 'Swallow Loop', near: [-790, -430], r: 48 },
    { soft: 2.4, name: 'Widow\'s Wallow', on: 'Widow Ford Track', near: [-480, 520], r: 32 }, { soft: 2.5, name: 'Heron Mire', on: 'Heron Track', near: [250, -20], r: 40 },
  ],
  atmosphere: { fog: 0.0011, cover: 0.34 }, air: { fog: 0.0011, cover: 0.34, sun: 0.8, sat: 0.92, fade: 260 },
  dustiness: 0.25,
  river: { points: MUDWATER_RIVER, widthStart: 10, widthEnd: 19, depthStart: 0.7, depthEnd: 1.7, fords: MUDWATER_FORDS, cut: 2.6, minDrop: 0.003,
    shallows: [{ x: 190, z: -315, r: 130, depth: 0.42, widen: 0.7 }, { x: 0, z: -190, r: 90, depth: 0.45, widen: 0.5 }] },
  lake: LAKE, bog: BOG,
  trails: trailsOf('mudwater', MUDWATER_ROUTES),
  landmarks: [
    { type: 'station', x: CAMP.x, z: CAMP.z, yaw: Math.PI, sign: 'MUDWATER CAMP' },
    { type: 'garage', x: CAMP.x + 26, z: CAMP.z + 4, yaw: Math.PI }, { type: 'cabin', x: CAMP.x - 34, z: CAMP.z + 16, yaw: 2.6 },
    { type: 'flag', x: CAMP.x + 10, z: CAMP.z - 18, yaw: 0 }, { type: 'logs', x: CAMP.x + 48, z: CAMP.z + 14, yaw: 0.4 },
    { type: 'firetower', name: 'Tower Knoll', x: KNOLL.x + 14, z: KNOLL.z + 8, yaw: 0.4 },
    { type: 'sawmill', name: 'the Old Mill', x: MILL.x, z: MILL.z, yaw: -0.4 }, { type: 'logs', x: MILL.x + 26, z: MILL.z + 18, yaw: 0.6 }, { type: 'logs', x: MILL.x + 30, z: MILL.z - 12, yaw: 0.5 },
    { type: 'cabin', x: LANDING.x - 22, z: LANDING.z + 6, yaw: 1.2 }, { type: 'logs', x: LANDING.x + 6, z: LANDING.z + 34, yaw: 1.5 },
  ],
  beacons: [
    { id: 0, name: 'Camp Ford', x: 26, z: 330 }, { id: 1, name: 'Tower Knoll', x: KNOLL.x + 2, z: KNOLL.z - 8 }, { id: 2, name: 'The Drowned Wood', x: 590, z: 122 },
    { id: 3, name: 'Old Mill', x: MILL.x - 26, z: MILL.z + 32 }, { id: 4, name: 'Blackwater Bog', x: -395, z: -160 }, { id: 5, name: 'River Landing', x: LANDING.x + 6, z: LANDING.z - 24 },
    { id: 6, name: 'Widow Ford', x: -515, z: 336 }, { id: 7, name: 'The Pits', x: -400, z: 640 }, { id: 8, name: 'Swallow Loop', x: -620, z: -636 }, { id: 9, name: 'Stone Run', x: 160, z: -300 },
  ],
  races: [
    { id: 'mudwaterrun', kind: 'rally', name: 'Mudwater Run', desc: 'From the camp through the ford and north up the timber road to the edge of the fells: three deep bogs, no dry line.',
      trail: 'Mudwater Road', from: [130, 470], to: [-150, -900], cps: 7, r: 10, par: { gold: 240, silver: 290, bronze: 360 }, prize: 1.8 },
    { id: 'drownedroad', kind: 'rally', name: 'The Drowned Road', desc: 'East through the flooded wood: keep a steady bow wave and find the bed by its dead trees.',
      trail: 'Drowned Road', from: [400, 400], to: [930, 140], cps: 5, r: 10, par: { gold: 120, silver: 145, bronze: 180 }, prize: 1.5 },
    { id: 'swallowloop', kind: 'rally', name: 'Swallow Loop', desc: 'Round the deepest bogs in Mudwater. Bring a winch.',
      trail: 'Swallow Loop', cps: 6, r: 10, par: { gold: 175, silver: 205, bronze: 235 }, prize: 2.4 },
  ],
  modes: { arena: { x: 94, z: 639, yaw: 0 }, hill: { x: KNOLL.x - 6, z: KNOLL.z - 6, r: 16, name: 'Tower Knoll' }, hillStart: [564, 475] },
  gen: graded([], {
    track: unmade,
    plain: (x, z) => inPits(x, z) < 1.2 || inFlood(x, z) < 1.3,
    noField: (x, z, r) => inPits(x, z) < 1.25 || inFlood(x, z) < 1.5 || hyp(x - KNOLL.x, z - KNOLL.z) < 120,
    prepare({ K, coarseAt }) {
      K.flood = coarseAt(FLOOD.x, FLOOD.z) - 1.2;
      K.pits = PITS.map((p) => { let lo = Infinity; for (let a = 0; a < 8; a++) lo = Math.min(lo, coarseAt(p.x + Math.cos(a * 0.785) * p.rx, p.z + Math.sin(a * 0.785) * p.rz)); return lo - p.deep; });
    },
    fine(x, z, h, K) {
      const e = inFlood(x, z);
      if (e < 1.5) h = lerp(h, K.flood + 0.34 * fbm(x / 11, z / 11, 2, SEED + 40), smoothstep(1.5, 0.95, e));
      // (a pit's floor of slop, its sides cut at the slope a truck can just climb, a lip of spoil round it)
      for (let i = 0; i < PITS.length; i++) {
        const p = PITS[i], q = p.e(x, z);
        if (q > 1.9) continue;
        const f = K.pits[i] + 0.2 * fbm(x / 4, z / 4, 2, SEED + 41);
        h = q < 1.5 ? lerp(h, f, smoothstep(1.5, 0.72, q)) : h;
        h += 0.6 * gauss(q - 1.6, 0.2) * (0.6 + 0.6 * vnoise(x / 9, z / 9, SEED + 42));
      }
      return h;
    },
    water(ctx) {
      const { K, hAt, cellOf, trailD, trailW, waterRes, setWater } = ctx;
      flood(ctx, FLOOD, (x, z) => inFlood(x, z) < 1.28, K.flood + 0.36);
      PITS.forEach((p, i) => { if (p.wet) flood(ctx, p, (x, z) => p.e(x, z) < 1.05, K.pits[i] + p.wet); });
      // (black pools in the low spots of the bog, off the track across it)
      const q = oval(BOG), pts = [], hs = [];
      for (let x = BOG.x - BOG.rx; x <= BOG.x + BOG.rx; x += waterRes) for (let z = BOG.z - BOG.rx; z <= BOG.z + BOG.rx; z += waterRes) {
        const i = cellOf(x, z);
        if (q(x, z) > 0.92 || trailD(i) < trailW(i) + 2) continue;
        pts.push(x, z); hs.push(hAt(x, z));
      }
      const level = [...hs].sort((a, b) => a - b)[Math.floor(hs.length * 0.4)] + 0.05;
      for (let i = 0; i < hs.length; i++) if (hs[i] < level) setWater(pts[2 * i], pts[2 * i + 1], level);
    },
    surface(x, z, h, sl, s) {
      for (const p of PITS) { const q = p.e(x, z); if (q < 1.7) return q < 0.95 ? SURFACE.MUD : SURFACE.DIRT; }
      if (inPits(x, z) < 1) return vnoise(x / 9, z / 9, SEED + 26) > 0.42 ? SURFACE.DIRT : SURFACE.MUD;
      if (inFlood(x, z) < 1.15) return SURFACE.MUD;
      if (s === SURFACE.ROCK || s === SURFACE.RIVERBED || s === SURFACE.SAND || s === SURFACE.GRAVEL) return s;
      if (hyp(x - CAMP.x, z - CAMP.z) < 30 + 9 * fbm(x / 13, z / 13, 2, SEED + 28) || hyp(x - MILL.x, z - MILL.z) < 34 + 9 * fbm(x / 13, z / 13, 2, SEED + 28)) return vnoise(x / 9, z / 9, SEED + 21) > 0.62 ? SURFACE.DIRT : SURFACE.MUD;
      if (nearEsker(x, z).d < 15 && h > 41) return vnoise(x / 6, z / 6, SEED + 22) > 0.55 ? SURFACE.GRAVEL : SURFACE.GRASS;
      return sl < 0.35 && wetness(x, z, h) > 0.5 ? SURFACE.MUD : s === SURFACE.DIRT && vnoise(x / 9, z / 9, SEED + 23) > 0.5 ? SURFACE.GRASS : s;
    },
    trees(ctx) {
      woods(ctx, {
        density(x, z, s, h) {
          const camp = hyp(x - CAMP.x, z - CAMP.z);
          if (camp < 36 || inPits(x, z) < 0.95 || inFlood(x, z) < 1.1) return 0;
          const wet = wetness(x, z, h), stand = smoothstep(-0.12, 0.22, fbm(x / 210, z / 210, 2, SEED + 24));
          return Math.max(wet > 0.45 ? 0.1 + 0.16 * stand : 0.13 + 0.36 * stand, 0.5 * smoothstep(150, 90, camp));
        },
        kind(pick, x, z, h) {
          if (wetness(x, z, h) > 0.4) return pick < 0.45 ? ALPINE.birch : pick < 0.8 ? ALPINE.snag : ALPINE.spruce;
          return pick < 0.38 ? ALPINE.spruce : pick < 0.66 ? ALPINE.pine : pick < 0.82 ? ALPINE.birch : pick < 0.95 ? ALPINE.fir : ALPINE.snag;
        },
      });
      drowned(ctx, { x0: 360, x1: 820, z0: 0, z1: 260 }, (x, z) => (inFlood(x, z) < 1.25 ? 0.5 * smoothstep(0.3, 0.6, vnoise(x / 26, z / 26, SEED + 25)) + 0.12 : 0), 6);
      drowned(ctx, { x0: -700, x1: -190, z0: -470, z1: -30 }, (x, z) => 0.08 + 0.3 * smoothstep(0.5, 0.75, vnoise(x / 30, z / 30, SEED + 27)));
    },
    walls: {
      logs: (L, wall) => wall(L, -4.2, 0, 4.2, 0, 1.0),
      sawmill: (L, wall) => { for (const [a, b] of [[-6, -4], [6, -4], [-6, 4], [6, 4]]) wall(L, a, b, a, b, 0.3); wall(L, -4.5, 0, 4.5, 0, 0.6); },
    },
  }),
});
