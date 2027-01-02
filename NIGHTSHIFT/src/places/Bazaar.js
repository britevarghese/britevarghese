// Peravoor's main street, from the junction east to where the road to Kottiyoor turns off: an old hill town's bazaar, house by house. Two floors nearly everywhere, close to the road; deep roofs of corrugated tin or tiles on thin
// steel posts out over the footpath, the shops' boards along their edge, what they sell hung up and stood out in front; a tin roof over many a terrace; a pipe railing along the north side; old lattice masts; the church's gate and steps,
// two tall Norfolk pines. What each house is like was written down from photographs somebody who knows the place had looked up; where it stands is the map's (OpenStreetMap). Nothing of the photographs is in here, and the
// shops have names of the game's own.
import * as THREE from 'three';
import { boardAt } from '../kerala/ShopSigns.js';
import { LINEAR } from './Skin.js';
import { LINE, SHOPS, FRONTS, ZEBRAS, PARKED, STAND } from './WayData.js';

// the road's line, from the junction (game x, z)
const WAY = [[59654, 212334], [59639.6, 212342.5], [59628.6, 212346.6], [59616.5, 212348.3], [59596.4, 212346.9], [59583, 212343.7], [59542.7, 212333.2], [59503.7, 212318.8], [59406.5, 212266.7], [59393.9, 212253.3], [59378.8, 212231], [59368.9, 212220.9], [59351.8, 212210.9], [59336.2, 212205], [59308.3, 212195.5], [59281.9, 212187.8], [59255.3, 212181.9], [59231.8, 212181.4], [59196.4, 212183.5], [59160.9, 212192.7], [59120.1, 212199.4], [59069.8, 212203.4], [59034.8, 212202.1], [58994.4, 212193.1], [58950.7, 212184.1]];
// the houses: where (the middle, x z), floors, roof (t tiles, i tin over the terrace, - flat), what hangs over the footpath (i tin, t tiles, g a green sheet, - nothing), colour, what stands and hangs outside
// (d dresses, b bananas, s sacks, p plastic pots, c crates, r drums)
const HOUSES = `59392 212386 3 - n bdbbb4
59343 212371 1 - n f4f3ec
59324 212372 1 t n efe6d0
59289 212369 1 t n e9e4d6
59281 212379 1 t n e4dfd0
59316 212341 2 - - efe6cc
59662 212351 2 t t e8dcc0 s
59654 212358 2 i i d6cdb8 c
59668 212329 1 i i b5ac9c b
59678 212336 2 t i efe2c4 s
59676 212323 1 t t dcc79a c
59682 212329 1 i i c9bfa8 p
59658 212315 1 t t e6d3a8 p
59659 212307 1 i i cfc4ae r
59659 212294 3 - i cf9058
59634 212317 2 t i e2d2ac s
59617 212317 2 - - dcd4c2
59676 212358 1 t i d9cba4 r
59655 212345 2 t t efe0c0 sc
59640 212352 2 i i 6e5a4c sc
59630 212358 1 i i b8b0a2 r
59621 212363 2 - g f0f0ec b
59601 212383 3 - - e6dfd0
59582 212370 2 - i e9dcc2 d
59566 212351 1 t t e2cfa6 d
59551 212347 1 t t d9c79c sp
59534 212341 1 t t e0cda2 c
59520 212338 2 - i 7c4a34
59508 212332 2 i i eed9a0 c
59489 212330 2 - i e8e8e4
59479 212321 2 - g a3a7ab d
59468 212318 2 i i d8d2c2 p
59459 212315 3 - - f4f4f0
59432 212295 1 t t f0d98c c
59397 212302 3 i - efe3c4
59389 212267 2 - i a8322e d
59371 212254 2 - i f0cf5a d
59365 212268 2 i - dcd6c8
59376 212280 2 - - e4dcc8
59357 212235 3 i - f2f2ee
59349 212243 2 - - e0d8c6
59344 212222 1 t t c98f3e
59326 212218 1 - i f0d468 r
59287 212202 1 t i e9e2d2
59228 212192 3 - - f0cd4e
59197 212197 1 i i cfc8ba r
59172 212204 1 i i a79f92 r
59058 212218 1 - i c9c2b4 cp
59039 212217 1 - i a8a49c
59015 212211 2 - - a5a19a
58984 212204 1 i i c4bcae s
58966 212195 1 i i d2c6ac sb
58953 212194 1 i i cbbfa6
59635 212332 2 t i f1e6c8 c
59622 212335 2 - i c33a7a b
59609 212339 2 i i e6e0d4 bp
59590 212334 2 - - f1ead6 r
59575 212330 2 - i d9d3c6 p
59556 212329 2 t t e4cf9e s
59539 212325 2 i i d5cebf sp
59518 212318 2 i i cfc6b2 ps
59494 212298 3 - i ece4d2 c
59458 212283 2 t t a65a3c s
59442 212278 1 t t e8d9b4 s
59444 212240 3 - - c6c6c2
59407 212254 1 t i eadfc6
59382 212219 1 t t dccb9c s
59372 212211 2 i i e0d4bc c
59363 212205 2 i i c9d4d8 p
59335 212196 2 i i e7d5ac d
59290 212173 2 - i f3f3ef r
59271 212175 1 t t d8c298
59247 212166 1 i i d3cab8 r
59186 212176 1 i i b9b0a2 r
59169 212180 3 - - efe2bc
59151 212176 1 i i b3a894 r
59132 212179 1 i i aea595 r
59104 212188 1 i i c9bda4 s
59076 212191 1 t i e1cf9f
58986 212180 1 i i cdbf9e c
58966 212175 1 i i d9c9a0 sbc`;
const RANK = [[59654.3, 212334.3], [59666.4, 212342.5], [59682.6, 212356.1], [59700.7, 212365.6], [59713.5, 212374.1], [59732.1, 212392.8]];
const KEEP = [[59687, 212297, 3, 0xd8a85a]];   // (the shopping centre in the junction's south-west: three floors, orange)
const hyp = (a, b) => Math.sqrt(a * a + b * b), TIN = [0x9a9690, 0x8d6a52, 0xa08a74, 0x7f8588, 0x9c5f44], DRESS = [0xc4264e, 0xe7b32a, 0x1f6fae, 0x2f8f5a, 0x8a2f8f, 0xe8692a, 0xf0e8dc, 0x20345e], POT = [0xd8342f, 0x1e66b8, 0x2f9a4c, 0xf0b92a, 0xd75a9a];
const SEEN = 320;
const MAIN = { WAY, HOUSES, KEEP, ZEBRAS: [166, 279], FILL: null };
// the shops of Manathana, Kanichar and by the wayside between, on the road from Peravoor (places/WayData.js)
const HILL = { WAY: LINE.reduce((L, v, i) => { if (i & 1) L[L.length - 1].push(v); else L.push([v]); return L; }, []), HOUSES: SHOPS, KEEP: [], ZEBRAS, FILL: FRONTS };
const rngOf = (s) => () => { s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0; return s / 4294967296; };

/** a wall's paint as sun and rain leave it: a strong colour loses a good third of itself */
const weather = (c) => { const q = [c >> 16 & 255, c >> 8 & 255, c & 255], hi = Math.max(...q), lo = Math.min(...q), k = Math.min(0.45, Math.max(0, (hi - lo) / (hi || 1) - 0.22) * 0.8), m = (q[0] * 0.3 + q[1] * 0.59 + q[2] * 0.11) * 0.55 + 168 * 0.45; return q.reduce((s, v) => s << 8 | Math.round(v + (m - v) * k), 0); };

// boxes, sheets and posts in one shape: corners, normals, a colour each
export class Paint {
  constructor() { this.p = []; this.n = []; this.c = []; }
  tri(a, b, c, col) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.sqrt(x * x + y * y + z * z) || 1; x /= l; y /= l; z /= l; for (const q of [a, b, c]) { this.p.push(q[0], q[1], q[2]); this.n.push(x, y, z); this.c.push(col >> 16 & 255, col >> 8 & 255, col & 255); } }
  quad(a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); }
  // a box standing at (x, y, z), turned by yaw; w along, h up, d deep
  box(x, y, z, w, h, d, yaw, col, top = 1) { const s = Math.sin(yaw), c = Math.cos(yaw), P = (i, j, k) => { const u = i * w / 2 * (j ? top : 1), v = k * d / 2 * (j ? top : 1); return [x + u * c + v * s, y + j * h, z - u * s + v * c]; }; const A = P(-1, 0, -1), B = P(1, 0, -1), C = P(1, 0, 1), D = P(-1, 0, 1), E = P(-1, 1, -1), F = P(1, 1, -1), G = P(1, 1, 1), H = P(-1, 1, 1); this.quad(D, C, G, H, col); this.quad(B, A, E, F, col); this.quad(C, B, F, G, col); this.quad(A, D, H, E, col); this.quad(H, G, F, E, col); }
  // a bar from a to b, t thick
  bar(a, b, t, col) { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1, h = hyp(dx, dz); let ux = h > 1e-3 ? -dz / h : 1, uz = h > 1e-3 ? dx / h : 0; const vx = (dy * uz) / l, vy = (dz * ux - dx * uz) / l, vz = (-dy * ux) / l, k = t / 2, C = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([p, q]) => [ux * k * p + vx * k * q, vy * k * q, uz * k * p + vz * k * q]); for (let i = 0; i < 4; i++) { const p = C[i], q = C[(i + 1) % 4]; this.quad([a[0] + p[0], a[1] + p[1], a[2] + p[2]], [a[0] + q[0], a[1] + q[1], a[2] + q[2]], [b[0] + q[0], b[1] + q[1], b[2] + q[2]], [b[0] + p[0], b[1] + p[1], b[2] + p[2]], col); } }
  can(x, y, z, r0, r1, h, col, N = 7, lid = true) { const P = (i, r, v) => [x + Math.cos(i / N * 6.2832) * r, y + v, z + Math.sin(i / N * 6.2832) * r]; for (let i = 0; i < N; i++) { this.quad(P(i + 1, r0, 0), P(i, r0, 0), P(i, r1, h), P(i + 1, r1, h), col); if (lid && r1 > 0.01) this.tri(P(i, r1, h), [x, y + h, z], P(i + 1, r1, h), col); } }
  mesh(mat, name, shadow) { if (!this.p.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); const c = new Uint8Array(this.c.length); for (let i = 0; i < c.length; i++) c[i] = LINEAR[this.c[i]]; g.setAttribute('color', new THREE.BufferAttribute(c, 3, true)); this.p = this.n = this.c = null; const m = new THREE.Mesh(g, mat); m.name = name; m.castShadow = !!shadow; m.receiveShadow = true; return m; }
}

export class Bazaar {
  /** tile: the map tile (KeralaTile); null where the street isn't on it */
  static of(tile) { const on = ([x, z]) => -x - tile.E0 > 0 && -x - tile.E0 < 2000 && z - tile.N0 > 0 && z - tile.N0 < 2000; if (on(WAY[8])) return new Bazaar(tile, MAIN); return SHOPS.split('\n').some((l) => on(l.split(' ').map(Number))) ? new Bazaar(tile, HILL) : null; }
  constructor(tile, street = MAIN) {
    const { WAY, HOUSES, KEEP } = street; this.main = street === MAIN; this.fill = street.FILL; this.t = tile; this.K = new Paint(); this.by = new Map(); this.wires = []; this.n = { houses: 0, roofs: 0, boards: 0 };
    this.way = WAY.map(([x, z]) => [-x - tile.E0, z - tile.N0]); this.at = [0]; for (let i = 1; i < this.way.length; i++) this.at.push(this.at[i - 1] + hyp(this.way[i][0] - this.way[i - 1][0], this.way[i][1] - this.way[i - 1][1]));
    this.segs = []; for (let i = 1; i < this.way.length; i++) if (this.main || Math.min(this.way[i][0], this.way[i - 1][0]) < 2200 && Math.max(this.way[i][0], this.way[i - 1][0]) > -200) this.segs.push(i);
    this.shops = this.fill ? this.segs.filter((i) => this.fill.some(([a, b]) => this.at[i] > a && this.at[i - 1] < b)) : [];   // (the pieces of it where the shops stand side by side)
    this.zebras = street.ZEBRAS; this.bays = [];   // (the zebra crossings, metres along; the autos waiting at the junction)
    this.list = HOUSES.split('\n').map((l) => { const [x, z, f, roof, over, c, out = ''] = l.split(' '); return { e: -x - tile.E0, n: z - tile.N0, f: +f, roof, over, c: parseInt(c, 16), out }; }); for (const [x, z, f, c] of KEEP) this.list.push({ e: -x - tile.E0, n: z - tile.N0, f, roof: '-', over: '-', c, out: '' });
  }
  /** the street's line: how far along, how far off it, which way it runs there */
  near(e, n, segs = this.segs) { let b = this.main ? null : { d: 1e9, s: -1, e: 0, n: 0, ue: 0, un: 1 }; for (const i of segs) { const [a, c] = this.way[i - 1]; if (!this.main && (Math.min(a, this.way[i][0]) > e + 90 || Math.max(a, this.way[i][0]) < e - 90 || Math.min(c, this.way[i][1]) > n + 90 || Math.max(c, this.way[i][1]) < n - 90)) continue; const dx = this.way[i][0] - a, dz = this.way[i][1] - c, l = hyp(dx, dz) || 1, t = Math.max(0, Math.min(1, ((e - a) * dx + (n - c) * dz) / l / l)), x = a + dx * t, z = c + dz * t, d = hyp(e - x, n - z); if (!b || d < b.d) b = { d, s: this.at[i - 1] + l * t, e: x, n: z, ue: dx / l, un: dz / l }; } return b; }
  /** the ground along it, on the tile's own picture (V) and its map of what is what (K): trodden laterite earth; the church's plot left free */
  paint(V, K, KC, size, px) {
    const at = ([e, n]) => [e * px, (size - n) * px], line = (c, col, w, from, to) => { c.strokeStyle = col; c.lineWidth = w * px; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let s = from; s <= to; s += 8) { const q = at(this.point(s)); if (s === from) c.moveTo(...q); else c.lineTo(...q); } c.stroke(); }, dot = (c, col, e, n, r) => { c.fillStyle = col; c.beginPath(); c.arc(...at([e, n]), r * px, 0, 7); c.fill(); };
    if (!this.main) { for (const [a, b] of this.fill) for (const [c, q] of [[V, '#93583a'], [K, KC(4)]]) line(c, q, 19, a, b); return; } for (const [c, a, b] of [[V, '#8d6b50', '#8d6b50'], [K, KC(4), KC(10)]]) { line(c, a, 32, 0, 470); line(c, a, 19, 470, 750); dot(c, a, ...this.way[0], 42); const [e, n, ue, un] = this.point(216); dot(c, b, e - un * 15, n + ue * 15, 11); }
  }
  /** the bus stand's building, if this is it: two floors, dark red pillars, white parapets with red and white crests, the panchayat's name on it */
  /** the country we have pictures of: whether (e, n) on this tile is within sight of those roads (null: none of them near). Nobody makes up a house there */
  static known(tile) {
    const L = []; for (let i = 0; i < LINE.length; i += 2) L.push([-LINE[i] - tile.E0, LINE[i + 1] - tile.N0]); for (const [x, z] of WAY) L.push([-x - tile.E0, z - tile.N0]); const N = L.filter(([e, n]) => e > -SEEN && n > -SEEN && e < 2000 + SEEN && n < 2000 + SEEN); return N.length ? (e, n) => N.some(([a, c]) => hyp(a - e, c - n) < SEEN) : null;
  }
  static stand(x, z) { if (hyp(x - 51007, z - 211600) < 16) return { fl: 3, pil: 0x8c2f2a, wall: 0xe6dac0, beams: 0xa8322c, name: 'കേളകം സർവ്വീസ് സഹകരണ ബാങ്ക്|Co-operative Bank, Kelakam', board: ['#8a1f2c', '#fff3dc', '#e9c46a'] };   /* (Kelakam's: three floors, red bands round it, shops below, the bank above them) */ return hyp(x - 59316, z - 212341) < 16 ? { fl: 2, pil: 0x7a2622, crest: true, name: 'പേരാവൂർ ഗ്രാമ പഞ്ചായത്ത് ബസ് സ്റ്റാൻഡ്|Bus Stand cum Shopping Complex, Peravoor' } : null; }
  /** what may be put on an empty plot there: 0 nothing (out towards Kottiyoor it's green between the houses the map has), 1 a shop, no home; 2: none of its business */
  plot(e, n) { if (!this.main) return 2; const q = this.near(e, n); return q.d > 38 && hyp(e - this.way[0][0], n - this.way[0][1]) > 60 ? 2 : q.s > 470 ? 0 : 1; }
  /** no tree grows there: along the bazaar, and round the junction */
  bare(e, n) { if (!this.main && !this.shops.length) return false; const q = this.near(e, n, this.main ? this.segs : this.shops); if (!this.main) return q.d < 12 && this.fill.some(([a, b]) => q.s > a && q.s < b); return q.d < (q.s > 480 ? 7 : 14) || hyp(e - this.way[0][0], n - this.way[0][1]) < 46; }
  // at s metres along: [e, n, ue, un]
  point(s) { let i = 1; while (i < this.at.length - 1 && this.at[i] < s) i++; const l = this.at[i] - this.at[i - 1] || 1, t = (s - this.at[i - 1]) / l, [a, b] = this.way[i - 1], [c, d] = this.way[i]; return [a + (c - a) * t, b + (d - b) * t, (c - a) / l, (d - b) / l]; }
  /** which house of the map is which of ours; the others along the street are two floors at the most */
  lay(pre, hidden, list) { const free = new Set(this.list); for (let i = 0; i < pre.length; i++) { if (hidden[i]) continue; const P = pre[i]; if (this.main && (P.ce < this.way[0][0] - 190 || P.ce > this.way.at(-1)[0] + 30 || Math.abs(P.cn - this.way[8][1]) > 300)) continue; let b = null, bd = 9; for (const q of free) { const d = hyp(q.e - P.ce, q.n - P.cn); if (d < bd) { bd = d; b = q; } } if (b) { const old = b.bi; if (old !== undefined && b.bd <= bd) { this.by.set(i, { most: 2, plain: true }); continue; } if (old !== undefined) this.by.set(old, { most: 2, plain: true }); b.bi = i; b.bd = bd; this.by.set(i, b); } else { const q = this.near(P.ce, P.cn), r = Math.sqrt(P.area) / 2; if (!this.main && (q.d - r > 9 || !this.fill.some(([a, b]) => q.s > a && q.s < b))) continue; if (q.d - r < 15 && q.s > 2 && q.s < this.at.at(-1) - 2 && P.area > 18) { const h = (Math.imul(i + 1, 0x9e3779b1) >>> 0) / 4294967296; this.by.set(i, { f: Math.max(1, Math.min(2, Math.round((list?.[i]?.[1] || 31) / 31))), roof: h < 0.3 ? 't' : 'i', over: h < 0.3 ? 't' : 'i', c: [0xe6dcc6, 0xd9cdb4, 0xcfc8ba, 0xe9dfc2, 0xd6d8d2][Math.floor(h * 37) % 5], out: ['s', 'c', '', 'p', 'r', ''][Math.floor(h * 91) % 6], own: true }); this.n.more = (this.n.more || 0) + 1; }   /* (one of the map's that says no more than "a building": a shop like the others. They were homes with a garden wall, in the middle of a bazaar where nobody lives on the street) */
      else if (q.d < 42 && q.s > 2 && q.s < this.at.at(-1) - 2) this.by.set(i, { most: 2, plain: true });   /* (plain: behind the shops, no home with a garden and a gate) */ else if (q.d < 260) this.by.set(i, { most: q.d < 90 ? 3 : 4 }); } } this.n.houses = [...this.by.values()].filter((q) => q.f).length; }
  /** how high it is, of H as the map has it */
  height(bi, H) { const q = this.by.get(bi); return !q ? H : q.f ? q.f * 3.1 : Math.min(H, q.most * 3.1); }

  /** its walls' colour, as the painted front is tinted */
  tone(c) { if (!this.main) c = weather(c); return [16, 8, 0].map((q) => Math.min(255, Math.round((c >> q & 255) * 1.06))); }

  /** what hangs and stands before a house's fronts to the street. B: the house (KeralaTile shell), D: the tile's details, board(k): a board's place on the picture, tiles: the list of tiled roofs */
  dress(bi, B, D, chunk, boards, tiles) {
    const q = this.by.get(bi); if (!q?.f) return; const t = this.t, K = this.K, R = rngOf((bi * 2654435761) >>> 0), { ring, n, g0, top, wallTop } = B, tin = TIN[Math.floor(R() * TIN.length)]; let main = null;
    for (let i = 0; i < n; i++) {
      const [e1, n1] = ring[i], [e2, n2] = ring[(i + 1) % n], L = hyp(e2 - e1, n2 - n1); if (L < 2.2) continue; const ue = (e2 - e1) / L, un = (n2 - n1) / L, oe = un, on = -ue, me = (e1 + e2) / 2, mn = (n1 + n2) / 2, w = this.near(me, mn); const main0 = w.d < 20 && ((w.e - me) * oe + (w.n - mn) * on) / (w.d || 1) > 0.6; if (!main0 && !(B.street?.[i] && w.d < 48 && t.nearRoad(me + oe * 6, mn + on * 6, 3.5, 6))) continue;   // (the side to this street, and a corner house's to the other)
      const at = (a, o, y) => [-(e1 + ue * a + oe * o), y, n1 + un * a + on * o], yaw = Math.atan2(-oe, on); if (!main || L > main.L) main = { L, at, ue, un, oe, on, e1, n1 };
      // how far out there's room for it: short of the tar
      let room = 0; for (let o = 0.6; o < 2.9; o += 0.2) { let on2 = false; for (const f of [0.1, 0.5, 0.9]) if (t.onRoad(e1 + ue * L * f + oe * o, n1 + un * L * f + on * o, 0.15, -1, 9)) { on2 = true; break; } if (on2) break; room = o; }
      const d = Math.min(room, 2.3); if (q.over === '-' || q.over === 'n' || d < 0.9) continue; let gy = -Infinity; for (const f of [0.05, 0.35, 0.65, 0.95]) gy = Math.max(gy, t.heightAt(e1 + ue * L * f + oe * d, n1 + un * L * f + on * d)); if (gy > g0 + 0.9) continue;   /* (the street is higher than its floor: a plain wall there, no shop, and no roof before it) */ const yw = q.f === 1 ? top + (q.roof === 't' ? -0.14 : 0.1) : g0 + 3.3, yo = Math.max(yw - d * (q.f === 1 ? 0.13 : 0.2), gy + 2.45); if (yo > yw + 0.3) continue; this.n.roofs++;
      if (q.over === 't') { const N = Math.max(1, Math.round(L / 3)), P = [], U = [], I = [], sl = hyp(d + 0.2, yw + 0.25 - yo); for (let k = 0; k <= N; k++) { const a = L * k / N; P.push(...at(a, -0.05, yw + 0.3), ...at(a, d + 0.2, yo - 0.04)); U.push(a / 3.2, sl / 2.4, a / 3.2, 0); if (k < N) { const j = k * 2; I.push(j, j + 1, j + 2, j + 2, j + 1, j + 3); } } const g = new THREE.BufferGeometry(), nx = [], A = [P[0], P[1], P[2]], V = [P[3] - A[0], P[4] - A[1], P[5] - A[2]], W = [P[6] - A[0], P[7] - A[1], P[8] - A[2]]; let N3 = [V[1] * W[2] - V[2] * W[1], V[2] * W[0] - V[0] * W[2], V[0] * W[1] - V[1] * W[0]]; if (N3[1] < 0) { N3 = N3.map((v) => -v); for (let k = 0; k < I.length; k += 3) { const s = I[k + 1]; I[k + 1] = I[k + 2]; I[k + 2] = s; } } const nl = Math.hypot(...N3); for (let k = 0; k < P.length / 3; k++) nx.push(N3[0] / nl, N3[1] / nl, N3[2] / nl); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nx, 3)); const c = new Uint8Array(P.length), s = 0.7 + R() * 0.25; for (let k = 0; k < c.length; k += 3) { c[k] = 240 * s; c[k + 1] = 222 * s; c[k + 2] = 212 * s; } g.setAttribute('color', new THREE.BufferAttribute(c, 3, true)); g.setIndex(I); tiles.push(g); }
      else if (q.over === 'g') { const N = Math.max(2, Math.round(L / 1.2)); for (let k = 0; k < N; k++) { const a = L * k / N, b = L * (k + 1) / N, sag = (v) => -0.16 * Math.sin(v * Math.PI); for (let j = 0; j < 4; j++) { const f = j / 4, h = (j + 1) / 4; K.quad(at(a, d * f, yw + (yo - yw) * f + sag(f)), at(a, d * h, yw + (yo - yw) * h + sag(h)), at(b, d * h, yw + (yo - yw) * h + sag(h)), at(b, d * f, yw + (yo - yw) * f + sag(f)), 0x2f7d4f); } } }
      else this._tin(at, 0, L, -0.05, d + 0.15, yw + 0.05, yo, tin);
      // its posts, between one shop and the next
      const np = Math.max(1, Math.round(L / 3.4)); for (let k = 0; k <= np; k++) { const a = Math.min(L - 0.08, Math.max(0.08, L * k / np)), e = e1 + ue * a + oe * (d - 0.05), m = n1 + un * a + on * (d - 0.05), y = t.heightAt(e, m); if (t.onRoad(e, m, 0.12, -1, 9)) continue; K.bar(at(a, d - 0.05, y - 0.05), at(a, d - 0.05, yo + 0.02), 0.06, 0x5d6468); t.colliders.push({ cx: -(t.E0 + e), cz: t.N0 + m, hx: 0.05, hz: 0.05, cos: 1, sin: 0, angle: 0, h: yo, kind: 'pole', minX: Infinity, maxX: 0, minZ: 0, maxZ: 0, _q: 0 }); } K.bar(at(0.05, d - 0.05, yo - 0.03), at(L - 0.05, d - 0.05, yo - 0.03), 0.06, 0x5d6468);
      // the boards along its edge, each over its own shop
      const A = D.boards[chunk]; for (const S of boards) { if (Math.abs(S[7] - ue) > 0.02 || Math.abs(S[8] - un) > 0.02) continue; const a = (S[0] - e1) * ue + (S[1] - n1) * un; if (a < 0 || a > L || Math.abs((S[0] - e1) * oe + (S[1] - n1) * on) > 0.3 || R() < 0.5) continue; const hw = S[3] / 2 - 0.08, [u0, v0, u1, v1] = boardAt(S[2]), y0 = yo + 0.02, y1 = y0 + Math.min(0.95, S[3] * 0.24), o = d + 0.2, p = [at(a - hw, o, y0), at(a + hw, o, y0), at(a + hw, o, y1), at(a - hw, o, y1)]; for (const [k, u, v] of [[0, u0, v0], [1, u1, v0], [2, u1, v1], [0, u0, v0], [2, u1, v1], [3, u0, v1]]) { A.p.push3(...p[k]); A.n.push3(-oe * 127, 0, on * 127); A.u.push2(u, v); } { const U = A.u.room(0), at5 = S[5] - 30; if (at5 >= 0) for (let v = at5; v < at5 + 6; v++) { U[v * 2] = u0 + 0.002; U[v * 2 + 1] = v0 + 0.0012; } }   /* (the board on the wall behind it: its colour only) */ K.quad(p[1].map((v, k) => (k === 1 ? v : v + (k ? -on : oe) * 0.05)), p[0].map((v, k) => (k === 1 ? v : v + (k ? -on : oe) * 0.05)), p[3].map((v, k) => (k === 1 ? v : v + (k ? -on : oe) * 0.05)), p[2].map((v, k) => (k === 1 ? v : v + (k ? -on : oe) * 0.05)), 0x6a6a68); this.n.boards++; }
      this._goods(q.out, at, L, d, yo, yaw, R, (a, o) => t.heightAt(e1 + ue * a + oe * o, n1 + un * a + on * o) + 0.02, g0);
    }
    // a tin roof on posts over the terrace, higher at the back
    if (q.roof === 'i' && main) { const { at, ue, un, oe, on, e1, n1 } = main; let a0 = Infinity, a1 = -Infinity, o0 = Infinity; for (const [e, m] of ring) { const a = (e - e1) * ue + (m - n1) * un, o = (e - e1) * oe + (m - n1) * on; a0 = Math.min(a0, a); a1 = Math.max(a1, a); o0 = Math.min(o0, o); } const yf = top + 2.25, yb = top + 2.9; if (a1 - a0 < 40 && o0 > -40) { const Q = ring.map(([e, m]) => [(e - e1) * ue + (m - n1) * un, (e - e1) * oe + (m - n1) * on]), reach = (a) => { let lo = Infinity, hi = -Infinity; const c = Math.max(a0 + 0.02, Math.min(a1 - 0.02, a)); for (let i = 0; i < Q.length; i++) { const [p, r] = Q[i], [s, u] = Q[(i + 1) % Q.length]; if ((p - c) * (s - c) > 0 || p === s) continue; const v = r + (u - r) * (c - p) / (s - p); lo = Math.min(lo, v); hi = Math.max(hi, v); } return lo < hi ? [lo - 0.3, hi + 0.55] : null; }, over = (a, o) => { const r = reach(a); return !!r && o > r[0] + 0.2 && o < r[1] - 0.4; };   /* (only as far as the house goes: where its back or its front isn't straight the roof stood out over nothing, its posts hanging in the air) */
        this._tin(at, a0 - 0.3, a1 + 0.3, o0 - 0.3, 0.55, yb, yf, TIN[Math.floor(R() * TIN.length)], reach); for (const o of [0.02, o0 * 0.5, o0 + 0.1]) for (let k = 0, N = Math.max(1, Math.round((a1 - a0) / 3.6)); k <= N; k++) { const a = a0 + 0.1 + (a1 - a0 - 0.2) * k / N; if (!over(a, o)) continue; K.bar(at(a, o, top), at(a, o, yf + (yb - yf) * (o / o0) - 0.02), 0.07, 0x666b6e); } } }
  }
  // corrugated sheet: from y0 at o0 (the wall) to y1 at o1
  _tin(at, a0, a1, o0, o1, y0, y1, col, reach = null) { const Y = (o) => y0 + (y1 - y0) * (o - o0) / (o1 - o0); const K = this.K, N = Math.max(2, Math.round((a1 - a0) / 0.19)), r = (c, k) => ((c >> 16 & 255) * k | 0) << 16 | ((c >> 8 & 255) * k | 0) << 8 | ((c & 255) * k | 0); let pa = a0, ph = 0; for (let k = 1; k <= N; k++) { const a = a0 + (a1 - a0) * k / N, h = k & 1 ? 0.05 : 0, rust = 0.86 + 0.14 * Math.abs(Math.sin(k * 0.37)), lim = reach ? reach((pa + a) / 2) : null, [b0, b1] = lim || [o0, o1]; if (!reach || lim) K.quad(at(pa, b0, Y(b0) + ph), at(pa, b1, Y(b1) + ph), at(a, b1, Y(b1) + h), at(a, b0, Y(b0) + h), r(col, rust)); pa = a; ph = h; } }
  // what's hung up and stood out
  _goods(what, at, L, d, yo, yaw, R, gy, g0) {
    const K = this.K; for (const w of what) {
      if (w === 'd') for (let a = 0.5; a < L - 0.4; a += 0.42 + R() * 0.2) { if (R() < 0.35) continue; const c = DRESS[Math.floor(R() * DRESS.length)], c2 = DRESS[Math.floor(R() * DRESS.length)], o = d - 0.3, y = yo - 0.12; const [x, , z] = at(a, o, 0); K.box(x, y - 0.5, z, 0.34, 0.42, 0.09, yaw, c, 0.8); K.box(x, y - 1.12, z, 0.52, 0.64, 0.12, yaw, R() < 0.5 ? c : c2, 0.62); }
      else if (w === 'b') for (let a = 0.45; a < Math.min(L - 0.3, 3.2); a += 0.6) { const [x, , z] = at(a, d - 0.35, 0), y = yo - 0.1, c = R() < 0.5 ? 0xd9b52a : 0x8f9f36; K.bar([x, y, z], [x, y - 0.25, z], 0.03, 0x6a5a34); for (let k = 0; k < 4; k++) K.can(x, y - 0.42 - k * 0.15, z, 0.07 + 0.05 * (k < 3 ? 1 : 0), 0.15 - k * 0.012, 0.15, c, 6, false); }
      else if (w === 's') for (let k = 0, m = 2 + Math.floor(R() * 3); k < m; k++) { const a = 0.45 + k * 0.52; if (a > L * 0.45) break; const o = 0.75, [x, , z] = at(a, o, 0), y = gy(a, o); K.box(x, y, z, 0.44, 0.52, 0.36, yaw + (R() - 0.5) * 0.3, 0xcbb78e, 0.9); K.box(x, y + 0.5, z, 0.36, 0.05, 0.28, yaw, [0xe8dfc8, 0xa8532c, 0x7a6a3a, 0xc9a24a][Math.floor(R() * 4)], 0.7); }
      else if (w === 'p') for (let k = 0; k < 4; k++) { const a = L - 0.5 - k * 0.45; if (a < L * 0.55) break; const o = 0.8 + R() * 0.2, [x, , z] = at(a, o, 0); let y = gy(a, o); for (let j = 0, m = 2 + Math.floor(R() * 3); j < m; j++) { K.can(x, y, z, 0.13, 0.19, 0.24, POT[Math.floor(R() * POT.length)], 8); y += 0.2; } }
      else if (w === 'c') for (let k = 0; k < 3; k++) { const a = L * 0.5 + (k - 1) * 0.02 + 0.6, o = 1.0, [x, , z] = at(Math.min(L - 0.5, a), o, 0), y = gy(Math.min(L - 0.5, a), o) + k * 0.3; K.box(x, y, z, 0.48, 0.28, 0.36, yaw, k % 2 ? 0x1f56a8 : 0xc4342c); }
      else if (w === 'r') for (let k = 0; k < 2 + Math.floor(R() * 2); k++) { const a = 0.5 + k * 0.66; if (a > L - 0.5) break; const o = 0.8, [x, , z] = at(a, o, 0), y = gy(a, o); K.can(x, y, z, 0.28, 0.28, 0.88, R() < 0.7 ? 0x2458a6 : 0x5a5f62, 10); }
    } void g0;
  }

  /** what stands along the street itself: railing, masts and their wires, the church's gate and steps, the pines. -> meshes */
  build(M, shadows) {
    const t = this.t, K = this.K; if (!this.main) { this._parked(); const m = K.mesh(M.worship.paint, 'bazaar', shadows); this.wires = null; return m ? [m] : []; }
    const edge = (s, side) => { const [e, n, ue, un] = this.point(s), oe = un * side, on = -ue * side; for (let o = 2; o < 9; o += 0.15) if (!t.onRoad(e + oe * o, n + on * o, 0, -1, 9)) return { e: e + oe * o, n: n + on * o, oe, on, ue, un, o }; return null; }, N = -1;   // (side -1: north, the way the line runs here)
    // the pipe railing along the north footpath's edge, open where a street, a gate or somebody's way across is
    for (const [s0, s1] of [[44, 140], [166, 206], [246, 262], [330, 372]]) for (let s = s0; s < s1 - 2; s += 2) { if ((s - s0) % 12 >= 10) continue; const a = edge(s, N), b = edge(s + 2, N); if (!a || !b || Math.abs(a.o - b.o) > 0.5 || t.onRoad(a.e + a.oe * 1.6, a.n + a.on * 1.6, 0, -1, 9) || t.onRoad(b.e + b.oe * 1.6, b.n + b.on * 1.6, 0, -1, 9)) continue; const P = [a, b].map((q) => { const e = q.e + q.oe * 0.28, n = q.n + q.on * 0.28; return [-e, t.heightAt(e, n), n]; }); for (const h of [0.5, 0.92]) K.bar([P[0][0], P[0][1] + h, P[0][2]], [P[1][0], P[1][1] + h, P[1][2]], 0.05, 0x8e9598); for (const p of P) K.bar([p[0], p[1] - 0.05, p[2]], [p[0], p[1] + 0.95, p[2]], 0.055, 0x7e8588);
      const mx = (P[0][0] + P[1][0]) / 2, mz = (P[0][2] + P[1][2]) / 2, an = Math.atan2(P[1][0] - P[0][0], P[1][2] - P[0][2]); t.colliders.push({ cx: mx - t.E0, cz: mz + t.N0, hx: 0.05, hz: 1, cos: Math.cos(an), sin: Math.sin(an), angle: an, h: Math.max(P[0][1], P[1][1]) + 0.45, kind: 'barrier', minX: Infinity, maxX: 0, minZ: 0, maxZ: 0, _q: 0 }); this.n.rail = (this.n.rail || 0) + 1; }
    // the old lattice masts, one side and the other, and the wires from each to the next
    let was = null; for (const [s, side] of [[22, 1], [62, N], [104, 1], [150, N], [192, 1], [248, N], [290, 1], [346, N], [396, 1]]) { const q = edge(s, side); if (!q) continue; const e = q.e + q.oe * 0.75, n = q.n + q.on * 0.75; if (t.inBuilding?.(e, n, 0.25) || t.onRoad(e, n, 0.25, -1, 9)) { was = null; continue; } const y = t.heightAt(e, n); was = this._mast(-e, y, n, Math.atan2(-q.oe, q.on), was); t.colliders.push({ cx: -(t.E0 + e), cz: t.N0 + n, hx: 0.2, hz: 0.2, cos: 1, sin: 0, angle: 0, h: y + 8.6, kind: 'pole', minX: Infinity, maxX: 0, minZ: 0, maxZ: 0, _q: 0 }); this.n.masts = (this.n.masts || 0) + 1; }
    this._church(edge(214, N)); for (const [s, o] of [[297, 8.5], [305, 9.5]]) { const q = edge(s, 1); if (!q) continue; for (const k of [o, o + 2, o - 2, o + 4, o + 6.5, o + 9]) { const e = q.e + q.oe * k, n = q.n + q.on * k; if (!t.inBuilding?.(e, n, 1.2) && !t.onRoad(e, n, 1, -1, 9)) { this._pine(-e, t.heightAt(e, n), n, 15 + (s % 3)); break; } } }
    this._rank(); const out = [], m = K.mesh(M.worship.paint, 'bazaar', shadows); if (m) out.push(m); if (this.wires.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.wires, 3)); const w = new THREE.LineSegments(g, M.klWire); w.name = 'wires'; const [e, n] = this.way[6]; w.userData.cc = [e, n]; out.push(w); } this.wires = null; return out;
  }
  // what waits and what's parked along the road to Kanichar
  _parked() {
    const t = this.t, kinds = (k) => (k === 'a' ? undefined : k !== 'c' ? [k] : ['m800', 'dzire', 'brezza', 'bolero', 'ertiga', 'minitruck']);
    for (const [x, z, deg, k] of STAND) { const e = -x - t.E0, n = z - t.N0; if (e < 5 || n < 5 || e > 1995 || n > 1995) continue; for (const [u, v] of [[0, 0], [0, 1], [0, -1], [0, 2], [1.5, 0], [-1.5, 0], [0, 3], [0, -2]]) { const E = e + u, N = n + v, a = deg * Math.PI / 180, dx = Math.sin(a), dz = Math.cos(a); if ([-1.6, 0, 1.6].some((d) => { const p = E - dx * d, q = N + dz * d; return t.onRoad(p, q, 0.7, -1, 9) || t.inBuilding?.(p, q, 0.8); })) continue; this.bays.push({ x: -(t.E0 + E), z: t.N0 + N, yaw: a, key: `stand${Math.round(x)}`, r: ((x * 7.31) % 1) * 0.6, auto: k === 'a', tight: 2.4, types: kinds(k) }); break; } }
    for (const [s, side, off, k] of PARKED) { const [e, n, ue, un] = this.point(s), g = side === 'L' ? 1 : -1, oe = -un * g, on = ue * g; if (e < 5 || n < 5 || e > 1995 || n > 1995) continue; for (let o = 1.8; o < 9; o += 0.15) { const a = e + oe * o, b = n + on * o; if (t.onRoad(a, b, 0, -1, 9)) continue; const E = a + oe * off, N = b + on * off; if (!t.inBuilding?.(E, N, 1) && Math.abs(t.heightAt(E, N) - t.heightAt(a, b)) < 0.8) this.bays.push({ x: -(t.E0 + E), z: t.N0 + N, yaw: Math.atan2(-ue * g, un * g), key: `way${Math.round(s)}`, r: ((s * 7.31) % 1) * 0.75, auto: k === 'a', tight: 2.4, types: kinds(k) }); break; } }
  }
  // the autos that wait for a fare: one behind the other on the earth beside the road to Iritty, on its west side
  _rank() {
    const t = this.t, L = RANK.map(([x, z]) => [-x - t.E0, z - t.N0]); let k = 0; for (let i = 1; i < L.length; i++) { const [a, b] = L[i - 1], l = hyp(L[i][0] - a, L[i][1] - b), ue = (L[i][0] - a) / l, un = (L[i][1] - b) / l; for (let s = i > 1 ? 1.5 : 20; s < l && k < 7; s += 3.3) { const e0 = a + ue * s, n0 = b + un * s, oe = -un, on = ue; for (let o = 2; o < 9; o += 0.15) { const e = e0 + oe * o, n = n0 + on * o; if (t.onRoad(e, n, 0, -1, 9)) continue; const E = e + oe * 0.95, N = n + on * 0.95; if (!t.inBuilding?.(E, N, 0.9) && Math.abs(t.heightAt(E, N) - t.heightAt(e0, n0)) < 0.7) { this.bays.push({ x: -(t.E0 + E), z: t.N0 + N, yaw: Math.atan2(ue, -un), key: `rank${k}`, r: [0.1, 0.5, 0.3, 0.9, 0.2, 0.6, 0.4][k], auto: true, tight: 2.2 }); k++; } break; } } }
  }
  _mast(x, y, z, yaw, was) {
    const K = this.K, s = Math.sin(yaw), c = Math.cos(yaw), P = (u, v, h) => [x + u * c + v * s, y + h, z - u * s + v * c], W = (h) => 0.2 - 0.09 * h / 8.6, rust = 0x6b4a38; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) K.bar(P(i * W(0), j * W(0), -0.1), P(i * W(8.6), j * W(8.6), 8.6), 0.045, rust);
    for (let k = 0; k < 11; k++) { const h0 = k * 0.78, h1 = h0 + 0.78, a = W(h0), b = W(h1), f = k & 1 ? 1 : -1; K.bar(P(-a * f, -a, h0), P(b * f, -b, h1), 0.022, rust); K.bar(P(a * f, a, h0), P(-b * f, b, h1), 0.022, rust); K.bar(P(-a, a * f, h0), P(-b, -b * f, h1), 0.022, rust); K.bar(P(a, -a * f, h0), P(b, b * f, h1), 0.022, rust); }
    const tops = []; for (const h of [6.9, 7.6, 8.3]) { K.bar(P(-0.8, 0, h), P(0.8, 0, h), 0.06, 0x54443a); for (const u of [-0.7, -0.25, 0.25, 0.7]) { const q = P(u, 0, h + 0.03); K.can(q[0], q[1], q[2], 0.045, 0.03, 0.12, 0xe8e6de, 5); tops.push([q[0], q[1] + 0.12, q[2]]); } }
    if (was) for (let k = 0; k < tops.length; k++) { const A = was[k], B = tops[k], sag = 0.5 + (k % 5) * 0.13; for (let j = 0; j < 6; j++) { const a = j / 6, b = (j + 1) / 6; this.wires.push(A[0] + (B[0] - A[0]) * a, A[1] + (B[1] - A[1]) * a - 4 * a * (1 - a) * sag, A[2] + (B[2] - A[2]) * a, A[0] + (B[0] - A[0]) * b, A[1] + (B[1] - A[1]) * b - 4 * b * (1 - b) * sag, A[2] + (B[2] - A[2]) * b); } } return tops;
  }
  // the church's way up from the street: two maroon pillars and their iron gates, a stone wall with a balustrade, wide grey steps up the hill under an arch, a little yellow shrine beside them
  _church(q) {
    if (!q) return; const t = this.t, K = this.K, at = (a, o) => [q.e + q.ue * a + q.oe * o, q.n + q.un * a + q.on * o], P = (a, o, h = 0, g = null) => { const [e, n] = at(a, o); return [-e, (g ?? t.heightAt(e, n)) + h, n]; }, yaw = Math.atan2(-q.oe, q.on), free = (a, o, m) => { const [e, n] = at(a, o); return !t.inBuilding?.(e, n, m) && !t.onRoad(e, n, 0.3, -1, 9); }; if (!free(0, 3, 1.5)) return;
    for (const a of [-2.7, 2.7]) { const p = P(a, 2.4, -0.1); K.box(p[0], p[1], p[2], 0.6, 2.9, 0.6, yaw, 0x6e1f24); K.box(p[0], p[1] + 2.9, p[2], 0.78, 0.14, 0.78, yaw, 0xd9d2c4); K.box(p[0], p[1] + 3.04, p[2], 0.34, 0.34, 0.34, yaw, 0xefe9da, 0.4); const g = Math.sign(a), b = P(a - g * 0.3, 2.4, 0), c = P(a - g * 0.55, 4.4, 0); for (let k = 0; k <= 8; k++) { const f = k / 8, x = b[0] + (c[0] - b[0]) * f, z = b[2] + (c[2] - b[2]) * f; K.bar([x, b[1] + 0.12, z], [x, b[1] + 2.1 + 0.25 * f, z], 0.03, 0x1c1c1e); } for (const h of [0.25, 1.1, 2.0]) K.bar([b[0], b[1] + h, b[2]], [c[0], b[1] + h, c[2]], 0.04, 0x1c1c1e); }
    for (const g of [-1, 1]) for (let a = 3.2; a < 9; a += 1.45) { if (!free(g * a, 2.4, 0.5) || !free(g * (a + 1.4), 2.4, 0.5)) break; const p = P(g * (a + 0.7), 2.4, -0.2); K.box(p[0], p[1], p[2], 1.46, 1.15, 0.34, yaw, 0x8c8880); K.box(p[0], p[1] + 1.15, p[2], 1.46, 0.08, 0.4, yaw, 0xc9c5ba); for (let k = -2; k <= 2; k++) { const b = P(g * (a + 0.7) + k * 0.29, 2.4, 1.02); K.can(b[0], b[1], b[2], 0.06, 0.05, 0.42, 0xe4dfd2, 6); } K.box(p[0], p[1] + 1.64, p[2], 1.46, 0.09, 0.26, yaw, 0xd9d4c6); const [e, n] = at(g * (a + 0.7), 2.4); t.colliders.push({ cx: -(t.E0 + e), cz: t.N0 + n, hx: 0.73, hz: 0.17, cos: Math.cos(yaw), sin: Math.sin(yaw), angle: yaw, h: p[1] + 1.7, kind: 'barrier', minX: Infinity, maxX: 0, minZ: 0, maxZ: 0, _q: 0 }); }
    let last = null; for (let o = 3.4; o < 20; o += 0.42) { if (!free(0, o, 1.8)) break; const p = P(0, o + 0.2, 0.12), y = Math.max(...[-2.2, -1.1, 0, 1.1, 2.2].flatMap((a) => [P(a, o, 0.12)[1], P(a, o + 0.42, 0.12)[1]]), last ?? -Infinity); K.box(p[0], y - 0.3, p[2], 4.4, 0.33, 0.44, yaw, Math.round(o / 0.42) % 2 ? 0x9b978e : 0xa6a299); last = Math.min(y, p[1] + 0.1); this.n.steps = (this.n.steps || 0) + 1; }
    const A = [-2.3, 2.3].map((a) => P(a, 9, 0)); if (free(0, 9, 2.4)) { for (const p of A) K.box(p[0], p[1] - 0.2, p[2], 0.42, 3.6, 0.42, yaw, 0xf0f2f4); const y = Math.max(A[0][1], A[1][1]) + 3.3; const X = (f, h) => [A[0][0] + (A[1][0] - A[0][0]) * f, y + Math.sin(f * Math.PI) * 0.95 + h, A[0][2] + (A[1][2] - A[0][2]) * f]; for (let k = 0; k < 18; k++) { K.bar(X(k / 18, 0.14), X((k + 1) / 18, 0.14), 0.3, 0xf4f6f8); K.bar(X(k / 18, 0.34), X((k + 1) / 18, 0.34), 0.12, 0x3f7fc0); K.bar(X(k / 18, -0.06), X((k + 1) / 18, -0.06), 0.12, 0x3f7fc0); } const c = X(0.5, 0.4); K.box(c[0], c[1], c[2], 0.1, 0.8, 0.1, yaw, 0xf6f6f2); K.box(c[0], c[1] + 0.46, c[2], 0.46, 0.1, 0.1, yaw, 0xf6f6f2); }
    if (free(4.9, 4.8, 1.3)) { const p = P(4.9, 4.8, -0.1); K.box(p[0], p[1], p[2], 2, 0.5, 2, yaw, 0x8f8b82); K.box(p[0], p[1] + 0.5, p[2], 1.7, 2.0, 1.7, yaw, 0xf0c94a); K.box(p[0], p[1] + 2.5, p[2], 2.3, 0.95, 2.3, yaw, 0xa8432c, 0.08); const f = P(4.9, 3.93, 0.62); K.box(f[0], f[1], f[2], 1.1, 1.6, 0.05, yaw, 0x27323c); const s = P(4.9, 3.9, 0.66); K.can(s[0], s[1], s[2], 0.17, 0.1, 0.72, 0x5a8fd0, 8); K.can(s[0], s[1] + 0.72, s[2], 0.1, 0.05, 0.2, 0xf2e6da, 8); const c = P(4.9, 4.8, 3.3); K.box(c[0], c[1], c[2], 0.07, 0.6, 0.07, yaw, 0xf6f6f2); K.box(c[0], c[1] + 0.33, c[2], 0.34, 0.07, 0.07, yaw, 0xf6f6f2); }
  }
  // a Norfolk pine: one straight stem, its branches in level whorls, shorter and shorter to the top
  _pine(x, y, z, H) { const K = this.K; K.can(x, y - 0.3, z, 0.26, 0.05, H + 0.3, 0x5d4a3a, 7, false); for (let k = 0, h = H * 0.16; h < H - 0.3; k++) { const f = 1 - (h / H), r = 0.25 + 3.1 * Math.pow(f, 0.85), N = 7; for (let i = 0; i < N; i++) { const a = i / N * 6.2832 + k * 0.45, s = Math.sin(a), c = Math.cos(a), w = 0.16 + r * 0.16, tip = h - r * 0.1 + 0.25, g = [0x2f5634, 0x3a6a3c, 0x28492e][(i + k) % 3], A = [x + s * 0.06, y + h, z + c * 0.06], T = [x + s * r, y + tip, z + c * r], m = [x + s * r * 0.6, y + h - r * 0.04 + 0.04, z + c * r * 0.6]; K.tri(A, [m[0] + c * w, m[1], m[2] - s * w], T, g); K.tri(A, T, [m[0] - c * w, m[1], m[2] + s * w], g); K.tri(A, [m[0], m[1] + w * 0.8, m[2]], T, g); } h += 0.35 + 0.75 * f; } const t = this.t; t.colliders.push({ cx: x - t.E0, cz: z + t.N0, hx: 0.25, hz: 0.25, cos: 1, sin: 0, angle: 0, h: y + H, kind: 'tree', minX: Infinity, maxX: 0, minZ: 0, maxZ: 0, _q: 0 }); this.n.pines = (this.n.pines || 0) + 1; }
}
