// Temple ponds (ക്ഷേത്രക്കുളം): the pond beside a temple is a tank of dressed stone, a walk round it and steps down into the water on every side, where people wash before they go in. Which ponds: those the map has
// within 120 m of a temple, compact and wide enough for steps (some 2,200 in Kerala). OpenStreetMap; the masonry is our own drawing.
const hyp = (a, b) => Math.sqrt(a * a + b * b), RISE = 0.24, TREAD = 0.36, WALK = 1.1, UNDER = 0.62;
const seg = (e, n, a, b) => { const de = b[0] - a[0], dn = b[1] - a[1], u = Math.max(0, Math.min(1, ((e - a[0]) * de + (n - a[1]) * dn) / (de * de + dn * dn || 1))); return hyp(a[0] + de * u - e, a[1] + dn * u - n); };
/** The ring d metres further in, or null if it has no room for that. */
function inset(R, d) {
  const m = R.length, N = R.map((a, i) => { const b = R[(i + 1) % m], l = hyp(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
  const Q = R.map((v, i) => { const a = N[(i + m - 1) % m], b = N[i], k = d / Math.max(0.35, 1 + a[0] * b[0] + a[1] * b[1]); return [v[0] + (a[0] + b[0]) * k, v[1] + (a[1] + b[1]) * k]; });
  for (let i = 0; i < m; i++) { const j = (i + 1) % m, x = Q[j][0] - Q[i][0], y = Q[j][1] - Q[i][1], X = R[j][0] - R[i][0], Y = R[j][1] - R[i][1]; if (x * X + y * Y < 0.8 * hyp(X, Y)) return null; } return Q;
}
/** Is this pond one? ring: as the map has it; lo: the lowest of its bank. -> { ring, top, n } (its water: 1.5 m under the bank) or null */
export function tankOf(t, ring, lo, sea) {
  let area = 0, per = 0; const m0 = ring.length; for (let i = 0; i < m0; i++) { const a = ring[i], b = ring[(i + 1) % m0]; area += a[0] * b[1] - b[0] * a[1]; per += hyp(b[0] - a[0], b[1] - a[1]); if (a[0] < 1 || a[1] < 1 || a[0] > 1999 || a[1] > 1999) return null; }
  const A = Math.abs(area) / 2; if (A < 150 || A > 9000 || 12.57 * A / per / per < 0.5) return null; let ce = 0, cn = 0; for (const [e, n] of ring) { ce += e / m0; cn += n / m0; }
  const r = 120 + Math.sqrt(A) / 2; if (!(t.poi || []).some((q) => q[0] === 1 && hyp(q[1] / 10 - ce, q[2] / 10 - cn) < r) && !(t._shrines ||= (t.data.b || []).filter((b) => b[0] === 7).map((b) => [b[2] / 10, b[3] / 10])).some(([e, n]) => hyp(e - ce, n - cn) < r)) return null;
  let R = (area > 0 ? ring : [...ring].reverse()).map((p) => [p[0], p[1]]); for (let i = 0; i < R.length && R.length > 3;) { const a = R[(i + R.length - 1) % R.length], b = R[i], c = R[(i + 1) % R.length], l1 = hyp(b[0] - a[0], b[1] - a[1]), l2 = hyp(c[0] - b[0], c[1] - b[1]); if (l1 < 1.4 || Math.abs((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) < 0.09 * l1 * l2) R.splice(i, 1); else i++; }
  if (R.length < 3 || R.length > 24) return null; /* (the bank as it is now, the roads graded: by the survey alone it stood 0.7 m over the walk beside a road) */ { const m = R.length, g = R.map((a, i) => { const b = R[(i + 1) % m], l = hyp(b[0] - a[0], b[1] - a[1]); let q = 0; for (const [u, o] of [[0.5, 1.2], [0.5, 2.4], [0.4, 1.8], [0.6, 1.8]]) q += t.heightAt(a[0] + (b[0] - a[0]) * u + (b[1] - a[1]) / l * o, a[1] + (b[1] - a[1]) * u - (b[0] - a[0]) / l * o) / 4; return q; }).sort((a, b) => a - b); lo = g[Math.floor(m * 0.4)]; }   /* (level with one of its sides, not the highest nor the lowest: by its lowest corner the walk lay deep under all four) */
  const y = Math.max(lo - 1.5, Math.min(lo - 0.55, sea)), n = Math.ceil((lo + 0.06 - y + UNDER) / RISE); if (!inset(R, WALK + n * TREAD + 0.8)) return null; return { ring: R, top: lo + 0.06, y };
}
const steps = (P) => Math.ceil((P.tank.top - P.y + UNDER) / RISE);
/** The walk and the steps under (e, n), a point inside pond P; bed: how deep it is where there are none. */
export function tankFloor(P, e, n, bed) { const R = P.tank.ring; let d = Infinity; for (let i = 0, j = R.length - 1; i < R.length; j = i++) d = Math.min(d, seg(e, n, R[j], R[i])); if (d < WALK) return P.tank.top; const k = Math.floor((d - WALK) / TREAD) + 1; return k > steps(P) ? bed : Math.max(bed, P.tank.top - k * RISE); }
/** Its masonry, into K (p: corners, c: colours). */
export function tankStones(K, P) {
  const T = P.tank, n = steps(P), m = T.ring.length; let h = Math.imul(Math.round(P.box[0] * 7) ^ Math.round(P.box[1] * 13), 0x9e3779b1) >>> 0; const R = () => ((h = (Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0) / 4294967296), red = R() < 0.45, base = red ? [0.3, 0.17, 0.11] : [0.3, 0.28, 0.24];
  const quad = (a, b, c, d, col) => { for (const v of [a, b, c, a, c, d]) { K.p.push3(-v[0], v[2], v[1]); K.c.push3(...col); } };
  // (its outer side, where the ground lies lower)
  for (let i = 0; i < m; i++) { const a = T.ring[i], b = T.ring[(i + 1) % m]; quad([...b, T.top], [...a, T.top], [...a, T.top - 1.7], [...b, T.top - 1.7], base.map((v) => v * 0.8)); }
  let out = T.ring, y = T.top; for (let k = 0; k <= n; k++) {
    const inn = inset(T.ring, WALK + k * TREAD); if (!inn) break; const wet = Math.max(0, Math.min(1, (P.y + 0.45 - y) / 0.5)), moss = (f) => base.map((v, i) => v * f * (1 - wet * [0.62, 0.45, 0.62][i]));
    for (let i = 0; i < m; i++) { const j = (i + 1) % m, L = hyp(out[j][0] - out[i][0], out[j][1] - out[i][1]), q = Math.max(1, Math.round(L / 2.6)), at = (A, u) => [A[i][0] + (A[j][0] - A[i][0]) * u, A[i][1] + (A[j][1] - A[i][1]) * u];
      for (let s = 0; s < q; s++) { const a = at(out, s / q), b = at(out, (s + 1) / q), c = at(inn, (s + 1) / q), d = at(inn, s / q), f = 0.86 + R() * 0.26; quad([...a, y], [...b, y], [...c, y], [...d, y], moss(f)); quad([...d, y], [...c, y], [...c, y - RISE], [...d, y - RISE], moss(f * 0.72)); } }
    out = inn; y -= RISE;
  }
}
