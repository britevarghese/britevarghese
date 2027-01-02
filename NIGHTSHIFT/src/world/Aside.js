// A crash on a narrow road: people don't leave the wrecks lying across it till the recovery truck comes. The drivers and whoever's standing about lean on them and push each to the edge of the road, rolling it in a
// bow as a car rolls; a lorry's driver takes it there under its own power; a two-wheeler that's down is picked up and wheeled aside. (They lay there side by side, one in each lane, nobody could get by, and the
// recovery truck stood in the same queue: a quarter of Mattannur's traffic at a standstill.)
import * as THREE from 'three';
import { obbOverlap } from '../physics/Collision.js';
const hyp = (a, b) => Math.sqrt(a * a + b * b), wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }, N = 16;
const _q = new THREE.Quaternion(), _p = new THREE.Quaternion(), _ax = new THREE.Vector3(), _g = { x: 0, z: 0, yaw: 0, spec: { w: 2, l: 4 } }, _bx = { cx: 0, cz: 0, hx: 1, hz: 2, cos: 1, sin: 0 }, _pv = { paved: false }, L = {};

export class Aside {
  constructor(game) { this.game = game; this.on = new Map(); this.stats = { moved: 0, none: 0 }; }
  get T() { return this.game.traffic; }

  update(dt) {
    const T = this.T; if (!this.game.world.kerala || !T?.cars || T.remote || !(dt > 0)) return;
    for (const c of T.cars) if (c.state === 'wreck' && !c.aside && !this.on.has(c)) this._begin(c, dt);
    for (const inc of this.game.incidents.list) for (const q of inc.responders) if (q.arrived && !q.leaving && !q.berthed) this._berth(q, inc, dt);
    for (const c of T.cars) if (c.remountT > 0 && c.state === 'wreck' && (c.remountT -= dt) <= 0) { const p = c.rider; if (p && this.game.peds.peds.includes(p) && !p.down && !p.flee && !p.fight && hyp(p.x - c.x, p.z - c.z) < 4 && T.remount(c)) { this.game.peds.remove(p); c.rider = null; } else c.remountT = p && this.game.peds.peds.includes(p) ? 4 : 0; }   // (back on, and on their way)
    for (const [c, m] of this.on) if (!T.cars.includes(c) || c.state !== 'wreck') this._end(c, m, false); else this._move(c, m, dt);
  }

  // is it time for this one, and is there a place for it
  _begin(c, dt) {
    const heavy = c.spec.l > 5.6, bike = !!c.spec.bike; if (bike && c.riderOff) c.manned = false;   /* (whoever rode it lies beside it: it was taken for driven still, and drove itself to the side) */ if (c.dist > 340 || c.knockT < (c.incident ? 9 : 16) || (c.incident && c.manned && !heavy && c.knockT < 14) || c.knockT < (c.asideAt || 0)) return;
    if (this._there(c)) { c.aside = true; return; } const way = this._plan(c); if (!way) { c.asideAt = c.knockT + 3; c.noAside = (c.noAside || 0) + 1; this.stats.none++; return; }
    // (at the wheel still, or a lorry: it goes by itself)
    // (a scooter whose rider was thrown off waits for them to get up; nobody there at all, it lies where it is. It stood up by itself and rolled to the side of the road)
    const r = bike && c.rider && this.game.peds?.peds.includes(c.rider) ? c.rider : null; if (r?.down && c.knockT < 60) { c.asideAt = c.knockT + 1.2; return; }
    const by = heavy || c.manned ? [] : this._hands(c, bike ? 1 : 3, way); if (!by.length && !heavy && !c.manned) { c.asideAt = c.knockT + 2.5; return; }
    this.on.set(c, { way, s: 0, v: 0, top: way.shove ? 0.3 : heavy ? 1.7 : c.manned ? 1.4 : bike ? 1.05 : 0.8, by, wait: by.length ? 14 : 0, t: 0, bike, roll: c.roll || 0, held: 0, hands: by.length > 0 });
  }

  // (lying at the edge already, along the road: that'll do)
  _there(c) { const g = this.game, W = g.world, n = this.T.graph.nearest(c.x, c.z, (l) => l.kind === 'lane'); if (!n || !W.onCarriageway || Math.abs(Math.sin(c.yaw) * n.dx + Math.cos(c.yaw) * n.dz) < 0.94) return false; const w = c.spec.w / 2 + 0.1; for (const e of [-1, 1]) if (!W.onCarriageway(c.x - n.dz * w * e, c.z + n.dx * w * e)) { c.asideSd = e; return true; } return false; }

  // from where it lies to the road's edge, in a bow it can roll: [{ x, z, yaw }...] at equal steps, and how long
  _plan(c) {
    const g = this.game, W = g.world, T = this.T, n = T.graph.nearest(c.x, c.z, (l) => l.kind === 'lane'); if (!n || n.dist > 9 || !W.onCarriageway) return null;
    const lane = n.lane, w = c.spec.w, l = c.spec.l, bike = !!c.spec.bike, y0 = W.layout.groundHeight(c.x, c.z, c.y + 0.5), fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), R = 24;
    const col = W.collision.query(c.x - R, c.z - R, c.x + R, c.z + R, []).filter((k) => !k.off && k.kind !== 'none' && !k.broken && (k.h ?? 9) > y0 + 0.3), cars = T.cars.filter((o) => o !== c && hyp(o.x - c.x, o.z - c.z) < R), dyn = this._dyn(c), out = [];
    // the road's two edges, from this lane's line (minus: its own)
    const edge = (sd, at) => { lane.sample(at, L); for (let q = 0.5; q < 10; q += 0.25) if (!W.onCarriageway(L.x - L.dz * q * sd, L.z + L.dx * q * sd)) return q; return 0; };
    for (const ds of [2.5, 4, 5.5, 7, 9, 12, 16]) for (const sg of [1, -1]) {
      const at = n.s + ds * sg; if (at < l / 2 + 2 || at > lane.length - l / 2 - 2) continue;
      for (const sd of [-1, 1]) { const e = edge(sd, at); if (!e) continue; lane.sample(at, L); for (const over of this._kerb(sd, e) ? [-0.06, -0.2] : [0.9, 0.5, 0.15, -0.15]) { const lat = sd * (e - w / 2 + over); const x = L.x - L.dz * lat, z = L.z + L.dx * lat, D = hyp(x - c.x, z - c.z); if (D < 0.6) continue;
        const go = (x - c.x) * fx + (z - c.z) * fz > 0 ? 1 : -1, tx = L.dx * Math.sign(L.dx * fx * go + L.dz * fz * go || 1), tz = L.dz * Math.sign(L.dx * fx * go + L.dz * fz * go || 1);
        let cost = D - over * 2.2 + (sd > 0 ? 1.5 : 0); for (const m of this.on.values()) { const q = m.way.at(-1); if (m.lane === lane && Math.abs(q.at - at) < 11 && q.sd !== sd) cost += 9; } for (const o of c.incident?.cars || []) if (o !== c && o.asideSd !== undefined && o.asideSd !== sd && hyp(o.x - x, o.z - z) < 12) cost += 9;
        out.push({ cost, x, z, go, tx, tz, D, sd, at }); } }
    }
    out.sort((a, b) => a.cost - b.cost);
    for (const o of out.slice(0, 90)) { const P = this._bow(c, o, fx, fz); if (P && this._free(P, c, w, l, col, cars, dyn, y0, bike)) { P.at(-1).at = o.at; P.at(-1).sd = o.sd; P.go = o.go; P.lane = lane; return P; } }
    // (no room to roll it: all hands to it, and lifted and shoved over, a little at a time)
    if ((c.noAside || 0) >= 2 && l < 5.4) for (const ds of [0, 1.5, -1.5, 3, -3]) for (const sd of [-1, 1]) { const at = n.s + ds; if (at < 1 || at > lane.length - 1) continue; lane.sample(at, L); const e = edge(sd, at); if (!e) continue; lane.sample(at, L); const kerb = this._kerb(sd, e), fwd = Math.sign(L.dx * fx + L.dz * fz) || 1, yaw1 = c.yaw + wrap(Math.atan2(L.dx * fwd, L.dz * fwd) - c.yaw), dx = L.dx, dz = L.dz, X = L.x, Z = L.z; for (const over of kerb ? [-0.06, -0.2] : [0.7, 0.3, -0.1]) { const lat = sd * (e - w / 2 + over), x = X - dz * lat, z = Z + dx * lat, D = hyp(x - c.x, z - c.z), P = []; for (let i = 0; i <= N; i++) { const t = i / N, u = t * t * (3 - 2 * t); P.push({ x: c.x + (x - c.x) * t, z: c.z + (z - c.z) * t, yaw: c.yaw + wrap(yaw1 - c.yaw) * u, s: Math.max(D, 0.6) * t }); } P.len = Math.max(D, 0.6); if (!this._free(P, c, w, l, col, cars, dyn, y0, bike, bike && (c.noAside || 0) >= 4)) continue; P.at(-1).at = at; P.at(-1).sd = sd; P.go = 1; P.lane = lane; P.shove = true; return P; } }
    return null;
  }
  // a kerb there (L: the lane at that place), and as often as not an open drain behind it: along it, not up on it
  _kerb(sd, e) { const W = this.game.world; for (const q of [0.12, 0.45]) { const x = L.x - L.dz * (e + q) * sd, z = L.z + L.dx * (e + q) * sd; _pv.paved = false; W.tyreY?.(x, z, W.layout.groundHeight(x, z) + 0.3, _pv); if (_pv.paved) return true; } return false; }
  // a curve that leaves along the car's nose (or tail) and comes in along the road. null: tighter than it can steer
  _bow(c, o, fx, fz) {
    const K = o.D * 1.05, ax = fx * o.go * K, az = fz * o.go * K, bx = o.tx * K, bz = o.tz * K, P = []; let len = 0, px = c.x, pz = c.z, was = c.yaw;
    for (let i = 0; i <= N; i++) {
      const t = i / N, t2 = t * t, t3 = t2 * t, h0 = 2 * t3 - 3 * t2 + 1, h1 = t3 - 2 * t2 + t, h2 = -2 * t3 + 3 * t2, h3 = t3 - t2, x = h0 * c.x + h1 * ax + h2 * o.x + h3 * bx, z = h0 * c.z + h1 * az + h2 * o.z + h3 * bz, d0 = 6 * t2 - 6 * t, d1 = 3 * t2 - 4 * t + 1, d3 = 3 * t2 - 2 * t, vx = d0 * c.x + d1 * ax - d0 * o.x + d3 * bx, vz = d0 * c.z + d1 * az - d0 * o.z + d3 * bz;
      const yaw = Math.atan2(vx * o.go, vz * o.go), step = hyp(x - px, z - pz), turn = Math.abs(wrap(yaw - was)); if (i && turn > Math.max(0.05, step / 2.3)) return null; len += step; P.push({ x, z, yaw, s: len }); px = x; pz = z; was = yaw;
    } P.len = len; return len > 18 ? null : P;
  }
  _dyn(c) { return (this.T.dyn || []).filter((v) => v !== c.of && v.physics?.s && !v.gone && hyp(v.physics.s.x - c.x, v.physics.s.z - c.z) < 26); }
  // nothing solid, no other vehicle, no ditch or bank along it
  // (lift: a two-wheeler carried out between the cars that stand about it: they only mustn't stand where it's put down. One lay in the mouth of a street in the middle of a jam, nothing could get by, and no way to roll it out)
  _free(P, c, w, l, col, cars, dyn, y0, bike, lift = false) {
    const W = this.game.world, T = this.T; _g.spec.w = w + 0.25; _g.spec.l = l + 0.2; let y = y0;
    for (let i = 2; i <= N; i += i > N - 4 ? 1 : 2) { const q = P[i]; _g.x = q.x; _g.z = q.z; _g.yaw = q.yaw; if (!(lift && i < N - 1) && (cars.some((o) => T._overlap(_g, o)) || dyn.some((v) => this._hits(_g, v)))) return false;
      Object.assign(_bx, { cx: q.x, cz: q.z, hx: w / 2 + 0.05, hz: l / 2 + 0.05, cos: Math.cos(q.yaw), sin: Math.sin(q.yaw) }); if (col.some((k) => obbOverlap(_bx, k))) return false;
      const h = W.layout.groundHeight(q.x, q.z, y + 0.5); if (Math.abs(h - y) > 0.4 || W.inWater?.(q.x, q.z)) return false; y = h;
      if (!bike) { const s = Math.sin(q.yaw), k = Math.cos(q.yaw); for (const e of [-1, 1]) if (Math.abs(W.layout.groundHeight(q.x + k * w * 0.45 * e, q.z - s * w * 0.45 * e, y + 0.5) - y) > 0.32) return false; } }
    return true;
  }
  _hits(G, v) { const s = v.physics.s, p = v.physics.p || {}, o = this._o ||= { spec: {} }; o.x = s.x; o.z = s.z; o.yaw = s.yaw; o.spec.w = p.width || 1.8; o.spec.l = p.length || 4.4; return this.T._overlap(G, o); }

  // who lends a hand: those looking on, the drivers among them, else somebody going by; grown up, on their feet, near
  _hands(c, most, way) {
    const P = this.game.peds, inc = c.incident; if (!P) return []; const ok = (p) => P.peds.includes(p) && !p.down && !p.flee && !p.fight && !p.who?.child && !(p.who?.age < 16) && !(p.who?.age > 66) && !p.mate && !p.stand?.sit && !p.stand?.push && !p.trip?.lead && !p.shove && hyp(p.x - c.x, p.z - c.z) < 30, near = (a, b) => hyp(a.x - c.x, a.z - c.z) - hyp(b.x - c.x, b.z - c.z);
    const A = (inc?.watchers || []).filter(ok).sort(near), B = P.peds.filter((p) => ok(p) && p.seg && !p.stand && !p.board && !p.crossing && !p.kerb && !p.hold && !A.includes(p) && hyp(p.x - c.x, p.z - c.z) < 22).sort(near);
    const own = c.spec.bike && c.rider && P.peds.includes(c.rider) && !c.rider.down && !c.rider.flee && !c.rider.fight && hyp(c.rider.x - c.x, c.rider.z - c.z) < 60 ? c.rider : null;   /* (their own scooter: nobody else's business) */ const L2 = own ? [own] : [...A, ...B].slice(0, most); L2.forEach((p, i) => { p.shove = { c, i, n: L2.length, inc }; p.stand = p.walkTo = p.crossing = p.kerb = null; p.chat = p.talking = undefined; const q = this._place(c, i, L2.length, way.go); p.board = { x: q.x, z: q.z, then: { x: q.x, z: q.z, yaw: q.yaw, talk: false, kind: 'push', push: c } }; }); return L2;
  }
  // where each stands to it: two at the end that's pushed, one by the driver's door with a hand on the wheel; by a two-wheeler, at its handlebar
  _place(c, i, n, go) {
    const s = Math.sin(c.yaw), k = Math.cos(c.yaw), w = c.spec.w, l = c.spec.l; let a, b; if (c.spec.bike) { a = w * 0.5 + 0.22; b = 0.32; } else if (n > 2 && i === 2) { a = -(w / 2 + 0.36); b = 0.35; } else { a = n === 1 ? 0 : (i ? 1 : -1) * w * 0.27; b = -go * (l / 2 + 0.52); }
    return { x: c.x + k * a + s * b, z: c.z - s * a + k * b, yaw: c.yaw + (go > 0 || c.spec.bike || (n > 2 && i === 2) ? 0 : Math.PI) + (c.spec.bike && go < 0 ? Math.PI : 0) };
  }

  _move(c, m, dt) {
    const T = this.T, way = m.way; m.t += dt; m.by = m.by.filter((p) => this.game.peds.peds.includes(p) && p.shove?.c === c && !p.down && !p.flee && !p.fight);
    if (m.hands && !m.by.length) { this._end(c, m, false); if (m.bike) c.upright = false; c.asideAt = c.knockT + 2.5; return; }   // (whoever had it has let go: it stays there, a two-wheeler falls over again)
    // (till they've come up to it)
    if (m.wait > 0) { m.wait -= dt; const there = m.by.filter((p) => p.stand?.push === c).length; if (there >= Math.min(2, m.by.length)) m.wait = Math.min(m.wait, there === m.by.length ? 0.6 : 2.5); for (const [i, p] of m.by.entries()) if (p.board?.then?.push === c) { const q = this._place(c, p.shove?.i ?? i, p.shove?.n ?? m.by.length, way.go); p.board.x = q.x; p.board.z = q.z; } if (m.wait > 0) return; }
    // something in the way just now: they hold it
    const at = this._on(way, Math.min(way.len, m.s + 0.9)); _g.x = at.x; _g.z = at.z; _g.yaw = at.yaw; _g.spec.w = c.spec.w; _g.spec.l = c.spec.l; const stop = T.cars.some((o) => o !== c && Math.abs(o.x - c.x) < 14 && Math.abs(o.z - c.z) < 14 && T._overlap(_g, o)) || this._dyn(c).some((v) => this._hits(_g, v));
    if (stop && (m.held += dt) > 9) { this._end(c, m, false); c.asideAt = c.knockT + 2; return; }
    m.v += ((stop ? 0 : Math.min(m.top, 0.25 + (way.len - m.s) * 0.9)) - m.v) * Math.min(1, dt * 2); m.s = Math.min(way.len, m.s + m.v * dt); const q = this._on(way, m.s); c.x = q.x; c.z = q.z; c.yaw = q.yaw; c.s2.x = c.x; c.s2.z = c.z; c.s2.vx = c.s2.vz = c.s2.yawRate = 0; if (!way.shove) c.spin = (c.spin || 0) + m.v * dt * way.go / 0.31; c.pushed = m.v > 0.05;
    if (m.bike) { m.roll += (0.09 * (c.fall || 1) - m.roll) * Math.min(1, dt * 2.2); c.upright = true; c.roll = m.roll; c.pitch = (c.pitch || 0) * 0.9; c.y = this.game.world.layout.groundHeight(c.x, c.z, c.y + 0.3); }
    for (const [i, p] of m.by.entries()) { const S = p.stand; if (S?.push !== c) continue; const o = this._place(c, p.shove?.i ?? i, p.shove?.n ?? m.by.length, way.go);   /* (each keeps the place he took: counted anew when one let go, the others were at the vehicle's other end at once, three metres in a step) */ S.x = o.x; S.z = o.z; S.yaw = o.yaw; S.v = m.v; }
    if (m.s >= way.len - 0.03) this._end(c, m, true);
  }
  // the ambulance, the police jeep, the recovery truck, stopped wherever the queue let them get to: over to the edge of the road from there, at a walking pace
  _berth(q, inc, dt) {
    const v = q.v, s = v.state, P = v.p || {}, c = q.px ||= { spec: { w: P.width || 2, l: P.length || 5 }, of: v, knockT: 0, incident: inc }; if (Math.hypot(s.vx, s.vz) > 0.4 && !q.way) return; c.x = s.x; c.y = s.y; c.z = s.z; c.yaw = s.yaw;
    if (!q.way) { if ((q.planT = (q.planT ?? 0) - dt) > 0) return; q.planT = 2.5; if (this._there(c)) { q.berthed = true; return; } q.way = this._plan(c); if (!q.way) { if ((q.noWay = (q.noWay || 0) + 1) > 12) q.berthed = true; return; } q.ws = 0; q.wv = 0; }
    const W = q.way, at = this._on(W, Math.min(W.len, q.ws + 1.2)); _g.x = at.x; _g.z = at.z; _g.yaw = at.yaw; _g.spec.w = c.spec.w; _g.spec.l = c.spec.l; const T = this.T, stop = T.cars.some((o) => Math.abs(o.x - c.x) < 14 && Math.abs(o.z - c.z) < 14 && T._overlap(_g, o)) || this._dyn(c).some((o) => this._hits(_g, o)); if (stop && (q.heldT = (q.heldT || 0) + dt) > 6) { q.way = null; q.heldT = 0; return; }
    q.wv += ((stop ? 0 : Math.min(2, 0.3 + (W.len - q.ws))) - q.wv) * Math.min(1, dt * 2); q.ws = Math.min(W.len, q.ws + q.wv * dt); const n = this._on(W, q.ws); s.x = n.x; s.z = n.z; s.yaw = n.yaw; s.vx = s.vz = s.yawRate = 0; if (q.ws >= W.len - 0.04) { q.berthed = true; q.way = null; }
  }
  _on(P, s) { let i = 1; while (i < P.length - 1 && P[i].s < s) i++; const a = P[i - 1], b = P[i], k = Math.max(0, Math.min(1, (s - a.s) / Math.max(1e-4, b.s - a.s))); return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, yaw: a.yaw + wrap(b.yaw - a.yaw) * k }; }

  // there (or not): hands off, back to the side of the road to look on, or on one's way
  _end(c, m, done) {
    this.on.delete(c); c.pushed = false; if (done) { c.aside = true; c.asideSd = m.way.at(-1).sd; this.stats.moved++; }
    for (const p of m.by) if (done && p === c.rider) { p.shove = null; p.stand = { x: p.x, z: p.z, yaw: c.yaw, talk: false, kind: 'waits' }; p.board = null; p.ox = p.oz = 0; c.remountT = 2.5 + Math.random() * 4; } else this._leave(p, c);
  }
  _leave(p, c) {
    const P = this.game.peds, inc = p.shove?.inc; p.shove = null; if (p.down || p.flee || p.fight || !P.peds.includes(p)) return; p.stand = p.board = null; p.ox = p.oz = 0;
    let to = null; for (let k = 0; k < 20 && !to; k++) { const a = c.yaw + Math.PI / 2 * (k % 2 ? 1 : -1) + (k >> 1) * 0.3, r = 2.6 + (k >> 2) * 0.8, q = { x: c.x + Math.sin(a) * r, z: c.z + Math.cos(a) * r }; if (P.manners?._room?.(q.x, q.z) && !this.game.world.onCarriageway?.(q.x, q.z, 0.3)) to = q; }
    if (inc && this.game.incidents.list.includes(inc) && to) { p.walkTo = { x: to.x, z: to.z, then: { x: to.x, z: to.z, yaw: Math.atan2(c.x - to.x, c.z - to.z), talk: true, kind: 'watch' } }; return; }
    const r = P.layout.pedNear?.(p.x, p.z, 60, 3)?.[0]; if (r) p.board = { path: [{ x: r.x, z: r.z }], seg: r.g }; else p.flee = { x: p.x, z: p.z, vx: Math.sin(p.yaw), vz: Math.cos(p.yaw), t: 10 };
  }

  // leaning into it, both hands on it (the one by the door: one on the sill, one on the wheel). After the walk has moved them
  pose(p) {
    const c = p.stand.push, h = p.human, m = this.on.get(c), i = p.shove?.i ?? 0; if (!h?.B?.Spine || !m) return; const bike = c.spec.bike, side = m.by.length > 2 && i === 2, k = m.wait > 0 ? 0.55 : 1, s = Math.sin(c.yaw), n = Math.cos(c.yaw), W = (a, y, b) => [c.x + n * a + s * b, c.y + y, c.z - s * a + n * b], go = m.way.go, l = c.spec.l / 2, w = c.spec.w;
    if (!bike && !side) { this._lean(h, 'Spine', 0.34 * k); this._lean(h, 'Spine1', 0.16 * k); this._lean(h, 'Neck', -0.3 * k); }
    h.group.updateMatrixWorld(true);
    if (bike) { h.reach('Right', ...W(0.3, 0.98, 0.42), k); h.reach('Left', ...W(-0.3, 0.98, 0.42), k); } else if (side) { h.reach('Left', ...W(-(w / 2) + 0.02, 1.02, 0.1), 0.8 * k); h.reach('Right', ...W(-(w / 2) + 0.25, 1.05, 0.62), 0.8 * k); }
    else { const a = m.by.length === 1 ? 0 : (i ? 1 : -1) * w * 0.27, y = c.type === 'auto' ? 0.85 : 0.98; h.reach('Right', ...W(a - 0.2 * go, y, -go * (l - 0.06)), k); h.reach('Left', ...W(a + 0.2 * go, y, -go * (l - 0.06)), k); }
  }
  // a bone turned forward about the body's own left-to-right
  _lean(h, bone, a) { const B = h.B[bone]; if (!B) return; const g = h.group, y = g.rotation.y; _ax.set(Math.cos(y), 0, -Math.sin(y)); B.parent.getWorldQuaternion(_p); _q.setFromAxisAngle(_ax, a); B.quaternion.premultiply(_p.clone().invert().multiply(_q).multiply(_p)); }
}
