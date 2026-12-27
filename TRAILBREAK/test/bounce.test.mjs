// The light that comes back off things and the smallest shadows ('max' graphics, render/Bounce.js), and the ground with depth: what can be told without a picture.
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { readFileSync } from 'node:fs';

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
const { tellBounce, COMPOSE, RAYS } = await import('../src/render/Bounce.js');
const { edgesFor } = await import('../src/render/Post.js');
const read = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');

test('the sun is told as the camera sees it: ahead of it down -z, and turned with it', () => {
  const U = { uSunV: { value: new THREE.Vector3() }, uSky: { value: new THREE.Vector3() }, uSmall: { value: 0 }, uBack: { value: 0 } }, cam = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
  cam.position.set(5, 2, 1); cam.lookAt(5, 2, 9); cam.updateMatrixWorld();
  tellBounce(U, cam, { sun: new THREE.Vector3(0, 0, 1), sky: [0.4, 0.5, 0.6], small: 0.7, back: 1 });
  assert.ok(U.uSunV.value.distanceTo(new THREE.Vector3(0, 0, -1)) < 1e-6, 'looked straight at'); assert.deepEqual(U.uSky.value.toArray(), [0.4, 0.5, 0.6]); assert.equal(U.uSmall.value, 0.7);
  tellBounce(U, cam, { sun: new THREE.Vector3(0, 3, 0), sky: [1, 1, 1], small: 0 }); assert.ok(U.uSunV.value.distanceTo(new THREE.Vector3(0, 1, 0)) < 1e-6, 'overhead, a metre long'); assert.equal(U.uBack.value, 1);
});

// the same sums as the shader's, here with numbers
const arc = (h, g) => 0.25 * (-Math.cos(2 * h - g) + Math.cos(g) + 2 * h * Math.sin(g));
test('the open sky over a surface adds up to all of its light, however it leans; a wall beside it takes its share', () => {
  assert.match(RAYS, /return 0\.25 \* \(-cos\(2\.0 \* h - g\) \+ cos\(g\) \+ 2\.0 \* h \* sin\(g\)\)/, 'the sums tested here are the shader\'s');
  for (const g of [-0.9, -0.3, 0, 0.5, 1.2]) { const open = arc(g - Math.PI / 2, g) + arc(g + Math.PI / 2, g); assert.ok(open > 0.95 && open < 1.25 + Math.abs(g) * 0.45, `leaning ${g}: ${open}`); }
  assert.ok(Math.abs(arc(-Math.PI / 2, 0) + arc(Math.PI / 2, 0) - 1) < 1e-9);
  // a wall standing 45 degrees up on one side of level ground: a quarter of the light of that slice
  assert.ok(Math.abs(arc(-Math.PI / 2, 0) + arc(Math.PI / 4, 0) - 0.75) < 1e-9);
});

test('how much of a thing\'s light is the sun\'s is kept where no leaf\'s shape can be taken for it, and only by the world\'s own lit materials', () => {
  const R = read('render/Renderer.js'); assert.match(R, /gl_FragColor\.a = 2\.0 \+ clamp\(/); assert.match(R, /defined\( OPAQUE \) && ! defined\( TONE_MAPPING \)/); assert.match(R, /#if NUM_DIR_LIGHTS > 1\s+gl_FragColor\.a/);
  assert.match(COMPOSE, /known = smoothstep\(1\.3, 1\.95, s\.a\)/); assert.match(COMPOSE, /clamp\(s\.a - 2\.0, 0\.0, 1\.0\)/);
  // (nothing else reads that picture's alpha for a shape)
  for (const f of ['render/Reflect.js', 'render/Darkroom.js']) assert.ok(!/texture2D\(tMirror, [^)]*\)\.a|tShot[^;]*\.a\b/.test(read(f)), f);
});

test('the ground\'s depth is only in the shader of a computer that may draw it, and every kind of ground has one', async () => {
  const T = read('render/Terrain.js'), on = T.split('#ifdef DEEP_GROUND').slice(1).map((p) => p.slice(0, p.indexOf('#endif'))).join('\n');
  assert.ok(on.includes('gGoDown(') && on.includes('gSunIn')); assert.ok(!T.replaceAll(/#ifdef DEEP_GROUND[^]*?#endif/g, '').match(/gGoDown\(|gSunIn|float uDeep;/), 'nothing of it outside');
  assert.match(read('main.js'), /RELIEF\.on = settings\.quality === 'max'/);
  const DEEP = Function(`return {${/const DEEP = \{([^}]*)\}/.exec(T)[1]}}`)(), TUNE = [...read('render/Ground.js').matchAll(/(\w+): \[0?\.?\d+[^\]]*, \[/g)].map((m) => m[1]);
  assert.ok(TUNE.length >= 12); for (const k of TUNE) assert.ok(DEEP[k] >= 0 && DEEP[k] < 0.1, k);
});

test('edges eight times over only where the card can and the picture is not too fine for its memory', () => {
  assert.equal(edgesFor(1920 * 1080, 8), 8); assert.equal(edgesFor(2560 * 1440, 16), 8); assert.equal(edgesFor(1920 * 1080, 4), 4);
  assert.equal(edgesFor(3840 * 2160, 8), 4); assert.equal(edgesFor(1920 * 1080, 1), 4);
});
