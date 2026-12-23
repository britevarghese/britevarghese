// What is put out round the camera only where it looks (render/View.js): nothing in the picture is ever left out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { lookOver } from '../src/render/View.js';

/** The way a camera looks, turned `yaw` and tilted down `down` (rad), and the ground direction of a point of its picture. */
const way = (yaw, down) => ({ x: Math.sin(yaw) * Math.cos(down), y: -Math.sin(down), z: Math.cos(yaw) * Math.cos(down) });
function ray(yaw, down, fov, aspect, u, v) {
  const t = Math.tan(fov * Math.PI / 360), x = u * t * aspect, y = v * t, f = Math.cos(down) + y * Math.sin(down);
  return [Math.sin(yaw) * f - Math.cos(yaw) * x, Math.cos(yaw) * f + Math.sin(yaw) * x, -Math.sin(down) + y * Math.cos(down)];
}

test('nothing the camera sees is hidden: every way it turns and tilts, on a narrow window and a wide one', () => {
  for (const aspect of [0.6, 1.33, 1.78, 2.4, 3.6]) for (const fov of [30, 62, 85]) for (const down of [-0.4, 0, 0.2, 0.5, 0.9, 1.3]) for (let k = 0; k < 40; k++) {
    const yaw = k * 0.1571 + 0.01, L = lookOver({ fov, aspect }, way(yaw, down));
    for (let u = -1; u <= 1; u += 0.25) for (let v = -1; v <= 1; v += 0.25) {
      const [x, z, up] = ray(yaw, down, fov, aspect, u, v);
      if (up < 0) assert.ok(!L.hides(x * 50, z * 50), `aspect ${aspect} fov ${fov} down ${down} yaw ${yaw.toFixed(2)} at ${u}, ${v}`);
    }
  }
});

test('what is behind is hidden, looking along the ground; looking straight down nothing is', () => {
  let hid = 0, n = 0;
  for (let k = 0; k < 40; k++) {
    const yaw = k * 0.1571, L = lookOver({ fov: 62, aspect: 1.78 }, way(yaw, 0.2));
    assert.ok(L.hides(-Math.sin(yaw) * 40, -Math.cos(yaw) * 40), 'straight behind');
    for (let a = 0; a < 6.28; a += 0.1) { n++; if (L.hides(Math.sin(a) * 40, Math.cos(a) * 40)) hid++; }
  }
  assert.ok(hid / n > 0.5, `${(hid / n * 100).toFixed(0)}% of the ground round it left out`);
  const D = lookOver({ fov: 62, aspect: 1.78 }, { x: 0.05, y: -0.99, z: 0.05 });
  assert.equal(D.sector, 99); assert.ok(!D.hides(-40, 0));
});

test('it is gathered again only as it turns by a sixteenth, or the window changes', () => {
  const at = (yaw, aspect = 1.78) => lookOver({ fov: 62, aspect }, way(yaw, 0.2)).sector;
  assert.equal(at(0.02), at(0.1)); assert.notEqual(at(0), at(0.5)); assert.notEqual(at(0), at(0, 3.2));
});
