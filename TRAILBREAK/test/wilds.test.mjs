// The Wilds (world/maps/wilds.js), the off-road world everyone starts in: its four maps built and joined, no tarmac in
// them, their tracks driven by a stock truck, their fords marked, their bogs deep, and its races, jobs and satnav.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateBigWorld } from '../src/world/BigWorldGen.js';
import { REGIONS, WORLDS, WORLD_DEFS, useWorld, worldOf, regionById, seamPairs } from '../src/world/maps/world.js';
import { OpenWorld, BOG_SPOTS } from '../src/world/OpenWorld.js';
import { TRAIL_HARD } from '../src/world/maps/grades.js';
import { RouteGraph } from '../src/game/Route.js';
import { jobsIn, placeOf } from '../src/game/Jobs.js';
import { homeOf, park } from '../src/world/homes.js';
import { Vehicle, PHYS_DT } from '../src/physics/Vehicle.js';
import { truckSpec, TRUCKS } from '../src/physics/trucks.js';
import { SURFACE } from '../src/physics/Surfaces.js';
import { followPath } from './drive.mjs';
import { hillFaults } from './grounds.mjs';

useWorld('wilds');
const opened = generateBigWorld({ yieldEvery: 1e9 }).then((done) => {
  const W = new OpenWorld(WORLD_DEFS.wilds);
  for (const R of REGIONS) W.add(R.id, done.get(R.id));
  return W;
});

test('the Wilds come first, and picking a world picks its maps', () => {
  assert.equal(Object.keys(WORLD_DEFS)[0], 'wilds');
  assert.deepEqual(REGIONS.map((r) => r.id), ['mudwater', 'timberfall', 'highfell', 'redledges']);
  assert.equal(worldOf('mudwater'), 'wilds');
  assert.equal(worldOf('coast'), 'world');
  assert.ok(regionById('coast'), 'a map of the other world is still found by its id');
  const ids = Object.values(WORLDS).flat().map((r) => r.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('four maps with no road in them and no step where they meet', async () => {
  const W = await opened;
  assert.ok(W.complete);
  let km = 0;
  for (const r of W.regions) {
    for (const t of r.map.trails) assert.equal(t.kind, 'trail', `${r.id}: ${t.name}`);
    let road = 0;
    for (let x = -1000; x <= 1000; x += 8) for (let z = -1000; z <= 1000; z += 8) if (r.world.surfaceId(x, z) === SURFACE.ROAD) road++;
    assert.equal(road, 0, `${r.id}: tarmac`);
    for (const t of r.world.data.trails) for (let k = 1; k < t.points.length; k++) km += Math.hypot(t.points[k][0] - t.points[k - 1][0], t.points[k][1] - t.points[k - 1][1]) / 1000;
  }
  assert.ok(km > 45, `${km.toFixed(0)} km of tracks`);
  for (const R of REGIONS.filter((r) => r.seams)) for (const [side, nid] of seamPairs(R)) {
    const A = W.byId.get(R.id), B = W.byId.get(nid), ew = side === 'west' || side === 'east';
    for (let q = -1000; q <= 1000; q += 5) {
      const x = ew ? (A.cx + B.cx) / 2 : A.cx + q, z = ew ? A.cz + q : (A.cz + B.cz) / 2;
      const d = Math.abs(A.world.terrain(x - A.cx, z - A.cz) - B.world.terrain(x - B.cx, z - B.cz));
      assert.ok(d < 0.1, `${R.id} / ${nid}: a step of ${d.toFixed(2)} m`);
    }
  }
});

test('each map has its own ground: bog and wood, hills of forest, bare rock and sand, moor and snow', async () => {
  const W = await opened, share = (id, s) => {
    const w = W.byId.get(id).world; let k = 0, n = 0;
    for (let x = -1000; x < 1000; x += 16) for (let z = -1000; z < 1000; z += 16) { n++; if (s.includes(w.surfaceId(x, z))) k++; }
    return k / n;
  };
  const mud = share('mudwater', [SURFACE.MUD]);
  assert.ok(mud > 0.08 && mud < 0.2, `Mudwater: ${(mud * 100).toFixed(0)}% mud, in hollows, not a plain of it`);
  assert.ok(share('redledges', [SURFACE.ROCK]) > 0.4 && share('redledges', [SURFACE.SAND]) > 0.12);
  assert.ok(share('highfell', [SURFACE.SNOW]) > 0.05 && share('highfell', [SURFACE.ICE]) > 0.003);
  const trees = Object.fromEntries(W.regions.map((r) => [r.id, r.world.trees.count]));
  assert.ok(trees.mudwater > 25000 && trees.timberfall > 25000 && trees.redledges < 3000, JSON.stringify(trees));
  const rise = (id) => { const w = W.byId.get(id).world; let a = 1e9, b = -1e9; for (let x = -1000; x < 1000; x += 20) for (let z = -1000; z < 1000; z += 20) { const h = w.terrain(x, z); a = Math.min(a, h); b = Math.max(b, h); } return b - a; };
  assert.ok(rise('highfell') > 180 && rise('timberfall') > 100, 'hills to climb');
});

test('nothing is built on a track, and every find is by one', async () => {
  const W = await opened, NEED = { station: 10, garage: 9, cabin: 7, flag: 4, logs: 6, firetower: 6, lookout: 6, mast: 5, sawmill: 12 };
  for (const r of W.regions) {
    const near = (x, z) => { let b = 1e9; for (const t of r.world.data.trails) for (const p of t.points) b = Math.min(b, Math.hypot(p[0] - x, p[1] - z)); return b; };
    for (const l of r.map.landmarks) assert.ok(near(l.x, l.z) > (NEED[l.type] || 6), `${r.id}: a ${l.type} ${near(l.x, l.z).toFixed(1)} m from a track's middle`);
    for (const b of r.map.beacons) assert.ok(near(b.x, b.z) < 18, `${r.id}: ${b.name} ${near(b.x, b.z).toFixed(0)} m off`);
  }
});

test('depth posts stand by the fords, clear of the track, their feet at its bed', async () => {
  const W = await opened, w = W.byId.get('mudwater').world, posts = w.roadside.filter((it) => it.kind === 'gauge');
  assert.ok(posts.length >= 8, `${posts.length} posts`);
  for (const p of posts) {
    const deep = w.water(p.x, p.z) - p.y;
    assert.ok(deep > 0.15 && deep < 1.6, `${deep.toFixed(2)} m on the post at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`);
    let near = 1e9;
    for (const t of w.data.trails) for (let k = 1; k < t.points.length; k++) {
      const [ax, az] = t.points[k - 1], [bx, bz] = t.points[k], l2 = (bx - ax) ** 2 + (bz - az) ** 2 || 1, u = Math.max(0, Math.min(1, ((p.x - ax) * (bx - ax) + (p.z - az) * (bz - az)) / l2));
      near = Math.min(near, Math.hypot(ax + (bx - ax) * u - p.x, az + (bz - az) * u - p.z));
    }
    assert.ok(near > 1.7 && near < 6, `the post at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}: ${near.toFixed(1)} m from the track's middle`);
  }
});

test('its bogs are where the fast travel says, and a stock truck stopped in one sinks', async () => {
  const W = await opened;
  for (const r of W.regions) {
    const got = r.world.data.deepBogs || [], said = BOG_SPOTS[r.id] || [];
    assert.equal(got.length, said.length, r.id);
    got.forEach(([x, z], i) => assert.ok(Math.hypot(x - said[i][0], z - said[i][1]) < 3, `${r.id} bog ${i}: at ${x.toFixed(0)}, ${z.toFixed(0)}`));
    assert.equal(got.length, (r.map.deepBogs || []).length, `${r.id}: every bog it asks for is there`);
  }
  for (const r of W.regions) {
    (r.world.data.deepBogs || []).forEach(([x, z], i) => {
      const v = new Vehicle(truckSpec('thar'));
      v.place(r.world, x, z, 0);
      for (let k = 0; k < 6 / PHYS_DT; k++) v.step({ throttle: 0, brake: 1, steer: 0, handbrake: 1 }, r.world);
      const sunk = Math.max(...v.wheels.map((q) => q.sink || 0));
      assert.ok(sunk > 0.13, `${r.map.deepBogs[i].name}: ${(sunk * 100).toFixed(0)} cm in 6 s`);
    });
  }
});

test('a stock truck drives its easier tracks from end to end, through the mud, the water, the dunes and the snow', async () => {
  const W = await opened;
  // (one of each map's, each a different ground; how the rest go: README, "The Wilds")
  for (const [id, name, vmax] of [['mudwater', 'Drowned Road', 5], ['mudwater', 'North Woods Track', 7], ['timberfall', 'South Fork Track', 7], ['redledges', 'Pan Track', 7], ['redledges', 'Dune Run', 7], ['highfell', 'Low Fell Track', 7], ['highfell', 'East Top Track', 5]]) {
    const w = W.byId.get(id).world, L = w.worn.lines.find((l) => l.name === name), p = {}, path = [];
    for (let s = 6; s < L.len - 6; s += 2) { w.worn.pointAt(L, s, p); if (Math.max(Math.abs(p.x), Math.abs(p.z)) < w.half - 14) path.push([p.x, p.z]); }
    const v = new Vehicle(truckSpec('thar'));
    v.place(w, path[0][0], path[0][1], Math.atan2(path[2][0] - path[0][0], path[2][1] - path[0][1]));
    v.dt.setFourWD(true, 0);
    if (L.hard > 2) v.dt.setRange(true, 0);
    const run = followPath(v, w, path, { vmax, seconds: 60 + 2.2 * L.len / vmax });
    assert.ok(run.reached, `${name}: stopped at ${run.at.map(Math.round)}`);
  }
});

test('every graded track is one of its map\'s, of every grade, and none is loose at its end', async () => {
  const W = await opened, grades = new Set();
  for (const r of W.regions) {
    const T = r.world.data.trails;
    for (const h of Object.values(TRAIL_HARD[r.id])) grades.add(h);
    for (const name of Object.keys(TRAIL_HARD[r.id])) assert.ok(T.some((t) => t.name === name), `${r.id}: ${name}`);
  }
  assert.deepEqual([...grades].sort(), [2, 3, 4, 5]);
});

test('races, jobs and the satnav: along the tracks, and never up the slope that only goes down', async () => {
  const W = await opened, g = new RouteGraph(W.data.trails, { hubs: W.hubs });
  const events = W.events(), rallies = events.filter((e) => e.kind === 'rally');
  assert.ok(rallies.length >= 11, `${rallies.length} rallies`);
  for (const e of rallies) {
    assert.ok(e.length > 400 && e.par.gold < e.par.silver && e.par.silver < e.par.bronze, e.id);
    const kmh = e.length / e.par.gold * 3.6;
    assert.ok(kmh > 7 && kmh < 36, `${e.id}: gold at ${kmh.toFixed(0)} km/h on average`);
  }
  for (const e of events) assert.ok(events.every((q) => q === e || Math.hypot(q.start.x - e.start.x, q.start.z - e.start.z) > 8), `${e.id}: its start clear of the others'`);
  assert.deepEqual(hillFaults(W), []);
  const jobs = jobsIn('wilds');
  assert.ok(jobs.length >= 6);
  for (const j of jobs) {
    const a = placeOf(j.from), b = placeOf(j.to), r = g.route(a.x, a.z, b.x, b.z);
    assert.equal(worldOf(j.from.region || j.from.station), 'wilds');
    assert.ok(Math.abs(r.length / 1000 - j.km) < 0.35, `${j.id}: ${(r.length / 1000).toFixed(1)} km by the satnav, ${j.km} km said`);
    assert.ok(r.onTrail > r.length * 0.85, `${j.id}: ${(r.onTrail / r.length * 100).toFixed(0)}% on tracks`);
  }
  const hut = placeOf({ station: 'highfell' }), top = placeOf({ region: 'highfell', type: 'mast' }), R = W.byId.get('highfell');
  const shoot = R.world.data.trails.find((t) => t.name === 'Scree Shoot').points, mid = shoot[shoot.length >> 1];
  for (const [x, z] of g.route(hut.x, hut.z, top.x, top.z).points) assert.ok(Math.hypot(x - mid[0] - R.cx, z - mid[1] - R.cz) > 30, 'not up the Scree Shoot');
});

test('every truck has a place of its own to start from in it, on ground it can stand on', async () => {
  const W = await opened;
  for (const id of Object.keys(TRUCKS)) {
    const h = homeOf(id, 'wilds');
    assert.equal(worldOf(h.region), 'wilds', id);
    assert.ok(W.water(h.x, h.z) < W.terrain(h.x, h.z) + 0.05, `${id}: in water`);
  }
  assert.equal(typeof park, 'function');
});

test('logs across a track are trunks, not bumps in the mud: straight, solid, drawn where the tyres have them', async () => {
  const W = await opened, r = W.byId.get('mudwater'), w = r.world, up = [];
  assert.ok(w.logs.length > 200, `${w.logs.length} logs`);
  for (const o of w.logs) for (const u of [-0.8, 0.8]) { const t = u - o.u0; up.push(o.y + o.dy * t + (o.r0 + o.r1) / 2 - w.terrain(o.x + o.dx * t, o.z + o.dz * t)); }
  up.sort((a, b) => a - b);
  assert.ok(up[Math.floor(up.length * 0.05)] > 0.04 && up[Math.floor(up.length * 0.95)] < 0.36, 'out of the ground where the wheels go, none of them a wall');
  // a truck set down on a road of them: on top, however soft the mud under them, and it stays there
  const G = w.worn, P = {}; let n = 0;
  for (const L of G.lines) for (const o of L.obs || []) {
    if (o.k !== 'corduroy' || n >= 4 || !G.pointAt(L, (o.a + o.b) / 2, P)) continue;
    const x = P.x, z = P.z, v = new Vehicle(truckSpec('hummerev')); v.place(w, x, z, Math.atan2(P.dx, P.dz));
    // (long enough a road for both its axles: a log under or just ahead of every wheel, and just behind it)
    const by = (q, k) => [0.06, 0.12, 0.18].some((d) => w.logTop(q.hub.x + q.headX * d * k, q.hub.z + q.headZ * d * k) > -Infinity);
    v.step({ throttle: 0, brake: 1, steer: 0, handbrake: 1 }, w);
    if (!v.wheels.every((q) => by(q, 1) && by(q, -1))) continue;
    n++;
    for (let i = 0; i < 4 / PHYS_DT; i++) v.step({ throttle: 0, brake: 1, steer: 0, handbrake: 1 }, w);
    const R = v.spec.tyre.radius;
    for (const q of v.wheels) {
      assert.equal(q.surf.sink, 0, 'standing on wood');
      for (let a = -0.8; a <= 0.8; a += 0.1) {
        const top = w.logTop(q.hub.x + q.headX * Math.sin(a) * R, q.hub.z + q.headZ * Math.sin(a) * R), low = q.hub.y - Math.cos(a) * R;
        assert.ok(top - low < q.pen + 0.05, `a log ${((top - low - q.pen) * 100).toFixed(1)} cm inside the tyre`);
      }
    }
  }
  assert.ok(n >= 2, `${n} log roads stood on`);
});
