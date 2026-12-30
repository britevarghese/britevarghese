// Akkare Kottiyoor, across the river from Kottiyoor's temple: no temple stands there. A clearing in the forest, the Thiruvanchira's shallow water, in it two round platforms of river stones, round about
// huts of bamboo and palm leaves for the weeks of the Vysakha Mahotsavam, taken down after it. Nobody goes in at any other time, so it's as it is before the festival begins: the huts are up, the gate is
// shut, one sees it from the lane. (Where the lane, its bridges, the ring round the platforms and the huts are: OpenStreetMap. What the place is like: Wikipedia's pages on it. The look is our own; what's
// holy there isn't shown)
import * as THREE from 'three';
import { bar, laneNear } from './Lanes.js';
const hyp = (a, b) => Math.sqrt(a * a + b * b), TX = -23, TZ = 104, E = 912, N = 1421, FLAT = 29, OUT = 66, RING = 50, POOL = 23.5;
const BAMBOO = 0xb59a5a, BAMBOO2 = 0x9c8448, THATCH = [0x8d7a52, 0x7b6942, 0x988559], STONES = [0x7d7a70, 0x8d897c, 0x6c6a62, 0x9a9485, 0x77705f];
const here = (t) => t.tx === TX && t.tz === TZ, line = (P) => P.flatMap(([x, z], i) => { const f = (q) => [Math.round((-q[0] - TX * 2000) * 10), Math.round((q[1] - TZ * 2000) * 10)], a = f([x, z]); if (!i) return a; const b = f(P[i - 1]); return [a[0] - b[0], a[1] - b[1]]; });
/** What the tile's map lacks there: the forest round it, the river as wide as its bridges are long. Before anything's built. (once) */
export function prepareSites(t, data) {
  if (!here(t) || data._sites) return; data._sites = true;
  (data.lu ||= []).push([3, [line([[45236, 209480], [45210, 209350], [45150, 209345], [45060, 209345], [44985, 209370], [44960, 209440], [44990, 209540], [45090, 209575], [45190, 209540]])]], [3, [line([[45335, 209340], [45322, 209296], [45262, 209318], [45240, 209362], [45262, 209392], [45330, 209385]])]], [2, [line([[45560, 209170], [45540, 209085], [45480, 209075], [45440, 209120], [45462, 209190], [45490, 209205]])]]);
  // (the arm of the river the lane goes over first: a stream of three metres on the map, under bridges of thirty-five)
  for (const w of data.wl || []) { let x = 0, y = 0, hit = false; for (let i = 2; i + 1 < w.length; i += 2) { x += w[i]; y += w[i + 1]; if (hyp(x / 10 - 669, y / 10 - 1273) < 9) hit = true; } if (hit && w[0] === 2) { w[0] = 0; w[1] = 130; } }
}
/** Its ground made level. H: the heights, n x n */
export function levelSites(t, H, n) {
  if (!here(t)) return false; const S = 2000 / (n - 1), at = (e, q) => { const i = Math.min(n - 2, Math.floor(e / S)), j = Math.min(n - 2, Math.floor(q / S)), u = e / S - i, v = q / S - j; return (H[j * n + i] * (1 - u) + H[j * n + i + 1] * u) * (1 - v) + (H[(j + 1) * n + i] * (1 - u) + H[(j + 1) * n + i + 1] * u) * v; };
  if (n < 40) { t._akY = at(E, N); return false; } const y = (t._akY ??= at(E, N)); for (let j = Math.floor((N - OUT) / S); j <= (N + OUT) / S; j++) for (let i = Math.floor((E - OUT) / S); i <= (E + OUT) / S; i++) { const d = hyp(i * S - E, j * S - N) - S; if (d > OUT) continue; const w = d < FLAT ? 1 : 1 - (d - FLAT) / (OUT - FLAT), k = j * n + i; if (w > 0) H[k] += (y - H[k]) * w * w * (3 - 2 * w); } return true;
}
/** The place, for the tile's lanes (Lanes.js): null anywhere else. */
export function akkare(t, lanes, pre, hidden) {
  if (!here(t)) return null; const y0 = t.heightAt(E, N), huts = []; let s = 91; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  // the huts: where the map has them, and some more round the ring, looking in
  for (let i = 0; i < pre.length; i++) { const b = pre[i]; if (hidden[i] || hyp(b.ce - E, b.cn - N) > 62) continue; hidden[i] = 1; const B = t._obb(b.ring, 0), long = B.hx > B.hz; huts.push({ e: -B.cx - t.E0, n: B.cz - t.N0, yaw: B.angle + (long ? 0 : Math.PI / 2), w: Math.min(15, Math.max(B.hx, B.hz) * 1.7), d: Math.min(6.5, Math.min(B.hx, B.hz) * 1.6) }); }
  const lane = (e, n, m) => laneNear(lanes.lines, e, n, m);
  for (let k = 0; k < 15; k++) { const a = k / 15 * Math.PI * 2 + 0.2, r = 34 + (k % 3) * 3, h = { e: E + Math.cos(a) * r, n: N + Math.sin(a) * r, w: 6 + R() * 4, d: 4 + R(), yaw: Math.atan2(Math.cos(a), -Math.sin(a)) }; if (lane(h.e, h.n, 5.5) || huts.some((q) => hyp(q.e - h.e, q.n - h.n) < (q.w + h.w) / 2 + 1.6) || t.canalBedAt(h.e, h.n) > -1e8) continue; huts.push(h); }
  // for each hut its front to the middle; what one can't walk through
  for (const h of huts) { const dx = -(E - h.e), dz = N - h.n; if (Math.sin(h.yaw) * dx + Math.cos(h.yaw) * dz < 0) h.yaw += Math.PI; h.y = Math.max(...[-1, 1].flatMap((a) => [-1, 1].map((b) => { const f = Math.sin(h.yaw), g = Math.cos(h.yaw), x = -h.e + g * a * h.w / 2 + f * b * h.d / 2, z = h.n - f * a * h.w / 2 + g * b * h.d / 2; return t.heightAt(-x, z); }))); solid(t, -h.e, h.n, h.w / 2, h.d / 2, h.yaw, h.y + 2.2); }
  // the bamboo fence, a gate in it where the lane comes in: shut
  const fence = [], M = Math.round(RING * 2 * Math.PI / 2), P = (i) => { const a = i / M * Math.PI * 2, r = RING + Math.sin(a * 5) * 1.6; return [E + Math.cos(a) * r, N + Math.sin(a) * r]; }; let gate = null;
  for (let i = 0; i < M; i++) { const [a, b] = P(i), [c, d] = P(i + 1), g = lane((a + c) / 2, (b + d) / 2, 1.4); if (g && !gate) gate = { e: (a + c) / 2, n: (b + d) / 2, yaw: Math.atan2(-(E - a), N - b) + Math.PI, y: t.heightAt((a + c) / 2, (b + d) / 2) }; fence.push([a, b, c, d, g]); const yaw = Math.atan2(-(c - a), d - b); solid(t, -(a + c) / 2, (b + d) / 2, 0.09, hyp(c - a, d - b) / 2 + 0.05, yaw, Math.max(t.heightAt(a, b), t.heightAt(c, d)) + 2.6, 'barrier'); }
  for (const [a, b, r] of [[-5, -3, 3.7], [6, 4, 4.4]]) solid(t, -(E + a), N + b, r * 0.8, r * 0.8, 0.4, y0 + 0.9);
  return {
    gate, huts, x: -(t.E0 + E), z: t.N0 + N, y: y0,
    gap: (e, n) => { const r = hyp(e - E, n - N); return r < RING ? 0 : r - RING - 1.5; },
    pool: (e, n) => hyp(e - E, n - N) < POOL - 0.2,
    // (the forest there is thick, and nobody's plantation)
    wood: (e, n) => { const r = hyp(e - E, n - N); return r > RING + 1.5 && r < 170; },
    keep: (e, n, m) => { const r = hyp(e - E, n - N); return r < POOL + 5 + m || Math.abs(r - RING) < 1.8 + m || r < RING && huts.some((h) => hyp(h.e - e, h.n - n) < h.w * 0.55 + 1 + m); },
    build(K, out) {
      const stone = (e, n, y, r) => { const g = new THREE.IcosahedronGeometry(r, 0); g.scale(1, 0.62, 0.85); g.rotateY(R() * 6.28); K.put(g.translate(-e, y, n), STONES[Math.floor(R() * 5)]); };
      // the pool: river stones on its floor, its bank, the water over the ankles
      for (let i = 0; i < 230; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * (POOL - 0.6); K.box(0.5 + R() * 0.9, 0.06, 0.4 + R() * 0.7, -(E + Math.cos(a) * r), y0 + 0.03 + R() * 0.03, N + Math.sin(a) * r, STONES[i % 5], R() * 3); } for (let i = 0; i < 150; i++) { const a = i / 150 * 6.283, r = POOL + (R() - 0.5) * 0.5; if (lane(E + Math.cos(a) * r, N + Math.sin(a) * r, 1.3)) continue; stone(E + Math.cos(a) * r, N + Math.sin(a) * r, y0 + 0.12, 0.4 + R() * 0.28); }
      const w = new THREE.Mesh(new THREE.CircleGeometry(POOL - 0.1, 48).rotateX(-Math.PI / 2).translate(-E, y0 + 0.17, N), (this.mat = new THREE.MeshStandardMaterial({ name: 'akkareWater', color: 0x2c3f36, roughness: 0.06, transparent: true, opacity: 0.8, depthWrite: false }))); w.name = 'thiruvanchira'; w.receiveShadow = true; out.push(w);
      // the two platforms, of the same stones
      for (const [a, b, r, h] of [[-5, -3, 3.7, 0.95], [6, 4, 4.4, 0.8]]) { const e = E + a, n = N + b; K.cyl(r * 0.94, r, h, -e, y0 + h / 2, n, 0x77736a, 22); K.cyl(r * 0.6, r * 0.7, 0.34, -e, y0 + h + 0.15, n, 0x857f72, 18); for (let ring = 0; ring < 3; ring++) for (let i = 0; i < r * 9; i++) { const q = i / (r * 9) * 6.283 + ring; stone(e + Math.cos(q) * r * (0.98 - ring * 0.02), n + Math.sin(q) * r * (0.98 - ring * 0.02), y0 + 0.16 + ring * h * 0.36, 0.26 + R() * 0.12); } }
      for (const h of huts) hut(K, h, t, R);
      // the fence: posts, three rails, canes crossed between them
      fence.forEach(([a, b, c, d, g], i) => { const ya = t.heightAt(a, b), yb = t.heightAt(c, d); bar(K, [-a, ya - 0.3, b], [-a, ya + 1.95, b], 0.05, BAMBOO); if (g) return; for (const q of [0.35, 1.05, 1.72]) bar(K, [-a, ya + q, b], [-c, yb + q, d], 0.028, BAMBOO2, 4); for (let k = 0; k < 3; k++) { const u = k / 3, v = (k + 1.6) / 3, L = (f, y) => [-(a + (c - a) * f), ya + (yb - ya) * f + y, b + (d - b) * f]; bar(K, L(u, 0.1), L(Math.min(1, v), 1.85), 0.016, i & 1 ? BAMBOO : BAMBOO2, 3); bar(K, L(Math.min(1, v), 0.1), L(u, 1.85), 0.016, BAMBOO2, 3); } });
      if (gate) { const { e, n, yaw, y } = gate, rx = Math.cos(yaw), rz = -Math.sin(yaw), at = (a, h) => [-e + rx * a, y + h, n + rz * a]; for (const a of [-2.3, 2.3]) bar(K, at(a, -0.3), at(a, 3.3), 0.085, BAMBOO, 7); for (const h of [2.35, 3.2]) bar(K, at(-2.6, h), at(2.6, h), 0.06, BAMBOO, 6); for (let k = 0; k <= 14; k++) bar(K, at(-2.2 + k * 0.314, 0.1), at(-2.2 + k * 0.314, 1.9 + (k % 2) * 0.12), 0.03, k & 1 ? BAMBOO : BAMBOO2, 5); for (const h of [0.4, 1.5]) bar(K, at(-2.25, h), at(2.25, h), 0.035, BAMBOO2, 5); bar(K, at(-2.2, 0.4), at(0, 1.5), 0.03, BAMBOO2, 5); bar(K, at(2.2, 0.4), at(0, 1.5), 0.03, BAMBOO2, 5); }
    },
    dispose() { this.mat?.dispose(); },
  };
}
const solid = (t, x, z, hx, hz, yaw, h, kind = 'building') => t.colliders.push({ cx: x - t.E0, cz: z + t.N0, hx, hz, cos: Math.cos(yaw), sin: Math.sin(yaw), angle: yaw, h, kind, minX: Infinity, maxX: 0, minZ: 0, maxZ: 0, _q: 0 });
// one hut: a low earth floor, timber posts, mats of plaited palm leaf on three sides, its roof thatched in courses
function hut(K, { e, n, w, d, yaw, y }, t, R) {
  const f = Math.sin(yaw), g = Math.cos(yaw), at = (x, z) => [-e + g * x + f * z, n - f * x + g * z], put = (bw, h, bd, x, yy, z, hex) => { const [X, Z] = at(x, z); K.box(bw, h, bd, X, yy, Z, hex, yaw); }, a = w / 2, b = d / 2, top = y + 2.05;
  put(w + 0.3, 0.9, d + 0.3, 0, y - 0.28, 0, 0x8a5238); const nx = Math.max(2, Math.round(w / 2.4)); for (let i = 0; i <= nx; i++) for (const s of [-1, 1]) put(0.11, 2.1, 0.11, -a + 0.1 + (w - 0.2) * i / nx, y + 1.05, s * (b - 0.1), 0x6a5236);
  put(w - 0.1, 1.75, 0.05, 0, y + 1.05, -b + 0.12, 0xa48c5c); for (const s of [-1, 1]) put(0.05, 1.75, d - 0.25, s * (a - 0.12), y + 1.05, 0, 0x9a8354);
  const C = 5, rise = d * 0.46, o = 0.75, H = (u) => { const q = 1 - u; return [(a + o - Math.min(a, b) * 0.86) + (Math.min(a, b) * 0.86) * q, (b + o) * q + 0.06, top - 0.28 + rise * u]; }, pos = []; for (let k = 0; k < C; k++) { const [x0, z0, y0] = H(k / C), [x1, z1, y1] = H((k + 1.25) / C > 1 ? 1 : (k + 1.25) / C) , L = 0.1, P = [[-x0, y0 + L, z0], [x0, y0 + L, z0], [x0, y0 + L, -z0], [-x0, y0 + L, -z0]], Q = [[-x1, y1, z1], [x1, y1, z1], [x1, y1, -z1], [-x1, y1, -z1]], p = []; for (let i = 0; i < 4; i++) { const A = P[i], B = P[(i + 1) % 4], D = Q[(i + 1) % 4], F = Q[i]; p.push(...A, ...B, ...D, ...A, ...D, ...F, ...B, ...A, ...D, ...D, ...A, ...F); } const v = new THREE.BufferGeometry(); v.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); v.computeVertexNormals(); const [X, Z] = at(0, 0); K.put(v.rotateY(yaw).translate(X, 0, Z), THATCH[(k + Math.floor(R() * 2)) % 3]); }
  const [rx] = H(1), [A, B] = [at(-rx, 0), at(rx, 0)]; bar(K, [A[0], top - 0.2 + rise, A[1]], [B[0], top - 0.2 + rise, B[1]], 0.13, 0x6f5e3a, 6);
}
