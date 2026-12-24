// Every line of the Kerala story in both languages: what's said, what's to be done, the missions' names, the decisions; the
// characters' own lines and the talks that carry the story (each way through one has to tell what it's there for).
//   node tools/dev/language.mjs
import fs from 'node:fs';
import { ML, TODO, TITLES, NAMES } from '../../src/story/Malayalam.js';
import * as V from '../../src/story/Voices.js';
import * as D from '../../src/story/StoryData.js';
import { createRequire } from 'node:module';
const { SCENES, CAST, PAST, CHOICES, LATER } = createRequire(import.meta.url)('../../server/mind-cast.js');
D.useKeralaStory([]); const STORY = D.STORY, bad = [], isMl = (s) => /[\u0d00-\u0d7f]/.test(s || ''); let n = 0;
const line = (t, w) => { n++; if (!isMl(ML[t])) bad.push(`${w}: no Malayalam for "${t}"`); };
const F = [{}, { babu: 'told', end: 'law' }, { babu: 'forgiven', end: 'money' }], both = (x) => (typeof x === 'function' ? F.flatMap((f) => x(f)) : x || []);
for (const m of STORY) {
  for (const [who, t] of [...both(m.intro), ...both(m.outro), ...both(m.after)]) { line(t, m.id); if (!D.CAST[who]) bad.push(`${m.id}: who is ${who}?`); }
  if (!m.script) for (const s of m.steps) { if (s.text) { n++; if (!isMl(TODO[s.text])) bad.push(`${m.id}: to do: "${s.text}"`); } for (const l of s.lines || []) line(l[1], m.id); if (s.ask) line(s.ask, m.id); for (const o of s.options || []) { line(o.en, m.id); if (!CHOICES[o.set.join(':')]) bad.push(`${m.id}: the server doesn't know ${o.set.join(':')}`); }
    if (s.type === 'talk') { const S = SCENES[s.scene], T = V.TALKS[s.scene]; if (!S || S.who !== s.with) bad.push(`${m.id}: ${s.scene} on the server`); if (!T) bad.push(`${m.id}: ${s.scene} isn't written`); else { const told = Object.values(T).map((q) => q.told).filter(Boolean); for (const k of told) if (!S?.tells[k]) bad.push(`${s.scene}: ${k}`); if (!told.length) bad.push(`${s.scene} tells nothing`); } } }
  if (!isMl(TITLES[m.id])) bad.push(`${m.id}: its name`); if (!PAST[m.id]) bad.push(`${m.id}: the server's past`);
  for (const r of m.requires || []) if (r !== 'kl_prologue_manual' && !STORY.some((q) => q.id === r)) bad.push(`${m.id} needs ${r}`);
}
const H = fs.readFileSync(new URL('../../src/story/Heist.js', import.meta.url), 'utf8');
for (const m of H.matchAll(/'(?:leena|sajan|babu|you|guard|customer|manager)', ?('(?:[^'\\]|\\.)*'|"[^"]*")/g)) line((0, eval)(m[1]), 'the prologue');
const pair = (p, w) => { n++; if (!Array.isArray(p) || p.length !== 2 || !(isMl(p[0]) || p[0].startsWith('...')) || isMl(p[1]) || !p[1]) bad.push(`${w}: ${JSON.stringify(p)}`); };
for (const [k, T] of Object.entries(V.TALKS)) { for (const [id, N] of Object.entries(T)) { pair(N.say, `${k}.${id}`); if (!N.leave && !N.opts?.length) bad.push(`${k}.${id}: a dead end`); for (const [l, to] of N.opts || []) { pair(l, `${k}.${id}`); if (!T[to]) bad.push(`${k}.${id}: to ${to}`); } } const walk = (id, got, d) => { const N = T[id]; got ||= !!N.told; return N.leave || d > 14 ? got : N.opts.every(([, to]) => walk(to, got, d + 1)); }; if (!walk('start', false, 0)) bad.push(`${k}: a way through that tells nothing`); }
for (const [w, X] of Object.entries(V.VOICES)) { if (!CAST[w] || !NAMES[w] || !D.CAST[w]) bad.push(`${w}: not in every cast`); if (!X.hi || !X.else || !X.bye) bad.push(`${w}: hello, goodbye and the rest`); for (const [k, L] of Object.entries(X)) L.forEach((p) => pair(p, `${w}.${k}`)); }
for (const G of [V.STREET, V.SHOUT, V.RINGS, V.OPENERS]) for (const [k, L] of Object.entries(G)) L.forEach((p) => pair(p, k)); for (const [k, p] of Object.entries(V.TRADE)) pair(p, k); for (const G of [V.CHATS, V.WATCH, V.RAIN]) for (const c of G) { if (c.length % 2) bad.push('an exchange with an odd line'); c.forEach((p) => pair(p, 'an exchange')); }
for (const k of [...Object.values(LATER).flat().map((l) => l[0])]) if (!PAST[k]) bad.push(`later: ${k}`);
console.log(bad.length ? bad.join('\n') : `${n} lines, all in both languages`); process.exit(bad.length ? 1 : 0);
