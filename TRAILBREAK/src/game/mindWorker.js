// The people's mind (game/Mind.js), or the animals' (game/wild/WildMind.js: { load, wild: true }), in a thread of its own: { id, moment, options } in, { id, thought } out. However long a
// thought takes, no frame waits for it.
import { Mind } from './Mind.js';
import { WildMind } from './wild/WildMind.js';

let mind = null;
self.onmessage = async ({ data: m }) => {
  if (m.load) {
    try { const r = await fetch(m.load); if (!r.ok) throw new Error(`${r.status}`); mind = new (m.wild ? WildMind : Mind)(await r.arrayBuffer()); self.postMessage({ ready: true }); } catch (e) { self.postMessage({ ready: false, why: String(e?.message || e) }); }
    return;
  }
  let thought = null; const t = performance.now();
  try { thought = (mind?.consider ? mind.consider(m.moment, m.options) : mind?.think(m.moment, m.options)) || null; } catch (e) { self.postMessage({ id: m.id, thought: null, why: String(e?.message || e) }); return; }
  self.postMessage({ id: m.id, thought, ms: performance.now() - t });
};
