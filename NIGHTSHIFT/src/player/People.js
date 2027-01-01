// Everyone is someone. The crowd used to be a dozen character models handed out again and again, so the same man stood
// at every tea stall. Here a person is put together from parts - a head, hair, a shirt, trousers or a mundu, a saree -
// taken from the character models, on one of a few skeletons, and then made their own: the shape of the face (nose, jaw,
// cheeks, chin, brow), skin, eyebrows, moustache or beard, hair and how grey it is, height and build, the colour and
// pattern of the clothes. All of it comes from the person's seed, so the same person looks the same whenever they're
// seen, and Census (below) never hands out someone too like anybody else about.
//
// Parts are brought into one space per skeleton (metres, standing), so a person needs one skeleton for the whole body
// (the models had one per piece: nine to update and send to the GPU for every character).
import * as THREE from 'three';
import { rng, clamp } from '../core/util.js';
import { REF, canvas, mixHex, lin, smooth, make } from './PeoplePaint.js';
import { swayBones, skirtWeights, palluWeights, plaitWeights, hairWeights } from './Sway.js';
import { FOLKS, giveFolk, unFolk, genesOf, stout } from './Folk.js';

const clean = (n) => n.replace(/^mixamorig\d*[:_]?/i, '').replace(/_\d+$/, '');
const pick = (R, L) => L[Math.min(L.length - 1, Math.floor(R() * L.length))];

// ------------------------------------------------------------------------------------------------- skeletons and parts
// host: the model whose skeleton (and standing pose) the parts hang on. `kin`: models bound to the same skeleton in the
// same pose (their parts go on as they are); parts of any other are fitted by the head
// (photo: heads whose faces are photographs, with their own hair, brows and beard on them. Kerala's people: tools/
// import-people.mjs. The painted ones, man0 and girl0, are Port Halvern's)
const RIGS = {
  man: { sex: 'm', host: 'nx_green', kin: [], head: 'AvatarHead', fit: 'eyes', photo: true },
  girl: { sex: 'f', host: 'kl_modern', kin: [], head: 'AvatarHead', fit: 'eyes', photo: true },
  woman: { sex: 'f', host: 'kl_saree', kin: [], head: 'AvatarHead', fit: 'eyes' },
  man0: { sex: 'm', host: 'alex', kin: ['alex', 'arnold', 'jake', 'kenzie', 'kl_elder'], head: 'Wolf3D_Skin' },
  girl0: { sex: 'f', host: 'songbird', kin: ['songbird', 'lucy'], head: 'Wolf3D_Skin' },
};
// what there is to put on each skeleton: [model, piece of it]
const HEADS = {
  man: ['nx_green', 'nx_casual', 'nx_tee', 'nx_pattern', 'nx_stout', 'nx_dj', 'nx_hoodie', 'nx_suit', 'nx_party'],
  girl: ['kl_modern', 'kl_office', 'kl_saree'],
  woman: ['kl_saree', 'kl_modern', 'kl_office', 'kl_saree_pink'],
  man0: ['alex', 'arnold', 'jake', 'kenzie', 'kl_elder', 'pmariano', 'emilius'], girl0: ['songbird', 'lucy'],
};
const HAIR = {
  man: [], girl: ['kl_modern', 'kl_office', 'kl_saree'],
  woman: ['kl_saree', 'kl_modern', 'kl_office', 'kl_saree_pink'],
  man0: ['jake', 'kenzie', 'pmariano', 'arnold', 'alex', 'emilius', 'kl_elder', 'crop', 'bald'], girl0: ['songbird', 'lucy'],
};
// what grows on each of the photographed faces, and the colour of its cheeks and its arms (what a tone is measured against)
const FACES = {
  nx_green: ['full', [194, 130, 100], [201, 133, 101]], nx_casual: ['short', [198, 154, 126], [198, 150, 119]], nx_tee: ['stubble', [181, 122, 95], [187, 124, 92]],
  nx_pattern: ['short', [193, 130, 99], [201, 133, 101]], nx_stout: ['none', [212, 157, 123], [215, 159, 122]], nx_dj: ['stubble', [175, 118, 85], [181, 119, 84]],
  nx_hoodie: ['full', [198, 140, 109], [208, 147, 112]], nx_suit: ['none', [189, 117, 81], [186, 113, 74]], nx_party: ['goatee', [228, 148, 115], [234, 152, 114]], nx_shades: ['short', [204, 139, 89], [204, 139, 89]],
  kl_modern: ['none', [227, 168, 129], [223, 157, 120]], kl_office: ['none', [202, 144, 116], [189, 127, 101]], kl_saree: ['none', [215, 157, 126], [202, 138, 105]],
};
// Clothes: a top (the model it's from, its cloth picture; `cut`: the sleeves cut short above the elbow; `hem`: how far it
// hangs, m above the ground; ppc: how many points of its picture, at 512, to a centimetre of cloth) and what's worn below: trousers from a
// model, or cloth wrapped round the legs from the waist down to a height (a mundu, a lungi, folded up to the knee or not; the skirt of a
// kurta is a wrap over leggings)
const TOPS = {
  man: { shirt: { from: 'nx_party', cloth: 'cloth_nx_formal', body: 'nx_party', ppc: 2.7 }, half: { from: 'nx_green', cloth: 'cloth_nx_polo', body: 'nx_green', ppc: 4.2 }, plain: { from: 'nx_party', cloth: 'cloth_nx_formal', body: 'nx_party', ppc: 2.7, long: 0.47 }, tee: { from: 'nx_shades', cloth: 'cloth_nx_tee', body: 'nx_shades', ppc: 3.7 }, vee: { from: 'nx_tee', cloth: null, body: 'nx_tee', ppc: 3.7 }, hood: { from: 'nx_hoodie', cloth: 'cloth_nx_hoodie', body: 'nx_hoodie', ppc: 3 } },
  girl: { kurta: { from: 'kl_modern', cloth: null, body: 'kl_modern', ppc: 3.6 } },
  man0: { shirt: { from: 'alex', cloth: 'cloth_shirt', body: 'alex' }, half: { from: 'alex', cloth: 'cloth_shirt', body: 'kl_elder', cut: 1 }, plain: { from: 'kl_elder', nth: 1, cloth: null, body: 'kl_elder', hem: 0.42 }, tee: { from: 'jake', cloth: null, body: 'jake' } },
  girl0: { kurta: { from: 'songbird', cloth: 'cloth_blouse', body: 'songbird' } },
};
const LOWS = {
  man: { trousers: { from: 'nx_pattern', cloth: 'cloth_nx_jeans' }, slacks: { from: 'nx_green', cloth: 'cloth_nx_slacks' }, loose: { from: 'nx_party', cloth: 'cloth_nx_slacks' } },
  girl: { leggings: { from: 'kl_modern', cloth: null } },
  man0: { trousers: { from: 'alex', cloth: 'cloth_jeans' }, slacks: { from: 'jake', cloth: 'cloth_trousers' }, loose: { from: 'kl_elder', cloth: null } },
  girl0: { leggings: { from: 'songbird', cloth: 'cloth_leggings' } },
};
const SHOE = { man: ['nx_green', 'nx_casual', 'nx_hoodie', 'nx_party'], girl: ['kl_modern'], man0: ['alex', 'jake', 'kl_elder'], girl0: ['songbird'] };
const photo = (rig) => !!RIGS[rig]?.photo, isGirl = (rig) => rig === 'girl' || rig === 'girl0';

export class Wardrobe {
  constructor(models) { this.M = new Map(models.map((m) => [m.id, m])); this.rigs = {}; this.parts = new Map(); this.size = 512; }

  // the neutral pictures (tools/make-looks.mjs)
  async load(base = '/assets/models/humans/looks/') {
    const names = this.M.has('nx_green') ? ['polo', 'tee', 'formal', 'hoodie', 'jeans', 'slacks'].map((n) => 'cloth_nx_' + n) : ['skin_m', 'skin_f', 'cloth_shirt', 'cloth_shirt2', 'cloth_blouse', 'cloth_jeans', 'cloth_trousers', 'cloth_trousers2', 'cloth_leggings'];
    this.pic = {};
    for (const id in FACES) { const im = this._mesh(id, /AvatarHead/)?.material.map?.image; if (im) this.pic['face_' + id] = im; }   // (their photographed faces, to paint each one's own on)
    await Promise.all(names.map(async (n) => { const im = new Image(); im.src = `${base}${n}.webp`; try { await im.decode(); this.pic[n] = im; } catch { /* drawn plain without it */ } }));
    return this;
  }

  // (nth: of several pieces with the same material, which)
  _mesh(id, re, nth = 0) { let r = null; this.M.get(id)?.scene.traverse((o) => { if (!r && o.isSkinnedMesh && re.test(o.material?.name || '') && nth-- === 0) r = o; }); return r; }

  rig(id) {
    if (this.rigs[id] !== undefined) return this.rigs[id];
    if (id === 'fm' || id === 'fw') { const r = this.folk?.rig(id); if (r) this.rigs[id] = r; return r || null; }
    const D = RIGS[id], host = this.M.get(D.host), skin = host && this._mesh(D.host, new RegExp(D.head));
    if (!skin) return (this.rigs[id] = null);
    const S = host.scene; S.updateMatrixWorld(true);
    const bones = skin.skeleton.bones, names = bones.map((b) => clean(b.name)), hi = names.indexOf('Head');
    const frame = new THREE.Matrix4().multiplyMatrices(bones[hi].matrixWorld, skin.skeleton.boneInverses[hi]), back = frame.clone().invert();
    const tpl = S.clone(true), drop = []; tpl.traverse((o) => { if (o.isMesh) drop.push(o); }); for (const o of drop) o.removeFromParent();
    const at = (n) => new THREE.Vector3().setFromMatrixPosition(bones[names.indexOf(n)].matrixWorld);
    const L = at('LeftEye'), Rr = at('RightEye'), eye = L.clone().add(Rr).multiplyScalar(0.5);
    const R = this.rigs[id] = { id, ...D, model: { id: 'rig_' + id, sex: D.sex, scene: tpl, clips: {} }, names, headWorld: bones[hi].matrixWorld.clone(), frame, eye, f: L.distanceTo(Rr) / 2, u: eye.y / 1.6,
      inv: skin.skeleton.boneInverses.map((m) => m.clone().multiply(back)), eyeLocal: this._eyeLocal(D.host) };
    // (and the bones the clothes and the hair hang on, after the body's own: Sway.js)
    R.zc = new THREE.Vector3().setFromMatrixPosition(R.inv[names.indexOf('Hips')].clone().invert()).z; R.sway = swayBones(R); for (const s of R.sway) { names.push(s.n); R.inv.push(new THREE.Matrix4().makeTranslation(-s.p.x, -s.p.y, -s.p.z)); }
    return R;
  }
  // between the eyes, in the head bone's own space
  _eyeLocal(id) {
    const s = this.M.get(id).scene; s.updateMatrixWorld(true);
    const b = {}; s.traverse((o) => { if (o.isBone) b[clean(o.name)] ||= o; });
    const inv = b.Head.matrixWorld.clone().invert(), p = (n) => new THREE.Vector3().setFromMatrixPosition(b[n].matrixWorld).applyMatrix4(inv);
    return p('LeftEye').add(p('RightEye')).multiplyScalar(0.5);
  }

  // one piece of a model, in the skeleton's space, its joints renumbered to the skeleton's
  part(rigId, model, re, nth = 0) {
    const key = `${rigId}|${model}|${re.source}|${nth}`;
    if (this.parts.has(key)) return this.parts.get(key);
    const rig = this.rig(rigId), mesh = rig && this._mesh(model, re, nth);
    if (!mesh) { this.parts.set(key, null); return null; }
    const names = mesh.skeleton.bones.map((b) => clean(b.name)), inv = mesh.skeleton.boneInverses[names.indexOf('Head')], Q = new THREE.Matrix4();
    if (model === rig.host || rig.kin.includes(model)) Q.multiplyMatrices(rig.headWorld, inv);
    else if (rig.fit === 'eyes') {
      const e = this._eyeLocal(model), k = rig.eyeLocal.length() / e.length();
      Q.makeScale(k, k, k).setPosition(rig.eyeLocal.clone().addScaledVector(e, -k)).premultiply(rig.headWorld).multiply(inv);
    } else {
      // (the same head shape, on a skeleton of other proportions: the head goes where this skeleton's own is)
      const g = this._mesh(model, new RegExp(rig.head)), gi = g.skeleton.boneInverses[g.skeleton.bones.findIndex((b) => clean(b.name) === 'Head')];
      Q.copy(gi).invert().multiply(inv).premultiply(rig.frame);
    }
    const src = mesh.geometry, n = src.attributes.position.count, v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(Q);
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), si = new Uint8Array(n * 4), sw = new Float32Array(n * 4), t = new THREE.Vector2();
    const to = mesh.skeleton.bones.map((b) => { for (let q = b; q; q = q.parent) { const i = rig.names.indexOf(clean(q.name)); if (i >= 0) return i; } return 0; });
    const map = mesh.material.map; map?.updateMatrix();
    const S = src.attributes.skinIndex, W = src.attributes.skinWeight, U = src.attributes.uv, N = src.attributes.normal;
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(src.attributes.position, i).applyMatrix4(Q).toArray(pos, i * 3);
      if (N) v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize().toArray(nor, i * 3);
      if (U) { t.fromBufferAttribute(U, i); if (map) t.applyMatrix3(map.matrix); t.toArray(uv, i * 2); }
      let s = 0; for (let k = 0; k < 4; k++) { si[i * 4 + k] = to[S.getComponent(i, k)] ?? 0; s += (sw[i * 4 + k] = W.getComponent(i, k)); }
      for (let k = 0; k < 4; k++) sw[i * 4 + k] /= s || 1;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    if (src.index) geo.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(src.index.array) : new Uint16Array(src.index.array), 1));
    if (N) geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); else geo.computeVertexNormals();
    // (the neck of a head goes down inside the collar: a little narrower there, or it comes through some shirts)
    if (/0$/.test(rigId) && re.test('Wolf3D_Skin')) for (let i = 0; i < n; i++) { const k = 0.016 * rig.u * smooth(rig.eye.y - 5.6 * rig.f, rig.eye.y - 7.2 * rig.f, pos[i * 3 + 1]); for (let c = 0; c < 3; c++) pos[i * 3 + c] -= nor[i * 3 + c] * k; }
    // (and the realistic ones', from where a collar lies: higher at the back than in front)
    if (RIGS[rigId]?.photo && re.test('AvatarHead')) { const u = rig.u, zc = new THREE.Vector3().setFromMatrixPosition(rig.inv[rig.names.indexOf('Neck')].clone().invert()).z; for (let i = 0; i < n; i++) { const x = pos[i * 3], z = pos[i * 3 + 2], k = 0.011 * u * (1 - smooth(1.425 * u, 1.468 * u, pos[i * 3 + 1] + 0.47 * z)), r = Math.hypot(x, z - zc); if (k && r > 3 * k) { pos[i * 3] = x * (1 - k / r); pos[i * 3 + 2] = zc + (z - zc) * (1 - k / r); } } }
    const p = { key, geo, mat: mesh.material };
    this.parts.set(key, p);
    return p;
  }
}

// ------------------------------------------------------------------------------------------- cloth and legs made here
// a piece from its rings: P(j, i) -> [x, y, z], weights W(x, y) -> [[bone, w]...], uv(j, i) -> [u, v]
function loft(rig, key, rows, cols, P, W, UV, ring = false) {
  const n = rows * cols, pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), si = new Uint8Array(n * 4), sw = new Float32Array(n * 4), ix = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const v = j * cols + i, p = P(j, i); pos.set(p, v * 3); uv.set(UV(j, i), v * 2);
    const w = W(p, j, i).filter((q) => q[1] > 0.001).sort((a, b) => b[1] - a[1]).slice(0, 4), t = w.reduce((a, q) => a + q[1], 0);
    w.forEach(([b, k], q) => { si[v * 4 + q] = Math.max(0, rig.names.indexOf(b)); sw[v * 4 + q] = k / t; });
    if (j && i) { const a = v - cols - 1, b = v - cols, c = v - 1; ix.push(a, c, b, b, c, v); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  g.setIndex(ix); g.computeVertexNormals();
  // (a closed ring: the same light on both sides of its seam)
  if (ring) { const N = g.attributes.normal, a = new THREE.Vector3(), b = new THREE.Vector3(); for (let j = 0; j < rows; j++) { const p = j * cols, q = p + cols - 1; a.fromBufferAttribute(N, p).add(b.fromBufferAttribute(N, q)).normalize(); N.setXYZ(p, a.x, a.y, a.z); N.setXYZ(q, a.x, a.y, a.z); } }
  return { key, geo: g };
}
const joined = (key, list) => {
  const n = list.reduce((a, g) => a + g.attributes.position.count, 0), o = new THREE.BufferGeometry(), ix = []; let v0 = 0;
  for (const [k, w, T] of [['position', 3, Float32Array], ['normal', 3, Float32Array], ['uv', 2, Float32Array], ['skinIndex', 4, Uint8Array], ['skinWeight', 4, Float32Array]]) { const a = new T(n * w); let q = 0; for (const g of list) { a.set(g.attributes[k].array, q); q += g.attributes[k].array.length; } o.setAttribute(k, new THREE.BufferAttribute(a, w)); }
  for (const g of list) { for (const i of g.index.array) ix.push(i + v0); v0 += g.attributes.position.count; }
  o.setIndex(ix); return { key, geo: o };
};
const cached = (W, key, f) => { if (!W.parts.has(key)) W.parts.set(key, f()); return W.parts.get(key); };

Object.assign(Wardrobe.prototype, {
  _joint(rigId, n) { const r = this.rig(rigId), i = r.names.indexOf(n); return new THREE.Vector3().setFromMatrixPosition(r.inv[i].clone().invert()); },
  // Cloth round the body from height y0 down to y1 (metres on a person whose eyes are at 1.6), hanging clear of what's
  // under it (`over`: those pieces). Its two halves go with the two legs, so it opens and swings as they walk
  wrap(rigId, name, over, { y0, y1, clear = 0.012, flare = 0.03, folds = 0.006, nf = 9, rows = 12, cols = 41, lap = 0, legs = 1, snug = 0 }) {
    return cached(this, `${rigId}|wrap|${name}`, () => {
      const rig = this.rig(rigId), u = rig.u, B = cols - 1, H = (j) => y0 + (y1 - y0) * (j / (rows - 1)), hip = this._joint(rigId, 'Hips'), knee = this._joint(rigId, 'LeftLeg').y / u, crotch = this._joint(rigId, 'LeftUpLeg').y / u, zc = hip.z;
      // how far out the body goes at each height and direction
      const R = Array.from({ length: rows }, () => new Float32Array(B)), v = new THREE.Vector3(), step = Math.abs(y1 - y0) / (rows - 1);
      const arm = rig.names.map((n) => /Arm|Hand|Shoulder/.test(n));
      // (taken all over its triangles, not only at their corners: a waist has few of those, and what hung from it stood off it in a step)
      const put = (x, y, z) => { if (Math.abs(x) > 0.26) return; const jf = (y0 - y) / step, j = Math.round(jf); if (j < 0 || j >= rows || (!j && Math.abs(jf) > 0.25)) return; const r = Math.hypot(x, z), k = Math.round((Math.atan2(x, z) / (Math.PI * 2) + 1) * B) % B; for (const kk of [-1, 0, 1]) { const q = (k + kk + B) % B; if (r > R[j][q]) R[j][q] = r; } };
      for (const p of over) {
        const a = p.geo.attributes.position, si = p.geo.attributes.skinIndex, sw = p.geo.attributes.skinWeight, I = p.geo.index.array, lim = new Uint8Array(a.count); for (let i = 0; i < a.count; i++) { let aw = 0; for (let q = 0; q < 4; q++) if (arm[si.getComponent(i, q)]) aw += sw.getComponent(i, q); lim[i] = aw > 0.3 ? 1 : 0; }
        for (let i = 0; i < I.length; i += 3) {
          const A = I[i], C = I[i + 1], D = I[i + 2]; if (lim[A] || lim[C] || lim[D]) continue; const hi = Math.max(a.getY(A), a.getY(C), a.getY(D)) / u, lo = Math.min(a.getY(A), a.getY(C), a.getY(D)) / u; if (lo > y0 + step || hi < y1 - step) continue;
          const n = clamp(Math.ceil((hi - lo) / step * 3), 2, 14); for (let e = 0; e <= n; e++) for (let g = 0; g <= n - e; g++) { const f = e / n, h = g / n, w = 1 - f - h; put((a.getX(A) * w + a.getX(C) * f + a.getX(D) * h) / u, (a.getY(A) * w + a.getY(C) * f + a.getY(D) * h) / u, ((a.getZ(A) * w + a.getZ(C) * f + a.getZ(D) * h) - zc) / u); }
        }
      }
      // (snug: its first so many turns lie on what it hangs from, whatever the shape of that)
      const R0 = snug ? R.map((r) => { const o = r.slice(); for (let t = 0; t < 6; t++) for (let k = 0; k < B; k++) if (!o[k]) o[k] = Math.max(o[(k + 1) % B], o[(k + B - 1) % B]); const q = o.slice(); for (let k = 0; k < B; k++) o[k] = (q[k] * 2 + q[(k + 1) % B] + q[(k + B - 1) % B]) / 4 - 0.005; return o; }) : null;
      // taut across the gap between the legs (an ellipse at least), smooth, and falling straight from the widest place
      for (let j = 0; j < rows; j++) {
        let rx = 0.085, rz = 0.07; for (let k = 0; k < B; k++) { const a = k / B * Math.PI * 2; rx = Math.max(rx, R[j][k] * Math.abs(Math.sin(a))); rz = Math.max(rz, R[j][k] * Math.abs(Math.cos(a))); }
        for (let k = 0; k < B; k++) { const a = k / B * Math.PI * 2, e = 1 / Math.sqrt((Math.sin(a) / rx) ** 2 + (Math.cos(a) / rz) ** 2); R[j][k] = Math.max(R[j][k], e); }
        for (let t = 0; t < 3; t++) { const o = R[j].slice(); for (let k = 0; k < B; k++) R[j][k] = Math.max(R[j][k], (o[(k + B - 1) % B] + o[(k + 1) % B] + o[k]) / 3); }
        if (j) for (let k = 0; k < B; k++) R[j][k] = Math.max(R[j][k], R[j - 1][k] - 0.004);
      }
      const P = (j, i) => {
        const k = i % B, t = j / (rows - 1), a = i / B * Math.PI * 2 + Math.PI * 0.12, q = Math.round((a / (Math.PI * 2)) * B) % B;
        const sn = R0 && R0[0][q] ? Math.min(1, j / snug) : 1, r = (sn < 1 ? R0[0][q] + (R[j][q] - R0[0][q]) * sn * sn * (3 - 2 * sn) : R[j][q]) + clear * Math.min(1, 0.25 + j) * sn + flare * t * t + folds * (snug ? t : 0.35 + t) * Math.sin(a * nf + 1.7 * Math.sin(a * 2.3 + 0.7) + t * 0.8) + lap * (i / B) * 0.6;
        void k; return [Math.sin(a) * r * u, H(j) * u, zc + Math.cos(a) * r * u];
      };
      // (it hangs on bones of its own, from the waist down: Sway.js. Above, with the waist: on the hips alone it stood off it in a ledge)
      const W = ([x, y, z]) => { const sp = smooth(0.97, 1.09, y / u) * (photo(rigId) ? 0.8 : 0.3); return sp > 0 ? [['Hips', 1 - sp], ['Spine', sp]] : skirtWeights(rig, x, y, z); };
      return loft(rig, `${rigId}|wrap|${name}`, rows, cols, P, W, (j, i) => [i / B, y0 - H(j)], true);
    });
  },
  // the part of a piece below a height (what a hanging shirt or a kurta covers isn't there to poke through it; its last few cm,
  // cut along the triangles, go in under what covers them: they stood out of a shirt's hem like a saw)
  below(rigId, piece, y, tuck = 0.024) {
    if (!piece) return null;
    const key = `${piece.key}|below${y}${tuck ? '' : '|out'}`;
    return cached(this, key, () => {
      const p = piece.geo.attributes.position, top = y * this.rig(rigId).u, I = piece.geo.index.array, ix = [], g = new THREE.BufferGeometry();
      for (let i = 0; i < I.length; i += 3) if (Math.min(p.getY(I[i]), p.getY(I[i + 1]), p.getY(I[i + 2])) < top) ix.push(I[i], I[i + 1], I[i + 2]);
      for (const k in piece.geo.attributes) g.setAttribute(k, piece.geo.attributes[k]);
      const N = piece.geo.attributes.normal, u = this.rig(rigId).u, P = p.clone();
      if (N) for (let i = 0; i < P.count; i++) { const k = tuck * u * smooth(top - 0.03 * u, top + 0.012 * u, p.getY(i)); if (k) P.setXYZ(i, p.getX(i) - N.getX(i) * k, p.getY(i), p.getZ(i) - N.getZ(i) * k); }
      g.setAttribute('position', P); g.setIndex(ix); return { key, geo: g };
    });
  },
  // a top whose tails, from `up` above its hem, go in under what's over them: a mundu tied over a T-shirt, the rest of a kurta (they
  // came through the cloth, a corner here and there)
  tails(rigId, top, up = 0.05) {
    const key = `${top?.key}|tails${up}`;
    return top && cached(this, key, () => {
      const u = this.rig(rigId).u, y = this.hem(rigId, top) * u, P = top.geo.attributes.position.clone(), zc = this._joint(rigId, 'Hips').z, g = new THREE.BufferGeometry();
      // (towards the middle of the body, not along the cloth's own normals: a hem is folded, and its inside went out)
      for (let i = 0; i < P.count; i++) {
        const x = P.getX(i), z = P.getZ(i) - zc, r = Math.hypot(x, z), k = 0.034 * u * (1 - smooth(y + (up - 0.024) * u, y + up * u, P.getY(i))); if (!k || Math.abs(x) > 0.24 * u || r < k * 2) continue;
        P.setX(i, x * (1 - k / r)); P.setZ(i, zc + z * (1 - k / r));
      }
      // (and under the rest of a shirt or a kurta, what's well below its beginning isn't there at all: the hem stood out through it)
      let I = top.geo.index.array; if (up > 0.06) { const y1 = y + 0.05 * u, ix = [], p = top.geo.attributes.position; for (let i = 0; i < I.length; i += 3) if (Math.max(p.getY(I[i]), p.getY(I[i + 1]), p.getY(I[i + 2])) > y1 || Math.abs(p.getX(I[i])) > 0.24 * u) ix.push(I[i], I[i + 1], I[i + 2]); I = ix; }
      for (const k in top.geo.attributes) g.setAttribute(k, k === 'position' ? P : top.geo.attributes[k]); g.setIndex(I.length ? [...I] : top.geo.index); return { key, geo: g };
    });
  },
  // how far down a top hangs, m on a person whose eyes are at 1.6 (at its sides and back: a front may dip)
  hem(rigId, top) {
    if (!top) return 1; return cached(this, `${top.key}|hem`, () => { const u = this.rig(rigId).u, p = top.geo.attributes.position, L = []; for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i)) < 0.2 * u) L.push(p.getY(i) / u); L.sort((a, b) => a - b); return { key: '', y: L[Math.floor(L.length * 0.012)] ?? 1 }; }).y;
  },
  // bare legs, from just above the knee (or, under a mundu let down, from the calf) to the ankle
  legs(rigId, low = false) {
    return cached(this, `${rigId}|legs${low ? '_low' : ''}`, () => {
      const rig = this.rig(rigId), u = rig.u, L = [];
      for (const S of ['Left', 'Right']) {
        const a = this._joint(rigId, S + 'UpLeg'), k = this._joint(rigId, S + 'Leg'), f = this._joint(rigId, S + 'Foot'), rows = 14, cols = 13;
        const t0 = low ? 0.62 : 0.2, at = (t) => (t < 0.35 ? k.clone().lerp(a, 0.2 * (1 - t / 0.35)) : k.clone().lerp(f, (t - 0.35) / 0.65)), rad = (t) => { const q = (t - 0.35) / 0.65; return q < 0 ? 0.052 - q * 0.05 : 0.051 + 0.009 * Math.exp(-(((q - 0.28) / 0.2) ** 2)) - 0.019 * smooth(0.35, 0.95, q); };
        L.push(loft(rig, '', rows, cols, (j, i) => { const t = t0 + (1 - t0) * j / (rows - 1), c = at(t), an = i / (cols - 1) * Math.PI * 2, r = rad(t) * u, back = t > 0.35 ? 0.012 * Math.exp(-((((t - 0.35) / 0.65 - 0.28) / 0.22) ** 2)) * u : 0; return [c.x + Math.sin(an) * r, c.y, c.z + Math.cos(an) * r * 1.08 - back]; },
          (p, j) => { const t = t0 + (1 - t0) * j / (rows - 1), kn = smooth(0.22, 0.46, t); return [[S + 'UpLeg', 1 - kn], [S + 'Leg', kn]]; }, () => [0.5, 0.5], true).geo);
      }
      return joined(`${rigId}|legs${low ? '_low' : ''}`, L);
    });
  },
  // a piece with other bones for its points: f(x, y, z, u, v) -> [[bone, how much], ...], or null to leave a point as it was; `k`: how much
  // of that it takes on
  hung(rigId, piece, name, f) {
    return piece && cached(this, `${piece.key}|${name}`, () => {
      const rig = this.rig(rigId), G = piece.geo.attributes, p = G.position, U = G.uv, n = p.count, si = new Uint8Array(n * 4), sw = new Float32Array(n * 4), g = new THREE.BufferGeometry();
      // (each corner's bones and how much each has of it, added up in two short lists: a Map and three arrays a corner were 30 ms a skirt)
      const B = new Int32Array(24), V = new Float64Array(24), at = (this._at ||= new Map()); let A = at.get(rigId); if (!A) at.set(rigId, (A = new Map(rig.names.map((b, q) => [b, q])))); const WA = G.skinWeight, IA = G.skinIndex;
      for (let i = 0; i < n; i++) {
        let m = 0; const add = (b, v) => { for (let q = 0; q < m; q++) if (B[q] === b) { V[q] += v; return; } B[m] = b; V[m++] = v; };
        const w = f(p.getX(i), p.getY(i), p.getZ(i), U.getX(i), U.getY(i)), k = w ? w.k ?? 1 : 0; if (k < 1) for (let q = 0; q < 4; q++) { const v = WA.getComponent(i, q) * (1 - k); if (v > 0) add(IA.getComponent(i, q), v); }
        if (w) for (let e = 0; e < w.length; e++) { const q = A.get(w[e][0]), v = w[e][1]; if (q !== undefined && v > 0) add(q, v * k); }
        for (let a = 1; a < m; a++) { const b = B[a], v = V[a]; let q = a - 1; while (q >= 0 && V[q] < v) { B[q + 1] = B[q]; V[q + 1] = V[q]; q--; } B[q + 1] = b; V[q + 1] = v; }
        const l = Math.min(4, m); let t = 0; for (let q = 0; q < l; q++) t += V[q]; t ||= 1; for (let q = 0; q < l; q++) { si[i * 4 + q] = B[q]; sw[i * 4 + q] = V[q] / t; }
      }
      for (const k in G) if (!/^skin/.test(k)) g.setAttribute(k, G[k]); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setIndex(piece.geo.index); return { key: `${piece.key}|${name}`, geo: g };
    });
  },
  // the saree: its skirt, and its end hanging behind the shoulder
  drape(rigId, piece) {
    const r = this.rig(rigId); return this.hung(rigId, piece, 'drape', (x, y, z, a, b) => {
      const h = y / r.u; if (b > 0.756 && a > 0.32 && a < 0.56) { const w = palluWeights(r, y); if (!w[0][0]) w.shift(); w.k = Math.min(1, w.reduce((t, q) => t + q[1], 0)) * smooth(1.32, 1.2, h); if (w.k <= 0) return null; const t = w.reduce((q, e) => q + e[1], 0) || 1; const o = w.map(([n, v]) => [n, v / t]); o.k = w.k; return o; }
      if (h > 1) return null; const w = skirtWeights(r, x, y, z); w.k = smooth(1, 0.88, h); return w;
    });
  },
  // the foot of a neck and the slope of the shoulders, from the saree model's own head (a hair inside whatever head is put on it)
  neck(rigId) {
    const H = this.part(rigId, 'kl_saree', /AvatarHead/); return H && cached(this, `${rigId}|neck`, () => {
      const u = this.rig(rigId).u, p = H.geo.attributes.position, P = p.clone(), I = H.geo.index.array, ix = [], g = new THREE.BufferGeometry(), zc = this._joint(rigId, 'Neck').z;
      for (let i = 0; i < I.length; i += 3) if (Math.max(p.getY(I[i]), p.getY(I[i + 1]), p.getY(I[i + 2])) < 1.5 * u) ix.push(I[i], I[i + 1], I[i + 2]);
      for (let i = 0; i < P.count; i++) { const k = 1 - 0.07 * smooth(1.43 * u, 1.47 * u, p.getY(i)); P.setX(i, p.getX(i) * k); P.setZ(i, zc + (p.getZ(i) - zc) * k); }
      for (const k in H.geo.attributes) g.setAttribute(k, k === 'position' ? P : H.geo.attributes[k]); g.setIndex(ix); return { key: `${rigId}|neck`, geo: g };
    });
  },
  // a body without the bits of ankle it shows between trouser and shoe (the feet in sandals bring their own, in their own colour)
  noAnkles(rigId, piece) {
    return piece && cached(this, `${piece.key}|noankle`, () => { const y = this._joint(rigId, 'LeftFoot').y + 0.3 * this.rig(rigId).u, p = piece.geo.attributes.position, I = piece.geo.index.array, ix = [], g = new THREE.BufferGeometry(); for (let i = 0; i < I.length; i += 3) if (Math.max(p.getY(I[i]), p.getY(I[i + 1]), p.getY(I[i + 2])) > y) ix.push(I[i], I[i + 1], I[i + 2]); for (const k in piece.geo.attributes) g.setAttribute(k, piece.geo.attributes[k]); g.setIndex(ix); return { key: `${piece.key}|noankle`, geo: g }; });
  },
  // trouser legs cut level above the ankle (their own ends were shaped to go into shoes: ragged over a sandal)
  cuff(rigId, piece) {
    return piece && cached(this, `${piece.key}|cuff`, () => { const y = this._joint(rigId, 'LeftFoot').y + 0.025 * this.rig(rigId).u, g = new THREE.BufferGeometry(), P = piece.geo.attributes.position.clone(); for (let i = 0; i < P.count; i++) if (P.getY(i) < y) P.setY(i, y); for (const k in piece.geo.attributes) g.setAttribute(k, k === 'position' ? P : piece.geo.attributes[k]); g.setIndex(piece.geo.index); return { key: `${piece.key}|cuff`, geo: g }; });
  },
  // a shirt with its sleeves cut above the elbow
  cutSleeves(rigId, top) {
    const key = top.key + '|cut';
    return cached(this, key, () => {
      const s = this._joint(rigId, 'LeftArm'), e = this._joint(rigId, 'LeftForeArm'), d = e.clone().sub(s), l2 = d.lengthSq(), p = top.geo.attributes.position, v = new THREE.Vector3(), ix = [], g = new THREE.BufferGeometry();
      const beyond = (i) => { v.fromBufferAttribute(p, i); v.x = Math.abs(v.x); return v.sub(s).dot(d) / l2 > 0.86 && Math.abs(p.getX(i)) > s.x * 1.12; };
      const I = top.geo.index.array; for (let i = 0; i < I.length; i += 3) if (!(beyond(I[i]) && beyond(I[i + 1]) && beyond(I[i + 2]))) ix.push(I[i], I[i + 1], I[i + 2]);
      for (const k in top.geo.attributes) g.setAttribute(k, top.geo.attributes[k]);
      g.setIndex(ix); return { key, geo: g };
    });
  },
  // A headscarf, as so many women of Kannur wear it: round the face, over the crown and closed under the chin, its ends
  // lying over the shoulders (outside whatever's worn there)
  scarf(rigId, over) {
    return cached(this, `${rigId}|scarf`, () => {
      const rig = this.rig(rigId), f = rig.f, [, ey, ez] = rig.eye, B = 40, cols = B + 1, v = new THREE.Vector3(), ring = (A, i) => { const j = Math.min(A.length - 2, Math.floor(i)), t = i - j, e = t * t * (3 - 2 * t); return A[j].map((q, k) => q + (A[j + 1][k] - q) * e); };
      // round the face and back over the head: half-width, height above and below its middle, how far back, middle's height
      const H = [[2.08, 2.75, 3.5, -0.62, -0.3], [2.5, 3.75, 3.75, -1.0, -0.25], [2.9, 4.35, 3.9, -2.4, -0.1], [3.1, 4.55, 3.7, -4.1, 0], [2.85, 4.0, 3.4, -5.7, 0], [1.9, 2.7, 2.6, -6.75, 0], [0.1, 0.15, 0.15, -7.05, 0]], hr = 13;
      const hood = loft(rig, '', hr, cols, (j, i) => { const [a, up, dn, z, y] = ring(H, j / (hr - 1) * (H.length - 1)), q = i / B * Math.PI * 2, c = Math.cos(q), s = Math.sin(q), side = Math.abs(s), w = j ? 1 + 0.018 * Math.sin(q * 9 + j) : 1; return [s * a * w * f, ey + (y + (c > 0 ? c * up : c * dn) * w) * f, ez + (z - (j < 3 ? side * 1.15 * (1 - j / 4) + (c < 0 ? -c * 0.5 : 0) : 0)) * f]; }, () => [['Head', 1]], (j) => [0.5 / 7, 0.2 * j / hr], true).geo;
      // and down: the neck, the shoulders
      const D = [[2.4, 2.9, -3.1, -2.7], [2.25, 2.45, -4.4, -2.75], [2.95, 2.8, -5.6, -3.1], [4.3, 3.4, -6.5, -3.3], [5.3, 3.8, -7.7, -3.2], [5.7, 4.2, -10.0, -3.0]], dr = 12, R = Array.from({ length: dr }, () => new Float32Array(B));
      const rows = Array.from({ length: dr }, (_, j) => ring(D, j / (dr - 1) * (D.length - 1))), arm = rig.names.map((n) => /Arm|Hand/.test(n));
      for (const p of over.filter(Boolean)) { const a = p.geo.attributes.position, si = p.geo.attributes.skinIndex; for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); if (Math.abs(v.x) > 5.4 * f) continue; let aw = 0; for (let q = 0; q < 4; q++) if (arm[si.getComponent(i, q)]) aw += p.geo.attributes.skinWeight.getComponent(i, q); if (aw > 0.35) continue; const y = (v.y - ey) / f; if (y > -5 || y < -11) continue; for (let j = 0; j < dr; j++) { if (Math.abs(rows[j][2] - y) > 0.55) continue; const z = v.z - ez - rows[j][3] * f, k = Math.round((Math.atan2(v.x, z) / (Math.PI * 2) + 1) * B) % B, r = Math.min(6.4 * f, Math.hypot(v.x, z)); for (const n of [k, (k + 1) % B, (k + B - 1) % B, (k + 2) % B, (k + B - 2) % B]) R[j][n] = Math.max(R[j][n], r); } } }
      // (a smooth shape round all of it: over a sleeve's puff it stood in lumps)
      for (let j = 0; j < dr; j++) { const o = R[j].slice(); for (let k = 0; k < B; k++) for (let d = -3; d <= 3; d++) R[j][k] = Math.max(R[j][k], o[(k + d + B) % B]); for (let t = 0; t < 2; t++) { const q = R[j].slice(); for (let k = 0; k < B; k++) R[j][k] = (q[(k + 1) % B] + q[(k + B - 1) % B] + q[k] * 2) / 4; } }
      for (let k = 0; k < B; k++) { const o = R.map((q) => q[k]); for (let j = 0; j < dr; j++) R[j][k] = (Math.max(o[j], o[Math.max(0, j - 1)]) * 2 + o[Math.min(dr - 1, j + 1)] + o[Math.max(0, j - 1)]) / 4; }
      const cape = loft(rig, '', dr, cols, (j, i) => { const q = (i % B) / B * Math.PI * 2, [a, b, y, z] = rows[j], e = 1 / Math.sqrt((Math.sin(q) / a) ** 2 + (Math.cos(q) / b) ** 2) * f, t = j / (dr - 1), r = Math.max(e, R[j][i % B] + 0.6 * f) + (0.03 + 0.06 * t) * Math.sin(q * 5 + 1.3 * Math.sin(q * 2) + t) * f; return [Math.sin(q) * r, ey + (y - (Math.cos(q) > 0 ? 2.6 * t * t * Math.cos(q) ** 2 : 0)) * f, ez + z * f + Math.cos(q) * r]; },
        ([x, y]) => { const h = (y - ey) / f, hd = smooth(-4.9, -3.4, h), nk = (1 - hd) * smooth(-7, -5.2, h), sh = (1 - hd - nk) * smooth(2.6, 5.4, Math.abs(x) / f) * 0.7; return [['Head', hd], ['Neck', nk], [x > 0 ? 'LeftShoulder' : 'RightShoulder', sh], ['Spine2', 1 - hd - nk - sh]]; }, (j, i) => [i / B, 0.2 + 0.8 * j / (dr - 1)], true).geo;
      return joined(`${rigId}|scarf`, [hood, cape]);
    });
  },
  // Which of a head's points lie under the hair painted on it: where its picture is much darker than its cheeks (or by where
  // they are, if the picture can't be read)
  _hairy(rigId, head, H) {
    return cached(this, `${rigId}|hairy|${head}`, () => {
      const rig = this.rig(rigId), f = rig.f, [, ey, ez] = rig.eye, P = H.geo.attributes.position, U = H.geo.attributes.uv, n = P.count, is = new Uint8Array(n);
      const img = this._mesh(head === 'kl_saree_pink' ? 'kl_saree' : head, /AvatarHead/)?.material?.map?.image; let px = null, w = 0, h = 0;
      try { if (img && U) { w = Math.min(256, img.width); h = Math.min(256, img.height); const c = canvas(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h); px = x.getImageData(0, 0, w, h).data; } } catch { px = null; }
      const lum = (i, up) => { const a = U.getX(i), b = up ? 1 - U.getY(i) : U.getY(i), k = (Math.min(h - 1, Math.floor((b - Math.floor(b)) * h)) * w + Math.min(w - 1, Math.floor((a - Math.floor(a)) * w))) * 4; return px[k] * 0.3 + px[k + 1] * 0.5 + px[k + 2] * 0.2; };
      const X = (i) => Math.abs(P.getX(i)) / f, Y = (i) => (P.getY(i) - ey) / f, Z = (i) => (P.getZ(i) - ez) / f;
      // (the picture may be held either way up: the way that finds the crown of the head under hair is the right one)
      const where = (i) => { const x = X(i), y = Y(i), z = Z(i); return !(y < -3.4 || (y < 1.3 && z > -2.2) || (x > 2.2 && z > -4.3 && z < -1.6 && y < 0.35)); };   // (not the neck; the face and brows; the ears)
      let best = null;
      if (px) for (const up of [false, true]) {
        const L = []; for (let i = 0; i < n; i++) if (Z(i) > -1.2 && Y(i) > -2 && Y(i) < -0.6 && X(i) > 0.8 && X(i) < 2.4) L.push(lum(i, up)); L.sort((a, b) => a - b); const ref = L[L.length >> 1] || 0; if (ref < 20) continue;
        const o = new Uint8Array(n); let got = 0, crown = 0, of = 0; for (let i = 0; i < n; i++) { if (!where(i)) continue; o[i] = lum(i, up) < ref * 0.6 ? 1 : 0; got += o[i]; if (Y(i) > 2.9) { of++; crown += o[i]; } }
        if (of && crown / of > 0.7 && (!best || got > best.got)) best = { o, got };
      }
      if (best) is.set(best.o); else for (let i = 0; i < n; i++) if (where(i)) is[i] = Y(i) > 2.2 + 0.7 * Math.min(Z(i), 0.5) ? 1 : 0;
      return { key: '', is };
    }).is;
  },
  // A woman's hair tied back, as most wear it here: a cap of hair over the scalp - the head's own shape where its picture shows
  // hair, a little off it, thicker towards the back - gathered at the nape into a bun ('bun') or a plait down the back ('plait':
  // behind whatever `over` is worn there). Its picture (_strands): the hairs run along v, from the brow to the knot
  tied(rigId, head, how, over) {
    return cached(this, `${rigId}|tied|${head}|${how}`, () => {
      const rig = this.rig(rigId), f = rig.f, [, ey, ez] = rig.eye, H = this.part(rigId, head, /AvatarHead/); if (!H || !H.geo.index) return null;
      const G = H.geo, P = G.attributes.position, N = G.attributes.normal, n = P.count, I = G.index.array, is = this._hairy(rigId, head, H).slice(), L = [];
      // (a head's picture has seams, the same place there twice: one number for each place)
      const id = new Int32Array(n), seen = new Map(), nx = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { const k = `${Math.round(P.getX(i) / f * 300)},${Math.round(P.getY(i) / f * 300)},${Math.round(P.getZ(i) / f * 300)}`; if (!seen.has(k)) seen.set(k, i); const c = id[i] = seen.get(k); nx[c * 3] += N.getX(i); nx[c * 3 + 1] += N.getY(i); nx[c * 3 + 2] += N.getZ(i); if (!is[i]) is[c] = 0; }
      // how many steps each is in from the hair's edge
      const dep = new Uint8Array(n); for (let i = 0; i < n; i++) dep[i] = is[id[i]] ? 9 : 0;
      for (let t = 0; t < 4; t++) for (let i = 0; i < I.length; i += 3) { const a = id[I[i]], b = id[I[i + 1]], c = id[I[i + 2]], m = Math.min(dep[a], dep[b], dep[c]) + 1; if (dep[a] > m) dep[a] = m; if (dep[b] > m) dep[b] = m; if (dep[c] > m) dep[c] = m; }
      // where it's tied: at the back of the head, a little under the eyes' height
      const yk = ey - 1.0 * f; let zb = 1e9; for (let i = 0; i < n; i++) if (Math.abs(P.getX(i)) < 1.5 * f && Math.abs(P.getY(i) - yk) < 0.7 * f) zb = Math.min(zb, P.getZ(i));
      const F0 = new THREE.Vector3(0, ey + 2.3 * f, ez + 0.3 * f), K = new THREE.Vector3(0, yk, zb), A = K.clone().sub(F0).normalize(), C = F0.clone().add(K).multiplyScalar(0.5), e2 = new THREE.Vector3(1, 0, 0).cross(A), v = new THREE.Vector3();
      const at = new Map(), pos = [], uv = [], si = [], sw = [], ix = [], SI = G.attributes.skinIndex, SW = G.attributes.skinWeight;
      const add = (i) => { const c = id[i]; if (at.has(c)) return at.get(c); const k = pos.length / 3; at.set(c, k);
        v.set(nx[c * 3], nx[c * 3 + 1], nx[c * 3 + 2]).normalize(); const z = (P.getZ(c) - ez) / f, th = (0.04 + 0.27 * Math.min(1, (dep[c] - 1) / 2) * (1 + 0.5 * smooth(-1, -4.5, z))) * f;
        pos.push(P.getX(c) + v.x * th, P.getY(c) + v.y * th, P.getZ(c) + v.z * th);
        v.set(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]).sub(C); uv.push(0.5 + Math.atan2(v.x, v.dot(e2)) / (Math.PI * 2), Math.acos(clamp(-v.normalize().dot(A), -1, 1)) / Math.PI);
        for (let q = 0; q < 4; q++) { si.push(SI.getComponent(c, q)); sw.push(SW.getComponent(c, q)); } return k; };
      for (let i = 0; i < I.length; i += 3) if (dep[id[I[i]]] && dep[id[I[i + 1]]] && dep[id[I[i + 2]]]) ix.push(add(I[i]), add(I[i + 1]), add(I[i + 2]));
      if (ix.length < 30) return null;
      const cap = new THREE.BufferGeometry(); cap.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); cap.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2)); cap.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(si), 4)); cap.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(sw), 4)); cap.setIndex(ix); cap.computeVertexNormals(); L.push(cap);
      if (how === 'bun') {
        const rx = 1.5 * f, ry = 1.35 * f, rz = 1.15 * f, zc = zb - 0.5 * f, br = 8, bc = 15;
        L.push(loft(rig, '', br, bc, (j, i) => { const a = j / (br - 1) * Math.PI, q = i / (bc - 1) * Math.PI * 2; return [-rx * Math.sin(a) * Math.sin(q), yk + 0.1 * f + ry * Math.sin(a) * Math.cos(q), zc + rz * Math.cos(a)]; }, () => [['Head', 1]], (j, i) => [0.3 + 0.4 * j / (br - 1), i / (bc - 1) * 3], true).geo);
      } else {
        // the plait: down the back, clear of what's worn there, its strands crossing over each other
        const len = 14 * f, pr = 29, pc = 9, top = yk - 0.1 * f, zt = zb - 0.4 * f, rad = (e) => (0.62 - 0.3 * e - 0.2 * smooth(0.9, 1, e)) * f, cz = new Float32Array(pr).fill(zt);
        for (const p of (over || []).filter(Boolean)) { const a = p.geo.attributes.position; for (let i = 0; i < a.count; i++) { if (Math.abs(a.getX(i)) > 1.6 * f) continue; const j = Math.round((top - a.getY(i)) / len * (pr - 1)); if (j < 0 || j >= pr) continue; const z = a.getZ(i) - rad(j / (pr - 1)) - 0.34 * f; for (const k of [j - 1, j, j + 1]) if (k >= 0 && k < pr && z < cz[k]) cz[k] = z; } }
        for (let t = 0; t < 2; t++) { const o = cz.slice(); for (let j = 1; j < pr - 1; j++) cz[j] = Math.min(o[j], (o[j - 1] + o[j + 1] + o[j] * 2) / 4); }
        for (let j = 1; j < pr; j++) cz[j] = Math.min(cz[j], cz[j - 1]);   // (it hangs: straight down from wherever the back last pushed it out)
        const om = Math.PI * 2 / (1.7 * f);
        L.push(loft(rig, '', pr, pc, (j, i) => { const e = j / (pr - 1), s = e * len, q = i / (pc - 1) * Math.PI * 2, r0 = rad(e) * (1 + 0.16 * Math.cos(2 * om * s)); return [Math.sin(q) * r0 * 1.25 + 0.28 * r0 * Math.sin(om * s), top - s, cz[j] + Math.cos(q) * r0 * 0.85]; },
          (p0) => plaitWeights(rig, p0[1]), (j, i) => [i / (pc - 1) + j * 0.09, 0.3 + j * 0.02], true).geo);
      }
      return joined(`${rigId}|tied|${head}|${how}`, L);
    });
  },
  // jasmine in the hair: a string of it round the bun, or round the top of the plait
  garland(rigId, head, how) {
    return cached(this, `${rigId}|garland|${head}|${how}`, () => {
      const rig = this.rig(rigId), f = rig.f, [, ey] = rig.eye, H = this.part(rigId, head, /AvatarHead/); if (!H) return null;
      const P = H.geo.attributes.position, yk = ey - 1.0 * f; let zb = 1e9; for (let i = 0; i < P.count; i++) if (Math.abs(P.getX(i)) < 1.5 * f && Math.abs(P.getY(i) - yk) < 0.7 * f) zb = Math.min(zb, P.getZ(i));
      const bun = how === 'bun', rx = bun ? 1.62 * f : 0.95 * f, ry = bun ? 1.47 * f : 0.72 * f, n = 33, m = 7;
      return loft(rig, `${rigId}|garland|${head}|${how}`, n, m, (j, i) => { const a = j / (n - 1) * Math.PI * 2, q = i / (m - 1) * Math.PI * 2, t = 0.26 * f * (1 + 0.32 * Math.sin(a * 13)), c = 1 + Math.cos(q) * t / rx, d = Math.sin(q) * t;
        return bun ? [Math.sin(a) * rx * c, yk + 0.1 * f + Math.cos(a) * ry * c, zb - 0.42 * f + d] : [Math.sin(a) * rx * c, yk - 0.75 * f + d, zb - 0.4 * f + Math.cos(a) * ry * c]; }, () => [['Head', 1]], () => [0.5, 0.5], true);
    });
  },
  // a scarf's cloth: soft folds running down it, deeper towards its hem (none at the top of its picture: the hood's)
  _folds() {
    if (this._fo) return this._fo;
    const c = canvas(256, 128), g = c.getContext('2d'), R = rng(31); g.fillStyle = '#e6e6e6'; g.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 22; i++) { const x = (i + R() * 0.7) / 22 * 256, w = 5 + R() * 9, q = g.createLinearGradient(x - w, 0, x + w, 0), v = i & 1 ? '255,255,255' : '10,8,14', a = 0.2 + R() * 0.3; q.addColorStop(0, `rgba(${v},0)`); q.addColorStop(0.5, `rgba(${v},${a})`); q.addColorStop(1, `rgba(${v},0)`); g.fillStyle = q; g.fillRect(x - w, 0, w * 2, 128); }
    const q = g.createLinearGradient(0, 0, 0, 128); q.addColorStop(0, 'rgba(230,230,230,1)'); q.addColorStop(0.2, 'rgba(230,230,230,1)'); q.addColorStop(0.55, 'rgba(230,230,230,0)'); g.fillStyle = q; g.fillRect(0, 0, 256, 128);
    const t = tex(c); t.wrapS = THREE.RepeatWrapping; return (this._fo = t);
  },
  // hair combed back: fine light and dark lines along v, a sheen across them
  _strands() {
    if (this._st) return this._st;
    const c = canvas(256, 64), g = c.getContext('2d'), R = rng(77); g.fillStyle = '#c4c4c4'; g.fillRect(0, 0, 256, 64);
    for (let i = 0; i < 520; i++) { g.fillStyle = R() < 0.5 ? `rgba(0,0,0,${0.12 + R() * 0.3})` : `rgba(255,255,255,${0.1 + R() * 0.3})`; g.fillRect(R() * 256, 0, 0.5 + R() * 1.3, 64); }
    const q = g.createLinearGradient(0, 0, 0, 64); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(0.3, 'rgba(255,255,255,0.22)'); q.addColorStop(0.45, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(0,0,0,0.25)'); g.fillStyle = q; g.fillRect(0, 0, 256, 64);
    const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return (this._st = t);
  },
  // a woman's hair: loose (the model's own), or tied back with, on some, flowers in it
  _hairdo(P, rig, put, hair, over) {
    const tied = P.do && P.do !== 'loose' ? this.tied(rig, P.head, P.do, over) : null;
    const R = this.rig(rig); if (!tied) { put('Hair', this.hung(rig, this.part(rig, P.hair, /haircut/), 'loose', (x, y, z) => hairWeights(R, x, y, z)), () => this._hair(this._mesh(P.hair, /haircut/)?.material, hair), false); return; }
    put('Hair', tied, () => ({ map: this._strands(), color: new THREE.Color().setRGB(hair.r * 1.7 + 0.012, hair.g * 1.7 + 0.011, hair.b * 1.7 + 0.01, THREE.LinearSRGBColorSpace), roughness: 0.42, envMapIntensity: 0.5 }));
    if (P.flowers) put('Flowers', this.garland(rig, P.head, P.do), () => ({ color: 0xf3efdc, roughness: 0.95, side: THREE.DoubleSide }));
  },
  // Feet in sandals, made here: heel, arch, ball and toes on a sole, the ankle going up into the trouser leg, and straps over
  // the foot (kind 'v': a chappal's, from between the toes back to both sides; 'x': two bands across). They stand where the
  // model's own shoes stand, and are as long. Their picture (PeoplePaint, paintSandal): the foot from above in its left half,
  // the big toe to the left and the toes at the bottom; then the sole's colour; then the straps'
  sandals(rigId, model, kind = 'v') {
    return cached(this, `${rigId}|sandal|${model}|${kind}`, () => {
      const p = this.part(rigId, model, /Outfit_Footwear|Shoes/i); if (!p) return null;
      const rig = this.rig(rigId), u = rig.u, a = p.geo.attributes.position, L = [];
      const at = (T, t) => { let k = 0; while (k < T.length - 2 && t > T[k + 1][0]) k++; const e = clamp((t - T[k][0]) / (T[k + 1][0] - T[k][0]), 0, 1); return T[k][1] + (T[k + 1][1] - T[k][1]) * e * e * (3 - 2 * e); };
      // half its width and its height along its length (heel 0, toes 1), as parts of that length
      const WID = [[0, 0.03], [0.05, 0.1], [0.2, 0.125], [0.45, 0.145], [0.7, 0.185], [0.84, 0.175], [0.95, 0.13], [1, 0.04]], TOP = [[0, 0.1], [0.06, 0.2], [0.24, 0.27], [0.42, 0.2], [0.62, 0.12], [0.78, 0.08], [0.94, 0.062], [1, 0.02]];
      for (const [S, s] of [['Left', 1], ['Right', -1]]) {
        let z0 = 1e9, z1 = -1e9, y0 = 1e9; for (let i = 0; i < a.count; i++) if (a.getX(i) * s > 0) { z0 = Math.min(z0, a.getZ(i)); z1 = Math.max(z1, a.getZ(i)); y0 = Math.min(y0, a.getY(i)); }
        let xh = 0, nh = 0, xf = 0, nf = 0; for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i); if (x * s <= 0) continue; if (z < z0 + (z1 - z0) * 0.3) { xh += x; nh++; } else if (z > z1 - (z1 - z0) * 0.3) { xf += x; nf++; } }
        const A = this._joint(rigId, S + 'Foot'), len = (z1 - z0) * 0.95, ts = kind === 'bare' ? 0.004 : 0.045 * len, ys = y0 + ts, zh = z0 + 0.02 * len, toe = rig.names.includes(S + 'ToeBase'); xh /= nh || 1; xf /= nf || 1;
        const xc = (t) => xh + (xf - xh) * t, zt = (t, sn) => zh + len * t * (1 - 0.1 * smooth(0.7, 1, t) * Math.max(0, s * sn)), pw = (v, e) => Math.sign(v) * Math.abs(v) ** e;
        const wt = (t) => { const k = toe ? smooth(0.62, 0.8, t) : 0; return [[S + 'Foot', 1 - k], [S + 'ToeBase', k]]; };
        // the top of the foot at a place along it and across it (l: -1 its inner edge, 1 its outer one), lifted by `up`
        const on = (t, l, up) => { const w = at(WID, t) * len, c = Math.sqrt(Math.max(0, 1 - l * l)); return [xc(t) + s * l * w, ys + at(TOP, t) * len * c ** 0.7 + up, zt(t, s * l)]; };
        const nr = 15, nc = 17;
        L.push(loft(rig, '', nr, nc, (j, i) => { const t = j / (nr - 1), q = i / (nc - 1) * Math.PI * 2, c = Math.cos(q), sn = Math.sin(q); return [xc(t) + at(WID, t) * len * pw(sn, 0.8), ys + (c > 0 ? at(TOP, t) * len * c ** 0.7 : 0), zt(t, sn)]; },
          (p0, j) => wt(j / (nr - 1)), (j, i) => [0.25 + 0.235 * s * Math.sin(i / (nc - 1) * Math.PI * 2), j / (nr - 1)], true).geo);
        // the ankle, from inside the trouser leg down into the foot
        const top = A.y + 0.11 * u, ar = 5, ac = 13;
        L.push(loft(rig, '', ar, ac, (j, i) => { const k = j / (ar - 1), q = i / (ac - 1) * Math.PI * 2, y = top + (ys + 0.1 * len - top) * k, e = k ** 0.7, rx = 0.026 * u + (0.125 * len - 0.026 * u) * e, rz = 0.028 * u + (0.155 * len - 0.028 * u) * e; return [A.x + Math.sin(q) * rx, y, A.z - 0.012 * len * e + Math.cos(q) * rz]; },
          (p0) => { const k = smooth(A.y - 0.03 * u, A.y + 0.05 * u, p0[1]); return [[S + 'Foot', 1 - k], [S + 'Leg', k]]; }, () => [0.25, 0.3], true).geo);
        if (kind === 'bare') continue;   // (without shoes: in a temple, at the river)
        // the sole
        const sr = 13, sc = 9;
        L.push(loft(rig, '', sr, sc, (j, i) => { const t = j / (sr - 1), q = i / (sc - 1) * Math.PI * 2, sn = Math.sin(q); return [xc(t) + at(WID, t) * len * 1.08 * pw(sn, 0.5), y0 + ts * (0.5 + 0.5 * pw(Math.cos(q), 0.5)), zh - 0.015 * len + (zt(t, sn) - zh) * 1.04]; },
          (p0, j) => wt(j / (sr - 1)), () => [0.625, 0.5], true).geo);
        // the straps: a flattened tube along a path over the foot
        const band = (path, n, rw, rh) => { const P3 = (e) => new THREE.Vector3(...path(e)), up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(), sd = new THREE.Vector3(), u2 = new THREE.Vector3(), cols = 7;
          L.push(loft(rig, '', n, cols, (j, i) => { const e = j / (n - 1), c = P3(e), q = i / (cols - 1) * Math.PI * 2; d.subVectors(P3(Math.min(1, e + 0.03)), P3(Math.max(0, e - 0.03))).normalize(); sd.crossVectors(d, up).normalize(); u2.crossVectors(sd, d);
            return [c.x + sd.x * Math.cos(q) * rw + u2.x * Math.sin(q) * rh, c.y + sd.y * Math.cos(q) * rw + u2.y * Math.sin(q) * rh, c.z + sd.z * Math.cos(q) * rw + u2.z * Math.sin(q) * rh]; },
            (p0) => wt(clamp((p0[2] - zh) / len, 0, 1)), () => [0.875, 0.5], true).geo); };
        if (kind === 'v') for (const side of [-1, 1]) band((e) => on(0.8 - 0.4 * e, -0.36 + (side * 1.04 + 0.36) * e, 0.012 * len), 8, 0.022 * len, 0.011 * len);
        else for (const [t, w] of [[0.73, 0.05], [0.46, 0.06]]) band((e) => on(t, -1.04 + 2.08 * e, 0.01 * len), 9, w * len, 0.009 * len);
      }
      return joined(`${rigId}|sandal|${model}|${kind}`, L);
    });
  },
});

// --------------------------------------------------------------------------------------------------- who they are
const TONES = [[222, 176, 146], [208, 158, 124], [192, 140, 104], [174, 122, 88], [154, 104, 72], [132, 86, 58], [110, 70, 47], [90, 56, 38]];   // (cheeks, fair to dark)
const TONE_W = [0.07, 0.17, 0.25, 0.22, 0.14, 0.09, 0.045, 0.015];
const TONE_WEST = [0.42, 0.16, 0.08, 0.06, 0.06, 0.08, 0.08, 0.06];
const HAIRS_WEST = [0x14100d, 0x211812, 0x3a2616, 0x5a3a20, 0x8a6a3e, 0x6a3018];
const HAIRS = [0x0d0b0a, 0x14100d, 0x1a1411, 0x211812, 0x2a1d15];
const SHIRTS = [0xf4f2ec, 0xf7f6f2, 0xdfe8f0, 0xbcd2e8, 0x8fb0d8, 0x5f86b8, 0x35588c, 0x2a3650, 0xe8d8b8, 0xd8c090, 0xb89058, 0xe8c4c8, 0xc87880, 0x8a2f38, 0x5a1f2a, 0xb8d0b0, 0x6f9a6c, 0x2f5a3c, 0x9a9ea4, 0x5c6066, 0x2c2e33, 0xd89a48, 0xc05a34, 0x7a5a9a, 0x54406e, 0x3a8a8c, 0xd8d46a];
const TROUSERS = [0x1c1f26, 0x26282c, 0x2f3440, 0x3a4250, 0x4a4440, 0x6a5a44, 0x8a7a5c, 0x23324a, 0x34506e, 0x57595c, 0x3a3026, 0x2a3a30];
const SAREES = [0x8a1f2c, 0xb02a3c, 0xd2506a, 0xe08aa0, 0xc8641e, 0xe0a030, 0xd8c040, 0x5a7a2a, 0x1f6a40, 0x147a72, 0x1a5a8a, 0x2a3a86, 0x5a2f86, 0x8a3a86, 0x5a2030, 0x3a3a44, 0x9a6a44, 0x7fa8c8, 0xa8c8a0, 0xd8a8c8];
const KURTIS = [0x7a1f2b, 0xc8962a, 0x1f6a6a, 0xe0967a, 0x5a2a6a, 0x2a6a3a, 0xf0ece0, 0x2a3a7a, 0xb03a5a, 0xd8586a, 0x3a88b0, 0x8ab04a, 0xe8c040, 0x9a5ab0, 0x44484e, 0xe88a40];
const LEGGINGS = [0xf2efe6, 0xe8dcc0, 0x1a1a1e, 0x7a1f2b, 0x2a3a7a, 0x3a3a40, 0x5a2a5a, 0x1f5a44, 0xc89038];
const SHOES = [0x15110f, 0x241a14, 0x3a2618, 0x4a3422, 0x5a4a3a, 0x1c1c20, 0x6a2a22];
const MEN = ['Rajeev', 'Suresh', 'Biju', 'Shaji', 'Anil', 'Manoj', 'Vinod', 'Sajan', 'Pradeep', 'Haris', 'Nazeer', 'Rafeeq', 'Ashraf', 'Shameer', 'Jamal', 'Joy', 'Thomas', 'Sunny', 'Babu', 'Kunjumon', 'Raghavan', 'Gopalan', 'Narayanan', 'Kannan', 'Damodaran', 'Sreejith', 'Akhil', 'Arjun', 'Vishnu', 'Nithin', 'Jithin', 'Rahul', 'Sandeep', 'Faisal', 'Riyas', 'Irfan', 'Basil', 'Alby', 'Jobin', 'Dileep', 'Mohanan', 'Sasi', 'Vijayan', 'Ravi', 'Unni', 'Hamza', 'Moideen', 'Kunhiraman', 'Balan', 'Prakashan', 'Santhosh', 'Ratheesh', 'Subair', 'Varghese', 'Mathew', 'Chandran', 'Lijo', 'Midhun', 'Sharath', 'Anoop'];
const WOMEN = ['Sreeja', 'Bindu', 'Latha', 'Sindhu', 'Deepa', 'Anju', 'Asha', 'Rekha', 'Geetha', 'Beena', 'Mini', 'Sheela', 'Fathima', 'Ayisha', 'Naseema', 'Shahina', 'Ramla', 'Mary', 'Annamma', 'Lissy', 'Jincy', 'Leela', 'Kamala', 'Saroja', 'Devaki', 'Lakshmi', 'Parvathi', 'Meera', 'Divya', 'Athira', 'Aswathi', 'Anjali', 'Gayathri', 'Nimisha', 'Reshma', 'Sneha', 'Haritha', 'Shyla', 'Omana', 'Vasantha', 'Radha', 'Usha', 'Jaya', 'Prasanna', 'Soumya', 'Remya', 'Neethu', 'Jasmine', 'Safiya', 'Rukhiya'];
const MEN_W = ['Marcus', 'Dale', 'Owen', 'Luis', 'Theo', 'Victor', 'Sam', 'Dmitri', 'Andre', 'Pete', 'Hugo', 'Nico', 'Walt', 'Ray', 'Omar', 'Felix', 'Joel', 'Curtis', 'Ivan', 'Leon', 'Greg', 'Tomas', 'Eli', 'Carl', 'Desmond', 'Ned', 'Rico', 'Saul', 'Vince', 'Warren'];
const WOMEN_W = ['Dana', 'Iris', 'Carla', 'June', 'Nadia', 'Tess', 'Monica', 'Ruth', 'Elena', 'Gwen', 'Paula', 'Joanne', 'Vera', 'Alicia', 'Bea', 'Holly', 'Kim', 'Lena', 'Maya', 'Noor', 'Olga', 'Pam', 'Rita', 'Sonia', 'Tara', 'Wendy'];
const SCARVES = [0x15161a, 0x1c1c22, 0x23305a, 0x6a1f34, 0xd8c8b4, 0xb89a88, 0x8a7a94, 0x3a5a52, 0xe8e2d8, 0x5a3a4a, 0x9aa8b8, 0xc88a92];
const VEILED = ['Fathima', 'Ayisha', 'Naseema', 'Shahina', 'Ramla', 'Safiya', 'Khadeeja', 'Nafeesa', 'Hafsa', 'Shabna', 'Rahmath', 'Jameela', 'Sumayya', 'Asma'];
const INITIALS = 'ABCDEGHIJKMNOPRSTUV';

const weigh = (R, L, W) => { let r = R() * W.reduce((a, b) => a + b, 0); for (let i = 0; i < L.length; i++) if ((r -= W[i]) <= 0) return L[i]; return L[L.length - 1]; };
const jitter = (R, h, a) => { const c = new THREE.Color(h), q = {}; c.getHSL(q); return c.setHSL((q.h + (R() - 0.5) * a * 0.12 + 1) % 1, clamp(q.s * (1 + (R() - 0.5) * a), 0, 1), clamp(q.l * (1 + (R() - 0.5) * a * 0.6), 0.02, 0.97)).getHex(); };

// someone, from a number: the same number is always the same person.
//   sex 'm' | 'f' (else either); role: 'driver', 'police', 'staff'...; outfit { top, bottom }: a uniform in those colours
//   (west: Port Halvern's people: no mundus, kurtas or churidars, all sorts of skin and hair; plain: no patterns, for a rider)
// (faith: 'h', 'm', 'c', where it's known: who wears a scarf, a bindi, sandal paste. child: how old, if they are one; school: on their way
// there, in its colours)
export function person(seed, opts = {}) { const P = made(seed, opts); return opts.folk === false || opts.west ? P : giveFolk(P, { faith: opts.faith, role: opts.outfit?.role, as: opts.folk }); }
function made(seed, { sex, outfit = null, age, rigs = null, west = false, faith = null, child = 0, school = false } = {}) {
  const R = rng(Math.imul((seed | 0) ^ 0x5bd1e995, 0x2545f491) >>> 0); for (let i = 0; i < 3; i++) R();
  const g = R() < 0.6 ? 'm' : 'f', s = sex || g, P = { seed, sex: s };
  P.age = age ?? Math.round(s === 'm' ? 19 + R() ** 1.3 * 54 : 18 + R() ** 1.4 * 50);
  const a = P.age, old = smooth(48, 70, a);
  P.rig = s === 'm' ? 'man' : (R() < 1 - 0.75 * smooth(30, 55, a) - 0.1 ? 'girl' : 'woman');
  if (rigs) P.rig = rigs[P.rig] || P.rig;
  if (outfit && s === 'f') P.rig = 'girl';
  if (west) P.rig += '0';
  if (child && s === 'f') P.rig = rigs?.girl || 'girl';
  P.photo = photo(P.rig);
  // the face
  P.head = pick(R, HEADS[P.rig]); if (child && s === 'm' && P.photo) P.head = seed & 1 ? 'nx_suit' : 'nx_stout';
  const n = () => clamp((R() + R() + R() - 1.5) * 1.25, -1, 1);   // (mostly in the middle, now and then a long way out)
  P.face = { noseW: n(), noseL: n(), noseP: n(), bridge: n(), mouthW: n(), lips: n(), jaw: n(), chinY: n(), chinZ: n(), cheek: n(), cheekY: n(), brow: n(), headW: n(), headH: n(), headD: n(), eyeY: n() };
  const ti = weigh(R, TONES.map((_, i) => i), west ? TONE_WEST : TONE_W), T0 = TONES[ti], T1 = TONES[Math.min(TONES.length - 1, ti + 1)], tk = R();
  P.tone = T0.map((v, c) => Math.round(v + (T1[c] - v) * tk + (R() - 0.5) * 6));
  // hair: black, greying from the forties
  P.grey = clamp(smooth(38, 72, a + (R() - 0.5) * 22) * (0.55 + R() * 0.55), 0, 1);
  P.hairCol = pick(R, west ? HAIRS_WEST : HAIRS);
  if (s === 'm') {
    const bald = R() < 0.05 + old * 0.35;
    P.hair = bald ? 'bald' : R() < 0.16 + old * 0.2 ? 'crop' : pick(R, HAIR[P.rig].slice(0, a > 50 ? 4 : 7));
    P.recede = clamp((bald ? 0.7 : 0.1) + old * 0.5 * R() + R() * 0.2, 0, 1);
    P.beard = outfit ? weigh(R, ['none', 'thin', 'thick', 'chevron'], [2, 2, 3, 3]) : weigh(R, ['none', 'stubble', 'thin', 'thick', 'chevron', 'goatee', 'full', 'short'], [1.6, 1.6, 1.5, 2.2, 2.2, 0.8, 1.0, 1.6]);
    P.glasses = R() < 0.1 + old * 0.25;
    P.mark = R() < 0.12 && !west ? 'sandal' : null;
    // (his own hair and beard come with the face; a bare lip may have the moustache it would have here)
    if (P.photo) { P.hair = P.head; P.recede = 0; P.beard = FACES[P.head][0]; if (P.beard === 'none' && R() < 0.62) P.beard = R() < 0.5 ? 'thick' : 'chevron'; }
  } else {
    P.hair = pick(R, HAIR[P.rig]); P.recede = 0; P.beard = 'none';
    P.glasses = R() < 0.1;
    P.mark = R() < 0.42 ? 'bindi' : R() < 0.15 ? 'sandal' : null;
    P.bindi = pick(R, [0x8a1020, 0xb01424, 0x1a1012, 0x5a1030]);
    P.lip = R() * 0.5; if (west) P.mark = null;
    if (faith && faith !== 'h') P.mark = null;
    if (P.rig === 'girl' && !outfit && (faith ? faith === 'm' && !(child && child < 11) && R() < 0.94 : R() < 0.36)) { P.scarf = jitter(R, pick(R, SCARVES), 0.3); P.mark = null; }
  }
  if (faith && faith !== 'h' && s === 'm') P.mark = null;
  P.brows = { w: 0.7 + R() * 0.9, arch: R(), tilt: n(), gap: n(), len: 0.85 + R() * 0.25 };
  P.skinR = Math.floor(R() * 1e9);
  // the body
  P.height = s === 'm' ? 1.7 + n() * 0.115 : 1.565 + n() * 0.09;
  P.girth = clamp(n() * 0.8 + smooth(24, 45, a) * 0.35 - 0.1, -1, 1);
  P.belly = clamp(n() * 0.5 + smooth(28, 52, a) * (s === 'm' ? 0.7 : 0.45) * R(), 0, 1);
  P.broad = n();
  // the clothes
  if (outfit) { P.uniform = true; if (P.photo) P.untucked = false; P.top = { kind: s === 'm' ? 'shirt' : 'kurta', c: outfit.top, pat: 'plain' }; P.low = { c: outfit.bottom, pat: 'plain', kind: s === 'm' ? (P.photo ? 'loose' : 'trousers') : 'leggings' }; P.foot = 'shoes'; } else if (s === 'm') {
    const c = jitter(R, pick(R, SHIRTS), 0.35), kind = P.photo ? weigh(R, ['shirt', 'half', 'plain', 'tee', 'vee', 'hood'], [5.4, 2.6, 0.7 + old, a < 45 ? 1.6 : 0.3, a < 40 ? 0.7 : 0.1, a < 28 ? 0.25 : 0]) : weigh(R, ['shirt', 'half', 'plain', 'tee'], [2.4 - old, 4.5, west ? 0 : 2 + old * 3, a < 45 ? 2 : 0.4]);
    P.top = { kind, c, c2: jitter(R, pick(R, SHIRTS), 0.3), pat: kind === 'hood' ? 'plain' : kind === 'tee' || kind === 'vee' ? weigh(R, ['plain', 'stripe', 'bigcheck'], [6, 1.5, 0]) : weigh(R, ['plain', 'stripe', 'check', 'bigcheck', 'print', 'fine'], [4.2, 1.4, 1.8, 1.1, 1.2, 1.2]), k: R() };
    const w = R(), wrapped = west ? 0 : 0.24 + 0.5 * smooth(32, 62, a);
    if (w < wrapped * 0.68) P.low = { kind: 'mundu', c: pick(R, [0xf4f1e8, 0xf7f6f0, 0xefe8d6]), c2: pick(R, [0xb08a30, 0x8a1f2c, 0x1f5a3a, 0x23407a, 0x1a1a1c, 0xc85a1e, 0x6a2f7a]), pat: 'mundu', k: R(), fold: R() < 0.38 };
    else if (w < wrapped) P.low = { kind: 'lungi', c: pick(R, [0x2a4a8a, 0x1f5a4a, 0x6a2a3a, 0x3a2a5a, 0x2a2f3a, 0x7a5a2a, 0x2a6a8a, 0xb8b4a8]), c2: pick(R, [0xe8e4d8, 0x101218, 0xc8a040, 0xa03040]), pat: 'lungi', k: R(), fold: R() < 0.55 };
    else P.low = { kind: weigh(R, ['trousers', 'slacks', 'loose'], [3, 2.4, west ? 0 : 1.2]), c: jitter(R, pick(R, TROUSERS), 0.4), pat: 'plain' };
    // (over a kurta to the knees the cloth is let down: folded up to the knee too, it came out through the kurta)
    if (kind === 'plain') P.low.fold = false;
    P.untucked = !['tee', 'vee', 'hood'].includes(P.top.kind) && !(P.photo && P.top.kind === 'half' && P.low.kind !== 'mundu' && P.low.kind !== 'lungi') && (P.low.kind === 'mundu' || P.low.kind === 'lungi' || R() < 0.45);
    if (kind === 'plain') P.untucked = true;
    if (P.photo && kind === 'shirt' && !P.untucked) P.low.kind = 'loose';   // (tucked in: the trousers with the belt it goes into)
    P.foot = P.low.fold || P.low.kind === 'mundu' || P.low.kind === 'lungi' || R() < 0.55 ? 'sandals' : 'shoes';
  } else if (P.rig === 'woman') {
    const kasavu = R() < 0.16, c = kasavu ? 0xf3ecd8 : jitter(R, pick(R, SAREES), 0.4);
    P.top = { c, c2: kasavu ? pick(R, [0xc09a3a, 0xb8902c]) : pick(R, [0xc8a040, 0xd8b860, jitter(R, pick(R, SAREES), 0.3)]), c3: kasavu ? pick(R, [0x8a1f2c, 0x1f6a40, 0xb08a34, 0x23407a, 0xf3ecd8]) : R() < 0.5 ? c : jitter(R, pick(R, SAREES), 0.3), pat: kasavu ? 'kasavu' : weigh(R, ['plain', 'dots', 'flowers', 'check', 'stripe', 'buta'], [2, 1.5, 2, 1.2, 1, 1.6]), k: R() };
    P.low = { kind: 'saree', c };
  } else {
    P.top = { c: jitter(R, pick(R, KURTIS), 0.35), c2: jitter(R, pick(R, KURTIS), 0.3), pat: weigh(R, ['plain', 'dots', 'flowers', 'stripe', 'check', 'buta'], [2.4, 1.4, 2.4, 0.9, 0.8, 1.6]), k: R() };
    P.top.kind = 'kurta'; P.top.len = R(); if (west) P.bare = true;
    P.low = { kind: 'leggings', c: R() < 0.2 ? P.top.c2 : pick(R, LEGGINGS), pat: 'plain' }; P.foot = R() < 0.75 ? 'sandals' : 'shoes';
  }
  P.shoes = jitter(R, pick(R, SHOES), 0.4); P.shoe = SHOE[P.rig] ? pick(R, SHOE[P.rig]) : null;
  // how they are
  P.gait = { pace: (0.88 + R() * 0.28) * (1 - old * 0.25), phase: R() };
  P.temper = R(); P.chatty = R(); P.brave = R() * (s === 'm' ? 0.8 : 0.5) * (1 - old * 0.7);
  // a child: small, slight, a round face without a hair on it; in the school's colours on a school day
  if (child) {
    P.height = (0.76 + child * 0.059) * (0.97 + R() * 0.06) - (s === 'f' ? Math.max(0, child - 12) * 0.018 : 0); P.girth = -0.35 + R() * 0.4; P.belly = 0; P.broad = -1; P.beard = 'none'; P.grey = 0; P.recede = 0; P.glasses = R() < 0.07; P.mark = null; if (P.photo && s === 'm') P.hair = P.head;
    P.face.chinY = -0.7; P.face.jaw = -0.6; P.face.noseL = -0.6; P.face.noseW = -0.4; P.face.cheek = 0.7; P.brows.w = 0.6;
    if (school) { const two = seed % 3; if (s === 'm') { P.top = { kind: 'half', c: [0xe9eef4, 0xbfd4ea, 0xf1ead2][two], c2: 0xffffff, pat: 'plain', k: 0.5 }; P.low = { kind: 'slacks', c: [0x1f2c4d, 0x2a3440, 0x4a2f22][two], pat: 'plain' }; } else { P.top = { ...P.top, c: [0xdfe7f1, 0xc3d6ea, 0xeee6cc][two], c2: [0x1f2c4d, 0x2a3440, 0x6a2030][two], pat: 'plain' }; P.low = { ...P.low, c: [0x1f2c4d, 0x2a3440, 0x6a2030][two], pat: 'plain' }; } P.bag = [0x8a1c22, 0x1b4f8a, 0x2c6a3a, 0x3a3a40, 0xa8551c][seed % 5]; }
    if (FOLKS.on && s === 'm') { P.top.kind = seed % 5 === 1 && !school ? 'tee' : 'half'; P.low = { ...P.low, kind: 'slacks', fold: false }; P.untucked = false; P.glasses = false; if (P.top.kind === 'tee' && P.top.pat !== 'stripe') P.top.pat = 'plain'; P.shoe = 'nx_green'; }   // (the clothes there are for them: the men's are another game's now)
    P.child = child;
  }
  P.name = P.scarf !== undefined ? pick(R, VEILED) : pick(R, west ? (s === 'm' ? MEN_W : WOMEN_W) : s === 'm' ? MEN : WOMEN); P.initial = INITIALS[Math.floor(R() * INITIALS.length)];
  // how a woman wears her hair: plaited, in a bun or loose, some with jasmine in it (from the seed alone: nothing else of her moves)
  if (P.rig === 'girl' || P.rig === 'woman') { const h = (k) => (((seed | 0) * k) % 1 + 1) % 1, a = h(0.6180339887), old = P.rig === 'woman' || P.age > 45; P.do = P.uniform ? 'bun' : a < (old ? 0.48 : 0.22) ? 'bun' : a < (old ? 0.86 : 0.76) ? 'plait' : 'loose'; P.flowers = !P.uniform && P.do !== 'loose' && h(0.7548776662) < (old ? 0.3 : 0.2); }
  return P;
}

// one of the story's own: a person from a number, with what's settled about them put over it (look: { head, grey, beard,
// tone, top, low, ... })
export function castPerson({ seed, sex, age, look = {} }, opts = {}) {
  const { folk, ...own } = look, P = person(seed, { ...opts, sex, age, folk: false }); for (const [k, v] of Object.entries(own)) P[k] = v && typeof v === 'object' && !Array.isArray(v) ? { ...P[k], ...v } : v;
  P.cast = true; if (look.head && P.photo && P.sex === 'm') P.hair = P.head; return folk === false || opts.west ? P : giveFolk(P, { as: folk });
}

// how alike two people are at a glance: 0 = nothing in common, 1 = could be the same person
const dc = (a, b) => { const r = ((a >> 16) & 255) - ((b >> 16) & 255), g = ((a >> 8) & 255) - ((b >> 8) & 255), l = (a & 255) - (b & 255); return Math.sqrt(r * r * 0.3 + g * g * 0.59 + l * l * 0.11); };
const near = (d, full) => clamp(1 - d / full, 0, 1);
const PLAIN = { plain: 0, fine: 0, mundu: 0, kasavu: 0 };
export function alike(p, q) {
  if (p.sex !== q.sex) return 0;
  if (p.seed === q.seed) return 1;
  const tone = near(Math.hypot(p.tone[0] - q.tone[0], p.tone[1] - q.tone[1], p.tone[2] - q.tone[2]), 90);
  let face = 0; for (const k in p.face) face += (p.face[k] - q.face[k]) ** 2;
  const f = (p.head === q.head ? 0.35 : 0) + near(Math.sqrt(face), 2.4) * 0.45 + (p.beard === q.beard ? 0.2 : 0);
  const hair = p.scarf !== undefined || q.scarf !== undefined ? (p.scarf !== undefined && q.scarf !== undefined ? near(dc(p.scarf, q.scarf), 70) : 0) : (p.hair === q.hair ? 0.6 : 0) + near(Math.abs(p.grey - q.grey), 0.5) * 0.4;
  const body = near(Math.abs(p.height - q.height), 0.12) * 0.5 + near(Math.abs(p.girth - q.girth) + Math.abs(p.belly - q.belly), 0.9) * 0.5;
  if (p.uniform && q.uniform) return f * 0.45 + hair * 0.25 + tone * 0.15 + body * 0.15;   // (the same uniform: told apart by the rest)
  const top = near(dc(p.top.c, q.top.c), 70) * ((p.top.pat in PLAIN) === (q.top.pat in PLAIN) ? (p.top.pat === q.top.pat ? 1 : 0.7) : 0.4);
  const low = p.low.kind === q.low.kind ? near(dc(p.low.c, q.low.c), 70) : 0;
  return top * 0.34 + low * 0.12 + f * 0.24 + hair * 0.14 + tone * 0.08 + body * 0.08;
}

// Everyone about at the moment, and no two of them alike
export class Census {
  constructor() { this.about = new Map(); this.next = 1 + Math.floor(Math.random() * 1e6); this.tried = 0; }
  // a new person, unlike anyone about: the best of a few draws
  someone(opts = {}) {
    let best = null, bs = 2;
    for (let i = 0; i < 24; i++) {
      const p = person(this.next = (this.next + 1) | 0, opts); this.tried++;
      let s = 0; for (const q of this.about.values()) { const v = alike(p, q); if (v > s) { s = v; if (s >= bs) break; } }
      if (s < bs) { bs = s; best = p; }
      if (bs < 0.5) break;
    }
    best.alike = bs;
    // (nor two of one name)
    const taken = new Set(); for (const q of this.about.values()) if (q.sex === best.sex) taken.add(q.name);
    if (taken.has(best.name)) { const L = (opts.west ? (best.sex === 'm' ? MEN_W : WOMEN_W) : best.scarf !== undefined ? VEILED : best.sex === 'm' ? MEN : WOMEN).filter((n) => !taken.has(n)); if (L.length) best.name = L[Math.abs(best.seed) % L.length]; }
    this.about.set(best.seed, best);
    return best;
  }
  add(p) { if (p) this.about.set(p.seed, p); return p; }
  gone(p) { if (p) this.about.delete(p.seed); }
}

// ------------------------------------------------------------------------------------------------------- dressing
const tex = (c) => { const t = new THREE.Texture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 2; t.needsUpdate = true; return t; };

Object.assign(Wardrobe.prototype, {
  // what this person is made of: the pieces, each with its material, and the pictures to paint
  plan(P) {
    const pics = {}, L = [], rig = P.rig, W = this;
    if (P.folk) {   // (one of Trailbreak's people, dressed as they come: only a mundu or a lungi is wound round them here)
      if ((P.low.kind === 'mundu' || P.low.kind === 'lungi') && W.folk.has('clerk')) { pics.low = null; L.push({ name: 'Bottom', own: true, part: W.wrap(rig, P.low.fold ? 'mundu_fold' : 'mundu', [W.folk.base.get('clerk').parts.look], P.low.fold ? { y0: 0.985, y1: 0.47, clear: 0.014, flare: 0.02, folds: 0.008, lap: 0.012, rows: 11, snug: 4, legs: 0.96 } : { y0: 0.985, y1: 0.075, clear: 0.012, flare: 0.012, folds: 0.007, lap: 0.01, rows: 16, snug: 4, legs: 0.8 }), mat: (t) => ({ map: t.low, side: THREE.DoubleSide }) }); }
      return { L, pics };
    }
    const put = (name, part, mat, own = true) => { if (part) L.push({ name, part, mat, own }); };
    const tone = new THREE.Color(lin(P.tone[0]) / lin(REF[0]), lin(P.tone[1]) / lin(REF[1]), lin(P.tone[2]) / lin(REF[2]));
    const flat = new THREE.Color().setRGB(lin(P.tone[0]) * 0.92, lin(P.tone[1]) * 0.9, lin(P.tone[2]) * 0.88, THREE.LinearSRGBColorSpace);
    const hair = new THREE.Color(mixHex(P.hairCol, 0xbdbbb8, P.grey * 0.92));
    if (rig === 'woman') {
      const pc = (id, re, n = 0) => W.part(rig, id, re, n), src = (id, re, n = 0) => W._mesh(id, re, n)?.material, hd = P.head === 'kl_saree_pink' ? 'kl_saree' : P.head, F = FACES[hd], own = /^kl_saree/.test(P.head);
      const as = (ref) => new THREE.Color().setRGB(...[0, 1, 2].map((c) => clamp(lin(P.tone[c]) / lin(ref[c]), 0.3 - c * 0.03, 2.2)), THREE.LinearSRGBColorSpace);
      pics.saree = null; pics.face = 'face_' + hd; P.ref = F[1];
      put('Skin', pc(P.head, /AvatarHead/), (t) => ({ map: t.face, color: as(F[1]), roughness: 0.6 }));
      // (the body was made for its own model's head, whose neck goes down to the shoulders: with another's, that much of it too)
      if (!own) put('Neck', W.neck(rig), () => ({ map: src('kl_saree', /AvatarHead/)?.map, color: as(FACES.kl_saree[1]), roughness: 0.6 }));
      put('Lashes', pc(P.head, /Eyelash/), src(P.head, /Eyelash/), false);
      const two = W._mesh(P.head, /AvatarRightEyeball/); put('Eye', pc(P.head, /AvatarLeftEyeball/), src(P.head, /AvatarLeftEyeball/), false); put('Eye2', two ? pc(P.head, /AvatarRightEyeball/) : pc(P.head, /AvatarLeftEyeball/, 1), two ? src(P.head, /AvatarRightEyeball/) : src(P.head, /AvatarLeftEyeball/, 1), false);
      W._hairdo(P, rig, put, hair, [pc('kl_saree', /outfit/), pc('kl_saree', /AvatarBody/)]);
      if (P.glasses) put('Glasses', pc('kl_saree_pink', /glasses/), src('kl_saree_pink', /glasses/), false);
      put('Body', pc('kl_saree', /AvatarBody/), () => ({ map: src('kl_saree', /AvatarBody/)?.map, color: as(FACES.kl_saree[2]), roughness: 0.65 }));
      put('Saree', W.drape(rig, pc('kl_saree', /outfit/)), (t) => ({ cloth: true, map: t.saree, side: THREE.DoubleSide }));
      return { L, pics };
    }
    if (P.photo) return this._photo(P, L, pics, put, flat, hair);
    pics.face = P.sex === 'f' ? 'skin_f' : 'skin_m';
    const head = W.part(rig, P.head, /Wolf3D_Skin/), host = RIGS[rig].host;
    // (the old man's head has its picture upside down)
    if (P.head === 'kl_elder' && head && !head.up) { head.up = true; const uv = head.geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); }
    put('Skin', head, (t) => ({ map: t.face, color: tone, roughness: 0.62 }));
    // (the head's own eyes, set where its lids are: one model's in every head, they bulged out of the rest)
    const eyes = W._second(rig, P.head) ? P.head : host; put('Eye', W.part(rig, eyes, /Wolf3D_Eye/), W._eyes(eyes), false);
    put('Eye2', W._second(rig, eyes), W._eyes(eyes), false);
    if (P.hair !== 'bald' && P.hair !== 'crop') put('Hair', W.part(rig, P.hair, /Wolf3D_Hair/), () => ({ color: hair, roughness: 0.55, side: THREE.DoubleSide }));
    if (P.glasses) put('Glasses', W.part(rig, 'pmariano', /Glasses/), () => ({ color: 0x101012, roughness: 0.3 }));
    const T = TOPS[rig][P.top.kind], wrapped = P.low.kind === 'mundu' || P.low.kind === 'lungi', D = wrapped ? null : LOWS[rig][P.low.kind];
    put('Body', W.part(rig, T.body, /Wolf3D_Body/), () => ({ color: flat, roughness: 0.65 }));
    let top = W.part(rig, T.from, T.from === 'kl_elder' ? /Outfit_Bottom/ : /Outfit_Top/, T.nth || 0); if (T.cut && top) top = W.cutSleeves(rig, top);
    const lower = D && W.part(rig, D.from, /Outfit_Bottom/);
    if (P.top.pat !== 'plain') pics.top = T.cloth;
    const topM = (t) => (t.top ? { map: t.top, side: THREE.DoubleSide } : { color: P.top.c, map: W._cloth(T.cloth), side: THREE.DoubleSide });
    put('Top', top, topM);
    if (wrapped) {
      // (over the waist and hips the trousers of the same skeleton have)
      const hips = [W.part(rig, 'alex', /Outfit_Bottom/)].filter(Boolean), y1 = P.low.fold ? 0.5 : 0.09;
      pics.low = null;
      const cloth = W.wrap(rig, P.low.fold ? 'mundu_fold' : 'mundu', hips, { y0: 0.99, y1, flare: P.low.fold ? 0.034 : 0.012, folds: P.low.fold ? 0.009 : 0.007, lap: 0.012, rows: P.low.fold ? 9 : 14, legs: P.low.fold ? 0.96 : 0.8 });
      put('Bottom', P.untucked ? W.below(rig, cloth, (T.hem ?? 0.8) + 0.03) : cloth, (t) => ({ map: t.low, side: THREE.DoubleSide }));
      put('Legs', W.legs(rig, !P.low.fold), () => ({ color: flat, roughness: 0.65 }));
    } else {
      if (P.low.pat !== 'plain') pics.low = D.cloth;
      const hem = isGirl(rig) ? (P.top.len < 0.35 ? 0.55 : P.top.len < 0.75 ? 0.46 : 0.37) : T.hem ?? 0.8;
      put('Bottom', (isGirl(rig) && !P.bare) || P.untucked ? W.below(rig, lower, hem + 0.025) : lower, (t) => (t.low ? { map: t.low } : { color: P.low.c, map: W._cloth(D.cloth) }));
    }
    // the shirt hanging outside, or a kurta's skirt
    if ((isGirl(rig) && !P.bare) || (P.untucked && !T.hem)) {   // (a man's kurta hangs down of itself)
      const under = [top, wrapped ? W.part(rig, 'alex', /Outfit_Bottom/) : lower].filter(Boolean), long = isGirl(rig) ? (P.top.len < 0.35 ? 'k1' : P.top.len < 0.75 ? 'k2' : 'k3') : 'hem', y1 = { k1: 0.55, k2: 0.46, k3: 0.37, hem: 0.8 }[long];
      pics.skirt = null;
      put('Skirt', W.wrap(rig, long + (wrapped ? '_w' : ''), under, { y0: isGirl(rig) ? 1.09 : 1.03, y1, clear: wrapped ? 0.022 : 0.008, flare: isGirl(rig) ? 0.022 : 0.022, folds: isGirl(rig) ? 0.004 : 0.002, nf: 7, rows: isGirl(rig) ? 12 : 8, legs: isGirl(rig) ? 0.85 : 1 }), (t) => ({ map: t.skirt, side: THREE.DoubleSide }));
    }
    if (P.foot === 'sandals' || P.foot === 'bare') { pics.foot = null; put('Shoes', W.sandals(rig, P.shoe, P.foot === 'bare' ? 'bare' : P.skinR % 3 ? 'v' : 'x'), (t) => ({ map: t.foot, roughness: 0.65 })); } else put('Shoes', W.part(rig, P.shoe, /Outfit_Footwear|Shoes/), () => ({ color: P.shoes, roughness: 0.6 }));
    return { L, pics };
  },
  // hair of a colour: its picture is brown and dark already, so the colour's laid on by how far it is from that (black on
  // black it lost its strands, and its polish made plastic of it)
  _hair(m, c) { const o = m.clone(), k = 2.6; o.color.setRGB(Math.min(1.6, c.r * k + 0.05), Math.min(1.6, c.g * k + 0.045), Math.min(1.6, c.b * k + 0.045), THREE.LinearSRGBColorSpace); o.roughness = 0.78; o.metalness = 0; o.envMapIntensity = 0.35; return o; },
  // somebody with a photographed face: their skin's tone put on it by how far it is from the photograph's own; the clothes'
  // folds from the models' relief, their colour and pattern dyed on
  _photo(P, L, pics, put, flat, hair) {
    const W = this, rig = P.rig, girl = isGirl(rig), src = (id, re, n = 0) => W._mesh(id, re, n)?.material, F = FACES[P.head] || FACES.kl_saree;
    const tint = (ref) => new THREE.Color().setRGB(...[0, 1, 2].map((c) => clamp(lin(P.tone[c]) / lin(ref[c]), 0.3 - c * 0.03, 2.2)), THREE.LinearSRGBColorSpace), bump = (id, re, k = 1) => { const m = W.fine && src(id, re); return m?.normalMap ? { normalMap: m.normalMap, normalScale: new THREE.Vector2(k, k) } : {}; };
    pics.face = 'face_' + P.head; P.ref = F[1];
    put('Skin', W.part(rig, P.head, /AvatarHead/), (t) => ({ map: t.face, color: tint(F[1]), roughness: 0.58, ...bump(P.head, /AvatarHead/, 0.8) }));
    put('Lashes', W.part(rig, P.head, /Eyelash/), src(P.head, /Eyelash/), false);
    // (two balls: in some of the models both of one material)
    const two = W._mesh(P.head, /AvatarRightEyeball/); put('Eye', W.part(rig, P.head, /AvatarLeftEyeball/), src(P.head, /AvatarLeftEyeball/), false); put('Eye2', two ? W.part(rig, P.head, /AvatarRightEyeball/) : W.part(rig, P.head, /AvatarLeftEyeball/, 1), two ? src(P.head, /AvatarRightEyeball/) : src(P.head, /AvatarLeftEyeball/, 1), false);
    if (P.scarf !== undefined) put('Scarf', W.scarf(rig, [W.part(rig, TOPS[rig][P.top.kind].from, /outfit_top/), W.part(rig, TOPS[rig][P.top.kind].body, /AvatarBody/)]), () => ({ color: P.scarf, map: W._folds(), roughness: 0.82, side: THREE.DoubleSide }));
    else if (girl) W._hairdo(P, rig, put, hair, [W.part(rig, TOPS[rig][P.top.kind].from, /outfit_top/), W.part(rig, TOPS[rig][P.top.kind].body, /AvatarBody/)]);
    if (P.glasses) { const g = girl ? 'kl_office' : P.seed & 1 ? 'nx_dj' : 'nx_casual'; put('Glasses', W.part(rig, g, /glasses/), src(g, /glasses/), false); }
    const T = TOPS[rig][P.top.kind], wrapped = P.low.kind === 'mundu' || P.low.kind === 'lungi', D = wrapped ? null : LOWS[rig][P.low.kind];
    P.top.ppc = T.ppc; P.top.fall = 0;
    const body = W.part(rig, T.body, /AvatarBody/);
    put('Body', P.foot !== 'shoes' ? W.noAnkles(rig, body) : body, () => ({ map: src(T.body, /AvatarBody/)?.map, color: tint(FACES[T.body][2]), roughness: 0.62 }));
    const top = W.part(rig, T.from, /outfit_top/), lower0 = D && W.part(rig, D.from, /outfit_bottom/), lower = P.foot !== 'shoes' ? W.cuff(rig, lower0) : lower0, hips = W.part(rig, girl ? 'kl_modern' : 'nx_green', /outfit_bottom/);
    const hang = girl ? !P.bare : P.untucked && (P.top.kind === 'shirt' || P.top.kind === 'plain'), long = girl ? (P.top.len < 0.35 ? 'k1' : P.top.len < 0.75 ? 'k2' : 'k3') : T.long ? 'long' : 'hem', y1 = { k1: 0.55, k2: 0.46, k3: 0.37, hem: 0.8, long: 0.5 }[long];
    if (P.top.pat !== 'plain') pics.top = T.cloth;
    put('Top', hang ? W.tails(rig, top, 0.09) : wrapped ? W.tails(rig, top) : top, (t) => ({ cloth: true, ...(t.top ? { map: t.top } : { color: P.top.c, map: W._cloth(T.cloth) }), side: THREE.DoubleSide, ...bump(T.from, /outfit_top/) }));
    if (wrapped) {
      pics.low = null; const cloth = W.wrap(rig, P.low.fold ? 'mundu_fold' : 'mundu', [hips].filter(Boolean), { y0: 1.0, y1: P.low.fold ? 0.5 : 0.09, flare: P.low.fold ? 0.034 : 0.012, folds: P.low.fold ? 0.009 : 0.007, lap: 0.012, rows: P.low.fold ? 9 : 14, legs: P.low.fold ? 0.96 : 0.8 });
      // (from under the hem of what hangs over it: up to the waist, a T-shirt came through the cloth)
      put('Bottom', W.below(rig, cloth, (hang ? y1 : W.hem(rig, top)) + 0.03, hang ? undefined : 0), (t) => ({ map: t.low, side: THREE.DoubleSide }));
      put('Legs', W.legs(rig, !P.low.fold), () => ({ color: flat, roughness: 0.65 }));
    } else put('Bottom', hang ? W.below(rig, lower, y1 + 0.025) : P.low.kind === 'loose' && P.top.kind === 'shirt' ? lower : W.below(rig, lower, W.hem(rig, top) + 0.035), () => ({ color: P.low.c, map: W._cloth(D.cloth), ...bump(D.from, /outfit_bottom/) }));
    if (hang) {
      const y0 = W.hem(rig, top) + 0.1;   // (from above its own hem, or where it was gathered into a belt: in one piece, straight down from the chest)
      pics.skirt = null; P.top.fall = y0 - y1;
      put('Skirt', W.wrap(rig, long + (wrapped ? '_w' : ''), [top, girl ? null : wrapped ? hips : lower].filter(Boolean), { y0, y1, snug: 4, clear: wrapped ? 0.02 : 0.006, flare: girl ? 0.03 : T.long ? 0.022 : 0.01, folds: girl ? 0.004 : 0.002, nf: 7, rows: girl || T.long ? 14 : 10, legs: girl || T.long ? 0.85 : 1 }), (t) => ({ cloth: true, map: t.skirt, side: THREE.DoubleSide }));
    }
    const shoe = P.uniform && !girl ? 'nx_casual' : P.shoe;
    if (P.foot === 'sandals' || P.foot === 'bare') { pics.foot = null; put('Shoes', W.sandals(rig, girl ? 'kl_modern' : 'nx_hoodie', P.foot === 'bare' ? 'bare' : P.skinR % 3 ? 'v' : 'x'), (t) => ({ map: t.foot, roughness: 0.65 })); } else put('Shoes', W.part(rig, shoe, /outfit_shoes/), src(shoe, /outfit_shoes/), false);
    return { L, pics };
  },
  _frameOf(rig) { return { f: rig.f, u: rig.u, eye: rig.eye.toArray() }; },
  // This person's own shapes and pictures, made in the worker: resolves once they're there (then dress() is quick)
  ready(P) {
    if (P.made) return Promise.resolve(P);
    if (P.making) return P.making;
    if (P.folk && !this.folk.has(P.folk) && !P.lost) return (P.making = this.folk.load(P.folk).then((b) => { P.making = null; if (!b) { P.lost = true; this.settle(P); } return this.ready(P); }));
    const w = this._worker(), plan = this.plan(P);
    if (P.folk && !P.shaped) return (P.making = this.folk.shape(P.folk, P.genes = genesOf(P), this._under(P, plan)).then((s) => { P.making = null; P.shaped = { ...s, k: P.folk }; return this.ready(P); }, () => { P.making = null; P.shaped = {}; return this.ready(P); }));
    if (P.folk && !plan.L.length) { P.made = { plan, pics: {}, geos: {} }; return Promise.resolve(P); }
    if (!w) { this._now(P, plan); return Promise.resolve(P); }
    const id = ++this._id, keys = P.folk ? [] : [...new Set(plan.L.filter((l) => l.own).map((l) => l.part.key))];
    if (!P.folk) for (const l of plan.L) if (l.own && !this._sent.has(l.part.key)) { this._sent.add(l.part.key); w.postMessage({ part: l.part.key, pos: l.part.geo.attributes.position.array, nor: l.part.geo.attributes.normal.array }); }
    return (P.making = new Promise((res) => {
      this._jobs.set(id, (r) => { P.making = null; if (r.error || P.made) { if (!P.made) this._now(P, plan); } else P.made = { plan, pics: r.pics, geos: r.geos }; res(P); });
      const { made, making, alike: like, shaped, genes, ...plain } = P; void made; void making; void like; void shaped; void genes;
      w.postMessage({ id, P: plain, rig: this._frameOf(this.rig(P.rig)), pics: plan.pics, geos: keys, size: this.size });
    }));
  },
  _now(P, plan = this.plan(P)) {
    const geos = {}; if (!P.folk) for (const l of plan.L) if (l.own) geos[l.part.key] = [l.part.geo.attributes.position.array, l.part.geo.attributes.normal.array];
    const r = make(P, this._frameOf(this.rig(P.rig)), { pics: plan.pics, geos }, this.pic, this.size);
    P.made = { plan, ...r };
  },
  // (from where to where what's wound round them covers them)
  _under(P, plan) { return P.folk && plan.L.length ? [(P.low.fold ? 0.56 : 0.3) * this.rig(P.rig).u, 0.99 * this.rig(P.rig).u] : null; },
  // (whoever's own model isn't in is made from one that is; nobody of theirs at all, from parts as before)
  settle(P) { if (P.folk && !this.folk?.has(P.folk)) { const k = this.folk?.any(P); if (k) { P.folk = k; P.head = P.hair = `folk_${k}`; } else unFolk(P); P.made = null; } return P; },
  _worker() {
    if (this._w !== undefined) return this._w;
    this._w = null; this._jobs = new Map(); this._sent = new Set(); this._id = 0;
    try {
      if (typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap === 'undefined' || !new OffscreenCanvas(1, 1).getContext('2d')) return null;
      const w = new Worker(new URL('./PeoplePaint.js', import.meta.url), { type: 'module' });
      const fail = () => { this._w = null; for (const j of this._jobs.values()) j({ error: 'worker' }); this._jobs.clear(); };
      w.onmessage = ({ data }) => { const j = this._jobs.get(data.id); this._jobs.delete(data.id); j?.(data); };
      w.onerror = fail; w.onmessageerror = fail;
      Promise.all(Object.entries(this.pic || {}).map(async ([k, im]) => [k, await createImageBitmap(im)])).then((l) => w.postMessage({ pic: Object.fromEntries(l) })).catch(fail);
      this._w = w;
    } catch { this._w = null; }
    return this._w;
  },
  _cloth(n) {
    const C = (this._cl ||= {});
    if (!n || !this.pic?.[n]) return (C.white ||= (() => { const c = canvas(4), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 4, 4); return tex(c); })());
    return (C[n] ||= tex(this.pic[n]));
  },
  // the pieces as meshes on a skeleton: { meshes, own } (own: what's freed with the person)
  dress(P, skeleton, shadow = true) {
    if (!P.made) this._now(P);
    const { plan, pics, geos } = P.made, own = [], t = {}, white = this._cloth(null), G = P.folk ? P.genes || genesOf(P) : null, shape = P.shaped?.k === P.folk && P.folk ? P.shaped : null, rig = G && this.rig(P.rig), F = G && this.folk.make(P.folk, G, skeleton, rig, shadow, this._under(P, plan), shape); P.shaped = P.genes = null;
    for (const k in pics) own.push(t[k] = tex(pics[k]));
    const meshes = plan.L.map((l) => {
      let geo = l.part.geo, m = l.mat;
      if (l.own) {
        geo = new THREE.BufferGeometry(); const src = l.part.geo;
        for (const k in src.attributes) if (k !== 'position') geo.setAttribute(k, src.attributes[k]);
        geo.setIndex(src.index); geo.setAttribute('position', new THREE.BufferAttribute(F ? stout(src.attributes.position.array, rig.at, G) : geos[l.part.key], 3)); own.push(geo);
      }
      // (cloth has no shine: lit from inside, through a sleeve or a neck, it glinted white)
      if (typeof m === 'function') { m = m(t); if (!m.isMaterial) { const { cloth, ...q } = m; m = cloth ? new THREE.MeshLambertMaterial({ map: white, ...q }) : new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, map: white, ...q }); } own.push(m); }
      const o = new THREE.SkinnedMesh(geo, m); o.name = l.name; o.castShadow = shadow; o.frustumCulled = false; o.bind(skeleton, _I);
      return o;
    });
    P.made = null;   // (the pictures are the meshes' now: dressed again, they're made again)
    return F ? { meshes: [...F.meshes, ...meshes], own, drop: F.drop, folk: F } : { meshes, own };
  },
  // (The pieces' shared attributes stay on the GPU: only the shape of the face and figure was this person's. Taken off
  // the geometry first, or three.js frees them along with it)
  undress(d) {
    for (const m of d.meshes) m.removeFromParent(); d.drop?.();
    for (const o of d.own) { if (o.isBufferGeometry) { for (const k in o.attributes) if (k !== 'position') delete o.attributes[k]; o.index = null; } o.dispose(); }
  },
  _second(rig, id) { const ms = []; this.M.get(id).scene.traverse((o) => { if (o.isSkinnedMesh && /Wolf3D_Eye/.test(o.material.name)) ms.push(o); }); return ms.length < 2 ? null : this.part(rig, id, /Wolf3D_Eye/, 1); },
  // (dark brown eyes, and the whites not paper white: under the lids and lashes they're in shade)
  _eyes(id) { return (this._em ||= {})[id] ||= Object.assign(new THREE.MeshStandardMaterial({ map: (this._mesh('jake', /Wolf3D_Eye/) || this._mesh(id, /Wolf3D_Eye/)).material.map, roughness: 0.3, metalness: 0 }), { color: new THREE.Color(0.6, 0.54, 0.5) }); },
  // a new skeleton for this person: { rig, root, skeleton }
  frame(P) {
    this.settle(P); const rig = this.rig(P.rig); if (!rig) return null;
    const root = rig.model.scene.clone(true), by = {}; root.traverse((o) => { if (o.isBone) by[clean(o.name)] ||= o; });
    // (what hangs has bones of its own, outside the figure: Sway puts them where they are, in the world)
    for (const w of rig.sway) { const b = by[w.n] = new THREE.Bone(); b.name = w.n; b.sway = true; b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; }
    return { rig, root, skeleton: new THREE.Skeleton(rig.names.map((n) => by[n]), rig.inv) };
  },
});
const _I = new THREE.Matrix4();
