// What boats are put together from: skins drawn through a hull's sections, tubes, boxes, sheets, each in a colour, all of it one piece in the end. (z to the bow, x to its left as one looks ahead - as the cars have it -, y up from the water it floats in)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);

export class Kit {
  constructor() { this.L = []; }
  put(g, hex, shade = 1) { if (g.index) g = g.toNonIndexed(); if (!g.attributes.normal) g.computeVertexNormals(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k); const c = new THREE.Color(hex).multiplyScalar(shade), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); this.L.push(g); return this; }
  // rows of points, each as many: a skin through them, rounded over
  skin(R, hex, flip = false) { const w = R[0].length, p = [], x = []; for (const r of R) for (const q of r) p.push(...q); for (let i = 1; i < R.length; i++) for (let k = 1; k < w; k++) { const a = (i - 1) * w + k - 1, b = a + 1, c = i * w + k - 1, d = c + 1; if (flip) x.push(a, b, c, b, d, c); else x.push(a, c, b, b, c, d); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(x); g.computeVertexNormals(); return this.put(g, hex); }
  // the same on both sides of it
  both(R, hex) { this.skin(R, hex); return this.skin(R.map((r) => r.map(([x, y, z]) => [-x, y, z])), hex, true); }
  face(P, hex) { const v = []; for (let i = 1; i < P.length - 1; i++) v.push(...P[0], ...P[i], ...P[i + 1]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return this.put(g, hex); }
  box(w, h, d, x, y, z, hex, rx = 0, ry = 0, rz = 0) { return this.put(new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z), hex); }
  // with its edges taken off: cushions, cowlings, cabins
  soft(w, h, d, x, y, z, hex, r = 0.05, rx = 0, seg = 2) { const g = new THREE.BoxGeometry(w, h, d, seg * 2, seg * 2, seg * 2), P = g.attributes.position, hw = w / 2 - r, hh = h / 2 - r, hd = d / 2 - r; for (let i = 0; i < P.count; i++) { const px = P.getX(i), py = P.getY(i), pz = P.getZ(i), cx = Math.max(-hw, Math.min(hw, px)), cy = Math.max(-hh, Math.min(hh, py)), cz = Math.max(-hd, Math.min(hd, pz)), dx = px - cx, dy = py - cy, dz = pz - cz, l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1, on = l > 1e-6; P.setXYZ(i, cx + (on ? dx / l * r : 0), cy + (on ? dy / l * r : 0), cz + (on ? dz / l * r : 0)); } g.computeVertexNormals(); return this.put(g.rotateX(rx).translate(x, y, z), hex); }
  tube(a, b, r, hex, seg = 6, r2 = r) { _a.set(...a); _b.set(...b).sub(_a); const l = _b.length(); _q.setFromUnitVectors(UP, _b.normalize()); return this.put(new THREE.CylinderGeometry(r2, r, l, seg, 1).translate(0, l / 2, 0).applyQuaternion(_q).translate(...a), hex); }
  pipe(P, r, hex, seg = 6) { for (let i = 1; i < P.length; i++) this.tube(P[i - 1], P[i], r, hex, seg); return this; }
  ring(R, r, x, y, z, hex, rx = 0, ry = 0, seg = 16) { return this.put(new THREE.TorusGeometry(R, r, 6, seg).rotateX(rx).rotateY(ry).translate(x, y, z), hex); }
  ball(r, x, y, z, hex, sx = 1, sy = 1, sz = 1) { return this.put(new THREE.SphereGeometry(r, 10, 7).scale(sx, sy, sz).translate(x, y, z), hex); }
  done() { return this.L.length ? mergeGeometries(this.L) : null; }
}

// a hull's sections, [z, ...], made as many as one likes with a smooth line through them
export function fair(S, n) {
  const cr = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))), out = [], m = S.length - 1; for (let i = 0; i <= n; i++) { const u = i / n * m, k = Math.min(m - 1, Math.floor(u)), t = u - k; out.push(S[k].map((_, j) => cr(S[Math.max(0, k - 1)][j], S[k][j], S[k + 1][j], S[Math.min(m, k + 2)][j], t))); } return out;
}

let _M = null;
// (the paint: one for all of them, colours by the point; and their glass, and lamps that are lit at night)
export function boatMaterials() {
  if (_M) return _M; const paint = new THREE.MeshStandardMaterial({ name: 'boatPaint', vertexColors: true, roughness: 0.38, metalness: 0.06, side: THREE.DoubleSide }), glass = new THREE.MeshStandardMaterial({ name: 'boatGlass', color: 0x6f8a90, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false }), lamp = new THREE.MeshStandardMaterial({ name: 'boatLamp', vertexColors: true, color: 0x888888, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.4 });
  lamp.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= vColor.rgb;'); }; lamp.customProgramCacheKey = () => 'boatLamp1'; return (_M = { paint, glass, lamp });
}
