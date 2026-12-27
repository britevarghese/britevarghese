// Cinderback: a volcano that has not finished. One map: a cone of loose black ash with a lake of lava in the top of it, a
// river of the same running out through its broken side, and everything round it that came out before.
//
//   Station Road     in over the black sand to the hut
//   Black Sands      east along the foot, wind-rippled ash: easy, if the speed is kept up
//   The Spiral       round the cone and up it, a shelf bulldozed in the ash: it runs away downhill under the tyres
//   Rim Road         round the edge of the crater. Lava one side, four hundred feet of ash the other
//   Ash Slide        straight down off the rim. It cannot be driven up; it can hardly be driven down
//   The Clinkers     through the old flow: broken lava, every edge of it new
//   The Rift         along the floor of the crack the ground opened in
//   North Road       round the back, over the little cones
//   Steam Valley     hot pools, mud that boils, yellow stone: keep to the white
//   The Roof         across the lava, where it has skinned over. It has held so far
//
// How it drives: ash lies as steep as it can and no steeper, and moves when it is touched (map.runs, world/World.js
// runAt): on a slope a truck is carried down it as it drives along it, so steer above where you mean to go. Deep it digs
// like sand (map.powder). Clinker has the grip of a rasp and the edges of one. The lava (map.lava) is seconds, not minutes.
import { SURFACE } from '../../physics/Surfaces.js';
import { graded } from './seams.js';
import { rng } from '../Noise.js';
import { spline } from '../WorldGen.js';
import { stretch, trailsOf } from './country.js';
import { WILD, oval, nearTo, rim, track, climb, clamp, lerp, smoothstep, fbm, ridged, rounded, vnoise, hyp } from './wildland.js';

const SEED = 50710;
export const CINDER_AT = [0, 0];
const HUT = { x: -560, z: 640 }, CONE = { x: 110, z: -230 }, RIM = 128, TOP = 418, LAKE_Y = 350;
/** The lava: the lake in the crater, and the channel it runs out by, down the east side and away south. */
export const LAVA = { lakes: [{ x: CONE.x, z: CONE.z, r: 76, y: LAKE_Y }], roofs: [[604, 158, 9]], channels: [{ width: 13, points: [[166, -228], [236, -222], [330, -196], [430, -120], [520, -10], [590, 130], [660, 280], [770, 400], [900, 500], [1060, 590]] }] };
const FLOW = spline(LAVA.channels[0].points, 6), nearFlow = nearTo(FLOW, 200);
/** The roof: where the channel has skinned over, and a track goes across. */
export const ROOF = [604, 158];
const CONES = [{ x: -470, z: -330, r: 175, h: 82 }, { x: 20, z: 396, r: 112, h: 46 }, { x: 560, z: -640, r: 150, h: 70 }, { x: 300, z: 560, r: 105, h: 40 }];
const RIFT = rounded([[-330, 540], [-200, 510], [-60, 570], [90, 545], [190, 640], [300, 660], [410, 620]], 2), nearRift = nearTo(RIFT, 60);
const CLINK = { x: -560, z: 40, rx: 250, rz: 290, rot: 0.3 }, inClink = oval(CLINK, 0.35);
/** The hot ground: the pools ([x, z, r, how deep]) and the pale crust they have laid round them. */
const HOT = { x: 676, z: -372, rx: 150, rz: 104, rot: -0.3 }, inHot = oval(HOT, 0.35);
export const POOLS = [[640, -410, 22, 1.6], [712, -352, 15, 1.3], [608, -346, 11, 1.0], [742, -420, 12, 1.1], [668, -306, 9, 0.8]].map(([x, z, r, d]) => ({ x, z, r, d, y: 0 }));

/** The cone: straight ash as steep as it lies from the rim down, easing out into its skirts; the bowl in the top of it. */
const cone = (x, z) => {
  const dx = x - CONE.x, dz = z - CONE.z, r = hyp(dx, dz), a = Math.atan2(dz, dx), gul = ridged(a * 5.2, r / 420, 3, SEED + 3) - 0.45, wide = 1 + 0.05 * Math.sin(a * 2 + 1) + 0.03 * Math.sin(a * 5);
  const q = r / wide, out = q < 400 ? TOP - 0.62 * (q - RIM) : TOP - 0.62 * (400 - RIM) - 195 * (1 - Math.exp(-0.62 * (q - 400) / 195));
  if (q < RIM) return Math.max(LAKE_Y - 3, TOP - 1.35 * (RIM - q)) + 2 * fbm(x / 16, z / 16, 2, SEED + 4) * smoothstep(66, 90, q);
  return out + gul * 7.5 * smoothstep(0.1, 0.32, Math.abs(a - 1.92)) * smoothstep(RIM + 10, RIM + 120, q) * smoothstep(760, 420, q);
};
const land = (x, z) => {
  let h = 56 + 10 * fbm(x / 330, z / 330, 2, SEED + 5) + 3 * fbm(x / 80, z / 80, 2, SEED + 6);
  const c = cone(x, z); h = Math.max(h, 0) + Math.max(0, c - 52);
  for (const m of CONES) { const d = hyp(x - m.x, z - m.z) * (1 + 0.1 * fbm(x / 60, z / 60, 2, SEED + 7)), top = m.r * 0.3; if (d < m.r * 1.5) h += d < top ? m.h * (0.62 + 0.38 * (d / top) ** 2) : m.h * Math.max(0, 1 - (d - top) / (m.r - top)) ** 1.25; }
  h += rim(x, z, { west: 80, north: 96, east: 40 }, 830) * (0.6 + 0.7 * ridged(x / 230, z / 230, 3, SEED + 8));
  return h;
};
POOLS.forEach((p) => { let y = 1e9; for (let a = 0; a < 12; a++) y = Math.min(y, land(p.x + Math.cos(a * 0.524) * p.r * 1.1, p.z + Math.sin(a * 0.524) * p.r * 1.1)); p.y = y - 0.35; });
export const cinderGround = (x, z) => {
  let h = land(x, z);
  // the breach: the crater's east wall gone where the lava went through it
  const f = nearFlow(x, z), fx = x - CONE.x;
  if (f.d < 200) {
    // (the field it has laid, higher than the ground it covered; its channel between its levees, falling all the way)
    const drop = f.s < 90 ? LAKE_Y - 0.12 * f.s : 0, run = f.s, bed = lerp(drop || LAKE_Y - 11 - 0.42 * (run - 90), Math.max(52, land(x, z) + 1), smoothstep(150, 560, run));
    const old = smoothstep(150, 70, f.d + 30 * fbm(x / 40, z / 40, 2, SEED + 9)) * smoothstep(130, 330, run) * (4 + 3 * ridged(x / 26, z / 26, 2, SEED + 10));
    h += old;
    const roof = smoothstep(6, 13, hyp(x - ROOF[0], z - ROOF[1])), lev = 2.6 * smoothstep(17, 11, f.d) * smoothstep(5.5, 9, f.d) * roof;
    if (run < 560 && fx > 0) h = lerp(h, Math.min(h, bed + 0.75 * Math.max(0, f.d - 12)), smoothstep(560, 300, run));
    h = lerp(h, (run < 200 ? Math.min(h, bed) : h - 3.2 * roof), smoothstep(9.5, 5.5, f.d)) + lev;
  }
  const c = inClink(x, z); if (c < 1.25) h += smoothstep(1.2, 0.86, c) * (4.5 + 5.5 * ridged(x / 38, z / 38, 3, SEED + 11));
  const g = nearRift(x, z); if (g.d < 60) { const deep = 13 * Math.sin(Math.PI * clamp(g.s / 860, 0, 1)) ** 0.45, half = 5.5 + 3 * vnoise(g.s / 30, 0.3, SEED + 12); h -= deep * smoothstep(half + 6, half, g.d + 1.6 * fbm(x / 9, z / 9, 2, SEED + 13)); }
  const o = inHot(x, z); if (o < 2.1) h = lerp(h, land(HOT.x, HOT.z) + 0.5 * (h - land(HOT.x, HOT.z)), smoothstep(2.1, 0.8, o));
  for (const p of POOLS) { const d = hyp(x - p.x, z - p.z) * (1 + 0.16 * fbm(x / 7, z / 7, 2, SEED + 14)); if (d < p.r + 16) h = lerp(p.y - p.d * smoothstep(p.r, p.r * 0.35, d) + 0.35 * smoothstep(p.r - 1, p.r + 1.4, d), h, smoothstep(p.r + 2, p.r + 16, d)); }
  const q = hyp(x - HUT.x, z - HUT.z); return q < 140 ? lerp(h, 60, smoothstep(140, 50, q)) : h;
};

const round = (a0, a1, r, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [CONE.x + Math.cos(a) * r, CONE.z + Math.sin(a) * r].map((v) => Math.round(v * 10) / 10); });
/** Up the cone on a shelf: from r0 at a0 (degrees, clockwise from east as the map lies) to r1 at a1, climbing evenly. */
const spiral = (a0, r0, a1, r1, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = (a0 + (a1 - a0) * t) * Math.PI / 180, r = lerp(r0, r1, t); return [CONE.x + Math.cos(a) * r, CONE.z + Math.sin(a) * r].map((v) => Math.round(v * 10) / 10); });
// (round Little Sister and up, as steep all the way: at each turn of it, as far out as the ground is at the height the road should have reached)
const SISTER = [...Array.from({ length: 33 }, (_, i) => { const t = i / 32, a = -1.75 - t * 2 * Math.PI * 1.35, y = lerp(133, 249, t); let r = 196; while (r > 56 && cinderGround(CONES[0].x + Math.cos(a) * r, CONES[0].z + Math.sin(a) * r) < y) r -= 1.5; return [r, a]; }), [54, 1.6], [54, 0.9], [55, 0.2], [62, -0.5]].map(([r, a]) => [CONES[0].x + Math.cos(a) * r, CONES[0].z + Math.sin(a) * r].map((v) => Math.round(v)));
export const CINDER_ROUTES = {
  'Station Road': track([[-600, 1024], [-590, 880], [-520, 760], [HUT.x + 6, HUT.z + 34]], { width: 2.8, routeGrade: 0.12, extend: [8, 0] }),
  'Black Sands': track([[HUT.x + 6, HUT.z + 34, 'Station Road'], [-380, 700], [-120, 720], [120, 780], [360, 720], [520, 560], [560, 380], [540, 230]], { width: 2.6, routeGrade: 0.16, wander: 5 }),
  'The Spiral': climb([[HUT.x + 6, HUT.z + 34, 'Station Road'], [HUT.x + 46, HUT.z + 14], [-450, 560], [-370, 450], [-240, 395], [-130, 345], ...spiral(112, 540, 318, 134).slice(1)], { width: 2.4, natural: false, grade: 0.24, cut: 14, shoulder: 5, smooth: 8 }),
  'Rim Road': climb([...round(318, 24, RIM + 2, 2).slice(0, 1), ...round(318, 48, RIM + 2, 24)], { width: 2.2, natural: false, grade: 0.26, cut: 6, shoulder: 2.4, smooth: 5 }),
  'Ash Slide': climb([...round(110, 110, RIM + 3, 1).slice(0, 1), ...[190, 260, 330, 400, 470].map((r) => round(110, 110, r, 1)[0]), [-170, 330], [-250, 320], [-317, 325, 'The Spiral']], { width: 4, smooth: 3 }),
  'The Clinkers': track([[-385, 420, 'The Spiral'], [-440, 280], [-520, 170], [-600, 60], [-560, -80], [-640, -200]], { width: 2, routeGrade: 0.26, wander: 5 }),
  'The Rift': climb([[-450, 560, 'The Spiral'], [-380, 556], ...RIFT.slice(1, -1), [450, 612], [484, 600, 'Black Sands']], { width: 2, natural: false, grade: 0.34, cut: 6, smooth: 4 }),
  'North Road': track([[-640, -200, 'The Clinkers'], [-660, -420], [-470, -560], [-250, -640], [0, -700], [260, -700], [400, -620], [450, -520], [540, -470]], { width: 2.3, routeGrade: 0.18, wander: 4 }),
  'Steam Valley': track([[540, -470, 'North Road'], [600, -450], [676, -444], [690, -384], [652, -346], [690, -310], [740, -250], [730, -60], [710, 90], [648, 137]], { width: 2.2, routeGrade: 0.2, wander: 2 }),
  'The Roof': climb([[648, 137, 'Steam Valley'], [622, 149], [604, 158], [586, 167], [540, 230, 'Black Sands']], { width: 2.6, natural: false, grade: 0.3, cut: 4, smooth: 3 }),
  // (round the little cone and up, on to its rim, along it, and straight off the far side)
  'Little Sister': climb([[-481, -546, 'North Road'], ...SISTER, [-326, -452], [-284, -545], [-262, -596], [-226, -628], [-190, -652, 'North Road']], { width: 2.2, natural: false, grade: 0.5, cut: 5, shoulder: 3, smooth: 6 }),
};

/** How loose the ash lies: knee-deep in the lee of the wind and at the foot of the cone, blown thin on its shoulders. */
const powder = (x, z) => 1.25 + 1.5 * smoothstep(0.4, 0.75, vnoise(x / 42, z / 42, SEED + 60)) + 0.7 * smoothstep(470, 380, hyp(x - CONE.x, z - CONE.z));
const moss = (x, z) => smoothstep(0.04, 0.26, fbm(x / 130, z / 130, 3, SEED + 61)) * smoothstep(560, 760, hyp(x - CONE.x, z - CONE.z)) * smoothstep(60, 110, nearFlow(x, z).d > 1e8 ? 200 : nearFlow(x, z).d);
const tint = (x, z, layer, h, c) => {
  const v = 0.86 + 0.28 * vnoise(x / 22, z / 22, SEED + 30), r = hyp(x - CONE.x, z - CONE.z), red = smoothstep(210, 130, r) * (0.55 + 0.45 * vnoise(x / 17, z / 17, SEED + 31)) + CONES.reduce((k, m) => Math.max(k, smoothstep(m.r * 0.75, m.r * 0.3, hyp(x - m.x, z - m.z)) * 0.8), 0);
  // (moss on ash: a dark olive, thin and black between its cushions; lit as a meadow is it lay on the black land in lime-green pools)
  const cushion = layer === 'grass' ? 0.55 + 0.75 * vnoise(x / 6.5, z / 6.5, SEED + 62) * (0.6 + 0.8 * vnoise(x / 31, z / 31, SEED + 63)) : 1;
  let k = layer === 'grass' ? [0.32 * cushion, 0.33 * cushion, 0.22 * cushion] : layer === 'sand' ? [1, 0.98, 0.98] : [1, 0.97, 0.95];
  // (round the vents the ash is burnt red; on the hot ground the stone is bleached, and yellow with sulphur, and rust)
  if (layer !== 'grass') k = k.map((q, i) => lerp(q, q * [2.6, 1.25, 0.95][i], clamp(red, 0, 1)));
  const o = inHot(x, z); if (o < 1.3) {
    const t = smoothstep(1.25, 0.8, o + 0.25 * fbm(x / 13, z / 13, 2, SEED + 32)), n = vnoise(x / 7, z / 7, SEED + 33), m = vnoise(x / 15, z / 15, SEED + 34);
    let ring = 0; for (const p of POOLS) { const d = hyp(x - p.x, z - p.z); ring = Math.max(ring, smoothstep(p.r + 7, p.r + 1, d)); }
    const pale = n > 0.62 ? [6.2, 5.2, 1.5] : m > 0.6 ? [5.4, 3.0, 1.5] : [5.6, 5.2, 4.7], pool = [6.0, 3.6, 1.2]; k = k.map((q, i) => lerp(q, lerp(pale[i], pool[i], ring) * (layer === 'gravel' ? 1.15 : 1), t));
  }
  for (let i = 0; i < 3; i++) c[i] *= k[i] * v;
};

export const CINDER = stretch({
  ease: [['Little Sister', -255, -606, 6], ['Little Sister', -232, -624, 6]],
  ...WILD, id: 'cinder', name: 'Cinderback', short: 'Cinderback', seed: SEED, res: 1, ground: 'volcano', trees: 'granite', young: null, build: 'field',
  blurb: 'A live volcano: a cone of ash that runs away under the tyres, a lake of lava in the top, and a river of it to cross.',
  // (metres above the sea at y = 0: it stands on high ground, its rim at 2,300)
  altitude: 1900,
  station: { x: HUT.x, z: HUT.z, name: 'Cinderback Station' }, spawn: { x: HUT.x + 20, z: HUT.z + 30, yaw: Math.PI / 2 }, dealer: 'Cinderback Station',
  sward: () => 0.34, sheer: 13, baseHeight: cinderGround, roughOf: () => 0.16, tint, tintRange: 6.4, rockTint: true, loose: SURFACE.SAND, powder, trodden: 0.7, yard: 0.15, runs: 3.4, lava: LAVA,
  farWoods: 0, trailWoods: false, bareTracks: true, under: null, litter: [0, 0, 0.1], farLand: [0.1, 0.095, 0.09], farGround: { low: 'sand', steep: 0.55 }, windDir: [0.8, 0.6],
  crossings: true, mudTracks: 0, puddles: 0, mudFields: 0, rockRelief: true, tors: 0, talus: 0.6, looseRocks: 6, rockFields: 1.2, dustiness: 1.5,
  pads: { ...WILD.pads, mast: 4 },
  atmosphere: { fog: 0.0005, cover: 0.5 }, air: { fog: 0.0005, cover: 0.5, sun: 1.0, sat: 1.02, fade: 230 },
  roadside: { ...WILD.roadside, markers: 80, gauges: false }, mudTint: [0.2, 0.18, 0.17],
  dust: { ...WILD.dust, [SURFACE.SAND]: [0.16, 0.15, 0.15], [SURFACE.DIRT]: [0.2, 0.18, 0.17], [SURFACE.GRAVEL]: [0.2, 0.18, 0.17], [SURFACE.ROCK]: [0.22, 0.2, 0.19], [SURFACE.GRASS]: [0.22, 0.21, 0.16], [SURFACE.MUD]: [0.3, 0.28, 0.25] },
  // what rises: out of the crater, off the lava, from the cracks and the pools (render/Plumes.js): [x, z, kind, how big]
  plumes: [[CONE.x, CONE.z, 'ash', 1], [CONE.x + 24, CONE.z - 14, 'ash', 0.8], ...POOLS.map((p) => [p.x, p.z, 'steam', p.r / 14]), [632, -372, 'vent', 0.8], [700, -330, 'vent', 1], [735, -386, 'vent', 0.7], [590, -384, 'vent', 0.9], [CONE.x - 142, CONE.z + 40, 'vent', 0.6], [CONE.x + 30, CONE.z - 150, 'vent', 0.7], [CONE.x - 70, CONE.z + 128, 'vent', 0.5], [-60, 566, 'vent', 0.5], [190, 640, 'vent', 0.6],
    ...[40, 90, 150, 210, 260].map((i) => [...(FLOW[Math.min(FLOW.length - 1, Math.round(i / 6 * 1))] || FLOW[0]), 'heat', 1])],
  trails: trailsOf('cinder', CINDER_ROUTES),
  landmarks: [
    { type: 'station', x: HUT.x, z: HUT.z, yaw: 0, sign: 'CINDERBACK STATION' }, { type: 'garage', x: HUT.x - 34, z: HUT.z + 2, yaw: 0 }, { type: 'cabin', x: HUT.x - 26, z: HUT.z - 26, yaw: 0.4 }, { type: 'cabin', x: HUT.x + 26, z: HUT.z - 22, yaw: -0.3 }, { type: 'flag', x: HUT.x + 15, z: HUT.z + 9, yaw: 0 },
    { type: 'mast', name: 'the West Rim mast', x: CONE.x - 133, z: CONE.z + 6, yaw: 0.3 }, { type: 'seismo', x: -276, z: 474, yaw: 0.4 }, { type: 'seismo', x: 500, z: 520, yaw: 1 }, { type: 'seismo', x: -589, z: -457, yaw: 2 }, { type: 'seismo', x: 570, z: -509, yaw: 0 }, { type: 'seismo', name: 'the Breach', x: 203, z: -121, yaw: 0.8 }, { type: 'cabin', name: 'the North Hut', x: 40, z: -742, yaw: 0.1 },
  ],
  beacons: [
    { id: 0, name: 'The Rim', x: CONE.x - 118, z: CONE.z - 52 }, { id: 1, name: 'The Breach', x: CONE.x + 90, z: CONE.z - 92 }, { id: 2, name: 'The Rift', x: 20, z: 556 }, { id: 3, name: 'The Clinkers', x: -596, z: 52 },
    { id: 4, name: 'The Stew', x: 676, z: -350 }, { id: 5, name: 'The Roof', x: 566, z: 184 }, { id: 6, name: 'Little Sister', x: -470, z: -330 }, { id: 7, name: 'North Hut', x: 24, z: -712 },
  ],
  races: [
    { id: 'spiral', kind: 'rally', name: 'The Spiral', desc: 'From the station to the rim. The road is going down as you go up: steer for the wall.', trail: 'The Spiral', cps: 7, r: 9, par: { gold: 270, silver: 345, bronze: 485 }, prize: 2.6 },
    { id: 'clinkers', kind: 'rally', name: 'The Clinkers', desc: 'Through the old flow. Every stone of it is a knife.', trail: 'The Clinkers', cps: 5, r: 9, par: { gold: 145, silver: 170, bronze: 195 }, prize: 2.4 },
    { id: 'rift', kind: 'rally', name: 'The Rift', desc: 'In at one end of the crack, out at the other.', trail: 'The Rift', cps: 5, r: 8, par: { gold: 140, silver: 165, bronze: 210 }, prize: 2.4 },
    { id: 'steamvalley', kind: 'rally', name: 'Steam Valley', desc: 'Between the pools. Where it is white it is hard, and where it bubbles it is not.', trail: 'Steam Valley', cps: 6, r: 9, par: { gold: 120, silver: 155, bronze: 210 }, prize: 2.6 },
  ],
  modes: { arena: { x: 220, z: 720, yaw: 0 }, hill: { x: CONE.x - 118, z: CONE.z + 48, r: 14, name: 'The Rim' }, hillStart: [CONE.x + 97, CONE.z - 87, -2.31] },
  gen: graded([], {
    track(s, sl, x, z) {
      if (s === SURFACE.MUD || s === SURFACE.ROCK || x === undefined) return s;
      const c = inClink(x, z), f = nearFlow(x, z).d, n = vnoise(x / 6, z / 6, SEED + 51);
      if (hyp(x - ROOF[0], z - ROOF[1]) < 16) return SURFACE.ROCK;
      if (c < 1 || f < 90 || nearRift(x, z).d < 12) return n > 0.55 ? SURFACE.ROCK : SURFACE.GRAVEL;
      return s === SURFACE.SAND ? (n > 0.7 ? SURFACE.DIRT : SURFACE.SAND) : s === SURFACE.GRASS ? SURFACE.DIRT : s;
    },
    plain: (x, z) => hyp(x - CONE.x, z - CONE.z) < 490 || hyp(x - CONES[0].x, z - CONES[0].z) < 205, noField: (x, z) => hyp(x - CONE.x, z - CONE.z) < 480 || nearFlow(x, z).d < 90 || inHot(x, z) < 1.4 || nearRift(x, z).d < 50,
    detail: (x, z) => lerp(0.25, 1, smoothstep(390, 540, hyp(x - CONE.x, z - CONE.z))),
    fine(x, z, h) {
      // (the wind's ripples on the open ash; the broken tops of the flows)
      const c = inClink(x, z), f = nearFlow(x, z), cl = Math.max(smoothstep(1.1, 0.9, c), f.s > 130 && f.d < 150 ? smoothstep(140, 90, f.d) * smoothstep(8, 14, f.d) : 0);
      h += (1 - cl) * 0.1 * Math.sin((x * 0.8 + z * 0.6) / 1.25 + 3 * fbm(x / 21, z / 21, 2, SEED + 40)) * smoothstep(0.35, 0.6, vnoise(x / 70, z / 70, SEED + 41));
      return cl > 0 ? h + cl * (1.3 * ridged(x / 6.5, z / 6.5, 2, SEED + 42) + 0.5 * vnoise(x / 1.9, z / 1.9, SEED + 43) - 0.6) : h;
    },
    water({ setWater, waterRes }) { for (const p of POOLS) for (let x = p.x - p.r - 6; x <= p.x + p.r + 6; x += waterRes) for (let z = p.z - p.r - 6; z <= p.z + p.r + 6; z += waterRes) if (hyp(x - p.x, z - p.z) < p.r + 4) setWater(x, z, p.y); },
    surface(x, z, h, sl, s) {
      const f = nearFlow(x, z), c = inClink(x, z), n = vnoise(x / 8, z / 8, SEED + 44), r = hyp(x - CONE.x, z - CONE.z);
      if (f.d < 8 || r < 66) return SURFACE.ROCK;
      if (c < 0.98 + 0.1 * (n - 0.5) || (f.s > 130 && f.d < 86 + 40 * (n - 0.5))) return n > 0.42 ? SURFACE.ROCK : SURFACE.GRAVEL;
      const o = inHot(x, z); if (o < 1.12) { for (const p of POOLS) if (hyp(x - p.x, z - p.z) < p.r + 1.5) return SURFACE.GRAVEL; return n > 0.66 ? SURFACE.DIRT : n < 0.2 && o < 0.8 ? SURFACE.MUD : SURFACE.GRAVEL; }
      if (nearRift(x, z).d < 16 && sl > 0.7) return SURFACE.ROCK;
      if (r < RIM + 2 && sl > 0.75) return SURFACE.ROCK;
      if (sl > 0.95) return SURFACE.ROCK;
      if (sl < 0.3 && moss(x, z) > 0.4 + 0.3 * n) return SURFACE.GRASS;
      return n > 0.86 && r > 460 ? SURFACE.DIRT : SURFACE.SAND;
    },
    boulders(ctx, add) {
      const { cellOf, trailD, trailW } = ctx, R = rng(SEED + 99);
      // (what it has thrown out: bombs, thicker towards the rim; and the flows' own loose blocks)
      for (let i = 0; i < 1500; i++) { const a = R() * 6.283, d = 150 + 520 * R() * R(), x = CONE.x + Math.cos(a) * d, z = CONE.z + Math.sin(a) * d, c = cellOf(x, z), k = R(), size = R(); if (k > 0.3 || nearFlow(x, z).d < 12) continue; if (trailD(c) > trailW(c) + 0.8) add(x, z, 0.2 + 1.1 * size * size * size, 0.3); }
      for (let i = 0; i < 2400; i++) { const x = CLINK.x + (R() - 0.5) * 640, z = CLINK.z + (R() - 0.5) * 720, c = cellOf(x, z), k = R(), size = R(); if (inClink(x, z) > 0.98) continue; if (trailD(c) < trailW(c) + 0.6) { if (k < 0.16) add(x, z, 0.13 + 0.2 * size, 0.42); } else if (k < 0.5) add(x, z, 0.25 + 1.0 * size * size, 0.32); }
    },
    // (little birches in hollows of the moss, thicker by the hot springs; at the edges of the flows what they killed, standing)
    trees(ctx) {
      const { trees: T, hAt, trailD, trailW, cellOf, R, clear, surf } = ctx;
      for (let i = 0; i < 7000; i++) {
        const x = (R() - 0.5) * 2020, z = (R() - 0.5) * 2020, c = cellOf(x, z), p = R(), h = R(), f = nearFlow(x, z), m = moss(x, z), o = inHot(x, z), dead = f.d > 90 && f.d < 170 && m < 0.5;
        if (f.d < 90 || inClink(x, z) < 1.05 || trailD(c) < trailW(c) + 2.5 || surf[c] === SURFACE.ROCK || surf[c] === SURFACE.MUD || clear.some(([cx, cz, cr]) => hyp(x - cx, z - cz) < cr)) continue;
        if (dead ? p > 0.07 : surf[c] !== SURFACE.GRASS || p > 0.16 + (o < 1.6 ? 0.2 : 0)) continue;
        T.x.push(x); T.y.push(hAt(x, z)); T.z.push(z); T.h.push(dead ? 4 + 4 * h : 2.6 + 3 * h); T.r.push(dead ? 0.15 : 0.08 + 0.05 * h); T.type.push(dead ? 4 : 3);
      }
    },
    walls: { cabin: (L, wall) => { wall(L, -3, -1.3, 3, -1.3); wall(L, 3, 1.3, -3, 1.3); }, seismo: (L, wall) => wall(L, 0, 0, 0, 0, 0.4) },
  }),
});

/** Cinderback, as the lobby and the rooms know it. */
export const CINDER_REGIONS = [{ id: 'cinder', map: CINDER, at: CINDER_AT }];
export const CINDER_DEF = {
  id: 'volcano', name: 'Cinderback', short: 'Volcano', level: 'Very hard', storm: 'ash',
  blurb: 'A volcano that has not finished. A cone of black ash with a lake of lava in the top of it, a river of the same out through its broken side, hot pools, a crack in the ground you can drive along, and one place where the lava has skinned over.',
  note: 'Ash runs downhill when it is touched, and takes the truck with it: on a slope, steer above where you mean to go. Let the tyres down as for sand. In the lava you have about three seconds. After dark, it lights the road.',
  tagline: 'The road is moving. Keep moving faster.',
  start: 'cinder', dealer: CINDER.dealer, atmosphere: CINDER.atmosphere,
  races: [
    { id: 'ringoffire', kind: 'rally', name: 'Ring of Fire', desc: 'Right round the mountain: the black sand, the Roof, the hot pools, the north side and the Clinkers.',
      via: [[-554, 674], [120, 780], [540, 230], [648, 137], [690, -384], [260, -700], [-660, -420], [-600, 60], [-385, 420]], cps: 16, r: 11, par: { gold: 1005, silver: 1185, bronze: 1445 }, prize: 5 },
  ],
};
