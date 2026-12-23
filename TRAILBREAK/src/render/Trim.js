// What a car's cabin is made of, for render/Cockpit.js: shapes merged into one mesh drawn in one go, in one material that
// knows each surface's kind by the vertex: grained plastic, leather, cloth, suede, carpet, carbon, brushed metal, wood,
// gloss. The grain is worked out from where a point is on the car (no pictures to load, none to stretch) and fades out
// where a pixel is too coarse for it. aSurf: kind, roughness, metalness, and how much of the light from outside gets to
// it (the footwells are dark, the top of the dash bright).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HASH21 } from './ShaderHash.js';

export const KIND = { plastic: 0, leather: 1, cloth: 2, carpet: 3, carbon: 4, brushed: 5, gloss: 6, wood: 7, perf: 8, suede: 9, check: 10 };
const ROUGH = { plastic: 0.72, leather: 0.52, cloth: 0.95, carpet: 1, carbon: 0.22, brushed: 0.34, gloss: 0.12, wood: 0.25, perf: 0.6, suede: 0.98, check: 0.95 };

/** A surface: its colour, its kind, and (if not the kind's own) how rough and how metallic it is. */
export const look = (c, k = 'plastic', r = ROUGH[k], m = k === 'brushed' ? 1 : 0) => ({ c, k, r, m });
export const CHROME = look('#d8dadd', 'gloss', 0.1, 1);

let MAT = null;
export function trimMaterial() {
  if (MAT) return MAT;
  MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, side: THREE.DoubleSide });
  MAT.customProgramCacheKey = () => 'cabin trim';
  MAT.userData.cached = true;
  MAT.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aSurf;\nvarying vec4 vSurf;\nvarying vec3 vOP;\nvarying vec3 vON;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf = aSurf; vOP = position; vON = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vSurf;
varying vec3 vOP;
varying vec3 vON;
${HASH21}
float tn2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y); }
// leather's grain: pebbles, the creases between them (the nearest of the points scattered one a cell)
float pebble(vec2 p) { vec2 i = floor(p), f = fract(p); float d = 1.0, e = 1.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)), o = vec2(hash21(i + g), hash21(i + g + 17.3)); float r = length(g + o - f); if (r < d) { e = d; d = r; } else e = min(e, r); } return smoothstep(0.0, 0.35, e - d); }
float gBump; float gR; float gM;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  int k = int(vSurf.x + 0.5);
  vec3 an = abs(vON);
  vec2 q = (an.y > an.x && an.y > an.z ? vOP.xz : an.x > an.z ? vOP.zy : vOP.xy) * 1000.0;     // (mm)
  float px = max(length(fwidth(q)) * 0.7, 1e-3), h = 0.5, shade = 1.0;
  gR = vSurf.y; gM = vSurf.z;
  #define FADE(mm) (1.0 - smoothstep(mm * 0.3, mm * 0.85, px))
  if (k == 0) { float f = FADE(1.6); h = tn2(q / 1.3) * f; shade = 1.0 + (tn2(q / 1.3) - 0.5) * 0.12 * f; }
  else if (k == 1 || k == 8) {
    float f = FADE(3.2), g = pebble(q / 2.9); h = g * 0.8 * f; shade = 1.0 - (1.0 - g) * 0.22 * f; shade *= 0.94 + 0.12 * tn2(q / 60.0); gR += (tn2(q / 45.0) - 0.5) * 0.14;
    if (k == 8) { vec2 c = q / 6.0; c.x += 0.5 * mod(floor(c.y), 2.0); float o = 1.0 - smoothstep(0.13, 0.2, length(fract(c) - 0.5)); shade *= 1.0 - 0.75 * o * FADE(5.0) - 0.08 * (1.0 - FADE(5.0)); }
  } else if (k == 2 || k == 10) {
    vec2 c = q / 2.2; float f = FADE(2.2), over = step(0.5, fract((floor(c.x) + floor(c.y)) * 0.5)); vec2 t = fract(c) - 0.5;
    h = mix(1.0 - 2.0 * abs(t.x), 1.0 - 2.0 * abs(t.y), over) * f; shade = 1.0 + (over - 0.5) * 0.22 * f + (tn2(q / 5.0) - 0.5) * 0.12;
    if (k == 10) { vec2 b = floor(q / 14.0), e = fract(q / 14.0); float a = mod(b.x + b.y, 2.0), tooth = step(abs(e.x - 0.5) + abs(e.y - 0.5), 0.5); shade *= mix(0.45, 1.55, mix(a, 1.0 - a, 1.0 - tooth) * 0.6 + 0.2); }
  } else if (k == 3) { float f = FADE(3.0); h = tn2(q / 1.9) * 1.6 * f; shade = 0.78 + 0.44 * mix(0.5, tn2(q / 2.4), f); }
  else if (k == 4) {
    // twill: tows over two and under two, each lit along its own way
    vec2 c = q / 4.0; float f = FADE(6.0), over = step(2.0, mod(floor(c.x) + floor(c.y), 4.0)); vec2 t = fract(c) - 0.5; float w = mix(t.x, t.y, over);
    shade = mix(1.0, mix(0.55, 1.75, over) * (1.0 - 1.2 * w * w), f); h = (1.0 - 2.0 * w * w) * 0.25 * f;
  } else if (k == 5) { float f = FADE(2.0), s = tn2(vec2(q.x / 60.0, q.y / 0.5)); shade = 0.9 + 0.2 * mix(0.5, s, f); gR += (s - 0.5) * 0.2 * f; }
  else if (k == 7) { float w = tn2(vec2(q.x / 150.0, q.y / 22.0)) * 5.0, g = fract(w + tn2(vec2(q.x / 90.0, q.y / 5.0)) * 0.7), s = tn2(vec2(q.x / 30.0, q.y / 0.9)); shade = 0.55 + 0.6 * smoothstep(0.0, 0.5, g) * smoothstep(1.0, 0.55, g) + 0.35 * mix(0.5, s, FADE(2.0)); }
  else if (k == 9) { float f = FADE(1.6); h = tn2(q / 0.8) * 0.5 * f; shade = 0.86 + 0.28 * tn2(q / 38.0) * tn2(q / 90.0 + 4.0) + 0.06 * (tn2(q / 1.1) - 0.5) * f; }
  gBump = h;
  diffuseColor.rgb *= shade;
}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gR, 0.05, 1.0);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gM;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
  // (the grain as relief, a fifth of a millimetre deep)
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
  float det = dot(sx, r1); vec2 dh = vec2(dFdx(gBump), dFdy(gBump)) * 0.00022;
  vec3 g = sign(det) * (dh.x * r1 + dh.y * r2);
  if (abs(det) > 1e-14) normal = normalize(abs(det) * normal - g);
}`)
      // indoors: the light of the sky comes in through the windows and off everything, less of it the lower down
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
reflectedLight.indirectDiffuse *= 2.7 * vSurf.w * (0.72 + 0.28 * normalize((vec4(normal, 0.0) * viewMatrix).xyz).y);
reflectedLight.indirectSpecular *= mix(0.4, 0.75, gM) * vSurf.w;
// (and most of its blue left behind, off the ground, the trim and the lining: black plastic went navy under a clear sky)
{
  vec3 own = max(diffuseColor.rgb, vec3(0.004)), light = reflectedLight.indirectDiffuse / own, grey = vec3(0.2126, 0.7152, 0.0722);
  reflectedLight.indirectDiffuse = own * mix(light, dot(light, grey) * vec3(1.02, 1.0, 0.97), 0.8);
  reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, vec3(dot(reflectedLight.indirectSpecular, grey)), 0.6);
}
if (vSurf.y < 0.0) reflectedLight.indirectDiffuse *= 0.0;`);
  };
  return MAT;
}

const _c = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1);
/** The cabin's parts, gathered and merged into one mesh. dim(x, y, z): how much of the light gets there (0 to 1). */
export class TrimList {
  constructor(dim = () => 1) { this.dim = dim; this.list = []; }

  /** g in look L at p, turned by rot; mirror: and its mirror image on the other side. */
  add(L, g, p = [0, 0, 0], rot = null, mirror = false) {
    _q.setFromEuler(rot ? _e.set(...rot) : _e.set(0, 0, 0));
    g = g.clone ? g : g; g.applyMatrix4(_m.compose(_p.set(...p), _q, _one));
    if (mirror) this.push(L, flip(g.clone()));
    this.push(L, g);
  }

  push(L, g) {
    const n = g.attributes.position.count, P = g.attributes.position, col = new Uint8Array(n * 3), surf = new Float32Array(n * 4);
    // (nothing in a cabin is blacker than black leather: 3% of the light back, at the least)
    _c.set(L.c); { const l = 0.2126 * _c.r + 0.7152 * _c.g + 0.0722 * _c.b; if (l < 0.03) _c.multiplyScalar(0.03 / Math.max(l, 1e-3)); }
    if (!g.index) { const i = new Uint32Array(n); for (let j = 0; j < n; j++) i[j] = j; g.setIndex(new THREE.BufferAttribute(i, 1)); } else if (!(g.index.array instanceof Uint32Array)) g.setIndex(new THREE.BufferAttribute(new Uint32Array(g.index.array), 1));
    for (let j = 0; j < n; j++) {
      col[j * 3] = Math.round(_c.r * 255); col[j * 3 + 1] = Math.round(_c.g * 255); col[j * 3 + 2] = Math.round(_c.b * 255);
      surf[j * 4] = KIND[L.k]; surf[j * 4 + 1] = L.r; surf[j * 4 + 2] = L.m; surf[j * 4 + 3] = this.dim(P.getX(j), P.getY(j), P.getZ(j));
    }
    for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal') g.deleteAttribute(a);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3, true)); g.setAttribute('aSurf', new THREE.BufferAttribute(surf, 4));
    this.list.push(g);
  }

  tube(L, a, b, r, seg = 10) {
    const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), len = d.length(), g = new THREE.CylinderGeometry(r, r, len, seg);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.divideScalar(len || 1)));
    g.translate(...A.addScaledVector(d, len / 2).toArray()); this.push(L, g);
  }

  /** A row of stitches along the points pts ([x, y, z]), out from the surface by `off` along n(point) or up. */
  stitch(L, pts, every = 0.0085, size = [0.0052, 0.0016]) {
    const pos = [], nor = [], idx = [], a = new THREE.Vector3(), b = new THREE.Vector3(), t = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3();
    let left = every / 2;
    for (let i = 0; i + 1 < pts.length; i++) {
      a.set(...pts[i].p); b.set(...pts[i + 1].p); t.subVectors(b, a); const len = t.length(); if (len < 1e-5) continue; t.divideScalar(len);
      up.set(...pts[i].n).normalize(); side.crossVectors(up, t).normalize();
      for (; left < len; left += every) {
        const c = a.clone().addScaledVector(t, left).addScaledVector(up, 0.0012), v = pos.length / 3;
        for (const [l, s] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const q = c.clone().addScaledVector(t, l * size[0] / 2).addScaledVector(side, s * size[1] / 2); pos.push(q.x, q.y, q.z); nor.push(up.x, up.y, up.z); }
        idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
      }
      left -= len;
    }
    if (!pos.length) return;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
    this.push(L, g);
  }

  mesh() {
    const g = mergeGeometries(this.list), m = new THREE.Mesh(g, trimMaterial());
    m.castShadow = false; m.receiveShadow = true; m.name = 'cabin';
    return m;
  }
}

/** The mirror image across the car's middle (its faces turned back the right way round). */
function flip(g) {
  const P = g.attributes.position, N = g.attributes.normal;
  for (let i = 0; i < P.count; i++) { P.setX(i, -P.getX(i)); if (N) N.setX(i, -N.getX(i)); }
  if (g.index) { const I = g.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 2]; I[i + 2] = t; } }
  return g;
}

/** A moulded skin: f(u, v) -> [x, y, z] over u0..u1 by v0..v1, nu by nv faces, smooth. */
export function skin(f, nu, nv, [u0, u1] = [0, 1], [v0, v1] = [0, 1]) {
  const pos = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...f(u0 + (u1 - u0) * i / nu, v0 + (v1 - v0) * j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/** A box with rounded edges, its middle at the origin. */
export function rbox(w, h, d, r = 0.02) {
  r = Math.max(5e-4, Math.min(r, w / 2 - 5e-4, h / 2 - 5e-4, d / 2 - 5e-4));
  const s = new THREE.Shape(), x = w / 2 - r, y = h / 2 - r;
  s.moveTo(-x, -h / 2); s.lineTo(x, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -y); s.lineTo(w / 2, y); s.quadraticCurveTo(w / 2, h / 2, x, h / 2);
  s.lineTo(-x, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, y); s.lineTo(-w / 2, -y); s.quadraticCurveTo(-w / 2, -h / 2, -x, -h / 2);
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(1e-3, d - 2 * r), bevelEnabled: true, bevelThickness: r, bevelSize: r * 0.6, bevelOffset: -r * 0.6, bevelSegments: 3, curveSegments: 4 });
  g.translate(0, 0, -(d - 2 * r) / 2);
  return g;
}

/** A smooth way through points ([a, b] pairs), at t from 0 to 1: rounded corners, no overshoot to speak of. */
export function through(pts) {
  const c = new THREE.CatmullRomCurve3(pts.map(([a, b]) => new THREE.Vector3(a, b, 0)), false, 'centripetal'), v = new THREE.Vector3();
  return (t) => { c.getPoint(Math.min(1, Math.max(0, t)), v); return [v.x, v.y]; };
}
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const pow = (x, k) => Math.sign(x) * Math.abs(x) ** k;
/**
 * An upholstered pad (a seat's back or its cushion), its face toward +z, its length up +y from 0 to `len`: w wide, d
 * thick, its sides raised as bolsters (`bolster` m), narrower at its ends as `wide(v)` says (a share of w by the way up
 * it), its middle panel stitched into flutes (n across its length, or `pleats` along it). Adds it to T by way of `put`
 * (a matrix): the middle in look A, the rest in B, the seam between them stitched in S.
 */
export function pad(T, put, { w, len, d = 0.12, bolster = 0.05, wide = () => 1, flutes = 0, pleats = 0, deep = 0.006, A, B, S = null, split = 0.56, hug = (v) => 1, crown = 0.012 }) {
  const f = (u, v) => {
    const a = u * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), cap = Math.min(1, Math.sqrt(Math.max(0, 1 - Math.max(0, (Math.abs(v - 0.5) - 0.42) / 0.08) ** 2)));
    const W = w / 2 * wide(v) * (0.9 + 0.1 * cap), x = pow(c, 0.42), z = pow(s, 0.55);
    let y = 0.5 + (v - 0.5) * (1 - 0.0 * cap), out = z * d / 2 * (0.25 + 0.75 * cap);
    if (s > 0) {
      const ax = Math.abs(x), rise = smooth(split - 0.02, 0.86, ax) * (1 - smooth(0.93, 1.0, ax) * 0.65);
      out += bolster * rise * hug(v) * cap + crown * (1 - ax * ax) * cap;
      if (ax < split + 0.01) {
        const edge = 1 - smooth(split - 0.09, split, ax);
        if (flutes) out -= deep * (1 - Math.abs(Math.sin(v * flutes * Math.PI)) ** 0.45) * edge * cap;
        if (pleats) out -= deep * (1 - Math.abs(Math.sin((x / split) * pleats * Math.PI / 2 + Math.PI / 2 * (pleats % 2 ? 0 : 1))) ** 0.45) * edge * cap;
        out -= 0.007 * smooth(split - 0.05, split, ax) * cap;
      }
    }
    return [x * W, y * len, out];
  };
  // (the front's middle panel is where |x| < split: the angle there)
  const u1 = Math.acos(Math.min(1, split ** (1 / 0.42))) / (Math.PI * 2), u2 = 0.5 - u1, nv = Math.max(18, flutes * 6);
  const place = (g) => g.applyMatrix4(put);
  T.push(A, place(skin(f, pleats ? Math.max(20, pleats * 7) : 16, nv, [u1, u2])));
  T.push(B, place(skin(f, 9, nv, [0, u1]))); T.push(B, place(skin(f, 9, nv, [u2, 0.5]))); T.push(B, place(skin(f, 14, 14, [0.5, 1])));
  if (S) for (const u of [u1 * 0.94, 1 - (1 - u2) + u1 * 0.06]) {
    const nm = new THREE.Matrix3().getNormalMatrix(put), pts = [];
    for (let k = 0; k <= 30; k++) { const v = 0.09 + 0.82 * k / 30, p = new THREE.Vector3(...f(u, v)).applyMatrix4(put), n = new THREE.Vector3(0, 0, 1).applyMatrix3(nm); pts.push({ p: p.toArray(), n: n.toArray() }); }
    T.stitch(S, pts);
  }
}
