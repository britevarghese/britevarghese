// Light in the air: the headlamps' beams and the sun's through the trees. Air is never quite clear: haze, falling snow, drizzle, the dust and powder
// the tyres throw up. What of a light it sends to the eye along each pixel's line of sight, from the camera as far as what the pixel shows, is
// added up here, at half the picture's size, and laid on by depth (render/Post.js). 'high' and 'ultra' graphics.
//
//   beams   each lamp is a cone. The line of sight's stretch inside it is found exactly, and points on it are taken evenly by the angle they are
//           seen under from the lamp (Kulla and Fajardo's equi-angular sampling): most where the light is brightest, close to the lamp, so a few do
//   shafts  the sun's: how much of the way from a pixel to the sun, on the screen, is open sky (the depth says): between trunks and over ridges it
//           comes through in rays
//   damp    where the air itself is thick (a rainforest's, a map's `damp`; any wood's after rain, at dawn): the sun's light in it, wherever you look. The
//           sun's own shadow map says for each of some points on the line of sight whether the sun gets there past the leaves: shafts stand in the gaps
//           between the crowns, and the cars drive through them
import * as THREE from 'three';
import { DEPTH_GLSL } from './Depth.js';

/** The most lamps at once (the nearest). */
export const LAMPS = 6;

export const BEAMS = /* glsl */`
uniform sampler2D tDepth;
uniform sampler2D tNoise;  // (the sky's: a tileable cloud)
uniform vec3 uDepth;
${DEPTH_GLSL}
uniform vec2 uInvP;        // half the view's width and height at a distance of 1 m
uniform vec2 uTexel;       // the depth's own
uniform int uLamps;
uniform vec4 uPos[${LAMPS}];       // where each lamp is, from the camera, and how far it reaches (m)
uniform vec4 uDir[${LAMPS}];       // the way it shines, and the cosine of its edge
uniform vec4 uCol[${LAMPS}];       // its colour, and the cosine of the edge of its core
uniform float uHaze;       // how much there is in the air to light up
uniform mat3 uTurn;        // from the camera's frame to the world's
uniform vec3 uEye;
uniform vec2 uDrift;       // how far the wind has carried the wisps
uniform vec3 uSun;         // where the sun is in the picture (uv), and how near its middle the picture is to it (0: none)
uniform vec3 uSunC;
uniform vec3 uSunV;        // the way to it, in the camera's frame
uniform highp sampler2DShadow tSunMap;   // the sun's shadow map (the wide one), and where in it a point of the world is
uniform mat4 uSunMat;
uniform vec3 uDamp;        // how much of the sun the air gives back a metre, how much of it low down by the ground, and how far off (m) it is added up to
uniform vec3 uDampC;       // the sun's colour there; uDampSky: the sky's light in the same air, in the shade too
uniform vec3 uDampSky;
uniform float uGround;     // (the ground's height about here: it lies thickest over it)
varying vec2 vUv;
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
// the stretch of the line from the eye along v inside lamp i's cone, before 'far': (from, to), to < from for none
vec2 inside(int i, vec3 v, float far) {
  vec3 L = uPos[i].xyz, d = uDir[i].xyz; float R = uPos[i].w, k = uDir[i].w, tc = dot(L, v), D2 = dot(L, L) - tc * tc;
  if (D2 > R * R) return vec2(1.0, 0.0);
  float h = sqrt(R * R - D2), a = max(0.15, tc - h), b = min(far, tc + h), k2 = k * k;
  float vd = dot(v, d), m = -dot(L, d), A = vd * vd - k2, B = vd * m + k2 * tc, C = m * m - k2 * dot(L, L), q = B * B - A * C;
  if (abs(A) < 1e-5) return vec2(a, b);
  if (q < 0.0) return A > 0.0 && m > 0.0 ? vec2(a, b) : vec2(1.0, 0.0);
  q = sqrt(q); float t0 = (-B - q) / A, t1 = (-B + q) / A; if (t0 > t1) { float s = t0; t0 = t1; t1 = s; }
  if (A < 0.0) { if (m + vd * (t0 + t1) * 0.5 <= 0.0) return vec2(1.0, 0.0); return vec2(max(a, t0), min(b, t1)); }
  return vd > 0.0 ? vec2(max(a, t1), b) : vec2(a, min(b, t0));
}
void main() {
  vec2 c = (floor(gl_FragCoord.xy) * 2.0 + 0.5) * uTexel;
  float z = depthAt(textureLod(tDepth, c, 0.0).r, uDepth), j = ign(gl_FragCoord.xy);
  vec3 v = vec3((c * 2.0 - 1.0) * uInvP, -1.0); float lv = length(v); v /= lv;
  vec3 got = vec3(0.0);
  for (int i = 0; i < ${LAMPS}; i++) {
    if (i >= uLamps) break;
    vec2 s = inside(i, v, min(z * lv, 160.0)); if (s.y <= s.x) continue;
    vec3 L = uPos[i].xyz, d = uDir[i].xyz; float tc = dot(L, v), D = max(sqrt(max(0.0, dot(L, L) - tc * tc)), 0.3), A = atan(s.x - tc, D), B = atan(s.y - tc, D), sum = 0.0;
    for (int k = 0; k < STEPS; k++) {
      float t = tc + D * tan(mix(A, B, (float(k) + j) / float(STEPS))); vec3 w = v * t - L; float r = max(length(w), 0.05); w /= r;
      vec3 p = uTurn * (v * t) + uEye;
      float wisp = textureLod(tNoise, p.xz * 0.021 + p.y * 0.013 + uDrift, 0.0).r * 0.6 + textureLod(tNoise, p.xz * 0.083 - p.y * 0.05 + uDrift * 2.3, 0.0).r * 0.4;
      // (a bright core down the road, and a wide faint spill to its sides)
      float ca = dot(w, d), spill = smoothstep(uDir[i].w, 1.0, ca), full = 0.6 * spill * spill + 0.7 * smoothstep(uCol[i].w, 0.998, ca), end = max(1.0 - r / uPos[i].w, 0.0);
      // (and cut off at the top, as a headlamp's is by law: little of it goes up over the way it points)
      full *= mix(1.0, 0.14, smoothstep(0.0, 0.3, dot(vec3(uTurn[0].y, uTurn[1].y, uTurn[2].y), w - d)));
      // (seen from behind, a beam is faint; coming at you it blinds)
      float at = max(dot(w, -v), 0.0);
      // (least of it right before the lamp, where light from a point would be without end: the beam is a long shaft down the road, not a white cloud over the bonnet)
      full *= 1.6 * r * r / ((r + 6.0) * (r + 6.0));
      sum += full * end * end * (0.35 + 1.1 * smoothstep(0.35, 0.72, wisp)) * (0.55 + 2.2 * at * at * at) * exp(-0.12 * max(0.0, p.y - uEye.y - 1.0));
    }
    got += uCol[i].rgb * sum * (B - A) / (D * float(STEPS));
  }
  got *= uHaze;
  if (uSun.z > 0.0) {
    float toward = max(dot(v, uSunV), 0.0), open = 0.0, w = 0.0;
    float near = pow(toward, 7.0) * 0.75 + pow(toward, 40.0) * 0.5;
    if (near > 0.004) {
      vec2 way = (uSun.xy - c) * 0.85;
      for (int k = 0; k < SHAFT; k++) {
        float f = (float(k) + j) / float(SHAFT), e = 1.0 - 0.55 * f; vec2 q = c + way * f;
        if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) { open += 0.35 * e; w += e; continue; }
        open += e * step(2600.0, depthAt(textureLod(tDepth, q, 0.0).r, uDepth)); w += e;
      }
      open /= w;
      got += uSunC * near * open * open * uSun.z * smoothstep(3.0, 45.0, z);
    }
  }
  if (uDamp.x > 0.0) {
    vec3 dir = uTurn * v; float far = min(z * lv, uDamp.z), len = far - 0.8, toward = dot(v, uSunV), sun = 0.0, sky = 0.0, left = 1.0;
    if (len > 0.5) {
      // (seen toward the sun it is far brighter than away from it: drops this small send light on ahead)
      float g = 0.5, ph = 0.35 + 0.9 * (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * toward, 1.5) * 0.25, st = len / float(DAMP);
      for (int k = 0; k < DAMP; k++) {
        vec3 p = uEye + dir * (0.8 + (float(k) + j) * st); float low = exp(-max(p.y - uGround, 0.0) * 0.09);
        float wisp = textureLod(tNoise, p.xz * 0.013 + p.y * 0.01 + uDrift * 1.6, 0.0).r * 0.65 + textureLod(tNoise, p.xz * 0.057 - p.y * 0.04 + uDrift * 3.0, 0.0).r * 0.35, d = uDamp.x * (1.0 + uDamp.y * low) * (0.35 + 1.3 * smoothstep(0.3, 0.75, wisp)) * st;
        vec3 q = (uSunMat * vec4(p, 1.0)).xyz; float lit = q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0 && q.z < 1.0 ? textureLod(tSunMap, vec3(q.xy, q.z - 0.0006), 0.0) : 0.55;
        sun += lit * d * left; sky += d * left; left *= exp(-d * 0.9);
      }
      got += uDampC * sun * ph + uDampSky * sky;
    }
  }
  // (how far, for the grade to tell which of these a pixel is with: no lamp reaches 300 m. Left as it was, the sky's 'for ever' next to a leaf gave no
  // answer at all, and the tree had holes in its light)
  gl_FragColor = vec4(min(got, vec3(8.0)), min(z, 300.0));
}`;

/** Laid on by the grade: the half-size ones round a pixel, by how near and by how alike in distance. */
export const BEAMS_ON = /* glsl */`
uniform sampler2D tAir;
uniform float uAir;
vec3 airLight(float z) {
  z = min(z, 300.0);
  vec2 g = vUv / uAOTexel - 0.5, b = floor(g), f = g - b; vec3 s = vec3(0.0); float w = 1e-4;
  for (int j = -1; j < 3; j++) for (int i = -1; i < 3; i++) {
    vec2 o = vec2(float(i), float(j)); vec4 q = texture2D(tAir, (b + o + 0.5) * uAOTexel); vec2 e = o - f;
    float k = exp(-0.55 * dot(e, e)) / (0.03 + abs(q.a - z) / (0.3 + 0.06 * z)); s += q.rgb * k; w += k;
  }
  return s / w;
}`;

const _v = new THREE.Vector3(), _p = new THREE.Vector4(), _m = new THREE.Matrix4(), LAMP_C = new THREE.Color(1, 0.84, 0.6);

/** A shadow map of nothing, until the sun has one (a shader's shadow sampler must have a depth picture with its comparing on). */
let blank = null;
const noShade = () => { if (!blank) { blank = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType); blank.compareFunction = THREE.LessEqualCompare; blank.needsUpdate = true; } return blank; };

/** The uniforms of BEAMS. */
export const beamUniforms = (depth) => ({
  tDepth: { value: depth }, tNoise: { value: null }, uDepth: { value: new THREE.Vector3(1, 0, 0) }, uInvP: { value: new THREE.Vector2() }, uTexel: { value: new THREE.Vector2() },
  uLamps: { value: 0 }, uPos: { value: Array.from({ length: LAMPS }, () => new THREE.Vector4()) }, uDir: { value: Array.from({ length: LAMPS }, () => new THREE.Vector4()) }, uCol: { value: Array.from({ length: LAMPS }, () => new THREE.Vector4()) },
  uHaze: { value: 0.4 }, uTurn: { value: new THREE.Matrix3() }, uEye: { value: new THREE.Vector3() }, uDrift: { value: new THREE.Vector2() },
  tSunMap: { value: noShade() }, uSunMat: { value: new THREE.Matrix4() }, uDamp: { value: new THREE.Vector3() }, uDampC: { value: new THREE.Vector3() }, uDampSky: { value: new THREE.Vector3() }, uGround: { value: 0 },
  uSun: { value: new THREE.Vector3() }, uSunC: { value: new THREE.Vector3() }, uSunV: { value: new THREE.Vector3() },
});

/**
 * What there is to light the air this frame, into BEAMS' uniforms U: whether there is any. air: { lamps: [{ x, y, z, dx, dy, dz, reach, wide, power }]
 * (world; wide: the half angle of the cone, rad), haze, noise, sun: { dir, color, k } }. The nearest lamps, those behind the camera shining away left out.
 */
export function lightAir(U, air, camera, dt) {
  const near = (l) => (l.x - camera.position.x) ** 2 + (l.y - camera.position.y) ** 2 + (l.z - camera.position.z) ** 2, view = camera.matrixWorldInverse;
  const on = (air.lamps || []).filter((l) => l.power > 0 && near(l) < 160 * 160).sort((a, b) => near(a) - near(b)).slice(0, LAMPS);
  let n = 0;
  for (const l of on) {
    _v.set(l.x, l.y, l.z).applyMatrix4(view); const back = _v.z; U.uPos.value[n].set(_v.x, _v.y, _v.z, l.reach);
    _v.set(l.dx, l.dy, l.dz).transformDirection(view); if (back > 2 && _v.z > 0.5) continue;
    U.uDir.value[n].set(_v.x, _v.y, _v.z, Math.cos(l.wide)); const c = l.color || LAMP_C;
    U.uCol.value[n].set(c.r * l.power, c.g * l.power, c.b * l.power, Math.cos(l.wide * 0.42)); n++;
  }
  U.uLamps.value = n; U.uHaze.value = air.haze ?? 0.4; U.tNoise.value = air.noise || null;
  U.uTurn.value.setFromMatrix4(_m.copy(camera.matrixWorld)); U.uEye.value.copy(camera.position); U.uDrift.value.x = (U.uDrift.value.x + (dt || 0) * 0.018) % 1; U.uDrift.value.y = (U.uDrift.value.y + (dt || 0) * 0.011) % 1;
  // the sun: where it stands in the picture (its rays reach in from well past the edge, fading)
  const S = air.sun; U.uSun.value.z = 0;
  if (S && S.k > 0) {
    _v.set(S.dir.x, S.dir.y, S.dir.z).transformDirection(view); U.uSunV.value.copy(_v);
    if (_v.z < -0.12) {
      _p.set(_v.x, _v.y, _v.z, 0).applyMatrix4(camera.projectionMatrix); const x = _p.x / _p.w * 0.5 + 0.5, y = _p.y / _p.w * 0.5 + 0.5, out = Math.max(0, -x, x - 1, -y, y - 1);
      const k = S.k * Math.max(0, 1 - out / 0.7); if (k > 0.004) { U.uSun.value.set(x, y, k); U.uSunC.value.set(S.color.r, S.color.g, S.color.b); }
    }
  }
  // the damp air, and the sun in it
  const D = air.damp, map = D?.light?.shadow?.map?.depthTexture, k = map && map.compareFunction != null ? D.k : 0; U.uDamp.value.x = k > 0.0004 ? k : 0;
  if (k > 0.0004) { U.tSunMap.value = map; U.uSunMat.value.copy(D.light.shadow.matrix); _v.copy(D.light.position).sub(D.light.target.position).normalize().transformDirection(view); if (!(U.uSun.value.z > 0)) U.uSunV.value.copy(_v); U.uDamp.value.y = D.low ?? 1.5; U.uDamp.value.z = D.far ?? 70; U.uGround.value = D.ground ?? 0; U.uDampC.value.set(S.color.r, S.color.g, S.color.b).multiplyScalar(D.sun ?? 1); U.uDampSky.value.set(...(D.sky || [0.1, 0.11, 0.12])); } else U.tSunMap.value = noShade();
  return !!U.tNoise.value && (n > 0 && U.uHaze.value > 0 || U.uSun.value.z > 0 || U.uDamp.value.x > 0);
}
