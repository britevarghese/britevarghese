// A car's mirrors (render/Mirrors.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

// ('three' is the game's own copy, as index.html's import map has it; public/ has no package.json to call it a module)
const three = new URL('../public/vendor/three/three.module.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, next) {
  if (s === 'three') return { url: ${JSON.stringify(three)}, format: 'module', shortCircuit: true };
  const r = await next(s, c);
  return r.url.includes('/vendor/three/') ? { ...r, format: 'module' } : r;
}`));
const THREE = await import('three');
const { Mirror } = await import('../src/render/Mirrors.js');

test('a model with mirrors can be cloned, as the showroom floor clones the car for its reflection', () => {
  const car = new THREE.Group();
  const m = new Mirror(0.24, 0.16, null), round = new Mirror(0.12, 0.12, null, true);
  car.add(m.mesh, round.mesh);
  const copy = car.clone();
  assert.equal(copy.children.length, 2);
  assert.equal(copy.children[0].geometry, m.mesh.geometry);
  assert.notEqual(copy.children[0], m.mesh);
});

const { readFileSync, readdirSync } = await import('node:fs');
const { Mirrors } = await import('../src/render/Mirrors.js');
const { CameraRig } = await import('../src/core/CameraRig.js');
const { truckSpec, TRUCK_IDS } = await import('../src/physics/trucks.js');

test('a mirror\'s picture is the shape of the car\'s own glass, and lies on it', () => {
  const rim = [[0.9, 0.95, 0.5], [1.05, 0.95, 0.55], [1.06, 1.05, 0.55], [0.9, 1.06, 0.5]], eye = new THREE.Vector3(0.4, 1.1, -0.2);
  const m = new Mirror(0.1, 0.1, null, false, { rim, bow: 1.6 });
  m.aim(new THREE.Vector3(0.97, 1.0, 0.52), eye, new THREE.Vector3(0.15, 0, -1));
  m.mesh.updateMatrixWorld(true);
  const P = m.mesh.geometry.attributes.position, uv = m.mesh.geometry.attributes.uv, at = new THREE.Vector3();
  rim.forEach((p, i) => { at.fromBufferAttribute(P, i + 1).applyMatrix4(m.mesh.matrixWorld); assert.ok(at.distanceTo(new THREE.Vector3(...p)) < 1e-5, `its corner ${i} on the glass's`); });
  for (let i = 0; i < uv.count; i++) assert.ok(uv.getX(i) > -0.001 && uv.getX(i) < 1.001 && uv.getY(i) > -0.001 && uv.getY(i) < 1.001, 'all of it in the picture');
  // (it faces the driver)
  const n = new THREE.Vector3().setFromMatrixColumn(m.mesh.matrixWorld, 2);
  assert.ok(n.dot(eye.clone().sub(m.mesh.position)) > 0);
});

test('every car has its door mirrors\' glass measured, or a housing of the game\'s own, and a mirror inside', () => {
  const dir = new URL('../public/assets/trucks/', import.meta.url);
  const none = new Set(['mule', 'rhino']);                        // (an army flatbed and a 6x6: none inside)
  for (const f of readdirSync(dir).filter((q) => q.endsWith('.json'))) {
    const J = JSON.parse(readFileSync(new URL(f, dir))), I = J.interior || J.layout.interior, id = f.slice(0, -5);
    assert.ok(I.mirrors?.length, `${id} has door mirrors`);
    for (const g of I.mirrors) {
      if (g.arm) continue;
      for (const [k, s] of g.one ? [['l', 1]] : [['l', 1], ['r', -1]]) {
        const R = g.glass?.[k]; assert.ok(R?.length >= 4, `${id}: its glass, ${k}`);
        const mean = [0, 1, 2].map((q) => R.reduce((a, p) => a + p[q], 0) / R.length);
        assert.ok(Math.hypot(mean[0] - s * g.c[0], mean[1] - g.c[1], mean[2] - g.c[2]) < 0.13, `${id}: the ${k} glass where its mirror is`);
      }
    }
    assert.ok(I.replace || I.rearView || none.has(id), `${id} has a mirror inside`);
  }
});

test('the mirrors show their pictures at speed: where they are now, not where the last frame left them', () => {
  const car = new THREE.Group(), m = new Mirror(0.22, 0.06, [8, 8]), cam = new THREE.PerspectiveCamera(70, 1.78, 0.1, 100);
  m.aim(new THREE.Vector3(0, 1.3, 0.4), new THREE.Vector3(0.4, 1.2, -0.2), new THREE.Vector3(0, 0, -1)); car.add(m.mesh);
  const drawn = [], M = new Mirrors([m]), R = { getDrawingBufferSize: (v) => v.set(1280, 720) };
  m.draw = () => { drawn.push(1); return true; };
  for (let f = 0; f < 6; f++) { car.position.z += 0.9; cam.position.set(0.4, 1.2, car.position.z - 0.2); cam.lookAt(0.4, 1.2, cam.position.z + 5); M.update(R, null, cam, 1); }      // (190 km/h)
  assert.equal(drawn.length, 6);
});

const ground = { height: () => 0, water: () => -1e9 };
const carOf = (id) => { const spec = truckSpec(id), root = new THREE.Group(); root.position.set(0, spec.cgHeight, 0); return { root, spec }; };

test('look back, while held, shows what is behind: from in front of the car, or from its tail when one sits in it', () => {
  for (const id of ['prado', 'huracan', 'wrangler']) for (const mode of ['chase', 'far', 'cab', 'hood']) {
    const car = carOf(id), cam = new THREE.PerspectiveCamera(), rig = new CameraRig(cam, ground), d = new THREE.Vector3(); rig.mode = mode;
    for (let i = 0; i < 90; i++) rig.update(0.016, car, { back: false, lookX: 0, lookY: 0 });
    assert.ok(cam.getWorldDirection(d).z > 0.8, `${id} ${mode}: ahead`);
    rig.update(0.016, car, { back: true, lookX: 0, lookY: 0 }); assert.ok(cam.getWorldDirection(d).z < -0.8, `${id} ${mode}: behind, at once`);
    const b = car.spec.hull[0], tail = b.c[2] - b.h[2];
    if (mode === 'cab' || mode === 'hood') assert.ok(cam.position.z < tail && cam.position.y > 0.8, 'from its tail, nothing of it in the picture'); else assert.ok(cam.position.z > 3, 'from in front of it');
    rig.update(0.016, car, { back: false, lookX: 0, lookY: 0 }); assert.ok(cam.getWorldDirection(d).z > 0.8, `${id} ${mode}: and ahead again`);
  }
});

test('from the driver\'s seat the view doesn\'t shake with the car, and goes with its slow lean', () => {
  const car = carOf('prado'), cam = new THREE.PerspectiveCamera(), rig = new CameraRig(cam, ground), e = new THREE.Euler(), f = new THREE.Vector3(); rig.mode = 'cab';
  // (the body nodding two degrees either way eight times a second, as on a washboard, and the ground's tremble at its worst)
  let most = 0; rig.jitter = 0.02; rig.shake = 0.1;
  for (let i = 0; i < 240; i++) { car.root.quaternion.setFromEuler(e.set(0.035 * Math.sin(i / 60 * 8 * Math.PI * 2), 0, 0)); rig.shake = 0.1; rig.update(1 / 60, car, null); if (i > 60) most = Math.max(most, Math.abs(Math.asin(cam.getWorldDirection(f).y))); }
  assert.ok(most < 0.012, `the view nods ${(most * 180 / Math.PI).toFixed(2)} degrees of the body's 2`);
  // (the eye stays where it is in the cab)
  const eye = car.root.worldToLocal(cam.position.clone()), sp = car.spec; car.root.updateMatrixWorld(true);
  assert.ok(car.root.worldToLocal(cam.position.clone()).distanceTo(new THREE.Vector3(sp.eye[0], sp.eye[1] + (sp.raise || 0) - sp.cgHeight, sp.eye[2] - (sp.cgZ || 0))) < 1e-6, String(eye.x));
  for (let i = 0; i < 90; i++) { car.root.quaternion.setFromEuler(e.set(-0.2, 0, 0)); rig.update(1 / 60, car, null); }
  assert.ok(Math.abs(Math.asin(cam.getWorldDirection(f).y) - 0.2) < 0.01, 'up a hill it looks up the hill');
});
