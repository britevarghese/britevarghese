// The shops along the streets, as they are: near one, a shop's painted front (kerala/ShopSigns.js) opens and there's the shop itself, the room one walks into (Interiors.js, the same dice, so the same racks and
// the same goods in the same places), its goods made of fewer corners till one stands at the door. A shop that's shut has its rolling shutter down. Each room is as wide as its front and stands square to
// its own piece of wall, as deep as the house leaves it, and none runs into the one round the corner. A few milliseconds of a picture go into it: the nearest first, those behind one last. (WebGL.)
import * as THREE from 'three';
import { shopOf } from '../kerala/ShopSigns.js';
import { matteMaterial, shineMaterial } from './Wares.js';
import { ShopFolk } from './ShopFolk.js';
import { PRESETS } from '../core/QualityManager.js';

const hyp = (a, b) => Math.sqrt(a * a + b * b), IN = 0.05;
function drop() { this.array = null; }   // (once it's on the graphics card: a megabyte and a half a shop)
const cross = (P, Q) => { for (const [A, B] of [[P, Q], [Q, P]]) for (const [ax, az] of [[A.nx, A.nz], [A.nz, -A.nx]]) { const f = (R, d) => { let lo = 1e9, hi = -1e9; for (const u of [-1, 1]) for (const v of [0, d]) { const x = R.mx + R.nz * u * R.hw - R.nx * v, z = R.mz - R.nx * u * R.hw - R.nz * v, q = x * ax + z * az; lo = Math.min(lo, q); hi = Math.max(hi, q); } return [lo, hi]; }, p = f(A, A.depth), q = f(B, B.depth); if (p[1] <= q[0] + 0.02 || q[1] <= p[0] + 0.02) return false; } return true; };

/** How deep each shop of a house goes: to the wall behind it, not into another's. Where two meet at a corner of the house the one has its room there, and the other front is that one's show window: a shelf
 *  or two behind glass (KeralaTile gives both the same board). Where the wall only bends, both are a little narrower. The ground come up through the floor: its shutter is down */
const WINDOW = 0.76, CORNER = 0.64;
const lay = (S) => { const w = S.wide / 2 - 0.02, W = S.wide / 2 - S.pw - 0.01, k = (S.cl - S.cr) / 2; S.hw = w - (S.cl + S.cr) / 2; S.mid = k; S.mx = S.x + S.nz * k; S.mz = S.z - S.nx * k; S.ol = Math.max(-W, -w + S.cl + 0.04); S.or = Math.min(W, w - S.cr - 0.04); };
const narrow = (S, to, by) => { const u = (to.x - S.x) * S.nz - (to.z - S.z) * S.nx; if (u > 0) S.cr += by; else S.cl += by; lay(S); };
export function fit(of) {
  if (of.fitted) return; of.fitted = true; const R = of.ring, L = [], shut = (S) => { S.depth = 0; S.shut = true; }; for (const S of of.all) {
    S.cl = S.cr = 0; S.window = false; lay(S); S.depth = 0; if (S.shut) continue; const hw = S.hw, ie = S.nx, inn = -S.nz, ue = -S.nz, un = -S.nx; let d = 6.6;   // (in the tile's own metres: inward, and along the wall)
    for (const u of [-hw + 0.15, 0, hw - 0.15]) { const e = S.e + ue * u, n = S.n + un * u; for (let i = 0; i < R.length; i++) { const [a, b] = R[i], [p, q] = R[(i + 1) % R.length], dx = p - a, dy = q - b, D = ie * dy - inn * dx; if (Math.abs(D) < 1e-6) continue; const t = ((a - e) * dy - (b - n) * dx) / D, s = ((a - e) * inn - (b - n) * ie) / D; if (t > 0.35 && s >= 0 && s <= 1) d = Math.min(d, t - 0.12); } }
    for (const Q of of.all) { const T = -((Q.x - S.x) * S.nx + (Q.z - S.z) * S.nz), u = (Q.x - S.x) * S.nz - (Q.z - S.z) * S.nx; if (Q.nx * S.nx + Q.nz * S.nz < -0.9 && T > 4.6 && T < 13.4 && Math.abs(u) < (S.wide + Q.wide) / 2) d = Math.min(d, T / 2 - 0.07); }   // (one behind it that faces the other street: the wall between them half-way)
    for (const [a, b] of R) { const u = (a - S.e) * ue + (b - S.n) * un, t = (a - S.e) * ie + (b - S.n) * inn; if (Math.abs(u) < hw - 0.02 && t > 0.3) d = Math.min(d, t - 0.1); }
    if (d < WINDOW + 0.05) { shut(S); continue; } S.window = d < 2.2; S.depth = S.window ? WINDOW : d; L.push(S);
  }
  for (let j = 1; j < L.length; j++) for (let i = 0; i < j; i++) {
    let P = L[i], Q = L[j]; if (P.shut || Q.shut || !cross(P, Q)) continue; const dot = P.nx * Q.nx + P.nz * Q.nz;
    if (dot > CORNER) { for (let k = 0; k < 12 && cross(P, Q); k++) { for (const [A, B] of [[P, Q], [Q, P]]) if (A.hw > 1.05) narrow(A, B, 0.06); const D = P.depth > Q.depth ? P : Q; if (D.depth > 2.6) D.depth = Math.max(2.5, D.depth - 0.5); } if (cross(P, Q)) { Q.window = true; Q.depth = WINDOW; if (cross(P, Q)) shut(Q); } continue; }
    // (not at the corner itself: each a little less deep)
    const p = P.depth, q = Q.depth; for (let k = 0; k < 20 && cross(P, Q); k++) { const D = !P.window && (Q.window || P.depth > Q.depth) ? P : Q; if (D.window || D.depth < 2.55) break; D.depth -= 0.35; } if (!cross(P, Q)) continue; P.depth = p; Q.depth = q;
    if (P.window) [P, Q] = [Q, P]; if (P.window) { shut(Q); continue; } Q.window = true; Q.depth = WINDOW; if (P.hw > 1.4 && cross(P, Q)) narrow(P, Q, WINDOW + 0.04); if (cross(P, Q)) shut(Q);
  }
  for (const S of L) { if (S.shut) continue; let hi = -1e9; for (let q = 0.3; q < S.depth; q += 1.1) for (const u of [-S.hw * 0.85, 0, S.hw * 0.85]) hi = Math.max(hi, S.t.heightAt(-(S.mx - S.nx * q + S.nz * u) - S.t.E0, S.mz - S.nz * q - S.nx * u - S.t.N0)); if (hi > S.floor + 0.02) shut(S); }
}
/** What Interiors builds its room from: { c, side, t, open... } in the shop's own frame, its front to +z */
export function roomOf(S) {
  fit(S.of); const o = S.of, a = Math.atan2(S.nx, S.nz), hz = S.depth / 2, open = { w: S.or - S.ol, h: 2.2, leaf: false }, t = (S.ol + S.or) / 2 - S.mid;
  return [{ cx: S.mx - S.nx * hz, cz: S.mz - S.nz * hz, hx: S.hw - IN, hz: hz - IN, cos: Math.cos(a), sin: Math.sin(a), angle: a, h: o.ceil, of: o, trade: shopOf(S.i), party: { 'x+': true, 'x-': true, 'z-': true }, bld: { floor: S.floor, ceil: o.ceil, kind: 4, shop: true, own: true, window: S.window, seed: (o.seed ^ Math.imul((S.i % 997) + 7, 2654435761) ^ Math.imul(Math.round(S.e * 10) + 3, 40503)) >>> 0, E0: S.t.E0, N0: S.t.N0 } }, { side: 'z+', t, open }];
}
/** The house's walls while one can walk in: a slab along each, a gap where the shop is */
export function shellOf(S) {
  if (S.shell) return S.shell; const o = S.of, R = o.ring, out = [], T = 0.08, t = S.t, slab = (a, b, p, q) => { const L = hyp(p - a, q - b); if (L < 0.04) return; const ue = (p - a) / L, un = (q - b) / L, ang = Math.atan2(-ue, un), e = (a + p) / 2 - un * T, n = (b + q) / 2 + ue * T; out.push({ cx: -(t.E0 + e), cz: t.N0 + n, hx: T, hz: L / 2, cos: Math.cos(ang), sin: Math.sin(ang), angle: ang, h: o.ceil + 1, kind: 'interior' }); };
  for (let i = 0; i < R.length; i++) { const [a, b] = R[i], [p, q] = R[(i + 1) % R.length], L = hyp(p - a, q - b); if (L < 0.05) continue; const ue = (p - a) / L, un = (q - b) / L, k = (S.e - a) * ue + (S.n - b) * un, off = Math.abs((S.e - a) * un - (S.n - b) * ue); if (off < 0.1 && k > 0 && k < L && Math.abs(-un - S.nx) < 0.05 && Math.abs(-ue - S.nz) < 0.05) { slab(a, b, a + ue * (k + S.ol), b + un * (k + S.ol)); slab(a + ue * (k + S.or), b + un * (k + S.or), p, q); } else slab(a, b, p, q); }
  // (a shop two fronts wide: the pillar between them)
  if (S.count > 6) { const a = Math.atan2(S.nx, S.nz); out.push({ cx: S.x, cz: S.z, hx: S.pw, hz: 0.12, cos: Math.cos(a), sin: Math.sin(a), angle: a, h: o.ceil, kind: 'interior' }); } return (S.shell = out);
}

export class StreetShops {
  constructor(game, inside) { this.game = game; this.inside = inside; this.on = new Set(); this.made = new Map(); this.job = null; this.t = 0; this.fading = new Set(); this.folk = new ShopFolk(game); this.stats = { made: 0, ms: 0, most: 0 }; }
  get level() { return this.game.preset?.shops || PRESETS.low.shops; }
  /** what it sells (ShopSigns' FRONTS) */
  frontOf(S) { return shopOf(S.i).front; }
  /** every shop within r of (x, z): the tiles' lists */
  *near(x, z, r) { for (const t of this.game.world.tiles?.values() || []) { if (!t.shopList || !t.ready || x > -t.E0 + r || x < -t.E0 - 2000 - r || z < t.N0 - r || z > t.N0 + 2000 + r) continue; for (const S of t.shopList) { const dx = S.x - x, dz = S.z - z; if (Math.abs(dx) < r && Math.abs(dz) < r) { S.d = hyp(dx, dz); if (S.d < r) yield S; } } } }
  /** The nearest that's open, as a way in (Interiors._wayIn) */
  door(x, z, R) {
    let best = null; for (const S of this.near(x, z, R + 1.5)) { if (S.shut || S.closed || S.window || (x - S.x) * S.nx + (z - S.z) * S.nz < -1.2) continue; fit(S.of); if (S.shut || S.window) continue; const u = (S.ol + S.or) / 2, ox = S.x + S.nz * u, oz = S.z - S.nx * u, d = hyp(ox - x, oz - z); if (d < R && (!best || d < best.d)) best = { S, d, x: ox, z: oz }; } if (!best) return null;   // (as far as it is to the middle of its opening, here and in Interiors._come: with two measures, two of them side by side took the way in from each other for ever)
    const S = best.S, O = roomOf(S)[1]; return { shop: S, c: S.c || (S.c = this._block(S)), side: 'z+', t: O.t, wall: S.depth / 2, x: best.x, z: best.z, d: best.d, key: S.key, open: O.open };
  }
  /** where one steps in: between its pillars, clear of what's stacked there */
  wayIn(S) { const w = S.room && !S.shut ? (S.way ??= this.folk._way(S) ?? 99) : 99, u = w !== 99 ? w + S.mid : S.count > 6 ? Math.max(S.ol + 0.5, -S.wide / 4) : (S.ol + S.or) / 2; return { x: S.x + S.nz * u, z: S.z - S.nx * u }; }
  // (what stands for its house: the box one's own floor is in, in the shop's frame)
  _block(S) { const [c] = roomOf(S); return { ...c, hx: S.hw, hz: S.depth / 2, sol: S.of.sol }; }

  update(dt, cam) {
    const G = this.game; if (G.rm?.look || !G.world.kerala) return; { const night = G.env?.state?.night ?? 0, day = 1 - night, lamps = 0.3 + 0.7 * night, F = this.inside.far, k = Math.min(1.15, 0.3 + 0.62 * day + 0.5 * lamps); for (const m of [F.mat, F.floorMat]) { m.userData.u.uDay.value = 0.16 + 0.74 * day; m.userData.u.uLamp.value = lamps; } F.glow.color.setScalar(lamps > 0.5 ? 1 : 0.45); { const U = G.world.M?.klBoards?.userData.fronts; if (U) U.uRoom.value = 0.42 + 0.58 * day; } matteMaterial(true).color.setScalar(k); shineMaterial(true).color.setScalar(k * 0.78); } const [most, far, keep, ms] = this.level, p = cam.position; this.t -= dt;
    if (this.t <= 0) { this.t = 0.2; this._choose(p, cam, most, far, keep); }
    if (!this.job && this.on.size && (this._body = (this._body || 0) - dt) < 0) { this._body = 0.15; this.folk.make(); }
    if (this.job) { const J = this.job, t0 = performance.now(); let q; try { do q = J.it.next(); while (!q.done && performance.now() - t0 < ms); } catch (e) { console.error(`the shop at ${J.S.key}: ${e.message}`); J.S.bad = true; this.job = null; } const d = performance.now() - t0; this.stats.ms += d; this.stats.most = Math.max(this.stats.most, d); if (q?.done) { this.job = null; this.stats.made++; this._up(J.S, q.value); } }
    for (const S of this.fading) { const to = S.want ? 1 : 0, was = S.k || 0; S.k = to ? Math.min(1, was + dt / 0.4) : Math.max(0, was - dt / 0.4); this._open(S, S.k); if (S.k === to) { this.fading.delete(S); if (!to) { S.room.group.visible = false; this.on.delete(S); } } }
    const A = this.inside.ready || this.inside.active; for (const S of this.on) S.room.group.visible = S.k > 0 && !(A?.D?.shop === S) && (p.x - S.x) * S.nx + (p.z - S.z) * S.nz > -0.5;
    { const h = G.env?.hour ?? 12; for (const S of this.on) if (!S.shut && (!S.folk || S.d > 12 && performance.now() - S.met > 90000)) { S.folk = this.folk.of(S, S.room, h); S.met = performance.now(); if (!S.folk.length) S.folk = null; } if (dt > 0 && dt < 0.2 && G.peds && !G.peds.off) this.folk.visits(this.on, dt, G.peds, h); this.folk.draw(this.on, dt); }
  }
  _choose(p, cam, most, far, keep) {
    const F = this.game.onFoot, f = F?.active ? F.state : this.game.player.state, fx = -cam.matrixWorld.elements[8], fz = -cam.matrixWorld.elements[10], v = Math.hypot(f.vx || 0, f.vz || 0), L = [];
    for (const S of this.near(p.x, p.z, far)) { if (S.bad || (S.closed && !(S.sk < 1)) || (p.x - S.x) * S.nx + (p.z - S.z) * S.nz < 0.1) continue; const a = ((S.x - p.x) * fx + (S.z - p.z) * fz) / (S.d || 1); S.score = S.d - a * Math.min(14, 7 + v); L.push(S); }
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
  _up(S, room) { S.room = room; S.k = 0; room.group.visible = false; if (!S.shut) this._front(S, room); const I = this.inside, F = I.far; room.group.traverse((o) => { if (o.isMesh) for (const k in F) if (o.material === I[k]) o.material = F[k]; o.matrixAutoUpdate = false; o.updateMatrix(); if (o.isMesh) { o.frustumCulled = true; o.geometry.computeBoundingSphere(); if (!S.shut) for (const a of [...Object.values(o.geometry.attributes), o.geometry.index]) if (a) a.onUpload(drop); } }); this.game.scene.add(room.group); room.group.updateMatrixWorld(true); S.at = performance.now(); this.made.set(S, S); }
  // beside an opening narrower than the front (the show window round the corner has its room there) the wall; before a show window its glass
  _front(S, room) {
    const W = S.wide / 2 - S.pw, hz = S.depth / 2, y0 = 0, add = (u0, u1, h, d, mat, z = 0.03) => { if (u1 - u0 < 0.02) return; const m = new THREE.Mesh(new THREE.BoxGeometry(u1 - u0, h, d).translate((u0 + u1) / 2 - S.mid, y0 + h / 2, hz + z), mat); m.name = 'shopFront'; room.group.add(m); };
    const P = (this.plaster ||= new THREE.MeshStandardMaterial({ name: 'shopWall', color: 0xd4ccbc, roughness: 0.92 })); add(-W, S.ol, 2.3, 0.1, P); add(S.or, W, 2.3, 0.1, P); if (!S.window) return;
    add(-W, W, 0.42, 0.06, P); add(-W, W, 2.2, 0.012, (this.glass ||= new THREE.MeshStandardMaterial({ name: 'shopGlass', color: 0x9fb4b8, transparent: true, opacity: 0.16, roughness: 0.06, metalness: 0.2, depthWrite: false })), 0.02); const F = (this.frame ||= new THREE.MeshStandardMaterial({ name: 'shopFrame', color: 0x8e9498, roughness: 0.4, metalness: 0.6 })); add(-W, W, 0.05, 0.07, F, 0.03); for (const u of [-W, 0, W - 0.05]) add(u, u + 0.05, 2.2, 0.06, F);
  }
  _drop(S, k) { this.made.delete(k); this.on.delete(S); this.fading.delete(S); S.want = false; if (S.k) this._open(S, 0); S.k = 0; const g = S.room?.group; S.room = null; if (!g) return; this.game.scene.remove(g); g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); }
  /** something's been taken out of it, or put back: its goods as they are now, next time */
  stale(S) { if (S?.room && !this.job) { const it = this._make(S), old = S.room; let q; while (!(q = it.next()).done); this.game.scene.remove(old.group); old.group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); const k = S.k, w = S.want; this._up(S, q.value); S.k = k; S.want = w; S.room.group.visible = k > 0; } }
  _open(S, k) { const m = S.t.boardsAt?.[S.chunk], a = m?.geometry.attributes.aOpen; if (!a) return; a.array.fill(Math.round(k * 255), S.from, S.from + S.count); a.addUpdateRange(S.from, S.count); a.needsUpdate = true; }
  // the rolling shutter: slats, the box it's rolled up into, a bar with its two locks, some rust and somebody's bills
  _shutter(S) {
    const a = Math.atan2(S.nx, S.nz), g = new THREE.Group(), P = [], C = [], c = new THREE.Color(), h0 = Math.abs(Math.round(S.e * 13 + S.n * 7)), base = ['#6f7a80', '#4f6f8a', '#7f8a70', '#8a7a62', '#5f6468', '#7a4a3a'][h0 % 6], L = [], add = (q, col) => { const n = q.index ? q.toNonIndexed() : q; if (!n.attributes.normal) n.computeVertexNormals(); c.set(col); const k = n.attributes.position.count, t = new Float32Array(k * 3); for (let i = 0; i < k; i++) { t[i * 3] = c.r; t[i * 3 + 1] = c.g; t[i * 3 + 2] = c.b; } n.setAttribute('color', new THREE.BufferAttribute(t, 3)); n.deleteAttribute('uv'); L.push(n); }; void P; void C;
    const bays = S.count / 6, bw = S.wide / bays; for (let b = 0; b < bays; b++) { const x0 = -S.wide / 2 + b * bw + S.pw, x1 = x0 + bw - 2 * S.pw, V = []; for (let y = 0.0; y < 2.0; y += 0.08) { const p = [[y, 0], [y + 0.03, 0.016], [y + 0.05, 0.016], [y + 0.08, 0]]; for (let i = 0; i < 3; i++) { const [q, u] = p[i], [r, v] = p[i + 1]; V.push(x0, q, u, x1, q, u, x1, r, v, x0, q, u, x1, r, v, x0, r, v); } } const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); s.computeVertexNormals(); add(s, base); const mx = (x0 + x1) / 2, w = x1 - x0; add(new THREE.BoxGeometry(w, 0.24, 0.12).translate(mx, 2.11, 0.0), base); add(new THREE.BoxGeometry(w, 0.05, 0.035).translate(mx, 0.03, 0.012), '#3a3d40'); for (const q of [-1, 1]) { add(new THREE.BoxGeometry(0.05, 0.08, 0.03).translate(mx + q * w * 0.36, 0.1, 0.03), '#c8a040'); add(new THREE.BoxGeometry(0.05, 2.1, 0.05).translate(mx + q * (w / 2 - 0.02), 1.05, 0.015), '#8d9296'); } if ((h0 >> (3 + b)) % 3 === 0) add(new THREE.PlaneGeometry(0.42, 0.58).translate(mx - 0.3, 1.25, 0.019), ['#e8e0c8', '#d8e4ec', '#f0d8c0'][h0 % 3]); }
    let n = 0; for (const q of L) n += q.attributes.position.count; const G = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) { const to = new Float32Array(n * 3); let o = 0; for (const q of L) { to.set(q.attributes[k].array, o); o += q.attributes[k].array.length; } G.setAttribute(k, new THREE.BufferAttribute(to, 3)); }
    const m = new THREE.Mesh(G, (this.steel ||= new THREE.MeshStandardMaterial({ name: 'shutter', vertexColors: true, roughness: 0.55, metalness: 0.35, side: THREE.DoubleSide }))); m.receiveShadow = true; g.add(m); g.position.set(S.x + S.nx * 0.02, S.floor, S.z + S.nz * 0.02); g.rotation.y = a; return { group: g, shutter: true };
  }
}
