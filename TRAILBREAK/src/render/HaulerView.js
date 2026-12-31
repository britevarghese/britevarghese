// The mine's trucks, drawn (world/Haulers.js says where): the frame, the cab up by the engine, the body that tips, six
// tyres as high as two men, their load; their lamps after dark; and the dust they drag behind them. All of them at once,
// in seven draws.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const C = { yellow: 0xc9921a, dark: 0x8a6416, steel: 0x55595c, black: 0x17181a, glass: 0x16222a, white: 0xd8d6cc, rail: 0xd8b02c, rubber: 0x1b1b1c, rim: 0xb58a22, ore: 0x4a2e26, lamp: 0xfff2d0, red: 0xb02a1c };
const col = (g, c, k = 1) => { const q = new THREE.Color(c).multiplyScalar(k), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) q.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
const box = (c, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); g.translate(x, y, z); return col(g, c); };
const cyl = (c, r0, r1, h, x, y, z, seg = 14, rx = 0, rz = 0) => { const g = new THREE.CylinderGeometry(r0, r1, h, seg); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); g.translate(x, y, z); return col(g, c); };
const bar = (c, a, b, r) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(), g = new THREE.CylinderGeometry(r, r, l, 6); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return col(g, c); };
const R = 2.0, FRONT = 3.9, REAR = -2.9;

/** The truck but its body and wheels, its middle at the origin on the ground, facing +z. */
function frame() {
  const P = [box(C.steel, 1.9, 1.1, 12.2, 0, 2.5, 0.3), box(C.steel, 7.4, 0.9, 1.2, 0, 2.0, FRONT), box(C.steel, 6.6, 1.4, 1.6, 0, 2.0, REAR), box(C.yellow, 7.6, 0.35, 5.2, 0, 4.55, 4.9), box(C.yellow, 4.6, 2.7, 1.0, 0, 3.1, 7.0), box(C.black, 3.8, 2.1, 0.12, 0, 3.1, 7.52), box(C.steel, 8.2, 0.8, 0.9, 0, 1.55, 7.2), box(C.yellow, 2.9, 2.6, 2.6, 2.1, 6.0, 5.4), box(C.glass, 2.6, 1.3, 0.06, 2.1, 6.4, 6.72), box(C.glass, 0.06, 1.2, 2.1, 3.56, 6.4, 5.5), box(C.glass, 0.06, 1.2, 2.1, 0.64, 6.4, 5.5), box(C.dark, 3.2, 0.14, 3.0, 2.1, 7.36, 5.4),
    box(C.white, 2.2, 1.7, 2.0, -2.2, 5.55, 5.2), cyl(C.black, 0.34, 0.34, 1.9, -1.0, 5.7, 3.4, 10), cyl(C.black, 0.34, 0.34, 1.9, 0.2, 5.7, 3.4, 10), box(C.yellow, 1.1, 1.5, 2.6, 3.6, 2.6, 0.6), box(C.steel, 1.1, 1.3, 2.4, -3.6, 2.6, 0.6)];
  for (const s of [-1, 1]) { P.push(box(C.yellow, 1.7, 0.25, 4.6, s * 3.35, 4.2, FRONT), bar(C.steel, [s * 1.3, 2.2, 0.4], [s * 1.15, 4.4, -0.8], 0.24)); for (let k = 0; k < 9; k++) P.push(box(C.rail, 0.8, 0.07, 0.3, s * 3.2, 1.3 + k * 0.37, 7.75 - k * 0.16)); for (const y of [5.25, 5.75]) P.push(bar(C.rail, [s * 3.75, y, 2.4], [s * 3.75, y, 7.4], 0.035)); P.push(bar(C.rail, [s * 3.75, 4.7, 7.4], [s * 3.75, 5.75, 7.4], 0.035), bar(C.rail, [s * 3.75, 4.7, 4.9], [s * 3.75, 5.75, 4.9], 0.035), bar(C.rail, [s * 4.0, 1.2, 7.9], [s * 4.0, 5.6, 7.3], 0.04)); }
  for (const y of [5.25, 5.75]) P.push(bar(C.rail, [-3.75, y, 7.4], [0.4, y, 7.4], 0.035)); return mergeGeometries(P);
}
/** The body, about its hinge (at the back: 0, 3.3, -5.0). */
function body() {
  const P = [box(C.yellow, 7.4, 0.35, 8.4, 0, 0.55, 3.9, 0.12), box(C.yellow, 7.6, 3.0, 0.35, 0, 2.7, 8.0, -0.32), box(C.yellow, 8.0, 0.3, 4.2, 0, 4.25, 9.9, -0.03), box(C.dark, 7.2, 0.4, 0.5, 0, 0.35, 0.2)];
  for (const s of [-1, 1]) { P.push(box(C.yellow, 0.3, 2.7, 8.5, s * 3.85, 1.9, 3.9, 0.1, 0, s * -0.12)); for (let k = 0; k < 7; k++) P.push(box(C.dark, 0.35, 2.9, 0.3, s * 4.08, 1.75 + k * 0.05, 0.5 + k * 1.15, 0.1, 0, s * -0.12)); P.push(box(C.dark, 0.5, 0.35, 8.7, s * 4.05, 3.25, 3.9, 0.1)); } for (let k = 0; k < 7; k++) P.push(box(C.dark, 7.3, 0.35, 0.3, 0, 0.2 + k * 0.14, 0.6 + k * 1.15)); return mergeGeometries(P);
}
/** Its load: a heap of broken ore, in the body's frame. */
function heap() { const g = new THREE.SphereGeometry(1, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 0.12 * Math.sin(x * 17 + z * 11) + 0.1 * Math.sin(z * 23 - x * 7); p.setXYZ(i, x * 3.7, y * (2.0 + n) + 1.7 + 0.1 * z, z * 3.9 + 4.2); } g.computeVertexNormals(); return col(g, C.ore); }
function wheel() { const g = new THREE.TorusGeometry(R - 0.62, 0.62, 12, 26); g.scale(1, 1, 1.25); g.rotateY(Math.PI / 2); const P = [col(g, C.rubber), cyl(C.rim, 0.86, 0.86, 1.1, 0, 0, 0, 18, 0, Math.PI / 2), cyl(C.steel, 0.4, 0.4, 1.25, 0, 0, 0, 12, 0, Math.PI / 2)]; for (let k = 0; k < 26; k++) { const a = k / 26 * Math.PI * 2, t = new THREE.BoxGeometry(1.35, 0.14, 0.26); t.rotateY(k % 2 ? 0.35 : -0.35); t.translate(0, R - 0.02, 0); t.rotateX(a); P.push(col(t, C.rubber, 0.8)); } return mergeGeometries(P); }
function lamps() { const P = []; for (const s of [-1, 1]) for (const x of [2.4, 3.1]) P.push(box(C.lamp, 0.5, 0.42, 0.08, s * x, 1.75, 7.68)); for (const s of [-1, 1]) P.push(box(C.lamp, 0.4, 0.3, 0.08, s * 3.2, 5.0, 7.55)); return mergeGeometries(P); }
function tails() { const P = []; for (const s of [-1, 1]) P.push(box(C.red, 0.6, 0.3, 0.1, s * 2.6, 2.6, -6.4)); P.push(cyl(0xffa020, 0.16, 0.16, 0.28, 2.1, 7.6, 5.0, 10)); return mergeGeometries(P); }

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _h = new THREE.Matrix4(), _w = new THREE.Matrix4(), _t = new THREE.Matrix4(), PUFF = 16;
const WHEELS = [[-3.35, FRONT], [3.35, FRONT], [-3.35, REAR], [-1.95, REAR], [1.95, REAR], [3.35, REAR]];

export class HaulerView {
  /** H: world/Haulers.js; parent: the map's group; ground(x, z). */
  constructor(H, parent, wind = [0.9, 0.4]) {
    this.H = H; this.group = new THREE.Group(); this.group.name = 'haul trucks'; this.group.userData.live = true; parent.add(this.group); const n = H.count, paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.12 }), dull = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    this.lit = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, emissive: 0xfff0cc, emissiveIntensity: 0 }); this.red = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, emissive: 0xff3a1a, emissiveIntensity: 0.4 });
    const add = (g, m, k = 1) => { const q = new THREE.InstancedMesh(g, m, n * k); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; this.group.add(q); return q; };
    this.frame = add(frame(), paint); this.body = add(body(), paint); this.heap = add(heap(), dull); this.wheel = add(wheel(), dull, 6); this.lamps = add(lamps(), this.lit); this.tails = add(tails(), this.red); this.wind = wind; this.roll = new Float32Array(n); this.last = null;
    // the dust: puffs let go behind each, where it was a moment ago
    const g = new THREE.PlaneGeometry(1, 1), N = n * PUFF; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), r = x.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,0.85)'); r.addColorStop(0.5, 'rgba(255,255,255,0.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 64, 64);
    this.puffs = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: 0xb08468, transparent: true, depthWrite: false, opacity: 0.34 }), N); this.puffs.frustumCulled = false; this.puffs.renderOrder = 4; this.group.add(this.puffs); this.dustTone = new THREE.Color();
  }
  /** t: the clock (s); dark 0-1; light: the haze's colour (what the dust hangs in). camera: in the map's frame. */
  update(t, camera, dark = 0, light = null) {
    const H = this.H, dt = this.last === null ? 0 : Math.min(0.2, Math.max(0, t - this.last)); this.last = t; this.lit.emissiveIntensity = 0.25 + 9 * dark; this.red.emissiveIntensity = 0.4 + 2.2 * dark; if (light) this.puffs.material.color.setRGB(0.62, 0.44, 0.33).multiply(this.dustTone.copy(light).multiplyScalar(1.15)); let q = 0;
    H.all(t).forEach((h, k) => {
      _q.setFromEuler(_e.set(-h.pitch, h.yaw, 0)); _m.compose(_p.set(h.x, h.y, h.z), _q, _s); for (const I of [this.frame, this.lamps, this.tails]) I.setMatrixAt(k, _m);
      _h.makeRotationX(-0.92 * h.tip); _h.setPosition(0, 3.3, -5.0); _t.multiplyMatrices(_m, _h); this.body.setMatrixAt(k, _t); const full = h.loaded ? Math.max(0, 1 - h.tip * 1.6) : h.filling * 0.9; _w.makeScale(full > 0.02 ? 1 : 0.001, Math.max(0.001, full), full > 0.02 ? 1 : 0.001); this.heap.setMatrixAt(k, _t.multiply(_w));
      this.roll[k] = (this.roll[k] + h.v * dt / R) % (Math.PI * 2); WHEELS.forEach(([x, z], i) => { _w.makeRotationX(this.roll[k]); _w.setPosition(x, R, z); this.wheel.setMatrixAt(k * 6 + i, _t.multiplyMatrices(_m, _w)); });
      for (let i = 0; i < PUFF; i++) { const life = 7.5, a = ((t / life + i / PUFF) % 1) * life, b = H.at(k, t - a, this._b ||= {}), go = b.v > 1.5 ? 1 : 0, f = a / life, size = go * (3.5 + 15 * f) * (1 - 0.0 * f), s = Math.sin(b.yaw), c = Math.cos(b.yaw), sd = (i % 2 ? 1 : -1) * 2.8; _p.set(b.x - s * 6 + c * sd + this.wind[0] * a * 1.3, b.y + 0.8 + 3.4 * f + size * 0.12, b.z - c * 6 - s * sd + this.wind[1] * a * 1.3); const fade = Math.min(1, f * 8) * (1 - f) ** 0.6; _w.compose(_p, camera.quaternion, this._sz ||= new THREE.Vector3()); this._sz.set(size * fade + 0.001, (size * 0.72) * fade + 0.001, 1); _w.compose(_p, camera.quaternion, this._sz); this.puffs.setMatrixAt(q++, _w); }
    });
    for (const I of [this.frame, this.body, this.heap, this.wheel, this.lamps, this.tails, this.puffs]) I.instanceMatrix.needsUpdate = true;
  }
}
