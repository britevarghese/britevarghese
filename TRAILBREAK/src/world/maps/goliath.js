// Goliath: a hole in the ground a kilometre across, and it is still being dug. One map: the pit in its steps, the road
// down round them, the tips, the crusher and the belts, and the trucks that go up and down all day and night with two
// hundred tonnes on their backs (world/Haulers.js). They do not stop. They cannot see you.
//
//   Mine Road       in from the highway to the offices
//   Haul Road       from the crusher down round the pit to the shovel: wide, smooth, theirs
//   Rim Track       all the way round the edge, inside the bund
//   Bench Six       a shelf half way down, round the north wall, over what has fallen on it
//   Old Ramp        the first way in, twenty years shut, down to the haul road: half of it has gone on without anybody
//   Shot Rock       across the ground they blasted yesterday
//   Tip Head        up the spoil tips and along their edges
//   Belt Road       under the conveyors, round the stockpiles
//   The Sump        round the green water at the bottom, where all the mud ends
//
// How it drives: the haul road is the best road in the game and the worst place to be slow: keep left, keep moving, and
// give way to anything with wheels taller than you are. Off it is blasted rock with edges, dust to the axles, and on the
// tips loose fill at the angle it stopped at.
import { SURFACE } from '../../physics/Surfaces.js';
import { graded } from './seams.js';
import { rng } from '../Noise.js';
import { stretch, trailsOf } from './country.js';
import { WILD, oval, nearTo, rim, track, climb, clamp, lerp, smoothstep, fbm, ridged, vnoise, hyp } from './wildland.js';

const SEED = 70910;
export const GOLIATH_AT = [0, 0];
const OFFICE = { x: -640, z: 560 };
/** The pit: its middle, how wide each way at the top and on the floor, how deep, how high each step is and how broad its shelf. */
export const PIT = { x: 90, z: -60, rx: 520, rz: 440, floor: 0.235, deep: 150, step: 15 };
const TOP = 172, CRUSHER = { x: 640, z: 430 };
const pitE = (x, z) => { const dx = (x - PIT.x) / PIT.rx, dz = (z - PIT.z) / PIT.rz, a = Math.atan2(dz, dx); return hyp(dx, dz) * (1 + 0.05 * Math.sin(a * 2 + 0.7) + 0.035 * Math.sin(a * 3 - 1.1) + 0.02 * Math.sin(a * 7)); };
/** Where the haul road runs: from the tip at the crusher along to the rim, then round and down, a turn and a bit, to the shovel. */
export const HAUL = (() => {
  const out = [[CRUSHER.x - 26, CRUSHER.z + 6], [CRUSHER.x - 60, CRUSHER.z - 4], [CRUSHER.x - 100, CRUSHER.z - 40], [CRUSHER.x - 116, CRUSHER.z - 96]], a0 = 0.62, turns = 1.3, n = 46;
  for (let i = 0; i <= n; i++) { const t = i / n, a = a0 - t * turns * 2 * Math.PI, e = lerp(1.0, PIT.floor + 0.035, t), k = 1 + 0.05 * Math.sin(a * 2 + 0.7) + 0.035 * Math.sin(a * 3 - 1.1) + 0.02 * Math.sin(a * 7); out.push([PIT.x + Math.cos(a) * PIT.rx * e / k, PIT.z + Math.sin(a) * PIT.rz * e / k].map((v) => Math.round(v * 10) / 10)); }
  return out;
})();
export const SHOVEL = (() => { const [a, b] = HAUL.slice(-2), l = hyp(b[0] - a[0], b[1] - a[1]); return { x: Math.round(b[0] + (b[0] - a[0]) / l * 17), z: Math.round(b[1] + (b[1] - a[1]) / l * 17) }; })();
const nearHaul = nearTo(HAUL, 60), SUMP = { x: 74, z: -66, rx: 62, rz: 44, rot: 0.4 }, inSump = oval(SUMP, 0.2);
/** The tips: [x, z, rx, rz, turned, how high], each run out from its back in lifts. */
const TIPS = [[-420, -660, 230, 130, 0.2, 40], [-120, -770, 170, 110, -0.1, 30], [700, -620, 190, 150, 0.5, 46]].map(([x, z, rx, rz, rot, y]) => Object.assign(oval({ x, z, rx, rz, rot }, 0.12), { y, x, z }));
/** The stockpiles: cones of crushed ore under the belts' heads. */
export const PILES = [[790, 610, 46, 27], [690, 690, 40, 23], [860, 500, 36, 21]];
const SHOT = { x: -350, z: 430, rx: 104, rz: 74, rot: 0.35 }, inShot = oval(SHOT, 0.3);

/** Up the pit's wall from its floor (0) to the rim (1): steps, each face steep and each shelf nearly level. */
const steps = (t) => { const n = PIT.deep / PIT.step, u = clamp(t, 0, 1) * n, i = Math.floor(u), f = u - i; return (i + smoothstep(0.56, 0.98, f) + 0.045 * Math.min(1, f / 0.56) * (f < 0.56 ? 1 : 1 - smoothstep(0.56, 0.7, f))) / n; };
export const goliathGround = (x, z) => {
  let h = TOP + 6 * fbm(x / 300, z / 300, 3, SEED + 1) + 1.6 * fbm(x / 70, z / 70, 2, SEED + 2);
  h += rim(x, z, { west: 46, east: 40, north: 60, south: 24 }, 850) * (0.7 + 0.5 * ridged(x / 230, z / 230, 3, SEED + 3));
  for (const o of TIPS) { const e = o(x, z); if (e < 1.25) { const lift = (q, y) => y * smoothstep(q + 0.17, q - 0.05, e); h += lift(1.0, o.y * 0.5) + lift(0.68, o.y * 0.5) + 1.1 * ridged(x / 13, z / 13, 2, SEED + 4) * smoothstep(1.1, 0.9, e); } }
  for (const [px, pz, r, y] of PILES) { const d = hyp(x - px, z - pz); if (d < r) h += y * Math.max(0, 1 - d / r) ** 1.02; }
  const e = pitE(x + 5 * fbm(x / 40, z / 40, 2, SEED + 5), z + 5 * fbm(x / 40 + 9, z / 40, 2, SEED + 6));
  if (e < 1.12) {
    // (the bund round its edge; the steps; the floor)
    const wall = clamp((e - PIT.floor) / (1 - PIT.floor), 0, 1), inside = TOP - PIT.deep + PIT.deep * steps(wall) + 0.7 * fbm(x / 23, z / 23, 2, SEED + 7);
    h = e < 1 ? lerp(inside, h, smoothstep(0.985, 1.0, e)) : h + 2.2 * smoothstep(1.0, 1.008, e) * smoothstep(1.03, 1.018, e);
    // (the north-west wall has come down on itself: a slope of broken rock where three steps were)
    const a = Math.atan2(z - PIT.z, x - PIT.x), slump = smoothstep(0.34, 0.1, Math.abs(a + 2.35)) * smoothstep(0.98, 0.8, e) * smoothstep(0.42, 0.6, e); if (slump > 0) h = lerp(h, TOP - PIT.deep + PIT.deep * wall + 5 * fbm(x / 28, z / 28, 3, SEED + 8), slump * 0.85);
  }
  const s = inSump(x, z); if (s < 1.6) h = lerp(TOP - PIT.deep - 3.4 + 4.2 * smoothstep(0.45, 1.05, s), h, smoothstep(1.05, 1.5, s));
  const o = inShot(x, z); if (o < 1.3) h += smoothstep(1.2, 0.8, o) * (1.6 + 1.5 * ridged(x / 11, z / 11, 2, SEED + 9));
  for (const [p, y, r0, r1] of [[OFFICE, TOP + 1, 150, 62], [CRUSHER, TOP, 120, 52], [SHOVEL, TOP - PIT.deep, 60, 28]]) { const d = hyp(x - p.x, z - p.z); if (d < r0) h = lerp(h, y, smoothstep(r0, r1, d)); }
  return h;
};
export const SUMP_Y = TOP - PIT.deep - 0.9;
const at = (a, e) => { const k = 1 + 0.05 * Math.sin(a * 2 + 0.7) + 0.035 * Math.sin(a * 3 - 1.1) + 0.02 * Math.sin(a * 7); return [PIT.x + Math.cos(a) * PIT.rx * e / k, PIT.z + Math.sin(a) * PIT.rz * e / k].map((v) => Math.round(v * 10) / 10); };
const arc = (a0, a1, e, n = 16) => Array.from({ length: n + 1 }, (_, i) => at(lerp(a0, a1, i / n), typeof e === 'function' ? e(i / n) : e));

export const GOLIATH_ROUTES = {
  'Mine Road': climb([[-660, 1024], [-650, 900], [-640, 760], [OFFICE.x + 6, OFFICE.z + 34]], { kind: 'road', width: 4, natural: false, grade: 0.1, cut: 5, smooth: 14, extend: [8, 0], surface: SURFACE.GRAVEL }),
  'Haul Road': climb(HAUL, { kind: 'road', width: 10.5, natural: false, grade: 0.115, cut: 34, shoulder: 8, smooth: 26, level: true, surface: SURFACE.GRAVEL }),
  'Site Road': climb([[OFFICE.x + 6, OFFICE.z + 34, 'Mine Road'], [-500, 610], [-300, 600], [-60, 580], [180, 560], [380, 530], [500, 490], [CRUSHER.x - 76, CRUSHER.z + 22], [CRUSHER.x - 60, CRUSHER.z - 4, 'Haul Road']], { kind: 'road', width: 4, natural: false, grade: 0.12, cut: 6, smooth: 16, surface: SURFACE.GRAVEL }),
  'Rim Track': climb([[CRUSHER.x - 116, CRUSHER.z - 60, 'Haul Road'], ...arc(0.52, -3.05, 1.1, 34), ...arc(-3.2, -4.6, (t) => lerp(1.1, 1.13, t), 14), [180, 560, 'Site Road']], { width: 2.3, natural: false, grade: 0.2, cut: 4, smooth: 6 }),
  'Bench Six': climb([...arc(-0.9, -2.44, (t) => lerp(0.655, 0.66, t), 20), [...HAUL[22], 'Haul Road']], { width: 2.2, natural: false, grade: 0.26, cut: 4, smooth: 5 }),
  'Old Ramp': climb([[...at(-4.2, 1.1), 'Rim Track'], ...arc(-4.26, -5.2, (t) => lerp(1.0, 0.51, t), 18), [...HAUL[37], 'Haul Road']], { width: 2.4, natural: false, grade: 0.3, cut: 9, smooth: 5 }),
  'Shot Rock': track([[-500, 610, 'Site Road'], [-470, 520], [-410, 450], [-360, 390], [-300, 420], [-270, 490], [-190, 520], [-60, 580, 'Site Road']], { width: 2.1, routeGrade: 0.24, wander: 3 }),
  'Tip Head': track([at(-2.35, 1.1), [-330, -520], [-470, -580], [-560, -680], [-420, -690], [-270, -690], [-130, -760], [20, -740], at(-1.75, 1.1)], { width: 2.3, routeGrade: 0.26, wander: 2, cut: 4 }),
  'Belt Road': track([[CRUSHER.x - 76, CRUSHER.z + 22, 'Site Road'], [640, 560], [720, 620], [740, 730], [850, 690], [900, 580], [820, 440], [740, 380], [CRUSHER.x - 100, CRUSHER.z - 40, 'Haul Road']], { width: 2.4, routeGrade: 0.2, wander: 2 }),
  'East Tip': track([at(-0.45, 1.1), [700, -330], [760, -480], [840, -600], [740, -690], [600, -640], [580, -500], at(-0.75, 1.1)], { width: 2.2, routeGrade: 0.26, wander: 2, cut: 4 }),
  'The Sump': climb([[...HAUL[HAUL.length - 5], 'Haul Road'], ...arc(-7.2, -12.1, 0.215, 20)], { width: 2.2, natural: false, grade: 0.26, cut: 2, smooth: 5 }),
};

const wetFloor = (x, z) => smoothstep(1.75, 1.05, inSump(x, z) + 0.25 * fbm(x / 21, z / 21, 2, SEED + 20));
/** The ore lies in bands across the pit's walls: red, purple, black, ochre, one over the other. */
const BANDS = [[1.18, 0.82, 0.68], [0.92, 0.66, 0.66], [0.6, 0.52, 0.52], [1.3, 1.0, 0.7], [1.08, 0.74, 0.6], [0.78, 0.62, 0.6]];
const tint = (x, z, layer, h, c) => {
  const v = 0.9 + 0.2 * vnoise(x / 24, z / 24, SEED + 30), e = pitE(x, z);
  let k = layer === 'grass' ? [1.0, 0.9, 0.72] : layer === 'dirt' ? [1.12, 0.86, 0.72] : layer === 'gravel' ? [1.0, 0.86, 0.76] : layer === 'mud' ? [1.05, 0.86, 0.76] : layer === 'sand' ? [0.8, 0.6, 0.5] : [1.02, 0.88, 0.8];
  if (e < 1.02 && layer !== 'mud') { const b = (h + 0.05 * x + 5 * fbm(x / 90, z / 90, 2, SEED + 31)) / 13, i = Math.floor(b), A = BANDS[((i % 6) + 6) % 6], B = BANDS[(((i + 1) % 6) + 6) % 6], t = smoothstep(0.6, 1, b - i); k = k.map((q, j) => q * lerp(A[j], B[j], t)); }
  // (the crushed ore, nearly black; the haul road paler, rolled and watered)
  for (const [px, pz, r] of PILES) if (hyp(x - px, z - pz) < r + 3) k = [0.5, 0.4, 0.4];
  for (let i = 0; i < 3; i++) c[i] *= k[i] * v;
};
const LAMPS = [[OFFICE.x + 30, OFFICE.z + 44], [CRUSHER.x - 84, CRUSHER.z + 56], [CRUSHER.x + 34, CRUSHER.z - 44], at(0.5, 1.045), at(-0.6, 1.045), at(-1.7, 1.045), at(-2.7, 1.045), at(-3.7, 1.045), at(-4.9, 1.045), [SHOVEL.x - 34, SHOVEL.z + 26], [SHOVEL.x + 52, SHOVEL.z + 34], at(1.2, 0.27), at(-2.4, 0.68), at(-0.9, 0.66), [720, 560], [860, 640]];

export const GOLIATH = stretch({
  ...WILD, id: 'goliath', name: 'Goliath', short: 'Goliath', seed: SEED, res: 1, ground: 'mine', trees: 'savanna', young: null, build: 'field',
  blurb: 'A working pit a kilometre wide and ten steps deep, its tips, its belts, and haul trucks the size of houses.',
  altitude: 640,
  station: { x: OFFICE.x, z: OFFICE.z, name: 'Goliath Site Office' }, spawn: { x: OFFICE.x + 22, z: OFFICE.z + 30, yaw: Math.PI / 2 }, dealer: 'Goliath Site Office',
  sheer: 14, baseHeight: goliathGround, roughOf: () => 0.1, tint, tintRange: 2, rockTint: true, loose: SURFACE.SAND, powder: (x, z) => 1 + 1.1 * smoothstep(0.45, 0.75, vnoise(x / 33, z / 33, SEED + 60)), trodden: 1.1,
  haul: { path: HAUL, on: 'Haul Road', trucks: 5, lane: 5 },
  farWoods: 0.05, trailWoods: false, bareTracks: true, under: { bush: 0.25, fern: 0, reed: 0 }, farLand: [0.33, 0.21, 0.13], farGround: { low: 'grass' }, windDir: [0.9, 0.4], crossings: true,
  mudTracks: 0.04, puddles: 1, mudFields: 0, deepMud: 1.7, rockRelief: true, tors: 0, talus: 0.5, looseRocks: 4, rockFields: 0.4, dustiness: 1.7, roadSurface: SURFACE.GRAVEL, mudTint: [0.33, 0.19, 0.13],
  pads: { ...WILD.pads, crusher: 0, conveyor: 0, shovel: 0, floodlight: 0, workshop: 24, tank: 9, wreck: 3 },
  roadside: { ...WILD.roadside, markers: 80, gauges: false },
  dust: { ...WILD.dust, [SURFACE.DIRT]: [0.52, 0.3, 0.2], [SURFACE.GRAVEL]: [0.5, 0.33, 0.24], [SURFACE.SAND]: [0.55, 0.36, 0.25], [SURFACE.ROCK]: [0.42, 0.29, 0.24], [SURFACE.GRASS]: [0.48, 0.35, 0.24], [SURFACE.MUD]: [0.3, 0.17, 0.12] },
  atmosphere: { fog: 0.0007, cover: 0.7 }, air: { fog: 0.0007, cover: 0.7, sun: 1.04, sat: 1.06, fade: 230 },
  plumes: [[CRUSHER.x + 20, CRUSHER.z + 4, 'dust', 1.1, 6], [CRUSHER.x + 4, CRUSHER.z - 2, 'dust', 0.8, 1], ...PILES.map(([x, z]) => [x, z, 'dust', 0.6, 1]), [SHOVEL.x + 8, SHOVEL.z + 4, 'dust', 0.8, 1], [OFFICE.x - 70, OFFICE.z - 24, 'smoke', 0.7, 8]],
  trails: trailsOf('goliath', GOLIATH_ROUTES),
  landmarks: [
    { type: 'station', x: OFFICE.x, z: OFFICE.z, yaw: 0, sign: 'GOLIATH SITE OFFICE' }, { type: 'garage', x: OFFICE.x - 32, z: OFFICE.z + 4, yaw: 0 }, { type: 'cabin', x: OFFICE.x + 28, z: OFFICE.z - 18, yaw: -0.2 }, { type: 'cabin', x: OFFICE.x + 38, z: OFFICE.z - 8, yaw: -0.2 }, { type: 'cabin', x: OFFICE.x - 26, z: OFFICE.z - 26, yaw: 0.3 }, { type: 'flag', x: OFFICE.x + 15, z: OFFICE.z + 9, yaw: 0 },
    { type: 'workshop', name: 'the truck shop', x: OFFICE.x - 84, z: OFFICE.z - 40, yaw: 0.5 }, { type: 'tank', x: OFFICE.x + 66, z: OFFICE.z - 40, yaw: 0 }, { type: 'tank', x: OFFICE.x + 80, z: OFFICE.z - 30, yaw: 0 },
    { type: 'crusher', name: 'the crusher', x: CRUSHER.x + 14, z: CRUSHER.z + 30, yaw: 0 }, ...PILES.map(([x, z, r, y]) => ({ type: 'conveyor', x: CRUSHER.x + 26, z: CRUSHER.z + 40, to: [x, z], top: y + 6, yaw: 0 })),
    { type: 'shovel', name: 'the big shovel', x: SHOVEL.x, z: SHOVEL.z, yaw: 0 }, ...LAMPS.map(([x, z], i) => ({ type: 'floodlight', x, z, yaw: i * 1.3 })), { type: 'mast', name: 'the Tip Head mast', x: -420, z: -668, yaw: 0.3 }, { type: 'mast', name: 'the East Tip mast', x: 712, z: -622, yaw: 0.3 },
  ],
  beacons: [
    { id: 0, name: 'The Sump', x: 128, z: -40 }, { id: 1, name: 'Bench Six', x: at(-2.3, 0.665)[0], z: at(-2.3, 0.665)[1] }, { id: 2, name: 'Old Ramp', x: at(-4.87, 0.68)[0], z: at(-4.87, 0.68)[1] }, { id: 3, name: 'Tip Head', x: -404, z: -650 },
    { id: 4, name: 'East Tip', x: 730, z: -640 }, { id: 5, name: 'Under the Belts', x: 744, z: 650 }, { id: 6, name: 'Shot Rock', x: -340, z: 436 }, { id: 7, name: 'North Rim', x: at(-1.57, 1.1)[0], z: at(-1.57, 1.1)[1] - 6 },
  ],
  races: [
    { id: 'haulroad', kind: 'rally', name: 'Down the Hole', desc: 'From the crusher to the shovel, a hundred and fifty metres down. Keep left. Give way.', trail: 'Haul Road', cps: 8, r: 14, par: { gold: 180, silver: 230, bronze: 310 }, prize: 2.2 },
    { id: 'oldramp', kind: 'rally', name: 'Old Ramp', desc: 'The first way in. It has been trying to leave ever since.', trail: 'Old Ramp', cps: 5, r: 9, par: { gold: 68, silver: 80, bronze: 92 }, prize: 2.6 },
    { id: 'tiphead', kind: 'rally', name: 'Tip Head', desc: 'Up the spoil and along the edge of it.', trail: 'Tip Head', cps: 6, r: 10, par: { gold: 280, silver: 330, bronze: 390 }, prize: 2.4 },
    { id: 'rimrun', kind: 'rally', name: 'Round the Rim', desc: 'Once about the pit with the bund at your elbow.', trail: 'Rim Track', cps: 9, r: 11, par: { gold: 255, silver: 300, bronze: 370 }, prize: 2.4 },
  ],
  modes: { arena: { x: -480, z: 300, yaw: 0 }, hill: { x: -420, z: -650, r: 16, name: 'Tip Head' }, hillStart: [-512, -577, -2.0], hillPar: { gold: 115, silver: 140, bronze: 175 } },
  gen: graded([], {
    track(s, sl, x, z) {
      if (s === SURFACE.MUD || x === undefined) return s;
      const n = clamp(0.5 + 0.9 * fbm(x / 15, z / 15, 3, SEED + 51), 0, 1); if (inShot(x, z) < 1) return n > 0.4 ? SURFACE.ROCK : SURFACE.GRAVEL;
      return s === SURFACE.ROCK ? (n > 0.5 ? SURFACE.ROCK : SURFACE.GRAVEL) : n > 0.6 ? SURFACE.GRAVEL : n < 0.22 ? SURFACE.SAND : SURFACE.DIRT;
    },
    plain: (x, z) => pitE(x, z) < 1.1, noField: (x, z) => pitE(x, z) < 1.2 || nearHaul(x, z).d < 50 || PILES.some(([px, pz, r]) => hyp(x - px, z - pz) < r + 30) || TIPS.some((o) => o(x, z) < 1.4),
    detail: (x, z) => lerp(0.3, 1, smoothstep(0.98, 1.12, pitE(x, z))),
    fine(x, z, h) {
      const o = inShot(x, z); if (o < 1.15) h += smoothstep(1.1, 0.85, o) * (0.9 * ridged(x / 5, z / 5, 2, SEED + 41) + 0.6 * vnoise(x / 1.8, z / 1.8, SEED + 42) - 0.5);
      return h;
    },
    // (the sump's water, green with what has dissolved in it)
    water({ setWater, waterRes }) { for (let x = SUMP.x - 100; x <= SUMP.x + 100; x += waterRes) for (let z = SUMP.z - 100; z <= SUMP.z + 100; z += waterRes) if (inSump(x, z) < 1.2) setWater(x, z, SUMP_Y); },
    surface(x, z, h, sl, s) {
      const n = clamp(0.5 + 0.9 * fbm(x / 17, z / 17, 3, SEED + 44), 0, 1), m = fbm(x / 60, z / 60, 3, SEED + 45), e = pitE(x, z);
      if (e < 0.5) { const w = wetFloor(x, z); if (w > 0.35 + 0.3 * n) return SURFACE.MUD; }
      if (inShot(x, z) < 1.05) return n > 0.35 ? SURFACE.ROCK : SURFACE.GRAVEL;
      for (const [px, pz, r] of PILES) if (hyp(x - px, z - pz) < r + 2) return SURFACE.GRAVEL;
      if (e < 1.0) return sl > 0.7 ? SURFACE.ROCK : n > 0.62 ? SURFACE.GRAVEL : n < 0.2 ? SURFACE.SAND : SURFACE.DIRT;
      if (TIPS.some((o) => o(x, z) < 1.2)) return sl > 0.35 ? SURFACE.GRAVEL : n > 0.55 ? SURFACE.SAND : SURFACE.DIRT;
      if (sl > 0.9) return SURFACE.ROCK; if (hyp(x - OFFICE.x, z - OFFICE.z) < 90 || hyp(x - CRUSHER.x, z - CRUSHER.z) < 90) return n > 0.5 ? SURFACE.GRAVEL : SURFACE.DIRT;
      return m > 0.04 ? SURFACE.GRASS : n > 0.72 ? SURFACE.SAND : SURFACE.DIRT;
    },
    boulders(ctx, add) {
      const { cellOf, trailD, trailW } = ctx, R = rng(SEED + 99);
      for (let i = 0; i < 1900; i++) { const x = SHOT.x + (R() - 0.5) * 260, z = SHOT.z + (R() - 0.5) * 220, c = cellOf(x, z), k = R(), q = R(); if (inShot(x, z) > 1.02) continue; if (trailD(c) < trailW(c) + 0.6) { if (k < 0.2) add(x, z, 0.14 + 0.24 * q, 0.42); } else add(x, z, 0.25 + 1.3 * q * q * q, 0.32); }
      // (what has come down on to the benches and the old ramp)
      for (let i = 0; i < 2600; i++) { const a = R() * 6.283, e = 0.3 + 0.66 * R(), [x, z] = at(a, e), c = cellOf(x, z), k = R(), q = R(), slump = Math.abs(Math.atan2(Math.sin(a + 2.35), Math.cos(a + 2.35))) < 0.4; if (nearHaul(x, z).d < 17 || k > (slump ? 0.9 : 0.2)) continue; if (trailD(c) < trailW(c) + 0.6) { if (k < (slump ? 0.2 : 0.06)) add(x, z, 0.14 + 0.24 * q, 0.42); } else add(x, z, 0.25 + 1.2 * q * q * q, 0.32); }
    },
    trees(ctx) { const { trees: T, hAt, trailD, trailW, cellOf, R, clear, surf } = ctx; for (let i = 0; i < 2600; i++) { const x = (R() - 0.5) * 2020, z = (R() - 0.5) * 2020, c = cellOf(x, z), p = R(), h = R(), e = pitE(x, z); if (e < 1.2 || trailD(c) < trailW(c) + 3 || surf[c] !== SURFACE.GRASS || clear.some(([cx, cz, cr]) => hyp(x - cx, z - cz) < cr) || TIPS.some((o) => o(x, z) < 1.3)) continue; T.x.push(x); T.y.push(hAt(x, z)); T.z.push(z); if (p < 0.8) { T.h.push(3.5 + 3.5 * h); T.r.push(0.12 + 0.06 * h); T.type.push(0); } else { T.h.push(4 + 3 * h); T.r.push(0.14); T.type.push(3); } } },
    walls: {
      cabin: (L, wall) => { wall(L, -3, -1.3, 3, -1.3); wall(L, 3, 1.3, -3, 1.3); }, floodlight: (L, wall) => wall(L, 0, 0, 0, 0, 0.7), tank: (L, wall) => { for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283; wall(L, Math.cos(a) * 5.2, Math.sin(a) * 5.2, Math.cos(a) * 5.2, Math.sin(a) * 5.2, 0.7); } },
      workshop: (L, wall) => { wall(L, -20, -13, 20, -13); wall(L, -20, -13, -20, 13); wall(L, 20, -13, 20, 13); for (const x of [-7, 7]) wall(L, x, 13, x, 13, 0.6); }, crusher: (L, wall) => { wall(L, -9, -7, 9, -7); wall(L, 9, -7, 9, 7); wall(L, 9, 7, -9, 7); wall(L, -9, 7, -9, -7); },
      conveyor: (L, wall) => { const dx = L.to[0] - L.x, dz = L.to[1] - L.z, n = Math.max(2, Math.round(hyp(dx, dz) / 24)); for (let k = 1; k < n; k++) wall({ ...L, x: L.x + dx * k / n, z: L.z + dz * k / n }, 0, 0, 0, 0, 0.5); }, shovel: (L, wall) => { for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; wall(L, Math.cos(a) * 5, Math.sin(a) * 5, Math.cos(a) * 5, Math.sin(a) * 5, 0.9); } },
    },
  }),
});

/** Goliath, as the lobby and the rooms know it. */
export const GOLIATH_REGIONS = [{ id: 'goliath', map: GOLIATH, at: GOLIATH_AT }];
export const GOLIATH_DEF = {
  id: 'mine', name: 'Goliath', short: 'The Pit', level: 'Hard', storm: 'sand',
  blurb: 'An open pit a kilometre across and still being dug: ten steps down, the tips, the crusher and the belts, and haul trucks the size of houses going up and down it all day and all night.',
  note: 'The haul trucks keep left, blow twice, and do not stop: nobody up there can see you. Off their road it is blasted rock, dust and loose fill. After dark the floodlights are on; between them there is nothing.',
  tagline: 'Give way to anything with wheels taller than you.',
  start: 'goliath', dealer: GOLIATH.dealer, atmosphere: GOLIATH.atmosphere,
  races: [
    { id: 'theshift', kind: 'rally', name: 'The Whole Shift', desc: 'From the office round the rim, over both tips, and down the haul road to the shovel.',
      via: [[-634, 594], at(-3.6, 1.1), [-420, -690], [20, -740], at(-0.9, 1.1), [740, -690], at(-0.2, 1.1), HAUL[HAUL.length - 20], HAUL[HAUL.length - 2]], cps: 16, r: 12, par: { gold: 1120, silver: 1420, bronze: 1925 }, prize: 5 },
  ],
};
