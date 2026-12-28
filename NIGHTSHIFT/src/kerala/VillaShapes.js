// Outlines that aren't a plain rectangle: crooked ones, an L or a U, a wedge between two lanes. Points [x, z] in a house's own frame (or [e, n]), round it as its walls run, what's outside on the same hand all the way.
const hyp = (a, b) => Math.sqrt(a * a + b * b);
export const areaOf = (P) => { let a = 0; for (let i = 0, n = P.length; i < n; i++) { const p = P[i], q = P[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
/** corners that are none left out: hardly a bend, or a step of a hand's breadth */
export function simple(P, bend = 0.1, least = 0.45) {
  let A = P.map((p) => [p[0], p[1]]); for (let go = true; go && A.length > 4;) { go = false; for (let i = 0; i < A.length && A.length > 4; i++) { const n = A.length, p = A[(i + n - 1) % n], q = A[i], r = A[(i + 1) % n], ax = q[0] - p[0], ay = q[1] - p[1], bx = r[0] - q[0], by = r[1] - q[1], la = hyp(ax, ay), lb = hyp(bx, by); if (la < 0.05 || lb < least && la > lb || Math.abs(ax * by - ay * bx) < bend * la * lb && ax * bx + ay * by > 0) { A.splice(i, 1); go = true; break; } } } return A;
}
export const convex = (P) => { const s = Math.sign(areaOf(P)); for (let i = 0, n = P.length; i < n; i++) { const p = P[i], q = P[(i + 1) % n], r = P[(i + 2) % n]; if (((q[0] - p[0]) * (r[1] - q[1]) - (q[1] - p[1]) * (r[0] - q[0])) * s < -1e-6) return false; } return true; };
/** its outline o metres further out all round */
export function outset(P, o) {
  const n = P.length, s = Math.sign(areaOf(P)) || 1, N = P.map((p, i) => { const q = P[(i + 1) % n], l = hyp(q[0] - p[0], q[1] - p[1]) || 1; return [(q[1] - p[1]) / l * s, -(q[0] - p[0]) / l * s]; });
  return P.map((p, i) => { const a = N[(i + n - 1) % n], b = N[i], c = 1 + a[0] * b[0] + a[1] * b[1], k = Math.min(3, 1 / Math.max(0.12, c)); return [p[0] + (a[0] + b[0]) * o * k, p[1] + (a[1] + b[1]) * o * k]; });
}
/** cut into triangles (indices), ear by ear */
export function ears(P) {
  const s = Math.sign(areaOf(P)) || 1, I = P.map((_, i) => i), T = [], cr = (a, b, c) => ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) * s; let guard = 0;
  while (I.length > 3 && guard++ < 400) { let cut = false; for (let i = 0; i < I.length; i++) { const n = I.length, a = I[(i + n - 1) % n], b = I[i], c = I[(i + 1) % n], A = P[a], B = P[b], C = P[c]; if (cr(A, B, C) <= 1e-9) continue; if (I.some((q) => q !== a && q !== b && q !== c && cr(A, B, P[q]) >= 0 && cr(B, C, P[q]) >= 0 && cr(C, A, P[q]) >= 0)) continue; T.push([a, b, c]); I.splice(i, 1); cut = true; break; } if (!cut) { I.splice(0, 1); } } if (I.length === 3) T.push([I[0], I[1], I[2]]); return T;
}
export const within = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if (a[1] > y !== b[1] > y && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
/** an outline with square corners as up to three rectangles that lie over each other, the biggest first: [a0, a1, b0, b1] in the frame (ue, un). null: it isn't square, or they leave too much out */
export function rects(P, ue, un) {
  const Q = P.map(([e, n]) => [e * ue + n * un, -e * un + n * ue]), uniq = (A) => { const S = A.sort((a, b) => a - b), O = []; for (const v of S) if (!O.length || v - O[O.length - 1] > 0.35) O.push(v); return O; }, X = uniq(Q.map((p) => p[0])), Y = uniq(Q.map((p) => p[1])); if (X.length > 9 || Y.length > 9) return null;
  const nx = X.length - 1, ny = Y.length - 1, IN = []; let total = 0; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const v = within(Q, (X[i] + X[i + 1]) / 2, (Y[j] + Y[j + 1]) / 2); IN[i * ny + j] = v; if (v) total += (X[i + 1] - X[i]) * (Y[j + 1] - Y[j]); }
  const done = new Set(), out = []; let left = total; for (let k = 0; k < 3 && left > total * 0.06; k++) { let best = null; for (let i0 = 0; i0 < nx; i0++) for (let j0 = 0; j0 < ny; j0++) for (let i1 = i0; i1 < nx; i1++) for (let j1 = j0; j1 < ny; j1++) { let ok = true, gain = 0; for (let i = i0; i <= i1 && ok; i++) for (let j = j0; j <= j1; j++) { const c = i * ny + j; if (!IN[c]) { ok = false; break; } if (!done.has(c)) gain += (X[i + 1] - X[i]) * (Y[j + 1] - Y[j]); } if (!ok || !gain) continue; const w = X[i1 + 1] - X[i0], h = Y[j1 + 1] - Y[j0]; if (Math.min(w, h) < 2.2) continue; const sc = gain + w * h * 0.02; if (!best || sc > best.sc) best = { sc, gain, i0, i1, j0, j1 }; } if (!best) break; for (let i = best.i0; i <= best.i1; i++) for (let j = best.j0; j <= best.j1; j++) done.add(i * ny + j); left -= best.gain; out.push([X[best.i0], X[best.i1 + 1], Y[best.j0], Y[best.j1 + 1]]); }
  return left > total * 0.14 ? null : out;
}
