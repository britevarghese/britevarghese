// The car's radio (game/Radio.js, audio/instruments.js): its songs, worked out by rule, and its instruments, in tune.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STATIONS, SLOT, GAP, song, bar, chord, onAir, stepOf } from '../src/game/Radio.js';
import { INSTRUMENTS, BANDS, make, answer } from '../src/audio/instruments.js';

test('a song is the same for everybody, fits its time on the air, and is not the one before', () => {
  for (const { id } of STATIONS) { const names = new Set(); for (let n = 0; n < 40; n++) { const S = song(id, n); names.add(S.title); assert.equal(S.bars, S.form.length * 8); assert.ok(S.bars * S.long <= SLOT - GAP && S.bars * S.long > SLOT * 0.8, `${id} ${n}: ${S.bars * S.long} s`); assert.equal(S.form.at(-1), 'o'); } assert.ok(names.size > 24, `${id}: ${names.size} names`);
    const a = JSON.stringify(bar(song(id, 7), 21)); for (let n = 50; n < 70; n++) song(id, n); assert.equal(JSON.stringify(bar(song(id, 7), 21)), a); }
  assert.equal(stepOf([0, 2, 4, 5, 7, 9, 11], -1), -1); assert.equal(stepOf([0, 2, 4, 5, 7, 9, 11], 9), 16);
});

test('what is on goes by the clock, bar after bar', () => {
  const now = 1798700000; for (const { id } of STATIONS) { let was = null; for (let t = 0; t < 400; t += 0.37) { const A = onAir(id, now + t); assert.ok(A.t >= 0 && A.t < A.song.long); assert.ok(Math.abs(A.from + A.bar * A.song.long + A.t - now - t) < 1e-6); if (was && was.song.n === A.song.n) assert.ok(A.bar - was.bar <= 1 && A.bar >= was.bar); was = A; } }
});

test('every note is in the song\'s key or its chord, on an instrument the station has, within what it can play, in its bar', () => {
  const FREE = new Set(['tom']); for (const { id } of STATIONS) for (const n of [3, 11, 42]) { const S = song(id, n), key = new Set(S.scale.map((s) => (S.key + s) % 12)); let notes = 0, out = 0; for (let k = 0; k < S.bars; k++) { const E = bar(S, k); assert.ok(E.length, `${id} bar ${k} is empty`); for (const e of E) {
    assert.ok(BANDS[id][e.on] > 0, `${id} has no ${e.on}`); assert.ok(e.t >= 0 && e.t < S.long + 0.05 && e.v > 0 && e.v <= 1 && e.len > 0 && Math.abs(e.pan) <= 1, JSON.stringify(e)); const at = INSTRUMENTS[e.on].notes; if (!at || FREE.has(e.on)) continue; assert.ok(e.n >= at[0] - 4 && e.n <= at.at(-1) + 5, `${id} ${e.on} at ${e.n}`); notes++; if (!key.has(((e.n % 12) + 12) % 12)) out++; } }
    // (a bass's step on the way to its next note, a plain fifth: now and then outside the key, no more)
    assert.ok(out / notes < 0.04, `${id} ${n}: ${out} of ${notes} outside the key`); assert.deepEqual(bar(S, S.bars), []); const C = chord(S, 0, S.key + 19); assert.ok(C.every((q, i) => !i || q > C[i - 1]) && C.at(-1) - C[0] < 13); }
});

test('its strings, its electric piano and its flute are in tune; no instrument is silent, broken or clicks as it ends', () => {
  const R = 32000, hz = (n) => 440 * 2 ** ((n - 69) / 12), off = (d, f, s) => { const W = Math.floor(R * 0.12), H = Math.floor((R / f) * Math.max(1, Math.round(0.012 * f))), ph = (s) => { let a = 0, b = 0; for (let i = 0; i < W; i++) { const x = d[s + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / W)), w = (2 * Math.PI * f * (s + i)) / R; a += x * Math.cos(w); b -= x * Math.sin(w); } return Math.atan2(b, a); }; let D = ph(s + H) - ph(s); D -= 2 * Math.PI * Math.round(D / (2 * Math.PI)); return 1200 * Math.log2(1 + D / ((2 * Math.PI * H) / R) / f); };
  for (const name of Object.keys(INSTRUMENTS)) { const L = make(name, R); for (const { n, d } of L) { let m = 0, e = 0; for (const x of d) { assert.ok(Number.isFinite(x), name); m = Math.max(m, Math.abs(x)); e += x * x; } assert.ok(m > 0.5 && m < 1, `${name} ${m}`); assert.ok(e / d.length > 1e-6, name); assert.ok(Math.abs(d.at(-1)) < 0.02, `${name} ends at ${d.at(-1)}`); if (['double', 'guitar', 'keys', 'flute'].includes(name)) assert.ok(Math.abs(off(d, hz(n), Math.floor(R * 0.08))) < 4, `${name} ${n} is ${off(d, hz(n), Math.floor(R * 0.08)).toFixed(1)} cents off`); } }
  for (const d of answer(48000)) assert.ok(d.every(Number.isFinite) && Math.abs(d.at(-1)) < 0.001);
});
