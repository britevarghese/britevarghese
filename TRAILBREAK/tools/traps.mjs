// Finds where on each map a speed camera is worth standing (src/game/cameras.js): the straightest dry stretches of its roads and tracks, each then driven
// by game/Racer.js in three cars on the game's physics, both ways. What they were doing past it is what the stars ask for: one the slow car can
// have, two for the middling one well driven, three for the quick one at its best.
//
//   node tools/traps.mjs <map> [map ...]     prints a line of JSON for each (the maps as built: node tools/maps.mjs)
//   node tools/traps.mjs write <file ...>    those lines -> src/game/cameras.js
import fs from 'node:fs';
import { Vehicle } from '../src/physics/Vehicle.js';
import { truckSpec } from '../src/physics/trucks.js';
import { SURFACES } from '../src/physics/Surfaces.js';
import { World } from '../src/world/World.js';
import { memoGround } from '../src/world/Memo.js';
import { landform } from '../src/world/WorldGen.js';
import { regionById, useWorld, worldOf, WORLD_DEFS } from '../src/world/maps/world.js';
import { stations } from '../src/world/Highway.js';
import { Racer, raceLine, holds } from '../src/game/Racer.js';

const args = process.argv.slice(2), at = new URL('../src/game/cameras.js', import.meta.url);
if (args[0] === 'write') {
  const all = {}; for (const f of args.slice(1)) for (const l of fs.readFileSync(f, 'utf8').split('\n')) if (l.startsWith('{')) Object.assign(all, JSON.parse(l));
  const head = fs.readFileSync(at, 'utf8').split('export const CAMERAS')[0]; fs.writeFileSync(at, `${head}export const CAMERAS = {\n${Object.entries(all).filter(([, L]) => L.length).map(([k, L]) => `  ${/\W/.test(k) ? `'${k}'` : k}: [${L.map((c) => JSON.stringify(c).replace(/"(\w+)":/g, '$1: ').replace(/,(?=\w)/g, ', ').replace(/"/g, "'")).join(',\n    ')}],`).join('\n')}\n};\n`);
  console.log(Object.entries(all).map(([k, L]) => `${k} ${L.length}`).join(', ')); process.exit(0);
}
const hyp = Math.hypot, RUN = 330, DEEP = new Set(['mud', 'riverbed', 'ice', 'tea']);
for (const map of args) {
  useWorld(worldOf(map)); const R = regionById(map); await R.map.load?.(); const { unpackMap } = await import('../src/world/MapFile.js'), b = fs.readFileSync(new URL(`../public/assets/world/${map}.world`, import.meta.url)), data = await unpackMap(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
  const W = memoGround(new World({ ...data, map: R.map, farHeight: landform(R.map).farHeight })), D = WORLD_DEFS[worldOf(map)], half = W.half ?? R.map.half ?? 1024; if (D.soaked) W.setWet(D.soaked.wet, D.soaked.pond); if (R.map.tide) W.setTide(R.map.tide.range / 2);
  const fast = !!R.map.highway, CARS = fast ? ['cruiser', 'sti', 'c8'] : ['wrangler', 'cruiser', 'gclass'], camps = [R.map.station, R.map.garage].filter(Boolean), found = [];
  for (const T of W.data.trails) {
    if (T.hard > 3 || T.name === R.map.haul?.on) continue; const P = stations(T.points.map((q) => [q.x ?? q[0], q.z ?? q[1]]), 5), n = P.length; if (n < 50) continue;
    for (let i = 26; i < n - 12; i += 4) {
      const p = P[i]; if (Math.max(Math.abs(p.x), Math.abs(p.z)) > half - 90 || camps.some((c) => hyp(c.x - p.x, c.z - p.z) < 130)) continue; let bend = 0, bad = false; const y = W.height(p.x, p.z), s0 = W.surfaceAt(p.x, p.z).name; if (DEEP.has(s0)) continue;
      for (let q = -24; q <= 8 && !bad; q++) { const a = P[i + q], g = W.surfaceAt(a.x, a.z).name; bend += Math.abs(a.k) * 5; bad = DEEP.has(g) || W.water(a.x, a.z) > W.height(a.x, a.z) - 0.02; } if (bad) continue;
      const rise = Math.abs(W.height(P[i - 12].x, P[i - 12].z) - y) / 60; if (rise > 0.09) continue; let post = null;
      for (const side of [1, -1]) for (const off of [(T.width || 4) / 2 + 2.2, (T.width || 4) / 2 + 3.4]) { const x = p.x + p.tz * off * side, z = p.z - p.tx * off * side, h = W.height(x, z); if (post || Math.abs(h - y) > 0.9 || W.water(x, z) > h - 0.05 || W.surfaceAt(x, z).name === 'road' || W.treesNear(x, z, 2.2, []).length) continue; post = { x, z }; } if (!post) continue;
      found.push({ T, P, i, p, post, score: 1 / (0.12 + bend) * (1 - rise * 4) * (1 + 0.15 * Math.min(4, i / 26)) });
    }
  }
  found.sort((a, c) => c.score - a.score); const keep = [], most = fast ? 5 : half > 1500 ? 4 : 2, tried = [];
  for (const F of found) {
    if (keep.length >= most || tried.length >= most * 4) break; if (tried.some((q) => hyp(q.p.x - F.p.x, q.p.z - F.p.z) < (fast ? 1200 : 420))) continue; tried.push(F);
    const speeds = CARS.map((id) => {
      let best = 0; for (const back of [false, true]) {
        const L = back ? [...F.P].reverse() : F.P, i = back ? F.P.length - 1 - F.i : F.i, a = Math.max(0, i - (fast ? 260 : RUN / 5)), seg = L.slice(a, Math.min(L.length, i + 40)).map((q) => [q.x, q.z]); if (i - a < 24 || seg.length < 34) continue;
        const v = new Vehicle(truckSpec(id)); v.damage.setLevel('cosmetic'); const s = W.surfaceAt(F.p.x, F.p.z), lat = holds(v, SURFACES[s.id]) * (s.name === 'road' ? 1 : 0.8), line = raceLine(seg, { lat, brake: lat * 0.6 }); v.place(W, line[2].x, line[2].z, Math.atan2(line[2].tx, line[2].tz)); v.dt.start?.(); const D2 = new Racer(v, line, { pace: 1 }); let was = null;
        for (let t = 0; t < 45; t += 1 / 60) { const c = D2.drive(1 / 60); for (let k = 0; k < 8; k++) v.step(c, W); const dx = v.pos.x - F.p.x, dz = v.pos.z - F.p.z, along = (dx * F.p.tx + dz * F.p.tz) * (back ? -1 : 1), off = Math.abs(dx * F.p.tz - dz * F.p.tx); if (was !== null && was < 0 && along >= 0 && off < 9) { if (v.up.y > 0.7) best = Math.max(best, v.vel.length() * 3.6); break; } was = hyp(dx, dz) < 60 ? along : null; if (v.up.y < 0.3) break; }
      } return best;
    });
    const [slow, mid, quick] = [...speeds].sort((x, y) => x - y); if (slow < 34 || quick < 50) continue; const r5 = (x) => Math.floor(x / 5) * 5, one = r5(slow * 0.82), two = Math.max(one + 5, r5(mid * 0.95)), three = Math.max(two + 5, r5(quick * 0.97)); if (three > quick) continue;
    keep.push({ x: Math.round(F.p.x * 10) / 10, z: Math.round(F.p.z * 10) / 10, yaw: Math.round(Math.atan2(F.p.tx, F.p.tz) * 1000) / 1000, px: Math.round(F.post.x * 10) / 10, pz: Math.round(F.post.z * 10) / 10, on: F.T.name, stars: [one, two, three] }); console.error(map, F.T.name, W.surfaceAt(F.p.x, F.p.z).name, speeds.map(Math.round).join('/'), keep.at(-1).stars.join('/'));
  }
  console.log(JSON.stringify({ [map]: keep }));
}
