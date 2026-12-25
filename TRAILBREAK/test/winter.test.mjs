// The snow and the sand (world/maps/snowland.js, sandland.js) and the tyres for them (physics/Upgrades.js TREADS): what
// each grips on ice, how deep a truck sinks in what has not been driven on, and that letting the tyres down floats it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vehicle, PHYS_DT } from '../src/physics/Vehicle.js';
import { truckSpec, TRUCKS } from '../src/physics/trucks.js';
import { presetBuild, TREADS, encodeBuild, decodeBuild } from '../src/physics/Upgrades.js';
import { SURFACES, SURFACE } from '../src/physics/Surfaces.js';
import { WORLDS, WORLD_DEFS } from '../src/world/maps/world.js';
import { soft } from './grounds.mjs';

const I = { throttle: 0, brake: 0, steer: 0, handbrake: 0 }, of = (short) => TREADS.findIndex((t) => t.short === short);
const thar = (tread) => new Vehicle(truckSpec('thar', { ...presetBuild(TRUCKS.thar, 'stock'), tread: of(tread) }));
const flat = (id) => ({ height: () => 0, terrain: () => 0, surfaceAt: () => SURFACES[id], water: () => -1e9 });
/** Metres to stop from 40 km/h. */
function stop(tread, id) {
  const v = thar(tread), g = flat(id); v.place(g, 0, 0, 0); for (let k = 0; k < 150; k++) v.step({ ...I, brake: 1 }, g);
  const V = 40 / 3.6; v.vel.set(0, 0, V); for (const w of v.wheels) w.omega = V / v.spec.tyre.radius; const z = v.pos.z;
  for (let t = 0; v.vel.z > 0.3 && t < 30; t += PHYS_DT) v.step({ ...I, brake: 1 }, g);
  return v.pos.z - z;
}
/** Metres made in `secs` of trying, in ground `loose` times as loose as it packs. */
function through(id, loose, psi, tread = 'A/T', secs = 14) {
  const g = soft(id, 0, loose), v = thar(tread); v.place(g, 0, 0, 0); v.dt.setFourWD?.(true, 0); v.dt.setRange?.(true, 0); v.dt.setLocker?.('rear', true, 0); v.psiTarget = psi; v.setPressure(psi);
  for (let k = 0; k < 120; k++) v.step({ ...I, handbrake: 1 }, g); const z = v.pos.z; for (let t = 0; t < secs; t += PHYS_DT) v.step({ ...I, throttle: v.vel.dot(v.fwd) < 3 ? 0.9 : 0.4 }, g); return v.pos.z - z;
}

test('on ice studs stop in half what an all-terrain takes, chains in less, a sand tyre in more; on tarmac the other way', () => {
  const at = stop('A/T', SURFACE.ICE), winter = stop('winter', SURFACE.ICE), studs = stop('studs', SURFACE.ICE), chains = stop('chains', SURFACE.ICE), sand = stop('sand', SURFACE.ICE);
  assert.ok(chains < studs && studs < 0.58 * at && winter < 0.8 * at && winter > studs && sand > at, `ice: A/T ${at.toFixed(0)}, winter ${winter.toFixed(0)}, studs ${studs.toFixed(0)}, chains ${chains.toFixed(0)}, sand ${sand.toFixed(0)} m`);
  assert.ok(stop('chains', SURFACE.ROAD) > stop('winter', SURFACE.ROAD) && stop('winter', SURFACE.ROAD) >= stop('A/T', SURFACE.ROAD) * 0.98, 'chains are no good on tarmac');
});

test('deep snow: at road pressure a stock truck goes nowhere, let down to six it floats over it', () => {
  const hard = through(SURFACE.SNOW, 5, 30), low = through(SURFACE.SNOW, 5, 6);
  assert.ok(hard < 5 && low > 30, `30 psi ${hard.toFixed(0)} m, 6 psi ${low.toFixed(0)} m`);
  assert.ok(through(SURFACE.SNOW, 1, 30) > 40, 'packed, it drives at any pressure');
});

test('loose sand: the same; and a sand tyre sinks less than lugs do', () => {
  assert.ok(through(SURFACE.SAND, 6, 30) < 5 && through(SURFACE.SAND, 6, 12) > 25);
  const sunk = (tread) => { const g = soft(SURFACE.SAND, 0, 4), v = thar(tread); v.place(g, 0, 0, 0); v.psiTarget = 14; v.setPressure(14); for (let k = 0; k < 2 / PHYS_DT; k++) v.step({ ...I, throttle: 0.3 }, g); return Math.max(...v.wheels.map((w) => w.sink)); };
  assert.ok(sunk('sand') < 0.92 * sunk('M/T'), 'wide and smooth, it stands higher');
});

test('a build keeps its new tread through its code, and an old code means what it did', () => {
  for (const s of ['winter', 'studs', 'chains', 'sand']) { const b = { ...presetBuild(TRUCKS.thar, 'stock'), tread: of(s) }; assert.equal(decodeBuild(TRUCKS.thar, encodeBuild(b)).tread, of(s)); }
  assert.deepEqual(TREADS.slice(0, 6).map((t) => t.short), ['A/T', 'M/T', 'bias', 'summer', 'semi', 'H/T'].map((s, i) => TREADS[i].short), 'the first six stand where they stood');
});

test('snow lies deep off the tracks and trodden on them; the desert\'s crests are looser than its backs', async () => {
  const { GLASSLAKE } = await import('../src/world/maps/glasslake.js'), { SANDSEA } = await import('../src/world/maps/sandsea.js');
  const deep = []; for (let x = -900; x < 900; x += 90) for (let z = 450; z < 900; z += 90) deep.push(GLASSLAKE.powder(x, z)); deep.sort((a, b) => a - b);
  assert.ok(deep[deep.length >> 1] > 2.2 && deep.at(-1) < 12.1, `powder ${deep[0].toFixed(1)} to ${deep.at(-1).toFixed(1)}`);
  assert.ok(GLASSLAKE.powder(-30, -300) < 1.3, 'thin on the ice, where the wind takes it');
  const s = []; for (let x = -200; x < 900; x += 13) s.push(SANDSEA.powder(x, -500)); assert.ok(Math.min(...s) < 1.9 && Math.max(...s) > 3.2, `sand ${Math.min(...s).toFixed(1)} to ${Math.max(...s).toFixed(1)}`);
});

test('the new worlds are whole: a start, a note, a picture\'s worth of words, and each its own bad weather', () => {
  for (const id of ['frost', 'dunes', 'kaadu_forest']) { const D = WORLD_DEFS[id]; assert.equal(D.id, id); assert.ok(D.note && D.blurb && D.tagline && D.level && WORLDS[id].some((r) => r.id === D.start), id); for (const { map } of WORLDS[id]) assert.ok(map.races.length >= 3 && map.beacons.length >= 7 && map.station.name, map.name); }
  assert.equal(WORLD_DEFS.frost.storm, 'snow'); assert.equal(WORLD_DEFS.dunes.storm, 'sand');
});

test('only a map whose ground has a snow layer has snow drawn on it (not its rock in its place)', async () => {
  const fs = await import('node:fs'), src = fs.readFileSync(new URL('../src/render/Terrain.js', import.meta.url), 'utf8');
  assert.match(src, /uSnow: \{ value: this\.layerIndex\.snow \?\? -1 \}/);
  assert.match(src, /gL\[j\] == uSnow\) snowW/); assert.ok(!/gL\[j\] == uIds\.z/.test(src), 'uIds.z is the rock\'s layer where there is no snow');
});

test('where a track of the snow country crosses another they meet at one height, and nothing on a road over it is a cliff', { timeout: 240000 }, async () => {
  const { generateRegionWith, seamsFor } = await import('../src/world/BigWorldGen.js'), { World } = await import('../src/world/World.js'), { landform } = await import('../src/world/WorldGen.js'), { obstacleAt } = await import('../src/world/Obstacles.js'), { regionById, useWorld } = await import('../src/world/maps/world.js');
  useWorld('frost'); const done = new Map(); for (const id of ['glasslake', 'whitehorn']) done.set(id, await generateRegionWith(id, seamsFor(id, done), { yieldEvery: 1e9 }));
  const R = regionById('whitehorn'), d = done.get('whitehorn'), W = new World({ ...d, map: R.map, farHeight: landform(R.map).farHeight }), p = {}, bad = [];
  for (const L of W.worn.lines) { let h = null; for (let s = 1; s < L.len - 1; s += 1) { W.worn.pointAt(L, s, p); if (Math.max(Math.abs(p.x), Math.abs(p.z)) > W.half - 8) { h = null; continue; } const H = W.terrain(p.x, p.z); if (h !== null && Math.abs(H - h) > 0.8 && !obstacleAt(L.obs || [], s) && !obstacleAt(L.obs || [], s - 1)) bad.push(`${L.name} at ${s} m: ${(H - h).toFixed(2)} m in one`); h = H; } }
  assert.deepEqual(bad, []);
  for (const L of W.worn.lines) assert.ok(!(L.obs || []).some((o) => o.k === 'hole'), `${L.name} has a mud hole in the snow`);
});

test('the hills of the snow and of the desert are fought for from a track, facing the way up', { timeout: 280000 }, async () => {
  const { generateRegionWith, seamsFor } = await import('../src/world/BigWorldGen.js'), { OpenWorld } = await import('../src/world/OpenWorld.js'), { WORLDS, WORLD_DEFS, useWorld } = await import('../src/world/maps/world.js'), { hillFaults } = await import('./grounds.mjs');
  for (const w of ['frost', 'dunes']) {
    useWorld(w); const done = new Map(), O = new OpenWorld(WORLD_DEFS[w]);
    for (const R of WORLDS[w]) { const d = await generateRegionWith(R.id, seamsFor(R.id, done), { yieldEvery: 1e9 }); done.set(R.id, d); O.add(R.id, d); }
    assert.deepEqual(hillFaults(O), []); assert.equal(O.events().filter((e) => e.mode && e.hill).length, 2);
  }
});
