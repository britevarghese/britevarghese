// Sunhammer (world/maps/dunes.js), north: Kettle Flats. Where the last water went: a dry lake as level as a table, soft in
// the middle under its crust; and the broken rock country round it.
//
//   Salt Road        round the lake's hard edge and up to the pass
//   The Mile         flat out across the lake
//   Thin Crust       through the middle, where the crust is a hand thick and there is no bottom under it
//   Wadi Run         up the dry river between its walls: sand, boulders, more sand
//   Camel Steps      out of the wadi by the ledges the caravans used
//   The Hamada       over the black stone plateau: every stone sharp
//   Arch Trail       through the rock arches
import { SURFACE } from '../../physics/Surfaces.js';
import { graded } from './seams.js';
import { rng } from '../Noise.js';
import { stretch, trailsOf } from './country.js';
import { ARID, dunes, sandTint, thorns, oval, nearTo, rim, track, climb, clamp, lerp, smoothstep, fbm, ridged, rounded, vnoise, hyp } from './sandland.js';

const SEED = 20440;
export const KETTLE_AT = [0, -2048];
const CAMP = { x: -330, z: 610 }, PAN = { x: -190, z: 60, rx: 470, rz: 330, rot: 0.15 }, inPan = oval(PAN, 0.22), PAN_Y = 52;
const SINK = { x: -230, z: 20, rx: 170, rz: 115, rot: -0.2 }, inSink = oval(SINK, 0.4);
export const WADI = rounded([[330, 210], [450, 120], [470, -20], [590, -130], [560, -290], [680, -420], [640, -580], [740, -720], [700, -900]], 3), nearWadi = nearTo(WADI, 130);
const MESAS = [{ x: -700, z: -545, r: 118, h: 74 }, { x: 20, z: -640, r: 104, h: 66 }, { x: 850, z: 420, r: 120, h: 58 }, { x: -860, z: 360, r: 105, h: 52 }, { x: 330, z: 690, r: 90, h: 40 }];
const PLATEAU = { x: 760, z: -330 };
// (the way over the plateau's western wall: a gap the scarp has broken down in, up from the wadi to a saddle and down again)
const nearSteps = nearTo(rounded([[560, -290], [520, -330], [476, -356], [430, -372], [380, -420]], 3), 26);

export const kettleGround = (x, z) => {
  const e = inPan(x, z);
  let h = 60 + 10 * smoothstep(1, 2, e) + 7 * fbm(x / 300, z / 300, 2, SEED + 3) * smoothstep(1, 1.7, e) + 1.4 * fbm(x / 60, z / 60, 2, SEED + 4) * smoothstep(1, 1.3, e);
  h += rim(x, z, { west: 64, east: 60, north: 90 }, 790) * (0.65 + 0.6 * ridged(x / 210, z / 210, 3, SEED + 5));
  // the hamada: a plateau of bedded stone, the wadi cut down into it
  const p = smoothstep(250, 430, x + 0.35 * z + 60 * fbm(x / 160, z / 160, 2, SEED + 6)) * smoothstep(190, 40, z + 40 * fbm(x / 110, z / 110, 2, SEED + 9));
  h += 44 * smoothstep(0.12, 0.42, p) * 0.55 + 44 * smoothstep(0.5, 0.86, p) * 0.45;
  for (const m of MESAS) {
    const d = hyp(x - m.x, z - m.z) * (1 + 0.24 * fbm(x / 80, z / 80, 2, SEED + 7)) / m.r;
    if (d < 1.7) h += m.h * (0.62 * smoothstep(1.02, 0.86, d) + 0.38 * smoothstep(1.7, 0.95, d));
  }
  const w = nearWadi(x, z);
  if (w.d < 130) { const floor = 57 + 26 * smoothstep(80, 900, w.s) + 14 * smoothstep(860, 1080, w.s), half = 9 + 9 * vnoise(w.s / 70, 0.4, SEED + 8); h = lerp(Math.min(h, floor + 0.12 * w.d), h, smoothstep(half + 1, half + 15, w.d)); }
  const g = nearSteps(x, z); if (g.d < 22) h = lerp(74.4 + 20 * clamp((g.s - 5) / 68, 0, 1) - 28 * clamp((g.s - 84) / 98, 0, 1), h, Math.max(smoothstep(5, 20, g.d + 3 * fbm(x / 9, z / 9, 2, SEED + 10)), smoothstep(176, 196, g.s)));
  // (its south: the last of the Sand Sea's dunes run up to it)
  const south = smoothstep(700, 860, z) * smoothstep(120, 260, Math.abs(x + 500));
  if (south > 0) h += south * (dunes(x, z - 2048, 20350, { len: 158, amp: 15 }).h + 3);
  h = lerp(h, PAN_Y, smoothstep(1.16, 0.99, e));
  const d = hyp(x - CAMP.x, z - CAMP.z); return d < 150 ? lerp(h, 61, smoothstep(150, 50, d)) : h;
};

export const KETTLE_ROUTES = {
  'Salt Road': track([[-520, 1024], [-560, 880], [-450, 730], [CAMP.x + 6, CAMP.z + 34], [-120, 520], [130, 420], [330, 330], [330, 210]], { width: 2.8, routeGrade: 0.13, wander: 3, extend: [8, 0] }),
  'West Shore': track([[CAMP.x - 56, CAMP.z + 72, 'Salt Road'], [-470, 640], [-560, 470], [-690, 240], [-720, 20], [-600, -240], [-360, -390], [-120, -400]], { width: 2.6, routeGrade: 0.16 }),
  'The Mile': climb([[330, 330, 'Salt Road'], [230, 240], [60, 190], [-240, 250], [-500, 200], [-690, 240, 'West Shore']], { width: 5, natural: false, grade: 0.2, smooth: 14 }),
  'Thin Crust': climb([[60, 190, 'The Mile'], [-60, 90], [-180, 40], [-290, 10], [-380, -90], [-360, -240], [-360, -390, 'West Shore']], { width: 2.4, natural: false, grade: 0.2 }),
  'Wadi Run': climb([[330, 210, 'Salt Road'], ...WADI.slice(3)], { width: 2.4, grade: 0.4, smooth: 5 }),
  'Camel Steps': climb([[560, -290, 'Wadi Run'], [520, -330], [476, -356], [430, -372], [380, -420]], { width: 2.4, natural: false, grade: 0.4, cut: 4, smooth: 3 }),
  'The Hamada': track([[380, -420, 'Camel Steps'], [300, -330], [340, -180], [300, -60], [330, 90], [330, 210, 'Salt Road']], { wander: 2, routeGrade: 0.26, grade: 0.4 }),
  'Arch Trail': track([[380, -420, 'Camel Steps'], [260, -480], [200, -600], [150, -800], [-40, -860], [-220, -760], [-240, -560], [-120, -400, 'West Shore']], { wander: 3, routeGrade: 0.26 }),
  'North Pass': climb([[700, -900, 'Wadi Run'], [640, -936], [560, -948], [440, -925], [300, -870], [150, -800, 'Arch Trail']], { width: 2.4, natural: false, grade: 0.27, cut: 16, shoulder: 14 }),
  'Mesa Track': track([[-600, -240, 'West Shore'], [-460, -430], [-500, -720], [-680, -800], [-880, -720], [-920, -520], [-870, -280], [-720, 20, 'West Shore']], { wander: 4, routeGrade: 0.24 }),
};

const wall = (K, x, z) => { const c = K.coarseAt, e = 4; return smoothstep(0.35, 0.8, hyp(c(x + e, z) - c(x - e, z), c(x, z + e) - c(x, z - e)) / (2 * e)); };
const BED = 5.5;
const bedded = (x, z, h, w) => {
  if (w <= 0) return h;
  const off = 1.8 * fbm(x / 140, z / 140, 2, SEED + 20), u = (h + off) / BED, bed = Math.floor(u), f = u - bed;
  return lerp(h, (bed + smoothstep(0.45, 0.96, f)) * BED - off, w * 0.85) + w * 0.8 * (ridged(x / 14, z / 14, 2, SEED + 21) - 0.4);
};
const STRATA = [[1.12, 0.86, 0.64], [0.86, 0.6, 0.44], [1.24, 1.06, 0.86], [1.0, 0.72, 0.52], [0.78, 0.55, 0.42]];

export const KETTLE = stretch({
  ...ARID, id: 'kettle', name: 'Kettle Flats', short: 'Kettle Flats', seed: SEED,
  blurb: 'A dry salt lake to go flat out on, a crust to fall through, a walled wadi and a plateau of sharp black stone.',
  station: { x: CAMP.x, z: CAMP.z, name: 'Kettle Station' }, spawn: { x: CAMP.x + 20, z: CAMP.z + 30, yaw: Math.PI / 2 }, dealer: 'Kettle Station',
  baseHeight: kettleGround, roughOf: () => 0.12, tintRange: 2.4, rockTint: true, rockBeds: 1.3, varnish: 1, rockRelief: true, tors: 5, talus: 0.7, looseRocks: 5, rockFields: 2.2, dustiness: 1.4,
  powder: (x, z) => { const w = nearWadi(x, z).d; return 1 + 1.6 * smoothstep(0.5, 0.75, vnoise(x / 21, z / 21, SEED + 33)) * (w < 20 ? 1 : 0.6) + 1.4 * smoothstep(800, 900, z); },
  scrubAt: (x, z) => 0.8 * smoothstep(1.12, 1.4, inPan(x, z)) * (1 - 0.8 * smoothstep(780, 880, z)),
  // (under the crust: brine and clay, and as deep as it likes)
  deepMud: 3.4, trackSoft: 4.6, deepBogs: [{ soft: 5.5, name: 'Thin Crust', on: 'Thin Crust', near: [-230, 20], r: 60 }, { soft: 4.2, name: 'the Brine Hole', on: 'Thin Crust', near: [-370, -130], r: 36 }],
  tint: sandTint(SEED, (x, z, layer, h, k) => {
    const e = inPan(x, z);
    if (layer === 'dirt' && e < 1.2) { const w = smoothstep(1.02, 0.7, e + 0.2 * fbm(x / 50, z / 50, 2, SEED + 34)); return [lerp(1.2, 2.0, w), lerp(1.12, 2.25, w), lerp(1.0, 2.55, w)]; }
    if (layer === 'mud') return e < 1.25 ? [2.2, 2.3, 2.5] : [1.3, 1.02, 0.8];
    if (layer === 'rock') { const b = (h + 1.8 * fbm(x / 140, z / 140, 2, SEED + 20)) / 2.9, i = Math.floor(b), A = STRATA[((i % 5) + 5) % 5], B = STRATA[(((i + 1) % 5) + 5) % 5], t = smoothstep(0.7, 1, b - i); return A.map((v, j) => lerp(v, B[j], t)); }
    // (the hamada's stones are black with varnish)
    if (layer === 'gravel' && h > 82) return [0.62, 0.52, 0.45];
    return null;
  }),
  trails: trailsOf('kettle', KETTLE_ROUTES),
  landmarks: [
    { type: 'station', x: CAMP.x, z: CAMP.z, yaw: 0, sign: 'KETTLE STATION' }, { type: 'garage', x: CAMP.x - 34, z: CAMP.z + 2, yaw: 0 }, { type: 'cabin', x: CAMP.x + 34, z: CAMP.z - 14, yaw: -0.4 }, { type: 'well', x: CAMP.x + 30, z: CAMP.z + 14, yaw: 0 },
    { type: 'flag', x: CAMP.x + 15, z: CAMP.z + 9, yaw: 0 }, { type: 'mast', name: 'the Kettle mast', x: 352, z: -452, yaw: 0.3 }, { type: 'tent', x: -170, z: -444, yaw: 0.2 }, { type: 'tent', x: -196, z: -432, yaw: -0.3 },
  ],
  beacons: [
    { id: 0, name: 'Thin Crust', x: -180, z: 44 }, { id: 1, name: 'The Mile', x: -240, z: 246 }, { id: 2, name: 'Wadi Head', x: 700, z: -884 }, { id: 3, name: 'Camel Steps', x: 384, z: -416 },
    { id: 4, name: 'The Hamada', x: 354, z: -176 }, { id: 5, name: 'Arch Trail', x: -40, z: -856 }, { id: 6, name: 'Mesa Track', x: -898, z: -556 }, { id: 7, name: 'Wadi Mouth', x: 452, z: 116 },
  ],
  races: [
    { id: 'wadirun', kind: 'rally', name: 'Wadi Run', desc: 'Up the dry river between its walls. The sand is where the stones are not.',
      trail: 'Wadi Run', cps: 7, r: 11, par: { gold: 185, silver: 230, bronze: 320 }, prize: 2.2 },
    { id: 'thincrust', kind: 'rally', name: 'Thin Crust', desc: 'Over the middle of the lake. Keep moving; what is under the crust does not give trucks back.',
      trail: 'Thin Crust', cps: 5, r: 11, par: { gold: 110, silver: 130, bronze: 200 }, prize: 2.8 },
    { id: 'archtrail', kind: 'rally', name: 'Arch Trail', desc: 'Off the plateau and round the mesas to the lake shore.', trail: 'Arch Trail', cps: 7, r: 11, par: { gold: 175, silver: 215, bronze: 280 }, prize: 2 },
  ],
  modes: { arena: { x: -250, z: 330, yaw: 0 }, hill: { x: 380, z: -424, r: 16, name: 'Camel Steps' }, hillStart: [560, -292] },
  events: [{ id: 'themile', kind: 'line', name: 'The Mile', desc: 'Flat out across the lake. There is nothing to hit.', line: [[170, 216], [-240, 250]], at: [0.5, 1], r: 16, par: { gold: 15, silver: 18, bronze: 23 }, prize: 1 }],
  gen: graded([], {
    track: (s) => s, plain: (x, z) => inPan(x, z) < 1.1, noField: (x, z) => inPan(x, z) < 1.5 || nearWadi(x, z).d < 60,
    prepare({ K, coarseAt }) { K.coarseAt = coarseAt; },
    detail: (x, z) => (inPan(x, z) < 1.04 ? 0.03 : 1),
    fine: (x, z, h, K) => (inPan(x, z) < 1.2 ? h : bedded(x, z, h, wall(K, x, z))),
    surface(x, z, h, sl, s, idx, ctx) {
      const e = inPan(x, z), n = 0.5 + fbm(x / 11, z / 11, 2, SEED + 31), m = 0.5 + 0.9 * fbm(x / 62, z / 38, 3, SEED + 32);
      if (e < 1.1) return s === SURFACE.MUD || inSink(x, z) < 0.8 + 0.3 * n ? SURFACE.MUD : SURFACE.DIRT;
      const w = nearWadi(x, z).d;
      if (w < 14 && sl < 0.5) return n > 0.74 ? SURFACE.GRAVEL : SURFACE.SAND;
      if (sl > 0.6 || (wall(ctx.K, x, z) > 0.3 && sl > 0.32)) return SURFACE.ROCK;
      if (smoothstep(700, 860, z) * smoothstep(120, 260, Math.abs(x + 500)) > 0.35 + 0.3 * n) return SURFACE.SAND;
      if (h > 84) return m > 0.62 ? SURFACE.ROCK : SURFACE.GRAVEL;
      return m > 0.6 ? SURFACE.SAND : n > 0.6 && m > 0.42 ? SURFACE.GRASS : SURFACE.GRAVEL;
    },
    boulders(ctx, add) {
      const R = rng(SEED + 99);
      for (let i = 4; i < WADI.length - 2; i++) for (let k = 0; k < 5; k++) {
        const t = R(), x = lerp(WADI[i][0], WADI[i + 1][0], t) + (R() - 0.5) * 17, z = lerp(WADI[i][1], WADI[i + 1][1], t) + (R() - 0.5) * 17, c = ctx.cellOf(x, z);
        if (ctx.trailD(c) < ctx.trailW(c) + 0.6) { if (R() < 0.22) add(x, z, 0.2 + 0.18 * R(), 0.45); } else if (R() < 0.6) add(x, z, 0.4 + 0.9 * R() * R(), 0.4);
      }
    },
    trees(ctx) {
      thorns(ctx, (x, z) => (inPan(x, z) < 1.12 || hyp(x - CAMP.x, z - CAMP.z) < 60 ? 0 : 0.02 + 0.17 * smoothstep(46, 14, nearWadi(x, z).d) + 0.1 * smoothstep(1.35, 1.14, inPan(x, z))));
    },
  }),
});
