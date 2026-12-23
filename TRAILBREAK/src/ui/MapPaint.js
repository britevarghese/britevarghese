// Painting the maps' pictures in the game's idle time (ui/HUD.js drawRegion, paintFar): what keeps a turn of it short;
// and a map's sketch, for as long as the map itself is still being built.
import { vnoise } from '../world/Noise.js';
import { landform } from '../world/WorldGen.js';

/** A turn's length (ms), and how often the clock is looked at: every SLICE + 1 pixels (a mask). */
export const SLICE_MS = 6, SLICE = 15;

/**
 * A picture's ground heights, each worked out once: fn(i, j), the height at pixel (i, j)'s middle, kept for the
 * pixels i0 .. i0 + w - 1 by j0 .. j0 + h - 1 and the ring of one pixel round them. A pixel's slope is the difference
 * of its neighbours' heights, which are those pixels' own: asked for afresh, every height was worked out three to five
 * times over, and the ground's height (the far land's above all: every map's landform, blended) is the dearest thing
 * the painting does.
 */
export function heightGrid(i0, j0, w, h, fn) {
  const W = w + 2, G = new Float64Array(W * (h + 2)).fill(NaN);
  return (i, j) => {
    const k = (j - j0 + 1) * W + (i - i0 + 1);
    let v = G[k];
    if (v !== v) v = G[k] = fn(i, j);
    return v;
  };
}

/**
 * A map not built yet, as a picture: the lie of its land (its landform, known before the map is), hill-shaded, in the far
 * land's colours or the map's own (map.farLand), its woods in broad tracts, its sea. A generator, a few pixels a step
 * (SLICE + 1); returns { data: RGBA bytes, n: pixels a side }. half: the map's (m); tones: the far land's colours (linear)
 * and snow line (render/WorldView.js terrain.tones).
 */
export function* sketchMap(map, half, tones, step = 16) {
  const n = Math.round(2 * half / step), data = new Uint8ClampedArray(n * n * 4), at = (i) => (i + 0.5) * step - half;
  const L = landform(map), H = heightGrid(0, 0, n, n, (i, j) => L.farHeight(at(i), at(j))), d = map.farWoods ?? 0.65, sea = !!map.sea, snowAt = map.snowLine ?? tones.snowLine + 40;
  const clamp1 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v), land = map.farLand || tones.grass, out = [0, 0, 0];
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = at(i), z = at(j), h = H(i, j), nx = -(H(i + 1, j) - H(i - 1, j)) / (2 * step), nz = -(H(i, j + 1) - H(i, j - 1)) / (2 * step), slope = Math.hypot(nx, nz);
      // (the woods, the cliffs and the snow as the far land has them: render/Terrain.js farCover, colorAt; but hardly
      // a wood on a map with next to none, a desert's or a moor's)
      const t = clamp1((vnoise(x / 400, z / 400, 905) * 0.7 + vnoise(x / 110, z / 110, 906) * 0.3 - 0.65 + 0.5 * d) / 0.2);
      const wood = t * t * (3 - 2 * t) * (1 - clamp1((slope - 1.1) * 2.5)) * (1 - clamp1((h - snowAt + 220) / 200)) * Math.min(1, d / 0.3);
      const rock = clamp1((slope - 1.15) * 2.5), snow = clamp1((h - snowAt) / 25);
      const shade = Math.max(0.35, Math.min(1.35, 0.92 + (nx * -0.6 + nz * -0.5) * 1.2)), o = (j * n + i) * 4;
      for (let c = 0; c < 3; c++) {
        let v = land[c];
        v += (tones.forest[c] - v) * wood; v += (tones.rock[c] - v) * rock; v += (tones.snow[c] - v) * snow;
        out[c] = Math.sqrt(v) * shade;
      }
      if (sea && h < (map.sea.level ?? 0)) { out[0] = 0.22; out[1] = 0.42; out[2] = 0.5; }
      data[o] = out[0] * 255; data[o + 1] = out[1] * 255; data[o + 2] = out[2] * 255; data[o + 3] = 255;
      if ((i & SLICE) === SLICE) yield;
    }
  }
  return { data, n };
}

// A tree on a map's picture: dark green, half see-through (as 'rgba(42, 66, 32, 0.5)' over the ground).
const TREE = [42, 66, 32], TREE_ALPHA = 0.5;

/**
 * A tree mixed into a picture's pixels (data: RGBA bytes, w by h): a disc of radius r pixels at (cx, cy), pixels'
 * middles on the half, as a canvas draws one. A tree is smaller than a pixel on these pictures (8 m a pixel), so the
 * disc is its area shared among the four pixels round its middle, by how near each is: what an anti-aliased disc
 * that size comes to. A bigger one (r over a pixel) covers the pixels within r of it.
 */
export function splatTree(data, w, h, cx, cy, r) {
  if (r > 1) {
    const i0 = Math.max(0, Math.floor(cx - r)), i1 = Math.min(w - 1, Math.ceil(cx + r)), j0 = Math.max(0, Math.floor(cy - r)), j1 = Math.min(h - 1, Math.ceil(cy + r));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        // (the edge softened over a pixel)
        const a = Math.min(1, Math.max(0, r + 0.5 - Math.hypot(i + 0.5 - cx, j + 0.5 - cy)));
        if (a > 0) mix(data, (j * w + i) * 4, TREE_ALPHA * a);
      }
    }
    return;
  }
  // its area (of a pixel's), shared out bilinearly round its middle
  const area = Math.PI * r * r, fx = cx - 0.5, fy = cy - 0.5, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j;
  for (let dj = 0; dj < 2; dj++) {
    for (let di = 0; di < 2; di++) {
      const a = (di ? u : 1 - u) * (dj ? v : 1 - v) * area, pi = i + di, pj = j + dj;
      if (a > 0.004 && pi >= 0 && pj >= 0 && pi < w && pj < h) mix(data, (pj * w + pi) * 4, TREE_ALPHA * a);
    }
  }
}

function mix(data, o, a) {
  if (a > 1) a = 1;
  data[o] += (TREE[0] - data[o]) * a; data[o + 1] += (TREE[1] - data[o + 1]) * a; data[o + 2] += (TREE[2] - data[o + 2]) * a;
}
