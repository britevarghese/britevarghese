// What is new underfoot in the six worlds of one map (world/maps/norbu.js, cinder.js, slackwater.js, goliath.js, ngurumo.js,
// inchworm.js): thin air, ash that runs, the tide, plank bridges, the haul trucks, a river that comes and goes, rock to crawl.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Vehicle, PHYS_DT } from '../src/physics/Vehicle.js';
import { truckSpec, TRUCKS } from '../src/physics/trucks.js';
import { SURFACES, SURFACE } from '../src/physics/Surfaces.js';
import { airAt, breathShare } from '../src/physics/Air.js';
import { tideAt } from '../src/world/Tide.js';
import { decksOf, deckAt, deckTop } from '../src/world/Decks.js';
import { Haulers, HULL } from '../src/world/Haulers.js';
import { plan } from '../src/world/Obstacles.js';
import { WORLDS, WORLD_DEFS, regionById, worldOf } from '../src/world/maps/world.js';
import { GOLIATH, HAUL, goliathGround } from '../src/world/maps/goliath.js';
import { SLACK } from '../src/world/maps/slackwater.js';
import { NGURUMO } from '../src/world/maps/ngurumo.js';
import { INCHWORM, PAINT } from '../src/world/maps/inchworm.js';
import { homeKey, homeOf } from '../src/world/homes.js';
import { JOBS, jobsIn, placeOf } from '../src/game/Jobs.js';
import { PLACES } from '../src/game/Mind.js';
import { LOOK } from '../src/ui/Regions.js';
import { someone, countryOf, genes, isLook } from '../src/game/Looks.js';
import { RouteGraph } from '../src/game/Route.js';

const NEW = { himal: 'norbu', volcano: 'cinder', tidal: 'slackwater', mine: 'goliath', savanna: 'ngurumo', crawl: 'inchworm' };
const I = { throttle: 0, brake: 0, steer: 0, handbrake: 0 }, flat = (more = {}) => ({ height: () => 0, terrain: () => 0, surfaceAt: () => SURFACES[SURFACE.ROAD], water: () => -1e9, ...more });

test('thin air: the standard atmosphere, and what it leaves each kind of engine', () => {
  assert.ok(Math.abs(airAt(0).p - 1013.25) < 0.1 && Math.abs(airAt(5000).p - 540.2) < 2 && Math.abs(airAt(5000).rho - 0.736) < 0.01, 'the table\'s');
  const own = breathShare(4600), turbo = breathShare(4600, 'turbo');
  assert.ok(own > 0.5 && own < 0.62 && turbo > own + 0.15 && turbo < 0.9 && breathShare(4600, 'none') === 1 && breathShare(0) === 1, `${own.toFixed(2)} by itself, ${turbo.toFixed(2)} turbocharged`);
  const to60 = (alt, id = 'wrangler') => { const v = new Vehicle(truckSpec(id)), g = flat({ altitudeAt: () => alt }); v.place(g, 0, 0, 0); for (let k = 0; k < 60; k++) v.step({ ...I, brake: 1 }, g); let t = 0; for (; v.vel.z < 60 / 3.6 && t < 60; t += PHYS_DT) v.step({ ...I, throttle: 1 }, g); return t; };
  const low = to60(0), high = to60(4800); assert.ok(high > low * 1.35, `0-60 km/h: ${low.toFixed(1)} s by the sea, ${high.toFixed(1)} s at 4,800 m`);
  const e = to60(0, 'hummerev'), eh = to60(4800, 'hummerev'); assert.ok(Math.abs(e - eh) < 0.25, `the electric one: ${e.toFixed(1)}, ${eh.toFixed(1)}`);
});

test('ash that runs takes a truck stood on it downhill, and leaves one on firm ground alone', () => {
  const drift = (run) => { const s = { ...SURFACES[SURFACE.SAND] }, k = 0.45, g = { height: (x, z) => k * z, terrain: (x, z) => k * z, surfaceAt: () => s, surfaceId: () => SURFACE.SAND, water: () => -1e9, ...(run ? { runAt: (x, z, o) => { o.x = 0; o.z = -0.5; return 0.5; } } : {}) }, v = new Vehicle(truckSpec('thar')); v.place(g, 0, 0, Math.PI / 2); for (let i = 0; i < 6 / PHYS_DT; i++) v.step({ ...I, throttle: 0.35, handbrake: 0 }, g); return -v.pos.z; };
  const still = drift(false), run = drift(true); assert.ok(run > still + 0.4, `across the slope for 6 s: ${still.toFixed(1)} m down it, ${run.toFixed(1)} m where it runs`);
});

test('the tide: low water at the turn, high half way round, the same for everyone who reads the clock', () => {
  const T = SLACK.tide, P = T.period; for (const [f, l] of [[0, -1], [0.5, 1], [0.25, 0]]) assert.ok(Math.abs(tideAt(T, f * P).level - l * T.range / 2) < 1e-6);
  assert.ok(tideAt(T, 0.1 * P).rising && !tideAt(T, 0.6 * P).rising && Math.abs(tideAt(T, 0.4 * P).next - 0.1 * P) < 1e-6 && tideAt(T, -0.9 * P).phase.toFixed(3) === '0.100');
  assert.ok(P >= 600 && P <= 1500, 'often enough to race');
});

test('a plank bridge: its top over its ends and a little arched; nothing to stand on beside it', () => {
  const [D] = decksOf([{ type: 'plankbridge', x: 0, z: 0, to: [20, 0], w: 4, rise: 0.5 }], () => 2); assert.ok(Math.abs(deckAt(D, 0) - 2.06) < 1e-9 && Math.abs(deckAt(D, 10) - 2.56) < 1e-9);
  assert.equal(deckTop([D], 10, 2.4), -Infinity); assert.equal(deckTop([D], 21, 0), -Infinity); assert.ok(deckTop([D], 10, 1.9) > 2.5);
});

test('the haul trucks: where the clock says, on their road, never into each other, slow up and quicker down', () => {
  const H = new Haulers(GOLIATH.haul, goliathGround), P = H.period, seen = { up: [], down: [] }; assert.ok(P > 500 && P < 1500, `${P.toFixed(0)} s round`);
  const again = new Haulers(GOLIATH.haul, goliathGround); let near = 1e9, off = 0;
  for (let t = 0; t < P; t += 7) {
    const all = H.all(t); all.forEach((a, i) => { for (let j = 0; j < i; j++) near = Math.min(near, Math.hypot(a.x - all[j].x, a.z - all[j].z)); (a.loaded ? seen.up : seen.down).push(a.v); let d = 1e9; for (let k = 1; k < HAUL.length; k++) { const [ax, az] = HAUL[k - 1], [bx, bz] = HAUL[k], dx = bx - ax, dz = bz - az, q = Math.max(0, Math.min(1, ((a.x - ax) * dx + (a.z - az) * dz) / (dx * dx + dz * dz))); d = Math.min(d, Math.hypot(a.x - ax - dx * q, a.z - az - dz * q)); } off = Math.max(off, d); });
    const b = again.at(2, t + 3 * P, {}); assert.ok(Math.hypot(b.x - all[2].x, b.z - all[2].z) < 0.02, 'the clock alone says where');
  }
  assert.ok(near > HULL.wide, `never nearer than ${near.toFixed(1)} m to one another`); assert.ok(off < 34, `${off.toFixed(0)} m from the road at most, turning round`);
  assert.ok(Math.max(...seen.up) < 7 && Math.max(...seen.down) > 9, 'loaded at 22 km/h, empty at 37');
  // (in one's way: pushed out of it, along with it)
  const h = { ...H.at(0, P * 0.3) }, got = []; H.hit(P * 0.3, h.x + Math.sin(h.yaw) * 8, h.z + Math.cos(h.yaw) * 8, h.yaw, 2.2, 0.9, h.y, (...a) => got.push(a)); assert.equal(got.length, 1); const [nx, nz, deep, , vx, vz] = got[0]; assert.ok(nx * Math.sin(h.yaw) + nz * Math.cos(h.yaw) > 0.99 && deep > 1 && deep < 2.2 && vx * nx + vz * nz > 4);
  assert.ok(H.near(P * 0.3, h.x + Math.sin(h.yaw) * 25, h.z + Math.cos(h.yaw) * 25).ahead && !H.near(P * 0.3, h.x - Math.sin(h.yaw) * 25, h.z - Math.cos(h.yaw) * 25).ahead, 'it sounds its horn at what is in front of it');
});

test('a crawling valley\'s lines are rock and nothing else, bigger and closer than the same grade elsewhere', () => {
  const at = () => ({ ok: true, ground: 'rock', grade: 0.05, fall: 0, woods: true, rocky: true, dry: true }), L = { hard: 4, seed: 77, len: 900, width: 2 }, a = plan(L, at), b = plan(L, at, INCHWORM.crawl);
  assert.ok(b.length > a.length * 1.15, `${a.length} and ${b.length} in 900 m`); assert.ok(b.every((o) => ['ledges', 'rocks', 'twist', 'camber'].includes(o.k))); const most = (l) => Math.max(...l.filter((o) => o.k === 'ledges').map((o) => o.h)); assert.ok(most(b) > most(a) * 1.05);
  for (const n of Object.keys(PAINT)) assert.ok(INCHWORM.trails.some((t) => t.name === n), `${n} is a track`);
});

test('the guide keeps to the tracks where the land is a pit or a gorge', () => {
  const tracks = [{ kind: 'road', points: Array.from({ length: 60 }, (_, i) => [i * 6, 0]) }, { kind: 'road', points: Array.from({ length: 60 }, (_, i) => [354, i * 6]) }], g = (o) => new RouteGraph(tracks, o).route(0, 0, 354, 354).length;
  assert.ok(new RouteGraph(tracks, { sheer: 14 }).offroad === 45 && g({ sheer: 14 }) > 690, 'round by the road'); assert.equal(new RouteGraph(tracks).offroad, 2.8);
});

test('the six are whole: a start, a home, words, a card, a colour, races, jobs, people of their own', () => {
  const css = fs.readFileSync(new URL('../public/css/style.css', import.meta.url), 'utf8');
  for (const [w, id] of Object.entries(NEW)) {
    const D = WORLD_DEFS[w], M = regionById(id).map; assert.equal(worldOf(id), w); assert.ok(D.id === w && D.start === id && D.note && D.blurb && D.tagline && D.level && D.races.length, w); assert.ok(LOOK[w]?.kind && LOOK[w].chips.length === 4 && LOOK[w].fit && css.includes(`data-world=${w}]`), `${w}'s card`);
    for (const t of Object.keys(TRUCKS)) { assert.equal(homeKey(t, w), id); const h = homeOf(t, w); assert.ok(Number.isFinite(h.x + h.z + h.yaw) && h.name); }
    assert.ok(M.races.length >= 3 && M.beacons.length >= 8 && M.trails.length >= 8 && M.trails.every((t) => (t.kind === 'road' && !t.hard) || (t.hard >= 1 && t.hard <= 6)), `${id}: ${M.trails.length} tracks`); for (const r of M.races) assert.ok(M.trails.some((t) => t.name === r.trail) && r.par.gold < r.par.silver && r.par.silver < r.par.bronze, `${id} ${r.id}`);
    const J = jobsIn(w); assert.ok(J.length >= 2, `${w}: ${J.length} jobs`); for (const j of J) { const a = placeOf(j.from), b = placeOf(j.to); assert.ok(a && b && a.name && b.name, j.id); assert.ok(j.km * 1000 > Math.hypot(a.x - b.x, a.z - b.z) * 0.98, `${j.id}: ${j.km} km`); }
    assert.ok(PLACES[id]?.HOME && PLACES[id].SPOT.length > 2); for (const job of ['ranger', 'mechanic', 'seller', 'villager']) for (const r of [0.1, 0.4, 0.8]) { const p = someone(id, job, null, r); assert.ok(isLook(p.look) && p.called && genes(p.look).country === countryOf(id), `${id} ${job} ${p.look}`); }
  }
  assert.equal(new Set(JOBS.map((j) => j.id)).size, JOBS.length); assert.equal(new Set(Object.values(WORLDS).flat().flatMap((R) => (R.map.races || []).map((r) => `${R.id} ${r.id}`))).size, Object.values(WORLDS).flat().reduce((n, R) => n + (R.map.races || []).length, 0));
  assert.ok(WORLD_DEFS.savanna.storms.last < WORLD_DEFS.savanna.storms.every / 3 && NGURUMO.spate.drop > 2.5, 'storms of its own, and a river that is mostly sand');
});

test('the land past a map with a ground of its own goes on in that ground, in the colours the map has there', async () => {
  const { OpenWorld } = await import('../src/world/OpenWorld.js'); let n = 0;
  for (const [w, R] of Object.entries(WORLDS)) for (const { id, map: M } of R) {
    if (!M.farGround) continue; n++;
    const G = JSON.parse(fs.readFileSync(new URL(`../public/assets/ground/${M.ground}.json`, import.meta.url))), L = G.layers.find((l) => l.name === M.farGround.low); assert.ok(L, `${id}: no ${M.farGround.low} in ${M.ground}`);
    const me = { regions: [{ cx: 0, cz: 0, half: 1024, world: { map: M } }] }, avg = L.avg || [0.4, 0.3, 0.2];
    for (const z of [-700, 13, 640]) { const past = OpenWorld.prototype.farLand.call(me, 1024.5, z, [...avg], 80), here = [...avg]; M.tint?.(1024.5, z, M.farGround.low, 80, here); past.forEach((v, i) => assert.ok(Math.abs(v - here[i]) < 1e-9 || !M.tint, `${id}: ${past} past the edge, ${here} on it`)); }
  }
  assert.ok(n >= 6, `${n} maps`);
});
