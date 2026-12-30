// Everybody's life, going on. The people in Kerala's streets aren't made up as you pass: they live in the houses round about (Town.js),
// each with a day of their own (Day.js), and are where that day has them - on the way to school with a child by the hand, at the
// tea stall with a friend, at a stop waiting for the bus to work, in the kitchen at noon. You see them come out at their own door
// and go in at it. Somebody you've met is the same person tomorrow, at the same house, and remembers (Memory.js).
import { Ways } from './Ways.js';
import { family, hash, dice } from './Town.js';
import { plan, nowAt, nextAt, going, OUT, HOLY } from './Day.js';
import { Memory } from './Memory.js';
import { person } from '../player/People.js';
import { bus } from '../core/EventBus.js';
import { living, SCHOOLWALK } from '../story/Living.js';

const hyp = (a, b) => Math.sqrt(a * a + b * b), KIND = { church: 6, temple: 7, mosque: 8, school: 9, hospital: 10 };
const NEAR = 280;   // how far round about the houses' people are followed, m

export class Life {
  constructor(game) { this.ways = new Ways(this);
    this.game = game; this.memory = new Memory(game.save); this.homes = new Map(); this.L = []; this.about = new Map(); this.out = []; this.t = 0; this.far = 0; this.who = new Map(); this.stats = { out: 0, in: 0, met: 0 };
    // what's done to them, or in front of them
    const D = () => this.day, h = () => this.hour, mine = (p) => p?.who?.mine;
    const tell = (p, k, x) => { const m = mine(p); if (!m) return; this.memory.note(m.id, k, D(), h(), x); if (m.home) this.memory.note(`@${m.home.id}`, k, D(), h(), m.role); };
    bus.on('ped:hit', (e) => { if (e.vehicle === game.player) { tell(e.ped, 'ran'); this.saw(e.x, e.z, 'crash', e.ped); } });
    bus.on('ped:struck', (e) => tell(e?.ped, 'hit')); bus.on('ped:ko', (e) => tell(e?.ped, 'hit'));
    bus.on('traffic:hit', (e) => { if (e.impact > 9) this.saw(e.x, e.z, 'crash'); });
  }
  // (their car taken from them: they'll know you, and so will the family)
  robbed(m) { this.memory.note(m.id, 'robbed', this.day, this.hour); }
  get on() { return !!this.game.world?.kerala; }
  get day() { return (this.game.save.data.day ??= 2); }   // (0 is a Sunday)
  get hour() { return this.game.env?.hour ?? 12; }
  // whoever was near enough to see it remembers it
  saw(x, z, k, except = null) { let n = 0; for (const p of this.game.peds?.peds || []) if (p !== except && p.who?.mine && p.who.mine.role !== 'child' && hyp(p.x - x, p.z - z) < 22 && n < 8) { this.memory.note(p.who.mine.id, k, this.day, this.hour); n++; } }

  // ---- the houses about, and who lives in them
  _houses(f) {
    const W = this.game.world, C = W.collision; if (!C) return; const L = [], T = (this._tmp ||= []);
    C.query(f.x - NEAR, f.z - NEAR, f.x + NEAR, f.z + NEAR, T);
    for (const c of T) {
      const B = c.bld; if (!B || B.shop || B.kind > 5 || !(B.house || B.kind === 1 || B.kind === 3) || Math.min(c.hx, c.hz) < 2) continue; const d = hyp(c.cx - f.x, c.cz - f.z); if (d > NEAR) continue;
      const id = `${Math.round(c.cx)},${Math.round(c.cz)}`; let h = this.homes.get(id); if (!h) { h = { id, x: c.cx, z: c.cz, F: family(id) }; h.F.at = h; this.homes.set(id, h); } h.c = c; h.d = d; L.push(h);
    }
    L.sort((a, b) => a.d - b.d); this.L = L.slice(0, 320); this.fx = f.x; this.fz = f.z;
    if (this.homes.size > 500) for (const [id, h] of this.homes) if (hyp(h.x - f.x, h.z - f.z) > 900 && !h.F.people.some((p) => this.about.has(p.id))) this.homes.delete(id);
  }
  // just outside a building's door: where, and which way is out
  // one of those on their way to pray in the place there (`do` holy at o: places/Prayer.js), by their day's plan
  pray(holy, o) { for (const T of this.out) if (T.do === 'worship' && !this.about.has(T.p.id) && T.to && hyp(T.to.x - o.x, T.to.z - o.z) < 60) return T; return null; }
  door(c) {
    if (c._out) return c._out; const D = c.bld.door, at = (side, t) => { const k = side[1] === '+' ? 1 : -1, l = side[0] === 'x' ? [k * (c.hx + 0.9), t] : [t, k * (c.hz + 0.9)], n = side[0] === 'x' ? [k, 0] : [0, k]; return { x: c.cx + l[0] * c.cos + l[1] * c.sin, z: c.cz - l[0] * c.sin + l[1] * c.cos, yaw: Math.atan2(n[0] * c.cos + n[1] * c.sin, -n[0] * c.sin + n[1] * c.cos), side, t }; };
    if (D) return (c._out = at(D.side, D.t));
    // (none of its own yet: the side that's nearest a road)
    const G = this.game.world.layout; let best = null, bd = 1e9; for (const s of ['x+', 'x-', 'z+', 'z-']) { const q = at(s, 0); let d = 60; for (let k = 1; k < 30; k++) if (G.onCarriageway(q.x + Math.sin(q.yaw) * k, q.z + Math.cos(q.yaw) * k, 0.5)) { d = k; break; } if (d < bd) { bd = d; best = q; } } return best;
  }
  // the nearest school, temple, mosque, church, hospital: the real ones, from the map
  _places() {
    const W = this.game.world, P = (this.places ||= {}); if (this._pv === W.tiles?.size) return P; this._pv = W.tiles?.size; for (const k in KIND) P[k] = [];
    for (const t of W.tiles?.values() || []) for (const c of t.landmarks || []) for (const k in KIND) if (c.bld.kind === KIND[k]) P[k].push(c); return P;
  }
  // the n-th nearest of them
  _near(L, x, z, most, n = 1, pick = 0) { const S = []; for (const c of L) { const d = hyp(c.cx - x, c.cz - z); if (d < most) S.push([d, c]); } if (!S.length) return null; S.sort((a, b) => a[0] - b[0]); return S[Math.min(S.length - 1, pick % n)][1]; }
  // the shops (and offices) about a house: looked up once for each house
  _shops(h) {
    if (h.shops && (h.shops.length > 3 || h.shopsV === this._pv)) return h.shops; h.shopsV = this._pv; const C = this.game.world.collision, T = (this._t3 ||= []); let L = [];
    for (const R of [160, 380, 800]) { C.query(h.x - R, h.z - R, h.x + R, h.z + R, T); L = T.filter((c) => c.bld && (c.bld.shop || c.bld.kind === 4)); if (L.length > 9) break; } L.sort((a, b) => hyp(a.cx - h.x, a.cz - h.z) - hyp(b.cx - h.x, b.cz - h.z)); return (h.shops = L.slice(0, 14));
  }
  // where something is for somebody: { x, z, c (a building to go in at), stop, tea } - or, none being near, a way to go
  where(at, p) {
    const h = p.home.at || p.home, key = `${at}`, M = (p._at ||= {}), was = M[key]; if (was && (!was.way || was.v === this._pv)) return was; const P = this._places(), x = h.x, z = h.z, S = at === 'tea' || at === 'bus' ? this.game.world.standSpots?.(x, z, 700) || [] : null; let c = null, spot = null, k = hash(p.id + at) >>> 3;
    if (at === 'home') c = h.c; else if (KIND[at]) c = this._near(P[at], x, z, 2600); else if (at === 'tea' || at === 'bus') { const L = S.filter((s) => s.kind === at).sort((a, b) => hyp(a.x - x, a.z - z) - hyp(b.x - x, b.z - z)); spot = L[Math.min(L.length - 1, at === 'tea' ? k % 2 : 0)]; }
    else if (at === 'work') { const L = this._shops(h); c = L.length ? L[k % L.length] : null; } else if (at === 'friend') { const L = this.L.filter((q) => q !== h && hyp(q.x - x, q.z - z) < 260); c = L.length ? L[k % L.length].c : null; } else if (at !== 'ground') { const L = this._shops(h).filter((q) => q.bld.shop); c = L.length ? L[k % Math.min(5, L.length)] : null; }
    let r; if (c) { const d = this.door(c); r = { x: d.x, z: d.z, c, yaw: d.yaw }; } else if (spot) r = { x: spot.x + Math.sin(spot.yaw) * 1.2, z: spot.z + Math.cos(spot.yaw) * 1.2, spot }; else { const a = (hash(h.id + at) % 628) / 100, d = at === 'ground' ? 260 : 700; r = { x: x + Math.sin(a) * d, z: z + Math.cos(a) * d, way: true }; }
    r.v = this._pv; return (M[key] = r);
  }

  // ---- somebody as they look: the same face, build and clothes each time (a child: small, in a school's colours on a school day)
  look(p) {
    const child = p.age < 18, school = child && ['ready', 'breakfast', 'toschool', 'fromschool', 'class', 'snack'].includes(nowAt(p, this.day, this.hour).do) && p.job === 'school'; if (p._who && (p._school || false) === school) return p._who; p._school = school; const w = person(p.seed, { sex: p.sex, age: Math.max(19, p.age), faith: p.home.faith, child: child ? p.age : 0, school, ...(this.game.humans?.place || {}) }); Object.defineProperty(w, 'mine', { value: p, enumerable: false }); w.name = p.name; w.age = p.age; w.temper = p.temper; w.job = p.job === 'home' ? 'homemaker' : p.job || (child ? 'child' : 'retired'); if (child) { w.child = p.age; w.brave = 0; }
    return (p._who = w);
  }
  // the trip somebody's on now: { p, do, from, to, with }, or null if they're not out
  trip(p) {
    const s = nowAt(p, this.day, this.hour); if (!OUT.has(s.do)) return null; const back = s.do.startsWith('from'), H = p.home; let to, from;
    const src = { fromschool: 'school', fromwork: 'work', fromcollege: 'bus' }[s.do]; to = back ? this.where('home', p) : this.where(s.bus && s.do !== 'fromwork' ? 'bus' : s.at, p); from = back ? this.where(s.bus ? 'bus' : src, p) : this.where('home', p); void H;
    const half = (this.hour - s.a) / Math.max(0.05, s.b - s.a), T = { p, do: s.do, s, from, to, back };
    // (there and back again in one: the market, the mosque. The second part of it is the way home)
    if (!back && ['market', 'errand', 'fetch', 'neighbour'].includes(s.do) && half > 0.6) { T.to = from; T.from = to; T.back = true; T.home = true; } return T;
  }
  is(p) { return this.about.has(p.id); }

  // ---- for the streets (world/Pedestrians.js)
  // somebody to come along at (x, z): one whose way it's on. { who, trip, mate }, or null: nobody's out who'd pass here
  walker(x, z, R = Math.random, lane = null) {
    // (is the place on this street? They're the ones to see arriving)
    const on = (to) => { if (!lane || to.way) return 0; const P = lane.pts; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], u = Math.max(0, Math.min(1, ((to.x - a[0]) * dx + (to.z - a[1]) * dz) / (dx * dx + dz * dz || 1))); if (hyp(a[0] + dx * u - to.x, a[1] + dz * u - to.z) < 30) return 300; } return 0; };
    // (a street isn't all schoolchildren, not even at a quarter to nine: a third of it, at most)
    let kids = 0, men = 0, women = 0; for (const q of this.game.peds?.peds || []) if (q.who.child) kids++; else if (q.who.sex === 'f') women++; else men++; const few = women < men * 0.55; /* (nor all men: hers comes first then, if a woman's way is by here) */ const full = kids > Math.max(2, (this.game.peds?.peds.length || 0) * 0.24);
    let best = null, bs = 420; for (const T of this.out) { if (full && (T.p.role === 'child' || T.s.with)) continue; if (this.about.has(T.p.id) || T.lead) continue; const a = hyp(T.from.x - x, T.from.z - z), b = hyp(T.to.x - x, T.to.z - z), way = hyp(T.from.x - T.to.x, T.from.z - T.to.z), s = a + b - way + (T.tries || 0) * 60 + R() * 90 + (b < 25 ? 200 : 0) - (a + b < 900 ? on(T.to) : 0) - (few && T.p.sex === 'f' ? 160 : 0); if (s < bs) { bs = s; best = T; } }
    if (best) { best.tries = (best.tries || 0) + 1; return this._going(best); }
    // (nobody of the houses round here: people from elsewhere, in town for something. The same few hundred of them)
    const h = this.hour; if (h < 5.5 || h > 21.5 || R() < 0.35) return null; for (let i = 0; i < 6; i++) { const F = this.visitor(Math.floor(R() * 420)), p = F && this._adult(F, R); if (!p) continue; const spots = this.game.world.standSpots?.(x, z, 400) || [], b = spots.filter((s) => s.kind === 'bus')[0], to = b ? { x: b.x, z: b.z, spot: b } : { x: x + (R() - 0.5) * 900, z: z + (R() - 0.5) * 900, way: true }; return this._going({ p, do: 'errand', s: { do: 'errand' }, from: { x, z }, to, back: true, away: true }); } return null;
  }
  // somebody, for whatever turns up (a passenger, an onlooker): from elsewhere in the district, like (sex, age)
  stranger({ sex = null, age = null } = {}) {
    for (let i = 0; i < 90; i++) { const F = this.visitor(Math.floor(Math.random() * 420)), p = this._adult(F, Math.random, (q) => (!sex || i > 32 || q.sex === sex) && (!age || i > 24 || Math.abs(q.age - age) < 9)); if (!p) continue; const h = { x: this.fx || 0, z: this.fz || 0, way: true }; return { p, do: 'errand', s: { do: 'errand' }, from: h, to: h, away: true, back: true }; } return null;
  }
  // (somebody with a life who gets out, or down, with nothing said about where they're off to: on the way they were on, or about something of their own)
  errand(p) { const t = this.about.get(p.id)?.trip; if (t?.p === p && t.s) return t; const h = { x: this.fx || 0, z: this.fz || 0, way: true }; return { p, do: 'errand', s: { do: 'errand' }, from: h, to: h, away: true }; }
  // somebody there already who has no life yet (a rider thrown off their scooter, a driver in khaki): one of their own, with the face they have
  adopt(who) { const T = this.stranger({ sex: who.sex, age: who.age }); if (!T) return null; T.p._who = who; T.p._school = false; Object.defineProperty(who, 'mine', { value: T.p, enumerable: false, configurable: true }); who.name = T.p.name; who.age = T.p.age; who.temper = T.p.temper; return T; }
  // one of the grown-ups of a family who's free: as often a woman as they're out at this hour. (It was the first of them, and that's the father: a street of men)
  _adult(F, R = Math.random, ok = null) { const L = F.people.filter((q) => q.age > 18 && !this.about.has(q.id) && (!ok || ok(q))), W = L.filter((q) => q.sex === 'f'), M = L.filter((q) => q.sex !== 'f'), h = this.hour, one = (A) => A[Math.floor(R() * A.length)]; return !W.length ? one(M) : !M.length ? one(W) : R() < (h > 7 && h < 19 ? 0.45 : 0.2) ? one(W) : one(M); }
  // a family from somewhere else in the district
  visitor(n) { const M = (this._far ||= new Map()); if (!M.has(n)) { const f = family(`far:${n}`), P = this.game.world.index?.places || [], q = P.length ? P[hash(f.id) % P.length] : null; f.at = { id: f.id, x: 0, z: 0 }; f.town = q ? q[1] : null; M.set(n, f); } return M.get(n); }
  _going(T) {
    const w = T.s.with, F = T.p.home, c = w && F.people.find((q) => q.id === w), pair = c && !this.about.has(c.id) ? c : null; return { who: this.look(T.p), trip: T, mate: pair ? this.look(pair) : null, mateTrip: pair ? { ...T, p: pair, lead: T.p } : null };
  }
  arrived(p, T) { if (!T) return; p.trip = T; this.about.set(T.p.id, p); this.stats.met++; }
  left(p) { const m = p.who?.mine; if (m && this.about.get(m.id) === p) this.about.delete(m.id); }
  // who's at this stall or stop now: up to n of them. (Those whose day has them there; a stall's own keeper)
  at(kind, spot, n) {
    const L = []; if (kind !== 'train') for (const T of this.out) { if (L.length >= n) break; if (this.about.has(T.p.id) || T.p.role === 'child') continue; const tea = kind === 'tea' ? ['tea', 'teabreak'].includes(T.do) : !!T.s.bus && !T.back || T.do === 'tocollege'; if (tea && T.to.spot && hyp(T.to.x - spot.x, T.to.z - spot.z) < 260) L.push(T); }
    while (L.length < (kind === 'bus' || kind === 'train' ? n : 0) && this.hour > 6 && this.hour < 20.5) { const F = this.visitor(Math.floor(Math.random() * 420)), p = this._adult(F); if (!p) break; L.push({ p, do: 'errand', s: { do: 'errand' }, from: spot, to: spot, away: true }); /* (a family often goes together) */ const q = L.length < n && Math.random() < (kind === 'train' ? 0.6 : 0.35) && F.people.find((o) => o !== p && (o.age > 18 || kind === 'train' && o.age > 6) && !this.about.has(o.id)); if (q) L.push({ p: q, do: 'errand', s: { do: 'errand' }, from: spot, to: spot, away: true }); } return L;
  }
  // (open from six to nine)
  open() { return this.hour > 6.1 && this.hour < 21; }
  keeper(key) { const f = family(`stall:${key}`); f.at ||= { id: f.id, x: 0, z: 0 }; const p = f.people.find((q) => q.age > 24 && q.age < 70) || f.people[0]; p.job = 'stall'; const K = (this._keep ||= new Map()); if (!K.has(key)) K.set(key, p); return K.get(key); }

  // who's at home in this building now, and what they're at: [{ who, do }]
  inside(c) {
    const id = `${Math.round(c.cx)},${Math.round(c.cz)}`; let h = this.homes.get(id); if (!h) { h = { id, x: c.cx, z: c.cz, F: family(id), c }; h.F.at = h; this.homes.set(id, h); }
    return h.F.people.filter((p) => !this.about.has(p.id)).map((p) => ({ p, s: nowAt(p, this.day, this.hour) })).filter((q) => q.s.at === 'home').map((q) => ({ who: this.look(q.p), do: q.s.do, trip: { p: q.p, do: q.s.do, s: q.s, indoors: true } }));
  }
  // is there anything in the way between two places, knee-high and over, for somebody on foot
  clear(x0, z0, x1, z1, skip = null, gates = false) {
    const C = this.game.world.collision, d = hyp(x1 - x0, z1 - z0), n = Math.ceil(d / 0.6), T = (this._c2 ||= []), G = this.game.world; for (let i = 1; i < n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n; C.query(x - 0.3, z - 0.3, x + 0.3, z + 0.3, T); const y = G.groundHeight(x, z); for (const c of T) { if (c === skip || c.off || c.kind === 'none' || c.h < y + 0.45 || (gates && c.gate)) continue; const dx = x - c.cx, dz = z - c.cz; if (Math.abs(dx * c.cos - dz * c.sin) < c.hx + 0.22 && Math.abs(dx * c.sin + dz * c.cos) < c.hz + 0.22) return false; } if (i > 1 && i < n - 1 && G.onCarriageway(x, z, -0.3)) return false; } return true;
  }

  // the way on foot between a door and a place by the road: straight, or out at the yard's gate. [{ x, z }...], or null
  path(door, x, z, skip = null) {
    if (this.clear(door.x, door.z, x, z, skip)) return [{ x, z }]; const W = this.game.world, G = []; for (const t of W.tiles?.values() || []) if (t.gateways && Math.abs(-(t.E0 + 1000) - door.x) < 1100 && Math.abs(t.N0 + 1000 - door.z) < 1100) for (const g of t.gateways) { const d = hyp(g.x - door.x, g.z - door.z); if (d < 26) G.push([d + hyp(g.x - x, g.z - z), g]); }
    G.sort((a, b) => a[0] - b[0]); for (const [, g] of G.slice(0, 4)) { const s = (door.x - g.x) * g.nx + (door.z - g.z) * g.nz > 0 ? 1 : -1, k = g.inn || 1.7, v = g.via, a = { x: g.x + g.nx * s * k, z: g.z + g.nz * s * k }, b = { x: g.x - g.nx * s * 1.3, z: g.z - g.nz * s * 1.3 }; if (!this.clear(a.x, a.z, b.x, b.z, skip, true) || !this.clear(b.x, b.z, x, z, skip)) continue; if (this.clear(door.x, door.z, a.x, a.z, skip)) return [a, b, { x, z }]; if (v && this.clear(door.x, door.z, v.x, v.z, skip) && this.clear(v.x, v.z, a.x, a.z, skip)) return [v, a, b, { x, z }]; } return null;
  }

  // ---- as time goes by
  update(dt) {
    if (!this.on) return; const g = this.game, h = this.hour, S = g.save.data;
    // (midnight: the next day. The clock set by hand, or the real one: only when it really goes round)
    if (this._h !== undefined && h < this._h - 12) { S.day = this.day + 1; this.memory.tidy(S.day); } this._h = h;
    const f = g.focusState; if (!f || g.interiors?.active) return; this.t -= dt;
    // (looked at again as you go, and for a while wherever you come to: a town's houses are there some seconds after you are. Counted
    // once, on arriving, Thalassery had nobody living in it)
    const moved = this.fx === undefined || hyp(f.x - this.fx, f.z - this.fz) > 45, far = this.fx === undefined || hyp(f.x - this.fx, f.z - this.fz) > 300; if (far) this._new = 40; this._new = (this._new || 0) - dt; this._ht = (this._ht || 0) - dt;
    if (moved || (this._ht <= 0 && (!this.L.length || this._new > 0 || this._hv !== g.world.tiles?.size))) { this._ht = this.L.length ? 5 : 2.5; this._hv = g.world.tiles?.size; const n = this.L.length; this._houses(f); if (moved || this.L.length !== n) { this.i = 0; this._out = []; } }
    // who's out just now: a few houses a frame
    // (as many as a third of a millisecond takes)
    const L = this.L; if (!L.length) { if (this.t <= 0) this.t = 2; return; } this._out ||= []; const t0 = performance.now(); for (let k = 0; k < 14 && this.i < L.length && (k < 1 || performance.now() - t0 < 0.35); k++, this.i++) for (const p of L[this.i].F.people) { const T = this.trip(p); if (!T) continue; if (T.s.with && p.role === 'child') T.lead = true; const old = this.out.find((q) => q.p === p); T.tries = old?.tries; this._out.push(T); }
    if (this.i >= L.length) { this.stats.rounds = (this.stats.rounds || 0) + 1; this.out = this._out; this._out = []; this.i = 0; this.stats.list = this.out.length; }
    this.ways.step(0.45);
    if (this.t > 0) return; this.t = 0.6; const P = g.peds; if (!P) return;
    // (the houses near you that have no way straight out: one looked for, a house at a time)
    { const n = this.L.length; for (let k = 0; k < 6 && n; k++) { const o = this.L[this._wi = ((this._wi ?? -1) + 1) % n]; if (o.d > 130) { this._wi = -1; break; } if (o.way !== undefined) continue; const d = this.door(o.c); o.way = (P.layout.pedNear?.(d.x, d.z, 45, 3) || []).some((q) => this.path(d, q.x, q.z)) ? 'straight' : 'round'; if (o.way === 'round') this.ways.of(d, o.c); break; } }
    for (const p of [...P.peds]) { this._on(p, P); if (p.keeps && p.trip && !this.open() && p.d > 30) P.remove(p); }   // (shut for the night)
    this._leave(P, f);
  }
  // somebody on their way: there yet?
  _on(p, P) {
    const T = p.trip; if (!T || !p.seg || p.crossing || p.kerb || p.walkTo || p.board || p.down || p.flee || p.fight || p.hold || T.lead) return; const to = T.to, d = hyp(to.x - p.x, to.z - p.z);
    const far = to.c && !to.spot ? this.ways.done.get(this.ways.key(to)) : null, by = far && hyp(p.x - far.end.x, p.z - far.end.z) < 4;
    if (!to.way && (d < 34 || by) && (T.look || 0) <= this.hour) {
      T.look = this.hour + 0.02; const W = this.path(to, p.x, p.z, to.c) || (by ? [...far.path, { x: p.x, z: p.z }] : null); if (!W) { if (d < 12 && !to.spot) { T.near = (T.near || 0) + 1; } return; } W.pop(); W.reverse();
      const q = p.mate, last = to.spot && ['tea', 'teabreak'].includes(T.do); if (last || (to.spot && !T.back)) return; for (const o of [p, q]) if (o && !(o === q && q.who.child)) { if (o.mate && !o.mate.who.child) o.mate = null; o.walkTo = { path: [...W, { x: to.x + (o === p ? 0 : 0.5), z: to.z }], then: null }; o.goesIn = true; } this.stats.in++; return;
    }
    // (going away from it: round they turn, at the next chance)
    if (d > (T.d ?? 1e9) + 25 && !(T.turned > 2)) { T.turned = (T.turned || 0) + 1; T.d = d; p.dir *= -1; if (p.mate?.seg === p.seg) p.mate.dir = p.dir; } else T.d = Math.min(T.d ?? 1e9, d);
  }
  // out of their own door, where you can see it
  _leave(P, f) {
    if (P.peds.length > P.max + 6) return; const h = this.hour; for (const H of this.L) { if (H.d > 110) break; if (hyp(H.x - f.x, H.z - f.z) < 9) continue; for (const p of H.F.people) { if (this.about.has(p.id)) continue; const s = nowAt(p, this.day, h); if (!OUT.has(s.do) || s.do.startsWith('from') || h - s.a > 0.14 || p._left === this.day * 100 + s.a) continue; const T = this.trip(p); if (!T || (p.role === 'child' && s.with)) continue; p._left = this.day * 100 + s.a; if (P.fromDoor(this._going(T), this.door(H.c), this)) { this.stats.out++; return; } } }
  }

  // two of them talking as they meet, or on their way together: where the other's off to and how things are at home, and it's so.
  // -> [[Malayalam, English], ...], turn by turn, a first; or null: something else
  chat(a, b, R = Math.random) {
    const A = a?.who?.mine, B = b?.who?.mine; if (!A || !B) return null; const kid = A.role === 'child' ? A : B.role === 'child' ? B : null, any = (L) => L[Math.floor(R() * L.length)];
    if (kid) { if (A === kid) return null; const S = SCHOOLWALK[(a.trip || b.trip)?.do]; return S ? any(S) : null; } if (A.home === B.home || R() < 0.35) return null; const Ta = this.tags(a.who), Tb = this.tags(b.who), top = (k, T) => { const L = living(k, T), n = L[0]?.need.length; return L.length ? any(L.filter((l) => l.need.length >= n)).say : null; };
    const out = [any(living('ask', Ta)).say, top('doing', Tb)]; if (!out[1]) return null; if (R() < 0.6) out.push(any(living('asktoo', Ta)).say, top('house', Tb)); out.push(any(living('part', Ta)).say); return out;
  }

  // ---- for the talk: what's true of somebody just now, as words to choose their lines by
  tags(who) {
    const p = who.mine; if (!p) return null; const H = p.home, day = this.day, h = this.hour, s = nowAt(p, day, h), n = nextAt(p, day, h), G = going(H, day), k = H.kids, me = p.role === 'son' || p.role === 'daughter' ? 'grown' : p.role, T = new Set([s.do, `f${H.faith}`, p.sex, p.age < 28 ? 'y' : p.age > 62 ? 'o' : 'a', me, `j${(p.job || '').split(' ')[0]}`]), par = me === 'mother' || me === 'father';
    const q0 = this.about.get(p.id), t = q0?.trip; T.add(t?.indoors ? 'indoors' : t?.away || H.id.startsWith('far:') ? 'visitor' : q0 && H.at && hyp(q0.x - H.at.x, q0.z - H.at.z) < 300 ? 'near' : 'off'); if (t) { T.delete(s.do); T.add(t.do); if (t.home) T.add('homeward'); if (t.away) T.add('visitor'); } T.now = t?.do || s.do; T.next = n?.do; if (n) T.add(`n${n.do}`);
    if (par && k.length) { T.add('kids'); T.add(k.length > 1 ? 'two' : 'one'); T.add(k[0].sex === 'm' ? 'son' : 'daughter'); T.add(k[0].age > 11 ? 'big' : 'small'); } else if (['grandfather', 'grandmother'].includes(me) && k.length) T.add('grand'); else if (!k.length) T.add('nokids');
    if (H.gulf && me === 'mother') T.add('gulf'); if (H.away) T.add('away'); if (me === 'husband' || me === 'wife') T.add('couple'); if (me === 'mate') T.add('mates'); if (H.people.some((q) => q.age > 62) && p.age < 60) T.add('olds'); if (p.temper < 0.16) T.add('r'); if (p === H.cook) T.add('cook'); if (p === H.takes) T.add('takes');
    T.add(`g${G.what}`); T.add(G.at < G.of / 2 ? 'early' : 'late'); T.going = G; T.add(h < 11 ? 'morning' : h < 15.5 ? 'noon' : h < 19 ? 'evening' : 'night'); if (day % 7 === 0) T.add('sunday'); return T;
  }
  // the words filled in for them: { kid, kidage, place, ... }: [Malayalam, English]
  mind(who) { const m = who.mine; return m ? this.memory.of(m.id) : null; }
  note(who, k, x) { const m = who?.mine; if (m) this.memory.note(m.id, k, this.day, this.hour, x); }
  first(who) { const m = who.mine; return m ? this.memory.mind(m.id, m.home.id, this.day) : null; }
}
export { plan, nowAt, nextAt, going, family, HOLY, dice };
