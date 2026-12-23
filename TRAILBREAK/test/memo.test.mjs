// The ground remembered for the people's trucks (world/Memo.js): the world's own but for its fine relief, read between
// points 10 cm apart; what is done to it is done to the world.
import test from 'node:test';
import assert from 'node:assert/strict';
import { memoGround } from '../src/world/Memo.js';

class Map1 {
  constructor() { this.asked = 0; this.wet = 0; this.dug = new Map(); this.log = null; }
  terrain(x, z) { this.asked++; return 3 * Math.sin(x * 0.11) + 2 * Math.cos(z * 0.07) + 0.03 * Math.sin(x * 9) * Math.cos(z * 7); }
  height(x, z) { let h = this.terrain(x, z) - (this.dug.get(`${Math.round(x)},${Math.round(z)}`) || 0); if (this.log && Math.abs(x - this.log) < 0.2) h += 0.3; return h; }
  surfaceAt(x, z) { return this.wet && this.terrain(x, z) < 0 ? 'mud' : 'dirt'; }
  deform(x, z) { this.last = 1; this.dug.set(`${Math.round(x)},${Math.round(z)}`, 0.2); return 0.2; }
  setWet(w) { this.wet = w; }
}
class Open { constructor(maps) { this.regions = maps; } regionAt(x) { return this.regions.find((r) => Math.abs(x - r.cx) <= 50) || null; } height(x, z) { const r = this.regionAt(x, z); return r ? r.world.height(x - r.cx, z - r.cz) : -9; } deform(x, z) { const r = this.regionAt(x, z); return r.world.deform(x - r.cx, z - r.cz); } }

test('within a few millimetres of the ground itself, for a fraction of the asking', () => {
  const w = new Map1(), m = memoGround(w); let worst = 0; const at = Array.from({ length: 4000 }, (_, i) => [-20 + i * 0.01, 7 + 0.3 * Math.sin(i * 0.05)]);
  for (const [x, z] of at) worst = Math.max(worst, Math.abs(m.height(x, z) - w.height(x, z))); assert.ok(worst < 0.012, `${worst} m`);
  w.asked = 0; for (const [x, z] of at) for (let k = 0; k < 5; k++) m.height(x + k * 0.001, z); assert.ok(w.asked < 40, `${w.asked} askings for ${at.length * 5}`);
});

test('ruts, logs and the wet are the world\'s as they are now; a rut pressed on it is pressed in the world', () => {
  const w = new Map1(), m = memoGround(w), h = m.height(4, 4); m.deform(4, 4); assert.ok(Math.abs(m.height(4, 4) - (h - 0.2)) < 1e-6); assert.equal(w.dug.size, 1); assert.equal(w.last, 1); assert.ok(!Object.hasOwn(m, 'last'));
  w.log = 9; assert.ok(m.height(9, 0) - m.terrain(9, 0) > 0.29); w.setWet(1); assert.equal(m.wet, 1); m.setWet(0); assert.equal(w.wet, 0);
});

test('the open world: each of its maps remembered in its own frame, those that come later too', () => {
  const a = { cx: 0, cz: 0, world: new Map1() }, b = { cx: 100, cz: 30, world: new Map1() }, w = new Open([a]), m = memoGround(w); assert.equal(m.height(100, 30), -9); w.regions.push(b);
  for (const [x, z] of [[3, 5], [97, 31], [-20, -44]]) assert.ok(Math.abs(m.height(x, z) - w.height(x, z)) < 0.012); m.deform(100, 30); assert.equal(b.world.dug.size, 1); assert.equal(a.world.dug.size, 0);
});

test('far more ground than it keeps: still right', () => {
  const w = new Map1(), m = memoGround(w); for (let i = 0; i < 6000; i++) { const x = (i * 7.3) % 900 - 450, z = (i * 13.7) % 700 - 350; assert.ok(Math.abs(m.height(x, z) - w.height(x, z)) < 0.012); }
});
