// What a car wears over its paint (game/Stickers.js), drawn: one sheet for each car, in the car's own metres, that its paint's shader lays on (render/TruckModel.js STICKERS): the left side, the right side
// (the same turned round, its words and figures the right way about), and the car from above, its stripes running on down its nose and its tail. Dust and mud lie over it as over the paint.
//
//   the sheet, from its top: a quarter for each side (nose to tail), the lower half the car from above (nose at the left, its left side up)
import * as THREE from 'three';
import { readLook, marked } from '../game/Stickers.js';

const FACE = '"Barlow Condensed", "Arial Narrow", sans-serif', DARK = '#15171a', PALE = '#f6f5f1';
const lum = (hex) => { const c = new THREE.Color(hex); return 0.21 * c.r + 0.72 * c.g + 0.07 * c.b; };
const mixed = (a, b, t) => `#${new THREE.Color(a).lerpHSL(new THREE.Color(b), t).getHexString()}`;
const h2 = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 2246822519); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const noise = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (h2(i, j, s) * (1 - u) + h2(i + 1, j, s) * u) * (1 - v) + (h2(i, j + 1, s) * (1 - u) + h2(i + 1, j + 1, s) * u) * v; };
const hills = (x, y, s) => noise(x, y, s) * 0.6 + noise(x * 2.1, y * 2.1, s + 7) * 0.28 + noise(x * 4.3, y * 4.3, s + 13) * 0.12;

const CELL = 0.02;
/** Where a car's side is painted, looked at square on: which cells (2 cm) of it between z0 and z1, y0 and y1 show its paint, nothing else (a strip, a step, a handle) standing in front. meshes: [{ position, index, paint, at: its place (a Matrix4) or none }], in the car's frame. */
function sideOf(meshes, half, z0, z1, y0, y1) {
  const nz = Math.ceil((z1 - z0) / CELL), ny = Math.ceil((y1 - y0) / CELL), out = new Float32Array(nz * ny), on = new Uint8Array(nz * ny), A = new THREE.Vector3(), Q = new THREE.Vector3(), R = new THREE.Vector3(), far = half * 0.7;
  for (const { position: P, index: I, paint, at } of meshes) for (let i = 0, n = I ? I.count : P.count; i < n; i += 3) {
    const a = I ? I.getX(i) : i, b = I ? I.getX(i + 1) : i + 1, c = I ? I.getX(i + 2) : i + 2; if (!at && P.getX(a) < far) continue; A.fromBufferAttribute(P, a); Q.fromBufferAttribute(P, b); R.fromBufferAttribute(P, c); if (at) { A.applyMatrix4(at); Q.applyMatrix4(at); R.applyMatrix4(at); }
    const ax = A.x, bx = Q.x, cx = R.x, az = A.z, bz = Q.z, cz = R.z, ay = A.y, by = Q.y, cy = R.y; if (ax < far || bx < far || cx < far || (az < z0 && bz < z0 && cz < z0) || (az > z1 && bz > z1 && cz > z1)) continue; const D = (bz - az) * (cy - ay) - (cz - az) * (by - ay), ux = bx - ax, vx = cx - ax, uy = by - ay, vy = cy - ay, uz = bz - az, vz = cz - az;
    if (Math.abs(D) < 1e-9 || (paint && Math.abs(D) < 0.55 * Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx))) continue;
    const k0 = Math.max(0, Math.floor((Math.min(az, bz, cz) - z0) / CELL)), k1 = Math.min(nz - 1, Math.floor((Math.max(az, bz, cz) - z0) / CELL)), j0 = Math.max(0, Math.floor((Math.min(ay, by, cy) - y0) / CELL)), j1 = Math.min(ny - 1, Math.floor((Math.max(ay, by, cy) - y0) / CELL));
    for (let j = j0; j <= j1; j++) for (let k = k0; k <= k1; k++) { const o = j * nz + k, z = z0 + (k + 0.5) * CELL, y = y0 + (j + 0.5) * CELL, u = ((z - az) * (cy - ay) - (cz - az) * (y - ay)) / D, v = ((bz - az) * (y - ay) - (z - az) * (by - ay)) / D; if (u < -0.02 || v < -0.02 || u + v > 1.02) continue; const x = ax + u * ux + v * vx; if (x > out[o] + (paint ? 0 : 0.004)) { out[o] = x; on[o] = paint ? 1 : 0; } }
  }
  /** How much of the row j is painted between two places along the car. */
  return { nz, ny, row: (j, za, zb) => { let n = 0; const k0 = Math.max(0, Math.round((za - z0) / CELL)), k1 = Math.min(nz, Math.round((zb - z0) / CELL)); for (let k = k0; k < k1; k++) n += on[j * nz + k]; return n / Math.max(1, k1 - k0); } };
}
/** The door as it is painted: its foot and where its window begins, by the place for a number: the door's middle, or further along where much more of it is paint (a door half of glass). Null where no such panel is found (a stretch a hand high without paint, a strip or a handle's bowl, is passed over). */
function doorOf(meshes, m) {
  const y0 = 0.2, y1 = m.top, z0 = m.zr + m.R, z1 = m.zf - m.R, S = sideOf(meshes, m.w - 0.14, z0, z1, y0, y1);
  const runAt = (c) => { let best = null, from = -1, last = -9; const end = () => { if (from >= 0 && (!best || last - from > best[1] - best[0])) best = [from, last]; }; for (let j = 0; j < S.ny; j++) if (S.row(j, c - 0.3, c + 0.3) > 0.8) { if (j - last > 4) { end(); from = j; } last = j; } end(); return best; };
  let best = null, door = m.door, good = -9; for (const d of [0, 0.15, -0.15, 0.3, -0.3, 0.45, -0.45, -0.6, -0.75]) { const c = m.door + d; if (c - 0.32 < z0 || c + 0.32 > z1) continue; const r = runAt(c); if (!r) continue; const s = Math.min(0.6, (r[1] - r[0] + 1) * CELL) - 0.3 * Math.abs(d); if (s > good + 0.02) { good = s; best = r; door = c; } } if (!best || (best[1] - best[0]) * CELL < 0.14) return null;
  const sill = y0 + best[0] * CELL, belt = y0 + (best[1] + 1) * CELL, h = belt - sill, J = (y) => Math.min(S.ny - 1, Math.max(0, Math.round((y - y0) / CELL)));
  // (the words: as low as they stand clear of strips and steps, smaller if that is what it takes)
  let wy = sill + 0.03, wh = Math.min(0.15, h * 0.24), score = -9; for (const k of [1, 0.8, 0.65]) for (let y = sill + 0.02; y < sill + h * 0.5; y += CELL) { const t = Math.min(0.15, h * 0.24) * k; let c = 0, n = 0; for (let j = J(y - 0.01); j <= J(y + t); j++, n++) c += S.row(j, door - 0.4, door + 0.4) > 0.9 ? 1 : 0; const s = 3 * (c / n) + k - 1.6 * (y - sill) / h; if (s > score) { score = s; wy = y; wh = t; } }
  // (their row: as far each way as the paint goes there; in a narrow band on over a shut line or a handle)
  const row = (d, gap = 0.06) => { let a = door, b = door; const j = J(wy + d); while (a - 0.06 > z0 && S.row(j, a - gap, a) > 0.6) a -= 0.06; while (b + 0.06 < z1 && S.row(j, b, b + gap) > 0.6) b += 0.06; return [a, b]; };
  // (a narrow band of paint, over a panel of another colour: number and words side by side in it)
  const narrow = belt - wy - wh < 0.22; if (narrow) { wh = Math.min(0.15, h * 0.42); wy = sill + (h - wh) * 0.5; }
  const [a0, b0] = row(wh * 0.2, narrow ? 0.3 : 0.06), [a1, b1] = row(wh * 0.85, narrow ? 0.3 : 0.06); return { door, narrow, sill, belt, wy, wh, w0: Math.max(a0, a1), w1: Math.min(b0, b1) };
}
const doors = new Map();

/** A car's measures for its sheet (m, in its model's frame): half its length and where its middle is, its foot and its roof, half its width, its sills and its window line, its doors' middle, its wheels, and from where to
 *  where words go along its foot. meshes: the shapes of its body (sideOf), its door measured on them (once for each car). */
export function measure(spec, meshes = null) {
  const b = spec.hull[0], top = spec.roofY || 1.9, z = spec.axles.map((a) => a.z), foot = 0.18, R = spec.tyre.radius, sill = Math.max(0.3, b.c[1] - b.h[1] + 0.05), belt = Math.max(sill + 0.38, top * (spec.road ? 0.67 : 0.63));
  const m = { L: b.h[2] + 0.16, zc: b.c[2], y0: foot, y1: top + 0.12, w: b.h[0] + 0.14, sill, belt, door: Math.min(z[0] - R - 0.4, Math.max(spec.eye?.[2] ?? 0, (z[0] + z[z.length - 1]) / 2 + 0.05)) - 0.05, zf: z[0], zr: z[z.length - 1], R, top }; m.w1 = m.zf - R - 0.16; m.w0 = m.zr + R + 0.16; m.wy = m.sill + 0.03; m.wh = Math.min(0.15, (m.belt - m.sill) * 0.24);
  if (meshes) { if (!doors.has(spec.id)) doors.set(spec.id, doorOf(meshes, m)); const D = doors.get(spec.id); if (D) { m.door = D.door; m.narrow = D.narrow; m.sill = D.sill; m.belt = D.belt; m.wy = D.wy; m.wh = D.wh; if (D.w1 - D.w0 > 0.5) { m.w0 = D.w0; m.w1 = D.w1; } } }
  return m;
}

/** Where a sheet's painter works in metres: side(z, y) or above (z, x). */
class Hand {
  constructor(x, W, top, high, m, above) { Object.assign(this, { x, W, top, high, m, above }); }
  X(z) { return (0.5 - (z - this.m.zc) / (2 * this.m.L)) * this.W; }
  Y(v) { const m = this.m; return this.top + (this.above ? 0.5 - v / (2 * m.w) : 1 - (v - m.y0) / (m.y1 - m.y0)) * this.high; }
  path(P) { const x = this.x; x.beginPath(); P.forEach(([z, v], i) => (i ? x.lineTo(this.X(z), this.Y(v)) : x.moveTo(this.X(z), this.Y(v)))); x.closePath(); }
  fill(P, c) { this.path(P); this.x.fillStyle = c; this.x.fill(); }
  /** A band from z0 to z1 between v0 and v1 (all along the car unless told). */
  band(v0, v1, c, z0 = 99, z1 = -99) { this.fill([[z0, v0], [z1, v0], [z1, v1], [z0, v1]], c); }
  /** Points of a curve f(t) -> [z, v], wide m across, as one ribbon. */
  ribbon(f, wide, c, n = 48) { const A = [], B = []; for (let i = 0; i <= n; i++) { const t = i / n, [z, v] = f(t), [z2, v2] = f(t + 0.01), l = Math.hypot(z2 - z, v2 - v) || 1, w = (typeof wide === 'function' ? wide(t) : wide) / 2, nz = -(v2 - v) / l * w, nv = (z2 - z) / l * w; A.push([z + nz, v + nv]); B.unshift([z - nz, v - nv]); } this.fill([...A, ...B], c); }
}

// each: what it draws on a side (S: its painter) and from above (T)
const PAINTERS = {
  1: (S, T, m, a, b) => { for (const s of [1, -1]) { T.band(s * 0.09, s * 0.33, a); T.band(s * 0.365, s * 0.39, b); } },
  2: (S, T, m, a, b) => { T.band(-0.3, 0.3, a); for (const s of [1, -1]) T.band(s * 0.335, s * 0.37, b); },
  3: (S, T, m, a, b) => { T.band(0.2, 0.56, a); T.band(0.08, 0.14, b); S.band(m.sill + 0.02, m.sill + 0.1, a); },
  4: (S, T, m, a, b) => { S.band(m.belt - 0.25, m.belt - 0.1, a); S.band(m.belt - 0.3, m.belt - 0.275, b); },
  5: (S, T, m, a, b) => {
    const f = m.zf - m.R * 0.3, r = m.zc - m.L, y = m.sill, h = m.belt - m.sill; S.fill([[f, y + 0.1 * h], [r, y + 0.62 * h], [r, y + 1.12 * h]], a); S.fill([[f - 0.55, y + 0.05 * h], [r, y + 0.28 * h], [r, y + 0.5 * h]], b);
    for (const s of [1, -1]) { T.fill([[m.zc + m.L, s * 0.12], [m.zc + m.L, s * 0.42], [m.door + 0.5, s * 0.6]], a); T.fill([[m.zc - m.L, s * 0.16], [m.zc - m.L, s * 0.5], [m.zr + 0.9, s * 0.5]], b); }
  },
  6: (S, T, m, a, b) => { const y = m.sill + 0.45 * (m.belt - m.sill); S.band(-1, y, a); S.band(y + 0.025, y + 0.055, b); },
  7: (S, T, m, a, b) => { const y0 = m.y0, y1 = m.belt + 0.06, lean = (y1 - y0) * 0.62; let z = m.door - 0.42; for (let i = 0; i < 5; i++) { const w = 0.26 - i * 0.045; S.fill([[z, y0], [z - w, y0], [z - w - lean, y1], [z - lean, y1]], i % 2 ? b : a); z -= w + 0.07; } },
  8: (S, T, m, a, b) => {
    const q = 0.115, from = m.zc - m.L, to = m.door - 0.2, one = (H, z, v, c) => { const k = (z - from) / (to - from), s = q * Math.min(1, 1.25 * (1 - k)); if (s < 0.018) return; const g = (q - s) / 2; H.fill([[z + g, v + g], [z + q - g, v + g], [z + q - g, v + q - g], [z + g, v + q - g]], c); };
    for (let i = 0; from + i * q < to; i++) { for (let j = 0; m.sill + j * q < m.belt + 0.1; j++) one(S, from + i * q, m.sill + j * q, (i + j) % 2 ? a : b); }
    for (let i = 0; from + i * q < m.zr + 0.5; i++) for (let j = -9; j < 9; j++) one(T, from + i * q, j * q, (i + j) % 2 ? a : b);
  },
  9: (S, T, m, a, b) => {
    const n = 4, h = m.belt - m.sill; for (let i = 0; i < n; i++) { const c = mixed(a, b, i / (n - 1)), y = m.sill + 0.12 * h + i * 0.085; S.ribbon((t) => [m.zf - m.R - 0.12 - t * (m.zf - m.R - 0.12 - (m.zc - m.L)), y + h * 0.75 * Math.max(0, (t - 0.42) / 0.58) ** 1.7], (t) => 0.066 + 0.05 * t, c); T.band(-0.21 + i * 0.105, -0.13 + i * 0.105, c); }
  },
  10: (S, T, m, a, b) => {
    // (a map's height lines, every fifth heavier: where the ground of a made-up country crosses each height)
    const line = (H, v0, v1, seed) => { const q = 0.045, k = 1.5, lv = 13; for (let z = m.zc - m.L; z < m.zc + m.L; z += q) for (let v = v0; v < v1; v += q) {
      const p = [[z, v], [z + q, v], [z + q, v + q], [z, v + q]], f = p.map(([x, y]) => hills(x * k + 40, y * k + 40, seed) * lv), lo = Math.ceil(Math.min(...f)), hi = Math.floor(Math.max(...f)); for (let l = lo; l <= hi; l++) {
        const cut = []; for (let e = 0; e < 4; e++) { const u = f[e] - l, w = f[(e + 1) % 4] - l; if ((u < 0) !== (w < 0)) { const t = u / (u - w), A = p[e], B = p[(e + 1) % 4]; cut.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]); } }
        if (cut.length < 2) continue; const x = H.x; x.beginPath(); x.moveTo(H.X(cut[0][0]), H.Y(cut[0][1])); x.lineTo(H.X(cut[1][0]), H.Y(cut[1][1])); x.lineCap = 'round'; x.strokeStyle = l % 5 ? a : b; x.lineWidth = (l % 5 ? 0.0085 : 0.017) * H.W / (2 * m.L); x.stroke(); } } };
    line(S, m.y0, m.y1, 3); line(T, -m.w, m.w, 5);
  },
  11: (S, T, m, a, b) => { const q = 0.075, put = (H, v0, v1, seed) => { for (let z = m.zc - m.L; z < m.zc + m.L; z += q) for (let v = v0; v < v1; v += q) { const n = hills(z * 1.5 + 60, v * 2.1 + 60, seed) + (noise(z / q, v / q, 9) - 0.5) * 0.09, c = n > 0.575 ? a : n < 0.4 ? b : null; if (c) H.fill([[z - 0.002, v - 0.002], [z + q + 0.002, v - 0.002], [z + q + 0.002, v + q + 0.002], [z - 0.002, v + q + 0.002]], c); } }; put(S, m.y0, m.y1, 21); put(T, -m.w, m.w, 23); },
  12: (S, T, m, a, b) => {
    const range = (c, base, high, seed, k) => { const P = [[m.zc + m.L, -1]], n = 90; for (let i = 0; i <= n; i++) { const z = m.zc + m.L - i / n * 2 * m.L; P.push([z, base + high * (hills(z * k + 30, 1, seed) * 1.5 - 0.35 + 0.35 * (i / n))]); } P.push([m.zc - m.L, -1]); S.fill(P, c); }, h = m.belt - m.sill;
    range(a, m.sill + 0.28 * h, 0.85 * h, 31, 1.7); range(b, m.sill + 0.02 * h, 0.55 * h, 37, 2.6);
  },
};

/** A number (and words) on the sheet at a place: r: half its height (m). put(z, v) -> [x, y] on the sheet, px: pixels a metre. */
function figure(x, L, at, r, px) {
  const [cx, cy] = at, R = r * px, ink = L.style === 2 ? L.a : DARK, n = L.number; x.save(); x.translate(cx, cy); x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.lineJoin = 'round';
  if (L.style === 1) { x.fillStyle = PALE; x.beginPath(); x.arc(0, 0, R, 0, 7); x.fill(); x.strokeStyle = L.b; x.lineWidth = R * 0.07; x.beginPath(); x.arc(0, 0, R * 0.9, 0, 7); x.stroke(); }
  if (L.style === 3) { const w = R * 1.18, k = R * 0.16; x.fillStyle = PALE; x.beginPath(); x.roundRect(-w, -R * 0.92, 2 * w, 1.84 * R, k); x.fill(); x.fillStyle = L.b; x.fillRect(-w, R * 0.62, 2 * w, R * 0.12); }
  const wide = (L.style === 2 ? 2.5 : 1.45) * R; let s = (L.style === 2 ? 2.35 : 1.62) * R; x.font = `800 italic ${s}px ${FACE}`; const got = x.measureText(n).width; if (got > wide) { s *= wide / got; x.font = `800 italic ${s}px ${FACE}`; }
  const y = s * (L.style === 3 ? 0.27 : 0.34); if (L.style === 2) { x.lineWidth = s * 0.09; x.strokeStyle = lum(L.a) > 0.3 ? DARK : PALE; x.strokeText(n, 0, y); } x.fillStyle = ink; x.fillText(n, -s * 0.02, y); x.restore();
}

/** Draw a look's sheet on a canvas (W wide, three quarters as high) for a car of measures m. */
export function paintSheet(canvas, L, m, W) {
  const H = (W * 3) / 4, x = canvas.getContext('2d'); canvas.width = W; canvas.height = H; x.clearRect(0, 0, W, H); const q = H / 4, S = new Hand(x, W, 0, q, m, false), T = new Hand(x, W, 2 * q, 2 * q, m, true), P = PAINTERS[L.design];
  const only = (y0, h, f) => { x.save(); x.beginPath(); x.rect(0, y0, W, h); x.clip(); f(); x.restore(); };
  if (P) { const none = new Hand({ beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, fill() {}, stroke() {} }, W, 0, q, m, false); only(0, q, () => P(S, none, m, L.a, L.b)); only(q, q, () => { x.translate(W, q); x.scale(-1, 1); P(S, none, m, L.a, L.b); }); only(2 * q, 2 * q, () => P(none, T, m, L.a, L.b)); }
  // (figures and words last, over the design, each side's the right way about. A sheet's metre is longer one way than the other: drawn round on the car)
  const pz = W / (2 * m.L), py = q / (m.y1 - m.y0), px = (2 * q) / (2 * m.w), side = (k, z, v, f) => { const X = k ? W - S.X(z) : S.X(z); x.save(); x.translate(X, S.Y(v) + k * q); x.scale(pz / py, 1); f(); x.restore(); };
  const h = m.belt - m.sill, high = m.wh, foot = m.wy + high + 0.01 - m.sill;
  const beside = L.words && !m.narrow, r = Math.min(0.27, (h - (beside ? foot : 0)) * 0.47); if (L.style) { const v = beside ? m.belt - 0.012 - r : m.sill + h * 0.52; for (const k of [0, 1]) only(k * q, q, () => side(k, m.door, v, () => figure(x, L, [0, 0], r, py))); only(2 * q, 2 * q, () => { x.save(); x.translate(T.X(m.door - 0.35), T.Y(0)); x.scale(pz / px, 1); x.rotate(-Math.PI / 2); figure(x, L, [0, 0], 0.3, px); x.restore(); }); }
  if (L.words) {
    // (beside the number: behind it, or before it where there is more room)
    const aside = m.narrow && L.style, back = m.door - r * 1.35 - m.w0 >= m.w1 - m.door - r * 1.35, z0 = aside && back ? m.door - r * 1.35 : m.w1 - 0.04, z1 = aside && !back ? m.door + r * 1.35 : m.w0 + 0.04, free = z0 - z1, v = m.wy; for (const k of [0, 1]) only(k * q, q, () => side(k, (z0 + z1) / 2, v, () => {
      let s = high * 1.38 * py; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.lineJoin = 'round'; x.font = `800 italic ${s}px ${FACE}`; const w = x.measureText(L.words).width, most = free * py * 0.96; if (w > most) { s *= most / w; x.font = `800 italic ${s}px ${FACE}`; }
      const ink = L.design && L.design !== 1 && L.design !== 2 ? PALE : L.a; x.lineWidth = s * 0.13; x.strokeStyle = lum(ink) > 0.3 ? DARK : PALE; x.strokeText(L.words, 0, 0); x.fillStyle = ink; x.fillText(L.words, 0, 0); }));
  }
}

let ready = null;
/** The figures' letters, loaded (once): what is drawn before they are is drawn again with them. */
const letters = () => (ready ||= Promise.all(['800 italic 60px "Barlow Condensed"'].map((f) => document.fonts?.load(f, 'A1'))).catch(() => {}));

/** A car's sheet as a texture and where it lies ({ map, at: half its length, its middle, its foot, its top; w: half its width and its window line }), or null for a code of none. sharp: how wide (pixels). redraw(): called when its letters are in. meshes: its body's shapes (measure). */
export function stickerSheet(code, spec, sharp = 1024, redraw = () => {}, meshes = null) {
  const L = readLook(code); if (!marked(L)) return null; const m = measure(spec, meshes), c = document.createElement('canvas'); paintSheet(c, L, m, sharp); const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.premultiplyAlpha = true; map.anisotropy = 8; map.name = 'stickers';
  if (L.style || L.words) letters().then(() => { if (map.userData.gone) return; paintSheet(c, L, m, sharp); map.needsUpdate = true; redraw(); }); return { map, at: new THREE.Vector4(m.L, m.zc, m.y0, m.y1), w: new THREE.Vector2(m.w, m.belt) };
}

/** Laid on by the paint (render/TruckModel.js): what of the sheet is at a place on the car. The sides take theirs, its nose and tail with them; what looks up the car's from above, that goes on down its nose and tail. */
export const STICKER_GLSL = /* glsl */`#ifdef STICKERS
uniform sampler2D uStick; uniform vec4 uStickAt; uniform vec2 uStickW;   // (half its width, its window line)
float gStick = 0.0;
vec4 sticker() {
  vec3 n = normalize(vLocalN); float u = clamp(0.5 - (vLocal.z - uStickAt.y) / (2.0 * uStickAt.x), 0.004, 0.996), v = clamp((vLocal.y - uStickAt.z) / (uStickAt.w - uStickAt.z), 0.02, 0.98), across = clamp(0.5 + vLocal.x / (2.0 * uStickW.x), 0.01, 0.99);
  // (a ridge or a groove pressed into its side is the side's all the same)
  float flank = smoothstep(0.74, 0.8, abs(vLocal.x) / uStickW.x) * (1.0 - smoothstep(uStickW.y - 0.08, uStickW.y - 0.03, vLocal.y)) * (1.0 - smoothstep(0.6, 0.7, abs(n.z)));
  float left = step(0.0, vLocal.x), side = max(flank, (1.0 - smoothstep(0.5, 0.62, n.y)) * smoothstep(-0.8, -0.6, n.y)), up = (1.0 - flank) * max(smoothstep(0.5, 0.62, n.y), smoothstep(0.7, 0.8, abs(n.z)) * smoothstep(-0.8, -0.6, n.y));
  // (each side's read by itself: one place jumping from the one to the other across the car's middle took the sheet's smallest picture there, a dashed line down the tail)
  vec4 s = mix(texture2D(uStick, vec2(1.0 - u, 0.5 + 0.25 * v)), texture2D(uStick, vec2(u, 0.75 + 0.25 * v)), left) * side, t = texture2D(uStick, vec2(u, 0.5 * across)) * up;
  // (the sheet's colours come weighed by their cover before their curve is undone: put right)
  s.rgb *= pow(max(s.a, 0.002), -1.2); t.rgb *= pow(max(t.a, 0.002), -1.2); return t + s * (1.0 - t.a);
}
#endif`;
