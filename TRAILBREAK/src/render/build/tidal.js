// What stands at Slackwater (world/maps/slackwater.js), all of it above the highest tide or able to float: houses of split
// bamboo and thatch on legs, the landing's big one, a jetty, plank bridges, nets hung to dry, the board with the tide's
// times, and boats, which lie over on the mud when the water goes and come up again with it.
import * as THREE from 'three';
import { Builder, MAT, paint } from '../Builder.js';
import { photo } from '../Photos.js';
import { deckAt } from '../../world/Decks.js';

const M = {
  post: photo('bark', { gain: 1.25, lay: 'grain', color: 0xa89a88, foot: 0.7 }), plank: photo('boards', { gain: 1.7, color: 0xb0a08c, foot: 0, worn: 0.9 }), deck: photo('boards', { gain: 1.5, color: 0x9a8a76, foot: 0, worn: 1 }), wall: photo('planks', { gain: 1.9, color: 0xc0a474, lay: 'grain', foot: 0.1 }), wall2: photo('planks', { gain: 1.7, color: 0x7f9a92, lay: 'grain', foot: 0.1 }), wall3: photo('planks', { gain: 1.7, color: 0xb08a5c, lay: 'grain', foot: 0.1 }),
  thatch: photo('bark', { gain: 1.75, lay: 'grain', color: 0xcbb07c, foot: 0 }), thatchOld: photo('bark', { gain: 1.4, lay: 'grain', color: 0xa39274, foot: 0 }), tin: photo('sheet', { color: 0x93887c, foot: 0, worn: 1, rough: 0.75, metal: 0.35 }), dark: photo('planks', { gain: 1.3, color: 0x6a5140, lay: 'grain', foot: 0 }), rope: paint(0xa08a62, 0.95),
  hull: photo('planks', { gain: 1.5, color: 0x6f5a48, lay: 'grain', foot: 0 }), blue: paint(0x2f6f8f, 0.8), red: paint(0xa83a2a, 0.8), white: paint(0xe2ded2, 0.8), green: paint(0x3c7a5a, 0.8), yellow: paint(0xd0a030, 0.8), net: paint(0x4f7a78, 0.95, 0, THREE.DoubleSide), black: paint(0x1b1a18, 0.9),
};
/** A roof of thatch over w x d from y up: thick, its eaves uneven, its ridge bound down. */
function thatch(B, w, d, y, rise, { m = M.thatch, over = 0.6, x = 0, z = 0 } = {}) {
  const W = w + over * 2, half = d / 2 + over, L = Math.hypot(half, rise + 0.25), a = Math.atan2(rise + 0.25, half), n = Math.round(W / 0.5);
  for (const s of [-1, 1]) { for (let i = 0; i < n; i++) { const g = new THREE.BoxGeometry(W / n + 0.05, 0.16, L + 0.12 * B.roll(i)); B.put(m, g, x - W / 2 + (i + 0.5) * W / n, y + rise / 2 - 0.06 + 0.02 * B.roll(i + 3), z + s * half / 2, 0, s * a, 0, 0.16 * B.roll(i + 40)); } B.pole(M.post, 0.035, 0.035, [x - W / 2, y - 0.16, z + s * half * 0.97], [x + W / 2, y - 0.16, z + s * half * 0.97], 6); }
  B.box(m, W + 0.1, 0.16, 0.5, x, y + rise + 0.12, z); for (let i = 0; i <= 4; i++) for (const s of [-1, 1]) B.pole(M.post, 0.025, 0.02, [x - W / 2 + 0.3 + i * (W - 0.6) / 4, y + rise + 0.32, z - s * 0.12], [x - W / 2 + 0.3 + i * (W - 0.6) / 4, y + rise - 0.2, z + s * 0.62], 5);
}
/** A gable's end wall, h to its eaves, under a rise. */
function gable(B, m, w, h, rise, x, y, z, ry) { B.on(x, y, z, ry, () => { B.box(m, w, h, 0.07, 0, h / 2, 0); const g = new THREE.BufferGeometry(), q = w / 2; g.setAttribute('position', new THREE.Float32BufferAttribute([-q, h, 0.035, q, h, 0.035, 0, h + rise, 0.035, q, h, -0.035, -q, h, -0.035, 0, h + rise, -0.035], 3)); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 0.5, 0, 0, 1, 0, 0.5, 0.5], 2)); B.put(m, g, 0, 0, 0); }); }
/** Steps of round wood up to (x, y, z), out along +z. */
function ladder(B, x, y, z, w = 0.8, foot = 0) { const out = (y - foot) * 0.55; for (const s of [-1, 1]) B.pole(M.post, 0.05, 0.045, [x + s * w / 2, foot - 0.5, z + out * 1.1], [x + s * w / 2, y + 0.1, z], 7); const n = Math.round((y - foot) / 0.27); for (let i = 1; i <= n; i++) { const t = i / (n + 1); B.pole(M.post, 0.032, 0.032, [x - w / 2 - 0.06, foot + (y - foot) * t, z + out * (1 - t)], [x + w / 2 + 0.06, foot + (y - foot) * t, z + out * (1 - t)], 6); } }
/** The ground (or the bed) under a place of L's, in its own frame's height. */
const under = (world, L) => (x, z) => { const c = Math.cos(L.yaw || 0), s = Math.sin(L.yaw || 0), t = world.terrain ? world.terrain(L.x + x * c + z * s, L.z - x * s + z * c) : world.height(L.x + x * c + z * s, L.z - x * s + z * c); return t - L.y; };

let boardPic = null;
/** The tide board's face, drawn anew every little while: the curve of the tide, where it is now, when it turns. */
export function drawTide(tide, range) {
  if (!boardPic) return; const { x, t } = boardPic, W = 512, H = 320; x.fillStyle = '#20343c'; x.fillRect(0, 0, W, H); x.strokeStyle = '#e6dcc0'; x.lineWidth = 8; x.strokeRect(8, 8, W - 16, H - 16);
  x.fillStyle = '#f0e6c8'; x.font = 'bold 40px Georgia, serif'; x.textAlign = 'center'; x.fillText('TIDE', W / 2, 54);
  const y = (l) => 176 - l / (range / 2) * 62; x.beginPath(); for (let i = 0; i <= 100; i++) { const a = i / 100, l = range / 2 * -Math.cos(a * 2 * Math.PI); x.lineTo(40 + a * (W - 80), y(l)); } x.lineTo(W - 40, 250); x.lineTo(40, 250); x.closePath(); x.fillStyle = '#3f8794'; x.fill();
  x.setLineDash([8, 7]); x.lineWidth = 2; x.strokeStyle = '#e6dcc0'; x.beginPath(); x.moveTo(40, 176); x.lineTo(W - 40, 176); x.stroke(); x.setLineDash([]);
  x.fillStyle = '#ff8a3c'; x.beginPath(); x.arc(40 + tide.phase * (W - 80), y(tide.level), 12, 0, 7); x.fill(); const m = Math.floor(tide.next / 60), s = String(Math.floor(tide.next % 60)).padStart(2, '0');
  x.fillStyle = '#f0e6c8'; x.font = 'bold 32px Georgia, serif'; x.fillText(`${tide.high ? 'High' : 'Low'} water in ${m}:${s}`, W / 2, 292); t.needsUpdate = true;
}

export const TIDAL_BUILD = {
  // the landing: a long house on legs, a deck all round it, a tin roof, the shop's shutters up
  landing(L, world) {
    const B = new Builder(), F = 1.25, W = 10, D = 7.6, H = 2.9, g0 = under(world, L);
    for (let x = -5; x <= 5.01; x += 2.5) for (let z = -4; z <= 6.01; z += 2.5) { const g = g0(x, z); B.pole(M.post, 0.13, 0.115, [x, g - 0.6, z], [x, F, z], 9); }
    for (let z = -4; z <= 6.01; z += 2.5) B.beam(M.dark, 0.14, 0.2, [-5.4, F - 0.12, z], [5.4, F - 0.12, z]); for (let i = 0; i < 40; i++) B.box(M.deck, 11.2, 0.06, 0.245, 0, F + 0.02 + 0.006 * B.roll(i), -4.3 + i * 0.268, 0, 0, 0, 0.2 * B.roll(i + 60));
    B.box(M.wall, W, H, 0.08, 0, F + H / 2, D / 2 - 1.1); B.box(M.wall, W, H, 0.08, 0, F + H / 2, -D / 2 - 0.1); for (const s of [-1, 1]) gable(B, M.wall, D - 1.0, H, 1.7, s * W / 2, F, -0.6, s * Math.PI / 2);
    B.on(0, F, D / 2 - 1.05, 0, () => { B.door(1.1, 2.1, -0.2, 0.05, { leaf: M.wall2, casing: M.dark }); B.window(1.9, 1.1, -3.0, 1.5, { casing: M.dark, sash: M.dark, bars: [3, 2], glass: MAT.roomBare }); B.window(1.9, 1.1, 2.7, 1.5, { casing: M.dark, sash: M.dark, bars: [3, 2], glass: MAT.roomBare }); for (const x of [-3.0, 2.7]) B.box(M.wall2, 2.1, 0.05, 1.0, x, 2.35, 0.5, 0, 0.45); for (const x of [-1.05, 0.65]) B.lantern(x, 2.1); });
    for (const s of [-1, 1]) B.on(s * (W / 2 + 0.04), F, -0.6, s * Math.PI / 2, () => { for (const x of [-1.6, 1.6]) B.window(0.9, 0.9, x, 1.5, { casing: M.dark, sash: M.dark, bars: [2, 2] }); });
    // roof: tin over the house and out over the front deck on its own posts
    const ridge = F + H + 1.75; for (const [z0, z1, y1] of [[-0.6, 3.1, F + H - 0.02], [-0.6, -4.5, F + H - 0.1]]) B.slope(M.tin, W + 1.4, 0.04, 0, ridge, z0, y1, z1); B.slope(M.tin, W + 1.4, 0.035, 0, F + H - 0.1, 2.9, F + 2.35, 6.4); B.cyl(M.tin, 0.1, 0.1, W + 1.5, 0, ridge + 0.03, -0.6, 8, 0, Math.PI / 2);
    for (const x of [-5.2, -1.8, 1.8, 5.2]) B.pole(M.post, 0.075, 0.07, [x, F, 6.1], [x, F + 2.42, 6.1], 8);
    for (const [a, b] of [[-5.5, -1.0], [1.0, 5.5]]) { for (const k of [0.45, 0.95]) B.pole(M.post, 0.032, 0.032, [a, F + k, 6.3], [b, F + k, 6.3], 6); for (let x = a; x <= b + 0.01; x += (b - a) / 3) B.pole(M.post, 0.045, 0.04, [x, F - 0.1, 6.3], [x, F + 1.02, 6.3], 6); } ladder(B, 0, F, 6.35, 1.5, g0(0, 7));
    // what a landing sells: crates, a drum, coils of rope, floats, a scale
    for (const [x, z, h] of [[-4.5, 3.6, 0.5], [-4.5, 3.6, 1.0], [-3.8, 3.5, 0.5], [4.4, 3.5, 0.5]]) B.box(M.plank, 0.62, 0.46, 0.5, x, F + h - 0.22, z, 0.1 * B.roll(x)); for (let k = 0; k < 6; k++) B.put(M.rope, new THREE.TorusGeometry(0.26 - 0.02 * k, 0.03, 6, 18), 3.4, F + 0.08 + k * 0.045, 3.8, 0, Math.PI / 2); for (let k = 0; k < 5; k++) B.put([M.red, M.yellow, M.white, M.red, M.blue][k], new THREE.SphereGeometry(0.17, 12, 9), 4.9, F + 1.1 + 0.33 * (k % 3), 2.85 + 0.2 * k);
    const g = B.build(L), c = document.createElement('canvas'); c.width = 1024; c.height = 170; const x = c.getContext('2d'); x.fillStyle = '#2d5a66'; x.fillRect(0, 0, 1024, 170); x.strokeStyle = '#efe4c4'; x.lineWidth = 8; x.strokeRect(12, 12, 1000, 146); x.fillStyle = '#f4ead0'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = 'bold 80px Georgia, serif'; const k = Math.min(1, 930 / x.measureText(L.sign || 'LANDING').width); x.font = `bold ${Math.floor(80 * k)}px Georgia, serif`; x.fillText(L.sign || 'LANDING', 512, 90);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const sign = new THREE.Mesh(new THREE.BoxGeometry(5, 0.83, 0.06), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 })); sign.position.set(0, F + 2.75, 6.5); sign.castShadow = true; g.add(sign); return g;
  },
  stilthouse(L, world) {
    const B = new Builder(), k = Math.abs(Math.round(L.x * 7 + L.z * 3)), g0 = under(world, L), y0 = Math.max(0, 2.35 - L.y), F = y0 + 1.7 + 0.3 * (k % 3) / 2, W = 5.2 + (k % 4) * 0.3, D = 4.4, H = 2.25, wall = [M.wall, M.wall2, M.wall3][k % 3], roof = k % 5 === 4 ? null : k % 2 ? M.thatch : M.thatchOld;
    for (const x of [-W / 2, 0, W / 2]) for (const z of [-D / 2, 0, D / 2, D / 2 + 1.5]) { const g = g0(x, z); B.pole(M.post, 0.095, 0.08, [x + 0.05 * B.roll(x + z), g - 0.7, z], [x, F + (Math.abs(z) <= D / 2 ? H : 0.95), z], 8); }
    for (const s of [-1, 1]) { B.pole(M.post, 0.04, 0.04, [s * W / 2, g0(s * W / 2, -D / 2) + 0.3, -D / 2], [s * W / 2, F - 0.15, D / 2], 6); B.pole(M.post, 0.04, 0.04, [-s * W / 2, g0(-s * W / 2, D / 2) + 0.3, D / 2], [s * 0, F - 0.15, D / 2], 6); }
    const n = Math.round((D + 1.9) / 0.26); for (let i = 0; i < n; i++) B.box(M.deck, W + 0.4, 0.05, 0.235, 0, F + 0.006 * B.roll(i), -D / 2 - 0.1 + (i + 0.5) * 0.26, 0, 0, 0, 0.2 * B.roll(i + 50));
    B.box(wall, W, H, 0.06, 0, F + H / 2, -D / 2); B.box(wall, W, H, 0.06, 0, F + H / 2, D / 2); for (const s of [-1, 1]) gable(B, wall, D, H, 1.35, s * W / 2, F, 0, s * Math.PI / 2);
    B.on(0, F, D / 2 + 0.03, 0, () => { B.door(0.85, 1.85, -0.9, 0.02, { leaf: M.dark, casing: M.dark, light: false }); B.window(0.9, 0.8, 1.2, 1.3, { casing: M.dark, sash: M.dark, bars: [2, 2] }); if (k % 2) B.lantern(-0.1, 1.85); });
    for (const s of [-1, 1]) B.on(s * (W / 2 + 0.03), F, 0, s * Math.PI / 2, () => B.window(0.7, 0.7, 0.3, 1.3, { casing: M.dark, sash: M.dark, bars: [2, 2] }));
    if (roof) thatch(B, W, D, F + H, 1.35, { m: roof, over: 0.7 }); else for (const s of [-1, 1]) B.slope(M.tin, W + 1.2, 0.035, 0, F + H + 1.42, 0, F + H - 0.25, s * (D / 2 + 0.7));
    B.pole(M.post, 0.03, 0.03, [-W / 2, F + 0.9, D / 2 + 1.5], [W / 2, F + 0.9, D / 2 + 1.5], 6); ladder(B, W / 2 - 0.9, F, D / 2 + 1.55, 0.7, g0(W / 2 - 0.9, D / 2 + 2.6));
    // a line of washing, a basket, a jar
    if (k % 3 === 0) { B.wire(M.rope, 0.008, [-W / 2, F + 1.7, D / 2 + 1.4], [W / 2, F + 1.65, D / 2 + 1.4]); for (let i = 0; i < 5; i++) { const q = new THREE.PlaneGeometry(0.4, 0.6); delete q.parameters; B.put([M.red, M.white, M.net, M.yellow, M.blue][i], q, -W / 2 + 0.8 + i * 0.85, F + 1.36, D / 2 + 1.4, 0, 0.05 * B.roll(i)); } }
    B.cyl(M.rope, 0.24, 0.16, 0.32, -W / 2 + 0.6, F + 0.2, D / 2 + 1.0, 12); return B.build(L);
  },
  plankbridge(L, world) {
    const D = (world.decks || []).find((d) => Math.abs(d.x - L.x) < 0.01 && Math.abs(d.z - L.z) < 0.01), B = new Builder(); if (!D) return B.build(L); const at = (s, u, y = 0) => [D.ux * s - D.uz * u, deckAt(D, s) - L.y + y, D.uz * s + D.ux * u], yaw = Math.atan2(D.ux, D.uz), bed = (s, u) => world.terrain(L.x + D.ux * s - D.uz * u, L.z + D.uz * s + D.ux * u) - L.y, w = D.half;
    const n = Math.round(D.len / 0.27); for (let i = 0; i < n; i++) { const s = (i + 0.5) * D.len / n, p = at(s, 0.05 * B.roll(i), -0.045 + 0.008 * B.roll(i + 9)), g = new THREE.BoxGeometry(w * 2 + 0.25 + 0.12 * B.roll(i + 3), 0.09, D.len / n - 0.018); B.put(M.plank, g, ...p, yaw + 0.012 * B.roll(i + 5), -Math.atan2(deckAt(D, s + 0.5) - deckAt(D, s - 0.5), 1), 0, 0.22 * B.roll(i + 70)); }
    // (two runs of boards for the wheels; the beams, the piles and their braces; a kerb of poles)
    for (const u of [-0.82, 0.82]) for (let s = 0; s < D.len - 0.1; s += 2.4) for (const q of [-0.13, 0.13]) B.beam(M.deck, 0.24, 0.05, at(s + 0.02, u + q, 0.005), at(Math.min(D.len, s + 2.36), u + q, 0.005));
    const m = Math.max(2, Math.round(D.len / 4.6)); for (let i = 0; i <= m; i++) { const s = i * D.len / m; for (const u of [-w + 0.1, 0, w - 0.1]) { const g = bed(s, u); B.pole(M.post, 0.14, 0.125, at(s, u, g - deckAt(D, s) + L.y - 0.8), at(s, u, Math.abs(u) > 0.1 ? 0.75 : -0.15), 9); } B.beam(M.dark, 0.2, 0.24, at(s, -w - 0.2, -0.24), at(s, w + 0.2, -0.24)); if (i && bed(s, 0) + L.y < deckAt(D, s) - 1.6) for (const q of [-1, 1]) B.pole(M.post, 0.05, 0.05, at(s, -w * q, -0.35), at(s, w * q, -1.7), 6); }
    for (const u of [-w + 0.12, w - 0.12]) for (let s = 0; s < D.len - 0.2; s += 3) { B.pole(M.post, 0.08, 0.08, at(s, u, 0.1), at(Math.min(D.len, s + 3), u, 0.1), 7); B.pole(M.post, 0.035, 0.035, at(s, u, 0.68), at(Math.min(D.len, s + 3), u, 0.68), 6); }
    const g = B.build({ ...L, yaw: 0 }); return g;
  },
  jetty(L, world) {
    const B = new Builder(), g0 = under(world, L), F = Math.max(1.9, 2.0 - L.y), len = 18; for (let z = 0; z <= len; z += 3) { for (const x of [-1, 1]) B.pole(M.post, 0.12, 0.1, [x, g0(x, z) - 0.8, z], [x, F + 0.7, z], 8); B.beam(M.dark, 0.14, 0.18, [-1.2, F - 0.14, z], [1.2, F - 0.14, z]); }
    for (let i = 0; i < len / 0.27; i++) B.box(M.plank, 2.5 + 0.1 * B.roll(i), 0.07, 0.25, 0, F + 0.008 * B.roll(i + 4), (i + 0.5) * 0.27, 0.01 * B.roll(i + 6), 0, 0, 0.2 * B.roll(i + 30)); ladder(B, 0.4, F, len, 0.6, g0(0.4, len + 1)); B.lantern && B.on(1, F, len - 0.3, 0, () => { B.pole(M.post, 0.05, 0.04, [0, 0, 0], [0, 2.3, 0], 6); B.on(0, 0, 0, 0, () => B.lantern(0, 2.1)); }); return B.build(L);
  },
  nets(L) {
    const B = new Builder(); for (const x of [-3, 0, 3]) B.pole(M.post, 0.06, 0.05, [x, -0.4, 0], [x, 2.6, 0], 7); B.pole(M.post, 0.04, 0.04, [-3.2, 2.5, 0], [3.2, 2.5, 0], 6);
    // (the net: a grid of cord, hanging in folds)
    const P = (i, k) => { const u = i / 22, v = k / 9; return [-3 + 6 * u, 2.5 - 1.7 * v - 0.18 * Math.sin(u * Math.PI * 2) ** 2 * (1 - v) - 0.1 * Math.abs(Math.sin(u * 9)), 0.16 * Math.sin(u * 17) * (0.3 + v) + 0.25 * v]; };
    for (let k = 0; k <= 9; k++) for (let i = 0; i < 22; i++) B.wire(M.net, 0.006, P(i, k), P(i + 1, k)); for (let i = 0; i <= 22; i++) for (let k = 0; k < 9; k++) B.wire(M.net, 0.006, P(i, k), P(i, k + 1)); for (let i = 0; i < 12; i++) B.put(i % 3 ? M.white : M.red, new THREE.SphereGeometry(0.055, 8, 6), ...P(i * 2, 9)); return B.build(L);
  },
  tideboard(L) {
    const B = new Builder(); for (const x of [-1, 1]) B.pole(M.post, 0.075, 0.065, [x, -0.5, 0], [x, 2.7, 0], 8); B.box(M.dark, 2.1, 1.36, 0.06, 0, 1.75, 0.02); thatch(B, 2.3, 0.7, 2.62, 0.35, { over: 0.25 }); const g = B.build(L);
    if (!boardPic) { const c = document.createElement('canvas'); c.width = 512; c.height = 320; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; boardPic = { c, x: c.getContext('2d'), t }; }
    const f = new THREE.Mesh(new THREE.PlaneGeometry(1.92, 1.2), new THREE.MeshStandardMaterial({ map: boardPic.t, roughness: 0.8 })); f.position.set(0, 1.75, 0.056); g.add(f); return g;
  },
  // a boat: long, high at both ends, an awning of mat over its middle. userData.float: what it draws (m), its beam
  boat(L) {
    const B = new Builder(), k = Math.abs(Math.round(L.x * 5 + L.z)), len = 7.5 + (k % 4) * 0.8, beam = 1.35, n = 22, m = 8, P = [], I = [], c = [M.blue, M.red, M.green, M.white][k % 4];
    for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1, w = beam / 2 * Math.pow(Math.max(0, 1 - Math.abs(u) ** 2.4), 0.75) + 0.03, up = 0.75 * Math.abs(u) ** 3.2, dep = 0.62 * (1 - 0.35 * u * u); for (let q = 0; q <= m; q++) { const a = (q / m - 0.5) * Math.PI, y = up + dep * (1 - Math.cos(a)) * 1.0; P.push(Math.sin(a) * w, y, u * len / 2); } }
    for (let i = 0; i < n; i++) for (let q = 0; q < m; q++) { const a = i * (m + 1) + q; I.push(a, a + m + 1, a + 1, a + 1, a + m + 1, a + m + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(P.flatMap((_, i) => (i % 3 === 0 ? [P[i] * 2 + P[i + 1], P[i + 2] * 0.5] : [])), 2)); g.setIndex(I); g.computeVertexNormals(); const inner = g.clone(); inner.index.array.reverse(); inner.computeVertexNormals(); inner.scale(0.95, 1, 0.985); inner.translate(0, 0.03, 0); B.put(M.hull, g, 0, 0, 0); B.put(M.hull, inner, 0, 0, 0);
    for (let i = 0; i < n; i++) for (const s of [0, m]) { const a = (i * (m + 1) + s) * 3, b = ((i + 1) * (m + 1) + s) * 3; B.beam(c, 0.06, 0.1, [P[a], P[a + 1], P[a + 2]], [P[b], P[b + 1], P[b + 2]]); }
    for (const z of [-0.32, -0.12, 0.12, 0.32]) B.box(M.deck, beam * 0.86, 0.05, 0.3, 0, 0.5, z * len); for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * Math.PI * 0.95; B.box(M.thatchOld, 0.27, 0.05, len * 0.27, Math.sin(a) * 0.62, 0.62 + Math.cos(a) * 0.66, 0, 0, 0, -a, 0.15 * B.roll(i)); }
    B.pole(M.post, 0.03, 0.022, [0.3, 0.75, -len * 0.42], [0.15, 0.95, len * 0.32], 6); B.box(M.dark, 0.16, 0.03, 0.6, 0.15, 0.95, len * 0.36); B.put(M.rope, new THREE.TorusGeometry(0.17, 0.025, 6, 16), 0, 0.56, -len * 0.3, 0, Math.PI / 2);
    const o = B.build(L); o.userData.float = { draws: 0.24, tip: k % 2 ? 0.2 : -0.17, k: k % 7 }; return o;
  },
};
export const TIDAL_FOR = { station: 'landing', cabin: 'stilthouse' };
