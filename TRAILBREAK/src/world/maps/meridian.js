// Cape Meridian: the road world for fast cars. Eight kilometres square and all of it joined by tarmac: a four-lane highway that goes
// right round it, twenty-odd kilometres to the lap, and the two-lane roads over the middle. The sea is on the west, a mountain in the
// north, a desert in the east, and forest and lakes in the south. An original place: no map of anybody's.
//
//   Meridian Highway   the ring: up the shore, behind the mountain through the avalanche galleries, down the desert's edge (four
//                      kilometres without a bend worth the name) and home through the southern woods
//   Bay Bridge         the ring over the mouth of the Halden: eight hundred metres of it, thirty over the water
//   Summit Pass        off the ring in the north-west and over the mountain's shoulder in hairpins, and down into the canyon
//   Canyon Road        out of the hills to the desert along the red walls, over the gorge on one arch
//   Valley Road        from the harbour town up the Halden and through the farms to the desert
//   Forest Road        from the southern woods over the ridge to the valley: narrow, blind, quick
//   Cape Road          the old road round the cape, under the lighthouse
//
// How it drives: as fast as you like, and there are people whose job it is to stop you (src/game/Pursuit.js).
import { SURFACE } from '../../physics/Surfaces.js';
import { graded } from './seams.js';
import { clamp, lerp, smoothstep, hyp, gauss, vnoise, plant, stretch, trailsOf, fields, HIGHLAND } from './country.js';
import { fbm, ridged } from './wildland.js';

const SEED = 90210, HALF = 4096;
export const MERIDIAN_AT = [0, 0];
export const SEA = 0;

// ---------------------------------------------------------------- the land
/** Where the shore is, for a latitude z: the bay the Halden comes out in, the cape south of it. */
export const shore = (z) => -2820 + 150 * fbm(z / 900, 0.3, 3, SEED + 1) + 1080 * gauss(z - 420, 330) - 420 * gauss(z - 1750, 420) + 90 * fbm(z / 210, 0.7, 2, SEED + 2);
/** The Halden's bed, from the mountain to the bay. */
export const HALDEN = [[1080, -1010], [820, -820], [560, -640], [330, -420], [90, -230], [-190, -60], [-470, 60], [-760, 190], [-1050, 270], [-1330, 330], [-1560, 380], [-1760, 415]];
const seg = (P, x, z) => {
  let bd = Infinity, bs = 0, arc = 0;
  for (let i = 1; i < P.length; i++) {
    const ax = P[i - 1][0], az = P[i - 1][1], vx = P[i][0] - ax, vz = P[i][1] - az, l = Math.sqrt(vx * vx + vz * vz), t = clamp(((x - ax) * vx + (z - az) * vz) / (l * l), 0, 1), d = hyp(x - ax - vx * t, z - az - vz * t);
    if (d < bd) { bd = d; bs = arc + l * t; } arc += l;
  }
  return [bd, bs / arc];
};
/** The mesas out in the desert: [x, z, half across, half along, turned, how high]. */
const MESAS = [[2140, -720, 250, 170, 0.35, 118], [2360, 250, 150, 230, -0.2, 92], [3680, -1260, 190, 260, 0.1, 140], [3700, 420, 170, 330, 0.12, 126], [1980, 1050, 210, 130, 0.6, 74], [3640, 1500, 200, 170, -0.4, 98], [2520, -1500, 120, 150, 0.9, 80], [2690, 830, 70, 60, 0, 62]];
const LAKE = { x: 520, z: 2060, rx: 330, rz: 190, rot: 0.25, y: 58 };
const lakeE = (x, z) => { const c = Math.cos(LAKE.rot), s = Math.sin(LAKE.rot), dx = x - LAKE.x, dz = z - LAKE.z; return hyp((dx * c + dz * s) / LAKE.rx, (-dx * s + dz * c) / LAKE.rz) * (1 + 0.16 * fbm(x / 120, z / 120, 2, SEED + 3)); };
const TOWN = { x: -1890, z: 1330, r: 330 };
/** How much a point is desert (1), or the green country (0). */
export const arid = (x, z) => smoothstep(1250, 1950, x + 260 * fbm(x / 520, z / 520, 3, SEED + 4) - 420 * smoothstep(1500, 2500, z) - 300 * smoothstep(-1700, -2500, z));

/** Broken rock's ridges, 0 to 1: ridged noise on bent ground, so that its grid doesn't show. */
const crag = (x, z, size, seed) => { const wx = x + size * 0.55 * fbm(x / size, z / size, 2, seed + 40), wz = z + size * 0.55 * fbm(x / size + 9.3, z / size - 4.1, 2, seed + 41), c = 0.8, n = 0.6; return ridged((wx * c - wz * n) / size, (wx * n + wz * c) / size, 4, seed); };

const base = (x, z) => {
  const c = shore(z), d = x - c;                                   // (m inland)
  if (d < -40) return -3 - Math.min(26, -(d + 40) * 0.05) + 0.6 * fbm(x / 60, z / 60, 2, SEED + 5);
  const dry = arid(x, z), f3 = fbm(x / 640, z / 640, 4, SEED + 6), f1 = fbm(x / 170, z / 170, 3, SEED + 7);
  // the shore: a beach in the bays, a cliff on the headlands; the coast hills behind it
  const bold = smoothstep(-0.12, 0.22, fbm(z / 480, 3.1, 2, SEED + 8) + 0.55 * smoothstep(-700, -1700, z) + 0.6 * gauss(z - 1750, 380) - 0.8 * gauss(z - 420, 420));
  let h = -3 + 6 * smoothstep(-40, 40, d) + bold * 34 * smoothstep(4, 60, d) + (1 - bold) * 7 * smoothstep(40, 260, d);
  h = lerp(h, 12, smoothstep(260, 1100, d)); h += smoothstep(120, 900, d) * (46 + 52 * f3 + 13 * f1);
  // the mountain: its ridges, and what stands behind the ring along the north
  const mx = x + 60, mz = z + 1830, mr = hyp(mx / 1.35, mz), m = smoothstep(1500, 120, mr);
  if (m > 0) {
    // (ribs run down off the top with gullies between them, bent as they go: ridges on a square grid of noise look like one)
    const a = Math.atan2(mz, mx / 1.35) + 0.55 * fbm(x / 520, z / 520, 2, SEED + 19), rib = 0.5 + 0.5 * Math.cos(a * 8 + 1.6 * fbm(x / 380, z / 380, 2, SEED + 20));
    h += m ** 1.3 * (455 + 60 * crag(x, z, 430, SEED + 9)) + 120 * m * (1 - m) * 4 * (rib ** 1.4 - 0.45) * (0.7 + 0.6 * m) + 46 * m * crag(x, z, 170, SEED + 21);
  }
  const rim = smoothstep(-3250, -4000, z) * (1 - 0.7 * smoothstep(-2100, -2700, x)); if (rim > 0) h += rim * (210 + 150 * crag(x, z, 380, SEED + 10));
  // the desert: a floor as flat as a table, its mesas, hills round its far side
  if (dry > 0) {
    let q = 118 + 5 * fbm(x / 420, z / 420, 2, SEED + 11) + 0.7 * fbm(x / 60, z / 60, 2, SEED + 12) + smoothstep(3560, 4060, x) * (95 + 90 * crag(x, z, 300, SEED + 13));
    for (const [mX, mZ, a, b, rot, top] of MESAS) {
      const cs = Math.cos(rot), sn = Math.sin(rot), dx = x - mX, dz = z - mZ, e = Math.max(hyp((dx * cs + dz * sn) / a, (-dx * sn + dz * cs) / b)) * (1 + 0.22 * fbm(x / 90, z / 90, 3, SEED + 14));
      if (e < 2.1) q += top * (0.24 * smoothstep(2.1, 1.05, e) + 0.42 * smoothstep(1.07, 0.98, e) + 0.34 * smoothstep(0.86, 0.79, e)) * (0.94 + 0.1 * vnoise(x / 40, z / 40, SEED + 15));
    }
    h = lerp(h, q, dry);
  }
  // the bench over the gorge's south side, that the canyon road comes down off to the desert
  h += 104 * smoothstep(1.25, 0.35, hyp((x - 1010) / 640, (z + 470) / 400) * (1 + 0.14 * f1)) * (1 - 0.75 * dry);
  // the south: long wooded swells
  const south = smoothstep(1500, 2300, z) * (1 - dry); if (south > 0) h += south * (24 + 34 * fbm(x / 430, z / 430, 3, SEED + 16));
  const back = smoothstep(3450, 4050, z); if (back > 0) h += back * (70 + 80 * crag(x, z, 350, SEED + 17));
  // the Halden: a gorge under the mountain, a valley with a floor to it lower down
  if (z > -1500 && z < 1100 && x > -2100 && x < 1500) {
    const [rd, rs] = seg(HALDEN, x, z), bed = lerp(150, 1, rs ** 0.8), gorge = smoothstep(0.42, 0.18, rs);
    const wide = lerp(260, 30, gorge), side = lerp(420, 95, gorge);
    if (rd < wide + side) h = lerp(h, Math.min(h, bed + 5 + 0.03 * rd * (1 - gorge) + 2 * f1 * (1 - gorge)), smoothstep(wide + side, wide, rd));
  }
  return h;
};
/** The harbour town's shelf over the bay's south shore, and the lake's basin. */
export const meridianGround = (x, z) => {
  let h = base(x, z);
  const t = hyp(x - TOWN.x, (z - TOWN.z) * 0.9); if (t < TOWN.r + 220) h = lerp(h, 20 + (x < -1830 ? 0.056 * Math.min(320, -1830 - x) : 0.012 * (x + 1830)), smoothstep(TOWN.r + 220, TOWN.r - 60, t));
  const e = lakeE(x, z); if (e < 1.9) h = lerp(h, LAKE.y - 5 + 5.6 * smoothstep(0.35, 1.03, e) + 3 * smoothstep(1.03, 1.9, e), smoothstep(1.9, 1.2, e));
  return h;
};
const snowAt = (x, z) => 455 + 40 * fbm(x / 200, z / 200, 2, SEED + 18);

// ---------------------------------------------------------------- the roads
// (the ring: its points some six hundred metres apart, no bend in it tighter than a fast car takes flat out or nearly)
const RING = [[-2330, 0], [-2440, -330], [-2640, -740], [-2722, -1230], [-2676, -1740], [-2690, -2240], [-2540, -2700], [-2170, -3010], [-1690, -3060], [-1240, -2880], [-800, -2800], [-370, -2960], [60, -3180], [520, -3120], [900, -2850], [1330, -2760], [1800, -2850], [2310, -2700], [2740, -2330], [2960, -1820],
  [3040, -1240], [3060, -650], [3060, 0], [3060, 650], [3040, 1240], [2930, 1790], [2640, 2260], [2190, 2520], [1690, 2540], [1230, 2700], [790, 2970], [260, 3060], [-230, 2900], [-660, 2700], [-1130, 2720], [-1580, 2900], [-2050, 2800], [-2390, 2440], [-2530, 1970], [-2510, 1480], [-2400, 1130], [-2330, 860]];
const BAY = [[-2330, 860], [-2318, 640], [-2314, 430], [-2318, 220], [-2330, 0]];
const ARCH = [[627, -820], [690, -730], [753, -640]];
const NEAR_RING = (x, z) => RING.reduce((a, p) => (hyp(p[0] - x, p[1] - z) < hyp(a[0] - x, a[1] - z) ? p : a));
/** What a highway is, and a two-lane road: half as wide as `width` says from the middle to the edge (m). */
const HIGHWAY = { kind: 'road', width: 8.6, lanes: 4, apron: 2, level: true, shoulder: 12, smooth: 16, cut: 26, highway: true };
const LANE = { kind: 'road', width: 3.9, lanes: 2, apron: 1.2, level: true, shoulder: 9, cut: 16 };
export const MERIDIAN_ROUTES = {
  'Meridian Highway': { points: RING, ...HIGHWAY, grade: 0.05 },
  // (nothing under it but the bay: its deck is carried on piers, world/Decks.js)
  'Bay Bridge': { points: BAY, ...HIGHWAY, grade: 0.05, viaduct: { rise: 15 } },
  'Summit Pass': { points: [[-2676, -1740, 'Meridian Highway'], [-2430, -1700], [-2150, -1590], [-1930, -1530], [-1760, -1610], [-1640, -1760], [-1490, -1800], [-1400, -1700], [-1440, -1560], [-1400, -1430], [-1270, -1390], [-1150, -1470], [-1090, -1610], [-960, -1640], [-880, -1540], [-890, -1400], [-800, -1300], [-650, -1290], [-480, -1330], [-300, -1270], [-140, -1190], [30, -1200], [170, -1130], [260, -1010], [370, -930], [490, -910], [580, -870], [627, -820]], ...LANE, grade: 0.095, smooth: 12 },
  // (over the Halden's gorge on one arch)
  'Halden Arch': { points: [[627, -820, 'Summit Pass'], [690, -730], [753, -640]], ...LANE, grade: 0.05, viaduct: { rise: 3, arch: true } },
  'Canyon Road': { points: [[753, -640, 'Halden Arch'], [820, -560], [950, -505], [1100, -440], [1240, -380], [1410, -410], [1580, -360], [1730, -250], [1900, -230], [2080, -290], [2270, -330], [2480, -250], [2700, -210], [2900, -230], [3060, -260, 'Meridian Highway']], ...LANE, grade: 0.07, smooth: 12 },
  'Valley Road': { points: [[-2510, 1480, 'Meridian Highway'], [-2330, 1420], [-2130, 1350], [-1890, 1330], [-1650, 1270], [-1440, 1130], [-1240, 960], [-1000, 860], [-760, 830], [-520, 740], [-290, 620], [-40, 590], [210, 640], [470, 620], [720, 520], [980, 480], [1240, 540], [1500, 560], [1760, 470], [2040, 420], [2220, 560], [2440, 640], [2700, 620], [2900, 640], [3060, 650, 'Meridian Highway']], ...LANE, grade: 0.07, smooth: 12 },
  'Forest Road': { points: [[1230, 2700, 'Meridian Highway'], [1160, 2570], [1080, 2430], [1070, 2280], [1140, 2110], [1130, 1940], [1000, 1800], [830, 1720], [660, 1710], [480, 1740], [300, 1690], [190, 1560], [200, 1400], [120, 1260], [-30, 1170], [-90, 1030], [-30, 880], [60, 760], [210, 640, 'Valley Road']], ...LANE, grade: 0.09, smooth: 12 },
  'Cape Road': { points: [[-2400, 1130, 'Meridian Highway'], [-2540, 1180], [-2690, 1290], [-2840, 1430], [-2960, 1590], [-3010, 1760], [-2960, 1930], [-2860, 2070], [-2770, 2220], [-2650, 2350], [-2520, 2430], [-2390, 2440, 'Meridian Highway']], ...LANE, grade: 0.08, smooth: 12 },
  'Observatory Road': { points: [[-650, -1290, 'Summit Pass'], [-620, -1400], [-520, -1480], [-400, -1470], [-310, -1550], [-330, -1670], [-240, -1760]], ...LANE, width: 3.4, grade: 0.12, smooth: 10 },
};

// ---------------------------------------------------------------- the ground
const FARMS = fields({ rot: 0.18, w: 74, d: 128, seed: SEED + 22, crops: [['wheat', 3], ['green', 3], ['plough', 2], ['fallow', 2], ['vines', 1.6]] });
const CROPS = { wheat: [1.9, 1.62, 0.78], green: [0.86, 1.2, 0.74], plough: [1.05, 0.92, 0.82], fallow: [1.32, 1.12, 0.82], vines: [0.8, 0.98, 0.62] };
const VALLEY = [[-1560, 1030], [-1240, 960], [-1000, 860], [-760, 830], [-520, 740], [-290, 620], [-40, 590], [210, 640], [470, 620], [720, 520]];
/** The field at a point of the valley's farmland, or null. */
const farmAt = (x, z) => {
  if (x < -1650 || x > 860 || z < 240 || z > 1240) return null;
  const [d] = seg(VALLEY, x, z), w = 250 + 90 * fbm(x / 260, z / 260, 2, SEED + 23); if (d > w) return null;
  const f = FARMS(x, z); return f.edge < 3.5 ? null : f;
};
const T0 = { x: -2085, z: 1296 };
/** Tarmac laid before the showroom and the filling stations, out to the road: [x, z, the way it runs out (yaw), half its width, from, to (m)]. */
const PAVED = [[T0.x + 2, T0.z + 4, 0, 24, -2, 47], [-2452, 1010, 1.2, 15, -3, 100], [3128, 262, -Math.PI / 2, 16, -3, 66], [3126, 330, -Math.PI / 2, 14, -1, 64], [-900, 2652, 0, 15, -3, 90], [-2010, 1376, Math.PI, 12, -1, 36]];
const paved = (x, z, more = 0) => PAVED.some(([px, pz, yaw, w, a, b]) => { const s = Math.sin(yaw), c = Math.cos(yaw), dx = x - px, dz = z - pz, f = dx * s + dz * c, o = dx * c - dz * s; return f > a - more && f < b + more && Math.abs(o) < w + more; });
const inTown = (x, z) => hyp(x - TOWN.x, (z - TOWN.z) * 0.9) < TOWN.r - 40;
const surface = (x, z, h, sl, s) => {
  if (s === SURFACE.SNOW || s === SURFACE.RIVERBED) return s;
  if (paved(x, z)) return SURFACE.ROAD;
  const d = x - shore(z), dry = arid(x, z), n = fbm(x / 34, z / 34, 3, SEED + 24);
  if (h < 0.2 && d < 60) return SURFACE.SAND;
  if (d < 74 + 18 * n && h < 4.2) return SURFACE.SAND;                                      // the beaches
  if (s === SURFACE.ROCK || sl > 0.95) return SURFACE.ROCK;
  if (dry > 0.5 + 0.25 * n) { const m = fbm(x / 120, z / 120, 3, SEED + 25); return sl > 0.5 ? SURFACE.ROCK : m > 0.24 ? SURFACE.GRAVEL : m < -0.2 ? SURFACE.DIRT : SURFACE.SAND; }
  const e = lakeE(x, z); if (e < 1.12) return SURFACE.GRAVEL;
  const f = farmAt(x, z); if (f) return f.crop === 'plough' || f.crop === 'vines' ? SURFACE.DIRT : SURFACE.GRASS;
  return s === SURFACE.DIRT && !inTown(x, z) ? SURFACE.GRASS : s;
};
const tint = (x, z, layer, h, c) => {
  const dry = arid(x, z), v = 0.92 + 0.16 * vnoise(x / 41, z / 41, SEED + 26);
  let k = layer === 'rock' ? [lerp(0.96, 1.5, dry), lerp(0.94, 0.9, dry), lerp(0.92, 0.62, dry)] : layer === 'sand' ? [lerp(1.06, 1.2, dry), lerp(1, 0.86, dry), lerp(0.92, 0.6, dry)]
    : layer === 'dirt' || layer === 'gravel' ? [lerp(1, 1.32, dry), lerp(0.96, 0.9, dry), lerp(0.9, 0.64, dry)] : layer === 'grass' ? [lerp(1, 1.5, dry), lerp(1.04, 1.12, dry), lerp(0.9, 0.7, dry)] : [1, 1, 1];
  // (the coast's hills gone to straw where the wind gets at them; the farms in their colours)
  if (layer === 'grass' && dry < 0.5) { const straw = smoothstep(0.05, 0.4, fbm(x / 230, z / 230, 3, SEED + 27)) * smoothstep(1700, 500, x - shore(z)); k = [k[0] * lerp(1, 1.42, straw), k[1] * lerp(1, 1.1, straw), k[2] * lerp(1, 0.82, straw)]; }
  const f = layer === 'grass' || layer === 'dirt' ? farmAt(x, z) : null; if (f) { const t = CROPS[f.crop], rows = 0.88 + 0.12 * Math.sin(f.u * (f.crop === 'vines' ? 2.4 : 1.5)); k = [t[0] * rows, t[1] * rows, t[2] * rows]; }
  for (let i = 0; i < 3; i++) c[i] *= k[i] * v;
};
// the woods' kinds (render/Vegetation.js TREE_SETS.meridian): 0 pine, 1 fir, 2 oak, 3 birch, 4 dead, 5 palm, 6 acacia, 7 cactus
const TREE = { pine: 0, fir: 1, oak: 2, birch: 3, snag: 4, palm: 5, acacia: 6, thor: 7 };
const grown = (k, R) => { switch (k) {
  case TREE.palm: return [k, 9 + 7 * R(), 0.19]; case TREE.oak: return [k, 7 + 6 * R(), 0.3]; case TREE.birch: return [k, 9 + 6 * R(), 0.16]; case TREE.acacia: return [k, 3.6 + 3 * R(), 0.16];
  case TREE.thor: return [k, 2.2 + 2.6 * R(), 0.22]; case TREE.snag: return [k, 7 + 6 * R(), 0.2]; case TREE.fir: { const h = 13 + 13 * R(); return [k, h, 0.16 + h * 0.009]; } default: { const h = 11 + 12 * R(); return [k, h, 0.15 + h * 0.01]; }
} };
const woods = (x, z, s, h, R, roll) => {
  const d = x - shore(z), dry = arid(x, z);
  if (d < 26 || h < 1.5 || paved(x, z, 6) || seg(BAY, x, z)[0] < 16 || seg(ARCH, x, z)[0] < 10) return null;               // (nor up through the bridges' decks)
  if (s === SURFACE.ROCK) return roll < 0.03 && dry < 0.4 && h < 420 ? grown(TREE.pine, R) : null;
  if (dry > 0.45) { const oasis = 0; return roll < 0.006 + 0.012 * smoothstep(0.1, 0.4, fbm(x / 140, z / 140, 2, SEED + 28)) + oasis ? grown(R() < 0.55 ? TREE.thor : R() < 0.9 ? TREE.acacia : TREE.snag, R) : null; }
  if (inTown(x, z)) return roll < 0.018 ? grown(R() < 0.6 ? TREE.palm : TREE.oak, R) : null;
  const f = farmAt(x, z); if (f) return null;
  const [vd] = seg(VALLEY, x, z); if (vd < 340 && z > 200 && z < 1260 && x < 900 && x > -1700) return roll < 0.05 ? grown(R() < 0.7 ? TREE.oak : TREE.birch, R) : null;
  // palms along the shore, oaks and grass on the coast hills, and the further in the more it is forest: pine in the south, fir up the mountain
  if (d < 260 && h < 22) return roll < 0.03 ? grown(TREE.palm, R) : null;
  if (h > 440) return null;
  const inland = smoothstep(300, 1100, d), high = smoothstep(130, 260, h), south = smoothstep(1100, 1900, z), north = smoothstep(-1300, -2100, z), n = fbm(x / 210, z / 210, 3, SEED + 29);
  const den = clamp(0.05 + 0.34 * Math.max(south, north, high) * inland + 0.42 * smoothstep(-0.1, 0.4, n) * (0.3 + 0.7 * Math.max(south, north, high)) * inland, 0.02, 0.62) * smoothstep(440, 360, h);
  if (roll > den) return null;
  const q = R(); return grown(high > 0.4 || north > 0.6 ? (q < 0.62 ? TREE.fir : q < 0.94 ? TREE.pine : TREE.snag) : south > 0.4 ? (q < 0.66 ? TREE.pine : q < 0.84 ? TREE.oak : q < 0.96 ? TREE.birch : TREE.fir) : q < 0.62 ? TREE.oak : q < 0.86 ? TREE.pine : TREE.birch, R);
};

// ---------------------------------------------------------------- what stands there
/** Port Meridian: its houses either side of the valley road and up two streets off it. */
const HOUSES = (() => {
  const out = [], put = (x, z, yaw) => { if (out.every((h) => hyp(h.x - x, h.z - z) > 17) && hyp(x - T0.x, z - T0.z) > 60) out.push({ type: 'villa', x: Math.round(x), z: Math.round(z), yaw }); };
  const main = [[-2130, 1350], [-1990, 1340], [-1890, 1330], [-1770, 1310], [-1650, 1270]];
  for (let i = 1; i < main.length; i++) { const [ax, az] = main[i - 1], [bx, bz] = main[i], l = hyp(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l; for (let s = 12; s < l; s += 23) for (const side of [-1, 1]) put(ax + ux * s + uz * side * 23, az + uz * s - ux * side * 23, Math.atan2(-uz * side, ux * side)); }
  for (const [x, dir] of [[-1960, 1], [-1840, 1], [-1960, -1], [-1840, -1]]) for (let q = 52; q < 190; q += 25) for (const side of [-1, 1]) put(x + side * 17, 1332 + dir * q, side > 0 ? -Math.PI / 2 : Math.PI / 2);
  return out;
})();

/** The walls of a building w x d (its middle at x, z), for the cars (world/WorldGen.js). */
const walled = (w, d, x = 0, z = 0, r = 0.4) => (L, wall) => { const a = w / 2, b = d / 2; wall(L, x - a, z - b, x + a, z - b, r); wall(L, x + a, z - b, x + a, z + b, r); wall(L, x + a, z + b, x - a, z + b, r); wall(L, x - a, z + b, x - a, z - b, r); };

/** Medal times are what a careful fast driver takes in a sports car (tools/pars.mjs; gold a little better than that). */
const PAR = { ring: { gold: 390, silver: 450, bronze: 560 }, coastrun: { gold: 108, silver: 126, bronze: 158 }, summit: { gold: 148, silver: 172, bronze: 215 }, flats: { gold: 100, silver: 116, bronze: 145 }, valley: { gold: 130, silver: 152, bronze: 190 }, forest: { gold: 89, silver: 104, bronze: 130 }, crossing: { gold: 255, silver: 294, bronze: 360 }, hotcoast: { gold: 122, silver: 146, bronze: 190 }, hotflats: { gold: 112, silver: 134, bronze: 172 }, wanted: { gold: 440, silver: 530, bronze: 690 } };

export const MERIDIAN = stretch({
  ...HIGHLAND, id: 'meridian', name: 'Cape Meridian', short: 'Meridian', seed: SEED, half: HALF, res: 2, coarse: 4, waterRes: 4, ground: 'meridian', trees: 'meridian', young: null, build: 'highway',
  blurb: 'Eight kilometres of tarmac country: a four-lane ring of twenty-one kilometres by the sea, behind a mountain and down a desert, and the fast small roads across the middle.',
  station: { x: T0.x, z: T0.z, name: 'Meridian Motors' }, spawn: { x: T0.x + 8, z: T0.z + 26, yaw: -Math.PI / 2 }, dealer: 'Meridian Motors',
  baseHeight: meridianGround, roughOf: (h, x, z) => (arid(x, z) > 0.5 ? 0.08 : 0.16), tint, tintRange: 3, rockTint: true, snowLine: 455, snowLineAt: snowAt, roadSurface: SURFACE.ROAD,
  mudFields: 0, mudTracks: 0, puddles: 0, rockFields: 0.06, looseRocks: 0, crossings: true, wornTracks: false, rockRelief: false, sandBed: true, deepBogs: null, boulderMax: 1800, farWoods: 0.4, trailWoods: false,
  sea: { level: SEA, sheet: true },
  river: { points: HALDEN, widthStart: 7, widthEnd: 24, depthStart: 0.7, depthEnd: 1.5, fords: [], cut: 1.2, minDrop: 0.004, bank: 0.16, valley: 40 },
  pads: { ...HIGHLAND.pads, villa: 11, station: 15, petrol: 24, diner: 16, observatory: 18, lighthouse: 8, turbine: 0, harbour: 0, warehouse: 16 },
  roadside: null, under: { bush: 0.35, fern: 0.25, reed: 0.3 }, mudTint: [0.24, 0.18, 0.12], windDir: [0.9, 0.3], dustiness: 0.8,
  dust: { [SURFACE.DIRT]: [0.5, 0.4, 0.29], [SURFACE.GRAVEL]: [0.52, 0.45, 0.37], [SURFACE.SAND]: [0.66, 0.52, 0.37], [SURFACE.ROAD]: [0.4, 0.39, 0.38], [SURFACE.GRASS]: [0.42, 0.36, 0.24], [SURFACE.MUD]: [0.24, 0.18, 0.12], [SURFACE.ROCK]: [0.5, 0.45, 0.4] },
  atmosphere: { fog: 0.00016, cover: 0.34 }, air: { fog: 0.00016, cover: 0.34, sun: 1.08, sat: 1.08, fade: 260 },
  // what stands along its roads (world/Highway.js)
  highway: {
    // (the roads as traffic takes them: game/Traffic.js)
    routes: [['Meridian Highway', 'Bay Bridge'], ['Summit Pass', 'Halden Arch', 'Canyon Road'], ['Valley Road'], ['Forest Road'], ['Cape Road']],
    // (no barrier before these, nor through the town: x, z, r)
    open: [[T0.x, 1347, 75], [-1890, 1330, 200], ...PAVED.slice(1).map(([x, z, yaw, w, , b]) => [x + Math.sin(yaw) * b * 0.8, z + Math.cos(yaw) * b * 0.8, w + 30])],
    tubes: [{ on: 'Meridian Highway', near: [60, -3180], len: 420, kind: 'tunnel', name: 'North Tunnel' }, { on: 'Meridian Highway', near: [900, -2850], len: 260, kind: 'gallery', name: 'Slide Gallery' }, { on: 'Meridian Highway', near: [-2690, -2240], len: 240, kind: 'gallery', name: 'Cliff Gallery' }, { on: 'Summit Pass', near: [-1440, -1560], len: 90, kind: 'gallery', name: '' }],
    lamps: [{ on: 'Bay Bridge', near: [-2314, 430], len: 900 }, { on: 'Valley Road', near: [-1890, 1330], len: 620 }, { on: 'Meridian Highway', near: [-2510, 1480], len: 900 }, { on: 'Meridian Highway', near: [-2676, -1740], len: 260 }, { on: 'Meridian Highway', near: [3060, -260], len: 260 }, { on: 'Meridian Highway', near: [3060, 650], len: 260 }, { on: 'Meridian Highway', near: [1230, 2700], len: 260 }],
    gantries: [
      { on: 'Meridian Highway', near: [-2520, 1900], way: 1, text: [['PORT MERIDIAN', 'Valley Rd', 'right'], ['BAY BRIDGE', '', 'up']] }, { on: 'Meridian Highway', near: [-2440, -330], way: -1, text: [['PORT MERIDIAN', '2 km', 'up'], ['THE CAPE', '', 'up']] },
      { on: 'Meridian Highway', near: [-2722, -1230], way: 1, text: [['SUMMIT PASS', '500 m', 'right'], ['NORTH TUNNEL', '', 'up']] }, { on: 'Meridian Highway', near: [2310, -2700], way: 1, text: [['THE FLATS', '', 'up'], ['CANYON ROAD', '2.5 km', 'right']] },
      { on: 'Meridian Highway', near: [3040, -1240], way: 1, text: [['CANYON ROAD', '1 km', 'right'], ['SOUTH WOODS', '', 'up']] }, { on: 'Meridian Highway', near: [3040, 1240], way: -1, text: [['VALLEY ROAD', '600 m', 'left'], ['THE FLATS', '', 'up']] },
      { on: 'Meridian Highway', near: [1690, 2540], way: 1, text: [['FOREST ROAD', '500 m', 'right'], ['PORT MERIDIAN', '6 km', 'up']] }, { on: 'Meridian Highway', near: [-1580, 2900], way: 1, text: [['THE CAPE', '1 km', 'left'], ['BAY BRIDGE', '', 'up']] },
    ],
  },
  trails: trailsOf('meridian', MERIDIAN_ROUTES),
  landmarks: [
    { type: 'station', x: T0.x, z: T0.z, yaw: 0, sign: 'MERIDIAN MOTORS' }, { type: 'garage', x: T0.x - 34, z: T0.z + 1, yaw: 0 }, ...HOUSES,
    { type: 'petrol', name: 'Bayside Fuel', x: -2452, z: 1010, yaw: 1.2 }, { type: 'petrol', name: 'Flats Fuel', x: 3128, z: 262, yaw: -Math.PI / 2 }, { type: 'petrol', name: 'Pine Fuel', x: -900, z: 2652, yaw: 0 }, { type: 'diner', name: 'the Long Straight Diner', x: 3126, z: 330, yaw: -Math.PI / 2 }, { type: 'diner', name: 'Harbour Diner', x: -2010, z: 1376, yaw: Math.PI },
    { type: 'lighthouse', name: 'Meridian Light', x: -3085, z: 1762, yaw: 0 }, { type: 'observatory', name: 'the Observatory', x: -226, z: -1794, yaw: 0.3 }, { type: 'lookout', name: 'Summit View', x: -626, z: -1262, yaw: 2.9 }, { type: 'mast', name: 'the Cape mast', x: -2600, z: 1700, yaw: 0 },
    { type: 'warehouse', x: -1905, z: 1120, yaw: 0.1 }, { type: 'warehouse', x: -1850, z: 1118, yaw: 0.1 },
    ...[[3560, -420], [3640, -180], [3560, 60], [3650, 900], [3570, 1130], [3480, 1400], [3620, -700]].map(([x, z], i) => ({ type: 'turbine', x, z, yaw: -1.2 + 0.05 * i })),
  ],
  beacons: [
    { id: 0, name: 'Bay Bridge', x: -2338, z: -34 }, { id: 1, name: 'Meridian Light', x: -3036, z: 1746 }, { id: 2, name: 'Summit View', x: -644, z: -1272 }, { id: 3, name: 'The Observatory', x: -246, z: -1772 }, { id: 4, name: 'Halden Arch', x: 612, z: -842 },
    { id: 5, name: 'North Tunnel', x: 360, z: -3148 }, { id: 6, name: 'The Flats', x: 3078, z: 0 }, { id: 7, name: 'Mesa Bend', x: 2270, z: -346 }, { id: 8, name: 'Long Lake', x: 1018, z: 1822 }, { id: 9, name: 'South Woods', x: 260, z: 3078 },
  ],
  races: [
    { id: 'meridianring', kind: 'rally', name: 'The Ring', desc: 'All of it: over the bay, up the shore, through the tunnel, down the flats and home by the woods. Twenty-one kilometres.', via: [[-2330, 860], [-2314, 430], [-2330, 0], [-2722, -1230], [-1240, -2880], [900, -2850], [3040, -1240], [3060, 650], [2190, 2520], [260, 3060], [-1580, 2900], [-2530, 1970], [-2400, 1130]], cps: 14, r: 16, par: PAR.ring, prize: 5 },
    { id: 'coastrun', kind: 'rally', name: 'Coast Run', desc: 'The bridge and the shore, flat out, to the mouth of the mountain.', via: [[-2510, 1480], [-2330, 860], [-2330, 0], [-2722, -1230], [-2690, -2240], [-1690, -3060]], cps: 6, r: 16, par: PAR.coastrun, prize: 2 },
    { id: 'summitpass', kind: 'rally', name: 'Summit Pass', desc: 'Up the hairpins to the view and down to the arch. Two lanes, one of them somebody else\'s.', trail: 'Summit Pass', cps: 8, r: 12, par: PAR.summit, prize: 2.6 },
    { id: 'theflats', kind: 'rally', name: 'The Flats', desc: 'Down the desert\'s edge: four kilometres to find out what she will do.', via: [[2310, -2700], [2960, -1820], [3060, 0], [3040, 1240], [2190, 2520]], cps: 5, r: 16, par: PAR.flats, prize: 1.8 },
    { id: 'valleyrun', kind: 'rally', name: 'Valley Run', desc: 'From the harbour through the farms to the desert.', trail: 'Valley Road', cps: 9, r: 12, par: PAR.valley, prize: 2.2 },
    { id: 'forestrun', kind: 'rally', name: 'Forest Road', desc: 'Three kilometres of not seeing round the next one.', trail: 'Forest Road', cps: 6, r: 11, par: PAR.forest, prize: 2.2 },
    { id: 'capecrossing', kind: 'rally', name: 'Cape to Canyon', desc: 'Off the shore, over the mountain, across the arch and out through the red walls to the flats.', via: [[-2722, -1230], [-2676, -1740], [-800, -1300], [627, -820], [753, -640], [1900, -230], [3060, -260]], cps: 11, r: 12, par: PAR.crossing, prize: 3.4 },
    // (with the police after you: core/Highways.js)
    { id: 'hotcoast', kind: 'rally', heat: 2, name: 'Hot Coast', desc: 'The bridge and the shore again, but they were told you were coming. Caught is out.', via: [[-2510, 1480], [-2330, 860], [-2330, 0], [-2722, -1230], [-2690, -2240], [-1690, -3060]], cps: 6, r: 16, par: PAR.hotcoast, prize: 3 },
    { id: 'hotflats', kind: 'rally', heat: 3, name: 'Hot Flats', desc: 'Nowhere to hide on the Flats: four kilometres of them behind you and a roadblock somewhere ahead.', via: [[2310, -2700], [2960, -1820], [3060, 0], [3040, 1240], [2190, 2520]], cps: 5, r: 16, par: PAR.hotflats, prize: 3.4 },
    { id: 'wanted', kind: 'rally', heat: 4, name: 'Wanted', desc: 'All the way round, twenty-one kilometres, with every patrol car on the Cape after you and spikes in the gaps.', via: [[-2330, 860], [-2314, 430], [-2330, 0], [-2722, -1230], [-1240, -2880], [900, -2850], [3040, -1240], [3060, 650], [2190, 2520], [260, 3060], [-1580, 2900], [-2530, 1970], [-2400, 1130]], cps: 14, r: 16, par: PAR.wanted, prize: 9 },
  ],
  modes: { arena: { x: 3060, z: 300, yaw: 0 }, hill: { x: -620, z: -1276, r: 18, name: 'Summit View' }, hillStart: [-1093, -1605, 0.3] },
  gen: graded([
    { road: 'Meridian Highway', grade: 0.05, smooth: 150, ease: 90, ends: [null, null] },
    { road: 'Summit Pass', grade: 0.095, smooth: 40, ease: 24, ends: [{ road: 'Meridian Highway' }, 178] },
    { road: 'Canyon Road', grade: 0.07, smooth: 50, ease: 30, ends: [178, { road: 'Meridian Highway' }] },
    { road: 'Valley Road', grade: 0.07, smooth: 60, ease: 40, ends: [{ road: 'Meridian Highway' }, { road: 'Meridian Highway' }] },
    { road: 'Forest Road', grade: 0.09, smooth: 40, ease: 26, ends: [{ road: 'Meridian Highway' }, { road: 'Valley Road' }] },
    { road: 'Cape Road', grade: 0.08, smooth: 40, ease: 26, ends: [{ road: 'Meridian Highway' }, { road: 'Meridian Highway' }] },
    { road: 'Observatory Road', grade: 0.12, smooth: 24, ease: 14, ends: [{ road: 'Summit Pass' }, null] },
  ], {
    detail: (x, z) => (farmAt(x, z) ? 0.25 : 0.7), noField: (x, z) => inTown(x, z) || !!farmAt(x, z),
    water({ setWater, hAt, waterRes }) {
      for (let z = -HALF; z <= HALF; z += waterRes) { const c = shore(z); for (let x = -HALF; x <= Math.min(HALF, c + 420); x += waterRes) if (x < c - 40 || (x < c + 420 && hAt(x, z) < SEA + 0.1)) setWater(x, z, SEA); }
      for (let x = LAKE.x - 460; x <= LAKE.x + 460; x += waterRes) for (let z = LAKE.z - 340; z <= LAKE.z + 340; z += waterRes) if (lakeE(x, z) < 1.22) setWater(x, z, LAKE.y - 0.35);
    },
    surface, trees(ctx) { plant(ctx, 6.5, woods, 7); },
    walls: { station: walled(16, 9), villa: walled(8.6, 7.4), warehouse: walled(26, 14), diner: walled(15, 6), observatory: (L, wall) => { walled(10, 10)(L, wall); walled(9, 6.4, 8.6)(L, wall); }, petrol: (L, wall) => { walled(13, 6, 0, -6.4)(L, wall); for (const x of [-6, 6]) wall(L, x, 1.9, x, 9.1, 0.4); wall(L, 12.6, 11, 12.6, 11, 0.3); } },
  }),
});

/** Cape Meridian, as the lobby and the rooms know it. */
export const MERIDIAN_REGIONS = [{ id: 'meridian', map: MERIDIAN, at: MERIDIAN_AT }];
export const MERIDIAN_DEF = {
  id: 'highway', name: 'Cape Meridian', short: 'Meridian', level: 'Fast',
  blurb: 'Highways. Four lanes for twenty-one kilometres, by the sea, through a mountain and down the edge of a desert, with quick two-lane roads across the middle; other people on all of them, and the police.',
  note: 'This one is for the sports cars. Overtake where you can see. If a patrol car clocks you, lose it: get out of its sight and stay there.',
  tagline: 'Twenty-one kilometres of highway, and somebody after you.',
  start: 'meridian', dealer: MERIDIAN.dealer, atmosphere: MERIDIAN.atmosphere, traffic: true, police: true,
  races: [],
};
