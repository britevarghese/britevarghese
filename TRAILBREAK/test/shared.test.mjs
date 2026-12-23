// The people of the world and their trucks, the same for everyone in a room (game/Shared.js, server/rooms.js folk): two
// players' games, joined through the real server's rooms, by a clock of the test's own.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { EventEmitter } from 'node:events';
import { NetClient } from '../src/net/NetClient.js';
import { SURFACES } from '../src/physics/Surfaces.js';
import { Rides } from '../src/game/Rides.js';
import { DRIVES } from '../src/game/drives.js';
import { Bystander, Company, footing } from '../src/game/Folk.js';
import { Shared, campsOf } from '../src/game/Shared.js';
import { placeOf } from '../src/game/Mind.js';

const { Lobby } = createRequire(import.meta.url)('../server/rooms.js');
let T = 1e12;
Object.defineProperty(performance, 'timeOrigin', { value: 0, configurable: true }); performance.now = () => T; Date.now = () => T;
globalThis.location = { protocol: 'http:', host: 'test' };
const wait = () => new Promise((r) => setImmediate(r));

/** The browser's socket, straight into the room server; late: ms on the way each way. */
function sockets(lobby, late = 40) {
  const post = [];
  globalThis.WebSocket = class {
    constructor() { this.readyState = 1; const S = (this.S = new EventEmitter()); S.send = (d) => post.push([T + late, () => this.readyState === 1 && this.onmessage?.({ data: String(d) })]); S.close = () => this.close(); lobby.addConnection(S); setImmediate(() => this.onopen?.()); }
    send(d) { post.push([T + late, () => this.readyState === 1 && this.S.emit('message', d, false)]); }
    close() { if (this.readyState !== 1) return; this.readyState = 3; this.S.emit('close'); this.onclose?.(); }
  };
  return () => { for (let k = 0; k < post.length; k++) if (post[k][0] <= T) { const [, f] = post.splice(k--, 1)[0]; f(); } };
}

const dirt = SURFACES.find((s) => s.name === 'dirt');
const field = () => ({ height: () => 0, terrain: () => 0, inBounds: () => true, boulderTop: () => -Infinity, water: () => -1e9, surfaceId: () => 0, surfaceAt: () => dirt, maxSinkAt: () => 0, treesNear: (x, z, r, out) => { out.length = 0; return out; } });
const way = Array.from({ length: 36 }, (_, i) => [0, i * 6]);
const PLACES = [['marcus', 5, -14, 'garage 281,584'], ['zoe', 6.2, -14.6, 'garage 281,584'], ['walter', -12, -20, 'x 0,0'], ['ravi', 0, 900, 'x 0,0']];

/** One player's game: the people of the field and their trucks. think: what they do, when asked. */
class Game {
  constructor(name, x, z, think = () => 'look') {
    this.x = x; this.z = z; this.v = 0; this.stopped = false; const g = (this.g = field());
    this.net = null; this.folk = PLACES.map(([id, px, pz, by], i) => new Bystander({ id, name: id, x: px, z: pz, yaw: 0, region: 'mudwater', by, job: 'mechanic', stance: 0.2, seed: 0.13 * (i + 1), seats: [[px + 1, pz + 1, 0.4, 0]], marks: [], beacons: [{ name: 'Tower Knoll', x: 0, z: 400 }, { name: 'Camp Ford', x: 0, z: 210 }] }));
    const graph = { route: (x0, z0, x1, z1) => { const p = way.filter(([, q]) => q > Math.min(z0, z1) + 3 && q < Math.max(z0, z1) - 3); if (z0 > z1) p.reverse(); return { points: [[x0, z0], ...p, [x1, z1]] }; } };
    this.rides = new Rides({ world: g, graph, folk: () => this.folk.filter((p) => !p.riding && p.camp.any < 190), placeOf: () => placeOf('mudwater'), sample: (far) => this.net?.sample(far) });
    this.shared = new Shared({ rides: this.rides, net: () => this.net }); this.asked = 0;
    this.co = new Company({ world: g, placeOf: () => placeOf('mudwater'), tell: (p, words) => words.join(' '), rides: this.rides, ask: async (m, o) => { this.asked++; const act = think(m, o); return { act: o.can.includes(act) ? act : 'look', about: 'self', words: act === 'talk' && !o.hush ? ['good', 'day'] : [] }; } });
    this.name = name; this.shared.add('mudwater', this.folk);
  }

  async join(room) { this.net = new NetClient({ name: this.name, room, map: 'wilds', onEvent: (m) => { if (m.t === 'folk') this.shared.onNet(m); } }); const w = this.net.connect(); return w; }

  step(dt, others) {
    if (this.stopped) return;
    this.z += this.v * dt; const me = { x: this.x, z: this.z }, friends = others.filter((o) => o.net?.connected && this.net?.connected).map((o) => ({ x: o.x, z: o.z })), now = { hour: 10, rain: false }, eyes = [me, ...friends];
    if (this.net?.connected) this.net.sendState(dt, { pos: { x: this.x, y: 0, z: this.z }, quat: { x: 0, y: 0, z: 0, w: 1 }, vel: { x: 0, y: 0, z: 0 }, angVel: { x: 0, y: 0, z: 0 }, wheelState: () => [0, 0, 0], dt: { rpm: 800, throttle: 0 }, pedalBrake: 0 }, { truck: 'thar', paint: '#888888', driver: 'ravi' });
    this.net && (this.net.warp += this.v > 30 ? 1 : 0);
    this.shared.update(dt, me, friends); this.rides.update(dt, eyes, [], now);
    const B = this.rides.all.map((r) => this.rides.body(r)), here = this.folk.filter((p) => !p.riding && p.camp.any < 190); for (const p of here) p.update(dt, B, (x, z) => footing(this.g, x, z));
    this.co.update(dt, here.filter((p) => p.camp.mine), eyes, now);
  }
}
async function run(games, lobby, deliver, secs, each = () => {}) { for (let i = 0; i < secs * 30; i++) { T += 1000 / 30; deliver(); for (const a of games) a.step(1 / 30, games.filter((b) => b !== a)); if (i % 2) for (const r of lobby.rooms.values()) r.tick(); await null; await null; await null; await null; if (each(i / 30) === false) return i / 30; } return secs; }
const open = []; test.afterEach(() => { for (const n of open.splice(0)) n.close(); });
async function meet(...games) { const lobby = new Lobby({ maxPlayers: 4 }), deliver = sockets(lobby); let room = ''; for (const a of games) { let done = false; const w = a.join(room).then((m) => { done = true; room = m.room; }); for (let i = 0; i < 40 && !done; i++) { await wait(); T += 20; deliver(); } await w; open.push(a.net); } return { lobby, deliver }; }
const setup = () => { const was = DRIVES.mudwater; DRIVES.mudwater = { 'garage 281,584': ['Camp Ford'] }; return () => { DRIVES.mudwater = was; }; };
const off = (r, q) => Math.hypot(r.x - q.x, r.z - q.z);

test('people within a few steps of each other are of one camp, the same for everyone', () => {
  const at = (x, z) => ({ home: { x, z } }), L = [at(0, 0), at(500, 0), at(30, 10), at(70, 10), at(505, 20)];
  assert.deepEqual(campsOf(L).map((c) => c.map((p) => L.indexOf(p))), [[0, 2, 3], [1, 4]]);
});

test('alone, every camp is ours, and nothing is sent', async () => {
  const back = setup(); try {
    const a = new Game('Ana', 8, 0, () => 'drive'), { lobby, deliver } = { lobby: new Lobby({}), deliver: () => {} };
    await run([a], lobby, deliver, 14); assert.ok([...a.shared.camps.values()].every((C) => C.mine)); assert.equal(a.rides.all[0]?.state, 'out');
  } finally { back(); }
});

test('two at a camp see the same people at the same things, and the same truck go out and come home', async () => {
  const back = setup(); try {
    const plan = ['talk', 'stroll', 'sit', 'dance', 'visit', 'fold', 'drive']; let n = 0, m = 0;
    const a = new Game('Ana', 8, 0, (q, o) => (o.can.includes('drive') && ++m > 2 ? 'drive' : plan[n++ % 6])), b = new Game('Ben', -9, 4, () => { assert.fail('only one of them thinks for these'); }), { lobby, deliver } = await meet(a, b);
    let worst = 0, apart = 0, same = 0, all = 0, acts = 0, seen = new Set(), said = 0, texts = new Set(), late = 0; const trail = [];
    await run([a, b], lobby, deliver, 170, (t) => {
      if (t < 4) return true;
      const A = a.rides.all[0], B = b.rides.all[0]; assert.equal(!!A, !!B, `both have the truck, or neither (${t.toFixed(1)} s)`);
      for (let i = 0; i < 3; i++) { const p = a.folk[i], q = b.folk[i]; if (p.riding || q.riding) continue; all++; apart = Math.max(apart, Math.hypot(p.x - q.x, p.z - q.z)); acts += p.act === q.act; if (p.line) { said++; texts.add(p.line.text); } if (q.line) late++; }
      if (A) { seen.add(B.state); same += A.state === B.state; trail.push({ x: A.x, z: A.z }); if (trail.length > 15) trail.shift(); worst = Math.max(worst, Math.min(...trail.map((q) => off(B, q)))); assert.ok(B.far && !B.pilot, 'driven on one machine only'); assert.equal(A.truckId, B.truckId); assert.equal(A.paint, B.paint); }
      return !(A?.drives && A.state === 'home' && t > 60);
    });
    assert.deepEqual([...seen], ['home', 'boarding', 'out', 'there', 'back', 'home'].filter((x, i, L) => L.indexOf(x) === i)); assert.ok(worst < 0.35, `the truck ${worst.toFixed(2)} m from where it was half a second ago at most`);
    assert.ok(acts / all > 0.95, `at the same things ${(100 * acts / all).toFixed(0)}% of the time`); assert.ok(apart < 1.6, `${apart.toFixed(2)} m apart`); assert.ok(said > 30 && late > said * 0.8, `heard by both (${said}, ${late})`);
    assert.ok(a.asked > 5); assert.equal(b.asked, 0);
  } finally { back(); }
});

for (const [what, how] of [['leaves the room', (a) => a.net.close()], ['drives far off', (a) => { a.v = 60; }], ['stops (their window hidden)', (a) => { a.stopped = true; }]]) test(`whose camp it is ${what} with a truck out: the other's game goes on with it from there`, async () => {
  const back = setup(); try {
    const a = new Game('Ana', 8, 0, () => 'drive'), b = new Game('Ben', -9, 60, () => 'look'), { lobby, deliver } = await meet(a, b);
    await run([a, b], lobby, deliver, 60, () => !(b.rides.all[0]?.state === 'out' && b.rides.all[0].z > 40)); const r = b.rides.all[0]; assert.ok(r?.far && r.rider, 'seen on its way'); how(a);
    let jump = 0, x = r.x, z = r.z, taken = 0, states = new Set();
    await run([a, b], lobby, deliver, 220, (t) => { const q = b.rides.all[0]; assert.equal(q, r, 'the same truck'); jump = Math.max(jump, Math.hypot(q.x - x, q.z - z)); x = q.x; z = q.z; if (!q.far && !taken) taken = t + 0.01; states.add(q.state); return !(q.state === 'home' && !q.rider); });
    assert.ok(taken > 0 && taken < 16, `taken over after ${taken.toFixed(1)} s`); assert.ok(jump < 1.6, `without a jump (${jump.toFixed(2)} m)`); assert.deepEqual([...states], ['out', 'there', 'back', 'home']); assert.ok(b.shared.camps.get('mudwater:0').mine);
    if (what.startsWith('stops')) { a.stopped = false; await run([a, b], lobby, deliver, 6); assert.equal(a.shared.camps.get('mudwater:0').mine, false, 'and it is no longer theirs when they are back'); assert.equal(a.rides.all[0]?.state, b.rides.all[0].state); }
  } finally { back(); }
});

test('one who comes later finds them as they are; a camp near nobody else is told to nobody', async () => {
  const back = setup(); try {
    const a = new Game('Ana', 8, 0, () => 'drive'), b = new Game('Ben', 0, 3000), { lobby, deliver } = await meet(a, b); let told = 0; const s = a.net.send.bind(a.net); a.net.send = (o) => { if (o.k === 's') told++; s(o); };
    await run([a, b], lobby, deliver, 40, () => a.rides.all[0]?.state !== 'out'); await run([a, b], lobby, deliver, 5); assert.equal(told, 0); assert.equal(b.rides.all.length, 0);
    b.x = 12; b.z = 20; b.net.warp++; await run([a, b], lobby, deliver, 3); const A = a.rides.all[0], B = b.rides.all[0]; assert.ok(B?.rider, 'the truck, on its way'); assert.ok(off(A, B) < 4, `${off(A, B).toFixed(1)} m`); assert.ok(a.shared.camps.get('mudwater:0').mine, 'and it is still hers');
  } finally { back(); }
});

test('one still loading their map when the others settle whose each camp is knows it once they are in', async () => {
  const back = setup(); try {
    const a = new Game('Ana', 8, 0, () => 'look'), b = new Game('Ben', -9, 4, () => assert.fail('they are not his')), { lobby, deliver } = await meet(a, b); b.net.onEvent = () => {}; b.stopped = true;
    await run([a, b], lobby, deliver, 4); assert.ok(a.shared.camps.get('mudwater:0').mine); assert.deepEqual(b.net.folk.map((x) => x.slice(0, 2)), [['mudwater:0', a.net.id]]);
    b.net.onEvent = (m) => { if (m.t === 'folk') b.shared.onNet(m); }; b.stopped = false; await run([a, b], lobby, deliver, 3); assert.equal(b.shared.camps.get('mudwater:0').owner, a.net.id); assert.ok(a.shared.camps.get('mudwater:0').mine); assert.equal(a.folk[0].act, b.folk[0].act);
  } finally { back(); }
});

test('a server that knows nothing of it: each has their own, as before; junk is no harm', async () => {
  const back = setup(); try {
    const a = new Game('Ana', 8, 0, () => 'drive'), b = new Game('Ben', -9, 4), { lobby, deliver } = await meet(a, b); a.net.folk = b.net.folk = null; await run([a, b], lobby, deliver, 3); assert.ok(a.shared.camps.get('mudwater:0').mine && b.shared.camps.get('mudwater:0').mine);
    const c = new Game('Cat', 8, 0, () => 'look'), d = new Game('Dan', -9, 4), two = await meet(c, d); await run([c, d], two.lobby, two.deliver, 6); assert.ok(c.shared.camps.get('mudwater:0').mine);
    // (from one whose camp it is not: dropped by the server; from its keeper: nonsense passed over)
    const was = JSON.stringify(d.folk.map((p) => [p.act, p.x])); d.net.send({ t: 'folk', k: 's', l: [['mudwater:0', [[0, 'dance', 9, 0, 0, 0, 0, 0, 0, -1, null, -1, 'x', 0, 0]], [], 0]] });
    for (const l of [[['mudwater:0', [[0, 'fly', 1, 2, 3, 4, 5, 6, 7], [99, 'look'], 'x', [1, 'look', 'a', null, {}, 0, 1e9, 2, 3]], [[0, ['nosuchtruck', '', '', 'out', 0, 1, 2, 3], [1, 2]], [0, 5, 6], null], ['q']]], 'junk', [[null]], [['mudwater:0', 5, 'x', null]]]) c.net.send({ t: 'folk', k: 's', l });
    await run([c, d], two.lobby, two.deliver, 0.5); assert.equal(JSON.stringify(d.folk.map((p) => [p.act, p.x])), was); assert.ok(d.folk.every((p) => Number.isFinite(p.x) && Number.isFinite(p.post.x)));
  } finally { back(); }
});
