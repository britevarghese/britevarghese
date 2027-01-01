// The phone (T, d-pad up, or PHONE in the pause menu): GTA-style, for the Kerala map, which is over 30 km across.
//   AUTO-RICKSHAW  a ride to any town around Kannur, paid by the km (the screen fades while the town streams in)
//   MECHANIC       Raju brings your car to the nearest road when you've left it behind, or fixes it where it stands
//   JEEPS          a 4x4 hired for the hills, brought to where you are; and where to take one (offroad/)
//   BOATS          where speed boats are let, the ferry landings near and who leaves next from each (water/)
//   MASKS          Theyyam mask progress; set the GPS to the town where the nearest one is hidden
//   RADIO          pick a station
//   CAMERA         photo mode
// The game is paused while the phone is open (mode 'paused', ui.current 'phone'); a ride runs in mode 'travel'.
import { namedFalls } from '../places/Falls.js';
import * as THREE from 'three';
import { HIRE } from '../water/Jetties.js';
import { GOODS, SOLD } from '../world/Goods.js';
import { TRAFFIC_VEHICLES } from '../vehicles/VehicleCatalog.js';
import { HOLDS } from '../world/Loot.js';
import { CAST } from '../story/StoryData.js';
import { NAMES } from '../story/Malayalam.js';
import { STATIONS } from '../audio/RadioSongs.js';
import { formatMoney } from '../core/util.js';
import { Collectibles } from '../world/Collectibles.js';
import { KeralaJobs } from '../world/KeralaJobs.js';
import { KeralaBusiness, BIZ_PERIOD } from '../kerala/KeralaBusiness.js';

const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
const RANK = { city: 0, town: 1, suburb: 2 };
const FARE_BASE = 30, FARE_KM = 12, TOW = 150, TRIP_MAX = 45000; // (ms of real time: tiles stream in real time, and slow frames clamp dt)

// the apps' pictures, drawn on a 24 by 24 square
const ICON = {
  call: '<path d="M6.6 3.5 9 8.2 7 10.1c1.2 2.9 3.9 5.6 6.8 6.8l2-2 4.7 2.4v2.9c0 .8-.7 1.4-1.5 1.3C11 20.8 3.200 13 2.500 5c-.1-.8.5-1.500 1.300-1.500z" transform="translate(.6 -.2)"/>',
  go: '<path d="M3 16.500V10a5 5 0 0 1 5-5h6.500l4.500 5.500 2 1.500v4.500"/><path d="M3 11h16M12 5v6"/><circle cx="7.500" cy="17.500" r="2"/><circle cx="17.500" cy="17.500" r="2"/><path d="M9.500 17.500h6"/>',
  card: '<rect x="3" y="5.500" width="18" height="13" rx="2"/><circle cx="8.500" cy="11" r="2.200"/><path d="M5.500 16c.5-1.800 5.500-1.800 6 0M14 10h4.500M14 13.500h4.500"/>',
  job: '<rect x="3" y="8" width="18" height="11.500" rx="1.800"/><path d="M8.500 8V6a1.500 1.500 0 0 1 1.500-1.500h4A1.500 1.500 0 0 1 15.500 6v2M3 13h18"/>',
  bag: '<path d="M5 8.500h14l1 11.500H4zM8.500 8.500V7a3.500 3.500 0 0 1 7 0v1.500"/>',
  shop: '<path d="M4 10v9.500h16V10M3 9.500 5 4.500h14l2 5a2.200 2.200 0 0 1-4.500.3 2.200 2.200 0 0 1-4.500 0 2.200 2.200 0 0 1-4.500 0A2.200 2.200 0 0 1 3 9.500zM10 19.500V14h4v5.500"/>',
  fix: '<path d="M14.500 6.500a4.500 4.500 0 0 1 5.800-1.900l-2.900 2.900 1.100 2.100 2.200.5 1.200-1.500a4.500 4.500 0 0 1-6.300 4.900L8.500 20.600a2.100 2.100 0 0 1-3-3l7.100-7.100a4.500 4.500 0 0 1 1.900-4z" transform="translate(-1.200 0)"/>',
  boat: '<path d="M3 14h18l-2.500 5H6z"/><path d="M7 14V9.500h7l3 4.500M10 9.500V6h2"/><path d="M2.500 21.500c1.500 0 1.500-1 3-1s1.500 1 3 1 1.500-1 3-1 1.500 1 3 1 1.500-1 3-1 1.500 1 3 1"/>',
  road: '<path d="M8 3 5 21M16 3l3 18M12 4v3M12 10.500v3M12 17v3"/><path d="M19.500 6.500h2M2.500 6.500h2"/>',
  jeep: '<path d="M3 16.500V11h3.500l1-5h9l1 5H21v5.500"/><path d="M6.500 11h11M12 6v5"/><circle cx="7.500" cy="17" r="2.500"/><circle cx="16.500" cy="17" r="2.500"/><path d="M10 17h4"/>',
  mask: '<path d="M5 5c4.500-1.500 9.500-1.500 14 0 .5 7-2 13-7 15.500C7 18 4.500 12 5 5z"/><path d="M8 10.500c1-.9 2.200-.9 3.200 0M12.800 10.500c1-.9 2.200-.9 3.200 0M9.300 15c1.700 1.300 3.700 1.300 5.400 0"/>',
  radio: '<rect x="3" y="8.500" width="18" height="11" rx="1.800"/><path d="M6.500 8.500 17 4"/><circle cx="8.500" cy="14" r="2.600"/><path d="M14.500 12.500h3.500M14.500 15.500h3.500"/>',
  cam: '<path d="M3 8.500A1.500 1.500 0 0 1 4.500 7H8l1.500-2.500h5L16 7h3.500A1.500 1.500 0 0 1 21 8.500V18a1.500 1.500 0 0 1-1.500 1.500h-15A1.500 1.500 0 0 1 3 18z"/><circle cx="12" cy="13" r="3.700"/>',
};

// what's to be hired, and for how much; and places to take it: the road nearest to each on the map, and what's there
const JEEPS = [['bolero', 'Mahindra Bolero', 250, 'slow and strong, a locking back axle', [0xe6e6e2, 0x8f949a, 0x5a4636]], ['scorpio', 'Mahindra Scorpio-N', 400, 'roomy and quick, a locking back axle', [0x121315, 0x2a2d30, 0x7a1416]], ['thar', 'Mahindra Thar', 450, 'short and light, goes nearly anywhere', [0x8a1212, 0x121315, 0x25566a]], ['suv', 'Mercedes G-Class', 1500, 'three locks: nothing stops it', [0x1a1c1e, 0x4a5240, 0xdadad6]]];
const TRAILS = [['Paithalmala', 81014, 243260, 'Grass hills above the forest; a track climbs from the road'], ['Naduvil hills', 81978, 240786, 'Earth tracks along the ridges'], ['Kanjirakolly', 70457, 238486, 'Steep country under the ghats'], ['Aralam forest', 51481, 219881, 'Elephants: keep your distance'],
  ['Kottiyoor forest', 45084, 209210, 'Wet forest by the river: mud, and water to ford'], ['Madayipara', 111030, 227169, 'Open laterite plateau above the sea'], ['Muzhappilangad', 91074, 200562, 'The beach one drives on']];

export class Phone {
  constructor(game) { this.game = game; this.trip = null; this.tow = null; }

  get available() { return !!this.game.world.kerala; }

  // why a ride (or the mechanic) can't come now, or null
  _busy() {
    const g = this.game;
    if (g.police?.inPursuit) return 'Not with the police on your tail';
    if (g.story?.active) return 'Not in the middle of a job';
    if (g.races?.active) return 'Not during a race';
    if (g.onFoot?.inter?.busy || g.onFoot?.seq) return 'Wait a moment';
    if (g.interiors?.active) return 'Step outside first';
    if (g.boatRide?.active) return 'Go ashore first';
    return null;
  }

  // the towns a ride goes to: cities, towns and suburbs, one per name, nearest first
  towns() {
    const g = this.game, f = g.focusState, seen = new Set(), out = [];
    const P = (g.world.index?.places || []).filter((p) => RANK[p[0]] !== undefined)
      .map((p) => ({ name: String(p[1]).split(';')[0], kind: p[0], x: -p[3], z: p[4] }))
      .map((o) => ({ ...o, d: Math.hypot(o.x - f.x, o.z - f.z) }))
      .filter((o) => o.d > 1200 && o.d < 40000)
      .sort((a, b) => RANK[a.kind] - RANK[b.kind] || a.d - b.d);
    for (const o of P) { if (seen.has(o.name)) continue; seen.add(o.name); out.push(o); if (out.length >= 12) break; }
    return out.sort((a, b) => a.d - b.d);
  }
  fare(d) { return Math.round(FARE_BASE + FARE_KM * d / 1000); }

  // further afield, Kerala's cities by train (Kozhikode, Kochi, Thiruvananthapuram...): your car rides along
  cities() {
    const f = this.game.focusState, seen = new Set();
    return (this.game.world.index?.places || []).filter((p) => p[0] === 'city')
      .map((p) => ({ name: String(p[1]).split(';')[0], kind: 'city', x: -p[3], z: p[4], train: true }))
      .map((o) => ({ ...o, d: Math.hypot(o.x - f.x, o.z - f.z) }))
      .filter((o) => o.d >= 40000 && !seen.has(o.name) && seen.add(o.name))
      .sort((a, b) => a.d - b.d);
  }
  trainFare(d) { return Math.round(80 + 2 * d / 1000); }

  // ------------------------------------------------------------------ screens
  open() {
    const g = this.game;
    if (!this.available || g.state.mode !== 'drive' || this.trip) return false;
    g.state.mode = 'paused';
    g.audio.setPaused(true);
    g.audio?.playEvent?.('uiClick');
    g.hud?.setPrompt?.(null);
    this.home();
    return true;
  }
  close() { this.game.resume(); }
  _close = () => this.close();

  _screen(title, items, onBack, foot = '', apps = false) {
    const ui = this.game.ui;
    ui.clear();
    const s = h('div', 'screen phone-screen');
    const ph = h('div', `phone${apps ? ' apps' : ''}`);
    const now = this.game.env?.hour ?? 12, hh = Math.floor(now), mm = Math.floor((now - hh) * 60);
    ph.appendChild(h('div', 'phone-bar', `<span>${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}</span><span>${formatMoney(this.game.save.data.cash)}</span>`));
    if (apps) { const f = this.game.focusState; ph.appendChild(h('div', 'phone-clock', `<b>${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}</b><span>${this.game.world.districtAt?.(f.x, f.z)?.name || ''}</span>`)); } else ph.appendChild(h('div', 'phone-title', title));
    const list = h('div', 'phone-list');
    const btns = items.map((it) => {
      const b = h('button', 'phone-item' + (it.off ? ' off' : '') + (it.on ? ' on' : ''), `<b>${it.label}</b>${it.sub ? `<small>${it.sub}</small>` : ''}`);
      if (it.icon) b.prepend(h('span', 'phone-icon', ICON[it.icon] ? `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[it.icon]}</svg>` : it.icon));
      if (it.color) b.style.setProperty('--app', it.color);
      b.onclick = () => { if (it.off) { ui.toast(it.off, 'err', 2); return; } it.fn(); };
      list.appendChild(b);
      return b;
    });
    ph.appendChild(list);
    const nav = h('div', 'phone-nav');
    const home = onBack === this._close;
    const bk = h('button', 'phone-navb', home ? '' : 'Back'); bk.onclick = () => { if (!home) { this.game.audio?.playEvent?.('uiBack'); onBack(); } }; if (home) bk.style.visibility = 'hidden';
    const hu = h('button', 'phone-navb hang', 'Put it away'); hu.onclick = () => this.close();
    nav.append(bk, hu); ph.appendChild(nav);
    ph.appendChild(h('div', 'phone-foot', foot || (document.documentElement.classList.contains('touch') ? 'tap an app' : 'Arrows choose, Enter opens, Esc puts it away')));
    s.appendChild(ph);
    ui.screens.appendChild(s);
    ui.current = 'phone';
    ui._menuNav(btns, onBack); ui.focusCols = apps ? 3 : 1;
    // (what the chosen app is for, under them all)
    if (apps) { const say = ph.querySelector('.phone-foot'), tell = () => { const k = btns.findIndex((b) => b.classList.contains('sel')); say.textContent = items[k]?.off && typeof items[k].off === 'string' ? items[k].off : items[k]?.sub || ''; }; new MutationObserver(tell).observe(list, { attributes: true, subtree: true, attributeFilter: ['class'] }); tell(); }
  }

  home() {
    const g = this.game, busy = this._busy(), m = this._masks();
    const st = STATIONS[g.audio.radioStation];
    this._screen('Phone', [
      { icon: 'call', label: 'Contacts', sub: this._people().length ? `${this._people().length} people you know` : 'nobody yet', color: '#9dff6a', off: this._people().length ? null : 'You don\'t know anybody yet', fn: () => this.contacts() },
      { icon: 'go', label: 'Travel', sub: 'An auto to any town, a train to the cities', color: '#ffd23d', off: busy || (g.jobs?.active ? 'Not with a fare or a parcel on: drive it there' : null), fn: () => this.travel() },
      { icon: 'job', label: 'Jobs', sub: this._jobs()?.working ? `working: ${this._jobs().kind === 'taxi' ? 'taxi fares' : 'parcels'}` : 'Taxi fares and parcels', color: '#3dff9a', fn: () => this.jobs() },
      { icon: 'shop', label: 'Business', sub: this._biz() ? `${this._biz().owned().length}/${this._biz().list.length} owned · ${formatMoney(this._biz().income())} / ${BIZ_PERIOD / 60} min` : '', color: '#3dff9a', fn: () => this.business() },
      { icon: 'bag', label: 'Bag', sub: `${g.loot?.bag.length || 0} things in it`, color: '#ffb528', fn: () => this.bag() },
      { icon: 'fix', label: 'Mechanic', sub: this._mechSub(), color: '#7fd3ff', off: busy, fn: () => this.mechanic() },
      { icon: 'jeep', label: 'Jeeps', sub: 'Hire a 4x4, and where to take it', color: '#c8a15a', off: busy, fn: () => this.jeeps() },
      ...(!g.control ? [] : [{ icon: 'road', label: 'Traffic', sub: g.control.list.length ? `${g.control.list.length} on the roads here now` : 'The roads here are open', color: '#ff8a1e', off: g.world.kerala ? null : 'Not here', fn: () => this.traffic() }]),
      { icon: 'boat', label: 'Boats', sub: 'Speed boats, ferries, the Water Metro', color: '#4ac8e8', off: busy || !g.ferries?.ready ? busy || 'No boats here' : null, fn: () => this.boats() },
      { icon: 'mask', label: 'Masks', sub: m ? `${m.count}/${m.places.length} found` : 'not here', color: '#ff6a3d', fn: () => this.masks() },
      { icon: 'radio', label: 'Radio', sub: st?.name, color: st?.color, fn: () => this.radio() },
      { icon: 'card', label: 'Licence', sub: g.rto ? g.rto.sub(true) : '', color: '#8fd18a', off: g.world.kerala ? null : 'Not here', fn: () => this.licence() },
      { icon: 'cam', label: 'Camera', sub: 'Stop the world and take its picture', color: '#c9a0ff', off: g.races?.active ? 'Not during a race' : null, fn: () => { g.resume(); g.photo.enter(); } },
    ], this._close, '', true);
  }

  // what you've bought and what you've taken (world/Loot.js): food and medicine to use, the rest to sell in a shop that deals in it
  bag() {
    const g = this.game, L = g.loot, by = new Map(); for (const q of L.bag) { const k = `${q.w}|${q.s}`, e = by.get(k); if (e) e.n++; else by.set(k, { q, n: 1 }); }
    const well = !g.onFoot?.active ? 'Get out of the car first' : g.onFoot.hp >= 100 ? 'You are well already' : null, items = [...by.values()].map(({ q, n }) => { const w = GOODS[q.w]; return { label: `${w.name}${n > 1 ? ` × ${n}` : ''} · ${w.ml}`, sub: `${formatMoney(w.price)}${q.s ? ' · stolen' : ''}${w.hp ? ` · health +${w.hp}` : ` · sells at ${SOLD[w.trade] || 'a trader\'s'} · ${q.on ? (L.wearable(q.w) ? 'on you: take it off' : 'in your hands: put it away') : L.wearable(q.w) ? 'put it on' : 'take it in your hands'}`}`, color: q.s ? '#ff6a3d' : '#ffb528', off: w.hp ? well : null, fn: () => { if (w.hp) { if (L.use(q)) this.bag(); } else { L.toggle(q); this.bag(); } } }; });
    if (!items.length) items.push({ label: 'Nothing in it', sub: 'Buy something in a shop, or take it', off: 'Buy something in a shop, or take it', fn: () => {} }); this._screen(`Bag · ${L.bag.length} of ${HOLDS}`, items, () => this.home());
  }

  // who you know, to talk to (ai/Minds.js, ui/TalkPanel.js): the game goes on while you're on the phone
  _people() { const M = this.game.minds; return M ? Object.keys(NAMES).filter((id) => M.knows(id)) : []; }
  contacts() {
    const g = this.game, busy = g.police?.inPursuit ? 'Not with the police on your tail' : null;
    this._screen('Contacts', this._people().map((id) => { const w = g.minds.who(id); return { label: g.minds.lang === 'en' ? CAST[id].name : `${NAMES[id]} · ${CAST[id].name.replace(/^DySP |'/g, '')}`, sub: `${CAST[id].role || 'the crew'} · ${w.trust > 60 ? 'like family' : w.trust > 30 ? 'trusts you' : w.trust > 5 ? 'friendly' : w.trust > -15 ? 'careful with you' : 'cold'}`, color: CAST[id].color, off: busy, fn: () => { g.resume(); g.talk.open(id, { call: true }); } }; }), () => this.home(), 'ring somebody');
  }

  travel() {
    const T = this.towns(), cash = this.game.save.data.cash;
    const items = T.map((o) => {
      const fare = this.fare(o.d);
      return { label: o.name, sub: `${(o.d / 1000).toFixed(1)} km · ${formatMoney(fare)}`, off: cash < fare ? `The fare is ${formatMoney(fare)}` : null, fn: () => this.ride(o, fare) };
    });
    if (!items.length) items.push({ label: 'No towns in reach', off: 'Nowhere to go from here', fn: () => {} });
    for (const o of this.cities()) {
      const fare = this.trainFare(o.d);
      items.push({ icon: '🚆', label: o.name, sub: `train · ${Math.round(o.d / 1000)} km · ${formatMoney(fare)}${this.game.onFoot?.active ? '' : ' · car rides along'}`, color: '#7fd3ff', off: cash < fare ? `The ticket is ${formatMoney(fare)}` : null, fn: () => this.ride(o, fare) });
    }
    // (and out to the waterfalls round about: the real ones, places/Falls.js)
    { const f = this.game.focusState; for (const o of namedFalls().map((q) => ({ name: q.en, x: q.x + q.fx * 60, z: q.z + q.fz * 60, d: Math.hypot(q.x - f.x, q.z - f.z) })).filter((q) => q.d > 600 && q.d < 70000).sort((a, b) => a.d - b.d).slice(0, 4)) { const fare = this.fare(Math.min(o.d, 45000)); items.push({ label: o.name, sub: `waterfall · ${(o.d / 1000).toFixed(1)} km · ${formatMoney(fare)}`, color: '#7fd3ff', off: cash < fare ? `The fare is ${formatMoney(fare)}` : null, fn: () => this.ride(o, fare) }); } }
    this._screen('Travel', items, () => this.home(), 'An auto by the kilometre, trains to the cities');
  }

  // a 4x4 for the hills, brought to where you are; and the places for it
  jeeps() {
    const g = this.game, cash = g.save.data.cash, f = g.focusState, items = JEEPS.map(([id, name, price, say, cols]) => ({ label: name, sub: `${formatMoney(price)} · ${say}`, color: '#c8a15a', off: this.hiring ? 'One is on its way' : cash < price ? `It costs ${formatMoney(price)}` : null, fn: () => this.hire(id, name, price, cols) }));
    for (const [name, x, z, say, d] of TRAILS.map((t) => [...t, Math.hypot(t[1] - f.x, t[2] - f.z)]).sort((a, b) => a[4] - b[4])) items.push({ label: name, sub: `${(d / 1000).toFixed(1)} km · ${say}`, color: '#7dbb6a', fn: () => this.trail(name, x, z, say, d) });
    this._screen('Jeeps', items, () => this.home(), document.documentElement.classList.contains('touch') ? 'For the hills, by the day' : 'Off the road: 4 low range, 5 lock, 6 tyre air, 7 winch');
  }
  // the traffic control room: what it sees on the roads here, what's being done about it, and how full the towns' roads are at this hour
  traffic() {
    const g = this.game, C = g.control, f = g.focusState, km = (d) => (d < 950 ? `${Math.round(d / 10) * 10} m` : `${(d / 1000).toFixed(1)} km`), items = (C?.told() || []).map((e) => ({ label: e.label, sub: `${km(e.d)} · ${e.sub}`, color: '#ff8a1e', fn: () => { g.setGPS(e.x, e.z); g.resume(); g.ui.toast(`GPS set: ${e.label}`, '', 3); } }));
    for (const t of [...this.towns().map((q) => ({ ...q, big: 0.55 })), ...this.cities().map((q) => ({ ...q, big: 1 }))].sort((a, b) => a.d - b.d).slice(0, 14)) items.push({ label: t.name, sub: `${km(t.d)} · roads ${C.word(C.load(t.big))}`, color: '#7dbb6a', fn: () => { g.setGPS(t.x, t.z); g.resume(); g.ui.toast(`GPS set: ${t.name}`, '', 3); } });
    if (!items.length) items.push({ label: 'The roads here are open', sub: 'Nothing to report', off: 'Nothing to report', fn: () => {} });
    const P = C?.past.filter((q) => q.seen) || []; this._screen('Traffic control', items, () => this.home(), P.length ? `Last: ${P[0].kind} at ${P[0].place || 'the road'}, open again after ${Math.floor(P[0].secs / 60)}:${String(P[0].secs % 60).padStart(2, '0')}` : `Cleared today: ${C?.stats.cleared || 0}`); void f;
  }
  // boats: where speed boats are let, and the landings near you with who's next from each; the way there on the map
  boats() {
    const g = this.game, f = g.focusState, E = g.ferries, km = (d) => (d < 950 ? `${Math.round(d / 10) * 10} m` : `${(d / 1000).toFixed(1)} km`), way = (n, x, z) => { g.setGPS(x, z); g.resume(); g.ui.toast(`GPS set: ${n}`, '', 3); }, items = HIRE.map((q) => ({ q, d: Math.hypot(q.x - f.x, q.z - f.z) })).sort((a, b) => a.d - b.d).slice(0, 4).map(({ q, d }) => ({ label: `${q.n} · speed boats`, sub: `${km(d)} · ${formatMoney(500)} a ride, you drive`, color: '#ffb528', fn: () => way(q.n, q.x, q.z) }));
    const seen = new Set(); for (const { S, d } of (E?.S || []).filter((q) => q.on.length && q.n !== 'Kadavu').map((S) => ({ S, d: Math.hypot(S.lx - f.x, S.lz - f.z) })).sort((a, b) => a.d - b.d)) { const key = S.n + Math.round(S.lx / 400); if (seen.has(key) || seen.size > 9) continue; seen.add(key); const N = E.next({ S }, 2), what = S.kinds.has('metro') ? 'Water Metro' : S.kinds.has('roro') ? 'vehicle ferry' : S.kinds.has('swtd') ? 'boat jetty' : S.kinds.has('junkar') ? 'junkar, takes cars' : S.kinds.has('tour') ? 'tourist boat' : 'crossing'; items.push({ label: `${S.n} · ${what}`, sub: `${km(d)}${N.length ? ' · ' + N.map((q) => `${q.to} ${q.at}`).join(', ') : ' · no more today'}`, color: S.kinds.has('metro') ? '#23b4c8' : '#7fd3ff', fn: () => way(S.n, S.lx, S.lz) }); }
    this._screen('Boats', items, () => this.home(), 'Pick one for the way there');
  }
  trail(name, x, z, say, d) {
    const g = this.game, fare = this.fare(d), cash = g.save.data.cash, foot = !!g.onFoot?.active;
    this._screen(name, [
      { label: 'Show me the way', sub: `${(d / 1000).toFixed(1)} km`, color: '#7dbb6a', fn: () => { g.setGPS(x, z); g.resume(); g.ui.toast(`GPS set: ${name}`, '', 3); } },
      { label: foot ? 'Go there by auto' : 'Go there now, in this car', sub: formatMoney(fare), color: '#ffd23d', off: d < 400 ? 'You are there' : cash < fare ? `It costs ${formatMoney(fare)}` : g.jobs?.active ? 'Not with a fare or a parcel on: drive it there' : null, fn: () => this.ride({ name, x, z, d }, fare) },
    ], () => this.jeeps(), say);
  }
  async hire(id, name, price, cols) {
    const g = this.game, of = g.onFoot; this.hiring = true; g.resume();
    try {
      if (!g.lib.has(id)) { g.ui.toast(`${name}: on its way`, '', 2.5); await g.lib.load([id], 1); } if (this._busy() || g.state.mode !== 'drive') { g.ui.toast(`${name}: not just now`, 'err', 3); return null; }
      const s = of.active ? of.state : g.player.state, at = g.cheats._room(s, TRAFFIC_VEHICLES[id].params), v = of._make({ type: id, id: (Math.random() * 1e6) | 0, color: new THREE.Color(cols[Math.floor(Math.random() * cols.length)]) }); if (!v) { g.ui.toast('None to be had just now', 'err', 3); return null; }
      g.save.addCash(-price, 'jeep hire'); g.scene.add(v.renderer.group); v.place(at.x, at.z, at.yaw); v.stolen = false; v.state.nitro = 1; of._park(v); v.sync?.(0, g.camera.position, g.env.state); g.audio?.playEvent?.('horn', { position: { x: at.x, y: 1, z: at.z } });
      g.ui.toast(`${name}: there it is, the key is in it`, 'cash', 4); return v;
    } finally { this.hiring = false; }
  }

  _masks() { const g = this.game; return g.world.index ? (g.masks ||= new Collectibles(g)) : null; }

  licence() {
    const g = this.game, R = g.rto, s = g.focusState, a = R.nearest(s.x, s.z), b = R.nearest(s.x, s.z, true), km = (d) => `${(d / 1000).toFixed(1)} km`, go = (x, z) => { g.setGPS(x, z); g.resume(); };
    this._screen('Licence', [
      { icon: 'card', label: `RTO ${a.o[0]}`, sub: `The learner's test, and to sign up. ${km(a.d)} off. Monday to Saturday, 10 to 5`, color: '#8fd18a', off: g.story?.active ? 'After the mission' : null, fn: () => go(a.o[1], a.o[2]) },
      ...(b ? [{ icon: 'go', label: b.o[6] || 'The test ground', sub: `The "8" and the "H". ${km(b.d)} off. Monday to Saturday, 7:30 to 12:30`, color: '#ffd23d', off: g.story?.active ? 'After the mission' : null, fn: () => go(b.o[3], b.o[4]) }] : []),
    ], () => this.home(), R.sub(true));
  }
  _jobs() { const g = this.game; return g.world.index ? (g.jobs ||= new KeralaJobs(g)) : null; }

  jobs() {
    const g = this.game, J = this._jobs(), st = J?.stats || {}, items = [];
    if (J?.working) items.push({ label: 'Stop working', sub: J.streak ? `streak ${J.streak}` : 'end the shift', color: '#ff3d5a', fn: () => { J.stop(); g.resume(); } });
    const why = J?.why();
    items.push({ label: 'Taxi fares', sub: 'pick up passengers, drive them to town', color: '#ffd23d', on: J?.kind === 'taxi', off: why || (g.player?.p?.bike ? 'No room for a passenger on a bike' : null), fn: () => { g.resume(); J.begin('taxi'); } });
    items.push({ label: 'Parcel delivery', sub: 'against the clock; mind the goods', color: '#ff8a3d', on: J?.kind === 'parcel', off: why, fn: () => { g.resume(); J.begin('parcel'); } });
    items.push({ label: `${st.fares || 0} fares · ${st.parcels || 0} parcels`, sub: `earned ${formatMoney(st.earned || 0)} · best streak ${st.best || 0}`, off: 'Your record', fn: () => {} });
    this._screen('Jobs', items, () => this.home(), 'One job after another, until you stop');
  }

  _biz() { const g = this.game; return g.world.index ? (g.biz ||= new KeralaBusiness(g)) : null; }

  business() {
    const g = this.game, B = this._biz(), f = g.focusState, cash = g.save.data.cash;
    const items = (B?.list || []).map((b) => {
      const s = B.spot(b), km = Math.hypot(s.x - f.x, s.z - f.z) / 1000, own = B.owns(b.id);
      return { label: b.name, sub: own ? `yours · ${formatMoney(b.income)} / ${BIZ_PERIOD / 60} min` : `${formatMoney(b.price)} · ${formatMoney(b.income)} / ${BIZ_PERIOD / 60} min · ${km.toFixed(1)} km${cash < b.price ? ' · need more cash' : ''}`, on: own, color: own ? '#37e2ff' : '#3dff9a',
        fn: () => { g.setGPS(s.x, s.z); g.resume(); g.ui.toast(`GPS set: ${b.name}${own ? '' : ' (FOR SALE board by the road)'}`, '', 3); } };
    });
    const D = B?.data || {};
    this._screen(`Business, ${formatMoney(D.earned || 0)} earned`, items, () => this.home(), 'Choose one for the way there. Buy it at its board, with E');
  }

  _mechSub() {
    const g = this.game, v = g.player;
    if (!v || v.gone) return 'no car';
    if (g.onFoot?.active) { const f = g.focusState, d = Math.hypot(v.state.x - f.x, v.state.z - f.z); return d > 40 ? `your car is ${d >= 1000 ? (d / 1000).toFixed(1) + ' km' : Math.round(d) + ' m'} away` : 'your car is right here'; }
    return (v.state.damage || 0) > 0.02 ? `repairs ${formatMoney(this._repairCost())}` : 'your car is fine';
  }
  _repairCost() { return Math.max(100, Math.round((this.game.player.state.damage || 0) * 2000 / 10) * 10); }

  mechanic() {
    const g = this.game, v = g.player, cash = g.save.data.cash, items = [];
    if (g.onFoot?.active && v && !v.gone) {
      const f = g.focusState, d = Math.hypot(v.state.x - f.x, v.state.z - f.z);
      items.push({ label: 'Bring my car', sub: d > 40 ? `${formatMoney(TOW)} · Raju drives it over` : 'it is right here', off: d <= 40 ? 'Your car is right here' : cash < TOW ? `It costs ${formatMoney(TOW)}` : this.tow ? 'Raju is already on his way' : null, fn: () => this.bring() });
    }
    if (v && !v.gone && !g.onFoot?.active) {
      const dmg = v.state.damage || 0, cost = this._repairCost();
      items.push({ label: 'Fix my car', sub: dmg > 0.02 ? formatMoney(cost) : 'nothing to fix', off: dmg <= 0.02 ? 'Your car is fine' : cash < cost ? `Repairs cost ${formatMoney(cost)}` : Math.hypot(v.state.vx, v.state.vz) > 2 ? 'Stop the car first' : null, fn: () => this.repair(cost) });
    }
    if (!items.length) items.push({ label: 'Nothing to do', off: 'No car to look at', fn: () => {} });
    this._screen('Raju, mechanic', items, () => this.home());
  }

  masks() {
    const g = this.game, m = this._masks(), items = [];
    const hint = m?.hint();
    if (hint) items.push({ label: `Nearest: ${hint.name}`, sub: `${hint.km.toFixed(1)} km · set the GPS`, fn: () => { const p = m.places.find((q) => q.name === hint.name && !m.found[q.id]); if (p) g.setGPS(p.x, p.z); g.resume(); g.ui.toast(`GPS set to ${hint.name}: the mask is beside the road near the centre`, '', 4); } });
    else items.push({ label: m ? 'All masks found!' : 'Drive around Kannur first', off: 'Nothing to find', fn: () => {} });
    const done = m ? Object.values(m.found).slice(-5).reverse() : [];
    for (const f of done) items.push({ label: f.place, sub: 'found', on: true, off: 'Already found', fn: () => {} });
    this._screen(`Masks, ${m?.count ?? 0} of ${m?.places.length ?? 50}`, items, () => this.home(), 'One mask in each of 50 towns');
  }

  radio() {
    const g = this.game, cur = g.audio.radioStation;
    const items = STATIONS.map((st, i) => ({ label: st.name, sub: st.genre || 'silence', color: st.color, on: i === cur, fn: () => {
      g.settings.audio.radio = g.audio.setRadioStation(i, false) ?? i; g.settings.save?.();
      this.radio(); g.ui.focusIdx = i; g.ui._focus();
    } }));
    this._screen('Radio', items, () => this.home(), 'N and , change the station while you drive');
    g.ui.focusIdx = cur; g.ui._focus();
  }

  // ------------------------------------------------------------------ mechanic
  repair(cost) {
    const g = this.game;
    g.save.addCash(-cost, 'repair');
    g.player.state.damage = 0;
    g.player.renderer?.repair?.();
    g.audio?.playEvent?.('purchase');
    g.resume();
    g.ui.toast(`Raju fixed your car: ${formatMoney(cost)}`, 'cash', 3);
  }

  // the car arrives a few seconds later on the nearest road, a little way along from you
  bring() {
    const g = this.game;
    g.save.addCash(-TOW, 'mechanic');
    this.tow = { t: 6 };
    g.resume();
    g.ui.toast('Raju is bringing your car', '', 3);
  }
  _deliver() {
    const g = this.game, w = g.world, v = g.player, f = g.focusState;
    if (!g.onFoot?.active || !v || v.gone) { g.save.addCash(TOW, 'refund'); g.ui.toast('Raju turned back: you have your car. Refunded.', '', 3); return; } // (back at the wheel before he came)
    const r = w.roadSpot(f.x, f.z, 6);
    if (!r) { g.ui.toast('Raju could not find a road near you', 'err', 3); g.save.addCash(TOW, 'refund'); return; }
    const fx = Math.sin(r.yaw), fz = Math.cos(r.yaw);
    let spot = null;
    for (const along of [10, -10, 16, -16, 6, -6, 22]) {
      const x = r.x + fx * along, z = r.z + fz * along;
      if (Math.hypot(x - f.x, z - f.z) > 4 && w.onCarriageway?.(x, z) !== false) { spot = { x, z }; break; }
    }
    spot ||= { x: r.x, z: r.z };
    v.place(spot.x, spot.z, r.yaw);
    g.audio?.playEvent?.('horn', { position: { x: spot.x, y: 0.5, z: spot.z } });
    g.ui.toast(`Your car is here${r.name ? ' on ' + r.name : ''}`, 'cash', 3);
  }

  // ------------------------------------------------------------------ the ride
  ride(o, fare) {
    const g = this.game;
    g.ui.clear();
    if (fare) g.save.addCash(-fare, 'auto-rickshaw');
    const foot = !!g.onFoot?.active;
    const f = g.focusState;
    this.trip = { o, foot, done: o.done, t: 0, fare, t0: performance.now(), from: { x: f.x, z: f.z, yaw: f.yaw || 0 } };
    const veil = this.veil = h('div', 'travel-veil', o.story ? `<div><span>${o.story}</span><b>${o.name}</b></div>` : `<div><span>${o.train ? 'By train to' : foot ? 'By auto to' : 'On the road to'}</span><b>${o.name}</b><small>${(o.d / 1000).toFixed(o.train ? 0 : 1)} km, ${formatMoney(fare)}</small></div>`);
    document.body.appendChild(veil);
    requestAnimationFrame(() => veil.classList.add('in'));
    g.state.mode = 'travel';
    g.audio.setPaused(true);
    document.getElementById('hud')?.classList.add('hidden');
    // set down on the town's centre now: the world streams round you while the screen is dark
    // (a car is held where it is until its ground is built; physics doesn't run during the ride)
    this._put(o.x, o.z, 0);
  }

  _put(x, z, yaw) {
    const g = this.game;
    if (this.trip.foot) {
      const s = g.onFoot.state; s.x = x; s.z = z; s.y = g.world.groundHeight?.(x, z, s.y) ?? s.y; s.yaw = yaw; s.vx = s.vz = 0; g.onFoot.camYaw = yaw;
    } else g.player.place(x, z, yaw);
  }

  update(dt) {
    const g = this.game;
    if (this.tow && g.state.mode === 'drive' && (this.tow.t -= dt) <= 0) { this.tow = null; this._deliver(); }
    const T = this.trip;
    if (!T || g.state.mode !== 'travel') { if (g.world?.hurry) g.world.hurry = false; return; }
    T.t += dt; g.world.hurry = T.t > 1;   // (the screen is dark by then: the town may be built as fast as it goes)
    const w = g.world, o = T.o;
    g.camera.position.set(o.x, (w.groundHeight?.(o.x, o.z) ?? 0) + 60, o.z + 40);
    g.camera.lookAt(o.x, 0, o.z);
    if (T.t < 1.2) return; // the fade
    // (the streets round it too, for a few seconds more: what drives there while they're still coming in ends up in each other)
    const known = w.groundKnown(o.x, o.z, 40); if (known && !T.back && performance.now() - T.t0 < 14000 && !w.groundKnown(o.x, o.z, 110)) return;
    const most = w.coming?.(o.x, o.z) ? TRIP_MAX * 3 : TRIP_MAX;   // (a slow computer still building the town isn't a lost connection: it turned back a few seconds before the town was there)
    if (known && w.groundShown && !w.groundShown(o.x, o.z) && performance.now() - T.t0 < most) return;   // (known, but not in the picture yet: one arrived on nothing)
    if (!known && performance.now() - T.t0 < most) return;
    // (the place never came in - the connection dropped: back where you set off from, the fare returned. Not on to
    // whatever road was loaded, which could be anywhere)
    if (!known && !T.back) {
      T.back = true; T.t0 = performance.now(); T.o = { ...T.from, name: o.name };
      this._put(T.from.x, T.from.z, T.from.yaw);
      return;
    }
    if (T.back) {
      this._put(T.from.x, T.from.z, T.from.yaw);
      if (T.fare) g.save.addCash(T.fare, 'refund');
      g.ui.toast(`No way through to ${o.name} just now${T.fare ? ': fare refunded' : ''}`, 'err', 4);
    }
    const r = T.back ? null : w.roadSpot(o.x, o.z, 5) || w.roadSpot(o.x, o.z, 7);
    if (r) {
      let x = r.x, z = r.z;
      if (T.foot) {
        const sx = Math.cos(r.yaw), sz = -Math.sin(r.yaw);
        spot: for (const off of [5, 7, 9, 4]) for (const side of [1, -1]) { const px = r.x + sx * off * side, pz = r.z + sz * off * side; if (w.offCarriageway(px, pz, 0.6) && !w.inWater(px, pz)) { x = px; z = pz; break spot; } }
      }
      this._put(x, z, r.yaw);
    }
    for (const c of [...(g.traffic?.cars || [])]) g.traffic.remove(c);   // (the traffic of where one was, or of a street half there)
    this.trip = null; g.world.hurry = false;
    g.state.mode = 'drive';
    g.audio.setPaused(false);
    document.getElementById('hud')?.classList.remove('hidden');
    if (!T.foot) g.camCtl.snap(g.player);
    else g.onFoot.camPos.set(g.onFoot.state.x - Math.sin(g.onFoot.state.yaw) * 4, g.onFoot.state.y + 2, g.onFoot.state.z - Math.cos(g.onFoot.state.yaw) * 4);
    g.audio?.playEvent?.('checkpoint');
    const veil = this.veil; this.veil = null;
    veil?.classList.remove('in'); setTimeout(() => veil?.remove(), 900);
    if (!T.back && !T.o.done) g.hud?.message?.(o.name, r?.name ? `${r.name}` : 'welcome', 3);
    T.done?.(!T.back);
  }
}
