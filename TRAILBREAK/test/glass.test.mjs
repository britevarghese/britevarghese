// A car's windscreen told from the rest of its glass as it loads (render/TruckAssets.js windscreenOf): however far back it lies, and nothing else with it.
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
const THREE = await import('three');
const { windscreenOf } = await import('../src/render/TruckAssets.js');

/** A pane from [z, y] at its foot to [z, y] at its head, w wide, as two triangles. */
const pane = ([z0, y0], [z1, y1], w = 1.3) => [[-w / 2, y0, z0], [w / 2, y0, z0], [w / 2, y1, z1], [-w / 2, y0, z0], [w / 2, y1, z1], [-w / 2, y1, z1]];
const side = (x) => [[x, 0.9, 0.4], [x, 0.9, -0.6], [x, 1.25, -0.4], [x, 0.9, 0.4], [x, 1.25, -0.4], [x, 1.25, 0.1]];
const glass = (...parts) => { const p = parts.flat(2), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; };
const tris = (g) => (g ? g.index.count / 3 : 0), car = { roofY: 1.38, roofZ: [-0.95, 0.15] };

test('a windscreen is one however far back it lies: a coupe\'s at 25 degrees, a truck\'s at 60; the roof, the back window and the doors\' are not', () => {
  for (const [name, foot, head, layout] of [['a coupe', [0.95, 0.95], [0.15, 1.33], car], ['a truck', [0.9, 1.2], [0.55, 1.8], { roofY: 1.85, roofZ: [-0.9, 0.5] }]]) {
    const back = [-1.5, layout.roofY - 0.4], g = glass(pane(foot, head), pane([-0.9, layout.roofY - 0.03], back), pane([0.1, layout.roofY], [-0.8, layout.roofY]), side(0.7), side(-0.7)), [front, rest] = windscreenOf(g, layout);
    assert.equal(tris(front), 2, `${name}'s windscreen`); assert.equal(tris(rest), 8, `${name}'s other glass`);
    front.computeBoundingBox(); assert.ok(front.boundingBox.min.z > 0.1, 'only its own corners kept, or its size is the whole car\'s');
  }
  const [none, all] = windscreenOf(glass(side(0.7)), car); assert.equal(none, null); assert.ok(all);
});
