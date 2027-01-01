// What the tyres throw up, and what of it is water (render/Effects.js, render/Splats.js): sand is sand, in the air and on the glass.
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { SURFACE, SURFACES } from '../src/physics/Surfaces.js';
import { Splats } from '../src/render/Splats.js';
import { DeformGrid } from '../src/world/Deform.js';

const three = new URL('../public/vendor/three/three.module.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, next) {
  if (s === 'three') return { url: ${JSON.stringify(three)}, format: 'module', shortCircuit: true };
  const r = await next(s, c); return r.url.includes('/vendor/three/') ? { ...r, format: 'module' } : r; }
  export async function load(u, c, next) { return next(u, u.includes('/vendor/three/') ? { ...c, format: 'module' } : c); }`), import.meta.url);
const THREE = await import('three'), { Effects, KIND, ON_GLASS } = await import('../src/render/Effects.js');

/** A wheel driven on `ground` for a second and a half; o: the wheel's own (slipSpeed, sink, vy, water), speed m/s; slope: how steep the ground rises along x. */
function drive(surface, o = {}, speed = 6, slope = 0) {
  const at = (x) => slope * x, G = { terrain: at, height: at, water: () => (o.water ? o.water : -1e9), surfaceAt: () => SURFACES[surface] }, fx = new Effects({ add() {} });
  fx.ground = G; const seen = new Map(), glass = [], cam = new THREE.PerspectiveCamera(60, 1.7, 0.1, 100); let peak = 0;
  fx.onGlass = (x, y, s, c, what) => glass.push(what);
  for (let t = 0; t < 1.5; t += 1 / 60) {
    const z = speed * t, slip = o.slipSpeed || 0;
    fx.wheel('w', { index: 2, contact: true, surf: SURFACES[surface], slipSpeed: slip, omega: (speed + (o.vy ? 0 : slip)) / 0.4, water: 0, sink: 0.12, vy: 0, ...o }, 1 / 60, speed, at(0), 0.3 + at(0), z, 0, 1, 0.4);
    cam.position.set(0.1, 0.9, z - 1.6); cam.lookAt(0, 0.5, z); cam.updateMatrixWorld(true); fx.update(1 / 60, G, cam);
    for (let i = 0; i < fx.life.length; i++) if (fx.life[i] > 0) { const k = fx.misc[i * 4 + 1]; if (!seen.has(k)) seen.set(k, 0); if (fx.life[i] > fx.maxLife[i] - 1 / 50) seen.set(k, seen.get(k) + 1); peak = Math.max(peak, fx.pos[i * 3 + 1] - at(fx.pos[i * 3])); }
  }
  return { fx, seen, glass, peak, n: (k) => seen.get(k) || 0 };
}

test('in the desert nothing the tyres throw is water, in the air or on the camera\'s glass', () => {
  for (const [slip, vy] of [[6, 0], [0, 0], [4, 4]]) {
    const d = drive(SURFACE.SAND, { slipSpeed: slip, vy });
    for (const k of [KIND.DROP, KIND.SPLASH, KIND.MIST, KIND.RING, KIND.FOAM]) assert.equal(d.n(k), 0, `slip ${slip}: a kind ${k}`);
    assert.ok(d.n(KIND.SAND) > 8, `${d.n(KIND.SAND)} of sand`); assert.ok(d.glass.every((w) => w === ON_GLASS.DRY));
  }
  assert.ok(drive(SURFACE.SAND, { slipSpeed: 8 }).glass.length > 0, 'some of it does reach the glass');
  // (nor off gravel or dry earth, pale as they are; and a ford is still water)
  for (const s of [SURFACE.GRAVEL, SURFACE.DIRT]) assert.ok(!drive(s, { slipSpeed: 8 }).glass.includes(ON_GLASS.WATER));
  const ford = drive(SURFACE.RIVERBED, { water: 0.3 }); assert.ok(ford.n(KIND.SPLASH) > 5 && ford.n(KIND.SAND) === 0);
});

test('the more a tyre digs and the deeper it lies, the more sand flies; pushed sideways it goes that way; on a slope it runs down', () => {
  const n = (o, v) => drive(SURFACE.SAND, o, v).n(KIND.SAND);
  assert.ok(n({ slipSpeed: 8 }) > 2 * n({ slipSpeed: 0 })); assert.ok(n({ slipSpeed: 3, sink: 0.2 }, 3) > n({ slipSpeed: 3, sink: 0.03 }, 3)); assert.ok(n({ slipSpeed: 0, sink: 0.01 }, 2) < 4, 'rolled over slowly it lies where it is');
  // (six drives: the grains of one were few enough that chance alone broke this 7 times in 1,000)
  let left = 0, right = 0; for (let k = 0; k < 6; k++) { const side = drive(SURFACE.SAND, { slipSpeed: 5, vy: 5 });
    for (let i = 0; i < side.fx.life.length; i++) if (side.fx.life[i] > 0 && side.fx.misc[i * 4 + 1] === KIND.SAND) (side.fx.vel[i * 3] > 0 ? left++ : right++); }
  assert.ok(left > 3 * right, `${left} to the side it slides to, ${right} to the other`);
  const hill = drive(SURFACE.SAND, { slipSpeed: 5 }, 1, 0.5); let run = 0;
  for (let i = 0; i < hill.fx.life.length; i++) if (hill.fx.life[i] > 0 && hill.fx.hug[i]) { run++; assert.ok(hill.fx.vel[i * 3] < 0.3, 'down it'); assert.ok(Math.abs(hill.fx.pos[i * 3 + 1] - 0.5 * hill.fx.pos[i * 3]) < 0.35, 'on it'); }
  assert.ok(run > 4, `${run} running down`); assert.ok(drive(SURFACE.SAND, { slipSpeed: 10, sink: 0.2 }, 8).peak < 5, 'no higher than it flies');
});

test('dry sand on the glass films it and blows off: no drops, no splats', () => {
  const L = new Splats(); for (let i = 0; i < 200; i++) { L.dust(0.03, [0.78, 0.42, 0.18]); L.update(1 / 60); }
  assert.ok(L.drops.length === 0 && L.blots.length === 0 && L.film > 0.2 && L.film <= 0.55); assert.ok(L.tint[0] > 0.6);
  for (let i = 0; i < 60 * 14; i++) L.update(1 / 60); assert.ok(L.film < 0.02, `${L.film.toFixed(2)} left`);
});

test('a rut in dry sand runs down to as steep as sand lies; damp sand holds its walls', () => {
  const cut = () => { const g = new DeformGrid(); for (let z = 2; z < 14; z += 0.2) g.stamp(8, z, 0, 1, 0.13, 0.2, 0.34, 0, () => 0.4); return g; }, steep = (g) => { let m = 0; for (let ix = 20; ix < 44; ix++) m = Math.max(m, Math.abs(g.cell(ix + 1, 32) - g.cell(ix, 32))); return m; };
  const dry = cut(), damp = cut(); assert.ok(steep(dry) > 0.25);
  for (let t = 0; t < 8; t += 1 / 60) { dry.settle(1 / 60, [], () => 0, () => 0.16); damp.settle(1 / 60, [], () => 0); }
  assert.ok(steep(dry) < 0.19, `${steep(dry).toFixed(2)} m down one cell`); assert.ok(dry.get(8, 8) > 0.1, 'a groove still'); assert.ok(steep(damp) > 0.25);
});

test('a tyre\'s lugs are printed by how far it has rolled: one after another round any bend, wherever on the map', async () => {
  const { TrackMap, LUG, ROLL } = await import('../src/render/TrackMap.js'); assert.ok(Math.abs(ROLL / LUG - Math.round(ROLL / LUG)) < 1e-9 && ROLL < 8);
  const T = new TrackMap(64), x0 = 713.3, z0 = -905.7, R = 9, step = 0.13; T.follow(x0, z0);
  let was = null, s = 0;
  for (let k = 0; k < 90; k++) {
    const a = k * step / R, x = x0 + R * (Math.cos(a) - 1), z = z0 + R * Math.sin(a); T.n = 0; T.wheel('w', x, z, -Math.sin(a), Math.cos(a), 0.3, SURFACES[SURFACE.SAND], 0, 0.1);
    if (!T.n) continue;
    const from = T.dir.array[1], way = T.dir.array[0]; if (was !== null) { const on = ((from - was) % ROLL + ROLL) % ROLL; assert.ok(Math.abs(on - step) < 0.004, `${on.toFixed(3)} m on from the last strip`); }
    assert.ok(Math.abs(Math.cos(way) + Math.sin(a)) < 1e-5 && Math.abs(Math.sin(way) - Math.cos(a)) < 1e-5); was = from; s++;
  }
  assert.ok(s > 80);
});
