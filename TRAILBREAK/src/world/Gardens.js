// The plot a town house stands on (world/maps/meridian.js): a low wall along the street with a gate before the door and, at most of them, a way in for
// the car, walls down its sides. Known here once, for what is drawn (render/build/highway.js) and for what a car runs into.
/** A house's own number (its size, its colours, its garden come of it). */
export const houseNo = (L) => Math.abs(Math.round(L.x * 7 + L.z * 13));
/**
 * The garden of a house L ({ x, z, front: m from its middle to its wall on the street, plot: m along the street }), in the house's own frame (+z to
 * the street): { walls: [[x0, z0, x1, z1], ...], gate: x of the gate's middle, drive: [x0, x1] or null }.
 */
export function garden(L) {
  const k = houseNo(L), p = L.plot / 2, F = L.front, gate = (8 + k % 4 * 0.8) * 0.28, drive = k % 3 !== 2 ? [-p + 0.7, -p + 4] : null;
  const walls = [[-p, F, -p, -5], [p, F, p, -5]]; let from = -p; for (const [a, b] of [...(drive ? [drive] : []), [gate - 0.7, gate + 0.7]]) { if (a - from > 0.3) walls.push([from, F, a, F]); from = b; } walls.push([from, F, p, F]);
  return { walls, gate, drive };
}
