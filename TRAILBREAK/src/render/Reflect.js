// What the water mirrors: the last picture of the scene (render/Post.js keeps it, with its depth). A ray from the water's
// surface is followed through it until it passes behind something the picture shows: the far bank, a tree on it, the truck
// wading in. The world stands still between two frames, so last frame's picture, looked up with last frame's camera, is
// where this frame's is; and nothing is drawn or copied for it. Where the ray leaves the picture, or meets only sky, the
// sky's own light does (render/Water.js). Only where the picture is kept (Medium graphics and up).
import * as THREE from 'three';
import { DEPTH_GLSL, depthTerms } from './Depth.js';

/** Shared by every water surface. uMirror: how many steps a ray takes (0: no picture to look in). */
export const MIRROR = {
  tMirror: { value: null }, tMirrorZ: { value: null }, uMirrorVP: { value: new THREE.Matrix4() }, uMirrorDepth: { value: new THREE.Vector3(1, 0, 0) }, uMirror: { value: 0 },
};
export const MIRROR_STEPS = { low: 0, medium: 10, high: 16, ultra: 22, max: 24 };

/** The picture just drawn is the next frame's to look in. */
export function keepPicture(gl, rt, camera, steps) {
  MIRROR.tMirror.value = rt.texture; MIRROR.tMirrorZ.value = rt.depthTexture;
  MIRROR.uMirrorVP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  depthTerms(gl, camera, MIRROR.uMirrorDepth.value);
  MIRROR.uMirror.value = steps;
}
/** None to look in: the first frame, a new size, no post-processing. */
export function dropPicture() { MIRROR.uMirror.value = 0; }

/**
 * mirrored(p, r, far): what a ray from p (world) along r meets in the picture: its colour, and how sure (0 to 1: fading
 * toward the picture's edges). The steps grow as it goes, the first a hand long; the crossing is then closed in on.
 */
export const MIRROR_GLSL = /* glsl */`
uniform sampler2D tMirror;
uniform sampler2D tMirrorZ;
uniform mat4 uMirrorVP;
uniform vec3 uMirrorDepth;
uniform float uMirror;
${DEPTH_GLSL}
// (its textures read without asking how they shrink, there being nothing smaller of them: in a loop the Windows compiler would have to roll it out flat for that)
vec3 mirrorAt(vec3 q) { vec4 c = uMirrorVP * vec4(q, 1.0); return vec3(c.xy / max(c.w, 0.01) * 0.5 + 0.5, c.w); }
float mirrorZ(vec2 uv) { return depthAt(textureLod(tMirrorZ, uv, 0.0).r, uMirrorDepth); }
// a few of its pixels together, more up and down than across, as ripples too small to draw smear it: one alone was a leaf
// or the sky between two, and the water sparkled with them
vec3 mirrorTap(vec2 uv, float t) {
  vec2 o = vec2(1.2, 3.2) * (0.4 + smoothstep(3.0, 50.0, t)) / vec2(textureSize(tMirror, 0));
  vec3 got = textureLod(tMirror, uv, 0.0).rgb * 0.28;
  got += (textureLod(tMirror, uv + o, 0.0).rgb + textureLod(tMirror, uv - o, 0.0).rgb + textureLod(tMirror, uv + vec2(-o.x, o.y), 0.0).rgb + textureLod(tMirror, uv + vec2(o.x, -o.y), 0.0).rgb) * 0.18;
  // (never less than nothing: a pixel of the last picture gone under it was mirrored, drawn, and mirrored again, a black speck that fed itself)
  return clamp(got, vec3(0.0), vec3(2.0));
}
vec4 mirrored(vec3 p, vec3 r, float dist) {
  float grow = pow(160.0 / 0.3, 1.0 / uMirror);
  float t = 0.3 + dist * 0.02, last = 0.0;
  // (ripples hide it that no two rays step alike, and it keeps their steps from showing; on a car's smooth paint it was a rash of dots)
#ifndef CAR_MIRROR
  t *= 0.9 + 0.2 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
#endif
  vec3 end = vec3(-1.0), over = vec3(-1.0);
  for (int i = 0; i < 24; i++) {
    if (float(i) >= uMirror) break;
    vec3 s = mirrorAt(p + r * t);
    if (s.z < 0.2 || s.x < 0.0 || s.x > 1.0 || s.y < 0.0 || s.y > 1.0) { if (s.y > 1.0 && s.z > 0.2 && end.x >= 0.0) over = mix(end, s, clamp((1.0 - end.y) / max(s.y - end.y, 1e-4), 0.0, 1.0)); break; }
    float behind = s.z - mirrorZ(s.xy);
    if (behind > 0.0 && behind < 0.6 + (t - last) * 1.5) {
      float a = last, b = t;
      for (int k = 0; k < 5; k++) { float m = (a + b) * 0.5; vec3 q = mirrorAt(p + r * m); if (q.z > mirrorZ(q.xy)) b = m; else a = m; }
      s = mirrorAt(p + r * b);
      // (a crossing that isn't one: the ray passes behind something nearer, and what is there isn't in the picture)
      if (abs(s.z - mirrorZ(s.xy)) < 0.5 + b * 0.06) {
        vec2 e = min(s.xy, 1.0 - s.xy);
        return vec4(mirrorTap(s.xy, b), smoothstep(0.0, 0.08, e.x) * smoothstep(0.0, 0.08, e.y));
      }
    }
    end = s;
    last = t; t *= grow;
  }
  // (nothing met: where the picture shows the sky at the end of it, that sky)
  if (last > 60.0 && mirrorZ(end.xy) > 900.0) { vec2 e = min(end.xy, 1.0 - end.xy); return vec4(mirrorTap(end.xy, last), smoothstep(0.0, 0.08, e.x) * smoothstep(0.0, 0.08, e.y)); }
#ifndef CAR_MIRROR
  // (gone out over the top of the picture: a wall or a wood that reaches up to there goes on above it, as good as surely. Left to the sky, the mirror of a
  // cliff ended along a straight line in the water)
  if (over.x > 0.0 && over.x < 1.0) { vec2 uv = vec2(over.x, 0.975); float zt = mirrorZ(uv); if (zt < 900.0 && zt > over.z * 0.7) { float e = min(over.x, 1.0 - over.x); return vec4(mirrorTap(uv, last), 0.8 * smoothstep(0.0, 0.08, e)); } }
#endif
  return vec4(0.0);
}
`;
