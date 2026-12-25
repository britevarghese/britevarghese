// Sunhammer (world/maps/dunes.js), south: the Sand Sea. Dunes as far as there is anything, a gravel corridor through
// them, one well.
//
//   Caravan Road     along the corridor between the two dune fields: hard gravel, the only easy way
//   Crest Line       straight over eleven dunes, one after another, none of them seen over
//   The Anvil        up the great star dune by its south arm: ninety metres of sand
//   Anvil Drop       down its slip face. It is steeper than it looks, and it looks it
//   The Bowls        round the hollows among the big dunes: keep it on the walls and never stop at the bottom
//   Old Well Track   to the dead village the sand has half buried
//   Fesh Fesh        across the dust plain: fine as flour, axle deep
import { SURFACE } from '../../physics/Surfaces.js';
import { graded } from './seams.js';
import { stretch, trailsOf } from './country.js';
import { ARID, WIND, dunes, sandTint, thorns, palms, oval, nearTo, rim, track, climb, clamp, lerp, smoothstep, fbm, ridged, vnoise, hyp } from './sandland.js';

const SEED = 20310;
export const SANDSEA_AT = [0, 0];
const CAMP = { x: -640, z: 470 }, POOL = { x: -700, z: 556, rx: 26, rz: 17, rot: 0.5 }, inPool = oval(POOL, 0.25), POOL_Y = 58.4;
const ANVIL = { x: 330, z: -330, r: 330, h: 88 }, RUIN = { x: -420, z: -560 };
/** The corridor: gravel swept bare by the wind, north-west to south-east between the dune fields. */
const GASSI = [[-1080, 560], [-760, 500], [-430, 470], [-120, 330], [180, 250], [470, 260], [760, 380], [1080, 420]], nearGassi = nearTo(GASSI, 210);
const NORTHWAY = [[-430, 470], [-520, 200], [-640, -80], [-560, -330], [-600, -620], [-520, -1080]], nearNorth = nearTo(NORTHWAY, 170);
const FESH = { x: -770, z: -250, rx: 150, rz: 210, rot: 0.3 }, inFesh = oval(FESH, 0.25);
const gassi = (x, z) => { const a = nearGassi(x, z).d * (1 + 0.5 * fbm(x / 120, z / 120, 2, SEED + 20)), b = nearNorth(x, z).d * (1 + 0.5 * fbm(x / 120, z / 120, 2, SEED + 21)); return Math.max(smoothstep(150, 66, a), smoothstep(110, 45, b), smoothstep(1.25, 0.95, inFesh(x, z)), smoothstep(150, 70, hyp(x - RUIN.x, z - RUIN.z))); };
/** The Anvil: a star dune, its arms run out from the top, sharp along their backs. */
const anvil = (x, z) => {
  const dx = x - ANVIL.x, dz = z - ANVIL.z, d = hyp(dx, dz) / ANVIL.r;
  if (d >= 1) return 0;
  const a = Math.atan2(dz, dx) + 0.5 * Math.sin(d * 5) * d, arm = Math.pow(0.5 + 0.5 * Math.cos(3 * a - 1.1), 1.6);
  return ANVIL.h * (Math.pow(1 - d, 1.55) * (1 - 0.35 * d) + 0.3 * arm * d * (1 - d) * (1 - d) * 2.6);
};
/** How much of the ground here is dune (1), corridor (0). */
const sea = (x, z) => (1 - gassi(x, z)) * smoothstep(60, 190, hyp(x - CAMP.x, z - CAMP.z));
const D = (x, z) => dunes(x, z, SEED + 40, { len: 158, amp: 21 });

export const sandseaGround = (x, z) => {
  const s = sea(x, z);
  let h = 60 + 9 * fbm(x / 420, z / 420, 2, SEED + 3) + 1.2 * fbm(x / 70, z / 70, 2, SEED + 4) * (1 - s);
  h += rim(x, z, { west: 46, east: 52, south: 50 }, 800) * (0.7 + 0.5 * ridged(x / 260, z / 260, 2, SEED + 5));
  if (s > 0) {
    const a = anvil(x, z), k = s * (1 - smoothstep(6, 30, a));
    h += s * 7 + a * smoothstep(0, 0.5, s);
    if (k > 0) h += k * D(x, z).h;
    h += s * 1.5 * (dunes(x, z, SEED + 60, { len: 37, amp: 1, lee: 0.24, bend: 9 }).h) * (1 - 0.7 * smoothstep(20, 60, a));
  }
  const d = hyp(x - CAMP.x, z - CAMP.z); h = lerp(h, 60, smoothstep(170, 60, d));
  const e = inPool(x, z); if (e < 2) h = lerp(h, 57.2 + 1.4 * smoothstep(0.2, 1.05, e) + 0.9 * smoothstep(1.05, 1.9, e), smoothstep(2, 1.2, e));
  const f = inFesh(x, z); if (f < 1.2) h = lerp(h, 57 + 0.8 * fbm(x / 60, z / 60, 2, SEED + 6), smoothstep(1.2, 0.8, f));
  return h;
};

export const SANDSEA_ROUTES = {
  'Caravan Road': track([[-1024, 548], [-820, 505], [CAMP.x + 6, CAMP.z + 34], [-430, 470], [-120, 330], [180, 250], [470, 260], [760, 380], [900, 400]], { width: 3, routeGrade: 0.12, wander: 3, extend: [8, 0] }),
  'North Corridor': track([[-430, 470, 'Caravan Road'], [-520, 200], [-630, -80], [-560, -330], [-600, -620], [-540, -860], [-520, -1024]], { width: 2.6, routeGrade: 0.13, wander: 3, extend: [0, 8] }),
  'Crest Line': climb([[-120, 330, 'Caravan Road'], [-128, 240], [-120, 120], [-96, -20], [-60, -170], [-20, -330], [20, -480], [80, -620], [150, -740], [60, -800], [-140, -780], [-330, -700], [-420, -600]], { width: 2.4, natural: false, grade: 0.33, cut: 9, shoulder: 10, smooth: 6 }),
  'The Anvil': climb([[180, 250, 'Caravan Road'], [250, 180], [330, 90], [392, -20], [400, -130], [372, -230], [ANVIL.x + 4, ANVIL.z + 6]], { width: 2.6, natural: false, grade: 0.44, cut: 11, shoulder: 12, smooth: 8 }),
  'Anvil Drop': climb([[ANVIL.x + 4, ANVIL.z + 6], [300, -400], [262, -480], [180, -560], [80, -620, 'Crest Line']], { width: 2.8, grade: 0.75, smooth: 6 }),
  'The Bowls': climb([[470, 260, 'Caravan Road'], [560, 160], [680, 60], [720, -90], [660, -220], [740, -360], [700, -520], [560, -640], [400, -700], [240, -720], [150, -740, 'Crest Line']], { width: 2.4, natural: false, grade: 0.34, cut: 8, shoulder: 9, smooth: 5 }),
  'Old Well Track': track([[-560, -330, 'North Corridor'], [-480, -450], [RUIN.x, RUIN.z + 30], [RUIN.x - 60, RUIN.z - 60], [-600, -620, 'North Corridor']], { wander: 2 }),
  'Fesh Fesh': climb([[-520, 200, 'North Corridor'], [-640, 120], [-760, 10], [-810, -140], [-780, -270], [-730, -400], [-640, -440], [-560, -330, 'North Corridor']], { width: 2.2, natural: false, grade: 0.3 }),
  'South Dunes': climb([[-430, 470, 'Caravan Road'], [-380, 580], [-250, 680], [-60, 700], [120, 640], [300, 700], [500, 660], [640, 540], [760, 380, 'Caravan Road']], { width: 2.4, natural: false, grade: 0.32, cut: 8, shoulder: 9, smooth: 6 }),
};

const loose = (x, z) => {
  const s = sea(x, z);
  if (inFesh(x, z) < 1) return 5.2 * smoothstep(1, 0.8, inFesh(x, z)) + 1;
  if (s <= 0) return 1;
  const d = D(x, z), a = anvil(x, z), n = vnoise(x / 23, z / 23, SEED + 33);
  return 1 + s * (0.5 + 2.4 * d.slip + 1.1 * smoothstep(0.8, 0.98, d.k) + 1.7 * smoothstep(0.66, 0.86, n) + 0.8 * smoothstep(20, 70, a));
};

export const SANDSEA = stretch({
  ...ARID, id: 'sandsea', name: 'The Sand Sea', short: 'Sand Sea', seed: SEED,
  blurb: 'Dunes to the edge of the sky, a star dune ninety metres high, a gravel corridor and one well.',
  station: { x: CAMP.x, z: CAMP.z, name: 'Last Well' }, spawn: { x: CAMP.x + 20, z: CAMP.z + 30, yaw: Math.PI / 2 }, dealer: 'Last Well',
  baseHeight: sandseaGround, roughOf: () => 0, powder: loose, unbroken: ['Crest Line', 'The Anvil', 'Anvil Drop', 'The Bowls', 'Fesh Fesh', 'South Dunes'],
  tint: sandTint(SEED, (x, z, layer, h, k) => { const f = inFesh(x, z); return layer === 'sand' && f < 1 ? [0.94, 0.86, 0.74] : layer === 'sand' && inPool(x, z) < 2 ? [0.6, 0.54, 0.42] : null; }), tintRange: 2,
  scrubAt: (x, z) => 0.9 * (1 - smoothstep(0.02, 0.4, sea(x, z))) * smoothstep(0.9, 1.4, inFesh(x, z)) + 0.05 * (1 - smoothstep(0.3, 0.7, D(x, z).k)) * smoothstep(0.55, 0.7, vnoise(x / 80, z / 80, SEED + 38)),
  dustiness: 1.5, rockFields: 0.2, looseRocks: 0.7, tors: 0,
  trails: trailsOf('sandsea', SANDSEA_ROUTES),
  landmarks: [
    { type: 'station', x: CAMP.x, z: CAMP.z, yaw: 0, sign: 'LAST WELL' }, { type: 'garage', x: CAMP.x - 34, z: CAMP.z + 4, yaw: 0 }, { type: 'cabin', x: CAMP.x + 34, z: CAMP.z - 16, yaw: -0.5 }, { type: 'cabin', x: CAMP.x + 52, z: CAMP.z + 6, yaw: -1.3 },
    { type: 'tent', x: CAMP.x - 14, z: CAMP.z + 66, yaw: 2.9 }, { type: 'tent', x: CAMP.x + 14, z: CAMP.z + 74, yaw: 3.3 }, { type: 'well', name: 'the well', x: CAMP.x - 34, z: CAMP.z + 52, yaw: 0 }, { type: 'flag', x: CAMP.x + 15, z: CAMP.z + 9, yaw: 0 },
    { type: 'cabin', name: 'the Old Well', x: RUIN.x + 14, z: RUIN.z - 14, yaw: 0.6, ruin: true }, { type: 'cabin', x: RUIN.x - 14, z: RUIN.z - 24, yaw: 0.2, ruin: true }, { type: 'cabin', x: RUIN.x + 34, z: RUIN.z + 8, yaw: 1.2, ruin: true }, { type: 'well', x: RUIN.x - 8, z: RUIN.z + 2, yaw: 0 },
    { type: 'tent', x: 836, z: 372, yaw: 0.4 }, { type: 'tent', x: 858, z: 356, yaw: 0.9 },
  ],
  beacons: [
    { id: 0, name: 'The Anvil', x: ANVIL.x + 4, z: ANVIL.z + 6 }, { id: 1, name: 'Crest Line', x: -60, z: -170 }, { id: 2, name: 'Old Well', x: RUIN.x + 4, z: RUIN.z + 18 }, { id: 3, name: 'The Bowls', x: 690, z: -500 },
    { id: 4, name: 'Fesh Fesh', x: -800, z: -200 }, { id: 5, name: 'East Tents', x: 846, z: 392 }, { id: 6, name: 'South Dunes', x: -60, z: 698 }, { id: 7, name: 'North Gate', x: -540, z: -856 },
  ],
  races: [
    { id: 'crestline', kind: 'rally', name: 'Crest Line', desc: 'Eleven dunes, straight over. Lift at the crest, look, then commit.',
      trail: 'Crest Line', cps: 8, r: 13, par: { gold: 220, silver: 275, bronze: 360 }, prize: 2.6 },
    { id: 'anvil', kind: 'trail', name: 'The Anvil', desc: 'From the gravel to the top of the great dune, once. Lose your speed and you start again.',
      trail: 'The Anvil', cps: 5, r: 13, par: { gold: 80, silver: 105, bronze: 150 }, prize: 2.2 },
    { id: 'bowls', kind: 'rally', name: 'The Bowls', desc: 'High on the walls and never through the bottom.',
      trail: 'The Bowls', cps: 8, r: 13, par: { gold: 190, silver: 235, bronze: 310 }, prize: 2.6 },
  ],
  modes: { arena: { x: 60, z: 420, yaw: 0 }, hill: { x: ANVIL.x + 4, z: ANVIL.z + 4, r: 16, name: 'The Anvil' }, hillStart: [340, 75, 2.53], hillPar: { gold: 125, silver: 160, bronze: 210 } },
  gen: graded([], {
    track: (s) => s, plain: () => true, noField: (x, z) => sea(x, z) > 0.1 || hyp(x - CAMP.x, z - CAMP.z) < 150,
    detail: () => 0.25,
    water({ setWater, waterRes }) { for (let x = POOL.x - 60; x <= POOL.x + 60; x += waterRes) for (let z = POOL.z - 60; z <= POOL.z + 60; z += waterRes) if (inPool(x, z) < 1.7) setWater(x, z, POOL_Y); },
    surface(x, z, h, sl) {
      const s = sea(x, z), n = vnoise(x / 19, z / 19, SEED + 35);
      if (inPool(x, z) < 1.25) return SURFACE.SAND;
      if (inFesh(x, z) < 1) return SURFACE.SAND;
      if (s > 0.3 + 0.35 * (n - 0.5)) return SURFACE.SAND;
      // (the corridor: gravel, streaks of blown sand down the wind, thin dry grass where a flood once ran)
      const st = fbm((x * WIND[0] + z * WIND[1]) / 120, (-x * WIND[1] + z * WIND[0]) / 15, 2, SEED + 36);
      return st > 0.14 ? SURFACE.SAND : vnoise(x / 60, z / 60, SEED + 37) > 0.66 ? SURFACE.GRASS : SURFACE.GRAVEL;
    },
    trees(ctx) {
      palms(ctx, (x, z) => { const e = inPool(x, z); return e < 1.15 || e > 4.2 || hyp(x - CAMP.x, z - CAMP.z) < 34 ? 0 : 0.55 * smoothstep(4.2, 1.6, e); });
      thorns(ctx, (x, z) => (sea(x, z) > 0.05 || inPool(x, z) < 2 || hyp(x - CAMP.x, z - CAMP.z) < 60 || hyp(x - RUIN.x, z - RUIN.z) < 50 ? 0 : 0.035 + 0.05 * smoothstep(0.55, 0.8, vnoise(x / 60, z / 60, SEED + 37))));
    },
  }),
});
