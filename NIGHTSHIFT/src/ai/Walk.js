// People on foot, driven by the model (Brain.js): each fifth of a second everyone near you walking along a road decides
// how to change their step from what's round them - how fast they like to go at their age, the walls, poles and the road's
// edge ahead, who's coming, who's in front, the friend beside them, you. Crossing a road they stand at the edge, look both
// ways and go when the gap is one they'd take. (Further off, and until the model has loaded, the older rules: along their
// line at an even pace.)
import { Brain, step, feel, goes, walkSpeed, runSpeed, crossSpeed, zOf } from './Brain.js';
const hyp = (a, b) => Math.sqrt(a * a + b * b), clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const FEEL = Array.from({ length: 20 }, (_, k) => feel(k));

const P0 = (P, p) => { if (P._overRoad(p)) return true; if (p.d > 25 && !p.mate && (p.x - P._cx) * P._fx + (p.z - P._cz) * P._fz < 0) { p.goT = true; return true; } return false; };
export class Walk {
  constructor(P) { this.P = P; this.free = new Float32Array(20); this.ot = new Float32Array(6 * 16); this.me = {}; this.stats = { steps: 0, turned: 0, crossed: 0, waited: 0 }; }
  // are this one's steps the model's just now
  does(p) { return Brain.ready && !!p.seg && !p.stand && p.d < 48 && !(p.netOff > 0) && this.P.collision; }

  // one frame along their way. -> how fast they're going (m/s)
  move(p, dt) {
    const P = this.P, g = p.seg, L = p.segL;
    let t = ((p.t % p.per) + p.per) % p.per; const fwd = (t < L) === (p.dir > 0), s = fwd ? 1 / L : -1 / L;
    const fx = (g.bx - g.ax) * s, fz = (g.bz - g.az) * s, lx = fz, lz = -fx;       // ahead, and to their left
    // (what they've been pushed along their way counts as walked; what's left is how far aside of their line they are)
    const ox = p.ox || 0, oz = p.oz || 0, r = t % L; let al = ox * fx + oz * fz, side = ox * lx + oz * lz, left = 0;
    // (never back past where this stretch began: that was the way they'd come, and they shuffled to and fro at a corner)
    { const a0 = 0.002 - (p.dir > 0 ? r : L - r); if (al < a0) { left = al - a0; al = a0; }
      // (nor on past its end: the line turns back there, and they were that far back along it in one step)
      const a1 = Math.max(0, (p.dir > 0 ? L - r : r) - 0.002); if (al > a1) { left = al - a1; al = a1; } }
    if (Math.abs(al) > 1e-4) p.t += p.dir * al;
    if (p.was !== undefined && p.was !== fwd) this._both(p, fwd);
    if (p.vf === undefined || p.was !== fwd) { p.vl = p.was === undefined ? 0 : -(p.vl || 0); p.vf = p.was === undefined ? walkSpeed(p.who) * 0.9 : 0.15; p.was = fwd; p.think = 0; p.af = p.al = 0; }
    if ((p.think -= dt) <= 0) { p.think = 0.17 + Math.random() * 0.06; this._think(p, fx, fz, lx, lz, side); }
    // (round the corner on to another stretch as they thought: where they are on it is worked out already. What follows here is for the one they've left: it overwrote that, and they stood a metre and a half off in one step)
    if (p.seg !== g) return Math.max(0, p.vf || 0);
    p.vf = clamp(p.vf + p.af * dt, -0.2, 5); p.vl = clamp(p.vl + p.al * dt, -1, 1);
    // (never sideways into a wall or the road, whatever they'd decided)
    if (p.vl && !p.clearL && p.vl > 0) p.vl = 0; else if (p.vl && !p.clearR && p.vl < 0) p.vl = 0;
    if (p.shut && p.vf > 0) p.vf = 0;
    if (p.lost) p.vl = clamp(-side * 1.5, -0.9, 0.9); else if (p.low && (side > 0 ? p.clearR : p.clearL)) p.vl = clamp(-side * 1.2, -0.5, 0.5);
    side += p.vl * dt; p.t += p.dir * p.vf * dt; p.ox = lx * side + fx * left; p.oz = lz * side + fz * left;
    p.turnA = Math.atan2(p.vl, Math.max(Math.abs(p.vf), 0.5)) * 0.7;
    // no way on for a while (you in the way, a parked lorry on the verge): a word to you, then back the way they came
    if (p.vf < 0.15) { if ((p.stuck = (p.stuck || 0) + dt) > 2.2) this._stuck(p); } else if (p.stuck > 0) p.stuck = Math.max(0, p.stuck - dt * 2);
    return hyp(p.vf, p.vl);
  }
  _think(p, fx, fz, lx, lz, side) {
    const P = this.P, M = P.manners, me = this.me, F = this.free, O = this.ot, w = p.who; this.stats.steps++;
    for (let k = 0; k < 20; k++) { const [a, b] = FEEL[k]; F[k] = M._room(p.x + fx * a + lx * b, p.z + fz * a + lz * b, 0.24) ? 1 : 0; }
    // (nor off the edge of a pavement on a hillside, down the bank)
    p.low = false;
    if (p.seg.brink && P.layout.footY) {
      const y = P.layout.footY(p.x, p.z, p.ry), lo = Math.min((p.ry ?? y) - 0.33, y - 0.06), G = (a, b) => P.layout.footY(p.x + fx * a + lx * b, p.z + fz * a + lz * b, p.ry) > lo - 0.25 * a;
      for (let k = 0; k < 20; k++) if (F[k] && FEEL[k][1]) F[k] = G(FEEL[k][0], FEEL[k][1]) ? 1 : 0;
      p.brL = G(0, 0.3); p.brR = G(0, -0.3); p.low = Math.abs(side) > 0.12 && y < (p.ry ?? y) - 0.33;   // (down it already: back up to their line)
    } else p.brL = p.brR = true;
    p.clearL = p.brL && M._room(p.x + lx * 0.22, p.z + lz * 0.22, 0.2); p.clearR = p.brR && M._room(p.x - lx * 0.22, p.z - lz * 0.22, 0.2);
    // (in the road, their own line being beside it: back to that. Round a corner some came off it into the road, and with
    // road on either hand nothing they might do was allowed)
    { const C = P.layout; p.lost = Math.abs(side) > 0.2 && !!C.onCarriageway && C.onCarriageway(p.x, p.z, 0.15) && !C.onCarriageway(p.x - lx * side, p.z - lz * side, 0.15); }
    p.shut = !p.lost && !M._room(p.x + fx * 0.3, p.z + fz * 0.3, 0.14) && M._room(p.x, p.z, 0.14);
    // (a street corner: nothing but road two steps on, and their stretch about to end there. Round it, if one can)
    if (!(p.cornT > this.P.manners.t) && !F[10] && !F[11] && !F[12] && !F[13] && !F[14] && p.vf > 0) { p.cornT = M.t + 1.5; if (P._onward(p, true)) { p.stuck = 0; p.af = 0; p.al = 0; return; } }
    me.age = w.age; me.sex = w.sex === 'f' ? 1 : 0; me.z = zOf(w); me.hurry = p.hurryK || 0; me.want = walkSpeed(w); if (me.hurry) me.want += (runSpeed(w) - me.want) * me.hurry; me.vf = p.vf; me.vl = p.vl; me.side = -side; me.mf = me.ml = 0;
    let n = 0;
    const see = (x, z, vx, vz, still, friend) => {
      const dx = x - p.x, dz = z - p.z, f = dx * fx + dz * fz, l = dx * lx + dz * lz; if (f < -4 || f > 6 || Math.abs(l) > 2.6 || n > 14) return;
      const j = n++ * 6; O[j] = f; O[j + 1] = l; O[j + 2] = vx * fx + vz * fz - p.vf; O[j + 3] = vx * lx + vz * lz - p.vl; O[j + 4] = still ? 1 : 0; O[j + 5] = friend ? 1 : 0;
      if (friend) { me.mf = f; me.ml = l; }
    };
    for (const q of M.near) if (q !== p && q.fy === undefined) { const still = !!(q.hold || q.stand || q.wait > 0 || q.kerb); see(q.x, q.z, still ? 0 : q.mvx || 0, still ? 0 : q.mvz || 0, still, p.mate === q); }
    const Y = M.you; if (Y?.onFoot && !Y.indoor) see(Y.x, Y.z, Y.vx || 0, Y.vz || 0, Y.v < 0.3, false);
    const a = step(me, O, n, F); p.af = a[0]; p.al = a[1];
  }
  _stuck(p) {
    const M = this.P.manners, Y = M.you; p.stuck = 0;
    if (Y?.onFoot && Y.v < 0.6 && hyp(Y.x - p.x, Y.z - p.z) < 1.6 && (p.askT || 0) < M.t) { p.askT = M.t + 12; M.look(p, Y.x, Y.y + 1.6, Y.z, 2.5, 2); M._say(p, M.talk.call('pardon', p)); return; }
    // (walled in where they are: along their line for a moment, as the older rules had it)
    if (!M._room(p.x, p.z, 0.14)) { p.netOff = 2.5; return; }
    if (this.P._onward(p, true)) return;
    if (Math.random() < 0.6 && this.P._overRoad(p)) return;   // (no way on along this side: over to the other)
    // (shut in between two walls: over the road, or gone if nobody's looking; if not, along their line as the older rules had it)
    if (M.t < (p.turnT || 0)) { if (P0(this.P, p)) return; p.turnT = 0; p.netOff = 5; return; }
    p.turnT = M.t + 12;
    this.stats.turned++; p.dir *= -1;
  }
  // (turned round: their friend with them. One turned at the end of the way before the other, and they stood face to face)
  _both(p, fwd) { const q = p.mate; if (q && q.seg === p.seg && !q.crossing && !q.kerb && ((((q.t % q.per) + q.per) % q.per < q.segL) === (q.dir > 0)) !== fwd) { q.dir *= -1; q.was = fwd; q.vf = 0.15; q.vl = -(q.vl || 0); } }

  // ------------------------------------------------------------------------------------------ over the road
  // to the edge of it, to cross to (nx, nz) * len
  toKerb(p, X) { p.kerb = { nx: X.nx, nz: X.nz, len: X.len, t: 0, ask: 0.6 + Math.random() * 0.5, side: Math.random() < 0.5 ? 1 : -1 }; this.stats.waited++; }
  // one frame at the edge. -> 'go', 'no' (they've thought better of it), or nothing yet
  kerb(p, dt, cars, vehicles, rain) {
    const K = p.kerb, M = this.P.manners; K.t += dt; p.face = Math.atan2(K.nx, K.nz);
    // (a look one way, a look the other)
    if ((K.look = (K.look || 0) - dt) <= 0) { K.side = -K.side; K.look = 0.8 + Math.random() * 0.7; }
    const rx = K.nz, rz = -K.nx; M.look(p, p.x + (rx * K.side + K.nx * 0.35) * 18, M._headY(p) - 0.7, p.z + (rz * K.side + K.nz * 0.35) * 18, 0.3, 2);
    if (K.t > 45) return 'no';
    if ((K.ask -= dt) > 0) return null;
    K.ask = 0.5; const A = this.gaps(p, K, cars, vehicles), T = K.len / crossSpeed(p.who);
    // (whatever the model says, never out in front of one that would be there while they are)
    if (A[0] < T * 0.55 + 0.4 || A[1] < T + 0.3) return null;
    if (Math.random() < goes(true, p.who, A[0], A[1], K.t, K.len, rain)) { this.stats.crossed++; return 'go'; }
    return null;
  }
  // seconds till something comes by where they'd cross: on the near half of the road, on the far half
  gaps(p, K, cars, vehicles) {
    const A = this._A || (this._A = [0, 0]); A[0] = A[1] = 99;
    const put = (x, z, vx, vz, half, l) => {
      const dx = x - p.x, dz = z - p.z, a = dx * K.nx + dz * K.nz; if (a < -1.5 || a > K.len + 1.5) return;
      const b = dx * K.nz - dz * K.nx, v = vx * K.nz - vz * K.nx, d = Math.abs(b) - l / 2 - 0.6; let t = 99;
      if (d < 0) t = 0; else if (b * v < 0 && Math.abs(v) > 0.6) t = d / Math.abs(v); else if (hyp(vx, vz) < 0.6 && d < 5) t = 1.5 + d / 2;   // (standing there, it might pull off)
      if (a - half < K.len * 0.5) A[0] = Math.min(A[0], t); if (a + half > K.len * 0.5) A[1] = Math.min(A[1], t);
    };
    for (const c of cars || []) if (c.state !== 'gone' && Math.abs(c.x - p.x) < 95 && Math.abs(c.z - p.z) < 95) put(c.x, c.z, Math.sin(c.yaw) * c.v, Math.cos(c.yaw) * c.v, (c.spec?.w || 1.8) / 2, c.spec?.l || 4.4);
    for (const v of vehicles || []) { const s = v.physics.s; if (Math.abs(s.x - p.x) < 140 && Math.abs(s.z - p.z) < 140) put(s.x, s.z, s.vx, s.vz, v.physics.p.hx || 0.95, (v.physics.p.hz || 2.3) * 2); }
    return A;
  }
}
export { walkSpeed, runSpeed, crossSpeed };
