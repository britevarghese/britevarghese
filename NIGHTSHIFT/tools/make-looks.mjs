// The neutral pictures that every person in the crowd is painted from (src/player/People.js), made from the character
// models' own textures: the face with no eyebrows, beard or dyed scalp and an even skin colour, and the cloth of shirts,
// trousers and blouses as folds and seams only (no colour, no print).
//   node tools/make-looks.mjs   ->  public/assets/models/humans/looks/*.webp
import fs from 'node:fs';
import sharp from 'sharp';

const DIR = new URL('../public/assets/models/humans/', import.meta.url).pathname, OUT = DIR + 'looks/';
fs.mkdirSync(OUT, { recursive: true });
// the base-colour picture of a material inside a .glb
function picture(id, material) {
  const b = fs.readFileSync(`${DIR}${id}.glb`), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(20 + n + 8);
  const m = j.materials.find((q) => q.name === material), t = j.textures[m.pbrMetallicRoughness.baseColorTexture.index];
  const im = j.images[t.source ?? t.extensions.EXT_texture_webp.source], v = j.bufferViews[im.bufferView], o = v.byteOffset || 0;
  return bin.subarray(o, o + v.byteLength);
}
async function raw(id, material, flip = false) {
  let s = sharp(picture(id, material)).removeAlpha(); if (flip) s = s.flip();
  const { data, info } = await s.raw().toBuffer({ resolveWithObject: true });
  return { d: Float32Array.from(data), w: info.width, h: info.height };
}
const save = async (im, name, q = 82) => { await sharp(Buffer.from(Uint8ClampedArray.from(im.d)), { raw: { width: im.w, height: im.h, channels: 3 } }).webp({ quality: q }).toFile(OUT + name + '.webp'); console.log(name, im.w + 'x' + im.h, ((fs.statSync(OUT + name + '.webp').size / 1024) | 0) + ' KB'); };
const mean = (im, boxes) => { const s = [0, 0, 0]; let n = 0; for (const [x0, y0, x1, y1] of boxes) for (let y = y0 * im.h | 0; y < y1 * im.h; y++) for (let x = x0 * im.w | 0; x < x1 * im.w; x++) { const i = (y * im.w + x) * 3; for (let c = 0; c < 3; c++) s[c] += im.d[i + c]; n++; } return s.map((v) => v / n); };
const gain = (im, g) => { for (let i = 0; i < im.d.length; i++) im.d[i] *= g[i % 3]; };

// ------------------------------------------------------------------ faces (the Ready Player Me heads: one layout)
const REF = [206, 150, 120];   // the skin colour every face is brought to (cheeks); a person's own tone multiplies it
const CHEEKS = [[0.37, 0.40, 0.42, 0.46], [0.58, 0.40, 0.63, 0.46]];
async function skin(id, name) {
  const im = await raw(id, 'Wolf3D_Skin');
  const m = mean(im, CHEEKS); gain(im, REF.map((v, c) => v / m[c]));
  // eyebrows out: each column blended between the forehead above and the lid below
  const W = im.w, H = im.h, P = (x, y, c) => im.d[(y * W + x) * 3 + c];
  for (const side of [1, -1]) for (let k = 8; k < 82; k++) {
    const x = Math.round((0.5 + side * k / 512) * W), t = (k - 8) / 74;   // t: 0 by the nose, 1 at the temple
    const y0 = Math.round((k < 60 ? 126 : 124) / 512 * H), y1 = Math.round((k < 34 ? 159 : 159 - (t - 0.35) * 14) / 512 * H);
    const a = [0, 1, 2].map((c) => (P(x, y0, c) + P(x, y0 - 2, c)) / 2), b = a.map((v) => v * 0.9);
    for (let y = y0; y <= y1; y++) { const f = (y - y0) / (y1 - y0), s = f * f * (3 - 2 * f); for (let c = 0; c < 3; c++) im.d[(y * W + x) * 3 + c] = a[c] * (1 - s) + b[c] * s; }
  }
  await save(im, name, 88);
}
await skin('jake', 'skin_m');
await skin('songbird', 'skin_f');

// ------------------------------------------------------------------ cloth: folds and seams only
// (its own brightness over a wide blur of itself, so dark cloth and light cloth come out the same: ~0.86 white, darker
// in the folds and along the seams)
async function cloth(id, material, name, { k = 1, wide = 40, lo = 0.35 } = {}) {
  const im = await raw(id, material), n = im.w * im.h, L = new Float32Array(n);
  for (let i = 0; i < n; i++) L[i] = Math.max(2, im.d[i * 3] * 0.3 + im.d[i * 3 + 1] * 0.59 + im.d[i * 3 + 2] * 0.11);
  const blur = Float32Array.from((await sharp(Buffer.from(Uint8ClampedArray.from(L)), { raw: { width: im.w, height: im.h, channels: 1 } }).blur(wide).raw().toBuffer({ resolveWithObject: true })).data);
  const ch = blur.length / n;
  for (let i = 0; i < n; i++) { const r = Math.min(1.3, L[i] / Math.max(6, blur[i * ch])), v = 255 * Math.min(1, Math.max(lo, 0.86 + (r - 1) * 0.6 * k)); im.d[i * 3] = im.d[i * 3 + 1] = im.d[i * 3 + 2] = v; }
  await save(im, name, 78);
}
await cloth('alex', 'Wolf3D_Outfit_Top', 'cloth_shirt');
await cloth('pmariano', 'Wolf3D_Outfit_Top', 'cloth_shirt2', { k: 0.8 });
await cloth('songbird', 'Wolf3D_Outfit_Top', 'cloth_blouse');
await cloth('alex', 'Wolf3D_Outfit_Bottom', 'cloth_jeans', { k: 0.8 });
await cloth('jake', 'Wolf3D_Outfit_Bottom', 'cloth_trousers', { k: 0.8 });
await cloth('pmariano', 'Wolf3D_Outfit_Bottom', 'cloth_trousers2', { k: 0.5 });
await cloth('songbird', 'Wolf3D_Outfit_Bottom', 'cloth_leggings', { k: 0.6 });
