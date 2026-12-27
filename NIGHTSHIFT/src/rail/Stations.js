// Kerala's railway stations: platforms along the tracks - where the map has them drawn, else beside the lines, as long as the place is big - at the height of a coach's floor less a step, roofs, benches,
// lamps, the yellow boards with the name in Malayalam, Hindi and English, and a bridge over the tracks. Built as one comes near (Trains.js: who waits there, and for what).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { railData, RAIL } from './Rails.js';
import { lines, onLine, stations } from './Lines.js';
const hyp = (a, b) => Math.sqrt(a * a + b * b), EDGE = 1.7, HIGH = 0.8, OUT = 2.4, STEP = 8;
export const PLATFORM = HIGH;

let PL = null;   // the map's platforms: [{ P: [[x, z], ...], open, x, z }]
function drawn() { return (PL ||= (railData()?.platforms || []).filter((p) => !p[0]).map(([, ref, q]) => { const P = []; let x = 0, z = 0; for (let i = 0; i < q.length; i += 2) { x += q[i] / 10; z += q[i + 1] / 10; P.push([x, z]); } const open = P.length < 4 || hyp(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) > 2; return { P, ref, open, x: P.reduce((a, p) => a + p[0], 0) / P.length, z: P.reduce((a, p) => a + p[1], 0) / P.length }; })); }

export class Station {
  constructor(W, k) {
    const S = stations()[k]; this.W = W; this.k = k; this.x = S[0]; this.z = S[1]; this.name = S[2]; this.ml = S[3]; this.hi = S[6] || ''; this.kind = S[5]; this.strips = []; this.fob = null; this.group = null; this.cols = [];
    // the lines through it: [{ L, W, s }], its middle on the first
    this.on = []; for (const L of lines()) if (L.metro === (this.kind === 3)) for (const Y of L.ways) { const q = Y.stops.find((e) => e.k === k); if (q) this.on.push({ L, Y, s: q.s }); }
    this.o = { x: Math.round(this.x), z: Math.round(this.z) };
  }
  // the nearest track to a point: how far across from (x, z) along (rx, rz) it lies, and its bed's height. null: none within r
  _track(x, z, r, rx, rz) { const t = this.W.tileAt(x, z), q = t?.rails?.near(-x - t.E0, z - t.N0, r, (o) => o.T.kind !== 2 && !o.T.tunnel); if (!q) return null; const Q = q[1].Q, i = q[4], ax = -(t.E0 + Q[i - 4]), az = t.N0 + Q[i - 3], bx = -(t.E0 + Q[i]), bz = t.N0 + Q[i + 1], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, u = ((x - ax) * dx + (z - az) * dz) / l2; return { c: (ax + dx * u - x) * rx + (az + dz * u - z) * rz, y: q[2] }; }
  // where the platforms are: strips of [{ s, lo, hi: [x, z], y, a, b: is a track along that edge }]
  plan() {
    if (!this.on.length) return; const A = this.on[0], B = this.on.find((q) => q !== A && q.L === A.L), near = drawn().filter((p) => hyp(p.x - this.x, p.z - this.z) < 420), half = this.kind === 2 ? 190 : this.kind === 1 ? 110 : 60, o = {}, frame = (s) => { onLine(A.Y, A.s + s, o); return { x: o.x, z: o.z, y: o.y, dx: o.dx, dz: o.dz, rx: -o.dz, rz: o.dx }; };   // (rx, rz: to the right)
    const put = (F, lo, hi) => { // (the edges brought to the tracks beside them, a coach's width off)
      let a = false, b = false; const m = (lo + hi) / 2; const q0 = this._track(F.x + F.rx * lo, F.z + F.rz * lo, 4.2, F.rx, F.rz); if (q0) { const c = lo + q0.c; if (c < m) { lo = c + EDGE; a = q0.y; } } const q1 = this._track(F.x + F.rx * hi, F.z + F.rz * hi, 4.2, F.rx, F.rz); if (q1) { const c = hi + q1.c; if (c > m) { hi = c - EDGE; b = q1.y; } } return hi - lo > 2 ? { lo, hi, a, b } : null; };
    const strip = (from, to, cut) => { let L = []; const done = () => { if (L.length > 3) this.strips.push(L); L = []; }; for (let s = from; s <= to; s += STEP) { const F = frame(s), c = cut(F, s), q = c && put(F, c[0], c[1]); if (!q) { done(); continue; } const y = (q.a !== false && q.b !== false ? Math.max(q.a, q.b) : q.a !== false ? q.a : q.b !== false ? q.b : F.y) + RAIL + HIGH; if (L.length && Math.abs(L[L.length - 1].y - y) > 0.6) done(); L.push({ s, lo: [F.x + F.rx * q.lo, F.z + F.rz * q.lo], hi: [F.x + F.rx * q.hi, F.z + F.rz * q.hi], y, a: q.a !== false, b: q.b !== false, w: q.hi - q.lo, dx: F.dx, dz: F.dz, rx: F.rx, rz: F.rz, ca: q.lo, cb: q.hi }); } done(); };
    for (const p of near) { if (p.open) continue; strip(-340, 340, (F) => { let lo = 1e9, hi = -1e9; const P = p.P; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const ta = (P[j][0] - F.x) * F.dx + (P[j][1] - F.z) * F.dz, tb = (P[i][0] - F.x) * F.dx + (P[i][1] - F.z) * F.dz; if ((ta > 0) === (tb > 0)) continue; const u = ta / (ta - tb), c = (P[j][0] + (P[i][0] - P[j][0]) * u - F.x) * F.rx + (P[j][1] + (P[i][1] - P[j][1]) * u - F.z) * F.rz; lo = Math.min(lo, c); hi = Math.max(hi, c); } return hi - lo > 1.2 && hi - lo < 40 && lo > -70 && hi < 70 ? [lo, hi] : null; }); }
    if (!this.strips.length) {   // (none drawn: one each side of the lines)
      const wide = this.kind === 2 ? 6.5 : this.kind === 1 ? 5 : 3.6, at = (F) => { if (!B) return 0; const q = {}; onLine(B.Y, B.s - (F.s0 ?? 0), q); return (q.x - F.x) * F.rx + (q.z - F.z) * F.rz; }; const other = (F, s) => { F.s0 = s; const c = at(F); return Math.abs(c) < 25 ? c : 0; }, clear = (F, lo, hi, sd) => { for (let c = sd > 0 ? lo : hi; sd > 0 ? c <= hi : c >= lo; c += sd * 0.8) { const q = this._track(F.x + F.rx * c, F.z + F.rz * c, 1.5, F.rx, F.rz); if (q) return sd > 0 ? [lo, c - 0.8] : [c + 0.8, hi]; const t = this.W.tileAt(F.x + F.rx * c, F.z + F.rz * c); if (!t?.ready || t.onRoad(-(F.x + F.rx * c) - t.E0, F.z + F.rz * c - t.N0, 0.4, -1, 7.5)) return sd > 0 ? [lo, c - 0.8] : [c + 0.8, hi]; } return [lo, hi]; };
      strip(-half, half, (F, s) => { const c = Math.min(0, other(F, s)); return clear(F, c - EDGE - wide, c - EDGE, -1); }); if (B && Math.abs(at(frame(0))) > 2.5) strip(-half, half, (F, s) => { const c = Math.max(0, other(F, s)); return clear(F, c + EDGE, c + EDGE + wide, 1); });
    }
  }
  // the edges a train of one of its lines stops along: [{ on, strip, side, m: the middle of what's along it }]
  sides() {
    if (this._sd) return this._sd; const out = []; for (const q of this.on) { const W = [], o = {}; for (let k = -340; k <= 340; k += 6) { onLine(q.Y, q.s + k, o); W.push([o.x, o.z]); } for (const L of this.strips) for (const e of ['lo', 'hi']) { const by = L.filter((p) => W.some(([x, z]) => { const a = (x - p[e][0]) * p.dx + (z - p[e][1]) * p.dz; return Math.abs(a) < 3.2 && Math.abs((x - p[e][0]) * p.rx + (z - p[e][1]) * p.rz) < 2.2; })); if (by.length > 2) out.push({ on: q, strip: L, side: e, by, m: by.reduce((a, p) => (Math.abs(p.s) < Math.abs(a.s) ? p : a)) }); } } return (this._sd = out);
  }

  // what one stands on there, or -Infinity. y: how high one is (the bridge is over the platforms)
  floorAt(x, z, y) {
    if (hyp(x - this.x, z - this.z) > 400) return -Infinity; let best = -Infinity; const B = this.fob; if (B && y !== undefined) { const a = (x - B.x) * B.dx + (z - B.z) * B.dz, c = (x - B.x) * B.rx + (z - B.z) * B.rz; if (Math.abs(a) < 1.35 && c > B.c0 && c < B.c1 && y > B.y - 1.1) best = B.y; else for (const s of B.stairs) if (Math.abs(c - s) < 1.15 && a > 1.3 && a < 1.3 + B.run) { const h = B.y - (a - 1.3) / B.run * (B.y - B.base); if (y > h - 0.9) best = Math.max(best, h); } }
    for (const L of this.strips) { const p = L[0], q = L[L.length - 1], a0 = (x - p.lo[0]) * p.dx + (z - p.lo[1]) * p.dz; if (a0 < -12 || a0 > q.s - p.s + 40) continue; for (let i = 1; i < L.length; i++) { const A = L[i - 1], B2 = L[i], a = (x - A.lo[0]) * A.dx + (z - A.lo[1]) * A.dz, l = (B2.lo[0] - A.lo[0]) * A.dx + (B2.lo[1] - A.lo[1]) * A.dz || 1, u = a / l; if (u < 0 || u > 1) continue; const lx = A.lo[0] + (B2.lo[0] - A.lo[0]) * u, lz = A.lo[1] + (B2.lo[1] - A.lo[1]) * u, hx = A.hi[0] + (B2.hi[0] - A.hi[0]) * u, hz = A.hi[1] + (B2.hi[1] - A.hi[1]) * u, w = (x - lx) * A.rx + (z - lz) * A.rz, W = (hx - lx) * A.rx + (hz - lz) * A.rz, ya = this._top(L, i - 1), top = ya + (this._top(L, i) - ya) * u; if (w >= 0 && w <= W) best = Math.max(best, top); else if (w < 0 && w > -OUT && !A.a) best = Math.max(best, top + w / OUT * 1.25); else if (w > W && w < W + OUT && !A.b) best = Math.max(best, top - (w - W) / OUT * 1.25); break; } }
    return best;
  }
  _top(L, i) { const n = L.length - 1; return L[i].y - (i === 0 || i === n ? HIGH + RAIL : 0); }   // (its ends slope down to the ground)

  build(mats, scene) {
    this.plan(); const G = (this.group = new THREE.Group()); G.name = `station:${this.name}`; G.position.set(this.o.x, 0, this.o.z); scene.add(G); if (!this.strips.length) return this; const O = this.o, top = { p: [], u: [], x: [] }, side = { p: [], x: [] }, line = { p: [], x: [] }, quad = (B, a) => B.x.push(a, a + 1, a + 2, a + 1, a + 3, a + 2), steel = [], sheet = [], stone = [], lamps = [], box = (A, w, h, d, x, y, z, yaw) => { const g = new THREE.BoxGeometry(w, h, d); g.rotateY(yaw); g.translate(x, y, z); A.push(g); };
    const mid = this.strips.reduce((a, L) => a + L[L.length >> 1].s, 0) / this.strips.length, cover = this.kind === 2 ? 0.55 : this.kind === 1 ? 0.3 : 0.14;
    // (a wide one, round the station's house: roofed and lit along the track, eight metres of it)
    const core = (q) => { const w = Math.min(q.w, 8.5), c = q.w <= 8.5 || q.a === q.b ? q.w / 2 : q.a ? w / 2 : q.w - w / 2; return [q.lo[0] + q.rx * c - O.x, q.lo[1] + q.rz * c - O.z, w]; };
    // the bridge over the lines: from the first platform to the last
    if (this.kind > 0 && this.strips.length > 1) { const F = {}; onLine(this.on[0].Y, this.on[0].s + 34, F); const f = { x: F.x, z: F.z, dx: F.dx, dz: F.dz, rx: -F.dz, rz: F.dx }, at = this.strips.map((L) => { const p = L.find((q) => q.s >= 34 && q.s < 34 + STEP); if (!p) return null; const [a, b] = core(p); return [a + O.x, b + O.z, p.y, p.w]; }).filter((q) => q && q[3] > 2.6).map((q) => [(q[0] - f.x) * f.rx + (q[1] - f.z) * f.rz, q[2]]).sort((a, b) => a[0] - b[0]); if (at.length > 1) this.fob = { ...f, y: F.y + 7.1, base: at[0][1], c0: at[0][0] - 1.4, c1: at[at.length - 1][0] + 1.4, stairs: at.map((q) => q[0]), run: 11.5 }; }
    const gap = (s) => this.fob && s > 30 && s < 50;
    for (const L of this.strips) {
      const n = L.length; let acc = 0; for (let i = 0; i < n; i++) {
        const q = L[i], y = this._top(L, i); if (i) acc += hyp(q.lo[0] - L[i - 1].lo[0], q.lo[1] - L[i - 1].lo[1]); const o = top.p.length / 3, e = (v, k, h) => [v[0] + q.rx * k - O.x, h, v[1] + q.rz * k - O.z]; top.p.push(...e(q.lo, 0, y), ...e(q.hi, 0, y)); top.u.push(0, acc / 3, q.w / 3, acc / 3); if (i) { const a = o - 2; top.x.push(a, a + 1, o, a + 1, o + 1, o); }
        // down its sides: a wall to the track; to the street a paved slope
        for (const [v, on, sg] of [[q.lo, q.a, -1], [q.hi, q.b, 1]]) { const b = side.p.length / 3; side.p.push(...e(v, 0, y), ...(on ? e(v, sg * 0.02, q.y - HIGH - RAIL - 0.7) : e(v, sg * OUT, y - 1.25))); if (i) { const a = b - 4; if (sg < 0) side.x.push(a, b, a + 1, a + 1, b, b + 1); else side.x.push(a, a + 1, b, a + 1, b + 1, b); } }
        for (const [v, on, sg] of [[q.lo, q.a, 1], [q.hi, q.b, -1]]) { const b = line.p.length / 3; line.p.push(...e(v, sg * 0.42, y + 0.012), ...e(v, sg * 0.74, y + 0.012)); if (i && on && L[i - 1][sg > 0 ? 'a' : 'b']) { const a = b - 4; if (sg < 0) line.x.push(a, b, a + 1, a + 1, b, b + 1); else line.x.push(a, a + 1, b, a + 1, b + 1, b); } }
        if (i && i < n - 1) { // solid along the track, so one on the line stands before it, and one up there walks on
          const p = L[i - 1], yaw = Math.atan2(q.dx, q.dz); for (const [a, b, on, sg] of [[p.lo, q.lo, q.a, 1], [p.hi, q.hi, q.b, -1]]) if (on) this._solid((a[0] + b[0]) / 2 + q.rx * sg * 0.16, (a[1] + b[1]) / 2 + q.rz * sg * 0.16, 0.16, hyp(b[0] - a[0], b[1] - a[1]) / 2, yaw, q.y - 0.02);
        }
      }
      // roof, benches, lamps, boards
      const len = L[n - 1].s - L[0].s, c0 = mid - len * cover / 2, c1 = mid + len * cover / 2; for (let i = 1; i < n - 1; i++) {
        const q = L[i], yaw = Math.atan2(q.dx, q.dz), [cx, cz, wide] = core(q), y = q.y, under = q.s > c0 && q.s < c1 && !gap(q.s), nx = L[i + 1]; if (under && this.kind !== 0 || under && i % 2) {
          const l = hyp(nx.lo[0] - q.lo[0], nx.lo[1] - q.lo[1]) + 0.05, w = Math.max(2, wide - (q.a ? 0.35 : -0.3) - (q.b ? 0.35 : -0.3)), [nx0, nz0] = core(nx), mx = (cx + nx0) / 2, mz = (cz + nz0) / 2; for (const sd of [-1, 1]) { const g = new THREE.BoxGeometry(w / 2 + 0.05, 0.05, l); g.rotateZ(sd * 0.12); g.translate(sd * w / 4, 4.05 + w / 4 * 0.12, 0); g.rotateY(yaw); g.translate(mx, y, mz); sheet.push(g); } { box(steel, 0.18, 4.0, 0.18, cx, y + 2.0, cz, yaw); box(steel, w * 0.9, 0.12, 0.1, cx, y + 3.98, cz, yaw); this._solid(cx + O.x, cz + O.z, 0.13, 0.13, yaw, y + 4); }
          if (i % 2) { for (const sd of [-1, 1]) { const g = new THREE.BoxGeometry(0.42, 0.06, 1.7).translate(sd * 0.32, 0.45, 2.2); stone.push(g.clone().rotateY(yaw).translate(cx, y, cz)); } const b = new THREE.BoxGeometry(0.5, 0.42, 0.14); for (const v of [1.6, 2.8]) stone.push(b.clone().translate(0, 0.21, v).rotateY(yaw).translate(cx, y, cz)); stone.push(new THREE.BoxGeometry(0.06, 0.5, 1.7).translate(0, 0.72, 2.2).rotateY(yaw).translate(cx, y, cz)); }
        } else if (i % 3 === 0 && !gap(q.s)) { box(steel, 0.1, 4.6, 0.1, cx, y + 2.3, cz, yaw); box(steel, 1.5, 0.05, 0.06, cx, y + 4.55, cz, yaw); for (const sd of [-0.7, 0.7]) lamps.push([cx + q.rx * sd, y + 4.5, cz + q.rz * sd, yaw]); this._solid(cx + O.x, cz + O.z, 0.08, 0.08, yaw, y + 4); }
        if (under && i % 2 === 0) lamps.push([cx, y + 3.9, cz, yaw]);
      }
      for (const i of [2, n - 3]) if (n > 6) this._board(L[i], G, mats, box, steel, core);
    }
    const mesh = (B, mat, name) => { if (!B.x.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3)); if (B.u) g.setAttribute('uv', new THREE.Float32BufferAttribute(B.u, 2)); g.setIndex(B.x); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.name = name; m.receiveShadow = true; G.add(m); return m; };
    mesh(top, mats.pave, 'platforms'); mesh(side, mats.wall, 'platformSides'); mesh(line, mats.line, 'platformLine');
    if (this.fob) this._bridge(steel, sheet, stone, box);
    for (const [A, mat, name, sh] of [[steel, mats.steel, 'stationSteel', 1], [sheet, mats.sheet, 'stationRoof', 1], [stone, mats.stone, 'stationStone', 0]]) if (A.length) { const m = new THREE.Mesh(mergeGeometries(A), mat); m.name = name; m.castShadow = !!sh; m.receiveShadow = true; G.add(m); }
    if (lamps.length) { const im = new THREE.InstancedMesh(mats.lampGeo ||= new THREE.BoxGeometry(0.16, 0.06, 1.1), mats.lamp, lamps.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3(); lamps.forEach(([x, y, z, a], i) => im.setMatrixAt(i, M.compose(v.set(x, y, z), q.setFromAxisAngle(up, a), one))); im.name = 'stationLamps'; im.computeBoundingSphere(); G.add(im); }
    return this;
  }
  _solid(x, z, hx, hz, yaw, h) { const c = { cx: x, cz: z, hx, hz, cos: Math.cos(yaw), sin: Math.sin(yaw), angle: yaw, h, kind: 'building', minX: Infinity, maxX: 0, minZ: 0, maxZ: 0, _q: 0 }; this.cols.push(c); this.W.collision.add(c); }
  // the yellow board, read from the trains: on two posts, its back the same
  _board(q, G, mats, box, steel, core) {
    const yaw = Math.atan2(q.rx, q.rz), [x, z] = core(q), w = 3.4, h = 1.7; this._bm ||= new THREE.MeshStandardMaterial({ map: boardTexture(this.ml, this.hi, this.name.toUpperCase()), roughness: 0.55 }); for (const f of [0, Math.PI]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this._bm); m.position.set(x + Math.sin(yaw + f) * 0.05, q.y + 2.05, z + Math.cos(yaw + f) * 0.05); m.rotation.y = yaw + f; m.name = 'stationBoard'; G.add(m); } box(steel, w + 0.12, h + 0.12, 0.06, x, q.y + 2.05, z, yaw); for (const d of [-w / 2 + 0.2, w / 2 - 0.2]) box(steel, 0.12, 1.4, 0.12, x + Math.cos(yaw) * d, q.y + 0.65, z - Math.sin(yaw) * d, yaw); this._solid(x + this.o.x, z + this.o.z, w / 2, 0.08, yaw, q.y + 3);
  }
  _bridge(steel, sheet, stone, box) {
    const B = this.fob, yaw = Math.atan2(B.dx, B.dz), O = this.o, P = (a, c) => [B.x + B.dx * a + B.rx * c - O.x, B.z + B.dz * a + B.rz * c - O.z], w = B.c1 - B.c0, m = (B.c0 + B.c1) / 2; { const [x, z] = P(0, m); box(stone, w, 0.16, 2.7, x, B.y - 0.09, z, yaw); for (const s of [-1.32, 1.32]) { const [a, b] = P(s, m); box(steel, w, 0.42, 0.12, a, B.y - 0.3, b, yaw); box(steel, w, 0.06, 0.06, a, B.y + 1.1, b, yaw); box(steel, w, 0.04, 0.04, a, B.y + 0.55, b, yaw); } const g = new THREE.BoxGeometry(w + 0.6, 0.05, 3.3); g.rotateY(yaw); g.translate(x, B.y + 2.75, z); sheet.push(g); for (let c = B.c0; c <= B.c1 + 0.1; c += w / Math.max(2, Math.round(w / 3))) for (const s of [-1.32, 1.32]) { const [a, b] = P(s, c); box(steel, 0.08, 2.75, 0.08, a, B.y + 1.37, b, yaw); } }
    for (const c of B.stairs) { const N = 34, dy = (B.y - B.base) / N, da = B.run / N; for (let i = 0; i < N; i++) { const [x, z] = P(1.35 + (i + 0.5) * da, c); box(stone, 2.2, 0.07, da + 0.05, x, B.y - (i + 0.5) * dy - 0.04, z, yaw); } const L = hyp(B.run, B.y - B.base), pitch = Math.atan2(B.y - B.base, B.run); for (const s of [-1.12, 1.12]) for (const [h, t] of [[-0.14, 0.26], [1.0, 0.06], [0.5, 0.04]]) { const g = new THREE.BoxGeometry(0.07, t, L); g.rotateX(pitch); g.rotateY(yaw); const [x, z] = P(1.35 + B.run / 2, c + s); g.translate(x, (B.y + B.base) / 2 + h, z); steel.push(g); } for (const [a, h] of [[0, B.y - 0.4], [1.35 + B.run * 0.5, (B.y + B.base) / 2 - 0.2]]) for (const s of [-1.05, 1.05]) { const [x, z] = P(a, c + s); box(steel, 0.18, h - B.base, 0.18, x, (h + B.base) / 2, z, yaw); this._solid(x + O.x, z + O.z, 0.1, 0.1, yaw, h); } }
  }
  dispose() { for (const c of this.cols) this.W.collision.remove(c); this.cols.length = 0; this.group?.traverse((o) => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && o.name !== 'stationLamps') o.geometry.dispose(); }); this._bm?.map.dispose(); this._bm?.dispose(); this.group?.removeFromParent(); this.group = null; }
}

function boardTexture(ml, hi, en) {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const g = cv.getContext('2d'); g.fillStyle = '#f5c400'; g.fillRect(0, 0, 1024, 512); g.strokeStyle = '#141414'; g.lineWidth = 10; g.strokeRect(16, 16, 992, 480); g.fillStyle = '#141414'; g.textAlign = 'center'; g.textBaseline = 'middle'; const R = [[ml, '"Anek Malayalam", "Noto Sans Malayalam", "Nirmala UI", Kartika, sans-serif', 116], [hi, '"Noto Sans Devanagari", "Nirmala UI", Mangal, sans-serif', 108], [en, 'Arial, "Liberation Sans", sans-serif', 124]].filter((q) => q[0]), h = 440 / R.length;
  R.forEach(([t, f, s], i) => { g.font = `bold ${R.length === 1 ? 150 : s}px ${f}`; g.fillText(t, 512, 40 + h * (i + 0.5), 930); }); const T = new THREE.CanvasTexture(cv); T.colorSpace = THREE.SRGBColorSpace; T.anisotropy = 8; return T;
}
export function stationMaterials() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'); let sd = 11; const R = () => ((sd = (sd * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const v = 150 + R() * 26; g.fillStyle = `rgb(${v | 0},${v - 4 | 0},${v - 12 | 0})`; g.fillRect(i * 42.7, j * 42.7, 41, 41); } g.globalAlpha = 0.12; for (let i = 0; i < 900; i++) { g.fillStyle = R() < 0.5 ? '#3a342c' : '#e8e2d6'; g.fillRect(R() * 256, R() * 256, 1 + R() * 5, 1 + R() * 3); } const map = new THREE.CanvasTexture(cv); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  return { pave: new THREE.MeshStandardMaterial({ map, roughness: 0.85 }), wall: new THREE.MeshStandardMaterial({ color: 0x9b9285, roughness: 0.95, side: THREE.DoubleSide }), line: new THREE.MeshStandardMaterial({ color: 0xe3b21a, roughness: 0.8 }), steel: new THREE.MeshStandardMaterial({ color: 0x4d6f93, roughness: 0.55, metalness: 0.3 }), sheet: new THREE.MeshStandardMaterial({ color: 0xc9d2d6, roughness: 0.5, metalness: 0.25, side: THREE.DoubleSide }), stone: new THREE.MeshStandardMaterial({ color: 0x8d8579, roughness: 0.8 }), lamp: new THREE.MeshStandardMaterial({ color: 0xf4f6f2, emissive: 0xfff2d8, emissiveIntensity: 0 }) };
}
