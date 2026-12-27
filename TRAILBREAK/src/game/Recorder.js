// The last two minutes, kept for the replay (ui/Replay.js): where every truck near was, thirty times a second, and how its wheels stood.
// Only numbers, in one ring of them made once: nothing is allotted while the game runs, and the oldest is written over by the newest.
//
//   actors   who can be seen in it: { id, model, spec, kind }, met as they come near; slot 0 is always the player's own
//   a frame  its time, then for each actor's slot: there or not, x y z, the quaternion, and each wheel's height, turn and steer, throttle,
//            revs and what is lit
export const RATE = 30, SECONDS = 120, SLOTS = 10;
const PER = 1 + 3 + 4 + 12 + 4;                              // there, place, quaternion, wheels, [throttle, revs, lit, speed]
const LIT = 1, BRAKE = 2, REVERSE = 4;
const N = RATE * SECONDS;

export class Recorder {
  /** slots: how many can be seen at once; own: whether the first is always the player's (else a film of what passes: the traffic). */
  constructor({ slots = SLOTS, own = true } = {}) { this.slots = slots; this.own = own; this.data = null; this.times = new Float64Array(N); this.cuts = new Uint8Array(N); this.clear(); }

  clear() { this.head = 0; this.count = 0; this.t = 0; this.due = 0; this.actors = new Array(this.slots).fill(null); this.last = null; }

  /** How long it goes back (s), and from when to when. */
  get length() { return this.count > 1 ? this.end - this.start : 0; }
  get start() { return this.count ? this.times[(this.head - this.count + N) % N] : 0; }
  get end() { return this.count ? this.times[(this.head - 1 + N) % N] : 0; }

  /**
   * A moment on. list(): who is about now, the player's own first: [{ id, model, spec, pos: { x, y, z }, quat: { x, y, z, w }, wh: [[z, angle, steer] x 4], thr, rpm, lit, brake, back, speed }], asked for only when a frame is due.
   */
  tick(dt, list) {
    this.t += dt; this.due -= dt; if (this.due > 1e-6) return false; this.due = Math.max(0, this.due + 1 / RATE);
    const L = list(), S = this.slots, me = this.own ? L[0] : null; if (this.own && !me) return false;
    this.data ||= new Float32Array(N * S * PER);
    // (the player's in another truck, or that built anew: another film)
    if (me && this.actors[0] && this.actors[0].model !== me.model) this.clear();
    const f = this.head, D = this.data; this.times[f] = this.t; D.fill(0, f * S * PER, (f + 1) * S * PER);
    // (put somewhere else in one go: a cut, nothing drawn between)
    const was = this.last; this.cuts[f] = me ? +(!was || Math.hypot(me.pos.x - was.x, me.pos.z - was.z) > 6 + Math.abs(me.speed || 0) * 0.2) : 0; if (me) this.last = { x: me.pos.x, z: me.pos.z };
    for (let i = 0; i < L.length; i++) { const s = i || !me ? this.slot(L[i]) : 0; if (s < 0) continue; this.actors[s] ||= { id: L[i].id, model: L[i].model, spec: L[i].spec, seen: 0 }; this.actors[s].seen = this.t; this.write(D, (f * S + s) * PER, L[i]); }
    this.head = (f + 1) % N; this.count = Math.min(N, this.count + 1); return true;
  }

  /** Whose place in a frame a truck has: its own, a free one, or that of one not seen for as long as the film is; -1: none left. */
  slot(a) {
    let free = -1; for (let s = this.own ? 1 : 0; s < this.slots; s++) { const A = this.actors[s]; if (A && A.id === a.id && A.model === a.model) return s; if (free < 0 && (!A || this.t - A.seen > SECONDS)) free = s; }
    if (free >= 0) this.actors[free] = null; return free;
  }

  write(D, o, a) {
    D[o] = 1; D[o + 1] = a.pos.x; D[o + 2] = a.pos.y; D[o + 3] = a.pos.z; D[o + 4] = a.quat.x; D[o + 5] = a.quat.y; D[o + 6] = a.quat.z; D[o + 7] = a.quat.w;
    if (a.wh) for (let w = 0; w < 4; w++) for (let k = 0; k < 3; k++) D[o + 8 + w * 3 + k] = a.wh[w][k];
    D[o + 20] = a.thr || 0; D[o + 21] = a.rpm || 0; D[o + 22] = (a.lit ? LIT : 0) | (a.brake ? BRAKE : 0) | (a.back ? REVERSE : 0); D[o + 23] = a.speed || 0;
  }

  /** The frame at or before time t: its place in the ring. */
  frameAt(t) {
    let lo = 0, hi = this.count - 1; const at = (i) => (this.head - this.count + i + N * 2) % N;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (this.times[at(m)] <= t) lo = m; else hi = m - 1; } return [lo, at(lo), at(Math.min(this.count - 1, lo + 1))];
  }

  /** Actor s at time t into out: { on, pos, quat, wh, thr, rpm, lit, brake, back, speed, vel }, between the two frames about it; on false: not there. */
  sample(s, t, out = {}) {
    if (!this.count) { out.on = false; return out; }
    const [, a, b] = this.frameAt(t), D = this.data, S = this.slots, p = (a * S + s) * PER, cut = this.cuts[b] && a !== b, q = cut ? p : (b * S + s) * PER; out.on = D[p] > 0; if (!out.on) return out;
    const gap = this.times[b] - this.times[a], k = a === b || cut || !D[q] ? 0 : Math.min(1, Math.max(0, (t - this.times[a]) / gap)), mix = (i) => D[p + i] + (D[q + i] - D[p + i]) * k;
    (out.pos ||= [0, 0, 0]).forEach((_, i) => { out.pos[i] = mix(1 + i); });
    // (the shorter way round)
    let dot = 0; for (let i = 0; i < 4; i++) dot += D[p + 4 + i] * D[q + 4 + i]; const sg = dot < 0 ? -1 : 1, Q = (out.quat ||= [0, 0, 0, 1]); let l = 0;
    for (let i = 0; i < 4; i++) { Q[i] = D[p + 4 + i] + (D[q + 4 + i] * sg - D[p + 4 + i]) * k; l += Q[i] * Q[i]; } l = Math.sqrt(l) || 1; for (let i = 0; i < 4; i++) Q[i] /= l;
    const wh = (out.wh ||= [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]); for (let w = 0; w < 4; w++) for (let i = 0; i < 3; i++) wh[w][i] = mix(8 + w * 3 + i);
    out.thr = mix(20); out.rpm = mix(21); out.speed = mix(23); const m = D[p + 22]; out.lit = !!(m & LIT); out.brake = !!(m & BRAKE); out.back = !!(m & REVERSE);
    const V = (out.vel ||= [0, 0, 0]); for (let i = 0; i < 3; i++) V[i] = k || (!cut && a !== b && D[q]) ? (D[q + 1 + i] - D[p + 1 + i]) / Math.max(1e-3, gap) : 0; return out;
  }

  /** When, between t0 and t1, the player's own was put somewhere else in one go. */
  cutsBetween(t0, t1) { const out = []; for (let i = 1; i < this.count; i++) { const f = (this.head - this.count + i + N) % N; if (this.cuts[f] && this.times[f] > t0 && this.times[f] < t1) out.push(this.times[f]); } return out; }
}
