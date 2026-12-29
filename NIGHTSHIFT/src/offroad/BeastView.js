// From TRAILBREAK (this repository, branch claude/sweet-volta-hxo6tl, e2217a5).
// The animals, drawn: each kind's body (public/assets/wild, tools/animals.py) once for all of its kind there are, near ones
// in full and far ones simpler, every one in its own pose. The poses (game/wild/Body.js) go to the graphics card as a
// picture, a row to an animal and three pixels to a bone, and the skin is moved there: a herd costs two or three calls.
import * as THREE from 'three';
import { Rig } from './Body.js';

const BONES = 32, WIDE = BONES * 3, ROOM = 48;
const LOD = { low: [16, 55], medium: [24, 80], high: [36, 115], ultra: [55, 170], max: [90, 260] };

const SKIN = /* glsl */`
uniform highp sampler2D uPose;
uniform vec3 uLo; uniform vec3 uSpan;
attribute vec4 bones; attribute vec4 weights; attribute float iRow; attribute vec4 iTint;
varying vec4 vTintW; varying vec3 vRest;
mat3x4 wildSkin() {
  int row = int(iRow + 0.5); mat3x4 m = mat3x4(0.0); ivec4 b = ivec4(bones + 0.5) * 3;
  for (int i = 0; i < 4; i++) { float w = weights[i]; if (w > 0.0) for (int k = 0; k < 3; k++) m[k] += w * texelFetch(uPose, ivec2(b[i] + k, row), 0); }
  return m;
}`;

/** One kind: its rig, its picture, its shape at each level of detail. */
async function loadKind(name, base) {
  const [info, bin] = await Promise.all([fetch(`${base}${name}.json`).then((r) => r.json()), fetch(`${base}${name}.bin`).then((r) => r.arrayBuffer())]);
  const map = await new THREE.TextureLoader().loadAsync(`${base}${name}.webp`); map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const [lo, hi] = info.box, levels = info.levels.map((g) => {
    const n = g.vertices, at = (T, k, size, norm) => new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new T(bin, g[k], n * 4), 4), size, 0, norm);
    return { position: at(Uint16Array, 'position', 3, true), normal: at(Int8Array, 'normal', 3, true), uv: new THREE.BufferAttribute(new Uint16Array(bin, g.uv, n * 2), 2, true), bones: new THREE.BufferAttribute(new Uint8Array(bin, g.bones, n * 4), 4), weights: new THREE.BufferAttribute(new Uint8Array(bin, g.weights, n * 4), 4, true), index: new THREE.BufferAttribute(new Uint16Array(bin, g.index, g.indices), 1) };
  });
  return { name, info, map, levels, lo: new THREE.Vector3(...lo), span: new THREE.Vector3(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]), rig: new Rig(info, { walks: name === 'elephant' }) };
}
const KINDS = new Map();
/** A kind's body, fetched once. */
export function wildKind(name, base = '/assets/wild/') { if (!KINDS.has(name)) KINDS.set(name, loadKind(name, base).catch((e) => { KINDS.delete(name); throw e; })); return KINDS.get(name); }

function skinned(mat, K, pose, depth) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uPose: { value: pose }, uLo: { value: K.lo }, uSpan: { value: K.span } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + SKIN)
      .replace('#include <begin_vertex>', `mat3x4 wm = wildSkin(); vRest = uLo + position * uSpan; vec4 wp0 = vec4(vRest, 1.0);
vec3 transformed = vec3(dot(wm[0], wp0), dot(wm[1], wp0), dot(wm[2], wp0)); vTintW = iTint;`);
    if (!depth) {
      sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', 'mat3x4 nm = wildSkin(); vec3 objectNormal = normalize(vec3(dot(nm[0].xyz, normal), dot(nm[1].xyz, normal), dot(nm[2].xyz, normal)));');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vTintW; varying vec3 vRest;\nfloat wh(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }')
        // (its own shade of its kind's coat; wet, or muddied to the belly: iTint.w)
        .replace('#include <map_fragment>', `#include <map_fragment>
diffuseColor.rgb *= vTintW.rgb;
{ float mud = vTintW.w * smoothstep(0.75, 0.2, vRest.y / max(uHigh, 0.01) + 0.25 * (wh(floor(vRest * 23.0)) - 0.5)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.085, 0.055), 0.8 * mud); }`)
        .replace('#include <common>', '#include <common>\nuniform float uHigh;')
        // (hair stands off the skin: at its edges it catches the light behind it)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
{ float rim = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 3.0); reflectedLight.indirectDiffuse += diffuseColor.rgb * rim * 0.25; reflectedLight.indirectSpecular *= 0.35; }`);
      sh.uniforms.uHigh = { value: K.info.high };
    }
  };
  mat.customProgramCacheKey = () => (depth ? 'wild depth' : 'wild');
  return mat;
}

/** All of one kind on a map: a row of the pose picture to each. */
class Herd {
  constructor(K, group) {
    this.K = K; this.data = new Float32Array(WIDE * ROOM * 4);
    this.pose = new THREE.DataTexture(this.data, WIDE, ROOM, THREE.RGBAFormat, THREE.FloatType); this.pose.minFilter = this.pose.magFilter = THREE.NearestFilter; this.pose.needsUpdate = true;
    const rough = { elephant: 0.88, boar: 0.9 }[K.name] ?? 0.82;
    this.mat = skinned(new THREE.MeshStandardMaterial({ map: K.map, roughness: rough, metalness: 0 }), K, this.pose, false);
    this.depth = skinned(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), K, this.pose, true);
    this.meshes = K.levels.map((L, i) => {
      const g = new THREE.InstancedBufferGeometry(); for (const k of ['position', 'normal', 'uv', 'bones', 'weights']) g.setAttribute(k, L[k]); g.setIndex(L.index);
      g.setAttribute('iRow', new THREE.InstancedBufferAttribute(new Float32Array(ROOM), 1)); g.setAttribute('iTint', new THREE.InstancedBufferAttribute(new Float32Array(ROOM * 4), 4)); g.instanceCount = 0;
      const m = new THREE.Mesh(g, this.mat); m.frustumCulled = false; m.customDepthMaterial = this.depth; m.castShadow = i < 2; m.receiveShadow = true; m.visible = false; m.name = `wild ${K.name} ${i}`; group.add(m); return m;
    });
    this.n = 0;
  }
  start() { this.n = 0; for (const m of this.meshes) m.geometry.instanceCount = 0; }
  /** One more: its pose (Body.js) set at (x, y, z), turned to yaw, k times life size; level of detail; tint [r, g, b, mud]. */
  add(M, x, y, z, yaw, k, level, tint) {
    if (this.n >= ROOM) return;
    const o = this.n * WIDE * 4, c = Math.cos(yaw) * k, s = Math.sin(yaw) * k, D = this.data;
    for (let b = 0; b < BONES; b++) { const a = b * 12, q = o + a; for (let i = 0; i < 4; i++) { const X = M[a + i], Y = M[a + 4 + i], Z = M[a + 8 + i]; D[q + i] = c * X + s * Z; D[q + 4 + i] = k * Y; D[q + 8 + i] = -s * X + c * Z; } D[q + 3] += x; D[q + 7] += y; D[q + 11] += z; }
    const g = this.meshes[level].geometry, j = g.instanceCount++; g.attributes.iRow.array[j] = this.n; g.attributes.iTint.array.set(tint, j * 4); this.n++;
  }
  done() { if (this.n) this.pose.needsUpdate = true; for (const m of this.meshes) { m.visible = m.geometry.instanceCount > 0; if (m.visible) { m.geometry.attributes.iRow.needsUpdate = true; m.geometry.attributes.iTint.needsUpdate = true; } } }
  dispose() { this.pose.dispose(); this.mat.dispose(); this.depth.dispose(); for (const m of this.meshes) { m.geometry.dispose(); m.parent?.remove(m); } }
}

export class BeastView {
  constructor(scene, quality = 'high') { this.group = new THREE.Group(); this.group.name = 'beasts'; scene.add(this.group); this.herds = new Map(); this.setQuality(quality); }
  setQuality(q) { this.lod = LOD[q] || LOD.high; }
  /** Bodies for these kinds, ready to draw. */
  async load(kinds) { await Promise.all(kinds.map(async (k) => { const K = await wildKind(k); if (!this.herds.has(k)) this.herds.set(k, new Herd(K, this.group)); })); return this; }
  rig(kind) { return this.herds.get(kind)?.K.rig; }
  /** The level of detail d metres off, for an animal `high` m at the shoulder. */
  level(d, high) { const k = clamp(high / 1.1, 0.45, 1.9); return d < this.lod[0] * k ? 0 : d < this.lod[1] * k ? 1 : 2; }
  begin() { for (const h of this.herds.values()) h.start(); }
  add(kind, ...a) { this.herds.get(kind)?.add(...a); }
  end() { for (const h of this.herds.values()) h.done(); }
  dispose() { for (const h of this.herds.values()) h.dispose(); this.group.parent?.remove(this.group); }
}
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
