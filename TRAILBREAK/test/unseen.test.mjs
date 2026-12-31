// What is left out of a picture because nobody could see it (render/Unseen.js: behind the land; render/Asked.js: inside our own car), and the shadows of what stands still, kept (render/StillShade.js):
// left out only where that is so, and always put back.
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
const { Skyline, LAND } = await import('../src/render/Unseen.js');
const { StillShade, STEP, KEPT } = await import('../src/render/StillShade.js');
const { Asked } = await import('../src/render/Asked.js');
const src = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const rng = (s) => () => { s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5 | 0; let t = Math.imul(s ^ (s >>> 13), 3266489917); t ^= t >>> 16; return (t >>> 0) / 4294967296; };

test('a hill hides what lies wholly behind it, and nothing that stands over it, beside it or near', () => {
  const ridge = (x, z) => (z > 90 && z < 120 && Math.abs(x) < 200 ? 30 : 0), S = new Skyline(ridge), eye = { x: 0, y: 2, z: 0 }; S.update(eye, 0); assert.ok(S.ok);
  assert.ok(S.hides(-20, 300, 20, 340, 12), 'a house behind it'); assert.ok(!S.hides(-20, 300, 20, 340, 130), 'a mast over it'); assert.ok(!S.hides(-20, 60, 20, 80, 5), 'before it'); assert.ok(!S.hides(900, 300, 940, 340, 5), 'to one side'); assert.ok(!S.hides(100, 300, 900, 340, 5), 'partly behind'); assert.ok(!S.hides(-10, -10, 10, 10, 1), 'where we are');
  S.update({ x: 0, y: 90, z: 0 }, 1 / 60); assert.ok(!S.hides(-20, 300, 20, 340, 12), 'from high over it, at once: the camera cut there'); S.update({ x: 0, y: -5, z: 0 }, 1 / 60); assert.equal(S.ok, false, 'under the ground it says nothing');
});

test('over rough country it never calls hidden what any line of sight comes to', () => {
  let asked = 0, hidden = 0; for (let world = 0; world < 14; world++) {
    const r = rng(world * 977 + 5), W = Array.from({ length: 9 }, () => [r() * 0.05 + 0.004, r() * 0.05 + 0.004, r() * 6.28]), amp = 2 + r() * 14, h = (x, z) => { let y = 0; for (const [a, b, c] of W) y += Math.sin(x * a + c) * Math.cos(z * b - c) * amp * 0.012 / (a + b) * 0.35; return y; };
    const S = new Skyline(h), P = { x: 0, y: 0, z: 0 }; P.y = h(0, 0) + 1.2 + r() * 3; S.update(P, 0); let v = r() * 0.5;
    for (let step = 0; step < 24; step++) { P.x += v; P.z += v * 0.4; P.y = h(P.x, P.z) + 2.2; S.update(P, 1 / 60); }
    for (let i = 0; i < 260; i++) {
      const a = r() * 6.28, d = 35 + r() ** 2 * 900, w = 4 + r() * 60, x = P.x + Math.cos(a) * d, z = P.z + Math.sin(a) * d; let top = -1e9; for (let k = 0; k < 25; k++) top = Math.max(top, h(x + (k % 5) * w / 4, z + ((k / 5) | 0) * w / 4)); top += r() * 9; asked++; if (!S.hides(x, z, x + w, z + w, top)) continue; hidden++;
      // (to its top's corners and middles, every metre or so of the way)
      for (let k = 0; k < 25; k++) { const tx = x + (k % 5) * w / 4, tz = z + ((k / 5) | 0) * w / 4, L = Math.hypot(tx - P.x, tz - P.z), n = Math.ceil(L / 1.2); let shut = false; for (let q = 1; q < n && !shut; q++) { const f = q / n; shut = h(P.x + (tx - P.x) * f, P.z + (tz - P.z) * f) > P.y + (top - P.y) * f; } assert.ok(shut, `world ${world}: seen at ${tx.toFixed(0)}, ${tz.toFixed(0)}, ${L.toFixed(0)} m off`); }
    }
  }
  assert.ok(hidden > asked * 0.08, `${hidden} of ${asked} hidden`);
});

test('of the objects in view, only those that stand still are asked about, and only while the picture is drawn', () => {
  const map = new THREE.Group(); map.userData.still = true; const box = () => new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), new THREE.MeshBasicMaterial()), house = box(), car = box(); house.position.set(0, 5, 300); map.add(house); car.position.set(0, 5, 300); map.updateMatrixWorld(true); car.updateMatrixWorld(true);
  const F = new THREE.Frustum(); for (const p of F.planes) p.set(new THREE.Vector3(0, 1, 0), 1e6); const S = new Skyline((x, z) => (z > 90 && z < 120 ? 40 : 0)); S.update({ x: 0, y: 2, z: 0 }, 0);
  assert.ok(F.intersectsObject(house)); LAND.now = S; assert.equal(F.intersectsObject(house), false); assert.ok(F.intersectsObject(car)); house.position.y = 200; map.updateMatrixWorld(true); house.position.x = 1; map.updateMatrixWorld(true); assert.ok(F.intersectsObject(house), 'moved: its box with it'); LAND.now = null;
  // (cards by the thousand from one square: asked about only with their whole box)
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0], 3)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5); const cards = new THREE.Mesh(g, new THREE.MeshBasicMaterial()); cards.position.set(0, 0, 300); map.add(cards); map.updateMatrixWorld(true); LAND.now = S; assert.ok(F.intersectsObject(cards)); LAND.now = null;
  const cast = box(); cast.shadeOnly = true; assert.equal(F.intersectsObject(cast), false); LAND.casting = true; assert.ok(F.intersectsObject(cast)); LAND.casting = false;
});

test('shadows of what stands still are drawn once and kept, the moving drawn over them each time; anew when the light\'s frame goes on, the sun turns, or they are old', () => {
  const log = [], M = { enabled: true, autoUpdate: true, needsUpdate: false, render: (l, scene) => { log.push(scene.children.filter((o) => o.visible && !o.isLight).map((o) => o.name + (o.children.length ? `(${o.children.filter((c) => c.visible).map((c) => c.name)})` : '')).join(' ')); gl.clear(); } }, gl = { shadowMap: M, clear: () => { log.push('cleared'); } }, scene = new THREE.Scene(), named = (n, still, ...c) => { const g = new THREE.Group(); g.name = n; g.userData.still = still; g.add(...c); return g; }, leaf = (n, live) => { const o = new THREE.Object3D(); o.name = n; o.userData.live = live; return o; };
  scene.add(named('map', true, leaf('trees'), leaf('lorries', true)), named('hills', true, leaf('h')), named('car', false, leaf('c'))); const sun = new THREE.DirectionalLight(); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.map = { width: 1024 }; scene.add(sun);
  const S = new StillShade(gl, scene); let copies = 0; S.copy = (K, sh, keep) => { K.size = 1024; K.rt ||= { dispose() {} }; copies++; log.push(keep ? 'kept' : 'laid'); }; let worked = 0; const own = sun.shadow.updateMatrices; sun.shadow.updateMatrices = () => { worked++; }; S.keep(sun); const go = () => { log.length = 0; M.render([sun], scene, null); return log.join(' | '); }, way = new THREE.Vector3(0, 1, 0);
  S.tick(0.016, way); assert.equal(go(), 'map(trees) hills(h) | cleared | kept | map(lorries) car(c) | laid'); for (let i = 0; i < 5; i++) { S.tick(0.016, way); assert.equal(go(), 'map(lorries) car(c) | laid'); }
  assert.ok(scene.children.every((o) => o.visible) && scene.children[0].children.every((o) => o.visible), 'all shown again');
  S.tick(KEPT + 0.1, way); assert.match(go(), /^map\(trees\)/, 'too old'); S.tick(0.016, new THREE.Vector3(0.01, 1, 0).normalize()); assert.match(go(), /^map\(trees\)/, 'the sun has turned'); const D = new THREE.Vector3(0.01, 1, 0).normalize();
  S.tick(0.016, D); assert.match(go(), /^map\(lorries\)/); S.moved(sun); S.tick(0.016, D); assert.match(go(), /^map\(lorries\)/, 'those that cast there are picked first'); S.tick(0.016, D); assert.match(go(), /^map\(trees\)/); S.stale(); assert.match(go(), /^map\(trees\)/);
  // (its matrices only as the still part is drawn; by itself again once let go)
  worked = 0; sun.shadow.updateMatrices(sun); assert.equal(worked, 0); S.keep(sun, false); sun.shadow.updateMatrices(sun); assert.equal(worked, 1); void own; assert.equal(go(), 'map(trees,lorries) hills(h) car(c) | cleared');
  const at = StillShade.at({ x: 101, y: 3, z: -57 }, 140); for (const c of at) assert.ok(Number.isInteger(c / (140 * STEP))); assert.ok(Math.abs(at[0] - 101) <= 140 * STEP / 2);
});

test('a part of our car the card has twice not seen is left out, asked about again every few frames, and back at once from another side', () => {
  let seen = false; const gl = { createQuery: () => ({}), deleteQuery() {}, beginQuery(_, q) { q.open = true; }, endQuery() {}, getQueryParameter: (q, w) => (w === 'there' ? true : seen), QUERY_RESULT_AVAILABLE: 'there', QUERY_RESULT: 'any', ANY_SAMPLES_PASSED: 1 }, A = new Asked({ getContext: () => gl }), root = new THREE.Group(), part = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()), tyre = new THREE.Mesh(part.geometry, part.material), pane = new THREE.Mesh(part.geometry, new THREE.MeshBasicMaterial({ transparent: true })); tyre.castShadow = true; root.add(part, tyre, pane); root.updateMatrixWorld(true);
  const cam = new THREE.PerspectiveCamera(); cam.position.set(0, 2, -6); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true); const draw = () => { A.before(root, cam); const there = part.layers.mask !== 0; if (there) { part.onBeforeRender(null, null, cam, part.geometry, part.material, null); part.onAfterRender(null, null, cam, part.geometry, part.material, null); } A.after(); assert.equal(part.layers.mask, 1, 'itself again after the picture'); return there; };
  assert.equal(A.parts.length, 0); draw(); assert.deepEqual(A.parts.map((a) => a.o), [part], 'not what casts a shadow, nor glass'); const L = []; for (let i = 0; i < 24; i++) L.push(draw()); assert.ok(L.slice(0, 1).every(Boolean)); const later = L.slice(6); assert.ok(later.filter(Boolean).length >= 4 && later.filter(Boolean).length <= 6, `${later.map(Number).join('')}`);
  cam.position.set(4, 2, -4); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true); assert.equal(draw(), true, 'from elsewhere: shown'); seen = true; for (let i = 0; i < 12; i++) assert.equal(draw(), true, 'seen: it stays');
  const other = new THREE.Group(); A.before(other, cam); A.after(); assert.equal(part.renderOrder, 0, 'another car: this one as it was'); assert.equal(A.parts.length, 0);
});

test('three.js still does what these lean on', () => {
  const m = readFileSync(new URL('../public/vendor/three/three.module.js', import.meta.url), 'utf8'), i = m.indexOf('function WebGLShadowMap'), s = m.slice(i, i + 16000);
  assert.match(m, /! object\.frustumCulled \|\| object\.intersectsFrustum\( _frustum \)/); assert.match(readFileSync(new URL('../public/vendor/three/three.core.js', import.meta.url), 'utf8'), /intersectsFrustum\( frustum \) \{\s*return frustum\.intersectsObject\( this \);/); assert.match(s, /if \( shadow\.autoUpdate === false && shadow\.needsUpdate === false \) continue;/); assert.match(s, /renderer\.clear\(\);/); assert.match(s, /if \( scope\.autoUpdate === false && scope\.needsUpdate === false \) return;/); assert.match(s, /shadow\.updateMatrices\( light, camera \)/);
  assert.match(src('render/WorldView.js'), /this\.group\.userData\.still = true/); assert.match(src('render/HaulerView.js'), /userData\.live = true/); assert.match(src('render/WorldView.js'), /breakView\.moving\) this\.renderer\.still\?\.stale\(\)/);
});
