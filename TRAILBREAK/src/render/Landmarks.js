// Buildings and props (Ashwood's ranger station, garage, flagpole, fire tower, the old mine, the summit lookout, the
// radio mast, cabins; the open world's fort at Korlai and wind turbines on Chalkewadi; Kerala's in
// render/KeralaBuildings.js) and the survey beacons with their light beams.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { KERALA_BUILD } from './KeralaBuildings.js';
import { FORT, fortPlan } from '../world/Fort.js';
import { Builder, MAT, sawnEnds, paint } from './Builder.js';
import { photo, PHOTOS } from './Photos.js';
import { flames } from './Yard.js';
import { houseKind } from '../world/Yards.js';
import { HIMAL_BUILD, HIMAL_FOR, blow } from './build/himal.js';
import { FIELD_BUILD, FIELD_FOR } from './build/field.js';
import { TIDAL_BUILD, TIDAL_FOR, drawTide } from './build/tidal.js';
import { tideAt } from '../world/Tide.js';
import { MINE_BUILD } from './build/mine.js';
import { BUSH_BUILD, BUSH_FOR } from './build/bush.js';
import { HIGHWAY_BUILD, HIGHWAY_FOR } from './build/highway.js';
import { CRAWL_BUILD } from './build/crawl.js';
import { LightPools } from './LightPools.js';

const std = (color, roughness = 0.8, metalness = 0, { side } = {}) => paint(color, roughness, metalness, side);
const mat = {
  // logs peeled and oiled years ago, gone brown and grey; the mortar between them; their sawn ends
  log: photo('log', { gain: 2.3, color: 0xe0b48a, lay: 'grain', foot: 0.35 }), logDark: photo('log', { gain: 2.1, color: 0xb48c6c, lay: 'grain', foot: 0.35 }), logGrey: photo('log', { gain: 2.4, color: 0xc8b8a4, lay: 'grain', foot: 0.35 }),
  chink: photo('plaster', { color: 0x9a917f, foot: 0.4, worn: 0.8 }), sawn: sawnEnds(0xe6d6c4),
  // squared timber, single boards, boarded walls, a deck
  timber: photo('planks', { gain: 2.2, color: 0xb8977a, lay: 'grain', scale: 0.8, foot: 0.3 }), board: photo('boards', { gain: 1.8, color: 0xd8c0a4, lay: 'grain', foot: 0.3 }), siding: photo('planks', { gain: 1.9, color: 0xc09a78, foot: 0.2 }),
  // mud plaster over mud brick; fired clay; goat hair cloth, woven in strips
  adobe: photo('plaster', { gain: 1.25, color: 0xc79a6c, foot: 0.55, worn: 0.5 }), clay: new THREE.MeshStandardMaterial({ color: 0x9a5a38, roughness: 0.85 }),
  goat: photo('canvas' in PHOTOS ? 'canvas' : 'plaster', { gain: 0.7, color: 0x3a2f28, foot: 0, worn: 0.3, side: THREE.DoubleSide }),
  // snow lying on something: soft, even, a breath of blue
  snow: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.85 }),
  deck: photo('boards', { gain: 1.7, color: 0xbcaa98, foot: 0, worn: 0.8 }), pale: photo('lumber', { color: 0xf0dcc0, lay: 'grain', foot: 0, worn: 0.2 }), bark: photo('bark', { gain: 1.35, lay: 'grain', color: 0xd8c8b4, foot: 0.4 }),
  green: photo('planks', { gain: 1.6, color: 0x5f8a6c, lay: 'grain', foot: 0.1, relief: 0.8 }),
  // roofs and walls of sheet; cedar shingles
  roof: photo('sheet', { color: 0x2c4a38, foot: 0, worn: 0.5, moss: 0.35, rough: 0.8, metal: 0.25 }), tin: photo('sheet', { color: 0x99958a, foot: 0.7, worn: 0.8, rough: 0.72, metal: 0.45 }),
  rust: photo('rust', { foot: 0, worn: 0.9, moss: 0.2, metal: 0.25, color: 0xd0b8a8 }), shingle: photo('shingle', { foot: 0, moss: 0.75, worn: 0.6, color: 0xb8aea2 }),
  // slate and mortar, concrete, whitewash; the fort's weathered basalt and laterite
  stone: photo('stone', { foot: 0.6, moss: 0.4 }), concrete: photo('concrete', { color: 0x8f8b82, foot: 0.7, worn: 0.8 }), white: photo('plaster', { color: 0xdedacd, foot: 0.4, worn: 0.6 }),
  redwash: photo('plaster', { color: 0xa02c1c, foot: 0.3, worn: 0.5 }), fort: photo('fort', { color: 0x7e7364, foot: 0.5, moss: 0.7, worn: 1 }), fortTop: photo('concrete', { color: 0x6c6355, foot: 0, moss: 0.8, worn: 1 }),
  glass: std(0x1c262a, 0.08, 0.2), dark: std(0x0d0c0b, 1), red: photo('plaster', { color: 0x8e2a1a, lay: 'grain', worn: 0.9, foot: 0.3, rough: 0.6, relief: 0.4 }), steel: std(0x6b6d6e, 0.5, 0.6), blade: std(0x9a9c9e, 0.28, 0.9), dust: photo('plaster', { color: 0xc9a164, worn: 0, foot: 0, rough: 1.1, lay: 'top' }),
  // a turbine's white glass-fibre
  lat: photo('laterite', { scale: 0.62, color: 0xa05a3c, foot: 0.7, moss: 0.6 }), saff: photo('plaster', { color: 0xc8662c, foot: 0.4 }), leaves: std(0x3c6a26, 0.8, 0, { side: THREE.DoubleSide }), jute: photo('plaster', { color: 0xa88a5a, foot: 0, worn: 0.6, rough: 1.1 }), sawn2: std(0xb89a6a, 0.9),
  cloths: [0xb8342c, 0x2e5f9e, 0xe6e0d2, 0xd8a02c, 0xc85f24, 0x3f7f5c, 0x8a3f78].map((c) => std(c, 0.95, 0, { side: THREE.DoubleSide })),
  tiles: photo('tiles', { foot: 0, moss: 0.3, worn: 0.5, side: THREE.DoubleSide }), spoil: photo('fort', { color: 0x6d655a, foot: 0, lay: 'top', scale: 0.6 }), dish: std(0xd8dad8, 0.5, 0.1, { side: THREE.DoubleSide }),
  turbine: std(0xe8ebe9, 0.45, 0.1), yellow: std(0xc8951c, 0.6, 0.1), blue: std(0x2c4f78, 0.55, 0.2),
};
const LOGS = [mat.log, mat.logDark, mat.log, mat.logGrey];
// (the way the monsoon wind blows onto Chalkewadi, from the west-south-west: every turbine's rotor faces into it)
const WIND_YAW = 1.95;

/** The ground under a point (a world's own ground: terrain without its ruts), for buildings that stand on it all along. */
const groundOf = (world, x, z) => (world.terrain ? world.terrain(x, z) : world.height(x, z));

function signTexture(text, w = 1024, h = 192) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  // (a routed board: its grain, its letters cut in and painted)
  x.fillStyle = '#4b3423'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { const y = Math.random() * h, d = Math.random(); x.strokeStyle = d > 0.5 ? `rgba(24,14,6,${0.05 + d * 0.12})` : `rgba(190,140,95,${0.03 + d * 0.1})`; x.lineWidth = 0.6 + Math.random() * 2.2; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(w * 0.3, y + (Math.random() - 0.5) * 14, w * 0.7, y + (Math.random() - 0.5) * 14, w, y); x.stroke(); }
  for (const f of [1 / 3, 2 / 3]) { x.fillStyle = 'rgba(15,8,3,0.7)'; x.fillRect(0, h * f - 1.5, w, 3); }
  x.strokeStyle = '#d9c9a3'; x.lineWidth = 10; x.strokeRect(12, 12, w - 24, h - 24);
  x.fillStyle = '#efe2c2'; x.font = 'bold 74px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  // (a long name drawn smaller, inside the frame: Ashwood Ranger Station lost a letter at each end)
  const fit = Math.min(1, (w - 90) / x.measureText(text).width);
  x.font = `bold ${Math.floor(74 * fit)}px Georgia, serif`;
  x.fillStyle = 'rgba(12,6,2,0.8)'; x.fillText(text, w / 2 - 2, h / 2 + 1); x.fillStyle = '#efe2c2'; x.fillText(text, w / 2, h / 2 + 4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/** A mud-brick box about (x, z): walls, parapet, the ends of its palm beams; `broken`: its roof gone, its walls fallen away. */
function adobe(B, x, z, W, D, H, r, broken = false) {
  const T = 0.42;
  if (broken) {
    // (what is left of the walls, a height of its own every metre)
    for (const [ax, az, len, turn] of [[0, D / 2, W, 0], [0, -D / 2, W, 0], [W / 2, 0, D, 1], [-W / 2, 0, D, 1]]) { const n = Math.round(len / 0.7); for (let i = 0; i < n; i++) { const u = (i + 0.5) / n * len - len / 2, h = H * (0.35 + 0.5 * Math.abs(Math.sin(i * 0.83 + ax + r(3) * 3)) + 0.12 * r(i + 11)); if (turn === 0 && az > 0 && Math.abs(u) < 0.6) continue; B.box(mat.adobe, turn ? T : len / n + 0.02, h + 0.4, turn ? len / n + 0.02 : T, x + ax + (turn ? 0 : u), h / 2 - 0.2, z + az + (turn ? u : 0)); } }
    for (let i = 0; i < 9; i++) { const g = new THREE.DodecahedronGeometry(0.3 + 0.14 * r(i + 40), 0); g.scale(1, 0.55, 1); delete g.parameters; B.put(mat.adobe, g, x + (W / 2 + 0.5) * r(i + 50), 0.08, z + (D / 2 + 0.6) * r(i + 60), r(i)); }
    return;
  }
  const g = new THREE.BoxGeometry(W, H + 0.8, D, 6, 3, 5), p = g.attributes.position; delete g.parameters;
  // (battered: a hand wider at the foot than at the top; no wall quite true)
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / (H + 0.8) + 0.5, k = 1 + 0.045 * (1 - y) + 0.006 * Math.sin(p.getX(i) * 2.1 + y * 5) * (y < 1 ? 1 : 0); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  g.computeVertexNormals(); B.put(mat.adobe, g, x, (H + 0.8) / 2 - 0.6, z);
  // the parapet, rounded over
  for (const s of [-1, 1]) { B.cyl(mat.adobe, 0.2, 0.2, W + 0.1, x, H + 0.24, z + s * (D / 2 - 0.16), 10, 0, Math.PI / 2); B.cyl(mat.adobe, 0.2, 0.2, D + 0.1, x + s * (W / 2 - 0.16), H + 0.24, z, 10, Math.PI / 2); for (const q of [-1, 1]) B.put(mat.adobe, new THREE.SphereGeometry(0.27, 10, 8), x + s * (W / 2 - 0.16), H + 0.3, z + q * (D / 2 - 0.16)); }
  for (let u = -W / 2 + 0.7; u < W / 2 - 0.4; u += 0.92) for (const s of [-1, 1]) B.pole(mat.log, 0.075, 0.07, [x + u, H - 0.28, z + s * (D / 2 - 0.1)], [x + u, H - 0.3, z + s * (D / 2 + 0.34 + 0.05 * r(u * 7))], 7);
}
/** What a map puts up for the usual buildings, by its style (map.build). */
const STYLE = { adobe: { station: 'mudstation', cabin: 'mudhouse' }, himal: HIMAL_FOR, field: FIELD_FOR, tidal: TIDAL_FOR, bush: BUSH_FOR, highway: HIGHWAY_FOR };
/** An earthenware jar, r its belly's radius. */
function jar(B, x, y, z, r) {
  const g = new THREE.LatheGeometry([[0, 0], [0.55, 0], [0.9, 0.5], [1, 1.0], [0.8, 1.6], [0.42, 1.95], [0.46, 2.2], [0.36, 2.2], [0.3, 1.95]].map(([a, b]) => new THREE.Vector2(a * r, b * r)), 14); delete g.parameters;
  B.put(mat.clay, g, x, y, z);
}

const BUILD = {
  ...HIMAL_BUILD, ...FIELD_BUILD, ...TIDAL_BUILD, ...MINE_BUILD, ...BUSH_BUILD, ...CRAWL_BUILD, ...HIGHWAY_BUILD,
  // the ranger station: log walls on a slate footing, a deep porch on peeled posts, a green sheet roof, a stone chimney
  station(L) {
    const B = new Builder(), F = 0.42;
    B.box(mat.stone, 10.3, 1.0, 8.3, 0, F - 0.5, 0);
    const top = B.logWalls(10, 8, 3.2, { y0: F, r: 0.165, logs: LOGS, chink: mat.chink, ends: mat.sawn }), R = 2.3, W = { out: 0.21, casing: mat.green, sash: MAT.trim };
    B.gable(10, 8, top, R, { cover: mat.roof, under: mat.board, timber: mat.timber, wall: mat.siding, over: 0.75, front: 0.7, back: 0.7, trim: mat.green });
    B.on(0, 0, 4, 0, () => {
      B.door(1.05, 2.05, 0, F + 0.03, { leaf: mat.board, casing: mat.green, out: 0.21, step: mat.timber });
      for (const x of [-3, 3]) B.window(1.35, 1.1, x, F + 1.5, { ...W, bars: [3, 2] });
      for (const x of [-0.95, 0.95]) B.lantern(x, F + 2.0, 0.17);
      // the gable's little window
      B.window(0.8, 0.6, -2.9, top + 0.55, { casing: mat.green, sash: MAT.trim, out: 0.08 });
    });
    for (const s of [-1, 1]) B.on(s * 5, 0, 0, s * Math.PI / 2, () => { for (const x of [-2, 2]) B.window(1.2, 1.1, x, F + 1.5, W); });
    B.on(0, 0, -4, Math.PI, () => { for (const x of [-2.6, 2.6]) B.window(1.0, 0.9, x, F + 1.6, W); });
    // the porch: its deck on a slate and timber skirt, the steps, the peeled posts braced to the beam, the rafters
    B.box(mat.deck, 10.6, 0.07, 2.85, 0, F - 0.035, 5.5); B.box(mat.timber, 10.6, 0.2, 0.06, 0, F - 0.16, 6.9);
    for (const s of [-1, 1]) B.box(mat.timber, 0.06, 0.2, 2.8, s * 5.27, F - 0.16, 5.5);
    B.box(mat.dark, 10.3, 0.8, 2.6, 0, F - 0.55, 5.45); for (const x of [-5.1, -1.7, 1.7, 5.1]) B.box(mat.stone, 0.42, 1.1, 0.42, x, F - 0.78, 6.68);
    for (const [y, z] of [[0.28, 7.06], [0.14, 7.36]]) { B.box(mat.timber, 1.7, 0.055, 0.32, 0, y, z, 0, 0, 0, B.roll() * 0.1); for (const s of [-1, 1]) B.box(mat.timber, 0.06, y + 0.4, 0.28, s * 0.78, y / 2 - 0.22, z); }
    for (const x of [-4.95, -1.65, 1.65, 4.95]) {
      B.pole(mat.log, 0.125, 0.11, [x, F, 6.68], [x, 2.78, 6.68], 12);
      for (const s of [-1, 1]) if (Math.abs(x + s * 0.7) < 5.2) B.pole(mat.log, 0.055, 0.055, [x, 2.2, 6.68], [x + s * 0.6, 2.78, 6.68], 8);
    }
    B.cyl(mat.logDark, 0.13, 0.13, 11.0, 0, 2.88, 6.68, 12, 0, Math.PI / 2); for (const s of [-1, 1]) B.disc(mat.sawn, 0.12, s * 5.505, 2.88, 6.68, s * Math.PI / 2);
    for (let x = -5.2; x <= 5.21; x += 1.3) B.pole(mat.log, 0.055, 0.055, [x, 3.5, 4.1], [x, 2.93, 7.2], 7);
    B.slope(mat.board, 11.1, 0.03, 0, 3.58, 4.05, 2.98, 7.32); B.slope(mat.roof, 11.3, 0.08, 0, 3.66, 4.0, 3.03, 7.42);
    B.gutter(MAT.iron, [-5.6, 3.0, 7.46], [5.6, 3.0, 7.46], [5.12, 6.8, 0.3]);
    for (const s of [-1, 1]) B.gutter(MAT.iron, [s * 5.82, top - 0.36, 4.6], [s * 5.82, top - 0.36, -4.6], [s * 5.28, -4.1]);
    // the chimney through the roof, its flashing, its cap and pot
    B.box(mat.stone, 1.05, 7.2, 1.05, -3.1, 3.6, -2.0); B.box(MAT.steel, 1.2, 0.5, 1.2, -3.1, top + R * 0.42, -2.0, 0, 0, 0.38); B.box(mat.concrete, 1.3, 0.12, 1.3, -3.1, 7.2, -2.0);
    for (const x of [-3.32, -2.88]) B.cyl(MAT.rubber, 0.12, 0.14, 0.42, x, 7.45, -2.0, 10);
    // a notice board by the door, its papers pinned up
    B.box(mat.timber, 1.0, 0.75, 0.05, -1.62, F + 1.55, 4.21); for (const [x, y, w, h, m] of [[-1.85, 1.68, 0.26, 0.36, mat.white], [-1.52, 1.72, 0.24, 0.2, mat.yellow], [-1.5, 1.42, 0.3, 0.22, mat.white], [-1.84, 1.33, 0.2, 0.14, mat.white]]) B.box(m, w, h, 0.006, x, F + y, 4.24, 0, 0, B.roll() * 0.05);
    const g = B.build(L);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.98, 0.07), new THREE.MeshStandardMaterial({ map: signTexture((L.sign || 'Ashwood Ranger Station').toUpperCase()), roughness: 0.8 }));
    sign.position.set(0.5, top + 0.62, 4.2); sign.castShadow = true;
    g.add(sign);
    return g;
  },
  // the workshop: a timber frame in corrugated iron on a block footing, its roller door up: a bench along the back with
  // its tools on the wall over it, shelves of tins, a stack of tyres, strip lights
  garage(L) {
    const B = new Builder(), H = 3.4;
    B.box(mat.concrete, 7.3, 0.5, 7.2, 0, -0.19, 0.5);
    const wall = (x0, z0, x1, z1) => {
      const along = z0 === z1, len = Math.abs(along ? x1 - x0 : z1 - z0), x = (x0 + x1) / 2, z = (z0 + z1) / 2, sx = along ? 0 : -Math.sign(x), sz = along ? -Math.sign(z) : 0;
      B.box(mat.concrete, along ? len + 0.18 : 0.18, 0.95, along ? 0.18 : len + 0.18, x, 0.1, z); B.box(mat.tin, along ? len + 0.06 : 0.04, H - 0.5, along ? 0.04 : len + 0.06, x - sx * 0.05, 0.5 + (H - 0.5) / 2, z - sz * 0.05);
      const n = Math.max(1, Math.round(len / 0.9));
      for (let i = 0; i <= n; i++) { const f = i / n; B.box(mat.board, 0.09, H - 0.6, 0.09, x0 + (x1 - x0) * f + sx * 0.03, 0.58 + (H - 0.6) / 2, z0 + (z1 - z0) * f + sz * 0.03, 0, 0, 0, B.roll() * 0.15); }
      for (const y of [0.6, 1.95, H - 0.06]) B.box(mat.board, along ? len : 0.07, 0.1, along ? 0.07 : len, x + sx * 0.04, y, z + sz * 0.04, 0, 0, 0, B.roll() * 0.15);
    };
    wall(-3.5, -3, 3.5, -3); wall(3.5, -3, 3.5, 3); wall(-3.5, -3, -3.5, 3); wall(2.35, 3, 3.5, 3); wall(-3.5, 3, -2.35, 3);
    B.box(mat.tin, 4.8, 0.62, 0.05, 0, 3.1, 3.04); for (const s of [-1, 1]) B.box(mat.timber, 0.18, 2.85, 0.2, s * 2.42, 1.45, 3.0); B.box(mat.timber, 5.1, 0.2, 0.2, 0, 2.86, 3.0);
    // the roller door, up on its drum, its last slats hanging; its rails
    B.cyl(mat.blue, 0.24, 0.24, 4.6, 0, 3.05, 2.72, 14, 0, Math.PI / 2); for (let i = 0; i < 4; i++) B.box(mat.blue, 4.6, 0.09, 0.03, 0, 2.86 - i * 0.095, 2.9); for (const s of [-1, 1]) B.box(mat.steel, 0.06, 2.8, 0.09, s * 2.3, 1.46, 2.88);
    B.gable(7, 6, H, 1.25, { cover: mat.rust, timber: mat.board, wall: mat.tin, over: 0.45, front: 0.55, back: 0.3, thick: 0.045, every: 1.1 });
    for (const x of [-2.4, -1.2, 1.2, 2.4]) B.beam(mat.board, 0.06, 0.1, [x, H + 1.16 - Math.abs(x) * 0.357, -3], [x, H + 1.16 - Math.abs(x) * 0.357, 3.2]);
    for (const z of [-1.6, 0, 1.6]) B.box(mat.timber, 7, 0.16, 0.08, 0, H, z);
    B.gutter(MAT.steel, [3.98, H - 0.2, 3.4], [3.98, H - 0.2, -3.2], [3.66, -2.9]); B.gutter(MAT.steel, [-3.98, H - 0.2, -3.2], [-3.98, H - 0.2, 3.4], [-3.66, 3.12]);
    // inside: the bench, its shelf underneath, its vice; the board of tools over it
    B.box(mat.pale, 4.4, 0.08, 0.72, -0.9, 0.95, -2.55, 0, 0, 0, -0.25); for (const x of [-3.0, -0.9, 1.2]) for (const z of [-2.85, -2.25]) B.box(mat.board, 0.09, 0.9, 0.09, x, 0.5, z); B.box(mat.board, 4.2, 0.04, 0.6, -0.9, 0.32, -2.55);
    B.box(mat.siding, 3.4, 1.05, 0.03, -0.9, 1.78, -2.86);
    for (let i = 0; i < 15; i++) {
      const x = -2.45 + i * 0.215, l = 0.18 + 0.2 * Math.abs(B.roll(i)), y = 2.14 - l / 2, k = i % 5;
      if (k === 0) { B.box(mat.board, 0.035, l, 0.03, x, y, -2.83); B.box(MAT.steel, 0.12, 0.05, 0.05, x, y + l / 2, -2.82); }                          // a hammer
      else if (k === 1) { B.box(MAT.steel, 0.028, l, 0.012, x, y, -2.83); B.cyl(MAT.steel, 0.035, 0.035, 0.014, x, y + l / 2, -2.83, 6, Math.PI / 2); B.cyl(MAT.steel, 0.028, 0.028, 0.014, x, y - l / 2, -2.83, 6, Math.PI / 2); }   // a spanner
      else if (k === 2) { B.cyl(mat.red, 0.018, 0.018, l * 0.4, x, y + l * 0.3, -2.82, 6); B.cyl(MAT.steel, 0.006, 0.006, l * 0.6, x, y - l * 0.2, -2.82, 5); }   // a screwdriver
      else if (k === 3) { B.box(mat.red, 0.03, l * 0.6, 0.025, x - 0.022, y - l * 0.1, -2.82, 0, 0, -0.16); B.box(mat.red, 0.03, l * 0.6, 0.025, x + 0.022, y - l * 0.1, -2.82, 0, 0, 0.16); B.box(MAT.steel, 0.045, l * 0.3, 0.02, x, y + l * 0.3, -2.82); }   // pliers
      else B.put(MAT.rubber, new THREE.TorusGeometry(0.075, 0.012, 5, 14), x, y, -2.82);                                                                     // a belt
    }
    B.box(mat.red, 0.95, 0.9, 0.5, 2.05, 0.52, -2.62); for (let i = 0; i < 5; i++) { B.box(mat.red, 0.88, 0.14, 0.02, 2.05, 0.2 + i * 0.165, -2.36); B.box(MAT.steel, 0.6, 0.018, 0.03, 2.05, 0.25 + i * 0.165, -2.34); }     // the tool chest
    // shelves down one side, of tins, boxes and bottles
    for (let k = 0; k < 4; k++) B.box(mat.pale, 0.4, 0.035, 2.5, -3.2, 0.62 + k * 0.52, -0.7, 0, 0, 0, -0.2); for (const z of [-1.9, -0.7, 0.5]) for (const x of [-3.02, -3.38]) B.box(MAT.steel, 0.035, 2.3, 0.035, x, 1.2, z);
    const tins = [mat.red, mat.blue, mat.yellow, mat.steel, mat.white, MAT.rubber, MAT.brass];
    for (let k = 0; k < 4; k++) for (let i = 0; i < 9; i++) {
      const r = B.roll(i + k * 9), z = -1.78 + i * 0.27, y = 0.64 + k * 0.52, m = tins[Math.floor(Math.abs(r) * 6.99)], h = 0.13 + 0.16 * Math.abs(B.roll(3 + i));
      if (r > 0.72) continue; if (r > -0.2) B.cyl(m, 0.06 + 0.03 * Math.abs(r), 0.06 + 0.03 * Math.abs(r), h, -3.18 + r * 0.05, y + h / 2, z, 10); else B.box(m, 0.24, h, 0.19, -3.18, y + h / 2, z, r * 0.2);
    }
    // tyres stacked in the corner, one leaning on them; the strip lights; a calendar
    for (let i = 0; i < 4; i++) B.put(MAT.rubber, new THREE.TorusGeometry(0.29, 0.115, 8, 20), 3.0, 0.17 + i * 0.225, -1.5 + B.roll(i) * 0.03, 0, Math.PI / 2);
    B.put(MAT.rubber, new THREE.TorusGeometry(0.29, 0.115, 8, 20), 3.0, 0.42, -0.82, 0, -0.28);
    for (const x of [-1.6, 1.6]) { B.box(mat.white, 0.16, 0.05, 1.5, x, H - 0.13, -0.4); B.cyl(MAT.tube, 0.02, 0.02, 1.4, x, H - 0.18, -0.4, 8, Math.PI / 2); B.glow('tube', x * 0.4, H - 1.1, 0.3); }
    B.on(3.5, 0, -0.2, Math.PI / 2, () => B.window(1.3, 0.8, 0, 1.75, { glass: MAT.roomBare, casing: mat.board, sash: MAT.trim, bars: [3, 1], out: 0.05 }));
    B.on(0, 0, 3.06, 0, () => { B.lantern(-2.9, 2.3); B.glows.pop(); });
    const g = B.build(L), sign = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.52, 0.05), new THREE.MeshStandardMaterial({ map: signTexture('GARAGE · REPAIRS', 1024, 160), roughness: 0.75 }));
    sign.position.set(0, 3.12, 3.1); g.add(sign);
    return g;
  },
  flag(L) {
    const B = new Builder();
    B.cyl(mat.white, 0.05, 0.08, 9, 0, 4.5, 0, 8);
    B.box(mat.stone, 1.3, 0.5, 1.3, 0, 0.12, 0); B.box(mat.concrete, 1.42, 0.08, 1.42, 0, 0.4, 0); B.cyl(MAT.steel, 0.1, 0.12, 0.3, 0, 0.55, 0, 12); B.put(MAT.brass, new THREE.SphereGeometry(0.09, 10, 8), 0, 9.05, 0);
    B.pole(MAT.steel, 0.006, 0.006, [0.09, 1.2, 0], [0.06, 8.9, 0], 4); B.box(MAT.steel, 0.04, 0.16, 0.03, 0.09, 1.2, 0);
    const g = B.build(L);
    const flagGeo = new THREE.PlaneGeometry(2.2, 1.3, 12, 4);
    flagGeo.translate(1.1, 0, 0);
    const c = document.createElement('canvas'); c.width = 128; c.height = 76;
    const x = c.getContext('2d');
    x.fillStyle = '#2f5a3a'; x.fillRect(0, 0, 128, 76); x.fillStyle = '#e8893a'; x.beginPath(); x.moveTo(20, 60); x.lineTo(50, 18); x.lineTo(64, 38); x.lineTo(76, 26); x.lineTo(108, 60); x.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const flag = new THREE.Mesh(flagGeo, new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.9 }));
    flag.position.set(0.06, 8.2, 0);
    flag.castShadow = true;
    g.add(flag);
    g.userData.flag = flag;
    g.userData.flagBase = flagGeo.attributes.position.array.slice();
    return g;
  },
  // the fire tower: four timber legs crossed and braced, stairs winding up inside them, the lookout's cab all windows
  // under a shingled roof, a railed walk round it
  firetower(L) {
    const B = new Builder(), H = 14, at = (y) => 2.12 - 0.75 * y / H, C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (const [x, z] of C) { B.box(mat.concrete, 0.6, 0.7, 0.6, x * at(0), 0, z * at(0)); B.pole(mat.timber, 0.17, 0.14, [x * at(0), 0.2, z * at(0)], [x * at(H), H, z * at(H)], 10); }
    const N = 4, dy = H / N;
    for (let k = 0; k < N; k++) for (let i = 0; i < 4; i++) {
      const [ax, az] = C[i], [bx, bz] = C[(i + 1) % 4], y0 = 0.4 + k * dy, y1 = Math.min(H, 0.4 + (k + 1) * dy) - 0.1, p = (cx, cz, y) => [cx * at(y), y, cz * at(y)];
      B.beam(mat.timber, 0.08, 0.16, p(ax, az, y1), p(bx, bz, y1)); B.beam(mat.timber, 0.05, 0.13, p(ax, az, y0), p(bx, bz, y1)); B.beam(mat.timber, 0.05, 0.13, p(bx, bz, y0), p(ax, az, y1));
    }
    const F = 8, rise = (H - 0.1) / F;
    for (let f = 0; f < F; f++) {
      const s = f % 2 ? -1 : 1, z = (f % 2 ? 0.45 : -0.45), y0 = f * rise, r = at(y0) - 0.75, n = 9;
      for (const e of [-0.36, 0.36]) { B.beam(mat.board, 0.05, 0.2, [-s * r, y0 + 0.04, z + e], [s * r, y0 + rise + 0.02, z + e]); }
      B.beam(mat.board, 0.05, 0.06, [-s * r, y0 + 0.95, z + (f % 2 ? 0.36 : -0.36)], [s * r, y0 + rise + 0.95, z + (f % 2 ? 0.36 : -0.36)]);
      for (let i = 0; i < n; i++) B.box(mat.board, 0.24, 0.04, 0.72, -s * r + 2 * s * r * (i + 0.7) / n, y0 + rise * (i + 1) / n, z, 0, 0, 0, B.roll() * 0.15);
      B.box(mat.deck, 0.7, 0.06, 1.7, s * (r + 0.3), y0 + rise, 0);
    }
    // the cab
    for (const x of [-1.9, -0.65, 0.65, 1.9]) B.box(mat.timber, 0.12, 0.2, 4.6, x, H, 0);
    B.box(mat.deck, 4.7, 0.07, 4.7, 0, H + 0.13, 0); for (const s of [-1, 1]) { B.box(mat.timber, 4.7, 0.16, 0.05, 0, H + 0.1, s * 2.35); B.box(mat.timber, 0.05, 0.16, 4.7, s * 2.35, H + 0.1, 0); }
    for (const s of [-1, 1]) for (const [x, z] of [[-1, s], [s, 1]]) B.railing(mat.board, x === s && z === 1 ? [s * 2.28, H + 0.16, -2.28] : [-2.28, H + 0.16, s * 2.28], x === s && z === 1 ? [s * 2.28, H + 0.16, 2.28] : [2.28, H + 0.16, s * 2.28], 1.0, { posts: 3 });
    B.box(mat.siding, 3.0, 1.05, 3.0, 0, H + 0.68, 0);
    for (let i = 0; i < 4; i++) B.on(Math.sin(i * Math.PI / 2) * 1.5, 0, Math.cos(i * Math.PI / 2) * 1.5, i * Math.PI / 2, () => {
      B.window(2.76, 1.05, 0, H + 1.8, { glass: MAT.roomBare, casing: mat.green, sash: MAT.trim, bars: [4, 1], cased: 0.12 });
      if (!i) B.door(0.75, 1.0, 0.7, H + 0.18, { leaf: mat.green, casing: mat.green, light: false, cased: 0.05 });
    });
    B.hip(3.1, 3.1, H + 2.45, 1.25, { cover: mat.shingle, under: mat.board, timber: mat.board, trim: mat.green, over: 0.75 });
    B.pole(MAT.steel, 0.03, 0.015, [0, H + 3.6, 0], [0, H + 5.6, 0], 6); B.box(MAT.steel, 0.5, 0.02, 0.02, 0, H + 5.0, 0); B.box(MAT.steel, 0.35, 0.02, 0.02, 0, H + 5.3, 0);
    return B.build(L);
  },
  // the old mine: a timbered mouth in a slate face, its sets going back into the dark, rails out to a tipped-up spoil heap,
  // an ore tub on them
  mine(L) {
    const B = new Builder();
    B.box(mat.stone, 3.2, 4.6, 3.2, -3.3, 1.6, 2.3); B.box(mat.stone, 3.2, 4.4, 3.2, 3.3, 1.5, 2.3); B.box(mat.stone, 4.4, 1.6, 3.2, 0, 3.9, 2.3, 0, 0, 0.05);
    B.box(mat.dark, 3.6, 3.4, 0.1, 0, 1.6, 3.6); for (const s of [-1, 1]) B.box(mat.siding, 0.06, 3.1, 3.0, s * 1.68, 1.5, 2.1, 0, 0, 0, -0.3); B.box(mat.board, 3.4, 0.06, 3.0, 0, 3.12, 2.1, 0, 0, 0, -0.3);
    for (let k = 0; k < 4; k++) { const z = 0.35 + k * 0.95, t = -0.05 - k * 0.12; for (const s of [-1, 1]) B.pole(mat.timber, 0.17, 0.15, [s * 1.62, -0.2, z], [s * 1.45, 3.0, z], 9, t); B.pole(mat.timber, 0.19, 0.19, [-1.95, 3.12, z], [1.95, 3.12, z], 9, t); }
    B.box(mat.timber, 2.2, 0.42, 0.06, 0, 3.72, 0.55); B.on(0, 0, 0.62, Math.PI, () => { B.lantern(-1.05, 2.75); });
    for (const x of [-0.42, 0.42]) { B.box(mat.steel, 0.05, 0.1, 13, x, 0.07, -2.6); B.box(mat.steel, 0.11, 0.02, 13, x, 0.02, -2.6); } for (let z = -8.6; z <= 3.4; z += 0.72) B.box(mat.timber, 1.35, 0.11, 0.2, B.roll() * 0.04, 0.0, z, B.roll(1) * 0.06, 0, 0, B.roll(2) * 0.2);
    // the tub: a riveted iron box on its frame, ore in it
    B.box(mat.rust, 1.05, 0.72, 0.05, 0, 0.86, -5.35); B.box(mat.rust, 1.05, 0.72, 0.05, 0, 0.86, -3.75); for (const s of [-1, 1]) B.box(mat.rust, 0.05, 0.72, 1.6, s * 0.52, 0.86, -4.55); B.box(mat.steel, 0.9, 0.12, 1.7, 0, 0.45, -4.55);
    for (const s of [-1, 1]) for (const z of [-5.1, -4.0]) { B.cyl(mat.steel, 0.2, 0.2, 0.06, s * 0.42, 0.31, z, 14, 0, Math.PI / 2); B.cyl(mat.steel, 0.23, 0.23, 0.02, s * 0.38, 0.31, z, 14, 0, Math.PI / 2); }
    for (let i = 0; i < 22; i++) { const g = new THREE.DodecahedronGeometry(0.13 + 0.07 * Math.abs(B.roll(i)), 0); B.put(mat.stone, g, B.roll(i + 1) * 0.36, 1.18 + 0.1 * B.roll(i + 2), -4.55 + B.roll(i + 3) * 0.62, i, i * 2.1, 0, -0.35); }
    const heap = new THREE.PlaneGeometry(9, 9, 22, 22).rotateX(-Math.PI / 2), P = heap.attributes.position;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), r = Math.hypot(x / 4.3, z / 4.3), a = Math.atan2(z, x); P.setY(i, 2.5 * Math.max(0, 1 - r * (1 + 0.1 * Math.sin(a * 3) + 0.06 * Math.sin(a * 5 + 1))) + (0.16 * Math.sin(x * 4.1 + z) * Math.sin(z * 3.7 - x)) * Math.max(0, 1 - r) - 0.15); }
    heap.computeVertexNormals(); delete heap.parameters; B.put(mat.spoil, heap, -6, 0, -3.2);
    const g = B.build(L), sign = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.36, 0.03), new THREE.MeshStandardMaterial({ map: signTexture('ADIT No. 2', 1024, 176), roughness: 0.85 }));
    sign.position.set(0, 3.72, 0.51); sign.rotation.y = Math.PI; g.add(sign);
    return g;
  },
  // the summit lookout: a slate tower with a door, a timber deck and its railing on top, a spyglass; a cairn beside it
  lookout(L) {
    const B = new Builder();
    B.box(mat.stone, 4, 3.0, 4, 0, 1.1, 0); B.box(mat.stone, 4.3, 0.7, 4.3, 0, 0, 0); for (const x of [-2, -0.7, 0.7, 2]) B.box(mat.timber, 0.16, 0.2, 5.0, x, 2.68, 0);
    B.box(mat.deck, 4.9, 0.07, 4.9, 0, 2.82, 0);
    for (const s of [-1, 1]) { B.box(mat.timber, 4.9, 0.18, 0.06, 0, 2.76, s * 2.45); B.box(mat.timber, 0.06, 0.18, 4.9, s * 2.45, 2.76, 0); B.railing(mat.board, [-2.35, 2.85, s * 2.35], [2.35, 2.85, s * 2.35], 1.0, { posts: 3 }); B.railing(mat.board, [s * 2.35, 2.85, -2.35], [s * 2.35, 2.85, 2.35], 1.0, { posts: 3 }); }
    B.on(0, 0, 2, 0, () => { B.door(0.9, 1.9, 0, 0.36, { leaf: mat.board, casing: mat.timber, step: mat.concrete }); B.lantern(0.75, 1.9); });
    for (const s of [-1, 1]) B.on(s * 2, 0, 0, s * Math.PI / 2, () => B.window(0.6, 0.7, 0, 1.6, { casing: mat.timber, sash: MAT.trim }));
    B.pole(mat.steel, 0.05, 0.04, [1.5, 2.85, 1.7], [1.5, 3.95, 1.7], 8); B.pole(MAT.brass, 0.05, 0.075, [1.45, 4.0, 1.45], [1.6, 4.08, 2.1], 12);
    B.box(mat.timber, 1.6, 0.06, 0.4, -1.0, 3.3, -1.9); for (const x of [-1.6, -0.4]) B.box(mat.timber, 0.08, 0.42, 0.34, x, 3.06, -1.9);
    // (flat stones piled up, each its own)
    for (let i = 0; i < 9; i++) { const g = new THREE.DodecahedronGeometry(0.62 - i * 0.055, 0); g.scale(1, 0.42, 0.9); delete g.parameters; B.put(mat.stone, g, 5 + B.roll(i) * 0.05, 0.12 + i * 0.29, 3 + B.roll(i + 1) * 0.05, i * 1.7, B.roll(i) * 0.12); }
    return B.build(L);
  },
  // a lighthouse on the point: a tapering tower in white and red bands, its gallery and lantern room, the keeper's
  // house at its foot; the lamp glows (it shines at night)
  lighthouse(L) {
    const B = new Builder();
    const H = 24, bands = 6, r0 = 3.1, r1 = 2.0;
    for (let k = 0; k < bands; k++) {
      const a = r0 + (r1 - r0) * k / bands, b = r0 + (r1 - r0) * (k + 1) / bands;
      B.cyl(k % 2 ? mat.redwash : mat.white, b, a, H / bands, 0, H / bands * (k + 0.5), 0, 28);
    }
    B.box(mat.stone, 7.4, 0.9, 7.4, 0, -0.1, 0);
    for (const [y, a] of [[5.5, 0], [10.5, Math.PI / 2], [15.5, Math.PI], [19.5, 0]]) B.on(Math.sin(a) * (r0 - (r0 - r1) * y / H - 0.03), 0, Math.cos(a) * (r0 - (r0 - r1) * y / H - 0.03), a, () => B.window(0.55, 0.95, 0, y, { glass: MAT.roomBare, out: 0.06 }));
    B.on(0, 0, r0 - 0.06, 0, () => B.door(1.0, 2.1, 0, 0.36, { leaf: mat.green, light: false, out: 0.1, step: mat.concrete }));
    B.cyl(mat.concrete, 2.75, 2.3, 0.45, 0, H + 0.08, 0, 28);                 // the gallery, its rail
    for (let k = 0; k < 28; k++) { const a = k / 28 * Math.PI * 2; B.cyl(MAT.iron, 0.018, 0.018, 1.0, Math.cos(a) * 2.6, H + 0.8, Math.sin(a) * 2.6, 5); }
    for (const y of [0.75, 1.3]) B.put(MAT.iron, new THREE.TorusGeometry(2.6, 0.03, 6, 36), 0, H + y, 0, 0, Math.PI / 2);
    B.cyl(mat.glass, 1.42, 1.42, 2.2, 0, H + 1.4, 0, 12); for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; B.box(mat.white, 0.05, 2.2, 0.07, Math.sin(a) * 1.44, H + 1.4, Math.cos(a) * 1.44, a); }   // the lantern room
    B.cyl(mat.redwash, 0.25, 1.75, 1.2, 0, H + 3.1, 0, 20); B.put(mat.redwash, new THREE.SphereGeometry(0.32, 12, 8), 0, H + 3.8, 0); B.cyl(MAT.iron, 0.03, 0.03, 1.2, 0, H + 4.5, 0, 5);
    // the keeper's house
    B.box(mat.white, 6.5, 3.2, 5, 6.8, 1.6, 0); B.box(mat.concrete, 6.8, 0.6, 5.3, 6.8, 0.1, 0);
    B.on(6.8, 0, 0, 0, () => B.hip(6.5, 5, 3.2, 1.7, { cover: mat.tiles, under: mat.board, timber: mat.timber, over: 0.6 }));
    B.on(6.8, 0, 2.5, 0, () => { B.door(0.95, 2.05, 0, 0.42, { leaf: mat.green, step: mat.concrete }); for (const x of [-2, 2]) B.window(0.95, 1.1, x, 1.75, { casing: mat.green, sash: MAT.trim }); B.lantern(0.85, 2.3); });
    B.on(10.05, 0, 0, Math.PI / 2, () => { for (const x of [-1.2, 1.2]) B.window(0.9, 1.0, x, 1.75, { casing: mat.green, sash: MAT.trim }); });
    const g = B.build(L);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.7, 12, 10), new THREE.MeshStandardMaterial({ color: 0xfff2c0, emissive: 0xffe8a0, emissiveIntensity: 2.5 }));
    lamp.position.set(0, H + 1.4, 0);
    g.add(lamp);
    return g;
  },
  // the desert's buildings (a map's build: 'adobe'): mud brick plastered with mud, thick walls battered a little, small
  // deep windows, palm beams run out through them, a flat roof inside a parapet worn round at its corners
  mudhouse(L) {
    const B = new Builder(), r = (k) => B.roll(k + Math.round(Math.abs(L.x * 3 + L.z))), W = 7.2 + r(1), D = 5.4 + 0.6 * r(2), H = 3.1, broken = L.ruin;
    adobe(B, 0, 0, W, D, H, r, broken);
    if (!broken) {
      B.on(0, 0, D / 2 + 0.02, 0, () => { B.door(0.95, 1.95, -0.6, 0.08, { leaf: mat.greenDoor || mat.green, casing: mat.timber, step: mat.concrete }); B.window(0.6, 0.65, 1.7, 1.7, { casing: mat.timber, sash: mat.timber }); B.lantern(0.35, 1.95); });
      B.on(W / 2 + 0.02, 0, 0, Math.PI / 2, () => B.window(0.55, 0.6, 0, 1.75, { casing: mat.timber, sash: mat.timber }));
      // a ladder to the roof, a bench along the wall, water jars, a reed shade on poles
      B.pole(mat.timber, 0.04, 0.035, [-W / 2 - 0.75, 0, -0.6], [-W / 2 - 0.12, H + 0.9, -0.6], 6); B.pole(mat.timber, 0.04, 0.035, [-W / 2 - 0.75, 0, -0.1], [-W / 2 - 0.12, H + 0.9, -0.1], 6);
      for (let i = 1; i < 11; i++) B.pole(mat.timber, 0.02, 0.02, [-W / 2 - 0.75 + 0.057 * i, 0.36 * i, -0.64], [-W / 2 - 0.75 + 0.057 * i, 0.36 * i, -0.06], 5);
      B.box(mat.adobe, 2.4, 0.42, 0.5, 2.1, 0.21, D / 2 + 0.3);
      jar(B, 0.9, 0, D / 2 + 0.42, 0.3); jar(B, 1.0, 0.42, D / 2 + 0.3, 0.17);
      for (const x of [-W / 2 + 0.3, -W / 2 + 2.3]) B.pole(mat.log, 0.055, 0.045, [x, 0, D / 2 + 2.3], [x, 2.35, D / 2 + 2.3], 7);
      B.pole(mat.log, 0.05, 0.05, [-W / 2 + 0.1, 2.38, D / 2 + 2.3], [-W / 2 + 2.5, 2.38, D / 2 + 2.3], 7);
      for (let i = 0; i < 9; i++) B.pole(mat.timber, 0.022, 0.018, [-W / 2 + 0.15 + i * 0.29, 2.62, D / 2 - 0.05], [-W / 2 + 0.15 + i * 0.29 + 0.05 * r(i + 30), 2.4, D / 2 + 2.6], 5);
      B.slope(mat.thatch || mat.board, 2.55, 0.05, -W / 2 + 1.3, 2.68, D / 2 - 0.05, 2.45, D / 2 + 2.55);
    }
    return B.build(L);
  },
  mudstation(L) {
    const B = new Builder(), r = (k) => B.roll(k + 5);
    adobe(B, 0, 0, 11, 8, 3.7, r); adobe(B, -7.2, -1.2, 4.6, 4.8, 3.0, r); adobe(B, 4.1, -2.4, 3.4, 3.4, 6.3, r);
    B.on(0, 0, 4.02, 0, () => {
      B.door(1.2, 2.2, 0, 0.1, { leaf: mat.board, casing: mat.timber, step: mat.concrete });
      for (const x of [-3.4, -1.9, 1.9, 3.4]) B.window(0.75, 0.95, x, 1.8, { casing: mat.timber, sash: mat.timber, bars: [2, 3] });
      for (const x of [-0.95, 0.95]) B.lantern(x, 2.15);
    });
    for (const s of [-1, 1]) B.on(s * 5.52, 0, 0.8, s * Math.PI / 2, () => B.window(0.7, 0.9, 0.4, 1.8, { casing: mat.timber, sash: mat.timber, bars: [2, 3] }));
    B.on(4.1, 0, -0.69, 0, () => B.window(0.5, 0.7, 0, 5.2, { casing: mat.timber, sash: mat.timber }));
    // the arcade before it: five square piers, a beam, palm rafters and matting over them
    for (let i = 0; i < 6; i++) { const x = -5.2 + i * 2.08; B.box(mat.adobe, 0.46, 2.6, 0.46, x, 1.3, 7.2); B.box(mat.adobe, 0.6, 0.18, 0.6, x, 2.62, 7.2); }
    B.box(mat.timber, 11.2, 0.22, 0.2, 0, 2.82, 7.2);
    for (let x = -5.3; x <= 5.31; x += 0.62) B.pole(mat.log, 0.05, 0.045, [x, 3.14, 3.9], [x, 2.98, 7.75], 7);
    B.slope(mat.board, 11.4, 0.05, 0, 3.22, 3.9, 3.05, 7.85);
    B.box(mat.concrete, 11.6, 0.14, 3.6, 0, 0.05, 5.7);
    B.box(mat.adobe, 2.8, 0.45, 0.55, -3.6, 0.32, 4.4); B.box(mat.adobe, 2.8, 0.45, 0.55, 3.6, 0.32, 4.4); jar(B, 1.55, 0.12, 4.5, 0.34); jar(B, -1.6, 0.12, 4.45, 0.28); jar(B, 5.0, 0.12, 6.6, 0.36);
    // the tank on the roof, its pipe; an aerial
    B.cyl(mat.white, 0.75, 0.75, 1.3, -2.6, 4.55, -1.6, 16); B.cyl(MAT.steel, 0.78, 0.78, 0.05, -2.6, 5.22, -1.6, 16); B.pole(MAT.steel, 0.03, 0.03, [-1.9, 4.0, -1.6], [-1.9, 0.2, -4.06], 6); B.pole(MAT.steel, 0.025, 0.015, [2.0, 3.9, -3.2], [2.0, 8.2, -3.2], 6);
    const g = B.build(L);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.86, 0.07), new THREE.MeshStandardMaterial({ map: signTexture((L.sign || 'Station').toUpperCase()), roughness: 0.8 }));
    sign.position.set(0, 3.62, 4.12); g.add(sign);
    return g;
  },
  // a herder's tent: black goat hair cloth in strips over two rows of poles, guyed out, its front open to the shade
  tent(L) {
    const B = new Builder(), cloth = mat.goat, W = 6.4, D = 4.2, G = new THREE.PlaneGeometry(W, D, 24, 14); G.rotateX(-Math.PI / 2);
    const P = G.attributes.position, top = (x, z) => { const u = x / (W / 2), v = z / (D / 2), pole = Math.max(...[-0.62, 0, 0.62].map((p) => Math.exp(-((u - p) ** 2) * 26))); return 1.35 + (0.72 + 0.22 * pole) * (1 - Math.abs(v) ** 1.7) - 0.75 * Math.max(0, -v) ** 3 - 0.2 * Math.abs(u) ** 4; };
    for (let i = 0; i < P.count; i++) P.setY(i, top(P.getX(i), P.getZ(i)));
    G.computeVertexNormals(); delete G.parameters; const under = G.clone(); under.index.array.reverse(); under.computeVertexNormals(); delete under.parameters;
    B.put(cloth, G, 0, 0, 0); B.put(cloth, under, 0, -0.02, 0);
    for (const u of [-0.62, 0, 0.62]) { B.pole(mat.log, 0.045, 0.04, [u * W / 2, 0, 0], [u * W / 2, top(u * W / 2, 0), 0], 7); B.pole(mat.log, 0.035, 0.03, [u * W / 2, 0, D / 2 - 0.05], [u * W / 2, top(u * W / 2, D / 2), D / 2 - 0.05], 7); }
    for (const [x, z] of [[-1, -1], [-0.4, -1], [0.4, -1], [1, -1], [-1, 1], [-0.4, 1], [0.4, 1], [1, 1], [-1.0, 0], [1.0, 0]]) { const a = [x * W / 2, top(x * W / 2, z * D / 2), z * D / 2], b = [x * W / 2 + (Math.abs(x) === 1 ? x * 1.5 : 0), 0.02, z * D / 2 + z * 1.6]; B.pole(mat.timber, 0.008, 0.008, a, b, 4); B.pole(mat.timber, 0.02, 0.015, [b[0], -0.1, b[2]], [b[0] + 0.05 * x, 0.22, b[2] + 0.06 * z], 5); }
    // rugs, cushions, a chest, the tea things by a ring of stones
    B.box(mat.redwash, 2.4, 0.03, 1.7, -1.1, 0.02, -0.2, 0.05); B.box(mat.goat, 2.0, 0.035, 1.5, 1.4, 0.02, -0.1, -0.06); for (const [x, z] of [[-2.0, -0.9], [-1.2, -1.0], [-0.4, -0.95], [1.1, -0.9]]) B.box(mat.redwash, 0.6, 0.2, 0.4, x, 0.13, z, 0.1 * B.roll(x * 9));
    B.box(mat.board, 0.95, 0.5, 0.5, 2.4, 0.27, -1.0, -0.2); jar(B, 2.5, 0, 0.6, 0.24);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, g = new THREE.DodecahedronGeometry(0.12 + 0.03 * B.roll(i), 0); delete g.parameters; B.put(mat.stone, g, 0.4 + Math.cos(a) * 0.38, 0.05, 3.2 + Math.sin(a) * 0.38); }
    B.cyl(MAT.iron, 0.07, 0.1, 0.17, 0.4, 0.16, 3.2, 10);
    return B.build(L);
  },
  // a well: its stone ring, two forked posts, the beam and its wheel, the rope and the bucket, a trough for the camels
  well(L) {
    const B = new Builder();
    for (let i = 0; i < 14; i++) for (let k = 0; k < 3; k++) { const a = (i + (k & 1) * 0.5) / 14 * Math.PI * 2; B.box(mat.stone, 0.46, 0.27, 0.32, Math.cos(a) * 1.0, 0.13 + k * 0.265, Math.sin(a) * 1.0, -a + Math.PI / 2, 0, 0, B.roll(i * 3 + k) * 0.12); }
    B.cyl(MAT.rubber, 0.85, 0.85, 0.04, 0, 0.35, 0, 18);
    for (const s of [-1, 1]) { B.pole(mat.log, 0.09, 0.075, [s * 1.35, -0.2, 0], [s * 1.2, 2.15, 0], 8); B.pole(mat.log, 0.045, 0.035, [s * 1.22, 1.9, 0], [s * 1.22, 2.45, 0.25], 6); B.pole(mat.log, 0.045, 0.035, [s * 1.22, 1.9, 0], [s * 1.22, 2.45, -0.25], 6); }
    B.pole(mat.log, 0.07, 0.07, [-1.6, 2.25, 0], [1.6, 2.25, 0], 8); B.cyl(mat.board, 0.26, 0.26, 0.1, 0, 2.15, 0, 16, 0, Math.PI / 2);
    B.pole(mat.timber, 0.012, 0.012, [0, 2.1, 0.25], [0.3, 0.95, 0.5], 5); B.cyl(MAT.steel, 0.15, 0.11, 0.24, 0.32, 0.88, 0.52, 12);
    B.box(mat.concrete, 2.6, 0.42, 0.75, 0.2, 0.2, 2.2); B.box(MAT.rubber, 2.36, 0.03, 0.52, 0.2, 0.405, 2.2);
    return B.build(L);
  },
  // an ice fisher's hut out on the lake: a plank box on two timber runners that a truck drags out in December, its
  // stove pipe, snow on the roof, a hole in the ice beside it with a tip-up over it, a sledge and a crate
  icehut(L) {
    const B = new Builder(), wall = [mat.redwash, mat.board, mat.green, mat.siding][Math.abs(Math.round(L.x + L.z)) % 4];
    for (const s of [-1, 1]) { B.box(mat.timber, 3.1, 0.16, 0.14, 0, 0.09, s * 0.75); B.box(mat.timber, 0.4, 0.14, 0.14, 1.66, 0.17, s * 0.75, 0, 0.45); }
    B.box(mat.board, 2.5, 0.08, 1.9, 0, 0.21, 0); B.box(wall, 2.4, 1.85, 1.8, 0, 1.15, 0);
    for (const x of [-1.2, 1.2]) for (const z of [-0.9, 0.9]) B.box(mat.timber, 0.09, 1.9, 0.09, x, 1.17, z);
    // (a shed roof, pitched to the back, the snow lying a hand deep on it)
    B.box(mat.tin, 2.8, 0.05, 2.3, 0, 2.2, 0, 0, 0.12); B.box(mat.snow, 2.76, 0.17, 2.24, 0, 2.31, 0, 0, 0.12);
    B.on(0, 0, 0.9, 0, () => { B.door(0.75, 1.6, -0.5, 0.25, { leaf: mat.board, casing: mat.timber, light: false }); B.window(0.5, 0.45, 0.6, 1.45, { casing: mat.timber, sash: MAT.trim }); });
    B.on(1.2, 0, 0, Math.PI / 2, () => B.window(0.45, 0.4, 0, 1.45, { casing: mat.timber, sash: MAT.trim }));
    B.pole(MAT.iron, 0.055, 0.055, [-0.75, 2.1, -0.4], [-0.75, 3.0, -0.4], 8); B.cyl(MAT.iron, 0.03, 0.11, 0.1, -0.75, 3.06, -0.4, 8);
    // the hole, dark water in it and the ice bored out of it heaped round; the tip-up, its line and flag
    const hx = 0.4, hz = 2.5; B.cyl(MAT.iron, 0.15, 0.15, 0.03, hx, 0.02, hz, 14);
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + B.roll(i), g = new THREE.DodecahedronGeometry(0.1 + 0.05 * B.roll(i + 20), 0); g.scale(1, 0.5, 1); delete g.parameters; B.put(mat.snow, g, hx + Math.cos(a) * 0.3, 0.03, hz + Math.sin(a) * 0.3, a); }
    B.box(mat.timber, 0.6, 0.03, 0.04, hx, 0.09, hz); B.pole(MAT.iron, 0.006, 0.004, [hx, 0.1, hz], [hx + 0.12, 0.75, hz], 5); B.box(mat.redwash, 0.14, 0.1, 0.006, hx + 0.19, 0.7, hz);
    // a stool, a crate for the catch, and the sledge it all came on
    B.box(mat.board, 0.38, 0.05, 0.3, hx - 0.55, 0.4, hz + 0.2, 0.3); for (const [x, z] of [[-0.14, -0.1], [0.14, -0.1], [-0.14, 0.1], [0.14, 0.1]]) B.box(mat.timber, 0.04, 0.4, 0.04, hx - 0.55 + x, 0.2, hz + 0.2 + z);
    B.box(mat.board, 0.6, 0.3, 0.4, -1.0, 0.16, 1.9, 0.5);
    for (const s of [-1, 1]) B.box(mat.timber, 1.5, 0.07, 0.05, -2.3, 0.05, 0.4 + s * 0.25, 0.2); for (let i = 0; i < 5; i++) B.box(mat.board, 0.1, 0.03, 0.62, -2.9 + i * 0.3, 0.13, 0.4, 0.2);
    return B.build(L);
  },
  mast(L) {
    const B = new Builder();
    const H = 26;
    // (a lattice of galvanised tube, three-sided, its dishes and aerials, the guys; the equipment hut at its foot)
    const at = (k, y) => { const a = k * Math.PI * 2 / 3 + 0.5, r = 0.62 - 0.32 * y / H; return [Math.sin(a) * r, y, Math.cos(a) * r]; };
    B.box(mat.concrete, 1.9, 0.5, 1.9, 0, 0, 0);
    for (let k = 0; k < 3; k++) { B.pole(MAT.steel, 0.055, 0.04, at(k, 0.2), at(k, H), 7); for (let y = 0.4, i = 0; y < H - 1; y += 1.1, i++) { B.pole(MAT.steel, 0.017, 0.017, at(k, y), at(k + 1, y), 4); B.pole(MAT.steel, 0.017, 0.017, at(i % 2 ? k : k + 1, y), at(i % 2 ? k + 1 : k, y + 1.1), 4); } B.pole(MAT.steel, 0.012, 0.012, at(k, H * 0.75), [at(k, 0)[0] * 15, 0, at(k, 0)[2] * 15], 4); }
    for (const [y, a, r] of [[H - 4, 0.6, 0.55], [H - 7, 2.4, 0.8], [H - 9.5, 4.2, 0.6]]) { const d = new THREE.SphereGeometry(r, 16, 6, 0, Math.PI * 2, 0, 0.75); d.rotateX(-Math.PI / 2); d.translate(0, 0, r); B.put(mat.dish, d, Math.sin(a) * 0.5, y, Math.cos(a) * 0.5, a + Math.PI); B.cyl(MAT.steel, 0.02, 0.02, 0.4, Math.sin(a) * 0.4, y, Math.cos(a) * 0.4, 5, Math.PI / 2, 0, a); }
    for (const y of [H - 2, H - 1]) B.pole(MAT.steel, 0.012, 0.012, [-0.7, y, 0], [0.7, y, 0], 4);
    B.box(mat.concrete, 2.3, 0.4, 1.9, 2.5, 0.05, 0); B.box(mat.white, 2, 1.9, 1.6, 2.5, 1.15, 0); B.box(mat.tin, 2.4, 0.06, 2.0, 2.5, 2.14, 0, 0, 0.05);
    B.on(2.5, 0, 0.8, 0, () => { B.door(0.8, 1.7, -0.4, 0.25, { leaf: mat.steel, light: false }); for (let i = 0; i < 6; i++) B.box(MAT.steel, 0.5, 0.05, 0.03, 0.55, 1.1 + i * 0.08, 0.02, 0, 0.5); });
    const g = B.build(L);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), new THREE.MeshStandardMaterial({ color: 0xff3020, emissive: 0xff2010, emissiveIntensity: 3 }));
    lamp.position.set(0, H + 0.3, 0);
    g.add(lamp);
    return g;
  },
  // Korlai's fort along its ridge: curtain walls with merlons standing on the ground under them all the way (the
  // ridge's crest rises and falls), round bastions, gateways at both ends with the road through them, the gable of
  // its ruined church inside
  fort(L, world) {
    const B = new Builder(), { walls, towers, church } = fortPlan(L.len), { wall: T, height: HT, tower: TR } = FORT;
    const c = Math.cos(L.yaw || 0), s = Math.sin(L.yaw || 0);
    const g = (x, z) => groundOf(world, L.x + x * c + z * s, L.z - x * s + z * c) - L.y;
    for (const [x0, z0, x1, z1] of walls) {
      const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 4)), along = z0 === z1;
      // (out of the fort: the side its merlons stand on)
      const ox = along ? 0 : Math.sign(x0), oz = along ? Math.sign(z0) : 0;
      for (let k = 0; k < n; k++) {
        const xa = x0 + (x1 - x0) * k / n, za = z0 + (z1 - z0) * k / n, xb = x0 + (x1 - x0) * (k + 1) / n, zb = z0 + (z1 - z0) * (k + 1) / n;
        const ga = g(xa, za), gb = g(xb, zb), foot = Math.min(ga, gb) - 1.5, top = (ga + gb) / 2 + HT, l = len / n + 0.25;
        B.box(mat.fort, along ? l : T, top - foot, along ? T : l, (xa + xb) / 2, (foot + top) / 2, (za + zb) / 2);
        B.box(mat.fortTop, along ? l : T + 0.2, 0.25, along ? T + 0.2 : l, (xa + xb) / 2, top - 0.2, (za + zb) / 2);
        for (let m = 0; m < 2; m++) {
          const f = (m + 0.25) / 2, mx = xa + (xb - xa) * f, mz = za + (zb - za) * f;
          B.box(mat.fort, along ? 1.0 : T * 0.45, 0.95, along ? T * 0.45 : 1.0, mx + ox * T * 0.27, top + 0.45, mz + oz * T * 0.27);
        }
      }
    }
    for (const [x, z] of towers) {
      const g0 = g(x, z), foot = g0 - 2, top = g0 + HT + 1.2;
      B.cyl(mat.fort, TR, TR + 0.35, top - foot, x, (foot + top) / 2, z, 14);
      B.cyl(mat.fortTop, TR + 0.15, TR + 0.15, 0.3, x, top - 0.1, z, 14);
      for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2; B.box(mat.fort, 1.1, 0.95, 0.7, x + Math.cos(a) * (TR - 0.3), top + 0.45, z + Math.sin(a) * (TR - 0.3), -a + Math.PI / 2); }
    }
    // the gateways: a lintel over each, and its jambs
    for (const sx of [-1, 1]) {
      const x = sx * L.len / 2, g0 = g(x, 0);
      B.box(mat.fortTop, T + 0.6, 1.8, FORT.gate * 2 + 1.6, x, g0 + 5.4, 0);
      for (const sz of [-1, 1]) B.box(mat.fortTop, T + 0.6, HT + 1, 1.0, x, g0 + (HT + 1) / 2 - 0.5, sz * (FORT.gate + 0.3));
    }
    // the church's gable: a wall with a pointed top, a dark doorway and a window, open sky behind
    const [cx, cz, cw] = church, gc = g(cx, cz), ch = 8;
    B.box(mat.fort, cw, ch, 0.9, cx, gc + ch / 2 - 0.8, cz);
    const shape = new THREE.Shape([new THREE.Vector2(-cw / 2, 0), new THREE.Vector2(cw / 2, 0), new THREE.Vector2(0, 3.6)]);
    const gable = new THREE.ExtrudeGeometry(shape, { depth: 0.9, bevelEnabled: false });
    gable.translate(0, 0, -0.45);
    B.put(mat.fort, gable, cx, gc + ch - 0.8, cz);
    B.box(mat.dark, 2.0, 3.6, 0.95, cx, gc + 1.0, cz);
    B.box(mat.dark, 1.0, 1.6, 0.95, cx, gc + 5.6, cz);
    return B.build(L);
  },
  // a road's bridge over a river (world/maps/country.js bridged): its road is the ground's own; round it a footpath each side on the edge of the deck, a
  // parapet between that and the road, its ends painted, the deck's side with its bays open over the water, round-nosed piers between them
  roadbridge(L) {
    const B = new Builder(), P = L.line.map(([x, z]) => [x - L.x, z - L.z]), n = P.length, warn = [mat.yellow, mat.dark];
    const dir = P.map((_, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; });
    for (const s of [-1, 1]) {
      const at = (i, o) => [P[i][0] + dir[i][1] * s * o, P[i][1] - dir[i][0] * s * o];
      for (let i = 1; i < n; i++) {
        const run = (m, o, w, h, y, more = 0.03) => { const a = at(i - 1, o), b = at(i, o); B.box(m, w, h, Math.hypot(b[0] - a[0], b[1] - a[1]) + more, (a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, Math.atan2(b[0] - a[0], b[1] - a[1])); };
        run(mat.concrete, L.half + 0.45, 0.26, 1.0, 0.32); run(i % 2 ? mat.white : mat.concrete, L.half + 0.45, 0.36, 0.1, 0.86);          // parapet and coping
        run(mat.concrete, L.half + 2.0, 3.2, 0.36, 0.02); run(mat.concrete, L.half + 3.55, 0.2, 0.7, -0.02); run(mat.concrete, L.half + 0.1, 0.9, 0.4, -0.185);                                  // footpath, the deck's edge
        const a = at(i, L.half + 3.5); if (i < n - 1) for (const y of [0.55, 1.0]) { const b = at(i - 1, L.half + 3.5); B.pole(mat.steel, 0.028, 0.028, [b[0], y, b[1]], [a[0], y, a[1]], 6, 0); }
        if (i < n - 1) B.box(mat.concrete, 0.13, 1.0, 0.13, a[0], 0.6, a[1], Math.atan2(dir[i][0], dir[i][1]));
        // (a pier every third length, solid at the banks; the bays between them dark under the deck)
        const bank = i < 3 || i > n - 3; run(bank ? mat.concrete : mat.dark, L.half + (bank ? 3.47 : 3.25), 0.3, 4.4, -2.5, 0.06);
        if (!bank && i % 3 === 0) { const q = at(i, L.half + 3.4), ry = Math.atan2(dir[i][0], dir[i][1]); B.box(mat.concrete, 0.7, 4.2, 0.7, q[0], -2.4, q[1], ry); B.cyl(mat.concrete, 0.35, 0.35, 4.2, ...((e) => [e[0], -2.4, e[1]])(at(i, L.half + 3.75)), 12); }
      }
      // the parapet's ends: a block with warning stripes
      for (const i of [0, n - 1]) { const q = at(i, L.half + 0.45), ry = Math.atan2(dir[i][0], dir[i][1]); for (let k = 0; k < 5; k++) B.box(warn[k % 2], 0.42, 0.24, 0.42, q[0], 0.02 + k * 0.24, q[1], ry); }
    }
    return B.build(L);
  },
  // a wind turbine: a tapering white tower on its concrete plinth, the nacelle, and its three blades on a hub that
  // turns (render/Landmarks.js update); all of them facing into the wind, a red light on top for aircraft
  turbine(L) {
    const B = new Builder(), H = 62, BL = 31;
    B.cyl(mat.concrete, 3.4, 3.6, 1.2, 0, 0.2, 0, 16);
    B.cyl(mat.turbine, 1.25, 2.1, H, 0, H / 2, 0, 16);
    B.box(mat.turbine, 3.0, 3.3, 9.5, 0, H + 1.5, 1.2);
    B.cyl(mat.turbine, 1.4, 1.6, 1.2, 0, H + 1.5, -3.8, 12, Math.PI / 2);
    const g = B.build({ ...L, yaw: WIND_YAW });
    const R = new Builder();
    R.put(mat.turbine, new THREE.SphereGeometry(1.5, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0, 0, 0, 0, -Math.PI / 2);
    for (let k = 0; k < 3; k++) {
      const blade = new THREE.CylinderGeometry(0.16, 0.95, BL, 6);
      blade.scale(1, 1, 0.32);
      blade.rotateY(0.25);                                                   // (its pitch)
      blade.translate(0, BL / 2 + 1.2, 0);
      R.put(mat.turbine, blade, 0, 0, 0, 0, 0, k * Math.PI * 2 / 3);
    }
    const rotor = R.build({ x: 0, y: H + 1.5, z: -4.6, yaw: 0 });
    // (each turning at its own pace, from its own place in the row)
    rotor.rotation.z = (L.x * 0.37 + L.z * 0.11) % (Math.PI * 2);
    rotor.userData.spin = 1.25 + 0.3 * Math.abs(Math.sin(L.x * 12.9898 + L.z * 78.233));
    g.add(rotor);
    g.userData.rotor = rotor;
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), new THREE.MeshStandardMaterial({ color: 0xff3020, emissive: 0xff2010, emissiveIntensity: 3 }));
    lamp.position.set(0, H + 3.4, 4.5);
    g.add(lamp);
    return g;
  },
  // a log pile at the roadside: long stems stacked in a pyramid between stakes, their cut ends pale
  logs(L) {
    const B = new Builder(), len = 8, R = 0.26, rows = [5, 4, 3, 2];
    rows.forEach((n, row) => {
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * R * 2.02, y = R + row * R * 1.75, r = R * (0.92 + 0.08 * B.roll(i)), l = len / 2 + B.roll(i + 1) * 0.3, e = B.roll(i + 2) * 0.25, tone = B.roll(3) * 0.18;
        B.pole(mat.bark, r, r * 0.93, [x, y, e - l], [x, y, e + l], 12, tone);
        B.disc(mat.sawn, r * 0.95, x, y, e + l + 0.004, 0, B.roll() * 0.2, 12); B.disc(mat.sawn, r * 0.95, x, y, e - l - 0.004, Math.PI, B.roll() * 0.2, 12);
      }
    });
    for (const x of [-1.6, 1.6]) for (const z of [-2.5, 2.5]) B.pole(mat.log, 0.1, 0.08, [x * 0.97, -0.3, z], [x * 1.05, 2.1, z], 9);
    return B.build(L);
  },
  // the sawmill: an open shed on posts under a tin roof, the saw bench through it with its blade, a log deck at
  // one end and the sawdust heap at the other
  sawmill(L) {
    const B = new Builder(), w = 14, d = 9, H = 4.2;
    for (const x of [-6, 0, 6]) for (const z of [-4, 4]) {
      B.box(mat.concrete, 0.5, 0.6, 0.5, x, 0.05, z); B.box(mat.timber, 0.26, H - 0.3, 0.26, x, 0.3 + (H - 0.3) / 2, z);
      for (const s of [-1, 1]) if (Math.abs(x + s) < 6.6) B.beam(mat.timber, 0.12, 0.12, [x, H - 1.1, z], [x + s * 0.95, H - 0.1, z]);
    }
    // (the roof's ridge runs along the shed; its trusses across it)
    for (const z of [-4, 4]) B.box(mat.timber, w + 0.5, 0.26, 0.2, 0, H, z);
    const R = 1.7; for (const x of [-6, -3, 0, 3, 6]) { B.box(mat.timber, 0.12, 0.18, d - 0.6, x, H + 0.12, 0); B.beam(mat.timber, 0.1, 0.16, [x, H + 0.1, -4.4], [x, H + R, 0]); B.beam(mat.timber, 0.1, 0.16, [x, H + 0.1, 4.4], [x, H + R, 0]); B.box(mat.timber, 0.1, R, 0.1, x, H + R / 2, 0); for (const s of [-1, 1]) B.beam(mat.timber, 0.08, 0.1, [x, H + 0.2, 0], [x, H + R * 0.55, s * 1.95]); }
    B.on(0, 0, 0, Math.PI / 2, () => { B.gable(d, w, H + 0.12, R, { cover: mat.rust, timber: mat.board, over: 0.7, front: 0.6, back: 0.6, thick: 0.045, every: 1.5 }); });
    // the headrig: rails on sleepers, the carriage with a log dogged on it, part squared; the great blade in its guard;
    // the engine, its flywheel and belt; the rollers the boards come off on
    for (let x = -6.6; x <= 5; x += 0.75) B.box(mat.timber, 0.16, 0.14, 1.5, x, 0.12, -0.35, 0, 0, 0, B.roll() * 0.2); for (const z of [-0.85, 0.15]) B.box(mat.steel, 11.8, 0.09, 0.06, -0.8, 0.24, z);
    B.box(mat.timber, 5.2, 0.16, 1.05, -3.2, 0.52, -0.35); for (const x of [-5.4, -3.2, -1.0]) { for (const z of [-0.85, 0.15]) B.cyl(mat.steel, 0.14, 0.14, 0.07, x, 0.4, z, 12, Math.PI / 2); B.box(mat.red, 0.12, 0.9, 0.1, x + 0.2, 1.0, -0.86); }
    B.pole(mat.bark, 0.37, 0.33, [-5.9, 0.97, -0.42], [-0.7, 0.95, -0.42], 14, 0); for (const [x, s] of [[-5.905, -1], [-0.695, 1]]) B.disc(mat.sawn, 0.34, x, 0.96, -0.42, s * Math.PI / 2, 0.1, 14); B.box(mat.pale, 5.22, 0.5, 0.02, -3.3, 0.97, -0.07);
    const saw = new THREE.CylinderGeometry(0.72, 0.72, 0.012, 60); { const P = saw.attributes.position; for (let i = 0; i < P.count; i++) { const r = Math.hypot(P.getX(i), P.getZ(i)); if (r > 0.6 && (i % 2)) { P.setX(i, P.getX(i) * 0.93); P.setZ(i, P.getZ(i) * 0.93); } } saw.computeVertexNormals(); }
    B.put(mat.blade, saw, 0.6, 0.95, 0.2, 0, Math.PI / 2); B.cyl(mat.steel, 0.12, 0.12, 0.12, 0.6, 0.95, 0.2, 12, Math.PI / 2); B.cyl(mat.steel, 0.04, 0.04, 1.6, 0.6, 0.95, 0.95, 8, Math.PI / 2);
    B.box(mat.red, 1.75, 0.5, 0.16, 0.6, 0.45, 0.24); B.box(mat.red, 0.95, 0.2, 0.12, 0.72, 1.7, 0.2, 0, 0, -0.12); B.pole(mat.steel, 0.035, 0.035, [1.45, 0.2, 0.2], [1.45, 1.66, 0.2], 8); B.pole(mat.steel, 0.03, 0.03, [1.45, 1.64, 0.2], [1.1, 1.68, 0.2], 8);
    B.box(mat.red, 1.25, 0.75, 0.8, 0.7, 0.62, 2.35); B.box(mat.steel, 0.9, 0.3, 0.6, 0.7, 1.12, 2.35); B.cyl(mat.dark, 0.05, 0.05, 1.5, 1.05, 1.9, 2.5, 8); for (let i = 0; i < 4; i++) B.cyl(mat.steel, 0.07, 0.07, 0.16, 0.42 + i * 0.19, 1.32, 2.35, 8);
    B.put(mat.steel, new THREE.TorusGeometry(0.42, 0.05, 6, 22), 0.6, 0.85, 1.85); for (let k = 0; k < 3; k++) B.box(mat.steel, 0.8, 0.05, 0.04, 0.6, 0.85, 1.85, 0, 0, k * Math.PI / 3); B.box(MAT.rubber, 0.1, 0.012, 0.0, 0.6, 1.1, 1.6);
    for (let x = 1.9; x <= 6.2; x += 0.6) { B.cyl(mat.steel, 0.06, 0.06, 0.9, x, 0.72, -0.2, 8, Math.PI / 2); for (const z of [-0.68, 0.28]) B.box(mat.steel, 0.05, 0.72, 0.05, x, 0.36, z); } for (const z of [-0.68, 0.28]) B.box(mat.steel, 4.6, 0.08, 0.05, 4.0, 0.7, z);
    for (let i = 0; i < 3; i++) B.box(mat.pale, 3.6, 0.045, 0.26, 4.1, 0.81 + (i === 2 ? 0.046 : 0), -0.4 + (i % 2) * 0.29, B.roll() * 0.03);
    // the log deck: skids, and bark-on logs waiting
    for (const z of [-3.6, 0.6]) B.box(mat.timber, 3.4, 0.24, 0.26, -10, 0.1, z);
    [[-11.2, 0], [-10.5, 0], [-9.85, 0], [-9.15, 0], [-10.85, 1], [-10.15, 1], [-9.5, 1], [-10.5, 2]].forEach(([x, k], i) => { const r = 0.31 + B.roll(i) * 0.035, y = 0.52 + k * 0.54, z0 = -5.0 + B.roll(i + 3) * 0.3, z1 = 1.9 + B.roll(i + 5) * 0.3; B.pole(mat.bark, r, r * 0.92, [x, y, z0], [x, y, z1], 12); B.disc(mat.sawn, r * 0.95, x, y, z1 + 0.005, 0, B.roll() * 0.15, 12); B.disc(mat.sawn, r * 0.95, x, y, z0 - 0.005, Math.PI, B.roll() * 0.15, 12); });
    // boards stacked to dry, on stickers, their ends uneven; the sawdust where the blower throws it; a heap of slabs
    for (const [sx, sz, len, cols, rows] of [[9.6, -2.6, 4.2, 6, 9], [9.4, -4.6, 3.6, 5, 6]]) for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) B.box(mat.pale, len + B.roll(c) * 0.14, 0.045, 0.21, sx + B.roll(r + c) * 0.05, 0.27 + r * 0.075, sz + (c - (cols - 1) / 2) * 0.235, 0, 0, 0, B.roll(c * 3 + r) * 0.22 - r * 0.005);
      for (const f of [-0.4, 0, 0.4]) B.box(mat.board, 0.045, 0.03, cols * 0.235, sx + f * len, 0.307 + r * 0.075, sz);
      if (!r) for (const f of [-0.35, 0.35]) B.box(mat.timber, 0.18, 0.22, cols * 0.24, sx + f * len, 0.13, sz);
    }
    const heap = new THREE.PlaneGeometry(6, 5.4, 26, 24).rotateX(-Math.PI / 2), P = heap.attributes.position;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), r = Math.hypot(x / 2.8, z / 2.5), a = Math.atan2(z, x); P.setY(i, 1.45 * Math.max(0, 1.06 - Math.hypot(r * (1 + 0.12 * Math.sin(a * 3 + 1) + 0.07 * Math.sin(a * 7)), 0.3)) ** 1.15 + 0.05 * Math.sin(x * 5 + z * 3) * Math.max(0, 1 - r) - 0.06); }
    heap.computeVertexNormals(); delete heap.parameters; B.put(mat.dust, heap, 9.6, 0, 2.2);
    for (let i = 0; i < 16; i++) { const y = 0.1 + Math.floor(i / 5) * 0.13; B.put(mat.bark, new THREE.CylinderGeometry(0.17, 0.15, 2.6 + B.roll(i) * 0.4, 7, 1, false, 0, Math.PI), 4.2 + B.roll(i + 1) * 0.35, y, -6.4 + (i % 5) * 0.28, 0.08 * B.roll(i + 2), 0, Math.PI / 2); }
    return B.build(L);
  },
  // a cabin: log walls, cedar shingles, a covered stoop, a slate chimney
  cabin(L) {
    const B = new Builder(), F = 0.3, W = { out: 0.19, casing: mat.board, sash: MAT.trim };
    B.box(mat.stone, 6.25, 0.9, 5.25, 0, F - 0.45, 0);
    const top = B.logWalls(6, 5, 2.55, { y0: F, r: 0.15, logs: [mat.logGrey, mat.log, mat.logDark], chink: mat.chink, ends: mat.sawn });
    B.gable(6, 5, top, 1.95, { cover: mat.shingle, under: mat.board, timber: mat.log, wall: mat.siding, over: 0.55, front: 1.75, back: 0.45, thick: 0.11, trim: mat.timber });
    B.on(0, 0, 2.5, 0, () => {
      B.door(0.92, 1.95, 0, F + 0.02, { leaf: mat.board, casing: mat.timber, out: 0.19 });
      for (const x of [-1.85, 1.85]) B.window(0.85, 0.85, x, F + 1.45, W);
      B.lantern(0.85, F + 1.85, 0.15); B.window(0.6, 0.5, 0, top + 0.75, { casing: mat.board, sash: MAT.trim, out: 0.08 });
    });
    for (const s of [-1, 1]) B.on(s * 3, 0, 0, s * Math.PI / 2, () => B.window(1.0, 0.85, 0.3, F + 1.45, W));
    // the stoop
    B.box(mat.deck, 6.0, 0.06, 1.62, 0, F - 0.03, 3.3); B.box(mat.timber, 6.0, 0.18, 0.06, 0, F - 0.14, 4.1); for (const s of [-1, 1]) B.box(mat.timber, 0.06, 0.18, 1.55, s * 2.97, F - 0.14, 3.3);
    B.box(mat.dark, 5.8, 0.5, 1.4, 0, F - 0.4, 3.25); B.box(mat.timber, 1.4, 0.055, 0.32, 0, 0.14, 4.3);
    for (const s of [-1, 1]) { B.pole(mat.log, 0.11, 0.1, [s * 2.8, F, 3.95], [s * 2.8, top - 0.05, 3.95], 12); B.pole(mat.log, 0.05, 0.05, [s * 2.8, top - 0.65, 3.95], [s * 2.2, top - 0.08, 3.95], 8); }
    B.cyl(mat.logDark, 0.12, 0.12, 6.5, 0, top + 0.03, 3.95, 12, 0, Math.PI / 2); for (const s of [-1, 1]) B.disc(mat.sawn, 0.115, s * 3.255, top + 0.03, 3.95, s * Math.PI / 2);
    B.box(mat.stone, 0.9, 5.4, 0.9, -2.2, 2.7, -1.5); B.box(mat.concrete, 1.08, 0.1, 1.08, -2.2, 5.42, -1.5); B.cyl(MAT.rubber, 0.11, 0.13, 0.36, -2.2, 5.62, -1.5, 10);
    return B.build(L);
  },
};

// the small parts of the buildings (glazing bars, tools, gutters) drawn within this (m), gathered over squares of this
const SMALL_FAR = 95, CELL = 90;
/** The yards' built things (world/Yards.js): logs to sit on, firewood under its tin, the wood laid in the ring of stones. */
const YARD = {
  logseat(B) { B.pole(mat.bark, 0.24, 0.22, [-0.95, 0.15, 0], [0.95, 0.15, 0.02], 12); for (const s of [-1, 1]) B.disc(mat.sawn, 0.225, s * 0.955, 0.15, 0, s * Math.PI / 2, 0.05, 12); B.box(mat.pale, 1.88, 0.03, 0.26, 0, 0.372, 0, 0, 0, 0, -0.3); },
  woodstack(B) {
    for (const z of [-0.98, 0.98]) { B.box(mat.timber, 0.5, 0.08, 0.08, 0, 0.06, z); for (const x of [-0.2, 0.2]) B.box(mat.timber, 0.07, 1.25, 0.07, x, 0.62, z); }
    for (let r = 0; r < 8; r++) for (let i = 0; i < 13; i++) { const q = 0.062 + 0.016 * B.roll(i), z = -0.86 + i * 0.144 + B.roll(r) * 0.012, y = 0.17 + r * 0.128; B.cyl(i % 4 ? mat.pale : mat.bark, q, q, 0.42 + 0.04 * B.roll(2), B.roll(4) * 0.02, y, z, 5 + (i % 3), 0, Math.PI / 2, 0, B.roll(5) * 0.3); }
    B.box(mat.rust, 0.72, 0.02, 2.2, 0, 1.3, 0, 0, 0, 0.08);
  },
  // the villages' (cloth: washing in its colours, hung to dry, each piece blown its own way)
  washline(B) {
    for (const x of [-2.2, 2.2]) { B.pole(mat.log, 0.045, 0.04, [x, -0.2, 0], [x, 2.0, 0], 7); B.beam(mat.log, 0.04, 0.04, [x - 0.22, 1.85, 0], [x + 0.22, 1.85, 0]); }
    const sag = (x) => 1.8 - 0.14 * (1 - (x / 2.2) ** 2); for (let i = 0; i < 8; i++) { const a = -2.2 + i * 0.55; B.pole(MAT.iron, 0.004, 0.004, [a, sag(a), 0], [a + 0.55, sag(a + 0.55), 0], 4, 0); }
    let x = -1.95; for (let i = 0; x < 1.7; i++) { const w = 0.38 + 0.5 * Math.abs(B.roll(i)), h = 0.55 + 0.65 * Math.abs(B.roll(i + 3)), g = new THREE.PlaneGeometry(w, h, 6, 5), P = g.attributes.position, q = B.roll(9) * 3; for (let k = 0; k < P.count; k++) { const v = 0.5 - P.getY(k) / h; P.setZ(k, v * (0.07 * Math.sin(P.getX(k) * 13 + q) + 0.05 * Math.sin(v * 5 + q))); } g.computeVertexNormals(); delete g.parameters; B.put(mat.cloths[Math.floor(Math.abs(B.roll(i + 5)) * 6.99)], g, x + w / 2, sag(x + w / 2) - h / 2, 0); x += w + 0.08; }
  },
  well(B) {
    const ring = new THREE.CylinderGeometry(0.82, 0.86, 0.95, 20, 1, true); B.put(mat.stone, ring, 0, 0.3, 0); const inn = new THREE.CylinderGeometry(0.62, 0.62, 0.95, 18, 1, true); inn.scale(-1, 1, 1); B.put(mat.stone, inn, 0, 0.3, 0); const top = new THREE.RingGeometry(0.62, 0.85, 20); top.rotateX(-Math.PI / 2); B.put(mat.concrete, top, 0, 0.78, 0); B.cyl(mat.dark, 0.62, 0.62, 0.02, 0, 0.18, 0, 16);
    for (const s of [-1, 1]) B.pole(mat.log, 0.06, 0.05, [s * 0.95, -0.2, 0], [s * 0.95, 2.1, 0], 8); B.pole(mat.log, 0.045, 0.045, [-1.05, 2.05, 0], [1.05, 2.05, 0], 8); B.put(MAT.iron, new THREE.TorusGeometry(0.12, 0.025, 6, 16), 0, 1.88, 0); B.pole(mat.sawn2, 0.01, 0.01, [0.12, 1.88, 0], [0.12, 0.92, 0.2], 5); B.cyl(MAT.steel, 0.13, 0.1, 0.2, 0.12, 0.88, 0.7, 12);
  },
  tulsi(B) { B.box(mat.white, 0.62, 0.22, 0.62, 0, 0.08, 0); B.box(mat.saff, 0.42, 0.55, 0.42, 0, 0.46, 0); B.box(mat.white, 0.54, 0.1, 0.54, 0, 0.78, 0); for (let i = 0; i < 26; i++) { const g = new THREE.PlaneGeometry(0.16, 0.13); delete g.parameters; const a = i * 2.4, h = 0.86 + 0.5 * Math.abs(B.roll(i)), r = 0.05 + 0.13 * Math.abs(B.roll(i + 2)); B.put(mat.leaves, g, Math.sin(a) * r, h, Math.cos(a) * r, a, B.roll(i + 1) * 0.8); } },
  gardenwall(B) { B.box(mat.lat, 3.3, 1.15, 0.24, 0, 0.18, 0); B.box(mat.concrete, 3.4, 0.07, 0.32, 0, 0.78, 0); },
  wares(B) {
    for (let i = 0; i < 4; i++) { B.cyl(mat.jute, 0.2, 0.17, 0.42, -0.75 + i * 0.46, 0.21, 0, 12); const g = new THREE.TorusGeometry(0.18, 0.035, 6, 14); g.rotateX(Math.PI / 2); B.put(mat.jute, g, -0.75 + i * 0.46, 0.42, 0); const d = new THREE.SphereGeometry(0.18, 12, 5, 0, Math.PI * 2, 0, 1.2); d.scale(1, 0.55, 1); delete d.parameters; B.put(mat.cloths[(i * 2 + 1) % 7], d, -0.75 + i * 0.46, 0.38, 0); }
    for (let k = 0; k < 3; k++) { B.box(mat.board, 0.56, 0.05, 0.4, 1.25, 0.24 + k * 0.02, 0.05, 0, 0.35); }
    for (let i = 0; i < 40; i++) B.put(mat.cloths[i % 3 ? 4 : 0], new THREE.IcosahedronGeometry(0.045, 0), 1.03 + (i % 8) * 0.065, 0.33 + Math.floor(i / 8) * 0.024, 0.18 - Math.floor(i / 8) * 0.07);
  },
  // a concrete pole eight metres high, its cross-arm and insulators, a lamp out over the road on every other, now and then
  // the transformer's box; the wires sagging to the next
  pole(B, T) {
    B.put(mat.concrete, new THREE.CylinderGeometry(0.085, 0.15, 8.4, 4), 0, 3.9, 0, Math.PI / 4); B.box(MAT.iron, 1.5, 0.08, 0.08, 0, 7.55, 0); for (const x of [-0.68, 0, 0.68]) { B.cyl(mat.white, 0.035, 0.05, 0.14, x, x ? 7.67 : 8.2, 0, 8); } for (const s of [-1, 1]) B.pole(MAT.iron, 0.014, 0.014, [0, 7.1, 0], [s * 0.5, 7.52, 0], 5);
    if (T.lamp) { const s = T.side || 1; B.pole(MAT.steel, 0.03, 0.025, [0, 6.3, 0], [-s * 1.5, 6.85, 0], 7); B.box(MAT.steel, 0.55, 0.09, 0.2, -s * 1.7, 6.9, 0); B.box(MAT.lamp, 0.46, 0.03, 0.15, -s * 1.7, 6.85, 0); B.glow('street', -s * 1.8, 5.6, 0); }
    if (T.box) { B.box(MAT.steel, 0.42, 0.6, 0.3, 0, 1.6, 0.27); B.box(mat.yellow, 0.16, 0.16, 0.01, 0, 1.68, 0.425); }
    if (!T.to) return;
    // (its frame: z along the road, turned by its yaw; the next one's place in it)
    const c = Math.cos(T.yaw), s = Math.sin(T.yaw), dx = T.to[0] - T.x, dz = T.to[2] - T.z, tx = dx * c - dz * s, tz = dx * s + dz * c, ty = T.to[1] - T.y, L = Math.hypot(tx, tz), sag = 0.5 + L * 0.012, N = 9;
    for (const [x, y] of [[-0.68, 7.74], [0, 8.27], [0.68, 7.74], [-0.1, 6.95]]) { const at = (f) => [x + (tx) * f, y + ty * f - sag * 4 * f * (1 - f), tz * f]; for (let i = 0; i < N; i++) B.wire(MAT.iron, y < 7 ? 0.018 : 0.011, at(i / N), at((i + 1) / N)); }
  },
  firepit(B) { for (let i = 0; i < 7; i++) { const a = i * 0.9; B.pole(mat.bark, 0.045, 0.035, [Math.sin(a) * 0.36, 0.1, Math.cos(a) * 0.36], [-Math.sin(a) * 0.05, 0.42, -Math.cos(a) * 0.05], 7, -0.25); } B.glow('fire', 0, 0.75, 0); },
};
const BEAM_C = new THREE.Color(), BEAM_M = new THREE.Matrix4();

export class Landmarks {
  /** A map's buildings, a few ms of them at a time (tick: a promise of the next turn), the game going on meanwhile. */
  static async create(world, scene, tick) {
    const l = new Landmarks(world, scene, { later: true });
    while (!l.buildSome(12)) await tick();
    return l;
  }

  /** later: its buildings put up by buildSome (Landmarks.create), not here and now. */
  constructor(world, scene, { later = false } = {}) {
    this.group = new THREE.Group();
    scene.add(this.group);
    this.flags = []; this.rotors = []; this.small = []; this.boats = []; this.swings = []; this.pools = [];
    this.world = world;
    this.glows = [];                                                       // what is lit after dark: { id, x, y, z, kind } (render/CampLights.js)
    this.todo = [...world.landmarks, ...(world.roadside || []).filter((t) => YARD[t.thing])];
    if (!later) this.buildSome(Infinity);
    // survey beacons: a striped post on a tripod, a lamp, and a tall soft beam to find it by. The map's beams are one
    // instanced mesh (each its colour and fade its own), its lamps two (those still to find, pulsing together, and those
    // found): three draws, not two for every beacon
    this.beacons = new Map();
    const list = world.beacons || [], n = Math.max(1, list.length);
    const beamGeo = new THREE.CylinderGeometry(0.7, 1.6, 160, 12, 1, true);
    beamGeo.translate(0, 80, 0);
    this.aColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    this.aFade = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
    beamGeo.setAttribute('aColor', this.aColor);
    beamGeo.setAttribute('aFade', this.aFade);
    const beamMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 aColor;
attribute float aFade;
varying float vY;
varying vec3 vN;
varying vec3 vView;
varying vec3 vColor;
varying float vFade;
void main() {
  vY = position.y; vColor = aColor; vFade = aFade;
  vec4 p = vec4(position, 1.0);
  vec3 n = normal;
#ifdef USE_INSTANCING
  p = instanceMatrix * p;
  n = mat3(instanceMatrix) * n;
#endif
  vN = normalMatrix * n;
  vec4 mv = modelViewMatrix * p;
  vView = mv.xyz;
  gl_Position = projectionMatrix * mv;
#include <logdepthbuf_vertex>
}`,
      // a soft column of light: brightest looking through its middle, fading to nothing at its edges (a tube of even
      // light seen up close was a slab with hard sides, filling the view), and gone as you come up to the beacon
      fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
varying float vY; varying vec3 vN; varying vec3 vView; varying vec3 vColor; varying float vFade;
void main() {
#include <logdepthbuf_fragment>
  float facing = abs(dot(normalize(vN), normalize(-vView)));
  float a = (1.0 - smoothstep(0.0, 160.0, vY)) * 0.3 * vFade * facing * facing * smoothstep(8.0, 40.0, length(vView));
  gl_FragColor = vec4(vColor * a, a);
}`,
    });
    this.beams = new THREE.InstancedMesh(beamGeo, beamMat, n);
    this.beams.frustumCulled = false;
    this.beams.count = list.length;
    this.beams.visible = list.length > 0;
    this.group.add(this.beams);
    const lampGeo = new THREE.SphereGeometry(0.16, 12, 8);
    this.lampOn = new THREE.MeshStandardMaterial({ color: 0xffb35c, emissive: 0xff8a2a, emissiveIntensity: 2.5 });
    this.lampFound = new THREE.MeshStandardMaterial({ color: 0x8ce07a, emissive: 0x3fbf3a, emissiveIntensity: 1.2 });
    this.lamps = [this.lampOn, this.lampFound].map((m) => {
      const mesh = new THREE.InstancedMesh(lampGeo, m, n);
      mesh.frustumCulled = false;
      mesh.count = 0;
      this.group.add(mesh);
      return mesh;
    });
    const m4 = new THREE.Matrix4();
    list.forEach((b, i) => {
      const B = new Builder();
      for (let k = 0; k < 3; k++) {
        const a = k / 3 * Math.PI * 2;
        B.cyl(mat.logDark, 0.04, 0.05, 2.2, Math.cos(a) * 0.45, 1.0, Math.sin(a) * 0.45, 5, Math.sin(a) * 0.22, -Math.cos(a) * 0.22);
      }
      for (let k = 0; k < 4; k++) B.cyl(k % 2 ? mat.white : mat.red, 0.06, 0.06, 0.45, 0, 2.2 + k * 0.45, 0, 8);
      const g = B.build({ x: b.x, y: b.y, z: b.z, yaw: 0 });
      this.group.add(g);
      this.beams.setMatrixAt(i, m4.makeTranslation(b.x, b.y, b.z));
      this.beacons.set(b.id, { group: g, i, found: false, x: b.x, y: b.y, z: b.z });
      this.paintBeacon(this.beacons.get(b.id));
    });
    this.beams.instanceMatrix.needsUpdate = true;
    this.layLamps();
    this.t = 0;
  }

  /** Buildings put up for up to `ms` ms (at least one); true once they all are. */
  buildSome(ms) {
    const world = this.world, t0 = performance.now();
    while (this.todo.length) {
      const L0 = this.todo.shift();
      if (L0.kind === 'thing') { const B = new Builder(); YARD[L0.thing](B, L0); this.group.add(this.lit(B.build(L0), `${L0.thing} ${L0.x.toFixed(1)},${L0.z.toFixed(1)}`)); if (performance.now() - t0 > ms) break; continue; }
      const L = L0.type === 'station' && !L0.sign ? { ...L0, sign: world.map.station.name } : L0;
      const made = STYLE[world.map.build]?.[L.type] || L.type;
      // (Kerala's style of a building where it has one, or a building only Kerala has)
      const kerala = KERALA_BUILD[L.type] && (L.style === 'kerala' || !BUILD[L.type]);
      const b = kerala ? KERALA_BUILD[L.type](new Builder(), L, L.type === 'house' ? houseKind(L0, world.landmarks) : undefined) : BUILD[made]?.(L, world);
      if (b) {
        this.group.add(this.lit(b, `${L.type} ${Math.round(L.x)},${Math.round(L.z)}`));
        if (b.userData.flag) this.flags.push(b.userData);
        if (b.userData.rotor) this.rotors.push(b.userData.rotor);
        if (b.userData.float) this.boats.push(b);
        if (b.userData.swing) this.swings.push(b.userData.swing);
        if (b.userData.pool) this.pools.push({ x: L.x, y: L.y, z: L.z, ...b.userData.pool });
      }
      if (performance.now() - t0 > ms) break;
    }
    if (!this.todo.length && !this.merged) {
      this.mergeStatic();
      if (this.pools.length) this.light = new LightPools(this.pools, world, this.group);
      const at = this.glows.filter((q) => q.kind === 'fire').map((q) => [q.x, q.y - 0.68, q.z]);
      if (at.length) this.group.add((this.fires = flames(at)));
    }
    return !this.todo.length;
  }

  /** A building's lights noted, those of a kind as one in their middle; the building. */
  lit(b, id) {
    b.updateMatrix();
    for (const kind of new Set((b.userData.glows || []).map((q) => q.kind))) {
      const of = b.userData.glows.filter((q) => q.kind === kind), p = of.reduce((a, q) => a.add(q.p), new THREE.Vector3()).divideScalar(of.length).applyMatrix4(b.matrix);
      this.glows.push({ id: `${id} ${kind}`, kind, x: p.x, y: p.y, z: p.z });
    }
    return b;
  }

  /** The boats: afloat, up and down with the tide and rocking on it; aground, over on one side; and the board's hands moved. */
  ride(dt) {
    const W = this.world, T = W.map.tide;
    for (const b of this.boats) {
      const F = b.userData.float, x = b.position.x, z = b.position.z, g = (F.bed ??= W.terrain(x, z)), y = W.water(x, z) - F.draws, up = Math.max(0, Math.min(1, (y - g) / 0.3)), t = this.t + F.k * 1.7;
      b.position.y = Math.max(g - 0.04, y) + 0.03 * up * Math.sin(t * 0.9); b.rotation.z = (1 - up) * F.tip + up * 0.035 * Math.sin(t * 1.1); b.rotation.x = up * 0.02 * Math.sin(t * 0.8 + 1); b.updateMatrix();
    }
    if (T && (this.boardT = (this.boardT ?? 0) - dt) <= 0) { this.boardT = 1; drawTide(tideAt(T, W.tideClock || 0), T.range); }
  }

  /** What is lit within r of (x, z), in this map's frame, put in the world's (moved by dx, dz). */
  glowsNear(x, z, r, out, dx = 0, dz = 0) { for (const q of this.glows) if (Math.hypot(q.x + dx - x, q.z + dz - z) < r) out.push({ ...q, x: q.x + dx, z: q.z + dz }); return out; }

  /**
   * The buildings' plain parts (each building is a mesh for each of its materials) made into one mesh for each material
   * across the map: a map's two hundred buildings were a thousand draws a frame, each a few dozen triangles (and as many
   * again into the shadows and the mirrors). Only the plain parts: those with a texture (signs, flags), the turning ones
   * (a turbine's rotor), the lamps and a beacon's own light, and a material only one part has, stay as they are.
   */
  mergeStatic() {
    this.merged = true;
    const keep = new Set(), by = new Map(), cells = new Map();
    for (const b of this.group.children) {
      if (b.userData.flag) keep.add(b.userData.flag);
      if (b.userData.rotor) b.userData.rotor.traverse((o) => keep.add(o));
      if (b.userData.float) b.traverse((o) => keep.add(o));
      if (b.userData.swing) b.userData.swing.traverse((o) => keep.add(o));
    }
    for (const b of this.group.children) {
      b.updateMatrix();
      for (const o of b.children) {
        const g = o.geometry;
        if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || keep.has(o) || !g || g.index || Array.isArray(o.material)) continue;
        const names = Object.keys(g.attributes).filter((n) => n !== 'aH' && n !== 'aT'), laid = o.material.userData.photo || o.material.userData.pane || o.material.userData.ends || o.material.userData.painted;
        if (names.length !== (laid ? 3 : 2) || !g.attributes.position || !g.attributes.normal || g.morphAttributes.position) continue;
        if (!g.attributes.aH) g.setAttribute('aH', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1));
        // (the small parts of the buildings by one another together: drawn when the camera is near them, update)
        const at = o.userData.small ? `${Math.round(b.position.x / CELL)},${Math.round(b.position.z / CELL)}` : '';
        if (!by.has(at)) by.set(at, new Map());
        const m = by.get(at);
        if (!m.has(o.material)) m.set(o.material, []);
        m.get(o.material).push({ o, b });
      }
    }
    for (const [at, mats] of by) {
      const into = at ? new THREE.Group() : this.group;
      if (at) { into.name = 'small parts'; cells.set(at, into); }
      const box = new THREE.Box3();
      for (const [material, list] of mats) {
        if (!at && list.length < 2) continue;
        const geos = list.map(({ o, b }) => { o.updateMatrix(); return o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(b.matrix, o.matrix)); });
        const mesh = new THREE.Mesh(geos.length > 1 ? mergeGeometries(geos) : geos[0], material);
        mesh.castShadow = list.some(({ o }) => o.castShadow); mesh.receiveShadow = list.some(({ o }) => o.receiveShadow);
        mesh.name = 'buildings';
        mesh.geometry.computeBoundingBox(); box.union(mesh.geometry.boundingBox);
        if (geos.length > 1) for (const g of geos) g.dispose();
        for (const { o } of list) { o.parent.remove(o); o.geometry.dispose(); }
        into.add(mesh);
      }
      if (at) { this.group.add(into); this.small.push({ group: into, box }); }
    }
  }

  setFound(id, found) {
    const b = this.beacons.get(id);
    if (!b || b.found === found) return;
    b.found = found;
    this.paintBeacon(b);
    this.layLamps();
  }

  /** A beacon's beam in its colour: orange still to find, green (and fainter) found. */
  paintBeacon(b) {
    const c = BEAM_C.set(b.found ? 0x5fd06a : 0xffa040);
    this.aColor.setXYZ(b.i, c.r, c.g, c.b);
    this.aFade.setX(b.i, b.found ? 0.35 : 1);
    this.aColor.needsUpdate = true; this.aFade.needsUpdate = true;
  }

  /** Each beacon's lamp into the mesh of those still to find or of those found. */
  layLamps() {
    const m4 = BEAM_M;
    for (const L of this.lamps) L.count = 0;
    for (const b of this.beacons.values()) {
      const L = this.lamps[b.found ? 1 : 0];
      L.setMatrixAt(L.count++, m4.makeTranslation(b.x, b.y + 4.15, b.z));
    }
    for (const L of this.lamps) { L.visible = L.count > 0; L.instanceMatrix.needsUpdate = true; }
  }

  update(camera, dt) {
    this.t += dt;
    if (this.fires) this.fires.visible = this.fires.material.uniforms.uLit.value > 0.01;
    for (const s of this.small) s.group.visible = s.box.distanceToPoint(camera.position) < SMALL_FAR;
    blow(dt);
    if (this.boats.length) this.ride(dt);
    // (the shovel: round to the face, a bite, round to the truck, let go)
    for (const s of this.swings) { const q = ((this.world.clock ?? this.t) / 26) % 1, e = (a, b) => { const x = Math.min(1, Math.max(0, (q - a) / (b - a))); return x * x * (3 - 2 * x); }; s.rotation.y = 1.25 + 1.7 * (e(0.3, 0.48) - e(0.62, 0.8)); }
    for (const r of this.rotors) r.rotation.z += r.userData.spin * dt;
    for (const f of this.flags) {
      const p = f.flag.geometry.attributes.position, base = f.flagBase;
      for (let i = 0; i < p.count; i++) {
        const x = base[i * 3], y = base[i * 3 + 1];
        p.array[i * 3 + 2] = Math.sin(x * 2.4 - this.t * 5) * 0.12 * x + Math.sin(y * 3 + this.t * 3) * 0.03 * x;
      }
      p.needsUpdate = true;
    }
    // (the lamps still to find pulse together; the found ones glow steady)
    this.lampOn.emissiveIntensity = 1.8 + 2.2 * (0.5 + 0.5 * Math.sin(this.t * 3));
  }
}

export async function preview(world, r) { return new Landmarks(world, r.scene); }
