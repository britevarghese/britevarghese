// How the driver's body answers the truck (render/Posture.js): the way a person's does, smoothly, and a hand off the
// wheel only when nothing needs both (render/Hands.js ask).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Posture, EASY } from '../src/render/Posture.js';
import { Hands, REST } from '../src/render/Hands.js';

const DT = 1 / 60;
const run = (p, seconds, m, each) => { let o; for (let k = 0; k < seconds * 60; k++) { o = p.update(DT, typeof m === 'function' ? m(k * DT) : m); each?.(o); } return o; };

test('thrown outward in a bend, forward under the brakes, back on the throttle; the head kept level and the eyes into the bend', () => {
  const left = run(new Posture(), 2, { speed: 12, ax: 6, yaw: 0.5 });
  assert.ok(left.lean < -0.05, `leans to his right in a bend to the left: ${left.lean.toFixed(3)}`);
  assert.ok(left.tilt > 0.03 && left.turn > 0.2, 'the head over against it, turned into the bend');
  const right = run(new Posture(), 2, { speed: 12, ax: -6, yaw: -0.5 });
  assert.ok(right.lean > 0.05 && right.turn < -0.2);
  assert.ok(run(new Posture(), 1.5, { speed: 12, az: -8, brake: 1 }).nod > 0.07);
  assert.ok(run(new Posture(), 1.5, { speed: 12, az: 5, gas: 1 }).nod < -0.03);
});

test('backing up he looks over the shoulder by the middle of the car, whichever side he sits', () => {
  assert.ok(run(new Posture(1), 2, { speed: -2 }).turn < -0.9);
  assert.ok(run(new Posture(-1), 2, { speed: -2 }).turn > 0.9);
});

test('nothing jumps, however the truck does; and he never sits quite still', () => {
  const p = new Posture(); let last = null, most = 0;
  run(p, 20, (t) => ({ speed: 6, ax: 9 * Math.sin(t * 9), ay: 14 * Math.sin(t * 17), az: 7 * Math.sin(t * 5), yaw: Math.sin(t * 3), roll: 0.3 * Math.sin(t * 2), pitch: 0.3 * Math.sin(t) }), (o) => {
    for (const k of ['lean', 'nod', 'twist', 'turn', 'look', 'tilt']) { assert.ok(Math.abs(o[k]) < 1.3, k); if (last) most = Math.max(most, Math.abs(o[k] - last[k]) / DT); }
    last = { ...o };
  });
  assert.ok(most < 5, `at most ${most.toFixed(1)} rad/s`);
  const q = new Posture(); let lo = 1, hi = -1;
  run(q, 12, { speed: 0 }, (o) => { lo = Math.min(lo, o.turn); hi = Math.max(hi, o.turn); });
  assert.ok(hi - lo > 0.01 && hi - lo < 0.15, `parked, his head wanders ${(hi - lo).toFixed(3)} rad`);
});

test('on a long straight he glances at a mirror or the dials, and back to the road', () => {
  const p = new Posture(); let away = 0, n = 0;
  run(p, 60, { speed: 15 }, (o) => { n++; if (Math.abs(o.turn) > 0.2 || o.look > 0.2) away++; });
  assert.ok(away / n > 0.02 && away / n < 0.25, `eyes off the road ${(away / n * 100).toFixed(0)}% of the time`);
});

test('a hand rests on an easy straight, goes to the lever for a gear, and is back on the wheel for a bend', () => {
  const p = new Posture(), h = new Hands(); let k = 0, wheel = 0;
  const step = (m) => { h.update(wheel, DT); const o = p.update(DT, { ...m, steer: wheel }); k = h.ask(o.rest ? 1 : null, DT); };
  for (let i = 0; i < 60 * (EASY - 1); i++) step({ speed: 15, gear: 4 });
  assert.equal(k, 0, 'both hands on it at first');
  for (let i = 0; i < 60 * 2; i++) step({ speed: 15, gear: 4 });
  assert.equal(k, 1, 'resting');
  for (let i = 0; i < 40; i++) { wheel += 2.5 * DT; step({ speed: 12, yaw: 0.4, ax: 5, gear: 4 }); }
  assert.equal(k, 0, 'back on the wheel'); assert.equal(h.off, null);
  assert.ok(h.hands.some((q) => q.on), 'one hand on the wheel always');
  wheel = 0; const s = new Hands(), q = new Posture(); let most = 0;
  for (let i = 0; i < 90; i++) { s.update(0, DT); most = Math.max(most, s.ask(q.update(DT, { speed: 9, yaw: 0.2, ax: 2, gear: i < 20 ? 2 : 3 }).rest ? 1 : null, DT)); }
  assert.ok(most > 0.95, 'to the lever and back for a change of gear'); assert.equal(s.off, null);
  assert.ok(Math.abs(s.hands[1].at - REST[1]) < 0.01);
});
