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

test('whole numbers standing for parts of one, points woven together, and no index: read as three.js reads them; for several sizes at a time', async () => {
  const { gatherAll } = await import('../src/render/Gather.js'), { lighterAway } = await import('../src/render/Lighter.js');
  const g = new THREE.SphereGeometry(1, 120, 80), P = g.attributes.position, N = g.attributes.normal, n = P.count, woven = new Float32Array(n * 7), small = new Int8Array(n * 3);
  for (let i = 0; i < n; i++) { woven.set([P.getX(i), P.getY(i), P.getZ(i), 0.5, 0.25, 9, 9], i * 7); for (let k = 0; k < 3; k++) small[i * 3 + k] = Math.round(N.getComponent(i, k) * 127); }
  const B = new THREE.InterleavedBuffer(woven, 7), h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.InterleavedBufferAttribute(B, 3, 0)); h.setAttribute('uv', new THREE.InterleavedBufferAttribute(B, 2, 3)); h.setAttribute('normal', new THREE.BufferAttribute(small, 3, true)); h.setIndex(g.index);
  const a = lighter(g, 0.1), b = lighter(h, 0.1); assert.equal(b.attributes.uv.getX(5), 0.5); assert.equal(b.attributes.uv.getY(5), 0.25); assert.ok(Math.abs(triangles(a) - triangles(b)) < triangles(a) * 0.05);
  for (let i = 0; i < b.attributes.position.count; i += 7) { const r = Math.hypot(...[0, 1, 2].map((k) => b.attributes.position.getComponent(i, k))), l = Math.hypot(...[0, 1, 2].map((k) => b.attributes.normal.getComponent(i, k))); assert.ok(Math.abs(r - 1) < 0.1); assert.ok(Math.abs(l - 1) < 1e-3); }
  const loose = g.toNonIndexed(), c = lighter(loose, 0.1); assert.ok(triangles(c) < triangles(loose) / 2);
  const [mid, far] = await lighterAway(g, [0.05, 0.15], async () => {}); assert.ok(triangles(far) < triangles(mid) && triangles(mid) < triangles(g)); assert.deepEqual([...far.index.array], [...lighter(mid, 0.15).index.array]);
  assert.deepEqual(gatherAll({ at: { array: new Float32Array(9), size: 3, count: 3 }, faces: null, rest: [], index: null }, [1, 2]), [null, null]);
});
