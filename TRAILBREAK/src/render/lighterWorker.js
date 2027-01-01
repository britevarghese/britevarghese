// A truck's shapes made lighter off the main thread (render/Lighter.js lighterAway): { id, shape, cells } in, what was gathered for each out (handed over, not copied).
import { gatherAll } from './Gather.js';

self.onmessage = ({ data: { id, shape, cells } }) => {
  try {
    const made = gatherAll(shape, cells), give = []; for (const s of made) if (s) { give.push(s.at.buffer, s.index.buffer); if (s.faces) give.push(s.faces.buffer); for (const r of s.rest) give.push(r[2].buffer); }
    self.postMessage({ id, made }, give);
  } catch (e) { self.postMessage({ id, error: e?.message || String(e) }); }
};
