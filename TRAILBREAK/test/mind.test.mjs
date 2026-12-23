// The people's mind (game/Mind.js, the model public/assets/mind/folk.bin, taught by tools/mind) and a camp of them living by
// it (game/Folk.js Company).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { Mind, MIND_FILE, PLACES, BLANKS, placeOf, spoken } from '../src/game/Mind.js';
import { BUSY, Bystander, Company, folkOf, footing, clearWay, onPorch, hourName } from '../src/game/Folk.js';
import { DRIVER_IDS } from '../src/game/Drivers.js';
import { REGIONS, useWorld } from '../src/world/maps/world.js';

const [file, version] = MIND_FILE.split('?v='), raw = fs.readFileSync(new URL('../public' + file, import.meta.url));
const mind = new Mind(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
const dice = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const moment = (o = {}) => ({ me: 'walter', job: 'ranger', land: 'mud', time: 'noon', sky: 'clear', truck: 'none', rig: 'none', dirt: 'clean', dmg: 'fine', with: 'alone', last: 'stand', turn: 0, heard: null, ...o });
const pick = (r, a) => a[Math.floor(r() * a.length)];
const anyMoment = (r) => {
  const truck = pick(r, ['none', 'none', 'far', 'passing', 'close', 'stopped', 'parked', 'again']);
  return moment({ me: pick(r, DRIVER_IDS), job: pick(r, ['ranger', 'mechanic', 'traveller']), land: pick(r, ['mud', 'wood', 'rock', 'cold']), time: pick(r, ['dawn', 'morning', 'noon', 'afternoon', 'dusk', 'night']), sky: r() < 0.3 ? 'rain' : 'clear', truck, rig: truck === 'none' || truck === 'far' ? 'none' : pick(r, ['truck', 'jeep', 'sport', 'big', 'electric']), with: pick(r, ['alone', 'friend']), last: pick(r, Object.keys(BUSY)) });
};

test('the model is small, is the one the game asks for, and the game does its sums as its teacher did', () => {
  assert.equal(createHash('sha1').update(raw).digest('hex').slice(0, 10), version);
  assert.ok(raw.length < 3e6, `${raw.length}`);
  const T = JSON.parse(fs.readFileSync(new URL('../tools/mind/check.json', import.meta.url), 'utf8')); let x;
  T.prompt.forEach((w, i) => { x = mind.step(mind.index.get(w), i); });
  const o = mind.next(x, mind.words.map((_, i) => i));
  for (const [w, v] of Object.entries(T.odds)) assert.ok(Math.abs(o[mind.index.get(w)] - v) < 0.02, `${w}: ${o[mind.index.get(w)]} for ${v}`);
});

test('a thought is something they can do, and words that can be said', () => {
  const r = dice(11); let said = 0;
  for (let i = 0; i < 250; i++) {
    const m = anyMoment(r), t = mind.think(m, { rand: r });
    assert.ok(BUSY[t.act], t.act); assert.ok(t.words.length < 26);
    if (t.words.length) said++;
    for (const w of t.words) { assert.ok(/^([a-z']+|[.,!?:]|FORD|HILL|BOG|SPOT|HOME|OTHER)$/.test(w), w); if (m.with !== 'friend') assert.notEqual(w, 'OTHER'); }
  }
  assert.ok(said > 90 && said < 230, `${said} of 250 said something`);
});

test('only what there is to do there, and only of places there are', () => {
  const r = dice(5);
  for (let i = 0; i < 120; i++) {
    const t = mind.think(anyMoment(r), { rand: r, can: ['look', 'fold', 'talk'], without: ['FORD', 'BOG'], done: ['hello'] });
    assert.ok(['look', 'fold', 'talk'].includes(t.act)); assert.ok(!t.words.includes('FORD') && !t.words.includes('BOG')); assert.notEqual(t.about, 'hello');
  }
  assert.equal(mind.think(moment({ truck: 'stopped', rig: 'jeep' }), { rand: r, hush: true }).words.length, 0);
});

test('it knows what is going on: the weather, the truck by them, a near thing, what they were asked', () => {
  const r = dice(23), many = (o, n = 60) => Array.from({ length: n }, () => mind.think(moment(typeof o === 'function' ? o() : o), { rand: r })), share = (a, f) => a.filter(f).length / a.length;
  const who = () => pick(r, DRIVER_IDS), sky = (sky, lean) => Array.from({ length: 220 }, () => mind.think(moment({ me: who(), sky, with: 'friend' }), { rand: r, lean })).filter((t) => t.about === 'weather').length / 220;
  // (as the game asks them: in the rain it is a thing to speak of, game/Folk.js Company)
  const dry = sky('clear', null), rain = sky('rain', { '%weather': 2.5 });
  assert.ok(rain > 0.06 && rain < 0.35 && rain > 3 * dry, `the weather spoken of ${rain} in the rain, ${dry} out of it`);
  const stop = many(() => ({ me: who(), truck: 'stopped', rig: 'truck' }));
  assert.ok(share(stop, (t) => ['wave', 'inspect', 'talk', 'point', 'look', 'laugh'].includes(t.act)) > 0.75, 'a truck that stops by them');
  const near = many(() => ({ me: who(), truck: 'close', rig: 'truck' }));
  assert.ok(share(near, (t) => t.about === 'close') > 0.6, `nearly run over: ${share(near, (t) => t.about === 'close')}`);
  assert.ok(share(near, (t) => ['sit', 'dance', 'yawn', 'photo'].includes(t.act)) < 0.1);
  const zap = many(() => ({ me: who(), truck: 'stopped', rig: 'electric' }), 150).filter((t) => t.about === 'truck'), low = many(() => ({ me: who(), truck: 'stopped', rig: 'sport' }), 150).filter((t) => t.about === 'truck');
  assert.ok(zap.length && low.length && share(zap, (t) => /electric|battery|quiet|noise|sound|hear|fridge|future|torque|pull/.test(t.words.join(' '))) > 0.6 && share(low, (t) => /electric|battery/.test(t.words.join(' '))) < 0.1, 'an electric truck from a sports car');
  // (asked a question, they answer that one)
  const asked = many(() => ({ me: who(), with: 'friend', turn: 1, heard: { about: 'rather', words: 'would you rather fly or be a truck ?'.split(' ') } }));
  assert.ok(share(asked, (t) => t.about === 'rather' || t.about === 'bye' || !t.words.length) > 0.8, `answered: ${share(asked, (t) => t.about === 'rather')}`);
});

test('the names they use are of places on their map', () => {
  const plain = (s) => s.toLowerCase().replace(/^the /, '');
  for (const w of ['wilds', 'world']) {
    useWorld(w);
    for (const R of REGIONS) {
      const M = R.map, P = placeOf(R.id);
      assert.ok(PLACES[R.id], `${R.id}: no names`);
      const there = [M.name, M.station?.name, ...(M.beacons || []).map((b) => b.name), ...(M.trails || []).map((t) => t.name), ...(M.landmarks || []).flatMap((l) => [l.name, l.type]), ...(M.deepBogs || []).map((b) => b.name)].filter(Boolean).join(' | ').toLowerCase();
      for (const k of BLANKS) for (const n of [P[k] || []].flat()) assert.ok(there.includes(plain(n)) || plain(n).split(' ').every((q) => there.includes(q.replace(/s$/, ''))), `${R.id}: ${n}`);
      if (P.FORD) assert.ok(M.river || M.rivers?.length || M.sea, `${R.id}: a ford with no water`);
    }
  }
  useWorld('wilds');
});

test('words as they are said: capitals, stops, the true names', () => {
  const say = (s, other) => spoken(s.split(' '), placeOf('mudwater'), other, () => 0);
  assert.equal(say('going to FORD ? slow and steady , make a small wave .'), 'Going to Widow Ford? Slow and steady, make a small wave.');
  assert.equal(say('OTHER , i heard about BOG on sunday . HILL , too !', 'zoe'), 'Zoe, I heard about Blackwater Bog on Sunday. Tower Knoll, too!');
  assert.equal(say('the SPOT . my dog bear . it snowed in may .').replace('the the', 'the'), 'The the Old Mill. My dog Bear. It snowed in May.');
});

// a camp on a flat field with a pond, a wall and a road
const field = { height: () => 0, terrain: () => 0, water: (x, z) => (z > 40 ? 1 : -10), boulderTop: () => -Infinity, maxSinkAt: () => 0.1, surfaceAt: (x, z) => ({ name: Math.abs(z - 24) < 3 ? 'road' : 'dirt' }), treesNear: (x, z, r, out) => { if (Math.abs(z) < 4 + r && Math.abs(x) < 5) out.push(1); return out; }, inBounds: () => true };
function camp(seed, { minutes = 10, trucks = () => [], each = () => {}, talk = true } = {}) {
  const marks = [{ type: 'station', x: 0, z: 0, yaw: 0 }, { type: 'garage', x: 24, z: 3, yaw: 0 }, { type: 'chaistall', x: -24, z: 4, yaw: 0 }];
  const folk = folkOf(field, marks).map((p) => new Bystander({ ...p, name: p.id, region: 'mudwater', seed: (p.seed + seed * 0.137) % 1 })), said = [], r = dice(seed + 3);
  const C = new Company({ world: field, placeOf: (p) => placeOf(p.region), beaconsBy: () => [{ name: 'Tower Knoll', x: 300, z: 0 }], ask: (m, o) => ({ then: (f) => f(mind.think(m, { ...o, rand: r })) }), tell: (p, w, mate, place) => { const t = spoken(w, place, mate?.id, r); said.push({ p, t, w }); return t; } });
  C.talk = talk;
  return (async () => {
    for (let i = 0; i < minutes * 60 * 20; i++) {
      const T = trucks(i / 20); for (const p of folk) p.update(1 / 20, T, (x, z) => footing(field, x, z));
      C.update(1 / 20, folk, { x: 0, z: 10 }, { hour: 9 + i / 20 / 3600, rain: false }); await null; await null; await null; await null; each(i / 20, folk, C, T);
    }
    return { folk, said, C };
  })();
}

test('ten minutes at a camp: everyone at things of their own, talking now and then, nobody stuck, lost or in another', async () => {
  const acts = new Map(), sat = new Set(); let two = 0, far = 0, crowd = 0;
  const { folk, said, C } = await camp(1, { each: (t, F) => {
    for (const p of F) {
      (acts.get(p) || acts.set(p, new Set()).get(p)).add(p.act); far = Math.max(far, Math.hypot(p.x - p.home.x, p.z - p.home.z));
      if (p.out.seat > 0.2) { sat.add(p); assert.ok(p.seats.some((s) => Math.hypot(s[0] - p.x, s[1] - p.z) < 0.4), 'sat on a seat'); }
      for (const q of F) if (q !== p && Math.hypot(q.x - p.x, q.z - p.z) < 0.35) crowd++;
    }
    two = Math.max(two, F.filter((p) => p.line).length);
  } });
  assert.ok(folk.length >= 5, `${folk.length} of them`);
  for (const p of folk) assert.ok(acts.get(p).size >= (p.stay ? 4 : 6), `${p.id}: only ${[...acts.get(p)]}`);
  assert.ok(sat.size >= 1, 'somebody sat down'); assert.ok(far < 17, `${far.toFixed(1)} m from their place`); assert.ok(two <= 3, `${two} talking at once`);
  assert.ok(crowd < 60, `in one another for ${crowd / 20} s`);
  assert.ok(said.length > 25 && said.length < 200, `${said.length} lines`); assert.ok(C.thoughts > 80);
  assert.ok(new Set(said.map((s) => s.t)).size > said.length * 0.8, 'not the same again and again');
  assert.ok(said.some((s, i) => said.slice(i + 1, i + 3).some((q) => q.p !== s.p && Math.hypot(q.p.home.x - s.p.home.x, q.p.home.z - s.p.home.z) < 14)), 'an answer');
  for (const p of folk) if (p.stay) assert.ok(Math.hypot(p.x - p.home.x, p.z - p.home.z) < 0.01, 'the one behind the counter');
});

test('with minds of their own they are still never run over, and they mind it', async () => {
  let least = Infinity, minded = 0;
  // (a truck back and forth through the yard at 40 km/h, over and over)
  await camp(4, { minutes: 4, trucks: (t) => { const k = t % 16, on = k < 8, z = 10; return [{ x: on ? -44 + 11 * k : 44 - 11 * (k - 8), z, vx: on ? 11 : -11, vz: 0, yaw: on ? Math.PI / 2 : -Math.PI / 2, l: 2.2, w: 0.95, kind: 'truck' }]; }, each: (t, F, C, T) => {
    for (const p of F) { if (p.stay) continue; least = Math.min(least, Math.max(Math.abs(p.x - T[0].x) - 2.2, Math.abs(p.z - T[0].z) - 0.95)); if (p.truck === 'close') minded++; }
  } });
  assert.ok(least > 0.3, `${least.toFixed(2)} m`); assert.ok(minded > 0, 'somebody had to jump');
});

test('asked to be quiet they say nothing, and go on with their day', async () => {
  const { said, C } = await camp(2, { minutes: 3, talk: false });
  assert.equal(said.length, 0); assert.ok(C.thoughts > 20);
});

test('the porch, the way round a wall, and the hour', () => {
  const P = { x: 10, z: 0, yaw: 0, w: 5, z0: 3.9, z1: 6.9, h: 0.43 };
  assert.equal(onPorch(P, 10, 5.5), 0.43); assert.equal(onPorch(P, 10, 8), 0); assert.equal(onPorch(P, 17, 5.5), 0); assert.equal(onPorch(null, 0, 0), 0);
  assert.equal(clearWay(field, [0, 8], [0, 12]), true); assert.equal(clearWay(field, [0, 8], [0, -8]), false); assert.equal(clearWay(field, [0, 30], [0, 45]), false);
  assert.deepEqual([3, 6, 9, 12, 16, 18.5, 22].map(hourName), ['night', 'dawn', 'morning', 'noon', 'afternoon', 'dusk', 'night']);
});

test('a truck of their own standing ready is a temptation; without one there is no talk of driving off', () => {
  const r = dice(23), all = Object.keys(BUSY), share = (o) => { let n = 0; for (let i = 0; i < 160; i++) n += mind.think(moment({ me: DRIVER_IDS[i % 10], last: ['stand', 'look', 'drink'][i % 3] }), { rand: r, hush: true, can: all, ...o }).act === 'drive'; return n / 160; };
  const plain = share({}), lean = share({ lean: { '#drive': 4 } });
  assert.ok(lean > 0.04 && lean < 0.4, `${lean} with it ready`); assert.ok(lean > plain, `${lean} for ${plain}`); assert.equal(share({ can: all.filter((a) => a !== 'drive') }), 0);
});
