// Makes the ear's lessons out of ask.txt, and marks it: the same code that cuts up a sentence in the game cuts these up.
//   node ask.mjs make [N]      -> out/ask.json, out/ask.bin (N sentences, cut in pieces) for ask.py
//   node ask.mjs show [N]      N of them, to read
//   node ask.mjs exam          marks public/assets/brain/ear.* on ask_dev.txt and ask_test.txt (--wrong: with the mistakes)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { latin, pieces, sound, use, Ear, SIZE } from '../../src/ai/Ear.js';
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = process.env.BRAIN_OUT || path.join(HERE, 'out'), [cmd = 'exam', arg] = process.argv.slice(2);
let seed = 12345; const R = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296), any = (L) => L[Math.floor(R() * L.length)], isMl = (s) => /[\u0d00-\u0d7f]/.test(s);
const T = {}; { let cur = null; for (const l of fs.readFileSync(path.join(HERE, 'ask.txt'), 'utf8').split('\n')) { if (!l || l.startsWith('#')) continue; if (l.startsWith('== ')) T[cur = l.slice(3).trim()] ||= []; else T[cur].push(l); } }
const MEANS = Object.keys(T), grow = (l) => { let s = l; for (let k = 0; k < 9 && s.includes('{'); k++) s = s.replace(/\{([^{}]*)\}/g, (_, a) => any(a.split('|'))); return s.replace(/\s+/g, ' ').trim(); };
// how somebody might spell it in English letters: each their own way, and not always the same way twice
function manglish(ml) {
  let s = latin(ml); const p = (x) => R() < x, long = R(), th = R(), z = any(['zh', 'zh', 'zh', 'l', 'y', 'z']);
  s = s.replace(/aa/g, () => (p(long) ? 'aa' : 'a')).replace(/ee/g, () => (p(0.6) ? 'ee' : 'i')).replace(/oo/g, () => (p(0.6) ? 'oo' : 'u')).replace(/zh/g, z);
  if (p(0.75)) s = s.replace(/([aeiou])t([aeiou])/g, '$1d$2'); if (p(0.45)) s = s.replace(/([aeiou])kh?([aeiou])/g, '$1g$2'); if (p(0.35)) s = s.replace(/nt/g, 'nd');
  s = s.replace(/th/g, () => (p(th > 0.75 ? 0.2 : 0.95) ? 'th' : 't')).replace(/cch/g, () => any(['ch', 'cch', 'chch'])).replace(/chch/g, () => any(['ch', 'cch'])).replace(/kk/g, () => (p(0.7) ? 'kk' : 'k')).replace(/nn/g, () => (p(0.8) ? 'nn' : 'n')).replace(/tt/g, () => (p(0.6) ? 'tt' : 't')).replace(/ll/g, () => (p(0.8) ? 'll' : 'l'));
  if (p(0.3)) s = s.replace(/v/g, 'w'); if (p(0.4)) s = s.replace(/sh/g, 's'); if (p(0.5)) s = s.replace(/([bdgkp])h/g, '$1'); if (p(0.35)) s = s.replace(/u( |$)/g, '$1'); if (p(0.3)) s = s.replace(/ye/g, 'e'); if (p(0.3)) s = s.replace(/yaa?( |$)/g, 'a$1'); if (p(0.2)) s = s.replace(/ukayaa|uvaa/g, 'ua');
  return s;
}
const CALL = { ml: ['ചേട്ടാ', 'ചേച്ചീ', 'മച്ചാനേ', 'മാഷേ', 'ബാബുവേട്ടാ', 'ലീനേ', 'ഫിറോസ്ക്കാ', 'രാജേട്ടാ', 'അനിതേച്ചീ', 'സജാ', 'ഷിബൂ', 'മാഡം', 'ഉണ്ണീ', 'അമ്മേ', 'ഉമ്മാ'], en: ['bro', 'brother', 'chetta', 'chechi', 'machane', 'Babu', 'Leena', 'Sajan', 'sir', 'madam', 'friend', 'man', 'Firoz', 'Rajan'] };
const LEAD = { ml: ['അല്ല', 'പിന്നെ', 'ഒരു കാര്യം ചോദിക്കട്ടെ', 'അതേയ്', 'പറ', 'കേട്ടോ', 'ശരി'], en: ['so', 'well', 'hey', 'listen', 'okay', 'by the way', 'one question', 'please', 'um'] };
function typo(s) { const C = [...s]; if (C.length < 5) return s; const i = 1 + Math.floor(R() * (C.length - 2)), k = R(); if (k < 0.4) C.splice(i, 1); else if (k < 0.7) [C[i], C[i + 1]] = [C[i + 1] ?? '', C[i]]; else C.splice(i, 0, C[i]); return C.join(''); }
const PLAIN = new Set(['yes', 'no', 'ok', 'why', 'what', 'more', 'really', 'hi', 'bye', 'else']);
export function lesson(is) {
  let s = grow(any(T[is])), l = isMl(s) ? 'ml' : 'en'; if (!s) return lesson(is);
  if (R() < 0.3) { const c = any(CALL[l]); s = R() < 0.6 ? `${s} ${c}` : `${c}${R() < 0.5 ? ',' : ''} ${s}`; }
  if (R() < 0.16 && !PLAIN.has(is)) s = `${any(LEAD[l])}${R() < 0.5 ? ',' : ''} ${s}`;
  if (l === 'ml' && R() < 0.55) s = manglish(s); else if (l === 'en') { if (R() < 0.6) s = s.toLowerCase(); if (R() < 0.35) s = s.replace(/'/g, ''); if (R() < 0.2) s = s.replace(/\byou\b/g, 'u').replace(/\bare\b/g, 'r').replace(/\byour\b/g, 'ur').replace(/\bplease\b/g, 'pls'); }
  if (R() < 0.16) s = typo(s); if (R() < 0.35) s += /^(who|what|how|where|when|why|do|did|are|is|can|have)\b/i.test(s) || R() < 0.4 ? '?' : any(['.', '!', '..']); return s;
}
if (cmd === 'make') {
  const N = +(arg || 400000), P = [], at = [0], Y = []; for (let i = 0; i < N; i++) { const c = i % MEANS.length, x = pieces(lesson(MEANS[c])); for (const q of x) P.push(q); at.push(P.length); Y.push(c); }
  fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, 'ask.bin'), Buffer.concat([Buffer.from(Int32Array.from(at).buffer), Buffer.from(Int32Array.from(Y).buffer), Buffer.from(Uint16Array.from(P).buffer)])); fs.writeFileSync(path.join(OUT, 'ask.json'), JSON.stringify({ N, P: P.length, size: SIZE, means: MEANS })); console.log(N, 'sentences', (P.length / N).toFixed(0), 'pieces each', MEANS.length, 'meanings');
} else if (cmd === 'show') { for (let i = 0; i < +(arg || 40); i++) { const c = any(MEANS); console.log(`${c.padEnd(9)} ${lesson(c)}`); } } else if (cmd === 'exam') {
  const B = path.join(HERE, '../../public/assets/brain'), b = fs.readFileSync(path.join(B, 'ear.bin')); use(JSON.parse(fs.readFileSync(path.join(B, 'ear.json'), 'utf8')), b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); let low = 1;
  for (const f of ['ask_dev.txt', 'ask_test.txt']) {
    const S = { all: [0, 0], ml: [0, 0], manglish: [0, 0], en: [0, 0] }; let two = 0, sure = 0, sureOk = 0; const bad = []; for (const l of fs.readFileSync(path.join(HERE, f), 'utf8').split('\n')) { const m = /^([a-z|]+): (.+)$/.exec(l); if (!m) continue; const want = m[1].split('|'), A = Ear.hear(m[2]), ok = want.includes(A[0]?.is), k = isMl(m[2]) ? 'ml' : /\b(the|you|your|is|are|I|I'm|a|to|do|me|what|how|of|have|my|for|that|no|yes|thx|really|okay|right|anything|again)\b/i.test(m[2]) && !/(und|alle|aano|unnu|ente|enik|njan|enth)/i.test(m[2]) ? 'en' : 'manglish'; for (const q of ['all', k]) { S[q][1]++; if (ok) S[q][0]++; } if (ok || want.includes(A[1]?.is)) two++; if ((A[0]?.p || 0) >= 0.5) { sure++; if (ok) sureOk++; } if (!ok) bad.push(`   ${m[1]} -> ${A.slice(0, 3).map((x) => `${x.is} ${x.p.toFixed(2)}`).join(', ')}: ${m[2]}`); }
    const pc = ([a, n]) => `${(a / n * 100).toFixed(1)}% of ${n}`; console.log(`${f}: right ${pc(S.all)} (Malayalam ${pc(S.ml)}, English letters ${pc(S.manglish)}, English ${pc(S.en)}); in its first two ${(two / S.all[1] * 100).toFixed(1)}%; when sure (${(sure / S.all[1] * 100).toFixed(0)}% of the time) ${(sureOk / sure * 100).toFixed(1)}%`); if (process.argv.includes('--wrong') && f === 'ask_dev.txt') console.log(bad.join('\n')); low = Math.min(low, S.all[0] / S.all[1]);
  }
  process.exit(low < 0.8 ? 1 : 0);
}
