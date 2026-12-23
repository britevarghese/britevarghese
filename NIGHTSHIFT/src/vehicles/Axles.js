// Where each vehicle's wheels are: its own model's (the manifest's list: tools/carimport/wheels.mjs), in the order the
// physics, the drawing and the traffic all keep them. Known once the models' manifest is loaded.
export const WHEEL_IDS = ['FL', 'FR', 'RL', 'RR', 'F', 'R', 'F2L', 'F2R', 'R2L', 'R2R', 'R3L', 'R3R'];

let cars = null, keyOf = null;
const known = new Map();
export function setWheels(manifest, key) { cars = manifest?.cars || null; keyOf = key; known.clear(); }

// { hubs: [{ id, f (ahead of the middle, m), l (to its left), r }], zf, zr (its front axles' middle, its rear ones'), h
// (half its track) } or null for a model without its own wheels
export function axlesOf(id) {
  if (!cars) return null;
  let a = known.get(id);
  if (a === undefined) {
    const list = cars[keyOf?.(id) ?? id]?.wheels, hubs = [];
    if (list?.length >= 2) for (const q of WHEEL_IDS) { const w = list.find((e) => e.id === q); if (w) hubs.push({ id: q, f: w.z, l: q.length > 1 ? w.x : 0, r: w.r }); }
    const mean = (c) => { const L = hubs.filter((h) => (h.id[0] === 'F') === c); return L.reduce((s, h) => s + h.f, 0) / (L.length || 1); };
    a = hubs.length >= 2 && hubs.some((h) => h.id[0] === 'F') && hubs.some((h) => h.id[0] === 'R') ? { hubs, zf: mean(true), zr: mean(false), h: Math.max(...hubs.map((h) => Math.abs(h.l))) } : null;
    known.set(id, a);
  }
  return a;
}
