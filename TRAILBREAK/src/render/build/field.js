// What people put up where nobody stays: a field station of white cabins on legs with its aerials and its dome, steel
// containers cut about into huts, a shed of sheet on a steel frame, a box that listens to the ground (world/maps/cinder.js,
// goliath.js).
import * as THREE from 'three';
import { Builder, MAT, paint } from '../Builder.js';
import { photo } from '../Photos.js';

const sheet = (color, o = {}) => photo('sheet', { color, foot: 0.45, worn: 0.75, rough: 0.7, metal: 0.25, ...o });
const M = {
  white: sheet(0xd6d8d4), roof: sheet(0x8e9698, { foot: 0 }), grey: sheet(0x7b8285), orange: sheet(0xb4531e), blue: sheet(0x2f5a80), green: sheet(0x4d6a4a), rust: sheet(0x8a5a40), yellow: sheet(0xc09024), frame: paint(0x5d6367, 0.55, 0.6), dark: paint(0x1c1f22, 0.7, 0.2), hazard: paint(0xd8a41c, 0.75), black: paint(0x181818, 0.9), red: paint(0xb1301f, 0.7), pale: paint(0xe4e6e2, 0.6), panel: paint(0x11203c, 0.25, 0.4), dome: paint(0xd2682a, 0.75), deck: photo('boards', { gain: 1.6, color: 0xa39a8c, foot: 0, worn: 0.9 }), concrete: photo('concrete', { color: 0x8f8b82, foot: 0.6, worn: 0.8 }), dish: paint(0xdcdedc, 0.5, 0.1, THREE.DoubleSide),
};
/** A sign, its words in white on dark (or as given), w x h m. */
export function board(text, w, h, { back = '#1d2a33', ink = '#eef2f0', edge = '#e07b2c' } = {}) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w); const x = c.getContext('2d'); x.fillStyle = back; x.fillRect(0, 0, c.width, c.height); x.fillStyle = edge; x.fillRect(0, c.height * 0.88, c.width, c.height * 0.12);
  let px = Math.floor(c.height * 0.52); x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `bold ${px}px Arial, sans-serif`; px = Math.floor(px * Math.min(1, 940 / x.measureText(text).width)); x.font = `bold ${px}px Arial, sans-serif`; x.fillText(text, 512, c.height * 0.45);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 })); m.castShadow = true; return m;
}
/** A steel box about (x, z) with its floor at y: corrugated sides, corner posts, rails; w along x. */
function steelBox(B, m, x, y, z, w, d, h, { ribs = true, roof = m } = {}) {
  B.box(m, w - 0.12, h - 0.16, d - 0.12, x, y + h / 2, z); B.box(roof, w - 0.06, 0.05, d - 0.06, x, y + h - 0.03, z);
  for (const s of [-1, 1]) for (const q of [-1, 1]) B.box(M.frame, 0.15, h, 0.15, x + s * (w / 2 - 0.075), y + h / 2, z + q * (d / 2 - 0.075));
  for (const q of [-1, 1]) for (const k of [0.08, h - 0.08]) { B.box(M.frame, w - 0.3, 0.14, 0.09, x, y + k, z + q * (d / 2 - 0.045)); B.box(M.frame, 0.09, 0.14, d - 0.3, x + q * (w / 2 - 0.045), y + k, z); }
  if (ribs) for (const q of [-1, 1]) { const n = Math.round(w / 0.28); for (let i = 1; i < n; i++) B.box(m, 0.13, h - 0.3, 0.05, x - w / 2 + w * i / n, y + h / 2, z + q * (d / 2 - 0.05)); const k = Math.round(d / 0.28); for (let i = 1; i < k; i++) B.box(m, 0.05, h - 0.3, 0.13, x + q * (w / 2 - 0.05), y + h / 2, z - d / 2 + d * i / k); }
}
/** Steel steps up to (x, y, z) from the front, w wide. */
function steps(B, x, y, z, w) { const n = Math.max(2, Math.round(y / 0.2)); for (let i = 0; i < n; i++) B.box(M.deck, w, 0.05, 0.3, x, y - (i + 1) * y / n + 0.03, z + 0.15 + i * 0.28); for (const s of [-1, 1]) { B.beam(M.frame, 0.06, 0.16, [x + s * w / 2, y, z], [x + s * w / 2, 0, z + n * 0.28]); B.pole(M.frame, 0.02, 0.02, [x + s * w / 2, y + 0.95, z], [x + s * w / 2, 0.95, z + n * 0.28], 6); for (const t of [0.05, 0.95]) B.pole(M.frame, 0.02, 0.02, [x + s * w / 2, y * (1 - t), z + n * 0.28 * t], [x + s * w / 2, y * (1 - t) + 0.95, z + n * 0.28 * t], 6); } }
function aerial(B, x, y, z, h) { B.pole(M.frame, 0.03, 0.015, [x, y, z], [x, y + h, z], 6); for (let k = 0; k < 5; k++) B.pole(MAT.steel, 0.006, 0.006, [x - 0.5 + k * 0.03, y + h - 0.15 - k * 0.16, z], [x + 0.5 - k * 0.03, y + h - 0.15 - k * 0.16, z], 4); }

export const FIELD_BUILD = {
  fieldstation(L) {
    const B = new Builder(), F = 0.75;
    for (const x of [-4.8, -1.6, 1.6, 4.8]) for (const z of [-3.8, -0.4, 3.0]) { B.box(M.concrete, 0.6, 0.3, 0.6, x, 0.05, z); B.box(M.frame, 0.16, F, 0.16, x, F / 2, z); }
    steelBox(B, M.white, 0, F, -2.1, 10.2, 3.4, 2.8, { roof: M.roof }); steelBox(B, M.white, 0, F, 1.3, 10.2, 3.4, 2.8, { roof: M.roof }); steelBox(B, M.orange, -2.1, F + 2.8, -2.1, 6, 3.2, 2.6, { roof: M.roof });
    B.on(0, F, 3.02, 0, () => { B.door(1.0, 2.05, 0, 0.1, { leaf: M.grey, casing: M.frame }); for (const x of [-3.6, -1.9, 1.9, 3.6]) B.window(1.1, 0.85, x, 1.55, { casing: M.frame, sash: M.frame, bars: [2, 1], sill: M.frame }); B.lantern(1.0, 2.2); });
    B.on(-2.1, F + 2.8, -0.48, 0, () => { for (const x of [-1.8, 0, 1.8]) B.window(1.3, 0.9, x, 1.45, { casing: M.frame, sash: M.frame, bars: [2, 1], sill: M.frame }); });
    for (const s of [-1, 1]) B.on(s * 5.12, F, -0.4, s * Math.PI / 2, () => { for (const x of [-1.7, 1.7]) B.window(1.0, 0.8, x, 1.55, { casing: M.frame, sash: M.frame, bars: [2, 1], sill: M.frame }); });
    // a deck before it, its rail; the steps
    B.box(M.deck, 10.2, 0.08, 1.7, 0, F, 3.9); B.box(M.frame, 10.2, 0.14, 0.1, 0, F - 0.1, 4.72); for (const x of [-5, -2.6, 2.6, 5]) B.box(M.frame, 0.1, F, 0.1, x, F / 2, 4.65); for (const [a, b] of [[-5.05, -0.75], [0.75, 5.05]]) { for (const k of [0.5, 1.0]) B.pole(M.frame, 0.022, 0.022, [a, F + k, 4.68], [b, F + k, 4.68], 6); for (let x = a; x <= b + 0.01; x += (b - a) / 3) B.pole(M.frame, 0.024, 0.024, [x, F, 4.68], [x, F + 1.0, 4.68], 6); } steps(B, 0, F, 4.75, 1.3);
    B.slope(M.roof, 10.4, 0.03, 0, F + 2.95, 3.0, F + 2.62, 5.0); for (const x of [-5, 0.9, 5]) B.box(M.frame, 0.07, 2.62, 0.07, x, F + 1.31, 4.68);
    // the roof's: panels, a dish, aerials, a rack of boxes
    for (let k = 0; k < 4; k++) { B.box(M.panel, 1.5, 0.04, 1.0, 1.9 + k * 0.0 + (k % 2) * 1.6, F + 3.15, -2.9 + (k >> 1) * 1.2, 0, 0.42); B.box(M.frame, 1.54, 0.03, 1.04, 1.9 + (k % 2) * 1.6, F + 3.13, -2.9 + (k >> 1) * 1.2, 0, 0.42); }
    const g0 = new THREE.SphereGeometry(0.95, 20, 8, 0, Math.PI * 2, 0, 0.85); g0.rotateX(Math.PI); delete g0.parameters; B.put(M.dish, g0, 3.9, F + 4.9, 0.9, 0.5, -0.9); B.pole(M.frame, 0.06, 0.06, [3.9, F + 2.8, 0.9], [3.9, F + 4.0, 0.9], 8); aerial(B, -4.7, F + 5.4, -3.2, 4.2); aerial(B, 0.5, F + 5.4, -3.2, 2.8); B.pole(M.frame, 0.045, 0.03, [-4.7, F + 5.4, -1.0], [-4.7, F + 9.4, -1.0], 7); B.box(M.red, 0.16, 0.2, 0.16, -4.7, F + 9.5, -1.0);
    // the dome by its side: an instrument in it that nobody but them can read
    const d = new THREE.IcosahedronGeometry(1.9, 2); d.scale(1, 0.95, 1); delete d.parameters; B.put(M.dome, d, 7.6, 0.6, -2.4); B.on(7.6, 0, -0.62, 0, () => B.box(M.grey, 0.8, 1.5, 0.12, 0, 0.75, 0.06));
    for (const [x, z, c] of [[-6.1, 1.6, M.blue], [-6.1, 2.35, M.blue], [-6.15, 0.8, M.red]]) { B.cyl(c, 0.29, 0.29, 0.86, x, 0.45, z, 16); for (const y of [0.17, 0.45, 0.73]) B.cyl(c, 0.305, 0.305, 0.03, x, y, z, 16); }
    const g = B.build(L), s = board(L.sign || 'FIELD STATION', 5.4, 0.7); s.position.set(0, F + 3.2, 4.95); g.add(s); return g;
  },
  container(L) {
    const k = Math.abs(Math.round(L.x * 3 + L.z)), c = [M.blue, M.orange, M.green, M.rust, M.white, M.yellow][k % 6], B = new Builder();
    for (const x of [-2.6, 2.6]) B.box(M.concrete, 0.5, 0.36, 2.5, x, 0.08, 0); steelBox(B, c, 0, 0.26, 0, 6.06, 2.44, 2.6);
    B.on(0, 0.26, 1.2, 0, () => { B.door(0.9, 1.95, -1.4, 0.1, { leaf: M.grey, casing: M.frame, light: false }); B.window(1.4, 0.85, 1.1, 1.5, { casing: M.frame, sash: M.frame, bars: [2, 1], sill: M.frame }); B.lantern(-0.6, 2.1); });
    B.on(3.02, 0.26, 0, Math.PI / 2, () => { for (const s of [-1, 1]) { B.box(c, 1.12, 2.3, 0.06, s * 0.58, 1.3, 0.02); for (const q of [0.25, 0.8]) B.pole(M.frame, 0.02, 0.02, [s * q, 0.15, 0.08], [s * q, 2.45, 0.08], 6); } });
    B.box(M.deck, 1.5, 0.08, 0.9, -1.4, 0.24, 1.75); B.box(M.deck, 1.2, 0.06, 0.4, -1.4, 0.1, 2.35); B.slope(M.roof, 6.2, 0.03, 0, 3.2, -1.3, 2.98, 2.5); for (const x of [-2.9, 2.9]) B.box(M.frame, 0.07, 2.95, 0.07, x, 1.48, 2.35);
    B.box(M.white, 0.8, 0.55, 0.32, 1.1, 2.55, -1.36); B.pole(M.frame, 0.03, 0.03, [2.6, 2.8, -0.8], [2.6, 5.4, -0.8], 6);
    return B.build(L);
  },
  fieldgarage(L) {
    const B = new Builder(), W = 7, D = 6, H = 3.7;
    B.box(M.concrete, W + 0.6, 0.2, D + 1.2, 0, 0.0, 0.3);
    for (const x of [-W / 2, 0, W / 2]) for (const z of [-D / 2, D / 2]) { if (x === 0 && z > 0) continue; B.box(M.frame, 0.18, H, 0.18, x, H / 2, z); }
    for (const z of [-D / 2, 0, D / 2]) { B.beam(M.frame, 0.14, 0.24, [-W / 2, H, z], [0, H + 0.9, z]); B.beam(M.frame, 0.14, 0.24, [0, H + 0.9, z], [W / 2, H, z]); }
    B.box(M.grey, W, H - 0.3, 0.05, 0, H / 2, -D / 2 - 0.08); for (const s of [-1, 1]) B.box(M.grey, 0.05, H - 0.3, D, s * (W / 2 + 0.08), H / 2, 0);
    for (const s of [-1, 1]) { const g = new THREE.BoxGeometry(W / 2 + 0.55, 0.04, D + 1.1); B.put(M.roof, g, s * (W / 4 + 0.1), H + 0.52, 0, 0, 0, -s * Math.atan2(0.9, W / 2)); }
    for (const x of [-1.8, 1.8]) { B.box(MAT.tube, 1.3, 0.05, 0.12, x, H - 0.1, 0.4); B.glow('tube', x, H - 0.3, 0.4); }
    B.box(M.deck, 3.4, 0.07, 0.7, -1.4, 0.95, -D / 2 + 0.5); for (const x of [-3, 0.2]) for (const z of [-0.25, 0.25]) B.box(M.frame, 0.07, 0.9, 0.07, x, 0.5, -D / 2 + 0.5 + z); B.box(M.red, 0.8, 1.0, 0.5, 2.6, 0.6, -D / 2 + 0.45); for (let k = 0; k < 4; k++) B.box(M.dark, 0.72, 0.02, 0.02, 2.6, 0.3 + k * 0.22, -D / 2 + 0.71);
    B.box(M.hazard, W + 0.2, 0.22, 0.06, 0, H - 0.05, D / 2 + 0.12); for (let k = 0; k < 13; k++) B.box(M.black, 0.26, 0.23, 0.062, -W / 2 + 0.3 + k * 0.54, H - 0.05, D / 2 + 0.122, 0, 0, 0.5);
    return B.build(L);
  },
  // a box that listens to the ground: its pad, the panel that feeds it, the aerial that tells the station
  seismo(L) {
    const B = new Builder(); B.box(M.concrete, 1.5, 0.3, 1.1, 0, 0.05, 0); B.box(M.pale, 0.75, 0.55, 0.5, -0.25, 0.45, 0); B.box(M.dome, 0.77, 0.12, 0.52, -0.25, 0.68, 0); B.pole(M.frame, 0.035, 0.03, [0.5, 0.15, 0], [0.5, 2.5, 0], 7); B.box(M.panel, 0.9, 0.03, 0.62, 0.5, 1.75, 0.18, 0, 0.75); B.box(M.frame, 0.94, 0.02, 0.66, 0.5, 1.74, 0.17, 0, 0.75); aerial(B, 0.5, 2.4, 0, 1.0);
    for (let k = 0; k < 4; k++) { const a = k * 1.57 + 0.78; B.pole(M.hazard, 0.03, 0.03, [Math.cos(a) * 1.6, -0.1, Math.sin(a) * 1.4], [Math.cos(a) * 1.6, 0.9, Math.sin(a) * 1.4], 6); const b = a + 1.57; B.wire(MAT.rubber, 0.008, [Math.cos(a) * 1.6, 0.8, Math.sin(a) * 1.4], [Math.cos(b) * 1.6, 0.8, Math.sin(b) * 1.4]); }
    return B.build(L);
  },
};
export const FIELD_FOR = { station: 'fieldstation', cabin: 'container', garage: 'fieldgarage' };
