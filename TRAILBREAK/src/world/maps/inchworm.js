// Inchworm: a granite valley nobody has ever driven fast. One map: a creek, two walls of bare rock, and five lines up
// and over them marked with paint, each harder than the one before. The last is named after how you get up it.
//
//   Valley Road      in from the south by the camp and up beside the creek to the headwall
//   Cedar Loop       round behind the camp in the trees: to find out what your truck does
//   Green Line       over the easy slabs on the east side
//   Blue Line        up the creek itself, from boulder to boulder
//   Red Line         the west wall by its ledges
//   Black Line       the Notch: a crack between two domes, and everything that has fallen into it
//   Slickrock        across the tops, bare stone tilted every way there is
//   Inchworm         the headwall. Four hundred metres. Allow an hour
//
// How it drives: walking pace, low range, tyres down, both lockers in. The stone holds (dry granite grips like nothing
// else here); it is getting the belly over that is the trick. One wheel at a time; pick the line, then drive the line.
import { SURFACE } from '../../physics/Surfaces.js';
import { graded } from './seams.js';
import { rng } from '../Noise.js';
import { stretch, trailsOf } from './country.js';
import { spline } from '../WorldGen.js';
import { WILD, nearTo, rim, track, climb, clamp, lerp, smoothstep, fbm, ridged, vnoise, hyp } from './wildland.js';

const SEED = 92130;
export const INCHWORM_AT = [0, 0];
const CAMP = { x: -170, z: 640 };
export const CREEK = [[-40, -1040], [10, -880], [40, -740], [96, -560], [150, -390], [118, -210], [40, -60], [-10, 110], [40, 280], [96, 440], [60, 620], [-10, 800], [30, 1040]];
const nearCreek = nearTo(spline(CREEK, 26), 900);
/** The paint each line is marked with (render/LineMarks.js; its board: render/build/crawl.js). */
export const PAINT = { 'Cedar Loop': 0xe8e4d8, 'Green Line': 0x3fa04e, 'Blue Line': 0x2f6fc0, Slickrock: 0xe0a020, 'Red Line': 0xc8352a, 'Black Line': 0x16171a, Inchworm: 0xd838a0 };
/** The domes: [x, z, how far across each way, how high, turned]. */
const DOMES = [[400, -480, 210, 140, 112, 0.5], [500, -90, 220, 130, 88, -0.3], [300, 250, 170, 110, 40, 0.2], [-380, -60, 200, 140, 84, 0.9], [-330, -500, 220, 160, 120, -0.2], [-520, 280, 230, 140, 66, 0.4], [690, 260, 230, 190, 92, 1.1], [210, -960, 260, 150, 120, 0.1], [-640, -300, 210, 190, 124, 0.3], [730, -640, 260, 210, 134, 0.7], [-210, -990, 230, 190, 34, 0.2], [560, 620, 210, 160, 56, 0.6], [-560, 760, 190, 160, 50, -0.5], [250, 60, 90, 60, 20, 0.7], [-210, -230, 90, 60, 24, 0.1]];
const dome = (x, z, D) => { const [dx, dz, rx, rz, , rot] = D, c = Math.cos(rot), s = Math.sin(rot), a = x - dx, b = z - dz, q = hyp((a * c + b * s) / rx, (-a * s + b * c) / rz); return q > 2.6 ? q : q * (1 + 0.34 * fbm(x / 150, z / 150, 2, SEED + 10) + 0.13 * fbm(x / 47, z / 47, 2, SEED + 11)); };

const D4 = (x, z) => vnoise(x / 160, z / 160, SEED + 4);
export const inchwormGround = (x, z) => {
  const c = nearCreek(x, z), fall = lerp(306, 262, smoothstep(-950, 1000, z)), w = 70 + 34 * vnoise(z / 210, 0.5, SEED + 1);
  let h = fall + 3 + 0.03 * Math.min(c.d, 260) + 2.2 * fbm(x / 60, z / 60, 2, SEED + 2);
  // the benches either side, then the walls: granite in sheets, one lying on another like the skins of an onion
  h += 26 * smoothstep(w, w + 190, c.d) + 40 * smoothstep(w + 210, w + 520, c.d) + 7 * fbm(x / 170, z / 170, 3, SEED + 3) * smoothstep(w, w + 120, c.d);
  let up = 0; for (const D of DOMES) { const e = dome(x, z, D); if (e < 1.3) up = Math.max(up, 0.72 * D[4] * smoothstep(1.3, 0.12, e)); }
  if (up > 0) { const sheet = 13 + 5 * D4(x, z), q = up / sheet + 0.9 * fbm(x / 75, z / 75, 2, SEED + 12), f = q - Math.floor(q); up += (smoothstep(0.42, 0.95, f) - f) * sheet * 0.36 * smoothstep(3, 16, up) * smoothstep(-0.35, 0.15, fbm(x / 95 + 3, z / 95, 2, SEED + 13)); }
  h += up * smoothstep(26, 90, c.d);
  // the headwall across the north
  h = lerp(h, h + 26 + 16 * ridged(x / 150, z / 150, 2, SEED + 5), smoothstep(-740, -960, z) * smoothstep(20, 90, c.d));
  h += rim(x, z, { west: 120, east: 120, north: 46, south: 50 }) * (0.7 + 0.5 * ridged(x / 230, z / 230, 3, SEED + 6)) * smoothstep(40, 170, c.d);
  const d = hyp(x - CAMP.x, z - CAMP.z); return d < 200 ? lerp(h, 280, smoothstep(200, 60, d)) : h;
};

const C0 = [CAMP.x + 6, CAMP.z + 34];
export const INCHWORM_ROUTES = {
  'Valley Road': track([[-60, 1024], [-90, 900], [-120, 760], C0, [-110, 560], [-50, 470], [-56, 330], [-100, 180], [-96, 40], [-40, -90], [30, -220], [56, -370], [0, -520], [-50, -650], [-40, -740]], { width: 2.8, routeGrade: 0.12, grade: 0.16, wander: 3, extend: [8, 0] }),
  'Cedar Loop': track([[...C0, 'Valley Road'], [-260, 620], [-340, 520], [-330, 400], [-240, 330], [-150, 300], [-56, 330, 'Valley Road']], { width: 2.1, wander: 5, routeGrade: 0.2 }),
  'Green Line': track([[-50, 470, 'Valley Road'], [90, 440], [190, 400], [250, 300], [330, 250], [380, 160], [300, 90], [180, 100], [60, 60], [-96, 40, 'Valley Road']], { width: 2.1, wander: 3, routeGrade: 0.24, ford: 0.4 }),
  'Blue Line': climb([[-56, 330, 'Valley Road'], [10, 300], ...spline(CREEK, 8).filter((_, i) => i % 4 === 0).filter(([, z]) => z < 270 && z > -170).reverse().map(([x, z]) => [Math.round(x), Math.round(z)]), [112, -214], [30, -220, 'Valley Road']], { width: 2, natural: false, grade: 0.16, cut: 0.8, shoulder: 1, smooth: 2.5 }),
  'Red Line': track([[-100, 180, 'Valley Road'], [-190, 160], [-270, 90], [-350, 60], [-420, -50], [-440, -170], [-350, -230], [-230, -240], [-130, -190], [-40, -90, 'Valley Road']], { width: 2, wander: 2, routeGrade: 0.36, grade: 0.55, cut: 5 }),
  'Black Line': track([[56, -370, 'Valley Road'], [150, -330], [240, -310], [330, -290], [430, -262], [519, -287], [591, -369], [640, -450]], { width: 2, wander: 2, routeGrade: 0.34, grade: 0.5, cut: 5, ford: 0.4 }),
  'Slickrock': track([[640, -450, 'Black Line'], [560, -540], [470, -510], [400, -470], [310, -560], [220, -640], [120, -660], [-50, -650, 'Valley Road']], { width: 2, wander: 3, routeGrade: 0.34, grade: 0.5, cut: 4, ford: 0.4 }),
  'Inchworm': climb([[-40, -740, 'Valley Road'], [-70, -770], [-118, -780], [-168, -794], [-186, -820], [-152, -842], [-106, -850], [-98, -878], [-144, -894], [-194, -902], [-206, -930], [-180, -952]], { width: 2.2, natural: false, grade: 0.46, cut: 6, shoulder: 2, smooth: 6, level: true }),
};

const onDome = (x, z) => { let m = 9; for (const D of DOMES) m = Math.min(m, dome(x, z, D)); return m; };
const tint = (x, z, layer, h, c) => {
  const v = 0.92 + 0.16 * vnoise(x / 27, z / 27, SEED + 30);
  // (black where water comes down the stone in spring, orange with lichen, pale where a sheet has just come off)
  const st = layer === 'rock' ? 0.42 * smoothstep(0.62, 0.86, vnoise(x / 5.5 + 0.35 * h / 9, z / 5.5, SEED + 31)) * smoothstep(0, 0.4, fbm(x / 90, z / 90, 2, SEED + 32) + 0.25) : 0, li = layer === 'rock' ? 0.3 * smoothstep(0.7, 0.9, vnoise(x / 3.1, z / 3.1, SEED + 33)) : 0;
  const k = layer === 'grass' ? [1.02, 1.0, 0.76] : layer === 'dirt' ? [1.12, 1.0, 0.86] : layer === 'gravel' ? [0.9, 0.84, 0.75] : layer === 'rock' ? [1.1, 1.05, 1.0] : [1.05, 1, 0.94];
  for (let i = 0; i < 3; i++) c[i] *= k[i] * v * (1 - st) * lerp(1, [1.12, 0.9, 0.62][i], li);
};

export const INCHWORM = stretch({
  ...WILD, id: 'inchworm', name: 'Inchworm Valley', short: 'Inchworm', seed: SEED, res: 1, ground: 'granite', trees: 'granite', young: null,
  blurb: 'Bare granite, a creek, and seven painted lines from a warm-up to an hour for four hundred metres.',
  altitude: 1850,
  station: { x: CAMP.x, z: CAMP.z, name: 'Inchworm Camp' }, spawn: { x: CAMP.x + 26, z: CAMP.z + 24, yaw: Math.PI / 2 }, dealer: 'Inchworm Camp',
  sheer: 15, baseHeight: inchwormGround, roughOf: (x, z) => (onDome(x, z) < 1.1 ? 0.05 : 0.3), tint, tintRange: 2, rockTint: true,
  river: { points: CREEK, widthStart: 5, widthEnd: 9, depthStart: 0.3, depthEnd: 0.55, fords: [[118, -210], [96, 440], [40, -740]], cut: 1.6, minDrop: 0.012, bank: 0.3, valley: 30 },
  // (crawl: a track's rocks and ledges this many times what its grade asks for elsewhere, and nothing but them: world/Obstacles.js)
  crawl: 1.24, lines: PAINT, mudTracks: 0, puddles: 0, mudFields: 0, deepMud: 1, looseRocks: 1.4, rockFields: 0.8, rockRelief: true, tors: 0, talus: 1, crossings: true, dustiness: 0.6,
  under: { bush: 0.6, fern: 0.3, reed: 0.25 }, farWoods: 0.5, farLand: [0.27, 0.23, 0.14], farGround: { low: 'grass' }, trailWoods: true, windDir: [0.5, 0.85],
  pads: { ...WILD.pads, linesign: 0, winchpost: 0 },
  roadside: { ...WILD.roadside, markers: 60, gauges: false }, mudTint: [0.27, 0.24, 0.2],
  dust: { ...WILD.dust, [SURFACE.DIRT]: [0.52, 0.45, 0.36], [SURFACE.GRAVEL]: [0.62, 0.58, 0.52], [SURFACE.ROCK]: [0.62, 0.59, 0.55], [SURFACE.SAND]: [0.64, 0.58, 0.48] },
  atmosphere: { fog: 0.0005, cover: 0.72 }, air: { fog: 0.0005, cover: 0.72, sun: 1.05, sat: 1.06, fade: 240 },
  plumes: [[CAMP.x + 22, CAMP.z + 14, 'smoke', 0.6, 0.6]],
  trails: trailsOf('inchworm', INCHWORM_ROUTES),
  landmarks: [
    { type: 'station', x: CAMP.x, z: CAMP.z, yaw: 0, sign: 'INCHWORM CAMP' }, { type: 'garage', x: CAMP.x - 34, z: CAMP.z - 2, yaw: 0 }, { type: 'cabin', x: CAMP.x + 32, z: CAMP.z - 18, yaw: -0.4 }, { type: 'cabin', x: CAMP.x + 6, z: CAMP.z - 34, yaw: 0.2 }, { type: 'flag', x: CAMP.x - 14, z: CAMP.z + 11, yaw: 0 },
    { type: 'linesign', line: 'Cedar Loop', x: -190, z: 664, yaw: 0.6 }, { type: 'linesign', line: 'Green Line', x: -34, z: 478, yaw: -0.6 }, { type: 'linesign', line: 'Blue Line', x: -44, z: 342, yaw: -0.8 }, { type: 'linesign', line: 'Red Line', x: -112, z: 190, yaw: 1.0 }, { type: 'linesign', line: 'Black Line', x: 64, z: -347, yaw: -0.8 }, { type: 'linesign', line: 'Inchworm', x: -56, z: -730, yaw: 0.3 }, { type: 'linesign', line: 'Slickrock', x: -38, z: -640, yaw: -0.9 },
    { type: 'lookout', name: 'the top of Inchworm', x: -204, z: -974, yaw: 0 }, { type: 'mast', name: 'the Dome mast', x: 430, z: -418, yaw: 0.4 }, { type: 'cabin', name: "the climbers' hut", x: -86, z: -676, yaw: 1.4 },
  ],
  beacons: [
    { id: 0, name: 'Cedar Loop', x: -338, z: 470 }, { id: 1, name: 'Green Slabs', x: 336, z: 236 }, { id: 2, name: 'The Creek', x: -12, z: 100 }, { id: 3, name: 'Red Ledge', x: -436, z: -110 },
    { id: 4, name: 'The Notch', x: 440, z: -262 }, { id: 5, name: 'Slickrock', x: 440, z: -590 }, { id: 6, name: 'Inchworm Top', x: -180, z: -948 }, { id: 7, name: 'Headwall', x: -66, z: -726 },
  ],
  races: [
    { id: 'green', kind: 'rally', name: 'Green Line', desc: 'Easy slabs. Nobody is watching. Everybody is watching.', trail: 'Green Line', cps: 10, r: 5, par: { gold: 195, silver: 230, bronze: 280 }, prize: 1.6 },
    { id: 'blue', kind: 'rally', name: 'Blue Line', desc: 'Up the creek from boulder to boulder, through every gate.', trail: 'Blue Line', cps: 10, r: 5, par: { gold: 205, silver: 260, bronze: 355 }, prize: 2.2 },
    { id: 'red', kind: 'rally', name: 'Red Line', desc: 'The west wall by its ledges.', trail: 'Red Line', cps: 12, r: 5, par: { gold: 245, silver: 290, bronze: 335 }, prize: 3 },
    { id: 'black', kind: 'rally', name: 'Black Line', desc: 'Through the Notch over all that has fallen in it.', trail: 'Black Line', cps: 12, r: 5, par: { gold: 185, silver: 220, bronze: 265 }, prize: 4 },
    { id: 'inchworm', kind: 'rally', name: 'Inchworm', desc: 'The headwall. Low range, lockers in, tyres down. Good luck.', trail: 'Inchworm', cps: 12, r: 5, par: { gold: 145, silver: 180, bronze: 535 }, prize: 7 },
  ],
  modes: { arena: { x: -250, z: 760, yaw: 0 }, hill: { x: 418, z: -438, r: 14, name: 'the Dome' }, hillStart: [514, -582, 0.57] },
  gen: graded([], {
    track(s, sl, x, z) { if (s === SURFACE.RIVERBED || s === SURFACE.MUD || x === undefined) return s; const n = fbm(x / 13, z / 13, 2, SEED + 51), e = onDome(x, z); return e < 1.08 || sl > 0.42 ? (n > -0.3 ? SURFACE.ROCK : SURFACE.GRAVEL) : n > 0.24 ? SURFACE.ROCK : n > 0.02 ? SURFACE.GRAVEL : SURFACE.DIRT; },
    noField: (x, z) => hyp(x - CAMP.x, z - CAMP.z) < 120 || nearCreek(x, z).d < 30,
    detail: (x, z) => lerp(0.25, 1, smoothstep(1.0, 1.3, onDome(x, z))),
    fine(x, z, h) {
      // (joints: straight cracks through the stone two ways, a hand to an arm deep, a bush in some)
      const e = onDome(x, z); if (e > 1.12) return h; const a = x * 0.88 + z * 0.47 + 4 * fbm(x / 60, z / 60, 2, SEED + 40), b = -x * 0.47 + z * 0.88 + 4 * fbm(x / 60 + 5, z / 60, 2, SEED + 40), J = (v, p, w) => { const f = Math.abs(((v / p) % 1 + 1) % 1 - 0.5) * p; return smoothstep(w, 0, p / 2 - f); };
      return h - 0.42 * smoothstep(1.12, 0.95, e) * Math.max(J(a, 23, 1.2), 0.8 * J(b, 37, 1.3)) + 0.1 * fbm(x / 3.2, z / 3.2, 2, SEED + 41);
    },
    surface(x, z, h, sl, s) {
      if (s === SURFACE.RIVERBED) return s; const e = onDome(x, z), n = fbm(x / 19, z / 19, 3, SEED + 44), m = fbm(x / 80, z / 80, 3, SEED + 45);
      if (e < 1.0) return n + 0.6 * (0.3 - sl) > 0.6 ? SURFACE.GRAVEL : SURFACE.ROCK; if (e < 1.2 && n > -0.1) return n > 0.2 ? SURFACE.ROCK : SURFACE.GRAVEL; if (sl > 0.8) return SURFACE.ROCK;
      if (hyp(x - CAMP.x, z - CAMP.z) < 58) return SURFACE.GRAVEL; if (nearCreek(x, z).d < 9 + 8 * vnoise(x / 9, z / 9, SEED + 46)) return SURFACE.RIVERBED;
      return n > 0.34 ? SURFACE.ROCK : m > 0.12 ? SURFACE.GRASS : n < -0.36 ? SURFACE.GRAVEL : SURFACE.GRASS;
    },
    boulders(ctx, add) {
      const { cellOf, trailD, trailW } = ctx, R = rng(SEED + 99), put = (x, z, big, share) => { const c = cellOf(x, z), k = R(), q = R(); if (Math.abs(x) > 1000 || Math.abs(z) > 1000 || hyp(x - CAMP.x, z - CAMP.z) < 60) return; if (trailD(c) < trailW(c) + 0.5) { if (k < share) add(x, z, 0.2 + 0.32 * q, 0.4); } else if (trailD(c) > trailW(c) + 1 + big * q * q) add(x, z, 0.35 + big * q * q * q, 0.3); };
      // (the creek's; what lies at the foot of every dome; the Notch, packed with them; the headwall)
      for (let i = 0; i < 2600; i++) { const p = CREEK[0], t = R(), S = spline(CREEK, 8), o = S[Math.floor(t * (S.length - 1))], a = R() * 6.283, d = 26 * R() ** 1.3; void p; put(o[0] + Math.cos(a) * d, o[1] + Math.sin(a) * d, 2.2, 0.4); if (i === 0) put.S = S; }
      for (const D of DOMES) for (let i = 0; i < 420; i++) { const a = R() * 6.283, e = 1.02 + 0.5 * R() ** 1.6, c = Math.cos(D[5]), s = Math.sin(D[5]), u = Math.cos(a) * D[2] * e, v = Math.sin(a) * D[3] * e; put(D[0] + u * c - v * s, D[1] + u * s + v * c, 5.2, 0.14); }
      for (let i = 0; i < 1300; i++) { const t = R(), x = lerp(200, 620, t) + 40 * (R() - 0.5), z = lerp(-310, -330, t) + 90 * (R() - 0.5) + 24 * Math.sin(t * 5); put(x, z, 5, 0.26); }
      for (let i = 0; i < 900; i++) put(-230 + 220 * R(), -780 - 200 * R(), 2.8, 0.45);
    },
    trees(ctx) {
      const { trees: T, hAt, trailD, trailW, cellOf, R, clear, surf } = ctx;
      for (let i = 0; i < 9000; i++) {
        const x = (R() - 0.5) * 2020, z = (R() - 0.5) * 2020, c = cellOf(x, z), p = R(), h = R(), e = onDome(x, z), r = nearCreek(x, z).d, g = fbm(x / 90, z / 90, 3, SEED + 47);
        if (trailD(c) < trailW(c) + 2 || clear.some(([cx, cz, cr]) => hyp(x - cx, z - cz) < cr) || surf[c] === SURFACE.RIVERBED || r < 8) continue; const thin = e < 1.05 ? 0.035 : r < 40 ? 0.3 : 0.16 + 0.55 * smoothstep(-0.1, 0.25, g); if (p > thin) continue;
        const q = R(), type = e < 1.05 ? (q < 0.4 ? 4 : 0) : r < 40 ? (q < 0.45 ? 3 : q < 0.75 ? 5 : 0) : q < 0.5 ? 0 : q < 0.78 ? 2 : q < 0.92 ? 1 : 4;
        T.x.push(x); T.y.push(hAt(x, z)); T.z.push(z); T.h.push((type === 4 ? 6 : type === 5 ? 9 : 11) + (type === 4 ? 4 : 9) * h); T.r.push(0.16 + 0.16 * h); T.type.push(type);
      }
    },
    walls: { cabin: (L, wall) => { wall(L, -3, -2.4, 3, -2.4); wall(L, 3, -2.4, 3, 2.4); wall(L, -3, 2.4, -3, -2.4); }, linesign: (L, wall) => { for (const s of [-1, 1]) wall(L, s * 0.8, 0, s * 0.8, 0, 0.12); } },
  }),
});

/** Inchworm, as the lobby and the rooms know it. */
export const INCHWORM_REGIONS = [{ id: 'inchworm', map: INCHWORM, at: INCHWORM_AT }];
export const INCHWORM_DEF = {
  id: 'crawl', name: 'Inchworm Valley', short: 'Inchworm', level: 'Technical',
  blurb: 'Rock crawling: a granite valley with seven painted lines over its boulders and ledges, from white, which anything will do, to pink, which almost nothing will.',
  note: 'Low range, tyres down to ten or twelve, lockers in, and slower than that. Every line is marked in its own colour: white, green, blue, yellow, red, black, and then Inchworm. If a wheel is in the air, look where it is going to come down.',
  tagline: 'As slow as possible, as fast as necessary.',
  start: 'inchworm', dealer: INCHWORM.dealer, atmosphere: INCHWORM.atmosphere,
  races: [
    { id: 'alllines', kind: 'rally', name: 'Every Colour', desc: 'White, green, red and black in one go. Bring lunch.', via: [[-164, 674], [-340, 520], [-56, 330], [-50, 470], [330, 250], [-96, 40], [-100, 180], [-420, -50], [-40, -90], [56, -370], [150, -330], [240, -310], [330, -290], [430, -262], [520, -290], [590, -370], [640, -450]], cps: 24, r: 8, par: { gold: 800, silver: 945, bronze: 1205 }, prize: 8 },
  ],
};
