// Talking with somebody: what they say (Malayalam, the English beneath), three things you might answer, and a line to
// type your own in - Malayalam, English letters, English - or a microphone to say it. With one of the story's people the
// camera is the cutscenes' (Story.converse); with anybody in the street, or on the phone, the game goes on round you.
// And the decisions the story leaves to you.
import { NAMES, shown } from '../story/Malayalam.js';
import { CAST } from '../story/StoryData.js';
import { fullName } from '../world/StreetTalk.js';

const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const MOOD = { calm: '', warm: '🙂', amused: '😄', wary: '🤨', angry: '😠', sad: '😔', afraid: '😨', proud: '😌' };
const secs = (r) => Math.max(1.8, Math.min(9, r.en.length * 0.062 + 0.6));

export class TalkPanel {
  constructor(game, minds, voice) { this.game = game; this.minds = minds; this.voice = voice; this.open_ = null; this._build(); }
  _build() {
    const e = this.el = h('div', 'talkp hidden'); e.setAttribute('role', 'dialog');
    this.head = h('div', 'talkp-head'); this.log = h('div', 'talkp-log'); this.log.setAttribute('aria-live', 'polite'); this.chips = h('div', 'talkp-chips'); this.row = h('form', 'talkp-row');
    this.inp = h('input'); Object.assign(this.inp, { type: 'text', maxLength: 300, autocomplete: 'off', placeholder: 'എന്തെങ്കിലും പറയൂ… (മലയാളം, Manglish, English)' }); this.inp.setAttribute('aria-label', 'Say something');
    this.mic = h('button', 'talkp-b', '🎤'); this.mic.type = 'button'; this.mic.title = 'Speak (your browser turns speech into text; most send the sound to their maker for that)'; this.send = h('button', 'talkp-b send', '➤'); this.send.type = 'submit'; this.send.title = 'Say it'; this.bye = h('button', 'talkp-b', '✕'); this.bye.type = 'button'; this.bye.title = 'Go (Esc)';
    this.row.append(this.inp, this.mic, this.send, this.bye); this.note = h('div', 'talkp-note'); e.append(this.head, this.log, this.chips, this.row, this.note);
    (document.getElementById('app') || document.body).appendChild(e);
    // (typing isn't driving; the numbers pick an answer while nothing's typed)
    e.addEventListener('keydown', (ev) => {
      if (ev.code === 'Escape') { ev.preventDefault(); this.close(); } else if (!this.inp.value && /^Digit[1-3]$/.test(ev.code) && this.chips.children[+ev.code.slice(5) - 1]) { ev.preventDefault(); this.chips.children[+ev.code.slice(5) - 1].click(); }
      ev.stopPropagation();
    });
    e.addEventListener('keyup', (ev) => ev.stopPropagation());
    this.row.addEventListener('submit', (ev) => { ev.preventDefault(); const t = this.inp.value.trim(); if (t) { this.inp.value = ''; this.say(t); } });
    this.bye.onclick = () => this.close(); this.mic.onclick = () => this._listen();
  }
  get lang() { return this.minds.lang; }

  // who: one of the cast, or ped: somebody in the street. on: { line(who), quiet(), told(id), close() }
  open(who, { scene = null, call = false, ped = null, on = {} } = {}) {
    if (this.open_) this.close();
    const T = this.open_ = this.minds.talk(who, { scene, call, ped }), c = ped ? null : CAST[who]; this.on = on; this.busy = false; this.T0 = performance.now();
    this.name = ped ? fullName(ped.who) : this.lang === 'en' ? c?.name || who : NAMES[who] || c?.name || who; this.color = c?.color || '#ffe9b0';
    this.head.replaceChildren(); const b = h('b', '', this.name); b.style.color = this.color; this.moodE = h('span', 'talkp-mood'); this.head.append(b, h('small', '', call ? '☎ on the phone' : ped ? '' : c?.role || ''), this.moodE);
    if (!ped) { this.bar = h('i', 'talkp-trust'); this.bar.title = 'How far they trust you'; this.bar.append(h('i')); this.head.append(this.bar); } else this.bar = null;
    this.log.replaceChildren(); this.chips.replaceChildren(); this.mic.classList.toggle('hidden', !this.voice.hears);
    // (what's typed goes to the owner's model provider when there is one: said once, always there to read)
    this.note.textContent = this.minds.thinking ? 'Answers are made up by an AI model, and what you say is sent to it. Nothing private, please.' : '';
    this.el.classList.toggle('call', call || !!ped); this.el.classList.remove('hidden'); document.documentElement.classList.add('talking');
    document.exitPointerLock?.();
    this._heard(T.first());
    if (!call && !document.documentElement.classList.contains('touch')) setTimeout(() => { if (this.open_ === T) this.inp.focus({ preventScroll: true }); }, 60);
    return T;
  }
  _add(cls, name, ml, en, color) {
    const s = shown(en, ml, this.lang), d = h('div', `talkp-line ${cls}`), b = h('b', '', name); if (color) b.style.color = color; d.append(b, h('span', '', s.main)); if (s.small) d.append(h('small', '', s.small));
    this.log.append(d); while (this.log.children.length > 12) this.log.firstChild.remove(); this.log.scrollTop = this.log.scrollHeight; return d;
  }
  _heard(r) {
    const T = this.open_; this.log.querySelector('.wait')?.remove(); this._add('them', this.name, r.ml, r.en, this.color);
    this.moodE.textContent = MOOD[r.mood] || ''; if (this.bar) this.bar.firstChild.style.width = `${Math.round((T.w.trust + 100) / 2)}%`;
    this.said = secs(r); this.quietT = this.said; this.on.line?.('them', r);
    if (this.lang !== 'en') this.voice.say(r.ml, { who: T.ped ? `${T.ped.who.seed}` : T.who, sex: T.ped?.who.sex, age: T.ped?.who.age, phone: T.call });
    for (const k of r.told) this.on.told?.(k);
    this._chips(r.leave ? [] : r.suggest); this.busy = false; this.el.classList.toggle('over', r.leave); this.endT = r.leave ? this.said + 0.9 : 0;
  }
  _chips(L) {
    this.chips.replaceChildren(...L.slice(0, 3).map((s, i) => { const v = shown(s.en, s.ml, this.lang), b = h('button', 'talkp-chip'); b.type = 'button'; b.append(h('em', '', String(i + 1)), h('span', '', v.main)); if (v.small) b.append(h('small', '', v.small)); b.onclick = () => this.say(s.ml || s.en, s); return b; }));
  }
  async say(text, chip = null) {
    const T = this.open_; if (!T || this.busy || this.endT) return; this.busy = true; this.voice.hush();
    this._add('you', this.lang === 'en' ? 'You' : NAMES.you, chip ? chip.ml : null, chip ? chip.en : text); this.on.line?.('you'); this._chips([]);
    const w = h('div', 'talkp-line them wait'); w.append(h('b', '', this.name), h('span', '', '…')); w.firstChild.style.color = this.color; this.log.append(w); this.log.scrollTop = this.log.scrollHeight;
    // (your own line is on the screen for a moment, however fast they are)
    const [r] = await Promise.all([T.reply(text, chip?.to), new Promise((ok) => setTimeout(ok, 700))]);
    if (this.open_ === T) this._heard(r);
  }
  _listen() {
    if (this.voice.rec) { this.voice.stop(); this.mic.classList.remove('on'); return; }
    const r = this.voice.listen(({ text, done, error }) => {
      this.inp.value = text; if (!done) return; this.mic.classList.remove('on');
      if (text) { this.inp.value = ''; this.say(text); } else if (error === 'not-allowed' || error === 'service-not-allowed') this.game.ui.toast('The browser won\'t let the game use the microphone', 'err', 3);
    }, this.lang === 'en' ? 'en-IN' : 'ml-IN');
    if (r) this.mic.classList.add('on');
  }
  close() {
    const T = this.open_; if (!T) return; this.open_ = null; this.voice.hush(); this.voice.stop(); this.mic.classList.remove('on'); this.inp.value = ''; this.inp.blur();
    this.el.classList.add('hidden'); this.el.classList.remove('over'); document.documentElement.classList.remove('talking'); this.endT = 0;
    if (!T.ped) this.game.save.save(); const on = this.on; this.on = {}; on.close?.(T);
  }
  update(dt) {
    if (!this.open_) return;
    if (this.quietT > 0 && (this.quietT -= dt) <= 0) this.on.quiet?.();
    if (this.endT > 0 && (this.endT -= dt) <= 0) { this.close(); return; }
    this.on.tick?.(dt);
  }

  // yours to decide: [{ id, ml, en }] -> done(id). Nothing goes on till you have
  choose(ask, options, done) {
    const u = this.game.ui, box = h('div', 'talkp-choice'), a = shown(ask.en, ask.ml, this.lang), t = h('div', 'talkp-ask', a.main); if (a.small) t.append(h('small', '', a.small)); box.append(t);
    const bs = options.map((o) => { const v = shown(o.en, o.ml, this.lang), b = h('button', 'talkp-chip big'); b.type = 'button'; b.append(h('span', '', v.main)); if (v.small) b.append(h('small', '', v.small)); b.onclick = () => { box.remove(); u.focusList = []; u.onBack = null; done(o.id); }; box.append(b); return b; });
    (document.getElementById('app') || document.body).append(box); document.exitPointerLock?.(); u._menuNav(bs, null); this.choice = box; return box;
  }
}
