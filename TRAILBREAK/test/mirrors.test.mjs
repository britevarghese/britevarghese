// A car's mirrors (render/Mirrors.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

// ('three' is the game's own copy, as index.html's import map has it; public/ has no package.json to call it a module)
const three = new URL('../public/vendor/three/three.module.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, next) {
  if (s === 'three') return { url: ${JSON.stringify(three)}, format: 'module', shortCircuit: true };
  const r = await next(s, c);
  return r.url.includes('/vendor/three/') ? { ...r, format: 'module' } : r;
}`));
const THREE = await import('three');
const { Mirror } = await import('../src/render/Mirrors.js');

test('a model with mirrors can be cloned, as the showroom floor clones the car for its reflection', () => {
  const car = new THREE.Group();
  const m = new Mirror(0.24, 0.16, null), round = new Mirror(0.12, 0.12, null, true);
  car.add(m.mesh, round.mesh);
  const copy = car.clone();
  assert.equal(copy.children.length, 2);
  assert.equal(copy.children[0].geometry, m.mesh.geometry);
  assert.notEqual(copy.children[0], m.mesh);
});
