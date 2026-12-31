// The ground off the road, close by, as it really is: the map's survey has a height every 16 m and the land between was a smooth sheet. Here it gets what
// a wheel feels and an eye sees: hollows and humps, washed-out gullies, stones and roots, each kind of country its own; none on a road, a yard, a floor, by
// a house or at the water, so that nothing built stands in it. Two grids that move with you, addressed round a torus (only what came into them is worked out
// again): a coarse one (a point every metre, a hundred and twenty metres round you) with how rough each place is and what it's made of, and a fine one (a
// point every 25 cm) that the wheels stand on. What tyres press into it (Deform.js) is kept while you're about and taken off both alike: what is seen
// (WildView.js) is what is driven on (Rig.js). No drawing in here: it runs in Node too.
import { C, TILE, LU_COLOR } from '../kerala/Classes.js';
import { DeformGrid } from './phys/Deform.js';
import { rocksOf, topOf, SQ } from './Rocks.js';

export const FINE = 0.25, NF = 256, COARSE = 1, NC = 256;   // m a cell, cells a side
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, wrap = (i, n) => ((i % n) + n) % n;
const h2 = (i, j, k) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
// smooth noise, 0 to 1
export const vn = (x, z, k = 1) => { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (h2(i, j, k) * (1 - a) + h2(i + 1, j, k) * a) * (1 - b) + (h2(i, j + 1, k) * (1 - a) + h2(i + 1, j + 1, k) * a) * b; };

// each kind of country: how high its humps stand over its hollows (m), how stony or rooty (m), and what the ground is: grass, leaf litter, bare rock, mud
// (how readily a hollow holds it), sand; what's left is the red earth itself
const KIND = {
  [C.land]: [0.34, 0.05, 0.55, 0.1, 0.02, 0.35, 0], [C.paddy]: [0.07, 0.02, 0.5, 0, 0, 0.95, 0], [C.grove]: [0.2, 0.04, 0.34, 0.42, 0, 0.3, 0], [C.forest]: [0.5, 0.09, 0.14, 0.72, 0.03, 0.45, 0],
  [C.grass]: [0.26, 0.03, 0.88, 0.02, 0.03, 0.3, 0], [C.sand]: [0.26, 0.015, 0.03, 0, 0, 0, 1], [C.rock]: [0.6, 0.16, 0.12, 0.02, 0.8, 0, 0], [C.scrub]: [0.42, 0.08, 0.42, 0.1, 0.12, 0.3, 0],
  [C.wetland]: [0.16, 0.03, 0.55, 0.1, 0, 1, 0], [C.town]: [0.05, 0.015, 0.4, 0.05, 0, 0.1, 0], [C.religious]: [0.03, 0.01, 0.35, 0.05, 0, 0, 0],
};
const NONE = [0, 0, 0.3, 0.05, 0, 0, 0], NK = 7, FAR = Object.fromEntries(Object.entries(LU_COLOR).map(([k, c]) => [k, [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))]));   // (FAR: the land's own colour from far off)

/** The relief of a place (x, z) whose humps are A m high and whose stones r: m over the bare survey, never less than none. */
export function relief(x, z, A, r) {
  if (A <= 0) return 0;
  // (broad swells, the humps and hollows a car rocks over, and what a wheel climbs; every so often a channel the rain has cut)
  const a = vn(x / 10.3, z / 10.3, 3), b = vn(x / 4.1 + 7.7, z / 4.1, 5), c = vn(x / 1.5, z / 1.5 + 3.1, 7), g = Math.abs(vn(x / 17 + b * 0.35, z / 17, 11) - 0.5), cut = 1 - ss(0.012, 0.06, g);
  let h = A * (0.44 * a + 0.4 * b + 0.16 * c) * (1 - 0.6 * cut);
  if (r > 0.02) { const s = vn(x / 0.62, z / 0.62, 13); h += r * ss(0.62, 0.9, s); }   // (a stone's back, a root)
  return h;
}

/** An earth track's own shape at (x, z), d m off its middle, m how much of one it is (0 to 1): two ruts trodden by years of wheels, the hump between them, holes
 * the rain stands in. coarse: for a grid too wide to hold a rut, their mean. More or less than the survey: the track's old flat strip makes way for it. */
export function worn(d, x, z, m, coarse = false) {
  if (m <= 0) return 0; const q = Math.abs(d) - 0.76, hole = ss(0.62, 0.82, vn(x / 6.5, z / 6.5, 53)), deep = 0.03 + 0.06 * vn(x / 13, z / 13, 51);
  const rut = coarse ? 0.25 : Math.exp(-(q * q) / 0.045), hump = coarse ? 0.2 : Math.exp(-(d * d) / 0.13);
  return m * (hump * 0.075 * (0.4 + vn(x / 3, z / 3, 55)) - deep * rut - hole * 0.1 * Math.exp(-(q * q) / 0.6) + 0.05 * (vn(x / 1.3, z / 1.3, 57) - 0.5));
}

export class Patch {
  constructor(world) {
    this.world = world; this.i0 = this.k0 = NaN; this.c0 = this.d0 = NaN;   // (the first cell of each window)
    // the coarse grid: the bare ground's height, its relief on it, how high its humps stand, how stony; what it's made of (grass, litter, rock, damp / sand, how far from anything built, how steep, -)
    // (four to a point, as a texture has them: they're drawn from too)
    this.CT = new Float32Array(NC * NC * 4); this.CK = new Uint8Array(NC * NC * 4); this.CX = new Uint8Array(NC * NC * 4); this.CL = new Uint8Array(NC * NC * 4); this.CS = new Uint8Array(NC * NC); this.CD = new Float32Array(NC * NC);   // (CS and FS: 0 not known, 1 known; CD: how far off the middle of an earth track, + to its left)
    this.FT = new Float32Array(NF * NF * 4); this.FS = new Uint8Array(NF * NF);   // the fine one: what's drawn, how deep the rut in it, what a tyre stands on, -
    this.rowsC = new Uint8Array(NC); this.rowsF = new Uint8Array(NF);   // (rows changed since they were last drawn)
    this.ruts = new DeformGrid(); this.wet = 0; this.todoC = []; this.todoF = []; this.stones = new Map(); this.ready = false; this.farC = 0; this.farF = 0;   // (how far round you each is known)
  }

  // ---- what a place is
  // everything about (x, z) that's the same whoever asks: into o: b the bare ground, A, r, w[7], free 0..1
  look(x, z, y, o) {
    const W = this.world, t = W.tileAt(x, z); if (!t && this._none(x, z)) { o.b = W.bareHeight(x, z, y) || 0; o.free = o.m = o.slope = 0; o.track = 9; for (let i = 0; i < NK; i++) o.w[i] = 0; o.l?.set(FAR[0]); return true; } if (!t?.ready || !t.cls) return false;
    const e = -x - t.E0, n = z - t.N0; o.b = t.heightAt(e, n); o.free = 0; const w = o.w; for (let i = 0; i < NK; i++) w[i] = NONE[i];
    const free = W.wildAt(t, e, n, x, z, this.near, (this.roads ||= { paved: 0, track: 0, hw: 0 })), D = this.roads, m = 1 - ss(D.hw - 0.1, D.hw + 2.1, Math.abs(D.track)), gx = t.heightAt(e + 3, n) - t.heightAt(e - 3, n), gz = t.heightAt(e, n + 3) - t.heightAt(e, n - 3), sl = Math.sqrt(gx * gx + gz * gz) / 6; o.track = clamp(D.track, -9, 9); o.m = free > 0 ? m : 0;
    let far = false;   // (on an earth track: at the road's own level)
    if (o.m > 0) { const d = Math.abs(D.track), out = d - (D.hw - 0.25), k = out > 0 && d > 0.01 ? out / d : 0; let h = W.bareHeight(x + D.ue * k, z - D.un * k, y); if (d > 0.2 && free > 0.4) h += clamp(W.bareHeight(x + D.ue, z - D.un, y) - h, -1.7, 1.7) * ss(0.4, 1, free); if (Math.abs(h - o.b) < 1.5 + 1.15 * sl * Math.abs(D.track)) o.b += (h - 0.04 - o.b) * o.m; else { o.m = 0; far = true; } }   // (level from side to side, as one's cut into a hill, by the height of its middle; beside it: at the level of its edge, less and less of it: a bank. Cut into a slope that's higher on one side, lower on the other)
    // (blended over the raster's own squares, 8 m: no kind of country begins at a ruled line)
    const px = e / 7.8125 - 0.5 + (vn(x / 6, z / 6, 21) - 0.5) * 1.1, pz = n / 7.8125 - 0.5 + (vn(x / 6, z / 6, 23) - 0.5) * 1.1, i = Math.floor(px), k = Math.floor(pz), u = px - i, v = pz - k, l = o.l; for (let q = 0; q < NK; q++) w[q] = 0; if (l) l[0] = l[1] = l[2] = 0;
    for (let q = 0; q < 4; q++) { const s = (q & 1 ? u : 1 - u) * (q & 2 ? v : 1 - v), c = t.classAt((i + (q & 1) + 0.5) * 7.8125, (k + (q >> 1) + 0.5) * 7.8125), K = KIND[c] || NONE; for (let j = 0; j < NK; j++) w[j] += K[j] * s; if (l) { const L = FAR[c] || FAR[0]; l[0] += L[0] * s; l[1] += L[1] * s; l[2] += L[2] * s; } }
    // (steeper ground: the turf gives out, earth and rock show; and it isn't soft)
    o.slope = sl;
    const st = ss(0.45, 1, sl); w[2] *= 1 - 0.7 * st; w[3] *= 1 - 0.6 * st; w[4] = Math.min(1, w[4] + 0.6 * st * ss(0.35, 0.6, vn(x / 7, z / 7, 31))); w[5] *= 1 - ss(0.1, 0.22, sl);
    if (o.m > 0) { const q = o.m, H = ss(0.6, 0.85, vn(x / 6.5, z / 6.5, 53)), to = (i, v) => { w[i] += (v - w[i]) * q; }; to(0, 0.05); to(1, 0.02); to(2, 0.42); w[3] *= 1 - 0.75 * q; w[4] *= 1 - 0.85 * q; to(5, 0.1 + 0.62 * H); }
    const fr = far ? 0 : free; o.free = fr; w[0] *= fr; w[1] *= fr; return true;   // (a track on a bank well above the land, or cut deep into it: left as it's built)
  }

  // the open sea, past the map's edge: there never will be a tile
  _none(x, z) { const W = this.world; return !!W.tileSet && !W.tileSet.has(W.key(Math.floor(-x / TILE), Math.floor(z / TILE))); }

  // keeps both windows round (x, z), y: the height of who's there. most: ms it may take
  // fine: is the fine one wanted (not at speed on a road, where it would be worked out for nothing)
  update(x, z, y, most = 1.2, fine = true) {
    const c0 = Math.floor(x / COARSE) - NC / 2, d0 = Math.floor(z / COARSE) - NC / 2, i0 = Math.floor(x / FINE) - NF / 2, k0 = Math.floor(z / FINE) - NF / 2; this.y = y;
    if (!(Math.abs(c0 - this.c0) + Math.abs(d0 - this.d0) < 4)) this._move('C', c0, d0); if (fine && !(Math.abs(i0 - this.i0) + Math.abs(k0 - this.k0) < 8)) this._move('F', i0, k0);
    const t0 = performance.now(); this._work('C', x, z, t0, most * 0.6); if (fine) this._work('F', x, z, t0, most);
    this._pressed(); this.ready = this.known(x, z, 5);
    let a = NC / 2 - 6, b = (NF / 2 - 2) * FINE; const mx = x / COARSE, mz = z / COARSE, fx = x / FINE, fz = z / FINE; for (const q of this.todoC) a = Math.min(a, Math.max(Math.abs((q[0] + 0.5) * 16 - mx), Math.abs((q[1] + 0.5) * 16 - mz)) - 9); for (const q of this.todoF) b = Math.min(b, (Math.max(Math.abs((q[0] + 0.5) * 16 - fx), Math.abs((q[1] + 0.5) * 16 - fz)) - 9) * FINE); this.farC = Math.max(0, a); this.farF = fine ? Math.max(0, b) : 0;
  }
  // what tyres have pressed since: into the fine grid's picture
  _pressed() {
    const L = this.ruts.takeDirty(); if (!L) return; for (const key of L) { const [x0, z0, x1, z1] = DeformGrid.bounds(key); for (let k = Math.max(this.k0, Math.floor(z0 / FINE)); k <= Math.min(this.k0 + NF - 1, Math.ceil(z1 / FINE)); k++) { const r = wrap(k, NF); let any = false; for (let i = Math.max(this.i0, Math.floor(x0 / FINE)); i <= Math.min(this.i0 + NF - 1, Math.ceil(x1 / FINE)); i++) { const s = (r * NF + wrap(i, NF)) * 4 + 1, d = this.ruts.get(i * FINE, k * FINE); if (Math.abs(d - this.FT[s]) > 1e-4) { this.FT[s] = d; any = true; } } if (any) this.rowsF[r] = 1; } }
  }
  // the window's new place: the cells that came into it, nearest first, to be worked out
  _move(g, a, b) {
    const c = g === 'C', N = c ? NC : NF, S = c ? this.CS : this.FS, oa = c ? this.c0 : this.i0, ob = c ? this.d0 : this.k0, L = [];
    const all = !(Math.abs(a - oa) < N && Math.abs(b - ob) < N); if (c) { this.c0 = a; this.d0 = b; } else { this.i0 = a; this.k0 = b; }
    if (all) S.fill(0);
    else for (let k = b; k < b + N; k++) { const kin = k >= ob && k < ob + N; for (let i = a; i < a + N; i++) { if (kin && i >= oa && i < oa + N) { i = oa + N - 1; continue; } S[wrap(k, N) * N + wrap(i, N)] = 0; } }
    // (in squares of 16 by 16 cells)
    const B = 16, lack = (p, q) => { for (let k = Math.max(q * B, b); k < Math.min(q * B + B, b + N); k++) for (let i = Math.max(p * B, a); i < Math.min(p * B + B, a + N); i++) if (!S[wrap(k, N) * N + wrap(i, N)]) return true; return false; }, x0 = Math.floor(a / B), x1 = Math.floor((a + N - 1) / B), z0 = Math.floor(b / B), z1 = Math.floor((b + N - 1) / B), mx = a + N / 2, mz = b + N / 2;
    for (let q = z0; q <= z1; q++) for (let p = x0; p <= x1; p++) if (lack(p, q)) L.push([p, q, Math.max(Math.abs((p + 0.5) * B - mx), Math.abs((q + 0.5) * B - mz))]); L.sort((p, q) => p[2] - q[2]); if (c) this.todoC = L; else this.todoF = L;
  }
  /** Something was laid out within r of (x, z): the ground there to be worked out again */
  redo(x, z, r) {
    for (const [N, M, S, T, a, b] of [[NC, COARSE, this.CS, this.todoC, this.c0, this.d0], [NF, FINE, this.FS, this.todoF, this.i0, this.k0]]) { if (!(a === a)) continue; const Q = new Set(); for (let k = Math.max(b, Math.floor((z - r) / M)); k <= Math.min(b + N - 1, Math.ceil((z + r) / M)); k++) for (let i = Math.max(a, Math.floor((x - r) / M)); i <= Math.min(a + N - 1, Math.ceil((x + r) / M)); i++) { S[wrap(k, N) * N + wrap(i, N)] = 0; Q.add(`${Math.floor(i / 16)},${Math.floor(k / 16)}`); } for (const q of Q) { const [p, s] = q.split(',').map(Number); if (!T.some((o) => o[0] === p && o[1] === s)) T.unshift([p, s, 0]); } }
  }
  _work(g, x, z, t0, most) {
    const T = g === 'C' ? this.todoC : this.todoF; let n = 0; const later = []; if (this['hold' + g] > 0 && T.length === this['had' + g]) { this['hold' + g]--; return; }
    this.stop = t0 + most; while (T.length) { const q = T.shift(), r = g === 'C' ? this._coarse(q[0], q[1]) : this._fine(q[0], q[1]); if (r === 2) { T.unshift(q); break; } if (!r) later.push(q); if (performance.now() > this.stop) break; }   /* (2: out of time part of the way through one) */
    // (nothing to be done with those left yet, their map still being made: another look a quarter of a second on)
    this['hold' + g] = later.length && !T.length ? 12 : 0; if (later.length) T.push(...later); this['had' + g] = T.length;
  }
  _coarse(p, q) {
    const o = (this._o ||= { b: 0, free: 0, slope: 0, w: new Float64Array(NK), l: new Float64Array(3) }), N = NC; let all = true; this.world.collision.query(p * 16 - 7, q * 16 - 7, p * 16 + 23, q * 16 + 23, this.near ||= []);
    for (let k = Math.max(q * 16, this.d0); k < Math.min((q + 1) * 16, this.d0 + N); k++) { if (performance.now() > this.stop) return 2; for (let i = Math.max(p * 16, this.c0); i < Math.min((p + 1) * 16, this.c0 + N); i++) {
      const s = wrap(k, N) * N + wrap(i, N); if (this.CS[s]) continue; const x = i * COARSE, z = k * COARSE; if (!this.look(x, z, this.y, o)) { all = false; continue; }
      const w = o.w, m = vn(x / 7.7, z / 7.7, 41), damp = w[5] * Math.max(o.m, ss(0.52, 0.3, vn(x / 10.3, z / 10.3, 3) * 0.55 + vn(x / 4.1 + 7.7, z / 4.1, 5) * 0.45));   // (mud where the hollows are)
      const g = clamp(w[2] * (0.55 + 0.9 * m), 0, 1), l = clamp(w[3] * (0.7 + 0.5 * vn(x / 3.3, z / 3.3, 43)), 0, 1), sum = g + l + w[4] + w[6], f = sum > 1 ? 1 / sum : 1;
      const T = this.CT; T[s * 4] = o.b; T[s * 4 + 1] = relief(x, z, w[0], w[1]) + worn(o.track, x, z, o.m, true); this.CD[s] = o.track; T[s * 4 + 2] = w[0]; T[s * 4 + 3] = w[1];
      this.CK[s * 4] = g * f * 255; this.CK[s * 4 + 1] = l * f * 255; this.CK[s * 4 + 2] = w[4] * f * 255; this.CK[s * 4 + 3] = clamp(damp, 0, 1) * 255;
      this.CL[s * 4] = o.l[0]; this.CL[s * 4 + 1] = o.l[1]; this.CL[s * 4 + 2] = o.l[2]; this.CL[s * 4 + 3] = 255;
      this.CX[s * 4] = w[6] * f * 255; this.CX[s * 4 + 1] = o.free * 255; this.CX[s * 4 + 2] = o.m * 255; this.CX[s * 4 + 3] = 128 + clamp(o.track, -3.9, 3.9) * 32; this.CS[s] = 1; this.rowsC[wrap(k, N)] = 1;
    } }
    return all;
  }
  // Are these four metres by four all somebody else's - tar, a yard, a street of shops? Then there's nothing to be worked out here (it was, every quarter of a metre of a whole town,
  // and one's own work for a picture was half as long again there). null: not known yet
  _others(p, q) {
    const N = NC, S = this.CS, X = this.CX; for (let k = q * 4 - 2; k <= q * 4 + 6; k++) for (let i = p * 4 - 2; i <= p * 4 + 6; i++) { if (i < this.c0 || k < this.d0 || i >= this.c0 + N || k >= this.d0 + N) return null; const s = wrap(k, N) * N + wrap(i, N); if (!S[s]) return null; if (X[s * 4 + 1] > 0) return false; } return true;
  }
  _fine(p, q) {
    const N = NF, W = this.world; let all = true; const none = this._others(p, q); if (none === null) return false;
    if (none) { const T = this.FT, C = this.CT; for (let k = Math.max(q * 16, this.k0); k < Math.min((q + 1) * 16, this.k0 + N); k++) { const r = wrap(k, N), cr = wrap(Math.round(k * FINE), NC) * NC; for (let i = Math.max(p * 16, this.i0); i < Math.min((p + 1) * 16, this.i0 + N); i++) { const s = r * N + wrap(i, N); this.FS[s] = 2; T[s * 4] = T[s * 4 + 2] = C[(cr + wrap(Math.round(i * FINE), NC)) * 4]; T[s * 4 + 1] = T[s * 4 + 3] = 0; } this.rowsF[r] = 1; } return true; }   // (2: as the world has it)
    for (let k = Math.max(q * 16, this.k0); k < Math.min((q + 1) * 16, this.k0 + N); k++) { if (performance.now() > this.stop) return 2; for (let i = Math.max(p * 16, this.i0); i < Math.min((p + 1) * 16, this.i0 + N); i++) {
      const s = wrap(k, N) * N + wrap(i, N); if (this.FS[s]) continue; const x = i * FINE, z = k * FINE, t = W.tileAt(x, z); if (!t && this._none(x, z)) { const T4 = this.FT; T4[s * 4] = T4[s * 4 + 2] = W.bareHeight(x, z, this.y) || 0; T4[s * 4 + 1] = T4[s * 4 + 3] = 0; this.FS[s] = 1; this.rowsF[wrap(k, N)] = 1; continue; } if (!t?.ready) { all = false; continue; }
      const y = this.lay(x, z); if (y === null) { all = false; continue; } const R = this._R, free = R[4], own = R[5], top = this._rock(x, z); if (top === null) { all = false; continue; } const T4 = this.FT; T4[s * 4] = y; T4[s * 4 + 1] = this.ruts.chunks.size ? this.ruts.get(x, z) : 0;
      T4[s * 4 + 2] = free > 0.36 ? y : W.bareHeight(x, z, this.y) + own;   /* (what's drawn there, where it's this that's drawn: Hole.js) */ T4[s * 4 + 3] = 0; if (top > T4[s * 4 + 2]) { T4[s * 4 + 2] = top; T4[s * 4 + 3] = 1; } this.FS[s] = 1; this.rowsF[wrap(k, N)] = 1;
    } }
    return all;
  }
  /** The ground at (x, z) as it's drawn, before anything pressed it or lay on it; null: not known yet. (_R[5]: its relief alone) */
  lay(x, z) {
    const t = this.world.tileAt(x, z); if (!t?.ready || !this._rough(x, z)) return null; const R = this._R, h = R[5] = relief(x, z, R[0], R[1]) + worn(R[3], x, z, R[2]); return R[6] + h;
  }
  /** The boulders of a square (Rocks.js), the ground under each last; null: not known yet. */
  rocks(i, k) { const q = i * 100003 + k; let L = this.stones.get(q); if (L) return L; L = rocksOf(this, i, k); if (!L) return null; for (const r of L) { const y = this.lay(r[0], r[1]); if (y === null) return null; r[8] = y; } if (this.stones.size > 1500) this.stones.clear(); this.stones.set(q, L); return L; }
  // the top of one at (x, z); null: not known yet
  _rock(x, z) {
    let h = -Infinity; const a = Math.floor((x - 1.6) / SQ), b = Math.floor((x + 1.6) / SQ), c = Math.floor((z - 1.6) / SQ), d = Math.floor((z + 1.6) / SQ); for (let i = a; i <= b; i++) for (let k = c; k <= d; k++) { const L = this.rocks(i, k); if (!L) return null; for (const r of L) { const t = topOf(r, x, z, r[8]); if (t > h) h = t; } } return h;
  }
  /** Is it a boulder that's stood on at (x, z)? */
  stone(x, z) { const i = Math.round(x / FINE), k = Math.round(z / FINE); return i >= this.i0 && k >= this.k0 && i < this.i0 + NF && k < this.k0 + NF && this.FT[(wrap(k, NF) * NF + wrap(i, NF)) * 4 + 3] > 0; }
  // how rough and stony it is at (x, z), out of the coarse grid; false: not known yet
  _rough(x, z) {
    const N = NC, i = Math.floor(x), k = Math.floor(z), u = x - i, v = z - k, R = (this._R ||= [0, 0, 0, 0, 0, 0, 0]); if (i < this.c0 || k < this.d0 || i + 1 >= this.c0 + N || k + 1 >= this.d0 + N) return false;
    const a = wrap(i, N), b = wrap(i + 1, N), c = wrap(k, N) * N, d = wrap(k + 1, N) * N; if (!this.CS[c + a] || !this.CS[c + b] || !this.CS[d + a] || !this.CS[d + b]) return false; const A = this.CT;
    for (let q = 0; q < 2; q++) R[q] = (A[(c + a) * 4 + 2 + q] * (1 - u) + A[(c + b) * 4 + 2 + q] * u) * (1 - v) + (A[(d + a) * 4 + 2 + q] * (1 - u) + A[(d + b) * 4 + 2 + q] * u) * v;
    R[6] = (A[(c + a) * 4] * (1 - u) + A[(c + b) * 4] * u) * (1 - v) + (A[(d + a) * 4] * (1 - u) + A[(d + b) * 4] * u) * v;   // (6: the bare ground, a track's own bed and banks in it; the survey's points are 60 m apart)
    // (2: how much of an earth track it is, 3: how far off its middle, 4: how free)
    const X = this.CX, D = this.CD, d0 = D[c + a], d1 = D[c + b], d2 = D[d + a], d3 = D[d + b]; R[4] = ((X[(c + a) * 4 + 1] * (1 - u) + X[(c + b) * 4 + 1] * u) * (1 - v) + (X[(d + a) * 4 + 1] * (1 - u) + X[(d + b) * 4 + 1] * u) * v) / 255;
    R[2] = ((X[(c + a) * 4 + 2] * (1 - u) + X[(c + b) * 4 + 2] * u) * (1 - v) + (X[(d + a) * 4 + 2] * (1 - u) + X[(d + b) * 4 + 2] * u) * v) / 255; if (R[2] > 0) { if (Math.max(d0, d1, d2, d3) - Math.min(d0, d1, d2, d3) > 3) R[2] = 0; else R[3] = (d0 * (1 - u) + d1 * u) * (1 - v) + (d2 * (1 - u) + d3 * u) * v; } return true;
  }
  known(x, z, r) { for (const [a, b] of [[0, 0], [r, r], [-r, r], [r, -r], [-r, -r]]) { const i = Math.floor((x + a) / FINE), k = Math.floor((z + b) / FINE); if (i < this.i0 || k < this.k0 || i >= this.i0 + NF || k >= this.k0 + NF || !this.FS[wrap(k, NF) * NF + wrap(i, NF)]) return false; } return true; }

  // ---- what stands on it asks
  /** The ground at (x, z) for everybody and everything about, h: how high it is there without this. */
  over(x, z, h) {
    const i = Math.floor(x), k = Math.floor(z); if (!(i >= this.c0 && k >= this.d0 && i + 1 < this.c0 + NC && k + 1 < this.d0 + NC)) return h;
    const f = Math.floor(x / FINE), g = Math.floor(z / FINE); if (f >= this.i0 && g >= this.k0 && f + 1 < this.i0 + NF && g + 1 < this.k0 + NF) { const y = this.height(x, z, h); return Math.abs(y - h) < (this.CX[(wrap(k, NC) * NC + wrap(i, NC)) * 4 + 2] > 0 ? 4.5 : 1.3) ? y : h; }   // (a track's banks; else, what's far above or below is another thing's: a bridge's, a deck's)
    if (!this._rough(x, z)) return h; const R = this._R; if (R[0] <= 0 && R[2] <= 0) return h; return (R[2] > 0 && Math.abs(R[6] - h) < 4.5 ? R[6] : h) + relief(x, z, R[0], R[1]) + (R[2] > 0 ? worn(R[3], x, z, R[2]) : 0) - (this.ruts.chunks.size ? this.ruts.get(x, z) : 0);
  }
  /** What a tyre stands on (m), y the height it's at. */
  height(x, z, else_) {
    const N = NF, f = x / FINE, g = z / FINE, i = Math.floor(f), k = Math.floor(g), u = f - i, v = g - k; if (!(i >= this.i0 && k >= this.k0 && i + 1 < this.i0 + N && k + 1 < this.k0 + N)) return else_ ?? this.world.bareHeight(x, z, this.y);
    const a = wrap(i, N), b = a + 1 === N ? 0 : a + 1, cr = wrap(k, N), c = cr * N, d = (cr + 1 === N ? 0 : cr + 1) * N, S = this.FS, H = this.FT; if ((S[c + a] & S[c + b] & S[d + a] & S[d + b]) !== 1) return else_ ?? this.world.bareHeight(x, z, this.y);
    const h = (H[(c + a) * 4 + 2] * (1 - u) + H[(c + b) * 4 + 2] * u) * (1 - v) + (H[(d + a) * 4 + 2] * (1 - u) + H[(d + b) * 4 + 2] * u) * v; return this.ruts.chunks.size ? h - this.ruts.get(x, z) : h;
  }
  /** How free of anything built (0 on a road or a yard, 1 open country), and what it's made of, at (x, z): into o. */
  kind(x, z, o) {
    const N = NC, i = Math.round(x), k = Math.round(z); if (!(i >= this.c0 && k >= this.d0 && i < this.c0 + N && k < this.d0 + N)) return null; const s = wrap(k, N) * N + wrap(i, N); if (!this.CS[s]) return null;
    const K = this.CK, X = this.CX; o.grass = K[s * 4] / 255; o.litter = K[s * 4 + 1] / 255; o.rock = K[s * 4 + 2] / 255; o.damp = K[s * 4 + 3] / 255; o.sand = X[s * 4] / 255; o.free = X[s * 4 + 1] / 255; o.track = X[s * 4 + 2] / 255; return o;
  }
  /** Is it this that's drawn at (x, z)? (Hole.js) */
  lies(x, z) { const N = NC, i = Math.round(x), k = Math.round(z); if (!(i >= this.c0 && k >= this.d0 && i < this.c0 + N && k < this.d0 + N)) return false; const s = wrap(k, N) * N + wrap(i, N); return !!this.CS[s] && this.CX[s * 4 + 1] > 92; }
  /** How muddy, 0 to 1, a place this damp is with the ground this wet (0 dry, 1 after hours of rain). */
  static mud(damp, wet) { return ss(0.72, 0.94, damp + wet * 0.62 - (damp < 0.05 ? 1 : 0)); }
}
