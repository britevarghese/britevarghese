// The names on the map (src/ui/mapNames.js): none over another, the ones that matter most kept.
import test from 'node:test';
import assert from 'node:assert/strict';
import { placeNames } from '../src/ui/mapNames.js';

const name = (n, x, y, rank, w = 90) => ({ name: n, x, y, r: 11, w, h: 12, rank });
const over = (a, b) => a.left < b.left + b.w && a.left + a.w > b.left && a.top < b.top + b.h && a.top + a.h > b.top;

test('a name with room stands under its badge', () => {
  const [n] = placeNames([name('Camp', 100, 100, 1)], [{ x: 100, y: 100, r: 11 }]);
  assert.equal(n.left, 55); assert.equal(n.top, 114);
});

test('a camp full of badges: no name over another or over a badge, and the first of them kept', () => {
  const N = [name('Knoll Climb', 100, 100, 3), name('Camp', 104, 108, 1), name('Garage', 120, 96, 1), name('Four Camps', 90, 112, 2), name('Esker Track', 98, 124, 3), name('Beacon', 101, 99, 4)];
  const out = placeNames(N, N);
  assert.ok(out.some((n) => n.name === 'Camp'), 'the camp is named');
  for (const a of out) {
    for (const b of out) if (a !== b) assert.ok(!over(a, b), `${a.name} over ${b.name}`);
    for (const b of N) if (b.x !== a.x || b.y !== a.y) assert.ok(!over(a, { left: b.x - b.r, top: b.y - b.r, w: 2 * b.r, h: 2 * b.r }), `${a.name} over a badge`);
  }
});

test('names well apart are all there, and none is set over what is taken', () => {
  const N = Array.from({ length: 20 }, (_, i) => name(`n${i}`, 120 * (i % 5), 80 * Math.floor(i / 5), i % 4));
  assert.equal(placeNames(N, N).length, 20);
  const [n] = placeNames([name('Pits', 100, 100, 1)], [], [{ x0: 0, y0: 105, x1: 300, y1: 140 }]);
  assert.ok(n.top + n.h <= 105, 'set over its badge instead');
});
