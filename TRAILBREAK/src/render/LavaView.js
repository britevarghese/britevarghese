// The lava, drawn (a map's `lava`, world/Lava.js): the river of it down its channel and the lake in the crater. Plates of
// skin riding on it, black by day and dull red by night, tearing apart and closing over; between them the melt, orange to
// white where it is newest; the banks and the crater's walls lit by it after dark.
import * as THREE from 'three';
import { spline } from '../world/WorldGen.js';

const vert = /* glsl */`
attribute vec3 flow; varying vec3 vFlow; varying vec3 vAt;
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
void main() {
  vFlow = flow; vAt = position; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
  #include <fog_vertex>
}`;
const frag = /* glsl */`
uniform float uT; uniform float uDark; uniform float uExposure;
varying vec3 vFlow; varying vec3 vAt;
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
vec2 h2(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i).x, h2(i + vec2(1, 0)).x, f.x), mix(h2(i + vec2(0, 1)).x, h2(i + vec2(1, 1)).x, f.x), f.y); }
float fb(vec2 p) { return 0.5 * vn(p) + 0.28 * vn(p * 2.1 + 3.7) + 0.14 * vn(p * 4.3 + 9.2) + 0.08 * vn(p * 9.1); }
// plates: how far from the crack between the nearest two (0 on it), and the nearest one's own number
vec2 plates(vec2 p) { vec2 i = floor(p), f = fract(p); float a = 8.0, b = 8.0, id = 0.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), o = h2(i + g); vec2 r = g + 0.5 + 0.42 * sin(6.283 * o + 0.25 * uT * (0.3 + o.yx)) - f; float d = dot(r, r); if (d < a) { b = a; a = d; id = o.x; } else if (d < b) b = d; } return vec2(sqrt(b) - sqrt(a), id); }
vec3 melt(float t) { t = clamp(t, 0.0, 1.3); return vec3(1.0, 0.0, 0.0) * smoothstep(0.0, 0.32, t) * 0.55 + vec3(0.75, 0.3, 0.02) * smoothstep(0.24, 0.7, t) + vec3(0.7, 0.75, 0.3) * smoothstep(0.66, 1.2, t); }
void main() {
  #include <logdepthbuf_fragment>
  // (vFlow: across it from the middle, -1 to 1; along it, m; how fast, m/s; the lake turns slowly instead)
  float edge = 1.0 - abs(vFlow.x), lake = step(vFlow.z, 0.0); vec2 p;
  if (lake > 0.5) { float a = uT * 0.012; p = mat2(cos(a), -sin(a), sin(a), cos(a)) * vFlow.xy; edge = 1.0; } else p = vec2(vFlow.x * 6.5, vFlow.y - uT * vFlow.z * (0.35 + 0.65 * smoothstep(0.0, 0.7, edge)));
  vec2 w = p + 1.6 * (vec2(fb(p * 0.35 + uT * 0.02), fb(p * 0.35 + 7.0 - uT * 0.02)) - 0.5); vec2 big = plates(w * 0.23), sm = plates(w * 0.75 + 4.0);
  float n = fb(w * 1.7), crack = min(big.x * 3.4, 0.35 + sm.x * 1.5), skin = smoothstep(0.03, 0.2 + 0.18 * n, crack);
  float fresh = smoothstep(0.62, 0.8, fb(p * 0.09 + vec2(0.0, uT * 0.03))), heat = (1.0 - skin) * (0.75 + 0.55 * n) + fresh * (0.62 - 0.35 * skin) + 0.13 * (1.0 - big.y) * (0.4 + n);
  heat *= mix(1.0, smoothstep(0.0, 0.16, edge) * 0.75 + 0.25, 1.0 - lake); 
  vec3 dark = vec3(0.028, 0.024, 0.023) * (0.7 + 0.9 * n), glow = melt(heat) * (1.5 + 2.4 * heat) * mix(1.25, 1.0, uDark);
  vec3 col = dark * mix(1.0, 0.12, uDark) * skin + glow;
  gl_FragColor = vec4(col, 1.0);
  #include <fog_fragment>
}`;
// (the light it throws on what is round it: a sheet laid over the ground, adding)
const haloV = /* glsl */`
attribute float near; varying float vN; varying vec3 vAt;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() { vN = near; vAt = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); mv.xyz += mat3(modelViewMatrix) * vec3(0.0, 0.0035 * length(mv.xyz), 0.0); gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}`;
const haloF = /* glsl */`
uniform float uT; uniform float uDark; varying float vN; varying vec3 vAt;
#include <common>
#include <logdepthbuf_pars_fragment>
void main() {
  #include <logdepthbuf_fragment>
  float k = vN * vN * (0.05 + 0.95 * uDark) * (0.9 + 0.1 * sin(uT * 1.7 + vAt.x * 0.06) * sin(uT * 2.3 + vAt.z * 0.05)); gl_FragColor = vec4(vec3(0.44, 0.088, 0.013) * k, 1.0);
}`;

export class LavaView {
  /** world: the map's; parent: its group; glows: the map's lit places (render/Landmarks.js glows), the lava's added to them. */
  constructor(world, parent, glows = []) {
    const L = world.map.lava, U = this.uniforms = { uT: { value: 0 }, uDark: { value: 0 }, uExposure: { value: 1 } }, P = [], F = [], I = [], HP = [], HN = [], HI = [], T = (x, z) => world.terrain(x, z);
    for (const [ci, c] of (L.channels || []).entries()) {
      const S = spline(c.points, 4).filter(([x, z]) => Math.max(Math.abs(x), Math.abs(z)) < world.half + 30), half = c.width / 2, across = [-1.12, -0.8, -0.4, 0, 0.4, 0.8, 1.12], roof = L.roofs || [];
      let level = Infinity; const lev = S.map(([x, z]) => { level = Math.min(level, T(x, z) + 1.7); return level; });
      S.forEach(([x, z], i) => {
        const a = S[Math.max(0, i - 1)], b = S[Math.min(S.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, fall = Math.max(0, lev[Math.max(0, i - 2)] - lev[Math.min(S.length - 1, i + 2)]) / 16, base = P.length / 3;
        for (const u of across) { P.push(x + nx * u * half, lev[i], z + nz * u * half); F.push(u, i * 4, 0.7 + 3.2 * Math.min(0.5, fall)); }
        const cut = roof.some(([rx, rz, r]) => Math.hypot(x - rx, z - rz) < r);
        if (i) { const A = across.length; if (!cut) for (let k = 0; k < A - 1; k++) { const p = base - A + k; I.push(p, p + 1, p + A, p + 1, p + A + 1, p + A); } }
        if (i % 5 === 0) glows.push({ id: `lava ${ci}-${i}`, kind: 'lava', x, y: lev[i] + 3, z });
      });
      this.shine(S, lev, half, world, T, HP, HN, HI);
    }
    for (const [li, q] of (L.lakes || []).entries()) {
      const n = 48, rings = [0, 0.4, 0.75, 1.04], y = q.y + 0.4, base = P.length / 3;
      rings.forEach((r) => { for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, x = Math.cos(a) * r * q.r, z = Math.sin(a) * r * q.r; P.push(q.x + x, y, q.z + z); F.push(x, z, 0); } });
      for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < n; i++) { const p = base + k * (n + 1) + i; I.push(p, p + n + 1, p + 1, p + 1, p + n + 1, p + n + 2); }
      const hb = HP.length / 3, out = [1.0, 1.15, 1.35, 1.6, 1.9]; out.forEach((r) => { for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, x = q.x + Math.cos(a) * r * q.r, z = q.z + Math.sin(a) * r * q.r; HP.push(x, Math.max(T(x, z), y) + 0.25, z); HN.push(Math.max(0, 1 - (r - 1) / 0.9)); } });
      for (let k = 0; k < out.length - 1; k++) for (let i = 0; i < n; i++) { const p = hb + k * (n + 1) + i; HI.push(p, p + n + 1, p + 1, p + 1, p + n + 1, p + n + 2); }
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; glows.push({ id: `lava lake ${li}-${i}`, kind: 'lava', x: q.x + Math.cos(a) * q.r * 0.8, y: y + 5, z: q.z + Math.sin(a) * q.r * 0.8 }); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('flow', new THREE.Float32BufferAttribute(F, 3)); g.setIndex(I);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: { ...U, ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog) }, fog: true, side: THREE.DoubleSide })); this.mesh.name = 'lava'; parent.add(this.mesh);
    const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(HP, 3)); h.setAttribute('near', new THREE.Float32BufferAttribute(HN, 1)); h.setIndex(HI);
    this.halo = new THREE.Mesh(h, new THREE.ShaderMaterial({ vertexShader: haloV, fragmentShader: haloF, uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4 })); this.halo.renderOrder = 2; this.halo.name = 'lava light'; parent.add(this.halo);
  }
  /**
   * What a river of lava (its middle S, how high it stands at each, half its width) lights beside it: a patch of the ground's own metre grid,
   * every point of it lit by how far the lava is and how squarely the ground there faces it.
   */
  shine(S, lev, half, world, T, HP, HN, HI) {
    const R = 34, x0 = Math.floor(Math.min(...S.map((p) => p[0]))) - R, z0 = Math.floor(Math.min(...S.map((p) => p[1]))) - R, w = Math.ceil(Math.max(...S.map((p) => p[0]))) + R - x0 + 1, h = Math.ceil(Math.max(...S.map((p) => p[1]))) + R - z0 + 1, D = new Float32Array(w * h).fill(1e9), who = new Int16Array(w * h), id = new Int32Array(w * h).fill(-1);
    S.forEach(([x, z], i) => { const cx = Math.round(x) - x0, cz = Math.round(z) - z0; for (let k = Math.max(0, cz - R); k <= Math.min(h - 1, cz + R); k++) for (let j = Math.max(0, cx - R); j <= Math.min(w - 1, cx + R); j++) { const d = (j + x0 - x) ** 2 + (k + z0 - z) ** 2, o = k * w + j; if (d < D[o]) { D[o] = d; who[o] = i; } } });
    for (let k = 0; k < h; k++) for (let j = 0; j < w; j++) {
      const o = k * w + j, d = Math.sqrt(D[o]); if (d > R || Math.max(Math.abs(j + x0), Math.abs(k + z0)) > world.half - 2) continue;
      const x = j + x0, z = k + z0, y = T(x, z), i = who[o], gx = (T(x + 1, z) - T(x - 1, z)) / 2, gz = (T(x, z + 1) - T(x, z - 1)) / 2, n = 1 / Math.hypot(gx, 1, gz), lx = S[i][0] - x, ly = lev[i] + 2.2 - y, lz = S[i][1] - z, l = Math.hypot(lx, ly, lz) || 1;
      const face = Math.max(0, n * (-gx * lx + ly - gz * lz) / l), soft = d < half + 1 ? 1 : 0.22 + 0.78 * Math.min(1, face * 1.5); id[o] = HP.length / 3; HP.push(x, y + 0.1, z); HN.push(Math.sqrt(Math.max(0, 1 - Math.max(0, d - half) / (R - half)) ** 2 * soft));
    }
    for (let k = 0; k < h - 1; k++) for (let j = 0; j < w - 1; j++) { const a = id[k * w + j], b = id[k * w + j + 1], c = id[(k + 1) * w + j], e = id[(k + 1) * w + j + 1]; if (a >= 0 && b >= 0 && c >= 0 && e >= 0) HI.push(a, c, b, b, c, e); }
  }
  update(dt, dark) { this.uniforms.uT.value = (this.uniforms.uT.value + dt) % 7200; this.uniforms.uDark.value = dark; }
}
