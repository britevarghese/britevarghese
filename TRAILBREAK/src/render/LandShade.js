// The land's own shade. The shadow maps (render/Renderer.js) end 70 m out, and are cast by the ground near by alone: past them
// a canyon's far wall stood in full sun with a square of shade on it that slid along as you drove, and a valley a low sun
// can't see into was as bright as the ridge. So for each map, for where the sun is, the height below which each spot of it is
// in the shade of the land toward the sun (LandShade: one pass over its heights, from the sunny side on, a few milliseconds of
// it a frame as the sun moves), read by the ground, the trees and their pictures (SHADE_GLSL); and near the truck, where the
// shadow maps are, the hills between it and the sun as a coarse strip of land drawn into those alone (Hills), so that
// whatever stands there is in the shade with the ground.
import * as THREE from 'three';

const CELL = 4, NONE = -4000, SLICE = 2.5;                 // m; m; ms a frame
const half = THREE.DataUtils.toHalfFloat, NONE_H = half(NONE);

/** What a shader reads it by: float sunReach(vec3 p, vec2 at): how much of the sun gets to p (world, m), at: p in its map's own frame. */
export const SHADE_GLSL = `uniform highp sampler2D uSunH; uniform vec3 uSunK;
float sunReach( float y, vec2 at ) { return 1.0 - smoothstep( 0.4, 3.0, textureLod( uSunH, ( at - uSunK.x ) * uSunK.y + uSunK.z, 0.0 ).r - y ); }`;

function picture(data, n) {
  const t = new THREE.DataTexture(data, n, n, THREE.RedFormat, THREE.HalfFloatType);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
/** For what stands on no map (a page that shows a tree): never shaded. */
export const NO_SHADE = { uSunH: { value: picture(new Uint16Array(4).fill(NONE_H), 2) }, uSunK: { value: new THREE.Vector3(0, 0, 0.5) } };

/**
 * The height below which each cell is in shade: s[c], from the heights h (n x n cells, cs m each), the sun toward (dx, dz) and
 * `rise` metres up for each along: what the cell next to it on the sunny side is shaded to, or that cell's own height, less what
 * the sun's ray falls on the way. A step of it for each row (yield).
 */
export function* shadeRows(h, s, n, cs, dx, dz, rise) {
  const alongX = Math.abs(dx) >= Math.abs(dz), d = alongX ? dx : dz, e = (alongX ? dz : dx) / Math.abs(d), way = d > 0 ? 1 : -1, drop = cs * Math.hypot(1, e) * rise;
  const J = alongX ? 1 : n, K = alongX ? n : 1;          // (from one row to the next toward the sun; along a row)
  const e0 = Math.floor(e), f = e - e0;
  for (let j = 0; j < n; j++) {
    const row = way > 0 ? n - 1 - j : j, near = row + way;
    if (near < 0 || near >= n) { for (let k = 0; k < n; k++) s[row * J + k * K] = NONE; yield; continue; }
    for (let k = 0; k < n; k++) {
      const a = k + e0, b = a + 1; let v = NONE;
      if (a >= 0 && b < n) { const p = near * J + a * K, q = p + K, u = h[p] > s[p] ? h[p] : s[p], w = h[q] > s[q] ? h[q] : s[q]; v = u + (w - u) * f - drop; }
      s[row * J + k * K] = v < NONE ? NONE : v;
    }
    yield;
  }
}

const KEPT = new WeakMap();
/** A map's (world: a World), made once: whoever draws a part of it shares it. */
export function shadeOf(world) { let S = KEPT.get(world); if (!S) KEPT.set(world, (S = new LandShade(world))); return S; }

export class LandShade {
  constructor(world) {
    const by = Math.max(1, Math.round(CELL / world.res)), n = Math.floor((world.N - 1) / by) + 1, h = (this.h = new Float32Array(n * n));
    this.n = n; this.cs = by * world.res; this.o = world.origin;
    for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) h[k * n + i] = world.H[k * by * world.N + i * by];
    this.s = new Float32Array(n * n); this.data = new Uint16Array(n * n).fill(NONE_H); this.sun = null; this.job = null;
    this.uniforms = { uSunH: { value: picture(this.data, n) }, uSunK: { value: new THREE.Vector3(this.o, 1 / (n * this.cs), 0.5 / n) } };
  }

  /** The land's height at a point of the map (m, its own frame), or NONE off it. */
  height(x, z) {
    const n = this.n, a = (x - this.o) / this.cs, b = (z - this.o) / this.cs, i = Math.floor(a), k = Math.floor(b); if (i < 0 || k < 0 || i >= n - 1 || k >= n - 1) return NONE;
    const h = this.h, p = k * n + i, u = a - i, v = b - k; return (h[p] * (1 - u) + h[p + 1] * u) * (1 - v) + (h[p + n] * (1 - u) + h[p + n + 1] * u) * v;
  }

  /** The sun toward d (a unit vector): worked out again once it has moved a third of a degree, a slice a frame (all at once the first time, but on a map joining a world being driven: slowly). */
  update(d, slowly = false) {
    if (!this.job && this.sun && this.sun.dot(d) > 0.99998) return;
    const first = !this.sun && !slowly; if (!this.job) { this.sun = d.clone(); this.job = this.steps(d.x, d.y, d.z); }
    const t = performance.now(); while (first || performance.now() - t < SLICE) if (this.job.next().done) { this.job = null; break; }
  }

  * steps(x, y, z) {
    const flat = Math.hypot(x, z), n = this.n, { s, data } = this;
    if (flat < 0.05) data.fill(NONE_H);
    else { yield* shadeRows(this.h, s, n, this.cs, x / flat, z / flat, y / flat); for (let k = 0; k < n; k++) { for (let c = k * n; c < k * n + n; c++) data[c] = half(s[c]); yield; } }
    this.uniforms.uSunH.value.needsUpdate = true;
  }
}

// the strip of hills toward the sun: from FROM m off, ROWS of them further and further apart, WIDE m across
const FROM = 45, ROWS = 56, COLS = 15, WIDE = 190, LOWER = 2;
export class Hills {
  constructor(scene) {
    const g = (this.geometry = new THREE.BufferGeometry()), I = []; this.at = new THREE.Vector3(1e9, 0, 0); this.sun = new THREE.Vector3(); this.maps = 0; this.count = 0;
    this.p = new THREE.BufferAttribute(new Float32Array(ROWS * COLS * 3), 3); this.p.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.p);
    for (let r = 1; r < ROWS; r++) for (let c = 1; c < COLS; c++) { const q = r * COLS + c, w = q - COLS; I.push(w - 1, w, q, w - 1, q, q - 1); }
    g.setIndex(I); g.setDrawRange(0, 0); this.all = I.length;
    const m = (this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }))); m.name = 'hills'; m.userData.still = true; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = false;
    // (drawn into the shadow maps alone; what stands nearer the sun than they reach pressed on to their near side, not cut off)
    const depth = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
    depth.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
#ifdef USE_REVERSED_DEPTH_BUFFER
  gl_Position.z = min( gl_Position.z, gl_Position.w );
#else
  gl_Position.z = max( gl_Position.z, - gl_Position.w );
#endif`); };
    m.customDepthMaterial = depth; m.onBeforeShadow = () => { g.setDrawRange(0, this.count); }; m.onAfterShadow = () => { g.setDrawRange(0, 0); };
    scene.add(m);
  }

  /** Round `focus` (world), the sun toward d; height(x, z): the land's, world; maps: how many are in (another one, other hills). */
  update(focus, d, height, maps) {
    if (maps === this.maps && this.sun.dot(d) > 0.99998 && Math.hypot(focus.x - this.at.x, focus.z - this.at.z) < 12) return;
    this.at.copy(focus); this.sun.copy(d); this.maps = maps; const flat = Math.hypot(d.x, d.z), P = this.p.array;
    // (a high sun looks down over them all)
    if (flat < 0.5) { this.count = 0; return; }
    const ux = d.x / flat, uz = d.z / flat; let any = false;
    for (let r = 0, t = FROM; r < ROWS; r++, t += 9 + r * 0.55) for (let c = 0; c < COLS; c++) {
      const a = (c / (COLS - 1) - 0.5) * WIDE, x = focus.x + ux * t - uz * a, z = focus.z + uz * t + ux * a, y = height(x, z) - LOWER, o = (r * COLS + c) * 3;
      P[o] = x; P[o + 1] = y; P[o + 2] = z; if (y > focus.y - 80 + (t - 90) * d.y / flat) any = true;
    }
    this.p.needsUpdate = true; this.count = any ? this.all : 0;
  }
}

/** All of it, for the maps there are (views: render/WorldView.js MapView), as the sun's shadow is set (render/Renderer.js updateSun). */
export class Shades {
  constructor(renderer, views) {
    this.views = views; this.hills = new Hills(renderer.scene); this.d = new THREE.Vector3();
    renderer.onSun = (focus, d) => this.update(focus, d);
  }

  update(focus, d) {
    this.d.copy(d).normalize(); for (const v of this.views) shadeOf(v.region.world).update(this.d);
    this.hills.update(focus, this.d, (x, z) => { for (const v of this.views) { const y = shadeOf(v.region.world).height(x - v.region.cx, z - v.region.cz); if (y > NONE) return y; } return NONE; }, this.views.length);
  }
}
