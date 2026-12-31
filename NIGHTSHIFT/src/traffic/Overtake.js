// Overtaking. Whoever is held up behind something slower thinks about it every now and then as a driver does: how much faster would I like to go, how far do I see, does anybody come, is there road enough before the
// next junction, is it wide enough, how long have I been sitting here - and whether to go is up to them, their nerve, their age, their hurry (ai/PassNet.js, trained in tools/brain/overtake.py). Then: a touch of the horn
// as often as not, out, past, in again; and if somebody turns up after all, back in behind while there's time. (Nobody ever passed anything that moved: a whole street crept behind one auto.)
// The two-wheelers have a way of their own, along the kerb and through the gaps: TrafficManager's leader search.
import { PASS } from '../ai/PassNet.js';
import { nerveOf } from '../ai/Brain.js';
import { bus } from '../core/EventBus.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), x = new Float32Array(15), pt = { x: 0, z: 0 }, pm = { x: 0, z: 0 }; let W = null;
const layers = () => { if (W) return W; const b = atob(PASS.w), q = new Float32Array(b.length / 2); for (let i = 0; i < q.length; i++) { const v = b.charCodeAt(i * 2) | (b.charCodeAt(i * 2 + 1) << 8); q[i] = (v > 32767 ? v - 65536 : v) / 32767 * PASS.k; } W = []; let o = 0; for (let l = 1; l < PASS.n.length; l++) { const I = PASS.n[l - 1], O = PASS.n[l], w = q.subarray(o, (o += I * O)), c = q.subarray(o, (o += O)); W.push({ I, O, w, c, y: new Float32Array(O), last: l === PASS.n.length - 1 }); } return W; };
/** how glad this driver would be to go now, 0 to 1 */
export function dare(x) { let y = x; for (const L of layers()) { for (let i = 0; i < L.O; i++) { let s = L.c[i]; const k = i * L.I; for (let j = 0; j < L.I; j++) s += L.w[k + j] * y[j]; L.y[i] = L.last ? s : Math.tanh(s); } y = L.y; } return 1 / (1 + Math.exp(-y[0])); }
const SEE = 190;
export class Overtake {
  constructor(T) { this.T = T; this.count = { out: 0, by: 0, back: 0 }; this.no = {}; this.last = null; }
  _no(why, v0) { this.no[why] = (this.no[why] || 0) + 1; return v0; }   // (why they stay where they are, counted: tools/dev/overtakes.mjs)
  // how fast that one will be going: a driver sees what it is - an auto stays slow, a car just off a junction doesn't -, and whether it's held up itself
  _pace(c, path, o) { const q = o.car; if (!q) return Math.max(o.v, c.ldV - 0.5); const own = Math.min(path.speed * q.speedFactor, q.vTop || 40); return (q.gapNow ?? 99) > 16 + q.v * 1.6 ? Math.max(o.v, own) : Math.max(o.v, Math.min(own, c.ldV)); }
  // three abreast: with c out by `need`, does one so wide coming the other way still fit by at its own kerb? (As Kerala drives, where the road is seven metres)
  _abreast(c, path, need, w) { const e = path.edge, hw = e?.hw; if (!hw || e.one || c.spec.w > 2.2 || w > 2.1 || (!c.ot && nerveOf(c.drv) < 0.45)) return false; const mid = ((path.lanes || e.type?.lanes || 1) - (path.laneIndex || 0) - 0.5) * 3.2; return need + c.spec.w / 2 - mid + 0.5 < hw - w - 0.25; }
  // what it follows, if that's something that moves the same way on this road: { s, lat, v, spec, car (one of the traffic's) or dyn (you, a patrol, a racer) }
  _lead(c, path, dynamic) {
    const L = (c._ld ||= { s: 0, lat: 0, v: 0, spec: { w: 1.8, l: 4.4 }, car: null, dyn: null }), o = c.ot?.car || (c.ot ? null : c.why === 'leader' ? c.whyCar : null);
    if (o) { if (o.state !== 'drive' || o.pulled) return null; let ds = o.path === path ? o.s : o.path === c.next ? path.length + o.s : o.path && c.next?.next?.includes?.(o.path) ? path.length + c.next.length + o.s : null; if (ds === null) return null; L.s = ds; L.lat = o.lat || 0; L.v = o.v; L.spec = o.spec; L.car = o; L.dyn = null; return L; }
    const v = c.ot?.dyn || (c.why === 'vehicle' ? this._near(c, dynamic) : null); if (!v) return null; const s = v.physics.s, fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), P = v.physics.p || {}, ah = (s.x - c.x) * fx + (s.z - c.z) * fz; if (ah > 40 || ah < -25) return null; const at = clamp(c.s + ah, 0, path.length); path.sample(at, pt); if (Math.sin(s.yaw) * pt.dx + Math.cos(s.yaw) * pt.dz < 0.7) return null;
    L.s = c.s + ah; L.lat = (s.x - pt.x) * -pt.dz + (s.z - pt.z) * pt.dx; L.v = Math.max(0, s.vx * pt.dx + s.vz * pt.dz); L.spec = (c._ds ||= { w: 1.8, l: 4.4 }); L.spec.w = P.width || 1.8; L.spec.l = P.length || 4.4; L.car = null; L.dyn = v; return L;
  }
  _near(c, dynamic) { const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw); let b = null, bd = 32; for (const v of dynamic) { const s = v.physics.s, dx = s.x - c.x, dz = s.z - c.z, ah = dx * fx + dz * fz; if (ah > 1 && ah < bd && Math.abs(-dx * fz + dz * fx) < 3) { bd = ah; b = v; } } return b; }
  // who comes the other way, and how far off (m), as seen from c; v: how fast
  _comes(c, dynamic, far, path = null, need = 0) {
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), R = (this._r ||= { d: Infinity, v: 0 }); R.d = Infinity; R.v = 0; const see = (ox, oz, yaw, v, small, w) => { const dx = ox - c.x, dz = oz - c.z, ah = dx * fx + dz * fz; if (ah < 0 || ah > far || ah > R.d) return; if (Math.abs(-dx * fz + dz * fx) > 6 + ah * 0.16 || Math.sin(yaw) * fx + Math.cos(yaw) * fz > -0.35) return; if (small && ah > 45) return; if (path && this._abreast(c, path, need, w)) return; R.d = ah; R.v = v; };
    for (const o of this.T.cars) if (o !== c && o.state === 'drive' && !o.parked && (o.v > 0.4 || !o.pulled)) see(o.x, o.z, o.yaw, o.v, o.spec.bike, o.spec.w); for (const v of dynamic) { const s = v.physics.s; see(s.x, s.z, s.yaw, Math.hypot(s.vx, s.vz), false, 2.3); } return R;
  }
  // how far the road can be seen: the bends, and the brow of a hill
  _sees(c) {
    const T = this.T, H = T.world.layout?.groundHeight ? (a, b) => T.world.layout.groundHeight(a, b, c.y + 2) : null, y0 = c.y + 1.3; let ok = 20; for (let d = 30; d <= SEE; d += d < 80 ? 12 : 20) { T._pointAhead(c, d, pt); const x1 = pt.x, z1 = pt.z, dx = x1 - c.x, dz = z1 - c.z, L = Math.hypot(dx, dz) || 1; if (L < d * 0.8) return ok; T._pointAhead(c, d * 0.5, pm); if (Math.abs((pm.x - c.x) * dz - (pm.z - c.z) * dx) / L > 5.5) return ok;
      if (H && d > 45) { const y1 = H(x1, z1) + 1.2, k = ((pm.x - c.x) * dx + (pm.z - c.z) * dz) / (L * L); if (H(pm.x, pm.z) > y0 + (y1 - y0) * k + 0.2) return ok; } ok = d; } return ok;
  }
  /** Each step, once it's known what's ahead (c.why, c.whyCar): the speed c would like now. v0: that without it; room: how far over it can go (m). */
  step(c, path, gap, v0, room, dt, dynamic) {
    c.itch = Math.max(0, (c.itch || 0) - dt * 0.8); if (c.ot) return this._under(c, path, v0, room, dt, dynamic);
    const T = this.T; if (path.kind !== 'lane' || c.spec.bike || path.siblings?.length || c.pulled || c.pullAt || c.arriving || c.passT > 0 || c.yieldT > 0 || c.jamHold || c.jamGo || c.backT > 0 || c.dodgeT > 0 || c.ckWait || c.squeezeT > 0 || (c.why !== 'leader' && c.why !== 'vehicle')) { c.otWait = Math.max(0, (c.otWait || 0) - dt); return v0; }
    const wish = v0 * (1.04 + 0.1 * nerveOf(c.drv)); const o = this._lead(c, path, dynamic); if (!o || o.v < 0.8 || wish - o.v < 0.9 || gap > 7 + c.v * 1.7 || o.car?.ot) { c.otWait = Math.max(0, (c.otWait || 0) - dt * 2); return v0; }
    c.otWait = (c.otWait || 0) + dt; if (room > o.lat + (o.spec.w + c.spec.w) / 2 + 0.2 && wish - o.v > 1.4) c.itch = Math.min(0.35 + 0.65 * nerveOf(c.drv), c.itch + dt * 1.4); c.ldV = c.otWait < 0.1 || !(c.ldV >= 0) ? o.v : c.ldV + (Math.max(o.v, c.ldV - 2) - c.ldV) * Math.min(1, dt / 1.6); if (T.clock < (c.otT || 0) || c.otWait < 2.6 - 1.8 * nerveOf(c.drv)) return v0;  c.otT = T.clock + 0.45 + T.R() * 0.3;
    // the width; somebody already out, or coming past from behind; and room to get in again before whoever is ahead of it
    const need = o.lat + (o.spec.w + c.spec.w) / 2 + 0.4, spare = room - need; if (spare < -0.2) return this._no('narrow', v0); const slot = c.spec.l + 7 + o.v * 0.8;   // (one behind the other in a queue: nobody jumps that)
     for (const q of path.cars) { if (q === c || q === o.car) continue; if (q.ot && q.s > c.s - 30 && q.s < o.s + 30) return this._no('one is out', v0);  if (q.s > c.s - 14 && q.s <= c.s && (q.lat || 0) > (c.lat || 0) + 0.9) return this._no('one beside', v0); }
    if (c.line && T.buses) { const st = T.buses.stopOn(c, path); if (st && st.at - c.s < 70) return this._no('its stop', v0); }
    // (no room to get in between it and the next: past both in one go, or three, if they're nobody's queue at a junction)
    let last = o, extra = 0, wide = need; for (let k = 0; k < 3; k++) { let q = null; for (const u of path.cars) if (u !== c && u !== last.car && u.s > last.s && !u.spec.bike && (!q || u.s < q.s)) q = u; if (!q || q.s - last.s - (q.spec.l + last.spec.l) / 2 >= slot || q.v > o.v + 2.5) break; if (k === 2 || q.pulled || q.state !== 'drive' || q.v < 1.5 || q.ot) return this._no('a queue', v0); extra += q.s - last.s; wide = Math.max(wide, (q.lat || 0) + (q.spec.w + c.spec.w) / 2 + 0.4); last = (this._l ||= {}); last.s = q.s; last.spec = q.spec; last.car = q; }
    if (wide > room + 0.2) return this._no('narrow', v0);
    const K = c.kind[0], ov = this._pace(c, path, o), dv = wish - ov, dist = Math.max(0, gap) + (o.spec.l + c.spec.l) + 5 + extra, r0 = clamp(c.v - ov, 0, Math.max(0.1, dv)), t1 = (dv - r0) / K, d1 = (r0 + dv) / 2 * t1, time = d1 >= dist ? (-r0 + Math.sqrt(r0 * r0 + 2 * K * dist)) / K : t1 + (dist - d1) / dv, S = ov * time + dist, left = path.length - c.s; if (dv < 0.9 || !(time < 25)) return this._no('no gain', v0); for (const q of path.cars) if (q !== c && q.s > last.s && q.s - c.s < S + 18 + c.v && q.v < 2.5 && !q.spec.bike && !q.pulled && q.state !== 'parked') return this._no('more of them ahead', v0); if (S > left - 7) return this._no('the junction', v0);
    const sight = Math.min(this._sees(c), SEE), who = this._comes(c, dynamic, sight, path, need), seen = who.d < sight ? 1 : 0, don = seen ? who.d : sight, ton = don / ((seen ? who.v : 11) + wish); if (seen ? ton < time + 0.9 : ton < time * 0.55) return this._no(seen ? 'somebody comes' : 'cannot see', v0);
    x[0] = dv / 4 - 1; x[1] = time / 6 - 1; x[2] = clamp((ton - time) / 4, -2, 3); x[3] = seen; x[4] = clamp((sight - S) / 40, -2, 3); x[5] = clamp(c.otWait / 8, 0, 3); x[6] = nerveOf(c.drv) * 2 - 1; x[7] = (c.drv.age - 45) / 20; x[8] = K - 1.6; x[9] = o.spec.l > 6 || extra > 6 ? 1 : 0; x[10] = (T.world.night || 0) > 0.4 ? 1 : 0; x[11] = T.rain || 0; x[12] = clamp(spare / 0.5, -1, 2); x[13] = clamp((left - S) / 30, -2, 3); x[14] = (c.hurry ??= T.R()) * 2 - 1;
    c.otP = dare(x); if (c.otP < 0.5) return this._no('rather not', v0);
    c.ot = { car: o.car, dyn: o.dyn, lat: need, t: 0, time, past: false }; c.passT = 0.4; c.passLat = Math.min(room, need + 0.15); c.otWait = 0; this.count.out++; this.last = c;
    if (c.honk <= 0 && T.R() < 0.5) { c.honk = 5; bus.emit('traffic:honk', { x: c.x, z: c.z, type: c.type }); } return wish;
  }
  // out there: past it, or back in behind
  _under(c, path, v0, room, dt, dynamic) {
    const M = c.ot, o = this._lead(c, path, dynamic), end = (how) => { this.count[how]++; c.ot = null; c.otT = this.T.clock + (how === 'back' ? 3.5 : 1.5); return v0; }; M.t += dt; if (!o) return end('by');
    const wish = v0 * (1.08 + 0.12 * nerveOf(c.drv)), ds = o.s - c.s, half = (o.spec.l + c.spec.l) / 2; if (ds < -half - 2.2 - Math.max(0, c.v - o.v) * 0.3) {
      // (and whoever has closed up before it meanwhile, with no room to get in between: past that one too)
      let q = null; for (const k of path.cars) if (k !== c && k !== M.car && !k.ot && k.state === 'drive' && !k.spec.bike && k.s > c.s - 1 && k.s - c.s < (k.spec.l + c.spec.l) / 2 + 3 && (!q || k.s < q.s)) q = k; if (!q || M.more > 2) return end('by'); M.car = q; M.dyn = null; M.t = 0; M.more = (M.more || 0) + 1; return wish;
    } M.past = ds < 0;
    const need = o.lat + (o.spec.w + c.spec.w) / 2 + 0.4, who = this._comes(c, dynamic, 120, path, need), rest = (ds + half + 2.5) / Math.max(c.v - o.v, 1), ton = who.d / (who.v + c.v + 0.1), close = path.length - c.s < 6 + c.v * 0.6;
    const no = M.past ? '' : ton < rest * 0.95 + 0.5 ? 'back: somebody comes' : close ? 'back: the junction' : c.pullAt || c.jamHold || c.yieldT > 0 ? 'back: held' : M.t > M.time * 2 + 4 ? 'back: takes too long' : M.t > 4 && o.v > wish - 0.2 ? 'back: it went faster' : ''; if (no) { this._no(no); return end('back'); }
    c.passT = 0.4; c.passLat = Math.min(room, need + 0.15); c.ind = -1; return Math.max(wish, M.past || ton < rest + 1.5 ? o.v + 5 : 0);
  }
  /** Is this one (the traffic's car or a dynamic vehicle) no longer in c's way, c being out to pass it? gap0: to it; -1: still behind it, coming up */
  clear(c, lat, w) { return (c.lat || 0) - lat > (w + c.spec.w) / 2 + 0.1; }
}
