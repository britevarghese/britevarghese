// What stands and lies on every map as it was built (tools/maps.mjs: public/assets/world, left out where they are not there): trees, stones and puddles on
// the ground as it is and not as it was when they were set out, roads above water, places a truck can come to, tracks that lead somewhere, no step
// across a track where another meets it, and maps that meet at their edges.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { unpackMap } from '../src/world/MapFile.js';
import { World } from '../src/world/World.js';
import { WORLDS, useWorld } from '../src/world/maps/world.js';
import { stations } from '../src/world/Highway.js';

const FILES = new URL('../public/assets/world/', import.meta.url), hyp = Math.hypot;
const read = (id) => { const f = new URL(`${id}.world`, FILES); if (!fs.existsSync(f)) return null; const b = fs.readFileSync(f); return unpackMap(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
// (tracks that are steps on purpose: ledges to climb, holes to drop into, slides; and what is meant to end where it does)
const STEPS = /Steps|Ledge|Fin |Slide|Shoot|Staircase|Hill|Line|Widowmaker|Narrows|Riverbed|Nala|Gullies|Anvil|Overflow|Corduroy|Creekbed|Crawl/, ENDS = /Runway|Lane \d|Street|The Ring|The Sump/;
/** What is wrong on a map: [what, how many, the worst]. */
function faults(id, map, d, W) {
  const out = [], at = (x, z) => W.terrain(x, z), bad = (what, list) => { if (list.length) { list.sort((a, b) => b[0] - a[0]); out.push(`${what}: ${list.length}, ${list[0].map((v) => (typeof v === 'number' ? v.toFixed(1) : v)).join(' ')}`); } };
  const inside = (x, z) => Math.max(Math.abs(x), Math.abs(z)) < (map.half ?? 1024) - 1, T = d.trees, trees = []; for (let i = 0; i < T.count; i++) { if (!inside(T.x[i], T.z[i])) continue; const e = Math.abs(T.y[i] - at(T.x[i], T.z[i])); if (e > 1.2) trees.push([e, T.x[i], T.z[i]]); } bad('trees off the ground', trees);
  // (a stone that lies on others is one of a stack; the rest lie on the ground)
  bad('stones in the air', d.boulders.filter((b) => b.block === undefined && b.pillar === undefined && inside(b.x, b.z)).map((b) => [b.y - b.ry - at(b.x, b.z), b.x, b.z]).filter(([e]) => e > 0.3));
  bad('puddles over their rims', d.puddles.filter((p) => p.level !== undefined).map((p) => {
    let spill = Infinity; for (let a = 0; a < 24; a++) { let m = -Infinity; for (let s = 0.2; s <= 1.6; s += 0.15) m = Math.max(m, W.terrainBase(p.x + Math.cos(a * Math.PI / 12) * p.r * s, p.z + Math.sin(a * Math.PI / 12) * p.r * s)); spill = Math.min(spill, m); } return [p.level - spill, p.x, p.z];
  }).filter(([e]) => e > 0.04));
  const all = d.trails.map((t) => ({ t, P: stations(t.points, 2) })), wet = [], ends = [], steps = [], half = map.half ?? 1024;
  for (const { t, P } of all) {
    if (t.kind === 'road' && !map.highway && !map.tide) for (const p of P) { const w = W.water(p.x, p.z) - W.height(p.x, p.z); if (w > 0.3) wet.push([w, t.name, p.x, p.z]); }
    if (!STEPS.test(t.name) && !map.highway) for (let i = 1; i < P.length; i++) { const s = Math.abs(at(P[i].x, P[i].z) - at(P[i - 1].x, P[i - 1].z)); if (s > 2.1) steps.push([s, t.name, P[i].x, P[i].z]); }
    if (ENDS.test(t.name)) continue;
    for (const p of [P[0], P[P.length - 1]]) {
      if (half - Math.max(Math.abs(p.x), Math.abs(p.z)) < 45) continue; let near = Infinity;
      for (const o of all) if (o.t !== t) for (const q of o.P) near = Math.min(near, hyp(q.x - p.x, q.z - p.z)); for (const q of P) if (hyp(q.s - p.s, 0) > 150) near = Math.min(near, hyp(q.x - p.x, q.z - p.z));
      for (const L of [...d.landmarks, ...d.beacons, map.station]) near = Math.min(near, hyp(L.x - p.x, L.z - p.z)); if (near > 62) ends.push([near, t.name, p.x, p.z]);
    }
  }
  bad('roads under water', wet); bad('steps across tracks', steps); bad('tracks that end at nothing', ends);
  // a truck comes near enough to each place (game/ checkBeacons: 9 m, 8 m up or down) from the nearest track, over ground it climbs
  const lost = [];
  for (const b of d.beacons) {
    let from = null, nt = Infinity; for (const { P } of all) for (const p of P) { const r = hyp(p.x - b.x, p.z - b.z); if (r < nt) { nt = r; from = p; } }
    const S = 2, start = [Math.round(from.x / S) * S, Math.round(from.z / S) * S], seen = new Set([start.join()]), q = [start]; let ok = false;
    for (let i = 0; i < q.length && i < 80000 && !ok; i++) {
      const [x, z] = q[i], h = W.height(x, z); if (hyp(x - b.x, z - b.z) < 9 && Math.abs(b.y - h - 0.6) < 8) { ok = true; break; }
      for (const [a, c] of [[S, 0], [-S, 0], [0, S], [0, -S]]) { const X = x + a, Z = z + c, k = `${X},${Z}`; if (seen.has(k) || hyp(X - b.x, Z - b.z) > nt + 60) continue; const g = (W.height(X, Z) - h) / S; if (g > 0.75 || g < -1.1 || W.water(X, Z) - W.height(X, Z) > 1.1) continue; seen.add(k); q.push([X, Z]); }
    }
    if (!ok) lost.push([nt, b.name, b.x, b.z]);
  }
  bad('places nobody can reach', lost); return out;
}

for (const world of Object.keys(WORLDS)) {
  test(`${world}: what stands on its maps stands on the ground, its roads are dry, its tracks lead somewhere, its maps meet`, async (t) => {
    const regions = useWorld(world), done = new Map();
    for (const R of regions) { await R.map.load?.(); const d = await read(R.id); if (!d) return t.skip('maps not built'); d.map = R.map; d.farHeight = () => 0; done.set(R.id, { R, d, W: new World(d) }); }
    const wrong = []; for (const { R, d, W } of done.values()) for (const f of faults(R.id, R.map, d, W)) wrong.push(`${R.id}: ${f}`);
    // along every edge two of them share
    for (const a of done.values()) for (const b of done.values()) for (const e of [0, 1]) {
      if (a === b) continue; const ha = a.R.map.half ?? 1024, hb = b.R.map.half ?? 1024, A = a.R.at, B = b.R.at, o = 1 - e; if (Math.abs(A[e] + ha - (B[e] - hb)) > 1) continue;
      for (let s = Math.max(A[o] - ha, B[o] - hb) + 2; s < Math.min(A[o] + ha, B[o] + hb) - 2; s += 3) { const p = e ? [s, A[1] + ha] : [A[0] + ha, s], n = e ? [0, 0.01] : [0.01, 0], g = Math.abs(a.W.terrain(p[0] - n[0] - A[0], p[1] - n[1] - A[1]) - b.W.terrain(p[0] + n[0] - B[0], p[1] + n[1] - B[1])); if (g > 0.2) { wrong.push(`${a.R.id} and ${b.R.id}: a step of ${g.toFixed(2)} m where they meet, at ${s.toFixed(0)}`); break; } }
    }
    assert.deepEqual(wrong, []);
  });
}
