// Panel normals made again for a finished car model (public/assets/models/cars/<id>.glb), in place.
// Some models come with normals smoothed right across their panels' edges: each door then shines like a cushion, dark
// round its rim, whatever the paint. Here each corner's normal is the mean of the faces that meet there within the crease
// angle, the large faces counting most (so a flat panel is flat up to its bevel), and triangles laid the wrong way round
// for their normals are turned. Only the painted parts are touched; everything else is copied as it is.
//   node tools/carimport/renormal.mjs [--crease 38] [--match 'paint|primary'] [--check 1] id [id...]
// (--check: only says how far each model's normals are from its panels, by area: under ~20 degrees is fine)
import { NodeIO, Accessor } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import path from 'path';
import { fileURLToPath } from 'url';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../public/assets/models/cars');
const opt = { crease: 38, match: 'paint|primary|carroc' }, ids = [];
for (let i = 2; i < process.argv.length; i++) { const a = process.argv[i]; if (a.startsWith('--')) opt[a.slice(2)] = process.argv[++i]; else ids.push(a); }
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const cosC = Math.cos(+opt.crease * Math.PI / 180), re = new RegExp(opt.match, 'i');

for (const id of ids) {
  const file = path.join(DIR, id + '.glb'), doc = await io.read(file);
  let tris = 0, turned = 0, before = 0, after = 0, area = 0, v0 = 0, v1 = 0;
  const done = new Set();
  for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) {
    if (done.has(prim) || !re.test(prim.getMaterial()?.getName() || '')) continue;
    done.add(prim);
    const P = prim.getAttribute('POSITION'), N = prim.getAttribute('NORMAL'), I = prim.getIndices();
    if (!P || !N || !I) continue;
    const nT = Math.floor(I.getCount() / 3), idx = new Uint32Array(nT * 3), F = new Float64Array(nT * 4), pos = [], nor = [];
    for (let i = 0; i < P.getCount(); i++) { pos.push(P.getElement(i, [])); nor.push(N.getElement(i, [])); }
    for (let t = 0; t < nT; t++) {
      let [a, b, c] = [I.getScalar(t * 3), I.getScalar(t * 3 + 1), I.getScalar(t * 3 + 2)];
      const A = pos[a], B = pos[b], C = pos[c], u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], w = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
      let x = u[1] * w[2] - u[2] * w[1], y = u[2] * w[0] - u[0] * w[2], z = u[0] * w[1] - u[1] * w[0];
      const s = [0, 1, 2].map((k) => nor[a][k] + nor[b][k] + nor[c][k]);
      if (x * s[0] + y * s[1] + z * s[2] < 0) { [b, c] = [c, b]; x = -x; y = -y; z = -z; turned++; }
      const l = Math.hypot(x, y, z); tris++;
      idx[t * 3] = a; idx[t * 3 + 1] = b; idx[t * 3 + 2] = c;
      F[t * 4] = l ? x / l : 0; F[t * 4 + 1] = l ? y / l : 0; F[t * 4 + 2] = l ? z / l : 0; F[t * 4 + 3] = l;
    }
    // the faces round each place (vertices split at a seam share one)
    const weld = new Map(), at = new Int32Array(pos.length), round = [];
    pos.forEach((q, i) => { const k = q.map((e) => Math.round(e * 2e4)).join(); let w = weld.get(k); if (w === undefined) { w = round.length; round.push([]); weld.set(k, w); } at[i] = w; });
    for (let t = 0; t < nT; t++) for (let k = 0; k < 3; k++) round[at[idx[t * 3 + k]]].push(t);
    // each corner's normal, and the vertices it takes to hold them
    const outN = [], from = [], split = new Map();
    for (let t = 0; t < nT; t++) for (let k = 0; k < 3; k++) {
      const v = idx[t * 3 + k], fx = F[t * 4], fy = F[t * 4 + 1], fz = F[t * 4 + 2]; let x = 0, y = 0, z = 0;
      for (const q of round[at[v]]) { const g = q * 4, d = F[g] * fx + F[g + 1] * fy + F[g + 2] * fz; if (d < cosC) continue; const wt = F[g + 3]; x += F[g] * wt; y += F[g + 1] * wt; z += F[g + 2] * wt; }
      let l = Math.hypot(x, y, z); if (!l) { [x, y, z] = nor[v]; l = Math.hypot(x, y, z) || 1; } x /= l; y /= l; z /= l;
      const o = nor[v], ol = Math.hypot(...o) || 1, w = F[t * 4 + 3], ang = (a, b, c) => Math.acos(Math.min(1, Math.abs(a * fx + b * fy + c * fz))) * 57.2958;
      before += ang(o[0] / ol, o[1] / ol, o[2] / ol) * w; after += ang(x, y, z) * w; area += w;
      const list = split.get(v) || split.set(v, []).get(v); let j = list.find((e) => outN[e][0] * x + outN[e][1] * y + outN[e][2] * z > 0.9995);
      if (j === undefined) { j = outN.length; outN.push([x, y, z]); from.push(v); list.push(j); }
      idx[t * 3 + k] = j;
    }
    v0 += pos.length; v1 += outN.length;
    if (opt.check) continue;
    for (const sem of prim.listSemantics()) {
      const A = prim.getAttribute(sem), sz = A.getElementSize(), src = A.getArray();
      let arr;
      if (sem === 'NORMAL') { arr = new Int16Array(outN.length * 3); outN.forEach((q, i) => { for (let k = 0; k < 3; k++) arr[i * 3 + k] = Math.round(q[k] * 32767); }); }
      else { arr = new src.constructor(outN.length * sz); from.forEach((v, i) => { for (let k = 0; k < sz; k++) arr[i * sz + k] = src[v * sz + k]; }); }
      prim.setAttribute(sem, doc.createAccessor(A.getName()).setType(A.getType()).setBuffer(A.getBuffer()).setNormalized(sem === 'NORMAL' ? true : A.getNormalized()).setArray(arr));
    }
    prim.setIndices(doc.createAccessor(I.getName()).setType(Accessor.Type.SCALAR).setBuffer(I.getBuffer()).setArray(outN.length < 65535 ? Uint16Array.from(idx) : idx));
  }
  if (!opt.check) {
    for (const a of doc.getRoot().listAccessors()) if (a.listParents().every((q) => q.propertyType === 'Root')) a.dispose();
    await io.write(file, doc);
  }
  console.log(`${id}: ${tris} painted triangles, ${turned} turned, normals ${(before / area).toFixed(1)} -> ${(after / area).toFixed(1)} degrees off the panels, vertices ${v0} -> ${v1}`);
}
