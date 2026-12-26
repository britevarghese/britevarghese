// What a strike and a scrape sound like (audio/Contacts.js), and what the physics tells the ear (physics/Vehicle.js Touch).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { strikeOf, scrapeOf, Contacts } from '../src/audio/Contacts.js';
import { Vehicle, PHYS_DT } from '../src/physics/Vehicle.js';
import { truckSpec, TRUCK_IDS } from '../src/physics/trucks.js';
import { SURFACES, SURFACE } from '../src/physics/Surfaces.js';

const map = JSON.parse(readFileSync(new URL('../public/assets/audio/hits.json', import.meta.url), 'utf8'));
const loud = (kind, v, ...a) => strikeOf(kind, v, ...a).reduce((n, s) => n + s[1], 0), names = (kind, v, ...a) => strikeOf(kind, v, ...a).map((s) => s[0]);

test('every strike has its recordings, inside the file', () => {
  const size = (statSync(new URL('../public/assets/audio/hits.wav', import.meta.url)).size - 44) / 2 / 32000;
  for (const [k, L] of Object.entries(map.hits)) for (const [at, len] of L) assert.ok(at >= 0 && len > 0.1 && at + len <= size + 0.01, `${k} ${at} ${len}`);
  for (const k of ['stone', 'sheet', 'steel', 'gravel']) assert.ok(map.loops[k][1] > 2, `${k}: a loop long enough not to be heard going round`);
  for (const kind of [...SURFACES.map((s) => s.name), 'wood', 'stone', 'post', 'car', 'stop', 'tyre', 'beast']) for (const v of [0.5, 2, 5, 9, 15]) for (const low of [0, 1, 2]) {
    const S = strikeOf(kind, v, low, true); assert.ok(S.length, `${kind} at ${v} m/s makes a sound`); for (const [n, g] of S) { assert.ok(map.hits[n], n); assert.ok(g >= 0 && g <= 1); }
  }
});

test('harder is more: a touch knocks, a crash crushes; earth thumps and mud hardly', () => {
  assert.ok(!names('wood', 1).includes('crunch') && names('wood', 5).includes('crunch') && names('wood', 11).includes('crash'));
  assert.ok(names('rock', 2, 1).includes('clank') && !names('rock', 2, 0).includes('clank'), 'a clank is the underside\'s');
  assert.ok(!names('mud', 9).some((n) => ['clank', 'crunch', 'crash', 'dent'].includes(n)), 'no metal in the mud');
  assert.ok(loud('car', 9) > loud('car', 4) && loud('car', 4) > loud('car', 1) && loud('stone', 6) > loud('dirt', 6) && loud('dirt', 6) > loud('mud', 6));
  assert.deepEqual(scrapeOf('wood', 0, 0), { sheet: 0, stone: 0 }); assert.ok(scrapeOf('rock', 0, 1).stone > 0.5 && !scrapeOf('mud', 1, 1).stone && scrapeOf('car', 0, 1).steel);
});

/** Drive a truck over a ground, and what it struck and rubbed on the way. */
function go(id, ground, secs, set = () => {}, ctl = {}) {
  const v = new Vehicle(truckSpec(id)); v.place(ground, 0, 0, 0); for (let i = 0; i < 240; i++) v.step({ throttle: 0, brake: 1, steer: 0, handbrake: 1 }, ground); v.touch.clear(); set(v);
  const hits = [], rubs = {}; for (let i = 0; i < secs / PHYS_DT; i++) { v.step({ throttle: 0, brake: 0, steer: 0, handbrake: 0, ...ctl }, ground); if (i % 8 === 7) { hits.push(...v.touch.hits); for (const r of v.touch.rubs.values()) if (r.J > 0) { const q = rubs[r.kind] ||= { J: 0, W: 0 }; q.J += r.J; q.W += r.W; } v.touch.clear(); } }
  return { v, hits, rubs };
}
const flat = (s, trees) => ({ height: () => 0, surfaceAt: () => SURFACES[SURFACE[s]], ...(trees ? { treesNear: (x, z, r, o) => { o.length = 0; for (const t of trees) if (Math.hypot(t.x - x, t.z - z) < r) o.push(t); return o; } } : {}) });

test('standing and driving on the level, no car strikes or scrapes anything', () => {
  for (const id of TRUCK_IDS) { const { hits, rubs } = go(id, flat('ROAD'), 1.2, () => {}, { throttle: 0.6 }); assert.equal(hits.filter((h) => h.kind !== 'stop').length, 0, `${id}: ${JSON.stringify(hits[0])}`); assert.ok(!Object.keys(rubs).some((k) => k !== 'stop'), `${id} ${Object.keys(rubs)}`); }
});

test('into a tree: one strike on wood, as fast as it came; along a wall: it scrapes, as fast as it goes', () => {
  const tree = { x: 0.2, y: 0, z: 9, r: 0.3, cap: Infinity, top: Infinity, tree: true, i: 5, u: -1 }, a = go('thar', flat('DIRT', [tree]), 1.2, (v) => { v.vel.z = 9; });
  const wood = a.hits.filter((h) => h.kind === 'wood'); assert.ok(wood.length >= 1 && wood.length < 6, `${wood.length} strikes`); assert.ok(wood[0].v > 5.5 && wood[0].v < 9.5, `at ${wood[0].v.toFixed(1)} m/s`); assert.ok(wood[0].z > 1, 'on its nose');
  const wall = Array.from({ length: 60 }, (_, i) => ({ x: 1.2, y: 0, z: 2 + i * 0.4, r: 0.35, cap: Infinity, top: Infinity, tree: false, i, u: -1 })), b = go('thar', flat('ROAD', wall), 1.5, (v) => { v.vel.z = 10; v.vel.x = 0.6; });
  assert.ok(b.rubs.stone, 'it rubs along it'); const s = b.rubs.stone.W / b.rubs.stone.J; assert.ok(s > 2 && s < 11, `sliding at ${s.toFixed(1)} m/s`);
});

test('the ear: a hard blow plays loud and a jolt after it is lost under it; the mud makes no scrape of metal; nothing before the recordings are in', () => {
  const node = () => { const n = { gain: { value: 0, setTargetAtTime(v) { this.value = v; } }, frequency: { value: 0, setTargetAtTime(v) { this.value = v; } }, Q: {}, pan: { value: 0, setTargetAtTime(v) { this.value = v; } }, playbackRate: { value: 1, setTargetAtTime(v) { this.value = v; } }, connect: (d) => d, disconnect() {}, start() { ctx.started.push(n); } }; return n; };
  const ctx = { currentTime: 1, started: [], createBufferSource: node, createBiquadFilter: node, createGain: node, createStereoPanner: node }, C = new Contacts(ctx, {});
  assert.equal(C.strike('car', 9), false); C.buf = {}; for (const [k, l] of Object.entries(map.loops)) C.loops[k] = C.loop(...l); C.roll = C.loop(...map.loops.gravel); C.map = map; ctx.started.length = 0;
  C.strike('car', 10); const n = ctx.started.length; assert.ok(n >= 3, `${n} recordings`); assert.ok(C.blow > 0.9); C.strike('stone', 2); assert.equal(ctx.started.length, n + strikeOf('stone', 2).length); C.strike('car', 2); assert.equal(ctx.started.length, n + strikeOf('stone', 2).length, 'lost under the first');
  const v = { touch: { hits: [], rubs: new Map([['rock', { kind: 'rock', low: 0, J: 9000 / 60, W: 9000 / 60 * 5, x: 1 }]]), clear() { for (const r of this.rubs.values()) r.J = r.W = 0; } }, mass: 2000, speed: 6, spec: { hull: [{ h: [1, 1, 2] }] } };
  C.frame(1 / 60, v, () => 0.3); assert.ok(C.loops.stone.is > 0.2 && C.loops.sheet.is > 0.1); C.frame(1 / 60, v, () => 0); assert.equal(C.loops.stone.is, 0, 'over when it lets go');
  v.touch.rubs = new Map([['mud', { kind: 'mud', low: 1, J: 200, W: 800, x: 0 }]]); C.frame(1 / 60, v, () => 0); assert.equal(C.loops.stone.is, 0); assert.ok(C.loops.gravel.is < 0.25);
});
