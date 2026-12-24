// The camps' yards: things stand clear of the tracks, the water, the trees and where trucks start, the same for everyone;
// a truck knocks the light ones flying and is stopped by the heavy; there are seats to sit on, and work to be at; and all
// that is drawn of them is there: the shapes, their pictures, the surfaces of the buildings, each with its credit.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { generateRegionWith, seamsFor } from '../src/world/BigWorldGen.js';
import { World } from '../src/world/World.js';
import { landform } from '../src/world/WorldGen.js';
import { regionById, useWorld, worldOf } from '../src/world/maps/world.js';
import { THINGS, yardSeats, houseKind, placeYards, placePoles } from '../src/world/Yards.js';
import { modelOf, isLook, MODELS } from '../src/game/Looks.js';
import { DRIVER_IDS } from '../src/game/Drivers.js';
import { placedObstacles } from '../src/world/Breakables.js';
import { folkOf, Bystander, Company, BUSY, onPorch } from '../src/game/Folk.js';

const file = (p) => fs.readFileSync(new URL('../' + p, import.meta.url)), REP = JSON.parse(file('tools/yards/list.json'));
async function map(id) {
  useWorld(worldOf(id)); const R = regionById(id); await R.map.load?.();
  const data = await generateRegionWith(id, seamsFor(id, new Map()));
  return { R, data, build: () => new World({ ...data, trees: structuredClone(data.trees), roadside: undefined, map: R.map, farHeight: landform(R.map).farHeight }) };
}
const M = await map('mudwater'), W = M.build(), things = W.roadside.filter((t) => t.kind === 'thing');
const dist = (x, z, P) => { let d = Infinity; for (let k = 1; k < P.length; k++) { const [ax, az] = P[k - 1], [bx, bz] = P[k], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return d; };

test('things about the camps, clear of the tracks, the water and where trucks start', () => {
  assert.ok(things.length > 80, `${things.length} things`);
  for (const k of ['drum', 'tyre', 'firepit', 'logseat', 'picnic', 'car', 'vice', 'woodstack']) assert.ok(things.some((t) => t.thing === k), k);
  const S = M.R.map.spawn, defs = new Map(M.R.map.trails.map((t) => [t.name, t]));
  for (const t of things) {
    assert.ok(THINGS[t.thing], t.thing); assert.ok([t.x, t.y, t.z, t.yaw].every(Number.isFinite));
    if (t.loose) continue;
    assert.ok(W.water(t.x, t.z) < W.terrain(t.x, t.z), `${t.thing} in the water`);
    assert.ok(Math.hypot(t.x - S.x, t.z - S.z) > 5, `${t.thing} where trucks start`);
    for (const tr of W.data.trails) assert.ok(dist(t.x, t.z, tr.points) > (defs.get(tr.name)?.width ?? 2.2) + 0.3, `${t.thing} on ${tr.name}`);
  }
});

test('the same yards every time', () => {
  const again = M.build().roadside.filter((t) => t.kind === 'thing');
  assert.deepEqual(again.map((t) => [t.thing, t.x, t.z, t.yaw]), things.map((t) => [t.thing, t.x, t.z, t.yaw]));
});

test('a truck sends a drum flying, not the covered car; what is on a bench is in nobody\'s way', () => {
  const at = (k) => { const j = W.roadside.findIndex((t) => t.thing === k && !t.loose), t = W.roadside[j]; return [W.trees.count + j, W.treesNear(t.x, t.z, 0.2, []).filter((o) => o.u === W.trees.count + j).map((o) => ({ ...o }))]; };
  const [drum, D] = at('drum'), [car, C] = at('car');
  assert.ok(D.length && D[0].cap < 500 && D[0].top < 1); assert.ok(C.length && C.every((o) => o.cap === Infinity));
  assert.equal(W.strike(C[0].i, 1e7, 5, 0), false); assert.equal(W.strike(D[0].i, 2000, 5, 0), true); assert.ok(W.broken[drum] && !W.broken[car]);
  const vice = things.find((t) => t.thing === 'vice'); assert.ok(vice.loose && vice.y > W.terrain(vice.x, vice.z) + 0.8);
  assert.equal(W.treesNear(vice.x, vice.z, 0.1, []).filter((o) => !o.tree && o.top < 3).length, 0);
});

test('seats by the fire: someone on one already, and one whose chair is gone is no seat', () => {
  const folk = folkOf(W, W.landmarks, [[M.R.map.spawn.x, M.R.map.spawn.z, 4]]), sat = folk.filter((p) => p.sits !== undefined);
  assert.ok(sat.length >= 1, 'nobody sits');
  for (const p of sat) {
    const w = new Bystander(p), s = p.seats[p.sits]; for (let i = 0; i < 60; i++) w.update(1 / 20, []);
    assert.equal(w.out.act, 'sit'); assert.ok(w.out.seat > 0.35 && w.out.seat < 0.5); assert.ok(Math.hypot(w.x - s[0], w.z - s[1]) < 0.05);
  }
  const L = W.landmarks.find((l) => l.type === 'station'), by = `station ${Math.round(L.x)},${Math.round(L.z)}`, seats = yardSeats(W.roadside, by), fire = seats.filter((s) => s[4].fire);
  const pit = things.find((t) => t.thing === 'firepit' && t.by === by);
  assert.ok(fire.length >= 4); for (const s of fire) { const a = Math.atan2(pit.x - s[0], pit.z - s[1]) - s[3]; assert.ok(Math.cos(a) > 0.7, 'they face the fire'); }
  const p = folk.find((q) => q.by === by), chair = p.seats.find((s) => s[4]?.chair); assert.equal(chair[4].gone(), false); W.breakUnit(W.trees.count + chair[4].i, 5, 0); assert.equal(chair[4].gone(), true);
});

test('nobody at a camp is like anyone else there, nor like any of us; no two of them have the same name', () => {
  const all = folkOf(W, W.landmarks, [[M.R.map.spawn.x, M.R.map.spawn.z, 4]]), again = folkOf(W, W.landmarks, [[M.R.map.spawn.x, M.R.map.spawn.z, 4]]);
  assert.deepEqual(all.map((p) => [p.look, p.called]), again.map((p) => [p.look, p.called]), 'the same people for everyone');
  assert.equal(new Set(all.map((p) => p.called)).size, all.length, 'names'); assert.equal(new Set(all.map((p) => p.look)).size, all.length, 'looks');
  for (const p of all) {
    assert.ok(isLook(p.look), p.look); assert.ok(MODELS[modelOf(p.look)]); assert.ok(!DRIVER_IDS.includes(modelOf(p.look)), `${p.look}: one of us`); assert.ok(DRIVER_IDS.includes(p.id), 'a mind it was taught');
    for (const q of all) if (q !== p && Math.hypot(q.x - p.x, q.z - p.z) < 32) assert.notEqual(modelOf(q.look), modelOf(p.look), `${p.called} and ${q.called}`);
  }
});

test('a mechanic goes in by the door to work at the bench, and out again by it', async () => {
  const folk = folkOf(W, W.landmarks).filter((p) => p.by.startsWith('garage') && p.sits === undefined).map((p) => new Bystander(p)), m = folk[0], L = W.landmarks.find((l) => l.type === 'garage'), c = Math.cos(L.yaw), s = Math.sin(L.yaw);
  const co = new Company({ ask: async () => ({ act: 'look', words: [], about: '' }), world: W, placeOf: () => ({ land: 'mud' }), tell: () => '' }), eye = { x: m.x, z: m.z };
  const local = () => { const dx = m.x - L.x, dz = m.z - L.z; return [dx * c - dz * s, dx * s + dz * c]; };
  let worked = 0, out = 0, was = local();
  for (let i = 0; i < 20 * 400; i++) {
    m.update(1 / 20, []); co.update(1 / 20, folk, eye, { hour: 10, rain: false }); if (i % 10 === 0) await null;
    const [x, z] = local();
    if ((was[1] > 3) !== (z > 3)) assert.ok(Math.abs(x) < 2.3, `through the wall at ${x.toFixed(2)}`);
    was = [x, z]; if (m.out.act === 'work') { worked++; assert.ok(z < 0 && onPorch(m.porch, m.x, m.z) > 0.05); } else if (worked && z > 3.5) out++;
  }
  assert.ok(worked > 100, `worked ${worked}`); assert.ok(out > 20, `out again ${out}`); assert.ok(BUSY.work);
});

test('the shapes and the pictures are there, and credited', () => {
  const b = file('public/assets/yard/yard.bin'), n = b.readUInt32LE(4), { things: S } = JSON.parse(b.subarray(8, 8 + n).toString()); assert.equal(b.subarray(0, 4).toString(), 'YARD');
  const credits = file('public/assets/yard/CREDITS.md').toString(), built = Object.keys(THINGS).filter((k) => THINGS[k].built);
  for (const k of Object.keys(THINGS)) if (!built.includes(k)) {
    const s = S.find((q) => q.name === k); assert.ok(s, k); assert.ok(s.lods[0].tris > s.lods[1].tris && s.lods[1].tris < 500, k);
    for (const l of s.lods) { const i = new Uint16Array(b.buffer.slice(b.byteOffset + 8 + n + l.i, b.byteOffset + 8 + n + l.i + l.tris * 6)); assert.ok(i.every((v) => v < l.verts), k); }
    assert.ok(credits.includes(`polyhaven.com/a/${REP[k][0]}`), `${k} not credited`);
    if (THINGS[k].top) assert.ok(Math.abs(THINGS[k].top - (THINGS[k].lie ? THINGS[k].top : s.size[1])) < 0.32, `${k} is ${s.size[1].toFixed(2)} m tall`);
  }
  const surfaces = file('src/render/Photos.js').toString().match(/^ {2}[a-z]+: \{ size.*$/gm).join(' ').match(/([a-z]+): \{ size/g).map((q) => q.split(':')[0]), made = file('public/assets/build/CREDITS.md').toString();
  assert.ok(surfaces.length >= 14); for (const k of surfaces) { for (const e of ['c', 'n']) assert.ok(fs.existsSync(new URL(`../public/assets/build/${k}_${e}.webp`, import.meta.url)), k); assert.ok(new RegExp(`\\| ${k} \\|`).test(made), `${k} not credited`); }
});

test('a town: houses of every kind, shops kept and shopped at, poles down its street and wires between them', async () => {
  // (a street 700 m long on level ground, houses down both sides of it: the real one stands on a map that needs its neighbours')
  const landmarks = [], road = { name: 'Street', kind: 'road', points: Array.from({ length: 71 }, (_, i) => [-350 + i * 10, 0]), w: 3 }, edge = (x, z) => (Math.abs(x) > 356 ? Infinity : Math.abs(z) - road.w);
  for (let x = -330; x <= 330; x += 16) for (const side of [-1, 1]) landmarks.push({ type: 'house', style: 'kerala', x, z: side * 15, y: 0, yaw: side > 0 ? Math.PI : 0 });
  const flat = { half: 600, terrain: () => 0, height: () => 0, water: () => -1e9, boulderTop: () => -Infinity, inBounds: () => true, surfaceAt: () => ({ name: 'dirt' }), maxSinkAt: () => 0, trees: { count: 0 }, broken: [] };
  const data = { landmarks, map: { spawn: null } }, o = { edge, clear: () => true, taken: [] }, yard = placeYards(data, flat, o), poles = placePoles(data, flat, [road], { ...o, taken: yard });
  flat.landmarks = landmarks; flat.roadside = [...yard, ...poles];
  const walls = landmarks.flatMap((L) => [-1, 1].flatMap((s) => Array.from({ length: 9 }, (_, i) => ({ x: L.x + s * 4, z: L.z - 3 + i * 0.75, r: 0.5 })))), ob = [...walls, ...flat.roadside.flatMap((t) => placedObstacles(t, () => 0))];
  flat.treesNear = (x, z, r, out) => { out.length = 0; for (const q of ob) if (Math.hypot(q.x - x, q.z - z) < r + q.r) out.push(q); return out; };
  const kinds = {}; for (const h of landmarks) { const k = houseKind(h, landmarks); kinds[k] = (kinds[k] || 0) + 1; assert.equal(houseKind({ ...h }, landmarks.slice()), k, 'the same for everyone'); }
  for (const k of ['tiled', 'flat', 'hut', 'shop']) assert.ok(kinds[k] >= 5, `${k}: ${kinds[k]}`);
  assert.ok(poles.length >= 17 && poles.filter((p) => p.to).length >= poles.length - 3, `${poles.length} poles`);
  for (const p of poles) { assert.ok(edge(p.x, p.z) > 0.8, 'a pole in the street'); for (const h of landmarks) assert.ok(Math.hypot(p.x - h.x, p.z - h.z) > 5.5, 'a pole in a house'); if (p.to) assert.ok(Math.hypot(p.to[0] - p.x, p.to[2] - p.z) < 56); assert.equal(placedObstacles(p, () => 0)[0].cap, Infinity); }
  const folk = folkOf(flat, landmarks), keeps = folk.filter((p) => p.stay && p.job === 'seller'), on = folk.filter((p) => p.job === 'walker'); assert.equal(keeps.length, kinds.shop); assert.ok(on.length > 8);
  // someone on their way gets somewhere, and never through a wall
  let far = 0;
  for (const h of on.slice(0, 5)) {
    const all = folk.filter((p) => Math.hypot(p.x - h.x, p.z - h.z) < 30).map((p) => new Bystander(p)), me = all.find((q) => q.x === h.x && q.z === h.z), co = new Company({ ask: async () => ({ act: 'look', words: [], about: '' }), world: flat, placeOf: () => ({ land: 'town' }), tell: () => '' });
    for (let i = 0; i < 20 * 60; i++) { for (const q of all) q.update(0.05, []); co.update(0.05, all, me, { hour: 10, rain: false }); if (i % 4 === 0) await null; far = Math.max(far, Math.hypot(me.x - h.x, me.z - h.z)); assert.ok(!walls.some((q) => Math.hypot(q.x - me.x, q.z - me.z) < 0.45), 'in a wall'); }
  }
  assert.ok(far > 12, `${far.toFixed(1)} m`);
});
