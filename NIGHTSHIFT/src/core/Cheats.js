// Cheat codes. The ` key (left of 1), or CHEAT CODES in the pause menu: type a code - in Manglish or in English - and Enter. The
// page lists them all, and a click does what typing does. Off while somebody else is in the world with you, and what changes your car or
// takes you elsewhere waits till a mission or a race is over. Nothing here (nor anything else in the game) can hurt a child.
import { sheet } from '../ui/Frame.js';
import * as THREE from 'three';
import { CARS, TRAFFIC_VEHICLES } from '../vehicles/VehicleCatalog.js';
import { Vehicle } from '../vehicles/Vehicle.js';
import { tunedParams } from '../vehicles/VehicleCatalog.js';
import { formatMoney } from './util.js';

const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const plain = (s) => String(s || '').normalize('NFKD').toUpperCase().replace(/[^A-Z0-9]/g, '');

// [code, other words for it, what it does, group]; a toggle has on: true
export const CODES = [
  ['PAISA', 'MONEY CASH', 'Rs 1,00,000 in your pocket', 'You'],
  ['AROGYAM', 'HEALTH HEAL REPAIR', 'You and your car as good as new', 'You'],
  ['VEERAN', 'GOD GODMODE INVINCIBLE', 'Nothing hurts you', 'You', true],
  ['THOKKU', 'AMMO GUNS WEAPONS', 'The pistol never runs out', 'You', true],
  ['OTTAM', 'FAST RUN SPRINT', 'You run twice as fast', 'You', true],
  ['CHAATTAM', 'JUMP SUPERJUMP', 'You jump on to roofs, and land safely', 'You', true],
  ['POLICEILLA', 'NOCOPS NOPOLICE NEVERWANTED', 'The police leave you alone', 'Police', true],
  ['KUTTAM', 'STAR WANTED HEAT', 'One star more', 'Police'],
  ['RAKSHA', 'CLEAR LOSECOPS NOSTARS', 'The chase is over', 'Police'],
  ['IRUMBU', 'IRON ARMOUR ARMOR TANK', 'Your car can\'t be dented', 'Car', true],
  ['VEGAM', 'NITRO BOOST NOS', 'Nitro without end, in any vehicle', 'Car', true],
  ['CHANDRAN', 'MOON GRAVITY LOWGRAVITY', 'As light as on the moon', 'World', true],
  ['PATHUKKE', 'SLOW SLOWMO SLOWMOTION', 'Slow motion', 'World', true],
  ['VEYIL', 'SUN SUNNY CLEARSKY', 'The sun comes out', 'World'],
  ['MAZHA', 'RAIN MONSOON', 'Rain', 'World'],
  ['IDIMAZHA', 'STORM THUNDER', 'A thunderstorm', 'World'],
  ['MANJU', 'FOG MIST', 'Fog', 'World'],
  ['PULARI', 'MORNING DAWN', 'Seven in the morning', 'World'],
  ['PAKAL', 'DAY NOON', 'Noon', 'World'],
  ['SANDHYA', 'EVENING DUSK SUNSET', 'Half past six in the evening', 'World'],
  ['RAATHRI', 'NIGHT MIDNIGHT', 'Eleven at night', 'World'],
  ['VAZHIKAALI', 'NOTRAFFIC EMPTY', 'Empty roads', 'World', true],
  ['THIRAKKU', 'TRAFFIC RUSH RUSHHOUR', 'Rush hour all day', 'World', true],
  ['JAYAM', 'WIN PASS SKIPMISSION', 'The mission you\'re on is passed', 'Story'],
  ['NIRTHU', 'STOP OFF NOCHEATS', 'All cheats off', 'Story'],
];
// a word for each vehicle; the names in the garage work too
const CAR_WORDS = { auto: 'AUTO RICKSHAW', m800: 'MARUTI M800', dzire: 'DZIRE SWIFT', brezza: 'BREZZA', ertiga: 'ERTIGA', scorpio: 'SCORPIO', bolero: 'BOLERO', thar: 'THAR', minitruck: 'ACE TATAACE', lorry: 'LORRY TRUCK', ksrtc: 'KSRTC AANAVANDI', pvtbus: 'BUS PRIVATEBUS', scooter: 'SCOOTER', scooty: 'SCOOTY ACTIVA', commuter: 'SPLENDOR COMMUTER', streetbike: 'PULSAR', bullet: 'BULLET ENFIELD',
  bmw_m3_e30: 'E30 M3', subaru_wrx_sti_gc8: 'WRX SUBARU IMPREZA', mazda_rx7_fd: 'RX7', porsche_930_turbo: '930 PORSCHE', nissan_skyline_r34: 'SKYLINE R34', toyota_supra_mk4: 'SUPRA', honda_nsx_na1: 'NSX', bmw_m4_f82: 'M4', nissan_gtr_r35: 'GTR R35', chevrolet_corvette_c8: 'CORVETTE C8', porsche_911_gt3: 'GT3', audi_r8_v10: 'R8 AUDI', ferrari_f40: 'F40 FERRARI', mclaren_senna: 'SENNA MCLAREN', lamborghini_centenario: 'CENTENARIO', lamborghini_huracan_tt: 'HURACAN LAMBO LAMBORGHINI',
  harley_iron_883: 'HARLEY IRON883', kawasaki_zx6r: 'ZX6R NINJA', yamaha_r1: 'R1 YAMAHA', bmw_s1000rr: 'S1000RR', suzuki_hayabusa: 'HAYABUSA BUSA', ducati_panigale_v4r: 'PANIGALE DUCATI', kawasaki_ninja_h2: 'H2 NINJAH2' };

export class Cheats {
  constructor(game) {
    this.g = game; this.on = {}; this.time = 1; this._build();
    addEventListener('keydown', (e) => {
      const T = e.target?.tagName; if (T === 'INPUT' || T === 'SELECT' || T === 'TEXTAREA' || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'Backquote' && this.g.state.mode === 'drive') { e.preventDefault(); this.ask(); return; }
    });
  }
  get towns() { return this._towns ||= (this.g.keralaOverview?.index?.places || []).filter((p) => p[0] === 'city' || p[0] === 'town').map((p) => ({ name: p[1], key: plain(p[1]), x: -p[3], z: p[4] })); }

  _build() {
    const f = this.bar = h('form', 'cheatbar hidden'); this.inp = h('input'); Object.assign(this.inp, { type: 'text', maxLength: 40, autocomplete: 'off', spellcheck: false, placeholder: 'Cheat code…  PAISA, MAZHA, SUPRA, a town' }); this.inp.setAttribute('aria-label', 'Cheat code');
    this.hint = h('small'); f.append(this.inp, this.hint); (document.getElementById('app') || document.body).appendChild(f);
    f.addEventListener('submit', (e) => { e.preventDefault(); const t = this.inp.value; this.close(); if (t.trim()) this.enter(t); });
    f.addEventListener('keydown', (e) => { if (e.code === 'Escape' || e.code === 'Backquote') { e.preventDefault(); this.close(); } e.stopPropagation(); }); f.addEventListener('keyup', (e) => e.stopPropagation());
    this.inp.addEventListener('input', () => { const L = this.like(this.inp.value).slice(0, 4); this.hint.textContent = L.map((q) => `${q.code} · ${q.what}`).join('     '); }); this.inp.addEventListener('blur', () => setTimeout(() => this.close(), 120));
  }
  ask() { this.g.input.down.clear(); this.bar.classList.remove('hidden'); this.inp.value = ''; this.hint.textContent = ''; this.g.input.release(); this.asking = true; setTimeout(() => this.inp.focus({ preventScroll: true }), 30); }
  close() { if (!this.asking) return; this.asking = false; this.bar.classList.add('hidden'); this.inp.blur(); this.g.input.recapture(); }

  /** Everything that can be entered: { code, words, what, group, toggle, car, town }. */
  all() {
    return this._all ||= [...CODES.map(([code, words, what, group, toggle]) => ({ code, words: words.split(' '), what, group, toggle })),
      ...Object.entries(CAR_WORDS).filter(([id]) => CARS[id] || TRAFFIC_VEHICLES[id]).map(([id, w]) => ({ code: w.split(' ')[0], words: [...w.split(' ').slice(1), plain((CARS[id] || TRAFFIC_VEHICLES[id]).name)], what: (CARS[id] || TRAFFIC_VEHICLES[id]).name, group: 'Vehicles', car: id }))];
  }
  like(text) { const k = plain(text); if (!k) return []; return [...this.all().filter((q) => q.code.startsWith(k) || q.words.some((w) => w.startsWith(k))), ...this.towns.filter((t) => t.key.startsWith(k)).map((t) => ({ code: t.key, what: `go to ${t.name}`, town: t }))]; }
  find(text) { const k = plain(text), t = k.replace(/^(GOTO|GO|TELEPORT|POKU)(?=.{3})/, ''); return this.all().find((q) => q.code === k || q.words.includes(k)) || this.towns.filter((q) => q.key === k || q.key === t).map((q) => ({ code: q.key, town: q }))[0] || null; }

  /** Enter a code. Returns what is said about it, or null if there is no such code. */
  enter(text) {
    const g = this.g, c = this.find(text), say = (m, k = 'cash') => { if (this.note?.isConnected) { this.note.textContent = m; this.note.className = `cheat-said ${k}`; } else g.ui.toast(m, k, 3); return m; };
    if (!c) { say(`No such code: ${String(text).slice(0, 24)}`, 'err'); return null; }
    if (g.net?.remotes?.size && c.code !== 'NIRTHU') return say('Somebody else is here with you: no cheats now', 'err');
    g.audio?.playEvent('checkpoint'); if (c.car) { this.give(c.car); return c.what; } if (c.town) { this.go(c.town); return c.town.name; }
    if (c.toggle) { const on = this.on[c.code] = !this.on[c.code]; if (on && c.code === 'VAZHIKAALI') this.on.THIRAKKU = false; if (on && c.code === 'THIRAKKU') this.on.VAZHIKAALI = false; this._set(c.code, on); return say(`${c.code}: ${on ? c.what : 'off'}`); }
    const m = this._do(c.code); return say(m || `${c.code}: ${c.what}`);
  }
  _set(code, on) {
    const g = this.g; this.time = this.on.PATHUKKE ? 0.35 : 1;
    if (code === 'POLICEILLA' && on) g.police.clearAll(); if (code === 'VEERAN' && on) g.onFoot.heal();
    if (code === 'IRUMBU' && on) this._mend(); if (code === 'VAZHIKAALI' && on) for (const c of [...g.traffic.cars]) if (c.state === 'drive' && Math.hypot(c.x - g.focusState.x, c.z - g.focusState.z) > 25) g.traffic.remove(c);
  }
  _mend() { const p = this.g.player; p.state.damage = 0; p.renderer.repair?.(); p.renderer.setDamageLook?.(0); }
  _do(code) {
    const g = this.g, W = { VEYIL: 'clear', MAZHA: 'heavy', IDIMAZHA: 'storm', MANJU: 'fog' }[code], H = { PULARI: 7, PAKAL: 12, SANDHYA: 18.5, RAATHRI: 23 }[code];
    if (W) { g.env.setWeather(W); g.weatherT = 600; return null; }
    if (H !== undefined) { if (g.env.mode !== 'cycle') g.env.setTimeMode('cycle'); g.env.hour = H; g.env.envCanvasKey = ''; return null; }
    if (code === 'PAISA') { g.save.addCash(100000, 'cheat'); return `${formatMoney(100000)} more`; }
    if (code === 'AROGYAM') { if (!g.onFoot.dead) g.onFoot.heal(); this._mend(); g.player.state.nitro = 1; return null; }
    if (code === 'KUTTAM') { if (this.on.POLICEILLA) return 'The police leave you alone (POLICEILLA is on)'; const n = Math.min(5, (g.police.heat || 0) + 1); g.police.startPursuit(n, 'cheat'); return `${n} star${n > 1 ? 's' : ''}`; }
    if (code === 'RAKSHA') { g.police.clearAll(); return null; }
    if (code === 'JAYAM') { const S = g.story; if (!S?.active) return 'You\'re not on a mission'; if (S.active.m.prologue) S.skipPrologue(); else S.pass(); return null; }
    if (code === 'NIRTHU') { for (const k of Object.keys(this.on)) this.on[k] = false; this.time = 1; return null; } return null;
  }
  _busy() { const g = this.g; return g.story?.active ? 'Finish the mission first' : g.races?.active ? 'Finish the race first' : g.interiors?.active ? 'Go outside first' : g.boatRide?.active ? 'Get off the boat first' : g.onFoot.dead || g.state.mode !== 'drive' ? 'Not now' : g.onFoot.inter?.busy || g.onFoot.seq || g.onFoot.climb ? 'One moment: try again' : null; }

  // a vehicle: beside you if you're on foot; in place of the one you're driving if you're at the wheel
  async give(id) {
    const g = this.g, def = CARS[id] || TRAFFIC_VEHICLES[id], no = this._busy(); if (no) { g.ui.toast(no, 'err', 2.5); return null; }
    if (!g.lib.has(id)) { g.ui.toast(`${def.name}…`, '', 2); await g.lib.load([id], 1); } if (this._busy() || !g.lib.has(id)) return null;
    const of = g.onFoot, walk = of.active, s = walk ? of.state : g.player.state, at = walk ? this._room(s, def.params) : { x: s.x, z: s.z, yaw: s.yaw };
    let v = CARS[id] ? null : of._make({ type: id, id: (Math.random() * 1e6) | 0, color: new THREE.Color(0xb8bcc2) });
    if (!v) { v = new Vehicle({ carId: id, params: CARS[id] ? tunedParams(id, g.save.data.cars[id]?.upgrades || {}) : { ...def.params }, world: g.world, lib: g.lib, role: 'player', carType: def.carType, renderOpts: { headlights: g.preset.headlightSpots, shadow: g.preset.shadows !== 'off' && g.preset.shadows !== 'still', lodDistance: 1e9 } }); v.renderer.applyCustom(g.save.data.cars[id]?.custom || {}); v.renderer.enableDents?.(); }
    g.scene.add(v.renderer.group); v.place(at.x, at.z, at.yaw); v.stolen = false; v.state.nitro = 1;
    if (walk) { of._park(v); v.sync?.(0, g.camera.position, g.env.state); g.ui.toast(`${def.name}: there it is`, 'cash', 2.5); return v; }
    const old = g.player, q = old.state; of.inter?._detach(); of.inter?.release(); g.player = v; Object.assign(v.state, { vx: q.vx, vz: q.vz, yawRate: 0 }); const k = of.parked.indexOf(old); if (k >= 0) of.parked.splice(k, 1); old.dispose();
    if (of.human) of.inter.seatInstant(v);   /* (a motorbike too: one's own body stayed where the car's seat had been, hanging in the air before it) */
    g.camCtl.snap(v); g.ui.toast(def.name, 'cash', 2.5); return v;
  }
  // room for it near you: level, nothing solid, no other car
  _room(s, p) {
    const g = this.g, L = (p.length || (p.wheelBase || 2.5) * 1.6) / 2 + 0.4, W = 1.3, tmp = [], ok = (x, z, a) => {
      const y = g.world.groundHeight(x, z); if (Math.abs(y - s.y) > 1.2) return false; const r = L + 0.5;
      if (g.world.collision.query(x - r, z - r, x + r, z + r, tmp).some((c) => c.kind !== 'none' && !c.off && !c.broken && c.h > y + 0.25 && [-1, -0.5, 0, 0.5, 1].some((u) => { const px = x + Math.sin(a) * L * u, pz = z + Math.cos(a) * L * u, dx = px - c.cx, dz = pz - c.cz; return Math.abs(dx * c.cos - dz * c.sin) < c.hx + W && Math.abs(dx * c.sin + dz * c.cos) < c.hz + W; }))) return false;
      return ![...g.traffic.cars, g.player.state, ...g.onFoot.parked.map((v) => v.state)].some((c) => Math.hypot(c.x - x, c.z - z) < L + 2.6); };
    for (const d of [4.5, 6, 8, 11, 15]) for (let i = 0; i < 12; i++) { const a = (s.yaw || 0) + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * Math.PI / 6, x = s.x + Math.sin(a) * d, z = s.z + Math.cos(a) * d; for (const b of [(s.yaw || 0) + Math.PI / 2, s.yaw || 0]) if (ok(x, z, b)) return { x, z, yaw: b }; }
    return g._laneSpot(s.x, s.z);
  }

  // to a town: the map there is made first, then you're on its nearest road, in your car
  go(t) {
    const g = this.g, no = this._busy(); if (no) { g.ui.toast(no, 'err', 2.5); return false; }
    if (g.onFoot.active) g.onFoot.enter({ kind: 'own', ref: g.player }, true);
    g.police.clearAll(); g.player.place(t.x, t.z, 0); g.world.prioritize?.([{ x: t.x, z: t.z }]); this.trip = { ...t, t: 0 }; g.hud.message(t.name, '', 2.5); return true;
  }
  update(dt) {
    const g = this.g, on = this.on;
    if (this.trip) { const T = this.trip; T.t += dt; const p = g.player.state; if ((g.world.groundShown ? g.world.groundShown(T.x, T.z) : g.world.tileAt?.(T.x, T.z)?.ready) || T.t > 25) { const q = g.world.roadSpot?.(T.x, T.z, 4) || g._laneSpot(T.x, T.z); if (q) { g.player.place(q.x, q.z, q.yaw || 0); g.camCtl.snap(g.player); this.trip = null; } else if (T.t > 25) this.trip = null; } else { p.vx = p.vz = 0; } }
    if (on.THOKKU && g.onFoot.pistol) { g.onFoot.pistol.reserve = 96; g.onFoot.pistol.mag = Math.max(g.onFoot.pistol.mag, 12); }
    if (on.VEGAM) g.player.state.nitro = 1; if (on.IRUMBU) g.player.state.damage = 0;
    if (on.POLICEILLA && g.police.state !== 'idle') g.police.clearAll();
    if (on.VAZHIKAALI) g.traffic.density = 0; else if (on.THIRAKKU) g.traffic.density = 1.6;
    g.player.physics.gravK = on.CHANDRAN ? 0.2 : 1;
  }

  // ---- the page behind the pause menu
  page(ui, back) {
    ui.clear(); ui._paused?.(); const { box } = sheet(ui, 'cheats', { sub: '', cls: 'cheats', back, keys: [['`', 'type one while you play']] });
    const row = h('form', 'cheat-in'), inp = h('input', 'field'); Object.assign(inp, { type: 'text', maxLength: 40, autocomplete: 'off', placeholder: 'A code, a car or a town' }); const go = h('button', 'btn primary', 'Use it'); go.type = 'submit'; row.append(inp, go); this.note = h('div', 'cheat-said', 'Type one, or press it below.'); box.append(row, this.note);
    const list = h('div', 'cheat-list'), draw = () => { list.replaceChildren(); let gr = ''; for (const c of this.all()) { if (c.group !== gr) { gr = c.group; list.append(h('h2', 'cheat-sep', gr)); } const b = h('button', `cheat${c.toggle && this.on[c.code] ? ' on' : ''}`); b.type = 'button'; b.append(h('b', '', c.code), h('span', '', c.what)); if (c.toggle) b.append(h('i', '', this.on[c.code] ? 'On' : 'Off')); b.onclick = () => use(c); list.append(b); } list.append(h('h2', 'cheat-sep', 'Towns'), h('p', 'cheat-note', `Type a town's name to go there: ${this.towns.slice(0, 9).map((t) => t.name).join(', ')}…`)); };
    // (what puts you somewhere or into something is seen at once: back to the game)
    const use = (c) => { const leave = c.car || c.town || c.code === 'JAYAM' || c.code === 'KUTTAM'; if (leave) this.g.resume(); this.enter(c.code); if (!leave) draw(); };
    row.addEventListener('submit', (e) => { e.preventDefault(); const c = this.find(inp.value); if (!c) { this.enter(inp.value || '?'); inp.select(); return; } inp.value = ''; use(c); }); row.addEventListener('keydown', (e) => { if (e.code !== 'Escape') e.stopPropagation(); });
    draw(); box.append(list); ui._menuNav([], back); if (!document.documentElement.classList.contains('touch')) inp.focus({ preventScroll: true });
  }
}
