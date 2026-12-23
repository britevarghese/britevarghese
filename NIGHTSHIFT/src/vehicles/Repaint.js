// Models with their paint in the picture itself (an autorickshaw's yellow, a scooter's red, a lorry's orange): a colour
// given to the vehicle never reached them, so every one of them on the road was the same one. Here the paint is found in
// the picture by its hue and made a plain light one that takes any colour, its shading, dirt and lettering kept.
import * as THREE from 'three';

// hue: from, to (degrees, may pass 0); sat, val: how strong and how bright at least; mats: the materials (all, if none)
export const REPAINT = {
  auto: { hue: [30, 60], sat: 0.6, val: 0.45, mats: /^paint/ },
  scooter: { hue: [335, 12], sat: 0.6, val: 0.12, mats: /Gadget|^Object004/ },
  bullet: { hue: [350, 10], sat: 0.85, val: 0.6, mats: /^texture|^Material\.005/ },
  streetbike: { hue: [195, 250], sat: 0.35, val: 0.02, mats: /^paint/ },
  lorry: { hue: [8, 38], sat: 0.55, val: 0.3, mats: /Surface(7|13|14|15)SG/ },
  pvtbus: { hue: [44, 64], sat: 0.6, val: 0.5, plain: true },
  // (black all over, its body panels told from the hard top and the bumpers only by being metal; the grille stays black)
  thar: { metal: true, but: (x, y, z) => z > 1.3 && Math.abs(x) < 0.52 && y > 0.6 && y < 1.12 },
};

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// how much of the paint is in a colour (0-255 each): 0 to 1
function share(R, r, g, b) {
  if (R.metal) return smooth(105, 150, b);
  const M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m;
  if (!d || M < 4) return 0;
  const h = 60 * (M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4), [a, z] = R.hue, span = (z - a + 360) % 360, off = ((h - a - span / 2 + 540) % 360) - 180;
  return smooth(span / 2 + 6, span / 2 - 2, Math.abs(off)) * smooth(R.sat - 0.12, R.sat + 0.05, d / M) * smooth(R.val * 0.6, R.val, M / 255);
}
const LIN = new Float32Array(256); for (let i = 0; i < 256; i++) LIN[i] = i < 11 ? i / 3294.6 : ((i / 255 + 0.055) / 1.055) ** 2.4;
const back = (v) => 255 * (v < 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const lum = (r, g, b) => LIN[r] * 0.2126 + LIN[g] * 0.7152 + LIN[b] * 0.0722;

const drain = (it) => { for (;;) { const q = it.next(); if (q.done) return q.value; } };
const pixels = (map) => {
  const w = map.image.width, h = map.image.height, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(map.image, 0, 0); return g.getImageData(0, 0, w, h).data;
};
// (in steps of a few milliseconds: the types come in while the game is running)
const masks = new Map();   // (picture -> what of it is paint, and how light each of it is against the rest)
function* maskSteps(map, R) {
  let K = masks.get(map.image); if (K) return K;
  const w = map.image.width, h = map.image.height, D = pixels(map), S = new Uint8Array(w * h), H = new Uint32Array(256); let n = 0;
  yield;
  for (let i = 0, o = 0; i < S.length; i++, o += 4) { if (i && !(i % 65536)) yield; const s = share(R, D[o], D[o + 1], D[o + 2]); if (s > 0) { S[i] = s * 255; if (s > 0.9) { H[Math.min(255, back(lum(D[o], D[o + 1], D[o + 2]))) | 0]++; n++; } } }
  // (the light parts of the paint are the colour itself, the rest its shade)
  let ref = 255, c = 0; for (let i = 0; i < 256; i++) { c += H[i]; if (c > n * 0.7) { ref = i; break; } }
  K = { w, h, D, S, ref: Math.max(0.002, LIN[Math.max(1, ref)]), flip: map.flipY };
  masks.set(map.image, K); return K;
}
const maskOf = (map, R) => drain(maskSteps(map, R));
// the picture with its paint in this colour (none: white, to be multiplied by one)
function* paintedSteps(map, R, color = null) {
  const K = yield* maskSteps(map, R), { w, h, S, ref } = K, D = K.D || pixels(map), cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d'), I = g.createImageData(w, h), O = I.data, C = color ? [color.r, color.g, color.b] : [1, 1, 1];
  // (by its lightness, 0-255, once: the same few hundred answers for a million points)
  const T = C.map((c) => { const t = new Uint8Array(1025); for (let i = 0; i < 1025; i++) t[i] = Math.min(255, back(Math.min(1, (i / 512) * c))); return t; });
  for (let i = 0, o = 0; i < S.length; i++, o += 4) {
    if (i && !(i % 65536)) yield;
    const s = S[i] / 255; O[o + 3] = D[o + 3];
    if (!s) { O[o] = D[o]; O[o + 1] = D[o + 1]; O[o + 2] = D[o + 2]; continue; }
    const q = Math.min(1024, (lum(D[o], D[o + 1], D[o + 2]) / ref) * 512) | 0;
    for (let k = 0; k < 3; k++) O[o + k] = D[o + k] + (T[k][q] - D[o + k]) * s;
  }
  g.putImageData(I, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.flipY = map.flipY; t.colorSpace = map.colorSpace; t.wrapS = map.wrapS; t.wrapT = map.wrapT; t.anisotropy = map.anisotropy; t.channel = map.channel; t.offset.copy(map.offset); t.repeat.copy(map.repeat); t.rotation = map.rotation;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  return t;
}
const from = (R, mat) => (R.metal ? mat.metalnessMap : mat.map);   // (the picture it is told by)
const ofPaint = (R, c) => { const h = c.getHex(); return share(R, h >> 16, (h >> 8) & 255, h & 255) > 0.5; };
export const takesPaint = (type, mat) => { const R = REPAINT[type]; return !!R && (R.mats ? R.mats.test(mat.name) : true) && (R.metal ? !!mat.metalnessMap?.image : mat.map?.image ? true : !!R.plain && !mat.map && !mat.transparent && ofPaint(R, mat.color)); };

// the points of the picture under one triangle: not paint
function clear(K, u0, v0, u1, v1, u2, v2) {
  const f = (v) => (K.flip ? 1 - v : v) * K.h, X = [u0 * K.w, u1 * K.w, u2 * K.w], Y = [f(v0), f(v1), f(v2)], den = (Y[1] - Y[2]) * (X[0] - X[2]) + (X[2] - X[1]) * (Y[0] - Y[2]); if (Math.abs(den) < 1e-9) return;
  for (let y = Math.max(0, Math.floor(Math.min(...Y))); y <= Math.min(K.h - 1, Math.max(...Y)); y++) for (let x = Math.max(0, Math.floor(Math.min(...X))); x <= Math.min(K.w - 1, Math.max(...X)); x++) {
    const a = ((Y[1] - Y[2]) * (x + 0.5 - X[2]) + (X[2] - X[1]) * (y + 0.5 - Y[2])) / den, b = ((Y[2] - Y[0]) * (x + 0.5 - X[2]) + (X[0] - X[2]) * (y + 0.5 - Y[2])) / den;
    if (a > -0.1 && b > -0.1 && a + b < 1.1) K.S[y * K.w + x] = 0;
  }
}
// one geometry (no index, its corners three by three) in two: what is in the paint, and the rest
export function splitPaint(type, mat, geo) {
  const R = REPAINT[type], map = from(R, mat); if (!map) return [geo, null];
  const K = maskOf(map, R), P0 = geo.attributes.position.array, uv = geo.attributes.uv.array, n = uv.length / 6 | 0, on = new Uint8Array(n); let c = 0;
  const at = (u, v) => { u -= Math.floor(u); v -= Math.floor(v); if (K.flip) v = 1 - v; return K.S[Math.min(K.h - 1, (v * K.h) | 0) * K.w + Math.min(K.w - 1, (u * K.w) | 0)] > 110 ? 1 : 0; };
  for (let i = 0; i < n; i++) {
    const o = i * 6, u0 = uv[o], v0 = uv[o + 1], u1 = uv[o + 2], v1 = uv[o + 3], u2 = uv[o + 4], v2 = uv[o + 5], u = (u0 + u1 + u2) / 3, v = (v0 + v1 + v2) / 3;
    // (a part left as it is: out of the picture's paint too, for a vehicle of its own, below)
    if (R.but) { const q = i * 9; if (R.but((P0[q] + P0[q + 3] + P0[q + 6]) / 3, (P0[q + 1] + P0[q + 4] + P0[q + 7]) / 3, (P0[q + 2] + P0[q + 5] + P0[q + 8]) / 3)) { clear(K, u0, v0, u1, v1, u2, v2); continue; } }
    if (at(u, v) * 2 + at((u + u0) / 2, (v + v0) / 2) + at((u + u1) / 2, (v + v1) / 2) + at((u + u2) / 2, (v + v2) / 2) >= 2) { on[i] = 1; c++; }
  }
  if (!c) return [null, geo]; if (c === n) return [geo, null];
  const a = new THREE.BufferGeometry(), b = new THREE.BufferGeometry();
  for (const [k, A] of Object.entries(geo.attributes)) {
    const st = A.itemSize * 3, P = new Float32Array(c * st), Q = new Float32Array((n - c) * st); let p = 0, q = 0;
    for (let i = 0; i < n; i++) { const s = A.array.subarray(i * st, i * st + st); if (on[i]) { P.set(s, p); p += st; } else { Q.set(s, q); q += st; } }
    a.setAttribute(k, new THREE.BufferAttribute(P, A.itemSize)); b.setAttribute(k, new THREE.BufferAttribute(Q, A.itemSize));
  }
  return [a, b];
}
// the picture the traffic's paint takes: the same for all of a type, each one's colour multiplied in
export function* plainPaint(type, mat) {
  const R = REPAINT[type], map = from(R, mat); if (!map) return null;
  const K = yield* maskSteps(map, R); if (R.metal) { K.D = null; return null; }
  if (!K.white) { K.white = yield* paintedSteps(map, R); K.D = null; }   // (the picture's own points: read again if they're ever wanted)
  return K.white;
}
// the material of a part that is all paint
export function asPaint(type, mat, white) {
  mat.map = white; mat.vertexColors = false; mat.color.setRGB(1, 1, 1);
  if (REPAINT[type].metal) { mat.metalnessMap = mat.roughnessMap = mat.aoMap = null; mat.metalness = 0.1; mat.roughness = 0.3; }
  return mat;
}
// one vehicle of its own (taken by the player): its materials in the colour it had in the traffic
export function repaint(type, mats, color) {
  const R = REPAINT[type]; if (!R) return false;
  for (const m of mats) {
    if (!takesPaint(type, m)) continue;
    if (!m.map) { m.color.copy(color); continue; }
    if (R.metal) {   // (one colour over the metal, and that no longer metal)
      const K = maskOf(m.metalnessMap, R), flat = (map, C) => {
        const D = pixels(map), w = map.image.width, h = map.image.height, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o += 4) { const s = K.S[((y * K.h / h) | 0) * K.w + ((x * K.w / w) | 0)] / 255; for (let k = 0; k < 3; k++) D[o + k] += (C[k] - D[o + k]) * s; }
        const t = map.clone(); cv.getContext('2d').putImageData(new ImageData(D, w, h), 0, 0); t.source = new THREE.Source(cv); t.needsUpdate = true; return t;
      };
      const c = color.getHex(); m.map = flat(m.map, [c >> 16, (c >> 8) & 255, c & 255]); m.metalnessMap = m.roughnessMap = flat(m.metalnessMap, [255, 77, 26]); m.needsUpdate = true; continue;
    }
    m.map = drain(paintedSteps(m.map, R, color)); m.color.setRGB(1, 1, 1); m.needsUpdate = true;
  }
  return true;
}
