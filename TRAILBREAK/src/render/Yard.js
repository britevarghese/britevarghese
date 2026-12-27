// The things in the camps' yards drawn (world/Yards.js says what stands where): drums, tyres, jerrycans, tool carts,
// chairs, a covered car, scanned from real ones (public/assets/yard: Poly Haven, CC0; thinned and packed by tools/yards).
// All of a map's are one batch: one draw, each thing culled on its own, its light shape further off, nothing past where it
// would be a speck. One that a truck hits is moved about by render/BreakView.js.
// And the fires in their rings of stones, lit at dusk: flames that turn to face you, and sway.
import * as THREE from 'three';
import { HASH21 } from './ShaderHash.js';

let kit = null, loading = null, quality = 'high';
const FAR = { low: [9, 80], medium: [14, 120], high: [22, 170], ultra: [34, 230], max: [60, 340] };       // m: the light shapes from here on; nothing from there on

function sheet(file, srgb, small) {
  const t = new THREE.Texture(); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4;
  const o = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
  return fetch(new URL(`assets/yard/${file}.webp`, document.baseURI)).then((r) => { if (!r.ok) throw new Error(`${file}: ${r.status}`); return r.blob(); })
    .then((b) => createImageBitmap(b, small ? { ...o, resizeWidth: 2048, resizeHeight: 1024, resizeQuality: 'high' } : o)).then((im) => { t.image = im; t.needsUpdate = true; return t; });
}

/** The things' shapes and pictures, loaded once; null if they can't be. */
export function loadYard(q = 'high') {
  quality = q;
  return loading ||= (async () => {
    const small = q === 'low' || q === 'medium';
    const [buf, map, normalMap] = await Promise.all([fetch(new URL('assets/yard/yard.bin', document.baseURI)).then((r) => { if (!r.ok) throw new Error(`yard.bin: ${r.status}`); return r.arrayBuffer(); }), sheet('yard_c', true, small), sheet('yard_n', false, small)]);
    const n = new DataView(buf).getUint32(4, true), { things } = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, n))), at = 8 + n, shapes = {};
    for (const t of things) shapes[t.name] = {
      lo: t.lo, hi: t.lo.map((v, i) => v + t.size[i]), size: t.size,
      lods: t.lods.map((l) => {
        const q3 = new Uint16Array(buf, at + l.p, l.verts * 3), pos = new Float32Array(q3.length), g = new THREE.BufferGeometry();
        for (let i = 0; i < q3.length; i++) pos[i] = t.lo[i % 3] + q3[i] / 65535 * t.size[i % 3];
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(new Int8Array(buf, at + l.n, l.verts * 3), (v) => v / 127), 3));
        g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(new Uint16Array(buf, at + l.u, l.verts * 2), (v) => v / 65535), 2)); g.setIndex(new THREE.BufferAttribute(Uint16Array.from(new Uint16Array(buf, at + l.i, l.tris * 3)), 1));
        return g;
      }),
    };
    const material = new THREE.MeshStandardMaterial({ map, normalMap, normalScale: new THREE.Vector2(1, -1), roughness: 1, metalness: 0.05 });
    material.customProgramCacheKey = () => 'yard';
    material.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <roughnessmap_fragment>', 'vec3 phN = texture2D(normalMap, vNormalMapUv).xyz;\nfloat roughnessFactor = clamp(roughness * phN.z, 0.04, 1.0);')
        .replace('#include <normal_fragment_maps>', 'vec3 mapN = vec3(phN.xy * 2.0 - 1.0, 0.0); mapN.z = sqrt(max(0.0, 1.0 - dot(mapN.xy, mapN.xy))); mapN.xy *= normalScale; normal = normalize(tbn * mapN);');
    };
    return (kit = { shapes, material });
  })().catch((e) => { console.warn('the yards', e.message); loading = null; return null; });
}

const _v = new THREE.Vector3();

/** A map's things, in one batch. slot numbers are its instances'. */
export class YardBatch {
  /** list: how many of each thing: { name: n }. */
  constructor(list, group) {
    this.kit = kit; this.at = []; this.n = 0;
    const names = Object.keys(list).filter((k) => kit?.shapes[k]), total = names.reduce((a, k) => a + list[k], 0);
    if (!total) return;
    let v = 0, i = 0; for (const k of names) for (const g of kit.shapes[k].lods) { v += g.attributes.position.count; i += g.index.count; }
    this.mesh = new THREE.BatchedMesh(total, v, i, kit.material);
    this.mesh.name = 'yards'; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.sortObjects = false; this.mesh.frustumCulled = false;
    this.ids = {}; for (const k of names) this.ids[k] = kit.shapes[k].lods.map((g) => this.mesh.addGeometry(g));
    group.add(this.mesh);
  }
  /** One of a thing put at a matrix: its slot. */
  put(name, matrix, tint) {
    if (!this.mesh || !this.ids[name]) return -1;
    const i = this.mesh.addInstance(this.ids[name][0]);
    this.mesh.setMatrixAt(i, matrix); if (tint) this.mesh.setColorAt(i, tint);
    this.at[i] = { name, x: matrix.elements[12], y: matrix.elements[13], z: matrix.elements[14], lod: 0, shown: true, gone: false };
    return i;
  }
  /** For BreakView's thrown pieces: this thing as if a kind of piece of its own (Pieces). */
  kind(name) {
    const S = kit.shapes[name], batch = this;
    return (this.kinds ||= {})[name] ||= {
      spec: { lo: S.lo, hi: S.hi }, free: [], use() {},
      hide(i) { batch.at[i].gone = true; batch.mesh.setVisibleAt(i, false); this.free.push(i); },
      mesh: { instanceColor: { setXYZ() {} }, instanceMatrix: {}, setMatrixAt(i, m) { const a = batch.at[i]; a.gone = false; a.x = m.elements[12]; a.y = m.elements[13]; a.z = m.elements[14]; batch.mesh.setMatrixAt(i, m); batch.mesh.setVisibleAt(i, a.shown); } },
    };
  }
  /** Each thing's shape for how far it is from the camera (in the map's frame). */
  update(cam) {
    if (!this.mesh) return;
    const [near, far] = FAR[quality] || FAR.high; let any = false;
    for (let i = 0; i < this.at.length; i++) {
      const a = this.at[i], S = this.kit.shapes[a.name].size, big = Math.max(S[0], S[1], S[2]), d = _v.set(a.x, a.y, a.z).distanceTo(cam), k = 0.6 + 0.4 * big;
      const lod = d > near * k * (a.lod ? 0.92 : 1) ? 1 : 0, shown = d < far * k;
      if (lod !== a.lod) { a.lod = lod; this.mesh.setGeometryIdAt(i, this.ids[a.name][lod]); }
      if (shown !== a.shown) { a.shown = shown; if (!a.gone) this.mesh.setVisibleAt(i, shown); }
      any ||= shown && !a.gone;
    }
    this.mesh.visible = any;
  }
}

/** The graphics level changed: how far off the things are drawn. */
export function yardQuality(q) { quality = q; }

// ---------------------------------------------------------------- the fires
const FLAME = { uT: { value: 0 }, uLit: { value: 0 } };
/** The fires burn from dusk to dawn, and not in the rain. dark: how far into the night (0-1); wet: how hard it rains (0-1). */
export function burn(t, dark, wet = 0) { FLAME.uT.value = t % 1000; FLAME.uLit.value = Math.max(0, Math.min(1, dark * 1.6)) * Math.max(0, 1 - wet * 1.6); return FLAME.uLit.value; }

/** The flames of a map's fires, at [[x, y, z], ...]: one draw for them all. */
export function flames(places) {
  const n = places.length, g = new THREE.PlaneGeometry(1.15, 1.35).translate(0, 0.62, 0), I = new THREE.InstancedBufferGeometry();
  I.index = g.index; I.attributes.position = g.attributes.position; I.attributes.uv = g.attributes.uv; I.instanceCount = n;
  I.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(places.flat()), 3));
  const mesh = new THREE.Mesh(I, new THREE.ShaderMaterial({
    uniforms: FLAME, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 aAt; varying vec2 vQ; varying float vN;
void main() {
  vec3 at = (modelMatrix * vec4(aAt, 1.0)).xyz, d = cameraPosition - at; vec2 r = normalize(vec2(d.z, -d.x));
  vQ = uv; vN = fract(aAt.x * 0.137 + aAt.z * 0.311) * 40.0;
  vec4 mvPosition = viewMatrix * vec4(at + vec3(r.x, 0.0, r.y) * position.x + vec3(0.0, position.y, 0.0), 1.0);
  gl_Position = projectionMatrix * mvPosition;
#include <logdepthbuf_vertex>
}`,
    fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uT, uLit; varying vec2 vQ; varying float vN;
${HASH21}
float no(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y); }
void main() {
#include <logdepthbuf_fragment>
  if (uLit < 0.01) discard;
  vec2 q = vec2((vQ.x - 0.5) * 2.0, vQ.y); float t = uT * 1.7 + vN;
  float a = no(vec2(q.x * 2.2 + vN, q.y * 2.4 - t * 1.6)), b = no(vec2(q.x * 5.0 - vN, q.y * 5.0 - t * 3.1)), c = no(vec2(q.x * 11.0, q.y * 9.0 - t * 5.0));
  float sway = (a - 0.5) * 0.75 * q.y, w = 0.92 * (1.0 - pow(q.y, 0.8)) * (0.75 + 0.5 * no(vec2(t * 1.3, vN))) + 0.05;
  float body = 1.0 - smoothstep(0.25, 1.0, abs(q.x + sway) / (w * (0.75 + 0.7 * b)));
  float f = body * smoothstep(0.0, 0.07, q.y) * (1.0 - smoothstep(0.4, 0.98, q.y + (0.5 - c) * 0.45));
  f *= 0.65 + 0.7 * c;
  vec3 col = mix(vec3(1.0, 0.16, 0.02), mix(vec3(1.0, 0.46, 0.08), vec3(1.0, 0.82, 0.42), smoothstep(0.55, 1.0, f)), smoothstep(0.1, 0.6, f));
  // sparks going up
  vec2 s = vec2(q.x * 7.0 + sin(q.y * 6.0 + t) * 0.7, q.y * 6.0 - t * 2.2), id = floor(s); float spark = step(0.965, hash21(id)) * (1.0 - smoothstep(0.02, 0.1, length(fract(s) - 0.5))) * (1.0 - q.y) * smoothstep(0.2, 0.5, q.y);
  gl_FragColor = vec4((col * f * 2.6 + vec3(1.0, 0.5, 0.15) * spark * 3.0) * uLit, f * uLit);
}`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.name = 'fires';
  return mesh;
}
