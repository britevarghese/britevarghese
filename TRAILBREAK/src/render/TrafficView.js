// The traffic drawn (game/Traffic.js): each kind of car one mesh for all of its kind on the road (tools/trafficcars.cjs made them), its colours
// in its corners and each car's own paint, headlamps and tail lamps; a plainer one far off; its lights seen from a way off
// after dark.
import * as THREE from 'three';

const NEAR = 95, FAR = 1100, MOST = 32;
/** One size of a car out of its file: corners of 12 bytes (place in 1/8000 m, the way it faces, colour, what it is). */
function geometry(buf, at, V, I) {
  const D = new DataView(buf), P = new Float32Array(V * 3), N = new Float32Array(V * 3), C = new Float32Array(V * 4); for (let i = 0; i < V; i++) { const o = at + i * 12; for (let c = 0; c < 3; c++) { P[i * 3 + c] = D.getInt16(o + c * 2, true) / 8000; N[i * 3 + c] = D.getInt8(o + 6 + c) / 127; } if (!(Math.abs(N[i * 3]) + Math.abs(N[i * 3 + 1]) + Math.abs(N[i * 3 + 2]) > 0.2)) N[i * 3 + 1] = 1; const q = D.getUint8(o + 9) << 8 | D.getUint8(o + 11); C[i * 4] = ((q >> 11) / 31) ** 2; C[i * 4 + 1] = (((q >> 5) & 63) / 63) ** 2; C[i * 4 + 2] = ((q & 31) / 31) ** 2; C[i * 4 + 3] = D.getUint8(o + 10); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('aLook', new THREE.BufferAttribute(C, 4)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf.slice(at + V * 12, at + V * 12 + I * 2)), 1)); return g;
}
/** Every kind's two sizes: { cars (assets/traffic/cars.json), shapes: Map id -> [near, far] }. */
export async function loadTraffic(base = 'assets/traffic/') {
  const u = (f) => new URL(base + f, document.baseURI), cars = await (await fetch(u('cars.json'))).json(), shapes = new Map();
  await Promise.all(Object.keys(cars).map(async (id) => { const buf = await (await fetch(u(`${id}.bin`))).arrayBuffer(), H = new DataView(buf), v0 = H.getUint32(0, true), i0 = H.getUint32(4, true), v1 = H.getUint32(8, true), i1 = H.getUint32(12, true), at = 16 + v0 * 12 + Math.ceil(i0 * 2 / 4) * 4; shapes.set(id, [geometry(buf, 16, v0, i0), geometry(buf, at, v1, i1)]); }));
  return { cars, shapes };
}
const uDark = { value: 0 }, uBlink = { value: 0 };
function material() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.1 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uDark = uDark; sh.uniforms.uBlink = uBlink;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aLook;\nattribute vec3 iPaint;\nattribute vec3 iLamp;\nvarying vec3 vCol;\nvarying float vWhat;\nvarying vec3 vLamp;\nvarying float vX;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWhat = aLook.w; vCol = aLook.w > 0.5 && aLook.w < 1.5 ? iPaint : aLook.rgb; vLamp = iLamp; vX = position.x;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uDark; uniform float uBlink;\nvarying vec3 vCol; varying float vWhat; varying vec3 vLamp; varying float vX;')
      .replace('#include <color_fragment>', '#include <color_fragment>\nbool isGlass = vWhat > 1.5 && vWhat < 2.5, isHead = vWhat > 2.5 && vWhat < 3.5, isTail = vWhat > 3.5, isPaint = vWhat > 0.5 && vWhat < 1.5;\ndiffuseColor.rgb = isGlass ? vec3(0.018, 0.022, 0.025) : isHead ? vec3(0.62) : isTail ? vec3(0.32, 0.015, 0.012) : vCol;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = isGlass ? 0.06 : isPaint ? 0.26 : isHead || isTail ? 0.2 : 0.72;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (isHead) totalEmissiveRadiance += vec3(1.0, 0.93, 0.8) * (0.25 + 3.2 * uDark) * vLamp.x;\nif (isTail) totalEmissiveRadiance += vec3(1.0, 0.03, 0.02) * (0.7 * uDark + 1.9 * vLamp.y);\nif ((isHead || isTail) && vLamp.z > 0.5) totalEmissiveRadiance += vec3(1.3, 0.42, 0.0) * 1.6 * uBlink;');
  };
  return m;
}

export class TrafficView {
  constructor(scene, { cars, shapes }) {
    this.group = new THREE.Group(); this.group.name = 'traffic'; scene.add(this.group); this.cars = cars; this.sets = new Map(); const m = this.material = material();
    for (const [id, L] of shapes) this.sets.set(id, L.map((g, far) => {
      const im = new THREE.InstancedMesh(g, m, MOST); im.count = 0; im.frustumCulled = false; im.castShadow = !far; im.receiveShadow = !far; g.setAttribute('iPaint', new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('iLamp', new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3).setUsage(THREE.DynamicDrawUsage)); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(im); return im;
    }));
    // the lights of those further off, after dark: two white or two red points each
    const n = MOST * 4, c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), r = x.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,0.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 64, 64);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.glare = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.5, map: new THREE.CanvasTexture(c), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); this.glare.frustumCulled = false; this.group.add(this.glare); this.M = new THREE.Matrix4(); this.C = new THREE.Color(); this.Q = new THREE.Quaternion(); this.V = new THREE.Vector3(); this.one = new THREE.Vector3(1, 1, 1);
  }

  /** The cars as they are now; dark: 0 by day to 1; t: the clock (for the hazards). */
  update(list, camera, dark, t) {
    uDark.value = dark; uBlink.value = t % 0.9 < 0.45 ? 1 : 0; const p = camera.position; for (const [a, b] of this.sets.values()) { a.count = 0; b.count = 0; } let k = 0; const G = this.glare.geometry.attributes;
    for (const c of list) {
      const d = Math.hypot(c.x - p.x, c.z - p.z); if (d > FAR) continue; const S = this.sets.get(c.kind); if (!S) continue; const im = S[d < NEAR ? 0 : 1]; if (im.count >= MOST) continue; const i = im.count++, A = im.geometry.attributes;
      im.setMatrixAt(i, this.M.compose(this.V.set(c.pos.x, c.pos.y, c.pos.z), this.Q.set(c.quat.x, c.quat.y, c.quat.z, c.quat.w), this.one)); this.C.set(c.paint); A.iPaint.setXYZ(i, this.C.r, this.C.g, this.C.b); A.iLamp.setXYZ(i, c.free ? 0.3 : 1, c.brake, c.hazard);
      if (dark > 0.15 && d > 30 && k < MOST * 4 - 1) { const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), on = fx * (p.x - c.x) + fz * (p.z - c.z) > 0, e = on ? c.l : -c.l; for (const s of [-1, 1]) { G.position.setXYZ(k, c.x + fx * e + fz * s * c.w * 0.72, c.y + 0.75, c.z + fz * e - fx * s * c.w * 0.72); const b = dark * (on ? 1 : 0.5 + 0.5 * c.brake); G.color.setXYZ(k, b, on ? b * 0.93 : 0.02, on ? b * 0.8 : 0.015); k++; } }
    }
    for (const S of this.sets.values()) for (const im of S) { im.visible = im.count > 0; if (im.count) { im.instanceMatrix.needsUpdate = true; im.geometry.attributes.iPaint.needsUpdate = true; im.geometry.attributes.iLamp.needsUpdate = true; } }
    this.glare.visible = k > 0; if (k) { this.glare.geometry.setDrawRange(0, k); G.position.needsUpdate = true; G.color.needsUpdate = true; }
  }
  /** One of each kind and size before the camera, for its shaders to be made (behind the loading screen). */
  show(at) { for (const S of this.sets.values()) for (const im of S) { im.count = 1; im.visible = true; im.setMatrixAt(0, this.M.compose(this.V.copy(at), this.Q.identity(), this.one)); } this.glare.visible = true; this.glare.geometry.setDrawRange(0, 1); }
}
