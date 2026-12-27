// The things in the shops and houses (Goods.js), to buy or to take. Look at one from close by: B buys it from whoever keeps the shop, G puts it in your pocket.
// If somebody sees that they shout, and ring the police: a few seconds, unless they're knocked down or have a gun pointed at them; and a shop remembers a face. What
// one has is in the bag (the phone shows it, and it's saved): food and medicine to use later, the rest to sell in a shop of the same trade, at less without a bill.
import { formatMoney, clamp } from '../core/util.js';
import { bus } from '../core/EventBus.js';
import { GOODS } from './Goods.js';

export const HOLDS = 12;
const REACH = 1.6, STOCK = 20 * 60e3, KNOWN = 12 * 60e3, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// which goods a shop deals in, by its front; traders take anything, for less
const DEALS = { gold: ['gold'], mobile: ['mobile'], studio: ['mobile'], shoes: ['shoes'], cloth: ['cloth'], tailor: ['cloth'], hardware: ['hardware', 'auto', 'electric'], electric: ['electric'], tyres: ['auto'], fancy: ['fancy', 'books', 'optic'], books: ['books'], stores: ['stores'], sacks: ['*'], medical: ['medical'] };

export class Loot {
  constructor(game) {
    this.game = game; this.focus = null; this.html = null; this.alarm = null; this.k = 0; this.room = null;
    bus.on('police:busted', () => { const B = this.bag, n = B.filter((q) => q.s).length; if (n) { this.game.save.data.bag = B.filter((q) => !q.s); this._save(); this.game.ui.toast(n > 1 ? `The police took back the ${n} things you had stolen` : 'The police took back what you had stolen', 'police', 4); } this.alarm = null; });
  }
  get bag() { return (this.game.save.data.bag ||= []); }
  _shop(key) { const S = (this.game.save.data.shops ||= {}), t = Date.now(); for (const k in S) if (t - S[k].t > STOCK) delete S[k]; return key ? (S[key] ||= { t, n: [], seen: 0 }) : S; }
  _save() { this.game.save.markDirty(); }

  // every picture while the game goes on
  update(dt, input) {
    const g = this.game, I = g.interiors, A = I?.active, of = g.onFoot; this.html = null; this._ring(dt);
    if (I?.ready && I.ready !== this.room) { this.room = I.ready; const S = this._shop()[I.ready.D?.key]; if (S) for (const o of I.ready.goods || []) if (S.n.includes(o.n)) { o.gone = true; I.raise(o, -1); } }
    if (!A) { this._look(null, dt); this.met = null; return; }
    if (this.met !== A && of.active) { this.met = A; const S = this._shop()[A.D?.key], p = A.person; if (S?.seen && Date.now() - S.seen < KNOWN && p && !p.down && A.type === 'shop') { this._cry(A, [p], 'again', 1, 0); } }
    if (this.hand) { this.hand.t -= dt; if (this.hand.t <= 0) { const h = this.hand; this.hand = null; this._have(h.o, h.how, A); } }
    const ok = of?.active && !of.dead && !of.seq && !g.talk?.open_ && !g.story?.cs && g.state.mode === 'drive' && !this.hand; this._look(ok ? this._find(A, of) : null, dt); const o = this.focus; if (!o) return;
    const w = o.what, p = A.person, open = A.type === 'shop' && p && !p.down && !p.flee && !this.alarm, may = !g.story?.active;
    this.html = `<b>${w.name}</b> ${w.ml}${open ? ` · ${formatMoney(w.price)} · <span class="key" data-act="buy">B</span> buy` : ''}${may ? ` · <span class="key" data-act="take">G</span> ${A.type === 'shop' ? 'steal' : 'take'}` : ''}`;
    if (open && input.consume('buy')) { if (g.save.data.cash < w.price) { g.ui.toast(`${w.name} costs ${formatMoney(w.price)}. You have ${formatMoney(g.save.data.cash)}`, 'warn', 2.6); g.audio?.playEvent('uiBack'); } else this._reach(o, 'buy'); }
    else if (may && input.consume('take')) { input.consume('garage'); this._reach(o, 'take'); }
  }
  late() { if (this.html) this.game.hud.setPrompt(this.html); }

  // what one's looking at, within reach and in the same room
  _find(A, of) {
    const s = of.state, c = A.c, dir = this.game.camera.matrixWorld.elements, fx = -dir[8], fy = -dir[9], fz = -dir[10], dx = s.x - c.cx, dz = s.z - c.cz, lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos, R = A.rooms.find((r) => lx > r.x0 - 0.15 && lx < r.x1 + 0.15 && lz > r.z0 - 0.15 && lz < r.z1 + 0.15); let best = null, bs = 0.62;
    for (const o of A.goods || []) { if (o.gone) continue; const x = o.x - s.x, z = o.z - s.z, h = Math.hypot(x, z); if (h > REACH) continue; const y = o.y + 0.08 - (s.y + 1.55), l = Math.hypot(x, y, z) || 1, k = Math.acos(clamp((x * fx + y * fy + z * fz) / l, -1, 1)) + h * 0.12 - (o === this.focus ? 0.05 : 0); if (k > bs) continue; const ox = o.x - c.cx, oz = o.z - c.cz, qx = ox * c.cos - oz * c.sin, qz = ox * c.sin + oz * c.cos; if (R && (qx < R.x0 - 0.05 || qx > R.x1 + 0.05 || qz < R.z0 - 0.05 || qz > R.z1 + 0.05)) continue; bs = k; best = o; }
    return best;
  }
  _look(o, dt) { const I = this.game.interiors, was = this.focus; if (o !== was) { if (was && !was.gone && this.room?.goods?.includes(was)) I.raise(was, 0); this.focus = o; this.k = 0; } if (o && this.k < 1) { this.k = Math.min(1, this.k + dt / 0.14); I.raise(o, this.k); } }

  _reach(o, how) {
    const g = this.game, of = g.onFoot, n = this.bag.length; if (n >= HOLDS && !(o.what.hp && of.hp < 100)) { g.ui.toast(`You can't carry any more: ${HOLDS} things in the bag`, 'warn', 2.6); g.audio?.playEvent('uiBack'); return; }
    of.human?.gesture?.('point', 0.55, [o.x, o.y + 0.08, o.z]); this.hand = { o, how, t: 0.3 };
  }
  _have(o, how, A) {
    const g = this.game, of = g.onFoot, w = o.what, key = A.D?.key, S = this._shop(key), p = A.person, use = w.hp && of.hp < 99; if (o.gone) return; o.gone = true; g.interiors.raise(o, -1); if (this.focus === o) this.focus = null; S.n.push(o.n); S.t = Date.now();
    if (use) { of.hp = Math.min(100, of.hp + w.hp); of.hurtT = 99; } else this.bag.push({ w: o.ware, v: o.v, s: how === 'take' ? 1 : 0, from: key });
    if (how === 'buy') { g.save.addCash(-w.price, 'counter'); g.audio?.playEvent('purchase'); g.ui.toast(`${w.name}: ${formatMoney(w.price)}. ${use ? `Health ${Math.round(of.hp)} %` : 'In your bag'}`, 'cash', 2.6); const M = g.peds?.manners; if (p && M) M._gest(p, M.talk.west ? 'wave' : 'namaste', 1.4); this._save(); return; }
    g.audio?.playEvent('uiClick'); this._save(); const saw = this._saw(A, of.state); if (this.alarm) { this.alarm.worth += w.price; if (this.alarm.told) this._heat(); g.ui.toast(`${w.name}: taken`, '', 1.8); return; }
    // (a jeweller's cases ring by themselves)
    const rings = A.trade?.front === 'gold' && w.trade === 'gold'; if (saw.length || rings) { S.seen = Date.now(); this._cry(A, saw.length ? saw : this._up(A), A.type === 'house' ? 'housethief' : 'thief', this._level(w.price), w.price, rings); } else g.ui.toast(`${w.name}: taken. Nobody saw that`, '', 2.4);
  }
  _up(A) { return (A.folk || (A.person ? [A.person] : [])).filter((p) => p && !p.down && !p.gone); }
  // who of those in there saw it: whoever is looking that way, or right beside
  _saw(A, s) { return this._up(A).filter((p) => { const x = s.x - p.x, z = s.z - p.z, d = Math.hypot(x, z), a = Math.abs(wrap(Math.atan2(x, z) - (p.face ?? p.yaw))); if (d > 11 || this.game.world.collision?.blocked && this._wall(A, p, s)) return false; return a < 1.25 ? Math.random() < (d < 7 ? 0.95 : 0.75) : d < 1.8 || Math.random() < 0.12; }); }
  _wall(A, p, s) { const c = A.c, L = (x, z) => { const dx = x - c.cx, dz = z - c.cz; return [dx * c.cos - dz * c.sin, dx * c.sin + dz * c.cos]; }, R = ([x, z]) => A.rooms.find((r) => x > r.x0 - 0.1 && x < r.x1 + 0.1 && z > r.z0 - 0.1 && z < r.z1 + 0.1); return R(L(p.x, p.z)) !== R(L(s.x, s.z)); }
  _level(n) { return n >= 40000 ? 3 : n >= 2000 ? 2 : 1; }

  // they shout, one of them rings the police
  _cry(A, L, what, level, worth, rings = false) {
    const g = this.game, M = g.peds?.manners, by = L[0] || null, s = g.onFoot.state; this.alarm = { A, by, t: by ? 5 + Math.random() * 2 : 3, worth, level, rings, told: false, ring: 0, x: s.x, z: s.z };
    if (by && M) { M._say(by, M.talk.call(what, by), 2); M._gest(by, 'annoyed', 1.3); for (const p of L.slice(1)) M._gest(p, 'shock', 2.5); }
    g.ui.toast(rings ? 'The case is wired: the alarm is ringing' : what === 'again' ? 'They know your face' : 'You have been seen', 'police', 2.6);
  }
  _ring(dt) {
    const a = this.alarm, g = this.game; if (!a) return; const M = g.peds?.manners, of = g.onFoot;
    if (a.rings && (a.ring -= dt) <= 0 && a.bell !== 0) { a.bell = (a.bell ?? 24) - 1; a.ring = 1.15; const s = g.focusState; if (Math.hypot(s.x - a.x, s.z - a.z) < 90) g.audio?.playEvent('alarmBell', { dur: 1.2, volume: g.interiors?.active ? 0.7 : 0.9, position: { x: a.x, y: (s.y || 0) + 2.4, z: a.z } }); }
    if (a.told) { if (!g.police?.inPursuit && (a.after = (a.after || 0) + dt) > 4 && !(a.bell > 0)) this.alarm = null; return; }
    if (a.by && (a.by.down || a.by.dead)) { const next = this._up(a.A).find((p) => p !== a.by); if (next) { a.by = next; a.t = Math.max(a.t, 4); a.call = false; } else if (!a.rings) { this.alarm = null; g.ui.toast('Nobody is left to ring the police', '', 2.6); return; } else a.by = null; }
    // (not with a gun pointed at them)
    if (a.by && of?.active && of.pistol?.armed && g.interiors?.active === a.A && a.by.scared > 0) { a.call = false; return; }
    a.t -= dt; if (a.by && !a.call && a.t < 4) { a.call = true; M?._gest(a.by, 'call', 6); M?._say(a.by, M.talk.call('police', a.by), 2); }
    if (a.t <= 0) { a.told = true; this._heat(); }
  }
  _heat() { const a = this.alarm, P = this.game.police; if (!P?.enabled) return; const n = Math.max(a.level, this._level(a.worth)); if (!P.inPursuit) { P.startPursuit(n, 'theft'); if (P.lastKnown) { P.lastKnown.x = a.x; P.lastKnown.z = a.z; } } else P.heat = Math.max(P.heat, n); }

  // ---- what a shop would give for what's in the bag: one line for each sort of thing
  offers(A) {
    if (A.type !== 'shop' || !A.trade || this.game.police?.inPursuit) return []; const T = { Opticals: ['optic'], 'Auto Spares': ['auto', 'hardware'], Computers: ['mobile'], 'Umbrella Mart': ['fancy'] }[A.trade.type] || DEALS[A.trade.front]; if (!T) return []; const any = T[0] === '*', key = A.D?.key, by = new Map();
    for (const q of this.bag) { const w = GOODS[q.w]; if (!w || w.hp || !(any || T.includes(w.trade)) || (q.s && q.from === key)) continue; const k = `${q.w}|${q.s}`, e = by.get(k); if (e) e.n++; else by.set(k, { q, w, n: 1 }); }
    return [...by.values()].slice(0, 6).map(({ q, w, n }) => { const pay = Math.max(5, Math.round(w.price * (q.s ? 0.4 : 0.75) * (any ? 0.8 : 1) / 5) * 5); return { name: `Sell ${n > 1 ? `one of ${n}: ` : ''}${w.name.toLowerCase()}`, ml: w.ml, pay, q, note: q.s ? 'no bill, no questions' : 'with its bill' }; });
  }
  sell(o, p) { const g = this.game, i = this.bag.indexOf(o.q); if (i < 0) return; this.bag.splice(i, 1); g.save.addCash(o.pay, 'sold'); g.audio?.playEvent('purchase'); g.ui.toast(`Sold: ${GOODS[o.q.w].name}, ${formatMoney(o.pay)}`, 'cash', 2.6); const M = g.peds?.manners; if (o.q.s && p && M && !this.asked) { this.asked = true; M._say(p, M.talk.call('nobill', p)); } this._save(); }
  // eaten, drunk or put on the wound, out of the bag
  use(q) { const w = GOODS[q.w], of = this.game.onFoot, i = this.bag.indexOf(q); if (!w?.hp || i < 0 || of.hp >= 100) return false; this.bag.splice(i, 1); of.hp = Math.min(100, of.hp + w.hp); of.hurtT = 99; this.game.audio?.playEvent('purchase'); this._save(); return true; }
}
