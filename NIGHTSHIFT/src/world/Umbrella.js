// An umbrella as they're carried in Kerala's monsoon: eight panels of cloth drawn tight from rib to rib, so that the edge runs in between them and each has its crease, eight ribs and their stretchers
// from a runner on the shaft, a tip on top and a curved handle to hold it by. About the grip: the middle of the fist. (It was a flat cone on a stick)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const N = 8, R = 0.53, TOP = 0.74, DEEP = 0.235, AT = 1.12;   // ribs; how far out they reach; the crown over the fist; how far down the edge hangs; how far round the ribs bend
const rib = (t, a, lift = 0) => { const r = R * Math.sin(t * AT) / Math.sin(AT), y = TOP - DEEP * (1 - Math.cos(t * AT)) / (1 - Math.cos(AT)) + lift; return [Math.sin(a) * r, y, Math.cos(a) * r]; };
const rod = (a, b, r0, r1 = r0, n = 4) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length(); return new THREE.CylinderGeometry(r1, r0, l, n, 1).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(A.x, A.y, A.z); };
const plain = (g) => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color') n.deleteAttribute(k); return n; };
const tint = (g, c) => { const n = plain(g), a = new Float32Array(n.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) a.set(c, i); n.setAttribute('color', new THREE.BufferAttribute(a, 3)); return n; };

// the cloth: white with its shade in it (darker into the creases and along the hem), coloured by each umbrella
function cloth() {
  const U = 4, V = 6, P = [], C = [], I = [], at = (i, u, t) => { const a0 = (i / N) * Math.PI * 2, a1 = ((i + 1) / N) * Math.PI * 2, A = rib(t, a0), B = rib(t, a1), k = 4 * u * (1 - u), in_ = 1 - 0.075 * k * t * t; return [(A[0] + (B[0] - A[0]) * u) * in_, A[1] + (B[1] - A[1]) * u + 0.016 * k * t * t - 0.01 * k * t * (1 - t) * 4, (A[2] + (B[2] - A[2]) * u) * in_]; };
  for (let i = 0; i < N; i++) { const o = P.length / 3; for (let v = 0; v <= V; v++) for (let u = 0; u <= U; u++) { const p = at(i, u / U, Math.max(0.02, v / V)), k = 4 * (u / U) * (1 - u / U), s = (0.8 + 0.2 * k) * (v === V ? 0.82 : 1) * (i % 2 ? 0.95 : 1); P.push(...p); C.push(s, s, s); } for (let v = 0; v < V; v++) for (let u = 0; u < U; u++) { const a = o + v * (U + 1) + u, b = a + 1, c = a + U + 1, d = c + 1; I.push(a, c, b, b, c, d); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function frame() {
  const STEEL = [0.5, 0.51, 0.53], DARK = [0.035, 0.03, 0.028], G = [], run = 0.44;
  G.push(tint(rod([0, -0.07, 0], [0, TOP + 0.01, 0], 0.0055, 0.005, 6), STEEL), tint(rod([0, TOP, 0], [0, TOP + 0.055, 0], 0.006, 0.0025, 6), DARK), tint(new THREE.CylinderGeometry(0.011, 0.011, 0.05, 7).translate(0, run, 0), DARK));
  for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2; for (let k = 0; k < 3; k++) G.push(tint(rod(rib(k / 3 + 0.01, a, -0.007), rib((k + 1) / 3, a, -0.007), 0.0022, 0.0022, 3), STEEL)); G.push(tint(rod([Math.sin(a) * 0.01, run, Math.cos(a) * 0.01], rib(0.5, a, -0.01), 0.0022, 0.0022, 3), STEEL)); }
  // the handle: straight through the fist, then round below it
  G.push(tint(rod([0, -0.07, 0], [0, 0.075, 0], 0.0125, 0.0115, 8), DARK)); G.push(tint(new THREE.TorusGeometry(0.036, 0.0118, 7, 10, Math.PI).rotateZ(Math.PI).translate(0.036, -0.07, 0), DARK)); G.push(tint(rod([0.072, -0.07, 0], [0.072, -0.045, 0], 0.0118, 0.0115, 7), DARK));
  return mergeGeometries(G);
}
/** the two meshes, for so many people: .set(i, matrix, colour), .show(n) */
export class Umbrellas {
  constructor(near, scene, max) {
    const mk = (g, m) => { const q = near.add(new THREE.InstancedMesh(g, m, max)); q.count = 0; q.frustumCulled = false; scene.add(q); return q; };
    this.cloth = mk(cloth(), new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.55, side: THREE.DoubleSide })); this.cloth.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); this.cloth.castShadow = true;
    this.frame = mk(frame(), new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.4, metalness: 0.45 })); this.max = max;
  }
  set(i, m, c) { this.cloth.setMatrixAt(i, m); this.frame.setMatrixAt(i, m); this.cloth.setColorAt(i, c); }
  show(n) { for (const q of [this.cloth, this.frame]) { q.count = n; if (n) q.instanceMatrix.needsUpdate = true; } if (n) this.cloth.instanceColor.needsUpdate = true; }
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
/** h (a Human, just animated) holds one in the right hand: the forearm up before the shoulder, the fist closed round the handle, its shaft up through it; tipped back a little and over the head, and never quite still (t). -> m: where the umbrella is */
export function holdUmbrella(h, yaw, scale, t, m) {
  const B = h.B; if (!B.RightArm || !B.RightForeArm || !B.RightHand || !B.LeftArm) return false; const sh = B.RightArm.getWorldPosition(_a), side = B.LeftArm.getWorldPosition(_b).sub(sh).setY(0).normalize(), fx = Math.sin(yaw), fz = Math.cos(yaw);   // (side: towards the left shoulder)
  h._aim(B.RightArm, B.RightForeArm, _c.copy(sh).add(_d.set(fx * 0.1 - side.x * 0.05, -0.24, fz * 0.1 - side.z * 0.05))); h._aim(B.RightForeArm, B.RightHand, _c.copy(sh).add(_d.set(fx * 0.2 + side.x * 0.07, -0.02, fz * 0.2 + side.z * 0.07)));
  h.handTo('Right', _c.set(fx * 0.9 + side.x * 0.35, 0.16, fz * 0.9 + side.z * 0.35).normalize(), side); h.grip('Right', 1, 'fist'); const F = h.handFrame('Right', (h._uf ||= {})); if (F) _a.copy(F.at).addScaledVector(F.fwd, F.len * 0.92).addScaledVector(F.palm, 0.03); else B.RightHand.getWorldPosition(_a);
  _e.set(-0.13 + Math.sin(t) * 0.02, yaw, -0.12 + Math.sin(t * 0.7) * 0.025, 'YXZ'); m.compose(_a, _q.setFromEuler(_e), _s.setScalar(scale)); return true;
}
