// Lava (a map's `lava`: { channels: [{ points: [[x, z], ...], width m, crust }], lakes: [{ x, z, r, y }], roofs: [[x, z, r]] }): where it is, how
// near, and what it does to a truck: the ground of a channel is a skin over something that melts rubber in seconds
// (physics/Vehicle.js heat; render/LavaView.js draws it).
import { nearTo } from './maps/wildland.js';
import { spline } from './WorldGen.js';

/** (x, z) -> how far (m) that is from the lava's edge, negative in it; past `reach` m, 1e9. */
export function lavaField(spec, reach = 60) {
  if (!spec) return null;
  const lines = (spec.channels || []).map((c) => ({ near: nearTo(spline(c.points, 3), reach + c.width), half: c.width / 2 })), lakes = spec.lakes || [], roofs = spec.roofs || [];
  return (x, z) => {
    let d = 1e9;
    for (const l of lines) { const q = l.near(x, z); if (q.d < 1e8) d = Math.min(d, q.d - l.half); }
    // (where it has skinned over thick enough to carry a truck: hot, and that is all)
    if (d < 1) for (const [rx, rz, r] of roofs) if (Math.hypot(x - rx, z - rz) < r) return 1;
    for (const q of lakes) d = Math.min(d, Math.hypot(x - q.x, z - q.z) - q.r);
    return d > reach ? 1e9 : d;
  };
}
