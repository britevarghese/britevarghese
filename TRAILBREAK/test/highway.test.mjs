// Cape Meridian (world/maps/meridian.js), built: its roads are smooth and level enough for 280 km/h, its bridges carry a car, its barriers stop one,
// its traffic keeps its lanes, and its police come, are lost, and catch (game/Traffic.js, Pursuit.js, Racer.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { generateRegionWith, seamsFor } from '../src/world/BigWorldGen.js';
import { World } from '../src/world/World.js';
import { landform } from '../src/world/WorldGen.js';
import { regionById, useWorld, WORLD_DEFS } from '../src/world/maps/world.js';
import { MERIDIAN } from '../src/world/maps/meridian.js';
import { memoGround } from '../src/world/Memo.js';
import { stations, aside, viaductTop } from '../src/world/Highway.js';
import { Vehicle, simulate } from '../src/physics/Vehicle.js';
import { truckSpec } from '../src/physics/trucks.js';
import { SURFACE, SURFACES } from '../src/physics/Surfaces.js';
import { Racer, raceLine, holds } from '../src/game/Racer.js';
import { Traffic, network, laneAt, place } from '../src/game/Traffic.js';
import { Pursuit, trapsOn, HIDE } from '../src/game/Pursuit.js';
import { racesFor } from '../src/game/Races.js';

const CARS = JSON.parse(fs.readFileSync(new URL('../public/assets/traffic/cars.json', import.meta.url), 'utf8'));
useWorld('highway');
const R = regionById('meridian'), data = await generateRegionWith('meridian', seamsFor('meridian', new Map()), { yieldEvery: 1e9 }), W = new World({ ...data, map: R.map, farHeight: landform(R.map).farHeight }), G = memoGround(W), NET = network(W.data.trails, MERIDIAN.highway.routes);
const seeded = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, road = (n) => W.data.trails.find((t) => t.name === n);
/** A car as the others on the road see it. */
const bodyOf = (v) => { const h = v.spec.hull[0].h; return { id: 1, l: h[2], w: h[0], mass: v.spec.mass, spheres: v.hullSpheres, pos: v.pos, quat: v.quat, vel: v.vel, x: v.pos.x, y: v.pos.y, z: v.pos.z, vx: v.vel.x, vz: v.vel.z, yaw: Math.atan2(v.fwd.x, v.fwd.z) }; };

test('its roads: tarmac all the way across, no step in them, no steeper than they may be', () => {
  for (const t of W.data.trails) {
    const P = stations(t.points, 2), fast = t.lanes >= 4; let step = 0, steep = 0, bare = 0;
    for (const o of [-0.6, 0, 0.6]) { const H = P.map((p) => W.height(...aside(p, o * t.width))); for (let i = 2; i < H.length; i++) step = Math.max(step, Math.abs(H[i] - 2 * H[i - 1] + H[i - 2])); for (let i = 6; i < H.length; i++) steep = Math.max(steep, Math.abs(H[i] - H[i - 6]) / 12); for (const p of P) if (W.surfaceAt(...aside(p, o * t.width)).name !== 'road') bare++; }
    assert.ok(step < (fast ? 0.09 : 0.28), `${t.name}: a step of ${(step * 100).toFixed(0)} cm`); assert.ok(steep < (fast ? 0.065 : 0.17), `${t.name}: ${(steep * 100).toFixed(0)}%`); assert.ok(bare <= 3, `${t.name}: ${bare} places not tarmac`);
    // (nothing stands on it, and no water)
    const n = []; for (const p of P) { W.treesNear(p.x, p.z, t.width, n); for (const q of n) assert.ok(Math.hypot(q.x - p.x, q.z - p.z) > t.width * 0.98, `${t.name}: something at ${Math.round(q.x)}, ${Math.round(q.z)}`); assert.ok(W.water(p.x, p.z) < W.height(p.x, p.z) - 0.3, `${t.name}: water at ${Math.round(p.x)}, ${Math.round(p.z)}`); }
  }
});

test('the bridge is over the bay and carries a car across; its walls keep one in', () => {
  const V = W.viaducts.find((v) => v.name === 'Bay Bridge'), m = V.pts[Math.floor(V.pts.length / 2)]; assert.ok(m[2] - W.terrain(m[0], m[1]) > 30 && Math.abs(W.height(m[0], m[1]) - m[2]) < 0.05); assert.equal(viaductTop(W.viaducts, m[0] + 60, m[1]), -Infinity);
  // (steered at the wall at 110 km/h: along it, not through it)
  const v = new Vehicle(truckSpec('c8')); v.damage.setLevel('cosmetic'); const a = V.pts[20], b = V.pts[22], yaw = Math.atan2(b[0] - a[0], b[1] - a[1]); v.place(W, a[0], a[1], yaw + 0.22); v.vel.copy(v.fwd).scale(30); for (const w of v.wheels) w.omega = 30 / v.spec.tyre.radius; let far = 0, low = 1e9;
  for (let i = 0; i < 5 * 480; i++) { v.step({ throttle: 0.3, brake: 0, steer: 0, handbrake: 0, analogSteer: true }, W); let d = 1e9; for (let k = 1; k < V.pts.length; k++) { const p = V.pts[k - 1], q = V.pts[k], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, t = Math.max(0, Math.min(1, ((v.pos.x - p[0]) * (q[0] - p[0]) + (v.pos.z - p[1]) * (q[1] - p[1])) / l / l)); d = Math.min(d, Math.hypot(v.pos.x - p[0] - (q[0] - p[0]) * t, v.pos.z - p[1] - (q[1] - p[1]) * t)); } far = Math.max(far, d); low = Math.min(low, v.pos.y - W.terrain(v.pos.x, v.pos.z)); }
  assert.ok(far < V.half + 0.4, `${far.toFixed(1)} m from the middle of a deck ${V.half} m to its edge`); assert.ok(low > 8, 'still up there'); assert.ok(v.vel.length() > 14 && v.up.y > 0.9, 'and driving on');
});

test('a driver takes a Corvette round the whole ring in little over five minutes and touches nothing', { timeout: 120000 }, () => {
  const v = new Vehicle(truckSpec('c8')); v.damage.setLevel('cosmetic'); const lat = holds(v, SURFACES[SURFACE.ROAD]), line = raceLine(NET[0].P.map((p) => [p.x, p.z]), { lat, brake: lat * 0.6, room: 2, loop: true }), D = new Racer(v, line); v.place(G, line[0].x, line[0].z, Math.atan2(line[0].tx, line[0].tz)); D.seek(true); v.dt.start?.();
  let c = 0, t = 0, round = 0, was = 0, off = 0; for (; t < 420 && !round; t += 1 / 60) { c = simulate(v, D.drive(1 / 60), G, 1 / 60, c, 24); off = Math.max(off, D.off); if (was > line.length * 0.9 && D.at < line.length * 0.1) round = t; was = D.at; }
  assert.ok(round > 240 && round < 380, `${t.toFixed(0)} s`); assert.ok(off < 5, `${off.toFixed(1)} m off its line`); assert.equal(v.damage.dents?.length || 0, 0);
});

test('its races can be driven: gates on the roads (and on the bridge, not under it), their medals in order', () => {
  const L = racesFor(W); assert.ok(L.length >= 9 && L.filter((e) => e.heat).length === 3); for (const e of L) { assert.ok(e.par.gold < e.par.silver && e.par.silver < e.par.bronze, e.id); for (const g of e.gates) { assert.ok(Math.abs(g.y - W.height(g.x, g.z)) < 0.3, `${e.id}: a gate ${(g.y - W.height(g.x, g.z)).toFixed(1)} m off the road`); assert.equal(W.surfaceAt(g.x, g.z).name, 'road', `${e.id}: a gate off the road`); } }
  assert.ok(Math.abs(L.find((e) => e.id === 'meridianring').length - 21000) < 900);
});

test('the traffic keeps to its lanes and its distance for five minutes, waits at the junctions, and one that is hit slides and stops', () => {
  const T = new Traffic({ world: W, roads: NET, cars: CARS, most: 24, rand: seeded(5) }), ring = NET[0], eye = {}; let s = 400, off = 0, seen = 0, close = 0;
  for (let i = 0; i < 300 * 30; i++) {
    s += 1; const p = place(ring, s); Object.assign(eye, { x: p.x, z: p.z, vx: p.tx * 30, vz: p.tz * 30 }); T.update(1 / 30, [eye]);
    if (i % 15 === 0) for (const c of T.cars) { seen++; if (Math.abs(c.o) > c.r.width + 1) off++; for (const d of T.cars) if (d !== c && d.r === c.r && d.dir === c.dir && Math.hypot(c.x - d.x, c.z - d.z) < c.l + d.l - 0.6 && Math.abs(c.o - d.o) < 1.2) close++; }
  }
  assert.ok(T.cars.length > 18, `${T.cars.length} cars`); assert.ok(off / seen < 0.01, `${off} of ${seen} off the road`); assert.ok(close / seen < 0.004, `${close} of ${seen} into another`);
  const c = T.cars.find((q) => q.r === ring && !q.free), v = c.v, B = { x: c.x - Math.sin(c.yaw) * (c.l + 2.2), z: c.z - Math.cos(c.yaw) * (c.l + 2.2), y: c.y, yaw: c.yaw + 0.2, vx: Math.sin(c.yaw) * (v + 16), vz: Math.cos(c.yaw) * (v + 16), l: 2.3, w: 1, mass: 1700 };
  T.meet(c, B); assert.ok(c.free && Math.hypot(c.free.vx, c.free.vz) > v + 4, 'shoved on'); for (let i = 0; i < 900; i++) T.update(1 / 30, [{ x: c.x, z: c.z, vx: 0, vz: 0 }]); assert.ok(!c.free || c.still > 1, 'and at rest'); assert.ok(Math.abs(c.o) < 40);
  for (const r of NET.slice(1)) assert.ok(r.ends.every(Boolean), `${r.name}: comes to a road at both ends`);
});

/** A drive with the police about: what they told of, and how it ended. */
function chase({ car = 'c8', kmh = 160, secs = 60, heat = 0, stop = Infinity, s0 = null }) {
  const traps = trapsOn(W, NET), r = NET[0], v = new Vehicle(truckSpec(car)); v.damage.setLevel('sim'); const lat = holds(v, SURFACES[SURFACE.ROAD]), line = raceLine(r.P.map((p) => [p.x - p.tz * r.width * 0.5, p.z + p.tx * r.width * 0.5]), { lat, brake: lat * 0.6, loop: true, top: kmh / 3.6 }), i0 = Math.round(((s0 ?? traps[0].s - 600)) / 5); v.place(G, line[i0].x, line[i0].z, Math.atan2(line[i0].tx, line[i0].tz)); v.dt.start?.();
  const told = [], D = new Racer(v, line); let t = 0, c = 0, max = 0; const P = new Pursuit({ world: G, roads: NET, spots: traps, rand: seeded(11), on: (w, m) => told.push([w, t, m]) });
  for (; t < secs; t += 1 / 60) { const near = P.units.map((u) => P.body(u)), k = D.drive(1 / 60, near.filter((b) => !b.siren), { room: 9, cap: t > stop ? 0 : kmh / 3.6 }); if (t > stop) { k.throttle = 0; k.brake = v.vel.dot(v.fwd) > 1 ? 0.7 : 0; k.hold = 1; } v.others = near.filter((b) => Math.hypot(b.x - v.pos.x, b.z - v.pos.z) < 14); c = simulate(v, k, G, 1 / 60, c, 24); if (heat && t < 0.03) P.start(heat, 'test'); const B = bodyOf(v); P.update(1 / 60, { ...B, v, body: B }, []); P.gone.length = 0; max = Math.max(max, P.units.filter((u) => u.role === 'chase').length); for (const u of P.units) assert.ok(Number.isFinite(u.v.pos.x + u.v.pos.y), 'theirs is somewhere'); }
  return { told, P, v, max, of: (w) => told.filter((q) => q[0] === w) };
}
test('a patrol clocks a car well over the limit and comes after it; one within it is left alone', { timeout: 120000 }, () => {
  const fast = chase({ secs: 40 }); assert.equal(fast.of('clocked').length, 1); assert.ok(fast.of('clocked')[0][2].kmh > 140); assert.ok(fast.of('chase').length === 1 && fast.P.active, 'after it still'); assert.deepEqual(chase({ kmh: 118, secs: 40 }).told, []);
});
test('stood still with one of them by you, you are caught and pay; they drive away', { timeout: 120000 }, () => {
  const r = chase({ secs: 75, stop: 34 }), got = r.of('caught'); assert.equal(got.length, 1); assert.ok(got[0][1] > 35 && got[0][2].fine >= 150); assert.equal(r.P.state, 'calm'); assert.ok(r.P.units.every((u) => !u.lights));
});
test('the hotter it is the more of them, with roadblocks and spikes; out of their sight long enough, you are away and paid', { timeout: 150000 }, () => {
  const r = chase({ car: 'supra', kmh: 215, secs: 75, heat: 4, s0: 9000 }); assert.ok(r.max >= 3, `${r.max} at once`); assert.ok(r.of('block').length >= 1 && r.of('block')[0][2].spikes);
  const P = new Pursuit({ world: G, roads: NET, spots: [], rand: seeded(3), on: (w, m) => { P.said = [w, m]; } }), e = { x: 0, y: 60, z: 3000, vx: 0, vz: 0, yaw: 0, l: 2.3, w: 1, mass: 1500 }; P.most = 0; P.start(2); P.t = 31; for (let t = 0; t < HIDE[2] + 4; t += 0.1) P.update(0.1, e, []); assert.equal(P.said[0], 'away'); assert.ok(P.said[1].pay > 500); assert.equal(P.state, 'calm');
  // (all of theirs wrecked and you standing there: no getting away, others come and find you)
  const said = [], Q = new Pursuit({ world: G, roads: NET, spots: [], rand: seeded(9), most: 2, on: (w) => said.push(w) }), at = place(NET[0], 9000, {}), still = { ...e, x: at.x + at.tz * -4, z: at.z - at.tx * -4, y: W.height(at.x, at.z) + 0.5, yaw: Math.atan2(at.tx, at.tz) }, b = { ...still, id: 1, spheres: [], pos: { x: still.x, y: still.y, z: still.z }, quat: { x: 0, y: 0, z: 0, w: 1 }, vel: { x: 0, y: 0, z: 0 } };
  Q.update(1 / 60, { ...still, v: { wheels: [], damage: { flat: [] } }, body: b }, []); Q.start(2); for (let i = 0; i < 60 * 60 && !said.includes('caught') && !said.includes('away'); i++) { if (i === 600) for (const u of Q.units) u.hurt = 9; Q.update(1 / 60, { ...still, v: { wheels: [], damage: { flat: [] } }, body: b }, []); }
  assert.ok(said.includes('caught') && !said.includes('away'), said.join(' '));
  // (towed away out of it: no pay for that)
  P.rest = 0; P.start(2); P.update(0.1, e, []); P.update(0.1, { ...e, x: 900 }, []); assert.equal(P.said[0], 'gone'); assert.equal(P.active, false);
});
test('its patrols stand on the verge by the road, and the world has what the game asks of it', () => {
  const T = trapsOn(W, NET); assert.ok(T.length > 15, `${T.length} places`); for (const s of T) { let d = 1e9; for (const r of NET) for (const p of r.P) d = Math.min(d, Math.hypot(p.x - s.x, p.z - s.z) - r.width); assert.ok(d > 1 && d < 9, `${d.toFixed(1)} m from the tarmac`); }
  assert.ok(WORLD_DEFS.highway.traffic && WORLD_DEFS.highway.police); for (const k of Object.keys(CARS)) assert.ok(fs.existsSync(new URL(`../public/assets/traffic/${k}.bin`, import.meta.url)), k); assert.ok(laneAt(NET[0], 1, 1) < laneAt(NET[0], 1, 0) && laneAt(NET[0], 1, 0) < 0 && laneAt(NET[0], -1, 0) > 0, 'everyone keeps right');
});
