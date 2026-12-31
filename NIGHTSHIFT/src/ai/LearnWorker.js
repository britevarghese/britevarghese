// Beside the game, on a core of its own and never for long: the lessons of Learner.js, with a rest after every bit of work (a fifth of one core's time at most, a second or two of it every few minutes).
import * as L from './Learner.js';
const rest = (ms) => new Promise((r) => setTimeout(r, ms)); let busy = false;
onmessage = async ({ data: m }) => {
  if (busy) return postMessage({ id: m.id, busy: true }); busy = true; let ms = 0; try {
    const it = m.kind === 'will' ? L.will(L.unpack(m.brain), m.W, m.real, m.steps, m.seed) : L.pass(L.unpack(m.brain), m.did, m.seen, m.steps, m.seed); let o; for (;;) { const t = performance.now(); do o = it.next(); while (!o.done && performance.now() - t < 5); ms += performance.now() - t; if (o.done) break; await rest(22); }
    const r = o.value, n = m.brain.n; postMessage({ id: m.id, kind: m.kind, ...r, P: undefined, brain: r.P ? L.pack({ n, P: r.P }) : null, ms: Math.round(ms) });
  } catch (e) { postMessage({ id: m.id, kind: m.kind, error: String(e?.message || e) }); } busy = false;
};
