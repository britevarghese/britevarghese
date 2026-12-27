// The speed cameras (game/cameras.js): each beside its way and not on it, its stars in order; passed either way once, and not when driven round.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CAMERAS, Cameras, starsFor, STAR_PAY, cameraKey } from '../src/game/cameras.js';
import { WORLDS } from '../src/world/maps/world.js';

const maps = new Map(Object.values(WORLDS).flat().map((r) => [r.map.id.split('@')[0], r]));
test('each stands by its way on a map there is, and asks for more with each star', () => {
  let n = 0; for (const [map, L] of Object.entries(CAMERAS)) { const M = maps.get(map); assert.ok(M, map); L.forEach((c, i) => { n++; const d = Math.hypot(c.px - c.x, c.pz - c.z); assert.ok(d > 3.4 && d < 16, `${cameraKey(map, i)}: ${d} m off`); assert.ok(Math.abs((c.px - c.x) * Math.sin(c.yaw) + (c.pz - c.z) * Math.cos(c.yaw)) < 0.3, 'square to the way'); assert.ok(c.stars.length === 3 && c.stars[0] >= 25 && c.stars[0] < c.stars[1] && c.stars[1] < c.stars[2] && c.stars[2] < 330); const t = (M.map.trails || []).some((q) => q.name === c.on); assert.ok(t || !M.map.trails, `${c.on} on ${map}`); for (const o of L) if (o !== c) assert.ok(Math.hypot(o.x - c.x, o.z - c.z) > 350); }); }
  assert.ok(n >= 55, `${n}`); assert.ok(STAR_PAY.every((p, i) => !i || p > STAR_PAY[i - 1]));
});

test('driven past it is seen once, from either side; beside it, or put across it, not', () => {
  const C = new Cameras(), [map] = Object.keys(CAMERAS); C.add(map, 1000, -2000); C.add(map, 1000, -2000); assert.equal(C.list.length, CAMERAS[map].length); const c = C.list[0], seen = [];
  const go = (from, to, off, v = 25) => { const out = []; for (let s = from; from < to ? s <= to : s >= to; s += (from < to ? 1 : -1) * v / 60) { const h = C.update({ x: c.wx + c.sx * s + c.sz * off, z: c.wz + c.sz * s - c.sx * off }, { x: c.sx * v, z: c.sz * v }); if (h) out.push(h); } return out; };
  seen.push(...go(-80, 80, 1)); assert.equal(seen.length, 1); assert.ok(Math.abs(seen[0].kmh - 90) < 0.1 && seen[0].cam === c); assert.equal(go(80, -80, -1).length, 1); assert.equal(go(-80, 80, 14).length, 0); assert.equal(go(-80, -20, 0).length, 0); assert.equal(go(20, 80, 0).length, 0, 'put on the other side of it');
  assert.equal(starsFor(c, c.stars[0] - 1), 0); assert.equal(starsFor(c, c.stars[1]), 2); assert.equal(starsFor(c, 400), 3);
});
