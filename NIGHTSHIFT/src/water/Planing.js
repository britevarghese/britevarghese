// How a boat with a motor moves: it pushes the water aside till it climbs its own bow wave, nose up, and then lets go and runs on top of it; it leans into a turn and slides out of it; it goes over the waves,
// other boats' too, leaves them when it's fast and comes down hard. Heaviness, power and size by the boat (spec: mass kg, thrust N at a stand, power W at the propeller, wide / bow / stern m, draft).
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, G = 9.81, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class Planing {
  constructor(spec, { x, z, y = 0, yaw = 0 }) { this.S = spec; Object.assign(this, { x, y, z, yaw, vx: 0, vy: 0, vz: 0, w: 0, pitch: 0, roll: 0, wp: 0, wr: 0, thr: 0, helm: 0, air: 0, slam: 0, load: 0, plane: 0, rise: 0, people: 1 }); }
  get v() { return this.vx * Math.sin(this.yaw) + this.vz * Math.cos(this.yaw); }
  // how much the water holds it back, for each kilo, at a speed: the hump before it planes, and the spray after
  drag(u) { const S = this.S, h = S.hump ?? 5.2; return G * ((S.humpDrag ?? 0.17) * Math.exp(-(((u - h) / (h / 2)) ** 2)) * sm(0.2, h * 0.6, u) + (S.runDrag ?? 0.00088) * u * u + 0.012 * Math.min(1, u)); }

  /** ctl: { throttle, brake, steer (to the right) }; water(x, z): how high it is there. One step of at most 1/30 s */
  step(dt, ctl, water) {
    const S = this.S, m = S.mass + 72 * this.people, sn = Math.sin(this.yaw), cs = Math.cos(this.yaw); let u = this.vx * sn + this.vz * cs, side = -this.vx * cs + this.vz * sn;   // (side: to its right)
    this.thr += (clamp(ctl.throttle || 0, 0, 1) - this.thr) * Math.min(1, dt * 3.2); this.rev = (this.rev || 0) + (clamp(ctl.brake || 0, 0, 1) - (this.rev || 0)) * Math.min(1, dt * 3); this.helm += clamp((ctl.steer || 0) - this.helm, -dt * 2.6, dt * 2.6);
    const wet = this.air > 0 ? 0 : 1, a = Math.abs(u), P = this.plane = sm(S.hump ? S.hump * 0.95 : 5, S.hump ? S.hump * 1.9 : 9.5, a);
    // along: the propeller, less the faster it goes; the water against it; going astern it's weak, and stops it going ahead
    const pull = Math.min(S.thrust, S.power / Math.max(4, a)), fwd = (this.thr * pull - this.rev * (u > 0.5 ? 0.62 : 0.4) * S.thrust * 0.55) * wet; u += (fwd * Math.cos(this.helm * 0.5) / m - Math.sign(u) * this.drag(a) * wet * (1 + 0.5 * Math.abs(this.helm) * P)) * dt; if (Math.abs(u) < 0.02 && !fwd) u = 0;
    // across: it holds on by its keel, less when it's up and planing: so it slides wide in a fast turn
    side *= Math.exp(-dt * wet * (2.6 - 1.2 * P));
    // round: by the motor's push to the side, or the leg's as a rudder; never tighter than its keel can hold
    const push = this.thr > 0.05 ? 1 : 0.5, most = Math.min(a / (S.radius ?? 5.5) + this.thr * 0.35, (S.grip ?? 6.6) / Math.max(1, a)), want = -this.helm * most * push * (u < -0.2 ? -1 : 1) * wet; this.w += (want - this.w) * Math.min(1, dt * (wet ? 2.6 : 0.15));
    const yaw = (this.yaw = wrap(this.yaw + this.w * dt)), s2 = Math.sin(yaw), c2 = Math.cos(yaw);
    // (its way turns after its nose: what it was going at stays, as the water lets it)
    const k = Math.exp(-dt * wet * (2.8 - 1.3 * P)), ox = sn * u - cs * side, oz = cs * u + sn * side, nu = ox * s2 + oz * c2, ns = (-ox * c2 + oz * s2) * k; this.side = ns; const keep = Math.sqrt(Math.max(0, u * u + side * side - ns * ns)) * Math.sign(nu || 1), go = nu + (keep - nu) * 0.7; this.vx = s2 * go - c2 * ns; this.vz = c2 * go + s2 * ns;
    this.x += this.vx * dt; this.z += this.vz * dt;
    // up and down: the water at its bow and at both sides of its stern
    const fb = S.bow * 0.7, bs = S.stern * 0.8, hw = S.wide * 0.8, hb = water(this.x + s2 * fb, this.z + c2 * fb), hl = water(this.x - s2 * bs + c2 * hw, this.z - c2 * bs - s2 * hw), hr = water(this.x - s2 * bs - c2 * hw, this.z - c2 * bs + s2 * hw);
    if (Number.isNaN(hb + hl + hr)) return; this.rise += (((S.rise ?? 0.2) * P - 0.05 * sm(1.5, 4.5, a) * (1 - P)) - this.rise) * Math.min(1, dt * 1.8); const level = (hb * bs + (hl + hr) / 2 * fb) / (fb + bs) + this.rise, over = this.y - level;
    if (over > 0.07 + 0.05 * P) { this.vy -= G * dt; this.air = Math.min(3, this.air + dt); }
    else { if (this.air > 0.12) { const hit = -Math.min(0, this.vy); if (hit > 0.9) this.slam = Math.max(this.slam, Math.min(1, hit / 4)); } this.air = 0; const f = -over * (S.stiff ?? 62) - this.vy * (S.damp ?? 9); this.vy += clamp(f, -G, 60) * dt; }
    this.y += this.vy * dt; if (this.y < level - (S.sink ?? 0.32)) { this.y = level - (S.sink ?? 0.32); this.vy = Math.max(0, this.vy) + 0.4; }
    // nose up as it climbs its wave, less when it runs; it lies in a turn; else as the water lies
    const trim = (S.trim ?? 0.13) * Math.exp(-(((a - (S.hump ?? 5.2) * 1.15) / ((S.hump ?? 5.2) * 0.55)) ** 2)) * (u > 0 ? 0.35 + 0.65 * this.thr : -0.3) + 0.05 * P * (0.5 + 0.5 * this.thr), wp = Math.atan((hb - (hl + hr) / 2) / (fb + bs)) + trim, lean = clamp(-this.w * a / G, -1, 1) * (S.lean ?? 0.62) * (0.35 + 0.65 * P), wr = Math.atan((hl - hr) / (2 * hw)) + lean, q = this.air > 0 ? 0.06 : 1;
    this.wp += ((wp - this.pitch) * 34 * q - this.wp * (this.air > 0 ? 0.6 : 7)) * dt; this.pitch = clamp(this.pitch + this.wp * dt, -0.35, 0.45); this.wr += ((wr - this.roll) * 30 * q - this.wr * (this.air > 0 ? 0.6 : 6.5)) * dt; this.roll = clamp(this.roll + this.wr * dt, -0.7, 0.7);
    this.load = clamp(this.thr * (0.55 + 0.45 * (1 - a / 18)) + (this.air > 0 ? -0.3 : 0), 0, 1); this.rpm = clamp(0.16 + 0.5 * this.thr + 0.34 * a / (S.fast ?? 17) + (this.air > 0.05 ? 0.25 * this.thr : 0), 0.14, 1.1);
  }
  // it ran into something: back off it, by how hard; -> how hard (m/s)
  hit(nx, nz, soft = 0.25) { const vn = this.vx * nx + this.vz * nz; if (vn >= 0) return 0; this.vx -= nx * vn * (1 + soft); this.vz -= nz * vn * (1 + soft); this.vx *= 0.7; this.vz *= 0.7; this.wp -= Math.min(2.5, -vn * 0.25); return -vn; }
}
