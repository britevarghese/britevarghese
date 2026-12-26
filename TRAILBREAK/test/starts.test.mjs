// Every car drives away from where it starts, as it comes from the maker: a yard is packed ground, level, whatever lies round
// it (in Frostline they stood in snow to their doors, and not one road car ever moved).
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateRegionWith, seamsFor } from '../src/world/BigWorldGen.js';
import { landform } from '../src/world/WorldGen.js';
import { World } from '../src/world/World.js';
import { WORLDS, WORLD_DEFS, regionById, useWorld } from '../src/world/maps/world.js';
import { park } from '../src/world/homes.js';
import { Vehicle, PHYS_DT } from '../src/physics/Vehicle.js';
import { TRUCKS, TRUCK_IDS, truckSpec } from '../src/physics/trucks.js';
import { TREADS, decodeBuild, encodeBuild, presetBuild } from '../src/physics/Upgrades.js';
import { lentBuild } from '../src/game/Lent.js';

const I = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
const tread = (id, code) => TREADS[decodeBuild(TRUCKS[id], code).tread].short;

test('Frostline lends studded tyres to a car that comes without winter ones; one that has them, and the other worlds, are left alone', () => {
  for (const id of ['m4csl', 'sti', 'gclass', 'thar']) { assert.equal(tread(id, lentBuild('frost', id)), 'studs', id); assert.equal(lentBuild('wilds', id, ''), ''); }
  const own = encodeBuild({ ...presetBuild(TRUCKS.gclass, 'stock'), tread: TREADS.findIndex((t) => t.short === 'winter') }); assert.equal(lentBuild('frost', 'gclass', own), own);
});

// (one world: WORLD=frost node --test test/starts.test.mjs)
for (const world of ['frost', 'volcano', 'dunes']) test(`${WORLD_DEFS[world].name}: every car drives away from its yards`, { timeout: 300000, skip: process.env.WORLD && process.env.WORLD !== world }, async () => {
  useWorld(world); const built = new Map(), slow = [];
  for (const { id } of WORLDS[world]) {
    const d = await generateRegionWith(id, seamsFor(id, built), { yieldEvery: 1e9 }); built.set(id, d);
    const M = regionById(id).map, W = new World({ ...d, map: M, farHeight: landform(M).farHeight });
    // (each from the first bay, where one who plays alone starts, and from one of the others)
    for (const [n, car] of TRUCK_IDS.flatMap((id, k) => [[0, id], [1 + k % 5, id]])) {
      const v = new Vehicle(truckSpec(car, lentBuild(world, car, ''))), p = park(W, M.spawn, n, []); v.place(W, p.x, p.z, M.spawn.yaw);
      for (let k = 0; k < 1 / PHYS_DT; k++) v.step({ ...I, handbrake: 1 }, W);
      const sunk = Math.max(...v.wheels.map((w) => w.sink)), x = v.pos.x, z = v.pos.z; let far = 0;
      for (let t = 0; t < 7 && far < 8; t += PHYS_DT) { v.step({ ...I, throttle: 0.8 }, W); far = Math.max(far, Math.hypot(v.pos.x - x, v.pos.z - z)); }
      if (far < 8 || sunk > 0.16) slow.push(`${id}: ${car} ${far.toFixed(1)} m from bay ${n}, ${(sunk * 100).toFixed(0)} cm deep`);
    }
  }
  assert.deepEqual(slow, []);
});
