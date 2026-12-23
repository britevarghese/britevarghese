// Mud on the camera's glass (render/Splats.js): round the sides of the picture, never over the middle; it dries and goes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { toEdge, outness, CLEAR, MOST, DROPS, Splats } from '../src/render/Splats.js';

test('wherever it hits, it lands out at the sides, on the glass', () => {
  for (let x = -1; x <= 1; x += 0.1) for (let y = -1; y <= 1; y += 0.1) for (const r of [0, 0.3, 0.7, 0.999]) {
    const [u, v] = toEdge(x, y, r);
    assert.ok(outness(u, v) > CLEAR, `(${x.toFixed(1)}, ${y.toFixed(1)}) went to ${u.toFixed(2)}, ${v.toFixed(2)}`);
    assert.ok(Math.abs(u) < 1.2 && Math.abs(v) < 1.2);
  }
});

test('hard at it the glass gets dirty, to a limit; left alone it dries and is clean again; rain washes it off sooner', () => {
  const L = new Splats(), run = (s, k, wash = 0) => { for (let i = 0; i < s * 60; i++) L.update(1 / 60, k, [0.15, 0.11, 0.07], wash); };
  run(1, 0); assert.equal(L.blots.length, 0);
  run(4, 0.9); assert.ok(L.blots.length > 20 && L.blots.length <= MOST, `${L.blots.length} splats`); assert.ok(L.film > 0.3);
  assert.ok(L.blots.filter((b) => b.size > 0.045).length < 12, 'few big ones');
  run(1.2, 0, 1); const washed = L.blots.length;
  assert.ok(washed < 12, `${washed} left after the rain`);
  run(4, 0.9); run(45, 0); assert.equal(L.blots.length, 0); assert.ok(L.film < 0.01, 'clean again');
});

test('water on the glass: drops round the sides that run and dry, a slosh now and then, and the mud washed off', () => {
  const L = new Splats(), run = (s, k, wash = 0, water = 0) => { for (let i = 0; i < s * 60; i++) L.update(1 / 60, k, [0.15, 0.11, 0.07], wash, water); };
  run(4, 0.9); const muddy = L.blots.length;
  assert.ok(muddy > 20 && !L.drops.length);
  let most = 0; for (let i = 0; i < 30; i++) { run(0.1, 0, 0, 1); most = Math.max(most, L.sheet); }
  assert.ok(L.drops.length > 20 && L.drops.length <= DROPS, `${L.drops.length} drops`);
  assert.ok(L.blots.length < muddy / 4, `${L.blots.length} of ${muddy} splats of mud left after three seconds in a river`);
  assert.ok(most > 0.2, 'a slosh over it');
  assert.ok(L.drops.filter((d) => d.size > 0.012 && outness(d.x, d.y) < CLEAR - 0.25).length <= 3, 'the big ones out at the sides');
  const y = new Map(L.drops.filter((d) => d.size > 0.018).map((d) => [d, d.y])); run(0.6, 0);
  assert.ok([...y].some(([d, was]) => d.y < was - 0.03), 'the big ones run down');
  run(6, 0); assert.equal(L.drops.length, 0); assert.ok(L.sheet < 0.01, 'dry again');
});
