// The mine's trucks (a map's `haul`: { path: [[x, z], ...] from the crusher down to the shovel, trucks, lane m }): fourteen
// metres long, four hundred tonnes loaded, up to the crusher and down again for as long as there is a game. Where each of
// them is comes from the clock alone (at), so they are in the same place for everyone, and nothing a player does stops
// one: they keep left, they give two blasts when something is in front of them, and they go on (hit).
export const HULL = { long: 14.8, wide: 8.7, high: 7.3 };
const UP = 6.1, DOWN = 10.2, BULB = 4.2, TIP = 36, LOAD = 52, ACC = 0.32, STEP = 2;

const smooth = (P, times) => { for (let k = 0; k < times; k++) { const o = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25, a[2]], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75, a[2] === b[2] ? a[2] : b[2]]); } P = o; } return P; };

export class Haulers {
  /** spec: map.haul; ground(x, z): the height of the road. */
  constructor(spec, ground) {
    const Q = spec.path, lane = spec.lane ?? 5, n = Q.length, dir = (i) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
    // (once round: down on its left, a loop at the shovel, up on its left, a loop at the crusher; [x, z, which: 0 down, 1 the shovel's loop, 2 up, 3 the crusher's])
    const left = (i, s) => { const [dx, dz] = dir(i); return [Q[i][0] + dz * lane * s, Q[i][1] - dx * lane * s]; };
    const loop = (i, s, k) => { const [ux, uz] = dir(i).map((v) => v * s), [x, z] = Q[i]; return [[8, 1.5], [17, 2.3], [27, 1.7], [30, 0], [27, -1.7], [17, -2.3], [8, -1.5]].map(([a, b]) => [x + ux * a + uz * b * lane * 1.15, z + uz * a - ux * b * lane * 1.15, k]); };
    const P = [...Q.map((_, i) => [...left(i, 1), 0]), ...loop(n - 1, 1, 1), ...Q.map((_, i) => [...left(n - 1 - i, -1), 2]), ...loop(0, -1, 3)];
    const R = smooth(P, 2), S = []; let L = 0; const cum = R.map((p, i) => { const q = R[(i + 1) % R.length], a = L; L += Math.hypot(q[0] - p[0], q[1] - p[1]); return a; });
    // a point every STEP m, its height, how fast there
    const N = Math.round(L / STEP); this.step = L / N; this.len = L; let j = 0; for (let i = 0; i < N; i++) { const s = i * this.step; while (j < R.length - 1 && cum[j + 1] <= s) j++; const a = R[j], b = R[(j + 1) % R.length], l = (j === R.length - 1 ? L : cum[j + 1]) - cum[j] || 1, t = (s - cum[j]) / l; S.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2]]); }
    this.x = Float64Array.from(S, (p) => p[0]); this.z = Float64Array.from(S, (p) => p[1]); this.n = N; const y0 = Float64Array.from(S, (p) => ground(p[0], p[1]));
    this.y = y0.map((_, i) => { let q = 0; for (let k = -2; k <= 2; k++) q += y0[(i + k + N) % N]; return q / 5; });
    const mid = (k) => { const I = S.flatMap((p, i) => (p[2] === k ? [i] : [])); return I[Math.floor(I.length / 2)]; }; this.loadAt = mid(1); this.tipAt = mid(3);
    const v = S.map((p) => [DOWN, BULB, UP, BULB][p[2]]); for (const i of [this.loadAt, this.tipAt]) v[i] = 0.25;
    for (let pass = 0; pass < 2; pass++) { for (let i = 0; i < 2 * N; i++) { const a = i % N, b = (i + 1) % N; v[b] = Math.min(v[b], Math.sqrt(v[a] ** 2 + 2 * ACC * this.step)); } for (let i = 2 * N; i > 0; i--) { const a = i % N, b = (i - 1) % N; v[b] = Math.min(v[b], Math.sqrt(v[a] ** 2 + 2 * ACC * 1.6 * this.step)); } }
    this.v = v; const T = this.t = new Float64Array(N + 1); for (let i = 0; i < N; i++) T[i + 1] = T[i] + this.step / ((v[i] + v[(i + 1) % N]) / 2) + (i === this.loadAt ? LOAD : i === this.tipAt ? TIP : 0);
    this.period = T[N]; this.count = spec.trucks ?? 5; this.out = Array.from({ length: this.count }, () => ({}));
  }

  /** Truck k at clock t (s), into a record of its own: { x, y, z, yaw, pitch, v, loaded, tip (0-1, its body up), i }. */
  at(k, t, out = this.out[k]) {
    const N = this.n, T = this.t; let q = (t + k * this.period / this.count) % this.period; if (q < 0) q += this.period;
    let a = 0, b = N; while (b - a > 1) { const m = (a + b) >> 1; if (T[m] <= q) a = m; else b = m; }
    const wait = a === this.loadAt ? LOAD : a === this.tipAt ? TIP : 0, w = q - T[a], go = T[a + 1] - T[a] - wait, f = w < wait ? 0 : (w - wait) / go, c = (a + 1) % N, X = this.x, Z = this.z, Y = this.y;
    out.x = X[a] + (X[c] - X[a]) * f; out.z = Z[a] + (Z[c] - Z[a]) * f; out.y = Y[a] + (Y[c] - Y[a]) * f; out.v = w < wait ? 0 : this.v[a] + (this.v[c] - this.v[a]) * f; out.i = a; out.s = (a + f) * this.step;
    const m = Math.round(3.4 / this.step), at = (i) => ((i % N) + N) % N, p = (i) => { const u = at(i), w2 = at(i + 1); return [X[u] + (X[w2] - X[u]) * f, Y[u] + (Y[w2] - Y[u]) * f, Z[u] + (Z[w2] - Z[u]) * f]; }, F = p(a + m), B = p(a - m), dx = F[0] - B[0], dz = F[2] - B[2];
    out.yaw = Math.atan2(dx, dz); out.pitch = Math.atan2(F[1] - B[1], Math.hypot(dx, dz)); out.loaded = a > this.loadAt || (a === this.loadAt && w > LOAD * 0.5) ? (a < this.tipAt || (a === this.tipAt && w < TIP * 0.5) ? 1 : 0) : 0; out.filling = a === this.loadAt && w < wait ? w / wait : 0;
    out.tip = a === this.tipAt && w < wait ? Math.min(1, Math.min(w / 11, (wait - w) / 9)) : 0; return out;
  }
  all(t) { for (let k = 0; k < this.count; k++) this.at(k, t); return this.out; }

  /**
   * A truck of a player's (its middle x, z; yaw; half its length and width) against them: push(nx, nz, deep, k, vx, vz)
   * for the one it is in the way of: the way out, how deep in it is, that one's own speed there.
   */
  hit(t, x, z, yaw, hl, hw, y, push) {
    for (const h of this.all(t)) {
      const dx = x - h.x, dz = z - h.z; if (dx * dx + dz * dz > 170 || Math.abs(y - h.y) > 9) continue;
      const s = Math.sin(h.yaw), c = Math.cos(h.yaw), s2 = Math.sin(yaw), c2 = Math.cos(yaw), HL = HULL.long / 2, HW = HULL.wide / 2; let best = Infinity, nx = 0, nz = 0;
      for (const [ax, az] of [[s, c], [c, -s], [s2, c2], [c2, -s2]]) {
        const d = dx * ax + dz * az, r = HL * Math.abs(s * ax + c * az) + HW * Math.abs(c * ax - s * az) + hl * Math.abs(s2 * ax + c2 * az) + hw * Math.abs(c2 * ax - s2 * az), o = r - Math.abs(d);
        if (o <= 0) { best = -1; break; } if (o < best) { best = o; const g = Math.sign(d) || 1; nx = ax * g; nz = az * g; }
      }
      if (best > 0) push(nx, nz, best, h, s * h.v, c * h.v);
    }
  }
  /** The nearest of them to (x, z), and whether that place is in its way in the next few seconds: { h, d, ahead }. */
  near(t, x, z) { let b = null, m = Infinity; for (const h of this.all(t)) { const d = Math.hypot(h.x - x, h.z - z); if (d < m) { m = d; b = h; } } const dx = x - b.x, dz = z - b.z, u = dx * Math.sin(b.yaw) + dz * Math.cos(b.yaw), w = Math.abs(dx * Math.cos(b.yaw) - dz * Math.sin(b.yaw)); return { h: b, d: m, ahead: b.v > 1 && u > 6 && u < 46 && w < 6 }; }
}
