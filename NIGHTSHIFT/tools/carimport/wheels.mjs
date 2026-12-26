// Puts the vehicle models' wheels right, in their files (once per freshly imported model; then the manifest's wheel list
// and fingerprints are written again). wheelcheck.mjs says what is wrong.
//   node tools/carimport/wheels.mjs [model ...]
// What it does, model by model (FIX below):
//   take    tyres and rims the importer left in the body go to their wheel, so they turn and steer with it
//   add     a wheel the model has but nobody cut out (an autorickshaw's front one)
//   copy    a whole, good wheel stands in for a broken one (the Thar's front pair, a five-axle lorry's others)
//   level   a motorcycle modelled with its back wheel in the air is let down onto it
//   all     every tyre stands on the ground
import { NodeIO, Accessor } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { weldPrimitive, simplifyPrimitive } from '@gltf-transform/functions'; import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { stampModels } from './stamp.mjs';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..'), dir = path.join(root, 'public/assets/models/cars'), manFile = path.join(root, 'public/assets/models/manifest.json');
await MeshoptDecoder.ready; await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

const FIX = {
  kl_auto: (M) => { M.wheel('F', [0, 0.2247, 1.066]); M.take('F', 0.24, -0.08, 0.08); },
  kl_ksrtc: (M) => { M.take('RL', 0.5, 0.5, 1.24); M.take('RR', 0.5, -1.29, -0.55); },
  kl_pvtbus: (M) => { M.take('RL', 0.485, 0.35, 1.0); M.take('RR', 0.485, -1.03, -0.4); },
  traffic_bus: (M) => { M.take('RL', 0.52, 0.5, 1.2); M.take('RR', 0.52, -1.2, -0.5); },
  traffic_truck: (M) => { M.take('RL', 0.49, 0.6, 1.2); M.take('RR', 0.49, -1.2, -0.6); },
  // (tyres left in the body, sunk in the road; the front pair steered; one side's wheels, turned round, are the other's)
  lamborghini_centenario: (M) => {
    for (const [q, r, x0, x1] of [['F', 0.385, 0.57, 1.115], ['R', 0.385, 0.66, 1.02]]) { M.take(q + 'L', r, x0, x1); M.cut(q + 'R', r, -x1, -x0); }
    M.straighten('FL', -20.6); for (const q of ['F', 'R']) { M.thin(q + 'L', 0.7, 0.12); M.turned(q + 'L', q + 'R'); } M.lift();
  },
  // (its tyres are made of pieces, and were left on the body; there's nothing in it to sit on)
  kl_thar: (M) => {
    for (const [q, x0, x1] of [['FL', 0.6, 1.02], ['FR', -1.02, -0.6], ['RL', 0.58, 0.98], ['RR', -0.98, -0.58]]) M.take(q, 0.45, x0, x1, /tyre|rim/);
    M.boxes('seat_cloth', [0.028, 0.028, 0.03], 0.9, [...[-0.36, 0.36].flatMap((x) => [[[x, 0.8, -0.06], [0.24, 0.08, 0.25], -6], [[x, 1.1, -0.36], [0.23, 0.31, 0.07], 12], [[x, 1.45, -0.44], [0.13, 0.08, 0.05], 10]]), [[0, 0.82, -1.02], [0.56, 0.08, 0.22]], [[0, 1.1, -1.27], [0.56, 0.26, 0.06], 8]]);
    M.boxes('dash_plastic', [0.02, 0.02, 0.022], 0.7, [[[0, 0.97, 0.64], [0.69, 0.12, 0.17]], [[-0.36, 1.08, 0.62], [0.19, 0.05, 0.1]], [[0, 0.78, 0.2], [0.09, 0.14, 0.4]]]); M.lift();
  },
  // (five axles, two of them steering; twin tyres on the three at the back. The importer kept one wheel of each of two
  // rear axles and simplified the rest into crumpled discs)
  kl_lorry: (M) => {
    M.drop([-0.7, 0, -4.4], [0.7, 0.6, -3.75], /4SG$/); // (two loose discs dragging at the tail)
    const Z = { F: 3.13, F2: 1.643, R: -0.56, R2: -1.534, R3: -2.534 };
    for (const [s, sg] of [['L', 1], ['R', -1]]) {
      M.keep('F' + s, 'front' + s); M.keep('R' + s, 'rear' + s);
      for (const a in Z) { const q = a + s; if (!M.has(q)) M.wheel(q, [1.182 * sg, 0.4416, Z[a]]); M.at(q, [1.182 * sg, 0.4416, Z[a]]); M.cut(q, 0.47, sg > 0 ? 0.77 : -1.34, sg > 0 ? 1.34 : -0.77); M.use(q, (a[0] === 'F' ? 'front' : 'rear') + s); if (a[0] === 'R') M.use(q, 'rear' + s, [-0.262 * sg, 0, 0], /1SG$/); }
    }
  },
  // (a Tata Ace has narrow tyres out at its corners, not fat ones in under the middle)
  kl_minitruck: (M) => { for (const [q, sg] of [['FL', 1], ['FR', -1], ['RL', 1], ['RR', -1]]) { const h = M.hub(q); M.cut(q, 0.2, sg > 0 ? 0.4 : -0.85, sg > 0 ? 0.85 : -0.4); M.at(q, [0.6 * sg, h[1], h[2]]); M.slim(q, 0.66); } },
  kl_bullet: (M) => { M.level(); M.tyre('F', /SEAT/, 0.272, 0.05); M.tyre('R', /SEAT/, 0.25, 0.055); },
  ducati_panigale_v4r: (M) => M.level(),
};

const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const pt = (M, e) => [M[0] * e[0] + M[4] * e[1] + M[8] * e[2] + M[12], M[1] * e[0] + M[5] * e[1] + M[9] * e[2] + M[13], M[2] * e[0] + M[6] * e[1] + M[10] * e[2] + M[14]];
const dirn = (M, e) => { const v = [M[0] * e[0] + M[4] * e[1] + M[8] * e[2], M[1] * e[0] + M[5] * e[1] + M[9] * e[2], M[2] * e[0] + M[6] * e[1] + M[10] * e[2]], l = Math.hypot(...v) || 1; return v.map((q) => q / l); };
const spinOf = (w) => w.listChildren().find((n) => /^spin/.test(n.getName()));
const inBody = (n) => { for (let p = n; p; p = p.getParentNode()) if (/^(spin|fixed|door_)/.test(p.getName())) return false; return true; };

class Model {
  constructor(doc, lod, log) { this.doc = doc; this.lod = lod; this.log = log; this.kept = {}; this.buf = doc.getRoot().listBuffers()[0]; }
  node(q) { return this.lod.listChildren().find((n) => n.getName() === 'wheel_' + q); }
  has(q) { return !!this.node(q); }
  hub(q) { return this.node(q).getTranslation(); }
  wheel(q, at) { const d = this.doc, w = d.createNode('wheel_' + q).setTranslation(at).addChild(d.createNode('spin')).addChild(d.createNode('fixed')); this.lod.addChild(w); }
  at(q, at) { this.node(q).setTranslation(at); }
  // the triangles wholly inside the wheel's cylinder, out of the body: dropped, or handed to the wheel
  _cylinder(q, r, x0, x1, keep, only = null) {
    const h = this.hub(q), out = []; let n = 0;
    this.lod.traverse((nd) => { const me = nd.getMesh(); if (!me || !inBody(nd)) return; const M = nd.getWorldMatrix();
      for (const p of me.listPrimitives()) {
        if (only && !only.test(p.getMaterial()?.getName() || '')) continue;
        const A = p.getAttribute('POSITION'), N = A.getCount(), I = p.getIndices()?.getArray() || Uint32Array.from({ length: N }, (_, i) => i), e = [], ok = new Uint8Array(N);
        for (let i = 0; i < N; i++) { A.getElement(i, e); const v = pt(M, e); ok[i] = v[0] >= x0 && v[0] <= x1 && Math.hypot(v[1] - h[1], v[2] - h[2]) <= r ? 1 : 0; }
        const mine = [], rest = [];
        for (let t = 0; t < I.length; t += 3) (ok[I[t]] && ok[I[t + 1]] && ok[I[t + 2]] ? mine : rest).push(I[t], I[t + 1], I[t + 2]);
        if (!mine.length) continue;
        n += mine.length / 3;
        if (keep) out.push(this._part(p, mine, M, h));
        if (rest.length) p.setIndices(this.doc.createAccessor().setType(Accessor.Type.SCALAR).setBuffer(this.buf).setArray(N < 65535 ? Uint16Array.from(rest) : Uint32Array.from(rest)));
        else me.removePrimitive(p);
      } });
    return { out, n };
  }
  // those corners as a drawing of their own, about the hub
  _part(p, idx, M, h) {
    const map = new Map(), ix = idx.map((i) => { let k = map.get(i); if (k === undefined) map.set(i, k = map.size); return k; }), src = [...map.keys()], np = this.doc.createPrimitive().setMaterial(p.getMaterial());
    for (const sem of p.listSemantics()) {
      const A = p.getAttribute(sem), sz = A.getElementSize(), own = sem === 'POSITION' || sem === 'NORMAL', arr = own ? new Float32Array(src.length * 3) : new (A.getArray().constructor)(src.length * sz), e = [], raw = A.getArray();
      src.forEach((i, k) => { if (own) { A.getElement(i, e); const v = sem === 'POSITION' ? pt(M, e).map((c, a) => c - h[a]) : dirn(M, e); arr.set(v, k * 3); } else for (let a = 0; a < sz; a++) arr[k * sz + a] = raw[i * sz + a]; });
      np.setAttribute(sem, this.doc.createAccessor().setType(A.getType()).setBuffer(this.buf).setNormalized(own ? false : A.getNormalized()).setArray(arr));
    }
    return np.setIndices(this.doc.createAccessor().setType(Accessor.Type.SCALAR).setBuffer(this.buf).setArray(src.length < 65535 ? Uint16Array.from(ix) : Uint32Array.from(ix)));
  }
  take(q, r, x0, x1, only) { const { out, n } = this._cylinder(q, r, x0, x1, true, only), s = spinOf(this.node(q)); out.forEach((p, i) => s.addChild(this.doc.createNode('spin_t' + i).setMesh(this.doc.createMesh().addPrimitive(p)))); this.log.push(`${this.lod.getName()} ${q}: ${n} triangles from the body`); }
  cut(q, r, x0, x1) { const { n } = this._cylinder(q, r, x0, x1, false); this.log.push(`${this.lod.getName()} ${q}: ${n} broken triangles dropped`); }
  _clear(w) { for (const g of w.listChildren()) for (const c of g.listChildren()) c.dispose(); }
  copy(from, to) { const src = spinOf(this.node(from)).listChildren(), w = this.node(to); this._clear(w); const s = spinOf(w); for (const c of src) s.addChild(this.doc.createNode(c.getName()).setMesh(c.getMesh()).setMatrix(c.getMatrix())); this.log.push(`${this.lod.getName()} ${to}: the ${from} wheel`); }
  // the same wheel turned round, for the other side
  turned(from, to) { this.copy(from, to); for (const c of spinOf(this.node(to)).listChildren()) c.setMatrix(mul([-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1], c.getMatrix())); }
  // fewer triangles in a wheel, near model and far
  thin(q, k0, k1) { const k = this.lod.getName() === 'lod0' ? k0 : k1; let a = 0, b = 0; for (const g of this.node(q).listChildren()) for (const c of g.listChildren()) for (const p of c.getMesh()?.listPrimitives() || []) { a += p.getIndices().getCount() / 3; weldPrimitive(p); simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: k, error: k < 0.3 ? 0.03 : 0.004 }); b += p.getIndices().getCount() / 3; } this.log.push(`${this.lod.getName()} ${q}: ${a} triangles, now ${b}`); }
  drop(lo, hi, mat) { let n = 0; this.lod.traverse((nd) => { const me = nd.getMesh(); if (!me || !inBody(nd)) return; const M = nd.getWorldMatrix(); for (const p of me.listPrimitives()) { if (!mat.test(p.getMaterial().getName())) continue; const A = p.getAttribute('POSITION'), e = [], I = p.getIndices().getArray(), ok = (i) => { A.getElement(i, e); const v = pt(M, e); return v.every((c, a) => c >= lo[a] && c <= hi[a]); }, rest = []; for (let t = 0; t < I.length; t += 3) if (ok(I[t]) && ok(I[t + 1]) && ok(I[t + 2])) n++; else rest.push(I[t], I[t + 1], I[t + 2]); if (rest.length) p.setIndices(this.doc.createAccessor().setType(Accessor.Type.SCALAR).setBuffer(this.buf).setArray(I.constructor.from(rest))); else me.removePrimitive(p); } }); this.log.push(`${this.lod.getName()}: ${n} loose triangles dropped`); }
  // the body (all but the wheels) raised so its tyres, wherever they were in it, stand on the ground
  lift() { const L = this.lead, f = L.kept.f ??= -(L.low('FL') + L.low('FR')) / 2, r = L.kept.r ??= -(L.low('RL') + L.low('RR')) / 2, zf = this.hub('FL')[2], zr = this.hub('RL')[2]; this._body(-Math.atan2(f - r, zf - zr), zf, f); for (const q of ['FL', 'FR', 'RL', 'RR']) { const h = this.hub(q); h[1] += q[0] === 'F' ? f : r; this.at(q, h); } this.log.push(`${this.lod.getName()}: raised ${(f * 1000).toFixed(0)} mm in front, ${(r * 1000).toFixed(0)} mm at the back`); }
  keep(q, name) { const w = this.node(q); this.kept[name] = spinOf(w).listChildren().map((c) => ({ mesh: c.getMesh(), m: c.getMatrix() })); this._clear(w); }
  use(q, name, off = [0, 0, 0], only) { const s = spinOf(this.node(q)); for (const { mesh, m } of this.kept[name]) { if (only && !mesh.listPrimitives().every((p) => only.test(p.getMaterial().getName()))) continue; const k = [...m]; for (let a = 0; a < 3; a++) k[12 + a] += off[a]; s.addChild(this.doc.createNode('spin_u').setMesh(mesh).setMatrix(k)); } }
  slim(q, k) { for (const g of this.node(q).listChildren()) for (const c of g.listChildren()) c.setMatrix(mul([k, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], c.getMatrix())); }
  points(q, only) { const w = this.node(q), P = [], e = []; spinOf(w).traverse((n) => { const me = n.getMesh(); if (!me) return; const M = n.getWorldMatrix(); for (const p of me.listPrimitives()) { if (only && !only.test(p.getMaterial().getName())) continue; const A = p.getAttribute('POSITION'); for (let i = 0; i < A.getCount(); i++) { A.getElement(i, e); P.push(pt(M, e)); } } }); return P; }
  // a wheel modelled steered: the axle is the way its corners spread least, on the ground plane; turned back to straight
  straighten(q, deg) {
    const P = this.points(q), h = this.hub(q); let xx = 0, zz = 0, xz = 0, mx = 0, mz = 0; for (const p of P) { mx += p[0] / P.length; mz += p[2] / P.length; } for (const p of P) { const x = p[0] - mx, z = p[2] - mz; xx += x * x; zz += z * z; xz += x * z; }
    let a = 0.5 * Math.atan2(2 * xz, xx - zz) + Math.PI / 2; while (a > Math.PI / 2) a -= Math.PI; while (a < -Math.PI / 2) a += Math.PI; if (deg !== undefined) a = deg / 57.29578; // the axle's angle from X towards Z
    const c = Math.cos(a), s = Math.sin(a); for (const g of this.node(q).listChildren()) for (const n of g.listChildren()) n.setMatrix(mul([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1], n.getMatrix()));
    this.log.push(`${this.lod.getName()} ${q}: straightened ${(a * 57.3).toFixed(1)} deg`); void h;
  }
  low(q) { let lo = 9; for (const p of this.points(q)) if (p[1] < lo) lo = p[1]; return lo; }
  // boxes with round edges, of one material, on the body (seats and a dashboard where the model has none): [middle, half size, tilt back (degrees)]
  boxes(name, rgb, rough, list) {
    const n = this.lod.getName() === 'lod0' ? 7 : 3, P = [], N = [], T = [], I = [];
    for (const [c, h, tilt = 0] of list) { const r = Math.min(...h) * 0.8, ct = Math.cos(-tilt / 57.3), st = Math.sin(-tilt / 57.3); for (const [a, b, d, sg] of [[0, 1, 2, 1], [0, 1, 2, -1], [1, 2, 0, 1], [1, 2, 0, -1], [2, 0, 1, 1], [2, 0, 1, -1]]) { const base = P.length / 3; for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
      const f = (k, H) => { const u = k / n * 2 - 1, q = (H - r) / H; return Math.sign(u) * (Math.abs(u) < 0.5 ? Math.abs(u) * 2 * q : q + (Math.abs(u) - 0.5) * 2 * (1 - q)); }, v = [0, 0, 0]; v[a] = f(i, h[a]) * h[a]; v[b] = f(j, h[b]) * h[b]; v[d] = sg * h[d]; const k = v.map((q, w) => Math.max(-(h[w] - r), Math.min(h[w] - r, q))), m = v.map((q, w) => q - k[w]), l = Math.hypot(...m) || 1, nn = m.map((q) => q / l), p = k.map((q, w) => q + nn[w] * r);
      P.push(c[0] + p[0], c[1] + p[1] * ct - p[2] * st, c[2] + p[1] * st + p[2] * ct); N.push(nn[0], nn[1] * ct - nn[2] * st, nn[1] * st + nn[2] * ct); T.push(0, 0); } for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const o = base + i * (n + 1) + j; if (sg > 0) I.push(o, o + n + 1, o + 1, o + 1, o + n + 1, o + n + 2); else I.push(o, o + 1, o + n + 1, o + 1, o + n + 2, o + n + 1); } } }
    const acc = (t, arr) => this.doc.createAccessor().setType(t).setBuffer(this.buf).setArray(arr), R = this.doc.getRoot(), m = R.listMaterials().find((q) => q.getName() === name) || this.doc.createMaterial(name).setBaseColorFactor([...rgb, 1]).setMetallicFactor(0).setRoughnessFactor(rough);
    const p = this.doc.createPrimitive().setMaterial(m).setAttribute('POSITION', acc('VEC3', Float32Array.from(P))).setAttribute('NORMAL', acc('VEC3', Float32Array.from(N))).setAttribute('TEXCOORD_0', acc('VEC2', Float32Array.from(T))).setIndices(acc('SCALAR', Uint16Array.from(I))); this.lod.addChild(this.doc.createNode(name).setMesh(this.doc.createMesh(name).addPrimitive(p))); this.log.push(`${this.lod.getName()}: ${name}, ${list.length} pieces`);
  }
  // everything on the body turned nose-up by a about the ground at z0, and raised
  _body(a, z0, up, wheels) {
    const c = Math.cos(a), s = Math.sin(a), L = mul([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, up, z0, 1], mul([1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0, 0, 0, 0, 1], [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, -z0, 1]));
    for (const n of this.lod.listChildren()) { const wh = /^wheel_/.test(n.getName()); if (wh && !wheels) continue; if (wh || (!n.listChildren().length && !n.getMesh())) n.setTranslation(pt(L, n.getTranslation())); else n.setMatrix(mul(L, n.getMatrix())); }
  }
  level() {
    const f = this.hub('F'), r = this.hub('R'), lf = this.lod.getName() === 'lod0' ? (this.kept.lf = this.low('F')) : this.lead.kept.lf, lr = this.lod.getName() === 'lod0' ? (this.kept.lr = this.low('R')) : this.lead.kept.lr;
    const a = Math.atan2(lr - lf, f[2] - r[2]); this._body(a, f[2], 0, true);
    this.log.push(`${this.lod.getName()}: let down ${(a * 57.3).toFixed(2)} deg onto its back wheel`);
  }
  // a tyre in place of one of a few flat facets: round, on the same rim
  tyre(q, mat, rim, half) {
    const w = this.node(q), h = this.hub(q), s = spinOf(w); const old = s.listChildren().filter((c) => c.getMesh()?.listPrimitives().some((p) => mat.test(p.getMaterial().getName()))); if (!old.length) return;
    let r = 0, lo = 9; for (const p of this.points(q, mat)) { r = Math.max(r, Math.hypot(p[1] - h[1], p[2] - h[2])); lo = Math.min(lo, p[1]); } const R = h[1] - lo;
    const m = old[0].getMesh().listPrimitives()[0].getMaterial(), seg = this.lod.getName() === 'lod0' ? 48 : 20, k = this.lod.getName() === 'lod0' ? 12 : 6, P = [], N = [], UV = [], I = [];
    // the section: from one bead over the crown to the other
    for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a); for (let j = 0; j <= k; j++) { const b = -1.95 + 3.9 * j / k, hh = (R - rim) / (1 - Math.cos(1.95)), y = R - hh + hh * Math.cos(b), x = half * Math.sin(b), ny = Math.cos(b) / hh, nx = Math.sin(b) / half, l = Math.hypot(nx, ny); P.push(x, y * ca, y * sa); N.push(nx / l, ny / l * ca, ny / l * sa); UV.push(j / k, i / seg * 8); } }
    for (let i = 0; i < seg; i++) for (let j = 0; j < k; j++) { const a = i * (k + 1) + j, b = a + k + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
    const acc = (t, arr) => this.doc.createAccessor().setType(t).setBuffer(this.buf).setArray(arr);
    const p = this.doc.createPrimitive().setMaterial(m).setAttribute('POSITION', acc('VEC3', Float32Array.from(P))).setAttribute('NORMAL', acc('VEC3', Float32Array.from(N))).setAttribute('TEXCOORD_0', acc('VEC2', Float32Array.from(UV))).setIndices(acc('SCALAR', Uint16Array.from(I)));
    for (const c of old) c.dispose(); s.addChild(this.doc.createNode('spin_tyre').setMesh(this.doc.createMesh().addPrimitive(p))); this.log.push(`${this.lod.getName()} ${q}: a round tyre, r ${R.toFixed(3)}`);
  }
}

const man = JSON.parse(fs.readFileSync(manFile, 'utf8')), want = process.argv.slice(2);
for (const f of fs.readdirSync(dir).filter((q) => q.endsWith('.glb') && (!want.length || want.includes(q.slice(0, -4))))) {
  const id = f.slice(0, -4), doc = await io.read(path.join(dir, f)), R = doc.getRoot(), log = [];
  if (R.getAsset().extras?.wheels) { console.log(id.padEnd(25), 'done before'); continue; }
  const lods = ['lod0', 'lod1'].map((n) => R.listNodes().find((q) => q.getName() === n)).filter(Boolean).map((l) => new Model(doc, l, log));
  let list = null;
  for (const M of lods) { M.lead = lods[0]; FIX[id]?.(M); }
  // every tyre on the ground (the far model's wheels at the near one's hubs)
  const M0 = lods[0], ids = M0.lod.listChildren().map((n) => /^wheel_(.+)$/.exec(n.getName())?.[1]).filter(Boolean);
  list = ids.map((q) => { const lo = M0.low(q), h = M0.hub(q); if (Math.abs(lo) > 0.0015) { log.push(`${q}: ${(lo * 1000).toFixed(0)} mm ${lo > 0 ? 'down' : 'up'} onto the ground`); h[1] -= lo; M0.at(q, h); } let x0 = 9, x1 = -9; for (const p of M0.points(q)) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); } return { id: q, x: +h[0].toFixed(3), y: +h[1].toFixed(3), z: +h[2].toFixed(3), r: +h[1].toFixed(3), w: +(x1 - x0).toFixed(3) }; });
  for (const M of lods.slice(1)) for (const q of ids) if (M.has(q)) M.at(q, M0.hub(q));
  const c = man.cars[id]; if (c) c.wheels = list;
  if (log.length) {
    R.getAsset().extras = { ...R.getAsset().extras, wheels: 'put right (tools/carimport/wheels.mjs)' };
    for (const m of R.listMeshes()) if (!m.listPrimitives().length || m.listParents().every((q) => q.propertyType === 'Root')) m.dispose();
    for (const p of R.listNodes()) if (/^body/.test(p.getName()) && !p.getMesh() && !p.listChildren().length && p.getParentNode()?.getName() !== 'lod0' && p.getParentNode()?.getName() !== 'lod1') p.dispose();
    for (const a of R.listAccessors()) if (a.listParents().every((q) => q.propertyType === 'Root')) a.dispose();
    await io.write(path.join(dir, f), doc);
  }
  console.log(id.padEnd(25), log.length ? '\n   ' + log.join('\n   ') : 'as it was');
}
fs.writeFileSync(manFile, JSON.stringify(man, null, 2)); console.log('stamped', stampModels(root));
