// Slackwater: the tide's country. A coast that is land for half of the time. One map: creeks and mangroves, flats of grey
// mud, a village on legs, and the sea going out of all of it and coming back every quarter of an hour (map.tide,
// world/Tide.js).
//
//   Bund Road        along the dykes, over the plank bridges to the east: always dry, only just
//   Landing Road     from the landing down to the village on its legs
//   The Flats        straight across the mud to the south: half the distance, for half of the time
//   Boatman's Ford   through the bed of the big creek. At low water it is to the hubs; at high, there is a boat on it
//   Tiger Track      in among the trees, on what the roots hold together. Something else uses it
//   Spit Road        out along the sand to the light: the middle goes under first
//   Oyster Bar       over the shell and the black stones at the sea's edge
//   Mudlark          where the clam diggers go, on foot, with boards on their feet
//
// How it drives: sand and shell just off the tide are firm (World.js sand); the mud between is grey, deep and holds on
// (map.deepMud); and every low place has a time by which to have left it. The board at the landing has the times.
import { SURFACE } from '../../physics/Surfaces.js';
import { graded } from './seams.js';
import { rng } from '../Noise.js';
import { spline } from '../WorldGen.js';
import { stretch, trailsOf, plant } from './country.js';
import { WILD, oval, nearTo, track, climb, clamp, lerp, smoothstep, fbm, ridged, vnoise, hyp } from './wildland.js';

const SEED = 60810;
export const SLACK_AT = [0, 0];
export const TIDE = { range: 3, period: 960 };
const CAMP = { x: -610, z: -620 }, VILLAGE = { x: 300, z: 60 }, LIGHT = { x: 470, z: 850 };
/** The creeks: their lines, how wide at each end and how deep in the middle at mean water. */
const CREEKS = [
  { p: [[110, 1100], [60, 860], [170, 620], [70, 380], [-110, 180], [-70, -60], [130, -260], [110, -520], [250, -780], [230, -1100]], w: [96, 26], d: [4.6, 2.4] },
  { p: [[70, 380], [-150, 420], [-360, 330], [-560, 440], [-800, 390], [-1100, 500]], w: [44, 58], d: [2.8, 3.4] },
  { p: [[130, -260], [330, -210], [540, -330], [740, -260], [1100, -330]], w: [34, 50], d: [2.4, 3.2] },
  { p: [[-110, 180], [-310, 40], [-430, -170], [-640, -260], [-830, -470]], w: [24, 9], d: [2.1, 1.5] },
  { p: [[170, 620], [380, 560], [560, 640], [800, 590], [1100, 660]], w: [30, 44], d: [2.2, 3.0] },
  { p: [[540, -330], [600, -110], [780, 40], [820, 240]], w: [16, 7], d: [1.8, 1.3] }, { p: [[-360, 330], [-420, 600], [-300, 800], [-340, 1100]], w: [18, 40], d: [1.9, 2.6] },
].map((c) => { const L = spline(c.p, 6), len = L.reduce((a, q, i) => (i ? a + hyp(q[0] - L[i - 1][0], q[1] - L[i - 1][1]) : 0), 0); return { ...c, near: nearTo(L, 90), len }; });
/** (x, z) -> how far below mean water the creeks have cut there (m), 1 to 0 over their banks. */
const creek = (x, z) => { let k = 0, deep = 0; for (const c of CREEKS) { const q = c.near(x, z); if (q.d > 88) continue; const t = q.s / c.len, half = lerp(c.w[0], c.w[1], t) / 2 * (0.88 + 0.24 * vnoise(q.s / 45, c.len % 7, SEED + 3)), e = q.d / half, a = smoothstep(1.55, 0.35, e), d = lerp(c.d[0], c.d[1], t) * (1 - 0.25 * Math.min(1, e * e)); if (a * d > deep) { deep = a * d; } k = Math.max(k, a); } return [k, deep]; };
/** The land that never goes under: [x, z, rx, rz, turned, how high]. */
const HIGH = [[-640, -640, 300, 190, 0.2, 3.1], [-300, -760, 190, 120, 0, 2.7], [450, -700, 280, 170, -0.2, 2.9], [840, -620, 200, 190, 0, 2.8], [330, 30, 120, 95, 0.4, 2.3], [-600, 60, 105, 80, 0.6, 2.5], [-700, 720, 170, 100, -0.3, 2.4], [470, 850, 80, 56, 0.2, 2.9], [800, 420, 130, 90, 0.2, 2.4], [-60, 720, 74, 50, 0.4, 2.2]].map(([x, z, rx, rz, rot, y]) => Object.assign(oval({ x, z, rx, rz, rot }, 0.35), { y, x, z }));
const SPIT = nearTo(spline([[800, 420], [830, 560], [760, 720], [620, 810], [470, 850]], 6), 80);
const BUND = nearTo([...spline([[-560, -640], [-300, -740], [20, -700], [180, -690], [330, -690], [560, -680], [760, -590], [860, -400], [820, -180], [840, 60], [800, 300], [800, 420]], 6)], 40);

/** Where the creeks can be driven through: a bar of shell and stones across the bed, [x, z, r]. At low water it is to the hubs. */
export const FORDS = [[-692, 412, 30], [-46, 262, 44], [-548, -222, 18], [-742, -352, 16], [812, 592, 34], [118, 736, 60], [-352, 700, 26], [-352, 214, 20]];
const bar = (x, z) => { let k = 0; for (const [fx, fz, r] of FORDS) k = Math.max(k, smoothstep(r, r * 0.45, hyp(x - fx, z - fz))); return k; };
export const slackGround = (x, z) => {
  // the country as the tide has laid it: rising inland by a hand in a hundred metres, in low swells
  let h = 0.6 - 0.00125 * (z + 40) + 0.55 * fbm(x / 210, z / 210, 3, SEED + 4) + 0.2 * fbm(x / 52, z / 52, 2, SEED + 5);
  h = lerp(h, -2.4 - 0.004 * Math.max(0, z - 940), smoothstep(880, 1010, z + 60 * fbm(x / 190, 0.4, 2, SEED + 6)));
  // (little gutters running off the flats to the creeks)
  h -= 0.55 * smoothstep(0.86, 0.97, ridged(x / 74, z / 74, 2, SEED + 7)) * smoothstep(1.7, 0.6, h);
  for (const o of HIGH) { const e = o(x, z); if (e < 1.5) h = lerp(h, o.y + 0.35 * fbm(x / 40, z / 40, 2, SEED + 8), smoothstep(1.4, 0.85, e)); }
  const s = SPIT(x, z); if (s.d < 80) h = Math.max(h, lerp(0.5 + 1.7 * Math.abs(s.s / 640 - 0.5) * 2, -2, smoothstep(14, 60, s.d)));
  const [k, d] = creek(x, z); if (k > 0) { const f = bar(x, z); h = lerp(h, Math.min(h, -lerp(d, Math.min(d, 1.72), f)), k); }
  // the dykes: over everything but the creeks they bridge
  const b = BUND(x, z); if (b.d < 40 && k < 0.5) h = Math.max(h, lerp(2.35, h, smoothstep(3.6, 11, b.d)) - 3 * k);
  const c = hyp(x - CAMP.x, z - CAMP.z); return c < 120 ? lerp(h, 3.2, smoothstep(120, 52, c)) : h;
};
/** The plank bridges: where the dyke road goes over a creek, and the way to the village. */
const BRIDGES = [{ x: 154, z: -690, to: [214, -690], w: 3.8 }, { x: 853, z: -304, to: [847, -246], w: 4, rise: 0.8 }, { x: -146, z: 32.5, to: [-60, 30], w: 3.8, rise: 1.9 }];

export const SLACK_ROUTES = {
  'North Road': track([[-700, -1024], [-690, -880], [-640, -740], [CAMP.x + 6, CAMP.z + 34]], { width: 2.7, routeGrade: 0.12, extend: [8, 0] }),
  'Bund Road': climb([[CAMP.x + 6, CAMP.z + 34, 'North Road'], [-520, -600], [-430, -690], [-300, -740], [-140, -722], [20, -700], [120, -690], [180, -690], [240, -690], [330, -690], [450, -688], [560, -680], [670, -650], [760, -590], [824, -500], [850, -400], [853, -318], [853, -304], [850, -275], [847, -246], [845, -232], [822, -180], [830, -60], [840, 60], [822, 190], [800, 300], [800, 420]], { width: 2.5, natural: false, grade: 0.16, cut: 1.2, shoulder: 2.4, smooth: 8 }),
  'Landing Road': climb([[-140, -722, 'Bund Road'], [-150, -600], [-190, -470], [-230, -320], [-200, -160], [-250, -40], [-220, 48], [-196, 40], [-166, 33.2], [-146, 32.5], [-103, 31.2], [-60, 30], [-40, 30], [20, 38], [130, 22], [204, 26], [262, 40], [300, 34]], { width: 2.2, natural: false, grade: 0.2, cut: 1.2, shoulder: 3, smooth: 5 }),
  'The Flats': track([[CAMP.x + 6, CAMP.z + 34, 'North Road'], [-690, -480], [-760, -290], [-700, -100], [-600, 60], [-640, 230], [-690, 420], [-700, 720]], { width: 2.6, wander: 5, routeGrade: 0.2 }),
  "Boatman's Ford": track([[-600, 60, 'The Flats'], [-480, 180], [-300, 230], [-190, 260], [-20, 262], [120, 210], [230, 130], [300, 34, 'Landing Road']], { width: 2.3, wander: 3, routeGrade: 0.26 }),
  'Tiger Track': track([[-230, -320, 'Landing Road'], [-340, -420], [-520, -430], [-560, -330], [-540, -90], [-600, 60, 'The Flats']], { width: 2, wander: 7, routeGrade: 0.26 }),
  'Spit Road': climb([[800, 420, 'Bund Road'], [830, 560], [806, 650], [760, 720], [700, 772], [620, 810], [540, 836], [LIGHT.x + 16, LIGHT.z - 10]], { width: 2.4, natural: false, grade: 0.2, cut: 1, smooth: 6 }),
  'Oyster Bar': track([[LIGHT.x + 16, LIGHT.z - 10, 'Spit Road'], [400, 760], [300, 720], [240, 700], [120, 730], [-60, 720]], { width: 2.2, wander: 3, routeGrade: 0.26 }),
  'Mudlark': track([[-60, 720, 'Oyster Bar'], [-180, 640], [-300, 660], [-420, 720], [-560, 700], [-700, 720, 'The Flats']], { width: 2.2, wander: 5, routeGrade: 0.26 }),
};

/** How thick the mangroves stand: on the high mud the tide only just covers, along the creeks first. */
const thick = (x, z, h) => smoothstep(0.05, 0.5, h) * smoothstep(2.25, 1.75, h) * smoothstep(-0.32, 0.1, fbm(x / 120, z / 120, 3, SEED + 20) + 0.25 * creek(x, z)[0]);
const tint = (x, z, layer, h, c) => {
  const v = 0.92 + 0.16 * vnoise(x / 29, z / 29, SEED + 30), wet = smoothstep(1.2, -0.6, h);
  const k = layer === 'mud' ? [lerp(1.02, 0.86, wet), lerp(1.0, 0.88, wet), lerp(0.95, 0.9, wet)] : layer === 'sand' ? [lerp(1.12, 0.84, wet), lerp(1.06, 0.83, wet), lerp(0.94, 0.8, wet)] : layer === 'grass' ? [0.92, 1.0, 0.68] : layer === 'dirt' ? [1.05, 1.0, 0.9] : layer === 'gravel' ? [1.5, 1.45, 1.35] : [1, 1, 1];
  // (a skin of green on the mud that dries longest)
  const algae = layer === 'mud' ? 0.35 * smoothstep(0.55, 0.8, vnoise(x / 17, z / 17, SEED + 31)) * smoothstep(-0.8, 0.2, h) : 0;
  for (let i = 0; i < 3; i++) c[i] *= k[i] * v * lerp(1, [0.86, 1.12, 0.74][i], algae);
};

export const SLACK = stretch({
  ...WILD, id: 'slackwater', name: 'Slackwater', short: 'Slackwater', seed: SEED, res: 1, ground: 'tidal', trees: 'tidal', young: null, build: 'tidal',
  blurb: 'Mangroves, mud and a village on legs, and the sea coming in over all of it and going out again while you drive.',
  station: { x: CAMP.x, z: CAMP.z, name: 'Slackwater Landing' }, spawn: { x: CAMP.x + 26, z: CAMP.z + 24, yaw: Math.PI / 2 }, dealer: 'Slackwater Landing',
  sheer: 15, baseHeight: slackGround, roughOf: () => 0.05, tint, tintRange: 2,
  tide: { ...TIDE, sea: [[-9000, 1022, 9000, 9000]] }, water: { silt: [0.115, 0.105, 0.082] }, mudBed: true, deepMud: 2.1, trackSoft: 1.9, mudTracks: 0, puddles: 0, mudFields: 0, looseRocks: 0.3, rockFields: 0, crossings: true,
  deepBogs: [{ soft: 4.4, name: 'the Mudlark', on: 'Mudlark', near: [-240, 650], r: 30 }, { soft: 3.4, name: 'Tiger Hole', on: 'Tiger Track', near: [-540, -400], r: 22 }],
  under: { bush: 0.35, fern: 0.25, reed: 0.9 }, farWoods: 0.95, farLand: [0.1, 0.17, 0.07], trailWoods: false, windDir: [0.3, -0.95], dustiness: 0.2, slick: 0.85,
  pads: { ...WILD.pads, stilthouse: 0, plankbridge: 0, boat: 0, jetty: 0, tideboard: 0, nets: 0, lighthouse: 7 },
  roadside: { ...WILD.roadside, markers: 90, gauges: true }, mudTint: [0.24, 0.225, 0.2],
  dust: { ...WILD.dust, [SURFACE.MUD]: [0.2, 0.185, 0.165], [SURFACE.DIRT]: [0.34, 0.3, 0.24], [SURFACE.SAND]: [0.44, 0.4, 0.33], [SURFACE.GRAVEL]: [0.5, 0.48, 0.44] },
  atmosphere: { fog: 0.0009, cover: 0.55 }, air: { fog: 0.0009, cover: 0.55, sun: 1.0, sat: 1.04, fade: 230 },
  plumes: [[VILLAGE.x + 6, VILLAGE.z + 10, 'smoke', 0.8, 4.5], [VILLAGE.x - 34, VILLAGE.z - 22, 'smoke', 0.7, 4.5]],
  trails: trailsOf('slackwater', SLACK_ROUTES),
  landmarks: [
    { type: 'station', x: CAMP.x, z: CAMP.z, yaw: 0, sign: 'SLACKWATER LANDING' }, { type: 'garage', x: CAMP.x - 34, z: CAMP.z + 2, yaw: 0 }, { type: 'cabin', x: CAMP.x + 30, z: CAMP.z - 16, yaw: -0.4 }, { type: 'tideboard', name: 'the tide board', x: CAMP.x + 15, z: CAMP.z + 14, yaw: 0.15 }, { type: 'flag', x: CAMP.x - 14, z: CAMP.z + 10, yaw: 0 },
    ...BRIDGES.map((b) => ({ type: 'plankbridge', ...b, yaw: 0 })),
    ...[[6, -48, 0.1], [26, -20, -0.2], [-26, -44, 0.3], [40, 4, -1.4], [-40, 8, 1.5], [16, 34, 3.0], [-12, 38, 3.3], [44, 30, -2.2]].map(([dx, dz, yaw]) => ({ type: 'stilthouse', x: VILLAGE.x + dx, z: VILLAGE.z + dz, yaw })),
    { type: 'jetty', name: 'the village jetty', x: VILLAGE.x - 62, z: VILLAGE.z + 44, yaw: -1.0 }, { type: 'nets', x: VILLAGE.x + 8, z: VILLAGE.z + 6, yaw: 0.4 }, { type: 'nets', x: -626, z: 88, yaw: 1.1 }, { type: 'stilthouse', x: -606, z: 34, yaw: 0.4 }, { type: 'stilthouse', x: -556, z: 62, yaw: 2.6 }, { type: 'stilthouse', x: -704, z: 748, yaw: 0.2 }, { type: 'stilthouse', x: 820, z: 384, yaw: -0.5 },
    ...[[-24, 330, 0.6], [-86, 90, 1.9], [30, 210, -0.4], [180, -250, 1.2], [-420, 372, 1.8], [-640, 424, 2.0], [640, -300, 1.4], [120, 600, 0.3], [440, 566, 1.7], [300, 990, 0.8], [-200, 960, 2.4], [96, -480, 0.2]].map(([x, z, yaw]) => ({ type: 'boat', x, z, yaw })),
    { type: 'lighthouse', name: 'the Spit Light', x: LIGHT.x, z: LIGHT.z, yaw: 0.4 }, { type: 'firetower', name: 'the Tiger Watch', x: -500, z: -396, yaw: 0.6 },
  ],
  beacons: [
    { id: 0, name: 'The Village', x: VILLAGE.x - 6, z: VILLAGE.z - 6 }, { id: 1, name: "Boatman's Ford", x: -46, z: 262 }, { id: 2, name: 'The Flats', x: -640, z: 230 }, { id: 3, name: 'The Spit Light', x: LIGHT.x + 20, z: LIGHT.z - 16 },
    { id: 4, name: 'Oyster Bar', x: 180, z: 716 }, { id: 5, name: 'Mudlark', x: -560, z: 706 }, { id: 6, name: 'Tiger Watch', x: -522, z: -420 }, { id: 7, name: 'Bund End', x: 806, z: 408 },
  ],
  races: [
    { id: 'beatthetide', kind: 'rally', name: 'Beat the Tide', desc: 'Over the flats to the south bank, starting as the water turns. It is walking pace at first.', trail: 'The Flats', cps: 6, r: 11, tide: 0.94, par: { gold: 175, silver: 225, bronze: 305 }, prize: 3 },
    { id: 'boatmans', kind: 'rally', name: "Boatman's Ford", desc: 'Through the bed of the big creek to the village. There is one time of the tide to do this.', trail: "Boatman's Ford", cps: 5, r: 10, tide: 0.93, par: { gold: 110, silver: 135, bronze: 185 }, prize: 2.8 },
    { id: 'spitroad', kind: 'rally', name: 'Spit Road', desc: 'Out along the sand to the light, before there is no sand.', trail: 'Spit Road', cps: 5, r: 10, tide: 0.95, par: { gold: 40, silver: 55, bronze: 70 }, prize: 2.4 },
    { id: 'tigertrack', kind: 'rally', name: 'Tiger Track', desc: 'In among the roots. Do not get out to look at the tyres.', trail: 'Tiger Track', cps: 5, r: 9, tide: 0.9, par: { gold: 120, silver: 150, bronze: 205 }, prize: 2.6 },
  ],
  modes: { arena: { x: 470, z: -720, yaw: 0 }, hill: { x: VILLAGE.x - 4, z: VILLAGE.z + 6, r: 15, name: 'The Village' }, hillStart: [130, 22] },
  // the crocodiles in the creeks and on their banks; a tigress who swims; the spotted deer she lives on (src/game/wild/Wild.js)
  wild: {
    water: [[-60, 130, 14], [120, -330, 12], [60, 470, 20], [-430, 330, 18], [-400, -120, 8], [560, -330, 14], [330, 575, 13], [770, 30, 6]], glade: [[-360, -700], [450, -640], [-120, 330], [330, 260], [560, 180], [-300, 560], [640, 480]], lick: [], bamboo: [], shade: [[-420, -470], [-300, -200], [420, -60], [640, 60], [-160, -420], [260, 420]],
    herds: [
      ...[[-40, 150], [140, -350], [90, 470], [-450, 350], [590, -300], [360, 560], [-380, -100], [-20, -90]].map((at, i) => ({ kind: 'croc', at, name: i === 2 ? 'the old one at the mouth' : null, of: i === 0 || i === 4 ? { mother: 1, young: 2 } : { [i % 2 ? 'male' : 'female']: 1 } })),
      { kind: 'tiger', at: [-440, -330], name: 'the swimming tigress', of: { mother: 1, young: 1 } }, { kind: 'tiger', at: [620, 120], of: { male: 1 } },
      { kind: 'chital', at: [-330, -640], of: { leader: 1, male: 1, mother: 2, female: 3, young: 2 } }, { kind: 'chital', at: [420, -600], of: { leader: 1, male: 1, mother: 2, female: 2, young: 2 } }, { kind: 'chital', at: [-140, 340], of: { leader: 1, mother: 2, female: 2, young: 1 } }, { kind: 'boar', at: [560, 230], of: { leader: 1, mother: 1, female: 1, young: 3 } }, { kind: 'boar', at: [-300, 540], of: { male: 1, mother: 1, young: 2 } },
      { kind: 'langur', at: [-200, -380], of: { leader: 1, male: 1, mother: 2, female: 2, young: 1 } }, { kind: 'langur', at: [400, -40], of: { leader: 1, mother: 2, female: 1, young: 1 } }, { kind: 'fowl', at: [-560, -560], of: { male: 1, female: 3 } },
    ],
  },
  gen: graded([], {
    track(s, sl, x, z) {
      if (x === undefined) return SURFACE.DIRT;
      if (bar(x, z) > 0.12) return SURFACE.GRAVEL;
      const h = slackGround(x, z), n = vnoise(x / 14, z / 14, SEED + 51);
      if (h > 1.95) return n > 0.55 ? SURFACE.GRAVEL : SURFACE.DIRT;
      return s === SURFACE.SAND || n > 0.5 ? SURFACE.SAND : SURFACE.MUD;
    },
    plain: () => true, noField: () => true, detail: () => 0.35,
    fine(x, z, h) {
      // (the ripples the ebb leaves; in among the trees the hummocks of their roots)
      const bare = smoothstep(0.7, 0.2, h) * smoothstep(-2, -1, h), t = thick(x, z, h);
      h += 0.045 * Math.sin((0.3 * x + z) / 0.62 + 2.5 * fbm(x / 13, z / 13, 2, SEED + 40)) * bare; return t > 0 ? h + t * (0.2 * ridged(x / 4.2, z / 4.2, 2, SEED + 41) - 0.08) : h;
    },
    // (the creeks under the bridges as they were, whatever the road's bed did to them)
    finish({ H, N, origin, res }) {
      for (const b of BRIDGES) { const l = hyp(b.to[0] - b.x, b.to[1] - b.z), ux = (b.to[0] - b.x) / l, uz = (b.to[1] - b.z) / l; for (let s = 1.5; s <= l - 1.5; s += 0.5) for (let u = -9; u <= 9; u += 0.5) { const x = b.x + ux * s - uz * u, z = b.z + uz * s + ux * u, i = Math.round((x - origin) / res), k = Math.round((z - origin) / res); if (i < 0 || k < 0 || i >= N || k >= N) continue; H[k * N + i] = Math.min(H[k * N + i], slackGround(x, z)); } }
    },
    // (all the ground the highest water reaches: at mean level, which is what rises and falls)
    water({ setWater, H, N, origin, res, waterRes, half }) { const top = TIDE.range / 2 + 0.12; for (let z = -half; z <= half; z += waterRes) for (let x = -half; x <= half; x += waterRes) { const i = Math.round((x - origin) / res), k = Math.round((z - origin) / res); if (i < 0 || k < 0 || i >= N || k >= N) continue; let lo = H[k * N + i]; for (const [a, b] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) { const p = i + a, q = k + b; if (p >= 0 && q >= 0 && p < N && q < N) lo = Math.min(lo, H[q * N + p]); } if (lo < top) setWater(x, z, 0); } },
    surface(x, z, h, sl) {
      const n = vnoise(x / 9, z / 9, SEED + 44), m = fbm(x / 70, z / 70, 3, SEED + 45);
      if (bar(x, z) > 0.2 && h < 0.3) return SURFACE.GRAVEL;
      if (hyp(x - CAMP.x, z - CAMP.z) < 46) return n > 0.35 ? SURFACE.DIRT : SURFACE.GRAVEL;
      const s = SPIT(x, z).d; if (s < 46 + 14 * n) return SURFACE.SAND;
      if (h > 1.9) return n > 0.8 || sl > 0.3 ? SURFACE.DIRT : SURFACE.GRASS;
      if (h > 1.45) return n > 0.5 ? SURFACE.DIRT : SURFACE.MUD;
      return m > 0.2 && h < 0.6 && h > -1.6 ? SURFACE.SAND : SURFACE.MUD;
    },
    boulders(ctx, add) { const { cellOf, trailD, trailW } = ctx, R = rng(SEED + 99); for (let i = 0; i < 700; i++) { const [fx, fz, r] = FORDS[Math.floor(R() * FORDS.length)], a = R() * 6.283, d = r * (0.3 + 1.0 * R()), x = fx + Math.cos(a) * d, z = fz + Math.sin(a) * d, c = cellOf(x, z), q = R(); if (trailD(c) > trailW(c) + 0.8) add(x, z, 0.18 + 0.7 * q * q * q, 0.4); } },
    trees(ctx) {
      const { trees: T, hAt, trailD, trailW, cellOf, R, clear } = ctx, add = (x, z, type, ht, r) => { T.x.push(x); T.y.push(hAt(x, z)); T.z.push(z); T.h.push(ht); T.r.push(r); T.type.push(type); };
      const step = 4.6; for (let z = -1018; z < 1018; z += step) for (let x = -1018; x < 1018; x += step) {
        const px = x + (R() - 0.5) * step, pz = z + (R() - 0.5) * step, roll = R(), q = R(), g = R(), i = cellOf(px, pz), h = hAt(px, pz);
        if (trailD(i) < trailW(i) + 1.5 || clear.some(([cx, cz, cr]) => hyp(px - cx, pz - cz) < cr)) continue;
        const t = thick(px, pz, h); if (roll < 0.52 * t) { const tall = 4 + 5.5 * smoothstep(0.3, 1.5, h) * (0.6 + 0.6 * q); add(px, pz, q < 0.62 ? 0 : 1, tall, 0.09 + tall * 0.009); }
      }
      // (on the dry ground: coconuts, a few broad trees)
      plant(ctx, 8, (x, z, s, h, R2, r2) => { if (h < 1.95 || hyp(x - CAMP.x, z - CAMP.z) < 56 || hyp(x - VILLAGE.x, z - VILLAGE.z) < 20) return null; const near = smoothstep(150, 60, hyp(x - VILLAGE.x, z - VILLAGE.z)); if (r2 > 0.1 + 0.16 * near) return null; const p = R2(); return p < 0.66 ? [2, 8 + 7 * R2(), 0.16] : [3, 7 + 5 * R2(), 0.24]; }, 3);
    },
    walls: {
      station: (L, wall) => { wall(L, -5, -4, 5, -4); wall(L, 5, -4, 5, 4); wall(L, 5, 4, -5, 4); wall(L, -5, 4, -5, -4); }, stilthouse: (L, wall) => { for (const x of [-2.6, 0, 2.6]) for (const z of [-2.2, 2.2]) wall(L, x, z, x, z, 0.16); }, tideboard: (L, wall) => { wall(L, -1, 0, -1, 0, 0.1); wall(L, 1, 0, 1, 0, 0.1); },
      nets: (L, wall) => { for (const x of [-3, 0, 3]) wall(L, x, 0, x, 0, 0.08); }, jetty: (L, wall) => { for (let z = 0; z <= 18; z += 3) for (const x of [-1, 1]) wall(L, x, z, x, z, 0.12); }, lighthouse: (L, wall) => { for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; wall(L, Math.cos(a) * 3, Math.sin(a) * 3, Math.cos(a) * 3, Math.sin(a) * 3, 0.8); } },
    },
  }),
});

/** Slackwater, as the lobby and the rooms know it. */
export const SLACK_REGIONS = [{ id: 'slackwater', map: SLACK, at: SLACK_AT }];
export const SLACK_DEF = {
  id: 'tidal', name: 'Slackwater', short: 'Mangroves', level: 'Hard', soaked: { wet: 0.35, pond: 0.1 },
  blurb: 'The tide\'s country: creeks, mangroves, grey mud and a village on legs. The sea goes out of it and comes back every quarter of an hour, and half the tracks go with it.',
  note: 'Look at the tide before you look at the map: it is on the dash, and on the board at the landing. The short ways are open for some five minutes either side of low water. Sand that is damp is firm; mud never is. Those are not all logs.',
  tagline: 'Every road here has a closing time.',
  start: 'slackwater', dealer: SLACK.dealer, atmosphere: SLACK.atmosphere,
  races: [
    { id: 'lowwater', kind: 'rally', name: 'Low Water', desc: 'The flats, the Mudlark, the Oyster Bar and out to the light, on one tide.', tide: 0.9,
      via: [[-604, -586], [-700, -100], [-690, 420], [-700, 720], [-560, 700], [-420, 720], [-300, 660], [-180, 640], [-60, 720], [240, 700], [486, 840]], cps: 14, r: 12, par: { gold: 345, silver: 440, bronze: 595 }, prize: 5 },
  ],
};
