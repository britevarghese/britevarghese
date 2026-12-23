// The undergrowth (world/Plants.js): what grows where, none of it in a track, and each map's own share of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { plantsIn, CHUNK, PER, KINDS, CLEAR } from '../src/world/Plants.js';
import { useWorld, REGIONS } from '../src/world/maps/world.js';

/** A plain with a track up it at x = 0, woods east of x = 40, and a pond west of x = -40, deeper the further west. */
const GRASS = 0, FOREST = 1, MUD = 2;
const world = {
  half: 500, terrain: (x) => (x < -40 ? (x + 40) * 0.05 : 0), water: (x) => (x < -38 ? 0 : -Infinity),
  worn: { nearest: (x) => (Math.abs(x) < 30 ? { d: Math.abs(x), u: x } : null) },
};
const ground = (layer) => ({
  layerIndex: { grass: GRASS, forest: FOREST, mud: MUD }, splat: [layer], cellAt: () => 0,
  tintAt: (l, x, z, h, s, out) => { out[0] = out[1] = out[2] = 1; }, can: (x) => (x > 40 ? 1 : 0),
});
function grow(under, x0, x1, layer = GRASS) {
  const out = [];
  for (let cx = Math.floor(x0 / CHUNK); cx < Math.ceil(x1 / CHUNK); cx++) for (let cz = -25; cz < 25; cz++) {
    const a = plantsIn(cx, cz, world, ground(layer), under);
    for (let j = 0; j < a.length; j += PER) out.push({ kind: KINDS[a[j]], x: a[j + 1], y: a[j + 2], h: a[j + 5], w: a[j + 6], turn: a[j + 7], colour: [a[j + 8], a[j + 9], a[j + 10]] });
  }
  return out;
}
const count = (P, kind) => P.filter((p) => p.kind === kind).length;
const ALL = { bush: 0.55, fern: 0.62, reed: 0.75 };

test('nothing stands in a track, and what stands by it is thicker than out in the open', () => {
  const near = grow(ALL, -30, 30);
  assert.ok(near.length > 100, `${near.length} plants`);
  assert.ok(near.every((p) => Math.abs(p.x) >= CLEAR), 'clear of the wheels');
  const verge = near.filter((p) => Math.abs(p.x) < 12).length / (24 - 2 * CLEAR), far = near.filter((p) => Math.abs(p.x) > 26).length / 8;
  assert.ok(verge > far, `${verge.toFixed(1)} a metre by the track, ${far.toFixed(1)} away from it`);
});

test('ferns and bushes under the trees; reeds only in the shallows, where the map has them', () => {
  const wood = grow(ALL, 48, 128), lea = grow(ALL, 32, 40);
  assert.ok(count(wood, 'fern') / 80 > 3 * count(lea, 'fern') / 8, 'ferns want shade');
  assert.ok(count(wood, 'bush') > 50 && count(wood, 'thicket') > 30 && count(wood, 'reed') === 0);
  const pond = grow(ALL, -120, -40);
  assert.ok(count(pond, 'reed') > 60, `${count(pond, 'reed')} reeds`);
  for (const p of pond) if (p.x < -42) { assert.equal(p.kind, 'reed'); assert.ok(-p.y < 0.65, `in ${(-p.y).toFixed(2)} m of water`); }
  assert.equal(count(grow({ bush: 0.5, fern: 0.5 }, -120, -40), 'reed'), 0, 'a map without reeds');
});

test('heather on a moor alone, low; no undergrowth on mud; the same plants every time', () => {
  const moor = grow({ heather: 0.5 }, 32, 40);
  assert.ok(moor.length > 60 && moor.every((p) => p.kind === 'bush' && p.h < 0.5));
  assert.equal(grow(ALL, 48, 128, MUD).length, 0);
  assert.deepEqual(grow(ALL, 48, 64), grow(ALL, 48, 64));
  for (const p of grow(ALL, 48, 128)) assert.ok(p.h > 0.3 && p.h < 2.3 && p.turn >= 0 && p.turn < 1 && p.colour.every((c) => c > 0 && c < 1.4));
});

test('the maps: the Wilds\' woods and moor have undergrowth, the red deserts none, no reeds in Kerala\'s paddy or the sea', () => {
  useWorld('wilds');
  const U = Object.fromEntries(REGIONS.map((R) => [R.id, R.map.under]));
  assert.ok(U.mudwater.reed && U.timberfall.fern && U.highfell.heather && !U.redledges);
  useWorld('world');
  for (const R of REGIONS) {
    if (R.id === 'canyon') assert.ok(!R.map.under);
    if (R.map.sea || R.id === 'kerala') assert.ok(!R.map.under?.reed, `${R.id}: reeds`);
  }
  useWorld('wilds');
});
