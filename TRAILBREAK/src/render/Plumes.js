// What rises off a map's ground (map.plumes: [x, z, kind, how big]): a volcano's column of ash, steam off hot pools and out
// of cracks, the shimmer over lava, a crusher's dust, chimney smoke, mist lying on water at dawn. Each a string of soft
// puffs let go at its place, one after another for ever: how far on each is comes from the clock in the vertex shader, so a
// map's plumes are two draws (those that hide what is behind them, and those that glow) and no work for the processor.
import * as THREE from 'three';

/** Each kind: puffs, s each lives, m it rises, its size at first and last (m), how far the wind takes it (m), how thick, its colour (under a grey day), how much it is lit from under at night, how it starts (m across); glow: drawn adding. */
export const PLUME = {
  ash: { n: 34, life: 46, rise: 330, size: [34, 170], drift: 330, a: 0.62, color: [0.2, 0.185, 0.18], under: 1, wide: 26 },
  steam: { n: 16, life: 8, rise: 15, size: [5, 15], drift: 9, a: 0.3, color: [0.95, 0.96, 0.97], under: 0, wide: 11 },
  vent: { n: 14, life: 6.5, rise: 30, size: [1.4, 15], drift: 15, a: 0.42, color: [0.93, 0.93, 0.92], under: 0, wide: 0.8 },
  heat: { n: 3, life: 5, rise: 5, size: [20, 30], drift: 3, a: 0.16, color: [1.0, 0.24, 0.05], under: 0, wide: 6, glow: true },
  dust: { n: 16, life: 11, rise: 17, size: [5, 26], drift: 32, a: 0.34, color: [0.66, 0.5, 0.38], under: 0, wide: 4 },
  smoke: { n: 12, life: 9, rise: 26, size: [0.5, 8], drift: 16, a: 0.36, color: [0.5, 0.5, 0.52], under: 0.1, wide: 0.15 },
  spray: { n: 20, life: 6.5, rise: 5.2, size: [1.4, 8.5], drift: 6, a: 0.17, color: [0.94, 0.96, 0.97], under: 0, wide: 3.6 },
  mist: { n: 7, life: 60, rise: 1.6, size: [46, 78], drift: 26, a: 0.13, color: [0.86, 0.9, 0.93], under: 0, wide: 60 },
};
const vert = /* glsl */`
attribute vec2 corner; attribute vec4 at; attribute vec4 how; attribute vec4 more; attribute vec3 tone;
uniform float uT; uniform vec2 uWind; uniform float uDark;
varying vec2 vUv; varying float vA; varying vec3 vTone; varying float vUnder; varying float vTurn;
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
float h1(float n) { return fract(sin(n * 78.233) * 43758.5453); }
void main() {
  // (at: where from, and which puff of all; how: life, rise, first size, last; more: drift, thickness, across, lit from under)
  float k = uT / how.x + at.w, n = floor(k), t = k - n, s = h1(at.w * 91.7 + mod(n, 97.0)), s2 = h1(s * 37.1 + 1.7), s3 = h1(s2 * 53.3 + 2.9);
  vec3 p = at.xyz + vec3((s - 0.5) * more.z, 0.0, (s2 - 0.5) * more.z);
  float up = 1.0 - pow(1.0 - t, 1.7), size = mix(how.z, how.w, pow(t, 0.75)) * (0.75 + 0.5 * s3);
  p.y += how.y * up * (0.8 + 0.4 * s) + size * 0.22;
  p.xz += uWind * more.x * pow(t, 1.35) * (0.75 + 0.5 * s2) + (vec2(s3, s) - 0.5) * size * 0.5 * t;
  vA = more.y * smoothstep(0.0, 0.1, t) * pow(1.0 - t, 1.2); vUv = corner; vTone = tone * (0.86 + 0.28 * s2); vUnder = more.w * pow(1.0 - t, 3.2); vTurn = s * 6.283 + (s2 - 0.5) * t * 2.2;
  vec4 mvPosition = modelViewMatrix * vec4(p, 1.0); float d = -mvPosition.z;
  mvPosition.xy += corner * size;
  // (a puff the camera is in fades, not a wall across the picture)
  vA *= smoothstep(size * 0.15, size * 0.9, d);
  gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
  #include <fog_vertex>
}`;
const frag = /* glsl */`
uniform sampler2D uPuff; uniform vec3 uLight; uniform float uDark; uniform float uGlow; uniform vec3 uSunC; uniform vec2 uSunV;
varying vec2 vUv; varying float vA; varying vec3 vTone; varying float vUnder; varying float vTurn;
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
void main() {
  #include <logdepthbuf_fragment>
  float c = cos(vTurn), s = sin(vTurn); vec2 q = mat2(c, -s, s, c) * vUv;
  vec4 P = texture2D(uPuff, q * 0.5 + 0.5); float a = P.a * vA; if (a < 0.004) discard;
  // (lit from the sun's side, its own lumps in shade)
  float lit = 0.62 + 0.38 * P.r + 0.22 * dot(vUv, uSunV);
  vec3 col = vTone * (uLight * (0.55 + 0.6 * lit) + uSunC * lit);
  col += vec3(1.0, 0.26, 0.05) * vUnder * (0.12 + 1.6 * uDark) * (0.4 + 0.9 * P.r);
  if (uGlow > 0.5) { gl_FragColor = vec4(vTone * a * (0.25 + 1.3 * uDark) * P.a, 1.0); return; }
  gl_FragColor = vec4(col, a);
  #include <fog_fragment>
}`;
let puff = null;
/** A puff: lumps of soft noise, thick in its middle, nothing at its edge (r: how lit, a: how thick). */
function puffPicture() {
  if (puff) return puff;
  const n = 128, d = new Uint8Array(n * n * 4), L = 5, G = Array.from({ length: L }, (_, o) => { const m = 4 << o; return { m, v: Float32Array.from({ length: m * m }, (_, i) => { const s = Math.sin((i + 1) * 12.9898 + o * 78.233) * 43758.5453; return s - Math.floor(s); }) }; });
  const at = (x, y) => { let v = 0, a = 0.5, w = 0; for (const { m, v: g } of G) { const X = x * m, Y = y * m, i = Math.floor(X), k = Math.floor(Y), u = X - i, q = Y - k, su = u * u * (3 - 2 * u), sq = q * q * (3 - 2 * q), f = (p, r) => g[((r % m) + m) % m * m + ((p % m) + m) % m]; v += a * ((f(i, k) * (1 - su) + f(i + 1, k) * su) * (1 - sq) + (f(i, k + 1) * (1 - su) + f(i + 1, k + 1) * su) * sq); w += a; a *= 0.55; } return v / w; };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = (x + 0.5) / n * 2 - 1, v = (y + 0.5) / n * 2 - 1, r = Math.hypot(u, v), f = at(x / n, y / n), e = Math.max(0, 1 - r) ** 0.8, a = Math.max(0, Math.min(1, (e * 1.75 - 0.75 + (f - 0.5) * 1.5) * 1.25)) * Math.min(1, e * 4), i = (y * n + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255 * Math.min(1, Math.max(0, 0.5 + (f - 0.5) * 2.2)); d[i + 3] = 255 * a; }
  puff = new THREE.DataTexture(d, n, n); puff.magFilter = THREE.LinearFilter; puff.minFilter = THREE.LinearMipmapLinearFilter; puff.generateMipmaps = true; puff.needsUpdate = true; return puff;
}

export class Plumes {
  /** list: map.plumes, in the map's own frame; world: its ground; parent: the map's group; wind: which way it blows. */
  constructor(list, world, parent, wind = [0.8, 0.6]) {
    this.parent = parent; this.meshes = [];
    this.uniforms = { uT: { value: 0 }, uWind: { value: new THREE.Vector2(...wind) }, uDark: { value: 0 }, uPuff: { value: puffPicture() }, uLight: { value: new THREE.Color(0.8, 0.8, 0.8) }, uSunC: { value: new THREE.Color(0, 0, 0) }, uSunV: { value: new THREE.Vector2(0, 1) } };
    for (const glow of [false, true]) {
      const rows = list.filter((p) => !!PLUME[p[2]].glow === glow).flatMap(([x, z, kind, big = 1, up = 0]) => { const K = PLUME[kind], y = Math.max(world.terrain(x, z), world.water(x, z)) + up; return Array.from({ length: K.n }, (_, i) => ({ K, x, y, z, big, w: (i + 0.13 * Math.sin(i * 7 + x)) / K.n })); });
      if (!rows.length) continue;
      const g = new THREE.InstancedBufferGeometry(), F = (n, f) => new THREE.InstancedBufferAttribute(new Float32Array(rows.flatMap(f)), n);
      g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3)); g.setAttribute('corner', new THREE.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
      g.setAttribute('at', F(4, (r) => [r.x, r.y, r.z, r.w])); g.setAttribute('how', F(4, (r) => [r.K.life * Math.sqrt(r.big), r.K.rise * r.big, r.K.size[0] * r.big, r.K.size[1] * r.big])); g.setAttribute('more', F(4, (r) => [r.K.drift * r.big, r.K.a, r.K.wide * r.big, r.K.under])); g.setAttribute('tone', F(3, (r) => r.K.color));
      g.instanceCount = rows.length;
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: { ...this.uniforms, uGlow: { value: glow ? 1 : 0 }, ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog) }, transparent: true, depthWrite: false, fog: true, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending }));
      m.frustumCulled = false; m.renderOrder = 4; m.name = 'plumes'; parent.add(m); this.meshes.push(m);
    }
  }
  /** Each frame: the clock on by dt s; the light there is (the haze's colour, the sun's and which side it is), how dark it is. */
  update(dt, { light, sun, sunSide = 0, dark = 0 }) {
    const U = this.uniforms; U.uT.value = (U.uT.value + dt) % 36000; U.uDark.value = dark; if (light) U.uLight.value.copy(light); if (sun) U.uSunC.value.copy(sun); U.uSunV.value.set(sunSide, 0.55);
  }
  setVisible(on) { for (const m of this.meshes) m.visible = on; }
}
