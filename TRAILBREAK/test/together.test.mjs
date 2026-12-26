// Playing with friends when the line drops, someone pauses, or two build at once (server/rooms.js, game/Together.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire, register } from 'node:module';
import { EventEmitter } from 'node:events';
import { changes, onto, same } from '../src/game/Together.js';
import { encodeLayout, decodeLayout } from '../src/game/Props.js';

const three = new URL('../public/vendor/three/', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`
  const three = ${JSON.stringify(three)};
  export async function resolve(s, c, next) {
    if (s === 'three') return { url: three + 'three.module.js', shortCircuit: true, format: 'module' };
    if (s.startsWith('three/addons/')) return { url: three + 'addons/' + s.slice(13), shortCircuit: true, format: 'module' };
    const r = await next(s, c);
    return r.url.startsWith(three) ? { ...r, format: 'module' } : r;
  }
  export async function load(u, c, next) { return next(u, u.startsWith(three) ? { ...c, format: 'module' } : c); }`), import.meta.url);
const { Builder } = await import('../src/ui/Builder.js');

const require = createRequire(import.meta.url);
const { Lobby, SEAT_KEEP } = require('../server/rooms.js');

class FakeWs extends EventEmitter {
  constructor() { super(); this.sent = []; }
  send(data) { this.sent.push(JSON.parse(data)); }
  close(code, reason) { this.closed = { code, reason }; this.emit('close', code); }
  drop() { this.emit('close', 1006); }                             // (the line went: no goodbye)
  msg(obj) { this.emit('message', JSON.stringify(obj), false); }
  last(t) { return this.sent.findLast((m) => m.t === t) || null; }
}
const join = (lobby, name, room, more = {}) => { const ws = new FakeWs(); lobby.addConnection(ws); ws.msg({ t: 'hello', name, room, ...more }); return ws; };
const state = (x, extra = {}) => ({ t: 'state', s: { p: [x, 10, 0], q: [0, 0, 0, 1], v: [0, 0, 0], w: [0, 0, 0], wh: [[0.1, 0, 0], [0.1, 0, 0], [0.1, 0, 0], [0.1, 0, 0]], rpm: 900, truck: 'ranger', paint: '#aa5533', ...extra } });
const roomOf = (lobby, ws) => lobby.rooms.get(ws.last('welcome').room);

test('a lost connection keeps its seat: the same id on coming back, in a full room too; a goodbye gives it up', () => {
  const lobby = new Lobby({ maxPlayers: 2 }), a = join(lobby, 'Ann'), code = a.last('welcome').room, b = join(lobby, 'Bob', code), w = b.last('welcome');
  assert.ok(w.seat, 'a seat of their own to show');
  b.drop();
  assert.deepEqual([a.last('away').id, a.last('away').on], [w.id, 1]);
  assert.equal(a.last('leave'), null, 'not gone yet');
  const back = join(lobby, 'Bob', code, { seat: w.seat });
  assert.equal(back.last('welcome').id, w.id, 'the same player');
  assert.equal(a.last('away').on, 0);
  assert.equal(join(lobby, 'Cal', code).last('error') !== null, true, 'full, for anyone else');
  back.close(1000);
  assert.equal(a.last('leave').id, w.id);
  // somebody else's seat is nobody's to take, and one not come back for goes
  const c = join(lobby, 'Cal', code), id = c.last('welcome').id; c.drop();
  const guess = join(lobby, 'Dee', code, { seat: 'not-it' });
  assert.notEqual(guess.last('welcome')?.id, id);
  roomOf(lobby, a).tick(Date.now() + SEAT_KEEP + 1000);
  assert.equal(a.last('leave').id, id);
});

test('a race does not wait for ever on someone paused or gone: they are out, and the others get their result', () => {
  const lobby = new Lobby({ maxPlayers: 4 }), a = join(lobby, 'Ann'), b = join(lobby, 'Bob', a.last('welcome').room), R = roomOf(lobby, a), t = Date.now();
  a.msg(state(0)); b.msg(state(5));
  a.msg({ t: 'ev', k: 'open', id: 'elimination-mudwater' });
  assert.ok(R.race, 'a mode with its map in its name can be opened');
  b.msg({ t: 'ev', k: 'join' }); const at = R.race.at;
  b.msg(state(5, { idle: 1 }));
  R.players.get(1).s = R.players.get(1).s; R.race.racers.get(1).time = 80;
  R.checkRace(at + 5000); assert.ok(R.race, 'a short pause costs nothing');
  R.players.get(1).lastUpdate = R.players.get(2).lastUpdate = at + 130000; R.players.get(1).movedAt = R.players.get(2).movedAt = at + 130000;
  R.checkRace(at + 130000);
  const out = b.sent.filter((m) => m.t === 'ev' && m.k === 'done');
  assert.ok(out.some((m) => m.pid === 2 && m.time === null), 'Bob is out');
  assert.equal(R.race, null, 'and it is over');
  assert.ok(t);
});

test('a name that every object has is no truck and no driver', () => {
  const lobby = new Lobby({ maxPlayers: 4 }), a = join(lobby, 'Ann'), b = join(lobby, 'Bob', a.last('welcome').room);
  b.msg(state(5)); a.msg(state(1, { truck: 'constructor', driver: '__proto__' })); roomOf(lobby, a).tick();
  const s = b.last('snapshot').players.find((p) => p.name === 'Ann').s;
  assert.notEqual(s.truck, 'constructor'); assert.notEqual(s.driver, '__proto__');
});

test('two who change the map at once: the second is told so with the map as it is, and nothing is lost', () => {
  const lobby = new Lobby({ maxPlayers: 4 }), a = join(lobby, 'Ann'), b = join(lobby, 'Bob', a.last('welcome').room), rev = a.last('welcome').layoutRev;
  a.msg({ t: 'layout', code: 'AAAA', base: rev });
  assert.equal(b.last('layout').code, 'AAAA'); assert.equal(a.last('layout').rev, b.last('layout').rev, 'its sender hears it is in');
  b.msg({ t: 'layout', code: 'BBBB', base: rev });                 // (made before Ann's reached him)
  assert.equal(b.last('layout').stale, 1); assert.equal(b.last('layout').code, 'AAAA'); assert.equal(a.last('layout').code, 'AAAA', 'and Ann keeps hers');
  b.msg({ t: 'layout', code: 'CCCC', base: b.last('layout').rev });
  assert.equal(a.last('layout').code, 'CCCC');
});

test('what I changed goes onto what the room has: added, taken away, moved, and one start line', () => {
  const p = (type, x, z = 0, yaw = 0) => ({ type, x, z, yaw }), was = [p('ramp', 0), p('cone', 5), p('start', 9)];
  const mine = [p('ramp', 0), p('cone', 6), p('start', 9), p('log', 20)], theirs = [p('cone', 5), p('start', 12), p('tyre', 30)];
  const both = onto(theirs, changes(was, mine)), has = (t, x) => both.some((q) => q.type === t && q.x === x);
  assert.ok(has('cone', 6) && has('log', 20) && has('tyre', 30) && !has('ramp', 0) && !has('cone', 5));
  assert.equal(both.filter((q) => q.type === 'start').length, 1);
  assert.ok(same(onto(was, changes(was, was)), was));
});

test('two building at the same moment, through the server and back: both maps end the same, each thing once', () => {
  const lobby = new Lobby({ maxPlayers: 4 }), queue = [];
  const client = (ws) => {
    const c = { ws, sent: 0, due: false, rev: ws.last('welcome').layoutRev, id: ws.last('welcome').id }, n = ws.sent.length;
    c.B = Object.assign(Object.create(Builder.prototype), { agreed: [], layout: { name: '', props: [] }, history: [], sel: -1, view: { select() {} }, apply() {}, g: { shareLayout() { c.due = true; } } });
    ws.sent.length = n; ws.send = (d) => { const m = JSON.parse(d); if (m.t === 'layout') queue.push(() => { c.rev = m.rev; c.B.meet(m.code ? decodeLayout(m.code).props : [], undefined, !m.stale && m.id === c.id); }); };
    c.flush = () => { if (c.due) { c.due = false; c.sent++; const m = { t: 'layout', code: encodeLayout({ ...c.B.layout, map: 'dunes' }), base: c.rev }; queue.push(() => ws.msg(m)); } };
    c.add = (type, x) => { c.B.layout.props.push({ type, x, z: x, yaw: 0 }); c.due = true; }; c.has = () => c.B.layout.props.map((p) => `${p.type}@${p.x}`).sort().join(' ');
    return c;
  };
  const wa = join(lobby, 'Ann'), wb = join(lobby, 'Bob', wa.last('welcome').room), a = client(wa), b = client(wb);
  const settle = () => { for (let k = 0; k < 20; k++) { a.flush(); b.flush(); while (queue.length) queue.shift()(); } };
  a.add('ramp', 10); b.add('crate', 20); settle();
  assert.equal(a.has(), 'crate@20 ramp@10'); assert.equal(b.has(), a.has());
  a.add('log', 30); a.flush(); a.add('rock', 40); b.add('ramp', 50); settle();      // (and one more put down before the first is answered)
  assert.equal(a.has(), 'crate@20 log@30 ramp@10 ramp@50 rock@40'); assert.equal(b.has(), a.has());
  assert.ok(a.sent + b.sent <= 10, `it settles: ${a.sent + b.sent} sent`);
});
