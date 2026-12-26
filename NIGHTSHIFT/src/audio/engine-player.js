// VETTA: engines as they were recorded. An AudioWorklet that plays through real recordings of an engine being revved and driven,
// at the engine speed the car has now, a stretch at a time.
//
// (Before, twelve 0.8 s loops of one constant pitch each were crossfaded. A loop that short, evened out and held at one pitch, is a
// hum, idling and pulling alike, however good the recording. Nothing is looped here.)
//
// For each recording it's known how fast the engine turned at every moment (tools/sounds/build_engines.py). The player goes along the
// recording like a tape, a little faster or slower so that the revs come out exactly right; when the recording has moved more than a
// few per cent away from what the car does, it goes on at another place where the engine turned at the right speed, pulling or on the
// overrun as the car is. It joins the two where the waves fit best, within half a turn of the engine, over about one working cycle:
// no click, no beat, and never the same stretch twice running.
//
// All players of a page share one bank of recordings (the scope of a worklet is one for the page).

const BANK = new Map();
const LO = 6;                 // the joining is worked out on every sixth sample
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** pcm: Float32Array at sr; hop: samples between two entries of rpm / cls; cls: 0 overrun, 1 pulling; seg: number of the stretch. */
export function makeBank(d) {
  const n = d.rpm.length, sr = d.sr, hop = d.hop;
  // a blurred, thinned copy to find where two places fit together
  const lo = new Float32Array(Math.ceil(d.pcm.length / LO)); let a = 0, b = 0; const k = 1 - Math.exp(-2 * Math.PI * 900 / sr);
  for (let i = 0; i < d.pcm.length; i++) { a += (d.pcm[i] - a) * k; b += (a - b) * k; if (i % LO === 0) lo[i / LO] = b; }
  // the places in order of engine speed, for each class; and how long one can stay there before the revs have run away
  const by = [[], []], run = new Float32Array(n);
  for (let i = n - 1; i >= 0; i--) {
    let j = i; const lim = Math.min(n, i + Math.round(1.2 * sr / hop));
    while (j < lim && d.seg[j] === d.seg[i] && d.cls[j] === d.cls[i] && Math.abs(Math.log(d.rpm[j] / d.rpm[i])) < 0.07) j++;
    run[i] = (j - i) * hop / sr;
    if (run[i] > 0.1) by[d.cls[i]].push(i);
  }
  for (const L of by) L.sort((p, q) => d.rpm[p] - d.rpm[q]);
  if (!by[0].length) by[0] = by[1]; if (!by[1].length) by[1] = by[0];
  const one = by[0] === by[1];
  return { ...d, lo, by, run, one, min: by.map((L) => d.rpm[L[0]]), max: by.map((L) => d.rpm[L[L.length - 1]]) };
}

export class Tape {
  constructor(rate, seed = 7) { this.sr = rate; this.B = null; this.seed = seed; this.rpm = 900; this.load = 0; this.cls = 0; this.stats = { joins: 0, fit: 0 }; this.reset(); }
  reset() { this.pos = -1; this.old = -1; this.fade = 0; this.fadeN = 1; this.held = 0; this.last = new Float32Array(6).fill(-1e9); this.lastI = 0; this.slope = 0; }
  use(bank, cyl) { if (this.B === bank) return; this.B = bank; this.cyl = cyl; this.reset(); }
  rnd() { this.seed = (this.seed * 1664525 + 1013904223) >>> 0; return this.seed / 4294967296; }
  at(pos) { const B = this.B, x = pos / B.hop, i = clamp(x | 0, 0, B.rpm.length - 2), f = clamp(x - i, 0, 1); return B.rpm[i] * (1 - f) + B.rpm[i + 1] * f; }
  // another place with the engine turning as it does now
  pick(rpm, cls) {
    const B = this.B, L = B.by[cls], n = L.length; let lo = 0, hi = n - 1;
    const r = clamp(rpm, B.min[cls], B.max[cls]); while (lo < hi) { const m = (lo + hi) >> 1; if (B.rpm[L[m]] < r) lo = m + 1; else hi = m; }
    // (everything about as near as the nearest there is: where the revs fall between two recorded speeds only the one nearest place was left, and it went back to
    // the same thirtieth of a second over and over: a buzz)
    const near = Math.min(Math.abs(Math.log(B.rpm[L[lo]] / r)), lo > 0 ? Math.abs(Math.log(B.rpm[L[lo - 1]] / r)) : 9), tol = Math.max(0.045, near + 0.012), r0 = r * Math.exp(-tol), r1 = r * Math.exp(tol);
    const find = (v) => { let a = 0, b = n; while (a < b) { const m = (a + b) >> 1; if (B.rpm[L[m]] < v) a = m + 1; else b = m; } return a; }; let w0 = find(r0), w1 = Math.max(w0, find(r1) - 1);
    if (w0 >= n) w0 = w1 = n - 1; let best = L[lo], bc = 1e9; const N = Math.min(28, w1 - w0 + 1);
    for (let k = 0; k < N; k++) {
      const i = L[w0 + Math.floor(this.rnd() * (w1 - w0 + 1))], p = i * B.hop;
      let c = Math.abs(Math.log(B.rpm[i] / r)) * 7 - Math.min(B.run[i], 0.8) * 1.4;
      // a stretch that goes the way the car's revs are going lasts longest
      const j = Math.min(B.rpm.length - 1, i + 10); if (B.seg[j] === B.seg[i]) c += Math.min(0.8, Math.abs(Math.log(B.rpm[j] / B.rpm[i]) * B.sr / (B.hop * 10) - this.slope) * 0.6);
      for (let q = 0; q < 6; q++) if (Math.abs(this.last[q] - p) < B.sr * 0.3) c += q === (this.lastI + 5) % 6 ? 1.6 : 0.8;
      if (c < bc) { bc = c; best = i; }
    }
    return best * B.hop;
  }
  // where, within half a working cycle of it, does the new place carry on the old one's wave?
  fit(from, to, rpm) {
    const B = this.B, lo = B.lo, r0 = this.at(from), r1 = this.at(to), cyc = 120 / rpm * B.sr, s0 = rpm / r0, s1 = rpm / r1;
    const N = 72, st = cyc / N, half = cyc * 0.5, M = 56; let best = 0, bv = -2;
    let ea = 1e-9; const a = this._a || (this._a = new Float32Array(N));
    for (let k = 0; k < N; k++) { const x = (from + k * st * s0) / LO, i = x | 0; const v = i + 1 < lo.length ? lo[i] + (lo[i + 1] - lo[i]) * (x - i) : 0; a[k] = v; ea += v * v; }
    const score = (o) => { let c = 0, e = 1e-9; for (let k = 0; k < N; k++) { const x = (to + o + k * st * s1) / LO, i = x | 0; if (i < 0 || i + 1 >= lo.length) return -2; const v = lo[i] + (lo[i + 1] - lo[i]) * (x - i); c += v * a[k]; e += v * v; } return c / Math.sqrt(e * ea); };
    for (let m = 0; m <= M; m++) { const o = -half + 2 * half * m / M, v = score(o); if (v > bv) { bv = v; best = o; } }
    let d = half / M; for (let q = 0; q < 4; q++) { const u = score(best - d), v = score(best + d); if (u > bv) { bv = u; best -= d; } if (v > bv) { bv = v; best += d; } d *= 0.5; }
    this.stats.joins++; this.stats.fit += bv; return Math.max(0, to + best);
  }
  jump(rpm, must = true) {
    const to = this.pick(rpm, this.cls);
    // (nowhere nearer to the right speed than here: on as it is, a little quicker or slower)
    if (!must && Math.abs(Math.log(this.B.rpm[Math.min(this.B.rpm.length - 1, (to / this.B.hop) | 0)] / rpm)) > Math.abs(Math.log(this.at(this.pos) / rpm)) - 0.025) return;
    this.last[this.lastI++ % 6] = to;
    if (this.pos < 0) { this.pos = to; this.fade = 0; return; }
    this.old = this.pos; this.pos = this.fit(this.pos, to, rpm);
    this.fadeN = this.fade = Math.round(clamp(120 / rpm, 0.014, 0.05) * this.sr); this.held = 0;
  }
  /** Fills out (added to what's there) with n samples; rpm and load are where they should be at the end of them. */
  render(out, n, rpmT, loadT, gain) {
    const B = this.B; if (!B) return false; const pcm = B.pcm, k = B.sr / this.sr, r0 = this.rpm, aS = 1 - Math.exp(-n / this.sr / 0.018);
    this.rpm += (rpmT - this.rpm) * aS; this.load += (loadT - this.load) * aS; const rpm = Math.max(120, this.rpm), dt = n / this.sr;
    this.slope += (clamp(Math.log(rpm / Math.max(120, r0)) / dt, -4, 4) - this.slope) * Math.min(1, dt / 0.08);
    const cls = B.one ? this.cls : this.load > 0.3 ? 1 : this.load < 0.12 ? 0 : this.cls, turned = cls !== this.cls; this.cls = cls;
    if (this.pos < 0) this.jump(rpm);
    if (this.fade <= 0) {
      const i = clamp((this.pos / B.hop) | 0, 0, B.rpm.length - 1), r = B.rpm[i], q = Math.abs(Math.log(rpm / r)), end = (this.pos + 0.05 * B.sr) >= pcm.length || B.seg[Math.min(B.seg.length - 1, i + Math.ceil(0.06 * B.sr / B.hop))] !== B.seg[i];
      const out = rpm > B.max[cls] ? r < B.max[cls] * 0.93 : rpm < B.min[cls] ? r > B.min[cls] * 1.07 : q > 0.075;   // (faster than it was ever recorded: near its fastest, played quicker)
      const least = Math.max(0.05, 240 / rpm); const wrong = turned || (B.cls[i] !== cls && !B.one); if (end || (this.held > least && wrong)) this.jump(rpm); else if ((this.held > least && out) || (out && q > 0.25)) this.jump(rpm, false);
    }
    const v0 = rpm / this.at(this.pos) * k, v1 = this.fade > 0 ? rpm / this.at(this.old) * k : 0, N = pcm.length - 3; let p = this.pos, o = this.old, f = this.fade; const fn = this.fadeN;
    const rd = (x) => { if (x >= N) return 0; const i = x | 0, t = x - i, a = i > 0 ? pcm[i - 1] : 0, b = pcm[i], c = pcm[i + 1], d = pcm[i + 2]; return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); };
    for (let s = 0; s < n; s++) {
      let y = rd(p); p += v0;
      if (f > 0) { const w = 0.5 + 0.5 * Math.cos(Math.PI * f / fn); y = y * w + rd(o) * (1 - w); o += v1; f--; }
      out[s] += y * gain;
    }
    this.pos = p; this.old = o; this.fade = f; this.held += dt; return true;
  }
}

if (typeof registerProcessor === 'function') {
  registerProcessor('vetta-engine', class extends AudioWorkletProcessor {
    static get parameterDescriptors() { return [{ name: 'rpm', defaultValue: 900, minValue: 0, maxValue: 24000, automationRate: 'k-rate' }, { name: 'load', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' }, { name: 'gain', defaultValue: 1, minValue: 0, maxValue: 4, automationRate: 'k-rate' }]; }
    constructor(o) { super(); this.T = new Tape(sampleRate, 11 + ((o?.processorOptions?.seed || 0) * 7919) % 100000); this.want = null; this.on = true;
      this.port.onmessage = ({ data: m }) => { if (m.bank) { if (!BANK.has(m.bank.name)) BANK.set(m.bank.name, makeBank(m.bank)); } else if (m.use !== undefined) this.want = m; else if (m.end) this.on = false; }; }
    process(_, outs, P) {
      const out = outs[0][0], w = this.want; if (!out) return this.on;
      if (w && this.T.name !== w.use && BANK.has(w.use)) { this.T.use(BANK.get(w.use)); this.T.name = w.use; }
      if (P.gain[0] > 1e-4) this.T.render(out, out.length, P.rpm[0] * (w?.scale || 1), P.load[0], P.gain[0]);
      return this.on;
    }
  });
}
