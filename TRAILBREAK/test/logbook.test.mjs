// What a driver does well (game/Skills.js) and the book it is written in (game/Logbook.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Skills, SKILLS, skillPay } from '../src/game/Skills.js';
import { Logbook, BADGES, dayAsks, dayKey, ALL_THREE } from '../src/game/Logbook.js';

const car = () => ({ pos: { x: 0, y: 1, z: 0 }, vel: { x: 0, y: 0, z: 15 }, fwd: { x: 0, y: 0, z: 1 }, up: { x: 0, y: 1, z: 0 }, wheels: [0, 1, 2, 3].map(() => ({ contact: true })), impact: 0, waterDepth: 0, dt: { running: true }, spec: { hull: [{ h: [0.9, 0.6, 2.2] }] } });
/** Run s seconds, each step moved by its speed and changed by fn; every event that came. */
const go = (S, v, s, fn = () => {}, near = null) => { const out = []; for (let i = 0; i < s * 60; i++) { fn(v, i / 60); v.pos.x += v.vel.x / 60; v.pos.y += v.vel.y / 60; v.pos.z += v.vel.z / 60; out.push(...S.update(1 / 60, v, typeof near === 'function' ? near() : near)); } return out; };
const wheels = (v, ...on) => v.wheels.forEach((w, i) => { w.contact = on[i] ?? on[0]; });
const last = (E) => E.filter((e) => !e.now);

test('a jump is as long as it was, and is paid when nothing goes wrong after it', () => {
  const S = new Skills(), v = car(); assert.equal(last(go(S, v, 2)).length, 0); const a = go(S, v, 1, () => wheels(v, false)); assert.equal(last(a).length, 0); const E = last(go(S, v, 5, () => wheels(v, true)));
  assert.equal(E[0].kind, 'jump'); assert.ok(Math.abs(E[0].value - 15) < 0.7, `${E[0].value} m`); assert.equal(E[1].kind, 'bank'); assert.ok(E[1].points >= E[0].points && skillPay(E[1].points) > 0);
});

test('a hop, a roll and a fall on its roof are none; a crash loses the lot', () => {
  const S = new Skills(), v = car(); go(S, v, 1); go(S, v, 0.2, () => wheels(v, false)); assert.equal(last(go(S, v, 5, () => wheels(v, true))).length, 0);
  go(S, v, 1, () => wheels(v, false)); v.up.y = -0.9; assert.equal(last(go(S, v, 5, () => wheels(v, true))).length, 0); v.up.y = 1; go(S, v, 1); go(S, v, 0.8, () => wheels(v, false)); go(S, v, 1, () => wheels(v, true)); v.impact = 3; assert.equal(last(go(S, v, 0.1))[0].kind, 'lost'); v.impact = 0; assert.equal(last(go(S, v, 6)).length, 0);
});

test('a slide is a drift while it is held; straight on, backwards and standing are not', () => {
  const S = new Skills(), v = car(), turn = (deg) => () => { const a = deg / 57.3; v.fwd.x = Math.sin(a); v.fwd.z = Math.cos(a); }; assert.equal(last(go(S, v, 3, turn(4))).length, 0); const live = go(S, v, 2.5, turn(30)); assert.ok(live.some((e) => e.now && e.kind === 'drift')); const E = last(go(S, v, 5, turn(0))); assert.equal(E[0].kind, 'drift'); assert.ok(E[0].value > 30 && E[0].value < 60, `${E[0].value} m`);
  assert.equal(last(go(S, v, 6, turn(180))).length, 0); v.vel.z = 0.3; assert.equal(last(go(S, v, 6, turn(60))).length, 0);
});

test('two wheels, a steep climb, a deep ford and a close pass each count', () => {
  let S = new Skills(), v = car(); go(S, v, 2, () => { wheels(v, true, false, true, false); v.up.y = 0.8; }); let E = last(go(S, v, 1, () => { wheels(v, true); v.up.y = 1; })); assert.equal(E[0].kind, 'tilt'); assert.ok(Math.abs(E[0].value - 30) < 2);
  S = new Skills(); v = car(); v.vel.z = 3; go(S, v, 3, () => { v.fwd.y = Math.sin(31 / 57.3); v.vel.y = 1.8; }); E = last(go(S, v, 2, () => { v.fwd.y = 0; v.vel.y = 0; })); assert.equal(E[0].kind, 'climb'); assert.ok(Math.abs(E[0].value - 31) < 0.5);
  S = new Skills(); v = car(); v.vel.z = 4; go(S, v, 4, (q, t) => { v.waterDepth = 0.8 * Math.sin(t / 4 * Math.PI); }); E = last(go(S, v, 2, () => { v.waterDepth = 0; })); assert.equal(E[0].kind, 'ford'); assert.ok(Math.abs(E[0].value - 80) < 2);
  S = new Skills(); v = car(); v.vel.z = 30; const other = { id: 5, x: 2.3, z: 60, vx: 0, vz: -20, l: 2.2, w: 0.9 }; E = last(go(S, v, 3, () => { other.z -= 20 / 60; }, () => [other])); assert.equal(E[0].kind, 'close'); assert.ok(Math.abs(E[0].value - 50) < 3, `${E[0].value} cm`);
});

test('one after another they are worth more, the same over and over less, and put somewhere else none goes on', () => {
  const S = new Skills(), v = car(), P = []; for (let i = 0; i < 3; i++) { go(S, v, 0.8, () => wheels(v, false)); P.push(...last(go(S, v, 1, () => wheels(v, true)))); } assert.deepEqual(P.map((e) => e.kind), ['jump', 'jump', 'jump']); assert.ok(P[0].points > P[1].points && P[1].points > P[2].points); const B = last(go(S, v, 5)); assert.equal(B[0].chain, 3); assert.equal(B[0].points, Math.round(P.reduce((a, e) => a + e.points, 0) * 2));
  go(S, v, 0.5, () => wheels(v, false)); v.pos.x += 800; assert.equal(last(go(S, v, 5, () => wheels(v, true))).length, 0);
});

test('the book adds up what is driven, keeps the best of each, and gives a badge once', () => {
  const d = {}, L = new Logbook(d, () => new Date(2026, 11, 28)); let E = []; for (let i = 0; i < 1000; i++) E.push(...L.drive(100, { truck: 'thar', world: 'wilds', surf: 'mud', night: i > 900, secs: 5 })); assert.equal(Math.round(L.total), 100000); assert.equal(E.filter((e) => e.badge === 'km100').length, 1); assert.equal(Math.round(d.on.mud), 100000); assert.ok(d.night > 9000 && d.night < 10000);
  assert.equal(L.mark('jump', 12, { truck: 'thar', map: 'Mudwater' }).filter((e) => e.badge).length, 1); assert.equal(L.mark('jump', 11).length + 0, L.mark('jump', 11).length); assert.equal(d.best.jump.v, 12); assert.ok(L.mark('jump', 14).some((e) => e.record === 'jump')); L.mark('close', 80); L.mark('close', 40); L.mark('close', 60); assert.equal(d.best.close.v, 40);
  const again = new Logbook(JSON.parse(JSON.stringify(d)), () => new Date(2026, 11, 28)); assert.equal(Math.round(again.total), 100000); assert.ok(again.d.badges.km100); assert.doesNotThrow(() => new Logbook({ km: 3, best: null, day: 'x' }));
});

test('three things a day: the same all day, others the next, each paid once and all three together', () => {
  assert.deepEqual(dayAsks('2026-12-28'), dayAsks('2026-12-28')); const seen = new Set(); for (let i = 0; i < 60; i++) { const A = dayAsks(dayKey(new Date(2026, 0, 1 + i))); assert.equal(new Set(A.map((a) => a.id)).size, 3); for (const a of A) { seen.add(a.id); assert.ok(a.goal > 0 && a.pay >= 400 && a.text.length > 8); } } assert.ok(seen.size >= 17, `${seen.size} kinds in two months`);
  let now = new Date(2026, 11, 28); const L = new Logbook({}, () => now), A = L.day(), paid = []; for (const a of A) { if (a.goal > 1 && !/best$/.test(a.count)) { assert.equal(L.toward(a.count, a.goal * 0.5).length, 0); } paid.push(...L.toward(a.count, a.goal)); } assert.equal(paid.filter((e) => e.challenge).length, 3); assert.equal(paid.at(-1).pay, ALL_THREE); assert.equal(L.toward(A[0].count, 1e6).length, 0); assert.ok(L.day().every((a) => a.paid)); now = new Date(2026, 11, 29); assert.ok(L.day().every((a) => !a.paid && a.n === 0)); assert.equal(L.d.count.day, 1);
});

test('every badge can be had, and says how far along it is', () => { const L = new Logbook({}); for (const b of BADGES) { const [have, of] = b.of(L.d); assert.ok(have === 0 && of > 0 && b.name && b.text && b.icon, b.id); } assert.equal(new Set(BADGES.map((b) => b.id)).size, BADGES.length); assert.ok(Object.values(SKILLS).every((s) => s.points(s.lower ? 50 : s.least + 1) > 0)); });
