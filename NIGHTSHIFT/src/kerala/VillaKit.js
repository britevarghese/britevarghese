// What Kerala's houses are built of, close to: the parts (walls with real openings, windows, tiled roofs, pillars, railings, steps, paving, plants), put into one mesh a house. x runs along the front (s), y up
// from the ground floor, z out toward the yard, in metres. No three.js in here: it runs beside the game (VillaWorker.js). What each surface is - plaster, teak, tile, glass... - goes with every corner, for the
// one material that knows them all (VillaMaterial.js).
export const K = { plaster: 0, teak: 1, tile: 2, glass: 3, stone: 4, paver: 5, steel: 6, granite: 7, pane: 8, leaf: 9, lamp: 10, soffit: 11, lattice: 12, paint: 13, planks: 14 };
const lin = new Map(), toLin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); export const col = (h) => { if (Array.isArray(h)) return h; let c = lin.get(h); if (!c) lin.set(h, (c = [toLin((h >> 16 & 255) / 255), toLin((h >> 8 & 255) / 255), toLin((h & 255) / 255)])); return c; };
const hyp3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z), mm = (v) => Math.max(-32767, Math.min(32767, Math.round(v * 1000)));

export class Kit {
  // (packed: places and patterns in whole millimetres, 24 bytes a corner)
  constructor(n = 6000) { this.cap = n; this.n = 0; this.P = new Int16Array(n * 4); this.N = new Int8Array(n * 4); this.U = new Int16Array(n * 2); this.C = new Uint8Array(n * 4); this.D = new Uint8Array(n * 4); this.I = new Uint32Array(n * 2); this.ni = 0; this.T = null; this.p = 0; this.seed = 0; }
  _grow() { const g = (A, k) => { const B = new A.constructor(this.cap * 2 * k); B.set(A); return B; }; this.P = g(this.P, 4); this.N = g(this.N, 4); this.U = g(this.U, 2); this.C = g(this.C, 4); this.D = g(this.D, 4); this.cap *= 2; }
  // T: another wall's frame - { a: [s, z] its start, d: [ds, dz] along it, o: [os, oz] out of it }: x, y, z are then along it, up, out of it
  v(a, nx, ny, nz, u, w, c, k) {
    if (this.n >= this.cap) this._grow(); let x = a[0], z = a[2]; const T = this.T; if (T) { const q = x; x = T.a[0] + T.d[0] * q + T.o[0] * z; z = T.a[1] + T.d[1] * q + T.o[1] * z; const m = T.d[0] * nx + T.o[0] * nz; nz = T.d[1] * nx + T.o[1] * nz; nx = m; }
    const i = this.n++, q = i * 4, P = this.P, C = this.C, D = this.D, l = Math.sqrt; P[q] = mm(x); P[q + 1] = mm(a[1]); P[q + 2] = mm(z); this.N[q] = nx * 127; this.N[q + 1] = ny * 127; this.N[q + 2] = nz * 127; this.U[i * 2] = mm(u); this.U[i * 2 + 1] = mm(w); C[q] = l(Math.min(1, c[0])) * 255; C[q + 1] = l(Math.min(1, c[1])) * 255; C[q + 2] = l(Math.min(1, c[2])) * 255; C[q + 3] = 255; D[q] = k; D[q + 1] = this.p * 255; D[q + 2] = this.seed; return i;
  }
  face(a, b, c, d) { if (this.ni + 6 > this.I.length) { const B = new Uint32Array(this.I.length * 2); B.set(this.I); this.I = B; } const I = this.I; I[this.ni++] = a; I[this.ni++] = b; I[this.ni++] = c; if (d !== undefined) { I[this.ni++] = a; I[this.ni++] = c; I[this.ni++] = d; } }
  // a b c d: the corners, counter-clockwise from outside; uv: u along a-b, v along a-d in metres from (u0, v0) - or as given
  quad(a, b, c, d, k, colour, u0 = 0, v0 = 0, uv = null) {
    const C = col(colour), ax = b[0] - a[0], ay = b[1] - a[1], az = b[2] - a[2], ex = c[0] - a[0], ey = c[1] - a[1], ez = c[2] - a[2]; let nx = ay * ez - az * ey, ny = az * ex - ax * ez, nz = ax * ey - ay * ex, l = hyp3(nx, ny, nz); if (l < 1e-9) { const bx = d[0] - a[0], by = d[1] - a[1], bz = d[2] - a[2]; nx = ey * bz - ez * by; ny = ez * bx - ex * bz; nz = ex * by - ey * bx; l = hyp3(nx, ny, nz) || 1; } nx /= l; ny /= l; nz /= l;
    let T = uv; if (!T) { const la = hyp3(ax, ay, az) || 1, X = ax / la, Y = ay / la, Z = az / la, wx = ny * Z - nz * Y, wy = nz * X - nx * Z, wz = nx * Y - ny * X, at = (p) => { const x = p[0] - a[0], y = p[1] - a[1], z = p[2] - a[2]; return [u0 + x * X + y * Y + z * Z, v0 + x * wx + y * wy + z * wz]; }; T = [at(a), at(b), at(c), at(d)]; }
    const i = this.v(a, nx, ny, nz, T[0][0], T[0][1], C, k), j = this.v(b, nx, ny, nz, T[1][0], T[1][1], C, k), m = this.v(c, nx, ny, nz, T[2][0], T[2][1], C, k); if (c === d) this.face(i, j, m); else this.face(i, j, m, this.v(d, nx, ny, nz, T[3][0], T[3][1], C, k));
  }
  tri(a, b, c, k, colour) { this.quad(a, b, c, c, k, colour); }
  // skip: sides left out ('x' the low one, 'X' the high one, ...). Wood runs along whichever side of a face is the longer
  box(x0, y0, z0, x1, y1, z1, k, c, skip = 'y') {
    const f = (a, b, d, e) => { if (k === K.teak && hyp3(b[0] - a[0], b[1] - a[1], b[2] - a[2]) < hyp3(e[0] - a[0], e[1] - a[1], e[2] - a[2])) this.quad(b, d, e, a, k, c); else this.quad(a, b, d, e, k, c, (Math.abs(a[0]) + Math.abs(a[2])) % 7, a[1] + 1); };
    if (!skip.includes('Z')) f([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); if (!skip.includes('z')) f([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
    if (!skip.includes('X')) f([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]); if (!skip.includes('x')) f([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
    if (!skip.includes('Y')) f([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]); if (!skip.includes('y')) f([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
  }
  // round, tapering; rings: [[y, r], ...]
  turned(x, z, rings, k, c, n = 10, cap = false) {
    const C = col(c); for (let j = 0; j < rings.length - 1; j++) { const [y0, r0] = rings[j], [y1, r1] = rings[j + 1], sl = (r0 - r1) / (hyp3(y1 - y0, 0, r0 - r1) || 1), up = Math.sqrt(Math.max(0, 1 - sl * sl)); let f0 = 0, f1 = 0; for (let i = 0; i <= n; i++) { const a = i / n * 6.28319, ca = Math.cos(a), sa = Math.sin(a), g0 = this.v([x + ca * r0, y0, z + sa * r0], ca * up, sl, sa * up, a * r0, y0, C, k), g1 = this.v([x + ca * r1, y1, z + sa * r1], ca * up, sl, sa * up, a * r1, y1, C, k); if (i) this.face(f0, f1, g1, g0); f0 = g0; f1 = g1; } }
    if (cap) { const [y, r] = rings[rings.length - 1], m = this.v([x, y, z], 0, 1, 0, 0, 0, C, k); let f = 0; for (let i = 0; i <= n; i++) { const a = i / n * 6.28319, g = this.v([x + Math.cos(a) * r, y, z + Math.sin(a) * r], 0, 1, 0, 0.1, 0, C, k); if (i) this.face(m, g, f); f = g; } }
  }
  // a bar from a to b, w wide and h deep
  bar(a, b, w, h, k, c) { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = hyp3(dx, dy, dz) || 1, D = [dx / l, dy / l, dz / l]; let S = Math.abs(D[1]) > 0.9 ? [1, 0, 0] : [D[2], 0, -D[0]]; const sl = hyp3(...S) || 1; S = S.map((q) => q / sl * w / 2); const T = [D[1] * S[2] - D[2] * S[1], D[2] * S[0] - D[0] * S[2], D[0] * S[1] - D[1] * S[0]].map((q) => q / (w / 2) * h / 2), at = (p, s, t) => [p[0] + S[0] * s + T[0] * t, p[1] + S[1] * s + T[1] * t, p[2] + S[2] * s + T[2] * t]; for (const [s0, t0, s1, t1] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) this.quad(at(a, s0, t0), at(b, s0, t0), at(b, s1, t1), at(a, s1, t1), k, c); }
  // a plant: blades from one foot, arching over; n of them, L long, w wide; up: how upright
  plant(x, y, z, n, L, w, up, c0, c1, R, seg = 2) {
    const A = col(c0), B = col(c1); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R() * 0.9, l = L * (0.65 + 0.5 * R()), u = up * (0.75 + 0.45 * R()), t = R(), C = [0, 1, 2].map((q) => A[q] + (B[q] - A[q]) * t), ca = Math.cos(a), sa = Math.sin(a), pt = (f) => { const o = l * f * Math.cos(u) + l * 0.35 * f * f, h = l * f * Math.sin(u) - l * 0.55 * f * f * (1.25 - 0.6 * up); return [x + ca * o, y + h, z + sa * o]; }, nx = -ca * 0.35, nz = -sa * 0.35; let i0 = 0, i1 = 0;
      for (let s = 0; s <= seg; s++) { const f = s / seg, q = pt(Math.max(0.02, f)), W = s === seg ? 0.004 : s ? w * (1 - 0.35 * f) : w * 0.35, e = (k) => this.v([q[0] - sa * W * k, q[1], q[2] + ca * W * k], nx, 0.87, nz, k, f, C, K.leaf), g0 = e(-0.5), g1 = e(0.5); if (s) this.face(i0, i1, g1, g0); i0 = g0; i1 = g1; } }
  }
  /** what the mesh is made of: plain arrays, and how far it reaches (metres) */
  done() {
    const n = this.n, P = this.P, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < n; i++) for (let q = 0; q < 3; q++) { const v = P[i * 4 + q]; if (v < lo[q]) lo[q] = v; if (v > hi[q]) hi[q] = v; }
    return { n, P: P.slice(0, n * 4), N: this.N.slice(0, n * 4), U: this.U.slice(0, n * 2), C: this.C.slice(0, n * 4), D: this.D.slice(0, n * 4), I: n < 65536 ? new Uint16Array(this.I.subarray(0, this.ni)) : this.I.slice(0, this.ni), lo, hi };
  }
}
