// The graphics level a session starts at (game/Quality.js): by the graphics card the first time, then where the last
// session settled; the player's own pick always.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { verdict, finer, LEVELS, atLeast, cardName, strongCard, cardAdvice, ownLevel, guessLevel, startLevel, rememberLevel, HOLD_SESSIONS, drawnWith, LevelSwitch, afterReset, coarseStep, levelName, roomForMax } from '../src/game/Quality.js';

test('the first start, by the graphics card: cards made for games high, integrated graphics medium, software low', () => {
  const high = [
    'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)',
    'ANGLE (NVIDIA, NVIDIA GeForce GTX 1650 Direct3D11 vs_5_0 ps_5_0, D3D11)',
    'ANGLE (AMD, AMD Radeon RX 6600 XT Direct3D11 vs_5_0 ps_5_0, D3D11)',
    'ANGLE (Intel, Intel(R) Arc(TM) A750 Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)',
    'ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)',
  ];
  const medium = [
    'ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0, D3D11)',
    'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)',
    'ANGLE (AMD, AMD Radeon(TM) Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)',
    'ANGLE (AMD, AMD Radeon(TM) Vega 8 Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)',
    'ANGLE (NVIDIA, NVIDIA GeForce MX150 Direct3D11 vs_5_0 ps_5_0, D3D11)',
    'ANGLE (NVIDIA, NVIDIA GeForce GT 710 Direct3D11 vs_5_0 ps_5_0, D3D11)',
    'ANGLE (NVIDIA, NVIDIA GeForce 940MX Direct3D11 vs_5_0 ps_5_0, D3D11)',
    'Some card nobody has heard of', '',
  ];
  const low = [
    'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)',
    'ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0, D3D11)',
    'llvmpipe (LLVM 15.0.7, 256 bits)',
    'ANGLE (Intel, Intel(R) HD Graphics 4000 Direct3D11 vs_5_0 ps_5_0, D3D11)',
  ];
  for (const g of high) assert.equal(guessLevel(g), 'high', g);
  for (const g of medium) assert.equal(guessLevel(g), 'medium', g);
  for (const g of low) assert.equal(guessLevel(g), 'low', g);
  // (a phone or tablet: medium whatever its chip is called, software still low)
  assert.equal(guessLevel('Apple GPU', true), 'medium');
  assert.equal(guessLevel('Adreno (TM) 740', true), 'medium');
  assert.equal(guessLevel(low[0], true), 'low');
});

test('where a session starts: the first by the card, then where the last one settled; never above the chosen level', () => {
  const uhd = 'ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0, D3D11)', rtx = 'NVIDIA GeForce RTX 4070';
  // the first time
  assert.equal(startLevel({ quality: 'high' }, uhd), 'medium');
  assert.equal(startLevel({ quality: 'high' }, rtx), null, 'the chosen level itself');
  assert.equal(startLevel({ quality: 'medium' }, uhd), null, 'no lower than the guess: the chosen level');
  assert.equal(startLevel({ quality: 'low' }, uhd), null);
  // the player picked a level themselves: always that
  assert.equal(startLevel({ quality: 'high', autoQuality: false }, uhd), null);
  assert.equal(startLevel({ quality: 'high', autoQuality: false, autoStart: 'low' }, uhd), null);
  // after a session: where it settled, whatever the card's name says
  assert.equal(startLevel({ quality: 'high', autoStart: 'low' }, rtx), 'low');
  assert.equal(startLevel({ quality: 'high', autoStart: '' }, uhd), null, 'it held the chosen level last time');
  assert.equal(startLevel({ quality: 'medium', autoStart: 'medium' }, uhd), null);
});

test('what is kept for the next session: the level the game settled at, and a rest from stepping up after one that failed', () => {
  const s = { quality: 'high' };
  rememberLevel(s, 'medium');
  assert.equal(s.autoStart, 'medium');
  assert.equal(s.autoHold, undefined);
  rememberLevel(s, 'high');
  assert.equal(s.autoStart, '', 'back at the chosen level: nothing to start lower for');
  rememberLevel(s, 'medium', true);
  assert.equal(s.autoStart, 'medium');
  assert.equal(s.autoHold, HOLD_SESSIONS);
  assert.equal(s.quality, 'high', "the player's choice is never changed");
});

test('what a level draws with (its shaders are compiled for it): medium and high alike, low onto the screen', () => {
  assert.deepEqual(drawnWith('high'), drawnWith('medium'));
  assert.deepEqual(drawnWith('medium'), { post: true });
  assert.deepEqual(drawnWith('low'), { post: false });
  // (a browser without post-processing's targets: every level onto the screen, and no shader differs between them)
  for (const q of ['low', 'medium', 'high']) assert.deepEqual(drawnWith(q, { post: false }), { post: false });
});

test('a change of level is made once its shaders are ready, and drawn as it was until then', async () => {
  const log = [];
  let ready;
  const sw = new LevelSwitch((q) => { log.push(`warm ${q}`); return new Promise((r) => { ready = r; }); }, () => log.push('apply'));
  let level = 'medium';
  const p = sw.change('low', 'medium', () => { level = 'low'; });
  await Promise.resolve(); await Promise.resolve();
  assert.deepEqual(log, ['warm low']);
  assert.equal(level, 'medium', 'not changed while its shaders compile');
  assert.equal(sw.to, 'low', 'what joins the scene meanwhile is compiled for it');
  ready();
  assert.equal(await p, true);
  assert.equal(level, 'low');
  assert.deepEqual(log, ['warm low', 'apply']);
  assert.equal(sw.to, null);
});

test('a change to the level already drawn is made at once; a failed compile still makes the change', async () => {
  const log = [];
  const sw = new LevelSwitch((q) => { log.push(`warm ${q}`); return Promise.reject(new Error('lost')); }, () => log.push('apply'));
  let set = 0;
  assert.equal(await sw.change('high', 'high', () => set++), true);
  assert.deepEqual(log, ['apply']);
  assert.equal(set, 1);
  assert.equal(await sw.change('low', 'high', () => set++), true);
  assert.deepEqual(log, ['apply', 'warm low', 'apply']);
  assert.equal(set, 2);
});

test('the last change asked for is the one made: one still compiling when another is asked is dropped', async () => {
  const log = [], waits = [];
  const sw = new LevelSwitch((q) => new Promise((r) => { waits.push(r); }), () => log.push('apply'));
  const made = [];
  const a = sw.change('low', 'medium', () => made.push('low'));       // (the game's own step down...)
  await Promise.resolve(); await Promise.resolve();
  const b = sw.change('high', 'medium', () => made.push('high'));     // (...and the player picks high meanwhile)
  await Promise.resolve(); await Promise.resolve();
  assert.equal(sw.to, 'high');
  waits[0]();
  assert.equal(await a, false);
  assert.deepEqual(made, []);
  assert.equal(sw.to, 'high', 'the later change still waits');
  waits[1]();
  assert.equal(await b, true);
  assert.deepEqual(made, ['high']);
  assert.deepEqual(log, ['apply']);
  // (and a pick of the level drawn all along drops the one compiling)
  const c = sw.change('low', 'high', () => made.push('low'));
  await Promise.resolve(); await Promise.resolve();
  assert.equal(await sw.change('high', 'high', () => made.push('high again')), true);
  waits[2]();
  assert.equal(await c, false);
  assert.deepEqual(made, ['high', 'high again']);
  assert.equal(sw.to, null);
});

const ang = (maker, name) => `ANGLE (${maker}, ${name} Direct3D11 vs_5_0 ps_5_0, D3D11)`;

test('the graphics card by its own name, out of all the browser calls it', () => {
  assert.equal(cardName('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x00002504) Direct3D11 vs_5_0 ps_5_0, D3D11)'), 'NVIDIA GeForce RTX 3060');
  assert.equal(cardName('ANGLE (Intel, Intel(R) UHD Graphics 620 (0x00005917) Direct3D11 vs_5_0 ps_5_0, D3D11)'), 'Intel UHD Graphics 620');
  assert.equal(cardName('ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)'), 'Apple M2');
  assert.equal(cardName('Adreno (TM) 740'), 'Adreno 740');
  assert.equal(cardName(''), '');
});

test('ultra: above high, what a card made for games goes up to until the player picks', () => {
  assert.deepEqual(LEVELS, ['low', 'medium', 'high', 'ultra', 'max']);
  assert.ok(atLeast('ultra', 'high') && atLeast('high', 'high') && !atLeast('medium', 'high'));
  for (const n of ['NVIDIA GeForce RTX 3060', 'NVIDIA GeForce RTX 4070 Laptop GPU', 'NVIDIA GeForce RTX 5080']) assert.ok(strongCard(ang('NVIDIA', n)), n);
  for (const n of ['AMD Radeon RX 6800 XT', 'AMD Radeon RX 7900 XTX', 'AMD Radeon RX 9070']) assert.ok(strongCard(ang('AMD', n)), n);
  for (const n of ['NVIDIA GeForce GTX 1650', 'NVIDIA GeForce RTX 3050', 'NVIDIA GeForce RTX 2060', 'AMD Radeon RX 580', 'AMD Radeon RX 6600', 'AMD Radeon(TM) Graphics', 'Intel(R) UHD Graphics 620', '']) assert.ok(!strongCard(ang('x', n)), n);
  assert.equal(ownLevel(ang('NVIDIA', 'NVIDIA GeForce RTX 4070')), 'max');
  // (any card made for games may go up to it, from 'high', once it is seen to have the room; graphics in the processor may not)
  assert.equal(ownLevel(ang('NVIDIA', 'NVIDIA GeForce GTX 1650')), 'ultra'); assert.equal(startLevel({ quality: 'ultra' }, ang('NVIDIA', 'NVIDIA GeForce GTX 1650')), 'high');
  assert.equal(startLevel({ quality: 'ultra' }, ang('NVIDIA', 'NVIDIA GeForce RTX 4070')), null, 'a strong one starts there');
  assert.equal(ownLevel(ang('Intel', 'Intel(R) UHD Graphics 620')), 'high'); assert.equal(ownLevel(''), 'high');
  assert.equal(ownLevel('Apple M2 Max', true), 'high', 'a tablet');
  // a strong card starts there; one that settled lower last time starts where it settled
  const rtx = ang('NVIDIA', 'NVIDIA GeForce RTX 4070');
  assert.equal(startLevel({ quality: 'ultra', autoStart: '' }, rtx), null);
  assert.equal(startLevel({ quality: 'ultra', autoStart: 'high' }, rtx), 'high');
  assert.equal(startLevel({ quality: 'ultra', autoQuality: false }, 'llvmpipe'), null, 'the player picked it');
});

test('maximum: gone up to from ultra by a strong card that has the room, never started at before it has held', () => {
  const rtx = ang('NVIDIA', 'NVIDIA GeForce RTX 4080 Laptop GPU'), s = { quality: ownLevel(rtx) };
  assert.equal(s.quality, 'max'); assert.ok(atLeast('max', 'ultra') && !atLeast('ultra', 'max'));
  assert.equal(startLevel(s, rtx), 'ultra', 'the first time');
  // (an installed game that has held 'ultra', which was all there was)
  assert.equal(startLevel({ quality: 'max', autoStart: '' }, rtx), 'ultra');
  rememberLevel(s, 'max'); assert.equal(startLevel(s, rtx), null, 'it held: started at from then on');
  rememberLevel(s, 'ultra', true); assert.equal(startLevel(s, rtx), 'ultra');
  assert.equal(startLevel({ quality: 'max', autoQuality: false }, 'llvmpipe'), null, 'the player picked it');
  assert.equal(afterReset('max', 1000, 2000), 'ultra');
  // about twice the work of 'ultra': only where that leaves the frame time to spare, reckoned without the finer picture 'ultra' was given
  assert.ok(roomForMax(6, 1000 / 60)); assert.ok(!roomForMax(9, 1000 / 60)); assert.ok(roomForMax(9, 1000 / 60, 1)); assert.ok(roomForMax(null, 1000 / 60));
  assert.equal(levelName('max'), 'Maximum'); assert.equal(levelName('ultra'), 'ultra');
});

test('every table of the graphics levels knows maximum, and gives it no less than ultra', () => {
  const dir = new URL('../src/', import.meta.url), seen = [];
  for (const f of ['render/Grass.js', 'render/Undergrowth.js', 'render/Stones.js', 'render/Roots.js', 'render/People.js', 'render/WildLife.js', 'render/WildView.js', 'render/Yard.js', 'render/Reflect.js', 'core/Highways.js', 'core/Game.js']) {
    for (const [, body] of readFileSync(new URL(f, dir), 'utf8').matchAll(/\{([^{}]*\bultra: [^{}]*)\}/g)) { const T = Function(`return {${body}}`)(), a = [T.max].flat(), b = [T.ultra].flat(); assert.ok(T.max !== undefined && b.every((v, i) => a[i] >= v), `${f}: ${body}`); seen.push(f); }
  }
  assert.ok(new Set(seen).size >= 11, `tables found in ${new Set(seen).size} files`);
});

test('which card draws the game, and what to do when it is not the PC\'s best', () => {
  const N = { vendor: 0x10de }, A = { vendor: 0x1002 }, I = { vendor: 0x8086 };
  const uhd = ang('Intel', 'Intel(R) UHD Graphics 620');
  const sw = cardAdvice('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)');
  assert.equal(sw.name, 'SwiftShader Device (Subzero)', 'its brackets closed');
  assert.equal(cardName('ANGLE (NVIDIA, Vulkan 1.3.277 (NVIDIA GeForce RTX 3060 (0x00002504)), NVIDIA-551.86)'), 'NVIDIA GeForce RTX 3060');
  assert.equal(sw.kind, 'software');
  assert.match(sw.advice, /driver/);
  // the faster card on the job: nothing to say
  assert.deepEqual([cardAdvice(ang('NVIDIA', 'NVIDIA GeForce RTX 3060'), [I, N])].map((c) => [c.kind, c.advice]), [['card', '']]);
  // built-in graphics with a card beside them: say so; alone (or in a browser, which can't tell): nothing to change
  assert.match(cardAdvice(uhd, [I, N]).advice, /an NVIDIA graphics card/);
  assert.match(cardAdvice(uhd, [I, A]).advice, /an AMD graphics card/);
  assert.match(cardAdvice(ang('AMD', 'AMD Radeon(TM) Graphics'), [A, N]).advice, /an NVIDIA graphics card/);
  assert.equal(cardAdvice(ang('AMD', 'AMD Radeon(TM) Graphics'), [A]).advice, '');
  assert.equal(cardAdvice(uhd, [I]).advice, '');
  assert.equal(cardAdvice(uhd).advice, '');
  assert.equal(cardAdvice(ang('Intel', 'Intel(R) Arc(TM) A750 Graphics')).kind, 'card');
});

test('a slow spell counts against the graphics only where they are what is slow', () => {
  // the card has far more in it: the processor was busy (a map put together, another program). Lower graphics would do nothing
  assert.equal(verdict({ fps: 38, gpu: 4, draw: 3 }), 'well');
  // the card, or the handing over of the frame, takes too long
  assert.equal(verdict({ fps: 38, gpu: 22, draw: 3 }), 'slow'); assert.equal(verdict({ fps: 38, gpu: 6, draw: 12 }), 'slow');
  // not told the card's time: as it was, but not while maps come in
  assert.equal(verdict({ fps: 38 }), 'slow'); assert.equal(verdict({ fps: 38, coming: true }), 'well'); assert.equal(verdict({ fps: 60 }), 'fast');
  // it holds: up only with room to spare
  assert.equal(verdict({ fps: 60, gpu: 5 }), 'fast'); assert.equal(verdict({ fps: 60, gpu: 13 }), 'well'); assert.equal(verdict({ fps: 55, gpu: 5 }), 'well');
});

test('a screen that shows 48 a second is not a slow machine; one that shows 144 is not asked for more than 60', () => {
  assert.equal(verdict({ fps: 48, hz: 48, gpu: 5 }), 'fast'); assert.equal(verdict({ fps: 48, hz: 48 }), 'fast'); assert.equal(verdict({ fps: 48, hz: 60 }), 'slow'); assert.equal(verdict({ fps: 90, hz: 144, gpu: 9 }), 'fast');
});

test('finer than the screen, a step at a time, as far as a card can use: never coarser than the first, nor past the most', () => {
  const at = (dpr, w, h) => [0, 1, 2, 3, 4].map((n) => +finer(dpr, n, w, h).toFixed(2));
  assert.deepEqual(at(1, 1920, 1080), [1.25, 1.5, 1.8, 2, 2]);                      // (a full HD screen: up to four pixels for one)
  assert.deepEqual(at(1, 3840, 2160), [1.25, 1.25, 1.25, 1.25, 1.25]);             // (a 4K one, already past what is worth it)
  assert.deepEqual(at(1.5, 1707, 960).slice(0, 2), [1.5, 1.8]); const big = at(3, 1280, 720); assert.equal(big[0], 2); assert.ok(big.at(-1) <= 3 && big.at(-1) > 2);
});

test('after the graphics card was reset the game starts a level lower, for ten minutes', () => {
  const t = 1e12;
  assert.equal(afterReset('ultra', t - 5000, t), 'high');
  assert.equal(afterReset('medium', t - 5000, t), 'low');
  assert.equal(afterReset('low', t - 5000, t), null, 'nothing lower');
  assert.equal(afterReset('high', 0, t), null, 'never reset');
  assert.equal(afterReset('high', t - 700e3, t), null, 'long ago');
});

test('Low graphics on a card too slow for them: a coarser picture, a step at a time, and back once there is room', () => {
  const p = {}, look = (n, o) => coarseStep(p, { n, most: 3, says: 'slow', gpu: 30, fps: 33, clock: 0, ...o });
  assert.equal(look(0), 0, 'one slow spell may be anything'); assert.equal(look(0), 1); assert.equal(look(1), 1); assert.equal(look(1), 2);
  // (at 45 a second it is coarse enough: no further)
  for (let i = 0; i < 5; i++) assert.equal(look(2, { fps: 45, gpu: 21 }), 2);
  // the processor slow, not the card: fewer pixels would do nothing
  for (let i = 0; i < 5; i++) assert.equal(look(1, { gpu: 5, draw: 14 }), 1);
  for (let i = 0; i < 5; i++) assert.equal(look(1, { gpu: null, draw: 14 }), 1);
  // as far as it goes
  for (let i = 0; i < 5; i++) assert.equal(look(3), 3);
  // room again: finer after a while, and if that doesn't hold, coarser for good
  const fast = { says: 'fast', gpu: 5, fps: 60, clock: 100 }; for (let i = 0; i < 3; i++) assert.equal(look(2, fast), 2); assert.equal(look(2, fast), 1);
  assert.equal(look(1, { clock: 108 }), 1); assert.equal(look(1, { clock: 112 }), 2);
  for (let i = 0; i < 9; i++) assert.equal(look(2, { ...fast, clock: 200 + i }), 2);
});
