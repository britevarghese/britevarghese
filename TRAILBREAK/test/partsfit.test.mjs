// The garage's parts on every body: on it, not over it nor in it, and only where they suit it (render/TruckModel.js
// buildParts on the places measured by tools/partmounts.cjs, render/partMounts.js; the choices, physics/Upgrades.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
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

const { buildParts, PartList } = await import('../src/render/TruckModel.js');
const { PART_MOUNTS } = await import('../src/render/partMounts.js');
const { MOUNTS } = await import('../src/render/plateMounts.js');
const { TRUCK_IDS, truckBase, truckSpec } = await import('../src/physics/trucks.js');
const { CATEGORIES, ENGINES, presetsFor, presetBuild, presetText, normalizeBuild, stockBuild, optionsFor, optionAllowed } = await import('../src/physics/Upgrades.js');

const layout = (id) => { const f = new URL(`../public/assets/trucks/${id}.json`, import.meta.url); return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null; };
const M = new Proxy({}, { get: (t, k) => (t[k] ||= { name: k }) }), LENS = { name: 'lens' };
/** The parts of a build on a body, each piece's box: { mat, x0, x1, y0, y1, z0, z1 }. */
function pieces(id, build) {
  const L = layout(id), base = truckBase(id), spec = truckSpec(id, normalizeBuild(base, { ...stockBuild(base), ...build })), P = new PartList();
  const x = { ownChassis: !!L.ownChassis, bumperF: L.bumperF, bumperR: L.bumperR, frame: L.frame, half: L.half, roofY: L.roofY ?? L.bbox[1][1], bedZ: L.bedZ, ownSnorkel: !!L.ownSnorkel,
    roofMap: L.roofMap || null, bedRail: L.bedRail || null, roofZ: L.roofZ || [L.bbox[0][2] + 0.3, L.axleZ[0] - 1] };
  buildParts(P, M, spec, x, base, LENS);
  const out = [];
  for (const [mat, list] of P.byMat) for (const g of list) { g.computeBoundingBox(); const { min, max } = g.boundingBox; out.push({ mat: mat.name, x0: min.x, x1: max.x, y0: min.y, y1: max.y, z0: min.z, z1: max.z }); }
  return { out, x, spec, base, L };
}
const MODELS = TRUCK_IDS.filter((id) => layout(id)), TRUCKS = MODELS.filter((id) => !truckBase(id).road), electric = (id) => !!ENGINES[id]?.[0]?.electric;
/** What a build adds to a body over another. */
const added = (id, build, less = {}) => { const a = pieces(id, build), b = pieces(id, less).out.map((p) => JSON.stringify(p)); a.out = a.out.filter((p) => { const i = b.indexOf(JSON.stringify(p)); if (i < 0) return true; b.splice(i, 1); return false; }); return a; };

test('every truck body has its places measured', () => {
  for (const id of TRUCKS) {
    const m = PART_MOUNTS[id]; assert.ok(m, `${id} is measured`);
    if (!electric(id) && !layout(id).ownSnorkel) assert.ok(m.snorkel, `${id}: where its snorkel goes`);
    assert.ok(m.brow, `${id}: its roof's front edge`);
    if (truckBase(id).look?.bed && id !== 'mule') assert.ok(m.bed, `${id}: its bed's rails or cover`);
  }
});

test('a rack stands on what is under it: on the roof, over a bed at hand height, along a sloping cover', () => {
  for (const id of MODELS) {
    if (!optionAllowed(truckBase(id), 'rack', 1)) continue;
    const { out, x, base } = added(id, { rack: 1 }), bed = !!base.look?.bed, floor = Math.min(...out.map((p) => p.y0)), top = Math.max(...out.map((p) => p.y1));
    assert.ok(out.length > 8, `${id} has a rack`);
    if (bed) {
      const at = PART_MOUNTS[id].bed, high = Math.max(...at.map((p) => p[1])), low = Math.min(...at.map((p) => p[1]));
      assert.ok(floor > low - 0.05 && floor < low + 0.1, `${id}: its legs stand on the rails (${floor.toFixed(2)} over ${low})`);
      assert.ok(top < Math.max(x.roofY + 0.16, high + 0.26), `${id}: no higher than the cab (${top.toFixed(2)}, roof ${x.roofY})`);
    } else {
      assert.ok(floor > x.roofY - 0.2 && floor < x.roofY + 0.03, `${id}: its feet on the roof (${floor.toFixed(2)}, roof ${x.roofY})`);
      assert.ok(top < x.roofY + (base.road ? 0.16 : 0.24), `${id}: low on the roof (${top.toFixed(2)}, roof ${x.roofY})`);
    }
    assert.ok(out.every((p) => p.x0 > -x.half - 0.02 && p.x1 < x.half + 0.02), `${id}: no wider than the car`);
  }
  // the Cybertruck's lies along its deck, which falls to the tail: each end as far over it as the other
  const { out } = added('cybertruck', { rack: 1 }), at = PART_MOUNTS.cybertruck.bed, bars = out.filter((p) => p.x1 - p.x0 > 1 && p.y1 - p.y0 < 0.06).sort((a, b) => a.z0 - b.z0), over = (p) => { const z = (p.z0 + p.z1) / 2, i = Math.max(1, at.findIndex((q) => q[0] >= z)); const [a, b] = [at[i - 1], at[i]]; return p.y0 - (a[1] + (b[1] - a[1]) * (z - a[0]) / (b[0] - a[0])); };
  assert.ok(bars.length > 3); for (const p of bars) assert.ok(over(p) > 0.03 && over(p) < 0.24, `a bar ${over(p).toFixed(2)} over the deck`);
});

test('the light bar sits on the roof\'s front edge, ahead of the rack; the snorkel on the wing and up the pillar', () => {
  for (const id of TRUCKS) {
    const m = PART_MOUNTS[id], top = Math.max(...m.brow.y);
    if (optionAllowed(truckBase(id), 'lights', 1)) {
      const { out } = added(id, { lights: 1 }, { lights: 0 }), low = Math.min(...out.map((p) => p.y0)), high = Math.max(...out.map((p) => p.y1));
      assert.ok(low > Math.min(...m.brow.y) - 0.05 && low < top + 0.02, `${id}: its feet on the roof (${low.toFixed(2)}, ${top})`);
      assert.ok(high < top + 0.24, `${id}: low (${(high - top).toFixed(2)} over the roof)`);
      assert.ok(out.every((p) => Math.abs((p.z0 + p.z1) / 2 - m.brow.z) < 0.1), `${id}: over the windscreen`);
      if (!truckBase(id).look?.bed && optionAllowed(truckBase(id), 'rack', 1)) { const r = added(id, { rack: 1, lights: 1 }, { rack: 0, lights: 1 }); assert.ok(Math.max(...r.out.map((p) => p.z1)) < Math.min(...out.map((p) => p.z0)) + 0.02, `${id}: the rack stops behind the lights`); }
    }
    if (electric(id)) { assert.ok(!optionAllowed(truckBase(id), 'intake', 1), `${id} breathes no air: no snorkel`); continue; }
    if (layout(id).ownSnorkel) { assert.equal(added(id, { intake: 1 }, { intake: 0 }).out.length, 0, `${id} has its own`); continue; }
    const { out, spec } = added(id, { intake: 1 }, { intake: 0 }), s = Math.sign(spec.intake[0]);
    assert.ok(out.length > 6 && out.every((p) => s * (p.x0 + p.x1) > 0), `${id}: all on one side`);
    const f = m.snorkel, head = Math.max(...out.map((p) => p.y1)); assert.ok(head > f.top[1] + 0.1 && head < f.top[1] + 0.3, `${id}: its head just over the roof's corner`);
    // (from the wing to the head no piece of it hangs off the body by more than its own thickness)
    const line = [f.wing[0], f.wing[1], f.foot, f.top], off = (p) => { const y = (p.y0 + p.y1) / 2, z = (p.z0 + p.z1) / 2, X = Math.abs(p.x0 + p.x1) / 2; let best = 9; for (let i = 1; i < line.length; i++) for (let t = 0; t <= 1; t += 0.05) { const q = line[i].map((v, k) => line[i - 1][k] + (v - line[i - 1][k]) * t); best = Math.min(best, Math.hypot(X - Math.abs(q[0]), Math.max(0, Math.abs(y - q[1]) - 0.2), z - q[2])); } return best; };
    for (const p of out) assert.ok(off(p) < 0.17, `${id}: a piece ${off(p).toFixed(2)} m off the wing and pillar`);
  }
});

test('the winch\'s fairlead is in the bumper, clear of the number plate', () => {
  for (const id of TRUCKS) {
    const [, y, z] = truckBase(id).winch.fairlead, L = layout(id), p = MOUNTS[id].front;
    assert.ok(z < L.bbox[1][2] + 0.02 && z > L.bbox[1][2] - 0.4, `${id}: at its front end (${z}, ${L.bbox[1][2]})`);
    // (a plate is 11 to 12 cm tall; the hook hangs 5 cm under the fairlead's middle)
    if (Math.abs(p[0]) < 0.4) assert.ok(Math.abs(p[1] - y) > 0.1, `${id}: the plate at ${p[1]}, the fairlead at ${y}`);
  }
});

test('only what suits the car: no load of cans on a sports car, no rack on a jeep without a roof, nothing said that is not there', () => {
  const rack = CATEGORIES.find((c) => c.id === 'rack');
  for (const id of TRUCK_IDS) {
    const base = truckBase(id);
    if (base.road) { assert.ok(!optionAllowed(base, 'rack', 2), `${id} carries no cans`); assert.match(optionsFor(rack, id)[1].name, /basket/i); }
    if (electric(id) && !base.road) assert.doesNotMatch(optionsFor(rack, id)[2].desc, /fuel/i, `${id} burns none`);
    for (const p of presetsFor(base)) {
      const b = presetBuild(base, p.id), t = presetText(base, p);
      assert.ok(t.length > 10, `${id} ${p.id}`);
      if (b.intake !== 1) assert.doesNotMatch(t, /snorkel/i, `${id} ${p.id}: ${t}`);
      if (!b.rack) assert.doesNotMatch(t, /\brack\b/i, `${id} ${p.id}: ${t}`);
      if (!b.winch) assert.doesNotMatch(t, /winch/i, `${id} ${p.id}: ${t}`);
      if (electric(id)) assert.doesNotMatch(t, /\bfuel\b/i, `${id} ${p.id}: ${t}`);
    }
  }
  assert.ok(!optionAllowed(truckBase('mule'), 'rack', 1), 'the Willys has no roof');
  assert.equal(added('cybertruck', { engine: 1 }, {}).out.filter((p) => p.mat === 'chrome').length, 0, 'no exhaust on an electric truck');
});
