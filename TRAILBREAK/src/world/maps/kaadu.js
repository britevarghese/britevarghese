// Kaadu: the rainforest, one map, and somebody's home. Elephants, tigers, leopards, deer, gaur, boar, langurs, peafowl and
// junglefowl live in it, each doing what it has a mind to (src/game/wild/Wild.js); the tracks were theirs first, and they
// still use them.
//
//   Ranger Road      out from the lodge over the river to the east: clay, puddles, and whoever is crossing
//   Low Road         and back by the south, over the lower ford
//   Elephant Walk    along the herds' own path from the pool to the salt: the holes are footprints
//   Salt Lick Track  up through the big trees to the white bank
//   Bamboo Track     through the thicket in the south-east
//   Ridge Trail      up the west side to Tiger Rock
//   East Hills Track round the far side of the river, and back over the top ford
//   Riverbed         up the river itself
//   Tusker's Wallow  where the old bull has dug himself a bath a lorry could sink in
//
// Above the Ranger Road's ford a stream comes over a bluff into the river, the Veil: thirteen metres down into a pool of its own.
import { SURFACE } from '../../physics/Surfaces.js';
import { graded } from './seams.js';
import { rng } from '../Noise.js';
import { stretch, trailsOf } from './country.js';
import { SOAKED, TROPIC, jungle, winchTrunks, churned, oval, along, nearTo, rim, track, climb, clamp, lerp, smoothstep, fbm, ridged, rounded, vnoise, hyp } from './monsoon.js';

const SEED = 30510;
export const KAADU_AT = [0, 0];
const CAMP = { x: -570, z: 130 }, ROCK = { x: -800, z: -350 };
/** How far round the lodge its tracks are kept: no deep mud, no obstacles (world/WorldGen.js calm). */
const CALM = 330;
export const KAADU_RIVER = [[700, -1040], [630, -830], [440, -650], [300, -440], [330, -220], [200, -30], [20, 110], [-120, 330], [-90, 560], [-230, 790], [-260, 1040]];
const nearRiver = nearTo(rounded(KAADU_RIVER, 2), 240);
/** Its glades: [x, z, how far each way]; the pools in two of them; the salt; the bamboo. */
const GLADES = [[-330, -330, 150, 120], [560, 260, 130, 105], [-560, 660, 120, 95], [130, 430, 95, 80], [-690, -640, 105, 90], [700, -330, 90, 80]].map(([x, z, rx, rz], i) => { const o = oval({ x, z, rx, rz, rot: i * 0.9 }, 0.3); o.at = [x, z]; return o; });
const POOLS = [{ x: -350, z: -345, rx: 44, rz: 31, rot: 0.4 }, { x: 590, z: 275, rx: 33, rz: 25, rot: -0.5 }].map((o) => Object.assign(oval(o, 0.25), o));
const LICK = { x: 110, z: -640 }, FIG = { x: -70, z: -190 };
const BAMBOO = [oval({ x: 420, z: 560, rx: 190, rz: 140, rot: 0.3 }, 0.35), oval({ x: -100, z: -730, rx: 170, rz: 110, rot: 0.1 }, 0.35)];
const glade = (x, z) => { let k = 0; for (const g of GLADES) k = Math.max(k, smoothstep(1.12, 0.86, g(x, z))); return k; };
const pool = (x, z) => { for (const p of POOLS) { const e = p(x, z); if (e < 2.2) return [e, p]; } return null; };
const bamboo = (x, z) => Math.max(...BAMBOO.map((b) => smoothstep(1.15, 0.85, b(x, z))));
export const KAADU_FORDS = [[200, -30], [-90, 560], [440, -650]];

/** The Veil: a point of the river, the way from there to its bluff (n) and along the river (t); how far off the face stands, how high. */
const VEIL = { x: 276, z: -117.4, n: [0.825, 0.565], t: [-0.565, 0.825], face: 20.5, high: 13 };
const veil = (x, z) => { const dx = x - VEIL.x, dz = z - VEIL.z; return [dx * VEIL.n[0] + dz * VEIL.n[1], dx * VEIL.t[0] + dz * VEIL.t[1]]; }, fromVeil = (u, v) => [VEIL.x + VEIL.n[0] * u + VEIL.t[0] * v, VEIL.z + VEIL.n[1] * u + VEIL.t[1] * v];
/** Its pool: 0 in the middle, 1 at the edge, ragged. */
const basin = (x, z) => { const [u, v] = veil(x, z); return hyp((u - 12) / (u > 12 ? 15 : 9.5), v / 9) + 0.22 * (vnoise(x / 3.3, z / 3.3, SEED + 61) - 0.5); };

const flatBase = (x, z) => {
  const wx = x + 70 * fbm(x / 400, z / 400, 2, SEED + 1), wz = z + 70 * fbm(x / 400 + 4.4, z / 400 - 3.1, 2, SEED + 2), r = nearRiver(x, z);
  let h = 62 + 15 * fbm(wx / 330, wz / 330, 3, SEED + 3) + 5 * fbm(x / 90, z / 90, 2, SEED + 4) + 0.02 * (x > 0 ? x : -x) * 0.4;
  // the river's valley, falling to the south-west
  const fall = 40 + 24 * smoothstep(1000, -1000, z);
  h = lerp(h, fall + 3 + 0.075 * r.d, smoothstep(230, 40, r.d));
  h += 66 * Math.pow(smoothstep(330, 20, hyp(x - ROCK.x, z - ROCK.z) * (1 + 0.2 * fbm(x / 110, z / 110, 2, SEED + 5))), 1.2) + 34 * smoothstep(230, 30, hyp(x - 820, z + 300) * (1 + 0.2 * fbm(x / 110, z / 110, 2, SEED + 6)));
  return h + rim(x, z, { west: 84, east: 88, north: 96, south: 80 }) * (0.75 + 0.4 * ridged(x / 240, z / 240, 2, SEED + 7)) * smoothstep(40, 150, r.d);
};
const POOL_Y = POOLS.map((p) => flatBase(p.x, p.z) - 1.2);
/** The bluff the Veil comes over: a broken face of rock to the river, its top going back into the hill, the stream's bed in it. (Raised on the ground as it is made: the river's valley would have worn it down again.) */
const VEIL_TOP = 55.8 + VEIL.high;
const bluff = (x, z, h) => {
  const [u, v] = veil(x, z); if (u < 12 || u > 130 || Math.abs(v) > 70) return h;
  const e = u - 2.6 * (vnoise(v / 5.5, 1.7, SEED + 62) - 0.35) - 0.0022 * v * v, k = smoothstep(VEIL.face, VEIL.face + 3.1, e) * smoothstep(126, 62, u) * smoothstep(66, 30, Math.abs(v));
  return k > 0 ? lerp(h, Math.max(h, VEIL_TOP + 1.3 * fbm(x / 21, z / 21, 2, SEED + 63) * smoothstep(3, 9, Math.abs(v)) - 0.55 * smoothstep(6.2, 4.2, Math.abs(v)) * smoothstep(58, 40, u)), k) : h;
};
export const kaaduGround = (x, z) => {
  let h = flatBase(x, z);
  // (the glades nearly level)
  for (const g of GLADES) { const e = g(x, z); if (e < 1.5) h = lerp(h, flatBase(g.at[0], g.at[1]) + 0.35 * (h - flatBase(g.at[0], g.at[1])), smoothstep(1.5, 0.8, e)); }
  POOLS.forEach((p, i) => { const e = p(x, z); if (e < 2.2) h = lerp(h, POOL_Y[i] - 1.15 + 1.25 * smoothstep(0.15, 1.02, e) + 0.9 * smoothstep(1.02, 2.1, e), smoothstep(2.2, 1.3, e)); });
  const l = hyp(x - LICK.x, z - LICK.z); if (l < 60) h -= 2.4 * smoothstep(34, 12, l) * smoothstep(-6, 9, z - LICK.z + 10);
  const d = hyp(x - CAMP.x, z - CAMP.z); return d < 140 ? lerp(h, 66, smoothstep(140, 48, d)) : h;
};

export const KAADU_ROUTES = {
  'Ranger Road': track([[CAMP.x + 6, CAMP.z + 34], [-430, 40], [-200, -60], [20, -70], [200, -30], [390, 60], [470, 160], [690, 330], [690, 560], [480, 720]], { width: 2.4, routeGrade: 0.17, grade: 0.26, wander: 3, ford: 0.4 }),
  'Low Road': track([[480, 720, 'Ranger Road'], [180, 690], [-90, 560], [-330, 560], [-480, 480], [-560, 330], [CAMP.x + 6, CAMP.z + 34, 'Ranger Road']], { width: 2.4, routeGrade: 0.17, grade: 0.26, wander: 3, ford: 0.4 }),
  'Elephant Walk': track([[-200, -60, 'Ranger Road'], [-250, -210], [-240, -420], [-310, -520], [-180, -640], [-60, -650], [LICK.x - 34, LICK.z + 26]], { width: 2.1, wander: 5, routeGrade: 0.24 }),
  'Salt Lick Track': track([[20, -70, 'Ranger Road'], [0, -210], [70, -350], [60, -500], [LICK.x - 34, LICK.z + 26, 'Elephant Walk']], { wander: 4, routeGrade: 0.2 }),
  'Bamboo Track': track([[480, 720, 'Ranger Road'], [420, 590], [330, 470], [230, 330], [250, 170], [390, 60, 'Ranger Road']], { width: 2, wander: 5, routeGrade: 0.22 }),
  'Ridge Trail': track([[-430, 40, 'Ranger Road'], [-590, -60], [-760, -120], [-870, -260], [ROCK.x + 8, ROCK.z + 10], [-700, -470], [-590, -640], [-420, -600], [-310, -520, 'Elephant Walk']], { width: 2, wander: 4, routeGrade: 0.26, grade: 0.4 }),
  'East Hills Track': track([[470, 160, 'Ranger Road'], [640, 90], [780, -60], [850, -240], [720, -420], [600, -560], [440, -650], [280, -690], [LICK.x + 40, LICK.z + 30], [LICK.x - 34, LICK.z + 26, 'Salt Lick Track']], { wander: 4, routeGrade: 0.25, grade: 0.4, ford: 0.45 }),
  'Riverbed': climb([[200, -30, 'Ranger Road'], ...along(rounded(KAADU_RIVER, 2), [232, -76], [302, -432]), [270, -470], [200, -500], [110, -470], [70, -350, 'Salt Lick Track']], { width: 2.2, grade: 0.45, smooth: 5, ford: 0.6 }),
  "Tusker's Wallow": track([[-480, 480, 'Low Road'], [-560, 590], [-640, 700], [-770, 640], [-820, 470], [-760, 300], [-700, 200], [-620, 230], [-560, 330, 'Low Road']], { width: 2.2, wander: 4, routeGrade: 0.22 }),
};

const wet = (x, z) => { const r = nearRiver(x, z).d, p = pool(x, z); return Math.max(smoothstep(80, 16, r), p ? smoothstep(2.2, 1.1, p[0]) : 0); };
const tint = (x, z, layer, h, c) => {
  const v = 0.9 + 0.2 * vnoise(x / 26, z / 26, SEED + 30), sun = glade(x, z);
  const k = layer === 'grass' ? [lerp(0.72, 1.02, sun), lerp(0.86, 1.02, sun), lerp(0.62, 0.66, sun)] : layer === 'mud' ? [1.24, 0.8, 0.56] : layer === 'dirt' ? [1.08, 0.72, 0.54] : layer === 'sand' ? [0.9, 0.8, 0.66] : layer === 'rock' ? [0.8, 0.86, 0.8] : [0.95, 0.95, 0.88];
  const l = hyp(x - LICK.x, z - LICK.z); const salt = layer !== 'grass' ? smoothstep(24, 9, l) : 0;
  for (let i = 0; i < 3; i++) c[i] *= lerp(k[i] * v, [2.1, 1.95, 1.75][i], salt);
};

export const KAADU = stretch({
  ...SOAKED, id: 'kaadu', name: 'Kaadu', short: 'Kaadu', seed: SEED, res: 1, ground: 'jungle',
  blurb: 'Rainforest: a river, two pools, a salt lick, and the animals whose paths the tracks are.',
  station: { x: CAMP.x, z: CAMP.z, name: 'Kaadu Forest Lodge' }, spawn: { x: CAMP.x + 26, z: CAMP.z + 22, yaw: Math.PI / 2 }, dealer: 'Kaadu Forest Lodge',
  under: { bush: 0.85, fern: 1.05, reed: 0.8, tall: 1.1, broad: 1, palm: 1, brom: 1, vine: 1 }, damp: 1, slick: 0.86, deepMud: 1.35, calm: CALM, trackSoft: 1.7, mudTracks: 0.55, puddles: 16, mudFields: 0.7, looseRocks: 2, rockFields: 0.3, farWoods: 0.95,
  roadside: { ...SOAKED.roadside, markers: 160, gauges: true }, dustiness: 0.12,
  atmosphere: { fog: 0.0011, cover: 0.55 }, air: { fog: 0.0011, cover: 0.55, sun: 0.94, sat: 1.06, fade: 260 },
  baseHeight: kaaduGround, roughOf: () => 0.35, tint, tintRange: 2,
  river: { points: KAADU_RIVER, widthStart: 9, widthEnd: 18, depthStart: 0.7, depthEnd: 1.5, fords: KAADU_FORDS, cut: 2.2, minDrop: 0.004, bank: 0.16, cliffs: true },
  cascades: [{ name: 'the Veil', at: fromVeil(VEIL.face + 1.6, 0), way: [-VEIL.n[0], -VEIL.n[1]], wide: 7.5, from: 26 }],
  deepBogs: [{ soft: 5.6, name: "the Tusker's bath", on: "Tusker's Wallow", near: [-790, 560], r: 26 }, { soft: 3.6, name: 'the Footprints', on: 'Elephant Walk', near: [-250, -600], r: 22 }],
  trails: trailsOf('kaadu', KAADU_ROUTES),
  landmarks: [
    { type: 'station', x: CAMP.x, z: CAMP.z, yaw: 0, sign: 'KAADU FOREST LODGE' }, { type: 'garage', x: CAMP.x - 34, z: CAMP.z - 4, yaw: 0 }, { type: 'cabin', x: CAMP.x + 36, z: CAMP.z - 14, yaw: -0.5 }, { type: 'flag', x: CAMP.x + 14, z: CAMP.z + 9, yaw: 0 },
    { type: 'firetower', name: 'the Watchtower', x: -196, z: -300, yaw: 1.2 }, { type: 'lookout', name: 'Tiger Rock', x: ROCK.x - 12, z: ROCK.z - 8, yaw: 1.2 }, { type: 'cabin', name: 'the East Post', x: 742, z: 356, yaw: -1.7 },
  ],
  beacons: [
    { id: 0, name: 'Elephant Pool', x: -262, z: -330 }, { id: 1, name: 'The White Bank', x: LICK.x - 30, z: LICK.z + 28 }, { id: 2, name: 'Tiger Rock', x: ROCK.x + 8, z: ROCK.z + 14 }, { id: 3, name: 'Bamboo Heart', x: 420, z: 586 },
    { id: 4, name: 'East Hills', x: 846, z: -236 }, { id: 5, name: "Tusker's Wallow", x: -766, z: 640 }, { id: 6, name: 'The Old Fig', x: -2, z: -214 }, { id: 7, name: 'Lower Ford', x: -60, z: 580 }, { id: 8, name: 'The Veil', ...(([x, z]) => ({ x, z }))(fromVeil(7.5, 13)) },
  ],
  races: [
    { id: 'saltrun', kind: 'rally', name: 'Salt Run', desc: 'From the ranger road up to the white bank. If something is on the track, it lives here: wait.',
      trail: 'Salt Lick Track', cps: 5, r: 10, par: { gold: 95, silver: 120, bronze: 165 }, prize: 1.8 },
    { id: 'easthills', kind: 'rally', name: 'East Hills', desc: 'Round the far side of the river and back over the top ford.', trail: 'East Hills Track', cps: 7, r: 10, par: { gold: 310, silver: 365, bronze: 420 }, prize: 2.4 },
    { id: 'wallow', kind: 'rally', name: "Tusker's Wallow", desc: 'Through the old bull\'s bath. He may want it back.', trail: "Tusker's Wallow", cps: 5, r: 10, par: { gold: 180, silver: 235, bronze: 330 }, prize: 3 },
  ],
  modes: { arena: { x: -560, z: 660, yaw: 0 }, hill: { x: ROCK.x + 6, z: ROCK.z + 8, r: 16, name: 'Tiger Rock' }, hillStart: [-738, -534, 1.08], hillPar: { gold: 120, silver: 150, bronze: 195 } },
  // who lives here, and where they find what they need (src/game/wild/Wild.js)
  wild: {
    water: [[-350, -345, 40], [590, 275, 30], [250, -100, 10], [-60, 250, 11], [-110, 500, 12], [330, -300, 9]],
    glade: GLADES.map((g) => g.at), lick: [[LICK.x, LICK.z]], bamboo: [[420, 560], [-100, -730]], shade: [[FIG.x, FIG.z], [-420, -160], [320, 640], [-660, 520], [160, -300], [640, -120], [-150, 420], [520, 420]],
    herds: [
      { kind: 'elephant', at: [-300, -230], name: 'the Pool herd', of: { leader: 1, mother: 2, female: 1, young: 3 } }, { kind: 'elephant', at: [430, 470], name: 'the Bamboo herd', of: { leader: 1, mother: 1, female: 1, young: 2 } }, { kind: 'elephant', at: [-700, 560], name: 'the old Tusker', of: { male: 1 } },
      { kind: 'tiger', at: [-620, -560], name: 'the Rock tigress', of: { mother: 1, young: 2 } }, { kind: 'tiger', at: [600, -420], name: 'the big male', of: { male: 1 } }, { kind: 'leopard', at: [200, 560], name: 'the Bamboo leopard', of: { female: 1 } }, { kind: 'leopard', at: [-160, -470], name: 'the Lick leopard', of: { male: 1 } },
      { kind: 'chital', at: [-380, -270], of: { leader: 1, male: 2, mother: 3, female: 3, young: 3 } }, { kind: 'chital', at: [560, 210], of: { leader: 1, male: 1, mother: 2, female: 3, young: 2 } }, { kind: 'chital', at: [130, 420], of: { leader: 1, male: 1, mother: 2, female: 2, young: 1 } },
      { kind: 'sambar', at: [80, -560], of: { male: 1, mother: 1, female: 1, young: 1 } }, { kind: 'sambar', at: [-690, -600], of: { male: 1, female: 2 } }, { kind: 'gaur', at: [660, -300], of: { leader: 1, male: 1, mother: 2, female: 1, young: 2 } }, { kind: 'gaur', at: [-540, 640], of: { leader: 1, male: 1, mother: 1, young: 1 } },
      { kind: 'boar', at: [-80, 480], of: { leader: 1, mother: 1, female: 1, young: 4 } }, { kind: 'boar', at: [300, -560], of: { male: 1, mother: 1, young: 3 } }, { kind: 'langur', at: [-90, -160], of: { leader: 1, male: 1, mother: 2, female: 2, young: 2 } }, { kind: 'langur', at: [-520, 60], of: { leader: 1, mother: 2, female: 2, young: 2 } },
      { kind: 'peafowl', at: [-300, -400], of: { male: 1, female: 1 } }, { kind: 'peafowl', at: [520, 300], of: { male: 1, female: 1 } }, { kind: 'fowl', at: [-480, 90], of: { male: 1, female: 2, mother: 1, young: 2 } }, { kind: 'fowl', at: [40, -260], of: { male: 1, female: 2 } }, { kind: 'fowl', at: [170, 380], of: { male: 1, female: 2 } },
    ],
  },
  gen: graded([], {
    // (the lodge keeps its own roads out: no mud on them for the first few hundred metres, CALM)
    track: (s, sl, x, z) => (s === SURFACE.RIVERBED || (s === SURFACE.MUD && !(hyp(x - CAMP.x, z - CAMP.z) < CALM)) ? s : SURFACE.DIRT),
    plain: (x, z) => glade(x, z) > 0.2, noField: (x, z) => hyp(x - CAMP.x, z - CAMP.z) < 130 || !!pool(x, z),
    fine(x, z, h) {
      h = bluff(x, z, h);
      // (roots and hummocks under the trees; footprints as big as a washing-up bowl round the pools and the salt)
      const p = pool(x, z), foot = Math.max(p ? smoothstep(0.95, 1.1, p[0]) * smoothstep(2.0, 1.5, p[0]) : 0, smoothstep(30, 16, hyp(x - LICK.x, z - LICK.z)));
      return h + 0.16 * fbm(x / 5, z / 5, 2, SEED + 40) * (1 - glade(x, z)) - 0.16 * foot * smoothstep(0.6, 0.8, vnoise(x / 1.9, z / 1.9, SEED + 41));
    },
    water({ setWater, waterRes, H, N, origin, res, cellOf, riverLvl }) {
      // (the Veil's pool, open to the river: dug where the water comes down, shelving up to the shingle round it)
      { const level = riverLvl(cellOf(VEIL.x, VEIL.z)), [mx, mz] = fromVeil(12, 0); for (let x = mx - 15; x <= mx + 15; x += res) for (let z = mz - 15; z <= mz + 15; z += res) { const e = basin(x, z); if (e < 1.25 && veil(x, z)[0] < 23.3) { const i = Math.round((z - origin) / res) * N + Math.round((x - origin) / res); H[i] = Math.min(H[i], level - 0.88 + 1.03 * smoothstep(0.3, 1.15, e)); } } for (let x = mx - 15; x <= mx + 15; x += waterRes) for (let z = mz - 15; z <= mz + 15; z += waterRes) if (basin(x, z) < 1.12 && veil(x, z)[0] < 24) setWater(x, z, level); }
      POOLS.forEach((p, i) => { for (let x = p.x - 90; x <= p.x + 90; x += waterRes) for (let z = p.z - 90; z <= p.z + 90; z += waterRes) if (p(x, z) < 1.8) setWater(x, z, POOL_Y[i] - 0.1); });
    },
    surface(x, z, h, sl, s, idx, ctx) {
      const p = pool(x, z);
      if (p && p[0] < 1.5 + 0.4 * (vnoise(x / 6, z / 6, SEED + 42) - 0.5)) return SURFACE.MUD;
      if (hyp(x - LICK.x, z - LICK.z) < 25) return SURFACE.DIRT;
      if (s === SURFACE.RIVERBED || s === SURFACE.MUD) return s;
      if (s === SURFACE.SAND && nearRiver(x, z).d < 26) return s;
      if (sl > 0.8) return SURFACE.ROCK; if (basin(x, z) < 1.25 && veil(x, z)[0] < 24) return SURFACE.RIVERBED;
      return churned(ctx, idx, x, z, sl, s === SURFACE.SAND ? SURFACE.GRASS : s, SEED);
    },
    boulders(ctx, add) { const R = rng(SEED + 99); for (let i = 0; i < 34; i++) { const a = R() * 6.28, d = 1.02 + 0.3 * R(), [x, z] = i < 20 ? fromVeil(12 + Math.cos(a) * 9.5 * d, Math.sin(a) * 9 * d) : fromVeil(18.5 + 2 * R(), (R() - 0.5) * 34); if (veil(x, z)[0] > 7.5) add(x, z, i < 20 ? 0.4 + 0.95 * R() ** 1.6 : 0.6 + 1.0 * R()); }
      for (let i = 0; i < 26; i++) { const a = R() * 6.28, d = 14 + 46 * R(), x = ROCK.x + Math.cos(a) * d, z = ROCK.z + Math.sin(a) * d, c = ctx.cellOf(x, z); if (ctx.trailD(c) > ctx.trailW(c) + 2) add(x, z, 0.8 + 2.4 * R() * R(), 0.35); } },
    trees(ctx) {
      jungle(ctx, {
        step: 5.7, near: 1.7,
        density(x, z, s) {
          if (s === SURFACE.ROCK || s === SURFACE.RIVERBED || hyp(x - CAMP.x, z - CAMP.z) < 58 || hyp(x - LICK.x, z - LICK.z) < 30 || nearRiver(x, z).d < 13) return 0;
          const p = pool(x, z); if (p && p[0] < 1.5) return 0; const [u, v] = veil(x, z); if (u > -4 && u < 60 && Math.abs(v) < (u < 25 ? 13 : 6.5)) return 0;
          return (0.42 + 0.36 * smoothstep(-0.25, 0.2, fbm(x / 120, z / 120, 2, SEED + 46))) * (1 - 0.965 * glade(x, z));
        },
        kind(pick, x, z) { const b = bamboo(x, z), w = wet(x, z); if (pick < 0.86 * b) return TROPIC.bamboo; return pick < 0.38 ? TROPIC.giant : pick < 0.74 - 0.2 * w ? TROPIC.mango : pick < 0.84 ? TROPIC.bamboo : pick < 0.965 ? TROPIC.banana : 6; },
      });
      winchTrunks(ctx);
      // (palms and bananas that lean in over the Veil's pool)
      for (const [u, v, k, h, r] of [[9.5, -14.5, 0, 13, 0.17], [14, 15.5, 0, 11, 0.17], [6.5, 14, 4, 3.6, 0.14], [17.5, -14.5, 4, 4.2, 0.14], [25.5, -9.5, 4, 3.8, 0.14], [26.5, 10, 0, 12, 0.17]]) { const [x, z] = fromVeil(u, v), T = ctx.trees; T.x.push(x); T.y.push(ctx.hAt(x, z) - 0.1); T.z.push(z); T.h.push(h); T.r.push(r); T.type.push(k); }
    },
  }),
});

/** Kaadu as the lobby and the rooms know it. */
export const KAADU_REGIONS = [{ id: 'kaadu', map: KAADU, at: KAADU_AT }];
export const KAADU_DEF = {
  id: 'kaadu_forest', name: 'Kaadu', short: 'Kaadu', level: 'Wild', soaked: { wet: 0.3, pond: 0.25 },
  blurb: 'Rainforest, and somebody\'s home. Elephants, tigers, leopards, deer, gaur, boar, langurs and peafowl live here, each with a mind of its own: they eat, drink, rest, hunt, raise their young, and cross the track when they decide to.',
  note: 'They were here first. Stop the truck and wait, and a herd will cross in front of you; rev or sound the horn at a mother and she will tell you once. Come near one, quietly, and you can read what it is thinking.',
  tagline: 'The tracks were theirs first, and they still use them.',
  start: 'kaadu', dealer: KAADU.dealer, atmosphere: KAADU.atmosphere,
  races: [],
};
