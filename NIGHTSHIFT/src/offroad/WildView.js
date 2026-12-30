// The ground off the road as one sees it close by: drawn from the very grid the tyres stand on (Patch.js), so a wheel is never in it or over it. Three meshes
// that move with you, each point's height read from a texture on the graphics card: one with a point every 25 cm close by (ruts have their walls and their
// floor), one a metre, one two metres apart further out; past that the land's own mesh (KeralaTile), which leaves this place to it (Hole.js). Its surface is
// photo-scanned ground - turf, weeds, dead leaves, red laterite, granite, mud, sand (public/assets/ground/CREDITS.md) -, each blended into the next by its own relief.
import * as THREE from 'three';
import { NC, NF, FINE } from './Patch.js';
import { WILD, BAND } from './Hole.js';

const DIR = '/assets/ground/';
// the file, how many m one copy covers (each a part of 240 m), how rough, its colour's gain, how much its relief decides where it shows
const LAYERS = [['grass004', 2.4, 0.95, [0.62, 0.72, 0.7], 0.45], ['brown_mud_leaves_01', 2.4, 0.92, [0.75, 0.86, 0.8], 0.45], ['leaves_forest_ground', 1.5, 0.95, [0.8, 0.78, 0.74], 0.5], ['red_laterite_soil_stones', 2, 0.9, [1.5, 1.45, 1.2], 0.5], ['rock_surface', 4, 0.8, [1.15, 1.2, 1.25], 0.6], ['red_dirt_mud_01', 1.5, 0.55, [0.5, 0.47, 0.47], 0.2], ['coast_sand_01', 4, 0.93, [1.21, 1.39, 0.92], 0.25]];

// a picture's pixels at a size (off the page's own thread as far as the browser decodes there)
async function pixels(name, w, h, src) {
  const b = await createImageBitmap(await (await fetch(DIR + name)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none', ...(src ? {} : { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' }) }), c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h }), x = c.getContext('2d', { willReadFrequently: true });
  if (src) x.drawImage(b, ...src, 0, 0, w, h); else x.drawImage(b, 0, 0, w, h); b.close?.(); return x.getImageData(0, 0, w, h).data;
}
const _tex = {};
/** The scans, in two arrays: colour with its relief in alpha, and the way each bit faces. size: 1024 or less */
export function groundTextures(size) {
  return (_tex[size] ||= (async () => {
    const n = LAYERS.length, D = Math.min(512, size), color = new Uint8Array(size * size * 4 * n), face = new Uint8Array(D * D * 2 * n), rest = () => new Promise((r) => setTimeout(r));
    for (let i = 0; i < n; i++) {
      const f = LAYERS[i][0], c = await pixels(f + '_c.webp', size, size); await rest(); const d = await pixels(f + '_d.webp', 1536, 512, [0, 0, 1536, 512]); await rest(); const k = 512 / size, o = i * size * size * 4, q = i * D * D * 2, kd = 512 / D;
      for (let y = 0; y < size; y++) { const ys = Math.floor(y * k) * 1536; for (let x = 0, a = o + y * size * 4, b = y * size * 4; x < size; x++, a += 4, b += 4) { color[a] = c[b]; color[a + 1] = c[b + 1]; color[a + 2] = c[b + 2]; color[a + 3] = d[(ys + 1024 + Math.floor(x * k)) * 4]; } } await rest();
      for (let y = 0; y < D; y++) for (let x = 0; x < D; x++) { const a = q + (y * D + x) * 2, b = Math.floor(y * kd) * 1536 + Math.floor(x * kd); face[a] = d[b * 4]; face[a + 1] = d[(b + 512) * 4]; } await rest();
    }
    const arr = (data, s, format, srgb) => { const t = new THREE.DataArrayTexture(data, s, s, n); t.format = format; t.type = THREE.UnsignedByteType; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.unpackAlignment = 1; t.needsUpdate = true; t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; return t; };
    return { color: arr(color, size, THREE.RGBAFormat, true), face: arr(face, D, THREE.RGFormat, false) };
  })());
}

// a square of points `step` m apart, half m to each side, with a square hole in its middle. aW: 0 its own points | 1 a point of the ring further out's edge
// between two of that one's (it takes the middle of the two, along x: 1, along z: 2)
function ring(half, step, hole, snap) {
  const n = Math.round((2 * half) / step), pos = [], w = [], idx = [], at = new Map(), put = (i, k) => { const q = k * (n + 1) + i; let v = at.get(q); if (v === undefined) { at.set(q, (v = pos.length / 3)); pos.push(i * step - half, 0, k * step - half); const ex = i === 0 || i === n, ez = k === 0 || k === n; w.push(snap && ez && !ex && i % 2 ? 1 : snap && ex && !ez && k % 2 ? 2 : 0); } return v; };
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) { const x = (i + 0.5) * step - half, z = (k + 0.5) * step - half; if (hole && Math.abs(x) < hole && Math.abs(z) < hole) continue; const a = put(i, k), b = put(i + 1, k), c = put(i, k + 1), d = put(i + 1, k + 1); if ((i + k) & 1) idx.push(a, c, b, b, c, d); else idx.push(a, c, d, a, d, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('aW', new THREE.Float32BufferAttribute(w, 1)); g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); return g;
}

const VERT = `uniform highp sampler2D tC, tF; uniform ivec2 uAt; uniform vec4 uOff; uniform float uY0, uFar, uFineR, uCs; attribute float aW; varying vec2 vUv2, vRel, vCell; varying highp vec2 vAt; varying float vRut, vLow; varying vec3 vUpN;
int wr(int i, int n) { return i & (n - 1); }
vec4 cAt(ivec2 c) { return texelFetch(tC, ivec2(wr(c.x, ${NC}), wr(c.y, ${NC})), 0); }
float cH(ivec2 c) { vec4 q = cAt(c); return q.x + q.y; }
/* (as the next ring out has it, whose points are uCs m apart: the two meet without a crack) */
float cB(vec2 p) { p /= uCs; vec2 f = floor(p), t = p - f; int s = int(uCs + 0.5); ivec2 c = uAt + ivec2(f) * s; return mix(mix(cH(c), cH(c + ivec2(s, 0)), t.x), mix(cH(c + ivec2(0, s)), cH(c + ivec2(s, s)), t.x), t.y); }
vec2 fH(vec2 p) { ivec2 c = uAt * ${1 / FINE} + ivec2(floor(p * ${(1 / FINE).toFixed(1)} + 0.5)); return texelFetch(tF, ivec2(wr(c.x, ${NF}), wr(c.y, ${NF})), 0).xy; }
`;
const VBODY = `#include <begin_vertex>
{ vec2 p = position.xz; float h, d = uStep; vRut = 0.0; vec2 g;
#ifdef NEAR
  float e = max(abs(p.x), abs(p.y)), k = smoothstep(uFineR - 2.5, uFineR - 0.5, e); vec2 f = fH(p); vRut = f.y * (1.0 - k); h = mix(f.x - f.y, k > 0.0 ? cB(p) : 0.0, k);
  float hx1 = mix(dot(fH(p + vec2(d, 0.0)), vec2(1.0, -1.0)), h, k), hx0 = mix(dot(fH(p - vec2(d, 0.0)), vec2(1.0, -1.0)), h, k), hz1 = mix(dot(fH(p + vec2(0.0, d)), vec2(1.0, -1.0)), h, k), hz0 = mix(dot(fH(p - vec2(0.0, d)), vec2(1.0, -1.0)), h, k);
  g = vec2(hx1 - hx0, hz1 - hz0) / (2.0 * d); if (k > 0.0) g = mix(g, vec2(cB(p + vec2(1.0, 0.0)) - cB(p - vec2(1.0, 0.0)), cB(p + vec2(0.0, 1.0)) - cB(p - vec2(0.0, 1.0))) * 0.5, k); vLow = clamp((hx1 + hx0 + hz1 + hz0) * 0.25 - h, -0.12, 0.12);
#else
  ivec2 c = uAt + ivec2(p); int s = int(d); h = aW > 1.5 ? (cH(c - ivec2(0, 1)) + cH(c + ivec2(0, 1))) * 0.5 : aW > 0.5 ? (cH(c - ivec2(1, 0)) + cH(c + ivec2(1, 0))) * 0.5 : cH(c); float hx1 = cH(c + ivec2(s, 0)), hx0 = cH(c - ivec2(s, 0)), hz1 = cH(c + ivec2(0, s)), hz0 = cH(c - ivec2(0, s)); g = vec2(hx1 - hx0, hz1 - hz0) / (2.0 * d); vLow = clamp(((hx1 + hx0 + hz1 + hz0) * 0.25 - h) * 0.4, -0.12, 0.12);
#endif
  transformed.y = h - uY0; vUpN = normalize(vec3(-g.x, 1.0, -g.y)); vRel = p; vAt = vec2(uAt) + p; vUv2 = p + uOff.xy; vCell = (uOff.zw + p + 0.5) / ${NC}.0; }`;
const FHEAD = `uniform highp sampler2DArray tCol, tFace; uniform sampler2D tK, tX, tL, uDet; uniform vec4 uWild; uniform float uWet, uRich; uniform vec4 uLay[${LAYERS.length}]; varying vec2 vUv2, vRel, vCell; varying highp vec2 vAt; varying float vRut, vLow; varying vec3 vUpN; float gRough = 0.95; vec3 gN = vec3(0.0, 1.0, 0.0);
`;
const FBODY = `
{ vec4 K = texture2D(tK, vCell), X = texture2D(tX, vCell); float far = length(vRel);
  /* (it ends raggedly, as turf does at a road's edge or a yard's: drawn solid all the same, or the shading worked out from the picture's depth goes wrong on it) */
  float rag = texture2D(uDet, vUv2 / 1.7 + 0.11).r * 0.6 + texture2D(uDet, vUv2 / 5.3 + 0.71).g * 0.4; if (X.g < 0.03 + 0.3 * smoothstep(0.25, 0.75, rag) || (far - uWild.z + ${BAND}.0) / ${BAND}.0 > rag * 0.9 + 0.05) discard;
  vec3 dA = texture2D(uDet, vUv2 / 11.0 + 0.31).rgb, dB = texture2D(uDet, vUv2 / 60.0 + 0.17).rgb; float n1 = dA.g * 0.6 + dB.g * 0.4;
  float mud = K.a < 0.05 ? 0.0 : smoothstep(0.72, 0.94, K.a + uWet * 0.62), dT = abs((X.a - 0.502) * 7.97) - 0.76, tread = X.b * exp(-dT * dT / 0.07) * (0.75 + 0.5 * n1), bare = max(smoothstep(0.015, 0.09, vRut), min(1.0, tread)), g = K.r, l = K.g, w[${LAYERS.length}];
  /* turf where it's grassiest, weeds on earth between it and the bare red ground; leaves under the trees */
  float turf = smoothstep(0.42, 0.78, g + (n1 - 0.5) * 0.5), weed = clamp(g * 1.5, 0.0, 1.0) * (1.0 - turf); w[0] = turf * (1.0 - bare) * (1.0 - mud * 0.75); w[1] = weed * (1.0 - bare * 0.9) * (1.0 - mud * 0.7) * (1.0 - l * 0.6); w[2] = l * (1.0 - bare * 0.8) * (1.0 - mud * 0.5); w[4] = K.b; w[5] = (mud * (1.0 - K.b) + bare * clamp(uWet * 1.3 - 0.2, 0.0, 1.0)) * (1.0 - X.r); w[6] = X.r; w[3] = max(0.0, 1.0 - w[0] - w[1] - w[2] - w[4] - w[5] - w[6]) + bare * 0.8 * (1.0 - X.r);   /* (through sand a track is sand, trodden and darker) */
  vec2 dx = dFdx(vUv2), dy = dFdy(vUv2); vec4 C[${LAYERS.length}]; float top = 0.0; float farK = smoothstep(9.0, 40.0, far) * 0.55;
  for (int i = 0; i < ${LAYERS.length}; i++) { C[i] = vec4(0.0); if (w[i] < 0.03) { w[i] = 0.0; continue; } float s = 1.0 / uLay[i].x; vec4 c = textureGrad(tCol, vec3(vUv2 * s, float(i)), dx * s, dy * s); if (farK > 0.01) { vec2 u = vec2(vUv2.y, -vUv2.x) * s * 0.25 + 0.37; c.rgb = mix(c.rgb, textureGrad(tCol, vec3(u, float(i)), dx.yx * s * 0.25, dy.yx * s * 0.25).rgb, farK); } C[i] = c; w[i] += (c.a - 0.5) * uLay[i].z * min(1.0, w[i] * 4.0); top = max(top, w[i]); }
  vec3 col = vec3(0.0); float sum = 0.0, rough = 0.0; vec2 nn = vec2(0.0);
  for (int i = 0; i < ${LAYERS.length}; i++) { float k = max(0.0, w[i] - top + 0.22); if (k <= 0.0 || C[i].a + C[i].r <= 0.0) continue; vec3 cc = i == 2 ? mix(vec3(dot(C[i].rgb, vec3(0.34, 0.5, 0.16))), C[i].rgb, 0.4) * vec3(0.72, 0.57, 0.42) : C[i].rgb, gn = i == 2 ? vec3(1.0) : i == 0 ? vec3(0.62, 0.72, 0.7) : i == 1 ? vec3(0.75, 0.86, 0.8) : i == 3 ? vec3(1.5, 1.45, 1.2) : i == 4 ? vec3(1.15, 1.2, 1.25) : i == 5 ? vec3(0.56, 0.35, 0.22) : vec3(1.21, 1.39, 0.92); col += cc * gn * k; rough += uLay[i].y * k; sum += k;if (uRich > 0.5 && far < 45.0) { float s = 1.0 / uLay[i].x; nn += (textureGrad(tFace, vec3(vUv2 * s, float(i)), dx * s, dy * s).rg * 2.0 - 1.0) * k; } }
  col /= max(sum, 0.001); nn /= max(sum, 0.001); rough /= max(sum, 0.001);
  /* drier and yellower on the knolls, lusher in the hollows, tens of metres across */
  float gr = clamp(w[0] + w[1] * 0.6, 0.0, 1.0), lush = smoothstep(0.35, 0.65, dB.b * 0.6 + dA.b * 0.4); col *= mix(vec3(1.0), mix(vec3(1.3, 1.1, 0.78), vec3(0.78, 0.92, 0.84), lush), gr * 0.8) * (0.86 + 0.28 * dA.g);
  /* a hollow is darker than a hump: less of the sky gets in; and wet through after rain, water standing in the deepest of it */
  col *= clamp(1.0 - vLow * 3.2, 0.62, 1.2) * mix(1.0, 0.8, bare); float wetK = clamp(uWet * (0.7 + 0.5 * mud + bare * 0.4) + mud * 0.35, 0.0, 1.0); col *= mix(1.0, 0.56, wetK * (1.0 - 0.45 * gr)); rough = mix(rough, 0.52, wetK * (1.0 - 0.7 * gr)); float pool = smoothstep(0.75, 1.0, uWet) * smoothstep(0.35, 0.8, mud + bare) * smoothstep(0.02, 0.06, vLow + vRut * 0.5 + (0.5 - C[5].a) * 0.05); rough = mix(rough, 0.05, pool); col = mix(col, vec3(0.06, 0.036, 0.022), pool * 0.75); nn *= 1.0 - pool;
  /* further off it takes on the land's own look (KeralaTile's shader, as that is from there), so that where the one gives way to the other there's no line across the country */
  float off = smoothstep(uWild.z * 0.35, uWild.z - ${BAND}.0, far) * (1.0 - X.b); if (off > 0.0) { vec3 b = texture2D(tL, vCell).rgb, a = texture2D(uDet, vUv2 / 2.4).rgb, e = texture2D(uDet, vAt.yx / 11.0 + 0.31).rgb, c = texture2D(uDet, vAt / 71.0 + 0.17).rgb; float gn = clamp((b.g - max(b.r, b.b)) * 9.0, 0.0, 1.0);
    b *= mix(1.0, 0.42 + 0.92 * a.r, mix(0.4, 1.0, gn)) * (0.74 + 0.4 * e.g); b = mix(b, vec3(dot(b, vec3(0.3, 0.55, 0.15))), 0.16 * gn) * mix(vec3(1.0), vec3(0.86, 0.84, 0.6), gn); b *= mix(vec3(1.0), mix(vec3(1.16, 1.06, 0.8), vec3(0.8, 0.95, 0.88), smoothstep(0.3, 0.7, c.b * 0.6 + e.b * 0.4)), max(gn, 0.3)); b = mix(b, vec3(0.2, 0.115, 0.07) * (0.7 + 0.6 * a.r), smoothstep(0.56, 0.74, c.g * 0.55 + e.r * 0.45) * gn * 0.6); col = mix(col, b * (1.0 - 0.4 * wetK), off); rough = mix(rough, 0.95, off); }
  diffuseColor = vec4(col, 1.0); gRough = rough; gN = normalize(vUpN + vec3(nn.x, 0.0, -nn.y) * (1.0 - smoothstep(20.0, 45.0, far)) * 0.75); }`;

export class WildView {
  constructor(scene, M, patch, o = {}) {
    this.scene = scene; this.P = patch; this.low = !!o.low; const P = patch, data = (a, n, f, type, filter) => { const t = new THREE.DataTexture(a, n, n, THREE.RGBAFormat, type); t.minFilter = t.magFilter = filter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = false; t.needsUpdate = true; return t; };
    this.tC = data(P.CT, NC, 4, THREE.FloatType, THREE.NearestFilter); this.tF = data(P.FT, NF, 4, THREE.FloatType, THREE.NearestFilter); this.tK = data(P.CK, NC, 4, THREE.UnsignedByteType, THREE.LinearFilter); this.tX = data(P.CX, NC, 4, THREE.UnsignedByteType, THREE.LinearFilter); this.tL = data(P.CL, NC, 4, THREE.UnsignedByteType, THREE.LinearFilter); this.tL.colorSpace = THREE.SRGBColorSpace;
    const U = this.U = { tC: { value: this.tC }, tF: { value: this.tF }, tK: { value: this.tK }, tX: { value: this.tX }, tL: { value: this.tL }, tCol: { value: null }, tFace: { value: null }, uDet: { value: M.terrainDetail }, uAt: { value: new THREE.Vector2() }, uOff: { value: new THREE.Vector4() }, uY0: { value: 0 }, uFar: { value: 0 }, uFineR: { value: 0 }, uWild: WILD.uWild, uWet: { value: 0 }, uRich: { value: o.low ? 0 : 1 }, uLay: { value: LAYERS.map((l) => new THREE.Vector4(l[1], l[2], l[4], 0)) } };
    this.at = { x: NaN, z: NaN }; this.group = new THREE.Group(); this.group.name = 'wild'; this.group.visible = false; scene.add(this.group); this.meshes = [];
    const low = this.low, near = low ? 14 : 20, mid = low ? 40 : 48, far = low ? 80 : 112, S = low ? [0.5, 2, 2] : [0.25, 1, 2];
    const mat = (nearOne, step) => {
      const m = new THREE.MeshStandardMaterial({ name: 'wildGround', color: 0xffffff, roughness: 0.95, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }); if (nearOne) m.defines = { ...m.defines, NEAR: '' };
      m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, U, { uStep: { value: step }, uCs: { value: S[1] } }); sh.vertexShader = 'uniform float uStep;\n' + VERT + sh.vertexShader.replace('#include <begin_vertex>', VBODY);
        sh.fragmentShader = FHEAD + sh.fragmentShader.replace('#include <map_fragment>', FBODY).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize((viewMatrix * vec4(gN, 0.0)).xyz);').replace('#include <normal_fragment_maps>', '');
      }; m.customProgramCacheKey = () => 'wild' + (nearOne ? 'N' : 'F'); return m;   // (the same for every quality: a change of it in the middle of a drive makes no new shader)
    };
    const add = (g, m) => { const o2 = new THREE.Mesh(g, m); o2.frustumCulled = false; o2.receiveShadow = true; o2.castShadow = false; o2.name = 'wildGround'; this.group.add(o2); this.meshes.push(o2); return o2; };
    this.nearR = near; add(ring(near, S[0], 0, false), mat(true, S[0])); if (S[1] < S[2]) { add(ring(mid, S[1], near, true), mat(false, S[1])); add(ring(far, S[2], mid, false), mat(false, S[2])); } else add(ring(far, S[2], near, false), mat(false, S[2])); this.far = far;
    this.ready = false; groundTextures(low ? 512 : 1024).then((t) => { U.tCol.value = t.color; U.tFace.value = t.face; this.ready = true; }).catch((e) => console.error('[Wild] ' + e.message));
  }
  // rows changed since: sent, a row at a time
  _send(rows, tex, n) { const T = Array.isArray(tex) ? tex : [tex]; let any = false; for (let r = 0; r < n; r++) if (rows[r]) { rows[r] = 0; any = true; for (const t of T) t.addUpdateRange(r * n * 4, n * 4); } if (any) for (const t of T) t.needsUpdate = true; }
  update(dt, f, P) {
    const U = this.U; this._send(P.rowsC, [this.tC, this.tK, this.tX, this.tL], NC); this._send(P.rowsF, this.tF, NF);
    // (moved on two metres at a time, so that every point stays on the grid's own)
    const x = Math.round(f.x / 2) * 2, z = Math.round(f.z / 2) * 2, g = this.group; if (x !== this.at.x || z !== this.at.z) { this.at.x = x; this.at.z = z; U.uAt.value.set(x, z); const md = (a, b) => ((a % b) + b) % b; U.uOff.value.set(md(x, 240), md(z, 240), md(x, NC), md(z, NC)); const y = Math.round(f.y); U.uY0.value = y; g.position.set(x, y, z); g.updateMatrixWorld(true); }
    U.uWet.value = P.wet; const far = Math.min(this.far - 2, P.farC - 3), W = WILD.uWild.value, on = this.ready && far > 22; W.set(x, z, on ? (W.z > 0 ? Math.min(far, W.z + dt * 60) : 23) : 0, 0); WILD.uWildX.value = this.tX; U.uFineR.value = Math.min(this.nearR, Math.max(0, P.farF - 2)); g.visible = on;
  }
  dispose() { this.group.removeFromParent(); for (const m of this.meshes) { m.geometry.dispose(); m.material.dispose(); } for (const t of [this.tC, this.tF, this.tK, this.tX, this.tL]) t.dispose(); WILD.uWild.value.set(0, 0, 0, 0); }
}
