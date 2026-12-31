// Tyre smoke as air that flows ('ultra' and 'max'; the levels below have puffs alone, render/Effects.js tyreSmoke): a box of air round the car's tail, cut into cells
// (15 or 10 cm for how it moves, 7.5 or 3.75 for what it carries), that goes along with it over the road. The tread throws the smoke back and drags it round with it, the
// body pushes the air aside and pulls it along behind, and what is squeezed has to go somewhere (it keeps its volume), so it rolls up in eddies by itself. Past
// the box's edge the puffs take over.
//
//   each step   SPIN     how the air turns in each cell
//               MOVE     its motion carried along by itself, its eddies kept alive (Fedkiw et al. 2001), warm smoke rising, the body and the wheels moving what is in them
//               PRESS    the pressure that keeps the air's volume, by so many rounds; HOLD: the motion less its slope
//               CARRY    the smoke carried by it, there and back again to see what was lost on the way (Selle et al. 2008, MacCormack), the tyres' new smoke in
//               LIGHT    how much of the sun and of the sky gets to each cell through the rest
//   each frame  LOOK     along each line of sight through it, at half the picture's size; laid on by depth by the last pass (Post.js GRADE)
//
// The box's floor lies along the road (sheared, not turned, so its cells stay on the world's own grid as it goes). Nothing is drawn or worked out while there is no smoke in it.
import * as THREE from 'three';
import { DEPTH_GLSL, depthTerms } from './Depth.js';

/** The box (m: across, up, along), and its cells by the graphics level: the air's, the smoke's (how many to a side of the air's), rounds of pressure, steps of a look. */
export const BOX = [9.6, 2.4, 9.6];
export const GRID = { ultra: { air: [64, 16, 64], fine: 2, rounds: 14, steps: 36, back: false }, max: { air: [96, 24, 96], fine: 2.6666667, rounds: 20, steps: 56, back: true } };
/** How long after the last of it was made there is still smoke to be seen in the box (s). */
const LASTS = 7;
const MOST = 8;                                          // (tyres smoking at once, ours and those of the cars beside us)

/** How a stack of n[1] slices, n[0] x n[2] each, is laid out in one picture: slices across and down. */
export function tiled(n) { const across = Math.ceil(Math.sqrt(n[1])); return [across, Math.ceil(n[1] / across)]; }

const COMMON = /* glsl */`
precision highp float;
precision highp sampler2D;
uniform vec3 uL;                 // the box, m
uniform vec3 uN, uM;             // cells: the air's, the smoke's
uniform vec2 uNt, uMt;           // their slices, across and down
uniform float uDt;
// a stack of slices looked up at c (0 to 1 along each side of the box)
vec4 stack(sampler2D t, vec3 c, vec3 n, vec2 tiles) {
  float l = clamp(c.y * n.y - 0.5, 0.0, n.y - 1.0), l0 = floor(l), l1 = min(l0 + 1.0, n.y - 1.0); vec2 p = clamp(c.xz * n.xz, vec2(0.5), n.xz - 0.5), all = tiles * n.xz;
  return mix(textureLod(t, (vec2(mod(l0, tiles.x), floor(l0 / tiles.x)) * n.xz + p) / all, 0.0), textureLod(t, (vec2(mod(l1, tiles.x), floor(l1 / tiles.x)) * n.xz + p) / all, 0.0), l - l0);
}
// one cell of it
vec4 cell(sampler2D t, ivec3 i, vec3 n, vec2 tiles) { ivec3 m = ivec3(n); i = clamp(i, ivec3(0), m - 1); int w = int(tiles.x); return texelFetch(t, ivec2(i.y % w, i.y / w) * m.xz + i.xz, 0); }
// which cell a pixel is
ivec3 here(vec3 n, vec2 tiles) { ivec2 p = ivec2(gl_FragCoord.xy), m = ivec2(n.xz), t = p / m; return ivec3(p.x % m.x, t.y * int(tiles.x) + t.x, p.y % m.y); }
bool within(vec3 c) { return c.x > 0.0 && c.x < 1.0 && c.y > -0.02 && c.y < 1.0 && c.z > 0.0 && c.z < 1.0; }
`;

const SOLID = /* glsl */`
uniform mat4 uCar;               // from the box (m) to the car's own frame
uniform vec3 uLow[2], uTop[2];   // its body and its cabin there: corners
uniform vec3 uGo, uTurn, uMid;   // how it goes, how it turns (rad/s), about where (the box's frame)
uniform int uWheels;
uniform vec4 uHub[4];            // each wheel: where, and its radius
uniform vec4 uAxle[4];           // ... the way its axle lies, and how fast it turns (rad/s)
// how far outside the car's body p is (m; less than nothing: inside)
float body(vec3 p) {
  vec3 q = (uCar * vec4(p, 1.0)).xyz; float d = 1e3;
  for (int i = 0; i < 2; i++) { vec3 h = (uTop[i] - uLow[i]) * 0.5 - 0.12, a = abs(q - (uTop[i] + uLow[i]) * 0.5) - h; d = min(d, length(max(a, 0.0)) + min(max(a.x, max(a.y, a.z)), 0.0) - 0.12); }
  return d;
}
vec3 bodyGoes(vec3 p) { return uGo + cross(uTurn, p - uMid); }
// what is in the car or hard by it goes as it goes, and the wheels drag what touches them round
vec3 held(vec3 p, vec3 u) {
  float d = body(p); if (d < 0.12) { vec3 b = bodyGoes(p); u = mix(b, u, smoothstep(-0.02, 0.12, d)); }
  for (int i = 0; i < 4; i++) {
    if (i >= uWheels) break; vec3 r = p - uHub[i].xyz, a = uAxle[i].xyz; float x = dot(r, a); vec3 f = r - a * x; float l = length(f), R = uHub[i].w;
    float k = (1.0 - smoothstep(0.12, 0.24, abs(x))) * (1.0 - smoothstep(R * 1.0, R * 1.35, l)); if (k > 0.0) u = mix(u, bodyGoes(p) + cross(a, f) * uAxle[i].w * 0.72, k * 0.85);
  }
  return u;
}`;

const SPIN = `${COMMON}
uniform sampler2D tAir;
void main() {
  ivec3 i = here(uN, uNt); vec3 h = uL / uN * 2.0;
#define A(x, y, z) cell(tAir, i + ivec3(x, y, z), uN, uNt).xyz
  vec3 x = (A(1, 0, 0) - A(-1, 0, 0)) / h.x, y = (A(0, 1, 0) - A(0, -1, 0)) / h.y, z = (A(0, 0, 1) - A(0, 0, -1)) / h.z, w = vec3(y.z - z.y, z.x - x.z, x.y - y.x);
  gl_FragColor = vec4(w, length(w));
}`;

const MOVE = `${COMMON}${SOLID}
uniform sampler2D tAir, tSpin, tSmoke;
uniform sampler2D tNoise; uniform float uTime;
uniform vec3 uWas, uAt;          // where this step's box lies in the last one's (m); where it is (for the noise, that stays with the world)
uniform vec3 uWind;
uniform int uTyres;
uniform vec4 uFrom[${MOST}], uTo[${MOST}], uThrow[${MOST}];   // each smoking tyre: its patch at the last step and at this (w: how much smoke, how wide), the way its tread throws it
void main() {
  ivec3 i = here(uN, uNt); vec3 c = (vec3(i) + 0.5) / uN, p = c * uL, w0 = uWas / uL, u = stack(tAir, c + w0, uN, uNt).xyz;
  if (!within(c + w0)) u = uWind;
  vec3 b = c + w0 - u * uDt / uL; vec3 n = within(b) ? stack(tAir, b, uN, uNt).xyz : uWind;
  // (its eddies, that so coarse a grid would rub out, given back)
#define W(x, y, z) cell(tSpin, i + ivec3(uWas * uN / uL + 0.5 * sign(uWas)) + ivec3(x, y, z), uN, uNt).w
  vec3 s = cell(tSpin, i + ivec3(uWas * uN / uL + 0.5 * sign(uWas)), uN, uNt).xyz, g = vec3(W(1, 0, 0) - W(-1, 0, 0), W(0, 1, 0) - W(0, -1, 0), W(0, 0, 1) - W(0, 0, -1)); float l = length(g);
  float d = stack(tSmoke, c + w0, uM, uMt).r;
  if (l > 1e-3) n += cross(g / l, s) * (uL.x / uN.x) * uDt * 7.0 * (0.25 + min(d, 1.0));
  // warm smoke rises; the air comes to rest in the wind by and by
  n.y += min(d, 1.2) * 5.5 * uDt; n = mix(uWind, n, exp(-uDt * 0.5));
  // (and boils: hot rags of it pushed about by the cold air between them)
  { vec3 q = p + uAt; float a = textureLod(tNoise, q.xz * 0.23 + vec2(q.y * 0.31, uTime * 0.21), 0.0).r, b = textureLod(tNoise, q.zy * vec2(0.27, 0.43) + vec2(0.37, q.x * 0.19 - uTime * 0.27), 0.0).r, e = textureLod(tNoise, q.yx * vec2(0.41, 0.21) + vec2(uTime * 0.17, q.z * 0.23 + 0.71), 0.0).r;
    n += (vec3(a, b, e) - 0.5) * smoothstep(0.02, 0.35, d) * vec3(46.0, 34.0, 46.0) * uDt; }
  for (int k = 0; k < ${MOST}; k++) {
    if (k >= uTyres) break; vec3 a = uFrom[k].xyz, e = uTo[k].xyz - a; float t = clamp(dot(p - a, e) / max(dot(e, e), 1e-4), 0.0, 1.0); vec3 r = p - a - e * t; r.y *= 1.5;
    float m = exp(-dot(r, r) / 0.07) * min(uFrom[k].w, 1.0); n = mix(n, uThrow[k].xyz + vec3(0.0, 1.1, 0.0), m * 0.8);
  }
  n = held(p, n);
  // (the ground: nothing goes down through it, and it holds back what goes along it)
  if (i.y == 0) { n.y = max(n.y, 0.0); n.xz *= exp(-uDt * 3.0); }
  float v = length(n); if (v > 45.0) n *= 45.0 / v; if (!(v < 1e4)) n = uWind;
  gl_FragColor = vec4(n, 1.0);
}`;

const SQUEEZE = `${COMMON}
uniform sampler2D tAir;
void main() {
  ivec3 i = here(uN, uNt); vec3 h = uL / uN * 2.0;
#define A(x, y, z) cell(tAir, i + ivec3(x, y, z), uN, uNt)
  float up = A(0, 1, 0).y, dn = i.y == 0 ? -A(0, 0, 0).y : A(0, -1, 0).y;
  gl_FragColor = vec4((A(1, 0, 0).x - A(-1, 0, 0).x) / h.x + (up - dn) / h.y + (A(0, 0, 1).z - A(0, 0, -1).z) / h.z, 0.0, 0.0, 1.0);
}`;

const PRESS = `${COMMON}
uniform sampler2D tPress, tSqueeze;
void main() {
  ivec3 i = here(uN, uNt), m = ivec3(uN) - 1; vec3 h = uL / uN, k = 1.0 / (h * h);
  // (open to the air round it at its sides and its top, shut by the ground)
#define P(x, y, z) cell(tPress, i + ivec3(x, y, z), uN, uNt).r
  float s = (i.x == m.x ? 0.0 : P(1, 0, 0)) * k.x + (i.x == 0 ? 0.0 : P(-1, 0, 0)) * k.x + (i.y == m.y ? 0.0 : P(0, 1, 0)) * k.y + (i.y == 0 ? P(0, 0, 0) : P(0, -1, 0)) * k.y + (i.z == m.z ? 0.0 : P(0, 0, 1)) * k.z + (i.z == 0 ? 0.0 : P(0, 0, -1)) * k.z;
  gl_FragColor = vec4((s - cell(tSqueeze, i, uN, uNt).r) / (2.0 * (k.x + k.y + k.z)), 0.0, 0.0, 1.0);
}`;

const HOLD = `${COMMON}${SOLID}
uniform sampler2D tAir, tPress;
void main() {
  ivec3 i = here(uN, uNt); vec3 h = uL / uN * 2.0, p = (vec3(i) + 0.5) / uN * uL;
#define P(x, y, z) cell(tPress, i + ivec3(x, y, z), uN, uNt).r
  vec3 u = cell(tAir, i, uN, uNt).xyz - vec3(P(1, 0, 0) - P(-1, 0, 0), P(0, 1, 0) - P(0, -1, 0), P(0, 0, 1) - P(0, 0, -1)) / h;
  float d = body(p); if (d < 0.0) u = bodyGoes(p); if (i.y == 0) u.y = max(u.y, 0.0);
  gl_FragColor = vec4(u, 1.0);
}`;

// the air's motion at c, and what of it is too small for its cells: a churning, the more the faster it turns
const FLOW = /* glsl */`
uniform sampler2D tAir, tSpin, tNoise;
uniform float uTime;
vec3 flow(vec3 c, vec3 p) {
  vec3 u = stack(tAir, c, uN, uNt).xyz; float w = min(stack(tSpin, c, uN, uNt).w, 26.0);
  float a = textureLod(tNoise, p.xz * 0.41 + vec2(p.y * 0.33, uTime * 0.19), 0.0).r, b = textureLod(tNoise, p.zy * vec2(0.93, 1.1) + vec2(uTime * 0.31, p.x * 0.71), 0.0).r, e = textureLod(tNoise, p.xy * 0.77 - uTime * 0.23 + p.z * 0.37, 0.0).r;
  return u + ((a - b) * vec3(0.045, 0.03, -0.04) + (e - 0.5) * vec3(-0.03, 0.045, 0.05)) * w;
}`;

// back: along the motion forward again from what CARRY gave, for what was lost on the way
const CARRY = `${COMMON}${SOLID}${FLOW}
uniform sampler2D tSmoke;
#ifdef MEND
uniform sampler2D tThere, tBack;
#endif
uniform vec3 uWas, uAt;
uniform float uWay;              // -1: from where it came; 1: on to where it goes
uniform int uTyres;
uniform vec4 uFrom[${MOST}], uTo[${MOST}], uThrow[${MOST}];
void main() {
  ivec3 i = here(uM, uMt); vec3 c = (vec3(i) + 0.5) / uM, p = c * uL, w0 = uWay < 0.0 ? uWas / uL : -uWas / uL, m = uWay < 0.0 ? c : c + w0, u = flow(m, p + uAt);   // (m: here, in this step's box, whose air it is)
  // (halfway back and look again: along a curve, not off at a tangent)
  u = flow(m + u * uWay * uDt * 0.5 / uL, p + uAt); vec3 b = c + w0 + u * uWay * uDt / uL; vec2 s = within(b) ? stack(tSmoke, b, uM, uMt).rg : vec2(0.0);
#ifndef GONE_BACK
#ifdef MEND
  if (within(b)) {
    vec2 there = cell(tThere, i, uM, uMt).rg; s = there + 0.5 * (stack(tSmoke, b, uM, uMt).rg - stack(tBack, b, uM, uMt).rg);
    // (no more and no less than there was round where it came from)
    ivec3 f = ivec3(floor(b * uM - 0.5)); vec2 lo = vec2(1e3), hi = vec2(0.0); for (int k = 0; k < 8; k++) { vec2 v = cell(tSmoke, f + ivec3(k & 1, (k >> 1) & 1, k >> 2), uM, uMt).rg; lo = min(lo, v); hi = max(hi, v); }
    s = clamp(s, lo, hi);
  }
#endif
  // it thins as it ages (g: how old, s), sooner toward the box's sides, where the puffs take over
  s.g += uDt; float edge = min(min(c.x, 1.0 - c.x), min(c.z, 1.0 - c.z)) * uL.x; s.r *= exp(-uDt * (0.16 + 0.05 * s.g + 5.0 * (1.0 - smoothstep(0.05, 0.9, edge)) + 3.0 * smoothstep(0.75, 1.0, c.y)));
  for (int k = 0; k < ${MOST}; k++) {
    if (k >= uTyres) break; vec3 a = uFrom[k].xyz, e = uTo[k].xyz - a; float t = clamp(dot(p - a, e) / max(dot(e, e), 1e-4), 0.0, 1.0); vec3 r = p - a - e * t; r.y *= 1.4; float w = uTo[k].w;
    // (torn from the first: off the tread's blocks, not out of a pipe)
    float n = textureLod(tNoise, (p + uAt).xz * 1.9 + uTime * 0.7, 0.0).r * 0.6 + textureLod(tNoise, (p + uAt).zy * 4.3 - uTime, 0.0).r * 0.4, puff = 0.35 + 1.5 * smoothstep(0.35, 0.65, textureLod(tNoise, vec2(uTime * 1.13, float(k) * 0.37), 0.0).r), m = exp(-dot(r, r) / (w * w)) * uFrom[k].w * smoothstep(0.25, 0.65, n) * 2.0 * puff;
    float add = m * uDt * 52.0; s.g = mix(s.g, 0.0, clamp(add / max(s.r + add, 1e-4), 0.0, 1.0)); s.r += add;
  }
  if (body(p) < -0.03) s.r = 0.0; s.r = min(s.r, 4.0); if (!(s.r > 0.0015)) s = vec2(0.0);
#endif
  gl_FragColor = vec4(s, 0.0, 1.0);
}`;

const LIGHT = `${COMMON}
uniform sampler2D tSmoke;
uniform highp sampler2DShadow uSunMap; uniform mat4 uSunMat; uniform float uSunOn;
uniform mat4 uWorld;             // from the box (m) to the world
uniform vec3 uSunB;              // the way to the sun, in the box's frame
float sunAt(vec3 q) { vec4 c = uSunMat * vec4(q, 1.0); vec3 k = c.xyz / c.w; return k.x < 0.0 || k.y < 0.0 || k.z < 0.0 || k.x > 1.0 || k.y > 1.0 || k.z > 1.0 ? 1.0 : textureLod(uSunMap, k, 0.0); }
void main() {
  vec3 c = (vec3(here(uN, uNt)) + 0.5) / uN, p = c * uL; float s = 0.0, k = 0.0, t = 0.09;
  for (int i = 0; i < 9; i++) { vec3 q = (p + uSunB * t) / uL; if (!within(q)) break; float st = 0.09 + 0.04 * float(i); s += stack(tSmoke, q, uM, uMt).r * st; t += st; }
  for (int i = 0; i < 4; i++) { vec3 q = (p + vec3(0.0, 0.12 + 0.24 * float(i), 0.0)) / uL; if (!within(q)) break; k += stack(tSmoke, q, uM, uMt).r * 0.24; }
  float open = uSunOn > 0.5 ? sunAt((uWorld * vec4(p, 1.0)).xyz) : 1.0;
  gl_FragColor = vec4((0.86 * exp(-s * 4.2) + 0.14 * exp(-s * 0.9)) * open, exp(-k * 2.2), 0.0, 1.0);
}`;

const LOOK = `${COMMON}
uniform sampler2D tSmoke, tLight, tDepth, tNoise;
uniform vec3 uDepth; ${DEPTH_GLSL}
uniform vec2 uInvP, uTexel;
uniform mat4 uFromCam;           // from the camera's frame to the box's (m)
uniform vec3 uSunB, uSunC, uSky, uGround, uAt; uniform float uTime;
varying vec2 vUv;
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main() {
  vec2 uv = (floor(gl_FragCoord.xy) * 2.0 + 0.5) * uTexel; float z = depthAt(textureLod(tDepth, uv, 0.0).r, uDepth); gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
  vec3 v = vec3((uv * 2.0 - 1.0) * uInvP, -1.0); float far = z * length(v); v = normalize(v);
  vec3 o = (uFromCam * vec4(0.0, 0.0, 0.0, 1.0)).xyz, d = mat3(uFromCam) * v, inv = 1.0 / (d + vec3(1e-6)), a = -o * inv, b = (uL - o) * inv, lo = min(a, b), hi = max(a, b);
  float t0 = max(max(lo.x, lo.y), max(lo.z, 0.05)), t1 = min(min(hi.x, hi.y), min(hi.z, far)); if (t1 <= t0) return;
  float st = max((t1 - t0) / float(STEPS), 0.04), t = t0 + st * ign(gl_FragCoord.xy), T = 1.0, mu = dot(normalize(d), uSunB); vec3 got = vec3(0.0);
  // (light through smoke comes on mostly the way it was going, and a part of it any way)
  float ph = 0.42 + 0.9 * pow(0.5 + 0.5 * mu, 7.0); vec3 amb = mix(uGround, uSky, 0.62);
  for (int i = 0; i < STEPS; i++) {
    if (t > t1 || T < 0.02) break; vec3 p = o + d * t, c = p / uL; vec2 s = stack(tSmoke, c, uM, uMt).rg;
    if (s.r > 0.004) {
      // (finer than its cells: frayed at its edges, the more so the older it is)
      vec3 w = p + uAt - vec3(0.0, s.g * 0.5, 0.0); float a = textureLod(tNoise, w.xz * 0.31 + vec2(w.y * 0.47, 0.0), 0.0).r, b = textureLod(tNoise, w.zy * vec2(0.83, 0.97) + vec2(w.x * 0.61, uTime * 0.05), 0.0).r, h = textureLod(tNoise, w.xy * 2.1 + vec2(w.z * 1.9, -uTime * 0.09), 0.0).r;
      // (billows: each a heap of smaller ones, their backs round, the folds between them deep)
      float n = 1.0 - (abs(a - 0.5) * 1.5 + abs(b - 0.5) * 0.95 + abs(h - 0.5) * 0.5), old = smoothstep(0.0, 1.6, s.g), r = s.r * mix(1.0, 0.25 + 1.35 * smoothstep(0.5, 0.86, n), 0.45 + 0.4 * old); r *= smoothstep(0.0, 1.0, clamp(s.r * 3.4 + (n - 0.66) * 2.4, 0.0, 1.0)); vec2 l = stack(tLight, c, uN, uNt).rg;
      // (the camera close by sees through what is right before it)
      float e = r * 3.1 * smoothstep(0.2, 1.4, t), k = exp(-e * st); got += T * (1.0 - k) * (uSunC * (l.r * ph + 0.10 * sqrt(l.r)) + amb * (0.35 + 0.65 * l.g)) * 0.8; T *= k;
    }
    t += st;
  }
  gl_FragColor = vec4(min(got, vec3(8.0)), T);
}`;

/** Laid on by the grade: the half-size ones round a pixel, by how near and how alike in distance. uSmoke 0: none. */
export const SMOKE_ON = /* glsl */`
uniform sampler2D tSmoke;
uniform float uSmoke;
vec3 throughSmoke(vec3 c, float z) {
  vec2 px = 1.0 / vec2(textureSize(tSmoke, 0)), g = vUv / px - 0.5, b = floor(g), f = g - b, full = 1.0 / vec2(textureSize(tDepth, 0)); vec4 s = vec4(0.0); float w = 1e-5;
  for (int j = -1; j < 3; j++) for (int i = -1; i < 3; i++) {
    vec2 o = vec2(float(i), float(j)), q = (b + o + 0.5) * px, e = o - f; float zz = depthAt(texture2D(tDepth, (floor(q / px) * 2.0 + 0.5) * full).r, uDepth), k = exp(-0.32 * dot(e, e)) / (0.02 + abs(zz - z) / (0.15 + 0.05 * z)); s += texture2D(tSmoke, q) * k; w += k;
  }
  s /= w; return c * s.a + s.rgb;
}`;

const TRI = new THREE.BufferGeometry();
TRI.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); TRI.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
const ORTHO = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), VERT = 'varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
// (a shadow map of one pixel, for when there is none)
const NONE = new THREE.DepthTexture(1, 1); NONE.compareFunction = THREE.LessEqualCompare; NONE.needsUpdate = true;
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _m = new THREE.Matrix4(), _n = new THREE.Matrix4();

/**
 * Where the box lies for a car at pos, going vel (m/s): its corner (m, on the air cells' own grid in the world, so that it moves by whole cells), most of it behind the
 * car, the way its smoke goes. step: a cell's side.
 */
export function boxAt(pos, vel, step) {
  const v = Math.hypot(vel.x, vel.z), k = Math.min(1, v / 8) * 2.4 / Math.max(v, 1e-3), at = (c) => Math.round((c - BOX[0] / 2) / step) * step;
  return [at(pos.x - vel.x * k), at(pos.z - vel.z * k)];
}

export class Smoke {
  /** noise: a picture of soft noise that repeats (Sky's). */
  constructor(gl, q = 'ultra') {
    this.gl = gl; this.left = 0; this.time = 0; this.tyres = []; this.at = null; this.floor = null; this.wet = false;
    this.setQuality(q);
  }

  setQuality(q) {
    if (q === this.quality) return;
    this.dispose(); this.quality = q; const G = this.G = GRID[q] || GRID.ultra, n = G.air, m = n.map((c) => Math.round(c * G.fine)), nt = tiled(n), mt = tiled(m);
    this.n = n; this.m = m; const S = { uL: { value: new THREE.Vector3(...BOX) }, uN: { value: new THREE.Vector3(...n) }, uM: { value: new THREE.Vector3(...m) }, uNt: { value: new THREE.Vector2(...nt) }, uMt: { value: new THREE.Vector2(...mt) }, uDt: { value: 1 / 60 }, uTime: { value: 0 }, uAt: { value: new THREE.Vector3() }, uWas: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector3() }, tNoise: { value: null },
      uCar: { value: new THREE.Matrix4() }, uLow: { value: [new THREE.Vector3(), new THREE.Vector3()] }, uTop: { value: [new THREE.Vector3(), new THREE.Vector3()] }, uGo: { value: new THREE.Vector3() }, uTurn: { value: new THREE.Vector3() }, uMid: { value: new THREE.Vector3() }, uWheels: { value: 0 }, uHub: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, uAxle: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) },
      uTyres: { value: 0 }, uFrom: { value: Array.from({ length: MOST }, () => new THREE.Vector4()) }, uTo: { value: Array.from({ length: MOST }, () => new THREE.Vector4()) }, uThrow: { value: Array.from({ length: MOST }, () => new THREE.Vector4()) },
      uSunB: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color(1, 1, 1) }, uSky: { value: new THREE.Color(1, 1, 1) }, uGround: { value: new THREE.Color(1, 1, 1) }, uWorld: { value: new THREE.Matrix4() }, uSunMap: { value: NONE }, uSunMat: { value: new THREE.Matrix4() }, uSunOn: { value: 0 } };
    this.S = S;
    const pass = (frag, own = {}, defines = {}) => { const mesh = new THREE.Mesh(TRI, new THREE.ShaderMaterial({ uniforms: { ...S, ...Object.fromEntries(Object.entries(own).map(([k, v]) => [k, v && typeof v === 'object' && 'value' in v ? v : { value: v }])) }, defines, vertexShader: VERT, fragmentShader: frag, depthTest: false, depthWrite: false, toneMapped: false })); mesh.frustumCulled = false; return mesh; };
    const rt = (w, h, format, type = THREE.HalfFloatType, filter = THREE.LinearFilter) => new THREE.WebGLRenderTarget(w, h, { type, format, depthBuffer: false, minFilter: filter, magFilter: filter, generateMipmaps: false });
    const nw = n[0] * nt[0], nh = n[2] * nt[1], mw = m[0] * mt[0], mh = m[2] * mt[1];
    this.air = [0, 1].map(() => rt(nw, nh, THREE.RGBAFormat)); this.spinRT = rt(nw, nh, THREE.RGBAFormat); this.squeezeRT = rt(nw, nh, THREE.RedFormat, THREE.FloatType, THREE.NearestFilter); this.pressRT = [0, 1].map(() => rt(nw, nh, THREE.RedFormat, THREE.FloatType, THREE.NearestFilter));
    this.smoke = Array.from({ length: G.back ? 4 : 2 }, () => rt(mw, mh, THREE.RGFormat)); this.lightRT = rt(nw, nh, THREE.RGFormat); this.look = null;
    this.P = { spin: pass(SPIN, { tAir: null }), move: pass(MOVE, { tAir: null, tSpin: null, tSmoke: null }), squeeze: pass(SQUEEZE, { tAir: null }), press: pass(PRESS, { tPress: null, tSqueeze: null }), hold: pass(HOLD, { tAir: null, tPress: null }), carry: pass(CARRY, { tAir: null, tSpin: null, tSmoke: null, uWay: -1 }), light: pass(LIGHT, { tSmoke: null }),
      ...(G.back ? { there: pass(CARRY, { tAir: null, tSpin: null, tSmoke: null, uWay: -1 }, { GONE_BACK: 1 }), backs: pass(CARRY, { tAir: null, tSpin: null, tSmoke: null, uWay: 1 }, { GONE_BACK: 1 }), mend: pass(CARRY, { tAir: null, tSpin: null, tSmoke: null, tThere: null, tBack: null, uWay: -1 }, { MEND: 1 }) } : {}),
      see: pass(LOOK, { tSmoke: null, tLight: null, tDepth: null, uDepth: new THREE.Vector3(), uInvP: new THREE.Vector2(), uTexel: new THREE.Vector2(), uFromCam: new THREE.Matrix4() }, { STEPS: G.steps }) };
    this.left = 0; this.at = null;
  }

  get RTs() { return [...(this.air || []), this.spinRT, this.squeezeRT, ...(this.pressRT || []), ...(this.smoke || []), this.lightRT, this.look].filter(Boolean); }

  /** Whether there is any smoke in the box to be worked out and drawn. */
  get on() { return this.left > 0; }

  /** A tyre smoking this step: key; p: where its tread leaves the road; go: the way it throws it (m/s, world); k: how much (0 to 1); wide: its tread, m. */
  tyre(key, p, go, k, wide = 0.24) { if (this.tyres.length < MOST) this.tyres.push({ key, x: p.x, y: p.y, z: p.z, gx: go.x, gy: go.y, gz: go.z, k, wide }); }

  /**
   * On by dt s. car: { pos, vel, up (vectors), turn (rad/s, world), matrix (its model's), box ([low, top] of its shape in its own frame), ground (the road's height under it),
   * wheels: [{ x, y, z, r, ax, ay, az, w }] }; wind {x, z}; light: { dir, sun, sky, ground, shade } (render/Effects.js uniforms).
   */
  step(dt, car, wind, light) {
    const T = this.tyres.splice(0), S = this.S; if (T.length) { if (this.left <= 0) this.empty(); this.left = LASTS; } else if ((this.left -= dt) <= 0) { this.left = 0; this.at = null; this.seen = null; return; }
    if (!(dt > 0) || !car) return; dt = Math.min(dt, 1 / 24); this.time = (this.time + dt) % 512;
    const side = BOX[0] / this.n[0], [x, z] = boxAt(car.pos, car.vel, side), F = this.floor ||= { a: 0, b: 0, y: car.ground }, k = 1 - Math.exp(-dt * 7);
    // the road's lie, eased: how it rises along x and along z
    F.a += (-car.up.x / Math.max(car.up.y, 0.4) - F.a) * k; F.b += (-car.up.z / Math.max(car.up.y, 0.4) - F.b) * k; F.y = car.ground; const cx = x + BOX[0] / 2, cz = z + BOX[2] / 2, y = F.y - 0.03 + F.a * (cx - car.pos.x) + F.b * (cz - car.pos.z);
    // (from the world to the box: its corner taken off, and the road's rise)
    _m.set(1, 0, 0, -x, -F.a, 1, -F.b, -y + F.a * cx + F.b * cz, 0, 0, 1, -z, 0, 0, 0, 1); (this.toBox ||= new THREE.Matrix4()).copy(_m); S.uWorld.value.copy(_m).invert();
    S.uWas.value.set(this.at ? x - this.at[0] : 0, 0, this.at ? z - this.at[1] : 0); if (Math.abs(S.uWas.value.x) > 4 || Math.abs(S.uWas.value.z) > 4) { S.uWas.value.set(0, 0, 0); this.empty(); this.seen = null; }
    this.at = [x, z]; S.uDt.value = dt; S.uTime.value = this.time; S.uAt.value.set(x % 64, 0, z % 64);
    const turn = (v, X, Y, Z) => v.set(X, Y - F.a * X - F.b * Z, Z);
    turn(S.uWind.value, wind?.x || 0, 0, wind?.z || 0); turn(S.uGo.value, car.vel.x, car.vel.y, car.vel.z); S.uTurn.value.set(car.turn?.x || 0, car.turn?.y || 0, car.turn?.z || 0); S.uMid.value.copy(car.pos).applyMatrix4(_m);
    S.uCar.value.copy(car.matrix).invert().multiply(S.uWorld.value); const [lo, hi] = car.box, H = hi.y - lo.y, D = hi.z - lo.z, W = hi.x - lo.x, mid = (lo.x + hi.x) / 2;
    S.uLow.value[0].set(lo.x + 0.06 * W, lo.y + 0.13 * H, lo.z + 0.03 * D); S.uTop.value[0].set(hi.x - 0.06 * W, lo.y + 0.62 * H, hi.z - 0.03 * D); S.uLow.value[1].set(mid - 0.38 * W, lo.y + 0.5 * H, lo.z + 0.16 * D); S.uTop.value[1].set(mid + 0.38 * W, hi.y - 0.02 * H, lo.z + 0.66 * D);
    S.uWheels.value = Math.min(4, car.wheels.length); car.wheels.slice(0, 4).forEach((w, i) => { _a.set(w.x, w.y, w.z).applyMatrix4(_m); S.uHub.value[i].set(_a.x, _a.y, _a.z, w.r); S.uAxle.value[i].set(w.ax, w.ay, w.az, w.w); });
    // each tyre from where it was at the last step (a line of smoke, not a row of blobs)
    const seen = new Map(); S.uTyres.value = T.length; T.forEach((t, i) => {
      const was = this.seen?.get(t.key) || t, near = Math.hypot(was.x - t.x, was.z - t.z) < 2.5 ? was : t; _a.set(near.x, near.y, near.z).applyMatrix4(_m); _b.set(t.x, t.y, t.z).applyMatrix4(_m);
      S.uFrom.value[i].set(_a.x, _a.y, _a.z, t.k); S.uTo.value[i].set(_b.x, _b.y, _b.z, 0.09 + t.wide * 0.42); turn(_a, t.gx, t.gy, t.gz); S.uThrow.value[i].set(_a.x, _a.y, _a.z, 0); seen.set(t.key, t); }); this.seen = seen;
    if (light) { turn(S.uSunB.value, light.dir.x, light.dir.y, light.dir.z).normalize(); S.uSunC.value.copy(light.sun); S.uSky.value.copy(light.sky); S.uGround.value.copy(light.ground); S.tNoise.value = light.noise; S.uSunMap.value = light.shade?.map ?? NONE; S.uSunOn.value = light.shade?.on ? 1 : 0; if (light.shade?.mat) S.uSunMat.value.copy(light.shade.mat); }
    this.work();
  }

  /** The passes of one step. */
  work() {
    const P = this.P, gl = this.gl, was = gl.getRenderTarget(), auto = gl.autoClear; gl.autoClear = false; const into = (mesh, rt, own) => { const U = mesh.material.uniforms; for (const k in own) U[k].value = own[k].texture ?? own[k]; gl.setRenderTarget(rt); gl.render(mesh, ORTHO); };
    let [a, b] = this.air; const D = this.smoke; into(P.spin, this.spinRT, { tAir: a }); into(P.move, b, { tAir: a, tSpin: this.spinRT, tSmoke: D[0] }); into(P.squeeze, this.squeezeRT, { tAir: b });
    let [p, q] = this.pressRT; for (let i = 0; i < this.G.rounds; i++) { into(P.press, q, { tPress: p, tSqueeze: this.squeezeRT }); [p, q] = [q, p]; } this.pressRT = [p, q];
    into(P.hold, a, { tAir: b, tPress: p }); into(P.spin, this.spinRT, { tAir: a });
    if (this.G.back) { into(P.there, D[1], { tAir: a, tSpin: this.spinRT, tSmoke: D[0] }); into(P.backs, D[2], { tAir: a, tSpin: this.spinRT, tSmoke: D[1] }); into(P.mend, D[3], { tAir: a, tSpin: this.spinRT, tSmoke: D[0], tThere: D[1], tBack: D[2] }); [D[0], D[3]] = [D[3], D[0]]; }
    else { into(P.carry, D[1], { tAir: a, tSpin: this.spinRT, tSmoke: D[0] }); [D[0], D[1]] = [D[1], D[0]]; }
    into(P.light, this.lightRT, { tSmoke: D[0] }); gl.setRenderTarget(was); gl.autoClear = auto;
  }

  /** No smoke in it and its air at rest. */
  empty() { const gl = this.gl, was = gl.getRenderTarget(), c = new THREE.Color(), a = gl.getClearAlpha(); gl.getClearColor(c); gl.setClearColor(0x000000, 0); for (const t of [...this.air, ...this.pressRT, ...this.smoke, this.spinRT]) { gl.setRenderTarget(t); gl.clear(true, false, false); } gl.setRenderTarget(was); gl.setClearColor(c, a); }

  /** What there is of it before what the picture shows (depth: its depth's texture, size: its pixels), as a texture; null: none. */
  draw(camera, depth, size) {
    if (!this.on || !this.toBox) return null; const gl = this.gl, U = this.P.see.material.uniforms, e = camera.projectionMatrix.elements, w = Math.max(1, size.x >> 1), h = Math.max(1, size.y >> 1);
    this.look ||= new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.look.setSize(w, h);
    U.tSmoke.value = this.smoke[0].texture; U.tLight.value = this.lightRT.texture; U.tDepth.value = depth; depthTerms(gl, camera, U.uDepth.value); U.uInvP.value.set(1 / e[0], 1 / e[5]); U.uTexel.value.set(1 / size.x, 1 / size.y); U.uFromCam.value.multiplyMatrices(this.toBox, _n.copy(camera.matrixWorld));
    gl.setRenderTarget(this.look); gl.render(this.P.see, ORTHO); return this.look.texture;
  }

  /** The passes' shaders, to be compiled ahead: [mesh, the target it is for]. */
  get shaders() { const P = this.P, D = this.smoke[0]; return [[P.spin, this.spinRT], [P.move, this.air[0]], [P.squeeze, this.squeezeRT], [P.press, this.pressRT[0]], [P.hold, this.air[0]], [P.light, this.lightRT], ...(this.G.back ? [[P.there, D], [P.backs, D], [P.mend, D]] : [[P.carry, D]]), [P.see, this.air[0]]]; }

  dispose() { for (const t of this.RTs) t.dispose(); for (const m of Object.values(this.P || {})) m.material.dispose(); this.air = this.smoke = this.pressRT = this.P = null; this.spinRT = this.squeezeRT = this.lightRT = this.look = null; this.quality = null; this.left = 0; }
}
