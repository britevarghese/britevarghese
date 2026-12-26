// What a race asks of a truck (game/Kits.js): what yours is told, and what is put on it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { NEEDS, fitted, raceReady } from '../src/game/Kits.js';
import { TRUCKS, TRUCK_IDS, truckBase, truckSpec } from '../src/physics/trucks.js';
import { Vehicle } from '../src/physics/Vehicle.js';
import { TREADS, decodeBuild, encodeBuild, presetBuild } from '../src/physics/Upgrades.js';
import { WORLDS, WORLD_DEFS } from '../src/world/maps/world.js';
import { jobsIn } from '../src/game/Jobs.js';
import { Delivery } from '../src/game/Delivery.js';
import { EventPlay } from '../src/game/EventPlay.js';
import { placeOf } from '../src/game/Jobs.js';

const e = (id) => ({ id });

test('every race, delivery and King of the Hill of the off-road worlds has been measured', () => {
  const ids = Object.keys(WORLDS).filter((w) => w !== 'world' && w !== 'highway').flatMap((w) => [...(WORLD_DEFS[w].races || []), ...WORLDS[w].flatMap((r) => [...(r.map.races || []), ...(r.map.events || [])])].map((r) => r.id).concat(jobsIn(w).map((j) => j.id), WORLDS[w].filter((r) => r.map.modes?.hill).map((r) => `kingofhill-${r.id}`)));
  assert.deepEqual(ids.filter((id) => !NEEDS.has(id)), []);
  assert.deepEqual([...NEEDS.keys()].filter((id) => !ids.includes(id)), [], 'and nothing is left of what is gone');
});

test('a stock Thar is told it is ready, or on tyres let down, or what it lacks, or what else to expect', () => {
  assert.equal(raceReady(e('iceroad'), 'thar').state, 'ready');
  const air = raceReady(e('powderbowl'), 'thar'); assert.equal(air.state, 'air'); assert.equal(air.psi, 14); assert.match(air.say, /14 psi/);
  const fit = raceReady(e('timberdrag'), 'thar'); assert.equal(fit.state, 'fit'); assert.match(fit.say, /Wants 35" mud-terrains, lockers front and rear/); assert.ok(fit.psi <= 10);
  assert.match(raceReady(e('theslurry'), 'thar').say, /winch/); assert.match(raceReady(e('inchworm'), 'thar').say, /walking pace/);
  assert.equal(raceReady(e('timberdrag'), 'm4csl').state, 'road'); assert.equal(raceReady(e('northcoast'), 'thar'), null);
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

test('a delivery fitted for: its parts are on and its tyres down till it is done or given up, then the truck is as it was', () => {
  const job = Object.keys(WORLDS).flatMap((w) => jobsIn(w)).find((j) => raceReady(j, 'thar')?.state === 'fit'), W = Object.keys(WORLDS).find((w) => jobsIn(w).includes(job));
  const game = () => {
    const V = { pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, up: { y: 1 }, waterDepth: 0, spec: { tyre: { minPsi: 6 } }, psiTarget: 30, setPressure() {} };
    const G = { truckId: 'thar', build: '', settings: { builds: {} }, vehicle: V, spec: {}, world: { def: { id: W } }, hud: { toast() {}, hint() {} }, setRoute() {}, clearRoute() {}, setCargo(c) { G.cargo = c; }, applyBuild(b) { G.build = b; }, onBuild(id, b) { G.settings.builds[id] = b; } };
    G.events = Object.assign(Object.create(EventPlay.prototype), { g: G, panel: {}, fit: null, aired: null, run: null, race: null }); G.delivery = new Delivery(G); return G;
  };
  const wait = (G, s) => { for (let t = 0; t < s; t += 0.1) { G.delivery.update(0.1); if (G.events.fit || G.events.aired) G.events.unfit(0.1); } }, at = (G, p) => { G.vehicle.pos.x = p.x; G.vehicle.pos.z = p.z; };
  for (const end of ['done', 'given up', 'garage']) {
    const G = game(); G.delivery.take(job.id, true); assert.equal(raceReady(job, 'thar', G.build).code, null, 'fit for it');
    at(G, placeOf(job.from)); wait(G, 4); assert.ok(G.cargo); assert.ok(G.vehicle.psiTarget <= 14); wait(G, 20); assert.notEqual(G.build, '', 'on for as long as it takes');
    if (end === 'done') { at(G, placeOf(job.to)); wait(G, 6); assert.equal(G.cargo, null); } else if (end === 'given up') { G.delivery.drop(); wait(G, 3); } else G.events.unfit(9, true);
    assert.equal(G.build, '', end); assert.equal(G.vehicle.psiTarget, 30, end); assert.equal(G.settings.builds.thar, '');
  }
  const G = game(); G.delivery.take(job.id); assert.equal(G.build, '', 'taken as it is');
});

test('at the line the truck is set for the race: low range and its lockers in where it was measured in them, and out again after', () => {
  const V = new Vehicle(truckSpec('thar', encodeBuild(presetBuild(TRUCKS.thar, 'crawler')))), told = [];
  const G = { truckId: 'thar', build: V.spec.buildCode, settings: { builds: {} }, vehicle: V, world: {}, hud: { toast: (t) => told.push(t) } }, P = Object.assign(Object.create(EventPlay.prototype), { g: G, panel: {}, fit: null, aired: null, run: null, race: null });
  const low = [...NEEDS].find(([, n]) => n.low && n.need === 'crawler')[0], fast = [...NEEDS].find(([, n]) => !n.low && n.need === 'any')[0];
  V.dt.setFourWD(false, 0); V.vel.set(0, 0, 0); P.gearFor(e(low)); assert.ok(V.dt.fourWD && V.dt.low && V.dt.lockRear && V.dt.lockFront); assert.match(told.at(-1), /low range \(L\), both lockers \(X\)/);
  V.vel.set(0, 0, 9); for (let t = 0; t < 3; t += 0.1) P.unfit(0.1); assert.ok(!V.dt.lockRear && !V.dt.lockFront); assert.ok(V.dt.low, 'not at 9 m/s'); V.vel.set(0, 0, 0); P.unfit(0.1); assert.ok(!V.dt.low, 'as it all but stops');
  P.gearFor(e(fast)); assert.ok(!V.dt.low && !V.dt.lockRear); V.dt.setRange(true, 0); P.gearFor(e(low)); for (let t = 0; t < 3; t += 0.1) P.unfit(0.1); assert.ok(V.dt.low, 'left in, if it was in before');
});
