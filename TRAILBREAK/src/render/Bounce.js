// The light that comes back off things, for graphics 'ultra' and 'max' (render/Post.js): red earth's glow under a car and along its sills, grass's in the shade of a
// hedge, and the dark where things meet. And, for 'max', the smallest shadows, which no shadow map has: under a pebble, a tyre's lugs, a blade of grass.
//
//   RAYS     at half the picture's size: round each point, two ways across the screen and both ways along each, the horizon the depth shows is
//            followed out to a few metres. What rises over it shuts out that much of the sky (a: the sky's light left) and sends instead what
//            light it shows itself (rgb), each by the angle it takes up as the surface sees it (Jimenez et al. 2016, "Practical realtime strategies for
//            accurate indirect occlusion"; the light from the same arcs, as Mayaux 2018, "Horizon-based indirect lighting")
//   SPREAD   smoothed across and down, not over an edge
//   COMPOSE  the picture put together again: what the sun gives less the small shadows, what the sky gives less what is shut out, and the
//            light of what is round it. What is solid leaves in the picture's alpha how much of its light is the sun's, as 2 to 3 (Renderer.js); a leaf
//            or a blade of grass, whose alpha is its shape, is taken for half in the sun, and gets no small shadows but its own shader's
import * as THREE from 'three';
import { DEPTH_GLSL } from './Depth.js';

const IGN = 'float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }';
/** How far round a point is looked (m), and how far off the whole of it is done and nothing any more. */
const REACH = 4, NEAR = 90, FAR = 170;

export const RAYS = /* glsl */`
uniform sampler2D tDepth, tColor;
uniform vec3 uDepth; ${DEPTH_GLSL}
uniform vec2 uInvP, uTexel;
varying vec2 vUv;
${IGN}
vec3 at(vec2 uv) { uv = (floor(uv / uTexel) + 0.5) * uTexel; float z = depthAt(texture2D(tDepth, uv).r, uDepth); return vec3((uv * 2.0 - 1.0) * uInvP * z, -z); }
// the share of a surface's light that comes from its own zenith side down to horizon h (both as angles in the slice), g: how its normal leans in it
float arc(float h, float g) { return 0.25 * (-cos(2.0 * h - g) + cos(g) + 2.0 * h * sin(g)); }
void main() {
  vec2 c = (floor(gl_FragCoord.xy) * 2.0 + 0.5) * uTexel;
  vec3 p = at(c); float z = -p.z, near = 1.0 - smoothstep(${NEAR.toFixed(1)}, ${FAR.toFixed(1)}, z);
  if (near <= 0.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
  vec3 r = at(c + vec2(uTexel.x, 0.0)) - p, l = p - at(c - vec2(uTexel.x, 0.0)), u = at(c + vec2(0.0, uTexel.y)) - p, d = p - at(c - vec2(0.0, uTexel.y));
  vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d)), V = normalize(-p);
  p += n * (0.004 + 0.0012 * z);
  float reach = min(${REACH.toFixed(1)} / (z * uInvP.y * 2.0), 0.34), aspect = uInvP.y / uInvP.x, j0 = ign(gl_FragCoord.xy), j1 = ign(gl_FragCoord.yx + 17.3), open = 0.0; vec3 got = vec3(0.0);
  for (int s = 0; s < SLICES; s++) {
    float phi = (float(s) + j0) * 3.14159265 / float(SLICES); vec2 w = vec2(cos(phi), sin(phi)); vec3 D = vec3(w, 0.0), O = D - V * dot(D, V), A = normalize(cross(D, V)), N = n - A * dot(n, A);
    float len = length(N); if (len < 1e-3) continue; float g = sign(dot(O, N)) * acos(clamp(dot(N, V) / len, -1.0, 1.0));
    for (int e = 0; e < 2; e++) {
      float side = e == 0 ? -1.0 : 1.0, lowest = cos(clamp(g + side * 1.5707963, -3.1, 3.1)), top = lowest, done = arc(clamp(side * acos(lowest), g - 1.5707963, g + 1.5707963), g); vec3 lit = vec3(0.0);
      for (int i = 0; i < TAPS; i++) {
        float t = (float(i) + j1) / float(TAPS); vec2 q = c + w * vec2(aspect, 1.0) * side * (reach * t * t + 1.5 * uTexel.y); if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) break;
        vec3 v = at(q) - p; float m = length(v), h = mix(dot(v, V) / m, lowest, smoothstep(0.35, 1.0, m / ${REACH.toFixed(1)})); if (h <= top) continue;
        // (it stands higher than all before it: the arc from the last horizon up to this one is its own)
        top = h; float now = arc(clamp(side * acos(clamp(h, -1.0, 1.0)), g - 1.5707963, g + 1.5707963), g), part = max(done - now, 0.0); done = now;
        lit += min(texture2D(tColor, q).rgb, vec3(6.0)) * part;
      }
      open += len * done; got += len * lit;
    }
  }
  float k = 1.0 / float(SLICES), ao = clamp(open * k, 0.0, 1.0); got *= k;
  // (a blade of grass, a twig: lit round its edges and through it, its shader has its own shade: see Post.js AO)
  float b = clamp(0.05 / (2.0 * uInvP.x * z * uTexel.x), 2.0, 9.0) * uTexel.x, behind = min(-at(c - vec2(b, 0.0)).z, -at(c + vec2(b, 0.0)).z) - z, thin = 0.8 * smoothstep(0.02 + 0.002 * z, 0.1 + 0.006 * z, behind);
  ao = mix(ao, 1.0, thin); gl_FragColor = vec4(got * near * (1.0 - thin), mix(1.0, ao, near));
}`;

export const SPREAD = /* glsl */`
uniform sampler2D tSrc, tDepth; uniform vec3 uDepth; ${DEPTH_GLSL} uniform vec2 uStep; varying vec2 vUv;
void main() {
  vec4 s = texture2D(tSrc, vUv); float z = depthAt(texture2D(tDepth, vUv).r, uDepth), w = 1.0;
  for (int i = -4; i <= 4; i++) { if (i == 0) continue; vec2 q = vUv + uStep * float(i); float k = exp(-0.09 * float(i * i)) * max(0.0, 1.0 - abs(depthAt(texture2D(tDepth, q).r, uDepth) - z) / (0.04 + 0.025 * z)); s += texture2D(tSrc, q) * k; w += k; }
  gl_FragColor = s / w;
}`;

export const COMPOSE = /* glsl */`
uniform sampler2D tColor, tDepth, tRays; uniform vec3 uDepth; ${DEPTH_GLSL}
uniform vec2 uInvP, uTexel, uRayTexel; uniform vec3 uSunV, uSky; uniform float uSmall, uBack; varying vec2 vUv;
${IGN}
vec3 at(vec2 uv) { float z = depthAt(texture2D(tDepth, uv).r, uDepth); return vec3((uv * 2.0 - 1.0) * uInvP * z, -z); }
vec4 rays(float z) {
  vec2 g = vUv / uRayTexel - 0.5, b = floor(g), f = g - b; vec4 s = vec4(0.0); float w = 1e-4;
  for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) { vec2 o = vec2(float(i), float(j)), q = (b + o + 0.5) * uRayTexel, k2 = mix(1.0 - f, f, o); float k = (k2.x * k2.y + 0.02) / (0.02 + abs(depthAt(texture2D(tDepth, q).r, uDepth) - z) / (0.1 + 0.02 * z)); s += texture2D(tRays, q) * k; w += k; }
  return s / w;
}
// what lies between a point and the sun within a hand's breadth or, farther off, a pace: 1 in its light, 0 in the shade of it
float small(vec3 p, float z) {
  float far = clamp(0.10 + 0.026 * z, 0.14, 1.0), thick = 0.03 + 0.012 * z, j = ign(gl_FragCoord.xy), shut = 0.0; p += normalize(-p) * (0.003 + 0.0018 * z);
  for (int i = 0; i < STEPS; i++) {
    float t = (float(i) + j) / float(STEPS); vec3 q = p + uSunV * far * t * (0.35 + 0.65 * t); vec2 uv = q.xy / (-q.z) / uInvP * 0.5 + 0.5; if (q.z > -0.05 || uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
    float there = depthAt(texture2D(tDepth, uv).r, uDepth), in0 = -q.z - there; if (in0 <= 0.001 + 0.0009 * z || in0 >= thick) continue;
    // (leaves and blades let light by: known by their alpha, and, where only a part of a pixel is one, by how thin it is: open to both sides a finger's breadth on)
    float w = clamp(0.022 / (2.0 * uInvP.x * there * uTexel.x), 1.5, 8.0) * uTexel.x, by = min(depthAt(texture2D(tDepth, uv - vec2(w, 0.0)).r, uDepth), depthAt(texture2D(tDepth, uv + vec2(w, 0.0)).r, uDepth)) - there;
    shut = max(shut, (1.0 - t * t) * mix(0.3, 1.0, smoothstep(1.3, 1.95, texture2D(tColor, uv).a)) * (1.0 - 0.85 * smoothstep(0.006 + 0.0012 * z, 0.03 + 0.003 * z, by)));
  }
  return 1.0 - shut;
}
void main() {
  vec4 s = texture2D(tColor, vUv); vec3 c = max(s.rgb, vec3(0.0)); vec3 p = at(vUv); float z = -p.z;
  if (z < ${FAR.toFixed(1)}) {
    float known = smoothstep(1.3, 1.95, s.a), share = mix(0.5, clamp(s.a - 2.0, 0.0, 1.0), known); vec3 sun = c * share, sky = c - sun; vec4 r = rays(z);
    // (its own colour, as the sky's light on it shows it)
    vec3 own = clamp(sky / max(uSky, vec3(1e-3)), vec3(0.0), vec3(0.72));
    float d = uSmall > 0.0 && share * known > 0.02 ? mix(1.0, small(p, z), uSmall * known * (1.0 - smoothstep(35.0, 70.0, z))) : 1.0;
    // (dust or spray in the air before it, which takes the alpha down under 2: the light is the dust's, not the ground's behind it)
    float solid = max(smoothstep(1.4, 2.0, s.a), 0.6 * (1.0 - smoothstep(1.0, 1.12, s.a)));
    c = sun * d + sky * mix(1.0, r.a, 0.92 * solid) + own * r.rgb * uBack * solid;
  }
  gl_FragColor = vec4(c, 1.0);
}`;

const _v = new THREE.Vector3(), _q = new THREE.Quaternion();
/** What the passes are told each frame: which way the sun is as the camera sees it, and how much light the sky gives a surface that is all white. */
export function tellBounce(U, camera, light) {
  _q.setFromRotationMatrix(camera.matrixWorldInverse); U.uSunV.value.copy(_v.copy(light.sun).applyQuaternion(_q)).normalize(); U.uSky.value.set(...light.sky); U.uSmall.value = light.small; U.uBack.value = light.back ?? 1;
}
