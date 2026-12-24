// The animals (src/game/wild): their bodies move as bodies do, their minds come to what they were taught, and what they
// decide they do.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Rig, REST } from '../src/game/wild/Body.js';
import { WildMind, saidOf, thoughtLine, WILD_FILE } from '../src/game/wild/WildMind.js';
import { Wild, KIND } from '../src/game/wild/Wild.js';
import { KAADU } from '../src/world/maps/kaadu.js';

const at = (p) => new URL(`../${p}`, import.meta.url), info = (k) => JSON.parse(fs.readFileSync(at(`public/assets/wild/${k}.json`), 'utf8')), KINDS = Object.keys(KIND);
const buf = (p) => { const b = fs.readFileSync(at(p)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const mind = new WildMind(buf('public/assets/mind/wild.bin'));
const apply = (M, b, [x, y, z]) => [0, 1, 2].map((r) => M[b * 12 + r * 4] * x + M[b * 12 + r * 4 + 1] * y + M[b * 12 + r * 4 + 2] * z + M[b * 12 + r * 4 + 3]);

test('every kind has its body, its size and somewhere to live', () => {
  for (const k of KINDS) { const I = info(k); assert.equal(I.levels.length, 3, k); assert.ok(I.levels[0].indices > I.levels[1].indices && I.levels[1].indices > I.levels[2].indices, k); assert.ok(Math.abs(I.high - KIND[k].high) < 0.02, `${k} ${I.high}`); assert.ok(I.joints.head && I.joints.hips && I.joints.BL3, k); }
  for (const h of KAADU.wild.herds) assert.ok(KIND[h.kind], h.kind);
});

test('a foot on the ground stays where it was put while the body goes over it: walking, trotting and galloping', () => {
  for (const k of ['elephant', 'tiger', 'chital', 'gaur', 'langur']) for (const v of [0.8, 2.6, k === 'elephant' ? 5 : 9]) {
    const R = new Rig(info(k), { walks: k === 'elephant' }), M = new Float32Array(384), g = { ...R.gait(v), off: [...R.gait(v).off] }, slip = [], dt = 0.004 * g.stride / v; let down = 0;
    for (const [i, L] of R.legs.entries()) { let last = null; for (let t = 0; t < 1.5 * g.stride / v; t += dt) { const c = (t * v / g.stride) % 1; R.pose({ ...REST, speed: v, cycle: c }, M); const p = (c + 1 - (g.off[i] % 1)) % 1, f = apply(M, L.b + 2, L.f), z = f[2] + v * t; if (p > 0.06 * g.duty && p < 0.94 * g.duty) { down++; if (last !== null) slip.push(Math.abs(z - last) / (v * dt)); last = z; assert.ok(f[1] > -0.05 * R.hip && f[1] < 0.12 * R.hip, `${k} at ${v}: foot ${f[1].toFixed(3)} m up while it bears`); } else last = null; } }
    slip.sort((a, b) => a - b); assert.ok(down > 20 && slip[Math.floor(slip.length * 0.9)] < 0.12, `${k} at ${v} m/s slides ${(100 * slip[Math.floor(slip.length * 0.9)]).toFixed(0)}% of its way`);
  }
});

test('an elephant never leaves the ground, a chital does; a big one takes longer strides', () => {
  const E = new Rig(info('elephant'), { walks: true }), C = new Rig(info('chital')); assert.ok(E.gait(6).duty > 0.5 && C.gait(10).duty < 0.4); assert.ok(E.gait(2).stride > C.gait(2).stride);
});

test('grazing brings the mouth to the grass, without the feet leaving it', () => {
  for (const k of ['chital', 'sambar', 'gaur', 'boar', 'fowl', 'peafowl', 'tiger']) { const R = new Rig(info(k)), M = new Float32Array(384); R.pose({ ...REST, graze: 1 }, M); const y = apply(M, 5, R.mouth)[1]; assert.ok(Math.abs(y) < 0.13 * R.high, `${k}: mouth ${y.toFixed(2)} m up`); }
});

test('the mind in the game comes to the sums it was taught to', () => {
  const C = JSON.parse(fs.readFileSync(at('tools/mind/wildcheck.json'), 'utf8')); let x; C.prompt.forEach((w, i) => { x = mind.step(mind.index.get(w), i); });
  const odds = mind.next(x, mind.acts); for (const [w, o] of Object.entries(C.odds)) assert.ok(Math.abs(odds[mind.index.get(w)] - o) < 0.02, `${w} ${odds[mind.index.get(w)].toFixed(3)} for ${o}`);
  assert.match(WILD_FILE, /wild\.bin\?v=[0-9a-f]{10}$/);
});

const M0 = { me: 'elephant', role: 'mother', hunger: 1, thirst: 1, tired: 0, time: 'morning', sky: 'clear', place: 'track', herd: 'together', kin: 'youngnear', sense: 'quiet', last: 'browse' };
const share = (over, acts, n = 60) => { let k = 0, s = 7; const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; for (let i = 0; i < n; i++) if (acts.includes(mind.consider({ ...M0, ...over }, { rand }).act)) k++; return k / n; };
test('they think as such animals would: wait for a moving truck and cross before a still one, guard a calf, drink when dry', () => {
  assert.ok(share({ sense: 'trucknear' }, ['wait', 'watch', 'warn', 'guard']) > 0.8); assert.ok(share({ sense: 'trucknear' }, ['cross']) < 0.1);
  assert.ok(share({ sense: 'truckstopped' }, ['cross']) > 0.18); assert.ok(share({ sense: 'horn' }, ['warn', 'charge', 'guard']) > 0.6);
  assert.ok(share({ place: 'water', thirst: 2 }, ['drink', 'bathe']) > 0.5); assert.ok(share({ kin: 'younglost' }, ['search', 'call']) > 0.85);
  assert.ok(share({ me: 'chital', sense: 'hunternear' }, ['flee', 'alarm']) > 0.85); assert.ok(share({ me: 'tiger', role: 'male', sense: 'preynear', hunger: 2, herd: 'alone', kin: 'noyoung' }, ['stalk', 'chase']) > 0.45);
  assert.ok(share({ me: 'chital', role: 'young', kin: 'noyoung' }, ['stalk', 'charge', 'lead']) === 0);
});

test('and every thought is said in words that end', () => {
  let s = 3; const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }, all = new Set();
  for (let i = 0; i < 40; i++) { const r = mind.consider({ ...M0, me: KINDS[i % KINDS.length], role: i % 3 ? 'female' : 'young', kin: 'noyoung' }, { rand }), t = thoughtLine(r.words); all.add(t); assert.ok(r.words.length >= 2 && r.words.length < 26, t); assert.match(t, /^[A-Z0-9].*[.!?]$/, t); }
  assert.ok(all.size > 28, `${all.size} different of 40`); assert.equal(saidOf(M0).length, 14);
});

/** A meadow with a track down the middle of it, water one side. */
const meadow = (herds) => ({ world: { half: 200, terrain: () => 0, height: () => 0, water: (x, z) => (Math.hypot(x - 60, z) < 14 ? 0.4 : -1e9), trees: { count: 0, x: [], z: [], r: [], h: [], type: [] }, trails: [{ name: 'Road', points: Array.from({ length: 61 }, (_, i) => [0, -180 + i * 6]) }], map: {} }, spec: { water: [[60, 0, 14]], glade: [[-60, 0]], shade: [[-80, 40]], herds } });
const live = async (W, secs, o = () => ({})) => { for (let t = 0; t < secs; t += 0.1) { W.update(0.1, { eyes: [[0, 0]], hour: 9, ...o(t) }); await 0; await 0; await 0; } };
test('a herd told to go to water comes to the road, decides, crosses it together, and drinks', async () => {
  const decided = [], W = new Wild({ ...meadow([{ kind: 'elephant', at: [-40, 0], of: { leader: 1, mother: 1, female: 1, young: 2 } }]), rand: Math.random, think: async (c, o) => { decided.push([c.place, c.sense, o.can]); if (o.can?.[0] === 'cross') return { act: 'cross', about: 'track', words: [] }; if (c.place === 'water') return { act: 'drink', about: 'water', words: [] }; return c.role === 'leader' ? { act: 'lead', about: 'water', words: [] } : { act: 'follow', about: 'herd', words: [] }; } });
  await live(W, 170); assert.ok(W.all.every((a) => a.x > 20), W.all.map((a) => a.x.toFixed(0)).join()); assert.ok(W.count.crossed >= 1); assert.ok(decided.some(([p, , can]) => p === 'track' && can?.[0] === 'cross'), 'asked at the edge of it'); assert.ok(W.all.filter((a) => a.need[1] < 0.35).length >= 3, 'they drank');
});
test('and stands at the edge while its leader thinks better of it', async () => {
  const W = new Wild({ ...meadow([{ kind: 'elephant', at: [-40, 0], of: { leader: 1, female: 2 } }]), think: async (c, o) => (o.can?.[0] === 'cross' ? { act: 'wait', about: 'truck', words: [] } : c.role === 'leader' ? { act: 'lead', about: 'water', words: [] } : { act: 'follow', about: 'herd', words: [] }) });
  await live(W, 80); assert.ok(W.all.every((a) => a.x < 0), W.all.map((a) => a.x.toFixed(0)).join());
});
test('a hungry cat that catches something has a kill to eat, and a herd one fewer; the young grow up and more are born', async () => {
  let s = 11; const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const W = new Wild({ ...meadow([{ kind: 'tiger', at: [-70, 30], of: { male: 1 } }, { kind: 'chital', at: [-40, 0], of: { mother: 2, female: 2, young: 2 } }]), rand, think: async (c) => (c.me === 'tiger' ? { act: W.count.caught ? (c.sense === 'kill' ? 'eat' : 'rest') : c.last === 'stalk' && c.sense === 'preynear' ? 'chase' : 'stalk', about: 'prey', words: [] } : { act: 'graze', about: 'grass', words: [] }) }), n = W.all.length;
  await live(W, 240); assert.ok(W.count.hunts >= 1 && W.count.caught >= 1, JSON.stringify(W.count)); assert.ok(W.all.filter((a) => a.dead).length + (n - W.all.length) >= 1);
  const calf = W.all.find((a) => a.role === 'young' && !a.dead); if (calf) { const was = calf.size; calf.age += 900; W.update(0.1, { eyes: [[0, 0]] }); assert.ok(calf.size > was); calf.age += 2e4; W.update(0.1, { eyes: [[0, 0]] }); assert.notEqual(calf.role, 'young'); }
  for (const h of W.herds) h.birth = 0; W.update(0.1, { eyes: [[190, 190]] }); W.update(0.1, { eyes: [[190, 190]] }); assert.ok(W.count.born >= 1, 'a new one, with nobody by');
});
test('nobody stands under the wheels of a truck that is coming', async () => {
  const W = new Wild({ ...meadow([{ kind: 'chital', at: [0, 30], of: { female: 5 } }]), think: async () => ({ act: 'graze', about: 'grass', words: [] }) }); await live(W, 3); let least = 1e9;
  for (let z = -60; z < 90; z += 1.2) { W.update(0.1, { eyes: [[0, 0]], trucks: [{ x: 0, z, vx: 0, vz: 12, speed: 12, still: 0 }] }); await 0; await 0; for (const a of W.all) if (Math.abs(a.z - z) < 2.2) least = Math.min(least, Math.abs(a.x)); }
  assert.ok(least > 1.0, `the nearest ${least.toFixed(1)} m from its middle`);
});
test('the forest is there again as it was left', () => {
  const m = meadow([{ kind: 'gaur', at: [-40, 0], of: { leader: 1, mother: 1, young: 1 } }]), W = new Wild({ ...m, think: async () => null }), S = JSON.parse(JSON.stringify(W.save())), V = new Wild({ ...m, think: async () => null, saved: S }); assert.equal(V.all.length, W.all.length); assert.deepEqual(V.all.map((a) => [a.role, Math.round(a.x)]), W.all.map((a) => [a.role, Math.round(a.x)]));
});

test('no skin is dragged off after a bone it does not belong to, however they stand (a cow\'s cheeks went to the ground with her small tusks)', () => {
  const P = [{ speed: 1.2, cycle: 0.3 }, { speed: 7, cycle: 0.55 }, { graze: 1 }, { alert: 1, ears: 1, look: 1 }, { lie: 1 }, { sit: 1 }, { rear: 0.6 }, { crouch: 1 }, ...['ground', 'mouth', 'reach', 'up'].flatMap((k) => [0.001, 0.25, 1.15].map((horn) => ({ horn, trunk: { [k]: 1 } })))];
  for (const k of KINDS) {
    const J = info(k), b = fs.readFileSync(at(`public/assets/wild/${k}.bin`)), L = J.levels[0], n = L.vertices, [lo, hi] = J.box, pos = new Float32Array(n * 3), q = new Float32Array(n * 3), R = new Rig(J), M = new Float32Array(384);
    for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) pos[i * 3 + c] = lo[c] + (hi[c] - lo[c]) * b.readUInt16LE(L.position + i * 8 + c * 2) / 65535;
    for (const s of P) {
      R.pose({ ...REST, ...s, trunk: { ...REST.trunk, ...(s.trunk || {}) } }, M); q.fill(0);
      for (let i = 0; i < n; i++) for (let w = 0; w < 4; w++) { const u = b[L.weights + i * 4 + w] / 255; if (u) apply(M, b[L.bones + i * 4 + w], [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]).forEach((v, r) => { q[i * 3 + r] += u * v; }); }
      let worst = 0; for (let t = 0; t < L.indices; t += 3) for (let e = 0; e < 3; e++) { const a = b.readUInt16LE(L.index + (t + e) * 2) * 3, c = b.readUInt16LE(L.index + (t + (e + 1) % 3) * 2) * 3, len = (p) => Math.hypot(p[a] - p[c], p[a + 1] - p[c + 1], p[a + 2] - p[c + 2]); worst = Math.max(worst, len(q) - len(pos)); }
      assert.ok(worst < 0.3 * J.high, `${k} ${JSON.stringify(s)}: an edge ${worst.toFixed(2)} m longer than it was`);
    }
  }
});
