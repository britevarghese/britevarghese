// The Maruti 800's tailgate: the model came without its outer skin (the badges and the lock hung in the air over an open
// boot). Made here from the opening's own outline, slightly bowed, with a turned-in edge, and added to the painted part
// of the body at both levels of detail. Once, on a freshly imported kl_m800.glb; then: renormal.mjs kl_m800
//   node tools/carimport/tailgate.mjs
import { NodeIO, Accessor } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import path from 'path';
import { fileURLToPath } from 'url';
const file = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../public/assets/models/cars/kl_m800.glb');
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(file), root = doc.getRoot();
if (root.getAsset().extras?.tailgate) { console.log('the tailgate is there already'); process.exit(0); }
const lerp = (T, y) => { for (let i = 1; i < T.length; i++) if (y >= T[i][0]) { const [a, b] = [T[i - 1], T[i]], u = (y - b[0]) / (a[0] - b[0]); return b[1] + (a[1] - b[1]) * u; } return T.at(-1)[1]; };
const HALF = [[0.985, 0.54], [0.90, 0.54], [0.87, 0.50], [0.83, 0.445], [0.76, 0.41], [0.68, 0.38], [0.66, 0.35], [0.648, 0.30]];   // height, half the width there
const BACK = [[0.985, -1.492], [0.94, -1.528], [0.905, -1.55], [0.85, -1.559], [0.75, -1.558], [0.68, -1.552], [0.648, -1.54]];   // height, how far back
const YS = [0.985, 0.96, 0.935, 0.905, 0.885, 0.87, 0.85, 0.83, 0.80, 0.76, 0.72, 0.68, 0.66, 0.648], NX = 20;
const grid = (nx, ys) => {
  const V = [], T = [], z = (x, y) => lerp(BACK, y) + 0.16 * Math.max(0, (Math.abs(x) - 0.4) / 0.14) ** 2 * (y > 0.8 ? 1 : 0.5);
  // the skin, and round it an edge turned in 25 mm
  const rows = [ys[0], ...ys, ys.at(-1)];
  rows.forEach((y, j) => { for (let i = -1; i <= nx + 1; i++) { const u = Math.max(0, Math.min(nx, i)) / nx * 2 - 1, x = u * lerp(HALF, y), edge = i < 0 || i > nx || j === 0 || j === rows.length - 1; V.push([x, y, z(x, y) + (edge ? 0.025 : 0)]); } });
  const w = nx + 3;
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < w; i++) { const a = j * w + i, b = a + 1, c = a + w, d = c + 1; T.push([a, b, c], [b, d, c]); }
  return { V, T };
};
const inv = (m) => { const s = Math.hypot(m[0], m[1], m[2]) ** 2; return (p) => { const d = [p[0] - m[12], p[1] - m[13], p[2] - m[14]]; return [0, 1, 2].map((k) => (m[k * 4] * d[0] + m[k * 4 + 1] * d[1] + m[k * 4 + 2] * d[2]) / s); }; };
let n = 0;
for (const lod of root.listNodes().filter((q) => /^lod[01]$/.test(q.getName()))) {
  // the largest painted part of this level's body
  let best = null;
  const st = [...lod.listChildren()];
  while (st.length) { const q = st.pop(); if (/^body/.test(q.getName())) for (const p of q.getMesh()?.listPrimitives() || []) if (/^primary/.test(p.getMaterial().getName()) && (!best || p.getIndices().getCount() > best.p.getIndices().getCount())) best = { p, q }; st.push(...q.listChildren()); }
  if (!best) { console.log(lod.getName(), 'no painted body'); continue; }
  const { p, q } = best, G = lod.getName() === 'lod0' ? grid(NX, YS) : grid(4, [0.985, 0.905, 0.83, 0.76, 0.648]), P = p.getAttribute('POSITION'), base = P.getCount(), to = inv(q.getWorldMatrix());
  for (const sem of p.listSemantics()) {
    const A = p.getAttribute(sem), sz = A.getElementSize(), src = A.getArray(), arr = new src.constructor((base + G.V.length) * sz); arr.set(src);
    const B = doc.createAccessor(A.getName()).setType(A.getType()).setBuffer(A.getBuffer()).setNormalized(A.getNormalized()).setArray(arr);
    G.V.forEach((v, i) => B.setElement(base + i, sem === 'POSITION' ? to(v) : sem === 'NORMAL' ? [0, 0, -1] : new Array(sz).fill(0)));
    p.setAttribute(sem, B);
  }
  // (each triangle facing back, or out round the edge)
  const I = p.getIndices(), old = I.getArray(), all = new Uint32Array(old.length + G.T.length * 3); all.set(old);
  G.T.forEach(([a, b, c], i) => { const [A, B, C] = [G.V[a], G.V[b], G.V[c]], nz = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); all.set((nz > 0 ? [a, c, b] : [a, b, c]).map((v) => v + base), old.length + i * 3); });
  p.setIndices(doc.createAccessor(I.getName()).setType(Accessor.Type.SCALAR).setBuffer(I.getBuffer()).setArray(base + G.V.length < 65535 ? Uint16Array.from(all) : all));
  console.log(`${lod.getName()} ${q.getName()} (${p.getMaterial().getName()}): ${G.T.length} triangles added`); n++;
}
root.getAsset().extras = { ...root.getAsset().extras, tailgate: 'added (tools/carimport/tailgate.mjs)' };
for (const a of root.listAccessors()) if (a.listParents().every((q) => q.propertyType === 'Root')) a.dispose();
if (n) await io.write(file, doc);
