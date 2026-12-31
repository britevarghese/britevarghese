// Kerala's houses in the world: which of a tile's buildings are homes with room for it, in what manner each is built (VillaPlans.js), its yard and car porch; from afar its walls and its roof as part of the
// tile, near by the whole house, drawn up beside the game (VillaWorker.js) as one comes within reach and let go behind.
import * as THREE from 'three';
import { villaMaterial, villaGeometry } from './VillaMaterial.js';
import { PALETTES, build } from './VillaPlans.js';
import { simple, convex, outset, rects } from './VillaShapes.js';

const hyp = (a, b) => Math.sqrt(a * a + b * b), R0 = (s) => { let h = (s >>> 0) || 1; const f = () => ((h = (Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0) / 4294967296); f(); f(); return f; };
// how far each preset draws them, and with everything on them
const REACH = { veryLow: [55, 0, 0], low: [80, 0, 34], medium: [125, 26, 70], high: [190, 60, 120], ultra: [260, 95, 170] };

// (cars Kerala's traffic has, so their models are there; a Polo stood in some, never loaded: nothing to see and one walked into it). Length, width
const CARS_AT_HOME = [['dzire', 4.0, 1.735], ['brezza', 4.0, 1.79], ['m800', 3.34, 1.44], ['ertiga', 4.4, 1.735], ['scorpio', 4.66, 1.92], ['thar', 3.99, 1.82], ['dzire', 4.0, 1.735]];

/** Is this footprint a home's? Its walls square to each other, of a size, not a sliver. area: m2; floors. Gives { style, seed, wall, tile, u: [ue, un], r: [a0, a1, b0, b1] its rectangle along u and across it } or null */
export function homeOf(ring, area, floors, tiled, seed) {
  const n = ring.length; if (area < 42 || area > 420 || n > 12 || floors > 3) return null; let L0 = 0, ue = 1, un = 0; for (let i = 0; i < n; i++) { const [e1, n1] = ring[i], [e2, n2] = ring[(i + 1) % n], l = hyp(e2 - e1, n2 - n1); if (l > L0) { L0 = l; ue = (e2 - e1) / l; un = (n2 - n1) / l; } }
  for (let i = 0; i < n; i++) { const [e1, n1] = ring[i], [e2, n2] = ring[(i + 1) % n], l = hyp(e2 - e1, n2 - n1); if (l < 1.2) continue; const c = Math.abs(((e2 - e1) * ue + (n2 - n1) * un) / l); if (c > 0.08 && c < 0.9968) return null; }
  let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const [e, q] of ring) { const a = e * ue + q * un, b = -e * un + q * ue; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); } const w = a1 - a0, d = b1 - b0; if (Math.min(w, d) < 4.6 || area / (w * d) < 0.72) return null;
  const R = R0(seed), q = R(), style = tiled ? (q < 0.66 ? 'trad' : q < 0.8 ? 'malabar' : 'gulf') : q < 0.68 ? 'modern' : 'gulf', P = PALETTES[style]; return { style, seed, wall: R() < 0.86 ? P[Math.floor(R() * P.length)] : [0xf3dfd0, 0xdfe9dc, 0xf3e9b9, 0xd9e3ec, 0xeed9c0][Math.floor(R() * 5)], age: R() ** 1.6 * 0.85, u: [ue, un], r: [a0, a1, b0, b1] };
}

/** A home whose outline is no plain rectangle, or that's very small or very big: crooked, an L, a U, a wedge between two lanes. Under tiles where four corners or square ones allow it, else a flat roof of its own shape. odd: the parts its roof is over, four corners each ([e, n], as its walls run), or [] for a flat one */
export function oddHome(ring, area, floors, tiled, seed) {
  if (area < 23 || area > 1400 || floors > 3 || ring.length > 36) return null; const S = simple(ring), n = S.length; if (n < 3) return null; let L0 = 0, ue = 1, un = 0, ortho = true; for (let i = 0; i < n; i++) { const [e1, n1] = S[i], [e2, n2] = S[(i + 1) % n], l = hyp(e2 - e1, n2 - n1); if (l > L0) { L0 = l; ue = (e2 - e1) / l; un = (n2 - n1) / l; } }
  let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (let i = 0; i < n; i++) { const [e1, n1] = S[i], [e2, n2] = S[(i + 1) % n], l = hyp(e2 - e1, n2 - n1), a = e1 * ue + n1 * un, b = -e1 * un + n1 * ue; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); if (l > 1) { const c = Math.abs(((e2 - e1) * ue + (n2 - n1) * un) / l); if (c > 0.09 && c < 0.9959) ortho = false; } } if (Math.min(a1 - a0, b1 - b0) < 2.9) return null;
  const R = R0(seed), q = R(), back = (a, b) => [a * ue - b * un, a * un + b * ue]; let parts = []; if (tiled || q < 0.4) { if (n === 4 && convex(S)) parts = [S]; else if (ortho) parts = (rects(S, ue, un) || []).map(([p, r, s, t]) => [back(p, s), back(r, s), back(r, t), back(p, t)]); }
  const style = parts.length ? (q < 0.3 ? 'malabar' : 'trad') : (q * 7) % 1 < 0.5 ? 'modern' : 'gulf', P = PALETTES[style]; return { style, seed, wall: R() < 0.86 ? P[Math.floor(R() * P.length)] : [0xf3dfd0, 0xdfe9dc, 0xf3e9b9, 0xd9e3ec, 0xeed9c0][Math.floor(R() * 5)], age: R() ** 1.4 * 0.9, u: [ue, un], r: [a0, a1, b0, b1], odd: parts, plot: S };
}
/** Flats, and rooms over shops. wall: the colour its painted front has from afar; street: which of its sides are shopfronts below; road: which look on to one */
/** the frame such a building is drawn in where it has no door of its own (shops): the middle of its longest side on a street */
export function frameOf(B) { const { ring, block } = B, n = ring.length; let best = null; for (let i = 0; i < n; i++) { const [e1, n1] = ring[i], [e2, n2] = ring[(i + 1) % n], l = hyp(e2 - e1, n2 - n1) || 1, sc = l + (block.road?.[i] ? 100 : 0); if (!best || sc > best.sc) best = { sc, i, e: (e1 + e2) / 2, n: (n1 + n2) / 2, ue: (e2 - e1) / l, un: (n2 - n1) / l }; } return { e: best.e, n: best.n, ue: best.ue, un: best.un, i: best.i, bare: true, out: 0, plain: null }; }
export const blockOf = (seed, wall, street, road) => ({ style: 'block', block: true, seed, wall, age: ((seed >>> 7) % 100) / 100, street, road });

const farQuads = (H, top) => {
  const t = Math.tan((H.style === 'trad' ? 30 : 25) * Math.PI / 180), y = top - 0.08, P = [], U = [], I = [], D = (a, b) => hyp(b[0] - a[0], b[1] - a[1]), m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], face = (p, q, r, s, l, i0, i1, sl) => { const o = P.length / 3; for (const v of [p, q, r, s]) P.push(-v[0], v[2], v[1]); U.push(0, 0, l / 3.2, 0, i1 / 3.2, sl / 2.4, i0 / 3.2, sl / 2.4); I.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  for (const Q of H.odd) { const O = outset(Q, 0.78), [A, B, C, E] = O, w = (D(A, B) + D(C, E)) / 2, l = (D(B, C) + D(E, A)) / 2, long = w >= l, M1 = long ? m(E, A) : m(A, B), M2 = long ? m(B, C) : m(C, E), L = D(M1, M2), H2 = Math.min(w, l) / 2, e = Math.min(H2, L / 2), yR = y + H2 * t, k = (f) => [M1[0] + (M2[0] - M1[0]) * f, M1[1] + (M2[1] - M1[1]) * f, yR], R1 = k(e / L), R2 = k(1 - e / L), g = (v) => [v[0], v[1], y], sl = H2 / Math.cos(Math.atan(t)), [a, b, c, d] = [A, B, C, E].map(g); if (long) { face(a, b, R2, R1, w, e, w - e, sl); face(c, d, R1, R2, w, e, w - e, sl); face(b, c, R2, R2, l, H2, H2, sl); face(d, a, R1, R1, l, H2, H2, sl); } else { face(b, c, R2, R1, l, e, l - e, sl); face(d, a, R1, R2, l, e, l - e, sl); face(a, b, R1, R1, w, H2, H2, sl); face(c, d, R2, R2, w, H2, H2, sl); } }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); G.setIndex(I); return G;
};
/** its roof from afar: four slopes over the rectangle with their eaves (tile's own coordinates: x = -e, z = n) */
export function farRoof(H, top) {
  if (H.style !== 'trad' && H.style !== 'malabar') return null; if (H.odd) return H.odd.length ? farQuads(H, top) : null; const [ue, un] = H.u, ov = 0.9, [a0, a1, b0, b1] = [H.r[0] - ov, H.r[1] + ov, H.r[2] - ov, H.r[3] + ov], w = a1 - a0, d = b1 - b0, t = Math.tan((H.style === 'trad' ? 30 : 25) * Math.PI / 180), h = Math.min(w, d) / 2, long = w >= d, y = top - 0.08, yR = y + h * t, at = (a, b, q) => [-(a * ue - b * un), q, a * un + b * ue], m = (b0 + b1) / 2, k = (a0 + a1) / 2;
  const A = at(a0, b0, y), B = at(a1, b0, y), C = at(a1, b1, y), D = at(a0, b1, y), R1 = long ? at(a0 + h, m, yR) : at(k, b0 + h, yR), R2 = long ? at(a1 - h, m, yR) : at(k, b1 - h, yR), P = [], U = [], I = [], sl = h / Math.cos(Math.atan(t)), face = (p, q, r, s, l, i0, i1) => { const o = P.length / 3; P.push(...p, ...q, ...r, ...s); U.push(0, 0, l / 3.2, 0, i1 / 3.2, sl / 2.4, i0 / 3.2, sl / 2.4); I.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  if (long) { face(A, B, R2, R1, w, h, w - h); face(C, D, R1, R2, w, h, w - h); face(B, C, R2, R2, d, h, h); face(D, A, R1, R1, d, h, h); } else { face(B, C, R2, R1, d, h, d - h); face(D, A, R1, R2, d, h, d - h); face(A, B, R1, R1, w, h, h); face(C, D, R2, R2, w, h, h); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
}

/** The yard before a door at P (Porches.js): a car porch on one side of the sit-out where there's room for one, and what's paved. out(q, s): the place q out from the wall and s along it; bad(e, n): on a road, in water, off the tile */
export function yardOf(tile, B, P, { L, c, out, bad, building, wall, g0 }) {
  const H = B.home, R = R0(H.seed ^ 0x5bd1e995), Y = { a: -Math.max(1.5, P.sw + 0.35), b: Math.max(1.5, P.sw + 0.35), z1: P.d + P.sl + 2.2 }; H.yard = Y; if (R() < 0.12) return Y;
  const order = R() < 0.5 ? [1, -1] : [-1, 1], x0 = -c, x1 = L - c; for (const side of order) for (const w of [3.3, 2.9]) {
    const near = P.hw + 0.18, a = side > 0 ? near : -near - w, b = a + w, z = 4.9; if (side > 0 ? b > x1 + 1.6 : a < x0 - 1.6) continue; let ok = true, lo = 1e9, hi = -1e9; for (let q = 0.6; q <= z + 1.7 && ok; q += 1.05) for (const s of [a - 0.1, (a + b) / 2, b + 0.1]) { const p = out(q, s); if (bad(...p) || building(...p) || wall(...p)) { ok = false; break; } const h = tile.heightAt(...p) - g0; if (q <= z + 0.6) { lo = Math.min(lo, h); hi = Math.max(hi, h); } } if (!ok || hi - lo > 0.75 || hi > -0.02 || lo < -1.6) continue;
    H.car = { a, b, side, z, y0: (lo + hi) / 2 }; Y.a = Math.min(Y.a, a - 0.15); Y.b = Math.max(Y.b, b + 0.15); Y.z1 = Math.max(Y.z1, z + 1.2); if (R() < 0.5) { const [type, l, m] = CARS_AT_HOME[Math.floor(R() * CARS_AT_HOME.length)]; H.parked = { type, hz: l / 2, hx: m / 2, color: Math.floor(R() * 12), s: (a + b) / 2, z: Math.max(2.75, l / 2 + 0.4), back: R() < 0.6 }; } return Y;
  } return Y;
}

/** The whole plan of a house for the draughtsman, plain numbers only: it goes to another thread. B: the building as KeralaTile has it, with its porch */
export function planOf(tile, B) {
  const H = B.home || B.block, Q = B.porch, { ue, un } = Q, nr = B.ring.length, pts = B.ring.map(([e, n], i) => { const [e2, n2] = B.ring[(i + 1) % nr], l = hyp(e2 - e, n2 - n) || 1, de = (e2 - e) / l, dn = (n2 - n) / l; let shut = 0; for (const f of [0.2, 0.5, 0.8]) if (tile.inBuilding(e + (e2 - e) * f + dn * 0.55, n + (n2 - n) * f - de * 0.55, 0.05)) shut++;   /* (a neighbour's wall right against this one: no windows in it) */
      return [(e - Q.e) * ue + (n - Q.n) * un, (e - Q.e) * un - (n - Q.n) * ue, H.block ? B.bays[i] : 0, (shut > 1 ? 1 : 0) | (H.street?.[i] ? 2 : 0) | (H.road?.[i] ? 4 : 0)]; }), w = [1e9, -1e9], z = [1e9, -1e9]; for (const [a, b] of pts) { w[0] = Math.min(w[0], a); w[1] = Math.max(w[1], a); z[0] = Math.min(z[0], b); z[1] = Math.max(z[1], b); }
  const out = (q, s) => [Q.e + un * q + ue * s, Q.n - ue * q + un * s], free = (q, s) => !tile.inBuilding(...out(q, s), 0.05), m = (a, b, k) => a + (b - a) * k, side = (f) => [0.12, 0.5, 0.88].every(f) ? 0.95 : 0.22, ov = [side((k) => free(m(z[0], z[1], k), w[0] - 1.15)), side((k) => free(m(z[0], z[1], k), w[1] + 1.15)), side((k) => free(z[0] - 1.15, m(w[0], w[1], k))), side((k) => free(z[1] + 1.15, m(w[0], w[1], k)))];
  const P = Q.P, T = 0.29, ns = P ? Math.round(P.sl / T) : 0, porch = P ? { hw: P.hw, d: P.d, sw: P.sw, ns, rise: P.rise || 0.16, floor: true } : { hw: 0.85, d: 0.45, sw: 0.8, ns: 0, rise: 0.16, floor: false }, C = H.car, Y = H.yard || { a: -1.4, b: 1.4, z1: 3 };
  return { style: H.style, seed: H.seed, floors: B.floors, wall: H.wall, age: H.age, w, z, pts, odd: !!H.odd, hips: H.odd?.length ? H.odd.map((q) => q.map(([e, n]) => [(e - Q.e) * ue + (n - Q.n) * un, (e - Q.e) * un - (n - Q.n) * ue])) : null, door: H.block && !Q.bare ? -pts[Q.i][0] : null, front: Q.i, base: Math.min(...B.hs) - B.g0, roof: true, ov, balcony: B.floors > 1 && porch.d >= 1.2 && porch.hw > 1.25, porch, car: C ? { a: C.a, b: C.b, side: C.side, z: C.z, y0: C.y0 } : null, yard: Y.z1 > porch.d + 0.6 ? { a: Y.a, b: Y.b, z0: Math.max(0.2, porch.d - 0.02), z1: Y.z1 } : null };
}
// The plans of a tile's houses, as numbers in one list: they wait there till one is drawn. (As objects they were 29 MB round a town, for the few dozen in sight.) A house's record in the tile: `V` is its plan, unrolled
const STYLES = ['trad', 'modern', 'gulf', 'malabar', 'block'];
export function packPlan(V, L) {
  const o = L.length, p = V.porch, C = V.car, Y = V.yard; L.push(STYLES.indexOf(V.style), V.seed & 0xffff, V.seed >>> 16, V.floors, V.wall, V.age, ...V.w, ...V.z, V.front, V.base, ...V.ov, +V.balcony, p.hw, p.d, p.sw, p.ns, p.rise, +p.floor, +!!C, C?.a || 0, C?.b || 0, C?.side || 0, C?.z || 0, C?.y0 || 0, +!!Y, Y?.a || 0, Y?.b || 0, Y?.z0 || 0, Y?.z1 || 0, +!!V.odd, V.door ?? -999, V.hips?.length || 0, V.pts.length); for (const q of V.pts) L.push(q[0], q[1], (q[2] || 0) * 8 + (q[3] || 0)); for (const q of V.hips || []) for (const v of q) L.push(v[0], v[1]); return o;
}
export function unpackPlan(A, o) {
  const g = () => A[o++], V = { style: STYLES[g()], seed: (g() | g() << 16) >>> 0, floors: g(), wall: g(), age: g(), w: [g(), g()], z: [g(), g()], front: g(), base: g(), roof: true, ov: [g(), g(), g(), g()], balcony: !!g(), porch: { hw: g(), d: g(), sw: g(), ns: g(), rise: g(), floor: !!g() } }, c = g(), C = { a: g(), b: g(), side: g(), z: g(), y0: g() }, y = g(), Y = { a: g(), b: g(), z0: g(), z1: g() }, odd = g(), door = g(), nh = g(), n = g(); V.car = c ? C : null; V.yard = y ? Y : null; V.odd = !!odd; V.door = door < -900 ? null : door; V.pts = Array.from({ length: n }, () => { const s = g(), z = g(), f = g(); return [s, z, f >> 3, f & 7]; }); V.hips = nh ? Array.from({ length: nh }, () => Array.from({ length: 4 }, () => [g(), g()])) : null; return V;
}
export class Home { constructor(o) { Object.assign(this, o); this._V = null; } get V() { return this._V ||= this.tile.plans ? unpackPlan(this.tile.plans, this.o) : null; } }
// the ground round it, every two metres, from its own floor; and how near the road is
function gridOf(v) {
  const V = v.V, Q = v.at, t = v.tile, Y = V.yard || { a: -2, b: 2, z1: 2 }, x0 = Math.min(V.w[0], Y.a) - 1.6, x1 = Math.max(V.w[1], Y.b) + 1.6, z0 = -0.6, z1 = Math.max(Y.z1, V.z[1] + 1.5) + 0.8, nx = Math.max(2, Math.ceil((x1 - x0) / 2) + 1), nz = Math.max(2, Math.ceil((z1 - z0) / 2) + 1), dx = (x1 - x0) / (nx - 1), dz = (z1 - z0) / (nz - 1), h = new Float32Array(nx * nz), r = new Float32Array(nx * nz).fill(9), R = { paved: 0, track: 0, hw: 0 };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const s = x0 + dx * i, q = z0 + dz * j, e = Q.e + Q.un * q + Q.ue * s, n = Q.n - Q.ue * q + Q.un * s; h[j * nx + i] = t.heightAt(e, n) - Q.y; R.paved = 9; R.track = 99; R.hw = 0; t.roadsBy(e, n, 9, R); r[j * nx + i] = Math.min(9, R.paved, Math.abs(R.track) - R.hw); } return { x0, z0, dx, dz, nx, nz, h, r };   // (r: how far to the edge of a road)
}

export class Villas {
  constructor(world, scene, preset, look) {
    this.world = world; this.scene = scene; this.look = look; this.group = new THREE.Group(); this.group.name = 'villas'; scene.add(this.group); this.fine = (preset?.textureSize || 0) > 256; this.mat = villaMaterial(this.fine, look); this.setPreset(preset); this.here = new Map(); this.wait = new Map(); this.done = []; this.t = 0; this.id = 0; this.stats = { made: 0, tris: 0, ms: 0 };
    try { const w = this.worker = new Worker(new URL('./VillaWorker.js', import.meta.url), { type: 'module' }); w.onmessage = (e) => this.done.push(e.data); w.onerror = (e) => { console.warn('[Villas] built on the main thread:', e.message || 'no worker'); this.worker = null; for (const [id, q] of this.wait) { q.v.asked = null; this.wait.delete(id); } }; } catch { this.worker = null; }
  }
  setPreset(p) { this.reach = REACH[p?.level] || ((p?.textureSize || 0) <= 256 ? REACH.low : p?.shadows === 'high' ? ((p?.shadowMapSize || 0) > 2048 ? REACH.ultra : REACH.high) : REACH.medium); this.shadows = !!(p?.shadows && p.shadows !== 'off'); if (this.here) for (const v of this.here.values()) if (v.mesh) v.mesh.castShadow = this.shadows; }
  _want(d) { const [R, a, b] = this.reach; return d < a ? 2 : d < b ? 1 : 0; }
  update(dt, p) {
    const U = this.mat.userData.u, W = this.world, n = W.night || 0, h = W.hour ?? 20, late = h < 5 ? 0.12 : h < 6.5 ? 0.35 : h > 23 ? 0.3 : h > 22 ? 0.65 : 1; U.uWet.value = W.wet || 0; U.uGlow.value = Math.max(0, Math.min(1, (n - 0.28) / 0.3)); U.uNight.value = late;
    // what's come back from the draughtsman: one hung up a picture, two while there's a queue
    for (let k = this.done.length > 6 ? 3 : 1; k > 0 && this.done.length; k--) this._hang(this.done.shift());
    if ((this.t -= dt) > 0) return; this.t = 0.3; for (const v of this.here.values()) if (v.mesh && !v.hid) this._plain(v, false);   // (a tile's small things come in after its houses)
    const R = this.reach[0], keep = R + 22, near = []; for (const t of W.tiles.values()) { if (!t.villas || !t.group || Math.abs(-p.x - t.E0 - 1000) > 1000 + R || Math.abs(p.z - t.N0 - 1000) > 1000 + R) continue; for (const v of t.villas) { const dx = v.x - p.x, dz = v.z - p.z, d = hyp(dx, dz) - v.r; v.d = d; if (d < R && !v.off) near.push(v); } }
    for (const [k, v] of this.here) if (v.d > keep || v.off || !v.tile.group || W.tiles.get(W.key(v.tile.tx, v.tile.tz)) !== v.tile) this._drop(k, v); near.sort((a, b) => a.d - b.d);
    for (const v of near) { if (this.wait.size >= 4) break; const l = this._want(v.d), cur = v.mesh ? v.lod : -1; if (v.asked !== null && v.asked !== undefined) continue; if (l === cur || (v.mesh && l < cur && this._want(v.d - 14) >= cur)) continue; this._ask(v, l); }
  }
  _ask(v, lod) { const id = ++this.id; v.V.grid ||= gridOf(v); v.asked = lod; if (this.worker) { this.wait.set(id, { v, lod }); this.worker.postMessage({ id, V: v.V, lod }); } else { this.wait.set(id, { v, lod }); const B = build(v.V, lod); this.done.push({ id, mesh: B.mesh, lamp: B.lamp, tris: B.tris }); } }
  _hang(m) {
    const q = this.wait.get(m.id); if (!q) return; this.wait.delete(m.id); const { v, lod } = q; v.asked = null; if (m.error) { console.error('[Villas] ' + m.error); v.off = true; return; } if (!v.tile.group || v.off) return; const t0 = performance.now(), g = villaGeometry(m.mesh, m.lamp, !!this.look);
    if (v.mesh) { const o = v.mesh.geometry; v.mesh.geometry = g; o.dispose(); } else { const M = v.mesh = new THREE.Mesh(g, this.mat), Q = v.at; M.name = 'villa'; M.castShadow = this.shadows; M.receiveShadow = true; M.matrixAutoUpdate = false; M.matrix.makeBasis(new THREE.Vector3(-Q.ue, 0, Q.un), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-Q.un, 0, -Q.ue)).scale(new THREE.Vector3(0.001, 0.001, 0.001)).setPosition(v.ox, Q.y, v.oz); M.updateMatrixWorld(true); this.group.add(M); this.here.set(v, v); v.hid = false; this._plain(v, false); }
    v.lod = lod; this.stats.made++; this.stats.tris += m.tris; this.stats.ms = Math.max(this.stats.ms, performance.now() - t0);
  }
  // the plain door, floor and steps the tile has there, away while the real ones stand
  _plain(v, on) { let any = false; for (const [k, sq, o] of v.plain || []) { const A = v.tile.near?.[k]?.[sq]; if (!A) continue; any = true; if (on) { if (v.saved?.has(k + sq + '_' + o)) A.set(v.saved.get(k + sq + '_' + o), o); } else { (v.saved ||= new Map()).set(k + sq + '_' + o, A.slice(o, o + 9)); A.fill(0, o, o + 9); } } v.hid = !on && (any || !v.plain?.length); if (any) this.world.nearProps?.again(); }
  _drop(k, v) { this.here.delete(k); if (v.mesh) { v.mesh.removeFromParent(); v.mesh.geometry.dispose(); v.mesh = null; } if (!v.off && v.tile.group) this._plain(v, true); v.saved = null; v._V = null; }
  /** a house whose front the story has given another shape: plain again */
  away(c) { for (const t of this.world.tiles.values()) for (const v of t.villas || []) if (v.box === c) { v.off = true; if (v.mesh) this._drop(v, v); return true; } return false; }
}
