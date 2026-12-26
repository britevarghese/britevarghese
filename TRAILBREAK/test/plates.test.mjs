// The number plates of the desert's cars (game/plateOf.js, render/plateMounts.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plateOf, plateSize, PLATED } from '../src/game/plateOf.js';
import { GLYPHS, NAMES } from '../src/render/plateGlyphs.js';
import { MOUNTS } from '../src/render/plateMounts.js';
import { TRUCK_IDS, TRUCKS } from '../src/physics/trucks.js';
import { WORLD_DEFS } from '../src/world/maps/world.js';

test('in the desert every car has a plate of Dubai\'s or Abu Dhabi\'s, always the same one; elsewhere none', () => {
  for (const w of PLATED) assert.ok(WORLD_DEFS[w], w);
  assert.equal(plateOf('Ravi thar', 'frost'), null); assert.equal(plateOf('Ravi thar', 'world'), null);
  const n = { dubai: 0, abudhabi: 0 }, seen = new Set();
  for (let i = 0; i < 1000; i++) {
    const p = plateOf(`driver ${i} cruiser`, 'dunes'); assert.deepEqual(p, plateOf(`driver ${i} cruiser`, 'dunes')); n[p.emirate]++; seen.add(p.code + p.number);
    assert.match(p.number, /^\d{5}$/); assert.match(p.code, p.emirate === 'dubai' ? /^[A-Z]$/ : /^\d{1,2}$/); for (const c of p.code + p.number) assert.ok(GLYPHS[c], c);
  }
  assert.ok(n.dubai > 400 && n.abudhabi > 400, JSON.stringify(n)); assert.ok(seen.size > 990); assert.ok(NAMES.dubai && NAMES.abudhabi && NAMES.emirates);
});

test('every car has a place for a plate front and back, clear of its winch', () => {
  for (const id of TRUCK_IDS) {
    const M = MOUNTS[id], t = TRUCKS[id]; assert.ok(M?.front && M?.rear, `${id}: nowhere for them`);
    for (const [k, way] of [['front', 1], ['rear', -1]]) { const [x, y, z, tilt] = M[k]; assert.ok(z * way > 1.2 && z * way < 3.3 && y > 0.22 && y < 1.2 && Math.abs(x) < 0.7 && Math.abs(tilt) < 0.36, `${id} ${k}: ${M[k]}`); }
    const [x, y, , , short] = M.front, [w, h] = plateSize({ emirate: 'dubai' }, !!short), f = t.winch.fairlead;
    if (!t.road) assert.ok(Math.abs(x - f[0]) > w / 2 + 0.1 || f[1] + 0.06 <= y - h / 2 + 0.006 || f[1] - 0.1 >= y + h / 2, `${id}: the winch's fairlead is over the plate`);
  }
});
