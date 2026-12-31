// A vehicle's shape as the graphics card likes it. Put together from its parts it had every corner of every triangle to itself, in floats: 52 bytes three times a triangle, 40 MB for one car's full model, all handed
// over in the picture it first came near. Corners that are the same are kept once (an index says who uses them: the card works each out once, too), and what needn't be a float is a byte or two: a fifth to a tenth of it.
import * as THREE from 'three';
const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v), f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer);
/** geo: one with a corner of its own for each corner of each triangle; -> the same shape, packed and indexed. A generator: it stops for breath every few milliseconds */
export function* pack(geo) {
  const A = geo.attributes, P = A.position.array, n = A.position.count; if (geo.index || n < 3) return geo; const N = A.normal?.array, ni = A.normal?.itemSize, nf = N instanceof Float32Array, U = A.uv?.array, others = Object.keys(A).filter((k) => !['position', 'normal', 'uv'].includes(k));
  // (whatever isn't a plain float list between nought and one stays as it is)
  let uvOne = !!U; if (U) for (let i = 0; i < U.length; i++) if (!(U[i] >= 0 && U[i] <= 1)) { uvOne = false; break; } yield;
  const O = others.map((k) => { const a = A[k], F = a.array instanceof Float32Array; let one = F && a.itemSize <= 4; if (one) for (let i = 0; i < a.array.length; i++) if (!(a.array[i] >= 0 && a.array[i] <= 1.0001)) { one = false; break; } return { k, a, one, sz: a.itemSize }; }); yield; if (O.some((o) => !o.one && !(o.a.array instanceof Uint8Array && o.sz === 4))) return geo;
  // each corner as whole numbers
  const W = 3 + (N ? 1 : 0) + (U ? (uvOne ? 1 : 2) : 0) + O.length, K = new Uint32Array(n * W); for (let i = 0; i < n; i++) {
    let o = i * W; for (let j = 0; j < 3; j++) { f32[0] = P[i * 3 + j] + 0; K[o++] = u32[0]; }
    if (N) { const b = i * ni, x = nf ? Math.round(N[b] * 127) : N[b], y = nf ? Math.round(N[b + 1] * 127) : N[b + 1], z = nf ? Math.round(N[b + 2] * 127) : N[b + 2]; K[o++] = ((x & 255) | (y & 255) << 8 | (z & 255) << 16) >>> 0; }
    if (U) { if (uvOne) K[o++] = (Math.round(U[i * 2] * 65535) | Math.round(U[i * 2 + 1] * 65535) << 16) >>> 0; else { f32[0] = U[i * 2]; K[o++] = u32[0]; f32[0] = U[i * 2 + 1]; K[o++] = u32[0]; } }
    for (let q = 0; q < O.length; q++) { const { a, one, sz } = O[q], b = i * sz, B = a.array; let v = 0; if (one) { for (let j = 0; j < 4; j++) v |= (j < sz ? Math.round(clamp(B[b + j]) * 255) : 255) << (j * 8); } else v = B[b] | B[b + 1] << 8 | B[b + 2] << 16 | B[b + 3] << 24; K[o++] = v >>> 0; }
    if ((i & 8191) === 8191) yield;
  }
  let cap = 1; while (cap < n * 2) cap <<= 1; const T = new Int32Array(cap).fill(-1), first = new Uint32Array(n), I = new Uint32Array(n); let m = 0;
  for (let i = 0; i < n; i++) { const o = i * W; let h = 0x811c9dc5; for (let j = 0; j < W; j++) { h = Math.imul(h ^ K[o + j], 0x01000193); h ^= h >>> 15; } let s = h & (cap - 1); for (;;) { const e = T[s]; if (e < 0) { T[s] = m; first[m] = i; I[i] = m++; break; } const f = first[e] * W; let same = true; for (let j = 0; j < W; j++) if (K[f + j] !== K[o + j]) { same = false; break; } if (same) { I[i] = e; break; } s = (s + 1) & (cap - 1); } if ((i & 8191) === 8191) yield; }
  // (nothing shared: an index would only be more)
  const g = new THREE.BufferGeometry(), pos = new Float32Array(m * 3), nor = N && new Int8Array(m * 4), uv = U && (uvOne ? new Uint16Array(m * 2) : new Float32Array(m * 2)), B = O.map(() => new Uint8Array(m * 4)); for (let i = 0; i < m; i++) {
    const s = first[i]; let o = s * W; pos[i * 3] = P[s * 3]; pos[i * 3 + 1] = P[s * 3 + 1]; pos[i * 3 + 2] = P[s * 3 + 2]; o += 3; if (N) { const v = K[o++]; nor[i * 4] = v & 255; nor[i * 4 + 1] = v >>> 8 & 255; nor[i * 4 + 2] = v >>> 16 & 255; }
    if (U) { if (uvOne) { const v = K[o++]; uv[i * 2] = v & 65535; uv[i * 2 + 1] = v >>> 16; } else { uv[i * 2] = U[s * 2]; uv[i * 2 + 1] = U[s * 2 + 1]; o += 2; } } for (let q = 0; q < O.length; q++) { const v = K[o++]; B[q][i * 4] = v & 255; B[q][i * 4 + 1] = v >>> 8 & 255; B[q][i * 4 + 2] = v >>> 16 & 255; B[q][i * 4 + 3] = v >>> 24; } if ((i & 16383) === 16383) yield;
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); if (N) g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); if (U) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, uvOne)); O.forEach(({ k }, q) => g.setAttribute(k, new THREE.BufferAttribute(B[q], 4, true)));
  g.setIndex(new THREE.BufferAttribute(m < 65536 ? new Uint16Array(I) : I, 1)); if (geo.boundingSphere) g.boundingSphere = geo.boundingSphere; return g;
}
