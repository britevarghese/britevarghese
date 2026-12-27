// The houses drawn up beside the game: a plan comes in, the finished mesh's arrays go back (VillaPlans.js).
import { build } from './VillaPlans.js';
addEventListener('message', (e) => { const { id, V, lod } = e.data; try { const B = build(V, lod), M = B.mesh; postMessage({ id, mesh: M, lamp: B.lamp, tris: B.tris }, [M.P.buffer, M.N.buffer, M.U.buffer, M.C.buffer, M.D.buffer, M.I.buffer]); } catch (x) { postMessage({ id, error: String(x.stack || x) }); } });
