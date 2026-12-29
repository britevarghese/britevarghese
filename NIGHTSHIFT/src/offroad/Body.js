// From TRAILBREAK (this repository, branch claude/sweet-volta-hxo6tl, e2217a5).
// How an animal carries itself: one skeleton for all of them (tools/animals.py BONES), posed each frame from what the
// animal is doing. No recorded movement: its legs are solved from where its feet are, and its feet go as a living one's
// do. A foot on the ground stays where it was set down while the body passes over it; how long a stride is and when it
// breaks from a walk into a trot and from a trot into a gallop follow from its size and speed alone (Alexander's rule: the
// same for a mouse and an elephant when v^2 / (g x hip height) is the same). An elephant only ever walks, faster.
//
// pose() writes 32 matrices, a bone's 3 rows of 4 each: where a point of the body at rest is now, in the animal's own
// frame (y up, +z ahead, +x its left).
export const BONES = ['hips', 'spine', 'chest', 'neck1', 'neck2', 'head', 'jaw', 'tail1', 'tail2', 'tail3', 'FL1', 'FL2', 'FL3', 'FR1', 'FR2', 'FR3', 'BL1', 'BL2', 'BL3', 'BR1', 'BR2', 'BR3',
  'earL', 'earR', 'T1', 'T2', 'T3', 'T4', 'T5', 'wingL', 'wingR', 'horn'];
const B = Object.fromEntries(BONES.map((b, i) => [b, i]));
const LEGS = [['BL', 'hips', 1], ['FL', 'chest', -1], ['BR', 'hips', 1], ['FR', 'chest', -1]];   // (a walk's order; which way its middle joint gives)
const G = 9.81;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k;
const ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

// how each kind holds itself against how its body was made: its jaw shut, its tail hanging (radians, each of its three
// parts), an Asian elephant's ears and tusks on an African's head (how big)
const HOLD = {
  tiger: { jaw: -0.5, tail: [-0.62, -0.32, 0.5] }, leopard: { jaw: -0.5, tail: [-0.55, -0.4, 0.62] }, elephant: { ears: 0.7, tusk: 0.72 }, lion: { jaw: -0.5, tail: [-0.62, -0.34, 0.5], tusk: 0.84 }, langur: { tail: [0, -0.1, 0.1] },
  // (a long neck comes down from the shoulder, its head held back to the ground: dip, how the three share it)
  zebra: { dip: [0.8, 0.22, -0.12] }, gnu: { dip: [0.72, 0.2, -0.06] }, yak: { dip: [0.62, 0.2, 0.1] }, buffalo: { dip: [0.7, 0.2, 0] }, giraffe: { dip: [0.86, 0.12, -0.2] },
};

/** An animal's rig: info: its file's JSON (public/assets/wild). kind: { always: 'walk' }, for one that never breaks into a trot. */
export class Rig {
  constructor(info, { walks = false } = {}) {
    const J = info.joints, H = info.high; this.high = H; this.biped = !!info.biped; this.walks = walks; this.name = info.name; this.hold = { jaw: 0, tail: [0, 0, 0], ears: 1, tusk: 1, dip: [0.52, 0.2, 0.28], ...HOLD[info.name] };
    this.at = new Float32Array(96); this.end = new Float32Array(96); this.has = new Uint8Array(32);
    const put = (b, h, t) => { this.at.set(h, B[b] * 3); this.end.set(t, B[b] * 3); this.has[B[b]] = 1; };
    for (const b of BONES) if (J[b]) put(b, ...J[b]);
    if (!J.jaw) put('jaw', J.head[0], J.head[1]);
    // (a leg's last bone ends at the ground, under its foot)
    for (const [l] of LEGS) if (J[l + '3']) { const [h, t] = J[l + '3']; put(l + '3', h, [h[0], 0, lerp(h[2], t[2], 0.35)]); }
    this.legs = LEGS.filter(([l]) => J[l + '1'] || J[l + '2']).map(([l, on, s], k) => {
      if (!J[l + '1']) { const k2 = J[l + '2'][0]; put(l + '1', [k2[0], k2[1] * 1.16, k2[2] - 0.03], k2); }
      const a = [0, 1, 2].map((i) => Array.from(this.at.subarray((B[l + '1'] + i) * 3, (B[l + '1'] + i) * 3 + 3))), f = Array.from(this.end.subarray(B[l + '3'] * 3, B[l + '3'] * 3 + 3));
      const v = (p, q) => ({ y: q[1] - p[1], z: q[2] - p[2], l: Math.hypot(q[1] - p[1], q[2] - p[2]), a: Math.atan2(q[2] - p[2], q[1] - p[1]) });
      return { b: B[l + '1'], on: B[on], s, hind: l[0] === 'B', side: l[1] === 'L' ? 1 : -1, r: a, f, up: v(a[0], a[1]), low: v(a[1], a[2]), foot: v(a[2], f), k };
    });
    this.hip = this.legs[0].r[0][1]; this.long = Math.abs(this.legs[0].r[0][2] - (this.legs[1]?.r[0][2] ?? 0.2));
    this.trunk = !!J.T5; this.train = !!J.T1 && !J.T5;
    this.parent = [-1, 0, 1, 2, 3, 4, 5, 0, 7, 8, 2, 10, 11, 2, 13, 14, 0, 16, 17, 0, 19, 20, 5, 5, this.train ? 7 : 5, 24, 25, 26, 27, 2, 2, 5];
    // how far down its neck goes to bring its mouth to the ground, and to the water (a hand lower)
    const t = this.end.subarray(B.head * 3, B.head * 3 + 3), M = new Float32Array(384);
    this.mouth = J.mouth ? J.mouth[0] : [0, t[1], t[2]]; this.down = 0; this.stoop = 0;
    if (!this.trunk) { let a = 0, b = 2.6; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; this.down = m; this.pose({ ...REST, graze: 1 }, M); const y = M[B.head * 12 + 4] * this.mouth[0] + M[B.head * 12 + 5] * this.mouth[1] + M[B.head * 12 + 6] * this.mouth[2] + M[B.head * 12 + 7]; if (y > 0.02 * H) a = m; else b = m; }
      // (one whose neck is not long enough for its legs leans down on them)
      const y = () => { this.pose({ ...REST, graze: 1 }, M); return M[B.head * 12 + 4] * this.mouth[0] + M[B.head * 12 + 5] * this.mouth[1] + M[B.head * 12 + 6] * this.mouth[2] + M[B.head * 12 + 7]; }; if (y() > 0.04 * H) { let at = 0, low = 1e9; for (let k = 0; k <= 26; k++) { this.down = k * 0.1; const h = y(); if (h < low) { low = h; at = this.down; } } this.down = at; while (this.stoop < 1 && y() > 0.03 * H) this.stoop += 0.04; } }
  }

  /** The gait for a speed (m/s): { stride (m), duty (the share of it a foot is down), off (each leg's place in it), flight 0-1 }. */
  gait(v) {
    const h = this.hip, fr = v * v / (G * h), out = (this._g ||= { off: [0, 0, 0, 0] });
    out.stride = Math.max(0.5 * h, h * 2.35 * Math.pow(Math.max(fr, 0.004), 0.29));
    const trot = this.walks ? 0 : this.biped ? 0 : ease((fr - 0.35) / 0.35), run = this.walks ? 0 : this.biped ? ease((fr - 0.6) / 0.8) : ease((fr - 2.0) / 1.2);
    out.duty = lerp(lerp(this.walks ? 0.68 - 0.14 * clamp(fr, 0, 1) : 0.64, 0.48, trot), 0.3, run); out.run = run; out.trot = trot;
    // (walk: each hind foot, then the fore on its side; trot: across; gallop: the hinds together, then the fores)
    const W = [0, 0.25, 0.5, 0.75], T = [0, 0.5, 0.5, 1.0], R = [0, 0.45, 0.1, 0.55];
    if (this.biped) { out.off[0] = 0; out.off[1] = 0.5; } else for (let i = 0; i < 4; i++) out.off[i] = lerp(lerp(W[i], T[i], trot), R[i], run);
    return out;
  }

  /** How far (m) its body has to come down for its legs to reach the ends of a stride (a leg as straight as an elephant's cannot, else). */
  sag(g) {
    let most = 0; const R = g.stride * g.duty;
    for (const L of this.legs) for (const q of [0.04, 0.96]) { const fold = L.foot.a + lerp(-0.16, 0.42, q * q) * (0.5 + 0.9 * g.run), ay = -Math.cos(fold) * L.foot.l, dz = L.f[2] + (0.5 - q) * R - Math.sin(fold) * L.foot.l - L.r[0][2], l = (L.up.l + L.low.l) * 0.992; most = Math.max(most, L.r[0][1] - ay - Math.sqrt(Math.max(0.05 * l * l, l * l - dz * dz))); }
    return Math.min(most, 0.3 * this.hip);
  }

  /**
   * The pose for a state (REST has what there is), into out (384 numbers). cycle: where in its stride it is, 0 to 1.
   */
  pose(s, out) {
    const { at, high: H, hip } = this, g = this.gait(s.speed), mv = clamp(s.speed / (0.12 * Math.sqrt(G * hip)), 0, 1), c = s.cycle * 2 * Math.PI, t = s.t + s.seed * 37;
    const breath = Math.sin(t * (1.1 + 1.6 * s.effort) * (H > 2 ? 0.7 : 1.6)), low = Math.max(s.crouch * 0.2, 0) * hip, lieDrop = s.lie * (hip - 0.2 * H - (this.biped ? 0.12 * H : 0));
    const sit = s.sit, bobW = Math.cos(2 * c) * 0.012 * hip * mv * (1 - g.run), bobR = Math.sin(c + 0.6) * 0.075 * hip * g.run;
    // ---- the body: over its legs, tipped to the ground's slope, rocking as it goes
    const bodyY = Math.min(0, bobW + bobR - low - lieDrop - mv * this.sag(g)) + Math.max(0, bobR) * 0 + (bobR > 0 ? bobR * 0.4 : 0) - sit * hip * (this.biped ? 0.3 : 0.44), pitch = s.slope + Math.sin(c + 1.9) * 0.1 * g.run - sit * (this.biped ? 0.1 : 0.95) + s.rear * -0.7 + s.graze * this.stoop * (this.biped ? 1.05 : 0.42), roll = Math.sin(c) * 0.03 * mv * (1 - g.run) + s.roll;
    const mid = [0, hip, sit > 0 || s.rear > 0 ? at[2] : 0];
    this.root(out, 0, mid, [Math.sin(c) * 0.012 * hip * mv * (1 - g.run) + s.shift * 0.02 * H, bodyY, s.lunge * H], pitch, s.turn * -0.12, roll);
    this.bone(out, B.spine, Math.sin(c + 2.4) * -0.13 * g.run + sit * 0.22, s.turn * 0.22, 0, 1 + 0.008 * breath * (1 + s.effort));
    this.bone(out, B.chest, Math.sin(c + 2.0) * 0.1 * g.run + sit * 0.16 + (this.trunk ? 0 : 0.1 * s.graze), s.turn * 0.24, 0, 1 / (1 + 0.008 * breath * (1 + s.effort)));
    // ---- neck and head: down to the grass, up to look, nodding with the walk
    const down = this.down * s.graze, nod = Math.sin(2 * c + 0.7) * 0.045 * mv * (1 - g.run) - Math.sin(c + 1.4) * 0.09 * g.run, up = -0.22 * s.alert, comp = -pitch * 0.6 + sit * 0.05, bite = s.graze * Math.sin(t * 3.1) * 0.05;
    const yaw = clamp(s.look, -1.3, 1.3), tilt = clamp(s.tip, -0.8, 0.8);
    this.bone(out, B.neck1, down * this.hold.dip[0] + up * 0.8 + comp * 0.5 + nod + tilt * 0.4 + bite, yaw * 0.34 + s.turn * 0.12, 0);
    this.bone(out, B.neck2, down * this.hold.dip[1] + up * 0.4 + comp * 0.3 + tilt * 0.3, yaw * 0.3, 0);
    this.bone(out, B.head, down * this.hold.dip[2] - up * 0.9 - comp * 0.1 - nod * 0.7 + tilt * 0.4 + s.nod, yaw * 0.36, s.cock, s.big);
    this.bone(out, B.jaw, this.hold.jaw + s.jaw * 0.5 + s.chew * (0.07 + 0.07 * Math.sin(t * 7.5)), s.chew * 0.05 * Math.sin(t * 3.7), 0);
    const flick = (k) => Math.pow(Math.max(0, Math.sin(t * 0.83 + k)), 24) * Math.sin(t * 22) * 0.4, flap = this.trunk ? s.ears * 0.95 + (0.16 + 0.16 * Math.sin(t * 1.9)) * (1 - s.ears) : s.ears * -0.3;
    this.bone(out, B.earL, flick(0.3) * 0.5, -flap + flick(2), 0, this.hold.ears); this.bone(out, B.earR, flick(1.9) * 0.5, flap + flick(4.1), 0, this.hold.ears);
    this.bone(out, B.horn, 0, 0, 0, s.horn * this.hold.tusk);
    // ---- the tail
    const sway = Math.sin(t * 1.3) * 0.16 + Math.sin(c) * 0.14 * mv + flick(3.1) * 1.4, lift = s.tail * 1.1, hang3 = this.hold.tail;
    this.bone(out, B.tail1, hang3[0] + lift + 0.02 * breath - (this.train ? Math.max(-0.2, pitch - s.slope) * 0.95 : 0), sway * 0.6 - s.turn * 0.2, 0); this.bone(out, B.tail2, hang3[1] + lift * 0.35, sway * 0.9 + Math.sin(t * 1.3 - 0.8) * 0.12, 0); this.bone(out, B.tail3, hang3[2] + lift * 0.2, sway * 1.1 + Math.sin(t * 1.3 - 1.6) * 0.2, 0);
    // ---- a trunk, or a train
    if (this.trunk) {
      const hang = Math.sin(t * 0.9) * 0.05 + Math.sin(2 * c) * 0.05 * mv, w = s.trunk, feel = Math.sin(t * 1.7) * 0.08;
      // (w: how far to the mouth, out to a branch, up over its back, down along the ground)
      for (let k = 0; k < 5; k++) this.bone(out, B.T1 + k, hang * (0.5 + 0.3 * k) + w.mouth * [-0.5, 0.35, 0.95, 1.15, 0.75][k] + w.reach * [-1.05, -0.45, -0.1, 0.1, 0.25][k] + w.up * [-1.75, -0.7, -0.45, -0.4, -0.2][k] + w.ground * [0.08, -0.12, -0.12, -0.22 + feel, -0.35 + feel][k], (Math.sin(t * 0.7 + k * 0.5) * 0.05 + s.look * 0.05) * (1 + 0.3 * k) + w.ground * feel, 0);
    } else for (let k = 0; k < 5; k++) this.bone(out, B.T1 + k, 0.02 * Math.sin(t * 0.9 - k) - s.graze * 0.04, sway * 0.12 - s.turn * 0.15, 0);
    const beat = s.fly ? Math.sin(t * 26) * 1.1 : 0; this.bone(out, B.wingL, 0, 0, beat + s.fly * 0.6); this.bone(out, B.wingR, 0, 0, -beat - s.fly * 0.6);
    // ---- the legs
    for (let i = 0; i < this.legs.length; i++) this.leg(out, this.legs[i], s, g, mv, i);
    return out;
  }

  /** One leg: its foot set where the stride has it, then thigh, shin and foot solved to reach there from the body. */
  leg(out, L, s, g, mv, i) {
    const hip = this.hip, p = (s.cycle + 1 - (g.off[i] % 1)) % 1, reach = g.stride * g.duty, F = L.f, ph = L.b * 12 + 24;
    let z, y = 0, fold;
    if (p < g.duty) { const q = p / g.duty; z = (0.5 - q) * reach; fold = lerp(-0.16, 0.42, q * q) * (0.5 + 0.9 * g.run); } else {
      const q = (p - g.duty) / (1 - g.duty), e = ease(q); z = (e - 0.5) * reach; y = Math.sin(Math.PI * Math.pow(q, 0.85)) * hip * (this.walks ? 0.07 : lerp(0.11, 0.22, g.run)); fold = Math.sin(Math.PI * Math.pow(q, 0.7)) * (L.hind ? 0.75 : 1.15) * (this.walks ? 0.55 : 1) + lerp(0.42 * (0.5 + 0.9 * g.run), -0.16, e);
    }
    z = z * mv; y *= mv; fold *= mv;
    // (lying: folded under it; sitting: the hinds folded, the fores straight under the chest; crouching: bent; pawing, or a fore lifted)
    const lie = s.lie, sitF = L.hind ? s.sit : 0;
    let fx = F[0] * (1 + 0.25 * lie), fz = F[2] + z + s.lunge * this.high * 0.6 * (L.hind ? 0.2 : 1) + lie * (L.hind ? 0.42 : 0.12) * hip + sitF * 0.4 * hip - (L.hind ? 0 : s.sit * 0.12 * hip), fy = y + (s.feet ? s.feet[i] : 0) + (!L.hind && L.side > 0 ? s.paw * 0.3 * hip : 0) + (L.hind ? 0 : s.rear * 0.75 * hip) + lie * 0.05 * this.high;
    fold += lie * (L.hind ? -0.95 : 1.9) + sitF * -0.75 + (!L.hind && L.side > 0 ? s.paw * 1.1 : 0) + s.rear * (L.hind ? 0 : 1.1);
    // the body's end of it
    const P = L.on * 12, r = L.r[0], px = out[P] * r[0] + out[P + 1] * r[1] + out[P + 2] * r[2] + out[P + 3], py = out[P + 4] * r[0] + out[P + 5] * r[1] + out[P + 6] * r[2] + out[P + 7], pz = out[P + 8] * r[0] + out[P + 9] * r[1] + out[P + 10] * r[2] + out[P + 11];
    // the ankle, over the foot by how it is folded
    const cf = Math.cos(L.foot.a + fold), sf = Math.sin(L.foot.a + fold), ay = fy - cf * L.foot.l, az = fz - sf * L.foot.l;
    let dy = ay - py, dz = az - pz, d = Math.hypot(dy, dz), a = L.up.l, b = L.low.l; const most = (a + b) * 0.998, least = Math.abs(a - b) + 0.12 * Math.min(a, b);
    const q = clamp(d, least, most), to = Math.atan2(dz, dy), w = Math.acos(clamp((a * a + q * q - b * b) / (2 * a * q), -1, 1));
    // (a hind leg's middle joint gives forward, a fore leg's back)
    const k1 = to + w, k2 = to - w, th = Math.sin(k1) * L.s > Math.sin(k2) * L.s ? k1 : k2, ky = py + Math.cos(th) * a, kz = pz + Math.sin(th) * a;
    const ey = py + Math.cos(to) * q, ez = pz + Math.sin(to) * q, sh = Math.atan2(ez - kz, ey - ky), ox = lerp(px, fx, 0.0) - r[0];
    turned(out, L.b, r, th - L.up.a, ox, py, pz); turned(out, L.b + 1, L.r[1], sh - L.low.a, ox + (fx - F[0]) * 0.5, ky, kz);
    turned(out, L.b + 2, L.r[2], q < d - 1e-4 ? Math.atan2(fz - ez, fy - ey) - L.foot.a : fold, ox + (fx - F[0]), ey, ez); void ph;
  }

  root(out, b, mid, move, rx, ry, rz) { const m = rot(rx, ry, rz, 1), o = b * 12; for (let i = 0; i < 3; i++) { const a = m[i * 3], c = m[i * 3 + 1], d = m[i * 3 + 2]; out[o + i * 4] = a; out[o + i * 4 + 1] = c; out[o + i * 4 + 2] = d; out[o + i * 4 + 3] = mid[i] + move[i] - (a * mid[0] + c * mid[1] + d * mid[2]); } }
  /** Bone b turned about its own joint, on what it hangs from. */
  bone(out, b, rx, ry, rz, k = 1) {
    const P = this.parent[b] * 12, o = b * 12, x = this.at[b * 3], y = this.at[b * 3 + 1], z = this.at[b * 3 + 2], m = rot(rx, ry, rz, k);
    const tx = x - (m[0] * x + m[1] * y + m[2] * z), ty = y - (m[3] * x + m[4] * y + m[5] * z), tz = z - (m[6] * x + m[7] * y + m[8] * z);
    for (let i = 0; i < 3; i++) { const a = out[P + i * 4], c = out[P + i * 4 + 1], d = out[P + i * 4 + 2]; out[o + i * 4] = a * m[0] + c * m[3] + d * m[6]; out[o + i * 4 + 1] = a * m[1] + c * m[4] + d * m[7]; out[o + i * 4 + 2] = a * m[2] + c * m[5] + d * m[8]; out[o + i * 4 + 3] = a * tx + c * ty + d * tz + out[P + i * 4 + 3]; }
  }
}

/** Standing at ease; everything a pose is made of (0 to 1 unless it says so). */
export const REST = {
  t: 0, seed: 0, speed: 0, cycle: 0, effort: 0, slope: 0, roll: 0, turn: 0, shift: 0, crouch: 0, lie: 0, sit: 0, rear: 0, lunge: 0, paw: 0, graze: 0, alert: 0, look: 0, tip: 0, nod: 0, cock: 0, big: 1, jaw: 0, chew: 0, ears: 0, tail: 0, horn: 1, fly: 0,
  trunk: { mouth: 0, reach: 0, up: 0, ground: 0 }, feet: null,
};

const _m = new Float64Array(9);
function rot(x, y, z, k) {
  const a = Math.cos(x), b = Math.sin(x), c = Math.cos(y), d = Math.sin(y), e = Math.cos(z), f = Math.sin(z), m = _m;
  // (about y, then x, then z)
  m[0] = (c * e + d * b * f) * k; m[1] = (d * b * e - c * f) * k; m[2] = d * a * k; m[3] = a * f * k; m[4] = a * e * k; m[5] = -b * k; m[6] = (c * b * f - d * e) * k; m[7] = (d * f + c * b * e) * k; m[8] = c * a * k; return m;
}
function turned(out, b, r, a, ox, y, z) {
  const c = Math.cos(a), s = Math.sin(a), o = b * 12; out[o] = 1; out[o + 1] = 0; out[o + 2] = 0; out[o + 3] = ox; out[o + 4] = 0; out[o + 5] = c; out[o + 6] = -s; out[o + 7] = y - (c * r[1] - s * r[2]); out[o + 8] = 0; out[o + 9] = s; out[o + 10] = c; out[o + 11] = z - (s * r[1] + c * r[2]);
}
