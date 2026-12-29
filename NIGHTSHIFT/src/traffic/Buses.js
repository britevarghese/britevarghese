// Kerala's buses. The stops and the stations are the real ones (OpenStreetMap), the lines run between them (tools/kerala/build_buses.py), and every bus of the day is somewhere on its line all the time,
// by the clock: near you it's a vehicle in the traffic, driven along its line and stopping where somebody wants it to; further off it's only a place on the timetable. The 14:20 to Thalassery comes at
// 14:20 every day, sooner or later by what the traffic did to it. Those who wait know where they're going: they get on the bus that goes there, and off where they live, work or study.
import { clamp } from '../core/util.js';

const hyp = (a, b) => Math.sqrt(a * a + b * b), CELL = 500, NEAR = 330, RUN = 7.2, DWELL = 12, SLOW = 6;   // (m/s between stops, seconds at one, seconds lost slowing for it and pulling out)
const mix = (a, b = 0) => { let h = Math.imul((a | 0) ^ 0x5bd1e995, 0x9e3779b1) ^ Math.imul((b | 0) + 0x7f4a7c15, 0x85ebca6b); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return h >>> 0; }, frac = (h) => (h % 100003) / 100003;
// how full a day is of buses, by the hour: the first at half past five, thick at the office hours, the last towards ten
const BUSY = [0, 0, 0, 0, 0, 0.35, 0.7, 0.95, 1, 1, 0.85, 0.75, 0.75, 0.75, 0.75, 0.85, 1, 1, 0.95, 0.75, 0.5, 0.3, 0, 0], busy = (h) => { const a = Math.floor(h) % 24, u = h - Math.floor(h); return BUSY[a] * (1 - u) + BUSY[(a + 1) % 24] * u; };

let DATA = null, wait = null, BY = null;
/** The stops and lines, once for all; and the stops of each 2 km tile, for the lanes to put them on (KeralaLanes.js). */
export function loadBuses(base) { return (wait ||= fetch(`${base}buses.json`).then((r) => (r.ok ? r.json() : null)).then((d) => { if (!d) return null; BY = new Map(); d.stops.forEach((s, i) => { const k = `${Math.floor(-s[0] / 2000)},${Math.floor(s[1] / 2000)}`; if (!BY.has(k)) BY.set(k, []); BY.get(k).push(i); }); return (DATA = d); }).catch(() => null)); }
export const stopsOfTile = (tx, tz) => (BY?.get(`${tx},${tz}`) || []).map((i) => ({ id: i, x: DATA.stops[i][0], z: DATA.stops[i][1], name: DATA.stops[i][2], ml: DATA.stops[i][3] }));
export const stopName = (i) => DATA?.stops[i]?.[2] || '';

export class Buses {
  constructor(game) { this.game = game; this.lines = null; this.on = new Map(); this.near = []; this.at = { x: 1e9, z: 0 }; this.t = 0; this.own = null; this.off = new Set(); this.stats = { made: 0, stops: 0, boarded: 0, alighted: 0, lost: 0 }; this.riding = null; this.late = new Map(); }
  get ready() { return !!this.lines; }
  // the lines, unpacked a few at a time: { id, a, b, P: [x, z, ...], S: how far along each point is, st: [{ id, s }], len, g, local, H }
  _unpack() {
    if (!DATA || this.lines) return; const U = (this._u ||= { i: 0, L: [], grid: new Map() }), t0 = performance.now();
    while (U.i < DATA.lines.length && performance.now() - t0 < 2) {
      const [a, b, am, bm, g, local, q, st, len] = DATA.lines[U.i], n = q.length / 2, P = new Float32Array(n * 2), S = new Float32Array(n); let x = 0, z = 0; for (let i = 0; i < n; i++) { const px = x, pz = z; x += q[i * 2]; z += q[i * 2 + 1]; P[i * 2] = x; P[i * 2 + 1] = z; S[i] = i ? S[i - 1] + hyp(x - px, z - pz) : 0; }
      const T = S[n - 1], k = T / (len || T), L = { id: U.i, a, b, am, bm, g, local: !!local, P, S, n, len: T, st: [] }; for (let i = 0; i < st.length; i += 2) L.st.push({ id: st[i], s: Math.min(T, st[i + 1] * k) }); L.want = clamp(950 / (1 + g / 2.2), 150, local ? 1000 : 700);
      const cells = new Set(); for (let i = 1; i < n; i++) { const m = Math.max(1, Math.ceil((S[i] - S[i - 1]) / 250)); for (let j = 0; j <= m; j++) { const u = j / m; cells.add(`${Math.floor((P[i * 2 - 2] * (1 - u) + P[i * 2] * u) / CELL)},${Math.floor((P[i * 2 - 1] * (1 - u) + P[i * 2 + 1] * u) / CELL)}`); } } for (const c of cells) { if (!U.grid.has(c)) U.grid.set(c, []); U.grid.get(c).push(L); }
      U.L.push(L); U.i++;
    }
    if (U.i >= DATA.lines.length) { this.lines = U.L; this.grid = U.grid; this._u = null; }
  }
  // ---- the clock: seconds, as this game's day goes (a day of 48 minutes, or the real one; a day standing still has its buses all the same), counted on from day to day: a bus to
  // Taliparamba is an hour on the way, longer than such a day
  get day() { return this.game.env?.mode === 'real' ? 86400 : 2880; }
  now() { const e = this.game.env, h = e?.hour ?? 12, D = this.day; if (e?.mode !== 'cycle' && e?.mode !== 'real') return h / 24 * D + (this._still || 0); const t = h / 24 * D; if (this._was !== undefined && t < this._was - D / 2) this._days = (this._days || 0) + 1; this._was = t; return (this._days || 0) * D + t; }
  // so many a day, evenly: the same times every day
  _each(L) { if (L.D !== this.day) { L.D = this.day; L.N = Math.max(1, Math.round(this.day / L.want)); L.H = this.day / L.N; } return L.H; }
  hourOf(t) { return ((t / this.day * 24) % 24 + 24) % 24; }
  clock(t) { const h = this.hourOf(t), m = Math.floor((h % 1) * 60); return `${String(Math.floor(h)).padStart(2, '0')}:${String(m).padStart(2, '0')}`; }

  // how long to a place s along a line, from its start (dir 1) or its end (-1); and where a bus is after t seconds
  _time(L, s, dir) { const x = dir > 0 ? s : L.len - s; let n = 0; for (const q of L.st) if ((dir > 0 ? q.s : L.len - q.s) < x - 1) n++; return x / RUN + n * (DWELL + SLOW) * 0.55; }   // (it doesn't stop everywhere)
  _place(L, t, dir) { let a = 0, b = L.len; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (this._time(L, dir > 0 ? m : L.len - m, dir) < t) a = m; else b = m; } return dir > 0 ? a : L.len - a; }
  at_(L, s, out) { s = clamp(s, 0, L.len); let a = 0, b = L.n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (L.S[m] <= s) a = m; else b = m; } const u = (s - L.S[a]) / (L.S[b] - L.S[a] || 1), P = L.P; out.x = P[a * 2] + (P[b * 2] - P[a * 2]) * u; out.z = P[a * 2 + 1] + (P[b * 2 + 1] - P[a * 2 + 1]) * u; const l = L.S[b] - L.S[a] || 1; out.dx = (P[b * 2] - P[a * 2]) / l; out.dz = (P[b * 2 + 1] - P[a * 2 + 1]) / l; return out; }
  // how far off a line (x, z) is, and how far along, looked for between s0 and s1
  _along(L, x, z, s0 = 0, s1 = L.len) { let best = 1e9, at = s0; const P = L.P, S = L.S; for (let i = 1; i < L.n; i++) { if (S[i] < s0 || S[i - 1] > s1) continue; const ax = P[i * 2 - 2], az = P[i * 2 - 1], dx = P[i * 2] - ax, dz = P[i * 2 + 1] - az, l2 = dx * dx + dz * dz || 1, u = clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1), d = hyp(ax + dx * u - x, az + dz * u - z); if (d < best) { best = d; at = S[i - 1] + (S[i] - S[i - 1]) * u; } } return { d: best, s: at }; }
  // (asked for the same place by the board at the stop and by whoever sends the buses out - where you are along the line -: each for its own, a bus could be on the board and never come)
  // is there a k-th bus this way? By the hour at which it comes past s; the same ones every day
  _runs(L, dir, k, s) { this._each(L); return frac(mix(L.id * 2 + (dir > 0), ((k % L.N) + L.N) % L.N)) < busy(this.hourOf(this._leaves(L, dir, k) + this._time(L, s, dir))); }
  _leaves(L, dir, k) { return (k + frac(mix(L.id, dir > 0 ? 11 : 23))) * this._each(L); }

  // ---------------------------------------------------------------- every picture
  update(dt, focus) {
    this._dt = dt; this._still = (this._still || 0) + dt; if (!this.lines) { this._unpack(); return; } const T = this.game.traffic; if (!T || T.remote || !T.enabled) return; const now = this.now();
    // (you've only just got here - a start, a jump on the map or of the clock: those on their way are there already, in sight or not. Held back till they could come out of sight, the first one was past the stop by then)
    if (!this._fp || hyp(focus.x - this._fp.x, focus.z - this._fp.z) > 40 || Math.abs(now - this._fp.now) > 20) this._new = 5; else this._new = (this._new || 0) - dt; this._fp = { x: focus.x, z: focus.z, now };
    if (hyp(focus.x - this.at.x, focus.z - this.at.z) > 60) this._look(focus); this.door = this._beside();   // (at a bus's door E is for getting on, not for a word with who's standing there)
    for (const [k, c] of this.on) this._keep(k, c, dt);
    if ((this.t -= dt) > 0 || this.game.story?.cs) return; this.t = 0.4; const far = T.noBuses ? 0 : 5; if (this.on.size >= far) return;
    for (const { L, s0, s1, sq } of this.near) for (const dir of [1, -1]) {
      const phase = this._leaves(L, dir, 0), t0 = now - this._time(L, dir > 0 ? s1 : s0, dir) - 60, t1 = now - this._time(L, dir > 0 ? s0 : s1, dir) + 5;
      for (let k = Math.ceil((t0 - phase) / L.H); k * L.H + phase <= t1; k++) { const id = `${L.id}:${dir}:${k}`; if (this.on.has(id) || this.off.has(id) || !this._runs(L, dir, k, sq)) continue; const s = this._place(L, now - this._leaves(L, dir, k) - (this.late.get(id) || 0), dir); if (s < s0 || s > s1) continue; if (this._bring(id, L, dir, k, s, focus) && this.on.size >= far) return; }
    }
  }
  _look(f) {
    this.at = { x: f.x, z: f.z }; const seen = new Set(), out = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const L of this.grid.get(`${Math.floor(f.x / CELL) + a},${Math.floor(f.z / CELL) + b}`) || []) { if (seen.has(L)) continue; seen.add(L); const q = this._along(L, f.x, f.z); if (q.d < NEAR - 60) { const r = Math.sqrt(NEAR * NEAR - q.d * q.d); out.push({ L, s0: Math.max(0, q.s - r), s1: Math.min(L.len, q.s + r), sq: q.s, d: q.d }); } }
    this.near = out.sort((a, b) => a.d - b.d || b.L.g - a.L.g); if (this.off.size > 400) this.off.clear(); if (this.late.size > 400) this.late.clear();
  }
  // one that's due here is put on the road: out of sight, on a lane that goes its way
  _bring(id, L, dir, k, s, focus) {
    const T = this.game.traffic, q = this.at_(L, s, {}), d = hyp(q.x - focus.x, q.z - focus.z); if (d > NEAR || d < 60) return false; if (d < 200 && !(this._new > 0) && T._inView?.({ x: q.x, y: focus.y || 0, z: q.z, spec: { l: 10 } })) return false;
    let best = null, bs = 22; const o = {}; for (const l of T.graph.lanesNear(q.x, q.z, 0, 60)) { if (l.quiet || (l.edge?.cls ?? 9) > 6 || l.length < 14) continue; for (let a = 7; a < l.length - 5; a += 7) { l.sample(a, o); const e = hyp(o.x - q.x, o.z - q.z), f = (o.dx * q.dx + o.dz * q.dz) * dir; if (f < 0.75 || e + (l.laneIndex ? 7 : 0) > bs) continue; bs = e + (l.laneIndex ? 7 : 0); best = { l, a }; } } if (!best) return false;
    const h = mix(L.id, 77), state = h % 100 < (L.local ? 22 : 45), c = T.addBus(state ? 'ksrtc' : 'pvtbus', best.l, best.a, L.local ? 'town' : L.len > 34000 ? 'limited' : 'country'); if (!c) return false;
    c.line = L; c.ldir = dir; c.lk = k; c.ls = s; c.lid = id; c.lt = 0; c.served = -1; c.to = dir > 0 ? L.b : L.a; c.toMl = dir > 0 ? L.bm : L.am; c.board = this.board?.(c.to) ?? null; c.name = null; this._fill(c); this.on.set(id, c); this.stats.made++; return true;
  }
  // those on it: how many get off at each stop to come (more in the towns than out on the road). Who they are is seen when they do
  _fill(c) { const L = c.line, h = this.game.env?.hour ?? 12, n = Math.round((8 + 34 * busy(h)) * (0.5 + frac(mix(c.lk, L.id)) * 0.7) * (L.local ? 0.6 : 1)), S = this._stops(c, c.ls + c.ldir * 30); c.riders = new Map(); if (!S.length) return; for (let i = 0; i < n; i++) { const j = Math.min(S.length - 1, Math.floor(Math.pow(Math.random(), 1.6) * S.length)); c.riders.set(S[j].i, (c.riders.get(S[j].i) || 0) + 1); } }
  aboard(c) { let n = this.riding?.c === c ? 1 : 0; for (const v of c.riders?.values() || []) n += v; return n; }
  // the stops it's still to come to from s on, in order: { i, id, s, name }
  _stops(c, s = c.ls) { const L = c.line, D = c.ldir, out = []; for (let j = 0; j < L.st.length; j++) { const i = D > 0 ? j : L.st.length - 1 - j, q = L.st[i]; if ((q.s - s) * D > 0) out.push({ i, id: q.id, s: q.s, name: stopName(q.id) }); } return out; }
  _keep(k, c, dt) {
    const T = this.game.traffic; if (!T.cars.includes(c)) { this.on.delete(k); if (this.riding?.c === c) this.leave(true); if (c.lineEnd) this.off.add(k); else this._note(k, c); return; } if (c.state !== 'drive') { c.line2 = c.line; return; }
    // (it's still rolling the last metre as they set off for its door; and it waits for whoever's nearly there)
    if (c.getting?.length) { const d = this._door(c); c.getting = c.getting.filter((p) => p.board?.door && this.game.peds.peds.includes(p) && !p.down); for (const p of c.getting) { p.board.x = d.x; p.board.z = d.z; } if (c.dwell > 0 && c.dwell < 1.2 && c.getting.length && (c.held = (c.held || 0) + dt) < 14) c.dwell = 1.2; if (!(c.dwell > 0)) { for (const p of c.getting) p.board = null, p.stand = p._was || null; c.getting = null; c.held = 0; } }
    if ((c.lt -= dt) <= 0) { c.lt = 0.3; c.nOn = this.aboard(c); const L = c.line, D = c.ldir, q = this._along(L, c.x, c.z, c.ls - 60, c.ls + 90); if (q.d < 45) { if ((q.s - c.ls) * D > -25) c.ls = q.s; c.astray = 0; } else if ((c.astray = (c.astray || 0) + 0.3) > 14) { const w = this._along(L, c.x, c.z); if (w.d < 40) { c.ls = w.s; c.astray = 0; } else if (c.astray > 30 && this.riding?.c !== c) { this.stats.lost++; c.lineEnd = true; c.jamOff = true; } }
      // (the end of the line: everybody off, and it goes out of service, out of sight)
      if (!c.lineEnd && ((D > 0 ? L.len - c.ls : c.ls) < 12 || (this._stops(c).some((q) => q.i !== c.served) ? (c.endT = 0) : (c.endT = (c.endT || 0) + 0.3)) > 40)) { c.lineEnd = true; c.jamOff = true; if (this.riding?.c === c) this.leave(); } }
  }
  _note(k, c) { const now = this.now(), due = this._leaves(c.line, c.ldir, c.lk) + this._time(c.line, c.ls, c.ldir); this.late.set(k, clamp(now - due, -60, 900)); }

  // ---------------------------------------------------------------- for its driver (TrafficManager)
  // which way at a junction: the one that keeps nearest to the line, a stretch of it ahead
  choose(c, path, opts) { return this._best(c, path, opts)[0] || opts[0]; }
  _best(c, path, opts) {
    const L = c.line, D = c.ldir, e = path.pts[path.pts.length - 1], here = this._along(L, e[0], e[1], c.ls - 80, c.ls + 160).s; let best = null, bs = 1e9; const o = {};
    for (const n of opts || []) { const to = n.to || n; if (!to?.sample) continue; let sum = 0, m = 0, last = here; for (const f of [0.25, 0.6, 1]) { to.sample(Math.min(to.length * f, 25 + 45 * f), o); const q = this._along(L, o.x, o.z, D > 0 ? here - 15 : here - 170, D > 0 ? here + 170 : here + 15); sum += q.d + Math.max(0, -((q.s - last) * D)) * 0.8; last = q.s; m++; } const w = sum / m + (n.turn === 'uturn' ? 30 : 0) + (to.quiet ? 6 : 0) + ((to.edge?.cls ?? 0) > 6 ? 5 : 0); if (w < bs) { bs = w; best = n; } } return [best, bs];
  }
  // which of the lanes beside each other to be in: the kerb's for a stop to come, then the one from which its line goes on. null: this one's right
  lane(c, path) {
    if (c._lp === path && c._lt > this._still) return c._ln === path ? null : c._ln; c._lp = path; c._lt = this._still + 0.8; c._ln = path; const all = [path, ...path.siblings], kerb = all.find((l) => l.laneIndex === 0);
    if (kerb) { const at = c.s * kerb.length / path.length, q = this._ahead(c, kerb, at); if (q === 'here' || q === 'next') return kerb === path ? null : (c._ln = kerb); }
    if (path.length - c.s < 170) { let bs = this._best(c, path, path.next)[1] - 3; for (const l of all) if (l !== path) { const w = this._best(c, l, l.next)[1] + (l.laneIndex || 0) * 0.5; if (w < bs) { bs = w; c._ln = l; } } } else if (kerb) c._ln = kerb;   // (and else keep to the kerb's, as buses do)
    return c._ln === path ? null : c._ln;
  }
  // a stop it's wanted at on this lane from s on, or just after the junction at its end
  _ahead(c, l, s) {
    const was = c.s; let q = null; try { c.s = s; q = this.stopOn(c, l, 220); if (q && q.at - s > 22) return 'here'; if (l.length - s > 200) return null; const n = this._best(c, l, l.next); if (!n[0] || n[1] > 12) return null; const to = n[0].to || n[0]; if (!to.stopIds) return null; c.s = -(l.length - s) - (n[0].to ? n[0].length || 0 : 0); return this.stopOn(c, to, 220) ? 'next' : null; } finally { c.s = was; }
  }
  // the next place it's to stop at on this lane: how far along it, or null. (Where somebody waits for it or wants off; else it goes by, as they do)
  stopOn(c, path, far = 90) {
    if (path.kind !== 'lane' || c.lineEnd) return null; if (path.stopIds) for (let i = 0; i < path.stopIds.length; i++) { const at = path.stops[i]; if (at < c.s - 3 || at - c.s > far) continue; const id = path.stopIds[i], j = c.line.st.findIndex((q) => q.id === id || (q.s - c.ls) * c.ldir > -20 && Math.abs(q.s - c.ls) < far + 40 && near2(q.id, id)); if (j < 0 || c.served === j) continue; if (!this._wanted(c, j, path, at)) continue; return { at, j, id }; } // (yours, where the map's stop is on no lane of ours: at the roadside there all the same)
    const R = this.riding; if (R?.c === c && R.at !== undefined && R.at !== null) { const at = c.s + Math.max(0, (R.at - c.ls) * c.ldir); if (at > 6 && at < path.length - 5) return { at, j: -1, id: -1 }; if ((R.at - c.ls) * c.ldir < 5) R.at = c.ls + c.ldir * 25; }
    if (R?.c === c && R.off !== null && R.off !== undefined && c.served !== R.off) { const q = c.line.st[R.off], a = (q.s - c.ls) * c.ldir; if (a < -40) { const n = this._stops(c)[0]; R.off = n ? n.i : null; } else if (a < far && !path.stops?.some((e) => Math.abs(e - c.s - a) < 60)) { const at = c.s + Math.max(0, a); if (at > 6 && at < path.length - 5) return { at, j: R.off, id: q.id }; } }
    return null;
  }
  _wanted(c, j, path, at) { if ((c.riders?.get(j) || 0) > 0 || this.riding?.c === c && (this.riding.off === j)) return true; const P = this.game.peds?.peds || []; path.sample(at, _o); const y = this.game.onFoot; if (y?.active && hyp(y.state.x - _o.x, y.state.z - _o.z) < 9) return true; for (const p of P) if (p.stand?.kind === 'bus' && hyp(p.x - _o.x, p.z - _o.z) < 13 && this.takes(c, p)) return true; return false; }
  // (whoever's on the way to work or college has a place of their own, the same every day; a family out together goes to the same one, another each day)
  _home(p) { const m = p.who?.mine, w = p.trip?.do; if (!m) return p.who?.seed ?? 1; return w === 'towork' || w === 'tocollege' ? mix(m.seed, 31) : mix(m.home?.seed ?? m.seed, this.game.life?.day ?? 0); }
  // does this bus go where they're going?
  takes(c, p) { const r = this.rideOf(p); if (!r || (r.L === c.line && r.dir === c.ldir)) return true; const M = (c.goes ||= new Map()), k = `${r.x | 0},${r.z | 0}`; let q = M.get(k); if (q === undefined) { q = this._along(c.line, r.x, r.z); M.set(k, q); } return q.d < 260 && (q.s - c.ls) * c.ldir > 150; }   // (any bus that goes by there)
  // how many wait at a stop: by how much goes from it, and the hour
  crowd(sp) { const k = sp.key; const C = (this._cr ||= new Map()); let g = C.get(k); if (g === undefined) { g = 0; for (const q of this.from(sp.x, sp.z, 40, sp.yaw)) g += Math.sqrt(q.L.g + 0.2); C.set(k, g); if (C.size > 300) C.delete(C.keys().next().value); } return g ? Math.round(clamp(0.8 + g * 0.55, 1, 7) * (0.25 + 0.75 * busy(this.game.env?.hour ?? 12))) : 0; }
  // where somebody waiting is off to: one of the places the buses of their stop go, the bigger ones sooner; the same each day
  rideOf(p) {
    if (p.ride !== undefined) return p.ride; const L = this.from(p.stand?.x ?? p.x, p.stand?.z ?? p.z, 60, p.stand?.yaw); if (!L.length) return (p.ride = null); let sum = 0; for (const q of L) sum += Math.sqrt(q.L.g + 0.3); let r = frac(mix(this._home(p), 5)) * sum, pick = L[0]; for (const q of L) if ((r -= Math.sqrt(q.L.g + 0.3)) <= 0) { pick = q; break; }
    const S = pick.L.st.map((q, i) => ({ i, ...q })).filter((q) => (q.s - pick.s) * pick.dir > 250); const end = pick.dir > 0 ? pick.L.len : 0, u = frac(mix(this._home(p), 9)), q = u > 0.55 || !S.length ? null : S[Math.floor(u / 0.55 * S.length) % S.length], e = this.at_(pick.L, q ? q.s : end, {}); return (p.ride = { L: pick.L, dir: pick.dir, id: q ? q.id : -1, x: e.x, z: e.z, name: (q && stopName(q.id)) || (pick.dir > 0 ? pick.L.b : pick.L.a) });
  }
  // the lines one can take from (x, z), each way: { L, dir, s }. (yaw: the way a stop's shelter faces: only those that go by on its own side)
  from(x, z, r = 40, yaw = null) { const tx = yaw === null ? 0 : Math.cos(yaw), tz = yaw === null ? 0 : -Math.sin(yaw), o = {}; const out = [], seen = new Set(); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const L of this.grid?.get(`${Math.floor(x / CELL) + a},${Math.floor(z / CELL) + b}`) || []) { if (seen.has(L)) continue; seen.add(L); const q = this._along(L, x, z); if (q.d > r) continue; this.at_(L, q.s, o); const w = yaw === null ? 0 : o.dx * tx + o.dz * tz; if (L.len - q.s > 300 && w > -0.2) out.push({ L, dir: 1, s: q.s }); if (q.s > 300 && w < 0.2) out.push({ L, dir: -1, s: q.s }); } return out; }
  // the next buses here: { to, ml, t (seconds from now), at (the clock) }
  next(x, z, n = 4, yaw = null, r = 40) {
    const now = this.now(), out = []; for (const { L, dir, s } of this.from(x, z, r, yaw)) { const near = this.near?.find((q) => q.L === L), at = near && Math.abs(near.sq - s) < 900 ? near.sq : s, go = this._time(L, s, dir), ph = this._leaves(L, dir, 0), k0 = Math.ceil((now - go - ph) / L.H); let m = 0; for (let k = k0 - 1; k < k0 + Math.min(60, L.N) && m < 2; k++) { if (!this._runs(L, dir, k, at)) continue; const id = `${L.id}:${dir}:${k}`, c = this.on.get(id); let t = this._leaves(L, dir, k) + go + (this.late.get(id) || 0) - now; if (c) { const left = (s - c.ls) * dir; if (left < -5) continue; t = Math.max(4, left / RUN); } else if (t < 0 || this.off.has(id)) continue; out.push({ to: dir > 0 ? L.b : L.a, ml: dir > 0 ? L.bm : L.am, t, at: this.clock(now + t), L, dir }); m++; } }
    return out.sort((a, b) => a.t - b.t).filter((q, i, A) => A.findIndex((w) => w.to === q.to && Math.abs(w.t - q.t) < 40) === i).slice(0, n);
  }

  // ---------------------------------------------------------------- at the stop (from the traffic, once it stands there)
  arrived(c, j) {
    const G = this.game, P = G.peds, life = G.life; if (j >= 0) c.served = j; this.stats.stops++; const door = this._door(c); let on = 0, offN = Math.min(c.riders?.get(j) || 0, 4); c.riders?.delete(j);
    // (off first: whoever lives round here and is on the way home from work or college, else somebody with business in this place)
    for (let i = 0; i < offN; i++) { const who = this._comes(door, life); if (who && P?.alight?.(door, who, i * 0.9)) this.stats.alighted++; }
    // (then on, those it takes where they want to go)
    for (const p of P?.peds || []) if (p.stand?.kind === 'bus' && !p.down && hyp(p.x - door.x, p.z - door.z) < 14 && this.takes(c, p)) { const r = p.ride, e = r ? this._along(c.line, r.x, r.z) : null, k = !e ? -1 : c.line.st.reduce((b, q, i) => (Math.abs(q.s - e.s) < (b < 0 ? 400 : Math.abs(c.line.st[b].s - e.s)) ? i : b), -1); P.boards(p, door); (c.getting ||= []).push(p); on++; this.stats.boarded++; const to = k >= 0 && (c.line.st[k].s - c.ls) * c.ldir > 0 ? k : c.ldir > 0 ? c.line.st.length - 1 : 0; c.riders?.set(to, (c.riders.get(to) || 0) + 1); }
    if (this.riding?.c === c && (this.riding.off === j || j < 0)) this.leave(); return 5 + Math.min(14, on * 1.8 + offN * 1.3);
  }
  _door(c) { const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), w = c.spec.w, l = c.spec.l; return { x: c.x + fz * (w / 2 + 0.35) + fx * (l / 2 - 1.8), z: c.z - fx * (w / 2 + 0.35) + fz * (l / 2 - 1.8), yaw: Math.atan2(fz, -fx) }; }
  _comes(door, life) { if (!life?.on) return { who: null }; for (const T of life.out || []) if (T.back && T.s?.bus && !life.about.has(T.p.id) && T.p.role !== 'child' && hyp(T.from.x - door.x, T.from.z - door.z) < 160) return life._going(T); const T = life.stranger({}); return T ? { who: life.look(T.p), trip: T } : { who: null }; }

  // ---------------------------------------------------------------- you
  // at a stop: what comes, and when; beside a bus that stands there: get on. On it: where it is, and get off
  you(input) {
    const G = this.game, of = G.onFoot, R = this.riding; this.html = null; if (!this.lines) return;
    if (R) { const c = R.c, S = this._stops(c).filter((q) => q.i !== c.served), a = S[0];   // (not the one it's standing at, a metre short of it)
      this.html = `<b>${c.to}</b> bus · ${a ? `next ${a.name || 'stop'}` : 'the last stop'} · ${R.off !== null && R.off !== undefined ? `getting off at <b>${stopName(c.line.st[R.off].id) || 'the next stop'}</b>` : '<span class="key" data-act="event">E</span> get off at the next stop'}`; // (out in the country the next stop can be miles off: one calls out, and the driver pulls up)
      const far = a && Math.abs(a.s - c.ls) > 700; if (far && R.off == null && R.at == null) this.html = `<b>${c.to}</b> bus · next ${a.name || 'stop'} ${(Math.abs(a.s - c.ls) / 1000).toFixed(1)} km · <span class="key" data-act="event">E</span> call out: stop here`; else if (R.at != null) this.html = `<b>${c.to}</b> bus · the driver's pulling up`;
      if (input.consume('event')) { if (far && R.off == null) R.at = c.ls + c.ldir * 60; else if (a) R.off = a.i; else if (c.v < 1.5) this.leave(); } return; }
    if (!of?.active || of.dead || of.seq || of.inter?.busy || G.interiors?.active || G.story?.active || G.story?.cs) return; const s = of.state; const best = this.door; if (best) { const fare = this.fare(best); this.html = `<b>${best.to}</b> ${best.toMl || ''} · ${best.type === 'ksrtc' ? 'KSRTC' : 'private bus'} · <span class="key" data-act="event">E</span> get on, ₹${fare} and up`; if (input.consume('event')) this.board_(best, fare); return; }
    if ((this._nt = (this._nt ?? 0) - (this._dt || 0.016)) <= 0) { this._nt = 0.5; this._stop = (G.world.standSpots?.(s.x, s.z, 7) || []).filter((q) => q.kind === 'bus')[0] || null; this._list = this._stop ? this.next(this._stop.x, this._stop.z, 3, this._stop.stand ? null : this._stop.yaw) : null;
      // (at the town's stand, whose own buses only stand there: the next ones on the road by it, and how far off that stop is)
      this._off = 0; if (this._stop?.stand && !this._list.length) { let b = null, bd = 450; for (const q of DATA?.stops || []) { const d = hyp(q[0] - s.x, q[1] - s.z); if (d < bd) { bd = d; b = q; } } if (b) { this._list = this.next(b[0], b[1], 3); this._off = Math.max(10, Math.round(bd / 10) * 10); } } }
    if (this._stop) { const L = this._list || []; this.html = `<b>${this._stop.name || 'Bus stop'}</b>${L.length ? ' · ' + L.map((q) => `${q.to} ${q.at}`).join(' · ') : this._stop.stand && !this._off ? '' : ' · no more buses today'}${L.length && this._off ? ` · from the stop ${this._off} m off` : ''}`; }
  }
  _beside() { const G = this.game, of = G.onFoot; if (this.riding || !of?.active || of.dead || of.seq || of.inter?.busy || G.interiors?.active || G.story?.active) return null; const s = of.state; let best = null, bd = 4.5; for (const c of this.on.values()) if (c.dwell > 0.4 && c.v < 0.3 && !c.lineEnd && this._stops(c).some((q) => q.i !== c.served)) { const d = this._door(c), e = hyp(d.x - s.x, d.z - s.z); if (e < bd) { bd = e; best = c; } } return best; }
  fare(c) { return c.type === 'ksrtc' ? 12 : 10; }
  board_(c, fare) { const G = this.game, of = G.onFoot; if (G.save.data.cash < fare) { G.ui.toast(`The fare is ₹${fare}`, 'warn', 2); return; } G.save.addCash(-fare, 'bus'); G.audio?.playEvent('purchase'); this.riding = { c, off: null, s0: c.ls, paid: fare, yaw: c.yaw + 0.5, pitch: 0.2 }; c.keep = true; c.dwell = Math.min(c.dwell, 2.5); of.ride?.(true); G.ui.toast(`On the bus to ${c.to}`, 'cash', 2.4); }
  leave(gone = false) { const R = this.riding, G = this.game, of = G.onFoot; if (!R) return; this.riding = null; const c = R.c, d = this._door(c), more = Math.max(0, Math.round(Math.abs(c.ls - R.s0) / 1000 * 1.1) - 1); c.keep = false; of.state.x = d.x + Math.sin(d.yaw) * 0.7; of.state.z = d.z + Math.cos(d.yaw) * 0.7; of.state.y = G.world.footY(of.state.x, of.state.z, 1e4); of.state.yaw = of.camYaw = d.yaw; of.state.vx = of.state.vz = 0; of.ride?.(false); if (more) G.save.addCash(-Math.min(more, G.save.data.cash), 'bus'); if (!gone) G.ui.toast(`Off the bus${more ? `. ₹${more} more for the way` : ''}`, '', 2.4); }
  // you're where the bus is, and see it from outside; look about with the mouse
  carry(dt, input, cam) {
    const R = this.riding, of = this.game.onFoot; if (!R) return false; const c = R.c, s = of.state; s.x = c.x; s.z = c.z; s.y = c.y; s.vx = Math.sin(c.yaw) * c.v; s.vz = Math.cos(c.yaw) * c.v; s.speed = c.v; if (!cam) return true; const ic = input.controls, look = ic.mouseLook || Math.abs(ic.lookX) > 0.01; R.yaw -= (ic.lookX || 0) * (ic.mouseLook ? 1 : dt * 3); R.pitch = clamp(R.pitch + (ic.lookY || 0) * (ic.mouseLook ? 1 : dt * 2), 0.05, 1); R.idle = look ? 0 : (R.idle || 0) + dt; if (R.idle > 2.5) { let d = c.yaw + 0.35 - R.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; R.yaw += d * Math.min(1, dt * 0.8); }
    const D = 13, cp = Math.cos(R.pitch), x = c.x - Math.sin(R.yaw) * D * cp, z = c.z - Math.cos(R.yaw) * D * cp, y = c.y + 2.2 + Math.sin(R.pitch) * D; const g = this.game.world.groundHeight(x, z) + 0.5; cam.position.set(x, Math.max(y, g), z); cam.lookAt(c.x, c.y + 1.9, c.z); cam.fov = 58; cam.near = 0.1; cam.updateProjectionMatrix(); return true;
  }
}
const _o = { x: 0, z: 0, dx: 0, dz: 1 };
// (the same place, mapped once for each side of the road)
const near2 = (a, b) => { const A = DATA.stops[a], B = DATA.stops[b]; return A && B && hyp(A[0] - B[0], A[1] - B[1]) < 90; };
