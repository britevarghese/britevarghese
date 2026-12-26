// What stands along the highways (world/maps/meridian.js): the showroom at the harbour, the town's houses of white and
// ochre plaster under clay tiles, filling stations under their flat lit roofs, a roadside diner, sheds by the harbour, and the
// observatory's dome up on its hill.
import * as THREE from 'three';
import { Builder, MAT, paint } from '../Builder.js';
import { photo } from '../Photos.js';

const plaster = (color) => photo('plaster', { color, foot: 0.35, worn: 0.4 });
const M = {
  walls: [0xe9e4d8, 0xe6d3b0, 0xd9a878, 0xdfe3e2, 0xd8b3a0, 0xefe9dc].map(plaster), white: plaster(0xe8e8e4), grey: photo('concrete', { color: 0x9a9893, foot: 0.3 }), floor: photo('concrete', { color: 0x7f7d78, foot: 0, worn: 0.8 }), stone: photo('stone', { foot: 0.4 }),
  tiles: photo('tiles', { foot: 0, moss: 0.1, worn: 0.4, side: THREE.DoubleSide }), board: photo('boards', { gain: 1.8, color: 0xd8c0a4, lay: 'grain', foot: 0 }), timber: photo('planks', { gain: 1.7, color: 0x9a7a5e, lay: 'grain', foot: 0 }), sheet: photo('sheet', { color: 0x8d9aa0, foot: 0.4, worn: 0.6, metal: 0.3, rough: 0.7 }), sheetRed: photo('sheet', { color: 0x9a4034, foot: 0.4, worn: 0.7, metal: 0.2, rough: 0.75 }),
  shutters: [0x2f6a68, 0x3d5f86, 0x7a3d2c, 0x4d6b43, 0x54504c].map((c) => paint(c, 0.8)), alu: paint(0x8f969b, 0.45, 0.7), black: paint(0x1b1d20, 0.6), red: paint(0xb5301f, 0.5, 0.1), teal: paint(0x1d7d84, 0.5, 0.1), cream: paint(0xe9dfc8, 0.6), orange: paint(0xe0752a, 0.5, 0.1), chrome: paint(0xcfd4d6, 0.3, 0.9), pave: photo('concrete', { color: 0x86827a, foot: 0, worn: 0.9 }),
};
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
  villa(L) {
    const B = new Builder(), k = Math.abs(Math.round(L.x * 7 + L.z * 13)), two = k % 3 !== 0, W = 8 + k % 4 * 0.8, D = 7 + k % 3 * 0.7, H = two ? 5.9 : 3.2, wall = M.walls[k % 6], sh = M.shutters[(k >> 2) % 5], flat = k % 5 === 0;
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
  // the observatory: a white dome, its slit open to the south, on a drum, a low house against it
  observatory(L) {
    const B = new Builder(), R = 5.4; B.box(M.pave, 26, 0.8, 18, 2, -0.3, 0); B.cyl(M.white, R, R, 5, 0, 2.5, 0, 36); B.cyl(M.grey, R + 0.35, R + 0.35, 0.35, 0, 5.1, 0, 36);
    const dome = new THREE.SphereGeometry(R + 0.1, 40, 18, 0.16, Math.PI * 2 - 0.32, 0, Math.PI / 2); delete dome.parameters; dome.rotateY(Math.PI / 2); B.put(paint(0xe6e9ea, 0.35, 0.05, THREE.DoubleSide), dome, 0, 5.2, 0); const slit = new THREE.SphereGeometry(R - 0.1, 8, 14, -0.17, 0.34, 0, Math.PI / 2); delete slit.parameters; slit.rotateY(Math.PI / 2); B.put(M.black, slit, 0, 5.2, 0);
    B.box(M.white, 9, 3.4, 6.4, 8.6, 1.7, 0); B.box(M.grey, 9.4, 0.3, 6.8, 8.6, 3.5, 0); B.on(8.6, 0, 3.2, 0, () => { B.door(1.0, 2.1, -2.2, 0.08, { leaf: M.timber }); for (const x of [0.4, 2.6]) B.window(1.3, 1.2, x, 1.8, { casing: M.alu, sash: M.alu, bars: [2, 1] }); B.lantern(-1.2, 2.3); }); return B.build(L);
  },
};
/** The usual buildings, as a highway map has them. */
export const HIGHWAY_FOR = { station: 'motors' };
