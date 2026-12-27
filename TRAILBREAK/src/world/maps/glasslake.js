// Frostline (world/maps/frost.js), south: Glass Lake. A lake a kilometre and more across, frozen a metre thick, and the
// forest round it under snow to its lower branches.
//
//   Ice Road         ploughed across the lake from shore to shore: bare ice, a bank of snow either side, no brakes
//   Shore Road       round the south through the forest: driven snow, and glaze on every bend
//   The Ring         a circuit scraped on the ice for racing: three quarters of a kilometre of nothing to hold on to
//   Pressure Ridge   where the sheet has buckled: along it and through it, block by block
//   Overflow         up the river, where the water has come up through the ice under the snow: slush to the axles
//   Trapper's Trail  through the deep woods by the north shore, one sledge wide
//   Frostbite        up the hill over the lake in hairpins, steep and polished
//   Unbroken         over the meadows where nobody has driven yet. Let the tyres right down
import { SURFACE } from '../../physics/Surfaces.js';
import { graded } from './seams.js';
import { rng } from '../Noise.js';
import { stretch, trailsOf } from './country.js';
import { NORTH, trodden, drifted, drift, ploughed, taiga, oval, nearTo, rim, track, climb, clamp, lerp, smoothstep, fbm, ridged, rounded, vnoise, hyp } from './snowland.js';

const SEED = 10110;
export const GLASS_AT = [0, 0];
const CAMP = { x: -745, z: 95 }, VILLAGE = { x: 660, z: -30 }, FROST = { x: 330, z: -640 };
const LAKE_Y = 40, SHEET = { x: -30, z: -40, rx: 590, rz: 370, rot: -0.1 }, inLake = oval(SHEET, 0.3);
/** Its islands: [x, z, radius, height]. */
const ISLES = [[-150, -190, 58, 9], [190, 95, 42, 7], [60, -60, 24, 4.5], [-330, 120, 30, 5]];
/** The ridge where the sheet has buckled. */
const BUCKLE = rounded([[-420, -160], [-300, -90], [-170, -60], [-40, 20], [90, 10], [230, -60], [350, -150]], 2), nearBuckle = nearTo(BUCKLE, 40);
/** The river that comes in at the north-west, all of it frozen, and wet under its snow. */
export const OVERFLOW = rounded([[-560, -980], [-520, -820], [-560, -660], [-470, -520], [-440, -400], [-390, -290]], 2), nearFlow = nearTo(OVERFLOW, 120);
const isle = (x, z) => { let h = 0; for (const [a, b, r, t] of ISLES) { const q = hyp(x - a, z - b) * (1 + 0.24 * fbm(x / 30, z / 30, 2, SEED + 20)); if (q < r) h = Math.max(h, t * smoothstep(r, r * 0.25, q) + 0.6 * smoothstep(r, r * 0.8, q)); } return h; };

export const glassGround = (x, z) => {
  const wx = x + 60 * fbm(x / 420, z / 420, 2, SEED + 1), wz = z + 60 * fbm(x / 420 + 5.1, z / 420 - 2.7, 2, SEED + 2);
  const e = inLake(x, z);
  let h = 50 + 30 * smoothstep(1.05, 1.9, e) + 24 * fbm(wx / 330, wz / 330, 3, SEED + 3) * smoothstep(1, 1.6, e) + 6 * fbm(wx / 95, wz / 95, 2, SEED + 4) + 1.2 * fbm(x / 30, z / 30, 2, SEED + 5);
  h += rim(x, z, { west: 130, east: 120, south: 125 }) * (0.65 + 0.5 * ridged(x / 220, z / 220, 3, SEED + 6)) + 60 * smoothstep(-620, -1024, z) * (0.75 + 0.5 * fbm(x / 200, z / 200, 2, SEED + 7));
  const f = hyp(x - FROST.x, z - FROST.z) * (1 + 0.14 * fbm(x / 90, z / 90, 2, SEED + 8));
  h += 78 * smoothstep(250, 14, f);
  const r = nearFlow(x, z);
  if (r.d < 120) h = lerp(h, Math.min(h, LAKE_Y + 2 + 34 * smoothstep(520, 0, r.s) + 0.09 * r.d), smoothstep(110, 26, r.d));
  h = lerp(h, LAKE_Y + 3.2, smoothstep(1.32, 1.03, e));
  if (e < 1.04) h = lerp(h, LAKE_Y, smoothstep(1.04, 0.985, e));
  for (const [p, y] of [[CAMP, 47], [VILLAGE, 45]]) { const d = hyp(x - p.x, z - p.z); if (d < 150) h = lerp(h, y, smoothstep(150, 46, d) * smoothstep(1, 1.06, e)); }
  return h;
};

const RING = Array.from({ length: 25 }, (_, i) => { const a = i / 24 * 2 * Math.PI; return [-60 + 168 * Math.cos(a) * (1 + 0.16 * Math.cos(2 * a + 0.6)), 165 + 74 * Math.sin(a) * (1 + 0.24 * Math.sin(3 * a))]; });
export const GLASS_ROUTES = {
  'Ice Road': track([[CAMP.x + 34, CAMP.z + 20], [-640, 70], [-520, 30], [-330, 10], [-130, -20], [110, -90], [330, -40], [520, -10], [600, -10], [VILLAGE.x - 30, VILLAGE.z + 26]], { bank: 0.6, width: 3.2, wander: 2, smooth: 12, routeGrade: 0.12, cut: 2.5 }),
  'Shore Road': track([[CAMP.x + 34, CAMP.z + 20], [-700, 260], [-560, 420], [-330, 500], [-60, 520], [200, 480], [420, 400], [580, 260], [650, 110], [VILLAGE.x - 30, VILLAGE.z + 26]], { bank: 0.65, width: 2.6, wander: 3, routeGrade: 0.13, cut: 2.2 }),
  'The Ring': climb(RING, { bank: 0.4, width: 4.2, smooth: 12, natural: false, grade: 0.2 }),
  'Ring Link': track([[-330, 10, 'Ice Road'], [-300, 90], [-228, 160, 'The Ring']], { bank: 0.25, width: 2.6, wander: 1 }),
  'Pressure Ridge': climb([[-330, 10, 'Ice Road'], [-360, -60], ...BUCKLE.slice(6, -4), [410, -150], [480, -170], [530, -184, "Trapper's Trail"]], { width: 2.2, smooth: 4, grade: 0.5 }),
  "Trapper's Trail": track([[-640, 70, 'Ice Road'], [-690, -90], [-660, -260], [-520, -390], [-390, -430], [-200, -490], [40, -480], [210, -440], [400, -380], [520, -250], [600, -120], [VILLAGE.x - 40, VILLAGE.z - 30]], { bank: 0.22, width: 2, wander: 5, routeGrade: 0.2 }),
  'Overflow': climb([[-390, -430, "Trapper's Trail"], [-440, -440], ...OVERFLOW.slice().reverse().filter((p) => p[1] < -450 && p[1] > -850), [-500, -900], [-420, -930]], { width: 2.4, smooth: 5, natural: false, grade: 0.35 }),
  'Frostbite': track([[210, -440, "Trapper's Trail"], [FROST.x - 8, FROST.z + 8]], { bank: 0.22, width: 2.6, wander: 1, routeGrade: 0.24, grade: 0.3, cut: 4 }),
  'Frostbite Back': track([[FROST.x - 8, FROST.z + 8], [410, -700], [520, -640], [560, -480], [400, -380, "Trapper's Trail"]], { bank: 0.22, wander: 2, routeGrade: 0.16, grade: 0.22, cut: 3 }),
  'Pass Road': track([[FROST.x + 150, FROST.z + 40, 'Frostbite Back'], [600, -720], [480, -850], [370, -900], [290, -950], [262, -1024]], { bank: 0.65, width: 2.6, extend: [0, 8], routeGrade: 0.15, cut: 2.2 }),
  'Unbroken': track([[-330, 500, 'Shore Road'], [-420, 640], [-260, 760], [-20, 720], [160, 790], [360, 720], [420, 560], [420, 400, 'Shore Road']], { wander: 6, width: 2 }),
  'North River Track': track([[-420, -930, 'Overflow'], [-250, -860], [-60, -780], [80, -640], [40, -480, "Trapper's Trail"]], { bank: 0.22, wander: 4 }),
};

const flow = (x, z) => { const q = nearFlow(x, z); return q.d < 13 + 5 * vnoise(q.s / 23, 3.1, SEED + 21) ? q : null; };
/** Slush: where the river's water has risen over its own ice under the snow. */
const slush = (x, z) => { const q = flow(x, z); return q && q.s > 150 && q.s < 660 ? smoothstep(0.42, 0.62, vnoise(q.s / 34, 0.7, SEED + 22)) : 0; };
const powder = drifted(glassGround, SEED, { low: 1.4, high: 6.5 });
const tint = (x, z, layer, h, c) => {
  const v = 0.95 + 0.08 * vnoise(x / 24, z / 24, SEED + 30);
  if (layer === 'snow') { const w = slush(x, z); for (let i = 0; i < 3; i++) c[i] *= lerp(v, [0.62, 0.7, 0.76][i], 0.8 * w); return; }
  const k = layer === 'rock' ? [0.95, 0.98, 1.04] : [1, 1, 1.02];
  for (let i = 0; i < 3; i++) c[i] *= k[i] * v;
};

export const GLASSLAKE = stretch({
  ...NORTH, id: 'glasslake', name: 'Glass Lake', short: 'Glass Lake', seed: SEED,
  blurb: 'A frozen lake over a kilometre across, an ice road, a race ring, and forest under deep snow.',
  station: { x: CAMP.x, z: CAMP.z, name: 'Icehouse Landing' }, spawn: { x: CAMP.x + 26, z: CAMP.z + 10, yaw: Math.PI / 2 }, dealer: 'Icehouse Landing',
  baseHeight: glassGround, roughOf: (h) => clamp((h - LAKE_Y - 2) / 90, 0, 0.7), tint, tintRange: 2,
  powder: (x, z) => { const e = inLake(x, z); return e < 1.02 ? 1.15 : Math.max(powder(x, z) * smoothstep(1.02, 1.12, e), 1.15, 9 * slush(x, z)); }, unbroken: ['Unbroken', 'Overflow'],
  iceBlocks: (x, z) => inLake(x, z) < 0.99 && nearBuckle(x, z).d < 12,
  trails: trailsOf('glasslake', GLASS_ROUTES),
  landmarks: [
    { type: 'station', x: CAMP.x, z: CAMP.z, yaw: Math.PI / 2, sign: 'ICEHOUSE LANDING' }, { type: 'garage', x: CAMP.x - 4, z: CAMP.z + 28, yaw: Math.PI / 2 },
    { type: 'cabin', x: CAMP.x - 10, z: CAMP.z - 30, yaw: 1.9 }, { type: 'flag', x: CAMP.x + 14, z: CAMP.z - 14, yaw: 0 }, { type: 'logs', x: CAMP.x - 26, z: CAMP.z + 50, yaw: 0.4 },
    { type: 'cabin', name: 'the Trapper\'s', x: VILLAGE.x, z: VILLAGE.z, yaw: -1.7 }, { type: 'cabin', x: VILLAGE.x + 10, z: VILLAGE.z + 44, yaw: -1.4 }, { type: 'cabin', x: VILLAGE.x + 30, z: VILLAGE.z - 34, yaw: -2.1 }, { type: 'garage', x: VILLAGE.x + 34, z: VILLAGE.z + 8, yaw: -Math.PI / 2 },
    { type: 'lookout', name: 'Frostbite Top', x: FROST.x + 12, z: FROST.z - 10, yaw: 0.4 },
    ...[[-250, -46, 0.4], [-222, -22, 2.1], [-255, -2, 1.2], [30, -118, 0.9], [66, -138, 2.6], [250, -98, 1.7], [286, -78, 0.2], [-120, 70, 2.9], [120, 250, 0.6]].map(([x, z, yaw]) => ({ type: 'icehut', x, z, yaw })),
  ],
  beacons: [
    { id: 0, name: 'Mid Ice', x: 110, z: -84 }, { id: 1, name: 'The Ring', x: -60, z: 243 }, { id: 2, name: 'The Buckle', x: -40, z: 26 }, { id: 3, name: 'Frostbite Top', x: FROST.x - 4, z: FROST.z + 2 },
    { id: 4, name: 'Overflow', x: -540, z: -690 }, { id: 5, name: 'Unbroken', x: -20, z: 716 }, { id: 6, name: "Trapper's", x: 616, z: -40 }, { id: 7, name: 'South Shore', x: -330, z: 494 }, { id: 8, name: 'West Bay', x: -640, z: 74 },
  ],
  races: [
    { id: 'iceroad', kind: 'rally', name: 'Ice Road', desc: 'Shore to shore on bare ice. It is not how fast you go: it is where you start to brake.',
      trail: 'Ice Road', from: [-640, 70], to: [600, -10], cps: 6, r: 11, par: { gold: 120, silver: 140, bronze: 165 }, prize: 1.6 },
    { id: 'icering', kind: 'circuit', name: 'The Ring', desc: 'Three laps of the circuit scraped on the lake. All of it is sideways.',
      trail: 'The Ring', laps: 3, cps: 5, r: 11, par: { gold: 260, silver: 305, bronze: 350 }, prize: 2 },
    { id: 'unbroken', kind: 'rally', name: 'Unbroken', desc: 'Over the south meadows through snow nobody has touched, on tyres let right down.',
      trail: 'Unbroken', from: [-369, 542], cps: 6, r: 11, par: { gold: 265, silver: 315, bronze: 360 }, prize: 3 },
  ],
  modes: { arena: { x: -100, z: -240, yaw: 0 }, hill: { x: FROST.x - 4, z: FROST.z + 2, r: 16, name: 'Frostbite Top' }, hillStart: [419, -606, 3.04] },
  gen: graded([], {
    track: (s, sl, x, z) => (x !== undefined && inLake(x, z) < 1.0 && !isle(x, z) ? SURFACE.ICE : trodden(SEED, 0.28)(s, sl, x, z)),
    plain: (x, z) => inLake(x, z) < 1.04 || !!flow(x, z),
    noField: (x, z) => inLake(x, z) < 1.2 || hyp(x - FROST.x, z - FROST.z) < 190,
    fine(x, z, h) {
      const e = inLake(x, z);
      if (e < 1.02) {
        // (a sheet of ice: level; its islands standing out of it, its ridge of broken plates, the banks the plough threw up)
        let f = LAKE_Y + 0.035 * fbm(x / 12, z / 12, 2, SEED + 40) + isle(x, z);
        const b = nearBuckle(x, z);
        if (b.d < 9) f += (0.35 + 1.1 * vnoise(b.s / 7, 0.4, SEED + 41)) * smoothstep(7.5, 1.2, b.d + 2.2 * vnoise(x / 3.1, z / 3.1, SEED + 42)) * smoothstep(0, 40, b.s);
        h = lerp(h, f, smoothstep(1.02, 0.992, e));
      }
      else h += drift(x, z, SEED) * ploughed(x, z, [CAMP.x + 26, CAMP.z + 10]);
      const q = flow(x, z);
      if (q) h -= 0.5 * smoothstep(16, 6, q.d);
      return h;
    },
    surface(x, z, h, sl, s) {
      const e = inLake(x, z);
      if (e < 0.995 && !isle(x, z)) {
        const b = nearBuckle(x, z).d;
        // (snow blown into long tongues across the sheet, and lying against its ridge)
        const w = fbm((x * 0.86 + z * 0.51) / 95, (-x * 0.51 + z * 0.86) / 17, 3, SEED + 43);
        return b < 5.5 ? (vnoise(x / 2.6, z / 2.6, SEED + 44) > 0.45 ? SURFACE.ICE : SURFACE.SNOW) : w > 0.12 ? SURFACE.SNOW : SURFACE.ICE;
      }
      if (s === SURFACE.ROCK) return sl > 0.8 || vnoise(x / 9, z / 9, SEED + 45) > 0.6 ? s : SURFACE.SNOW;
      return SURFACE.SNOW;
    },
    boulders(ctx, add, all) {
      const plate = (x, z, r, bury) => { add(x, z, r, bury); const b = all[all.length - 1]; b.block = Math.floor(R() * 6); b.rx *= 1.25; b.rz *= 0.55; b.ry *= 0.9; };
      // (plates of ice stood on end along the ridge: render/Rocks.js draws them as its stones are, under the snow)
      const { cellOf, trailD, trailW } = ctx, R = rng(SEED + 99);
      for (let i = 4; i < BUCKLE.length - 1; i++) for (let k = 0; k < 13; k++) {
        const t = R(), x = lerp(BUCKLE[i][0], BUCKLE[i + 1][0], t) + (R() - 0.5) * 11, z = lerp(BUCKLE[i][1], BUCKLE[i + 1][1], t) + (R() - 0.5) * 11, c = cellOf(x, z);
        if (inLake(x, z) > 0.98) continue;
        if (trailD(c) < trailW(c) + 0.7) { if (R() < 0.42) plate(x, z, 0.17 + 0.2 * R(), 0.45); } else plate(x, z, 0.35 + 0.95 * R() * R(), 0.35);
      }
    },
    trees(ctx) {
      taiga(ctx, (x, z, s) => {
        const e = inLake(x, z);
        if (e < 1.05) return isle(x, z) > 1.2 ? 0.55 : 0;
        if (hyp(x - CAMP.x, z - CAMP.z) < 58 || hyp(x - VILLAGE.x - 12, z - VILLAGE.z) < 62 || nearFlow(x, z).d < 17) return 0;
        // (the meadows in the south, open)
        const open = smoothstep(560, 640, z) * smoothstep(900, 820, z) * smoothstep(-560, -430, x) * smoothstep(560, 450, x);
        return (0.1 + 0.62 * smoothstep(-0.28, 0.12, fbm(x / 170, z / 170, 2, SEED + 46))) * (1 - 0.94 * open) * (s === SURFACE.ROCK ? 0.2 : 1);
      });
    },
    walls: { logs: (L, wall) => wall(L, -4.2, 0, 4.2, 0, 1.0), icehut: (L, wall) => wall(L, -0.7, 0, 0.7, 0, 1.05) },
  }),
});
