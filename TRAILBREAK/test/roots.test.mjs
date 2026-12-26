// The roots and logs across a map's trails (render/Roots.js): a mesh to each square of the map that has any, and only the near
// ones drawn. (One mesh for the whole map was drawn whole, twice a frame, wherever the camera looked.)
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

const three = new URL('../public/vendor/three/', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`
  const three = ${JSON.stringify(three)};
  export async function resolve(s, c, next) {
    if (s === 'three') return { url: three + 'three.module.js', shortCircuit: true, format: 'module' };
    if (s.startsWith('three/addons/')) return { url: three + 'addons/' + s.slice(13), shortCircuit: true, format: 'module' };
    const r = await next(s, c);
    return r.url.startsWith(three) ? { ...r, format: 'module' } : r;
  }
  export async function load(u, c, next) { return next(u, u.startsWith(three) ? { ...c, format: 'module' } : c); }`), import.meta.url);

const { Roots } = await import('../src/render/Roots.js');

const log = (x, z, seed) => ({ x, y: 1, z, dx: 1, dy: 0, dz: 0, u0: -2, len: 4, r0: 0.2, r1: 0.18, seed });
const at = (x, z) => ({ position: { x, y: 3, z } });

test('roots and logs are drawn a square at a time, those near enough to be seen', () => {
  const added = [], R = new Roots({ worn: { lines: [] }, logs: [log(10, 10, 1), log(14, 20, 2), log(500, 10, 3), log(-900, -900, 4)] }, { add: (m) => added.push(m) });
  assert.equal(R.meshes.length, 3, 'the two near each other are one'); assert.equal(added.length, 3);
  const tris = (m) => m.geometry.index.count / 3, one = Math.min(...R.meshes.map(tris)); assert.deepEqual(R.meshes.map(tris).sort((a, b) => a - b), [one, one, one * 2]);
  assert.ok(R.meshes.every((m) => !m.visible), 'none until the camera is known');
  const seen = (x, z) => { R.update(at(x, z)); return R.meshes.map((m) => m.visible); };
  assert.deepEqual(seen(0, 0), [true, false, false]); assert.deepEqual(seen(400, 0), [false, true, false]); assert.deepEqual(seen(-900, -880), [false, false, true]); assert.deepEqual(seen(0, 900), [false, false, false]);
  // (nearer on low graphics)
  R.setQuality('high'); assert.ok(seen(180, 10)[0]); R.setQuality('low'); assert.ok(!seen(180, 10)[0]); assert.ok(seen(100, 10)[0]);
  R.rest(); assert.ok(R.meshes.every((m) => !m.visible));
  R.setShadows(true); assert.ok(R.meshes.every((m) => m.castShadow)); R.dispose();
});

test('a map with none has none', () => { const R = new Roots({ worn: { lines: [] }, logs: [] }, { add() {} }); assert.equal(R.meshes.length, 0); R.update(at(0, 0)); R.dispose(); });
