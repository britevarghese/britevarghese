// The traffic control room in Kannur: it watches the roads, sees where vehicles stand and don't get on, where two have crashed or one's been left in the way, and sees to it. It tells an officer over the wireless where to go and, once
// he's there, which side to let go first; sends the recovery truck for a wreck nobody has reported; has drivers who are still on their way turn off before the queue; and says when the road's open and he can go back. What it decides it decides
// from the vehicles as they really stand there, nothing's arranged. The officer: kerala/KeralaPolice.js (sendTo) and world/Pointsman.js; who takes another way: TrafficManager._chooseNext (avoid). On the phone: Traffic.
import { SCENE } from '../story/Voices.js';

const hyp = (a, b) => Math.sqrt(a * a + b * b), FAR = 280, JOIN = 48, turn = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
// how much is on the roads at each hour, 0 to 1 (as TrafficManager fills them): schools and offices at 9, shops and the way home from 16 to 19
const DAY = [0.05, 0.03, 0.03, 0.04, 0.08, 0.16, 0.32, 0.55, 0.82, 0.95, 0.74, 0.62, 0.6, 0.62, 0.6, 0.68, 0.84, 0.96, 0.92, 0.74, 0.5, 0.3, 0.17, 0.09];

export class ControlRoom {
  constructor(game) { this.game = game; this.list = []; this.t = 0; this.n = 0; this.say = []; this.wait = 0; this.past = []; this.stats = { seen: 0, sent: 0, cleared: 0, ways: 0, told: 0, secs: 0 }; }

  /** how full the roads of a town are at this hour: 0 free .. 1 (big towns fuller) */
  load(size = 1, hour = this.game.env?.hour ?? 12) { const h = Math.floor(hour) % 24, k = hour % 1, v = DAY[h] * (1 - k) + DAY[(h + 1) % 24] * k; return Math.min(1, v * (0.55 + 0.45 * size) * (1 + 0.25 * (this.game.env?.state?.rain || 0))); }
  word(l) { return l > 0.78 ? 'heavy' : l > 0.5 ? 'busy' : l > 0.2 ? 'moving' : 'quiet'; }

  update(dt) {
    const g = this.game; if (!g.world.kerala || !g.traffic?.cars) return; this.wait -= dt; if (this.wait <= 0 && this.say.length) this._speak(this.say.shift());
    for (const e of this.list) e.age += dt; if ((this.t -= dt) > 0) return; this.t = 1; this._look(); for (const e of [...this.list]) this._see(e); this._ways();
  }

  // ---- what there is to see
  _look() {
    const g = this.game, T = g.traffic, W = g.world, f = g.focusState, red = (c) => c.path?.signal && W.signalState(c.path.to, c.path.axis) !== 'green', near = (c, r = FAR) => Math.abs(c.x - f.x) < r && Math.abs(c.z - f.z) < r; for (const e of this.list) e.on = false;
    // accidents, as they're rung in
    for (const q of g.incidents?.list || []) if (q.called && q.cars.length) { const e = this._at('accident', q.x, q.z); e.inc = q; }
    // whatever stands in the lane and belongs to nobody any more
    for (const c of T.cars) if ((c.state === 'wreck' || c.state === 'knocked') && !c.aside && !c.incident && !c.spec?.bike && (c.v || 0) < 0.2 && near(c, 200)) { c.leftT = (c.leftT || 0) + 1; if (c.leftT > 9) { const e = this._at('wreck', c.x, c.z); e.car = c; } }
    // queues: three or more who can't get on
    const S = T.cars.filter((c) => c.state === 'drive' && c.v < 0.3 && (c.stuckT || 0) > 12 && !c.ckHold && !c.taken && !c.pulled && !(c.dwell > 0) && !red(c) && near(c)), left = new Set(S);
    while (left.size > 2) { let best = null, L = []; for (const c of left) { const q = [...left].filter((o) => hyp(o.x - c.x, o.z - c.z) < 35); if (q.length > L.length) { best = c; L = q; } } if (!best || L.length < 3) break; for (const c of L) left.delete(c); const x = L.reduce((s, c) => s + c.x, 0) / L.length, z = L.reduce((s, c) => s + c.z, 0) / L.length, a = this.list.find((e) => e.kind !== 'jam' && hyp(e.x - x, e.z - z) < 60), e = a || this._at('jam', x, z); e.queue = L; e.on = true; }
    for (const e of [...this.list]) { if (e.on) { e.off = 0; continue; } e.off = (e.off || 0) + 1; if (e.off > (e.kind === 'accident' ? 2 : 7)) this._over(e); }
    for (const e of this.list) { e.len = T.cars.filter((c) => c.state === 'drive' && c.v < 0.8 && !(c.dwell > 0) && hyp(c.x - e.x, c.z - e.z) < 75).length; e.worst = Math.max(e.worst || 0, e.len); }
  }
  _at(kind, x, z) { let e = this.list.find((q) => q.kind === kind && hyp(q.x - x, q.z - z) < JOIN); if (!e) { e = { id: ++this.n, kind, x, z, age: 0, place: this.game.world.districtAt?.(x, z)?.name || '', step: 0, len: 0 }; this.list.push(e); this.stats.seen++; } else if (kind === 'jam') { e.x += (x - e.x) * 0.3; e.z += (z - e.z) * 0.3; } e.on = true; return e; }

  // ---- and what's to be done
  _see(e) {
    const g = this.game, K = g.klPolice, J = K?.jam && hyp(K.jam.x - e.x, K.jam.z - e.z) < 60 ? K.jam : null, man = e.inc?.point || J?.man || null, cop = e.inc?.officer || J?.cop || null;
    if (e.kind === 'jam') {
      if (!J && !e.gone && e.age > 3 && !K?.jam && K?.sendTo?.(e)) { e.step = 1; this.stats.sent++; this._tell('cr_jam', e, 'op_go'); this._note(e, 'an officer is on the way'); }
    } else if (e.kind === 'accident') { if (!e.step) { e.step = 1; const hurt = e.inc.hurt?.length || e.inc.hurtCar; this._tell(hurt ? 'cr_hurt' : 'cr_acc', e); this._note(e, hurt ? 'ambulance, police and recovery truck sent' : 'police and recovery truck sent'); } }
    else if (!e.step && e.age > 2) { const q = g.incidents?.fromCrash(e.car); if (q) { q.player = false; q.hurtCar = null; q.callAt = 1; e.step = 1; this._tell('cr_wreck', e); this._note(e, 'recovery truck sent'); } }
    if (man && cop) {
      if (e.step < 2 && (!J || J.phase === 'direct')) { e.step = 2; e.there = e.age; this._tell(null, e, 'op_there', cop); }
      // (seen from above, which side has the longest queue: that one next. He only sees the first of each)
      if (e.step >= 2 && man.arms?.length > 1 && e.age - (e.told || 0) > 18 && !man.am) { const A = [...man.arms].sort((a, b) => this._tail(b) - this._tail(a))[0]; if (A && man.on !== A && this._tail(A) >= 4 && this._tail(A) > this._tail(man.on) + 1) { e.told = e.age; man.arm = { yaw: A.yaw, br: A.br }; man.t = 0; this.stats.told++; this._tell('cr_long', e, 'op_ok', cop); } }
      if (e.inc && !e.am && g.incidents.runs.some((r) => r.siren && r.inc === e.inc)) { e.am = true; this._tell('cr_amb', e, 'op_ok', cop); }
    }
    if (!e.way && e.len >= (e.kind === 'jam' ? 7 : 5) && e.age > 8) { e.way = true; this.stats.ways++; this._tell('cr_way', e, null, cop); this._note(e, 'drivers are sent round another way'); }
  }
  // everybody of that side who stands, far back along the road too
  _tail(A) { if (!A?.L) return 0; const a = A.L[0]; if (!a) return 0; return this.game.traffic.cars.filter((c) => c.state === 'drive' && c.v < 1 && Math.cos(turn(c.yaw - A.yaw)) > 0.6 && hyp(c.x - a.x, c.z - a.z) < 90 && (c.path === a.path || A.L.includes(c) || (a.x - c.x) * Math.sin(c.yaw) + (a.z - c.z) * Math.cos(c.yaw) > -3)).length; }
  _over(e) { this.list.splice(this.list.indexOf(e), 1); if (e.step) { this.stats.cleared++; this.stats.secs += e.age; const J = this.game.klPolice?.jam; this._tell(null, e, 'op_open', J?.cop); this._tell('cr_ok', e); } this.past.unshift({ kind: e.kind, place: e.place, x: e.x, z: e.z, secs: Math.round(e.age), worst: e.worst || 0, hour: this.game.env?.hour ?? 0, seen: !!e.step }); if (this.past.length > 8) this.past.pop(); }
  // those not yet in it turn off before it
  _ways() { this.game.traffic.avoid = this.list.filter((e) => e.way).map((e) => ({ x: e.x, z: e.z, r: 42 })); }

  // ---- over the wireless: heard from the officer's shoulder, or in a police vehicle
  _tell(key, e, back = null, who = null) { if (key) this.say.push({ key, e, who }); if (back) this.say.push({ key: back, e, who, officer: true }); if (this.say.length > 5) this.say.splice(0, this.say.length - 5); }
  _speak(q) {
    const g = this.game, S = SCENE[q.key], f = g.focusState; this.wait = 0.6; if (!S || !g.voice || g.interiors?.active || g.story?.cs || g.talk?.open_) return; const inc = q.e.inc, h = q.who || inc?.officer || (g.klPolice?.jam && hyp(g.klPolice.jam.x - q.e.x, g.klPolice.jam.z - q.e.z) < 60 ? g.klPolice.jam.cop : null), p = h?.group?.parent ? h.group.position : null, own = !g.onFoot?.active && /police|bolero_police/.test(g.player?.role || '') || g.player?.renderer?.opts?.police;
    if (!own && !(p && hyp(p.x - f.x, p.z - f.z) < 24)) return; const L = S.L[Math.floor(Math.random() * S.L.length)], parts = [[L[0], L[0], L[1]]], me = q.officer, en = g.minds?.lang === 'en', o = { id: me ? h || 'officer' : 'control', seed: me ? 7 : 31, sex: me ? 'm' : 'f', age: me ? 44 : 36, name: me ? (en ? 'Traffic police' : 'ട്രാഫിക് പോലീസ്') : en ? 'Control room' : 'കൺട്രോൾ റൂം', how: 0.9, ...(me ? {} : { fx: 'wireless' }), at: () => (p ? { x: p.x, y: p.y + 1.5, z: p.z } : { x: f.x, y: (f.y || 0) + 1, z: f.z }), ...(me && h ? { mouth: () => h } : {}) };
    g.voice.say(parts, o); this.wait = (g.voice.secs?.(parts, o) || 2.5) + 0.7;
  }
  _note(e, what) { const g = this.game, f = g.focusState, d = hyp(e.x - f.x, e.z - f.z); if (d > 190 || g.interiors?.active || g.story?.active?.script || g.races?.active) return; g.hud.message(e.kind === 'jam' ? 'Traffic control: jam' : e.kind === 'accident' ? 'Traffic control: accident' : 'Traffic control: a wreck in the road', what, 2.6); }

  blips() { return this.list.filter((e) => e.step || e.age > 8).map((e) => ({ x: e.x, z: e.z, r: 5, color: e.kind === 'jam' ? '#ff8a1e' : '#ff3d3d', label: e.kind === 'jam' ? 'Jam' : e.kind === 'accident' ? 'Accident' : 'Wreck' })); }
  /** for the phone: what's on now, here first */
  told() { const f = this.game.focusState, W = { jam: 'Jam', accident: 'Accident', wreck: 'Wreck in the road' }, D = ['seen', 'on the way', 'an officer is there']; return [...this.list].sort((a, b) => hyp(a.x - f.x, a.z - f.z) - hyp(b.x - f.x, b.z - f.z)).map((e) => ({ x: e.x, z: e.z, label: `${W[e.kind]}${e.place ? `, ${e.place}` : ''}`, sub: `${e.len} vehicles stand, ${D[Math.min(2, e.step)]}${e.way ? ', traffic goes round it' : ''}`, d: hyp(e.x - f.x, e.z - f.z) })); }
}
