// When everything opens and shuts. Each shop has a keeper with a life of their own: so it opens at its own time (the tea stall before six, the jeweller at ten), some shut for lunch or for Friday prayers, most
// on Sundays, a barber's on Tuesdays - and now and then it stays shut because the keeper's ill, there's a wedding or a death in the family, a brother's coming home from the Gulf, or they've gone for ten minutes to
// the bank; then there's a note on the shutter. Worked out from the shop and the day alone, so it's the same whenever one asks. Offices, schools, post offices and libraries keep theirs; hospitals, the police and the
// fire station never shut. The shutter is rolled down on the street's own drawing (kerala/ShopSigns.js, aShut) for every shop in sight; one that's shut can't be walked into (world/StreetShops.js, Interiors.js).
import * as THREE from 'three';
import { hash, dice } from './Town.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// from, to, the days it's shut (0: Sunday) and how many of ten keep those, a break in the middle: [from, to, how many of ten]
const T = { tea: [5.7, 20.6, [], 0], hotel: [7, 22, [], 0], bakery: [8, 21.6, [], 0], veg: [7, 20.6, [], 0], fish: [6.6, 19.6, [], 0, [12.8, 16, 9]], medical: [8.3, 22, [], 0], stores: [7.6, 21, [0], 2], sacks: [9, 18.6, [0], 10, [13, 14, 4]], cloth: [9.6, 20.4, [0], 7], gold: [9.9, 19.6, [0], 9], mobile: [9.6, 20.5, [0], 5], hardware: [9, 18.8, [0], 9, [13, 14, 3]], office: [9.5, 17.6, [0], 10, [13, 14, 6]], fancy: [9.6, 20.4, [0], 5], tailor: [9.5, 19.5, [0], 9, [13, 14, 4]],
  studio: [9.5, 19.6, [0], 8], electric: [9, 19.5, [0], 9], shoes: [9.6, 20.4, [0], 6], books: [9.2, 19.4, [0], 9], wood: [9.6, 19.4, [0], 9], tyres: [8.6, 19, [0], 9], saloon: [8, 20.6, [2], 9],
  hospital: null, police: null, fire: null, school: [8.6, 16.6, [0, 6], 10], post: [9, 17, [0], 10], government: [10, 17, [0], 10, [13.2, 14, 6]], cinema: [10, 23.9, [], 0], library: [9, 20, [1], 10, [13, 15, 10]], hall: [8, 22, [], 0] };
export const WHY = {
  night: ['കട അടച്ചു', 'Closed for the day.'], early: ['ഇന്ന് നേരത്തെ അടച്ചു', 'Shut early today.'], late: ['ഇന്ന് വൈകിയേ തുറക്കൂ', 'Opening late today.'], weekly: ['ഇന്ന് അവധി', 'Shut today, as every week.'], lunch: ['ഊണിന് പോയി', 'Gone for lunch.'], friday: ['ജുമുഅ നമസ്കാരം', 'At Friday prayers.'],
  ill: ['സുഖമില്ല. കട അവധി', 'The keeper is ill.', 1], wedding: ['കുടുംബത്തിൽ കല്യാണം. കട അവധി', 'A wedding in the family.', 1], death: ['മരണം മൂലം അവധി', 'Closed for a death in the family.', 1], hospital: ['ആശുപത്രിയിലാണ്. കട അവധി', 'At the hospital with somebody of the family.', 1], gulf: ['എയർപോർട്ടിൽ പോയി. നാളെ തുറക്കും', 'Gone to the airport: a brother home from the Gulf.', 1], feast: ['ഉത്സവം. ഇന്ന് അവധി', 'Shut for the festival.', 1],
  trip: ['കുടുംബയാത്ര. കട അവധി', 'Away with the family.', 1], admission: ['മകളുടെ അഡ്മിഷന് പോയി', "Gone about a daughter's admission.", 1], stock: ['സ്റ്റോക്കെടുപ്പ്. ഇന്ന് അവധി', 'Stocktaking today.', 1], bank: ['ബാങ്കിൽ പോയി. ഉടനെ വരും', 'Gone to the bank. Back soon.', 1], tea: ['ചായ കുടിക്കാൻ പോയി. ഉടനെ വരും', 'Gone for a tea. Back soon.', 1], school: ['കുട്ടിയെ വിളിക്കാൻ പോയി. ഉടനെ വരും', 'Fetching the child from school. Back soon.', 1], unwell: ['സുഖമില്ല. വീട്ടിൽ പോയി', 'Unwell, and gone home.', 1],
};
/** Whose shop it is, as far as its hours go: { from, to, off: [days], gap: [a, b] | null, faith } */
export function keeperOf(kind, key) {
  const q = T[kind]; if (!q) return null; const R = dice(hash(`${key}~hours`)), small = R(), o = kind === 'school' || kind === 'post' || kind === 'government'; const j = (k) => (o ? 0 : Math.round((R() - 0.5) * 2 * k * 4) / 4);   // (to the quarter of an hour, as people open)
  const k = { from: q[0] + j(0.6), to: q[1] + j(0.7), off: R() * 10 < q[3] ? q[2] : [], gap: q[4] && R() * 10 < q[4][2] ? [q[4][0], q[4][1]] : null, faith: small < 0.36 ? 'm' : small < 0.5 ? 'c' : 'h', public: o || kind === 'library' || kind === 'hall' || kind === 'cinema' }; k.all = kind === 'medical' && R() < 0.12; return k;
}
/** That day's hours: { L: [[from, to], ...], why: [[from, to, reason], ...] } */
export function dayOf(kind, key, day) {
  const k = keeperOf(kind, key); if (!k || k.all) return { L: [[0, 24]], why: [] }; const wd = ((day % 7) + 7) % 7; if (k.off.includes(wd) || (k.public && wd === 6 && kind !== 'cinema' && kind !== 'hall' && Math.floor((day % 28) / 7) === 1)) return { L: [], why: [[0, 24, 'weekly']] };   // (the second Saturday: no office works)
  let a = k.from, b = k.to; const why = [], cut = []; if (!k.public) {
    // ill some days running, once in a while; the other reasons a day at a time
    const s = hash(`${key}~luck`), block = Math.floor((day + (s % 11)) / 11), B = dice(s ^ Math.imul(block + 3, 0x9e3779b1)), at = (day + (s % 11)) - block * 11, sick = B() < 0.2, from = Math.floor(B() * 9), n = 1 + Math.floor(B() * 2.6); if (sick && at >= from && at < from + n) return { L: [], why: [[0, 24, 'ill']] };
    const R = dice(s ^ Math.imul(day + 1, 0x85ebca6b)), u = R(), v = R(); if (u < 0.03) return { L: [], why: [[0, 24, R.pick(['wedding', 'wedding', 'hospital', 'gulf', 'feast', 'trip', 'admission', 'stock', 'death'])]] };
    if (u < 0.07) { why.push([a, a + 1 + v, 'late']); a += 1 + v; } else if (u < 0.1) { const c = Math.max(a + 3, b - 1.5 - v * 2); why.push([c, b, v < 0.5 ? 'unwell' : 'early']); b = c; }
    if (R() < 0.3) { const t = clamp(a + 1 + R() * (b - a - 3), a + 0.5, b - 1), w = R(); cut.push([t, t + 0.18 + R() * 0.25, t > 15.4 && t < 16.4 ? 'school' : w < 0.4 && t > 10 && t < 15.5 ? 'bank' : 'tea']); }
    if (k.faith === 'm' && wd === 5 && kind !== 'medical') cut.push([12.5, 13.6, 'friday']);
  }
  if (k.gap && k.gap[0] > a + 0.5 && k.gap[1] < b - 0.5) cut.push([...k.gap, 'lunch']); cut.sort((p, q) => p[0] - q[0]); const L = []; let t = a; for (const c of cut) { if (c[1] <= t || c[0] >= b) continue; if (c[0] > t + 0.05) L.push([t, c[0]]); why.push(c); t = Math.max(t, c[1]); } if (b > t) L.push([t, b]); return { L, why };
}
/** Is it open at that hour? { open, till (it shuts at), next: [days on, hour] it opens, why: which reason (WHY) } */
export function openAt(kind, key, day, h, D = dayOf(kind, key, day)) {
  for (const [a, b] of D.L) if (h >= a && h < b) return { open: true, till: b }; const w = D.why.find((q) => h >= q[0] && h < q[1])?.[2] || 'night'; for (const [a] of D.L) if (a > h) return { open: false, why: w, next: [0, a] };
  for (let i = 1; i < 12; i++) { const N = dayOf(kind, key, day + i); if (N.L.length) return { open: false, why: w, next: [i, N.L[0][0]] }; } return { open: false, why: w, next: null };
}
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const clock = (h) => { let m = Math.round(h * 12) * 5; const H = Math.floor(m / 60) % 24; m %= 60; return `${H % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${H < 12 ? 'AM' : 'PM'}`; };
/** what one reads at the door: { ml, en, when, note } */
export function sayShut(q, day) { const w = WHY[q.why] || WHY.night, n = q.next, when = !n ? '' : `Opens ${n[0] === 0 ? '' : n[0] === 1 ? 'tomorrow ' : `on ${DAYS[(((day + n[0]) % 7) + 7) % 7]} `}at ${clock(n[1])}`; return { ml: w[0], en: w[1], when, note: !!w[2] }; }

const ROLL = 3.4;   // s: a shutter down, or up
export class Hours {
  constructor(game) { this.game = game; this.moving = new Set(); this.t = 0; this.i = 0; this.stats = { open: 0, shut: 0 }; this.notes = new Map(); this.off = false; }
  get day() { return this.game.life?.day ?? 2; }
  get hour() { return this.game.env?.hour ?? 12; }
  // (somewhere the story sends you to is open, whatever the hour: nobody waits till ten for a mission)
  _needed(x, z) { const S = this.game.story, t = S?.active || S?.running ? S.target : null; return !!t && Math.hypot(t.x - x, t.z - z) < 40; }
  kindOf(S) { return S.front ||= this.game.interiors.street.frontOf(S); }
  // (a front and its show window round the corner are the same shop's)
  keyOf(S) { return S.hk ||= (S.of.all.find((q) => q.i === S.i) || S).key; }
  /** the shop S now; its day's hours are kept */
  state(S) { const d = this.day; if (S.hd !== d) { S.hd = d; S.hq = dayOf(this.kindOf(S), this.keyOf(S), d); } return openAt(this.kindOf(S), this.keyOf(S), d, this.hour, S.hq); }
  place(E) { const k = E.place.kind === 'office' ? 'government' : E.place.kind; return T[k] ? openAt(k, E.key, this.day, this.hour) : { open: true, till: 24 }; }
  /** whether one gets in at a school's, an office's, a library's door: open, or you're in there, or the story sends you */
  opened(E) { return this.off || this.place(E).open || this.game.interiors.active?.D?.E === E || this._needed(E.x, E.z); }
  _busy(S) { const I = this.game.interiors; return I.active?.D?.shop === S || (I.ready?.D?.shop === S && I.ready.D.d2 < 2.5) || I.street.folk.go?.some((v) => v.S === S && !v.out); }
  update(dt) {
    const g = this.game; if (!g.world?.kerala || !g.interiors?.street) return; const f = g.focusState; this.t -= dt;
    // a tile's shops at a time, and each looked at every few seconds
    if (this.t <= 0 && f) {
      const L = [...(g.world.tiles?.values() || [])].filter((t) => t.ready && t.shopList?.length && t.boardsAt); if (L.length) { const t = L[this.i++ % L.length]; this.t = Math.max(0.12, 1.6 / L.length); for (const S of t.shopList) { if (S.shut) continue; const q = this.off ? { open: true } : this.state(S), shut = !q.open && !this._needed(S.x, S.z); if (shut === !!S.closed) continue; if (shut && this._busy(S)) { S.closing = true; continue; }
        S.closed = shut; S.closing = false; const d = Math.hypot(S.x - f.x, S.z - f.z); if (d < 130 && S.seen) { this.moving.add(S); if (d < 45) g.audio?.playEvent?.('shutter', { intensity: 0.6, position: { x: S.x, y: S.floor + 1, z: S.z } }); if (shut) this._home(S); } else { S.sk = shut ? 1 : 0; this._draw(S); } } for (const S of t.shopList) S.seen = true; } else this.t = 0.5;
    }
    for (const S of this.moving) { const to = S.closed ? 1 : 0; S.sk = to ? Math.min(1, (S.sk || 0) + dt / ROLL) : Math.max(0, (S.sk || 0) - dt / ROLL); this._draw(S); if (S.sk === to) this.moving.delete(S); }
    this._notes(f, dt);
  }
  _draw(S) { const a = S.t.boardsAt?.[S.chunk]?.geometry.attributes.aShut; if (!a?.array) return; const v = Math.round((S.sk || 0) * 255); if (a.array[S.from * 2] === v) return; const h = (S.hue ??= hash(this.keyOf(S)) % 256); for (let i = S.from; i < S.from + S.count; i++) { a.array[i * 2] = v; a.array[i * 2 + 1] = h; } a.addUpdateRange(S.from * 2, S.count * 2); a.needsUpdate = true; }
  // its keeper comes out as the shutter comes down, and goes home
  _home(S) {
    const g = this.game, P = g.peds, w = S.folk?.find((q) => q.i === undefined)?.who || S.keeper?.who; if (!P || !w || P.peds.length > P.max + 5) return; const x = S.x + S.nx * 1.1 + S.nz * 0.6, z = S.z + S.nz * 1.1 - S.nx * 0.6, q = P.layout.pedNear?.(x, z, 16, 1)?.[0]?.g; if (!q) return; const n = P.peds.length; P._spawnLook(w); const p = P.peds[P.peds.length - 1]; if (P.peds.length <= n) return;
    p.x = x; p.z = z; p.yaw = Math.atan2(-S.nx, -S.nz); p.seg = null; p.board = { path: [{ x: x + S.nx * 0.7, z: z + S.nz * 0.7 }], seg: q, free: true }; p.keeperOf = S.key;
  }
  // The notes on the shutters near you, where there's a reason written down: paper, stuck on with tape
  _notes(f, dt) {
    this.nt = (this.nt || 0) - dt; if (this.nt > 0 || !f) return; this.nt = 0.7; const want = new Set(), g = this.game; for (const S of g.interiors.street.near(f.x, f.z, 26)) { if (!S.closed || S.sk < 1 || S.shut) continue; const q = this.state(S); if (!q.open && WHY[q.why]?.[2] && want.size < 6) { want.add(S); const k = `${q.why}`; const m = this.notes.get(S); if (m && m.userData.k === k) continue; if (m) this._unnote(S); this.notes.set(S, this._note(S, k)); } } for (const S of [...this.notes.keys()]) if (!want.has(S)) this._unnote(S);
  }
  _unnote(S) { const m = this.notes.get(S); if (m) { this.game.scene.remove(m); this.notes.delete(S); } }
  _note(S, k) {
    const M = (this.paper ||= new Map()); let mat = M.get(k); if (!mat) { const c = document.createElement('canvas'); c.width = 512; c.height = 360; const x = c.getContext('2d'), R = dice(hash(k)); x.fillStyle = '#f3efe2'; x.fillRect(0, 0, 512, 360); x.strokeStyle = 'rgba(70,100,170,0.25)'; for (let y = 60; y < 350; y += 34) { x.beginPath(); x.moveTo(0, y); x.lineTo(512, y); x.stroke(); } x.fillStyle = 'rgba(190,180,140,0.7)'; x.fillRect(200, 0, 110, 26); x.fillStyle = R() < 0.5 ? '#1b2f7a' : '#1d1d22'; x.textAlign = 'center'; const words = WHY[k][0].split(/(?<=\.) /); x.font = 'bold 56px "Nirmala UI","Noto Sans Malayalam",Kartika,sans-serif'; words.forEach((w, i) => { x.save(); x.translate(256, 118 + i * 82); x.rotate((R() - 0.5) * 0.05); x.fillText(w, 0, 0, 470); x.restore(); }); x.font = 'italic 30px "Segoe Print","Comic Sans MS",cursive'; x.fillText(WHY[k][1], 256, 320, 480); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; mat = new THREE.MeshStandardMaterial({ name: 'shutNote', map: t, roughness: 0.95 }); M.set(k, mat); }
    const m = new THREE.Mesh((this.sheet ||= new THREE.PlaneGeometry(0.42, 0.295)), mat), u = S.count > 6 ? -S.wide / 4 : 0; m.position.set(S.x + S.nx * 0.05 + S.nz * u, S.floor + 1.42, S.z + S.nz * 0.05 - S.nx * u); m.rotation.set(0, Math.atan2(S.nx, S.nz), 0); m.rotateZ(((hash(S.key) % 9) - 4) * 0.012); m.userData.k = k; m.name = 'shutNote'; this.game.scene.add(m); return m;
  }
  late(dt) {
    const g = this.game, F = g.onFoot; if (!F?.active || g.interiors.active || F.seq) { this.html = null; return; } if ((this.pt = (this.pt || 0) - dt) <= 0) { this.pt = 0.25; this.html = this.prompt(F.state.x, F.state.z); } if (this.html) g.hud.setPrompt(this.html);
  }
  /** What to say to whoever stands before a door that's shut: html for the prompt, or null */
  prompt(x, z) {
    const g = this.game; let best = null, bd = 2.3; for (const S of g.interiors.street.near(x, z, 3.5)) if (S.closed && !S.shut && S.d < Math.max(bd, S.wide / 2 + 0.6)) { bd = S.d; best = this.state(S); }
    if (!best) for (const t of g.world.tiles?.values() || []) for (const E of t.entrances || []) if (Math.hypot(E.x - x, E.z - z) < 2.6 && !this.opened(E)) best = this.place(E); if (!best || best.open) return null; const s = sayShut(best, this.day); return `<b>${s.ml}</b> · ${s.en} ${s.when}`;
  }
}
