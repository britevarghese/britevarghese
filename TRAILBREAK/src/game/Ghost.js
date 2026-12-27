// Your own best run of a race, kept to be raced against (render/GhostView.js draws it, game/EventPlay.js runs it): where the truck was, ten
// times a second, from the start to the last gate, and the time at each gate. Small enough for the browser's storage: each place as the
// step from the one before in centimetres, the way it stood in three numbers, some 120 characters a second.
export const HZ = 10;
const STORE = 'trailbreak.ghosts', MOST = 60, ROOM = 2.2e6;             // (runs kept, characters in all: a browser gives a page some five million)
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

/** A run as it goes: add(t, pos, quat) each frame, t s from the start. */
export class Tape {
  constructor() { this.P = []; }
  add(t, p, q) { while (this.P.length / HZ <= t + 1e-6) this.P.push([p.x, p.y, p.z, q.x, q.y, q.z, q.w]); }
  get length() { return this.P.length; }
}

const b64 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(s); };
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

/** The places as text: { at: the first, d: the steps }. */
export function pack(P) {
  if (!P.length) return null; const at = P[0].slice(0, 3).map((v) => Math.round(v * 100)), I = new Int16Array(P.length * 6), cur = [...at];
  P.forEach((p, i) => {
    // (more than 327 m in a tenth of a second is not driving: it is put there over the next steps)
    for (let k = 0; k < 3; k++) { const d = clamp(Math.round(p[k] * 100) - cur[k], -32767, 32767); I[i * 6 + k] = d; cur[k] += d; }
    const s = p[6] < 0 ? -32767 : 32767; for (let k = 0; k < 3; k++) I[i * 6 + 3 + k] = Math.round(clamp(p[3 + k], -1, 1) * s);
  });
  return { at, d: b64(new Uint8Array(I.buffer)) };
}
/** Back again: n places of seven numbers in one array. */
export function unpack(k) {
  const I = new Int16Array(unb64(k.d).buffer), n = Math.floor(I.length / 6), F = new Float32Array(n * 7), cur = [...k.at];
  for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) { cur[j] += I[i * 6 + j]; F[i * 7 + j] = cur[j] / 100; } let l = 0; for (let j = 0; j < 3; j++) { const v = I[i * 6 + 3 + j] / 32767; F[i * 7 + 3 + j] = v; l += v * v; } F[i * 7 + 6] = Math.sqrt(Math.max(0, 1 - l)); }
  return F;
}

/** Where it was t s from the start, into out: { on, pos: [3], quat: [4] }; at the end it stands where it finished. */
export function at(F, t, out = {}) {
  const n = F.length / 7, x = clamp(t * HZ, 0, n - 1), i = Math.min(n - 2, Math.floor(x)), k = n < 2 ? 0 : x - i, a = Math.max(0, i) * 7, b = n < 2 ? a : a + 7; out.on = n > 1 && t >= 0; const P = (out.pos ||= [0, 0, 0]), Q = (out.quat ||= [0, 0, 0, 1]);
  for (let j = 0; j < 3; j++) P[j] = F[a + j] + (F[b + j] - F[a + j]) * k; let dot = 0; for (let j = 3; j < 7; j++) dot += F[a + j] * F[b + j]; const s = dot < 0 ? -1 : 1; let l = 0; for (let j = 0; j < 4; j++) { Q[j] = F[a + 3 + j] + (F[b + 3 + j] * s - F[a + 3 + j]) * k; l += Q[j] * Q[j]; } l = Math.sqrt(l) || 1; for (let j = 0; j < 4; j++) Q[j] /= l; return out;
}

/** The best runs kept in this browser, by race: { time, truck, cfg, splits, when, at, d }. */
export class Ghosts {
  constructor(storage = globalThis.localStorage) { this.storage = storage; try { this.all = JSON.parse(storage?.getItem(STORE) || '{}') || {}; } catch { this.all = {}; } }
  best(key) { return this.all[key] || null; }

  /** Kept if it is the quickest there is of that race. True if it was. */
  keep(key, { time, truck, cfg, splits, tape }) {
    const was = this.all[key]; if (!Number.isFinite(time) || tape.length < HZ || (was && was.time <= time)) return false;
    this.all[key] = { time: Math.round(time * 1000) / 1000, truck, cfg, splits: splits.map((s) => Math.round(s * 100) / 100), when: Date.now(), ...pack(tape.P) }; this.trim(key); return this.save(key);
  }
  /** The oldest let go of, past as many as there is room for. */
  trim(but) { const size = () => Object.values(this.all).reduce((n, g) => n + g.d.length + 300, 0); for (const k of Object.keys(this.all).filter((q) => q !== but).sort((a, b) => this.all[a].when - this.all[b].when)) { if (Object.keys(this.all).length <= MOST && size() <= ROOM) break; delete this.all[k]; } }
  save(but) {
    for (let n = 0; n < 8; n++) { try { this.storage?.setItem(STORE, JSON.stringify(this.all)); return true; } catch { const old = Object.keys(this.all).filter((q) => q !== but).sort((a, b) => this.all[a].when - this.all[b].when).slice(0, 4); if (!old.length) break; for (const k of old) delete this.all[k]; } }
    delete this.all[but]; return false;
  }
}

/** How far ahead (-) or behind (+) of the kept run you are at gate n (s), or null. */
export function gap(ghost, n, time) { const s = ghost?.splits?.[n]; return Number.isFinite(s) ? time - s : null; }
export const gapText = (g) => `${g < 0 ? '−' : '+'}${Math.abs(g).toFixed(Math.abs(g) < 10 ? 2 : 1)} s`;
