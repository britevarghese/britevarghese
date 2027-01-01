// Waterfalls, the Veil in Kaadu the first (a map's `cascades`: [{ name, at: [x, z] about its lip, way: which way it comes down, wide (m), from: how far back its stream is seen }]): the
// stream to the lip and the water down from it, as it falls. Each bit of it has been falling for some time τ: it is then g τ²/2 under the lip and v τ out
// from it, and what it looked like as it left is what is seen there now, so its strands stretch as they go faster, tear, and come down as drops. Two
// sheets one before the other; drops thrown off it and up from where it lands, each on its own way through the air (worked out in the vertex shader, from
// its seed and the clock: no work for the processor); foam spreading over the pool; and mist (render/Plumes.js 'spray').
import * as THREE from 'three';
import { WEATHER_UNIFORMS } from './Weather.js';

const G = 9.81, V0 = 1.45, OUT = 0.65;                                  // m/s: how fast the stream goes over the lip; m: how far out of the rock it does
/** How many drops there are, by graphics level, for a fall 5 m wide. */
export const DROPS = { low: 220, medium: 700, high: 1500, ultra: 2600, max: 3600 };

/** Where a cascade's water leaves the rock and where it lands: { x, z, top, foot, fall (s), out (m), edge: how far before its middle the rock's edge is at each of ACROSS + 1 places over its width (m) }. world: the map's. */
const ACROSS = 16;
export function course(c, world) {
  const [wx, wz] = c.way, h = (k) => world.terrain(c.at[0] - wx * k, c.at[1] - wz * k), high = Math.max(h(6), h(8)); let k = -8; while (k < 8 && h(k) < high - 0.9) k += 0.2;
  const x = c.at[0] - wx * k, z = c.at[1] - wz * k, top = h(k + 0.6) + 0.14; let foot = top, t = 0; for (; t < 4; t += 0.02) { const y = top - G * t * t / 2, px = x + wx * (OUT + V0 * t), pz = z + wz * (OUT + V0 * t), w = world.water(px, pz), g = world.terrain(px, pz); foot = Math.max(w > g ? w : g, -1e6); if (y <= foot) break; }
  // (the rock's edge is no straight line: the water goes over it where it is, a little smoother than the rock)
  const lip = (a) => { const X = c.at[0] - wz * a * c.wide, Z = c.at[1] + wx * a * c.wide; let q = -8; while (q < 8 && world.terrain(X - wx * q, Z - wz * q) < high - 0.9) q += 0.2; return Math.max(-2.5, Math.min(2.5, k - q)); };
  const raw = Array.from({ length: ACROSS + 1 }, (_, i) => lip(i / ACROSS - 0.5)), edge = raw.map((v, i) => { const a = raw[Math.max(0, i - 1)], b = raw[Math.min(ACROSS, i + 1)]; return Math.max(v, (a + 2 * v + b) / 4); });
  return { x, z, top, foot, fall: t, out: OUT + V0 * t, back: c.from ?? 20, edge };
}

const NOISE = /* glsl */`float fh(vec2 p) { p = fract(p * vec2(0.1031, 0.1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 3.17 + p.y); }
float fn(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); return mix(mix(fh(i), fh(i + vec2(1.0, 0.0)), f.x), mix(fh(i + vec2(0.0, 1.0)), fh(i + vec2(1.0, 1.0)), f.x), f.y); }`;

function sheetGeometry(c, C) {
  const pos = [], nor = [], at = [], idx = [], NA = ACROSS, ND = 30, NB = 8, [wx, wz] = c.way, sx = -wz, sz = wx;
  for (const layer of [0, 1]) for (let j = -NB; j <= ND; j++) {
    const b = pos.length / 3, t = j < 0 ? j / NB * C.back / V0 : j / ND * C.fall, k = Math.max(0, t) / C.fall, out = j < 0 ? V0 * t + OUT : OUT + V0 * t + layer * 0.34 * k, y = C.top - (t > 0 ? G * t * t / 2 : 0) + (j < 0 ? -0.02 : 0), wide = c.wide * (1 + 0.42 * k) * (j < 0 ? 1.15 : 1) * (layer ? 0.9 : 1);
    for (let i = 0; i <= NA; i++) { const a = i / NA - 0.5, e = (C.edge?.[i] || 0) * (j < 0 ? (1 + j / NB) ** 2 : 1); pos.push(C.x + wx * (out + e) + sx * a * wide, y, C.z + wz * (out + e) + sz * a * wide); const n = Math.min(1, Math.max(0, t) * 2.2); nor.push(wx * n, 1.05 - 0.75 * n, wz * n); at.push(a, t, k, layer); }
    if (j < ND) for (let i = 0; i < NA; i++) { const p = b + i, q = p + NA + 1; idx.push(p, q, p + 1, p + 1, q, q + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aFall', new THREE.Float32BufferAttribute(at, 4)); g.setIndex(idx); return g;
}

function sheetMaterial(U, c) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  m.customProgramCacheKey = () => 'falls';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uT = U.uT; sh.uniforms.uWide = { value: c.wide }; sh.uniforms.uSunV = U.uSunV; sh.uniforms.uSunC = U.uSunC; sh.uniforms.uSkyC = U.uSkyC;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aFall;\nuniform float uT;\nvarying vec4 vFall;\n${NOISE}`).replace('#include <begin_vertex>', `#include <begin_vertex>
vFall = aFall; { float left = uT - aFall.y; transformed += vec3(normal.x, 0.0, normal.z) * (fn(vec2(aFall.x * 6.0 + aFall.w * 9.0, left * 2.2)) - 0.5) * 0.55 * aFall.z; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uT;\nuniform float uWide;\nuniform vec3 uSunV;\nuniform vec3 uSunC;\nuniform vec3 uSkyC;\nvarying vec4 vFall;\nfloat gLump = 0.0;\n${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>
{
  // (left: when what is here went over the lip; it comes down with the look it had then)
  float s = vFall.x * uWide, left = uT - vFall.y, k = vFall.z, L = vFall.w * 31.0;
  float a = fn(vec2(s * 2.1 + L, left * 2.6)), b = fn(vec2(s * 6.5 + L + 7.0, left * 4.6)), d = fn(vec2(s * 17.0 + L, left * 8.5)), e = fn(vec2(s * 41.0 + L, left * 15.0));
  float thick = 0.4 * a + 0.28 * b + 0.2 * d + 0.12 * e, edge = 1.0 - smoothstep(0.34, 0.5, abs(vFall.x) + 0.13 * (fn(vec2(left * 2.0, sign(vFall.x) * 3.0 + L)) - 0.5));
  // the stream before it: clear dark water, a few lines of light on it
  float stream = step(vFall.y, 0.0), torn = mix(0.2, 0.47, smoothstep(0.05, 0.95, k)) + 0.07 * vFall.w;
  float al = mix(smoothstep(torn, torn + 0.24, thick + 0.1 * (1.0 - k)), 0.62, stream) * edge;
  gLump = thick; diffuseColor.rgb = mix(mix(vec3(0.5, 0.6, 0.6), vec3(0.93, 0.96, 0.97), smoothstep(0.3, 0.62, thick)), vec3(0.06, 0.085, 0.07) + 0.5 * smoothstep(0.62, 0.8, thick), stream);
  diffuseColor.a = al * mix(0.94, 0.75, k); if (diffuseColor.a < 0.01) discard;
}`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
{ float back = pow(max(0.0, dot(normalize(vViewPosition), uSunV)), 2.0); reflectedLight.indirectDiffuse += diffuseColor.rgb * (uSunC * (0.1 + 0.35 * back) + uSkyC) * (1.0 - step(vFall.y, 0.0)); }   // (broken water gives back what light there is from all round it)`);
  };
  return m;
}

const DROP_V = /* glsl */`
attribute vec4 seed; attribute vec2 corner;
uniform float uT; uniform vec3 uLip; uniform vec3 uWay; uniform vec4 uHow; uniform vec2 uView;
varying float vA; varying vec2 vC;
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
void main() {
  // uHow: the fall's height, how long it falls, how wide it is, how far out it lands
  float off = step(seed.w, 0.42); vec3 side = vec3(-uWay.z, 0.0, uWay.x), p, v; float life, t;
  if (off > 0.5) { // torn off the sheet on its way down
    life = uHow.y; float k = uT / life + seed.x, n = mod(floor(k), 91.0); t = fract(k) * life; float s = fract(seed.y + n * 0.377), q = fract(seed.z + n * 0.593);
    v = uWay * (${V0.toFixed(2)} * (0.8 + 0.7 * q)) + side * (q - 0.5) * 0.9 + vec3(0.0, -${G} * t, 0.0); p = uLip + side * (s - 0.5) * uHow.z * 1.12 + uWay * (${OUT.toFixed(2)} + ${V0.toFixed(2)} * (0.8 + 0.7 * q) * t) + side * (q - 0.5) * 0.9 * t - vec3(0.0, ${G} * 0.5 * t * t, 0.0); vA = 0.55 * smoothstep(0.1, 0.5, t / life);
  } else {         // thrown up where it lands
    float s0 = fract(seed.x * 7.3), up = 1.6 + 4.2 * s0 * s0; life = 2.0 * up / ${G}; float k = uT / life + seed.y, n = mod(floor(k), 91.0); t = fract(k) * life; float s = fract(seed.z + n * 0.377), q = fract(seed.x + n * 0.593), a = 6.283 * fract(seed.y * 5.1 + n * 0.271);
    vec3 h = vec3(cos(a), 0.0, sin(a)) * (0.5 + 2.4 * q) + uWay * 0.9; v = h + vec3(0.0, up - ${G} * t, 0.0); p = uLip - vec3(0.0, uHow.x, 0.0) + uWay * (uHow.w + (q - 0.5) * 0.9) + side * (s - 0.5) * uHow.z * 1.35 + h * t + vec3(0.0, up * t - ${G} * 0.5 * t * t, 0.0); vA = 0.75 * (1.0 - t / life * 0.5);
  }
  vec4 mv = modelViewMatrix * vec4(p, 1.0); vec3 w = (modelViewMatrix * vec4(v, 0.0)).xyz; float d = max(-mv.z, 0.1);
  // (a drop is under a pixel a few metres off: it is drawn a pixel wide then, and as much fainter)
  vec2 along = normalize(w.xy + vec2(1e-4)); float r = (0.004 + 0.009 * seed.z * seed.z), px = d * uView.x, thick = max(r, px * 0.55), len = max(length(w.xy) * 0.016, thick); vA *= clamp(r / thick * 2.4, 0.16, 1.0);
  mv.xy += along * corner.y * (len + thick) + vec2(-along.y, along.x) * corner.x * thick; vC = corner;
  vec4 mvPosition = mv; gl_Position = projectionMatrix * mv; if (d < 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  #include <logdepthbuf_vertex>
  #include <fog_vertex>
}`;
const DROP_F = /* glsl */`
uniform vec3 uLight; uniform vec3 uSunC; varying float vA; varying vec2 vC;
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
void main() {
  #include <logdepthbuf_fragment>
  float a = vA * smoothstep(1.0, 0.35, length(vC)); if (a < 0.01) discard;
  gl_FragColor = vec4(uLight * 1.05 + uSunC * 0.55, a);
  #include <fog_fragment>
}`;
const FOAM_V = /* glsl */`
varying vec2 vP;
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
void main() { vP = uv * 2.0 - 1.0; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
  #include <fog_vertex>
}`;
const FOAM_F = /* glsl */`
uniform float uT; uniform float uBig; uniform vec3 uLight; uniform vec3 uSunC; varying vec2 vP;
${NOISE}
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
void main() {
  #include <logdepthbuf_fragment>
  // boiling where the water lands, and carried out from there in breaking rags
  float r = length(vP), m = r * uBig; vec2 o = vP / max(r, 1e-3), q = vP * uBig - o * uT * 0.75, q2 = vP * uBig - o * uT * 0.5;
  float n = fn(q * 1.7) * 0.5 + fn(q2 * 4.1 + 9.0) * 0.32 + fn(q * 9.0 + 3.0) * 0.18, core = 1.0 - smoothstep(0.12, 0.42, r + 0.12 * (fn(vP * 4.0 + uT * 0.9) - 0.5));
  float a = max(core * (0.72 + 0.28 * n), smoothstep(0.44 + 0.4 * r, 0.62 + 0.4 * r, n) * 0.8) * (1.0 - smoothstep(0.7, 1.0, r)); if (a < 0.01) discard;
  gl_FragColor = vec4((uLight * 0.95 + uSunC * 0.5) * (0.78 + 0.3 * n), a);
  #include <fog_fragment>
}`;

export class Falls {
  /** list: the map's cascades; world: its ground; parent: the map's group; q: the graphics level. */
  constructor(list, world, parent, q = 'high') {
    this.group = new THREE.Group(); this.group.name = 'falls'; parent.add(this.group); this.list = [];
    this.uniforms = { uT: { value: 0 }, uLight: { value: new THREE.Color(0.8, 0.8, 0.8) }, uSunC: { value: new THREE.Color(0, 0, 0) }, uSunV: { value: new THREE.Vector3(0, 1, 0) }, uSkyC: { value: new THREE.Color(0, 0, 0) }, uView: { value: new THREE.Vector2(0.001, 1) } }; const U = this.uniforms, fog = () => THREE.UniformsUtils.clone(THREE.UniformsLib.fog);
    for (const c of list) {
      const C = course(c, world), sheet = new THREE.Mesh(sheetGeometry(c, C), sheetMaterial(U, c)); sheet.renderOrder = 3; sheet.receiveShadow = true; sheet.name = 'falls sheet'; this.group.add(sheet);
      const big = c.wide * 1.35, foam = new THREE.Mesh(new THREE.CircleGeometry(big, 40).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ vertexShader: FOAM_V, fragmentShader: FOAM_F, uniforms: { ...U, uBig: { value: big }, ...fog() }, transparent: true, depthWrite: false, fog: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      foam.position.set(C.x + c.way[0] * (C.out + 0.4), C.foot + 0.035, C.z + c.way[1] * (C.out + 0.4)); foam.renderOrder = 2; foam.name = 'falls foam'; this.group.add(foam);
      const most = Math.round(DROPS.max * c.wide / 5), g = new THREE.InstancedBufferGeometry(), seed = new Float32Array(most * 4); let a = 7; for (let i = 0; i < seed.length; i++) { a = (a * 16807) % 2147483647; seed[i] = a / 2147483647; }
      g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3)); g.setAttribute('corner', new THREE.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4));
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(C.x + c.way[0] * C.out, (C.top + C.foot) / 2, C.z + c.way[1] * C.out), (C.top - C.foot) / 2 + c.wide + 3);
      const drops = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: DROP_V, fragmentShader: DROP_F, uniforms: { ...U, uLip: { value: new THREE.Vector3(C.x, C.top, C.z) }, uWay: { value: new THREE.Vector3(c.way[0], 0, c.way[1]) }, uHow: { value: new THREE.Vector4(C.top - C.foot, C.fall, c.wide, C.out) }, ...fog() }, transparent: true, depthWrite: false, fog: true })); drops.renderOrder = 5; drops.name = 'falls drops'; this.group.add(drops);
      this.list.push({ c, C, sheet, foam, drops });
    }
    this.setQuality(q);
  }

  setQuality(q) { for (const f of this.list) { f.drops.geometry.instanceCount = Math.round((DROPS[q] ?? DROPS.high) * f.c.wide / 5); const n = f.sheet.geometry.index.count; f.sheet.geometry.setDrawRange(0, q === 'low' ? n / 2 : n); } }

  /** dt s on; the light there is (render/WorldView.js airOf), the camera (map frame). */
  update(dt, { light, sun, dark = 0 }, camera, sunDir) {
    const U = this.uniforms; U.uT.value = (U.uT.value + dt) % 3600; if (light) { U.uLight.value.copy(light).multiplyScalar(1 + 1.2 * dark); U.uSkyC.value.copy(light).multiplyScalar(0.2 + 2.6 * dark * (1 - 0.85 * WEATHER_UNIFORMS.uRain.value)); /* (no moon in a downpour: it shone by itself) */ } if (sun) U.uSunC.value.copy(sun); if (sunDir) U.uSunV.value.set(sunDir.x, sunDir.y, sunDir.z).transformDirection(camera.matrixWorldInverse);
    U.uView.value.set(2 / (camera.projectionMatrix.elements[5] * (this.tall || 900)), 1);
  }
  setVisible(on) { this.group.visible = on; }
  /** How loud it is at (x, z) (map frame), 0 to 1. */
  loud(x, z) { let k = 0; for (const { C } of this.list) { const d = Math.hypot(x - C.x, z - C.z); k = Math.max(k, Math.min(1, (C.top - C.foot) / 12) * Math.max(0, 1 - d / 130) ** 2); } return k; }
  /** Out of the scene, its own things let go of. */
  dispose() { this.group.removeFromParent(); for (const f of this.list) for (const m of [f.sheet, f.foam, f.drops]) { m.geometry.dispose(); m.material.dispose(); } this.list.length = 0; }
}
