// The people in a bus's seats, as many as are on it (Buses.js): seen through its windows, so seated figures from the hip up, all of them in five draws. Who sits where, in what, is the bus's own for
// as long as they're on it: when somebody gets off, a seat falls empty.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// each bus's seats, measured in its model: y of the cushion, x of the places in a row, z of the rows; where one stands when they're full (y of the floor, z from, to). (The state's bus has painted windows: nobody's to be seen in it)
const SEATS = {
  pvtbus: { y: 1.0, x: [-0.72, -0.34, 0.34, 0.7], z: [-4.12, -3.32, -2.42, -1.82, -1.16, -0.52, 0.14, 0.8, 1.4, 2.08], floor: 0.6, stand: [-3.2, 2.9] },
  pvtbus2: { y: 1.86, x: [-0.85, -0.45, 0.45, 0.83], z: [-3.5, -2.45, -1.45, -0.45, 0.45, 1.45, 2.4], floor: 1.1, stand: [-3, 3.2] },
  icf: { y: 1.74, x: [-1.22, -0.92, 0.92, 1.22], z: Array.from({ length: 10 }, (_, i) => -8.55 + i * 1.9).flatMap((z) => [z - 0.62, z + 0.62]), floor: 1.3, stand: [-10.3, 10.3], crew: false },
};
const SKIN = [0x8a5a3c, 0x9c6a48, 0x7a4c32, 0xb07c58, 0x6a4028, 0xa87450], KHAKI = 0x9c8354;
const CLOTH = [0xe8e4da, 0xd8dde4, 0x6d8fb3, 0x9b3b3b, 0x2f5d50, 0xc98a2e, 0x7a3f6e, 0xb8443f, 0x3f5b8c, 0xe0c9a0, 0x58724a, 0xd06b7c, 0x4a4f58, 0xf0ede4, 0x1f6f78, 0xc4b08a], HAIR = [0x14110f, 0x1a1512, 0x100e0d, 0x14110f, 0x8f8a84, 0x17130f], SCARF = [0x2b2b30, 0x6a3f5a, 0x355a6a, 0x8c7a5a, 0x4a5a3a];
const r = (s, k) => { let h = Math.imul(s ^ Math.imul(k + 1, 0x9e3779b1), 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return (h >>> 0) / 4294967296; };

function shapes() {
  const cap = (rad, len, seg = 7) => new THREE.CapsuleGeometry(rad, len, 2, seg), M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), V = new THREE.Vector3(), put = (g, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); return g.applyMatrix4(M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz))); };
  const top = [put(cap(0.15, 0.24, 9), 0, 0.27, -0.03, -0.06, 0, 0, 1.12, 1, 0.74), put(cap(0.062, 0.3), 0, 0.455, -0.03, 0, 0, Math.PI / 2), put(cap(0.05, 0.2), 0.2, 0.33, 0.02, -0.45, 0, 0.1), put(cap(0.05, 0.2), -0.2, 0.33, 0.02, -0.45, 0, -0.1)];
  const down = [put(cap(0.082, 0.62), 0.085, -0.38, -0.02), put(cap(0.082, 0.62), -0.085, -0.38, -0.02), put(cap(0.13, 0.08, 9), 0, 0.02, -0.03, 0, 0, 0, 1.1, 1, 0.8)], legs = [put(cap(0.076, 0.3), 0.1, 0.06, 0.2, Math.PI / 2), put(cap(0.076, 0.3), -0.1, 0.06, 0.2, Math.PI / 2)], fore = [put(cap(0.034, 0.2, 6), 0.17, 0.19, 0.17, 1.35, -0.25, 0), put(cap(0.034, 0.2, 6), -0.17, 0.19, 0.17, 1.35, 0.25, 0)];
  // (a face, for whoever's near: eyes, and a moustache on most of the men)
  const col = (g, v) => { const n = g.attributes.position.count, a = new Float32Array(n * 3).fill(v); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }, eye = (x) => put(new THREE.SphereGeometry(0.0125, 6, 5), x, 0.672, 0.088, 0, 0, 0, 1.25, 0.75, 0.6), brow = (x) => put(new THREE.SphereGeometry(0.02, 6, 4), x, 0.697, 0.083, 0, 0, 0, 1, 0.25, 0.6);
  const head = [put(cap(0.045, 0.07), 0, 0.53, -0.02), put(new THREE.SphereGeometry(0.1, 16, 12), 0, 0.66, 0.005, 0, 0, 0, 0.8, 1.12, 0.95), put(new THREE.SphereGeometry(0.018, 5, 4), 0, 0.65, 0.1, 0, 0, 0, 0.8, 1.2, 1.2), ...fore];
  const hair = [brow(0.034), brow(-0.034), put(new THREE.SphereGeometry(0.03, 7, 4), 0, 0.618, 0.092, 0, 0, 0, 1, 0.28, 0.45), put(new THREE.SphereGeometry(0.108, 12, 8, 0, Math.PI * 2, 0, 1.75), 0, 0.675, -0.012, -0.5, 0, 0, 0.82, 1.1, 0.97)], long = [...hair.filter((g, i) => i !== 2).map((g) => g.clone()), put(cap(0.05, 0.13), 0, 0.55, -0.1, 0.12, 0, 0, 1.25, 1, 0.7)];
  const done = (L) => mergeGeometries(L.map((g) => (g.attributes.color ? g : col(g, 1)))); return { cloth: done([...top.map((g) => g.clone()), ...legs]), upright: done([...top, ...down]), skin: done([...head, col(eye(0.033), 0.06), col(eye(-0.033), 0.06)]), hair: done(hair), long: done(long) };
}
const _m = new THREE.Matrix4(), _p = new THREE.Matrix4(), _c = new THREE.Color(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();

export class Riders {
  constructor(scene, near, cap = 260) {
    const G = shapes(); this.cap = cap; this.M = {}; this.n = {}; for (const k of Object.keys(G)) { const m = new THREE.InstancedMesh(G[k], new THREE.MeshLambertMaterial({ color: 0xc4c4c4, vertexColors: true }), cap); m.name = `riders:${k}`; m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false; near?.add(m); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, _c.set(0xffffff)); m.instanceColor.setUsage(THREE.DynamicDrawUsage); scene.add(m); this.M[k] = m; this.n[k] = 0; }
  }
  begin() { for (const k in this.n) this.n[k] = 0; }
  // c: the bus; M: where it is; d: how far off
  add(c, M, d) {
    const S = SEATS[c.type]; if (!S || !c.line || d > 130) return; const n = c.nOn ?? 0; if (!n) return; const all = S.x.length * S.z.length, sit = Math.min(n, all); if (!c.seats || c.seats.length !== all) { c.seats = Array.from({ length: all }, (_, i) => i).sort((a, b) => r(c.id, a) - r(c.id, b)); }
    // (the conductor, in khaki, near the front door)
    for (let i = S.crew === false ? 0 : -1; i < sit; i++) { const k = i < 0 ? 999 : c.seats[i], x = i < 0 ? 0.15 : S.x[k % S.x.length], z = i < 0 ? S.z[S.z.length - 1] - 0.3 : S.z[Math.floor(k / S.x.length)]; this._one(c, M, k, x, i < 0 ? S.floor + 0.88 : S.y, z, i < 0); }
    if (d < 70) for (let i = 0; i < Math.min(12, n - all); i++) { const z = S.stand[0] + (S.stand[1] - S.stand[0]) * ((i + r(c.id, 300 + i) * 0.6) / 12); this._one(c, M, 400 + i, (i & 1 ? 0.13 : -0.13), S.floor + 0.88, z, false, r(c.id, 500 + i) < 0.5 ? 1.4 : -1.4); }
  }
  _one(c, M, k, x, y, z, khaki, yaw = 0) {
    const s = Math.imul(c.id + 7, 7919) ^ (k * 131), f = !khaki && r(s, 1) < 0.45, old = r(s, 2) < 0.2, sc = (f ? 0.94 : 1) * (0.95 + r(s, 3) * 0.1), scarf = f && r(s, 4) < 0.25; _p.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(0, yaw + (r(s, 5) - 0.5) * 0.5, 0)), _s.setScalar(sc)); _m.multiplyMatrices(M, _p);
    this._put(khaki || yaw ? 'upright' : 'cloth', khaki ? KHAKI : CLOTH[Math.floor(r(s, 6) * CLOTH.length)]); this._put('skin', SKIN[Math.floor(r(s, 7) * SKIN.length)]); this._put(f ? 'long' : 'hair', scarf ? SCARF[Math.floor(r(s, 8) * SCARF.length)] : old ? 0x9a958e : HAIR[Math.floor(r(s, 9) * HAIR.length)]);
  }
  _put(k, hex) { const i = this.n[k]; if (i >= this.cap) return; const m = this.M[k]; m.setMatrixAt(i, _m); m.setColorAt(i, _c.set(hex)); this.n[k] = i + 1; }
  end() { for (const k in this.n) { const m = this.M[k]; m.count = this.n[k]; m.visible = m.count > 0; if (m.visible) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } } }
}
