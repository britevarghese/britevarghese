// Loose stones (render/Stones.js): a tyre treads those it rolls over into the ground, and leaves the rest lying.
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

// ('three' is the game's own copy: test/dents.test.mjs)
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
const { Stones } = await import('../src/render/Stones.js');

const slope = (x, z) => 0.12 * x + 0.05 * z;
const make = (deform = () => 0) => {
  const world = { half: 100, worn: null, terrain: slope, water: () => -1e9, deformGrid: { get: deform } };
  const terrain = { layerIndex: { rock: 0 }, layers: [{ name: 'gravel', avg: [0.3, 0.3, 0.3] }], splat: new Uint8Array(1), cellAt: () => 0, tintAt: (l, x, z, y, s, out) => out.fill(1) };
  const s = new Stones(world, terrain, new THREE.Group());
  s.update({ position: new THREE.Vector3(1, 2, 1) });
  return s;
};
const tops = (s) => { const M = s.mesh.instanceMatrix.array, out = []; for (let i = 0; i < s.mesh.count; i++) out.push({ x: M[i * 16 + 12], z: M[i * 16 + 14], y: M[i * 16 + 13] + Math.hypot(M[i * 16 + 4], M[i * 16 + 5], M[i * 16 + 6]) * s.top }); return out; };
const R = 0.42, half = 0.14;

test('gravel has stones on it, some big enough to show in a tyre', () => {
  const s = make(), high = tops(s).filter((q) => q.y - slope(q.x, q.z) > 0.05);
  assert.ok(s.mesh.count > 300, `${s.mesh.count} stones`);
  assert.ok(high.length > 5, `${high.length} over 5 cm`);
});

test('a tyre rolled along a lane has no stone inside it, and the others stay as they lay', () => {
  const s = make(), was = tops(s);
  for (let z = -6; z <= 6; z += 0.05) {
    s.tread([{ x: 1, z, hx: 0, hz: 1, R, half }]);
    for (const q of tops(s)) {
      const along = Math.abs(q.z - z);
      if (Math.abs(q.x - 1) < half && along < 0.35) assert.ok(q.y - slope(q.x, q.z) <= along * along / (2 * R) + 0.0045, `a stone ${((q.y - slope(q.x, q.z)) * 100).toFixed(1)} cm high, ${(along * 100).toFixed(0)} cm from the contact`);
    }
  }
  const now = tops(s);
  assert.ok(now.some((q, i) => q.y < was[i].y - 0.02), 'some trodden in');
  now.forEach((q, i) => { if (Math.abs(q.x - 1) > 0.5) assert.equal(q.y, was[i].y); });
});

test('in a rut pressed into the ground they go down with it', () => {
  const s = make((x) => (Math.abs(x - 1) < 0.2 ? 0.1 : 0));
  s.tread([{ x: 1, z: 1, hx: 0, hz: 1, R, half }]);
  for (const q of tops(s)) if (Math.abs(q.x - 1) < 0.14 && Math.abs(q.z - 1) < 0.05) assert.ok(q.y - slope(q.x, q.z) < -0.09);
});

test('trodden in, they stay so when they are gathered again', () => {
  const s = make(); for (let z = -6; z <= 6; z += 0.1) s.tread([{ x: 1, z, hx: 0, hz: 1, R, half }]);
  const near = (l) => l.filter((q) => Math.abs(q.x - 1) < 0.1 && Math.abs(q.z) < 5).map((q) => q.y).sort();
  const a = near(tops(s)); s.at = null; s.update({ position: new THREE.Vector3(1, 2, 1) });
  assert.deepEqual(near(tops(s)), a);
});
