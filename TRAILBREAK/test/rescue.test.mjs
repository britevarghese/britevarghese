// Rescue calls (game/Rescue.js): where somebody can have got stuck, that they do get stuck there by their own wheels, and that a winch has them out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { findSpot, Bogged, isOut, KINDS, CARS, chance, someone, countryOf } from '../src/game/Rescue.js';
import { WORLDS, useWorld } from '../src/world/maps/world.js';
import { Vehicle, simulate } from '../src/physics/Vehicle.js';
import { V3 } from '../src/physics/math.js';
import { truckSpec } from '../src/physics/trucks.js';
import { SURFACE, SURFACES } from '../src/physics/Surfaces.js';
import { bogPatch } from './grounds.mjs';

/** A firm track along z, 5 m wide, mud as soft as a bog's to one side of it and firm ground to the other, trees here and there. */
const country = () => { const g = bogPatch(3.4, 3.4, 1e9), mud = g.surfaceAt, firm = (x) => x < 2.6 && x > -20; const deform = g.deform, shove = g.shove; return Object.assign(g, { surfaceAt: (x, z) => (firm(x) ? SURFACES[SURFACE.GRAVEL] : mud(x, z)), softness: (x) => (firm(x) ? 1 : 3.4), deform: (x, ...a) => (firm(x) ? 0 : deform(x, ...a)), shove: (x, ...a) => (firm(x) ? 0 : shove(x, ...a)), water: () => -100, treesNear: (x, z, r, out) => { for (const t of [{ x: 7, z: 300 }, { x: -6, z: 420 }]) if (Math.hypot(t.x - x, t.z - z) < r) out.push(t); return out; } }); };
const TRACK = [{ name: 'Bog Road', width: 5, hard: 2, points: Array.from({ length: 200 }, (_, i) => [0, i * 10]) }];

test('a place beside the track in the soft, in reach and clear of the trees; beside it on the firm for a breakdown', () => {
  const W = country(), r = chance(3); for (let i = 0; i < 40; i++) {
    const s = findSpot(W, TRACK, { x: 0, z: 0, least: 250, most: 900 }, r); assert.ok(s && Math.abs(s.x) > 4.5 && Math.abs(s.x) < 13, JSON.stringify(s)); const d = Math.hypot(s.tx, s.tz); assert.ok(d >= 250 && d <= 900); assert.equal(W.treesNear(s.x, s.z, 3.3, []).length, 0); assert.equal(s.on, 'Bog Road');
  }
  assert.equal(findSpot({ ...W, surfaceAt: () => SURFACES[SURFACE.ROAD] }, TRACK, { x: 0, z: 0 }, r), null); const b = findSpot({ ...W, surfaceAt: () => SURFACES[SURFACE.GRAVEL] }, TRACK, { x: 0, z: 0, soft: false }, r); assert.ok(b && Math.abs(Math.abs(b.x) - 4.4) < 0.01); assert.equal(findSpot(W, [], { x: 0, z: 0 }, r), null);
});

test('driven into it, it stays there; a winch on the track has it out, with a pull a winch has', () => {
  const W = country(); W.surfaceAt(8, 0); let B = null; for (const id of ['ranger', 'gecko', 'drover', 'wrangler']) { const q = new Bogged(W, { x: 8.5, z: 40 + 30 * (B ? 1 : 0), yaw: 0.5 }, id); let s; while (!(s = q.step(1 / 60))); if (s === 'stuck') { B = q; break; } } assert.ok(B, 'one of four is stuck'); const v = B.v, from = { x: v.pos.x, z: v.pos.z }; assert.ok(Math.max(...v.wheels.map((w) => w.sink || 0)) > 0.12); assert.equal(isOut(v, W, from), false); for (let i = 0; i < 90; i++) B.rest(1 / 60); assert.ok(Math.hypot(v.pos.x - from.x, v.pos.z - from.z) < 0.6, 'it stays where it is left'); B.dig(); for (let i = 0; i < 30; i++) B.rest(1 / 60);
  const me = new Vehicle(truckSpec('wrangler')); me.place(W, -13, from.z, Math.PI / 2); me.dt.start?.(); const at = (V, p) => { const q = new V3(); V.toWorld(p, q); return q; }, h = v.spec.hull[0], z0 = v.spec.cgZ || 0, vec = (x, y, z) => { const q = new V3(); q.x = x; q.y = y; q.z = z; return q; };
  const hook = [h.c[2] + h.h[2] - z0, h.c[2] - h.h[2] - z0].map((z) => vec(0, h.c[1] - h.h[1] + 0.12 - v.spec.cgHeight, z)).sort((a, b) => Math.abs(at(v, a).x) - Math.abs(at(v, b).x))[0]; assert.ok(me.attachWinch('truck', at(v, hook), 'sos', hook)); let t = 0, carry = 0, most = 0; const A = me.winch; A.motor = 1;
  for (; t < 60 && A.attached && A.len > 1.4 && !isOut(v, W, from, { tx: 0, tz: from.z, fx: 0, fz: 1 }); t += 1 / 60) { A.anchor.copy(at(v, hook)); A.anchorVel = v.vel; v.pulls = [{ local: hook, target: at(me, A.fairlead), targetVel: me.vel, len: A.len, rope: me.spec.winch, tension: A.tension }]; carry = simulate(me, { throttle: 0, brake: 0, steer: 0, handbrake: 1, hold: 1 }, W, 1 / 60, carry); B.rest(1 / 60); most = Math.max(most, A.tension); }
  assert.ok(Math.hypot(v.pos.x - from.x, v.pos.z - from.z) > 2.2, `moved ${Math.hypot(v.pos.x - from.x, v.pos.z - from.z).toFixed(1)} m in ${t.toFixed(0)} s`); assert.ok(most > 3000 && most < 60000, `${most} N`);
});

test('there is something to say for each of them, and a truck for every country', () => { for (const K of Object.values(KINDS)) { assert.ok(K.call.length && K.here.length && K.done.length); assert.ok([...K.call, ...K.here, ...K.done].every((s) => s.length < 90 && /[.?!]$/.test(s))); } for (const L of Object.values(CARS)) for (const id of L) assert.ok(truckSpec(id).name); });

test('on every map there is somebody who could call, with a name and a truck (the quarry, the savanna, the high pass and Ultra Pro had none)', () => {
  let n = 0; for (const w of Object.keys(WORLDS)) for (const R of useWorld(w)) { n++; assert.ok(CARS[countryOf(R.id)]?.length >= 3, `no trucks on ${R.id}`); const S = someone(R.id, 'visitor', null, 0.37); assert.ok(S.look && S.called, R.id); } assert.ok(n >= 33, `${n} maps`);
});
