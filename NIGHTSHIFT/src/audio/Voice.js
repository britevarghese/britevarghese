// Malayalam aloud: what people say, by the voice the device has for it (none on some: then it's read), each a little
// different - and yours, by the browser's own speech recognition, if you choose to speak rather than type.
const hash = (s) => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const CAST = { leena: [1.0, 0.95], babu: [0.7, 0.88], firoz: [0.9, 0.95], sajan: [1.05, 1.18], anitha: [1.12, 1.1], rajan: [0.6, 0.78], shibu: [0.98, 1.2], nandini: [0.98, 0.96], mathew: [0.76, 0.86], biju: [0.9, 1.08], unni: [1.1, 0.95] };
export class Voice {
  constructor(settings) { this.settings = settings; this.list = []; const s = globalThis.speechSynthesis; if (s) { const get = () => { try { this.list = s.getVoices(); } catch { this.list = []; } }; get(); s.addEventListener?.('voiceschanged', get); } this.Rec = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition || null; }
  // (one that's on the device itself, if it has any, before one that's fetched from its maker)
  get voices() { const L = this.list.filter((v) => /^ml\b|^ml[-_]/i.test(v.lang)), own = L.filter((v) => v.localService); return own.length ? own : L; }
  get can() { return this.voices.length > 0; }
  say(text, { who = '', sex = 'm', age = 40, phone = false } = {}) {
    const S = globalThis.speechSynthesis; if (!S || this.settings.gameplay.voices === false || !this.can) return false;
    const u = new SpeechSynthesisUtterance(String(text).replace(/\([^)]*\)/g, '')), V = this.voices, f = CAST[who] || [(sex === 'f' ? 1.15 : 0.85) + (hash(who) % 20) / 100 - (age > 60 ? 0.12 : 0), 1.08 - Math.max(0, age - 45) / 160 + (hash(who) % 9) / 100];
    u.voice = V[hash(who) % V.length]; u.lang = u.voice.lang; u.pitch = f[0]; u.rate = f[1]; u.volume = Math.min(1, (this.settings.audio.master ?? 0.8) * (phone ? 0.9 : 1.1));
    try { S.cancel(); S.speak(u); } catch { return false; } return true;
  }
  hush() { try { globalThis.speechSynthesis?.cancel(); } catch { /* none */ } }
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
