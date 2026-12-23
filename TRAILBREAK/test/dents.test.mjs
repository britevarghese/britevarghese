// A model body's shapes are shared by every truck of its kind (render/TruckModel.js modelBody): a dent in one truck is
// pressed into that truck's own copy of the panel, never into the others'.
import { test } from 'node:test';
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

const THREE = await import('three');
const { TruckModel } = await import('../src/render/TruckModel.js');

const truck = (geometry) => ({ detail() {}, bodyOffset: { x: 0, y: 0, z: 0 }, dentMeshes: [new THREE.Mesh(geometry)] });
const dent = [{ p: [0, 0, 0.5], d: [0, 0, -1], depth: 0.1, r: 0.4 }];
const press = (t, d = dent) => TruckModel.prototype.applyDents.call(t, d);

test('a dent copies a shared panel first: the other trucks of its kind keep theirs whole', () => {
  const panel = new THREE.BoxGeometry(1, 1, 1, 8, 8, 8);
  panel.userData.cached = true;
  const whole = panel.attributes.position.array.slice();
  const a = truck(panel), b = truck(panel);
  press(a);
  assert.deepEqual(panel.attributes.position.array, whole);
  assert.equal(b.dentMeshes[0].geometry, panel);
  const g = a.dentMeshes[0].geometry;
  assert.notEqual(g, panel);
  assert.ok(!g.userData.cached, 'its own copy: let go of with the truck');
  assert.ok(panel.userData.cached, 'and the shared one still is shared');
  const moved = g.attributes.position.array.filter((v, i) => Math.abs(v - whole[i]) > 0.01).length;
  assert.ok(moved > 5, `${moved} points pressed in`);
  // (a second dent goes into the copy it has)
  press(a);
  assert.equal(a.dentMeshes[0].geometry, g);
});

test('a dent out of reach of a shared panel copies nothing', () => {
  const panel = new THREE.BoxGeometry(1, 1, 1, 4, 4, 4);
  panel.userData.cached = true;
  const a = truck(panel);
  press(a, [{ p: [5, 0, 0], d: [-1, 0, 0], depth: 0.1, r: 0.3 }]);
  assert.equal(a.dentMeshes[0].geometry, panel);
});
