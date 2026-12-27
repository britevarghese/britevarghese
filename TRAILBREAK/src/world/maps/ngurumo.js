// Ngurumo: thunder, in the language of the people who live beside it, for what comes over it in the afternoons and for
// what the lions do at night. One map: the open plain, the dry river across it, granite kopjes standing out of the grass,
// fever trees round the water, and everybody who lives here going about their day (src/game/wild/Wild.js).
//
//   Camp Road        in from the west to the camp
//   Plains Road      out across the grass to the big waterhole and the river
//   The Korongo      up the bed of the river itself: sand, half a wheel deep, between two banks
//   Simba Track      round the lions' rocks, and over the shoulder of them
//   Black Cotton     the low ground in the south-east: a road when it is dry. Only when it is dry
//   Fever Road       through the yellow trees, where the ground never quite sets
//   Baobab Track     along the old trees on the rise
//   The Crossing     where the herds go over: both banks trodden down, everything else straight up
//   Escarpment       up the wall in the north on what falls off it
//
// How it drives: hard, fast and corrugated until it rains. Then the black soil balls up round the wheels, and twenty
// minutes' rain in the hills comes down the river all at once (map.spate). The storms come by themselves.
import { SURFACE } from '../../physics/Surfaces.js';
import { graded } from './seams.js';
import { rng } from '../Noise.js';
import { stretch, trailsOf } from './country.js';
import { spline } from '../WorldGen.js';
import { WILD, oval, nearTo, rim, track, climb, clamp, lerp, smoothstep, fbm, ridged, vnoise, hyp } from './wildland.js';

const SEED = 81020;
export const NGURUMO_AT = [0, 0];
const CAMP = { x: -640, z: 470 };
export const KORONGO = [[1040, -640], [860, -560], [700, -430], [560, -390], [430, -270], [400, -120], [270, -30], [110, 0], [10, 110], [-40, 260], [-10, 420], [-110, 560], [-190, 700], [-160, 850], [-240, 1040]];
const nearRiver = nearTo(spline(KORONGO, 8), 200);
/** The kopjes: [x, z, how far across, how high, turned]. */
export const KOPJES = [[250, -470, 74, 40, 0.3], [330, -545, 46, 25, 1.2], [-260, -130, 52, 30, 0.8], [-880, -120, 66, 34, 0.1], [600, 220, 48, 27, 1.9], [-430, 800, 58, 31, 0.5], [690, 300, 30, 15, 0.2], [-300, -60, 28, 14, 2]];
const SIMBA = KOPJES[0];
const POOLS = [{ x: -330, z: 230, rx: 58, rz: 41, rot: 0.3 }, { x: 640, z: -110, rx: 36, rz: 27, rot: -0.4 }].map((o) => Object.assign(oval(o, 0.25), o));
const pool = (x, z) => { for (const p of POOLS) { const e = p(x, z); if (e < 2.6) return [e, p]; } return null; };
const COTTON = oval({ x: 560, z: 660, rx: 330, rz: 230, rot: -0.25 }, 0.35), FEVER = oval({ x: -330, z: 250, rx: 200, rz: 150, rot: 0.2 }, 0.35);
export const NGURUMO_FORDS = [[430, -270], [110, 0], [-10, 420]];

const base = (x, z) => {
  let h = 74 + 13 * fbm(x / 420, z / 420, 3, SEED + 1) + 3.4 * fbm(x / 130, z / 130, 2, SEED + 2) + 9 * smoothstep(-200, -900, x) - 0.004 * z;
  const r = nearRiver(x, z), fall = 60 + 16 * smoothstep(900, -900, z) * 1; h = lerp(h, fall + 4 + 0.05 * r.d, smoothstep(190, 40, r.d));
  h = lerp(h, 65 + 0.8 * fbm(x / 90, z / 90, 2, SEED + 3), smoothstep(1.15, 0.7, COTTON(x, z)) * smoothstep(30, 90, r.d));
  // the escarpment along the north; low hills the other ways
  const s = smoothstep(-640 + 60 * fbm(x / 260, 0, 2, SEED + 4), -900, z); h += 118 * s ** 1.25 * (0.86 + 0.28 * ridged(x / 170, z / 170, 3, SEED + 5)) * smoothstep(30, 200, r.d);
  return h + rim(x, z, { west: 30, east: 38, north: 40, south: 26 }) * (0.7 + 0.5 * ridged(x / 240, z / 240, 2, SEED + 6)) * smoothstep(40, 160, r.d);
};
const POOL_Y = POOLS.map((p) => base(p.x, p.z) - 1.4);
export const ngurumoGround = (x, z) => {
  let h = base(x, z);
  for (const [kx, kz, r, y, rot] of KOPJES) { const c = Math.cos(rot), s = Math.sin(rot), dx = x - kx, dz = z - kz, d = hyp((dx * c + dz * s) / 1.25, -dx * s + dz * c) / r * (1 + 0.24 * fbm(x / 21, z / 21, 3, SEED + 7)); if (d < 1.4) h += y * smoothstep(1.05, 0.2, d) ** 0.8 * (0.8 + 0.35 * ridged(x / 15, z / 15, 2, SEED + 8)); }
  POOLS.forEach((p, i) => { const e = p(x, z); if (e < 2.6) h = lerp(h, POOL_Y[i] - 1.1 + 1.3 * smoothstep(0.15, 1.02, e) + 1.2 * smoothstep(1.02, 2.4, e), smoothstep(2.6, 1.4, e)); });
  const d = hyp(x - CAMP.x, z - CAMP.z); return d < 150 ? lerp(h, base(CAMP.x, CAMP.z) + 0.6, smoothstep(150, 55, d)) : h;
};

const C0 = [CAMP.x + 6, CAMP.z + 34];
export const NGURUMO_ROUTES = {
  'Camp Road': track([[-1024, 640], [-900, 610], [-770, 540], C0], { width: 2.8, routeGrade: 0.1, extend: [8, 0] }),
  'Plains Road': track([[...C0, 'Camp Road'], [-500, 390], [-400, 330], [-240, 160], [-100, 60], [110, 0], [280, 70], [450, 40], [570, -30], [720, -40], [860, -160]], { width: 2.6, wander: 3, routeGrade: 0.14, ford: 0.4 }),
  'Simba Track': track([[-100, 60, 'Plains Road'], [-120, -90], [-20, -270], [100, -380], [180, -384], [268, -380], [350, -428], [420, -500], [470, -400], [430, -270], [470, -130], [570, -30, 'Plains Road']], { width: 2.2, wander: 3, routeGrade: 0.24, ford: 0.4 }),
  // (out of the river again where its run ends, and round to the camp)
  'Korongo Way Out': track([[-167, 794, 'The Korongo'], [-300, 770], [-420, 690], [-520, 600], [...C0, 'Camp Road']], { width: 2.4, wander: 3, routeGrade: 0.2 }),
  'The Crossing': track([[...C0, 'Camp Road'], [-480, 540], [-330, 500], [-160, 430], [-10, 420], [130, 440], [260, 520]], { width: 2.4, wander: 3, routeGrade: 0.18, ford: 0.4 }),
  'Black Cotton': track([[260, 520, 'The Crossing'], [390, 580], [500, 680], [640, 740], [780, 700], [800, 560], [700, 440], [560, 340], [480, 180], [450, 40, 'Plains Road']], { width: 2.4, wander: 4, routeGrade: 0.2 }),
  'Fever Road': track([[-400, 330, 'Plains Road'], [-440, 230], [-390, 130], [-300, 120], [-220, 210], [-250, 330], [-330, 500, 'The Crossing']], { width: 2.1, wander: 4, routeGrade: 0.2 }),
  'Baobab Track': track([[-480, 390, 'Plains Road'], [-600, 220], [-700, 60], [-770, -100], [-740, -290], [-560, -380], [-380, -330], [-220, -230], [-120, -90, 'Simba Track']], { width: 2.2, wander: 5, routeGrade: 0.2 }),
  'Escarpment': track([[-560, -380, 'Baobab Track'], [-570, -540], [-440, -640], [-310, -714], [-170, -782], [-30, -846], [120, -872], [246, -840]], { width: 2.1, wander: 2, routeGrade: 0.3, grade: 0.42 }),
  'The Korongo': climb([[110, 0, 'Plains Road'], ...spline(KORONGO, 8).filter((_, i) => i % 5 === 0).filter(([x, z]) => z > 24 && z < 830).map(([x, z]) => [Math.round(x), Math.round(z)])], { width: 2.4, natural: false, grade: 0.12, cut: 0.4, shoulder: 1, smooth: 3 }),
};

/** Where whoever is hot lies down: under these, the grass is worn short. */
const SHADE = [[-420, 170], [-250, 160], [-60, 330], [40, 180], [230, -90], [420, -200], [SIMBA[0] - 60, SIMBA[1] + 50], [-720, 0], [-100, 610], [640, 200]];
const worn = (x, z) => { let k = 1; for (const [a, b] of SHADE) { const d = hyp(x - a, z - b); if (d < 46) k = Math.min(k, 0.24 + 0.76 * smoothstep(22, 46, d)); } return k; };
/** How high the grass stands (render/Grass.js: times a meadow's): over a truck's bonnet on the plain, short where it is grazed. */
const sward = (x, z) => { const p = pool(x, z), n = fbm(x / 95, z / 95, 3, SEED + 50); return worn(x, z) * (1.2 + 2.0 * smoothstep(-0.22, 0.18, n)) * (p ? smoothstep(1.4, 2.6, p[0]) * 0.75 + 0.25 : 1) * (1 - 0.72 * smoothstep(150, 70, hyp(x - CAMP.x, z - CAMP.z))) * (1 - 0.55 * smoothstep(-620, -760, z)); };
const tint = (x, z, layer, h, c) => {
  const v = 0.9 + 0.2 * vnoise(x / 31, z / 31, SEED + 30), cot = smoothstep(1.1, 0.8, COTTON(x, z)), green = Math.max(smoothstep(60, 14, nearRiver(x, z).d), smoothstep(1.2, 0.7, FEVER(x, z)));
  const k = layer === 'grass' ? [lerp(1.2, 0.86, green), lerp(1.02, 0.98, green), lerp(0.72, 0.6, green)] : layer === 'dirt' ? [lerp(1.45, 0.5, cot), lerp(1.16, 0.5, cot), lerp(0.92, 0.5, cot)] : layer === 'mud' ? [lerp(0.95, 0.5, cot), lerp(0.85, 0.5, cot), lerp(0.74, 0.5, cot)] : layer === 'rock' ? [1.12, 0.98, 0.88] : layer === 'sand' ? [1.06, 0.98, 0.86] : [1.05, 0.92, 0.8];
  for (let i = 0; i < 3; i++) c[i] *= k[i] * v;
};
/** Aardvarks: a hole a wheel goes into to the axle, wherever there were ants. */
const HOLES = (() => { const R = rng(SEED + 70), out = []; for (let i = 0; i < 260; i++) { const x = (R() - 0.5) * 1800, z = (R() - 0.5) * 1700; if (nearRiver(x, z).d > 40 && z > -560 && hyp(x - CAMP.x, z - CAMP.z) > 130) out.push([x, z, 0.9 + 0.5 * R()]); } const g = new Map(); for (const o of out) { const k = `${Math.floor(o[0] / 40)},${Math.floor(o[1] / 40)}`; (g.get(k) || g.set(k, []).get(k)).push(o); } return (x, z) => { let d = 0; const i = Math.floor(x / 40), k = Math.floor(z / 40); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const o of g.get(`${i + a},${k + b}`) || []) { const q = hyp(x - o[0], z - o[1]) / o[2]; if (q < 3) d += -0.52 * smoothstep(1.3, 0.5, q) + 0.2 * smoothstep(1.2, 1.7, q) * smoothstep(2.9, 1.9, q); } return d; }; })();

export const NGURUMO = stretch({
  ...WILD, id: 'ngurumo', name: 'Ngurumo Plains', short: 'Ngurumo', seed: SEED, res: 1, ground: 'savanna', trees: 'savanna', young: null, build: 'bush',
  blurb: 'Grass to the bonnet, a river of sand, granite rocks with lions on them, and thunder most afternoons.',
  altitude: 1350,
  station: { x: CAMP.x, z: CAMP.z, name: 'Ngurumo Camp' }, spawn: { x: CAMP.x + 26, z: CAMP.z + 24, yaw: Math.PI / 2 }, dealer: 'Ngurumo Camp',
  sheer: 12, baseHeight: ngurumoGround, roughOf: () => 0.12, tint, tintRange: 2, rockTint: true, sward,
  river: { points: KORONGO, widthStart: 13, widthEnd: 22, depthStart: 1.5, depthEnd: 1.9, fords: NGURUMO_FORDS, cut: 3.0, minDrop: 0.006, bank: 0.42, valley: 34 },
  // (the river's water stands `drop` m under where a flood brings it: nothing but sand, until there has been rain enough; the pools keep theirs)
  spate: { drop: 3.2, still: (x, z) => !!pool(x, z) }, water: { silt: [0.2, 0.125, 0.07] },
  slick: 0.6, loose: SURFACE.SAND, powder: (x, z) => 1 + 0.6 * smoothstep(0.5, 0.8, vnoise(x / 40, z / 40, SEED + 60)), trodden: 1, deepMud: 1.5, trackSoft: 1.5,
  mudTracks: 0.05, puddles: 3, mudFields: 0, looseRocks: 1.2, rockFields: 0.2, crossings: true, dustiness: 1.45,
  deepBogs: [{ soft: 3.6, name: 'Black Cotton', on: 'Black Cotton', near: [640, 740], r: 34 }, { soft: 2.6, name: 'the Fever Wallow', on: 'Fever Road', near: [-440, 230], r: 20 }],
  under: { bush: 0.5, fern: 0, reed: 0.35 }, farWoods: 0.12, farLand: [0.36, 0.28, 0.13], farGround: { low: 'grass' }, trailWoods: false, windDir: [-0.85, 0.5],
  pads: { ...WILD.pads, windpump: 6, hide: 5, boma: 20, manyatta: 0 },
  roadside: { ...WILD.roadside, markers: 170, gauges: true }, mudTint: [0.2, 0.165, 0.13],
  dust: { ...WILD.dust, [SURFACE.DIRT]: [0.56, 0.4, 0.27], [SURFACE.GRAVEL]: [0.55, 0.43, 0.31], [SURFACE.SAND]: [0.62, 0.52, 0.38], [SURFACE.GRASS]: [0.55, 0.44, 0.29], [SURFACE.MUD]: [0.2, 0.17, 0.14] },
  atmosphere: { fog: 0.0006, cover: 0.62 }, air: { fog: 0.0006, cover: 0.62, sun: 1.05, sat: 1.07, fade: 240 },
  plumes: [[CAMP.x + 20, CAMP.z + 12, 'smoke', 0.6, 0.6], [-806, 64, 'smoke', 0.7, 2.2]],
  trails: trailsOf('ngurumo', NGURUMO_ROUTES),
  landmarks: [
    { type: 'station', x: CAMP.x, z: CAMP.z, yaw: 0, sign: 'NGURUMO CAMP' }, { type: 'garage', x: CAMP.x - 34, z: CAMP.z - 2, yaw: 0 }, { type: 'cabin', x: CAMP.x + 30, z: CAMP.z - 16, yaw: -0.5 }, { type: 'cabin', x: CAMP.x + 34, z: CAMP.z - 36, yaw: -0.4 }, { type: 'cabin', x: CAMP.x + 14, z: CAMP.z - 27, yaw: -0.1 }, { type: 'flag', x: CAMP.x + 16, z: CAMP.z + 10, yaw: 0 },
    { type: 'windpump', name: 'the windpump', x: -270, z: 296, yaw: 0.4 }, { type: 'windpump', name: 'East Pump', x: 690, z: -78, yaw: -0.8 }, { type: 'boma', name: 'the manyatta', x: -806, z: 64, yaw: 1.4 }, { type: 'hide', name: 'the Hide', x: -296, z: 158, yaw: 0.35 },
    { type: 'lookout', name: 'Simba Kopje', x: SIMBA[0] + 4, z: SIMBA[1] - 6, yaw: 0.4 }, { type: 'mast', name: 'the Escarpment mast', x: 274, z: -873, yaw: 0.2 }, { type: 'cabin', name: "the rangers' post", x: 880, z: -140, yaw: -1.2 },
  ],
  beacons: [
    { id: 0, name: 'The Waterhole', x: -258, z: 252 }, { id: 1, name: 'Simba Kopje', x: SIMBA[0] - 48, z: SIMBA[1] + 56 }, { id: 2, name: 'The Crossing', x: 30, z: 424 }, { id: 3, name: 'Black Cotton', x: 640, z: 716 },
    { id: 4, name: 'Old Baobab', x: -716, z: -40 }, { id: 5, name: 'Escarpment Top', x: 246, z: -824 }, { id: 6, name: 'Fever Trees', x: -424, z: 160 }, { id: 7, name: 'East Pump', x: 706, z: -58 },
  ],
  races: [
    { id: 'korongo', kind: 'rally', name: 'The Korongo', desc: 'Down the river. If you can hear it, you are too late.', trail: 'The Korongo', cps: 7, r: 10, par: { gold: 64, silver: 80, bronze: 105 }, prize: 2.8 },
    { id: 'simba', kind: 'rally', name: 'Simba Track', desc: 'Round the lions\' rocks. They will be on them.', trail: 'Simba Track', cps: 7, r: 11, par: { gold: 155, silver: 200, bronze: 270 }, prize: 2.3 },
    { id: 'cotton', kind: 'rally', name: 'Black Cotton', desc: 'A fast road over black soil. Look at the sky first.', trail: 'Black Cotton', cps: 7, r: 11, par: { gold: 155, silver: 195, bronze: 265 }, prize: 2.6 },
    { id: 'escarpment', kind: 'rally', name: 'Escarpment', desc: 'Up the wall on what has come off it.', trail: 'Escarpment', cps: 6, r: 10, par: { gold: 260, silver: 305, bronze: 350 }, prize: 2.8 },
  ],
  modes: { arena: { x: -120, z: 760, yaw: 0 }, hill: { x: 246, z: -840, r: 16, name: 'Escarpment Top' }, hillStart: [15, -848, 1.5] },
  // who lives here (src/game/wild/Wild.js). plains: African elephants, their ears and tusks the size they come
  wild: {
    plains: true,
    water: [[-330, 230, 50], [640, -110, 32]], glade: [[-120, 300], [60, 300], [300, 300], [200, 640], [-520, 40], [-100, -400], [560, 560], [820, -300], [-600, 700], [350, -80]], lick: [[-180, -40]],
    shade: SHADE,
    herds: [
      { kind: 'elephant', at: [-420, 150], name: 'the Fever herd', of: { leader: 1, mother: 2, female: 1, young: 3 } }, { kind: 'elephant', at: [560, -190], name: 'two old bulls', of: { male: 2 } },
      { kind: 'lion', at: [SIMBA[0] - 50, SIMBA[1] + 60], name: 'the Kopje pride', of: { male: 1, leader: 1, mother: 2, female: 1, young: 3 } }, { kind: 'lion', at: [-300, -20], name: 'two brothers', of: { male: 2 } },
      { kind: 'gnu', at: [120, 330], of: { leader: 1, male: 3, mother: 5, female: 6, young: 5 } }, { kind: 'gnu', at: [-160, 420], of: { leader: 1, male: 2, mother: 4, female: 5, young: 4 } }, { kind: 'zebra', at: [40, 240], of: { leader: 1, male: 1, mother: 4, female: 3, young: 3 } }, { kind: 'zebra', at: [-520, -30], of: { leader: 1, mother: 3, female: 2, young: 2 } },
      { kind: 'gazelle', at: [260, 300], of: { leader: 1, male: 2, mother: 3, female: 5, young: 3 } }, { kind: 'gazelle', at: [-100, -330], of: { leader: 1, male: 1, mother: 3, female: 3, young: 2 } }, { kind: 'gazelle', at: [520, 520], of: { leader: 1, male: 1, mother: 2, female: 4, young: 2 } },
      { kind: 'buffalo', at: [-500, 640], of: { leader: 1, male: 3, mother: 3, female: 3, young: 3 } }, { kind: 'giraffe', at: [-640, 120], of: { leader: 1, mother: 2, female: 1, young: 1 } }, { kind: 'giraffe', at: [600, 120], of: { male: 1, female: 2 } },
      { kind: 'croc', at: [-338, 236], of: { male: 1, female: 1 } }, { kind: 'leopard', at: [-60, 560], name: 'the river leopard', of: { female: 1 } }, { kind: 'boar', at: [-240, 380], of: { male: 1, mother: 1, young: 3 } },
    ],
  },
  gen: graded([], {
    track(s, sl, x, z) { if (s === SURFACE.RIVERBED || (x !== undefined && nearRiver(x, z).d < 15)) return SURFACE.SAND; if (s === SURFACE.MUD || s === SURFACE.SAND || x === undefined) return s; const n = fbm(x / 15, z / 15, 2, SEED + 51); return z < -620 && n > 0 ? (n > 0.22 ? SURFACE.ROCK : SURFACE.GRAVEL) : n > 0.24 ? SURFACE.GRAVEL : SURFACE.DIRT; },
    plain: (x, z) => z > -600, noField: (x, z) => hyp(x - CAMP.x, z - CAMP.z) < 130 || !!pool(x, z) || nearRiver(x, z).d < 40,
    fine(x, z, h, ctx) {
      const p = pool(x, z), foot = p ? smoothstep(0.95, 1.1, p[0]) * smoothstep(2.4, 1.6, p[0]) : 0, q = COTTON(x, z);
      // (the black ground heaves and cracks as it dries, in hummocks a wheel apart: a map of old puddles)
      return h - 0.15 * foot * smoothstep(0.6, 0.8, vnoise(x / 1.9, z / 1.9, SEED + 41)) + (q < 1 ? 0.13 * smoothstep(1, 0.8, q) * fbm(x / 3.4, z / 3.4, 2, SEED + 42) : 0) + HOLES(x, z);
    },
    water({ setWater, waterRes }) { POOLS.forEach((p, i) => { for (let x = p.x - 110; x <= p.x + 110; x += waterRes) for (let z = p.z - 110; z <= p.z + 110; z += waterRes) if (p(x, z) < 1.8) setWater(x, z, POOL_Y[i] - 0.1); }); },
    surface(x, z, h, sl, s) {
      const p = pool(x, z), n = fbm(x / 26, z / 26, 3, SEED + 44), m = fbm(x / 110, z / 110, 3, SEED + 45);
      if (p && p[0] < 1.5 + 0.5 * n) return SURFACE.MUD;
      if (s === SURFACE.RIVERBED || s === SURFACE.SAND) return nearRiver(x, z).d < 34 ? SURFACE.SAND : SURFACE.GRASS;
      for (const [kx, kz, r] of KOPJES) { const d = hyp(x - kx, z - kz) / r; if (d < 1.25 && (sl > 0.42 || (d < 0.75 && n > -0.12))) return SURFACE.ROCK; }
      if (sl > 0.75) return SURFACE.ROCK; if (z < -640 && sl > 0.45) return n > 0 ? SURFACE.ROCK : SURFACE.GRAVEL;
      if (hyp(x - CAMP.x, z - CAMP.z) < 62) return SURFACE.DIRT; if (COTTON(x, z) < 0.95 && n > 0.13) return SURFACE.DIRT;
      if (p && p[0] < 2.4 + n) return SURFACE.DIRT; return m + 0.4 * n > 0.27 ? SURFACE.DIRT : SURFACE.GRASS;
    },
    boulders(ctx, add) {
      const { cellOf, trailD, trailW } = ctx, R = rng(SEED + 99);
      for (const [kx, kz, r, y] of KOPJES) for (let i = 0; i < r * 5; i++) { const a = R() * 6.283, d = r * 1.3 * Math.sqrt(R()), x = kx + Math.cos(a) * d, z = kz + Math.sin(a) * d, c = cellOf(x, z), q = R(), k = R(); if (trailD(c) < trailW(c) + 0.7) { if (k < 0.16) add(x, z, 0.16 + 0.24 * q, 0.42); } else if (trailD(c) > trailW(c) + 2 || q < 0.4) add(x, z, 0.4 + (1.4 + y / 14) * q * q, 0.3); }
      for (let i = 0; i < 1100; i++) { const x = (R() - 0.5) * 2000, z = -640 - R() * 260, c = cellOf(x, z), q = R(), k = R(); if (trailD(c) < trailW(c) + 0.7) { if (k < 0.3) add(x, z, 0.15 + 0.25 * q, 0.42); } else add(x, z, 0.3 + 1.6 * q * q * q, 0.32); }
    },
    trees(ctx) {
      const { trees: T, hAt, trailD, trailW, cellOf, R, clear, surf } = ctx, put = (x, z, type, h, r) => { T.x.push(x); T.y.push(hAt(x, z)); T.z.push(z); T.h.push(h); T.r.push(r); T.type.push(type); };
      const open = (x, z, m = 2.5) => { const c = cellOf(x, z); return !(Math.abs(x) > 1010 || Math.abs(z) > 1010 || trailD(c) < trailW(c) + m || clear.some(([cx, cz, cr]) => hyp(x - cx, z - cz) < cr) || surf[c] === SURFACE.ROCK || surf[c] === SURFACE.MUD); };
      // (acacias in loose groves, a few alone; the river's broad trees and the fever trees; baobabs on the western rise)
      for (let i = 0; i < 6200; i++) {
        const x = (R() - 0.5) * 2020, z = (R() - 0.5) * 2020, p = R(), h = R(), r = nearRiver(x, z).d, q = pool(x, z), f = FEVER(x, z); if (r < 13 || !open(x, z) || (q && q[0] < 1.6)) continue;
        if (r < 34) { if (p < 0.5) put(x, z, p < 0.28 ? 4 : p < 0.4 ? 0 : 1, 7 + 7 * h, 0.3 + 0.16 * h); continue; }
        if (f < 1) { if (p < 0.4) put(x, z, 1, 9 + 7 * h, 0.24 + 0.1 * h); continue; }
        const g = fbm(x / 130, z / 130, 3, SEED + 47); if (COTTON(x, z) < 1 ? p < 0.03 : p < 0.05 + 0.5 * smoothstep(0.08, 0.34, g)) put(x, z, p < 0.012 ? 3 : 0, 5 + 5.5 * h, 0.17 + 0.1 * h);
      }
      for (let i = 0; i < 130; i++) { const x = -960 + R() * 460, z = -420 + R() * 560, h = R(); if (open(x, z, 6) && R() < 0.34) put(x, z, 2, 11 + 7 * h, 1.5 + 0.8 * h); }
    },
    walls: {
      cabin: (L, wall) => { for (let k = 0; k < 10; k++) { const a = (k + 0.5) / 10 * 6.283; if (Math.abs(a - 1.571) < 0.4) continue; wall(L, Math.cos(a) * 2.7, Math.sin(a) * 2.7, Math.cos(a + 0.62) * 2.7, Math.sin(a + 0.62) * 2.7); } }, windpump: (L, wall) => { wall(L, -1.2, -1.2, 1.2, 1.2); wall(L, 3.4, 0.4, 3.4, 0.4, 1.6); }, hide: (L, wall) => { for (const x of [-1.6, 1.6]) for (const z of [-1.4, 1.4]) wall(L, x, z, x, z, 0.15); },
      boma: (L, wall) => { for (let k = 0; k < 22; k++) { const a = k / 24 * 6.283 + 1.83, b = a + 6.283 / 24; wall(L, Math.cos(a) * 18, Math.sin(a) * 18, Math.cos(b) * 18, Math.sin(b) * 18); } },
    },
  }),
});

/** Ngurumo, as the lobby and the rooms know it. storms: they come by the clock (core/Game.js): one every so many seconds, that long. */
export const NGURUMO_REGIONS = [{ id: 'ngurumo', map: NGURUMO, at: NGURUMO_AT }];
export const NGURUMO_DEF = {
  id: 'savanna', name: 'Ngurumo', short: 'Ngurumo', level: 'Wild', storm: 'rain', storms: { every: 840, last: 190 },
  blurb: 'The plains: grass to the bonnet, a river of sand, granite rocks with lions on them. Gnu and zebra in their herds, elephants, giraffes, buffalo, gazelles and a leopard, all with minds of their own. Thunder most afternoons.',
  note: 'The storms come by themselves. When one breaks, the black soil stops being a road, and not long after that the river stops being sand: get out of the bed before the water gets in. Give a herd room, and an elephant more.',
  tagline: 'Thunder, in the language of the people who live beside it.',
  start: 'ngurumo', dealer: NGURUMO.dealer, atmosphere: NGURUMO.atmosphere,
  races: [
    { id: 'bigfive', kind: 'rally', name: 'The Long Look', desc: 'The waterhole, the lions\' rocks, the river and the black ground, and back to camp for tea.', via: [[-634, 504], [-300, 120], [110, 0], [268, -380], [570, -30], [480, 180], [780, 700], [260, 520], [-160, 430], [-634, 504]], cps: 18, r: 12, par: { gold: 640, silver: 815, bronze: 1100 }, prize: 5 },
  ],
};
