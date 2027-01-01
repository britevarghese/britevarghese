// Everything anybody says in Kerala, and by whom: what tools/voice/speak.py has to speak. (Run it again when lines change:
// only what's new is spoken.)   node tools/voice/lines.mjs [--count] > lines.json
import fs from 'node:fs'; import { fileURLToPath } from 'node:url'; import path from 'node:path';
import { key, phrases } from '../../src/audio/phrases.js'; import { ML } from '../../src/story/Malayalam.js'; import * as V from '../../src/story/Voices.js'; import * as D from '../../src/story/StoryData.js';
import { LIFE } from '../../src/story/Lives.js'; import { GOODS, canISee } from '../../src/world/Goods.js'; import { ANY, FOLK, LIFE_OF, NAME_ML, SAY, TURNS } from '../../src/story/Folk.js'; import { FRIENDS, TO, clock } from '../../src/ai/Mind.js';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), out = new Map();
// (numbers as they're read out; quotes and what's put in from the player aren't)
const NUM = { 14416: 'ഒന്ന്, നാല്, നാല്, ഒന്ന്, ആറ്' }, spoken = (t) => t.replace(/\{x\}[.,!?…]*\s*/g, '').replace(/,\s*(?=[.!?]|$)/g, '').replace(/\d+/g, (n) => NUM[n] || n).replace(/\s*&\s*/g, ' ആൻഡ് ').replace(/["“”]/g, '').replace(/\s+/g, ' ').trim();
// (how it's said, by what kind of thing it is: angry, afraid, sad, happy; most are said plainly)
const MOOD = { rude: 'angry', threat: 'angry', sex: 'angry', angry: 'angry', wasrude: 'angry', heardrude: 'angry', cold: 'angry', closed: 'angry', hi_rude: 'angry', bump: 'angry', near: 'angry', horn: 'angry', fight: 'angry', move: 'angry', again_: 'angry', whose: 'angry', unpaid: 'angry', thief: 'afraid', housethief: 'afraid', police_: 'afraid', gun_: 'afraid', help_: 'afraid', armed: 'afraid',
  parents: 'sad', past: 'sad', fear: 'sad', wrong: 'sad', sad: 'sad', lonely: 'sad', gone: 'sad', wassad: 'sad', joke: 'happy', happy: 'happy', washappy: 'happy', passed: 'happy', festival: 'happy', love: 'happy', praise: 'happy' };
let mood = null; const as = (k, f) => { mood = MOOD[k] || null; f(); mood = null; };
const add = (v, t, s = null) => { if (!t) return; const k = `${v}|${key(t)}`; if (!out.has(k)) out.set(k, { v, k: key(t), t, ...(mood ? { m: mood } : {}), p: phrases(spoken(s || t)).map((q) => ({ t: q.act ? '' : q.t, act: q.act ? 1 : 0, rest: q.rest })) }); };
const CAST = Object.keys(LIFE), MEN = ['m1', 'm2'], WOMEN = ['f1', 'f2'], ALL = [...MEN, ...WOMEN];
// ---- the story
D.useKeralaStory([]); const F = [{}, { babu: 'told', end: 'law' }, { babu: 'forgiven', end: 'money' }], both = (x) => (typeof x === 'function' ? F.flatMap((f) => x(f)) : x || []);
for (const m of D.STORY) { for (const [w, t] of [...both(m.intro), ...both(m.outro), ...both(m.after), ...m.steps.flatMap((s) => s.lines || [])]) add(w, ML[t]); for (const s of m.steps) for (const o of s.options || []) add('you', ML[o.en]); }
for (const m of fs.readFileSync(path.join(ROOT, 'src/story/Heist.js'), 'utf8').matchAll(/'(leena|sajan|babu|you|guard|customer|manager)', ?('(?:[^'\\]|\\.)*'|"[^"]*")/g)) add(m[1], ML[(0, eval)(m[2])]);
// ---- each of the cast
for (const w of CAST) {
  for (const L of Object.values(V.VOICES[w] || {})) for (const p of L) add(w, p[0]);
  for (const [k, L] of Object.entries(LIFE[w].lines)) as(k, () => { for (const l of L) add(w, l.say[0]); }); for (const a of LIFE[w].asks) for (const p of [a.say, a.yes, a.no]) add(w, p[0]);
  for (const [k, L] of Object.entries(ANY.lines)) as(k, () => { for (const l of L) if (/\{time\}/.test(l.say[0])) for (let h = 0; h < 24; h++) add(w, `${clock(h)[0]}.`); else add(w, l.say[0]); });
  for (const [k, L] of Object.entries(TURNS)) as(k, () => { for (const p of L) if (k === 'heardrude') for (const x of FRIENDS_OF(w)) add(w, p[0].replace('{xto}', TO[x])); else add(w, p[0]); });
  for (const p of V.RINGS[w] || []) add(w, p[0]); for (const [k, E] of Object.entries(V.EVENTS)) as(k, () => { for (const p of E[w] || E.any || []) add(w, p[0]); });
}
function FRIENDS_OF(w) { return Object.entries(FRIENDS).filter(([, L]) => L.includes(w)).map(([x]) => x); }
for (const [sc, w] of Object.entries({ photo_firoz: 'firoz', photo_anitha: 'anitha', photo_babu: 'babu', nandini_deal: 'nandini' })) for (const N of Object.values(V.TALKS[sc])) { add(w, N.say[0]); for (const [l] of N.opts || []) add('you', l[0]); }
// ---- you: what's offered to tap
for (const q of [...Object.values(SAY), ...V.DANGER_SAY]) add('you', q.ml); for (const L of Object.values(V.OPENERS)) for (const p of L) add('you', p[0]); for (const m of fs.readFileSync(path.join(ROOT, 'src/ai/Minds.js'), 'utf8').matchAll(/ml: '([^']+)'/g)) add('you', m[1]);
// ---- the street: two women's voices and two men's, one younger and one older of each
const who = (tag) => (tag === 'f' ? WOMEN : tag === 'm' ? MEN : tag === 'y' ? ['m1', 'f1'] : tag === 'o' ? ['m2', 'f2'] : ALL);
const each = (t, tag) => { const g = /\{(home|kin|love|worry|hope|time)\}/.exec(t)?.[1]; if (g === 'kin') { for (const [b, L] of Object.entries(LIFE_OF.kin)) for (const q of L) for (const v of b === 'y' || b === 'a' ? ['m1', 'f1'] : ['m2', 'f2']) add(v, t.replace('{kin}', q[0])); } else if (g === 'time') { for (let h = 0; h < 24; h++) for (const v of who(tag)) add(v, t.replace('{time}', clock(h)[0])); } else if (g) { for (const q of LIFE_OF[g]) for (const v of who(tag)) add(v, t.replace(`{${g}}`, q[0])); } else if (!/\{name\}/.test(t)) for (const v of who(tag)) add(v, t); };
for (const [k, L] of Object.entries(FOLK.lines)) as(k, () => { for (const l of L) each(l.say[0], l.tag); }); for (const a of FOLK.asks) for (const p of [a.say, a.yes, a.no]) each(p[0], a.tag);
for (const [k, L] of Object.entries(V.STREET)) as(k, () => { for (const p of L) each(p[0], k === 'hi_old' ? 'o' : k === 'hi_young' ? 'y' : null); }); for (const p of Object.values(V.TRADE)) each(p[0]); for (const [k, L] of Object.entries(V.SHOUT)) as(['police', 'gun', 'help', 'again'].includes(k) ? `${k}_` : k, () => { for (const p of L) each(p[0]); }); for (const L of Object.values(V.ROAD)) for (const p of L) each(p[0]);
for (const w of Object.values(GOODS)) add('you', canISee(w)[0]);   // (asked for over the counter)
for (const G of [V.CHATS, V.WATCH, V.RAIN]) for (const c of G) for (const p of c) each(p[0]); for (const [k, L] of Object.entries(ANY.lines)) as(k, () => { for (const l of L) each(l.say[0]); }); for (const [k, L] of Object.entries(TURNS)) if (k !== 'heardrude') as(k, () => { for (const p of L) each(p[0]); });
const NM = fs.readFileSync(path.join(ROOT, 'src/player/People.js'), 'utf8'), list = (n) => (0, eval)(new RegExp(`const ${n} = (\\[[^\\]]*\\])`).exec(NM)[1]); for (const [L, vs] of [[list('MEN'), MEN], [list('WOMEN'), WOMEN]]) for (const n of L) { if (!NAME_ML[n]) throw new Error('no Malayalam for ' + n); for (const v of vs) add(v, `ഞാൻ ${NAME_ML[n]}.`); }
for (const v of [...CAST, ...ALL]) add(v, V.DANGER[0]);
// ---- the lives they live (story/Living.js): each line in the voices of whoever may say it; the children's in the younger ones
{ const { LIVING, SCHOOLWALK } = await import('../../src/story/Living.js'); const F = ['mother', 'grandmother', 'gulf', 'wife'], M = ['father', 'grandfather', 'football'], OLD = ['o', 'grandfather', 'grandmother', 'grand', 'away'], YNG = ['child', 'y', 'mates', 'grown', 'couple', 'football', 'tocollege', 'fromcollege'];
  for (const L of Object.values(LIVING)) for (const l of L) { const n = l.need, sx = n.some((q) => F.includes(q)) || n.includes('f') ? 'f' : n.some((q) => M.includes(q)) || n.includes('m') || n.includes('mates') ? 'm' : null, ag = n.some((q) => OLD.includes(q)) ? 2 : n.some((q) => YNG.includes(q)) ? 1 : 0; for (const v of ALL) if ((!sx || v[0] === sx) && (!ag || +v[1] === ag)) add(v, l.say[0]); }
  for (const S of Object.values(SCHOOLWALK)) for (const [q, a] of S) { for (const v of ALL) add(v, q[0]); for (const v of ['f1', 'm1']) add(v, a[0]); } }
// ---- at an accident: the witnesses, the medics, the police
for (const [k, S] of Object.entries(V.SCENE)) { mood = /^(hold|crowd|way)$/.test(k) ? 'angry' : /^(call108|stay)$/.test(k) ? 'afraid' : null; for (const p of S.L) for (const v of S.v || ALL) add(v, p[0]); mood = null; }
// ---- on the air, and the police (story/Radio.js)
{ const R = await import('../../src/story/Radio.js'), all = (v, o) => { for (const L of Object.values(o)) for (const p of L) add(v, p[0]); }; for (const h of Object.keys(R.HOST)) all(h, R.HOST[h]); for (const p of [...R.NEWS.open, ...R.NEWS.close, ...R.NEWS.any]) add('vartha', p[0]); all('vartha', R.NEWS.of); all('vartha', R.NEWS.did); R.ADS.forEach((p, i) => add(`ad${1 + i % 2}`, p[0])); all('control', R.CONTROL); for (const c of Object.keys(R.COLOURS)) for (const k of Object.keys(R.KINDS)) add('control', R.seen(c, k)[0]); all('officer', R.HAILER); }
const A = [...out.values()]; if (process.argv.includes('--count')) { const c = {}; let n = 0; for (const a of A) { c[a.v] = (c[a.v] || 0) + 1; n += a.p.reduce((s, q) => s + q.t.length, 0); } console.log(A.length, 'lines', n, 'letters', c, 'latin or digits:', A.filter((a) => a.p.some((q) => /[a-z0-9{}]/i.test(q.t))).map((a) => a.t).slice(0, 8)); } else console.log(JSON.stringify(A));
