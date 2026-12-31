// A map of the open world, built, as a file (tools/maps.mjs makes them; the installed game comes with all of them:
// world/WorldLoader.js): its numbers as JSON and its grids beside it, packed, so it is read in a moment and comes out exactly
// as it was built. And the fingerprint that says what it was built by.
//
// The ground's heights are whole steps of a millimetre (STEP: world/BigWorldGen.js lays it so), and a file keeps each as what it differs by from the plane through the three beside it that came
// before: a few bits instead of thirty-two. With that, and all of it deflated, the maps are a fifth of the size they were: 920 MB on every player's disk, and most of the installer.
const KINDS = { Float32Array, Float64Array, Uint8Array, Int8Array, Uint16Array, Int16Array, Uint32Array, Int32Array };
const MAGIC = 0x324d4254;                                  // ('TBM2')
/** What a height is a whole number of (m): a power of two, so that every one is exact as a float. */
export const STEP = 1 / 1024;

/** Heights (or any lengths) as whole steps, in place. */
export function inSteps(a) { for (let i = 0; i < a.length; i++) a[i] = Math.round(a[i] / STEP) * STEP; return a; }

const through = async (b, S) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(S)).arrayBuffer());
const deflate = (b) => through(b, new CompressionStream('deflate-raw')), inflate = (b) => through(b, new DecompressionStream('deflate-raw'));

/** Bytes of so many a number, each kind of byte together (the first of every number, then the second, ...): they pack better so. */
function planes(b, k) { const n = b.length / k, o = new Uint8Array(b.length); for (let p = 0; p < k; p++) for (let i = 0, q = p * n; i < n; i++) o[q + i] = b[i * k + p]; return o; }
function whole(b, k) { const n = b.length / k, o = new Uint8Array(b.length); for (let p = 0; p < k; p++) for (let i = 0, q = p * n; i < n; i++) o[i * k + p] = b[q + i]; return o; }

/** Floats that are all whole steps, as what each differs from its guess by: from its left, the one above and the one between (a square grid), or from the one before (a list). null: they aren't. */
function guessed(a) {
  const n = a.length, Q = new Int32Array(n); for (let i = 0; i < n; i++) { const q = a[i] / STEP; if (!(Math.abs(q) < 5e8) || q !== Math.trunc(q) || Object.is(q, -0)) return null; Q[i] = q; }
  const N = Math.round(Math.sqrt(n)), W = N * N === n && N > 64 ? N : 0, R = new Uint32Array(n); let most = 0;
  for (let i = 0; i < n; i++) { const x = W ? i % W : i, y = W ? (i / W) | 0 : 0, l = x ? Q[i - 1] : 0, u = y ? Q[i - W] : 0, r = Q[i] - (x && y ? l + u - Q[i - W - 1] : l + u), z = r < 0 ? -2 * r - 1 : 2 * r; R[i] = z; if (z > most) most = z; }
  const k = most < 256 ? 1 : most < 65536 ? 2 : most < 16777216 ? 3 : 4, o = new Uint8Array(n * k); for (let p = 0; p < k; p++) for (let i = 0, q = p * n; i < n; i++) o[q + i] = (R[i] >>> (8 * p)) & 255; return { b: o, k, w: W };
}
function known(b, n, k, W) {
  const o = new Float32Array(n), Q = new Int32Array(n); for (let i = 0; i < n; i++) { let z = b[i]; for (let p = 1; p < k; p++) z += b[p * n + i] * 2 ** (8 * p); Q[i] = z % 2 ? -(z + 1) / 2 : z / 2; }
  if (!W) { let s = 0; for (let i = 0; i < n; i++) o[i] = (s += Q[i]) * STEP; return o; }
  for (let y = 0, i = 0; y < W; y++) { let l = 0, c = 0; for (let x = 0; x < W; x++, i++) { const u = y ? Q[i - W] : 0; l = Q[i] + (x && y ? l + u - c : l + u); c = u; Q[i] = l; o[i] = l * STEP; } } return o;
}

/** A map's data (plain values, lists and typed arrays) as the parts of a file: a promise of [Uint8Array, ...]. */
export async function packMap(data) {
  const parts = [], arrays = []; let at = 0;
  const put = (v) => {
    if (ArrayBuffer.isView(v)) { const e = { $a: v.constructor.name, n: v.length }; arrays.push([e, v]); return e; }
    if (typeof v === 'number' && !Number.isFinite(v)) return { $n: String(v) };
    if (Array.isArray(v)) return v.map(put);
    if (v && typeof v === 'object') {
      if (Object.getPrototypeOf(v) !== Object.prototype) throw new Error(`a map holds a ${v.constructor.name}: not kept in its file`);
      return Object.fromEntries(Object.entries(v).filter(([, x]) => typeof x !== 'function').map(([k, x]) => [k, put(x)]));
    }
    return v;
  };
  const tree = put(data);
  for (const [e, v] of arrays) {
    let b = new Uint8Array(v.buffer, v.byteOffset, v.byteLength); const g = v instanceof Float32Array && v.length > 64 ? guessed(v) : null, k = v.BYTES_PER_ELEMENT;
    // (c: how it is packed: 1 deflated, 2 its bytes sorted by kind first, 3 as differences from a guess; k bytes each, w to a row)
    if (b.length > 64) { const p = g ? g.b : k > 1 ? planes(b, k) : b, z = await deflate(p); if (z.length < b.length * 0.97) { e.c = g ? 3 : k > 1 ? 2 : 1; if (g) { e.k = g.k; e.w = g.w; } b = z; } }
    e.o = at; e.l = b.length; at += b.length; parts.push(b);
  }
  const json = await deflate(new TextEncoder().encode(JSON.stringify(tree))), head = new Uint8Array(16 + json.length), V = new DataView(head.buffer);
  V.setUint32(0, MAGIC, true); V.setUint32(4, json.length, true); V.setFloat64(8, at, true); head.set(json, 16);
  return [head, ...parts];
}

/** The map in a file (an ArrayBuffer), as it was built: a promise of it. Fails if it isn't one, or not all of it. */
export async function unpackMap(buffer) {
  const V = new DataView(buffer);
  if (buffer.byteLength < 16 || V.getUint32(0, true) !== MAGIC) throw new Error('not a map file');
  const from = 16 + V.getUint32(4, true);
  if (buffer.byteLength !== from + V.getFloat64(8, true)) throw new Error('the map file is cut short');
  const tree = JSON.parse(new TextDecoder().decode(await inflate(new Uint8Array(buffer, 16, from - 16)))), wait = [];
  const grid = async (e) => {
    const K = KINDS[e.$a], raw = new Uint8Array(buffer, from + e.o, e.l); if (!e.c) return new K(raw.slice().buffer);
    const b = await inflate(raw); return e.c === 3 ? known(b, e.n, e.k, e.w) : new K((e.c === 2 ? whole(b, K.BYTES_PER_ELEMENT) : b).buffer);
  };
  const get = (o, k) => { const v = o[k]; if (!v || typeof v !== 'object') return; if (v.$a) { wait.push(grid(v).then((a) => { if (a.length !== v.n) throw new Error('the map file is damaged'); o[k] = a; })); return; } if (v.$n) { o[k] = Number(v.$n); return; } for (const q in v) get(v, q); };
  const top = { tree }; get(top, 'tree'); await Promise.all(wait); return top.tree;
}

/**
 * A fingerprint of everything a map is built from: the generator's modules (found by following their imports from
 * world/BigWorldGen.js, and from world/Breakables.js: what stands about on it; root: where those are) and the real terrain's data. A change to any of them builds the maps afresh. text(url),
 * bytes(name): how they are read (over the web in the game, from the disk where the files are made). Line ends don't count
 * (Windows' git writes its own).
 */
export async function fingerprint(root, text, bytes) {
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  const eat = (b) => { for (let i = 0; i < b.length; i++) { h1 = Math.imul(h1 ^ b[i], 0x01000193) >>> 0; h2 = Math.imul(h2 ^ b[i], 0x5bd1e995) >>> 0; } };
  const seen = new Set(), queue = [root].flat();
  while (queue.length) {
    const url = queue.shift();
    if (seen.has(url)) continue;
    seen.add(url);
    const t = (await text(url)).replace(/\r\n/g, '\n');
    eat(new TextEncoder().encode(t));
    for (const m of t.matchAll(/^\s*(?:import|export)\s[^'"]*?from\s+['"](\.[^'"]+)['"]/gm)) queue.push(new URL(m[1], url).href);
  }
  for (const name of ['height', 'far', 'cover']) eat(await bytes(name));
  return `${h1.toString(36)}${h2.toString(36)}`;
}
