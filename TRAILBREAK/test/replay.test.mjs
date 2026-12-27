// The replay's film and its cameras (game/Recorder.js, game/Director.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Recorder, RATE, SECONDS } from '../src/game/Recorder.js';
import { plan, aim, sees } from '../src/game/Director.js';

const model = {}, spec = {};
/** A car going round a wide circle at v m/s, its wheels turning. */
const car = (t, v = 15, r = 80, id = 'me') => { const a = v * t / r; return { id, model: id === 'me' ? model : id, spec, pos: { x: Math.sin(a) * r, y: 1, z: Math.cos(a) * r }, quat: { x: 0, y: Math.sin((a + Math.PI / 2) / 2), z: 0, w: Math.cos((a + Math.PI / 2) / 2) }, wh: [0, 1, 2, 3].map((i) => [-0.1 * i, t * v / 0.4, 0.1]), thr: 0.5, rpm: 2000 + t, lit: true, brake: t % 2 < 1, back: false, speed: v }; };

test('what was driven is there again, between the frames too, however the frames came', () => {
  const R = new Recorder(); let t = 0, n = 0; while (t < 20) { const dt = 0.009 + 0.02 * ((n++ * 7919 % 100) / 100); t += dt; R.tick(dt, () => [car(R.t)]); }
  assert.ok(Math.abs(R.count / 20 - RATE) < 1.5, `${R.count} frames in 20 s`); const s = {};
  for (let q = R.start; q < R.end; q += 0.037) { R.sample(0, q, s); const c = car(q); assert.ok(s.on && Math.hypot(s.pos[0] - c.pos.x, s.pos[2] - c.pos.z) < 0.03); assert.ok(Math.abs(s.quat[1] - c.quat.y) < 1e-3); assert.ok(Math.abs(s.wh[2][1] - q * 15 / 0.4) < 0.02); assert.ok(Math.abs(Math.hypot(s.vel[0], s.vel[2]) - 15) < 0.4, `${Math.hypot(...s.vel)}`); }
});

test('it holds two minutes, the oldest going first, and starts again with another truck', () => {
  const R = new Recorder(); for (let i = 0; i < (SECONDS + 40) * RATE; i++) R.tick(1 / RATE, () => [car(R.t)]);
  assert.ok(Math.abs(R.length - SECONDS) < 0.2 && R.start > 39); R.tick(1 / RATE, () => [{ ...car(R.t), model: {} }]); assert.equal(R.count, 1);
});

test('the others come and go; one put somewhere else is cut to, not slid', () => {
  const R = new Recorder(); for (let i = 0; i < 300; i++) R.tick(1 / RATE, () => [i < 200 ? car(R.t) : { ...car(R.t), pos: { x: 900, y: 1, z: 900 } }, ...(i > 60 && i < 120 ? [car(R.t, 10, 50, 'b')] : [])]);
  const at = (i) => R.start + i / RATE, s = {}; assert.equal(R.actors[1].id, 'b'); assert.equal(R.sample(1, at(30), s).on, false); assert.equal(R.sample(1, at(90), s).on, true); assert.equal(R.sample(1, at(150), s).on, false);
  assert.equal(R.cutsBetween(R.start, R.end).length, 1); R.sample(0, at(199.5), s); assert.ok(s.pos[0] < 100, `slid to ${s.pos[0]}`); assert.ok(Math.hypot(...s.vel) < 20);
});

test('a film of what passes has no player in it', () => { const R = new Recorder({ slots: 3, own: false }); for (let i = 0; i < 30; i++) R.tick(1 / RATE, () => [car(R.t, 10, 50, 'x')]); assert.equal(R.actors[0].id, 'x'); assert.ok(R.sample(0, R.end).on); });

// (a track through trees over rolling ground)
const hills = { height: (x, z) => 3 * Math.sin(x / 40) + 2 * Math.cos(z / 33), water: () => -100, treesNear: (x, z, r, out) => { for (const T of trees) if (Math.hypot(T.x - x, T.z - z) < r) out.push(T); return out; } };
const trees = []; for (let i = 0; i < 900; i++) { const x = (i * 7919 % 4000) / 10 - 200, z = (i * 104729 % 4000) / 10 - 200; if (Math.abs(Math.hypot(x, z) - 80) > 4) trees.push({ x, z, y: hills.height(x, z), r: 0.25 }); }
const path = (t) => { const c = car(t), p = c.pos; return { x: p.x, y: hills.height(p.x, p.z) + 0.9, z: p.z, yaw: 15 * t / 80 + Math.PI / 2, speed: 15 }; };

test('the cameras follow on one another without a gap, never the same twice, and see the car', () => {
  for (let seed = 1; seed < 8; seed++) {
    const S = plan(path, hills, { from: 2, to: 62, cuts: [30], seed }); assert.equal(S[0].t0, 2); assert.equal(S.at(-1).t1, 62); assert.ok(S.some((q) => q.t1 === 30), 'cut to where it was put'); assert.ok(new Set(S.map((q) => q.kind)).size >= 4, S.map((q) => q.kind).join());
    let seen = 0, n = 0; S.forEach((q, i) => {
      if (i) { assert.equal(q.t0, S[i - 1].t1); assert.notEqual(q.kind, S[i - 1].kind); } assert.ok(q.t1 - q.t0 > 1 && q.t1 - q.t0 < 9.1, `${q.kind} of ${q.t1 - q.t0} s`); if (q.kind === 'wheel') return;
      for (let t = q.t0; t < q.t1; t += 0.25) { const a = aim(q, t, path, hills), c = path(t); assert.ok(a.p[1] > hills.height(a.p[0], a.p[2]) + 0.3, `${q.kind} in the ground`); assert.ok(a.fov >= 7 && a.fov <= 64); assert.ok(Math.hypot(a.p[0] - c.x, a.p[2] - c.z) > 2.4, `${q.kind} run down`); seen += sees(hills, a.p, c) > 0.4; n++; }
    }); assert.ok(seen / n > 0.8, `seen ${seen / n}`);
  }
});

test('a car that stands is walked round, and the same seed is the same film', () => {
  const still = () => ({ x: 0, y: 1, z: 0, yaw: 0, speed: 0 }), S = plan(still, hills, { from: 0, to: 12, seed: 3 }); assert.ok(S.every((q) => q.kind === 'round')); assert.deepEqual(plan(path, hills, { from: 0, to: 30, seed: 5 }), plan(path, hills, { from: 0, to: 30, seed: 5 }));
});
