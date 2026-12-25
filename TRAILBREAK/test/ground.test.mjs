// The ground's look (render/Terrain.js): loose earth, sand and gravel take on some of each other's colour near an edge.
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

const three = new URL('../public/vendor/three/three.module.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, next) {
  if (s === 'three') return { url: ${JSON.stringify(three)}, format: 'module', shortCircuit: true };
  if (s.startsWith('three/addons/')) return { url: ${JSON.stringify(new URL('../public/vendor/three/addons/', import.meta.url).href)} + s.slice(13), format: 'module', shortCircuit: true };
  const r = await next(s, c); return r.url.includes('/vendor/three/') ? { ...r, format: 'module' } : r; }
  export async function load(u, c, next) { return next(u, u.includes('/vendor/three/') ? { ...c, format: 'module' } : c); }`), import.meta.url);
const { TerrainRenderer } = await import('../src/render/Terrain.js');

const layers = [{ name: 'grass' }, { name: 'dirt' }, { name: 'sand' }], N = 129, CS = 2, CN = 65;
/** The bare ground's colours round about, of a field laid out by at(i, k) => layer, in the layers' colours. */
function tones(at, colours) {
  const splat = new Uint8Array(N * N), col = new Uint8Array(CN * CN * 3);
  for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) splat[k * N + i] = at(i, k);
  for (let k = 0; k < CN; k++) for (let i = 0; i < CN; i++) for (let c = 0; c < 3; c++) col[(k * CN + i) * 3 + c] = Math.round(Math.sqrt(colours[at(i * CS, k * CS)][c]) * 255);
  const t = TerrainRenderer.prototype.bareTones.call({ world: { N }, layers, splat }, col, CN, CS);
  // (at a point of the grid, metres: a cell of it is four)
  return (x, z) => { const o = (Math.floor(z / 4) * t.n + Math.floor(x / 4)) * 4; return [...t.data.subarray(o, o + 3)].map((v) => (v / 255) ** 2).concat(t.data[o + 3] / 255); };
}
const near = (a, b, e, what) => assert.ok(Math.abs(a - b) < e, `${what}: ${a.toFixed(3)}, not ${b}`);

test('where sand meets earth the colour goes from the one to the other over some metres, and is each one\'s own away from it', () => {
  const at = tones((i) => (i < 64 ? 1 : 2), [[0, 1, 0], [0.2, 0.1, 0.05], [0.5, 0.4, 0.3]]);
  near(at(20, 60)[0], 0.2, 0.01, 'earth'); near(at(110, 60)[0], 0.5, 0.01, 'sand');
  const a = at(61, 60)[0], b = at(66, 60)[0]; assert.ok(a > 0.22 && a < 0.35 && b > 0.35 && b < 0.48, `${a.toFixed(2)} and ${b.toFixed(2)} at the edge`);
});

test('grass gives none of its green to the earth beside it, and a meadow has no bare colour at all', () => {
  const at = tones((i) => (i < 64 ? 0 : 1), [[0.05, 0.9, 0.05], [0.2, 0.1, 0.05], [0, 0, 0]]);
  near(at(66, 60)[1], 0.1, 0.01, 'the earth by the grass'); assert.equal(at(20, 60)[3], 0); assert.ok(at(110, 60)[3] > 0.95);
});
