// What a race asks of a truck (game/Kits.js): what yours is told, and what is put on it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { NEEDS, fitted, raceReady } from '../src/game/Kits.js';
import { TRUCKS, TRUCK_IDS, truckBase } from '../src/physics/trucks.js';
import { TREADS, decodeBuild, encodeBuild, presetBuild } from '../src/physics/Upgrades.js';
import { WORLDS, WORLD_DEFS } from '../src/world/maps/world.js';

const e = (id) => ({ id });

test('every race of the off-road worlds has been measured', () => {
  const ids = Object.keys(WORLDS).filter((w) => w !== 'world').flatMap((w) => [...(WORLD_DEFS[w].races || []), ...WORLDS[w].flatMap((r) => r.map.races || [])].map((r) => r.id));
  assert.deepEqual(ids.filter((id) => !NEEDS.has(id)), []);
  assert.deepEqual([...NEEDS.keys()].filter((id) => !ids.includes(id)), [], 'and nothing is left of races that are gone');
});

test('a stock Thar is told it is ready, or on tyres let down, or what it lacks', () => {
  assert.equal(raceReady(e('iceroad'), 'thar').state, 'ready');
  const air = raceReady(e('powderbowl'), 'thar'); assert.equal(air.state, 'air'); assert.equal(air.psi, 14); assert.match(air.say, /14 psi/);
  const fit = raceReady(e('black'), 'thar'); assert.equal(fit.state, 'fit'); assert.match(fit.say, /Wants 35" mud-terrains, lockers front and rear/); assert.ok(fit.psi <= 10);
  assert.match(raceReady(e('theslurry'), 'thar').say, /winch/);
  assert.equal(raceReady(e('black'), 'm4csl').state, 'road'); assert.equal(raceReady(e('northcoast'), 'thar'), null);
});

test('fitted for a race a truck is ready for it, has lost nothing it had, and asks for nothing more', () => {
  for (const id of TRUCK_IDS) {
    const base = truckBase(id); if (base.road) continue;
    for (const need of ['any', 'soft', 'overland', 'crawler', 'dune', 'mudder']) for (const kit of ['stock', 'overland', 'mudder']) {
      const b = decodeBuild(base, encodeBuild(presetBuild(TRUCKS[id], kit))), f = fitted(base, b, need);
      assert.equal(encodeBuild(fitted(base, f, need)), encodeBuild(f), `${id} ${kit} for ${need}: fitted twice is fitted once`);
      for (const k of ['lift', 'gears', 'winch', 'intake', 'engine']) assert.ok(f[k] >= b[k], `${id} ${kit} for ${need}: ${k}`);
      assert.ok(f.tyre >= b.tyre);
    }
  }
  const g = raceReady(e('iceroad'), 'gclass'); assert.equal(g.state, 'fit'); assert.match(g.say, /all-terrains/);
  assert.equal(TREADS[decodeBuild(truckBase('thar'), encodeBuild(fitted(truckBase('thar'), { ...presetBuild(TRUCKS.thar, 'stock'), tread: TREADS.findIndex((t) => t.short === 'studs') }, 'crawler'))).tread].short, 'studs', 'studs stay on for the ice');
});
