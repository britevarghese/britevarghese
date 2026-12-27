// The foot on the pedals of everybody who drives: a trained network that reads the road ahead (tools/brain/driver.py, where it learnt it, in a simulator; the same sums here). What it sees, five times a second:
// its speed and the speed allowed, how sharp the road bends over the next 80 m, what's ahead - a vehicle, a red light, somebody crossing -, how fast that comes nearer and whether it's braking; its driver's age and nerve; rain.
import { DRIVE } from './DriveNet.js';
export const CELL = 4, WIN = [[0, 2], [2, 4], [4, 7], [7, 11], [11, 15], [15, 20]], NEAR = [1, 8, 16, 28, 44, 60], ALAT = 2.2, VTOP = 25;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), x = new Float32Array(19); let W = null;
const layers = () => { if (W) return W; const b = atob(DRIVE.w), n = b.length / 2, q = new Float32Array(n); for (let i = 0; i < n; i++) { const v = b.charCodeAt(i * 2) | (b.charCodeAt(i * 2 + 1) << 8); q[i] = (v > 32767 ? v - 65536 : v) / 32767 * DRIVE.k; } W = []; let o = 0; for (let l = 1; l < DRIVE.n.length; l++) { const I = DRIVE.n[l - 1], O = DRIVE.n[l], w = q.subarray(o, (o += I * O)), c = q.subarray(o, (o += O)); W.push({ I, O, w, c, y: new Float32Array(O), last: l === DRIVE.n.length - 1 }); } return W; };
/** m/s2. vc: the comfortable speed in each stretch of WIN; gap, dv, la: to what's ahead, how fast nearer, its own acceleration; a0: what the foot did last; age, nerve (0..1), K: the most the vehicle pulls */
export function foot(v, want, vc, gap, dv, la, a0, age, nerve, K, rain) {
  const g = clamp(gap, 0, 80); let need = 0; x[0] = v / 8 - 1; x[1] = (want - v) / 5; for (let i = 0; i < 6; i++) { x[2 + i] = clamp((vc[i] - v) / 5, -2, 2); need = Math.max(need, (v * v - vc[i] * vc[i]) / (2 * NEAR[i])); }
  x[8] = Math.log1p(g) / 2 - 1; x[9] = clamp(dv / 4, -3, 5); x[10] = clamp(g - v * 1.2, -10, 30) / 10; x[11] = clamp(Math.max(dv, 0) ** 2 / (2 * Math.max(g - 1.5, 0.5)), 0, 9) / 3; x[12] = a0 / 3; x[13] = clamp(la / 3, -2, 1); x[14] = (age - 50) / 25; x[15] = nerve * 2 - 1; x[16] = K - 1.6; x[17] = rain; x[18] = Math.min(need, 6) / 3;
  let y = x; for (const L of layers()) { for (let i = 0; i < L.O; i++) { let s = L.c[i]; const k = i * L.I; for (let j = 0; j < L.I; j++) s += L.w[k + j] * y[j]; L.y[i] = L.last ? s : Math.tanh(s); } y = L.y; } const o = y[0]; return o > 0 ? Math.tanh(o) * K : Math.tanh(o * 0.4) * 8;
}
/** the speed one still gets round the bends ahead at, tyres and brakes used in earnest */
export function edge(vc) { let v = 60; for (let i = 0; i < 6; i++) v = Math.min(v, Math.sqrt((vc[i] * 1.4) ** 2 + 8 * Math.max(0, NEAR[i] - 1))); return v; }
