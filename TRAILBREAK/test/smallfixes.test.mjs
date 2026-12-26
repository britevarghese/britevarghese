// Small things that went wrong once and must not again: keys let go of over a page, a wheel's pedals, moving about a page with a gamepad, the
// saves kept in a file, the address friends are given, medals and prizes, tyres lent for a world, and names every object has.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

globalThis.addEventListener ??= () => {}; globalThis.window ??= globalThis;
const { Input } = await import('../src/core/Input.js');
const { nextBox } = await import('../src/ui/PageKeys.js');
const { keepSaves } = await import('../src/core/Saves.js');
const { Career } = await import('../src/game/Career.js');
const { lentBuild, ownBuild } = await import('../src/game/Lent.js');
const { cargoOf } = await import('../src/game/Jobs.js');
const { truckBase, truckSpec } = await import('../src/physics/trucks.js');
const { decodeBuild, encodeBuild } = await import('../src/physics/Upgrades.js');
const { customRace } = await import('../src/game/Props.js');
const { runPrize } = await import('../src/game/Events.js');
const { lanAddresses } = createRequire(import.meta.url)('../desktop/lan.js');

const store = (o = {}) => { const m = new Map(Object.entries(o)); return { get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const key = (code, tag = 'CANVAS') => ({ code, target: { tagName: tag, closest: () => null }, preventDefault() {}, repeat: false });

test('a key let go of over a text box is let go of: the truck does not drive on by itself', () => {
  const I = new Input(); I.enabled = true;
  I.key(key('KeyW'), true); assert.equal(I.update(1 / 60).throttle, 1);
  I.key(key('KeyW', 'INPUT'), false); assert.equal(I.update(1 / 60).throttle, 0);
});

test("a steering wheel's pedals, set by pressing each once: whichever axis and way round, nothing pressed at rest", () => {
  const I = new Input(); I.enabled = true;
  const pad = { id: 'Some wheel (Vendor: 046d Product: c24f)', mapping: '', axes: [0, 0, 1, 0, 0, 1], buttons: Array.from({ length: 24 }, () => ({ pressed: false, value: 0 })) };
  I.pad = () => pad;
  const press = (axis, to, back) => { for (const v of [back, 0, to, to, 0.2, back]) { pad.axes[axis] = v; I.update(0.1); } for (let i = 0; i < 8; i++) I.update(0.1); };
  I.learnPedal('gas', () => {}); press(2, -1, 1); assert.equal(I.pedalling, null, 'the throttle is set');
  I.learnPedal('brake', () => {}); press(5, 1, -1); assert.equal(I.pedalling, null, 'the brake, which rests the other way round');
  let c = I.update(0.1); assert.deepEqual([c.throttle, c.brake], [0, 0]);
  pad.axes[2] = -1; c = I.update(0.1); assert.deepEqual([c.throttle, c.brake], [1, 0]);
  pad.axes[2] = 0; pad.axes[5] = 1; c = I.update(0.1); assert.ok(c.throttle > 0.4 && c.throttle < 0.6); assert.equal(c.brake, 1);
});

test('round a page by the arrows: the nearest thing that way, in line before out of line', () => {
  const B = (x, y, w = 100, h = 40) => ({ x0: x, y0: y, x1: x + w, y1: y + h }), boxes = [B(0, 100), B(200, 90), B(0, 200), B(300, 0)];
  assert.equal(nextBox(boxes, B(0, 0), 'down'), 0); assert.equal(nextBox(boxes, B(0, 0), 'right'), 3); assert.equal(nextBox(boxes, B(0, 100), 'down'), 2);
  assert.equal(nextBox(boxes, B(0, 0), 'left'), -1);
});

test("the Windows app's saves: the newer of the page's and the file's, and the file kept up", () => {
  let file = null; const desk = { saves: () => file, keepSaves: (s) => { file = JSON.parse(JSON.stringify(s)); } }, opts = (at) => ({ every: () => {}, now: () => at });
  const a = store({ 'trailbreak.career': '{"money":900}', other: 'x' });
  const keep = keepSaves(desk, a, opts(1000)); assert.equal(file.data['trailbreak.career'], '{"money":900}'); assert.equal(file.data.other, undefined);
  a.setItem('trailbreak.career', '{"money":950}'); assert.equal(keep(), true); assert.equal(keep(), false, 'nothing new: not written again');
  // the port was taken: another address, another storage, empty
  const b = store(); keepSaves(desk, b, opts(3000)); assert.equal(b.getItem('trailbreak.career'), '{"money":950}');
  b.setItem('trailbreak.career', '{"money":2000}'); keepSaves(desk, b, opts(4000));
  // and back at the usual one the next day: what was won there is here
  keepSaves(desk, a, opts(5000)); assert.equal(a.getItem('trailbreak.career'), '{"money":2000}');
  // a file older than the page's own is not taken up
  file = { at: 1, data: { 'trailbreak.career': '{"money":1}' } }; keepSaves(desk, a, opts(6000)); assert.equal(a.getItem('trailbreak.career'), '{"money":2000}');
  assert.equal(keepSaves(undefined, a), null, 'a browser: nothing to do');
});

test("the invite link's address: the real network card's before a virtual one's", () => {
  const v4 = (address, internal = false) => [{ family: 'IPv4', address, internal }, { family: 'IPv6', address: 'fe80::1', internal }];
  assert.deepEqual(lanAddresses({ 'vEthernet (WSL)': v4('172.28.64.1'), 'VirtualBox Host-Only Network': v4('192.168.56.1'), 'Ethernet 2': v4('169.254.3.4'), 'Wi-Fi': v4('192.168.1.23'), lo: v4('127.0.0.1', true) })[0], '192.168.1.23');
  assert.equal(lanAddresses({ 'Tailscale': v4('100.99.1.2'), 'Ethernet': v4('10.0.0.7') })[0], '10.0.0.7');
  assert.deepEqual(lanAddresses({}), []);
});

test('a better medal in a slower run is kept, and paid once; a course of your own keeps its own best', () => {
  const C = new Career({}, store());
  assert.equal(C.record('r', { time: 60, medal: null }), true); assert.equal(C.record('r', { time: 70, medal: 'gold' }), false);
  assert.deepEqual([C.best('r').time, C.best('r').medal], [60, 'gold']);
  assert.equal(runPrize({}, 'gold', C.best('r').medal).medal, 0);
  assert.equal(runPrize({ custom: true }, 'gold', null).medal, 0, "no medal money for a course one lays oneself");
  const flat = () => 0, L = (x) => ({ name: '', map: 'mudwater', props: [{ type: 'start', x: 0, z: 0, yaw: 0 }, { type: 'checkpoint', x, z: 80, yaw: 0 }, { type: 'checkpoint', x: 90, z: 160, yaw: 0 }, { type: 'finish', x: 0, z: 240, yaw: 0 }] });
  const a = customRace(L(0), flat), b = customRace(L(40), flat); assert.ok(a && b); assert.notEqual(a.key, b.key); assert.equal(a.key, customRace(L(0), flat).key);
});

test('tyres a world lends are given back: only what was fitted there is kept', () => {
  const base = truckBase('thar'), own = '', lent = lentBuild('frost', 'thar', own); assert.notEqual(lent, own);
  const back = ownBuild('frost', 'thar', lent, own); assert.equal(decodeBuild(base, back).tread, decodeBuild(base, own).tread);
  const more = encodeBuild({ ...decodeBuild(base, lent), intake: 1 }), kept = decodeBuild(base, ownBuild('frost', 'thar', more, own));
  assert.equal(kept.intake, 1); assert.equal(kept.tread, decodeBuild(base, own).tread);
  assert.equal(ownBuild('wilds', 'thar', more, own), more, 'nothing is lent elsewhere');
});

test("'constructor' is no truck, no load", () => {
  for (const n of ['constructor', '__proto__', 'toString']) { assert.equal(truckBase(n).id, 'ranger'); assert.ok(truckSpec(n).mass > 500); assert.equal(cargoOf(`${n}:3`), null); }
});
