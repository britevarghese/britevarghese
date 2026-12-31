// The shops along the streets, as they are: near one, a shop's painted front (kerala/ShopSigns.js) opens and there's the shop itself, the room one walks into (Interiors.js, the same dice, so the same racks and
// the same goods in the same places), its goods made of fewer corners till one stands at the door. A shop that's shut has its rolling shutter down. Each room is as wide as its front and stands square to
// its own piece of wall, as deep as the house leaves it, and none runs into the one round the corner. A few milliseconds of a picture go into it: the nearest first, those behind one last. (WebGL.)
import * as THREE from 'three';
import { shopOf } from '../kerala/ShopSigns.js';
import { matteMaterial, shineMaterial } from './Wares.js';
import { ShopFolk } from './ShopFolk.js';

const hyp = (a, b) => Math.sqrt(a * a + b * b), IN = 0.05;
// how many at once, how far off, how many kept made, and how many ms of a picture
const LEVELS = { veryLow: [5, 15, 10, 1.6], low: [10, 25, 20, 2.2], medium: [14, 32, 28, 2.6], high: [20, 42, 40, 3], ultra: [28, 55, 52, 3.5] };
const cross = (P, Q) => { for (const [A, B] of [[P, Q], [Q, P]]) for (const [ax, az] of [[A.nx, A.nz], [A.nz, -A.nx]]) { const f = (R, d) => { let lo = 1e9, hi = -1e9; for (const u of [-1, 1]) for (const v of [0, d]) { const x = R.x + R.nz * u * R.hw - R.nx * v, z = R.z - R.nx * u * R.hw - R.nz * v, q = x * ax + z * az; lo = Math.min(lo, q); hi = Math.max(hi, q); } return [lo, hi]; }, p = f(A, A.depth), q = f(B, B.depth); if (p[1] <= q[0] + 0.02 || q[1] <= p[0] + 0.02) return false; } return true; };

/** How deep each shop of a house goes: to the wall behind it, not into another's; none at all (its shutter down) where there's no room for one */
export function fit(of) {
  if (of.fitted) return; of.fitted = true; const R = of.ring, done = []; for (const S of of.all) {
    const hw = (S.hw = S.wide / 2 - 0.02), ie = S.nx, inn = -S.nz, ue = -S.nz, un = -S.nx; let d = 6.6;   // (in the tile's own metres: inward, and along the wall)
    for (const u of [-hw + 0.15, 0, hw - 0.15]) { const e = S.e + ue * u, n = S.n + un * u; for (let i = 0; i < R.length; i++) { const [a, b] = R[i], [p, q] = R[(i + 1) % R.length], dx = p - a, dy = q - b, D = ie * dy - inn * dx; if (Math.abs(D) < 1e-6) continue; const t = ((a - e) * dy - (b - n) * dx) / D, s = ((a - e) * inn - (b - n) * ie) / D; if (t > 0.35 && s >= 0 && s <= 1) d = Math.min(d, t - 0.12); } }
    for (const [a, b] of R) { const u = (a - S.e) * ue + (b - S.n) * un, t = (a - S.e) * ie + (b - S.n) * inn; if (Math.abs(u) < hw - 0.02 && t > 0.3) d = Math.min(d, t - 0.1); }
    S.depth = d; while (S.depth > 2.2 && done.some((Q) => cross(S, Q))) S.depth -= 0.35; if (S.depth < 2.2) { S.depth = 0; S.shut = true; } else done.push(S);
  }
}
/** What Interiors builds its room from: { c, side, t, open... } in the shop's own frame, its front to +z */
export function roomOf(S) {
  fit(S.of); const o = S.of, a = Math.atan2(S.nx, S.nz), hz = S.depth / 2, open = { w: S.wide - 2 * S.pw - 0.02, h: 2.2, leaf: false };
  return [{ cx: S.x - S.nx * hz, cz: S.z - S.nz * hz, hx: S.hw - IN, hz: hz - IN, cos: Math.cos(a), sin: Math.sin(a), angle: a, h: o.ceil, of: o, trade: shopOf(S.i), party: { 'x+': true, 'x-': true, 'z-': true }, bld: { floor: o.floor, ceil: o.ceil, kind: 4, shop: true, own: true, seed: (o.seed ^ Math.imul((S.i % 997) + 7, 2654435761) ^ Math.imul(Math.round(S.e * 10) + 3, 40503)) >>> 0, E0: S.t.E0, N0: S.t.N0 } }, { side: 'z+', t: 0, open }];
}
/** The house's walls while one can walk in: a slab along each, a gap where the shop is */
export function shellOf(S) {
  if (S.shell) return S.shell; const o = S.of, R = o.ring, out = [], T = 0.08, t = S.t, slab = (a, b, p, q) => { const L = hyp(p - a, q - b); if (L < 0.04) return; const ue = (p - a) / L, un = (q - b) / L, ang = Math.atan2(-ue, un), e = (a + p) / 2 - un * T, n = (b + q) / 2 + ue * T; out.push({ cx: -(t.E0 + e), cz: t.N0 + n, hx: T, hz: L / 2, cos: Math.cos(ang), sin: Math.sin(ang), angle: ang, h: o.ceil + 1, kind: 'interior' }); };
  const w = S.wide / 2 - S.pw; for (let i = 0; i < R.length; i++) { const [a, b] = R[i], [p, q] = R[(i + 1) % R.length], L = hyp(p - a, q - b); if (L < 0.05) continue; const ue = (p - a) / L, un = (q - b) / L, k = (S.e - a) * ue + (S.n - b) * un, off = Math.abs((S.e - a) * un - (S.n - b) * ue); if (off < 0.1 && k > 0 && k < L && Math.abs(-un - S.nx) < 0.05 && Math.abs(-ue - S.nz) < 0.05) { slab(a, b, a + ue * (k - w), b + un * (k - w)); slab(a + ue * (k + w), b + un * (k + w), p, q); } else slab(a, b, p, q); }
  // (a shop two fronts wide: the pillar between them)
  if (S.count > 6) { const a = Math.atan2(S.nx, S.nz); out.push({ cx: S.x, cz: S.z, hx: S.pw, hz: 0.12, cos: Math.cos(a), sin: Math.sin(a), angle: a, h: o.ceil, kind: 'interior' }); } return (S.shell = out);
}

export class StreetShops {
  constructor(game, inside) { this.game = game; this.inside = inside; this.on = new Set(); this.made = new Map(); this.job = null; this.t = 0; this.fading = new Set(); this.folk = new ShopFolk(game); this.stats = { made: 0, ms: 0, most: 0 }; }
  get level() { return LEVELS[this.game.quality?.level] || LEVELS.low; }
  /** every shop within r of (x, z): the tiles' lists */
  *near(x, z, r) { for (const t of this.game.world.tiles?.values() || []) { if (!t.shopList || !t.ready || x > -t.E0 + r || x < -t.E0 - 2000 - r || z < t.N0 - r || z > t.N0 + 2000 + r) continue; for (const S of t.shopList) { const dx = S.x - x, dz = S.z - z; if (Math.abs(dx) < r && Math.abs(dz) < r) { S.d = hyp(dx, dz); if (S.d < r) yield S; } } } }
  /** The nearest that's open, as a way in (Interiors._wayIn) */
  door(x, z, R) { let best = null; for (const S of this.near(x, z, R)) if (!S.shut && (x - S.x) * S.nx + (z - S.z) * S.nz > -1.2 && (!best || S.d < best.d)) { fit(S.of); if (!S.shut) best = { S, d: S.d }; } if (!best) return null; const S = best.S; return { shop: S, c: S.c || (S.c = this._block(S)), side: 'z+', t: 0, wall: S.depth / 2, x: S.x, z: S.z, d: S.d, key: S.key, open: roomOf(S)[1].open }; }
  // (what stands for its house: the box one's own floor is in, in the shop's frame)
  _block(S) { const [c] = roomOf(S); return { ...c, hx: S.hw, hz: S.depth / 2, sol: S.of.sol }; }

  update(dt, cam) {
    const G = this.game; if (G.rm?.look || !G.world.kerala) return; { const night = G.env?.state?.night ?? 0, day = 1 - night, lamps = 0.3 + 0.7 * night, F = this.inside.far, k = Math.min(1.15, 0.3 + 0.62 * day + 0.5 * lamps); for (const m of [F.mat, F.floorMat]) { m.userData.u.uDay.value = 0.16 + 0.74 * day; m.userData.u.uLamp.value = lamps; } F.glow.color.setScalar(lamps > 0.5 ? 1 : 0.45); { const U = G.world.M?.klBoards?.userData.fronts; if (U) U.uRoom.value = 0.42 + 0.58 * day; } matteMaterial(true).color.setScalar(k); shineMaterial(true).color.setScalar(k * 0.78); } const [most, far, keep, ms] = this.level, p = cam.position; this.t -= dt;
    if (this.t <= 0) { this.t = 0.2; this._choose(p, cam, most, far, keep); }
    if (!this.job && this.on.size && (this._body = (this._body || 0) - dt) < 0) { this._body = 0.15; this.folk.make(); }
    if (this.job) { const J = this.job, t0 = performance.now(); let q; try { do q = J.it.next(); while (!q.done && performance.now() - t0 < ms); } catch (e) { console.error(`the shop at ${J.S.key}: ${e.message}`); J.S.bad = true; this.job = null; } const d = performance.now() - t0; this.stats.ms += d; this.stats.most = Math.max(this.stats.most, d); if (q?.done) { this.job = null; this.stats.made++; this._up(J.S, q.value); } }
    for (const S of this.fading) { const to = S.want ? 1 : 0, was = S.k || 0; S.k = to ? Math.min(1, was + dt / 0.4) : Math.max(0, was - dt / 0.4); this._open(S, S.k); if (S.k === to) { this.fading.delete(S); if (!to) { S.room.group.visible = false; this.on.delete(S); } } }
    const A = this.inside.ready || this.inside.active; for (const S of this.on) S.room.group.visible = S.k > 0 && !(A?.D?.shop === S) && (p.x - S.x) * S.nx + (p.z - S.z) * S.nz > -0.5;
    { const h = G.env?.hour ?? 12; for (const S of this.on) if (!S.shut && (!S.folk || S.d > 12 && performance.now() - S.met > 90000)) { S.folk = this.folk.of(S, S.room, h); S.met = performance.now(); if (!S.folk.length) S.folk = null; } this.folk.draw(this.on, dt); }
  }
  _choose(p, cam, most, far, keep) {
    const F = this.game.onFoot, f = F?.active ? F.state : this.game.player.state, fx = -cam.matrixWorld.elements[8], fz = -cam.matrixWorld.elements[10], v = Math.hypot(f.vx || 0, f.vz || 0), L = [];
    for (const S of this.near(p.x, p.z, far)) { if (S.bad || (p.x - S.x) * S.nx + (p.z - S.z) * S.nz < 0.1) continue; const a = ((S.x - p.x) * fx + (S.z - p.z) * fz) / (S.d || 1); S.score = S.d - a * Math.min(14, 7 + v); L.push(S); }
    L.sort((a, b) => a.score - b.score); const want = new Set(L.slice(0, most)); for (const S of L.slice(most, most + 4)) if (this.on.has(S)) want.add(S);   // (one that's open doesn't shut for another a hair nearer)
    for (const S of this.on) if (!want.has(S) && S.want) { S.want = false; this.fading.add(S); }
    for (const S of want) if (S.room && !S.want) { S.want = true; S.room.group.visible = true; this.on.add(S); this.fading.add(S); }
    if (this.job && !want.has(this.job.S) && this.job.S.d > far * 1.2) this.job = null;
    if (!this.job) for (const S of L) { if (S.room || !want.has(S)) continue; this.job = { S, it: this._make(S) }; break; }
    // those left behind, and those whose tile has gone
    for (const [k, S] of this.made) if (this.game.world.tiles.get(this.game.world.key(S.t.tx, S.t.tz)) !== S.t) this._drop(S, k); if (this.made.size > keep) { const old = [...this.made.entries()].filter(([, S]) => !S.want && !this.fading.has(S)).sort((a, b) => a[1].at - b[1].at); for (const [k, S] of old.slice(0, this.made.size - keep)) this._drop(S, k); }
    for (const S of want) S.at = performance.now();
  }
  *_make(S) { fit(S.of); if (S.shut) return this._shutter(S); return yield* this.inside._steps(...roomOf(S), { gone: this.game.loot?.taken?.(S.key) }); }
  _up(S, room) { S.room = room; S.k = 0; room.group.visible = false; const I = this.inside, F = I.far; room.group.traverse((o) => { if (o.isMesh) for (const k in F) if (o.material === I[k]) o.material = F[k]; o.matrixAutoUpdate = false; o.updateMatrix(); if (o.isMesh) { o.frustumCulled = true; o.geometry.computeBoundingSphere(); } }); this.game.scene.add(room.group); room.group.updateMatrixWorld(true); S.at = performance.now(); this.made.set(S, S); }
  _drop(S, k) { this.made.delete(k); this.on.delete(S); this.fading.delete(S); S.want = false; if (S.k) this._open(S, 0); S.k = 0; const g = S.room?.group; S.room = null; if (!g) return; this.game.scene.remove(g); g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); }
  /** something's been taken out of it, or put back: its goods as they are now, next time */
  stale(S) { if (S?.room && !this.job) { const it = this._make(S), old = S.room; let q; while (!(q = it.next()).done); this.game.scene.remove(old.group); old.group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); const k = S.k, w = S.want; this._up(S, q.value); S.k = k; S.want = w; S.room.group.visible = k > 0; } }
  _open(S, k) { const m = S.t.boardsAt?.[S.chunk], a = m?.geometry.attributes.aOpen; if (!a) return; a.array.fill(Math.round(k * 255), S.from, S.from + S.count); a.addUpdateRange(S.from, S.count); a.needsUpdate = true; }
  // the rolling shutter: slats, the box it's rolled up into, a bar with its two locks, some rust and somebody's bills
  _shutter(S) {
    const a = Math.atan2(S.nx, S.nz), g = new THREE.Group(), P = [], C = [], c = new THREE.Color(), h0 = Math.abs(Math.round(S.e * 13 + S.n * 7)), base = ['#6f7a80', '#4f6f8a', '#7f8a70', '#8a7a62', '#5f6468', '#7a4a3a'][h0 % 6], L = [], add = (q, col) => { const n = q.index ? q.toNonIndexed() : q; if (!n.attributes.normal) n.computeVertexNormals(); c.set(col); const k = n.attributes.position.count, t = new Float32Array(k * 3); for (let i = 0; i < k; i++) { t[i * 3] = c.r; t[i * 3 + 1] = c.g; t[i * 3 + 2] = c.b; } n.setAttribute('color', new THREE.BufferAttribute(t, 3)); n.deleteAttribute('uv'); L.push(n); }; void P; void C;
    const bays = S.count / 6, bw = S.wide / bays; for (let b = 0; b < bays; b++) { const x0 = -S.wide / 2 + b * bw + S.pw, x1 = x0 + bw - 2 * S.pw, V = []; for (let y = 0.0; y < 2.0; y += 0.08) { const p = [[y, 0], [y + 0.03, 0.016], [y + 0.05, 0.016], [y + 0.08, 0]]; for (let i = 0; i < 3; i++) { const [q, u] = p[i], [r, v] = p[i + 1]; V.push(x0, q, u, x1, q, u, x1, r, v, x0, q, u, x1, r, v, x0, r, v); } } const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); s.computeVertexNormals(); add(s, base); const mx = (x0 + x1) / 2, w = x1 - x0; add(new THREE.BoxGeometry(w, 0.24, 0.12).translate(mx, 2.11, 0.0), base); add(new THREE.BoxGeometry(w, 0.05, 0.035).translate(mx, 0.03, 0.012), '#3a3d40'); for (const q of [-1, 1]) { add(new THREE.BoxGeometry(0.05, 0.08, 0.03).translate(mx + q * w * 0.36, 0.1, 0.03), '#c8a040'); add(new THREE.BoxGeometry(0.05, 2.1, 0.05).translate(mx + q * (w / 2 - 0.02), 1.05, 0.015), '#8d9296'); } if ((h0 >> (3 + b)) % 3 === 0) add(new THREE.PlaneGeometry(0.42, 0.58).translate(mx - 0.3, 1.25, 0.019), ['#e8e0c8', '#d8e4ec', '#f0d8c0'][h0 % 3]); }
    let n = 0; for (const q of L) n += q.attributes.position.count; const G = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) { const to = new Float32Array(n * 3); let o = 0; for (const q of L) { to.set(q.attributes[k].array, o); o += q.attributes[k].array.length; } G.setAttribute(k, new THREE.BufferAttribute(to, 3)); }
    const m = new THREE.Mesh(G, (this.steel ||= new THREE.MeshStandardMaterial({ name: 'shutter', vertexColors: true, roughness: 0.55, metalness: 0.35, side: THREE.DoubleSide }))); m.receiveShadow = true; g.add(m); g.position.set(S.x + S.nx * 0.02, S.of.floor, S.z + S.nz * 0.02); g.rotation.y = a; return { group: g, shutter: true };
  }
}
