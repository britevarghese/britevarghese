// Who comes to pray, and what they do there. By the hour and the day: a temple early in the morning and at lamp-lighting, a mosque at its five times (and full on Friday at noon), a church at the morning
// mass and all Sunday morning; the neighbours whose day plan has it (life/Day.js) first, then others from round about. They come in by the door, go to their place, pray as one does there - together in a
// mosque, in rows; standing, sitting and kneeling in a church; hands folded before the shrine, then once round it, in a temple - and go home again.
const hyp = (a, b) => Math.sqrt(a * a + b * b), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), PI = Math.PI, HOLY = { 6: 'church', 7: 'temple', 8: 'mosque' };
export const TIMES = [[5.1, 5.8], [12.45, 13.25], [15.7, 16.35], [18.35, 19.05], [19.75, 20.4]];
/** how many there are at hour h (0..24) of weekday wd (0 Sunday) */
export function crowdAt(kind, h, wd, seats) {
  if (kind === 7) { const m = Math.exp(-(((h - 7) / 1.5) ** 2)) * 8, e = Math.exp(-(((h - 18.6) / 0.95) ** 2)) * 14; return Math.min(seats, Math.round(h > 4.6 && h < 10.8 || h > 16.8 && h < 20.6 ? 1 + (m + e) * (wd === 2 || wd === 5 ? 1.25 : 1) : 0)); }
  if (kind === 8) { const i = TIMES.findIndex(([a, b]) => h > a && h < b); return Math.min(seats, i < 0 ? (h > 5 && h < 21 ? 1 : 0) : i === 1 && wd === 5 ? 40 : [9, 13, 11, 20, 14][i]); }
  if (wd === 0 && h > 6.4 && h < 11.2) return Math.min(seats, 34); if (h > 6.2 && h < 7.4) return Math.min(seats, 13); if (h > 17.4 && h < 18.4) return Math.min(seats, 6); return h > 5.5 && h < 19 ? Math.min(seats, 2) : 0;
}
// the postures, for somebody 1.75 m tall, metres in their own frame (y up, z ahead; the left side, mirrored for the right): the hips and how far the trunk is bent, knees, feet, hands, the head
const P = {
  up: { hy: 0.95, hz: 0, bend: 0, k: [0.1, 0.5, 0.02], f: [0.1, 0.085, -0.02], h: [0.2, 0.86, 0.06], head: 0 },
  fold: { hy: 0.95, hz: 0, bend: 0.03, k: [0.1, 0.5, 0.02], f: [0.1, 0.085, -0.02], h: [0.03, 1.12, 0.2], head: 0.32 },
  bow: { hy: 0.93, hz: -0.16, bend: 1.42, k: [0.11, 0.5, -0.06], f: [0.1, 0.085, 0], h: [0.15, 0.56, 0.06], head: -0.1 },
  down: { hy: 0.5, hz: -0.02, bend: 2.12, k: [0.12, 0.07, 0.06], f: [0.09, 0.09, -0.36], h: [0.25, 0.04, 0.5], head: 0.35, toe: 1 },
  sit: { hy: 0.27, hz: -0.2, bend: 0.1, k: [0.14, 0.08, 0.2], f: [0.08, 0.07, -0.22], h: [0.14, 0.27, 0.12], head: 0.3, toe: 1 },
  kneel: { hy: 0.5, hz: -0.04, bend: 0.06, k: [0.11, 0.07, 0.02], f: [0.1, 0.09, -0.38], h: [0.035, 0.86, 0.26], head: 0.25, toe: 1, join: 1 },
};
const mix = (a, b, u, o) => { for (const q of ['hy', 'hz', 'bend', 'head']) o[q] = a[q] + (b[q] - a[q]) * u; for (const q of ['k', 'f', 'h']) for (let i = 0; i < 3; i++) o[q][i] = a[q][i] + (b[q][i] - a[q][i]) * u; o.toe = (a.toe || 0) + ((b.toe || 0) - (a.toe || 0)) * u; o.join = (a.join || 0) + ((b.join || 0) - (a.join || 0)) * u; return o; };
// one round of the prayer in a mosque (what, how many seconds), two of them and then sitting; a mass
const RAKAT = [['fold', 15], ['bow', 5], ['up', 2.5], ['down', 6], ['sit', 3], ['down', 6], ['fold', 11], ['bow', 5], ['up', 2.5], ['down', 6], ['sit', 3], ['down', 6], ['sit', 16]], MASS = [['bench', 46], ['pray', 18], ['kneel', 20], ['pray', 9]], LEN = (L) => L.reduce((a, q) => a + q[1], 0), nowIn = (L, t) => { t %= LEN(L); for (const [n, s] of L) { if (t < s) return n; t -= s; } return L[0][0]; };

export class Prayer {
  constructor(peds) { this.p = peds; this.t = 0; this.next = 0; this.seen = new Map(); }
  get life() { return this.p.life; }
  crowd(o) { const e = this.life?.game?.env || this.p.env, h = this.life?.hour ?? e?.hour ?? 9; const wd = this.life?.weekday ?? new Date().getDay(); return Math.min(crowdAt(o.kind, h, wd, o.seats.length), this.p.most || 30); }
  // the way between the door and a place, out of the pews' and pillars' way: [{x, z}...] from the seat out
  way(o, s) { const f = [Math.sin(o.yaw), Math.cos(o.yaw)], dx = s.x - o.x, dz = s.z - o.z, a = dx * f[1] - dz * f[0], c = dx * f[0] + dz * f[1], at = (x, z) => ({ x: o.x + f[1] * x + f[0] * z, z: o.z - f[0] * x + f[1] * z }); if (o.kind === 6) return [at(clamp(a, -0.35, 0.35), c), at(0, o.D / 2 - 1), at(0, o.D / 2 + 2.6)]; if (o.kind === 8) return [at(a * 0.3, c + 1), at(0, o.D / 2 - 3), at(0, o.D / 2 + 2.6)]; const side = o.W > 12.5 && Math.min(o.W, o.D) > 12.5; return side ? [at((a < 0 ? -1 : 1) * Math.min(o.W * 0.26, 3.6), c + 0.6), at((a < 0 ? -1 : 1) * Math.min(o.W * 0.26, 3.6), o.D * 0.26), at(0, o.D / 2 - 1.6), at(0, o.D / 2 + 3)] : [at(a * 0.4, Math.max(c, o.D / 2 - 0.5)), at(0, o.D / 2 + 2.4)]; }
  update(dt, focus) {
    this.t += dt; if ((this.next -= dt) > 0) return; this.next = 0.45; const G = this.p, W = G.layout; if (!W.prayPlaces) return; const L = W.prayPlaces(focus.x, focus.z, 85); for (const k of this.seen.keys()) if (!L.some((o) => o.key === k)) this.seen.delete(k);
    for (const o of L) {
      const mine = G.peds.filter((q) => q.stand?.spot === o.key || q.board?.then?.spot === o.key), n = this.crowd(o), first = !this.seen.has(o.key); this.seen.set(o.key, 1); if (mine.length < n) { const L2 = first ? n - mine.length : 1; for (let i = 0; i < L2 && G.peds.length < G.max + 34; i++) if (!this._come(o, first)) break; }
      else if (mine.length > n && !first) { const q = mine.filter((e) => e.stand?.pray && (e.prayT || 0) > 25).sort((a, b) => (b.prayT || 0) - (a.prayT || 0))[0]; if (q) this._go(o, q); }
      else if (o.kind === 7 && !first) { const q = mine.find((e) => e.stand?.pray && (e.prayT || 0) > 34 + (e.who?.seed || 0) % 25); if (q) { if (!q.round && o.round) this._round(o, q); else this._go(o, q); } }
      if (mine.length < n) return;   // (one place at a time)
    }
  }
  _seat(o) { const G = this.p, busy = (s) => G.peds.some((q) => { const a = q.stand || q.board?.then; return a && hyp(a.x - s.x, a.z - s.z) < 0.5; }), L = o.seats; if (o.kind === 8) return L.find((s) => !busy(s)); const free = L.filter((s) => !busy(s)); return free.length ? free[Math.floor(G.R() ** 1.7 * free.length)] : null; }
  _come(o, at) {
    const G = this.p, s = this._seat(o); if (!s) return false; let T = this.life?.on ? this.life.pray?.(HOLY[o.kind], o) || this.life.stranger({ sex: o.kind === 8 ? 'm' : null }) : null; const p = { t: 0, per: 1, dir: 1, speed: 0, ...G._somebody(T ? this.life.look(T.p) : null) }; p.speed = Math.min(1.25, G.walkSpeedOf(p.who)); if (o.kind !== 6) p.who = { ...p.who, foot: 'bare' };   /* (shoes stay outside) */ const stand = { x: s.x, z: s.z, yaw: s.yaw, talk: false, spot: o.key, kind: 'pray', pray: o.kind, at: s, sitH: s.sit === undefined ? 0 : s.sit - s.y };
    if (at) { p.x = s.x; p.z = s.z; p.gy = s.y; p.yaw = s.yaw; p.stand = stand; p.prayT = G.R() * 30; } else { const w = this.way(o, s).reverse(); p.x = w[0].x; p.z = w[0].z; p.gy = undefined; p.yaw = Math.atan2(w[1].x - w[0].x, w[1].z - w[0].z); p.board = { path: [...w.slice(1), { x: s.x, z: s.z }], then: stand, free: true }; } G.peds.push(p); if (T) this.life.arrived(p, T); return true;
  }
  _go(o, q) { const G = this.p, w = this.way(o, q.stand), d = w.at(-1), r = G.layout.pedNear?.(d.x, d.z, 60, 3)?.[0]; if (q.human?.shot) q.human.clearAction?.(0.3); q.stand = null; q.ox = q.oz = 0; q.board = r ? { path: [...w, { x: r.x, z: r.z }], seg: r.g, free: true } : { path: w, x: d.x, z: d.z, door: true }; }
  // once round the shrine, by its left, and back
  _round(o, q) { q.round = true; const S = q.stand; q.stand = null; q.ox = q.oz = 0; q.prayT = 0; q.board = { path: [...o.round.map((e) => ({ ...e })), { x: S.x, z: S.z }], then: S, free: true }; }
  // before the body moves: whether they sit on the bench now
  mind(p, dt) { p.prayT = (p.prayT || 0) + dt; const S = p.stand; if (S.pray !== 6 || !S.sitH) return; const m = nowIn(MASS, this.t + (p.who?.seed || 0) % 100 / 70); S.now = m; const sit = m === 'bench' ? S.sitH : 0; if (!!S.sit !== !!sit) { S.sit = sit; if (!sit) p.human?.clearAction?.(0.45); } }
  // after it's been animated: the posture over it
  pose(p, dt) {
    const h = p.human, S = p.stand; if (!h || p.talking || p.chat) return; if (S.pray === 7 || (S.pray === 6 && !S.sitH)) { if (!h.gest && !p.gone) h.gesture('namaste', 9 + (p.who?.seed || 0) % 7); return; }
    const want = S.pray === 8 ? nowIn(RAKAT, Math.max(0, this.t - 0.15 - (p.who?.seed || 0) % 100 / 160)) : S.now === 'kneel' ? 'kneel' : null; if (S.pray === 6 && S.now === 'pray' && !h.gest) h.gesture('namaste', 8);
    const to = P[want || 'up'], C = (p.pz ||= { ...P.up, k: [...P.up.k], f: [...P.up.f], h: [...P.up.h], on: 0 }); C.on += ((want ? 1 : 0) - C.on) * Math.min(1, dt * 4); mix(C, to, 1 - Math.exp(-dt * 3.4), C); if (C.on > 0.03) h.posture(C, C.on);
  }
}
