// How the people in the street behave with each other and with you.
// Two who know each other stop and talk, in turns, or greet in passing; at a tea stall or round an accident they talk
// one at a time while the rest listen; people walking make way for each other and for you; whoever waits alone looks at
// their phone or up the road for the bus. They look at you when you come close, answer when you talk to them, turn at a
// horn or a crash, put their hands up at a gun, and go to someone who has been knocked down.
// Works on the pedestrians near the camera (NEAR m); each one's part of it is on the pedestrian: `hold` (stands still),
// `face` (which way to stand), `wx, wz` (a step aside from their way), `talking`, `eyes`, `ring` (who they talk with).
import { Talk, fullName } from './StreetTalk.js';
import { bus } from '../core/EventBus.js';
import { Brain, band, old } from '../ai/Brain.js';
const hyp = (a, b) => Math.sqrt(a * a + b * b);
const NEAR = 45;
const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const said = (s, p) => (1.3 + s.length * 0.058) * (1 + 0.22 * old(p?.who?.age ?? 40));   // seconds to say it (the old take their time)
const HEAD = { nod: 1.3, shake: 1.5, laugh: 1.6 };   // done with the head, whatever the hands are at

export class Manners {
  constructor(peds) {
    this.P = peds; this.R = peds.R; this.rings = []; this.near = []; this.mishaps = [];
    this.talk = new Talk(this.R, !peds.layout.pedSegment);
    this.you = null;           // the player: { x, y, z, yaw, onFoot, v, armed, aim, heat, hour, night, place, indoor } (Game, every frame)
    this.onSay = null;         // (who, { text, small }, how loud 0..2): what's heard
    this.takes = null;         // (who, { text, small }) -> seconds they take to say it, where it's known
    this.hornT = 0; this.horns = 0; this.t = 0; this.hiT = 0; this.warnT = 0;
    bus.on('ped:hit', (e) => this._crash(e.x, e.z, 22, true));
    bus.on('ped:struck', (e) => { if (e.ped) this.free(e.ped); });
    bus.on('ped:ko', (e) => { if (e.ped) this.free(e.ped); });
    bus.on('traffic:hit', (e) => { if (e.impact > 5) this._crash(e.x, e.z, Math.min(40, 14 + e.impact)); });
    bus.on('traffic:honk', (e) => this._heard(e.x, e.z, 14, 0.35));
  }

  // free to do as they like (not running, fighting, down, crossing the road, going somewhere)
  _calm(p) { return !p.down && !p.flee && !p.fight && !p.crossing && !p.board && !p.walkTo && !(p.dodge > 0) && !(p.stagger > 0); }
  free(p) {
    if (p.ring) { const r = p.ring; r.m.splice(r.m.indexOf(p), 1); p.ring = null; }
    p.hold = false; p.face = undefined; p.talking = undefined; p.wx = p.wz = 0; p.slow = 1; p.eyes = null; p.chat = null;
    if (p.human) { if (p.human.shot && p.human.shot === p.human.acts?.talk) p.human.clearAction(0.25); p.human.gesture(null); }
  }
  look(p, x, y, z, t, pri = 1) { if (p.eyes && p.eyes.pri > pri && p.eyes.t > 0) return; p.eyes = { x, y, z, t, pri }; }
  _headY(p) { return this.P._py(p) + (p.who?.height || 1.7) * 0.93; }
  // what goes with a line: a nod, a wave, a finger at the thing they mean
  _with(p, hands, t) {
    if (!hands || !p.human) return;
    if (HEAD[hands]) { p.human.nod?.(hands, HEAD[hands]); return; }
    if (hands === 'phone' || hands === 'call') { if (p.stand?.kind !== 'tea' && !p.stand?.pray && !p.stand?.play) this._gest(p, hands, Math.max(2.2, t)); return; }
    if (hands === 'point') { const a = (p.face ?? p.yaw) + (this.R() < 0.5 ? 0.5 : -0.5), y = this._headY(p) - 0.4; this._gest(p, 'point', Math.min(2.2, t), [p.x + Math.sin(a) * 20, y, p.z + Math.cos(a) * 20]); return; }
    this._gest(p, hands, Math.min(2, t));
  }
  _gest(p, name, t, at) { if (p.human && !(p.umb && this.P.rain > 0.2)) p.human.gesture(name, t, at); }
  // (text: words, or { text, small: the English of it })
  _say(p, text, how = 1) {
    const y = this.you; if (!y || !this.onSay) return; const L = typeof text === 'string' ? { text } : text;
    const d = hyp(p.x - y.x, p.z - y.z), far = how >= 1 ? 14 : 5.5;
    if (d < far) this.onSay(p, L, how);
  }
  // room to stand there: off the carriageway, clear of walls
  _room(x, z, r = 0.28) {
    const P = this.P, L = P.layout;
    if (L.onCarriageway?.(x, z, 0.15)) return false;
    if (!P.collision) return true;
    for (const c of P.collision.query(x - r, z - r, x + r, z + r, this._cq || (this._cq = []))) {
      if ((c.h ?? 99) < 0.3 || c.off) continue;
      const dx = x - c.cx, dz = z - c.cz;
      if (Math.abs(dx * c.cos - dz * c.sin) < c.hx + r && Math.abs(dx * c.sin + dz * c.cos) < c.hz + r) return false;
    }
    return true;
  }

  // ---------------------------------------------------------------------------------- every frame, before they move
  update(dt) {
    if (!(dt > 0)) return;
    this.t += dt; const P = this.P, N = this.near; N.length = 0;
    for (const p of P.peds) {
      if (p.d < NEAR && !p.down && (p.x !== 0 || p.z !== 0)) N.push(p);
      else if (p.ring || p.hold || p.chat || p.eyes) this.free(p);
    }
    for (const p of N) {
      if (!this._calm(p)) { if (p.ring || p.hold || p.chat) this.free(p); }
      if (p.eyes && (p.eyes.t -= dt) <= 0) p.eyes = null;
      if (p.metT > 0) p.metT -= dt;
      if (p.stopT > 0 && (p.stopT -= dt) <= 0) { p.hold = !!(p.ring || p.chat); p.face = undefined; }
    }
    this.talk.write(dt); this._gather(dt);
    for (let i = this.rings.length - 1; i >= 0; i--) if (!this._ring(this.rings[i], dt)) { const r = this.rings[i]; for (const p of [...r.m]) this.free(p); this.rings.splice(i, 1); }
    this._pass(dt);
    this._clear(dt);
    this._alone(dt);
    this._you(dt); this._giving(dt);
    this._help(dt);
    // where everyone's eyes are, in the end
    for (const p of N) if (p.human) { const e = p.eyes; if (e) p.human.lookAt(e.x, e.y, e.z); else p.human.lookAt(null); }
  }

  // Nobody in anybody else, nor in a wall: whoever is nearer than two people can be steps aside, each half of it, no faster than one does; whoever's path cuts
  // a house's corner or a gatepost goes round it. (Those on their way over the road, up to a door, running or fighting keep their line: the other makes room)
  _clear(dt) {
    const N = this.near, P = this.P, free = (p) => !p.stand?.sit && !p.flee && !p.fight && !p.board && !p.crossing && !p.walkTo && !p.ledBy && p.fy === undefined, most = 0.9 * dt;
    for (let i = 0; i < N.length; i++) {
      const p = N[i]; if (p.d > 48 || p.fy !== undefined) continue; const a = free(p);
      for (let j = i + 1; j < N.length; j++) {
        const q = N[j]; if (q.fy !== undefined || p.mate === q || q.mate === p || Math.abs(q.x - p.x) > 0.42 || Math.abs(q.z - p.z) > 0.42) continue; const b = free(q); if (!a && !b) continue;
        let dx = q.x - p.x, dz = q.z - p.z, d = hyp(dx, dz), over = 0.42 - d; if (over <= 0 || (p.stand?.sit && q.stand?.sit)) continue;
        if (d < 0.03) { dx = Math.cos(p.yaw || 0); dz = -Math.sin(p.yaw || 0); d = 1; }   // (in the very same place: one to the left, one to the right)
        const k = Math.min(most, over * (a && b ? 0.5 : 1)) / d; dx *= k; dz *= k;
        if (a && this._room(p.x - dx * 4, p.z - dz * 4, 0.2)) { p.ox = (p.ox || 0) - dx; p.oz = (p.oz || 0) - dz; }
        if (b && this._room(q.x + dx * 4, q.z + dz * 4, 0.2)) { q.ox = (q.ox || 0) + dx; q.oz = (q.oz || 0) + dz; }
      }
      // (a third of them each time)
      if (!a || !P.collision || (i + (this._ck | 0)) % 3 || p.stand) continue; const cq = this._cq || (this._cq = []), y = P._py(p);
      for (const c of P.collision.query(p.x - 0.3, p.z - 0.3, p.x + 0.3, p.z + 0.3, cq)) {
        if (c.off || c.broken || c.kind === 'none' || (c.h ?? 99) < y + 0.5 || (c.y0 ?? -1e9) > y + 1.6) continue;
        const dx = p.x - c.cx, dz = p.z - c.cz, lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos, ex = c.hx + 0.2 - Math.abs(lx), ez = c.hz + 0.2 - Math.abs(lz); if (ex <= 0 || ez <= 0) continue;
        const m = Math.min(ex, ez, 1.4 * dt * 3), ux = ex < ez ? Math.sign(lx) || 1 : 0, uz = ex < ez ? 0 : Math.sign(lz) || 1; p.ox = (p.ox || 0) + (ux * c.cos + uz * c.sin) * m; p.oz = (p.oz || 0) + (-ux * c.sin + uz * c.cos) * m;
      }
    }
    this._ck = ((this._ck | 0) + 1) % 3;
  }

  // ---------------------------------------------------------------------------------- talking in a ring
  // the stalls' and onlookers' groups become rings as you come near
  _gather() {
    const P = this.P;
    if (P.groups) for (const g of P.groups.values()) {
      if (g.ring && this.rings.includes(g.ring)) continue;
      const m = g.members.filter((p) => this.near.includes(p) && p.stand?.talk && !p.ring && this._calm(p));
      if (m.length > 1) g.ring = this._new(m, m.some((p) => p.stand.kind === 'tea') ? 'tea' : m[0].stand.kind, g.x, g.z);
    }
    const W = this.near.filter((p) => p.stand?.kind === 'watch' && !p.ring && this._calm(p));
    // two out together talk as they go
    for (const p of this.near) { const q = p.mate; if (q && !p.ring && !q.ring && p.human && q.human && !p.stand && !q.stand && !p.chat && !q.chat && !p.kerb && this._calm(p) && this._calm(q) && this.near.includes(q) && hyp(p.x - q.x, p.z - q.z) < 2.2) this._new([p, q], 'walk'); }
    if (W.length > 1) { const m = W.filter((q) => hyp(q.x - W[0].x, q.z - W[0].z) < 9); if (m.length > 1) this._new(m, 'watch'); }
  }
  _new(m, kind, x, z) {
    const r = { m: [...m], kind, gap: 0.5 + this.R() * 4, lines: null, i: 0, left: 0, who: null, rounds: 0 };
    for (const p of m) { p.ring = r; p.talking = false; if (kind === 'tea' && p.stand?.kind === 'tea') this._gest(p, 'tea', Infinity); }
    void x; void z; this.rings.push(r); return r;
  }
  _ring(r, dt) {
    if (r.m.length < 2) return false;
    if (r.until !== undefined && (r.until -= dt) <= 0 && !r.lines) { this._part(r); return false; }
    if (r.kind === 'meet' && (r.rounds > 0 && !r.lines && r.gap < 0.2)) { this._part(r); return false; }
    // two met in the street: they come up to each other, face to face
    if (r.kind === 'meet') for (const p of r.m) { const q = r.m[0] === p ? r.m[1] : r.m[0]; p.hold = true; p.face = Math.atan2(q.x - p.x, q.z - p.z); }
    if (r.kind === 'tea') for (const p of r.m) if (p.human && !p.human.gest && p.stand?.kind === 'tea') this._gest(p, 'tea', Infinity);
    if (!r.lines) {
      // who says the first part and who the second (the more talkative begin); what about, they've thought of beforehand
      if (!r.w && !r.told && r.gap < 3) {
        const L = [...r.m].sort((a, b) => b.who.chatty + this.R() * 0.8 - a.who.chatty - this.R() * 0.8); r.a = L[0]; r.b = L[1];
        r.w = this.talk.begin(r.a, r.b, r.kind, this._scene(r.a)); r.told = true;
      }
      if ((r.gap -= dt) > 0) return true;
      if (r.w && !r.w.done && !r.w.bad && r.gap > -4) return true;
      if (!r.m.includes(r.a) || !r.m.includes(r.b)) { r.w = null; r.told = false; r.gap = 1; return true; }
      r.lines = (r.w && this.talk.taken(r.w, this._scene(r.a))) || (this.talk.ml && this.P.life?.on && ['meet', 'walk'].includes(r.kind) ? this.P.life.chat(r.a, r.b, () => this.R())?.map((p) => this.talk._ml(p)) : null) || this.talk.lines(r.kind, this.P.rain); r.w = null; r.told = false; r.i = 0; r.left = 0; r.who = null;
    }
    if ((r.left -= dt) > 0) { this._listen(r); return true; }
    if (r.who) { r.who.talking = false; r.who = null; r.left = 0.25 + this.R() * 0.6; r.i++; if (r.i >= r.lines.length) { r.lines = null; r.rounds++; r.gap = r.kind === 'meet' ? 0.6 : r.kind === 'walk' ? 3 + this.R() * 9 : 4 + this.R() * 12; } return true; }
    const p = r.i % 2 ? r.b : r.a;
    if (!r.m.includes(p)) { r.lines = null; r.gap = 3; return true; }
    const l = r.lines[r.i]; r.who = p; r.left = this.takes?.(p, l) ?? said(l.small || l.text, p); p.talking = true;
    this._say(p, l, 0.5); this._with(p, l.hands, r.left);
    // (whoever hears something funny laughs)
    if (/!$/.test(l.text) && this.R() < 0.18) { const o = p === r.a ? r.b : r.a; o.human?.nod?.('laugh', HEAD.laugh); }
    this._listen(r);
    return true;
  }
  // eyes on whoever speaks; the one speaking looks at the one who answers
  _listen(r) {
    const s = r.who; if (!s) return;
    const o = s === r.a ? r.b : r.a;
    for (const p of r.m) { const q = p === s ? o : s; if (q && q !== p) this.look(p, q.x, this._headY(q), q.z, 0.8, 1); }
  }
  _part(r) {
    const [a, b] = r.m;
    for (const p of [...r.m]) { const q = p === a ? b : a; this.free(p); p.metT = 60 + this.R() * 60; if (q) this.look(p, q.x, this._headY(q), q.z, 1.2, 2); this._gest(p, 'wave', 1.3); }
    r.m.length = 0;
  }

  // ---------------------------------------------------------------------------------- passing each other
  _pass(dt) {
    const N = this.near, you = this.you?.onFoot ? this.you : null;
    for (const p of N) {
      if (p.net) { p.slow = 1; p.wx = p.wz = 0; continue; }   // (the model sees to it: ai/Walk.js)
      if (p.stand || p.ring || p.chat || p.hold || p.kerb || p.fy !== undefined || !this._calm(p)) { p.slow = 1; if (!p.ring) { p.wx = p.wz = 0; } continue; }
      if ((p.giveT = (p.giveT || 0) - dt) > 0) continue;
      p.giveT = 0.18;
      const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
      let gap = 0, side = 0, wait = null; p.slow = 1;
      const meet = (x, z, r, still, q) => {
        const dx = x - p.x, dz = z - p.z, f = dx * fx + dz * fz, l = dx * fz - dz * fx;
        // (their own way, not where they've stepped to: else they stepped back into each other half way past)
        const l0 = l + (p.ox || 0) * fz - (p.oz || 0) * fx;
        // going the same way: whoever is behind keeps behind, or goes round if they're a good deal faster
        if (q && !still && fx * Math.sin(q.yaw) + fz * Math.cos(q.yaw) > 0.5) {
          if (f < (p.over === q ? -0.8 : 0) || f > 1.7 || Math.abs(l0) > 0.62) { if (p.over === q) p.over = null; return; }
          if (p.over !== q && p.speed < q.speed + 0.18) { if (f < 1.3) p.slow = Math.min(p.slow, 0.55 + f * 0.33); return; }
          p.over = q; const w = 0.68 - Math.abs(l0); if (w > gap) { gap = w; side = Math.abs(l0) > 0.1 ? -Math.sign(l0) : 1; wait = q; }
          return;
        }
        if (f < -0.35 || f > r || Math.abs(l0) > 0.75) return;
        const w = (still ? 0.8 : 0.42) - Math.max(0, Math.abs(l0) * (still ? 1 : 0.5));
        if (w > gap) { gap = w; side = still && Math.abs(l0) > 0.12 ? -Math.sign(l0) : 1; wait = q; }
      };
      for (const q of N) if (q !== p && !(q.fy !== undefined)) meet(q.x, q.z, (q.hold || q.stand || q.wait > 0) ? 2.2 : 2.8, !!(q.hold || q.stand || q.wait > 0), q);
      if (you) meet(you.x, you.z, 2.4, you.v < 0.6, null);
      if (gap <= 0) { p.wx = p.wz = 0; continue; }
      // to their left (as one drives here), or the other way if there's a wall or the road
      const bx = p.x - (p.ox || 0), bz = p.z - (p.oz || 0);
      let ok = false;
      for (const s of [side, -side]) { const wx = fz * s * gap, wz = -fx * s * gap; if (this._room(bx + wx, bz + wz, 0.22)) { p.wx = wx; p.wz = wz; ok = true; break; } }
      if (!ok) {
        // no way round: wait for them to go by; if it's you standing there, say so, and in the end turn back
        p.wx = p.wz = 0;
        if (!wait && you && you.v < 0.6 && hyp(you.x - p.x, you.z - p.z) < 1.4) {
          p.hold = true; p.stopT = 2.5; this.look(p, you.x, you.y + 1.6, you.z, 2.5, 2);
          if ((p.askT || 0) < this.t) { p.askT = this.t + 12; this._say(p, this.talk.call('pardon', p)); } else p.dir *= -1;
        }
      }
    }
    // acquaintances: they stop for a word, or greet and walk on
    for (let i = 0; i < N.length; i++) for (let j = i + 1; j < N.length; j++) {
      const p = N[i], q = N[j];
      if (p.metT > 0 || q.metT > 0 || p.stand || q.stand || p.hold || q.hold || p.kerb || q.kerb || p.hurryK || q.hurryK || p.mate === q || p.umb && this.P.rain > 0.2) continue;
      const dx = q.x - p.x, dz = q.z - p.z, d = hyp(dx, dz);
      if (d > 3.4 || d < 0.7 || !this._calm(p) || !this._calm(q) || p.fy !== undefined || q.fy !== undefined || !(p.human && q.human)) continue;
      // (both see each other: not one coming up from behind)
      if (dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw) < 0.3 || dx * Math.sin(q.yaw) + dz * Math.cos(q.yaw) > -0.3) continue;
      p.metT = 25 + this.R() * 40; q.metT = 25 + this.R() * 40;
      const k = this.R(), warm = (p.who.chatty + q.who.chatty) / 2;
      if ((k < 0.1 + warm * 0.35 || p.keen > 0 || q.keen > 0) && !p.mate && !q.mate && !p.ring && !q.ring && this._stop(p, q, dx / d, dz / d)) continue;
      if (k < 0.75) {
        this.look(p, q.x, this._headY(q), q.z, 1.6, 1); this.look(q, p.x, this._headY(p), p.z, 1.6, 1);
        if (warm > 0.35) { const g = !this.talk.west && Math.max(p.who.age, q.who.age) > 55 ? 'namaste' : 'wave'; this._gest(p, g, 1.3); if (this.R() < 0.8) this._gest(q, g, 1.5); }
      }
    }
  }
  // the two stop, a metre apart, where there's room for it
  _stop(p, q, ux, uz) {
    const mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2;
    for (const s of [0, 0.35, -0.35, 0.8, -0.8]) {
      const cx = mx + uz * s, cz = mz - ux * s, ax = cx - ux * 0.52, az = cz - uz * 0.52, bx = cx + ux * 0.52, bz = cz + uz * 0.52;
      if (!this._room(ax, az) || !this._room(bx, bz) || this.near.some((o) => o !== p && o !== q && (hyp(o.x - ax, o.z - az) < 0.6 || hyp(o.x - bx, o.z - bz) < 0.6))) continue;
      p.wx = ax - (p.x - (p.ox || 0)); p.wz = az - (p.z - (p.oz || 0)); q.wx = bx - (q.x - (q.ox || 0)); q.wz = bz - (q.z - (q.oz || 0));
      p.wait = q.wait = 0;
      const r = this._new([p, q], 'meet'); r.gap = 1.1; r.until = 40;
      this._gest(p, 'wave', 1.2); this._gest(q, 'wave', 1.4);
      return true;
    }
    return false;
  }

  // ---------------------------------------------------------------------------------- waiting alone
  _alone(dt) {
    for (const p of this.near) {
      if (p.ring || p.chat || !p.human || p.fy !== undefined || !this._calm(p) || (p.umb && this.P.rain > 0.2)) continue;
      const waits = p.stand && !p.stand.talk && p.stand.kind !== 'help' && p.stand.kind !== 'watch';
      if (!waits && !(p.wait > 1.5 && !p.stand)) { if (p.idleK) { p.idleK = null; this._gest(p, null); } continue; }
      if (p.idleK && (p.idleT -= dt) > 0) { if (p.idleK === 'road') this.look(p, p.lx, p.ly, p.lz, 0.3, 0); continue; }
      const k = this.R();
      if (p.idleK) this._gest(p, null);
      // (the young at their phone, the old at the road)
      const ph = { y: 0.68, a: 0.5, m: 0.28, o: 0.07 }[band(p.who.age)];
      if (!p.stand) { p.idleK = k < ph ? 'phone' : 'about'; p.idleT = p.wait; } else { p.idleK = k < ph ? 'phone' : k < ph + (1 - ph) * 0.6 ? 'road' : k < ph + (1 - ph) * 0.72 ? 'call' : 'about'; p.idleT = p.idleK === 'road' ? 2.5 + this.R() * 4 : 7 + this.R() * 14; }
      if ((p.idleK === 'phone' || p.idleK === 'call') && !p.stand?.pray && !p.stand?.play) this._gest(p, p.idleK, p.idleT + 0.3);
      else { const a = p.yaw + (this.R() < 0.5 ? 1 : -1) * (0.7 + this.R() * 0.5); p.lx = p.x + Math.sin(a) * 25; p.lz = p.z + Math.cos(a) * 25; p.ly = this._headY(p) - 0.8; }
    }
  }

  // ---------------------------------------------------------------------------------- you
  _you(dt) {
    const you = this.you; if (!you) return;
    this.hornT -= dt; if (this.hornT <= 0) this.horns = 0; this.hiT -= dt; this.warnT -= dt;
    const hy = you.y + 1.6;
    for (const p of this.near) {
      if (p.chat) { this._chatting(p, dt); continue; }
      if (!you.onFoot) continue;
      const dx = you.x - p.x, dz = you.z - p.z, d = hyp(dx, dz); if (d > 14 || !this._calm(p) || (p.fy !== undefined) !== !!you.indoor) continue;
      const f = (dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw)) / (d || 1);
      // a gun pointed at them: hands up, then away when they can; a gun in the hand: they keep off
      if (you.armed) {
        const at = (-dx * Math.sin(you.yaw) - dz * Math.cos(you.yaw)) / (d || 1);
        if (you.aim > 0.5 && at > 0.965) {
          if (!p.scared) { p.scared = 1.6 + this.R() * 1.8; this.free(p); this._gest(p, 'handsup', 6); if (this.warnT <= 0) { this.warnT = 3; this._say(p, this.talk.call('gun', p)); } }
          p.hold = true; p.face = Math.atan2(dx, dz); p.stopT = 0.4; this.look(p, you.x, hy, you.z, 0.5, 5);
          if ((p.scared -= dt) <= 0.05 && p.fy === undefined) { this.free(p); p.scared = 0; p.stand = null; this.P._flee(p, you.x, you.z, 4.6, 8); }
          continue;
        }
        if (d < 9 && f > 0.1 && p.fy === undefined && this.R() < dt * (1.2 - (p.brave ?? 0.4))) { this.free(p); p.stand = null; this.P._flee(p, you.x, you.z, 4.2, 7); continue; }
      }
      // you walk into them
      if (d < 0.52 && you.v > 0.5) this._bump(p, you, dx / (d || 1), dz / (d || 1));
      // the shopkeeper, the people of the house: they greet whoever comes in
      if (p.stand?.kind === 'indoor') { if (d < 7) this.look(p, you.x, hy, you.z, 0.5, 1); if (!p.greeted && d < 6 && !you.armed) { p.greeted = true; this._gest(p, this.talk.west ? 'wave' : 'namaste', 1.8); this._say(p, this.talk.greet(p, this._scene(p))); p.said = 1; p.saidT = 25; } continue; }
      if (p.saidT > 0) p.saidT -= dt; else if (p.said) { p.said = 0; p.wr = p.ans = null; }
      // someone coming towards them: a look, from the friendly ones a greeting
      if (d < 4.2 && f > 0.35 && !p.seen) {
        p.seen = true;
        if (p.who.chatty > 0.25 || d < 2) this.look(p, you.x, hy, you.z, 1 + this.R() * 1.6, 1);
        if (p.who.chatty > 0.7 && this.hiT <= 0 && !you.armed && !you.heat && !p.ring) { this.hiT = 22 + this.R() * 25; this._gest(p, !this.talk.west && p.who.age > 40 ? 'namaste' : 'wave', 1.4); this._say(p, this.talk.call('hi', p)); }
      } else if (d > 9) p.seen = false;
    }
  }
  _bump(p, you, ux, uz) {
    if ((p.bumpT || 0) > this.t) return;
    p.bumpT = this.t + 1.2; p.bumped = (p.bumped || 0) + 1;
    if (!(p.stand && !p.stand.sit && (p.give || this._aside(p, ux, uz)))) { p.ox = (p.ox || 0) - ux * 0.25; p.oz = (p.oz || 0) - uz * 0.25; }
    this.look(p, you.x, you.y + 1.6, you.z, 2.5, 3);
    if (you.v > 3 && p.human && !p.human.shot) p.human.play('hit', { rate: 1.1, fade: 0.08 });
    // (pushed about again and again: someone with a temper has enough)
    if (p.bumped > 3 && p.who.temper > 0.6 && this.R() < (p.brave ?? 0.4) && p.fy === undefined) { this.free(p); p.stand = null; p.angry = true; this.P.startFight(p); this._say(p, this.talk.call('fight', p)); return; }
    if (p.bumped > 1 || you.v > 2.5) { this._say(p, this.talk.call('bump', p)); if (p.who.temper > 0.45) this._gest(p, 'annoyed', 1.4); }
  }

  // whoever stands there (a customer at the counter, somebody in the doorway) steps out of your way, and back again when you've gone. (They stood like posts: with one of them in a shop's door there was no way out)
  _aside(p, ux, uz) {
    const you = this.you, C = p.fy !== undefined ? this.P.indoorColliders : null, room = (x, z) => { if (!C) return this._room(x, z, 0.2); for (const c of C) { if (c.off || (c.h ?? 99) < (p.fy || 0) + 0.3) continue; const dx = x - c.cx, dz = z - c.cz; if (Math.abs(dx * c.cos - dz * c.sin) < c.hx + 0.2 && Math.abs(dx * c.sin + dz * c.cos) < c.hz + 0.2) return false; } return true; };
    const s0 = Math.sin(you.yaw) * uz - Math.cos(you.yaw) * ux > 0 ? 1 : -1; for (const [s, b] of [[s0, 0], [-s0, 0], [s0, 0.35], [-s0, 0.35], [0, 0.6]]) { const x = p.x + uz * s * 0.55 + (b ? -ux * b : 0), z = p.z - ux * s * 0.55 + (b ? -uz * b : 0); if (!room(x, z) || this.P.peds.some((q) => q !== p && Math.abs(q.x - x) < 0.4 && Math.abs(q.z - z) < 0.4)) continue; p.give = { x0: p.ox || 0, z0: p.oz || 0, x: x - p.stand.x, z: z - p.stand.z, t: 0, st: p.stand }; return true; } return false;
  }
  _giving(dt) {
    const you = this.you; for (const p of this.near) { const G = p.give; if (!G) continue; if (p.stand !== G.st || p.board || p.walkTo) { p.give = null; continue; } G.t += dt; const back = G.t > 2.5 && (!you || hyp(G.st.x + G.x0 - you.x, G.st.z + G.z0 - you.z) > 1.1), X = back ? G.x0 : G.x, Z = back ? G.z0 : G.z, ax = X - (p.ox || 0), az = Z - (p.oz || 0), d = hyp(ax, az), m = Math.min(d, (back ? 0.8 : 2.2) * dt); if (d > 0.01) { p.ox = (p.ox || 0) + ax / d * m; p.oz = (p.oz || 0) + az / d * m; } else if (back) p.give = null; }
  }

  // someone you could talk to: in front of you, near, with time for it
  someone() {
    const you = this.you; if (!you?.onFoot || you.armed) return null;
    let best = null, bs = 9;
    for (const p of this.near) {
      const dx = p.x - you.x, dz = p.z - you.z, d = hyp(dx, dz);
      if (d > (p.fy !== undefined ? 3 : 2.3) || !this._calm(p) || (p.fy !== undefined) !== !!you.indoor || p.stand?.kind === 'help' || p.scared > 0) continue;
      const f = (dx * Math.sin(you.yaw) + dz * Math.cos(you.yaw)) / (d || 1); if (f < 0.45) continue;
      const s = d - f; if (s < bs) { bs = s; best = p; }
    }
    if (best && !best.chat) this.talk.answer(best, this._nth(best), this._scene(best));   // (thinking of what they'll say)
    return best;
  }
  // which of the questions comes next, and how it's put on the screen
  _nth(p) { return Math.min(this.talk.asks.length - 1, p.said || 0); }
  asks(p) { return this.talk.asks[this._nth(p)]; }
  _scene(p) { const y = this.you || { hour: 12, night: 0 }; return { hour: y.hour, rain: this.P.rain, night: y.night, heat: y.heat, place: y.place, kind: p.stand?.kind === 'indoor' ? y.indoor : p.stand?.kind, trade: p.stand?.trade }; }
  // you stop and talk with them (ui/TalkPanel.js): they turn to you, and stay as long as the two of you are at it
  meet(p, panel) {
    if (p.who.child && p.mate && !p.mate.who.child) p = p.mate;   // (whoever has the child by the hand answers)
    const you = this.you; if (!p.chat && p.ring?.kind === 'meet') this._part(p.ring); else if (p.ring && p.ring.who === p) { p.ring.who = null; p.ring.lines = null; p.ring.gap = 6; }
    p.chat = { t: 6, say: 0, end: false }; p.hold = true; p.wait = 0; p.saidT = 40; this.look(p, you.x, you.y + 1.6, you.z, 1, 4);
    panel.open(null, { ped: p, on: {
      line: (who, r) => { if (who !== 'them' || !p.chat) return; p.chat.say = r.secs || said(r.en, p); if (r.gesture !== 'none') this._with(p, r.gesture, p.chat.say); },
      // (one of you has gone, or it's no longer the time for it)
      tick: () => { if (!p.chat || p.down || p.scared || p.angry || !this.P.peds.includes(p)) panel.close(); else p.chat.t = 6; },
      close: (T) => { if (!p.chat) return; p.said = Math.max(p.said || 0, 1); p.saidT = 60; p.chat.t = 0.3; if (T.rude > 1 && p.who.temper > 0.6 && (p.brave ?? 0.4) > 0.5 && p.fy === undefined) { this.free(p); p.stand = null; p.angry = true; this.P.startFight(p); } else this._gest(p, 'wave', 1.2); },
    } });
  }
  // you speak to them: they stop, turn to you and answer (each time something else, in the end goodbye)
  speak(p) {
    const you = this.you, end = this.talk.asks.length - 1, n = this._nth(p), A = this.talk.answer(p, n, this._scene(p), true), text = A?.text ?? this.talk.toYou(p, n === end ? 3 : Math.min(n, 2), this._scene(p)); p.ans = null;
    if (!p.chat && p.ring?.kind === 'meet') this._part(p.ring); else if (p.ring && p.ring.who === p) { p.ring.who = null; p.ring.lines = null; p.ring.gap = 6; }
    const rude = p.who.temper < 0.16;
    if (n === 0 && !rude) this._gest(p, !this.talk.west && (p.who.age > 40 || p.stand?.kind === 'indoor') ? 'namaste' : 'wave', 1.4); else if (A?.hands) this._with(p, A.hands, said(text, p)); else if (n === end) this._gest(p, 'wave', 1.4);
    p.chat = { t: said(text, p) + (n < end ? 5 : 0.4), say: said(text, p), end: n >= end || (rude && n >= 2) };
    p.hold = true; p.wait = 0; p.said = n + 1; p.saidT = n >= end ? 90 : 40; if (n >= end) p.who.met = true;
    this.look(p, you.x, you.y + 1.6, you.z, 1, 4);
    this._say(p, text, 2);
    return text;
  }
  _chatting(p, dt) {
    const you = this.you, C = p.chat, dx = you.x - p.x, dz = you.z - p.z, d = hyp(dx, dz);
    C.t -= dt; C.say -= dt;
    p.talking = C.say > 0; p.face = Math.atan2(dx, dz); p.hold = true;
    this.look(p, you.x, you.y + 1.6, you.z, 0.5, 4);
    if (C.t <= 0 || d > 4.5 || !you.onFoot || (C.end && C.say <= 0)) { const r = p.ring; p.chat = null; p.talking = r ? false : undefined; p.hold = false; p.face = undefined; }
  }

  // ---------------------------------------------------------------------------------- noise and trouble
  // your horn: heads turn; whoever's in the way ahead steps aside; leaned on, it annoys
  horn(x, z, yaw) {
    this.horns++; this.hornT = 6;
    this._heard(x, z, 28, 0.9);
    const fx = Math.sin(yaw), fz = Math.cos(yaw); let told = false;
    for (const p of this.near) {
      if (p.fy !== undefined || p.down || p.flee || p.fight) continue;
      const dx = p.x - x, dz = p.z - z, f = dx * fx + dz * fz, l = dx * fz - dz * fx;
      if (f > 0 && f < 16 && Math.abs(l) < 1.7 && !p.keeps) {
        // (out of its way to the side they're on, or the other - but only off the road, and not into a wall: hooted at
        // again and again, those waiting at a stop went a step at a time out into the carriageway)
        const a = Math.sign(l) || 1, s = [a, -a].find((k) => this._room(p.x + fz * k * 1.2, p.z - fx * k * 1.2) && this._room(p.x + fz * k * 0.6, p.z - fx * k * 0.6)); if (!s) continue;
        if (p.stand) { p.stand.x += fz * s * 1.2; p.stand.z -= fx * s * 1.2; p.ox = (p.ox || 0) - fz * s * 1.2; p.oz = (p.oz || 0) + fx * s * 1.2; } else if (!p.crossing && !(p.dodge > 0)) { p.dodge = 0.7; p.dx = fz * s * 2.2; p.dz = -fx * s * 2.2; }
      }
      if (this.horns >= 4 && hyp(dx, dz) < 14 && p.who.temper > 0.5 && this.R() < 0.5) { this._gest(p, 'annoyed', 1.8); if (!told && this.warnT <= 0) { told = true; this.warnT = 8; this._say(p, this.talk.call('horn', p)); } }
    }
  }
  _heard(x, z, r, k) { for (const p of this.near) { const d = hyp(p.x - x, p.z - z); if (d < r && p.fy === undefined && this.R() < k) this.look(p, x, this.P._py(p) + 1.1, z, 1.2 + this.R() * 1.6, 2); } }
  // a car goes by them too close, too fast
  close(p) {
    if ((p.nearT || 0) > this.t) return; p.nearT = this.t + 6;
    const y = this.you; if (!y) return;
    this.look(p, y.x, y.y + 1, y.z, 2.5, 3);
    if (this.warnT <= 0 && this.R() < 0.7) { this.warnT = 6; this._say(p, this.talk.call('near', p)); this._gest(p, p.who.temper > 0.4 ? 'annoyed' : 'shock', 1.8); }
  }
  // a crash: people stop and look, some with their hands to their head
  _crash(x, z, r, hurt = false) {
    for (const p of this.near) {
      const d = hyp(p.x - x, p.z - z); if (d > r || !this._calm(p) || p.fy !== undefined) continue;
      this.look(p, x, this.P._py(p) + 0.8, z, 3 + this.R() * 4, 3);
      if (!p.stand && !p.ring) { p.hold = true; p.stopT = 2.5 + this.R() * 4; p.face = Math.atan2(x - p.x, z - p.z); }
      if (this.R() < (hurt ? 0.5 : 0.22)) this._gest(p, 'shock', 1.6 + this.R() * 1.6);
    }
    if (hurt) this.mishaps.push({ x, z, t: 0, sent: false });
  }
  // someone knocked down: the two nearest with the heart for it go to them, one kneels, one calls for help
  _help(dt) {
    for (let i = this.mishaps.length - 1; i >= 0; i--) {
      const m = this.mishaps[i]; m.t += dt;
      if (!m.sent) {
        if (m.t < 2.5) continue;
        const v = this.P.peds.find((p) => p.down && (p.down.landed || p.down.rag) && p.down.rest > 0.4 && hyp(p.x - m.x, p.z - m.z) < 25 && !p.helped);
        if (!v) { if (m.t > 9) this.mishaps.splice(i, 1); continue; }
        v.helped = m.sent = true; m.v = v; m.who = [];
        const L = this.near.filter((p) => this._calm(p) && p.fy === undefined && !p.keeps && hyp(p.x - v.x, p.z - v.z) < 30).sort((a, b) => hyp(a.x - v.x, a.z - v.z) - hyp(b.x - v.x, b.z - v.z)).slice(0, 2);
        L.forEach((p, k) => {
          this.free(p);
          const a = Math.atan2(p.x - v.x, p.z - v.z) + k * 1.1, r = k ? 1.5 : 0.85, x = v.x + Math.sin(a) * r, z = v.z + Math.cos(a) * r;
          p.seg0 = p.seg; p.stand = null; p.hurry = true;
          p.walkTo = { x, z, then: { x, z, yaw: Math.atan2(v.x - x, v.z - z), talk: false, kind: 'help', kneel: !k } };
          m.who.push(p);
        });
        if (!L.length) this.mishaps.splice(i, 1);
        continue;
      }
      let there = false;
      for (const p of m.who) if (p.stand?.kind === 'help' && !p.down) {
        there = true;
        this.look(p, m.v.x, this.P._py(p) + 0.3, m.v.z, 0.5, 4);
        if (!p.stand.kneel && !p.calls) { p.calls = true; this._gest(p, 'call', 25); this._say(p, this.talk.call('help', p)); }
      }
      // (it's over: they go on their way, along the road they came by)
      if (!this.P.peds.includes(m.v) || m.t > 90 || (m.t > 25 && !there)) {
        for (const p of m.who) if (p.stand?.kind === 'help') { p.stand = null; p.calls = p.hurry = false; if (p.seg0) { p.seg = p.seg0; const q = this.P._pos(p); p.ox = p.x - q[0]; p.oz = p.z - q[1]; } p.human?.clearAction(0.4); this.free(p); }
        this.mishaps.splice(i, 1);
      }
    }
  }
}
