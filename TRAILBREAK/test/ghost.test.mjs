// The ghost of your best run (game/Ghost.js): taped, kept small, played back where it was.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Tape, Ghosts, pack, unpack, at, gap, gapText, HZ } from '../src/game/Ghost.js';

const store = (room = Infinity) => { const m = new Map(); return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { if (v.length > room) throw new Error('QuotaExceededError'); m.set(k, v); } }; };
const drive = (t) => { const a = t * 0.3; return [{ x: 4200 + Math.sin(a) * 90, y: 140 + Math.sin(t), z: -3100 + Math.cos(a) * 90 }, { x: 0.05, y: Math.sin(a / 2) * 0.998, z: 0, w: Math.cos(a / 2) * 0.998 }]; };
const tape = (secs, fps = 47) => { const T = new Tape(); for (let t = 0; t <= secs; t += 1 / fps) T.add(t, ...drive(t)); return T; };

test('a run comes back within a hand of where it was, at any time, whichever way round it faced', () => {
  const T = tape(60), k = pack(T.P), F = unpack(k), s = {}; assert.ok(k.d.length < 60 * HZ * 17, `${k.d.length} characters a minute`);
  for (let t = 0; t < 59.5; t += 0.033) { at(F, t, s); const [p, q] = drive(t); assert.ok(Math.hypot(s.pos[0] - p.x, s.pos[1] - p.y, s.pos[2] - p.z) < 0.75, `${t}: ${s.pos}`); const l = Math.hypot(q.x, q.y, q.z, q.w), d = Math.abs(s.quat[0] * q.x + s.quat[1] * q.y + s.quat[2] * q.z + s.quat[3] * q.w) / l; assert.ok(d > 0.999, `${t}: turned ${d}`); }
  at(F, 500, s); assert.ok(s.on && Math.abs(s.pos[0] - drive(60)[0].x) < 1); at(F, -1, s); assert.equal(s.on, false);
});

test('put back at a checkpoint half a kilometre off, it goes there and on', () => { const P = [[0, 0, 0, 0, 0, 0, 1], [1, 0, 0, 0, 0, 0, 1], [900, 0, 500, 0, 0, 0, 1], [901, 0, 500, 0, 0, 0, 1], [902, 0, 500, 0, 0, 0, 1], [903, 0, 500, 0, 0, 0, 1]], F = unpack(pack(P)); assert.ok(Math.abs(F[5 * 7] - 903) < 0.01 && Math.abs(F[5 * 7 + 2] - 500) < 0.01); });

test('only the quickest is kept, and it is there the next day', () => {
  const S = store(), G = new Ghosts(S); assert.ok(G.keep('ridge', { time: 61.2, truck: 'thar', cfg: 'a1', splits: [20, 40, 61.2], tape: tape(60) })); assert.ok(!G.keep('ridge', { time: 62, truck: 'thar', cfg: '', splits: [1], tape: tape(20) }));
  const H = new Ghosts(S), b = H.best('ridge'); assert.equal(b.time, 61.2); assert.equal(b.truck, 'thar'); assert.ok(Math.abs(gap(b, 1, 39.5) + 0.5) < 1e-9); assert.equal(gap(b, 7, 3), null); assert.equal(gapText(-0.5), '−0.50 s'); assert.equal(gapText(12.34), '+12.3 s'); assert.equal(H.best('none'), null);
});

test('it makes room: the oldest go when the browser has no more, never the one just driven', () => {
  const S = store(60000), G = new Ghosts(S); for (let i = 0; i < 12; i++) { G.all && (Date.now = ((n) => () => n)(1e12 + i * 1000)); G.keep(`r${i}`, { time: 60, truck: 't', cfg: '', splits: [], tape: tape(60) }); }
  const K = Object.keys(new Ghosts(S).all); assert.ok(K.includes('r11') && K.length >= 2 && K.length < 9, K.join()); assert.doesNotThrow(() => new Ghosts({ getItem: () => '{broken', setItem() {} }));
});
