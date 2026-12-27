// Kerala's railways (tools/kerala/build_rails.py): the real tracks, laid in the ground a tile at a time, and what one needs of them elsewhere: where a line goes, how high its rails lie.
// The ground is cut and banked for them after the roads' (KeralaTile._gradeRoads); where a road crosses on the level the rails come to it, over a hundred metres either way.
import * as THREE from 'three';
import { clamp } from '../core/util.js';
const hyp = (a, b) => Math.sqrt(a * a + b * b), TILE = 2000, HALF = 1.75, TOE = 2.7, ROADW = [7, 6, 4.6, 4, 3.5, 2.8, 2.6, 2.2, 1.9], RAIL = 0.17, GAUGE = 0.838;
export { RAIL };

let DATA = null, wait = null, BY = null; export const TRACKS = [], bumps = new Map();
export const railData = () => DATA;
/** The tracks, once for all: { id, kind (0 main, 1 siding, 2 metro, 3 crossover), bridge, tunnel, X: [x, z, y, s, ...] a point every 12 m or less, len }, and which each tile has. */
export function loadRails(base) {
  return (wait ||= fetch(`${base}rails.json`).then((r) => (r.ok ? r.json() : null)).then((d) => {
    if (!d) return null; BY = new Map(); d.tracks.forEach(([f, q, h], id) => { const n = h.length, P = new Float64Array(n * 3); let x = 0, z = 0, y = 0; for (let i = 0; i < n; i++) { x += q[i * 2]; z += q[i * 2 + 1]; y += h[i]; P[i * 3] = x / 10; P[i * 3 + 1] = z / 10; P[i * 3 + 2] = y / 20; }
      const T = { id, kind: f & 3, bridge: !!(f & 4), tunnel: !!(f & 8), P, X: null, len: 0 }; TRACKS.push(T); const seen = new Set(); for (let i = 1; i < n; i++) { const ax = P[i * 3 - 3], az = P[i * 3 - 2], bx = P[i * 3], bz = P[i * 3 + 1], k = Math.max(1, Math.ceil(hyp(bx - ax, bz - az) / 200)); for (let j = 0; j <= k; j++) { const E = -(ax + (bx - ax) * j / k), N = az + (bz - az) * j / k; for (const de of [-60, 60]) for (const dn of [-60, 60]) seen.add(`${Math.floor((E + de) / TILE)},${Math.floor((N + dn) / TILE)}`); } } for (const k of seen) { if (!BY.has(k)) BY.set(k, []); BY.get(k).push(id); } });
    return (DATA = d);
  }).catch((e) => { console.warn('no railways:', e.message); return null; }));
}
// a track's points, rounded: the map has one every 30 to 60 m round a bend, and a train went round it by the corner
function fine(T) {
  if (T.X) return T; const P = T.P, n = P.length / 3, out = []; let s = 0, lx = 0, lz = 0; const at = (i, k) => P[clamp(i, 0, n - 1) * 3 + k], push = (x, z, y) => { if (out.length) s += hyp(x - lx, z - lz); out.push(x, z, y, s); lx = x; lz = z; };
  for (let i = 0; i < n - 1; i++) {
    const l = hyp(at(i + 1, 0) - at(i, 0), at(i + 1, 1) - at(i, 1)), k = Math.max(1, Math.ceil(l / 12)), l0 = i ? hyp(at(i, 0) - at(i - 1, 0), at(i, 1) - at(i - 1, 1)) : l, l1 = i < n - 2 ? hyp(at(i + 2, 0) - at(i + 1, 0), at(i + 2, 1) - at(i + 1, 1)) : l;
    // (its way at each end: that of the points either side, by how near they are; along the straight at an end)
    const m = (j, la, lb) => { if (j === 0) return [(at(1, 0) - at(0, 0)) / l, (at(1, 1) - at(0, 1)) / l]; if (j === n - 1) return [(at(j, 0) - at(j - 1, 0)) / l, (at(j, 1) - at(j - 1, 1)) / l]; const a = [(at(j, 0) - at(j - 1, 0)) / la, (at(j, 1) - at(j - 1, 1)) / la], b = [(at(j + 1, 0) - at(j, 0)) / lb, (at(j + 1, 1) - at(j, 1)) / lb], q = lb / (la + lb), x = a[0] * q + b[0] * (1 - q), z = a[1] * q + b[1] * (1 - q), w = hyp(x, z) || 1; return [x / w, z / w]; }, m0 = m(i, l0, l), m1 = m(i + 1, l, l1);
    for (let j = i ? 1 : 0; j <= k; j++) { const u = j / k, u2 = u * u, u3 = u2 * u, a = 2 * u3 - 3 * u2 + 1, b = (u3 - 2 * u2 + u) * l, c = 3 * u2 - 2 * u3, d = (u3 - u2) * l; push(at(i, 0) * a + m0[0] * b + at(i + 1, 0) * c + m1[0] * d, at(i, 1) * a + m0[1] * b + at(i + 1, 1) * c + m1[1] * d, at(i, 2) + (at(i + 1, 2) - at(i, 2)) * u); }
  }
  T.X = Float64Array.from(out); T.len = s; return T;
}
export const track = (id) => fine(TRACKS[id]);
// how much the rails give way to a road that crosses them on the level, s along the track
export function bump(id, s) { const L = bumps.get(id); if (!L) return 0; let y = 0; for (const b of L) { const d = Math.abs(s - b.s); if (d < b.r) { const u = 1 - d / b.r; y += b.d * u * u * (3 - 2 * u); } } return y; }
/** s along a track -> out { x, z, y (top of the sleepers), dx, dz } */
export function onTrack(id, s, out) { const T = track(id), X = T.X; let a = 0, b = X.length / 4 - 1; s = clamp(s, 0, T.len); while (b - a > 1) { const m = (a + b) >> 1; if (X[m * 4 + 3] <= s) a = m; else b = m; } const A = a * 4, B = b * 4, l = X[B + 3] - X[A + 3] || 1, u = (s - X[A + 3]) / l; out.x = X[A] + (X[B] - X[A]) * u; out.z = X[A + 1] + (X[B + 1] - X[A + 1]) * u; out.y = X[A + 2] + (X[B + 2] - X[A + 2]) * u + bump(id, s); out.dx = (X[B] - X[A]) / l; out.dz = (X[B + 1] - X[A + 1]) / l; return out; }

/** What of the railway a tile has, in its own metres: [{ T, Q: [e, n, y, s, ...] }], reaching 60 m past its edges. */
export function railsOfTile(tx, tz) {
  if (!BY) return []; const out = [], E0 = tx * TILE, N0 = tz * TILE, M = 60; for (const id of BY.get(`${tx},${tz}`) || []) { const T = track(id), X = T.X; let Q = null; for (let i = 0; i < X.length; i += 4) { const e = -X[i] - E0, n = X[i + 1] - N0, inn = e > -M && n > -M && e < TILE + M && n < TILE + M; if (inn) { if (!Q) { Q = []; if (i) Q.push(-X[i - 4] - E0, X[i - 3] - N0, X[i - 2], X[i - 1]); } Q.push(e, n, X[i + 2], X[i + 3]); } else if (Q) { Q.push(e, n, X[i + 2], X[i + 3]); out.push({ T, Q }); Q = null; } } if (Q && Q.length > 4) out.push({ T, Q }); }
  return out;
}

/** The railway of one tile: for KeralaTile. */
export class TileRails {
  constructor(t) { this.t = t; this.runs = railsOfTile(t.tx, t.tz); this.own = []; this.G = new Map(); this.runs.forEach((r, ri) => { const Q = r.Q; for (let i = 4; i < Q.length; i += 4) { const a = Math.floor(Math.min(Q[i - 4], Q[i]) / 25), b = Math.floor(Math.max(Q[i - 4], Q[i]) / 25), c = Math.floor(Math.min(Q[i - 3], Q[i + 1]) / 25), d = Math.floor(Math.max(Q[i - 3], Q[i + 1]) / 25); for (let x = a; x <= b; x++) for (let z = c; z <= d; z++) { const k = (x + 8) * 1000 + z + 8; let L = this.G.get(k); if (!L) this.G.set(k, (L = [])); L.push(ri, i); } } }); }
  // the nearest track within dist: [how far, run, height of its bed there, s, piece] or null. (only: which kinds count)
  near(e, n, dist, only = null) {
    let bd = dist * dist, br = -1, bi = 0, bu = 0; const R = Math.ceil(dist / 25), ge = Math.floor(e / 25), gn = Math.floor(n / 25); for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) { const L = this.G.get((ge + a + 8) * 1000 + gn + b + 8); if (!L) continue; for (let j = 0; j < L.length; j += 2) { const r = this.runs[L[j]]; if (only && !only(r)) continue; const Q = r.Q, i = L[j + 1], ax = Q[i - 4], az = Q[i - 3], dx = Q[i] - ax, dz = Q[i + 1] - az, l2 = dx * dx + dz * dz || 1, u = clamp(((e - ax) * dx + (n - az) * dz) / l2, 0, 1), d = (ax + dx * u - e) ** 2 + (az + dz * u - n) ** 2; if (d < bd) { bd = d; br = L[j]; bi = i; bu = u; } } }
    if (br < 0) return null; const r = this.runs[br], Q = r.Q, s = Q[bi - 1] + (Q[bi + 3] - Q[bi - 1]) * bu; return [Math.sqrt(bd), r, Q[bi - 2] + (Q[bi + 2] - Q[bi - 2]) * bu + bump(r.T.id, s), s, bi];
  }
  // near a station's platforms? (no trees there)
  atStation(e, n) { if (!this.stn) this.stn = (DATA?.stations || []).filter((s) => s[5] !== 3).map((s) => [-s[0] - this.t.E0, s[1] - this.t.N0, s[5] === 2 ? 340 : s[5] ? 130 : 75]).filter(([a, b]) => a > -400 && b > -400 && a < TILE + 400 && b < TILE + 400); for (const [a, b, r] of this.stn) if ((a - e) ** 2 + (b - n) ** 2 < r * r) return !!this.near(e, n, 13); return false; }
  // the pieces of track in a box, as the roads' are given (KeralaTile._segsNear): [ax, az, bx, bz, half width]
  segs(e0, n0, e1, n1, hw, out) { for (const r of this.runs) { if (r.T.tunnel || r.T.bridge && r.T.kind !== 2) continue; const Q = r.Q; for (let i = 4; i < Q.length; i += 4) { const ax = Q[i - 4], az = Q[i - 3], bx = Q[i], bz = Q[i + 1]; if (Math.max(ax, bx) < e0 - hw || Math.min(ax, bx) > e1 + hw || Math.max(az, bz) < n0 - hw || Math.min(az, bz) > n1 + hw) continue; out.push(ax, az, bx, bz, hw); } } return out; }
  // where it runs over a road (one on the ground): for the flyovers (KeralaTile._roadBeneath)
  crossings(P) {
    const out = [], o = (ax, az, bx, bz, cx, cz) => (bx - ax) * (cz - az) - (bz - az) * (cx - ax); for (const r of this.runs) { if (r.T.kind === 2 || r.T.tunnel) continue; const Q = r.Q; for (let i = 4; i < Q.length; i += 4) for (let j = 1; j < P.length; j++) { const a = P[j - 1], b = P[j], d1 = o(a[0], a[1], b[0], b[1], Q[i - 4], Q[i - 3]), d2 = o(a[0], a[1], b[0], b[1], Q[i], Q[i + 1]); if ((d1 >= 0) !== (d2 >= 0) && (o(Q[i - 4], Q[i - 3], Q[i], Q[i + 1], a[0], a[1]) >= 0) !== (o(Q[i - 4], Q[i - 3], Q[i], Q[i + 1], b[0], b[1]) >= 0)) { const u = d1 / (d1 - d2), s = Q[i - 1] + (Q[i + 3] - Q[i - 1]) * u; out.push({ e: Q[i - 4] + (Q[i] - Q[i - 4]) * u, n: Q[i - 3] + (Q[i + 1] - Q[i - 3]) * u, r, s, y: Q[i - 2] + (Q[i + 2] - Q[i - 2]) * u }); } } } return out;
  }
  // the ground cut and banked for the tracks, once the roads are in it
  grade() {
    const t = this.t, H = t.h, N = t.gn, S = t.gs; this.level = []; this.spans = [];
    // where roads cross: on the level the rails come to the road; over one, they're lifted clear of it (a bus is 3.1 m high); under a flyover, cut down for the wires
    for (const [ri, r] of t.roads.entries()) {
      if (r.flags & 4 || r.cls > 8 || r.pts.length < 2) continue; for (const c of this.crossings(r.pts)) {
        const y = t._surfAt(r, c.e, c.n), edge = Math.min(c.e, c.n, TILE - c.e, TILE - c.n), id = c.r.T.id; if (!(y > -1e9) || edge < 0) continue; const now = bump(id, c.s), up = c.y + now - y; let d = 0, kind = 'level';
        if (up < -2.6) { if (up > -5.6) d = -5.6 - up; kind = 'below'; } else if (c.r.T.bridge || up > 2) { if (up < 4.7) d = 4.7 - up; kind = 'under'; } else d = 0.115 - RAIL - up;
        if (Math.abs(d) > 0.004) { let L = bumps.get(id); if (!L) bumps.set(id, (L = [])); if (!L.some((b) => Math.abs(b.s - c.s) < 14)) L.push({ s: c.s, d: clamp(d, -4, 4.7), r: clamp(edge * 0.95, 8, kind === 'level' ? 130 : 220), t }); }
        if (kind === 'under' && !c.r.T.bridge) this.spans.push({ id, s: c.s, r: (ROADW[r.cls] ?? 3) + 5 }); if (kind !== 'below') this.level.push({ e: c.e, n: c.n, id, s: c.s, ri, under: kind === 'under' });
      }
    }
    const inner = TOE + S * 1.45, far = inner + 30, W = new Float32Array(N * N).fill(1e9), Y = new Float32Array(N * N);
    for (const r of this.runs) { const T = r.T; if (T.kind === 2 || T.tunnel || T.bridge) continue; const Q = r.Q; for (let i = 4; i < Q.length; i += 4) { if (this.spans.length && this.over(T, (Q[i - 1] + Q[i + 3]) / 2)) continue; const ax = Q[i - 4], az = Q[i - 3], dx = Q[i] - ax, dz = Q[i + 1] - az, l2 = dx * dx + dz * dz || 1, ya = Q[i - 2] + bump(T.id, Q[i - 1]), yb = Q[i + 2] + bump(T.id, Q[i + 3]); const i0 = Math.max(0, Math.ceil((Math.min(ax, Q[i]) - far) / S)), i1 = Math.min(N - 1, Math.floor((Math.max(ax, Q[i]) + far) / S)), j0 = Math.max(0, Math.ceil((Math.min(az, Q[i + 1]) - far) / S)), j1 = Math.min(N - 1, Math.floor((Math.max(az, Q[i + 1]) + far) / S)); for (let j = j0; j <= j1; j++) for (let k = i0; k <= i1; k++) { const e = k * S, n = j * S, u = clamp(((e - ax) * dx + (n - az) * dz) / l2, 0, 1), d = hyp(ax + dx * u - e, az + dz * u - n); if (d < far && d < W[j * N + k]) { W[j * N + k] = d; Y[j * N + k] = ya + (yb - ya) * u; } } } }
    for (let j = 0; j < N; j++) for (let k = 0; k < N; k++) { const q = j * N + k, d = W[q]; if (d >= far) continue; const top = Y[q] - 0.4 + Math.max(0, d - TOE) * 0.03, e = k * S, n = j * S, rim = k === 0 || j === 0 || k === N - 1 || j === N - 1, road = !rim && t.nearRoad(e, n, S * 1.05, 8); if (H[q] > top) { if (road && d > 13) continue; H[q] = d <= inner ? top : Math.min(H[q], top + (d - inner) * 0.75); } else if (!road) { const w = d <= 9 ? 1 : clamp(1 - (d - 9) / (8 + (top - H[q]) * 1.7), 0, 1); H[q] += (top - H[q]) * w; } }
  }
  drop() { for (const [k, L] of bumps) { const q = L.filter((b) => b.t !== this.t); if (q.length) bumps.set(k, q); else bumps.delete(k); } }
  // is it a bridge there: one the map has, or where a road goes under
  over(T, s) { return T.bridge || !!this.spans?.some((q) => q.id === T.id && Math.abs(q.s - s) < q.r); }
  // on foot, at the wheel: the bed one stands on. (y: how high one is: under a bridge it isn't one's ground. On a road the road's own surface rules)
  bedAt(e, n, y) { const q = this.near(e, n, TOE); if (!q || q[1].T.tunnel) return -Infinity; const br = this.over(q[1].T, q[3]); if (!br && q[1].T.kind !== 2 && this.t.onRoad(e, n, 0.25, -2, 8)) return -Infinity; const top = q[2] - Math.max(0, q[0] - HALF) * 0.55; return br || q[1].T.kind === 2 ? (y !== undefined && y > top - 1.2 ? top : -Infinity) : top; }

  // ---- what one sees of it: [meshes]. mats: { bed, steel, mast }
  *build(mats, due) {
    const bed = { p: [], u: [], x: [] }, st = { p: [], c: [], x: [] }, gd = { p: [], x: [] }, wire = [], masts = [], t = this.t, inside = (e, n) => e >= 0 && n >= 0 && e < TILE && n < TILE; const row = (B, a, b, n) => { for (let i = 0; i < n - 1; i++) B.x.push(a + i, a + i + 1, b + i, a + i + 1, b + i + 1, b + i); };
    for (const r of this.runs) {
      if (due()) yield 'tile:rails'; const T = r.T, Q = r.Q; if (T.tunnel) continue; const metro = T.kind === 2; let lb = -1, ls = -1, lg = -1, lm = null, lw = null;
      for (let i = 0; i < Q.length; i += 4) {
        const e = Q[i], n = Q[i + 1], s = Q[i + 3], a = i ? i - 4 : i, b = i + 4 < Q.length ? i + 4 : i, l = hyp(Q[b] - Q[a], Q[b + 1] - Q[a + 1]) || 1, ue = (Q[b] - Q[a]) / l, un = (Q[b + 1] - Q[a + 1]) / l, here = inside(e, n) || (i + 4 < Q.length && inside(Q[i + 4], Q[i + 5])) || (i && inside(Q[i - 4], Q[i - 3])); if (!here) { lb = ls = lg = -1; lm = lw = null; continue; }
        const y = Q[i + 2] + bump(T.id, s), at = (B, c, h) => B.p.push(-(e + un * c), y + h, n - ue * c);
        if (!metro) { const o = bed.p.length / 3; for (const [c, h, u] of [[-TOE, -0.62, 0], [-HALF, 0, 0.13], [HALF, 0, 0.87], [TOE, -0.62, 1]]) { at(bed, c, h); bed.u.push(u, s / 2.6); } if (lb >= 0) row(bed, lb, o, 4); lb = o; }
        { const o = st.p.length / 3; for (const g of [-GAUGE, GAUGE]) for (const [c, h, k] of [[-0.075, 0, 0], [-0.036, RAIL * 0.8, 0], [-0.036, RAIL, 1], [0.036, RAIL, 1], [0.036, RAIL * 0.8, 0], [0.075, 0, 0]]) { at(st, g + c, h); st.c.push(...(k ? [0.62, 0.63, 0.65] : [0.2, 0.125, 0.085])); } if (ls >= 0) { row(st, ls, o, 6); row(st, ls + 6, o + 6, 6); } ls = o; }
        // a bridge: a girder under it, on piers down to the ground or the water every 18 m
        if (metro || this.over(T, s)) { const o = gd.p.length / 3, w = metro ? 2.35 : 2.6, dp = metro ? 1.9 : this.over(T, s) && this.level.some((c) => c.under && c.id === T.id && Math.abs(c.s - s) < 16) ? 0.85 : 1.5; for (const [c, h] of [[-w, 0.35], [-w, -0.35], [-w * 0.62, -dp], [w * 0.62, -dp], [w, -0.35], [w, 0.35], [w - 0.16, 0.35], [w - 0.16, -0.05], [-w + 0.16, -0.05], [-w + 0.16, 0.35], [-w, 0.35]]) at(gd, c, h); if (lg >= 0) row(gd, lg, o, 11); lg = o; const k = Math.floor(s / 18), k0 = i ? Math.floor(Q[i - 1] / 18) : k; if (k !== k0 && inside(e, n) && metro) this._metroPier(gd, e, n, y - dp, ue, un, r); else if (k !== k0 && inside(e, n)) { const g = Math.min(t.heightAt(e, n), t.waterAt?.(e, n) ?? 1e9) - 1.5; if (y - dp - g > 1.2 && !t.onRoad(e, n, 1, -2, 8)) pier(gd, -e, n, g, y - dp + 0.05, ue, un, 0.8); } }
        // the wire, and a mast every 50 m, on the side away from the other track
        if (T.kind === 0) { const k = Math.floor(s / 50), k0 = i ? Math.floor(Q[i - 1] / 50) : k - 1; if (k !== k0) { const sd = this._side(e, n, ue, un, r), p = [-e, y + RAIL + 5.4, n], c = [-e, y + RAIL + 6.7, n]; if (inside(e, n) && sd) masts.push([-(e + un * sd * 2.75), y - 0.5, n - ue * sd * 2.75, Math.atan2(ue * sd, -un * sd), y]); if (lm) { wire.push(...lm, ...p); let q = lw; for (let v = 1; v <= 5; v++) { const f = v / 5, z = [lw[0] + (c[0] - lw[0]) * f, lw[1] + (c[1] - lw[1]) * f - 4 * f * (1 - f) * 0.95, lw[2] + (c[2] - lw[2]) * f]; wire.push(...q, ...z); q = z; } } lm = p; lw = c; } }
      }
    }
    if (due()) yield 'tile:rails+'; const out = [], mesh = (B, mat, name, more) => { if (!B.x.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3)); if (B.u) g.setAttribute('uv', new THREE.Float32BufferAttribute(B.u, 2)); if (B.c) g.setAttribute('color', new THREE.Float32BufferAttribute(B.c, 3)); g.setIndex(B.x); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.name = name; m.receiveShadow = true; Object.assign(m, more || {}); out.push(m); };
    mesh(bed, mats.bed, 'railBed'); mesh(st, mats.steel, 'rails'); mesh(gd, mats.girder, 'railBridges', { castShadow: true });
    if (wire.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3)); const m = new THREE.LineSegments(g, mats.wire); m.name = 'railWire'; out.push(m); }
    if (masts.length) { const im = new THREE.InstancedMesh(mats.mastGeo ||= mastGeometry(), mats.mast, masts.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3(); masts.forEach(([x, y, z, a], i) => im.setMatrixAt(i, M.compose(v.set(x, y, z), q.setFromAxisAngle(up, a), one))); im.name = 'railMasts'; im.castShadow = true; im.computeBoundingSphere(); out.push(im); }
    return out;
  }
  // one pier for both of the metro's tracks, a beam across its top; not where it would stand in a lane
  _metroPier(gd, e, n, y, ue, un, r) {
    const t = this.t, o = this.near(e, n, 8, (q) => q !== r && q.T.kind === 2 && q.T.id !== r.T.id); if (o && o[1].T.id < r.T.id) return; let pe = e, pn = n, w = 4.6; if (o) { const Q = o[1].Q, i = o[4], ax = Q[i - 4], az = Q[i - 3], dx = Q[i] - ax, dz = Q[i + 1] - az, l2 = dx * dx + dz * dz || 1, u = ((e - ax) * dx + (n - az) * dz) / l2; pe = (e + ax + dx * u) / 2; pn = (n + az + dz * u) / 2; w = o[0] + 4.4; }
    let k = 0; if (t.onRoad(pe, pn, 0.9, -2, 8)) for (const s of [1, -1, 2, -2, 3, -3]) if (!t.onRoad(pe + un * s * 1.2, pn - ue * s * 1.2, 0.9, -2, 8)) { k = s * 1.2; break; } if (t.onRoad(pe + un * k, pn - ue * k, 0.9, -2, 8)) return; const x = -(pe + un * k), z = pn - ue * k, g = t.heightAt(-x, z) - 1.2; if (y - g < 3) return; pier(gd, x, z, g, y - 0.9, ue, un, 0.85); const c = (a, b, h) => gd.p.push(-(pe + un * a + ue * b), h, pn - ue * a + un * b), q = gd.p.length / 3; for (const h of [y - 1.5, y + 0.04]) for (const [a, b] of [[-w / 2, -0.9], [w / 2, -0.9], [w / 2, 0.9], [-w / 2, 0.9]]) c(h < y ? a * 0.55 : a, b, h); for (const [a, b, d, f] of [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [3, 2, 1, 0], [4, 5, 6, 7]]) gd.x.push(q + a, q + b, q + d, q + a, q + d, q + f);
    const col = { cx: x - t.E0, cz: z + t.N0, hx: 0.85, hz: 0.85, cos: 1, sin: 0, angle: 0, h: y, kind: 'building', minX: Infinity, maxX: 0, minZ: 0, maxZ: 0, _q: 0 }; t.colliders.push(col);
  }
  // which side of a track a mast can stand on: 1, -1, or 0 (neither)
  _side(e, n, ue, un, r) { for (const sd of [1, -1]) { const x = e + un * sd * 2.75, z = n - ue * sd * 2.75, q = this.near(x, z, 2.5, (o) => o !== r); if (!q && !this.t.onRoad(x, z, 0.6, -1, 7.5)) return sd; } return 0; }
}
function pier(B, x, z, y0, y1, ue, un, r) { const o = B.p.length / 3, K = 10; for (let j = 0; j < 2; j++) for (let i = 0; i <= K; i++) { const a = i / K * Math.PI * 2; B.p.push(x + Math.cos(a) * r, j ? y1 : y0, z + Math.sin(a) * r); } for (let i = 0; i < K; i++) B.x.push(o + i, o + K + 1 + i, o + i + 1, o + i + 1, o + K + 1 + i, o + K + 2 + i); }
// a mast: a steel portal's upright, its arm out over the track and the insulators (from its foot; the track is 2.75 m off, towards -x)
function mastGeometry() { const L = [], add = (w, h, d, x, y, z, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(); g.deleteAttribute('uv'); if (rz) g.rotateZ(rz); L.push(g.translate(x, y, z)); }; add(0.2, 8.4, 0.24, 0, 4.0, 0); add(0.5, 0.6, 0.5, 0, 0.2, 0); add(2.9, 0.06, 0.06, -1.4, 7.25, 0, -0.06); add(2.7, 0.05, 0.05, -1.35, 6.2, 0, 0.12); add(0.05, 1.2, 0.05, -2.6, 6.65, 0); const n = L.reduce((a, g) => a + g.attributes.position.count, 0), p = new Float32Array(n * 3), m = new Float32Array(n * 3); let o = 0; for (const g of L) { p.set(g.attributes.position.array, o); m.set(g.attributes.normal.array, o); o += g.attributes.position.array.length; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m, 3)); return g; }

// stones and concrete sleepers, four of them in 2.6 m
export function railMaterials(aniso = 8) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const g = cv.getContext('2d'); let sd = 7; const R = () => ((sd = (sd * 16807) % 2147483647) / 2147483647); g.fillStyle = '#6d655c'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5200; i++) { const v = 62 + R() * 105, w = 2 + R() * 4.5, warm = R() * 16; g.fillStyle = `rgb(${v + warm | 0},${v + warm * 0.4 | 0},${v - 3 | 0})`; g.save(); g.translate(R() * 256, R() * 256); g.rotate(R() * 3); g.fillRect(-w / 2, -w / 2, w, w * (0.6 + R() * 0.5)); g.restore(); }
  for (let k = 0; k < 4; k++) { const y = k * 64 + 20, x0 = 256 * (0.13 + 0.74 * 0.105), x1 = 256 * (0.13 + 0.74 * 0.895); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x0 - 2, y - 2, x1 - x0 + 4, 28); g.fillStyle = '#a39c90'; g.fillRect(x0, y, x1 - x0, 24); for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '60,50,40' : '190,185,175'},0.16)`; g.fillRect(x0 + R() * (x1 - x0), y + R() * 24, 3 + R() * 6, 1 + R() * 2); } }
  // (rust off the rails, down the middle of them)
  for (const u of [0.13 + 0.74 * 0.26, 0.13 + 0.74 * 0.74]) { const q = g.createLinearGradient(256 * u - 16, 0, 256 * u + 16, 0); q.addColorStop(0, 'rgba(92,52,28,0)'); q.addColorStop(0.5, 'rgba(92,52,28,0.5)'); q.addColorStop(1, 'rgba(92,52,28,0)'); g.fillStyle = q; g.fillRect(256 * u - 16, 0, 32, 256); }
  const map = new THREE.CanvasTexture(cv); map.wrapS = THREE.ClampToEdgeWrapping; map.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = aniso;
  return { bed: new THREE.MeshStandardMaterial({ map, roughness: 0.95 }), steel: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.55, side: THREE.DoubleSide }), girder: new THREE.MeshStandardMaterial({ color: 0x9a968c, roughness: 0.9, side: THREE.DoubleSide }), wire: new THREE.LineBasicMaterial({ color: 0x2a2c2e }), mast: new THREE.MeshStandardMaterial({ color: 0x8b9094, roughness: 0.6, metalness: 0.35 }) };
}

