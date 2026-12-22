// The surfaces of buildings: what paint, plaster, laterite blocks, brick, corrugated sheet, boards and concrete look like
// after some years of sun and monsoon, drawn in the shader where they stand (no pictures to load). A wall of one flat
// colour reads as a toy; a real one is blotched, streaked where the rain runs down it, and splashed with the ground's own
// earth along its foot.
//
// One shader for every kind (uWea.x says which), so all the buildings share one compiled program. The height above the
// building's own ground comes with the vertices (aH, laid by Landmarks.js's Builder as height + 100: a mesh without it
// reads 0, and has no foot to be splashed).
import * as THREE from 'three';
import { HASH21 } from './ShaderHash.js';

export const KIND = { plaster: 0, block: 1, brick: 2, sheet: 3, boards: 4, concrete: 5, tiles: 6, bark: 7 };

/** The earth splashed up the walls (linear RGB). */
const SPLASH = { value: new THREE.Color(0.19, 0.095, 0.05) };

const VERT_PARS = `#include <common>
attribute float aH;
varying vec3 vWeP;
varying vec3 vWeN;
varying float vWeH;`;
const VERT = `#include <worldpos_vertex>
vWeP = (modelMatrix * vec4(transformed, 1.0)).xyz;
vWeN = mat3(modelMatrix) * objectNormal;
vWeH = aH < 50.0 ? 50.0 : aH - 100.0;`;
const FRAG_PARS = `#include <common>
uniform vec4 uWea;         // the kind; how worn (0-1); how much of the ground's earth on its foot; (spare)
uniform vec3 uSplash;
varying vec3 vWeP;
varying vec3 vWeN;
varying float vWeH;
vec3 weTilt = vec3(0.0);
float weRough = 0.0;
${HASH21}
float weH(vec2 p) { return hash21(p); }
float weNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(weH(i), weH(i + vec2(1, 0)), f.x), mix(weH(i + vec2(0, 1)), weH(i + vec2(1, 1)), f.x), f.y); }
// blocks in courses, each offset half its length from the one under it: x its mortar (1 in the joint), y its own number,
// zw the slope of its rounded edge
vec4 weBlocks(vec2 q, vec2 size, float joint, float px) {
  float row = floor(q.y / size.y), u = q.x / size.x + 0.5 * mod(row, 2.0);
  vec2 id = vec2(floor(u), row), f = vec2(fract(u), fract(q.y / size.y)) - 0.5, d = (0.5 - abs(f)) * size;
  float e = min(d.x, d.y), show = 1.0 - smoothstep(0.25, 0.8, px / (joint * 3.0));
  float m = (1.0 - smoothstep(joint - px * 0.5, joint + px, e)) * show;
  vec2 s = d.x < d.y ? vec2(sign(f.x), 0.0) : vec2(0.0, sign(f.y));
  return vec4(m, weH(id + 0.5), s * (1.0 - smoothstep(joint, joint * 3.0, e)) * show);
}`;
const FRAG = `#include <color_fragment>
{
  vec3 N = normalize(vWeN);
  // along the wall, level, and up it (on a roof: along the eaves, and up the slope); a floor or a flat top as seen from above
  bool flatTop = abs(N.y) > 0.97;
  vec2 t = flatTop ? vec2(1.0, 0.0) : normalize(vec2(-N.z, N.x));
  vec3 T = vec3(t.x, 0.0, t.y), U = flatTop ? vec3(0.0, 0.0, 1.0) : cross(N, -T);
  if (U.y < 0.0) U = -U;
  vec2 q = vec2(dot(vWeP, T), flatTop ? vWeP.z : vWeP.y / max(U.y, 0.05));
  float px = max(length(fwidth(q)), 1e-4), h = vWeH, worn = uWea.y;
  int kind = int(uWea.x + 0.5);
  vec3 c = diffuseColor.rgb;
  float broad = weNoise(q * 0.55 + 3.7), mid = weNoise(q * 2.3 + 11.0), fine = mix(weNoise(q * 14.0), 0.5, smoothstep(0.02, 0.09, px));
  if (kind == 1 || kind == 2) {
    vec4 b = weBlocks(q, kind == 1 ? vec2(0.39, 0.21) : vec2(0.235, 0.078), kind == 1 ? 0.009 : 0.005, px);
    c *= mix(0.8 + 0.4 * b.y, 1.0, smoothstep(0.025, 0.11, px)) * (0.86 + 0.28 * broad);
    // (laterite is full of holes, iron-dark in them)
    if (kind == 1) c *= 1.0 - 0.35 * smoothstep(0.55, 0.8, weNoise(q * 38.0)) * (1.0 - smoothstep(0.008, 0.03, px));
    c = mix(c, vec3(0.3, 0.26, 0.21), b.x * 0.7);
    weTilt = -(T * b.z + U * b.w) * 0.5;
  } else if (kind == 3) {
    // corrugated sheet, its ripples running down the slope 7.6 cm apart, lapped every 80 cm; rust bleeding from the laps
    float k = 82.67, show = 1.0 - smoothstep(0.012, 0.035, px);
    weTilt = T * cos(q.x * k) * 0.55 * show;
    c *= 1.0 - 0.18 * (0.5 - 0.5 * sin(q.x * k)) * show;
    float lap = abs(fract(q.x / 0.8) - 0.5) * 0.8;
    float rust = smoothstep(0.62, 0.85, weNoise(vec2(q.x * 3.1, q.y * 0.35)) * 0.6 + mid * 0.25 + 0.22 * worn + 0.12 * smoothstep(0.34, 0.4, lap));
    c = mix(c, vec3(0.17, 0.07, 0.035) * (0.7 + 0.6 * fine), rust * worn * 0.85);
    weRough = 0.35 * rust * worn;
    c *= 0.88 + 0.2 * broad;
  } else if (kind == 4) {
    // boards 14 cm wide, upright, each its own shade, the grain along them
    float bd = q.x / 0.14, e = abs(fract(bd) - 0.5) * 0.14, show = 1.0 - smoothstep(0.02, 0.07, px);
    c *= mix(1.0, (0.78 + 0.4 * weH(vec2(floor(bd), 3.0))) * (1.0 - 0.6 * smoothstep(0.065 - px, 0.068, e)), show);
    c *= mix(1.0, 0.78 + 0.44 * weNoise(vec2(q.x * 70.0, q.y * 3.0)), 1.0 - smoothstep(0.004, 0.02, px));
    c = mix(c, vec3(dot(c, vec3(0.33))) * 1.25, 0.35 * worn * mid);       // (silvered by the sun)
  } else if (kind == 6) {
    // clay tiles: courses 26 cm up the slope, each tile 20 cm wide, rounded across; the odd one newer, moss in the gaps
    float show = 1.0 - smoothstep(0.05, 0.16, px), row = floor(q.y / 0.26), v = fract(q.y / 0.26), u = q.x / 0.2 + 0.5 * mod(row, 2.0);
    float id = weH(vec2(floor(u), row)), a = fract(u) - 0.5;
    float lip = 1.0 - smoothstep(0.0, 0.14, v), side = smoothstep(0.38, 0.5, abs(a));
    c *= mix(0.86, (0.66 + 0.55 * id) * (1.0 - 0.6 * lip) * (1.0 - 0.45 * side), show);
    weTilt = (T * a * 0.9 - U * (0.18 - 0.5 * lip)) * show;
    c = mix(c, vec3(0.035, 0.035, 0.022), worn * smoothstep(0.5, 0.85, broad * 0.7 + mid * 0.4) * (0.45 + 0.4 * max(lip, side) * show));
  } else if (kind == 7) {
    // round logs: bark and grain along them
    c *= mix(1.0, 0.66 + 0.68 * weNoise(vec2(q.x * 3.0, q.y * 60.0)), 1.0 - smoothstep(0.006, 0.03, px));
    c *= 0.82 + 0.36 * mid;
  } else {
    // plaster and paint (0), concrete (5): blotches, a grain, old patches of repair; the paint thin and chalky in places
    c *= 0.9 + 0.13 * broad + 0.05 * (fine - 0.5);
    float patchy = smoothstep(0.66, 0.7, weNoise(q * 0.9 + 21.0) + 0.08 * (fine - 0.5));
    c = mix(c, c * (kind == 5 ? vec3(0.8) : vec3(0.9, 0.88, 0.84)), patchy * worn);
    weTilt = (T * (weNoise(q * 9.0 + vec2(0.3, 0.0)) - weNoise(q * 9.0)) + U * (weNoise(q * 9.0 + vec2(0.0, 0.3)) - weNoise(q * 9.0))) * 0.16 * (1.0 - smoothstep(0.02, 0.08, px));
  }
  // the rain's marks on a wall: dark runs down it, grey-green with mould, more of them on concrete
  if (kind != 3 && kind != 6 && abs(N.y) < 0.5) {
    // (a few of them, gathered here and there along the wall and dying out down it: evenly spaced, they read as boards)
    float where = smoothstep(0.45, 0.8, weNoise(vec2(q.x * 0.45 + 9.0, q.y * 0.2)));
    float run = smoothstep(0.58, 1.0, weNoise(vec2(q.x * 7.0 + 0.6 * mid, q.y * 0.22 + 5.0)) * 0.6 + weNoise(vec2(q.x * 23.0, q.y * 0.6)) * 0.4);
    c = mix(c, c * vec3(0.45, 0.46, 0.39), run * where * worn * (kind == 5 ? 0.95 : 0.6));
  } else if (flatTop && N.y > 0.0) c = mix(c, c * vec3(0.5, 0.5, 0.42), worn * 0.6 * smoothstep(0.35, 0.8, broad * 0.6 + mid * 0.5));
  // and the ground's earth splashed up its foot, half a metre or so, ragged
  float foot = uWea.z * (1.0 - smoothstep(0.0, 0.35 + 0.75 * mid * weNoise(vec2(q.x * 1.3, 2.0)) + 0.12 * fine, h));
  c = mix(c, uSplash * (0.75 + 0.5 * fine), foot * 0.72);
  diffuseColor.rgb = c;
}`;

/** Give a material the look of what it is made of after years outdoors. worn: 0 (new) to 1; foot: earth splashed up it. */
export function weathered(material, kind, worn = 0.6, foot = 0.8) {
  const uWea = { value: new THREE.Vector4(KIND[kind], worn, foot, 0) };
  material.userData.kind = kind;
  material.customProgramCacheKey = () => 'weathered';
  material.onBeforeCompile = (sh) => {
    sh.uniforms.uWea = uWea; sh.uniforms.uSplash = SPLASH;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', VERT_PARS).replace('#include <worldpos_vertex>', VERT);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', FRAG_PARS)
      .replace('#include <color_fragment>', FRAG)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = min(1.0, roughnessFactor + weRough);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + (viewMatrix * vec4(weTilt, 0.0)).xyz * faceDirection);');
  };
  return material;
}

/** The height above the building's own ground, for its foot (Builder.put): a geometry's y, + 100 (none: 0). */
export function footed(geometry) {
  const p = geometry.attributes.position, h = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) h[i] = p.getY(i) + 100;
  geometry.setAttribute('aH', new THREE.BufferAttribute(h, 1));
  return geometry;
}
