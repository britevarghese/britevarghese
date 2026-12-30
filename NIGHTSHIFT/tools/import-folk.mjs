// The people of TRAILBREAK, the off-road game (Microsoft Rocketbox avatars, MIT, made ready by that game's tools/people.mjs), brought over as Kerala's people (src/player/Folk.js). The map of what is what on them
// (beside the roughness: red skin or hair, blue cloth above, below or a cap) is made clean on the way, so that dyed clothes have no pale seams: filled out beyond the edges of each piece, a belt left the colour it
// has, cuffs taken for cloth and not for skin, a cap for a cap to its rim.
//   node tools/import-folk.mjs PATH/TO/TRAILBREAK/public/assets/driver
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { prune } from '@gltf-transform/functions'; import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer'; import { stampModels } from './carimport/stamp.mjs';

const WHO = ['ravi', 'clerk', 'uncle', 'trader', 'tomas', 'ponytail', 'hoodie', 'anorak', 'kurta', 'foreman', 'fitter', 'hivis', 'guard', 'medic', 'hijab', 'abaya', 'shawl', 'cardigan', 'nina', 'freya', 'amara', 'patrol'], KEEP = ['blink', 'aa', 'ee', 'oo', 'pp', 'smile'];
const src = process.argv[2], here = path.dirname(fileURLToPath(import.meta.url)), out = path.join(here, '../public/assets/models/humans/folk'); if (!src) { console.error('where is TRAILBREAK/public/assets/driver?'); process.exit(2); } fs.mkdirSync(out, { recursive: true });
await MeshoptEncoder.ready; await MeshoptDecoder.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

// (words printed on their backs that would be wrong here: painted over from above and below; x0, y0, x1, y1 of the picture) (hands taken for cloth: skin)
const WORDS = { patrol: [[0.42, 0.222, 0.58, 0.278], [0.373, 0.462, 0.437, 0.503]], medic: [[0.385, 0.275, 0.615, 0.342]] }, HANDS = ['fitter'];
// (light hair between dark strands wasn't known for hair, and stayed blonde: the holes in it closed, so many points wide)
const DARK = { freya: 0.3, patrol: 0.35 };
const CLOSE = { freya: 8, nina: 6, patrol: 4, shawl: 3 };
function close(px, map, N, r) { let on = new Uint8Array(N * N); for (let i = 0; i < N * N; i++) on[i] = map[i] >= 0 && px[i * 3] > 120 ? 1 : 0; const pass = (A, v) => { const B = A.slice(); for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const i = y * N + x; if (A[i] === v) continue; if (A[i - 1] === v || A[i + 1] === v || A[i - N] === v || A[i + N] === v) B[i] = v; } return B; }; for (let k = 0; k < r; k++) on = pass(on, 1); for (let k = 0; k < r; k++) on = pass(on, 0); for (let y = 3; y < N - 3; y++) for (let x = 3; x < N - 3; x++) { const i = y * N + x; if (map[i] < 0) continue; let m = 0, n = 0; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const j = i + dy * N + dx; if (map[j] !== map[i]) continue; n++; m += on[j]; } const k = Math.max(0, Math.min(1, (m / n - 0.35) / 0.5)); if (k > 0) { px[i * 3] = Math.max(px[i * 3], Math.round(255 * k)); if (k > 0.5) px[i * 3 + 2] = 0; } } }   // (its edge soft: a hairline)
function wipe(px, N, [x0, y0, x1, y1]) { const X0 = Math.floor(x0 * N), X1 = Math.ceil(x1 * N), Y0 = Math.floor(y0 * N), Y1 = Math.ceil(y1 * N); for (let x = X0; x < X1; x++) for (let c = 0; c < 3; c++) { const mean = (y) => { let s = 0; for (let k = -2; k <= 2; k++) s += px[(y * N + Math.min(N - 1, x + k)) * 3 + c]; return s / 5; }, a = mean(Y0 - 2), b = mean(Y1 + 2); for (let y = Y0; y < Y1; y++) { const t = (y - Y0) / (Y1 - Y0), grain = px[((Y0 - 3 - ((y - Y0) % 14)) * N + x) * 3 + c] - mean(Y0 - 3 - ((y - Y0) % 14)); px[(y * N + x) * 3 + c] = Math.max(0, Math.min(255, a + (b - a) * t + grain)); } } }
// which piece of the picture (an island of its triangles) each point of it belongs to, -1: none
function islands(prim, N) {
  const U = prim.getAttribute('TEXCOORD_0'), I = prim.getIndices(), n = U.getCount(), up = Array.from({ length: n }, (_, i) => i), top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, uv = [], at = new Map();
  for (let i = 0; i < n; i++) { const e = U.getElement(i, []); uv.push([e[0] * N, e[1] * N]); const k = `${Math.round(e[0] * 4096)},${Math.round(e[1] * 4096)}`; if (at.has(k)) up[top(i)] = top(at.get(k)); else at.set(k, i); }
  const T = I.getCount(); for (let t = 0; t < T; t += 3) { const a = top(I.getScalar(t)); up[top(I.getScalar(t + 1))] = a; up[top(I.getScalar(t + 2))] = a; }
  const map = new Int32Array(N * N).fill(-1);
  for (let t = 0; t < T; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => uv[I.getScalar(t + k)]), id = top(I.getScalar(t)), d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (Math.abs(d) < 1e-9) continue;
    for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))); y <= Math.min(N - 1, Math.ceil(Math.max(a[1], b[1], c[1]))); y++) for (let x = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))); x <= Math.min(N - 1, Math.ceil(Math.max(a[0], b[0], c[0]))); x++) {
      const px = x + 0.5, py = y + 0.5, u = ((px - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (py - a[1])) / d, v = ((b[0] - a[0]) * (py - a[1]) - (px - a[0]) * (b[1] - a[1])) / d; if (u >= 0 && v >= 0 && u + v <= 1) map[y * N + x] = id;
    }
  }
  return map;
}
// what's round the pieces takes after the nearest of them (their own outermost points too: those were half this, half that)
function fill(px, map, N, rounds = 26) {
  let on = new Uint8Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; if (map[i] < 0) continue; let e = 1; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < N && Y < N && map[Y * N + X] !== map[i]) e = 0; } on[i] = e; }
  for (let r = 0; r < rounds; r++) { const next = on.slice(); let any = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; if (on[i]) continue; let best = -1; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const X = x + dx, Y = y + dy, j = Y * N + X; if (X < 0 || Y < 0 || X >= N || Y >= N || !on[j]) continue; if (map[i] >= 0 && map[j] !== map[i] && map[j] >= 0) continue; best = j; break; } if (best < 0) continue; px[i * 3] = px[best * 3]; px[i * 3 + 2] = px[best * 3 + 2]; if (map[i] < 0) px[i * 3 + 1] = px[best * 3 + 1]; next[i] = 1; any = 1; } on = next; if (!any) break; }
}
for (const id of WHO) {
  const doc = await io.read(path.join(src, `${id}.glb`)), R = doc.getRoot(), said = [];
  for (const mesh of R.listMeshes()) for (const prim of mesh.listPrimitives()) {
    const m = prim.getMaterial(), name = m.getName(), names = mesh.getExtras().targetNames;
    if (names?.length) { const T = prim.listTargets(); names.forEach((n, i) => { if (!KEEP.includes(n) && T[i]) prim.removeTarget(T[i]); }); mesh.setExtras({ ...mesh.getExtras(), targetNames: names.filter((n) => KEEP.includes(n)) }); const w = names.filter((n) => KEEP.includes(n)).map(() => 0); mesh.setWeights(w); for (const nd of R.listNodes()) if (nd.getMesh() === mesh) nd.setWeights([]); }
    if (id === 'patrol' && name === 'hat') { const T = m.getBaseColorTexture(), q = await sharp(Buffer.from(T.getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true }); let n = 0; for (let i = 0; i < q.data.length; i += 3) if (Math.max(q.data[i], q.data[i + 1], q.data[i + 2]) > 84) { q.data[i] = 30; q.data[i + 1] = 30; q.data[i + 2] = 32; n++; } T.setImage(new Uint8Array(await sharp(q.data, { raw: { width: q.info.width, height: q.info.height, channels: 3 } }).webp({ quality: 90 }).toBuffer())).setMimeType('image/webp'); said.push(`cap's word ${n} of ${q.data.length / 3}`); }
    if (name !== 'look' && name !== 'Head') continue;
    const t = m.getMetallicRoughnessTexture(), { data, info } = await sharp(Buffer.from(t.getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true }), N = info.width, px = Buffer.from(data), base = await sharp(Buffer.from(m.getBaseColorTexture().getImage())).removeAlpha().resize(N, N).raw().toBuffer(), map = islands(prim, N), S = new Map();
    for (let i = 0; i < N * N; i++) { if (map[i] < 0) continue; const s = S.get(map[i]) || S.set(map[i], { n: 0, up: 0, down: 0, cap: 0, hair: 0 }).get(map[i]), r = px[i * 3], b = px[i * 3 + 2]; s.n++; if (r > 120 && b < 90) s.hair++; if (b > 214 && r < 90) s.up++; else if (b > 70 && b < 160 && r < 90) s.down++; if (b > 120) s.cap++; }
    for (const w of name === 'look' ? WORDS[id] || [] : []) { wipe(px, N, w); const T = m.getBaseColorTexture(), q = await sharp(Buffer.from(T.getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true }); wipe(q.data, q.info.width, w); T.setImage(new Uint8Array(await sharp(q.data, { raw: { width: q.info.width, height: q.info.height, channels: 3 } }).webp({ quality: 90, effort: 6 }).toBuffer())).setMimeType('image/webp'); }
    if (name === 'look' && HANDS.includes(id)) for (let i = 0; i < N * N; i++) if (map[i] >= 0 && i / N / N > 0.835) { const x = (i % N) / N; if (x < 0.225 || x > 0.775) { px[i * 3] = 255; px[i * 3 + 2] = 0; const s = S.get(map[i]); s.up = 0; } }
    const big = [...S.entries()].sort((a, b) => b[1].n - a[1].n)[0][0]; let belt = 0, cuff = 0, cap = 0; const keep = new Set([[0.2637, 0.932], [0.06, 0.8], [0.1, 0.8]].map(([u, v]) => map[Math.floor(v * N) * N + Math.floor(u * N)]));   /* (the eyes, the mouth) */
    for (let i = 0; i < N * N; i++) { const s = S.get(map[i]); if (!s) continue; const o = i * 3;
      if (name === 'look') {
        if (s.down > s.n * 0.45 && s.up < s.n * 0.1 && px[o + 2] > 190) { px[o] = 0; px[o + 2] = 0; belt++; }
        else if (s.up > s.n * 0.5 && px[o] > 60) { const [r, g, b] = [base[o], base[o + 1], base[o + 2]], skin = r > 60 && r - b > 0.24 * r && g > b; if (!skin) { px[o] = 0; px[o + 2] = 255; cuff++; } }
      } else if (map[i] !== big && s.cap > s.n * 0.25 && s.n > 300 && !keep.has(map[i])) { if (px[o + 2] < 128) cap++; px[o] = 0; px[o + 2] = 255; } else if (map[i] !== big && s.hair > s.n * 0.25 && s.n > 300 && !keep.has(map[i])) { px[o] = 255; px[o + 2] = 0; } }
    if (name === 'Head' && CLOSE[id]) close(px, map, N, CLOSE[id]);
    // (a blonde: her hair dark in the picture itself, and what's said of its colour with it; behind an ear the light strands were taken for skin)
    if (name === 'Head' && DARK[id]) {
      const T = m.getBaseColorTexture(), q = await sharp(Buffer.from(T.getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true }), M = q.info.width, f = M / N, L = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }, G = (c) => Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)), tint = [1.15, 0.95, 0.8].map((c) => c * DARK[id]), dark = (r, g, b) => { const l = r * 0.2126 + g * 0.7152 + b * 0.0722; return tint.map((c) => l * c); };
      for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) { const j = Math.floor(y / f) * N + Math.floor(x / f), k = keep.has(map[j]) ? 0 : px[j * 3] / 255; if (k < 0.05) continue; const o = (y * M + x) * 3, [r, g, b] = [L(q.data[o]), L(q.data[o + 1]), L(q.data[o + 2])]; if (y / M > 0.225 && y / M < 0.3 && x / M > 0.36 && x / M < 0.64) continue; const d = dark(r, g, b); [r, g, b].forEach((c, i) => { q.data[o + i] = G(c + (d[i] - c) * k); }); }
      T.setImage(new Uint8Array(await sharp(q.data, { raw: { width: M, height: M, channels: 3 } }).webp({ quality: 90, effort: 6 }).toBuffer())).setMimeType('image/webp');
      for (const nd of R.listNodes()) { const e = nd.getExtras(); if (e.about?.scalp) nd.setExtras({ ...e, about: { ...e.about, scalp: dark(...e.about.scalp) } }); }
    }
    fill(px, map, N); for (let i = 1; i < px.length; i += 3) px[i] = Math.min(255, Math.round(px[i] / 12) * 12);
    t.setImage(new Uint8Array(await sharp(px, { raw: { width: N, height: N, channels: 3 } }).webp({ lossless: true, effort: 6 }).toBuffer())).setMimeType('image/webp'); said.push(`${name}: belt ${belt}, cuffs ${cuff}, cap ${cap}`);
  }
  // (the relief and the hair at half the size: nobody sees the difference, and each of them is on the graphics card)
  for (const m of R.listMaterials()) { const L = [[m.getNormalTexture(), 90]]; if (m.getName() === 'hair') L.push([m.getBaseColorTexture(), 88]); for (const [t, quality] of L) { if (!t || t.getSize()[0] <= 512) continue; t.setImage(new Uint8Array(await sharp(Buffer.from(t.getImage())).resize(512, 512).webp({ quality, alphaQuality: 95, effort: 6 }).toBuffer())).setMimeType('image/webp'); } }
  await doc.transform(prune({ keepAttributes: true, keepExtras: true })); const f = path.join(out, `${id}.glb`); await io.write(f, doc); console.log(id, (fs.statSync(path.join(src, `${id}.glb`)).size / 1024 | 0), '->', (fs.statSync(f).size / 1024 | 0), 'KB', said.join('; '));
}
for (const f of fs.readdirSync(out)) if (f.endsWith('.glb') && !WHO.includes(f.slice(0, -4))) fs.rmSync(path.join(out, f));
console.log('stamped', stampModels(path.join(here, '..')));
