// Every vehicle model's wheels: does each tyre stand on the ground (y = 0), is it round about its hub, and is any wheel or
// tyre left behind in the body, where it neither turns nor steers?
//   node tools/carimport/wheelcheck.mjs [model ...]
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { MeshoptDecoder } from 'meshoptimizer';
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../public/assets/models/cars');
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const at = (M, e) => [M[0] * e[0] + M[4] * e[1] + M[8] * e[2] + M[12], M[1] * e[0] + M[5] * e[1] + M[9] * e[2] + M[13], M[2] * e[0] + M[6] * e[1] + M[10] * e[2] + M[14]];
const read = (n, p) => { const A = p.getAttribute('POSITION'), M = n.getWorldMatrix(), P = [], e = []; for (let i = 0; i < A.getCount(); i++) { A.getElement(i, e); P.push(at(M, e)); } return P; };
// a drawing's separate pieces (corners at one place are one)
export const pieces = (P, idx) => {
  const par = P.map((_, i) => i), f = (i) => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; }, seen = new Map();
  P.forEach((p, i) => { const k = p.map((v) => Math.round(v * 2000)).join(); if (seen.has(k)) par[f(i)] = f(seen.get(k)); else seen.set(k, i); });
  for (let t = 0; t < idx.length; t += 3) { par[f(idx[t])] = f(idx[t + 1]); par[f(idx[t + 1])] = f(idx[t + 2]); }
  const C = new Map();
  for (let t = 0; t < idx.length; t += 3) { const r = f(idx[t]); let c = C.get(r); if (!c) C.set(r, c = { lo: [9, 9, 9], hi: [-9, -9, -9], tris: [] }); c.tris.push(t / 3); for (let k = 0; k < 3; k++) for (let a = 0; a < 3; a++) { const v = P[idx[t + k]][a]; if (v < c.lo[a]) c.lo[a] = v; if (v > c.hi[a]) c.hi[a] = v; } }
  return [...C.values()];
};
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const want = process.argv.slice(2), files = fs.readdirSync(dir).filter((f) => f.endsWith('.glb') && (!want.length || want.includes(f.slice(0, -4))));
  for (const file of files) {
    const doc = await io.read(path.join(dir, file)), lod = doc.getRoot().listNodes().find((n) => n.getName() === 'lod0'); if (!lod) { console.log(file, 'no lod0'); continue; }
    const W = [], left = [];
    for (const w of lod.listChildren().filter((n) => /^wheel_/.test(n.getName()))) {
      const h = w.getTranslation(); let lo = 9, r = 0, x0 = 9, x1 = -9, tri = 0; w.traverse((n) => { if (!n.getMesh() || !/^spin/.test(n.getParentNode().getName())) return; for (const p of n.getMesh().listPrimitives()) { tri += (p.getIndices()?.getCount() ?? 0) / 3; for (const q of read(n, p)) { lo = Math.min(lo, q[1]); r = Math.max(r, Math.hypot(q[1] - h[1], q[2] - h[2])); x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); } } });
      W.push({ id: w.getName().slice(6), h, lo, r, x0, x1, tri });
    }
    lod.traverse((n) => { if (!n.getMesh() || /^(spin|fixed)/.test(n.getParentNode()?.getName() || '')) return; for (const p of n.getMesh().listPrimitives()) { const P = read(n, p), I = p.getIndices()?.getArray() || P.map((_, i) => i); for (const c of pieces(P, I)) { const dy = c.hi[1] - c.lo[1], dz = c.hi[2] - c.lo[2]; if (c.lo[1] < 0.12 && dy > 0.3 && Math.abs(dy - dz) < 0.16 * dy && c.hi[0] - c.lo[0] < 0.45) left.push(`${p.getMaterial().getName()} x ${((c.lo[0] + c.hi[0]) / 2).toFixed(2)} z ${((c.lo[2] + c.hi[2]) / 2).toFixed(2)} d ${dy.toFixed(2)} (${c.tris.length})`); } } });
    const bad = [];
    for (const w of W) { if (Math.abs(w.lo) > 0.004) bad.push(`${w.id} ${Math.round(w.lo * 1000)} mm off the ground`); if (Math.abs(w.r - (w.h[1] - w.lo)) > 0.02) bad.push(`${w.id} not round: r ${w.r.toFixed(3)}, bottom ${(w.h[1] - w.lo).toFixed(3)} below its hub`); const o = W.find((q) => q.id === w.id.replace(/[LR]$/, (c) => (c === 'L' ? 'R' : 'L'))); if (o && o !== w && w.id.endsWith('L') && w.id.length > 1 && (Math.abs(o.h[2] - w.h[2]) > 0.03 || Math.abs(o.h[0] + w.h[0]) > 0.09)) bad.push(`${w.id}/${o.id} not across from each other: ${[w.h[0], w.h[2], o.h[0], o.h[2]].map((v) => v.toFixed(2))}`); }
    console.log(`${file.slice(0, -4).padEnd(25)} ${W.length} wheels${bad.length || left.length || W.length < 2 ? '' : ' ok'}${bad.length ? '\n    ' + bad.join('\n    ') : ''}${left.length ? '\n    left in the body: ' + left.slice(0, 16).join('; ') : ''}`);
  }
}
