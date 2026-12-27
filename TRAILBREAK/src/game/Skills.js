// What a driver does well, seen as it happens and said (ui/HUD.js skill): a jump, a slide held, a run on two wheels, a wall climbed, a deep ford,
// traffic passed by a hand's breadth. Nothing is set out for it: wherever the ground is right for one, it counts. Points for each, more for
// each one that follows on the last, paid when the run of them ends without a crash. The best of each is kept (game/Logbook.js).
//
// Pure: update(dt, v, near) reads the vehicle (physics/Vehicle.js) and gives back what is new: [{ kind, value, text, points, now }], now: still going on,
// and { kind: 'bank', points, chain } when a run of them is in.
const hyp = Math.hypot, DEG = 180 / Math.PI, clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

/** The kinds: what is measured of each and in what, and its points by that. */
export const SKILLS = {
  jump: { name: 'Jump', unit: 'm', digits: 1, points: (m) => m * 12, least: 4 },
  drift: { name: 'Drift', unit: 'm', digits: 0, points: (m) => m * 3.2, least: 14 },
  tilt: { name: 'On two wheels', unit: 'm', digits: 0, points: (m) => m * 14, least: 6 },
  climb: { name: 'Steep climb', unit: '°', digits: 0, points: (d) => (d - 18) * 16, least: 25 },
  ford: { name: 'Deep ford', unit: 'cm', digits: 0, points: (cm) => cm * 2.4, least: 50 },
  close: { name: 'Close pass', unit: 'cm', digits: 0, points: (cm) => 90 + Math.max(0, 120 - cm), least: 0, lower: true },
};
export const skillText = (kind, v) => `${v.toFixed(SKILLS[kind].digits)}${SKILLS[kind].unit === '°' ? '' : ' '}${SKILLS[kind].unit}`;
/** $ for the points of a run. */
export const skillPay = (points) => Math.round(points / 4 / 5) * 5;
const QUIET = 3.5, CHAIN = 5;              // (s without another and the run is in; as many as five times the points)

export class Skills {
  constructor() { this.reset(); }
  reset() { this.air = null; this.slide = null; this.lean = null; this.up = null; this.wade = null; this.run = { points: 0, n: 0, quiet: 0 }; this.met = new Map(); this.tired = {}; this.hurt = 0; this.t = 0; this.was = null; }

  /** Points of a kind done over and over in the same place grow fewer, and come back in a minute. */
  worth(kind, value) { const w = 1 / (1 + (this.tired[kind] || 0)); this.tired[kind] = (this.tired[kind] || 0) + 0.5; return Math.round(SKILLS[kind].points(value) * w); }
  done(kind, value, out) {
    const S = SKILLS[kind]; if (S.lower ? value > 130 : value < S.least) return; const R = this.run, points = this.worth(kind, value); R.n++; R.quiet = 0; R.points += points; out.push({ kind, value, text: skillText(kind, value), points, chain: Math.min(CHAIN, R.n) });
  }
  live(kind, value, out) { this.run.quiet = 0; if (value >= SKILLS[kind].least) out.push({ kind, value, text: skillText(kind, value), points: Math.round(SKILLS[kind].points(value) / (1 + (this.tired[kind] || 0))), now: true, chain: Math.min(CHAIN, this.run.n + 1) }); }

  /** near: the cars about on the road: [{ id, x, z, vx, vz, l, w }] (half sizes), or null. */
  update(dt, v, near = null) {
    const out = []; if (!(dt > 0)) return out; this.t += dt; const W = v.wheels, on = W.reduce((n, w) => n + (w.contact ? 1 : 0), 0), p = v.pos, f = v.fwd, up = v.up.y, vx = v.vel.x, vz = v.vel.z, speed = hyp(vx, vz);
    for (const k in this.tired) this.tired[k] = Math.max(0, this.tired[k] - dt / 45);
    // (put somewhere else: none of it goes on)
    if (this.was && hyp(p.x - this.was.x, p.z - this.was.z) > 5 + speed * dt * 3) { const t = this.t; this.reset(); this.t = t; } const step = this.was ? hyp(p.x - this.was.x, p.z - this.was.z) : 0; (this.was ||= {}).x = p.x; this.was.z = p.z;
    const crash = (v.impact || 0) > 2.4 || (up < 0.2);                 // (the hull against something with 70 kN, or over on its side)
    // a jump: all four off, and down again the right way up
    const A = this.air; if (on === 0 && !(v.waterDepth > 0.3) && up > -0.2) { if (!A) this.air = { t: 0, x: p.x, z: p.z, top: p.y, y: p.y, v: speed }; else { A.t += dt; A.top = Math.max(A.top, p.y); if (A.land) A.land = 0; } }
    else if (A) { A.land = (A.land || 0) + dt; if (A.land > 0.3 || up < 0.35) { if (A.t > 0.32 && up >= 0.35 && A.v > 3) this.done('jump', A.far ?? hyp(p.x - A.x, p.z - A.z), out); this.air = null; } else A.far ??= hyp(p.x - A.x, p.z - A.z); }
    // a slide: the car going one way and pointing another, on its wheels, and held
    const side = speed > 5.5 ? Math.abs(Math.atan2(vx * f.z - vz * f.x, vx * f.x + vz * f.z)) * DEG : 0, D = this.slide, sliding = side > 11 && side < 95 && on >= 2 && up > 0.6 && speed > 5.5;
    if (sliding) { const S = D || (this.slide = { m: 0, off: 0, most: 0 }); S.m += step * clamp((side - 6) / 20, 0.3, 1.5); S.off = 0; S.most = Math.max(S.most, side); this.live('drift', S.m, out); } else if (D && ((D.off += dt) > 0.55 || on === 0)) { this.slide = null; if (side < 95) this.done('drift', D.m, out); }
    // on two wheels: one side's off the ground, leaning
    const l = (W[0].contact ? 1 : 0) + (W[2].contact ? 1 : 0), r = (W[1].contact ? 1 : 0) + (W[3].contact ? 1 : 0), two = speed > 3 && up > 0.45 && up < 0.94 && ((l === 2 && r === 0) || (r === 2 && l === 0)), T = this.lean;
    if (two) { const S = T || (this.lean = { m: 0, off: 0 }); S.m += step; S.off = 0; this.live('tilt', S.m, out); } else if (T && (T.off += dt) > 0.35) { this.lean = null; if (up > 0.6) this.done('tilt', T.m, out); }
    // a climb: nose up steeply, and that much higher at the end of it
    const steep = Math.asin(clamp(f.y, -1, 1)) * DEG, C = this.up, climbing = steep > 21 && on >= 2 && v.vel.y > 0.15; if (climbing) { const S = C || (this.up = { y: p.y, sum: 0, t: 0, off: 0 }); S.sum += steep * dt; S.t += dt; S.off = 0; S.top = p.y; } else if (C && (C.off += dt) > 0.8) { this.up = null; if (C.top - C.y > 3.2 && up > 0.6) this.done('climb', C.sum / C.t, out); }
    // a ford: how deep it was in the middle, and out on the other side under its own power
    const deep = v.waterDepth || 0, F = this.wade; if (deep > 0.3 && !v.afloat) { const S = F || (this.wade = { most: 0, m: 0, x: p.x, z: p.z }); S.most = Math.max(S.most, deep); S.m += step; S.off = 0; } else if (F && (F.off = (F.off || 0) + dt) > 0.7) { this.wade = null; if (hyp(p.x - F.x, p.z - F.z) > 7 && v.dt.running) this.done('ford', F.most * 100, out); }
    // passed close by: another car, at speed, and not touched
    if (near) { const h = v.spec.hull[0].h; for (const c of near) { const dx = c.x - p.x, dz = c.z - p.z; if (hyp(dx, dz) > 16) { this.met.delete(c.id); continue; } const rel = hyp(vx - (c.vx || 0), vz - (c.vz || 0)), along = Math.abs(dx * f.x + dz * f.z), gap = Math.abs(dx * f.z - dz * f.x) - h[0] - (c.w || 0.9), M = this.met.get(c.id) || { least: 9, told: false }; if (along < h[2] + (c.l || 2.2)) M.least = Math.min(M.least, gap); else if (!M.told && M.least < 1.3 && M.least > 0.02 && M.fast > 9 && speed > 14) { M.told = true; this.done('close', M.least * 100, out); } M.fast = Math.max(M.fast || 0, rel); this.met.set(c.id, M); } }
    // the run of them: in after a few quiet seconds; a crash loses it
    const R = this.run; if (crash && R.points) { out.push({ kind: 'lost', points: R.points }); this.run = { points: 0, n: 0, quiet: 0 }; } else if (R.points && (R.quiet += dt) > QUIET && !this.air && !this.slide) { const chain = Math.min(CHAIN, R.n); out.push({ kind: 'bank', points: Math.round(R.points * (1 + (chain - 1) * 0.5)), chain }); this.run = { points: 0, n: 0, quiet: 0 }; }
    return out;
  }
}
