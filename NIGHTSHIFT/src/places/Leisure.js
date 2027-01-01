// Who takes the air, and when: in the parks a few who walk early in the morning, hardly anybody at noon, families, old friends and couples from four o'clock on; on the beaches they come for the sunset and sit in the sand looking out
// to sea, go along the water's edge, the children run; whoever sells peanuts or ice cream stands at the cart, the lifeguard sits up on the post. Where they sit and walk the places themselves say (Parks.js, Payyambalam.js).
const hyp = (a, b) => Math.sqrt(a * a + b * b), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), bell = (h, m, w) => Math.exp(-(((h - m) / w) ** 2));
/** how full it is, 0 to 1 and a bit, at hour h of weekday wd (0 Sunday) */
export function fullAt(kind, h, wd) { const free = wd === 0 || wd === 6 ? 1.35 : 1; if (kind === 'falls') return h < 7.5 || h > 18.4 ? 0 : (0.35 + 0.55 * bell(h, 11.3, 1.9) + 0.75 * bell(h, 16, 1.6)) * free;   /* (a waterfall: by day, before noon and towards evening, most of all at the weekend) */
  if (kind === 'beach') return (0.22 * bell(h, 6.8, 1.0) + 1 * bell(h, 17.9, 1.35) + 0.42 * bell(h, 19.8, 1.0) + (h > 8 && h < 16 ? 0.07 : 0)) * free; return (0.45 * bell(h, 6.7, 0.9) + 0.95 * bell(h, 17.6, 1.5) + (h > 8.5 && h < 16 ? 0.14 : 0)) * free * (h > 20.4 || h < 5 ? 0 : 1); }
// sitting in the sand: knees drawn up and hands on them; or leaning back on the hands, legs out (see Human.posture)
const SIT = [{ hy: 0.17, hz: -0.12, bend: 0.16, k: [0.15, 0.45, 0.24], f: [0.12, 0.07, 0.56], h: [0.14, 0.44, 0.3], head: -0.05, toe: 0, join: 0 }, { hy: 0.16, hz: -0.08, bend: -0.26, k: [0.1, 0.2, 0.36], f: [0.12, 0.09, 0.8], h: [0.27, 0.05, -0.34], head: 0.12, toe: 0, join: 0 }];

export class Leisure {
  constructor(peds) { this.p = peds; this.next = 0; this.seen = new Set(); }
  update(dt, focus) {
    if ((this.next -= dt) > 0) return; this.next = 0.28; const G = this.p, W = G.layout; if (!W.leisure) return; const h = G.life?.hour ?? 12, wd = G.life?.weekday ?? new Date().getDay(), L = W.leisure(focus.x, focus.z, 105);
    for (const k of this.seen) if (!L.some((o) => o.key === k)) this.seen.delete(k);
    for (const q of G.peds) { const S = q.stand; if (!S?.air) continue; if (S.stroll && (S.t = (S.t || 0) + 0.28) > S.rest) this._on(q, S); }
    for (const o of L) {
      const mine = [], first = !this.seen.has(o.key); for (const q of G.peds) { const S = q.stand || q.board?.then; if (S?.air && S.spot === o.key) mine.push(q); }
      const cap = clamp(G.max * 0.62, 5, 24) * (o.busy ?? 1), want = Math.min(o.most ?? 40, Math.round(cap * fullAt(o.kind, h, wd) * (1 - 0.88 * (G.rain || 0)))), there = mine.filter((q) => !(q.stand || q.board.then).work).length;
      const work = (o.work || []).find((s, i) => h > s.from && h < s.to && (G.rain || 0) < 0.6 && !mine.some((q) => q.stand?.work === i + 1)); if (work && G.peds.length < G.max + 30) { this._work(o, work, o.work.indexOf(work) + 1); return; }
      if (there < want) { if (G.peds.length >= G.max + 26) return; if (this._come(o, first)) return; } else if (there > want + 1 && !first) { const q = mine.find((e) => e.stand && !e.stand.work && !e.who?.child); if (q) this._home(o, q); }
      if (there >= want) this.seen.add(o.key);
    }
  }
  _hidden(x, z) { const G = this.p; return hyp(x - G._cx, z - G._cz) > 62 || (x - G._cx) * G._fx + (z - G._cz) * G._fz < -2; }
  _new(who, x, z, yaw, stand) { const G = this.p, L = G.life, T = L?.on && !(who.age < 14) ? L.stranger(who) : null, p = { t: 0, per: 1, dir: 1, speed: 1.1, ...G._somebody(T ? L.look(T.p) : null, T ? {} : who) }; p.x = x; p.z = z; p.yaw = yaw; p.stand = stand; if (stand.fy !== undefined) p.fy = stand.fy; G.peds.push(p); if (T) L.arrived(p, T); return p; }
  _taken(x, z, r = 0.55) { return this.p.peds.some((q) => { const a = q.stand || q.board?.then; return a && hyp(a.x - x, a.z - z) < r; }); }
  // one more, or a few who belong together
  _come(o, first) {
    const R = Math.random, base = { talk: false, air: true, play: true, spot: o.key, kind: 'rest' }, ok = (s) => (first || this._hidden(s.x, s.z)) && !this._taken(s.x, s.z);
    if (o.lines?.length && R() < (o.kind === 'beach' ? 0.42 : 0.4)) {
      // walking: along a path of the park, or by the water
      const line = o.lines[Math.floor(R() * o.lines.length)], i = Math.floor(R() * line.length), s = line[i]; if (!ok({ x: s[0], z: s[1] })) return false; const kid = o.kind === 'beach' && R() < 0.36, p = this._new(kid ? { age: 6 + Math.floor(R() * 7) } : {}, s[0], s[1], 0, { ...base, x: s[0], z: s[1], yaw: 0, stroll: line, at: i, dir: R() < 0.5 ? -1 : 1, rest: 0, kid }); if (p.who?.child || kid) p.hurry = true; return true;
    }
    const F = (o.sits || []).filter((s) => ok(s)); if (!F.length) return false; const s = F[Math.floor(R() ** (o.kind === 'beach' ? 1.9 : 1) * F.length)];
    if (!s.sand) { this._new({}, s.x, s.z, s.yaw, { ...base, x: s.x, z: s.z, yaw: s.yaw, sit: s.h, talk: R() < 0.35, fy: s.y }); return true; }
    const n = [1, 2, 2, 3, 4][Math.floor(R() * 5)], c = Math.cos(s.yaw), z = Math.sin(s.yaw); for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * 0.82, x1 = s.x + c * a, z1 = s.z - z * a, kid = n > 2 && i === n - 1; if (this._taken(x1, z1)) continue; this._new(kid ? { age: 5 + Math.floor(R() * 8) } : n === 2 ? { sex: i ? 'f' : 'm' } : {}, x1, z1, s.yaw, { ...base, x: x1, z: z1, yaw: s.yaw + (R() - 0.5) * 0.3, sand: 1 + (R() < 0.3 ? 1 : 0), talk: n > 1 && i === 0 }); } return true;
  }
  _work(o, s, i) { this._new(s.who || { sex: 'm', age: 28 + Math.floor(Math.random() * 30) }, s.x, s.z, s.yaw, { x: s.x, z: s.z, yaw: s.yaw, talk: false, air: true, play: true, spot: o.key, kind: 'rest', work: i, sells: s.sells, sit: s.h, fy: s.y }); }
  // on along the way they're walking; at its end they stand a while and turn round
  _on(q, S) { const L = S.stroll, path = []; let i = S.at; const n = 5 + Math.floor(Math.random() * 7); for (let k = 0; k < n; k++) { if (i + S.dir < 0 || i + S.dir >= L.length) break; i += S.dir; path.push({ x: L[i][0], z: L[i][1] }); } if (!path.length) { S.dir = -S.dir; S.t = 0; S.rest = 2 + Math.random() * 5; return; } const e = L[i], a = path[path.length - 1], b = path.length > 1 ? path[path.length - 2] : q; q.stand = null; q.ox = q.oz = 0; q.board = { path, free: true, then: { ...S, x: e[0], z: e[1], at: i, t: 0, rest: S.kid ? Math.random() * 1.2 : Math.random() < 0.7 ? 0 : 2 + Math.random() * 6, yaw: Math.atan2(a.x - b.x, a.z - b.z) } }; }
  _home(o, q) { const G = this.p; if (q.human?.shot) q.human.clearAction?.(0.3); const at = o.gate || q, r = G.layout.pedNear?.(at.x, at.z, 90, 3)?.[0]; q.stand = null; q.fy = undefined; q.ox = q.oz = 0; if (!r) { if (this._hidden(q.x, q.z)) q.goT = true; else q.board = { path: [{ x: at.x, z: at.z }], free: true }; return; } q.board = { path: [...(o.gate ? [{ x: o.gate.x, z: o.gate.z }] : []), { x: r.x, z: r.z }], seg: r.g, free: true }; }
  /** after a body in the sand has been animated: down on it */
  pose(p) { const S = p.stand, h = p.human; if (!h || p.talking) return; h.posture(SIT[S.sand - 1], 1); }
}

