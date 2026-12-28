// What there is to be fetched in the missions and on the parcel runs, standing where it's to be fetched: the shops' camera recorders, Mathew's account books, bags of cash, a customer's parcel. On a plastic stool by the road, with
// its marker over it; it goes into the car as one gets there, and the stool is left empty. (There was a ring of light on the road, and nothing in it)
import * as THREE from 'three';
import { Make } from './Wares.js';

const COVERS = ['#5a171b', '#1d2b48', '#23402c', '#3a2416'];
const STOOL = 0.44, stool = (m, col = '#b3201f') => {   // the plastic one every shop in Kerala has out in front
  m.add(new THREE.CylinderGeometry(0.15, 0.165, 0.03, 20).translate(0, STOOL - 0.015, 0), col); m.add(new THREE.TorusGeometry(0.152, 0.009, 6, 24).rotateX(Math.PI / 2).translate(0, STOOL - 0.006, 0), col);
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2, g = new THREE.CylinderGeometry(0.02, 0.026, STOOL - 0.03, 7); g.rotateX(0).translate(0, (STOOL - 0.03) / 2, 0); const M = new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(-Math.cos(a) * 0.17, 1, -Math.sin(a) * 0.17), new THREE.Vector3(0, 0, 1)); g.applyMatrix4(M).translate(Math.cos(a) * 0.185, 0, Math.sin(a) * 0.185); m.add(g, col); }
  m.add(new THREE.TorusGeometry(0.158, 0.008, 5, 20).rotateX(Math.PI / 2).translate(0, 0.16, 0), col);
};
const THINGS = {
  // a CCTV recorder with its cables, and one of the cameras off the wall
  camera: (m, v) => {
    m.box(0.33, 0.052, 0.25, 0, 0, 0, '#17181b'); m.box(0.31, 0.04, 0.004, 0, 0.006, 0.126, '#0c0d10'); m.box(0.07, 0.012, 0.002, -0.1, 0.026, 0.129, '#c9ccd2', true); for (let i = 0; i < 4; i++) m.ball(0.0032, 0.04 + i * 0.016, 0.034, 0.129, i ? '#2fd05a' : '#ff3a2a', false); m.box(0.03, 0.008, 0.002, 0.13, 0.012, 0.129, '#30343c'); for (let i = 0; i < 7; i++) m.box(0.002, 0.026, 0.12, 0.1655, 0.013, -0.1 + i * 0.022 + 0.04, '#050506');
    m.box(0.1, 0.0015, 0.045, 0.07, 0.052, -0.05, '#f2f0e6'); m.box(0.08, 0.0018, 0.004, 0.07, 0.0522, -0.06, '#4a4a4a'); m.box(0.06, 0.0018, 0.004, 0.06, 0.0522, -0.045, '#4a4a4a');
    for (let i = 0; i < 3; i++) m.tube([[-0.1 + i * 0.05, 0.02, -0.126], [-0.12 + i * 0.05, 0.03, -0.19], [-0.2 + i * 0.03, -0.06, -0.17 + i * 0.02], [-0.19, -0.2 - i * 0.05, -0.1 + i * 0.05]], 0.0032, i === 1 ? '#d8d8d4' : '#141416', false, 20, 5);
    m.cyl(0.05, 0.046, 0.03, -0.07, 0.052, 0.02, '#e9e9e6', false, 20); m.add(new THREE.SphereGeometry(0.037, 18, 10, 0, 7, 0, Math.PI / 2).translate(-0.07, 0.082, 0.02), '#101114', true); m.ball(0.012, -0.066, 0.1, 0.034, '#2a3038', true); m.tube([[-0.115, 0.066, 0.02], [-0.15, 0.06, 0.04], [-0.13, 0.055, 0.08], [-0.06, 0.055, 0.09]], 0.003, '#d8d8d4', false, 14, 5);
  },
  // account books, tied up with string, papers sticking out
  books: (m, v) => {
    let y = 0; for (let i = 0; i < 4; i++) { const h = [0.038, 0.03, 0.042, 0.026][i], w = 0.2 - i * 0.008, d = 0.29 - (i % 2) * 0.015, c = COVERS[(i + v) % 4], r = (i % 2 ? 0.07 : -0.05); const put = (gw, gh, gd, x, yy, z, col) => m.add(new THREE.BoxGeometry(gw, gh, gd).translate(x, yy, z).rotateY(r).translate(0, y, 0), col);
      put(w, 0.004, d, 0, 0.002, 0, c); put(w, 0.004, d, 0, h - 0.002, 0, c); put(0.005, h, d, -w / 2 + 0.0025, h / 2, 0, c); put(w - 0.012, h - 0.008, d - 0.012, 0.002, h / 2, 0, '#e8e0c8'); for (let k = 1; k < 5; k++) put(w - 0.0115, 0.0008, d - 0.0115, 0.002, 0.004 + k * (h - 0.008) / 5, 0, '#c2b89a'); put(0.03, h + 0.0012, 0.05, -w / 2 + 0.014, h / 2, d / 2 - 0.05, '#c9a24a'); y += h; }
    m.box(0.13, 0.001, 0.07, 0.01, y, 0.03, '#f3ecd8'); m.box(0.1, 0.0014, 0.003, 0.01, y, 0.045, '#a02020'); m.box(0.08, 0.0014, 0.003, 0.01, y, 0.03, '#3a3a3a');
    for (const [w, d] of [[0.004, 0.302], [0.212, 0.004]]) { m.box(w, 0.0022, d, 0, y, 0, '#b39a66'); } for (const [x, z] of [[0, 0.15], [0, -0.15], [0.105, 0], [-0.105, 0]]) m.box(x ? 0.003 : 0.004, y, x ? 0.004 : 0.003, x, 0, z, '#b39a66'); m.ring(0.012, 0.0016, -0.008, y + 0.008, 0.004, '#b39a66', 0.6, 0.4); m.ring(0.012, 0.0016, 0.012, y + 0.008, -0.004, '#b39a66', 0.5, -0.5);
  },
  // a bank's canvas money bag, its neck tied and sealed
  cash: (m, v) => {
    m.turn([[0, 0], [0.1, 0], [0.135, 0.02], [0.148, 0.075], [0.14, 0.15], [0.1, 0.205], [0.045, 0.232], [0.036, 0.243], [0.05, 0.262], [0.066, 0.29], [0.052, 0.284], [0.03, 0.262]], 22, '#cbbd97', false, (g) => { const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = Math.atan2(z, x), k = 1 + 0.035 * Math.sin(a * 5 + y * 20) + 0.02 * Math.sin(a * 11); P.setXYZ(i, x * k, y, z * k * 0.86); } g.computeVertexNormals(); return g; });
    m.ring(0.039, 0.006, 0, 0.24, 0, '#7a5a30', Math.PI / 2); m.box(0.03, 0.036, 0.004, 0.02, 0.185, 0.082, '#a01818'); m.tube([[0, 0.24, 0.034], [0.02, 0.232, 0.06], [0.02, 0.222, 0.082]], 0.0018, '#7a5a30', false, 10, 4);
    const n = (x, y, w, h) => m.add(new THREE.BoxGeometry(w, h, 0.003).translate(x, y, 0.1285), '#4a2c1c'); n(0, 0.135, 0.05, 0.007); n(0, 0.12, 0.05, 0.007); m.add(new THREE.BoxGeometry(0.007, 0.05, 0.003).rotateZ(0.6).translate(0.004, 0.088, 0.1285), '#4a2c1c'); m.add(new THREE.TorusGeometry(0.014, 0.0036, 4, 12, Math.PI).rotateZ(-Math.PI / 2).translate(0, 0.123, 0.1285), '#4a2c1c');
  },
  // a customer's parcel: a carton, taped, with its slip
  parcel: (m, v) => {
    const w = [0.36, 0.3, 0.26, 0.4][v % 4], h = [0.24, 0.16, 0.2, 0.14][v % 4], d = [0.27, 0.24, 0.22, 0.3][v % 4]; m.box(w, h, d, 0, 0, 0, '#b78a55'); m.box(w + 0.002, h + 0.002, 0.05, 0, 0, 0, '#cfae7c'); m.box(w + 0.001, 0.0012, 0.0022, 0, h, 0.0, '#7c5a32'); for (const s of [-1, 1]) m.box(0.0014, 0.002, d, s * (w / 2 - 0.001), h, 0, '#94703f');
    m.box(0.11, 0.0016, 0.075, w * 0.22, h, d * 0.24, '#f7f5ec'); for (let i = 0; i < 4; i++) m.box(0.08 - (i % 2) * 0.02, 0.002, 0.003, w * 0.22, h, d * 0.24 - 0.022 + i * 0.013, '#50504c'); for (let i = 0; i < 9; i++) m.box(i % 3 ? 0.002 : 0.004, 0.002, 0.014, w * 0.22 - 0.03 + i * 0.0072, h, d * 0.24 + 0.027, '#101010');
    m.box(0.07, 0.05, 0.0014, -w * 0.25, h * 0.35, d / 2, '#b3251c'); m.box(0.045, 0.006, 0.002, -w * 0.25, h * 0.35 + 0.022, d / 2, '#f7f5ec');
  },
};
let _m = null; const mats = () => (_m ||= [new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.74 }), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0.55 })]);
const build = (f) => { const m = new Make(); f(m); const G = m.done(), g = new THREE.Group(); [G.matte, G.shine].forEach((q, i) => { if (!q) return; const o = new THREE.Mesh(q, mats()[i]); o.castShadow = o.receiveShadow = true; g.add(o); }); return g; };

export const kindOf = (label, text = '') => (/camera/i.test(label + text) ? 'camera' : /book/i.test(label + text) ? 'books' : /cash|money/i.test(label + text) ? 'cash' : 'parcel');
/** One of them on its stool at (x, z). take(to): it's picked up and goes to `to` (a place that may move: the car); update(dt); gone: nothing of it is left to be seen */
export class Thing {
  constructor(scene, kind, x, y, z, yaw = 0, v = 0) {
    this.group = new THREE.Group(); this.group.name = 'thing'; this.group.position.set(x, y, z); this.group.rotation.y = yaw; this.stand = build((m) => stool(m, ['#b3201f', '#1f4f9a', '#2c7a3a'][v % 3])); this.item = build((m) => THINGS[kind](m, v)); this.item.position.y = STOOL; this.item.scale.setScalar(kind === 'cash' ? 1.25 : 1.12); this.group.add(this.stand, this.item); scene.add(this.group); this.t = -1; this.gone = false;
  }
  take(to) { if (this.t < 0) { this.t = 0; this.to = to; } }
  update(dt) {
    if (this.t < 0 || this.gone) return; this.t = Math.min(1, this.t + dt / 0.55); const k = this.t * this.t * (3 - 2 * this.t), p = this.to(), g = this.group, c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y), dx = p.x - g.position.x, dz = p.z - g.position.z;
    this.item.position.set((dx * c - dz * s) * k, STOOL + ((p.y ?? g.position.y) + 0.8 - g.position.y - STOOL) * k + Math.sin(k * Math.PI) * 0.7, (dx * s + dz * c) * k); this.item.rotation.y = k * 2.2; if (this.t >= 1) { this.item.visible = false; this.gone = true; }
  }
  dispose() { this.group.removeFromParent(); this.group.traverse((o) => o.geometry?.dispose()); }
}
