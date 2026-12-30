// What you put on and what you carry (world/Loot.js): a necklace lies on the chest it's on, a watch goes round the cuff, spectacles before the eyes, a helmet over the hair, shoes in
// place of your own, a shirt of the cloth you bought; all of it moves with the body, each point going where the cloth or skin under it goes. Anything else is held in the hands.
import * as THREE from 'three';
import { Make, ware, bare } from '../world/Wares.js';
import { loft } from '../world/WaresShop.js';

const clean = (n) => n.replace(/^mixamorig\d*[:_]?/i, '').replace(/_\d+$/, ''), _i = new THREE.Matrix4(), _v = new THREE.Vector3(), SKIN = '#9b7057';
// where each goes on
export const SLOT = { kasumala: 'neck', palakka: 'neck', mullamottu: 'neck', chain: 'neck', pearls: 'neck', watch: 'left', bangles: 'right', glassb: 'right', rings: 'ring', jhumka: 'ears', belt: 'waist', specs: 'eyes', helmet: 'head', sneaker: 'feet', leather: 'feet', chappal: 'feet', ladies: 'feet', shirt: 'body' };
// how close one looks at it: how high, and from how far
const LOOK = { neck: [1.42, 1.25], left: [1.15, 1.35], right: [1.15, 1.35], ring: [1.15, 1.2], ears: [1.6, 0.95], waist: [1.05, 1.5], eyes: [1.62, 0.95], head: [1.6, 1.2], feet: [0.35, 1.6], body: [1.25, 1.9], hands: [1.3, 1.5] };
let _lit = null; const lit = () => (_lit ||= [new THREE.MeshStandardMaterial({ name: 'worn', vertexColors: true, roughness: 0.72, metalness: 0, side: THREE.DoubleSide }), new THREE.MeshStandardMaterial({ name: 'worn shine', vertexColors: true, roughness: 0.26, metalness: 0.45, side: THREE.DoubleSide })]);

export class Wear {
  constructor(game) { this.game = game; this.on = {}; this.held = null; }
  get human() { return this.game.onFoot?.human || null; }
  slot(name) { return SLOT[name] || 'hands'; }
  view(name) { return LOOK[this.slot(name)]; }

  // the body as it was bound: its meshes, where each bone was (x left, y up, z ahead)
  _body() {
    const h = this.human; if (!h) return null; if (this.b?.h === h) return this.b; const M = {}, hair = []; h.root.traverse((o) => { if (!o.isSkinnedMesh) return; const n = o.material?.name || ''; if (/_look_/.test(n)) M.look = o; else if (/_shoes_/.test(n)) M.shoes = o; else if (/_hair_/.test(n)) hair.push(o); else if (n === 'Body') M.skin = o; else if (n === 'Head') M.head = o; });
    if (!M.look || !M.head) return null; const S = M.look.skeleton, at = {}, ix = {}; S.bones.forEach((q, i) => { const n = clean(q.name); at[n] = new THREE.Vector3().setFromMatrixPosition(_i.copy(S.boneInverses[i]).invert()); ix[n] = i; });
    // (each mesh was bound in its own measure, some in centimetres: all of them in the clothes' one, by the bone most of it hangs on)
    const memo = new Map(), pts = (o) => { let out = memo.get(o); if (out) return out; const P = o.geometry.attributes.position, T = o.skeleton, X = new THREE.Matrix4(); if (T !== S) { const n = o === M.head || hair.includes(o) ? 'Head' : o === M.shoes ? 'LeftFoot' : 'Spine2', j = T.bones.findIndex((q) => clean(q.name) === n); if (j >= 0 && ix[n] !== undefined) X.copy(S.boneInverses[ix[n]]).invert().multiply(T.boneInverses[j]); } X.multiply(o.bindMatrix); out = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) _v.fromBufferAttribute(P, i).applyMatrix4(X).toArray(out, i * 3); memo.set(o, out); return out; };
    const eyeY = (at.LeftEye || at.Head).y; const top = hair.filter((o) => { const p = pts(o); let y = 0; for (let i = 1; i < p.length; i += 3) y += p[i]; return y / (p.length / 3) > eyeY; }); return (this.b = { h, M, hair, top, S, at, ix, pts });
  }
  // how far forward the body comes at (x, y): a small map of it, read between its points
  _front(meshes, x0, x1, y0, y1, n = 22) {
    // (its triangles laid flat on the map, the nearest to the front kept)
    const B = this.b, Z = new Float32Array((n + 1) * (n + 1)).fill(-9), sx = n / (x1 - x0), sy = n / (y1 - y0); for (const o of meshes) { const P = B.pts(o), I = o.geometry.index?.array, N = I ? I.length : P.length / 3; for (let t = 0; t < N; t += 3) { const a = (I ? I[t] : t) * 3, b = (I ? I[t + 1] : t + 1) * 3, c = (I ? I[t + 2] : t + 2) * 3, ax = (P[a] - x0) * sx, ay = (P[a + 1] - y0) * sy, bx = (P[b] - x0) * sx, by = (P[b + 1] - y0) * sy, cx = (P[c] - x0) * sx, cy = (P[c + 1] - y0) * sy, i0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx))), i1 = Math.min(n, Math.floor(Math.max(ax, bx, cx))), j0 = Math.max(0, Math.ceil(Math.min(ay, by, cy))), j1 = Math.min(n, Math.floor(Math.max(ay, by, cy))); if (i1 < i0 || j1 < j0) continue; const D = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(D) < 1e-9) continue; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const u = ((i - ax) * (cy - ay) - (cx - ax) * (j - ay)) / D, v = ((bx - ax) * (j - ay) - (i - ax) * (by - ay)) / D; if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue; const z = P[a + 2] + u * (P[b + 2] - P[a + 2]) + v * (P[c + 2] - P[a + 2]), k = j * (n + 1) + i; if (z > Z[k]) Z[k] = z; } } }
    let last = 0; for (const z of Z) if (z > -9) last = Math.max(last, z); for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const k = j * (n + 1) + i; if (Z[k] > -9) last = Z[k]; else Z[k] = last; }
    return (x, y) => { const u = Math.min(n - 1e-3, Math.max(0, (x - x0) / (x1 - x0) * n)), v = Math.min(n - 1e-3, Math.max(0, (y - y0) / (y1 - y0) * n)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, q = (i2, j2) => Z[j2 * (n + 1) + i2]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; };
  }
  // a shape put on: each point moved by `to`, and going along with the nearest point of `like` (or with one bone)
  _put(w, to, like, bone) {
    const B = this.b, out = []; let near = null; if (like) { near = B.pts(like); }
    for (const [k, m] of [['matte', lit()[0]], ['shine', lit()[1]]]) {
      if (!w[k]) continue; const g = w[k].clone(), P = g.attributes.position, n = P.count, I = new Uint16Array(n * 4), W = new Float32Array(n * 4); for (let i = 0; i < n; i++) { _v.fromBufferAttribute(P, i); to(_v); P.setXYZ(i, _v.x, _v.y, _v.z); }
      if (near) { const si = like.geometry.attributes.skinIndex, sw = like.geometry.attributes.skinWeight; g.computeBoundingBox(); const b = g.boundingBox.clone().expandByScalar(0.06), L = []; for (let i = 0; i < near.length; i += 3) if (near[i] > b.min.x && near[i] < b.max.x && near[i + 1] > b.min.y && near[i + 1] < b.max.y && near[i + 2] > b.min.z && near[i + 2] < b.max.z) L.push(i / 3); const thin = Math.ceil(L.length / 420); if (thin > 1) for (let i = 0, j = 0; ; i += thin) { if (i >= L.length) { L.length = j; break; } L[j++] = L[i]; } const re = like.skeleton === B.S ? null : like.skeleton.bones.map((q) => B.ix[clean(q.name)] ?? 0); let px = 9, py = 9, pz = 9, pick = 0;
        for (let i = 0; i < n; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (Math.abs(x - px) + Math.abs(y - py) + Math.abs(z - pz) > 0.004) { let d = 1e9; for (const q of L) { const e = (near[q * 3] - x) ** 2 + (near[q * 3 + 1] - y) ** 2 + (near[q * 3 + 2] - z) ** 2; if (e < d) { d = e; pick = q; } } px = x; py = y; pz = z; } for (let e = 0; e < 4; e++) { const s = si.getComponent(pick, e); I[i * 4 + e] = re ? re[s] : s; W[i * 4 + e] = sw.getComponent(pick, e); } } } else { const q = B.ix[bone] ?? 0; for (let i = 0; i < n; i++) { I[i * 4] = q; W[i * 4] = 1; } }
      g.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); g.computeVertexNormals(); out.push(this._mesh(g, m));
    }
    return out;
  }
  _mesh(g, m) { const B = this.b, L = B.M.look, o = new THREE.SkinnedMesh(g, m); o.name = 'worn'; o.frustumCulled = false; o.castShadow = L.castShadow; o.layers.mask = L.layers.mask; o.renderOrder = L.renderOrder; L.parent.add(o); o.bind(B.S, new THREE.Matrix4()); return o; }

  // put on (or take in the hands); false if there's nobody to put it on yet
  put(name, v = 0) {
    const s = this.slot(name); this.off(s); if (s === 'hands') { this.held = { name, v }; return this._take(); } const B = this._body(); if (!B) return false; let L = [], hide = []; const A = B.at, M = B.M;
    if (s === 'neck') { const w = bare(name, v), k = 1.5, y0 = A.Neck.y + 0.035, at = (y) => y0 + (y - 0.176) * k, f = this._front([M.look, M.skin].filter(Boolean), -0.12, 0.12, at(0.03), at(0.2)), own = this._bust(); L = this._put(w, (p) => { const z = p.z - own(p.x, p.y); p.x *= k; p.y = at(p.y); p.z = f(p.x, p.y) + 0.003 + z * k; }, M.look); }
    else if (s === 'waist') { const w = bare(name, v), y0 = A.Hips.y + 0.12, f = this._front([M.look], -0.2, 0.2, y0 - 0.05, y0 + 0.05); L = this._put(w, (p) => { const z = p.z; p.x *= 1.15; p.y += y0; p.z = f(p.x, p.y) + 0.004 + z; }, M.look); }
    else if (s === 'left' || s === 'right') {
      // round the wrist, along the arm as it is; a watch with its face on the back of the hand
      const g = s === 'left' ? 1 : -1, side = g > 0 ? 'Left' : 'Right', H = A[side + 'Hand'], F = this._along(A[side + 'ForeArm'], H, g, A[side + 'HandIndex1'], A[side + 'HandPinky1'], H), P = B.pts(M.skin || M.look), Q = [], c0 = new THREE.Vector3(), d = new THREE.Vector3(); for (let i = 0; i < P.length; i += 3) { d.set(P[i], P[i + 1], P[i + 2]).sub(H); const u = d.dot(F.x); if (u < -0.075 || u > -0.01) continue; d.addScaledVector(F.x, -u); if (d.length() < 0.07) { Q.push(d.clone()); c0.add(d); } }
      let r = 0.03; if (Q.length) { c0.divideScalar(Q.length); r = Q.reduce((n, q) => n + q.distanceTo(c0), 0) / Q.length * 1.08; } const watch = name === 'watch', R0 = watch ? 0.0225 : 0.0288, c = watch ? 0.022 : name === 'bangles' ? 0.0315 : 0.0325, k = (r + (watch ? 0.002 : 0.007)) / R0; L = this._put(bare(name, v), (p) => { const u = -0.035 + p.x * (watch ? 1.25 : 0.9) - (watch ? 0 : 0.03), y = (p.y - c) * k, z = p.z * k; p.copy(H).add(c0).addScaledVector(F.x, u).addScaledVector(F.y, y).addScaledVector(F.z, z); }, null, side + 'ForeArm');
    }
    else if (s === 'ring') { const a = A.LeftHandRing1, b = A.LeftHandRing2, o = a.clone().lerp(b, 0.55), F = this._along(a, b, 1, A.LeftHandIndex1, A.LeftHandPinky1, A.LeftHand); L = this._put(bare('rings', v), (p) => { const x = p.x * 1.12, y = (p.y - 0.0095) * 1.12, z = p.z * 1.12; p.copy(o).addScaledVector(F.x, z).addScaledVector(F.y, y).addScaledVector(F.z, x); }, null, 'LeftHandRing1'); }
    else if (s === 'eyes') { const l = A.LeftEye, r = A.RightEye, m = l.clone().add(r).multiplyScalar(0.5), f = this._front([M.head], -0.09, 0.09, m.y - 0.04, m.y + 0.04), k = Math.abs(l.x - r.x) / 0.064, wide = this._half(M.head, m.y, m.z - 0.05), z0 = Math.max(f(0, m.y), f(0.032, m.y) + 0.012, f(-0.032, m.y) + 0.012); L = this._put(bare(name, v), (p) => { const back = Math.max(0, (0.05 - p.z) / 0.11), kx = k + ((wide - 0.003) / 0.066 - k) * Math.min(1, back * 4) * (Math.abs(p.x) > 0.05 ? 1 : 0); p.x = m.x + p.x * kx; p.y = m.y + (p.y - 0.029) * k; p.z = z0 + (p.z - 0.055) * (p.z < 0.045 ? 0.95 : k); }, null, 'Head'); }
    else if (s === 'head') { const e = A.LeftEye; let hx = 0, hy = 0; for (const o of [M.head]) { const P = B.pts(o); for (let i = 0; i < P.length; i += 3) if (P[i + 1] > e.y + 0.01) { hx = Math.max(hx, Math.abs(P[i])); hy = Math.max(hy, P[i + 1]); } } const k = Math.min(1.25, Math.max(1.12, (hx + 0.038) / 0.119)), y0 = hy + 0.018 - 0.257 * k, z0 = A.Head.z + 0.015; L = this._put(ware(name, v), (p) => { p.x *= k; p.y = y0 + p.y * k; p.z = z0 + p.z * k; }, null, 'Head'); hide = B.top; }
    else if (s === 'ears') { const e = A.LeftEye, z = e.z - 0.085, wide = this._half(M.head, e.y - 0.03, z); L = this._put(bare(name, v), (p) => { const g = Math.sign(p.x), x = p.x - g * 0.0165, d = p.z - 0.008; p.x = g * (wide + 0.004 + d * 0.9); p.y = e.y - 0.03 + (p.y - 0.077) * 0.95; p.z = z + x * 0.95; }, null, 'Head'); }
    else if (s === 'feet') { L = this._shoes(name, v); hide = [M.shoes]; }
    else if (s === 'body') { const q = this._shirt(v); if (!q) return false; L = q; }
    for (const o of hide) if (o) o.visible = false; this.on[s] = { name, v, L, hide }; return true;
  }
  // along a limb from a to b: x that way, y out of the back of the hand (by the first joints of the first and the little finger, and the wrist), z toward the thumb (g: 1 left, -1 right)
  _along(a, b, g, i, l, w) { const x = b.clone().sub(a).normalize(), y = i && l ? i.clone().sub(w).cross(l.clone().sub(w)).multiplyScalar(g) : new THREE.Vector3(0, 1, 0); y.addScaledVector(x, -y.dot(x)).normalize(); return { x, y, z: new THREE.Vector3().crossVectors(x, y).multiplyScalar(g) }; }
  // (the velvet bust the necklaces were made on)
  _bust() { const T = [[0.078, 0], [0.09, 0.02], [0.094, 0.07], [0.086, 0.115], [0.06, 0.15], [0.037, 0.178], [0.033, 0.215], [0.036, 0.23]]; return (x, y) => { let r = 0.034; for (let i = 1; i < T.length; i++) if (y <= T[i][1]) { const [a, b] = T[i - 1], [c, d] = T[i]; r = a + (c - a) * (y - b) / (d - b); break; } return 0.55 * Math.sqrt(Math.max(0, r * r - x * x)) + 0.0025; }; }
  // half the width of the head at a height, by the temples
  _half(o, y, z) { const P = this.b.pts(o); let w = 0; for (let i = 0; i < P.length; i += 3) if (Math.abs(P[i + 1] - y) < 0.014 && Math.abs(P[i + 2] - z) < 0.02) w = Math.max(w, Math.abs(P[i])); return w || 0.075; }
  _shoes(name, v) {
    const B = this.b, P = B.pts(B.M.shoes), S = {}; for (const g of [1, -1]) { const b = { x0: 9, x1: -9, z0: 9, z1: -9, y0: 9 }; for (let i = 0; i < P.length; i += 3) if (P[i] * g > 0) { b.x0 = Math.min(b.x0, P[i]); b.x1 = Math.max(b.x1, P[i]); b.z0 = Math.min(b.z0, P[i + 2]); b.z1 = Math.max(b.z1, P[i + 2]); b.y0 = Math.min(b.y0, P[i + 1]); } S[g] = b; }
    const open = name === 'chappal' || name === 'ladies', L0 = 0.256, to = (p) => { const g = p.x > 0 ? 1 : -1, b = S[g], k = (b.z1 - b.z0) / L0 * (open ? 0.96 : 1.0); p.x = (b.x0 + b.x1) / 2 + (p.x - g * 0.055) * k * 1.08; p.z = (b.z0 + b.z1) / 2 + p.z * k; p.y = b.y0 + p.y * k * 1.06; }; const L = this._put(ware(name, v), to, B.M.shoes);
    // (and in an open one, the foot itself, up under the trousers)
    const m = new Make(), h = name === 'ladies' ? 0.05 : 0.02, tip = name === 'ladies' ? 0.014 : 0.02, F = (z) => (name === 'ladies' ? tip + (h - tip) * Math.min(1, Math.max(0, (0.06 - z) / 0.13)) : 0.02); for (const g of [1, -1]) { const x = g * 0.055; if (open) { m.add(loft([[-0.108, x, F(-0.108), F(-0.108) + 0.04, 0.014], [-0.098, x, F(-0.098), F(-0.098) + 0.075, 0.023], [-0.05, x, F(-0.05), F(-0.05) + 0.085, 0.025], [0, x, F(0), F(0) + 0.05, 0.026], [0.05, x, F(0.05), F(0.05) + 0.027, 0.029], [0.08, x, F(0.08), F(0.08) + 0.019, 0.028], [0.096, x, F(0.096), F(0.096) + 0.013, 0.02]], 14), SKIN); for (let t = 0; t < 5; t++) m.ball(0.0078 - t * 0.0008, x + g * (-0.02 + t * 0.0105), F(0.1) + 0.007, 0.096 - t * 0.006 - (t ? 0 : -0.004), SKIN, false, 1, 0.85, 1.5); } m.add(new THREE.CylinderGeometry(0.027, 0.025, 0.09, 14).translate(x, F(-0.07) + 0.1, -0.07), open ? SKIN : '#2a2c30'); } L.push(...this._put(m.done(), to, B.M.shoes)); return L;
  }
  // a shirt: cut as the one you came in (its folds, its buttons, its rolled-up sleeves), of the cloth you bought. The picture of your clothes is painted anew: the shirt's is its left half
  _shirt(v) {
    const m = this.b.M.look.material, was = m.map, img = was?.image; if (!img) return null; const col = new THREE.Color(['#f4f4f2', '#a8c4e4', '#2a3a5a', '#e4d0b0', '#8a2a34', '#4a6a4a', '#e8e0f0'][v % 7]), c = document.createElement('canvas'), w = c.width = img.width, h = c.height = img.height, x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0);
    // (plain cloth; what's pale and grey in his own is a button)
    const D = x.getImageData(0, 0, w >> 1, h), d = D.data, [r, g, b] = [col.r, col.g, col.b].map((q) => 255 * THREE.MathUtils.clamp(q <= 0.0031308 ? q * 12.92 : 1.055 * q ** (1 / 2.4) - 0.055, 0, 1) * 0.94); for (let i = 0; i < d.length; i += 4) { const a = Math.max(d[i], d[i + 1], d[i + 2]), e = Math.min(d[i], d[i + 1], d[i + 2]); if (e > 105 && a - e < 60) continue; d[i] = r; d[i + 1] = g; d[i + 2] = b; } x.putImageData(D, 0, 0);
    const t = new THREE.CanvasTexture(c); t.colorSpace = was.colorSpace; t.flipY = was.flipY; t.wrapS = was.wrapS; t.wrapT = was.wrapT; t.anisotropy = was.anisotropy; m.map = t; const out = []; out.keep = { dispose: () => { if (m.map === t) m.map = was; t.dispose(); } }; return out;
  }
  // in the hands: as it is, before the chest
  _take() {
    const h = this.human, H = this.held; if (!h || !H) return false; const w = ware(H.name, H.v), g = new THREE.Group(), box = new THREE.Box3(); for (const [k, m] of [['matte', lit()[0]], ['shine', lit()[1]]]) if (w[k]) { const o = new THREE.Mesh(w[k], m); o.castShadow = true; o.frustumCulled = false; g.add(o); w[k].computeBoundingBox(); box.union(w[k].boundingBox); }
    const L = h.root, src = this._body()?.M.look; g.traverse((o) => { o.layers.mask = (src || L).layers.mask; if (src) o.renderOrder = src.renderOrder; }); const s = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3()); h.group.add(g); h.carry = { mesh: g, w: s.x, h: s.y, d: s.z, cx: c.x, cy: c.y, cz: c.z, how: H.name === 'umbrella' ? 'cane' : H.name === 'bat' ? 'bat' : s.x < 0.17 && s.y < 0.27 ? 'one' : 'two' }; return true;
  }
  off(s) {
    if (s === 'hands') { const h = this.human; if (h?.carry) { h.carry.mesh.removeFromParent(); h.carry = null; } this.held = null; return; } const q = this.on[s]; if (!q) return; for (const o of q.L) { o.removeFromParent(); o.geometry.dispose(); } q.L.keep?.dispose?.(); for (const o of q.hide) if (o) o.visible = true; delete this.on[s];
  }
  has(name, v) { const s = this.slot(name), q = s === 'hands' ? this.held : this.on[s]; return !!q && q.name === name && q.v === v; }
  drop(name, v) { if (this.has(name, v)) this.off(this.slot(name)); }
}
