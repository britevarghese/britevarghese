// A line cut into the phrases it's spoken in: one is on the screen at a time, while it's said (ui/Subtitle.js), and
// they're spoken one by one with a breath between (tools/voice). The same cut for both, so that they agree.
//   -> [{ t: the words, act: what's done rather than said, e.g. (wipes his hands), rest: a silence after it }]
export function phrases(text) {
  const out = []; for (const m of String(text).matchAll(/\([^)]*\)|[^.?!…(]*(?:[.?!…]+["'”’]?|$|(?=\())/gu)) {
    const t = m[0].trim(); if (!t) continue; if (t[0] === '(') { out.push({ t: t.slice(1, -1), act: true, rest: 0 }); continue; }
    if (!/[\p{L}\p{N}]/u.test(t)) { const p = out[out.length - 1]; if (p && !p.act) { p.t = `${p.t.replace(/\.$/, '')}${t}`; p.rest = 0.5; } continue; }
    // (a word or two on their own belong to what follows, unless there's a pause: "ശരി. പിന്നെ കാണാം.")
    const p = out[out.length - 1], long = /\.\.\.|…/.test(t); if (p && !p.act && !p.rest && p.t.length + t.length < 30) { p.t += ` ${t}`; p.rest = long ? 0.5 : 0; } else out.push({ t, act: false, rest: long ? 0.5 : 0 });
  }
  return out;
}
// the English of each of them: as many as there are, else shared out by length
export function pair(ml, en) {
  const A = phrases(ml), B = phrases(en).map((p) => (p.act ? `(${p.t})` : p.t)); if (A.length === B.length) return A.map((p, i) => ({ ...p, en: B[i] }));
  const W = A.map((p) => p.t.length), sum = W.reduce((a, b) => a + b, 0) || 1, words = String(en).split(/\s+/), all = words.join(' ').length || 1; let i = 0, done = 0, upto = 0;
  return A.map((p, q) => { upto += W[q] / sum; const w = []; while (i < words.length && (q === A.length - 1 || (done + words[i].length / 2) / all < upto)) { w.push(words[i]); done += words[i].length + 1; i++; } return { ...p, en: w.join(' ') }; });
}
// what a line is known by, in the list of what's been spoken
export function key(s) { let h = 2166136261, g = 5381; for (const c of String(s).normalize('NFC').replace(/\s+/g, ' ').trim()) { const x = c.codePointAt(0); h = Math.imul(h ^ x, 16777619) >>> 0; g = (Math.imul(g, 33) ^ x) >>> 0; } return h.toString(36) + (g % 1296).toString(36); }
