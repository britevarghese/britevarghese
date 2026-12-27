// Shared material library for the world. A handful of materials are reused by every chunk
// (keeps draw calls & shader programs low). Night/wetness state updates these in place.
import * as THREE from 'three';
import * as TX from './Textures.js';
import { carEnv } from '../vehicles/CarMaterials.js';
import { lerp } from '../core/util.js';

// World-space surface breakup for big tiled ground materials (road, sidewalk): a second rotated sample of
// the albedo blended in by noise hides the texture repeat, low-frequency tone/roughness variation reads as
// age and resurfacing, and (roads) rain collects in world-space puddles instead of a repeating pattern.
const MACRO_GLSL = `
  varying vec3 vWPos;
  uniform float uMacro, uWet, uPuddles;
  float mHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float mNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mHash(i), mHash(i + vec2(1, 0)), f.x), mix(mHash(i + vec2(0, 1)), mHash(i + vec2(1, 1)), f.x), f.y);
  }
  float mSq(float x) { return x * x; }   // (pow() of a negative number isn't one, on some cards)
float mFbm(vec2 p) { return mNoise(p) * 0.55 + mNoise(p * 2.13 + 3.1) * 0.3 + mNoise(p * 4.37 + 7.7) * 0.15; }
`;
function addMacro(mat, { macro = 0.12, puddles = 0 } = {}) {
  const uniforms = { uMacro: { value: macro }, uWet: { value: 0 }, uPuddles: { value: puddles } };
  mat.userData.macro = uniforms;
  mat.customProgramCacheKey = () => 'macro' + (puddles > 0 ? 'P' : '');
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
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

function addFacadeGrade(mat, def = null) {
  const deep = !!def?.plaster;
  // Kerala's buildings stand on terrain: their height above the base comes from the facade uv (v = height /
  // 8 floors of the texture), not from world y
  const gradeUv = { value: 0 }, floorsH = { value: 24.8 };
  mat.userData.gradeUv = gradeUv; mat.userData.floorsH = floorsH;
  mat.customProgramCacheKey = () => 'facadeGrade' + (deep ? (def.shop ? 'DS' : 'D') : '');
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uGradeUv = gradeUv; sh.uniforms.uFloorsH = floorsH;
    sh.vertexShader = 'varying vec3 vWPos;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    const std = mat.isMeshStandardMaterial;
    if (deep && std) sh.vertexShader = 'varying vec3 vWNf;\n' + sh.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n  vWNf = mat3(modelMatrix) * objectNormal;');
    sh.fragmentShader = 'uniform float uGradeUv, uFloorsH;\n' + MACRO_GLSL.replace('uniform float uMacro, uWet, uPuddles;', '') + sh.fragmentShader.replace('#include <map_fragment>', `${deep && std ? DEEP(def) + '\n' + deepTex('map_fragment') + '\n  diffuseColor.rgb *= mix(1.0, 0.5, fReveal) * fTop;' : '#include <map_fragment>'}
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
  }`);
    if (deep && std) {
      sh.fragmentShader = 'varying vec3 vWNf;\n' + sh.fragmentShader;
      for (const c of ['roughnessmap_fragment', 'metalnessmap_fragment', 'emissivemap_fragment', 'normal_fragment_maps']) sh.fragmentShader = sh.fragmentShader.replace(`#include <${c}>`, deepTex(c));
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
    Object.assign(sh.uniforms, uniforms);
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

// Kerala's roads: the ribbon's uv runs across the road (u 0..1) and along it (v * 7 m). On top of the shared
// asphalt: polished, oil-darkened tyre tracks in each lane, repair patches, hairline cracks, the odd pothole
// (full of water in the rain), ragged edges where the tarmac crumbles into the laterite verge, puddles in the
// ruts. uWear: how hard the road is used (highways polish more, lanes crack and crumble more).
export function keralaRoadMaterial(base) {
  const u = { uWet: { value: 0 }, uMacro: { value: 0.16 }, uPuddles: { value: 1 } };
  const m = new THREE.MeshStandardMaterial({ name: 'klRoad', map: base.map, normalMap: base.normalMap, normalScale: base.normalScale?.clone(), roughnessMap: base.roughnessMap, roughness: 1, metalness: 0, envMapIntensity: 0.4 });
  m.userData.u = u;
  m.customProgramCacheKey = () => 'klRoad';
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    // (vFine: where on the ground, exactly. A hundred and more kilometres from the origin a float holds a place only to a
    // centimetre and a half, and the stone and the cracks, finer than that, came out as a faint square grid half a metre
    // across over the whole road. From the tile's own corner, and the tile's place among four, it's a tenth of a millimetre)
    sh.vertexShader = 'attribute float junc;\nvarying float vJunc;\nvarying vec3 vWPos;\nvarying vec2 vFine;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz; vJunc = junc; vFine = transformed.xz + mod(modelMatrix[3].xz, 8000.0);');
    sh.fragmentShader = 'varying float vJunc;\nvarying vec2 vFine;\n' + MACRO_GLSL + sh.fragmentShader
      .replace('#include <map_fragment>', `
  float mN1 = mFbm(vWPos.xz * 0.06), mN2 = mFbm(vWPos.xz * 0.012 + 11.0);
  float ru = vMapUv.x, along = vMapUv.y * 7.0;
  // ragged, crumbling edges: the verge shows through (not inside junctions, where the strips overlap)
  float edge = mix(min(ru, 1.0 - ru) - 0.07 * mFbm(vec2(along * 0.45, ru * 9.0) + 3.0), 0.5, smoothstep(0.2, 0.8, vJunc));
  if (edge < 0.004) discard;
  vec4 mA = texture2D(map, vMapUv);
  vec4 mB = texture2D(map, mat2(0.8, -0.6, 0.6, 0.8) * vMapUv * 0.71 + vec2(0.37, 0.13));
  diffuseColor *= mix(mA, mB, smoothstep(0.3, 0.7, mN1));
  diffuseColor.rgb *= (1.0 - uMacro) + uMacro * 1.6 * mN2 + (mN1 - 0.5) * uMacro * 0.5;
  // tyre tracks (two per lane) polished darker; an oily drip line between them
  float tr = 0.0;
  tr += exp(-mSq((ru - 0.16) / 0.05)) + exp(-mSq((ru - 0.34) / 0.05)) + exp(-mSq((ru - 0.66) / 0.05)) + exp(-mSq((ru - 0.84) / 0.05));
  float oil = (exp(-mSq((ru - 0.25) / 0.035)) + exp(-mSq((ru - 0.75) / 0.035))) * smoothstep(0.35, 0.75, mFbm(vec2(along * 0.35, ru * 2.0) + 9.0));
  diffuseColor.rgb *= 1.0 - 0.09 * tr - 0.16 * oil;
  // repair patches: squarish, fresher (darker) or old and greyed
  vec2 cell = floor(vFine / 4.0), fc = fract(vFine / 4.0);
  float pr = mHash(cell + 7.3);
  float inPatch = step(0.83, pr) * step(0.12, fc.x) * step(fc.x, 0.88 - 0.4 * mHash(cell + 1.7)) * step(0.15, fc.y) * step(fc.y, 0.9 - 0.4 * mHash(cell + 4.1));
  diffuseColor.rgb *= mix(1.0, pr > 0.92 ? 0.72 : 1.14, inPatch);
  // hairline cracks (and crazing at the edges)
  vec2 cw = vFine + 0.35 * vec2(mFbm(vFine * 1.7), mFbm(vFine * 1.7 + 40.0));
  float ck = abs(mFbm(cw * 0.42 + 21.0) - 0.5), cr = mFbm(vWPos.xz * 0.05 + 2.0) + (0.1 - min(edge, 0.1)) * 3.0;
  float crack = (1.0 - smoothstep(0.0, 0.0045 + fwidth(ck), ck)) * smoothstep(0.5, 0.68, cr) * (0.35 + 0.65 * mNoise(vFine * 2.3));
  // where the surface has given way (the worn edges, a tired patch): the crazed plates of old tarmac
  float cz = smoothstep(0.62, 0.8, cr);
  if (cz > 0.01) {
    vec2 gv = cw * 3.4, gi = floor(gv), gf = fract(gv); float d1 = 8.0, d2 = 8.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 o = vec2(float(i), float(j)), r = o + vec2(mHash(gi + o), mHash(gi + o + 17.0)) - gf; float dd = dot(r, r); if (dd < d1) { d2 = d1; d1 = dd; } else d2 = min(d2, dd); }
    float gap = sqrt(d2) - sqrt(d1); crack = max(crack, (1.0 - smoothstep(0.02, 0.05 + fwidth(gap), gap)) * cz * 0.8);
  }
  diffuseColor.rgb *= 1.0 - 0.3 * crack;
  // the stone in it: chippings a centimetre or so across, seen close to
  { float cd = 1.0 - smoothstep(6.0, 26.0, distance(cameraPosition, vWPos)); if (cd > 0.01) { vec2 gp = mod(vFine, 64.0); float st = mNoise(gp * 74.0) * 0.6 + mNoise(gp * 31.0 + 5.0) * 0.4; diffuseColor.rgb *= 1.0 + (st - 0.5) * 0.55 * cd * (1.0 - 0.6 * uWet); } }
  // (tarmac is a warm grey: the sky's light alone made it blue)
  diffuseColor.rgb *= vec3(1.06, 1.0, 0.92);
  // dust blown on near the verge
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.26, 0.19, 0.13), (1.0 - smoothstep(0.0, 0.07, edge)) * 0.5 * (1.0 - uWet));
  // potholes: rare dark bowls
  float ph = smoothstep(0.8, 0.86, mFbm(vFine * 0.55 + 31.0)) * step(0.72, mHash(floor(vFine / 9.0) + 2.0));
  diffuseColor.rgb *= 1.0 - 0.5 * ph;
  float kPot = ph, kTrack = tr;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  roughnessFactor *= (0.92 + 0.16 * mN1) * (1.0 - 0.12 * kTrack);
  if (uWet > 0.0) {
    // standing water: in the potholes, along the ruts, in the low spots
    float pd = max(kPot, smoothstep(0.6, 0.7, mFbm(vWPos.xz * 0.09 + 5.0)) * (0.6 + 0.4 * kTrack)) * uWet;
    roughnessFactor = mix(roughnessFactor, 0.03, pd);
    diffuseColor.rgb *= 1.0 - pd * 0.35;
  }`);
  };
  return m;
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
    if (!lowEnd) this.facades.forEach((m, i) => addFacadeGrade(m, TX.FACADE_DEF[i]));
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
