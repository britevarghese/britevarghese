// Photo mode's camera, lens and paper (core/FreeCam.js, ui/PhotoMode.js): what is set sharp stays put however far off the middle of the lens the
// picture is taken from, and what is not slides; the camera keeps out of the ground and near the truck; the shapes and the names of the files.
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

// ('three' is the game's own copy, as index.html's import map has it; public/ has no package.json to call it a module)
const three = new URL('../public/vendor/three/', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`
  const three = ${JSON.stringify(three)};
  export async function resolve(s, c, next) {
    if (s === 'three') return { url: three + 'three.module.js', shortCircuit: true, format: 'module' };
    if (s.startsWith('three/addons/')) return { url: three + 'addons/' + s.slice(13), shortCircuit: true, format: 'module' };
    const r = await next(s, c);
    return r.url.startsWith(three) ? { ...r, format: 'module' } : r;
  }
  export async function load(u, c, next) { return next(u, u.startsWith(three) ? { ...c, format: 'module' } : c); }`), import.meta.url);
const THREE = await import('three');
const { FreeCam, shear, lensPoint, opening, shots, REACH, FLOOR } = await import('../src/core/FreeCam.js');
const { crop, photoName, SHAPES } = await import('../src/ui/PhotoMode.js');

const flat = { height: (x) => (x > 20 ? 6 : 0), water: () => -5 };
const W = 1280, H = 720;
const px = (cam, p) => { const v = p.clone().project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; };

test('a point at the set distance stays where it is over the whole lens, one behind it slides', () => {
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 2000), F = new FreeCam(flat); F.pos.set(0, 2, 0); F.yaw = 0.4; F.pitch = -0.1; F.roll = 0.2; F.fov = 40;
  F.place(cam, W, H); const at = (d, x, y) => new THREE.Vector3(x, y, -d).applyQuaternion(cam.quaternion).add(cam.position);
  const sharp = at(8, 1.1, 0.6), far = at(200, 6, 9), s0 = px(cam, sharp), f0 = px(cam, far); let most = 0;
  for (let k = 0; k < 30; k++) {
    const [dx, dy] = lensPoint(k, 30, 0.12); F.place(cam, W, H, dx, dy, 8); const s = px(cam, sharp), f = px(cam, far);
    assert.ok(Math.hypot(s[0] - s0[0], s[1] - s0[1]) < 0.02, `sharp moved ${s} from ${s0}`); most = Math.max(most, Math.hypot(f[0] - f0[0], f[1] - f0[1]));
  }
  // (0.12 m off at 8 m, seen from 40 degrees high over 720 pixels: some 14 of them)
  assert.ok(most > 10 && most < 18, `the far point slid ${most}`);
});

test('the lens is filled evenly, and a wider blur takes more pictures', () => {
  let x = 0, y = 0; for (let k = 0; k < 96; k++) { const [a, b] = lensPoint(k, 96, 1); assert.ok(Math.hypot(a, b) <= 1); x += a; y += b; }
  assert.ok(Math.hypot(x, y) / 96 < 0.03); assert.equal(opening(0, 8), 0); assert.ok(opening(1, 8) > opening(0.5, 8)); assert.ok(opening(1, 400) <= 0.4); assert.ok(shots(1) > shots(0.3) && shots(0.3) > shots(0));
  assert.deepEqual(shear(50, 720, 0, 0, 8).map(Math.abs), [0, 0]);
});

test('it is kept over the ground and the water, and within reach of the truck', () => {
  const F = new FreeCam(flat); F.at.set(0, 0.8, 0); F.pos.set(0, -30, 0); F.keep(); assert.equal(F.pos.y, FLOOR); F.pos.set(30, 0, 0); F.keep(); assert.equal(F.pos.y, 6 + FLOOR);
  F.pos.set(400, 900, 0); F.keep(); assert.ok(Math.abs(Math.hypot(F.pos.x, F.pos.z) - REACH) < 1e-6 && F.pos.y < 60);
  // (flown ahead for a second it goes the way it looks, and stops when let go)
  F.pos.set(0, 5, 0); F.yaw = Math.PI / 2; F.pitch = 0; for (let i = 0; i < 60; i++) F.update(1 / 60, { x: 0, y: 0, z: 1 }, { x: 0, y: 0 }); assert.ok(F.pos.x < -2 && Math.abs(F.pos.z) < 0.01, `went to ${F.pos.x}, ${F.pos.z}`);
  let moving = true; for (let i = 0; i < 90; i++) moving = F.update(1 / 60, { x: 0, y: 0, z: 0 }, { x: 0, y: 0 }); assert.equal(moving, false);
});

test('from the seat it starts outside, looking at the car', () => {
  const F = new FreeCam({ height: () => 0, water: () => -9 }), cam = new THREE.PerspectiveCamera(70, W / H, 0.1, 100), at = new THREE.Vector3(3, 0.9, 5); cam.position.copy(at);
  F.start(cam, at, { x: 0, z: 1 }); F.place(cam, W, H); const [x, y] = px(cam, at); assert.ok(F.pos.distanceTo(at) > 5); assert.ok(Math.abs(x - W / 2) < 2 && y > H * 0.4 && y < H * 0.7, `${x}, ${y}`);
});

test('the shapes are cut from the middle, and the files are named for what is on them', () => {
  assert.deepEqual(crop(1920, 1080, 'full'), [0, 0, 1920, 1080]); assert.deepEqual(crop(1920, 1080, 'square'), [420, 0, 1080, 1080]);
  for (const s of Object.keys(SHAPES)) { const [x, y, w, h] = crop(1366, 768, s); assert.ok(x >= 0 && y >= 0 && x + w <= 1366 && y + h <= 768); if (SHAPES[s][1]) assert.ok(Math.abs(w / h - SHAPES[s][1]) < 0.01); }
  assert.equal(photoName('Jeep Wrangler', 'Norbu La: the high pass', new Date(2026, 11, 5, 9, 4, 3)), 'Jeep-Wrangler_Norbu-La-the-high-pass_2026-12-05_09-04-03.jpg'); assert.match(photoName('../..\\x', null), /^x_\d{4}/);
});
