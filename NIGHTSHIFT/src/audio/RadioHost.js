// Who talks on the air in Kerala, and when (what they say: story/Radio.js; their voices: Voice.js).
//   the hosts: over the first bars of the next song, now and then: which station it is, the hour, the rain, something on
//     their mind, an advert - or the news, which comes sooner when there's something about you in it;
//   the police: in a chase the control room tells its jeeps what to look for (your car, by its colour and kind), which way
//     you're going, how it's going; and the officer behind you has a loudspeaker.
// Nobody talks over the story: while somebody speaks to you the radio keeps quiet, and says it again after.
import * as THREE from 'three';
import { bus } from '../core/EventBus.js';
import { CARS, TRAFFIC_VEHICLES } from '../vehicles/VehicleCatalog.js';
import { ADS, COLOURS, CONTROL, CONTROL_ROOM, HAILER, HOST, HOSTS, KINDS, NEWS, READER, seen } from '../story/Radio.js';

const hyp = Math.hypot, NAMED = { red: 0, orange: 27, yellow: 50, green: 125, blue: 215, pink: 325 };
// what one would call it, over a wireless
export function colourName(hex) {
  const q = {}; new THREE.Color(hex).getHSL(q, THREE.SRGBColorSpace); const h = q.h * 360; if (q.l < 0.13 || (q.l < 0.2 && q.s < 0.35)) return 'black'; if (q.s < 0.14 || (q.l > 0.86 && q.s < 0.6)) return q.l > 0.72 ? 'white' : 'grey'; if (h > 12 && h < 48 && q.l < 0.42 && q.s < 0.75) return 'brown';
  let best = 'red', d = 999; for (const [n, x] of Object.entries(NAMED)) { const e = Math.min(Math.abs(h - x), 360 - Math.abs(h - x)); if (e < d) { d = e; best = n; } } return best;
}

export class RadioHost {
  constructor(game) {
    this.g = game; this.seq = []; this.now = null; this.fresh = []; this.used = new Map(); this.wait = 0; this.breakT = 0; this.songs = 0; this.hits = []; this.held = 0;
    this.P = { q: [], gap: 0, dirT: 0, hailT: 0, on: false };
    const did = (k) => this._heard(NEWS.did[k], k);
    bus.on('radio:tune', (e) => this._tuned(e));
    bus.on('story:pass', (e) => { if (NEWS.of[e.id]) this._heard(NEWS.of[e.id], e.id); });
    bus.on('police:escaped', (e) => { did(e.heat >= 3 ? 'escapedbig' : 'escaped'); this._control('lost', 3); }); bus.on('police:busted', () => { did('busted'); this._control('got', 3); this._hail('got', true); });
    bus.on('race:finished', (r) => { if (r.win) did('race'); }); bus.on('player:wasted', () => did('wasted')); bus.on('job:done', (e) => { if (e.kind === 'taxi' && e.streak > 1) did('taxi'); });
    // (six knocks in two minutes: that's news)
    bus.on('traffic:hit', () => { const t = game.state.time; this.hits = [...this.hits.filter((x) => t - x < 120), t]; if (this.hits.length >= 6) { this.hits = []; did('crash'); } });
    bus.on('police:pursuit', () => this._chase()); bus.on('police:heat', () => this._control('worse', 1)); bus.on('police:roadblock', () => this._control('block', 2)); bus.on('police:intercept', () => this._control('cut', 0)); bus.on('police:disabled', () => this._control('down', 1)); bus.on('police:cooldown', () => this._control('gone', 2)); bus.on('police:spotted', () => this._control('again', 2));
  }
  get kerala() { return !!this.g.world?.kerala; }
  get voice() { return this.g.voice; }
  // one of these, not the one before
  _any(L) { const u = this.used.get(L), M = L.length > 1 ? L.filter((x) => x !== u) : L, p = M[Math.floor(Math.random() * M.length)]; this.used.set(L, p); return p; }
  // something to be told of: soon, but not at once
  _heard(L, id) { if (!L || this.fresh.some((f) => f.id === id)) return; this.fresh.push({ id, p: this._any(L) }); if (this.fresh.length > 3) this.fresh.shift(); if (!(this.breakT > 0)) this.breakT = 22 + Math.random() * 25; }
  // whether the radio's on where you are
  get aboard() { const g = this.g; return !g.onFoot?.active || !!g.boatRide?.active; }
  get host() { const st = this.g.audio?.radioInfo?.station; return st && HOSTS[st.id] ? { ...HOSTS[st.id], L: HOST[HOSTS[st.id].id] } : null; }

  _tuned(e) {
    if (!this.kerala) return; this.stop(); const H = this.host; if (!H) return;
    if (!e.next) { if (Math.random() < 0.6) { this.seq = [[H, this._any(H.L.id)]]; this.wait = 1.6; } return; }
    this.songs++; const r = Math.random(), h = this.g.env?.hour ?? 12, rain = (this.g.env?.state?.rain || 0) > 0.3;
    if (this.fresh.length || r < 0.24) this._news(); else if (r < 0.46) this.seq = [[{ ...READER, id: null, ad: true }, this._any(ADS)], ...(Math.random() < 0.4 ? [[H, this._any(H.L.id)]] : [])];
    else if (r < 0.88) { const T = h < 4 || h >= 22 ? 'night' : h < 10 ? 'am' : h < 15 ? 'noon' : h >= 17 ? 'eve' : 'chat'; this.seq = [[H, this._any(H.L[rain && Math.random() < 0.6 ? 'rain' : Math.random() < 0.4 ? T : 'chat'])]]; }
    this.wait = 0.8;
  }
  _news() { const H = this.host; if (!H) return; const F = this.fresh.splice(0, 2).map((f) => [READER, f.p]); if (F.length < 2) F.push([READER, this._any(NEWS.any)]); this.seq = [[H, this._any(H.L.tonews)], [READER, this._any(NEWS.open)], ...F, [READER, NEWS.close[0]], [H, this._any(H.L.back)]]; this.breakT = 0; }
  stop() { this.now?.stop(); this.now = null; this.seq = []; this.g.audio?.setRadioTalk?.(0); }

  // ---- a chase
  _chase() {
    this.stop(); const g = this.g; this.P = { q: [], gap: 1.1, dirT: 9 + Math.random() * 5, hailT: 3.5, on: true, first: true }; if (!this.kerala) return;
    this.P.q.push([2, g.onFoot?.active ? this._any(CONTROL.foot) : this._car()]);
  }
  // what you're in, as they'd call it
  _car() {
    const v = this.g.player, t = v?.carId || '', c = CARS[t] || {}; const kind = /auto/.test(t) ? 'auto' : /bus/.test(t) ? 'bus' : /lorry|truck|tipper/.test(t) ? 'lorry' : c.bike || TRAFFIC_VEHICLES[t]?.bike || /scooter|commuter|bullet/.test(t) ? 'bike' : /scorpio|thar|bolero|jeep/.test(t) ? 'jeep' : 'car';
    const hex = this._paint(v), n = hex === null ? null : colourName(hex); return n && COLOURS[n] && KINDS[kind] ? seen(n, kind) : CONTROL.that[0];
  }
  // the colour it's painted: the paint itself, by the picture on it if there's one
  _paint(v) {
    const m = v?.renderer?.mats?.paint; if (!m?.color) return null; let c = m.color.clone();
    const im = m.map?.image; if (im && (im.width || im.videoWidth)) try { const k = (this._cv ||= Object.assign(document.createElement('canvas'), { width: 8, height: 8 })), x = k.getContext('2d', { willReadFrequently: true }); x.clearRect(0, 0, 8, 8); x.drawImage(im, 0, 0, 8, 8); const d = x.getImageData(0, 0, 8, 8).data; let r = 0, g = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 40) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; } if (n) c.multiply(new THREE.Color().setRGB(r / n / 255, g / n / 255, b / n / 255, THREE.SRGBColorSpace)); } catch { /* the paint alone */ }
    return c.getHex();
  }
  _control(k, how) { if (!this.kerala || !CONTROL[k]) return; const P = this.P; P.q = P.q.filter((q) => q[0] >= how); if (P.q.length < 2) P.q.push([how, this._any(CONTROL[k])]); if (how >= 3) { P.q = [P.q.at(-1)]; P.gap = 0.8; } }
  // the nearest of them after you, if it's near enough to shout
  _behind(far) { const f = this.g.focusState; let b = null, d = far; for (const u of this.g.police.units || []) { const s = u.vehicle?.state; if (!s || u.disabled || u.role === 'patrol') continue; const e = hyp(s.x - f.x, s.z - f.z); if (e < d) { d = e; b = u; } } return b; }
  _hail(k, any = false) {
    if (!this.kerala) return; const u = this._behind(any ? 60 : 38); if (!u) return false; const p = this._any(HAILER[k]); this.voice.say([[p[0], p[0], p[1]]], { who: 'officer', id: 'hail', name: this.g.minds?.lang === 'en' ? 'Police' : 'പോലീസ്', color: CONTROL_ROOM.color, how: 1, fx: 'horn', loud: 1.5, reach: [13, 120], at: () => { const s = u.vehicle?.state; return s ? { x: s.x, y: (s.y || 0) + 1.8, z: s.z } : null; } }); return true;
  }
  _police(dt) {
    const g = this.g, P = this.P, chase = g.police.state === 'pursuit', f = g.focusState; P.gap -= dt;
    if (chase) {
      if ((P.dirT -= dt) <= 0) { P.dirT = 17 + Math.random() * 10; const v = hyp(f.vx || 0, f.vz || 0); if (v > 9 && P.q.length === 0) { const e = -(f.vx || 0), n = f.vz || 0; P.q.push([0, CONTROL[Math.abs(e) > Math.abs(n) ? (e > 0 ? 'east' : 'west') : n > 0 ? 'north' : 'south'][0]]); } }
      if ((P.hailT -= dt) <= 0) { P.hailT = 9 + Math.random() * 9; if (!this.voice.main) { if (this._hail(g.onFoot?.active ? 'foot' : P.first ? 'first' : 'near')) P.first = false; else P.hailT = 2.5; } }
    }
    if (P.q.length && P.gap <= 0 && !this.voice.main && !this.voice.air) { P.q.sort((a, b) => b[0] - a[0]); this._air(CONTROL_ROOM, P.q.shift()[1], 'wireless'); P.gap = 5.5; }
  }

  _air(who, p, fx) { const S = this.g.settings, en = this.g.minds?.lang === 'en', ad = who.ad ? `ad${1 + (Math.max(0, ADS.indexOf(p)) % 2)}` : null; return this.voice.say([[p[0], p[0], p[1]]], { who: ad || who.id, onair: true, fx, how: 0.5, name: ad ? (en ? 'Advert' : 'പരസ്യം') : en ? who.en : who.name, color: who.color, loud: fx === 'radio' ? 0.72 * Math.min(1.25, (S.audio.music ?? 0.45) / 0.45) : 0.62 }); }
  update(dt, driving) {
    if (!this.kerala || !this.voice) return; const g = this.g, chase = g.police.state !== 'idle' && g.police.state !== undefined; if (driving && (chase || this.P.q.length)) this._police(dt);
    const on = driving && !chase && this.aboard && !!this.host && this.voice.on && g.audio.musicOn && (g.settings.audio.music ?? 1) > 0.01;
    if (!on) { if (this.now || this.seq.length) this.stop(); return; }
    // (somebody's talking to you: the radio can wait, and begins what it was saying again)
    const busy = !!this.voice.main || g.story?.speaking || !!g.talk?.open_ || !!g.races?.active;
    if (busy) { if (this.now && !this.now.over) { this.now.stop(); this.now = null; if (this.line) this.seq.unshift(this.line); g.audio.setRadioTalk(0); } if ((this.held += dt) > 25) this.seq = []; this.wait = Math.max(this.wait, 1.5); return; } this.held = 0;
    if (this.fresh.length && !this.seq.length && !this.now && (this.breakT -= dt) <= 0) this._news();
    if (this.now && !this.now.over) return; if (this.now) { this.now = null; this.wait = this.seq.length ? 0.35 : 0; } if (!this.seq.length) { g.audio.setRadioTalk(0); return; }
    g.audio.setRadioTalk(1); if ((this.wait -= dt) > 0) return; this.line = this.seq.shift(); this.now = this._air(this.line[0], this.line[1], 'radio'); if (this.seq[0] && this.seq[0][0].id) this.voice.ahead([[this.seq[0][1][0]]], { who: this.seq[0][0].id });
  }
}
