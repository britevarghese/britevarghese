// The Wilds (world/maps/wilds.js), north-east: Red Ledges, bare red sandstone. Grip everywhere and nothing flat.
//
//   Ledge Road       the way through from Timberfall to the fells, over the shelves of the plateau
//   The Narrows      a slot in the rock a truck and a half wide, four hundred metres long, its floor choked in places
//   Fin Ride         up and over the fins: rounded walls of rock, their sides at the limit of what a tyre holds
//   Broken Stairs    ledges to a truck's axles up the front of the high shelf
//   Dune Run         soft sand, no track to speak of: tyres down, momentum up
//   The Pan          a dry lake, hard and level: the only flat ground in the Wilds
//   The Bowl         a hollow in the rock with walls to climb out by, or not
import { SURFACE } from '../../physics/Surfaces.js';
import { COAST } from './coast.js';
import { graded } from './seams.js';
import { hash2, rng } from '../Noise.js';
import { footed, stretch, trailsOf, lineLength, gauss, plant, desert, DESERT, TROPICAL } from './country.js';
import { WILD, oval, nearTo, rim, track, unmade, clamp, lerp, smoothstep, fbm, ridged, rounded, vnoise, hyp } from './wildland.js';

const SEED = 7530;
export const REDLEDGES_AT = [2048, -2048];
const CAMP = { x: 170, z: 640 }, BOWL = { x: -190, z: 250, r: 74 }, HIGH = { x: -300, z: -560 };
const PAN = { x: -640, z: 480, rx: 235, rz: 165, rot: 0.2 }, inPan = oval(PAN);
const FINS = { x: 520, z: 150, rx: 330, rz: 300, rot: 0.5 }, inFins = oval(FINS);
const DUNES = { x: 590, z: -600, rx: 300, rz: 270, rot: 0.2 }, inDunes = oval(DUNES);
/** The slot: its middle line, half its floor's width. */
export const NARROWS = rounded([[110, 330], [60, 235], [122, 130], [40, 25], [55, -45], [-50, -95], [5, -200], [-105, -260], [-90, -325], [-150, -380]], 3);
const NARROWS_LEN = lineLength(NARROWS), SLOT = { x0: Math.min(...NARROWS.map((p) => p[0])) - 45, x1: Math.max(...NARROWS.map((p) => p[0])) + 45, z0: -425, z1: 375 };
const WASH = [[-420, 390], [-250, 460], [-80, 500], [60, 470], [240, 420], [420, 470], [620, 560], [830, 600], [1024, 690]];
// (rounded hummocks of bare rock standing out of the sand, as petrified dunes do: [x, z, r, height])
const DOMES = Array.from({ length: 34 }, (_, i) => [1850 * (hash2(i, 3, SEED) - 0.5), 1850 * (hash2(i, 7, SEED) - 0.5), 34 + 44 * hash2(i, 11, SEED), 5 + 11 * hash2(i, 13, SEED)]);
const nearSlot = nearTo(NARROWS, 80), nearWash = nearTo(WASH, 70);
const BUTTES = [{ x: -690, z: 20, r: 42, h: 74 }, { x: 860, z: 330, r: 30, h: 62 }, { x: -560, z: -780, r: 34, h: 58 }, { x: 230, z: -850, r: 26, h: 52 }];
const BEDDING = 7.4;
const bedOf = (x, z, h) => { const y = h + 2.2 * fbm(x / 140, z / 140, 2, SEED + 20); return y / BEDDING + 0.2 * Math.sin(y / 19); };

/** The plateau in broad shelves, a high one in the north-west, with the fins, the dunes, the pan, the wash and the slot. */
export const redledgesGround = (x, z) => {
  const wx = x + 45 * fbm(x / 300, z / 300, 2, SEED + 1), wz = z + 45 * fbm(x / 300 + 6.1, z / 300 - 1.3, 2, SEED + 2);
  let h = 172 + 13 * fbm(wx / 360, wz / 360, 3, SEED + 3) + 4.5 * fbm(wx / 90, wz / 90, 2, SEED + 4);
  // (the high shelf, its front an escarpment of ledges facing south-east)
  const front = (wx - HIGH.x) * 0.55 + (wz - HIGH.z) * 0.83;
  h += 38 * smoothstep(235, 90, front) * smoothstep(-1150, -800, -Math.abs(x + 380) - 300);
  const f = inFins(x, z);
  if (f < 1.15) {
    // (the fins: long rounded walls side by side, 40 m apart, their ends ragged)
    const u = x * 0.8 + z * 0.6 + 30 * fbm(x / 150, z / 150, 2, SEED + 5), v = -x * 0.6 + z * 0.8, fin = Math.round(u / 46);
    const c = Math.cos(u / 46 * 2 * Math.PI), along = smoothstep(0.24, 0.62, vnoise(v / 75, fin * 3.7, SEED + 6)) * (0.55 + 0.65 * hash2(fin, 5, SEED));
    h += 15 * Math.pow(Math.max(0, 0.5 + 0.5 * c), 0.85) * along * smoothstep(1.15, 0.75, f + 0.12 * fbm(x / 60, z / 60, 2, SEED + 16));
  }
  const d = inDunes(x, z);
  if (d < 1.2) {
    const k = smoothstep(1.2, 0.8, d), t = (x * 0.94 + z * 0.34) / 78 + 0.55 * fbm(x / 130, z / 130, 2, SEED + 7), p = t - Math.floor(t);
    // (a dune: a long windward slope, a short steep slip face)
    h = lerp(h, 170 + 3 * fbm(x / 200, z / 200, 2, SEED + 8), k * 0.8) + k * 7 * (p < 0.6 ? smoothstep(0, 0.6, p) : smoothstep(1, 0.6, p)) * (0.55 + 0.7 * vnoise(x / 120, z / 120, SEED + 9));
  }
  let dome = 0;
  const ragged = 0.3 * fbm(x / 40, z / 40, 2, SEED + 17);
  for (const [a, b, r, t] of DOMES) { const q = hyp(x - a, z - b) + r * ragged; if (q < r) dome = Math.max(dome, t * Math.pow(1 - q * q / (r * r), 1.2)); }
  h += dome * smoothstep(1.0, 1.35, Math.min(f, d, inPan(x, z) * 0.8)) * smoothstep(60, 130, hyp(x - CAMP.x, z - CAMP.z));
  // (the buttes: a skirt of rubble, a wall, a table top)
  for (const b of BUTTES) { const o = hyp(x - b.x, z - b.z); if (o > b.r * 4) continue; const q = o * (1 + 0.42 * fbm(x / 48, z / 48, 2, SEED + 10)); if (q < b.r * 2) h += b.h * (0.34 * smoothstep(b.r * 2, b.r, q) + 0.66 * smoothstep(b.r * 1.12, b.r * 0.92, q)); }
  h += rim(x, z, { east: 75, north: 105 }) * (0.65 + 0.5 * ridged(x / 200, z / 200, 3, SEED + 11));
  const w = nearWash(x, z).d + 3 * fbm(x / 30, z / 30, 2, SEED + 12);
  if (w < 46) h -= 5.5 * smoothstep(46, 14, w);
  const p = inPan(x, z);
  if (p < 1.5) h = lerp(h, 158, smoothstep(1.5, 1.0, p));
  const b = hyp(x - BOWL.x, z - BOWL.z) + 5 * fbm(x / 30, z / 30, 2, SEED + 13);
  if (b < BOWL.r) h -= 19 * smoothstep(BOWL.r, BOWL.r * 0.2, b);
  if (x > SLOT.x0 && x < SLOT.x1 && z > SLOT.z0 && z < SLOT.z1) {
    const n = nearSlot(x, z);
    if (n.d > 26) return h;
    // (its floor down in the rock by twenty metres, up out of it at either end; sheer, a little overhung with ledges)
    const deep = 21 * smoothstep(2, 95, n.s) * smoothstep(NARROWS_LEN - 2, NARROWS_LEN - 95, n.s), half = 3.9 + 2.1 * vnoise(n.s / 34, 0.5, SEED + 14);
    h -= deep * smoothstep(half + 5.5, half, n.d + 1.1 * fbm(x / 9, z / 9, 2, SEED + 15));
  }
  return h;
};

export const REDLEDGES_ROUTES = {
  'Ledge Road': track([[250, 1024], [240, 860], [CAMP.x + 10, CAMP.z + 36], [40, 560], [-120, 500], [-330, 380], [-420, 200], [-520, 40], [-640, -160], [-820, -130], [-1024, -100]], { width: 2.3, wander: 2.5, routeGrade: 0.2, extend: [8, 8] }),
  'The Narrows': track([[40, 560], [120, 400], ...NARROWS, [-190, -450]], { width: 2, wander: 0, routeGrade: 0.7, grade: 0.36, straight: true }),
  'Fin Ride': track([[CAMP.x + 10, CAMP.z + 36], [330, 520], [420, 360], [330, 220], [450, 110], [600, 160], [700, 20], [560, -80], [420, -40], [300, -140]], { wander: 2, grade: 0.55, smooth: 4, routeGrade: 0.6, cut: 1 }),
  'Broken Stairs': track([[300, -140], [170, -260], [60, -390], [-60, -470], [-190, -450], [HIGH.x, HIGH.z]], { wander: 2, grade: 0.5, routeGrade: 0.45 }),
  'High Shelf Track': track([[HIGH.x, HIGH.z], [-440, -600], [-590, -520], [-650, -330], [-640, -160]], { wander: 3 }),
  'Dune Run': track([[300, -140], [420, -300], [520, -460], [660, -560], [640, -720], [480, -760], [300, -650], [170, -520], [60, -390]], { wander: 5, width: 2.2, grade: 0.45, smooth: 4 }),
  'Bowl Track': track([[-120, 500], [-150, 380], [BOWL.x, BOWL.z], [-250, 170], [-420, 200]], { wander: 1, grade: 0.55, routeGrade: 0.6, smooth: 4 }),
  'North Rim Track': track([[390, -710, 'Dune Run'], [250, -745], [60, -700], [-120, -760], [-300, -700], [HIGH.x, HIGH.z]], { wander: 3 }),
  'Domes Track': track([[CAMP.x + 10, CAMP.z + 36], [380, 730], [600, 760], [800, 680], [860, 480], [790, 250], [700, 20]], { wander: 4, grade: 0.5, smooth: 4 }),
  'Red Flats Track': track([[-820, -130], [-900, -330], [-880, -480], [-800, -620], [-590, -520, 'High Shelf Track']], { wander: 4 }),
  'Pan Track': track([[-330, 380, 'Ledge Road'], [-480, 430], [PAN.x, PAN.z], [-780, 380], [-800, 160], [-820, -130]], { wander: 2 }),
};

const wallness = (K, x, z) => { const c = K.coarseAt, e = 4; return smoothstep(0.3, 0.75, hyp(c(x + e, z) - c(x - e, z), c(x, z + e) - c(x, z - e)) / (2 * e)); };
/** The rock in beds seven metres deep: a tread of harder rock, a face of softer. */
const bedded = (x, z, h, w) => {
  if (w <= 0) return h;
  const off = 2.2 * fbm(x / 140, z / 140, 2, SEED + 20), y = h + off, u = y / BEDDING + 0.2 * Math.sin(y / 19), du = 1 / BEDDING + 0.2 / 19 * Math.cos(y / 19);
  const bed = Math.floor(u), f = u - bed;
  return lerp(h, y + (bed + smoothstep(0.42, 0.97, f) - u) / du - off, w * 0.85) + w * 0.9 * (ridged(x / 15, z / 15, 2, SEED + 21) - 0.4);
};
const STRATA = [[1.04, 0.66, 0.52], [0.76, 0.38, 0.27], [1.2, 1.16, 1.08], [0.94, 0.52, 0.37], [0.66, 0.32, 0.23], [1.08, 0.8, 0.66], [0.86, 0.46, 0.33]];
const tint = (x, z, layer, h, c) => {
  if (layer === 'rock') {
    const y = h + 2.2 * fbm(x / 140, z / 140, 2, SEED + 20), b = y / 3.7 + 0.4 * Math.sin(y / 15), i = Math.floor(b), A = STRATA[((i % 7) + 7) % 7], B = STRATA[(((i + 1) % 7) + 7) % 7], k = smoothstep(0.75, 1, b - i);
    const v = (0.9 + 0.18 * vnoise(x / 13, z / 13, SEED + 22)) * (1 - 0.25 * smoothstep(0.55, 0.8, vnoise(x / 9, h / 3, SEED + 23)));
    for (let j = 0; j < 3; j++) c[j] *= lerp(A[j], B[j], k) * v;
  } else {
    const k = layer === 'dirt' ? [2.05, 1.55, 1.4] : layer === 'sand' ? [1.24, 1.0, 0.84] : layer === 'grass' ? [1.8, 1.0, 1.15] : layer === 'mud' ? [1.6, 1.22, 1.02] : [1.42, 0.96, 0.76];
    for (let j = 0; j < 3; j++) c[j] *= k[j];
  }
};

export const REDLEDGES = stretch({
  ...WILD, ...TROPICAL, roadside: WILD.roadside, id: 'redledges', name: 'Red Ledges', short: 'Red Ledges', seed: SEED, res: 1, trailWoods: false,
  blurb: 'Bare red sandstone: a slot canyon, fins, ledges, dunes and a dry lake.',
  station: { x: CAMP.x, z: CAMP.z, name: 'Red Ledges Camp' }, spawn: { x: CAMP.x - 6, z: CAMP.z + 32, yaw: -Math.PI / 2 }, dealer: 'Red Ledges Camp',
  baseHeight: redledgesGround, roughOf: () => 0.2, ground: 'canyon', trees: 'canyon', farWoods: 0.05, under: null, farLand: [0.4, 0.17, 0.085], tint, tintRange: 2.5, bareTracks: true, scrub: 0.06, rockTint: true, rockBeds: 1.5, varnish: 1,
  litter: [0.35, 0, 0.15], treeStrength: [0.9, 0.12, 0.35],
  young: { from: [0, 1, 0], alone: 0, h: { default: [1.6, 3.6], 1: [0.9, 2.2] }, r: { 0: (h) => 0.04 + 0.01 * h, 1: () => 0.12 }, edge: 0.16, wood: 0.12, open: 0.35, on: [SURFACE.GRASS, SURFACE.DIRT] },
  ledges: {
    bed: bedOf, levels: [{ at: 0.96, out: [0.5, 1.5], thick: [0.9, 1.8], block: [4, 11] }, { at: 0.58, out: [0.2, 0.6], thick: [0.4, 0.8], block: [3, 7], cover: 0.4 }],
    minSlope: 1.0, clear: 5, seed: SEED + 400,
    // (none hanging in the slot, where a roof would catch on one)
    skip: (x, z) => nearSlot(x, z).d < 11,
  },
  atmosphere: { fog: 0.0004, cover: 0.62 }, air: { fog: 0.0004, cover: 0.62, sun: 1, sat: 1.08, fade: 220 },
  mudTint: [0.34, 0.17, 0.1],
  dust: { ...COAST.dust, [SURFACE.SAND]: [0.5, 0.27, 0.16], [SURFACE.DIRT]: [0.45, 0.23, 0.13], [SURFACE.ROCK]: [0.42, 0.24, 0.16] },
  puddles: 2, mudFields: 0, rockFields: 2.5, mudTracks: 0.08, wornTracks: true, rockRelief: true, looseRocks: 5, tors: 3, roadSurface: SURFACE.GRAVEL,
  deepBogs: [{ soft: 2.3, name: 'Red Gumbo', on: 'Ledge Road', near: [-60, 520], r: 28 }],
  trails: trailsOf('redledges', REDLEDGES_ROUTES),
  landmarks: [
    { type: 'station', x: CAMP.x, z: CAMP.z, yaw: Math.PI, sign: 'RED LEDGES CAMP' }, { type: 'cabin', x: CAMP.x + 38, z: CAMP.z - 30, yaw: 1.2 }, { type: 'garage', x: CAMP.x + 6, z: CAMP.z - 34, yaw: Math.PI },
    { type: 'flag', x: CAMP.x + 15, z: CAMP.z + 12, yaw: 0 }, { type: 'lookout', x: HIGH.x + 26, z: HIGH.z + 24, yaw: 2.4 }, { type: 'mast', name: 'the High Shelf mast', x: HIGH.x - 30, z: HIGH.z - 26, yaw: 0 },
  ],
  beacons: [
    { id: 0, name: 'The Narrows', x: 57, z: 34 }, { id: 1, name: 'The Bowl', x: BOWL.x + 6, z: BOWL.z + 4 }, { id: 2, name: 'The Fins', x: 600, z: 146 }, { id: 3, name: 'High Shelf', x: HIGH.x + 6, z: HIGH.z + 14 },
    { id: 4, name: 'Dune Crest', x: 650, z: -640 }, { id: 5, name: 'The Pan', x: PAN.x, z: PAN.z - 12 }, { id: 6, name: 'West Butte', x: -693, z: -136 },
  ],
  races: [
    { id: 'narrows', kind: 'rally', name: 'The Narrows', desc: 'Through the slot from the wash to the foot of the high shelf. A crawl: each hard knock costs fifteen seconds.',
      trail: 'The Narrows', cps: 6, r: 8, touch: 'hard', touchPenalty: 15, par: { gold: 175, silver: 215, bronze: 270 }, prize: 2.2 },
    { id: 'finride', kind: 'rally', name: 'Fin Ride', desc: 'Up and over the fins on the grip of bare rock.', trail: 'Fin Ride', cps: 7, r: 10, par: { gold: 230, silver: 280, bronze: 350 }, prize: 1.9 },
    { id: 'dunerun', kind: 'rally', name: 'Dune Run', desc: 'Soft sand and slip faces: let the tyres down and keep it moving.', trail: 'Dune Run', cps: 7, r: 12, par: { gold: 235, silver: 285, bronze: 360 }, prize: 1.6 },
  ],
  modes: { arena: { x: PAN.x, z: PAN.z, yaw: 0 }, hill: { x: HIGH.x + 4, z: HIGH.z + 4, r: 16, name: 'High Shelf' }, hillStart: [-144, -760, -1.53] },
  events: [{ id: 'pandrag', kind: 'line', name: 'Pan Drag', desc: 'Two hundred and fifty metres flat out across the dry lake.', line: [[-760, 505], [-510, 470]], at: [0.5, 1], r: 14, par: { gold: 13, silver: 15, bronze: 18 }, prize: 0.8 }],
  gen: graded([], {
    track: unmade,
    plain: (x, z) => inDunes(x, z) < 1.2 || inFins(x, z) < 1.05 || inPan(x, z) < 1.1 || hyp(x - BOWL.x, z - BOWL.z) < BOWL.r,
    noField: (x, z) => inPan(x, z) < 1.5 || inDunes(x, z) < 1.3 || inFins(x, z) < 1.25 || nearSlot(x, z).d < 70,
    prepare({ K, coarseAt }) { K.coarseAt = coarseAt; },
    // (the pan as level as a lake dries)
    detail: (x, z) => (inPan(x, z) < 1.05 ? 0.05 : inFins(x, z) < 1 ? 0.35 : 1),
    last(ctx) { footed(ctx, (K, x, z) => (inDunes(x, z) < 1.1 || inPan(x, z) < 1.4 || inFins(x, z) < 0.95 ? 0 : wallness(K, x, z))); },
    fine(x, z, h, K) { return inDunes(x, z) < 1.1 || inPan(x, z) < 1.4 || inFins(x, z) < 0.95 ? h : bedded(x, z, h, wallness(K, x, z)); },
    surface(x, z, h, sl, s, idx, ctx) {
      if (inPan(x, z) < 1.12) return SURFACE.DIRT;
      if (inDunes(x, z) < 1.08) return SURFACE.SAND;
      const n = nearSlot(x, z).d, n1 = vnoise(x / 23, z / 23, SEED + 30), n2 = vnoise(x / 7, z / 7, SEED + 31), n3 = vnoise(x / 55, z / 55, SEED + 32);
      if (n < 7 && sl < 0.5) return n2 > 0.6 ? SURFACE.SAND : n2 > 0.3 ? SURFACE.ROCK : SURFACE.GRAVEL;
      if (inFins(x, z) < 1.02) return sl < 0.18 && n1 > 0.5 ? SURFACE.SAND : SURFACE.ROCK;
      if (sl > 0.55 || (wallness(ctx.K, x, z) > 0.3 && sl > 0.3)) return SURFACE.ROCK;
      if (nearWash(x, z).d < 15) return n2 > 0.72 ? SURFACE.GRAVEL : SURFACE.SAND;
      return n1 > 0.42 ? SURFACE.ROCK : n2 > 0.55 ? SURFACE.SAND : n3 > 0.55 ? SURFACE.GRASS : SURFACE.DIRT;
    },
    // (the slot's floor: chockstones fallen from its rims, some to climb, some to straddle)
    boulders(ctx, add) {
      const R = rng(SEED + 99);
      for (let s = 60; s < NARROWS_LEN - 60; s += 3) {
        if (vnoise(s / 26, 0.5, SEED + 33) < 0.5) continue;
        let left = s, i = 1;
        while (i < NARROWS.length - 1 && left > hyp(NARROWS[i][0] - NARROWS[i - 1][0], NARROWS[i][1] - NARROWS[i - 1][1])) { left -= hyp(NARROWS[i][0] - NARROWS[i - 1][0], NARROWS[i][1] - NARROWS[i - 1][1]); i++; }
        const [ax, az] = NARROWS[i - 1], [bx, bz] = NARROWS[i], l = hyp(bx - ax, bz - az), o = (R() - 0.5) * 6.5;
        add(ax + (bx - ax) * left / l - (bz - az) / l * o, az + (bz - az) * left / l + (bx - ax) / l * o, Math.abs(o) < 2 ? 0.3 + 0.24 * R() : 0.45 + 0.5 * R(), 0.42);
      }
    },
    trees(ctx) {
      plant(ctx, 9, (x, z, s, h, R, roll) => {
        if (s === SURFACE.ROCK || inPan(x, z) < 1.2 || inDunes(x, z) < 1.1 || hyp(x - CAMP.x, z - CAMP.z) < 60 || nearSlot(x, z).d < 12) return null;
        if (roll > 0.05 + 0.13 * smoothstep(60, 15, nearWash(x, z).d)) return null;
        const pick = R();
        return desert(pick < 0.6 ? DESERT.acacia : pick < 0.85 ? DESERT.thor : DESERT.dead, R);
      }, 2);
    },
  }),
});
