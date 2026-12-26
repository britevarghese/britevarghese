// The men of Kerala's streets: photo-real Indian men (Nodeaxis Interactive, CC BY 4.0) that all share one skeleton and one
// layout of their pictures, taken apart into what a person is put together from (src/player/People.js) - heads, arms,
// shirts, trousers, shoes, glasses - each brought down to a crowd's weight, and the clothes' pictures turned into plain
// undyed cloth (public/assets/models/humans/looks/cloth_nx_*.webp), so that any colour and pattern can be put on them.
//   SKETCHFAB_API_TOKEN=xxxx node tools/import-people.mjs     (downloads are cached in .cache/humans)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { prune, dedup, textureCompress, meshopt, weldPrimitive, simplifyPrimitive } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { stampModels } from './carimport/stamp.mjs';

const BY = 'Nodeaxis Interactive', CC = 'CC-BY-4.0';
// keep: the pieces taken besides the head, its eyes and lashes, and the arms (all: the model as it is, for the story's cast)
const LIST = [
  { id: 'nx_green', uid: '8408c80ccd9548e4bad84bc0dd8e0d7e', title: 'Indian man, Punching Bag', keep: ['outfit_top', 'outfit_bottom', 'outfit_shoes'] },
  { id: 'nx_casual', uid: 'fe7de2e1fbb642c9aebb7c3f698bec5e', title: 'Indian Man In Casuals', keep: ['outfit_shoes', 'glasses'] },
  { id: 'nx_tee', uid: '091381a4eeb14e3b9814e3aaf075ac59', title: 'Indian Man In Tshirt', keep: ['outfit_top'] },
  { id: 'nx_pattern', uid: '13b46cdd311043d7a460245276c9771b', title: 'indian man in pattern shirt', keep: ['outfit_bottom'] },
  { id: 'nx_stout', uid: '0a6adb6858464e3eb4ffcd2a99d7ba91', title: 'Indian Overweight Man Striped Shirt', keep: [] },
  { id: 'nx_dj', uid: '5a76738261d4415ebd18cefcdd8e13e6', title: 'Indian Man- Music DJ', keep: ['glasses'] },
  { id: 'nx_hoodie', uid: 'aa1cb70d9c4f4573a3ff7ae0a5bf82dd', title: 'Indian Man', keep: ['outfit_top', 'outfit_bottom', 'outfit_shoes'], teeth: true },
  { id: 'nx_suit', uid: '985dd9756d89464b9380414b5b12d8aa', title: 'Indian Man in suit', keep: ['outfit', 'glasses'], teeth: true },
  { id: 'nx_party', uid: '58027d132f814952adc9c8a9ee09d8b1', title: 'Indian Man In Party Wear', keep: ['outfit'], split: true },
  { id: 'nx_shades', uid: '6d5f8515232f426cae4cdbd1ae6997ea', title: 'Indian Man , Sunglasses', keep: ['outfit_top'], headless: true },
];
// how many triangles a piece is worth, at most, and how far (of the person's height) its surface may move for it: 1.2 % was 2 cm, and
// every hem, collar and fold came out torn
const TRIS = { AvatarHead: 6500, AvatarEyelashes: 460, AvatarLeftEyeball: 240, AvatarRightEyeball: 240, AvatarBody: 3400, AvatarTeethLower: 320, AvatarTeethUpper: 320, outfit_top: 8000, outfit_bottom: 3600, outfit_shoes: 1400, outfit: 14000, glasses: 700 };
const SIZE = { AvatarHead: 768, AvatarBody: 512, AvatarLeftEyeball: 256, AvatarRightEyeball: 256, AvatarTeethLower: 128, AvatarTeethUpper: 128, glasses: 128 };

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), cache = path.join(ROOT, '.cache/humans'), out = path.join(ROOT, 'public/assets/models/humans');
async function source(h) {
  const file = path.join(cache, `${h.id}.glb`); if (fs.existsSync(file)) return file;
  const token = process.env.SKETCHFAB_API_TOKEN; if (!token) throw new Error('no SKETCHFAB_API_TOKEN');
  const res = await fetch(`https://api.sketchfab.com/v3/models/${h.uid}/download`, { headers: { Authorization: `Token ${token}` } }); if (!res.ok) throw new Error(`Sketchfab download API ${res.status}`);
  const { glb } = await res.json(), data = await fetch(glb.url); fs.mkdirSync(cache, { recursive: true }); fs.writeFileSync(file, new Uint8Array(await data.arrayBuffer())); return file;
}
await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const pixels = async (tex, n = 1024) => { const { data } = await sharp(tex.getImage()).resize(n, n, { fit: 'fill' }).removeAlpha().raw().toBuffer({ resolveWithObject: true }); return data; };
const med = (a) => { a.sort((x, y) => x - y); return a[a.length >> 1]; };
// undyed cloth: how light each place is beside the cloth's middle lightness (of the texels `is` says are this cloth)
async function cloth(name, tex, is = () => true, gain = 1) {
  const n = 512, d = await pixels(tex, n), L = new Float32Array(n * n), own = []; for (let i = 0; i < n * n; i++) { const r = d[i * 3], g = d[i * 3 + 1], b = d[i * 3 + 2]; L[i] = r * 0.3 + g * 0.59 + b * 0.11; if (is(r, g, b, (i % n) / n, Math.floor(i / n) / n)) own.push(L[i]); }
  const m = med(own.slice()), o = Buffer.alloc(n * n); for (let i = 0; i < n * n; i++) o[i] = Math.max(70, Math.min(255, 218 * (1 + (L[i] / m - 1) * gain)));
  await sharp(o, { raw: { width: n, height: n, channels: 1 } }).blur(0.6).webp({ quality: 82 }).toFile(path.join(out, 'looks', `cloth_nx_${name}.webp`)); console.log(`   cloth_nx_${name}: middle ${m.toFixed(0)}`);
}
const refs = {}, done = [];
for (const h of LIST) {
  const doc = await io.read(await source(h)), R = doc.getRoot(); for (const a of R.listAnimations()) a.dispose(); for (const m of R.listMaterials()) m.setExtension('KHR_materials_specular', null);
  const wanted = new Set([...(h.headless ? [] : ['AvatarHead', 'AvatarEyelashes', 'AvatarLeftEyeball', 'AvatarRightEyeball']), 'AvatarBody', ...(h.teeth ? ['AvatarTeethLower', 'AvatarTeethUpper'] : []), ...h.keep]);
  let n0 = 0, n1 = 0;
  for (const node of R.listNodes()) {
    const mesh = node.getMesh(); if (!mesh) continue;
    for (const p of mesh.listPrimitives()) {
      const mat = p.getMaterial(), name = mat.getName(); if (!wanted.has(name)) { p.dispose(); continue; }
      for (const s of ['TANGENT', 'TEXCOORD_1', 'COLOR_0']) p.setAttribute(s, null); weldPrimitive(p);
      const before = p.getIndices().getCount() / 3; n0 += before; const err = /lash|glasses/i.test(name) ? 0.08 : /shoes/.test(name) ? 0.006 : 0.0016;
      if (before > TRIS[name]) simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: TRIS[name] / before, error: err }); n1 += p.getIndices().getCount() / 3;
      if (/Eyeball|Body|Head/.test(name) === false) mat.setMetallicFactor(0);
      if (name === 'AvatarHead' || name === 'AvatarBody') { mat.setMetallicFactor(0); }
      // one suit of shirt, trousers, belt and shoes: taken apart by the colour of its cloth
      if (h.split && name === 'outfit') {
        const px = await pixels(mat.getBaseColorTexture()), I = p.getIndices().getArray(), U = p.getAttribute('TEXCOORD_0'), P = p.getAttribute('POSITION'), part = { outfit_top: [], outfit_bottom: [], outfit_shoes: [] }, u = [], v = [];
        for (let i = 0; i < I.length; i += 3) { let r = 0, g = 0, y = 0; for (let k = 0; k < 3; k++) { U.getElement(I[i + k], u); P.getElement(I[i + k], v); y += v[1] / 3; const q = (Math.min(1023, Math.max(0, Math.floor((u[1] % 1) * 1024))) * 1024 + Math.min(1023, Math.max(0, Math.floor((u[0] % 1) * 1024)))) * 3; r += px[q]; g += px[q + 1]; } part[y < 0.13 ? 'outfit_shoes' : g > r + 18 ? 'outfit_top' : 'outfit_bottom'].push(I[i], I[i + 1], I[i + 2]); }
        for (const [k, ix] of Object.entries(part)) { const q = p.clone(), a = doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(ix)).setBuffer(R.listBuffers()[0]), m = mat.clone().setName(k); q.setIndices(a).setMaterial(m); mesh.addPrimitive(q); console.log(`   ${h.id} ${k}: ${ix.length / 3} tris`); }
        await cloth('formal', mat.getBaseColorTexture(), (r, g) => g > r + 6 && g > 30, 1); await cloth('slacks', mat.getBaseColorTexture(), (r, g, b, x, y) => Math.abs(g - r) < 8 && g > 40 && g < 130, 1);
        p.dispose();
      }
      if (name === 'outfit_top') { const k = { nx_green: 'polo', nx_shades: 'tee', nx_hoodie: 'hoodie' }[h.id]; if (k) await cloth(k, mat.getBaseColorTexture(), (r, g, b) => (k === 'hoodie' ? r > g + 30 : true), k === 'polo' ? 0.8 : 1); }
      if (name === 'outfit_bottom' && h.id === 'nx_pattern') await cloth('jeans', mat.getBaseColorTexture(), (r, g, b) => b > r, 0.8);
      // the colour of his cheeks, and of his arms: what his skin's tone is measured against
      if (name === 'AvatarHead' && !h.headless) { const d = await pixels(mat.getBaseColorTexture(), 512), a = [[], [], []]; for (const [cx, cy] of [[188, 292], [324, 292], [200, 306], [312, 306]]) for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) for (let c = 0; c < 3; c++) a[c].push(d[((cy + y) * 512 + cx + x) * 3 + c]); refs[h.id] = a.map(med); }
      if (name === 'AvatarBody') { const d = await pixels(mat.getBaseColorTexture(), 512), a = [[], [], []]; for (let y = 40; y < 240; y++) for (let x = 20; x < 200; x++) for (let c = 0; c < 3; c++) a[c].push(d[(y * 512 + x) * 3 + c]); refs[h.id + '_body'] = a.map(med); }
    }
  }
  // (each picture as big as what it's on is seen)
  doc.createExtension(EXTTextureWebP).setRequired(true); await doc.transform(prune(), dedup({ propertyTypes: ['Accessor', 'Texture'] }));   // (not the materials: a shirt's and its trousers' differ in name alone)
  for (const m of R.listMaterials()) { const s = SIZE[m.getName()] || 512; for (const [t, k] of [[m.getBaseColorTexture(), 1], [m.getNormalTexture(), 0.67], [m.getMetallicRoughnessTexture(), 0]]) { if (!t) continue; if (!k) { m.setMetallicRoughnessTexture(null); m.setRoughnessFactor(/Eyeball/.test(m.getName()) ? 0.25 : 0.7); continue; } const w = Math.round(s * k / 128) * 128 || 128; t.setImage(await sharp(t.getImage()).resize(w, w, { fit: 'fill' }).webp({ quality: k === 1 ? 84 : 78 }).toBuffer()).setMimeType('image/webp'); } if (/Eyeball/.test(m.getName())) m.setNormalTexture(null); m.setOcclusionTexture(null); m.setEmissiveTexture(null); }
  await doc.transform(prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' })); void textureCompress;
  const glb = await io.writeBinary(doc); fs.writeFileSync(path.join(out, `${h.id}.glb`), glb); console.log(`${h.id.padEnd(11)} ${Math.round(n0)} -> ${Math.round(n1)} tris, ${(glb.byteLength / 1024).toFixed(0)} KB`); done.push(h);
}
console.log('refs', JSON.stringify(refs));
const mp = path.join(ROOT, 'public/assets/models/manifest.json'), manifest = JSON.parse(fs.readFileSync(mp, 'utf8'));
manifest.humansNX = done.map((h) => ({ id: h.id, sex: 'm', file: `humans/${h.id}.glb`, source: { site: 'Sketchfab', uid: h.uid, title: h.title, author: BY, url: `https://sketchfab.com/3d-models/${h.uid}`, license: CC } }));
fs.writeFileSync(mp, JSON.stringify(manifest, null, 2));
const cr = path.join(out, 'CREDITS.md'), old = fs.readFileSync(cr, 'utf8').split('\n').filter((l) => !l.includes(BY) && l !== ''), head = old.filter((l) => !l.startsWith('- ')), items = old.filter((l) => l.startsWith('- '));
fs.writeFileSync(cr, [head[0], '', ...head.slice(1), '', ...items, ...done.map((h) => `- "${h.title}" by ${BY}, https://sketchfab.com/3d-models/${h.uid} (CC BY 4.0), modified.`)].join('\n') + '\n');
stampModels(ROOT);
