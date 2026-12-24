// The ear of the people you talk to: what somebody means by what they've typed or said - in Malayalam, in Malayalam in
// English letters however they spell it, or in English. A small network, trained for this game (tools/brain/ask.txt: what
// can be meant, and ways of saying it; ask.mjs and ask.py: how it's trained), that runs here, in the page, in well under
// a millisecond; nothing is sent anywhere.
//
// All three are first written down as they sound, in one plain spelling (sound()): 'സുഖമാണോ', 'sukhamano' and
// 'sughamaano' come out the same or nearly. Then cut into pieces - whole words, pairs of words, runs of 2 to 5 letters -
// and each piece looked up in a table of what it hints at; the network weighs the hints. (The same code cuts up the
// sentences it's trained on.)
const CONS = { ക: 'k', ഖ: 'kh', ഗ: 'g', ഘ: 'gh', ങ: 'ng', ച: 'ch', ഛ: 'ch', ജ: 'j', ഝ: 'j', ഞ: 'nj', ട: 't', ഠ: 't', ഡ: 'd', ഢ: 'd', ണ: 'n', ത: 'th', ഥ: 'th', ദ: 'd', ധ: 'dh', ന: 'n', പ: 'p', ഫ: 'f', ബ: 'b', ഭ: 'bh', മ: 'm', യ: 'y', ര: 'r', റ: 'r', ല: 'l', ള: 'l', ഴ: 'zh', വ: 'v', ശ: 'sh', ഷ: 'sh', സ: 's', ഹ: 'h', ഩ: 'n', ഺ: 't' };
const VOW = { അ: 'a', ആ: 'aa', ഇ: 'i', ഈ: 'ee', ഉ: 'u', ഊ: 'oo', ഋ: 'ru', എ: 'e', ഏ: 'e', ഐ: 'ai', ഒ: 'o', ഓ: 'o', ഔ: 'au' };
const SIGN = { 'ാ': 'aa', 'ി': 'i', 'ീ': 'ee', 'ു': 'u', 'ൂ': 'oo', 'ൃ': 'ru', 'െ': 'e', 'േ': 'e', 'ൈ': 'ai', 'ൊ': 'o', 'ോ': 'o', 'ൌ': 'au', 'ൗ': 'au' };
const CHIL = { 'ൻ': 'n', 'ർ': 'r', 'ൽ': 'l', 'ൾ': 'l', 'ൺ': 'n', 'ൿ': 'k', 'ം': 'm', 'ഃ': 'h' };
// Malayalam letters to English ones
export function latin(s) {
  let o = ''; const T = [...String(s).normalize('NFC')];
  for (let i = 0; i < T.length; i++) {
    const c = T[i], C = CONS[c];
    if (C !== undefined) {
      // (റ്റ is said tt, ന്റ nt)
      let nx = T[i + 1]; if (c === 'റ' && nx === '്' && T[i + 2] === 'റ') { o += 'tt'; i += 2; nx = T[i + 1]; } else o += c === 'റ' && T[i - 1] === '്' && T[i - 2] === 'ന' ? 't' : C;
      if (nx === '്') { i++; const a = T[i + 1]; if (!a || CONS[a] === undefined) { if (a !== '\u200c' && a !== '\u200d') o += 'u'; else i++; } } else if (SIGN[nx] !== undefined) { o += SIGN[nx]; i++; } else o += 'a';
    } else if (VOW[c] !== undefined) o += VOW[c]; else if (CHIL[c] !== undefined) o += CHIL[c]; else if (c === '\u200c' || c === '\u200d') continue; else o += c;
  }
  return o;
}
// one plain spelling of how it sounds
export function sound(s) {
  return latin(s).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f'’`]/g, '').replace(/[^a-z0-9]+/g, ' ').replace(/(\D)\1+/g, '$1').trim()
    .replace(/chh?/g, 'c').replace(/ksh/g, 'x').replace(/zh/g, 'z').replace(/([kgtdbpjs])h/g, '$1').replace(/ph/g, 'f').replace(/w/g, 'v').replace(/q/g, 'k').replace(/gn(?=[aeiou])/g, 'nj').replace(/ou/g, 'au').replace(/ae/g, 'e').replace(/(\D)\1+/g, '$1');
}
// (hard and soft run together, as they do in how Malayalam is typed: veedu, veetu; pode, pote)
const soft = (w) => w.replace(/g/g, 'k').replace(/d/g, 't').replace(/b/g, 'p').replace(/j/g, 'c').replace(/z/g, 'l').replace(/[eiy]+/g, 'i').replace(/[ou]+/g, 'u').replace(/(.)\1+/g, '$1');

export const SIZE = 16384;
const hash = (s, seed) => { let h = 2166136261 ^ seed; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 13; h = Math.imul(h, 1540483477); h ^= h >>> 15; return (h >>> 0) % SIZE; };
// the pieces of a sentence, as places in the table
export function pieces(text) {
  const S = sound(text), W = S.split(' ').filter(Boolean).slice(0, 40), out = new Set(); if (!W.length) return [];
  const q = /[?？]/.test(text) ? 'q' : 'n'; out.add(hash(q, 9)); out.add(hash(`len${Math.min(6, W.length)}`, 9)); out.add(hash(`^${W[0]}`, 1)); out.add(hash(`${W[W.length - 1]}$`, 1));
  for (let i = 0; i < W.length; i++) {
    const w = W[i], v = soft(w); out.add(hash(w, 1)); out.add(hash(v, 2)); if (i) { out.add(hash(`${W[i - 1]} ${w}`, 3)); out.add(hash(`${soft(W[i - 1])} ${v}`, 4)); }
    const a = `<${w}>`, b = `<${v}>`; for (let n = 3; n <= 5; n++) { for (let k = 0; k + n <= a.length; k++) out.add(hash(a.slice(k, k + n), 5)); for (let k = 0; k + n <= b.length; k++) out.add(hash(b.slice(k, k + n), 6)); }
  }
  // (words run together or cut apart otherwise than expected: the ends that meet)
  const J = soft(W.join('')); for (let k = 0; k + 4 <= J.length && k < 60; k++) out.add(hash(J.slice(k, k + 4), 7));
  return [...out];
}

// ---------------------------------------------------------------------------------------------- the network
export const Ear = { ready: false, load, hear };
let N = null;
async function load(base = '/assets/brain/') {
  if (Ear.ready) return true;
  try { const [m, b] = await Promise.all([(await fetch(`${base}ear.json`)).json(), (await fetch(`${base}ear.bin`)).arrayBuffer()]); use(m, b); } catch (e) { console.warn('[Ear]', e.message); }
  return Ear.ready;
}
export function use(m, buf) {
  let at = 0; const take = (n) => { const a = new Int8Array(buf, at, n); at += n; return a; };
  N = { m, E: take(SIZE * m.dim), A: take(m.dim * m.hid), B: take(m.hid * m.means.length), h: new Float32Array(m.dim), g: new Float32Array(m.hid), o: new Float32Array(m.means.length) }; Ear.ready = true; Ear.means = m.means;
}
// what a sentence means: [{ is, p }], the likeliest first
function hear(text, top = 4) {
  if (!N) return []; const P = pieces(text), { m, E, A, B, h, g, o } = N, D = m.dim, H = m.hid; if (!P.length) return [];
  h.fill(0); for (const p of P) { const q = p * D; for (let d = 0; d < D; d++) h[d] += E[q + d]; } const s = m.sE / Math.sqrt(P.length); for (let d = 0; d < D; d++) h[d] = h[d] * s + m.b0[d];
  for (let j = 0; j < H; j++) { let v = 0; for (let d = 0; d < D; d++) v += h[d] * A[d * H + j]; v = v * m.sA + m.b1[j]; g[j] = v > 0 ? v : 0.05 * v; }
  let max = -1e9; for (let c = 0; c < o.length; c++) { let v = 0; for (let j = 0; j < H; j++) v += g[j] * B[j * o.length + c]; o[c] = v * m.sB + m.b2[c]; if (o[c] > max) max = o[c]; }
  let z = 0; for (let c = 0; c < o.length; c++) z += (o[c] = Math.exp((o[c] - max) / m.T)); return [...o].map((v, c) => ({ is: m.means[c], p: v / z })).sort((a, b) => b.p - a.p).slice(0, top);
}
