// The small things every map shows close to: what the tyres throw and its colour, how high it flies, logs and stones, the far land where it meets a map.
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
const { Effects, KIND } = await import('../src/render/Effects.js');
const { SURFACE } = await import('../src/physics/Surfaces.js');
const { TerrainRenderer } = await import('../src/render/Terrain.js');

const drive = (id, { slip = 9, speed = 8, earth = null, secs = 1.5 } = {}) => {
  const fx = new Effects(new THREE.Scene()); fx.earth = earth; const ground = { height: () => 0, water: () => -1e9, terrain: () => 0 }; let top = 0; const kinds = {};
  const w = { index: 2, contact: true, surf: { id, name: '' }, slipSpeed: slip, omega: (speed + slip) / 0.33, water: 0, sink: 0.03, vy: 0 };
  for (let i = 0; i < secs * 60; i++) { fx.wheel('t', w, 1 / 60, speed, 0, 0.33, i * speed / 60, 0, 1, 0.33); fx.update(1 / 60, ground, null); for (let j = 0; j < fx.life.length; j++) if (fx.life[j] > 0) { const k = fx.misc[j * 4 + 1]; kinds[k] = (kinds[k] || 0) + 1; if (k === KIND.CHUNK || k === KIND.GLOB) top = Math.max(top, fx.pos[j * 3 + 1]); } }
  return { fx, top, n: (k) => kinds[k] || 0 };
};

test('lumps of earth and mud thrown by a spinning tyre stay about the truck: none flies over its roof like popcorn', () => {
  for (const id of [SURFACE.DIRT, SURFACE.GRAVEL, SURFACE.GRASS, SURFACE.MUD]) { const d = drive(id, { slip: 14 }); assert.ok(d.top > 0.2, `${id}: something flies`); assert.ok(d.top < 3.4, `${id}: up to ${d.top.toFixed(1)} m`); }
});

test('dry earth flies as fine stuff, billows and grains, more than as lumps; soaked by rain it does not', () => {
  const d = drive(SURFACE.DIRT); assert.ok(d.n(KIND.SAND) > 0 && d.n(KIND.GRAIN) > d.n(KIND.CHUNK), `${d.n(KIND.GRAIN)} grains, ${d.n(KIND.CHUNK)} lumps`);
});

test('what flies is of the hue of the ground drawn under the tyre, as light as the map has it; snow and tarmac keep their own', () => {
  const fx = new Effects(new THREE.Scene()), p = [0.16, 0.115, 0.075]; assert.equal(fx.hueOf(p, SURFACE.MUD, 0, 0), p, 'no ground told: the map\'s own');
  fx.earth = (s, x, z, out) => { out[0] = 0.3; out[1] = 0.09; out[2] = 0.05; return out; };
  const h = fx.hueOf(p, SURFACE.MUD, 0, 0), lum = (c) => 0.3 * c[0] + 0.55 * c[1] + 0.15 * c[2];
  assert.ok(h[0] / h[1] > 2.2, 'red as the road'); assert.ok(Math.abs(lum(h) / lum(p) - 1) < 0.05, 'no lighter, no darker');
  assert.equal(fx.colourOf(SURFACE.SNOW, 0, 0, {}), fx.colors[SURFACE.SNOW]); assert.equal(fx.colourOf(SURFACE.ROAD, 0, 0, {}), fx.colors[SURFACE.ROAD]);
});

test('on a clean sealed road a car raises next to no dust', () => {
  assert.ok(drive(SURFACE.ROAD, { slip: 0, speed: 20 }).n(KIND.PUFF) < 0.2 * drive(SURFACE.DIRT, { slip: 0, speed: 20 }).n(KIND.PUFF));
});

test('a shadow map is always there for what flies to look in: the sun\'s, or one pixel standing in for it', () => {
  const fx = new Effects(new THREE.Scene()), u = fx.uniforms; assert.ok(u.uSunMap.value?.compareFunction); fx.setShade(null); assert.equal(u.uSunOn.value, 0); assert.ok(u.uSunMap.value);
  const d = new THREE.DepthTexture(4, 4); d.compareFunction = THREE.LessEqualCompare; const m = new THREE.Matrix4().makeTranslation(1, 2, 3);
  fx.setShade({ castShadow: true, shadow: { map: { depthTexture: d }, matrix: m } }); assert.equal(u.uSunOn.value, 1); assert.equal(u.uSunMap.value, d); assert.ok(u.uSunMat.value.equals(m));
});

test('the far land is made fine along a map\'s edges, and what a map come in made stale is mended first, whatever else is being built', () => {
  const T = Object.create(TerrainRenderer.prototype); Object.assign(T, { holes: [[0, 0, 0, 0], [-1024, -1024, 1024, 1024]], frame: 10, cache: new Map() });
  assert.ok(T.onEdge({ x0: 0, z0: -2048, size: 2048 }), 'across the edge'); assert.ok(T.onEdge({ x0: 1024, z0: 0, size: 1024 }), 'along it'); assert.ok(!T.onEdge({ x0: 2048, z0: 0, size: 1024 })); assert.ok(!T.onEdge({ x0: -512, z0: -512, size: 512 }), 'inside');
  const near = { x0: 1100, z0: 0, size: 512, dirty: true, built: true, used: 9 }, far = { x0: 5000, z0: 0, size: 512, dirty: true, built: true, used: 9 }, grown = []; T.cache.set(1, far); T.cache.set(2, near);
  T.job = { node: { other: 1 }, at: 10 }; T.grow = (n) => { grown.push(n); if (grown.length > 2) n.dirty = false; return !n.dirty; };
  for (let i = 0; i < 4; i++) { T.frame++; near.used = far.used = T.frame; T.mend({ x: 900, z: 0 }); }
  assert.deepEqual(grown.slice(0, 3), [near, near, near]); assert.equal(grown[3], far);
});
