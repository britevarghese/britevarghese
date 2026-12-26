// The long lines on the maps (ui/mapLines.js): what of a route is on the screen, and nothing lost of it there.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inView } from '../src/ui/mapLines.js';

const to = (x, z) => [x, z], len = (runs) => runs.reduce((a, r) => { for (let i = 2; i < r.length; i += 2) a += Math.hypot(r[i] - r[i - 2], r[i + 1] - r[i - 1]); return a; }, 0);

test('only what is in view of a long line, in one piece for each time it comes by', () => {
  const far = Array.from({ length: 5000 }, (_, i) => [i * 6 - 15000, 50 + 20 * Math.sin(i / 40)]), runs = inView(far, to, 220, 220, 8);
  assert.equal(runs.length, 1); assert.ok(runs[0].length / 2 < 50, `${runs[0].length / 2} points of 5,000`); assert.ok(runs[0][0] <= -8 && runs[0].at(-2) >= 228, 'in at one side and out at the other');
  assert.equal(inView([[-500, -500], [-400, 900]], to, 220, 220).length, 0);
  assert.equal(inView([[50, 50], [50, -900], [900, -900], [900, 100], [100, 100]], to, 220, 220).length, 2, 'out of it and back');
});

test('a line across the screen with no point on it is drawn; no finer than it shows, its ends where they are', () => {
  assert.deepEqual(inView([[-5000, 110], [5000, 110]], to, 220, 220), [[-5000, 110, 5000, 110]]);
  const fine = Array.from({ length: 1001 }, (_, i) => [10 + i * 0.2, 100 + 30 * Math.sin(i / 60)]), [r] = inView(fine, to, 220, 220);
  assert.ok(r.length / 2 < 300); assert.deepEqual([r[0], r.at(-2)], [10, 210]); assert.ok(Math.abs(len([r]) - len([fine.flat()])) < 2);
});
