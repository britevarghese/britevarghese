// The town goes on learning. What tools/brain/will.py and overtake.py taught people before the game ever left the house, this goes on with on the player's own computer: the same kind of lessons (deep Q-learning for what to
// do on the way, right or wrong for overtaking), out of what really happened in this player's game - how often there was a tea stall, a shop open, a friend; how far one gets in the while between two thoughts; which
// overtaking came off. Nothing leaves the computer. And nothing gets worse: a new set of weights has to sit the same exam as the old one, and is only taken if it does better (exam, Learner.will, Learner.pass).
// Plain arithmetic, no page needed: LearnWorker.js runs it beside the game, tools/dev/learns.mjs in the open.
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ---- a small network: layers n, all weights in one row (each layer's, row by row, then its biases), tanh inside
export function unpack({ n, k, w }) { const b = atob(w), P = new Float32Array(b.length / 2); for (let i = 0; i < P.length; i++) { const v = b.charCodeAt(i * 2) | (b.charCodeAt(i * 2 + 1) << 8); P[i] = (v > 32767 ? v - 65536 : v) / 32767 * k; } return { n, P }; }
export function pack({ n, P }) { let k = 1e-6; for (const v of P) k = Math.max(k, Math.abs(v)); let s = ''; for (const v of P) { const q = Math.round(v / k * 32767) & 65535; s += String.fromCharCode(q & 255, q >> 8); } return { n, k, w: btoa(s) }; }
class Net {
  constructor({ n, P }) { this.n = n; this.P = Float32Array.from(P); this.L = []; let o = 0; for (let l = 1; l < n.length; l++) { this.L.push({ I: n[l - 1], O: n[l], w: o, b: o + n[l - 1] * n[l] }); o += n[l - 1] * n[l] + n[l]; } this.A = n.map((c) => new Float32Array(c)); this.D = n.map((c) => new Float32Array(c)); }
  run(x) { const P = this.P, A = this.A; A[0].set(x); this.L.forEach(({ I, O, w, b }, l) => { const a = A[l], y = A[l + 1], last = l === this.L.length - 1; for (let i = 0; i < O; i++) { let s = P[b + i]; const r = w + i * I; for (let j = 0; j < I; j++) s += P[r + j] * a[j]; y[i] = last ? s : Math.tanh(s); } }); return A[A.length - 1]; }
  // after run(x): the slope of the loss into G, given it at the outputs (this.D's last)
  back(G) { const P = this.P, A = this.A, D = this.D; for (let l = this.L.length - 1; l >= 0; l--) { const { I, O, w, b } = this.L[l], a = A[l], d = D[l + 1], e = D[l]; if (l) e.fill(0); for (let i = 0; i < O; i++) { const g = d[i]; if (!g) continue; G[b + i] += g; const r = w + i * I; for (let j = 0; j < I; j++) { G[r + j] += g * a[j]; if (l) e[j] += g * P[r + j]; } } if (l) for (let j = 0; j < I; j++) e[j] *= 1 - a[j] * a[j]; } }
}
class Adam { constructor(n) { this.m = new Float32Array(n); this.v = new Float32Array(n); this.t = 0; } step(P, G, lr) { this.t++; const a = 1 - 0.9 ** this.t, b = 1 - 0.999 ** this.t, { m, v } = this; for (let i = 0; i < P.length; i++) { const g = G[i]; m[i] = 0.9 * m[i] + 0.1 * g; v[i] = 0.999 * v[i] + 0.001 * g * g; P[i] -= lr * (m[i] / a) / (Math.sqrt(v[i] / b) + 1e-8); G[i] = 0; } } }

// ---- a while of somebody's day (tools/brain/will.py's own, one person at a time). W: what this town is like, as counted in the game
export const F = ['hun', 'thi', 'tir', 'lon', 'ill', 'late', 'dist', 'buy', 'mon', 'rain', 'heat', 'age', 'soc', 'dil', 'thr', 'tea', 'shop', 'seat', 'pal', 'teatime', 'called'], ACT = ['on', 'tea', 'shop', 'rest', 'phone', 'chat', 'home', 'hurry'];
export const TOWN = { tea: 0.33, shop: 0.35, pal: 0.22, rain: 0.18, go: 0.075, noTea: 0, noShop: 0, seat: 0.3 };
const born = (R, W) => { const u = (a = 0, b = 1) => a + (b - a) * R(), p = (q) => (R() < q ? 1 : 0), g = () => Math.sqrt(-2 * Math.log(1 - R() * 0.9999)) * Math.cos(6.2832 * R()); return { hun: u() ** 1.4, thi: u() ** 1.2, tir: u() ** 1.4, lon: u(), ill: R() < 0.12 ? u(0.3, 1) : 0, dist: u(0.1, 1), buy: p(0.4), mon: u(), rain: p(W.rain) * u(0.3, 1), heat: u() ** 1.5, age: u(), soc: u(), dil: u(), thr: u(), tea: p(W.tea), shop: p(W.shop), seat: p(W.seat), pal: p(W.pal), teatime: u(), called: 0, late: clamp(0.15 + 0.45 * g(), -1, 1) }; };
const may = (s, a) => (a === 1 ? s.tea > 0 && s.mon > 0.05 : a === 2 ? s.shop > 0 && s.buy > 0 && s.mon > 0.08 : a === 4 ? s.called < 1 : a === 5 ? s.pal > 0 : a === 7 ? s.age < 0.93 : true);
export const input = (s, x) => { for (let i = 0; i < F.length; i++) x[i] = s[F[i]] * 2 - 1; return x; };
/** how somebody feels about a while: s before it, q after, a what they chose, there: they've arrived */
export function felt(s, q, a, there) {
  const y = (k) => (ACT[a] === k ? 1 : 0), tea = y('tea'), shop = y('shop'), rest = y('rest'), phone = y('phone'), chat = y('chat'), home = y('home'), hurry = y('hurry'), walk = y('on') + hurry, T = 1 + 2.6 * tea + 0.9 * shop + 0.6 * chat, late = clamp(-q.late, 0, 1);
  const bad = 0.5 * q.hun ** 2 + 0.75 * q.thi ** 2 + 0.6 * q.tir ** 2 + 0.55 * q.lon ** 2 * (0.25 + s.soc) + 1.3 * q.ill ** 2 + 0.5 * s.rain * (walk + chat + rest);
  let r = -0.16 * bad * T - tea * (0.16 + 0.36 * s.thr * (1.15 - s.mon)) + 0.24 * tea * s.teatime ** 2 - 0.02 * shop - 0.06 * rest - 0.11 * phone - 0.12 * chat * (1 - s.soc) + 0.1 * chat * s.soc - 0.1 * hurry * (0.4 + s.age) - 0.16 * late * (0.25 + s.dil) * (1 - 0.5 * q.called);
  if (there) r += 0.25 - 1.5 * late * (0.2 + s.dil) * (1 - 0.35 * q.called) - q.buy * 0.75; return r - home * (0.55 + 1.5 * s.dil + 0.35 * q.buy - 2.3 * clamp(s.ill - 0.25, 0, 1) - 0.5 * clamp(s.tir - 0.75, 0, 1));
}
function live(s, a, R, W) {
  // (a stall with no room at it, a shop that shut as one got there: time gone for nothing)
  const vain = (a === 1 && R() < W.noTea) || (a === 2 && R() < W.noShop), y = (k) => (ACT[a] === k && !vain ? 1 : 0), tea = y('tea'), shop = y('shop'), rest = y('rest'), phone = y('phone'), chat = y('chat'), hurry = y('hurry'), home = y('home'), walk = 1 - tea - shop - rest - phone - chat - home, T = 1 + 2.6 * tea + 0.9 * shop + 0.6 * chat, q = { ...s };
  q.dist -= W.go * walk * (1 + 0.45 * hurry) * (1.1 - 0.35 * s.age) * (1 - 0.3 * s.ill) * (vain ? 0.5 : 1); q.late = clamp(s.late - 0.055 * T * (1 - walk) + 0.03 * hurry - (vain ? 0.03 : 0), -1, 1); q.hun += 0.012 * T - 0.35 * tea; q.thi += (0.015 + 0.03 * s.heat) * T - 0.8 * tea - 0.15 * shop; q.tir += 0.02 * walk * (1 + s.age + 1.2 * hurry + s.heat * 0.6) - 0.2 * tea - 0.5 * rest * (0.7 + 0.5 * s.seat) - 0.1 * phone; q.lon += 0.012 - 0.22 * tea * (0.3 + 0.7 * s.soc) - 0.45 * phone - 0.75 * chat; q.ill = s.ill > 0 ? s.ill + 0.012 + 0.03 * hurry - 0.05 * rest : 0; q.mon -= 0.03 * tea + 0.08 * shop; if (shop) q.buy = 0; if (phone) q.called = 1;
  for (const k of ['hun', 'thi', 'tir', 'lon', 'ill', 'mon']) q[k] = clamp(q[k], 0, 1); for (const k of ['tea', 'shop', 'seat', 'pal']) if (R() < 0.45) q[k] = R() < W[k] ? 1 : 0; const there = q.dist <= 0; return { q, r: felt(s, q, vain ? 0 : a, there), end: there || home > 0 };
}
const best = (y, s) => { let k = 0, b = -1e9; for (let a = 0; a < ACT.length; a++) if (y[a] > b && may(s, a)) { b = y[a]; k = a; } return k; };
const _x = new Float32Array(F.length);
/** The exam: how glad some thousands of people - always the same ones, in a town as this one is - are of their way if they choose by these weights */
export function exam(brain, W, n = 2500, seed = 5) { const N = brain instanceof Net ? brain : new Net(brain); let sum = 0; for (let i = 0; i < n; i++) { const R = rng(seed * 7919 + i * 104729); let s = born(R, W), k = 1; for (let t = 0; t < 45; t++) { const o = live(s, best(N.run(input(s, _x)), s), R, W); sum += o.r * k; k *= 0.94; s = o.q; if (o.end) break; } } return sum / n; }

/** A lesson for what to do on the way. brain: { n, P }; W: the town as counted; real: [{ x, a, r, y, may: bits, end }] what happened in the game. A generator: it stops for breath every few thousandths of a second */
export function* will(brain, W, real, steps = 500, seed = 1) {
  const R = rng(seed), P = new Net(brain), Q = new Net(brain), G = new Float32Array(P.P.length), A = new Adam(P.P.length), M = [], CAP = 6000, B = 48, folk = Array.from({ length: 64 }, () => ({ s: born(R, W), t: 0 })), NO = ACT.length;
  const turn = () => { for (const o of folk) { const x = input(o.s, new Float32Array(F.length)); let a = best(P.run(x), o.s); if (R() < 0.12) do a = Math.floor(R() * NO); while (!may(o.s, a)); const e = live(o.s, a, R, W); let m = 0; for (let k = 0; k < NO; k++) if (may(e.q, k)) m |= 1 << k; const q = { x, a, r: e.r, y: input(e.q, new Float32Array(F.length)), may: m, end: e.end }; if (M.length < CAP) M.push(q); else M[Math.floor(R() * CAP)] = q; if (e.end || ++o.t > 45) { o.s = born(R, W); o.t = 0; } else o.s = e.q; } };
  for (let i = 0; i < 24; i++) { turn(); yield; }
  for (let t = 0; t < steps; t++) {
    if (t % 5 === 0) turn();
    for (let b = 0; b < B; b++) {
      const e = real.length > 40 && b < 14 ? real[Math.floor(R() * real.length)] : M[Math.floor(R() * M.length)]; let to = e.r; if (!e.end) { const y = P.run(e.y); let k = 0, v = -1e9; for (let i = 0; i < NO; i++) if (e.may >> i & 1 && y[i] > v) { v = y[i]; k = i; } to += 0.94 * Q.run(e.y)[k]; }
      const y = P.run(e.x), d = P.D[P.D.length - 1]; d.fill(0); d[e.a] = clamp(y[e.a] - to, -1, 1) / B; P.back(G);
    }
    A.step(P.P, G, 2.5e-4 * (1 - 0.8 * t / steps)); for (let i = 0; i < Q.P.length; i++) Q.P[i] += (P.P[i] - Q.P[i]) * 0.01; yield;
  }
  yield; const was = exam(brain, W); yield; const now = exam(P, W); yield; const w0 = exam(brain, TOWN, 1500, 11), n0 = exam(P, TOWN, 1500, 11);
  // (better here, where they live, and not much worse anywhere else; and in every number of it a number)
  const ok = now > was + 0.004 && n0 > w0 - 0.05 && P.P.every(Number.isFinite); return { ok, was, now, else0: w0, else1: n0, P: ok ? P.P : null };
}

/** A lesson in overtaking. did: [{ x, y: 1 came off, 0 had to drop back, w: how much it counts }]; seen: situations thought about, to stay itself in */
export function* pass(brain, did, seen, steps = 260, seed = 1) {
  const R = rng(seed), P = new Net(brain), O = new Net(brain), G = new Float32Array(P.P.length), A = new Adam(P.P.length), sg = (v) => 1 / (1 + Math.exp(-v)), last = P.D.length - 1, test = did.filter((_, i) => i % 4 === 0), learn = did.filter((_, i) => i % 4); if (learn.length < 12) return { ok: false, few: true };
  const loss = (N, L) => { let s = 0, w = 0; for (const e of L) { const p = clamp(sg(N.run(e.x)[0]), 1e-4, 1 - 1e-4); s -= e.w * (e.y ? Math.log(p) : Math.log(1 - p)); w += e.w; } return s / (w || 1); };
  for (let t = 0; t < steps; t++) { for (let b = 0; b < 32; b++) { const keep = seen.length > 8 && b % 2; if (keep) { const x = seen[Math.floor(R() * seen.length)], to = sg(O.run(x)[0]), p = sg(P.run(x)[0]); P.D[last][0] = (p - to) * 1.4 / 32; } else { const e = learn[Math.floor(R() * learn.length)], p = sg(P.run(e.x)[0]); P.D[last][0] = e.w * (p - (e.y ? 0.97 : 0.06)) / 32; } P.back(G); } A.step(P.P, G, 6e-4); if (t % 8 === 0) yield; }
  const was = loss(O, test), now = loss(P, test); let off = 0; for (const x of seen) off += Math.abs(sg(P.run(x)[0]) - sg(O.run(x)[0])); off /= seen.length || 1; const ok = now < was - 0.002 && off < 0.14 && P.P.every(Number.isFinite); return { ok, was, now, off, P: ok ? P.P : null };
}
