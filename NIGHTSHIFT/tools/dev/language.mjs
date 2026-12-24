// Every line of the Kerala story in both languages: what's said, what's to be done, the missions' names, the decisions; the
// characters' own lines and the talks that carry the story (each way through one has to tell what it's there for).
//   node tools/dev/language.mjs
import fs from 'node:fs';
import { ML, TODO, TITLES, NAMES } from '../../src/story/Malayalam.js';
import * as V from '../../src/story/Voices.js';
import * as D from '../../src/story/StoryData.js';
import { LIFE } from '../../src/story/Lives.js';
import { ANY, FOLK, TURNS, SAY, LIFE_OF } from '../../src/story/Folk.js';
const MEANS = new Set([...fs.readFileSync(new URL('../brain/ask.txt', import.meta.url), 'utf8').matchAll(/^== (\w+)/gm)].map((m) => m[1]));
D.useKeralaStory([]); const STORY = D.STORY, bad = [], isMl = (s) => /[\u0d00-\u0d7f]/.test(s || ''); let n = 0;
const line = (t, w) => { n++; if (!isMl(ML[t])) bad.push(`${w}: no Malayalam for "${t}"`); };
const F = [{}, { babu: 'told', end: 'law' }, { babu: 'forgiven', end: 'money' }], both = (x) => (typeof x === 'function' ? F.flatMap((f) => x(f)) : x || []);
for (const m of STORY) {
  for (const [who, t] of [...both(m.intro), ...both(m.outro), ...both(m.after)]) { line(t, m.id); if (!D.CAST[who]) bad.push(`${m.id}: who is ${who}?`); }
  if (!m.script) for (const s of m.steps) { if (s.text) { n++; if (!isMl(TODO[s.text])) bad.push(`${m.id}: to do: "${s.text}"`); } for (const l of s.lines || []) line(l[1], m.id); if (s.ask) line(s.ask, m.id); for (const o of s.options || []) line(o.en, m.id);
    if (s.type === 'talk') { const T = V.TALKS[s.scene]; if (!T) bad.push(`${m.id}: ${s.scene} isn't written`); else if (!Object.values(T).some((q) => q.told)) bad.push(`${s.scene} tells nothing`); } }
  if (!isMl(TITLES[m.id])) bad.push(`${m.id}: its name`);
  for (const r of m.requires || []) if (r !== 'kl_prologue_manual' && !STORY.some((q) => q.id === r)) bad.push(`${m.id} needs ${r}`);
}
const H = fs.readFileSync(new URL('../../src/story/Heist.js', import.meta.url), 'utf8');
for (const m of H.matchAll(/'(?:leena|sajan|babu|you|guard|customer|manager)', ?('(?:[^'\\]|\\.)*'|"[^"]*")/g)) line((0, eval)(m[1]), 'the prologue');
const pair = (p, w) => { n++; if (/^\{\w+\}\.?$/.test(p?.[0])) return; if (!Array.isArray(p) || p.length !== 2 || !isMl(p[0]) || isMl(p[1]) || !p[1]) bad.push(`${w}: ${JSON.stringify(p)}`); };
for (const [k, T] of Object.entries(V.TALKS)) { for (const [id, N] of Object.entries(T)) { pair(N.say, `${k}.${id}`); if (!N.leave && !N.opts?.length) bad.push(`${k}.${id}: a dead end`); for (const [l, to] of N.opts || []) { pair(l, `${k}.${id}`); if (!T[to]) bad.push(`${k}.${id}: to ${to}`); } } const walk = (id, got, d) => { const N = T[id]; got ||= !!N.told; return N.leave || d > 14 ? got : N.opts.every(([, to]) => walk(to, got, d + 1)); }; if (!walk('start', false, 0)) bad.push(`${k}: a way through that tells nothing`); }
for (const [w, X] of Object.entries(V.VOICES)) { if (!LIFE[w] || !NAMES[w] || !D.CAST[w]) bad.push(`${w}: not in every cast`); if (!X.hi || !X.else || !X.bye) bad.push(`${w}: hello, goodbye and the rest`); for (const [k, L] of Object.entries(X)) L.forEach((p) => pair(p, `${w}.${k}`)); }
{ const R = await import('../../src/story/Radio.js'), w = (o, k) => { if (Array.isArray(o) && typeof o[0] === 'string') pair(o, k); else if (o && typeof o === 'object') for (const [q, v] of Object.entries(o)) w(v, `${k}.${q}`); }; w(R.HOST, 'radio'); w(R.NEWS, 'news'); w(R.ADS, 'adverts'); w(R.CONTROL, 'control room'); w(R.HAILER, 'loudspeaker'); }
for (const G of [V.STREET, V.SHOUT, V.RINGS, V.OPENERS, V.ROAD]) for (const [k, L] of Object.entries(G)) L.forEach((p) => pair(p, k)); for (const [k, p] of Object.entries(V.TRADE)) pair(p, k); for (const G of [V.CHATS, V.WATCH, V.RAIN]) for (const c of G) { if (c.length % 2) bad.push('an exchange with an odd line'); c.forEach((p) => pair(p, 'an exchange')); }
const IDS = new Set(STORY.map((m) => m.id)), life = (L, w, own) => { for (const [k, A] of Object.entries(L.lines)) { if (!MEANS.has(k) && !(k[0] === '@' && LIFE[k.slice(1)])) bad.push(`${w}.${k}: nothing one can say means that`); for (const l of A) { pair(l.say, `${w}.${k}`); for (const d of [...l.done, ...l.not]) if (!IDS.has(d)) bad.push(`${w}.${k}: ${d}?`); if (own && /\{/.test(l.say[0].replace(/\{(time|x)\}/g, ''))) bad.push(`${w}.${k}: a gap to fill`); } } for (const a of L.asks) for (const p of [a.say, a.yes, a.no]) pair(p || [], `${w} asks`); };
for (const [w, L] of Object.entries(LIFE)) life(L, w, true); life(FOLK, 'the street'); life(ANY, 'anybody', true); for (const [k, L] of Object.entries(TURNS)) L.forEach((p) => pair(p, `a turn: ${k}`)); for (const [k, q] of Object.entries(SAY)) { if (!MEANS.has(k)) bad.push(`to say: ${k}`); pair([q.ml, q.en], `to say: ${k}`); }
for (const G of Object.values(V.EVENTS)) for (const [k, L] of Object.entries(G)) L.forEach((p) => pair(p, k)); for (const [k, L] of Object.entries(LIFE_OF)) (Array.isArray(L) ? L : Object.values(L).flat()).forEach((p) => pair(p, `a life: ${k}`)); pair(V.DANGER, 'danger'); V.DANGER_SAY.forEach((q) => pair([q.ml, q.en], 'danger'));
console.log(bad.length ? bad.join('\n') : `${n} lines, all in both languages`); process.exit(bad.length ? 1 : 0);
