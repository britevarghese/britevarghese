// Steel bridges one drives through, on the roads that have them: Iritty's of 1933, six spans on five piers beside the new bridge (its year and its piers: Wikipedia, The Hindu; where it is and how long:
// OpenStreetMap; the members as such bridges have them, our own drawing).
import * as THREE from 'three';
import { Kit, together } from './Worship.js';
import { bar } from './Lanes.js';
import { ROAD_HALF } from '../kerala/KeralaTile.js';
const hyp = (a, b) => Math.sqrt(a * a + b * b), STEEL = 0x7c8a86, STEEL2 = 0x6b7773, RUST = 0x6e4a36, STONE = 0x837c70, CAP = 0x9a9385;
const BRIDGES = [{ x: 65577, z: 222407, name: /old bridge/i, spans: 6, ml: 'ഇരിട്ടി പാലം', en: 'IRITTY BRIDGE · 1933' }];
/** Which of a tile's roads is one: marks it (r.steel), so that no concrete parapet goes along it. */
export function steelRoads(t) { for (const q of BRIDGES) { const e = -q.x - t.E0, n = q.z - t.N0; if (e < 0 || n < 0 || e > 2000 || n > 2000) continue; for (const r of t.roads) if (r.flags & 2 && q.name.test(r.name) && r.pts.some(([a, b]) => hyp(a - e, b - n) < 110)) r.steel = q; } }
/** The steel over and under them, once the decks are there. */
export function trusses(t, mat, shadows) {
  const R = t.roads.filter((r) => r.steel); if (!R.length) return []; const K = new Kit();
  for (const r of R) {
    const q = r.steel, [a, b] = r.pts[0], [c, d] = r.pts[r.pts.length - 1], L = hyp(c - a, d - b), ue = (c - a) / L, un = (d - b) / L, hw = (ROAD_HALF[r.cls] || 3.5) + 0.35, N = q.spans, P = 6, H = 5.3, yaw = Math.atan2(-ue, un);
    const y = (m) => { const e = a + ue * m, n = b + un * m, v = t.roadSurface(e, n); return v > -1e8 ? v : t.heightAt(e, n); }, Y = []; for (let i = 0; i <= N * P; i++) Y.push(y(Math.min(L - 0.5, Math.max(0.5, L * i / (N * P))))); const at = (m, s, h, base) => [-(a + ue * m - un * s), base + h, b + un * m + ue * s];
    for (let k = 0; k < N; k++) {
      const m0 = L * k / N + 0.35, m1 = L * (k + 1) / N - 0.35, pl = (m1 - m0) / P, B = (i) => Y[k * P + i], p = (i, s, h) => at(m0 + pl * i, s * hw, h, B(i));
      for (const s of [-1, 1]) {
        for (let i = 0; i < P; i++) { bar(K, p(i, s, -0.3), p(i + 1, s, -0.3), 0.17, STEEL2, 4); if (i > 0 && i < P - 1) bar(K, p(i, s, H), p(i + 1, s, H), 0.16, STEEL, 4); for (const h of [0.55, 1.05]) bar(K, p(i, s * 0.97, h), p(i + 1, s * 0.97, h), 0.03, STEEL2, 4); }
        bar(K, p(0, s, -0.3), p(1, s, H), 0.16, STEEL, 4); bar(K, p(P, s, -0.3), p(P - 1, s, H), 0.16, STEEL, 4); for (let i = 1; i < P; i++) bar(K, p(i, s, -0.3), p(i, s, H), i % 2 ? 0.1 : 0.12, STEEL, 4);
        for (let i = 1; i < P - 1; i++) { if (i < P / 2) bar(K, p(i, s, H), p(i + 1, s, -0.3), 0.07, STEEL2, 4); else bar(K, p(i, s, -0.3), p(i + 1, s, H), 0.07, STEEL2, 4); }
        for (let i = 0; i <= P; i++) { const g = p(i, s, -0.3); K.box(0.12, 0.5, 0.6, g[0], g[1] + 0.05, g[2], RUST, yaw); if (i > 0 && i < P) { const h = p(i, s, H); K.box(0.12, 0.45, 0.6, h[0], h[1] - 0.05, h[2], STEEL2, yaw); } }
        const m = (m0 + m1) / 2, [x, , z] = at(m, s * (hw + 0.05), 0, 0); t.colliders.push({ cx: x - t.E0, cz: z + t.N0, hx: 0.14, hz: (m1 - m0) / 2 + 0.35, cos: Math.cos(yaw), sin: Math.sin(yaw), angle: yaw, h: Math.max(B(0), B(P)) + H, kind: 'building', minX: Infinity, maxX: 0, minZ: 0, maxZ: 0, _q: 0 });
      }
      for (let i = 0; i <= P; i++) bar(K, p(i, -1, -0.45), p(i, 1, -0.45), 0.13, STEEL2, 4); for (let i = 1; i < P; i++) { bar(K, p(i, -1, H), p(i, 1, H), 0.09, STEEL, 4); if (i < P - 1) { bar(K, p(i, -1, H), p(i + 1, 1, H), 0.05, STEEL2, 4); bar(K, p(i, 1, H), p(i + 1, -1, H), 0.05, STEEL2, 4); } }
      for (const i of [1, P - 1]) { bar(K, p(i, -1, H - 0.75), p(i, 1, H - 0.75), 0.07, STEEL, 4); for (let j = 0; j < 6; j++) { const u = -1 + j / 3, v = u + 1 / 3; bar(K, p(i, u, H - (j % 2 ? 0 : 0.75)), p(i, v, H - (j % 2 ? 0.75 : 0)), 0.035, STEEL2, 4); } }
    }
    // the piers between them, of dressed stone, pointed against the stream; the abutments
    for (let k = 0; k <= N; k++) { const m = Math.min(L - 0.4, Math.max(0.4, L * k / N)), e = a + ue * m, n = b + un * m, bed = Math.min(t.heightAt(e, n), t.canalBedAt(e, n) > -1e8 ? t.canalBedAt(e, n) : 1e9) - 1.2, top = Y[k * P] - 0.62; if (top - bed < 0.8) continue; const w = hw * 2 + 0.9; K.box(w, top - bed, 1.7, -e, (top + bed) / 2, n, STONE, yaw); K.box(w + 0.5, 0.35, 2.2, -e, top - 0.15, n, CAP, yaw); if (k && k < N) for (const s of [-1, 1]) K.cyl(0.85, 0.95, top - bed - 0.2, -(e - un * s * w / 2), (top + bed) / 2 - 0.1, n + ue * s * w / 2, STONE, 8); }
    // its name over the way in, at either end
    if (t.sta) for (const [m, i, f] of [[0.35 + L / N / P, 1, 1], [L - 0.35 - L / N / P, N * P - 1, -1]]) { const [x, , z] = at(m, 0, 0, 0); K.box(3.7, 0.86, 0.06, x, Y[i] + H + 0.55, z, 0x3c4346, yaw); t.sta.signs.push([x + ue * f * 0.05, Y[i] + H + 0.55, z - un * f * 0.05, 3.5, 0.74, 1, null, [q.ml, q.en], ['#20403a', '#f4f1e4', '#d8c98a'], yaw + (f > 0 ? Math.PI : 0)]); t.sta.signs[t.sta.signs.length - 1].m = new THREE.Matrix4(); }
  }
  const o = new THREE.Mesh(together(K.L), mat); o.name = 'trusses'; o.castShadow = !!shadows; o.receiveShadow = true; return [o];
}
