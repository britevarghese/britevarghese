// Frostline (world/maps/frost.js), north: Whitehorn. The mountain over Glass Lake: a road that has to be dug out every
// week, a glacier down its west side, and slopes that let go.
//
//   Whitehorn Pass   up from the lake in long bends, walls of ploughed snow either side, to the hut and over the col
//   Glacier Road     on to the ice and up it: blue, bare and seamed
//   Crevasse Field   across it: the ice open in slots a wheel fits, and some a truck does
//   Avalanche Alley  under the east face: over what came down last night
//   Summit Ridge     the crest, scoured to rock and glaze, the snow blown out into nothing beside it
//   Blue Wall        the glacier's own front, straight up
//   Powder Bowl      the open slopes round the west. Float or walk
import { SURFACE } from '../../physics/Surfaces.js';
import { graded } from './seams.js';
import { rng } from '../Noise.js';
import { stretch, trailsOf } from './country.js';
import { ROADS } from './countryRoads.js';
import { NORTH, trodden, drifted, drift, ploughed, taiga, oval, nearTo, rim, track, climb, clamp, lerp, smoothstep, fbm, ridged, rounded, vnoise, hyp } from './snowland.js';

const SEED = 10240;
export const WHITEHORN_AT = [0, -2048];
const HUT = { x: 180, z: 150 }, TOP = { x: 40, z: -420 }, SECOND = { x: 470, z: -300 };
/** The glacier's middle line, from the ice under the summit down to its front; how wide it is there. */
const ICE = rounded([[-150, -380], [-250, -270], [-330, -130], [-380, 40], [-370, 210], [-330, 350]], 3), nearIce = nearTo(ICE, 260);
const ICE_LEN = ICE.reduce((a, p, i) => (i ? a + hyp(p[0] - ICE[i - 1][0], p[1] - ICE[i - 1][1]) : 0), 0);
const wide = (s) => lerp(105, 150, smoothstep(0, 300, s)) * (1 - 0.35 * smoothstep(ICE_LEN - 160, ICE_LEN, s));
/** The two chutes on the east face, and what has come down them. */
const CHUTES = [rounded([[330, -330], [430, -190], [500, -60], [560, 60], [600, 170]], 2), rounded([[540, -330], [640, -180], [690, -40], [700, 90]], 2)].map((l) => nearTo(l, 90));
const fan = (x, z) => { let k = 0; for (const c of CHUTES) { const q = c(x, z); if (q.d < 90) k = Math.max(k, smoothstep(60 + 0.06 * q.s, 20, q.d) * smoothstep(150, 300, q.s)); } return k; };

// (the moraine the ice has pushed up against its east side: the one way off the glacier there but over a wall of it)
const nearMoraine = nearTo([[-272, 0], [-226, -20], [-150, -30], [-112, -20]], 44);

export const whitehornGround = (x, z) => {
  const wx = x + 80 * fbm(x / 430, z / 430, 2, SEED + 1), wz = z + 80 * fbm(x / 430 + 2.9, z / 430 - 6.2, 2, SEED + 2);
  let h = 96 + 74 * smoothstep(1024, 250, z) + 12 * fbm(wx / 270, wz / 270, 3, SEED + 3) + 26 * ridged(wx / 440, wz / 440, 2, SEED + 4) * smoothstep(800, 200, z);
  const peak = (p, r, t) => t * Math.pow(smoothstep(r, 0, hyp(x - p.x, z - p.z) * (1 + 0.2 * fbm(x / 170, z / 170, 2, SEED + 5))), 1.12) * (0.88 + 0.2 * ridged(x / 200, z / 200, 2, SEED + 6));
  h += peak(TOP, 640, 205) + peak(SECOND, 470, 130);
  h += rim(x, z, { west: 110, east: 120, north: 140 }) * (0.7 + 0.5 * ridged(x / 210, z / 210, 3, SEED + 7));
  const g = nearIce(x, z);
  if (g.d < 260) {
    // (the glacier: a tongue of ice lying in its own valley, its back round, its front a wall)
    const w = wide(g.s), bed = lerp(292, 176, clamp(g.s / ICE_LEN, 0, 1)), ice = bed + 15 * (1 - (g.d / w) ** 2) * smoothstep(ICE_LEN + 2, ICE_LEN - 46, g.s);
    h = lerp(h, Math.min(h, bed + 0.25 * Math.max(0, g.d - w)), smoothstep(w + 100, w + 12, g.d));
    if (g.d < w) h = lerp(h, ice, smoothstep(w, w - 22, g.d));
  }
  const m = nearMoraine(x, z); if (m.d < 44) h = lerp(lerp(240, 233, clamp(m.s / 170, 0, 1)), h, smoothstep(7, 40, m.d + 5 * fbm(x / 26, z / 26, 2, SEED + 12)));
  for (const [p, y] of [[HUT, 192], [TOP, 384], [SECOND, 344]]) { const d = hyp(x - p.x, z - p.z); if (d < 95) h = lerp(h, y, smoothstep(95, 34, d)); }
  return h;
};

export const WHITEHORN_ROUTES = {
  'Whitehorn Pass': track([[260, 1024], [330, 860], [200, 720], [330, 590], [160, 470], [300, 340], [HUT.x + 6, HUT.z + 34], [330, 74], [540, 20], [690, -60], [760, -200], [820, -420]], { bank: 0.85, width: 2.8, routeGrade: 0.12, cut: 6, grade: 0.16, shoulder: 3.5, wander: 2, extend: [8, 0] }),
  'Glacier Road': track([[160, 470, 'Whitehorn Pass'], [-40, 450], [-200, 430], [-330, 330], [-372, 190], [-378, 40], [-330, -120], [-256, -262], [-170, -356]], { bank: 0.45, width: 3.4, wander: 2, routeGrade: 0.19, grade: 0.13, cut: 10, shoulder: 10 }),
  'Blue Wall': climb([[-300, 470], [-318, 410], [-330, 362], [-350, 300], [-372, 190, 'Glacier Road']], { width: 2.8, natural: false, grade: 0.3, cut: 9, shoulder: 9, smooth: 6 }),
  'Wall Foot Track': track([[-200, 430, 'Glacier Road'], [-240, 500], [-300, 470]], { bank: 0.22, wander: 2 }),
  'Crevasse Field': climb([[-378, 40, 'Glacier Road'], [-330, 14], [-280, 2], [-226, -20], [-150, -30], [-60, 0]], { width: 2.4, natural: false, grade: 0.3, cut: 6, shoulder: 6, smooth: 4 }),
  'Hut Track': track([[-60, 0, 'Crevasse Field'], [-30, 110], [70, 175], [HUT.x + 6, HUT.z + 34, 'Whitehorn Pass']], { bank: 0.22, wander: 0, routeGrade: 0.2, grade: 0.22, cut: 4 }),
  'Summit Ridge': track([[540, 20, 'Whitehorn Pass'], [SECOND.x + 10, SECOND.z + 8], [340, -396], [180, -430], [TOP.x + 8, TOP.z + 4]], { bank: 0.2, width: 2.3, wander: 1, routeGrade: 0.21, grade: 0.27, cut: 5 }),
  'Summit Drop': track([[TOP.x + 8, TOP.z + 4], [-170, -356, 'Glacier Road']], { width: 2.6, wander: 1, routeGrade: 0.27, grade: 0.32, cut: 5, bank: 0.3 }),
  'Avalanche Alley': track([[760, -200, 'Whitehorn Pass'], [710, -60], [640, 60], [590, 180], [620, 330], [520, 460], [330, 590, 'Whitehorn Pass']], { bank: 0.22, width: 2.2, wander: 4, routeGrade: 0.25 }),
  'Powder Bowl': track([[-200, 430, 'Glacier Road'], [-420, 560], [-620, 520], [-720, 330], [-640, 190], [-520, 190], [-398, 216, 'Glacier Road']], { width: 2, wander: 6, routeGrade: 0.24 }),
  'Forest Loop': track([[200, 720, 'Whitehorn Pass'], [20, 800], [-190, 780], [-380, 700], [-420, 560, 'Powder Bowl']], { bank: 0.22, wander: 4 }),
};

const onIce = (x, z) => { const g = nearIce(x, z); return g.d < wide(g.s) - 6 && g.s > 6 ? g : null; };
/** The crevasses: slots across the glacier where it bends and steepens, bowed downhill, closing towards its sides, and
 * bridged by old snow where the road goes over. */
const nearRoad = nearTo(rounded(ROADS.whitehorn?.['Glacier Road'] || [[0, 9999], [1, 9999]], 1), 16);
const slot = (x, z) => {
  const g = onIce(x, z);
  if (!g || nearRoad(x, z).d < 9) return 0;
  const w = wide(g.s), s = g.s + 0.0016 * g.d * g.d + 9 * fbm(x / 40, z / 40, 2, SEED + 20), k = Math.round(s / 27), off = Math.abs(s - k * 27), here = vnoise(k * 3.7, 0.5, SEED + 21);
  if (here < 0.42) return 0;
  const half = (0.35 + 1.15 * (here - 0.42)) * smoothstep(w * 0.85, w * 0.4, g.d + 26 * vnoise(k * 1.9, g.d / 26, SEED + 22));
  return half > 0.12 ? smoothstep(half + 0.45, half * 0.7, off) * Math.min(1, half * 2) : 0;
};
const powder = drifted(whitehornGround, SEED, { low: 1.3, high: 7.5 });
const tint = (x, z, layer, h, c) => {
  const v = 0.94 + 0.1 * vnoise(x / 24, z / 24, SEED + 30);
  // (a glacier's ice is bluer than a lake's, and paler; its old snow grey with grit)
  const k = layer === 'ice' ? (onIce(x, z) ? [1.15, 1.6, 2.1] : [1.2, 1.25, 1.3]) : layer === 'rock' ? [0.92, 0.95, 1] : [1, 1, 1.01];
  const d = layer === 'snow' && fan(x, z) > 0.4 ? 0.9 : 1;
  for (let i = 0; i < 3; i++) c[i] *= k[i] * v * d;
};

export const WHITEHORN = stretch({
  ...NORTH, id: 'whitehorn', name: 'Whitehorn', short: 'Whitehorn', seed: SEED,
  blurb: 'A snowbound mountain: a pass between ploughed walls, a glacier full of crevasses, slopes of untouched powder.',
  station: { x: HUT.x, z: HUT.z, name: 'Whitehorn Hut' }, spawn: { x: HUT.x + 14, z: HUT.z + 26, yaw: Math.PI / 2 }, dealer: 'Whitehorn Hut',
  baseHeight: whitehornGround, roughOf: (h) => clamp((h - 90) / 220, 0.2, 0.9), tint, tintRange: 2.4, tors: 5, talus: 0.6,
  powder: (x, z) => (onIce(x, z) ? 1.3 : Math.max(powder(x, z), 5 * fan(x, z))), unbroken: ['Powder Bowl'],
  iceBlocks: (x, z) => !!onIce(x, z),
  trails: trailsOf('whitehorn', WHITEHORN_ROUTES),
  landmarks: [
    { type: 'station', x: HUT.x, z: HUT.z, yaw: 0, sign: 'WHITEHORN HUT' }, { type: 'garage', x: HUT.x - 28, z: HUT.z + 2, yaw: 0 }, { type: 'cabin', x: HUT.x + 34, z: HUT.z - 14, yaw: -0.6 },
    { type: 'flag', x: HUT.x + 14, z: HUT.z + 8, yaw: 0 }, { type: 'logs', x: HUT.x - 50, z: HUT.z + 14, yaw: 0.8 },
    { type: 'mast', name: 'Whitehorn Top', x: TOP.x - 8, z: TOP.z - 12, yaw: 0.4 }, { type: 'lookout', name: 'East Horn', x: SECOND.x + 2, z: SECOND.z - 16, yaw: 2.4 }, { type: 'lookout', name: 'the Head of the Pass', x: 849, z: -426, yaw: 0.7 },
  ],
  beacons: [
    { id: 0, name: 'Whitehorn Top', x: TOP.x + 4, z: TOP.z + 6 }, { id: 1, name: 'East Horn', x: SECOND.x + 6, z: SECOND.z + 6 }, { id: 2, name: 'Blue Wall', x: -332, z: 354 }, { id: 3, name: 'Mid Glacier', x: -376, z: 60 },
    { id: 4, name: 'Avalanche Alley', x: 600, z: 160 }, { id: 5, name: 'Powder Bowl', x: -700, z: 240 }, { id: 6, name: 'The Col', x: 760, z: -204 }, { id: 7, name: 'Forest Loop', x: -190, z: 776 },
  ],
  races: [
    { id: 'whitehornpass', kind: 'rally', name: 'Whitehorn Pass', desc: 'From the trees to the hut between the snow walls. Every bend is polished.',
      trail: 'Whitehorn Pass', from: [330, 860], to: [186, 184], cps: 6, r: 10, par: { gold: 220, silver: 260, bronze: 305 }, prize: 2 },
    { id: 'glacierrun', kind: 'rally', name: 'Glacier Run', desc: 'Off the pass, on to the ice, and up it to the foot of the summit.',
      trail: 'Glacier Road', cps: 6, r: 11, par: { gold: 170, silver: 215, bronze: 290 }, prize: 3 },
    { id: 'powderbowl', kind: 'rally', name: 'Powder Bowl', desc: 'Round the west slopes in snow to the bonnet. Let the tyres right down before you start.',
      trail: 'Powder Bowl', cps: 6, r: 11, par: { gold: 260, silver: 310, bronze: 420 }, prize: 3.4 },
  ],
  modes: { arena: { x: 40, z: 640, yaw: 0 }, hill: { x: TOP.x + 2, z: TOP.z + 4, r: 16, name: 'Whitehorn Top' }, hillStart: [134, -462, -2.05] },
  gen: graded([], {
    // (on the glacier old snow driven hard over the ice, and the ice itself coming through in long patches)
    track: (s, sl, x, z) => (x !== undefined && onIce(x, z) ? trodden(SEED, 0.56)(SURFACE.SNOW, sl, x, z) : trodden(SEED, 0.27)(s, sl, x, z)),
    plain: (x, z) => !!onIce(x, z) || fan(x, z) > 0.2,
    noField: (x, z) => nearIce(x, z).d < 200 || fan(x, z) > 0,
    fine(x, z, h) {
      const k = slot(x, z);
      if (k > 0) h -= 1.15 * k;
      const g = onIce(x, z);
      h += g ? 0.3 * ridged(x / 13, z / 13, 2, SEED + 40) - 0.15 : drift(x, z, SEED) * ploughed(x, z, [HUT.x + 14, HUT.z + 26]);
      const f = fan(x, z);
      if (f > 0) h += f * (1.4 * ridged(x / 8, z / 8, 2, SEED + 41) + 0.6 * vnoise(x / 2.6, z / 2.6, SEED + 42) - 0.3);
      return h;
    },
    surface(x, z, h, sl, s) {
      const g = onIce(x, z);
      if (g) return slot(x, z) > 0.2 || sl > 0.45 || fbm(x / 34, z / 34, 2, SEED + 43) < 0.1 ? SURFACE.ICE : SURFACE.SNOW;
      // (the crest of the ridge blown bare; the steepest of the faces)
      const top = Math.min(hyp(x - TOP.x, z - TOP.z), hyp(x - SECOND.x, z - SECOND.z));
      if (sl > 0.92 || (s === SURFACE.ROCK && sl > 0.72)) return SURFACE.ROCK;
      return top < 150 && fbm(x / 24, z / 24, 2, SEED + 44) > 0.2 ? (sl > 0.3 ? SURFACE.ROCK : SURFACE.GRAVEL) : SURFACE.SNOW;
    },
    boulders(ctx, add) {
      // (blocks of old snow and stone in the slides)
      const { cellOf, trailD, trailW } = ctx, R = rng(SEED + 99);
      for (let i = 0; i < 900; i++) {
        const x = 330 + 440 * R(), z = -150 + 420 * R(), c = cellOf(x, z);
        if (fan(x, z) < 0.35) continue;
        if (trailD(c) < trailW(c) + 0.8) { if (R() < 0.3) add(x, z, 0.16 + 0.16 * R(), 0.45); } else add(x, z, 0.25 + 1.0 * R() * R(), 0.35);
      }
    },
    trees(ctx) {
      taiga(ctx, (x, z, s, h) => {
        if (hyp(x - HUT.x, z - HUT.z) < 60 || nearIce(x, z).d < 190 || fan(x, z) > 0.05 || s === SURFACE.ROCK) return 0;
        const bowl = smoothstep(-440, -520, x) * smoothstep(20, 90, z) * smoothstep(620, 520, z);
        return (0.08 + 0.58 * smoothstep(-0.2, 0.15, fbm(x / 170, z / 170, 2, SEED + 46))) * smoothstep(262, 205, h) * (1 - 0.95 * bowl);
      });
    },
    walls: { logs: (L, wall) => wall(L, -4.2, 0, 4.2, 0, 1.0) },
  }),
});
