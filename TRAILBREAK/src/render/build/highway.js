// What stands along the highways (world/maps/meridian.js): the showroom at the harbour, the town's houses of white and
// ochre plaster under clay tiles, filling stations under their flat lit roofs, a roadside diner, sheds by the harbour, the
// observatory on its terrace on the mountain's top, the viewpoints by the roads, and the Raceway's pits, stands and start.
import * as THREE from 'three';
import { Builder, MAT, paint } from '../Builder.js';
import { photo } from '../Photos.js';
import { garden, houseNo } from '../../world/Gardens.js';

const plaster = (color) => photo('plaster', { color, foot: 0.35, worn: 0.4 });
const M = {
  walls: [0xe9e4d8, 0xe6d3b0, 0xd9a878, 0xdfe3e2, 0xd8b3a0, 0xefe9dc].map(plaster), white: plaster(0xe8e8e4), grey: photo('concrete', { color: 0x9a9893, foot: 0.3 }), floor: photo('concrete', { color: 0x7f7d78, foot: 0, worn: 0.8 }), stone: photo('stone', { foot: 0.4 }),
  tiles: photo('tiles', { foot: 0, moss: 0.1, worn: 0.4, side: THREE.DoubleSide }), board: photo('boards', { gain: 1.8, color: 0xd8c0a4, lay: 'grain', foot: 0 }), timber: photo('planks', { gain: 1.7, color: 0x9a7a5e, lay: 'grain', foot: 0 }), sheet: photo('sheet', { color: 0x8d9aa0, foot: 0.4, worn: 0.6, metal: 0.3, rough: 0.7 }), sheetRed: photo('sheet', { color: 0x9a4034, foot: 0.4, worn: 0.7, metal: 0.2, rough: 0.75 }),
  shutters: [0x2f6a68, 0x3d5f86, 0x7a3d2c, 0x4d6b43, 0x54504c].map((c) => paint(c, 0.8)), alu: paint(0x8f969b, 0.45, 0.7), black: paint(0x1b1d20, 0.6), red: paint(0xb5301f, 0.5, 0.1), teal: paint(0x1d7d84, 0.5, 0.1), cream: paint(0xe9dfc8, 0.6), orange: paint(0xe0752a, 0.5, 0.1), chrome: paint(0xcfd4d6, 0.3, 0.9), pave: photo('concrete', { color: 0x86827a, foot: 0, worn: 0.9 }),
};
// (a garden's shrubs: leaves photographed on an uneven ball; green, or in flower)
let LEAF = null;
const leaves = (i) => (LEAF ||= [0x7d9a5c, 0xb0708c, 0xb98a5a].map((c) => { const t = new THREE.TextureLoader().load(new URL('assets/ground/grass004_c.webp', document.baseURI).href), m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, map: t }); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 1.4); return m; }))[i];
function shrub(r, n) {
  const g = new THREE.IcosahedronGeometry(r, 2), P = g.attributes.position; delete g.parameters;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), q = Math.sin(Math.round(x * 90) * 12.9 + Math.round(y * 90) * 78.2 + Math.round(z * 90) * 37.7 + n) * 43758.5, k = 0.84 + 0.34 * (q - Math.floor(q)); P.setXYZ(i, x * k, y * k * 0.86, z * k); g.attributes.normal.setXYZ(i, x / r + k - 1, y / r + 0.3, z / r + 1 - k); }
  return g;
}
/** A lit sign: words on a board, bright after dark as well. */
function sign(text, w, h, { ground = '#16323a', ink = '#ffffff', font = '700', glow = 0.55 } = {}) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w); const x = c.getContext('2d'); x.fillStyle = ground; x.fillRect(0, 0, c.width, c.height); x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle';
  const s = c.height * 0.66, f = (q) => `${font} ${Math.floor(q)}px "Barlow Condensed", "Arial Narrow", Arial, sans-serif`; x.font = f(s); x.font = f(s * Math.min(1, 940 / x.measureText(text).width)); x.fillText(text, 512, c.height * 0.53);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: glow, roughness: 0.4 })); return m;
}
/** A wall of glass w x h, its foot at y, in panes of about 2 m. */
function glazed(B, w, h, y, { bars = Math.round(w / 2) } = {}) { B.window(w, h, 0, y + h / 2, { glass: MAT.roomBare, casing: M.alu, sash: M.alu, bars: [bars, 2], sill: null, cased: 0.09 }); }

export const HIGHWAY_BUILD = {
  // the showroom: glass on two sides under a thin roof that runs out over the forecourt
  motors(L) {
    const B = new Builder(), W = 16, D = 9, H = 4.6;
    B.box(M.floor, W + 7, 0.6, D + 9, 0, -0.21, 1.6); B.box(M.white, W, H, 0.25, 0, H / 2, -D / 2); B.box(M.white, 0.25, H, D, -W / 2, H / 2, 0); B.box(M.stone, 0.4, H, 3, W / 2, H / 2, -D / 2 + 1.5);
    B.on(0, 0.09, D / 2, 0, () => glazed(B, W - 0.4, H - 0.5, 0.05)); B.on(W / 2, 0.09, 1.5, Math.PI / 2, () => glazed(B, D - 3.2, H - 0.5, 0.05));
    B.box(M.white, W + 3.2, 0.42, D + 6.4, 0, H + 0.1, 1.9); B.box(M.alu, W + 3.3, 0.1, D + 6.5, 0, H - 0.1, 1.9); for (const x of [-W / 2, 0, W / 2]) B.cyl(M.alu, 0.11, 0.11, H, x, H / 2, D / 2 + 4.1, 12);
    for (const x of [-6, -2, 2, 6]) for (const z of [D / 2 + 1.4, D / 2 + 3.4]) { B.box(MAT.tube, 0.5, 0.05, 0.16, x, H - 0.17, z); } for (const x of [-4, 4]) B.glow('tube', x, H - 0.8, D / 2 + 2.4);
    for (const [x, z] of [[-10.2, 6.5], [10.2, 6.5]]) { B.box(M.grey, 1.5, 0.6, 1.5, x, 0.2, z); for (let i = 0; i < 9; i++) { const g = new THREE.IcosahedronGeometry(0.34, 1); delete g.parameters; B.put(paint(0x3c5a2c, 0.9), g, x + 0.4 * B.roll(i), 0.72 + 0.2 * B.roll(i + 9), z + 0.4 * B.roll(i + 20)); } }
    const g = B.build(L), s = sign(L.sign || 'MOTORS', 8.4, 0.95, { ground: '#101418', ink: '#ff9a3c' }); s.position.set(0, H + 0.86, D / 2 + 4.3); g.add(s); return g;
  },
  // a house of the town: one or two floors, its colour, roof and shutters its own
  villa(L, world) {
    const B = new Builder(), k = houseNo(L), two = k % 3 !== 0, W = 8 + k % 4 * 0.8, D = 7 + k % 3 * 0.7, H = two ? 5.9 : 3.2, wall = M.walls[k % 6], sh = M.shutters[(k >> 2) % 5], flat = k % 5 === 0;
    B.box(M.grey, W + 0.3, 1.6, D + 0.3, 0, -0.62, 0); B.box(wall, W, H, D, 0, H / 2 + 0.1, 0);
    const win = (x, y, w = 1.0, h = 1.35) => { B.window(w, h, x, y, { bars: [2, 2] }); for (const s of [-1, 1]) B.box(sh, w * 0.5, h + 0.06, 0.045, x + s * (w * 0.76 + 0.06), y, 0.06); };
    B.on(0, 0.1, D / 2, 0, () => { B.door(1.0, 2.1, W * 0.28, 0.05, { leaf: M.timber, step: M.grey }); win(-W * 0.26, 1.6, 1.3); if (two) { win(-W * 0.26, 4.4); win(W * 0.28, 4.4); } });
    B.on(0, 0.1, -D / 2, Math.PI, () => { win(-W * 0.24, 1.6); if (two) win(W * 0.24, 4.4); });
    for (const s of [-1, 1]) B.on(s * W / 2, 0.1, 0, s * Math.PI / 2, () => { win(s * 1.2, 1.6); if (two) win(-s * 1.2, 4.4); });
    if (flat) { B.box(wall, W + 0.3, 0.7, D + 0.3, 0, H + 0.35, 0); B.box(M.floor, W - 0.3, 0.06, D - 0.3, 0, H + 0.72, 0); } else B.on(0, 0, 0, W >= D ? 0 : Math.PI / 2, () => B.hip(Math.max(W, D), Math.min(W, D), H + 0.1, 1.6, { cover: M.tiles, under: M.board, timber: null, trim: M.timber, over: 0.55 }));
    if (two && k % 2) { B.box(M.grey, 3.2, 0.14, 1.2, -W * 0.26, 3.2, D / 2 + 0.6); B.railing(MAT.iron, [-W * 0.26 - 1.55, 3.27, D / 2 + 1.15], [-W * 0.26 + 1.55, 3.27, D / 2 + 1.15], 0.95, { posts: 2, gap: 0.14, bar: 0.018, top: [0.04, 0.04] }); }
    else B.lantern(W * 0.28 + 0.85, 2.3, D / 2);
    if (k % 4 === 1) { for (const x of [-1.7, 1.7]) B.box(wall, 0.3, 2.5, 0.3, W * 0.28 + x, 1.3, D / 2 + 2.0); B.slope(M.tiles, 4.2, 0.09, W * 0.28, 3.05, D / 2, 2.55, D / 2 + 2.4); }
    if (!flat) B.box(wall, 0.7, 1.5, 0.7, -W * 0.3, H + 1.3, -0.4);
    // its plot: the pavement along the street, a low wall with a gate and a way in for the car, a path to the door, and what grows there
    if (L.plot) {
      // (each piece at the height of the ground under it: the town lies on a slope)
      const G = garden(L), F = L.front, p = L.plot / 2, low = k % 2 ? wall : M.stone, c = Math.cos(L.yaw || 0), s = Math.sin(L.yaw || 0), y = (x, z) => world.terrain(L.x + x * c + z * s, L.z - x * s + z * c) - L.y, r = (q) => (B.roll(q) + 1) / 2;
      const run = (m, w, h, x0, z0, x1, z1, up) => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 6)); for (let i = 0; i < n; i++) { const a = [x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n], b = [x0 + (x1 - x0) * (i + 1) / n, z0 + (z1 - z0) * (i + 1) / n]; B.beam(m, w, h, [a[0], y(...a) + up - h / 2, a[1]], [b[0], y(...b) + up - h / 2, b[1]], 0); } };
      run(M.pave, 1.76, 0.6, -p, F + 1.0, p, F + 1.0, 0.13); for (const [x0, z0, x1, z1] of G.walls) { run(low, 0.2, 1.5, x0, z0, x1, z1, 0.86); run(M.grey, 0.3, 0.09, x0, z0, x1, z1, 0.94); }
      for (const x of [G.gate - 0.8, G.gate + 0.8, ...(G.drive || [])]) { const h = y(x, F); B.box(low, 0.34, 1.9, 0.34, x, h + 0.35, F); B.box(M.grey, 0.44, 0.1, 0.44, x, h + 1.33, F); }
      run(M.floor, 1.15, 0.5, G.gate, D / 2 + 0.5, G.gate, F + 0.1, 0.06); if (G.drive) run(M.pave, G.drive[1] - G.drive[0] - 0.3, 0.5, (G.drive[0] + G.drive[1]) / 2, -2, (G.drive[0] + G.drive[1]) / 2, F + 0.1, 0.05);
      for (let i = 0; i < 9; i++) {
        const side = i % 3, x = side === 0 ? -p + 5 + (p * 2 - 6) * r(i) : side === 1 ? p - 0.8 - 0.5 * r(i) : (r(i) - 0.5) * W, z = side === 0 ? F - 0.8 : side === 1 ? F - 1 - (F + 3) * r(i + 40) : D / 2 + 0.7; if (Math.abs(x - G.gate) < 1.3 || (G.drive && x > G.drive[0] - 0.8 && x < G.drive[1] + 0.8)) continue;
        const h = y(x, z); for (let q = 0; q < 3; q++) B.put(leaves(i % 4 === 3 ? 1 + k % 2 : 0), shrub(0.36 + 0.3 * r(i * 7 + q), i * 13 + q * 5 + k), x + 0.7 * (r(i * 5 + q) - 0.5), h + 0.12 + 0.3 * r(i + q * 3), z + 0.6 * (r(i * 11 + q) - 0.5));
      }
    }
    return B.build(L);
  },
  // a filling station: a flat roof on four legs, lit underneath, two islands of pumps, the shop behind
  petrol(L) {
    const B = new Builder(), C = [M.red, M.teal, M.orange][Math.abs(Math.round(L.x)) % 3], H = 5.2;
    B.box(M.pave, 30, 0.6, 24, 0, -0.22, 2); for (const x of [-6, 6]) for (const z of [2, 9]) B.box(M.white, 0.45, H, 0.45, x, H / 2, z);
    B.box(M.white, 17, 0.35, 12, 0, H + 0.18, 5.5); for (const [w, d, x, z] of [[17.3, 0.2, 0, 11.6], [17.3, 0.2, 0, -0.6], [0.2, 12.4, 8.6, 5.5], [0.2, 12.4, -8.6, 5.5]]) { B.box(M.white, w, 0.95, d, x, H + 0.35, z); B.box(C, w + 0.03, 0.34, d + 0.03, x, H + 0.36, z); }
    for (const x of [-5, 0, 5]) for (const z of [3, 8]) B.box(MAT.tube, 1.1, 0.05, 0.5, x, H - 0.03, z); for (const x of [-4, 4]) B.glow('tube', x, H - 0.9, 5.5);
    for (const x of [-6, 6]) { B.box(M.grey, 1.3, 0.22, 7.6, x, 0.14, 5.5); for (const z of [4, 7]) { B.box(M.white, 0.62, 1.75, 0.95, x, 1.1, z); B.box(C, 0.64, 0.34, 0.97, x, 1.95, z); for (const s of [-1, 1]) { B.box(M.black, 0.02, 0.42, 0.6, x + s * 0.32, 1.45, z); B.pole(M.black, 0.02, 0.02, [x + s * 0.36, 1.2, z + 0.36], [x + s * 0.42, 0.45, z + 0.2], 5); } } }
    B.box(M.white, 13, 3.7, 6, 0, 1.85, -6.4); B.box(M.white, 13.6, 0.4, 6.6, 0, 3.85, -6.4); B.on(-1.2, 0.09, -3.4, 0, () => glazed(B, 8.6, 2.6, 0.05)); B.on(4.9, 0.09, -3.4, 0, () => B.door(1.1, 2.2, 0, 0.02, { leaf: C, casing: M.alu })); B.box(C, 13.65, 0.3, 0.1, 0, 3.85, -3.12);
    // the price board by the road
    B.box(M.white, 0.3, 6.4, 0.3, 12.6, 3.2, 11); B.box(M.black, 2.2, 3.2, 0.25, 12.6, 5.6, 11); for (let i = 0; i < 3; i++) { B.box(MAT.lamp, 0.9, 0.36, 0.3, 13.0, 6.1 - i * 0.75, 11); B.box(C, 0.75, 0.36, 0.3, 12.05, 6.1 - i * 0.75, 11); }
    const g = B.build(L), s = sign((L.name || 'FUEL').toUpperCase(), 7, 0.8, { ground: '#f2f2ee', ink: '#22282c', glow: 0.3 }); s.position.set(-1.2, 4.6, -3.2); g.add(s); return g;
  },
  // a diner: long, low and rounded at its ends, a chrome band round it, its name over the door
  diner(L) {
    const B = new Builder(), W = 15, D = 6, H = 3.2; B.box(M.pave, W + 9, 0.5, D + 11, 0, -0.17, 2.6); B.box(M.cream, W - D, H, D, 0, H / 2 + 0.1, 0); for (const s of [-1, 1]) B.cyl(M.cream, D / 2, D / 2, H, s * (W - D) / 2, H / 2 + 0.1, 0, 28);
    for (const [y, m, t] of [[0.75, M.chrome, 0.1], [1.0, M.red, 0.16], [2.95, M.chrome, 0.1]]) { B.box(m, W - D, t, D + 0.08, 0, y, 0); for (const s of [-1, 1]) B.cyl(m, D / 2 + 0.04, D / 2 + 0.04, t, s * (W - D) / 2, y, 0, 28); }
    B.on(0, 0.1, D / 2, 0, () => { for (const x of [-3.4, -1.7, 1.7, 3.4]) B.window(1.45, 1.25, x, 1.9, { casing: M.chrome, sash: M.chrome, bars: [1, 1], sill: null, glass: MAT.roomBare }); B.door(1.0, 2.15, 0, 0.02, { leaf: M.red, casing: M.chrome }); });
    B.box(M.white, W - D + 0.6, 0.35, D + 0.7, 0, H + 0.2, 0); for (const s of [-1, 1]) B.cyl(M.white, D / 2 + 0.35, D / 2 + 0.35, 0.35, s * (W - D) / 2, H + 0.2, 0, 28); B.box(MAT.tube, W - D, 0.05, 0.05, 0, H + 0.42, D / 2 + 0.32); B.glow('tube', 0, 2.8, D / 2 + 1.2);
    for (const s of [-1, 1]) for (const z of [5.4]) { B.cyl(M.grey, 0.06, 0.06, 0.75, s * 5, 0.45, z, 8); B.cyl(M.white, 0.55, 0.55, 0.05, s * 5, 0.84, z, 18); B.cyl(M.red, 0.03, 0.03, 1.6, s * 5, 1.6, z, 6); const g = new THREE.ConeGeometry(1.25, 0.5, 12, 1, true); delete g.parameters; B.put(paint(0xb5301f, 0.85, 0, THREE.DoubleSide), g, s * 5, 2.5, z); }
    const g = B.build(L), s = sign('DINER', 4.6, 1.1, { ground: '#8f1d14', ink: '#fff2d8', glow: 1 }); s.position.set(0, H + 1.05, D / 2 - 0.4); g.add(s); return g;
  },
  // a shed by the harbour: sheet on a frame, a shallow roof, two roller doors
  warehouse(L) {
    const B = new Builder(), W = 26, D = 14, H = 6, m = Math.round(L.x) % 2 ? M.sheet : M.sheetRed; B.box(M.pave, W + 4, 0.5, D + 10, 0, -0.17, 3); B.box(M.grey, W + 0.1, 1.0, D + 0.1, 0, 0.4, 0); B.box(m, W, H - 0.8, D, 0, 0.8 + (H - 0.8) / 2, 0);
    B.on(0, 0, 0, 0, () => B.gable(W, D, H, 1.9, { cover: M.sheet, timber: MAT.steel, wall: m, over: 0.3, every: 30, thick: 0.06 })); for (const x of [-6.5, 6.5]) { B.box(MAT.steel, 5.2, 4.7, 0.12, x, 2.4, D / 2 + 0.03); for (let i = 0; i < 15; i++) B.box(M.alu, 5.0, 0.05, 0.06, x, 0.3 + i * 0.3, D / 2 + 0.1); }
    B.on(0, 0.1, D / 2, 0, () => { B.door(1.0, 2.1, 0, 0.05, { leaf: M.timber }); B.lantern(1.0, 2.6); }); return B.build(L);
  },
  // the observatory on the mountain's top: a great dome with its slit open and the telescope looking out of it, a small one, a hall between,
  // and a long glazed front over the terrace, whose paving, wall and rail go right round the edge, with glasses to look through and boards
  // that say what one sees (L.rim: the terrace's middle and radius)
  observatory(L) {
    const B = new Builder(), T = Math.PI * 2, dome = (x, z, R, y, turn, tube) => {
      const g = new THREE.SphereGeometry(R, 48, 22, 0.17, T - 0.34, 0, Math.PI / 2); delete g.parameters; g.rotateY(turn); B.put(paint(0xe8ebec, 0.32, 0.08, THREE.DoubleSide), g, x, y, z);
      B.cyl(M.alu, R + 0.12, R + 0.12, 0.3, x, y - 0.05, z, 48); for (const s of [-1, 1]) { const r = new THREE.TorusGeometry(R + 0.08, 0.09, 6, 26, Math.PI / 2); delete r.parameters; r.rotateY(turn + Math.PI + s * 0.175); B.put(M.alu, r, x, y, z); }
      if (tube) { const a = turn + Math.PI, dx = Math.cos(a), dz = -Math.sin(a), p = (k) => [x + dx * k * 0.62, y - 0.4 + k * 0.78, z + dz * k * 0.62]; B.pole(M.white, R * 0.13, R * 0.15, p(0.5), p(R * 0.86), 20); B.pole(M.black, R * 0.16, R * 0.16, p(R * 0.8), p(R * 0.9), 20); B.cyl(M.grey, 0.5, 0.8, y - 0.6, x, (y - 0.6) / 2, z, 12); B.glow('lamp', x, y + 0.5, z); }
    };
    // the great dome on its drum, a gallery round its top; the small one; the hall that joins them
    B.cyl(M.stone, 8.7, 8.9, 1.2, 0, 0.45, -4, 48); B.cyl(M.white, 8.3, 8.3, 7.2, 0, 3.6, -4, 48); B.cyl(M.grey, 9.3, 9.3, 0.3, 0, 7.2, -4, 48); dome(0, -4, 8.2, 7.4, Math.PI / 2 - 0.5, true);
    { const r = new THREE.TorusGeometry(9.1, 0.035, 6, 72); delete r.parameters; r.rotateX(Math.PI / 2); for (const y of [7.85, 8.35]) B.put(MAT.iron, r.clone(), 0, y, -4); for (let i = 0; i < 40; i++) { const a = i / 40 * T; B.cyl(MAT.iron, 0.02, 0.02, 1.05, Math.cos(a) * 9.1, 7.85, -4 + Math.sin(a) * 9.1, 5); } }
    for (let i = 0; i < 7; i++) { const a = -1.2 + i * 0.4; if (Math.abs(a) < 0.1) continue; B.on(Math.sin(a) * 8.28, 0, -4 + Math.cos(a) * 8.28, a, () => { B.window(0.7, 1.5, 0, 2.6, { casing: M.alu, sash: M.alu, bars: [1, 2], sill: null }); B.window(0.7, 1.1, 0, 5.4, { casing: M.alu, sash: M.alu, bars: [1, 1], sill: null }); }); }
    B.on(0, 0, 4.3, 0, () => { B.box(M.stone, 4.2, 3.4, 1.2, 0, 1.7, 0); B.door(1.9, 2.4, 0, 0.62, { leaf: M.timber, casing: M.alu, step: M.grey }); B.lantern(1.4, 2.6, 0.6); });
    B.cyl(M.stone, 4.9, 5.0, 1.0, -21, 0.4, -3, 32); B.cyl(M.white, 4.6, 4.6, 4.4, -21, 2.2, -3, 32); dome(-21, -3, 4.6, 4.5, Math.PI / 2 + 0.4, true);
    B.box(M.white, 13, 4, 7, -11, 2, -4); B.box(M.grey, 13.4, 0.3, 7.6, -11, 4.1, -4); B.on(-11.6, 0, -0.5, 0, () => { for (const x of [-3.4, -1.1, 1.2]) B.window(1.6, 1.8, x, 2.1, { casing: M.alu, sash: M.alu, bars: [2, 1], sill: null }); });
    // the café: glass on two sides under a thin roof one can stand on
    B.box(M.floor, 15.4, 0.5, 9.6, 15, -0.05, -3.5); B.box(M.stone, 15, 4.2, 0.35, 15, 2.1, -8); B.box(M.stone, 0.35, 4.2, 9, 7.7, 2.1, -3.5); B.box(M.timber, 14.4, 4, 0.1, 15, 2.1, -7.78); B.on(15, 0.15, 1, 0, () => glazed(B, 14.6, 3.7, 0.05)); B.on(22.4, 0.15, -3.5, Math.PI / 2, () => glazed(B, 8.8, 3.7, 0.05));
    B.box(M.white, 17, 0.4, 11.6, 15.4, 4.3, -3); B.box(M.alu, 17.1, 0.1, 11.7, 15.4, 4.1, -3); for (const [a, b] of [[[7.4, 4.5, 2.6], [23.6, 4.5, 2.6]], [[23.6, 4.5, 2.6], [23.6, 4.5, -8.4]]]) B.railing(MAT.iron, a, b, 1.05, { posts: 6, gap: 0.6, bar: 0.02, top: [0.05, 0.05] });
    for (const x of [10, 15, 20]) { B.box(MAT.tube, 1.6, 0.05, 0.14, x, 4.02, -2); B.cyl(M.white, 0.45, 0.45, 0.05, x, 0.95, 4.4, 18); B.cyl(M.grey, 0.05, 0.05, 0.8, x, 0.5, 4.4, 8); } B.glow('tube', 12, 3.4, -1); B.glow('tube', 18, 3.4, -1);
    // a dish for the radio, on its frame
    B.cyl(M.grey, 1.6, 1.9, 0.8, 33, 0.3, -8, 20); B.pole(M.white, 0.4, 0.55, [33, 0.6, -8], [33, 4.6, -8], 14); { const g = new THREE.SphereGeometry(5.2, 36, 10, 0, T, 0, 0.72); delete g.parameters; g.translate(0, -5.2, 0); g.rotateX(Math.PI); g.rotateX(0.75); B.put(paint(0xeef0f0, 0.4, 0.05, THREE.DoubleSide), g, 33, 5.2, -8); B.pole(M.alu, 0.04, 0.04, [33, 5.2, -8], [33, 7.7, -5.7], 6); B.cyl(M.white, 0.22, 0.22, 0.3, 33, 7.7, -5.7, 10); }
    // the terrace: its middle in the building's frame; paved but for the car park and the way in to it
    const [wx, wz, R] = L.rim || [L.x, L.z, 40], sn = Math.sin(L.yaw), cs = Math.cos(L.yaw), dx = wx - L.x, dz = wz - L.z, cx = dx * cs - dz * sn, cz = dx * sn + dz * cs, gap = 0.36;
    { const S = new THREE.Shape(); S.absarc(0, 0, R, -Math.PI + 0.2, -0.2, false); const g = new THREE.ShapeGeometry(S, 60); delete g.parameters; g.rotateX(Math.PI / 2); const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const q = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = q; } g.computeVertexNormals(); const P = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < P.count; i++) uv.setXY(i, P.getX(i) / 3, P.getZ(i) / 3); B.put(M.pave, g, cx, 0.03, cz); }
    { const w = new THREE.LatheGeometry([[R - 0.18, -0.6], [R - 0.18, 0.62], [R + 0.18, 0.62], [R + 0.18, -1.6]].map(([x, y]) => new THREE.Vector2(x, y)), 132, gap, T - 2 * gap); delete w.parameters; B.put(M.stone, w, cx, 0, cz); }
    for (const y of [0.95, 1.2]) { const r = new THREE.TorusGeometry(R, y > 1 ? 0.04 : 0.025, 6, 160, T - 2 * gap); delete r.parameters; r.rotateZ(Math.PI / 2 + gap); r.rotateX(Math.PI / 2); B.put(M.alu, r, cx, y, cz); }
    const out = (a, r, fn) => B.on(cx + Math.sin(a) * r, 0, cz + Math.cos(a) * r, a, fn); for (let i = 0; i <= 66; i++) out(gap + (T - 2 * gap) * i / 66, R, () => B.cyl(M.alu, 0.03, 0.03, 0.62, 0, 0.9, 0, 6));
    // (glasses on posts, benches, lamps; the flags by the way in)
    for (const a of [0.95, 1.45, 1.95, 2.5, Math.PI, 3.78, 4.33, 4.83, 5.33]) {
      out(a, R - 1.5, () => { B.cyl(M.grey, 0.16, 0.2, 0.12, 0, 0.09, 0, 14); B.cyl(M.teal, 0.05, 0.06, 1.2, 0, 0.7, 0, 10); B.box(M.teal, 0.34, 0.2, 0.3, 0, 1.42, 0); for (const s of [-1, 1]) B.put(M.black, new THREE.CylinderGeometry(0.06, 0.07, 0.42, 12), s * 0.09, 1.45, 0.05, 0, Math.PI / 2); });
      out(a + 0.13, R - 4, () => { B.box(M.board, 2, 0.07, 0.46, 0, 0.48, 0); B.box(M.board, 2, 0.4, 0.05, 0, 0.82, -0.24, 0, -0.12); for (const s of [-1, 1]) B.box(M.grey, 0.1, 0.45, 0.42, s * 0.8, 0.25, 0); }); out(a - 0.16, R - 3.2, () => { B.cyl(MAT.iron, 0.05, 0.07, 3.6, 0, 1.8, 0, 8); B.cyl(MAT.lamp, 0.15, 0.12, 0.24, 0, 3.72, 0, 12); B.cyl(MAT.iron, 0.24, 0.04, 0.1, 0, 3.9, 0, 12); B.glow('lamp', 0, 3.4, 0); });
    }
    for (const [k, hue] of [[0, 0x1d7d84], [1, 0xe8e8e4], [2, 0xb5301f]]) { const x = cx - 24, z = cz + 14 - k * 4; B.cyl(M.alu, 0.04, 0.07, 9, x, 4.5, z, 8); const f = new THREE.PlaneGeometry(2.4, 1.4, 10, 1); delete f.parameters; const P = f.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, 0.16 * Math.sin((P.getX(i) + 1.2) * 3.1)); f.computeVertexNormals(); B.put(paint(hue, 0.9, 0, THREE.DoubleSide), f, x + 1.25, 8.1, z, 0.3); }
    // (the car park's places)
    for (let i = 0; i <= 22; i++) B.box(M.white, 5, 0.012, 0.1, cx + 53.5, 0.028, cz - 31 + i * 2.8);
    const g = B.build(L), name = sign('MERIDIAN OBSERVATORY  640 m', 11, 0.75, { ground: '#1b2a33', ink: '#ffffff', glow: 0.5 }); name.position.set(15, 5.05, 2.75); g.add(name);
    // what one sees, and how far off it is
    for (const [what, x, z] of [['BAY BRIDGE', -2314, 430], ['PORT MERIDIAN', -1890, 1330], ['THE FLATS', 3060, 0], ['THE RACEWAY', 2815, 1480], ['LONG LAKE', 520, 2060], ['NORTH TUNNEL', 60, -3180], ['MERIDIAN LIGHT', -3085, 1762]]) {
      const ex = x - wx, ez = z - wz, lx = ex * cs - ez * sn, lz = ex * sn + ez * cs, a = Math.atan2(lx, lz), km = Math.hypot(ex, ez) / 1000, b = sign(`${what}  ${km.toFixed(1)} km`, 1.5, 0.3, { ground: '#24303a', ink: '#f4efe2', glow: 0.12 }); b.position.set(cx + Math.sin(a) * (R - 0.35), 1.42, cz + Math.cos(a) * (R - 0.35)); b.rotation.set(-0.5, a + Math.PI, 0, 'YXZ'); g.add(b);
    }
    return g;
  },
  // a viewpoint: a car park off the road, a low wall and a rail over the drop, glasses, two benches, its name on a board
  viewpoint(L) {
    const B = new Builder(); B.box(M.stone, 28.4, 1.6, 0.42, 0, -0.1, 9.5); for (const x of [-14, 14]) B.box(M.stone, 0.42, 1.6, 7.6, x, -0.1, 5.7); B.box(M.grey, 28.6, 0.08, 0.5, 0, 0.72, 9.5); B.railing(M.alu, [-14, 0.74, 9.5], [14, 0.74, 9.5], 0.5, { posts: 12, gap: 9, bar: 0.02, top: [0.05, 0.05] });
    for (const x of [-7, 5]) { B.cyl(M.grey, 0.16, 0.2, 0.12, x, 0.09, 8.3, 14); B.cyl(M.teal, 0.05, 0.06, 1.2, x, 0.7, 8.3, 10); B.box(M.teal, 0.34, 0.2, 0.3, x, 1.42, 8.3); for (const s of [-1, 1]) B.put(M.black, new THREE.CylinderGeometry(0.06, 0.07, 0.42, 12), x + s * 0.09, 1.45, 8.35, 0, Math.PI / 2); }
    for (const x of [-2.5, 9]) { B.box(M.board, 2, 0.07, 0.46, x, 0.48, 7.3); B.box(M.board, 2, 0.4, 0.05, x, 0.82, 7.06, 0, -0.12); for (const s of [-1, 1]) B.box(M.grey, 0.1, 0.45, 0.42, x + s * 0.8, 0.25, 7.3); }
    for (const x of [-12.2, -9.6]) B.box(M.timber, 0.16, 2.3, 0.16, x, 1.15, 7.6); B.cyl(M.teal, 0.26, 0.24, 0.85, 12.4, 0.45, 7.4, 14); for (let i = 0; i <= 7; i++) B.box(M.white, 0.1, 0.012, 4.8, -9.8 + i * 2.8, 0.025, 3.2);
    B.cyl(MAT.iron, 0.05, 0.07, 3.6, 13.2, 1.8, 8.6, 8); B.cyl(MAT.lamp, 0.15, 0.12, 0.24, 13.2, 3.72, 8.6, 12); B.glow('lamp', 13.2, 3.4, 8.6);
    const g = B.build(L), s = sign((L.name || 'VIEWPOINT').toUpperCase(), 3, 0.72, { ground: '#1d4a4f', ink: '#ffffff', glow: 0.18 }); s.position.set(-10.9, 1.85, 7.6); s.rotation.y = Math.PI; g.add(s); return g;
  },
  // the Raceway's pits: garages under a glazed floor, a terrace on top; its name along the front
  pits(L) {
    const B = new Builder(), W = 46, D = 9, H = 4.2; B.box(M.white, W, H, D, 0, H / 2, 0); B.box(M.black, W - 6, 2.9, D - 2.2, 0, H + 1.45, -0.6); B.box(M.white, W + 1.4, 0.4, D + 2.6, 0, H + 0.1, 0.9); B.box(M.white, W - 4.6, 0.35, D - 0.4, 0, H + 3.1, -0.4);
    for (let i = 0; i < 8; i++) { const x = -W / 2 + 3 + i * 5.72; B.box(i % 3 === 1 ? M.floor : MAT.steel, 4.5, 3.3, 0.1, x, 1.7, D / 2 + 0.03); if (i % 3 !== 1) for (let q = 0; q < 10; q++) B.box(M.alu, 4.5, 0.025, 0.05, x, 0.35 + q * 0.31, D / 2 + 0.09); B.box(M.red, 4.9, 0.28, 0.14, x, 3.55, D / 2 + 0.06); }
    B.on(0, H + 0.3, D / 2 - 1.62, 0, () => glazed(B, W - 6.6, 2.5, 0.05, { bars: 20 })); B.railing(MAT.iron, [-W / 2 - 0.4, H + 0.3, D / 2 + 2], [W / 2 + 0.4, H + 0.3, D / 2 + 2], 1.05, { posts: 12, gap: 0.8, bar: 0.02, top: [0.05, 0.05] });
    for (const x of [-15, -5, 5, 15]) { B.box(MAT.tube, 2.2, 0.05, 0.16, x, H - 0.16, D / 2 + 1.2); B.glow('tube', x, H - 0.9, D / 2 + 1.4); } for (const x of [-26, 26]) { B.cyl(M.grey, 0.14, 0.2, 14, x, 7, 6, 10); B.box(M.black, 2.4, 1.0, 0.3, x, 14, 6); B.box(MAT.tube, 2.1, 0.75, 0.05, x, 14, 6.18); B.glow('tube', x, 12.8, 8); }
    const g = B.build(L), s = sign('MERIDIAN RACEWAY', 16, 1.5, { ground: '#12161b', ink: '#ff5a3c', glow: 0.7 }); s.position.set(0, H + 4.2, D / 2 - 1.2); g.add(s); return g;
  },
  // a grandstand: nine rows of seats up a slope, a roof over them on arms from behind
  stand(L) {
    const B = new Builder(), W = 30, C = [M.teal, M.white, M.red, M.white]; for (let i = 0; i < 9; i++) { const y = 0.6 + i * 0.44, z = 4 - i * 0.92; B.box(M.grey, W, y + 0.3, 0.94, 0, (y - 0.3) / 2, z); for (let k = 0; k < 4; k++) { B.box(C[(k + (i >> 1)) % 4], W / 4 - 0.7, 0.08, 0.42, -W / 2 + W / 8 + k * W / 4, y + 0.42, z - 0.08); B.box(C[(k + (i >> 1)) % 4], W / 4 - 0.7, 0.36, 0.06, -W / 2 + W / 8 + k * W / 4, y + 0.64, z - 0.3); } }
    B.box(M.grey, W, 1.0, 0.18, 0, 0.5, 4.7); B.railing(M.alu, [-W / 2, 1.0, 4.7], [W / 2, 1.0, 4.7], 0.45, { posts: 10, gap: 9, bar: 0.02, top: [0.05, 0.05] }); for (let i = 0; i <= 5; i++) { const x = -W / 2 + i * W / 5; B.pole(M.white, 0.14, 0.18, [x, 0, -4.8], [x, 8.2, -4.4], 10); B.pole(M.white, 0.08, 0.12, [x, 8.2, -4.4], [x, 7.4, 3.6], 8); }
    B.slope(M.white, W + 1.4, 0.14, 0, 8.4, -5, 7.5, 4.2); return B.build(L);
  },
  // over the start: a gantry with its lights, and the chequered line across the road under it
  startline(L) {
    const B = new Builder(); for (const x of [-9.6, 9.6]) { B.box(M.black, 0.5, 7, 0.5, x, 3.5, 0); B.box(M.grey, 1.2, 0.5, 1.2, x, 0.1, 0); } B.box(M.black, 19.7, 1.5, 0.6, 0, 6.3, 0); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { B.box(M.black, 0.5, 0.9, 0.2, -2.4 + i * 1.2, 5.1, s * 0.3); B.cyl(M.red, 0.17, 0.17, 0.06, -2.4 + i * 1.2, 5.1, s * 0.42, 14, Math.PI / 2); }
    for (let i = 0; i < 12; i++) for (let k = 0; k < 2; k++) B.box((i + k) % 2 ? M.white : M.black, 1.03, 0.014, 0.6, -5.68 + i * 1.033, 0.03, -0.3 + k * 0.6);
    for (let i = 0; i < 6; i++) { const x = i % 2 ? 2.6 : -2.6, z = -7 - i * 7; B.box(M.white, 2.3, 0.014, 0.12, x, 0.03, z); for (const s of [-1, 1]) B.box(M.white, 0.12, 0.014, 1.2, x + s * 1.09, 0.03, z + 0.6 * -1); }
    const g = B.build(L); for (const s of [1, -1]) { const n = sign('MERIDIAN RACEWAY', 12, 1.15, { ground: '#12161b', ink: '#ffffff', glow: 0.5 }); n.position.set(0, 6.3, s * 0.36); if (s < 0) n.rotation.y = Math.PI; g.add(n); } return g;
  },
};
/** The usual buildings, as a highway map has them. */
export const HIGHWAY_FOR = { station: 'motors' };
