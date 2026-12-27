// The pilots: a trained network flies each aircraft in, by hand, through that flight's own wind and gusts (trained in the flight simulator tools/brain/pilot.py; the same sums here). Flown once, from 8 km
// out down on to the wheels, before it comes into sight; what one sees is the recording, so that it's down when the timetable has it down.
import { PILOT } from './PilotNet.js';
const DT = 0.1, G = 9.81, AIM = 200, KIND = { a320: [69, 2.6, 0.3, 0.02, 0.24, 0.1], atr: [56, 0.9, 0.34, 0.01, 0.3, 0.12] }, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), glide = (d) => 0.0524 * d;
let W = null; const layers = () => { if (W) return W; const b = atob(PILOT.w), n = b.length / 2, q = new Float32Array(n); for (let i = 0; i < n; i++) { const v = b.charCodeAt(i * 2) | (b.charCodeAt(i * 2 + 1) << 8); q[i] = (v > 32767 ? v - 65536 : v) / 32767 * PILOT.k; } W = []; let o = 0; for (let l = 1; l < PILOT.n.length; l++) { const I = PILOT.n[l - 1], O = PILOT.n[l], w = q.subarray(o, (o += I * O)), c = q.subarray(o, (o += O)); W.push({ I, O, w, c, y: new Float32Array(O) }); } return W; };
/** what the hands do, for what the eyes see */
export function hands(x) { for (const L of layers()) { for (let i = 0; i < L.O; i++) { let s = L.c[i]; const k = i * L.I; for (let j = 0; j < L.I; j++) s += L.w[k + j] * x[j]; L.y[i] = Math.tanh(s); } x = L.y; } return x; }
/** One approach. -> { P: Float32Array of [along the runway, off its line (right), height, speed, nose off its way, nose up, bank] every tenth of a second, n }. seed: whose; hard: how much wind */
export function approach(kind, seed, hard = 1) {
  let a = (seed ^ 0x2545f491) >>> 0 || 1; const R = () => { a ^= a << 13; a >>>= 0; a ^= a >>> 17; a ^= a << 5; a >>>= 0; return a / 4294967296; }, N = () => Math.sqrt(-2 * Math.log(R() + 1e-12)) * Math.cos(6.283185 * R()); for (let i = 0; i < 5; i++) R();
  const [vr, tau, tmax, tmin, pm, qm] = KIND[kind], far = 8200; let d = far, c = N() * 45, h = glide(d) * (1 + 0.05 * N()), v = vr + N() * 2, gam = -0.052 + N() * 0.008, chi = N() * 0.03, phi = N() * 0.04, th = gam + 0.075, p = 0, q = 0, T = 0.12, psi = N() * 0.02, hd = v * gam, cd = 0; const m = [(R() * 9 - 2) * hard, (R() * 2 - 1) * 8.5 * hard], A = R(), sg = [(0.3 + 1.7 * A) * hard, (0.3 + 1.7 * A) * hard, (0.15 + 0.75 * A) * hard], tg = [3.2, 2.6, 1.3], g = [0, 0, 0], x = new Float32Array(14), out = [];
  for (let i = 0; i < 2600; i++) {
    out.push(AIM - d, c, Math.max(0, h), v, psi, th, phi); if (h <= 0) break; const D = Math.max(0, d), near = Math.exp(-h / 9), e = (h - glide(D)) / (6 + 0.018 * D);
    x[0] = Math.tanh(e) * (1 - near); x[1] = hd / 4 + 0.9; x[2] = near; x[3] = Math.tanh(h / 40); x[4] = (v - vr) / 6; x[5] = th * 8; x[6] = q * 12; x[7] = Math.tanh(c / (5 + 0.012 * D)); x[8] = cd / 5; x[9] = phi * 5; x[10] = p * 5; x[11] = T * 6 - 0.8; x[12] = psi * 8; x[13] = chi * 8; const u = hands(x);
    const f = 0.55 + 0.45 * Math.tanh(h / 120), k = Math.tanh(h / 6); for (let j = 0; j < 3; j++) g[j] = g[j] * (1 - DT / tg[j]) + N() * sg[j] * Math.sqrt(2 * DT / tg[j]); const w0 = m[0] * f + g[0] * k, w1 = m[1] * f + g[1] * k, w2 = g[2] * k, r = v / vr;
    q += (u[0] * qm - q) * DT / 0.45; th = clamp(th + q * DT, -0.25, 0.35); p += (u[1] * pm - p) * DT / 0.35; phi = clamp(phi + p * DT, -0.6, 0.6); T += ((u[2] * 0.5 + 0.5) * (tmax - tmin) + tmin - T) * DT / tau;
    const al = th - gam + w2 / v, n = r * r * (0.62 + al * 5.4) * (1 + 0.09 * near), dr = 0.075 * r * r + 0.052 * n * n / (r * r); v += (T - dr - Math.sin(gam)) * G * DT; gam = clamp(gam + G / v * (n * Math.cos(phi) - Math.cos(gam)) * DT, -0.3, 0.3); chi = clamp(chi + G / v * n * Math.sin(phi) * DT, -0.6, 0.6); psi += (chi - psi) * DT / 0.8 + u[3] * 0.09 * Math.exp(-h / 14) * DT * 4;
    hd = v * Math.sin(gam) + w2 * 0.5; cd = v * Math.sin(chi) + w1; d -= (v * Math.cos(gam) - w0) * DT; c += cd * DT; h += hd * DT;
  } return { P: Float32Array.from(out), n: out.length / 7 };
}
/** Where a flight is u seconds before it's down (u < 0): o.s along the runway from its start, o.c right of its line, o.h, o.v, o.dy, o.pitch, o.roll */
export function landing(V, u, v, o) {
  const F = (V.fl ||= approach(V.kind, V.seed)), P = F.P, i = Math.max(0, F.n - 1 + u / DT), a = Math.min(F.n - 2, Math.floor(i)), f = i - a, at = (k) => P[a * 7 + k] + (P[a * 7 + 7 + k] - P[a * 7 + k]) * f; o.s = at(0); o.c = at(1); o.h = at(2); o.v = at(3); o.dy = -at(4); o.pitch = at(5); o.roll = -at(6); return o;
}
/** where it came down: [along, off the line] */
export const touch = (V) => { const F = (V.fl ||= approach(V.kind, V.seed)), k = (F.n - 1) * 7; return [F.P[k], F.P[k + 1]]; };
