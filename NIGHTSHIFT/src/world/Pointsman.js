// A policeman at work in the road. Pointsman: he goes out to where it's stuck, to a place where nothing will run into him, looks who stands in whose way, picks one vehicle - that auto, the white car, the bus - points at it, tells it to
// come, waves it through till it's past, his other hand up to those who have to wait; then the next. (He stood on the grass and waved at all of them.) Used for a jam (kerala/KeralaPolice.js) and at an accident (Incidents.js).
// Reporter: the one who takes down what happened: looks at the damage, asks whoever drove, whoever saw it, and you, and writes it in his book.
import { Walker, solids, coming } from './OnFootWay.js';
import { says, pedSays } from './Rescue.js';

const hyp = (a, b) => Math.sqrt(a * a + b * b), turn = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }, _pt = { x: 0, z: 0 }, _hsl = {};
const title = (g) => (g.minds?.lang === 'en' ? 'Traffic police' : 'ട്രാഫിക് പോലീസ്');

/** what he calls a vehicle: by its kind, a car by its colour where that says more */
export function callOf(c) {
  const t = c.type || '', s = c.spec || {}; if (t === 'auto') return 'auto'; if (/scoot/.test(t)) return 'scooter'; if (s.bike) return 'bike'; if (s.bus) return 'bus'; if (/lorry|truck/.test(t)) return 'lorry'; if (/thar|bolero|scorpio/.test(t)) return 'jeep';
  if (!c.color?.getHSL) return 'car'; c.color.getHSL(_hsl, 'srgb'); const { h, s: k, l } = _hsl; if (k < 0.2) return l > 0.68 ? 'white' : l < 0.2 ? 'black' : 'car'; if (l > 0.9) return 'white'; return h < 0.03 || h > 0.94 ? 'red' : h > 0.54 && h < 0.72 ? 'blue' : 'car';
}

export class Pointsman {
  // police: who has the gestures (KeralaPolice). h: his body; x, z: where it's stuck
  constructor(game, police, h, x, z, { r = 45, age = 50, seed = 7, name = null, need = null } = {}) { const p = h.group.position; Object.assign(this, { game, K: police, h, x, z, r, age, seed, name, need, cars: new Set(), t: 0, T: 0, sort: 0, on: null, arm: null, arms: [], free: [], near: [], lead: null, leadT: 0, spotT: 0, yours: 0, told: 0, sayT: 1, noSpot: 0, clear: 0, total: 0 }); this.w = new Walker(game, p.x, p.z, h.group.rotation.y, 0.34); this.stats = { called: 0, through: 0 }; }
  say(key) { if (this.sayT > 0) return; const s = says(this.game, this.h, key, { age: this.age, seed: this.seed, name: this.name || title(this.game), far: 45, how: 1.2 }); this.sayT = (s || 1) + 1.4; }
  release() { for (const c of this.cars) { c.jamGo = false; c.jamHold = false; } this.cars.clear(); this.lead = null; }

  // directing: one road goes at a time, the others wait, until nothing is stuck there. Whoever's through already, or in the middle of the junction, goes in any case.
  // (as long as those he waves on are getting through, they go on, 25 s at most: getting out round a car left at a junction takes more than ten, and turned back to waiting half way, nobody ever got by)
  _sort() {
    const g = this.game, T = g.traffic, J = this, near = (this.near = T.cars.filter((c) => c.state === 'drive' && Math.abs(c.x - J.x) < J.r && Math.abs(c.z - J.z) < J.r && hyp(c.x - J.x, c.z - J.z) < J.r)); for (const c of J.cars) if (!near.includes(c)) { c.jamGo = false; c.jamHold = false; J.cars.delete(c); }
    // (the road's open again, the wrecks at its edge: nobody's held, he only keeps them moving. He held one side all the same, and made the queue himself. Stuck even so, and he sorts it out)
    if (J.need) { const st = (q) => near.filter((c) => c.v < 0.3 && (c.stuckT || 0) > q && hyp(c.x - J.x, c.z - J.z) < 35).length; J.busy = J.need() || (J.busy ? st(7) > 1 : st(20) > 2); if (!J.busy && !J.am && !g.incidents?.runs.some((r) => r.siren && r.goT < 130 && hyp(r.v.state.x - J.x, r.v.state.z - J.z) < 42)) { for (const c of J.cars) { c.jamGo = false; c.jamHold = false; } J.cars.clear(); J.held = J.on = J.arm = null; J.arms = []; J.free = near; const past = (c) => (J.x - c.x) * Math.sin(c.yaw) + (J.z - c.z) * Math.cos(c.yaw) < -3; if (J.lead && (past(J.lead) || !near.includes(J.lead))) { J.stats.through++; J.lead = null; } if (!J.lead) { J.lead = near.filter((c) => !past(c) && hyp(c.x - J.x, c.z - J.z) < 26).sort((a, b) => hyp(a.x - J.x, a.z - J.z) - hyp(b.x - J.x, b.z - J.z))[0] || null; J.leadT = 0; J.called = false; } return; } }
    const arms = [], free = [];
    for (const c of near) {
      const ax = J.x - c.x, az = J.z - c.z, d = hyp(ax, az), al = ax * Math.sin(c.yaw) + az * Math.cos(c.yaw); if (c.path?.kind === 'connector' || al < (d > 9 ? 2 : -1.5) || (c.path?.kind === 'lane' && (c.s < 9 && al < 9 || c.s - (c.spec?.l || 4) / 2 < 2.5))) { free.push(c); continue; }   /* (nor one whose tail is still in the crossroads it came over: held there, a bus shut all of it) */
      // (nor one in the next street, whose way doesn't lead here at all: held too, and each road waiting its turn, five of them, it was a minute and a half)
      let comes = d < 8; for (let k = 4; k < d + 14 && !comes; k += 4) { const P = T._pointAhead(c, k, _pt); comes = hyp(P.x - J.x, P.z - J.z) < 8; } if (!comes) { free.push(c); continue; }
      const br = Math.atan2(-ax, -az); let A = arms.find((q) => Math.cos(c.yaw - q.yaw) > 0.7 && (d < 9 || q.d < 9 || Math.cos(br - q.br) > 0.5)); if (!A) arms.push((A = { yaw: c.yaw, br, d, L: [], t: 0 })); if (d < A.d) { A.d = d; A.yaw = c.yaw; A.br = br; } A.L.push(c); A.t = Math.max(A.t, c.sT || 0, c.stuckT || 0);
    }
    // (one behind another on the same way, round a bend: they're of one road, the front one's. The hind one waved on and the front one held, two buses stood in each other)
    for (let again = 0; again < 3; again++) for (const A of arms) for (const c of [...A.L]) {
      let o = null; for (let k = 4; k <= 16 && !o; k += 3) { const P = T._pointAhead(c, k, _pt); o = near.find((q) => q !== c && hyp(P.x - q.x, P.z - q.z) < 2.4 && Math.cos(q.yaw - c.yaw) > 0.2); } if (!o) continue; const B = arms.find((q) => q !== A && q.L.includes(o)); if (B) { A.L.splice(A.L.indexOf(c), 1); B.L.push(c); B.t = Math.max(B.t, c.sT || 0); }
    }
    for (let i = arms.length - 1; i >= 0; i--) if (!arms[i].L.length) arms.splice(i, 1);
    const isIt = (A) => J.arm && Math.cos(A.yaw - J.arm.yaw) > 0.7 && Math.cos(A.br - J.arm.br) > 0.3; let on = arms.find(isIt); const was = !!on;
    // (the fire engine, the ambulance, the recovery truck stuck behind one of the roads he's holding: that one goes first, till it's through. He let the other side go, which couldn't, with the engine standing in its way)
    const U = this._urgent(arms); if (U && (J.urg = (J.urg || 0) + 0.2) < 50) { if (on !== U && J.t > 3) { on = U; J.t = 0; if (was) J.turned = true; } else if (on === U) J.t = Math.min(J.t, 8); } else if (!U) J.urg = Math.max(0, (J.urg || 0) - 0.1);
    if (!on || J.t > (J.t < 25 && on.L.some((c) => c.v > 0.6 && hyp(c.x - J.x, c.z - J.z) < 24) ? 25 : 10)) { const n = arms.filter((A) => A !== on).sort((a, b) => b.t - a.t)[0]; if (n) on = n; if (n || J.t > 25) J.t = 0; if (n && was) J.turned = true; }
    J.arm = on ? { yaw: on.yaw, br: on.br } : null; J.on = on; J.arms = arms; J.free = free;
    // (the ambulance on its way out: whoever's before it drives on, everybody else stands till it's through)
    const am = g.incidents?.runs.find((r) => r.siren && r.goT < 130 && hyp(r.v.state.x - J.x, r.v.state.z - J.z) < 42), As = am?.v.state, ax = As && Math.sin(As.yaw), az = As && Math.cos(As.yaw), inWay = (c) => { const dx = c.x - As.x, dz = c.z - As.z, a = dx * ax + dz * az; return a > 0 && a < 34 && Math.abs(dx * az - dz * ax) < 2.6 && Math.sin(c.yaw) * ax + Math.cos(c.yaw) * az > 0.3; }; J.am = am || null;
    if (am) { for (const c of near) { if (T._ring?.cars.includes(c)) { J.cars.delete(c); continue; } const go = inWay(c) || !!c.for; c.jamGo = go; c.jamHold = !go && c.path?.kind !== 'connector'; J.cars.add(c); } J.lead = near.filter(inWay).sort((a, b) => hyp(b.x - As.x, b.z - As.z) - hyp(a.x - As.x, a.z - As.z))[0] || null; J.held = near.filter((c) => c.jamHold).sort((a, b) => hyp(a.x - J.x, a.z - J.z) - hyp(b.x - J.x, b.z - J.z))[0] || null; return; }
    for (const c of near) { if (T._ring?.cars.includes(c)) { J.cars.delete(c); continue; }   /* (being sorted out one by one: see TrafficManager._knot) */ const go = free.includes(c) || !on || on.L.includes(c); c.jamGo = go; c.jamHold = !go; J.cars.add(c); }
    // which of those who may go is next: the first of them that hasn't passed yet
    const past = (c) => (J.x - c.x) * Math.sin(c.yaw) + (J.z - c.z) * Math.cos(c.yaw) < -(c.spec?.l || 4) / 2 - 1, ok = (c) => near.includes(c) && !past(c) && (on?.L.includes(c) || free.includes(c));
    if (J.lead && (!ok(J.lead) || (J.leadT > 11 && J.lead.v < 0.3))) { if (past(J.lead)) J.stats.through++; J.skip = J.leadT > 11 ? J.lead : null; J.lead = null; }
    if (!J.lead) { const L = (on?.L.length ? on.L : free).filter((c) => ok(c) && c !== J.skip && hyp(c.x - J.x, c.z - J.z) < 30).sort((a, b) => hyp(a.x - J.x, a.z - J.z) - hyp(b.x - J.x, b.z - J.z)); J.lead = L[0] || null; J.leadT = 0; J.called = false; }
    J.held = (on ? arms.filter((A) => A !== on).flatMap((A) => A.L) : []).sort((a, b) => hyp(a.x - J.x, a.z - J.z) - hyp(b.x - J.x, b.z - J.z))[0] || null;
  }

  // the road whose queue stands before one that's on its way to an accident
  _urgent(arms) {
    for (const inc of this.game.incidents?.list || []) for (const r of inc.responders) { if (r.arrived || r.leaving) continue; const s = r.v.state; if (hyp(s.vx, s.vz) > 1.2 || hyp(s.x - this.x, s.z - this.z) > 70) continue; const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), A = arms.find((q) => q.L.some((c) => { const dx = c.x - s.x, dz = c.z - s.z, a = dx * fx + dz * fz; return a > 0 && a < 34 && Math.abs(dx * fz - dz * fx) < 2 + a * 0.15 && Math.sin(c.yaw) * fx + Math.cos(c.yaw) * fz > 0.4; })); if (A) return A; } return null;
  }

  // where to stand: in the road, seen by the one he's calling and by those who wait, out of the way of both, and nothing coming there that couldn't stop
  _spot() {
    const g = this.game, W = g.world, L = this.lead, T = g.traffic, me = this.w, ways = []; for (const c of this.near) { if (c.jamHold && c.v < 0.4) continue; const n = c === L ? 14 : Math.min(14, 4 + c.v * 2.5), w = (c.spec?.w || 1.8) / 2 + 0.75; for (let k = 0; k <= n; k += 1.3) { const P = T._pointAhead(c, k + (c.spec?.l || 4) / 2 - 0.5, _pt); ways.push([P.x, P.z, w]); } }
    if (this.am) { const s = this.am.v.state, fx = Math.sin(s.yaw), fz = Math.cos(s.yaw); for (let k = -3; k < 16; k += 1.3) ways.push([s.x + fx * k, s.z + fz * k, 1.9]); }
    const cx = L ? (L.x + Math.sin(L.yaw) * ((L.spec?.l || 4) / 2 + 3.2) + this.x) / 2 : this.x, cz = L ? (L.z + Math.cos(L.yaw) * ((L.spec?.l || 4) / 2 + 3.2) + this.z) / 2 : this.z, S = solids(g, cx, cz, cx, cz, 0.55).filter((B) => hyp(B.x - cx, B.z - cz) < 16), bad = (x, z) => S.some((B) => { const dx = x - B.x, dz = z - B.z; return Math.abs(dx * B.c - dz * B.s) < B.hx && Math.abs(dx * B.s + dz * B.c) < B.hz; }) || ways.some(([a, b, w]) => Math.abs(a - x) < w && Math.abs(b - z) < w && hyp(a - x, b - z) < w) || coming(g, x, z, 0.5);
    let best = null, bs = Infinity; const tryAt = (x, z, more) => { const s = hyp(x - cx, z - cz) + hyp(x - me.x, z - me.z) * 0.3 + more; if (s < bs && !bad(x, z)) { bs = s; best = [x, z]; } };
    if (this.am && W.offCarriageway?.(me.x, me.z, 0.3)) return [me.x, me.z]; if (this.am) return null; if (this.need && !this.busy && W.offCarriageway?.(me.x, me.z, -0.5) && hyp(me.x - this.x, me.z - this.z) < 9) return [me.x, me.z]; tryAt(me.x, me.z, hyp(me.x - cx, me.z - cz) < 9 ? -1.6 : 1.5); for (const r of [0.6, 1.7, 2.9, 4.2, 5.6, 7.2]) for (let a = 0; a < 12; a++) { const x = cx + Math.cos(a / 12 * Math.PI * 2 + r) * r, z = cz + Math.sin(a / 12 * Math.PI * 2 + r) * r; tryAt(x, z, W.onCarriageway?.(x, z, 0.2) ? (this.need && !this.busy ? 6 : 0) : W.offCarriageway && !W.offCarriageway(x, z, 0.2) ? 0.5 : 2.5); } return best;
  }

  // -> true while something's stuck there
  update(dt) {
    const g = this.game, J = this, h = this.h, w = this.w, T = g.traffic; J.t += dt; J.T += dt; J.total += dt; J.leadT += dt; if (J.sayT > 0) J.sayT -= dt;
    if ((J.sort -= dt) <= 0) { J.sort = 0.2; J._sort(); } if (J.lead && !T.cars.includes(J.lead)) J.lead = null; if (J.held && !T.cars.includes(J.held)) J.held = null; const L = J.lead;
    // (the player's own car standing in the middle of it: he goes to it, and says so)
    const P = g.player?.state, still = P && hyp(P.vx, P.vz) < 0.5 && hyp(P.x - J.x, P.z - J.z) < 22 && g.world.onCarriageway?.(P.x, P.z, -0.3); J.yours = still ? J.yours + dt : 0; if (J.told > 0) J.told -= dt; const you = J.yours > 4 && !(J.told > 0) && !g.interiors?.active;
    if (you) { const u = Math.cos(P.yaw), q = -Math.sin(P.yaw), sd = (w.x - P.x) * u + (w.z - P.z) * q > 0 ? 1 : -1, o = (g.player.physics?.p?.width || 1.8) / 2 + 0.95; w.to(P.x + u * o * sd + Math.sin(P.yaw) * 0.5, P.z + q * o * sd + Math.cos(P.yaw) * 0.5); J.spotT = 1; if (hyp(w.x - P.x, w.z - P.z) < 3.4 || J.yours > 14) { J.told = 25; const M = g.peds?.manners?.talk, af = g.onFoot.active, S = M?.ml ? M.call(af ? 'whose' : 'move') : { text: af ? 'Whose car is this? It has to be moved!' : 'You there! Move that car!' }, p = h.group.position, f = g.focusState; if (hyp(f.x - p.x, f.z - p.z) < 45) { g.voice?.say([[S.text, S.small ? S.text : null, S.small || S.text]], { id: h, seed: J.seed, name: J.name || title(g), sex: 'm', age: J.age, how: 2, at: () => ({ x: p.x, y: p.y + 1.6, z: p.z }), mouth: () => h }); h.gesture('point', 2, { x: P.x + Math.sin(P.yaw) * 6, y: p.y + 1, z: P.z + Math.cos(P.yaw) * 6 }); J.sayT = 4; } } }
    else if ((J.spotT -= dt) <= 0) { J.spotT = 0.7; let q = J._spot(); /* (no such place: off the road, rather than stand in everybody's way) */ if (!q && (J.am || coming(g, w.x, w.z, 0.5) || J.noSpot++ > 2)) { const s = g.incidents?._side(w.x, w.z, 1.2, 9); if (s) q = [s.x, s.z]; } if (q) { J.noSpot = 0; w.to(q[0], q[1]); } }
    if (J.am && !J.amSaid) { J.amSaid = true; J.sayT = 0; J.say('way'); } const there = w.step(dt, coming(g, w.x, w.z, 0.4) ? 2.8 : 1.6, 0.3), p = h.group.position; p.set(w.x, g.world.footY ? g.world.footY(w.x, w.z, p.y + 0.3) : g.world.layout.groundHeight(w.x, w.z), w.z);
    if (there || w.v < 0.05) { const q = you ? P : L || J.held || J; w.yaw += turn(Math.atan2(q.x - w.x, q.z - w.z) - w.yaw) * Math.min(1, dt * 4.5); } h.group.rotation.set(0, w.yaw, 0); h.animate(w.v, dt);
    // he looks at the one he calls; now and then over at the others
    { const q = (Math.floor(J.T / 1.7) % 3 === 2 && J.held) || L || J.held; if (q) h.lookAt(q.x + Math.sin(q.yaw) * 1, (q.y ?? p.y) + 1.2, q.z + Math.cos(q.yaw) * 1); else h.lookAt(null); }
    if (L && !J.called && J.leadT > 0.5 && (hyp(L.x - w.x, L.z - w.z) < 16 || J.leadT > 2.5)) { J.called = true; J.stats.called++; if (L.v < 2.2) J.say('go_' + callOf(L)); } if (J.turned && J.held && J.sayT <= 0 && J.leadT > 2.5) { J.turned = false; J.say('hold'); }
    if (!h.gest) {
      if (L) { const fx = Math.sin(L.yaw), fz = Math.cos(L.yaw); if (J.leadT < 1.5) J.K._stopArm(h, 'Left', L.x, L.z); else J.K._waveArm(h, 'Left', L.x, L.z, L.x + fx * 24, L.z + fz * 24, J.T); } if (J.held && hyp(J.held.x - w.x, J.held.z - w.z) < 32) J.K._stopArm(h, 'Right', J.held.x, J.held.z);
    }
    // (not the ones he is holding - unless still stuck after his last wave their way: with all of them in the lot he was holding, nothing counted as stuck, and 8 s later he walked off and left them all as they were)
    const stuck = J.near.some((c) => c.v < 0.3 && ((!c.jamHold && (c.stuckT || 0) > 4) || (c.stuckT || 0) > 25)); J.clear = stuck ? 0 : J.clear + dt; return stuck;
  }
}

// What happened here? Steps, each with a place to be and something to do there
export class Reporter {
  constructor(game, inc, h, { age = 52, seed = 11 } = {}) { const p = h.group.position; Object.assign(this, { game, inc, h, age, seed, i: 0, t: 0, said: false, done: false, T: 0 }); this.w = new Walker(game, p.x, p.z, h.group.rotation.y, 0.34); this.steps = this._steps(); }
  get name() { return this.game.minds?.lang === 'en' ? 'Police' : 'പോലീസ്'; }
  _steps() {
    const inc = this.inc, c = inc.cars[0] || (inc.bike && this.game.traffic.cars.includes(inc.bike) ? inc.bike : null), L = [], P = this.game.peds.peds, W = (inc.watchers || []).filter((p) => P.includes(p) && !p.down && !p.hurtIn), D = W.find((p) => p.drove), S = W.find((p) => p !== D);
    if (c) { const s = Math.sin(c.yaw), k = Math.cos(c.yaw), l = (c.spec?.l || 4) / 2 + 0.9, o = (c.spec?.w || 1.8) / 2 + 0.8; L.push({ look: c, at: () => [c.x + s * l + k * 0.3, c.z + k * l - s * 0.3], secs: 4, write: true }, { look: c, at: () => [c.x + k * o, c.z - s * o], secs: 3, write: false, stoop: true }); } else L.push({ look: { x: inc.x, z: inc.z }, at: () => [inc.x + 1.4, inc.z + 0.6], secs: 4.5, write: true });
    if (D) L.push({ who: D, ask: inc.player && Math.random() < 0.3 ? 'askwhat' : 'askwho', say: 'drove', secs: 7.5, write: true }); if (S) L.push({ who: S, ask: D ? 'askseen' : 'askwhat', say: 'saw', secs: 7.5, write: true }); L.push({ you: true }, { write: true, secs: 2.5, say1: 'noted' }); return L;
  }
  _you() { const g = this.game, inc = this.inc, f = g.focusState; return inc.player && g.police?.state === 'idle' && !g.interiors?.active && !g.story?.active?.script && hyp(f.x - inc.x, f.z - inc.z) < 32 && hyp(f.vx || 0, f.vz || 0) < 0.8 ? f : null; }
  update(dt) {
    const g = this.game, h = this.h, w = this.w, S = this.steps[this.i], p = h.group.position; this.T += dt; if (!S || this.T > 110) { this.done = true; h.gesture(null); return true; } let to = null, face = S.look, near = 0.3;
    if (S.who && !g.peds.peds.includes(S.who)) { this._next(); return false; } if (S.you) { const f = this._you(); if (!f) { this._next(); return false; } const af = g.onFoot.active, u = Math.cos(f.yaw), q = -Math.sin(f.yaw), sd = (w.x - f.x) * u + (w.z - f.z) * q > 0 ? 1 : -1, o = af ? 1.35 : (g.player.physics?.p?.width || 1.8) / 2 + 0.75, a = Math.atan2(w.x - f.x, w.z - f.z); to = af ? [f.x + Math.sin(a) * o, f.z + Math.cos(a) * o] : [f.x + u * o * sd + Math.sin(f.yaw) * 0.35, f.z + q * o * sd + Math.cos(f.yaw) * 0.35]; face = f; near = 0.5; S.secs ??= 9; S.write = true; }
    else if (S.who) { const q = S.who, a = Math.atan2(w.x - q.x, w.z - q.z); to = [q.x + Math.sin(a) * 1.15, q.z + Math.cos(a) * 1.15]; face = q; near = 0.45; } else if (S.at) to = S.at();
    const there = S.on || !to || w.to(to[0], to[1]).step(dt, 1.45, near); p.set(w.x, g.world.footY ? g.world.footY(w.x, w.z, p.y + 0.3) : g.world.layout.groundHeight(w.x, w.z), w.z); if (there && face) w.yaw += turn(Math.atan2(face.x - w.x, face.z - w.z) - w.yaw) * Math.min(1, dt * 5); h.group.rotation.set(0, w.yaw, 0); h.animate(there ? 0 : w.v, dt);
    if (!there) { if ((S.walk = (S.walk || 0) + dt) > 22) this._next(); return false; } S.on = true; this.t += dt;
    if (face) h.lookAt(face.x, S.look ? p.y + 0.6 : p.y + 1.55, face.z); const o = { age: this.age, seed: this.seed, name: this.name, how: S.you ? 2 : 1 };
    if (S.who) { const M = g.peds.manners; M.look?.(S.who, w.x, p.y + 1.6, w.z, 0.5, 4); if (S.who.stand) S.who.stand.yaw = Math.atan2(w.x - S.who.x, w.z - S.who.z); if (!this.said) { this.said = true; this.wait = says(g, h, S.ask, o) || 2; } else if (!S.ans && this.t > (this.wait || 2) + 0.5) { S.ans = true; pedSays(g, S.who, S.say); } }
    if (S.you && !this.said) { this.said = true; this.wait = says(g, h, 'askyou', o) || 2; } if (S.you && !S.ans && this.t > 6) { S.ans = true; says(g, h, 'toyou', o); } if (S.say1 && !this.said) { this.said = true; says(g, h, S.say1, o); }
    const talk = (S.who || S.you) && this.t < 2.4; if (S.write && !talk) h.gesture('write', 0.6); if (this.t > S.secs) this._next(); return false;
  }
  _next() { this.i++; this.t = 0; this.said = false; this.h.lookAt(null); }
}
