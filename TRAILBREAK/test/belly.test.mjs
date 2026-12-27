// Grass beneath a car goes no higher than its underside (render/Belly.js): where that is, the way it is told to the grass.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bellyOf, BELLY_GLSL } from '../src/render/Belly.js';
import { V3, Quat } from '../src/physics/math.js';

const car = (heading, pitch) => {
  const q = new Quat().setFromBasis(...(() => {
    const f = new V3(Math.sin(heading) * Math.cos(pitch), Math.sin(pitch), Math.cos(heading) * Math.cos(pitch)), l = new V3(Math.cos(heading), 0, -Math.sin(heading)), u = new V3().crossVectors(f, l); return [l, u, f];
  })());
  return { pos: new V3(100, 20, -50), quat: q, left: new V3(1, 0, 0).applyQuat(q), up: new V3(0, 1, 0).applyQuat(q), fwd: new V3(0, 0, 1).applyQuat(q),
    boxes: [{ c: new V3(0, 0.3, 0.1), h: new V3(0.9, 0.35, 2.1) }, { c: new V3(0, -0.2, 0), h: new V3(0.6, 0.12, 1.2) }] };
};
// (as the shader has it)
const under = (b, x, z) => { const dx = x - b.x, dz = z - b.z, f = dx * b.fx + dz * b.fz, l = dx * b.fz - dz * b.fx; return Math.abs(f) < b.hl && Math.abs(l) < b.hw ? b.y + f * b.pitch + l * b.lean : Infinity; };

test('under a car, whichever way it faces and leans, its underside; beside it nothing', () => {
  for (const [heading, pitch] of [[0, 0], [1.1, 0], [-2.4, 0.3], [0.7, -0.25]]) {
    const c = car(heading, pitch), b = bellyOf(c);
    for (const [x, z] of [[0, 0], [0.7, 1.8], [-0.7, -1.6], [0.5, -1]]) {
      const p = new V3(x, -0.32, z).applyQuat(c.quat).add(c.pos);
      assert.ok(Math.abs(under(b, p.x, p.z) - p.y) < 0.02, `${heading} ${pitch}: ${under(b, p.x, p.z)} for ${p.y}`);
    }
    for (const x of [1.2, -1.2]) { const p = new V3(x, -0.32, 0).applyQuat(c.quat).add(c.pos); assert.equal(under(b, p.x, p.z), Infinity); }
  }
});
test('a tuft half under the sill goes down whole: it is asked for by its root and how wide it is', () => {
  const G = readFileSync(new URL('../src/render/Grass.js', import.meta.url), 'utf8'), U = readFileSync(new URL('../src/render/Undergrowth.js', import.meta.url), 'utf8');
  assert.match(BELLY_GLSL, /uBelly\.y \+ r && abs\(l\) < uBelly\.x \+ r/); assert.match(G, /bellyAt\(aPos\.xz, wid \* 0\.6\)/); assert.match(U, /bellyAt\(root\.xz, /);
});
test('on its roof there is no underside over the grass', () => { const c = car(0.4, 0); c.up.y = -1; assert.equal(bellyOf(c), null); });
