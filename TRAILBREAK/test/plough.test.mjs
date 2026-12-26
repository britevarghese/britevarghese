// Ploughing (physics/Vehicle.js plough): in mud with no bottom, the wall of it a buried truck's nose has to push.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vehicle, PHYS_DT } from '../src/physics/Vehicle.js';
import { truckSpec, TRUCKS } from '../src/physics/trucks.js';
import { presetBuild } from '../src/physics/Upgrades.js';
import { SURFACE } from '../src/physics/Surfaces.js';
import { WORLDS } from '../src/world/maps/world.js';
import { WET_MUD } from '../src/physics/Surfaces.js';
import { soft } from './grounds.mjs';

const idle = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
/**
 * A mud build digging itself in for `t` s flat out in mud `k` times softer: how hard the plough alone would hold it back at v0
 * m/s (N, along it), the most of it as it goes down (its belly on the mud at last, one wheel or another hangs in the hole it
 * dug, and which and when is chance), and how deep it got.
 */
const held = (k, t = 6, v0 = 4) => {
  const g = soft(SURFACE.MUD, 0, k), v = new Vehicle(truckSpec('wrangler', presetBuild(TRUCKS.wrangler, 'mudder')));
  v.place(g, 0, 0, 0); v.dt.setFourWD(true, 0); let F = 0, sink = 0;
  for (let i = 0; i < t / PHYS_DT; i++) {
    v.step({ ...idle, throttle: 0.9 }, g); sink = Math.max(sink, ...v.wheels.map((w) => w.sink)); if (i % 60) continue;
    let f = 0; const apply = v.applyForce, was = [v.vel.x, v.vel.y, v.vel.z]; v.applyForce = (q) => { f += q.z; };
    v.vel.set(0, 0, v0); v.plough(g); v.applyForce = apply; v.vel.set(...was); if (Math.abs(f) > Math.abs(F)) F = f;
  }
  return { F, sink };
};

test('nothing in mud that has a bottom; in the worst of it a drag that counts, and never a wall', () => {
  assert.equal(held(3.8).F, 0);
  const a = held(7), b = held(14);
  assert.ok(a.F <= 0 && b.F < -900 && b.F < a.F, `${a.F.toFixed(0)} N, ${b.F.toFixed(0)} N`);
  assert.ok(b.sink > 0.75, `sunk ${(b.sink * 100).toFixed(0)} cm`);
  assert.ok(b.F > -26000, 'the winch still pulls it through');
});

test('against the way it goes, whichever that is, and nothing on a truck standing still', () => {
  assert.ok(held(14, 6, -4).F > 700, 'backing out is ploughing too');
  assert.equal(Math.abs(held(14, 6, 0).F), 0);
});

test('only where it is meant: Ultra Pro, the salt lake\'s crust and the tusker\'s bath; the softest bog of the older worlds, in the rain, is under it', () => {
  for (const [w, R] of Object.entries(WORLDS)) for (const { map } of R) for (const b of map.deepBogs || []) {
    if (w === 'wilds' || w === 'world') assert.ok((b.soft ?? b) * WET_MUD < 4, `${map.name}: ${b.name}`);
  }
});
