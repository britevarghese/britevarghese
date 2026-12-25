// The women's and the kurta men's hair came at up to 34,000 triangles a head - four times the rest of the person - and was
// drawn so for everyone in the street. Down to what's seen of it. (Works on the game's own files: run after
// import-humans.mjs --kerala.)   node tools/lighten-hair.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { prune, meshopt, dequantize, simplifyPrimitive, weldPrimitive } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer'; import sharp from 'sharp'; import { stampModels } from './carimport/stamp.mjs';
await MeshoptEncoder.ready; await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), dir = path.join(ROOT, 'public/assets/models/humans'), io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const med = (a) => { a.sort((x, y) => x - y); return a[a.length >> 1]; }, refs = {};
for (const id of ['kl_saree', 'kl_modern', 'kl_office', 'kl_saree_pink', 'kl_kurta_brown', 'kl_kurta_dhoti']) {
  const f = path.join(dir, `${id}.glb`), doc = await io.read(f), R = doc.getRoot(); let a = 0, b = 0;
  await doc.transform(dequantize());
  for (const m of R.listMeshes()) for (const p of m.listPrimitives()) {
    const n = p.getMaterial().getName(), t = p.getIndices().getCount() / 3; if (!/haircut/.test(n) || t < 7000) continue; a += t; weldPrimitive(p); simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: 6000 / t, error: 0.06 }); b += p.getIndices().getCount() / 3;
  }
  for (const m of R.listMaterials()) { const n = m.getName(), k = /^AvatarHead/.test(n) ? 0 : /^AvatarBody/.test(n) ? 1 : -1, t = k >= 0 && m.getBaseColorTexture(); if (!t) continue; const { data: d } = await sharp(t.getImage()).resize(512, 512, { fit: 'fill' }).removeAlpha().raw().toBuffer({ resolveWithObject: true }), c = [[], [], []], at = (x, y) => { for (let q = 0; q < 3; q++) c[q].push(d[(y * 512 + x) * 3 + q]); }; if (!k) for (const [X, Y] of [[188, 292], [324, 292], [200, 306], [312, 306]]) for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) at(X + x, Y + y); else for (let y = 40; y < 240; y++) for (let x = 20; x < 200; x++) at(x, y); refs[id + (k ? '_body' : '')] = c.map(med); }
  if (b) { await doc.transform(prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' })); fs.writeFileSync(f, await io.writeBinary(doc)); }
  console.log(id, a ? `hair ${a} -> ${Math.round(b)} tris` : 'as it was', `${(fs.statSync(f).size / 1024).toFixed(0)} KB`);
}
console.log(JSON.stringify(refs)); stampModels(ROOT);
