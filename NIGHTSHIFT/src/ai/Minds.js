// The minds of the people you talk to. Each of the story's people, and anybody in the street, thinks and answers by the
// language model behind the game's server (server/mind.js) when it has one; else by the lines written for them
// (story/Voices.js). Here: what each remembers of you and how far they trust you (kept in the save), a talk with one of
// them from the first word to the last, and the calls they make to you.
import { TALKS, VOICES, STREET, TRADE, OPENERS, RINGS, DANGER, about } from '../story/Voices.js';
import { jobOf } from '../world/StreetTalk.js';
import { bus } from '../core/EventBus.js';

const any = (L) => L[Math.floor(Math.random() * L.length)], clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// whom you know, once this mission is behind you
const KNOWN = { leena: 'kl_prologue', babu: 'kl_prologue', sajan: 'kl_prologue', firoz: 'kl_spice_route', shibu: 'kl_tiger', anitha: 'kl_showroom', rajan: 'kl_sand_run', biju: 'kl_biju', nandini: 'kl_crime_branch', unni: 'kl_father' };
const START = { leena: 12, babu: 18, sajan: 26, firoz: 4, anitha: 4, rajan: 6, shibu: -8, nandini: -4, biju: -30, unni: 24, mathew: -40 };
const NOTES = 14, HARD = 5;   // (things remembered; lines in, before a story talk tells what it has to by itself)

export class Minds {
  constructor(game) {
    this.game = game; this.on = false; this.why = null; this.askT = 0; this.ringT = 200 + Math.random() * 200; this.hurt = 0;
    this.check();
    const note = (t) => { for (const id of Object.keys(KNOWN)) if (this.knows(id)) this.note(id, t); };
    bus.on('police:busted', () => { if (this.kerala) { note('Was caught by the police once, and got out again.'); this.event = 'busted'; } });
    bus.on('story:pass', () => { this.event = 'passed'; this.ringT = Math.min(this.ringT, 90); });
    bus.on('story:fail', () => { this.event = 'failed'; });
    bus.on('ped:ko', () => { if (++this.hurt === 6 && this.kerala) { note('People say the driver has been running over people in the street.'); this.event = 'crash'; } });
  }
  get kerala() { return !!this.game.world?.kerala; }
  get S() { const d = this.game.save.data; return (d.minds ||= { who: {} }); }
  get flags() { const s = this.game.save.data.story; return (s.flags ||= {}); }
  get lang() { return this.game.settings.gameplay.language || 'ml+en'; }
  // is there a model to ask (and does the player want it asked)
  async check() {
    this.askT = 60;
    try { const r = await (await fetch('/api/mind')).json(); this.on = !!r.on; this.why = r.why || null; } catch { this.on = false; this.why = 'no server'; }
    return this.on;
  }
  get thinking() { return this.on && this.game.settings.gameplay.minds !== false; }

  knows(id) { const k = KNOWN[id]; return !!k && !!this.game.save.data.story.done[k]; }
  who(id) { return (this.S.who[id] ||= { trust: START[id] || 0, notes: [], talks: 0 }); }
  trust(id, by) { const w = this.who(id); w.trust = clamp(w.trust + by, -100, 100); }
  note(id, text) { const w = this.who(id); if (!text || w.notes.includes(text)) return; w.notes.push(text); if (w.notes.length > NOTES) w.notes.shift(); }

  // the game as it stands, for whoever is answering
  _now() {
    const g = this.game, Y = g.peds?.manners?.you || {};
    return { hour: g.env?.hour ?? 12, rain: g.peds?.rain || 0, heat: g.police?.state !== 'idle', armed: !!Y.armed, place: Y.place || '' };
  }
  // asked of the model; null if there's no answer to be had (the written lines then)
  async ask(q) {
    if (!this.thinking) return null;
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 24000);
    try {
      const r = await fetch('/api/mind/talk', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...q, ...this._now(), done: Object.keys(this.game.save.data.story.done), flags: this.flags }), signal: stop.signal });
      const b = await r.json(); if (r.ok && b.ok) return b;
      if (r.status === 503) { this.on = false; this.why = b.error; this.askT = 30; }
      return null;
    } catch { return null; } finally { clearTimeout(t); }
  }

  talk(who, how = {}) { return new Talk(this, who, how); }

  // now and then, when nothing's on, somebody you know rings you
  update(dt) {
    if ((this.askT -= dt) <= 0) this.check();
    const g = this.game;
    if (!this.kerala || g.story.active || g.story.cs || g.talk?.open_ || g.police.state !== 'idle' || g.races.active || g.story.queue?.length || g.story.subT > 0) return;
    if ((this.ringT -= dt) > 0) return;
    this.ringT = 330 + Math.random() * 300; this.ring();
  }
  async ring(id) {
    const L = Object.keys(RINGS).filter((k) => this.knows(k) && this.who(k).trust > -15 && k !== this.lastRing); id ||= L.length ? any(L) : null; if (!id) return null;
    this.lastRing = id; const ev = this.event || (this._now().hour > 22 || this._now().hour < 4 ? 'night' : 'long'); this.event = null;
    const w = this.who(id), r = await this.ask({ who: id, mode: 'call', event: ev, trust: w.trust, notes: w.notes, history: [] });
    const p = r ? [r.ml, r.en] : any(RINGS[id]); if (r) { this.trust(id, r.trust); this.note(id, r.remember); }
    if (this.game.story.active) return null;
    this.game.audio?.playEvent?.('uiClick'); this.game.story._say([[id, p[1], true, p[0]]]); w.rang = [p[0], p[1]];
    return p;
  }
}

// one talk. next(): what they say first; reply(text): what they say to that. Each gives { ml, en, mood, gesture, leave,
// suggest: [{ ml, en }], told: [], by }
export class Talk {
  constructor(M, who, { scene = null, call = false, ped = null } = {}) {
    this.M = M; this.who = who; this.scene = scene; this.call = call; this.ped = ped; this.n = 0; this.turned = 0; this.told = false; this.rude = 0;
    this.tree = scene ? TALKS[scene] : null; this.at = 'start';
    // (somebody in the street is remembered for as long as they're about)
    this.w = ped ? (ped.who.mind ||= { trust: 0, notes: [], talks: 0, history: [] }) : M.who(who);
    this.history = ped ? this.w.history : [];
  }
  _node(id) {
    const N = this.tree[id]; this.at = id;
    if (N.told) this.told = true;
    if (N.trust) this._trust(N.trust);
    return this._heard({ ml: N.say[0], en: N.say[1], mood: N.mood || 'calm', gesture: N.gesture || 'none', leave: !!N.leave, told: N.told ? [N.told] : [], suggest: (N.opts || []).map(([l, to]) => ({ ml: l[0], en: l[1], to })), by: 'written' });
  }
  _trust(by) { const b = clamp(this.turned + by, -12, 12) - this.turned; this.turned += b; if (this.ped) this.w.trust = clamp(this.w.trust + b, -100, 100); else this.M.trust(this.who, b); }
  _heard(r) { this.last = r; if (this.history.length) this.history[this.history.length - 1].ml ||= r.ml; else this.history.push({ you: '', ml: r.ml }); while (this.history.length > 14) this.history.shift(); return r; }
  _line(p, more = {}) { return this._heard({ ml: p[0], en: p[1], mood: 'calm', gesture: 'none', leave: false, told: [], suggest: [], by: 'written', ...more }); }

  // the first word is written: it's said at once, whoever thinks up the rest
  first() {
    const M = this.M, now = M._now(); this.w.talks++;
    if (this.tree) return this._node('start');
    const open = (k) => OPENERS[k].map(([ml, en]) => ({ ml, en }));
    if (!this.ped) {
      const p = this.call && this.w.rang ? this.w.rang : any(VOICES[this.who]?.hi || STREET.hi); this.w.rang = null;
      return this._line(p, { suggest: open('cast'), gesture: this.call ? 'none' : 'nod' });
    }
    const w = this.ped.who, k = this.ped.stand?.kind, rude = w.temper < 0.16, met = w.met; w.met = true;
    if (this.history.length > 1 || met) { this.history.push({ you: '(comes back to you)', ml: '' }); return this._line(any(STREET.again), { suggest: open('street') }); }
    const set = now.heat ? 'heat' : rude ? 'hi_rude' : k === 'indoor' ? (M.game.peds.manners.you.indoor === 'home' ? 'home' : 'shop') : STREET[k] && Math.random() < 0.8 ? k : now.rain > 0.3 ? 'rain' : now.hour > 21 || now.hour < 4 ? 'night' : w.age > 63 ? 'hi_old' : w.age < 25 ? 'hi_young' : 'hi';
    return this._line(any(STREET[set]), { suggest: open('street'), gesture: rude || now.heat ? 'annoyed' : w.age > 40 ? 'namaste' : 'wave', leave: now.heat && w.temper < 0.5 });
  }

  async reply(text, to = null) {
    const said = String(text || '').trim().slice(0, 300), k = about(said, this.who), M = this.M; this.n++;
    this.history.push({ you: said, ml: '' });
    if (k === 'danger') return this._line(DANGER, { mood: 'warm' });
    // (a story talk that's gone on long enough: out with it)
    if (this.tree && !this.told && this.n > HARD) return this._node(Object.keys(this.tree).find((id) => this.tree[id].told));
    const past = this.history.slice(0, -1).filter((h) => h.ml), w = this.w;
    const q = this.ped ? { who: 'street', street: this._person() } : { who: this.who, scene: this.told ? null : this.scene };
    const r = await M.ask({ ...q, mode: this.call ? 'call' : 'talk', trust: Math.round(w.trust), notes: w.notes, history: past, say: said });
    if (r) {
      this._trust(r.trust); if (r.remember) { if (this.ped) { w.notes.push(r.remember); if (w.notes.length > NOTES) w.notes.shift(); } else M.note(this.who, r.remember); }
      if (r.told.length) this.told = true;
      // (one with something still to tell doesn't walk off with it)
      return this._heard({ ...r, leave: r.leave && !(this.tree && !this.told), by: 'mind' });
    }
    return this.written(k, to);
  }
  _person() {
    const p = this.ped, w = p.who; if (p.keeps && !w.job) w.job = 'stall'; const job = jobOf(w, false), Y = this.M._now();
    return { name: w.name, age: w.age, sex: w.sex, job: job === 'stall' ? 'keeps a tea stall by the road' : job, temper: w.temper, chatty: w.chatty, bold: w.bold ?? p.brave ?? 0.5, at: p.stand?.kind === 'indoor' ? (p.stand.trade ? `their shop (${p.stand.trade})` : this.M.game.peds.manners.you.indoor === 'home' ? 'their own house, into which the driver has just walked' : 'their shop') : p.stand?.kind === 'bus' ? 'a bus stop' : p.stand?.kind === 'tea' ? 'a tea stall' : 'the street', town: Y.place };
  }
  // the written answer to it
  written(k, to) {
    if (this.tree && !(this.told && this.tree[this.at]?.leave)) {
      const N = this.tree[this.at], L = N?.opts || [];
      const next = (to && this.tree[to] ? to : null) || L.find(([l]) => about(l[1], this.who) === k && k !== 'else')?.[1] || any(L)?.[1];
      if (next) return this._node(next);
    }
    if (k === 'rude') this.rude++;
    const leave = k === 'bye' || this.rude > 1, bad = k === 'rude';
    if (bad) this._trust(-3); else if (k === 'thanks' || k === 'sorry' || k === 'how') this._trust(1);
    const more = { leave, mood: bad ? 'angry' : k === 'joke' || k === 'thanks' ? 'amused' : 'calm', gesture: bad ? 'annoyed' : k === 'joke' ? 'laugh' : k === 'bye' ? 'wave' : k === 'thanks' ? 'nod' : 'none' };
    if (this.ped) {
      const w = this.ped.who; let p;
      if (k === 'who' || k === 'work') { if (this.ped.keeps && !w.job) w.job = 'stall'; p = TRADE[jobOf(w, false)] || STREET.else[0]; if (k === 'who' && p) p = [`${w.name}. ${p[0]}`, `I'm ${w.name}. ${p[1]}`]; }
      else if (k.startsWith('@')) p = any(STREET.news); else p = this._fresh(STREET[k] || (this.n % 3 === 2 ? STREET.place : STREET.else));
      const left = OPENERS.street.slice(1).filter(([ml]) => !this.history.some((h) => h.you === ml)).map(([ml, en]) => ({ ml, en }));
      return this._line(p, { ...more, suggest: [...left, { ml: 'ശരി, പോട്ടെ.', en: 'Right, I must go.' }].slice(0, 3) });
    }
    const V = VOICES[this.who] || STREET, ties = Object.keys(V).filter((q) => q.startsWith('@')), p = this._fresh(V[k] || V.else);
    const NAME = { leena: ['ലീനയെപ്പറ്റി എന്താ അഭിപ്രായം?', 'What do you think of Leena?'], babu: ['ബാബുവേട്ടനെപ്പറ്റി പറ.', 'Tell me about Babu.'], sajan: ['സജനെ കണ്ടോ?', 'Seen Sajan?'], firoz: ['ഫിറോസിനെ വിശ്വസിക്കാമോ?', 'Can Firoz be trusted?'], anitha: ['അനിതേച്ചിയെ അറിയാമോ?', 'You know Anitha?'], rajan: ['രാജേട്ടന് സുഖമാണോ?', 'Is Rajan well?'], shibu: ['ഷിബു എങ്ങനെയുണ്ട്?', "How's Shibu?"], nandini: ['നന്ദിനി വർമ്മയെ പേടിയുണ്ടോ?', 'Does Nandini Varma worry you?'], biju: ['ബിജു എന്ത് ചെയ്യുന്നു?', "What's Biju up to?"], unni: ['ഉണ്ണിക്ക് സുഖമാണോ?', 'Is Unni well?'] };
    const t = ties.map((q) => q.slice(1)).filter((id) => id !== 'unni' || this.M.knows('unni')).filter((id) => (id !== 'nandini' && id !== 'biju') || this.M.knows(id)), ask = t.length ? NAME[any(t)] : null;
    const more2 = [['വീട്ടിൽ എല്ലാവർക്കും സുഖമാണോ?', 'Is everybody well at home?'], ['ഒരു തമാശ പറ.', 'Tell me a joke.'], ['നിങ്ങളെപ്പറ്റി പറ.', 'Tell me about yourself.'], ['കാശിന്റെ കാര്യം എങ്ങനെ?', 'How are things with money?']].filter(([ml]) => !this.history.some((h) => h.you === ml));
    return this._line(p, { ...more, suggest: [...(ask ? [{ ml: ask[0], en: ask[1] }] : []), ...(more2.length ? [any(more2)].map(([ml, en]) => ({ ml, en })) : []), { ml: 'ശരി, പിന്നെ കാണാം.', en: 'Right, see you.' }] });
  }
  _fresh(L) { const N = L.filter((p) => !this.history.some((h) => h.ml === p[0])); return any(N.length ? N : L); }
}
