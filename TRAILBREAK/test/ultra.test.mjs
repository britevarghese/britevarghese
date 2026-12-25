// Ultra Pro (world/maps/ultra.js), the hardest world: its three maps built and joined; its mud with no bottom, that stops
// a stock truck and lets a mud build through with its winch; its trenches; its clay, slick; and a trunk to winch from
// wherever one is wanted.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateBigWorld } from '../src/world/BigWorldGen.js';
import { REGIONS, WORLD_DEFS, useWorld, worldOf, seamPairs } from '../src/world/maps/world.js';
import { OpenWorld, BOG_SPOTS } from '../src/world/OpenWorld.js';
import { TRAIL_HARD } from '../src/world/maps/grades.js';
import { plan, liftOf, GRADES } from '../src/world/Obstacles.js';
import { WINCH_CAP } from '../src/world/Breakables.js';
import { RouteGraph } from '../src/game/Route.js';
import { jobsIn, placeOf } from '../src/game/Jobs.js';
import { homeOf } from '../src/world/homes.js';
import { Vehicle, PHYS_DT } from '../src/physics/Vehicle.js';
import { truckSpec, TRUCKS } from '../src/physics/trucks.js';
import { presetBuild } from '../src/physics/Upgrades.js';
import { SURFACE } from '../src/physics/Surfaces.js';
import { hillFaults, soft } from './grounds.mjs';
import { followPath } from './drive.mjs';

useWorld('ultra');
const DEF = WORLD_DEFS.ultra;
const opened = generateBigWorld({ yieldEvery: 1e9 }).then((done) => {
  const W = new OpenWorld(DEF);
  for (const R of REGIONS) W.add(R.id, done.get(R.id));
  W.setWet(DEF.soaked.wet, DEF.soaked.pond);
  return W;
});
const idle = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };

test('three maps, no road in them, nothing under a 4, and no step where they meet', async () => {
  const W = await opened;
  assert.deepEqual(W.regions.map((r) => r.id).sort(), ['maw', 'redback', 'tailings']);
  let km = 0;
  for (const r of W.regions) {
    for (const t of r.map.trails) { assert.equal(t.kind, 'trail'); assert.ok(t.hard >= 4, `${t.name}: graded ${t.hard}`); }
    assert.ok(Object.values(TRAIL_HARD[r.id]).filter((h) => h === 6).length >= 3, `${r.id}: its Ultra Pro tracks`);
    for (const t of r.world.data.trails) for (let k = 1; k < t.points.length; k++) km += Math.hypot(t.points[k][0] - t.points[k - 1][0], t.points[k][1] - t.points[k - 1][1]) / 1000;
  }
  assert.ok(km > 33, `${km.toFixed(0)} km of tracks`);
  assert.equal(GRADES[6].name, 'Ultra Pro');
  for (const R of REGIONS.filter((r) => r.seams)) for (const [side, nid] of seamPairs(R)) {
    const A = W.byId.get(R.id), B = W.byId.get(nid), ew = side === 'west' || side === 'east';
    for (let q = -1000; q <= 1000; q += 5) {
      const x = ew ? (A.cx + B.cx) / 2 : A.cx + q, z = ew ? A.cz + q : (A.cz + B.cz) / 2;
      assert.ok(Math.abs(A.world.terrain(x - A.cx, z - A.cz) - B.world.terrain(x - B.cx, z - B.cz)) < 0.1, `${R.id} / ${nid}: a step`);
    }
  }
});

test('nothing is built on a track, every find is by one, every bog is where the fast travel says', async () => {
  const W = await opened, NEED = { station: 10, garage: 9, house: 7, chaistall: 5, flag: 4, logs: 6, lookout: 6, mast: 5, sawmill: 12, mine: 9 };
  for (const r of W.regions) {
    const near = (x, z) => { let b = 1e9; for (const t of r.world.data.trails) for (const p of t.points) b = Math.min(b, Math.hypot(p[0] - x, p[1] - z)); return b; };
    for (const l of r.map.landmarks) assert.ok(near(l.x, l.z) > (NEED[l.type] || 6), `${r.id}: a ${l.type} ${near(l.x, l.z).toFixed(1)} m from a track's middle`);
    for (const b of r.map.beacons) assert.ok(near(b.x, b.z) < 18, `${r.id}: ${b.name} ${near(b.x, b.z).toFixed(0)} m off`);
    const got = r.world.data.deepBogs, said = BOG_SPOTS[r.id];
    assert.equal(got.length, r.map.deepBogs.length); assert.equal(got.length, said.length);
    got.forEach(([x, z], i) => assert.ok(Math.hypot(x - said[i][0], z - said[i][1]) < 3, `${r.id} ${r.map.deepBogs[i].name}: at ${x.toFixed(1)}, ${z.toFixed(1)}`));
  }
});

test('the deepest mud there is: the tracks through it no firmer than it is, but their own', async () => {
  const W = await opened, at = (id, name) => { const r = W.byId.get(id), i = r.map.deepBogs.findIndex((b) => b.name === name); return [r, r.world.data.deepBogs[i], r.map.deepBogs[i]]; };
  for (const [id, name] of [['maw', 'The Maw'], ['tailings', 'No Crust']]) {
    const [r, [x, z, br], def] = at(id, name), p = {}; let most = 0, n = 0, mud = 0;
    const L = r.world.worn.lines.find((l) => l.name === def.on);
    for (let s = 0; s < L.len; s += 2) { r.world.worn.pointAt(L, s, p); if (Math.hypot(p.x - x, p.z - z) > br * 0.55) continue; n++; if (r.world.surfaceId(p.x, p.z) === SURFACE.MUD) { mud++; most = Math.max(most, r.world.softness(p.x, p.z)); } }
    assert.ok(mud / n > 0.85, `${name}: ${(100 * mud / n).toFixed(0)}% of its track mud`);
    assert.ok(most > 10, `${name}: ${most.toFixed(1)} times softer than mud, on the track itself`);
    assert.ok(r.world.maxSinkAt(x + 8, z) > 1.1, `${r.world.maxSinkAt(x + 8, z).toFixed(2)} m to go down in it`);
  }
  const [r] = at('maw', 'The Maw'); let mud = 0, n = 0;
  for (let x = -250; x < 330; x += 8) for (let z = -230; z < 110; z += 8) { n++; if (r.world.surfaceId(x, z) === SURFACE.MUD) mud++; }
  assert.ok(mud / n > 0.7, `the basin: ${(100 * mud / n).toFixed(0)}% mud`);
});

test('what stops what: a stock truck in the first of it, a mud build not till it has no bottom', () => {
  const far = (build, k, psi) => {
    const g = soft(SURFACE.MUD, 0, k, false), v = new Vehicle(truckSpec('wrangler', build ? presetBuild(TRUCKS.wrangler, build) : undefined));
    v.place(g, 0, 0, 0); for (let q = 0; q < 120; q++) v.step({ ...idle, handbrake: 1 }, g);
    v.dt.setFourWD(true, 0); v.dt.setRange(true, 0); v.dt.setLocker('rear', true, 0); v.dt.setLocker('front', true, 0);
    v.psiTarget = psi; v.setPressure(psi); v.vel.z = 4;
    for (let q = 0; q < 22 / PHYS_DT && v.pos.z < 45; q++) v.step({ ...idle, throttle: v.vel.z < 4 ? 0.9 : 0.4 }, g);
    return v.pos.z;
  };
  assert.ok(far(null, 9, 30) < 12, 'a stock truck on road pressures: a few metres into the Throat');
  assert.ok(far('mudder', 7, 10) > 40, 'a mud build, let right down, drives the Sinkers');
  assert.ok(far('mudder', 16, 10) < 15, 'and not the heart of the Maw: that is for the winch');
});

test('a trunk to winch from, wherever a truck is stopped in the worst of it', async () => {
  const W = await opened;
  for (const [id, name] of [['maw', 'The Throat'], ['maw', 'Sinkers Line'], ['tailings', 'The Slurry'], ['tailings', 'Highwall'], ['redback', 'Rope Hill'], ['redback', 'Grease Pole']]) {
    const w = W.byId.get(id).world, L = w.worn.lines.find((l) => l.name === name), p = {}, near = [], bogs = w.data.deepBogs;
    for (let s = 30; s < L.len - 34; s += 6) {
      w.worn.pointAt(L, s, p);
      if (/Throat|Line|Slurry/.test(name) && !bogs.some(([x, z, r]) => Math.hypot(p.x - x, p.z - z) < r)) continue;
      w.treesNear(p.x + p.dx * 17, p.z + p.dz * 17, 17, near);
      const ok = near.some((t) => { const a = (t.x - p.x) * p.dx + (t.z - p.z) * p.dz, u = Math.abs((t.x - p.x) * p.dz - (t.z - p.z) * p.dx); return t.tree && t.cap >= WINCH_CAP && a > 6 && u < a * 0.8; });
      assert.ok(ok, `${name}: nothing to hook on to at ${s} m`);
    }
  }
});

test('trenches: only on an Ultra Pro track, deep, their walls a tyre can climb, meeting the bed at their ends', () => {
  const at = () => ({ ok: true, ground: 'earth', grade: 0.1, fall: 0, woods: true, rocky: false }), of = (hard) => plan({ hard, seed: 4021, len: 1500, width: 2.3 }, at);
  assert.ok(!of(5).some((o) => o.k === 'trench'));
  const T = of(6).filter((o) => o.k === 'trench');
  assert.ok(T.length >= 5, `${T.length} of them`);
  for (const o of T) {
    let deep = 0, steep = 0;
    for (let s = o.a; s <= o.b; s += 0.5) for (let u = -3; u < 3; u += 0.05) { const h = liftOf(o, s, u); deep = Math.min(deep, h); steep = Math.max(steep, Math.abs(liftOf(o, s, u + 0.05) - h) / 0.05); }
    assert.ok(deep < -0.22 && deep > -0.5, `${(-deep * 100).toFixed(0)} cm deep`);
    assert.ok(steep < 3.2, `walls at ${steep.toFixed(1)}`);
    for (let u = -2; u <= 2; u += 0.4) assert.ok(Math.abs(liftOf(o, o.a + 0.01, u)) < 0.01 && Math.abs(liftOf(o, o.b - 0.01, u)) < 0.01);
  }
});

test('its clay is slick when it is wet, which it always is; no other world\'s is', async () => {
  const W = await opened, w = W.byId.get('redback').world;
  const at = (id) => { for (let x = -900; x < 900; x += 7) for (let z = -900; z < 900; z += 7) if (w.surfaceId(x, z) === id && w.water(x, z) < w.terrain(x, z)) return w.surfaceAt(x, z).mu; return null; };
  assert.ok(at(SURFACE.DIRT) < 0.58, `${at(SURFACE.DIRT)}`);
  w.setWet(0, 0); assert.ok(at(SURFACE.DIRT) > 0.75); w.setWet(DEF.soaked.wet, DEF.soaked.pond);
  assert.ok(DEF.soaked.wet > 0.5 && !WORLD_DEFS.wilds.soaked && !WORLD_DEFS.world.soaked);
});

test('a mud build drives its tracks: down the Drown Road, over the Seven Gullies, through the Flooded Cut', { timeout: 400000 }, async () => {
  const W = await opened;
  for (const [id, name] of [['maw', 'Drown Road'], ['redback', 'Seven Gullies'], ['tailings', 'Flooded Cut']]) {
    const w = W.byId.get(id).world, L = w.worn.lines.find((l) => l.name === name), p = {}, path = [];
    for (let s = 6; s < Math.min(L.len - 6, 900); s += 2) { w.worn.pointAt(L, s, p); if (Math.max(Math.abs(p.x), Math.abs(p.z)) < w.half - 14) path.push([p.x, p.z]); }
    // (two goes, the second a little faster: in mud this deep the same truck may stop once in half a dozen runs, wherever it is)
    const runs = [];
    for (const vmax of [4.5, 5.5]) {
      const v = new Vehicle(truckSpec('wrangler', presetBuild(TRUCKS.wrangler, 'mudder')));
      v.place(w, path[0][0], path[0][1], Math.atan2(path[2][0] - path[0][0], path[2][1] - path[0][1]));
      v.dt.setFourWD(true, 0); v.dt.setRange(true, 0); v.dt.setLocker('rear', true, 0); v.dt.setLocker('front', true, 0); v.psiTarget = 10; v.setPressure(10);
      runs.push(followPath(v, w, path, { vmax, seconds: 420 }));
      if (runs.at(-1).reached) break;
    }
    assert.ok(runs.at(-1).reached, `${name}: stopped at ${runs.map((r) => r.at.map(Math.round)).join(' and ')}`);
  }
});

test('its races, jobs and starting places', async () => {
  const W = await opened, g = new RouteGraph(W.data.trails, { hubs: W.hubs }), events = W.events(), rallies = events.filter((e) => e.kind === 'rally');
  assert.ok(rallies.length >= 10, `${rallies.length} rallies`);
  for (const e of rallies) {
    assert.ok(e.length > 200 && e.par.gold < e.par.silver && e.par.silver < e.par.bronze, `${e.id}: ${e.length.toFixed(0)} m`);
    const kmh = e.length / e.par.gold * 3.6;
    assert.ok(kmh > 5 && kmh < 26, `${e.id}: gold at ${kmh.toFixed(0)} km/h on average`);
  }
  for (const e of events) assert.ok(events.every((q) => q === e || Math.hypot(q.start.x - e.start.x, q.start.z - e.start.z) > 8), `${e.id}: its start clear of the others'`);
  assert.deepEqual(hillFaults(W), []);
  const jobs = jobsIn('ultra');
  assert.ok(jobs.length >= 4);
  for (const j of jobs) {
    const a = placeOf(j.from), b = placeOf(j.to), r = g.route(a.x, a.z, b.x, b.z);
    assert.ok(Math.abs(r.length / 1000 - j.km) < 0.35, `${j.id}: ${(r.length / 1000).toFixed(1)} km by the satnav, ${j.km} km said`);
  }
  for (const id of Object.keys(TRUCKS)) {
    const h = homeOf(id, 'ultra');
    assert.equal(worldOf(h.region), 'ultra', id);
    assert.ok(W.water(h.x, h.z) < W.terrain(h.x, h.z) + 0.05 && W.surfaceId(h.x, h.z) !== SURFACE.RIVERBED, `${id}: in water`);
  }
});
