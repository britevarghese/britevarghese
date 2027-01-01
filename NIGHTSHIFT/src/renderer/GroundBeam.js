// The light a car throws on the road, where it has no real lamps of its own (traffic, rivals, other players): a layer
// lying on it, glowing. A flat one lay over a sloping road and sank under it where the road rose, its light ending
// there in a straight, hard edge right across the street. It lies on the road's own heights, a few rows of them.

// Where the picture is kept in full range before it's shown (there is a post chain), it lights what it lies on: so many times
// brighter than the night has it, dark tarmac still dark, the lines on it shining. Laid over it as a colour of its own,
// tarmac, paint and grass alike went one flat beige, and with a car or two close behind one's own stood in a fog of it.
// Without the chain there is no range for that: the plain layer, thinner.
import * as THREE from 'three';
// What a car's dipped lamps throw on the road, seen from above: x across it (0 to 1), t from the lamps on ahead (0 to 1): a fan opening from the car's width,
// strongest a few metres on and thinning out, in two beams where they leave it (Textures.roadBeam is this as a picture)
const ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, bell = (q, s) => Math.exp(-(q * q) / (s * s) * 2);
export function beamAt(x, t) {
  const u = x * 2 - 1, wide = 0.2 + 0.62 * t ** 0.75, two = 1 - ss(0.04, 0.3, t);
  const side = bell(u, wide) * (1 - two) + (bell(u - 0.13, wide * 0.72 + 0.06) + bell(u + 0.13, wide * 0.72 + 0.06)) * 0.66 * two;
  return 0.92 * side * ss(0, 0.16, t) * (1 - ss(0.12, 1, t)) ** 1.2 * (1 - ss(0.75, 1, Math.abs(u)));
}
export const roadLight = { hdr: false, gain: 11 };
export function lightRoad(m) {
  if (m.userData.hdr === roadLight.hdr) return; const hdr = m.userData.hdr = roadLight.hdr, C = (m.userData.lamp ||= m.color.clone());
  m.blending = hdr ? THREE.CustomBlending : THREE.AdditiveBlending; m.blendEquation = THREE.AddEquation; m.blendSrc = THREE.DstColorFactor; m.blendDst = THREE.OneFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor;
  m.premultipliedAlpha = hdr; m.color.copy(C).multiplyScalar(hdr ? roadLight.gain : 0.6); m.needsUpdate = true;
}

// Everybody's beams of this picture and of the one before (x, z, sin, cos, where it begins ahead, how long, half its width, how strong). Two lights on one piece of
// road add up; the layers multiply what they lie on, one after the other, and in a queue at night the road, and whatever was seen through them, went five times brighter with each
// car: the earth beside it bright yellow, a car behind it white. So each gives its share of what they make together, row by row.
const N = 160, W = 8, LIT = { a: new Float32Array(N * W), n: 0, b: new Float32Array(N * W), m: 0 };
export function beamsTurn() { const a = LIT.a; LIT.a = LIT.b; LIT.b = a; LIT.m = LIT.n; LIT.n = 0; }   // (once a picture)
const strong = (m) => (roadLight.hdr ? roadLight.gain * m.opacity : 0);
// r: a beam's own record (beamRows'), the rows' shares in r.k (0 where the ground has dropped away under it: the light ends there, and doesn't hang in the air); one row a call
export function beamShare(r, n, z0, dz, x, z, sn, cs, half, mat) {
  const g = strong(mat), len = dz * (n - 1); if (LIT.n < N) { const q = LIT.n++ * W, A = LIT.a; A[q] = x; A[q + 1] = z; A[q + 2] = sn; A[q + 3] = cs; A[q + 4] = z0; A[q + 5] = len; A[q + 6] = half; A[q + 7] = g; }
  const fresh = !r.k; r.k ||= new Float32Array(n).fill(1); if (!r.s) { r.s = new Float32Array(n).fill(1); r.j = 0; } if (!(g > 0)) { for (let k = 0; k < n; k++) r.k[k] = k < (r.end ?? n) ? 1 : 0; return r.k; }
  const B = LIT.b; r.j = (r.j + 1) % n;
  for (let j = fresh ? 1 : r.j, e = fresh ? n - 1 : r.j + 1; j < e; j++) {
    if (j === 0 || j === n - 1) continue; const d = z0 + j * dz, px = x + sn * d, pz = z + cs * d, own = g * beamAt(0.5, j / (n - 1)); let all = own;
    for (let i = 0; i < LIT.m; i++) {
      const q = i * W, dx = px - B[q], dz2 = pz - B[q + 1]; if (Math.abs(dx) > 40 || Math.abs(dz2) > 40) continue; const S = B[q + 2], C = B[q + 3], on = dx * S + dz2 * C - B[q + 4]; if (on <= 0 || on >= B[q + 5]) continue;
      const u = (dx * C - dz2 * S) / B[q + 6]; if (u <= -1 || u >= 1 || Math.abs(B[q] - x) + Math.abs(B[q + 1] - z) < 0.6) continue; all += B[q + 7] * beamAt(0.5 + u / 2, on / B[q + 5]);
    }
    r.s[j] = own < 0.02 ? Math.log(1 + all) / Math.max(all, 1e-3) : all > own + 1e-3 ? ((1 + all) ** (own / all) - 1) / own : 1;
  }
  r.s[0] = r.s[1]; r.s[n - 1] = r.s[n - 2]; for (let k = 0; k < n; k++) r.k[k] = k < (r.end ?? n) ? r.s[k] : 0; return r.k;
}

// Heights of a beam's n rows, from z0 ahead of a car at (x, y, z) facing (sn, cs) and dz apart, above y. One row looked
// up a call, in turn (all of them for a car not seen before, or put somewhere else): a lookup costs, and above the
// car's own height a row hardly changes from one frame to the next
export function beamRows(r, n, z0, dz, x, y, z, sn, cs, ground) {
  const fresh = !r.h || Math.abs(r.x - x) + Math.abs(r.z - z) > 8;
  r.h ||= new Float32Array(n);
  r.x = x; r.z = z;
  if (!ground) return r.h;
  r.i = fresh ? 0 : ((r.i | 0) + 1) % n;
  for (let k = r.i, e = fresh ? n : k + 1; k < e; k++) {
    // (asked from the row before it, so on a flyover it's the deck and under one the street; past a wall's edge, a bank's
    // or a drain's the light goes on level)
    const d = z0 + k * dz, was = k ? r.h[k - 1] : 0, g = ground(x + sn * d, z + cs * d, y + was + 0.5) - y;
    r.h[k] = Math.abs(g - was) < dz * 0.3 + 0.1 ? g : was;
    if (g < was - dz * 0.3 - 0.1) r.end = Math.min(r.end ?? n, k); else if (r.end === k) r.end = undefined;
  }
  return r.h;
}
