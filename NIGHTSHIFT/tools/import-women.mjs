// The four women the game's women are put together from (People.js), from their originals: each piece as detailed as it's seen.
// (import-humans.mjs --kerala brings a whole model down to 20,000 triangles at once, and most of what was left was hair: a saree of
// 36,000 had 6,000, its folds in splinters.) Run after import-humans.mjs --kerala.   node tools/import-women.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions'; import { prune, dedup, textureCompress, meshopt, weldPrimitive, simplifyPrimitive } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'; import { stampModels } from './carimport/stamp.mjs';
await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), cache = path.join(ROOT, '.cache/humans'), out = path.join(ROOT, 'public/assets/models/humans'), io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const TRIS = { AvatarHead: 6500, AvatarEyelashes: 900, AvatarBody: 3400, outfit: 18000, outfit_top: 8000, outfit_bottom: 3600, outfit_shoes: 1600, haircut: 6000, glasses: 900 }, FAR = { haircut: 0.06, glasses: 0.02, AvatarEyelashes: 0.05, outfit_shoes: 0.006 };
const M = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/assets/models/manifest.json'), 'utf8')).humansKL;
for (const id of ['kl_saree', 'kl_saree_pink', 'kl_modern', 'kl_office']) {
  const f = path.join(cache, `${id}.glb`);
  if (!fs.existsSync(f)) { const uid = M.find((e) => e.id === id).source.uid, r = await fetch(`https://api.sketchfab.com/v3/models/${uid}/download`, { headers: { Authorization: `Token ${process.env.SKETCHFAB_API_TOKEN}` } }); if (!r.ok) throw new Error(`${id}: ${r.status}`); const { glb } = await r.json(); fs.mkdirSync(cache, { recursive: true }); fs.writeFileSync(f, new Uint8Array(await (await fetch(glb.url)).arrayBuffer())); }
  const doc = await io.read(f), R = doc.getRoot(), say = []; for (const a of R.listAnimations()) a.dispose(); for (const m of R.listMaterials()) m.setExtension('KHR_materials_specular', null); doc.createExtension(EXTTextureWebP).setRequired(true);
  for (const m of R.listMeshes()) for (const p of m.listPrimitives()) {
    const n = p.getMaterial().getName(), k = Object.keys(TRIS).filter((q) => n.startsWith(q)).sort((a, b) => b.length - a.length)[0]; for (const s of ['TANGENT', 'TEXCOORD_1', 'COLOR_0']) p.setAttribute(s, null); weldPrimitive(p); const t = p.getIndices().getCount() / 3;
    if (/Teeth|Tongue|Cornea/.test(n)) { p.dispose(); continue; }
    if (k && t > TRIS[k]) simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: TRIS[k] / t, error: FAR[k] ?? 0.0016 }); say.push(`${n} ${t} -> ${p.getIndices().getCount() / 3}`);
  }
  await doc.transform(prune(), dedup({ propertyTypes: ['Accessor', 'Texture'] }), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512], quality: 82 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  fs.writeFileSync(path.join(out, `${id}.glb`), await io.writeBinary(doc)); console.log(id, `${(fs.statSync(path.join(out, `${id}.glb`)).size / 1024).toFixed(0)} KB`, say.join(' | '));
}
stampModels(ROOT);
