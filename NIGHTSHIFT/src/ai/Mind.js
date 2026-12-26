// The mind of somebody you talk to. What you say is understood by the ear (Ear.js, a small trained network); what they
// answer is their own: out of the life they've been given (story/Lives.js, Folk.js, Voices.js), by how far they trust you,
// the mood you've put them in, what's happened in the story, what they've already told you and what they remember of you.
// They ask you things and mind the answer, they go on when you ask why, they're hurt by an insult and thaw at an apology,
// friends hear how you treated their friends. All of it here, in the page, while the game runs; nothing is sent anywhere.
import { Ear, latin, sound } from './Ear.js';
import { LIFE } from '../story/Lives.js';
import { ANY, FOLK, LIFE_OF, NAME_ML, SAY, TURNS } from '../story/Folk.js';
import { VOICES, STREET, TRADE, DANGER, DANGER_SAY, about } from '../story/Voices.js';
import { living } from '../story/Living.js';

const any = (L) => L[Math.floor(Math.random() * L.length)], clamp = (x, a, b) => Math.max(a, Math.min(b, x)), isMl = (s) => /[\u0d00-\u0d7f]/.test(s);
// what each thing you say does to how they feel [mood, trust], and what goes with their answer [mood shown, hands]
const FEEL = { rude: [-0.45, -4], threat: [-0.55, -8], sex: [-0.4, -5], lie: [-0.15, -1], praise: [0.2, 2], thanks: [0.12, 1], sorry: [0.45, 2], sad: [0.05, 2], scared: [0.05, 1], happy: [0.15, 1], me: [0.1, 2], like: [0.08, 1], how: [0.05, 1], joke: [0.05, 0], family: [0, 0], help: [0, 1], gun: [-0.1, -2], trust: [0.02, 0], fine: [0.03, 0] };
const SHOW = { rude: ['angry', 'annoyed'], threat: ['angry', 'annoyed'], sex: ['angry', 'annoyed'], lie: ['wary', 'shake'], praise: ['amused', 'nod'], thanks: ['warm', 'nod'], sorry: ['warm', 'nod'], sad: ['warm', 'nod'], scared: ['warm', 'nod'], happy: ['amused', 'laugh'], joke: ['amused', 'laugh'], bye: ['calm', 'wave'], hi: ['warm', 'none'], secret: ['wary', 'none'], traitor: ['wary', 'none'], photo: ['wary', 'none'], police: ['wary', 'none'], gun: ['wary', 'shake'], fear: ['sad', 'none'], parents: ['sad', 'none'], past: ['sad', 'none'], dream: ['warm', 'none'], love: ['amused', 'laugh'], way: ['calm', 'point'], race: ['proud', 'none'], no: ['calm', 'nod'], bored: ['amused', 'none'], robot: ['amused', 'laugh'], drink: ['calm', 'shake'], lend: ['amused', 'shake'], wrong: ['sad', 'none'], health: ['calm', 'none'] };
// (talk that's about the talk, not a subject)
const LINK = new Set(['why', 'more', 'really', 'what', 'yes', 'no', 'ok', 'fine', 'hi', 'bye', 'thanks', 'sorry']);
const ANSWER = new Set(['yes', 'no', 'ok', 'fine', 'happy', 'sad', 'scared', 'angry', 'bored', 'thanks', 'praise', 'really', 'food', 'tea', 'like', 'sleep', 'else', 'health']);
export const FRIENDS = { leena: ['babu', 'sajan', 'firoz'], babu: ['leena', 'sajan', 'unni', 'anitha', 'rajan'], sajan: ['leena', 'babu'], firoz: ['leena', 'babu', 'anitha'], anitha: ['babu', 'rajan', 'firoz'], rajan: ['anitha', 'babu'], unni: ['babu', 'sajan'] };
export const TO = { leena: 'ലീനയോട്', babu: 'ബാബുവേട്ടനോട്', sajan: 'സജനോട്', firoz: 'ഫിറോസിനോട്', anitha: 'അനിതയോട്', rajan: 'രാജേട്ടനോട്', unni: 'ഉണ്ണിയോട്', shibu: 'ഷിബുവിനോട്', nandini: 'നന്ദിനി മാഡത്തോട്', mathew: 'മാത്യുവിനോട്', biju: 'ബിജുവിനോട്' };
const EN = { leena: 'Leena', babu: 'Babu', sajan: 'Sajan', firoz: 'Firoz', anitha: 'Anitha', rajan: 'Rajan', shibu: 'Shibu', nandini: 'Nandini Varma', mathew: 'Mathew', biju: 'Biju', unni: 'Unni' };
// ---- whose name was that: by how it sounds, in any spelling
const plain = (w) => sound(w).replace(/[eiy]+/g, 'i').replace(/(.)\1+/g, '$1');
const WHO = Object.entries({ leena: ['ലീന', 'leena', 'lina', 'leene', 'ലീനേ'], babu: ['ബാബു', 'babu'], sajan: ['സജൻ', 'സജാ', 'sajan'], firoz: ['ഫിറോസ്', 'firoz', 'firos', 'feroz'], anitha: ['അനിത', 'anitha', 'anita', 'anithe', 'അനിതേ'], rajan: ['രാജൻ', 'രാജേട്ടൻ', 'rajan', 'rajettan'], shibu: ['ഷിബു', 'shibu', 'കടുവ', 'kaduva', 'tiger'], nandini: ['നന്ദിനി', 'nandini', 'varma'], mathew: ['മാത്യു', 'mathew', 'mathyu', 'matthew'], biju: ['ബിജു', 'biju'], unni: ['ഉണ്ണി', 'unni'] }).map(([k, L]) => [k, L.map((w) => plain(w).slice(0, 7))]);
// (English words that sound like one of them)
const NOTWHO = /\b(anything|anyth\w*|any\s?time|union|unit\w*|unique|bab(?:y|ies)|line\w*|linen|shiv\w*|mat(?:e|es|ch|ches|ter|ters)|maths?|mathematic\w*|sudden|unless|until|under\w*|unhappy|unkind|raj\w{0,1}|ship\w*|sheep|nandi|nanni)\b/gi;
export function names(text) {
  const W = plain(String(text).replace(NOTWHO, ' ').replace(/ഉണ്ണിയപ്പ\S*|unniyapp?a\w*/gi, ' ')).split(' '), out = []; for (const w of W) for (const [k, L] of WHO) if (L.some((r) => w.startsWith(r)) && !out.includes(k)) out.push(k);
  return out;
}

// ---- what they learn of you: your name, what you like or can't stand
const HINT = { me: [/(?:my name(?:'s| is)?|name is|i am called|they call me|people call me|everyone calls me|just call me|call me|this is|i am|i'm|njan|ente peru|enne)\s+(?:is\s+)?([\p{L}\p{M}]{2,16})/iu, /(?:എന്റെ പേര്|പേര്|ഞാൻ|എന്നെ)\s+([\u0d00-\u0d7f\u200c\u200d]{2,16})/u, /^([\p{L}\p{M}\u200c\u200d]{2,16})(?:\s+(?:എന്നാ|എന്നാണ്|ennaanu|ennanu|aanu))/iu] };
const NOTNAME = /^(a|an|the|not|your|you|from|here|fine|good|sorry|just|so|very|happy|sad|driver|ഡ്രൈവർ|ഡ്രൈവറാ|ഇവിടെ|വന്നു|is|aanu|driveraa?|oru|enna|vilichal|വിളിച്ചാൽ)$/i;
function learnName(text) { for (const r of HINT.me) { const m = r.exec(text); if (m && !NOTNAME.test(m[1])) { let n = m[1].replace(/(എന്നാണ്|എന്നാ|ആണ്)$/u, ''); if (isMl(n)) n = n.replace(/്$/, '്'); else n = n[0].toUpperCase() + n.slice(1).toLowerCase(); return n.length > 1 ? n : null; } } return null; }
function learnLike(text) {
  const t = text.trim().replace(/[.!?]+$/, ''); let m = /^(?:എനിക്ക്|എനിക്കും)?\s*(.+?)\s*(?:വലിയ|ഒരുപാട്|ഭയങ്കര|ഒട്ടും|തീരെ|നല്ല)?\s*(ഇഷ്ട\S*)$/u.exec(t); if (m) return { x: m[1], no: /ഇഷ്ടമല്ല|ഇഷ്ടമില്ല/.test(m[2]) };
  m = /^i\s+(?:really |quite |do )?(don'?t like|do not like|hate|can'?t stand|like|love|enjoy|adore|prefer)\s+(.{2,40})$/i.exec(t) || /^my favou?rite (\w+) is (.{2,30})$/i.exec(t); if (m) return { x: m[2].replace(/\b(very much|a lot|so much)\b/i, '').trim(), no: /don|do not|hate|stand/i.test(m[1]) };
  m = /^(?:enik\w*|enikk\w*)\s+(.+?)\s*(?:valiya|orupad\w*|bhayankara|ottum|nalla)?\s*(ish?t\S*)$/i.exec(t); if (m) return { x: m[1], no: /mall|milla/i.test(m[2]) }; return null;
}
// (a name in the other letters)
const across = (x) => (isMl(x) ? latin(x).replace(/aa/g, 'a').replace(/^./, (c) => c.toUpperCase()) : x);
// the hour, as one says it: [Malayalam, English]
const HOUR = ['പന്ത്രണ്ട്', 'ഒരു', 'രണ്ട്', 'മൂന്ന്', 'നാല്', 'അഞ്ച്', 'ആറ്', 'ഏഴ്', 'എട്ട്', 'ഒമ്പത്', 'പത്ത്', 'പതിനൊന്ന്'], HOUR_EN = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'];
export const clock = (h) => { const H = Math.floor(h) % 24, p = H < 4 ? ['രാത്രി', 'at night'] : H < 11 ? ['രാവിലെ', 'in the morning'] : H < 12 ? ['പകൽ', 'in the morning'] : H < 15 ? ['ഉച്ചയ്ക്ക്', 'in the afternoon'] : H < 19 ? ['വൈകുന്നേരം', 'in the evening'] : ['രാത്രി', 'at night']; return [`${p[0]} ${HOUR[H % 12]} മണി കഴിഞ്ഞു`, `past ${HOUR_EN[H % 12]} ${p[1]}`]; };

// a stranger's life, the same whenever you meet them
export function lifeOf(who) {
  if (who.life) return who.life; let s = (Math.imul((who.seed ?? 1) | 0, 2654435761) ^ 0x51ed) >>> 0; const pick = (L) => { s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e37) >>> 0; return L[s % L.length]; };
  const b = who.age < 28 ? 'y' : who.age < 45 ? 'a' : who.age < 63 ? 'm' : 'o'; return (who.life = { home: pick(LIFE_OF.home), kin: pick(LIFE_OF.kin[b]), love: pick(LIFE_OF.love), worry: pick(LIFE_OF.worry), hope: pick(LIFE_OF.hope) });
}

// what belongs to one of them only: the lorry, the dog, the wife's name. Said to them, that's what it's about
const OWN = { leena: { 'token|queue|ക്യൂ|ടോക്കൺ': 'parents', 'chess|ചെസ്സ്': 'sport', 'muscat|മസ്കറ്റ്|insurance|ഇൻഷുറൻസ്': 'gulf', 'obituar|ചരമ': 'sleep' }, babu: { 'prema|പ്രേമ': 'marry', 'benz|bharat|ബെൻസ്|ഭാരത്': 'animal', 'paint|പെയിന്റ്|board|ബോർഡ്': 'dream' }, firoz: { 'ramla|റംല': 'marry', 'sharjah|ഷാർജ': 'past', 'maths|കണക്ക്|ulcer|അൾസർ': 'fear' }, sajan: { 'bullet|ബുള്ളറ്റ്': 'car', 'kunhiraman|കുഞ്ഞിരാമൻ': 'parents', 'gulikan|ഗുളികൻ|chenda|ചെണ്ട|drum': 'festival', 'tower|ടവർ': 'past', 'porotta|പൊറോട്ട': 'food' }, anitha: { 'husband|ഭർത്താവ്|ernakulam|എറണാകുള': 'marry', 'swift|സ്വിഫ്റ്റ്|brezza': 'car', 'pappad\\w*|പപ്പടം': 'past' }, rajan: { 'lakshmi|ലക്ഷ്മി': 'past', 'eyes?\\b|കണ്ണ്|night|രാത്രി': 'fear', 'sand|മണൽ|river|പുഴ': 'wrong' }, shibu: { 'skyline|സ്കൈലൈൻ': 'car', 'talap|തളാപ്പ്|clutch|ക്ലച്ച്': 'race', 'senna|സെന്ന|f1': 'sport', 'loan|ലോൺ|emi': 'secret' }, nandini: { 'transfer|സ്ഥലംമാറ്റ': 'past', 'resign|രാജി': 'leave', 'thrissur|തൃശ്ശൂർ|pooram|പൂരം': 'festival' }, unni: { 'radio|റേഡിയോ|ice plant|forty days|നാൽപ്പത്': 'past', 'college|കോളേജ്': 'dream' }, biju: { 'ten rupee|പത്ത് രൂപ': 'secret' } };
// what somebody in the street has lived, by what they're asked about (story/Living.js)
const LIVED = { family: 'kin', child: 'child', doing: 'doing', plans: 'plans', yesterday: 'yesterday', news: 'house', food: 'cook', robot: 'human', home: 'home', marry: 'marry', job: 'job', work: null };
// (what they've said already is kept in the save by a short mark of it, not word by word)
const mark = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
export class Mind {
  // who: one of the story's people, or null and ped: somebody in the street. w: what's kept of you (trust, what they know,
  // what they've said). ctx(): the hour, the rain, the police... ; done, flags: the story so far
  constructor({ who = null, ped = null, w, ctx, done = {}, flags = {}, trust = null, live = null }) {
    this.live = live; this.sk = ped ? mark : (s) => s;
    this.who = who; this.ped = ped; this.w = w; this.ctx = ctx; this.done = done; this.flags = flags; this._trust = trust || ((by) => { w.trust = clamp((w.trust || 0) + by, -100, 100); });
    w.said ||= {}; w.know ||= {}; this.mood = clamp((w.mood || 0) * 0.5, -1, 1); this.topic = null; this.pending = null; this.n = 0; this.gave = {}; this.asked = 0; this.quiet = 0; this.used = [];
    if (ped) { const p = ped.who; this.life = lifeOf(p); this.tags = [p.age < 28 ? 'y' : p.age > 62 ? 'o' : '', p.sex === 'f' ? 'f' : 'm', p.temper < 0.16 ? 'r' : ''].filter(Boolean); }
  }
  // everything they have to say on it, in the order it comes out; `shut`: there's more, but not for you yet
  bank(k) {
    const T = this.w.trust || 0, can = (l) => l.done.every((d) => this.done[d]) && !l.not.some((d) => this.done[d]); let shut = false, L = [];
    const old = (V, key) => (V?.[key] || []).map((say) => ({ say, min: -999, done: [], not: [], tag: null }));
    if (this.who) {
      const V = VOICES[this.who], own = (LIFE[this.who]?.lines[k] || []).filter(can); L = [...old(V, k === 'job' ? 'work' : k), ...own.filter((l) => l.min <= T)]; shut = own.some((l) => l.min > T);
      if (!L.length && k === 'work') L = old(V, 'work');
    } else {
      // (their own life first, and what it is just now: life/Life.js. Of what's said for anybody, only what fits with it)
      const T = this.live?.(), true_ = T && LIVED[k] ? living(LIVED[k], T).map((l) => ({ say: l.say, min: -999, done: [], not: [], tag: null })) : []; if (true_.length && ['family', 'child', 'doing', 'plans', 'yesterday', 'robot', 'marry'].includes(k) || (T && k === 'job' && true_.length)) return { L: true_, shut: false }; if (T && k === 'parents' && T.has('o') === false && T.has('child')) return { L: living('kin', T).map((l) => ({ say: l.say, min: -999, done: [], not: [], tag: null })), shut: false };
      const own = (FOLK.lines[k] || []).filter((l) => !l.tag || this.tags.includes(l.tag)), mine = own.filter((l) => l.tag), p = this.ped.who; L = mine.length && (mine.some((l) => l.tag === 'r') || k !== 'joke') ? [...mine, ...own.filter((l) => !l.tag)] : own;
      if (k === 'job' || k === 'who') { const t = TRADE[p.job]; if (t) { const say = k === 'who' ? [`ഞാൻ ${NAME_ML[p.name] || p.name}. ${t[0]}`, `I'm ${p.name}. ${t[1]}`] : t; if (k === 'who') { const i = `ഞാൻ ${NAME_ML[p.name] || p.name}.`; say.k = [[i, i, `I'm ${p.name}.`], [t[0], ...t]]; } L = [{ say, min: -999, done: [], not: [] }]; } }
      const S = { how: 'how', thanks: 'thanks', sorry: 'sorry', rude: 'rude', bye: 'bye', place: 'place', news: 'news', police: 'police', hi: 'hi' }[k]; if (S) L = [...L, ...old(STREET, S)]; if (!this.shuf) this.shuf = (p.seed ?? 0) % 7; if (L.length > 1 && !mine.length) L = [...L.slice(this.shuf % L.length), ...L.slice(0, this.shuf % L.length)]; if (true_.length) L = [...true_, ...(k === 'home' ? [] : L)];
    }
    return { L, shut };
  }
  // (.k: the lines it's made of, [as it's spoken, Malayalam, English]: audio/Voice.js knows them by their words. What's put
  // in from what you told them - your name, what you like - is on the screen only)
  fill(p, x = null, to = null) {
    const h = clock(this.ctx().hour ?? 12), F = this.life || {}, N = this.ped?.who.name; const put = (s, i) => s.replace(/\{(\w+)\}/g, (_, k) => (k === 'time' ? h[i] : k === 'name' ? (i ? N : NAME_ML[N] || N) || '' : k === 'xto' ? to || '' : k === 'x' ? (i ? across(x || '') : x || '') : F[k]?.[i] ?? ''));
    const out = [put(p[0], 0), put(p[1], 1)].map((s) => s.replace(/^[a-z]/, (c) => c.toUpperCase())); out.k = [[/\{x\}/.test(p[0]) ? p[0] : out[0], ...out]]; return out;
  }
  // their next line on a subject. null: none left
  next(k, fresh = true) {
    const { L, shut } = this.bank(k); let i = L.findIndex((l) => !(this.w.said[this.sk(l.say[1])] > 0)); if (i < 0 && !fresh) return null;
    if (i < 0) { const here = L.filter((l) => !this.used.includes(l.say[1])); if (!here.length) return shut && !this.gave.closed ? ((this.gave.closed = 1), { say: any(TURNS.closed), shut: true }) : null; i = L.indexOf(any(here)); }
    const l = L[i]; this.w.said[this.sk(l.say[1])] = 1; this.used.push(l.say[1]); return { say: l.say.k ? l.say : this.fill(l.say), more: L.some((q) => !(this.w.said[this.sk(q.say[1])] > 0)) || shut };
  }

  // ---- understanding
  hear(text) {
    const t = String(text || '').trim(), out = []; if (about(t) === 'danger') return { danger: true, M: [] };
    const W = Ear.hear(t, 5), parts = t.split(/[.?!,;।\n]+|\s+(?:and then|and also|പിന്നെ|pinne)\s+/i).map((s) => s.trim()).filter((s) => s.length > 1);
    if (W[0]?.is === 'danger' && W[0].p > 0.45) return { danger: true, M: [] };
    if (parts.length > 1 && parts.length < 6) { for (const p of parts) { const q = Ear.hear(p, 2)[0]; if (q && q.p > 0.55 && q.is !== 'else' && !out.some((o) => o.is === q.is)) out.push({ ...q, text: p }); } if (out.some((o) => o.is === 'danger')) return { danger: true, M: [] }; }
    let M = out.length > 1 ? out : W.length ? [{ ...W[0], text: t }] : []; const N = names(t).filter((x) => x !== this.who);
    if (M.length > 1) M = M.filter((m) => m.is !== 'hi' && m.is !== 'ok').length ? M.filter((m) => m.is !== 'hi' && m.is !== 'ok') : M.slice(0, 1);
    if (this.who && OWN[this.who] && (!M[0] || M[0].p < 0.9 || ['me', 'others', 'who', 'else', 'what', 'lend', 'like'].includes(M[0].is)) && !learnName(t)) for (const [r, k] of Object.entries(OWN[this.who])) if (new RegExp(isMl(r) && !/[a-z]/.test(r) ? r : `(?:${r})`, 'i').test(t)) { M = [{ is: k, p: 0.9, text: t }]; break; }
    return { M: M.slice(0, 2), W, N, text: t };
  }

  // ---- the first thing they say to you: null, or [words, { ask }] when there's something to remember
  first() {
    const w = this.w, K = w.know, now = Date.now(), away = w.last ? (now - w.last) / 60000 : 0, c = this.ctx(); let r = null;
    if (c.armed) r = [any(TURNS.armed), {}]; else if (c.heat && this.who !== 'sajan' && this.who !== 'shibu') r = [any(TURNS.heat), {}];
    else if (w.hurt) { this.mood = -0.45; r = [any(TURNS.wasrude), { mood: 'angry' }]; }
    else if (w.heard && this.who) { const h = w.heard; w.heard = null; this.mood -= 0.15; r = [this.fill(any(TURNS.heardrude), EN[h], TO[h]), { mood: 'wary' }]; r[0].k = [[r[0][0], ...r[0]]]; }
    else if (K.feel && away > 2) { const f = K.feel; K.feel = null; r = [any(TURNS[{ sad: 'wassad', scared: 'wasscared', happy: 'washappy' }[f]]), { mood: 'warm', ask: { yes: TURNS.better[0], no: f === 'happy' ? TURNS.worse[0] : TURNS.worse[0], good: f !== 'happy' } }]; }
    else if (w.talks > 1 && away > 60 * 24 * 3) r = [any(TURNS.long), { mood: 'warm' }]; else if (K.name && w.talks > 1 && Math.random() < 0.45) r = [this.fill(any(TURNS.named), K.name), { mood: 'warm' }];
    else if (K.like && w.talks > 2 && Math.random() < 0.25) r = [this.fill(any(TURNS.knowlike), K.like), { mood: 'amused' }];
    w.last = now; if (r?.[1].ask) this.pending = r[1].ask; return r;
  }

  // ---- what they say to that. -> { ml, en, mood, gesture, leave, suggest }
  reply(text) {
    this.n++; this.w.last = Date.now(); const H = this.hear(text); if (H.danger) return this._out(DANGER, 'danger', { mood: 'warm', gesture: 'none', suggest: DANGER_SAY });
    let M = H.M, top = M[0], P = this.pending; this.pending = null; const w = this.w, T = w.trust || 0;
    if (!text.trim() || !top) { this.quiet++; return this._out(any(TURNS.tired), null); }
    // (somebody named: it's about them, unless it's plainly about something else)
    if (H.N.length && (top.is === 'others' || top.p < 0.75 || ['who', 'home', 'how', 'trust', 'family', 'meet', 'marry', 'me', 'photo'].includes(top.is))) { for (const n of H.N) { const q = this.next(`@${n}`); if (q) { this.topic = `@${n}`; return this._out(q.say, 'others', { more: q.more, mood: n === 'mathew' ? 'wary' : 'calm' }); } } top = { is: 'others', p: 0.8 }; M = [top]; }
    // an answer to what they'd asked
    if (P) { const yn = this._yesno(text, top, P); if (yn !== null) { const p = yn ? P.yes : P.no; this._feel(yn ? 'fine' : 'no'); return this._out(this.fill(p), yn ? 'fine' : 'no', { mood: P.good === undefined ? 'amused' : yn ? 'warm' : 'sad', gesture: 'nod' }); } }
    // not sure what you meant, and more than one thing it may have been: those, to choose from. (One well ahead of the
    // rest: that, however faintly it was heard)
    const second = H.W[1]?.p || 0; if (top.p < 0.34 && !P && !(top.p > 0.07 && top.p > second * 1.8)) { const L = H.W.filter((m) => m.p > 0.07 && SAY[m.is] && m.is !== 'else').slice(0, 3); this.lost = (this.lost || 0) + 1; if (L.length > 1 && this.lost < 3) return this._out(any(TURNS.unsure), null, { mood: 'calm', suggest: L.map((m) => SAY[m.is]) }); if (top.p < 0.15) { top = { ...top, is: 'else' }; M = [top]; } } else this.lost = 0;
    for (const m of M) this._feel(m.is);
    // hurt: cold till you've said sorry; hurt again, gone
    const bad = M.find((m) => ['rude', 'threat', 'sex'].includes(m.is)); if (bad) { w.hurt = true; w.wronged = (w.wronged || 0) + 1; if (this.mood < -0.75) { const g = any(TURNS.gone); return this._out(g, bad.is, { leave: true }); } const q = this.next(bad.is) || { say: any(ANY.lines[bad.is] || ANY.lines.threat).say }; return this._out(q.say, bad.is); }
    if (M.some((m) => m.is === 'sorry') && w.hurt) { w.hurt = false; this.mood = Math.max(this.mood, 0); const own = this.next('sorry'); return this._out(own ? own.say : any(TURNS.thaw), 'sorry'); }
    if (this.mood < -0.4 && !['bye', 'help', 'sad', 'scared'].includes(top.is)) return this._out(any(TURNS.cold), 'angry', { mood: 'angry', gesture: 'none', suggest: [SAY.sorry, SAY.angry, SAY.bye] });
    const A = []; for (const m of M) { const a = this._answer(m, H); if (a && !A.some((q) => q.say[1] === a.say[1])) A.push(a); } if (!A.length) A.push({ say: any(TURNS.again) });
    const say = [A.map((a) => a.say[0]).join(' '), A.map((a) => a.say[1]).join(' ')]; say.k = A.flatMap((a) => a.say.k || [[a.say[0], ...a.say]]); const main = M[M.length - 1].is, opt = { more: A.some((a) => a.more), leave: main === 'bye' || this.quiet > 3, ...(A[A.length - 1].opt || {}) };
    // and now and then something they want to know from you
    if (!opt.leave && !opt.suggest && this.n > 1 && this.n - this.asked > 2 && !bad && say[1].length < 150 && !/\?\s*$/.test(say[1]) && Math.random() < 0.5) { const q = this._ask(); if (q) { say[0] += ` ${q.say[0]}`; say[1] += ` ${q.say[1]}`; say.k.push([q.say[0], ...q.say]); this.asked = this.n; this.pending = q; opt.suggest = [SAY.yes, SAY.no]; } }
    return this._out(say, main, opt);
  }
  _ask() { const A = (this.who ? LIFE[this.who]?.asks : FOLK.asks) || [], L = A.filter((a) => a.min <= (this.w.trust || 0) && (!a.tag || this.tags?.includes(a.tag)) && !this.w.said[this.sk(a.say[1])]); if (!L.length) return null; const a = any(L); this.w.said[this.sk(a.say[1])] = 1; return a; }
  _yesno(text, top, P) {
    // (plainly about something else: it's no answer)
    if (top.p > 0.6 && !ANSWER.has(top.is)) return null;
    const n = /ഇല്ല|അല്ല|വേണ്ട|\billa\b|\bella\b|\bvenda\b|\balla\b|\bno\b|\bnot\b|n't\b|never|nope/i.test(text) || top.is === 'no'; if (P.good !== undefined) { const down = ['sad', 'scared', 'angry', 'bored', 'no'].includes(top.is) || (n && !/കുഴപ്പമില്ല|kuzhappam|not bad/i.test(text)); if (down) return !P.good; if (['fine', 'happy', 'yes', 'ok', 'thanks', 'praise'].includes(top.is)) return P.good; return null; }
    if (n) return false; if (['yes', 'ok', 'fine', 'really', 'food', 'tea', 'like', 'happy'].includes(top.is)) return true; return top.p < 0.5 ? true : null;
  }
  _feel(is) {
    const F = FEEL[is]; if (!F) return; const k = (this.gave[is] = (this.gave[is] || 0) + 1), f = k > 2 && F[1] > 0 ? 0 : 1; this.mood = clamp(this.mood + F[0] * (k > 2 && F[0] > 0 ? 0.3 : 1), -1, 1); if (F[1] * f) this._trust(F[1]);
    if (F[1] < -3 && this.who && this.tell) for (const q of FRIENDS[this.who] || []) this.tell(q, this.who);
  }
  _answer(m, H) {
    const k = m.is, w = this.w, K = w.know;
    if (k === 'me') { const x = learnName(m.text || H.text); if (x) { K.name = x; return { say: this.fill(any(TURNS.dontcall.slice(0, this.who ? 3 : 2)), x), opt: { mood: 'warm', gesture: 'nod' } }; } }
    if (k === 'like') { const q = learnLike(m.text || H.text); if (q?.x && q.x.length < 42) { K[q.no ? 'hate' : 'like'] = q.x; return { say: this.fill(any(q.no ? TURNS.hates : TURNS.likes), q.x), opt: { mood: 'warm', gesture: 'nod' } }; } return { say: any(ANY.lines.fine).say }; }
    if (k === 'remember') return { say: this.fill(any(K.name ? TURNS.knowname : K.like ? TURNS.knowlike : TURNS.knownone), K.name || K.like) };
    if (k === 'sad' || k === 'scared' || k === 'happy') K.feel = k;
    if (k === 'what' && this.last) return { say: this.last };
    // why, and then?, really?: on with what it was about
    if ((k === 'why' || k === 'more' || k === 'really') && this.topic) { const q = this.next(this.topic, false); if (q) return q; }
    if (k === 'who' && this.who) { const q = this.next('who') || this.next('job'); if (q) { this.topic = 'past'; return q; } }
    const key = k === 'how' && this.gave.how > 1 ? 'health' : k; if (!LINK.has(k) && k !== 'else') this.topic = key; this.gave[`o${k}`] = 1;
    const q = this.next(key); if (q) return LINK.has(k) || k === 'how' || k === 'else' ? { ...q, more: false } : q;
    // (nothing of their own on it, or all of it told)
    const had = this.bank(key).L.length > 0; if (had && !LINK.has(k)) return { say: any(TURNS.again) };
    const G = ANY.lines[k] || ANY.lines.else, L = G.filter((l) => !this.used.includes(l.say[1])), l = any(L.length ? L : G); this.used.push(l.say[1]); return { say: this.fill(l.say) };
  }
  // what you might say next: more on this, then what they've most to tell about and you haven't asked
  _offer(is, more) {
    const out = []; if (this.w.hurt) out.push('sorry'); if (more) out.push(any(['why', 'more', 'really']));
    const own = this.who ? Object.keys(LIFE[this.who]?.lines || {}).filter((k) => SAY[k] && k !== is) : [...(this.live?.() ? ['doing', 'plans', 'yesterday', ...(this.live().has('nokids') ? [] : ['child'])] : []), 'family', 'home', 'dream', 'fear', 'news', 'place', 'food', 'past', 'weather', 'festival', 'bank', 'advice', 'joke', 'song', 'gulf', 'sport', 'job', 'age', 'film', 'animal'], left = own.filter((k) => !(this.gave[`o${k}`]) && !['rude', 'threat', 'sex', 'love', 'bye', 'sorry', 'yes', 'no', 'gun', 'lie', 'robot', 'drink', 'lend', 'sad', 'scared', 'happy', 'praise', 'politics'].includes(k) && this.bank(k).L.some((l) => !(this.w.said[this.sk(l.say[1])] > 0)) && (k !== 'traitor' && k !== 'photo' || (this.done.kl_biju && !this.done.kl_father)));
    while (out.length < 2 && left.length) { const k = left.splice(Math.floor(Math.random() * left.length), 1)[0]; out.push(k); this.gave[`o${k}`] = 1; } out.push(this.n > 3 || !left.length ? 'bye' : left.length ? any(left) : 'bye'); return [...new Set(out)].slice(0, 3).map((k) => SAY[k]);
  }
  _out(say, is, { more = false, leave = false, mood = null, gesture = null, suggest = null } = {}) {
    const S = SHOW[is] || ['calm', 'none'], k = say.k || [[say[0], say[0], say[1]]]; this.w.mood = this.mood; if (is !== null) this.last = say; if (say[0].length > 3 && this.w.know.name && this.who && !leave && this.n > 2 && Math.random() < 0.08 && !say[0].includes(this.w.know.name)) say = [`${this.w.know.name}, ${say[0]}`, `${across(this.w.know.name)}, ${say[1][0].toLowerCase()}${say[1].slice(1)}`.replace(/, i(?=[ '])/, ', I')];
    return { ml: say[0], en: say[1], k, mood: mood || (this.mood < -0.35 ? 'angry' : S[0]), gesture: gesture || S[1], leave, told: [], suggest: leave ? [] : suggest || this._offer(is, more), by: 'mind' };
  }
}
// how alike two things to say are, in what they mean (0..1): which of the answers offered is nearest to what was typed
export function alike(a, b) { const A = Ear.hear(a, 99), B = new Map(Ear.hear(b, 99).map((m) => [m.is, m.p])); let d = 0, x = 0, y = 0; for (const m of A) { const q = B.get(m.is) || 0; d += m.p * q; x += m.p * m.p; y += q * q; } return x && y ? d / Math.sqrt(x * y) : 0; }
