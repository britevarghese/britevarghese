// The front of a Kerala house: a teak double door with a fanlight over it, and before it the sit-out - a raised floor of
// red or black oxide, low walls to sit on, two pillars, a flat slab or a tiled lean-to over it - with steps down to the
// yard. On the side toward the road. Drawn near the camera (NearProps); solid to a car, walked up by whoever's on foot
// (porchY). Before this every building was windows all round, with no way in to be seen.
import * as THREE from 'three';

import { yardOf } from './Villas.js';

const TREAD = 0.29, hyp = (a, b) => Math.sqrt(a * a + b * b);
const DOOR = [0x6b3f22, 0x7a4a28, 0x54301a, 0x8a5a34, 0x4a2c1c, 0x2f5a4a, 0x3a5a7a, 0xd8d2c4, 0x6a2a20, 0x9a6a3c].map((h) => new THREE.Color(h));
const FLOOR = [0x8a3526, 0x7c2f22, 0x9a4030, 0x3c3a3a, 0x9c978c, 0x8f8a80, 0xbfb294, 0x6e5a4a].map((h) => new THREE.Color(h));
const PAINT = [0xf2ede0, 0xe9dfc6, 0xf4e8b8, 0xdfe8d8, 0xe4e4e0, 0xf0d8c4, 0xd8e0ea, 0xffffff, 0xd9cdb8].map((h) => new THREE.Color(h));

// ---- the shapes: x along the wall, y up, z out of it
export function porchGeometries(kit) {
  // the door, 1.42 m by 2.5: frame, two leaves of three panels each, a barred fanlight, a brass handle
  let k = kit(); const box = (x, y, z, w, h, d, c) => k.add(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
  box(0, 1.25, 0.03, 1.46, 2.52, 0.06, 0x9a9a9a);
  for (const x of [-0.32, 0.32]) {
    box(x, 1.05, 0.065, 0.62, 2.04, 0.03, 0xf0f0f0);
    for (const [y, h] of [[0.42, 0.56], [1.05, 0.44], [1.68, 0.56]]) box(x, y, 0.085, 0.42, h, 0.02, 0xc8c8c8);
    box(x, 2.3, 0.062, 0.6, 0.3, 0.012, 0x2a2c30);
    for (const q of [-0.18, 0, 0.18]) box(x + q, 2.3, 0.075, 0.025, 0.3, 0.02, 0xb0b0b0);
  }
  box(-0.05, 1.05, 0.105, 0.03, 0.22, 0.03, 0xffe08a);
  const door = k.done();
  // a floor or a step: 1 x 1 x 1, its top at 0
  k = kit(); k.add(new THREE.BoxGeometry(1, 0.98, 0.98).translate(0, -0.51, 0.49), 0xb4b0a8); k.add(new THREE.BoxGeometry(1, 0.04, 1).translate(0, -0.02, 0.5), 0xffffff);
  const slab = k.done();
  // what stands on it, 1 wide and 1 deep: low walls at the sides and either side of the way in, a pillar at each corner
  const stand = (top) => {
    k = kit();
    for (const s of [-1, 1]) {
      box(s * 0.472, 0.26, 0.47, 0.045, 0.52, 0.94, 0xf0f0f0); box(s * 0.472, 0.545, 0.47, 0.07, 0.05, 0.97, 0xa8553c);
      box(s * 0.37, 0.26, 0.93, 0.2, 0.52, 0.09, 0xf0f0f0); box(s * 0.37, 0.545, 0.93, 0.22, 0.05, 0.13, 0xa8553c);
      box(s * 0.465, 0.12, 0.925, 0.085, 0.24, 0.17, 0xd0ccc4); box(s * 0.465, top / 2, 0.925, 0.06, top, 0.115, 0xffffff); box(s * 0.465, top - 0.08, 0.925, 0.085, 0.14, 0.17, 0xe4e0d8);
    }
  };
  stand(2.72);
  box(0, 2.8, 0.53, 1.04, 0.14, 1.06, 0xf6f4ee); box(0, 2.79, 1.06, 1.05, 0.24, 0.05, 0xd8d4ca);
  const flat = k.done();
  stand(2.5);
  // (the lean-to: from under the eaves down to a beam on the pillars, its courses as darker lines)
  box(0, 2.48, 0.925, 0.98, 0.1, 0.09, 0x8a6a4a);
  const a = Math.atan2(0.52, 1.14), L = Math.hypot(0.52, 1.14);
  k.add(new THREE.BoxGeometry(1.08, 0.06, L).rotateX(a).translate(0, 2.71, 0.57), 0xb0523a);
  for (let i = 0; i < 6; i++) { const t = (i + 0.5) / 6; k.add(new THREE.BoxGeometry(1.085, 0.025, 0.035).rotateX(a).translate(0, 2.71 + 0.26 - 0.52 * t + 0.04, 1.14 * t), 0x8c3c2a); }
  const tiled = k.done();
  // a yard's gate: its two pillars, and a leaf hinged at 0, 1.28 m along x - bars with a rail of rings, or sheet steel
  k = kit();
  // (plastered, faced with split stone to breast height, a granite cap, a lantern on it)
  for (const x of [0]) {   /* (one pillar: a gate for a car stands wider than one for people) */
    box(x, 0.88, 0, 0.42, 1.75, 0.42, 0xf2efe8); box(x, 0.645, 0, 0.43, 1.26, 0.43, 0x8f7e68);
    box(x, 1.785, 0, 0.54, 0.07, 0.54, 0x3c3b3a); box(x, 1.84, 0, 0.16, 0.04, 0.16, 0x1c1c1c); box(x, 1.96, 0, 0.13, 0.2, 0.13, 0xffe2a8); for (const s of [-1, 1]) for (const t of [-1, 1]) box(x + s * 0.075, 1.96, t * 0.075, 0.018, 0.22, 0.018, 0x1c1c1c); box(x, 2.09, 0, 0.2, 0.03, 0.2, 0x1c1c1c); box(x, 2.125, 0, 0.1, 0.04, 0.1, 0x1c1c1c);
  }
  const post = k.done();
  // (the stones one by one: only near by. 1,200 triangles a pillar, and a village street has 300 in reach)
  k = kit(); { const x = 0; let q = 5; const R = () => ((q = (q * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 12; i++) { const y = 0.05 + i * 0.105, a = -0.225 + 0.18 + R() * 0.12; for (const [u, v] of [[-0.225, a], [a, 0.225]]) for (const s of [-1, 1]) { const c = [0x8d7a62, 0xa3917a, 0x6f675c, 0xb3a48c][Math.floor(R() * 4)], w = v - u - 0.012, d = 0.012 + R() * 0.02; box(x + (u + v) / 2, y + 0.05, s * (0.21 + d / 2), w, 0.094, d, c); box(x + s * (0.21 + d / 2), y + 0.05, (u + v) / 2, d, 0.094, w, c); } } }
  const stones = k.done();
  const frame = () => { k = kit(); for (const y of [0.16, 1.08, 1.4]) box(0.64, y, 0, 1.26, 0.05, 0.045, 0xffffff); for (const x of [0.03, 1.25]) box(x, 0.78, 0, 0.05, 1.29, 0.05, 0xffffff); box(1.16, 0.98, 0.04, 0.1, 0.04, 0.06, 0x8a8a8a); };
  frame(); for (let i = 1; i < 9; i++) box(0.03 + i * 0.1355, 0.78, 0, 0.022, 1.25, 0.022, 0xf0f0f0);
  for (let i = 0; i < 5; i++) k.add(new THREE.TorusGeometry(0.1, 0.014, 4, 8).translate(0.15 + i * 0.245, 1.24, 0), 0xf0f0f0);
  const gate = k.done();
  // (boards of teak lying one over another in a steel frame, a band of scrollwork over them)
  k = kit(); for (const y of [0.14, 1.1, 1.42]) box(0.64, y, 0, 1.26, 0.05, 0.05, 0x30302e); for (const x of [0.03, 1.25]) box(x, 0.78, 0, 0.055, 1.33, 0.055, 0x30302e); for (let i = 0; i < 7; i++) box(0.64, 0.24 + i * 0.13, 0, 1.17, 0.108, 0.03, [0xffffff, 0xe6e2dc, 0xf4f0ea][i % 3]);
  for (let i = 0; i < 6; i++) k.add(new THREE.TorusGeometry(0.075, 0.012, 4, 9).translate(0.15 + i * 0.196, 1.26, 0), 0x30302e); for (let i = 0; i < 7; i++) box(0.052 + i * 0.196, 1.26, 0, 0.016, 0.28, 0.016, 0x30302e); box(1.16, 0.98, 0.04, 0.1, 0.04, 0.06, 0x8a8a8a);
  const gate2 = k.done();
  return { door, slab, flat, tiled, post, stones, gate, gate2 };
}

const put = (F, e, n, y, ue, un, sx, sy, sz, c, k = 1) => {
  // (local x is -e, z is n: along the wall (-ue, un), out of it (-un, -ue))
  const A = F.room(15), o = F.n; F.n = o + 15;
  A[o] = -ue * sx; A[o + 1] = 0; A[o + 2] = un * sx; A[o + 3] = 0; A[o + 4] = sy; A[o + 5] = 0; A[o + 6] = -un * sz; A[o + 7] = 0; A[o + 8] = -ue * sz;
  A[o + 9] = -e; A[o + 10] = y; A[o + 11] = n; A[o + 12] = c.r * k; A[o + 13] = c.g * k; A[o + 14] = c.b * k;
};

// one building's: B as KeralaTile makes it. D.porch: 16 squares of { door, slab, flat, tiled } lists
export function addPorch(tile, D, B, C, TILE) {
  const { ring, n, g0, area, house, tiled, shop, kind, ce, cn, bays } = B;
  if (shop || kind === 5 || kind >= 6 || area < 24 || B.place) return;
  let h = Math.imul(Math.round(ce * 11) ^ Math.imul(Math.round(cn * 7), 0x2545f491), 0x9e3779b1) >>> 0; const R = () => ((h = (Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0) / 4294967296);
  const inside = (e, q) => e > 0.5 && q > 0.5 && e < TILE - 0.5 && q < TILE - 0.5;
  const bad = (e, q) => { if (!inside(e, q)) return true; const c = tile.classAt(e, q); return c === C.water || c === C.sea || tile.onRoad(e, q, 0.45, -1, 9); };
  // (a neighbour's garden wall by there: KeralaTile's half-metre cells, a point a metre)
  const wall = (e, q) => { const M = D.wallCells; if (!M) return false; const a = Math.round(e * 2), b = Math.round(q * 2); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if (M.has((a + i) * 100003 + b + j)) return true; return false; };
  // the side a road runs by, the nearer the better; with none by, the longest one. Not into a neighbour's wall
  let best = null;
  for (let i = 0; i < n; i++) {
    const [e1, n1] = ring[i], [e2, n2] = ring[(i + 1) % n], L = hyp(e2 - e1, n2 - n1), nb = bays[i]; if (!nb || L < 2.2) continue;
    const ue = (e2 - e1) / L, un = (n2 - n1) / L, j = Math.floor(nb / 2), c = ((j + 0.5) / nb) * L, pe = e1 + ue * c, pn = n1 + un * c;
    if (tile.heightAt(pe + un, pn - ue) > g0 + 0.45 || !inside(pe + un * 2, pn - ue * 2) || tile.classAt(pe + un * 1.2, pn - ue * 1.2) === C.building && tile.classAt(pe + un * 2.2, pn - ue * 2.2) === C.building) continue;   // (the ground above the floor there, or a neighbour's wall)
    let d = 30; for (let q = 2; q <= 18; q += 4) if (tile.onRoad(pe + un * q, pn - ue * q, 1.5, -1, 9)) { d = q; break; }
    let way = 5; for (let q = 1; q < 5; q += 0.5) { const a = pe + un * q, b = pn - ue * q; if (tile.classAt(a, b) === C.building || wall(a, b) || (q < 2.2 && tile.inBuilding(a, b, 0.05))) { way = q; break; } }
    const score = d * 2 - Math.min(L, 14) + (way < 1.6 ? 200 : way < 3 ? 60 : way < 5 ? 12 : 0); if (!best || score < best.score) best = { score, d, i, L, ue, un, c, pe, pn };
  }
  if (!best) return;
  const { d: road, L, ue, un, c, pe, pn } = best, S = D.porch[Math.min(3, Math.max(0, Math.floor(ce / 500))) + 4 * Math.min(3, Math.max(0, Math.floor(cn / 500)))];
  B.porch = { e: pe, n: pn, ue, un, i: best.i, out: 0.5, r: R(), plain: [] };
  const wood = DOOR[Math.floor(R() * R() * DOOR.length)], floor = FLOOR[Math.floor(R() * FLOOR.length)], paint = PAINT[Math.floor(R() * PAINT.length)], shade = 0.86 + R() * 0.14;
  put(S.door, pe, pn, g0 - 0.01, ue, un, house ? 1 : 1.12, 1, 1, wood, shade);
  const made = B.box ? (B.box.bld.porch = { tile, at: [], cols: [], P: null }) : null, sq = D.porch.indexOf(S), note = (k) => { const q = [k, sq, S[k].n - 15]; B.porch.plain.push(q); if (made) made.at.push(q); };
  note('door');
  if (B.box) {
    // (a building that can be gone into: in by this door - Interiors.doorAt)
    const c = B.box, x = -(tile.E0 + pe) - c.cx, z = tile.N0 + pn - c.cz, nx = -un * c.cos + ue * c.sin, nz = -un * c.sin - ue * c.cos;
    c.bld.doorE = pe; c.bld.doorN = pn; c.bld.doorC = [wood.r * shade, wood.g * shade, wood.b * shade]; c.bld.door = Math.abs(nx) > Math.abs(nz) ? { side: nx > 0 ? 'x+' : 'x-', t: x * c.sin + z * c.cos } : { side: nz > 0 ? 'z+' : 'z-', t: x * c.cos - z * c.sin };
  }
  // as deep and as wide as there is room for: the sit-out, or a landing to the door; the steps down from it
  const out = (q, s = 0) => [pe + un * q + ue * s, pn - ue * q + un * s], low = (q, s) => Math.min(tile.heightAt(...out(q, s)), tile.heightAt(...out(q, -s)));
  const wMax = Math.min(2 * Math.min(c, L - c) - 0.1, 4.8), big = house && wMax > 2.3 && area > 45 && R() < 0.86, tries = big ? [[Math.min(wMax, 2.4 + R() * 2.4), road < 30 ? 1.5 + R() * 0.7 : 1.25], [Math.min(wMax, 2.4), 1.2], [1.6, 0.6]] : [[Math.min(wMax, 1.8), 0.7], [1.6, 0.5]];
  for (const [w, d] of tries) {
    const g = low(d + 0.3, 0), drop = g0 - 0.03 - g, ns = drop < 0.14 ? 0 : Math.max(1, Math.ceil(drop / 0.175) - 1), sl = ns * TREAD;
    if (ns > 9) continue;
    if ([-1, 0, 1].some((s) => bad(...out(d, s * w * 0.5))) || bad(...out(d + sl + 0.25))) continue;
    let shut = false; for (let q = 1; q <= d + sl + 0.7 && !shut; q += 0.4) shut = [-1, 0, 1].some((s) => tile.classAt(...out(q, s * w * 0.45)) === C.building); if (shut) continue;   // (a neighbour's wall right before it)
    const y = g0 - 0.03, base = Math.min(low(0.1, w / 2), low(d, w / 2)) - 0.3, deep = d >= 1.2;
    if (y - Math.max(low(d, w / 2), low(0.2, w / 2)) > -0.25) { put(S.slab, pe, pn, y, ue, un, w, Math.max(0.3, y - base), d, floor, shade); note('slab'); }
    if (deep) { const k = tiled || R() < 0.3 ? 'tiled' : 'flat'; put(S[k], pe, pn, y, ue, un, w, 1, d, paint, shade); note(k); }
    const sw = deep ? Math.max(1.1, w * 0.52) : Math.min(w, 1.5), rise = ns ? drop / (ns + 1) : 0;
    for (let k = 1; k <= ns; k++) { const [e, q] = out(d + (k - 1) * TREAD), top = y - k * rise; put(S.slab, e, q, top, ue, un, sw, Math.max(0.25, top - low(d + k * TREAD, sw / 2) + 0.25), TREAD + 0.02, floor, shade * 0.94); note('slab'); }
    // what is walked on, and what a car runs into
    if (drop > 0.05 || deep) {
      B.porch.out = d + sl;
      const P = { e: pe, n: pn, ue, un, hw: w / 2, d, y, sw: sw / 2, sl, slope: ns ? (drop - rise) / sl : 0, rise }; if (made) made.P = P;
      B.porch.P = P;
      P.way = d + sl + 2; if (B.home) { const Y = yardOf(tile, B, P, { L, c, out, bad, building: (e, q) => tile.classAt(e, q) === C.building && tile.inBuilding(e, q, 0.05) || tile.inBuilding(e, q, 0.05), wall, g0 }); P.yard = { a: Y.a, b: Y.b, z1: Y.z1 }; if (B.home.car) B.porch.out = Math.max(B.porch.out, B.home.car.z + 0.4); } layPorch(tile, P);
      const ang = Math.atan2(-ue, un), solid = (q, s, hx, hz, top) => { const [e, m] = out(q, s); const k = { cx: -(tile.E0 + e), cz: tile.N0 + m, hx, hz, cos: Math.cos(ang), sin: Math.sin(ang), angle: ang, h: top, kind: 'barrier', porch: true, minX: Infinity, maxX: 0, minZ: 0, maxZ: 0, _q: 0 }; tile.colliders.push(k); made?.cols.push(k); };
      solid(d / 2, 0, d / 2, w / 2, y);
      if (B.home?.car) { const K = B.home.car; for (const s of [K.a + 0.14, K.b - 0.14]) solid(K.z - 0.1, s, 0.15, 0.15, g0 + 2.7); if (B.home.parked) { solid(B.home.parked.z, B.home.parked.s, B.home.parked.hz, B.home.parked.hx, g0 + K.y0 + 1.45); B.home.parked.col = tile.colliders[tile.colliders.length - 1]; } }
      if (deep) for (const s of [-1, 1]) solid(d * 0.47, s * w * 0.472, d * 0.47, 0.07, y + 0.57);
    }
    return;
  }
}

// Up to a row of shops whose floor is above the street: a ledge before each and as many steps as it takes, as wide as the shop, so a row of them has one flight along it. Where the road's too near for
// them the steps are steeper, and where there's no room even for that the ledge alone. L: a house's shops (KeralaTile.shopList)
const STONE = [0x8f8a80, 0x9c978c, 0x857f74, 0x7d7b78, 0x8a5a4a].map((h) => new THREE.Color(h));
export function shopSteps(tile, D, L, C, TILE) {
  const inside = (e, q) => e > 0.5 && q > 0.5 && e < TILE - 0.5 && q < TILE - 0.5, bad = (e, q) => { if (!inside(e, q)) return true; const c = tile.classAt(e, q); return c === C.water || c === C.sea || tile.onRoad(e, q, 0.12, -1, 9) || tile.inBuilding(e, q, 0.05); };
  for (const S of L) {
    const ue = -S.nz, un = -S.nx, hw = S.wide / 2, out = (q, s = 0) => [S.e + un * q + ue * s, S.n - ue * q + un * s], low = (q) => Math.min(...[-hw * 0.9, 0, hw * 0.9].map((s) => tile.heightAt(...out(q, s)))), top = Math.max(...[-hw * 0.9, 0, hw * 0.9].map((s) => tile.heightAt(...out(0.5, s))));
    // (on a slope the ground comes up through the floor at the back of it, or lies above it in front: that one's floor is laid a step higher. Where a step won't do, its shutter is down: StreetShops.fit)
    let hi = -1e9; for (const q of [0.5, -0.5, -1.8, -3.2, -4.6]) for (const s of [-hw * 0.85, hw * 0.85]) hi = Math.max(hi, tile.heightAt(...out(q, s))); if (hi + 0.07 > S.floor + 0.01) S.floor = Math.min(S.of.floor + 0.25, hi + 0.07); const F = S.floor;
    S.drop = F - low(0.6); if (S.drop < 0.13 || F - top < 0.03) continue;
    for (const [d, tread, rise] of [[0.55, 0.3, 0.165], [0.4, 0.27, 0.19], [0.3, 0.23, 0.24]]) {
      let ns = 0, drop = 0; for (let k = 0; k < 3; k++) { drop = F - low(d + ns * tread + 0.12); ns = drop < 0.14 ? 0 : Math.max(0, Math.ceil(drop / rise) - 1); } const sl = ns * tread; if (ns > 12 || [-hw * 0.9, 0, hw * 0.9].some((s) => bad(...out(d, s)) || bad(...out(d + sl + 0.1, s)) || bad(...out(d + sl / 2, s)))) continue;
      const c = D.porch[Math.min(3, Math.max(0, Math.floor(S.e / 500))) + 4 * Math.min(3, Math.max(0, Math.floor(S.n / 500)))].slab, col = STONE[S.of.seed % STONE.length], each = ns ? drop / (ns + 1) : 0, y = F - 0.012, shade = 0.82 + (S.of.seed % 97) / 540;
      put(c, S.e, S.n, y, ue, un, S.wide + 0.02, Math.max(0.2, y - low(d) + 0.3), d, col, shade); for (let k = 1; k <= ns; k++) { const [e, q] = out(d + (k - 1) * tread), h = y - k * each; put(c, e, q, h, ue, un, S.wide + 0.02, Math.max(0.2, h - low(d + k * tread) + 0.3), tread + 0.02, col, shade * (0.98 - 0.015 * (k % 2))); }
      const P = (S.steps = { e: S.e, n: S.n, ue, un, hw: hw + 0.01, d, y, sw: hw + 0.01, sl, slope: ns ? (drop - each) / sl : 0, rise: each, way: d + sl + 1.6, wide: hw }); layPorch(tile, P);
      const ang = Math.atan2(-ue, un), [me, mn] = out(d / 2); tile.colliders.push({ cx: -(tile.E0 + me), cz: tile.N0 + mn, hx: d / 2, hz: hw, cos: Math.cos(ang), sin: Math.sin(ang), angle: ang, h: y, kind: 'barrier', porch: true, minX: Infinity, maxX: 0, minZ: 0, maxZ: 0, _q: 0 }); break;
    }
  }
}

// P = { e, n, ue, un: the middle of the door and along the wall; hw, d, y: the floor before it, half as wide, how deep, how high; sw, sl, slope, rise: its steps, half as wide, how
// far out, how steep, each how high; way: how far out from the wall nothing else may stand } known to the tile by the 8 m squares it's in
// (4 m, and a list in each even for one: 55 MB round a town)
const SQ = 8, _one = [null], _no = [], porchesAt = (tile, e, n) => { const l = tile._porch?.get(Math.floor(e / SQ) * 4096 + Math.floor(n / SQ)); if (!l) return _no; if (Array.isArray(l)) return l; _one[0] = l; return _one; };
export function layPorch(tile, P) {
  const M = tile._porch ||= new Map(), r = Math.max(P.hw, 1.6, P.yard ? Math.max(-P.yard.a, P.yard.b) : 0) + 0.2, far = P.yard ? 16 : P.d + P.sl + 8, out = (q, s) => [P.e + P.un * q + P.ue * s, P.n - P.ue * q + P.un * s];
  const E = [0, far].flatMap((q) => [-r, r].map((s) => out(q, s))), a0 = Math.floor(Math.min(...E.map((q) => q[0])) / SQ), a1 = Math.floor(Math.max(...E.map((q) => q[0])) / SQ), b0 = Math.floor(Math.min(...E.map((q) => q[1])) / SQ), b1 = Math.floor(Math.max(...E.map((q) => q[1])) / SQ);
  for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) { const q = a * 4096 + b, l = M.get(q); if (!l) M.set(q, P); else if (Array.isArray(l)) l.push(P); else M.set(q, [l, P]); }
}

// a building given another front (the story's bank): its door, porch and steps taken away. c: its collider
export function clearPorch(c) {
  const Q = c.bld?.porch; if (!Q) return false;
  for (const [k, sq, o] of Q.at) Q.tile.near?.[k]?.[sq]?.fill(0, o, o + 9);
  for (const k of Q.tile.parkedCars || []) if (Q.cols.includes(k.col)) k.gone = true;   // (and the car that stood in its car porch)
  for (const k of Q.cols) { k.h = -1e9; k.hx = k.hz = 0; }
  if (Q.P) Q.P.hw = Q.P.sw = -1;
  c.bld.porch = c.bld.door = null; return true;
}

// how high the porch or its steps are at (e, n) of the tile, for someone at height y; -Infinity: none there, or out of reach
export function porchY(tile, e, n, y) {
  const L = porchesAt(tile, e, n); if (!L.length) return -Infinity;
  let best = -Infinity;
  for (const P of L) {
    const de = e - P.e, dn = n - P.n, s = Math.abs(de * P.ue + dn * P.un), q = de * P.un - dn * P.ue;
    if (q < -0.4 || q > P.d + P.sl) continue;
    const h = q <= P.d ? (s <= P.hw ? P.y : -Infinity) : s <= P.sw ? P.y - P.rise * 0.5 - (q - P.d) * P.slope : -Infinity;
    if (h > best && h < y + 0.62) best = h;
  }
  return best;
}

// is (e, n) on a yard's paving (1), or on the way a car goes between its gate and the road (2)
export function pavedAt(tile, e, n) {
  for (const P of porchesAt(tile, e, n)) {
    if (!P.yard) continue; const de = e - P.e, dn = n - P.n, t = de * P.ue + dn * P.un, q = de * P.un - dn * P.ue; if (q < 0) continue;
    if (q < P.yard.z1 + 0.3 && t > P.yard.a && t < P.yard.b) return 1; if (P.drive && q < P.drive.z1 && t > P.drive.a - 0.3 && t < P.drive.b + 0.3) return 2;
  }
  return 0;
}

// a post, a trunk, a garden wall at (e, n) would stand in one (way: or on the path from its gate)
export function inPorch(tile, e, n, m = 0, way = false, not = null) {
  for (const P of porchesAt(tile, e, n)) {
    if (P === not) continue;
    const de = e - P.e, dn = n - P.n, s = Math.abs(de * P.ue + dn * P.un), q = de * P.un - dn * P.ue;
    if (q > -m && q < P.d + P.sl + 0.75 + m && s < P.hw + m) return true;
    if (way && P.way && q > 0 && q < P.way && s < Math.max(1.7, P.wide || 0)) return true;
    if (way && P.drive && q > 0 && q < P.drive.z1) { const t = de * P.ue + dn * P.un; if (t > P.drive.a - m && t < P.drive.b + m) return true; }   // (nor in a car's way out at the gate)
    if (way && P.yard && q > 0 && q < P.yard.z1 + 0.3) { const t = de * P.ue + dn * P.un; if (t > P.yard.a - m && t < P.yard.b + m) return true; }
  }
  return false;
}

const _S = new THREE.Vector3(), _X = new THREE.Vector3(), _Y = new THREE.Vector3(0, 1, 0), _Z = new THREE.Vector3(), _A = new THREE.Vector3(), _B = new THREE.Vector3();
// a yard's gate at g ([e, n] of the tile), (ue, un) along the wall, the road on its (un, -ue) side: standing open, one leaf
// open, or shut (r: 0..1, the house's own number). Its leaves and pillars are solid, as they stand
// (room: metres between it and the porch steps: where its leaves can't stand open into the yard they're folded back to the wall)
// (car: in line with a car porch and wide enough for a car. inn: metres in from the gate where one turns to the door, via: before the door, clear of the car: the way on foot, life/Life.js)
export function addGate(tile, D, g, ue, un, r, sq, room = 9, car = null) {
  const y = tile.heightAt(g[0], g[1]) - 0.05, x = -g[0], z = g[1], f = (k) => (r * k) % 1, sheet = f(17) < 0.4 ? 'gate2' : 'gate', tint = f(41);
  _X.set(-ue, 0, un); _Z.set(-un, 0, -ue);
  const m = new THREE.Matrix4().makeBasis(_X, _Y, _Z).setPosition(x, y, z); if (m.determinant() < 0) { _X.negate(); m.makeBasis(_X, _Y, _Z).setPosition(x, y, z); }
  const hp = car ? 2 : 1.5, wd = car ? 1.38 : 1; for (const s of [-1, 1]) { D.props.post.push([m.clone().setPosition(x + _X.x * s * hp, y, z + _X.z * s * hp), sq]); D.tint.post.push(f(29)); } (tile.gateways ||= []).push({ x: -tile.E0 + x, z: tile.N0 + z, nx: _Z.x, nz: _Z.z, inn: car ? 0.8 : 1.7, via: car && { x: -tile.E0 - car.via[0], z: tile.N0 + car.via[1] } });   // (the way in and out: life/Life.js)
  const solid = (px, pz, hx, hz, a, h) => { const k = { cx: -tile.E0 + px, cz: tile.N0 + pz, hx, hz, cos: Math.cos(a), sin: Math.sin(a), angle: a, h: y + h, kind: 'barrier', gate: true, minX: Infinity, maxX: 0, minZ: 0, maxZ: 0, _q: 0 }; tile.colliders.push(k); return k; };
  const count = D.gateN ||= { gate: new Uint32Array(16), gate2: new Uint32Array(16) };
  const shut = r > 0.8, one = r > 0.62;
  for (const s of [-1, 1]) {
    const open = shut || (one && s > 0) ? 0 : room < 1.9 * wd ? 2.75 : (car ? 1.5 : 1.25) + f(s > 0 ? 53 : 67) * (car ? 0.25 : 0.45), hx = x + _X.x * s * (hp - 0.21), hz = z + _X.z * s * (hp - 0.21);
    _A.copy(_X).multiplyScalar(-s * Math.cos(open)).addScaledVector(_Z, -Math.sin(open)); _B.crossVectors(_A, _Y);
    D.props[sheet].push([new THREE.Matrix4().makeBasis(_A, _Y, _B).scale(_S.set(wd, 1, 1)).setPosition(hx, y, hz), sq]); D.tint[sheet].push(tint);
    const col = solid(hx + _A.x * 0.64 * wd, hz + _A.z * 0.64 * wd, 0.05, 0.64 * wd, Math.atan2(_A.x, _A.z), 1.5), o = 15 * count[sheet][sq]++;
    // (a shut leaf can be pushed open: see pushGates)
    if (!open) (tile.gates ||= []).push({ x: -tile.E0 + x, z: tile.N0 + z, y, k: sheet, sq, o, col, s, X: [_X.x, _X.z], Z: [_Z.x, _Z.z], to: room < 1.9 * wd ? 2.75 : 1.45, a: 0, wd });
    solid(x + _X.x * s * hp, z + _X.z * s * hp, 0.21, 0.21, Math.atan2(_X.x, _X.z), 1.9);
  }
}

// shut gates swing open, into the yard, for whoever walks up to them on foot (within 1.5 m); opened, a leaf is in nobody's
// way. true while one is moving: 'start' the moment it is pushed. (car: [fx, fz], the way a car is going: a gate it goes toward, not one it goes past)
export function pushGates(tile, x, z, dt, car = null) {
  let moved = false;
  for (const G of tile?.gates || []) {
    if (G.a >= G.to) continue;
    if (!G.a) { const dx = x - G.x, dz = z - G.z; if (dx * dx + dz * dz > (car ? 5.3 : 2.25) || (car && Math.abs(car[0] * G.Z[0] + car[1] * G.Z[1]) < 0.62)) continue; G.col.h = -1e9; moved = 'start'; }
    G.a = Math.min(G.to, G.a + dt * (0.5 + 2.2 * Math.sin(Math.min(1, G.a / G.to) * Math.PI))); moved ||= true;
    const A = tile.near?.[G.k]?.[G.sq]; if (!A) continue;
    const c = Math.cos(G.a), s = Math.sin(G.a), ax = -G.s * c * G.X[0] - s * G.Z[0], az = -G.s * c * G.X[1] - s * G.Z[1];
    A[G.o] = ax * G.wd; A[G.o + 2] = az * G.wd; A[G.o + 6] = -az; A[G.o + 8] = ax;   // (its own axes: along the leaf, up, across it)
  }
  return moved;
}
