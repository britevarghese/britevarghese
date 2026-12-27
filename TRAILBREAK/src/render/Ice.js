// A frozen lake as a mirror: bare ice, blown clean, gives back the far shore, the hills and the sky, and the car that drives on it; less where it is
// cracked or milky with old snow (as render/Terrain.js draws it there), and little looked at from straight above. A sheet over the lake's ice, laid
// on the ground's own picture of it:
//
//   'ultra'          a second picture of the world, from as far under the ice as the camera is over it, at half the size: a mirror's, whole, what is
//                    past the picture's edge too. Only while a lake is in sight
//   'medium', 'high'  what the last picture of the scene shows along the ray (render/Reflect.js), as water does
import * as THREE from 'three';
import { SURFACE } from '../physics/Surfaces.js';
import { HASH21 } from './ShaderHash.js';
import { MIRROR, MIRROR_GLSL } from './Reflect.js';

/** How near a point of a lake's ice is to one of its cracks (render/Terrain.js draws them by the same; tn: a noise, 0 to 1). */
export const CRACK_GLSL = /* glsl */`float gCrack(vec2 q) {
  vec2 w = q + 5.0 * (vec2(tn(q * 0.11), tn(q * 0.11 + 31.7)) - 0.5) + 0.7 * (vec2(tn(q * 0.9 + 5.0), tn(q * 0.9 + 19.0)) - 0.5);
  float a = abs(tn(w * 0.045 + 3.0) - 0.5), b = abs(tn(w * vec2(0.13, 0.17) + 60.0) - 0.5), c = abs(tn(w * 0.42 + 90.0) - 0.5);
  return max(max(1.0 - smoothstep(0.0, 0.007, a), 0.75 * (1.0 - smoothstep(0.0, 0.011, b))), 0.4 * (1.0 - smoothstep(0.0, 0.016, c)));
}
`;

const vert = /* glsl */`
varying vec3 vW;
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
  // (drawn a little nearer along the line of sight than it is: it stays where it is in the picture, and the ground's own fine waves, a finger high,
  // don't come through it in patches)
  vec3 to = cameraPosition - w.xyz; float d = length(to); w.xyz += to / max(d, 0.01) * min(0.14 + d * 0.006, d * 0.4);
  vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
  #include <fog_vertex>
}`;
const frag = /* glsl */`
varying vec3 vW;
uniform sampler2D uMask;
uniform vec4 uAt;          // the mask's corner (world), one over its span, half a pixel of it
uniform sampler2D tPlane;  // the picture from under the ice
uniform mat4 uPlaneVP;
uniform float uPlane;
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
${HASH21}
float tn(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f); return mix(mix(hash21(i), hash21(i + vec2(1, 0)), u.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), u.x), u.y); }
${CRACK_GLSL}
${MIRROR_GLSL}
void main() {
  #include <logdepthbuf_fragment>
  float px = length(fwidth(vW.xz)), m = texture2D(uMask, (vW.xz - uAt.xy) * uAt.z + uAt.w, 1.6).r;
  // (gone by degrees and raggedly over the last strides to the snow, as the ice there is: where it ended with the ground's grid there was a ruled line)
  m = smoothstep(0.3, 0.95, m + ((tn(vW.xz * 0.8) - 0.5) * 0.35 + (tn(vW.xz * 2.7) - 0.5) * 0.25) * (1.0 - smoothstep(0.4, 1.5, px)) * step(m, 0.995));
  if (m < 0.01) discard;
  vec3 to = cameraPosition - vW; float dist = length(to); vec3 V = to / dist;
  float cr = gCrack(vW.xz) * (1.0 - smoothstep(0.05, 0.6, px) * 0.7), milk = smoothstep(0.5, 0.82, tn(vW.xz * 0.06 + 12.0)) * 0.55 + 0.25 * smoothstep(0.55, 0.9, tn(vW.xz * 0.7));
  // (ice is never quite flat: a long swell in it, and close to, the ripples it froze with)
  vec2 p = vW.xz; float f1 = 1.0 - smoothstep(0.1, 0.7, px), a = tn(p * 0.45), b = tn(p * 2.6 + 7.0);
  vec2 g = vec2(tn((p + vec2(0.2, 0.0)) * 0.45) - a, tn((p + vec2(0.0, 0.2)) * 0.45) - a) * 0.10 + vec2(tn((p + vec2(0.06, 0.0)) * 2.6 + 7.0) - b, tn((p + vec2(0.0, 0.06)) * 2.6 + 7.0) - b) * 0.06 * f1;
  float F = mix(0.06, 0.95, pow(1.0 - clamp(V.y, 0.0, 1.0), 2.2)) * (1.0 - 0.8 * cr) * (1.0 - 0.45 * milk), sure = 0.0; vec3 got = vec3(0.0);
  if (uPlane > 0.5) {
    vec4 q = uPlaneVP * vec4(vW, 1.0); vec2 uv = q.xy / q.w * 0.5 + 0.5 + g * vec2(0.5, 1.0);
    // (rubbed and scratched, it smears what it shows, up and down the most)
    float r = 0.0012 + 0.006 * milk + 0.003 * tn(p * 0.21), w = 0.0;
    for (int i = -3; i <= 3; i++) { float k = exp(-0.22 * float(i * i)); vec2 o = vec2(float(i % 2) * 0.35, float(i)) * r; got += min(texture2D(tPlane, clamp(uv + o, 0.001, 0.999)).rgb, vec3(12.0)) * k; w += k; }
    got /= w; sure = 1.0;
  } else if (uMirror > 0.5) { vec4 h = mirrored(vW + vec3(0.0, 0.02, 0.0), reflect(-V, normalize(vec3(-g.x, 1.0, -g.y))), dist); got = h.rgb; sure = h.a; }
  float al = m * F * sure * (1.0 - fogAmount());
  if (al < 0.004) discard;
  gl_FragColor = vec4(got * vec3(0.93, 0.98, 1.0), al);
}`;

const _d = new THREE.Vector3(), _u = new THREE.Vector3(), _c = new THREE.Vector3(), _s = new THREE.Vector2(), _f = new THREE.Frustum(), _m = new THREE.Matrix4(), _box = new THREE.Box3();

/** Where the flat of a map's ice lies: { y, tiles: [i, k], step } (tiles some 4 m square, in the ground's grid), or null where there is no lake of it. */
export function lakeOf(W) {
  const { N, S, H, res } = W; if (!S || !H) return null;
  // (the height most of it lies at)
  const bins = new Map(); let all = 0; for (let k = 0; k < N; k += 4) for (let i = 0; i < N; i += 4) { const o = k * N + i; if (S[o] === SURFACE.ICE) { const h = Math.round(H[o] * 4); bins.set(h, (bins.get(h) || 0) + 1); all++; } }
  let y = 0, most = 0; for (const [h] of bins) { const n = (bins.get(h) || 0) + (bins.get(h - 1) || 0) + (bins.get(h + 1) || 0); if (n > most) { most = n; y = h / 4; } }
  if (most * 16 * res * res < 6000 || most < 0.3 * all) return null;
  const step = Math.max(1, Math.round(4 / res)), tiles = [], flat = (o) => Math.abs(H[o] - y) < 0.35;
  for (let k = 0; k + step < N; k += step) for (let i = 0; i + step < N; i += step) {
    const c = [k * N + i, k * N + i + step, (k + step) * N + i, (k + step) * N + i + step, (k + (step >> 1)) * N + i + (step >> 1)];
    // (one that reaches in under a bank of snow lies flat there too: the bank stands over it. Left out, the mirror ended in a straight edge before it)
    if (c.some((o) => S[o] === SURFACE.ICE && flat(o))) tiles.push(i, k);
  }
  return tiles.length > 400 ? { y, tiles, step } : null;
}

/**
 * Where that ice is a mirror, a cell of the ground's grid each (255 or 0): bare and level, and level all round it. (Where it climbs to a bank's foot or up
 * the shore the ground comes up through the flat sheet, and the mirror has to be gone by then: it was cut off there in a ruled line.)
 */
export function mirrorOf({ N, S, H }, y) {
  const mask = new Uint8Array(N * N), up = y + 0.1, down = y - 0.35;
  for (let k = 1; k < N - 1; k++) for (let i = 1; i < N - 1; i++) {
    const o = k * N + i; if (S[o] !== SURFACE.ICE || H[o] > up || H[o] < down) continue;
    if (H[o - 1] < up && H[o + 1] < up && H[o - N] < up && H[o + N] < up && H[o - N - 1] < up && H[o - N + 1] < up && H[o + N - 1] < up && H[o + N + 1] < up) mask[o] = 255;
  }
  return mask;
}

export class Ice {
  /** W: a map's ground; group: its view's, at (cx, cz) in the world. */
  static of(W, group, cx = 0, cz = 0) { const L = lakeOf(W); return L ? new Ice(W, group, cx, cz, L) : null; }

  constructor(W, group, cx, cz, { y, tiles, step }) {
    const { N, S, H, res, origin } = W, at = new Map(), P = [], I = []; this.y = y;
    const v = (i, k) => { const o = k * N + i; let n = at.get(o); if (n === undefined) { n = P.length / 3; at.set(o, n); P.push(origin + i * res, Math.min(Math.max(H[o], y - 0.12), y + 0.06) + 0.012, origin + k * res); } return n; };
    for (let t = 0; t < tiles.length; t += 2) { const i = tiles[t], k = tiles[t + 1], a = v(i, k), b = v(i + step, k), c = v(i, k + step), d = v(i + step, k + step); I.push(a, c, b, b, c, d); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setIndex(I); geo.computeBoundingBox(); geo.computeBoundingSphere();
    const mask = mirrorOf(W, y);
    const tex = this.mask = new THREE.DataTexture(mask, N, N, THREE.RedFormat); tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.unpackAlignment = 1; tex.needsUpdate = true;
    this.uniforms = { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...MIRROR, uMask: { value: tex }, uAt: { value: new THREE.Vector4(origin + cx, origin + cz, 1 / (N * res), 0.5 / N) }, tPlane: { value: null }, uPlaneVP: { value: new THREE.Matrix4() }, uPlane: { value: 0 } };
    this.mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: this.uniforms, transparent: true, depthWrite: false, fog: true, toneMapped: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4 }));
    this.mesh.name = 'ice'; this.mesh.renderOrder = 1; group.add(this.mesh);
    this.cam = new THREE.PerspectiveCamera(); this.rt = null;
  }

  /** Whether the camera sees it, from above and not from a long way off. */
  seen(camera, far = 900) {
    if (camera.position.y < this.y + 0.1 || !this.mesh.parent) return false;
    _box.copy(this.mesh.geometry.boundingBox).applyMatrix4(this.mesh.matrixWorld); if (_box.distanceToPoint(camera.position) > far) return false;
    return _f.setFromProjectionMatrix(_m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth).intersectsBox(_box);
  }

  /** The picture from under the ice, for this frame ('ultra'): hide: left out of it; around(on): called before and after it is drawn. on false: none (the last picture's rays instead). */
  reflect(gl, scene, camera, on, hide = [], around = null) {
    const U = this.uniforms; if (!on) { U.uPlane.value = 0; if (this.rt) { this.rt.dispose(); this.rt = null; U.tPlane.value = null; } return false; }
    camera.updateMatrixWorld(); this.mesh.updateWorldMatrix(true, false); if (!this.seen(camera)) return false;
    gl.getDrawingBufferSize(_s); const w = Math.max(2, _s.x >> 1), h = Math.max(2, _s.y >> 1);
    if (!this.rt) this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 2 }); this.rt.setSize(w, h);
    // (a camera as far under the ice as this one is over it, looking up as this one looks down: what it sees where a point of the ice is on its
    // picture is what the ice shows there)
    const c = this.cam, Y = this.y; camera.getWorldDirection(_d); _u.set(0, 1, 0).applyQuaternion(camera.quaternion);
    c.position.set(camera.position.x, 2 * Y - camera.position.y, camera.position.z); c.up.set(_u.x, -_u.y, _u.z); c.lookAt(_c.set(c.position.x + _d.x, c.position.y - _d.y, c.position.z + _d.z));
    c.near = camera.near; c.far = camera.far; c.projectionMatrix.copy(camera.projectionMatrix); c.projectionMatrixInverse.copy(camera.projectionMatrixInverse); c.coordinateSystem = camera.coordinateSystem; c._reversedDepth = camera.reversedDepth; c.updateMatrixWorld(true); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    const was = hide.map((o) => o.visible), rt = gl.getRenderTarget(), shadows = gl.shadowMap.autoUpdate, near = gl.shadowMap.needsUpdate;
    hide.forEach((o) => { o.visible = false; }); this.mesh.visible = false; around?.(true); gl.shadowMap.autoUpdate = false; gl.shadowMap.needsUpdate = false;
    try { gl.setRenderTarget(this.rt); gl.clear(); gl.render(scene, c); } finally {
      gl.setRenderTarget(rt); gl.shadowMap.autoUpdate = shadows; gl.shadowMap.needsUpdate = near; around?.(false); this.mesh.visible = true; hide.forEach((o, i) => { o.visible = was[i]; });
    }
    U.tPlane.value = this.rt.texture; U.uPlaneVP.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); U.uPlane.value = 1; return true;
  }

  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mask.dispose(); this.rt?.dispose(); }
}
