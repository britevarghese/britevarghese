// What stands at Norbu La (world/maps/norbu.js): the tea house and the village's houses, their walls leaning in and their
// roofs flat with the winter's firewood stacked round the edge; the monastery in steps up its crag, white under a band of
// dark red, gold on its roofs; chortens; walls of carved stones; and prayer flags wherever there is wind, which is everywhere.
import * as THREE from 'three';
import { Builder, MAT, paint } from '../Builder.js';
import { photo } from '../Photos.js';

const M = {
  white: photo('plaster', { color: 0xe9e4d8, foot: 0.45, worn: 0.8, scale: 0.8 }), mud: photo('plaster', { gain: 1.1, color: 0xa88a68, foot: 0.5, worn: 0.7 }), red: photo('plaster', { color: 0x5e1d16, foot: 0, worn: 0.7 }), stone: photo('stone', { foot: 0.6 }),
  black: photo('plaster', { color: 0x2a2624, foot: 0, worn: 0.6 }), wood: photo('planks', { gain: 1.9, color: 0x9a6b48, lay: 'grain', foot: 0.2 }), dark: photo('planks', { gain: 1.4, color: 0x7a4a34, lay: 'grain', foot: 0.2 }),
  paintwork: photo('planks', { gain: 1.7, color: 0xb8442c, lay: 'grain', foot: 0, relief: 0.6 }), twig: photo('bark', { gain: 1.5, color: 0x8a5a42, lay: 'grain', foot: 0 }), tin: photo('sheet', { color: 0x7d8f98, foot: 0.4, worn: 0.8, rough: 0.7, metal: 0.4 }),
  roof: photo('concrete', { color: 0x9a8f80, foot: 0, worn: 1 }), bark: photo('bark', { gain: 1.3, lay: 'grain', color: 0xc0a890, foot: 0.3 }), deck: photo('boards', { gain: 1.6, color: 0xa88c70, foot: 0, worn: 0.8 }),
  gold: paint(0xd0a040, 0.3, 0.85), yellow: paint(0xd9a62e, 0.9, 0, THREE.DoubleSide), blue: paint(0x2f5f94, 0.8), green: paint(0x3b7357, 0.8), white2: paint(0xe8e6de, 0.9, 0, THREE.DoubleSide), slate: photo('stone', { foot: 0, scale: 2.2, color: 0xb0aca6 }), crimson: paint(0x8c2a20, 0.85),
};
const LEAN = 0.055;
/** A block of building about (x, z), its foot at y: walls that lean in, a red band under the roof if asked, its parapet of firewood. */
function block(B, wall, x, y, z, W, D, H, { band = 0, twigs = true, lean = LEAN } = {}) {
  const g = new THREE.BoxGeometry(W, H + 0.8, D, 4, 3, 4), p = g.attributes.position; delete g.parameters;
  for (let i = 0; i < p.count; i++) { const k = 1 - lean * (p.getY(i) / (H + 0.8) + 0.5) * H / 4; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  g.computeVertexNormals(); B.put(wall, g, x, y + H / 2 - 0.4, z);
  const k = 1 - lean * H / 4, w = W * k, d = D * k;
  if (band) { B.box(M.red, w + 0.1, band, d + 0.1, x, y + H - band / 2, z); B.box(M.white, w + 0.22, 0.12, d + 0.22, x, y + H - band - 0.05, z); }
  B.box(M.slate, w + 0.36, 0.1, d + 0.36, x, y + H + 0.05, z); B.box(M.roof, w + 0.05, 0.12, d + 0.05, x, y + H + 0.14, z);
  if (twigs) for (const [ax, az, l, t] of [[0, d / 2 - 0.12, w, 0], [0, -d / 2 + 0.12, w, 0], [w / 2 - 0.12, 0, d, 1], [-w / 2 + 0.12, 0, d, 1]]) {
    const n = Math.max(2, Math.round(l / 1.1)); for (let i = 0; i < n; i++) { const u = (i + 0.5) / n * l - l / 2, h = 0.3 + 0.08 * B.roll(i); B.box(M.twig, l / n + 0.02, h, 0.42, x + ax + (t ? 0 : u), y + H + 0.2 + h / 2, z + az + (t ? u : 0), t ? Math.PI / 2 : 0, 0, 0, 0.1 * B.roll(i + 3)); }
  }
  return { w, d, top: y + H, at: (yy) => (LEAN && lean ? lean * (yy / 4) / 2 : 0) };
}
/** A window as they are there: black round it, wider at the foot, a painted head of three stepped boards over it. x, y: its middle, on a wall that has leaned in by `back`. */
function eye(B, w, h, x, y, back = 0, bars = [2, 3]) {
  const g = new THREE.BoxGeometry(w + 0.42, h + 0.4, 0.05), p = g.attributes.position; delete g.parameters; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setX(i, p.getX(i) * 1.12); g.computeVertexNormals();
  B.put(M.black, g, x, y, -back + 0.01); B.on(0, 0, -back + 0.03, 0, () => B.window(w, h, x, y, { casing: M.dark, sash: M.dark, bars, sill: M.dark }));
  for (let k = 0; k < 3; k++) B.box([M.paintwork, M.dark, M.paintwork][k], w + 0.5 + 0.16 * k, 0.09, 0.14 + 0.09 * k, x, y + h / 2 + 0.24 + 0.1 * k, -back + 0.06 + 0.04 * k);
  B.box(M.slate, w + 1.1, 0.05, 0.46, x, y + h / 2 + 0.52, -back + 0.16);
}
/** The gilt thing at the corners of a roof: a ringed cylinder and its knob. */
function finial(B, x, y, z, s = 1) { B.cyl(M.gold, 0.16 * s, 0.2 * s, 0.75 * s, x, y + 0.38 * s, z, 12); for (const q of [0.12, 0.38, 0.64]) B.cyl(M.gold, 0.23 * s, 0.23 * s, 0.05 * s, x, y + q * s, z, 12); B.put(M.gold, new THREE.SphereGeometry(0.13 * s, 12, 8), x, y + 0.86 * s, z); B.cyl(M.gold, 0.005, 0.05 * s, 0.3 * s, x, y + 1.1 * s, z, 8); }

/** The five colours, in their order: sky, wind, fire, water, earth. */
const FIVE = [0x2b62a8, 0xe9e7df, 0xb5302a, 0x3a8a56, 0xe0b23a].map((c) => new THREE.Color(c)), WIND = { value: 0 };
/** The cloth of the flags, all of it in one wind. */
const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.95 });
cloth.onBeforeCompile = (sh) => {
  sh.uniforms.uWind = WIND;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 sway; uniform float uWind;')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
{ float gust = 0.55 + 0.45 * sin(uWind * 0.7 + sway.z * 0.05), t = uWind * 6.0 + sway.z; float a = sway.x * gust; transformed += vec3(sway.w, 0.0, sway.y) * a * (0.55 + 0.3 * sin(t) + 0.12 * sin(t * 2.3 + sway.x * 7.0)); transformed.y += a * a * 0.5; }`);
};
cloth.customProgramCacheKey = () => 'prayer cloth';
/** The wind over every string of flags, on by dt s (render/Landmarks.js update). */
export const blow = (dt) => { WIND.value = (WIND.value + dt) % 10000; };

/** Strings of flags between points a and b ([x, y, z] each), sagging, `n` strings side by side. */
function strings(a, b, n = 1, size = 0.36) {
  const P = [], N = [], C = [], S = [], I = [], L = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, ux = (b[0] - a[0]) / L, uz = (b[2] - a[2]) / L;
  for (let q = 0; q < n; q++) {
    const sag = 0.06 * L + 0.5 * q, off = (q - (n - 1) / 2) * 0.5, m = Math.floor(L / (size * 1.12)), at = (t) => [a[0] + (b[0] - a[0]) * t - uz * off, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t) - 0.35 * q, a[2] + (b[2] - a[2]) * t + ux * off];
    for (let i = 0; i < m; i++) {
      const p0 = at((i + 0.05) / m), p1 = at((i + 0.94) / m), c = FIVE[(i + q) % 5], fade = 0.72 + 0.28 * Math.abs(Math.sin(i * 7.3 + q)), base = P.length / 3, ph = i * 0.9 + q * 2;
      for (let r = 0; r < 3; r++) for (const p of [p0, p1]) { P.push(p[0], p[1] - size * 1.1 * r / 2, p[2]); N.push(-uz, 0, ux); C.push(c.r * fade, c.g * fade, c.b * fade); S.push(size * r / 2 * 1.5, ux, ph, -uz); }
      for (let r = 0; r < 2; r++) { const k = base + r * 2; I.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    }
    // (its cord)
    for (let i = 0; i < 24; i++) { const p0 = at(i / 24), p1 = at((i + 1) / 24), base = P.length / 3; for (const [p, d] of [[p0, 0.012], [p0, -0.012], [p1, 0.012], [p1, -0.012]]) { P.push(p[0], p[1] + d, p[2]); N.push(-uz, 0, ux); C.push(0.25, 0.22, 0.18); S.push(0, 0, 0, 0); } I.push(base, base + 1, base + 2, base + 2, base + 1, base + 3); }
  }
  const g = new THREE.BufferGeometry(); for (const [k, d, s] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['sway', S, 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(d, s)); g.setIndex(I);
  const m = new THREE.Mesh(g, cloth); m.castShadow = true; m.receiveShadow = true; m.name = 'prayer flags'; return m;
}
/** A tall flag on its pole: a long narrow cloth down one side of it. */
function banner(B, x, y, z, h, colour) { B.pole(M.bark, 0.05, 0.035, [x, y, z], [x, y + h, z], 7); const g = new THREE.PlaneGeometry(0.42, h * 0.72, 1, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.07 * Math.sin(p.getY(i) * 2.4) * (p.getX(i) + 0.21) * 2); delete g.parameters; B.put(colour, g, x + 0.25, y + h * 0.6, z); }

export const HIMAL_BUILD = {
  teahouse(L) {
    const B = new Builder();
    B.box(M.stone, 11, 1.1, 8.8, 0, -0.32, 0);
    const a = block(B, M.white, 0, 0.2, 0, 10.4, 8, 5.7, { band: 0.55 }), s = (y) => 4 - a.d / 2 > 0 ? (4 - a.d / 2) * y / 5.7 : 0;
    B.on(0, 0.2, 4, 0, () => {
      B.on(0, 0, -s(1.2), 0, () => { B.door(1.25, 2.15, 0, 0.02, { leaf: M.dark, casing: M.paintwork, step: M.slate }); for (let k = 0; k < 3; k++) B.box([M.paintwork, M.dark, M.paintwork][k], 1.8 + 0.2 * k, 0.1, 0.16 + 0.09 * k, 0, 2.36 + 0.11 * k, 0.06 + 0.04 * k); });
      for (const x of [-3.5, 3.5]) eye(B, 1.5, 1.15, x, 1.5, s(1.5)); for (const x of [-3.4, 0, 3.4]) eye(B, x ? 1.3 : 1.9, 1.15, x, 4.0, s(4.0), x ? [2, 3] : [4, 3]);
      for (const x of [-1.05, 1.05]) B.lantern(x, 2.1, -s(2));
    });
    for (const q of [-1, 1]) B.on(q * 5.2, 0.2, 0, q * Math.PI / 2, () => { for (const x of [-2, 2]) { eye(B, 0.9, 1.0, x, 1.5, 0.07); eye(B, 0.9, 1.0, x, 4.0, 0.2); } });
    B.on(0, 0.2, -4, Math.PI, () => { for (const x of [-3, 0, 3]) eye(B, 0.8, 0.9, x, 4.0, 0.2); });
    // the awning over its yard: painted posts with their brackets, a beam, a tin roof with stones on it against the wind; benches and a table under it
    for (const x of [-4.6, -1.7, 1.7, 4.6]) { B.box(M.paintwork, 0.2, 2.5, 0.2, x, 1.25, 7.1); B.box(M.dark, 0.9, 0.14, 0.24, x, 2.5, 7.1); B.box(M.paintwork, 0.55, 0.12, 0.22, x, 2.38, 7.1); B.box(M.slate, 0.4, 0.25, 0.4, x, 0.1, 7.1); }
    B.box(M.dark, 9.8, 0.2, 0.22, 0, 2.67, 7.1); for (let x = -4.7; x <= 4.71; x += 0.94) B.pole(M.bark, 0.05, 0.045, [x, 3.02, 3.8], [x, 2.76, 7.5], 7); B.slope(M.tin, 10, 0.03, 0, 3.1, 3.8, 2.83, 7.65);
    for (let i = 0; i < 9; i++) { const g = new THREE.DodecahedronGeometry(0.13 + 0.04 * B.roll(i), 0); g.scale(1, 0.6, 1); delete g.parameters; B.put(M.stone, g, -4.4 + i * 1.1, 2.99, 5.3 + 1.3 * B.roll(i + 9)); }
    B.box(M.slate, 10.6, 0.12, 3.9, 0, 0.02, 5.9);
    for (const x of [-3.2, 3.2]) { B.box(M.deck, 1.9, 0.06, 0.7, x, 0.78, 5.7); for (const u of [-0.8, 0.8]) for (const v of [-0.25, 0.25]) B.box(M.dark, 0.07, 0.72, 0.07, x + u, 0.42, 5.7 + v); for (const v of [-0.85, 0.85]) { B.box(M.deck, 1.9, 0.05, 0.3, x, 0.48, 5.7 + v); for (const u of [-0.75, 0.75]) B.box(M.dark, 0.06, 0.42, 0.24, x + u, 0.26, 5.7 + v); }
      B.cyl(MAT.steel, 0.11, 0.13, 0.2, x + 0.3, 0.91, 5.75, 12); B.pole(MAT.steel, 0.02, 0.012, [x + 0.41, 0.9, 5.75], [x + 0.52, 1.02, 5.75], 6); for (const [u, v] of [[-0.5, -0.12], [-0.2, 0.18], [0.65, -0.1]]) B.cyl(M.white2, 0.035, 0.028, 0.07, x + u, 0.85, 5.7 + v, 8); }
    // the stove by the door, its kettle; sacks; cylinders are the yard's (world/Yards.js)
    B.box(M.mud, 1.0, 0.75, 0.6, -1.9, 0.45, 4.5); B.cyl(MAT.iron, 0.2, 0.22, 0.05, -1.9, 0.85, 4.5, 14); B.cyl(MAT.steel, 0.17, 0.2, 0.26, -1.9, 1.0, 4.5, 14); B.cyl(MAT.iron, 0.05, 0.05, 2.6, -2.25, 2.0, 4.2, 8);
    for (const x of [-4.4, 4.4]) for (const z of [-3.3, 3.3]) banner(B, x, 6.1, z, 2.6, [M.white2, M.crimson, M.yellow, M.green][(x > 0 ? 1 : 0) + (z > 0 ? 2 : 0)]);
    const g = B.build(L); g.add(strings([-4.4, 8.5, 3.3], [4.4, 8.5, 3.3], 1), strings([-4.4, 8.5, -3.3], [-4.4, 8.5, 3.3], 1), strings([4.4, 8.5, -3.3], [4.4, 8.5, 3.3], 1));
    const c = document.createElement('canvas'); c.width = 1024; c.height = 180; const x = c.getContext('2d'); x.fillStyle = '#7a1f18'; x.fillRect(0, 0, 1024, 180); x.strokeStyle = '#d9a23a'; x.lineWidth = 9; x.strokeRect(12, 12, 1000, 156); x.fillStyle = '#f3d79a'; x.font = 'bold 84px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; const fit = Math.min(1, 930 / x.measureText(L.sign || 'TEA HOUSE').width); x.font = `bold ${Math.floor(84 * fit)}px Georgia, serif`; x.fillText(L.sign || 'TEA HOUSE', 512, 95);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const sign = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.84, 0.06), new THREE.MeshStandardMaterial({ map: t, roughness: 0.75 })); sign.position.set(0, 3.36, 7.35); sign.castShadow = true; g.add(sign);
    return g;
  },
  // a house of the village: beasts below, people above, hay and dung-cakes drying on the roof
  himalhouse(L) {
    const B = new Builder(), k = Math.abs(Math.round(L.x * 7 + L.z)), wall = k % 3 === 0 ? M.mud : M.white, W = 6.4 + (k % 4) * 0.25, D = 5.2;
    B.box(M.stone, W + 0.5, 1.0, D + 0.5, 0, -0.3, 0); const a = block(B, wall, 0, 0.1, 0, W, D, 4.6), s = (y) => (D - a.d) / 2 * y / 4.6;
    B.on(0, 0.1, D / 2, 0, () => { B.on(0, 0, -s(1), 0, () => B.door(1.0, 1.9, -1.5, 0.02, { leaf: M.dark, casing: M.dark, step: M.slate })); eye(B, 0.7, 0.55, 1.4, 1.45, s(1.4), [2, 2]); eye(B, 1.5, 1.05, -1.4, 3.35, s(3.3), [3, 3]); eye(B, 1.1, 1.05, 1.5, 3.35, s(3.3)); });
    for (const q of [-1, 1]) B.on(q * W / 2, 0.1, 0, q * Math.PI / 2, () => eye(B, 0.8, 0.8, 0.4, 3.3, 0.17));
    for (let i = 0; i < 5; i++) { const g = new THREE.IcosahedronGeometry(0.5, 1); g.scale(1.1 + 0.2 * B.roll(i), 0.6, 0.9); delete g.parameters; B.put(M.yellow, g, -W / 2 + 1.1 + 0.9 * i * 0.8, 5.05, -1.4 + 0.3 * B.roll(i + 5), i); }
    B.pole(M.bark, 0.05, 0.045, [W / 2 + 0.7, 0, 1.2], [W / 2 - 0.2, 5.3, 1.2], 7); B.pole(M.bark, 0.05, 0.045, [W / 2 + 0.7, 0, 0.75], [W / 2 - 0.2, 5.3, 0.75], 7); for (let i = 1; i < 14; i++) { const t = i / 14; B.pole(M.bark, 0.022, 0.022, [W / 2 + 0.7 - 0.9 * t, 5.3 * t, 1.24], [W / 2 + 0.7 - 0.9 * t, 5.3 * t, 0.71], 5); }
    banner(B, -W / 2 + 0.7, 4.9, 1.8, 2.3, k % 2 ? M.white2 : M.crimson);
    return B.build(L);
  },
  // the monastery: halls stepped up the crag, each with its band of red; the great hall in the middle, gold on it
  gompa(L) {
    const B = new Builder();
    B.box(M.stone, 40, 5, 30, 0, -2.35, 0); B.box(M.slate, 40.4, 0.16, 30.4, 0, 0.2, 0);
    // [x, z, w, d, its foot, h, rows of windows on its front, how many]
    const HALLS = [[0, -5, 15, 11, 0.2, 12.5, 3, 4], [-12.2, -4, 9.5, 10, 0.2, 8.6, 2, 3], [12.4, -5, 9.6, 9, 0.2, 9.8, 2, 3], [-13, 7, 8, 7, 0.2, 5.6, 1, 2], [13.2, 6.2, 8, 8.2, 0.2, 5.8, 1, 2], [0, -8, 8.4, 6.5, 12.9, 4.6, 1, 3]];
    HALLS.forEach(([x, z, w, d, y, h, rows, n], i) => {
      const a = block(B, M.white, x, y, z, w, d, h, { band: i === 0 ? 1.3 : i === 5 ? 1.1 : 0.8, lean: 0.04 }), s = (q, full) => (full - (full === d ? a.d : a.w)) / 2 * q / h;
      B.on(x, y, z + d / 2, 0, () => { for (let r = 0; r < rows; r++) { const q = h - (i === 0 ? 2.7 : 2.1) - r * 3.1; if (q < 1.2) continue; for (let k = 0; k < n; k++) { const u = (k - (n - 1) / 2) * (w - 1.8) / n; if (i === 0 && r === rows - 1 && Math.abs(u) < 2.4) continue; eye(B, 1.15, 1.35, u, q, s(q, d), [2, 3]); } } });
      for (const q2 of [-1, 1]) B.on(x + q2 * w / 2, y, z, q2 * Math.PI / 2, () => { for (let r = 0; r < rows; r++) { const q = h - (i === 0 ? 2.7 : 2.1) - r * 3.1; if (q > 1.2) for (const u of [-d / 4, d / 4]) eye(B, 1.0, 1.25, u, q, s(q, w), [2, 3]); } });
      for (const u of [-1, 1]) for (const v of [-1, 1]) finial(B, x + u * (a.w / 2 - 0.4), y + h + 0.2, z + v * (a.d / 2 - 0.4), i === 0 || i === 5 ? 1.5 : 1);
    });
    // the great hall's porch: red pillars, brackets, a yellow cloth over the door; its steps
    for (const x of [-3, -1, 1, 3]) { B.cyl(M.paintwork, 0.2, 0.25, 3.3, x, 1.9, 2.6, 12); B.box(M.blue, 1.0, 0.2, 0.4, x, 3.62, 2.6); B.box(M.gold, 0.6, 0.12, 0.36, x, 3.46, 2.6); }
    B.box(M.paintwork, 8, 0.36, 0.5, 0, 3.92, 2.6); B.box(M.slate, 8.8, 0.14, 3.2, 0, 4.2, 1.6); B.box(M.red, 8.4, 0.5, 2.8, 0, 4.5, 1.5); B.box(M.yellow, 7.6, 0.7, 0.03, 0, 3.5, 2.86); for (let k = 0; k < 9; k++) B.box(M.crimson, 0.1, 0.7, 0.04, -3.6 + k * 0.9, 3.5, 2.87);
    B.on(0, 0.3, 0.5, 0, () => B.door(1.9, 2.7, 0, 0, { leaf: M.crimson, casing: M.gold, light: false })); for (let k = 0; k < 5; k++) B.box(M.slate, 8 - k * 0.7, 0.2, 0.45, 0, 0.3 - k * 0.0 + (4 - k) * 0.0, 3.6 + k * 0.45);
    // two gold deer and the wheel between them
    B.put(M.gold, new THREE.TorusGeometry(0.55, 0.07, 8, 28), 0, 13.6, 0.1); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; B.pole(M.gold, 0.03, 0.03, [0, 13.6, 0.1], [Math.cos(a) * 0.52, 13.6 + Math.sin(a) * 0.52, 0.1], 5); } for (const q of [-1, 1]) { B.pole(M.gold, 0.2, 0.17, [q * 1.0, 13.25, 0.1], [q * 1.7, 13.2, 0.1], 10); B.pole(M.gold, 0.09, 0.07, [q * 1.02, 13.3, 0.1], [q * 0.85, 13.8, 0.1], 8); B.pole(M.gold, 0.1, 0.05, [q * 0.92, 13.85, 0.1], [q * 0.66, 13.8, 0.1], 8); for (const u of [1.05, 1.65]) B.pole(M.gold, 0.04, 0.03, [q * u, 13.2, 0.1], [q * u, 12.85, 0.1], 6); }
    // the yard's wall, and the pole in the middle of it
    for (const [x, z, w, d] of [[-9.6, 13.6, 14, 0.6], [9.6, 13.6, 14, 0.6]]) { B.box(M.white, w, 1.7, d, x, 1.0, z); B.box(M.red, w + 0.1, 0.25, d + 0.1, x, 1.95, z); B.box(M.slate, w + 0.4, 0.08, d + 0.4, x, 2.12, z); }
    B.pole(M.bark, 0.14, 0.08, [0, 0, 9], [0, 12, 9], 10); const cl = new THREE.PlaneGeometry(0.9, 9, 1, 12), p = cl.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.16 * Math.sin(p.getY(i) * 1.7) * (p.getX(i) + 0.45)); delete cl.parameters; B.put(M.white2, cl, 0.55, 7, 9); finial(B, 0, 12, 9, 0.8);
    for (const x of [-3.4, 3.4]) B.lantern && B.on(x, 0.3, 0.55, 0, () => B.lantern(0, 2.3));
    const g = B.build(L); for (const [a, b] of [[[0, 11.8, 9], [-17, 5.6, 4]], [[0, 11.8, 9], [17, 5.8, 3]], [[0, 11.8, 9], [-7, 12.6, 0]], [[0, 11.8, 9], [7, 12.6, 0]], [[-4, 17.6, -5], [-16.5, 8.7, 0.5]], [[4, 17.6, -5], [16.8, 9.8, -1]]]) g.add(strings(a, b, 1, 0.42));
    return g;
  },
  // a chorten: steps, the dome, the square, thirteen rings, a moon and a sun
  chorten(L) {
    const B = new Builder(); [[3.4, 0.5], [2.8, 0.45], [2.3, 0.4], [1.9, 0.35], [1.6, 0.3]].reduce((y, [w, h], i) => { B.box(i === 1 ? M.red : M.white, w, h + 0.3, w, 0, y + h / 2 - 0.15, 0); B.box(M.slate, w + 0.16, 0.06, w + 0.16, 0, y + h + 0.03, 0); return y + h + 0.06; }, 0);
    const g = new THREE.LatheGeometry([[0, 0], [0.62, 0], [0.72, 0.5], [0.8, 0.9], [0.74, 1.15], [0.5, 1.32], [0, 1.36]].map(([a, b]) => new THREE.Vector2(a, b)), 22); delete g.parameters; B.put(M.white, g, 0, 2.28, 0);
    B.box(M.white, 0.62, 0.4, 0.62, 0, 3.8, 0); B.box(M.slate, 0.8, 0.07, 0.8, 0, 4.03, 0); for (let k = 0; k < 13; k++) B.cyl(k % 2 ? M.crimson : M.gold, 0.25 - k * 0.013, 0.26 - k * 0.013, 0.09, 0, 4.12 + k * 0.095, 0, 14); B.cyl(M.gold, 0.32, 0.22, 0.08, 0, 5.4, 0, 14); B.put(M.gold, new THREE.SphereGeometry(0.11, 10, 8), 0, 5.6, 0);
    return B.build(L);
  },
  // a long low wall of stones, each with the same prayer cut in it
  mani(L) {
    const B = new Builder(), n = 9; B.box(M.stone, n * 0.9, 1.5, 1.7, 0, 0.35, 0);
    for (let i = 0; i < 46; i++) { const g = new THREE.BoxGeometry(0.5 + 0.2 * B.roll(i), 0.09, 0.4 + 0.12 * B.roll(i + 50)); B.put(M.slate, g, -3.9 + 7.8 * ((i * 0.618) % 1), 1.15 + 0.06 * (i % 3), 0.62 * B.roll(i + 99), B.roll(i + 7), 0.05 * B.roll(i + 3), 0.05 * B.roll(i + 4), 0.2 * B.roll(i + 1)); }
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) B.box(M.slate, 0.62, 0.7 + 0.12 * B.roll(i), 0.07, -3.3 + i * 1.1, 0.75, s * 0.9, 0.06 * B.roll(i), -s * 0.2, 0, 0.16 * B.roll(i + 20));
    return B.build(L);
  },
  // flags from one pole to another (L.to: where the other stands), three strings of them
  prayers(L, world) {
    const B = new Builder(), y1 = (world.terrain ? world.terrain(L.to[0], L.to[1]) : world.height(L.to[0], L.to[1])) - L.y, b = [L.to[0] - L.x, y1, L.to[1] - L.z], H = 5.2;
    for (const [x, y, z] of [[0, 0, 0], b]) { B.pole(M.bark, 0.07, 0.045, [x, y - 0.4, z], [x, y + H, z], 8); for (let k = 0; k < 7; k++) { const g = new THREE.DodecahedronGeometry(0.24 + 0.07 * B.roll(k), 0); delete g.parameters; B.put(M.stone, g, x + 0.34 * Math.cos(k * 0.9), y + 0.08, z + 0.34 * Math.sin(k * 0.9)); } }
    const g = B.build({ ...L, yaw: 0 }); g.add(strings([0, H - 0.1, 0], [b[0], b[1] + H - 0.1, b[2]], 3)); return g;
  },
};
/** What this country puts up for the usual buildings. */
export const HIMAL_FOR = { station: 'teahouse', cabin: 'himalhouse' };
