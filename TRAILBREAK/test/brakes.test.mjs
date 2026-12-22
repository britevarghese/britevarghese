// Brakes that get hot and fade, tyres on a wet road at speed, and the turning wheels' own spin (physics/Vehicle.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vehicle, PHYS_DT } from '../src/physics/Vehicle.js';
import { truckSpec, TRUCK_IDS } from '../src/physics/trucks.js';
import { SURFACE, WET_SURFACES } from '../src/physics/Surfaces.js';
import { flat, slope } from './grounds.mjs';

const IDLE = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
const kmh = (v) => v.vel.dot(v.fwd) * 3.6;
function run(v, ground, seconds, ctrl, until) {
  for (let i = 0, n = Math.round(seconds / PHYS_DT); i < n; i++) {
    v.step(typeof ctrl === 'function' ? ctrl(v) : ctrl, ground);
    if (until?.(v)) return true;
  }
  return false;
}
function rolling(id, ground, k) {
  const v = new Vehicle(truckSpec(id));
  v.place(ground, 0, 0, 0);
  v.vel.set(0, 0, k / 3.6);
  for (const w of v.wheels) w.omega = k / 3.6 / v.spec.tyre.radius;
  return v;
}
function stop(v, ground) {
  const z = v.pos.z;
  run(v, ground, 25, { ...IDLE, brake: 1 }, (v) => v.vel.dot(v.fwd) < 0.2);
  return v.pos.z - z;
}
const road = flat(SURFACE.ROAD), wetRoad = { height: () => 0, surfaceAt: () => WET_SURFACES[SURFACE.ROAD], wet: 1 };

test('a hard stop from 100 km/h heats the front discs by some 40 to 70 degrees, whatever the truck; standing, they cool', () => {
  for (const id of ['wrangler', 'bruiser', 'gclass', 'm3e30', 'senna']) {
    const v = rolling(id, road, 100);
    v.dt.auto = false; v.dt.gear = 0;                             // (out of gear: the brakes do it all)
    stop(v, road);
    const T = v.wheels[0].brakeT;
    assert.ok(T > 60 && T < 100, `${id}: ${T.toFixed(0)} C`);
    run(v, road, 60, { ...IDLE, handbrake: 1 });
    assert.ok(v.wheels[0].brakeT < T - 1, `${id}: ${v.wheels[0].brakeT.toFixed(0)} C a minute later`);
  }
});

test('hot brakes fade: a truck with its discs at 650 C takes far longer to stop, and drums go sooner than discs', () => {
  const cold = stop(rolling('bruiser', road, 100), road);
  const v = rolling('bruiser', road, 100);
  for (const w of v.wheels) w.brakeT = 650;
  const hot = stop(v, road);
  assert.ok(hot > cold * 1.35, `${hot.toFixed(0)} m against ${cold.toFixed(0)} m cold`);
  const t = new Vehicle(truckSpec('thar'));                       // (discs at the front, drums at the back)
  for (const w of t.wheels) w.brakeT = 380;
  assert.equal(t.brakeFade(0), 1);
  assert.ok(t.brakeFade(2) < 0.75, `drums at 380 C: ${t.brakeFade(2).toFixed(2)} of their grip`);
  const s = new Vehicle(truckSpec('senna'));                      // (a track car's pads stand it)
  for (const w of s.wheels) w.brakeT = 600;
  assert.equal(s.brakeFade(0), 1);
});

test('down a long steep hill: held on the brakes they get hot, in a low gear the engine does it and they stay cool', () => {
  const hill = slope(-8, SURFACE.ROAD);
  const down = (gear) => {
    const v = new Vehicle(truckSpec('bruiser'));
    v.place(hill, 0, 0, 0);
    v.dt.auto = false;
    run(v, hill, 240, (v) => { v.dt.gear = gear; return { ...IDLE, brake: Math.max(0, Math.min(1, (kmh(v) - 70) * 0.15)) }; });
    return v;
  };
  const brakes = down(0), engine = down(2);
  assert.ok(brakes.wheels[0].brakeT > 270, `on the brakes: ${brakes.wheels[0].brakeT.toFixed(0)} C`);
  assert.ok(engine.wheels[0].brakeT < brakes.wheels[0].brakeT * 0.6 && kmh(engine) < 75, `in second: ${engine.wheels[0].brakeT.toFixed(0)} C at ${kmh(engine).toFixed(0)} km/h`);
});

test('a ford puts out hot brakes', () => {
  const ford = { height: () => 0, surfaceAt: flat(SURFACE.GRAVEL).surfaceAt, water: () => 0.35 };
  const v = new Vehicle(truckSpec('wrangler'));
  v.place(ford, 0, 0, 0);
  for (const w of v.wheels) w.brakeT = 400;
  run(v, ford, 6, IDLE);
  assert.ok(v.wheels[0].brakeT < 60, `${v.wheels[0].brakeT.toFixed(0)} C`);
});

test('on a wet road the film of water takes more of the grip the faster you go, and the most from semi-slicks', () => {
  const ratio = (id, k) => stop(rolling(id, wetRoad, k), wetRoad) / stop(rolling(id, road, k), road);
  const slow = ratio('thar', 40), fast = ratio('thar', 130);
  assert.ok(slow > 1.15 && slow < 1.4, `a Thar from 40: x${slow.toFixed(2)}`);
  assert.ok(fast > slow + 0.12 && fast < 1.85, `from 130: x${fast.toFixed(2)}`);
  const slick = ratio('m4csl', 130), suv = ratio('gclass', 130);
  assert.ok(slick > 1.7 && suv < slick - 0.25, `on semi-slicks x${slick.toFixed(2)}, on a road SUV's tyres x${suv.toFixed(2)}`);
  // (aired down for the dirt, a tyre planes sooner: Horne's speed goes with the root of its pressure)
  const soft = (psi) => { const v = rolling('thar', wetRoad, 130); v.psiTarget = psi; v.setPressure(psi); return stop(v, wetRoad); };
  assert.ok(soft(16) > soft(32) * 1.05, `aired down ${soft(16).toFixed(0)} m, at road pressure ${soft(32).toFixed(0)} m`);
});

test('in the air the throttle lifts the nose and the brakes drop it, as the wheels spin up and stop', () => {
  const air = (c) => {
    const v = rolling('trekker', road, 70);
    v.pos.y += 8; v.vel.set(0, 3, 20);
    v.dt.selectGear?.(3, 20);
    run(v, road, 0.7, { ...IDLE, ...c });
    return Math.asin(v.fwd.y) * 180 / Math.PI;
  };
  const coast = air({}), gas = air({ throttle: 1 }), brake = air({ brake: 1 });
  assert.ok(gas > coast + 1, `throttle ${gas.toFixed(1)}, coasting ${coast.toFixed(1)} degrees`);
  assert.ok(brake < coast - 0.3, `brakes ${brake.toFixed(1)}, coasting ${coast.toFixed(1)} degrees`);
});

test('a car on independent axles runs straight flat out: its diffs are on the body, no propshaft twists its axle', () => {
  for (const id of TRUCK_IDS.filter((id) => truckSpec(id).axles.every((a) => a.ifs))) {
    const v = new Vehicle(truckSpec(id));
    v.place(road, 0, 0, 0);
    run(v, road, 12, { ...IDLE, throttle: 1 });
    assert.ok(Math.abs(v.pos.x) < 0.25 && v.pos.z > 100, `${id}: ${v.pos.x.toFixed(2)} m off its line after ${v.pos.z.toFixed(0)} m`);
  }
});
