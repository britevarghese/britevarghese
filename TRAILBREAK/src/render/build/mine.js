// The mine's plant (world/maps/goliath.js): the crusher the trucks tip into, the belts out of it to the stockpiles, the
// shovel at the bottom, the shop where a tyre is taller than the door of a house, tanks, and the towers of lamps that keep
// all of it going at night.
import * as THREE from 'three';
import { Builder, MAT, paint } from '../Builder.js';
import { photo } from '../Photos.js';
import { board } from './field.js';

const sheet = (color, o = {}) => photo('sheet', { color, foot: 0.5, worn: 0.9, rough: 0.75, metal: 0.25, ...o });
const M = {
  grey: sheet(0x8d9294), red: sheet(0x8a3b28), roof: sheet(0x777d80, { foot: 0 }), frame: paint(0x6a5a50, 0.7, 0.4), steel: paint(0x4c5053, 0.6, 0.6), yellow: paint(0xd19a1c, 0.6, 0.1), dirty: paint(0xa87a2a, 0.8), black: paint(0x17181a, 0.95), belt: paint(0x232323, 0.95), rail: paint(0xc8a024, 0.7), concrete: photo('concrete', { color: 0x9a8a7c, foot: 0.8, worn: 1 }), glass: paint(0x1b2a33, 0.15, 0.3), white: paint(0xdcdad2, 0.6), ore: paint(0x4a2e26, 1), rubber: paint(0x1a1a1b, 0.95),
  // the lamps' faces: dull glass by day (Landmarks sets them alight after dark, as every lamp: MAT.lamp)
};
const _d = new THREE.Vector3();
/** A lattice from a to b: four chords and their braces, w across, h deep. */
function truss(B, m, a, b, w, h, every = 3) {
  _d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const L = _d.length(), n = Math.max(1, Math.round(L / every)), f = Math.hypot(_d.x, _d.z) || 1, sx = _d.z / f, sz = -_d.x / f, at = (t, u, v) => [a[0] + _d.x * t + sx * u, a[1] + _d.y * t + v, a[2] + _d.z * t + sz * u];
  for (const u of [-w / 2, w / 2]) for (const v of [0, h]) B.beam(m, 0.14, 0.14, at(0, u, v), at(1, u, v));
  for (let i = 0; i < n; i++) { const t = i / n, q = (i + 1) / n; for (const u of [-w / 2, w / 2]) { B.beam(m, 0.08, 0.08, at(t, u, 0), at(t, u, h)); B.beam(m, 0.08, 0.08, at(i % 2 ? t : q, u, 0), at(i % 2 ? q : t, u, h)); } B.beam(m, 0.08, 0.08, at(t, -w / 2, h), at(t, w / 2, h)); }
  return at;
}
export const MINE_BUILD = {
  crusher(L) {
    const B = new Builder();
    // a hall of sheet on a steel frame, the hopper's mouth in its side level with the road, stairs up the end of it, a stack, a sign
    B.box(M.concrete, 19, 3, 15, 0, -0.9, 0); B.box(M.red, 18, 13, 14, 0, 7, 0); B.box(M.grey, 12, 7, 11, 1.5, 17, -0.5); for (const [w, y, z0, z1, h] of [[19, 13.6, 0, 7.6, 1.5], [13, 20.6, -0.5, 5.6, 1.1]]) for (const s of [-1, 1]) B.slope(M.roof, w, 0.06, w === 13 ? 1.5 : 0, y + h, z0, y, z0 + s * z1);
    B.box(M.black, 11, 4.5, 0.3, -1, 3.0, -7.05); for (const s of [-1, 1]) B.box(M.yellow, 0.5, 5, 1.2, -1 + s * 5.8, 2.6, -7.5); B.box(M.yellow, 12, 0.7, 1.0, -1, 5.4, -7.5); for (let k = 0; k < 12; k++) B.box(M.steel, 0.16, 0.2, 5.4, -6 + k * 0.92, 0.22, -10.2); for (const z of [-12.8, -7.6]) B.box(M.yellow, 11.4, 0.45, 0.45, -1, 0.3, z);
    for (let k = 0; k < 5; k++) B.on(9.02, 0, -5 + k * 2.6, Math.PI / 2, () => B.window(1.3, 0.8, 0, 9.5, { casing: M.steel, sash: M.steel, bars: [2, 1], sill: null })); for (let k = 0; k < 4; k++) B.window(1.6, 0.9, -4 + k * 3.2, 17.6, { casing: M.steel, sash: M.steel, bars: [3, 1], out: 5.05, sill: null });
    for (let f = 0; f < 4; f++) { const y0 = f * 3.2, y1 = y0 + 3.2, s = f % 2 ? 1 : -1; B.beam(M.rail, 0.9, 0.12, [-9.8, y0 + 0.1, -s * 3.4], [-9.8, y1, s * 3.4]); B.pole(M.rail, 0.04, 0.04, [-10.3, y0 + 1.1, -s * 3.4], [-10.3, y1 + 1.0, s * 3.4], 6); B.box(M.steel, 1.4, 0.1, 1.5, -9.8, y1, s * 4.1); for (const z of [-4.8, 4.8]) B.box(M.frame, 0.16, y1 + 1, 0.16, -10.4, (y1 + 1) / 2, z); }
    B.cyl(M.steel, 0.55, 0.65, 13, 6.5, 21, 3, 14); for (const y of [16, 20, 24]) B.cyl(M.frame, 0.68, 0.68, 0.12, 6.5, y, 3, 14); B.cyl(M.grey, 1.9, 1.9, 6, 11.2, 4.4, 2, 18); B.cyl(M.grey, 0.4, 1.9, 1.7, 11.2, 0.7, 2, 18); for (const s of [-1, 1]) for (const q of [-1, 1]) B.box(M.frame, 0.2, 5, 0.2, 11.2 + s * 1.5, 2.3, 2 + q * 1.5);
    for (const [x, z] of [[-7, -7.3], [5, -7.3], [9.2, 5]]) { B.box(MAT.lamp, 0.7, 0.35, 0.25, x, 12, z - 0.1); B.glow('flood', x, 9, z - 4); }
    const g = B.build(L), s = board('CRUSHER 1', 7, 1.3, { back: '#8f1f16', ink: '#f6e6c8', edge: '#e8b02c' }); s.position.set(-1, 9.6, -7.12); s.rotation.y = Math.PI; g.add(s); return g;
  },
  // a belt from (x, z) up to over L.to, `top` m over the ground there: a truss on legs, the belt and what is on it, a walkway
  conveyor(L, world) {
    const B = new Builder(), ground = (x, z) => world.terrain(L.x + x, L.z + z) - L.y, b = [L.to[0] - L.x, world.terrain(L.to[0], L.to[1]) - L.y + 6 , L.to[1] - L.z], a = [0, 2.2, 0], len = Math.hypot(b[0], b[2]), at = truss(B, M.frame, a, b, 2.2, 2.1, 3.4), n = Math.max(2, Math.round(len / 24)), dir = Math.atan2(b[0], b[2]);
    for (let k = 1; k < n; k++) { const p = at(k / n, 0, 0), y = ground(p[0], p[2]); for (const u of [-1.6, 1.6]) { const q = at(k / n, u, 0), f = at(k / n, u * 0.55, 0); B.beam(M.frame, 0.2, 0.2, [q[0], y - 0.4, q[2]], f); } B.beam(M.frame, 0.12, 0.12, [at(k / n, -1.3, 0)[0], y + (p[1] - y) * 0.45, at(k / n, -1.3, 0)[2]], [at(k / n, 1.3, 0)[0], y + (p[1] - y) * 0.45, at(k / n, 1.3, 0)[2]]); }
    B.beam(M.belt, 1.25, 0.08, at(0.005, 0, 1.0), at(0.995, 0, 1.0)); B.beam(M.belt, 1.25, 0.05, at(0.01, 0, 0.35), at(0.99, 0, 0.35)); const m = Math.round(len / 1.6); for (let i = 0; i < m; i++) { const p = at((i + 0.5) / m, 0.1 * B.roll(i), 1.14), g = new THREE.DodecahedronGeometry(0.42 + 0.1 * B.roll(i + 9), 0); g.scale(1.0, 0.42, 1.5); delete g.parameters; B.put(M.ore, g, ...p, dir + 0.4 * B.roll(i + 3)); if (i % 2 === 0) B.beam(M.steel, 1.5, 0.12, at((i + 0.5) / m, 0, 0.86), at((i + 0.7) / m, 0, 0.86)); }
    B.beam(M.steel, 0.7, 0.06, at(0, 1.6, 0.05), at(1, 1.6, 0.05)); B.pole(M.rail, 0.03, 0.03, at(0, 1.95, 1.0), at(1, 1.95, 1.0), 5); B.cyl(M.steel, 0.5, 0.5, 1.5, ...at(1, 0, 0.7), 14, 0, Math.PI / 2, dir); const roof = Math.round(len / 5); for (let i = 0; i < roof; i++) { const g = new THREE.CylinderGeometry(1.25, 1.25, len / roof + 0.05, 10, 1, true, -Math.PI / 2, Math.PI); g.rotateZ(Math.PI / 2); g.rotateY(Math.PI / 2); delete g.parameters; const p = at((i + 0.5) / roof, 0, 1.5); B.put(M.grey, g, p[0], p[1], p[2], dir, -Math.atan2(b[1] - a[1], len)); }
    return B.build({ ...L, yaw: 0 });
  },
  // the shovel: its tracks, its house as big as a house, the boom, the arm and a bucket a truck could park in. userData.swing: the part that turns
  shovel(L) {
    const B = new Builder(), T = new Builder();
    for (const s of [-1, 1]) { B.box(M.black, 1.9, 1.7, 9.6, s * 3.2, 0.95, 0); for (const z of [-4.8, 4.8]) B.cyl(M.black, 0.85, 0.85, 1.9, s * 3.2, 0.95, z, 16, 0, Math.PI / 2); for (let k = 0; k < 24; k++) for (const y of [0.06, 1.84]) B.box(M.steel, 2.0, 0.1, 0.24, s * 3.2, y, -4.7 + k * 0.41); for (let k = 0; k < 6; k++) B.cyl(M.steel, 0.42, 0.42, 1.95, s * 3.2, 0.62, -3.6 + k * 1.44, 12, 0, Math.PI / 2); } B.box(M.steel, 5.2, 1.0, 5.6, 0, 1.4, 0); B.cyl(M.steel, 2.5, 2.7, 0.8, 0, 2.2, 0, 24);
    T.box(M.yellow, 7.0, 0.8, 9.5, 0, 3.0, -1.4); T.box(M.yellow, 6.6, 3.7, 7.6, 0, 5.2, -2.2); T.box(M.dirty, 6.7, 1.6, 1.2, 0, 4.2, -6.3); T.box(M.white, 2.4, 2.7, 2.9, 2.4, 6.9, 2.4); T.box(M.glass, 2.2, 1.5, 0.05, 2.4, 7.3, 3.87); T.box(M.glass, 0.05, 1.4, 2.2, 3.62, 7.3, 2.6); T.box(M.steel, 2.7, 0.12, 3.3, 2.4, 8.35, 2.4); for (const z of [-4.8, -3.4, -2]) for (let k = 0; k < 7; k++) T.box(M.black, 0.04, 0.09, 1.1, 3.33, 4.2 + k * 0.3, z); T.cyl(M.black, 0.25, 0.28, 1.5, -1.8, 7.7, -3.8, 10); for (const s of [-1, 1]) T.pole(M.rail, 0.04, 0.04, [s * 3.4, 8.0, -5.8], [s * 3.4, 8.0, 1.2], 6);
    // boom out ahead, arm hanging off its end, the bucket on that; their rams
    const E = [0, 9.6, 8.2], W = [0, 4.6, 12.4]; for (const s of [-1, 1]) { T.beam(M.yellow, 0.5, 1.5, [s * 0.75, 3.9, 2.0], [s * 0.6, 8.6, 4.6]); T.beam(M.yellow, 0.45, 1.2, [s * 0.6, 8.5, 4.4], [s * 0.5, E[1], E[2]]); T.pole(M.steel, 0.2, 0.2, [s * 1.4, 3.4, 3.2], [s * 1.1, 6.6, 4.4], 10); T.beam(M.yellow, 0.35, 1.0, [s * 0.42, E[1] + 0.6, E[2] - 0.7], [s * 0.42, W[1], W[2]]); T.pole(M.steel, 0.13, 0.13, [s * 0.5, 9.4, 5.6], [s * 0.4, 10.4, 7.9], 8); } T.box(M.yellow, 1.7, 0.7, 0.9, 0, E[1], E[2]);
    const g = new THREE.CylinderGeometry(1.7, 1.7, 3.6, 16, 1, true, 0.3, 4.0); g.rotateZ(Math.PI / 2); delete g.parameters; for (const k of [0, 1]) { const q = g.clone(); if (k) { q.index.array.reverse(); q.computeVertexNormals(); } T.put(M.steel, q, 0, 3.0, 12.6); } for (const s of [-1, 1]) { const c = new THREE.CircleGeometry(1.7, 16, 0.6, 4.2); c.rotateY(s * Math.PI / 2); delete c.parameters; for (const k of [0, 1]) { const q = c.clone(); if (k) { q.index.array.reverse(); q.computeVertexNormals(); } T.put(M.steel, q, s * 1.8, 3.0, 12.6); } } for (let k = 0; k < 6; k++) T.box(M.steel, 0.3, 0.2, 0.9, -1.5 + k * 0.6, 1.7, 11.2, 0, 0.3); T.box(M.yellow, 0.9, 1.5, 0.8, 0, 4.2, 12.4);
    for (const [x, y, z] of [[2.0, 8.6, 3.7], [2.9, 8.6, 3.7], [-2.6, 7.2, 1.7], [0, 9.8, 6.4]]) T.box(MAT.lamp, 0.5, 0.28, 0.2, x, y, z); const o = B.build(L), top = T.build({ x: 0, y: 0, z: 0, yaw: 0 }); o.add(top); o.userData.swing = top; o.userData.glows = [{ kind: 'flood', p: new THREE.Vector3(0, 8, 8) }]; return o;
  },
  // a tower of six lamps; the pool of light under it (userData.pool)
  floodlight(L, world) {
    const B = new Builder(), H = 15; B.box(M.concrete, 1.9, 0.8, 1.9, 0, 0.1, 0); B.pole(M.steel, 0.24, 0.13, [0, 0.4, 0], [0, H, 0], 10); B.box(M.steel, 2.6, 0.14, 0.14, 0, H - 0.1, 0); B.box(M.steel, 2.6, 0.14, 0.14, 0, H - 1.0, 0); for (let k = 0; k < 3; k++) for (const y of [H - 0.1, H - 1.0]) { B.box(M.black, 0.66, 0.5, 0.26, -0.95 + k * 0.95, y, 0.24, 0, 0.55); B.box(MAT.lamp, 0.58, 0.42, 0.05, -0.95 + k * 0.95, y - 0.09, 0.38, 0, 0.55); } B.box(M.yellow, 0.6, 1.1, 0.35, 0, 1.2, 0.3); for (let k = 0; k < 14; k++) B.box(M.steel, 0.36, 0.03, 0.03, 0, 1.9 + k * 0.4, 0.22);
    B.glow('flood', 0, 6.5, 3.5); const g = B.build(L); g.userData.pool = { r: 34, k: 1 }; void world; return g;
  },
  workshop(L) {
    const B = new Builder(), W = 40, D = 26, H = 15;
    B.box(M.concrete, W + 6, 0.5, D + 10, 0, -0.1, 3); for (const x of [-20, -7, 7, 20]) for (const z of [-13, 0, 13]) B.box(M.frame, 0.5, H, 0.5, x, H / 2, z); B.box(M.grey, W, H, 0.1, 0, H / 2, -D / 2); for (const s of [-1, 1]) B.box(M.grey, 0.1, H, D, s * W / 2, H / 2, 0); B.box(M.red, W + 0.2, 2.4, 0.3, 0, H - 1.1, D / 2); for (const x of [-20, -7, 7, 20]) B.box(M.yellow, 0.9, H - 2.4, 0.5, x, (H - 2.4) / 2, D / 2 + 0.1);
    for (const s of [-1, 1]) { const g = new THREE.BoxGeometry(W / 2 + 1.2, 0.14, D + 2); B.put(M.roof, g, s * (W / 4 + 0.2), H + 1.6, 0, 0, 0, -s * Math.atan2(3.0, W / 2)); } for (const x of [-20, 0, 20]) B.beam(M.frame, 0.3, 0.5, [x, H, -D / 2], [x, H, D / 2]);
    B.box(M.grey, 12.2, H - 2.6, 0.12, 13.5, (H - 2.6) / 2, D / 2); for (let k = 0; k < 11; k++) B.box(M.steel, 12.2, 0.07, 0.16, 13.5, 0.8 + k * 1.1, D / 2 + 0.03);
    // inside: the travelling crane, work lights, a tyre on its side and two stood against the wall, drums, a bench
    B.box(M.yellow, W - 1, 1.1, 0.7, 0, H - 2.6, -2); B.box(M.yellow, 2, 1.2, 1.4, -6, H - 3.2, -2); B.pole(M.steel, 0.04, 0.04, [-6, H - 3.8, -2], [-6, 6.5, -2], 6); for (const x of [-13, 0, 13]) for (const z of [-7, 5]) { B.box(MAT.tube, 2.4, 0.08, 0.3, x, H - 1.6, z); if (z > 0) B.glow('tube', x, H - 4, z); }
    const tyre = (x, y, z, rx, ry) => { const g = new THREE.TorusGeometry(1.35, 0.62, 14, 30); g.scale(1, 1, 1.15); delete g.parameters; B.put(M.rubber, g, x, y, z, ry, rx); }; tyre(-14, 0.75, 6, Math.PI / 2, 0); tyre(-14, 2.1, 6, Math.PI / 2, 0); tyre(-18.6, 2.0, -4, 0.12, Math.PI / 2); tyre(-18.6, 2.0, -9, 0.12, Math.PI / 2); for (let k = 0; k < 6; k++) B.cyl(k % 2 ? M.red : M.yellow, 0.3, 0.3, 0.88, 17 - (k % 3) * 0.7, 0.55, -11 + (k > 2 ? 0.7 : 0), 14);
    const g = B.build(L), s = board('GOLIATH TRUCK SHOP', 16, 1.7, { back: '#23282b', ink: '#f2ead2', edge: '#e8a51e' }); s.position.set(0, H - 1.1, D / 2 + 0.22); g.add(s); return g;
  },
  tank(L) { const B = new Builder(); B.box(M.concrete, 12.5, 0.6, 12.5, 0, 0.0, 0); B.cyl(M.white, 5, 5, 7.5, 0, 4, 0, 36); B.cyl(M.white, 0.6, 5.1, 1.0, 0, 8.25, 0, 36); for (const y of [2.2, 4.4, 6.6]) B.cyl(M.steel, 5.04, 5.04, 0.08, 0, y, 0, 36); for (let k = 0; k < 24; k++) B.box(M.steel, 0.4, 0.04, 0.04, 0, 0.6 + k * 0.32, 5.2); for (const s of [-1, 1]) B.pole(M.steel, 0.03, 0.03, [s * 0.22, 0.4, 5.2], [s * 0.22, 8.8, 5.2], 6); B.pole(M.steel, 0.14, 0.14, [5, 0.8, 0], [8.5, 0.8, 0], 10); B.cyl(M.red, 0.22, 0.22, 0.06, 7, 1.2, 0, 12); return B.build(L); },
};
