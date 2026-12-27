// Ultra Pro (world/maps/ultra.js), south-east: Redback. Laterite hills in the rains: red clay with no stone in it,
// ridge after ridge the same way, a gully between each two that was not there last year. Nothing here is far, and
// nothing here is quick.
//
//   Timber Drag      the way in and through, where the logs were hauled out: trenches and holes from end to end
//   Seven Gullies    straight across the grain of the country: down a bank of clay, through the stream, up the next one
//   Grease Pole      a quarter of a kilometre up a clay spur, as steep as mud tyres hold. If they hold
//   Rope Hill        steeper than any tyre holds. The trees up it have rope marks
//   The Slip         across the face of a hill that came down: tilted, loose, and moving when it rains
//   Spine Track      along the top of the Redback: a truck wide, down on both sides
//   Red Run          up the river, in spate
//   Elephant Walk    round the south through the wallows
import { SURFACE } from '../../physics/Surfaces.js';
import { graded } from './seams.js';
import { rng } from '../Noise.js';
import { KERALA_WALLS } from './kerala.js';
import { stretch, trailsOf } from './country.js';
import { SOAKED, SNAG, jungle, mix, winchTrunks, churned, gully, oval, along, nearTo, rim, track, climb, unmade, clamp, lerp, smoothstep, fbm, ridged, rounded, vnoise, hyp } from './monsoon.js';

const SEED = 9230;
export const REDBACK_AT = [2048, 0];
const CAMP = { x: -560, z: 60 }, TOP = { x: 330, z: -210 }, ROPE = { x: -60, z: -470 }, LANDING = { x: 640, z: -640 };
/** The river, from the hills in the north-east down to the south edge. */
export const REDBACK_RIVER = [[820, -860], [700, -760], [560, -700], [470, -590], [440, -440], [480, -300], [540, -160], [520, -10], [440, 110], [400, 260], [450, 420], [400, 560], [300, 680], [270, 820], [200, 930], [190, 1024]];
export const REDBACK_FORDS = [[540, -160], [450, 420], [470, -590], [300, 680]];
const nearRiver = nearTo(REDBACK_RIVER, 230);
/** Where the Seven Gullies goes across, and the gullies: each a line down the hill, cut deep and steep-sided. */
const SEVEN = [[-590, 300], [-470, 330], [-350, 318], [-230, 336], [-110, 322], [10, 338], [130, 326], [250, 340], [350, 330], [400, 300]];
// ([where the way crosses it, deep m, wide m, where it starts and ends north to south, how it wanders, where it goes])
const CUTS = [[-530, 6.5, 19, 215, 520, 14, -40], [-424, 8.6, 25, 120, 640, 22, -10], [-300, 6.8, 20, 250, 470, 10, 34], [-186, 9.6, 29, 60, 650, 26, -46], [-66, 7.4, 21, 190, 480, 16, -84], [64, 10.2, 30, 90, 660, 30, 60], [192, 8.2, 24, 160, 560, 18, 120]]
  .map(([x, deep, wide, z0, z1, bend, to], i) => {
    const pts = [];
    for (let z = z0; z <= z1; z += 24) { const t = (z - 334) / 200; pts.push([x + bend * (Math.sin(z / 41 + i * 2.1) - Math.sin(334 / 41 + i * 2.1)) + to * Math.max(0, t) ** 1.6 - 26 * Math.min(0, t) ** 2 * (i % 2 ? 1 : -1), z]); }
    return { x0: Math.min(...pts.map((p) => p[0])) - wide - 2, x1: Math.max(...pts.map((p) => p[0])) + wide + 2, z0: z0 - wide, z1: z1 + wide, cut: gully(rounded(pts, 1), deep, wide, 90) };
  });
const cutAt = (x, z) => { let k = 0; for (const c of CUTS) if (x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1) k = Math.max(k, c.cut(x, z)); return k; };
/** The hillside that came down: its scar. */
const SLIP = { x: 60, z: -690, rx: 170, rz: 105, rot: 0.25 }, inSlip = oval(SLIP, 0.28);
const SPINE = rounded([[-230, -90], [-90, -160], [60, -150], [200, -200], [TOP.x, TOP.z], [330, -360], [260, -500], [290, -640]], 2), nearSpine = nearTo(SPINE, 260);

export const redbackGround = (x, z) => {
  const wx = x + 60 * fbm(x / 420, z / 420, 2, SEED + 1), wz = z + 60 * fbm(x / 420 + 2.2, z / 420 - 6.1, 2, SEED + 2);
  // (ridges, their crests running north to south, close together)
  let h = 92 + 24 * smoothstep(-1024, 200, x) + 30 * ridged(wx / 340, wz / 900, 2, SEED + 3) + 10 * fbm(wx / 180, wz / 180, 2, SEED + 4) + 1.5 * fbm(x / 34, z / 34, 2, SEED + 5);
  const n = nearSpine(x, z);
  if (n.d < 260) h += 66 * Math.pow(smoothstep(255, 4, n.d * (1 + 0.16 * fbm(x / 90, z / 90, 2, SEED + 6))), 1.15) * smoothstep(20, 230, hyp(x - SPINE[0][0], z - SPINE[0][1]));
  // (the valley of the river, its floor falling evenly)
  const r = nearRiver(x, z), floor = lerp(112, 70, clamp((z + 860) / 1884, 0, 1));
  if (r.d < 230) h = lerp(h, Math.min(h, floor + 1.5 + 0.1 * r.d + 4 * smoothstep(20, 60, r.d)), smoothstep(210, 45, r.d));
  h += rim(x, z, { east: 130, north: 120, south: 95 }) * (0.65 + 0.5 * ridged(x / 200, z / 200, 3, SEED + 7)) * (1 - 0.85 * Math.exp(-(((x - 200) / 120) ** 2)) * smoothstep(500, 900, z));
  // (the bench the Seven Gullies is cut through, level but for them)
  const b = smoothstep(250, 70, Math.abs(z - 334 + 60 * fbm(x / 160, z / 160, 2, SEED + 14))) * smoothstep(-760, -640, x) * smoothstep(400, 300, x);
  if (b > 0) h = lerp(h, 108 + 9 * fbm(x / 130, z / 130, 2, SEED + 8), 0.8 * b);
  h -= cutAt(x, z) * (0.86 + 0.28 * fbm(x / 21, z / 21, 2, SEED + 13));
  // (Rope Hill's face, a wall of clay facing south-west)
  const p = hyp((x - ROPE.x) * 0.9, z - ROPE.z) * (1 + 0.1 * fbm(x / 60, z / 60, 2, SEED + 9));
  h = lerp(h, 172, smoothstep(140, 24, p));
  // (the scar: scooped out above, its earth heaped in tongues below)
  const s = inSlip(x, z);
  if (s < 1.3) h += smoothstep(1.3, 0.8, s) * (-7 + 2.6 * ridged(x / 26, z / 60, 2, SEED + 10) + 1.4 * fbm(x / 9, z / 9, 2, SEED + 11));
  const d = hyp(x - CAMP.x, z - CAMP.z), g = hyp((x + 1024) / 1.4, z - 180);
  if (g < 230) h = lerp(h, 82 + 4 * fbm(x / 90, z / 90, 2, SEED + 12), smoothstep(230, 60, g));
  return d < 160 ? lerp(h, 101, smoothstep(160, 46, d)) : h;
};

export const REDBACK_ROUTES = {
  'Timber Drag': track([[-1024, 180], [-840, 190], [-700, 120], [CAMP.x, CAMP.z + 34], [-400, 60], [-300, -20], [-140, 60], [40, 40], [200, 20], [360, -40], [540, -160], [660, -330], [650, -500], [LANDING.x, LANDING.z + 30]], { width: 2.3, routeGrade: 0.18, extend: [8, 0], ford: 0.55 }),
  'Seven Gullies': climb([[-700, 120, 'Timber Drag'], [-684, 160], [-660, 200], [-630, 262], ...SEVEN], { width: 2.2, smooth: 5, cut: 0.7, grade: 0.62 }),
  'Grease Pole': climb([[200, 20, 'Timber Drag'], [214, -30], [236, -80], [268, -124], [300, -166], [TOP.x - 8, TOP.z + 12]], { width: 2.4, grade: 0.6 }),
  'Rope Hill': climb([[-300, -300], [-240, -345], [-188, -384], [-142, -414], [-98, -444], [ROPE.x, ROPE.z]], { width: 2.4, grade: 0.95, smooth: 5, cut: 0.6 }),
  'Rope Hill Foot': track([[-300, -20, 'Timber Drag'], [-380, -160], [-300, -300]], { wander: 3 }),
  'Spine Track': track([[TOP.x - 8, TOP.z + 12], [330, -360], [260, -500], [290, -640]], { width: 1.9, wander: 1.5, routeGrade: 0.3, grade: 0.4 }),
  'The Slip': track([[290, -640], [190, -690], [60, -690], [-70, -700], [-190, -640], [-170, -540], [ROPE.x, ROPE.z]], { width: 2, wander: 2, routeGrade: 0.3, grade: 0.42 }),
  'Slip Foot Track': track([[-190, -640, 'The Slip'], [-380, -640], [-560, -520], [-620, -330], [-520, -200], [-380, -160]], { wander: 4 }),
  'Red Run': climb([...rounded([[360, -40], [440, -10], [500, 10]], 1), ...along(REDBACK_RIVER, [508, 20], [448, 408]), ...rounded([[450, 420], [500, 440]], 1)], { width: 2.2, ford: 0.5, grade: 0.35, natural: false, smooth: 4 }),
  'Elephant Walk': track([[-590, 300, 'Seven Gullies'], [-640, 480], [-560, 660], [-380, 720], [-180, 690], [20, 740], [180, 690], [300, 680], [430, 620], [500, 440]], { wander: 4, ford: 0.5 }),
  'East Bank Track': track([[500, 440], [640, 380], [720, 200], [690, 20], [540, -160, 'Timber Drag']], { wander: 3 }),
  'Gullies End': track([[400, 300, 'Seven Gullies'], [330, 200], [250, 110], [200, 20, 'Timber Drag']], { wander: 2, routeGrade: 0.3 }),
  'Landing Loop': track([[LANDING.x, LANDING.z + 30], [560, -700], [470, -590], [380, -640], [290, -640]], { wander: 2, ford: 0.5, routeGrade: 0.17, grade: 0.3, cut: 3 }),
};

const RED = [1.18, 0.62, 0.42];
const tint = (x, z, layer, h, c) => {
  const v = 0.9 + 0.18 * vnoise(x / 22, z / 22, SEED + 30), damp = 1 - 0.22 * smoothstep(0.5, 0.8, vnoise(x / 11, z / 11, SEED + 31));
  // (towards the Maw its red goes out of it)
  const far = smoothstep(-1024, -620, x);
  const k = layer === 'grass' ? [0.74, 0.88, 0.56] : layer === 'mud' ? [1, 0.62, 0.5] : layer === 'dirt' ? [0.95, 0.66, 0.54] : layer === 'gravel' ? [1.05, 0.72, 0.56] : layer === 'rock' ? [0.98, 0.7, 0.58] : [0.92, 0.84, 0.7];
  for (let i = 0; i < 3; i++) c[i] *= k[i] * v * (layer === 'grass' ? 1 : damp) * (layer === 'dirt' || layer === 'mud' ? lerp(1, RED[i], 0.35 * far) : 1);
};
const inCut = (x, z) => { const k = cutAt(x, z); return k > 0.6 ? k : 0; };

/** What its ground is, but beside its tracks. */
function lie(x, z, h, sl, s) {
  if (s === SURFACE.RIVERBED) return s;
  const q = inSlip(x, z);
  if (q < 1.05) return vnoise(x / 7, z / 7, SEED + 20) > 0.68 ? SURFACE.GRAVEL : vnoise(x / 15, z / 15, SEED + 21) > 0.62 && sl < 0.4 ? SURFACE.MUD : SURFACE.DIRT;
  const c = inCut(x, z);
  if (c > 0) return sl < 0.26 && c > 4 ? SURFACE.MUD : sl > 0.3 || vnoise(x / 9, z / 9, SEED + 22) > 0.45 ? SURFACE.DIRT : s === SURFACE.ROCK ? SURFACE.DIRT : s;
  // (no stone in these hills: where the slope is too steep for grass it is bare clay)
  if (s === SURFACE.ROCK || s === SURFACE.GRAVEL) return SURFACE.DIRT;
  if (hyp(x - CAMP.x, z - CAMP.z) < 38 + 9 * fbm(x / 13, z / 13, 2, SEED + 23) || hyp(x - LANDING.x, z - LANDING.z) < 46 + 9 * fbm(x / 13, z / 13, 2, SEED + 23)) return vnoise(x / 9, z / 9, SEED + 24) > 0.5 ? SURFACE.DIRT : SURFACE.MUD;
  const low = smoothstep(60, 14, nearRiver(x, z).d);
  return sl < 0.24 && 0.6 * low + 0.95 * fbm(x / 36, z / 36, 2, SEED + 25) > 0.36 ? SURFACE.MUD : s;
}

export const REDBACK = stretch({
  ease: [['Seven Gullies', 396, 303, 7]],
  ...SOAKED, id: 'redback', name: 'Redback', short: 'Redback', seed: SEED, water: { peat: 0.35 },
  blurb: 'Red clay hills in the rains: gullies, landslides, and climbs no tyre holds.',
  station: { x: CAMP.x, z: CAMP.z, name: 'Redback Camp' }, spawn: { x: CAMP.x + 6, z: CAMP.z + 28, yaw: Math.PI / 2 }, dealer: 'Redback Camp',
  baseHeight: redbackGround, roughOf: (h) => clamp((h - 70) / 150, 0.35, 0.9), tint, tintRange: 2,
  mudFields: 1.5, rockFields: 0, looseRocks: 1.5,
  mudTint: [0.2, 0.062, 0.028],
  dust: { [SURFACE.MUD]: [0.3, 0.11, 0.055], [SURFACE.DIRT]: [0.42, 0.17, 0.08], [SURFACE.SAND]: [0.5, 0.3, 0.18], [SURFACE.ROAD]: [0.36, 0.33, 0.3] },
  deepBogs: [
    { soft: 3.4, bed: 2.4, name: 'Drag Hole', on: 'Timber Drag', near: [-840, 190], r: 32 }, { soft: 3.8, bed: 2.6, name: 'The Trough', on: 'Timber Drag', near: [-140, 60], r: 32 },
    { soft: 6, bed: 4, name: 'Fourth Gully', on: 'Seven Gullies', near: [-170, 330], r: 13 }, { soft: 7, bed: 4.8, name: 'Sixth Gully', on: 'Seven Gullies', near: [70, 332], r: 14 },
    { soft: 6, bed: 4, name: 'Elephant Wallow', on: 'Elephant Walk', near: [-470, 700], r: 44 }, { soft: 7, bed: 4.6, name: 'The Bull', on: 'Elephant Walk', near: [-60, 715], r: 46 },
    { soft: 4, bed: 2.7, name: 'Slip Foot', on: 'Slip Foot Track', near: [-560, -520], r: 36 },
  ],
  strays: [['car', -486, 712, 1.1, 0.55, 0.1], ['car', -30, 713, 3.9, 0.6, -0.08], ['car', -157, 81, 2.2, 0.4, 0.12], ['tyre', -462, 690, 0.4, 0.1], ['rustdrum', -78, 674, 1.3, 0.35, 0.4]],
  firm: (x, z) => hyp(x - 200, z - 20) < 40 || hyp(x + 300, z + 300) < 40,
  river: { points: REDBACK_RIVER, widthStart: 7, widthEnd: 16, depthStart: 0.6, depthEnd: 1.1, fords: REDBACK_FORDS, cut: 2.2, minDrop: 0.008, valley: 50, valleyAt: () => [40, 8], bank: 0.14,
    shallows: [{ x: 440, z: 220, r: 210, depth: 0.55, widen: 0.3 }] },
  trails: trailsOf('redback', REDBACK_ROUTES),
  landmarks: [
    { type: 'station', style: 'kerala', x: CAMP.x, z: CAMP.z, yaw: 0, sign: 'REDBACK CAMP' }, { type: 'garage', style: 'kerala', x: CAMP.x - 28, z: CAMP.z - 2, yaw: 0 },
    { type: 'chaistall', x: CAMP.x + 26, z: CAMP.z, yaw: -0.4 }, { type: 'house', x: CAMP.x + 36, z: CAMP.z - 24, yaw: -0.7 }, { type: 'house', x: CAMP.x - 8, z: CAMP.z - 36, yaw: 0.1 }, { type: 'flag', x: CAMP.x + 15, z: CAMP.z + 14, yaw: 0 }, { type: 'logs', x: CAMP.x - 50, z: CAMP.z + 18, yaw: 0.4 },
    { type: 'mast', name: 'Redback Top', x: TOP.x + 6, z: TOP.z + 4, yaw: 0.5 }, { type: 'sawmill', name: 'Drag End Mill', x: LANDING.x + 26, z: LANDING.z - 4, yaw: -0.3 },
    { type: 'logs', x: LANDING.x - 30, z: LANDING.z - 14, yaw: 0.8 }, { type: 'logs', x: LANDING.x + 6, z: LANDING.z - 44, yaw: 1.4 }, { type: 'lookout', name: 'Rope Hill', x: ROPE.x + 22, z: ROPE.z + 2, yaw: -2.2 },
  ],
  beacons: [
    { id: 0, name: 'Redback Top', x: TOP.x - 4, z: TOP.z + 6 }, { id: 1, name: 'Rope Hill', x: ROPE.x - 2, z: ROPE.z + 6 }, { id: 2, name: 'Sixth Gully', x: 74, z: 340 }, { id: 3, name: 'The Slip', x: 60, z: -684 },
    { id: 4, name: 'Red Ford', x: 546, z: -152 }, { id: 5, name: 'The Bull', x: -54, z: 700 }, { id: 6, name: 'Drag End', x: LANDING.x, z: LANDING.z + 22 }, { id: 7, name: 'Rope Hill Foot', x: -298, z: -24 }, { id: 8, name: 'West Gate', x: -940, z: 186 },
  ],
  races: [
    { id: 'timberdrag', kind: 'rally', name: 'Timber Drag', desc: 'Camp to the mill, over the river: every hole the log trucks ever dug.',
      trail: 'Timber Drag', from: [-400, 60], to: [650, -500], cps: 7, r: 10, par: { gold: 365, silver: 430, bronze: 580 }, prize: 2.8 },
    { id: 'sevengullies', kind: 'rally', name: 'Seven Gullies', desc: 'Seven banks down, seven banks up, and no two with the same bottom.',
      trail: 'Seven Gullies', from: [-590, 300], to: [350, 330], cps: 7, r: 9, par: { gold: 235, silver: 275, bronze: 420 }, prize: 6 },
    { id: 'greasepole', kind: 'rally', name: 'Grease Pole', desc: 'Two hundred and fifty metres up wet clay. The way down is the same way, sooner.',
      trail: 'Grease Pole', cps: 4, r: 10, par: { gold: 160, silver: 190, bronze: 470 }, prize: 4 },
  ],
  modes: { arena: { x: -760, z: 330, yaw: 0 }, hill: { x: TOP.x - 6, z: TOP.z + 8, r: 16, name: 'Redback Top' }, hillStart: [280, -560, -0.04], hillPar: { gold: 120, silver: 145, bronze: 180 } },
  gen: graded([], {
    track: unmade,
    noField: (x, z, r) => hyp(x - TOP.x, z - TOP.z) < 200 || hyp(x - ROPE.x, z - ROPE.z) < 170 || inSlip(x, z) < 1.4 || (Math.abs(z - 340) < 260 && x > -700 && x < 400),
    surface: (x, z, h, sl, s, idx, ctx) => churned(ctx, idx, x, z, sl, lie(x, z, h, sl, s), SEED),
    boulders(ctx, add) {
      // (what came down with the slip)
      const { trailD, trailW, cellOf } = ctx, R = rng(SEED + 99);
      for (let i = 0; i < 260; i++) {
        const x = SLIP.x + (R() * 2 - 1) * SLIP.rx, z = SLIP.z + (R() * 2 - 1) * SLIP.rx, c = cellOf(x, z), k = R();
        if (inSlip(x, z) > 1.05) continue;
        if (trailD(c) < trailW(c) + 0.6) { if (k < 0.5) add(x, z, 0.18 + 0.2 * R(), 0.45); } else add(x, z, 0.3 + 1.1 * R() * R(), 0.3);
      }
    },
    trees(ctx) {
      jungle(ctx, {
        density(x, z, s) {
          if (hyp(x - CAMP.x, z - CAMP.z) < 44 || hyp(x - LANDING.x, z - LANDING.z) < 54) return 0;
          const q = inSlip(x, z);
          if (q < 1.1) return q > 0.9 ? 0.12 : 0.03;
          return (0.36 + 0.44 * smoothstep(-0.25, 0.15, fbm(x / 170, z / 170, 2, SEED + 26))) * (s === SURFACE.DIRT ? 0.7 : 1);
        },
        kind: (pick, x, z) => (inSlip(x, z) < 1.1 ? SNAG : mix(pick, nearRiver(x, z).d < 60 ? 1 : 0)),
      });
      winchTrunks(ctx);
    },
    walls: { ...KERALA_WALLS,
      logs: (L, wall) => wall(L, -4.2, 0, 4.2, 0, 1.0),
      sawmill: (L, wall) => { for (const [a, b] of [[-6, -4], [6, -4], [-6, 4], [6, 4]]) wall(L, a, b, a, b, 0.3); wall(L, -4.5, 0, 4.5, 0, 0.6); },
    },
  }),
});
