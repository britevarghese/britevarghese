// The one material of Kerala's houses close to (VillaPlans.js): it knows from each corner what the surface is - plaster that has seen some monsoons, teak, Mangalore tiles, glass with somebody's curtains behind
// it, split stone, interlocking pavers with grass in the joints, granite, steel, leaves, lamps - and draws it so, with its relief. The light by each house's door lights what's near it after dark.
import * as THREE from 'three';
import { GROUND_NOISE, groundNoise, RELIEF_GLSL } from '../renderer/Materials.js';

const FRAG = `
varying vec2 vQ; varying vec3 vVC, vPl, vNl; varying vec4 vKd, vLp; uniform float uWet, uNight, uGlow; float rH = 0.0, rR = 0.85, rM = 0.0; vec3 rE = vec3(0.0);
void villa(inout vec3 col) {
  int k = int(vKd.x + 0.5); float p = vKd.y / 255.0, sd = vKd.z; vec2 q = vQ; float fp = max(length(dFdx(q)), length(dFdy(q))), near = 1.0 - smoothstep(0.003, 0.014, fp), mid = 1.0 - smoothstep(0.02, 0.09, fp); col = vVC * vVC;
  if (k == 0 || k == 13) {   /* plaster (p: how many monsoons since it was painted), paint */
    float a = mFbm(q * 0.7 + sd), g = mNoise(q * 19.0 + sd); if (k == 0) { float run = smoothstep(0.5, 0.88, mNoise(vec2(q.x * 3.7 + sd, q.y * 0.19)) * 0.72 + mNoise(vec2(q.x * 13.0, q.y * 0.5 + sd)) * 0.38); col = mix(col, col * vec3(0.5, 0.52, 0.47), run * (0.05 + 0.62 * p)); col *= 1.0 - 0.1 * p * (a - 0.4); float sp = 1.0 - smoothstep(0.05, 0.42 + 0.3 * mNoise(vec2(q.x * 2.1 + sd, 2.0)), q.y); col = mix(col, vec3(0.26, 0.15, 0.09), sp * (0.1 + 0.5 * p)); }
    col *= 0.965 + 0.07 * g * mid; rH = (a * 0.0035 + mNoiseH(mod(q, 64.0) * 43.0) * 0.0005 * near) * mid; rR = k == 0 ? 0.88 : 0.55; }
  else if (k == 1 || k == 14 || k == 11) {   /* teak: a beam; boards (their width along v); the underside of the eaves, rafters across it */
    float bw = k == 14 ? 0.13 : k == 11 ? 0.11 : 3.0, b = floor(q.y / bw), f = fract(q.y / bw), h = mHash(vec2(b, sd + 3.0)); vec2 g = vec2(q.x * 1.7 + h * 31.0, q.y * 46.0); float gr = mNoise(g) * 0.6 + mNoise(g * vec2(2.3, 2.7) + 9.0) * 0.4, fig = mNoise(vec2(q.x * 0.9 + h * 17.0, q.y * 7.0));
    col *= (0.74 + 0.36 * h * step(0.5, float(k != 1)) + 0.18 * float(k == 1)) * mix(1.0, 0.72 + 0.5 * gr, mid) * (0.86 + 0.26 * fig); float jt = k == 1 ? 0.0 : (1.0 - smoothstep(0.02, 0.07 + fp / bw, min(f, 1.0 - f))); col *= 1.0 - 0.6 * jt * mid; rH = -0.004 * jt * mid + gr * 0.0006 * near; rR = 0.42 + 0.14 * gr;
    if (k == 11) { float rf = smoothstep(0.42, 0.44, abs(fract(q.x / 0.62) - 0.5)); col *= mix(0.72, 1.1, rf); rH += rf * 0.012 * mid; rE = vec3(1.0, 0.56, 0.2) * uGlow * p * exp(-q.y * 2.1) * 1.5 * (0.45 + col * 3.0); } }
  else if (k == 2) { mid = 1.0 - smoothstep(0.07, 0.24, fp);   /* Mangalore tiles: 24 cm by 31, two flutes each, every course lying on the one below it */
    float rw = q.y / 0.31, r = floor(rw), fr = fract(rw), cx = q.x / 0.24 + 0.5 * mod(r, 2.0), c = floor(cx), fc = fract(cx), h = mHash(vec2(c, r) + sd), old = mFbm(q * 0.35 + sd); float fl = abs(sin(fc * 6.2832)); 
    col *= mix(1.0, 0.66 + 0.68 * h, 0.35 + 0.65 * mid); col = mix(col, col * vec3(0.5, 0.47, 0.45), smoothstep(0.45, 0.8, old) * (0.25 + 0.6 * p)); col = mix(col, vec3(0.075, 0.085, 0.035), smoothstep(0.66, 0.86, mFbm(q * 1.1 + 40.0) + 0.12 * (1.0 - fr)) * p * 0.8);
    float lap = 1.0 - smoothstep(0.0, 0.1 + fp * 2.0, fr), jn = 1.0 - smoothstep(0.0, 0.06 + fp * 3.0, min(fc, 1.0 - fc)); col *= mix(0.86, (1.0 - 0.72 * lap * (1.0 - smoothstep(0.03, 0.2, fp) * 0.5)) * (1.0 - 0.4 * jn) * (0.74 + 0.4 * fl), mid); rH = ((1.0 - fr) * 0.026 + fl * 0.014 - jn * 0.009) * (1.0 - smoothstep(0.018, 0.06, fp)); rR = 0.93 - 0.08 * h; }
  else if (k == 3) {   /* a window: q across it and up it, 0..1; p: whose curtains, and whether anybody's in */
    float r1 = fract(p * 7.31 + sd * 0.137), r2 = fract(p * 13.7 + sd * 0.311), r3 = fract(p * 29.3 + sd * 0.71), open = r1 < 0.25 ? 0.0 : 0.16 + 0.34 * r2, d = min(q.x, 1.0 - q.x), cur = 1.0 - smoothstep(open - 0.012, open + 0.012, d); if (r1 < 0.12) cur = 1.0; float fold = 0.5 + 0.5 * sin(q.x * 95.0 + 5.0 * mNoise(vec2(q.x * 9.0, sd)) + r2 * 6.0);
    vec3 cc = r3 < 0.4 ? vec3(0.62, 0.56, 0.44) : r3 < 0.7 ? vec3(0.66, 0.65, 0.62) : r3 < 0.85 ? vec3(0.36, 0.28, 0.2) : vec3(0.3, 0.38, 0.4); vec3 room = vec3(0.030, 0.026, 0.022) * (0.6 + 1.4 * q.y); col = mix(room, cc * (0.34 + 0.4 * fold), cur * 0.92);
    float lit = step(1.0 - 0.58 * uNight, r2 * 0.6 + r1 * 0.4) * uGlow;   /* (fewer of them the later it is) */ vec3 warm = r3 < 0.8 ? vec3(1.0, 0.62, 0.28) : vec3(0.8, 0.9, 1.0); rE = warm * lit * mix(0.55 + 0.75 * smoothstep(0.1, 0.95, q.y), (0.5 + 0.35 * fold) * 0.95, cur); rR = 0.05; }
  else if (k == 4) {   /* ledge stone: thin courses of split stone, each its own length, colour and depth */
    float y = q.y / 0.085, r = floor(y + 0.0), fy = fract(y), l = 0.2 + 0.26 * mHash(vec2(r, 5.0 + sd)), x = q.x / l + mHash(vec2(r, 9.0)) * 7.0, c = floor(x), fx = fract(x), h = mHash(vec2(c, r + 13.0)), h2 = mHash(vec2(c + 31.0, r)); vec3 st = mix(mix(vec3(0.42, 0.33, 0.23), vec3(0.5, 0.45, 0.37), h), vec3(0.27, 0.25, 0.23), step(0.72, h2)); col = st * col * 1.9 * (0.72 + 0.5 * mNoise(q * 21.0 + h * 9.0) * mid + 0.1);
    float jt = max(1.0 - smoothstep(0.03, 0.13 + fp * 8.0, min(fy, 1.0 - fy)), 1.0 - smoothstep(0.01, 0.045 + fp * 4.0, min(fx, 1.0 - fx))); col *= 1.0 - 0.7 * jt * mid; rH = (h2 * 0.022 + mNoiseH(q * 23.0) * 0.008) * (1.0 - jt) * mid; rR = 0.86; }
  else if (k == 5) {   /* paving. p < 0.3 blocks in running bond; < 0.6 big slabs with grass between; < 0.8 setts of all sizes; else zigzag interlock */
    vec2 sz = p < 0.3 ? vec2(0.3, 0.15) : p < 0.6 ? vec2(0.92, 0.46) : p < 0.8 ? vec2(0.42, 0.28) : vec2(0.22, 0.11); vec2 w = q; if (p >= 0.8) { w = vec2(q.x + 0.018 * (abs(fract(q.y / 0.055) - 0.5) - 0.25) * 4.0 * 0.5, q.y); } vec2 b = w / sz; float r = floor(b.y); b.x += p >= 0.6 && p < 0.8 ? mHash(vec2(r, 3.0)) : 0.5 * mod(r, 2.0); if (p >= 0.6 && p < 0.8) { float m = floor(b.x / 2.0); b.x = mHash(vec2(m, r + 50.0)) > 0.55 ? b.x : m * 2.0 + (b.x - m * 2.0) * 0.5; } vec2 c = floor(b), f = fract(b); float h = mHash(c + sd);
    vec2 e = min(f, 1.0 - f) * sz; float ew = p < 0.6 && p >= 0.3 ? 0.028 : 0.0045, jt = 1.0 - smoothstep(ew, ew + 0.004 + fp, min(e.x, e.y)), dirt = mFbm(q * 0.55 + 3.0); col *= (0.74 + 0.46 * h) * (0.86 + 0.24 * mNoise(q * 27.0)) * (0.82 + 0.3 * dirt); vec3 jc = p < 0.6 && p >= 0.3 ? mix(vec3(0.05, 0.085, 0.02), vec3(0.13, 0.17, 0.05), mNoise(q * 57.0)) : mix(vec3(0.12, 0.085, 0.055), vec3(0.06, 0.08, 0.03), smoothstep(0.5, 0.75, dirt)); col = mix(col, jc, jt * mix(0.55, 1.0, mid)); col = mix(col, vec3(0.2, 0.125, 0.08), smoothstep(0.6, 0.85, dirt) * 0.25);
    rH = ((1.0 - jt) * 0.006 + h * 0.0015 + mNoiseH(mod(q, 64.0) * 37.0) * 0.0012 * near) * mid; rR = 0.82; col *= 1.0 - 0.45 * uWet; rR = mix(rR, 0.3, uWet * 0.9); }
  else if (k == 6) { rR = 0.34; rM = 0.75; }
  else if (k == 7) { float g = mNoise(mod(q, 64.0) * 130.0), g2 = mNoise(q * 61.0); col *= mix(1.0, 0.5 + 1.2 * smoothstep(0.5, 0.9, g) + 0.35 * g2, near * 0.85 + 0.1); rR = 0.36; }
  else if (k == 8) { if (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > 0.3) discard; rR = 0.03; col = vec3(0.35, 0.42, 0.43); }
  else if (k == 9) { float m = abs(q.x) * 2.0; col *= (0.4 + 0.6 * q.y) * (0.72 + 0.4 * m); col = mix(col, col * vec3(1.5, 1.35, 0.7), smoothstep(0.85, 1.0, q.y) * 0.5); rR = 0.82; }
  else if (k == 10) { rE = col * (0.02 + 5.0 * uGlow); rR = 0.3; }
  else if (k == 12) {   /* lattice: pierced screens and carved rails; p the pattern's size */
    float s = 0.09 + 0.1 * p; vec2 g = fract(q / s) - 0.5; float hole = 1.0 - smoothstep(0.31, 0.34 + fp / s, max(length(g), (abs(g.x) + abs(g.y)) * 0.86)); if (hole > 0.5 && fp < s * 0.35) discard; col *= 1.0 - 0.55 * hole; rR = 0.6; }
  /* the lamp by the door: on whatever's near it, by how it faces it */
  if (vLp.w > 0.0 && uGlow > 0.0) { vec3 d = vLp.xyz - vPl; float r2 = dot(d, d); if (r2 < 90.0) { float nl = clamp(dot(normalize(vNl), d / sqrt(r2 + 1e-3)) * 0.75 + 0.25, 0.0, 1.0); rE += col * vec3(1.0, 0.63, 0.32) * uGlow * vLp.w * nl * 5.2 / (0.55 + r2) * (1.0 - smoothstep(45.0, 90.0, r2)); } }
}`;

/** The material of them all. fine: with the relief (not on the low presets) */
export function villaMaterial(fine = true, look = null) {
  const m = new THREE.MeshStandardMaterial({ name: 'klVilla', color: 0xffffff, roughness: 0.8, side: THREE.FrontSide }), u = m.userData.u = { uWet: { value: 0 }, uNight: { value: 0 }, uGlow: { value: 0 } }; if (look?.villaLook) { look.villaLook(m, u); return m; }
  m.customProgramCacheKey = () => 'klVilla' + (fine ? 'F' : '');
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u, { uN: groundNoise() });
    sh.vertexShader = 'attribute vec2 aQ; attribute vec4 aC, aD, aL; varying vec2 vQ; varying vec3 vVC, vPl, vNl; varying vec4 vKd, vLp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vQ = aQ * 0.001; vVC = aC.rgb; vKd = aD; vPl = position * 0.001; vNl = normal; vLp = aL;');
    sh.fragmentShader = GROUND_NOISE + FRAG + '\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n  villa(diffuseColor.rgb);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * rR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = rM;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += rE;').replace('#include <normal_fragment_maps>', `if (vKd.x > 8.5 && vKd.x < 9.5) normal *= faceDirection;\n${fine ? RELIEF_GLSL : ''}`)
      // (leaves scatter: at a glance along them a low sun stood on them white)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n  if (vKd.x > 8.5 && vKd.x < 9.5) { material.specularColor *= 0.25; material.specularF90 = 0.1; }');
  };
  return m;
}

/** the arrays Kit.done() gives, as a mesh's geometry (in millimetres: the mesh is scaled by a thousandth). lamp: [x, y, z, how strong], the light by the door */
function drop() { this.array = null; }
// (floats: for the renderer that takes no whole numbers for places - WebGPU's)
export function villaGeometry(A, lamp, floats = false) {
  if (floats) { const n = A.P.length / 4, P = new Float32Array(n * 3); for (let i = 0; i < n; i++) { P[i * 3] = A.P[i * 4]; P[i * 3 + 1] = A.P[i * 4 + 1]; P[i * 3 + 2] = A.P[i * 4 + 2]; } A = { ...A, P, U: Float32Array.from(A.U), D: Float32Array.from(A.D) }; }
  const g = new THREE.InstancedBufferGeometry(); g.instanceCount = 1; g.setAttribute('position', new THREE.BufferAttribute(A.P, floats ? 3 : 4)); g.setAttribute('normal', new THREE.BufferAttribute(A.N, 4, true)); g.setAttribute('aQ', new THREE.BufferAttribute(A.U, 2)); g.setAttribute('aC', new THREE.BufferAttribute(A.C, 4, true)); g.setAttribute('aD', new THREE.BufferAttribute(A.D, 4));
  g.setAttribute('aL', new THREE.InstancedBufferAttribute(new Float32Array(lamp || [0, 0, 0, 0]), 4)); g.setIndex(new THREE.BufferAttribute(A.I, 1)); const lo = new THREE.Vector3(...A.lo), hi = new THREE.Vector3(...A.hi); g.boundingBox = new THREE.Box3(lo, hi); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
  if (!floats) for (const a of [...Object.values(g.attributes), g.index]) a.onUpload(drop);   // (on the graphics card now: 20 MB less in the game's own memory)
  return g;
}
