// The light in the air (render/Beams.js), a frozen lake's mirror (render/Ice.js) and the snow a tyre throws (render/Effects.js): what can be told without a picture.
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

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
const { lightAir, beamUniforms, LAMPS, BEAMS } = await import('../src/render/Beams.js');
const { lakeOf, mirrorOf } = await import('../src/render/Ice.js');
const { Effects, KIND, ON_GLASS } = await import('../src/render/Effects.js');
const { SURFACE } = await import('../src/physics/Surfaces.js');

const camera = (x = 0, y = 3, z = 0, at = [0, 2, 10]) => { const c = new THREE.PerspectiveCamera(60, 16 / 9, 0.2, 9000); c.position.set(x, y, z); c.lookAt(...at); c.updateMatrixWorld(true); c.updateProjectionMatrix(); return c; };
const lamp = (z, power = 1, dz = 1) => ({ x: 0, y: 1, z, dx: 0, dy: 0, dz, wide: 0.9, reach: 80, power });

test('the lamps lit near by are in the air, the nearest first, no more than there is room for; one off, far off, or behind shining away is not', () => {
  const U = beamUniforms(null), noise = {}, cam = camera();
  assert.equal(lightAir(U, { lamps: [], haze: 0.5, noise }, cam, 0), false, 'none on, no sun: the pass is not drawn');
  assert.equal(lightAir(U, { lamps: [lamp(8), lamp(6), lamp(7, 0), lamp(400)], haze: 0.5, noise }, cam, 0), true);
  assert.equal(U.uLamps.value, 2); assert.ok(Math.abs(U.uPos.value[0].z + 6) < 0.6, 'the nearest first, ahead (-z) of the camera');
  assert.equal(lightAir(U, { lamps: [lamp(-6, 1, -1)], haze: 0.5, noise }, cam, 0), false, 'a car behind, driving away');
  lightAir(U, { lamps: Array.from({ length: 20 }, (_, i) => lamp(5 + i)), haze: 0.5, noise }, cam, 0); assert.equal(U.uLamps.value, LAMPS);
});

test('the sun is in it when the picture looks toward it, its rays reaching in from just past the edge, and not when it is behind', () => {
  const U = beamUniforms(null), noise = {}, sun = (dir) => ({ lamps: [], haze: 0.3, noise, sun: { dir: new THREE.Vector3(...dir).normalize(), color: new THREE.Color(1, 0.7, 0.4), k: 1 } });
  assert.equal(lightAir(U, sun([0, 0.1, 1]), camera(), 0), true); assert.ok(U.uSun.value.x > 0.4 && U.uSun.value.x < 0.6 && U.uSun.value.z > 0.9);
  assert.equal(lightAir(U, sun([0, 0.1, -1]), camera(), 0), false);
});

test('its shader takes textures without asking how they shrink, in loops the Windows compiler can follow', () => { assert.ok(!/texture2D\(|texture\(/.test(BEAMS)); });

test('a lake is where a map\'s ice lies level; ice on a slope, or none, is no lake; a snowbank on it is not mirrored but the ice up to it is', () => {
  const N = 401, S = new Uint8Array(N * N).fill(SURFACE.SNOW), H = new Float32Array(N * N).fill(12), W = { N, S, H, res: 1, origin: -200 };
  assert.equal(lakeOf(W), null);
  for (let k = 100; k < 300; k++) for (let i = 100; i < 300; i++) { const o = k * N + i; S[o] = SURFACE.ICE; H[o] = 5 + 0.03 * Math.sin(i / 9); if (i > 195 && i < 205) { S[o] = SURFACE.SNOW; H[o] = 5.8; } }
  const L = lakeOf(W); assert.ok(L && Math.abs(L.y - 5) < 0.2, `level ${L?.y}`); assert.ok(L.tiles.length / 2 > 2300 && L.tiles.length / 2 < 2700, `${L.tiles.length / 2} tiles of 4 m`);
  const M = mirrorOf(W, L.y), at = (i, k) => M[k * N + i]; assert.equal(at(150, 200), 255); assert.equal(at(200, 200), 0, 'the bank'); assert.equal(at(195, 200), 0, 'the ice at its foot'); assert.equal(at(193, 200), 255); assert.equal(at(100, 200), 0, 'by the shore');
  for (let k = 100; k < 300; k++) for (let i = 100; i < 300; i++) H[k * N + i] = i * 0.3; assert.equal(lakeOf(W), null, 'a glacier');
});

test('snow off a tyre is powder and crystals, more the faster it turns and the deeper it lies, and hardly a drop of it on the camera\'s glass', () => {
  const throws = (speed, sink, slip, rich = 1) => {
    const fx = new Effects(new THREE.Scene()); fx.rich = rich; const seen = { powder: 0, grain: 0, wet: 0, other: 0 }, spawn = fx.spawn.bind(fx);
    fx.spawn = (...a) => { const i = spawn(...a), kind = a[13]; if (kind === KIND.POWDER) seen.powder++; else if (kind === KIND.GRAIN) seen.grain++; else seen.other++; return i; };
    const w = { index: 2, contact: true, surf: { id: SURFACE.SNOW, name: 'snow' }, slipSpeed: slip, omega: (speed + slip) / 0.33, water: 0, sink, vy: 0 };
    for (let i = 0; i < 60; i++) fx.wheel('t', w, 1 / 60, speed, 0, 0.33, i * speed / 60, 0, 1, 0.33);
    for (let i = 0; i < fx.what.length; i++) if (fx.life[i] > 0 && fx.what[i] === ON_GLASS.WATER) seen.wet++; return seen;
  };
  const slow = throws(4, 0.02, 0), fast = throws(25, 0.02, 0), deep = throws(12, 0.2, 0), firm = throws(12, 0.02, 0), spun = throws(3, 0.05, 8), low = throws(25, 0.02, 0, 0.42);
  assert.ok(fast.powder > 4 * Math.max(1, slow.powder), `${slow.powder} at 4 m/s, ${fast.powder} at 25`); assert.ok(deep.powder > 1.5 * firm.powder); assert.ok(spun.powder > 30 && spun.grain > spun.powder);
  assert.ok(low.powder < 0.6 * fast.powder, 'less of it on low graphics'); assert.ok(fast.wet < 0.2 * (fast.grain + fast.powder)); assert.ok(fast.other < 0.2 * fast.powder, 'few lumps');
});

test('a cloud of haze or powder knows the ground under it, so that it thins out there; not the hill over a tunnel, and a drop or a clod is cut by the ground as it is', () => {
  const fx = new Effects(new THREE.Scene()), puff = (y, kind = KIND.PUFF) => fx.foot[fx.spawn(0, y, 0, 0, 0, 0, 0.4, 1, [1, 1, 1], 1, 0, 0, 0, kind)];
  assert.ok(puff(1) < -1e5, 'no ground told yet: nothing thinned');
  fx.ground = { height: () => 3, water: () => -1e9 }; assert.equal(puff(3.1), 3); assert.equal(puff(3.1, KIND.POWDER), 3); assert.ok(puff(3.1, KIND.DROP) < -1e5);
  fx.ground.water = () => 3.5; assert.equal(puff(3.6), 3.5, 'the water, where it stands over the ground');
  fx.ground.height = () => 40; assert.ok(puff(3.6) < -1e5, 'in a tunnel');
});

test('how far a pixel is, is held to what a lamp can reach in the beams and where they are laid on alike: the sky behind a leaf is not for ever', async () => {
  const { BEAMS_ON } = await import('../src/render/Beams.js'); assert.match(BEAMS, /min\(z, 300\.0\)\)/); assert.match(BEAMS_ON, /z = min\(z, 300\.0\)/);
});
