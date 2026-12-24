// A map of the open world, built, as a file (tools/maps.mjs makes them; the installed game comes with all of them:
// world/WorldLoader.js): its numbers as JSON and its grids beside it as they are in memory, so it is read in a moment and
// comes out exactly as it was built. And the fingerprint that says what it was built by.
const KINDS = { Float32Array, Float64Array, Uint8Array, Int8Array, Uint16Array, Int16Array, Uint32Array, Int32Array };
const MAGIC = 0x314d4254;                                  // ('TBM1')

/** A map's data (plain values, lists and typed arrays) as the parts of a file: [Uint8Array, ...]. */
export function packMap(data) {
  const parts = []; let at = 0;
  const put = (v) => {
    if (ArrayBuffer.isView(v)) {
      const b = new Uint8Array(v.buffer, v.byteOffset, v.byteLength), o = at, pad = (8 - b.length % 8) % 8;
      parts.push(b); if (pad) parts.push(new Uint8Array(pad)); at += b.length + pad;
      return { $a: v.constructor.name, o, n: v.length };
    }
    if (typeof v === 'number' && !Number.isFinite(v)) return { $n: String(v) };
    if (Array.isArray(v)) return v.map(put);
    if (v && typeof v === 'object') {
      if (Object.getPrototypeOf(v) !== Object.prototype) throw new Error(`a map holds a ${v.constructor.name}: not kept in its file`);
      return Object.fromEntries(Object.entries(v).filter(([, x]) => typeof x !== 'function').map(([k, x]) => [k, put(x)]));
    }
    return v;
  };
  const json = new TextEncoder().encode(JSON.stringify(put(data))), head = new Uint8Array(16 + json.length + (8 - json.length % 8) % 8);
  new DataView(head.buffer).setUint32(0, MAGIC, true); new DataView(head.buffer).setUint32(4, json.length, true); new DataView(head.buffer).setFloat64(8, at, true);
  head.set(json, 16);
  return [head, ...parts];
}

/** The map in a file (an ArrayBuffer), as it was built. Throws if it isn't one, or not all of it. */
export function unpackMap(buffer) {
  const V = new DataView(buffer);
  if (buffer.byteLength < 16 || V.getUint32(0, true) !== MAGIC) throw new Error('not a map file');
  const n = V.getUint32(4, true), from = 16 + n + (8 - n % 8) % 8;
  if (buffer.byteLength !== from + V.getFloat64(8, true)) throw new Error('the map file is cut short');
  const get = (v) => {
    if (Array.isArray(v)) { for (let i = 0; i < v.length; i++) if (v[i] && typeof v[i] === 'object') v[i] = get(v[i]); return v; }
    if (v.$a) { const K = KINDS[v.$a]; return new K(buffer.slice(from + v.o, from + v.o + v.n * K.BYTES_PER_ELEMENT)); }
    if (v.$n) return Number(v.$n);
    for (const k in v) if (v[k] && typeof v[k] === 'object') v[k] = get(v[k]);
    return v;
  };
  return get(JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 16, n))));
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
