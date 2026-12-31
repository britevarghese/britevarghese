// The town learns while you play, and it's a day older when you come back. What it learns from is what happens in your game, and nothing of it leaves your computer (it's kept with your progress):
//  - how people decide on the way: their choices and what came of them are counted, what this town of yours is like (how often there's a tea stall, a friend, an open shop; how far one gets), and every few minutes a
//    lesson is held beside the game (ai/LearnWorker.js) out of both. The new will is only taken if it does better in the same exam than the old one (ai/Learner.js);
//  - how drivers judge an overtaking: whether theirs came off, or they had to drop back, or it ended in a crash;
//  - where it's dangerous: at a place where somebody was hit drivers go slower and nobody cares to cross, for some weeks, until it's forgotten;
//  - what your driving is like: where you've knocked people down they get out of your way early, and it takes them a while of decent driving to trust you again;
//  - which shop is shut at what hour: nobody walks up to that shutter a second time.
import { bus } from '../core/EventBus.js';
import { WILL } from '../ai/WillNet.js';
import { PASS } from '../ai/PassNet.js';
import { ACT, TOWN, felt, input } from '../ai/Learner.js';
import { setWill } from './Will.js';
import { setPass } from '../traffic/Overtake.js';
import { family } from './Town.js';
import { going } from './Day.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), NI = WILL.n[0], CELL = 32, fits = (b, B) => b && typeof b.w === 'string' && b.k > 0 && b.k < 60 && JSON.stringify(b.n) === JSON.stringify(B.n) && b.w.length === B.w.length;
const NEWS = { exam: '{n} sat an exam', wedding: "there was a wedding at {n}'s house", fever: "one of the children at {n}'s was ill, and is better", guests: '{n} had relatives to stay', roof: "{n}'s roof was mended", gulf: "somebody came home from the Gulf to {n}'s house", newjob: '{n} started a new job', well: "{n}'s well was dug deeper", birthday: "there was a birthday at {n}'s house", hospital: "somebody of {n}'s family was in hospital", cow: "{n}'s cow had a calf", paint: "{n}'s house was painted" };

export class Learning {
  constructor(game) {
    this.game = game; this.real = []; this.at = 0; this.t = 0; this.next = 75; this.fresh = { will: 0, pass: 0 }; this.seen = []; this.job = null; this.id = 0; this.was = null; this.took = false; this.extra = 0; this.calm = 0;
    const P = () => game.focusState, near = (e, r) => { const f = P(); return f && Math.hypot(e.x - f.x, e.z - f.z) < r && Math.hypot(f.vx || 0, f.vz || 0) > 2.5 && !game.onFoot?.active; };
    bus.on('ped:ko', (e) => { if (!this.on) return; this.hurt(e.x, e.z, 0.6); if (e.shot || near(e, 9)) this.you(e.x, e.z, 0.3); }); bus.on('traffic:bump', (e) => { if (!this.on) return; const [a, b] = e.cars || []; if (a) this.hurt(a.x, a.z, 0.3); for (const c of [a, b]) if (c?.ot?.x) { this.passed(c.ot.x, 0, 3); c.ot.x = null; } });
    bus.on('traffic:riderThrown', (e) => { const c = e?.car || e; if (this.on && Number.isFinite(c?.x)) this.hurt(c.x, c.z, 0.5); }); bus.on('traffic:hit', (e) => { if (this.on && e.car && e.impact > 6) { this.hurt(e.car.x, e.car.z, 0.35); this.you(e.car.x, e.car.z, 0.12); } }); bus.on('traffic:nearMiss', (e) => { if (this.on && e.car) this.you(e.car.x, e.car.z, 0.03); });
  }
  get on() { const g = this.game; return g.settings.gameplay.learning !== false && !!g.world?.kerala && !g.traffic?.remote; }
  get S() { const d = this.game.save.data; let S = d.learn; if (!S || S.v !== 1) S = d.learn = { v: 1, W: { ...TOWN }, n: { choices: 0, lessons: 0, better: 0, passes: 0, off: 0 }, will: null, pass: null, did: [], spots: {}, you: {}, shut: {}, seen: 0 }; for (const k in TOWN) if (!(S.W[k] >= 0 && S.W[k] <= 1)) S.W[k] = TOWN[k]; return S; }
  get day() { return this.game.life?.day ?? 2; }

  // ---- places
  _put(D, k, w, most) { const e = D[k], d = this.day, now = e ? e[0] * 2 ** (-Math.max(0, d - e[1]) / 9) : 0; D[k] = [Math.round(clamp(now + w, 0, 1.6) * 100) / 100, d]; const L = Object.keys(D); if (L.length > most) { L.sort((a, b) => D[a][0] * 2 ** ((D[a][1] - d) / 9) - D[b][0] * 2 ** ((D[b][1] - d) / 9)); for (const q of L.slice(0, L.length - most + 20)) delete D[q]; } }
  _val(e) { return e ? e[0] * 2 ** (-Math.max(0, this.day - e[1]) / 9) : 0; }
  hurt(x, z, w) { this._put(this.S.spots, `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`, w, 240); this._any = true; }
  /** how dangerous (x, z) is known to be, 0..1 */
  danger(x, z) { if (!this.on) return 0; const D = this._D || this.S.spots; if (this._any === false) return 0; const u = x / CELL - 0.5, v = z / CELL - 0.5, i = Math.floor(u), k = Math.floor(v), a = u - i, b = v - k; return Math.min(1, (this._val(D[`${i},${k}`]) * (1 - a) + this._val(D[`${i + 1},${k}`]) * a) * (1 - b) + (this._val(D[`${i},${k + 1}`]) * (1 - a) + this._val(D[`${i + 1},${k + 1}`]) * a) * b); }
  you(x, z, w) { this._put(this.S.you, `${Math.floor(x / 2000)},${Math.floor(z / 2000)}`, w, 60); if (w > 0) this.calm = 0; }
  /** how much people hereabouts fear your driving, 0..1 */
  fear(x, z) { return this.on ? Math.min(1, this._val(this.S.you[`${Math.floor(x / 2000)},${Math.floor(z / 2000)}`])) : 0; }
  shutAt(key, h) { if (!this.on) return; const S = this.S.shut, e = (S[key] ||= [this.day, []]); e[0] = this.day; const q = Math.floor(h); if (!e[1].includes(q)) e[1].push(q); const L = Object.keys(S); if (L.length > 160) for (const k of L.slice(0, 30)) delete S[k]; }
  knowsShut(key, h) { const e = this.on && this.S.shut[key]; return !!e && this.day - e[0] < 12 && e[1].includes(Math.floor(h)); }

  // ---- choices
  // somebody chose a, things being V; vain: it came to nothing. (Will.js)
  chose(p, T, V, a, vain) {
    if (!this.on) return; const S = this.S, W = S.W, k = ACT.indexOf(a), up = (q, v, r) => { W[q] = Math.round((W[q] + (v - W[q]) * r) * 1e5) / 1e5; }; if (k < 0) return; S.n.choices++; this.fresh.will++;
    up('tea', V.tea, 0.004); up('pal', V.pal, 0.004); up('rain', V.rain > 0.1 ? 1 : 0, 0.002); if (V.buy) up('shop', V.shop, 0.008); if (a === 'tea') up('noTea', vain ? 1 : 0, 0.02); if (a === 'shop') up('noShop', vain ? 1 : 0, 0.02);
    const s = { ...V, called: V.called ? 1 : 0, buy: V.buy ? 1 : 0 }, L = p.lived; if (L && L.T === T) { const d = L.s.dist - V.dist; if ((L.a === 'on' || L.a === 'hurry') && d > 0.004 && d < 0.4) up('go', clamp(d / (1.1 - 0.35 * V.age) / (L.a === 'hurry' ? 1.45 : 1), 0.02, 0.2), 0.01); this._lived(L, s, false); } p.lived = { s, a, T };
    if (a === 'home') { this._lived(p.lived, { ...s, dist: s.dist }, false, true); p.lived = null; }
  }
  // a while lived through: from L.s, by L.a, to q
  _lived(L, q, there, end = there) {
    const a = ACT.indexOf(L.a), e = { x: input(L.s, new Float32Array(NI)), a, r: felt(L.s, q, a, there), y: input(q, new Float32Array(NI)), may: 0, end }; if (![...e.x, ...e.y, e.r].every(Number.isFinite)) return;
    e.may = 1 | (q.tea > 0 && q.mon > 0.05 ? 2 : 0) | (q.shop > 0 && q.buy > 0 && q.mon > 0.08 ? 4 : 0) | 8 | (q.called ? 0 : 16) | (q.pal > 0 ? 32 : 0) | 64 | (q.age < 0.93 ? 128 : 0); if (this.real.length < 1500) this.real.push(e); else this.real[Math.floor(Math.random() * 1500)] = e;
  }
  // (they're there: the way they were on is done)
  arrived(p) { const L = p.lived; p.lived = null; if (L && this.on) this._lived(L, { ...L.s, dist: 0 }, true); }

  // ---- overtaking (Overtake.js): x what it looked like, ok: 1 it came off, 0 not
  passed(x, ok, w = 1) { if (!this.on || !x) return; const S = this.S; S.did.push([ok ? 1 : 0, w, ...Array.from(x, (v) => Math.round(clamp(v, -9, 9) * 100))]); if (S.did.length > 180) S.did.splice(0, S.did.length - 180); S.n.passes++; if (!ok) S.n.off++; this.fresh.pass++; }
  weighed(x) { if (this.seen.length < 160) this.seen.push(Float32Array.from(x)); else if (Math.random() < 0.3) this.seen[Math.floor(Math.random() * 160)] = Float32Array.from(x); }

  // ---- lessons
  /** the brains as they are now (or, learning off, as they came with the game) */
  take() { const S = this.on ? this.S : null; setWill(fits(S?.will, WILL) ? S.will : WILL); setPass(fits(S?.pass, PASS) ? S.pass : PASS); }
  reset() { delete this.game.save.data.learn; this.real.length = this.seen.length = 0; this.fresh = { will: 0, pass: 0 }; this.take(); this.game.save.save(); }
  lesson(kind = null) {
    if (this.job) return false; const S = this.S, did = S.did.map((q) => ({ y: q[0], w: q[1], x: Float32Array.from(q.slice(2), (v) => v / 100) })); kind ||= this.fresh.pass >= 10 && did.length >= 24 ? 'pass' : this.fresh.will >= 30 || this.extra > 0 ? 'will' : null; if (!kind) return false;
    let w; try { w = this.job = new Worker(new URL('../ai/LearnWorker.js', import.meta.url), { type: 'module' }); } catch { this.dead = true; return false; } const done = () => { w.terminate(); if (this.job === w) this.job = null; }; w.onerror = () => { this.dead = true; done(); };
    w.onmessage = ({ data: r }) => { done(); if (!this.on || r.error || r.few) { this.last = r; return; } const S = this.S; this.last = r; S.n.lessons++; this.fresh[kind] = 0; S.score = { ...(S.score || {}), [kind]: [r.was, r.ok ? r.now : r.was] }; if (kind === 'will') S.score.first ??= r.was; const B = kind === 'will' ? WILL : PASS; if (r.ok && fits(r.brain, B)) { S[kind] = r.brain; S.n.better++; this.take(); } this.game.save.save(); };
    if (this.extra > 0) this.extra--; const seed = (S.n.lessons * 7919 + 13) | 0; w.postMessage(kind === 'will' ? { id: ++this.id, kind, brain: fits(S.will, WILL) ? S.will : WILL, W: S.W, real: this.real, steps: 420, seed } : { id: ++this.id, kind, brain: fits(S.pass, PASS) ? S.pass : PASS, did, seen: this.seen, steps: 260, seed }); return true;
  }

  // ---- as time goes by. The clock here is that of playing: nothing's learnt in a menu
  update(dt) {
    const g = this.game, on = this.on; if (on !== this.was) { this.was = on; this.take(); if (!on) { this.job?.terminate(); this.job = null; } } if (!on || !(dt > 0)) return; if (!this.took) { this.took = true; this._back(); }
    if (this._news && (this._news.t -= dt) <= 0 && !g.story?.cs && !g.story?.active?.script) { g.ui?.toast?.(this._news.text, '', 9); this._news = null; }
    if ((this.t -= dt) <= 0) {
      this.t = 1; const S = this.S, f = g.focusState; S.seen = Date.now(); this._D = S.spots; this._any = Object.keys(S.spots).length > 0; const v = Math.hypot(f?.vx || 0, f?.vz || 0); g.peds.fear = f ? this.fear(f.x, f.z) : 0; g.peds.yours = g.onFoot?.active ? null : g.player;
      // (a minute among people with nobody hurt: they mind a little less)
      if (f && v > 3 && !g.onFoot?.active && g.peds.peds.some((p) => p.d < 40) && ++this.calm >= 60) { this.calm = 0; if (this.fear(f.x, f.z) > 0.01) this.you(f.x, f.z, -0.035); }
    }
    if (!this.dead && (this.at += dt) > this.next) { this.at = 0; this.next = this.lesson() ? (this.extra > 0 ? 50 : 170) : 30; }
  }
  // Back after a while: the town has lived on. A night away is a day there, a week is a week (three weeks at the most), and something has happened to people you know
  _back() {
    const g = this.game, S = this.S, away = S.seen ? (Date.now() - S.seen) / 36e5 : 0; S.seen = Date.now(); if (!(away > 3) || g.story?.active) return; const n = away < 20 ? 1 : Math.min(21, Math.max(1, Math.round(away / 24))), d0 = this.day; g.save.data.day = d0 + n; g.life?.memory?.tidy?.(d0 + n); this.extra = Math.min(6, 1 + n); this.next = 40;
    // (whom you know best first: those you've talked with, helped or hurt)
    const F = Object.entries(g.save.data.folk || {}).filter(([id, w]) => /#\d+$/.test(id) && ((w.talks || 0) > 0 || Math.abs(w.trust || 0) > 8)).sort((a, b) => (b[1].talks || 0) * 3 + Math.abs(b[1].trust || 0) - (a[1].talks || 0) * 3 - Math.abs(a[1].trust || 0)), out = [], had = new Set();
    for (const [id] of F) { if (out.length > 1) break; const [h, i] = id.split('#'); if (had.has(h)) continue; had.add(h); let H = null; try { H = family(h); } catch { continue; } const p = H?.people?.[+i]; if (!p?.name) continue; for (let d = d0 + n; d > d0; d--) { const q = going(H, d)?.what; if (NEWS[q]) { out.push(NEWS[q].replace('{n}', p.name)); break; } } }
    const T = `While you were away the town went on: ${n === 1 ? 'it is a day later' : `${n} days have gone by`}${out.length ? `; ${out.join(', and ')}` : ''}.`; this._news = { t: 14, text: T }; g.save.save();
  }
  /** what they've learnt so far, in words for the Settings page */
  told() {
    const S = this.S, n = S.n, spots = Object.values(S.spots).filter((e) => this._val(e) > 0.25).length, fear = Math.max(0, ...Object.values(S.you).map((e) => this._val(e))), f = (v) => Math.round(v).toLocaleString('en-IN'), up = S.score?.will ? S.score.will[1] - S.score.first : 0;
    return [`${f(n.choices)} decisions people have made on their way in your game, ${f(n.passes)} overtakings (${f(n.off)} broken off)`, `${n.lessons === 1 ? 'One lesson' : `${f(n.lessons)} lessons`} held; ${n.better ? `${f(n.better)} times the new way of thinking did better in the exam and was taken over` : 'no new way of thinking has beaten the old one in the exam yet'}${up > 0.004 ? ` (${(up / Math.abs(S.score.first) * 100).toFixed(1)} % better than on the first day)` : ''}`, `${spots ? `${f(spots)} place${spots > 1 ? 's' : ''} they know to be dangerous, and take care at` : 'No place known to be dangerous'}; ${f(Object.keys(S.shut).length)} shops whose hours they've learnt`, fear > 0.5 ? 'Your driving frightens them: they jump aside early' : fear > 0.12 ? 'They keep an eye on you when you drive by' : 'They trust your driving'];
  }
}
