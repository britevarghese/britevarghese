// Dust and mud on the bodywork. What a car has been through: the red laterite dust of a dry verge lies over it as a film, thickest on what faces up and up the tail, where the air behind it swirls; mud is thrown
// up behind the wheels, in clots, runs and splashes, dries pale at its edges and is thick enough to have a relief of its own. Rain takes the dust off, and the mud slowly. One layer over whatever a car
// is made of - paint, glass, lamps, bumpers, tyres (CarMaterials, TrafficRenderer) -, laid out by 3D noise fixed to the car, so that it stays where it is as one drives.
import * as THREE from 'three';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), hyp = (a, b) => Math.sqrt(a * a + b * b);

// noise in a block that repeats: r soft clouds, g the same finer, b drops (round spots of all sizes), a grain
let N3 = null;
export function noise3() {
  if (N3) return N3; const n = 48, D = new Uint8Array(n * n * n * 4); let s = 9973; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const val = (m) => { const L = new Float32Array(m * m * m).map(R), at = (x, y, z) => L[((z % m) * m + (y % m)) * m + (x % m)], sm = (t) => t * t * (3 - 2 * t); return (x, y, z) => { x *= m / n; y *= m / n; z *= m / n; const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = sm(x - i), v = sm(y - j), w = sm(z - k), l = (a, b, t) => a + (b - a) * t; return l(l(l(at(i, j, k), at(i + 1, j, k), u), l(at(i, j + 1, k), at(i + 1, j + 1, k), u), v), l(l(at(i, j, k + 1), at(i + 1, j, k + 1), u), l(at(i, j + 1, k + 1), at(i + 1, j + 1, k + 1), u), v), w); }; };
  const a = [val(4), val(8), val(16), val(24)], b = [val(12), val(24), val(48)], S = Array.from({ length: 150 }, () => [R() * n, R() * n, R() * n, 0.7 + R() ** 3 * 3.6]);
  const spot = new Float32Array(n * n * n); for (const [x, y, z, r] of S) { const q = Math.ceil(r); for (let k = -q; k <= q; k++) for (let j = -q; j <= q; j++) for (let i = -q; i <= q; i++) { const X = Math.floor(x) + i, Y = Math.floor(y) + j, Z = Math.floor(z) + k, d = Math.sqrt((X - x) ** 2 + (Y - y) ** 2 + (Z - z) ** 2) / r; if (d >= 1) continue; const o = (((Z + n) % n) * n + ((Y + n) % n)) * n + ((X + n) % n); spot[o] = Math.max(spot[o], 1 - d * d); } }
  for (let z = 0, o = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, o += 4) { D[o] = clamp((a[0](x, y, z) * 0.46 + a[1](x, y, z) * 0.28 + a[2](x, y, z) * 0.16 + a[3](x, y, z) * 0.1 - 0.5) * 1.75 + 0.5, 0, 1) * 255; D[o + 1] = clamp((b[0](x, y, z) * 0.5 + b[1](x, y, z) * 0.3 + b[2](x, y, z) * 0.2 - 0.5) * 1.7 + 0.5, 0, 1) * 255; D[o + 2] = spot[o / 4] * 255; D[o + 3] = R() * 255; }
  N3 = new THREE.Data3DTexture(D, n, n, n); N3.format = THREE.RGBAFormat; N3.minFilter = THREE.LinearMipmapLinearFilter; N3.magFilter = THREE.LinearFilter; N3.wrapS = N3.wrapT = N3.wrapR = THREE.RepeatWrapping; N3.generateMipmaps = true; N3.needsUpdate = true; return N3;
}

// dust, mud, how wet the mud is, whose; the axles: front and rear, m from the middle, the hubs' height, half the track
export const newGrime = (o = {}) => ({ uDirt: { value: new THREE.Vector4(o.dust ?? 0, o.mud ?? 0, o.wet ?? 0, o.seed ?? Math.random() * 9) }, uAxle: { value: new THREE.Vector4(1.3, -1.3, 0.32, 0.72) } });

const V_HEAD = `varying vec3 vCar; varying vec4 vDirt;
#ifdef GRIME_MANY
  attribute vec4 aDirt;
#else
  attribute vec3 aCar; uniform vec4 uDirt;
#endif
`, V_BODY = `#include <begin_vertex>
#ifdef GRIME_MANY
  vCar = aDirt.w < 0.0 ? vec3(position.x, 0.24 + position.y * 0.3, position.z) : position; vDirt = vec4(aDirt.xyz, abs(aDirt.w));
#else
  vCar = aCar * 8.0; vDirt = uDirt;
#endif`;
const F_HEAD = `varying vec3 vCar; varying vec4 vDirt; uniform highp sampler3D uNoise3; uniform vec4 uAxle;
float gDust = 0.0, gMud = 0.0, gH = 0.0;
void grime(inout vec4 col, float glass) {
  if (vDirt.x + vDirt.y < 0.004) return;
  float px = length(fwidth(vCar));
  /* (from a way off, where a pixel is a centimetre and a half of the car and more: only how dirty it is, how high up. Most of a car's triangles are smaller than a pixel, and each had the whole of what follows worked out four times) */
  if (px > 0.017) { float b0 = max(1.0, uAxle.z / 0.31), y0 = (vCar.y - (uAxle.z - 0.3) * 1.3) / b0, l0 = 1.0 - clamp((y0 - 0.14) / 0.78, 0.0, 1.0), t0 = clamp((uAxle.y - 0.1 - vCar.z) * 1.4, 0.0, 1.0) * (1.0 - clamp((y0 - 0.3) * 0.85, 0.0, 1.0)), r0 = l0 * l0 * 0.75 + t0 * 0.7 + 0.08; gDust = min(0.9, vDirt.x * (0.12 + r0) * 0.95) * mix(1.0, 0.62, glass); gMud = clamp(vDirt.y * (r0 * 1.35 - 0.12), 0.0, 0.85) * mix(1.0, 0.8, glass); col.rgb = mix(col.rgb, vec3(0.33, 0.195, 0.11), gDust * 0.88); col.rgb = mix(col.rgb, mix(vec3(0.21, 0.11, 0.055), vec3(0.1, 0.047, 0.022), vDirt.z), gMud); col.a = max(col.a, max(gDust * 0.66, gMud * 0.9)); return; }
  vec3 p = vCar + vec3(vDirt.w * 1.7, 0.0, vDirt.w * 2.9), cn = normalize(cross(dFdx(vCar), dFdy(vCar)) + 1e-9);
  vec4 n1 = texture(uNoise3, p * 0.62), n2 = texture(uNoise3, p * 2.3 + 0.37), n3 = texture(uNoise3, p * 7.1 + 0.71);
  float big = max(1.0, uAxle.z / 0.31), y = (vCar.y - (uAxle.z - 0.3) * 1.3) / big + (n1.g - 0.5) * 0.14, ax = abs(vCar.x), low = 1.0 - smoothstep(0.14, 0.92, y);
  float tail = smoothstep(uAxle.y - 0.18, uAxle.y - 0.8, vCar.z) * (1.0 - smoothstep(0.3, 1.5, y));
  // what each wheel throws up behind it: rays out from the hub, long ones and short ones
  vec2 w1 = vec2(vCar.z - uAxle.x, vCar.y - uAxle.z), w2 = vec2(vCar.z - uAxle.y, vCar.y - uAxle.z), w = dot(w1, w1) < dot(w2, w2) ? w1 : w2; float r = length(w) / big, an = atan(w.y, -w.x);
  float ray = texture(uNoise3, vec3(an * 1.15 + vDirt.w, r * 0.28, step(0.0, vCar.x) * 0.5 + uAxle.w)).g * 0.65 + texture(uNoise3, vec3(an * 3.4, r * 0.5, 0.3 + vDirt.w)).r * 0.5;
  float flank = smoothstep(uAxle.w - 0.3, uAxle.w - 0.02, ax), arch = flank * smoothstep(1.35, 0.35, r - (ray - 0.5) * 0.95) * smoothstep(-0.35, 0.25, -w.x + 0.12) * (1.0 - smoothstep(0.55, 1.15, vCar.y / big));
  float up = smoothstep(0.45, 0.95, abs(cn.y)), reach = clamp(max(low * low * 0.62, arch) + tail * 0.8 + low * 0.16, 0.0, 1.2);
  // the film of dust: thick at the sills and up the tail, thin above; washed down in runs on what stands upright
  float run = texture(uNoise3, vec3(p.x * 2.6, p.y * 0.16, p.z * 2.6)).g, film = vDirt.x * (0.1 + reach * 1.05 + up * 0.3) * (0.62 + n1.r * 0.55 + (n2.g - 0.5) * 0.28) * mix(1.0, 0.72 + run * 0.6, 1.0 - up);
  gDust = clamp(film * 1.15, 0.0, 0.94) * mix(1.0, 0.62, glass);
  // the mud: a thin wash, fine spray, drops, and clots where there's most of it
  float M = vDirt.y, h = reach * (0.55 + M * 0.75) + (M - 0.5) * 0.35, far = smoothstep(0.004, 0.014, px);
  float wash = smoothstep(0.38, 0.95, h + (n1.r - 0.5) * 0.5 + (n2.g - 0.5) * 0.35 + (ray - 0.55) * 0.3 * flank) * 0.8;
  float spray = max(smoothstep(0.30, 0.46, n3.b * (0.55 + h * 0.75)), smoothstep(0.42, 0.52, n2.b * (0.35 + h * 0.75))) * smoothstep(0.05, 0.3, h); spray = mix(spray, smoothstep(0.1, 0.9, h) * 0.45, far);
  float t = h + (n2.r - 0.5) * 0.55 + (n3.g - 0.5) * 0.5 + (n1.b - 0.3) * 0.12 + (ray - 0.55) * 0.35 * flank, clot = smoothstep(0.80, 0.98, t);
  gMud = clamp(max(max(wash, spray * 0.95), clot), 0.0, 1.0) * smoothstep(0.0, 0.12, M); gH = (clot * 0.8 + spray * 0.35) * (0.55 + n3.r * 0.6);
  vec3 dust = mix(vec3(0.29, 0.155, 0.082), vec3(0.37, 0.235, 0.14), n2.g), wetM = vec3(0.112, 0.052, 0.025) * (0.62 + n3.r * 0.75), dryM = vec3(0.265, 0.135, 0.066) * (0.55 + n3.r * 0.5 + n2.g * 0.4);
  vec3 mud = mix(mix(dryM, dust, (1.0 - clot) * 0.55), wetM, vDirt.z);
  col.rgb = mix(col.rgb, dust, gDust * 0.88); col.rgb = mix(col.rgb, mud, gMud); col.a = max(col.a, max(gDust * 0.66, gMud * 0.96));
}`;
const F_MAPS = `#include <normal_fragment_maps>
  { float gC = max(gDust * 0.9, gMud); roughnessFactor = mix(roughnessFactor, mix(0.96, 0.34, vDirt.z * gMud), gC); metalnessFactor *= 1.0 - gC;
    if (gMud > 0.01 && length(fwidth(vCar)) < 0.02) { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1); vec2 dh = vec2(dFdx(gH), dFdy(gH)) * 0.0045; vec3 gr = sign(dt) * (dh.x * r1 + dh.y * r2); vec3 gn = abs(dt) * normal - gr; if (dot(gn, gn) > 1e-20) normal = normalize(gn); } }`;

// (kept beside the materials, not on them: a copy of one takes along what's on it, but not its shader)
const DONE = new WeakSet();
/** The layer over a car's material, on top of whatever its shader does already. U: newGrime() for one car; or { uAxle } for a draw of many, each with its own dirt (aDirt; w < 0: a wheel) */
export function addGrime(m, U) {
  if (!m?.isMeshStandardMaterial || DONE.has(m) || m.userData.kind === 'interior') return m; DONE.add(m); const own = !!U.uDirt, was = m.onBeforeCompile, key = m.customProgramCacheKey, glass = /glass|lens|headlight|taillight/.test(m.userData.kind || '') ? 1 : 0;
  m.onBeforeCompile = function (sh, r) {
    was?.call(this, sh, r); sh.uniforms.uNoise3 = { value: noise3() }; sh.uniforms.uAxle = U.uAxle; if (own) sh.uniforms.uDirt = U.uDirt;
    sh.vertexShader = (own ? '' : '#define GRIME_MANY\n') + V_HEAD + sh.vertexShader.replace('#include <begin_vertex>', V_BODY);
    sh.fragmentShader = F_HEAD + "\n" + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n  grime(diffuseColor, ${glass}.0);`).replace('#include <normal_fragment_maps>', F_MAPS)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance *= 1.0 - 0.72 * max(gDust * 0.6, gMud);').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\n  material.clearcoat *= 1.0 - max(gDust * 0.95, gMud);\n#endif');
  };
  m.customProgramCacheKey = function () { return `${key ? key.call(this) : ''}|grime${own ? 1 : 2}${glass}`; }; m.needsUpdate = true; return m;
}

/** Where on the car each corner of a model's meshes is (aCar: metres / 8, in the car's own frame): for the parts of a car that's drawn by itself. root: its body, standing at the origin */
export function placeOnCar(root, k = null) {
  root.updateMatrixWorld(true); const v = new THREE.Vector3(), inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), M = new THREE.Matrix4(); root.traverse((o) => {
    const g = o.geometry; if (!o.isMesh || !g?.attributes.position || g.attributes.aCar) return; const p = g.attributes.position, n = p.count, A = new Int16Array(n * 3); M.multiplyMatrices(inv, o.matrixWorld); let wheel = false; for (let q = o; q && q !== root; q = q.parent) if (/^wheel/.test(q.name)) wheel = true;
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M); if (k) v.multiply(k); if (wheel) v.y = 0.24 + (v.y - 0.32) * 0.3; A[i * 3] = clamp(v.x / 8, -1, 1) * 32767; A[i * 3 + 1] = clamp(v.y / 8, -1, 1) * 32767; A[i * 3 + 2] = clamp(v.z / 8, -1, 1) * 32767; }
    g.setAttribute('aCar', new THREE.BufferAttribute(A, 3, true)); });
}

/** What a drive does to it. d: the Vector4 (dust, mud, wet, seed); speed m/s; soft: how many of its wheels, 0..1, are off the road; wet: the ground, 0..1; rain: falling now */
export function soil(d, dt, speed, soft, wet, rain) {
  const v = Math.min(1, speed / 14), dry = 1 - wet; if (soft > 0 && speed > 1.5) { d.x += dt * v * soft * dry * 0.055; d.y += dt * v * soft * (0.006 + wet * 0.075); } if (speed > 4) d.x += dt * v * dry * 0.0011;   // (even a good road has its dust)
  if (wet > 0.35 && speed > 8 && !soft) d.y += dt * v * 0.0035 * Math.max(0, 0.34 - d.y) * 4;   // (the road's own spray: a little, low down)
  if (rain > 0.1) { d.x -= dt * rain * 0.05; if (!soft) d.y -= dt * rain * (0.004 + v * 0.004); } d.z += (clamp(Math.max(rain, soft ? wet : 0), 0, 1) - d.z) * Math.min(1, dt * (rain > 0.1 || soft && wet > 0.4 ? 0.5 : 0.016)); d.x = clamp(d.x, 0, 1); d.y = clamp(d.y, 0, 1);
}
/** what somebody else's car looks like when one meets it: hardly any is clean, few are filthy; jeeps, lorries, autos and buses more than a new car. [dust, mud, more mud on a wet day, seed] */
export function usual(type, seed) { const r = (k) => { const s = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); }, hard = /thar|jeep|bolero|lorry|truck|pickup|bus|ksrtc|icv|tractor|auto/.test(type) ? 1 : /scooter|bike|commuter|bullet/.test(type) ? 0.55 : 0.25, a = r(1), b = r(2); return new Float32Array([clamp(0.1 + a * a * 0.5 + hard * 0.22 * r(3), 0, 1), clamp(b ** 2.2 * (0.42 + hard * 0.34), 0, 0.85), (0.16 + hard * 0.16) * r(4), r(5) * 9]); }
