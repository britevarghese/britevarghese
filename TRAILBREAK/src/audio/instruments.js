// The radio's instruments (audio/Radio.js), each worked out in numbers: drums from tuned skins and noise, strings plucked in a loop that loses its highs as it rings (Karplus and Strong 1983), an electric
// piano of one tone bending another (Chowning 1973), saws through a closing filter, a flute of a few partials and breath. Pure: make(name, rate) -> [{ n: the note it is (none: a drum), d: Float32Array }].
const TAU = Math.PI * 2, hz = (n) => 440 * 2 ** ((n - 69) / 12);
const noiseOf = (seed) => { let a = seed | 0 || 1; return () => { a ^= a << 13; a ^= a >>> 17; a ^= a << 5; return (a >>> 0) / 2147483648 - 1; }; };
const room = (rate, s) => new Float32Array(Math.floor(rate * s));
/** A filter of two poles (Simper's state variable one), its corner moved as it runs: f(x, hz, q) -> { lo, band, hi }. */
const filter = (rate) => { let a = 0, b = 0; const o = { lo: 0, band: 0, hi: 0 }; return (x, f, q = 0.7) => { const g = Math.tan(Math.PI * Math.min(0.45, f / rate)), k = 1 / q, a1 = 1 / (1 + g * (g + k)), v3 = x - b, v1 = a1 * a + g * a1 * v3, v2 = b + g * v1; a = 2 * v1 - a; b = 2 * v2 - b; o.lo = v2; o.band = v1; o.hi = x - k * v1 - v2; return o; }; };
/** A saw without the harsh edge its corners would give (a polynomial smooths each step). */
const saw = (rate, f, phase = 0) => { let p = phase; return (bend = 1) => { const dt = (f * bend) / rate; p += dt; if (p >= 1) p -= 1; let y = 2 * p - 1; if (p < dt) { const t = p / dt; y -= t + t - t * t - 1; } else if (p > 1 - dt) { const t = (p - 1) / dt; y -= t * t + t + t + 1; } return y; }; };
/** Brought to a height, its ends without a click. */
const done = (d, rate, high = 0.9, tail = 0.02) => { let m = 1e-6; for (const x of d) { const a = Math.abs(x); if (a > m) m = a; } const n = d.length, e = Math.min(n, Math.floor(tail * rate)); for (let i = 0; i < n; i++) d[i] *= (high / m) * (i > n - e ? (n - i) / e : 1); return d; };

/** A plucked string: bright 0 to 1 (the plectrum), ring (s) how long, at: where along it is plucked, wound: how fast its highs go. */
function string(rate, n, { s = 3, bright = 0.6, ring = 3, at = 0.18, damp = 0.35, seed = 7, second = 0 }) {
  const f = hz(n), out = room(rate, s), one = (f, amp, sd) => {
    const L = rate / f - 0.5 - 0, N = Math.floor(L), fr = L - N, buf = new Float32Array(N + 2), w = noiseOf(sd * 977 + n), g = 0.001 ** (1 / (f * ring)), ap = (1 - fr) / (1 + fr); let lp = 0; const e = new Float32Array(N); for (let i = 0; i < N; i++) { lp += (w() - lp) * (0.12 + 0.86 * bright); e[i] = lp; }
    // (plucked at a place: what has a node there is not heard)
    const c = Math.max(1, Math.floor(N * at)); let mean = 0; for (let i = 0; i < N; i++) { buf[i] = e[i] - e[(i - c + N) % N]; mean += buf[i]; } for (let i = 0; i < N; i++) buf[i] -= mean / N; let k = 0, last = 0, x1 = 0, y1 = 0;
    for (let i = 0; i < out.length; i++) { const x = buf[k]; const y = g * (x * (1 - damp / 2) + last * (damp / 2)); last = x; const z = ap * y + x1 - ap * y1; x1 = y; y1 = z; buf[k] = z; k = k + 1 >= N ? 0 : k + 1; out[i] += x * amp; }
  }; one(f, 1, seed); if (second) one(f * 2 ** (second / 1200), 0.8, seed + 5); return out;
}
/** What the wood of a body answers: a few broad notes of its own. */
const body = (d, rate, modes, dry = 1) => { const F = modes.map(() => filter(rate)); for (let i = 0; i < d.length; i++) { const x = d[i]; let y = x * dry; modes.forEach(([f, q, g], m) => { y += (F[m](x, f, q).band / q) * g; }); d[i] = y; } return d; };
const skin = (rate, s, f0, f1, drop, ring, click = 0) => { const d = room(rate, s), w = noiseOf(91); let p = 0; for (let i = 0; i < d.length; i++) { const t = i / rate; p += (f1 + (f0 - f1) * Math.exp(-t / drop)) / rate; d[i] = Math.sin(TAU * p) * Math.exp(-t / ring) * Math.min(1, t * 900) + click * w() * Math.exp(-t / 0.004); } return d; };
const hiss = (rate, s, lo, hi, ring, up = 0.001, seed = 5) => { const d = room(rate, s), w = noiseOf(seed), A = filter(rate), B = filter(rate); for (let i = 0; i < d.length; i++) { const t = i / rate; d[i] = B(A(w(), lo).hi, hi).lo * Math.exp(-t / ring) * Math.min(1, t / up); } return d; };
const metal = (rate, s, ring, base = 420, seed = 3) => { const d = room(rate, s), w = noiseOf(seed), P = [1, 1.342, 1.5, 2.13, 2.57, 3.19, 4.07, 5.43].map((k) => [k * base, Math.abs(w())]), H = filter(rate); for (let i = 0; i < d.length; i++) { const t = i / rate; let x = 0; for (const [f, p] of P) x += Math.sin(TAU * (f * t + p) + 2.6 * Math.sin(TAU * (f * 1.483 * t))); d[i] = H(x / 8 + 0.35 * w(), 5200).hi * Math.exp(-t / ring) * Math.min(1, t * 1500); } return d; };
const add = (a, b, k = 1) => { for (let i = 0; i < Math.min(a.length, b.length); i++) a[i] += b[i] * k; return a; };
const drive = (d, k) => { for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] * k); return d; };

/** Saws (their detunings, cents), through a filter that opens to `open` and closes to `shut` Hz in `close` s. */
const saws = (rate, n, { s, cents, open, shut, close, q = 0.8, up = 0.004, ring = 9, sub = 0, shake = 0, square = 0 }) => { const f = hz(n), O = cents.map((c, i) => saw(rate, f * 2 ** (c / 1200), (i * 0.37) % 1)), d = room(rate, s), F = filter(rate), G = filter(rate); let half = 0; const v = square ? saw(rate, f, 0.5) : null, u = square ? saw(rate, f, 0) : null;
  for (let i = 0; i < d.length; i++) { const t = i / rate, bend = shake ? 1 + shake * Math.min(1, Math.max(0, t - 0.25) * 2.5) * Math.sin(TAU * 5.3 * t) : 1; let x = 0; for (const o of O) x += o(bend); x /= Math.sqrt(O.length); if (square) x += square * (u(bend) - v(bend)); half += f / 2 / rate; if (sub) x += sub * Math.sin(TAU * half * 2); const c = shut + (open - shut) * Math.exp(-t / close); d[i] = G(F(x, c, q).lo, c * 1.6, 0.6).lo * Math.min(1, t / up) * Math.exp(-t / ring); } return d; };

const every = (from, to, by) => { const L = []; for (let n = from; n <= to; n += by) L.push(n); return L; };
/** Each: the notes it is made at (those between are these, a little faster or slower), how it is made, how loud it goes into the mix, how much of it into the room about it (wet), how long it dies away let go (off, s), whether it goes round. */
export const INSTRUMENTS = {
  kick: { gain: 0.95, make: (r) => drive(skin(r, 0.42, 190, 46, 0.032, 0.13, 0.25), 1.6) },
  softkick: { gain: 0.8, make: (r) => skin(r, 0.35, 120, 50, 0.03, 0.1, 0.06) },
  tom: { gain: 0.75, wet: 0.3, notes: [44, 48, 51], make: (r, n) => skin(r, 0.55, hz(n) * 1.7, hz(n), 0.05, 0.17, 0.12) },
  gated: { gain: 0.62, wet: 0.12, make: (r) => { const d = add(skin(r, 0.34, 330, 178, 0.02, 0.09, 0), hiss(r, 0.34, 900, 7500, 0.05, 0.001, 11), 1.1), w = noiseOf(77), F = filter(r); for (let i = 0; i < d.length; i++) { const t = i / r; d[i] += F(w(), 2300, 0.6).band * 0.34 * (t < 0.2 ? 1 - t : Math.max(0, 1 - (t - 0.2) * 14) * 0.8); } return d; } },
  snare: { gain: 0.6, wet: 0.08, make: (r) => add(add(skin(r, 0.26, 290, 205, 0.012, 0.06, 0.2), skin(r, 0.26, 420, 335, 0.01, 0.035, 0), 0.5), hiss(r, 0.26, 1500, 9500, 0.062, 0.0008, 21), 1.2) },
  brush: { gain: 0.34, wet: 0.1, make: (r) => add(hiss(r, 0.3, 1400, 6500, 0.075, 0.014, 31), hiss(r, 0.3, 350, 1100, 0.03, 0.004, 32), 0.6) },
  rim: { gain: 0.42, wet: 0.14, make: (r) => add(add(skin(r, 0.12, 500, 470, 0.01, 0.022, 0.15), skin(r, 0.12, 1720, 1700, 0.01, 0.012, 0), 0.6), hiss(r, 0.12, 2000, 7000, 0.02, 0.0006, 41), 0.35) },
  hat: { gain: 0.26, make: (r) => metal(r, 0.12, 0.028) }, softhat: { gain: 0.24, make: (r) => add(metal(r, 0.12, 0.022, 370), hiss(r, 0.12, 4000, 8000, 0.03, 0.002, 51), 0.8) },
  ride: { gain: 0.24, make: (r) => metal(r, 0.9, 0.3, 510, 9) }, crash: { gain: 0.3, wet: 0.25, make: (r) => add(metal(r, 2, 0.6, 330, 13), hiss(r, 2, 3000, 11000, 0.5, 0.004, 61), 0.8) },
  shaker: { gain: 0.24, make: (r) => hiss(r, 0.12, 4200, 9500, 0.026, 0.016, 71) },
  tabla: { gain: 0.5, wet: 0.2, notes: [60, 64], make: (r, n) => { const d = room(r, 0.6), f = hz(n), w = noiseOf(81); for (let i = 0; i < d.length; i++) { const t = i / r; let x = 0; [[1, 0.5, 0.2], [2, 1, 0.16], [3, 0.65, 0.11], [4.02, 0.3, 0.07], [5.05, 0.18, 0.05]].forEach(([k, a, g]) => { x += a * Math.sin(TAU * f * k * t) * Math.exp(-t / g); }); d[i] = x + 0.5 * w() * Math.exp(-t / 0.003); } return d; } },
  tick: { gain: 0.34, wet: 0.12, notes: [62], make: (r, n) => add(skin(r, 0.1, hz(n) * 2.1, hz(n) * 2, 0.01, 0.014, 0.3), hiss(r, 0.1, 900, 5200, 0.014, 0.0006, 82), 0.9) },
  bayan: { gain: 0.62, wet: 0.12, make: (r) => { const d = room(r, 0.7), w = noiseOf(83); let p = 0; for (let i = 0; i < d.length; i++) { const t = i / r, f = 74 + 34 * Math.min(1, t / 0.12) * Math.exp(-Math.max(0, t - 0.12) / 0.4); p += f / r; d[i] = (Math.sin(TAU * p) + 0.3 * Math.sin(TAU * 2 * p)) * Math.exp(-t / 0.2) * Math.min(1, t * 400) + 0.12 * w() * Math.exp(-t / 0.006); } return d; } },
  synthbass: { gain: 0.5, off: 0.05, notes: every(30, 58, 4), make: (r, n) => drive(saws(r, n, { s: 1.1, cents: [-6, 5], open: 1500, shut: 260, close: 0.11, q: 1.5, ring: 0.8, sub: 0.7 }), 0.9) },
  reese: { gain: 0.5, off: 0.05, notes: every(27, 49, 4), make: (r, n) => drive(saws(r, n, { s: 2.2, cents: [-22, 0, 19], open: 620, shut: 420, close: 0.5, q: 0.9, up: 0.01, sub: 0.9 }), 1.3) },
  double: { gain: 0.66, off: 0.09, notes: every(28, 58, 5), make: (r, n) => body(string(r, n, { s: 2.6, bright: 0.12, ring: 2.2, at: 0.3, damp: 0.75, seed: 17 }), r, [[95, 2.5, 0.8], [210, 3, 0.35]]) },
  pad: { gain: 0.34, wet: 0.45, off: 0.4, notes: every(52, 80, 5), make: (r, n) => saws(r, n, { s: 3.4, cents: [-13, -7, 0, 6, 12], open: 700, shut: 1500, close: 1.1, q: 0.6, up: 0.32 }) },
  pluck: { gain: 0.3, wet: 0.32, off: 0.08, notes: every(64, 100, 6), make: (r, n) => saws(r, n, { s: 0.7, cents: [-5, 6], open: 4200, shut: 500, close: 0.07, q: 1.2, ring: 0.2 }) },
  stab: { gain: 0.3, wet: 0.3, off: 0.05, notes: every(54, 80, 5), make: (r, n) => saws(r, n, { s: 0.45, cents: [-12, 0, 11], open: 3800, shut: 700, close: 0.08, q: 1.1, ring: 0.2 }) },
  lead: { gain: 0.36, wet: 0.36, off: 0.12, notes: every(66, 96, 5), make: (r, n) => saws(r, n, { s: 2.6, cents: [-7, 7], open: 5200, shut: 2000, close: 0.35, q: 1, up: 0.012, shake: 0.0055, square: 0.3 }) },
  guitar: { gain: 0.5, wet: 0.16, off: 0.12, notes: every(40, 86, 5), make: (r, n) => body(string(r, n, { s: 2.8, bright: 0.72, ring: Math.max(0.9, 3.6 - (n - 40) * 0.05), at: 0.16, damp: 0.42, seed: 27 }), r, [[104, 3, 0.5], [205, 4, 0.45], [420, 4, 0.2]], 0.9) },
  slide: { gain: 0.36, wet: 0.36, off: 0.16, notes: every(62, 86, 5), make: (r, n) => { const a = string(r, n, { s: 3.4, bright: 0.5, ring: 5, at: 0.24, damp: 0.3, seed: 37 }), d = room(r, 3), F = filter(r); let p = 0; for (let i = 0; i < d.length; i++) { const t = i / r; p += 1 + 0.007 * Math.min(1, Math.max(0, t - 0.2) * 3) * Math.sin(TAU * 5 * t); const k = Math.floor(p), x = a[k] + (a[k + 1] - a[k]) * (p - k); d[i] = F(Math.tanh(x * 3.2 * Math.min(1, t * 60 + 0.1)), 2600, 0.7).lo; } return d; } },
  santoor: { gain: 0.36, wet: 0.4, off: 0.5, notes: every(60, 96, 6), make: (r, n) => string(r, n, { s: 2.2, bright: 0.9, ring: 1.9, at: 0.1, damp: 0.3, seed: 47, second: 5 }) },
  drone: { gain: 0.34, wet: 0.3, off: 0.8, notes: every(48, 66, 6), make: (r, n) => { const d = room(r, 5), f = hz(n); for (let h = 1; h <= 26 && f * h < r * 0.42; h++) { const w = TAU * f * h / r, rise = 0.05 + h * 0.045, a = (h === 1 ? 0.8 : 1) / h ** 0.75; for (let i = 0; i < d.length; i++) { const t = i / r; d[i] += Math.sin(w * i + h * h) * a * Math.exp(-t / (2.6 / (1 + h * 0.05))) * (0.35 + 0.65 * Math.min(1, t / rise) * Math.exp(-Math.max(0, t - rise) / 0.8)) * Math.min(1, t * 200); } } return d; } },
  flute: { gain: 0.42, wet: 0.42, off: 0.12, notes: every(66, 92, 5), make: (r, n) => { const d = room(r, 4), f = hz(n), w = noiseOf(57), A = filter(r), B = filter(r); let p = 0; for (let i = 0; i < d.length; i++) { const t = i / r, v = Math.min(1, Math.max(0, t - 0.28) * 2) * Math.sin(TAU * 5.1 * t); p += (f * (1 + 0.006 * v - 0.02 * Math.exp(-t / 0.03))) / r; const a = Math.min(1, t / 0.07) * (1 + 0.12 * v), x = w(); d[i] = a * (Math.sin(TAU * p) + 0.3 * Math.sin(TAU * 2 * p) + 0.13 * Math.sin(TAU * 3 * p) + 0.03 * Math.sin(TAU * 4 * p)) + (0.1 + 0.5 * Math.exp(-t / 0.045)) * (A(x, f, 5).band * 0.5 + B(x, f * 2.02, 3).band * 0.4) * Math.min(1, t / 0.015); } return d; } },
  keys: { gain: 0.44, wet: 0.24, off: 0.18, notes: every(54, 90, 5), make: (r, n) => { const d = room(r, 3.6), f = hz(n), ring = Math.max(0.7, 2.4 - (n - 54) * 0.04); for (let i = 0; i < d.length; i++) { const t = i / r, m = Math.sin(TAU * f * t) * (0.95 * Math.exp(-t / 0.5) + 0.18), y = Math.sin(TAU * f * 14 * t) * 0.16 * Math.exp(-t / 0.045); d[i] = Math.sin(TAU * f * t + m + y) * Math.exp(-t / ring) * Math.min(1, t * 500) * (1 + 0.07 * Math.sin(TAU * 4.6 * t)); } return d; } },
  dustnoise: { gain: 0.05, round: true, make: (r) => { const d = room(r, 6), w = noiseOf(67), A = filter(r), B = filter(r); let k = 0, pop = 0; for (let i = 0; i < d.length; i++) { if (--k < 0) { k = Math.floor((0.03 + 0.4 * Math.abs(w())) * r); pop = w() * 1.6; } pop *= 0.86; d[i] = B(A(w() * 0.16 + pop, 500).hi, 6500).lo; } return d; } },
};
/** Which instruments a station plays. */
export const BANDS = {
  coast: ['kick', 'gated', 'hat', 'tom', 'crash', 'synthbass', 'pad', 'pluck', 'lead'], dust: ['softkick', 'brush', 'shaker', 'double', 'guitar', 'slide'], monsoon: ['drone', 'tabla', 'tick', 'bayan', 'shaker', 'santoor', 'flute', 'double'],
  redline: ['kick', 'snare', 'hat', 'ride', 'crash', 'reese', 'pad', 'stab', 'lead', 'pluck'], slow: ['softkick', 'rim', 'softhat', 'double', 'keys', 'flute', 'dustnoise'],
};
/** An instrument, all its notes: [{ n, d }]. */
export const make = (name, rate) => { const I = INSTRUMENTS[name]; return (I.notes || [null]).map((n) => ({ n, d: done(I.make(rate, n), rate) })); };
/** The room about it: how it answers a clap, two ears ([left, right], s long). */
export const answer = (rate, s = 1.7) => [101, 202].map((seed) => { const d = room(rate, s), w = noiseOf(seed), F = filter(rate); for (let i = Math.floor(0.012 * rate); i < d.length; i++) { const t = i / rate; d[i] = F(w(), 6500 * Math.exp(-t / 0.7) + 700).lo * Math.exp(-t / (s / 5.2)) * 0.05; } return d; });
