// The Wilds (world/maps/wilds.js), south-east: Timberfall, steep logging hills. Nothing here is level for long.
//
//   Timber Road      the haul road through: up from Mudwater, past the camp, over the creek and north to the red rock
//   Creekbed Crawl   up the bed of Timberfall Creek, boulder to boulder, the banks too steep to leave by
//   Skidder Hill     where the timber was dragged down: straight up, roots and trunks across it
//   Devil's Steps    ledge after ledge up the south face of Baldy
//   The Widowmaker   a hill climb nobody should need
//   Sidehill Track   round the flank of Baldy, always tilted towards the drop
//   Cutover Loop     through the felled ground: stumps, slash and mud
import { SURFACE } from '../../physics/Surfaces.js';
import { graded } from './seams.js';
import { rng } from '../Noise.js';
import { stretch, trailsOf, gauss } from './country.js';
import { WILD, ALPINE, along, nearTo, rim, track, climb, woods, unmade, clamp, lerp, smoothstep, fbm, ridged, rounded, vnoise, hyp } from './wildland.js';

const SEED = 7420;
export const TIMBERFALL_AT = [2048, 0];
export const CREEK = [[210, -700], [130, -560], [150, -420], [60, -270], [-30, -130], [-70, 20], [-40, 160], [-120, 300], [-90, 450], [-170, 600], [-130, 760], [-190, 900], [-180, 1024]];
export const CREEK_FORDS = [[-70, 20], [-170, 600], [60, -270]];
const CAMP = { x: -430, z: 120 }, CAMP_Y = 96,  BALDY = { x: 440, z: 190 }, LANDING = { x: 470, z: -470 }, CUT = { x: -560, z: -480, r: 260 }, SOUTH = { x: 330, z: 720 };
const nearCreek = nearTo(CREEK, 340);

/** Steep wooded ridges either side of the creek's valley, Baldy standing over them bare-topped. */
export const timberfallGround = (x, z) => {
  const wx = x + 70 * fbm(x / 380, z / 380, 2, SEED + 1), wz = z + 70 * fbm(x / 380 + 2.3, z / 380 - 5.1, 2, SEED + 2);
  let h = 78 + 26 * smoothstep(-1000, 200, x) + 64 * ridged(wx / 560, wz / 560, 2, SEED + 3) + 12 * fbm(wx / 170, wz / 170, 2, SEED + 4) + 1.6 * fbm(x / 38, z / 38, 2, SEED + 8);
  // (the creek's valley, its floor falling evenly from its head to the south edge)
  const c = nearCreek(x, z), floor = lerp(104, 56, clamp((z + 700) / 1724, 0, 1));
  if (c.d < 340) h = lerp(h, Math.min(h, floor + 2 + 0.09 * c.d + 5 * smoothstep(20, 70, c.d)), smoothstep(320, 60, c.d));
  const b = hyp((x - BALDY.x) * 1.0, (z - BALDY.z) * 0.82) * (1 + 0.14 * fbm(x / 120, z / 120, 2, SEED + 5));
  h += 118 * Math.pow(smoothstep(400, 22, b), 1.25);
  h = lerp(h, 88 + 6 * fbm(x / 60, z / 60, 2, SEED + 6), 0.75 * smoothstep(CUT.r * 1.25, CUT.r * 0.5, hyp(x - CUT.x, z - CUT.z)));
  h += rim(x, z, { east: 120, south: 85 }) * (0.65 + 0.5 * ridged(x / 200, z / 200, 3, SEED + 7)) * (1 - 0.8 * gauss(x + 185, 110) * smoothstep(400, 900, z));
  // (a gap in the hills where the way comes in from Mudwater)
  const g = hyp((x + 1024) / 1.5, z - 150);
  if (g < 230) h = lerp(h, 72 + 5 * fbm(x / 90, z / 90, 2, SEED + 9), smoothstep(230, 60, g));
  // (a landing cut for the camp, on the shoulder over the creek)
  const d = hyp(x - CAMP.x, z - CAMP.z);
  return d < 170 ? lerp(h, CAMP_Y, smoothstep(170, 45, d)) : h;
};

export const TIMBERFALL_ROUTES = {
  'Timber Road': track([[-1024, 150], [-640, 190], [CAMP.x, CAMP.z + 34], [-70, 20], [190, -210], [300, -560], [250, -1024]], { width: 2.4, routeGrade: 0.17, extend: [8, 8] }),
  'Creekbed Crawl': climb(along(CREEK, [-170, 600], [-70, 20]), { width: 2.2, ford: 0.32, smooth: 4, natural: false }),
  'Skidder Hill': climb([[80, -90, 'Timber Road'], [122, -36], [168, 8], [232, 52], [300, 100], [372, 150], [BALDY.x - 14, BALDY.z - 10]], { width: 2.2, grade: 0.55 }),
  "Devil's Steps": track([[SOUTH.x, SOUTH.z], [400, 430], [BALDY.x + 6, BALDY.z + 16]], { wander: 2, grade: 0.5, routeGrade: 0.42 }),
  'The Widowmaker': climb([[720, 90], [668, 108], [612, 128], [552, 152], [500, 172], [BALDY.x + 14, BALDY.z - 4]], { grade: 0.72 }),
  'Sidehill Track': track([[320, -540, 'Timber Road'], [LANDING.x - 26, LANDING.z + 22], [690, -150], [720, 90], [660, 330], [SOUTH.x, SOUTH.z]], { width: 1.8, wander: 2, routeGrade: 0.2 }),
  'South Fork Track': track([[CAMP.x, CAMP.z + 34], [-400, 470], [-170, 600], [SOUTH.x, SOUTH.z]], { ford: 0.5 }),
  'Cutover Loop': track([[-640, 190, 'Timber Road'], [-740, -40], [-760, -300], [-680, -560], [-500, -640], [-380, -480], [-450, -250], [-400, -60], [CAMP.x - 30, CAMP.z - 30]], { wander: 5 }),
  'North Ridge Track': track([[-500, -640], [-620, -840], [-330, -900], [-60, -860], [250, -1010]], { wander: 4 }),
  'East Ridge Track': track([[720, 90], [860, 300], [820, 560], [600, 760], [SOUTH.x, SOUTH.z]], { wander: 3 }),
  'Backwoods Track': track([[-500, -640], [-90, -640], [60, -270], [190, -210, 'Timber Road']], { ford: 0.45, wander: 4 }),
};

const inCut = (x, z) => hyp(x - CUT.x, z - CUT.z) / (CUT.r * (0.9 + 0.2 * vnoise(x / 60, z / 60, SEED + 26)));
const tint = (x, z, layer, h, c) => {
  const v = 0.9 + 0.16 * vnoise(x / 21, z / 21, SEED + 30);
  const k = layer === 'grass' ? [0.86, 0.77, 0.5] : layer === 'mud' ? [1.02, 0.9, 0.64] : layer === 'dirt' ? [0.66, 0.5, 0.37] : layer === 'forest' ? [0.86, 0.84, 0.76] : [0.94, 0.9, 0.84];
  for (let i = 0; i < 3; i++) c[i] *= k[i] * v;
};

export const TIMBERFALL = stretch({
  ...WILD, id: 'timberfall', water: { peat: 0.6 }, name: 'Timberfall', short: 'Timberfall', seed: SEED,
  blurb: 'Steep logging hills: creek beds, roots, trunks and hill climbs.',
  station: { x: CAMP.x, z: CAMP.z, name: 'Timberfall Camp' }, spawn: { x: CAMP.x + 6, z: CAMP.z + 30, yaw: Math.PI / 2 }, dealer: 'Timberfall Camp',
  baseHeight: timberfallGround, roughOf: (h) => clamp((h - 50) / 150, 0.35, 0.95), tint, vergeTint: [1.2, 1.35, 1.2], tintRange: 2,
  puddles: 14, mudFields: 2.6, rockFields: 2, mudTracks: 0.6, deepMud: 1.1, tors: 5, looseRocks: 6,
  deepBogs: [
    { soft: 2.3, name: 'Skidder Sump', on: 'Timber Road', near: [-250, 90], r: 30 }, { soft: 2.7, name: 'The Cutover', on: 'Cutover Loop', near: [-700, -480], r: 46 }, { soft: 2.4, name: 'Slash Pit', on: 'Cutover Loop', near: [-440, -330], r: 34 },
  ],
  atmosphere: { fog: 0.0007, cover: 0.42 }, air: { fog: 0.0007, cover: 0.42, sun: 0.95, sat: 1, fade: 260 },
  river: { points: CREEK, widthStart: 6, widthEnd: 11, depthStart: 0.35, depthEnd: 0.6, fords: CREEK_FORDS, cut: 1.8, minDrop: 0.012, valley: 60, valleyAt: () => [46, 9], bank: 0.12 },
  trails: trailsOf('timberfall', TIMBERFALL_ROUTES),
  landmarks: [
    { type: 'station', x: CAMP.x, z: CAMP.z, yaw: 0, sign: 'TIMBERFALL CAMP' },
    { type: 'sawmill', name: 'Timberfall Mill', x: CAMP.x - 52, z: CAMP.z + 2, yaw: 0.2 }, { type: 'logs', x: CAMP.x - 22, z: CAMP.z + 24, yaw: 1.2 }, { type: 'logs', x: CAMP.x + 38, z: CAMP.z - 8, yaw: 1.4 },
    { type: 'cabin', x: CAMP.x + 24, z: CAMP.z - 30, yaw: 0.4 }, { type: 'flag', x: CAMP.x + 14, z: CAMP.z + 14, yaw: 0 },
    { type: 'lookout', name: 'Baldy Lookout', x: BALDY.x + 2, z: BALDY.z + 34, yaw: 2.4 }, { type: 'logs', x: LANDING.x + 24, z: LANDING.z + 12, yaw: 0.8 }, { type: 'logs', x: LANDING.x - 24, z: LANDING.z - 14, yaw: 0.7 },
    { type: 'cabin', x: SOUTH.x + 26, z: SOUTH.z + 12, yaw: -0.6 },
  ],
  beacons: [
    { id: 0, name: 'Creek Crossing', x: -48, z: -4 }, { id: 1, name: 'Baldy', x: BALDY.x - 4, z: BALDY.z + 4 }, { id: 2, name: 'High Landing', x: 460, z: -446 },
    { id: 3, name: 'The Cutover', x: -549, z: -616 }, { id: 4, name: 'Creekbed Crawl', x: -112, z: 372 }, { id: 5, name: 'South Fork', x: 196, z: 769 }, { id: 6, name: 'East Flank', x: 728, z: 80 },
  ],
  races: [
    { id: 'timberhaul', kind: 'rally', name: 'Timber Haul', desc: 'The length of the haul road: up from the flood plain, through the creek and over the high landing.',
      trail: 'Timber Road', from: [-860, 170], to: [300, -860], cps: 8, r: 10, par: { gold: 295, silver: 350, bronze: 400 }, prize: 1.7 },
    { id: 'creekbed', kind: 'rally', name: 'Creekbed Crawl', desc: 'Up the bed of the creek, boulder to boulder. A crawl: each hard knock costs fifteen seconds.',
      trail: 'Creekbed Crawl', cps: 5, r: 9, touch: 'hard', touchPenalty: 15, par: { gold: 280, silver: 340, bronze: 420 }, prize: 2.4 },
    { id: 'skidderhill', kind: 'rally', name: 'Skidder Hill', desc: 'Straight up from the creek to the top of Baldy, the way the timber came down.',
      trail: 'Skidder Hill', cps: 4, r: 9, par: { gold: 110, silver: 130, bronze: 150 }, prize: 1.6 },
  ],
  modes: { arena: { x: -559, z: 246, yaw: 0 }, hill: { x: BALDY.x - 2, z: BALDY.z + 2, r: 16, name: 'Baldy' }, hillStart: [201, 31, 0.95], hillPar: { gold: 110, silver: 135, bronze: 175 } },
  gen: graded([], {
    track: unmade,
    surface(x, z, h, sl, s) {
      if (s === SURFACE.RIVERBED) return s;
      const cr = nearCreek(x, z).d;
      if (cr < 13 && s !== SURFACE.ROCK) return vnoise(x / 6, z / 6, SEED + 20) > 0.45 ? SURFACE.GRAVEL : SURFACE.ROCK;
      if (s === SURFACE.ROCK) return s;
      if (hyp(x - CAMP.x, z - CAMP.z) < 58) return vnoise(x / 5, z / 5, SEED + 21) > 0.6 ? SURFACE.MUD : SURFACE.DIRT;
      // (the felled ground: torn earth, wet in its hollows)
      if (inCut(x, z) < 1) return h < 87 && sl < 0.25 ? SURFACE.MUD : vnoise(x / 8, z / 8, SEED + 22) > 0.42 ? SURFACE.DIRT : SURFACE.GRASS;
      if (hyp(x - BALDY.x, z - BALDY.z) < 90 && vnoise(x / 12, z / 12, SEED + 23) > 0.5) return SURFACE.ROCK;
      return s;
    },
    // (the creek's bed strewn with boulders, bigger off the way up it than on it)
    boulders(ctx, add) {
      const { riverFine, trailD, trailW, cellOf } = ctx, R = rng(SEED + 99);
      for (let i = 40; i < riverFine.length - 20; i++) {
        if (R() > 0.42) continue;
        const [x, z] = riverFine[i], a = R() * Math.PI * 2, d = R() * 7, bx = x + Math.cos(a) * d, bz = z + Math.sin(a) * d, c = cellOf(bx, bz);
        if (CREEK_FORDS.some(([fx, fz]) => hyp(bx - fx, bz - fz) < 13)) continue;
        if (trailD(c) < trailW(c)) add(bx, bz, 0.26 + 0.22 * R(), 0.45); else add(bx, bz, 0.5 + 0.9 * R() + 0.7 * R() * R(), 0.25 + 0.2 * R());
      }
    },
    trees(ctx) {
      woods(ctx, { step: 6.3,
        density(x, z, s, h) {
          if (hyp(x - CAMP.x, z - CAMP.z) < 66 || nearCreek(x, z).d < 9) return 0;
          if (inCut(x, z) < 1) return 0.022;
          const b = hyp(x - BALDY.x, z - BALDY.z), stand = smoothstep(-0.3, 0.12, fbm(x / 180, z / 180, 2, SEED + 24));
          return (0.08 + 0.55 * stand) * smoothstep(60, 170, b) * (s === SURFACE.ROCK ? 0.25 : 1);
        },
        kind: (pick, x, z) => (inCut(x, z) < 1 ? (pick < 0.7 ? ALPINE.snag : ALPINE.birch) : pick < 0.45 ? ALPINE.pine : pick < 0.72 ? ALPINE.fir : pick < 0.88 ? ALPINE.spruce : pick < 0.96 ? ALPINE.birch : ALPINE.snag),
      });
    },
    walls: {
      logs: (L, wall) => wall(L, -4.2, 0, 4.2, 0, 1.0),
      sawmill: (L, wall) => { for (const [a, b] of [[-6, -4], [6, -4], [-6, 4], [6, 4]]) wall(L, a, b, a, b, 0.3); wall(L, -4.5, 0, 4.5, 0, 0.6); },
    },
  }),
});
