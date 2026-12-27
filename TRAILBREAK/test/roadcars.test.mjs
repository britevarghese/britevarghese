// The road cars: each drives as its maker says it does (its `real` figures in trucks.js), takes only a road car's
// parts, and is driven as it is built: rear-wheel drive, or all-wheel drive through a centre differential.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vehicle, PHYS_DT } from '../src/physics/Vehicle.js';
import { ROAD_IDS, OFFROAD_IDS, truckSpec, truckBase } from '../src/physics/trucks.js';
import { SURFACE, SURFACES } from '../src/physics/Surfaces.js';
import { CATEGORIES, optionsFor, optionAllowed, presetsFor, presetBuild, buildStats, TYRE_SIZES } from '../src/physics/Upgrades.js';
import { flat } from './grounds.mjs';
import { keysBend } from './drive.mjs';
import { Pursuit } from '../src/game/Pursuit.js';

const IDLE = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };

function run(v, ground, seconds, ctrl, until) {
  for (let i = 0, n = Math.round(seconds / PHYS_DT); i < n; i++) {
    v.step(typeof ctrl === 'function' ? ctrl(v) : ctrl, ground);
    if (!Number.isFinite(v.pos.x + v.pos.y + v.pos.z)) throw new Error('simulation blew up');
    if (until?.(v)) return i * PHYS_DT;
  }
  return null;
}

for (const id of ROAD_IDS) {
  test(`${id}: 0-100 km/h and top speed near the maker's figures, stops from 100 in 28-40 m`, () => {
    const real = truckBase(id).real, road = flat(SURFACE.ROAD);
    let v = new Vehicle(truckSpec(id));
    v.place(road, 0, 0, 0);
    run(v, road, 1.5, { ...IDLE, handbrake: 1 });                              // (settled on its springs)
    const t100 = run(v, road, 12, { ...IDLE, throttle: 1 }, (v) => v.vel.dot(v.fwd) * 3.6 >= 100);
    // (a little slower than the maker's, who launches on a warm, rubbered-in surface)
    assert.ok(t100 !== null && t100 > real.t100 * 0.9 && t100 < real.t100 * 1.25, `${id}: 0-100 in ${t100?.toFixed(2)} s (the maker: ${real.t100} s)`);
    const vmax = buildStats(truckSpec(id)).topSpeed;
    assert.ok(Math.abs(vmax - real.vmax) < real.vmax * 0.08, `${id}: ${vmax.toFixed(0)} km/h flat out (the maker: ${real.vmax})`);
    v = new Vehicle(truckSpec(id));
    v.place(road, 0, 0, 0);
    v.vel.set(0, 0, 100 / 3.6);
    for (const w of v.wheels) w.omega = 100 / 3.6 / v.spec.tyre.radius;
    run(v, road, 8, { ...IDLE, brake: 1 }, (v) => v.vel.dot(v.fwd) < 0.15);
    assert.ok(v.pos.z > 28 && v.pos.z < 40, `${id}: stopped from 100 in ${v.pos.z.toFixed(1)} m`);   // (the Senna: 29.5)
  });
}

test('a road car takes a road car\'s parts and its own tyres; a truck none of them', () => {
  for (const id of ROAD_IDS) {
    const base = truckBase(id);
    assert.ok(base.only?.tyre?.length, `${id}: its tyre sizes`);
    for (const d of TYRE_SIZES) assert.equal(optionAllowed(base, 'tyre', TYRE_SIZES.indexOf(d)), base.only.tyre.includes(d), `${id}: ${d}" tyres`);
    // no lockers, snorkel, armour or light bar; and every preset leaves it a road car on its own tyres
    for (const [cat, i] of [['diffs', 3], ['intake', 1], ['armor', 1], ['lights', 1], ['lift', 3]]) assert.ok(!optionAllowed(base, cat, i), `${id}: ${cat} ${i}`);
    for (const p of presetsFor(base)) {
      const b = presetBuild(base, p.id), st = buildStats(truckSpec(id, b));
      assert.ok(base.only.tyre.includes(b.tyre) && b.lift <= 1, `${id} ${p.id}`);
      for (const k of ['mass', 'cgHeight', 'clearance', 'topSpeed']) assert.ok(Number.isFinite(st[k]) && st[k] > 0, `${id} ${p.id}: ${k} ${st[k]}`);
    }
    const st = buildStats(truckSpec(id));
    assert.ok(st.clearance > 0.08 && st.clearance < 0.2 && st.tip > 45, `${id}: ${st.clearance.toFixed(3)} m clearance, tips at ${st.tip.toFixed(0)} degrees`);
  }
  for (const id of OFFROAD_IDS) {
    const base = truckBase(id);
    for (const cat of CATEGORIES) {
      if (cat.id === 'tyre' || cat.id === 'engine') continue;
      optionsFor(cat, id).forEach((o, i) => { if (o.road) assert.ok(!optionAllowed(base, cat.id, i), `${id}: ${cat.id} ${o.name}`); });
    }
    for (const d of [24, 25, 26]) assert.ok(!optionAllowed(base, 'tyre', TYRE_SIZES.indexOf(d)), `${id}: ${d}" road tyres`);
  }
});

/** The share of the drive torque on the front axle over a second flat out from a standstill. */
function frontShare(spec, ground) {
  const v = new Vehicle(spec);
  v.place(ground, 0, 0, 0);
  run(v, ground, 1, { ...IDLE, handbrake: 1 });
  let f = 0, r = 0;
  run(v, ground, 1, { ...IDLE, throttle: 1 }, (v) => { const T = v.dt.wheelT; f += T[0] + T[1]; r += T[2] + T[3]; });
  return { share: f / (f + r), v };
}

test('rear-wheel drive drives the rear wheels alone; it has no front axle to engage', () => {
  const spec = truckSpec(ROAD_IDS[0]);
  assert.equal(spec.trans.drive, 'rwd');
  const { share, v } = frontShare(spec, flat(SURFACE.ROAD));
  assert.ok(Math.abs(share) < 1e-6, `front share ${share}`);
  assert.equal(v.dt.fourWD, false);
  assert.equal(v.dt.setFourWD(true, 0), false);
});

test('all-wheel drive: the centre diff splits the drive; its coupling sends it to the axle that grips', () => {
  const awd = (centre) => {
    const spec = JSON.parse(JSON.stringify(truckSpec(ROAD_IDS[0])));
    Object.assign(spec.trans, { drive: 'awd', split: 0.3, centre });
    return spec;
  };
  // on a dry road, about the split
  const dry = frontShare(awd([0, 0]), flat(SURFACE.ROAD)).share;
  assert.ok(dry > 0.25 && dry < 0.35, `front share ${dry.toFixed(3)} on the road`);
  // the rear wheels on ice, the front on the road: an open centre diff gives the front no more than the spinning
  // rear takes; the coupling holds the axles together and the front pulls the car off the ice
  const ice = { height: () => 0, surfaceAt: (x, z) => SURFACES[z < 0 ? SURFACE.ICE : SURFACE.ROAD] };
  const go = (centre) => { const { v } = frontShare(awd(centre), ice); return v.pos.z; };
  const open = go([0, 0]), coupled = go([400, 0.3]);
  assert.ok(coupled > open + 0.3, `open centre ${open.toFixed(2)} m, coupled ${coupled.toFixed(2)} m`);
});

test('downforce: the wings press a road car onto the road with the square of its speed', () => {
  const spec = truckSpec(ROAD_IDS[0]), road = flat(SURFACE.ROAD);
  const load = (kmh) => {
    const v = new Vehicle(spec);
    v.place(road, 0, 0, 0);
    v.vel.set(0, 0, kmh / 3.6);
    for (const w of v.wheels) w.omega = kmh / 3.6 / spec.tyre.radius;
    v.dt.auto = false; v.dt.gear = v.dt.t.gears.length;                      // (coasting in top gear)
    let n = 0, k = 0;
    // the wheels' load over the last half second
    run(v, road, 1.5, IDLE, (v) => { if (v.time > 1) { n += v.wheels.reduce((s, w) => s + w.N, 0); k++; } });
    return n / k;
  };
  const q = 0.5 * 1.2 * (200 / 3.6) ** 2, expect = q * (spec.aero[0] + spec.aero[1]);
  const added = load(200) - load(30);
  assert.ok(Math.abs(added - expect) < 0.35 * expect, `${added.toFixed(0)} N more at 200 km/h (the wings: ${expect.toFixed(0)})`);
});

test('on the keys, full lock at speed: a road car holds the bend its tyres grip, its stability control catching the tail', () => {
  // (the 930 most of all: its engine behind the rear axle, its tail light on lift-off)
  for (const [id, surf, g] of [['p930', SURFACE.ROAD, 0.8], ['m4csl', SURFACE.ROAD, 1.0], ['senna', SURFACE.ROAD, 1.0], ['huracan', SURFACE.GRASS, 0.4], ['m4csl', SURFACE.GRASS, 0.35]]) {
    for (const kmh of [60, 120]) {
      const ground = flat(surf), v = new Vehicle(truckSpec(id));
      v.place(ground, 0, 0, 0);
      run(v, ground, 0.5, { ...IDLE, handbrake: 1 });
      const r = keysBend(v, ground, kmh), at = `${id} at ${kmh} km/h on ${surf === SURFACE.ROAD ? 'the road' : 'grass'}`;
      assert.ok(r.worst * 180 / Math.PI < 16, `${at}: slid ${(r.worst * 180 / Math.PI).toFixed(0)} degrees`);
      assert.ok(r.g > g, `${at}: ${r.g.toFixed(2)} g round the bend`);
    }
  }
});

// (the car rolling at a speed, everything turning as fast as it rolls)
const rolling = (id, kmh) => {
  const ground = flat(SURFACE.ROAD), v = new Vehicle(truckSpec(id));
  v.damage.setLevel('cosmetic'); v.place(ground, 0, 0, 0); v.dt.start?.();
  Pursuit.prototype.roll(v, kmh / 3.6);
  const go = (t, c, seen) => { for (let i = 0; i < t / PHYS_DT; i++) { v.step({ throttle: 0.4, brake: 0, steer: 0, handbrake: 0, ...c }, ground); seen?.(i * PHYS_DT); } };
  go(0.4);
  const slid = () => { const a = Math.atan2(v.fwd.x, v.fwd.z) - Math.atan2(v.vel.x, v.vel.z); return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) * 180 / Math.PI; };
  return { v, go, slid, turning: () => Math.abs(v.angVel.dot(v.up)) };
};

test('at 160 and 220 km/h on the keys a car turns as soon as it is asked, straightens as soon as it is let go, and never swings its tail', () => {
  for (const id of ['c8', 'huracan', 'p930', 'm3e30', 'cybertruck', 'prado']) for (const kmh of [160, 220]) {
    const { v, go, slid, turning } = rolling(id, kmh), at = `${id} at ${kmh} km/h`;
    let worst = 0; const see = () => { worst = Math.max(worst, slid()); };
    go(1.5, { steer: 1 }, see);
    const g = turning() * v.vel.length() / 9.81;
    assert.ok(g > (v.spec.road ? 0.75 : 0.4), `${at}: turns at ${g.toFixed(2)} g`);
    go(1.5, { steer: 1, throttle: 1 }, see);
    let last = 0; go(3, { steer: 0 }, (t) => { see(); if (turning() > 0.04) last = t; });
    assert.ok(last < 1.4, `${at}: still turning ${last.toFixed(1)} s after the key is let go`);
    assert.ok(worst < 6, `${at}: ${worst.toFixed(0)} degrees sideways`);
  }
});

test('at 250 km/h a sports car answers a key within a second, its way and not only its nose, and goes straight again as soon; its wings turn it too', () => {
  const pull = (id, kmh) => {
    const { v, go, slid } = rolling(id, kmh), G = []; let px = v.vel.x, pz = v.vel.z, worst = 0, key = 0;
    // (the key as the game eases it, core/Input.js; the pull averaged over 50 ms)
    const part = (t, want) => { const from = G.length; for (let i = 0; i < t * 60; i++) {
      key += Math.max(-(want ? 3.6 : 7) / 60, Math.min((want ? 3.6 : 7) / 60, want - key));
      go(1 / 60, { steer: key }, () => { G.push(((v.vel.x - px) * -pz + (v.vel.z - pz) * px) / PHYS_DT / Math.hypot(px, pz) / 9.81); px = v.vel.x; pz = v.vel.z; worst = Math.max(worst, slid()); });
    } return G.slice(from).map((_, i, A) => { let q = 0, n = 0; for (let j = Math.max(0, i - 12); j <= Math.min(A.length - 1, i + 12); j++) { q += Math.abs(A[j]); n++; } return q / n; }); };
    const on = part(3, 1), full = on.slice(-240).reduce((a, b) => a + b, 0) / 240, off = part(2, 0);
    return { full, worst, soon: on.findIndex((g) => g > 0.85 * full) * PHYS_DT, gone: off.findLastIndex((g) => g > 0.2 * full) * PHYS_DT };
  };
  for (const id of ['huracan', 'c8', 'r35', 'm4csl', 'senna']) {
    const r = pull(id, 250), at = `${id}: ${r.full.toFixed(2)} g, there in ${r.soon.toFixed(2)} s, gone in ${r.gone.toFixed(2)} s, ${r.worst.toFixed(0)} degrees sideways`;
    assert.ok(r.full > 0.9 && r.soon < 0.95 && r.gone < 1.1 && r.worst < 7, at);
  }
  // (800 kg of downforce on 1.4 t of McLaren; next to nothing on the Skyline)
  assert.ok(pull('senna', 250).full > 1.35 * pull('senna', 100).full && pull('r34', 250).full < 1.15 * pull('r34', 100).full);
});

test('hard on the brakes in a fast bend, on the keys or a steering wheel, the stability control holds the tail', () => {
  for (const id of ['c8', 'huracan', 'p930', 'sti', 'cybertruck', 'prado']) for (const wheel of [false, true]) {
    const { v, go, slid } = rolling(id, 160);
    // (the wheel turned for 0.8 g, a little more than some of them hold)
    const steer = wheel ? Math.min(1, 0.8 * 9.81 * (2.6 + 0.0045 * 44 * 44) / (44 * 44) / v.axles[0].spec.steer) : 1;
    let worst = 0;
    for (const [t, c] of [[1.2, {}], [1.8, { throttle: 0, brake: 1 }], [1, { steer: 0, throttle: 0 }]]) go(t, { steer, analogSteer: wheel, ...c }, () => { if (v.vel.length() > 6) worst = Math.max(worst, slid()); });
    assert.ok(worst < 14, `${id} ${wheel ? 'on a wheel' : 'on the keys'}: ${worst.toFixed(0)} degrees sideways`);
  }
});

test('a sports car stands on wider tyres behind than in front, as the real one does, and its front lets go first', () => {
  const [f, r] = truckSpec('c8').tyre.ends, [f2, r2] = truckSpec('r34').tyre.ends;
  assert.ok(r.load > 1.15 * f.load && r.grip > f.grip && r.slip < f.slip, 'the Corvette: 245 in front, 305 behind');
  assert.ok(f2.load === r2.load && f2.grip === r2.grip, 'the Skyline: the same four');
  assert.equal(truckSpec('prado').tyre.ends, null);
});
