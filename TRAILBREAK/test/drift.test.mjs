// The seven steps of a car sliding on tarmac: its panels rounded (render/Round.js), its tyres' smoke (render/Smoke.js, render/Effects.js) and black marks (render/SkidMarks.js), the lens that films it
// (render/Focus.js), what it mirrors (render/CarMirror.js): what can be told without a picture.
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { readFileSync } from 'node:fs';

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
const { rounded, roundedAll, splits, ROUND } = await import('../src/render/Round.js');
const { SkidMarks, blackOf } = await import('../src/render/SkidMarks.js');
const { spreadOf, LENS } = await import('../src/render/Focus.js');
const { boxAt, tiled, BOX, GRID } = await import('../src/render/Smoke.js');
const { Leaves, LEAF_OF } = await import('../src/render/Leaves.js');
const { TREE_SETS } = await import('../src/render/Vegetation.js');
const { Effects, KIND } = await import('../src/render/Effects.js');
const { SURFACE } = await import('../src/physics/Surfaces.js');
const { metalOf } = await import('../src/render/TruckModel.js');
const src = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');

const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
/** Every edge of a closed shape has two triangles, whichever of the points in one place they use. */
const open = (g) => { const P = g.attributes.position, key = (i) => [P.getX(i), P.getY(i), P.getZ(i)].map((v) => Math.round(v * 1e4)).join(), E = new Map(), n = tris(g) * 3; for (let t = 0; t < n; t += 3) for (let k = 0; k < 3; k++) { const at = (i) => (g.index ? g.index.getX(i) : i), a = key(at(t + k)), b = key(at(t + (k + 1) % 3)); if (a === b) continue; const e = a < b ? `${a}|${b}` : `${b}|${a}`; E.set(e, (E.get(e) || 0) + 1); } return [...E.values()].filter((c) => c !== 2).length; };

test('a coarse ball comes out rounder, whole, and four times as fine; a box stays a box', () => {
  const ball = new THREE.SphereGeometry(1, 12, 8), off = (g) => { let s = 0; const v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), I = g.index; for (let t = 0; t < I.count; t += 3) { v.fromBufferAttribute(g.attributes.position, I.getX(t)); a.fromBufferAttribute(g.attributes.position, I.getX(t + 1)); b.fromBufferAttribute(g.attributes.position, I.getX(t + 2)); s = Math.max(s, 1 - v.add(a).add(b).divideScalar(3).length()); } return s; };
  const once = rounded(ball), twice = rounded(once); assert.equal(tris(once), tris(ball) * 4); assert.ok(off(once) < off(ball) * 0.5 && off(twice) < off(once), `${off(ball)} ${off(once)} ${off(twice)}`);
  assert.equal(open(twice), 0, 'no gap along a seam'); for (const a of ['uv', 'normal']) assert.equal(twice.attributes[a].count, twice.attributes.position.count);
  // (a fold: each side leaning its own way at the same corner)
  const box = rounded(new THREE.BoxGeometry(2, 1, 1)); box.computeBoundingBox(); assert.deepEqual(box.boundingBox.max.toArray(), [1, 0.5, 0.5]); assert.equal(open(box), 0);
  const P = box.attributes.position; for (let i = 0; i < P.count; i++) assert.ok([Math.abs(P.getX(i)) - 1, Math.abs(P.getY(i)) - 0.5, Math.abs(P.getZ(i)) - 0.5].some((d) => Math.abs(d) < 1e-6), 'on a side of it');
});

test('two panels that share an edge still share it, though each leans its own way there and is kept in a frame of its own', () => {
  const pane = new THREE.PlaneGeometry(1, 1, 3, 3), M = new THREE.Matrix4().makeRotationY(0.6).setPosition(2, 0, 1), frame = new THREE.BoxGeometry(1, 0.2, 0.2, 3, 1, 1), F = new THREE.Matrix4().makeRotationY(0.6).setPosition(new THREE.Vector3(0, 0.6, -0.1).applyMatrix4(M));
  const N = pane.attributes.normal; for (let i = 0; i < N.count; i++) { const v = new THREE.Vector3(pane.attributes.position.getX(i) * 0.8, 0, 1).normalize(); N.setXYZ(i, v.x, v.y, v.z); }
  const [a, b] = roundedAll([{ g: pane, M }, { g: frame, M: F }]), key = (g, m) => { const s = new Set(), v = new THREE.Vector3(); for (let i = 0; i < g.attributes.position.count; i++) { v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(m); s.add(v.toArray().map((c) => Math.round(c * 2000)).join()); } return s; };
  const A = key(a, M), B = key(b, F), along = [...A].filter((k) => B.has(k)); assert.equal(along.length, 7, 'four corners and the three points between them');
});

test('only the cars that need it, and only from High graphics up', () => {
  const at = (q) => { ROUND.set(q); return [27502, 86359, 162382, 483388].map((n) => splits(n)); };
  assert.deepEqual(at('low'), [0, 0, 0, 0]); assert.deepEqual(at('medium'), [0, 0, 0, 0]); assert.deepEqual(at('high'), [1, 0, 0, 0]); assert.deepEqual(at('max'), [2, 1, 0, 0]); ROUND.set('low');
});

test('a tyre marks tarmac as black as it slides, not as it rolls, and less in the wet', () => {
  assert.equal(blackOf(0.8), 0); assert.ok(blackOf(4) > 0.2 && blackOf(12) > blackOf(4)); assert.ok(blackOf(12, 0.5) < blackOf(12) * 0.4); assert.equal(blackOf(12, 1), 0);
  const scene = new THREE.Scene(), S = new SkidMarks(scene, 'low'); for (let i = 0; i <= 40; i++) S.wheel('a', 0, 0, i * 0.1, 0, 1, 0.24, 0.7); assert.ok(S.count >= 12 && S.count <= 18, `${S.count}`); assert.ok(S.mesh.visible);
  const w = (i) => S.pos.array[i * 12 + 3] - S.pos.array[i * 12], ahead = Math.abs(w(5)); for (let i = 0; i <= 10; i++) S.wheel('b', i * 0.3, 0, 0, 0, 1, 0.24, 0.7);
  assert.ok(ahead > 0.2 && ahead < 0.27, `as wide as the tread: ${ahead}`);
  { const v = [0, 1, 2].map((k) => { const i = S.geometry.index.getX(18 + k) * 3; return new THREE.Vector3(...S.pos.array.slice(i, i + 3)); }); assert.ok(v[1].sub(v[0]).cross(v[2].sub(v[0])).y > 0, 'seen from above'); }
  const n = S.count; S.wheel('a', 0, 0, 5, 0, 1, 0.24, 0); S.wheel('a', 0, 0, 9, 0, 1, 0.24, 0.7); assert.equal(S.count, n, 'nothing laid between where it let go and where it slid again'); for (let i = 0; i < 9000; i++) S.wheel('c', 0, 0, i * 0.3, 0, 1, 0.24, 0.7); assert.equal(S.count, 900, 'the oldest give way');
  // (another graphics level: they stay; fewer kept: the newest do)
  const last = () => S.pos.array[((S.next - 1 + S.n) % S.n) * 12 + 11], end = last(); S.setQuality('ultra'); assert.equal(S.count, 900); assert.equal(last(), end); assert.ok(S.mesh.visible); for (let i = 1; i < 900; i++) assert.ok(S.pos.array[i * 12 + 11] > S.pos.array[i * 12 - 1], 'in their order'); for (let i = 9000; i < 12000; i++) S.wheel('c', 0, 0, i * 0.3, 0, 1, 0.24, 0.7); assert.ok(S.count > 3500); const now = last(); S.setQuality('low'); assert.equal(S.count, 900); assert.equal(last(), now, 'the newest kept');
});

const wheel = (E, key, surf, slip, spin, secs, speed = 8) => { for (let t = 0; t < secs; t += 1 / 60) { E.smoking.length = 0; E.wheel(key, { contact: true, surf: { id: surf }, slipSpeed: slip, omega: spin / 0.31, index: 2 }, 1 / 60, speed, 0, 0.31, 0, 0, 1, 0.31); } return E.smoking[0]; };
test('a tyre smokes once it is hot from sliding on dry tarmac: thrown back from under one that spins, ahead of one that is locked', () => {
  const E = new Effects(new THREE.Scene()); assert.equal(wheel(E, 'a', SURFACE.ROAD, 12, 20, 0.05), undefined, 'not at once'); const s = wheel(E, 'a', SURFACE.ROAD, 12, 20, 1); assert.ok(s && s.k > 0.5); assert.ok(s.go.z < 0, `back: ${s.go.z}`);
  const l = wheel(E, 'b', SURFACE.ROAD, 14, 0, 1, 14); assert.ok(l.go.z > 2, `on ahead: ${l.go.z}`); assert.equal(wheel(E, 'c', SURFACE.DIRT, 12, 20, 1), undefined, 'not on dirt'); assert.equal(wheel(E, 'd', SURFACE.ROAD, 1.2, 9, 2), undefined, 'not rolling');
  E.wet = 0.6; assert.equal(wheel(E, 'e', SURFACE.ROAD, 12, 20, 1), undefined, 'not in the rain'); let n = 0; for (let i = 0; i < 4000; i++) if (E.life[i] > 0 && E.misc[i * 4 + 1] === KIND.SMOKE) n++; assert.ok(n > 20, `puffs for where the air is not worked out: ${n}`);
});

test('the box of air goes along with the car by whole cells, most of it behind', () => {
  const side = BOX[0] / GRID.max.air[0]; for (const [x, vx] of [[3.33, 0], [100.07, 12], [-57.9, -20]]) { const [bx, bz] = boxAt({ x, z: 1.1 }, { x: vx, z: 0 }, side); assert.ok(Math.abs(bx / side - Math.round(bx / side)) < 1e-6); const mid = bx + BOX[0] / 2 - x; assert.ok(Math.abs(mid + Math.sign(vx) * Math.min(1, Math.abs(vx) / 8) * 2.4) <= side, `${mid}`); assert.ok(x > bx + 1 && x < bx + BOX[0] - 1, 'the car well inside it'); assert.ok(Math.abs(bz + BOX[2] / 2 - 1.1) <= side); }
  for (const G of Object.values(GRID)) for (const f of [1, G.fine]) { const n = G.air.map((c) => Math.round(c * f)), [a, d] = tiled(n); assert.ok(a * d >= n[1] && a * n[0] <= 4096 && d * n[2] <= 4096, `${n}`); assert.ok(n.every((c) => Number.isInteger(c))); }
  assert.ok(BOX[0] / Math.round(GRID.max.air[0] * GRID.max.fine) < 0.04, 'cells under 4 cm');
});

test('the lens is the one it says: 22 mm at a view 57 degrees high, and spreads as optics have it', () => {
  const L = spreadOf(57.2, 6); assert.ok(Math.abs(L.mm - 22) < 0.1); // a point at the far end of the world: f^2 / (N (s - f)) on the film
  assert.ok(Math.abs(L.k * LENS.film - 22 * 22 / (1.4 * (6000 - 22))) < 5e-4); const long = spreadOf(12, 25); assert.ok(long.mm > 110 && long.k > L.k * 2, 'a long lens blurs far more'); assert.ok(L.k * 1080 > 2 && L.k * 1080 < 4, `${L.k * 1080} pixels`);
});

test('leaves lie on the paved road under trees, nowhere else; a fast car takes them up, and they come down on the road again', () => {
  const ask = { surface: (x) => (Math.abs(x) < 6 ? SURFACE.ROAD : SURFACE.GRASS), road: () => 3, shade: (x, z) => (z < 200 ? 0.8 : 0), kinds: () => ['oak', 'snag', 'pine'] }, L = new Leaves(new THREE.Scene(), ask, 'high'), cam = { position: new THREE.Vector3(0, 5, 0) }, still = { x: 0, z: 0 };
  for (let i = 0; i < 20; i++) L.update(0, cam, [], still); const n = L.geometry.instanceCount, P = L.iAt.array; assert.ok(n > 60 && n < 6000, `${n}`); assert.ok(L.mesh.visible); for (let i = 0; i < n; i++) assert.ok(Math.abs(P[i * 4]) < 6 && Math.abs(P[i * 4 + 1] - 3.05) < 1e-4 && P[i * 4 + 3] > 0.02 && P[i * 4 + 3] < 0.2);
  const car = { pos: { x: 0, y: 3.4, z: -20 }, vel: { x: 0, z: 25 } }; let up = 0, high = 0; for (let i = 0; i < 90; i++) { car.pos.z += 25 / 60; L.update(1 / 60, cam, [car], still); up = Math.max(up, L.fly.length); for (const f of L.fly) high = Math.max(high, f.F[1]); } assert.ok(up > 5, `${up} in the air`); assert.ok(high > 3.4 && high < 14, `${high}`);
  for (let i = 0; i < 60 * 12; i++) L.update(1 / 60, cam, [], still); assert.ok(L.fly.length < 12, `${L.fly.length} still up`); for (const c of L.cells.values()) for (let i = 1; i < c.length; i += 14) assert.ok(Math.abs(c[i] - 3.05) < 1e-4);
  const slow = new Leaves(new THREE.Scene(), ask, 'high'); for (let i = 0; i < 20; i++) slow.update(0, cam, [], still); slow.ask = { ...ask, shade: () => 0 }; for (let i = 0; i < 60; i++) slow.update(1 / 60, cam, [{ pos: { x: 0, y: 3.4, z: 0 }, vel: { x: 0, z: 2 } }], still); assert.equal(slow.fly.length, 0, 'a crawl leaves them lying');
  const bare = new Leaves(new THREE.Scene(), ask, 'high'); for (let i = 0; i < 20; i++) bare.update(0, { position: new THREE.Vector3(0, 5, 400) }, [], still); assert.equal(bare.geometry.instanceCount, 0, 'none where no tree stands'); const low = new Leaves(new THREE.Scene(), ask, 'low'); low.update(0.1, cam, [car], still); assert.equal(low.cells.size, 0, 'Low graphics: nothing asked, nothing drawn');
  for (const S of Object.values(TREE_SETS)) for (const k of S.kinds) assert.ok(k in LEAF_OF, `what falls off a ${k}`);
});

test('metal in a paint that has it, none in white, black or grey plastic', () => { assert.ok(metalOf('#1f4fc0') > 0.4); assert.ok(metalOf('#b5532c') > 0.4); assert.ok(metalOf('#f4f4f2') < 0.02); assert.ok(metalOf('#0a0a0b') < 0.02); });

test('three.js\'s own lines that ours are fitted into are as they were', () => { const c = THREE.ShaderChunk.envmap_physical_pars_fragment; assert.match(c, /vec3 getIBLRadiance\(/); assert.match(src('render/CarMirror.js'), /const LOOKED = 'vec4 envMapColor = textureCubeUV\( envMap, envMapRotation \* reflectVec, roughness \);'/); assert.match(readFileSync(new URL('../public/vendor/three/three.module.js', import.meta.url), 'utf8'), /textureCubeUV\( envMap, envMapRotation \* reflectVec, roughness \)/); });

test('picked Low after Ultra: the air the smoke is in, the lens and the rest are let go of, and nothing goes on working them out unseen', () => { assert.match(src('render/Renderer.js'), /if \(this\.postOn\) this\.post\.setQuality\(q\); else this\.post\?\.rest\(\);/); const p = src('render/Post.js'); for (const t of ['raysRT', 'litRT', 'focusRT', 'smoke', 'smokeNext']) assert.match(p.slice(p.indexOf('  rest() {'), p.indexOf('  rest() {') + 400), new RegExp(`this\\.${t} = `)); });

test('wheels smear round their own axles as far as they turn while the shutter is open, and hold it while a photograph is taken', async () => {
  const { Post } = await import('../src/render/Post.js'); const v4 = () => ({ value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }), u = { uWheel: v4(), uAxle: v4(), uTread: { value: 0 }, uInvP: { value: new THREE.Vector2() } }, self = { blur: { material: { uniforms: u } }, shutter: 1 / 60, wasCut: false };
  const cam = new THREE.PerspectiveCamera(50, 1.6, 0.1, 100); cam.position.set(0, 1, 6); cam.updateMatrixWorld(true); cam.updateProjectionMatrix(); const spin = (x, z) => { const o = new THREE.Object3D(); o.position.set(x, 0.31, z); o.updateMatrixWorld(true); return { spin: o }; }, model = { spec: { tyre: { radius: 0.31, width: 0.22 } }, axles: [1.2, -1.2].map((z) => ({ wheels: [spin(0.7, z), spin(-0.7, z)] })) };
  const go = (rad, still) => { for (const a of model.axles) for (const w of a.wheels) { w.spin.rotation.x += rad; w.spin.updateMatrixWorld(true); } return Post.prototype.wheels.call(self, cam, 1 / 60, model, still); };
  assert.equal(go(0.6), false, 'the first look at a car knows of no turning'); assert.equal(go(0.6), true); assert.ok(Math.abs(u.uAxle.value[2].w - 0.6) < 1e-6); assert.ok(Math.abs(u.uTread.value - 0.125) < 1e-6); const w = u.uWheel.value[0]; assert.ok(Math.abs(w.x - 0.7) < 1e-6 && Math.abs(w.y + 0.69) < 1e-6 && Math.abs(w.z + 4.8) < 1e-6 && w.w === 0.31, `${w.toArray()}`); assert.ok(Math.abs(Math.abs(u.uAxle.value[0].x) - 1) < 1e-6, 'the axle lies across, however far the wheel has turned');
  assert.equal(go(0, true), true, 'held'); assert.ok(Math.abs(u.uAxle.value[2].w - 0.6) < 1e-6); assert.equal(go(3), true); assert.equal(u.uAxle.value[1].w, 1.3, 'no more than a disc'); assert.equal(go(0), false, 'at rest: sharp, and nothing drawn for it');
});

test('the cabin the game builds stays under the car\'s own bonnet: how high that is, from its paint', async () => {
  const { lidOf } = await import('../src/render/TruckAssets.js'); const sheet = (y, x0, x1, z0, z1, rise = 0) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([x0, y, z0, x1, y, z0, x1, y + rise, z1, x0, y + rise, z1], 3)); g.setIndex([0, 2, 1, 0, 3, 2]); return g; };
  const I = { belt: [0.85, 0.64], cowl: [0.83, 0.68] }, lid = lidOf([sheet(0.8, -0.8, 0.8, 0.7, 1.7, -0.2), sheet(0.4, -0.8, 0.8, 0.7, 1.7)], I); assert.equal(lid(0.3, 0.4), Infinity, 'nothing over it behind the windscreen\'s foot'); assert.ok(Math.abs(lid(0.6, 1.0) - 0.74) < 0.012, `${lid(0.6, 1.0)}`); assert.equal(lid(-0.6, 1.0), lid(0.6, 1.0)); assert.equal(lid(1.1, 1.0), Infinity);
});

test('only what shines on a car is given a shader that mirrors', async () => { const { shines } = await import('../src/render/CarMirror.js'); const M = (o) => new THREE.MeshPhysicalMaterial(o); assert.ok(shines(M({ roughness: 0.42, clearcoat: 1 }))); assert.ok(shines(M({ roughness: 0.05, transparent: true }))); assert.ok(shines(M({ roughness: 0.15, metalness: 1 }))); assert.ok(!shines(M({ roughness: 0.9 }))); assert.ok(!shines(M({ roughness: 0.3, roughnessMap: new THREE.Texture() })), 'leather'); });

test('a big flat piece of trim under a panel does not swell up through it as they are rounded', async () => {
  const { roundedAll, swell } = await import('../src/render/Round.js'), THREE = await import('three');
  // a bonnet's lining of two big triangles whose corners lean as if it were a dome, 3 cm under the paint
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.6, 0, -0.5, 0.6, 0, -0.5, 0.6, 0, 0.5, -0.6, 0, 0.5]), 3)); const n = [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([x, z]) => { const l = Math.hypot(0.6 * x, 1, 0.6 * z); return [0.6 * x / l, 1 / l, 0.6 * z / l]; }); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n), 3)); g.setIndex([0, 2, 1, 0, 3, 2]);
  const top = (name) => { const P = roundedAll([{ g, most: swell(name) }])[0].attributes.position; let y = -9; for (let i = 0; i < P.count; i++) y = Math.max(y, P.getY(i)); return y; };
  assert.ok(top('trim:Material.005') < 0.006, `the lining rose ${top('trim:Material.005')}`); assert.ok(top('paint:Body') > 0.012 && top('paint:Body') <= 0.031, `paint has its curve: ${top('paint:Body')}`);
});
