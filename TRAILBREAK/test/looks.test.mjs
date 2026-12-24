// Everyone about the camps is somebody (game/Looks.js): the same to all of us, unlike anyone near, as people of that country
// and that work are; and their faces do what they say and feel (render/Expression.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { MODELS, someone, genes, isLook, modelOf, countryOf, dice } from '../src/game/Looks.js';
import { DRIVER_IDS } from '../src/game/Drivers.js';
import { Expression, mouthAt, TALK } from '../src/render/Expression.js';

const JOBS = ['ranger', 'mechanic', 'sawyer', 'seller', 'picker', 'traveller', 'villager'], MAPS = ['kerala', 'mudwater', 'maw', 'glasslake', 'sandsea'];
const all = MAPS.flatMap((m) => JOBS.flatMap((j) => Array.from({ length: 20 }, (_, i) => ({ m, j, ...someone(m, j, null, dice(`${m}${j}${i}`)()) }))));

test('every model is there, as its version says, with a face that can speak, what is known of it, and its credit', () => {
  const credits = fs.readFileSync(new URL('../public/assets/driver/CREDITS.md', import.meta.url), 'utf8');
  assert.ok(Object.keys(MODELS).length >= 30);
  for (const [id, M] of Object.entries(MODELS)) {
    assert.ok(!DRIVER_IDS.includes(id), `${id}: one of the drivers`);
    const [file, v] = M.file.split('?v='), buf = fs.readFileSync(new URL(`../public/assets/driver/${file}`, import.meta.url)), j = JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString('utf8'));
    assert.equal(createHash('sha1').update(buf).digest('hex').slice(0, 10), v, `${id}: its version`); assert.ok(buf.length < 2e6, `${id}: ${buf.length}`);
    const about = j.nodes.find((n) => n.extras?.about)?.extras.about; assert.ok(about, `${id}: nothing known of it`);
    for (const k of ['skin', 'hand', 'up', 'down', 'mouth', 'brows']) assert.ok(about[k].length >= 3 && about[k].every(Number.isFinite), `${id}: ${k}`);
    assert.equal(about.woman, !!M.woman, id); assert.ok(about.mouth[2] > 0.03 && about.mouth[2] < 0.09 && about.brows[0] < 0.2, `${id}: where the mouth and the brows are`);
    assert.ok(j.meshes.some((m) => ['blink', 'aa', 'ee', 'oo', 'pp', 'smile', 'sad', 'up', 'squint'].every((n, i) => m.extras?.targetNames?.[i] === n)), `${id}: a face`);
    assert.ok(credits.includes(`\`${file}\``), `${id}: a credit`);
  }
});

test('the same person from the same place, one of the models of that country, named as people there are', () => {
  for (const { m, j, look, called } of all) { assert.ok(isLook(look), look); assert.ok(MODELS[modelOf(look)]); assert.equal(genes(look).country, countryOf(m)); assert.match(called, /^[A-Z][a-z]+$/); assert.deepEqual(genes(look), genes(look)); }
  assert.deepEqual(someone('kerala', 'villager', null, 0.37), someone('kerala', 'villager', null, 0.37));
  const names = (m) => new Set(all.filter((p) => p.m === m).map((p) => p.called)); assert.equal([...names('kerala')].filter((n) => names('glasslake').has(n)).length, 0);
  for (const w of ['', 'tomas', 'kurta', 'kurta-', 'nobody-iv12', 'kurta-xx1', 'constructor-iv1', '__proto__-iv1', 7, null]) assert.ok(!isLook(w), String(w));
});

test('not the model of anyone near, nor the name of anyone there, while there are others', () => {
  const not = new Set(), names = new Set(), r = dice('a camp');
  for (let i = 0; i < 9; i++) { const p = someone('mudwater', 'villager', null, r(), not, names); assert.ok(!not.has(modelOf(p.look)), p.look); assert.ok(!names.has(p.called), p.called); not.add(modelOf(p.look)); names.add(p.called); }
});

test('no two alike, even of one model; and each of them like a person', () => {
  const two = [...Array(200)].map((_, i) => genes(`trader-nv${(i * 977 + 5).toString(36)}`)), key = (g) => JSON.stringify([g.face, g.skin.toFixed(2), g.tall.toFixed(2)]);
  assert.equal(new Set(two.map(key)).size, 200); assert.ok(new Set(two.map((g) => `${g.up}${g.down}${g.hair}${g.wears.head}`)).size > 120);
  for (const { look } of all) {
    const g = genes(look); assert.ok(g.tall > 0.88 && g.tall < 1.12, `${look}: ${g.tall}`); assert.ok(g.girth > -0.1 && g.girth < 0.55, look); assert.ok(g.skin >= 0 && g.skin <= 1 && g.age >= 0 && g.age <= 1 && g.grey >= 0 && g.grey <= 1, look);
    if (g.woman) assert.equal(g.beard.full + g.beard.tash, 0, look);
    for (const k of Object.keys(g.face)) assert.ok(Math.abs(g.face[k]) <= 1.6, look); for (const k of Object.keys(g.gait)) assert.ok(Number.isFinite(g.gait[k]), look); assert.ok(g.gait.pace > 0.45 && g.gait.pace < 1.5 && g.gait.stride > 0.6, look);
    if (g.age < 0.3) assert.ok(g.grey < 0.1, `${look}: grey so young`);
  }
  // (dressed for the weather)
  const covered = (m) => all.filter((p) => p.m === m).filter(({ look }) => { const w = genes(look).wears; return w.head || w.scarf || MODELS[modelOf(look)].hat; }).length / all.filter((p) => p.m === m).length;
  assert.ok(covered('glasslake') > 0.8 && covered('glasslake') > covered('mudwater') + 0.2, `${covered('glasslake')} in the snow, ${covered('mudwater')} in the woods`);
});

test('the lips go with the words: shut for m, b and p, open for a, still once it is said', () => {
  const out = [0, 0, 0, 0], at = (text, i) => { assert.ok(mouthAt(text, i / TALK + 1e-6, out)); return out; };
  assert.ok(at('mama', 0)[3] > 0.95 && at('mama', 1)[0] > 0.7 && at('mama', 1)[3] < 0.05); assert.ok(at('oh', 0)[2] > 0.6); assert.ok(at('see', 1)[1] > 0.5);
  assert.equal(mouthAt('mama', 10, out), false); assert.deepEqual(out, [0, 0, 0, 0]);
});

test('a face shows what they are at, speaks and comes to rest, never further than a face goes', () => {
  const names = ['blink', 'aa', 'ee', 'oo', 'pp', 'smile', 'sad', 'up', 'squint'], mesh = () => ({ morphTargetInfluences: names.map(() => 0), morphTargetDictionary: Object.fromEntries(names.map((n, i) => [n, i])) });
  const run = (o, s, each) => { const m = mesh(), F = new Expression([m], { lids: 0.1, mood: 0, seed: 0.3 }); for (let t = 0; t < s; t += 1 / 30) { F.update(1 / 30, typeof o === 'function' ? o(t) : { at: t, ...o }); for (const w of m.morphTargetInfluences) assert.ok(w > -0.35 && w < 2, `${w}`); each?.(m.morphTargetInfluences, t); } return Object.fromEntries(names.map((n, i) => [n, m.morphTargetInfluences[i]])); };
  assert.ok(run({ act: 'laugh' }, 1.5).smile > 0.8); assert.ok(run({ act: 'shrug' }, 1.5).sad > 0.3); assert.ok(run({ fright: 1 }, 1).up > 0.8); assert.ok(run({ sun: 1 }, 2).squint > 0.3); assert.ok(run({ lid: 1 }, 0.3).blink > 0.7);
  let open = 0, shut = 0; run({ line: 'Bamboo is on the map by the mud, mind' }, 2.4, (w) => { if (w[1] > 0.25) open++; if (w[4] > 0.4) shut++; }); assert.ok(open > 6 && shut > 4, `open ${open}, shut ${shut}`);
  const still = run((t) => ({ line: t < 1 ? 'Go up the bank' : null }), 4); assert.ok(still.aa < 0.05 && still.pp < 0.05);
  // (one with the blink alone: nothing else asked of it)
  const one = { morphTargetInfluences: [0] }; new Expression([one], { lids: 0 }).update(0.1, { act: 'laugh', at: 1, lid: 1 }); assert.equal(one.morphTargetInfluences.length, 1);
});
