// The scanned things in the camps' yards (Poly Haven, CC0), thinned to what a game can draw and packed together:
//   node make.mjs <folder with each model's glTF> <folder with meshoptimizer installed>
// writes public/assets/yard/yard.bin: 'YARD', the length of its list (JSON: each thing's name, size, and where its near and
// far shapes are), then the shapes: positions (16 bit over the thing's box), normals (8 bit), places in the picture sheet
// (16 bit), triangles (16 bit). The sheet itself (4096 x 2048, a 512 px tile for each surface): atlas.py.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const [from, npm] = process.argv.slice(2), here = new URL('.', import.meta.url);
const { MeshoptSimplifier } = await import(pathToFileURL(`${npm}/node_modules/meshoptimizer/index.js`));
await MeshoptSimplifier.ready;
const list = JSON.parse(readFileSync(new URL('list.json', here))), COLS = 8, ROWS = 4, PAD = 8 / 512;
const out = [], chunks = [], tiles = []; let at = 0;
const add = (a) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), o = at; chunks.push(b); at += b.length; const pad = (4 - at % 4) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); at += pad; } return o; };
const mul = (a, b) => { const o = new Array(16).fill(0); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k]; return o; };
const local = (n) => {
  if (n.matrix) return n.matrix;
  const [x, y, z, w] = n.rotation || [0, 0, 0, 1], [a, b, c] = n.scale || [1, 1, 1], t = n.translation || [0, 0, 0];
  return [(1 - 2 * (y * y + z * z)) * a, 2 * (x * y + z * w) * a, 2 * (x * z - y * w) * a, 0, 2 * (x * y - z * w) * b, (1 - 2 * (x * x + z * z)) * b, 2 * (y * z + x * w) * b, 0, 2 * (x * z + y * w) * c, 2 * (y * z - x * w) * c, (1 - 2 * (x * x + y * y)) * c, 0, ...t, 1];
};

for (const [name, [scan, near, only]] of Object.entries(list)) {
  const dir = `${from}/${scan}`, g = JSON.parse(readFileSync(`${dir}/${scan}.gltf`)), bins = g.buffers.map((b) => readFileSync(`${dir}/${b.uri}`));
  const read = (i) => {
    const a = g.accessors[i], v = g.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type], T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array }[a.componentType];
    const o = new Float64Array(a.count * n), step = v.byteStride || n * T.BYTES_PER_ELEMENT, B = bins[v.buffer], w = T.BYTES_PER_ELEMENT;
    for (let k = 0; k < a.count; k++) for (let j = 0; j < n; j++) { const p = (v.byteOffset || 0) + (a.byteOffset || 0) + k * step + j * w; o[k * n + j] = w === 4 ? (T === Float32Array ? B.readFloatLE(p) : B.readUInt32LE(p)) : w === 2 ? B.readUInt16LE(p) : B[p]; }
    return o;
  };
  const V = [], I = [], seen = new Map(), mine = []; let wild = 0;
  const tileOf = (m) => { const key = `${scan}/${g.images[g.textures[g.materials[m].pbrMetallicRoughness.baseColorTexture.index].source].uri.split('/').pop()}`; let i = tiles.indexOf(key); if (i < 0) { i = tiles.length; tiles.push(key); } if (!mine.includes(i)) mine.push(i); return i; };
  const walk = (i, up) => {
    const n = g.nodes[i], M = mul(up, local(n));
    if (n.mesh !== undefined) for (const p of g.meshes[n.mesh].primitives) {
      if (only && g.materials[p.material].name !== only) continue;
      const t = tileOf(p.material), P = read(p.attributes.POSITION), N = read(p.attributes.NORMAL), U = read(p.attributes.TEXCOORD_0), ix = read(p.indices);
      // (this piece's own place in its picture: whole tiles taken off, if it is laid beyond the picture's edge)
      let u0 = Infinity, v0 = Infinity; for (let k = 0; k < U.length; k += 2) { u0 = Math.min(u0, U[k]); v0 = Math.min(v0, U[k + 1]); } u0 = Math.floor(u0 + 1e-3); v0 = Math.floor(v0 + 1e-3);
      for (const k of ix) {
        const x = P[k * 3], y = P[k * 3 + 1], z = P[k * 3 + 2], a = N[k * 3], b = N[k * 3 + 1], c = N[k * 3 + 2];
        const nn = [M[0] * a + M[4] * b + M[8] * c, M[1] * a + M[5] * b + M[9] * c, M[2] * a + M[6] * b + M[10] * c], l = Math.hypot(...nn) || 1;
        let u = U[k * 2] - u0, v = U[k * 2 + 1] - v0; if (u > 1.001 || v > 1.001 || u < 0 || v < 0) wild++;
        u = Math.min(1, Math.max(0, u)); v = Math.min(1, Math.max(0, v));
        const e = [M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14], nn[0] / l, nn[1] / l, nn[2] / l, (t % COLS + PAD + u * (1 - 2 * PAD)) / COLS, (Math.floor(t / COLS) + PAD + v * (1 - 2 * PAD)) / ROWS];
        const key = e.map((q) => q.toFixed(5)).join(); let id = seen.get(key); if (id === undefined) { id = V.length; seen.set(key, id); V.push(e); } I.push(id);
      }
    }
    for (const c of n.children || []) walk(c, M);
  };
  for (const r of g.scenes[g.scene || 0].nodes) walk(r, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  let verts = V, idx = I;
  // (two bins in one file: the first of them)
  if (name === 'bin') { const xs = V.map((e) => e[0]), mid = (Math.min(...xs) + Math.max(...xs)) / 2; idx = []; for (let k = 0; k < I.length; k += 3) if (V[I[k]][0] < mid) idx.push(I[k], I[k + 1], I[k + 2]); }
  const lo = [0, 1, 2].map((j) => Infinity), hi = lo.map(() => -Infinity); for (const i of idx) for (let j = 0; j < 3; j++) { lo[j] = Math.min(lo[j], verts[i][j]); hi[j] = Math.max(hi[j], verts[i][j]); }
  const pos = new Float32Array(verts.flatMap((e) => e.slice(0, 3))), att = new Float32Array(verts.flatMap((e) => e.slice(3, 8))), all = new Uint32Array(idx), thing = { name, lo: [lo[0] - (lo[0] + hi[0]) / 2, 0, lo[2] - (lo[2] + hi[2]) / 2], size: hi.map((h, j) => h - lo[j]), lods: [] };
  for (const [want, err, w] of [[near, 0.02, 0.5], [Math.max(60, Math.round(near / 7)), 0.12, 0.15]]) {
    let [ix] = MeshoptSimplifier.simplifyWithAttributes(all, pos, 3, att, 5, [w, w, w, w, w], null, Math.min(want * 3, all.length), err, ['Prune']);
    if (ix.length > want * 3 * 1.5) [ix] = MeshoptSimplifier.simplifySloppy(all, pos, 3, null, want * 3, 0.2);
    const map = new Map(), use = []; const re = Uint16Array.from(ix, (i) => { let n = map.get(i); if (n === undefined) { n = use.length; map.set(i, n); use.push(verts[i]); } return n; });
    const p = new Uint16Array(use.length * 3), n = new Int8Array(use.length * 3), u = new Uint16Array(use.length * 2);
    use.forEach((e, i) => { for (let j = 0; j < 3; j++) { p[i * 3 + j] = Math.round((e[j] - lo[j]) / (thing.size[j] || 1) * 65535); n[i * 3 + j] = Math.round(e[3 + j] * 127); } u[i * 2] = Math.round(e[6] * 65535); u[i * 2 + 1] = Math.round(e[7] * 65535); });
    thing.lods.push({ verts: use.length, tris: re.length / 3, p: add(p), n: add(n), u: add(u), i: add(re) });
  }
  out.push(thing);
  console.log(name.padEnd(12), thing.size.map((s) => s.toFixed(2)).join(' x '), 'm ', all.length / 3, '->', thing.lods.map((l) => l.tris).join(', '), wild ? `(${wild} corners off the picture)` : '');
}
if (tiles.length > COLS * ROWS) throw new Error(`${tiles.length} surfaces: no room`);
const head = Buffer.from(JSON.stringify({ things: out })), pad = Buffer.alloc((4 - head.length % 4) % 4, 32), n = Buffer.alloc(8); n.write('YARD'); n.writeUInt32LE(head.length + pad.length, 4);
writeFileSync(new URL('../../public/assets/yard/yard.bin', here), Buffer.concat([n, head, pad, ...chunks]));
writeFileSync(`${from}/tiles.json`, JSON.stringify(tiles));
console.log(tiles.length, 'surfaces,', Math.round(at / 1024), 'KB');
