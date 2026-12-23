// The frame rate's readout (ui/PerfMeter.js): frames a second over the last second, the longest wait and the late
// frames over the last ten.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FrameStats, FrameReport } from '../src/ui/PerfMeter.js';

test('a steady 60 frames a second: 60 fps, 16.7 ms, nothing late', () => {
  const s = new FrameStats();
  for (let i = 0; i < 300; i++) s.add(1000 / 60);
  const r = s.read();
  assert.ok(Math.abs(r.fps - 60) < 0.5, `${r.fps}`);
  assert.ok(Math.abs(r.ms - 16.67) < 0.1);
  assert.ok(r.worst < 17 && r.late === 0);
});

test('a stutter at a full frame rate: the long wait shows for ten seconds, then is forgotten', () => {
  const s = new FrameStats();
  for (let i = 0; i < 120; i++) s.add(1000 / 60);
  s.add(240);                                                   // (a quarter of a second without a frame)
  for (let i = 0; i < 120; i++) s.add(1000 / 60);
  let r = s.read();
  assert.ok(Math.abs(r.fps - 60) < 0.5, 'the frame rate itself is back at 60');
  assert.equal(Math.round(r.worst), 240);
  assert.equal(r.late, 1);
  for (let i = 0; i < 620; i++) s.add(1000 / 60);               // (ten seconds and a bit on)
  r = s.read();
  assert.ok(r.worst < 17 && r.late === 0, 'forgotten');
  assert.ok(s.gaps.length <= 2 * 620, 'only ten seconds kept');
});

test('a slow machine: 25 frames a second, every frame a 40 ms wait, none of them a stutter', () => {
  const s = new FrameStats();
  for (let i = 0; i < 100; i++) s.add(40);
  const r = s.read();
  assert.ok(Math.abs(r.fps - 25) < 0.5);
  assert.equal(r.late, 0);
  assert.equal(Math.round(r.worst), 40);
});

test('the report: the frames, each part of one, the card\'s own time when it tells it; a pause is not a wait', () => {
  // (a card that answers two frames after it is asked)
  let now = 0, asked = null; const calls = [], gl = {
    QUERY_RESULT_AVAILABLE: 1, QUERY_RESULT: 2, getExtension: () => ({ TIME_ELAPSED_EXT: 5, GPU_DISJOINT_EXT: 6 }), getParameter: () => false, createQuery: () => ({}),
    beginQuery: () => { assert.equal(asked, null, 'one at a time'); asked = now; calls.push('ask'); }, endQuery: () => {}, deleteQuery: () => { asked = null; }, getQueryParameter: (q, k) => (k === 1 ? now - asked > 30 : 7.5e6),
  };
  const r = new FrameReport(gl); for (let i = 0; i < 200; i++) { now += 1000 / 60; r.frame(now); r.part('your truck', 1.5); r.gpuStart(); r.gpuEnd(); }
  r.pause(); now += 9000; r.frame(now);
  const t = r.text([['card', 'A card'], ['nothing', '']]); assert.ok(calls.length > 5); assert.match(t, /60 a second/); assert.match(t, /longest wait 17 ms, 0 late/); assert.match(t, /card: A card/); assert.match(t, /time, graphics card: 7\.50 ms/); assert.match(t, /time, your truck: 1\.50 ms/); assert.ok(!t.includes('nothing'));
  // (a browser that does not say: no such line)
  const q = new FrameReport({ getExtension: () => null }); q.frame(1); q.gpuStart(); q.gpuEnd(); assert.ok(!q.text([]).includes('graphics card'));
});
