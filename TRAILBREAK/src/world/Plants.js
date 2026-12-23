// Where the undergrowth grows (render/Undergrowth.js draws it): bushes and ferns under the trees and by the tracks,
// heather on the open moor, reeds in still shallows, 8 m of ground at a time. map.under says how thick each is on a map:
// { bush, fern, reed, heather: 0 to 1, tall: how much bigger its bushes are }.
import { vnoise } from './Noise.js';

export const CHUNK = 8, SPACING = 1.15, PER = 11;              // m; the grid they are scattered from; numbers a plant
export const KINDS = ['bush', 'thicket', 'fern', 'reed'];
/** How near a track's middle line (m) one may stand: a truck's width and the lean of it. */
export const CLEAR = 2.5;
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
      if (deep > -0.16 && deep < 0.55 && off > 3) {
        const bed = vnoise(x / 11, z / 11, 611) + 0.35 * (vnoise(x / 3.1, z / 3.1, 612) - 0.5), edge = 1 - smooth(0.12, 0.5, deep);
        if (roll < D.reed * smooth(0.5, 0.72, bed) * (0.25 + 0.75 * edge)) put(3, (1.15 + 0.85 * size) * (0.75 + 0.25 * edge), 0.95 + 0.5 * size, 0.06, [0.82, 0.84, 0.8]);
      }
      if (deep > -0.05) continue;
    }
    if (L !== I.grass && L !== I.forest) continue;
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
    const drift = vnoise(x / 8.5, z / 8.5, 631) + 0.4 * (vnoise(x / 2.7, z / 2.7, 632) - 0.5), clump = vnoise(x / 6.5, z / 6.5, 641) + 0.35 * (vnoise(x / 2.3, z / 2.3, 642) - 0.5);
    if (D.fern && roll < D.fern * smooth(0.48, 0.68, drift) * smooth(0.1, 0.6, shade)) { put(2, 0.42 + 0.42 * size, 0.85 + 0.55 * size, 0.03, [damp[0] * 0.62, damp[1] * 0.68, damp[2] * 0.58]); continue; }
    if (D.bush && roll < D.bush * (smooth(0.5, 0.74, clump) * (0.28 + 0.72 * shade) + 0.05 * shade)) {
      const upright = hash(gi, gk, 9) < 0.42;
      put(upright ? 1 : 0, (upright ? 1.0 + 0.95 * size : 0.55 + 0.65 * size) * (D.tall || 1), (upright ? 0.95 + 0.5 * size : 0.95 + 0.7 * size) * (D.tall || 1), 0.05, [damp[0] * 0.76, damp[1] * 0.8, damp[2] * 0.7]);
    }
  }
  return new Float32Array(out);
}
