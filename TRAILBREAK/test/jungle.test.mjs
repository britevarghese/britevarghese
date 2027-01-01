// The rainforest's own: what grows and hangs there (world/Plants.js), its waterfall (render/Falls.js course, world/maps/kaadu.js), who sits beside you (render/Passenger.js holdOn), and a car's age (game/Stickers.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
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
const { plantsIn, CHUNK, PER, KINDS, CLEAR, OVER } = await import('../src/world/Plants.js'), { course } = await import('../src/render/Falls.js'), { holdOn } = await import('../src/render/Passenger.js');
const { readLook, lookCode, cleanLook, marked, WEAR } = await import('../src/game/Stickers.js');

/** A wood of big trees with a track up it at x = 0. */
const trees = { x: [], z: [], y: [], h: [], type: [] }; for (let x = -60; x <= 60; x += 10) for (let z = -60; z <= 60; z += 10) { trees.x.push(x + 3); trees.z.push(z + 2); trees.y.push(0); trees.h.push(18); trees.type.push((x + z) % 20 ? 1 : 3); }
const world = { half: 500, terrain: () => 0, water: () => -Infinity, trees, worn: { nearest: (x) => (Math.abs(x) < 30 ? { d: Math.abs(x), u: x } : null) }, treesNear: (x, z, r, out) => { trees.x.forEach((tx, i) => { if (Math.hypot(tx - x, trees.z[i] - z) < r) out.push({ x: tx, y: 0, z: trees.z[i], i, tree: true }); }); return out; } };
const ground = { layerIndex: { grass: 0, forest: 1, dirt: 2 }, splat: [1], cellAt: () => 0, tintAt: (l, x, z, h, s, out) => { out[0] = out[1] = out[2] = 1; }, can: () => 1 };
const grow = (under) => { const out = []; for (let cx = -8; cx < 8; cx++) for (let cz = -8; cz < 8; cz++) { const a = plantsIn(cx, cz, world, ground, under); for (let j = 0; j < a.length; j += PER) out.push({ kind: KINDS[a[j]], x: a[j + 1], y: a[j + 2], z: a[j + 3], h: a[j + 5] }); } return out; };

test('great leaves, palms, rosettes and vines where a map has them, and none where it has not; the track stays clear', () => {
  const W = grow({ bush: 0.85, fern: 1, broad: 1, palm: 1, brom: 1, vine: 1 }), n = (k) => W.filter((p) => p.kind === k).length; for (const k of ['broad', 'palm', 'brom', 'vine', 'fern']) assert.ok(n(k) > 8, `${n(k)} ${k}`);
  for (const p of W) { if (p.kind === 'vine') { const end = p.y - p.h; assert.ok(p.y > 6 && end > 0, `a vine from ${p.y} to ${end}`); if (Math.abs(p.x) < 4.2) assert.ok(end >= OVER - 1e-6, `over the track it ends ${end.toFixed(1)} m up`); } else assert.ok(Math.abs(p.x) >= CLEAR); }
  const plain = grow({ bush: 0.85, fern: 1 }); assert.ok(plain.length && plain.every((p) => ['bush', 'thicket', 'fern'].includes(p.kind)));
});

test('a waterfall leaves the rock at its lip, lands on the water, and takes as long as falling takes', () => {
  // a face 12 m high at x = 0, the stream's bed on top of it, a pool at its foot
  const W = { terrain: (x) => (x > 1 ? 12 : x > -1 ? 6 + 6 * x : -1), water: (x) => (x < -0.8 ? 0 : -1e9) }, C = course({ at: [0, 0], way: [-1, 0], wide: 5, from: 20 }, W);
  assert.ok(Math.abs(C.top - 12.14) < 0.2 && C.foot === 0, JSON.stringify(C)); assert.ok(Math.abs(C.fall - Math.sqrt(2 * C.top / 9.81)) < 0.05, `${C.fall} s`); assert.ok(C.x - C.out < -0.8, 'clear of the rock'); assert.ok(C.x > 0.2 && C.x < 1.6);
});

test('the Veil as it is built: a lip, a drop of some twelve metres, a pool deep enough to wade and open to the river', async (t) => {
  const { useWorld } = await import('../src/world/maps/world.js'), { World } = await import('../src/world/World.js'), { unpackMap } = await import('../src/world/MapFile.js'), f = new URL('../public/assets/world/kaadu.world', import.meta.url); if (!fs.existsSync(f)) return t.skip('maps not built');
  const R = useWorld('kaadu_forest')[0]; await R.map.load?.(); const b = fs.readFileSync(f), d = await unpackMap(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); d.map = R.map; d.farHeight = () => 0; const W = new World(d), c = R.map.cascades[0], C = course(c, W);
  assert.ok(C.top - C.foot > 10 && C.top - C.foot < 15, `${(C.top - C.foot).toFixed(1)} m`); const deep = (k) => { const x = C.x + c.way[0] * k, z = C.z + c.way[1] * k; return W.water(x, z) - W.terrain(x, z); };
  assert.ok(deep(C.out + 2) > 0.3 && deep(C.out + 2) < 0.9, `${deep(C.out + 2).toFixed(2)} m deep`); let wet = 0, most = 0; for (let k = 0; k < 18; k++) most = Math.max(most, deep(k)); assert.ok(most < 1.25, `${most.toFixed(2)} m at its deepest`); for (let k = C.out + 1; k < 24; k++) wet += deep(k) > 0.05; assert.ok(wet > 15, `${wet} m of water out to the river`);
});

test('beside you: at ease on an easy road, holding on where it is rough, and for a while after', () => {
  assert.equal(holdOn({ on: true, t: 1 }, null, 0).on, true, 'a replay that stands still');
  const S = { on: false, t: 0 }, go = (m, s) => { for (let i = 0; i < s * 60; i++) holdOn(S, m, 1 / 60); return S.on; }; assert.equal(go({ speed: 15, ay: 0.8, ax: 0.6 }, 5), false); assert.equal(go({ speed: 7, ay: 6, ax: 3, roll: 0.2 }, 1), true);
  assert.equal(go({ speed: 7 }, 1.5), true, 'not let go of at once'); assert.equal(go({ speed: 7 }, 8), false); assert.equal(go({ speed: 0, roll: 0.5 }, 3), false, 'not at a stand');
});

test('a car\'s age goes with its look, by itself or with stickers', () => {
  assert.deepEqual(readLook(lookCode({ design: 5, a: '#f2f0ea', b: '#c9382b', style: 1, number: '27', words: 'OWLS', worn: 2 })), { design: 5, a: '#f2f0ea', b: '#c9382b', style: 1, number: '27', words: 'OWLS', worn: 2 });
  const old = lookCode({ worn: 3 }); assert.equal(cleanLook(old), old); assert.equal(readLook(old).worn, 3); assert.equal(marked(readLook(old)), false); assert.equal(lookCode({ worn: 0 }), ''); assert.equal(lookCode({ worn: 9 }), old); assert.equal(WEAR.length, 4); assert.equal(readLook('88-f2f0ea-c9382b-1-5-').worn, undefined);
});

test('a stroke of lightning lights the land white even by night, and leaves the light as it found it', async () => {
  const { Lightning } = await import('../src/render/Lightning.js'), T = await import('three');
  const night = new T.Color(0.02, 0.03, 0.08), R = { dark: 1, lightBase: {}, hemi: new T.HemisphereLight(night, 0x050505, 0.3), fog: { color: new T.Color(0.01, 0.01, 0.02) }, sky: { uniforms: { uGain: { value: 1 } } }, renderer: { setClearColor() {} }, applyAir() { this.hemi.intensity = 0.3; } };
  const L = new Lightning(new T.Scene(), R), cam = new T.PerspectiveCamera(); let most = 0, heard = 0;
  for (let i = 0; i < 60 * 8; i++) { if (i === 30) L.strike(cam, () => 0, 600, 1); L.next = 99; L.update(1 / 60, cam, 1, () => 0, () => { heard++; }); most = Math.max(most, R.hemi.intensity * R.hemi.color.g); }
  assert.ok(most > 0.6, `${most.toFixed(2)} at its brightest (the night's own: 0.01)`); assert.equal(heard, 1);
  assert.ok(R.hemi.color.equals(night), 'the night again'); assert.equal(R.sky.uniforms.uGain.value, 1); assert.equal(R.hemi.intensity, 0.3); assert.equal(L.mesh.visible, false);
  // (the hour changed in the menu while it flashed: the new hour's light stays)
  L.strike(cam, () => 0, 600, 1); L.update(1 / 60, cam, 1, () => 0); R.lightBase = {}; R.hemi.color.set(0xffffff); for (let i = 0; i < 90; i++) { L.next = 99; L.update(1 / 60, cam, 1, () => 0); }
  assert.ok(R.hemi.color.r > 0.9, 'day, as it was set');
});
