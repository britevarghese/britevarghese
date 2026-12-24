// The camps' yards (pure): the things about the buildings that people have left there: drums and jerrycans along the
// walls, a stack of tyres and a covered car by the garage, chairs on the verandah, a ring of stones for the fire with logs
// to sit on round it. Each is one of the roadside things (world/Breakables.js): a truck that hits it sends it flying, or is
// stopped by it. They stand the same for everyone, clear of the tracks, the trees, the water and where trucks start.
const TAU = Math.PI * 2;
/** A steady number (0..1) of a place. */
const roll = (x, z, k) => { const s = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453; return s - Math.floor(s); };

/**
 * What there is: how it stands in a truck's way (ob: [along its z, along its x, radius]; top m; cap: what it takes at its
 * foot to go, N m, Infinity: it doesn't), its mass (kg), what it sounds like; seat: how high one sits on it, and where
 * ([along z, along x, which way]); lie: half its height and half how thick
 * it is, laid flat; built: put together by render/Landmarks.js, not one of the scanned things (public/assets/yard).
 */
export const THINGS = {
  drum: { ob: [[0, 0, 0.31]], top: 0.93, cap: 260, mass: 24, sound: 'metal' }, rustdrum: { ob: [[0, 0, 0.29]], top: 0.86, cap: 200, mass: 20, sound: 'metal' }, plasticdrum: { ob: [[0, 0, 0.25]], top: 0.88, cap: 110, mass: 10, sound: 'plastic' },
  chest: { ob: [[0, -0.22, 0.2], [0, 0.22, 0.2]], top: 0.35, cap: 500, mass: 24, sound: 'wood' }, tyre: { lie: [0.3, 0.083], ob: [[0, 0, 0.3]], top: 0.25, cap: 90, mass: 12, sound: 'plastic' }, rim: { lie: [0.2, 0.075], ob: [[0, 0, 0.2]], top: 0.2, cap: 60, mass: 9, sound: 'metal' },
  jerrycan: { ob: [[0, 0, 0.17]], top: 0.46, cap: 50, mass: 9, sound: 'metal' }, jerrygreen: { ob: [[0, 0, 0.17]], top: 0.5, cap: 50, mass: 9, sound: 'metal' }, gas: { ob: [[0, 0, 0.17]], top: 0.55, cap: 90, mass: 15, sound: 'metal' },
  toolchest: { ob: [[0, 0, 0.3]], top: 0.65, cap: 400, mass: 30, sound: 'metal' }, toolbox: { ob: [[0, 0, 0.18]], top: 0.3, cap: 80, mass: 9, sound: 'metal' }, toolcart: { ob: [[0, -0.3, 0.32], [0, 0.3, 0.32]], top: 0.96, cap: 300, mass: 40, sound: 'metal' },
  vice: { ob: [], mass: 18, sound: 'metal' }, generator: { ob: [[0, -0.18, 0.26], [0, 0.18, 0.26]], top: 0.58, cap: 500, mass: 48, sound: 'metal' }, compressor: { ob: [[-0.5, 0, 0.3], [0, 0, 0.3], [0.5, 0, 0.3]], top: 1.1, cap: 1500, mass: 120, sound: 'metal' },
  welder: { ob: [[0, 0, 0.38]], top: 1.5, cap: 420, mass: 70, sound: 'metal' }, picnic: { ob: [[-1.05, 0, 0.62], [0, 0, 0.95], [1.05, 0, 0.62]], top: 0.75, cap: 1600, mass: 75, sound: 'wood', seat: [0.45, [[-0.55, 0.9, -Math.PI / 2], [0.55, 0.9, -Math.PI / 2], [-0.55, -0.9, Math.PI / 2], [0.55, -0.9, Math.PI / 2]]] },
  chair: { ob: [[0, 0, 0.27]], top: 0.88, cap: 40, mass: 4, sound: 'plastic', seat: [0.43, [[0.04, 0, 0]]] }, firepit: { ob: [[0, 0, 0.68]], top: 0.36, cap: Infinity, mass: 300, sound: 'wood' }, axe: { ob: [], mass: 2.5, sound: 'wood' },
  ladder: { ob: [[0, 0, 0.35]], top: 1.3, cap: 120, mass: 9, sound: 'wood' }, bucket: { ob: [[0, 0, 0.22]], top: 0.35, cap: 40, mass: 4, sound: 'wood' }, powerbox: { ob: [[0, 0, 0.27]], top: 1.12, cap: 2600, mass: 60, sound: 'metal' },
  bin: { ob: [[0, 0, 0.24]], top: 0.9, cap: 90, mass: 9, sound: 'metal' }, carton: { ob: [[0, 0, 0.24]], top: 0.34, cap: 30, mass: 5, sound: 'wood' }, cement: { ob: [[0, 0, 0.28]], top: 0.3, cap: 260, mass: 40, sound: 'wood' }, crate: { ob: [[0, 0, 0.24]], top: 0.27, cap: 40, mass: 3, sound: 'plastic' },
  car: { ob: [[-1.35, 0, 0.8], [-0.5, 0, 0.88], [0.5, 0, 0.88], [1.35, 0, 0.8]], top: 1.4, cap: Infinity, mass: 1100, sound: 'metal' }, pot: { ob: [[0, 0, 0.13]], top: 0.3, cap: 30, mass: 5, sound: 'wood' }, barrier: { ob: [[0, -0.5, 0.32], [0, 0, 0.32], [0, 0.5, 0.32]], top: 0.83, cap: Infinity, mass: 900, sound: 'wood' },
  stump: { ob: [[0, 0, 0.42]], top: 0.55, cap: Infinity, mass: 300, sound: 'wood' },
  logseat: { ob: [[0, -0.62, 0.24], [0, 0, 0.24], [0, 0.62, 0.24]], top: 0.4, cap: Infinity, built: true, seat: [0.39, [[0.02, -0.45, 0], [0.02, 0.45, 0]]] }, woodstack: { ob: [[-0.7, 0, 0.26], [0, 0, 0.26], [0.7, 0, 0.26]], top: 1.1, cap: Infinity, built: true },
  // (the villages': clothes out to dry, a well with its pulley, the holy basil on its pedestal, a low wall of laterite,
  // sacks and boxes of what a shop sells; and the poles that bring the current, POLES)
  washline: { ob: [[0, -2.2, 0.08], [0, 2.2, 0.08]], top: 2, cap: 700, built: true }, well: { ob: [[0, 0, 0.85]], top: 0.8, cap: Infinity, built: true }, tulsi: { ob: [[0, 0, 0.32]], top: 1.0, cap: Infinity, built: true },
  gardenwall: { ob: [[0, -1.5, 0.2], [0, -0.75, 0.2], [0, 0, 0.2], [0, 0.75, 0.2], [0, 1.5, 0.2]], top: 0.8, cap: Infinity, built: true }, wares: { ob: [], built: true }, pole: { ob: [[0, 0, 0.17]], top: 8, cap: Infinity, built: true },
};
/**
 * What kind of house one is (L, among a map's landmarks: all): tiled; flat (two storeys of concrete, a water tank on its
 * roof); hut (old laterite walls, a low gable); shop (open to the street, where there are houses enough about for one).
 */
const KINDS = new WeakMap();
export function houseKind(L, all) {
  let K = KINDS.get(all); if (!K) KINDS.set(all, (K = new Map()));
  const key = `${Math.round(L.x)},${Math.round(L.z)}`;
  if (!K.has(key)) {
    const k = roll(L.x, L.z, 61), near = all.filter((o) => o.type === 'house' && Math.hypot(o.x - L.x, o.z - L.z) < 95).length;
    K.set(key, near >= 6 && k < 0.2 ? 'shop' : k < (near >= 6 ? 0.5 : 0.24) ? 'flat' : k < 0.68 ? 'hut' : 'tiled');
  }
  return K.get(key);
}
const H = Math.PI / 2;

// Round the fire: the ring of stones, three logs to sit on, the block and axe they were cut with
const FIRE = { r: 2.5, set: [['firepit', 0, 0, 0.4], ['logseat', 0, -1.75, 0], ['logseat', -1.62, 0.55, 1.9], ['logseat', 1.62, 0.6, -1.9], ['stump', 2.3, -1.7, 0.8], ['axe', 2.18, -1.72, 0.5, { up: 1.06, rx: 2.75 }], ['bucket', 0.1, 2.0, 0]] };
const PICNIC = { r: 1.9, set: [['picnic', 0, 0, 0], ['jerrygreen', 1.45, 1.35, 0.6]] };
const CAR = { r: 2.0, set: [['car', 0, 0, 0]] };
const PARTS = { r: 1.2, set: [...stack('tyre', 3, -0.5, 0.1), ['rim', 0.35, 0.35, 0.4, { flat: true }], ['rim', 0.42, 0.28, 1.4, { flat: true, up: 0.14 }], ['drum', 0.4, -0.65, 0], ['tyre', -0.35, 0.85, 0.5, { flat: true }]] };
const CHOP = { r: 1.1, set: [['stump', 0, 0, 1.2], ['axe', -0.05, -0.1, 0.3, { up: 1.06, rx: 2.75 }], ['bucket', 0.85, 0.5, 0]] };
/** n of a thing lying flat on one another. */
function stack(thing, n, x, z, thick = 0.165) { return Array.from({ length: n }, (_, i) => [thing, x + 0.03 * Math.sin(i * 2.7), z + 0.03 * Math.cos(i * 3.1), i * 1.3, { flat: true, up: i * thick }]); }
const pile = (thing, n, x, z, yaw, tall) => Array.from({ length: n }, (_, i) => [thing, x + 0.015 * Math.sin(i * 5), z, yaw + 0.07 * Math.sin(i * 3.3 + x), { up: i * tall }]);

/**
 * By each kind of building, in its own frame (x, z m; z out of its front). walls: against it, one by one: [thing, x, z,
 * yaw, { h: on a floor or bench so high over the building's ground (nothing in a truck's way), up: on another so high,
 * flat: on its side, rx: leaned, p: how likely }]; groups: together, at the first of their places that is clear.
 */
const YARD = {
  station: {
    walls: [['drum', -5.8, -3.3, 0], ['rustdrum', -5.72, -2.6, 1], ['chest', -5.72, -0.9, H], ['jerrygreen', -5.6, 0.0, H], ['jerrycan', -5.62, 0.3, H + 0.2], ['gas', -5.6, 3.3, 0], ['gas', -5.64, 3.7, 1.4, { p: 0.7 }],
      ['rustdrum', 5.82, -4.15, 0], ['powerbox', 5.56, 0.1, H], ['bin', 5.72, 3.2, H], ['generator', 0.9, -4.8, 0], ['jerrycan', 0.15, -4.72, 0.2], ['ladder', -1.1, -4.85, 0], ...pile('crate', 2, 3.9, -4.7, 0.1, 0.24),
      ['chair', 4.45, 4.75, -0.25, { h: 0.42 }], ['chair', 3.55, 4.72, 0.2, { h: 0.42, p: 0.7 }], ['bucket', -4.75, 4.65, 0.4, { h: 0.42 }], ['chest', -3.9, 4.6, 0, { h: 0.42 }]],
    groups: [[FIRE, [-10.2, 4.6], [10.6, 2.2], [-10.4, -2.5], [10.4, -4.2], [-10.8, 10], [0, -9.5], [12.5, 8]], [PICNIC, [9.4, -0.6], [-9.2, -1.5], [9.2, -6], [-9.6, 8.5], [4.5, -9]]],
  },
  garage: {
    walls: [...stack('tyre', 4, 4.02, -2.5), ...stack('tyre', 3, 4.05, -1.82), ['tyre', 4.0, -1.2, H, { rx: -0.22 }], ['drum', 4.1, 0.1, 0], ['drum', 4.12, 0.78, 2], ['rustdrum', -4.02, -2.5, 0], ['gas', -3.9, -1.7, 0], ['gas', -3.92, -1.32, 2], ['bin', -4.0, 1.7, -H],
      ['vice', -2.45, -2.36, 0, { h: 0.99 }], ['toolbox', -1.35, -2.5, 0.1, { h: 0.99 }], ['jerrygreen', 0.6, -2.5, 0.3, { h: 0.99 }], ['toolcart', 2.72, 0.32, H, { h: 0.06 }], ['compressor', 2.95, 1.95, 0, { h: 0.06 }], ['welder', -2.95, 1.8, H, { h: 0.06 }], ['carton', -1.5, -2.5, 0.2, { h: 0.34 }], ['carton', 0.3, -2.5, -0.2, { h: 0.34 }]],
    groups: [[CAR, [6.7, -1.2, 0.05], [-6.7, -1.2, -0.05], [6.9, -5.5, 0.4], [0, -6.4, H], [-7, -6, 0.3]], [PARTS, [-5.6, -4.2], [5.6, -4.4], [0, -5.2], [-6, 0.6]]],
  },
  cabin: {
    walls: [['woodstack', -3.72, 0.4, 0], ['rustdrum', 3.62, -2.3, 0], ['chair', 2.3, 3.0, -0.2, { h: 0.3 }], ['bucket', -2.5, 2.95, 0, { h: 0.3 }], ['chest', -1.75, 2.95, 0, { h: 0.3, p: 0.6 }], ['jerrygreen', 3.5, -1.5, H], ['gas', 1.4, -3.1, 0]],
    groups: [[CHOP, [-5.2, 2.6], [5.0, 2.8], [-5.4, -2.6], [5.2, -2.8]], [FIRE, [-8.2, -0.6], [8.2, -1], [0, -7.8]]],
  },
  sawmill: {
    walls: [['drum', 6.75, 3.1, 0], ['drum', 6.8, 2.4, 1], ['jerrycan', 6.3, 2.75, 0.4], ['jerrygreen', 6.3, 3.15, -0.3], ['bin', -6.7, 3.2, 0], ['chair', 3.3, 3.25, 0.3], ...pile('crate', 2, 2.4, 3.2, 0, 0.24), ['toolbox', 1.75, 3.3, 0.2], ['chest', -2.4, 3.3, 0], ['stump', -7.4, 5.0, 0]],
    groups: [[FIRE, [12.5, 7.5], [-10, 7.5], [-14, 1], [15, 0], [0, -9.5]], [PICNIC, [-4.5, 8.2], [10.5, 9], [-9, -8.5], [4, -9.5]]],
  },
  firetower: { walls: [['powerbox', 2.95, -1.2, H], ['generator', 3.05, 0.2, H], ['jerrycan', 3.0, 1.0, 0.4], ['chest', -3.1, 0.4, H], ['bucket', -3.0, 1.4, 0]], groups: [[PICNIC, [-6.2, 2], [6.4, 2], [0, 7], [0, -6.5]]] },
  mine: { walls: [['drum', 2.5, -0.9, 0], ['rustdrum', 3.15, -1.2, 1], ['chest', 2.9, -2.3, 0.3], ['ladder', -2.5, 0.1, 0.2], ...pile('crate', 2, 3.8, -0.5, 0.3, 0.24), ['bucket', -2.2, -1.3, 0], ['jerrygreen', 2.0, -1.7, 0.5]], groups: [] },
  lookout: { walls: [['bin', -2.7, 2.0, 0]], groups: [[PICNIC, [-6, 1], [6.5, -1], [0, -6.5], [0, 6.5]]] },
  mast: { walls: [['powerbox', 1.05, 1.2, 0], ['generator', 4.1, 0.2, H], ['jerrygreen', 4.05, 0.95, 0.3]], groups: [] },
  lighthouse: { walls: [['chair', 8.6, 3.15, 0], ['pot', 5.75, 3.0, 0], ['pot', 7.75, 3.0, 0], ['pot', 9.6, 3.0, 1], ['rustdrum', 10.5, -2.9, 0], ['gas', 10.4, 1.9, 0], ['bucket', 4.0, 3.0, 0]], groups: [[PICNIC, [6.8, 7.2], [13.5, 0], [6.8, -6.5]]] },
};
const chairs = (h, z, ...xs) => xs.map((x, i) => ['chair', x, z, i % 2 ? 0.18 : -0.15, { h, p: 0.8 }]);
const KERALA = {
  station: { walls: [...chairs(0.4, 4.1, -4.25, -3.35, 3.7), ['pot', -4.7, 6.45, 0], ['pot', -2.2, 6.45, 1], ['pot', 2.2, 6.45, 2], ['pot', 4.7, 6.45, 3], ['plasticdrum', 5.5, -2.7, 0], ['bucket', 5.45, -2.1, 0], ['gas', -5.35, -2.6, 0], ['gas', -5.35, -2.2, 1], ['bin', 5.4, 2.7, H]], groups: [[PICNIC, [9.4, -0.6], [-9.2, -1.5], [9.2, -6], [-9.4, 7.5]]] },
  garage: { walls: [...stack('tyre', 5, 4.3, -2.6), ...stack('tyre', 3, 4.32, -1.9), ['tyre', 4.2, -1.3, H, { rx: -0.22 }], ['drum', 4.3, 0.1, 0], ['drum', 4.32, 0.8, 2], ['plasticdrum', -4.2, -2.6, 0], ['gas', -4.05, -1.8, 0], ['gas', -4.06, -1.42, 1], ...pile('cement', 3, -4.2, 0.2, 0, 0.16), ...pile('crate', 3, -4.15, 1.6, H, 0.24),
    ['vice', -1.9, -2.32, 0, { h: 0.96 }], ['toolbox', 0.4, -2.45, 0.1, { h: 0.96 }], ['compressor', 2.9, 0.6, 0, { h: 0.06 }], ['welder', -2.95, 1.9, H, { h: 0.06 }], ['jerrycan', -0.6, -2.5, 0, { h: 0.06 }]], groups: [[CAR, [7.2, -1.2, 0.05], [-7.2, -1.2, -0.05], [0, -6.8, H]], [PARTS, [-6, -4.2], [6, -4.4], [0, -5.4]]] },
  chaistall: { walls: [['gas', -2.1, 0.9, 0], ['gas', -2.12, 0.48, 1], ['plasticdrum', -2.2, -0.7, 0], ...pile('crate', 3, 2.25, 0.7, H, 0.24), ['bin', 2.2, -0.6, H], ['chair', -2.1, 3.3, 2.0], ['chair', 2.5, 3.9, -2.6, { p: 0.7 }]], groups: [] },
  house: { walls: [...chairs(0.4, 3.6, 1.95), ['pot', -3.35, 3.35, 0, { p: 0.7 }], ['pot', 3.4, 3.35, 1, { p: 0.7 }], ['pot', 3.75, 3.4, 2, { p: 0.4 }], ['plasticdrum', -4.4, 1.7, 0, { p: 0.7 }], ['bucket', -4.38, 1.15, 0, { p: 0.6 }], ['gas', 4.3, -2.2, 0, { p: 0.5 }], ['crate', 4.35, 1.4, H, { p: 0.4 }], ['ladder', -4.45, -0.2, H, { p: 0.25 }], ['cement', 4.4, -1.2, 0, { p: 0.2 }],
    ['washline', 0.6, -5.6, 0, { p: 0.55 }], ['well', -6.6, -2.6, 0, { p: 0.16 }], ['tulsi', -2.3, 6.9, 0, { p: 0.45 }], ['gardenwall', 6.4, 3.6, H, { p: 0.4 }], ['gardenwall', 6.4, 0.2, H, { p: 0.4 }], ['gardenwall', -6.4, 3.6, H, { p: 0.35 }]], groups: [] },
  // (a shop's: its wares out in front, crates, a chair for whoever has time)
  shop: { walls: [['wares', -1.75, 4.15, 0, { h: 0.4 }], ...pile('crate', 3, 3.75, 3.5, 0, 0.24), ...pile('crate', 2, 4.35, 3.55, 0.1, 0.24), ['gas', -4.35, 2.2, 0, { p: 0.5 }], ['chair', 2.0, 4.2, -0.4, { h: 0.4 }], ['bin', -3.8, 3.7, 0], ['plasticdrum', 4.45, 1.0, 0, { p: 0.6 }], ['carton', 4.3, -1.0, 0.2, { p: 0.6 }]], groups: [] },
  bungalow: { walls: [...chairs(0.5, 4.75, -2.0, 1.9, 2.8), ['plasticdrum', 5.95, -3.2, 0], ['gas', 5.75, -2.4, 0], ['bin', -5.8, -3, H]], groups: [[CAR, [9.2, 0, 0], [-9.2, 0, 0], [9.5, -6, 0.3]], [PICNIC, [-8.5, 7], [8.5, 8], [0, -9]]] },
  teafactory: { walls: [['carton', -7.2, 7.0, 0.1, { h: 1.1 }], ['carton', -6.5, 7.1, 0.5, { h: 1.1 }], ['drum', 0.4, 6.7, 0], ['drum', 1.1, 6.75, 1], ['drum', 0.75, 7.3, 2], ...pile('crate', 4, 2.4, 6.7, 0, 0.24), ...pile('crate', 3, 3.0, 6.72, 0, 0.24), ...pile('cement', 4, 10.6, 6.8, H, 0.16), ['generator', 12.0, 6.8, 0], ['barrier', -12, 10.5, 0.1], ['barrier', 1.2, 10.8, -0.05]], groups: [[CAR, [9, 10.5, H], [16, 3, 0], [-17, 2, 0]], [PICNIC, [15.5, 9], [-16, 9]]] },
  busstop: { walls: [['bin', 2.6, -0.4, 0]], groups: [] },
  lookout: { walls: [['bin', 3.5, 2.4, 0]], groups: [] },
};
// how far (m) from its middle another building keeps a group off
const ROOM = { station: 9, garage: 6.5, cabin: 6, sawmill: 11, house: 7, chaistall: 4.5, busstop: 3.5, teafactory: 18, bungalow: 9.5, firetower: 4, logs: 5, mine: 8, lookout: 4, mast: 4, lighthouse: 8, flag: 1.2, turbine: 5 };

/**
 * The yards of a map: [{ kind: 'thing', thing, x, y, z, yaw, rx, rz, flat, up, len, loose (nothing in a truck's way) }], to
 * go on after its roadside things. world: terrain, water, half; o: { edge(x, z): how far off the tracks' edges, clear(x, z,
 * r): no tree, wall or race course within r, taken: the roadside things already there }.
 */
export function placeYards(data, world, { edge, clear, taken }) {
  const out = [], L_ = data.landmarks || [], S = data.map?.spawn, groups = [];
  const starts = (x, z) => (S ? Math.hypot(S.x - x, S.z - z) : Infinity);
  const dry = (x, z) => world.water(x, z) < world.terrain(x, z) - 0.1, inside = (x, z) => Math.max(Math.abs(x), Math.abs(z)) < world.half - 20;
  const free = (x, z, r) => !taken.some((t) => Math.hypot(t.x - x, t.z - z) < r + 0.45 + (t.len || 0) / 2);
  for (const L of L_) {
    const kind = L.type === 'house' && houseKind(L, L_) === 'shop' ? 'shop' : L.type;
    const Y = (kind === 'shop' && KERALA.shop) || (L.style === 'kerala' && KERALA[L.type]) || YARD[L.type] || KERALA[L.type];
    if (!Y) continue;
    const yaw = L.yaw || 0, c = Math.cos(yaw), s = Math.sin(yaw), at = (a, d) => [L.x + a * c + d * s, L.z - a * s + d * c];
    const put = (thing, x, z, turn, o = {}) => {
      const T = THINGS[thing], ground = o.h !== undefined ? (L.y ?? world.terrain(L.x, L.z)) + o.h : world.terrain(x, z);
      out.push({ kind: 'thing', thing, x, z, y: ground, yaw: turn, len: 0, up: o.up || 0, ...(o.flat ? { flat: true } : {}), ...(o.rx ? { rx: o.rx } : {}), ...(o.h !== undefined || !T.ob.length ? { loose: true } : {}), by: `${L.type} ${Math.round(L.x)},${Math.round(L.z)}` });
    };
    let k = 0, last = null;
    for (const [thing, a, d, turn, o = {}] of Y.walls) {
      const [x, z] = at(a, d); k++;
      // (a thing on another goes where that one went, or not at all)
      if (o.up) { if (last) put(thing, x, z, yaw + turn, o); continue; }
      last = null;
      if (o.p !== undefined && roll(L.x, L.z, k) >= o.p) continue;
      if (o.h === undefined && (!inside(x, z) || !dry(x, z) || edge(x, z) < 1.1 || starts(x, z) < 5 || !free(x, z, 0.35) || Math.abs(world.terrain(x, z) - (L.y ?? world.terrain(x, z))) > 0.6)) continue;
      put(thing, x, z, yaw + turn, o); last = thing;
    }
    for (const [G, ...places] of Y.groups) {
      const from = Math.floor(roll(L.x, L.z, G.r * 10) * Math.min(2, places.length));
      for (let i = 0; i < places.length; i++) {
        const [a, d, turn = roll(L.x, L.z, 5 + i) * TAU] = places[(i + from) % places.length], [x, z] = at(a, d), y = world.terrain(x, z), t = yaw + turn;
        if (!inside(x, z) || edge(x, z) < G.r + 1.3 || starts(x, z) < G.r + 8 || !free(x, z, G.r) || !clear(x, z, G.r) || groups.some((g) => Math.hypot(g[0] - x, g[1] - z) < g[2] + G.r + 0.8)
          || L_.some((o) => o !== L && Math.hypot(o.x - x, o.z - z) < (ROOM[o.type] || 6) + G.r)) continue;
        let level = dry(x, z); for (let j = 0; j < 8 && level; j++) { const px = x + Math.sin(j * TAU / 8) * G.r, pz = z + Math.cos(j * TAU / 8) * G.r; level = dry(px, pz) && Math.abs(world.terrain(px, pz) - y) < 0.16 * G.r; }
        if (!level) continue;
        const gc = Math.cos(t), gs = Math.sin(t);
        for (const [thing, ga, gd, gt, o] of G.set) put(thing, x + ga * gc + gd * gs, z - ga * gs + gd * gc, t + gt, o);
        groups.push([x, z, G.r]);
        break;
      }
    }
  }
  // (and what was left where it went in: a map's `strays`: [thing, x, z, turned, m sunk, tipped forward])
  for (const [thing, x, z, turn, sunk = 0, rx = 0] of data.map?.strays || []) out.push({ kind: 'thing', thing, x, z, y: world.terrain(x, z) - sunk, yaw: turn, len: 0, up: 0, ...(rx ? { rx } : {}) });
  return out;
}

/**
 * The poles that bring the current to the villages, along the roads by the houses, 34 m or so apart, all down one side of
 * a road: [{ kind: 'thing', thing: 'pole', x, y, z, yaw (along the road), to: [x, y, z] (where the wires go on to), lamp, box }].
 * roads: [{ points, w }]; o: as placeYards'.
 */
export function placePoles(data, world, roads, { edge, clear, taken }) {
  const H_ = (data.landmarks || []).filter((L) => L.type === 'house' || L.type === 'chaistall'), out = [], EACH = 34;
  if (H_.length < 4) return out;
  for (const tr of roads) {
    let left = 6, was = null, n = 0; const P = tr.points, side = roll(P[0][0], P[0][1], 71) < 0.5 ? 1 : -1;
    for (let k = 1; k < P.length; k++) {
      const [ax, az] = P[k - 1], [bx, bz] = P[k], l = Math.hypot(bx - ax, bz - az); if (l < 1e-6) continue;
      const ux = (bx - ax) / l, uz = (bz - az) / l; let a = left;
      for (; a < l; a += EACH) {
        const cx = ax + ux * a, cz = az + uz * a; let done = false;
        if (H_.some((L) => Math.hypot(L.x - cx, L.z - cz) < 62)) for (const off of [0, 5, -5, 10]) {
          const o = tr.w + 2.3, x = cx + ux * off - uz * o * side, z = cz + uz * off + ux * o * side;
          if (Math.max(Math.abs(x), Math.abs(z)) > world.half - 20 || edge(x, z) < 1.1 || !clear(x, z, 0.25) || world.water(x, z) > world.terrain(x, z) - 0.1 || H_.some((L) => Math.hypot(L.x - x, L.z - z) < (L.type === 'house' ? 7.6 : 4)) || taken.some((t) => (t.kind === 'bamboo' || t.kind === 'rail' ? false : Math.hypot(t.x - x, t.z - z) < 0.8 + (t.len || 0) / 2)) || out.some((q) => Math.hypot(q.x - x, q.z - z) < 14)) continue;
          const p = { kind: 'thing', thing: 'pole', x, z, y: world.terrain(x, z), yaw: Math.atan2(ux, uz), len: 0, up: 0, by: 'the road', lamp: n % 2 === 0, side, box: n % 7 === 3 };
          if (was && Math.hypot(was.x - x, was.z - z) < EACH * 1.6) was.to = [x, p.y, z];
          out.push(p); was = p; n++; done = true; break;
        }
        if (!done) was = null;
      }
      left = a - l;
    }
  }
  return out;
}

/**
 * What one can sit on in the yard by a building: [[x, z, height, yaw, { i: which roadside thing it is, from: how far in
 * front of it one comes to it from (behind it: less than 0, the bench of a table), fire: whether it is by a fire, chair }]]
 * (game/Folk.js).
 */
export function yardSeats(things, by) {
  const out = [];
  things.forEach((t, i) => {
    const S = t.kind === 'thing' && t.by === by && THINGS[t.thing].seat;
    if (!S) return;
    const c = Math.cos(t.yaw), s = Math.sin(t.yaw);
    for (const [u, w, turn] of S[1]) out.push([t.x + u * s + w * c, t.z + u * c - w * s, S[0], t.yaw + turn, { i, from: t.thing === 'picnic' ? -0.62 : 0.68, fire: t.thing === 'logseat', chair: !!t.loose }]);
  });
  return out;
}
