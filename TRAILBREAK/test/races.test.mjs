// Checkpoint races (game/Races.js): each map's circuits and rallies are on its trails, their checkpoints are passed
// in order by driving the course (a circuit's laps too), the grid is on dry ground, and the par times make sense.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateWorld } from '../src/world/WorldGen.js';
import { World } from '../src/world/World.js';
import { racesFor } from '../src/game/Races.js';
import { EventRun, gridFor } from '../src/game/Events.js';
import { noSpurs, racesFor as laid } from '../src/game/Races.js';

const EVENT_RX = /^[a-z]{2,16}$/;           // (server/rooms.js: what a race's id may be)

for (const [map, ids] of [['ashwood', ['bogcircuit', 'eastford', 'pinecrest', 'meadows', 'mirrorlake', 'gorgerun']], ['kerala', ['estaterally', 'paddyrally', 'anapara']], ['coast', ['konkanloop', 'coastsprint', 'ghatrally', 'plateausprint']]]) {
  test(`${map}: the checkpoint races`, async () => {
    const world = new World(await generateWorld({ map }));
    const races = racesFor(world);
    assert.deepEqual(races.map((r) => r.id), ids);
    const trailPts = world.data.trails.flatMap((t) => t.points);
    for (const r of races) {
      assert.match(r.id, EVENT_RX);
      assert.ok(r.par.gold < r.par.silver && r.par.silver < r.par.bronze, `${r.id}: par times in order`);
      assert.equal(r.gates.length, r.laps * (r.cps + 1), `${r.id}: checkpoints and finish, each lap`);
      assert.ok(r.gates.every((g) => Number.isFinite(g.y) && g.dir && g.near), `${r.id}: gates on the ground`);
      assert.ok(r.gates.at(-1).finish, `${r.id}: ends at a finish`);
      // the course keeps to the trails (a via circuit's closing cut aside)
      const off = r.line.filter(([x, z]) => Math.min(...trailPts.map(([a, b]) => Math.hypot(a - x, b - z))) > 9).length;
      assert.ok(off <= 4, `${r.id}: ${off} points of its line off the trails`);
      // driven along its line, every checkpoint in order, to the finish (the clock running at about 20 m/s, so the
      // coast's long ring is inside the time limit)
      const run = new EventRun(r, 0);
      let t = 0.01;
      const L = r.line;
      for (let k = 1; k < L.length && run.phase !== 'finished'; k++) {
        const seg = Math.hypot(L[k][0] - L[k - 1][0], L[k][1] - L[k - 1][1]);
        for (let u = 0; u <= 1; u += 0.25) {
          const x = L[k - 1][0] + (L[k][0] - L[k - 1][0]) * u, z = L[k - 1][1] + (L[k][1] - L[k - 1][1]) * u;
          t += 0.01 + seg / 80;
          run.update(t, { x, y: world.terrain(x, z) + 0.8, z }, 0);
        }
      }
      assert.equal(run.phase, 'finished', `${r.id}: finished (${run.gate}/${r.gates.length})`);
      // the grid: four slots on dry, open ground
      const grid = gridFor(world, r);
      assert.equal(grid.length, 4);
      for (const s of grid) assert.ok(world.water(s.x, s.z) - world.terrain(s.x, s.z) < 0.3, `${r.id}: a grid slot in water`);
    }
  });
}

test('a course laid by waypoints: a spur goes, a hairpin and a road driven up and down again stay', () => {
  const run = (a, b, n) => Array.from({ length: n }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]);
  // (a waypoint eight metres off a straight road: out to it and back)
  const road = [...run([0, 0], [50, 0], 10), [50, 0], [50, 8], [50, 0], ...run([55, 0], [100, 0], 9), [100, 0]], clean = noSpurs(road);
  assert.ok(clean.every(([, z]) => z === 0), 'the spur is gone'); assert.deepEqual([clean[0], clean.at(-1)], [[0, 0], [100, 0]]);
  // (a hairpin: two legs four metres apart at the tip, and more on the way down)
  const pin = [[0, 0], [5, 0.3], [10, 0.8], [15, 1.5], [18, 3.5], [15, 5.5], [10, 6.4], [5, 7.2], [0, 8]]; assert.deepEqual(noSpurs(pin), pin);
  // (up a dead end and back)
  const up = [...run([0, 0], [60, 0], 12), [60, 0], ...run([55, 0], [0, 0], 11), [0, 0]]; assert.equal(noSpurs(up).length, up.length);
});

test('a waypoint a few metres off its track is taken for the track, and no race strikes out across country', () => {
  const line = (a, b) => Array.from({ length: 41 }, (_, i) => [a[0] + (b[0] - a[0]) * i / 40, a[1] + (b[1] - a[1]) * i / 40]);
  const trails = [{ name: 'A', kind: 'trail', hard: 5, points: line([0, 0], [200, 0]) }, { name: 'B', kind: 'trail', hard: 5, points: line([200, 0], [200, 200]) }];
  const [r] = laid({ map: { races: [{ id: 'x', kind: 'rally', name: 'X', via: [[0, 0], [100, 12], [212, 90], [200, 200]], cps: 4, par: {} }] }, data: { trails }, terrain: () => 0 });
  for (const [x, z] of r.line) assert.ok(Math.min(Math.abs(z), Math.abs(x - 200)) < 1, `${x},${z}`);
  for (let i = 1; i < r.line.length; i++) assert.ok(Math.hypot(r.line[i][0] - r.line[i - 1][0], r.line[i][1] - r.line[i - 1][1]) < 9, 'no strides');
});

test('no race is taken for a party mode: King of the Hill\'s run, on a race that has no hill, stopped the game', async () => {
  const { WORLDS, WORLD_DEFS } = await import('../src/world/maps/world.js');
  const all = Object.keys(WORLDS).flatMap((w) => [...(WORLD_DEFS[w].races || []), ...WORLDS[w].flatMap((r) => [...(r.map.races || []), ...(r.map.events || [])])]);
  assert.ok(all.length > 90);
  for (const r of all) assert.ok(['rally', 'circuit', 'trail', 'line', 'slalom'].includes(r.kind), `${r.id}: ${r.kind}`);
});
