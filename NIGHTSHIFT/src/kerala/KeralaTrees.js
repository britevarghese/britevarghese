// KeralaTrees: Kerala's greenery. Every tile scatters coconut palms, broadleaf trees (mango, jackfruit, rain
// trees), banana plants and bushes by land use, densest round the houses the way Kerala's compounds are.
// Two levels of detail: each tile draws all its plants as cheap low-poly instances (one draw call per kind),
// and one shared set of detailed meshes is refilled with the plants near the camera. A shader swap at
// radius uR hides the cheap copy where the detailed one is drawn, so nothing has to be re-uploaded per tile.
// The detailed plants are leaf cards on a generated atlas (leaf clusters, pinnate palm fronds, banana leaves,
// bark), lit with normals pointing out of the crown so the foliage reads as a soft volume.
// Closest of all (within uM), the coconut and areca palms, broadleaf trees and banana plants are real models
// (public/assets/models/props/tree_*.glb, tools/import-props.mjs), on the same instance matrices; shrubs and rubber
// trees are made from the broadleaf's own leaves. Once those are in, pictures of them (TreeImpostors) stand for them
// everywhere further off, in place of the generated plants and the distant lumps.
import { inField } from '../air/Field.js';
import * as THREE from 'three';
import { twoCounts } from '../renderer/ViewCull.js';
import { mergeFast as mergeGeometries } from '../core/MergeFast.js';   // (three's, with a fast path: see there)
import { TILE, C, ROAD_HALF } from './KeralaTile.js';
import { cutoutTexture } from '../renderer/Textures.js';
import { inPorch } from './Porches.js';
import { TreeImpostors, measure, CROWN_AO, LEAF_SHEEN, LEAF_LIGHT, DITHER } from './TreeImpostors.js';
// (not Math.hypot: a new boxed number every call)
const hyp = (a, b) => Math.sqrt(a * a + b * b);

export const KIND = { palm: 0, broad: 1, banana: 2, bush: 3, areca: 4, rubber: 5, bamboo: 6, grass: 7 };
const KINDS = 8;
const WHITE = new THREE.Color(1, 1, 1);
// the real models, by kind (loaded once the asset manager is up; the generated plants stand in until then)
// (an areca palm is the coconut palm's shape on a slimmer scale: the same model, half as wide)
const MODELS = { [KIND.palm]: 'props/tree_coconut.glb', [KIND.broad]: 'props/tree_broad.glb', [KIND.banana]: 'props/tree_banana.glb', [KIND.areca]: ['props/tree_coconut.glb', 0.5] };

// the models' leaves are paler than leaves are in this light: deeper and greener
const LEAF = { all: new THREE.Color(0.36, 0.49, 0.42), [KIND.palm]: new THREE.Color(0.74, 0.9, 0.72), [KIND.areca]: new THREE.Color(0.74, 0.9, 0.72), [KIND.banana]: new THREE.Color(0.8, 0.95, 0.6) };

// atlas regions (u0, v0, u1, v1), v up
const AW = 512, AH = 256;
const R_LEAF = [0, 0, 0.5, 1], R_FROND = [0.5, 0, 0.75, 1], R_BANANA = [0.75, 0, 0.875, 1];
const R_FOLIAGE = [0.88, 0.55, 0.93, 0.95], R_BARK = [0.88, 0.05, 0.93, 0.45], R_PALMBARK = [0.95, 0.05, 1, 0.95];

function atlas() {
  const cv = document.createElement('canvas'); cv.width = AW * 2; cv.height = AH * 2;
  const g = cv.getContext('2d', { willReadFrequently: true }); g.scale(2, 2);   // (painted at twice the size: standing under a tree its leaves were blots)
  let s = 12345;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const X = (u) => u * AW, Y = (v) => (1 - v) * AH;
  const green = (l = 0) => `hsl(${88 + rnd() * 28}, ${38 + rnd() * 25}%, ${16 + l + rnd() * 18}%)`;
  // leaf clusters: hundreds of small pointed ovals, darker in the middle
  // in several sprigs, so the card's outline is ragged rather than a disc
  const sprigs = [[128, 128, 62]];
  for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283 + rnd() * 0.5, d = 55 + rnd() * 25; sprigs.push([128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 26 + rnd() * 18]); }
  for (let i = 0; i < 1600; i++) {
    const [cx, cy, sr] = sprigs[i % sprigs.length], a = rnd() * 6.283, r = Math.sqrt(rnd()) * sr;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    g.save(); g.translate(x, y); g.rotate(rnd() * 6.283);
    g.fillStyle = green(hyp(x - 128, y - 128) / 120 * 14);
    g.beginPath(); g.ellipse(0, 0, 7 + rnd() * 5, 3 + rnd() * 1.8, 0, 0, 6.283); g.fill();
    g.restore();
  }
  // palm frond: rib up the middle, leaflets out to both sides, longer mid-frond
  g.save(); g.translate(X(0.625), 0);
  g.strokeStyle = '#8a8a40'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, AH); g.lineTo(0, 0); g.stroke();
  for (let y = 4; y < AH; y += 4) {
    const t = 1 - y / AH, len = 58 * Math.sin(Math.PI * Math.min(1, t * 1.15 + 0.05)) + 6;
    for (const side of [-1, 1]) {
      g.strokeStyle = green(4); g.lineWidth = 2.6;
      g.beginPath(); g.moveTo(0, y); g.quadraticCurveTo(side * len * 0.5, y - 6, side * len, y + 10 + rnd() * 6); g.stroke();
    }
  }
  g.restore();
  // banana leaf: broad, bright, with a pale midrib, side veins and tears
  g.save(); g.translate(X(0.8125), 0);
  g.fillStyle = '#5f9a2e'; g.beginPath(); g.moveTo(0, AH); g.bezierCurveTo(-34, AH * 0.75, -32, AH * 0.2, 0, 0); g.bezierCurveTo(32, AH * 0.2, 34, AH * 0.75, 0, AH); g.fill();
  g.strokeStyle = 'rgba(200,220,120,0.55)'; g.lineWidth = 1;
  for (let y = 6; y < AH; y += 5) { g.beginPath(); g.moveTo(0, y); g.lineTo(-30, y - 6); g.moveTo(0, y); g.lineTo(30, y - 6); g.stroke(); }
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 9; i++) { const y = 20 + rnd() * (AH - 40), side = rnd() < 0.5 ? -1 : 1; g.beginPath(); g.moveTo(side * 34, y); g.lineTo(side * 3, y - 3); g.lineTo(side * 34, y + 2); g.fill(); }
  g.globalCompositeOperation = 'source-over';
  g.strokeStyle = '#c8d890'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, AH); g.lineTo(0, 0); g.stroke();
  g.restore();
  // solid foliage, bark, palm bark (ringed)
  g.fillStyle = '#2f5222'; g.fillRect(X(0.875), 0, X(0.06), AH / 2);
  for (let i = 0; i < 300; i++) { g.fillStyle = rnd() < 0.5 ? '#3a6028' : '#24401a'; g.fillRect(X(0.875) + rnd() * X(0.06), rnd() * AH / 2, 3, 3); }
  g.fillStyle = '#4a3e32'; g.fillRect(X(0.875), AH / 2, X(0.06), AH / 2);
  for (let i = 0; i < 80; i++) { g.fillStyle = rnd() < 0.5 ? '#5a4c3e' : '#3a3026'; g.fillRect(X(0.875) + rnd() * X(0.06), AH / 2 + rnd() * AH / 2, 2, 10); }
  g.fillStyle = '#8a7c66'; g.fillRect(X(0.94), 0, X(0.06), AH);
  for (let y = 0; y < AH; y += 6) { g.fillStyle = '#6a5e4c'; g.fillRect(X(0.94), y, X(0.06), 2); }
  return cutoutTexture(cv);
}

// a tuft of grass: thin tapering blades fanning up from the root, light at the tips (its own small texture)
function grassTex() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const g = cv.getContext('2d', { willReadFrequently: true }); g.scale(2, 2);
  let s = 4242;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 70; i++) {
    const x0 = 64 + (rnd() - 0.5) * 30, lean = (rnd() - 0.5) * 70, h = 60 + rnd() * 66, w = 1.6 + rnd() * 2.2;
    const tip = [x0 + lean, 128 - h], mid = [x0 + lean * 0.35, 128 - h * 0.55];
    const gr = g.createLinearGradient(0, 128, 0, 128 - h);
    const hue = 75 + rnd() * 30, l = 18 + rnd() * 12;
    gr.addColorStop(0, `hsl(${hue}, 45%, ${l * 0.6}%)`); gr.addColorStop(1, `hsl(${hue - 10 + rnd() * 10}, 40%, ${l + 10}%)`);
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(x0 - w, 128); g.quadraticCurveTo(mid[0] - w * 0.6, mid[1], tip[0], tip[1]); g.quadraticCurveTo(mid[0] + w * 0.6, mid[1], x0 + w, 128); g.fill();
  }
  return cutoutTexture(cv);
}

// ------------------------------------------------------------------------------------------- geometry
// every part ends up non-indexed with position, normal, uv, color
function part(g, hex, region, { dark = 0, centre = null, up = 0 } = {}) {
  g = g.index ? g.toNonIndexed() : g.clone();
  const P = g.attributes.position, n = P.count;
  const c = new THREE.Color(hex), col = new Float32Array(n * 3);
  let y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < n; i++) { y0 = Math.min(y0, P.getY(i)); y1 = Math.max(y1, P.getY(i)); }
  for (let i = 0; i < n; i++) {
    const k = 1 - dark * (1 - (P.getY(i) - y0) / Math.max(1e-3, y1 - y0)); // darker underneath (self-shadow)
    col[i * 3] = c.r * k; col[i * 3 + 1] = c.g * k; col[i * 3 + 2] = c.b * k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  // uv into the atlas region (solid regions: the whole part samples inside it)
  const uv = g.attributes.uv ? g.attributes.uv.array.slice() : new Float32Array(n * 2).fill(0.5);
  for (let i = 0; i < n; i++) { uv[i * 2] = region[0] + (region[2] - region[0]) * uv[i * 2]; uv[i * 2 + 1] = region[1] + (region[3] - region[1]) * uv[i * 2 + 1]; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (centre) {
    // foliage: normals out of the crown (soft, volumetric light), tipped upwards a little
    const N = new Float32Array(n * 3), v = new THREE.Vector3();
    for (let i = 0; i < n; i++) { v.set(P.getX(i) - centre[0], P.getY(i) - centre[1] + up, P.getZ(i) - centre[2]).normalize(); N[i * 3] = v.x; N[i * 3 + 1] = v.y; N[i * 3 + 2] = v.z; }
    g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  } else g.computeVertexNormals();
  return g;
}
const merge = (parts) => mergeGeometries(parts);
function lumpy(r, detail, seed) {
  const g = new THREE.IcosahedronGeometry(r, detail), P = g.attributes.position, v = new THREE.Vector3();
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const bumps = new Map();
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i);
    const k = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
    if (!bumps.has(k)) bumps.set(k, 0.8 + rnd() * 0.35);
    v.multiplyScalar(bumps.get(k));
    P.setXYZ(i, v.x, v.y, v.z);
  }
  g.deleteAttribute('uv');
  return g;
}
// leaf cards scattered over a crown: quads facing out of the centre, tilted randomly
function cards(cx, cy, cz, r, count, size, seed, hex) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const out = [], q = new THREE.Quaternion(), v = new THREE.Vector3(), z = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i < count; i++) {
    // directions spread over the sphere, fewer underneath
    const y = rnd() * 1.6 - 0.6, a = rnd() * 6.283, h = Math.sqrt(Math.max(0, 1 - y * y));
    v.set(Math.cos(a) * h, y, Math.sin(a) * h);
    const g = new THREE.PlaneGeometry(size * (0.8 + rnd() * 0.4), size * (0.8 + rnd() * 0.4));
    g.rotateZ(rnd() * 6.283);            // spin in its own plane, then face outwards
    q.setFromUnitVectors(z, v); g.applyQuaternion(q);
    g.translate(cx + v.x * r * 0.85, cy + v.y * r * 0.75, cz + v.z * r * 0.85);
    out.push(part(g, hex, R_LEAF, { centre: [cx, cy - r * 0.3, cz], up: 0 }));
  }
  return out;
}

function palmHi() {
  const parts = [];
  let x = 0, y = 0;
  for (let i = 0; i < 4; i++) {
    const h = 2.8, r0 = 0.22 - i * 0.025, r1 = r0 - 0.025, a = 0.04 * (i + 1);
    parts.push(part(new THREE.CylinderGeometry(r1, r0, h, 6, 1, true).translate(0, h / 2, 0).rotateZ(-a).translate(x, y, 0), 0xffffff, R_PALMBARK));
    x += Math.sin(a) * h; y += Math.cos(a) * h;
  }
  const top = [x, y, 0];
  // fronds: a V-folded blade arching out and drooping, textured with leaflets
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2 + (k % 3) * 0.13, len = 3.6 + (k % 4) * 0.45, up = k < 4 ? 0.6 : 0;
    const pts = [[0, 0.1], [len * 0.33, 0.6 + up], [len * 0.68, 0.25 + up * 0.5], [len, -1.2 - (k % 2) * 0.3]];
    const pos = [], uvs = [];
    for (let s = 0; s < 3; s++) {
      const [d0, y0] = pts[s], [d1, y1] = pts[s + 1], w = 1.15, f = 0.28, v0 = s / 3, v1 = (s + 1) / 3;
      // right half (u 0.5..1) and left half (u 0..0.5) of the frond texture
      pos.push(d0, y0, 0, d1, y1, 0, d1, y1 - f, w, d0, y0, 0, d1, y1 - f, w, d0, y0 - f, w);
      uvs.push(0.5, v0, 0.5, v1, 1, v1, 0.5, v0, 1, v1, 1, v0);
      pos.push(d0, y0, 0, d0, y0 - f, -w, d1, y1 - f, -w, d0, y0, 0, d1, y1 - f, -w, d1, y1, 0);
      uvs.push(0.5, v0, 0, v0, 0, v1, 0.5, v0, 0, v1, 0.5, v1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.rotateY(a).translate(...top);
    parts.push(part(g, [0xd8f0b0, 0xc0e0a0, 0xe8f0b8, 0xe0d8a0][k % 4], R_FROND, { centre: [top[0], top[1] - 1.5, 0] }));
  }
  // coconut bunch
  parts.push(part(new THREE.OctahedronGeometry(0.5, 0).scale(1, 0.8, 1).translate(top[0], top[1] - 0.45, 0), 0x6e6e26, R_FOLIAGE));
  return merge(parts);
}

function broadHi() {
  const parts = [];
  parts.push(part(new THREE.CylinderGeometry(0.2, 0.32, 3.2, 6, 1, true).translate(0, 1.6, 0), 0xffffff, R_BARK));
  parts.push(part(new THREE.CylinderGeometry(0.1, 0.16, 2.2, 5, 1, true).translate(0, 1.1, 0).rotateZ(0.6).translate(0.1, 2.8, 0), 0xffffff, R_BARK));
  parts.push(part(new THREE.CylinderGeometry(0.1, 0.16, 2.0, 5, 1, true).translate(0, 1.0, 0).rotateZ(-0.55).rotateY(2).translate(0, 2.8, 0), 0xffffff, R_BARK));
  // crown: a dark core so it never looks hollow, covered in leaf cards
  const lumps = [[0, 5.5, 0, 2.5], [1.5, 5.0, 0.6, 1.9], [-1.3, 5.1, -0.7, 2.0], [0.3, 4.7, -1.5, 1.7], [-0.4, 4.8, 1.5, 1.7], [0.2, 6.5, 0.2, 1.6]];
  lumps.forEach(([x, y, z, r], i) => {
    parts.push(part(lumpy(r * 0.66, 0, 1000 + i * 77).scale(1, 0.8, 1).translate(x, y, z), 0xe8f8d0, R_FOLIAGE, { centre: [0, 5.2, 0], up: 0.5 }));
    parts.push(...cards(x, y, z, r, 8, r * 1.1, 50 + i * 13, 0xffffff));
  });
  return merge(parts);
}

function bananaHi() {
  const parts = [];
  parts.push(part(new THREE.CylinderGeometry(0.12, 0.17, 2.0, 6, 1, true).translate(0, 1.0, 0), 0x9aa060, R_PALMBARK));
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + k * 0.4, len = 2.0 + (k % 3) * 0.35, w = 0.45, droop = k % 3 === 0 ? 1.0 : 0.55;
    const pts = [[0, 0], [len * 0.25, 0.55], [len * 0.65, 0.5 - droop * 0.4], [len, -droop]];
    const pos = [], uvs = [];
    for (let s = 0; s < 3; s++) {
      const [d0, y0] = pts[s], [d1, y1] = pts[s + 1], v0 = s / 3, v1 = (s + 1) / 3;
      pos.push(d0, y0, -w, d1, y1, -w, d1, y1, w, d0, y0, -w, d1, y1, w, d0, y0, w);
      uvs.push(0, v0, 0, v1, 1, v1, 0, v0, 1, v1, 1, v0);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.rotateY(a).translate(0, 2.0, 0);
    parts.push(part(g, k % 3 === 0 ? 0xd8d0a0 : 0xffffff, R_BANANA, { centre: [0, 1.5, 0] }));
  }
  return merge(parts);
}

function bushHi() {
  const parts = [];
  [[0, 0.6, 0, 0.85], [0.6, 0.5, 0.2, 0.65], [-0.5, 0.5, -0.25, 0.65]].forEach(([x, y, z, r], i) => {
    parts.push(part(lumpy(r * 0.8, 0, 300 + i * 31).translate(x, y, z), 0xa0b090, R_FOLIAGE, { centre: [0, 0.2, 0], up: 0.4 }));
    parts.push(...cards(x, y, z, r, 5, r * 1.3, 900 + i * 7, 0xffffff));
  });
  return merge(parts);
}

// areca (kamuku): a very slim, straight, ringed grey trunk ~11 m up, a green crownshaft and a small tuft of fronds
function arecaHi() {
  const parts = [part(new THREE.CylinderGeometry(0.09, 0.13, 10.5, 6, 1, true).translate(0, 5.25, 0).rotateZ(-0.025), 0xc8ccc0, R_PALMBARK)];
  const top = [0.26, 10.5, 0];
  parts.push(part(new THREE.CylinderGeometry(0.13, 0.11, 1.1, 6, 1, true).translate(top[0], top[1] + 0.5, 0), 0x6a9a3a, R_FOLIAGE));
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + (k % 2) * 0.3, len = 2.3 + (k % 3) * 0.3;
    const pts = [[0, 0], [len * 0.4, 0.55], [len, -0.7 - (k % 2) * 0.3]], pos = [], uvs = [];
    for (let q = 0; q < 2; q++) {
      const [d0, y0] = pts[q], [d1, y1] = pts[q + 1], w = 0.7, f = 0.18, v0 = q / 2, v1 = (q + 1) / 2;
      pos.push(d0, y0, 0, d1, y1, 0, d1, y1 - f, w, d0, y0, 0, d1, y1 - f, w, d0, y0 - f, w); uvs.push(0.5, v0, 0.5, v1, 1, v1, 0.5, v0, 1, v1, 1, v0);
      pos.push(d0, y0, 0, d0, y0 - f, -w, d1, y1 - f, -w, d0, y0, 0, d1, y1 - f, -w, d1, y1, 0); uvs.push(0.5, v0, 0, v0, 0, v1, 0.5, v0, 0, v1, 0.5, v1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.rotateY(a).translate(top[0], top[1] + 1.05, 0);
    parts.push(part(g, k % 3 ? 0xd8f0b0 : 0xe8e8b0, R_FROND, { centre: [top[0], top[1], 0] }));
  }
  return merge(parts);
}

// rubber: a straight pale-grey trunk, branching high, a light narrow crown (planted in rows on the slopes)
function rubberHi() {
  const parts = [part(new THREE.CylinderGeometry(0.13, 0.2, 6.5, 6, 1, true).translate(0, 3.25, 0), 0xc8c4b8, R_BARK)];
  for (const [rz, ry] of [[0.35, 0], [-0.35, 2.1], [0.3, 4.2]]) parts.push(part(new THREE.CylinderGeometry(0.06, 0.1, 2.4, 5, 1, true).translate(0, 1.2, 0).rotateZ(rz).rotateY(ry).translate(0, 6.2, 0), 0xc0bcb0, R_BARK));
  [[0, 8.6, 0, 1.6], [0.9, 7.8, 0.3, 1.2], [-0.8, 7.9, -0.4, 1.2], [0.1, 9.6, 0.1, 1.1]].forEach(([x, y, z, r], i) => {
    parts.push(part(lumpy(r * 0.6, 0, 1400 + i * 37).scale(1, 0.85, 1).translate(x, y, z), 0xd0e8b8, R_FOLIAGE, { centre: [0, 8.2, 0], up: 0.5 }));
    parts.push(...cards(x, y, z, r, 6, r * 1.15, 140 + i * 17, 0xe0f0c8));
  });
  return merge(parts);
}

// bamboo clump: a dozen tall culms arching out from one base, feathery leaf cards along their upper half
function bambooHi() {
  const parts = [];
  let s = 777;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 12; k++) {
    const a = rnd() * 6.283, lean = 0.12 + rnd() * 0.3, h = 7 + rnd() * 4;
    const g = new THREE.CylinderGeometry(0.045, 0.07, h, 5, 1, true).translate(0, h / 2, 0).rotateZ(lean).rotateY(a).translate(Math.cos(a) * 0.3, 0, -Math.sin(a) * 0.3);
    parts.push(part(g, 0xb8c070, R_PALMBARK));
    for (let j = 0; j < 4; j++) {
      const t = 0.5 + j * 0.15, x = Math.cos(a) * (0.3 + Math.sin(lean) * h * t), y = Math.cos(lean) * h * t, z = -Math.sin(a) * (0.3 + Math.sin(lean) * h * t);
      parts.push(...cards(x, y, z, 0.9, 2, 1.3, 600 + k * 31 + j, 0xe8f8b0));
    }
  }
  return merge(parts);
}

// a tuft of tall grass: three crossed cards of the grass texture (drawn with their own material)
function grassHi() {
  const parts = [];
  for (let k = 0; k < 3; k++) {
    const g = new THREE.PlaneGeometry(0.8, 0.75).translate(0, 0.36, 0).rotateY((k / 3) * Math.PI);
    parts.push(part(g, 0xffffff, [0, 0, 1, 1], { centre: [0, -0.6, 0] }));
  }
  return merge(parts);
}

// ---------------------------------------------------------------------------------------------- distant
function palmLo() {
  // ~9 triangles: a three-sided trunk and three long fronds
  const parts = [part(new THREE.CylinderGeometry(0.15, 0.24, 11, 3, 1, true).translate(0, 5.5, 0).rotateZ(-0.06), 0x7c6c54, R_FOLIAGE)];
  const top = [0.33, 11, 0];
  for (let k = 0; k < 3; k++) {
    const g = new THREE.BufferGeometry(), len = 4.2;
    g.setAttribute('position', new THREE.Float32BufferAttribute([-len, -1.2, -0.6, len, -1.2, 0.6, 0, 0.5, 0], 3));
    g.rotateY(k / 3 * Math.PI).translate(...top);
    parts.push(part(g, 0x4d7426, R_FOLIAGE, { centre: [top[0], top[1] - 2, 0] }));
  }
  return merge(parts);
}
function blobLo() {
  // ~14 triangles: a crown on a stub of trunk; scaled per kind
  return merge([part(new THREE.CylinderGeometry(0.2, 0.3, 3.4, 3, 1, true).translate(0, 1.7, 0), 0x4e4236, R_FOLIAGE),
    part(new THREE.OctahedronGeometry(2.8, 0).scale(1.05, 0.85, 1.05).translate(0, 5.4, 0), 0x2f5424, R_FOLIAGE, { dark: 0.4, centre: [0, 4.4, 0] })]);
}

// The wind in them: the whole tree leans over and comes back, the more the higher up, each in its own time, its leaves trembling on top of that. uWind: where to (world) and how hard; the plants' own frames are turned each
// its own way, so the wind is turned into them. (They stood like a photograph, in a storm too)
const SWAY = (leaf) => `
  { vec3 ax = instanceMatrix[0].xyz; vec3 wl = vec3(uWind.x, 0.0, uWind.y) * mat3(instanceMatrix) / max(dot(ax, ax), 1e-4); vec2 at = instanceMatrix[3].xz; float ht = max(transformed.y, 0.0), ph = dot(at, vec2(0.13, 0.19)), gu = 0.55 + 0.45 * sin(uWT * 0.43 + dot(at, vec2(0.021, 0.017)));
    float le = ht * ht * 0.0042 * uWind.z * (0.55 * gu + 0.45 * sin(uWT * (1.15 + 0.4 * fract(ph)) + ph)); transformed.xz += wl.xz * min(le, 1.4);${leaf ? `
    float fl = uWind.z * (0.018 + 0.05 * gu) * min(1.0, ht * 0.35); transformed += vec3(sin(uWT * 3.7 + position.x * 2.3 + position.z * 1.7 + ph * 9.0), 0.6 * sin(uWT * 4.9 + position.z * 2.9 + ph * 5.0), sin(uWT * 4.2 + position.y * 2.1 + position.x * 1.3 + ph * 7.0)) * fl;` : ''} }`;
// a Lambert material whose instances vanish inside (lo) or outside (hi) radius uR of the camera
function swapMaterial(U, near, map) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, map: near ? map : null, alphaTest: near ? 0.42 : 0 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uCam = U.uCam; sh.uniforms.uR = U.uR; sh.uniforms.uFar = U.uFar;
    sh.uniforms.uM = U.uM; sh.uniforms.uWind = U.uWind; sh.uniforms.uWT = U.uWT;
    sh.vertexShader = 'uniform vec3 uCam, uWind; uniform float uR, uWT; uniform float uFar; uniform float uM;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 ip = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float dd = distance(ip.xz, uCam.xz);
        ${near === 'mid' ? 'if (dd > uR || dd < uM) transformed *= 0.0;' : near ? 'if (dd > uR) transformed *= 0.0;' : 'if (dd < uR || dd > uFar) transformed *= 0.0;'} }${near === true ? SWAY(true) : ''}`);
    // foliage normals point out of the crown on both faces: undo the back-face flip (no dark plates)
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal *= faceDirection;');
  };
  m.customProgramCacheKey = () => (near === 'mid' ? 'klTreeMid' : near ? 'klTreeHiW' : 'klTreeLo');
  return m;
}

// the shadow caster to match: the same distance swap ('mid': outside uM, 'model': inside uM), leaves cut out
function depthMaterial(U, mode, map, alphaTest) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uCam = U.uCam; sh.uniforms.uM = U.uM; sh.uniforms.uR = U.uR;
    sh.vertexShader = 'uniform vec3 uCam; uniform float uM; uniform float uR;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 ip = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float dd = distance(ip.xz, uCam.xz);
        ${mode === 'mid' ? 'if (dd < uM || dd > uR) transformed *= 0.0;' : 'if (dd > uM) transformed *= 0.0;'} }`);
  };
  m.customProgramCacheKey = () => 'klTreeDepth' + mode + (alphaTest ? 'A' : '');
  return m;
}

// a real model's own material (its textures, normal maps, alpha-cut leaves), drawn only within uM of the camera,
// dissolving into its picture there; the leaves inside the crown shaded by the ones round them, and lit through from
// behind a little, as leaves are
function modelMaterial(U, src, crown) {
  const m = src.clone();
  if (m.alphaTest > 0 || m.transparent) { m.transparent = false; m.alphaTest = Math.max(0.35, m.alphaTest || 0.5); m.side = THREE.DoubleSide; }
  if (m.metalness !== undefined) { m.metalness = 0; m.metalnessMap = m.roughnessMap = null; m.roughness = m.alphaTest > 0 ? 0.9 : 1; }
  if (m.emissive) { m.emissive.setScalar(0); m.emissiveMap = null; }
  const leaf = m.alphaTest > 0;
  const cc = { value: crown?.c || new THREE.Vector3() }, ce = { value: crown?.e || new THREE.Vector3(1, 1, 1) };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uCam = U.uCam; sh.uniforms.uM = U.uM; sh.uniforms.uSwap = U.uSwap; sh.uniforms.uCC = cc; sh.uniforms.uCE = ce; sh.uniforms.uWind = U.uWind; sh.uniforms.uWT = U.uWT;
    sh.vertexShader = 'uniform vec3 uCam, uWind; uniform float uM, uWT; varying float vSwap; varying vec3 vPl;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vPl = position;
      { vec3 ip = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float dd = distance(ip.xz, uCam.xz); vSwap = (dd - uM) / 9.0 + 0.5; if (dd > uM + 5.0) transformed *= 0.0; }${SWAY(leaf)}`);
    let f = `uniform float uSwap; uniform vec3 uCC, uCE; varying float vSwap; varying vec3 vPl;\n${DITHER}\n${CROWN_AO}\n` + sh.fragmentShader
      .replace('#include <map_fragment>', 'if (uSwap > 0.5 && vSwap > ign(gl_FragCoord.xy)) discard;\n#include <map_fragment>');
    if (leaf) f = f.replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n diffuseColor.rgb *= crownAO(vPl, uCC, uCE);')
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        normal *= faceDirection; normal = normalize(mix(normal, normalize((viewMatrix * vec4(normalize((vPl - uCC) / uCE + vec3(0.0, 0.3, 0.0)), 0.0)).xyz), 0.6));`)
      .replace('#include <lights_physical_fragment>', LEAF_SHEEN).replace('#include <lights_fragment_end>', 'const float lf = 1.0;\n' + LEAF_LIGHT);
    sh.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'klTreeModelW' + (leaf ? 'A' : '');
  return m;
}

// Some of a crown's leaf sprays (every nth of its separate pieces), each a little bigger to fill the gaps
function thin(geo, every, grow) {
  const P = geo.attributes.position, n = P.count, I = geo.index ? geo.index.array : Uint32Array.from({ length: n }, (_, i) => i);
  const up = new Int32Array(n).map((_, i) => i), find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let t = 0; t < I.length; t += 3) { const a = find(I[t]), b = find(I[t + 1]), c = find(I[t + 2]); up[b] = a; up[c] = a; }
  const tris = new Map(); for (let t = 0; t < I.length; t += 3) { const r = find(I[t]); if (!tris.has(r)) tris.set(r, []); tris.get(r).push(I[t], I[t + 1], I[t + 2]); }
  const keep = []; let q = 0; for (const L of tris.values()) if (q++ % every === 0) keep.push(L);
  const out = new THREE.BufferGeometry(), total = keep.reduce((s, L) => s + L.length, 0);
  for (const [k, A] of Object.entries(geo.attributes)) {
    const sz = A.itemSize, F = new Float32Array(total * sz); let o = 0;
    for (const L of keep) {
      const c = [0, 0, 0]; if (k === 'position') { for (const i of L) for (let j = 0; j < 3; j++) c[j] += A.array[i * 3 + j] / L.length; }
      for (const i of L) for (let j = 0; j < sz; j++) { const v = A.array[i * sz + j]; F[o++] = k === 'position' ? c[j] + (v - c[j]) * grow : v; }
    }
    out.setAttribute(k, new THREE.BufferAttribute(F, sz));
  }
  return out;
}

export class KeralaTrees {
  constructor(scene, preset) {
    this.U = { uCam: { value: new THREE.Vector3() }, uR: { value: 260 }, uFar: { value: 2200 }, uM: { value: 0 }, uSwap: { value: 0 }, uWind: { value: new THREE.Vector3(0.8, 0.6, 1) }, uWT: { value: 0 } };   // (uSwap: 1 once the pictures take over from the models)
    this.models = {};   // kind -> [{ geometry, material }] (the real models' parts, in the plant's own frame)
    this.trunks = {};   // kind -> [[x, z, radius]]: where a real model's trunks stand, in its own frame
    this.hiGeo = [palmHi(), broadHi(), bananaHi(), bushHi(), arecaHi(), rubberHi(), bambooHi(), grassHi()];
    this.loGeo = [palmLo(), blobLo()];
    this.atlas = atlas();
    this.hiMat = swapMaterial(this.U, true, this.atlas);
    this.loMat = swapMaterial(this.U, false);
    this.midMat = swapMaterial(this.U, 'mid', this.atlas);
    this.grassMat = swapMaterial(this.U, true, grassTex());   // (the generated plant where a real model takes over close up)
    this.group = new THREE.Group(); this.group.name = 'klTreesNear';
    scene.add(this.group);
    this.setPreset(preset);
  }

  setPreset(p = {}) {
    this.density = p.trees ?? 1;
    this.U.uR.value = 140 + 160 * Math.min(1, this.density);
    this.U.uFar.value = 1100 + 1300 * Math.min(1, this.density);
    this._reach();
    this.shadows = !!(p.shadows && p.shadows !== 'off');
    const cap = Math.round(2500 + 7000 * this.density);
    if (this.cap === cap) return;
    this.cap = cap;
    for (const m of this.hi || []) { m.removeFromParent(); m.dispose(); }
    this.hi = this.hiGeo.map((g, k) => {
      const m = new THREE.InstancedMesh(g, this.hiMat, k === KIND.grass ? cap * 2 : k === KIND.bush ? cap : k >= KIND.areca ? Math.round(cap * 0.4) : Math.round(cap * 0.6));
      m.count = 0; m.frustumCulled = false; m.castShadow = this.shadows && k !== KIND.bush && k !== KIND.grass; m.receiveShadow = true;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(m.instanceMatrix.count * 3), 3).setUsage(THREE.DynamicDrawUsage);
      m.name = `klTreeHi${k}`;
      this.group.add(m);
      return m;
    });
    this._buildModels();
    this._at = null; this._filled = false;   // (the new meshes filled at once: see update)
  }

  // How far the real models go: with the pictures to take over from them they need only be there where a picture would
  // show for one (and the low settings get them too, close by); without, further
  _reach() {
    const D = Math.min(1, this.density);
    this.modelR = this.imp?.ready ? 16 + 50 * D * (D < 0.8 ? D : 1) :   // (on the low settings nearer still: their trunks and leaves alone were a sixth of all there was to draw)
      this.density >= 0.7 ? 45 + 45 * D : 0;
  }

  // load the real tree models (call once the asset manager exists), and from them make the shrubs, the rubber trees and
  // the pictures of all of them. renderer: a WebGL one (the pictures are drawn with it); without, the generated plants
  // stay beyond the models' reach
  // look: the WebGPU renderer's node materials (NodeLook.js), when the game runs on it
  loadModels(assets, renderer = null, look = null) {
    this.look = look;
    if (look) for (const [m, mode] of [[this.hiMat, 'near'], [this.grassMat, 'near'], [this.midMat, 'mid'], [this.loMat, 'far']]) look.treeSwap(m, this.U, mode);
    const jobs = [];
    for (const [k, M] of Object.entries(MODELS)) {
      const [file, wide = 1] = [].concat(M);
      jobs.push(assets.loadGLTF('/assets/models/' + file, 5).then((g) => {
        const parts = new Map();
        g.scene.updateMatrixWorld(true);
        g.scene.traverse((o) => {
          if (!o.isMesh) return;
          // (the attributes are quantized integers: plain floats before the node's transform is baked in)
          const geo = new THREE.BufferGeometry();
          for (const a of ['position', 'normal', 'uv', 'color']) {
            const A = o.geometry.attributes[a]; if (!A) continue;
            const n = a === 'color' ? 3 : A.itemSize, F = new Float32Array(A.count * n);   // (painted models: rgb of the vertex colours)
            for (let i = 0; i < A.count; i++) for (let c = 0; c < n; c++) F[i * n + c] = A.getComponent(i, c);
            geo.setAttribute(a, new THREE.BufferAttribute(F, n));
          }
          if (o.geometry.index) geo.setIndex(new THREE.BufferAttribute(Uint32Array.from(o.geometry.index.array), 1));
          geo.applyMatrix4(o.matrixWorld);
          if (wide !== 1) geo.scale(wide, 1, wide);
          if (!parts.has(o.material)) parts.set(o.material, []);
          parts.get(o.material).push(geo);
        });
        // where its trunks stand (a coconut palm is often two trunks from one root): the model's lowest points
        // gathered into one or two clumps, each a trunk's foot (the colliders go there)
        {
          const base = [];
          for (const geos of parts.values()) for (const g2 of geos) { const P = g2.attributes.position; for (let i = 0; i < P.count; i++) if (P.getY(i) < 1.0) base.push([P.getX(i), P.getZ(i)]); }
          if (base.length) {
            let A = base[0], B = base[0], far = 0;
            for (const q of base) { const d = hyp(q[0] - A[0], q[1] - A[1]); if (d > far) { far = d; B = q; } }
            const cl = far > 0.7 ? [A, B] : [base.reduce((m, q) => [m[0] + q[0] / base.length, m[1] + q[1] / base.length], [0, 0])];
            for (let it = 0; it < 6 && cl.length > 1; it++) {   // (two-means)
              const sum = cl.map(() => [0, 0, 0]);
              for (const q of base) { const j = hyp(q[0] - cl[0][0], q[1] - cl[0][1]) <= hyp(q[0] - cl[1][0], q[1] - cl[1][1]) ? 0 : 1; sum[j][0] += q[0]; sum[j][1] += q[1]; sum[j][2]++; }
              for (let j = 0; j < 2; j++) if (sum[j][2]) cl[j] = [sum[j][0] / sum[j][2], sum[j][1] / sum[j][2]];
            }
            this.trunks[k] = cl.map((c) => { let r = 0.12; for (const q of base) { const d = hyp(q[0] - c[0], q[1] - c[1]); if (d < 0.35) r = Math.max(r, d); } return [c[0], c[1], Math.min(0.3, r)]; });
          }
        }
        const list = [...parts].map(([mat, geos]) => ({ geometry: geos.length > 1 ? mergeGeometries(geos) : geos[0], material: mat }));
        this._addModel(+k, list);
        // (their shaders compiled first, on stand-ins: a tree model's first frame compiled them, a stall on a PC)
        const go = () => { this._buildModels(); this._at = null; this._filled = false; };
        (this.warm ? this.warm(this._standIns(this.models[k])) : Promise.resolve()).then(go, go);
      }).catch((e) => console.warn('[KeralaTrees] tree model failed', file, e)));
    }
    if (renderer?.isWebGLRenderer) Promise.all(jobs).then(() => this._picture(renderer)).catch((e) => console.warn('[KeralaTrees] tree pictures failed', e));
  }

  _standIns(parts) { return parts.map((p) => { const m = new THREE.InstancedMesh(p.geometry, p.material, 1); m.receiveShadow = true; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3), 3); return m; }); }

  // a kind's real model: its parts, in the plant's own frame
  _addModel(k, list) {
    const src = list.map((p) => { const c = p.material.clone(); if (c.alphaTest > 0 || c.transparent) { c.alphaTest = Math.max(0.35, c.alphaTest || 0.5); c.color.multiply(LEAF[k] || LEAF.all); } return { geometry: p.geometry, material: c }; });
    const { crown } = measure(src);
    this.models[k] = src.map((p) => {
      const material = modelMaterial(this.U, p.material, crown);
      this.look?.treeSwap(material, this.U, 'model', material.alphaTest > 0 ? crown : null);
      return { geometry: p.geometry, raw: p.material, material, depth: depthMaterial(this.U, 'model', material.alphaTest > 0 ? material.map : null, material.alphaTest) };
    });
  }

  // the plants there is no model for, out of the broadleaf's leaves; then everyone's picture, and the pictures in use
  _picture(renderer) {
    const broad = this.models[KIND.broad]; if (!broad || !this.models[KIND.palm]) return;
    const leaf = broad.find((p) => p.raw.alphaTest > 0), wood = broad.find((p) => !(p.raw.alphaTest > 0));
    if (leaf) {
      const { c, e } = measure([{ geometry: leaf.geometry, material: leaf.raw }]).crown;
      const shrub = thin(leaf.geometry, 4, 1.35); shrub.translate(-c.x, -c.y + e.y * 0.82, -c.z); { const k = 0.95 / Math.max(e.x, e.z); shrub.scale(k, k * 0.95, k); }
      const bare = leaf.raw.clone(); bare.color.set(1, 1, 1);   // (its leaves are given their colour as a kind of their own)
      this._addModel(KIND.bush, [{ geometry: shrub, material: bare }]);
      const crown = thin(leaf.geometry, 6, 1.75); crown.translate(-c.x, -c.y, -c.z); { const k = 2.1 / Math.max(e.x, e.z); crown.scale(k, 2.3 / e.y, k); } crown.translate(0, 8.4, 0);
      const trunk = new THREE.CylinderGeometry(0.09, 0.19, 8.2, 7, 1).toNonIndexed().translate(0, 4.05, 0);
      this._addModel(KIND.rubber, [{ geometry: crown, material: bare }, { geometry: trunk, material: (wood || leaf).raw }]);
      // (a clump of bamboo: a plume of small leaves round the upper half of every culm. Its painted leaves ran together into green blobs a little way off)
      const plumes = [], culms = []; let sd = 777; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647), tuft = thin(leaf.geometry, 16, 1.25); tuft.translate(-c.x, -c.y, -c.z); { const k = 1 / Math.max(e.x, e.z); tuft.scale(k * 0.95, 2.1 / e.y, k * 0.95); }
      for (let k = 0; k < 12; k++) {
        const a = rnd() * 6.283, lean = 0.12 + rnd() * 0.3, h = 7 + rnd() * 4, put = (g) => g.rotateZ(-lean).rotateY(a).translate(Math.cos(a) * 0.3, 0, -Math.sin(a) * 0.3);
        culms.push(put(new THREE.CylinderGeometry(0.03, 0.06, h, 6, 1, true).toNonIndexed().translate(0, h / 2, 0)));
        plumes.push(put(tuft.clone().rotateY(rnd() * 6.283).translate(0, h * 0.72, 0)));
      }
      const blade = leaf.raw.clone(); blade.color.set(0.86, 1, 0.5); const cane = (wood || leaf).raw.clone(); cane.color.set(1.5, 1.6, 0.75);
      this._addModel(KIND.bamboo, [{ geometry: mergeGeometries(plumes), material: blade }, { geometry: mergeGeometries(culms), material: cane }]);
    }
    const imp = this.imp = new TreeImpostors(this.U, this.density < 0.7 ? 128 : 256);
    const rows = [KIND.palm, KIND.broad, KIND.banana, KIND.areca, KIND.bush, KIND.rubber, KIND.bamboo].filter((k) => this.models[k]);
    imp.bake(renderer, rows.map((k) => ({ key: k, parts: this.models[k].map((p) => ({ geometry: p.geometry, material: p.raw })) })));
    const far = imp.material('far'), mid = imp.material('mid'), warm = [];
    for (const [m, k] of [[mid, KIND.palm], [far, KIND.broad]]) { const t = new THREE.InstancedMesh(imp.geometry(k), m, 1); t.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3), 3); warm.push(t); }
    for (const k of [KIND.bush, KIND.rubber, KIND.bamboo]) if (this.models[k]) warm.push(...this._standIns(this.models[k]));
    const go = () => {
      this.loGeo = [imp.geometry(KIND.palm), imp.geometry(KIND.broad)]; this.loMat = far;
      for (const m of this.farMeshes || []) { m.geometry = this.loGeo[m.name === 'palmsFar' ? 0 : 1]; m.material = far; }
      this.farMeshes = null;
      this.U.uSwap.value = 1;
      this._reach(); this._buildModels(); this._at = null; this._filled = false;
    };
    (this.warm ? this.warm(warm) : Promise.resolve()).then(go, go);
  }

  // The reflections' own view of the trees (ReflectionProbe draws the street six times over): pictures all the way in
  forProbe(on) {
    if (!this.imp?.ready || !this.U.uSwap.value) return;
    if (on) { this._uM = this.U.uM.value; this.U.uM.value = 0; } else this.U.uM.value = this._uM;
    for (const m of this.modelMeshes || []) m.visible = !on;
    if (this.hi) this.hi[KIND.grass].visible = !on;
  }

  // one instanced mesh per part of each loaded model, as many instances as the kind's detailed mesh
  _buildModels() {
    for (const m of this.modelMeshes || []) m.removeFromParent();
    this.modelMeshes = [];
    this.hiModel = [];
    this.U.uM.value = this.modelR || 0;
    for (const [k, parts] of Object.entries(this.models)) {
      if (!this.modelR || !this.hi?.[k]) continue;
      const cap = Math.min(this.hi[k].instanceMatrix.count, 1500); let first = null;
      this.hiModel[k] = parts.map((p) => {
        const m = new THREE.InstancedMesh(p.geometry, p.material, cap);
        m.count = 0; m.frustumCulled = false; m.castShadow = this.shadows; m.receiveShadow = true; m.customDepthMaterial = p.depth;
        /* (all a tree's parts stand where it does: one list of places for them) */ if (first) { m.instanceMatrix = first.instanceMatrix; m.instanceColor = first.instanceColor; } else { first = m; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage); }
        m.name = `klTreeModel${k}`;
        this.group.add(m); this.modelMeshes.push(m);
        return m;
      });
      if (!this.imp?.ready) { this.hi[k].material = this.midMat; this.hi[k].customDepthMaterial = this.midDepth ||= depthMaterial(this.U, 'mid', this.atlas, 0.42); }
    }
    // (the pictures, for every kind that has one: no shadow of their own - the sun's shadows end about where they begin)
    if (this.imp?.ready) for (let k = 0; k < (this.hi?.length || 0); k++) {
      const g = this.imp.geometry(k); if (!g) continue;
      const m = this.hi[k]; m.geometry = g; m.material = this.imp.material('mid'); m.castShadow = false; m.receiveShadow = false;
    }
    for (let k = 0; k < (this.hi?.length || 0); k++) if (!this.hiModel[k] && !this.imp?.geometry?.(k)) { this.hi[k].material = k === KIND.grass ? this.grassMat : this.hiMat; this.hi[k].customDepthMaterial = undefined; }
  }

  // scatter a tile's plants: returns { mesh group (distant copies), data for the near set }
  plant(tile) { const it = this.plantSteps(tile); let r; while (!(r = it.next()).done); return r.value; }

  // (a generator: it yields every ~3 ms of work, so a tile's planting spreads over frames)
  *plantSteps(tile) {
    const D = this.density;
    let ys = performance.now(), yc = 0;
    // (the number it's at in a list of whole numbers: as a plain variable each roll of the dice put a new one on the heap, half a million a tile)
    const S = new Uint32Array(1); S[0] = (tile.tx * 2654435761 ^ tile.tz * 40503) >>> 0;
    const rnd = () => ((S[0] = (S[0] * 1664525 + 1013904223) >>> 0) / 4294967296);
    // probability of a plant per cell, and the mix [palm, broad, banana, bush] by land use
    const MIX = {
      [C.land]: [0.55, 0.32, 0.38, 0.12, 0.18], [C.town]: [0.5, 0.42, 0.3, 0.12, 0.16], [C.grove]: [0.9, 0.7, 0.18, 0.08, 0.04],
      [C.forest]: [0.95, 0.06, 0.8, 0.0, 0.14], [C.religious]: [0.45, 0.35, 0.5, 0.0, 0.15], [C.grass]: [0.1, 0.3, 0.5, 0, 0.2],
      [C.paddy]: [0.02, 0.85, 0.15, 0, 0], [C.scrub]: [0.35, 0.15, 0.35, 0, 0.5], [C.wetland]: [0.3, 0.55, 0.25, 0, 0.2],
      [C.sand]: [0.3, 0.9, 0.1, 0, 0], [C.commercial]: [0.16, 0.45, 0.45, 0, 0.1], [C.industrial]: [0.12, 0.4, 0.4, 0, 0.2],
    };
    // keep clear of the carriageway: road segments in a 20 m grid
    const RG = new Map(), G = 20;
    for (const r of tile.roads) {
      if ((++yc & 15) === 0 && performance.now() - ys > 3) { yield 'trees+roads'; ys = performance.now(); }
      // the road's real width (main roads are as wide as their lanes) plus the verge and shoulder
      const hw = (r.cls <= 2 && r.lanes ? Math.max(ROAD_HALF[r.cls], r.lanes * 1.75) : (ROAD_HALF[r.cls] ?? 2)) + (r.cls <= 6 ? 2.4 : 1.4);
      for (let i = 1; i < r.pts.length; i++) {
        const a = r.pts[i - 1], b = r.pts[i];
        for (let gx = Math.floor((Math.min(a[0], b[0]) - hw) / G); gx <= Math.floor((Math.max(a[0], b[0]) + hw) / G); gx++)
          for (let gz = Math.floor((Math.min(a[1], b[1]) - hw) / G); gz <= Math.floor((Math.max(a[1], b[1]) + hw) / G); gz++) {
            const k = gx * 1000 + gz; if (!RG.has(k)) RG.set(k, []); RG.get(k).push(a[0], a[1], b[0], b[1], hw);
          }
      }
    }
    const rails = tile.rails?.runs.length ? tile.rails : null, open = (r) => !r.T.tunnel;
    const onRoad = (e, n) => {
      if (tile.riv?.within(-(tile.E0 + e), tile.N0 + n, 1.5)) return true;
      if (tile.gro?.at(-(tile.E0 + e), tile.N0 + n, 2)) return true;   // (nor on a pitch)
      if (tile.sta?.all.length && tile.sta.at(-(tile.E0 + e), tile.N0 + n, 2) || tile.lan?.near(e, n, 0.9) || tile.fal?.all.length && tile.fal.near(e, n, 1.5) || tile.frt?.all.length && tile.frt.near(e, n, 5) || tile.prk?.near(e, n, 1) || tile.sig?.all.length && tile.sig.near(e, n, 1) || tile.lig?.all.some((q) => Math.abs(q.e - e) < 12 && Math.abs(q.n - n) < 12)) return true;
      if (tile.wor?.keep(-(tile.E0 + e), tile.N0 + n, 1.8)) return true;   // (nor through a temple's roof)
      if (inField(-(tile.E0 + e), tile.N0 + n, 24)) return true;   // (nor on an airfield)
      if (rails && (rails.near(e, n, 6.5, open) || rails.atStation(e, n))) return true;   // (clear of the railway)
      const L = RG.get((Math.floor(e / G) * 1000 + Math.floor(n / G)) | 0); if (!L) return false;
      for (let j = 0; j < L.length; j += 5) {
        const ax = L[j], az = L[j + 1], dx = L[j + 2] - ax, dz = L[j + 3] - az, l2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((e - ax) * dx + (n - az) * dz) / l2));
        if ((ax + dx * t - e) ** 2 + (az + dz * t - n) ** 2 < L[j + 4] * L[j + 4]) return true;
      }
      return false;
    };
    // (the footprints' grid inBuilding looks in, in slices too: built at the first plant, it took ~20 ms at once)
    if (tile.bxSteps) yield* tile.bxSteps(() => { if (performance.now() - ys <= 3) return false; ys = performance.now(); return true; });
    const step = 6 / Math.sqrt(Math.max(0.3, Math.min(1, D)));
    const P = [];  // e, n, y, kind, scale, rot, tint
    // rubber estates: whole 300 m blocks of the midland slopes planted in rows (the rows follow one bearing)
    const estate = new Map();
    const isEstate = (e, n) => {
      const k = Math.floor(e / 300) * 100 + Math.floor(n / 300);
      if (!estate.has(k)) {
        const h = (Math.imul(k ^ (tile.tx * 73856093) ^ (tile.tz * 19349663), 2654435761) >>> 0) / 4294967296;
        estate.set(k, h < 0.22 ? h * 30 : -1);
      }
      return estate.get(k);
    };
    for (let n = step / 2; n < TILE; n += step) for (let e = step / 2; e < TILE; e += step) {
      // (the clock looked at every 4 cells: every 32, a batch of town cells took 110 ms)
      if ((++yc & 3) === 0 && performance.now() - ys > 3) { yield 'trees+cells'; ys = performance.now(); }
      const je = e + (rnd() - 0.5) * step * 0.95, jn = n + (rnd() - 0.5) * step * 0.95;
      const cls = tile.classAt(je, jn), mix = MIX[cls];
      if (!mix || onRoad(je, jn)) continue;
      // (not in a house: a trunk through a wall or a crown through the roof; small plants may stand by the walls)
      if (tile.inBuilding?.(je, jn, 2.2) || tile.baz?.bare(je, jn) || tile.side?.bare(je, jn) || (tile._porch && inPorch(tile, je, jn, 0.5, true))) continue;
      const h = tile.heightAt(je, jn), est = (cls === C.grove || cls === C.forest || cls === C.land) && h > 40 && h < 700 && !tile.lan?.site?.wood(je, jn) ? isEstate(je, jn) : -1;
      if (est >= 0) {
        // a 2x2 block of rubber trees on a 3 m grid in the estate's row direction
        if (rnd() < 0.08) continue;
        for (const [a, b] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) {
          const ca = Math.cos(est), sa = Math.sin(est), pe = Math.round(e / step) * step + (a * ca - b * sa) * step, pn = Math.round(n / step) * step + (a * sa + b * ca) * step;
          if (!onRoad(pe, pn) && !tile.side?.bare(pe, pn)) P.push(pe, pn, tile.heightAt(pe, pn), KIND.rubber, 0.85 + rnd() * 0.3, rnd() * 6.283, rnd());
        }
        continue;
      }
      // a tea garden: the bushes are drawn on the ground; over them only the tall, thin shade trees (silver oak),
      // one every 15-20 m
      if (h >= 900 && tile.isTea?.(je, jn)) {
        if (rnd() < 0.09 * (step / 6) ** 2) P.push(je, jn, h, KIND.rubber, 1.05 + rnd() * 0.45, rnd() * 6.283, rnd());
        continue;
      }
      // grass tufts on open ground and along the verges
      if ((cls === C.grass || cls === C.land || cls === C.scrub || cls === C.wetland || cls === C.town) && rnd() < 0.35 * D) {
        for (let t = 0; t < 1; t++) { const ge = je + (rnd() - 0.5) * step, gn = jn + (rnd() - 0.5) * step; if (!onRoad(ge, gn)) P.push(ge, gn, tile.heightAt(ge, gn), KIND.grass, 0.6 + rnd() * 0.8, rnd() * 6.283, rnd()); }
      }
      if (cls === C.forest && tile.lan?.site?.wood(je, jn)) for (let q = 0; q < 1 + (rnd() < 0.6 ? 1 : 0); q++) { const a = je + (rnd() - 0.5) * step, b = jn + (rnd() - 0.5) * step; if (!onRoad(a, b)) P.push(a, b, tile.heightAt(a, b), rnd() < 0.12 ? KIND.bamboo : KIND.broad, 1 + rnd() * 0.65, rnd() * 6.283, rnd()); }
      if (rnd() > mix[0]) continue;
      let r = rnd() * (mix[1] + mix[2] + mix[3] + mix[4]), kind = KIND.palm;
      if ((r -= mix[1]) > 0) kind = (r -= mix[2]) > 0 ? ((r -= mix[3]) > 0 ? KIND.bush : KIND.banana) : KIND.broad;
      if (kind === KIND.palm && h > 900) kind = KIND.broad; // no coconut palms high in the Ghats
      // areca grows among the coconuts round the houses; bamboo by water and on scrubby ground
      if (kind === KIND.palm && (cls === C.land || cls === C.town || cls === C.grove) && rnd() < 0.3) kind = KIND.areca;
      if ((kind === KIND.bush || kind === KIND.broad) && (cls === C.wetland || cls === C.scrub || tile.classAt(je + 8, jn) === C.water || tile.classAt(je - 8, jn) === C.water) && rnd() < 0.35) kind = KIND.bamboo;
      const sc = kind === KIND.palm ? 0.8 + rnd() * 0.45 : kind === KIND.broad ? 0.65 + rnd() * 0.7 : kind === KIND.areca ? 0.85 + rnd() * 0.3 : 0.7 + rnd() * 0.6;
      P.push(je, jn, h, kind, sc, rnd() * 6.283, rnd());
    }
    if (tile.side) yield* tile.side.plant(P, KIND, rnd, (e, n) => tile._porch && inPorch(tile, e, n, 0.5, true));   // (along the road to Kanichar, plant by plant: places/Wayside.js)
    const N = P.length / 7;
    const data = { e0: tile.E0, n0: tile.N0, P: new Float32Array(P), cells: new Map() };
    for (let i = 0; i < N; i++) {
      if ((i & 4095) === 4095 && performance.now() - ys > 3) { yield 'trees+grid'; ys = performance.now(); }
      const c = Math.floor(P[i * 7] / 100) + Math.floor(P[i * 7 + 1] / 100) * 64;
      if (!data.cells.has(c)) data.cells.set(c, []);
      data.cells.get(c).push(i);
    }
    yield 'trees+P';
    // shade under the canopy on the ground texture (also what reads as forest from far away)
    if (tile.visCanvas) {
      const V = tile.visCanvas.getContext('2d'), RS = tile.visCanvas.width / TILE;
      V.fillStyle = 'rgba(22,40,16,0.32)';
      for (let i = 0; i < N; i++) {
        // (a pause when it's time: a canvas circle a tree, tens of thousands, took up to a twelfth of a second; looked at
        // every 128 - a thousand circles between looks were up to 40 ms)
        // (and the circles drawn there and then, a few hundred at a time: the browser keeps a canvas's drawing to do all
        // at once later - a tile's tens of thousands in one go, ~45 ms, mid-loop or when the texture went up)
        if ((i & 511) === 511) V.getImageData(0, 0, 1, 1);
        if ((i & 127) === 127 && performance.now() - ys > 3) { yield 'trees+shade'; ys = performance.now(); V.fillStyle = 'rgba(22,40,16,0.32)'; }
        const k = P[i * 7 + 3]; if (k === KIND.bush || k === KIND.grass) continue;
        const r = (k === KIND.broad ? 3.6 : k === KIND.palm ? 2.6 : k === KIND.rubber ? 2.2 : k === KIND.bamboo ? 2.4 : 1.4) * P[i * 7 + 4] * RS;
        V.beginPath(); V.arc(P[i * 7] * RS, (TILE - P[i * 7 + 1]) * RS, Math.max(0.6, r), 0, 6.283); V.fill();
      }
      V.getImageData(0, 0, 1, 1);
      const terr = tile.group?.getObjectByName('terrain');
      if (terr?.material.map) terr.material.map.needsUpdate = true;
    }
    yield 'trees+far';
    // distant copies: a share of the plants, a little bigger (palms, and one blob mesh for everything else)
    const g = new THREE.Group(); g.name = 'klTreesFar';
    const loFrac = 0.1 + 0.18 * Math.min(1, D), loScale = 1 / Math.sqrt(loFrac) * 0.6;
    const counts = [0, 0];
    // (bushes and banana plants are too small to matter at a distance)
    const far = (i) => { const k = P[i * 7 + 3]; return P[i * 7 + 6] < loFrac && k !== KIND.banana && k !== KIND.bush && k !== KIND.grass; };
    const lo = (k) => (k === KIND.palm || k === KIND.areca ? 0 : 1);
    for (let i = 0; i < N; i++) if (far(i)) counts[lo(P[i * 7 + 3])]++;
    const meshes = counts.map((c, j) => {
      if (!c) return null;
      const m = new THREE.InstancedMesh(this.loGeo[j], this.loMat, c);
      m.name = j ? 'treesFar' : 'palmsFar'; m.receiveShadow = false; m.castShadow = false;
      if (!this.U.uSwap.value) (this.farMeshes ||= new Set()).add(m);   // (to be given their pictures: see _picture)
      g.add(m); return m;
    });
    const m4 = new THREE.Matrix4(), col = new THREE.Color(), at = [0, 0];
    for (let i = 0; i < N; i++) {
      // (and here: the distant copies' matrices, a tile's tens of thousands of plants gone through in one go, up to 49 ms)
      if ((i & 1023) === 1023 && performance.now() - ys > 3) { yield 'trees+mat'; ys = performance.now(); }
      if (!far(i)) continue;
      const kind = P[i * 7 + 3], j = lo(kind);
      this._matrix(m4, P, i, -P[i * 7], P[i * 7 + 1], kind === KIND.areca ? 1 : kind === KIND.rubber ? 0.55 * Math.max(1, loScale) : kind === KIND.bamboo ? 0.6 * Math.max(1, loScale) : kind === KIND.palm ? 1 : Math.max(1, loScale));
      meshes[j].setMatrixAt(at[j], m4);
      meshes[j].setColorAt(at[j]++, this._tint(col, kind, (P[i * 7 + 6] * 7.31) % 1));
    }
    for (const m of meshes) if (m) m.computeBoundingSphere();
    return { group: g, data };
  }

  _matrix(m4, P, i, x, z, extra = 1) {
    const kind = P[i * 7 + 3], sc = P[i * 7 + 4] * extra, rot = P[i * 7 + 5];
    const q = this._q || (this._q = new THREE.Quaternion()), e = this._e || (this._e = new THREE.Euler());
    // palms lean; broadleaf crowns spread wider than tall when big
    if (kind === KIND.palm) e.set(Math.sin(rot * 3.1) * 0.12, rot, Math.cos(rot * 2.3) * 0.12); else if (kind === KIND.areca) e.set(Math.sin(rot * 3.1) * 0.03, rot, Math.cos(rot * 2.3) * 0.03); else e.set(0, rot, 0);
    q.setFromEuler(e);
    const v = this._v || (this._v = new THREE.Vector3()), s = this._s || (this._s = new THREE.Vector3());
    v.set(x, P[i * 7 + 2] - 0.15, z);
    s.set(sc, kind === KIND.broad ? sc * (0.85 + (P[i * 7 + 6] - 0.5) * 0.4) : sc, sc);
    return m4.compose(v, q, s);
  }

  // the trunks of plant i (tile data d) in game space: [[x, z, r]]; the real model's when it is drawn, else one at the root
  trunksOf(d, i) {
    const k = d.P[i * 7 + 3], sc = d.P[i * 7 + 4], rot = d.P[i * 7 + 5], x = -(d.e0 + d.P[i * 7]), z = d.n0 + d.P[i * 7 + 1];
    const T = this.modelR && this.trunks[k];
    if (!T) return null;
    const c = Math.cos(rot), s = Math.sin(rot);
    return T.map(([ox, oz, r]) => [x + (ox * c + oz * s) * sc, z + (-ox * s + oz * c) * sc, r * sc]);
  }

  _tint(col, kind, t) {
    // a little variety: yellower, bluer, darker
    const k = 0.82 + t * 0.32;
    if (kind === KIND.palm) return col.setRGB(k * (0.95 + t * 0.1), k, k * 0.92);
    if (kind === KIND.broad) return col.setRGB(k * (0.85 + (t > 0.8 ? 0.35 : 0)), k, k * (0.9 + (t < 0.2 ? 0.2 : 0)));
    if (kind === KIND.rubber) return col.setRGB(k * 0.8, k * 0.92, k * 0.78);
    if (kind === KIND.bamboo) return col.setRGB(k * 1.02, k, k * 0.82);
    if (kind === KIND.grass) return col.setRGB(k * (0.9 + t * 0.25), k * 0.95, k * 0.7);
    return col.setRGB(k, k, k);
  }

  // refill the detailed plants from the tiles around the camera when it has moved
  update(camera, tiles) {
    const p = camera.position;
    this.U.uCam.value.copy(p); { const now = performance.now() / 1000, dt = Math.min(0.1, Math.max(0, now - (this._wt || now))), W = this.U.uWind.value, a = (this.blowA = (this.blowA || 0.6) + dt * 0.02 * Math.sin(now * 0.07)), k = this.blow ?? 1; this._wt = now; W.x = Math.sin(a); W.y = Math.cos(a); W.z += (k - W.z) * Math.min(1, dt * 0.5); this.U.uWT.value = (this.U.uWT.value + dt * (0.8 + 0.25 * W.z)) % 6283.18; }   // (blow: how hard, by the weather: Game)
    const vis = this.U.uFar.value + 1000;
    for (const t of tiles.values()) if (t.trees) t.trees.group.visible = hyp(-(t.E0 + TILE / 2) - p.x, t.N0 + TILE / 2 - p.z) < vis;
    const ver = tiles.size + [...tiles.values()].filter((t) => t.trees).length * 1000;
    // the plants near the camera, filled in again every 45 m (and as tiles come and go): worked out a slice a frame into
    // arrays of their own and put in all at once when done (all in one frame, ~15 000 plants, up to 50 ms - a stutter
    // every couple of seconds at speed). The first fill, with nothing shown yet, at once.
    if (this._job && (this._job.hi !== this.hi || this._job.models !== this.hiModel)) this._job = null;   // (remade meanwhile)
    if (!this._job) {
      if (this._at && hyp(p.x - this._at.x, p.z - this._at.z) < (this.imp?.ready ? 28 : 45) && this._ver === ver) return;
      this._at = { x: p.x, z: p.z }; this._ver = ver;
      this._job = { hi: this.hi, models: this.hiModel, it: this._refillSteps(p.x, p.z, tiles), all: !this._filled };
    }
    const t0 = performance.now();
    let r;
    do r = this._job.it.next(); while (!r.done && (this._job.all || performance.now() - t0 < 2.5));
    if (r.done) { this._job = null; this._filled = true; }
  }

  // the modelled trees near by: those in the picture first, then those whose shadow may fall into it (ViewCull.js). Those too far off to be shown as models, till the next filling-in, are left out
  sort(V) {
    if (this.probing) return; const far = (this.U.uM.value + 5 + 3) ** 2, L = V.last; if (!L) return;
    for (const mm of this.hiModel || []) {
      if (!mm?.all || mm.sorted === V.n) continue; mm.sorted = V.n; const A = mm.all, C = mm.col, M = mm[0].instanceMatrix, Q = mm[0].instanceColor, W = M.array, T = Q.array, rest = this._rest ||= []; let a = 0, b = 0;
      const put = (i, o) => { const q = i * 16, w = o * 16; for (let j = 0; j < 16; j++) W[w + j] = A[q + j]; T[o * 3] = C[i * 3]; T[o * 3 + 1] = C[i * 3 + 1]; T[o * 3 + 2] = C[i * 3 + 2]; };
      for (let i = 0; i < mm.n; i++) { const q = i * 16, x = A[q + 12] + mm.ox, y = A[q + 13], z = A[q + 14] + mm.oz; if (V.on && (x - L.x) ** 2 + (z - L.z) ** 2 > far) continue; if (V.sees2(x, y + 6, z, 10)) put(i, a++); else rest[b++] = i; }
      for (let i = 0; i < b; i++) put(rest[i], a + i);
      M.clearUpdateRanges(); M.addUpdateRange(0, (a + b) * 16); Q.clearUpdateRanges(); Q.addUpdateRange(0, (a + b) * 3); M.needsUpdate = Q.needsUpdate = true; for (const m of mm) twoCounts(m, a, a + b);
    }
  }

  *_refillSteps(px, pz, tiles) {
    const R = 140 + 160 * Math.min(1, this.density) + 70, m4 = new THREE.Matrix4(), col = new THREE.Color(), n = new Array(KINDS).fill(0), nm = new Array(KINDS).fill(0);
    const ox = Math.round(px), oz = Math.round(pz);   // (placed from here, not from the map's corner: see core/Near.js)
    const RM = this.modelR + (this.imp?.ready ? 40 : 60);   // (the real models: everything they might show before the next refill)
    // (the arrays filled, one set per mesh list: made again when the meshes are)
    if (this._stage?.hi !== this.hi || this._stage?.models !== this.hiModel) {
      this._stage = {
        hi: this.hi, models: this.hiModel,
        m: this.hi.map((m) => new Float32Array(m.instanceMatrix.count * 16)), c: this.hi.map((m) => new Float32Array(m.instanceMatrix.count * 3)),
        mm: this.hiModel.map((mm) => mm && new Float32Array(mm[0].instanceMatrix.count * 16)), mc: this.hiModel.map((mm) => mm && new Float32Array(mm[0].instanceMatrix.count * 3)),
      };
    }
    const S = this._stage;
    // those within reach, by how far off they are, eight metres at a time: the lists are filled from the nearest out. (In the map's order, as it was, a rubber estate
    // or a thick wood filled them with the trees on one side, and those right beside you weren't drawn at all: one drove into trees nobody could see)
    let q = 0, many = 0; const RINGS = Math.ceil(R / 8) + 1, Q = (this._byRing ||= { i: new Int32Array(8192), d: [], t: new Uint8Array(8192), next: new Int32Array(8192), head: new Int32Array(64) }), T = Q.d; T.length = 0; if (Q.head.length < RINGS) Q.head = new Int32Array(RINGS); Q.head.fill(-1);
    for (const t of tiles.values()) {
      const d = t.trees?.data;
      if (!d) continue;
      // tile-local cell range of the circle
      const e = -px - d.e0, nn = pz - d.n0;
      const c0 = Math.max(0, Math.floor((e - R) / 100)), c1 = Math.min(19, Math.floor((e + R) / 100));
      const r0 = Math.max(0, Math.floor((nn - R) / 100)), r1 = Math.min(19, Math.floor((nn + R) / 100)); if (c1 < c0 || r1 < r0) continue; const ti = T.push(d) - 1;
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
        for (const i of d.cells.get(c + r * 64) || []) {
          if ((++q & 511) === 0) yield;
          const dx = -(d.e0 + d.P[i * 7]) - px, dz = d.n0 + d.P[i * 7 + 1] - pz, d2 = dx * dx + dz * dz; if (d2 > R * R) continue;
          if (many === Q.i.length) for (const k of ['i', 't', 'next']) { const o = Q[k]; Q[k] = new o.constructor(many * 2); Q[k].set(o); }
          const g = Math.floor(Math.sqrt(d2) / 8); Q.i[many] = i; Q.t[many] = ti; Q.next[many] = Q.head[g]; Q.head[g] = many++;
        }
      }
    }
    let far = Infinity, farM = Infinity;   // (how far out the first one is that there was no room for: past it their pictures are shown, see below)
    for (let g = 0; g < RINGS; g++) for (let j = Q.head[g]; j >= 0; j = Q.next[j]) {
      if ((++q & 255) === 0) yield;
      const d = T[Q.t[j]], i = Q.i[j], x = -(d.e0 + d.P[i * 7]), z = d.n0 + d.P[i * 7 + 1], k = d.P[i * 7 + 3], mesh = this.hi[k];
      if (n[k] >= mesh.instanceMatrix.count) { if (k !== KIND.grass && k !== KIND.bush && g * 8 < far) far = g * 8; continue; }
      this._matrix(m4, d.P, i, x - ox, z - oz).toArray(S.m[k], n[k] * 16);
      this._tint(col, k, d.P[i * 7 + 6]).toArray(S.c[k], n[k] * 3); n[k]++;
      const mm = this.hiModel[k]; if (!mm || (x - px) ** 2 + (z - pz) ** 2 >= RM * RM) continue; if (nm[k] >= mm[0].instanceMatrix.count) { if (g * 8 < farM) farM = g * 8; continue; }
      this._tint(col, k, d.P[i * 7 + 6]).lerp(WHITE, 0.6);   // (the models are coloured already: only a hint of variety)
      m4.toArray(S.mm[k], nm[k] * 16); col.toArray(S.mc[k], nm[k] * 3);
      nm[k]++;
    }
    // (no further than there was room for, less the way one may go till they're filled in again)
    const go = this.imp?.ready ? 32 : 48; this.U.uR.value = Math.max(30, Math.min(140 + 160 * Math.min(1, this.density), far - go)); this.U.uM.value = Math.max(this.modelR > 0 ? 10 : 0, Math.min(this.modelR, farM - go));
    // in, all at once
    this.hi.forEach((m, k) => { m.position.set(ox, 0, oz); m.instanceMatrix.array.set(S.m[k].subarray(0, n[k] * 16)); m.instanceColor.array.set(S.c[k].subarray(0, n[k] * 3)); m.count = n[k]; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; });
    this.hiModel.forEach((mm, k) => { if (!mm) return; mm.n = nm[k]; mm.ox = ox; mm.oz = oz; mm.all = S.mm[k].slice(0, nm[k] * 16); mm.col = S.mc[k].slice(0, nm[k] * 3); mm.sorted = -1; for (const m of mm) m.position.set(ox, 0, oz); });
  }
}
