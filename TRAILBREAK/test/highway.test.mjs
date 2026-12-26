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
import { stations, aside, viaductTop, coverOf } from '../src/world/Highway.js';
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
  const traps = trapsOn(W, NET), r = NET[0], v = new Vehicle(truckSpec(car)); v.damage.setLevel('sim'); const lat = holds(v, SURFACES[SURFACE.ROAD]), line = raceLine(r.P.map((p) => [p.x - p.tz * r.width * 0.5, p.z + p.tx * r.width * 0.5]), { lat, brake: lat * 0.6, loop: true, top: kmh / 3.6 }), at0 = place(r, ((s0 ?? traps[0].s - 600) + r.L) % r.L, {}), i0 = line.reduce((b, p, i) => (Math.hypot(p.x - at0.x, p.z - at0.z) < Math.hypot(line[b].x - at0.x, line[b].z - at0.z) ? i : b), 0); v.place(G, line[i0].x, line[i0].z, Math.atan2(line[i0].tx, line[i0].tz)); v.dt.start?.();
  const told = [], D = new Racer(v, line); let t = 0, c = 0, max = 0; const P = new Pursuit({ world: G, roads: NET, spots: traps, rand: seeded(11), on: (w, m) => told.push([w, t, m]) });
  for (; t < secs; t += 1 / 60) { const near = P.units.map((u) => P.body(u)), k = D.drive(1 / 60, near.filter((b) => !b.siren), { room: 9, cap: t > stop ? 0 : kmh / 3.6 }); if (t > stop) { k.throttle = 0; k.brake = v.vel.dot(v.fwd) > 1 ? 0.7 : 0; k.hold = 1; } v.others = near.filter((b) => Math.hypot(b.x - v.pos.x, b.z - v.pos.z) < 14); c = simulate(v, k, G, 1 / 60, c, 24); if (heat && t < 0.03) P.start(heat, 'test'); const B = bodyOf(v); P.update(1 / 60, { ...B, v, body: B }, [], Infinity); P.gone.length = 0; max = Math.max(max, P.units.filter((u) => u.role === 'chase').length); for (const u of P.units) assert.ok(Number.isFinite(u.v.pos.x + u.v.pos.y), 'theirs is somewhere'); }
  return { told, P, v, max, of: (w) => told.filter((q) => q[0] === w) };
}
test('a patrol clocks a car well over the limit and comes after it; one within it is left alone', { timeout: 120000 }, () => {
  // (out on the flats, where there is a view: up the coast one going much faster than they like may well be out of sight in half a minute)
  const flats = trapsOn(W, NET).find((t) => t.x > 2990 && Math.abs(t.z) < 800), s0 = flats.s - 600, fast = chase({ secs: 40, s0 }); assert.equal(fast.of('clocked').length, 1); assert.ok(fast.of('clocked')[0][2].kmh > 140); assert.ok(fast.of('chase').length === 1 && fast.P.active, `after it still: ${fast.told.map((q) => `${q[0]} ${q[1].toFixed(1)}`).join(', ')}`); assert.deepEqual(chase({ kmh: 118, secs: 40, s0 }).told, []);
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

const { Officer, LINES, heading, atWindow } = await import('../src/game/Officer.js');
const { WindowStop, beside } = await import('../src/game/WindowStop.js');
const { isLook } = await import('../src/game/Looks.js');

test('an officer knows what they have seen, a moment late, and nothing they have not seen or been told', () => {
  const o = new Officer(3, seeded(5)), E = { x: 0, z: 0, vx: 40, vz: 0, yaw: Math.PI / 2 }; assert.equal(o.guess(), null, 'nothing yet');
  o.watch(1 / 60, true, E, null); assert.equal(o.guess(), null, 'not at once'); for (let i = 0; i < 90; i++) { E.x += 40 / 60; o.watch(1 / 60, true, E, null); }
  assert.ok(Math.abs(o.known.x - (E.x - 40 * o.react)) < 2 && o.react > 0.3, 'as it was a moment ago'); assert.ok(Math.abs(o.guess().x - E.x) < 8, 'but they reckon with that');
  // (round a corner, out of sight: they go on thinking of it where it was going, for a moment and no longer; the radio puts them right)
  const lost = o.guess().x; for (let i = 0; i < 600; i++) { E.z += 40 / 60; o.watch(1 / 60, false, E, null); } assert.ok(o.guess().x - lost < 60 && Math.abs(o.guess().z) < 1); o.watch(1 / 60, false, E, { at: 99, x: E.x, z: E.z, vx: 0, vz: 40 }); assert.ok(Math.abs(o.guess().z - E.z) < 60);
});
test('officers are not alike; speed and knocks frighten them, and it passes', () => {
  const all = Array.from({ length: 24 }, (_, n) => new Officer(n, seeded(n + 1))), spread = (f) => Math.max(...all.map(f)) - Math.min(...all.map(f)); assert.ok(spread((o) => o.skill) > 0.4 && spread((o) => o.nerve) > 0.6 && spread((o) => o.dare(true, 1)) > 8);
  for (const o of all) { assert.ok(isLook(o.look) && o.called); assert.ok(o.dare(true, 5) * 3.6 < 275 && o.dare(true, 1) * 3.6 > 140, `${(o.dare(true, 5) * 3.6).toFixed(0)} km/h at most`); assert.ok(o.dare(false, 1) < 0.8 * o.dare(true, 1), 'slower on a small road'); }
  const o = all[1], was = o.dare(true, 2); o.feel(1 / 60, 40, false, 5, 60); assert.ok(o.fear > 0.3 && o.stun > 0.2 && o.dare(true, 2) < was * 0.95); for (let i = 0; i < 60 * 40; i++) o.feel(1 / 60, 20, false, 0, 60); assert.ok(o.fear < 0.05 && o.stun === 0);
});
test('what an officer says is about the car, not about who drives it, and fits what is going on', () => {
  for (const L of Object.values(LINES)) for (const t of L) assert.ok(!/\b(he|she|him|her|his|hers)\b/i.test(t), t); assert.equal(heading(0, -1), 'north'); assert.equal(heading(1, 0), 'east'); assert.equal(heading(0, 1), 'south');
  const o = new Officer(0, seeded(2)), t = o.say('start', { car: 'GT-R', kmh: 180, road: 'the Bay Bridge', way: 'north' }); assert.ok(!/[{}]/.test(t), t); const w = atWindow(o, { kmh: 187, limit: 130, fine: '$300', level: 2 }); assert.equal(w.length, 3); assert.ok(w[1].includes('187 in a 130') && w[2].includes('$300'));
});
test('the one who caught you walks to your window, round the cars and not through them, speaks, and walks back', () => {
  const box = (c, p, m = 0) => { const s = Math.sin(c.yaw), k = Math.cos(c.yaw), dx = p.x - c.x, dz = p.z - c.z; return Math.abs(dx * k - dz * s) < c.w + m && Math.abs(dx * s + dz * k) < c.l + m; };
  for (const [bx, bz, turn, side] of [[0, -9, 0, 1], [2.6, -8, 0.2, 1], [-2.8, -7.5, -0.2, 1], [0, -9, 0, -1], [2.8, -1, 0, 1]]) for (const yaw of [0, 2.1]) {
    const you = { x: 10, z: 20, yaw, w: 0.95, l: 2.3, door: 0.1, side, vx: 0, vz: 0 }, s = Math.sin(yaw), k = Math.cos(yaw), car = { x: 10 + k * bx + s * bz, z: 20 - s * bx + k * bz, yaw: yaw + turn, w: 0.9, l: 2.2, door: 0, side: -1 };
    const S = new WindowStop(new Officer(4, seeded(7)), car, you, { kmh: 160, limit: 130, fine: '$150', level: 1 }), said = [], ev = []; let through = 0; for (let t = 0; t < 70 && S.phase !== 'gone'; t += 1 / 60) { const e = S.update(1 / 60, you); if (e) ev.push(e); if (e === 'talk') { said.push(S.line.text); const at = beside(you, side, 0.62, you.door); assert.ok(Math.hypot(S.who.x - at.x, S.who.z - at.z) < 0.6, 'at the window'); } if (box(you, S.who, -0.05) || box(car, S.who, -0.05)) through++; }
    assert.deepEqual(ev, ['talk', 'talk', 'talk', 'done', 'in'], `${bx},${bz}: ${ev}`); assert.equal(said.length, 3); assert.equal(through, 0, `through a car at ${bx},${bz}`);
  }
  // (driven off before they are done: they shout, run back, and it goes on)
  const you = { x: 0, z: 0, yaw: 0, w: 0.95, l: 2.3, door: 0.1, side: 1, vx: 0, vz: 0 }, S = new WindowStop(new Officer(4, seeded(7)), { x: 0, z: -9, yaw: 0, w: 0.9, l: 2.2, door: 0, side: -1 }, you, { kmh: 160, limit: 130, fine: null, level: 1 }), ev = []; for (let t = 0; t < 14; t += 1 / 60) { if (t > 4) { you.vz = 12; you.z += 0.2; } const e = S.update(1 / 60, you); if (e) ev.push(e); } assert.deepEqual(ev.filter((e) => e !== 'talk'), ['ran', 'in']);
});

const { PEAK, VIEWS } = await import('../src/world/maps/meridian.js');
const { vistaAt, lay } = await import('../src/ui/Vista.js');
const trail = (n) => stations(W.data.trails.find((t) => t.name === n).points, 4);

test('the Observatory road climbs to the top of the map: a level terrace, and nothing near it as high', () => {
  const P = trail('Observatory Road'), h = P.map((p) => W.height(p.x, p.z)); assert.ok(h.at(-1) - h[0] > 320 && Math.abs(h.at(-1) - PEAK.y) < 1, `${h[0].toFixed(0)} to ${h.at(-1).toFixed(0)} m`);
  for (let i = 5; i < h.length; i++) assert.ok(h[i] - h[i - 5] < 0.135 * (P[i].s - P[i - 5].s) + 0.4 && h[i] > h[i - 5] - 0.6, `up, and never too steep, at ${P[i].x.toFixed(0)}, ${P[i].z.toFixed(0)}`);
  for (let a = 0; a < 6.28; a += 0.2) for (const r of [10, 30, 50, 64]) if (r < 40 || Math.abs(a - 3.1) > 0.3) assert.ok(Math.abs(W.height(PEAK.x + Math.cos(a) * r, PEAK.z + Math.sin(a) * r) - PEAK.y) < 0.6, 'the terrace is level');
  let most = 0; for (let x = -4000; x <= 4000; x += 40) for (let z = -4000; z <= 4000; z += 40) most = Math.max(most, W.height(x, z)); assert.ok(most < PEAK.y + 2, `the highest ground is ${most.toFixed(0)} m`);
});
test('the roads over the mountain run on its side: not in a trench, not up on a bank', () => {
  for (const [n, most] of [['Summit Pass', 13], ['Observatory Road', 13]]) {
    const P = trail(n); let deep = 0, high = 0, k = 0; for (const p of P.slice(20, -20)) { const y = W.height(p.x, p.z), a = W.terrain(...aside(p, 45)), b = W.terrain(...aside(p, -45)); k++; if (Math.min(a, b) - y > most) deep++; if (y - Math.max(a, b) > most) high++; }
    assert.ok(deep / k < 0.05 && high / k < 0.05, `${n}: ${(100 * deep / k).toFixed(0)}% of it in a trench, ${(100 * high / k).toFixed(0)}% on a bank`);
  }
  // (and down on to the arch without a ramp to jump off)
  const P = stations(W.data.trails.find((t) => t.name === 'Summit Pass').points, 2).slice(-60), y = P.map((p) => W.roadTop(p.x, p.z)); for (let i = 4; i < y.length; i++) assert.ok(y[i] <= y[i - 4] + 0.15, 'down all the way to the bridge');
});
test('each viewpoint: a car park level with its road, the land falling away beyond it, and its view to be looked at', () => {
  const L = MERIDIAN.landmarks.filter((l) => l.vista); assert.ok(L.length >= 7 && VIEWS.every((v) => L.some((l) => l.name === v.name)));
  for (const l of L.filter((q) => q.type === 'viewpoint')) {
    const s = Math.sin(l.yaw), c = Math.cos(l.yaw), y = W.height(l.x, l.z), at = (f, o = 0) => W.height(l.x + s * f + c * o, l.z + c * f - s * o); for (const o of [-8, 0, 8]) for (const f of [-12, -6, 0, 6]) assert.ok(Math.abs(at(f, o) - y) < 0.9, `${l.name}: ${(at(f, o) - y).toFixed(1)} m at ${f}, ${o}`);
    assert.equal(W.surfaceAt(l.x, l.z).name, 'road'); assert.ok(y - Math.min(at(40), at(70), at(110)) > 5, `${l.name}: ${(y - Math.min(at(40), at(70), at(110))).toFixed(0)} m down from it`);
    assert.equal(vistaAt(L.map((q) => ({ ...q.vista, name: q.name })), l.x, l.z)?.name, l.name);
  }
  assert.equal(vistaAt(L.map((q) => q.vista), 3000, 3000), null);
  // (their names: none over another, the famous before the rest)
  const N = lay([{ name: 'Bay Bridge', px: 400, py: 200, d: 3000 }, { name: 'Bay View', px: 430, py: 210, d: 500, minor: true }, { name: 'The Flats', px: 900, py: 180, d: 4000 }, { name: 'Behind', px: 500, py: null, d: 10 }], 1280); assert.deepEqual(N.map((q) => q.name), ['Bay Bridge', 'The Flats']);
});
test('the Raceway: round and back to where it began, on the flat, off the highway by its own road', () => {
  const P = trail('Meridian Raceway'), a = P[0], b = P.at(-1), h = P.map((p) => W.height(p.x, p.z)); assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 3 && b.s > 2200, `${b.s.toFixed(0)} m round`); assert.ok(Math.max(...h) - Math.min(...h) < 8);
  assert.ok(P.every((p) => W.surfaceAt(p.x, p.z).name === 'road')); const R = trail('Raceway Road'); assert.ok(Math.min(...trail('Meridian Highway').map((p) => Math.hypot(p.x - R[0].x, p.z - R[0].z))) < 6); assert.equal(W.surfaceAt(R.at(-1).x, R.at(-1).z).name, 'road');
  let near = 1e9; for (const p of R) for (const q of P) near = Math.min(near, Math.hypot(p.x - q.x, p.z - q.z)); assert.ok(near > 10, 'its paddock beside the straight, not across it');
});

test('nothing that is carried along a road is made inside out: tunnels, galleries, bridges, barriers and kerbs face those who see them', async () => {
  const { Sweep, vault, facing, kerb, lean, girder, beside } = await import('../src/render/Sweep.js'), line = [[0, 0, 0, 0, 1], [0, 0, 10, 0, 1]];
  // (each face looks toward `eye`, or away from it; the line runs along +z, so x is m to its left)
  const faces = (prof, eye, toward = true) => {
    const { P, I, N } = new Sweep().add(prof, line), at = (i) => P.slice(i * 3, i * 3 + 3); for (let i = 0; i < I.length; i += 3) {
      const [a, b, c] = [at(I[i]), at(I[i + 1]), at(I[i + 2])], u = b.map((v, k) => v - a[k]), v = c.map((q, k) => q - a[k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], d = n[0] * (eye[0] - a[0]) + n[1] * (eye[1] - a[1]); if (Math.hypot(...n) < 1e-9) continue;
      assert.ok(toward ? d > -1e-9 : d < 1e-9, `a face at ${a.map((q) => q.toFixed(1))} looks the wrong way`); assert.ok(n[0] * N[I[i] * 3] + n[1] * N[I[i] * 3 + 1] > 0, 'and is lit from the side it looks to');
    }
  };
  faces(vault(11), [0, 3]); for (const side of [-1, 1]) { faces(facing(side, 11, 0.2, 2.5), [0, 1]); faces(kerb(side, 10, 11, 0.2), [0, 2]); faces(lean(11, 6.4, side), [0, 2]); }
  faces(girder(11), [0, -1.4], false); const post = [[0.2, -0.5], [0.2, 1], [-0.14, 1], [-0.2, -0.5]]; for (const side of [-1, 1]) faces(beside(post, side), [0, 0.2], false);
  // (and the earth over them: down to the hill at its edges, clear of the traffic under it)
  for (const T of W.highway.tubes) { const C = coverOf(T, (x, z) => W.terrain(x, z)); assert.equal(C.rows.length, T.pts.length); T.pts.forEach((p, i) => C.off.forEach((o, k) => { if (Math.abs(o) < T.half) assert.ok(C.rows[i][k] > p[1] + 6.3, `${T.name}: earth ${(C.rows[i][k] - p[1]).toFixed(1)} m over the road`); })); }
  // (each stands where there is a hill: a tunnel under one, a gallery at the foot of one and open to the drop)
  for (const T of W.highway.tubes) { const m = T.pts.slice(6, -6), up = (p, o) => W.terrain(p[0] + p[4] * o, p[2] - p[3] * o) - p[1], mean = (f) => m.reduce((a, p) => a + f(p), 0) / m.length; if (T.kind === 'tunnel') assert.ok(mean((p) => Math.min(up(p, 40), up(p, -40))) > 12, 'the tunnel goes through a hill'); else assert.ok(mean((p) => up(p, -T.open * 40)) > 7 && mean((p) => up(p, T.open * 40)) < -5, `${T.name || 'the pass gallery'}: ${mean((p) => up(p, -T.open * 40)).toFixed(0)} m up, ${mean((p) => up(p, T.open * 40)).toFixed(0)} m down`); }
});
