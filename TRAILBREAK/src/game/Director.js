// The replay's cameras, set out as a television crew would along a stage: a few seconds from the bank of a bend, a few low by the
// wheel, one from over the trees, one a long way off with a long lens, never the same twice running. Each is tried where it would
// stand: it must see the car for most of its time, over the ground and past the trunks, or another is taken.
//
//   plan(path, world, { from, to, cuts, seed })  -> [{ t0, t1, kind, ... }]   path(t): { x, y, z, yaw, speed } the car's at time t
//   aim(shot, t, path, world)                    -> { p: [x, y, z], at: [x, y, z], fov }  where the camera is then, and looks
//
// Kinds: 'bank' (beside the way), 'low' (close to the ground, close by), 'long' (from far off, a long lens), 'crane' (over it, following),
// 'lead' (going on before it, looking back), 'wheel' (on the car: core/CameraRig.js), 'round' (about a car that stands).
const hyp = Math.hypot, clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
/** Numbers as chance has them, the same for the same seed. */
export function chance(seed) { let a = (seed * 2654435761) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Whether the car at c is seen from p: 1 all clear, 0 not at all (the ground between, or trunks). */
export function sees(world, p, c) {
  const dx = c.x - p[0], dy = c.y + 0.7 - p[1], dz = c.z - p[2], L = hyp(dx, dz); if (L < 0.5) return 0;
  for (let s = 1; s < 14; s++) { const k = s / 14; if (world.height(p[0] + dx * k, p[2] + dz * k) > p[1] + dy * k - 0.05) return 0; }
  let hid = 0; for (const t of world.treesNear?.(p[0] + dx / 2, p[2] + dz / 2, L / 2 + 1, []) || []) {
    const ex = t.x - p[0], ez = t.z - p[2], a = (ex * dx + ez * dz) / L, off = Math.abs(ex * dz - ez * dx) / L; if (a < 0.4 || a > L - 1.6) continue;
    // (a trunk close to the camera hides much, one far off little)
    if (off < t.r + 0.25 + 0.9 * (a / L)) hid += clamp((t.r * 2 / a) / (3.4 / L), 0.12, 1);
  }
  return clamp(1 - hid, 0, 1);
}

/** Clear of the ground and the water by up m. */
const over = (world, x, z, up) => Math.max(world.height(x, z), world.water?.(x, z) ?? -Infinity) + up;

/** Where a shot of this kind would stand for the seconds t0..t1, or null: with how well it sees the car. */
function stand(kind, path, world, t0, t1, rnd) {
  const mid = path(t0 + (t1 - t0) * (0.45 + 0.2 * rnd())), side = rnd() < 0.5 ? 1 : -1, fx = Math.sin(mid.yaw), fz = Math.cos(mid.yaw); let shot;
  if (kind === 'bank' || kind === 'low' || kind === 'long') {
    const off = kind === 'bank' ? 7 + 7 * rnd() : kind === 'low' ? 4.2 + 1.6 * rnd() : 34 + 34 * rnd(), on = kind === 'long' ? 30 * (rnd() - 0.2) : 2 + 5 * rnd();
    const x = mid.x + fz * side * off + fx * on, z = mid.z - fx * side * off + fz * on; shot = { kind, p: [x, over(world, x, z, kind === 'bank' ? 1.3 + 2.2 * rnd() : kind === 'low' ? 0.45 : 1.6 + 4 * rnd()), z] };
    // (not where the car would run it down)
    for (let t = t0; t <= t1; t += 0.2) { const c = path(t); if (hyp(c.x - x, c.z - z) < 2.9) return null; }
  } else shot = { kind, side, turn: rnd() * 6.28 };
  shot.t0 = t0; shot.t1 = t1; let seen = 0, n = 0, near = 1e9;
  if (kind === 'wheel') { shot.seen = 0.75; return shot; }
  for (let i = 0; i <= 8; i++) { const t = t0 + (t1 - t0) * i / 8, c = path(t), a = aim(shot, t, path, world); near = Math.min(near, hyp(c.x - a.p[0], c.z - a.p[2])); seen += sees(world, a.p, c); n++; }
  shot.seen = seen / n; if (kind === 'bank' && near > 30) shot.seen *= 0.5; return shot;
}

const WEIGHT = { bank: 1, low: 0.75, long: 0.55, crane: 0.65, lead: 0.7, wheel: 0.5 };

export function plan(path, world, { from, to, cuts = [], seed = 1 } = {}) {
  const rnd = chance(seed), shots = [], ends = [...cuts.filter((c) => c > from + 0.3 && c < to), to].sort((a, b) => a - b); let t = from, last = '', before = '';
  for (const end of ends) {
    while (t < end - 1e-3) {
      // (a shot is some seconds, and no more than the way a camera standing by it can follow)
      const c = path(t), far = 45 + 40 * rnd(); let len = clamp(3.4 + 2.6 * rnd(), 2, 7); if (Math.abs(c.speed) > 6) len = clamp(far / Math.abs(c.speed), 2.4, len + 0.6);
      if (end - t < len + 1.8) len = end - t < 9 ? end - t : (end - t) / 2; const t1 = Math.min(end, t + len);
      const moved = hyp(path(t1).x - c.x, path(t1).z - c.z); let best = null;
      if (moved < 3) best = { kind: 'round', side: rnd() < 0.5 ? 1 : -1, turn: rnd() * 6.28, t0: t, t1, seen: 1 };
      else for (const [kind, w] of Object.entries(WEIGHT)) for (let n = 0; n < (kind === 'bank' || kind === 'low' || kind === 'long' ? 4 : 1); n++) {
        if (kind === last) continue; const s = stand(kind, path, world, t, t1, rnd); if (!s || s.seen < 0.45) continue; const worth = s.seen * w * (kind === before ? 0.7 : 1) * (0.75 + 0.5 * rnd()); if (!best || worth > best.worth) best = { ...s, worth };
      }
      best ||= { kind: 'crane', side: 1, turn: 0, t0: t, t1, seen: 0 }; delete best.worth; shots.push(best); before = last; last = best.kind; t = t1;
    }
  }
  return shots;
}

/** How long a lens it takes for the car to fill its share of the picture from d m off (degrees). */
const lens = (d, fill) => clamp(2 * Math.atan(fill / Math.max(1, d)) * 57.3, 7, 64);

export function aim(shot, t, path, world) {
  const c = path(t), k = (t - shot.t0) / Math.max(0.1, shot.t1 - shot.t0), at = [c.x, c.y + 0.35, c.z];
  if (shot.p) { const d = hyp(c.x - shot.p[0], c.z - shot.p[2]); return { p: shot.p, at, fov: lens(d, shot.kind === 'low' ? 3.4 : shot.kind === 'long' ? 4.2 : 4) }; }
  // (moving with the car, by where it is going over a second or so, not its every twitch)
  const a = path(t - 0.7), b = path(t + 0.7), yaw = hyp(b.x - a.x, b.z - a.z) > 1.2 ? Math.atan2(b.x - a.x, b.z - a.z) : c.yaw, s = Math.sin(yaw), q = Math.cos(yaw), m = [(a.x + b.x + c.x) / 3, (a.z + b.z + c.z) / 3];
  let x, z, up, fov;
  if (shot.kind === 'crane') { const r = 15 - 4 * k, o = shot.side * (7 - 9 * k); x = m[0] - s * r + q * o; z = m[1] - q * r - s * o; up = 8 + 3 * k; fov = 46; } else if (shot.kind === 'lead') { const o = shot.side * (3.2 - 1.6 * k); x = m[0] + s * 9.5 + q * o; z = m[1] + q * 9.5 - s * o; up = 1.5; fov = 44; } else { const w = shot.turn + shot.side * 0.22 * (t - shot.t0); x = c.x + Math.sin(w) * 7.5; z = c.z + Math.cos(w) * 7.5; up = 1.4; fov = 46; }
  return { p: [x, Math.max(over(world, x, z, 0.6), shot.kind === 'crane' ? c.y + up : over(world, x, z, up)), z], at, fov };
}
