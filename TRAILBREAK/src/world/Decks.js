// Plank bridges (a map's landmarks of type 'plankbridge': { x, z, to: [x, z], w: its width, m }): a deck of boards on piles
// over a creek, a hand higher in its middle than at its ends. The tyres stand on it (world/World.js deckTop); what is
// drawn lies where it says (render/build/tidal.js).
/** The decks of a map's landmarks, over `ground` (x, z) at their ends. */
export const decksOf = (landmarks, ground) => (landmarks || []).filter((L) => L.type === 'plankbridge').map((L) => {
  const dx = L.to[0] - L.x, dz = L.to[1] - L.z, len = Math.hypot(dx, dz);
  return { x: L.x, z: L.z, ux: dx / len, uz: dz / len, len, half: (L.w || 3.4) / 2, y0: ground(L.x, L.z) + 0.06, y1: ground(L.to[0], L.to[1]) + 0.06, rise: L.rise ?? 0.35 };
});
/** The top of deck D at s m along it (its boards' little unevenness left to the drawing). */
export const deckAt = (D, s) => { const t = Math.min(1, Math.max(0, s / D.len)); return D.y0 + (D.y1 - D.y0) * t + D.rise * 4 * t * (1 - t); };
/** The top of whichever deck is at (x, z), or -Infinity. */
export function deckTop(decks, x, z) {
  for (const D of decks) { const dx = x - D.x, dz = z - D.z, s = dx * D.ux + dz * D.uz; if (s < 0 || s > D.len || Math.abs(dx * D.uz - dz * D.ux) > D.half) continue; return deckAt(D, s); }
  return -Infinity;
}
