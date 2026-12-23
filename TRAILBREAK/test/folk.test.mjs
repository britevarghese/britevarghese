// The people about the place (game/Folk.js): where they stand, and what they do as trucks come by.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Bystander, folkOf, footing } from '../src/game/Folk.js';
import { DRIVER_IDS } from '../src/game/Drivers.js';
import { REGIONS } from '../src/world/maps/world.js';

const DT = 1 / 60, HALF = { l: 2.3, w: 0.95 };
const person = (o = {}) => new Bystander({ id: 'freya', x: 0, z: 0, yaw: 0, deck: 0, stance: 0.2, seed: 0.37, ...o });
/** A truck driven straight at `v` m/s from (x, z) toward yaw, for `secs`; each(t, truck, out) every frame. */
const pass = (p, x, z, yaw, v, secs, each, free) => {
  const T = { x, z, vx: Math.sin(yaw) * v, vz: Math.cos(yaw) * v, yaw, ...HALF };
  for (let t = 0; t < secs; t += DT) { T.x += T.vx * DT; T.z += T.vz * DT; const o = p.update(DT, [T], free); each?.(t, T, o); }
  return T;
};
/** How far outside a truck's body a person is (m, less than 0 inside it). */
const outside = (p, T) => {
  const dx = p.x - T.x, dz = p.z - T.z, s = Math.sin(T.yaw), c = Math.cos(T.yaw);
  return Math.max(Math.abs(dx * s + dz * c) - T.l, Math.abs(dx * c - dz * s) - T.w);
};
// a flat field, a pond, a road, a post and a slope in it
const world = {
  height: (x) => (x > 60 ? (x - 60) * 0.6 : 0), water: (x, z) => (z < -40 ? 0.5 : -10), boulderTop: () => -Infinity, maxSinkAt: () => 0.4,
  surfaceAt: (x, z) => ({ name: Math.abs(z - 30) < 4 ? 'road' : 'dirt' }), treesNear: (x, z, r, out) => { if (Math.hypot(x - 20, z) < r + 0.2) out.push(1); return out; }, inBounds: () => true,
};

test('nobody is run over: at any speed, from any side, straight at them or clipping them', () => {
  for (const v of [1.5, 4, 9, 18, 33]) for (const yaw of [0, 0.7, 1.6, 3.1, -2.2]) for (const off of [-0.8, 0, 0.5]) {
    const p = person(), far = v * 3, x = -Math.sin(yaw) * far + Math.cos(yaw) * off, z = -Math.cos(yaw) * far - Math.sin(yaw) * off;
    let least = Infinity;
    pass(p, x, z, yaw, v, 6, (t, T) => { least = Math.min(least, outside(p, T)); });
    assert.ok(least > 0.3, `${v} m/s from ${yaw}, ${off} m off: ${least.toFixed(2)} m from it`);
  }
});

test('out of the way of a truck they see coming in good time, at a run no faster than people run, and back after it', () => {
  const p = person(); let first = null, top = 0, last = [0, 0];
  pass(p, 0, -40, 0, 10, 7, (t, T) => { const s = Math.hypot(p.x - last[0], p.z - last[1]) / DT; last = [p.x, p.z]; top = Math.max(top, s); if (first === null && s > 0.5) first = -T.z - T.l; });
  assert.ok(first > 8, `off ${first?.toFixed(1)} m ahead of it`);
  assert.ok(top < 5, `${top.toFixed(1)} m/s`);
  for (let t = 0; t < 12; t += DT) p.update(DT, []);
  assert.ok(Math.hypot(p.x, p.z) < 0.2 && Math.abs(p.yaw) < 0.05, `back in place: ${p.x.toFixed(2)}, ${p.z.toFixed(2)}`);
  assert.equal(p.speed, 0);
});

test('a truck going by on the track leaves them where they are, watching it', () => {
  const p = person(); let most = 0;
  pass(p, -30, 7, Math.PI / 2, 8, 4, (t, T, o) => { most = Math.max(most, Math.hypot(p.x, p.z)); if (Math.abs(T.x) < 1) assert.ok(Math.abs(o.turn + p.yaw) < 0.6, 'looking at it'); });
  assert.ok(most < 0.01, `${most.toFixed(2)} m`);
});

test('they wave to one that stops by them, once, and not to one tearing past', () => {
  const waves = (v, secs, from = 9) => { const p = person(); let n = 0, on = false; pass(p, 0, from, Math.PI, v, secs, (t, T, o) => { if (o.wave > 0.8 && !on) { on = true; n++; } if (o.wave < 0.1) on = false; }); return n; };
  assert.equal(waves(0, 20), 1);
  assert.equal(waves(15, 2, 30), 0);
});

test('a truck parked on their place: they stand by it, not in it, and do not dance about', () => {
  const p = person(), T = { x: 0.4, z: 0.2, vx: 0, vz: 0, yaw: 0.5, ...HALF };
  for (let t = 0; t < 5; t += DT) p.update(DT, [T]);
  const at = [p.x, p.z]; let moved = 0;
  for (let t = 0; t < 10; t += DT) { p.update(DT, [T]); moved = Math.max(moved, Math.hypot(p.x - at[0], p.z - at[1])); }
  assert.ok(outside(p, T) > 0.3, `${outside(p, T).toFixed(2)} m from it`);
  assert.ok(moved < 0.6, `${moved.toFixed(2)} m`);
});

test('one behind a counter stays there', () => {
  const p = person({ stay: true });
  pass(p, 0, 12, Math.PI, 3, 3);
  assert.ok(Math.hypot(p.x, p.z) < 1e-9);
});

test('the same people stand in the same places for everyone: on dry level ground, off the road, clear of posts and each other', () => {
  const marks = [{ type: 'station', x: 0, z: 0, yaw: 0 }, { type: 'garage', x: 20, z: -5, yaw: 0 }, { type: 'chaistall', x: -30, z: 5, yaw: 1 }, { type: 'station', x: 0, z: 22, yaw: 0 }, { type: 'station', x: 0, z: -60, yaw: 0 }, { type: 'mast', x: 5, z: 5, yaw: 0 }];
  const A = folkOf(world, marks), B = folkOf(world, marks);
  assert.deepEqual(A, B);
  assert.ok(A.length >= 5, `${A.length}`);
  for (const [i, p] of A.entries()) {
    assert.ok(DRIVER_IDS.includes(p.id));
    if (!p.stay && !p.deck) assert.ok(footing(world, p.x, p.z), `${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
    if (Math.hypot(p.x - 20, p.z + 5) < 7) assert.ok(['tomas', 'walter', 'ravi', 'marcus', 'kenji'].includes(p.id), `${p.id} at the garage`);
    for (const q of A.slice(i + 1)) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 0.8, 'one in another');
  }
  for (const L of marks) { const here = A.filter((p) => Math.hypot(p.x - L.x, p.z - L.z) < 14 && Math.abs(p.z - L.z) < 13).map((p) => p.id); assert.equal(new Set(here).size, here.length, `${L.type}: ${here}`); }
  assert.equal(footing(world, 0, 30), false, 'the road'); assert.equal(footing(world, 0, -50), false, 'the pond'); assert.equal(footing(world, 70, 0), false, 'the slope'); assert.equal(footing(world, 20, 0), false, 'the post');
  assert.equal(folkOf(world, marks, [[0, 9, 40]]).filter((p) => !p.stay && !p.deck).length < A.length, true, 'the bays kept clear');
});

test('they blink, look about and shift their weight', () => {
  const p = person(); let blinks = 0, shut = false, turns = 0, was = 0, lo = 1, hi = -1;
  for (let t = 0; t < 60; t += DT) { const o = p.update(DT, []); if (o.lid > 0.8 && !shut) { shut = true; blinks++; } if (o.lid < 0.2) shut = false; if (Math.abs(o.turn - was) > 0.3) { turns++; was = o.turn; } lo = Math.min(lo, o.sway); hi = Math.max(hi, o.sway); }
  assert.ok(blinks > 8 && blinks < 30, `${blinks} blinks`); assert.ok(turns > 6, `${turns} looks`); assert.ok(hi - lo > 1, 'the weight');
});

test('no building in the world stands in another', () => {
  // half its width and depth (m), and how far ahead of its middle the porch puts that
  const SIZE = { station: [5.5, 5.5, 1.4], garage: [3.7, 3.2, 0], cabin: [3.3, 2.8, 0], sawmill: [7.3, 4.8, 0], house: [4.4, 4.2, 1], chaistall: [2.3, 2.5, 0.8], busstop: [2.2, 1.2, 0], teafactory: [14, 8, 1], bungalow: [5.8, 5.6, 1.2], firetower: [2, 2, 0], mast: [1.2, 1.2, 0], logs: [3, 1.6, 0] };
  const box = (L) => { const [w, d, f] = SIZE[L.type], c = Math.cos(L.yaw || 0), s = Math.sin(L.yaw || 0); return { x: L.x + s * f, z: L.z + c * f, u: [c, -s], v: [s, c], w, d }; };
  const apart = (A, B) => [A.u, A.v, B.u, B.v].some(([ax, az]) => { const r = (K) => K.w * Math.abs(K.u[0] * ax + K.u[1] * az) + K.d * Math.abs(K.v[0] * ax + K.v[1] * az); return Math.abs((A.x - B.x) * ax + (A.z - B.z) * az) > r(A) + r(B); });
  let n = 0;
  for (const R of REGIONS) {
    const L = (R.map.landmarks || []).filter((l) => SIZE[l.type]); n += L.length;
    for (let i = 0; i < L.length; i++) for (let k = i + 1; k < L.length; k++) assert.ok(apart(box(L[i]), box(L[k])), `${R.id}: a ${L[i].type} at ${L[i].x}, ${L[i].z} in a ${L[k].type}`);
  }
  assert.ok(n > 200, `${n}`);
});
