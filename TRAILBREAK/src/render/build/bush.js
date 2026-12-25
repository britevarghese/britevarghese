// What stands on the plains (world/maps/ngurumo.js): the camp's long thatched roof open to the grass, round huts, a wind
// pump and its tank, a hide to watch the water from, and the manyatta: low houses of mud inside a ring of thorn.
import * as THREE from 'three';
import { Builder, MAT, paint } from '../Builder.js';
import { photo } from '../Photos.js';

const M = {
  pole: photo('bark', { gain: 1.35, lay: 'grain', color: 0x9c8a74, foot: 0.4 }), thatch: photo('bark', { gain: 1.7, lay: 'grain', color: 0xc2a878, foot: 0 }), thatch2: photo('bark', { gain: 1.45, lay: 'grain', color: 0x9f8c6a, foot: 0 }), mud: photo('plaster', { color: 0xa97b56, foot: 0.8, worn: 0.8 }), daub: photo('plaster', { color: 0x7d6650, foot: 0.7, worn: 1 }), lime: photo('plaster', { color: 0xd9c6a6, foot: 0.9, worn: 0.6 }), stone: photo('stone', { color: 0xa08c76, foot: 0.5 }), dark: photo('boards', { gain: 1.2, color: 0x5d4634, foot: 0 }), deck: photo('boards', { gain: 1.5, color: 0x8f745a, foot: 0, worn: 0.8 }),
  canvas: paint(0xc9b48c, 0.95, 0, THREE.DoubleSide), red: paint(0x9c3324, 0.85), steel: paint(0x8b8f8e, 0.5, 0.6), tin: photo('sheet', { color: 0x9a9890, foot: 0.3, worn: 0.9, rough: 0.7, metal: 0.4 }), thorn: paint(0x6d5b47, 1), rope: paint(0xb09a70, 0.95), cloth: paint(0xb8402c, 0.95, 0, THREE.DoubleSide), blue: paint(0x35608c, 0.95, 0, THREE.DoubleSide),
};
const own = (g) => { delete g.parameters; return g; };
/** A roof of thatch, hipped at both ends, w x d at its eaves (y), up to a ridge r long: laid in courses. */
function hip(B, m, w, d, y, rise, r, x0 = 0, z0 = 0) {
  const n = 6; for (let k = 0; k < n; k++) {
    const a = k / n, b = (k + 1) / n + 0.02, W = (t) => (w + (r - w) * t) / 2, D = (t) => d / 2 * (1 - t), ya = y + rise * a - 0.03, yb = y + rise * b, o = 0.09 * (k ? 1 : 0);
    const P = [[-W(a) - o, ya, -D(a) - o], [W(a) + o, ya, -D(a) - o], [W(a) + o, ya, D(a) + o], [-W(a) - o, ya, D(a) + o]], Q = [[-W(b), yb, -D(Math.min(1, b))], [W(b), yb, -D(Math.min(1, b))], [W(b), yb, D(Math.min(1, b))], [-W(b), yb, D(Math.min(1, b))]], V = [], U = [];
    for (let i = 0; i < 4; i++) { const p = P[i], q = P[(i + 1) % 4], s = Q[(i + 1) % 4], t = Q[i], e = [p[0], p[1] - 0.2, p[2]], f = [q[0], q[1] - 0.2, q[2]], L = Math.hypot(q[0] - p[0], q[2] - p[2]); for (const [T, uv] of [[[q, p, t], [[L, 0], [0, 0], [0, 1.2]]], [[q, t, s], [[L, 0], [0, 1.2], [L, 1.2]]], [[f, e, p], [[L, 0], [0, 0], [0, 0.2]]], [[f, p, q], [[L, 0], [0, 0.2], [L, 0.2]]]]) { V.push(...T.flat()); U.push(...uv.flat().map((v) => v * 0.6)); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeVertexNormals(); B.put(m, g, x0, 0, z0);
  }
  B.pole(m, 0.24, 0.24, [x0 - r / 2 - 0.2, y + rise + 0.02, z0], [x0 + r / 2 + 0.2, y + rise + 0.02, z0], 9);
}
/** A cone of thatch, in courses. */
function cone(B, m, r, y, h, x = 0, z = 0) { const n = 6; for (let k = 0; k < n; k++) { const a = k / n, b = (k + 1) / n; B.put(m, own(new THREE.CylinderGeometry(Math.max(0.05, r * (1 - b) + 0.02), r * (1 - a) + (k ? 0.1 : 0), h / n + 0.1, 26, 1, false)), x, y + h * (a + b) / 2, z); } B.cyl(M.rope, 0.12, 0.2, 0.4, x, y + h + 0.1, z, 10); }
function sign(L, text, w = 5, h = 0.8) { const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w); const x = c.getContext('2d'), H = c.height; x.fillStyle = '#4a3422'; x.fillRect(0, 0, 1024, H); for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(20,10,4,${0.05 + 0.08 * ((i * 7) % 5) / 5})`; x.fillRect(0, i * H / 40, 1024, 2); } x.fillStyle = '#f0dcb0'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = 'bold 88px Georgia, serif'; const k = Math.min(1, 940 / x.measureText(text).width); x.font = `bold ${Math.floor(88 * k)}px Georgia, serif`; x.fillText(text, 512, H / 2 + 4); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.07), new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 })); m.castShadow = true; return m; }

export const BUSH_BUILD = {
  banda(L) {
    const B = new Builder(), W = 12, D = 8, H = 2.7, F = 0.45;
    B.box(M.stone, W + 0.6, 1.1, D + 0.6, 0, F - 0.55, 0); for (let i = 0; i < 30; i++) B.box(M.deck, W + 0.3, 0.05, 0.27, 0, F + 0.02 + 0.005 * B.roll(i), -D / 2 + 0.1 + i * 0.27, 0, 0, 0, 0.2 * B.roll(i + 40)); for (const s of [0, 1]) B.box(M.stone, 2.6, 0.24, 0.45, 0, 0.1 + s * 0.17, D / 2 + 0.75 - s * 0.35);
    for (let x = -6; x <= 6.01; x += 3) for (const z of [-4, 4]) { B.pole(M.pole, 0.15, 0.12, [x, F - 0.1, z], [x + 0.05 * B.roll(x), F + H + 0.15, z], 9); if (Math.abs(x) < 6) for (const s of [-1, 1]) B.pole(M.pole, 0.055, 0.05, [x, F + 1.8, z], [x + s * 0.75, F + H, z], 6); } for (const z of [-4, 4]) B.pole(M.pole, 0.12, 0.12, [-6.3, F + H + 0.1, z], [6.3, F + H + 0.1, z], 8); for (const x of [-6, -3, 0, 3, 6]) { B.pole(M.pole, 0.1, 0.1, [x, F + H + 0.12, -4.2], [x, F + H + 0.12, 4.2], 8); B.pole(M.pole, 0.09, 0.08, [x * 0.8, F + H, 0], [x * 0.66, F + H + 2.9, 0], 8); }
    hip(B, M.thatch, W + 2.6, D + 2.8, F + H - 0.45, 3.7, 6.5);
    // (the back third walled: the office and the store; the rest open, with its bar, its table, its chairs)
    B.box(M.lime, W, H, 0.22, 0, F + H / 2, -D / 2 + 0.05); B.box(M.lime, W, H, 0.18, 0, F + H / 2, -1.3); for (const s of [-1, 1]) B.box(M.lime, 0.2, H, 2.7, s * W / 2, F + H / 2, -2.65); B.on(0, F, -1.2, 0, () => { B.door(1.0, 2.05, -2.6, 0, { leaf: M.dark, casing: M.dark }); B.window(1.5, 1.0, 1.0, 1.5, { casing: M.dark, sash: M.dark, bars: [3, 2], glass: MAT.roomBare }); B.window(1.5, 1.0, 3.9, 1.5, { casing: M.dark, sash: M.dark, bars: [3, 2], glass: MAT.roomBare }); });
    B.box(M.stone, 3.6, 1.05, 0.6, 3.9, F + 0.52, 0.6); B.box(M.dark, 3.9, 0.08, 0.85, 3.9, F + 1.08, 0.6); B.box(M.dark, 2.6, 0.07, 1.0, -3.0, F + 0.76, 1.4); for (const x of [-4, -2]) for (const z of [1.1, 1.7]) B.pole(M.dark, 0.04, 0.04, [x, F, z], [x, F + 0.74, z], 6); for (const [x, z, r] of [[-3.8, 0.55, 0], [-2.3, 0.55, 0], [-3.7, 2.3, Math.PI], [-2.2, 2.3, Math.PI]]) B.on(x, F, z, r, () => { B.box(M.dark, 0.5, 0.05, 0.5, 0, 0.46, 0); B.box(M.canvas, 0.5, 0.5, 0.04, 0, 0.78, -0.24, 0, -0.12); for (const a of [-0.2, 0.2]) for (const b of [-0.2, 0.2]) B.pole(M.dark, 0.022, 0.022, [a, 0, b], [a, 0.46, b], 5); });
    for (const [a, b] of [[-5.9, -1.5], [1.5, 5.9]]) { B.pole(M.pole, 0.05, 0.05, [a, F + 0.85, 4], [b, F + 0.85, 4], 7); for (let x = a + 0.3; x < b; x += 0.45) B.pole(M.pole, 0.025, 0.025, [x, F, 4], [x, F + 0.85, 4], 5); } for (const [x, z] of [[-3, 1.4], [3, 1.4], [0, 3.6]]) B.on(x, F + 0.35, z, 0, () => B.lantern(0, 2.2));
    // (a skull over the steps, spears, a drum)
    B.put(M.lime, own(new THREE.SphereGeometry(0.16, 12, 9)), 0, F + H - 0.35, 4.25, 0, 0.5, 0); for (const s of [-1, 1]) { B.pole(M.lime, 0.04, 0.03, [s * 0.12, F + H - 0.25, 4.25], [s * 0.45, F + H - 0.2, 4.25], 7); B.pole(M.lime, 0.03, 0.006, [s * 0.45, F + H - 0.2, 4.25], [s * 0.55, F + H + 0.15, 4.25], 7); }
    const g = B.build(L), s = sign(L, L.sign || 'CAMP'); s.position.set(0, 2.35, 7.6); g.add(s); for (const x of [-2.3, 2.3]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 3.4, 8), MAT.trunk || M.pole); p.position.set(x, 1.2, 7.6); p.castShadow = true; g.add(p); } return g;
  },
  // a round hut: a wall of lime over mud, a cone of thatch
  rondavel(L) {
    const B = new Builder(), k = Math.abs(Math.round(L.x + L.z * 3)), R = 2.65, H = 2.1, w = k % 3 === 2 ? M.mud : M.lime;
    B.cyl(M.stone, R + 0.25, R + 0.35, 0.5, 0, 0.05, 0, 26); B.put(w, own(new THREE.CylinderGeometry(R, R + 0.05, H, 30, 1, true)), 0, 0.25 + H / 2, 0); B.put(M.daub, own(new THREE.CylinderGeometry(R + 0.03, R + 0.08, 0.6, 30, 1, true)), 0, 0.55, 0); cone(B, k % 2 ? M.thatch : M.thatch2, R + 0.95, H - 0.02, 2.55);
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; B.pole(M.pole, 0.05, 0.05, [Math.cos(a) * (R + 0.05), 0.2, Math.sin(a) * (R + 0.05)], [Math.cos(a) * (R + 0.12), H + 0.25, Math.sin(a) * (R + 0.12)], 6); }
    B.on(0, 0.28, R - 0.02, 0, () => { B.door(0.9, 1.75, 0, 0.05, { leaf: M.dark, casing: M.dark, light: false }); B.lantern(0.75, 1.6); }); for (const a of [-1.5, 1.5]) B.on(Math.sin(a) * R, 0.28, Math.cos(a) * R, a, () => B.window(0.6, 0.6, 0, 1.25, { casing: M.dark, sash: M.dark, bars: [2, 2] })); B.box(M.stone, 1.3, 0.16, 0.6, 0, 0.12, R + 0.55); return B.build(L);
  },
  // the garage: a tin roof on gum poles, a pit, a bench, half of something
  bushgarage(L) {
    const B = new Builder(), W = 9, D = 6.5; for (const x of [-4.5, 0, 4.5]) for (const z of [-3.2, 3.2]) B.pole(M.pole, 0.14, 0.12, [x, -0.4, z], [x, z > 0 ? 3.6 : 3.0, z], 8); B.box(M.tin, W + 1.2, 0.05, D + 1.6, 0, 3.42, 0, 0, -0.09); for (const z of [-3.2, 0, 3.2]) B.pole(M.pole, 0.09, 0.09, [-5, 3.3 + z * 0.09, z], [5, 3.3 + z * 0.09, z], 8);
    B.box(M.tin, W, 2.7, 0.05, 0, 1.4, -3.25); B.box(M.tin, 0.05, 2.7, 3.6, -4.55, 1.4, -1.5); B.box(M.dark, 3.4, 0.1, 0.8, -2.4, 0.95, -2.7); for (const x of [-4, -0.8]) for (const z of [-3, -2.4]) B.box(M.dark, 0.1, 0.92, 0.1, x, 0.46, z); B.box(M.steel, 0.35, 0.3, 0.25, -3.4, 1.15, -2.6); B.box(M.red, 0.6, 0.35, 0.35, -1.6, 1.18, -2.7);
    const T = own(new THREE.TorusGeometry(0.33, 0.14, 10, 22)); for (let k = 0; k < 5; k++) B.put(MAT.tar || M.thorn, T.clone(), 3.6, 0.14 + k * 0.27, -2.4, 0, Math.PI / 2); for (const [x, z] of [[2.4, -2.7], [2.9, -2.2], [1.8, -2.4]]) B.cyl(B.roll(x) > 0 ? M.red : M.blue, 0.29, 0.29, 0.88, x, 0.44, z, 16); B.pole(M.pole, 0.12, 0.12, [1.5, 3.2, 1.4], [4.5, 3.4, 1.4], 8); B.pole(M.steel, 0.015, 0.015, [3, 3.2, 1.4], [3, 1.9, 1.4], 5); B.box(M.steel, 0.5, 0.45, 0.6, 3, 1.68, 1.4); B.on(0, 0, 0, 0, () => B.lantern(0, 2.7)); return B.build(L);
  },
  // userData.rotor: the wheel, turning about its own z
  windpump(L) {
    const B = new Builder(), H = 9.5, f = 1.25; for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.beam(M.steel, 0.09, 0.09, [sx * f, -0.3, sz * f], [sx * 0.16, H, sz * 0.16]); for (let k = 1; k < 7; k++) { const a = 1 - k / 7.6, y = H * k / 7.6, w = f * a + 0.16 * (1 - a), b = 1 - (k - 1) / 7.6, v = f * b + 0.16 * (1 - b), y0 = H * (k - 1) / 7.6; for (const [p, q] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) { B.beam(M.steel, 0.045, 0.045, [p[0] * w, y, p[1] * w], [q[0] * w, y, q[1] * w]); B.beam(M.steel, 0.03, 0.03, [p[0] * v, y0, p[1] * v], [q[0] * w, y, q[1] * w]); } }
    B.box(M.steel, 0.3, 0.35, 0.9, 0, H + 0.1, 0); B.pole(M.steel, 0.04, 0.04, [0, H + 0.1, -0.4], [0, H + 0.1, -2.3], 6); B.box(M.tin, 0.03, 0.85, 1.2, 0, H + 0.15, -2.6); B.pole(M.steel, 0.02, 0.02, [0, 0, 0], [0, H, 0], 5);
    B.cyl(M.tin, 1.5, 1.5, 1.7, 3.4, 0.85, 0.4, 28); for (const y of [0.3, 0.85, 1.4]) B.cyl(M.steel, 1.53, 1.53, 0.05, 3.4, y, 0.4, 28); B.pole(M.steel, 0.04, 0.04, [0, 0.5, 0], [2.1, 1.5, 0.3], 6); B.box(M.stone, 4.2, 0.55, 1.2, 4.6, 0.2, 3.2); const g = B.build(L);
    const R = new Builder(); R.cyl(M.steel, 0.14, 0.14, 0.2, 0, 0, 0, 12, Math.PI / 2); for (let k = 0; k < 18; k++) { const a = k / 18 * 6.283, q = own(new THREE.BoxGeometry(0.34, 1.0, 0.015)); q.rotateY(0.6); q.translate(0, 1.0, 0); q.rotateZ(a); R.put(M.tin, q, 0, 0, 0); if (k % 3 === 0) R.pole(M.steel, 0.018, 0.018, [0, 0, 0.02], [-Math.sin(a) * 1.5, Math.cos(a) * 1.5, 0.02], 5); } for (const r of [0.62, 1.42]) R.put(M.steel, own(new THREE.TorusGeometry(r, 0.016, 5, 36)), 0, 0, 0.02);
    const o = R.build({ x: 0, y: 0, z: 0, yaw: 0 }); o.position.set(0, H + 0.1, 0.55); g.add(o); g.userData.rotor = o; return g;
  },
  hide(L) {
    const B = new Builder(), F = 2.6; for (const x of [-1.6, 1.6]) for (const z of [-1.4, 1.4]) B.pole(M.pole, 0.12, 0.1, [x * 1.12, -0.5, z * 1.12], [x, F + 2.1, z], 8); for (let i = 0; i < 13; i++) B.box(M.deck, 3.7, 0.05, 0.25, 0, F, -1.6 + i * 0.267, 0, 0, 0, 0.2 * B.roll(i)); for (const s of [-1, 1]) { B.pole(M.pole, 0.05, 0.05, [s * 1.75, 0.2, -1.5], [s * 1.6, F, 1.4], 6); B.box(M.thatch2, 0.1, 1.0, 3.0, s * 1.65, F + 0.5, 0); } B.box(M.thatch2, 3.3, 1.0, 0.1, 0, F + 0.5, -1.45); B.box(M.thatch2, 2.0, 1.0, 0.1, -0.65, F + 0.5, 1.45); B.box(M.dark, 2.6, 0.06, 0.4, 0, F + 0.45, -0.7);
    hip(B, M.thatch, 4.6, 4.2, F + 1.95, 1.3, 1.4); const n = 9; for (const x of [0.75, 1.35]) B.pole(M.pole, 0.045, 0.045, [x, -0.2, 3.0], [x, F + 0.2, 1.5], 6); for (let i = 1; i <= n; i++) { const t = i / (n + 1); B.pole(M.pole, 0.03, 0.03, [0.7, F * t, 3.0 - 1.5 * t], [1.4, F * t, 3.0 - 1.5 * t], 5); } return B.build(L);
  },
  // the manyatta: a ring of cut thorn with its gate, six low houses round the inside, the goats' pen in the middle
  boma(L, world) {
    const B = new Builder(), s0 = Math.sin(L.yaw || 0), c0 = Math.cos(L.yaw || 0), g = (x, z) => (world.terrain(L.x + x * c0 + z * s0, L.z - x * s0 + z * c0) - L.y);
    const brush = (R, n, gap, h) => { for (let i = 0; i < n; i++) { const a = i / n * 6.283, d = Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))); if (d < gap) continue; const x = Math.cos(a) * R, z = Math.sin(a) * R, y = g(x, z); for (let k = 0; k < 7; k++) { const p = B.roll(i * 9 + k), q = B.roll(i * 5 + k + 40), u = B.roll(i * 3 + k * 7), l = h * (0.8 + 0.4 * Math.abs(p)); B.pole(M.thorn, 0.03, 0.006, [x + p * 0.45, y + 0.05 + 0.1 * k * h / 1.4, z + q * 0.45], [x + p * 0.45 - Math.sin(a) * l * u, y + 0.25 + l * (0.45 + 0.4 * Math.abs(q)), z + q * 0.45 + Math.cos(a) * l * u], 4); } } };
    brush(18, 74, 0.17, 1.5); brush(6, 26, 0.3, 1.0);
    for (let k = 0; k < 6; k++) { const a = 0.35 + k * 1.05 + (k > 1 ? 0.42 : 0) + 1.2, x = Math.cos(a) * 13.2, z = Math.sin(a) * 13.2; B.on(x, g(x, z), z, Math.atan2(-x, -z), () => { const h = own(new THREE.SphereGeometry(1, 20, 8, 0, 6.283, 0, 1.57)), W = own(new THREE.CylinderGeometry(1, 1.02, 1, 20, 1, true)); h.scale(2.6, 0.5, 1.7); W.scale(2.6, 1.35, 1.7); B.put(M.daub, h, 0, 1.33, 0); B.put(k % 2 ? M.mud : M.daub, W, 0, 0.62, 0); B.box(M.dark, 0.72, 1.15, 0.2, 0.9, 0.55, 1.55); B.box(MAT.dark || M.dark, 0.55, 1.0, 0.24, 0.9, 0.5, 1.57); }); }
    for (const [x, z, m] of [[4.5, 9.5, M.cloth], [5.3, 9.8, M.blue]]) { const q = own(new THREE.PlaneGeometry(0.7, 1.0)); B.put(m, q, x, g(x, z) + 1.1, z, 0.3); } B.pole(M.pole, 0.03, 0.03, [3.8, g(3.8, 9.5) + 1.62, 9.3], [6.2, g(6.2, 10) + 1.62, 10], 5); for (const x of [3.8, 6.2]) B.pole(M.pole, 0.04, 0.04, [x, g(x, 9.6) - 0.2, x < 5 ? 9.3 : 10], [x, g(x, 9.6) + 1.7, x < 5 ? 9.3 : 10], 6); return B.build(L);
  },
};
export const BUSH_FOR = { station: 'banda', cabin: 'rondavel', garage: 'bushgarage' };
