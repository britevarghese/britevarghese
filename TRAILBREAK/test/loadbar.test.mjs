// The loading screen's percentage (ui/LoadBar.js): it goes one way, keeps going, says 100 only at the end, and learns how long this computer takes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LoadBar, STAGES } from '../src/ui/LoadBar.js';

const box = (was = {}) => ({ was, getItem(k) { return this.was[k] ?? null; }, setItem(k, v) { this.was[k] = v; } });
/** A load played through: takes: seconds a stage; counts: which say how far they are. Gives [t, percent] at every picture. */
function play(store, takes, { counts = [], as = 'coast/low', hang = 0 } = {}) {
  let t = 0; const said = [], line = [], bar = new LoadBar((n) => said.push(n), { as, now: () => t, store });
  for (const [k] of STAGES) {
    const T = takes[k] ?? 0; bar.stage(k, counts.includes(k) ? 0 : undefined);
    for (let s = 0; s < T;) { const d = hang && s === 0 ? Math.min(T, hang) : 1 / 30; s += d; t += d; if (counts.includes(k)) bar.stage(k, Math.min(1, s / T)); bar.tick(d); line.push([t, bar.said]); }
  }
  bar.done(); return { said, line, all: t };
}
const usual = Object.fromEntries(STAGES);

test('it goes from 0 to 100 one way, 100 at the very end and not before, in small steps', () => {
  const { said, line } = play(box(), usual, { counts: ['read', 'paint', 'warm'] });
  assert.ok(said.every((n, i) => Number.isInteger(n) && (!i || n > said[i - 1])), 'only up'); assert.equal(said.at(-1), 100);
  assert.ok(line.every(([, n]) => n < 100)); assert.ok(Math.max(...said.slice(1, -1).map((n, i) => n - said[i])) <= 6, `no jumps: ${said}`);
});

test('a stage many times as long as it should be: still going up, never past its share', () => {
  const { line } = play(box(), { ...usual, trees: 60 }); const t0 = STAGES.slice(0, 4).reduce((a, [, s]) => a + s, 0);
  const at = (t) => line.findLast(([x]) => x <= t0 + t)[1]; assert.ok(at(10) > at(2) && at(20) > at(10), `${at(2)} ${at(10)} ${at(20)}`);
  const share = STAGES.slice(0, 5).reduce((a, [, s]) => a + s, 0); assert.ok(at(59) < 100 * share / STAGES.reduce((a, [, s]) => a + s, 0) + 1);
});

test('a stage that counts, and is long at one of the things it counts: not still meanwhile, and no further than it could be', () => {
  let t = 0; const bar = new LoadBar(() => {}, { now: () => t, store: box() }); bar.stage('first', 0.5); const from = (bar.of * 100);
  let was = -1; for (let i = 0; i < 12; i++) { t += 1; assert.ok(bar.of > was, `still at ${i + 1} s`); was = bar.of; } assert.ok(was * 100 > from + 3);
  bar.stage('first', 0.99); assert.ok(bar.of >= was); bar.stage('last'); assert.ok(bar.of < 1);
});

test('it learns this computer: once it has loaded here, half way in the time is about half way in the number', () => {
  // (a slow card: its pictures of the trees and its first draws take most of the time)
  const slow = { read: 2, lay: 1, build: 2, paint: 3, trees: 25, plant: 1, shaders: 2, engine: 1, ground: 1, traffic: 0, warm: 3, garage: 0, first: 30, last: 2 }, store = box();
  const off = ({ line, all }) => Math.max(...line.map(([t, n]) => Math.abs(n - 100 * t / all)));
  const before = off(play(store, slow)), after = off(play(store, slow)); assert.ok(after < 8 && after < before / 2, `${before.toFixed(0)} off, then ${after.toFixed(0)}`);
  // (another map takes the last one's times as its own to begin with)
  assert.ok(off(play(store, slow, { as: 'deccan/low' })) < 8);
  // (what is kept stays small, however many maps)
  for (let i = 0; i < 40; i++) play(store, usual, { as: `m${i}/low` }); assert.ok(Object.keys(JSON.parse(Object.values(store.was)[0])).length <= 13);
});

test('no storage, or something else in it, or a stage with nothing to count (0 of 0): it works all the same', () => {
  let t = 0; const bar = new LoadBar(() => {}, { now: () => t, store: box() }); bar.stage('shaders', 0 / 0); t = 1; bar.tick(1); assert.ok(bar.shown > 0 && bar.shown < 1);
  for (const store of [box({ 'trailbreak.loadTimes': '{"*":{"first":"x","read":null},"coast/low":7}' }), null, { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); } }, box({ 'trailbreak.loadTimes': '[broken' })]) assert.equal(play(store, usual).said.at(-1), 100);
});

test('the page has the number, and every stage the game names is one the bar knows, in its order', () => {
  const page = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8'), M = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), V = readFileSync(new URL('../src/render/WorldView.js', import.meta.url), 'utf8');
  for (const id of ['load-pct', 'load-bar', 'load-gauge', 'load-label']) assert.ok(page.includes(`id="${id}"`), id);
  const names = STAGES.map(([k]) => k), used = [...[...M.matchAll(/setLoad\('(\w+)'/g)].map((m) => m[1]), ...[...V.matchAll(/onStage\('(\w+)'/g)].map((m) => m[1])];
  assert.ok(used.length > 12); for (const k of used) assert.ok(names.includes(k), k);
  const order = (s, re) => [...s.matchAll(re)].map((m) => names.indexOf(m[1])), v = order(V, /onStage\('(\w+)'/g); assert.ok(v.every((k, i) => !i || k >= v[i - 1]), 'in order');
});
