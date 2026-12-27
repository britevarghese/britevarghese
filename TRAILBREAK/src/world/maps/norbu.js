// Norbu La: the high pass. A road one truck wide up a wall of the Himalaya, and at the top of it five thousand metres of
// height and half of the air. One map; the village, the monastery and the mountains round it are nobody's but this game's.
//
//   Valley Road     in along the river to the tea house
//   The Balcony     on along the gorge, on a shelf blown out of its cliff: rock on one side, nothing on the other
//   The Loops       up the wall from it: hairpins, one above the other, to the yaks' meadow and over the pass
//   The Old Road    across the slope the Loops were built to be rid of: two slides cross it, and it is not mended any more
//   Nala Track      up the head of the valley by the river's bed: three fords of meltwater, their edges ice
//   Yak Track       out of the gorge to the meadow
//   Gompa Track     over the river and up to the monastery on its crag
//   Frozen Lake     down the far side: snow, wind, and a lake that carries a truck
//   Cairn Steps     from the meadow up the bare ridge to where the flags are
//
// How it drives: thin air (physics/Air.js, map.altitude): an engine that breathes for itself has a little over half its
// torque left, a turbo four fifths, an electric truck all of it. So a hill is climbed in the gear below the one that would
// have done, with a run at it, and the road is too narrow to take much of one.
import { SURFACE } from '../../physics/Surfaces.js';
import { graded } from './seams.js';
import { spline } from '../WorldGen.js';
import { rng } from '../Noise.js';
import { stretch, trailsOf } from './country.js';
import { WILD, ALPINE, woods, oval, nearTo, rim, track, climb, clamp, lerp, smoothstep, fbm, ridged, rounded, vnoise, hyp } from './wildland.js';

const SEED = 40610;
export const NORBU_AT = [0, 0];
const TEA = { x: 540, z: 650 }, GOMPA = { x: -40, z: 500 }, PASS = { x: 330, z: -430 }, TSO = { x: 520, z: -760, rx: 170, rz: 92, rot: 0.25 }, inTso = oval(TSO, 0.28), TSO_Y = 338;
export const NORBU_RIVER = [[-600, -760], [-650, -560], [-600, -330], [-470, -130], [-320, 30], [-120, 140], [90, 230], [280, 370], [400, 570], [450, 800], [500, 1040]];
// (its line as world/WorldGen.js bends it, carried on up past its spring, for the shape of the land)
const LINE = [[-540, -1500], [-560, -980], ...spline(NORBU_RIVER, 6)], nearRiver = nearTo(LINE, 2600), LEN = LINE.reduce((a, p, i) => (i ? a + hyp(p[0] - LINE[i - 1][0], p[1] - LINE[i - 1][1]) : 0), 0);
// (its fords, each set on the river's own line)
export const NORBU_FORDS = [[-646, -545], [-628, -430], [-560, -262], [404, 590]].map(([x, z]) => LINE.slice(2).reduce((a, q) => (hyp(q[0] - x, q[1] - z) < hyp(a[0] - x, a[1] - z) ? q : a)).map((v) => Math.round(v * 10) / 10));
const S0 = nearRiver(-600, -760).s, level = (s) => (s < S0 ? 300 + 0.05 * (S0 - s) : lerp(300, 78, Math.pow((s - S0) / (LEN - S0), 0.9)));
/** The ridge the pass goes over: [x, z, its height]; and its height by place, run smoothly from one top to the next. */
const RIDGE = [[-640, -1500, 560], [-560, -1040, 560], [-330, -860, 600], [-90, -660, 575], [110, -520, 520], [PASS.x, PASS.z, 530], [560, -380, 540], [800, -190, 590], [960, 60, 560], [1080, 330, 480], [1240, 900, 330]];
const nearRidge = nearTo(RIDGE, 2600);
const topAt = (x, z) => { let a = 0, b = 0; for (const [px, pz, t] of RIDGE) { const w = 1 / ((x - px) ** 2 + (z - pz) ** 2 + 6400) ** 2; a += w * t; b += w; } return a / b; };
// (the pass: a notch across it; how far along the ridge from its middle)
const alongPass = (x, z) => Math.abs((x - PASS.x) * 0.963 + (z - PASS.z) * 0.268);
/** The two slides: the lines they come down, from under the meadow's lip to the gorge. */
const SLIDES = [rounded([[210, -110], [180, 0], [150, 90], [140, 190]], 2), rounded([[420, -40], [370, 70], [330, 170], [300, 300]], 2)].map((l) => nearTo(l, 110));
const slide = (x, z) => { let k = 0; for (const c of SLIDES) { const q = c(x, z); if (q.d < 110) k = Math.max(k, smoothstep(30 + 0.13 * q.s, 12 + 0.05 * q.s, q.d) * smoothstep(0, 40, q.s)); } return k; };

export const norbuGround = (x, z) => {
  const wx = x + 34 * fbm(x / 190, z / 190, 2, SEED + 1), wz = z + 34 * fbm(x / 190 + 3, z / 190 - 5, 2, SEED + 2);
  const r = nearRiver(x, z), d = Math.min(2400, r.d), s = r.s, sunny = r.o < 0, dw = lerp(d, Math.min(2400, nearRiver(wx, wz).d), smoothstep(125, 260, d));
  const L = lerp(level(s), level(S0 + (LEN - S0) * clamp(((x + 600) * 1100 + (z + 760) * 1800) / 4450000, 0, 1)), smoothstep(40, 170, d));
  const gorge = (1 - smoothstep(80, 170, d)) * smoothstep(940, 1230, s - S0) * smoothstep(1760, 1290, s - S0), rough = ridged(wx / 250, wz / 250, 4, SEED + 3);
  // the river's floor, the gorge's wall, the shelf over it, the long slope
  const wall = (sunny ? 34 : 26) + (sunny ? 58 : 48) * gorge, foot = 26 - 8 * gorge, wide = 60 - 18 * gorge, up = Math.max(0, dw - foot - wide - 30);
  let h = L + 0.09 * Math.min(dw, foot) + wall * smoothstep(foot, foot + wide, dw) + 0.05 * clamp(dw - foot - wide, 0, 40) + (sunny ? 0.54 : 0.58) * up;
  h += (rough - 0.4) * lerp(30, 15, smoothstep(440, 540, x) * smoothstep(640, 540, z)) * smoothstep(135, 290, d);
  if (sunny) {
    // the meadow along under the ridge, the ridge itself, and behind it the frozen basin
    const n = nearRidge(x, z), top = topAt(x, z), shelf = 374 + 12 * fbm(x / 170, z / 170, 2, SEED + 4) + 0.02 * Math.max(0, x);
    h = h < shelf - 30 ? h : lerp(h, shelf, smoothstep(shelf - 30, shelf + 30, h));
    const back = n.o < 0, q = alongPass(x, z);
    const side = top - (back ? 0.5 : 0.7) * n.d * (0.8 + 0.4 * rough) + 34 * (rough - 0.45) * smoothstep(0, 60, n.d), gap = 404 - (back ? 0.2 : 0.14) * n.d + 0.8 * Math.max(0, q * (1 + 0.5 * fbm(x / 70, z / 70, 2, SEED + 6)) - 15) + 30 * (rough - 0.4) * smoothstep(16, 80, q), face = Math.min(side, gap);
    if (back) h = 344 + 9 * fbm(x / 150, z / 150, 2, SEED + 5) + 0.12 * Math.max(0, -z - 860);
    h = Math.max(h, face);
    if (back) { const e = inTso(x, z); if (e < 1.6) h = lerp(h, TSO_Y + 5 * smoothstep(1, 1.6, e), smoothstep(1.6, 1.05, e)); }
    h -= 5 * slide(x, z) * smoothstep(0.1, 0.6, slide(x, z));
    // (where the ridge comes down onto the head of the stream: up from its bed as a rock face, not in one step of a hundred and seventy metres, a wall
    // as straight as a dam's all along its line)
    h = lerp(h, Math.min(h, L + 5 + 1.55 * Math.max(0, d - 14) + 10 * (rough - 0.4) * smoothstep(14, 60, d)), smoothstep(S0 + 430, S0 + 250, s));
  } else h = h < 420 ? h : 420 + (h - 420) * 0.75 + 30 * (rough - 0.4) * smoothstep(420, 520, h);
  h += rim(x, z, { west: 150, east: 90, north: 130, south: 0 }, 820) * (0.6 + 0.7 * rough) * smoothstep(60, 200, d);
  // (past the map: the great ones, white the year round)
  const far = Math.max(Math.abs(x), Math.abs(z)); if (far > 1100) h = lerp(h, 330 + 760 * Math.pow(ridged(x / 2900, z / 2900, 5, SEED + 9), 1.3), smoothstep(1100, 2600, far) * smoothstep(120, 600, d));
  const g = hyp(x - GOMPA.x, z - GOMPA.z); if (g < 170) h = Math.max(h, lerp(342 - 1.15 * Math.max(0, g - 40), h, smoothstep(120, 170, g)));
  // (the neck the monastery's crag hangs from the mountain by)
  const nk = hyp(x + 62, z - 574); if (nk < 74) h = Math.max(h, lerp(336, h, smoothstep(26, 74, nk)));
  for (const [p, y, a, b] of [[TEA, 146, 104, 44], [GOMPA, 342, 62, 40], [PASS, 404, 60, 18]]) { const q = hyp(x - p.x, z - p.z); if (q < a) h = lerp(h, y, smoothstep(a, b, q)); }
  return h;
};

const road = (via, o = {}) => track(via, { width: 2.3, grade: 0.2, cut: 7, shoulder: 3.2, routeGrade: 0.15, wander: 1, smooth: 6, ...o });
/** Beside the river, off m to one side of it (negative: its left bank, the sunny one), from its point nearest a to that nearest b. */
const beside = (a, b, off, step = 30) => {
  const sa = nearRiver(...a).s, sb = nearRiver(...b).s, n = Math.max(1, Math.round(Math.abs(sb - sa) / step)), out = [];
  for (let k = 0; k <= n; k++) {
    let s = sa + (sb - sa) * k / n, i = 1, d = off; if (typeof off === 'function') d = off(k / n, s - S0);
    for (let l; i < LINE.length - 1 && s > (l = hyp(LINE[i][0] - LINE[i - 1][0], LINE[i][1] - LINE[i - 1][1])); i++) s -= l;
    const [ax, az] = LINE[i - 1], [bx, bz] = LINE[i], l = hyp(bx - ax, bz - az) || 1; out.push([Math.round((ax + (bx - ax) * s / l - (bz - az) / l * d) * 10) / 10, Math.round((az + (bz - az) * s / l + (bx - ax) / l * d) * 10) / 10]);
  }
  return out;
};
const F = NORBU_FORDS, bank = (a, b, side) => beside(a, b, (t) => side * 17 * Math.pow(Math.sin(Math.PI * clamp(t, 0.0, 1.0)), 0.18), 12).slice(0, -1);
// (the shelf over the gorge: 78 m from the river where its walls stand, 104 m elsewhere)
const SHELF = beside([412, 610], [-420, -70], (t, s) => -lerp(104, 77, smoothstep(940, 1230, s) * smoothstep(1760, 1290, s)) * (1 - 0.88 * smoothstep(0.68, 1.04, t)));
const box = (x0, x1, z0, z1) => (x, z) => 3 * Math.max(0, x0 - x, x - x1, z0 - z, z - z1) ** 0.5;
export const NORBU_ROUTES = {
  'Valley Road': { ...road(null, { width: 2.6, natural: false, extend: [8, 0] }), points: [...beside([497, 1024], [428, 700], -106).slice(0, -1), [TEA.x + 6, TEA.z + 34]] },
  'The Balcony': { ...road(null, { cut: 6, natural: false }), points: [[TEA.x + 6, TEA.z + 34, 'Valley Road'], [TEA.x + 36, TEA.z + 18], [TEA.x + 38, TEA.z - 16], [TEA.x + 12, TEA.z - 50], ...SHELF.slice(2)] },
  'The Loops': road([[SHELF[4][0], SHELF[4][1], 'The Balcony'], [600, -40], [380, -262], [PASS.x + 8, PASS.z + 32], [PASS.x, PASS.z]], { within: box(520, 850, -60, 640) }),
  'The Old Road': track([[150, 170, 'The Balcony'], [560, 150, 'The Loops']], { width: 1.9, routeGrade: 0.2, wander: 2, cut: 6 }),
  'Nala Track': climb([SHELF[SHELF.length - 1], ...beside([-425, -75], F[2], (t) => -lerp(13, 17, t), 20).slice(1, -2), F[2], ...bank(F[2], F[1], 1).slice(1), F[1], ...bank(F[1], F[0], -1).slice(1), F[0], ...beside(F[0], [-624, -655], (t) => 17 * Math.min(1, t * 3), 12).slice(1)], { width: 2, natural: false, grade: 0.3, cut: 2, smooth: 5, ford: 0.45 }),
  'Yak Track': track([[-318, -78, 'The Balcony'], [-150, -290], [20, -318], [200, -240], [360, -190], [520, -118, 'The Loops']], { width: 2, routeGrade: 0.2, wander: 3, cut: 3 }),
  'Gompa Track': road([[TEA.x + 6, TEA.z + 34, 'Valley Road'], [500, 690], [404, 590], [356, 600], [-70, 600], [GOMPA.x - 14, GOMPA.z + 34]], { routeGrade: 0.18, ford: 0.42, within: box(-170, 540, 560, 880) }),
  'Frozen Lake': climb([[PASS.x, PASS.z, 'The Loops'], [350, -505], [372, -585], [398, -665], [430, -726], [500, -756], [590, -768], [668, -800], [742, -860]], { width: 2.4, natural: false, grade: 0.24, cut: 5, smooth: 6 }),
  'North Shore': track([[742, -860, 'Frozen Lake'], [640, -890], [500, -876], [390, -830], [370, -730], [398, -665, 'Frozen Lake']], { width: 2.1, routeGrade: 0.2, wander: 3 }),
  'Cairn Steps': track([[-46, -336, 'Yak Track'], [-60, -570]], { width: 2.3, routeGrade: 0.3, grade: 0.38, wander: 1, cut: 9, level: true, shoulder: 3, smooth: 6 }),
};

const powder = (x, z) => { const n = nearRidge(x, z); return 1 + (n.o < 0 ? 3.2 * smoothstep(0.35, 0.65, vnoise(x / 46, z / 46, SEED + 60)) * (inTso(x, z) < 1 ? 0.35 : 1) : 0.7); };
/** Where the snow lies the year round: over the pass and behind it; on the sunny side only high up. */
const snowAt = (x, z) => { const n = nearRidge(x, z), r = nearRiver(x, z); return r.o >= 0 ? 470 : n.o < 0 ? 330 : lerp(398, 452, smoothstep(20, 190, n.d)); };
const tint = (x, z, layer, h, c) => {
  const v = 0.92 + 0.16 * vnoise(x / 27, z / 27, SEED + 30), red = smoothstep(0.55, 0.8, vnoise(x / 260, z / 260, SEED + 31)), wet = smoothstep(60, 14, nearRiver(x, z).d);
  // (turf green only by the water; the rest of it straw. The rock grey, rust and violet in bands, as that range's is)
  const k = layer === 'grass' ? [lerp(0.86, 0.6, wet), lerp(0.84, 0.72, wet), lerp(0.88, 0.72, wet)] : layer === 'rock' ? [lerp(0.98, 1.2, red), lerp(0.93, 0.86, red), lerp(0.9, 0.76, red)] : layer === 'gravel' ? [lerp(1, 1.15, red), lerp(0.97, 0.88, red), lerp(0.94, 0.8, red)] : layer === 'dirt' ? [1.05, 0.97, 0.88] : layer === 'ice' ? [0.95, 1.35, 1.7] : [1, 1, 1];
  for (let i = 0; i < 3; i++) c[i] *= k[i] * v;
};

export const NORBU = stretch({
  ...WILD, id: 'norbu', name: 'Norbu La', short: 'Norbu La', seed: SEED, res: 1, ground: 'himal', trees: 'ashwood', young: null, build: 'himal',
  blurb: 'A road one truck wide to a pass five thousand metres up: hairpins, a gorge, two landslides, a frozen lake and half the air.',
  // (metres above the sea at y = 0: the tea house stands at 4,750 m, the pass at 5,000)
  altitude: 4600,
  station: { x: TEA.x, z: TEA.z, name: 'Norbu Tea House' }, spawn: { x: TEA.x + 20, z: TEA.z + 30, yaw: Math.PI / 2 }, dealer: 'Norbu Tea House',
  sheer: 14, baseHeight: norbuGround, roughOf: () => 0.35, tint, tintRange: 2.2, rockTint: true, snowLine: 398, snowLineAt: snowAt, powder, trodden: 0.15, grip: { ice: 1.3 },
  farWoods: 0, trailWoods: false, bareTracks: true, under: null, litter: [0, 0, 0.1], farLand: [0.6, 0.61, 0.64],
  crossings: true, mudTracks: 0.05, puddles: 1, mudFields: 0, rockRelief: true, tors: 6, talus: 1, looseRocks: 8, rockFields: 0.8, dustiness: 0.9, windDir: [0.93, -0.36],
  pads: { ...WILD.pads, tent: 5, gompa: 26, chorten: 4, mani: 4, prayers: 0, mast: 5 },
  atmosphere: { fog: 0.00018, cover: 0.42 }, air: { fog: 0.00018, cover: 0.42, sun: 1.12, sat: 1.1, fade: 230 },
  roadside: { ...WILD.roadside, markers: 70, gauges: true },
  dust: { ...WILD.dust, [SURFACE.DIRT]: [0.5, 0.44, 0.37], [SURFACE.GRAVEL]: [0.5, 0.47, 0.44], [SURFACE.ROCK]: [0.5, 0.47, 0.44], [SURFACE.GRASS]: [0.42, 0.37, 0.28], [SURFACE.SNOW]: [0.92, 0.94, 0.98] },
  river: { points: NORBU_RIVER, widthStart: 5, widthEnd: 13, depthStart: 0.5, depthEnd: 1.1, fords: NORBU_FORDS, cut: 1.6, minDrop: 0.02, bank: 0.2, valley: 26, cliffs: true },
  trails: trailsOf('norbu', NORBU_ROUTES),
  landmarks: [
    { type: 'station', x: TEA.x, z: TEA.z, yaw: 0, sign: 'NORBU TEA HOUSE' }, { type: 'garage', x: TEA.x - 34, z: TEA.z + 4, yaw: 0 }, { type: 'cabin', x: TEA.x - 30, z: TEA.z - 24, yaw: 0.5 }, { type: 'cabin', x: TEA.x - 4, z: TEA.z - 34, yaw: 0.1 },
    { type: 'flag', x: TEA.x + 13, z: TEA.z + 9, yaw: 0 }, { type: 'chorten', x: TEA.x - 16, z: TEA.z + 26, yaw: 0 }, { type: 'prayers', x: TEA.x - 16, z: TEA.z + 26, to: [TEA.x - 44, TEA.z - 22], yaw: 0 }, { type: 'mani', x: TEA.x + 30, z: TEA.z + 44, yaw: 0.1 },
    { type: 'gompa', name: 'Norbu Gompa', x: GOMPA.x, z: GOMPA.z, yaw: 0.6 }, { type: 'chorten', x: GOMPA.x - 30, z: GOMPA.z + 22, yaw: 0 }, { type: 'prayers', x: GOMPA.x + 14, z: GOMPA.z - 20, to: [GOMPA.x - 34, GOMPA.z + 16], yaw: 0 },
    { type: 'chorten', name: 'Norbu La', x: PASS.x + 11, z: PASS.z + 3, yaw: 0.3 }, { type: 'prayers', x: PASS.x - 13, z: PASS.z + 10, to: [PASS.x + 11, PASS.z + 3], yaw: 0 }, { type: 'prayers', x: PASS.x - 13, z: PASS.z - 9, to: [PASS.x + 14, PASS.z - 12], yaw: 0 }, { type: 'prayers', x: PASS.x - 13, z: PASS.z + 10, to: [PASS.x - 13, PASS.z - 9], yaw: 0 },
    { type: 'tent', name: "the herders' tents", x: 88, z: -300, yaw: 0.5 }, { type: 'tent', x: 112, z: -286, yaw: -0.2 }, { type: 'mani', x: 150, z: -318, yaw: 1.4 },
    { type: 'chorten', name: 'Cairn Top', x: -72, z: -582, yaw: 0 }, { type: 'prayers', x: -72, z: -582, to: [-40, -560], yaw: 0 },
  ],
  beacons: [
    { id: 0, name: 'Norbu La, 5,004 m', x: PASS.x - 2, z: PASS.z + 14 }, { id: 1, name: 'The Gompa', x: GOMPA.x - 14, z: GOMPA.z + 32 }, { id: 2, name: 'Halfway Bend', x: 596, z: 292 }, { id: 3, name: 'The Balcony', x: 116, z: 158 },
    { id: 4, name: 'The Slides', x: 392, z: 92 }, { id: 5, name: 'The Snout', x: -648, z: -640 }, { id: 6, name: 'Yak Meadow', x: 60, z: -324 }, { id: 7, name: 'Frozen Lake', x: 520, z: -752 }, { id: 8, name: 'Cairn Top', x: -60, z: -566 },
  ],
  races: [
    { id: 'theloops', kind: 'rally', name: 'The Loops', desc: 'From the tea house to the pass: every bend a stop, and less of an engine at each.', trail: 'The Loops', cps: 9, r: 9, par: { gold: 380, silver: 450, bronze: 605 }, prize: 2.6 },
    { id: 'balcony', kind: 'rally', name: 'The Balcony', desc: 'The shelf over the gorge. The rock is on your right; look at that.', trail: 'The Balcony', cps: 6, r: 8, par: { gold: 125, silver: 150, bronze: 185 }, prize: 2.4 },
    { id: 'nala', kind: 'rally', name: 'Meltwater', desc: 'Up the river to where it comes out of the ice. Cross early: by noon it is over the bonnet.', trail: 'Nala Track', cps: 5, r: 9, par: { gold: 120, silver: 140, bronze: 175 }, prize: 2.4 },
    { id: 'frozenlake', kind: 'rally', name: 'Frozen Lake', desc: 'Over the pass, down into the snow, and across.', trail: 'Frozen Lake', cps: 7, r: 11, par: { gold: 95, silver: 120, bronze: 165 }, prize: 2.6 },
  ],
  modes: { arena: { x: 210, z: -210, yaw: 0 }, hill: { x: PASS.x, z: PASS.z + 6, r: 14, name: 'Norbu La' }, hillStart: [530, -124, -2.56] },
  // the yaks, the marmots' enemies the choughs, and the wild sheep on the crags (src/game/wild/Wild.js)
  wild: {
    water: [[-608, -420, 8], [-560, -262, 8], [-440, -90, 8]], glade: [[-120, -300], [60, -260], [220, -200], [330, -120], [-240, -230]], lick: [[150, -318]], bamboo: [], shade: [[-60, -380], [250, -290], [-200, -200]],
    herds: [
      { kind: 'yak', at: [20, -270], name: "the herders' yaks", of: { leader: 1, male: 1, mother: 4, female: 4, young: 4 } }, { kind: 'yak', at: [270, -170], name: 'the pack yaks', of: { leader: 1, male: 2, mother: 2, female: 2, young: 2 } }, { kind: 'yak', at: [-190, -260], name: 'the old bull', of: { male: 1 } }, { kind: 'yak', at: [440, 790], of: { leader: 1, mother: 2, female: 1, young: 2 } },
    ],
  },
  gen: graded([], {
    track(s, sl, x, z) {
      // (the steps to the cairn are blown bare)
      if (s === SURFACE.SNOW && ((x < 160 && z > -640 && nearRidge(x, z).o >= 0) || (x < 290 && z < -335 && z > -650))) return vnoise(x / 5, z / 5, SEED + 52) > 0.45 ? SURFACE.ROCK : SURFACE.GRAVEL;
      if (s === SURFACE.ICE || s === SURFACE.SNOW || s === SURFACE.RIVERBED || s === SURFACE.MUD) return s;
      if (x === undefined) return SURFACE.GRAVEL;
      // (blown out of the rock along the gorge, its floor the rock's; elsewhere rolled stone and dust)
      const n = vnoise(x / 8, z / 8, SEED + 51);
      if (slide(x, z) > 0.25) return n > 0.62 ? SURFACE.ROCK : SURFACE.GRAVEL;
      return s === SURFACE.ROCK && n > 0.5 ? SURFACE.ROCK : n > 0.42 ? SURFACE.GRAVEL : SURFACE.DIRT;
    },
    plain: (x, z) => slide(x, z) > 0.2 || inTso(x, z) < 1, noField: (x, z) => slide(x, z) > 0 || inTso(x, z) < 1.3 || nearRiver(x, z).d < 90,
    detail: (x, z) => (inTso(x, z) < 1.02 ? 0.03 : 1),
    fine(x, z, h) {
      const k = slide(x, z); if (k > 0) h += k * (1.5 * ridged(x / 9, z / 9, 2, SEED + 41) + 0.7 * vnoise(x / 2.7, z / 2.7, SEED + 42) - 0.6);
      return h;
    },
    surface(x, z, h, sl, s, idx, ctx) {
      if (inTso(x, z) < 1.0 + 0.03 * fbm(x / 9, z / 9, 2, SEED + 43)) return fbm(x / 40, z / 40, 2, SEED + 44) > 0.16 ? SURFACE.SNOW : SURFACE.ICE;
      const rd = ctx.riverD(idx) - ctx.riverHalf(idx), n = vnoise(x / 7, z / 7, SEED + 45), m = fbm(x / 60, z / 60, 3, SEED + 46), snow = s === SURFACE.SNOW;
      // (what the river splashes at night freezes on the stones beside it: all along its top half, where they lie level.
      // Up a steep bank it was a blue sheet hung on the slope)
      if (rd < 7 && h > 214 && sl < 0.26 && s !== SURFACE.RIVERBED && n > 0.42 + 0.06 * Math.max(0, rd)) return SURFACE.ICE;
      if (s === SURFACE.RIVERBED || rd < 3) return s;
      if (snow && sl < 0.8) return SURFACE.SNOW;
      if (slide(x, z) > 0.3) return n > 0.7 ? SURFACE.ROCK : SURFACE.GRAVEL;
      if (sl > 0.78 || (sl > 0.6 && m > 0.05)) return SURFACE.ROCK;
      if (sl > 0.42 || m > 0.24) return SURFACE.GRAVEL;
      return n > 0.76 || (sl > 0.27 && n > 0.45) ? SURFACE.DIRT : SURFACE.GRASS;
    },
    boulders(ctx, add) {
      const { cellOf, trailD, trailW } = ctx, R = rng(SEED + 99);
      for (let i = 0; i < 2600; i++) {
        const x = 60 + 480 * R(), z = -120 + 460 * R(), c = cellOf(x, z), k = slide(x, z), roll = R(), size = R(); if (k < 0.3) continue;
        // (on the old road what has come down since it was last cleared: some to straddle, some to climb, some to go round)
        if (trailD(c) < trailW(c) + 0.7) { if (roll < 0.34) add(x, z, 0.14 + 0.3 * size * size, 0.42); } else add(x, z, 0.3 + 1.7 * size * size * size, 0.35);
      }
      // (and by the river, what the ice left)
      for (let i = 0; i < 260; i++) { const x = -720 + 420 * R(), z = -780 + 760 * R(), c = cellOf(x, z), size = R(); if (nearRiver(x, z).d < 60 && trailD(c) > trailW(c) + 1.2) add(x, z, 0.4 + 1.6 * size * size, 0.32); }
    },
    // (a few junipers and firs low in the valley; nothing at all higher up)
    trees(ctx) {
      woods(ctx, { step: 9, near: 3, density: (x, z, s, h) => (s === SURFACE.ROCK || hyp(x - TEA.x, z - TEA.z) < 62 ? 0 : 0.2 * smoothstep(190, 120, h) * smoothstep(-0.1, 0.2, fbm(x / 80, z / 80, 2, SEED + 47))), kind: (p) => (p < 0.6 ? ALPINE.fir : p < 0.9 ? ALPINE.pine : ALPINE.snag) });
    },
  }),
});

/** Norbu La, as the lobby and the rooms know it. */
export const NORBU_REGIONS = [{ id: 'norbu', map: NORBU, at: NORBU_AT }];
export const NORBU_DEF = {
  id: 'himal', name: 'Norbu La', short: 'High Pass', level: 'Very hard', storm: 'snow', altitude: true,
  blurb: 'The Himalaya. One road, one truck wide: up a wall by hairpins, along a gorge on a shelf blown out of its cliff, over two slides nobody clears, and across a pass at 5,004 metres with a frozen lake behind it.',
  note: 'Up here an engine that breathes for itself has a little over half its power; a turbo has four fifths; an electric truck has all of it. Take each climb a gear lower than you think, low range for the hairpins, and never stop on the ice by the fords.',
  tagline: 'Half the air, one lane, and nobody coming to help.',
  start: 'norbu', dealer: NORBU.dealer, atmosphere: NORBU.atmosphere,
  races: [
    { id: 'highpass', kind: 'rally', name: 'Over the Top', desc: 'From the tea house along the Balcony, up through the meadow, over the pass and out on to the lake.',
      via: [[546, 684], [352, 306], [196, 197], [-345, -35], [-46, -335], [330, -430], [520, -752]], cps: 14, r: 10, par: { gold: 590, silver: 750, bronze: 1015 }, prize: 5 },
  ],
};
