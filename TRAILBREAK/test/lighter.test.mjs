// Lighter copies of a truck's shapes for a distance (render/Lighter.js), and which of them is drawn (render/TruckModel.js detail).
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
const { lighter, lighterSlowly, triangles } = await import('../src/render/Lighter.js');
const { TruckModel } = await import('../src/render/TruckModel.js');

test('far fewer triangles, nowhere further off than its cubes are wide, facing the same way', async () => {
  const g = new THREE.SphereGeometry(1, 300, 200), l = lighter(g, 0.05), P = l.attributes.position, N = l.attributes.normal; let off = 0, turned = 1;
  assert.ok(triangles(l) < triangles(g) / 5, `${triangles(l)} of ${triangles(g)}`); assert.ok(triangles(l) > 4000);
  for (let i = 0; i < P.count; i++) { const r = Math.hypot(P.getX(i), P.getY(i), P.getZ(i)); off = Math.max(off, Math.abs(r - 1)); turned = Math.min(turned, (P.getX(i) * N.getX(i) + P.getY(i) * N.getY(i) + P.getZ(i) * N.getZ(i)) / r); }
  assert.ok(off < 0.05, `${off}`); assert.ok(turned > 0.9, `${turned}`); assert.ok(l.attributes.uv);
  // (wound the same way: seen from outside)
  const ix = l.index, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); let out = 0; for (let t = 0; t < ix.count; t += 3) { a.fromBufferAttribute(P, ix.getX(t)); b.fromBufferAttribute(P, ix.getX(t + 1)); c.fromBufferAttribute(P, ix.getX(t + 2)); const n = b.clone().sub(a).cross(c.clone().sub(a)); out += n.dot(a) > 0; } assert.ok(out / (ix.count / 3) > 0.99, `${out / (ix.count / 3)}`);
  // (a little at a time, the same)
  let turns = 0; const s = await lighterSlowly(g, 0.05, async () => { turns++; }); assert.deepEqual([...s.index.array], [...ix.array]); assert.ok(turns >= 4);
});

test('a hard edge stays one; colours and other marks come along; a shape already light is left alone', () => {
  const g = new THREE.BoxGeometry(1, 1, 1, 40, 40, 40), n = g.attributes.position.count; g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(0.5), 3)); g.setAttribute('uv1', new THREE.BufferAttribute(new Float32Array(n * 2).fill(0.25), 2));
  const l = lighter(g, 0.2), N = l.attributes.normal; for (let i = 0; i < N.count; i++) assert.ok(Math.max(Math.abs(N.getX(i)), Math.abs(N.getY(i)), Math.abs(N.getZ(i))) > 0.99, 'square to its face'); assert.equal(l.attributes.color.getX(0), 0.5); assert.equal(l.attributes.uv1.getX(0), 0.25);
  assert.equal(lighter(new THREE.BoxGeometry(1, 1, 1), 0.05), null);
});

test('which is drawn: by how far off, without flickering between two; one bent keeps its own but from far off', () => {
  const near = { id: 'near' }, mid = { id: 'mid' }, far = { id: 'far' }, o = { geometry: near }, small = { layers: { mask: 1 } }, m = Object.assign(Object.create(TruckModel.prototype), { level: 0, light: [{ o, base: near, near, mid, far }], small: [small] });
  const at = (d) => { m.detailAt(d); return o.geometry.id; };
  assert.equal(at(10), 'near'); assert.equal(at(30), 'mid'); assert.equal(at(23), 'mid'); assert.equal(at(20), 'near'); assert.equal(at(80), 'far'); assert.equal(small.layers.mask, 0); assert.equal(at(61), 'far'); assert.equal(at(40), 'mid'); assert.equal(small.layers.mask, 1);
  m.detail(0); const bent = { id: 'bent' }; o.geometry = bent; assert.equal(at(30), 'bent'); assert.equal(at(90), 'far'); assert.equal(at(5), 'bent');
});
