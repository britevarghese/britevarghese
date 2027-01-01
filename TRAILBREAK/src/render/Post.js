// Post-processing (every graphics level but 'low'; what 'max' adds to it: render/Bounce.js): the scene is drawn into a high-dynamic-range target (multisampled,
// for smooth edges) with its depth, then
//   ambient occlusion: how much of the open sky each point sees, from the shapes round it in the depth: under a truck and
//     where its tyres meet the ground, in the wheel arches, under eaves and at the foot of walls, down in the grass and
//     among the leaves it is darker, as the sky's light doesn't get in. (Without it a truck stood on the ground like a
//     picture stuck on it.) At half the size, smoothed, and laid on by depth so no edge shows a halo
//   motion blur: at speed, what the camera rushes past streaks along its path on the screen, the nearer the longer
//     (the verge and the road's edge at the bottom and sides, hardly the hills), and the whole picture smears as the
//     camera swings round; the player's own truck, which moves with the camera, stays sharp (and so does the cab
//     from the driver's seat). The truck is found pixel by pixel: it is drawn again on its own, its distance in a
//     mask, and only what is the truck there stays sharp: the ground beside it, and grass or dust in front of it,
//     streak as the rest of the world does
//   light in the air: the headlamps' beams, and the sun's through the trees (render/Beams.js; 'high' and up)
//   bloom: the brightest light (the sun, its glints on paint, chrome and water, lamps at night) glows into what is
//     around it
//   exposure: as an eye or a camera does, a little wider in a dark wood and narrower on open sand, over a second or so,
//     metered mostly on the land, not the sky
//   grade: a filmic tone curve (ACES), a little more contrast, a trace cooler in the shadows and warmer in the
//     highlights, a soft vignette, and a trace of noise so the sky's gradients don't band
import * as THREE from 'three';
import { compilePart } from './Warm.js';
import { atLeast } from '../game/Quality.js';
import { DEPTH_GLSL, depthTerms } from './Depth.js';
import { keepPicture, dropPicture, MIRROR_STEPS } from './Reflect.js';
import { BEAMS, BEAMS_ON, beamUniforms, lightAir } from './Beams.js';
import { RAYS, SPREAD, COMPOSE, tellBounce } from './Bounce.js';
import { Smoke, SMOKE_ON } from './Smoke.js';
import { FOCUS, focusUniforms, spreadOf } from './Focus.js';

const TRI = new THREE.BufferGeometry();                // (one triangle over the whole screen)
TRI.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
TRI.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
const ORTHO = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const VERT = 'varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

// interleaved gradient noise (Jimenez): a per-pixel jitter that reads as fine grain, not a pattern
const IGN = 'float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }';

const BLUR = /* glsl */`
uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform float uFwd;        // how far the camera travels forward while the shutter is open (m)
uniform vec2 uLat;         // ... and sideways and up, times the projection's scale
uniform vec2 uPan;         // how far the picture slides (uv) as the camera turns while the shutter is open
uniform sampler2D tMask;   // the player's truck: 1 / its distance (m) where it is on the screen, 0 elsewhere
uniform float uNear;       // nearer than this (m): the truck the camera rides on (the cab, the bonnet)
uniform vec3 uDepth;       // what the depth buffer's numbers mean (render/Depth.js)
${DEPTH_GLSL}
uniform float uAspect;
uniform float uMax;        // the longest streak (a share of the screen's height)
uniform vec4 uWheel[4];    // our car's wheels as the camera sees them: each one's middle (m), and how far out it reaches
uniform vec4 uAxle[4];     // ... which way its axle lies, and how far it turns while the shutter is open (rad)
uniform float uTread;      // half their width, and a little
uniform int uMovers;       // other cars that move: each a box as the camera sees it, and how far it goes while the shutter is open
uniform vec3 uMoveC[6];    // its middle (m)
uniform vec4 uMoveX[6];    // the way to its side, half its width
uniform vec4 uMoveZ[6];    // the way it points, half its length
uniform vec4 uMoveV[6];    // how far it goes (m), half its height
uniform vec2 uInvP;
varying vec2 vUv;
${IGN}
float viewZ(vec2 uv) { return depthAt(texture2D(tDepth, uv).r, uDepth); }
float spared(vec2 uv, float z) {
  float m = texture2D(tMask, uv).r, tz = 1.0 / max(m, 1e-6);
  // the truck itself where the picture shows it (or its cab, seen through its glass): not grass or dust in front
  float onTruck = step(1e-6, m) * step(tz - 0.12 - 0.02 * tz, z) * step(z, tz + 3.0);
  return max(onTruck, step(z, uNear));
}
void main() {
  vec4 c0 = texture2D(tColor, vUv);
  float z = viewZ(vUv);
  float keep = spared(vUv, z);
  // our car's wheels: the car stands still to the camera that follows it, and they turn. Each point of one is the mean of all that come past it on its own circle
  if (uTread > 0.0 && keep > 0.5) {
    vec3 P = vec3((vUv * 2.0 - 1.0) * uInvP * z, -z);
    for (int k = 0; k < 4; k++) {
      vec3 ax = uAxle[k].xyz, d = P - uWheel[k].xyz; float a = dot(d, ax), turn = uAxle[k].w, R = uWheel[k].w; vec3 out_ = d - ax * a;
      if (abs(turn) < 0.02 || abs(a) > uTread || dot(out_, out_) > R * R * 1.04) continue;
      vec3 on = cross(ax, out_), sum = c0.rgb; float n = 1.0, j = ign(gl_FragCoord.xy) - 0.5;
      for (int i = 0; i < 20; i++) {
        float t = ((float(i) + 0.5 + j) / 20.0 - 0.5) * turn; vec3 q = uWheel[k].xyz + ax * a + out_ * cos(t) + on * sin(t); vec2 uv = q.xy / (-q.z * uInvP) * 0.5 + 0.5;
        // (not the wing or the smoke's edge that stands before it there)
        float ws = step(1e-6, texture2D(tMask, uv).r) * step(abs(viewZ(uv) + q.z), 0.17); sum += texture2D(tColor, uv).rgb * ws; n += ws;
      }
      gl_FragColor = vec4(sum / n, 1.0); return;
    }
  }
  // a still world seen from a moving camera: a point at distance z slides (ndc) by (p F - L) / z as the camera moves
  // F forward and L across, plus the turn's slide
  vec2 v = (((vUv * 2.0 - 1.0) * uFwd - uLat) / (2.0 * max(z, 0.3)) + uPan) * (1.0 - keep);
  // (the world stands still and the camera goes past it; another car has a way of its own on top of that: what is in its box goes with it. One going the
  // other way is a long streak, one alongside at our speed stays sharp while the road under it runs)
  if (uMovers > 0 && keep < 0.5) {
    vec3 P = vec3((vUv * 2.0 - 1.0) * uInvP * z, -z);
    for (int i = 0; i < 6; i++) {
      if (i >= uMovers) break; vec3 d = P - uMoveC[i], X = uMoveX[i].xyz, Z = uMoveZ[i].xyz, Y = cross(Z, X);
      if (abs(dot(d, X)) > uMoveX[i].w || abs(dot(d, Z)) > uMoveZ[i].w || abs(dot(d, Y)) > uMoveV[i].w) continue;
      v += (uMoveV[i].xy / uInvP + (vUv * 2.0 - 1.0) * uMoveV[i].z) / (2.0 * max(z, 0.3)); break;
    }
  }
  float L = length(v * vec2(uAspect, 1.0));
  if (L > uMax) v *= uMax / L;
  if (L < 0.0007) { gl_FragColor = c0; return; }
  vec3 acc = c0.rgb;
  float w = 1.0;
  float j = ign(gl_FragCoord.xy) - 0.5;
  for (int i = 0; i < SAMPLES; i++) {
    vec2 uv = vUv + v * ((float(i) + 0.5 + j) / float(SAMPLES) - 0.5);
    // (a sample on the sharp truck doesn't smear it into what's behind it)
    float ws = 1.0 - max(step(1e-6, texture2D(tMask, uv).r), uNear > 0.0 ? step(viewZ(uv), uNear) : 0.0);
    acc += texture2D(tColor, uv).rgb * ws;
    w += ws;
  }
  gl_FragColor = vec4(acc / w, 1.0);
}`;

// the player's truck drawn alone for the blur: 1 / its distance where it is (0, cleared, everywhere else)
const MASK_VERT = /* glsl */`
#include <common>
#include <batching_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
varying float vZ;
void main() {
  #include <batching_vertex>
  #include <skinbase_vertex>
  #include <begin_vertex>
  #include <morphinstance_vertex>
  #include <morphtarget_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  #include <logdepthbuf_vertex>
  vZ = -mvPosition.z;
}`;
const MASK_FRAG = /* glsl */`
#include <logdepthbuf_pars_fragment>
varying float vZ;
void main() {
  #include <logdepthbuf_fragment>
  gl_FragColor = vec4(1.0 / max(vZ, 0.01), 0.0, 0.0, 1.0);
}`;
/** The layer the player's truck is also on, for drawing it alone. */
const MASK_LAYER = 5;

// bloom: a chain of half-size copies (a 13-tap filter each step down, the first keeping only the bright light),
// added back up through a tent filter (Jimenez, "Next generation post processing in Call of Duty")
const DOWN = /* glsl */`
uniform sampler2D tSrc;
uniform vec2 uTexel;
uniform float uFirst;
uniform vec2 uKnee;        // threshold and softness of the bright pass
varying vec2 vUv;
vec3 at(vec2 o) { return texture2D(tSrc, vUv + uTexel * o).rgb; }
vec3 bright(vec3 c) {
  c = min(c, vec3(60.0));
  float br = max(c.r, max(c.g, c.b));
  float soft = clamp(br - uKnee.x + uKnee.y, 0.0, 2.0 * uKnee.y);
  soft = soft * soft / (4.0 * uKnee.y + 1e-4);
  return c * max(soft, br - uKnee.x) / max(br, 1e-4);
}
void main() {
  vec3 a = at(vec2(-2, 2)), b = at(vec2(0, 2)), c = at(vec2(2, 2));
  vec3 d = at(vec2(-2, 0)), e = at(vec2(0, 0)), f = at(vec2(2, 0));
  vec3 g = at(vec2(-2, -2)), h = at(vec2(0, -2)), i = at(vec2(2, -2));
  vec3 j = at(vec2(-1, 1)), k = at(vec2(1, 1)), l = at(vec2(-1, -1)), m = at(vec2(1, -1));
  vec3 o = e * 0.125 + (a + c + g + i) * 0.03125 + (b + d + f + h) * 0.0625 + (j + k + l + m) * 0.125;
  gl_FragColor = vec4(uFirst > 0.5 ? bright(o) : o, 1.0);
}`;

const UP = /* glsl */`
uniform sampler2D tSrc;
uniform vec2 uTexel;
uniform float uWeight;     // (each coarser level adds less: a tight glow with a faint wide one round it)
varying vec2 vUv;
void main() {
  vec2 d = uTexel;
  vec3 s = texture2D(tSrc, vUv + vec2(-d.x, d.y)).rgb + texture2D(tSrc, vUv + vec2(0.0, d.y)).rgb * 2.0 + texture2D(tSrc, vUv + d).rgb
    + texture2D(tSrc, vUv + vec2(-d.x, 0.0)).rgb * 2.0 + texture2D(tSrc, vUv).rgb * 4.0 + texture2D(tSrc, vUv + vec2(d.x, 0.0)).rgb * 2.0
    + texture2D(tSrc, vUv - d).rgb + texture2D(tSrc, vUv + vec2(0.0, -d.y)).rgb * 2.0 + texture2D(tSrc, vUv + vec2(d.x, -d.y)).rgb;
  gl_FragColor = vec4(s / 16.0 * uWeight, 1.0);
}`;

// ambient occlusion: points round each pixel on a spiral, up to AO_R metres off it in the world; those that stand above
// its surface shut out some of its sky, the nearer to straight up the more. Out: the light left (r) and the distance (g)
const AO_R = 1.8;
const AO = /* glsl */`
uniform sampler2D tDepth;
uniform vec3 uDepth;
${DEPTH_GLSL}
uniform vec2 uInvP;        // half the view's width and height at a distance of 1 m
uniform vec2 uTexel;       // the depth's own
varying vec2 vUv;
${IGN}
// (always at the middle of one of the depth's own pixels: this pass's pixels, twice as wide, have their middles on the
// line between two, where which of them is read turns on the last bit of a float, and flat ground came out in bands)
vec3 at(vec2 uv) {
  uv = (floor(uv / uTexel) + 0.5) * uTexel;
  float z = depthAt(texture2D(tDepth, uv).r, uDepth);
  return vec3((uv * 2.0 - 1.0) * uInvP * z, -z);
}
void main() {
  vec2 c = (floor(gl_FragCoord.xy) * 2.0 + 0.5) * uTexel;
  vec3 p = at(c);
  float z = -p.z, near = 1.0 - smoothstep(70.0, 150.0, z);
  if (near <= 0.0) { gl_FragColor = vec4(1.0, z, 0.0, 1.0); return; }
  // the surface's facing, from the depth beside it: each way the nearer of the two sides, so an edge doesn't bend it
  vec3 r = at(c + vec2(uTexel.x, 0.0)) - p, l = p - at(c - vec2(uTexel.x, 0.0));
  vec3 u = at(c + vec2(0.0, uTexel.y)) - p, d = p - at(c - vec2(0.0, uTexel.y));
  vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d));
  float R = ${AO_R.toFixed(2)}, reach = min(R / (z * uInvP.y * 2.0), 0.16);        // (of the screen's height)
  float a0 = ign(gl_FragCoord.xy) * 6.2832, sum = 0.0, aspect = uInvP.y / uInvP.x, bias = 0.015 + 0.0016 * z;
  for (int i = 0; i < AO_SAMPLES; i++) {
    float t = (float(i) + 0.5) / float(AO_SAMPLES), a = a0 + float(i) * 2.3999632;
    vec2 q = c + vec2(cos(a) * aspect, sin(a)) * reach * t * sqrt(t);
    vec3 v = at(q) - p;
    float vv = dot(v, v), f = max(1.0 - vv / (R * R), 0.0);
    sum += f * f * clamp((dot(v, n) - bias) / sqrt(vv + 1e-4), 0.0, 1.0);
  }
  // something thin (a blade of grass, a twig, a wire: what is a few centimetres to either side of it lies further off)
  // is lit round its edges and through it, and its shader has its own shade: as a wall, with the ground before it
  // shutting out half its sky, the grass on bare earth came out black
  float w = clamp(0.05 / (2.0 * uInvP.x * z * uTexel.x), 2.0, 9.0) * uTexel.x;
  float behind = min(-at(c - vec2(w, 0.0)).z, -at(c + vec2(w, 0.0)).z) - z;
  float ao = max(1.0 - sum * 3.6 / float(AO_SAMPLES), 0.25);
  ao = mix(ao, 1.0, 0.85 * smoothstep(0.02 + 0.002 * z, 0.1 + 0.006 * z, behind));
  gl_FragColor = vec4(mix(1.0, ao, near), z, 0.0, 1.0);
}`;
const AO_BLUR = /* glsl */`
uniform sampler2D tSrc;
uniform vec2 uStep;
varying vec2 vUv;
void main() {
  vec2 c = texture2D(tSrc, vUv).rg;
  float s = c.r, w = 1.0;
  for (int i = -3; i <= 3; i++) {
    if (i == 0) continue;
    vec2 q = texture2D(tSrc, vUv + uStep * float(i)).rg;
    float k = exp(-0.12 * float(i * i)) * max(0.0, 1.0 - abs(q.g - c.g) / (0.05 + 0.03 * c.g));
    s += q.r * k; w += k;
  }
  gl_FragColor = vec4(s / w, c.g, 0.0, 1.0);
}`;

// how bright the picture is: the mean of its log brightness, on a grid moved a little each frame, eased from the last
const ADAPT = /* glsl */`
uniform sampler2D tSrc;
uniform sampler2D tPrev;
uniform float uK;
uniform vec2 uJit;
void main() {
  float s = 0.0, w = 0.0;
  for (int j = 0; j < 9; j++) for (int i = 0; i < 14; i++) {
    vec2 uv = (vec2(float(i), float(j)) + uJit) / vec2(14.0, 9.0);
    float k = mix(1.0, 0.25, smoothstep(0.5, 0.85, uv.y));                  // (the sky, up there, counts the less)
    s += k * log(clamp(dot(texture2D(tSrc, uv).rgb, vec3(0.2126, 0.7152, 0.0722)), 0.0005, 8.0)); w += k;
  }
  // (a pixel that is no number would stay in it for good, each frame's eased from the last)
  float now = s / w, was = texture2D(tPrev, vec2(0.5)).r;
  if (!(now > -20.0 && now < 20.0)) now = -2.2;
  if (!(was > -20.0 && was < 20.0)) was = now;
  gl_FragColor = vec4(mix(was, now, uK), 0.0, 0.0, 1.0);
}`;

const GRADE = /* glsl */`
uniform sampler2D tColor;
uniform sampler2D tAO;
uniform sampler2D tDepth;
uniform sampler2D tAdapt;
uniform float uAO;
uniform vec2 uAOTexel;
uniform vec3 uDepth;
${DEPTH_GLSL}
uniform float uKey;        // the brightness (mean log) a picture is exposed for as it is
uniform float uAdapt;      // how far the exposure follows a darker or brighter one (0: not at all)
uniform sampler2D tBloom;
uniform float uBloom;
uniform float uExposure;
uniform float uContrast;
uniform float uSat;
uniform vec3 uShadows;     // tint of the shadows ...
uniform vec3 uHighs;       // ... and of the highlights
uniform float uVignette;
uniform float uTime;
uniform float uGrain;      // a film's grain (0: none): most in the middle greys, hardly any in the lights
varying vec2 vUv;
${IGN}
float grainAt(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
// three.js's ACES fit (Stephen Hill), the same curve the game drew with before
vec3 rrtOdt(vec3 v) { vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
vec3 aces(vec3 c) {
  const mat3 IN = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
  const mat3 OUT = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
  return clamp(OUT * rrtOdt(IN * (c / 0.6)), 0.0, 1.0);
}
vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
// the occlusion at this pixel: the four half-size ones round it, by how near and by how alike in distance
float occlusion() {
  float z = depthAt(texture2D(tDepth, vUv).r, uDepth);
  vec2 g = vUv / uAOTexel - 0.5, b = floor(g), f = g - b;
  float s = 0.0, w = 1e-4;
  for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) {
    vec2 o = vec2(float(i), float(j)), q = texture2D(tAO, (b + o + 0.5) * uAOTexel).rg;
    vec2 k2 = mix(1.0 - f, f, o);
    float k = (k2.x * k2.y + 0.02) / (0.02 + abs(q.g - z) / (0.1 + 0.02 * z));
    s += q.r * k; w += k;
  }
  return s / w;
}
${BEAMS_ON}
${SMOKE_ON}
void main() {
  vec3 c = texture2D(tColor, vUv).rgb;
  float gain = uExposure * clamp(exp((uKey - texture2D(tAdapt, vec2(0.5)).r) * uAdapt), 0.75, 1.6);
  if (uAO > 0.0) {
    // (it is the sky's light that is shut out: what the sun shines on, brighter, keeps half of what it would lose)
    float bright = dot(c, vec3(0.2126, 0.7152, 0.0722)) * gain;
    c *= mix(1.0, occlusion(), uAO * (1.0 - 0.5 * smoothstep(0.12, 0.7, bright)));
  }
  c = max(c, vec3(0.0));   // (no light is less than none)
  if (uSmoke > 0.0) c = throughSmoke(c, depthAt(texture2D(tDepth, vUv).r, uDepth));
  if (uAir > 0.0) c += airLight(depthAt(texture2D(tDepth, vUv).r, uDepth));
  c += texture2D(tBloom, vUv).rgb * uBloom;
  c = max(c * gain, 0.0);
  // contrast about mid grey (before the curve, so the highlights still roll off), the tints by brightness, colour
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c *= pow(max(l, 1e-5) / 0.18, uContrast - 1.0);
  l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c *= mix(uShadows, uHighs, smoothstep(0.03, 0.7, l));
  c = max(mix(vec3(l), c, uSat * mix(0.72, 1.0, smoothstep(0.0, 0.07, l))), 0.0);        // (little colour is seen in the dark)
  c = aces(c);
  vec2 q = vUv - 0.5;
  c *= 1.0 - uVignette * smoothstep(0.18, 0.75, dot(q, q) * 2.0);
  c = srgb(c);
  if (uGrain > 0.0) {
    // (a new one each picture; each pixel's with a little of its neighbours', as silver clumps are wider than a pixel)
    vec2 g = gl_FragCoord.xy + fract(uTime * 7.31) * vec2(919.0, 577.0); float gn = (grainAt(floor(g)) + 0.6 * grainAt(floor(g) + vec2(1.0, 0.0)) + 0.6 * grainAt(floor(g) + vec2(0.0, 1.0))) / 2.2 - 0.5, gl = dot(c, vec3(0.299, 0.587, 0.114));
    c += gn * uGrain * (0.35 + 0.65 * smoothstep(0.0, 0.35, gl)) * (1.0 - 0.75 * smoothstep(0.55, 1.0, gl));
  }
  gl_FragColor = vec4(c + (ign(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) / 255.0, 1.0);
}`;

/**
 * How many times over a pixel's edges are looked at on 'max': eight, if the card can (most) and the picture has no more than some four million pixels: finer
 * than that its edges are smooth with four, and eight would take a gigabyte of the card's memory.
 */
export const edgesFor = (pixels, most) => (pixels <= 4.2e6 ? Math.max(4, Math.min(8, most)) : 4);

const LEVELS = 5;
/** The colour in the picture (a map's air takes some of it: Renderer.setAir). */
export const SATURATION = 0.95;
const _v = new THREE.Vector3(), _t = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();
const _size = new THREE.Vector2(), _clear = new THREE.Color();
const CORNERS = Array.from({ length: 8 }, () => new THREE.Vector3());

export class Post {
  /** Whether this browser can draw into the high-dynamic-range targets post-processing needs. */
  static supported(gl) { return gl.capabilities.isWebGL2 && gl.extensions.has('EXT_color_buffer_float'); }

  constructor(gl) {
    this.gl = gl;
    this.depth = new THREE.DepthTexture(1, 1, THREE.FloatType);
    this.sceneRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, depthTexture: this.depth });
    const rt = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
    this.blurRT = rt();
    this.maskRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, format: THREE.RedFormat, depthBuffer: true,
      minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.maskMat = new THREE.ShaderMaterial({ vertexShader: MASK_VERT, fragmentShader: MASK_FRAG, side: THREE.DoubleSide });
    this.mips = Array.from({ length: LEVELS }, rt);
    // the occlusion, at half the size (and a second for its smoothing), and the exposure's one pixel (and last frame's)
    const small = (format, w, h) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.aoRT = [small(THREE.RGFormat, 1, 1), small(THREE.RGFormat, 1, 1)];
    this.adaptRT = [small(THREE.RedFormat, 1, 1), small(THREE.RedFormat, 1, 1)];
    // the light in the air, at half the size; air: what there is to light it this frame (Game: the lamps, the haze, the sun)
    this.airRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.air = null;
    this.adaptOn = false;                    // (whether last frame's is one to ease from)
    const quad = (frag, uniforms, defines = {}, extra = {}) => {
      const m = new THREE.Mesh(TRI, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, defines, depthTest: false, depthWrite: false, ...extra }));
      m.frustumCulled = false;
      return m;
    };
    this.blur = quad(BLUR, {
      tColor: { value: this.sceneRT.texture }, tDepth: { value: this.depth }, uFwd: { value: 0 }, uLat: { value: new THREE.Vector2() },
      uPan: { value: new THREE.Vector2() }, tMask: { value: this.maskRT.texture }, uNear: { value: 0 },
      uDepth: { value: new THREE.Vector3(1, 0, 0) }, uAspect: { value: 1 }, uMax: { value: 0.045 },
      uWheel: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uAxle: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uTread: { value: 0 }, uInvP: { value: new THREE.Vector2() },
      uMovers: { value: 0 }, uMoveC: { value: Array.from({ length: 6 }, () => new THREE.Vector3()) }, uMoveX: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, uMoveZ: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, uMoveV: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) },
    }, { SAMPLES: 12 });
    this.down = quad(DOWN, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uFirst: { value: 0 }, uKnee: { value: new THREE.Vector2(1.3, 0.6) } });
    this.up = quad(UP, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uWeight: { value: 0.6 } },
      {}, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation });
    this.ao = quad(AO, { tDepth: { value: this.depth }, uDepth: { value: new THREE.Vector3(1, 0, 0) }, uInvP: { value: new THREE.Vector2() }, uTexel: { value: new THREE.Vector2() } }, { AO_SAMPLES: 14 });
    this.beams = quad(BEAMS, beamUniforms(this.depth), { STEPS: 6, SHAFT: 12, DAMP: 12 });
    this.aoBlur = quad(AO_BLUR, { tSrc: { value: null }, uStep: { value: new THREE.Vector2() } });
    this.adapt = quad(ADAPT, { tSrc: { value: null }, tPrev: { value: null }, uK: { value: 1 }, uJit: { value: new THREE.Vector2(0.5, 0.5) } });
    this.grade = quad(GRADE, {
      tAir: { value: this.airRT.texture }, uAir: { value: 0 }, tSmoke: { value: null }, uSmoke: { value: 0 },
      tAO: { value: this.aoRT[0].texture }, tDepth: { value: this.depth }, tAdapt: { value: null }, uAO: { value: 1 }, uAOTexel: { value: new THREE.Vector2(1, 1) },
      uDepth: { value: new THREE.Vector3(1, 0, 0) }, uKey: { value: -2.2 }, uAdapt: { value: 0.45 },
      tColor: { value: null }, tBloom: { value: this.mips[0].texture }, uBloom: { value: 0.08 }, uExposure: { value: 1 },
      uContrast: { value: 1.05 }, uSat: { value: SATURATION }, uShadows: { value: new THREE.Vector3(0.985, 0.995, 1.02) },
      uHighs: { value: new THREE.Vector3(1.015, 1.0, 0.98) }, uVignette: { value: 0.26 }, uTime: { value: 0 }, uGrain: { value: 0.036 },
    });
    // the light that comes back off things and the smallest shadows, for 'ultra' and 'max' (render/Bounce.js): its targets are made when it is first wanted; bounce: what there is to light it (Renderer)
    // the lens that films the car from outside (render/Focus.js); focusOn: where it is focused (m), or 0: not (Game says)
    this.focusOn = 0; this.focusAt = 0; this.focusRT = null; this.focus = quad(FOCUS, focusUniforms(this.depth), { TAPS: 18 });
    this.bounce = null; this.raysRT = null; this.litRT = null; const v2 = () => ({ value: new THREE.Vector2() }), v3 = (...a) => ({ value: new THREE.Vector3(...a) });
    this.rays = quad(RAYS, { tDepth: { value: this.depth }, tColor: { value: null }, uDepth: v3(1, 0, 0), uInvP: v2(), uTexel: v2() }, { SLICES: 2, TAPS: 9 });
    this.spread = quad(SPREAD, { tSrc: { value: null }, tDepth: { value: this.depth }, uDepth: v3(1, 0, 0), uStep: v2() });
    this.compose = quad(COMPOSE, { tColor: { value: null }, tDepth: { value: this.depth }, tRays: { value: null }, uDepth: v3(1, 0, 0), uInvP: v2(), uTexel: v2(), uRayTexel: v2(), uSunV: v3(0, 1, 0), uSky: v3(1, 1, 1), uSmall: { value: 1 }, uBack: { value: 1 } }, { STEPS: 14 });
    // (looked in while the next is drawn: not where the driver draws straight into the very textures, a headset's)
    this.mirrors = !gl.extensions.has('WEBGL_multisampled_render_to_texture');
    this.size = new THREE.Vector2(1, 1);
    this.vel = new THREE.Vector3();
    this.prevPos = null;
    this.prevDir = null;
    this.shutter = 1 / 90;                   // (the speed shows, as in a racing game, the roadside still clear)
    this.setQuality('high');
  }

  /** 'high': 4x multisampling and a long blur; 'medium': 2x and a shorter one. */
  setQuality(q) {
    this.quality = q;
    this.sampling();
    // (tyre smoke as air that flows: 'ultra' and up)
    if (!atLeast(q, 'ultra')) this.rest();
    else if (this.smoke?.quality !== q) { this.smoke?.dispose(); const N = this.smokeNext; this.smokeNext = null; if (N && N.quality !== q) N.dispose(); this.smoke = N?.quality === q ? N : new Smoke(this.gl, q); }
    // (the shutter: a sixtieth of a second, as a film camera's; shorter below, where the blur has fewer steps)
    this.shutter = atLeast(q, 'ultra') ? 1 / 60 : 1 / 90;
    this.setBlur(q);
  }

  /** What only 'ultra' and up draw, let go of: the smoke's air, the lens's picture, the light that comes back. (On 'low' too, which draws without this pass: Renderer says.) */
  rest() {
    for (const t of [...(this.raysRT || []), this.litRT, this.focusRT, this.smoke, this.smokeNext]) t?.dispose(); this.raysRT = this.litRT = this.focusRT = this.smoke = this.smokeNext = null; this.focusOn = 0;
  }

  /** The blur's length and the occlusion's points (how many samples their shaders take: compiled in) for a graphics level. */
  setBlur(q) {
    const n = atLeast(q, 'high') ? 12 : 8, m = this.blur.material;
    if (m.defines.SAMPLES !== n) { m.defines.SAMPLES = n; m.needsUpdate = true; }
    const a = atLeast(q, 'high') ? 14 : 8, o = this.ao.material;
    if (o.defines.AO_SAMPLES !== a) { o.defines.AO_SAMPLES = a; o.needsUpdate = true; }
    // ('ultra' looks for the light that comes back one way across the screen a point, in as many places as its corner shade took before; the smallest shadows are Maximum's)
    const R = this.rays.material, n2 = q === 'max' ? 2 : 1, t2 = q === 'max' ? 9 : 7; if (R.defines.SLICES !== n2) { R.defines.SLICES = n2; R.defines.TAPS = t2; R.needsUpdate = true; }
    const s = q === 'max' ? 20 : q === 'ultra' ? 12 : 6, l = this.beams.material;
    if (l.defines.STEPS !== s) { l.defines.STEPS = s; l.defines.SHAFT = s * 2; l.defines.DAMP = q === 'max' ? 20 : q === 'ultra' ? 14 : 10; l.needsUpdate = true; }
  }

  /** How many times over each pixel's edges are looked at, for the level and the picture's size. */
  sampling() {
    const q = this.quality, samples = q === 'max' ? edgesFor(this.size.x * this.size.y, this.edges()) : atLeast(q, 'high') ? 4 : 2;
    if (this.sceneRT.samples !== samples) { this.sceneRT.samples = samples; this.sceneRT.dispose(); dropPicture(); }
  }

  /** The most the card can, for such pictures. */
  edges() { const g = this.gl.getContext(); try { return Math.max(4, Math.min(8, g.getInternalformatParameter(g.RENDERBUFFER, g.RGBA16F, g.SAMPLES)?.[0] || 4)); } catch { return 4; } }

  setSize(w, h) {
    w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
    if (this.size.x === w && this.size.y === h) return;
    this.size.set(w, h);
    if (this.quality) this.sampling();
    dropPicture();
    this.sceneRT.setSize(w, h);
    this.blurRT.setSize(w, h);
    this.maskRT.setSize(w, h);
    for (const t of [...this.aoRT, this.airRT, ...(this.raysRT || [])]) t.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1));
    this.litRT?.setSize(w, h); this.focusRT?.setSize(w, h);
    let mw = w, mh = h;
    for (const m of this.mips) { mw = Math.max(1, mw >> 1); mh = Math.max(1, mh >> 1); m.setSize(mw, mh); }
  }

  /** How the world slides past the camera this frame, and where the player's truck is on the screen. */
  motion(camera, dt, subject) {
    const u = this.blur.material.uniforms, p = camera.position;
    camera.getWorldDirection(_v);
    // the camera's velocity, smoothed a little (a cut, such as a respawn, a jump faster than any car drives, or a switch
    // to another view (the rig marks it), is no motion at all)
    let cut = !!camera.userData.cut;
    camera.userData.cut = false;
    if (this.prevPos && dt > 0) {
      const dx = p.x - this.prevPos.x, dy = p.y - this.prevPos.y, dz = p.z - this.prevPos.z, d2 = dx * dx + dy * dy + dz * dz;
      cut ||= d2 > 400 || d2 > (150 * dt) ** 2;
      const k = 1 - Math.exp(-dt * 25);
      if (cut) this.vel.set(0, 0, 0);
      else this.vel.x += (dx / dt - this.vel.x) * k, this.vel.y += (dy / dt - this.vel.y) * k, this.vel.z += (dz / dt - this.vel.z) * k;
    }
    this.wasCut = cut;
    (this.prevPos ||= new THREE.Vector3()).copy(p);
    // into the camera's frame, over the shutter
    _q.copy(camera.quaternion).invert();
    const T = _t.copy(this.vel).multiplyScalar(this.shutter).applyQuaternion(_q);
    const P = camera.projectionMatrix.elements;
    u.uFwd.value = -T.z;
    u.uLat.value.set(T.x * P[0], T.y * P[5]);
    // the turn: where last frame's view direction is now on the screen, per frame, over the shutter (slow turns: none)
    const pan = u.uPan.value.set(0, 0);
    if (this.prevDir && dt > 0 && !cut) {
      const d = _d.copy(this.prevDir).applyQuaternion(_q);
      if (d.z < -0.94) {                                    // (a cut to another view is no turn)
        const k = Math.min(2, this.shutter / dt) * 0.5;
        pan.set((d.x / -d.z) * P[0] * k, (d.y / -d.z) * P[5] * k);
        const L = pan.length(), f = Math.min(1, Math.max(0, (L - 0.0015) / 0.005));
        pan.multiplyScalar(f);
      }
    }
    (this.prevDir ||= new THREE.Vector3()).copy(_v);
    // the player's truck (its mask is drawn in render), and with the camera in it or on it, everything as near
    u.uNear.value = 0;
    if (subject) {
      const box = subject.userData.localBox || (subject.userData.localBox = localBox(subject));
      subject.updateMatrixWorld();
      let inside = false, far = 0;
      for (let i = 0; i < 8; i++) {
        const c = CORNERS[i].set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(subject.matrixWorld);
        far = Math.max(far, c.distanceTo(p));
        if (c.applyMatrix4(camera.matrixWorldInverse).z > -0.3) inside = true;
      }
      // (at the car, that is: with the car somewhere behind a camera far from it, the drone's, all that was nearer than the car stayed sharp)
      const off = box.distanceToPoint(_v.copy(p).applyMatrix4(_m.copy(subject.matrixWorld).invert()));
      if (off === 0 || (inside && off < 2)) u.uNear.value = far + 0.3;
    }
    return Math.abs(u.uFwd.value) + Math.abs(u.uLat.value.x) + Math.abs(u.uLat.value.y) > 0.004 || pan.lengthSq() > 0;
  }

  /** How far each of our car's wheels turns while the shutter is open (model: render/TruckModel.js). still: the moment is held (photo mode), and they are as they were. */
  wheels(camera, dt, model, still) {
    const u = this.blur.material.uniforms, P = camera.projectionMatrix.elements, W = (this.turned ||= { model: null, at: [0, 0, 0, 0], by: [0, 0, 0, 0] }); u.uInvP.value.set(1 / P[0], 1 / P[5]); u.uTread.value = 0; if (!model?.axles || !model.spec?.tyre) return false;
    const fresh = W.model !== model || this.wasCut; W.model = model; let most = 0;
    for (let i = 0; i < 4; i++) {
      const o = model.axles[i >> 1]?.wheels[i & 1]?.spin; if (!o) return false; const now = o.rotation.x, by = now - W.at[i]; W.at[i] = now;
      // (past a fifth of a turn five spokes are one disc already)
      if (!still) W.by[i] = fresh || !(dt > 0) || Math.abs(by) > 12 ? 0 : Math.max(-1.3, Math.min(1.3, by * Math.min(2, this.shutter / dt)));
      _m.multiplyMatrices(camera.matrixWorldInverse, o.matrixWorld); const e = _m.elements, l = Math.hypot(e[0], e[1], e[2]) || 1; u.uWheel.value[i].set(e[12], e[13], e[14], model.spec.tyre.radius); u.uAxle.value[i].set(e[0] / l, e[1] / l, e[2] / l, W.by[i]); most = Math.max(most, Math.abs(W.by[i]));
    }
    if (most < 0.02) return false; u.uTread.value = model.spec.tyre.width / 2 + 0.015; return true;
  }

  /** The other cars that move, near enough to see it (this.moving, Game's: [{ x, y, z (its middle), fx, fz (the way it points, level), w, h, l (half its size), vx, vy, vz }]): true if there are any. */
  movers(camera, still) {
    const u = this.blur.material.uniforms, P = camera.projectionMatrix.elements, M = this.moving || [], V = camera.matrixWorldInverse, c = camera.position; let n = 0; u.uInvP.value.set(1 / P[0], 1 / P[5]);
    if (!still) for (const m of M) {
      const d = Math.hypot(m.x - c.x, m.y - c.y, m.z - c.z), go = Math.hypot(m.vx, m.vy, m.vz) * this.shutter; if (n >= 6 || d > 120 || go / Math.max(d, 1) < 0.0009) continue; _v.set(m.x, m.y, m.z).applyMatrix4(V); if (_v.z > m.l) continue;
      u.uMoveC.value[n].copy(_v); _v.set(m.fz, 0, -m.fx).transformDirection(V); u.uMoveX.value[n].set(_v.x, _v.y, _v.z, m.w); _v.set(m.fx, 0, m.fz).transformDirection(V); u.uMoveZ.value[n].set(_v.x, _v.y, _v.z, m.l); _v.set(m.vx, m.vy, m.vz); const l = _v.length() || 1; _v.transformDirection(V).multiplyScalar(l * this.shutter); u.uMoveV.value[n].set(_v.x, _v.y, _v.z, m.h); n++;
    }
    u.uMovers.value = n; return n > 0;
  }

  render(scene, camera, dt, subject, model = null, still = false) {
    const gl = this.gl;
    gl.getDrawingBufferSize(_size);
    this.setSize(_size.x, _size.y);
    // (the counts cover the whole frame: the scene and the passes after it)
    gl.info.autoReset = false;
    gl.info.reset();
    let moving = this.motion(camera, dt, subject); moving = (subject ? this.wheels(camera, dt, model, still) : false) || moving;
    moving = this.movers(camera, still) || moving;
    const u = this.blur.material.uniforms;
    depthTerms(gl, camera, u.uDepth.value);
    u.uAspect.value = this.size.x / this.size.y;
    gl.setRenderTarget(this.sceneRT);
    gl.render(scene, camera);
    // (and it is what the water mirrors in the next: render/Reflect.js)
    keepPicture(gl, this.sceneRT, camera, this.mirrors ? MIRROR_STEPS[this.quality] : 0);
    // (the passes below cover the screen: nothing to clear first (the bloom adds into its targets), no shadows)
    const shadowAuto = gl.shadowMap.autoUpdate, autoClear = gl.autoClear;
    gl.shadowMap.autoUpdate = false;
    gl.autoClear = false;
    let src = this.sceneRT.texture; const back = atLeast(this.quality, 'ultra') && this.bounce;
    if (back) src = this.shine(camera); else this.occlude(camera);
    this.grade.material.uniforms.uAO.value = back ? 0 : 1;
    this.lightAir(camera, dt);
    { const G = this.grade.material.uniforms, t = this.smoke?.draw(camera, this.depth, this.size) || null; G.uSmoke.value = t ? 1 : 0; G.tSmoke.value = t; }
    this.meter(dt);
    u.tColor.value = src;
    if (moving) {
      this.drawMask(scene, camera, subject);
      gl.setRenderTarget(this.blurRT);
      gl.render(this.blur, ORTHO);
      src = this.blurRT.texture;
    }
    src = this.throughLens(src, camera, dt);
    // bloom: down the chain, then back up it
    const D = this.down.material.uniforms;
    let from = src, fw = this.size.x, fh = this.size.y;
    for (let i = 0; i < LEVELS; i++) {
      D.tSrc.value = from; D.uTexel.value.set(1 / fw, 1 / fh); D.uFirst.value = i === 0 ? 1 : 0;
      gl.setRenderTarget(this.mips[i]);
      gl.render(this.down, ORTHO);
      from = this.mips[i].texture; fw = this.mips[i].width; fh = this.mips[i].height;
    }
    const U = this.up.material.uniforms;
    for (let i = LEVELS - 1; i > 0; i--) {
      U.tSrc.value = this.mips[i].texture; U.uTexel.value.set(1 / this.mips[i].width, 1 / this.mips[i].height);
      gl.setRenderTarget(this.mips[i - 1]);
      gl.render(this.up, ORTHO);
    }
    const G = this.grade.material.uniforms;
    G.tColor.value = src;
    G.uDepth.value.copy(u.uDepth.value);
    G.uTime.value = (G.uTime.value + 0.618) % 1;
    gl.setRenderTarget(null);
    gl.render(this.grade, ORTHO);
    gl.shadowMap.autoUpdate = shadowAuto;
    gl.autoClear = autoClear;
    gl.info.autoReset = true;
  }

  /** The picture (src) as the lens has it: what is off its focus blurred (render/Focus.js, 'ultra' and up). The focus follows the car as a focus puller does, over a third of a second. */
  throughLens(src, camera, dt) {
    if (!(this.focusOn > 0) || !atLeast(this.quality, 'ultra')) { this.focusAt = 0; return src; }
    this.focusAt = this.focusAt > 0 && !this.wasCut ? this.focusAt + (this.focusOn - this.focusAt) * (1 - Math.exp(-Math.min(dt || 0, 0.1) * 9)) : this.focusOn;
    const gl = this.gl, U = this.focus.material.uniforms; this.focusRT ||= new THREE.WebGLRenderTarget(this.size.x, this.size.y, { type: THREE.HalfFloatType, depthBuffer: false });
    U.tColor.value = src; depthTerms(gl, camera, U.uDepth.value); U.uSpread.value = spreadOf(camera.fov, this.focusAt).k; U.uFocus.value = this.focusAt; U.uAspect.value = this.size.x / this.size.y; U.uTexel.value.set(1 / this.size.x, 1 / this.size.y);
    gl.setRenderTarget(this.focusRT); gl.render(this.focus, ORTHO); return this.focusRT.texture;
  }

  /** The ambient occlusion of the picture just drawn, from its depth: worked out, then smoothed across and down. */
  occlude(camera) {
    const gl = this.gl, A = this.ao.material.uniforms, B = this.aoBlur.material.uniforms, P = camera.projectionMatrix.elements, [a, b] = this.aoRT;
    depthTerms(gl, camera, A.uDepth.value);
    A.uInvP.value.set(1 / P[0], 1 / P[5]);
    A.uTexel.value.set(1 / this.size.x, 1 / this.size.y);
    gl.setRenderTarget(a);
    gl.render(this.ao, ORTHO);
    B.tSrc.value = a.texture; B.uStep.value.set(1 / a.width, 0);
    gl.setRenderTarget(b);
    gl.render(this.aoBlur, ORTHO);
    B.tSrc.value = b.texture; B.uStep.value.set(0, 1 / a.height);
    gl.setRenderTarget(a);
    gl.render(this.aoBlur, ORTHO);
    this.grade.material.uniforms.uAOTexel.value.set(1 / a.width, 1 / a.height);
  }

  /** The picture with the light that comes back off things and the smallest shadows in it ('ultra' and 'max': render/Bounce.js), as a texture. */
  shine(camera) {
    const gl = this.gl, P = camera.projectionMatrix.elements, w = Math.max(1, this.size.x >> 1), h = Math.max(1, this.size.y >> 1);
    if (!this.litRT) { const half = () => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.raysRT = [half(), half()]; this.litRT = new THREE.WebGLRenderTarget(this.size.x, this.size.y, { type: THREE.HalfFloatType, depthBuffer: false }); }
    const [a, b] = this.raysRT, A = this.rays.material.uniforms, S = this.spread.material.uniforms, C = this.compose.material.uniforms; for (const U of [A, S, C]) depthTerms(gl, camera, U.uDepth.value); for (const U of [A, C]) { U.uInvP.value.set(1 / P[0], 1 / P[5]); U.uTexel.value.set(1 / this.size.x, 1 / this.size.y); U.tColor.value = this.sceneRT.texture; }
    gl.setRenderTarget(a); gl.render(this.rays, ORTHO); S.tSrc.value = a.texture; S.uStep.value.set(1 / w, 0); gl.setRenderTarget(b); gl.render(this.spread, ORTHO); S.tSrc.value = b.texture; S.uStep.value.set(0, 1 / h); gl.setRenderTarget(a); gl.render(this.spread, ORTHO);
    C.tRays.value = a.texture; C.uRayTexel.value.set(1 / w, 1 / h); tellBounce(C, camera, this.bounce); gl.setRenderTarget(this.litRT); gl.render(this.compose, ORTHO); return this.litRT.texture;
  }

  /** The light in the air between the camera and what the picture shows (none by day with the sun behind, or below 'high': the pass isn't drawn). */
  lightAir(camera, dt) {
    const gl = this.gl, B = this.beams.material.uniforms, P = camera.projectionMatrix.elements, G = this.grade.material.uniforms;
    G.uAir.value = 0;
    if (!this.air || !atLeast(this.quality, 'high') || !lightAir(B, this.air, camera, dt)) return;
    depthTerms(gl, camera, B.uDepth.value); B.uInvP.value.set(1 / P[0], 1 / P[5]); B.uTexel.value.set(1 / this.size.x, 1 / this.size.y);
    gl.setRenderTarget(this.airRT); gl.render(this.beams, ORTHO); G.uAir.value = 1;
  }

  /** How bright the picture is, eased over about a second (at once after a cut to another view or the first time). */
  meter(dt) {
    const gl = this.gl, M = this.adapt.material.uniforms, [now, last] = this.adaptRT;
    M.tSrc.value = this.sceneRT.texture; M.tPrev.value = last.texture;
    M.uK.value = this.adaptOn && !this.wasCut ? 1 - Math.exp(-Math.min(dt || 0, 0.1) * 1.4) : 1;
    M.uJit.value.set((M.uJit.value.x + 0.618) % 1, (M.uJit.value.y + 0.755) % 1);
    this.adaptOn = true;
    gl.setRenderTarget(now);
    gl.render(this.adapt, ORTHO);
    this.grade.material.uniforms.tAdapt.value = now.texture;
    this.adaptRT = [last, now];
  }

  /**
   * The passes' own shaders, compiled ahead of the first frame that needs them (Renderer.warm): each for the target it
   * draws into, and the mask's for each kind of mesh the player's truck has (the blur and the mask are first drawn
   * when the truck first moves: that frame waited on them). q: the graphics level they are for.
   */
  warm(scene, camera, subject, q = this.quality) {
    const gl = this.gl, was = gl.getRenderTarget();
    this.setBlur(q);                                       // (the level's own blur: back to the one drawn, below)
    for (const [mesh, rt] of [[this.blur, this.blurRT], [this.down, this.mips[0]], [this.up, this.mips[0]], [this.grade, null], [this.ao, this.aoRT[0]], [this.aoBlur, this.aoRT[0]], [this.beams, this.airRT], [this.adapt, this.adaptRT[0]], ...(atLeast(q, 'ultra') ? [[this.rays, this.aoRT[0]], [this.spread, this.aoRT[0]], [this.compose, this.blurRT]] : []), ...(atLeast(q, 'ultra') ? [[this.focus, this.blurRT]] : []), ...(atLeast(q, 'ultra') ? (this.smoke?.quality === q ? this.smoke : (this.smokeNext = this.smokeNext?.quality === q ? this.smokeNext : (this.smokeNext?.dispose(), new Smoke(gl, q)))).shaders : [])]) {
      gl.setRenderTarget(rt);
      gl.compile(mesh, ORTHO);
    }
    this.setBlur(this.quality);
    if (subject) {
      // (as drawMask draws it: the truck's meshes with the mask's material)
      const meshes = [], mats = [], layers = camera.layers.mask;
      this.maskLayer(scene, subject);
      subject.traverse((o) => { if (o.isMesh) { meshes.push(o); mats.push(o.material); o.material = this.maskMat; } });
      camera.layers.set(MASK_LAYER);
      gl.setRenderTarget(this.maskRT);
      try { compilePart(gl, subject, camera, scene); } finally {
        camera.layers.mask = layers;
        meshes.forEach((o, i) => { o.material = mats[i]; });
      }
    }
    gl.setRenderTarget(was);
  }

  /**
   * The mask's layer, on the truck's meshes (every frame: the driver and parts join the truck after it is built) and
   * on the scene's lights and the truck's own. The mask's shader takes no light, but three.js compiles a program for
   * the count of lights its picture was drawn with, and draws the next frame's shadows with the count the last picture
   * of the scene left behind: with no light on the mask's layer, the frame after a mask was drawn made the shadow
   * pass's shaders over again for a scene of no lights (a second set, compiled as that frame waited, the first time
   * the truck moved).
   */
  maskLayer(scene, subject) {
    for (const c of scene.children) if (c.isLight) c.layers.enable(MASK_LAYER);
    subject.traverse((o) => { if (o.isMesh || o.isLight) o.layers.enable(MASK_LAYER); });
  }

  /** The player's truck alone, its distance in the mask (none: the mask is empty). */
  drawMask(scene, camera, subject) {
    const gl = this.gl, bg = scene.background, over = scene.overrideMaterial, layers = camera.layers.mask;
    gl.getClearColor(_clear);
    const alpha = gl.getClearAlpha();
    gl.setRenderTarget(this.maskRT);
    gl.setClearColor(0x000000, 0);
    gl.clear(true, true, false);
    if (subject) {
      this.maskLayer(scene, subject);
      scene.background = null;
      scene.overrideMaterial = this.maskMat;
      camera.layers.set(MASK_LAYER);
      gl.render(scene, camera);
      camera.layers.mask = layers;
      scene.overrideMaterial = over;
      scene.background = bg;
    }
    gl.setClearColor(_clear, alpha);
  }

  dispose() {
    for (const t of [this.sceneRT, this.blurRT, this.maskRT, ...this.mips, ...this.aoRT, this.airRT, ...this.adaptRT]) t.dispose();
    this.rest();
    this.maskMat.dispose();
    this.depth.dispose();
    for (const q of [this.blur, this.down, this.up, this.grade, this.ao, this.aoBlur, this.beams, this.adapt, this.rays, this.spread, this.compose, this.focus]) q.material.dispose();
  }
}

/** An object's bounding box in its own frame (computed once: the truck's body, wheels and all). */
function localBox(obj) {
  obj.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(obj.matrixWorld).invert(), box = new THREE.Box3(), b = new THREE.Box3(), m = new THREE.Matrix4();
  obj.traverseVisible((o) => {
    if (!o.isMesh) return;
    if (o.isInstancedMesh) { if (!o.boundingBox) o.computeBoundingBox(); b.copy(o.boundingBox); } else {
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      b.copy(o.geometry.boundingBox);
    }
    box.union(b.applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld)));
  });
  return box.expandByScalar(0.15);
}
