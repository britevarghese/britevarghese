// What stands behind a hill is not drawn (every graphics level). Of all that lay in the camera's way, three draws in four went to ground, trees, water and houses that a nearer rise hid whole: the card
// worked them out and threw them away, and the processor had handed it each one. Here the land's own skyline is kept, as the camera has it: how steeply up the ground reaches in each direction, by how
// far off it is. A thing whose top lies under that, all the way across, cannot be seen, and is left out of the picture (of the picture alone: its shadow is still cast, and a mirror still shows it).
//
// It is wrong to the safe side only. The eye is taken for half a metre higher than it is (what is hidden from above is hidden from below), the ground for the lowest of what is round each point, as
// far to the sides as the camera moves before the skyline is made anew; and nothing within thirty metres is asked about at all.
import * as THREE from 'three';

const WAYS = 360, R0 = 22, GROW = 1.108, RINGS = 46, LG = Math.log(GROW), TURN = Math.PI * 2 / WAYS;      // (22 m to 2.3 km)
/** How far the camera may be from where a skyline was made (m), how much higher than it; how high over it the eye is taken to be; how many frames one is made in at most. */
const SLACK = 2, RISE = 0.45, OVER = 0.5, STEPS = 8;
const D = Float64Array.from({ length: RINGS }, (_, k) => R0 * GROW ** k), SX = Float64Array.from({ length: WAYS }, (_, a) => Math.sin(a * TURN)), SZ = Float64Array.from({ length: WAYS }, (_, a) => Math.cos(a * TURN));
/** How many ways to either side the camera's slack comes to, at each distance. */
const ASIDE = Array.from(D, (d) => Math.min(24, Math.ceil(Math.atan2(SLACK, d) / TURN)));

export class Skyline {
  /** height(x, z): the ground's (m), without what stands on it; -Infinity where there is none. */
  constructor(height) {
    this.height = height; this.H = new Float32Array(WAYS * RINGS); this.T = new Float32Array(WAYS * RINGS); this.next = new Float32Array(WAYS * RINGS); this.row = new Float32Array(WAYS + 64);
    this.at = null; this.making = null; this.was = null; this.ok = false;
  }

  /** The ground looked at from (o.x, o.z), ways a to b. */
  look(o, a, b) { const H = this.H; for (let i = a; i < b; i++) for (let k = 0, sx = SX[i], sz = SZ[i], q = i * RINGS; k < RINGS; k++) H[q + k] = this.height(o.x + sx * D[k], o.z + sz * D[k]); }

  /** What was looked at, as a skyline: for each way and each distance the steepest any nearer ground reaches (T, m up to a m along), in place of the last. */
  finish(o) {
    const H = this.H, T = this.next, eye = o.y + OVER, R = this.row;
    // the lowest of what is to either side, as far as the camera may be off it
    for (let k = 0; k < RINGS; k++) { const w = ASIDE[k]; for (let i = 0; i < WAYS; i++) { let low = Infinity; for (let j = i - w; j <= i + w + 1; j++) { const h = H[((j + WAYS) % WAYS) * RINGS + k]; if (h < low) low = h; } R[i] = low; } for (let i = 0; i < WAYS; i++) T[i * RINGS + k] = R[i]; }
    for (let i = 0; i < WAYS; i++) { const q = i * RINGS; let top = -Infinity; for (let k = 0; k < RINGS - 1; k++) { const low = Math.min(T[q + k], T[q + k + 1]) - 0.15 - eye, s = low > 0 ? low / D[k + 1] : low / D[k]; if (s > top) top = s; T[q + k] = top; } T[q + RINGS - 1] = top; }
    this.next = this.T; this.T = T; this.at = o; this.eye = eye;
  }

  /** The camera at P now: the skyline kept up with it, an eighth of a new one a frame, made for where the camera will be by the time it is in use. */
  update(P, dt) {
    const was = this.was; this.was = { x: P.x, y: P.y, z: P.z }; let M = this.making; const o = this.at;
    // (the camera where the last one was made for: it serves)
    if (!M && o && Math.hypot(P.x - o.x, P.z - o.z) < 0.4 && Math.abs(P.y - o.y) < 0.15) { this.ok = P.y > this.height(P.x, P.z) - 0.6; return this.ok; }
    if (!M) {
      // (in as many frames as let it be ready before the camera is out of it: eight at a walk, two at two hundred kilometres an hour)
      const vx = was && dt > 0 ? P.x - was.x : 0, vy = was && dt > 0 ? P.y - was.y : 0, vz = was && dt > 0 ? P.z - was.z : 0, v = Math.hypot(vx, vz), jump = v > SLACK, n = jump ? 1 : v > 0 ? Math.min(STEPS, Math.max(2, 2 ** Math.floor(Math.log2(1.6 / v)))) : STEPS, f = jump ? 0 : 1.4 * n;
      M = this.making = { x: P.x + vx * f, y: P.y + Math.max(0, vy) * f, z: P.z + vz * f, i: 0, n };
    }
    const to = Math.min(WAYS, M.i + WAYS / M.n); this.look(M, M.i, to); M.i = to; if (to === WAYS) { this.finish(M); this.making = null; }
    // (the camera somewhere else at a stroke, a cut to another view: all of it now)
    if (!this.near(P)) { const o = { x: P.x, y: P.y, z: P.z }; this.look(o, 0, WAYS); this.finish(o); this.making = null; }
    // (under the ground, in a cave or a cutting's roof: it says nothing there)
    this.ok = P.y > this.height(P.x, P.z) - 0.6; return this.ok;
  }
  near(P) { const o = this.at; return !!o && Math.hypot(P.x - o.x, P.z - o.z) < SLACK && P.y - o.y < RISE; }

  /** Whether all of a box, from (x0, z0) to (x1, z1) and up to top, lies behind the land. */
  hides(x0, z0, x1, z1, top) {
    if (!this.ok) return false; const o = this.at, nx = Math.max(x0 - o.x, 0, o.x - x1), nz = Math.max(z0 - o.z, 0, o.z - z1), near = Math.hypot(nx, nz) - SLACK; if (near < 30) return false;
    const c = Math.min(RINGS - 2, Math.floor(Math.log(near / R0) / LG) - 1); if (c < 0) return false;
    const up = top - this.eye, s = (up > 0 ? up / near : up / (Math.hypot(Math.max(x1 - o.x, o.x - x0), Math.max(z1 - o.z, o.z - z0)) + SLACK)) + 1e-4;
    // (how far round it reaches: its corners', from its middle's)
    const mid = Math.atan2((x0 + x1) / 2 - o.x, (z0 + z1) / 2 - o.z); let a0 = 0, a1 = 0; for (let i = 0; i < 4; i++) { let a = Math.atan2((i & 1 ? x1 : x0) - o.x, (i & 2 ? z1 : z0) - o.z) - mid; if (a > Math.PI) a -= Math.PI * 2; else if (a < -Math.PI) a += Math.PI * 2; if (a < a0) a0 = a; if (a > a1) a1 = a; }
    const T = this.T, from = Math.floor((mid + a0) / TURN), to = Math.floor((mid + a1) / TURN); for (let i = from; i <= to; i++) if (T[((i % WAYS) + WAYS) % WAYS * RINGS + c] < s) return false; return true;
  }
}

/** casting: a shadow map is being drawn (render/StillShade.js). now: the skyline that holds while the picture itself is drawn (render/Renderer.js), and how many things it has kept out of it; null: none asked, all is drawn. */
export const LAND = { now: null, out: 0, asked: 0, casting: false };
const _b = new THREE.Box3();
/** Whether an object is one that stands still (it or what it is part of says so: userData.still) and its box in the world; null: not to be asked about. */
function boxOf(o) {
  let B = o.stillBox; const e = o.matrixWorld.elements; if (B && B.g === o.geometry && B.x === e[12] && B.y === e[13] && B.z === e[14] && B.n === o.count) return B.no ? null : B;
  if (B === undefined || B.no) { let p = o; while (p && !p.userData.still) p = p.parent; // (one shape drawn many times over by its own shader: its points say nothing of where, unless it says its box is the whole of it, userData.whole)
    if (!p || o.isSkinnedMesh || o.isSprite || (o.geometry?.isInstancedBufferGeometry && !o.geometry.userData.whole) || !o.geometry?.boundingBox && !o.geometry?.attributes.position?.array) { o.stillBox = { no: true, g: o.geometry, x: e[12], y: e[13], z: e[14], n: o.count }; return null; } }
  if (o.isInstancedMesh) { if (!o.boundingBox) o.computeBoundingBox(); _b.copy(o.boundingBox); } else { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); _b.copy(o.geometry.boundingBox); }
  _b.applyMatrix4(o.matrixWorld); B = o.stillBox = { no: _b.isEmpty() || !Number.isFinite(_b.max.y + _b.min.x + _b.max.z), g: o.geometry, x: e[12], y: e[13], z: e[14], n: o.count, x0: _b.min.x, z0: _b.min.z, x1: _b.max.x, z1: _b.max.z, top: _b.max.y }; return B.no ? null : B;
}
const seen = THREE.Frustum.prototype.intersectsObject;
/** (three.js asks its view of each object that may be left out: ours asks the land as well) */
THREE.Frustum.prototype.intersectsObject = function intersectsObject(o) {
  // (drawn into the shadow maps alone, shadeOnly: nowhere else. With none to draw it was made ready for every picture all the same)
  if (o.shadeOnly) return LAND.casting; if (!seen.call(this, o)) return false; const S = LAND.now; if (!S) return true; const B = boxOf(o); if (!B) return true; LAND.asked++; if (!S.hides(B.x0, B.z0, B.x1, B.z1, B.top)) return true; LAND.out++; return false;
};
