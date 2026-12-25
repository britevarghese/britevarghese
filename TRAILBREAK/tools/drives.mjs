// Proves the drives the people of the world take (src/game/drives.js): from every building somebody has a truck at, to
// every place of its map within reach, there and back, in every truck they might have there, by game/Pilot.js alone on the
// game's physics. A place only goes in if all of them made it. Slow: an hour or two of processor for all the maps.
//
//   node tools/drives.mjs <map> [out.json]          one map (its world built first, or read from MAPS/<map>.v8)
//   BUILT=1 ...                                     read from the maps as the game has them (node tools/maps.mjs)
//   node tools/drives.mjs write <folder of the out.json files>      -> src/game/drives.js
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { Vehicle } from '../src/physics/Vehicle.js';
import { truckSpec, truckBase } from '../src/physics/trucks.js';
import { presetBuild } from '../src/physics/Upgrades.js';
import { World } from '../src/world/World.js';
import { memoGround } from '../src/world/Memo.js';
import { landform } from '../src/world/WorldGen.js';
import { regionById, useWorld, worldOf, WORLD_DEFS } from '../src/world/maps/world.js';
import { RouteGraph } from '../src/game/Route.js';
import { Pilot } from '../src/game/Pilot.js';
import { Rides, FLEET, KEEPERS } from '../src/game/Rides.js';
import { folkOf } from '../src/game/Folk.js';
import { placeOf } from '../src/game/Mind.js';

const [, , map, out] = process.argv, ENOUGH = 4;

if (map === 'write') {
  const all = {}; for (const f of fs.readdirSync(out).filter((f) => f.endsWith('.json')).sort()) { const d = JSON.parse(fs.readFileSync(path.join(out, f), 'utf8')); if (Object.values(d).some((l) => l.length)) all[f.slice(0, -5)] = Object.fromEntries(Object.entries(d).filter(([, l]) => l.length)); }
  const at = new URL('../src/game/drives.js', import.meta.url), head = fs.readFileSync(at, 'utf8').split('export const')[0];
  fs.writeFileSync(at, `${head}export const DRIVES = {\n${Object.entries(all).map(([k, d]) => `  ${k}: {\n${Object.entries(d).map(([b, l]) => `    ${JSON.stringify(b).replace(/"/g, "'")}: [${l.map((n) => (n.includes("'") ? JSON.stringify(n) : `'${n}'`)).join(', ')}],`).join('\n')}\n  },`).join('\n')}\n};\n`);
  console.log(Object.entries(all).map(([k, d]) => `${k} ${Object.values(d).map((l) => l.length).join('+')}`).join(', ')); process.exit(0);
}

const R_SHEER = (id) => !!regionById(id).map.sheer;
useWorld(worldOf(map));
// (m a drive is long; in Ultra Pro, whose places lie further apart, longer)
const REACH = [130, worldOf(map) === 'ultra' ? 1600 : R_SHEER(map) ? 1900 : 1000];
const R = regionById(map); await R.map.load?.();
let data; const built = new URL(`../public/assets/world/${map}.world`, import.meta.url); if (process.env.BUILT) { const { unpackMap } = await import('../src/world/MapFile.js'), b = fs.readFileSync(built); data = await unpackMap(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); } else if (process.env.MAPS) data = v8.deserialize(fs.readFileSync(`${process.env.MAPS}/${map}.v8`)); else { const { generateRegionWith, seamsFor, needs } = await import('../src/world/BigWorldGen.js'), done = new Map(); const build = async (id) => { if (done.has(id)) return; for (const n of needs(id)) await build(n); done.set(id, await generateRegionWith(id, seamsFor(id, done))); }; await build(map); data = done.get(map); }
// (on the ground as their trucks feel it: world/Memo.js)
const world = memoGround(new World({ ...data, map: R.map, farHeight: landform(R.map).farHeight })), pt = (q) => [q.x ?? q[0], q.z ?? q[1]], graph = new RouteGraph(world.data.trails.filter((t) => t.name !== R.map.haul?.on).map((t) => ({ ...t, points: t.points.map(pt) })), { sheer: R.map.sheer }), place = placeOf(map), M = R.map;
// (as wet as its ground always is there: core/Game.js)
if (WORLD_DEFS[worldOf(map)].soaked) world.setWet(WORLD_DEFS[worldOf(map)].soaked.wet, WORLD_DEFS[worldOf(map)].soaked.pond);
// (a way they take is dry at the top of the tide, and with the river in flood; the haul trucks' road is the haul trucks')
if (R.map.tide) world.setTide(R.map.tide.range / 2); if (R.map.spate) world.setFlood(1);
const rides = new Rides({ world, graph, folk: () => [], placeOf: () => place }), folk = folkOf(world, M.landmarks || [], M.spawn ? [[M.spawn.x, M.spawn.z, 4]] : []).filter((p) => KEEPERS.has(p.by.split(' ')[0]) && !p.stay);
const found = {};

/** One truck driven along a way from where it is: true if it got there. */
function drive(v, points) {
  const P = new Pilot(v, world, points, { road: (i) => world.surfaceAt(P.way[i][0], P.way[i][1]).name === 'road' }), most = 60 + P.way.at(-1)[2] / 1.6;
  for (let t = 0; t < most && P.going !== 'there'; t += 1 / 30) { const c = P.drive(1 / 30); if (P.lost > 4 || P.tries > 6) return false; for (let k = 0; k < 16; k++) v.step(c, world); }
  return P.going === 'there';
}

for (const by of new Set(folk.map((p) => p.by))) {
  const p = folk.find((q) => q.by === by); p.home = { x: p.x, z: p.z, yaw: p.yaw }; const bay = rides.bayFor(p, M.landmarks); found[by] = [];
  if (!bay) { console.log(map, by, 'no bay'); continue; }
  for (const b of [...(M.beacons || [])].sort((a, c) => Math.hypot(a.x - bay.x, a.z - bay.z) - Math.hypot(c.x - bay.x, c.z - bay.z))) {
    if (found[by].length >= ENOUGH) break;
    const to = graph.route(bay.x, bay.z, b.x, b.z); if (to.length < REACH[0] || to.length > REACH[1] || to.points.length < 5) continue;
    let ok = true, t0 = performance.now(), who = '';
    for (const [truck, build] of FLEET[place.land]) {
      const v = new Vehicle(truckSpec(truck, presetBuild(truckBase(truck), build))); v.damage.setLevel('cosmetic'); v.place(world, bay.x, bay.z, bay.yaw); who = truck;
      if (!(ok = drive(v, to.points.slice(0, -1)))) { who += ' there'; break; }
      if (!(ok = drive(v, graph.route(v.pos.x, v.pos.z, bay.x, bay.z).points))) { who += ' back'; break; }
    }
    console.log(`${map} | ${by} -> ${b.name} (${to.length.toFixed(0)} m): ${ok ? 'yes' : 'no: ' + who} ${((performance.now() - t0) / 1000).toFixed(0)} s`); if (ok) found[by].push(b.name);
  }
}
if (out) fs.writeFileSync(out, JSON.stringify(found));
console.log(map, JSON.stringify(found));
