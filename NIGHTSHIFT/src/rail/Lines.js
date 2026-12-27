// The lines trains run on, as one way each (Rails.js has the tracks they're made of): how far along, where that is.
import { TRACKS, track, onTrack, railData } from './Rails.js';
let LINES = null;
const plen = (T) => { if (T.pl) return T.pl; const P = T.P; if (!P) return (T.pl = T.len); let l = 0; for (let i = 3; i < P.length; i += 3) l += Math.hypot(P[i] - P[i - 3], P[i + 1] - P[i - 2]); return (T.pl = l); };
/** [{ id, name, metro, ways: [{ T: [signed track], at: [how far along each starts], len, stops: [{ k: station, s }] } x 2] }] */
export function lines() {
  if (LINES || !railData()) return LINES || []; return (LINES = railData().lines.map(([name, metro, ways, stops], id) => ({ id, name, metro: !!metro, ways: ways.map((L, w) => { const at = new Float64Array(L.length + 1); L.forEach((q, i) => { at[i + 1] = at[i] + plen(TRACKS[Math.abs(q) - 1]); }); const st = []; for (let i = 0; i < stops[w].length; i += 2) st.push({ k: stops[w][i], s: stops[w][i + 1] }); return { T: L, at, len: at[L.length], stops: st, w }; }) })));
}
/** s along a way -> out { x, z, y, dx, dz, id, ts } */
export function onLine(W, s, out) { let a = 0, b = W.T.length - 1; s = Math.max(0, Math.min(W.len, s)); while (a < b) { const m = (a + b + 1) >> 1; if (W.at[m] <= s) a = m; else b = m - 1; } const q = W.T[a], id = Math.abs(q) - 1, T = track(id), u = (s - W.at[a]) / (W.at[a + 1] - W.at[a] || 1), ts = (q > 0 ? u : 1 - u) * T.len; onTrack(id, ts, out); if (q < 0) { out.dx = -out.dx; out.dz = -out.dz; } out.id = id; out.ts = ts; return out; }
export const stations = () => railData()?.stations || [];
