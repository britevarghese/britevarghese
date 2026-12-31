// The things in the shops and houses (Goods.js), to buy or to take. Look at one from close by: B buys it from whoever keeps the shop, G puts it in your pocket.
// If somebody sees that they shout, and ring the police: a few seconds, unless they're knocked down or have a gun pointed at them; and a shop remembers a face. What
// one has is in the bag (the phone shows it, and it's saved): food and medicine to use later, the rest to sell in a shop of the same trade, at less without a bill.
import { formatMoney, clamp } from '../core/util.js';
import { bus } from '../core/EventBus.js';
import { GOODS, canISee } from './Goods.js';
import { Wear } from '../player/Wear.js';

export const HOLDS = 12;
const REACH = 1.6, STOCK = 20 * 60e3, KNOWN = 12 * 60e3, STOP = new Set(['gold', 'tray', 'birthday', 'something', 'from', 'bottle', 'cold', 'sweet', 'wing', 'glass', 'cooking', 'steel', 'table', 'pressure', 'cricket', 'silk', 'leather', 'sports', 'ladies', 'school']), ALSO = { kasumala: ['necklace', 'mala', 'മാല', 'kashumala'], palakka: ['necklace', 'mala', 'മാല'], mullamottu: ['necklace', 'mala', 'മാല'], chain: ['mala', 'മാല', 'locket'], pearls: ['pearl', 'necklace', 'muthu'], bangles: ['vala', 'bangle', 'വള'], glassb: ['vala', 'bangle', 'വള'], rings: ['ring ', 'mothiram', 'മോതിര'], jhumka: ['jhumka', 'jimikki', 'earring', 'kammal', 'കമ്മൽ'], specs: ['glasses', 'sunglass', 'kannada', 'frame'], sneaker: ['shoe', 'ഷൂ'], leather: ['shoe', 'ഷൂ'], chappal: ['cheruppu', 'slipper', 'chappal', 'sandal'], ladies: ['sandal', 'cheruppu'], sari: ['saree', 'sari', 'സാരി'], phone: ['mobile', 'phone'], umbrella: ['kuda', 'കുട'], helmet: ['helmet'], watch: ['watch'] }, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// which goods a shop deals in, by its front; traders take anything, for less
const DEALS = { gold: ['gold'], mobile: ['mobile'], studio: ['mobile'], shoes: ['shoes'], cloth: ['cloth'], tailor: ['cloth'], hardware: ['hardware', 'auto', 'electric'], electric: ['electric'], tyres: ['auto'], fancy: ['fancy', 'books', 'optic'], books: ['books'], stores: ['stores'], sacks: ['*'], medical: ['medical'] };

export class Loot {
  constructor(game) {
    this.game = game; this.focus = null; this.html = null; this.alarm = null; this.k = 0; this.room = null; this.trial = null; this.wear = new Wear(game);
    bus.on('police:busted', () => { const B = this.bag, n = B.filter((q) => q.s).length; if (n) { for (const q of B) if (q.s && q.on) this.wear.drop(q.w, q.v); this.game.save.data.bag = B.filter((q) => !q.s); this._save(); this.game.ui.toast(n > 1 ? `The police took back the ${n} things you had stolen` : 'The police took back what you had stolen', 'police', 4); } this.alarm = null; });
  }
  get bag() { return (this.game.save.data.bag ||= []); }
  /** the numbers of the goods that are gone from a shop */
  taken(key) { return this._shop()[key]?.n || null; }
  _shop(key) { const S = (this.game.save.data.shops ||= {}), t = Date.now(); for (const k in S) if (t - S[k].t > STOCK) delete S[k]; return key ? (S[key] ||= { t, n: [], seen: 0 }) : S; }
  _save() { this.game.save.markDirty(); }

  // every picture while the game goes on
  update(dt, input) {
    const g = this.game, I = g.interiors, A = I?.active, of = g.onFoot; this.html = null; this._ring(dt); if (!this.on && this.wear.human) { this.on = true; for (const q of this.bag) if (q.on) this.wear.put(q.w, q.v); } { const c = this.wear.human?.carry; if (c) c.off = !of?.active || !!of.seq || !!of.inter?.busy || !!of.pistol?.armed || !!of.attack || !!of.dead || !!g.story?.cs; }
    if (this.trial && this._trying(dt, input, A, of)) return;
    if (I?.ready && I.ready !== this.room) { this.room = I.ready; const S = this._shop()[I.ready.D?.key]; if (S) for (const o of I.ready.goods || []) if (S.n.includes(o.n)) { o.gone = true; I.raise(o, -1); } if (S?.n.length) I.settle(I.ready.goods); }
    if (!A) { this._look(null, dt); this.met = null; return; }
    if (this.met !== A && of.active) { this.met = A; const S = this._shop()[A.D?.key], p = A.person; if (S?.seen && Date.now() - S.seen < KNOWN && p && !p.down && A.type === 'shop') { this._cry(A, [p], 'again', 1, 0); } }
    if (this.hand) { this.hand.t -= dt; if (this.hand.t <= 0) { const h = this.hand; this.hand = null; if (h.how === 'try') this.tryOn(h.o, A); else this._have(h.o, h.how, A); } }
    const ok = of?.active && !of.dead && !of.seq && !g.talk?.open_ && !g.story?.cs && g.state.mode === 'drive' && !this.hand; this._look(ok ? this._find(A, of) : null, dt); const o = this.focus; if (!o) return;
    const w = o.what, p = A.person, open = A.type === 'shop' && p && !p.down && !p.flee && !this.alarm, may = !g.story?.active;
    this.html = `<b>${w.name}</b> ${w.ml}${open ? ` · ${formatMoney(w.price)} · <span class="key" data-act="buy">B</span> buy · <span class="key" data-act="tryOn">Y</span> ${this.wear.slot(o.ware) === 'hands' ? 'look at it' : 'try it on'}` : ''}${may ? ` · <span class="key" data-act="take">G</span> ${A.type === 'shop' ? 'steal' : 'take'}` : ''}`;
    if (open && input.consume('buy')) { if (g.save.data.cash < w.price) { g.ui.toast(`${w.name} costs ${formatMoney(w.price)}. You have ${formatMoney(g.save.data.cash)}`, 'warn', 2.6); g.audio?.playEvent('uiBack'); } else this._reach(o, 'buy'); }
    else if (open && input.consume('tryOn')) this.bring(o);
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
    const g = this.game, of = g.onFoot, w = o.what, key = A.D?.key, S = this._shop(key), p = A.person, use = w.hp && of.hp < 99; if (o.gone) return; o.gone = true; g.interiors.raise(o, -1); if (this.focus === o) this.focus = null; S.n.push(o.n); S.t = Date.now(); g.interiors.settle(A.goods);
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

  // ---- asked for over the counter or picked off the shelf: it's put on (or in your hands) and you see yourself with it. Paid for, given back, or walked out with
  wearable(name) { return this.wear.slot(name) !== 'hands'; }
  bring(o) { const g = this.game, p = g.interiors?.active?.person, M = g.peds?.manners; if (o.gone) return; if (p && M && !p.down) { M._gest(p, 'point', 0.9, [g.onFoot.state.x, g.onFoot.state.y + 1.2, g.onFoot.state.z]); if (M._say && !g.talk?.open_) M._say(p, M.talk.ml ? M.talk._ml(M.talk.shouts('here')[this.wearable(o.ware) ? 0 : 1]) : { text: 'Here you are.' }, 2); } this.hand = { o, how: 'try', t: 0.55 }; }
  tryOn(o, A) {
    const g = this.game, of = g.onFoot, w = this.wear, slot = w.slot(o.ware); if (!A || o.gone || !of?.active) return; if (this.trial) this._back(true); const was = slot === 'hands' ? w.held : w.on[slot]; this.trial = { o, A, slot, was: was ? { name: was.name, v: was.v } : null, t: 0, said: false }; o.gone = true; g.interiors.raise(o, -1); if (this.focus === o) this.focus = null;
    if (!w.put(o.ware, o.v)) { this.trial = null; o.gone = false; g.interiors.raise(o, 0); return; } this._see(w.view(o.ware)); g.audio?.playEvent('uiClick');
  }
  // you, from in front
  // (from where there's room for it: straight ahead of you, else a little to a side, else from higher up)
  _see(view) {
    const of = this.game.onFoot, s = of.state, low = view[0] < 1; let best = null, bk = -1; for (const p of low ? [0.45, 0.8, 1.05] : [0.08, 0.35]) for (const a of [-0.32, 0.32, -0.8, 0.8, -1.3, 1.3]) { const y = s.yaw + Math.PI + a, d = view[1], cp = Math.cos(p); let k = 0; for (let i = 1; i <= 8; i++) { const f = i / 8 * d; if (!of._camFree(s.x - Math.sin(y) * f * cp, s.z - Math.cos(y) * f * cp, s.y + view[0] + Math.sin(p) * f)) break; k = i / 8; } const m = k - Math.abs(a) * 0.05 - p * 0.04; if (m > bk) { bk = m; best = [y, p]; } }
    of.look = view; of.camYaw = best[0]; of.camPitch = best[1]; of.lookIdle = 0; of.camK = 1;
  }
  _off(T) { this.wear.off(T.slot); if (T.was) this.wear.put(T.was.name, T.was.v); }
  _back(quiet) { const T = this.trial, g = this.game; this.trial = null; this._off(T); if (g.interiors?.ready === T.A) { T.o.gone = false; g.interiors.raise(T.o, 0); } if (g.onFoot.look) { g.onFoot.look = null; g.onFoot.camYaw = g.onFoot.state.yaw; } if (!quiet) { g.ui.toast(`${T.o.what.name}: given back`, '', 1.8); g.audio?.playEvent('uiBack'); } }
  _trying(dt, input, A, of) {
    const T = this.trial, g = this.game, w = T.o.what, M = g.peds?.manners, p = T.A.person, up = p && !p.down && !p.flee, may = !g.story?.active; T.t += dt;
    if (of.dead || (!may && A !== T.A)) { this._back(true); return false; }
    // (out of the door with it)
    if (A !== T.A) { const key = T.A.D?.key, S = this._shop(key); this.trial = null; of.look = null; S.n.push(T.o.n); S.t = Date.now(); g.interiors.settle(T.A.goods); this._puton(T.o.ware, T.o.v, { w: T.o.ware, v: T.o.v, s: 1, from: key }); const L = this._up(T.A); if (L.length) { S.seen = Date.now(); this._cry(T.A, p && L.includes(p) ? [p, ...L.filter((q) => q !== p)] : L, 'unpaid', this._level(w.price), w.price, T.A.trade?.front === 'gold' && w.trade === 'gold'); } else g.ui.toast(`${w.name}: yours, and nobody saw`, '', 2.6); return false; }
    if (T.t > 1.5 && !T.said) { T.said = true; if (up && M && T.slot !== 'hands') { M._say(p, M.talk.call('suits', p), 2); p.human?.nod?.('nod'); } }
    const s = of.state; if (!T.warned && up && g.interiors.nearExit?.(s.x, s.z)) { T.warned = true; M?._say(p, M.talk.call('door', p), 2); M?._gest(p, 'annoyed', 1.4); }
    this._look(null, dt); this.html = `<b>${w.name}</b> ${T.slot === 'hands' ? 'in your hands' : 'on you'} · ${formatMoney(w.price)} · ${up ? '<span class="key" data-act="buy">B</span> pay · ' : ''}<span class="key" data-act="tryOn">Y</span> give it back`;
    if (up && input.consume('buy')) { if (g.save.data.cash < w.price) { g.ui.toast(`It costs ${formatMoney(w.price)}. You have ${formatMoney(g.save.data.cash)}`, 'warn', 2.6); g.audio?.playEvent('uiBack'); } else { const S = this._shop(T.A.D?.key); S.n.push(T.o.n); S.t = Date.now(); g.interiors.settle(T.A.goods); this.trial = null; of.look = null; of.camYaw = s.yaw; g.save.addCash(-w.price, 'counter'); g.audio?.playEvent('purchase'); if (w.hp && of.hp < 99) { this._off(T); of.hp = Math.min(100, of.hp + w.hp); of.hurtT = 99; g.ui.toast(`${w.name}: ${formatMoney(w.price)}. Health ${Math.round(of.hp)} %`, 'cash', 2.6); } else { this._puton(T.o.ware, T.o.v, { w: T.o.ware, v: T.o.v, s: 0, from: T.A.D?.key }); g.ui.toast(`${w.name}: ${formatMoney(w.price)}. It's yours`, 'cash', 2.6); } if (M) M._gest(p, 'namaste', 1.4); this._save(); } }
    else if (input.consume('tryOn')) { this._back(); }
    return true;
  }
  // into the bag, and on you
  _puton(name, v, q) { if (this.bag.length < HOLDS) this.bag.push(q); const s = this.wear.slot(name); for (const e of this.bag) if (e !== q && e.on && this.wear.slot(e.w) === s) e.on = 0; q.on = 1; this._save(); }
  // put on, or taken off, out of the bag
  toggle(q) { const s = this.wear.slot(q.w); if (q.on) { this.wear.drop(q.w, q.v); q.on = 0; } else { for (const e of this.bag) if (e.on && this.wear.slot(e.w) === s) e.on = 0; this.wear.put(q.w, q.v); q.on = 1; } this._save(); return !!q.on; }

  // one of each sort of thing there is in here
  sorts(A) { const by = new Map(); for (const o of A?.goods || []) if (!o.gone && o.room !== 'store' && !by.has(o.ware)) by.set(o.ware, o); return [...by.values()]; }
  // asked in words: what they'd show you, that they haven't got it, or nothing to do with the shop (null)
  asked(text, p, chip = null) {
    const A = this.game.interiors?.active; if (!A || p !== A.person || A.type !== 'shop' || this.alarm || !A.goods?.length) return null; const L = this.sorts(A), say = (k, i = 0) => { const q = this.game.peds.manners.talk.shouts(k)[i]; return { ml: q[0], en: q[1] }; }; if (chip?.good) { const o = L.find((q) => q.ware === chip.good); return o ? { o, ...say('here', this.wearable(o.ware) ? 0 : 1) } : { ...say('notthat') }; }
    const t = ` ${text.toLowerCase().replace(/[?.!,]/g, ' ')} `, hit = (o) => { const w = o.what, K = [...w.name.toLowerCase().split(/[^a-z]+/).filter((q) => q.length > 3 && !STOP.has(q)), ...w.ml.split(' ').filter((q) => q.length > 2).map((q) => q.replace(/[ിുൾ്]+$/, '')), ...(ALSO[o.ware] || [])]; return K.some((k) => t.includes(k.replace(/s$/, ''))); }, o = L.find(hit); if (o) return { o, ...say('here', this.wearable(o.ware) ? 0 : 1) };
    if (Object.keys(GOODS).some((k) => hit({ ware: k, what: GOODS[k] })) || /show|can i see|do you have|try|wear|kanik|കാണിക്ക|ഉണ്ടോ|ഇട്ടു/.test(t)) return /show me something|എന്തൊക്കെ/.test(t) ? null : say('notthat'); return null;
  }
  // what one might ask for, to tap
  chips(p, L) { const A = this.game.interiors?.active; if (!A || p !== A.person || A.type !== 'shop' || !A.goods?.length) return L; const S = this.sorts(A), a = Math.floor(Math.random() * S.length); return [S[a], S[(a + 1) % S.length]].filter((q, i, T) => q && T.indexOf(q) === i).map((o) => { const [ml, en] = canISee(o.what); return { ml, en, good: o.ware }; }).concat((L || []).slice(0, 1)); }

  // ---- what a shop would give for what's in the bag: one line for each sort of thing
  offers(A) {
    if (A.type !== 'shop' || !A.trade || this.game.police?.inPursuit) return []; const T = { Opticals: ['optic'], 'Auto Spares': ['auto', 'hardware'], Computers: ['mobile'], 'Umbrella Mart': ['fancy'] }[A.trade.type] || DEALS[A.trade.front]; if (!T) return []; const any = T[0] === '*', key = A.D?.key, by = new Map();
    for (const q of this.bag) { const w = GOODS[q.w]; if (!w || w.hp || !(any || T.includes(w.trade)) || (q.s && q.from === key)) continue; const k = `${q.w}|${q.s}`, e = by.get(k); if (e) e.n++; else by.set(k, { q, w, n: 1 }); }
    return [...by.values()].slice(0, 6).map(({ q, w, n }) => { const pay = Math.max(5, Math.round(w.price * (q.s ? 0.4 : 0.75) * (any ? 0.8 : 1) / 5) * 5); return { name: `Sell ${n > 1 ? `one of ${n}: ` : ''}${w.name.toLowerCase()}`, ml: w.ml, pay, q, note: q.s ? 'no bill, no questions' : 'with its bill' }; });
  }
  sell(o, p) { const g = this.game, i = this.bag.indexOf(o.q); if (i < 0) return; if (o.q.on) this.wear.drop(o.q.w, o.q.v); this.bag.splice(i, 1); g.save.addCash(o.pay, 'sold'); g.audio?.playEvent('purchase'); g.ui.toast(`Sold: ${GOODS[o.q.w].name}, ${formatMoney(o.pay)}`, 'cash', 2.6); const M = g.peds?.manners; if (o.q.s && p && M && !this.asked) { this.asked = true; M._say(p, M.talk.call('nobill', p)); } this._save(); }
  // eaten, drunk or put on the wound, out of the bag
  use(q) { const w = GOODS[q.w], of = this.game.onFoot, i = this.bag.indexOf(q); if (!w?.hp || i < 0 || of.hp >= 100) return false; if (q.on) this.wear.drop(q.w, q.v); this.bag.splice(i, 1); of.hp = Math.min(100, of.hp + w.hp); of.hurtT = 99; this.game.audio?.playEvent('purchase'); this._save(); return true; }
}
