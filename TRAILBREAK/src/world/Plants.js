// Where the undergrowth grows (render/Undergrowth.js draws it): bushes and ferns under the trees and by the tracks,
// heather on the open moor, reeds in still shallows, 8 m of ground at a time. map.under says how thick each is on a map:
// { bush, fern, reed, heather: 0 to 1, tall: how much bigger its bushes are }; and a rainforest's own: broad (plants of
// few great leaves), palm (young ones, without a trunk yet), brom (red-hearted rosettes) and vine (what hangs out of its big trees).
import { vnoise } from './Noise.js';

export const CHUNK = 8, SPACING = 1.15, PER = 11;              // m; the grid they are scattered from; numbers a plant
export const KINDS = ['bush', 'thicket', 'fern', 'reed', 'broad', 'palm', 'brom', 'vine'];
/** How near a track's middle line (m) one may stand: a truck's width and the lean of it. */
export const CLEAR = 2.5;
/** How high (m) over the ground what hangs over a track ends at the lowest, and the kinds of tree (world/maps/country.js TROPIC) anything hangs from. */
export const OVER = 5.4, HUNG = new Set([1, 2]);
const hash = (x, z, s) => { const h = Math.sin(x * 113.5 + z * 271.9 + s * 61.3) * 43758.5453; return h - Math.floor(h); };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * One chunk's plants, PER numbers each: kind (KINDS), x, y, z, turn, height, width, its turn to go (0 to 1), colour r, g,
 * b. world: a map's (world/World.js); terrain: its ground as drawn (render/Terrain.js: splat, cellAt, layerIndex, tintAt,
 * and can, how thick the trees stand).
 */
export function plantsIn(cx, cz, world, terrain, under) {
  const D = under, w = world, T = terrain, out = [], tint = [0, 0, 0], n = Math.round(CHUNK / SPACING), I = T.layerIndex;
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) {
    const gi = i + cx * n, gk = k + cz * n, x = cx * CHUNK + (i + hash(gi, gk, 1)) * SPACING, z = cz * CHUNK + (k + hash(gi, gk, 2)) * SPACING;
    if (Math.abs(x) > w.half - 1 || Math.abs(z) > w.half - 1) continue;
    const roll = hash(gi, gk, 3), size = hash(gi, gk, 4), L = T.splat[T.cellAt(x, z)], wl = w.water(x, z), hit = w.worn?.nearest(x, z), off = hit ? hit.d : 99;
    if (off < CLEAR) continue;
    const put = (kind, h, wide, sink, c) => {
      const y = w.terrain(x, z), v = 0.82 + 0.36 * hash(gi, gk, 7), warm = 0.94 + 0.14 * hash(gi, gk, 8);
      out.push(kind, x, y - sink, z, hash(gi, gk, 5) * 6.283, h, wide, hash(gi, gk, 6), c[0] * v * warm, c[1] * v, c[2] * v * (2 - warm));
    };
    // reeds: from just up the bank out to half a metre deep, where the water stands or barely moves; in beds
    if (D.reed && wl > -1e8) {
      const deep = wl - w.terrain(x, z);
      if (deep > -0.16 && deep < 0.55 && off > 3 && !w.map?.cascades?.some((c) => Math.hypot(c.at[0] + 9 * c.way[0] - x, c.at[1] + 9 * c.way[1] - z) < 15)) {
        const bed = vnoise(x / 11, z / 11, 611) + 0.35 * (vnoise(x / 3.1, z / 3.1, 612) - 0.5), edge = 1 - smooth(0.12, 0.5, deep);
        if (roll < D.reed * smooth(0.5, 0.72, bed) * (0.25 + 0.75 * edge)) put(3, (1.15 + 0.85 * size) * (0.75 + 0.25 * edge), 0.95 + 0.5 * size, 0.06, [0.82, 0.84, 0.8]);
      }
      if (deep > -0.05) continue;
    }
    // (a rainforest's own stand on its bare earth as well, where no wheel goes)
    const lush = D.broad && L === I.dirt && off > 3.5 && T.can(x, z) > 0.3;
    if (L !== I.grass && L !== I.forest && !lush) continue;
    const y = w.terrain(x, z), slope = Math.hypot(w.terrain(x + 0.7, z) - y, w.terrain(x, z + 0.7) - y) / 0.7;
    if (slope > 1.1) continue;
    T.tintAt(I.grass, x, z, y, 0, tint);
    const damp = [0.55 + 0.45 * tint[0], 0.55 + 0.45 * tint[1], 0.55 + 0.45 * tint[2]];
    // heather and bilberry on the open moor: low dark cushions, in sweeps
    if (D.heather) {
      const sweep = vnoise(x / 19, z / 19, 621) + 0.3 * (vnoise(x / 5, z / 5, 622) - 0.5);
      if (roll < D.heather * smooth(0.42, 0.66, sweep)) { put(0, 0.26 + 0.22 * size, 0.62 + 0.4 * size, 0.05, hash(gi, gk, 9) < 0.45 ? [0.8, 0.46, 0.56] : [0.62, 0.5, 0.44]); continue; }
    }
    // under the trees and at the woods' edge: ferns in drifts, bushes in clumps, thicker by a track where the light is
    const wood = Math.min(1, T.can(x, z)), near = smooth(26, 5, off), shade = Math.max(wood, 0.45 * near);
    if (D.broad) {
      const at = vnoise(x / 7.5, z / 7.5, 651) + 0.4 * (vnoise(x / 2.5, z / 2.5, 652) - 0.5), r2 = hash(gi, gk, 10), low = off < 5.5 ? 0.72 : 1;
      if (off > 3.6 && r2 < D.palm * 0.05 * smooth(0.1, 0.5, shade)) { const h = 1.7 + 1.9 * size; put(5, h * low, h * low * (0.85 + 0.3 * hash(gi, gk, 9)), 0.05, [0.78, 0.84, 0.72]); continue; }
      if (r2 > 1 - D.brom * 0.02 * smooth(0.15, 0.5, shade)) { put(6, 0.36 + 0.24 * size, 0.62 + 0.4 * size, 0.02, [0.9, 0.9, 0.9]); continue; }
      if (hash(gi, gk, 11) < D.broad * 0.26 * smooth(0.4, 0.66, at) * smooth(0.06, 0.45, shade)) { const h = (0.7 + 1.1 * size) * low; put(4, h, h * (0.95 + 0.35 * hash(gi, gk, 9)), 0.04, [0.74, 0.82, 0.66]); continue; }
      if (lush) continue;
    }
    const drift = vnoise(x / 8.5, z / 8.5, 631) + 0.4 * (vnoise(x / 2.7, z / 2.7, 632) - 0.5), clump = vnoise(x / 6.5, z / 6.5, 641) + 0.35 * (vnoise(x / 2.3, z / 2.3, 642) - 0.5);
    if (D.fern && roll < D.fern * smooth(0.48, 0.68, drift) * smooth(0.1, 0.6, shade)) { put(2, 0.42 + 0.42 * size, 0.85 + 0.55 * size, 0.03, [damp[0] * 0.62, damp[1] * 0.68, damp[2] * 0.58]); continue; }
    if (D.bush && roll < D.bush * (smooth(0.5, 0.74, clump) * (0.28 + 0.72 * shade) + 0.05 * shade)) {
      const upright = hash(gi, gk, 9) < 0.42;
      put(upright ? 1 : 0, (upright ? 1.0 + 0.95 * size : 0.55 + 0.65 * size) * (D.tall || 1), (upright ? 0.95 + 0.5 * size : 0.95 + 0.7 * size) * (D.tall || 1), 0.05, [damp[0] * 0.76, damp[1] * 0.8, damp[2] * 0.7]);
    }
  }
  // what hangs: from the boughs of each big tree that stands in this square, some way out from its trunk, to near the ground or as high as it broke off
  if (D.vine && w.treesNear) for (const t of w.treesNear((cx + 0.5) * CHUNK, (cz + 0.5) * CHUNK, CHUNK * 0.72, [])) {
    if (!t.tree || Math.floor(t.x / CHUNK) !== cx || Math.floor(t.z / CHUNK) !== cz) continue; const tall = w.trees.h[t.i], id = t.i;
    if (!HUNG.has(w.trees.type[id]) || tall < 9) continue; const many = Math.round(D.vine * (5 + 11 * hash(id, 3, 21)));
    for (let k = 0; k < many; k++) {
      const a = 6.283 * hash(id, k, 22), giant = w.trees.type[id] === 1, r = tall * (0.05 + (giant ? 0.17 : 0.25) * hash(id, k, 23)), x = t.x + Math.cos(a) * r, z = t.z + Math.sin(a) * r; if (Math.abs(x) > w.half - 1 || Math.abs(z) > w.half - 1) continue;
      const y = w.terrain(x, z), top = t.y + tall * ((giant ? 0.6 : 0.42) + 0.13 * hash(id, k, 24)), hit = w.worn?.nearest(x, z), low = hit && hit.d < 4.2 ? OVER : 0.25 + 3 * hash(id, k, 25) ** 2, long = Math.min(top - Math.max(y, w.water(x, z)) - low, 3.5 + 11 * hash(id, k, 26));
      if (long < 1.6) continue; const v = 0.75 + 0.35 * hash(id, k, 27); out.push(7, x, top, z, 6.283 * hash(id, k, 28), long, 0.7 + 0.8 * hash(id, k, 29), hash(id, k, 30), 0.72 * v, 0.8 * v, 0.66 * v);
    }
  }
  return new Float32Array(out);
}
