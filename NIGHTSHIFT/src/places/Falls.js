// Kerala's waterfalls (വെള്ളച്ചാട്ടം), the real ones, each where it is, falling the way its stream runs there (OpenStreetMap; tools/kerala/build_falls.py): Ezharakund, Athirappilly, Soochipara, Palaruvi and some seventy more.
// The survey's ground is a smooth slope there: it's cut into an upper and a lower level with a wall of rock between them, in as many steps as the water takes; down it the water, white and in strands, a pool under it with its
// boulders, mist standing over it, and its roar. How high: what the land gives it, 44 m at the most. What they look like in detail is our own drawing.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { normalFromHeight } from '../renderer/Textures.js';
import { decodeLine } from '../kerala/KeralaTile.js';
import { Kit, together } from './Worship.js';
import { bar } from './Lanes.js';
const TILE = 2000, hyp = (a, b) => Math.sqrt(a * a + b * b), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, TAU = Math.PI * 2, U0 = -23, UF = 20; let DATA = null;
export async function loadFalls(url) { const J = await (await fetch(url)).json(); DATA = new Map(); for (const [x, z, yaw, h, w, n, en, ml] of J) { const k = `${Math.floor(-x / TILE)},${Math.floor(z / TILE)}`; if (!DATA.has(k)) DATA.set(k, []); DATA.get(k).push({ x, z, yaw, h, w, n, en, ml, fx: Math.sin(yaw), fz: Math.cos(yaw) }); } return DATA; }
const of = (t) => DATA?.get(`${t.tx},${t.tz}`) || [], REACH = (f) => 30 + f.w / 2, half = (f) => f.w / 2 + 15, pool = (f) => f.w * 0.5 + 5.2;
/** the nearest one to a place, and how far: for the map, and for whoever looks for it */
export function nearestFall(x, z, named = false) { let b = null, bd = Infinity; for (const L of DATA?.values() || []) for (const f of L) { if (named && !f.en) continue; const d = hyp(f.x - x, f.z - z); if (d < bd) { bd = d; b = f; } } return b && { f: b, d: bd }; }
let NAMED = null; /** all that have a name */
export const namedFalls = () => (NAMED ||= DATA ? [...DATA.values()].flat().filter((f) => f.en) : null) || [];
// across: metres to the left of the fall's middle; along: downstream of its edge
// (the stream below it as the map has it, in the fall's own measures: the valley's floor goes along it, or it climbed the bank where it bends)
function below(t, f) { if (f.S) return f.S; const S = (f.S = []); for (const w of t.data.wl || []) { if (w[0] === 3) continue; const P = decodeLine(w, 2).map(([e, n]) => uv(f, -(t.E0 + e), t.N0 + n)); for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], [c, d] = P[i]; if (Math.max(a, c) > 4 && Math.min(hyp(a, b), hyp(c, d)) < 130) S.push([a, b, c, d]); } } return S; }
const off = (S, u, v) => { let m = 1e9; for (const [a, b, c, d] of S) { const x = c - a, y = d - b, k = clamp(((u - a) * x + (v - b) * y) / (x * x + y * y || 1), 0, 1); m = Math.min(m, hyp(a + x * k - u, b + y * k - v)); } return m; };
const uv = (f, x, z) => { const dx = x - f.x, dz = z - f.z; return [dx * f.fx + dz * f.fz, dx * f.fz - dz * f.fx]; };
/** A tile's ground (n x n over 2 km): level above the fall, level below it. */
export function levelFalls(t, H, n) {
  const L = of(t); if (!L.length || n < 40) return false; const S = TILE / (n - 1), at = (e, q) => { const a = clamp(e / S, 0, n - 1.001), b = clamp(q / S, 0, n - 1.001), i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j; return (H[j * n + i] * (1 - u) + H[j * n + i + 1] * u) * (1 - v) + (H[(j + 1) * n + i] * (1 - u) + H[(j + 1) * n + i + 1] * u) * v; };
  for (const f of L) {
    const E = -f.x - t.E0, N = f.z - t.N0, R = REACH(f), R1 = R + 46; if (f.yB === undefined) { const a = at(E + f.fx * 48, N - f.fz * 48), b = Math.min(at(E - f.fx * 46, N + f.fz * 46), at(E - f.fx * 62, N + f.fz * 62)), up = Math.max(0, f.h - (a - b)) / 2; f.yB = b - up; f.yT = f.yB + f.h; }
    for (let j = Math.max(0, Math.ceil((N - R1) / S)); j <= Math.min(n - 1, (N + R1) / S); j++) for (let i = Math.max(0, Math.ceil((E - R1) / S)); i <= Math.min(n - 1, (E + R1) / S); i++) {
      const e = i * S, q = j * S, [u, v] = uv(f, -(t.E0 + e), t.N0 + q), d = hyp(u, v), w = (1 - ss(R, R1, d)) * ss(0, 26, Math.min(e, q, TILE - e, TILE - q)); if (w <= 0) continue; const o = j * n + i, side = Math.max(0, (u <= 1 ? Math.abs(v) : Math.min(Math.abs(v), off(below(t, f), u, v) + 2)) - f.w / 2 - 10), y = u <= 1 ? f.yT + Math.max(0, -u - 20) * 0.07 + side * 0.05 : Math.min(f.yT, f.yB + side * 0.55 - Math.max(0, u - 42) * 0.05); H[o] += (y - H[o]) * w;
    }
  } return true;
}

/** Where the fall is in a wide river, one the map has as an area (Valley.js): its water stands at the upper level above it and at the lower one below, and no wider there than the rock it comes over. */
export function fallsInRiver(t) {
  const V = t._vw, L = of(t); if (!V || !L.length) return; const { W, N, S } = V, H = t.h, H0 = t.h0r || H; for (const f of L) {
    if (f.yB === undefined) continue; const E = -f.x - t.E0, Q = f.z - t.N0, R = REACH(f), R1 = R + 46, hw = half(f); for (let j = Math.max(1, Math.ceil((Q - R1) / S)); j <= Math.min(N - 2, (Q + R1) / S); j++) for (let i = Math.max(1, Math.ceil((E - R1) / S)); i <= Math.min(N - 2, (E + R1) / S); i++) {
      const o = j * N + i; if (W[o] !== W[o]) continue; const [u, v] = uv(f, -(t.E0 + i * S), t.N0 + j * S), w = 1 - ss(R, R1, hyp(u, v)); if (w <= 0) continue; const up = u <= 1; if (Math.abs(v) > hw - 6 + Math.max(0, u - 30) * 0.7 + Math.max(0, -u - 34) * 0.7) { W[o] = NaN; H[o] = H0[o]; continue; }
      W[o] += ((up ? f.yT + 0.08 : f.yB + 0.3) - W[o]) * w; H[o] = Math.min(H[o] + ((up ? f.yT - 0.9 : f.yB - 1.4) - H[o]) * w, W[o] - 0.5);
    }
  }
}

// ---------------------------------------------------------------- noise, pictures
/** What the river left dry beside one: forest, not river bed (the map has it all as water: bare sand-coloured banks, and nothing grew there). cls: what is where, V: the ground's colours, both RS across. */
export function bankFalls(t, cls, V, RS, water, wood, colour) {
  const L = of(t); if (!t._vw || !L.length) return; const px = RS / TILE; for (const f of L) {
    if (f.yB === undefined) continue; const E = -f.x - t.E0, Q = f.z - t.N0, R1 = REACH(f) + 46, hw = half(f), a = Math.floor((E - R1) * px), b = Math.ceil((E + R1) * px), c = Math.floor((TILE - Q - R1) * px), d = Math.ceil((TILE - Q + R1) * px);
    for (let y = Math.max(0, c); y <= Math.min(RS - 1, d); y++) for (let x = Math.max(0, a); x <= Math.min(RS - 1, b); x++) {
      const [u, v] = uv(f, -(t.E0 + (x + 0.5) / px), t.N0 + TILE - (y + 0.5) / px); if (hyp(u, v) > R1 || Math.abs(v) < hw - 3 + Math.max(0, u - 30) * 0.7 + Math.max(0, -u - 34) * 0.7) continue; const o = y * RS + x; if (cls[o] === water) cls[o] = wood; else if (cls[o] !== wood && cls[o] !== 0) continue; V.globalAlpha = 0.62 + 0.3 * h3(x, y, 5); V.fillStyle = colour; V.fillRect(x, y, 1, 1);
    } V.globalAlpha = 1;
  }
}

const h3 = (i, j, k) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vn = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (h3(i, j, s) * (1 - u) + h3(i + 1, j, s) * u) * (1 - v) + (h3(i, j + 1, s) * (1 - u) + h3(i + 1, j + 1, s) * u) * v; }, fbm = (x, y, s) => vn(x, y, s) * 0.55 + vn(x * 2.1, y * 2.1, s + 1) * 0.28 + vn(x * 4.3, y * 4.3, s + 2) * 0.17, rng = (s) => () => ((s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0) / 4294967296);
const cv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h); f(im.data, w, h); g.putImageData(im, 0, 0); return c; }, tex = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
// (a grid that wraps: value noise of whole periods)
const wn = (x, y, px, py, s) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), q = (m, k) => h3(((m % px) + px) % px, ((k % py) + py) % py, s); return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; };
let MAT = null;
function materials() {
  if (MAT) return MAT; const N = 256;
  // wet black gneiss: layers on the slant, cracks along and across them, pale where it's dry
  // (blocks: how far into its own a place is, from the joint to the next; broad and flat, on a grid that wraps)
  const GX = 3, GY = 6, block = (u, v) => { const x = u * GX, y = v * GY, i = Math.floor(x), j = Math.floor(y); let a = 9, b = 9, id = 0; for (let q = -1; q <= 1; q++) for (let r = -1; r <= 1; r++) { const m = ((i + q) % GX + GX) % GX, k = ((j + r) % GY + GY) % GY, d = Math.abs(i + q + 0.15 + 0.7 * h3(m, k, 61) - x) * 0.8 + Math.abs(j + r + 0.15 + 0.7 * h3(m, k, 62) - y); if (d < a) { b = a; a = d; id = h3(m, k, 63); } else if (d < b) b = d; } return [b - a, id]; };
  const H = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N, v = y / N, a = wn(u * 8, v * 8, 8, 8, 7), b = wn(u * 32, v * 32, 32, 32, 9), c = wn(u * 80, v * 80, 80, 80, 10), lay = wn(u * 3, v * 22 + 1.5 * a, 3, 22, 5), [e, id] = block(u + 0.05 * (a - 0.5), v + 0.04 * (b - 0.5)); H[y * N + x] = clamp(0.2 + id * 0.22 + lay * 0.2 + a * 0.16 + b * 0.16 + c * 0.14 - 0.2 * (1 - ss(0, 0.07, e)) * ss(0.3, 0.6, a), 0, 1); }
  const rock = cv(N, N, (D) => { for (let i = 0; i < N * N; i++) { const k = 92 + H[i] * 122, r = h3(i, 3, 5) * 10 - 5; D[i * 4] = k + r; D[i * 4 + 1] = k * 0.985 + r; D[i * 4 + 2] = k * 0.95 + r; D[i * 4 + 3] = 255; } }), hgt = cv(N, N, (D) => { for (let i = 0; i < N * N; i++) { D[i * 4] = D[i * 4 + 1] = D[i * 4 + 2] = H[i] * 255; D[i * 4 + 3] = 255; } });
  // falling water: long strands, thick and thin, torn open between; drops in them
  const veil = (seed, open) => cv(256, 512, (D, w, h) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = x / w, v = y / h, bend = 0.5 * wn(u * 6, v * 3, 6, 3, seed + 5), a = wn(u * 14 + bend, v * 3, 14, 3, seed), b = wn(u * 42 + bend * 2, v * 7, 42, 7, seed + 1), c = wn(u * 96, v * 26, 96, 26, seed + 2), k = a * 0.5 + b * 0.34 + c * 0.26, al = ss(open, open + 0.3, k), i = (y * w + x) * 4, g = 196 + 59 * ss(0.4, 0.8, b * 0.6 + c * 0.4); D[i] = g * 0.975; D[i + 1] = g * 0.99; D[i + 2] = g; D[i + 3] = al * 255; } });
  // foam under it: cells of it, whiter to the middle
  const foam = cv(256, 256, (D, w) => { for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const u = x / w * 2 - 1, v = y / w * 2 - 1, r = hyp(u, v), i = (y * w + x) * 4, k = Math.abs(vn(u * 7 + 9, v * 7 + 9, 21) - 0.5) * 2, q = Math.abs(vn(u * 17 + 9, v * 17 + 9, 22) - 0.5) * 2, al = clamp(1.25 - r * 1.5 - Math.min(k, q) * 1.5 * (0.35 + r), 0, 1) * ss(1, 0.8, r); D[i] = D[i + 1] = D[i + 2] = 250; D[i + 3] = al * 235; } });
  const sheet = (c, op) => new THREE.MeshStandardMaterial({ map: tex(c), transparent: true, opacity: op, depthWrite: false, roughness: 0.42, metalness: 0, vertexColors: true, side: THREE.DoubleSide });
  MAT = { rock: new THREE.MeshStandardMaterial({ map: tex(rock), normalMap: tex(normalFromHeight(hgt, 2.6), false), normalScale: new THREE.Vector2(1.1, 1.1), vertexColors: true, roughness: 0.78, metalness: 0 }), core: sheet(veil(31, 0.3), 0.96), flood: sheet(veil(63, 0.16), 0), spray: sheet(veil(47, 0.52), 0.85), foam: new THREE.MeshStandardMaterial({ map: tex(foam), transparent: true, depthWrite: false, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }) }; return MAT;
}
/** The water runs (once a picture, for all of them). rain: 0 to 1, and the broad ones, which come down in strands, swell to one brown-white curtain. */
export function runFalls(dt, rain = 0) { if (!MAT) return; { const F = MAT.flood, k = clamp(rain * 1.15, 0, 0.94); F.opacity += (k - F.opacity) * Math.min(1, dt * 0.25); F.visible = F.opacity > 0.03; F.color.setRGB(0.9, 0.84, 0.74); F.map.offset.y = (F.map.offset.y + dt * 1.4) % 1; } MAT.core.map.offset.y = (MAT.core.map.offset.y + dt * 1.15) % 1; MAT.spray.map.offset.y = (MAT.spray.map.offset.y + dt * 1.65) % 1; }

// ---------------------------------------------------------------- one of them
// (one broad enough to fill a valley: its rock comes down into the banks on either side, or it stood across the river like a dam)
const shoulder = (f, a) => f.yB + f.h * (1 - 0.74 * ss(10, 20, f.w) * ss(f.w / 2 + 0.5, half(f) - 5.5, a));
// its outline from the side: [u, y] from the stream above over each step to the pool
function outline(f) { const P = [[U0, f.yT - 0.9], [U0 + 2.5, f.yT + 0.02]], n = f.n, at = (k) => (n === 1 ? UF : 5 + (UF - 5) * k / (n - 1)); for (let k = 0; k < n; k++) { const u = at(k), y = f.yT - k * f.h / n, y1 = y - f.h / n; P.push([u - 0.7, y], [u, y - 0.35], [u + 0.35, y1 + (k < n - 1 ? 0.25 : -1.4)]); if (k < n - 1) P.push([u + 1.1, y1]); } return P; }
const walk = (P, step) => { const out = []; let s = 0; for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], [c, d] = P[i], l = hyp(c - a, d - b), m = Math.max(1, Math.round(l / step)), nu = -(d - b) / l, ny = (c - a) / l; for (let k = i === 1 ? 0 : 1; k <= m; k++) out.push({ u: a + (c - a) * k / m, y: b + (d - b) * k / m, nu, ny, s: s + l * k / m }); s += l; } for (let i = 1; i + 1 < out.length; i++) { const p = out[i], q = out[i + 1], x = p.nu + q.nu, y = p.ny + q.ny, l = hyp(x, y) || 1; if (p.nu * q.nu + p.ny * q.ny < 0.99) { p.nu = x / l; p.ny = y / l; } } return out; };
const bowl = (f, v) => { const k = clamp(Math.abs(v) / half(f), 0, 1); return k * k * 6.5; };   // (its sides stand forward of it)
function rockWall(f, step) {
  const Q = walk(outline(f), step), hw = half(f), M = Math.round(hw * 2 / step), P = [], C = [], T = [], I = [], W = M + 1, seed = Math.round(Math.abs(f.x)) % 9973, lip = f.w / 2;
  for (let i = 0; i < Q.length; i++) for (let j = 0; j <= M; j++) {
    const q = Q[i], v = (j / M * 2 - 1) * hw, a = Math.abs(v), chan = 1 - ss(lip - 1.5, lip + 1.5, a), big = fbm(v / 5.2 + 40, q.s / 4.4, seed), fine = fbm(v / 1.5 + 9, q.s / 1.7, seed + 5), crag = Math.abs(vn(v / 2.6 + 7, q.s / 3.4, seed + 9) - 0.5) * 2;
    const o = (big - 0.42) * 2.7 * (1 - chan * 0.55) + (fine - 0.5) * 0.9 - crag * 0.5 * (1 - chan * 0.5), up = ss(lip + 0.6, lip + 4.5, a) * (0.5 + big * 1.5) * (1 - 0.8 * ss(10, 20, f.w)) * (q.ny > 0.5 ? 1 : 0.7), edge = ss(hw - 8, hw, a); let u = q.u + q.nu * o + bowl(f, v) * ss(U0 + 2, 3, q.u), y = q.y + q.ny * o * (1 - chan * 0.75) * 0.8 + up;
    // (its ends go back into the hillside, whose own slope between the two levels lies behind it: they stood there like the ends of a wall)
    if (edge > 0) { y -= edge * (q.u < 2 ? 3 : q.ny > 0.5 ? 1.6 : 0.6); u += (Math.min(u, -12 + 20 * clamp((f.yT - y) / f.h, 0, 1)) - u) * edge; } if (i === 0) y -= 0.6; y = Math.min(y, shoulder(f, a) + (f.w > 12 ? (big - 0.4) * 8 * ss(lip + 1, lip + 4, a) : 0) + 2.6 * (1 - 0.75 * ss(10, 20, f.w)) + 0.3); P.push(u, v, y); const fl = ss(lip + 0.5, lip + 3, a) * ss(10, 20, f.w), sg = Math.sign(v) || 1; T.push((v + (bowl(f, v) + (u - q.u - q.nu * o - bowl(f, v)) * -0.9 * fl) * sg) / 4.2, (q.s * (1 - fl) - y * fl) / 4.2);   /* (its shoulders run back and down: the picture laid on them as they lie, not drawn out like combed hair) */
    // wet and black beside the water, moss where it's damp and lies open, dry and pale outside
    const wet = 1 - ss(lip - 1, lip + 4.5, a + (big - 0.5) * 3), flat = ss(0.15, 0.75, q.ny + (fine - 0.5) * 0.7), moss = clamp((flat * 0.85 * ss(0.3, 0.55, fine + big * 0.35) + ss(0.5, 0.72, fbm(v / 2.3 + 3, q.s / 2.3, seed + 31)) * 0.6) * ss(lip - 0.5, lip + 1.4, a) * (1.25 - ss(lip + 5, hw, a) * 0.7) * (1 - 0.55 * fl) - 0.5 * fl * ss(0.55, 0.35, big), 0, 1), k = (0.34 + big * 0.42) * (1 - wet * 0.5), m = 0.55 + fine * 0.9; C.push(k * 0.9 * (1 - moss) + 0.16 * m * moss, k * 0.88 * (1 - moss) + 0.27 * m * moss, k * 0.82 * (1 - moss) + 0.055 * m * moss);
  }
  for (let i = 0; i + 1 < Q.length; i++) for (let j = 0; j < M; j++) { const a = i * W + j, b = a + 1, c = a + W, d = c + 1; I.push(a, c, b, b, c, d); } return { P, C, T, I };
}
function veil(f, step, off, wide, seed, full) {
  const part = f.w > 12 && !full ? (v, s) => ss(0.34, 0.5, vn(v / (f.w / 9) + 40, 1.5, 77) * 0.8 + vn(v / 1.7 + 40, s / 9, 78) * 0.2) : () => 1, Q = walk(outline(f), step).filter((q) => q.u > U0 + 1.5 && q.y > f.yB - 0.35), M = Math.max(6, Math.round(f.w * wide)), P = [], C = [], T = [], I = [], W = M + 1; let top = f.yT, run = 0; Q.forEach((q, i) => {
    run += (i ? q.s - Q[i - 1].s : 0) / (q.nu > 0.5 ? 9 : 5.5);
    const inn = (f.vs || 0) * (1 - ss(U0 + 1, -5, q.u)); if (q.ny > 0.85) top = q.y; const fall = Math.max(0, top - q.y), w = f.w / 2 * wide * (0.9 + 0.2 * vn(q.s / 6, 1, seed) + Math.min(0.3, fall * 0.012)), sway = (vn(q.s / 9, 5, seed + 3) - 0.5) * 1.4; for (let j = 0; j <= M; j++) { const t = j / M * 2 - 1, v = t * w + sway * (q.nu > 0.5 ? 1 : 0.3), lump = vn(v / 1.1, q.s / 2.2, seed + 1), o = off + 0.3 + lump * 0.45 + Math.min(1.5, fall * 0.07) * (q.nu > 0.3 ? 1 : 0.4);
      P.push(q.u + q.nu * o + bowl(f, v) * ss(U0 + 2, 3, q.u), v + inn, q.y + q.ny * o * 0.62); T.push(v / 7.5 + seed * 0.13, -run); const a = ss(1, 0.62, Math.abs(t) + (lump - 0.5) * 0.35) * ss(0, 3, i) * (q.ny > 0.85 ? 0.62 : part(v, q.s)), s = q.ny > 0.85 ? 0.62 : 0.94 + lump * 0.06; C.push(s * 0.95, s * 0.985, s, a); }
  }); for (let i = 0; i + 1 < Q.length; i++) for (let j = 0; j < M; j++) { const a = i * W + j, b = a + 1, c = a + W, d = c + 1; I.push(a, b, c, b, d, c); } return { P, C, T, I };
}
export class TileFalls {
  constructor(tile) { this.t = tile; this.all = of(tile); this.cols = []; this.places = []; }   // (places: where visitors stand and sit looking at it - Leisure.js)
  _at(f, e, n) { return uv(f, -(this.t.E0 + e), this.t.N0 + n); }
  /** Is (e, n) in the rock, the water or the pool of one (m: and round about)? */
  near(e, n, m = 0) { for (const f of this.all) { const [u, v] = this._at(f, e, n), R = pool(f); if (u > U0 - 2 - m && u < UF + 7 + m && Math.abs(v) < half(f) + m) return true; if (u > 0 && hyp(u - UF - R * 0.7, v) < R + 2.5 + m) return true; if (u > 0 && u < UF + R * 2 + 16 && Math.abs(v) < 4.5 + m) return true; } return false; }
  /** Is (e, n) where the water falls? The stream on the map isn't drawn there: it ran down the slope beside it. */
  cuts(e, n) { for (const f of this.all) { const [u, v] = this._at(f, e, n); if (u > U0 + 4 && u < UF + 3 && Math.abs(v) < half(f) + 10) return true; } return false; }
  lay(pre, hidden) { for (const f of this.all) for (let i = 0; i < pre.length; i++) if (pre[i].ring?.length > 2) { const [u, v] = this._at(f, pre[i].ce, pre[i].cn); if (hyp(u - 12, v) < REACH(f) + 24) hidden[i] = 1; } }
  // the rock one stands on, or comes up against
  floorAt(x, z, y = 1e9) { for (const f of this.all) { if (f.yT === undefined) continue; const [u, v] = uv(f, x, z), a = Math.abs(v); if (a > half(f) - 1 || u < U0 + 2) continue; const b = u - bowl(f, v) * ss(U0 + 2, 3, u), P = f.steps; if (!P || b > P[P.length - 1].u) continue; for (const s of P) if (b <= s.u) { const h = Math.min(s.y + ss(f.w / 2 + 0.6, f.w / 2 + 4.5, a) * 2, shoulder(f, a) + 1.6); return y > h - 1.3 ? h : -Infinity; } } return -Infinity; }
  build(M, opts = {}) {
    if (!this.all.length || typeof document === 'undefined') return []; const t = this.t, m = materials(), out = [], low = opts.low; for (const f of this.all) { if (f.yT === undefined) continue;
      const X = f.x + t.E0, Z = f.z - t.N0, rx = f.fz, rz = -f.fx, to = (u, v) => [X + f.fx * u + rx * v, Z + f.fz * u + rz * v], R = rng(Math.round(Math.abs(f.x * 3 + f.z))), n = f.n, at = (k) => (n === 1 ? UF : 5 + (UF - 5) * k / (n - 1)); { let bd = 5; f.vs = 0; for (const c of t._canals?.() || []) for (const [e, q] of c.run) { const [u, v] = this._at(f, e, q), d = Math.abs(u - U0 - 3); if (d < bd && Math.abs(v) < half(f)) { bd = d; f.vs = v; } } } f.steps = Array.from({ length: n }, (_, k) => ({ u: at(k), y: f.yT - k * f.h / n }));
      const geo = ({ P, C, T, I }, cs) => { const g = new THREE.BufferGeometry(), p = new Float32Array(P.length); for (let i = 0; i < P.length; i += 3) { const [x, z] = to(P[i], P[i + 1]); p[i] = x; p[i + 1] = P[i + 2]; p[i + 2] = z; } g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, cs)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); g.computeVertexNormals(); return g; };
      const rocks = [geo(rockWall(f, low ? 1.25 : 0.85), 3)], solid = (u, v, hu, hv, top) => { const [x, z] = to(u, v); t.colliders.push({ cx: x - t.E0, cz: z + t.N0, hx: hv, hz: hu, cos: Math.cos(f.yaw), sin: Math.sin(f.yaw), angle: f.yaw, h: top, kind: 'rock', minX: Infinity, maxX: 0, minZ: 0, maxZ: 0, _q: 0 }); };
      // (solid, a step at a time; its sides stand forward)
      const hw = half(f); f.steps.forEach((s, k) => { const u1 = s.u - 0.3, u0 = k ? f.steps[k - 1].u - 0.3 : U0 + 3; solid((u0 + u1) / 2, 0, (u1 - u0) / 2, hw * 0.55, s.y - 0.1); for (const sd of [-1, 1]) solid((u0 + u1) / 2 + 3.2, sd * hw * 0.77, (u1 - u0) / 2 + 0.6, hw * 0.2, Math.min(s.y + 1.2, shoulder(f, hw * 0.77) + 1)); });
      // boulders: a ring about the pool, open where the stream runs out of it, and on down the stream
      const r = pool(f), pu = UF + r * 0.7, B = []; for (let k = 0, m0 = Math.round(13 + f.w * 0.9); k < m0; k++) { const a = (k + R() * 0.7) / m0 * TAU, c = Math.cos(a); if (c > 0.9 || c < -0.72) continue; const q = r * (0.98 + R() * 0.3); B.push([pu + c * q, Math.sin(a) * q, 0.5 + R() * R() * 1.6]); } for (let k = 0; k < 12 + f.w * 0.5; k++) B.push([pu + r + R() * 34, (R() - 0.5) * (7 + f.w * 0.5), 0.25 + R() * R() * 1.1]); for (let k = 0; k < 5 + f.w * 0.3; k++) B.push([UF + 1 + R() * 2.5, (R() - 0.5) * f.w * 1.5, 0.5 + R() * 1.1]);
      const ico = new THREE.IcosahedronGeometry(1, low ? 1 : 2); for (const [u, v, s] of B) { const [x, z] = to(u, v), y = Math.max(f.yB, t.heightAt(-x, z)), g = ico.clone(), p = g.attributes.position, c = [], sd = Math.floor(R() * 900), sx = 0.9 + R() * 0.5, sy = 0.55 + R() * 0.3, sz = 0.8 + R() * 0.5, ya = R() * TAU, ca = Math.cos(ya), sa = Math.sin(ya); for (let i = 0; i < p.count; i++) { let a = p.getX(i), b = p.getY(i), d = p.getZ(i); const k = 0.74 + fbm(a * 1.3 + 5 + d, b * 1.3 + 5 - d * 0.5, sd) * 0.55, mo = ss(0.25, 0.85, b + (vn(a * 3 + 9, d * 3 + 9, sd) - 0.5) * 0.9) * (u < pu + r + 12 ? 1 : 0.6), q = (0.2 + k * 0.24) * (b < -0.1 ? 0.55 : 1); a *= k * s * sx; b *= k * s * sy; d *= k * s * sz; p.setXYZ(i, x + a * ca + d * sa, y + b + s * sy * 0.2, z - a * sa + d * ca); c.push(q * 0.9 * (1 - mo) + 0.13 * mo, q * 0.88 * (1 - mo) + 0.22 * mo, q * 0.82 * (1 - mo) + 0.05 * mo); }
        g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.deleteAttribute('normal'); g.computeVertexNormals(); rocks.push(g.index ? g.toNonIndexed() : g); if (s > 0.75) solid(u, v, s * 0.8, s * 0.8, y + s * sy); }
      const rk = new THREE.Mesh(mergeGeometries(rocks.map((g) => (g.index ? g.toNonIndexed() : g))), m.rock); rk.name = 'fall_rock'; rk.castShadow = !!opts.shadows; rk.receiveShadow = true; out.push(rk);
      for (const [mat, off, wide, sd, full] of [...(low && f.h > 30 ? [[m.core, 0, 1, 3], [m.spray, 0.45, 1.12, 8]] : [[m.core, 0, 1, 3], [m.core, 0.22, 0.72, 5], [m.spray, 0.45, 1.12, 8]]), ...(f.w > 12 ? [[m.flood, 0.34, 1.08, 12, 1]] : [])]) { const g = geo(veil(f, low ? 1.5 : 1, off, wide, sd, full), 4), o = new THREE.Mesh(g, mat); o.name = 'fall_water'; o.renderOrder = 3 + off; o.receiveShadow = true; out.push(o); }
      // the pool, and the foam where the water comes down
      { const K = 36, p = [], I = [], [cx, cz] = to(pu, 0); p.push(cx, f.yB + 0.3, cz); for (let k = 0; k < K; k++) { const a = k / K * TAU, q = r * (1.06 + 0.14 * vn(k * 0.7, 3, 4)) * (Math.cos(a) < -0.5 ? 1.25 : 1), [x, z] = to(pu + Math.cos(a) * q, Math.sin(a) * q); p.push(x, f.yB + 0.3, z); I.push(0, 1 + (k + 1) % K, 1 + k); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(I); g.computeVertexNormals(); if (g.attributes.normal.getY(0) < 0) { g.setIndex(I.reverse()); g.computeVertexNormals(); } g.setAttribute('aSea', new THREE.BufferAttribute(new Uint8Array(K + 1), 1, true)); const o = new THREE.Mesh(g, M.klWater || M.water); o.name = 'water'; out.push(o);
        for (const [a, du, k] of [[f.w * 0.72 + 2.4, 1.6, 0.34], [f.w * 0.5 + 3.4, 3.4, 0.33]]) { const [x, z] = to(UF + du, 0), q = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).scale(a * 2, 1, Math.min(a, 7) * 1.7).rotateY(f.yaw).translate(x, f.yB + k, z), h = new THREE.Mesh(q, m.foam); h.name = 'fall_foam'; h.renderOrder = 2; out.push(h); } }
      // where one looks at it from: a railing, a bench, its name
      if (M.worship && f.en) { const sits = [], K = new Kit(), look = (u, v, more) => { const [x, z] = to(u, v), [a, b] = to(UF, v * 0.3); sits.push({ x: x - t.E0, z: z + t.N0, yaw: Math.atan2(a - x, b - z), ...more }); }, g = (u, v) => { const x = f.x + f.fx * u + rx * v, z = f.z + f.fz * u + rz * v; return t.heightAt(-x - t.E0, z - t.N0); }; for (const sd of [1, -1]) { let u0 = 0, v0 = 0, best = 5.5; for (const du of f.w > 12 ? [0, 6, 12, 20, 30, 42, -14, -24, -34, -42] : [0, 6, 12, 20, 30, 42]) for (let k = 0; k < 16; k++) { const a = Math.max(UF + 12, pu + r + 9 + du), b = sd * (f.w / 2 + 8 + k * 3), H = [g(a, b - 4), g(a, b + 4), g(a + 3.2, b), g(a - 1, b)], lo = Math.min(...H), q = Math.max(...H) - lo + Math.abs(du) * 0.03 + k * 0.05; /* (dry, and as level and as near as there is) */ if (lo > f.yB + 1 && q < best) { best = q; u0 = a; v0 = b; } } if (!u0) continue; const P = [-4, -2, 0, 2, 4].map((k) => [u0 - Math.abs(k) * 0.12, v0 + k]); if (P.some(([u, v]) => off(below(t, f), u, v) < 3.4 || t.onRoad?.(-(to(u, v)[0]), to(u, v)[1], 0.5, -1, 9))) continue;
        P.forEach(([u, v], i) => { const [x, z] = to(u, v), y = g(u, v); bar(K, [x, y - 0.4, z], [x, y + 1.08, z], 0.045, 0x56616a, 6); if (i) { const [a, b] = P[i - 1], [c, d] = to(a, b), e = g(a, b); for (const h of [1.05, 0.6]) bar(K, [c, e + h, d], [x, y + h, z], 0.035, 0x56616a, 6); } }); solid(u0, v0, 0.12, 4, Math.max(...P.map((p) => g(...p))) + 1.1);
        for (const q of [-3.3, -2.4, -0.9, 0.2, 1.4, 3.1]) look(u0 + 0.55 - Math.abs(q) * 0.12, v0 + q); for (const q of [-0.5, 0.45]) look(u0 + 3.2, v0 + q, { h: 0.52, y: g(u0 + 3.2, v0) });
        { const [x, z] = to(u0 + 3.2, v0), y = g(u0 + 3.2, v0); K.box(1.9, 0.09, 0.44, x, y + 0.47, z, 0x6b4a2c, f.yaw); for (const q of [-0.7, 0.7]) K.box(0.14, 0.5, 0.4, x + rx * q, y + 0.22, z + rz * q, 0x8d877a, f.yaw); }
        { const [x, z] = to(u0 - 0.3, v0 + sd * 5.6), y = g(u0 - 0.3, v0 + sd * 5.6); K.box(3.3, 1.0, 0.08, x, y + 2.1, z, 0x23402c, f.yaw); for (const q of [-1.4, 1.4]) K.box(0.1, 1.9, 0.1, x + rx * q, y + 0.9, z + rz * q, 0x3c4346, f.yaw); if (t.sta) for (const k of [0, Math.PI]) { const a = f.yaw + k; t.sta.signs.push([x + Math.sin(a) * 0.06, y + 2.1, z + Math.cos(a) * 0.06, 3.1, 0.86, 1, null, [f.ml || 'വെള്ളച്ചാട്ടം', f.en.toUpperCase()], ['#23402c', '#ffffff', '#f2e7b0'], a]); t.sta.signs[t.sta.signs.length - 1].m = new THREE.Matrix4(); } } break; }
        if (sits.length) this.places.push({ key: `fall${Math.round(f.x)}`, kind: 'falls', x: sits[0].x, z: sits[0].z, r: 12, sits, lines: [], busy: 0.8, most: Math.round(sits.length * 0.8) });
        if (K.L.length) { const o = new THREE.Mesh(together(K.L), M.worship.paint); o.name = 'fall_rail'; o.castShadow = !!opts.shadows; o.receiveShadow = true; out.push(o); } }
    } return out;
  }
}
// ---------------------------------------------------------------- what it does while one's there: mist, drops, its roar
export class FallsAlive {
  constructor(game) { this.game = game; this.t = 0; this.f = null; this.acc = 0; }
  update(dt) {
    const g = this.game, W = g.world; if (!W.kerala || !DATA) return; runFalls(dt, Math.max(g.env?.state?.rain || 0, (g.env?.storm || 0))); const p = g.focusState; if ((this.t -= dt) <= 0) { this.t = 1; const q = nearestFall(p.x, p.z); this.f = q && q.d < 420 && q.f.yT !== undefined ? q.f : null; }
    const f = this.f, d = f ? hyp(f.x + f.fx * UF - p.x, f.z + f.fz * UF - p.z) : 1e9; g.audio?.setFall?.(f && !g.interiors?.active ? clamp((1 - d / 260), 0, 1) ** 2 * clamp(0.35 + f.h * f.w / 420, 0.35, 1) : 0, clamp(d / 200, 0, 1)); if (!f || d > 170 || g.rm?.preset?.particles === 0) return;
    const X = g.fx, S = X?.mist || X?.steam; if (!S) return; const k = clamp(1.25 - d / 150, 0.25, 1) * (g.preset?.particles ?? 0.6); this.acc += dt * (9 + Math.min(20, f.w * 0.6 + f.h * 0.2)) * k; const r = () => Math.random() - 0.5; while (this.acc > 1) { this.acc--;
      const up = Math.random() < 0.35, v = r() * f.w * 1.1, u = UF + 1.5 + Math.random() * 3.5, y = up ? f.yB + Math.random() * f.h * 0.5 : f.yB + 0.4; S.emit(f.x + f.fx * u + f.fz * v, y, f.z + f.fz * u - f.fx * v, f.fx * (0.8 + Math.random() * 1.4) + r() * 0.9, up ? -0.5 : 0.7 + Math.random() * 1.5, f.fz * (0.8 + Math.random() * 1.4) + r() * 0.9, (1.5 + Math.random() * 2) * (1 + f.w / 45), 3.6 + Math.random() * 3, 3, 1.15); }
    // (drops, near by only)
    if (d < 60 && X.splash?.emit && Math.random() < dt * 40 * k) for (let i = 0; i < 2; i++) { const v = r() * f.w, u = UF + 1 + Math.random() * 1.5; X.splash.emit(f.x + f.fx * u + f.fz * v, f.yB + 0.45, f.z + f.fz * u - f.fx * v, f.fx * (1 + Math.random() * 2.5) + r() * 2, 2 + Math.random() * 2.8, f.fz * (1 + Math.random() * 2.5) + r() * 2, 0.5 + Math.random() * 0.4, 0.07, 0xe8f2f6); }
  }
}
