// The maps the installed game comes with (world/MapFile.js, tools/maps.mjs): out of their files exactly as they were
// built, and only used where they are what this game would build.
import test from 'node:test';
import assert from 'node:assert/strict';
import { packMap, unpackMap, fingerprint } from '../src/world/MapFile.js';
import { versionNow } from '../tools/maps.mjs';
import { generateRegionWith, needs } from '../src/world/BigWorldGen.js';
import { useWorld } from '../src/world/maps/world.js';

const file = (d) => { const p = packMap(d), b = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let o = 0; for (const x of p) { b.set(x, o); o += x.length; } return b.buffer; };

test('out of its file a map is exactly what was put in: its grids, its lists, its odd numbers', () => {
  const d = { N: 5, half: 1024.5, heights: Float32Array.from([1.1, -Infinity, NaN, 3e-9, 7]), surface: Uint8Array.from([1, 2, 3]), trees: { x: new Float32Array(0), u: Uint16Array.from([65535]) }, trails: [{ name: 'Käte’s Way', points: [[0.1 + 0.2, -7], [1 / 3, 1e21]], hard: null, on: true, top: -Infinity, wide: Infinity }], none: undefined, empty: {} };
  const got = unpackMap(file(d)); delete d.none; assert.deepEqual(got, d); assert.equal(got.trails[0].points[0][0], 0.1 + 0.2);
  // (each grid its own, to be handed from one thread to another)
  assert.notEqual(got.heights.buffer, got.surface.buffer); assert.equal(got.heights.byteOffset, 0);
});

test('a file cut short, or something else, is refused; so is a map with more in it than a file can keep', () => {
  const b = file({ h: new Float32Array(100) }); assert.throws(() => unpackMap(b.slice(0, b.byteLength - 8)), /cut short/); assert.throws(() => unpackMap(new ArrayBuffer(64)), /not a map/); assert.throws(() => unpackMap(new ArrayBuffer(3)), /not a map/);
  assert.throws(() => packMap({ at: new Map() }), /Map/);
});

test('a real map, whole: Mudwater, built, written and read', async () => {
  useWorld('wilds'); assert.deepEqual(needs('mudwater'), []); const d = await generateRegionWith('mudwater', null, { yieldEvery: 1e9 }); delete d.map; delete d.farHeight;
  const got = unpackMap(file(d)); let grids = 0;
  // (grids byte for byte: told apart one number at a time, a million of them take a minute)
  const same = (a, b, k) => { if (ArrayBuffer.isView(a)) { grids++; assert.equal(a.constructor, b.constructor, k); assert.ok(Buffer.from(a.buffer, a.byteOffset, a.byteLength).equals(Buffer.from(b.buffer, b.byteOffset, b.byteLength)), k); } else if (a && typeof a === 'object') { assert.deepEqual(Object.keys(b).length, Object.keys(a).filter((q) => a[q] !== undefined && typeof a[q] !== 'function').length, k); for (const q in a) if (a[q] !== undefined && typeof a[q] !== 'function') same(a[q], b[q], `${k}.${q}`); } else if (!Object.is(a, b) && !(a === 0 && b === 0)) assert.fail(`${k}: ${b} for ${a}`); };
  same(d, got, 'map'); assert.ok(grids >= 9);
});

test('what it was built by: any module of the generator, whichever way its lines end', async () => {
  const src = { 'http://x/a.js': "import { b } from './b.js';\nlet a = 1;\n", 'http://x/b.js': 'export const b = 2;\n' }, of = (s) => fingerprint('http://x/a.js', async (u) => s[u], async (n) => new TextEncoder().encode(n)), v = await of(src);
  assert.equal(await of(Object.fromEntries(Object.entries(src).map(([k, t]) => [k, t.replace(/\n/g, '\r\n')]))), v); assert.notEqual(await of({ ...src, 'http://x/b.js': 'export const b = 3;\n' }), v);
  assert.match(await versionNow(), /^[0-9a-z]{8,}$/);
});
