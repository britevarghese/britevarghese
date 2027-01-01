// What the tyres and the hull throw up. A spinning tread flings clods and wet drops of mud along its tangent as it
// lifts off the ground (a rolling one in mud sheds some too); sand goes up in thick sheets off the tread and to the side it is
// pushed, tears into grains, blows away down the wind as dust, and runs down the slope from under the tyre; dust rolls up behind
// a truck on dry ground. In water the tyres throw rooster tails off the tread and sheets out to the sides, a tyre
// driving in splashes, the nose pushes a bow wave up and out, and foam and ripple rings spread on the surface behind.
// Steam, smoke and broken glass go through here too.
//
// One pool of quads, drawn in one call: most face the camera, drops and spray are stretched along their motion,
// rings and foam lie flat on the water (on its surface as drawn: World.waterSurface). Lit by the sun and the sky:
// clods shaded as lumps (wet mud glints), spray and dust as soft volumes that glow when the sun is behind them.
import * as THREE from 'three';
import { HASH21 } from './ShaderHash.js';
import { SURFACE } from '../physics/Surfaces.js';

const MAX = 4000;
export const KIND = { PUFF: 0, CHUNK: 1, DROP: 2, MIST: 3, RING: 4, FOAM: 5, SHARD: 6, FLAME: 8, GLOB: 9, SHEET: 10, SPLASH: 11, SAND: 12, GRAIN: 13, POWDER: 14, SMOKE: 0.25 };
/** What a thing in the air is where it hits the camera's glass (render/Lens.js): mud that sticks, clean water, dry sand and dust, that only films it, or nothing at all (powder snow). */
export const ON_GLASS = { MUD: 0, WATER: 1, DRY: 2, NONE: 3 };

const vert = /* glsl */`
attribute vec2 corner;
attribute vec3 iPos;
attribute vec3 iVel;
attribute vec4 iCol;
attribute vec4 iMisc;
uniform float uStretch;
uniform vec3 uCam;         // how fast the camera goes: what flies is blurred along its way past it
uniform vec4 uLampAt;      // our headlamps: where (between the two), and how bright (0: off); which way
uniform vec3 uLampDir;
varying vec3 vLamp;        // what they light it with
uniform highp sampler2DShadow uSunMap;   // the sun's shadow map (render/Renderer.js), its frame, and whether there is one
uniform mat4 uSunMat;
uniform float uSunOn;
varying float vSun;        // how much of the sun reaches it
float sunAt(vec3 q) { vec4 c = uSunMat * vec4(q, 1.0); vec3 k = c.xyz / c.w; return k.x < 0.0 || k.y < 0.0 || k.z < 0.0 || k.x > 1.0 || k.y > 1.0 || k.z > 1.0 ? 1.0 : textureLod(uSunMap, k, 0.0); }
varying vec2 vUv;
varying vec4 vCol;
varying float vKind;
varying float vSeed;
varying vec3 vWorld;
attribute float iAge;
attribute float iFoot;
varying float vAge;
uniform vec4 uBox;       // where the smoke is worked out as air that flows (render/Smoke.js): its middle, half its side, whether it is (no puff of it there)
varying float vHigh;     // how far over the ground, for what is soft: 0 on it, 1 where it is as thick as it is
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
void main() {
  float size = iMisc.x, kind = iMisc.y, rot = iMisc.z;
  vUv = corner; vCol = iCol; vKind = kind; vSeed = iMisc.w; vAge = iAge;
  vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 camFwd = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
  vec3 wp;
  if (kind > 3.5 && kind < 5.5) {
    // rings and foam lie flat on the water
    float c = cos(rot), s = sin(rot);
    wp = iPos + (vec3(c, 0.0, s) * corner.x + vec3(s, 0.0, -c) * corner.y) * size;
  } else if ((kind > 1.5 && kind < 2.5) || kind > 6.5) {
    // a drop (or a piece of a sheet) streaks along its motion, as the camera sees it
    vec3 v = iVel - uCam;
    v -= dot(v, camFwd) * camFwd;
    float sp = length(v);
    vec3 dir = sp > 0.05 ? v / sp : camUp;
    vec3 side = normalize(cross(camFwd, dir));
    // (a gob of mud pulls out a little; a sheet of it, thrown out broad, hardly)
    float st = kind > 13.5 ? uStretch * 0.5 : kind > 12.5 ? uStretch * 0.8 : kind > 11.5 ? uStretch * 0.3 : kind > 10.5 ? uStretch * 0.55 : kind > 9.5 ? uStretch * 0.4 : kind > 8.5 ? uStretch * 0.75 : uStretch;
    wp = iPos + side * corner.x * size + dir * corner.y * size * (1.0 + sp * st);
  } else {
    float c = cos(rot), s = sin(rot);
    vec2 q = vec2(c * corner.x - s * corner.y, s * corner.x + c * corner.y);
    wp = iPos + (camRight * q.x + camUp * q.y) * size;
  }
  if (kind > 0.1 && kind < 0.4 && uBox.w > 0.5) { vec2 b = abs(wp.xz * 0.35 + iPos.xz * 0.65 - uBox.xy); vCol.a *= smoothstep(uBox.z - 1.5, uBox.z - 0.2, max(b.x, b.y)); }
  // (what comes within a stride of the camera is gone: it hits the glass, render/Lens.js, or passes by, a blur)
  vCol.a *= smoothstep(0.35, 1.1, distance(wp, cameraPosition));
  vWorld = wp;
  // (in the shade of a wood or a wall it is in the shade: lit as in the open, mud and spray flew there as white sparks. Three points of it, for a soft edge)
  vSun = uSunOn > 0.5 ? (sunAt(iPos) + sunAt(iPos + vec3(0.22, 0.18, -0.15)) + sunAt(iPos + vec3(-0.2, 0.3, 0.17))) / 3.0 : 1.0;
  // (a cloud thins to nothing where it comes down to the ground; cut off by it, each had a straight edge across the road)
  vHigh = (kind < 0.5 || (kind > 2.5 && kind < 3.5) || (kind > 11.5 && kind < 12.5) || kind > 13.5) ? (wp.y - iFoot) / clamp(size * 0.5, 0.05, 0.6) : 1e3;
  vLamp = vec3(0.0);
  if (uLampAt.w > 0.0) {
    vec3 w = wp - uLampAt.xyz; float r = max(length(w), 0.4), ca = dot(w / r, uLampDir), sp = smoothstep(0.35, 1.0, ca);
    vLamp = vec3(1.0, 0.9, 0.72) * uLampAt.w * (0.3 * sp * sp + smoothstep(0.9, 0.995, ca)) / (1.0 + 0.035 * r * r);
  }
  vec4 mvPosition = viewMatrix * vec4(wp, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
  #include <fog_vertex>
}`;

const frag = /* glsl */`
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform vec3 uSky;
uniform vec3 uGround;
varying vec2 vUv;
varying vec4 vCol;
varying float vKind;
varying float vSeed;
varying vec3 vWorld;
varying float vAge;
varying float vHigh;
varying float vSun;
varying vec3 vLamp;
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
${HASH21}
float h21(vec2 p) { return hash21(p); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
}
// how thick a gob or a sheet of wet mud is at q (-1 to 1 over its picture, y along the way it flies): a lump thinning to
// its edge, its tail drawn out; for a sheet, a ragged splash, thick in its middle, coming apart into gobs and drops
// round it as it goes (vAge)
float mudTh(vec2 q, float sheet) {
  float n1 = vnoise(vec2(q.x * 3.4, q.y * 2.0) + vSeed * 9.0);
  float body = 1.0 - smoothstep(0.35, 0.98, length(vec2(q.x * (1.0 + 0.45 * smoothstep(0.0, -1.0, q.y)), q.y)));
  if (sheet < 0.5) return body * (0.75 + 0.5 * n1);
  // (strings drawn out along its way, that come apart almost at once: a sheet that held together flew as a big wet stone)
  float n2 = vnoise(vec2(q.x * 9.0, q.y * 2.4) + vSeed * 23.0);
  float core = body * 0.9 + (n1 * 0.4 + n2 * 0.6) * 1.1 - 0.92 - 2.6 * vAge;
  // (what they come apart into: drops of two sizes, one in a cell here and there, thinning out toward its edge)
  // (in a few loose strings along its way, most of the cells empty: one in every cell, it flew as a disc of dots)
  float m = core, thin = length(q), strung = smoothstep(0.42, 0.7, vnoise(vec2(q.x * 3.2 + 0.7 * n1, q.y * 0.9) + vSeed * 41.0));
  for (int i = 0; i < 2; i++) {
    float f = i == 0 ? 4.3 : 9.1;
    vec2 g = (q + (vec2(n1, n2) - 0.5) * 0.35) * vec2(f, f * 0.5) + vSeed * 19.0 + float(i) * 7.7, c = floor(g), j = vec2(h21(c + 3.1), h21(c + 8.7));
    float rd = (0.07 + 0.3 * h21(c + 5.9) * h21(c + 2.2)) * (1.0 - 0.35 * vAge), here = step(h21(c + 12.4) + 0.5 * thin * thin, 0.16 + 0.44 * strung) * (1.0 - smoothstep(0.6, 0.9, thin));
    m = max(m, (1.0 - length((fract(g) - 0.3 - 0.4 * j) * vec2(1.0, 0.8)) / rd) * 0.6 * here);
  }
  return m;
}
// how thick water thrown up is at q, as mudTh: a sheet of it, thin as glass, that tears into strings along its way and
// then to drops of three sizes, the most of them the finest
float waterTh(vec2 q, out float beads) {
  float n1 = vnoise(vec2(q.x * 2.6, q.y * 1.3) + vSeed * 9.0), n2 = vnoise(vec2(q.x * 7.5, q.y * 2.2) + vSeed * 23.0), n3 = vnoise(vec2(q.x * 19.0, q.y * 5.0) + vSeed * 37.0);
  float r = length(q), web = (1.0 - smoothstep(0.15, 1.0, r)) * 0.95 + n1 * 0.4 + n2 * 0.5 + n3 * 0.4 - 1.04 - 2.1 * vAge;
  beads = 0.0;
  for (int i = 0; i < 3; i++) {
    float f = i == 0 ? 6.0 : i == 1 ? 11.0 : 19.0;
    vec2 g = q * vec2(f, f * 0.55) + vSeed * 19.0 + float(i) * 7.7, c = floor(g), j = vec2(h21(c + 3.1), h21(c + 8.7));
    float rd = (0.07 + 0.2 * h21(c + 5.9) * h21(c + 1.3)) * (1.0 - 0.45 * vAge), here = step(h21(c + 12.4) + 0.62 * r * r, 0.62 + 0.12 * float(i)) * (1.0 - smoothstep(0.72, 1.0, r));
    beads = max(beads, (1.0 - smoothstep(0.35, 1.0, length((fract(g) - 0.25 - 0.5 * j) * vec2(1.0, 0.75)) / rd)) * here);
  }
  return web;
}
void main() {
  #include <logdepthbuf_fragment>
  vec2 p = vUv;
  float r = length(p);
  vec3 col = vCol.rgb;
  float a = vCol.a;
  vec3 sunC = uSunCol * vSun, amb = mix(uGround, uSky, 0.62) * mix(0.72, 1.0, vSun) + vLamp;
  vec3 sunV = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
  vec3 viewDir = normalize(vWorld - cameraPosition);
  float behind = max(0.0, dot(viewDir, uSunDir));
  if (vKind > 0.1 && vKind < 0.4) {
    // a tyre's smoke: thick and white where it is made, rolling over itself, its edges frayed into wisps, thinner and greyer as it hangs there (vAge)
    vec2 q = p + (vec2(vnoise(p * 1.5 + vSeed * 31.0 + vAge), vnoise(p * 1.5 + vSeed * 17.0 + 5.0 - vAge)) - 0.5) * 0.75;
    float n1 = vnoise(q * 2.3 + vSeed * 9.0 - vAge * 1.1), n2 = vnoise(q * 5.1 + vSeed * 23.0 + vAge * 1.7), n3 = vnoise(p * 11.0 + vSeed * 51.0), rr = length(q);
    float th = (1.0 - smoothstep(0.0, 1.0, rr)) * 1.3 + (n1 * 0.55 + n2 * 0.3 + n3 * 0.15 - 0.5) * 1.35 - 0.3 - 0.35 * vAge, m = smoothstep(-0.06, 1.3, th); m = m * (0.5 + 0.5 * m) * (1.0 - smoothstep(0.6, 1.0, r));
    if (m < 0.008) discard;
    vec3 n = normalize(vec3(q * 0.9 + (vec2(n1, n2) - 0.5) * 1.2, sqrt(max(0.1, 1.0 - min(1.0, rr * rr))))); float dif = 0.5 + 0.5 * dot(n, sunV), thin = 1.0 - smoothstep(0.05, 0.6, th);
    col = col * (amb * mix(0.62, 1.0, dif) * 0.95 + sunC * (0.06 + 0.42 * dif * dif)) + sunC * pow(behind, 5.0) * (0.12 + 0.4 * thin);
    a *= m * (1.0 - 0.45 * vAge);
  } else if (vKind > 0.5 && vKind < 1.5) {
    // a lump: an uneven outline (no one lobe stands out: three lobes read as a clover leaf), rough at its edge,
    // shaded as a rounded clod lit from the sun and grainy, as earth is; wet (dark) mud glints
    float ang = atan(p.y, p.x);
    float edge = 0.76 + 0.07 * sin(ang * 2.0 + vSeed * 6.3) + 0.05 * sin(ang * 3.0 + vSeed * 11.0) + 0.04 * sin(ang * 5.0 + vSeed * 17.0)
      + 0.03 * sin(ang * 7.0 + vSeed * 23.0) + (vnoise(p * 5.0 + vSeed * 13.0) - 0.5) * 0.12;
    if (r > edge) discard;
    vec2 q = p / edge;
    vec3 n = normalize(vec3(q * 0.95 + (vec2(vnoise(p * 6.0 + vSeed * 3.0), vnoise(p * 6.0 + vSeed * 5.0 + 9.0)) - 0.5) * 0.5, sqrt(max(0.04, 1.0 - dot(q, q)))));
    float dif = max(0.0, dot(n, sunV));
    float wet = 1.0 - smoothstep(0.12, 0.35, dot(col, vec3(0.333)));
    float spec = pow(max(0.0, dot(reflect(-sunV, n), vec3(0.0, 0.0, 1.0))), 22.0) * wet;
    col *= 0.78 + 0.44 * vnoise(p * 4.0 + vSeed * 7.0);
    // (a lump of snow is light all through: lit round its shaded side as well, and glowing with the sun behind it. Shaded as earth is, they flew as grey stones)
    float white = smoothstep(0.55, 0.8, min(vCol.r, min(vCol.g, vCol.b)));
    col = mix(col * (amb * 0.6 + sunC * dif * 0.6), vCol.rgb * (0.88 + 0.2 * vnoise(p * 4.0 + vSeed * 7.0)) * (amb * 0.95 + sunC * (0.2 + 0.38 * dif + 0.3 * pow(behind, 2.0))), white) + sunC * spec * 0.35;
    a *= smoothstep(edge, edge - 0.1, r);
  } else if (vKind > 13.5) {
    // powder snow in the air: a cloud of crystals finer than can be told apart, thick where it leaves the tyre, drawn out into veils and gone;
    // light goes in and about in it, so it is white all through, a breath of blue in its shade, and alight with the sun behind it. Close to, its
    // crystals catch the light one by one
    vec2 q = p + (vec2(vnoise(p * 1.7 + vSeed * 31.0), vnoise(p * 1.7 + vSeed * 17.0 + 5.0)) - 0.5) * 0.7;
    float n1 = vnoise(q * vec2(2.6, 1.7) + vSeed * 9.0 - vAge * 0.6), n2 = vnoise(q * vec2(6.4, 4.2) + vSeed * 23.0 - vAge), n3 = vnoise(p * vec2(17.0, 13.0) + vSeed * 51.0), rr = length(q);
    float th = (1.0 - smoothstep(0.0, 1.0, rr)) * 1.35 + (n1 * 0.5 + n2 * 0.32 + n3 * 0.18 - 0.5) * 1.25 - 0.28 - 0.55 * vAge;
    // (thin at its edges a long way in: with a rim to it each cloud was a ball of cotton)
    float m = smoothstep(-0.05, 1.45, th); m = m * (0.55 + 0.45 * m) * (1.0 - smoothstep(0.55, 1.0, length(p)));
    if (m < 0.01) discard;
    vec3 n = normalize(vec3(q * 0.8 + (vec2(n1, n2) - 0.5) * 0.9, sqrt(max(0.1, 1.0 - min(1.0, rr * rr)))));
    float dif = 0.5 + 0.5 * dot(n, sunV), thin = 1.0 - smoothstep(0.08, 0.6, th);
    col = col * (amb * mix(vec3(0.86, 0.93, 1.05), vec3(1.0), dif) * 0.98 + sunC * (0.16 + 0.34 * dif)) + sunC * (pow(behind, 4.0) * (0.25 + 0.45 * thin) + pow(behind, 24.0) * 0.6 * thin);
    float px = length(fwidth(p)); vec2 gc = floor(p * 38.0), gj = fract(p * 38.0) - 0.3 - 0.4 * vec2(h21(gc + 2.7), h21(gc + 6.1));
    col += (sunC * 0.7 + amb * 0.3) * step(0.975, h21(gc + floor(vAge * 9.0) + vSeed * 91.0)) * (1.0 - smoothstep(0.02, 0.17, length(gj))) * (1.0 - smoothstep(0.006, 0.016, px));
    a *= m * (1.0 - 0.5 * vAge);
  } else if (vKind > 12.5) {
    // a grain of dry sand or grit: a short matt streak, no glint in it (drawn as a drop is, it was taken for water)
    float across = abs(p.x), along = abs(p.y), m = (1.0 - smoothstep(0.4, 1.0, across / sqrt(max(0.02, 1.0 - along * along)))) * (1.0 - smoothstep(0.55, 1.0, along));
    if (m < 0.03) discard;
    col = col * (amb * 0.7 + sunC * 0.5) * (0.8 + 0.35 * vSeed);
    a *= m;
  } else if (vKind > 11.5) {
    // sand or dry earth thrown up: a billow of it, streaked the way it flies, thick where it leaves the tyre, thinning into veils and coming apart into
    // its grains (vAge); lit as something solid while it is thick, its far side and foot in its own shade, the sun through its thin edges. (Cut
    // sharp at its edge, it flew as torn leaves)
    vec2 q = p + (vec2(vnoise(p * 1.7 + vSeed * 31.0), vnoise(p * 1.7 + vSeed * 17.0 + 5.0)) - 0.5) * 0.7;
    float n1 = vnoise(vec2(q.x * 3.1, q.y * 1.5) + vSeed * 9.0 - vAge * 0.5), n2 = vnoise(vec2(q.x * 8.0, q.y * 3.6) + vSeed * 23.0 - vAge), rr = length(q), px = length(fwidth(p));
    float g1 = mix(0.5, vnoise(p * vec2(34.0, 21.0) + vSeed * 51.0), 1.0 - smoothstep(0.02, 0.06, px)), g2 = mix(0.5, vnoise(p * vec2(71.0, 47.0) + vSeed * 13.0), 1.0 - smoothstep(0.01, 0.03, px));
    float th = (1.0 - smoothstep(0.0, 1.0, rr)) * 1.4 + (n1 * 0.6 + n2 * 0.4 - 0.5) * 1.2 - 0.26 - 0.7 * vAge;
    float m = smoothstep(-0.08, 1.15, th); m = m * (0.6 + 0.4 * m) * (1.0 - smoothstep(0.55, 1.0, length(p)));
    // (grains in it, and the more of it only grains the older it is)
    m *= mix(1.0, smoothstep(0.12, 0.85, g1 * 0.6 + g2 * 0.4 + th * 0.35), 0.35 + 0.55 * vAge);
    if (m < 0.012) discard;
    vec3 n = normalize(vec3(q * 0.8 + (vec2(n1, n2) - 0.5) * 1.0, sqrt(max(0.1, 1.0 - min(1.0, rr * rr)))));
    float dif = max(0.0, 0.4 + 0.6 * dot(n, sunV)), thin = 1.0 - smoothstep(0.05, 0.55, th);
    col *= (0.8 + 0.2 * n2 + 0.16 * (g1 + g2 - 0.5)) * mix(0.84, 1.08, thin);
    // (the light on it off the sand round it, as warm as itself: under the sky's alone it was grey)
    vec3 warm = mix(amb, vec3(dot(amb, vec3(0.333))) * (0.6 + 0.8 * vCol.rgb), 0.6);
    col = col * (warm * 0.62 + sunC * (dif * 0.62 + 0.08)) + col * sunC * pow(behind, 3.0) * thin * 0.9;
    a *= m * (1.0 - 0.4 * vAge);
  } else if (vKind > 10.5) {
    // water thrown up: clear where it is a whole thin sheet, white where it is torn and full of air, its drops each
    // a point of the sky's light; the sun through it when it is behind
    vec2 q = p + (vec2(vnoise(p * 1.6 + vSeed * 31.0), vnoise(p * 1.6 + vSeed * 17.0 + 5.0)) - 0.5) * 0.4;
    float beads, web = waterTh(q, beads);
    float torn = smoothstep(0.0, 0.16, web) * (1.0 - 0.55 * smoothstep(0.2, 0.6, web)), m = max(torn * 0.55, beads * (0.55 + 0.45 * vAge));
    if (m < 0.03) discard;
    float edge = smoothstep(0.0, 0.1, web) * (1.0 - smoothstep(0.1, 0.3, web)), lum = 0.7 + 0.45 * max(edge, beads);
    col = col * (amb * 0.95 + sunC * 0.38) * lum + sunC * (pow(behind, 4.0) * 0.55 * m + 0.35 * beads * step(0.8, vnoise(p * 13.0 + vSeed * 3.0)) * smoothstep(0.06, 0.4, dot(col, vec3(0.333))));
    a *= m;
  } else if (vKind > 8.5) {
    // wet mud in the air: a gob of it, lopsided and pulled out along its way with a tail behind it (GLOB), or a sheet
    // thrown up by a wheel or the nose, torn into strings and holes that open as it flies (SHEET, vAge from 0 to 1).
    // Thick, dark and shining: lit by its own relief, the sky in its wet side
    float sheet = step(9.5, vKind);
    vec2 q = p + (vec2(vnoise(p * 1.7 + vSeed * 31.0), vnoise(p * 1.7 + vSeed * 17.0 + 5.0)) - 0.5) * mix(0.42, 0.22, sheet);
    float th = mudTh(q, sheet);
    float cut = mix(0.24, 0.16, sheet);
    if (th < cut) discard;
    float e = 0.07;
    // (its relief: the thickness's slope across the picture, in the camera's frame as the sun is)
    vec2 g = vec2(mudTh(q + vec2(0.06, 0.0), sheet), mudTh(q + vec2(0.0, 0.06), sheet)) - th;
    g /= 0.06;
    // (a sheet's many small lumps shallower than a gob's one: as steep, they read as a tangle of ribbons)
    vec3 n = normalize(vec3(-g * mix(0.4, 0.26, sheet), 0.85));
    float dif = max(0.0, dot(n, sunV)), rim = 1.0 - smoothstep(cut, cut + 0.35, th);
    float spec = pow(max(0.0, dot(reflect(-sunV, n), vec3(0.0, 0.0, 1.0))), 28.0);
    vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
    float sky = 0.5 + 0.5 * dot(n, up);
    // (thin, the sun comes through it, brown)
    col = col * (mix(uGround, uSky, sky) * 0.62 + sunC * (dif * 0.42 + 0.08 + 0.3 * rim * behind)) + sunC * spec * mix(0.06, 0.05, sheet) + uSky * 0.018 * smoothstep(0.55, 1.0, sky);
    // (gritty: soil in it, not oil)
    col *= 0.76 + 0.48 * vnoise(p * 9.0 + vSeed * 41.0);
    a *= smoothstep(cut, cut + e, th);
  } else if (vKind > 1.5 && vKind < 2.5) {
    // a drop: soft across, rounded at the ends, a glint down its middle
    float across = abs(p.x), along = abs(p.y);
    float m = (1.0 - smoothstep(0.35, 1.0, across / sqrt(max(0.02, 1.0 - along * along)))) * (1.0 - smoothstep(0.6, 1.0, along));
    if (m < 0.02) discard;
    float g = (1.0 - across) * (1.0 - across);
    // (a dark one is mud, wet, not water: it glints, but the light doesn't come through it)
    float clear = smoothstep(0.06, 0.4, dot(col, vec3(0.333)));
    col = col * (amb * 0.8 + sunC * 0.42) + sunC * mix(0.05, 1.0, clear) * (0.2 * g + 0.25 * pow(behind, 6.0));
    a *= m;
  } else if (vKind < 0.5 || (vKind > 2.5 && vKind < 3.5)) {
    // dust, steam, smoke and spray mist: a soft volume, lit by the sky, the sun through it when it is behind
    // (thinning from the middle out, so that many seen one behind another, down a dusty track, still have soft edges)
    if (r > 1.0) discard;
    float m = 1.3 * exp(-r * r * 3.2) * (1.0 - smoothstep(0.45, 1.0, r));
    m *= 0.75 + 0.5 * vnoise(p * 2.2 + vSeed * 9.0);
    float mist = step(2.5, vKind);
    col = col * (amb * 0.85 + sunC * 0.3) + sunC * pow(behind, 5.0) * (0.18 + 0.3 * mist);
    a *= m;
  } else if (vKind > 3.5 && vKind < 4.5) {
    // a ripple ring spreading on the water: a thin rim catching a little more of the sky than the water round it,
    // broken (a bold white rim read as a ring painted on the water)
    if (r > 1.0) discard;
    float m = (1.0 - smoothstep(0.0, 0.05, abs(r - 0.86))) * smoothstep(0.25, 0.6, vnoise(p * 5.0 + vSeed * 5.0));
    if (m < 0.02) discard;
    col = mix(col, uSky, 0.7) * 0.9 + sunC * 0.05;
    a *= m * 0.45;
  } else if (vKind > 4.5 && vKind < 5.5) {
    // foam: white, broken up into patches and bubbles, thinning at its edge
    if (r > 1.0) discard;
    // (a lace of bubbles, opening into holes as it spreads and they burst; not one white patch)
    float n = vnoise(p * 2.7 + vSeed * 7.0) * 0.42 + vnoise(p * 7.1 + vSeed * 3.0) * 0.33 + vnoise(p * 19.0 - vSeed * 5.0) * 0.25;
    float cell = abs(vnoise(p * 5.3 + vSeed * 13.0) - 0.5) + 0.7 * abs(vnoise(p * 12.0 + vSeed * 17.0) - 0.5);
    float m = smoothstep(0.42, 0.66, n + 0.32 - r * 0.5 - 0.28 * vAge) * (1.0 - smoothstep(0.55, 1.0, r)) * mix(1.0, 1.0 - smoothstep(0.06, 0.3, cell), 0.35 + 0.6 * vAge);
    if (m < 0.02) discard;
    col = col * (amb * 0.9 + sunC * 0.45);
    a *= m;
  } else if (vKind > 7.5 && vKind < 8.5) {
    // a flash of flame from the exhaust: alight by itself, white-hot at the core, orange out to a ragged edge
    if (r > 1.0) discard;
    float m = 1.0 - smoothstep(0.25 + 0.35 * vnoise(p * 3.0 + vSeed * 13.0), 1.0, r);
    if (m < 0.02) discard;
    col = mix(col, vec3(1.0, 0.92, 0.75), 0.8 * (1.0 - smoothstep(0.0, 0.45, r))) * 2.4;
    a *= m;
  } else {
    // broken glass: little cubes that catch the light
    float m = 1.0 - smoothstep(0.35, 0.9, max(abs(p.x), abs(p.y)));
    if (m < 0.02) discard;
    float glint = step(0.82, fract(sin(vSeed * 91.7 + vWorld.y * 3.0) * 43758.5));
    col = col * amb * 0.8 + sunC * (0.25 + 0.8 * glint);
    a *= m;
  }
  gl_FragColor = vec4(col, a * smoothstep(0.0, 1.0, vHigh));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

const COLORS = {
  [SURFACE.MUD]: [0.15, 0.11, 0.075], [SURFACE.DIRT]: [0.3, 0.22, 0.14], [SURFACE.SAND]: [0.62, 0.52, 0.36],
  [SURFACE.GRAVEL]: [0.4, 0.37, 0.33], [SURFACE.GRASS]: [0.24, 0.3, 0.12], [SURFACE.SNOW]: [0.92, 0.94, 0.97],
  [SURFACE.RIVERBED]: [0.3, 0.27, 0.2], [SURFACE.ROCK]: [0.45, 0.43, 0.4], [SURFACE.ROAD]: [0.4, 0.37, 0.33],
  [SURFACE.TEA]: [0.14, 0.2, 0.07],
};
// what a spinning tread throws, per ground: clods a second per m/s of wheelspin (and per m/s of tread a rolling
// tyre sheds), the share that goes as wet drops, clod sizes (m) and the odd big one, a spray of grains, a haze
// (wet through, mud in the air is darker and greyer than the ground it came from dries to)
const _wet = [0, 0, 0];
const wetMud = (c) => { const g = (c[0] + c[1] + c[2]) / 3; for (let i = 0; i < 3; i++) _wet[i] = lerp(c[i], g, 0.3) * 0.72; return _wet; };
const LOOSE = {
  [SURFACE.MUD]: { clod: 110, roll: 8, drop: 0.5, size: [0.01, 0.034], big: 0.05, grain: 0, haze: 0, sheet: 0.13, wet: true },
  [SURFACE.RIVERBED]: { clod: 18, roll: 0.6, drop: 0.35, size: [0.018, 0.04], big: 0, grain: 0, haze: 0 },
  [SURFACE.DIRT]: { clod: 9, roll: 0, drop: 0, size: [0.007, 0.03], big: 0.025, grain: 15, haze: 2.4, throws: 0.5 },   // (throws: how much of it flies as fine earth: sand())
  [SURFACE.GRASS]: { clod: 12, roll: 0, drop: 0, size: [0.01, 0.036], big: 0.03, grain: 8, haze: 0, throws: 0.12 },
  [SURFACE.TEA]: { clod: 11, roll: 0, drop: 0, size: [0.01, 0.034], big: 0.02, grain: 6, haze: 0 },
  [SURFACE.GRAVEL]: { clod: 13, roll: 0, drop: 0, size: [0.006, 0.022], big: 0, grain: 13, haze: 1.6, throws: 0.25 },
  [SURFACE.SAND]: { clod: 0, roll: 0, drop: 0, size: [0.008, 0.016], big: 0, grain: 0, haze: 0 },   // (dry sand flies as sand does: sand())
  [SURFACE.SNOW]: { clod: 5, roll: 0.16, drop: 0, size: [0.008, 0.032], big: 0.02, grain: 0, haze: 0 },   // (a few lumps of it; the rest is powder: snow())
};
// how much spray a tyre lifts off each ground wet with rain at speed: most off a road's film of water, least off grass,
// whose blades hold it (none off mud, which throws its own, nor snow and sand, which soak it up)
const SPRAYS = {
  [SURFACE.ROAD]: 1, [SURFACE.ROCK]: 0.6, [SURFACE.GRAVEL]: 0.5, [SURFACE.DIRT]: 0.55, [SURFACE.RIVERBED]: 0.5,
  [SURFACE.ICE]: 0.5, [SURFACE.GRASS]: 0.3, [SURFACE.TEA]: 0.3,
};
const WATER = [0.8, 0.86, 0.9], MUDDY_WATER = [0.19, 0.143, 0.095];
const SPRAY = [0.86, 0.9, 0.93], MUDDY_SPRAY = [0.2, 0.152, 0.1];
const FOAM = [0.95, 0.96, 0.97], MUDDY_FOAM = [0.4, 0.33, 0.25];
const rnd = (a = 1) => (Math.random() * 2 - 1) * a;
const FLAME = [1.0, 0.48, 0.1], EXHAUST_SMOKE = [0.3, 0.3, 0.31];
const lerp = (a, b, t) => a + (b - a) * t;

// (a shadow map of one pixel, for when there is none: nothing at all bound where a shadow map belongs is an error to the graphics driver, and nothing is drawn)
const NO_SHADE = new THREE.DepthTexture(1, 1); NO_SHADE.compareFunction = THREE.LessEqualCompare; NO_SHADE.needsUpdate = true;
const _hit = new THREE.Vector3(), _earth = [0, 0, 0];
/** What is a cloud, by kind: thinned out where it touches the ground. */
const SOFT = {}; for (const k of [KIND.PUFF, KIND.MIST, KIND.SAND, KIND.POWDER, KIND.SMOKE]) SOFT[k] = 1;
const TYRE_SMOKE = [0.83, 0.84, 0.86];
export class Effects {
  constructor(scene) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('corner', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2));
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));     // (unused: three wants one)
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.pos = new Float32Array(MAX * 3);
    this.vel = new Float32Array(MAX * 3);
    this.col = new Float32Array(MAX * 4);
    this.misc = new Float32Array(MAX * 4);           // size, kind, rotation, seed
    this.age = new Float32Array(MAX);
    this.foot = new Float32Array(MAX).fill(-1e6);    // the ground (or the water) under it
    this.life = new Float32Array(MAX);
    this.maxLife = new Float32Array(MAX);
    this.grow = new Float32Array(MAX);
    this.drag = new Float32Array(MAX);
    this.grav = new Float32Array(MAX);
    this.spin = new Float32Array(MAX);
    this.a0 = new Float32Array(MAX);
    this.what = new Uint8Array(MAX);                 // (ON_GLASS)
    this.hug = new Uint8Array(MAX);                  // (1: it runs along the ground, down the slope)
    this.wind = { x: 0, z: 0 };                      // m/s: what dust and thrown sand drift down (the map's: core/Game.js)
    this.rich = 1;                                   // how much of it all is drawn, by the graphics level
    this.attr = {
      iPos: new THREE.InstancedBufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage),
      iVel: new THREE.InstancedBufferAttribute(this.vel, 3).setUsage(THREE.DynamicDrawUsage),
      iCol: new THREE.InstancedBufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage),
      iMisc: new THREE.InstancedBufferAttribute(this.misc, 4).setUsage(THREE.DynamicDrawUsage),
      iAge: new THREE.InstancedBufferAttribute(this.age, 1).setUsage(THREE.DynamicDrawUsage),
      iFoot: new THREE.InstancedBufferAttribute(this.foot, 1).setUsage(THREE.DynamicDrawUsage),
    };
    for (const [k, a] of Object.entries(this.attr)) g.setAttribute(k, a);
    g.instanceCount = MAX;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    this.uniforms = {
      uStretch: { value: 0.09 }, uCam: { value: new THREE.Vector3() },
      uSunDir: { value: new THREE.Vector3(0.3, 0.8, 0.2).normalize() },
      uSunMap: { value: NO_SHADE }, uSunMat: { value: new THREE.Matrix4() }, uSunOn: { value: 0 }, uBox: { value: new THREE.Vector4() },
      uLampAt: { value: new THREE.Vector4() }, uLampDir: { value: new THREE.Vector3(0, 0, 1) },
      uSunCol: { value: new THREE.Color(1, 1, 1) },
      uSky: { value: new THREE.Color(0.75, 0.82, 0.92) },
      uGround: { value: new THREE.Color(0.32, 0.3, 0.24) },
    };
    const mat = new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog]),
    });
    Object.assign(mat.uniforms, this.uniforms);
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    scene.add(this.mesh);
    this.next = 0;
    this.live = 0;
    this.acc = new Map();
    this.hulls = new Map();
    this.muds = new Map();
    this.colors = { ...COLORS };
    this.dustiness = 1;            // how much dust the map's dry ground raises (a wet map's little)
    this.wet = 0;                  // how wet the ground is with rain (core/Game.js wetK): the spray off the tyres
    this.ground = null; this.earth = null; this.clock = 0;
    this.smoking = [];             // the tyres that smoke this step ({ key, x, y, z, go, k, wide }: render/Smoke.js)
  }

  /**
   * The colour of what flies off a kind of ground at (x, z): the map's own for it (setPalette), as light as that is, but of the hue of the ground
   * drawn there (this.earth, core/Game.js): a red road's mud flew grey, and stuck grey on the glass. st: the wheel's, asked again every half second.
   */
  colourOf(s, x, z, st) {
    const p = this.colors[s] || this.colors[SURFACE.DIRT]; if (!this.earth || s === SURFACE.SNOW || s === SURFACE.ICE || s === SURFACE.ROAD) return p;
    if (st.of === s && st.base === p && st.asked > this.clock - 0.5) return st.hue;
    st.of = s; st.base = p; st.asked = this.clock; return (st.hue = this.hueOf(p, s, x, z));
  }

  /** Colour p as light as it is, in the hue of ground s as it is drawn at (x, z) (a third of its own kept). */
  hueOf(p, s, x, z) {
    const e = this.earth?.(s, x, z, _earth); if (!e) return p;
    const lum = (c) => 0.3 * c[0] + 0.55 * c[1] + 0.15 * c[2], k = Math.min(3, Math.max(0.4, lum(p) / Math.max(0.01, lum(e))));
    return [0, 1, 2].map((c) => p[c] * 0.35 + e[c] * k * 0.65);
  }

  /** A map's own colours of dust and mud thrown up from each ground (Kerala's red laterite; by surface id, the rest
   * the defaults). */
  setPalette(p = {}) { this.colors = { ...COLORS, ...p }; }

  /** The sun's shadow map, for what flies through the shade; light: the sun (null, or no shadows drawn: all of it lit). */
  setShade(light) {
    const u = this.uniforms, d = light?.castShadow ? light.shadow.map?.depthTexture : null, on = !!d?.compareFunction; u.uSunOn.value = on ? 1 : 0; u.uSunMap.value = on ? d : NO_SHADE; if (on) u.uSunMat.value.copy(light.shadow.matrix);
  }

  /** Our headlamps, for what flies through their light: where between them, which way they shine, how bright (0: off). */
  setLamp(at, dir, k) { const u = this.uniforms; u.uLampAt.value.set(at.x, at.y, at.z, k); u.uLampDir.value.copy(dir); }

  /** The sun and the sky to light the particles by (render/Renderer.js). */
  setLight(sunDir, sunColor, sunIntensity, sky, ground, hemiIntensity) {
    const u = this.uniforms;
    u.uSunDir.value.copy(sunDir);
    u.uSunCol.value.copy(sunColor).multiplyScalar(Math.min(1.1, sunIntensity / 2.8));
    u.uSky.value.copy(sky).multiplyScalar(Math.min(1.2, hemiIntensity * 1.15));
    u.uGround.value.copy(ground).multiplyScalar(Math.min(1.2, hemiIntensity * 1.15));
  }

  spawn(x, y, z, vx, vy, vz, size, life, color, alpha = 1, grow = 0, drag = 0.6, grav = 9.81, kind = grav > 1 ? KIND.CHUNK : KIND.PUFF) {
    const i = this.next;
    this.next = (this.next + 1) % MAX;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.col[i * 4] = color[0]; this.col[i * 4 + 1] = color[1]; this.col[i * 4 + 2] = color[2]; this.col[i * 4 + 3] = alpha;
    this.misc[i * 4] = size; this.misc[i * 4 + 1] = kind; this.misc[i * 4 + 2] = Math.random() * 6.283; this.misc[i * 4 + 3] = Math.random();
    this.life[i] = life; this.maxLife[i] = life; this.age[i] = 0; this.grow[i] = grow; this.drag[i] = drag; this.grav[i] = grav;
    this.spin[i] = kind === KIND.CHUNK || kind === KIND.SHARD ? rnd(9) : kind === KIND.PUFF || kind === KIND.SMOKE || kind === KIND.MIST ? rnd(0.6) : 0;
    this.a0[i] = alpha; this.hug[i] = 0; this.foot[i] = SOFT[kind] ? this.footAt(x, y, z) : -1e6;
    this.what[i] = kind === KIND.GRAIN || kind === KIND.SAND || kind === KIND.CHUNK ? ON_GLASS.DRY : ON_GLASS.MUD;
    return i;
  }

  /** The ground or water under what floats at (x, y, z); none (-1e6) where that is over it: in a tunnel, under a bridge. */
  footAt(x, y, z) {
    const g = this.ground; if (!g?.height) return -1e6;
    const h = Math.max(g.height(x, z), g.water ? g.water(x, z) : -1e6); return h > y + 0.8 || !(h > -1e6) ? -1e6 : h;
  }

  /**
   * The water's surface at (x, z) as it is drawn (or the rain's in a hole in a rough track or in a track's ruts), or
   * -Infinity.
   */
  surface(x, z) {
    const g = this.ground;
    const w = !g ? -Infinity : g.waterSurface ? g.waterSurface(x, z) : g.water ? g.water(x, z) : -Infinity;
    return Math.max(w, g?.holeWater ? g.holeWater(x, z) : -Infinity, g?.rainWater ? g.rainWater(x, z) : -Infinity);
  }

  /** Something flat on the water at (x, z): a ripple ring or a patch of foam, spreading as it fades. */
  ring(x, z, size, grow, life, alpha = 0.5, foam = false, color = FOAM) {
    const wy = this.surface(x, z);
    if (!(wy > -1e8)) return -1;
    // (a ripple goes no further than the water does: round a tyre in a rut it lay in pieces across the mud on either side, like strokes of chalk)
    if (!foam) { const R = size + grow * life, wet = (k) => [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => Math.abs(this.surface(x + a * R * k, z + b * R * k) - wy) < 0.06); let k = 1; while (k > 0.12 && !wet(k)) k *= 0.5; if (k <= 0.12) return -1; size *= k; grow *= k; }
    return this.spawn(x, wy + 0.02, z, 0, 0, 0, size, life, color, alpha, grow, 0, 0, foam ? KIND.FOAM : KIND.RING);
  }

  /** A drop of water (or of muddy water), streaking as it flies: from a few millimetres to a centimetre or so across. */
  drop(x, y, z, vx, vy, vz, muddy, big = 1) {
    const i = this.spawn(x, y, z, vx, vy, vz, (0.005 + 0.012 * Math.random() ** 2) * big, 0.7 + Math.random() * 0.6, muddy ? MUDDY_WATER : WATER, muddy ? 0.85 : 0.6, 0, 0.45, 9.81, KIND.DROP);
    if (!muddy) this.what[i] = ON_GLASS.WATER;
    return i;
  }

  /** Water thrown up: a piece of a sheet of it `size` across, spreading and tearing to drops as it flies. */
  splash(x, y, z, vx, vy, vz, muddy, size = 0.25, life = 0.75) {
    const i = this.spawn(x, y, z, vx, vy, vz, size * (0.7 + Math.random() * 0.6), life * (0.7 + Math.random() * 0.6), muddy ? MUDDY_SPRAY : SPRAY, muddy ? 0.9 : 0.78, size * 1.5, 0.7, 9.4, KIND.SPLASH);
    if (!muddy) this.what[i] = ON_GLASS.WATER;
    return i;
  }

  /**
   * A curtain of water a tyre or the nose throws out to its side `out` (sideways (sx, sz), forward (fx, fz)), n pieces
   * of it, from (x, y, z), v the water's speed out: low and fast ahead, higher and slower behind, all of it together,
   * so that it stands up as one sheet, in surges.
   */
  curtain(st, n, x, y, z, sx, sz, out, cvx, cvz, v, muddy, size) {
    const surge = 0.8 + 0.2 * Math.sin((st.beat = (st.beat || 0) + 0.7) * 0.9) + 0.12 * Math.sin(st.beat * 2.3);
    for (let k = 0; k < n; k++) {
      const u = Math.random(), s = v * surge * (0.55 + 0.55 * u), up = 0.4 + 0.45 * u * Math.random() + 0.16 * u;
      this.splash(x + rnd(0.08), y, z + rnd(0.08), cvx + sx * out * s + rnd(0.35), s * up + 0.4, cvz + sz * out * s + rnd(0.35), muddy, size * (0.6 + 0.8 * u), 0.6 + 0.35 * u);
    }
  }

  /** Fine spray hanging in the air after a splash. */
  mist(x, y, z, vx, vy, vz, muddy, size = 0.4) {
    return this.spawn(x, y, z, vx, vy, vz, size * (0.7 + Math.random() * 0.6), 0.6 + Math.random() * 0.5, muddy ? [0.24, 0.19, 0.135] : [0.88, 0.92, 0.95], muddy ? 0.2 : 0.1, 1.3, 1.8, 0.5, KIND.MIST);
  }

  /** A sheet of wet mud thrown up at (x, y, z): torn to strings as it flies. col: the ground's (as `colors`). */
  mudSheet(x, y, z, vx, vy, vz, size, col) {
    const k = 0.46 + Math.random() * 0.2;
    // (and fine drops with it)
    for (let j = 0; j < 2; j++) this.spawn(x, y, z, vx * (0.75 + Math.random() * 0.6), vy * (0.75 + Math.random() * 0.6), vz * (0.75 + Math.random() * 0.6), 0.008 + Math.random() * 0.014, 0.7 + Math.random() * 0.5, [col[0] * k, col[1] * k, col[2] * k], 0.95, 0, 0.45, 9.81, KIND.DROP);
    return this.spawn(x, y, z, vx, vy, vz, size * 0.6, 0.45 + Math.random() * 0.35, [col[0] * k, col[1] * k, col[2] * k], 1, size * 1.2, 0.7, 9.81, KIND.SHEET);
  }

  /**
   * Mud slapped up in a crown all round (x, y, z) by something driven into it, carried on by its way (vx, vz): k how
   * hard (0 to 1), col the mud's colour, r how wide across (m).
   */
  mudCrown(x, y, z, vx, vz, k, col, r) {
    const sp = Math.hypot(vx, vz), up = 1.6 + 3.2 * k, n = Math.round(10 + 26 * k);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, out = (0.8 + 0.25 * sp) * (0.5 + Math.random() * 0.8), cx = Math.cos(a), cz = Math.sin(a);
      const ux = vx * 0.45 + cx * out, uz = vz * 0.45 + cz * out, uy = up * (0.35 + Math.random() * 0.75), px = x + cx * r * Math.random(), pz = z + cz * r * Math.random();
      if (i % 3 === 0) this.mudSheet(px, y, pz, ux, uy * 0.9, uz, (0.14 + 0.2 * k) * (0.7 + Math.random() * 0.7), col);
      else {
        const c = 0.48 + Math.random() * 0.25;
        this.spawn(px, y, pz, ux, uy, uz, 0.014 + Math.random() ** 3 * 0.05, 0.9 + Math.random() * 0.8, [col[0] * c, col[1] * c, col[2] * c], 1, 0, 0.3, 9.81, i % 3 === 1 ? KIND.GLOB : KIND.DROP);
      }
    }
  }

  /**
   * Emit for a truck's body in deep mud this frame (v: its physics, physics/Vehicle.js belly): the mud its nose and floor
   * push ahead of them rolls up and spills to both sides, the more the faster it ploughs in; and a slap of it all along
   * the front where it noses down into a hole at speed.
   */
  mud(key, dt, v, ground) {
    let st = this.muds.get(key);
    if (!st) { st = { belly: 0, bow: 0, t: 0 }; this.muds.set(key, st); }
    const b = v.belly || 0, sp = Math.hypot(v.vel.x, v.vel.z), dir = (v.vel.x * v.fwd.x + v.vel.z * v.fwd.z) >= 0 ? 1 : -1;
    st.t = Math.max(0, st.t - dt);
    if (b > 0.03 && sp > 0.6) {
      const hb = v.spec.hull[0], half = hb.h[0], nose = (hb.c[2] + hb.h[2] - (v.spec.cgZ || 0)) * dir * 0.8, sx = v.fwd.z, sz = -v.fwd.x;
      const x = v.pos.x + v.fwd.x * nose, z = v.pos.z + v.fwd.z * nose;
      if (ground.surfaceAt(x, z)?.id === SURFACE.MUD) {
        const col = wetMud(this.colors[SURFACE.MUD]), y = ground.height(x, z) + 0.05, k = b * Math.min(1, sp / 6);
        if (b - st.belly > 0.25 && sp > 2.5 && st.t <= 0) { st.t = 0.5; for (const s of [-0.7, 0, 0.7]) this.mudCrown(x + sx * half * s, y, z + sz * half * s, v.vel.x, v.vel.z, Math.min(1, 0.3 + k), col, 0.4); }
        st.bow += dt * 70 * k;
        while (st.bow > 1) {
          st.bow -= 1;
          const s = rnd(1), out = Math.sign(s) * sp * (0.2 + Math.random() * 0.45), px = x + sx * half * s, pz = z + sz * half * s;
          const vx = v.vel.x * 0.75 + sx * out + rnd(0.3), vz = v.vel.z * 0.75 + sz * out + rnd(0.3), vy = 0.6 + sp * (0.15 + Math.random() * 0.35);
          if (Math.random() < 0.4) this.mudSheet(px, y, pz, vx, vy, vz, 0.16 + 0.2 * Math.random() * k, col);
          else { const c = 0.6 + Math.random() * 0.25; this.spawn(px, y, pz, vx, vy, vz, 0.016 + Math.random() ** 2 * 0.05, 0.9 + Math.random() * 0.6, [col[0] * c, col[1] * c, col[2] * c], 1, 0, 0.3, 9.81, KIND.GLOB); }
        }
      }
    }
    st.belly = b;
  }

  /**
   * Emit for one wheel of a truck this frame. w: physics wheel (or a remote's estimate): contact, surf, slipSpeed,
   * omega, water (depth over the tyre's bottom). speed: the truck's speed along its heading (headX, headZ). r: tyre
   * radius.
   */
  wheel(key, w, dt, speed, hubX, hubY, hubZ, headX, headZ, r = 0.4) {
    let st = this.acc.get(key);
    if (!st) { st = { clod: 0, grain: 0, dust: 0, tail: 0, sheet: 0, wet: 0, plough: 0, mist: 0, fling: 0, sink: 0, slap: 0 }; this.acc.set(key, st); }
    if (!w.contact) { st.wet = 0; if (st.heat) st.heat = Math.max(0, st.heat - dt * 0.6); return; }
    const s = w.surf?.id ?? SURFACE.GRASS;
    const own = this.colourOf(s, hubX, hubZ, st), col = LOOSE[s]?.wet ? wetMud(own) : own;
    const slip = w.slipSpeed || 0;
    const tread = Math.abs((w.omega || 0) * r);                        // the tread's speed round the hub
    const dir = Math.sign(w.omega || speed || 1);
    const sideX = headZ, sideZ = -headX;
    const fx = headX * speed, fz = headZ * speed;                       // the hub's own motion
    const water = w.water || 0, inWater = water > 0.05, sp = Math.abs(speed);
    const L = LOOSE[s];
    if (s === SURFACE.ROAD || st.heat) this.tyreSmoke(key, st, w, dt, s === SURFACE.ROAD && !inWater, { slip, speed, tread, dir, hubX, hubY, hubZ, headX, headZ, r });
    // off the back of the tread as it lifts: clods (and from wet mud, drops) along its tangent, at its speed round
    // the hub on top of the truck's own. In water the tread throws water instead (below)
    if (L && water < 0.08) {
      const rate = slip > 0.5 ? slip * L.clod : 0;
      st.clod += dt * Math.min(L.wet ? 420 : 240, rate + Math.max(0, tread - 2.5) * L.roll);
      // (earth and turf the rain has soaked, this.wet: flung as mud, no dry grains with it and no haze over it)
      const soggy = this.wet > 0.45 && (s === SURFACE.DIRT || s === SURFACE.GRASS || s === SURFACE.TEA), dry = s === SURFACE.SNOW ? 1 : Math.max(0, 1 - 1.8 * this.wet);
      while (st.clod > 1) {
        st.clod -= 1;
        // (where it leaves: up the back of the tyre, the most of it low, before the wheel arch; the lumps slower than the tread, the air and their own weight
        // hold them. They flew over the roof, popcorn against the sky)
        const th = 0.12 + (L.wet ? 0.95 : 0.75) * Math.random() ** 1.6;
        const v = (L.wet ? Math.min(13, tread) * (0.35 + Math.random() * 0.55) : Math.min(11, tread) * (0.35 + Math.random() * 0.5)) * (1 - 0.42 * th);
        const bx = hubX - headX * r * Math.sin(th) * dir + rnd(0.1), by = hubY - r * Math.cos(th), bz = hubZ - headZ * r * Math.sin(th) * dir + rnd(0.1);
        const ux = -headX * Math.cos(th) * dir, uy = Math.sin(th) * 0.9 + 0.2, uz = -headZ * Math.cos(th) * dir;
        const out = rnd(0.22) * v;
        if (L.sheet && slip > 1.5 && Math.random() < L.sheet) {
          // wet mud flung off in a sheet
          this.mudSheet(bx, by, bz, fx + ux * v + sideX * out, uy * v, fz + uz * v + sideZ * out, 0.1 + Math.random() * 0.12, col);
        } else if (Math.random() < L.drop) {
          const c = [col[0] * 0.62, col[1] * 0.6, col[2] * 0.58];
          this.spawn(bx, by, bz, fx + ux * v * 1.08 + sideX * out, uy * v * 1.08, fz + uz * v * 1.08 + sideZ * out,
            0.018 + Math.random() * 0.022, 0.8 + Math.random() * 0.5, c, 0.95, 0, 0.3, 9.81, KIND.DROP);
        } else {
          const big = Math.random() < L.big;
          const sz = big ? L.size[1] * (1.3 + Math.random() * 0.7) : lerp(L.size[0], L.size[1], Math.random() ** 1.6);
          // (off grass and tea, torn turf: the soil under it, the map's earth and damp, some of it with the grass still
          // on it; not lumps of green)
          const turf = s === SURFACE.GRASS || s === SURFACE.TEA, soil = this.colors[SURFACE.DIRT];
          const b = !turf ? col : Math.random() < 0.3 ? [lerp(soil[0], col[0], 0.35) * 0.6, lerp(soil[1], col[1], 0.35) * 0.6, lerp(soil[2], col[2], 0.35) * 0.6] : [soil[0] * 0.7, soil[1] * 0.68, soil[2] * 0.66];
          const k = 0.85 + Math.random() * 0.3, c = [b[0] * k, b[1] * k, b[2] * k];
          this.spawn(bx, by, bz, fx + ux * v * (big ? 0.8 : 1) + sideX * out, uy * v * (big ? 0.8 : 1), fz + uz * v * (big ? 0.8 : 1) + sideZ * out,
            sz, 1 + Math.random() * 0.8, L.wet || soggy ? [c[0] * 0.62, c[1] * 0.6, c[2] * 0.58] : c, 1, 0, 0.25, 9.81, L.wet || soggy ? KIND.GLOB : KIND.CHUNK);
        }
      }
      // sand, dry dirt, gravel and snow: a spray of grains with the clods, and a haze where the tyre digs
      if (L.grain && slip > 0.8) {
        st.grain += dt * Math.min(200, slip * L.grain) * (soggy ? dry : 1);
        const dk = 0.92 - 0.3 * Math.min(1, this.wet * 2), c = [col[0] * dk, col[1] * dk, col[2] * dk];
        while (st.grain > 1) {
          st.grain -= 1;
          const th = 0.15 + Math.random() * 0.8, v = Math.min(20, tread) * (0.5 + Math.random() * 0.6);
          const i = this.spawn(hubX - headX * r * Math.sin(th) * dir + rnd(0.12), hubY - r * Math.cos(th), hubZ - headZ * r * Math.sin(th) * dir + rnd(0.12),
            fx - headX * Math.cos(th) * dir * v + sideX * rnd(0.3) * v, (Math.sin(th) * 0.8 + 0.25) * v, fz - headZ * Math.cos(th) * dir * v + sideZ * rnd(0.3) * v,
            0.003 + 0.008 * Math.random() ** 2, 0.6 + Math.random() * 0.4, c, 0.9, 0, 0.5, 9.81, KIND.GRAIN);
          if (s === SURFACE.SNOW) this.what[i] = ON_GLASS.WATER;           // (it melts on the glass)
        }
      }
      if (L.haze && slip > 0.8 && Math.random() < dt * slip * L.haze * dry) {
        const c = s === SURFACE.SNOW ? [0.95, 0.96, 0.98] : [col[0] * 1.3 + 0.1, col[1] * 1.3 + 0.08, col[2] * 1.3 + 0.06];
        this.spawn(hubX - headX * r * dir, hubY - r * 0.6, hubZ - headZ * r * dir, fx * 0.3 - headX * dir * 2 + rnd(0.8), 0.6 + Math.random(), fz * 0.3 - headZ * dir * 2 + rnd(0.8),
          0.3 + Math.random() * 0.35, 1.5 + Math.random(), c, s === SURFACE.SNOW ? 0.3 : 0.18, 1, 1.1, -0.2, KIND.PUFF);
      }
    }
    if (s === SURFACE.SNOW && !inWater) this.snow(st, w, dt, col, { slip, tread, dir, speed, sp, fx, fz, hubX, hubY, hubZ, headX, headZ, sideX, sideZ, r });
    if ((s === SURFACE.SAND || L?.throws && this.wet < 0.35 && slip > 0.8) && !inWater) this.sand(st, w, dt, s === SURFACE.GRASS ? this.colors[SURFACE.DIRT] : col, { part: s === SURFACE.SAND ? 1 : L.throws, slip, tread, dir, speed, sp, fx, fz, hubX, hubY, hubZ, headX, headZ, sideX, sideZ, r });
    // a tyre sunk in mud: what it ploughs into shoved out ahead of it and to both sides, in gobs and in sheets the higher
    // and broader the faster it goes and the deeper it is, and the muddy water standing in the rut with it
    const sink = w.sink || 0;
    if (s === SURFACE.MUD && !inWater && sink > 0.05 && sp > 0.8) {
      const deep = Math.min(1, (sink - 0.04) / 0.2), gy = hubY - r + sink * 0.8, going = Math.min(1, sp / 7);
      const front = (w.index ?? 0) < 2 ? 1 : 0.55;                          // (the back tyres run in the front ones' ruts)
      const at = (out) => [hubX + headX * r * 0.55 * dir + sideX * out * 0.16 + rnd(0.07), hubZ + headZ * r * 0.55 * dir + sideZ * out * 0.16 + rnd(0.07)];
      st.plough += dt * Math.min(90, sp * (0.3 + deep) * 13) * front;
      while (st.plough > 1) {
        st.plough -= 1;
        const out = Math.random() < 0.5 ? -1 : 1, v = sp * (0.3 + Math.random() * 0.5), [x, z] = at(out);
        const k = 0.5 + Math.random() * 0.25, c = [col[0] * k, col[1] * k, col[2] * k];
        this.spawn(x, gy, z, fx * 0.5 + sideX * out * v * 0.75 + rnd(0.3), 0.7 + (0.5 + 1.3 * Math.random()) * (1 + 2.2 * going) * (0.4 + 0.6 * deep), fz * 0.5 + sideZ * out * v * 0.75 + rnd(0.3),
          lerp(L.size[0], L.size[1], Math.random()) * (1 + 0.4 * deep), 0.9 + Math.random() * 0.7, c, 1, 0, 0.3, 9.81, KIND.GLOB);
      }
      st.sheet += dt * Math.min(110, sp * sp * deep * 2.6) * front;
      while (st.sheet > 1) {
        st.sheet -= 1;
        const out = Math.random() < 0.5 ? -1 : 1, v = Math.min(9, sp * 0.85) * (0.4 + Math.random() * 0.65), [x, z] = at(out);
        const vx = fx * 0.55 + sideX * out * v * 0.85 + rnd(0.4), vy = v * (0.55 + Math.random() * 0.8), vz = fz * 0.55 + sideZ * out * v + rnd(0.4);
        if (Math.random() < 0.45) this.mudSheet(x, gy, z, vx * 0.9, vy, vz * 0.9, (0.13 + 0.2 * going) * (0.6 + 0.6 * deep) * (0.7 + Math.random() * 0.6), col);
        else for (let j = 0; j < 3; j++) this.spawn(x, gy, z, vx * (0.8 + Math.random() * 0.4), vy * (0.8 + Math.random() * 0.5), vz * (0.8 + Math.random() * 0.4), 0.016 + Math.random() * 0.026, 0.8 + Math.random() * 0.6, [col[0] * 0.8, col[1] * 0.78, col[2] * 0.76], 0.95, 0, 0.35, 9.81, KIND.DROP);
      }
    }
    // dropping into deep mud, or running into it at speed: it slaps up round the tyre in a crown
    if (s === SURFACE.MUD && !inWater) {
      const rate = dt > 0 ? (sink - st.sink) / dt : 0, hit = Math.min(1, sink / 0.12) * Math.min(1, Math.max(0, rate - 0.5) / 2) * Math.min(1, (sp + slip * 0.3) / 6);
      st.slap = Math.max(0, st.slap - dt);
      if (hit > 0.12 && st.slap <= 0) { st.slap = 0.22; this.mudCrown(hubX + headX * r * 0.3 * dir, hubY - r + sink, hubZ + headZ * r * 0.3 * dir, fx, fz, hit, col, 0.3); }
      st.sink = sink;
    } else st.sink = 0;
    // dust rolling up behind on dry ground at speed: a plume that thickens the faster the truck goes, billowing up
    // and hanging in the air behind it for seconds (most from the rear wheels, which drive through the front's; a wet
    // map's earth, the taiga's, raises little: dustiness). It used to be a few faint puffs, gone at a glance.
    const dry = s === SURFACE.DIRT || s === SURFACE.GRAVEL || s === SURFACE.SAND || s === SURFACE.ROAD;
    if (dry && sp > 3 && !inWater && this.dustiness > 0) {
      const thick = Math.min(1, (sp - 3) / 14) * this.dustiness * (s === SURFACE.ROAD ? 0.05 : s === SURFACE.GRAVEL ? 0.7 : 1);
      const rear = (w.index ?? 2) >= 2 ? 1 : 0.45;
      st.dust += dt * 30 * thick * rear;
      while (st.dust > 1) {
        st.dust -= 1;
        // (the finest of the sand, hardly paler than the rest of it; dirt's dust is)
        const c = s === SURFACE.SAND ? [col[0] * 1.12 + 0.03, col[1] * 1.12 + 0.03, col[2] * 1.12 + 0.03] : [col[0] * 1.4 + 0.12, col[1] * 1.4 + 0.1, col[2] * 1.4 + 0.08];
        const out = rnd(1.4);                                             // (drifting out over the verges)
        this.spawn(hubX + rnd(0.45) - headX * r, hubY - r * 0.6, hubZ + rnd(0.45) - headZ * r,
          fx * 0.3 + sideX * out + rnd(0.5), 0.4 + Math.random() * 1.1, fz * 0.3 + sideZ * out + rnd(0.5),
          0.7 + Math.random() * 0.6, 2.6 + Math.random() * 2.4, c, 0.07 + 0.08 * thick, 1.25, 1.1, -0.18, KIND.PUFF);
      }
    }
    // wet ground at speed (this.wet: how wet it is, core/Game.js wetK): the tread lifts the water off it, a fine spray
    // hanging low behind each tyre, thickest off a road's film of water and brown off bare earth; and drops of it flung
    // off the tread as it lifts (not in mud, which throws its own)
    const sprays = SPRAYS[s] || 0;
    if (this.wet > 0.05 && sprays > 0 && !inWater && sp > 5) {
      const k = this.wet * sprays * Math.min(1, (sp - 5) / 15), muddy = s === SURFACE.DIRT || s === SURFACE.RIVERBED;
      const rear = (w.index ?? 2) >= 2 ? 1 : 0.6;
      st.mist += dt * 30 * k * rear;
      while (st.mist > 1) {
        st.mist -= 1;
        // (carried along in the truck's wake a moment, then hanging where it was lifted, low over the ground and rising
        // as it spreads, so that it is never cut off flat where it would reach down into the road)
        const c = Math.random() * 0.25 + 0.6;
        this.spawn(hubX - headX * r * dir + rnd(0.15), hubY - r * (0.35 + Math.random() * 0.15), hubZ - headZ * r * dir + rnd(0.15),
          fx * c + sideX * rnd(0.6), 0.5 + Math.random() * 0.5, fz * c + sideZ * rnd(0.6), 0.12 + Math.random() * 0.1, 0.4 + Math.random() * 0.35,
          muddy ? [0.24, 0.19, 0.135] : [0.88, 0.92, 0.95], muddy ? 0.09 : 0.07, 1, 2, -0.2, KIND.MIST);
      }
      // (the drops leave the tread low at the back of the contact patch, most of them caught by the wheel arch)
      st.fling += dt * Math.min(12, Math.max(0, tread - 3) * k);
      while (st.fling > 1) {
        st.fling -= 1;
        const th = 0.1 + Math.random() * 0.35, v = Math.min(12, tread) * (0.3 + Math.random() * 0.3);
        this.drop(hubX - headX * r * Math.sin(th) * dir + rnd(0.1), hubY - r * Math.cos(th), hubZ - headZ * r * Math.sin(th) * dir + rnd(0.1),
          fx - headX * Math.cos(th) * dir * v + sideX * rnd(0.25) * v, (Math.sin(th) * 0.9 + 0.2) * v, fz - headZ * Math.cos(th) * dir * v + sideZ * rnd(0.25) * v, muddy, 0.5);
      }
    }
    if (inWater) {
      // (water over mud is brown, and the rain in a hole in a track or in its ruts, stirred up with the earth under it)
      const muddy = s === SURFACE.MUD || this.ground?.holeWater?.(hubX, hubZ) > -1e8 || this.ground?.rainWater?.(hubX, hubZ) > -1e8;
      // (a puddle, not a lake or a river: its rings and foam no wider than it, a rut's or a hole's)
      const pool = !(this.ground?.water?.(hubX, hubZ) > -1e8) ? 0.3 : 1;
      const depth = Math.min(water, r * 1.2);
      const wy = hubY - r + water;                                         // the water's surface here
      // driving into the water: the tyre splashes it up round itself, a crown of it
      if (st.wet < 0.05 && sp > 1.8) {
        const n = Math.min(26, Math.round(3 + sp * (1 + depth * 3)));
        for (let k = 0; k < n; k++) {
          const a = Math.random() * Math.PI * 2, out = sp * (0.18 + Math.random() * 0.3);
          this.splash(hubX + Math.cos(a) * 0.2, wy, hubZ + Math.sin(a) * 0.2, fx * 0.55 + Math.cos(a) * out, Math.min(6, sp * (0.25 + Math.random() * 0.35)), fz * 0.55 + Math.sin(a) * out, muddy, 0.12 + depth * 0.25);
          for (let q = 0; q < 3; q++) this.drop(hubX + rnd(0.25), wy, hubZ + rnd(0.25), fx * 0.5 + Math.cos(a) * out * 1.3, Math.min(6.5, sp * (0.3 + Math.random() * 0.45)), fz * 0.5 + Math.sin(a) * out * 1.3, muddy, 1.2);
        }
        this.ring(hubX, hubZ, 0.3 * pool, 1.8 * pool, 1.4 * pool, 0.17, false);
      }
      const lead = (w.index ?? 0) < 2 ? 1 : 0.4;
      // rooster tail: off the back of the tread where it comes up out of the water (most of it caught in the arch: it
      // comes away low)
      if (water < r * 1.8 && tread > 1.2) {
        st.tail += dt * Math.min(75, tread * (3 + 12 * depth) + slip * 6);
        const th0 = Math.acos(Math.max(-1, Math.min(1, (r - water) / r)));
        while (st.tail > 1) {
          st.tail -= 1;
          const th = Math.max(0.2, th0) + Math.random() * 0.4;
          const v = Math.min(9 + slip * 0.4, tread) * (0.45 + Math.random() * 0.45);
          const x = hubX - headX * r * Math.sin(th) * dir + rnd(0.1), z = hubZ - headZ * r * Math.sin(th) * dir + rnd(0.1), y = Math.max(wy, hubY - r * Math.cos(th));
          const vx = fx - headX * Math.cos(th) * dir * v + sideX * rnd(0.3) * v, vy = Math.min(5.5, (Math.sin(th) * 0.7 + 0.2) * v), vz = fz - headZ * Math.cos(th) * dir * v + sideZ * rnd(0.3) * v;
          if (Math.random() < 0.45) this.splash(x, y, z, vx * 0.92, vy * 0.9, vz * 0.92, muddy, 0.07 + depth * 0.18, 0.6);
          else this.drop(x, y, z, vx, vy, vz, muddy, 1.1);
        }
      }
      // sheets thrown out sideways from where the tyre ploughs through (the back ones run in the front ones' wake)
      if (sp > 1) {
        st.sheet += dt * Math.min(95, sp * (0.8 + sp * 0.6) * depth * 11) * lead;
        const v = Math.min(10.5, 0.6 + sp * 0.68);
        while (st.sheet > 1) {
          st.sheet -= 1;
          const out = Math.random() < 0.5 ? -1 : 1, x = hubX + sideX * out * 0.16 + headX * r * 0.6 * dir, z = hubZ + sideZ * out * 0.16 + headZ * r * 0.6 * dir;
          this.curtain(st, 1, x, wy, z, sideX, sideZ, out, fx * 0.62, fz * 0.62, v, muddy, 0.1 + Math.min(0.5, depth) * 0.5);
          if (Math.random() < 0.7) { const q = v * (0.7 + 0.6 * Math.random()); this.drop(x, wy, z, fx * 0.62 + sideX * out * q + rnd(0.8), q * (0.4 + 0.5 * Math.random()), fz * 0.62 + sideZ * out * q + rnd(0.8), muddy, 1.2); }
        }
        if (Math.random() < dt * sp * 0.5 * lead) this.mist(hubX, wy + 0.2, hubZ, fx * 0.5 + rnd(0.8), 0.6 + Math.random() * 0.8, fz * 0.5 + rnd(0.8), muddy, 0.35 + depth * 0.5);
      }
      // foam where the tyre stirs the surface
      if ((sp > 0.3 || tread > 0.8) && Math.random() < dt * (1 + sp * 0.9 + tread * 0.3)) {
        this.ring(hubX + rnd(0.25 * pool), hubZ + rnd(0.25 * pool), (0.18 + Math.random() * 0.14) * pool, (0.3 + sp * 0.08) * pool, (1.2 + Math.random() * 0.8) * (0.5 + 0.5 * pool), 0.5, true, muddy ? MUDDY_FOAM : FOAM);
      }
    }
    st.wet = water;
  }

  /**
   * A tyre sliding or spinning on dry tarmac: its rubber heats (st.heat), and past a second or so of it smokes, the more the faster it slides. The smoke leaves the
   * patch the way the tread throws it: back from under a wheel that spins, on ahead of one that is locked. Told to the air that flows (this.smoking: render/Smoke.js), and
   * as puffs for where that is not (its box's outside, the graphics levels without it).
   */
  tyreSmoke(key, st, w, dt, on, { slip, speed, tread, dir, hubX, hubY, hubZ, headX, headZ, r }) {
    const over = on ? Math.max(0, slip - 2.4) : 0, dry = Math.max(0, 1 - 2.4 * this.wet); st.heat = Math.min(1.3, Math.max(0, (st.heat || 0) + dt * (over * 0.24 * dry - 0.55 * (st.heat || 0) - 0.12)));
    const hot = Math.min(1, Math.max(0, (st.heat - 0.14) / 0.5)), k = dry * Math.min(1, over / 11) ** 0.75 * hot * hot * (3 - 2 * hot); if (k < 0.02) { st.puff = 0; return; }
    const back = speed - dir * tread, gx = headX * (speed * 0.16 + back * 0.3), gz = headZ * (speed * 0.16 + back * 0.3), wide = this.treadWidth || 0.24, x = hubX - headX * r * 0.22 * dir, z = hubZ - headZ * r * 0.22 * dir, y = hubY - r + 0.05;
    this.smoking.push({ key, x, y, z, go: { x: gx, y: 0.5 + 0.03 * tread, z: gz }, k, wide }); st.puff = (st.puff || 0) + dt * (10 + 24 * k) * this.rich;
    while (st.puff > 1) {
      st.puff -= 1; const u = Math.random(), a = rnd(wide * 0.5);
      this.spawn(x + headZ * a - headX * speed * dt * u, y + 0.08, z - headX * a - headZ * speed * dt * u, gx + rnd(0.7), 0.45 + Math.random() * 0.7, gz + rnd(0.7), 0.24 + 0.2 * Math.random(), 2.4 + 2.4 * Math.random() * k, TYRE_SMOKE, (0.2 + 0.34 * k) / Math.max(0.6, this.rich), 0.95 + 0.5 * Math.random(), 1.5, -0.12, KIND.SMOKE);
    }
  }

  /**
   * Snow off a tyre: off the back of its tread a plume of powder and crystals, the more the faster it turns and the deeper it lies in it; a fan
   * over the side it slides to; what it ploughs through turned out to both sides; and behind the car the finest of it, sucked up in its wake,
   * hanging in the light. Snow driven hard gives little, and that fine; fresh snow flies in sheets.
   */
  snow(st, w, dt, col, { slip, tread, dir, sp, fx, fz, hubX, hubY, hubZ, headX, headZ, sideX, sideZ, r }) {
    const sink = Math.min(0.35, w.sink || 0), rich = this.rich, gy = hubY - r + sink * 0.7, slide = w.vy || 0, front = (w.index ?? 0) < 2, spin = Math.min(16, Math.max(0, slip - 0.5 * Math.abs(slide)));
    const white = () => { const k = 0.88 + Math.random() * 0.1; return [col[0] * k, col[1] * k, col[2] * k]; };
    const crystal = (x, y, z, vx, vy, vz) => { const i = this.spawn(x, y, z, vx, vy, vz, 0.003 + 0.007 * Math.random() ** 2, 0.7 + Math.random() * 0.7, white(), 0.95, 0, 0.5, 9.81, KIND.GRAIN); this.what[i] = Math.random() < 0.12 ? ON_GLASS.WATER : ON_GLASS.NONE; };   // (here and there one melts on the glass)
    const cloud = (x, y, z, vx, vy, vz, size, life, a) => {
      // (a part that falls back where it was thrown, a part so fine that the air holds it)
      const fine = Math.random() < 0.45, i = fine ? this.spawn(x, y, z, vx * 0.75, Math.min(2.4, vy * 0.6), vz * 0.75, size * 1.4, life * 1.9, white(), a * 0.42, size * 3, 1.9, 0.5, KIND.POWDER)
        : this.spawn(x, y, z, vx, Math.min(6, vy), vz, size, life, white(), a, size * (2.2 + 1.8 * Math.random()), 1.3, 6, KIND.POWDER);
      this.what[i] = ON_GLASS.NONE;
      for (let k = 0; k < 3; k++) crystal(x + rnd(0.08), y, z + rnd(0.08), vx * (0.75 + 0.55 * Math.random()) + rnd(0.7), vy * (0.8 + 0.6 * Math.random()), vz * (0.75 + 0.55 * Math.random()) + rnd(0.7));
    };
    const dug = spin > 0.5 ? spin * (0.5 + 3 * sink) : 0, shed = Math.max(0, tread - 3) * (0.2 + 2.4 * sink) * (front ? 0.55 : 1);
    st.grain += dt * Math.min(110, (dug * 26 + shed * 18) * rich);
    while (st.grain > 1) {
      st.grain -= 1;
      const th = 0.12 + 0.85 * Math.random() ** 1.3, v = Math.min(16, tread) * (dug > shed ? 0.4 + 0.5 * Math.random() : 0.22 + 0.32 * Math.random()), side = rnd(0.22) * v;
      cloud(hubX - headX * r * Math.sin(th) * dir + sideX * rnd(0.1), Math.max(gy, hubY - r * Math.cos(th)), hubZ - headZ * r * Math.sin(th) * dir + sideZ * rnd(0.1),
        fx * 0.86 - headX * Math.cos(th) * dir * v + sideX * side, (Math.sin(th) * 0.8 + 0.12) * v, fz * 0.86 - headZ * Math.cos(th) * dir * v + sideZ * side, 0.1 + 0.1 * Math.random() + 0.4 * sink, 0.75 + 0.6 * Math.random(), 0.8);
    }
    const push = Math.max(0, Math.abs(slide) - 0.6) * (0.45 + 3.4 * sink) * (front ? 1 : 0.85);
    st.sheet += dt * Math.min(80, push * 22 * rich);
    while (st.sheet > 1) {
      st.sheet -= 1;
      const o = Math.sign(slide), v = Math.min(9, Math.abs(slide) * 0.7 + sp * 0.18) * (0.5 + 0.6 * Math.random()), a = rnd(0.8) * r;
      cloud(hubX + sideX * o * 0.15 + headX * a, gy + 0.03, hubZ + sideZ * o * 0.15 + headZ * a, fx * 0.7 + sideX * o * v + rnd(0.4), v * (0.45 + 0.5 * Math.random()) + 0.5, fz * 0.7 + sideZ * o * v + rnd(0.4), 0.14 + 0.15 * Math.random() + 0.35 * sink, 0.9 + 0.6 * Math.random(), 0.75);
    }
    st.plough += dt * Math.min(60, Math.max(0, sp - 2) * Math.max(0, sink - 0.02) * 52 * (front ? 1 : 0.35) * rich);
    while (st.plough > 1) {
      st.plough -= 1;
      const o = Math.random() < 0.5 ? -1 : 1, v = Math.min(7, sp * 0.4) * (0.4 + 0.7 * Math.random());
      cloud(hubX + headX * r * 0.5 * dir + sideX * o * 0.14, gy + 0.02, hubZ + headZ * r * 0.5 * dir + sideZ * o * 0.14, fx * 0.62 + sideX * o * v, v * (0.35 + 0.5 * Math.random()) + 0.3, fz * 0.62 + sideZ * o * v, 0.12 + 0.14 * Math.random() + 0.25 * sink, 0.7 + 0.5 * Math.random(), 0.7);
    }
    // the wake: at speed the air behind the car lifts the finest of it, and it hangs there, going off down the wind
    if (!front && sp > 5) {
      st.mist += dt * Math.min(15, (sp - 5) * (0.32 + 2.2 * sink) + dug * 0.8 + push * 0.6) * rich;
      while (st.mist > 1) {
        st.mist -= 1; const k = Math.min(1, sp / 25);
        const i = this.spawn(hubX - headX * (0.6 + Math.random()) * dir + sideX * rnd(0.6), gy + 0.15 + 0.4 * Math.random(), hubZ - headZ * (0.6 + Math.random()) * dir + sideZ * rnd(0.6), fx * (0.25 + 0.3 * Math.random()) + rnd(0.9), 0.5 + 1.5 * Math.random() * k, fz * (0.25 + 0.3 * Math.random()) + rnd(0.9),
          0.35 + 0.35 * Math.random(), 1.6 + 1.5 * Math.random(), white(), 0.2 + 0.14 * k, 1.3 + 0.8 * k, 1.3, 0.12, KIND.POWDER);
        this.what[i] = ON_GLASS.NONE;
      }
    }
  }

  /**
   * Dry sand moved by one wheel this frame (st: its own tallies, col: the sand's colour). A spinning tread carries what it digs
   * round with it and lets it go up behind: a sheet of it, as thick as it digs deep and spins hard, at the tread's own speed. One
   * sliding sideways pushes sand ahead of its side wall and throws it that way, up over the bonnet of a truck turned hard across
   * a dune. One rolling sunk in it ploughs a low wave out to both sides. All of it tears into grains and falls, the finest hangs
   * and goes off down the wind; and on a slope what it breaks loose runs away downhill.
   */
  sand(st, w, dt, col, { part = 1, slip, tread, dir, speed, sp, fx, fz, hubX, hubY, hubZ, headX, headZ, sideX, sideZ, r }) {
    const sink = Math.min(0.3, w.sink || 0), rich = this.rich * Math.max(0.15, 1 - 1.6 * this.wet) * part, gy = hubY - r + sink * 0.7, slide = w.vy || 0, spin = Math.min(14, Math.max(0, slip - 0.5 * Math.abs(slide)));
    const front = (w.index ?? 0) < 2, shade = () => { const k = 0.78 + Math.random() * 0.34; return [col[0] * k, col[1] * k, col[2] * k]; };
    // a billow and the grains that go with it, from (x, y, z): most of it falls back, a part so fine that it hangs and goes off down the wind
    const throw_ = (x, y, z, vx, vy, vz, size, life, a = 0.85) => {
      const fine = Math.random() < 0.3; vy = Math.min(6.2, vy);
      if (fine) this.spawn(x, y, z, vx * 0.7, Math.min(2.6, vy * 0.6), vz * 0.7, size * 1.5, life * 1.7, shade(), a * 0.4, size * 2.8, 2.4, 0.9, KIND.SAND);
      else this.spawn(x, y, z, vx, vy, vz, size, life, shade(), a, size * (1.3 + 1.3 * Math.random()), 1.15, 8, KIND.SAND);
      for (let k = 0; k < 2; k++) this.spawn(x + rnd(0.06), y, z + rnd(0.06), vx * (0.8 + 0.5 * Math.random()) + rnd(0.6), vy * (0.8 + 0.55 * Math.random()), vz * (0.8 + 0.5 * Math.random()) + rnd(0.6), 0.004 + 0.007 * Math.random(), 0.7 + Math.random() * 0.6, shade(), 0.95, 0, 0.35, 9.81, KIND.GRAIN);
    };
    // off the back of the tread: from where it leaves the ground up to the arch, along its tangent
    const dug = spin > 0.6 ? spin * (0.4 + 4 * sink) : 0, shed = Math.max(0, tread - 2.5) * (0.1 + 2.6 * sink);
    st.grain += dt * Math.min(120, (dug * 30 + shed * 24) * rich);
    while (st.grain > 1) {
      st.grain -= 1;
      const th = 0.12 + 0.85 * Math.random() ** 1.3, v = Math.min(15, tread) * (dug > shed ? 0.42 + 0.5 * Math.random() : 0.28 + 0.34 * Math.random()), side = rnd(0.2) * v;
      throw_(hubX - headX * r * Math.sin(th) * dir + sideX * rnd(0.1), Math.max(gy, hubY - r * Math.cos(th)), hubZ - headZ * r * Math.sin(th) * dir + sideZ * rnd(0.1),
        fx * 0.92 - headX * Math.cos(th) * dir * v + sideX * side, (Math.sin(th) * 0.95 + 0.16) * v, fz * 0.92 - headZ * Math.cos(th) * dir * v + sideZ * side, 0.14 + 0.16 * Math.random() + 0.45 * sink, 0.85 + 0.6 * Math.random());
    }
    // pushed sideways: a fan of it over the side the tyre slides to, the more the deeper it lies in it
    const push = Math.max(0, Math.abs(slide) - 0.7) * (0.35 + 4 * sink) * (front ? 1 : 0.8);
    st.sheet += dt * Math.min(110, push * 26 * rich);
    while (st.sheet > 1) {
      st.sheet -= 1;
      const o = Math.sign(slide), v = Math.min(9, Math.abs(slide) * 0.75 + sp * 0.16) * (0.5 + 0.6 * Math.random()), up = 0.55 + 0.5 * Math.random(), a = rnd(0.8) * r;
      throw_(hubX + sideX * o * 0.15 + headX * a, gy + 0.03, hubZ + sideZ * o * 0.15 + headZ * a, fx * 0.72 + sideX * o * v + rnd(0.4), v * up + 0.5, fz * 0.72 + sideZ * o * v + rnd(0.4), 0.15 + 0.15 * Math.random() + 0.4 * sink, 0.85 + 0.6 * Math.random());
    }
    // ploughed out to both sides by a tyre rolling sunk in it (the back ones run in the front ones' ruts)
    st.plough += dt * Math.min(60, Math.max(0, sp - 2.5) * Math.max(0, sink - 0.03) * 60 * (front ? 1 : 0.35) * rich);
    while (st.plough > 1) {
      st.plough -= 1;
      const o = Math.random() < 0.5 ? -1 : 1, v = Math.min(6, sp * 0.42) * (0.4 + 0.7 * Math.random());
      throw_(hubX + headX * r * 0.5 * dir + sideX * o * 0.14, gy + 0.02, hubZ + headZ * r * 0.5 * dir + sideZ * o * 0.14, fx * 0.62 + sideX * o * v, v * (0.35 + 0.45 * Math.random()) + 0.3, fz * 0.62 + sideZ * o * v, 0.11 + 0.12 * Math.random() + 0.25 * sink, 0.6 + 0.4 * Math.random(), 0.75);
    }
    // the finest of it hanging where it was thrown, thick at first, going off down the wind
    const busy = dug + 0.6 * push;
    if (busy > 0.8) {
      st.mist += dt * Math.min(16, busy * 2.2) * rich;
      while (st.mist > 1) {
        st.mist -= 1;
        const c = shade(), v = Math.min(5, 0.3 * tread + 0.4 * Math.abs(slide));
        this.spawn(hubX - headX * r * dir + rnd(0.25), hubY - r * 0.2, hubZ - headZ * r * dir + rnd(0.25), fx * 0.5 - headX * dir * v * Math.random() + rnd(0.7), 1 + 1.5 * Math.random(), fz * 0.5 - headZ * dir * v * Math.random() + rnd(0.7),
          0.28 + 0.3 * Math.random(), 1.6 + 1.8 * Math.random(), [c[0] * 1.1 + 0.02, c[1] * 1.1 + 0.02, c[2] * 1.1 + 0.02], 0.19, 0.9, 1.1, -0.12, KIND.PUFF);
      }
    }
    // and downhill: dry sand lies no steeper than about 33 degrees, and stirred on anything near it, it runs
    const G = this.ground;
    if (part === 1 && G?.terrain && busy + 0.15 * sp * sink * 10 > 0.4) {
      const gx = (G.terrain(hubX + 0.6, hubZ) - G.terrain(hubX - 0.6, hubZ)) / 1.2, gz = (G.terrain(hubX, hubZ + 0.6) - G.terrain(hubX, hubZ - 0.6)) / 1.2, g = Math.hypot(gx, gz);
      if (g > 0.26) {
        st.run = (st.run || 0) + dt * Math.min(26, (g - 0.2) * 34 * Math.min(2.2, 0.5 + busy * 0.5)) * rich;
        while (st.run > 1) {
          st.run -= 1;
          const v = (0.5 + 1.5 * Math.random()) * Math.min(1.6, g * 2.2), x = hubX - gx / g * (0.2 + 0.3 * Math.random()) + rnd(0.3), z = hubZ - gz / g * (0.2 + 0.3 * Math.random()) + rnd(0.3);
          const i = this.spawn(x, G.height(x, z) + 0.05, z, -gx / g * v + rnd(0.2), 0, -gz / g * v + rnd(0.2), 0.12 + 0.16 * Math.random(), 1.1 + 1.3 * Math.random(), shade(), 0.7, 0.16, 0.25, 0, KIND.SAND);
          this.hug[i] = 1;
        }
      }
    }
  }

  /**
   * Emit for a truck's hull in water this frame: the bow wave where it pushes in, the wake and ripples spreading
   * behind, and a big splash when it drives in fast. (x, z): the truck's position; (vx, vz) its velocity; (fx, fz)
   * its heading; halfW, nose: half its width and how far ahead its nose is; depth: water over the bottom of its body;
   * wy: the water's surface there (or -Infinity dry); (cx, cz): the river's current there.
   */
  hull(key, dt, x, y, z, vx, vz, fx, fz, halfW, nose, depth, wy, cx = 0, cz = 0) {
    let st = this.hulls.get(key);
    if (!st) { st = { depth: 0, wake: 0, bow: 0, spray: 0 }; this.hulls.set(key, st); }
    const wet = wy > -1e8 && depth > 0.06;
    // (the bow wave and wake are the water going past: in a river, its current less the truck's own way through it)
    const sp = Math.hypot(vx, vz), rvx = vx - cx, rvz = vz - cz, rs = Math.hypot(rvx, rvz);
    if (wet) {
      const muddy = this.ground?.surfaceAt?.(x, z)?.id === SURFACE.MUD;
      const d = Math.min(depth, 1.2);
      // the face the water meets: the end pushing into it (the tail, backing up), or, the water running more across
      // the truck than along it (stood in a river), the side it comes at; (bx, bz) out from that face, reach how far
      // out it is, spread half its width, (sx, sz) across it
      const al = rvx * fx + rvz * fz, si = rvx * fz - rvz * fx, endOn = Math.abs(al) >= Math.abs(si);
      const lead = (endOn ? al : si) >= 0 ? 1 : -1;
      const bx = (endOn ? fx : fz) * lead, bz = (endOn ? fz : -fx) * lead, sx = bz, sz = -bx;
      const reach = endOn ? nose * (lead > 0 ? 1 : 0.95) : halfW, spread = endOn ? halfW : nose * 0.85;
      // driving in fast: the water bursts up round the front
      if (st.depth < 0.06 && sp > 2.5) {
        // (thrown out to both sides and ahead, highest off the middle of the nose: one big sheet that opens as it flies)
        const n = Math.min(80, Math.round(6 + sp * sp * (0.4 + d) * 0.9)), up = Math.min(1, 0.45 + d);
        for (let k = 0; k < n; k++) {
          const a = rnd(1.5), c = Math.cos(a), q = Math.sin(a), out = sp * (0.3 + Math.random() * 0.4), px = x + bx * reach * 0.9 + sx * q * spread, pz = z + bz * reach * 0.9 + sz * q * spread;
          const ovx = vx * 0.45 + (bx * c * 0.6 + sx * q) * out, ovy = Math.min(8, sp * (0.22 + Math.random() * 0.42) * up), ovz = vz * 0.45 + (bz * c * 0.6 + sz * q) * out;
          this.splash(px, wy + 0.05, pz, ovx, ovy, ovz, muddy, 0.24 + d * 0.3, 0.95);
          for (let m = 0; m < 3; m++) this.drop(px + rnd(0.2), wy + 0.1, pz + rnd(0.2), ovx * 1.15 + rnd(1), ovy * (0.8 + 0.5 * Math.random()), ovz * 1.15 + rnd(1), muddy, 1.4);
        }
        for (let k = 0; k < Math.min(9, n / 7); k++) this.mist(x + bx * reach * 0.5 + rnd(halfW * 1.2), wy + 0.3, z + bz * reach * 0.5 + rnd(halfW * 1.2), vx * 0.3 + rnd(2), 1 + Math.random() * 2, vz * 0.3 + rnd(2), muddy, 0.7);
        for (let k = 0; k < 8; k++) this.ring(x + rnd(halfW * 1.5), z + rnd(halfW * 1.5), k % 3 === 0 ? 0.4 : 0.6, k % 3 === 0 ? 1.2 : 2.6, 1.8, 0.45, k % 3 === 0, muddy ? MUDDY_FOAM : FOAM);
      }
      if (rs > 0.5) {
        // the bow wave: water heaped up at the front, thrown up and out to both sides
        // (a curtain off either corner, and lower along the face between them; torn drops with it)
        st.bow += dt * Math.min(130, rs * (1 + rs * 0.7) * d * 10);
        st.spray += dt * Math.min(140, rs * rs * d * 6);
        const v = Math.min(11, 0.5 + rs * 0.68);
        while (st.bow > 1) {
          st.bow -= 1;
          const out = Math.random() < 0.5 ? -1 : 1, along = 1 - 0.75 * Math.random() ** 2.2;
          this.curtain(st, 1, x + bx * reach + sx * out * spread * along, wy + 0.03, z + bz * reach + sz * out * spread * along, sx, sz, out, cx + rvx * 0.72, cz + rvz * 0.72, v * (0.35 + 0.65 * along), muddy, 0.13 + d * 0.3);
        }
        while (st.spray > 1) {
          st.spray -= 1;
          const out = Math.random() < 0.5 ? -1 : 1, along = Math.random() ** 0.5, q = v * (0.5 + 0.8 * Math.random()) * (0.4 + 0.6 * along);
          this.drop(x + bx * reach + sx * out * spread * along, wy + 0.05, z + bz * reach + sz * out * spread * along, cx + rvx * 0.75 + sx * out * q + rnd(0.6), q * (0.35 + 0.5 * Math.random()) + 0.3, cz + rvz * 0.75 + sz * out * q + rnd(0.6), muddy, 1.2);
        }
        if (Math.random() < dt * rs * d * 2) this.mist(x + bx * reach + rnd(spread), wy + 0.2, z + bz * reach + rnd(spread), cx + rvx * 0.6 + rnd(1), 0.5 + Math.random(), cz + rvz * 0.6 + rnd(1), muddy, 0.55);
        // the wake: foam peeling off both sides of the bow and down the flanks, rings spreading out behind
        st.wake -= dt;
        if (st.wake <= 0) {
          st.wake = Math.max(0.07, 0.2 - rs * 0.015);
          const fc = muddy ? MUDDY_FOAM : FOAM;
          for (const out of [-1, 1]) {
            this.ring(x + bx * reach * 0.8 + sx * out * spread * 1.05, z + bz * reach * 0.8 + sz * out * spread * 1.05, 0.26, 0.35 + rs * 0.15, 1.6 + d, 0.55, true, fc);
            if (Math.random() < 0.5) this.ring(x - bx * reach * 0.3 + sx * out * spread * 1.15, z - bz * reach * 0.3 + sz * out * spread * 1.15, 0.26, 0.3 + rs * 0.18, 2 + d, 0.42, true, fc);
            this.ring(x - bx * reach * 0.5 + sx * out * spread * 1.1, z - bz * reach * 0.5 + sz * out * spread * 1.1, 0.4, 0.6 + rs * 0.2, 2.2, 0.22, false);
          }
          if (Math.random() < 0.5) this.ring(x - bx * reach + rnd(spread * 0.7), z - bz * reach + rnd(spread * 0.7), 0.3, 0.3 + rs * 0.12, 2.2, 0.45, true, fc);
        }
      } else if (Math.random() < dt * 1.4) {
        // standing in the water: ripples lapping out now and then
        this.ring(x + rnd(halfW), z + rnd(halfW), 0.45, 0.7, 2.4, 0.35, false);
      }
    }
    st.depth = wet ? depth : 0;
  }

  /** A burst (a hard landing in water, a crash). */
  /**
   * An exhaust pop at the tailpipe (x, y, z), blowing out along (dx, dz) from a truck moving at (vx, vz): a flash of
   * flame in a few tongues and a puff of grey smoke drifting up. k: how big (0..1).
   */
  exhaust(x, y, z, dx, dz, vx, vz, k) {
    for (let i = 0, n = 2 + Math.round(2 * k); i < n; i++) {
      const s = 2 + 3 * Math.random();
      this.spawn(x, y, z, vx + dx * s + rnd(0.5), 0.2 + rnd(0.3), vz + dz * s + rnd(0.5), (0.08 + 0.08 * k) * (0.7 + 0.6 * Math.random()),
        0.05 + 0.06 * Math.random(), FLAME, 0.95, 3, 3, 0, KIND.FLAME);
    }
    for (let i = 0; i < 2; i++) {
      this.spawn(x, y, z, vx + dx * 1.2 + rnd(0.3), 0.3, vz + dz * 1.2 + rnd(0.3), 0.12 + 0.1 * k, 0.7 + 0.4 * Math.random(), EXHAUST_SMOKE, 0.2, 1.2, 1.6, -0.25, KIND.PUFF);
    }
  }

  burst(x, y, z, n, color, speed = 4, size = 0.12) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.4 + Math.random() * 0.8);
      this.spawn(x, y, z, Math.cos(a) * v, speed * (0.5 + Math.random()), Math.sin(a) * v, size * (0.4 + Math.random() * 0.6), 0.6 + Math.random() * 0.6, color, 0.85, 0, 0.35, 9.81, KIND.DROP);
    }
  }

  update(dt, ground, camera) {
    this.ground = ground;
    const P = this.pos, Vv = this.vel, M = this.misc, C = this.col;
    const hasWater = !!ground?.water, cx = camera?.position.x, cy = camera?.position.y, cz = camera?.position.z, glass = this.onGlass, W = this.wind;
    // (how fast the camera goes, a jump from one view to another left out)
    if (camera && dt > 0) {
      const u = this.uniforms.uCam.value, L = this._cam ||= camera.position.clone(), k = Math.min(1, dt * 12), dx = (cx - L.x) / dt, dy = (cy - L.y) / dt, dz = (cz - L.z) / dt;
      if (dx * dx + dy * dy + dz * dz < 6400) { u.x += (dx - u.x) * k; u.y += (dy - u.y) * k; u.z += (dz - u.z) * k; }
      L.copy(camera.position);
    }
    this.clock += dt;
    let live = 0;
    for (let i = 0; i < MAX; i++) {
      if (this.life[i] <= 0) { C[i * 4 + 3] = 0; continue; }
      this.life[i] -= dt;
      live++;
      const kind = M[i * 4 + 1];
      const k = Math.max(0, 1 - this.drag[i] * dt);
      // (dust and thrown sand are slowed to the wind, not to a stop)
      const blown = kind === KIND.SAND ? (this.hug[i] ? 0 : 0.8) : kind === KIND.PUFF || kind === KIND.SMOKE ? 1 : 0, wx = W.x * blown, wz = W.z * blown;
      Vv[i * 3] = wx + (Vv[i * 3] - wx) * k; Vv[i * 3 + 1] = Vv[i * 3 + 1] * k - this.grav[i] * dt; Vv[i * 3 + 2] = wz + (Vv[i * 3 + 2] - wz) * k;
      P[i * 3] += Vv[i * 3] * dt; P[i * 3 + 1] += Vv[i * 3 + 1] * dt; P[i * 3 + 2] += Vv[i * 3 + 2] * dt;
      M[i * 4] += this.grow[i] * dt;
      M[i * 4 + 2] += this.spin[i] * dt;
      const t = Math.max(0, this.life[i] / this.maxLife[i]);
      this.age[i] = 1 - t;
      if (SOFT[kind] && ((i + this._tick) & 7) === 0) this.foot[i] = this.footAt(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
      // flat things fade as they spread; the rest fade out at the end of their life (and in at the start, softly)
      C[i * 4 + 3] = this.a0[i] * (kind === KIND.RING || kind === KIND.FOAM ? t * Math.min(1, (1 - t) * 12) : Math.min(1, t * 2.5));
      if (this.hug[i] && ground && ((i + this._tick) & 1) === 0) P[i * 3 + 1] = ground.height(P[i * 3], P[i * 3 + 2]) + M[i * 4] * 0.3;
      // what flies into the camera hits its glass (onGlass(x, y, how big, its colour, what it is, ON_GLASS): render/Lens.js), and is gone
      if (glass && (kind === KIND.GLOB || kind === KIND.SHEET || kind === KIND.DROP || kind === KIND.SPLASH || kind === KIND.GRAIN || kind === KIND.SAND) && this.what[i] !== ON_GLASS.NONE) {
        const ex = P[i * 3] - cx, ey = P[i * 3 + 1] - cy, ez = P[i * 3 + 2] - cz;
        if (ex * ex + ey * ey + ez * ez < 0.8) {
          _hit.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).project(camera);
          if (_hit.z < 1 && _hit.z > -1 && Math.abs(_hit.x) < 1.4 && Math.abs(_hit.y) < 1.4) glass(_hit.x, _hit.y, Math.min(0.07, 0.008 + M[i * 4] * (kind === KIND.SHEET || kind === KIND.SPLASH || kind === KIND.SAND ? 0.3 : 0.7)), [C[i * 4], C[i * 4 + 1], C[i * 4 + 2]], this.what[i]);
          this.life[i] = 0; C[i * 4 + 3] = 0; continue;
        }
      }
      // what falls stops on the ground or in the water (checked every other frame, by halves of the pool)
      if (this.grav[i] > 1 && ground && ((i + this._tick) & 1) === 0) {
        const x = P[i * 3], z = P[i * 3 + 2], y = P[i * 3 + 1];
        const wl = hasWater ? ground.water(x, z) : -1e9;
        if (wl > -1e8 && y < wl && Vv[i * 3 + 1] < 0) {
          // back into the water: a little ring where a drop lands, a patch of foam where spray does
          if (kind === KIND.DROP && Math.random() < 0.1) this.ring(x, z, 0.06 + Math.random() * 0.05, 0.55, 0.7, 0.4, false);
          else if (kind === KIND.SPLASH && Math.random() < 0.14) this.ring(x, z, M[i * 4] * 0.7, 0.3, 1, 0.4, true, C[i * 4] < 0.5 ? MUDDY_FOAM : FOAM);
          this.life[i] = 0; C[i * 4 + 3] = 0; continue;
        }
        const h = ground.height(x, z);
        if (y < h) {
          if (kind === KIND.CHUNK || kind === KIND.GLOB) {
            // a clod lands and stays a moment, squashed flat; a big one leaves a splat of mud on the ground (onLand:
            // render/TrackMap.js), which stays when it is gone
            if (Vv[i * 3 + 1] < -0.5) {
              if (this.onLand && M[i * 4] > 0.04 && C[i * 4] + C[i * 4 + 1] < 0.5) this.onLand(x, z, M[i * 4]);
              // (a gob of wet mud bursts where it lands: it is the splat it leaves that stays)
              if (kind === KIND.GLOB) { this.life[i] = 0; C[i * 4 + 3] = 0; continue; }
              this.life[i] = Math.min(this.life[i], 0.8); this.maxLife[i] = Math.max(this.life[i], 0.01); this.grow[i] = 0; this.spin[i] = 0;
            }
            P[i * 3 + 1] = h + 0.015; Vv[i * 3] = Vv[i * 3 + 1] = Vv[i * 3 + 2] = 0; this.grav[i] = 0;
          } else if (kind === KIND.SHARD) {
            P[i * 3 + 1] = h + 0.01; Vv[i * 3] = Vv[i * 3 + 1] = Vv[i * 3 + 2] = 0; this.grav[i] = 0; this.spin[i] = 0;
          } else { this.life[i] = 0; C[i * 4 + 3] = 0; }
        }
      }
    }
    this._tick = (this._tick || 0) + 1;
    // (nothing to draw and nothing that was: no upload)
    if (live || this.live) for (const a of Object.values(this.attr)) a.needsUpdate = true;
    this.live = live;
    void camera;
  }
}

/** The winch line: a thin tube from the fairlead to the anchor, sagging when slack. */
export class Rope {
  constructor(scene) {
    this.mat = new THREE.MeshStandardMaterial({ color: 0x2b2b28, roughness: 0.6, metalness: 0.5 });
    this.mesh = null;
    this.scene = scene;
    this.pts = Array.from({ length: 14 }, () => new THREE.Vector3());
  }

  update(a, b, slack) {
    if (!a) { if (this.mesh) this.mesh.visible = false; return; }
    const n = this.pts.length;
    const d = a.distanceTo(b);
    const sag = Math.max(0, slack) * 0.5 + d * 0.004;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      this.pts[i].lerpVectors(a, b, t);
      this.pts[i].y -= sag * 4 * t * (1 - t);
    }
    const curve = new THREE.CatmullRomCurve3(this.pts);
    const g = new THREE.TubeGeometry(curve, 24, 0.012, 5, false);
    if (!this.mesh) { this.mesh = new THREE.Mesh(g, this.mat); this.mesh.castShadow = true; this.scene.add(this.mesh); } else { this.mesh.geometry.dispose(); this.mesh.geometry = g; }
    this.mesh.visible = true;
  }
}
