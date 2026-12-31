// The small things on and round the buildings - doors, sit-outs, steps, gates, AC units, drainpipes, balconies, awnings,
// shop boards, crates, chairs: one instanced mesh of each kind for the whole world, holding just those within reach of the
// camera. They were a mesh for each 500 m square, shown by the distance to the square's middle: by a corner of one,
// 354 m from it, its gates and AC units weren't drawn at all, right beside the player - and in the middle, a town's
// thousand doors were drawn for the thirty to be seen.
import * as THREE from 'three';
import { twoCounts } from '../renderer/ViewCull.js';

export const NEAR = { ac: 170, pipe: 130, balc: 330, post: 260, stones: 45, gate: 230, gate2: 230, awning: 260, sign0: 200, sign1: 200, sign2: 200, sign3: 200, sign4: 200, sign5: 200, sign6: 200, sign7: 200, crate: 95, chair: 95, stall: 60, scooter: 60, door: 240, slab: 330, flat: 330, tiled: 330 };
const LIKE = { stones: 'post' };   // (what stands wherever another kind does: its finer parts, from close by)
const STEP = 12;   // metres the camera goes before they're picked out again

export class NearProps {
  constructor(scene) { this.scene = scene; this.kinds = new Map(); this.near = []; this.again(); }

  // picked out afresh at the next frame
  again() { this.x = NaN; this.z = 0; this.sig = 0; }

  // geo: { kind: geometry }
  setup(geo, mat, shadows) { for (const [k, g] of Object.entries(geo)) if (g && !this.kinds.has(k)) this.kinds.set(k, { g, mat, im: null, cap: 0, shadow: shadows && k !== 'pipe' && k !== 'door' }); }

  setShadows(on) { for (const [k, K] of this.kinds) { K.shadow = on && k !== 'pipe' && k !== 'door'; if (K.im) K.im.castShadow = K.shadow; } }

  _mesh(k, K, n) {
    if (K.im) { K.im.removeFromParent(); K.im.dispose(); }
    K.cap = Math.max(32, Math.ceil(n * 1.4));
    const im = K.im = new THREE.InstancedMesh(K.g, K.mat, K.cap); im.name = 'near_' + k;
    im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(K.cap * 3).fill(1), 3);
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.instanceColor.setUsage(THREE.DynamicDrawUsage);
    im.castShadow = K.shadow; im.receiveShadow = true; im.frustumCulled = false; im.matrixAutoUpdate = false;
    this.scene.add(im); return im;
  }

  // tiles: those built, each with near = { kind: 16 lists, a 500 m square each, of 15 numbers (a 3 x 4 matrix by columns, a colour) }
  update(p, all, off) {
    if (off) { for (const K of this.kinds.values()) if (K.im) { K.im.visible = false; K.n = 0; } this.x = NaN; return; }
    const tiles = this.near; let sig = 0; tiles.length = 0;
    for (const t of all.values()) if (t.near && Math.abs(-p.x - t.E0 - 1000) < 1400 && Math.abs(p.z - t.N0 - 1000) < 1400) { tiles.push(t); sig = (sig * 31 + t.tx * 8191 + t.tz) | 0; }
    if (sig === this.sig && Math.abs(p.x - this.x) < STEP && Math.abs(p.z - this.z) < STEP) return;
    this.sig = sig; this.x = p.x; this.z = p.z;
    const ox = Math.round(p.x), oz = Math.round(p.z);
    for (const [k, K] of this.kinds) {
      const R = NEAR[k] || 200, R2 = R * R, like = LIKE[k] || k; let n = 0;
      for (let pass = 0; pass < 2; pass++) {
        // (counted, then written: a mesh too small for them is made again)
        if (pass) { if (!n) { if (K.im) K.im.visible = false; K.n = 0; break; } if (n > K.cap) this._mesh(k, K, n); n = 0; }
        const M = pass && K.im.instanceMatrix.array, C = pass && K.im.instanceColor.array;
        for (const t of tiles) {
          const L = t.near?.[like]; if (!L) continue;
          const dx = -t.E0 - ox, dz = t.N0 - oz;
          for (let c = 0; c < 16; c++) {
            const A = L[c]; if (!A) continue;
            if (Math.abs(dx - (c % 4) * 500 - 250) > 250 + R || Math.abs(dz + (c >> 2) * 500 + 250) > 250 + R) continue;
            for (let i = 0; i < A.length; i += 15) {
              const x = A[i + 9] + dx, z = A[i + 11] + dz; if (x * x + z * z > R2) continue;
              if (pass) {
                const o = n * 16; M[o] = A[i]; M[o + 1] = A[i + 1]; M[o + 2] = A[i + 2]; M[o + 3] = 0; M[o + 4] = A[i + 3]; M[o + 5] = A[i + 4]; M[o + 6] = A[i + 5]; M[o + 7] = 0;
                M[o + 8] = A[i + 6]; M[o + 9] = A[i + 7]; M[o + 10] = A[i + 8]; M[o + 11] = 0; M[o + 12] = x; M[o + 13] = A[i + 10]; M[o + 14] = z; M[o + 15] = 1;
                C[n * 3] = A[i + 12]; C[n * 3 + 1] = A[i + 13]; C[n * 3 + 2] = A[i + 14];
              }
              n++;
            }
          }
        }
      }
      if (!n) continue;
      // (kept here in the order they were picked; which of them are in the picture: sort, below)
      const im = K.im; (K.all && K.all.length >= n * 16 ? 0 : (K.all = new Float32Array(K.cap * 16), K.col = new Float32Array(K.cap * 3))); K.all.set(im.instanceMatrix.array.subarray(0, n * 16)); K.col.set(im.instanceColor.array.subarray(0, n * 3)); K.n = n; K.ox = ox; K.oz = oz; K.sorted = -1;
      im.position.set(ox, 0, oz); im.updateMatrix(); im.updateMatrixWorld(true);
    }
  }

  // those in the picture first, then those near enough to throw a shadow into it (ViewCull.js). After the camera has moved
  sort(V) {
    for (const [k, K] of this.kinds) {
      const im = K.im, n = K.n; if (!im || !n || K.sorted === V.n) continue; K.sorted = V.n; const A = K.all, C = K.col, M = im.instanceMatrix.array, Q = im.instanceColor.array, r = SIZE[k] || 2.5; let a = 0, b = 0; const rest = this._rest ||= [];
      const put = (i, o) => { const q = i * 16, w = o * 16; for (let j = 0; j < 16; j++) M[w + j] = A[q + j]; Q[o * 3] = C[i * 3]; Q[o * 3 + 1] = C[i * 3 + 1]; Q[o * 3 + 2] = C[i * 3 + 2]; };
      for (let i = 0; i < n; i++) { const q = i * 16, x = A[q + 12], y = A[q + 13], z = A[q + 14]; if (V.sees2(x + K.ox, y, z + K.oz, r)) put(i, a++); else if (K.shadow && x * x + z * z < 5600) rest[b++] = i; }
      for (let i = 0; i < b; i++) put(rest[i], a + i);
      twoCounts(im, a, a + b); im.instanceMatrix.clearUpdateRanges(); im.instanceMatrix.addUpdateRange(0, (a + b) * 16); im.instanceColor.clearUpdateRanges(); im.instanceColor.addUpdateRange(0, (a + b) * 3); im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true;
    }
  }
}
const SIZE = { balc: 4, slab: 6, flat: 6, tiled: 7, post: 5, gate: 5, gate2: 5, awning: 5, pipe: 8 };   // (how far from its place a thing reaches, m)
