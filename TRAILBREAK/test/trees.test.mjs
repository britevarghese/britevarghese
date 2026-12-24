// The trees (render/Vegetation.js TREE_SETS; public/assets/trees): every map has its own, each file whole and light enough to
// draw thousands of, every leaf knowing how deep in the crown it hangs, and each credited.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { WORLD_DEFS } from '../src/world/maps/world.js';

const D = new URL('../public/assets/trees/', import.meta.url), src = fs.readFileSync(new URL('../src/render/Vegetation.js', import.meta.url), 'utf8');
// (the sets alone: the rest of that file needs a browser)
const i = src.indexOf('const WIDE = {'), sets = new Function(`${src.slice(i, src.indexOf('\n};', src.indexOf('export const TREE_SETS')) + 3).replace('export ', '')} return TREE_SETS;`)();
const kinds = [...new Set(Object.values(sets).flatMap((s) => s.kinds))];

test('each map grows a set there is, and each of its trees is one of them', () => {
  for (const W of Object.values(WORLD_DEFS)) for (const r of W.regions || []) if (r.map?.trees) assert.ok(sets[r.map.trees], `${r.id}: ${r.map.trees}`);
  for (const [name, s] of Object.entries(sets)) for (let t = 0; t < 6; t++) for (const h of [2, 9, 18, 34]) for (let r = 0; r < 1; r += 0.05) { const k = s.kindOf(t, h, r); assert.ok(Number.isInteger(k) && k >= 0, `${name} ${t}`); if (t < 4) assert.ok(k < s.kinds.length || name === 'canyon' || name === 'dunes', `${name}: type ${t} is kind ${k}`); }
});

test('every kind is whole: a metre tall on its foot, nothing out of place, few enough triangles, its pictures there and credited', () => {
  const credits = fs.readFileSync(new URL('CREDITS.md', D), 'utf8');
  for (const k of kinds) {
    const j = JSON.parse(fs.readFileSync(new URL(`${k}.json`, D))), b = fs.readFileSync(new URL(`${k}.bin`, D)), at = (o, n, T) => new T(b.buffer.slice(b.byteOffset + o, b.byteOffset + o + n * T.BYTES_PER_ELEMENT)); let top = 0, foot = 1, tris = 0;
    for (const g of j.groups) {
      const P = at(g.position, g.vertices * 3, Float32Array), I = at(g.index, g.indices, Uint16Array); tris += g.indices / 3;
      for (let v = 0; v < P.length; v += 3) { assert.ok(Math.abs(P[v]) < 1.3 && Math.abs(P[v + 2]) < 1.3 && P[v + 1] > (k.startsWith('snow') ? -0.25 : -0.05) && P[v + 1] < 1.02, `${k}: a corner at ${P[v]}, ${P[v + 1]}, ${P[v + 2]}`); top = Math.max(top, P[v + 1]); foot = Math.min(foot, P[v + 1]); }
      for (const q of I) assert.ok(q < g.vertices, `${k}: corner ${q} of ${g.vertices}`);
      if (g.ao !== undefined) { const a = at(g.ao, g.vertices, Uint8Array); let lo = 255, hi = 0; for (const x of a) { lo = Math.min(lo, x); hi = Math.max(hi, x); } assert.ok(lo > 60, `${k}: black inside, ${lo}`); if (g.kind === 'leaf') assert.ok(hi - lo > 40, `${k}: as light within as without`); }
      for (const f of [g.map, g.normalMap]) if (f) assert.ok(fs.statSync(new URL(f, D)).size > 200, f);
    }
    assert.ok(top > 0.97 && foot < 0.05, `${k}: from ${foot} to ${top}`); if (k !== 'thor') assert.ok(tris < 12500, `${k}: ${tris} triangles`); assert.ok(new RegExp(`\\b${k}\\b`).test(credits), `${k}: a credit`);
  }
});

test('nothing there that no tree is made of', () => {
  const used = new Set(['CREDITS.md']); for (const k of kinds) { used.add(`${k}.json`); used.add(`${k}.bin`); for (const g of JSON.parse(fs.readFileSync(new URL(`${k}.json`, D))).groups) { used.add(g.map); used.add(g.normalMap); } }
  assert.deepEqual(fs.readdirSync(D).filter((f) => !used.has(f)), []);
});
