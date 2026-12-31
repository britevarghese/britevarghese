// Where the boats that carry people call (public/assets/world/kerala/ferries.json, from the map): loaded with the world, so that a tile keeps the ground before a landing free as it's built.
const D = { s: [], l: [] }, G = new Map(), CELL = 500, KINDS = ['swtd', 'metro', 'roro', 'junkar', 'kadathu', 'tour'], HALF = { metro: 9.5, swtd: 6.6, tour: 6.6, roro: 6.2, junkar: 4.6, kadathu: 2 };
export async function loadFerries(base) { try { const q = await (await fetch(base + 'ferries.json')).json(); D.s = q.s; D.l = q.l; G.clear(); q.s.forEach((s, i) => { const k = `${Math.floor(s[2] / CELL)},${Math.floor(s[3] / CELL)}`; if (!G.has(k)) G.set(k, []); G.get(k).push(i); }); } catch { /* (no boats then) */ } return D; }
export const ferryData = () => D;
/** Does a house's outline ([[x, z], ...], in the world's metres) stand in the way of a landing: on its gangway, its stage, where the boat lies? */
export function byLanding(ring, cx, cz) {
  if (!D.s.length) return false; const a = Math.floor(cx / CELL), b = Math.floor(cz / CELL); for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) for (const i of G.get(`${a + u},${b + v}`) || []) {
    const [x, z, lx, lz, , , k] = D.s[i]; if (Math.abs(lx - cx) > 160 || Math.abs(lz - cz) > 160) continue; const dx0 = x - lx, dz0 = z - lz, L = Math.sqrt(dx0 * dx0 + dz0 * dz0) || 1, dx = dx0 / L, dz = dz0 / L; let hw = 0; KINDS.forEach((q, j) => { if (k & (1 << j)) hw = Math.max(hw, HALF[q]); }); const v0 = -5, v1 = L + 5, P = ring.map(([px, pz]) => { const ex = px - lx, ez = pz - lz; return [ex * dz - ez * dx, ex * dx + ez * dz]; });
    // (the two outlines cross: a corner of one in the other, or their sides do)
    const inR = ([p, q]) => p > -hw && p < hw && q > v0 && q < v1; if (P.some(inR)) return true; const inP = (p, q) => { let c = false; for (let i2 = 0, j2 = P.length - 1; i2 < P.length; j2 = i2++) if ((P[i2][1] > q) !== (P[j2][1] > q) && p < (P[j2][0] - P[i2][0]) * (q - P[i2][1]) / (P[j2][1] - P[i2][1]) + P[i2][0]) c = !c; return c; };
    for (const [p, q] of [[0, 0], [-hw, v0], [hw, v0], [hw, v1], [-hw, v1], [0, v0], [0, v1], [0, (v0 + v1) / 2], [-hw, (v0 + v1) / 2], [hw, (v0 + v1) / 2]]) if (inP(p, q)) return true;
  } return false;
}
