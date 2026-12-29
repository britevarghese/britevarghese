// Where the granite boulders lie, and how high each stands at any place: for the ground a tyre meets (Patch.js) and for what is seen of them (Flora.js) alike.
import { vn } from './Patch.js';
import { rockTop, ROCK_SHAPES } from './phys/RockShapes.js';

export const SQ = 8;   // m: the squares they're placed by
const hash = (i, j, k) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k + 7, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }, ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** The boulders of the square (i, k), 8 m a side: [x, z, half its width, half its height, half its depth, turn, shape, its middle over the ground]; null: the ground there isn't known yet. */
export function rocksOf(P, i, k, o = {}) {
  const out = [], n = 3; for (let q = 0; q < n; q++) {
    const x = (i + hash(i, k, q * 9 + 1)) * SQ, z = (k + hash(i, k, q * 9 + 2)) * SQ; if (!P.kind(x, z, o)) return null; if (o.free < 0.92 || o.track > 0 || o.sand > 0.3) continue;
    const bed = ss(0.5, 0.75, vn(x / 23, z / 23, 71)), p = (0.05 + 0.3 * o.litter + 0.9 * o.rock + 0.06 * o.grass) * (0.12 + bed); if (hash(i, k, q * 9 + 3) > p) continue;
    const s = 0.28 + 0.85 * hash(i, k, q * 9 + 4) ** 2.2, w = s * (0.85 + 0.5 * hash(i, k, q * 9 + 5)), h = s * (0.55 + 0.3 * hash(i, k, q * 9 + 6)); out.push([x, z, w, h, s, hash(i, k, q * 9 + 7) * 6.283, Math.floor(hash(i, k, q * 9 + 8) * ROCK_SHAPES), h * 0.12]);
  } return out;
}
/** How high the top of one of them is at (x, z), y the ground under its middle; -Infinity off it. */
export function topOf(r, x, z, y) { const c = Math.cos(r[5]), s = Math.sin(r[5]), dx = x - r[0], dz = z - r[1], u = (dx * c - dz * s) / r[2], v = (dx * s + dz * c) / r[4]; if (u * u + v * v >= 1) return -Infinity; const t = rockTop(r[6], u, v); return t <= -1 ? -Infinity : y + r[7] + t * r[3]; }

