// The people you talk to: each of the story's people, and anybody in the street, has a mind of their own (Mind.js) that
// runs here, in the game. What each remembers of you and how far they trust you is kept in the save. Here: a talk with one
// of them from the first word to the last, the talks the story hangs on, and the calls they make to you.
import { TALKS, VOICES, STREET, OPENERS, RINGS, EVENTS, DANGER, DANGER_SAY, about } from '../story/Voices.js';
import { SAY } from '../story/Folk.js';
import { Ear } from './Ear.js';
import { Mind, alike } from './Mind.js';
import { jobOf } from '../world/StreetTalk.js';
import { bus } from '../core/EventBus.js';
import { living } from '../story/Living.js';

const any = (L) => L[Math.floor(Math.random() * L.length)], clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// whom you know, once this mission is behind you
const KNOWN = { leena: 'kl_prologue', babu: 'kl_prologue', sajan: 'kl_prologue', firoz: 'kl_spice_route', shibu: 'kl_tiger', anitha: 'kl_showroom', rajan: 'kl_sand_run', biju: 'kl_biju', nandini: 'kl_crime_branch', unni: 'kl_father' };
const START = { leena: 12, babu: 18, sajan: 26, firoz: 4, anitha: 4, rajan: 6, shibu: -8, nandini: -4, biju: -30, unni: 24, mathew: -40 };
const HARD = 5;   // (lines in, before a story talk tells what it has to by itself)

export class Minds {
  constructor(game) {
    this.game = game; this.ringT = 200 + Math.random() * 200; this.hurt = 0; Ear.load();
    bus.on('police:busted', () => { this.event = 'busted'; });
    bus.on('story:pass', () => { this.event = 'passed'; this.ringT = Math.min(this.ringT, 90); });
    bus.on('story:fail', () => { this.event = 'failed'; });
    bus.on('ped:ko', () => { if (++this.hurt === 6) { this.event = 'crash'; if (this.kerala) for (const id of ['leena', 'nandini', 'rajan', 'babu']) if (this.knows(id)) this.trust(id, -3); } });
  }
  get kerala() { return !!this.game.world?.kerala; }
  get S() { const d = this.game.save.data; return (d.minds ||= { who: {} }); }
  get flags() { const s = this.game.save.data.story; return (s.flags ||= {}); }
  get done() { return this.game.save.data.story.done; }
  get lang() { return this.game.settings.gameplay.language || 'ml+en'; }

  knows(id) { const k = KNOWN[id]; return !!k && !!this.done[k]; }
  who(id) { const w = (this.S.who[id] ||= { trust: START[id] || 0, talks: 0 }); w.said ||= {}; w.know ||= {}; return w; }
  trust(id, by) { const w = this.who(id); w.trust = clamp(w.trust + by, -100, 100); }
  // the game as it stands, for whoever is answering
  now() {
    const g = this.game, Y = g.peds?.manners?.you || {};
    return { hour: g.env?.hour ?? 12, rain: g.peds?.rain || 0, heat: !!g.police && g.police.state !== 'idle', armed: !!Y.armed, place: Y.place || '' };
  }
  talk(who, how = {}) { return new Talk(this, who, how); }

  // now and then, when nothing's on, somebody you know rings you
  update(dt) {
    const g = this.game;
    if (!this.kerala || g.story.active || g.story.cs || g.talk?.open_ || g.police.state !== 'idle' || g.races.active || g.story.speaking) return;
    if ((this.ringT -= dt) > 0) return;
    this.ringT = 330 + Math.random() * 300; this.ring();
  }
  ring(id) {
    const h = this.now().hour, L = Object.keys(RINGS).filter((k) => this.knows(k) && this.who(k).trust > -15 && !this.who(k).hurt && k !== this.lastRing); id ||= L.length ? any(L) : null; if (!id || this.game.story.active) return null;
    // (about what's just happened to you, if they've words for it; else what they'd ring about anyway)
    const ev = this.event || (h > 22 || h < 4 ? 'night' : null), E = ev && EVENTS[ev], own = E && (E[id] || E.any), w = this.who(id); this.lastRing = id; this.event = null;
    const p = any(own && (E[id] || Math.random() < 0.6) ? own : RINGS[id]);
    this.game.audio?.playEvent?.('uiClick'); this.game.story._say([[id, p[1], true, p[0]]]); w.rang = [p[0], p[1]]; return p;
  }
}

// one talk. first(): what they say first; reply(text): what they say to that. Each gives { ml, en, mood, gesture, leave,
// suggest: [{ ml, en }], told: [], by }
export class Talk {
  constructor(M, who, { scene = null, call = false, ped = null } = {}) {
    this.M = M; this.who = who; this.scene = scene; this.call = call; this.ped = ped; this.n = 0; this.turned = 0; this.told = false; this.tree = scene ? TALKS[scene] : null; this.at = 'start';
    // (somebody in the street has a home, a day and a memory of their own, kept in the save: life/Life.js)
    const life = ped && M.game.life?.on && ped.who.mine ? M.game.life : null; this.life = life; const w = this.w = ped ? (life?.mind(ped.who) || (ped.who.mind ||= { trust: 0, talks: 0, said: {}, know: {} })) : M.who(who);
    if (ped) { if (ped.keeps && !ped.who.job) ped.who.job = 'stall'; jobOf(ped.who, false); }
    this.mind = new Mind({ who: ped ? null : who, ped, w, ctx: () => M.now(), done: M.done, flags: M.flags, trust: (by) => this._trust(by), live: life ? () => life.tags(ped.who) : null });
    this.mind.tell = (friend, whom) => { if (M.knows(friend) && M.knows(whom)) { const f = M.who(friend); f.heard = whom; f.trust = clamp(f.trust - 2, -100, 100); } };
  }
  get rude() { return this.w.wronged || 0; }
  // (one talk moves them only so far)
  _trust(by) { const b = clamp(this.turned + by, -14, 12) - this.turned; this.turned += b; this.w.trust = clamp((this.w.trust || 0) + b, -100, 100); }
  _node(id) {
    const N = this.tree[id]; this.at = id; if (N.told) this.told = true; if (N.trust) this._trust(N.trust);
    return this._heard({ ml: N.say[0], en: N.say[1], k: [[N.say[0], ...N.say]], mood: N.mood || 'calm', gesture: N.gesture || 'none', leave: !!N.leave, told: N.told ? [N.told] : [], suggest: (N.opts || []).map(([l, to]) => ({ ml: l[0], en: l[1], to })), by: 'story' });
  }
  _heard(r) { this.last = r; return r; }
  _line(p, more = {}) { return this._heard({ ml: p[0], en: p[1], k: p.k || [[p[0], p[0], p[1]]], mood: 'calm', gesture: 'none', leave: false, told: [], suggest: [], by: 'mind', ...more }); }

  first() {
    const M = this.M, now = M.now(), w = this.w; w.talks = (w.talks || 0) + 1; this.w.wronged = 0;
    if (this.tree) return this._node('start');
    const r = this.mind.first(), open = (k) => OPENERS[k].map(([ml, en]) => ({ ml, en }));
    if (!this.ped) {
      const rang = this.call && w.rang; w.rang = null; const p = rang || r?.[0] || any(VOICES[this.who]?.hi || STREET.hi); this.mind.last = p;
      return this._line(p, { suggest: this.mind.pending ? [SAY.yes, { ml: 'അത്ര ശരിയായില്ല.', en: 'Not really.' }, SAY.thanks] : w.talks < 2 ? open('cast') : this.mind._offer('hi', false), gesture: this.call ? 'none' : r ? 'none' : 'nod', mood: r?.[1].mood || 'calm' });
    }
    const q = this.ped.who, k = this.ped.stand?.kind, rude = q.temper < 0.16, met = q.met; q.met = true;
    if (r) return this._line(r[0], { suggest: this.mind.pending ? [SAY.yes, SAY.no] : open('street'), mood: r[1].mood || 'wary', gesture: now.armed ? 'handsup' : 'none' });
    if (met && !this.life) return this._line(any(STREET.again), { suggest: this.mind._offer('hi', false), mood: 'warm' });
    // a child by themselves: a word, and on their way
    if (this.life && q.child) { const p = any(living('hi', this.life.tags(q)).filter((l) => l.need.includes('child')))?.say || living('doing', this.life.tags(q))[0]?.say; if (p) return this._line(p, { leave: true, mood: 'warm', gesture: 'wave' }); }
    // what's between you comes first; then what they're at
    if (this.life) {
      const T = this.life.tags(q), m = this.life.first(q), one = (k, S) => living(k, S)[0]?.say; let p = null, mood = 'calm', gesture = 'none';
      if (m) { const own = m.own ? 'own' : 'kin', K = ['hit', 'ran', 'shot'].includes(m.k) ? living('mem', new Set([m.k, own])) : m.own ? living('mem', new Set([m.k])) : []; p = K[0]?.say; if (p) { const bad = !['helped', 'lift', 'sorry', 'paid'].includes(m.k); mood = ['crash', 'gun', 'rude'].includes(m.k) ? 'wary' : bad ? 'angry' : 'warm'; gesture = bad ? 'annoyed' : 'nod'; if (bad && !['crash', 'gun'].includes(m.k)) { this.w.hurt = true; this.mind.mood = -0.42; } this.w.ev.forEach((e) => { if (e[0] === m.k && !bad) e[1] -= 60; }); } }
      if (!p && w.talks > 1) { T.add('known'); const L = living('hi', T).filter((l) => l.need.includes('known')); p = L.length ? any(L).say : null; mood = 'warm'; gesture = 'wave'; }
      if (!p && !rude) { const L = living('hi', T).filter((l) => !l.need.includes('known')); if (L.length) { p = L[0].say; gesture = q.age > 40 ? 'namaste' : 'wave'; } }
      if (p) return this._line(p, { suggest: this.w.hurt ? [SAY.sorry, SAY.how, SAY.bye] : [SAY.doing, any([SAY.family, SAY.plans, SAY.how]), SAY.who], mood, gesture });
    }
    const set = rude ? 'hi_rude' : k === 'indoor' ? ({ home: 'home', police: 'hi', hospital: 'hi', school: 'hi' }[M.game.peds.manners.you.indoor] || 'shop') : STREET[k] && Math.random() < 0.8 ? k : now.rain > 0.3 ? 'rain' : now.hour > 21 || now.hour < 4 ? 'night' : q.age > 63 ? 'hi_old' : q.age < 25 ? 'hi_young' : 'hi';
    return this._line(any(STREET[set]), { suggest: open('street'), gesture: rude ? 'annoyed' : q.age > 40 ? 'namaste' : 'wave' });
  }

  reply(text, to = null) {
    const said = String(text || '').trim().slice(0, 300); this.n++;
    if (about(said) === 'danger') return this._line(DANGER, { mood: 'warm', suggest: DANGER_SAY });
    const N = this.tree?.[this.at];
    if (N && !this.told) {
      if (to && this.tree[to]) return this._node(to);
      // typed: the answer it comes nearest to; something else altogether, and they answer that, and the matter stands
      const L = (N.opts || []).map(([l, go]) => ({ go, k: Math.max(alike(said, l[0]), alike(said, l[1])) })).sort((a, b) => b.k - a.k); if (L[0]?.k > 0.5) return this._node(L[0].go);
      if (this.n > HARD) return this._node(Object.keys(this.tree).find((id) => this.tree[id].told));
      const r = this.mind.reply(said); return this._heard({ ...r, leave: false, suggest: N.opts.map(([l, go]) => ({ ml: l[0], en: l[1], to: go })) });
    }
    if (N && to && this.tree[to]) return this._node(to);
    const r = this.mind.reply(said); if (this.life) { const q = this.ped.who, k = this.mind.gave || {}; for (const [is, as] of [['threat', 'threat'], ['rude', 'rude'], ['sex', 'rude'], ['sorry', 'sorry']]) if (k[is] && !this[`_n${is}`]) { this[`_n${is}`] = true; this.life.note(q, as); } if (!this._nt) { this._nt = true; this.life.note(q, 'talk'); } }
    return this._heard(r);
  }
}
