// Ruts as the tyres feel them (world/Deform.js) and as they are seen (world/MudSkin.js): which chunks, and which quarters of them, a change marks for the
// terrain to draw again; the banks beside them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DeformGrid } from '../src/world/Deform.js';
import { MudSkin, SKIN_CELL } from '../src/world/MudSkin.js';

const xz = (key) => { const cx = Math.round(key / 65536); return [cx, key - cx * 65536]; };
const marked = (g) => {
  const keys = g.takeDirty() || [];
  return Object.fromEntries(keys.map((k) => [xz(k).join(','), g.taken.get(k)]));
};
const press = (g, x, z) => g.stamp(x, z, 1, 0, 0.05, 0.05, 0.1, 0, () => 1);

test('a rut in the middle of a chunk marks only its own quarter of it', () => {
  const g = new MudSkin();
  press(g, 4.1, 4.1);
  assert.deepEqual(marked(g), { '0,0': 0b0001 });
  press(g, 12.1, 12.1);
  assert.deepEqual(marked(g), { '0,0': 0b1000 });
});

test('near the line between two quarters it marks both', () => {
  const g = new MudSkin();
  press(g, 8.05, 2);
  assert.deepEqual(marked(g), { '0,0': 0b0011 });
});

test('near the corner of a chunk it marks the facing quarters of its neighbours too', () => {
  const g = new MudSkin();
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

test('what a tyre presses out of its rut piles up in lumpy banks beside it, no more than it pressed out, and a tyre goes through them', () => {
  const C = SKIN_CELL, run = (spoil, side = 0, lim = () => 1) => { const g = new MudSkin(); for (let z = 3; z < 13; z += 0.02) g.stamp(8, z, 0, 1, 0.13, 0.15, 0.25, 0, lim, spoil, side); let down = 0, up = 0; for (const c of g.chunks.values()) for (const d of c) { if (d > 0) down += d; else up -= d; } return { g, down: down * C * C, up: up * C * C }; };
  const { g, down, up } = run(0.6), at = (x) => { let s = 0, n = 0; for (let z = 5; z < 11; z += 0.06) { s -= g.raw(x, z); n++; } return s / n; };
  assert.ok(up > 0.3 * down && up <= 0.62 * down, `${up.toFixed(2)} m3 piled up of ${down.toFixed(2)} pressed out`);
  assert.ok(at(8.28) > 0.04 && at(7.72) > 0.04, `banks ${at(7.72).toFixed(3)} and ${at(8.28).toFixed(3)} m high`); assert.ok(Math.abs(at(8.7)) < 1e-6 && at(8) < -0.2, 'none a stride off; and the rut itself');
  let lo = 1, hi = 0; for (let z = 5; z < 11; z += C) { const h = -g.raw(8.3, z); lo = Math.min(lo, h); hi = Math.max(hi, h); } assert.ok(hi > 1.25 * lo, `lumps: ${lo.toFixed(3)} to ${hi.toFixed(3)} m`);
  assert.equal(g.get(8.3, 8) <= 0.02, true); let most = 0; for (const c of g.chunks.values()) for (const d of c) most = Math.max(most, -d); assert.ok(most <= 0.3, `${most.toFixed(2)} m at its highest`);
  // (sliding to one side it goes that way; none on firm ground; and none at all where none is asked for)
  const s = run(0.6, 0.9).g; let a = 0, b = 0; for (let z = 5; z < 11; z += 0.1) { a -= s.raw(8.28, z); b -= s.raw(7.72, z); } assert.ok(a > 4 * b, `${a.toFixed(2)} to ${b.toFixed(2)}`);
  assert.ok(run(0.6, 0, (x) => (x > 8.15 ? 0 : 1)).g.raw(8.3, 8) === 0); assert.equal(run(0).up, 0);
});

test('each change tells which cells it touched, for the picture of the ground near by', () => {
  const g = new MudSkin(); g.stamp(4.1, 4.1, 1, 0, 0.05, 0.05, 0.1, 0, () => 1); assert.deepEqual([...g.rects.keys()], [0]); const [x0, z0, x1, z1] = g.rects.get(0); assert.ok(x0 >= 31 && x1 <= 33 && z0 >= 31 && z1 <= 33 && x1 >= x0);
  g.rects.clear(); g.stamp(15.99, 4, 1, 0, 0.2, 0.2, 0.1, 0, () => 1); assert.deepEqual([...g.rects.keys()].sort((a, b) => a - b), [0, 65536]);
});

test('the oldest ruts far away are let go of, so a day of driving does not fill the memory', () => {
  const g = new MudSkin(); for (let i = 0; i < 1000; i++) { g.stamp(i * 16 + 4, 4, 1, 0, 0.1, 0.1, 0.1, 0, () => 1); if (i % 3 === 0) g.fresh.clear(); } assert.ok(g.chunks.size <= 902 && g.get(4, 4) === 0 && g.get(999 * 16 + 4, 4) > 0.05 && g.get(900 * 16 + 4, 4) > 0.05);
});
