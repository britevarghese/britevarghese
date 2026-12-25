// Ultra Pro (world/maps/ultra.js), north-west: the Tailings. An open-cast mine in the forest that nobody closed: they
// switched the pumps off and walked away. The rains have had it since. A pit in steps with a brown lake in the bottom,
// heaps of spoil as steep as spoil lies, and a pond of slurry the size of a village with a crust on it like a floor.
//
//   Pit Road         in from the Maw, by the pithead, round to the east side
//   Haul Loop        round the rim of the pit, where the dumpers ran: potholes one could park in
//   Down the Hole    the ramp to the bottom, what the slides have left of it
//   Highwall         and out again up the slump in the south face, straight up through five benches
//   The Slurry       over the pond. It looks like a road. It is not
//   Dam Crest        round the pond on its own dam
//   Flooded Cut      the old drain: a slot in the rock, a truck and a half wide, full
//   Spoil Ridge      along the tops of the heaps
//   Back Way         round by the north
//   Overlook         a clay spur up to the hill the whole mine is seen from
import { SURFACE } from '../../physics/Surfaces.js';
import { graded } from './seams.js';
import { rng } from '../Noise.js';
import { KERALA_WALLS } from './kerala.js';
import { stretch, trailsOf } from './country.js';
import { SOAKED, SNAG, TROPIC, jungle, mix, winchTrunks, churned, oval, nearTo, rim, track, climb, flood, unmade, clamp, lerp, smoothstep, fbm, ridged, rounded, vnoise, hyp } from './monsoon.js';

const SEED = 9350;
export const TAILINGS_AT = [0, -2048];
const CAMP = { x: -60, z: 545 }, OVER = { x: 610, z: -790 };
/** The pit: its rim, how many benches, how high each (m); its lake's level over its floor. */
const PIT = { x: 300, z: -50, rx: 292, rz: 238, rot: -0.15 }, BENCHES = 5, BENCH = 11.5, RIM = 131;
const inPit = oval(PIT, 0.16);
/** Its steps: how far down (m) it is at e (oval's: 1 at the rim, 0 in the middle). */
const steps = (e, face = 0.2) => { const t = clamp((1 - e) / 0.72, 0, 1) * BENCHES, i = Math.min(BENCHES - 1, Math.floor(t)); return BENCH * (i + smoothstep(0, face, t - i)); };
/** The pond of slurry and the dam round it. */
const POND = { x: -480, z: -70, rx: 225, rz: 142, rot: 0.08 }, POND_Y = 126, inPond = oval(POND, 0.12);
/** The spoil: a ridge of heaps tipped one after another. */
const SPOIL = rounded([[-500, 175], [-570, 270], [-640, 390], [-610, 540], [-480, 640], [-340, 690]], 2), nearSpoil = nearTo(SPOIL, 130);
/** The drain: its middle line, and the level (m) of its floor. */
const CUT = rounded([[640, 505], [720, 420], [742, 300], [800, 190], [796, 60], [846, -60], [822, -190], [838, -300], [800, -400]], 3), nearCut = nearTo(CUT, 60), CUT_Y = 116.5;
const CUT_LEN = CUT.reduce((a, p, i) => (i ? a + hyp(p[0] - CUT[i - 1][0], p[1] - CUT[i - 1][1]) : 0), 0);
/** The slump in the pit's south face: from the lake's shore to the rim. */
const SLUMP = [[264, 36], [268, 62], [258, 104], [270, 146], [262, 190], [270, 232], [266, 268]], nearSlump = nearTo(SLUMP, 46);
/** The ramp: down round the pit from its north-west rim. */
const RAMP = Array.from({ length: 30 }, (_, i) => { const t = i / 29, a = 3.72 + 3.75 * t, e = lerp(1.05, 0.35, t); return [PIT.x + Math.cos(a) * PIT.rx * e, PIT.z + Math.sin(a) * PIT.rz * e]; });

export const tailingsGround = (x, z) => {
  const wx = x + 60 * fbm(x / 420, z / 420, 2, SEED + 1), wz = z + 60 * fbm(x / 420 - 2.4, z / 420 + 3.3, 2, SEED + 2);
  let h = 128 + 15 * fbm(wx / 330, wz / 330, 3, SEED + 3) + 5 * fbm(wx / 95, wz / 95, 2, SEED + 4) + 1.2 * fbm(x / 28, z / 28, 2, SEED + 5) - 34 * smoothstep(560, 1024, z);
  h += rim(x, z, { west: 115, north: 135, east: 105 }) * (0.65 + 0.5 * ridged(x / 200, z / 200, 3, SEED + 6));
  const o = hyp(x - OVER.x, z - OVER.z) * (1 + 0.15 * fbm(x / 90, z / 90, 2, SEED + 7));
  h += 60 * smoothstep(250, 16, o);
  const s = nearSpoil(x, z);
  if (s.d < 130) { const heap = 0.76 + 0.32 * Math.sin(s.s / 41) * Math.sin(s.s / 97 + 1), d = s.d * (1 + 0.16 * fbm(x / 30, z / 30, 2, SEED + 8)); h += 36 * heap * smoothstep(-20, 210, s.s) * clamp(1.06 - d / 58, 0, 1) ** 0.92; }
  // (the ground round the pit, level: where the dumpers turned)
  const e = inPit(x, z);
  if (e < 1.75) h = lerp(h, RIM + 1.6 * fbm(x / 45, z / 45, 2, SEED + 9), smoothstep(1.75, 1.15, e));
  if (e < 1) {
    const slump = nearSlump(x, z), w = smoothstep(26, 9, slump.d);
    let down = steps(e + 0.018 * fbm(x / 13, z / 13, 2, SEED + 10));
    if (w > 0) down = lerp(down, BENCH * BENCHES * clamp((1 - e) / 0.72, 0, 1) + 1.1 * fbm(x / 8, z / 8, 2, SEED + 11), w * 0.86);
    h -= down + 4.5 * smoothstep(0.32, 0.1, e);
  }
  const p = inPond(x, z);
  if (p < 1.8) {
    h = lerp(h, POND_Y + 0.5, smoothstep(1.85, 1.42, p));
    h += 5.4 * smoothstep(1.46, 1.24, p) * smoothstep(0.99, 1.2, p);
    h = lerp(h, POND_Y - 1.2, smoothstep(1.12, 0.98, p));
  }
  const c = nearCut(x, z);
  if (c.d < 24) {
    // (its floor dug level, whatever the hill over it does; a ramp down at either end)
    const floor = lerp(h, CUT_Y + 0.16 * fbm(x / 17, z / 17, 2, SEED + 12), smoothstep(0, 85, c.s) * smoothstep(CUT_LEN, CUT_LEN - 85, c.s));
    h = lerp(h, Math.min(h, floor), smoothstep(8.6, 3.9, c.d + 0.9 * fbm(x / 8, z / 8, 2, SEED + 13)));
  }
  const d = hyp(x - CAMP.x, z - CAMP.z);
  return d < 150 ? lerp(h, 122, smoothstep(150, 48, d)) : h;
};

const DAM = Array.from({ length: 26 }, (_, i) => { const a = 0.42 + 4.95 * i / 25, c = Math.cos(POND.rot), s = Math.sin(POND.rot), u = Math.cos(a) * POND.rx * 1.22, v = Math.sin(a) * POND.rz * 1.22; return [POND.x + u * c - v * s, POND.z + u * s + v * c]; });
export const TAILINGS_ROUTES = {
  'Pit Road': track([[-380, 1024], [-350, 850], [-230, 660], [CAMP.x, CAMP.z + 34], [130, 470], [330, 400], [500, 420], [640, 505]], { width: 2.4, extend: [8, 0], routeGrade: 0.18 }),
  'Haul Loop': track([[500, 420, 'Pit Road'], [640, 270], [668, 40], [690, -170], [660, -340], [520, -400], [300, -400], [80, -380], [-40, -260], [-90, -60], [-80, 170], [-30, 380], [CAMP.x + 40, CAMP.z + 16]], { width: 2.5, wander: 4 }),
  'Flooded Cut': track([[640, 505, 'Pit Road'], ...CUT.slice(1), [660, -340, 'Haul Loop']], { width: 2.1, wander: 0, cut: 1, routeGrade: 0.7, grade: 0.4, ford: 0.7 }),
  'Down the Hole': climb([[-40, -260, 'Haul Loop'], ...RAMP.slice(1), SLUMP[0]], { natural: false, width: 2.6, grade: 0.24, smooth: 14, cut: 9, shoulder: 5 }),
  'Highwall': climb([...SLUMP, [280, 330], [330, 400, 'Pit Road']], { width: 2.4, grade: 0.72, smooth: 5, cut: 0.8 }),
  'The Slurry': climb([[-90, -60, 'Haul Loop'], [-170, -66], [-250, -58], [-330, -78], [-420, -62], [-510, -80], [-600, -66], [-690, -84], [-750, -90]], { width: 2.5, grade: 0.4, smooth: 6, cut: 1 }),
  'Dam Crest': climb([[-90, -60, 'Haul Loop'], [-160, -30], ...DAM, [-170, -140], [-90, -60, 'Haul Loop']], { natural: false, width: 2, grade: 0.4, smooth: 8, cut: 1.5 }),
  'Spoil Ridge': climb([[POND.x - 10, 92, 'Dam Crest'], ...SPOIL, [-230, 660, 'Pit Road']], { width: 2, grade: 0.55, smooth: 6, cut: 1 }),
  'Back Way': track([[300, -400, 'Haul Loop'], [330, -560], [180, -720], [-60, -760], [-300, -700], [-480, -520], [-520, -360], [-480, -237, 'Dam Crest']], { wander: 4 }),
  'Overlook': climb([[330, -560, 'Back Way'], [400, -600], [455, -640], [510, -690], [560, -740], [OVER.x - 8, OVER.z + 8]], { width: 2.3, grade: 0.62 }),
};

const mine = (x, z) => Math.min(inPit(x, z) / 1.35, inPond(x, z) / 1.45, nearSpoil(x, z).d / 85);
const tint = (x, z, layer, h, c) => {
  const v = 0.9 + 0.18 * vnoise(x / 19, z / 19, SEED + 30), bare = smoothstep(1.15, 0.85, mine(x, z)), pond = smoothstep(1.12, 1, inPond(x, z));
  // (the mine's earth grey and ochre in its beds; its slurry the grey of wet cement; the forest's clay brown)
  const bed = 0.5 + 0.5 * Math.sin(h / 3.1 + 1.5 * fbm(x / 60, z / 60, 2, SEED + 31));
  // (its textures are red clay's: these turn them)
  const mineC = layer === 'dirt' || layer === 'mud' ? [lerp(0.7, 0.92, bed), lerp(0.98, 1.0, bed), lerp(1.12, 0.92, bed)] : [lerp(0.92, 1.1, bed), lerp(0.92, 0.94, bed), lerp(0.96, 0.76, bed)];
  const base = layer === 'grass' ? [0.76, 0.88, 0.6] : layer === 'mud' ? [0.92, 0.72, 0.6] : layer === 'dirt' ? [0.84, 0.68, 0.58] : [0.9, 0.84, 0.76];
  for (let i = 0; i < 3; i++) { let k = lerp(base[i], layer === 'grass' ? base[i] : mineC[i], bare); if (layer === 'mud') k = lerp(k, [0.86, 1.95, 3.1][i], pond); c[i] *= k * v; }
};

/** What its ground is, but beside its tracks. */
function lie(x, z, h, sl, s) {
  const p = inPond(x, z), e = inPit(x, z), sp = nearSpoil(x, z).d, c = nearCut(x, z);
  if (p < 1.02) return SURFACE.MUD;
  if (p < 1.4) return vnoise(x / 8, z / 8, SEED + 20) > 0.35 ? SURFACE.GRAVEL : SURFACE.DIRT;
  if (c.d < 11 && c.s > 20 && c.s < CUT_LEN - 20) return c.d < 5 ? SURFACE.MUD : SURFACE.ROCK;
  if (e < 1.04) {
    const sm = nearSlump(x, z).d;
    if (sm < 17) return sl < 0.2 ? SURFACE.MUD : SURFACE.DIRT;
    if (sl > 0.62) return SURFACE.ROCK;
    return e < 0.32 || vnoise(x / 14, z / 14, SEED + 21) > 0.6 ? SURFACE.MUD : vnoise(x / 9, z / 9, SEED + 22) > 0.5 ? SURFACE.GRAVEL : SURFACE.DIRT;
  }
  if (e < 1.32) return vnoise(x / 15, z / 15, SEED + 23) > 0.5 ? SURFACE.MUD : SURFACE.DIRT;
  if (sp < 66) return vnoise(x / 10, z / 10, SEED + 24) > 0.42 ? SURFACE.GRAVEL : SURFACE.DIRT;
  if (hyp(x - CAMP.x, z - CAMP.z) < 42 + 9 * fbm(x / 13, z / 13, 2, SEED + 25)) return vnoise(x / 9, z / 9, SEED + 26) > 0.5 ? SURFACE.GRAVEL : SURFACE.MUD;
  if (s === SURFACE.ROCK || s === SURFACE.GRAVEL) return s;
  return sl < 0.24 && fbm(x / 38, z / 38, 2, SEED + 27) > 0.26 ? SURFACE.MUD : s;
}

export const TAILINGS = stretch({
  ...SOAKED, id: 'tailings', name: 'The Tailings', short: 'Tailings', seed: SEED, water: { peat: 0.5 },
  blurb: 'An abandoned open-cast mine: a flooded pit in five benches, spoil heaps, and a pond of slurry.',
  station: { x: CAMP.x, z: CAMP.z, name: 'Pithead Camp' }, spawn: { x: CAMP.x + 8, z: CAMP.z + 28, yaw: Math.PI / 2 }, dealer: 'Pithead Camp',
  baseHeight: tailingsGround, roughOf: (h) => clamp((h - 90) / 130, 0.3, 0.8), tint, tintRange: 3.4, under: { ...SOAKED.under, reed: 0.16 },
  mudFields: 1.4, rockFields: 0.8, looseRocks: 4,
  mudTint: [0.17, 0.12, 0.08],
  dust: { [SURFACE.MUD]: [0.24, 0.17, 0.12], [SURFACE.DIRT]: [0.34, 0.24, 0.17], [SURFACE.SAND]: [0.42, 0.34, 0.24], [SURFACE.ROAD]: [0.3, 0.29, 0.27] },
  deepBogs: [
    { soft: 3.4, bed: 2.4, name: 'The Weighbridge', on: 'Pit Road', near: [-300, 760], r: 30 }, { soft: 4.2, bed: 2.7, name: 'Dumper\'s Grave', on: 'Haul Loop', near: [-60, -210], r: 34 }, { soft: 3.8, bed: 2.5, name: 'Wheel Wash', on: 'Haul Loop', near: [668, 20], r: 30 },
    { soft: 11, bed: 8, name: 'Thin Crust', on: 'The Slurry', near: [-350, -75], r: 58 }, { soft: 15, bed: 11.5, name: 'No Crust', on: 'The Slurry', near: [-540, -76], r: 76 },
    { soft: 4, bed: 2.6, name: 'Silt Trap', on: 'Flooded Cut', near: [796, 60], r: 16 },
    { soft: 5.5, bed: 3.8, name: 'Sump', on: 'Down the Hole', near: [240, 6], r: 30 }, { soft: 4, bed: 2.7, name: 'Settling Pond', on: 'Back Way', near: [-60, -760], r: 36 },
  ],
  trails: trailsOf('tailings', TAILINGS_ROUTES),
  strays: [['car', -362, -92, 0.7, 0.7, 0.12], ['car', -528, -60, 3.3, 0.9, -0.14], ['car', 34, -262, 1.9, 0.3], ['rustdrum', -560, -92, 0.6, 0.4, 0.5], ['drum', -340, -62, 2, 0.45, 0.3], ['tyre', -55, -232, 1.2, 0.05], ['car', 652, 36, 2.6, 0.42, 0.08],
    ['tyre', -74, -236, 0.4], ['rustdrum', 208, 512, 1.4], ['drum', 212, 514, 0.2]],
  landmarks: [
    { type: 'station', style: 'kerala', x: CAMP.x, z: CAMP.z, yaw: 0, sign: 'PITHEAD CAMP' }, { type: 'garage', style: 'kerala', x: CAMP.x - 27, z: CAMP.z - 2, yaw: 0 },
    { type: 'chaistall', x: CAMP.x - 50, z: CAMP.z + 10, yaw: 0.6 }, { type: 'house', x: CAMP.x - 14, z: CAMP.z - 36, yaw: 0.1 }, { type: 'house', x: CAMP.x + 14, z: CAMP.z - 40, yaw: -0.2 }, { type: 'flag', x: CAMP.x + 16, z: CAMP.z - 4, yaw: 0 },
    { type: 'mine', name: 'Adit No. 2', x: 207, z: -697, yaw: 0.35 }, { type: 'lookout', name: 'the Overlook', x: OVER.x + 16, z: OVER.z - 8, yaw: 2.3 },
  ],
  beacons: [
    { id: 0, name: 'The Sump', x: 263, z: 32 }, { id: 1, name: 'No Crust', x: -540, z: -72 }, { id: 2, name: 'Overlook', x: OVER.x - 4, z: OVER.z + 2 }, { id: 3, name: 'Spoil Ridge', x: -622, z: 440 },
    { id: 4, name: 'Flooded Cut', x: 797, z: 100 }, { id: 5, name: 'Settling Pond', x: -60, z: -752 }, { id: 6, name: 'Highwall', x: 264, z: 190 }, { id: 7, name: 'Pit View', x: 305, z: 408 }, { id: 8, name: 'Old Gate', x: -352, z: 856 },
  ],
  races: [
    { id: 'theslurry', kind: 'rally', name: 'The Slurry', desc: 'Five hundred metres over the pond. The crust holds a man. It does not hold a truck.',
      trail: 'The Slurry', from: [-170, -66], to: [-690, -84], cps: 5, r: 11, par: { gold: 170, silver: 280, bronze: 480 }, prize: 6 },
    { id: 'highwall', kind: 'rally', name: 'Highwall', desc: 'From the lake in the bottom of the pit to the rim, straight up through five benches.',
      trail: 'Highwall', cps: 4, r: 10, par: { gold: 70, silver: 110, bronze: 220 }, prize: 4.5 },
    { id: 'floodedcut', kind: 'rally', name: 'Flooded Cut', desc: 'Eight hundred metres of slot full of water, a truck and a half wide. No way to turn round.',
      trail: 'Flooded Cut', from: [720, 420], to: [800, -400], cps: 5, r: 9, par: { gold: 150, silver: 220, bronze: 350 }, prize: 4 },
  ],
  modes: { arena: { x: 180, z: 640, yaw: 0 }, hill: { x: OVER.x - 4, z: OVER.z + 4, r: 16, name: 'the Overlook' }, hillStart: [259, -609, 1.03], hillPar: { gold: 180, silver: 240, bronze: 320 } },
  gen: graded([], {
    track: unmade,
    // (the drain is obstacle enough: what is in it is under the water)
    plain: (x, z) => nearCut(x, z).d < 12 && nearCut(x, z).s > 40 && nearCut(x, z).s < CUT_LEN - 40,
    noField: (x, z, r) => mine(x, z) < 1.15 || nearCut(x, z).d < 55 || hyp(x - OVER.x, z - OVER.z) < 170,
    prepare({ K, coarseAt }) { K.sump = RIM - BENCH * BENCHES + 0.1; },
    fine(x, z, h) {
      const p = inPond(x, z);
      // (the pond: flat as a floor, cracked, sagging where something went through)
      if (p < 1.03) h = lerp(h, POND_Y + 0.09 * fbm(x / 7, z / 7, 2, SEED + 40) - 0.35 * smoothstep(0.25, 0.6, fbm(x / 31, z / 31, 2, SEED + 41)), smoothstep(1.03, 0.95, p));
      // (the drain's floor, level under its water: over the roughness the ground is given)
      const c = nearCut(x, z);
      if (c.d < 8) h = lerp(h, CUT_Y + 0.17 * fbm(x / 15, z / 15, 2, SEED + 43), smoothstep(8, 4.4, c.d) * smoothstep(60, 95, c.s) * smoothstep(CUT_LEN - 60, CUT_LEN - 95, c.s));
      const e = inPit(x, z);
      if (e < 0.9) h += 0.45 * fbm(x / 7, z / 7, 2, SEED + 42) * smoothstep(0.9, 0.8, e);
      return h;
    },
    water(ctx) {
      const { K, waterRes, setWater } = ctx;
      for (let x = PIT.x - PIT.rx; x <= PIT.x + PIT.rx; x += waterRes) for (let z = PIT.z - PIT.rx; z <= PIT.z + PIT.rx; z += waterRes) if (inPit(x, z) < 0.42) setWater(x, z, K.sump);
      // (the drain, full to its overflow)
      const x0 = Math.min(...CUT.map((p) => p[0])) - 10, x1 = Math.max(...CUT.map((p) => p[0])) + 10;
      for (let x = Math.floor(x0 / waterRes) * waterRes; x <= x1; x += waterRes) for (let z = -400; z <= 505; z += waterRes) { const c = nearCut(x, z); if (c.d < 9 && c.s > 50 && c.s < CUT_LEN - 50) setWater(x, z, CUT_Y + 0.36); }
      // (rain lying on the slurry where it sags)
      for (let x = POND.x - 250; x <= POND.x + 250; x += waterRes) for (let z = POND.z - 250; z <= POND.z + 250; z += waterRes) if (inPond(x, z) < 1.02) setWater(x, z, POND_Y - 0.66);
    },
    surface: (x, z, h, sl, s, idx, ctx) => churned(ctx, idx, x, z, sl, lie(x, z, h, sl, s), SEED),
    boulders(ctx, add) {
      // (what has fallen off the benches, at the foot of each)
      const { trailD, trailW, cellOf } = ctx, R = rng(SEED + 99);
      for (let i = 0; i < 620; i++) {
        const a = R() * 6.283, k = Math.floor(R() * BENCHES), e = 1 - (k + 0.28 + 0.2 * R()) / BENCHES * 0.72, x = PIT.x + Math.cos(a) * PIT.rx * e, z = PIT.z + Math.sin(a) * PIT.rz * e, c = cellOf(x, z);
        if (trailD(c) < trailW(c) + 1.2 || nearSlump(x, z).d < 12) continue;
        add(x, z, 0.3 + 1.2 * R() * R(), 0.3);
      }
    },
    trees(ctx) {
      jungle(ctx, {
        density(x, z) {
          if (hyp(x - CAMP.x, z - CAMP.z) < 48 || nearCut(x, z).d < 10) return 0;
          const m = mine(x, z);
          // (coming back on the old workings: bamboo and scrub on the benches and the heaps)
          if (m < 1.05) return inPond(x, z) < 1.12 || inPit(x, z) < 0.34 ? 0 : 0.045;
          return (0.34 + 0.44 * smoothstep(-0.25, 0.15, fbm(x / 170, z / 170, 2, SEED + 28))) * smoothstep(1.02, 1.3, m);
        },
        kind: (pick, x, z) => (mine(x, z) < 1.05 ? (pick < 0.6 ? TROPIC.bamboo : pick < 0.8 ? SNAG : TROPIC.mango) : mix(pick)),
      });
      winchTrunks(ctx, (x, z) => nearCut(x, z).d < 10);
    },
    walls: KERALA_WALLS,
  }),
});
