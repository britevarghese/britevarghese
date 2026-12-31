// The scout drone (game/Drone.js): it goes where it is flown, keeps off the ground and the trees, and always gets home.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Drone, meets, BATTERY, REACH, CEILING, CHARGE } from '../src/game/Drone.js';

const none = { ahead: 0, turn: 0, rise: 0 }, flat = { ground: () => 100, trunks: () => [] }, DT = 1 / 60;
const up = (land, y = 101.8) => { const d = new Drone(land); assert.ok(d.launch(0, y, 0, 0)); for (let i = 0; i < 180 && d.state !== 'fly'; i++) d.step(DT, none); assert.equal(d.state, 'fly'); return d; };
const until = (d, c, s, stop) => { let t = 0; for (; t < s; t += DT) { d.step(DT, c); if (stop?.(d)) break; } return t; };

test('it rises, flies ahead, turns the way it is told, stops when let go of, and holds its height', () => {
  const d = up(flat); until(d, { ahead: 1, turn: 0, rise: 0 }, 5); assert.ok(d.p.z > 35 && Math.abs(d.p.x) < 0.01, `${d.p.x} ${d.p.z}`); until(d, { ahead: 0, turn: 1, rise: 0 }, 1); assert.ok(d.yaw < -1, `to the right: ${d.yaw}`);
  until(d, none, 3); const { x, y, z } = d.p; until(d, none, 5); assert.ok(Math.hypot(d.p.x - x, d.p.y - y, d.p.z - z) < 0.01); until(d, { ahead: 0, turn: 0, rise: 1 }, 60); assert.ok(d.p.y > 200 && d.p.y < 100 + CEILING + 4, `height ${d.p.y - 100}`);
});

test('it never goes into the ground, however it is flown at a hill', () => {
  const hill = { ground: (x, z) => 100 + 45 * Math.exp(-(((z - 120) / 45) ** 2)) + 3 * Math.sin(x / 7), trunks: () => [] }; for (const fast of [false, true]) { const d = up(hill); let least = 9; until(d, { ahead: 1, turn: 0.05, rise: -1, fast }, 25, (q) => { least = Math.min(least, q.p.y - hill.ground(q.p.x, q.p.z)); return q.state !== 'fly'; }); assert.ok(least > 0.4, `${least} m over it`); assert.ok(d.p.z > 100); }
});

test('it does not hit a tree: flown straight at one it stops, flown past a wood it finds its way', () => {
  const trunks = Array.from({ length: 160 }, (_, i) => ({ x: ((i * 37) % 80) - 40, z: 12 + ((i * 53) % 90), r: 0.3, y: 100 })); trunks.push({ x: 0, z: 25, r: 0.4, y: 100 }); const wood = { ground: () => 100, trunks: (x, z, r) => trunks.filter((t) => Math.hypot(t.x - x, t.z - z) < r + 1) };
  for (const turn of [0, 0.12, -0.2]) { const d = up(wood); let least = 9; until(d, { ahead: 1, turn, rise: 0, fast: true }, 14, (q) => { for (const t of trunks) least = Math.min(least, Math.hypot(t.x - q.p.x, t.z - q.p.z) - t.r); return false; }); assert.ok(least > 0.3, `${least} m from a trunk`); }
});

test('its radio reaches so far and no further; the picture goes before it does', () => {
  const d = up(flat); assert.ok(d.signal > 0.99); let most = 0; until(d, { ahead: 1, turn: 0, rise: 0, fast: true }, 60, (q) => { most = Math.max(most, q.away); return q.state !== 'fly'; }); assert.ok(most > REACH - 5 && most < REACH + 25, `${most}`); const far = new Drone(flat); far.p.x = REACH; assert.ok(far.signal < 0.35);
});

test('it comes home by itself in time, over what is between, and lands on the car, also one that has rolled away', () => {
  const ridge = { ground: (x, z) => 100 + 60 * Math.exp(-(((z - 200) / 30) ** 2)), trunks: () => [] };
  for (const car of [null, { x: 14, y: 101.8, z: -9 }]) { const d = up(ridge); until(d, { ahead: 1, turn: 0, rise: 1, fast: true }, 400, (q) => q.state !== 'fly'); assert.equal(d.state, 'home'); assert.equal(d.why, 'battery'); let least = 99; const step = () => d.step(DT, none, car); let t = 0; for (; t < 200 && d.flying; t += DT) { step(); if (d.away > 5) least = Math.min(least, d.p.y - ridge.ground(d.p.x, d.p.z)); }
    assert.equal(d.state, 'off', 'home'); assert.ok(d.charge > 0, `${d.charge.toFixed(1)} s left`); assert.ok(least > 1, `${least} over the ridge`); assert.ok(Math.hypot(d.p.x - (car?.x ?? 0), d.p.z - (car?.z ?? 0)) < 1); }
  const d = up(flat); until(d, { ahead: 1, turn: 0, rise: 0 }, 6); d.recall(); assert.equal(d.why, ''); assert.ok(until(d, none, 60, (q) => !q.flying) < 25);
});

test('it charges in the car, and does not go up empty', () => {
  const d = new Drone(flat); d.charge = BATTERY * 0.1; assert.equal(d.launch(0, 101, 0, 0), false); until(d, none, BATTERY * 0.9 / CHARGE + 1); assert.equal(d.charge, BATTERY); assert.ok(d.launch(0, 101, 0, 0)); assert.equal(d.launch(0, 101, 0, 0), false);
});

test('what it looks at: where on the ground', () => { const g = (x, z) => (z > 50 ? 20 : 0), m = meets(g, 0, 30, 0, 0, -Math.SQRT1_2, Math.SQRT1_2); assert.ok(Math.abs(m.z - 30) < 0.05 && Math.abs(m.x) < 1e-6); assert.ok(Math.abs(meets(g, 0, 10, 0, 0, 0, 1).z - 50) < 0.1); assert.equal(meets(g, 0, 30, 0, 0, 0.3, 0.95), null); });

test('flown into the crown of a tree it climbs over it; told to go down it passes under', () => {
  const T = [{ x: 0.6, z: 40, r: 0.3, y: 100, h: 18 }], wood = { ground: () => 100, trunks: (x, z, r) => T.filter((t) => Math.hypot(t.x - x, t.z - z) < r + 1) }; const crown = (q) => Math.hypot(q.p.x - 0.6, q.p.z - 40) < 2.6 && q.p.y > 106 && q.p.y < 117.5;
  const d = up(wood); until(d, { ahead: 0, turn: 0, rise: 1 }, 1.4); assert.ok(d.p.y > 108 && d.p.y < 114, `${d.p.y}`); let into = 0; until(d, { ahead: 1, turn: 0, rise: 0 }, 14, (q) => { if (crown(q)) into++; return q.p.z > 55; }); assert.ok(d.p.z > 55, `past it: ${d.p.z}`); assert.equal(into, 0, 'not through its leaves');
  const e = up(wood); until(e, { ahead: 0, turn: 0, rise: -1 }, 2); until(e, { ahead: 1, turn: 0.02, rise: -0.01 }, 9, (q) => q.p.z > 55); assert.ok(e.p.y < 104, `${e.p.y}`); assert.ok(e.p.z > 50, `${e.p.z}`);
});
