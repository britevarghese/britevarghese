// What a car wears (game/Stickers.js, render/Stickers.js measure): its code, read and written; its door, measured on the car itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire, register } from 'node:module';
import { DESIGNS, INKS, INK_NAMES, PAINTS, PAINT_NAMES, readLook, lookCode, cleanLook, cleanWords } from '../src/game/Stickers.js';
import { TRUCKS, truckSpec } from '../src/physics/trucks.js';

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
const THREE = await import('three'), { measure } = await import('../src/render/Stickers.js');

test('a look goes into its code and comes out as it was; what is no look is nothing', () => {
  for (const L of [{ design: 5, a: '#f2f0ea', b: '#c9382b', style: 1, number: '27', words: 'NIGHT OWLS' }, { design: 0, a: '#15171a', b: '#f2f0ea', style: 3, number: '007', words: '' }, { design: 12, a: '#2f62c9', b: '#f2b632', style: 0, number: '', words: "MUD & O'HARE!" }]) assert.deepEqual(readLook(lookCode(L)), L);
  assert.equal(lookCode({ design: 0, style: 2, number: '', words: ' ' }), ''); assert.equal(lookCode({ design: 99, a: 'red', style: 7, number: '12345', words: '<b>é</b>' }), '0-f2f0ea-15171a-3-123-BEB');
  for (const bad of ['', null, undefined, 5, {}, '5', '5-f2f0ea-c9382b-1-27-night', '5-f2f0ea-c9382b-1-27-<IMG>', '5-f2f0ea-c9382b-4-27-', '5-f2f0ea-c9382b-1-2777-', `1-f2f0ea-c9382b-0--${'A'.repeat(17)}`, '0-f2f0ea-c9382b-0--']) assert.equal(cleanLook(bad), '', String(bad));
  assert.equal(cleanWords('  Über   crew 4x4 ™'), ' UBER CREW 4X4 '); assert.equal(readLook('88-f2f0ea-c9382b-1-5-').design, 0);
  assert.equal(PAINTS.length, PAINT_NAMES.length); assert.equal(INKS.length, INK_NAMES.length); assert.equal(new Set(DESIGNS).size, DESIGNS.length);
});

test('the room passes a look on, and nothing else in its place', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../server/rooms.js', import.meta.url), 'utf8'), m = /const LOOK = (\/.+\/);/.exec(src); assert.ok(m); const LOOK = new RegExp(m[1].slice(1, -1));
  assert.ok(LOOK.test(lookCode({ design: 7, a: INKS[2], b: INKS[4], style: 2, number: '9', words: 'DUNE LINE' }))); for (const bad of ['', '7-c9382b-f2b632-2-9-dune', '7-c9382b-f2b632-2-9-"X"', `7-c9382b-f2b632-2-9-${'A'.repeat(40)}`, '7-c9382b-f2b632-2-9-A\n']) assert.ok(!LOOK.test(bad), JSON.stringify(bad));
  createRequire(import.meta.url)('../server/rooms.js');
});

test('every car has measures its stickers fit: number and words on the door, under the window, between the wheels', () => {
  for (const id of Object.keys(TRUCKS)) { const s = truckSpec(id), m = measure(s); assert.ok(m.belt - m.sill >= 0.36, `${id} door ${m.belt - m.sill}`); assert.ok(m.belt < m.top - 0.2, id); assert.ok(m.door < m.zf - m.R - 0.3 && m.door > m.zr + m.R, `${id} number at ${m.door}`); assert.ok(m.w1 - m.w0 > 0.9, `${id} words`); assert.ok(m.wy >= m.sill && m.wy + m.wh < m.belt); }
});

test('a door is measured where its paint is: over the sill, clear of a strip bolted across it', () => {
  const box = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return { position: g.attributes.position, index: g.index }; }, spec = { ...truckSpec('cruiser'), id: 'a test car' }, w = spec.hull[0].h[0];
  // a side painted from 0.55 to 1.15 m up, a dark sill under it, a strip across it at 0.62 to 0.68, a step standing out before the sill
  const m = measure(spec, [{ ...box(0.1, 0.6, 4, w - 0.05, 0.85, 0), paint: true }, { ...box(0.14, 0.3, 4, w - 0.05, 0.4, 0), paint: false }, { ...box(0.05, 0.06, 4, 0, 0, 0), paint: false, at: new THREE.Matrix4().makeTranslation(w + 0.01, 0.65, 0) }]);
  assert.ok(Math.abs(m.sill - 0.55) < 0.03, `sill ${m.sill}`); assert.ok(Math.abs(m.belt - 1.15) < 0.03, `belt ${m.belt}`); assert.ok(m.wy > 0.67, `the words stand over the strip: ${m.wy}`); assert.ok(m.wy + m.wh < 1);
});

test('a door half of glass: the number further along; a narrow band of paint: number and words side by side', () => {
  const box = (w, h, d, x, y, z, paint = true) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return { position: g.attributes.position, index: g.index, paint }; }, spec = { ...truckSpec('cruiser') }, w = spec.hull[0].h[0];
  // (a wide black hollow in the door's upper half from z -0.1 on)
  const a = measure({ ...spec, id: 'glass door' }, [box(0.1, 0.7, 4, w - 0.05, 0.8, 0), box(0.14, 0.45, 1.2, w - 0.05, 0.95, 0.5, false)]); assert.ok(a.door < -0.25, `its number at ${a.door}`); assert.ok(a.belt - a.sill > 0.6);
  const b = measure({ ...spec, id: 'narrow band' }, [box(0.1, 0.24, 4, w - 0.05, 1.12, 0), box(0.12, 0.5, 4, w - 0.05, 0.74, 0, false)]); assert.equal(b.narrow, true); assert.ok(b.sill > 0.98 && b.belt < 1.27, `${b.sill} ${b.belt}`); assert.ok(b.w1 - b.w0 > 1.4, `${b.w0} ${b.w1}`); assert.ok(b.wy > b.sill && b.wy + b.wh < b.belt);
});
