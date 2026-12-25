// The six worlds of one map, built (some two minutes for them all): nothing stands on a track, no track has a cliff in it,
// the bogs are where the map says, and what each is for works: the tide over its ford, the bridge over its creek, the
// river's flood, the lava's heat.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateRegionWith, seamsFor } from '../src/world/BigWorldGen.js';
import { World } from '../src/world/World.js';
import { OpenWorld, BOG_SPOTS } from '../src/world/OpenWorld.js';
import { landform } from '../src/world/WorldGen.js';
import { obstacleAt } from '../src/world/Obstacles.js';
import { WORLD_DEFS, regionById, useWorld, worldOf } from '../src/world/maps/world.js';
import { SURFACE } from '../src/physics/Surfaces.js';
import { Vehicle } from '../src/physics/Vehicle.js';
import { truckSpec, TRUCKS } from '../src/physics/trucks.js';
import { presetBuild } from '../src/physics/Upgrades.js';
import { followPath } from './drive.mjs';
import { hillFaults } from './grounds.mjs';
import { gridFor } from '../src/game/Events.js';

const ONLY = process.env.MAP;
async function build(id) { useWorld(worldOf(id)); const R = regionById(id), d = await generateRegionWith(id, seamsFor(id, new Map()), { yieldEvery: 1e9 }); return new World({ ...d, map: R.map, farHeight: landform(R.map).farHeight }); }
/** What is wrong with a map's tracks: what stands in the way, and drops no obstacle made. */
function faults(W) {
  const p = {}, bad = [];
  for (const L of W.worn.lines) { let h = null, last = -99; for (let s = 6; s < L.len - 6; s += 1) { W.worn.pointAt(L, s, p); if (Math.max(Math.abs(p.x), Math.abs(p.z)) > W.half - 10) { h = null; continue; }
    const H = W.height(p.x, p.z), n = []; if (h !== null && Math.abs(H - h) > 1.2 && ![-3, 0, 3].some((q) => obstacleAt(L.obs || [], s + q))) bad.push(`${L.name}: ${(H - h).toFixed(1)} m at ${s}`); h = H;
    W.treesNear(p.x, p.z, 2.4, n); for (const q of n) if (Math.hypot(q.x - p.x, q.z - p.z) < 1.0 + (q.r || 0) && s - last > 8) { last = s; bad.push(`${L.name}: ${q.tree ? 'a tree' : 'a wall'} at ${s} (${q.x.toFixed(0)}, ${q.z.toFixed(0)})`); } } }
  return bad;
}
/** Along a track with a truck: how far it got (0 to 1), and whether it got there. */
function drive(W, name, truck, preset, { psi = 14, seconds = 700, vmax = 5 } = {}) {
  const L = W.worn.lines.find((l) => l.name === name), p = {}, path = []; for (let s = 6; s < L.len - 6; s += 2) { W.worn.pointAt(L, s, p); if (Math.max(Math.abs(p.x), Math.abs(p.z)) < W.half - 14) path.push([p.x, p.z]); }
  const v = new Vehicle(truckSpec(truck, preset ? presetBuild(TRUCKS[truck], preset) : undefined)); v.place(W, path[0][0], path[0][1], Math.atan2(path[2][0] - path[0][0], path[2][1] - path[0][1])); for (let k = 0; k < 240; k++) v.step({ throttle: 0, brake: 1, steer: 0, handbrake: 1 }, W);
  v.dt.setFourWD?.(true, 0); v.dt.setRange?.(true, 0); v.dt.setLocker?.('rear', true, 0); v.dt.setLocker?.('front', true, 0); v.psiTarget = psi; v.setPressure(psi); const r = followPath(v, W, path, { vmax, seconds }); return { ok: r.reached, v, km: r.km, of: L.len / 1000 };
}
const each = (id, more) => test(`${id}: nothing on its tracks, its bogs where it says${more ? ', and what it is for' : ''}`, { timeout: 280000, skip: ONLY && ONLY !== id }, async () => {
  const W = await build(id); assert.deepEqual(faults(W), []); const got = W.data.deepBogs || [], said = BOG_SPOTS[id] || []; assert.equal(got.length, said.length, 'bogs'); got.forEach(([x, z, r], i) => assert.ok(Math.hypot(x - said[i][0], z - said[i][1]) < 1.5 && Math.abs(r - said[i][2]) < 1, `bog ${i}: ${x.toFixed(1)}, ${z.toFixed(1)}`));
  // (and its events in the world as the game has it: gates, a grid for four, and the long race on the tracks all the way, not over a cliff between them)
  const O = new OpenWorld(WORLD_DEFS[worldOf(id)]); O.add(id, W.data); const ev = O.events(), long = ev.filter((e) => e.world); assert.ok(long.length === 1 && ev.length >= 6, `${ev.length} events`);
  assert.deepEqual(hillFaults(O), []);
  for (const e of ev) { assert.equal(gridFor(O, e).length, 4, `${e.id}: a grid`); if (e.kind === 'rally') assert.ok(e.gates.length >= 6 && e.par.gold < e.par.silver && e.par.silver < e.par.bronze, e.id); }
  const tracks = W.data.trails.flatMap((t) => t.points.map((q) => [q.x ?? q[0], q.z ?? q[1]])), off = long[0].line.filter((q) => { const x = q.x ?? q[0], z = q.z ?? q[1]; return !tracks.some(([a, b]) => Math.hypot(a - x, b - z) < 22); }); assert.ok(off.length <= long[0].line.length * 0.03, `${long[0].id}: ${off.length} of ${long[0].line.length} points off the tracks, first at ${JSON.stringify(off[0])}`);
  await more?.(W);
});

each('norbu', (W) => {
  assert.ok(W.altitudeAt(0, 0, 404) > 4900, 'the pass is five thousand metres up'); const r = drive(W, 'Frozen Lake', 'shepherd', null); assert.ok(r.ok, `Frozen Lake: ${r.km.toFixed(2)} of ${r.of.toFixed(2)} km`); assert.ok(r.v.breath < 0.8, `${(r.v.breath * 100).toFixed(0)}% of its breath`);
});
each('cinder', (W) => {
  const M = W.map.lava, [a, b] = [M.channels[0].points[3], M.channels[0].points[4]], x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2; assert.ok(W.lavaAt(M.lakes[0].x, M.lakes[0].z) < 0 && W.lavaAt(0, 900) > 30, 'the lake burns, the plain does not'); assert.ok(W.lavaAt(x, z) < 12);
  assert.ok(W.lavaAt(M.roofs[0][0], M.roofs[0][1]) > 0.5, 'the Roof bears'); const r = drive(W, 'The Roof', 'shepherd', null); assert.ok(r.ok && !(r.v.heat > 0.05), `over the Roof, ${((r.v.heat || 0) * 100).toFixed(0)}% cooked`);
  const v = new Vehicle(truckSpec('thar')); v.place(W, M.lakes[0].x + 60, M.lakes[0].z, 0); let t = 0; for (; t < 20 && !(v.heat >= 1); t += 1 / 240) v.step({ throttle: 0, brake: 0, steer: 0, handbrake: 0 }, W); assert.ok(v.heat >= 1, `in the lake: cooked in ${t.toFixed(1)} s`);
});
each('slackwater', (W) => {
  for (const D of W.decks) { let under = 0; for (let s = 0; s <= D.len; s += 2) under = Math.max(under, W.height(D.x + D.ux * s, D.z + D.uz * s) - W.terrain(D.x + D.ux * s, D.z + D.uz * s)); assert.ok(under > 0.9, `the bridge at ${D.x}, ${D.z} is over something (${under.toFixed(1)} m)`); }
  W.setTide(-1.35); const low = drive(W, "Boatman's Ford", 'shepherd', null, { psi: 18 }); assert.ok(low.ok, `the ford at low water: ${low.km.toFixed(2)} km`); W.setTide(1.4); const p = {}, L = W.worn.lines.find((l) => l.name === "Boatman's Ford"); let deep = 0; for (let s = 0; s < L.len; s += 5) { W.worn.pointAt(L, s, p); deep = Math.max(deep, W.water(p.x, p.z) - W.terrain(p.x, p.z)); } assert.ok(deep > 2.2, `at high water ${deep.toFixed(1)} m deep`);
});
each('goliath', (W) => {
  const H = W.haulers; let worst = 0; for (let t = 0; t < H.period; t += 5) for (const h of H.all(t)) worst = Math.max(worst, Math.abs(h.y - W.terrain(h.x, h.z)), Math.abs(h.pitch) * 4); assert.ok(worst < 1.0, `the haul trucks on their road, ${worst.toFixed(1)} m out at worst`);
  const r = drive(W, 'Old Ramp', 'shepherd', null); assert.ok(r.ok, `Old Ramp: ${r.km.toFixed(2)} km`);
});
each('ngurumo', (W) => {
  const L = W.worn.lines.find((l) => l.name === 'The Korongo'), p = {}, wet = () => { let n = 0, d = 0; for (let s = 40; s < L.len - 40; s += 10) { W.worn.pointAt(L, s, p); n++; if (W.water(p.x, p.z) > W.terrain(p.x, p.z) + 0.3) d++; } return d / n; }, pool = W.water(-330, 230) - W.terrain(-330, 230);
  assert.equal(wet(), 0, 'sand, until it has rained'); assert.ok(pool > 0.5, 'the waterhole is not'); let sand = 0, all = 0; for (let s = 40; s < L.len - 40; s += 10) { W.worn.pointAt(L, s, p); all++; if (W.surfaceId(p.x, p.z) === SURFACE.SAND) sand++; } assert.ok(sand > all * 0.9, 'and it is sand'); const r = drive(W, 'The Korongo', 'wrangler', null); assert.ok(r.ok, `down the bed: ${r.km.toFixed(2)} km`);
  W.setFlood(1); assert.ok(wet() > 0.95 && Math.abs(W.water(-330, 230) - W.terrain(-330, 230) - pool) < 1e-6, 'in flood it is water from end to end, and the waterhole as it was'); W.setFlood(0); assert.equal(wet(), 0);
});
each('inchworm', (W) => {
  const s = drive(W, 'Green Line', 'shepherd', null, { seconds: 900 }); assert.ok(s.ok, `Green Line, as it left the showroom: ${s.km.toFixed(2)} of ${s.of.toFixed(2)} km`); const n = drive(W, 'Inchworm', 'wrangler', null, { seconds: 240 }); assert.ok(!n.ok, 'the Inchworm, not so'); const up = ['hummerev', 'shepherd', 'thar', 'wrangler'].find((t) => drive(W, 'Inchworm', t, 'crawler', { psi: 10, vmax: 4 }).ok); assert.ok(up, 'the Inchworm, built for it: one crawler of the four at least gets up');
});
