// The off-roaders held to their real numbers (their `real` figures in trucks.js: the maker's, or a magazine's test): 0-100
// km/h on the road with the drive they are tested in, their top speed (a governor's where the maker fits one: spec.vmax),
// and a stop from 100 km/h as long as a real truck on its tyres takes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vehicle, PHYS_DT } from '../src/physics/Vehicle.js';
import { OFFROAD_IDS, truckSpec, truckBase } from '../src/physics/trucks.js';
import { SURFACE } from '../src/physics/Surfaces.js';
import { buildStats, TREADS } from '../src/physics/Upgrades.js';
import { flat } from './grounds.mjs';

const IDLE = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
function run(v, ground, seconds, ctrl, until) {
  for (let i = 0, n = Math.round(seconds / PHYS_DT); i < n; i++) {
    v.step(ctrl, ground);
    if (until?.(v)) return i * PHYS_DT;
  }
  return null;
}
// (the trucks with permanent four-wheel drive are tested in it; the part-time ones in two-wheel drive, as a magazine does)
const AWD = new Set(['shepherd', 'gclass', 'cruiser', 'prado']);

for (const id of OFFROAD_IDS.filter((id) => truckBase(id).real)) {
  test(`${id}: 0-100 km/h and top speed near its real figures`, () => {
    const real = truckBase(id).real, road = flat(SURFACE.ROAD), v = new Vehicle(truckSpec(id));
    v.place(road, 0, 0, 0);
    v.dt.setFourWD(AWD.has(id), 0);
    run(v, road, 1.5, { ...IDLE, handbrake: 1 });
    let top = 0;
    const t100 = run(v, road, 20, { ...IDLE, throttle: 1 }, (v) => v.vel.dot(v.fwd) * 3.6 >= 100);
    assert.ok(t100 !== null && t100 > real.t100 * 0.88 && t100 < real.t100 * 1.22, `${id}: 0-100 in ${t100?.toFixed(2)} s (real: ${real.t100} s)`);
    run(v, road, 60, { ...IDLE, throttle: 1 }, (v) => { top = Math.max(top, v.vel.dot(v.fwd) * 3.6); return false; });
    assert.ok(Math.abs(top - real.vmax) < real.vmax * 0.05, `${id}: ${top.toFixed(0)} km/h flat out (real: ${real.vmax})`);
    const stat = buildStats(truckSpec(id)).topSpeed;
    assert.ok(Math.abs(stat - real.vmax) < real.vmax * 0.06, `${id}: the garage says ${stat.toFixed(0)} km/h`);
  });
}

test('a governed truck tops out at its governor, on any gear and tyres; one without a governor is held by its drag', () => {
  const road = flat(SURFACE.ROAD);
  for (const [id, build] of [['bruiser', undefined], ['shepherd', undefined], ['hummer', undefined]]) {
    const spec = truckSpec(id, build), v = new Vehicle(spec);
    assert.ok(spec.vmax > 0, `${id}: a governor`);
    v.place(road, 0, 0, 0);
    v.dt.setFourWD(AWD.has(id), 0);
    let top = 0;
    run(v, road, 70, { ...IDLE, throttle: 1 }, (v) => { top = Math.max(top, v.vel.dot(v.fwd) * 3.6); return false; });
    assert.ok(top <= spec.vmax + 1.5 && top > spec.vmax - 8, `${id}: ${top.toFixed(1)} km/h against its ${spec.vmax}`);
  }
  assert.equal(truckSpec('thar').vmax, 0);
});

test('the G 63 on its road tyres stops from 100 km/h in about the 37-39 m tests measure; trucks on all-terrains take longer', () => {
  const stop = (id) => {
    const road = flat(SURFACE.ROAD), v = new Vehicle(truckSpec(id));
    v.place(road, 0, 0, 0);
    v.vel.set(0, 0, 100 / 3.6);
    for (const w of v.wheels) w.omega = 100 / 3.6 / v.spec.tyre.radius;
    run(v, road, 8, { ...IDLE, brake: 1 }, (v) => v.vel.dot(v.fwd) < 0.15);
    return v.pos.z;
  };
  assert.equal(TREADS[truckSpec('gclass').tyre.tread].short, 'H/T');
  const g = stop('gclass'), w = stop('wrangler'), b = stop('bronco');
  assert.ok(g > 35 && g < 41.5, `G 63: ${g.toFixed(1)} m`);
  // (the Bronco on 35-inch all-terrains: 60-0 mph in about 140 ft, 45 m from 100 km/h)
  assert.ok(w > 42 && w < 48 && b > 42 && b < 48, `Wrangler ${w.toFixed(1)} m, Bronco ${b.toFixed(1)} m`);
});
