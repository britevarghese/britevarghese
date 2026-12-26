// Shaders compiled ahead (render/Warm.js): a part of the scene that carries lights has them counted once, as the
// frames count them, and the scene is left as it was.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compilePart, built } from '../src/render/Warm.js';

/** A scene graph's node, as far as three.js's compile goes. */
function node(name, props = {}, kids = []) {
  const o = {
    name, visible: true, parent: null, children: kids, ...props,
    traverseVisible(fn) { if (!this.visible) return; fn(this); for (const c of this.children) c.traverseVisible(fn); },
  };
  for (const k of kids) k.parent = o;
  return o;
}
const light = (name) => node(name, { isLight: true });
/** three.js's compile, as it counts lights: the scene's visible ones, then the part's own on top when it isn't the scene. */
function fakeGl() {
  return {
    lights: [],
    compile(part, camera, scene) {
      const seen = [];
      scene.traverseVisible((o) => { if (o.isLight) seen.push(o.name); });
      if (part !== scene) part.traverseVisible((o) => { if (o.isLight) seen.push(o.name); });
      this.lights.push(seen.sort());
    },
  };
}
function world() {
  const truck = node('truck', {}, [node('body'), light('lampL'), light('lampR')]);
  const rock = node('rock', {}, [node('stone')]);
  const scene = node('scene', {}, [light('sky'), light('sun'), truck, rock, light('sunNear')]);
  return { scene, truck, rock };
}
const ALL = ['lampL', 'lampR', 'sky', 'sun', 'sunNear'];
const order = (scene) => scene.children.map((c) => c.name).join(' ');

test('the whole scene, and a part with no lights: compiled as three.js does it', () => {
  const { scene, rock } = world(), gl = fakeGl();
  compilePart(gl, scene, null, scene);
  compilePart(gl, rock, null, scene);
  assert.deepEqual(gl.lights, [ALL, ALL]);
  assert.equal(order(scene), 'sky sun truck rock sunNear');
});

test('a part of the scene that carries lights: each counted once, and the part back where it was', () => {
  const { scene, truck } = world(), gl = fakeGl();
  // (as three.js alone counts them: the truck's lamps twice over)
  gl.compile(truck, null, scene);
  assert.equal(gl.lights[0].length, 7);
  compilePart(gl, truck, null, scene);
  assert.deepEqual(gl.lights[1], ALL);
  assert.equal(order(scene), 'sky sun truck rock sunNear', 'the sun still the first of its kind, the truck where it was');
  assert.equal(truck.parent, scene);
  // (a light itself as the part, and one deeper down)
  compilePart(gl, scene.children[1], null, scene);
  compilePart(gl, truck.children[1], null, scene);
  assert.deepEqual(gl.lights[2], ALL);
  assert.deepEqual(gl.lights[3], ALL);
  assert.equal(order(scene), 'sky sun truck rock sunNear');
  assert.equal(truck.children.map((c) => c.name).join(' '), 'body lampL lampR');
});

test('a part about to join the scene: the scene\'s lights and its own', () => {
  const { scene } = world(), gl = fakeGl();
  const friend = node('friend', {}, [node('body'), light('beacon')]);
  compilePart(gl, friend, null, scene);
  assert.deepEqual(gl.lights[0], [...ALL, 'beacon'].sort());
  assert.equal(friend.parent, null);
});

test('a hidden part: its lights are not counted at all, as in a frame; and a compile that throws leaves the scene whole', () => {
  const { scene, truck } = world(), gl = fakeGl();
  truck.visible = false;
  compilePart(gl, truck, null, scene);
  assert.deepEqual(gl.lights[0], ['sky', 'sun', 'sunNear']);
  truck.visible = true;
  const broken = { compile() { throw new Error('lost'); } };
  assert.throws(() => compilePart(broken, truck, null, scene), /lost/);
  assert.equal(order(scene), 'sky sun truck rock sunNear');
});

/** A card that builds shaders: ready one by one, some ms of its time each; asks: whether it can be asked without waiting. */
function card(n, each, asks) {
  const c = { t: 0, waits: [], rests: 0, LINK_STATUS: 1 }, done = (i) => c.t >= (i + 1) * each;
  c.programs = Array.from({ length: n }, (_, i) => ({ program: { i }, isReady: () => (asks ? done(i) : true) }));
  // (asked for its link status it answers once the shader is built: the page stands still until then)
  c.getProgramParameter = (p) => { const to = Math.max(c.t, (p.i + 1) * each); c.waits.push(to - c.t); c.t = to; return true; };
  c.renderer = { getContext: () => c, extensions: { has: () => asks } };
  c.later = (f, ms) => { c.rests++; c.t += ms; setImmediate(f); };
  return c;
}

test('shaders are waited for with the page going on: asked after, or one at a time, never all in one go', async () => {
  const a = card(50, 200, true), seen = [];
  await built(a.renderer, a.programs, { now: () => a.t, later: a.later, most: 60000, onReady: (n, of) => seen.push([n, of]) });
  assert.ok(a.waits.length === 0 && a.t >= 10000, 'a card that can be asked: never waited on, and all of them ready');
  assert.deepEqual([seen[0], seen.at(-1)], [[0, 50], [50, 50]]);
  assert.ok(seen.every((s, i) => !i || s[0] >= seen[i - 1][0]), 'the count only goes up');
  const b = card(50, 200, false);
  await built(b.renderer, b.programs, { now: () => b.t, later: b.later, most: 60000 });
  assert.ok(b.waits.length === 50 && Math.max(...b.waits) <= 200 && b.rests >= 49, 'one that can\'t: a shader at a time, a breath between');
  // (one let go meanwhile is not waited for; and not for ever)
  const c = card(3, 1e9, true); c.programs[1].program = undefined;
  await built(c.renderer, c.programs, { now: () => c.t, later: c.later, most: 500 });
  assert.ok(c.t >= 500 && c.t < 600);
});

test('the shaders built on the loading screen are the ones the game draws with: the sky\'s light is on before any is', () => {
  // (made only by the first picture, it changed every lit material's shader: all of them built again in that picture, 19 s
  // with nothing moving, and on Windows the graphics process was ended for it and the game started over)
  const R = readFileSync(new URL('../src/render/Renderer.js', import.meta.url), 'utf8'), warm = R.slice(R.indexOf('  async warm('), R.indexOf('  /** The sky\'s light on everything'));
  assert.ok(warm.indexOf('this.skyLight()') > 0 && warm.indexOf('this.skyLight()') < warm.indexOf('compilePart('));
  const M = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), at = (t) => { const i = M.indexOf(t); assert.ok(i > 0, t); return i; };
  assert.ok(at('await renderer.warm(') < at('await game.prewarmGarage()') && at('await game.prewarmGarage()') < at('await game.prewarmDealer()') && at('await game.prewarmDealer()') < at("setLoad(1, 'Ready')"));
});
