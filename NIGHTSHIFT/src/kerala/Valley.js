// The wide rivers up in the hills, where the map has them as areas. One sheet of water at the height of its lowest bank lay under the ground nearly everywhere: what one saw was the ground, painted blue,
// uphill and down. Here the water follows its valley: at each place just under the lowest ground near by, level from bank to bank, falling gently down the river, a bed cut under it.
import { TILE } from './Classes.js';
const INLAND = 4, hyp = (a, b) => Math.sqrt(a * a + b * b);
const inside = (R, e, n) => { let c = false; for (const r of R) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > n) !== (r[j][1] > n) && e < (r[j][0] - r[i][0]) * (n - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
/** Which of a tile's water areas are such rivers: up from the coast, over 28 m wide, and long, or going on in the next tile. (Lakes, ponds and what's at sea level stay as they are.) -> Map(the map's own ring list, its rings) */
export function valleys(t, decode) {
  const out = new Map(); for (const [k, rr] of t.data.w || []) {
    if (k === 9) continue; const R = rr.map((r) => decode(r, 0)), r = R[0]; if (r.length < 4) continue; let area = 0, per = 0, lo = Infinity, hi = -Infinity, edge = 0;
    for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; area += a[0] * b[1] - b[0] * a[1]; per += hyp(b[0] - a[0], b[1] - a[1]); const h = t.heightAt(a[0], a[1]); lo = Math.min(lo, h); hi = Math.max(hi, h); if (a[0] < 1 || a[1] < 1 || a[0] > TILE - 1 || a[1] > TILE - 1) edge++; }
    area = Math.abs(area) / 2; const w = 2 * area / per; if (lo < INLAND || w < 28 || area < 5000 || w > 330) continue; if (per / 2 > 4 * w || edge > 1 && hi - lo > 1.2) out.set(rr, R);
  } return out.size ? out : null;
}
/** Their water and their beds, on the refined ground. shared: what the tiles next to it said of the points on their common edge. Into t._vw */
export function valleyWater(t, shared) {
  if (!t._valley) return; const N = t.gn, S = t.gs, H = t.h, H0 = t.h0r || H, L = [...t._valley.values()], M = new Uint8Array(N * N), at = (i, j) => j * N + i, B = L.map(([r]) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const [e, n] of r) { a = Math.min(a, e); b = Math.min(b, n); c = Math.max(c, e); d = Math.max(d, n); } return [a, b, c, d]; });
  const wet = (e, n) => { e = Math.min(TILE - 0.6, Math.max(0.6, e)); n = Math.min(TILE - 0.6, Math.max(0.6, n)); return L.some((R, q) => e >= B[q][0] && e <= B[q][2] && n >= B[q][1] && n <= B[q][3] && inside(R, e, n)); }, rim = (i, j) => i === 0 || j === 0 || i === N - 1 || j === N - 1, key = (i, j) => `v${Math.round(-(t.E0 + i * S))},${Math.round(t.N0 + j * S)}`; let any = false;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let v = wet(i * S, j * S) ? 1 : 0; if (rim(i, j) && shared) { const s = shared.get(key(i, j)); if (s !== undefined) v = s === null ? 0 : 1; } if (v) { M[at(i, j)] = 1; any = true; } } if (!any) { if (shared) for (let k = 0; k < N; k++) for (const [i, j] of [[k, 0], [k, N - 1], [0, k], [N - 1, k]]) if (!shared.has(key(i, j))) shared.set(key(i, j), null); return; }
  // the lowest ground round each point, first; on the tile's edge only along it, so that the tile on the other side finds the same
  const W = new Float32Array(N * N).fill(NaN), r = Math.max(1, Math.round(48 / S)), low = (i, j, q) => { let m = Infinity; const ex = i === 0 || i === N - 1, ey = j === 0 || j === N - 1; for (let b = ey ? 0 : -q; b <= (ey ? 0 : q); b++) for (let a = ex ? 0 : -q; a <= (ex ? 0 : q); a++) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= N || y >= N) continue; m = Math.min(m, H0[at(x, y)]); } return m; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (M[at(i, j)]) W[at(i, j)] = low(i, j, r) - 0.35;
  const fixed = (i, j) => rim(i, j); if (shared) { for (let k = 0; k < N; k++) for (const [i, j] of [[k, 0], [k, N - 1], [0, k], [N - 1, k]]) { const K = key(i, j), s = shared.get(K), o = at(i, j); if (s === undefined) shared.set(K, M[o] ? W[o] : null); else if (s !== null) W[o] = s; } }
  const smooth = (n) => { let A = W, Q = W.slice(); for (let q = 0; q < n; q++) { for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = at(i, j); if (!M[o] || fixed(i, j)) continue; let s = A[o], c = 1; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const p = at(i + a, j + b); if (M[p]) { s += A[p]; c++; } } Q[o] = s / c; } const T = A; A = Q; Q = T; } if (A !== W) W.set(A); };
  smooth(36); for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const o = at(i, j); if (M[o]) W[o] = Math.min(W[o], low(i, j, 1) - 0.2); } smooth(6);
  // the bed; and the banks above the water: the ground there as it was before anything was sunk
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const o = at(i, j), ex = i === 0 || i === N - 1, ey = j === 0 || j === N - 1; if (M[o]) { let deep = true; for (let b = ey ? 0 : -1; b <= (ey ? 0 : 1); b++) for (let a = ex ? 0 : -1; a <= (ex ? 0 : 1); a++) { const x = i + a, y = j + b; if (x >= 0 && y >= 0 && x < N && y < N && !M[at(x, y)]) deep = false; } H[o] = W[o] - (deep ? 1.7 : 0.85); continue; }
    let s = 0, c = 0; for (let b = ey ? 0 : -1; b <= (ey ? 0 : 1); b++) for (let a = ex ? 0 : -1; a <= (ex ? 0 : 1); a++) { const x = i + a, y = j + b; if (x >= 0 && y >= 0 && x < N && y < N && M[at(x, y)]) { s += W[at(x, y)]; c++; } } if (c) { const w = s / c; H[o] = Math.max(H[o], H0[o], w + 0.3); W[o] = w; }
  }
  t._vw = { W, N, S };
}
/** The water's level at (e, n), or -Infinity away from such a river. */
export function valleyAt({ W, N, S }, e, n) { const x = Math.min(N - 1.001, Math.max(0, e / S)), y = Math.min(N - 1.001, Math.max(0, n / S)), i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j; let s = 0, c = 0; for (const [a, b, w] of [[0, 0, (1 - u) * (1 - v)], [1, 0, u * (1 - v)], [0, 1, (1 - u) * v], [1, 1, u * v]]) { const q = W[(j + b) * N + i + a]; if (q === q) { s += q * w; c += w; } } return c > 0.3 ? s / c : -Infinity; }
/** Its surface: [positions, indices] in the tile's frame. */
export function valleyMesh({ W, N, S }) { const P = [], I = [], id = new Map(), put = (i, j) => { const k = j * N + i; let q = id.get(k); if (q === undefined) { id.set(k, (q = P.length / 3)); P.push(-i * S, W[k], j * S); } return q; }; for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) { const F = [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]].filter(([a, b]) => W[b * N + a] === W[b * N + a]); if (F.length === 4) { const [a, b, c, d] = F.map((q) => put(...q)); I.push(a, b, c, b, d, c); } else if (F.length === 3) I.push(...F.map((q) => put(...q))); } return [P, I]; }
/** Once the roads are graded: where one runs along the shore lower than the water would stand, the water's lower there (as far as the tile's edge allows, that's the next tile's too), sloping up from it again. */
export function valleyByRoads(t) {
  const V = t._vw; if (!V) return; const { W, N, S } = V, low = []; for (const r of t.roads) { const Q = r.surf; if (!Q || r.cls > 8) continue; Q.P.forEach(([e, n], i) => { const m = Q.hw + 1; for (const [a, b] of [[0, 0], [m, 0], [-m, 0], [0, m], [0, -m]]) { const v = valleyAt(V, e + a, n + b); if (v > Q.y[i] - 0.3) low.push([e, n, Q.y[i] - 0.45]); } }); }
  if (!low.length) return; for (const [e, n, y] of low) { const i0 = Math.floor(e / S), j0 = Math.floor(n / S); for (let j = Math.max(1, j0 - 3); j <= Math.min(N - 2, j0 + 4); j++) for (let i = Math.max(1, i0 - 3); i <= Math.min(N - 2, i0 + 4); i++) { const o = j * N + i; if (W[o] !== W[o]) continue; const d = Math.max(0, hyp(i * S - e, j * S - n) - S * 1.5), y2 = y + d * 0.03; if (W[o] > y2) { if (t.h[o] < W[o]) t.h[o] -= W[o] - y2; W[o] = y2; } } }
}
