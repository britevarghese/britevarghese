// What one can have where one walks in: something to eat at a hotel, a tea stall, a bakery; first aid at the medicals; the doctor at a hospital; the
// papers put right at a police station; a school's midday meals to give to. At the counter, before whoever is behind it, B (or a tap on the line) opens
// the list; each thing has its price and does what it says. { name, ml, price, hp } or { ..., do }
import { isRto } from '../places/Rto.js';
import { formatMoney, clamp } from '../core/util.js';

const T = (name, ml, price, hp, more = null) => ({ name, ml, price, hp, ...more });
const TEA = T('Tea', 'ചായ', 12, 8), WATER = T('Bottle of water', 'വെള്ളം', 20, 5);
const SELLS = {
  tea: [TEA, T('Tea and parippuvada', 'ചായയും പരിപ്പുവടയും', 24, 18), T('Pazhampori', 'പഴംപൊരി', 10, 12)],
  hotel: [T('Meals', 'ഊണ്', 60, 50), T('Kannur biriyani', 'കണ്ണൂർ ബിരിയാണി', 140, 75), T('Porotta and beef', 'പൊറോട്ടയും ബീഫും', 134, 65), TEA],
  bakery: [T('Puffs', 'പഫ്സ്', 20, 15), T('Plum cake', 'പ്ലം കേക്ക്', 45, 22), T('Unnakaya', 'ഉന്നക്കായ', 25, 20), TEA],
  cool: [T('Kulukki sarbath', 'കുലുക്കി സർബത്ത്', 30, 14), T('Avil milk', 'അവിൽ മിൽക്ക്', 60, 28), T('Lime soda', 'നാരങ്ങ സോഡ', 20, 10)],
  veg: [T('Bananas', 'പഴം', 30, 18), T('Tender coconut', 'കരിക്ക്', 50, 24)],
  chips: [T('Banana chips', 'കായ വറുത്തത്', 60, 16), T('Kozhikode halwa', 'കോഴിക്കോടൻ ഹൽവ', 80, 26)],
  stores: [T('Biscuits', 'ബിസ്ക്കറ്റ്', 20, 10), WATER],
  medical: [T('First-aid kit', 'ഫസ്റ്റ് എയ്ഡ് കിറ്റ്', 250, 100), T('Bandage', 'ബാൻഡേജ്', 60, 35), T('Something for the pain', 'വേദനയ്ക്കുള്ള മരുന്ന്', 25, 15)],
};

// what the carts on the beach have, in the order they stand there (places/Parks.js: cart)
const CARTS = [['Peanut cart', [T('Roasted peanuts', 'കപ്പലണ്ടി', 10, 7), T('Boiled peanuts', 'പുഴുങ്ങിയ കപ്പലണ്ടി', 15, 9)]], ['Ice cream cart', [T('Chocobar', 'ചോക്കോബാർ', 30, 8), T('Kulfi', 'കുൽഫി', 25, 8), WATER]], ['Pickle cart', [T('Pickled mango', 'ഉപ്പിലിട്ട മാങ്ങ', 20, 6), T('Pickled pineapple', 'ഉപ്പിലിട്ട കൈതച്ചക്ക', 20, 7), T('Pickled gooseberry', 'ഉപ്പിലിട്ട നെല്ലിക്ക', 10, 5)]], ['Tea cart', [TEA, T('Coffee', 'കാപ്പി', 15, 8), T('Dry ginger coffee', 'ചുക്കുകാപ്പി', 15, 10)]]];

export class Counter {
  constructor(game) { this.game = game; this.html = null; this.gave = 0; }
  // who's behind it and what there is: { title, sub, list } or null
  _here() {
    // (a small eating place has its counter right at the street: across it, too, from the pavement)
    const g = this.game, of = g.onFoot, R = g.interiors?.active ? null : g.interiors?.ready, q = R?.type === 'shop' && R.trade && !R.person?.down && of?.active && SELLS[R.trade.front === 'restaurant' ? 'hotel' : R.trade.front] && R.person && Math.hypot(R.person.x - of.state.x, R.person.z - of.state.z) < 2.7 ? R : null, A = g.interiors?.active || q; if (!A) return this._out(of); if (!of?.active || of.dead || of.pistol?.armed || g.story?.cs) return null; const p = A.person; if (!p || p.down || p.flee) return null;
    const s = of.state; if (Math.hypot(p.x - s.x, p.z - s.z) > 3) return null; const place = A.c?.bld?.place?.kind, front = A.trade?.front;
    if (place === 'hospital') return { title: A.title || 'Hospital', sub: 'What do you need?', list: [T('See the doctor', 'ഡോക്ടറെ കാണാം', 500, 100), T('Have a wound dressed', 'മുറിവ് കെട്ടിക്കാം', 150, 50)] };
    if (place === 'police') { const c = g.player, L = c?.stolen ? [T(`Papers for the ${c.p?.name || 'car'} outside`, 'വണ്ടിയുടെ പേപ്പർ ശരിയാക്കാം', 6000, 0, { does: 'nobody looks for it any more', do: () => { c.stolen = false; } })] : []; return { title: A.title || 'Police station', sub: L.length ? 'The car you came in is on their list.' : 'There is nothing against your name.', list: L }; }
    if (place === 'office' && g.rto && isRto(A.c.bld.place.name)) { const list = g.rto.list(T); return { title: /^Kannur Civil/.test(A.c.bld.place.name) ? 'RTO Kannur · Civil Station' : A.title || 'RTO', sub: g.rto.sub(), list }; }
    if (place === 'school') return { title: A.title || 'School', sub: 'The midday meals are cooked for everyone here.', list: [T('Give to the midday meals', 'ഉച്ചഭക്ഷണത്തിന്', 200, 0, { does: this._today() ? 'they thank you again' : '+50 XP', do: () => { if (!this._today()) { this.game.progress?.addXp?.(50, 'school'); this.gave = this._day(); } } })] };
    if (A.type !== 'shop' || !A.trade) return null; const loot = this.game.loot, sold = (loot?.offers(A) || []).map((o) => ({ name: o.name, ml: o.ml, price: -o.pay, does: o.note, do: () => loot.sell(o, p), sale: true })), eats = SELLS[front === 'restaurant' ? 'hotel' : front] || [], shows = loot && !q && !eats.length ? loot.sorts(A).slice(0, 10).map((o) => ({ name: o.what.name, ml: o.what.ml, price: o.what.price, show: o })) : [], list = [...eats, ...shows, ...sold]; if (loot?.alarm) return null; return list.length ? { title: A.trade.name ? `${A.trade.name} ${A.trade.type || ''}`.trim() : A.title, sub: sold.length && sold.length === list.length ? 'What have you brought?' : front === 'medical' ? 'What do you need?' : shows.length ? 'What shall I show you?' : 'What will you have?', list, sells: sold.length > 0, shows: shows.length > 0 } : null;
  }
  // outside: a tea stall by the road, a cart on the beach, with whoever sells there behind it
  _out(of) {
    const g = this.game; if (!of?.active || of.dead || of.seq || of.boat || of.pistol?.armed || of.inter?.busy || g.story?.cs) return null; const s = of.state; let best = null, bd = 3.1; for (const p of g.peds?.peds || []) { const S = p.stand; if (!S || p.down || p.flee || (S.kind !== 'vendor' && S.sells === undefined)) continue; const d = Math.hypot(p.x - s.x, p.z - s.z); if (d < bd) { bd = d; best = p; } } if (!best) return null;
    const C = best.stand.sells !== undefined ? CARTS[best.stand.sells] : ['Tea stall', [...SELLS.tea, T('Banana', 'നേന്ത്രപ്പഴം', 10, 8), T('Packet of chips', 'ചിപ്സ്', 10, 6)]]; return { title: C[0], sub: 'What would you like?', list: C[1], p: best };
  }
  _day() { return Math.floor(Date.now() / 864e5) + 1; }
  _today() { return this.gave === this._day(); }

  // every frame, while the game goes on
  update(input) {
    const g = this.game, H = g.state.mode === 'drive' && !g.talk?.open_ ? this._here() : null; this.html = null; if (!H) { this.was = null; return; }
    this.html = `<b>${H.title}</b> · press <span class="key" data-act="buy">B</span> ${H.shows ? 'to ask for something' : H.sells ? 'to buy or sell' : 'for what they have'}`;
    if (input.consume('buy')) this.open(H);
  }
  late() { if (this.html) this.game.hud.setPrompt(this.html); }

  open(H) {
    const g = this.game, of = g.onFoot; g.state.mode = 'brief'; g.audio?.setPaused(true); document.getElementById('hud').classList.add('hidden');
    const items = H.list.map((o) => { if (o.show) return { label: `${o.name} · ${o.ml}`, sub: `${formatMoney(o.price)}, ${g.loot.wearable(o.show.ware) ? 'try it on' : 'have a look'}`, off: false, fn: () => { g.resume(); g.loot.bring(o.show); } }; const no = g.save.data.cash < o.price ? `You have ${formatMoney(g.save.data.cash)}` : null, does = o.does || (of.hp >= 100 ? 'you are well already' : `health to ${Math.round(clamp(of.hp + o.hp, 0, 100))} %`); return { label: `${o.name} · ${o.ml}`, sub: no || `${o.sale ? '+' : ''}${formatMoney(Math.abs(o.price))}, ${does}`, off: !!no, fn: () => this._buy(o, H) }; });
    g.ui.showCounter(H.title, H.sub, items, () => g.resume());
  }
  _buy(o, H0 = null) {
    const g = this.game, of = g.onFoot, p = H0?.p || g.interiors?.active?.person; if (o.sale) { o.do(); const H = this._here(); g.resume(); if (H?.sells) this.open(H); return; } g.save.addCash(-o.price, 'counter'); if (o.hp) { of.hp = Math.min(100, of.hp + o.hp); of.hurtT = 99; } o.do?.();
    g.resume(); g.audio?.playEvent('purchase'); g.ui.toast(`${o.name}: ${formatMoney(o.price)}${o.hp ? `. Health ${Math.round(of.hp)} %` : ''}`, 'cash', 2.6);
    if (p) { const M = g.peds?.manners; of.human?.gesture?.('wave', 0.9); if (M) { M._gest(p, M.talk.west ? 'wave' : 'namaste', 1.6); M._say(p, M.talk.call('bye', p)); } }
  }
}
