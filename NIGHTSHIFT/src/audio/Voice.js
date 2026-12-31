// People speaking: every line of the Kerala story and its streets was spoken beforehand (tools/voice), each of the cast in
// a voice of their own and the street in four, a little higher or lower for each person; here they're played - beside you,
// across the street or down a phone - and the subtitle (ui/Subtitle.js) goes phrase by phrase with the sound. No voice (off,
// or still on its way): the subtitle alone, at the pace it would be said. In Port Halvern, the English voice of the device,
// if it has one. And yours, by the browser's own speech recognition, if you choose to speak rather than type.
import { key, pair } from './phrases.js';

const DIR = '/assets/voice/', KEEP = 48, WAIT = 1.2, LONG = 54;   // (clips kept; how long a line waits for its sound; letters on the screen at once)
const hash = (s) => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
// a phrase too long for one small line: in two or three, at a comma if there's one about there, the time shared by length
function cut(c) {
  const n = Math.ceil(Math.max(c.t.length, (c.en || '').length * 0.85) / LONG); if (n < 2 || c.act) return [c];
  const split = (s) => { const w = s.split(' '), out = Array.from({ length: n }, () => []), all = s.length; let at = 0, i = 0; for (const x of w) { out[i].push(x); at += x.length + 1; const end = (i + 1) * all / n; if (i < n - 1 && (at >= end - 2 || (/[,;:-]$/.test(x) && at > end - all / n * 0.4))) i++; } return out.map((q) => q.join(' ')); };
  const T = split(c.t), E = split(c.en || ''), sum = c.t.length || 1; let a = c.a; return T.map((t, i) => { const b = i === n - 1 ? c.b : a + (c.b - c.a) * (t.length + 1) / sum, q = { ...c, t, en: E[i], a, b }; a = b; return q; }).filter((q) => q.t || q.en);
}

const _wave = new Float32Array(1024);
// what a voice comes through: [nothing below, nothing above, boxy at, by how much, how much it's overdriven, how much hiss]
const FX = { phone: [380, 3100, 1500, 5, 0, 0], radio: [170, 5600, 2300, 3, 0, 0], wireless: [520, 2700, 1700, 7, 3, 0.03], horn: [560, 3600, 1900, 9, 2.2, 0] };
const _crush = {}; const crush = (k) => (_crush[k] ||= Float32Array.from({ length: 513 }, (_, i) => { const x = (i / 256 - 1) * k; return Math.tanh(x) / Math.tanh(k); }));
// how a mood looks: [a smile, the brows up or drawn down]
const LOOKS = { angry: [0, -1], afraid: [0, 0.9], sad: [0, 0.6], warm: [0.5, 0.15], amused: [0.95, 0.35], proud: [0.35, 0.1], wary: [0, -0.45] };
// how a mood sounds: quicker or slower (and with it a little higher or lower), louder or softer
const MOODS = { angry: [1.055, 1.25], afraid: [1.06, 0.95], sad: [0.94, 0.8], warm: [0.985, 0.95], amused: [1.03, 1.05], proud: [1, 1.1], wary: [0.975, 0.92] };
// the vowels of what's said, one after another: [how far open, lips: -1 round .. 1 wide, 1: the lips meet before it, for an m, p or b], from Malayalam's own letters and signs, or English
const A_ = [1, 0.1], VOW = { a: [1, 0.1], e: [0.72, 0.6], i: [0.5, 1], o: [0.78, -0.75], u: [0.5, -1] }, ML = { 'അ': 'a', 'ആ': 'a', 'ാ': 'a', 'ഐ': 'e', 'ൈ': 'e', 'എ': 'e', 'ഏ': 'e', 'െ': 'e', 'േ': 'e', 'ഇ': 'i', 'ഈ': 'i', 'ി': 'i', 'ീ': 'i', 'ഒ': 'o', 'ഓ': 'o', 'ൊ': 'o', 'ോ': 'o', 'ഔ': 'o', 'ൗ': 'o', 'ഉ': 'u', 'ഊ': 'u', 'ു': 'u', 'ൂ': 'u' };
function vowels(s) {
  const out = []; let shut = 0; const put = (v) => { out.push(shut ? [v[0], v[1], 1] : v); shut = 0; }; if (/[\u0d00-\u0d7f]/.test(s)) { for (let i = 0; i < s.length; i++) { const c = s[i], v = ML[c]; if (/[മപബഭഫ]/.test(c)) shut = 1; if (v) put(VOW[v]); else if (/[ക-ഹ]/.test(c) && !ML[s[i + 1]] && s[i + 1] !== '്') put(VOW.a); else if (/[.,!?…]/.test(c)) out.push([0.15, 0]); } }
  else for (const m of s.toLowerCase().matchAll(/oo|ou|ow|ee|ea|ie|ai|ay|[aeiouy]|[.,!?…]/g)) { const k = m[0]; shut = /[mpb]/i.test(s[m.index - 1] || '') ? 1 : 0; put(/[.,!?…]/.test(k) ? [0.15, 0] : k === 'oo' || k === 'ou' ? VOW.u : k === 'ow' ? VOW.o : /^(ee|ea|ie|y)$/.test(k) ? VOW.i : k[0] === 'a' && k[1] ? VOW.e : VOW[k]); }
  return out.length ? out : [A_];
}
// one person saying something: parts [[as it was spoken, Malayalam, English], ...]
class Speech {
  constructor(V, parts, o) { this.V = V; this.parts = parts; this.o = o; this.t = 0; this.wait = 0; this.over = false; this.cue = null; this.live = null; this.rate = o.rate || 1; this.cues = null; if (V.index !== undefined) this._lay(); }
  // what's said when: the phrases' own times where it's been spoken, else about as long as it takes
  _lay() {
    const V = this.V; let t = 0; this.cues = []; this.clips = [];
    for (const [k, ml, en] of this.parts) {
      const c = V.on && V.find(k, this.o.voice), P = ml ? pair(ml, en) : pair(en, en), len = P.map((p) => (p.act ? 0.9 : Math.max(0.6, (ml ? p.t.length * 0.068 : p.t.length * 0.06) + 0.2) + (p.rest ? 0.4 : 0.1))), sum = len.reduce((a, b) => a + b, 0) || 1;
      let ends = c && c.ends.length === P.length ? c.ends : null; if (!ends) { let a = 0; const all = c ? c.ends[c.ends.length - 1] : sum; ends = len.map((l) => (a += l * all / sum)); }
      if (c) this.clips.push({ ...c, at: t, src: null, gone: false, buf: V.fetch(c) });
      let a = 0; P.forEach((p, i) => { this.cues.push(...cut({ ...p, ml: !!ml, a: t + a / this.rate, b: t + ends[i] / this.rate })); a = ends[i]; }); t += a / this.rate + 0.22;
    }
    this.secs = Math.max(0.5, t - 0.22) + (this.o.how < 1 ? 0.15 : 0.35); this.heard = this.clips.length > 0;
  }
  update(dt, still) {
    const V = this.V; if (this.over) return; if (!this.cues) { if (V.index === undefined && (this.wait += dt) < WAIT) return; this._lay(); this.wait = 0; }
    if (still) { this._quiet(); return; }
    const L = this.live, ctx = V.ctx, c = this.clips.find((q) => !q.gone && this.t >= q.at - 1e-3);
    // (its sound still on its way: the words wait for it, a moment)
    if (c && !L && c.buf.now === undefined && (c.wait = (c.wait || 0) + dt) < WAIT) { this.cue = null; return; }
    // (by the sound's own clock while it plays: the words never run ahead of it or behind)
    if (L && ctx?.state === 'running') this.t = Math.max(this.t, L.base + (ctx.currentTime - L.t0)); else if (!c?.buf.now || ctx?.state !== 'running') this.t += dt;
    if (L && this.t >= L.clip.at + L.clip.secs / this.rate) { L.clip.gone = true; this.live = null; }
    if (c && !this.live && !c.gone) { if (c.buf.now) this._play(c); else if (c.buf.now === null || this.t > c.at + c.secs / this.rate) c.gone = true; }
    if (this.live && this.o.at) this._place(0.08);
    let q = null; for (const x of this.cues) if (this.t >= x.a - 0.02) q = x; else break; this.cue = q; if (this.t >= this.secs) { this.over = true; this.cue = null; this._quiet(); this.o.end?.(); }
  }
  _play(c) {
    const V = this.V, ctx = V.ctx, bus = V.bus; if (!ctx || !bus || ctx.state !== 'running') return; const from = Math.max(0, (this.t - c.at) * this.rate); if (from >= c.buf.now.duration - 0.02) { c.gone = true; return; }
    const s = ctx.createBufferSource(), g = ctx.createGain(), N = [s, g]; s.buffer = c.buf.now; s.playbackRate.value = this.rate; let last = s; const on = (n) => { last.connect(n); last = n; N.push(n); return n; };
    // (what it comes through: a phone, the car's radio, the police wireless, a loudspeaker on a jeep)
    const F = FX[this.o.phone ? 'phone' : this.o.fx]; if (F) { if (F[4]) { const w = on(ctx.createWaveShaper()); w.curve = crush(F[4]); } const a = on(ctx.createBiquadFilter()), b = on(ctx.createBiquadFilter()), m = on(ctx.createBiquadFilter()); a.type = 'highpass'; a.frequency.value = F[0]; b.type = 'lowpass'; b.frequency.value = F[1]; m.type = 'peaking'; m.frequency.value = F[2]; m.gain.value = F[3]; m.Q.value = 0.8; if (F[5]) V.hiss(this, F[5]); }
    this.far = this.pan = null; if (this.o.at) { this.far = on(ctx.createBiquadFilter()); this.far.type = 'lowpass'; if (ctx.createStereoPanner) this.pan = on(ctx.createStereoPanner()); }
    const ear = this.ear = ctx.createAnalyser(); ear.fftSize = 1024; last.connect(ear); N.push(ear); last.connect(g); g.connect(bus); const at = ctx.currentTime + 0.01; g.gain.value = this.o.at ? 0 : this.o.loud ?? 1; s.start(at, from); this.live = { clip: c, src: s, g, N, t0: at, base: Math.max(this.t, c.at) }; s.onended = () => { for (const n of N) try { n.disconnect(); } catch { /* gone */ } }; if (this.o.at) this._place(0);
  }
  _place(k) { const V = this.V, p = this.o.at(), r = this.o.reach || [2.6, 26], S = p && V.audio._spatial(p, r[0], 1.5, r[1]); if (!S) return; this.near = S.gain; const t = V.ctx.currentTime, v = S.gain * (this.o.loud ?? 1) * (V.main ? 0.35 : 1), set = (q, x) => (k ? q.setTargetAtTime(x, t, k) : q.setValueAtTime(x, t)); set(this.live.g.gain, v); set(this.far.frequency, Math.min(14000, S.air)); if (this.pan) set(this.pan.pan, S.pan * 0.8); }
  _quiet() { if (this.noise) { const { n, g } = this.noise, t = this.V.ctx.currentTime; this.noise = null; try { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0.09, t); g.gain.linearRampToValueAtTime(0, t + 0.09); n.stop(t + 0.12); } catch { /* ended */ } } const L = this.live; if (!L) return; this.live = null; const t = this.V.ctx.currentTime; try { L.g.gain.cancelScheduledValues(t); L.g.gain.setTargetAtTime(0, t, 0.02); L.src.stop(t + 0.12); } catch { /* ended */ } }
  // how far open their mouth is: as loud as it is this moment against how loud they've been, and as the vowel goes that they're about at (nobody to hear: open and shut
  // about as fast as one talks); and the lips: drawn wide for an "ee", round for an "oo"
  open() {
    this.lip = this.press = 0; if (this.over || !this.cue || this.cue.act) return 0; const c = this.cue, V = (c.vow ||= vowels(c.t || c.en || '')), at = Math.max(0, (this.t - c.a) / Math.max(0.1, c.b - c.a) * V.length), i = Math.min(V.length - 1, Math.floor(at)), q = V[i] || A_, f = at - i; this.lip = q[1]; if (q[2] && f < 0.34) this.press = 1 - f / 0.34;
    if (this.live && this.ear) { this.ear.getFloatTimeDomainData(_wave); let s = 0; for (let i = 0; i < _wave.length; i++) s += _wave[i] * _wave[i]; const l = Math.sqrt(s / _wave.length); this.peak = Math.max(0.05, l, (this.peak || 0) * 0.997); const o = l < 0.008 ? 0 : Math.min(1, Math.max(0, l / this.peak - 0.1) / 0.55) ** 0.75; return o * q[0] * (1 - 0.92 * this.press); }
    return this.heard && this.V.ctx?.state === 'running' ? 0 : Math.max(0, Math.sin(this.t * 17) * 0.55 + Math.sin(this.t * 7.3) * 0.4 + 0.12) * q[0] * (1 - 0.92 * this.press);
  }
  _mouth(shut) { const h = this.o.mouth?.(); if (this.lips && this.lips !== h) this.lips.mouth = this.lips.wide = this.lips.press = this.lips.brow = 0; this.lips = h; if (h) { h.mouth = shut ? 0 : this.open(); h.wide = shut || !h.mouth ? 0 : this.lip; h.press = shut || !this.live ? 0 : this.press; const F = LOOKS[this.o.mood]; h.brow = shut ? 0 : (F ? F[1] : 0) + (h.mouth > 0.75 ? 0.35 : 0); if (!shut && F?.[0]) h.joy = Math.max(h.joy || 0, F[0]); } }   // (and the brows go up on a word that's stressed)
  stop() { if (this.over) return; this.over = true; this.cue = null; this._quiet(); this._mouth(true); this.o.end?.(); }
}

export class Voice {
  constructor(settings, game = null) { this.settings = settings; this.game = game; this.index = undefined; this.kept = new Map(); this.main = null; this.air = null; this.street = []; this.sub = null; this.Rec = globalThis.vettaDesktop ? null : globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition || null; }   // (the installed game has no such service to ask)
  get audio() { return this.game?.audio; }
  get ctx() { return this.audio?.ready ? this.audio.ctx : null; }
  get bus() { return this.audio?.buses?.voice; }
  get on() { return this.settings.gameplay.voices !== false && (this.settings.audio.master ?? 1) > 0 && (this.settings.audio.voice ?? 1) > 0; }
  // the list of what's been spoken (undefined till it's come, null if there's none)
  load() { return (this._load ||= fetch(`${DIR}index.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((I) => (this.index = I))); }
  // whose voices to look for a line in: one of the cast's own, or the street's (the younger first or the older)
  static whose({ who = null, sex = 'm', age = 40 } = {}) { if (who) return [who]; const s = sex === 'f' || age < 12 ? 'f' : 'm', a = age < 45 ? 1 : 2;   // (a small child's is a light one, boy or girl)
    return [`${s}${a}`, `${s}${3 - a}`]; }
  find(text, voices) { const I = this.index; if (!I || !text) return null; const k = key(text); for (const v of voices) { const l = I[v]?.lines[k]; if (l) return { id: `${v}|${k}`, file: I[v].file, from: l[0], len: l[1], ends: l.slice(2).map((x) => x / 100), secs: l[l.length - 1] / 100 }; } return null; }
  // how long somebody takes to say it
  secs(parts, o) { const s = new Speech(this, parts, { ...o, voice: o.voice || Voice.whose(o) }); return s.cues ? s.secs : null; }
  // a clip's sound: { now: undefined while it's coming | null none | AudioBuffer }
  fetch(c) {
    let e = this.kept.get(c.id); if (e) { this.kept.delete(c.id); this.kept.set(c.id, e); return e; }
    e = { now: undefined }; this.kept.set(c.id, e); while (this.kept.size > KEEP) this.kept.delete(this.kept.keys().next().value);
    const ctx = this.ctx; if (!ctx) { e.now = null; this.kept.delete(c.id); return e; }
    e.got = fetch(DIR + c.file, { headers: { Range: `bytes=${c.from}-${c.from + c.len - 1}` } }).then(async (r) => { if (!r.ok) throw new Error(r.status); const b = await r.arrayBuffer(); return ctx.decodeAudioData(r.status === 206 ? b : b.slice(c.from, c.from + c.len)); }).then((b) => { e.now = b; }).catch(() => { e.now = null; this.kept.delete(c.id); });
    return e;
  }
  // (what's likely to be said next, fetched beforehand)
  ahead(parts, o) { if (this.on && this.index) for (const p of parts) { const c = this.find(p[0], Voice.whose(o)); if (c) this.fetch(c); } }
  // parts: [[as it was spoken, Malayalam, English], ...]. who: one of the cast, or { sex, age, seed } of somebody in the street;
  // name, color: for the subtitle; phone; at(): where they are; mouth(): their body (player/Human.js), its lips moved with it; how: 2 to you, 1 aloud, 0.5 to each other. -> a Speech
  say(parts, o = {}) {
    this.load(); const street = !!o.at, q = { how: 2, ...o, voice: Voice.whose(o) }, M = MOODS[o.mood]; if (!o.who) q.rate = (0.95 + (hash(o.seed ?? o.name) % 100) / 1000) * (o.age > 68 ? 0.95 : o.age < 16 ? 1.3 - o.age * 0.014 : 1); if (o.how < 1 && !o.onair) q.loud = 0.8; if (M) { q.rate = (q.rate || 1) * M[0]; q.loud = (q.loud ?? 1) * M[1]; }
    const s = new Speech(this, parts, q); if (o.onair) { this.air?.stop(); this.air = s; return s; } if (!street) { this.main?.stop(); this.main = s; } else { this.street = this.street.filter((x) => { if (x.o.id === undefined || x.o.id !== o.id) return true; x.stop(); return false; }); if (this.street.length > 2) { const w = this.street.reduce((a, b) => (b.o.how < a.o.how ? b : a)); if (w.o.how <= q.how) { w.stop(); this.street = this.street.filter((x) => x !== w); } } this.street.push(s); }
    if (!parts.some((p) => p[1])) this._device(parts.map((p) => p[2]).join(' '), o); return s;
  }
  // English, by a voice that's on the device itself, if there's one (Port Halvern)
  _device(text, { who = '', sex = 'm', at = null } = {}) {
    const S = globalThis.speechSynthesis; if (!S || at || !this.on) return; let L = []; try { L = S.getVoices().filter((v) => /^en\b|^en[-_]/i.test(v.lang) && v.localService); } catch { /* none */ } if (!L.length) return;
    const u = new SpeechSynthesisUtterance(text.replace(/\([^)]*\)/g, '')), h = hash(who); u.voice = L[h % L.length]; u.lang = u.voice.lang; u.pitch = (sex === 'f' ? 1.1 : 0.85) + (h % 20) / 100; u.rate = 1 + (h % 9) / 100; u.volume = Math.min(1, (this.settings.audio.master ?? 0.8) * (this.settings.audio.voice ?? 1)); try { S.cancel(); S.speak(u); } catch { /* none */ }
  }
  // one of the things people say on the road (story/Voices.js, ROAD), by somebody ({ name, sex, age, seed }) beside you
  road(L, who, o = {}) { const p = L[Math.floor(Math.random() * L.length)]; return this.main ? null : this.say([[p[0], p[0], p[1]]], { sex: who?.sex, age: who?.age, seed: who?.seed, name: who?.name, ...o }); }
  update(dt, still = false) {
    if (this.air) { this.air.update(dt, still); if (this.air.over) this.air = null; }
    if (this.main) { this.main.update(dt, still); this.main._mouth(still); if (this.main.over) this.main = null; } for (const s of this.street) { s.update(dt, still); s._mouth(still); } if (this.street.some((s) => s.over)) this.street = this.street.filter((s) => !s.over);
    // the rest of the world a little quieter while somebody talks to you
    const loud = still ? 0 : this.main?.live ? 1 : Math.max(0, ...this.street.map((s) => (s.live && s.o.how >= 1 ? s.near || 0 : 0))) * 0.5; if (loud !== this.loud) { this.loud = loud; this.audio?.setSpeech?.(loud); }
    // one line on the screen: whoever speaks to you, else the loudest
    let b = this.main; if (!b) for (const s of this.street) if (s.cue && (!b || s.o.how > b.o.how || (s.o.how === b.o.how && (s.near || 0) > (b.near || 0)))) b = s; if (!b?.cue && this.air?.cue) b = this.air; this.sub?.show(b?.cue ? b : null, still);
  }
  // the hiss a wireless opens and closes with, for as long as somebody's on it
  hiss(s, k) { const c = this.ctx, b = this.audio.buffers?.white; if (!c || !b) return; const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime, len = s.live ? 0 : s.secs / s.rate; n.buffer = b; n.loop = true; f.type = 'bandpass'; f.frequency.value = 2100; f.Q.value = 0.9; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(k * 3, t + 0.02); g.gain.setTargetAtTime(k, t + 0.06, 0.05); n.connect(f).connect(g).connect(this.bus); n.start(t, Math.random()); s.noise = { n, g }; n.onended = () => { for (const x of [n, f, g]) x.disconnect(); }; n.stop(t + Math.max(0.3, len) + 0.5); }
  hush() { this.main?.stop(); this.main = null; try { globalThis.speechSynthesis?.cancel(); } catch { /* none */ } }
  get hears() { return !!this.Rec; }
  // listens for one sentence. on({ text, done, error })
  listen(on, lang = 'ml-IN') {
    if (!this.Rec) return null; this.stop(); this.hush(); const r = this.rec = new this.Rec(); r.lang = lang; r.interimResults = true; r.maxAlternatives = 1;
    let last = ''; r.onresult = (e) => { last = [...e.results].map((x) => x[0].transcript).join(' '); on({ text: last, done: false }); };
    r.onerror = (e) => { this.rec = null; on({ text: last, done: true, error: e.error }); on = () => {}; }; r.onend = () => { this.rec = null; on({ text: last, done: true }); on = () => {}; };
    try { r.start(); } catch { this.rec = null; return null; } return r;
  }
  stop() { try { this.rec?.abort(); } catch { /* ended */ } this.rec = null; }
}
