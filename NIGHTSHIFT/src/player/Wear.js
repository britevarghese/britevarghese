// What you put on and what you carry (world/Loot.js): a necklace lies on the chest it's on, a watch goes round the cuff, spectacles before the eyes, a helmet over the hair, shoes in
// place of your own, a shirt cut to your figure; all of it moves with the body, each point going where the cloth or skin under it goes. Anything else is held in the hands.
import * as THREE from 'three';
import { Make, ware, bare } from '../world/Wares.js';
import { loft } from '../world/WaresShop.js';

const clean = (n) => n.replace(/^mixamorig\d*[:_]?/i, '').replace(/_\d+$/, ''), _i = new THREE.Matrix4(), _v = new THREE.Vector3(), SKIN = '#6e4936';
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
    else if (s === 'left' || s === 'right') { const g = s === 'left' ? 1 : -1, H = A[g > 0 ? 'LeftHand' : 'RightHand'], x0 = Math.abs(H.x) - 0.035; let cy = 0, cz = 0, n = 0, r = 0; const P = B.pts(M.look), Q = []; for (let i = 0; i < P.length; i += 3) if (P[i] * g > x0 - 0.035 && P[i] * g < x0 + 0.03) { cy += P[i + 1]; cz += P[i + 2]; n++; Q.push(P[i + 1], P[i + 2]); } if (n) { cy /= n; cz /= n; for (let i = 0; i < Q.length; i += 2) r += Math.hypot(Q[i] - cy, Q[i + 1] - cz); r *= 2.16 / Q.length; } else { cy = H.y; cz = H.z; r = 0.03; } const R0 = name === 'watch' ? 0.0225 : 0.0288, c = name === 'watch' ? 0.022 : name === 'bangles' ? 0.0315 : 0.0325, k = (r + 0.002) / R0; L = this._put(bare(name, v), (p) => { p.x = g * (x0 + p.x * (name === 'watch' ? 1.25 : 0.9) - (name === 'watch' ? 0 : 0.03)); p.y = cy + (p.y - c) * k; p.z = cz + p.z * k; }, null, g > 0 ? 'LeftForeArm' : 'RightForeArm'); }
    else if (s === 'ring') { const a = A.LeftHandRing1, b = A.LeftHandRing2, x = a.x + (b.x - a.x) * 0.55, y = a.y + (b.y - a.y) * 0.55, z = a.z + (b.z - a.z) * 0.55; L = this._put(bare('rings', v), (p) => { const q = p.z; p.y = y + (p.y - 0.0095) * 1.12; p.z = z + p.x * 1.12; p.x = x + q * 1.12; }, null, 'LeftHandRing1'); }
    else if (s === 'eyes') { const l = A.LeftEye, r = A.RightEye, m = l.clone().add(r).multiplyScalar(0.5), f = this._front([M.head], -0.09, 0.09, m.y - 0.04, m.y + 0.04), k = Math.abs(l.x - r.x) / 0.064, wide = this._half(M.head, m.y, m.z - 0.05), z0 = Math.max(f(0, m.y), f(0.032, m.y) + 0.012, f(-0.032, m.y) + 0.012); L = this._put(bare(name, v), (p) => { const back = Math.max(0, (0.05 - p.z) / 0.11), kx = k + ((wide - 0.003) / 0.066 - k) * Math.min(1, back * 4) * (Math.abs(p.x) > 0.05 ? 1 : 0); p.x = m.x + p.x * kx; p.y = m.y + (p.y - 0.029) * k; p.z = z0 + (p.z - 0.055) * (p.z < 0.045 ? 0.95 : k); }, null, 'Head'); }
    else if (s === 'head') { const e = A.LeftEye; let hx = 0, hy = 0; for (const o of [M.head]) { const P = B.pts(o); for (let i = 0; i < P.length; i += 3) if (P[i + 1] > e.y + 0.01) { hx = Math.max(hx, Math.abs(P[i])); hy = Math.max(hy, P[i + 1]); } } const k = Math.min(1.25, Math.max(1.12, (hx + 0.038) / 0.119)), y0 = hy + 0.018 - 0.257 * k, z0 = A.Head.z + 0.015; L = this._put(ware(name, v), (p) => { p.x *= k; p.y = y0 + p.y * k; p.z = z0 + p.z * k; }, null, 'Head'); hide = B.top; }
    else if (s === 'ears') { const e = A.LeftEye, z = e.z - 0.085, wide = this._half(M.head, e.y - 0.03, z); L = this._put(bare(name, v), (p) => { const g = Math.sign(p.x), x = p.x - g * 0.0165, d = p.z - 0.008; p.x = g * (wide + 0.004 + d * 0.9); p.y = e.y - 0.03 + (p.y - 0.077) * 0.95; p.z = z + x * 0.95; }, null, 'Head'); }
    else if (s === 'feet') { L = this._shoes(name, v); hide = [M.shoes]; }
    else if (s === 'body') { const q = this._shirt(v); if (!q) return false; L = q; hide = [M.look]; }
    for (const o of hide) if (o) o.visible = false; this.on[s] = { name, v, L, hide }; return true;
  }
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
  // a shirt, and trousers under it: made for somebody else, each point set where it would be on this body
  _shirt(v) {
    const lib = this.game.humans, B = this.b; if (!lib?.wardrobe) return null; const col = ['#f4f4f2', '#a8c4e4', '#2a3a5a', '#e4d0b0', '#8a2a34', '#4a6a4a', '#e8e0f0'][v % 7]; let o = null; try { o = lib.shirtFor?.(new THREE.Color(col).getHex()); } catch (e) { console.warn('[wear] ' + e.message); } if (!o) return null; const out = [];
    for (const src of o.meshes) {
      const S = src.skeleton, G = {}, N = S.bones.map((q) => clean(q.name)), own = N.map((n, i) => { let q = S.bones[i], k = n; while (B.ix[k] === undefined && q.parent) { q = q.parent; k = clean(q.name || ''); } return B.ix[k] !== undefined ? k : 'Hips'; }); N.forEach((n, i) => { G[n] = new THREE.Vector3().setFromMatrixPosition(_i.copy(S.boneInverses[i]).invert()); });
      const A = { ...B.at }, k = (A.Neck.y - A.Hips.y) / (G.Neck.y - G.Hips.y), P = src.geometry.attributes.position, si = src.geometry.attributes.skinIndex, sw = src.geometry.attributes.skinWeight, n = P.count, X = new Float32Array(n * 3), I = new Uint16Array(n * 4), W = new Float32Array(n * 4), top = src.name === 'Top', q = new THREE.Vector3(), fat = top ? 1.05 : 1.03;
      // (the sleeves by where this body's sleeves are, not by its joints: those sit higher in the shoulder, and it puffed up)
      if (top) { const mid = (T, f, x0, x1) => { let y = 0, z = 0, c = 0; for (let i = 0; i < T; i++) { f(i); if (_v.x > x0 && _v.x < x1) { y += _v.y; z += _v.z; c++; } } return c ? [y / c, z / c] : null; }, own2 = B.pts(B.M.look), a0 = A.LeftArm.x, a1 = A.LeftHand.x, g0 = G.LeftArm.x, g1 = G.LeftHand.x, me = mid(own2.length / 3, (i) => _v.fromArray(own2, i * 3), a0 + (a1 - a0) * 0.3, a0 + (a1 - a0) * 0.8), it = mid(n, (i) => _v.fromBufferAttribute(P, i).applyMatrix4(src.bindMatrix), g0 + (g1 - g0) * 0.3, g0 + (g1 - g0) * 0.8); if (me && it) for (const side of ['Left', 'Right']) for (const b of ['Shoulder', 'Arm', 'ForeArm', 'Hand']) { const nm = side + b, g = G[nm]; if (g && A[nm]) A[nm] = new THREE.Vector3(b === 'Shoulder' || b === 'Arm' ? A[nm].x * 0.9 : A[nm].x, me[0] + (g.y - it[0]) * k, me[1] + (g.z - it[1]) * k); } }
      for (let i = 0; i < n; i++) { _v.fromBufferAttribute(P, i).applyMatrix4(src.bindMatrix); let x = 0, y = 0, z = 0, sum = 0; for (let e = 0; e < 4; e++) { const w = sw.getComponent(i, e); if (!w) continue; const b = si.getComponent(i, e), t = own[b], g = G[t] || G[N[b]], a = A[t]; q.copy(_v).sub(g).multiplyScalar(k); const arm = /Arm|Hand/.test(t); if (arm) { q.y *= 1.02; q.z *= 1.02; } else { q.x *= fat; q.z *= fat; } x += w * (a.x + q.x); y += w * (a.y + q.y); z += w * (a.z + q.z); sum += w; I[i * 4 + e] = B.ix[t]; W[i * 4 + e] = w; } X[i * 3] = x / (sum || 1); X[i * 3 + 1] = y / (sum || 1); X[i * 3 + 2] = z / (sum || 1); }
      // (over the chest, not under its skin)
      if (top && B.M.skin) { const y0 = A.Spine2.y - 0.05, y1 = A.Neck.y + 0.02, f = this._front([B.M.skin], -0.13, 0.13, y0, y1, 26); for (let i = 0; i < n; i++) { const x = X[i * 3], y = X[i * 3 + 1], z = X[i * 3 + 2]; if (Math.abs(x) < 0.12 && y > y0 && y < y1 && z > -0.01) { const u = f(x, y) + 0.007; if (z < u && z > u - 0.06) X[i * 3 + 2] = u; } } }
      // (its shoulders no higher than those of the clothes you came in, and bending as they do: each point goes by the four nearest of theirs)
      if (top) {
        const L = B.M.look, N0 = B.pts(L), si2 = L.geometry.attributes.skinIndex, sw2 = L.geometry.attributes.skinWeight, up = [], hip = A.Hips.y - 0.03; let yS = 0; for (let i = 0; i < N0.length; i += 3) if (Math.abs(Math.abs(N0[i]) - 0.27) < 0.03) yS = Math.max(yS, N0[i + 1]); for (let i = 0; i < N0.length; i += 3) if (N0[i + 1] > hip && !(Math.abs(N0[i]) < 0.17 && N0[i + 1] > yS + 0.012)) up.push(i / 3);   // (not its hood)
        const top2 = (x) => yS + 0.052 * Math.max(0, Math.min(1, (0.25 - Math.abs(x)) / 0.17)), w = new Map(), K = 6, b = new Int32Array(K), e = new Float64Array(K);
        for (let i = 0; i < n; i++) {
          const x = X[i * 3], z = X[i * 3 + 2]; if (Math.abs(x) > 0.08) X[i * 3 + 1] = Math.min(X[i * 3 + 1], top2(x)); const y = X[i * 3 + 1]; b.fill(-1); e.fill(9);
          for (const q of up) { const d = (N0[q * 3] - x) ** 2 + (N0[q * 3 + 1] - y) ** 2 + (N0[q * 3 + 2] - z) ** 2; if (d >= e[K - 1]) continue; let j = K - 1; while (j && e[j - 1] > d) { e[j] = e[j - 1]; b[j] = b[j - 1]; j--; } e[j] = d; b[j] = q; }
          w.clear(); for (let j = 0; j < K; j++) { if (b[j] < 0) continue; const f = 1 / (e[j] + 2.5e-4); for (let k2 = 0; k2 < 4; k2++) { const u = sw2.getComponent(b[j], k2) * f; if (u) { const id = si2.getComponent(b[j], k2); w.set(id, (w.get(id) || 0) + u); } } } const R = [...w].sort((c, d) => d[1] - c[1]).slice(0, 4), t = R.reduce((c, d) => c + d[1], 0) || 1; for (let j = 0; j < 4; j++) { I[i * 4 + j] = R[j]?.[0] ?? 0; W[i * 4 + j] = (R[j]?.[1] ?? 0) / t; }
        }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(X, 3)); if (src.geometry.attributes.uv) g.setAttribute('uv', src.geometry.attributes.uv.clone()); g.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); if (src.geometry.index) g.setIndex(src.geometry.index.clone()); g.computeVertexNormals(); out.push(this._mesh(g, src.material));
    }
    out.keep = o; return out;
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
