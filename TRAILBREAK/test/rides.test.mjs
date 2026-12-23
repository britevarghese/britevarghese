// The people of the world at the wheel: how they drive (game/Pilot.js) and their outings (game/Rides.js, game/drives.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vehicle, PHYS_DT } from '../src/physics/Vehicle.js';
import { truckSpec } from '../src/physics/trucks.js';
import { SURFACES } from '../src/physics/Surfaces.js';
import { Pilot, TAKES, paced } from '../src/game/Pilot.js';
import { Ride, Rides, FLEET, KEEPERS } from '../src/game/Rides.js';
import { DRIVES } from '../src/game/drives.js';
import { Bystander, Company, footing, folkOf } from '../src/game/Folk.js';
import { MIND_FILE, Mind, placeOf } from '../src/game/Mind.js';
import { REGIONS, useWorld } from '../src/world/maps/world.js';
import fs from 'node:fs';

const NAMED = Object.fromEntries(SURFACES.map((s) => [s.name, s]));
/** A field: a stream across it at z 60 (0.35 m deep), a bog from z 95 to 112, a hill from z 140, a wood either side of the track. */
const field = ({ trees = true, wide = 5.5 } = {}) => {
  const height = (x, z) => (Math.abs(z - 60) < 4 ? -0.55 * Math.cos((z - 60) / 8 * Math.PI) : z > 140 && z < 190 ? 0.14 * (z - 140) : z >= 190 ? 7 : 0);
  return { height, terrain: height, inBounds: () => true, boulderTop: () => -Infinity, water: (x, z) => (Math.abs(z - 60) < 5 ? -0.15 : -1e9), surfaceId: () => 0,
    surfaceAt: (x, z) => (z > 95 && z < 112 ? NAMED.mud : NAMED.dirt), maxSinkAt: (x, z) => (z > 95 && z < 112 ? 0.18 : 0),
    treesNear: (x, z, r, out) => { out.length = 0; if (trees) for (const sd of [-1, 1]) { const tz = Math.round(z / 3) * 3; if (Math.hypot(sd * wide - x, tz - z) < r + 0.25) out.push({ x: sd * wide, z: tz, r: 0.25, y: height(0, tz), cap: 1e9, top: 12, u: -1, i: 0, tree: true }); } return out; } };
};
const straight = (to, from = 0) => Array.from({ length: Math.round((to - from) / 6) + 1 }, (_, i) => [0, from + i * 6]);
function run(v, g, P, secs, each = () => {}, folk = [], trucks = []) { for (let t = 0; t < secs; t += 1 / 30) { const c = P.drive(1 / 30, folk, trucks); for (let k = 0; k < 16; k++) v.step(c, g); each(t, c); if (P.going === 'there') return t; } return Infinity; }
const truck = (g, x = 0, z = 0, yaw = 0, id = 'shepherd') => { const v = new Vehicle(truckSpec(id)); v.place(g, x, z, yaw); return v; };

test('along a track through a stream, a bog and up a hill: there, on the track, each taken as a driver would', () => {
  const g = field(), v = truck(g), P = new Pilot(v, g, straight(204)), seen = new Map(); let off = 0, still = 0, low = false, dry = true;
  const t = run(v, g, P, 160, () => {
    const z = v.pos.z; if (!seen.has(P.ahead)) seen.set(P.ahead, z); off = Math.max(off, Math.abs(v.pos.x));
    if (Math.abs(z - 60) < 3.5) { dry = false; if (Math.abs(v.speed ?? v.vel.dot(v.fwd)) < 0.2) still += 1 / 30; }
    if (z > 97 && z < 110) low ||= v.dt.low;
  });
  assert.ok(t < 150, `there in ${t} s`); assert.ok(off < 1.5, `${off.toFixed(1)} m off the track`); assert.ok(!dry && still < 1, 'no stopping in the water'); assert.ok(low, 'low range in the bog');
  assert.ok(seen.get('water') < 58 && seen.get('water') > 20, `the water seen from ${seen.get('water')}`); assert.ok(seen.get('mire') < 97, 'the bog before it is in it');
});

test('no faster into a bend than it can take, and round it', () => {
  const g = { ...field({ trees: false }), height: () => 0, terrain: () => 0, water: () => -1e9, surfaceAt: () => NAMED.dirt, maxSinkAt: () => 0 }, way = [...straight(90), ...Array.from({ length: 6 }, (_, i) => [14 - 14 * Math.cos((i + 1) / 6 * Math.PI / 2), 90 + 14 * Math.sin((i + 1) / 6 * Math.PI / 2)]), ...Array.from({ length: 12 }, (_, i) => [20 + i * 6, 104])];
  const v = truck(g), P = new Pilot(v, g, way); let wide = 0, fast = 0, top = 0;
  const t = run(v, g, P, 90, () => { const w = P.way[P.at]; wide = Math.max(wide, Math.hypot(w[0] - v.pos.x, w[1] - v.pos.z)); const s = v.vel.length(); top = Math.max(top, s); if (v.pos.z > 93 && v.pos.x < 12) fast = Math.max(fast, s); });
  assert.ok(t < 80, `${t}`); assert.ok(top > 7, `${(top * 3.6).toFixed(0)} km/h on the straight`); assert.ok(fast < 7.2, `${(fast * 3.6).toFixed(0)} km/h in the bend`); assert.ok(wide < 2.4, `${wide.toFixed(1)} m wide`);
});

test('somebody on the track is stopped for; a truck left on it is gone round; one facing the wrong way turns round', () => {
  const g = { ...field({ trees: false }), height: () => 0, terrain: () => 0, water: () => -1e9, surfaceAt: () => NAMED.dirt, maxSinkAt: () => 0 };
  let v = truck(g), P = new Pilot(v, g, straight(90)), least = Infinity; const who = { x: 0.2, z: 45 };
  run(v, g, P, 14, () => { least = Math.min(least, who.z - v.pos.z - v.spec.hull[0].h[2]); }, [who]);
  assert.ok(least > 0.9, `${least.toFixed(1)} m short of them`); assert.equal(P.ahead, 'folk');
  v = truck(g); P = new Pilot(v, g, straight(100)); const T = { x: 0, z: 45, vx: 0, vz: 0, l: 2.2, w: 0.95 }; least = Infinity;
  const t = run(v, g, P, 90, () => { const dx = Math.abs(v.pos.x - T.x) - 1.9, dz = Math.abs(v.pos.z - T.z) - 4.4; least = Math.min(least, Math.max(dx, dz)); }, [], [T]);
  assert.ok(t < 85, 'past it'); assert.ok(least > 0.05, `${least.toFixed(2)} m between them`);
  v = truck(g, 0, 20, Math.PI); P = new Pilot(v, g, straight(80, 20)); assert.ok(run(v, g, P, 80) < 75, 'turned round and there');
});

test('your truck shutting the track is never run into, nor somebody on a road at speed; they give it up and go home', () => {
  // (a wood both sides: no way round)
  const g = field({ wide: 2.9 }), flat = { ...g, height: () => 0, terrain: () => 0, water: () => -1e9, surfaceAt: () => NAMED.dirt, maxSinkAt: () => 0 };
  let v = truck(flat), P = new Pilot(v, flat, straight(90)), least = Infinity; const T = { x: 0, z: 50, vx: 0, vz: 0, l: 2.2, w: 0.95 };
  run(v, flat, P, 60, () => { least = Math.min(least, T.z - T.l - v.pos.z - v.spec.hull[0].h[2]); }, [], [T]);
  assert.ok(least > 0.5 && least < 4, `${least.toFixed(2)} m between them`); assert.ok(P.waited > 20, `${P.waited} s waited`);
  const p = new Bystander({ id: 'zoe', name: 'zoe', x: 0, z: -8, yaw: 0, region: 'mudwater', by: 'garage 281,584', job: 'mechanic', stance: 0.2, seed: 0.4, seats: [], marks: [], beacons: [] }), way = straight(204), states = new Set();
  const R = new Rides({ world: flat, graph: { route: (x0, z0, x1, z1) => ({ points: [[x0, z0], ...(z0 < z1 ? way : [...way].reverse()).filter(([, z]) => z > Math.min(z0, z1) + 3 && z < Math.max(z0, z1) - 3), [x1, z1]] }) }, folk: () => [], placeOf: () => placeOf('mudwater'), most: 1 });
  const r = new Ride(5000, p, 'shepherd', 'trail', '#888', { x: 0, z: 0, yaw: 0 }, [{ name: 'Camp Ford', x: 0, z: 200 }]); r.wake(flat); p.ride = r; R.all.push(r); r.to = r.dests[0]; R.aboard(r); T.spheres = truck(flat, 0, 50).hullSpheres; Object.assign(T, truck(flat, 0, 50)); T.x = 0; T.z = 50; T.vx = T.vz = 0;
  for (let t = 0; t < 110 && r.state !== 'home'; t += 1 / 30) { R.update(1 / 30, { x: 5, z: 30 }, [T], { hour: 10, rain: false }); states.add(r.state); }
  assert.deepEqual([...states], ['out', 'back', 'home']); assert.ok(!p.riding && Math.hypot(r.x, r.z) < 6, `parked ${Math.hypot(r.x, r.z).toFixed(1)} m from where it stood`);
  const road = { ...field({ trees: false }), height: () => 0, terrain: () => 0, water: () => -1e9, surfaceAt: () => NAMED.road, maxSinkAt: () => 0 }, who = { x: 0, z: 260 }; let top = 0; least = Infinity;
  v = truck(road); P = new Pilot(v, road, straight(400), { road: () => true }); P.take = 'push';
  run(v, road, P, 40, () => { if (P.ahead === 'open') P.take = 'push'; top = Math.max(top, v.vel.length()); least = Math.min(least, who.z - v.pos.z - v.spec.hull[0].h[2]); }, [who]);
  assert.ok(top > 14, `${(top * 3.6).toFixed(0)} km/h`); assert.ok(least > 0.9, `${least.toFixed(1)} m short of them`);
});

test('their mind says how to take what is ahead, and only as it can be taken', () => {
  const g = field(), P = new Pilot(truck(g), g, straight(100)); P.ahead = 'water'; P.take = 'wade';
  assert.equal(P.decide('push'), false); assert.equal(P.take, 'wade'); P.ahead = 'open'; assert.equal(P.decide('push'), true); assert.equal(P.take, 'push');
  const [file] = MIND_FILE.split('?'), raw = fs.readFileSync(new URL('../public' + file, import.meta.url)), mind = new Mind(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
  let seed = 9; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647, M = (o) => ({ me: 'marcus', job: 'mechanic', land: 'mud', time: 'noon', sky: 'clear', truck: 'none', rig: 'none', dirt: 'clean', dmg: 'fine', with: 'alone', last: 'cruise', turn: 0, heard: null, ahead: 'open', going: 'rolling', ...o });
  // (what it was taught of driving: the likeliest answer to each is a good driver's)
  const share = (o, acts, n = 60) => Array.from({ length: n }, () => mind.think(M(o), { rand }).act).filter((a) => acts.includes(a)).length / n;
  for (const [o, acts, least] of [[{ ahead: 'water' }, ['wade', 'ease'], 0.9], [{ ahead: 'mire' }, ['low', 'push'], 0.9], [{ ahead: 'climb' }, ['low', 'cruise', 'push'], 0.9], [{ ahead: 'open' }, ['cruise', 'push', 'ease', 'horn'], 0.95], [{ ahead: 'folk' }, ['ease', 'yield', 'horn'], 0.9], [{ ahead: 'mire', going: 'stuck' }, ['back', 'low'], 0.9], [{ going: 'there' }, ['park', 'home'], 0.9]]) { const s = share(o, acts); assert.ok(s >= least, `${JSON.stringify(o)}: ${s} of ${acts}`); }
  const words = Array.from({ length: 80 }, () => mind.think(M({ ahead: 'water' }), { rand, can: TAKES.water })).filter((t) => t.words.length); assert.ok(words.length > 10); assert.ok(words.filter((t) => t.about === 'wheel').length / words.length > 0.9, 'talks of the driving');
});

test('an outing: to the truck, in, there, a while, home, out, and back to their place; seen close up or from afar', () => {
  const g = field({ trees: false }), way = straight(204), graph = { route: (x0, z0, x1, z1) => { const p = way.filter(([, z]) => z > Math.min(z0, z1) + 3 && z < Math.max(z0, z1) - 3); if (z0 > z1) p.reverse(); return { points: [[x0, z0], ...p, [x1, z1]] }; } };
  for (const eye of [{ x: 10, z: 60 }, { x: 0, z: -190 }]) {
    const p = new Bystander({ id: 'marcus', name: 'marcus', x: 5, z: -14, yaw: 0, region: 'mudwater', by: 'garage 281,584', job: 'mechanic', stance: 0.2, seed: 0.4, seats: [], marks: [], beacons: [{ name: 'Camp Ford', x: 0, z: 204 }] });
    const was = DRIVES.mudwater; DRIVES.mudwater = { 'garage 281,584': ['Camp Ford'] };
    try {
      const R = new Rides({ world: g, graph, folk: () => (p.riding ? [] : [p]), placeOf: () => placeOf('mudwater'), most: 1 }), seen = []; let modes = new Set(), far = 0;
      for (let t = 0; t < 420; t += 1 / 30) {
        R.update(1 / 30, eye, [], { hour: 10, rain: false }); const r = R.all[0];
        if (!p.riding) p.update(1 / 30, R.all.map((q) => R.body(q)), (x, z) => footing(g, x, z));
        if (Math.abs(t - 3) < 0.01) { assert.ok(R.ready(p), 'ready'); assert.ok(R.go(p, 'Off to Camp Ford.')); }
        if (r && seen.at(-1) !== r.state) seen.push(r.state); if (r?.rider) { modes.add(r.mode); far = Math.max(far, r.z); assert.ok(r.v.up.y > 0.8, 'on its wheels'); }
        if (r?.drives && r.state === 'home' && Math.hypot(p.x - p.home.x, p.z - p.home.z) < 0.4) break;
      }
      assert.deepEqual(seen, ['home', 'boarding', 'out', 'there', 'back', 'home']); assert.ok(far > 190, `as far as ${far}`); assert.ok(!p.riding); assert.ok(Math.hypot(p.x - p.home.x, p.z - p.home.z) < 0.5, 'back in their place');
      assert.ok(eye.z > 0 ? modes.has('awake') : modes.has('picture'), [...modes].join());
    } finally { DRIVES.mudwater = was; }
  }
});

test('off to their truck, nothing else turns them back: not a thought that was already on its way', async () => {
  const g = field({ trees: false }), p = new Bystander({ id: 'freya', name: 'freya', x: 5, z: -14, yaw: 0, region: 'mudwater', by: 'garage 281,584', job: 'mechanic', stance: 0.2, seed: 0.4, seats: [], marks: [], beacons: [{ name: 'Camp Ford', x: 0, z: 204 }] });
  const was = DRIVES.mudwater; DRIVES.mudwater = { 'garage 281,584': ['Camp Ford'] };
  try {
    let answer = null; const R = new Rides({ world: g, graph: { route: (a, b, c, d) => ({ points: [[a, b], [0, 40], [0, 90], [0, 150], [c, d]] }) }, folk: () => (p.riding ? [] : [p]), placeOf: () => placeOf('mudwater'), most: 1 });
    const C = new Company({ world: g, placeOf: () => placeOf('mudwater'), tell: () => '', rides: R, ask: () => new Promise((r) => { answer = r; }) }), now = { hour: 10, rain: false }, eye = { x: 8, z: -8 };
    const step = (n) => { for (let i = 0; i < n; i++) { R.update(1 / 30, eye, [], now); if (!p.riding) { p.update(1 / 30, R.all.map((q) => R.body(q)), (x, z) => footing(g, x, z)); C.update(1 / 30, [p], eye, now); } } };
    p.left = 0; step(60); for (let i = 0; i < 400 && !answer; i++) step(1);
    assert.ok(answer, 'they had a thought on its way'); assert.ok(R.go(p, 'Camp Ford')); answer({ act: 'dance', about: 'self', words: [] }); await new Promise((r) => setTimeout(r, 0));
    assert.equal(p.act, 'drive'); step(30 * 12); assert.equal(R.all[0].rider, p, 'in the truck'); assert.equal(R.all[0].state, 'out');
  } finally { DRIVES.mudwater = was; }
});

test('from whichever side of it they stand, they walk round their truck to its door, not into it, and home round it again', () => {
  const g = { ...field({ trees: false }), height: () => 0, terrain: () => 0, water: () => -1e9, surfaceAt: () => NAMED.dirt, maxSinkAt: () => 0 };
  for (let k = 0; k < 12; k++) {
    const a = k / 12 * 2 * Math.PI, p = new Bystander({ id: 'nina', name: 'nina', x: Math.sin(a) * 6, z: Math.cos(a) * 6, yaw: 0, region: 'mudwater', by: 'garage 281,584', job: 'mechanic', stance: 0.2, seed: 0.4, seats: [], marks: [], beacons: [] });
    const R = new Rides({ world: g, graph: { route: (x0, z0, x1, z1) => ({ points: [[x0, z0], [0, 20], [0, 60], [x1, z1]] }) }, folk: () => [], placeOf: () => placeOf('mudwater'), most: 1 }), r = new Ride(5000, p, 'thar', 'trail', '#888', { x: 0, z: 0, yaw: 0.6 }, [{ name: 'Camp Ford', x: 0, z: 90 }]); r.wake(g); p.ride = r; R.all.push(r);
    const now = { hour: 10, rain: false }, eye = { x: 4, z: 4 }, step = () => { R.update(1 / 30, eye, [], now); if (!p.riding) p.update(1 / 30, R.all.map((q) => R.body(q)), (x, z) => footing(g, x, z)); }, inside = () => { const b = R.body(r), s = Math.sin(b.yaw), c = Math.cos(b.yaw), dx = p.x - b.x, dz = p.z - b.z; return Math.max(Math.abs(dx * s + dz * c) - b.l, Math.abs(dx * c - dz * s) - b.w); };
    for (let i = 0; i < 30; i++) step(); assert.ok(R.go(p, 'Camp Ford')); let t = 0, near = 9; for (; t < 20 && !r.rider; t += 1 / 30) { near = Math.min(near, inside()); step(); }
    assert.equal(r.rider, p, `in it from ${k * 30} degrees`); assert.ok(near > 0.2, `${near.toFixed(2)} m clear of it`);
    r.v.vel.set(0, 0, 0); R.out(r); r.state = 'home'; near = 9; for (t = 0; t < 20 && Math.hypot(p.x - p.home.x, p.z - p.home.z) > 0.3; t += 1 / 30) { near = Math.min(near, inside()); step(); }
    assert.ok(t < 19, `home again to ${k * 30} degrees`); assert.ok(near > 0.2, `${near.toFixed(2)} m clear of it`);
  }
});

test('home again they rest a while, then go somewhere else; what they say they will do is what they do; nobody sets off in your race', () => {
  const g = { ...field({ trees: false }), height: () => 0, terrain: () => 0, water: () => -1e9, surfaceAt: () => NAMED.dirt, maxSinkAt: () => 0 }, dests = [['Widow Ford', 60], ['The Drowned Wood', 70], ['Tower Knoll', 80]].map(([name, z]) => ({ name, x: 0, z }));
  const p = new Bystander({ id: 'amara', name: 'amara', x: 4, z: -3, yaw: 0, region: 'mudwater', by: 'garage 281,584', job: 'mechanic', stance: 0.2, seed: 0.7, seats: [], marks: [], beacons: [] }), R = new Rides({ world: g, graph: { route: (a, b, c, d) => ({ points: [[a, b], [0, 20], [c, d]] }) }, folk: () => [], placeOf: () => placeOf('mudwater'), most: 1 }), r = new Ride(5000, p, 'thar', 'trail', '#888', { x: 0, z: 0, yaw: 0 }, dests);
  r.wake(g); r.mode = 'asleep'; p.ride = r; R.all.push(r);
  const P = placeOf('mudwater'), names = R.reach(p, P); assert.deepEqual(names.FORD, ['Widow Ford']); assert.deepEqual(names.HILL, ['Tower Knoll']); assert.deepEqual(names.SPOT, ['the Drowned Wood']);
  R.hold = true; assert.equal(R.go(p, 'Off to the Drowned Wood.'), false); R.hold = false; assert.ok(R.go(p, 'Off to the Drowned Wood.')); assert.equal(r.to.name, 'The Drowned Wood');
  assert.deepEqual(R.names(r, P).SPOT, ['the Drowned Wood']); r.state = 'back'; assert.deepEqual(R.names(r, P).SPOT, ['Mudwater Camp']);
  r.state = 'home'; r.drives = 1; r.t = 5; assert.equal(R.ready(p), false, 'resting'); r.t = 100; assert.ok(R.ready(p));
  assert.ok(!R.reach(p, P).SPOT.includes('the Drowned Wood')); for (let i = 0; i < 20; i++) { r.state = 'home'; r.t = 100; r.to = dests[1]; assert.ok(R.go(p, '')); assert.notEqual(r.to.name, 'The Drowned Wood'); }
});

test('their truck is never put where yours stands', () => {
  const g = { ...field({ trees: false }), height: () => 0, terrain: () => 0, water: () => -1e9, surfaceAt: () => NAMED.dirt, maxSinkAt: () => 0 }, was = DRIVES.mudwater; DRIVES.mudwater = { 'garage 281,584': ['Camp Ford'] };
  try {
    const who = () => new Bystander({ id: 'tomas', name: 'tomas', x: 0, z: 0, yaw: 0, region: 'mudwater', by: 'garage 281,584', job: 'mechanic', stance: 0.2, seed: 0.7, seats: [], marks: [], beacons: [{ name: 'Camp Ford', x: 0, z: 204 }] });
    const made = (trucks) => { const p = who(), R = new Rides({ world: g, graph: null, folk: () => [p], placeOf: () => placeOf('mudwater'), most: 1 }); R.update(1 / 30, { x: 9, z: 9 }, trucks, { hour: 10, rain: false }); return R.all[0]; };
    const free = made([]); assert.ok(free); const yours = { x: free.home.x, z: free.home.z, vx: 0, vz: 0, l: 2.2, w: 1 }, r = made([yours]); assert.ok(r); assert.ok(Math.hypot(r.home.x - yours.x, r.home.z - yours.z) >= 8);
  } finally { DRIVES.mudwater = was; }
});

test('pulling out round a bend by people standing about: none is brushed, and they make way for a truck that waits', () => {
  const g = { ...field({ trees: false }), height: () => 0, terrain: () => 0, water: () => -1e9, surfaceAt: () => NAMED.dirt, maxSinkAt: () => 0 };
  for (const [px, pz] of [[2.2, 6], [5.5, 6.5], [1.4, 4.5], [7, 9.5], [-1.6, 5]]) {
    const p = new Bystander({ id: 'amara', name: 'amara', x: px, z: pz, yaw: 0, region: 'mudwater', by: 'x 0,0', job: 'mechanic', stance: 0.2, seed: 0.7, seats: [], marks: [], beacons: [] }), v = truck(g), P = new Pilot(v, g, [[0, 0], [1, 5], [6, 8.5], [14, 9], [40, 9]]), h = v.spec.hull[0].h, T = { l: h[2], w: h[0], idle: false }; p.minded = true; let least = 9;
    const t = run(v, g, P, 60, () => { T.x = v.pos.x; T.z = v.pos.z; T.vx = v.vel.x; T.vz = v.vel.z; T.yaw = Math.atan2(v.fwd.x, v.fwd.z); T.waits = P.waited > 1 ? P.whom : null; p.update(1 / 30, [T], () => true);
      const s = Math.sin(T.yaw), c = Math.cos(T.yaw), dx = p.x - T.x, dz = p.z - T.z; least = Math.min(least, Math.max(Math.abs(dx * s + dz * c) - T.l, Math.abs(dx * c - dz * s) - T.w)); }, [p]);
    assert.ok(t < 55, `${px},${pz}: past them`); assert.ok(least > 0.5, `${px},${pz}: ${least.toFixed(2)} m from them`);
  }
});

test('they only set off for places that are there, from buildings that are', () => {
  let n = 0;
  for (const w of ['wilds', 'world']) { useWorld(w); for (const R of REGIONS) for (const [by, list] of Object.entries(DRIVES[R.id] || {})) { const [type, at] = by.split(' '), [x, z] = at.split(',').map(Number); assert.ok(KEEPERS.has(type) && R.map.landmarks.some((l) => l.type === type && Math.round(l.x) === x && Math.round(l.z) === z), `${R.id}: ${by}`); for (const b of list) { n++; assert.ok(R.map.beacons.some((q) => q.name === b), `${R.id}: ${b}`); } } }
  useWorld('wilds'); assert.ok(n > 25, `${n} drives`);
  for (const l of Object.values(FLEET)) for (const [id] of l) assert.ok(truckSpec(id).mass > 500);
  void folkOf; void PHYS_DT; void paced;
});
