// The real sky: what tools/sky/bake.mjs has worked out of how sunlight comes through the humid air over Kerala, read back for any height of the sun, and what an eye (or a camera) makes of it.
// Between noon and dusk the light falls to a thousandth; an eye opens up as it does, and gets used to a light's colour, though not all the way: an evening stays dimmer than noon, and golden.
import { clamp } from '../core/util.js';

const lum = (c) => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722, SUN = 8.6, NOON = 5.4;   // (the sunlight before it meets the air, in the game's units; what the eye goes by at noon)
export class Atmosphere {
  static async load(url = '/assets/sky/kerala.sky') { const r = await fetch(url); if (!r.ok) throw new Error(`sky: HTTP ${r.status}`); return new Atmosphere(await r.arrayBuffer()); }
  constructor(buf) {
    const [EL, AZ, SU] = new Float32Array(buf, 0, 3), n = EL * AZ, P = new Uint8Array(buf, 16 + SU * 24); Object.assign(this, { EL, AZ, SU, head: new Float32Array(buf, 16, SU * 6) }); this.all = new Float32Array(SU * n * 6);
    for (let i = 0, o = 0; i < SU * n; i++) for (let h = 0; h < 2; h++, o += 3) { const q = (i * 2 + h) * 4, k = P[q + 3] ? 2 ** (P[q + 3] - 128) / 255 : 0; this.all[o] = P[q] * k; this.all[o + 1] = P[q + 1] * k; this.all[o + 2] = P[q + 2] * k; }
    this.cur = new Float32Array(n * 6); this.T = [0, 0, 0]; this.E = [0, 0, 0]; this.gain = [1, 1, 1]; this.sun = [0, 0, 0]; this.sky = [0, 0, 0]; this.el = NaN; this._t = [0, 0, 0];
  }
  /** The sky with the sun at so many degrees over the horizon. lid 0..1: how much of it is under a closed layer of cloud; rain 0..1 */
  set(el, lid = 0, rain = 0, cloud = 0) {
    const { SU, all, cur, head } = this, k = clamp(((clamp(el, -12, 90) + 12) / 102) ** (1 / 1.8) * (SU - 1), 0, SU - 1.001), i = k | 0, f = k - i, n = cur.length;
    if (this.el !== el) { this.el = el; for (let q = 0, a = i * n, b = a + n; q < n; q++) cur[q] = all[a + q] * (1 - f) + all[b + q] * f; for (let c = 0; c < 3; c++) { this.T[c] = head[i * 6 + c] * (1 - f) + head[i * 6 + 6 + c] * f; this.E[c] = head[i * 6 + 3 + c] * (1 - f) + head[i * 6 + 9 + c] * f; } }
    const s = Math.max(0, Math.sin(el * Math.PI / 180)), thin = (1 - lid) * (1 - 0.25 * cloud), tot = this._t; for (let c = 0; c < 3; c++) tot[c] = SUN * (this.T[c] * s + this.E[c]);
    // (under a closed lid what comes through is grey, and a good quarter of it; less with rain in it)
    const L0 = lum(tot), under = 0.3 - 0.13 * rain; for (let c = 0; c < 3; c++) tot[c] = SUN * (this.T[c] * s * thin + this.E[c] * (1 - lid)) + lid * under * (L0 * 0.92 + tot[c] * 0.08);
    // (the eye goes by the walls a low sun shines on as well as by the ground)
    const L = Math.max(1e-9, lum(tot)), L1 = L * 0.62 + 0.24 * SUN * thin * lum(this.T) + 1e-9, G = (NOON / L1) ** 0.63; this.level = L * G;
    for (let c = 0; c < 3; c++) { this.gain[c] = SUN * G * clamp((tot[c] / L) || 1, 0.05, 8) ** -0.36; this.sun[c] = this.T[c] * this.gain[c] * thin; this.sky[c] = (this.E[c] * (1 - lid) + lid * under * (L0 * 0.92 / SUN + (this.T[c] * s + this.E[c]) * 0.08)) * this.gain[c]; }
    this.lid = lid; return this;
  }
  /** What's seen looking el degrees up, az (0 toward the sun .. PI away from it); cos: of the angle from the sun; glow: how much of the haze's glow round the sun */
  look(el, az, cos, out, glow = 1) {
    const { EL, AZ, cur, gain, lid } = this, y = Math.sqrt(clamp(el, 0, 90) / 90) * (EL - 1), x = clamp(az / Math.PI, 0, 1) * (AZ - 1), j = Math.min(EL - 2, y | 0), i = Math.min(AZ - 2, x | 0), v = y - j, u = x - i, a = (i * EL + j) * 6, b = a + EL * 6, p = Atmosphere.phase(cos) * glow, ov = lid * (1 + 2 * Math.sin(clamp(el, 0, 90) * Math.PI / 180)) / 3 * 1.286 / Math.PI;
    const w00 = (1 - u) * (1 - v), w01 = (1 - u) * v, w10 = u * (1 - v), w11 = u * v; for (let c = 0; c < 3; c++) { const A = cur[a + c] * w00 + cur[a + 6 + c] * w01 + cur[b + c] * w10 + cur[b + 6 + c] * w11, B = cur[a + 3 + c] * w00 + cur[a + 9 + c] * w01 + cur[b + 3 + c] * w10 + cur[b + 9 + c] * w11; out[c] = (A + B * p) * gain[c] * (1 - lid) + ov * this.sky[c]; }
    return out;
  }
  // the haze throws most of what it scatters on ahead (Cornette-Shanks, g 0.76); right by the sun held to what a picture can show
  static phase(cos, g = 0.76) { return Math.min(1.6, 0.1193662 * ((1 - g * g) * (1 + cos * cos)) / ((2 + g * g) * (1 + g * g - 2 * g * cos) ** 1.5)); }
}
