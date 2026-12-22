// Ruts (world/Deform.js): which chunks, and which quarters of them, a change marks for the terrain to draw again.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DeformGrid } from '../src/world/Deform.js';

const xz = (key) => { const cx = Math.round(key / 65536); return [cx, key - cx * 65536]; };
const marked = (g) => {
  const keys = g.takeDirty() || [];
  return Object.fromEntries(keys.map((k) => [xz(k).join(','), g.taken.get(k)]));
};
const press = (g, x, z) => g.stamp(x, z, 1, 0, 0.05, 0.05, 0.1, 0, () => 1);

test('a rut in the middle of a chunk marks only its own quarter of it', () => {
  const g = new DeformGrid();
  press(g, 4.1, 4.1);
  assert.deepEqual(marked(g), { '0,0': 0b0001 });
  press(g, 12.1, 12.1);
  assert.deepEqual(marked(g), { '0,0': 0b1000 });
});

test('near the line between two quarters it marks both', () => {
  const g = new DeformGrid();
  press(g, 8.05, 2);
  assert.deepEqual(marked(g), { '0,0': 0b0011 });
});

test('near the corner of a chunk it marks the facing quarters of its neighbours too', () => {
  const g = new DeformGrid();
  press(g, 16.1, 16.1);
  assert.deepEqual(marked(g), { '1,1': 0b0001, '0,0': 0b1000, '1,0': 0b0100, '0,1': 0b0010 });
  // (and across the negative coordinates the same)
  press(g, -0.1, 4);
  assert.deepEqual(marked(g), { '-1,0': 0b0010, '0,0': 0b0001 });
});

test('a lookup sees chunks made or cleared since the last one', () => {
  const g = new DeformGrid(), dig = (x, z) => g.stamp(x, z, 1, 0, 0.4, 0.4, 0.1, 0, () => 1);
  dig(40, 40);
  assert.equal(g.get(4, 4), 0);                // (no chunk there yet: remembered as none)
  dig(4, 4);
  assert.ok(g.get(4, 4) > 0.09);
  g.chunks.clear();
  assert.equal(g.get(4, 4), 0);
  dig(40, 40);
  assert.equal(g.get(4, 4), 0);
});

test('a tyre sunk in soup leaves the ground ahead of it to its own round shape, not a wall; in firm mud, less of it', () => {
  // (a 0.4 m tyre 0.3 m deep, rolling along +x: at its hub, and 0.25 m ahead of it)
  const deep = 0.3, r = 0.4, at = (k) => {
    const g = new DeformGrid();
    g.shove(8, 8, 1, 0, 0.13, r, deep, k, () => 1);
    return [g.get(8, 8), g.get(8.25, 8), g.get(8 + r + 0.4, 8), g.get(8, 8.9)];
  };
  const [hub, ahead, far, beside] = at(1), round = deep - r + Math.sqrt(r * r - 0.25 * 0.25);
  assert.ok(Math.abs(hub - deep) < 0.03, `${hub.toFixed(3)} m under the hub`);
  assert.ok(ahead >= round - 0.02 && ahead <= deep, `${ahead.toFixed(3)} m a quarter of a metre ahead, the tyre's bottom there ${round.toFixed(3)} m deep`);
  assert.ok(far === 0 && beside === 0, 'and nothing past it or beside it');
  assert.ok(at(0.5)[1] < ahead * 0.6, 'firm mud gives half as much');
  // never below what the ground gives
  const g = new DeformGrid();
  g.shove(8, 8, 1, 0, 0.13, r, deep, 1, () => 0.12);
  assert.ok(g.get(8, 8) <= 0.12 + 1e-6);
});

test('soupy mud runs back into its ruts, but not under a truck standing in them; firm mud keeps them; and it stops', () => {
  const rut = (slump, keep, secs) => {
    const g = new DeformGrid();
    for (let z = 2; z < 14; z += 0.1) g.stamp(8.1, z, 0, 1, 0.13, 0.13, 0.35, 0, () => 1);
    for (let t = 0; t < secs; t += 1 / 60) g.settle(1 / 60, keep, () => slump);
    return g;
  };
  const was0 = rut(0, [], 0).get(8.1, 8), soup = rut(1, [], 16), firm = rut(0, [], 16), under = rut(1, [{ x: 8, z: 4 }], 16);
  assert.ok(soup.get(8.1, 8) < was0 * 0.7 && soup.get(8.1, 8) > 0.05, `soup: ${was0.toFixed(2)} m deep, ${soup.get(8.1, 8).toFixed(2)} m after 16 s`);
  assert.ok(soup.get(8.6, 8) > 0.005, 'its walls slumped in');
  assert.ok(Math.abs(firm.get(8.1, 8) - was0) < 1e-6, 'firm mud as it was');
  assert.ok(Math.abs(under.get(8.1, 4) - was0) < 0.01 && under.get(8.1, 10) < was0 * 0.7, 'as it was under the truck, filled past it');
  // (set: nothing more moves, and nothing more to work on)
  const was = soup.get(8.1, 8);
  for (let t = 0; t < 20; t += 1 / 60) soup.settle(1 / 60, [], () => 1);
  assert.ok(soup.fresh.size === 0 && was - soup.get(8.1, 8) < 0.02);
});
