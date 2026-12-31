// Rounder cars ('high' graphics and up): a model of few triangles shows its corners, along the roof, round a wheel arch, on a rim. Its surface's own lean, kept at each corner, tells how it curves
// between them (Boubekeur and Alexa 2008, "Phong tessellation"): each triangle is split in four, and each new point set where the planes at the two ends of its edge would have it.
// Panels stay whole: an edge two of them share gets one point, whichever way each of them leans there, and a sharp fold (the surface leaning two ways at one corner) stays sharp.
import * as THREE from 'three';
import { atLeast } from '../game/Quality.js';

/** Told by the graphics level (renderer and pages): how many triangles a car may come to. A car already of that many is left as it is. */
export const ROUND = { most: 0, set(q) { this.most = q === 'max' ? 520000 : atLeast(q, 'ultra') ? 420000 : atLeast(q, 'high') ? 260000 : 0; } };
/** How often a model of n triangles is split: each time four times as many. */
export const splits = (n, most = ROUND.most) => { let k = 0; while (k < 2 && n * 4 <= most) { n *= 4; k++; } return k; };

const PULL = 0.72;                  // how far toward the curve (three quarters is the paper's)
/** How far (m) a point may be moved, by what the part is: paint and glass as their curve has it; trim, whose big flat backs lie a finger under the paint, hardly (the RX-7's bonnet lining swelled up through its bonnet, a black slab on it). */
export const swell = (material) => (/^(paint|glass|rim)/.test(material || '') ? 0.03 : 0.004);
const ONE = new THREE.Matrix4();

/** Geometry g (floats, indexed or not) with each triangle split in four along its curve. */
export const rounded = (g) => roundedAll([{ g }])[0];

/**
 * A whole car's geometries at once (parts: [{ g, M: from its own frame to the car's, most: how far a point of it may be moved, m }]): where one's edge is another's too, a pane's in its frame, both get the same new points. (Each by itself, the
 * road showed through between them in specks.) tick: called between them, where the page should go on meanwhile (a promise).
 */
export function roundedAll(parts) { const it = work(parts); let r = it.next(); while (!r.done) r = it.next(); return r.value; }
export async function roundedSlowly(parts, tick) { const it = work(parts); let r = it.next(), t = performance.now(); while (!r.done) { if (performance.now() - t > 8) { await tick(); t = performance.now(); } r = it.next(); } return r.value; }

function* work(parts) {
  // which corners lie in the same place, a tenth of a millimetre to it (a seam between two pictures, a fold, two panels' common edge), as one number each
  const seen = new Map(), shared = new Map(), sum = [], jobs = [], q = 1e4, H = 65536;
  for (const { g, M = ONE, most = 0.03 } of parts) {
    const I = g.index, P = g.attributes.position, N = g.attributes.normal; if (!N || !P.count) { jobs.push(null); continue; }
    const n = I ? I.count : P.count, V = P.count, at = I ? I.array : null, W = g.clone().applyMatrix4(M), p = W.attributes.position.array, m = W.attributes.normal.array, place = new Int32Array(V);
    for (let i = 0; i < V; i++) { const k = ((Math.round(p[i * 3] * q) + H) * 131072 + Math.round(p[i * 3 + 1] * q) + H) * 131072 + Math.round(p[i * 3 + 2] * q) + H; let w = seen.get(k); if (w === undefined) seen.set(k, (w = seen.size)); place[i] = w; }
    yield; const own = new Map(), ends = [], idx = new Uint32Array(n * 4); let made = 0; const BIG = 67108864;
    const edge = (a, b) => {
      const k = a < b ? a * V + b : b * V + a; let e = own.get(k); if (e !== undefined) return V + e; own.set(k, (e = made++));
      // (how far each end's plane lies off the edge's middle)
      const a3 = a * 3, b3 = b * 3, dx = p[b3] - p[a3], dy = p[b3 + 1] - p[a3 + 1], dz = p[b3 + 2] - p[a3 + 2], nax = m[a3], nay = m[a3 + 1], naz = m[a3 + 2], nbx = m[b3], nby = m[b3 + 1], nbz = m[b3 + 2];
      const ha = (dx * nax + dy * nay + dz * naz) / 2, hb = -(dx * nbx + dy * nby + dz * nbz) / 2, len = Math.sqrt(dx * dx + dy * dy + dz * dz);
      let ox = -(ha * nax + hb * nbx) / 2, oy = -(ha * nay + hb * nby) / 2, oz = -(ha * naz + hb * nbz) / 2; const o = Math.sqrt(ox * ox + oy * oy + oz * oz), k2 = nax * nbx + nay * nby + naz * nbz < 0.35 || !(o > 0) ? 0 : PULL * Math.min(1, Math.min(0.16 * len, most / PULL) / o);
      const A = place[a], B = place[b], w = A < B ? A * BIG + B : B * BIG + A; let s = shared.get(w); if (s === undefined) { shared.set(w, (s = sum.length / 4)); sum.push(0, 0, 0, 0); } s *= 4; sum[s] += ox * k2; sum[s + 1] += oy * k2; sum[s + 2] += oz * k2; sum[s + 3]++; ends.push(a, b, s); return V + e;
    };
    for (let t = 0; t < n; t += 3) { const a = at ? at[t] : t, b = at ? at[t + 1] : t + 1, c = at ? at[t + 2] : t + 2, x = edge(a, b), y = edge(b, c), z = edge(c, a), i = t * 4; idx[i] = a; idx[i + 1] = x; idx[i + 2] = z; idx[i + 3] = x; idx[i + 4] = b; idx[i + 5] = y; idx[i + 6] = z; idx[i + 7] = y; idx[i + 8] = c; idx[i + 9] = x; idx[i + 10] = y; idx[i + 11] = z; if (t % 30000 === 29997) yield; }
    jobs.push({ g, M, V, ends, idx, made }); yield;
  }
  const out = [];
  for (let j = 0; j < jobs.length; j++) {
    const J = jobs[j]; if (!J) { out.push(parts[j].g); continue; } const { g, M, V, ends, idx, made } = J, all = V + made, r = new THREE.BufferGeometry(), B = new THREE.Matrix3().setFromMatrix4(M).invert().elements;
    for (const [name, A] of Object.entries(g.attributes)) {
      const k = A.itemSize, src = A.array, o = new Float32Array(all * k); o.set(src.subarray(0, V * k)); for (let e = 0; e < made; e++) { const a = ends[e * 3] * k, b = ends[e * 3 + 1] * k, w = (V + e) * k; for (let c = 0; c < k; c++) o[w + c] = (src[a + c] + src[b + c]) / 2; }
      if (name === 'position') for (let e = 0; e < made; e++) { const s = ends[e * 3 + 2], w = (V + e) * 3, c = sum[s + 3], x = sum[s] / c, y = sum[s + 1] / c, z = sum[s + 2] / c; o[w] += B[0] * x + B[3] * y + B[6] * z; o[w + 1] += B[1] * x + B[4] * y + B[7] * z; o[w + 2] += B[2] * x + B[5] * y + B[8] * z; }
      if (name === 'normal') for (let e = 0; e < made; e++) { const w = (V + e) * 3, l = Math.hypot(o[w], o[w + 1], o[w + 2]); if (l > 1e-4) { o[w] /= l; o[w + 1] /= l; o[w + 2] /= l; } else for (let c = 0; c < 3; c++) o[w + c] = src[ends[e * 3] * 3 + c]; }
      r.setAttribute(name, new THREE.BufferAttribute(o, k));
    }
    r.setIndex(new THREE.BufferAttribute(all > 65535 ? idx : new Uint16Array(idx), 1)); r.userData = { ...g.userData }; out.push(r); yield;
  }
  return out;
}
