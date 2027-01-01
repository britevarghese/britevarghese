// Truck models, built from code (no model files). The body is merged into one mesh per material; the axles, wheels,
// leaf springs, shocks, propshafts and steering wheel are separate so they can follow the physics.
//
// Everything is laid out in the design frame of physics/trucks.js (origin on the ground mid-wheelbase at stock
// height, +x left, +z forward). The body and everything bolted to the frame rises by the build's lift and tyre growth
// (spec.raise); the axles sit where the physics puts them. So a lift shows as longer springs and shocks and a gap over
// the tyres, bigger tyres fill the arches, and the rest of the build is on the truck: the tread pattern, beadlocks,
// snorkel, light bar, roof rack, rock sliders, skid plates, the winch and its rope, a hood scoop on the big-block.

import { stickerSheet, STICKER_GLSL } from './Stickers.js';
import * as THREE from 'three';
import { PART_MOUNTS } from './partMounts.js';
import { lampLens } from './Lamps.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Undercarriage } from './Undercarriage.js';
import { beamPath } from '../physics/Suspension.js';
import { lighterAway, triangles } from './Lighter.js';
import { idle } from '../core/Idle.js';
import { geckoBody, trekkerBody, shepherdBody, droverBody, bruiserBody, rhinoBody, coupeBody, u8Body, cabin } from './TruckBodies.js';
import { truckAsset, holdAsset, dropAsset, onAssetGone } from './TruckAssets.js';
import { Driver } from './Driver.js';
import { HandTurn, WHEEL_LOCK } from './Hands.js';
import { Person } from './Person.js';
import { readLook, marked, WEAR_K } from '../game/Stickers.js';
import { driverAssets } from './DriverAssets.js';
import { Passenger } from './Passenger.js';
import { buildCockpit, cabinWheel, cabinColumn } from './Cockpit.js';
import { OWN_SEATS } from './Seats.js';
import { Gauges } from './Dials.js';
import { dropOwnPlates, makePlates } from './Plates.js';
import { HIP_AHEAD } from '../physics/trucks.js';
import { Mirror, Mirrors } from './Mirrors.js';
import { WEATHER_UNIFORMS } from './Weather.js';

const GRAV = 9.81;
/** How round the mirrors' glass is bowed (its radius, m): a door mirror's, and a little the one inside, wide enough to see who follows. */
const DOOR_BOW = 1.6, INNER_BOW = 4;
const IN = 0.0254;

// ---------------------------------------------------------------- geometry helpers
/** A box with rounded edges: w (x) by h (y) by d (z), edge bevel r, rounded corners cr in the x-y outline. */
export function rbox(w, h, d, r = 0.03, cr = 0) {
  r = Math.max(0.001, Math.min(r, w / 2 - 0.002, h / 2 - 0.002, d / 2 - 0.002));
  const iw = w - 2 * r, ih = h - 2 * r;
  const c = Math.max(0, Math.min(cr, iw / 2 - 0.001, ih / 2 - 0.001));
  const s = new THREE.Shape();
  const x0 = -iw / 2, y0 = -ih / 2, x1 = iw / 2, y1 = ih / 2;
  s.moveTo(x0 + c, y0);
  s.lineTo(x1 - c, y0); if (c) s.quadraticCurveTo(x1, y0, x1, y0 + c);
  s.lineTo(x1, y1 - c); if (c) s.quadraticCurveTo(x1, y1, x1 - c, y1);
  s.lineTo(x0 + c, y1); if (c) s.quadraticCurveTo(x0, y1, x0, y1 - c);
  s.lineTo(x0, y0 + c); if (c) s.quadraticCurveTo(x0, y0, x0 + c, y0);
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, d - 2 * r), bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 2, curveSegments: 3 });
  g.translate(0, 0, -(d - 2 * r) / 2);
  return g;
}

/** A side silhouette (a Shape drawn in z, y of the design frame) extruded across x, halfW each side of x = 0. */
export function slab(shape, halfW, bevel = 0.02, curveSegments = 10) {
  const depth = Math.max(0.002, 2 * (halfW - bevel));
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments });
  g.translate(0, 0, -depth / 2);
  g.rotateY(-Math.PI / 2);                     // (z, y, x) -> design frame
  return g;
}

/** An arch over a wheel at (zc, yc), radius r, cut into an outline being drawn along its bottom from rear to front. */
export function arch(s, zc, yc, r, yRear, yFront) {
  s.absarc(zc, yc, r, Math.PI - Math.asin(Math.min(1, (yRear - yc) / r)), Math.asin(Math.min(1, (yFront - yc) / r)), true);
}

function clean(g) {
  const n = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k);
  return n;
}

const _m4 = new THREE.Matrix4(), _q4 = new THREE.Quaternion(), _e4 = new THREE.Euler(), _s4 = new THREE.Vector3(1, 1, 1), _p4 = new THREE.Vector3();

/** The shadow a model body's own parts cast, joined (shadowProxy), by which parts they are. */
const SHADOW_BODIES = new Map();
// (lighter copies of a shape, for those seen from a way off: the shape -> { mid, far }; detail)
const ASKED = new WeakMap(), LIGHT = new WeakMap(), MID = 0.025, FAR = 0.07, SHADE = 0.03;     // m: a pixel's width some 25 m and 70 m off, and the finest a shadow shows
const IDENTITY = new THREE.Matrix4();
/**
 * A shape's points alone, with an index whether it had one or not, to be joined with others. (One without counted 0, 1,
 * 2... into a typed array: spread into a list and converted, as many numbers as the part has points, it was most of the
 * time a truck's model took to build, each load on or off.)
 */
function shadowShape(g) {
  const q = new THREE.BufferGeometry(), n = g.attributes.position.count;
  q.setAttribute('position', g.attributes.position.clone());
  let ix = g.index?.clone();
  if (!ix) { const a = n > 65535 ? new Uint32Array(n) : new Uint16Array(n); for (let i = 0; i < n; i++) a[i] = i; ix = new THREE.BufferAttribute(a, 1); }
  q.setIndex(ix);
  return q;
}

export class PartList {
  constructor() { this.byMat = new Map(); }
  /** geometry g placed at p = [x, y, z] with rotation rot = [rx, ry, rz]; mirror: also at -x (rotation mirrored). */
  add(mat, g, p = [0, 0, 0], rot = null, mirror = false) {
    const put = (x, flip) => {
      const gg = g.clone();
      _e4.set(...(rot || [0, 0, 0]));
      if (flip && rot) _e4.set(rot[0], -rot[1], -rot[2]);
      _q4.setFromEuler(_e4);
      _m4.compose(_p4.set(x, p[1], p[2]), _q4, _s4);
      gg.applyMatrix4(_m4);
      if (!this.byMat.has(mat)) this.byMat.set(mat, []);
      this.byMat.get(mat).push(clean(gg));
    };
    put(p[0], false);
    if (mirror) put(-p[0], true);
    g.dispose();
  }
  box(mat, size, p, opt = {}) { this.add(mat, opt.r === 0 ? new THREE.BoxGeometry(...size) : rbox(size[0], size[1], size[2], opt.r ?? 0.02, opt.cr ?? 0), p, opt.rot, opt.mirror); }
  cyl(mat, rt, rb, len, p, opt = {}) {
    const g = new THREE.CylinderGeometry(rt, rb, len, opt.seg || 12, 1, !!opt.open);
    if (opt.axis === 'x') g.rotateZ(Math.PI / 2); else if (opt.axis === 'z') g.rotateX(Math.PI / 2);
    this.add(mat, g, p, opt.rot, opt.mirror);
  }
  /** A round tube from a to b (design points). */
  tube(mat, a, b, r, opt = {}) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), len = A.distanceTo(B);
    const g = new THREE.CylinderGeometry(r, r, len, opt.seg || 10, 1, !!opt.open);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
    const c = A.add(B).multiplyScalar(0.5);
    this.add(mat, g, [c.x, c.y, c.z], null, opt.mirror);
  }
  /** A tube along a polyline (bent tube: roll bars, sliders, rack rails). */
  path(mat, pts, r, opt = {}) { for (let i = 1; i < pts.length; i++) this.tube(mat, pts[i - 1], pts[i], r, opt); }
  build(group, shadows = true) {
    for (const [mat, list] of this.byMat) {
      const m = new THREE.Mesh(mergeGeometries(list), mat);
      m.castShadow = shadows && !mat.transparent; m.receiveShadow = !mat.transparent;
      group.add(m);
    }
  }
}

// ---------------------------------------------------------------- materials
/** The colour of the mud the tyres throw up the bodywork (linear RGB; a map sets its own: Kerala's is red). */
export const MUD_TINT_BASE = [0.085, 0.06, 0.04];
export const MUD_TINT = new THREE.Color(...MUD_TINT_BASE);
/** The colour of the dust that settles on a truck driving dry ground (linear RGB; a map sets its own: its earth's). */
export const DUST_TINT_BASE = [0.3, 0.22, 0.14];
export const DUST_TINT = new THREE.Color(...DUST_TINT_BASE);

/**
 * How much of a paint is metal flake: most cars' colours are, under the lacquer, and shade from bright where they face the light to deep where they turn away. White and the palest greys are solid, and
 * so is near black.
 */
const _paint = new THREE.Color();
export function metalOf(hex) { const c = _paint.set(hex), hi = Math.max(c.r, c.g, c.b), lo = Math.min(c.r, c.g, c.b); return 0.5 * THREE.MathUtils.smoothstep(hi, 0.02, 0.09) * (1 - THREE.MathUtils.smoothstep(lo, 0.42, 0.62)); }

function paintMaterial(hex, uniforms) {
  // metal flake (metalOf) or solid enamel under a clear coat: the sky and the trees slide across it
  const mat = new THREE.MeshPhysicalMaterial({ color: hex, metalness: metalOf(hex), roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.05 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uDirt = uniforms.uDirt;
    sh.uniforms.uDirtWet = uniforms.uDirtWet; sh.uniforms.uWorn = uniforms.uWorn || { value: 0 };
    sh.uniforms.uMudTint = { value: MUD_TINT };
    sh.uniforms.uArch = uniforms.uArch;
    sh.uniforms.uSeat = uniforms.uSeat;
    sh.uniforms.uCabin = uniforms.uCabin; sh.uniforms.uCabinTo = uniforms.uCabinTo;
    sh.uniforms.uDust = uniforms.uDust;
    sh.uniforms.uDustTint = { value: DUST_TINT };
    for (const k of ['uRain', 'uRainT', 'uWet', 'uFine']) sh.uniforms[k] = WEATHER_UNIFORMS[k];
    if (uniforms.uLivery) { sh.uniforms.uLivery = uniforms.uLivery; sh.uniforms.uLiveryBox = uniforms.uLiveryBox; }
    for (const k of ['uStick', 'uStickAt', 'uStickW']) sh.uniforms[k] = uniforms[k];
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLocal;\nvarying vec3 vLocalN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal = position;\nvLocalN = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vLocal;
uniform float uWorn;       // how old its paint is: faded, chipped, rusting from its edges and its foot up (game/Stickers.js WEAR)
float gRust = 0.0, gBare = 0.0;
uniform float uDirt;
uniform float uDirtWet;
uniform vec3 uMudTint;
uniform vec4 uArch[6];
uniform float uSeat;
uniform vec4 uCabin;       // the cabin: how far out its sides are (0: none known), its floor, its back and front
uniform vec3 uCabinTo;     // (its middle, at the driver's eyes)
varying vec3 vLocalN;
uniform float uDust;
uniform vec3 uDustTint;
#ifdef POLICE
uniform sampler2D uLivery;
uniform vec4 uLiveryBox;   // half its length, the foot and the top of its words, where its driver sits
#endif
${STICKER_GLSL}
float gMud = 0.0;
float gDust = 0.0;
float gLined = 0.0;
float gCake = 0.0;    // how thick what lies on the paint stands (m), for its relief
uniform float uRain, uRainT, uWet, uFine;
float dh(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float dn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(dh(i), dh(i + vec3(1,0,0)), f.x), mix(dh(i + vec3(0,1,0)), dh(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(dh(i + vec3(0,0,1)), dh(i + vec3(1,0,1)), f.x), mix(dh(i + vec3(0,1,1)), dh(i + vec3(1,1,1)), f.x), f.y), f.z); }
// rain on waxed paint: beads, each a small dome, over what lies level (P: m across the panel), and on what stands, others that hang, fill and run down
// it in a wandering line with a wet trail behind. xy: how the water's skin leans there; z: how much of it is water
vec3 beads(vec2 P, float size, float share) {
  vec2 g = P / size, i = floor(g); vec3 o = vec3(0.0);
  for (int k = 0; k < 9; k++) { vec2 c = i + vec2(float(k % 3) - 1.0, float(k / 3) - 1.0); float a = dh(vec3(c, 1.0)); if (a > share) continue;
    float r = 0.16 + 0.3 * dh(vec3(c, 5.0)) * dh(vec3(c, 9.0)) + 0.06; vec2 d = (g - c - 0.25 - 0.5 * vec2(dh(vec3(c, 2.0)), dh(vec3(c, 3.0)))) / r; float q = dot(d, d); if (q < 1.0) o = vec3(d * (0.35 + 0.65 * q), 1.0 - q * q * q); }
  return o;
}
vec3 runs(vec2 P, float t) {
  float w = 0.034, c = floor(P.x / w), a = dh(vec3(c, 7.0, 1.0)), pace = 0.03 + 0.11 * a, len = 0.35 + 0.5 * dh(vec3(c, 8.0, 1.0)), y = P.y + t * pace + a * 9.0, n = floor(y / len), at = fract(y / len) * len;
  if (dh(vec3(c, n, 4.0)) > 0.35 + 0.5 * uRain) return vec3(0.0);
  float x = (P.x / w - c - 0.5) * w - (dn(vec3(P.y * 26.0, c, 3.0)) - 0.5) * 0.014, r = 0.0024 + 0.0016 * a; vec2 d = vec2(x, at - r * 1.6) / vec2(r, r * 1.5); float q = dot(d, d); if (q < 1.0) return vec3(d * (0.35 + 0.65 * q), 1.0 - q * q);
  float e = x / (r * 0.55), up = smoothstep(0.24, 0.0, at) * step(r, at); return abs(e) < 1.0 ? vec3(e * 0.45 * up, 0.0, up * (1.0 - e * e)) : vec3(0.0);
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
#ifdef POLICE
  // a patrol car's paint (render/Livery.js): its sides from the sheet, whichever side read from nose to tail or back; its bonnet and
  // boot dark, its roof white
  { float s = vLocalN.x > 0.0 ? 0.5 - vLocal.z / (2.0 * uLiveryBox.x) : 0.5 + vLocal.z / (2.0 * uLiveryBox.x); vec2 u = vec2(clamp(s, 0.002, 0.998), clamp((vLocal.y - uLiveryBox.y) / (uLiveryBox.z - uLiveryBox.y), 0.01, 0.99));
    vec3 c = texture2D(uLivery, u).rgb, topC = vLocal.z > uLiveryBox.w + 0.75 || vLocal.z < uLiveryBox.w - 1.35 ? vec3(0.005, 0.016, 0.068) : vec3(0.85, 0.88, 0.9);
    diffuseColor.rgb = mix(topC, c, smoothstep(0.35, 0.6, abs(vLocalN.x))); }
#endif
#ifdef STICKERS
  { vec4 s = sticker(); gStick = s.a; diffuseColor.rgb = diffuseColor.rgb * (1.0 - s.a) + s.rgb; }   // (what it wears: render/Stickers.js)
#endif
if (uWorn > 0.0) {
  // (its edges, where the surface turns within a hand's breadth, go first, and what is low; then from there over the panels: a ring of bare primer,
  // and rust in the middle of it. What is stuck on goes with the paint under it)
  float px = max(length(fwidth(vLocal)), 1e-5), turn = clamp(length(fwidth(vLocalN)) / px * 0.03, 0.0, 1.0), fineW = 1.0 - smoothstep(0.006, 0.02, px);
  float big = dn(vLocal * 2.3 + 11.0), mid = dn(vLocal * 8.5 + 3.0), fin = dn(vLocal * 31.0), tiny = mix(0.5, dn(vLocal * 97.0), fineW), foot = 1.0 - smoothstep(0.4, 1.05, vLocal.y);
  float at = big * 0.4 + mid * 0.31 + fin * 0.19 + tiny * 0.1 + 0.13 * foot + 0.13 * turn, th = mix(0.93, 0.665, uWorn);
  gRust = smoothstep(th, th + 0.035, at); gBare = smoothstep(th - 0.04, th - 0.022, at) * (1.0 - gRust);
  // faded by the sun, most on what looks up; and a brown wash down from the rust, in runs
  float l = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15)), sunny = 0.45 + 0.55 * smoothstep(0.1, 0.8, vLocalN.y); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(l * 0.9 + 0.045), 0.3 * uWorn * sunny * (0.5 + big));
  float wash = smoothstep(0.48, 0.8, dn(vec3(vLocal.x * 24.0, vLocal.y * 1.5, vLocal.z * 24.0))) * smoothstep(th - 0.2, th, at + 0.05) * uWorn; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.66, 0.44, 0.28) + vec3(0.02, 0.008, 0.002), wash * 0.75);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.285, 0.265) * (0.8 + 0.35 * fin), gBare * 0.85);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.115, 0.036, 0.012), vec3(0.34, 0.135, 0.04), smoothstep(0.25, 0.75, fin)) * (0.55 + 0.9 * tiny), gRust);
}
{
  // mud thrown up by the tyres: in a fan round each wheel arch, longest behind it, and thick along the sills and low
  // at the ends; in splashes with crisp edges (it is mud, not a shadow), running down where it is wet; above it,
  // spattered drops flung higher (gone where they are finer than a pixel)
  float lowness = 1.0 - smoothstep(0.5, 1.35, vLocal.y);
  float fan = 0.0;
  for (int i = 0; i < 6; i++) {
    vec2 d = vec2(vLocal.z - uArch[i].y, vLocal.y - uArch[i].x);
    d.x *= d.x < 0.0 ? 0.55 : 1.0;
    fan = max(fan, 1.0 - smoothstep(uArch[i].z * 0.95, uArch[i].z * 2.5, length(d)));
  }
  vec3 q = vLocal + 0.09 * vec3(dn(vLocal * 4.0), dn(vLocal * 4.0 + 7.0), dn(vLocal * 4.0 + 13.0));
  float splash = dn(q * 9.0) * 0.55 + dn(q * 26.0) * 0.3 + dn(q * 71.0) * 0.15;
  // (snow, where that is what the tyres throw: a white crust, its edge crumbled as fine as can be seen; it packs on whatever looks back, where the wake
  // drops it, and lies on ledges)
  float snowy = smoothstep(0.3, 0.5, min(uMudTint.r, min(uMudTint.g, uMudTint.b))), near_ = 1.0 - smoothstep(0.002, 0.007, length(fwidth(vLocal)));
  if (snowy > 0.0) splash = mix(splash, splash * 0.8 + 0.2 * mix(0.5, dn(q * 190.0) * 0.6 + dn(q * 420.0) * 0.4, near_), snowy);
  float runs = dn(vec3(vLocal.x * 38.0, vLocal.y * 2.5, vLocal.z * 38.0));
  // (and where its edge runs wanders up and down along the truck, not a tide line)
  float big = dn(vLocal * 1.7 + 5.0);
  float raw = uDirt * (1.0 * lowness + 1.15 * fan) - (1.0 - splash) * 0.8 + (big - 0.5) * 0.5 + (runs - 0.5) * 0.3 * uDirtWet * (1.0 - snowy)
    + snowy * min(uDirt * 1.6, 1.0) * (0.34 * smoothstep(0.35, 0.9, -vLocalN.z) * (1.0 - smoothstep(0.7, 1.25, vLocal.y)) + 0.3 * smoothstep(0.6, 0.9, vLocalN.y) * (1.0 - smoothstep(0.75, 1.0, vLocal.y)));
  // (none at all on a clean car: where the noises all peaked it was over nothing by itself, flecks of mud on a washed bonnet)
  float m = smoothstep(0.0, 0.1, raw) * smoothstep(0.0, 0.03, uDirt);
  float sp = dn(vLocal * 48.0 + 3.1) * 0.65 + dn(vLocal * 131.0) * 0.35;
  float fine = 1.0 - smoothstep(0.004, 0.012, length(fwidth(vLocal)));
  float drops = smoothstep(0.71, 0.77, sp) * clamp(uDirt * (2.4 + 1.5 * fan) * (1.0 - smoothstep(0.8, 1.9, vLocal.y)) - 0.25, 0.0, 1.0) * fine;
  m = max(m, drops * 0.85);
  // (from the driver's seat: none on the cab's own panels round him, painted as the body is)
  m *= 1.0 - uSeat * (1.0 - smoothstep(1.0, 1.25, length(vViewPosition)));
  // fresh mud is wet, dark and shining; as it dries it goes pale and dull, paler in patches and where it is thin
  vec3 mudC = mix(uMudTint * (1.3 + 0.35 * splash - 0.3 * smoothstep(0.1, 0.5, raw)), uMudTint * (0.72 + 0.2 * splash), uDirtWet);
  mudC = mix(mudC, uMudTint * (0.86 + 0.2 * splash + 0.1 * smoothstep(0.02, 0.4, raw)), snowy);
  gCake = m * (0.35 + 0.65 * smoothstep(0.0, 0.35, raw)) * (0.004 + 0.008 * splash) * mix(0.45, 1.0, snowy);
  // dust, under the mud: a film of what the tyres raise on dry ground settled over the paint, the paint showing
  // through it; thicker low down, round the wheel arches and on the back (the wake sucks it in behind the truck), in
  // drifts and streaks, and paler than the earth it rose from
  float back = smoothstep(0.2, 0.8, -vLocalN.z);
  gDust = clamp(uDust * (0.2 + 0.45 * (1.0 - smoothstep(0.5, 1.7, vLocal.y)) + 0.3 * fan + 0.5 * back) * (0.6 + 0.8 * dn(vec3(vLocal.x * 6.0, vLocal.y * 15.0, vLocal.z * 6.0))), 0.0, 0.75);
  gDust *= 1.0 - uSeat * (1.0 - smoothstep(1.0, 1.25, length(vViewPosition)));
  vec3 dustC = uDustTint * (1.25 + 0.2 * splash);
  dustC = mix(dustC, vec3(dot(dustC, vec3(0.3, 0.55, 0.15))) * 1.3, 0.35);
  diffuseColor.rgb = mix(diffuseColor.rgb, dustC, gDust * 0.75);
  diffuseColor.rgb = mix(diffuseColor.rgb, mudC, m * 0.95);
  // a panel that faces into the cabin (a pillar's inside, the roof's, a window's frame) is lined, not painted: seen
  // through the windows and from the seats, a car's inside was the colour of its outside
  if (uCabin.x > 0.0 && abs(vLocal.x) < uCabin.x && vLocal.y > uCabin.y && vLocal.z > uCabin.z && vLocal.z < uCabin.w) {
    // (which way it faces from its own surface, toward whoever sees it: some models' inner skins carry their outer's normals)
    vec3 to = (vec3(0.0, uCabinTo.y, uCabinTo.z) - vLocal) * vec3(1.0, 1.0, 0.6), nl = cross(dFdx(vLocal), dFdy(vLocal));
    gLined = smoothstep(0.02, 0.22, dot(normalize(nl), normalize(to)));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.036, 0.037, 0.04), gLined); m = max(m, gLined); gDust *= 1.0 - gLined;
  }
  gMud = m;
}`)
      // mud and dust dull the shine (wet mud shines a little itself)
      // (and it stands off the paint: lit as something laid on it)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n#ifdef STICKERS\nmetalnessFactor *= 1.0 - gStick;\n#endif')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if (gCake > 0.0 || gMud > 0.0) {
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1), k = 1.0 - smoothstep(0.004, 0.02, length(sx) + length(sy));
  if (k > 0.0) { vec3 g = sign(det) * (dFdx(gCake) * r1 + dFdy(gCake) * r2) * k; normal = normalize(abs(det) * normal - g); }
}`)
      .replace('#include <clearcoat_normal_fragment_maps>', `#include <clearcoat_normal_fragment_maps>
float gDrop = 0.0;
{ float wetP = uFine * max(uRain, smoothstep(0.35, 0.9, uWet)), px = length(fwidth(vLocal)), bare = 1.0 - max(gMud, gLined), seen = (1.0 - smoothstep(0.004, 0.0105, px)) * bare, seenR = (1.0 - smoothstep(0.007, 0.018, px)) * bare;
  if (wetP > 0.02 && seenR > 0.0) {
    // (from the truck's own frame to the camera's: the one turn that takes the surface here from the one to the other)
    vec3 lx = dFdx(vLocal), ly = dFdy(vLocal), vx = dFdx(-vViewPosition), vy = dFdy(-vViewPosition), nl = normalize(cross(lx, ly)), nv = normalize(cross(vx, vy)); lx = normalize(lx); vx = normalize(vx);
    mat3 V = mat3(vx, cross(nv, vx), nv), L = mat3(lx, cross(nl, lx), nl); float flat_ = smoothstep(0.35, 0.65, abs(nl.y)); vec3 lean = vec3(0.0), b;
    if (flat_ > 0.0) { b = beads(vLocal.xz, 0.0125, 0.3 + 0.55 * wetP) ; vec3 s = beads(vLocal.xz + 3.7, 0.0052, 0.6 * wetP); if (b.z <= 0.0) b = vec3(s.xy, s.z * 0.8); lean += vec3(b.x, 0.0, b.y) * flat_ * seen; gDrop = b.z * flat_ * seen; }
    if (flat_ < 1.0) { bool side = abs(nl.x) > abs(nl.z); vec2 P = vec2(side ? vLocal.z : vLocal.x, vLocal.y); b = runs(P, uRainT) * seenR; if (b.z <= 0.0) { b = beads(P + 1.3, 0.0085, 0.42 * wetP) * seen; b.z *= 0.8; } lean += (side ? vec3(0.0, b.y, b.x) : vec3(b.x, b.y, 0.0)) * (1.0 - flat_); gDrop = max(gDrop, b.z * (1.0 - flat_)); }
    vec3 t = V * (transpose(L) * lean); clearcoatNormal = normalize(clearcoatNormal + t * 0.85); normal = normalize(normal + t * 0.3);
  }
}`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
material.clearcoatRoughness = mix(material.clearcoatRoughness, 0.03, gDrop); material.diffuseContribution *= 1.0 - 0.22 * gDrop;
material.clearcoat *= (1.0 - gMud * (1.0 - 0.35 * uDirtWet)) * (1.0 - 0.85 * gDust);
{ float off = max(gRust, gBare); material.clearcoat *= (1.0 - off) * (1.0 - 0.55 * uWorn); material.clearcoatRoughness = mix(material.clearcoatRoughness, 0.34, 0.8 * uWorn); material.roughness = mix(material.roughness, mix(0.62, 0.93, gRust), off); }
material.roughness = mix(mix(material.roughness, 0.8, gDust), mix(0.95, 0.42, uDirtWet), gMud);
// (what lies on it is no metal)
{ float over = max(max(gMud, max(gRust, gBare)), max(gDust * 0.8, gLined)); material.diffuseContribution = mix(material.diffuseContribution, diffuseColor.rgb, over); material.specularColorBlended = mix(material.specularColorBlended, vec3(0.04), over); }
// (close to, 'max': the flakes one by one, each a tiny mirror set its own way, that flashes as it finds the sun)
#if NUM_DIR_LIGHTS > 0
if (uFine > 0.5) { float px = length(fwidth(vLocal)), near = (1.0 - smoothstep(0.0011, 0.0032, px)) * (1.0 - max(gMud, gDust)) * metalness; if (near > 0.0) {
  vec3 c = floor(vLocal * 620.0); vec3 tilt = vec3(dh(c), dh(c + 7.3), dh(c + 13.9)) - 0.5; vec3 fn = normalize(normal + tilt * 0.9); float s = max(dot(reflect(-directionalLights[0].direction, fn), normalize(vViewPosition)), 0.0); totalEmissiveRadiance += directionalLights[0].color * diffuseColor.rgb * pow(s, 60.0) * near * 1.6 * step(0.55, dh(c + 3.1)); } }
#endif
// (lined inside: cloth and soft plastic, no lacquer on it)
material.clearcoat *= 1.0 - gLined; material.roughness = mix(material.roughness, 0.9, gLined);`);
  };
  return mat;
}

// the windscreen's wipers: a sweep there and back (s), and how far round they go from where they lie (rad)
const WIPE_T = 1.1, WIPE_A = 1.95;

/**
 * This truck's own glass, with the mud it picks up on it: on the side windows as on the paint below them
 * (paintMaterial: thick low down, drops flung higher), and on the back window a film of the dust and spray the truck's
 * wake sucks in behind it. The windscreen (screen) has its own (TruckModel.screenMud): flung over the bonnet, thick
 * low down and up its sides, drops and runs above, and two arcs of it kept clear by the wipers but for a smear, the
 * mud they push piling up at the ends of their sweep, and their blades seen sweeping from the cab. Seen from inside,
 * the mud is dark against the light and the clean glass all but clear.
 */
function glassMaterial(base, uniforms, screen) {
  const mat = base.clone();
  mat.userData = {};
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uDirt: uniforms.uDirt, uDirtWet: uniforms.uDirtWet, uMudTint: { value: MUD_TINT }, uDust: uniforms.uDust, uDustTint: { value: DUST_TINT }, uRain: WEATHER_UNIFORMS.uRain, uRainT: WEATHER_UNIFORMS.uRainT });
    if (screen) Object.assign(sh.uniforms, { uScr: uniforms.uScr, uWipe: uniforms.uWipe, uPane: uniforms.uPane });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vLocal;\nvarying vec3 vLocalN;${screen ? '\nvarying vec2 vScrUv;\nvarying float vCamZ;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvLocal = position;\nvLocalN = normal;${screen ? '\nvScrUv = uv;\nvCamZ = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).z;' : ''}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
${screen ? '#define MUD_SCREEN' : ''}
varying vec3 vLocal;
varying vec3 vLocalN;
uniform float uDirt;
uniform float uDirtWet;
uniform vec3 uMudTint;
uniform float uDust;
uniform vec3 uDustTint;
uniform float uRain;
uniform float uRainT;
float gMud = 0.0;
float gBead = 0.0;
float dh(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float dn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(dh(i), dh(i + vec3(1,0,0)), f.x), mix(dh(i + vec3(0,1,0)), dh(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(dh(i + vec3(0,0,1)), dh(i + vec3(1,0,1)), f.x), mix(dh(i + vec3(0,1,1)), dh(i + vec3(1,1,1)), f.x), f.y), f.z); }
#ifdef MUD_SCREEN
varying vec2 vScrUv;
varying float vCamZ;
uniform vec4 uScr;
uniform vec3 uWipe;
uniform vec2 uPane;
// as much of the windscreen as mud this deep (lvl) covers: blots, thickest where bias is (low down and at the sides),
// runs down the glass and drops
float scrMud(float lvl, float n1, float n2, float drops, float bias) {
  float t = lvl * (0.55 + 0.9 * bias);
  float thick = smoothstep(1.0 - t, 1.1 - t, n1 + 0.2 * bias);
  float runs = smoothstep(0.8, 0.86, n2) * smoothstep(0.15, 0.5, t) * 0.8;
  return clamp(max(thick, max(runs, drops * smoothstep(0.02, 0.2, lvl))), 0.0, 1.0);
}
#endif`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float gBlade = 0.0;
{
  // (dust: a haze, thicker low down, the most on the back window, and on the windscreen outside the wipers' arcs)
  float gd = uDust * (0.12 + 0.25 * (1.0 - smoothstep(0.8, 1.9, vLocal.y))) * (0.6 + 0.8 * dn(vec3(vLocal.x * 7.0, vLocal.y * 18.0, vLocal.z * 7.0)));
  float lowness = 1.0 - smoothstep(0.5, 1.35, vLocal.y);
  float splash = dn(vLocal * 7.0) * 0.6 + dn(vLocal * 19.0) * 0.4;
  float m = smoothstep(0.0, 0.1, uDirt * 1.2 * lowness - (1.0 - splash) * 0.8) * 0.85;
  float sp = dn(vLocal * 48.0 + 3.1) * 0.65 + dn(vLocal * 131.0) * 0.35;
  float fine = 1.0 - smoothstep(0.004, 0.012, length(fwidth(vLocal)));
  m = max(m, smoothstep(0.74, 0.8, sp) * clamp(uDirt * 2.4 * (1.0 - smoothstep(0.8, 1.9, vLocal.y)) - 0.25, 0.0, 1.0) * fine * 0.8);
#ifdef MUD_SCREEN
  // (its own mud and no other: the paint's, thick low down, took a windscreen made about its own middle for all of it low, and blacked it out)
  m = 0.0;
  {
    vec2 P = vScrUv * uPane;
    float L = min(0.92 * uPane.y, 0.46 * uPane.x), h = vScrUv.y;
    vec2 Pw = P + 0.025 * vec2(dn(vec3(P * 12.0, 3.3)), dn(vec3(P * 12.0, 8.8)));
    float n1 = dn(vec3(Pw * 14.0, 1.7)) * 0.55 + dn(vec3(Pw * 36.0, 4.1)) * 0.3 + dn(vec3(Pw * 90.0, 6.6)) * 0.15;
    float n2 = dn(vec3(P.x * 55.0, P.y * 9.0, 7.3));
    float drops = smoothstep(0.72, 0.78, dn(vec3(P * 70.0, 2.2)) * 0.6 + dn(vec3(P * 170.0, 5.4)) * 0.4) * fine;
    float bias = (1.0 - h) * 0.6 + (1.0 - min(min(vScrUv.x, 1.0 - vScrUv.x) * 4.0, 1.0)) * 0.4;
    float wiped = 0.0, swept = 0.0, ridge = 0.0, streak = 0.0;
    vec2 bd = vec2(cos(uWipe.z), sin(uWipe.z));
    for (int i = 0; i < 2; i++) {
      vec2 d = P - vec2(uPane.x * (i == 0 ? 0.2 : 0.62), -0.04 * uPane.y);
      float r = length(d), a = atan(d.y, d.x);
      float inR = step(0.14 * L, r) * step(r, L), inA = step(0.0, a) * step(a, ${WIPE_A.toFixed(2)});
      wiped = max(wiped, inR * inA);
      swept = max(swept, inR * inA * step(a, uWipe.x));
      streak = max(streak, inR * inA * dn(vec3(r * 140.0, a * 2.0, 9.1)));
      // (the mud a blade pushes along piles up at the ends of its sweep)
      ridge = max(ridge, inA * (1.0 - smoothstep(0.0, 0.025, abs(r - L))) + inR * (1.0 - smoothstep(0.0, 0.035, abs(a - ${WIPE_A.toFixed(2)}) * r)));
      float along = dot(d, bd), across = abs(d.x * bd.y - d.y * bd.x);
      gBlade = max(gBlade, uWipe.y * step(0.1 * L, along) * step(along, L) * (1.0 - smoothstep(0.006, 0.011, across)));
    }
    // (the blades seen sweeping from behind the glass only, from the cab: from outside, the truck's own wipers lie
    // where they are)
    gBlade *= step(vCamZ, vLocal.z);
    float lvl = wiped > 0.5 ? (swept > 0.5 ? uScr.z : uScr.y) : uScr.x;
    float ms = scrMud(lvl, n1, n2, drops, bias);
    ms = max(ms, wiped * uScr.w * 0.3 * (0.5 + 0.5 * streak));
    ms = max(ms, min(ridge, 1.0) * smoothstep(0.05, 0.35, uScr.x) * (0.5 + 0.5 * n1));
    m = max(m, ms);
    gd *= wiped > 0.5 ? 0.15 : 1.0;
    // (rain: beads of water all over the glass, gathering again behind the blades, the fewer the sooner after one has
    // passed; slowly coming and going as more land and run off)
    if (uRain > 0.0) {
      float c = uRain * (wiped > 0.5 ? (swept > 0.5 ? 0.25 : 0.6) : 1.0);
      float bn = dn(vec3(P * 120.0, uRainT * 0.25)) * 0.7 + dn(vec3(P * 300.0, uRainT * 0.4 + 5.0)) * 0.3;
      gBead = smoothstep(1.0 - 0.3 * c, 1.04 - 0.3 * c, bn) * fine;
    }
  }
#else
  // (the back window: a film of what the wake sucks in, thicker low down)
  float back = smoothstep(0.5, 0.8, abs(vLocalN.z));
  m = max(m, back * clamp(uDirt * 1.2, 0.0, 0.8) * (0.7 + 0.3 * splash) * (1.0 - 0.4 * smoothstep(1.1, 2.0, vLocal.y)));
  gd += back * uDust * 0.45;
  // (rain: beads on the side and back windows, running down)
  if (uRain > 0.0) {
    float bn = dn(vec3(vLocal.x * 90.0, vLocal.y * 40.0 + uRainT * 0.5, vLocal.z * 90.0)) * 0.7 + dn(vLocal * 230.0 + uRainT * 0.3) * 0.3;
    gBead = smoothstep(1.0 - 0.28 * uRain, 1.04 - 0.28 * uRain, bn) * fine;
  }
#endif
  vec3 mudC = mix(uMudTint * (1.25 + 0.3 * splash), uMudTint * 0.75, uDirtWet), dustC = mix(uDustTint * 1.3, vec3(dot(uDustTint, vec3(0.3, 0.55, 0.15))) * 1.7, 0.35);
  if (!gl_FrontFacing) { mudC *= 0.45; dustC *= 0.6; diffuseColor.a *= 0.4; }
  gd = clamp(gd, 0.0, 0.8);
  diffuseColor.rgb = mix(diffuseColor.rgb, dustC, gd * 0.85);
  diffuseColor.a = mix(diffuseColor.a, 0.75, gd);
  diffuseColor.rgb = mix(diffuseColor.rgb, mudC, m);
  diffuseColor.a = mix(diffuseColor.a, 0.97, m);
  // (a bead of water catches the light: brighter than the glass, a little less clear)
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.82, 0.86), gBead * (1.0 - m) * (gl_FrontFacing ? 0.35 : 0.2));
  diffuseColor.a = mix(diffuseColor.a, max(diffuseColor.a, 0.35), gBead * (1.0 - m));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.015), gBlade);
  diffuseColor.a = max(diffuseColor.a, gBlade);
  gMud = max(max(m, gBlade), gd * 0.8);
}`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
#ifdef USE_CLEARCOAT
material.clearcoat *= 1.0 - gMud * (1.0 - 0.5 * uDirtWet);
#endif
material.roughness = mix(material.roughness, mix(0.95, 0.32, uDirtWet), gMud);`)
      // (drawn straight onto the screen, 'low', what shows through is taken down as the screen's own numbers are, not as light is: a pane that shuts out
      // four tenths of the light shut out two thirds, and from the driver's seat an afternoon was dusk. As much of it as shuts out the same)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
#if defined( TONE_MAPPING ) && NUM_DIR_LIGHTS > 1
gl_FragColor.a = 1.0 - pow( clamp( 1.0 - gl_FragColor.a, 0.0, 1.0 ), 0.4545 );
#endif`);
  };
  mat.customProgramCacheKey = () => (screen ? 'glass mud screen' : 'glass mud');
  return mat;
}

/** Cracked safety glass: a web of cracks from a few impact points over the dark tint (alpha carries both). */
let CRACKS = null;
const PLAIN = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); PLAIN.colorSpace = THREE.SRGBColorSpace; PLAIN.needsUpdate = true;
function crackTexture() {
  if (CRACKS) return CRACKS;
  const S = 512, c = document.createElement('canvas');
  c.width = S; c.height = S;
  const x = c.getContext('2d');
  x.fillStyle = 'rgba(26,38,43,0.38)';
  x.fillRect(0, 0, S, S);
  let seed = 3;
  const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  x.lineCap = 'round';
  for (let hit = 0; hit < 3; hit++) {
    const cx = S * (0.2 + 0.6 * R()), cy = S * (0.2 + 0.6 * R());
    // radial cracks wandering out from the hit
    for (let k = 0; k < 14; k++) {
      let a = (k / 14) * Math.PI * 2 + R() * 0.4, px = cx, py = cy;
      const len = S * (0.15 + 0.45 * R());
      x.strokeStyle = 'rgba(235,242,245,0.95)';
      x.lineWidth = 2.6;
      x.beginPath(); x.moveTo(px, py);
      for (let t = 0; t < len; t += 12) { a += (R() - 0.5) * 0.35; px += Math.cos(a) * 12; py += Math.sin(a) * 12; x.lineTo(px, py); }
      x.stroke();
    }
    // rings of the spider web
    for (let ring = 1; ring <= 4; ring++) {
      const rr = ring * S * (0.035 + 0.02 * R());
      x.strokeStyle = 'rgba(235,242,245,0.85)';
      x.lineWidth = 2;
      x.beginPath();
      for (let k = 0; k <= 28; k++) { const a = (k / 28) * Math.PI * 2, j = rr * (0.85 + 0.3 * R()); if (k) x.lineTo(cx + Math.cos(a) * j, cy + Math.sin(a) * j); else x.moveTo(cx + Math.cos(a) * j, cy + Math.sin(a) * j); }
      x.stroke();
    }
    // the crushed spot itself
    x.fillStyle = 'rgba(225,232,236,0.8)';
    x.beginPath(); x.arc(cx, cy, S * 0.012, 0, Math.PI * 2); x.fill();
  }
  CRACKS = new THREE.CanvasTexture(c);
  CRACKS.colorSpace = THREE.SRGBColorSpace;
  return CRACKS;
}

// a rim's barrel, for a model that draws only the rim's face: unit radius, along x
const RIM_BARREL = new THREE.CylinderGeometry(0.97, 0.97, 1, 28, 1, true).rotateZ(Math.PI / 2);
// a disc of unit radius on the axle (x): a brake's disc, its dust shield behind it
const DISC = new THREE.CylinderGeometry(1, 1, 1, 28).rotateZ(Math.PI / 2);
RIM_BARREL.userData.cached = true;

/** A flat tyre: the tyre squashed against the ground under its rim, the sidewalls bulging. drop: how far it sank. */
function flatTyre(src, R, drop) {
  const g = src.clone();
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (y >= 0) continue;
    const t = Math.min(1, -y / R);
    const s = 1 - (drop / R) * t * t;
    p.setY(i, y * s);
    p.setX(i, p.getX(i) * (1 + 0.22 * t * t * (drop / R) * 3));
  }
  g.computeVertexNormals();
  return g;
}

// (value noise in a wheel's own frame, for the mud caked on its tyre and rim)
const MUD_NOISE = /* glsl */`
float mudHash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float mudNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(mudHash(i), mudHash(i + vec3(1.0, 0.0, 0.0)), f.x), mix(mudHash(i + vec3(0.0, 1.0, 0.0)), mudHash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
    mix(mix(mudHash(i + vec3(0.0, 0.0, 1.0)), mudHash(i + vec3(1.0, 0.0, 1.0)), f.x), mix(mudHash(i + vec3(0.0, 1.0, 1.0)), mudHash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z);
}`;

/**
 * A tyre's own material (one a wheel): pressed flat against the ground by the load on it (the tyre's deflection in the
 * physics, uFlex m, uDown the way to the ground in the tyre's own frame), its sidewall bulging out beside the patch, as
 * a tyre's carcass gives (an aired-down one the more); and caked with the mud it has run through (uMud), clumps of it,
 * most on the tread.
 */
function tyreMaterial(base, R) {
  const m = base.clone();
  m.side = THREE.DoubleSide;           // (its inside seen through a rim's spokes: rubber, not the ground beyond)
  // (the uniforms kept on the material itself, not its userData: a clone of it, as the reflections' probe makes, copies
  // userData as JSON, and goes on drawing with these, its shader's)
  const u = m.flex = { uDown: { value: new THREE.Vector3(0, -1, 0) }, uFlex: { value: 0 }, uR: { value: R }, uMud: { value: 0 }, uClog: { value: 0 }, uMudTint: { value: MUD_TINT } };
  // (one program for every wheel: only the values differ)
  m.customProgramCacheKey = () => 'tyre flex';
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
uniform vec3 uDown;
uniform float uFlex;
uniform float uR;
varying vec3 vTyreP;
varying vec3 vRoundN;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
{
  vTyreP = position;
  vRoundN = normalMatrix * normalize(vec3(0.0, position.y, position.z) + vec3(1e-5, 0.0, 0.0));
  vec3 rv = vec3(0.0, transformed.y, transformed.z);
  float rl = length(rv), s = dot(rv, uDown), lim = uR - uFlex;
  if (s > lim) transformed -= uDown * (s - lim);
  float patchK = smoothstep(0.55, 1.0, s / max(rl, 1e-4)) * smoothstep(uR * 0.62, uR * 0.95, rl);
  transformed.x *= 1.0 + patchK * uFlex / uR * 1.4;
}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uMud;
uniform float uClog;
uniform float uR;
uniform vec3 uMudTint;
varying vec3 vTyreP;
varying vec3 vRoundN;
float gClog = 0.0;
${MUD_NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
if (uMud > 0.001 || uClog > 0.001) {
  // (clods of it, the tread caked first and thickest, the sidewall splashed; wet mud's own dark brown, a clod lighter
  // where it has dried, darker where it is wet)
  float n = mudNoise(vTyreP * 24.0) * 0.6 + mudNoise(vTyreP * 70.0) * 0.4;
  float tread = smoothstep(0.72, 0.96, length(vTyreP.yz) / uR);
  float k = smoothstep(0.25, 0.6, uMud * (0.55 + 0.6 * n) * (0.6 + 0.4 * tread));
  // (its tread packed with mud, physics/Vehicle.js clog: the voids filled level with the lugs, a smooth band of it)
  gClog = tread * smoothstep(0.15, 0.85, uClog * (0.8 + 0.4 * n));
  diffuseColor.rgb = mix(diffuseColor.rgb, uMudTint * (0.38 + 0.3 * n), max(k, gClog));
}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
normal = normalize(mix(normal, normalize(vRoundN) * (gl_FrontFacing ? 1.0 : -1.0), gClog * 0.85));`);
  };
  return m;
}

/**
 * A rim's material on one wheel: caked with the mud its tyre has picked up (the tyre's uMud, tyreMaterial), packed
 * into the barrel and round the lip more than on the spokes near the hub; dull where it lies. u: the tyre's uniforms;
 * scale: from the rim's own units to its radius (a model's rim is drawn at unit radius, a built one in metres).
 */
function rimMaterial(base, u, scale) {
  const m = base.clone();
  m.customProgramCacheKey = () => 'rim mud';
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uMud: u.uMud, uMudTint: u.uMudTint, uRimS: { value: scale } });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRimP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRimP = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uMud;
uniform float uRimS;
uniform vec3 uMudTint;
varying vec3 vRimP;
float gRimMud = 0.0;
${MUD_NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
if (uMud > 0.001) {
  vec3 q = vRimP * uRimS;
  float n = mudNoise(q * 9.0) * 0.6 + mudNoise(q * 25.0) * 0.4;
  float out_ = smoothstep(0.35, 0.95, length(q.yz));
  // (thickest at the lip; but a wheel that has been under to its hub comes up with its spokes caked too, a glint left)
  gRimMud = smoothstep(0.26, 0.5, uMud * (0.45 + 0.75 * n) * (0.68 + 0.5 * out_));
  diffuseColor.rgb = mix(diffuseColor.rgb, uMudTint * (0.42 + 0.3 * n), gRimMud);
}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.85, gRimMud);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.0, gRimMud);');
  };
  return m;
}

const _path = { dx: 0, dz: 0, yaw: 0, s: 0 };
const MATS = {};
function shared() {
  if (MATS.black) return MATS;
  const std = (color, roughness, metalness, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  MATS.black = std(0x1d1d1c, 0.7, 0.2);
  MATS.satin = std(0x2a2a29, 0.5, 0.45);
  MATS.chrome = std(0xe8e8e6, 0.08, 1.0);
  MATS.alu = std(0xb9bbb8, 0.35, 0.85);
  MATS.glass = new THREE.MeshPhysicalMaterial({ color: 0x1a262b, roughness: 0.03, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, opacity: 0.38, depthWrite: false });
  MATS.screen = MATS.glass.clone();                  // the windscreen: laminated, it cracks instead of falling out
  MATS.tire = std(0x1c1b1a, 0.95, 0);
  MATS.steel = std(0xe9e6dc, 0.45, 0.35);            // white steel wheels
  MATS.bead = std(0x222222, 0.5, 0.5);               // black beadlock wheels
  MATS.under = std(0x2c2a27, 0.82, 0.35);
  MATS.rust = std(0x4a3828, 0.9, 0.2);
  MATS.tail = std(0x7a1610, 0.3, 0.1, { emissive: 0x2a0000 });
  MATS.amber = std(0xd88a1f, 0.3, 0.1, { emissive: 0x2a1500 });
  MATS.canvas = std(0x8f8467, 0.96, 0);
  MATS.seat = std(0x3a2d22, 0.75, 0.05);
  MATS.plate = std(0xe8dcb0, 0.6, 0.2);
  MATS.olive = std(0x4f5a34, 0.7, 0.2);
  MATS.red = std(0xa3261b, 0.55, 0.3);
  MATS.rubber = std(0x121212, 0.9, 0);
  MATS.wood = std(0x7a5a3a, 0.85, 0);
  MATS.synth = std(0xd0571e, 0.7, 0);
  MATS.cable = std(0x55534e, 0.45, 0.8);
  MATS.alloy = std(0xc3c6c9, 0.24, 0.9);             // diamond-cut alloy faces
  MATS.alloyDark = std(0x3a3d41, 0.4, 0.7);           // their painted pockets
  // a delivery's load (cargoParts): woven cement sacks, the red domestic gas cylinder, a blue oil drum, kraft tea sacks
  MATS.sack = std(0xc9c6bc, 0.95, 0);
  MATS.cylinder = std(0xb51f1a, 0.42, 0.45);
  MATS.drum = std(0x1f4e8c, 0.5, 0.55);
  MATS.kraft = std(0xa8865a, 0.92, 0);
  MATS.lumber = std(0xcaa46a, 0.85, 0);              // fresh-sawn pine
  return MATS;
}

// ---------------------------------------------------------------- wheels (cached: shared by every wheel of that size)
const geoCache = new Map();
function cached(key, make) {
  if (!geoCache.has(key)) { const g = make(); for (const x of [].concat(g)) x.userData.cached = true; geoCache.set(key, g); }   // (one or a few)
  return geoCache.get(key);
}

/**
 * Tyre with its tread: 0 all-terrain (small blocks), 1 mud-terrain (big blocks, open voids), 2 bias mud (paddles),
 * 3 summer performance (ribs between straight grooves, slanted shoulder blocks), 4 track semi-slick (a nearly smooth
 * face, two grooves on its inner side).
 */
/** The steel on a tyre's tread: a winter tyre's studs, snow chains (null: none); turning with it, about x as the tyre is. */
function treadSteel(r, w, tread) {
  if (tread !== 7 && tread !== 8) return null;
  return cached(`s${r.toFixed(3)}:${w.toFixed(3)}:${tread}`, () => {
    const hw = w / 2, parts = [], put = (g, a, y) => { g.rotateY(-a); g.translate(0, 0, 0); parts.push(clean(g)); };
    if (tread === 7) {
      // (a hundred and some of them, scattered in rows that never line up)
      const n = Math.round(2 * Math.PI * r / 0.11);
      for (let i = 0; i < n; i++) for (let k = 0; k < 6; k++) {
        const a = ((i + (k * 0.37) % 1) / n) * Math.PI * 2, y = hw * (-0.86 + k * 0.344), g = new THREE.CylinderGeometry(0.0022, 0.0042, 0.006, 6);
        g.rotateZ(-Math.PI / 2); g.translate(r + 0.0012, y, 0); put(g, a);
      }
    } else {
      // (ladder chains: a side chain round each shoulder, cross chains between them, slanted by turns)
      const link = (x, y, z, dx, dy, dz, len, flat) => { const g = new THREE.TorusGeometry(0.011, 0.0034, 5, 8); g.scale(len / 0.022, 1, 1); if (flat) g.rotateX(Math.PI / 2); const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), new THREE.Vector3(dx, dy, dz).normalize()); g.applyQuaternion(q); g.translate(x, y, z); parts.push(clean(g)); };
      const R = r + 0.004, Rs = r * 0.93, n = Math.round(2 * Math.PI * Rs / 0.04), m = Math.max(9, Math.round(2 * Math.PI * r / 0.2));
      for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; link(Math.cos(a) * Rs, s * hw * 1.02, Math.sin(a) * Rs, -Math.sin(a), 0, Math.cos(a), 0.034, i & 1); }
      for (let i = 0; i < m; i++) {
        const a0 = (i / m) * Math.PI * 2, slant = (i & 1 ? 1 : -1) * 0.1, c = Math.max(6, Math.round(w / 0.032));
        for (let k = 0; k <= c; k++) { const t = k / c * 2 - 1, a = a0 + slant * t, e = Math.max(0, Math.abs(t) - 0.8) / 0.2, rr = R - e * (R - Rs); link(Math.cos(a) * rr, t * hw * 1.02, Math.sin(a) * rr, -Math.sin(a) * slant * 2, 1, Math.cos(a) * slant * 2, 0.034, k & 1); }
      }
    }
    return mergeGeometries(parts);
  });
}
function tireGeometry(r, w, tread = 0, bead = r) {
  return cached(`t${r.toFixed(3)}:${w.toFixed(3)}:${tread}:${bead.toFixed(3)}`, () => {
    // (its beads tucked in under the rim's lip, bead: no gap round the rim to see the ground through)
    const hw = w / 2, rim = Math.min(r * 0.58, bead - 0.015), depth = [0.011, 0.02, 0.032, 0.008, 0.005, 0.009, 0.01, 0.01, 0.02, 0.006][tread] ?? 0.011;
    const rc = r - depth;                                    // carcass under the lugs
    const prof = [[rim, -hw * 0.9], [rc * 0.9, -hw], [rc * 0.985, -hw * 0.85], [rc, -hw * 0.55], [rc, hw * 0.55], [rc * 0.985, hw * 0.85], [rc * 0.9, hw], [rim, hw * 0.9]]
      .map(([a, b]) => new THREE.Vector2(a, b));
    const parts = [clean(new THREE.LatheGeometry(prof, 36))];
    const lug = (a, y, len, wid, tilt = 0, taper = 1) => {
      // a block on the tread at angle a, y across; len along the tread, wid across, depth radial; its top taper of
      // its foot (a moulded block, its sides catching the light, not a brick)
      const b = new THREE.BoxGeometry(depth * 2, wid, len), p = b.attributes.position;
      if (taper !== 1) for (let i = 0; i < p.count; i++) if (p.getX(i) > 0) { p.setY(i, p.getY(i) * taper); p.setZ(i, p.getZ(i) * taper); }
      const g = clean(b);
      if (taper !== 1) g.computeVertexNormals();
      if (tilt) g.rotateX(tilt);
      g.translate(rc + depth * 0.5, y, 0);
      g.rotateY(-a);
      parts.push(g);
    };
    const C = 2 * Math.PI * r;
    if (tread === 0) {
      // an all-terrain's: two rows of blocks down the middle, each side's half a pitch behind the other's and slanted
      // against it; the shoulder blocks long and short by turns, the long ones stepping down onto the sidewall
      const n = Math.round(C / 0.06), P = C / n;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, odd = i & 1;
        lug(a, -hw * 0.2, P * 0.58, w * 0.17, 0.22, 0.8);
        lug(a + Math.PI / n, hw * 0.2, P * 0.58, w * 0.17, -0.22, 0.8);
        lug(a + Math.PI / n * 0.5, -hw * 0.66, P * (odd ? 0.66 : 0.5), w * 0.21, 0.1, 0.8);
        lug(a + Math.PI / n * 1.5, hw * 0.66, P * (odd ? 0.5 : 0.66), w * 0.21, -0.1, 0.8);
        if (odd) lug(a + Math.PI / n * 0.5, -hw * 0.9, P * 0.4, w * 0.1, 0, 0.75);
        else lug(a + Math.PI / n * 1.5, hw * 0.9, P * 0.4, w * 0.1, 0, 0.75);
      }
    } else if (tread === 3 || tread === 4) {
      // a road tyre's face: ribs round the tyre with straight grooves between them (each rib from y0 to y1 across, in
      // half widths), and on a summer tyre the shoulders cut into blocks by slanted grooves
      const ribs = tread === 3 ? [[-0.42, 0.04], [0.16, 0.56]] : [[-0.98, -0.62], [-0.5, -0.16], [-0.04, 0.98]];
      for (const [y0, y1] of ribs) {
        const ring = [[rc, y0 * hw], [r, y0 * hw + 0.002], [r, y1 * hw - 0.002], [rc, y1 * hw]];
        parts.push(clean(new THREE.LatheGeometry(ring.map(([a, b]) => new THREE.Vector2(a, b)), 72)));
      }
      if (tread === 3) {
        const n = Math.round(C / 0.032);
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2;
          lug(a, -hw * 0.75, C / n * 0.84, w * 0.23, 0.3);
          lug(a + Math.PI / n, hw * 0.82, C / n * 0.84, w * 0.16, -0.3);
        }
      }
    } else if (tread === 5) {
      // a highway tread's: four ribs round the tyre between straight grooves, cut across by fine sipes, and small
      // shoulder blocks
      for (const [y0, y1] of [[-0.86, -0.5], [-0.4, -0.06], [0.06, 0.4], [0.5, 0.86]]) {
        const ring = [[rc, y0 * hw], [r, y0 * hw + 0.002], [r, y1 * hw - 0.002], [rc, y1 * hw]];
        parts.push(clean(new THREE.LatheGeometry(ring.map(([a, b]) => new THREE.Vector2(a, b)), 72)));
      }
      const n = Math.round(C / 0.04);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        lug(a, -hw * 0.94, C / n * 0.8, w * 0.1, 0.15);
        lug(a + Math.PI / n, hw * 0.94, C / n * 0.8, w * 0.1, -0.15);
      }
    } else if (tread === 6 || tread === 7) {
      // a winter tyre's: many small blocks, arrowed forward from the middle, every one of them cut across (its sipes: a
      // block in three slices)
      const n = Math.round(C / 0.05), P = C / n;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        for (const [y, wd, at, tilt] of [[-0.14, 0.13, 0, 0.5], [0.14, 0.13, 0, -0.5], [-0.46, 0.17, 0.3, 0.34], [0.46, 0.17, 0.3, -0.34], [-0.82, 0.18, 0.62, 0.12], [0.82, 0.18, 0.62, -0.12]]) {
          for (const k of [-1, 0, 1]) lug(a + (at * P + k * P * 0.24) / r, hw * y, P * 0.2, w * wd, tilt, 0.94);
        }
      }
    } else if (tread === 9) {
      // a sand tyre's: smooth, with one steering rib round its middle and two low ones by its shoulders
      for (const [y0, y1] of [[-0.09, 0.09], [-0.7, -0.6], [0.6, 0.7]]) {
        const ring = [[rc, y0 * hw - 0.004], [r, y0 * hw + 0.004], [r, y1 * hw - 0.004], [rc, y1 * hw + 0.004]];
        parts.push(clean(new THREE.LatheGeometry(ring.map(([a, b]) => new THREE.Vector2(a, b)), 72)));
      }
    } else if (tread === 1 || tread === 8) {
      // a mud-terrain's: big blocks either side of the middle, staggered and slanted, open voids between them; the
      // shoulder lugs wrapping onto the sidewall, long and short by turns
      const n = Math.round(C / 0.085), P = C / n;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, odd = i & 1;
        lug(a, -hw * 0.42, P * 0.55, w * 0.4, 0.14, 0.86);
        lug(a + Math.PI / n, hw * 0.42, P * 0.55, w * 0.4, -0.14, 0.86);
        lug(a + Math.PI / n, -hw * 0.92, P * (odd ? 0.46 : 0.34), w * (odd ? 0.16 : 0.12), 0, 0.84);
        lug(a, hw * 0.92, P * (odd ? 0.34 : 0.46), w * (odd ? 0.12 : 0.16), 0, 0.84);
      }
    } else {
      const n = Math.round(C / 0.13);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        // paddles in a V, each half leaning back from the centre line
        lug(a, -hw * 0.45, 0.045, w * 0.56, 0.5);
        lug(a + Math.PI / n, hw * 0.45, 0.045, w * 0.56, -0.5);
      }
    }
    const g = mergeGeometries(parts);
    g.rotateZ(Math.PI / 2);                                  // axle along x
    return g;
  });
}

/** Steel wheel (white, dished, 5 lug nuts) or beadlock (black, a bolted outer ring); outer face toward +x. */
function rimGeometry(r, w, beadlock) {
  return cached(`r${r.toFixed(3)}:${w.toFixed(3)}:${beadlock ? 1 : 0}`, () => {
    const rr = r, hw = w * 0.42, parts = [];
    const shell = new THREE.CylinderGeometry(rr, rr, 2 * hw, 24, 1, true); shell.rotateZ(Math.PI / 2); parts.push(clean(shell));
    const dish = new THREE.CylinderGeometry(rr * 0.92, rr * 0.92, 0.02, 24); dish.rotateZ(Math.PI / 2); dish.translate(hw * 0.35, 0, 0); parts.push(clean(dish));
    const hub = new THREE.CylinderGeometry(rr * 0.3, rr * 0.36, 0.06, 14); hub.rotateZ(Math.PI / 2); hub.translate(hw * 0.5, 0, 0); parts.push(clean(hub));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const nut = new THREE.CylinderGeometry(0.012, 0.012, 0.03, 6); nut.rotateZ(Math.PI / 2);
      nut.translate(hw * 0.5 + 0.03, Math.cos(a) * rr * 0.22, Math.sin(a) * rr * 0.22); parts.push(clean(nut));
    }
    // vent holes read as dark bosses on a steel wheel; a beadlock has its ring and bolts
    const n = beadlock ? 20 : 6;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rad = beadlock ? rr * 1.05 : rr * 0.62;
      const b = new THREE.CylinderGeometry(beadlock ? 0.009 : 0.03, beadlock ? 0.009 : 0.03, beadlock ? 0.03 : 0.025, 6); b.rotateZ(Math.PI / 2);
      b.translate(hw + (beadlock ? 0.02 : -0.02), Math.cos(a) * rad, Math.sin(a) * rad); parts.push(clean(b));
    }
    if (beadlock) {
      const ring = new THREE.TorusGeometry(rr * 1.05, 0.03, 6, 32); ring.rotateY(Math.PI / 2); ring.translate(hw + 0.005, 0, 0); parts.push(clean(ring));
    } else {
      const lip = new THREE.TorusGeometry(rr, 0.012, 5, 28); lip.rotateY(Math.PI / 2); lip.translate(hw, 0, 0); parts.push(clean(lip));
    }
    return mergeGeometries(parts);
  });
}

/** A beadlock's ring by itself, its twenty-four bolts in it: outer face toward +x, round a rim of radius r in a tyre w wide. */
function beadRing(r, w) {
  return cached(`k${r.toFixed(3)}:${w.toFixed(3)}`, () => {
    const x = w * 0.42 + 0.014, parts = [], ring = new THREE.LatheGeometry([[r * 0.95, -0.02], [r * 0.95, 0.022], [r * 0.975, 0.03], [r * 1.085, 0.028], [r * 1.11, 0.016], [r * 1.115, -0.02]].map(([a, b]) => new THREE.Vector2(a, b)), 40);
    ring.rotateZ(-Math.PI / 2); ring.translate(x, 0, 0); parts.push(clean(ring));
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, b = new THREE.CylinderGeometry(0.0075, 0.0075, 0.012, 6); b.rotateZ(Math.PI / 2); b.translate(x + 0.034, Math.cos(a) * r * 1.03, Math.sin(a) * r * 1.03); parts.push(clean(b)); }
    return mergeGeometries(parts);
  });
}

/**
 * Alloy wheel (the Thar's 18" diamond-cut five twin-spoke): the barrel, five pairs of machined spokes over a dark face,
 * the centre cap and five nuts; outer face toward +x. Two geometries: the bright face and the dark parts.
 */
function alloyGeometry(r, w) {
  return cached(`a${r.toFixed(3)}:${w.toFixed(3)}`, () => {
    const hw = w * 0.42, bright = [], dark = [];
    const barrel = new THREE.CylinderGeometry(r, r, 2 * hw, 32, 1, true); barrel.rotateZ(Math.PI / 2); dark.push(clean(barrel));
    const face = new THREE.CylinderGeometry(r * 0.94, r * 0.94, 0.02, 32); face.rotateZ(Math.PI / 2); face.translate(hw * 0.55, 0, 0); dark.push(clean(face));
    const lip = new THREE.TorusGeometry(r * 0.985, 0.014, 6, 36); lip.rotateY(Math.PI / 2); lip.translate(hw, 0, 0); bright.push(clean(lip));
    for (let i = 0; i < 5; i++) for (const d of [-0.11, 0.11]) {
      const a = (i / 5) * Math.PI * 2 + d;
      const sp = new THREE.BoxGeometry(0.03, r * 0.72, r * 0.11);
      sp.translate(hw * 0.78, r * 0.52, 0);
      sp.rotateX(a);
      bright.push(clean(sp));
    }
    const hub = new THREE.CylinderGeometry(r * 0.26, r * 0.3, 0.05, 20); hub.rotateZ(Math.PI / 2); hub.translate(hw * 0.8, 0, 0); bright.push(clean(hub));
    const cap = new THREE.CylinderGeometry(r * 0.12, r * 0.12, 0.02, 16); cap.rotateZ(Math.PI / 2); cap.translate(hw * 0.8 + 0.03, 0, 0); dark.push(clean(cap));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + Math.PI / 5;
      const nut = new THREE.CylinderGeometry(0.012, 0.012, 0.03, 6); nut.rotateZ(Math.PI / 2);
      nut.translate(hw * 0.8 + 0.025, Math.cos(a) * r * 0.2, Math.sin(a) * r * 0.2); bright.push(clean(nut));
    }
    return [mergeGeometries(bright), mergeGeometries(dark)];
  });
}

// ---------------------------------------------------------------- bodies (design frame, stock height)
// Each draws the body in its paint, the top, glass, trim and interior, and returns where its lamps and fittings are.

function rangerBody(P, M, paint, top, spec) {
  const zf = spec.axles[0].z, zr = spec.axles[1].z;
  const half = 0.84, zF = 1.76, zB = -2.0, belt = 1.11, yc = 0.4, ar = 0.49;
  // tub, fenders and hood in one side silhouette with the wheel arches cut in
  const s = new THREE.Shape();
  s.moveTo(zF, 0.58);
  s.lineTo(zF, belt - 0.05); s.quadraticCurveTo(zF, belt, zF - 0.05, belt);
  s.lineTo(zB + 0.05, belt); s.quadraticCurveTo(zB, belt, zB, belt - 0.05);
  s.lineTo(zB, 0.52);
  arch(s, zr, yc, ar, 0.52, 0.48);
  arch(s, zf, yc, ar, 0.48, 0.58);
  s.lineTo(zF, 0.58);
  P.add(paint, slab(s, half + 0.025, 0.025));
  // wheel wells: liners behind the arches
  for (const z of [zf, zr]) {
    const g = new THREE.CylinderGeometry(ar - 0.01, ar - 0.01, 2 * half - 0.12, 20, 1, true, Math.PI / 2 - 1.25, 2.5); g.rotateZ(Math.PI / 2);
    P.add(M.under, g, [0, yc, z]);
  }
  // hood with its seams, cowl vent, a crease down each side
  P.box(paint, [1.46, 0.025, 1.18], [0, belt + 0.012, 1.15], { r: 0.01 });
  P.box(M.black, [0.008, 0.01, 1.18], [0.735, belt + 0.004, 1.15], { r: 0, mirror: true });
  P.box(M.black, [1.4, 0.01, 0.06], [0, belt + 0.006, 0.5], { r: 0 });
  P.box(paint, [0.014, 0.03, 3.6], [half + 0.032, 0.86, -0.14], { r: 0.004, mirror: true });
  // doors: seams, handles, mirrors
  for (const z of [0.4, -0.6]) P.box(M.black, [0.006, 0.52, 0.007], [half + 0.026, 0.83, z], { r: 0, mirror: true });
  P.box(M.black, [0.006, 0.007, 1.0], [half + 0.026, 0.57, -0.1], { r: 0, mirror: true });
  P.box(M.chrome, [0.025, 0.025, 0.12], [half + 0.035, 1.0, -0.48], { r: 0.008, mirror: true });
  P.tube(M.black, [half + 0.02, 1.22, 0.33], [half + 0.12, 1.3, 0.3], 0.012, { mirror: true });
  P.box(M.black, [0.03, 0.13, 0.17], [half + 0.13, 1.33, 0.3], { r: 0.015, mirror: true });
  // windscreen frame and glass, wipers
  const wsB = [0.47, belt], wsT = [0.4, 1.74], rake = Math.atan2(wsB[0] - wsT[0], wsT[1] - wsB[1]);
  const wsC = [(wsB[0] + wsT[0]) / 2, (wsB[1] + wsT[1]) / 2], wsL = Math.hypot(wsT[0] - wsB[0], wsT[1] - wsB[1]);
  P.box(paint, [0.05, wsL, 0.05], [0.785, wsC[1], wsC[0]], { r: 0.012, rot: [-rake, 0, 0], mirror: true });
  P.box(paint, [1.62, 0.05, 0.06], [0, wsT[1] - 0.02, wsT[0]], { r: 0.012 });
  P.box(M.screen, [1.52, wsL - 0.06, 0.012], [0, wsC[1], wsC[0]], { r: 0, rot: [-rake, 0, 0] });
  P.box(M.black, [0.5, 0.012, 0.012], [0.22, belt + 0.06, 0.465], { r: 0, rot: [0, 0, 0.25] });
  P.box(M.black, [0.5, 0.012, 0.012], [-0.32, belt + 0.06, 0.465], { r: 0, rot: [0, 0, 0.25] });
  // the hardtop: roof, pillars, side and back glass
  P.box(top, [1.62, 0.07, 2.42], [0, 1.755, -0.8], { r: 0.035, cr: 0.03 });
  for (const z of [-0.62, -1.96]) P.box(top, [0.05, 0.62, 0.08], [0.79, 1.43, z], { r: 0.015, mirror: true });
  P.box(top, [0.06, 0.06, 2.42], [0.79, belt + 0.04, -0.8], { r: 0.015, mirror: true });
  P.box(top, [1.62, 0.62, 0.05], [0, 1.43, -2.0], { r: 0.02 });
  P.box(M.glass, [0.012, 0.5, 0.96], [0.8, 1.43, -0.11], { r: 0, mirror: true });
  P.box(M.glass, [0.012, 0.5, 1.26], [0.8, 1.43, -1.29], { r: 0, mirror: true });
  P.box(M.glass, [1.36, 0.44, 0.012], [0, 1.44, -2.03], { r: 0 });
  // grille panel: mesh insert, round headlamps, parking lamps
  P.box(M.black, [1.0, 0.27, 0.02], [0, 0.92, zF + 0.02], { r: 0.008 });
  for (const y of [0.83, 0.88, 0.93, 0.98]) P.box(paint, [0.98, 0.018, 0.02], [0, y, zF + 0.032], { r: 0.005 });
  P.box(M.amber, [0.1, 0.05, 0.02], [0.62, 0.79, zF + 0.025], { r: 0.008, mirror: true });
  // rear: tailgate seams, tail lamps, plate, CB aerial, mud flaps
  P.box(M.black, [0.006, 0.55, 0.006], [0.78, 0.83, zB - 0.026], { r: 0, mirror: true });
  P.box(M.plate, [0.3, 0.15, 0.012], [0, 0.78, zB - 0.03], { r: 0.005 });
  P.box(M.chrome, [0.16, 0.03, 0.03], [0, 1.0, zB - 0.03], { r: 0.01 });
  P.cyl(M.black, 0.006, 0.004, 1.3, [-0.8, 1.8 + 0.65, -1.9]);
  P.cyl(M.chrome, 0.02, 0.02, 0.04, [-0.8, 1.79, -1.9]);
  // interior: seats, rear bench, floor, dash with gauges
  P.box(M.black, [1.6, 0.03, 2.5], [0, 0.66, -0.75], { r: 0 });
  P.box(M.seat, [0.5, 0.12, 0.5], [0.38, 0.84, -0.35], { r: 0.04, mirror: true });
  P.box(M.seat, [0.5, 0.56, 0.1], [0.38, 1.14, -0.62], { r: 0.04, rot: [-0.14, 0, 0], mirror: true });
  P.box(M.seat, [1.4, 0.12, 0.5], [0, 0.84, -1.35], { r: 0.04 });
  P.box(M.seat, [1.4, 0.5, 0.1], [0, 1.1, -1.62], { r: 0.04, rot: [-0.12, 0, 0] });
  P.box(M.black, [1.56, 0.17, 0.24], [0, 1.03, 0.36], { r: 0.03 });
  for (const x of [0.3, 0.46]) P.cyl(M.chrome, 0.045, 0.045, 0.02, [x, 1.07, 0.23], { axis: 'z', seg: 14 });
  return {
    heads: [[0.6, 0.93, zF + 0.025, 0.088]],
    tails: [[0.79, 0.9, zB - 0.028, 0.07, 0.17]], reverse: [[0.79, 0.74, zB - 0.028, 0.07, 0.06]],
    bumperF: { z: zF + 0.1, y: 0.52, w: 1.78 }, bumperR: { z: zB - 0.08, y: 0.52, w: 1.72 },
    spare: { x: 0.36, z: zB - 0.04, mount: 'rear' },
    wheel: { x: 0.38, y: 1.2, z: 0.04, tilt: 0.42 },
    frame: { x: 0.42, y: 0.52, z0: zB + 0.05, z1: zF - 0.05 },
    flaps: true, sill: 0.47, half, roofY: 1.79, roofZ: [-2.0, 0.4],
  };
}

function haulerBody(P, M, paint, top, spec) {
  const zf = spec.axles[0].z, zr = spec.axles[1].z;
  const half = 0.98, zF = 2.44, zCab = -0.38, zBed0 = -0.46, zB = -2.84, belt = 1.19, yc = 0.44, ar = 0.53;
  // front clip and cab lower: one silhouette with the front arch
  const s = new THREE.Shape();
  s.moveTo(zF, 0.64);
  s.lineTo(zF, belt - 0.07); s.quadraticCurveTo(zF, belt - 0.02, zF - 0.06, belt - 0.02);
  s.lineTo(0.66, belt); s.lineTo(zCab + 0.04, belt); s.quadraticCurveTo(zCab, belt, zCab, belt - 0.04);
  s.lineTo(zCab, 0.56);
  arch(s, zf, yc, ar, 0.56, 0.64);
  s.lineTo(zF, 0.64);
  P.add(paint, slab(s, half + 0.02, 0.02));
  // bed sides with the rear arch
  const b = new THREE.Shape();
  b.moveTo(zBed0, 0.6);
  b.lineTo(zBed0, belt); b.lineTo(zB, belt); b.lineTo(zB, 0.62);
  arch(b, zr, yc, ar, 0.62, 0.6);
  b.lineTo(zBed0, 0.6);
  for (const sx of [1, -1]) { const g = slab(b, 0.04, 0.012); g.translate(sx * (half - 0.02), 0, 0); P.add(paint, g); }
  P.box(top, [0.012, 0.035, zBed0 - zB], [half + 0.02, belt - 0.02, (zBed0 + zB) / 2], { r: 0.005, mirror: true });   // bed rail caps
  P.box(M.rust, [1.86, 0.04, zBed0 - zB], [0, 0.94, (zBed0 + zB) / 2], { r: 0 });
  for (let i = 0; i < 6; i++) P.box(M.alu, [0.03, 0.012, zBed0 - zB - 0.1], [-0.75 + i * 0.3, 0.965, (zBed0 + zB) / 2], { r: 0 });
  P.box(paint, [1.92, 0.27, 0.05], [0, belt - 0.12, zBed0 + 0.01], { r: 0.015 });
  P.box(paint, [1.92, 0.56, 0.05], [0, 0.9, zB - 0.01], { r: 0.015 });
  P.box(M.chrome, [0.2, 0.04, 0.02], [0, 1.08, zB - 0.04], { r: 0.008 });
  P.box(M.under, [0.3, 0.32, 1.06], [0.79, 1.0, zr], { r: 0.04, mirror: true });
  // front wheel wells
  {
    const g = new THREE.CylinderGeometry(ar - 0.01, ar - 0.01, 2 * half - 0.14, 20, 1, true, Math.PI / 2 - 1.25, 2.5); g.rotateZ(Math.PI / 2);
    P.add(M.under, g, [0, yc, zf]);
  }
  // hood, two-tone side stripe, door seams and handles, west-coast mirrors
  P.box(paint, [1.62, 0.025, 1.76], [0, belt + 0.002, 1.56], { r: 0.01, rot: [0.012, 0, 0] });
  P.box(M.black, [0.008, 0.01, 1.76], [0.81, belt - 0.004, 1.56], { r: 0, mirror: true });
  P.box(top, [0.012, 0.1, 5.2], [half + 0.025, 0.9, -0.2], { r: 0.004, mirror: true });
  for (const z of [0.62, -0.33]) P.box(M.black, [0.006, 0.6, 0.007], [half + 0.026, 0.88, z], { r: 0, mirror: true });
  P.box(M.chrome, [0.025, 0.03, 0.14], [half + 0.035, 1.07, -0.24], { r: 0.008, mirror: true });
  P.tube(M.chrome, [half + 0.01, 1.3, 0.55], [half + 0.17, 1.42, 0.5], 0.01, { mirror: true });
  P.tube(M.chrome, [half + 0.01, 1.62, 0.5], [half + 0.17, 1.52, 0.48], 0.01, { mirror: true });
  P.box(M.black, [0.03, 0.26, 0.17], [half + 0.18, 1.47, 0.48], { r: 0.015, mirror: true });
  // cab: roof, pillars, back wall, glass
  const wsB = [0.64, belt + 0.01], wsT = [0.42, 1.82], rake = Math.atan2(wsB[0] - wsT[0], wsT[1] - wsB[1]);
  const wsC = [(wsB[0] + wsT[0]) / 2, (wsB[1] + wsT[1]) / 2], wsL = Math.hypot(wsT[0] - wsB[0], wsT[1] - wsB[1]);
  P.box(top, [1.68, 0.08, 0.86], [0, 1.845, 0.03], { r: 0.04, cr: 0.03 });
  P.box(paint, [0.06, wsL, 0.07], [0.82, wsC[1], wsC[0]], { r: 0.015, rot: [-rake, 0, 0], mirror: true });
  P.box(paint, [0.06, 0.64, 0.12], [0.82, 1.5, -0.32], { r: 0.015, mirror: true });
  P.box(paint, [1.68, 0.64, 0.06], [0, 1.5, zCab + 0.01], { r: 0.02 });
  P.box(M.screen, [1.56, wsL - 0.06, 0.012], [0, wsC[1], wsC[0]], { r: 0, rot: [-rake, 0, 0] });
  P.box(M.glass, [0.012, 0.52, 0.8], [0.83, 1.48, 0.14], { r: 0, mirror: true });
  P.box(M.glass, [1.2, 0.36, 0.012], [0, 1.52, zCab - 0.025], { r: 0 });
  P.box(M.amber, [0.12, 0.04, 0.05], [0.4, 1.89, 0.42], { r: 0.01, mirror: true });
  // grille: chrome surround, egg-crate insert
  P.box(M.chrome, [1.66, 0.42, 0.04], [0, 0.93, zF + 0.02], { r: 0.015 });
  P.box(M.black, [1.1, 0.3, 0.03], [0, 0.93, zF + 0.035], { r: 0.008 });
  for (let i = -3; i <= 3; i++) P.box(M.chrome, [0.018, 0.3, 0.02], [i * 0.155, 0.93, zF + 0.045], { r: 0 });
  P.box(M.chrome, [1.1, 0.018, 0.02], [0, 0.93, zF + 0.045], { r: 0 });
  P.box(M.chrome, [0.3, 0.25, 0.03], [0.7, 0.95, zF + 0.04], { r: 0.012, mirror: true });
  P.box(M.amber, [0.16, 0.05, 0.02], [0.7, 0.8, zF + 0.04], { r: 0.008, mirror: true });
  P.box(M.plate, [0.3, 0.15, 0.012], [0, 0.72, zB - 0.04], { r: 0.005 });
  // interior: bench seat, dash
  P.box(M.black, [1.8, 0.03, 0.95], [0, 0.72, 0.12], { r: 0 });
  P.box(M.seat, [1.56, 0.13, 0.5], [0, 0.9, -0.06], { r: 0.04 });
  P.box(M.seat, [1.56, 0.56, 0.12], [0, 1.2, -0.3], { r: 0.04, rot: [-0.1, 0, 0] });
  P.box(M.black, [1.66, 0.2, 0.28], [0, 1.12, 0.5], { r: 0.035 });
  for (const x of [0.32, 0.5]) P.cyl(M.chrome, 0.05, 0.05, 0.02, [x, 1.16, 0.355], { axis: 'z', seg: 14 });
  return {
    heads: [[0.7, 0.97, zF + 0.05, 0.085]],
    tails: [[0.88, 0.99, zB - 0.035, 0.12, 0.24]], reverse: [[0.88, 0.82, zB - 0.035, 0.12, 0.07]],
    bumperF: { z: zF + 0.12, y: 0.56, w: 2.0, chrome: true }, bumperR: { z: zB - 0.1, y: 0.54, w: 2.0, chrome: true, step: true },
    spare: { x: 0, z: -2.35, mount: 'under' },
    wheel: { x: 0.42, y: 1.33, z: 0.24, tilt: 0.5 },
    frame: { x: 0.46, y: 0.56, z0: zB + 0.05, z1: zF - 0.1 },
    flaps: true, sill: 0.53, half, roofY: 1.88, roofZ: [zCab, 0.45],
  };
}

function muleBody(P, M, paint, top, spec) {
  const zf = spec.axles[0].z, zr = spec.axles[1].z;
  const half = 0.69, zFw = 0.3, zB = -1.82, belt = 1.0, yc = 0.39, ar = 0.47, fy = 0.9;
  // the tub, with its door openings and the rear arches
  const s = new THREE.Shape();
  s.moveTo(zFw, 0.5);
  s.lineTo(zFw, belt); s.lineTo(0.24, belt);
  s.quadraticCurveTo(0.2, 0.72, 0.05, 0.72); s.lineTo(-0.38, 0.72); s.quadraticCurveTo(-0.53, 0.72, -0.56, belt);
  s.lineTo(zB + 0.05, belt); s.quadraticCurveTo(zB, belt, zB, belt - 0.05);
  s.lineTo(zB, 0.5);
  arch(s, zr, yc, ar, 0.5, 0.48);
  s.lineTo(zFw, 0.5);
  P.add(paint, slab(s, half + 0.015, 0.015));
  {
    const g = new THREE.CylinderGeometry(ar - 0.01, ar - 0.01, 2 * half - 0.1, 20, 1, true, Math.PI / 2 - 1.25, 2.5); g.rotateZ(Math.PI / 2);
    P.add(M.under, g, [0, yc, zr]);
  }
  // engine bay sides and hood, between flat front fenders
  P.box(paint, [1.04, 0.36, 1.26], [0, 0.86, 0.93], { r: 0.015 });
  P.box(paint, [1.06, 0.04, 1.28], [0, 1.05, 0.93], { r: 0.015 });
  P.box(M.black, [0.03, 0.02, 0.04], [0.42, 1.075, 1.3], { r: 0.008, mirror: true });
  P.box(paint, [0.3, 0.03, 1.2], [0.67, fy, 0.94], { r: 0.01, mirror: true });
  P.box(paint, [0.3, 0.03, 0.22], [0.67, fy - 0.11, 0.25], { r: 0.01, rot: [0.75, 0, 0], mirror: true });
  P.box(paint, [0.3, 0.12, 0.03], [0.67, fy - 0.05, 1.53], { r: 0.008, mirror: true });
  P.box(M.under, [0.03, 0.42, 1.2], [0.52, 0.7, 0.94], { r: 0, mirror: true });
  P.box(M.amber, [0.07, 0.05, 0.05], [0.76, fy + 0.03, 1.45], { r: 0.01, mirror: true });
  // grille panel: a mesh insert, the lamps inboard of the fenders
  P.box(paint, [1.04, 0.44, 0.03], [0, 0.84, 1.58], { r: 0.01 });
  P.box(M.black, [0.5, 0.3, 0.02], [0, 0.82, 1.598], { r: 0.005 });
  for (let i = -5; i <= 5; i++) P.box(M.satin, [0.012, 0.3, 0.012], [i * 0.045, 0.82, 1.605], { r: 0 });
  P.box(M.plate, [0.3, 0.15, 0.012], [-0.36, 0.72, zB - 0.02], { r: 0.005 });
  // folding windscreen, canvas top on a roll bar
  const wsB = [zFw, belt + 0.02], wsT = [0.24, 1.62], rake = Math.atan2(wsB[0] - wsT[0], wsT[1] - wsB[1]);
  const wsC = [(wsB[0] + wsT[0]) / 2, (wsB[1] + wsT[1]) / 2], wsL = Math.hypot(wsT[0] - wsB[0], wsT[1] - wsB[1]);
  P.box(paint, [0.05, wsL, 0.05], [0.7, wsC[1], wsC[0]], { r: 0.012, rot: [-rake, 0, 0], mirror: true });
  P.box(paint, [1.44, 0.05, 0.05], [0, wsT[1], wsT[0]], { r: 0.012 });
  P.box(paint, [1.44, 0.06, 0.05], [0, wsB[1] + 0.02, wsB[0]], { r: 0.012 });
  P.box(M.screen, [1.34, wsL - 0.08, 0.012], [0, wsC[1], wsC[0]], { r: 0, rot: [-rake, 0, 0] });
  P.box(M.black, [0.42, 0.012, 0.012], [0.2, wsT[1] - 0.04, wsT[0] + 0.02], { r: 0, rot: [0, 0, -0.2] });
  P.path(M.black, [[0.62, belt, -0.75], [0.62, 1.6, -0.75], [-0.62, 1.6, -0.75], [-0.62, belt, -0.75]], 0.025);
  P.box(top, [1.44, 0.04, 1.86], [0, 1.69, -0.68], { r: 0.015 });
  P.box(top, [0.015, 0.64, 1.52], [0.715, 1.36, -0.82], { r: 0, mirror: true });
  P.box(top, [1.42, 0.64, 0.015], [0, 1.36, -1.6], { r: 0 });
  P.box(M.glass, [0.02, 0.24, 0.62], [0.72, 1.42, -0.92], { r: 0, mirror: true });
  P.box(M.glass, [0.9, 0.22, 0.02], [0, 1.42, -1.61], { r: 0 });
  P.box(M.black, [0.03, 0.13, 0.1], [0.74, 1.24, 0.3], { r: 0.012, mirror: true });
  // interior: buckets, bench, floor, a flat dash
  P.box(M.black, [1.36, 0.03, 2.1], [0, 0.6, -0.75], { r: 0 });
  P.box(M.seat, [0.46, 0.12, 0.46], [0.32, 0.8, -0.36], { r: 0.04, mirror: true });
  P.box(M.seat, [0.46, 0.5, 0.1], [0.32, 1.06, -0.6], { r: 0.04, rot: [-0.14, 0, 0], mirror: true });
  P.box(M.seat, [1.2, 0.12, 0.42], [0, 0.8, -1.3], { r: 0.04 });
  P.box(M.black, [1.32, 0.14, 0.1], [0, 0.94, 0.25], { r: 0.02 });
  P.cyl(M.chrome, 0.045, 0.045, 0.02, [0.32, 0.95, 0.195], { axis: 'z', seg: 14 });
  return {
    heads: [[0.38, 0.92, 1.6, 0.082]],
    tails: [[0.6, 0.86, zB - 0.02, 0.08, 0.1]], reverse: [[0.6, 0.76, zB - 0.02, 0.05, 0.05]],
    bumperF: { z: 1.66, y: 0.5, w: 1.6 }, bumperR: { z: zB - 0.06, y: 0.5, w: 0.3, ettes: 0.56 },
    spare: { x: -0.32, z: zB - 0.03, mount: 'rear' },
    wheel: { x: 0.32, y: 1.1, z: 0.04, tilt: 0.55 },
    frame: { x: 0.38, y: 0.46, z0: zB + 0.04, z1: 1.52 },
    flaps: false, sill: 0.45, half: 0.8, roofY: 1.72, roofZ: [-1.62, 0.24],
  };
}

// (a truck with a model body, render/TruckAssets.js, stands in another's built-in body until its model is loaded)
const BUILDERS = { ranger: rangerBody, hauler: haulerBody, mule: muleBody, gecko: geckoBody, trekker: trekkerBody, shepherd: shepherdBody, drover: droverBody, cruiser: droverBody, prado: droverBody, bruiser: bruiserBody, rhino: rhinoBody, thar: rangerBody, roxx: rangerBody, wrangler: muleBody, bronco: droverBody, hummer: droverBody, hummerev: haulerBody, cybertruck: haulerBody, u8: u8Body };

/**
 * A body from a real model (render/TruckAssets.js): its meshes in the body group (the model's own shapes, shared by every
 * truck of the kind and on the graphics card once; a panel gets its own copy when it is dented, applyDents), the game's
 * paint, glass and lamps on those parts. Returns the layout the rest of the truck is built around: the converter's
 * measurements and the model config's entries (tools/cars/<id>.json).
 */
function modelBody(model, asset, M, P) {
  const L = asset.layout;
  if (L.cabin && !L.interior?.replace) cabin(P, M, { ...L.cabin, side: Math.sign(L.steering?.x || 1) });   // (a model with an empty cab: seats and a dash)
  // a model whose own cockpit was unfinished (TruckAssets took it out): one built for it, fitted to it
  let cockpit = null;
  if (L.interior?.replace && L.steering) {
    const extra = [];
    cockpit = buildCockpit(L.interior, L.steering, model.spec.eye, L.roofMap ? (x, z) => roofAt(L.roofMap, x, z) : null, extra, model.spec);
    for (const m of extra) model.body.add(m);
    model.gauges = cockpit.gauges;
    model.cockpitMirror = cockpit.mirror; model.cockpitLever = cockpit.lever; model.cockpitSeat = cockpit.seat;
  }
  // (a cabin of the model's own whose dials are blank: the game's live ones on their plate)
  if (L.dials) {
    const D = L.dials, face = new THREE.Mesh(new THREE.PlaneGeometry(D.w, D.w * 0.375));
    model.gauges = new Gauges(D, model.spec.engine?.redline);
    face.material = new THREE.MeshBasicMaterial({ map: model.gauges.texture, toneMapped: false, color: 0xd0d0d0 });
    face.position.set(...D.c); face.rotation.set(D.tilt || 0, Math.PI, 0); face.userData.dials = true; model.body.add(face);
  }
  // (where its cabin is, for the paint that faces into it: a built one's, or round the driver's eyes; not a truck whose own
  // inside is bare painted steel, as the Willys', the UAZ's and the Unimog's are)
  const eye = model.spec.eye, I = L.interior || {};
  if (eye && !L.bareInside) {
    const x = Math.max(cockpit ? I.doorX + 0.1 : 0.6, (L.half || 0.9) + 0.02), top = [eye[1] - 0.12, eye[2]];
    model.uniforms.uCabin.value.set(x, cockpit ? I.floorY - 0.1 : eye[1] - 1, cockpit ? (I.rear != null ? I.rear - 0.9 : I.sideZ[0] - 0.5) : eye[2] - (model.spec.road ? 0.7 : 1.7), cockpit ? I.cowl[1] + 0.12 : eye[2] + (I.lined ?? 0.85));
    model.uniforms.uCabinTo.value.set(0, ...top);
  }
  const mats = { paint: model.paint, glass: M.glass, screen: M.screen, head_l: model.lampMats[0], head_r: model.lampMats[1], tail: model.brakeMat, reverse: model.revMat, amber: M.amber };
  // a part the model draws double-sided gets the game's material drawn from both sides too (this truck's own paint
  // and lamps turned so; a shared one through its double-sided twin)
  const clear = { tail: model.brakeGlass, reverse: model.revGlass };
  const own = new Set([model.paint, ...model.lampMats, ...model.tailMats, model.revMat, model.revGlass]);
  const both = (m) => {
    if (m.side === THREE.DoubleSide) return m;
    if (own.has(m)) { m.side = THREE.DoubleSide; return m; }
    return (m.userData.both ||= Object.assign(m.clone(), { side: THREE.DoubleSide }));
  };
  const wheel = [];                                      // (the model's own steering wheel, in its own frame)
  // the head lamps: the model's own lenses, reflectors and bulbs, in this truck's own copies of their materials that
  // glow when its lights are on (each side's apart, so a broken lamp goes dark alone: setLights)
  const lit = new Map();
  const headMat = (part) => {
    const { material: m, side } = part, key = `${side}:${m.uuid}`;
    if (!lit.has(key)) {
      const c = m.clone();
      c.emissive?.set(0xfff2c8); c.emissiveIntensity = 0;
      c.userData = { glow: m.transparent ? 1.6 : 2.6 };
      // (its glass: the light burns where the bulb is, not all over the lens)
      if (m.transparent) lampLens(c, { bulb: true, rib: 0.05 });
      // (one drawn as a plain white disc: fluted, with the bowl's shade in it)
      else if (part.disc) { lampLens(c, { bulb: true, rib: 0.3, cell: 0.012, bowl: true }); c.roughness = 0.12; c.metalness = 0; }
      lit.set(key, c); model.headMats[side].push(c);
    }
    return lit.get(key);
  };
  // a tail lamp drawn with its maker's picture of the lens: this truck's own copy, its red lit through the picture
  const tailPicture = (m) => {
    const c = m.clone(); c.emissive.set(0xff3018); c.emissiveMap = m.map; c.roughness = 0.25; c.metalness = 0; c.metalnessMap = c.roughnessMap = null; c.transparent = false; c.userData = { glow: 2.2 };
    // (its back, seen through the car from the other side: the dark housing)
    c.onBeforeCompile = (q) => { q.fragmentShader = q.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (!gl_FrontFacing) { diffuseColor.rgb = vec3(0.02); totalEmissiveRadiance = vec3(0.0); }'); };
    c.customProgramCacheKey = () => 'lamp-picture';
    model.tailMats.push(c);
    return c;
  };
  for (const part of asset.parts) {
    const g = part.geometry;
    const set = part.clear ? clear : mats;
    const mat = part.role === 'head' ? headMat(part) : part.picture ? tailPicture(part.material) : set[part.role] ? (part.doubleSided ? both(set[part.role]) : set[part.role]) : part.material;
    const m = new THREE.Mesh(g, mat);
    m.userData.role = part.role;
    m.castShadow = !mat.transparent; m.receiveShadow = !mat.transparent;
    if (part.steer) wheel.push(m); else model.body.add(m);
  }
  return {
    heads: L.heads, tails: [], reverse: [], ownLamps: true, ownBumpers: true, ownChassis: !!L.ownChassis,
    bumperF: L.bumperF, bumperR: L.bumperR, spare: L.spare || null, wheel: L.steering || null, frame: frameUnder(L),
    wheelParts: cockpit ? [cabinWheel(L.steering.r || 0.185, cockpit.look.wheel)] : wheel, wheelColumn: cockpit ? cabinColumn(cockpit.look) : null, wheelTube: cockpit ? cockpit.look.wheel.thick || 0.0165 : 0,
    flaps: !!L.flaps, sill: L.sill, half: L.half, roofY: L.roofY ?? L.bbox[1][1], coilY: L.coilY, bedZ: L.bedZ, ownSnorkel: !!L.ownSnorkel,
    roofMap: L.roofMap || null, bedRail: L.bedRail || null,
    // (the roof, for the rack and the light bar: if a layout leaves it out, from the tail to a metre short of the front
    // axle, roughly where a wagon's roof runs)
    roofZ: L.roofZ || [L.bbox[0][2] + 0.3, (L.axleZ ? L.axleZ[0] : L.bbox[1][2] - 1.2) - 1.0],
  };
}

/** A model body's frame, its rails (15 cm deep) kept under the cabin's floor: the Land Cruisers' stood up through their footwells. */
function frameUnder(L) {
  const f = L.frame, y = L.ownChassis ? null : L.interior?.floorY ?? FLOOR[L.id];
  return f && y && f.y + 0.165 > y ? { ...f, y: +(y - 0.165).toFixed(3), y0: f.y, z0: f.z0 + 0.52, z1: f.z1 - 0.12 } : f;       // (its ends drawn in, up in the body there)
}
const FLOOR = { cruiser: 0.5 };       // (a model's own cabin: its floor's height, measured)

/** A model body keeps its own bumpers: the winch hides behind the front one, its fairlead and rope showing. */
function fairlead(P, M, spec, x, winch) {
  const fl = spec.winch.fairlead, fy = fl[1] - (spec.raise || 0), fz = fl[2];      // (in the bumper's face, clear of the number plate: physics/trucks.js)
  P.box(M.black, [0.24, 0.085, 0.2], [0, fy, fz - 0.095], { r: 0.012 });              // (the winch's cradle, behind it)
  if (winch.synthetic) {
    P.box(M.alu, [0.26, 0.09, 0.025], [0, fy, fz + 0.012], { r: 0.01 });
    P.box(M.black, [0.17, 0.03, 0.03], [0, fy, fz + 0.016], { r: 0.012 });
  } else {
    P.box(M.satin, [0.28, 0.12, 0.04], [0, fy, fz + 0.02], { r: 0.01 });
    P.cyl(M.chrome, 0.018, 0.018, 0.18, [0, fy + 0.03, fz + 0.04], { axis: 'x' });
    P.cyl(M.chrome, 0.018, 0.018, 0.18, [0, fy - 0.03, fz + 0.04], { axis: 'x' });
  }
  // (the hook drawn up to it)
  P.box(M.red, [0.045, 0.075, 0.04], [0, fy - 0.012, fz + 0.052], { r: 0.012 });
  P.box(M.red, [0.045, 0.022, 0.05], [0, fy - 0.045, fz + 0.07], { r: 0.009 });
}

// ---------------------------------------------------------------- chassis, bumpers and the build's parts
function chassis(P, M, spec, x) {
  const f = x.frame, front = spec.axles[0].z, rear = spec.axles[1].z;
  // frame rails and crossmembers
  P.box(M.under, [0.07, 0.15, f.z1 - f.z0], [f.x, f.y + 0.075, (f.z0 + f.z1) / 2], { r: 0.01, mirror: true });
  for (const z of [f.z1 - 0.1, 0.6, -0.4, rear - 0.55, f.z0 + 0.1]) if (z > f.z0) P.box(M.under, [2 * f.x, 0.1, 0.08], [0, f.y + 0.06, z], { r: 0.01 });
  // engine and oil pan, gearbox, transfer case (the lowest point of the belly), fuel tank
  P.box(M.satin, [0.58, 0.42, 0.78], [0, f.y + 0.32, front - 0.12], { r: 0.05 });
  P.box(M.under, [0.44, 0.14, 0.5], [0, f.y - 0.02, front - 0.05], { r: 0.03 });
  P.box(M.under, [0.3, 0.28, 0.72], [0, f.y + 0.06, front - 0.85], { r: 0.06 });
  const belly = spec.hull[1].c[1] - spec.hull[1].h[1] - (spec.raise || 0);
  P.box(M.under, [0.36, f.y + 0.1 - belly, 0.38], [0.08, (belly + f.y + 0.1) / 2, front - 1.35 > rear + 0.6 ? front - 1.35 : 0], { r: 0.04 });
  P.box(M.under, [0.75, 0.24, 0.6], [0.2, f.y + 0.06, rear + 0.48], { r: 0.04 });
  // exhaust down the passenger side, muffler, tailpipe
  const ex = -f.x - 0.12, tailZ = x.bumperR.z + 0.12;
  const fy = f.y0 ?? f.y;
  P.path(M.rust, [[-0.2, f.y + 0.12, front - 0.3], [ex, f.y - 0.02, front - 0.75], [ex, f.y - 0.02, rear + 0.25], [ex, fy + 0.02, tailZ]], 0.028);
  P.box(M.rust, [0.22, 0.15, 0.62], [ex, f.y - 0.02, (front + rear) / 2 + 0.1], { r: 0.06 });
  // bump stops over the axles
  for (const a of spec.axles) P.box(M.rubber, [0.07, 0.07, 0.07], [a.springTrack / 2, (x.coilY ?? f.y) - 0.04, a.z], { r: 0.015, mirror: true });
  return belly;
}

function bumpers(P, M, spec, x, winch) {
  const bf = x.bumperF, br = x.bumperR, fl = spec.winch.fairlead;
  const fy = fl[1] - (spec.raise || 0), fz = fl[2];
  // front: a steel winch bumper, the winch on top in its cradle and the fairlead in the front face
  const top = bf.y + 0.17, face = Math.max(bf.z + 0.08, fz);
  P.box(M.black, [bf.w, 0.17, face - bf.z + 0.08], [0, bf.y + 0.085, (face + bf.z - 0.08) / 2], { r: 0.02 });
  P.box(M.black, [0.62, 0.04, 0.3], [0, top + 0.02, face - 0.15], { r: 0.01 });
  P.cyl(M.satin, 0.075, 0.075, 0.2, [0.33, top + 0.11, face - 0.17], { axis: 'x', seg: 14 });
  P.box(M.satin, [0.14, 0.15, 0.15], [-0.31, top + 0.11, face - 0.17], { r: 0.02 });
  P.cyl(winch.synthetic ? M.synth : M.cable, 0.07, 0.07, 0.42, [0, top + 0.11, face - 0.17], { axis: 'x', seg: 14 });
  P.cyl(M.satin, 0.085, 0.085, 0.02, [0.22, top + 0.11, face - 0.17], { axis: 'x', seg: 14, mirror: true });
  const fy2 = Math.min(fy, top - 0.06);
  if (winch.synthetic) {
    P.box(M.alu, [0.3, 0.11, 0.03], [0, fy2, face + 0.012], { r: 0.012 });
    P.box(M.black, [0.19, 0.035, 0.035], [0, fy2, face + 0.016], { r: 0.014 });
  } else {
    P.box(M.satin, [0.32, 0.14, 0.05], [0, fy2, face + 0.02], { r: 0.01 });
    P.cyl(M.chrome, 0.02, 0.02, 0.2, [0, fy2 + 0.035, face + 0.04], { axis: 'x' });
    P.cyl(M.chrome, 0.02, 0.02, 0.2, [0, fy2 - 0.035, face + 0.04], { axis: 'x' });
    P.cyl(M.chrome, 0.02, 0.02, 0.1, [0.075, fy2, face + 0.04], { mirror: true });
  }
  P.tube(winch.synthetic ? M.synth : M.cable, [0, top + 0.05, face - 0.13], [0, fy2, face], 0.01);
  P.box(M.red, [0.05, 0.08, 0.06], [0, fy2 - 0.06, face + 0.08], { r: 0.012 });
  P.box(M.red, [0.04, 0.09, 0.12], [bf.w / 2 - 0.25, bf.y - 0.02, face - 0.02], { r: 0.012, mirror: true });
  // rear bumper (or bumperettes), hitch receiver
  if (br.ettes) P.box(M.black, [0.28, 0.12, 0.12], [br.ettes, br.y + 0.06, br.z], { r: 0.02, mirror: true });
  else P.box(br.chrome ? M.chrome : M.black, [br.w, br.step ? 0.17 : 0.14, br.step ? 0.2 : 0.14], [0, br.y + 0.08, br.z], { r: br.chrome ? 0.04 : 0.02 });
  P.box(M.black, [0.07, 0.07, 0.2], [0, br.y + 0.02, br.z - 0.06], { r: 0.01 });
}

/**
 * A delivery's load in an open bed (game/Jobs.js; spec.cargo): cement bags and tea sacks lying flat, gas cylinders and
 * drums standing, loaded from the cab end, between the wheel arches, layer on layer. The bed floor about 0.48 m under
 * the rails (a pickup's bed is about half a metre deep). Design frame, stock height (the body group is raised).
 */
const CARGO_LOOK = {
  cement: { w: 0.4, d: 0.6, h: 0.14, mat: 'sack', shape: 'sack' },
  tea: { w: 0.4, d: 0.6, h: 0.18, mat: 'kraft', shape: 'sack' },
  gas: { w: 0.31, d: 0.31, h: 0.66, mat: 'cylinder', shape: 'cylinder' },          // (stood touching)
  diesel: { w: 0.6, d: 0.6, h: 0.88, mat: 'drum', shape: 'drum' },
  timber: { w: 0.15, d: 2.4, h: 0.15, mat: 'lumber', shape: 'beam', fixed: true },   // (lengthwise, past the tailgate)
};
/** Bodies whose bed rides under a hard cover (the Ram's tonneau, the Cybertruck's vault): the load goes under it, unseen. */
const COVERED_BED = new Set(['bruiser', 'cybertruck']);
function cargoParts(P, M, spec, x) {
  const c = spec.cargo, look0 = c && CARGO_LOOK[c.kind];
  if (!look0 || !spec.look?.bed || !x.bedZ || !x.bedRail || COVERED_BED.has(spec.style)) return;
  const floor = x.bedRail[1] - 0.48, half = Math.min(x.bedRail[0] - 0.1, 0.62), z1 = x.bedZ[1] - 0.08, z0 = x.bedZ[0] + 0.08;
  // (lying sacks turned whichever way puts more of them on the floor)
  const fit = (w, d) => ({ ...look0, w, d, nx: Math.max(1, Math.floor((2 * half) / w)), nz: Math.max(1, Math.floor((z1 - z0) / d)) });
  const a = fit(look0.w, look0.d), b = fit(look0.d, look0.w), look = !look0.fixed && b.nx * b.nz > a.nx * a.nz ? b : a, { nx, nz } = look;
  const n = Math.round(c.count || 1), jit = (k) => Math.sin(k * 12.9898) * 43758.5453 % 1;
  for (let k = 0; k < n; k++) {
    const layer = Math.floor(k / (nx * nz)), i = k % (nx * nz), row = Math.floor(i / nx), col = i % nx;
    const px = (col - (nx - 1) / 2) * look.w, pz = z1 - look.d / 2 - row * look.d, py = floor + look.h * (layer + 0.5);
    const yaw = jit(k) * 0.12;
    if (look.shape === 'sack') P.box(M[look.mat], [look.w * 0.94, look.h, look.d * 0.94], [px, py, pz], { r: look.h * 0.45, rot: [0, yaw, 0] });
    else if (look.shape === 'beam') {
      // longer than the bed: the front ends on the floor at the cab end, the beams resting on the closed tailgate's top
      // edge and out over it, as lumber is carried; each layer laid on the one below
      const tilt = Math.atan2(x.bedRail[1] - floor + 0.02, x.bedZ[1] - x.bedZ[0]), c = Math.cos(tilt), sn = Math.sin(tilt);
      const along = look.d / 2 + jit(k + 7) * 0.08, up = look.h * (layer + 0.5);
      P.box(M[look.mat], [look.w * 0.97, look.h * 0.97, look.d], [px, floor + along * sn + up * c, x.bedZ[1] - along * c + up * sn], { r: 0.006, rot: [tilt, 0, 0] });
    }
    else if (look.shape === 'cylinder') {
      // the domestic cylinder: a body, its shoulder and the collar that guards the valve
      P.cyl(M[look.mat], 0.155, 0.155, 0.5, [px, floor + layer * look.h + 0.29, pz], { seg: 14 });
      P.cyl(M[look.mat], 0.07, 0.155, 0.08, [px, floor + layer * look.h + 0.58, pz], { seg: 14 });
      P.cyl(M[look.mat], 0.085, 0.085, 0.07, [px, floor + layer * look.h + 0.645, pz], { seg: 12, open: true });
      P.cyl(M.black, 0.15, 0.15, 0.04, [px, floor + layer * look.h + 0.02, pz], { seg: 14 });
    } else {
      P.cyl(M[look.mat], 0.29, 0.29, 0.86, [px, py, pz], { seg: 18 });
      for (const dy of [-0.15, 0.15]) P.cyl(M[look.mat], 0.297, 0.297, 0.025, [px, py + dy, pz], { seg: 18 });     // the rolling hoops
    }
  }
}

/** Trucks whose light bar is four round driving lamps, as in their day; the others carry a slim LED one. */
const ROUND_LAMPS = new Set(['ranger', 'hauler', 'mule', 'gecko', 'drover', 'hummer', 'rhino', 'gclass']);
const mix = (a, b, t) => a + (b - a) * t;
/** A height out of measured [z, height] pairs (render/partMounts.js), at z. */
function heightAt(list, z) {
  if (z <= list[0][0]) return list[0][1];
  for (let i = 1; i < list.length; i++) if (z <= list[i][0]) return mix(list[i - 1][1], list[i][1], (z - list[i - 1][0]) / (list[i][0] - list[i - 1][0]));
  return list[list.length - 1][1];
}

/**
 * The build's add-ons (design frame, stock height: the body group is raised), each where the body has a place for it, as
 * measured on it (render/partMounts.js); a body the game draws itself has its places in its own numbers.
 */
export function buildParts(P, M, spec, x, base, lightBar) {
  const b = spec.build || {}, raise = spec.raise || 0, at = PART_MOUNTS[spec.style] || {};
  if (spec.snorkel && !x.ownSnorkel) snorkel(P, M, spec, x, at.snorkel, raise);
  if (b.rack) roofRack(P, M, spec, x, base, b.rack, at, raise);
  if (spec.lightBar) roofLights(P, M, spec, x, at.brow, lightBar);
  // armour: skid plates under the engine, gearbox and tank; rock sliders along the sills
  if (b.armor) {
    const belly = spec.hull[1].c[1] - spec.hull[1].h[1] - raise;
    const front = spec.axles[0].z, rear = spec.axles[1].z;
    P.box(M.alu, [0.78, 0.012, front - 0.25 - (rear + 0.9)], [0, belly - 0.008, (front - 0.25 + rear + 0.9) / 2], { r: 0.004 });
    P.box(M.alu, [0.8, 0.012, 0.66], [0.2, x.frame.y - 0.08, rear + 0.48], { r: 0.004 });
  }
  if (spec.sliders) {
    const sl = spec.hull[spec.hull.length - 1], y = sl.c[1] - raise, xs = sl.h[0] - 0.02, z0 = sl.c[2] - sl.h[2], z1 = sl.c[2] + sl.h[2];
    P.path(M.satin, [[xs - 0.1, y + 0.02, z0 - 0.02], [xs, y, z0 + 0.12], [xs, y, z1 - 0.12], [xs - 0.1, y + 0.02, z1 + 0.02]], 0.035, { mirror: true });
    for (let i = 0; i < 3; i++) { const z = z0 + 0.2 + (z1 - z0 - 0.4) * i / 2; P.tube(M.satin, [xs, y, z], [x.frame.x + 0.04, x.frame.y + 0.05, z], 0.022, { mirror: true }); }
  }
  // the big-block swap gets a hood scoop, lying along the bonnet; a tuned or swapped engine a bright tip on the exhaust the
  // game draws (a model with its own keeps its own, and electric motors have none)
  if (/big-block/.test(spec.engine?.name || '')) {
    const H = at.hood, hy = H ? H[1][1] : spec.hull[0].c[1] + spec.hull[0].h[1] - raise, hz = H ? H[1][0] : spec.axles[0].z + 0.1, lean = H ? Math.atan2(H[2][1] - H[0][1], H[0][0] - H[2][0]) : 0;
    P.box(M.black, [0.46, 0.08, 0.6], [0, hy + 0.025, hz], { r: 0.03, rot: [lean, 0, 0] });
    P.box(M.satin, [0.38, 0.04, 0.02], [0, hy + 0.035 - Math.sin(lean) * 0.3, hz + Math.cos(lean) * 0.3], { r: 0.008, rot: [lean, 0, 0] });
  }
  if (b.engine && !x.ownChassis && !spec.engine?.electric) P.cyl(M.chrome, 0.037, 0.037, 0.16, [-x.frame.x - 0.12, (x.frame.y0 ?? x.frame.y) + 0.02, x.bumperR.z + 0.14], { axis: 'z', seg: 14 });
  // onboard air: a tank on the frame
  if (spec.tyre.compressor) P.cyl(M.alu, 0.07, 0.07, 0.5, [x.frame.x + 0.12, x.frame.y + 0.04, 0.05], { axis: 'z', seg: 14 });
}

/**
 * A snorkel: a moulded duct lying on the wing, a pipe from it up the windscreen pillar, clamped to it, and the ram head over the
 * roof's corner, facing ahead. On the side the truck's own stands (spec.intake). f: { wing, foot, top } measured on the body.
 */
function snorkel(P, M, spec, x, f, raise) {
  const s = Math.sign(spec.intake[0]) || -1, r = 0.04;
  if (!f) {
    // (a body of the game's own: up its pillar as its numbers have it)
    const [sx, sy0, sz] = spec.intake, sy = sy0 - raise, belt = spec.hull[0].c[1] + spec.hull[0].h[1] - raise;
    f = { wing: [[-Math.abs(sx) + 0.06, belt - 0.14, sz + 0.5], [-Math.abs(sx) + 0.06, belt - 0.14, sz + 0.3]], foot: [-Math.abs(sx) + 0.05, belt, sz + 0.14], top: [-Math.abs(sx) + 0.1, sy - 0.14, sz - 0.1] };
  }
  const on = ([a, y, z], out) => [s * (Math.abs(a) + out), y, z], [w0, w1] = f.wing, up = (t) => f.foot.map((v, i) => mix(v, f.top[i], t));
  // on the wing: a flat duct along it, its front end rounded off into the body
  const long = Math.hypot(w0[0] - w1[0], w0[2] - w1[2]) + 0.12, yaw = Math.atan2((Math.abs(w0[0]) - Math.abs(w1[0])) * s, w0[2] - w1[2]);
  P.box(M.black, [0.055, 0.12, long], on([(Math.abs(w0[0]) + Math.abs(w1[0])) / 2, (w0[1] + w1[1]) / 2, (w0[2] + w1[2]) / 2 - 0.02], 0.02), { r: 0.026, rot: [0, yaw, 0] });
  const head = [Math.abs(f.top[0]), f.top[1] + 0.09, f.top[2] - 0.03];
  P.path(M.black, [on([w0[0], w0[1] + 0.01, mix(w0[2], w1[2], 0.55)], 0.028), on([w1[0], w1[1] + 0.02, w1[2] - 0.05], 0.034), on(up(0.06), r + 0.002), on(up(0.5), r + 0.002), on(up(1), r + 0.002), on([head[0], head[1] + 0.02, head[2]], r + 0.002)], r, { seg: 14 });
  // clamps to the pillar
  for (const t of [0.3, 0.82]) { const q = up(t); P.box(M.satin, [0.05, 0.03, 0.095], on(q, 0.018), { r: 0.008 }); }
  // the head: a mushroom of a box, its mouth ahead with a mesh in it
  const [hx, hy, hz] = on(head, r + 0.002);
  P.box(M.black, [0.125, 0.135, 0.17], [hx, hy + 0.055, hz + 0.02], { r: 0.035 });
  P.box(M.satin, [0.09, 0.085, 0.016], [hx, hy + 0.06, hz + 0.105], { r: 0.008 });
  for (const dy of [0.036, 0.06, 0.084]) P.box(M.black, [0.09, 0.007, 0.02], [hx, hy + dy, hz + 0.108], { r: 0.002 });
}

/** The lights over the windscreen: along the roof's front edge, a finger over it, following it where it curves. brow: { z, hw, y } measured. */
function roofLights(P, M, spec, x, brow, lens) {
  const z = brow ? brow.z : x.roofZ[1] - 0.05, hw = Math.min(brow ? brow.hw : x.half - 0.22, 0.62), Y = brow ? brow.y : Array(5).fill(x.roofY), top = Math.max(...Y);
  const under = (px) => heightAt(Y.map((h, i) => [(i / 2 - 1) * (brow ? brow.hw : hw), h]), px);
  const round = ROUND_LAMPS.has(spec.style), y = top + (round ? 0.035 : 0.045);
  // its feet, down to the roof
  for (const px of [-hw + 0.05, hw - 0.05]) { const h = under(px); P.box(M.black, [0.045, y - h + 0.02, 0.06], [px, (y + h) / 2, z], { r: 0.008 }); P.box(M.rubber, [0.07, 0.012, 0.09], [px, h + 0.006, z], { r: 0.004 }); }
  if (round) {
    P.tube(M.black, [-hw, y, z], [hw, y, z], 0.016);
    const n = 4, gap = (2 * hw - 0.2) / (n - 1), r = Math.min(0.075, gap * 0.42);
    for (let i = 0; i < n; i++) {
      const lx = -hw + 0.1 + gap * i;
      P.cyl(M.black, r, r * 0.72, 0.075, [lx, y + r + 0.008, z + 0.018], { axis: 'z', seg: 18 });
      P.cyl(M.chrome, r * 1.02, r * 1.02, 0.012, [lx, y + r + 0.008, z + 0.056], { axis: 'z', seg: 18 });
      P.cyl(lens, r * 0.88, r * 0.88, 0.014, [lx, y + r + 0.008, z + 0.06], { axis: 'z', seg: 18 });
    }
  } else {
    P.box(M.black, [2 * hw, 0.062, 0.07], [0, y + 0.025, z], { r: 0.016 });
    P.box(lens, [2 * hw - 0.07, 0.036, 0.012], [0, y + 0.026, z + 0.034], { r: 0.004 });
    for (let i = 1; i < 6; i++) P.box(M.black, [0.012, 0.04, 0.016], [-hw + 2 * hw * i / 6, y + 0.026, z + 0.035], { r: 0.002 });
  }
}

/**
 * The rack: a tubular basket on the roof, its feet on it where it is (the layout's roofMap, tools/racks.py); on a road car a low one,
 * as the 911 Dakar carries; on a pickup over the bed: on legs from its rails to a hand over a drum's height, or, where the bed is
 * closed by a hard cover, low along the cover, sloping as it does. kind 2: loaded with fuel, water, a case, a jack and a spare.
 */
function roofRack(P, M, spec, x, base, kind, at, raise) {
  const bed = !!spec.look?.bed && !!x.bedZ, covered = bed && COVERED_BED.has(spec.style), road = !!spec.road;
  let zA, zB, hw, low = null, yA, yB, feet = null;
  if (bed) {
    zA = x.bedZ[0] + 0.1; zB = x.bedZ[1] - 0.05; hw = (x.bedRail ? x.bedRail[0] : x.half - 0.14) - (covered ? 0.12 : 0);
    const rail = x.bedRail ? x.bedRail[1] : spec.hull[0].c[1] + spec.hull[0].h[1] - raise; low = (z) => (at.bed ? heightAt(at.bed, z) : rail);
    const up = covered ? 0.1 : Math.min(0.46, x.roofY + 0.02 - rail);
    yA = low(zA) + up; yB = (covered ? low(zB) : low(zA)) + up;
  } else {
    zA = Math.max(x.roofZ[0] + 0.08, base.rackZ - 0.9); zB = Math.min(x.roofZ[1] - 0.08, base.rackZ + 0.9);
    if (spec.lightBar) zB = Math.min(zB, (at.brow ? at.brow.z : x.roofZ[1]) - 0.16);
    feet = x.roofMap ? [zA + 0.1, zB - 0.1].map((z) => roofFoot(x.roofMap, z)) : null;
    hw = feet ? Math.min(feet[0].x, feet[1].x) : Math.min(0.7, x.half - 0.08);
    const up = road ? 0.045 : 0.075; yA = yB = (feet ? Math.max(feet[0].y, feet[1].y) : x.roofY) + up;
  }
  const y = (z) => mix(yA, yB, (z - zA) / (zB - zA)), long = zB - zA, zc = (zA + zB) / 2, lean = Math.atan2(yB - yA, long), wall = road ? 0.06 : 0.1, T = road ? 0.013 : 0.018;
  // something standing on it: at (px, z), h over its floor, lying along it
  const stand = (px, h, z) => [px, y(z) + h * Math.cos(lean), z - h * Math.sin(lean)], rot = [-lean, 0, 0];
  const loop = (h) => [[hw, y(zA) + h, zA], [hw, y(zB) + h, zB], [-hw, y(zB) + h, zB], [-hw, y(zA) + h, zA], [hw, y(zA) + h, zA]];
  P.path(M.black, loop(0), T); P.path(M.black, loop(wall), T * 0.8);
  const n = Math.max(3, Math.round(long / 0.32));
  for (let i = 0; i <= n; i++) { const z = mix(zA, zB, i / n); P.tube(M.black, [hw, y(z), z], [-hw, y(z), z], T * 0.7); if (i % 2 === 0) P.tube(M.black, [hw, y(z), z], [hw, y(z) + wall, z], T * 0.6, { mirror: true }); }
  if (bed) {
    // its legs, each on a clamp on the rail; braced on an open bed
    const zs = [zA + 0.08, zc, zB - 0.08];
    for (const z of zs) {
      P.box(M.black, [0.05, y(z) - low(z), 0.05], [hw, (y(z) + low(z)) / 2, z], { r: 0.008, mirror: true });
      P.box(M.black, [0.08, 0.03, 0.13], [hw, low(z) + 0.012, z], { r: 0.008, mirror: true });
    }
    if (!covered) for (const [a, c] of [[zs[0], zs[1]], [zs[2], zs[1]]]) P.tube(M.black, [hw, low(a) + 0.05, a], [hw, y(c) - 0.03, c], 0.011, { mirror: true });
  } else if (feet) {
    // towers from the roof up to the basket, a pad under each
    for (const f of feet) for (const s of [1, -1]) {
      const fy = roofAt(x.roofMap, s * hw, f.z) ?? f.y;
      P.box(M.black, [0.045, y(f.z) - fy, 0.055], [s * hw, (y(f.z) + fy) / 2, f.z], { r: 0.008 });
      P.box(M.rubber, [0.085, 0.016, 0.12], [s * hw, fy + 0.008, f.z], { r: 0.005 });
    }
  } else for (const z of [zA + 0.1, zB - 0.1]) P.box(M.black, [0.06, 0.1, 0.06], [hw - 0.02, yA - 0.05, z], { r: 0.01, mirror: true });
  if (kind !== 2) return;
  // the load: three cans side by side at the tail, a case strapped down before them, a jack along the side, and a spare lying ahead of
  // it all, where there is the length for it and it is no truck's great wheel
  // (an electric truck has no use for fuel: water, and a second case)
  const ev = !!spec.engine?.electric;
  for (let i = 0; i < (ev ? 2 : 3); i++) jerryCan(P, M, i === 2 ? M.red : ev ? M.alu : M.olive, (h, z, dx = 0) => stand(hw - 0.14 - i * 0.19 + dx, h, z), zA + 0.31, rot);
  const t = spec.tyre, spare = t.radius <= 0.47 && long > 2 * t.radius + 0.95;
  const cases = [[spare ? -hw + 0.36 : -0.12, spare ? zA + 0.27 : zB - 0.3]]; if (ev) cases.push([-hw + 0.38, zA + 0.3]);
  for (const [cx, cz] of cases) {
    P.box(ev ? M.black : M.alu, [0.52, 0.24, 0.4], stand(cx, 0.135, cz), { r: 0.014, rot });
    for (const dx of [-0.16, 0.16]) P.box(ev ? M.satin : M.black, [0.035, 0.25, 0.41], stand(cx + dx, 0.136, cz), { r: 0.006, rot });
  }
  const jack = Math.min(1.15, long - 0.16);
  P.box(M.red, [0.035, 0.06, jack], stand(-hw + 0.06, 0.05, zc), { r: 0.006, rot }); P.box(M.black, [0.06, 0.08, 0.12], stand(-hw + 0.065, 0.055, zc + jack * 0.3), { r: 0.01, rot });
  if (spare) {
    const at0 = stand(0.03, t.width / 2 + 0.012, zB - t.radius - 0.06), flat = (g) => g.rotateZ(Math.PI / 2).rotateX(-lean);
    P.add(M.tire, flat(tireGeometry(t.radius, t.width, t.tread).clone()), at0);
    P.add(M.steel || M.satin, flat(new THREE.CylinderGeometry(t.radius * 0.6, t.radius * 0.6, t.width * 0.5, 24).rotateZ(Math.PI / 2)), at0);
    P.tube(M.black, stand(-hw, 0.1, zB - t.radius - 0.06), stand(hw, 0.1, zB - t.radius - 0.06), 0.008);
  }
}

/** A twenty-litre can lying in a rack: its ribs, its three handles and its cap. put(h, z, dx): a place on the rack. */
function jerryCan(P, M, mat, put, z, rot) {
  P.box(mat, [0.165, 0.33, 0.44], put(0.175, z), { r: 0.028, rot });
  for (const dy of [0.1, 0.25]) P.box(mat, [0.173, 0.03, 0.36], put(dy, z), { r: 0.008, rot });
  for (const dx of [-0.045, 0, 0.045]) P.box(mat, [0.016, 0.022, 0.15], put(0.362, z + 0.02, dx), { r: 0.006, rot });
  for (const dz of [-0.05, 0.09]) P.box(mat, [0.11, 0.03, 0.018], put(0.35, z + dz), { r: 0.006, rot });
  P.box(M.black, [0.05, 0.035, 0.05], put(0.352, z - 0.15), { r: 0.012, rot });
}

/** The driver's seat (render/Seats.js), the roof's height over his head with it: the cabin the game built's, the model's own, or one a man would have there. */
function driverSeat(model, asset, spec, hip) {
  const e = spec.eye, map = asset?.layout.roofMap;
  const s = model.cockpitSeat || (asset && !asset.layout.interior?.replace && OWN_SEATS[asset.id]) || { y: e[1] - 0.755, z: hip - 0.17, lean: 0.28, floor: e[1] - (spec.road ? 0.95 : 1.08) };
  if (s.open || !map) return s;
  // (over a head at z: it slopes down to the windscreen, and he may sit well ahead of the cab view's eyes)
  const over = (z) => { const ys = [-0.12, 0, 0.12].flatMap((dx) => [-0.12, 0].map((dz) => roofAt(map, e[0] + dx, z + dz))).filter((y) => y != null); return ys.length ? Math.min(...ys) : null; };
  const roof = over(e[2]);
  return roof != null ? { ...s, roof, over } : s;
}

/** Half the cabin's width (m) at the driver's head: as far out as there is roof over it; null if that isn't known. */
function cabinHalf(asset, spec) {
  const map = asset?.layout.roofMap; if (!map) return null; const z = spec.eye[2]; let out = null; for (let x = 0.2; x < 1.1; x += 0.02) if (roofAt(map, Math.sign(-spec.eye[0]) * x, z) != null) out = x; return out;
}

/** The roof's height (m) at (x, z) from a layout's roofMap (tools/racks.py), or null off the roof. */
function roofAt(map, x, z) {
  map.rows ||= map.h.map((r) => r.split(' ').map((v) => (v === '-' ? null : v / 100)));
  const fx = (x - map.x0) / map.d, fz = (z - map.z0) / map.d, ix = Math.floor(fx), iz = Math.floor(fz);
  let s = 0, w = 0;
  for (const [i, k, wt] of [[ix, iz, (1 - fx + ix) * (1 - fz + iz)], [ix + 1, iz, (fx - ix) * (1 - fz + iz)], [ix, iz + 1, (1 - fx + ix) * (fz - iz)], [ix + 1, iz + 1, (fx - ix) * (fz - iz)]]) {
    const v = map.rows[k]?.[i];
    if (v != null && wt > 0) { s += v * wt; w += wt; }
  }
  return w > 0.05 ? s / w : null;
}

/** Where a roof rack's foot goes at one end: inside the roof's edges there (no wider than a rack is), on the roof. */
function roofFoot(map, z) {
  map.rows ||= map.h.map((r) => r.split(' ').map((v) => (v === '-' ? null : v / 100)));
  const row = map.rows[Math.min(map.nz - 1, Math.max(0, Math.round((z - map.z0) / map.d)))] || [];
  let edge = Infinity;
  for (const dir of [1, -1]) {
    let out = 0;
    row.forEach((v, i) => { const xx = map.x0 + i * map.d; if (v != null && xx * dir > out) out = xx * dir; });
    edge = Math.min(edge, out);
  }
  const x = Math.max(0.3, Math.min(0.7, edge - 0.1));
  return { x, z, y: Math.max(roofAt(map, x, z) ?? 0, roofAt(map, -x, z) ?? 0) };
}

// ---------------------------------------------------------------- the model
const UP = new THREE.Vector3(0, 1, 0);

export class TruckModel {
  /** opts.plate: its number plate (game/plateOf.js), or null; opts.driver: who drives (game/Drivers.js), 'nobody' (yet: setDriver), or false for no one in the driver's seat (the garage). */
  constructor(spec, paintHex = 0xb5532c, opts = {}) {
    const M = shared();
    this.spec = spec;
    this.uniforms = {
      uDirt: { value: 0 }, uDirtWet: { value: 1 }, uScr: { value: new THREE.Vector4() }, uWipe: { value: new THREE.Vector3() }, uPane: { value: new THREE.Vector2(1, 1) },
      uArch: { value: Array.from({ length: 6 }, () => new THREE.Vector4(-100, 0, 0.1, 0)) },     // (each wheel: its hub's height and way along, radius)
      uCabin: { value: new THREE.Vector4(0, 0, 0, 0) }, uCabinTo: { value: new THREE.Vector3() },   // (where its cabin is: lined inside)
      uSeat: { value: 0 },                                                                          // (seen from the driver's seat)
      uDust: { value: 0 }, uWorn: { value: 0 }, uStick: { value: null }, uStickAt: { value: new THREE.Vector4(1, 0, 0, 1) }, uStickW: { value: new THREE.Vector2(1, 1) },
    };
    this.paint = paintMaterial(paintHex, this.uniforms);
    const look = spec.look || {}, canvasTop = look.top === 'canvas';
    this.top = look.top === 'paint' ? this.paint : look.top === 'black'
      ? new THREE.MeshPhysicalMaterial({ color: 0x141416, roughness: 0.4, metalness: 0.1, clearcoat: 0.6, clearcoatRoughness: 0.2 })
      : new THREE.MeshStandardMaterial({ color: canvasTop ? 0x8f8467 : 0xece6d6, roughness: canvasTop ? 0.95 : 0.45, metalness: canvasTop ? 0 : 0.15 });
    this.lightMat = new THREE.MeshStandardMaterial({ color: 0xfff6dc, emissive: 0xfff2c8, emissiveIntensity: 0.15, roughness: 0.15 });
    this.barMat = new THREE.MeshStandardMaterial({ color: 0xfff6dc, emissive: 0xfff2c8, emissiveIntensity: 0.1, roughness: 0.15 });
    this.brakeMat = lampLens(new THREE.MeshStandardMaterial({ color: 0x86120c, emissive: 0xff0602, emissiveIntensity: 0.01, roughness: 0.18 }));
    // (the same over a lamp the model has insides to: red glass, and clear)
    this.brakeGlass = lampLens(new THREE.MeshStandardMaterial({ color: 0x86120c, emissive: 0xff0602, emissiveIntensity: 0.01, roughness: 0.1, transparent: true, opacity: 0.62, depthWrite: false }), { rib: 0.1 });
    this.tailMats = [this.brakeMat, this.brakeGlass];
    this.revMat = new THREE.MeshStandardMaterial({ color: 0xd8d8d0, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.3 });
    this.revGlass = lampLens(new THREE.MeshStandardMaterial({ color: 0xdfe3e6, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.1, transparent: true, opacity: 0.35, depthWrite: false }), { rib: 0.1 });
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);
    const cgY = spec.cgHeight, cgZ = spec.cgZ || 0, raise = spec.raise || 0;
    this.body.position.set(0, raise - cgY, -cgZ);           // design frame (stock height) -> CG frame, lifted
    this.bodyOffset = this.body.position.clone();
    const t = spec.tyre, R = t.radius, Wt = t.width;
    const base = { rackZ: spec.rackZ ?? -0.8 };
    const rimR = (t.rim || (t.size >= 37 ? 17 : 15)) * IN / 2 + 0.03;
    const alloy = !!look.alloy;                                     // the truck's alloys (beadlocks are a ring bolted round them: beadRing)
    const rimModel = truckAsset(spec.style)?.rim.length ? truckAsset(spec.style) : null;
    // the model's own rim (unit radius, face to +x), to the rim's size: a whole rim (barrel and face) across the tyre's
    // bead, centred; a rim's face alone (the spokes, as some models draw it) as modelled, out at the tyre's outer bead,
    // with a barrel behind it (stretched across the bead, a face stood out from the tyre like a spacer)
    const modelRim = () => {
      const g = new THREE.Group(), [x0, x1] = rimModel.rimX, bead = Wt * 0.42;
      for (const r of rimModel.rim) { const m = new THREE.Mesh(r.geometry, r.material); m.castShadow = true; g.add(m); }
      if ((x1 - x0) * rimR < bead) {
        g.scale.setScalar(rimR);
        g.position.x = bead - x1 * rimR;
        const barrel = new THREE.Mesh(RIM_BARREL, M.alloyDark.userData.both ||= Object.assign(M.alloyDark.clone(), { side: THREE.DoubleSide }));
        barrel.scale.x = 2 * bead / rimR;
        barrel.position.x = -g.position.x / rimR;
        g.add(barrel);
      } else {
        const sx = 2 * bead / (x1 - x0);
        g.scale.set(sx, rimR, rimR);
        g.position.x = -(x0 + x1) / 2 * sx;
      }
      // (in a group of its own: turned to face out on the right, or stood up as the spare, it keeps its offset)
      return new THREE.Group().add(g);
    };

    // ---- body, chassis, bumpers, build
    const P = new PartList();
    this.lampMats = [this.lightMat, this.lightMat.clone()];           // left (+x), right
    this.headMats = [[], []];                                         // a model body's own head lamps, left and right
    const asset = truckAsset(spec.style);
    this.modelBody = !!asset; if (asset) { holdAsset(asset.id); this.holds = asset.id; }
    // (a body of its own until the model comes: a road car's a generic coupe, another truck's a wagon)
    const x = asset ? modelBody(this, asset, M, P) : (BUILDERS[spec.style] || (spec.road ? coupeBody : droverBody))(P, M, this.paint, this.top, spec);
    this.layout = x;
    if (!x.ownChassis) chassis(P, M, spec, x);
    // (a road car's recovery rope goes on its tow eye: no winch bumper, no fairlead)
    if (!spec.road) { if (x.ownBumpers) { if (opts.plate !== 'off') fairlead(P, M, spec, x, spec.winch || {}); } else bumpers(P, M, spec, x, spec.winch || {}); }
    buildParts(P, M, spec, x, base, this.barMat);
    cargoParts(P, M, spec, x);
    this.lamps = [];
    for (const [hx, hy, hz, hr] of x.ownLamps ? [] : x.heads) {
      [1, -1].forEach((sx, side) => {
        const lamp = new THREE.Mesh(new THREE.CylinderGeometry(hr, hr, 0.03, 18).rotateX(Math.PI / 2), this.lampMats[side]);
        lamp.position.set(sx * hx, hy, hz);
        this.lamps.push(lamp);
      });
      const g = new THREE.TorusGeometry(hr + 0.008, 0.013, 6, 18); P.add(M.chrome, g, [hx, hy, hz + 0.012], null, true);
    }
    for (const [lx, ly, lz, lw, lh, side] of x.tails) P.box(this.brakeMat, side ? [0.02, lh, lw] : [lw, lh, 0.02], [lx, ly, lz], { r: 0.005, mirror: true });
    for (const [lx, ly, lz, lw, lh, side] of x.reverse) P.box(this.revMat, side ? [0.02, lh, lw] : [lw, lh, 0.02], [lx, ly, lz], { r: 0.005, mirror: true });
    // mud flaps behind the rear tyres
    if (x.flaps) P.box(M.rubber, [Wt + 0.04, 0.3, 0.012], [spec.axles[1].track / 2, x.sill - 0.08, spec.axles[1].z - 0.58], { r: 0, mirror: true });
    // the spare: on a swing-out carrier at the back, or under the bed
    if (x.spare) {
      const tg = tireGeometry(R, Wt, t.tread, rimR).clone(), rg = rimGeometry(rimR, Wt, t.beadlock).clone();
      let pos;
      if (x.spare.mount === 'under') { tg.rotateZ(Math.PI / 2); rg.rotateZ(Math.PI / 2); pos = [x.spare.x, x.frame.y - Wt / 2 + 0.06, x.spare.z]; } else if (x.spare.mount === 'bed') {
        tg.rotateZ(Math.PI / 2); rg.rotateZ(Math.PI / 2); pos = [x.spare.x, x.spare.y + Wt / 2, x.spare.z];
      } else {
        tg.rotateY(Math.PI / 2); rg.rotateY(Math.PI / 2);
        pos = [x.spare.x, x.spare.y ?? Math.max(x.sill + R + 0.12, 0.98), x.spare.z - Wt / 2 - 0.05];
        P.box(M.black, [0.06, 0.4, 0.06], [x.spare.x, pos[1] - 0.12, x.spare.z - 0.02], { r: 0.01 });
      }
      P.add(M.tire, tg, pos);
      if (rimModel) {
        const sg = modelRim();
        if (x.spare.mount === 'under' || x.spare.mount === 'bed') sg.rotation.z = Math.PI / 2; else sg.rotation.y = Math.PI / 2;      // (face out the back)
        sg.position.set(...pos);
        this.spareRim = sg;
        // (it gets what the bodywork gets, thrown up behind the truck)
        this.spareMats = [];
        sg.traverse((o) => { if (o.isMesh) { o.material = rimMaterial(o.material, { uMud: this.uniforms.uDirt, uMudTint: { value: MUD_TINT } }, 1); this.spareMats.push(o.material); } });
        rg.dispose();
      } else if (alloy) { const [ab, ad] = alloyGeometry(rimR, Wt); const b2 = ab.clone(), d2 = ad.clone(); for (const g of [b2, d2]) g.rotateY(Math.PI / 2); P.add(M.alloy, b2, pos); P.add(M.alloyDark, d2, pos); rg.dispose(); } else P.add(t.beadlock ? M.bead : M.steel, rg, pos);
    }
    P.build(this.body);
    // (number plates, in a world that has its own: opts.plate, game/plateOf.js; the ones the model came with off. 'off': only that, and no winch's fairlead: for tools/plates.cjs, which measures the bare car)
    if (opts.plate) {
      dropOwnPlates(spec.id, this.body);
      if (opts.plate !== 'off') this.body.add(this.plates = makePlates(spec.id, opts.plate, (m) => rimMaterial(m, { uMud: this.uniforms.uDirt, uMudTint: { value: MUD_TINT } }, 1)));
    }
    for (const l of this.lamps) this.body.add(l);
    if (this.spareRim) this.body.add(this.spareRim);
    // this truck's own glass, so it can crack and shatter, and show the mud it picks up (glassMaterial): the windscreen
    // (laminated: it crazes) and the side and back windows (toughened: they burst). (Not a screen in the dash: it has the
    // windscreen's material too.)
    const wide = (m) => { m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox; return b.max.x - b.min.x > 0.5; };
    const screens = this.body.children.filter((m) => m.isMesh && (m.material === M.screen || (M.screen.userData.both && m.material === M.screen.userData.both)) && wide(m));
    if (screens.length) {
      this.screen = glassMaterial(M.screen, this.uniforms, true);
      // (a picture on it from the start, plain white: with none, the one of the cracks made it another shader, built as it cracked)
      this.screen.map = PLAIN;
      // (drawn from both sides, so its mud shows from the cab: unless it is a slab with an inside face of its own)
      const slab = screens.some((m) => {
        const n = m.geometry.attributes.normal;
        let out = 0, inn = 0;
        for (let i = 0; n && i < n.count; i++) { const z = n.getZ(i); if (z > 0.3) out++; else if (z < -0.3) inn++; }
        return out > 0 && inn > 0;
      });
      if (screens.some((m) => m.material.side === THREE.DoubleSide) || !slab) this.screen.side = THREE.DoubleSide;
      // the parts lose their texture coordinates when merged: map the cracks and the mud across the windscreen (all its
      // panes), flat on from the front; and how big it is, along the glass, for the wipers' sweep (its panes alone: the
      // glass facing forward, up by its top edge and not far ahead of it, for a model may have lamp lenses in with it)
      const box = new THREE.Box3(), all = new THREE.Box3(), q = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3();
      for (const sm of screens) { sm.updateMatrix(); all.expandByObject(sm); }
      let topZ = -Infinity;
      const each = (fn) => {
        for (const sm of screens) {
          const p = sm.geometry.attributes.position, nr = sm.geometry.attributes.normal;
          nm.getNormalMatrix(sm.matrix);
          for (let i = 0; i < p.count; i++) {
            q.fromBufferAttribute(p, i).applyMatrix4(sm.matrix);
            if (!nr || Math.abs(n.fromBufferAttribute(nr, i).applyMatrix3(nm).normalize().z) >= 0.35) fn(q);
          }
        }
      };
      each((v) => { if (v.y > all.max.y - 0.1) topZ = Math.max(topZ, v.z); });
      // (a long flat one runs farther ahead of its top edge than most: only that edge was found, and with a pane a centimetre high the least mud, and
      // none, covered all of it: black from inside)
      for (const ahead of [0.6, 1, 1.6]) { box.makeEmpty(); each((v) => { if (v.y > all.max.y - 0.9 && v.z < topZ + ahead) box.expandByPoint(v); }); if (box.max.y - box.min.y > 0.25) break; }
      if (box.isEmpty()) box.copy(all);
      const W = box.max.x - box.min.x || 1, H = box.max.y - box.min.y || 1;
      this.uniforms.uPane.value.set(W, Math.hypot(H, box.max.z - box.min.z));
      for (const sm of screens) {
        sm.material = this.screen;
        const g = sm.geometry, p = g.attributes.position, uv = new Float32Array(p.count * 2);
        for (let i = 0; i < p.count; i++) {
          q.fromBufferAttribute(p, i).applyMatrix4(sm.matrix);
          uv[i * 2] = (q.x - box.min.x) / W;
          uv[i * 2 + 1] = (q.y - box.min.y) / H;
        }
        g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      }
    }
    // (meshes only: a group has no material, and the two-sided glass (userData.both) is made only once a body asks for
    // it, so before then undefined === undefined took a group for glass: the Willys, first built on a page, threw here)
    this.glassMeshes = this.body.children.filter((m) => m.isMesh && (m.material === M.glass || (M.glass.userData.both && m.material === M.glass.userData.both)));
    const glassOwn = new Map();
    for (const gm of this.glassMeshes) {
      if (!glassOwn.has(gm.material)) glassOwn.set(gm.material, glassMaterial(gm.material, this.uniforms, false));
      gm.material = glassOwn.get(gm.material);
    }
    this.glassMats = [...glassOwn.values()];
    this.dentMeshes = this.body.children.filter((m) => m.isMesh && !m.material.transparent);
    this.rimR = rimR;

    // ---- steering wheel (turns with the front wheels): the model's own, cut out of its dash (render/TruckAssets.js),
    // or one built here for a model with an empty cab
    if (x.wheel) {
      const w = x.wheel, g = new THREE.Group();
      g.position.set(w.x, w.y, w.z);
      g.rotation.set(w.tilt, w.yaw || 0, 0, 'YXZ');
      this.steeringWheel = new THREE.Group();
      if (x.wheelParts?.length) { this.steeringWheel.add(...x.wheelParts); if (x.wheelColumn) g.add(x.wheelColumn); }
      else {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.016, 8, 24), M.black);
        const spokes = new THREE.Mesh(mergeGeometries([0, 2.1, 4.2].map((a) => clean(new THREE.BoxGeometry(0.17, 0.02, 0.012).translate(0.085, 0, 0).rotateZ(a + Math.PI / 2)))), M.satin);
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.4, 8).rotateX(Math.PI / 2).translate(0, 0, 0.2), M.black);
        this.steeringWheel.add(ring, spokes);
        g.add(col);
      }
      g.add(this.steeringWheel);
      this.body.add(g);
      // the driver, hands on it: a real person once the models are here (render/Person.js), drawn until then
      if (spec.eye && opts.driver !== false) {
        // (his hips where the seat has them: a model's own, measured, spec.hip; the game's, a hand's breadth ahead of his eyes)
        const hip = spec.hip ?? spec.eye[2] + HIP_AHEAD;
        const lever = this.cockpitLever || asset?.layout.interior?.lever, tube = x.wheelTube || (x.wheelParts?.length ? asset?.layout.steering?.tube * 0.92 : 0.016);
        const seat = driverSeat(this, asset, spec, hip);
        this.takeSeat = (id) => { const A = driverAssets(id); return A ? new Person(A, g, w.r || 0.19, spec.eye, seat, { lever, tube }) : new Driver(g, w.r || 0.19, spec.eye, hip); };
        this.setDriver(opts.driver);
        // (and the seat beside him, its handle over the door as far out as the cabin is wide there)
        this.besideSeat = (id) => { const A = driverAssets(id); return A ? new Passenger(A, spec.eye, seat, cabinHalf(asset, spec)) : null; };
      }
    }

    // ---- the mirrors' glass (pictures drawn in them on the player's own car)
    if ((asset?.layout.interior || x.mirrors) && spec.eye) this.buildMirrors(asset?.layout.interior || x, spec, !!opts.mirrors);

    // ---- axles and wheels (CG frame; the physics moves them)
    const rStatic = R - (spec.mass * GRAV / 4) / t.stiffness;
    this.rimMats = [];
    const yRide = rStatic - cgY;
    this.axles = spec.axles.map((a, ai) => {
      const half = a.track / 2;
      const yStatic = rStatic - cgY, yDroop = yStatic - a.sag;
      const group = new THREE.Group();
      group.position.set(0, yStatic, a.z - cgZ);
      this.root.add(group);
      const wheels = [1, -1].map((side) => {
        const knuckle = new THREE.Group();
        knuckle.position.set(side * half, 0, 0);
        group.add(knuckle);
        knuckle.rotation.order = 'ZYX';                      // (steered on its knuckle, which its arms lean)
        const spin = new THREE.Group();
        knuckle.add(spin);
        const tire = new THREE.Mesh(tireGeometry(R, Wt, t.tread, rimR), tyreMaterial(M.tire, R));
        const steel = treadSteel(R, Wt, t.tread);
        if (steel) { const m = new THREE.Mesh(steel, M.satin); m.castShadow = t.tread === 8; tire.add(m); }
        // behind the rim's face, the brake's disc turning with it and the dust shield behind that: what is seen between
        // the spokes, not the ground behind the wheel
        const bead = Wt * 0.42, rotor = new THREE.Mesh(DISC, M.satin), shield = new THREE.Mesh(DISC, M.under);
        rotor.scale.set(0.028, rimR * 0.78, rimR * 0.78); rotor.position.x = -side * bead * 0.15;
        shield.scale.set(0.012, rimR * 0.96, rimR * 0.96); shield.position.x = -side * bead * 0.6;
        knuckle.add(shield);
        let rim;
        if (rimModel) rim = modelRim();
        else if (alloy) {
          const [ab, ad] = alloyGeometry(rimR, Wt);
          rim = new THREE.Group();
          rim.add(new THREE.Mesh(ab, M.alloy), new THREE.Mesh(ad, M.alloyDark));
          rim.children.forEach((m) => { m.castShadow = true; });
        } else rim = new THREE.Mesh(rimGeometry(rimR, Wt, t.beadlock), t.beadlock ? M.bead : M.steel);
        // (beadlocks on a wheel of the car's own: the ring bolted round its rim)
        if (t.beadlock && rim.isGroup) { const ring = new THREE.Mesh(beadRing(rimR, Wt), M.satin); ring.castShadow = true; rim.add(ring); }
        if (side < 0) rim.rotation.y = Math.PI;              // outer face out on both sides
        // (the rim caked with the mud its tyre picks up: each wheel's own)
        rim.traverse((o) => { if (o.isMesh) { o.material = rimMaterial(o.material, tire.material.flex, rimModel ? 1 : 1 / rimR); this.rimMats.push(o.material); } });
        tire.castShadow = true; rim.castShadow = true;
        spin.add(tire, rim, rotor);
        return { knuckle, spin, tire, rotor, tireGeo: tire.geometry, flex: tire.material.flex };
      });
      return { group, wheels, yDroop, half, spec: a, ifs: !!a.ifs, zc: a.z - cgZ };
    });
    // where the wheels stand under the body, for the fans of mud they throw up it (paintMaterial)
    this.root.updateMatrixWorld(true);
    this.axles.slice(0, 3).forEach((ax, ai) => ax.wheels.forEach((wm, s) => {
      const p = this.body.worldToLocal(wm.knuckle.getWorldPosition(new THREE.Vector3()));
      this.uniforms.uArch.value[ai * 2 + s].set(p.y, p.z, R, 0);
    }));
    // what holds them: the car's own suspension and drive, joined up under it (render/Undercarriage.js)
    this.under = new Undercarriage(spec, this.axles.map((ax) => ({ y: yRide, z: ax.group.position.z })), x, { uMud: this.uniforms.uDirt, uMudTint: { value: MUD_TINT } });
    this.under.geo.axles.forEach((g, i) => { if (g.inboard) for (const wm of this.axles[i].wheels) wm.rotor.visible = false; });
    this.root.add(this.under.mesh);
    this._v = new THREE.Vector3(); this._w = new THREE.Vector3(); this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._s = new THREE.Vector3();
    this.dirt = 0;
    this.updateWheels(spec.axles.flatMap((a) => [[a.sag, 0, 0], [a.sag, 0, 0]]));
    this.level = 0;
    this.shadowProxy();
  }

  /**
   * The body's shadow cast by one mesh of all its rigid parts (one for each way round their faces are drawn) instead of
   * each part's own: some forty draws into each of the sun's two shadow maps a frame, for every truck. Drawn only into
   * them (the sun's shadow cameras are the only orthographic ones that see the world; in the view and the mirrors it
   * isn't drawn at all), and writing nothing were it ever drawn elsewhere. The parts that move (wheels, axles, the
   * steering wheel, the driver), glass and anything see-through or cut out still cast their own. A model body's own parts
   * are one shape of their own, joined once for all the trucks of its kind (they were a third of the time a truck took
   * to build, each time its parts, paint or load changed).
   */
  shadowProxy() {
    this.root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(this.body.matrixWorld).invert(), m = new THREE.Matrix4();
    const skip = new Set();
    for (const o of [this.driver?.group, this.passenger?.group, this.steeringWheel]) o?.traverse((x) => skip.add(x));
    const shown = (o) => { for (let x = o; x && x !== this.body; x = x.parent) if (!x.visible) return false; return true; };
    const bySide = new Map(), fixed = new Map();
    this.body.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.castShadow || skip.has(o) || !shown(o) || o.customDepthMaterial) return;
      const mat = o.material, g = o.geometry;
      if (Array.isArray(mat) || mat.transparent || mat.alphaTest > 0 || mat.alphaMap || mat.shadowSide != null || o.userData.role === 'glass' || !g?.attributes.position) return;
      // (a model body's own part, where the model has it: with the others of its body)
      if (g.userData.cached && o.parent === this.body && o.userData.role && o.matrix.equals(IDENTITY)) {
        if (!fixed.has(mat.side)) fixed.set(mat.side, []);
        fixed.get(mat.side).push({ o, g });
        return;
      }
      // (its points into the body's frame, with an index whether it had one or not, to be joined with the others)
      const q = shadowShape(g);
      q.applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld));
      if (!bySide.has(mat.side)) bySide.set(mat.side, []);
      bySide.get(mat.side).push({ o, q });
    });
    const ortho = (f) => f.planes[0].normal.dot(f.planes[1].normal) < -0.999 && f.planes[2].normal.dot(f.planes[3].normal) < -0.999;
    this.shadowCasters = [];
    const cast = (side, merged, list) => {
      const proxy = new THREE.Mesh(merged, new THREE.MeshBasicMaterial({ side, colorWrite: false, depthWrite: false }));
      proxy.name = 'shadow';
      proxy.castShadow = true; proxy.receiveShadow = false;
      proxy.intersectsFrustum = function (f) { return ortho(f) && f.intersectsObject(this); };
      this.body.add(proxy);
      this.shadowCasters.push(proxy);
      for (const p of list) p.o.castShadow = false;
    };
    for (const [side, list] of bySide) {
      const merged = list.length > 1 ? mergeGeometries(list.map((p) => p.q)) : null;
      list.forEach((p) => p.q.dispose());
      if (merged) cast(side, merged, list);
    }
    for (const [side, list] of fixed) {
      if (list.length < 2) continue;
      const key = list.map((p) => p.g.uuid).join();
      if (!SHADOW_BODIES.has(key)) {
        const parts = list.map((p) => shadowShape(p.g)), merged = mergeGeometries(parts);
        parts.forEach((q) => q.dispose());
        if (merged) merged.userData.cached = true;
        SHADOW_BODIES.set(key, merged);
      }
      if (SHADOW_BODIES.get(key)) cast(side, SHADOW_BODIES.get(key), list);
    }
  }

  /**
   * Its shapes made lighter for when it is seen from a way off (Lighter.js; detail), and the one that casts its shadow for
   * good: in the page's idle time, once for all the trucks of its kind where they share them.
   */
  async lighten() {
    if (this.light) return;
    this.light = []; this.small = [];
    const turn = () => idle(6), skip = new Set(this.shadowCasters), list = [], out = [];
    for (const d of [this.driver, this.passenger]) d?.group.traverse((x) => skip.add(x));
    this.root.traverse((o) => {
      if (!o.isMesh || skip.has(o) || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || !o.geometry.attributes.position) return;
      const e = o.material.emissive, b = o.geometry.boundingSphere || (o.geometry.computeBoundingSphere(), o.geometry.boundingSphere);
      if (b.radius < 0.09 && !(e && e.r + e.g + e.b > 0)) this.small.push(o);
      if (triangles(o.geometry) > 600) list.push(o);
    });
    // (what is being made of a shape is asked for once, by however many trucks; all of them at once, the worker taking them one by one)
    const made = (g, names, cells) => {
      let L = LIGHT.get(g); if (!L) LIGHT.set(g, (L = {})); const asked = names.join();
      return (ASKED.get(L) || ASKED.set(L, {}).get(L))[asked] ||= lighterAway(g, cells, turn).then((all) => { all.forEach((q, i) => { L[names[i]] = q; if (q && g.userData.cached) q.userData.cached = true; }); return L; });
    };
    for (const P of this.shadowCasters || []) {
      const g = P.geometry, q = triangles(g) > 6000 ? (await made(g, ['shade'], [SHADE])).shade : null; if (this.gone) return;
      if (!q) continue;
      for (const [key, was] of SHADOW_BODIES) if (was === g) SHADOW_BODIES.set(key, q);
      P.geometry = q; g.dispose();
    }
    const doing = [];
    for (const o of list) { const g = o.geometry; if (triangles(g) > 10000) await turn(); if (this.gone) return; doing.push(made(g, ['mid', 'far'], [MID, FAR]).then(({ mid, far }) => { if (mid || far) out.push({ o, base: g, near: g, mid: mid || g, far: far || mid || g }); })); }
    await Promise.all(doing); if (this.gone) return;
    this.light = out; const at = this.level; this.level = 0; this.detail(at);
  }

  /** As fine as it is seen: from how far off (m) it is. */
  /** (least: never finer than that. On low graphics it is 1, as for the player's own: another truck pulling up was drawn whole, its shadow alone two hundred thousand triangles a frame) */
  detailAt(d, least = TruckModel.least) { const k = this.level, m = d * (k ? 1.1 : 1); this.detail(Math.max(least, m > (k === 2 ? 66 : 60) ? 2 : m > 24 ? 1 : 0)); }
  static least = 0;

  /** 0: as it was made; 1 and 2: lighter (lighten), once there are such shapes. One bent or flattened keeps its own, but from far off. */
  detail(level) {
    if (level === this.level) return;
    for (const L of this.light || []) { if (this.level === 0) L.near = L.o.geometry; L.o.geometry = level === 0 || (level === 1 && L.near !== L.base) ? L.near : level === 1 ? L.mid : L.far; }
    // (and its smallest parts not at all, from far off)
    for (const o of this.small || []) o.layers.mask = level === 2 ? 0 : 1;
    this.under?.detail(level);
    this.level = level;
  }

  /** For the pictures in its own mirrors: 'none' of it, its 'flank' (light, nobody in it, nothing under it), or itself again (null). */
  inMirror(part) {
    const was = this.mirrored || (this.mirrored = { on: false, level: 0, man: false, under: false }), man = this.driver?.group, under = this.under?.mesh;
    if (part && !was.on) { Object.assign(was, { on: true, level: this.level, man: man?.visible, under: under?.visible }); }
    if (!was.on) return;
    this.root.visible = part !== 'none';
    if (man) man.visible = !part && was.man; if (this.passenger) this.passenger.group.visible = !part && !this.passenger.waiting; if (under) under.visible = !part && was.under;
    if (part !== 'none') this.detail(part ? 2 : was.level);
    if (!part) was.on = false;
  }

  setPaint(hex) { this.paint.color.set(hex); this.paint.metalness = metalOf(hex); }
  /** The shapes of its body, its paint's marked, for the door to be measured on (render/Stickers.js sideOf). */
  painted() {
    const L = [], inv = new THREE.Matrix4(), I = new THREE.Matrix4(); this.root.updateMatrixWorld(true); inv.copy(this.body.matrixWorld).invert();
    this.body.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.visible || o.userData.shadeOnly) return; const paint = o.material === this.paint, at = paint ? null : new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld), here = !at || at.elements.every((e, i) => Math.abs(e - I.elements[i]) < 1e-5); L.push({ position: o.geometry.attributes.position, index: o.geometry.index, paint, at: here ? null : at }); }); return L;
  }
  /** What it wears over its paint (a code: game/Stickers.js; '' nothing), its sheet so many pixels long. redraw(): once its letters are in (render/Stickers.js). */
  setLook(code, sharp = 1024, redraw) {
    if ((code || '') === (this.look || '')) return; this.look = code || ''; const U = this.uniforms; U.uWorn.value = WEAR_K[readLook(this.look)?.worn || 0]; const had = U.uStick.value, S = stickerSheet(this.look, this.spec, sharp, redraw, marked(readLook(this.look)) ? this.painted() : null), P = this.paint;
    U.uStick.value = S?.map || null; if (S) { U.uStickAt.value.copy(S.at); U.uStickW.value.copy(S.w); } if (had) { had.userData.gone = true; had.dispose(); }
    if (!!S !== !!P.defines.STICKERS) { if (S) P.defines.STICKERS = 1; else delete P.defines.STICKERS; P.needsUpdate = true; }
  }
  setLights(on) {
    this.lampMats.forEach((m, i) => { m.emissiveIntensity = this.broken?.[i] ? 0 : on ? 3.5 : 0.15; });
    this.headMats.forEach((list, i) => { for (const m of list) m.emissiveIntensity = this.broken?.[i] || !on ? 0 : m.userData.glow; });
    this.barMat.emissiveIntensity = on ? 4 : 0.1; this.lightsOn = on; this.setBrake(this.braking);
  }

  // ---------------------------------------------------------------- damage (physics/Damage.js)
  /**
   * Press dents into the body: each { p, d, depth, r } with p the point hit and d the push (CG frame). Vertices within r
   * move along d by depth times a smooth bowl (crumpled a little), and their normals tilt into the bowl so it
   * catches the light.
   */
  applyDents(dents) {
    this.detail(0);
    const o = this.bodyOffset;
    for (const dent of dents) {
      const px = dent.p[0] - o.x, py = dent.p[1] - o.y, pz = dent.p[2] - o.z;
      const [dx, dy, dz] = dent.d, R = dent.r, depth = dent.depth;
      for (const m of this.dentMeshes) {
        let g = m.geometry;
        const bs = g.boundingSphere || (g.computeBoundingSphere(), g.boundingSphere);
        if (Math.hypot(bs.center.x - px, bs.center.y - py, bs.center.z - pz) > bs.radius + R) continue;
        let pos = g.attributes.position, nor = g.attributes.normal, moved = false;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i) - px, y = pos.getY(i) - py, z = pos.getZ(i) - pz;
          const d2 = x * x + y * y + z * z;
          if (d2 >= R * R) continue;
          // (a shape shared with the other trucks of this kind: from here on this one's own)
          if (g.userData.cached) { g = m.geometry = g.clone(); g.userData = {}; pos = g.attributes.position; nor = g.attributes.normal; }
          const rho = Math.sqrt(d2) / R, f = (1 - rho * rho) ** 2;
          const h = Math.sin(i * 12.9898) * 43758.5453, crumple = 0.75 + 0.5 * (h - Math.floor(h));
          const k = depth * f * crumple;
          pos.setXYZ(i, pos.getX(i) + dx * k, pos.getY(i) + dy * k, pos.getZ(i) + dz * k);
          if (nor) {
            const nx = nor.getX(i), ny = nor.getY(i), nz = nor.getZ(i);
            const along = x * nx + y * ny + z * nz;
            let tx = x - nx * along, ty = y - ny * along, tz = z - nz * along;
            const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
            const tilt = (dx * nx + dy * ny + dz * nz) * depth * 4 * rho * (1 - rho * rho) / R * crumple;
            const ax = nx + tilt * tx, ay = ny + tilt * ty, az = nz + tilt * tz, al = Math.hypot(ax, ay, az) || 1;
            nor.setXYZ(i, ax / al, ay / al, az / al);
          }
          moved = true;
        }
        if (moved) { pos.needsUpdate = true; if (nor) nor.needsUpdate = true; g.computeBoundingSphere(); }
      }
    }
  }

  /**
   * The rest of the damage: glass (0 whole, 0.35+ cracked, 2 shattered), headlamps [left, right] (1 working), flat
   * tyres [4], the tie rod's toe (rad: the steering wheel stays where the driver holds it).
   */
  setDamage(glass, lights, flat, toe) {
    this.detail(0);
    this.toe = toe || 0;
    if (this.screen) {
      const crack = glass >= 0.35;
      if (crack && this.screen.map !== CRACKS) {
        this.screen.map = crackTexture();
        this.screen.color.set(0xffffff);
        this.screen.opacity = 1;
      } else if (!crack && this.screen.map === CRACKS && CRACKS) {
        this.screen.map = PLAIN; this.screen.color.set(0x1a262b); this.screen.opacity = 0.38;
      }
    }
    for (const gm of this.glassMeshes) gm.visible = glass < 2;
    this.broken = [!lights[0], !lights[1]];
    this.lampMats.forEach((m, i) => { m.color.set(this.broken[i] ? 0x2a2a28 : 0xfff6dc); });
    this.setLights(this.lightsOn);
    // a flat tyre: squashed under the rim, and it no longer spins with it (the rim turns inside)
    this.axles.forEach((ax, ai) => ax.wheels.forEach((wm, s) => {
      const i = ai * 2 + s, isFlat = !!flat[i];
      if (isFlat === !!wm.flat) return;
      wm.flat = isFlat;
      const tire = wm.tire;
      if (isFlat) {
        tire.geometry = flatTyre(tire.geometry, this.spec.tyre.radius, this.spec.tyre.radius - this.rimR - 0.05);
        wm.knuckle.add(tire);
      } else {
        tire.geometry.dispose();
        tire.geometry = wm.tireGeo;
        wm.spin.add(tire);
      }
    }));
  }
  /**
   * A brake's disc glowing: T its temperature (C), wheel i (0, 1 front left and right; 2, 3 rear). Iron shows a dull red
   * from about 500 C, cherry red in the 700s, orange above; seen between the spokes, most at dusk. (Its material its
   * own once it has glowed: the same shader, a colour of its own.)
   */
  setBrakeHeat(i, T) {
    const wm = this.axles[i >> 1]?.wheels[i & 1], hot = Math.max(0, (T - 480) / 320);
    if (!wm?.rotor || (!hot && !wm.glow)) return;
    if (!wm.glow) wm.rotor.material = wm.glow = wm.rotor.material.clone();
    wm.glow.emissive.setRGB(1, 0.03 + 0.2 * Math.min(1, hot * hot), 0.01);
    wm.glow.emissiveIntensity = Math.min(3, 2.2 * hot * hot);
  }

  setBrake(on) { this.braking = !!on; for (const m of this.tailMats) m.emissiveIntensity = (on ? 1.05 : this.lightsOn ? 0.3 : 0.01) * (m.userData.glow || 1); }
  setReverse(on) { this.revMat.emissiveIntensity = on ? 1.6 : 0; this.revGlass.emissiveIntensity = on ? 2.4 : 0; }

  /** A design-frame point on the body -> CG frame (into v). */
  bodyPoint(p, v, mirror = 1) { return v.set(p[0] * mirror, p[1], p[2]).add(this.bodyOffset); }

  /**
   * The mirrors (render/Mirrors.js): the door mirrors' glass where the model has it (I: layout.interior), and the
   * rear-view mirror (a built cockpit's, in a housing of its own, or the model's), each set as a driver would set it:
   * between the eye and straight back (a door mirror a little out from the car's side). live: the player's own car,
   * its mirrors' pictures drawn (another's are polished glass).
   */
  buildMirrors(I, spec, live) {
    const list = [], eye = new THREE.Vector3(...spec.eye), b = spec.hull?.[0], tail = (b ? b.c[2] - b.h[2] : -2.2) - 0.45;
    const back = MATS.mirrorBack ||= new THREE.MeshStandardMaterial({ color: 0x2a2a2c, roughness: 0.6, emissive: 0x2a2a2c, emissiveIntensity: 0.6 });
    // a glass (g: its middle c, size w x h, round), and for a model without that mirror (g.arm: the point on the body
    // it is bolted to) its housing too, on an arm or a stalk from there
    const add = (g, look, res, housing) => {
      const m = new Mirror(g.w, g.h, live && res, g.round, { rim: g.rim, bow: g.c[0] ? DOOR_BOW : INNER_BOW, past: g.c[0] ? 0.05 : Math.max(0, (g.c[2] - tail) * 1.05 + 0.3) });
      m.aim(new THREE.Vector3(...g.c), eye, look);
      if (housing || g.arm) {
        const deep = g.arm && g.c[0] ? 0.06 : 0.032;
        const h = new THREE.Mesh(new THREE.BoxGeometry(g.w + 0.024, g.h + 0.02, deep), back);
        h.position.z = -0.004 - deep / 2;
        m.mesh.add(h);
      }
      if (g.arm) {
        const a = new THREE.Vector3(...g.arm), d = new THREE.Vector3(g.c[0], g.c[1] - (g.c[0] ? g.h * 0.3 : 0), g.c[2] + (g.c[0] ? 0.055 : 0.03)).sub(a), len = d.length();
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.026, len), back);
        // (to the back of its housing: to its middle, it ran across the glass)
        arm.position.copy(a).addScaledVector(d, 0.5);
        arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.divideScalar(len));
        this.body.add(arm);
      }
      this.body.add(m.mesh);
      list.push(m);
    };
    // the door mirrors: each given as the left one, the right its mirror image (but `one`: that one alone)
    const side = (p, s) => p && [s * p[0], p[1], p[2]];
    for (const g of I.mirrors || []) if (g) for (const s of g.one ? [1] : [1, -1]) add({ ...g, c: side(g.c, s), arm: side(g.arm, s), rim: g.glass && (s > 0 ? g.glass.l || g.glass.r?.map((p) => side(p, -1)) : g.glass.r || g.glass.l?.map((p) => side(p, -1))) }, new THREE.Vector3(s * 0.15, -0.03, -1), [192, 144]);
    const cm = this.cockpitMirror, rv = cm ? { c: cm.position.toArray(), w: cm.w, h: cm.h } : I.rearView && { ...I.rearView, rim: I.rearView.glass };
    if (rv) add(rv, new THREE.Vector3(0, -0.02, -1), [384, 104], !!cm);
    this.mirrors = list.length ? new Mirrors(list) : null;
  }

  /** Who drives (game/Drivers.js; once their model is loaded: render/DriverAssets.js), in the seat instead of whoever was; 'nobody' leaves it empty. */
  setDriver(id) {
    if (!this.takeSeat) return;
    const was = this.driver;
    if (was) { this.body.remove(was.group); was.dispose?.(); }
    if (id === 'nobody') { this.driver = null; return; }
    this.driver = this.takeSeat(id);
    this.driver.setSeatView(!!was?.seat);
    this.body.add(this.driver.group);
  }

  /** Somebody in the seat beside the driver (game/Drivers.js; their model loaded), or nobody (null). */
  setPassenger(id) {
    const was = this.passenger; if (was) { this.body.remove(was.group); was.dispose(); this.passenger = null; } if (!id || !this.besideSeat) return;
    this.passenger = this.besideSeat(id); if (this.passenger) this.body.add(this.passenger.group);
  }

  /** The cockpit's instruments (a built one's: render/Cockpit.js), to the revs, the speed and the gear. */
  updateGauges(rpm, kmh, gear) { this.gauges?.draw(rpm, kmh, gear); }

  /**
   * In the driver's-seat view, the driver's head is where the camera is: hidden. A sports car's (or a built cockpit's) body from inside is
   * trim, not paint (the paint's inside faces drawn dark), and its glass is clear from inside (out there, at the
   * angles the cab sees it, it caught the sky white).
   */
  setSeatView(on) {
    this.driver?.setSeatView(on);
    this.uniforms.uSeat.value = on ? 1 : 0;
    if ((!this.spec.road && !this.gauges) || this.seatView === on) return;       // (a sports car, or one with a cockpit built for it)
    this.seatView = on;
    if (!this.insideTrim) {
      const trim = MATS.insideTrim ||= new THREE.MeshStandardMaterial({ color: 0x3a3a3d, roughness: 0.9, side: THREE.BackSide, emissive: 0x3a3a3d, emissiveIntensity: 0.9 });
      this.insideTrim = this.body.children.filter((m) => m.isMesh && m.userData.role === 'paint').map((m) => {
        const t = new THREE.Mesh(m.geometry, trim);
        t.position.copy(m.position); t.quaternion.copy(m.quaternion); t.scale.copy(m.scale);
        t.visible = false; t.castShadow = false;
        this.body.add(t);
        return t;
      });
      this.paintSide = this.paint.side;
      // (the windscreen keeps its own: it shows its cracks)
      this.glassAll = this.body.children.filter((m) => m.isMesh && m.userData.role === 'glass');
      this.glassOut = this.glassAll.map((m) => m.material);
      // (with the mud on it still: a clone leaves its shader behind)
      const clear = (g) => (g.userData.inside ||= Object.assign(g.clone(), { opacity: 0.14, clearcoat: 0, envMapIntensity: 0.15, side: THREE.DoubleSide, onBeforeCompile: g.onBeforeCompile, customProgramCacheKey: g.customProgramCacheKey }));
      this.glassIn = this.glassOut.map(clear);
    }
    for (const t of this.insideTrim) t.visible = on;
    this.paint.side = on ? THREE.FrontSide : this.paintSide;
    this.paint.needsUpdate = true;
    this.glassAll.forEach((m, i) => { m.material = on ? this.glassIn[i] : this.glassOut[i]; });
  }

  /**
   * The truck as the man at its wheel feels it (render/Posture.js), from how its body moved since the last frame, any
   * player's alike: speed, what throws him about, how fast it turns, how it leans. pedals ({ gas, brake, gear }): the
   * player's own; another's are told by whether his truck gains or loses speed.
   */
  feelOf(dt) {
    if (!(dt > 0)) return null;
    const F = this._feel || (this._feel = { p: new THREE.Vector3().copy(this.root.position), v: new THREE.Vector3(), q: new THREE.Quaternion(), fwd: new THREE.Vector3(), up: new THREE.Vector3(), yawAt: null, o: { speed: 0, ax: 0, ay: 0, az: 0, yaw: 0, roll: 0, pitch: 0, gas: 0, brake: 0, gear: null } });
    const o = F.o, v = this._v, p = this.root.position, k = Math.min(1, dt * 12);
    v.copy(p).sub(F.p).divideScalar(dt); F.p.copy(p);
    // (put somewhere else: no motion)
    if (v.lengthSq() > 90 * 90) { F.v.set(0, 0, 0); F.yawAt = null; return o; }
    const w = this._w.copy(v).sub(F.v).multiplyScalar(k / dt * 0.6); F.v.lerp(v, k * 0.6);
    F.q.copy(this.root.quaternion).invert(); w.applyQuaternion(F.q);
    F.fwd.set(0, 0, 1).applyQuaternion(this.root.quaternion); F.up.set(1, 0, 0).applyQuaternion(this.root.quaternion);
    const s = Math.min(1, dt * 8), yaw = Math.atan2(F.fwd.x, F.fwd.z), turn = F.yawAt === null ? 0 : Math.atan2(Math.sin(yaw - F.yawAt), Math.cos(yaw - F.yawAt)) / dt;
    F.yawAt = yaw;
    o.speed = F.v.dot(F.fwd); o.ax += (w.x - o.ax) * s; o.ay += (w.y - o.ay) * Math.min(1, dt * 20); o.az += (w.z - o.az) * s; o.yaw += (turn - o.yaw) * s;
    o.pitch = Math.asin(Math.max(-1, Math.min(1, F.fwd.y))); o.roll = Math.asin(Math.max(-1, Math.min(1, F.up.y)));
    const P = this.pedals, ahead = o.speed < -0.3 ? -o.az : o.az;
    o.gas = P ? P.gas : ahead > 0.4 ? Math.min(1, ahead / 3) : Math.abs(o.speed) > 2 ? 0.2 : 0; o.brake = P ? P.brake : ahead < -1.2 ? Math.min(1, -ahead / 6) : 0; o.gear = P ? P.gear : null;
    return o;
  }

  /** wheels: [4] of [travel (from full droop), spin angle, steer angle] for FL, FR, RL, RR; dt: s since the last. */
  /** Each wheel's [travel, spin angle, steer] (Vehicle.wheelState), dt s on (none: a pose, the steering wheel there at once). */
  updateWheels(wheels, dt) {
    const rise = this._rise ||= [0, 0, 0, 0], G = this.under.geo.axles;
    for (let ai = 0; ai < 2; ai++) {
      const ax = this.axles[ai], g = G[ai], zL = wheels[ai * 2][0], zR = wheels[ai * 2 + 1][0], l = rise[ai * 2] = zL - ax.spec.sag, r = rise[ai * 2 + 1] = zR - ax.spec.sag;
      if (g.kin) {
        // each wheel where its own arms have it, leaning and steering as they do: the group stays at full droop, square to the body
        ax.group.position.y = ax.yDroop;
        for (let s = 0; s < 2; s++) {
          const kn = ax.wheels[s].knuckle, side = s ? -1 : 1, k = g.kin.at(s ? r : l);
          kn.position.set(side * (ax.half + k.dx), s ? zR : zL, k.dz); kn.rotation.z = -side * k.camber; kn.rotation.y = ai ? side * k.toe : wheels[s][2];
        }
      } else {
        beamPath(g, l, r, _path);
        ax.group.position.set(_path.dx, ax.yDroop + (zL + zR) / 2, ax.zc + _path.dz);
        ax.group.rotation.set(0, _path.yaw, Math.atan2(zL - zR, ax.spec.track), 'YXZ');
        if (ai === 0) for (let s = 0; s < 2; s++) ax.wheels[s].knuckle.rotation.y = wheels[s][2];
      }
      for (let s = 0; s < 2; s++) ax.wheels[s].spin.rotation.x = wheels[ai * 2 + s][1];
      ax.group.updateMatrix();
    }
    if (this.level < 2) this.under.pose(rise, wheels[0][2], wheels[1][2]);
    // the steering wheel: as far as the player's own steering wheel turns (handWheel: radians); else as the driver's
    // hands turn it, after the front wheels (0.7 of a turn each way at full lock), no faster than hands can
    // (render/Hands.js HandTurn)
    if (this.steeringWheel) {
      const lock = this.spec.axles[0].steer || 0.55;
      this.wheelTurn ||= new HandTurn();
      const to = -((wheels[0][2] + wheels[1][2]) / 2 - (this.toe || 0)) * (WHEEL_LOCK / lock);
      // (a player's own wheel turns it where their hands have it: from there on the keys, when they let go of it)
      if (this.handWheel != null) Object.assign(this.wheelTurn, { a: this.handWheel, v: 0, set: true });
      this.steeringWheel.rotation.z = this.handWheel ?? this.wheelTurn.to(to, dt);
    }
    if (this.driver?.group.visible || this.passenger?.group.visible) { const feel = this.feelOf(dt); if (this.driver?.group.visible) this.driver.update(this.steeringWheel.rotation.z, dt, feel); if (this.passenger?.group.visible) this.passenger.update(dt, feel); }
  }

  /** How much mud is on the paint (0 to 1), and how wet it still is (1: fresh, 0: dried). */
  setDirt(d, wet = this.uniforms.uDirtWet.value) {
    this.dirt = d; this.uniforms.uDirt.value = d; this.uniforms.uDirtWet.value = wet;
    if (d === 0 && this.scr) { this.scr = null; this.uniforms.uScr.value.set(0, 0, 0, 0); this.uniforms.uWipe.value.set(0, 0, 0); }   // (washed)
  }

  /** Dust settled on the paint and the glass (0 clean .. 1 thick): driving dry ground (core/Game.js soil). */
  setDust(d) { this.uniforms.uDust.value = d; }

  /**
   * Mud on the windscreen (dt s; rate: how much is being flung onto it a second; wash: water deep enough to wash it,
   * m): it builds up over the glass, outside the wipers' arcs for good (but what the water washes off); the wipers come
   * on once it lands in their arcs (or clean water comes over the bonnet: water) and run while it keeps coming, each sweep clearing them but for a smear that the
   * washers rinse away in a few seconds.
   */
  screenMud(dt, rate, wash = 0, rain = 0, water = 0) {
    const S = this.scr ||= { out: 0, fresh: 0, since: 0, smear: 0, t: -1 }, add = rate * dt;
    // (rain rinses the mud off, slowly, and keeps the wipers going)
    wash += rain * 0.4;
    const wipeRain = rain > 0.15 || water > 0.12;
    S.out = Math.max(0, Math.min(1, S.out + add * 0.7 - wash * dt * 0.3));
    S.fresh = Math.max(0, Math.min(1, S.fresh + add - wash * dt * 0.3));
    S.since = Math.min(1, S.since + add);
    S.smear = Math.max(0, S.smear - dt / 6);
    if (S.t < 0 && (S.fresh > 0.05 || wipeRain)) { S.t = 0; S.since = 0; S.smear = Math.min(0.8, S.smear + S.fresh * 0.6); }
    let ang = 0, swept = 0;
    if (S.t >= 0) {
      S.t += dt / WIPE_T;
      if (S.t >= 1) {
        // (a sweep there and back done: what landed since is all that is on in the arcs; on again while it keeps coming)
        S.fresh = S.since; S.since = 0;
        if (S.fresh > 0.02 || rate > 0.05 || wipeRain) { S.t %= 1; S.smear = Math.min(0.8, S.smear + S.fresh * 0.6); } else S.t = -1;
      }
      if (S.t >= 0) {
        ang = WIPE_A * (1 - Math.cos(2 * Math.PI * S.t)) / 2;
        swept = S.t < 0.5 ? ang : WIPE_A;
      }
    }
    this.uniforms.uScr.value.set(S.out, S.fresh, S.since, S.smear);
    this.uniforms.uWipe.value.set(swept, S.t >= 0 ? 1 : 0, ang);
  }

  /**
   * The tyres as the ground has them (the physics' wheels, physics/Vehicle.js, in the order the axles are): each
   * pressed flat as far as the load deflects it, toward the ground it is on; and mud building up on it in mud and wet
   * ground, more spinning, washing off in water and slowly flung off a fast tyre on firm ground.
   */
  flexTyres(wheels, dt = 1 / 60) {
    const q = this._tq ||= new THREE.Quaternion(), d = this._td ||= new THREE.Vector3();
    for (let ai = 0; ai < this.axles.length && ai < 2; ai++) {
      for (let s = 0; s < 2; s++) {
        const w = wheels[ai * 2 + s], wm = this.axles[ai].wheels[s], u = wm.flex;
        if (!w || !u) continue;
        const pen = w.contact ? w.pen : 0;
        u.uFlex.value += (pen - u.uFlex.value) * Math.min(1, dt * 30);
        if (w.contact) {
          wm.tire.getWorldQuaternion(q).invert();
          d.set(-w.nx, -w.ny, -w.nz).applyQuaternion(q);
          d.x = 0;
          if (d.lengthSq() > 1e-6) u.uDown.value.copy(d.normalize());
        }
        const soft = w.contact && w.surf && (w.surf.name === 'mud' || w.surf.name === 'riverbed' || w.surf.name === 'snow' || w.surf.name === 'sand');
        let m = u.uMud.value;
        if (soft && !((w.water || 0) > 0.1 && w.surf.name !== 'mud')) m += dt * (w.surf.name === 'mud' ? 0.5 : 0.18) * (0.4 + Math.min(2, Math.abs(w.slipSpeed || 0)) * 0.5);
        // (rolling through clean water a tyre is rinsed in a turn or two of it)
        if ((w.water || 0) > 0.1 && w.surf?.name !== 'mud') m -= dt * (0.25 + Math.min(1.2, Math.abs(w.omega || 0) * 0.06));
        else if ((w.water || 0) > 0.25) m -= dt * 0.25 * Math.min(2, w.water);
        // (on firm ground it is shed as the tyre rolls, flung off faster as it spins faster: gone in a few hundred metres)
        else if (!soft) m -= dt * Math.abs(w.omega || 0) * (0.0016 + (Math.abs(w.omega || 0) > 25 ? 0.0012 : 0));
        u.uMud.value = Math.min(1, Math.max(0, m));
        u.uClog.value = w.clog || 0;
      }
    }
  }

  dispose() {
    if (this.gone) return;
    this.detail(0); this.gone = true;
    for (const L of this.light || []) for (const g of [L.mid, L.far]) if (g !== L.base && !g.userData.cached) g.dispose();
    this.mirrors?.dispose(); this.under.dispose(); const wears = this.uniforms.uStick.value; if (wears) { wears.userData.gone = true; wears.dispose(); }
    this.driver?.dispose?.(); this.passenger?.dispose(); this.plates?.userData.dispose();
    this.root.traverse((o) => { if (o.geometry && !o.geometry.userData.cached) o.geometry.dispose(); });
    for (const m of [this.paint, this.top, ...this.lampMats, ...this.headMats.flat(), this.barMat, ...this.tailMats, this.revMat, this.revGlass, this.screen, ...this.glassMats]) m?.dispose();
    for (const ax of this.axles || []) for (const wm of ax.wheels) wm.tire.material.dispose();
    for (const m of [...this.rimMats, ...(this.spareMats || [])]) m.dispose();
    for (const p of this.shadowCasters || []) p.material.dispose();
    if (this.holds) dropAsset(this.holds);
  }
}

// (a model body let go of: the shapes made from it, its shadow's and its lighter ones)
onAssetGone((A) => {
  for (const p of [...A.parts, ...A.rim]) {
    const L = LIGHT.get(p.geometry); if (L) for (const k in L) L[k]?.dispose?.();
    for (const [key, g] of SHADOW_BODIES) if (key.includes(p.geometry.uuid)) { g?.dispose(); SHADOW_BODIES.delete(key); }
  }
});

/** Developer preview: the three trucks parked by the station, settled by the physics. */
export async function preview(world, r) {
  const { TRUCK_IDS, truckSpec } = await import('../physics/trucks.js');
  const { Vehicle } = await import('../physics/Vehicle.js');
  const paints = [0xb5532c, 0x3d6b8c, 0x6b7d3e];
  const q = new URLSearchParams(location.search);
  const list = TRUCK_IDS.map((id, i) => {
    const spec = truckSpec(id, q.get(id) || undefined);
    const v = new Vehicle(spec);
    v.place(world, -48 + i * 5.5, 452 - i * 1.5, 2.6 + i * 0.5);
    for (let n = 0; n < 480 * 2; n++) v.step({ throttle: 0, brake: 0, steer: i - 1, handbrake: 1 }, world);
    const m = new TruckModel(spec, paints[i]);
    m.root.position.set(v.pos.x, v.pos.y, v.pos.z);
    m.root.quaternion.set(v.quat.x, v.quat.y, v.quat.z, v.quat.w);
    m.updateWheels([0, 1, 2, 3].map((k) => v.wheelState(k)));
    m.setDirt(i * 0.35);
    r.scene.add(m.root);
    return m;
  });
  return { list };
}
