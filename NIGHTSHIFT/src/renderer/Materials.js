// Shared material library for the world. A handful of materials are reused by every chunk
// (keeps draw calls & shader programs low). Night/wetness state updates these in place.
import { WILD, WILD_HEAD, WILD_CUT } from '../offroad/Hole.js';
import * as THREE from 'three';
import * as TX from './Textures.js';
import { carEnv } from '../vehicles/CarMaterials.js';
import { lerp } from '../core/util.js';
import { MIRROR, mirrorA } from './AirPass.js';
import { SKYM } from './Haze.js';

// World-space surface breakup for big tiled ground materials (road, sidewalk): a second rotated sample of
// the albedo blended in by noise hides the texture repeat, low-frequency tone/roughness variation reads as
// age and resurfacing, and (roads) rain collects in world-space puddles instead of a repeating pattern.
let NT = null;
const noiseU = () => { if (!NT) { const n = 256, D = new Uint8Array(n * n); let q = 40503; for (let i = 0; i < D.length; i++) { q = (q * 16807) % 2147483647; D[i] = (q >> 11) & 255; } NT = new THREE.DataTexture(D, n, n, THREE.RedFormat); NT.wrapS = NT.wrapT = THREE.RepeatWrapping; NT.minFilter = NT.magFilter = THREE.LinearFilter; NT.unpackAlignment = 1; NT.needsUpdate = true; } return { value: NT }; };
const MACRO_GLSL = `
  varying vec3 vWPos;
  uniform float uMacro, uWet, uPuddles;
  // (the numbers it's made of read from a small picture of them: one look for a noise where four sines were worked out, over every pixel of the road)
  uniform sampler2D uN;
  float mHash(vec2 p) { return texelFetch(uN, ivec2(mod(p, 256.0)), 0).r; }
  float mNoise(vec2 p) { vec2 i = floor(p), f = p - i; return texture2D(uN, (i + f * f * (3.0 - 2.0 * f) + 0.5) / 256.0).r; }
  // (as a height, which a slope is worked out from: a card reads between two points of a picture in 256 steps, and those came out as facets)
  float mNoiseH(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); return mix(mix(mHash(i), mHash(i + vec2(1, 0)), f.x), mix(mHash(i + vec2(0, 1)), mHash(i + vec2(1, 1)), f.x), f.y); }
  float mSq(float x) { return x * x; }   // (pow() of a negative number isn't one, on some cards)
float mFbm(vec2 p) { return mNoise(p) * 0.55 + mNoise(p * 2.13 + 3.1) * 0.3 + mNoise(p * 4.37 + 7.7) * 0.15; }
`;
function addMacro(mat, { macro = 0.12, puddles = 0 } = {}) {
  const uniforms = { uMacro: { value: macro }, uWet: { value: 0 }, uPuddles: { value: puddles } };
  mat.userData.macro = uniforms;
  mat.customProgramCacheKey = () => 'macro' + (puddles > 0 ? 'P' : '');
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms, { uN: noiseU() });
    sh.vertexShader = 'varying vec3 vWPos;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = MACRO_GLSL + sh.fragmentShader
      .replace('#include <map_fragment>', `
  float mN1 = mFbm(vWPos.xz * 0.06), mN2 = mFbm(vWPos.xz * 0.012 + 11.0);
  #ifdef USE_MAP
    vec4 mA = texture2D(map, vMapUv);
    vec4 mB = texture2D(map, mat2(0.8, -0.6, 0.6, 0.8) * vMapUv * 0.71 + vec2(0.37, 0.13));
    vec4 sampledDiffuseColor = mix(mA, mB, smoothstep(0.3, 0.7, mN1));
    diffuseColor *= sampledDiffuseColor;
  #endif
  diffuseColor.rgb *= (1.0 - uMacro) + uMacro * 1.6 * mN2 + (mN1 - 0.5) * uMacro * 0.5;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  roughnessFactor *= 0.92 + 0.16 * mN1;
  if (uPuddles > 0.0 && uWet > 0.0) {
    float pd = smoothstep(0.58, 0.68, mFbm(vWPos.xz * 0.09 + 5.0)) * uWet;
    roughnessFactor = mix(roughnessFactor, 0.03, pd);
    diffuseColor.rgb *= 1.0 - pd * 0.35;
  }`);
  };
  return mat;
}

// Facades: every building of a style shares one texture, so vary it in world space: per-block tone and
// hue shifts, darker weathering near the street (splash-back grime + ambient occlusion where the wall meets
// the pavement) and a faint roof-line fade. Emissive windows are untouched.
// Kerala's painted walls (def.plaster): the windows drawn on them are set back into the wall. Where a pixel falls in a
// window (they are on a known grid: 8 to the texture's width and height) the eye's line is carried on to the glass,
// 16 cm in, and what is there is drawn; where it meets the side of the opening first, that is plaster in shade.
const DEEP = (def) => { const x0 = (1 - def.winW) / 2, y0 = 0.55 * (1 - def.winH), f = (v) => v.toFixed(4); return `
  vec2 fUv = vMapUv, fDx = dFdx(vMapUv), fDy = dFdy(vMapUv); float fReveal = 0.0, fTop = 1.0;
  {
    vec3 Nw = normalize(vWNf + vec3(1e-6)), Vw = normalize(cameraPosition - vWPos); float vn = dot(Vw, Nw);
    vec2 g = vMapUv * 8.0, c = floor(g), f = g - c; float dist = distance(cameraPosition, vWPos), near = 1.0 - smoothstep(35.0, 70.0, dist);
    if (abs(Nw.y) < 0.3 && vn > 0.06 && near > 0.01 && f.x > ${f(x0)} && f.x < ${f(1 - x0)} && f.y > ${f(y0)} && f.y < ${f(y0 + def.winH)}${def.shop ? ' && mod(c.y, 8.0) > 0.5' : ''}) {
      vec2 off = vec2(dot(Vw, vec3(Nw.z, 0.0, -Nw.x)) / ${f(def.colW)}, Vw.y / ${f(def.floorH)}) / vn * 0.16 * near, h = f - off;
      if (h.x < ${f(x0)} || h.x > ${f(1 - x0)} || h.y < ${f(y0)} || h.y > ${f(y0 + def.winH)}) { fReveal = near; fUv = (c + vec2(0.5, 0.93)) / 8.0; }
      else { fUv = (c + h) / 8.0; fTop = mix(1.0, 0.45 + 0.55 * smoothstep(0.0, 0.16, ${f(y0 + def.winH)} - h.y), near); }
    }
  }`; };
const deepTex = (chunk) => THREE.ShaderChunk[chunk].replace(/texture2D\( (\w+), v\w+Uv \)/g, 'textureGrad( $1, fUv, fDx, fDy )');

// A painted house after some monsoons: black-green runs down from every ledge and from the coping, the paint gone chalky in patches and off altogether here and there (grey cement under it), red earth splashed up
// its foot by the rain off the eaves, moss over that. How much of it, by the house: some were painted last month. fH: the plaster's own unevenness, in metres, for a relief under a low sun
const WEATHERED_LITE = (def) => `
    if (fwidth(h) < 0.11) { float al = vMapUv.x * ${(8 * def.colW).toFixed(2)}, agd = smoothstep(0.22, 0.78, blk2 * 0.7 + blk * 0.35); vec2 g8 = fract(vMapUv * 8.0); float win = step(${((1 - def.winW) / 2 - 0.02).toFixed(3)}, g8.x) * step(g8.x, ${(1 - (1 - def.winW) / 2 + 0.02).toFixed(3)}) * step(${(0.55 * (1 - def.winH) - 0.02).toFixed(3)}, g8.y) * step(g8.y, ${(0.55 * (1 - def.winH) + def.winH + 0.02).toFixed(3)});
      float run = smoothstep(0.4, 0.8, mNoise(vec2(al * 3.3, h * 0.17 + 5.0))) * (0.35 + 0.65 * smoothstep(0.15, 0.95, fract(h / ${def.floorH.toFixed(3)}))) * (0.2 + 0.5 * agd) * (1.0 - win); diffuseColor.rgb *= mix(vec3(1.0), vec3(0.38, 0.42, 0.36), run);
      if (h < 1.6) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.105, 0.062), (1.0 - smoothstep(0.12, 0.75 + 0.5 * mNoise(vec2(al * 1.9, 3.0)), h)) * (0.34 + 0.3 * agd)); }`;
const WEATHERED = (def) => `
    { float al = vMapUv.x * ${(8 * def.colW).toFixed(2)} + vWPos.y * 0.0, fl = h / ${def.floorH.toFixed(3)}, up = fract(fl), agd = smoothstep(0.22, 0.78, blk2 * 0.7 + blk * 0.35), wfp = max(fwidth(al), fwidth(h)), wn = 1.0 - smoothstep(0.02, 0.09, wfp); vec2 wq = vec2(al, h);
      float win = 0.0; { vec2 g8 = fract(vMapUv * 8.0); win = step(${((1 - def.winW) / 2 - 0.02).toFixed(3)}, g8.x) * step(g8.x, ${(1 - (1 - def.winW) / 2 + 0.02).toFixed(3)}) * step(${(0.55 * (1 - def.winH) - 0.02).toFixed(3)}, g8.y) * step(g8.y, ${(0.55 * (1 - def.winH) + def.winH + 0.02).toFixed(3)}); }
      float w1 = mFbm(wq * 0.55 + 17.0), run = smoothstep(0.52, 0.86, mNoise(vec2(al * 3.3, h * 0.17 + 5.0)) * 0.7 + mNoise(vec2(al * 11.0, h * 0.4)) * 0.4) * (0.35 + 0.65 * smoothstep(0.15, 0.95, up));
      vec3 c0 = diffuseColor.rgb; float soil = run * (0.22 + 0.55 * agd) * (1.0 - win);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.36, 0.4, 0.34), soil);
      float chalk = smoothstep(0.45, 0.75, w1) * agd; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.8 + 0.09, chalk * 0.45 * (1.0 - win));
      float bareN = mFbm(wq * 0.9 + 31.0) * 0.75 + mNoise(wq * 7.0) * 0.25, off = smoothstep(0.74, 0.77, bareN + 0.1 * agd - 0.05 * smoothstep(1.0, 4.0, h)) * (1.0 - win); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.27, 0.255, 0.235) * (0.7 + 0.6 * mNoise(wq * 19.0)), off * 0.85 * wn);
      float sp = (1.0 - smoothstep(0.12, 0.75 + 0.5 * mNoise(vec2(al * 1.9, 3.0)), h + (mNoise(wq * 8.0) - 0.5) * 0.4)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.105, 0.062), sp * (0.34 + 0.3 * agd)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.062, 0.03), (1.0 - smoothstep(0.0, 0.34, h)) * smoothstep(0.42, 0.7, w1) * 0.75);
      diffuseColor.rgb *= mix(1.0, 0.93 + 0.14 * mNoise(mod(wq, 64.0) * 43.0), wn * (1.0 - win)); fH = (mFbm(wq * 2.3) * 0.006 + mNoise(mod(wq, 64.0) * 21.0) * 0.0011 - off * 0.004) * wn * (1.0 - win); }`;
function addFacadeGrade(mat, def = null, full = true) {
  const deep = !!def?.plaster;
  // Kerala's buildings stand on terrain: their height above the base comes from the facade uv (v = height /
  // 8 floors of the texture), not from world y
  const gradeUv = { value: 0 }, floorsH = { value: 24.8 };
  mat.userData.gradeUv = gradeUv; mat.userData.floorsH = floorsH;
  mat.customProgramCacheKey = () => 'facadeGrade' + (def?.plaster ? (full ? 'W' : 'w') + def.colW + '_' + def.floorH : '') + (deep ? (def.shop ? 'DS' : 'D') : '');
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uN = noiseU(); sh.uniforms.uGradeUv = gradeUv; sh.uniforms.uFloorsH = floorsH;
    sh.vertexShader = 'varying vec3 vWPos;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    const std = mat.isMeshStandardMaterial;
    if (deep && std) sh.vertexShader = 'varying vec3 vWNf;\n' + sh.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n  vWNf = mat3(modelMatrix) * objectNormal;');
    sh.fragmentShader = 'uniform float uGradeUv, uFloorsH;\nfloat fH = 0.0;\n' + MACRO_GLSL.replace('uniform float uMacro, uWet, uPuddles;', '') + sh.fragmentShader.replace('#include <map_fragment>', `${deep && std ? DEEP(def) + '\n' + deepTex('map_fragment') + '\n  diffuseColor.rgb *= mix(1.0, 0.5, fReveal) * fTop;' : '#include <map_fragment>'}
  {
    float blk = mNoise(vWPos.xz * 0.018 + 3.0), blk2 = mNoise(vWPos.xz * 0.018 + 41.0);
    diffuseColor.rgb *= 0.86 + 0.26 * blk;
    diffuseColor.rgb *= mix(vec3(1.04, 0.99, 0.94), vec3(0.95, 0.99, 1.05), blk2);
    #ifdef USE_MAP
    float h = mix(vWPos.y, vMapUv.y * uFloorsH, uGradeUv);
    #else
    float h = vWPos.y;
    #endif
    float grime = (1.0 - smoothstep(0.0, 3.2, h)) * (0.55 + 0.45 * mFbm(vec2(vWPos.x + vWPos.z, h) * vec2(0.9, 3.0)));
    diffuseColor.rgb *= 1.0 - 0.28 * grime;
    diffuseColor.rgb *= mix(0.62, 1.0, smoothstep(0.0, 1.4, h));
    ${def?.plaster ? (full ? WEATHERED : WEATHERED_LITE)(def) : ''}
  }`);
    if (deep && std) {
      sh.fragmentShader = 'varying vec3 vWNf;\n' + sh.fragmentShader;
      for (const c of ['roughnessmap_fragment', 'metalnessmap_fragment', 'emissivemap_fragment', 'normal_fragment_maps']) sh.fragmentShader = sh.fragmentShader.replace(`#include <${c}>`, deepTex(c) + (c === 'normal_fragment_maps' && def.plaster && full ? '\n  { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1) * faceDirection; vec3 gr = sign(det) * (dFdx(fH) * r1 + dFdy(fH) * r2); normal = normalize(abs(det) * normal - gr + normal * 1e-10); }' : ''));
    }
  };
  return mat;
}

// Plain painted masonry (Kerala's compound walls, kerbs: vertex colours, no texture): in world space, plaster blotches
// and fine grain, the dark streaks the monsoon leaves running down a wall (algae from the coping), and the same grain
// as relief under the light.
export function addSurfaceGrain(mat, { stain = 0.5, bump = 1 } = {}) {
  const uniforms = { uStain: { value: stain }, uGrainBump: { value: bump } };
  mat.userData.grain = uniforms;
  mat.customProgramCacheKey = () => 'grain';
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms, { uN: noiseU() });
    // (vFine: see keralaRoadMaterial. Relief worked out from places a centimetre and a half apart came out in facets)
    sh.vertexShader = 'varying vec3 vWPos;\nvarying vec2 vFine;\nvarying vec3 vWN;\n' + sh.vertexShader
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n  vWN = normalize(mat3(modelMatrix) * objectNormal);')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz; vFine = transformed.xz + mod(modelMatrix[3].xz, 8000.0);');
    sh.fragmentShader = 'uniform float uStain, uGrainBump;\nvarying vec2 vFine;\nvarying vec3 vWN;\n' + MACRO_GLSL.replace('uniform float uMacro, uWet, uPuddles;', '') + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  float grainH = 0.0;   // (metres)
  {
    float wall = 1.0 - abs(vWN.y);
    // along the wall and up it; flat on the ground
    vec2 wt = normalize(vec2(vWN.z, -vWN.x) + vec2(1e-5, 0.0)), q = wall < 0.5 ? vFine : vec2(dot(vFine, wt), vWPos.y);
    float g1 = mFbm(q * 1.7), g2 = mNoise(q * 11.0), gd = 1.0 - smoothstep(5.0, 24.0, distance(cameraPosition, vWPos));
    float grit = mNoise(mod(q, 64.0) * 58.0);
    // (only as fine as a pixel can show: low headlights on the ground 15 m off lit one pixel's slope and not the next's,
    // and the verge was peppered with black)
    float fp = max(length(dFdx(q)), length(dFdy(q)));
    grainH = g1 * 0.012 * (1.0 - smoothstep(0.08, 0.3, fp)) + g2 * 0.005 * (1.0 - smoothstep(0.015, 0.05, fp));
    // a bare laterite wall (red earth's colour): cut blocks, 40 cm by 20, laid in courses, each its own shade, the rough
    // stone pitted all over, dark in the joints
    float red = step(0.5, wall) * smoothstep(1.7, 2.1, diffuseColor.r / max(diffuseColor.g, 0.004));
    if (red > 0.0) {
      vec2 bq = q / vec2(0.4, 0.2); bq.x += 0.5 * mod(floor(bq.y), 2.0) + 0.12 * mHash(vec2(floor(bq.y), 3.0));
      vec2 bi = mod(floor(bq), 512.0), bf = fract(bq), be = min(bf, 1.0 - bf) * vec2(0.4, 0.2);
      float fw = max(fwidth(q.x), fwidth(q.y)), jt = (1.0 - smoothstep(0.004, 0.012 + fw, min(be.x, be.y) + (g2 - 0.5) * 0.006)) * (0.012 / (0.012 + fw));
      float pit = smoothstep(0.62, 0.85, mNoise(mod(q, 64.0) * 34.0)) * gd;
      diffuseColor.rgb *= mix(1.0, (0.74 + 0.5 * mHash(bi + 5.0)) * (1.0 - 0.45 * pit) * (1.0 - 0.6 * jt), red);
      grainH += red * (0.01 * (1.0 - jt) - 0.004 * pit);
    }
    diffuseColor.rgb *= 1.0 + (grit - 0.5) * (wall < 0.5 ? 0.5 : 0.22) * gd;   // (grit)
    diffuseColor.rgb *= (0.84 + 0.28 * g1) * (0.93 + 0.14 * g2);
    float streak = smoothstep(0.5, 0.86, mNoise(vec2(q.x * 2.7, q.y * 0.33 + 3.0))) * (0.5 + 0.5 * mNoise(q * vec2(6.0, 1.3) + 9.0));
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.36, 0.4, 0.34), streak * uStain * step(0.5, wall));
  }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  {
    vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
    vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
    float det = dot(sx, r1) * faceDirection;
    vec3 grad = sign(det) * (dFdx(grainH) * r1 + dFdy(grainH) * r2) * uGrainBump;
    normal = normalize(abs(det) * normal - grad + normal * 1e-10);   // (never of nothing: that isn't a number, and one such pixel blacked out the frame)
  }`);
  };
  return mat;
}

// Kerala's roads: the ribbon's uv runs across the road (u 0..1) and along it (v * 7 m). Old tarmac as it is up close: grey stone chippings standing out of the black binder, worn smooth and pale where the
// wheels run, an oily strip between them, repair patches with a lip, cracks and crazed plates, the odd pothole; red laterite dust blown on in tongues from the verge and lying in every hollow. All of it with
// a height of its own (rH, metres), so a low sun rakes across it, and each thing as rough as it is: the wheel tracks shine a little toward the light, dust doesn't. In the rain dark and glossy, the water
// standing in the ruts and the low places. fine: with the relief (not on the low presets).
export function keralaRoadMaterial(base, fine = true) {
  const u = { uWet: { value: 0 }, uMacro: { value: 0.16 }, uPuddles: { value: 1 }, uTime: { value: 0 }, uRainK: { value: 0 } };
  const m = new THREE.MeshStandardMaterial({ name: 'klRoad', map: base.map, normalMap: fine ? null : base.normalMap, normalScale: base.normalScale?.clone(), roughness: 1, metalness: 0, envMapIntensity: 0.85 });
  m.userData.u = u;
  m.customProgramCacheKey = () => 'klRoad' + (fine ? 'F' : '');
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u, { uN: noiseU(), uMirror: MIRROR, ...SKYM });
    // (vFine: where on the ground, exactly. A hundred and more kilometres from the origin a float holds a place only to a
    // centimetre and a half, and the stone and the cracks, finer than that, came out as a faint square grid half a metre
    // across over the whole road. From the tile's own corner, and the tile's place among four, it's a tenth of a millimetre)
    sh.vertexShader = 'attribute float junc;\nvarying float vJunc;\nvarying vec3 vWPos;\nvarying vec2 vFine;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz; vJunc = junc; vFine = transformed.xz + mod(modelMatrix[3].xz, 8000.0);');
    sh.fragmentShader = `${fine ? '#define ROAD_FINE\n' : ''}uniform float uTime, uRainK, uMirror;\nuniform vec3 uHorS, uHorA, uTop;\nuniform vec2 uSun2;\nfloat kMir = 0.0;\nvarying float vJunc;\nvarying vec2 vFine;\nfloat rH = 0.0, rR = 0.9, rPd = 0.0;\n` + MACRO_GLSL + sh.fragmentShader
      .replace('#include <map_fragment>', `
  float mN1 = mFbm(vWPos.xz * 0.06), mN2 = mFbm(vWPos.xz * 0.012 + 11.0);
  float ru = vMapUv.x, along = vMapUv.y * 7.0, fp = max(length(dFdx(vFine)), length(dFdy(vFine))), junc = smoothstep(0.2, 0.8, vJunc);
  float kNear = 1.0 - smoothstep(0.004, 0.016, fp), kMid = 1.0 - smoothstep(0.03, 0.16, fp);
  // ragged, crumbling edges: the verge shows through (not inside junctions, where the strips overlap)
  float e0 = min(ru, 1.0 - ru), edge = mix(e0 - 0.07 * mFbm(vec2(along * 0.45, ru * 9.0) + 3.0), 0.5, junc);
  if (edge < 0.004) discard;
  vec4 mA = texture2D(map, vMapUv);
  vec4 mB = texture2D(map, mat2(0.8, -0.6, 0.6, 0.8) * vMapUv * 0.71 + vec2(0.37, 0.13));
  diffuseColor *= mix(mA, mB, smoothstep(0.3, 0.7, mN1));
  // the older the paler: the black goes out of tarmac in a few years of sun
  float old = smoothstep(0.2, 0.75, mN2 * 0.75 + mN1 * 0.3), vM = mNoise(vFine * 0.9 + 7.0);
  diffuseColor.rgb *= mix(0.92, 1.42, old) * (0.86 + 0.28 * vM) * (0.93 + 0.14 * mN1);
  // tyre tracks (two per lane), and the oily drip line between them
  float tr = exp(-mSq((ru - 0.16) / 0.05)) + exp(-mSq((ru - 0.34) / 0.05)) + exp(-mSq((ru - 0.66) / 0.05)) + exp(-mSq((ru - 0.84) / 0.05)); tr *= (1.0 - junc) * (0.6 + 0.4 * mN1 + 0.25 * vM);
  float oil = (exp(-mSq((ru - 0.25) / 0.035)) + exp(-mSq((ru - 0.75) / 0.035))) * smoothstep(0.35, 0.75, ${fine ? 'mFbm' : 'mNoise'}(vec2(along * 0.35, ru * 2.0) + 9.0)) * (1.0 - junc);
  diffuseColor.rgb *= 1.0 + 0.1 * tr - 0.3 * oil;
  // repair patches: squarish, fresher (darker) or old and greyed, a sealed lip round them
  vec2 cell = floor(vFine / 4.0), fc = fract(vFine / 4.0), pa = vec2(0.12, 0.15), pb = vec2(0.88 - 0.4 * mHash(cell + 1.0), 0.9 - 0.4 * mHash(cell + 4.0));
  float pr = mHash(cell + 7.0); vec2 pe = min(fc - pa, pb - fc); float pd0 = min(pe.x, pe.y) * 4.0 + (mNoise(vFine * 5.0) - 0.5) * 0.05, inPatch = step(0.83, pr) * smoothstep(0.0, 0.02 + fp, pd0), lip = step(0.83, pr) * (1.0 - smoothstep(0.015, 0.05 + fp, abs(pd0)));
  diffuseColor.rgb *= mix(1.0, pr > 0.92 ? 0.5 : 1.16, inPatch) * (1.0 - 0.45 * lip * kMid);
  // hairline cracks (and crazing at the edges)
  vec2 cw = vFine + 0.35 * ${fine ? 'vec2(mFbm(vFine * 1.7), mFbm(vFine * 1.7 + 40.0))' : 'vec2(mNoise(vFine * 1.7), mNoise(vFine * 1.7 + 40.0))'};
  float ck = abs(mFbm(cw * 0.42 + 21.0) - 0.5), cr = mFbm(vWPos.xz * 0.05 + 2.0) + (0.1 - min(edge, 0.1)) * 3.0;
  float crack = (1.0 - smoothstep(0.0, 0.0045 + fwidth(ck), ck)) * smoothstep(0.5, 0.68, cr) * (0.35 + 0.65 * mNoise(vFine * 2.3));
  // where the surface has given way (the worn edges, a tired patch): the crazed plates of old tarmac
  float cz = smoothstep(0.62, 0.8, cr);
  if (cz > 0.01) {
    vec2 gv = cw * 3.4, gi = floor(gv), gf = fract(gv); float d1 = 8.0, d2 = 8.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 o = vec2(float(i), float(j)), r = o + vec2(mHash(gi + o), mHash(gi + o + 17.0)) - gf; float dd = dot(r, r); if (dd < d1) { d2 = d1; d1 = dd; } else d2 = min(d2, dd); }
    float gap = sqrt(d2) - sqrt(d1); crack = max(crack, (1.0 - smoothstep(0.02, 0.05 + fwidth(gap), gap)) * cz * 0.8);
  }
  crack *= 1.0 - inPatch; diffuseColor.rgb *= 1.0 - 0.55 * crack;
  // potholes: rare bowls, down to the stone and the red earth under it
  float phN = mFbm(vFine * 0.55 + 31.0), ph = smoothstep(0.78, 0.88, phN) * step(0.72, mHash(floor(vFine / 9.0) + 2.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.085, 0.055) * (0.6 + 0.8 * mNoise(vFine * 9.0)), ph * 0.85);
  // the stone in it: chippings a centimetre or so across, seen close to; most of them bare where the wheels have worn the black off
  float stn = 0.5;
  if (kNear > 0.01) { vec2 gp = mod(vFine, 64.0); ${fine ? 'stn = mNoiseH(gp * 118.0) * 0.6 + mNoiseH(gp * 57.0 + 5.0) * 0.4;' : 'stn = mNoise(gp * 62.0);'}
    float bare = smoothstep(0.5 - 0.1 * tr, 0.8, stn); diffuseColor.rgb *= mix(1.0, mix(0.8, 1.27, bare) * (0.9 + 0.2 * mNoise(gp * 173.0)), kNear * (1.0 - 0.45 * inPatch) * (1.0 - 0.5 * uWet)); }
  // (tarmac is a warm grey: the sky's light alone made it blue)
  diffuseColor.rgb *= vec3(1.07, 1.0, 0.91);
  // laterite dust: tongues of it from the verge, a film where no wheel sweeps, the cracks full of it. Wet, it's a brown stain
  float tong = 0.03 + 0.15 * ${fine ? 'mFbm' : 'mNoise'}(vec2(along * 0.22, step(0.5, ru) * 9.0) + 17.0) + 0.05 * mNoise(vec2(along * 1.7, ru * 6.0)), dust = mix(1.0 - smoothstep(tong * 0.25, tong, edge), 0.0, junc) * (0.45 + 0.75 * mNoise(vFine * 3.1));
  dust = clamp(dust * 0.85 + smoothstep(0.5, 0.8, mN1) * 0.1 * (1.0 - min(1.0, tr)) + crack * 0.3 + (stn < 0.5 ? 0.1 * kNear * (1.0 - min(1.0, tr)) : 0.0) * smoothstep(0.3, 0.7, vM), 0.0, 0.9);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.225, 0.143, 0.092) * (0.8 + 0.4 * vM), vec3(0.085, 0.05, 0.03), uWet), dust * (1.0 - 0.55 * uWet));
  rR = mix(mix(0.9, 0.66, min(1.0, tr) * 0.8 + 0.1 * stn), 0.5, oil * 0.8); rR = mix(rR, 0.97, dust);
  // water: a film over it all, standing in the potholes, along the ruts and in the low spots
  if (uWet > 0.0) {
    rPd = max(ph, smoothstep(0.55, 0.66, mFbm(vWPos.xz * 0.09 + 5.0) + 0.05 * tr + 0.06 * (mNoise(vFine * 1.3) - 0.5) + 0.1 * crack)) * uWet;
    diffuseColor.rgb *= mix(1.0, 0.5, uWet) * (1.0 - rPd * 0.45); rR = mix(mix(rR, 0.36 + 0.16 * dust - 0.06 * min(1.0, tr), uWet * 0.92), 0.025, rPd);
  }
  #ifdef ROAD_FINE
  rH = (stn * 0.0022 * kNear * (1.0 - 0.5 * inPatch) + (mNoiseH(vFine * 1.6) * 0.007 + mNoiseH(vFine * 5.3 + 3.0) * 0.0028) * kMid - 0.0035 * crack * kMid + 0.004 * lip * kMid - 0.045 * ph + dust * mNoiseH(vFine * 14.0) * 0.003 * kMid) * (1.0 - rPd);
  // (rain falling into the standing water: rings going out, each from its own place at its own time)
  if (rPd > 0.3 && uRainK > 0.05 && fp < 0.03) for (int k = 0; k < 2; k++) { vec2 rp = vFine * (3.3 + float(k) * 1.9) + float(k) * 11.0, ri = floor(rp), rf = fract(rp) - 0.5; float rt = fract(uTime * 1.35 + mHash(ri + float(k) * 31.0)); vec2 rc = rf - 0.24 * (vec2(mHash(ri + 3.0), mHash(ri + 8.0)) * 2.0 - 1.0); float rd = length(rc) - rt * 0.42; rH += rPd * uRainK * 0.0012 * (1.0 - rt) * sin(clamp(rd * 60.0, -6.283, 6.283)) * (1.0 - smoothstep(0.0, 0.105, abs(rd))); }
  #endif`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * rR;')
      .replace('#include <normal_fragment_maps>', `${fine ? '' : '#include <normal_fragment_maps>\n'}
  #ifdef ROAD_FINE
  { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1) * faceDirection; vec3 grad = sign(det) * (dFdx(rH) * r1 + dFdy(rH) * r2); normal = normalize(abs(det) * normal - grad + normal * 1e-10); }
  #endif`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
  { ${mirrorA('kMir')} }`)
      // wet: what it shows of the sky, the film by its rough, broken shine, the standing water like glass; the houses and the trees in it are the picture's own (AirPass)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  if (uWet > 0.0) { kMir = uWet * mix(0.42 * (1.0 - 0.6 * dust), 1.0, rPd); vec3 wV = normalize(cameraPosition - vWPos), wN = normalize((vec4(normal, 0.0) * viewMatrix).xyz), wR = reflect(-wV, wN); float wF = 0.02 + 0.98 * pow(1.0 - clamp(dot(wN, wV), 0.0, 1.0), 5.0), wE = abs(wR.y) + 0.05 * (1.0 - rPd);
    vec3 wK = mix(mix(uHorA, uHorS, smoothstep(-0.6, 0.55, dot(wR.xz / max(length(wR.xz), 1e-3), uSun2))), uTop, pow(smoothstep(0.0, 0.5, wE), 0.8)); totalEmissiveRadiance += wK * wF * kMir * mix(0.55, 1.0, uMirror); diffuseColor.rgb *= 1.0 - wF * kMir; }`)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
  #ifdef RE_IndirectSpecular
  radiance *= 1.0 - kMir;
  #endif`);
  };
  return m;
}

// What the ground shaders share: the place on the ground to a tenth of a millimetre (vFine: see keralaRoadMaterial), and a relief worked out from a height rH
const FINE_V = (sh) => { sh.vertexShader = 'varying vec3 vWPos;\nvarying vec2 vFine;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz; vFine = transformed.xz + mod(modelMatrix[3].xz, 8000.0);'); };
const RELIEF = `
  { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1) * faceDirection; vec3 grad = sign(det) * (dFdx(rH) * r1 + dFdy(rH) * r2); normal = normalize(abs(det) * normal - grad + normal * 1e-10); }`;
// (for the other makers of ground and walls: kerala/VillaKit.js)
export const GROUND_NOISE = MACRO_GLSL.replace('varying vec3 vWPos;', '').replace('uniform float uMacro, uWet, uPuddles;', ''), groundNoise = noiseU, RELIEF_GLSL = RELIEF;
// red earth and what lies on it: ground (vec3), its height; q the place, near/mid how much of the fine and the middling can be seen, wet 0..1
const EARTH = `
  vec3 earth(vec2 q, float near, float mid, float wet, float packed, inout float hh, inout float rr) {
    float a = mFbm(q * 0.35 + 3.0), b = mNoiseH(q * 2.1), c = mNoiseH(mod(q, 64.0) * 9.0), g = mNoiseH(mod(q, 64.0) * 47.0);
    vec3 col = mix(vec3(0.165, 0.086, 0.047), vec3(0.262, 0.163, 0.105), clamp(a * 0.7 + b * 0.35 + packed * 0.3 - 0.1, 0.0, 1.0)) * (0.82 + 0.36 * mix(0.5, c, mid)) * (0.86 + 0.28 * mix(0.5, g, near));
    hh += b * 0.011 * mid * (1.0 - 0.5 * packed) + c * 0.0045 * mid * (1.0 - 0.6 * packed) + g * 0.0012 * near;
    // gravel: laterite nodules and road stone, a thumb's width down to a grain, more of it where nothing rolls
    vec2 sq = mod(q, 64.0) * 18.0, si = floor(sq), sf = fract(sq) - 0.5; float r0 = mHash(si + 3.0), sz = 0.14 + 0.3 * mHash(si + 11.0); vec2 so = (vec2(mHash(si + 5.0), mHash(si + 23.0)) - 0.5) * 0.5; float sd = length((sf - so) * vec2(1.0, 0.75 + 0.6 * mHash(si + 29.0)));
    float st = step(0.7 + 0.2 * packed + 0.3 * smoothstep(0.35, 0.7, a), r0) * (1.0 - smoothstep(sz * 0.8, sz, sd)) * mid * mid; vec3 sc = mix(vec3(0.15, 0.07, 0.042), vec3(0.3, 0.265, 0.225), step(0.68, mHash(si + 41.0))) * (0.7 + 0.6 * mHash(si + 47.0));
    col = mix(col, sc, st); hh += st * 0.006 * sqrt(max(0.0, 1.0 - sd / sz)) * sz * 2.0;
    col *= mix(1.0, 0.38, wet); rr = mix(mix(0.97, 0.88, packed), 0.5, wet * 0.8);
    return col;
  }
  // grass coming up through it, in tufts: how much there is here
  float weeds(vec2 q, float want, float near) { float t = mFbm(q * 1.3 + 50.0) * 0.6 + mNoise(q * 5.1) * 0.25 + mNoise(mod(q, 64.0) * 31.0) * 0.15; return smoothstep(1.0 - want, 1.0 - want + 0.13, t); }
  vec3 blade(vec2 q, float near) { float n = mNoise(mod(q, 64.0) * vec2(83.0, 29.0)), m = mFbm(q * 0.6 + 8.0); return mix(vec3(0.04, 0.062, 0.016), vec3(0.135, 0.165, 0.05), n * 0.6 + m * 0.4) * mix(1.0, 0.7 + 0.6 * n, near); }
  // fallen leaves: jack, mango, rubber - brown and yellow, each its own way round
  float leaf(vec2 q, float want, out vec3 lc) { vec2 p = mod(q, 64.0) * 4.6, i = floor(p), f = fract(p) - 0.5; float r = mHash(i + 71.0); lc = mix(vec3(0.16, 0.085, 0.035), vec3(0.4, 0.27, 0.07), mHash(i + 83.0) * mHash(i + 89.0)); if (r > want) return 0.0; float a = mHash(i + 97.0) * 6.283; vec2 o = f - (vec2(mHash(i + 101.0), mHash(i + 103.0)) - 0.5) * 0.45; o = vec2(o.x * cos(a) + o.y * sin(a), -o.x * sin(a) + o.y * cos(a)); float l = 0.22 + 0.13 * mHash(i + 107.0), w = 0.36 * l * (1.0 - o.x * o.x / (l * l)); lc *= 0.8 + 0.5 * smoothstep(0.0, 0.012, abs(o.y)); return step(abs(o.x), l) * (1.0 - smoothstep(w * 0.85, w + 0.004, abs(o.y))); }
`;

export const EARTH_GLSL = EARTH;

/** An earth road as Kerala's plantations and back lanes have them: two wheel tracks trodden pale and hard, grass and gravel up the middle, soft shoulders running out into the grass; in the rain red mud, with water standing in the ruts */
export function lateriteMaterial(fine = true) {
  const m = new THREE.MeshStandardMaterial({ name: 'klDirt', color: 0x7a5c46, roughness: 1 }), u = m.userData.u = { uWet: { value: 0 } }; m.customProgramCacheKey = () => 'klEarth' + (fine ? 'F' : '');
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u, { uN: noiseU(), uMirror: MIRROR }, WILD); FINE_V(sh); sh.vertexShader = 'varying vec2 vRoad;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vRoad = uv;');
    sh.fragmentShader = 'uniform float uMirror;\nvarying vec2 vRoad;\nvarying vec2 vFine;\nfloat rH = 0.0, rR = 0.95, rPd = 0.0;\n' + MACRO_GLSL.replace('uMacro, uWet, uPuddles', 'uWet') + EARTH + WILD_HEAD + sh.fragmentShader.replace('#include <map_fragment>', `
  ${WILD_CUT.replaceAll('vWp', 'vWPos')}   /* (close by it has its ruts and holes: offroad/WildView.js) */
  { float fp = max(length(dFdx(vFine)), length(dFdy(vFine))), near = 1.0 - smoothstep(0.004, 0.016, fp), mid = 1.0 - smoothstep(0.03, 0.14, fp), ru = vRoad.x, al = vRoad.y * 7.0;
    ru += (mNoise(vec2(al * 0.16, 3.0)) - 0.5) * 0.09; float e = min(vRoad.x, 1.0 - vRoad.x) - 0.09 * mFbm(vec2(al * 0.6, vRoad.x * 7.0)) - 0.035 * mNoise(vFine * 6.0); if (e < 0.0) discard;
    float tr = exp(-mSq((ru - 0.27) / 0.085)) + exp(-mSq((ru - 0.73) / 0.085)); tr *= 0.75 + 0.4 * mNoise(vec2(al * 0.4, 9.0));
    vec3 c = earth(vFine, near, mid, uWet, tr, rH, rR); rH -= tr * 0.05 * mid + tr * 0.012 * sin(al * 9.0 + mNoise(vFine) * 5.0) * 0.12;
    float want = 0.5 * exp(-mSq((ru - 0.5) / 0.11)) + 0.66 * (1.0 - smoothstep(0.02, 0.17, e)); want *= 0.65 + 0.8 * mFbm(vWPos.xz * 0.04 + 7.0); float g = weeds(vFine, clamp(want, 0.0, 0.8), near); c = mix(c, blade(vFine, near), g); rH += g * 0.009 * mid * mid * mNoiseH(mod(vFine, 64.0) * 23.0); rR = mix(rR, 0.85, g);
    vec3 lc; float lf = near > 0.0 || mid > 0.0 ? leaf(vFine, 0.05 + 0.1 * (1.0 - min(1.0, tr)), lc) * mid : 0.0; c = mix(c, lc * mix(1.0, 0.6, uWet), lf); rH += lf * 0.006;
    if (uWet > 0.0) { float pd = smoothstep(0.5, 0.62, mFbm(vec2(al * 0.23, step(0.5, ru) * 7.0) + 13.0)) * smoothstep(0.35, 0.75, tr) * uWet; rPd = pd; c = mix(c, vec3(0.1, 0.052, 0.026), pd * 0.75); rR = mix(rR, 0.04, pd); rH *= 1.0 - pd; }
    diffuseColor.rgb = c; }`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * rR;').replace('#include <normal_fragment_maps>', fine ? RELIEF : '').replace('#include <dithering_fragment>', `#include <dithering_fragment>\n  { ${mirrorA('rPd')} }`);
  };
  return m;
}

/** The strip beside the tar: trodden earth the colour the tile gives it (vertex colours), with gravel, weeds that take over toward its outer side, leaves lying about */
export function vergeMaterial(m) {
  const u = m.userData.u = { uWet: { value: 0 } }; m.customProgramCacheKey = () => 'klVerge';
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u, { uN: noiseU() }, WILD); FINE_V(sh);
    sh.fragmentShader = 'varying vec2 vFine;\nfloat rH = 0.0, rR = 0.95;\n' + MACRO_GLSL.replace('uMacro, uWet, uPuddles', 'uWet') + EARTH + WILD_HEAD + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  ${WILD_CUT.replaceAll('vWp', 'vWPos')}
  { float fp = max(length(dFdx(vFine)), length(dFdy(vFine))), near = 1.0 - smoothstep(0.004, 0.016, fp), mid = 1.0 - smoothstep(0.03, 0.14, fp);
    vec3 v = diffuseColor.rgb; float lum = dot(v, vec3(0.3, 0.55, 0.15)), gv = clamp((v.g - max(v.r, v.b)) * 11.0, 0.0, 1.0); vec3 c = earth(vFine, near, mid, uWet, 0.35, rH, rR) * clamp(lum / 0.17, 0.65, 1.3);   /* (where the tile has it green, more grows on it; its own shade kept) */
    float g = weeds(vFine, clamp(0.16 + 0.55 * mFbm(vWPos.xz * 0.05 + 2.0) + 0.3 * gv, 0.0, 0.86), near); c = mix(c, blade(vFine, near), g); rH += g * 0.009 * mid * mid * mNoiseH(mod(vFine, 64.0) * 23.0);
    vec3 lc; float lf = leaf(vFine, 0.12, lc) * mid; c = mix(c, lc * mix(1.0, 0.6, uWet), lf); rH += lf * 0.006; diffuseColor.rgb = c; }`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * rR;').replace('#include <normal_fragment_maps>', RELIEF);
  };
  return m;
}

// Road paint as it wears: chipped off the stone in flecks, thin where the wheels cross it, grey with tyre dirt, red with dust along its edges. On the lines' own geometry, laid over the road: where it's gone the road shows
export function wornPaint(mat, amount = 0.5) {
  mat.customProgramCacheKey = () => 'wornPaint'; const a = { value: amount };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uN: noiseU(), uWorn: a });
    sh.vertexShader = 'varying vec3 vWPos;\nvarying vec2 vFine;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz; vFine = transformed.xz + mod(modelMatrix[3].xz, 8000.0);');
    sh.fragmentShader = 'uniform float uWorn;\nvarying vec2 vFine;\n' + MACRO_GLSL.replace('uniform float uMacro, uWet, uPuddles;', '') + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  { float fp = max(length(dFdx(vFine)), length(dFdy(vFine))), far = smoothstep(0.01, 0.05, fp), tired = smoothstep(0.25, 0.8, mFbm(vWPos.xz * 0.07 + 5.0)); vec2 q = mod(vFine, 64.0);
    float w = mNoise(q * 2.6) * 0.42 + mNoise(q * 11.0 + 3.0) * 0.3 + mNoise(q * 63.0) * 0.28, th = 1.0 - uWorn * (0.32 + 0.62 * tired);
    if (far < 1.0 && w > mix(th, 1.0, far)) discard;
    float dirt = mNoise(q * 1.1 + 9.0) * 0.5 + mNoise(q * 7.0) * 0.3 + 0.2 * tired;
    diffuseColor.rgb *= mix(vec3(1.0), vec3(0.62, 0.58, 0.52), dirt * 0.75) * (1.0 - far * uWorn * tired * 0.45) * (0.94 + 0.12 * mNoise(q * 90.0)); }`);
  };
  return mat;
}

const _tmpC = new THREE.Color();
export class Materials {
  constructor(preset) {
    this.preset = preset;
    const lowEnd = preset.textureSize <= 256;
    const A = TX.asphalt();
    this.asphaltTex = A;
    this.road = new THREE.MeshStandardMaterial({
      name: 'road', map: A.map, normalMap: lowEnd ? null : A.normalMap, roughnessMap: A.roughnessMap, roughness: 1, metalness: 0,
      normalScale: new THREE.Vector2(0.35, 0.35), color: 0xffffff, envMapIntensity: 0.4,
    });
    if (!lowEnd) addMacro(this.road, { macro: 0.16, puddles: 1 });
    const S = TX.concrete(4, 3, 150);
    this.sidewalk = new THREE.MeshStandardMaterial({ name: 'sidewalk', map: S.map, normalMap: lowEnd ? null : S.normalMap, roughness: 0.92, color: 0xb8b4ac, envMapIntensity: 0.3 });
    if (!lowEnd) addMacro(this.sidewalk, { macro: 0.14 });
    const C = TX.concrete(1, 9, 175);
    this.curb = new THREE.MeshStandardMaterial({ name: 'curb', map: C.map, roughness: 0.85, color: 0xc8c4bc });
    this.concreteWall = new THREE.MeshStandardMaterial({ name: 'concreteWall', map: TX.concrete(2, 13, 140).map, normalMap: lowEnd ? null : TX.concrete(2, 13, 140).normalMap, roughness: 0.9, color: 0x9a9690 });
    this.facades = TX.FACADE_DEF.map((def, i) => {
      const F = TX.facade(i);
      return new THREE.MeshStandardMaterial({
        name: 'facade_' + def.name, map: F.map, emissiveMap: F.emissiveMap, emissive: 0xffffff, emissiveIntensity: 1,
        roughnessMap: F.ormMap, metalnessMap: F.ormMap, roughness: 1, metalness: 1,
        normalMap: lowEnd ? null : F.normalMap, normalScale: new THREE.Vector2(0.8, 0.8), envMapIntensity: def.metal ? 1.2 : 0.6,
        color: def.tint || 0xffffff,
      });
    });
    if (!lowEnd) this.facades.forEach((m, i) => addFacadeGrade(m, TX.FACADE_DEF[i], preset.textureSize > 512));
    for (const m of this.facades) carEnv.use(m);   // (the windows mirror the street they face, as the cars do)
    // far/LOD version: no normal/roughness maps (cheaper)
    this.facadesFar = TX.FACADE_DEF.map((def, i) => {
      const F = TX.facade(i);
      return new THREE.MeshLambertMaterial({ name: 'facadeFar_' + def.name, map: F.map, emissiveMap: F.emissiveMap, emissive: 0xffffff, emissiveIntensity: 1, color: def.tint || 0xffffff });
    });
    if (!lowEnd) this.facadesFar.forEach((m) => addFacadeGrade(m));
    const SF = TX.storefront();
    this.storefront = new THREE.MeshStandardMaterial({ name: 'storefront', map: SF.map, emissiveMap: SF.emissiveMap, emissive: 0xffffff, emissiveIntensity: 1.3, roughness: 0.35, metalness: 0.2 });
    const N = TX.neonAtlas();
    this.neon = new THREE.MeshBasicMaterial({ name: 'neon', map: N.map, color: 0xffffff, toneMapped: false, transparent: false });
    this.markings = new THREE.MeshStandardMaterial({
      name: 'markings', map: TX.markingsAtlas(), transparent: true, roughness: 0.6, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, envMapIntensity: 0.3,
    });
    const RF = TX.roofTex();
    this.roof = new THREE.MeshStandardMaterial({ name: 'roof', map: RF.map, normalMap: lowEnd ? null : RF.normalMap, roughness: 0.95, color: 0x8a8a8a });
    const SH = TX.shingles();
    this.shingles = [0x5a3a30, 0x3a3e44, 0x4a4038, 0x2e3a30, 0x5e5048, 0x383030].map((c, i) => new THREE.MeshStandardMaterial({ name: 'shingles' + i, map: SH.map, normalMap: lowEnd ? null : SH.normalMap, roughness: 0.9, color: c }));
    this.grass = new THREE.MeshStandardMaterial({ name: 'grass', map: TX.grass().map, roughness: 1, color: 0xffffff });
    const D = TX.dirt();
    this.dirt = new THREE.MeshStandardMaterial({ name: 'dirt', map: D.map, normalMap: lowEnd ? null : D.normalMap, roughness: 1 });
    this.water = new THREE.MeshStandardMaterial({ name: 'water', color: 0x0a1418, roughness: 0.08, metalness: 0.3, normalMap: TX.waterNormal(), normalScale: new THREE.Vector2(0.4, 0.4), envMapIntensity: 1.4 });
    const CT = TX.containerTex();
    this.container = new THREE.MeshStandardMaterial({ name: 'container', map: CT.map, normalMap: lowEnd ? null : CT.normalMap, roughness: 0.7, metalness: 0.4, vertexColors: false });
    this.metal = new THREE.MeshStandardMaterial({ name: 'metal', color: 0x4a4e54, roughness: 0.45, metalness: 0.8 });
    this.darkMetal = new THREE.MeshStandardMaterial({ name: 'darkMetal', color: 0x1e2226, roughness: 0.5, metalness: 0.7 });
    this.paintedMetal = new THREE.MeshStandardMaterial({ name: 'paintedMetal', color: 0x2a4a3a, roughness: 0.55, metalness: 0.5 });
    this.yellowMetal = new THREE.MeshStandardMaterial({ name: 'yellowMetal', color: 0xd09a18, roughness: 0.5, metalness: 0.4 });
    this.plastic = new THREE.MeshStandardMaterial({ name: 'plastic', color: 0x1a1a1a, roughness: 0.6 });
    this.orange = new THREE.MeshStandardMaterial({ name: 'orange', color: 0xff5a10, roughness: 0.6 });
    this.white = new THREE.MeshStandardMaterial({ name: 'white', color: 0xdddddd, roughness: 0.6 });
    this.bark = new THREE.MeshStandardMaterial({ name: 'bark', color: 0x3a2c22, roughness: 1 });
    // suburban yards: sectional garage doors, front doors, picket fences, hedges, pools
    this.garageDoor = new THREE.MeshStandardMaterial({ name: 'garageDoor', map: TX.garageDoor(), roughness: 0.8, metalness: 0, color: 0xb8b4ac, envMapIntensity: 0.4 });
    this.frontDoor = new THREE.MeshStandardMaterial({ name: 'frontDoor', map: TX.frontDoor(), roughness: 0.6 });
    this.picket = new THREE.MeshStandardMaterial({ name: 'picket', map: TX.picketFence(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.7 });
    this.hedge = new THREE.MeshStandardMaterial({ name: 'hedge', map: TX.grass().map, color: 0x6f9a52, roughness: 1 });
    this.poolWater = new THREE.MeshStandardMaterial({ name: 'poolWater', color: 0x3fc4dc, roughness: 0.05, metalness: 0.1, normalMap: TX.waterNormal(), normalScale: new THREE.Vector2(0.25, 0.25), envMapIntensity: 1.2, emissive: 0x0a3a48, emissiveIntensity: 0.35 });
    this.shedWood = new THREE.MeshStandardMaterial({ name: 'shedWood', color: 0x8a6a48, roughness: 0.9 });
    this.fenceWood = new THREE.MeshStandardMaterial({ name: 'fenceWood', map: TX.woodFence(), color: 0xb09070, roughness: 0.95, side: THREE.DoubleSide });
    // leaf cards are emitted front+back with crown-space normals, so single-sided is correct
    this.leaves = new THREE.MeshStandardMaterial({ name: 'leaves', map: TX.leaves(), alphaTest: 0.4, roughness: 0.85, color: 0xaebd98 });
    this.lampHead = new THREE.MeshBasicMaterial({ name: 'lampHead', color: 0xffe6b8, toneMapped: false });
    this.lampHeadCool = new THREE.MeshBasicMaterial({ name: 'lampHeadCool', color: 0xd8e8ff, toneMapped: false });
    // rooftop water tanks and storefront awnings
    this.tankWood = new THREE.MeshStandardMaterial({ name: 'tankWood', map: TX.concrete(1, 21, 120).map, roughness: 0.95, color: 0x6a4c36 });
    this.awning = new THREE.MeshStandardMaterial({ name: 'awning', map: TX.awningAtlas(), roughness: 0.9, side: THREE.DoubleSide });
    // traffic signs: faintly self-lit at night to mimic retroreflective sheeting
    const SG = TX.signAtlas();
    this.sign = new THREE.MeshStandardMaterial({ name: 'sign', map: SG, emissiveMap: SG, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.5, metalness: 0.1 });
    // aviation obstruction lights on tall roofs (blink driven by WorldManager)
    this.beacon = new THREE.MeshBasicMaterial({ name: 'beacon', color: 0xff1a0a, toneMapped: false });
    this.glassDark = new THREE.MeshStandardMaterial({ name: 'glassDark', color: 0x0c1218, roughness: 0.05, metalness: 0.6, envMapIntensity: 1.3 });
    // additive light pools on the ground (fake street lighting)
    this.lightPool = new THREE.MeshBasicMaterial({
      name: 'lightPool', map: TX.lightPool(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vertexColors: false, opacity: 0.55, fog: true,
    });
    // wet reflection streaks
    this.streak = new THREE.MeshBasicMaterial({
      name: 'streak', map: TX.streak(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
      polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5, opacity: 0.0,
    });
    this.glow = new THREE.SpriteMaterial({ map: TX.radialGlow(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false, color: 0xffd8a0 });
    this.signalRed = new THREE.MeshBasicMaterial({ color: 0xff2010, toneMapped: false });
    this.signalYellow = new THREE.MeshBasicMaterial({ color: 0xffa010, toneMapped: false });
    this.signalGreen = new THREE.MeshBasicMaterial({ color: 0x20ff80, toneMapped: false });
    this.signalOff = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.3 });
  }

  // called by Environment on time/weather change
  applyEnvironment(state) {
    const night = state.night;
    // interior lights are nearly invisible in daylight, glow at night
    const lit = Math.max(0, night);
    for (const m of this.facades) m.emissiveIntensity = 0.012 + lit * 0.8;
    if (this.klBoards) this.klBoards.emissiveIntensity = lit * 0.5;
    if (this.klBlades) this.klBlades.emissiveIntensity = lit * 0.75;
    for (const m of this.facadesFar) m.emissiveIntensity = 0.012 + lit * 0.8;
    this.storefront.emissiveIntensity = 0.03 + lit * 0.6;
    this.neon.color.setScalar(0.35 + night * 1.6);
    const lamps = night > 0.35 ? 1 : 0.15;
    this.lampHead.color.setRGB(1.0 * lamps * 2.4, 0.9 * lamps * 2.4, 0.72 * lamps * 2.4);
    this.lampHeadCool.color.setRGB(0.85 * lamps * 2.2, 0.92 * lamps * 2.2, 1.0 * lamps * 2.2);
    this.lightPool.opacity = Math.max(0, night - 0.3) * (0.62 + state.wetness * 0.2);
    this.lightPool.visible = night > 0.32;
    // wet roads: lower roughness, stronger env reflection, darker albedo
    const w = state.wetness;
    const wetOK = this.preset.wetReflections;
    this.road.roughnessMap = w > 0.3 ? this.asphaltTex.wetRoughnessMap : this.asphaltTex.roughnessMap;
    this.road.roughness = lerp(1, 0.5, w);
    this.road.color.setScalar(lerp(1, 0.48, w)); // soaked asphalt is roughly half as bright
    this.road.envMapIntensity = lerp(0.35, wetOK ? 1.6 : 0.8, w);
    // (Port Halvern's: grey, worn asphalt, the sky's shine in it cut by the buildings round it. As dark as fresh tar under
    // an open sky, all there was of it to see was the sky's blue)
    if (!this.klRoad) { const d = 1 - w; this.road.color.multiply(_tmpC.setRGB(1 + 0.62 * d, 1 + 0.5 * d, 1 + 0.36 * d)); this.road.envMapIntensity *= 1 - 0.5 * d; }
    this.road.needsUpdate = true;
    if (this.road.userData.macro) this.road.userData.macro.uWet.value = w;
    this.sidewalk.roughness = lerp(0.92, 0.5, w); this.sidewalk.color.setHex(0xb8b4ac).multiplyScalar(lerp(1, 0.7, w));
    this.markings.roughness = lerp(0.6, 0.42, w);
    // road paint is far from pure white (and dims when wet) — keeps lamp-lit dashes from blowing out
    this.markings.color.setScalar(lerp(0.78, 0.6, w));
    this.streak.opacity = wetOK ? w * Math.max(0, night - 0.3) * 0.9 : 0;
    this.streak.visible = this.streak.opacity > 0.01;
    this.glow.opacity = Math.max(0, night - 0.3) * 1.2;
    this.sign.emissiveIntensity = 0.03 + night * 0.22;
  }
}
