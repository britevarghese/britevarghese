// The people of the world, the same for everyone in a room (pure: core/Game.js gives it the room, the tests two of them).
// They stand in camps (those within a few steps of each other: a station's yard, a village), and each camp is lived out on
// one player's machine: its people's minds think there, its trucks drive there on the game's physics. That player's game
// tells the others what each of them is at, and where each truck is, some ten times a second; theirs show it: the people
// walk and get out of the way of themselves, being told only what they are about, and the trucks are drawn as a friend's is.
//
// Whose a camp is, the server says (server/rooms.js folk): the first to come near it. Gone too far off, they offer it to
// whoever is near (and go on with it till someone takes it); gone from the room, or not heard from (their window hidden,
// their game stopped), another takes it, and goes on from where it was. Alone, or on a server that knows nothing of this,
// every camp is ours.
import { BUSY } from './Folk.js';
import { truckBase } from '../physics/trucks.js';

const TOGETHER = 45;                                       // m: people so near each other are of one camp
const REACH = 330, LEAVE = 420, HEARD = 900;               // m: a camp is ours to take within, to offer beyond; told to those within
const EVERY = 0.1, BEAT = 2, QUIET = 8;                    // s: between words, between whole ones, till a silent keeper has lost it
const r1 = (x) => Math.round(x * 10) / 10, r2 = (x) => Math.round(x * 100) / 100, r3 = (x) => Math.round(x * 1000) / 1000, r4 = (x) => Math.round(x * 10000) / 10000;
const num = (x, or = 0) => (Number.isFinite(x) ? x : or);

/** The camps of a map's people, in their order: [[people], ...]. The same for everyone, as the people are. */
export function campsOf(people) {
  const of = new Array(people.length).fill(-1); let n = 0;
  const join = (i) => { for (let j = 0; j < people.length; j++) if (of[j] < 0 && Math.hypot(people[j].home.x - people[i].home.x, people[j].home.z - people[i].home.z) < TOGETHER) { of[j] = of[i]; join(j); } };
  for (let i = 0; i < people.length; i++) if (of[i] < 0) { of[i] = n++; join(i); }
  return Array.from({ length: n }, (_, k) => people.filter((_, i) => of[i] === k));
}

export class Shared {
  /** rides: game/Rides.js; net(): the room (net/NetClient.js), or null alone. */
  constructor({ rides, net = () => null }) {
    this.rides = rides; this.net = net; this.camps = new Map(); this.word = new Map();        // (word: whose each is, as the server last said)
    this.look = 0; this.say = 0; this.online = false; this.friends = []; this.n = 0;
  }

  /** The people of a map that has come in. */
  add(region, people) {
    campsOf(people).slice(0, 100).forEach((folk, k) => {
      const C = { id: `${region}:${k}`, folk, owner: 0, free: true, mine: !this.online, d: Infinity, any: Infinity, ask: 0, beat: 0, quiet: 0, heard: false, told: new Map() };
      for (const p of folk) p.camp = C;
      this.camps.set(C.id, C); const w = this.word.get(C.id); if (this.online && w) this.give(C, w.id, w.free);
    });
  }

  /** How far (m) a camp is from (x, z): from the nearest of its people's places. */
  far(C, x, z) { let d = Infinity; for (const p of C.folk) d = Math.min(d, Math.hypot(p.home.x - x, p.home.z - z)); return d; }

  /** dt s on. me, friends: where the players are ({ x, z }). */
  update(dt, me, friends = []) {
    const net = this.net(), online = !!(net?.connected && net.folk); this.friends = friends;
    if (online !== this.online || (online && net.id !== this.id)) {
      // (into a room, out of it, or back in it: the server says anew whose each is)
      this.online = online; this.id = net?.id; this.word.clear();
      if (online) for (const [c, id, free] of net.folk) this.word.set(c, { id, free: !!free });
      for (const C of this.camps.values()) { const w = this.word.get(C.id); if (!online) { this.keep(C, true); C.owner = 0; } else this.give(C, w?.id || 0, w ? w.free : true); C.ask = 0; }
      this.look = 0;
    }
    for (const C of this.camps.values()) { C.ask -= dt; C.quiet += dt; }
    if ((this.look -= dt) <= 0) {
      this.look = 0.5;
      for (const C of this.camps.values()) {
        C.d = this.far(C, me.x, me.z); C.any = C.d; for (const f of friends) C.any = Math.min(C.any, this.far(C, f.x, f.z));
        if (!online) continue;
        // (just come within hearing: its keeper has yet to tell us of it. One offered, taken once we know how it stands)
        if (C.d > HEARD) { C.quiet = 0; C.heard = false; }
        const silent = !C.mine && C.quiet > QUIET, offered = C.free && (C.mine || C.heard || C.quiet > 2.5);
        if (C.d < REACH && C.ask <= 0 && (!C.owner || offered || silent)) { C.ask = 1.5; net.send({ t: 'folk', k: 'take', c: C.id }); } else if (C.mine && !C.free && C.d > LEAVE && C.ask <= 0) { C.ask = 1.5; net.send({ t: 'folk', k: 'drop', c: C.id }); }
      }
    }
    if (online && friends.length && (this.say -= dt) <= 0) { this.say = Math.max(0, this.say + EVERY); this.n++; this.tell(net); }
  }

  /** What the server says of a camp (own), or its keeper (s). */
  onNet(m) {
    if (m.k === 'own') {
      this.word.set(m.c, { id: m.id, free: !!m.free });
      const C = this.camps.get(m.c); if (C && this.online) this.give(C, m.id, !!m.free);
    } else if (m.k === 's' && Array.isArray(m.l)) for (const [c, folk, rides, all] of m.l.filter(Array.isArray)) { const C = this.camps.get(c); if (C && !C.mine && C.owner === m.by) this.hear(C, folk, rides, all); }
  }

  give(C, id, free) { C.owner = id; C.free = free; C.quiet = 0; this.keep(C, this.online && id === this.id && id !== 0); }

  /** A camp ours from now on, or not: its trucks driven here from where they are, or shown as they are told of. */
  keep(C, mine) {
    if (C.mine === mine) return;
    C.mine = mine; C.beat = 0; C.told.clear();
    for (const r of this.rides.all) if (r.owner.camp === C) { if (mine) this.rides.adopt(r); else this.rides.yield(r); }
  }

  // ---------------------------------------------------------------- telling
  tell(net) {
    const l = [];
    for (const C of this.camps.values()) {
      if (!C.mine) continue;
      const rides = this.rides.all.filter((r) => r.owner.camp === C), near = (x, z) => this.friends.reduce((d, f) => Math.min(d, Math.hypot(f.x - x, f.z - z)), Infinity);
      if (Math.min(this.friends.reduce((d, f) => Math.min(d, this.far(C, f.x, f.z)), Infinity), ...rides.map((r) => near(r.x, r.z))) > HEARD) { C.beat = 0; continue; }
      const whole = (C.beat -= EVERY) <= 0; if (whole) C.beat = BEAT;
      const once = (key, sig) => { if (!whole && C.told.get(key) === sig) return false; C.told.set(key, sig); return true; };
      const folk = [], trucks = [];
      C.folk.forEach((p, i) => { const w = this.person(p, i, C.folk); if (once(i, JSON.stringify([w[1], w.slice(3, 6), w.slice(9, 14)]))) folk.push(w); });
      for (const r of rides) {
        const i = C.folk.indexOf(r.owner), s = this.ride(r), still = once(`r${i}`, JSON.stringify([s.slice(0, 5), s[8], s[11]])), v = r.v, sp = Math.hypot(v.vel.x, v.vel.y, v.vel.z);
        const at = [v.pos.x, v.pos.y, v.pos.z], was = r.toldAt, moved = !was || Math.hypot(at[0] - was[0], at[1] - was[1], at[2] - was[2]) > 0.02;
        // (and once more as it stops: told last that it still rolled, the others had it creep on a metre until the next beat)
        const move = whole || ((moved || sp > 0.05 || r.toldSp > 0.05) && (near(r.x, r.z) < 300 || this.n % 3 === 0));
        if (move) { r.toldAt = at; r.toldSp = sp; }
        if (still || move) trucks.push([i, still ? s : 0, move ? this.motion(r, net) : 0]);
      }
      if (folk.length || trucks.length || whole) l.push([C.id, folk, trucks, whole ? rides.map((r) => C.folk.indexOf(r.owner)) : 0]);
    }
    if (l.length) net.send({ t: 'folk', k: 's', l });
  }

  /** What someone is at: [who, act, how much longer, where to (x, z, yaw), where they are (x, z, yaw), seat, aim, with whom, name, line, how long still]. */
  person(p, i, folk) {
    const L = p.line;
    return [i, p.act, r1(p.left), r2(p.post.x), r2(p.post.z), r2(p.post.yaw), r2(p.x), r2(p.z), r2(p.yaw), p.seat ? p.seats.indexOf(p.seat) : -1, p.aim === null || p.aim === undefined ? null : r2(p.aim), p.mate ? folk.indexOf(p.mate) : -1, p.name || p.id, L ? L.text : 0, L ? r1(L.left) : 0];
  }

  /** A truck, but for where it is: [model, build, paint, state, where to, home (x, z, yaw), drives, how long so (s), how long there, line, how long still]. */
  ride(r) { return [r.truckId, r.cfg, r.paint, r.state, r.to ? r.owner.beacons.indexOf(r.to) : -1, r2(r.home.x), r2(r.home.z), r3(r.home.yaw), r.drives, r1(r.t), r1(r.stay || 0), r.line ? r.line.text : 0, r.line ? r1(r.line.left) : 0]; }

  /** Where it is, and how it goes: [when, x, y, z, qx, qy, qz, qw, vx, vy, vz, wheels, rpm, throttle, brake, lights flashed, winch line ([x, y, z of the tree, its length]; 0: none)]. */
  motion(r, net) {
    const v = r.v, c = r.ctrl || {};
    return [Math.round(net.time * 10) / 10, r3(v.pos.x), r3(v.pos.y), r3(v.pos.z), r4(v.quat.x), r4(v.quat.y), r4(v.quat.z), r4(v.quat.w), r2(v.vel.x), r2(v.vel.y), r2(v.vel.z), [0, 1, 2, 3].map((i) => v.wheelState(i).map(r3)), Math.round(r.rpm), r2(c.throttle || 0), r.rider && (c.brake > 0.1 || c.hold > 0.3) ? 1 : 0, r.toot > 0 ? 1 : 0, r.rope ? [...r.rope.a, r.rope.len].map(r2) : 0];
  }

  // ---------------------------------------------------------------- hearing
  hear(C, folk, rides, all) {
    C.quiet = 0; if (Array.isArray(all)) C.heard = true;
    const net = this.net();
    if (Array.isArray(folk)) for (const w of folk) this.learn(C, w);
    if (Array.isArray(rides)) for (const [i, s, m] of rides.filter(Array.isArray)) {
      const p = C.folk[i]; if (!p) continue;
      if (Array.isArray(s) && truckBase(s[0])?.id === s[0]) this.rides.told(p, s);
      const r = p.ride; if (!r || !r.far || !Array.isArray(m) || m.length < 15) continue;
      const w = m.slice(0, 11).map((x) => num(x)), last = r.far.snaps.at(-1), wh = (Array.isArray(m[11]) ? m[11] : []).slice(0, 4).map((q) => (Array.isArray(q) ? [0, 1, 2].map((k) => num(q[k])) : [0, 0, 0])); while (wh.length < 4) wh.push([0, 0, 0]);
      net.take(r.far, { ts: w[0], warp: 0, p: w.slice(1, 4), q: w.slice(4, 8), v: w.slice(8, 11), wh, rpm: num(m[12], 800), thr: num(m[13]), brk: m[14] ? 1 : 0, lights: m[15] ? 1 : 0, truck: r.truckId, winch: Array.isArray(m[16]) && m[16].length === 4 ? { to: 'tree', a: m[16].slice(0, 3).map((x) => num(x)), len: num(m[16][3]) } : null }, net.time, last ? Math.min(0.34, Math.max(0, w[0] / 1000 - last.t)) : EVERY);
    }
    if (Array.isArray(all)) for (const r of [...this.rides.all]) if (r.owner.camp === C && !all.includes(C.folk.indexOf(r.owner))) this.rides.drop(r);
  }

  /** What someone is at, as their keeper tells it. */
  learn(C, w) {
    const p = Array.isArray(w) && C.folk[w[0]]; if (!p || !BUSY[w[1]]) return;
    const [, act, left, px, pz, pyaw, x, z, yaw, seat, aim, mate, name, line, still] = w;
    if (![px, pz, x, z].every((n, k) => Number.isFinite(n) && Math.abs(n - (k % 2 ? p.home.z : p.home.x)) < 3000)) return;
    if (act !== p.act) { p.last = p.act; p.act = act; p.at = 0; }
    p.left = num(left); p.post = { x: px, z: pz, yaw: num(pyaw) }; p.seat = p.seats[seat] || null; p.aim = Number.isFinite(aim) ? aim : null; p.mate = C.folk[mate] || null;
    if (typeof name === 'string' && /^[a-z]{1,12}$/.test(name)) p.name = name;
    // (where they are, put right: a little off, over the next steps; far off, at once)
    const off = Math.hypot(x - p.x, z - p.z);
    if (off > 5) { p.x = x; p.z = z; p.yaw = num(yaw); p.drift = null; } else p.drift = off > 0.35 ? { x: x - p.x, z: z - p.z } : null;
    if (typeof line === 'string' && line && (!p.line || p.line.text !== line)) p.line = { text: line, left: num(still, 3) };
  }
}
