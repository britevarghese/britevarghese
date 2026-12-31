// What is on the car's radio: five stations, whose songs are made up as they are played, by rule: a key, a round of chords, a tune that comes back, a bass, drums, and a form (an opening, verses, choruses, a
// quiet stretch, an end). Pure: song(station, n) is always the same song, bar(song, k) the notes of its k-th bar, and what is on goes by the clock (onAir), so that friends who drive together hear the same
// thing at the same moment. audio/Radio.js plays it; audio/instruments.js makes the instruments. Nothing in it is anybody's recording or tune.

export const STATIONS = [
  { id: 'coast', name: 'Night Coast FM', at: '101.3', about: 'Synthesizers for long roads' },
  { id: 'dust', name: 'Dust and Strings', at: '94.7', about: 'Guitars, brushes, a double bass' },
  { id: 'monsoon', name: 'Monsoon Radio', at: '106.1', about: 'Flute, drone and hand drums' },
  { id: 'redline', name: 'Redline', at: '98.8', about: 'Fast drums, heavy bass' },
  { id: 'slow', name: 'Slow Water', at: '89.9', about: 'Electric piano and a soft beat' },
];
/** Every song has as long on the air (s): the last few of them quiet. */
export const SLOT = 192, GAP = 4;

const seedOf = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const random = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = (r, L) => L[Math.floor(r() * L.length)];

const MINOR = [0, 2, 3, 5, 7, 8, 10], DORIAN = [0, 2, 3, 5, 7, 9, 10], MAJOR = [0, 2, 4, 5, 7, 9, 11], MIXO = [0, 2, 4, 5, 7, 9, 10], LYDIAN = [0, 2, 4, 6, 7, 9, 11], FIVE = [0, 2, 4, 7, 9], FIVE_MINOR = [0, 3, 5, 7, 10];
/** Semitones above the key's own note of step d of a scale (any whole number, down as well). */
export const stepOf = (scale, d) => { const n = scale.length, o = Math.floor(d / n); return scale[d - o * n] + 12 * o; };

// each station: how fast, in which scales, over which rounds of chords (steps of the scale, one a bar), the key's own note, what its songs are called
const KINDS = {
  coast: { bpm: [92, 112], scales: [MINOR, MINOR, DORIAN], rounds: [[0, 5, 2, 6], [0, 0, 5, 6], [0, 3, 5, 6], [5, 6, 0, 0], [0, 2, 6, 3], [0, 5, 3, 6]], key: [45, 52], sevenths: 0.3, a: ['Glass', 'Neon', 'Harbour', 'Midnight', 'Chrome', 'Silver', 'Last', 'Violet', 'Open', 'Electric'], b: ['Causeway', 'Horizon', 'Headland', 'Signals', 'Motorway', 'Lights', 'Exit', 'Summer', 'Tide', 'Skyline'] },
  dust: { bpm: [84, 102], scales: [MAJOR, MIXO, MAJOR], rounds: [[0, 3, 0, 4], [0, 4, 5, 3], [0, 3, 4, 0], [5, 3, 0, 4], [0, 5, 3, 4], [0, 0, 3, 4]], key: [43, 50], sevenths: 0.1, swing: 0.08, a: ['Red', 'Broken', 'Tin', 'Long', 'Dry', 'Empty', 'Old', 'Copper', 'Two-Lane', 'Slow'], b: ['Fence', 'Creek', 'Roof', 'Mile', 'Boots', 'Tank', 'Letter', 'Trailer', 'Highway', 'Porch'] },
  monsoon: { bpm: [74, 92], scales: [FIVE, LYDIAN, MIXO, DORIAN], rounds: [[0, 0, 0, 0], [0, 0, 3, 0], [0, 0, 4, 0], [0, 4, 0, 0]], key: [48, 53], sevenths: 0, a: ['First', 'River', 'Green', 'Evening', 'Palm', 'Paper', 'Distant', 'Wet', 'Temple', 'Ferry'], b: ['Rain', 'Boat', 'Lamp', 'Hills', 'Road', 'Bells', 'Garden', 'Thunder', 'Crossing', 'Shore'] },
  redline: { bpm: [168, 175], scales: [MINOR, DORIAN], rounds: [[0, 0, 5, 6], [0, 0, 3, 3], [0, 5, 0, 6], [0, 0, 6, 5]], key: [41, 46], sevenths: 0.4, a: ['Late', 'Full', 'Apex', 'Cold', 'Heavy', 'Sixth', 'Hard', 'Blind', 'Dead', 'Hot'], b: ['Brakes', 'Throttle', 'Hunter', 'Tyres', 'Traffic', 'Gear', 'Shoulder', 'Crest', 'Lap', 'Metal'] },
  slow: { bpm: [68, 80], scales: [MAJOR, DORIAN], rounds: [[1, 4, 0, 5], [3, 2, 1, 0], [0, 5, 1, 4], [0, 3, 1, 4], [3, 4, 2, 5]], key: [48, 54], sevenths: 1, swing: 0.16, a: ['Sunday', 'Soft', 'Window', 'Grey', 'Quiet', 'Second', 'Wool', 'Little', 'Warm', 'Half'], b: ['Kettle', 'Rain', 'Coffee', 'Lake', 'Blanket', 'Letters', 'Moon', 'Bus', 'Stairs', 'Clouds'] },
};
// where in a bar (sixteenths) a tune's notes fall
const CELLS = [[0, 3, 6, 8, 12], [0, 4, 6, 10, 12], [0, 6, 8, 14], [0, 2, 4, 8, 12, 14], [2, 4, 6, 8, 12], [0, 3, 8, 11, 14], [0, 8, 10, 12], [0, 4, 8]], CALM = [[0, 8], [0, 6, 8], [0, 4, 8], [0, 12], [0, 6, 12]];

/** A tune of eight bars: four that ask and four that answer, the same figure twice in each; its notes as steps from the chord's own (made to fit it when played). */
function tune(r, calm) {
  const cells = calm ? CALM : CELLS, c1 = pick(r, cells), c2 = pick(r, cells), walk = (n, from) => { const L = []; let d = from; for (let i = 0; i < n; i++) { L.push(d); d += pick(r, [-2, -1, -1, 1, 1, 2, 0, r() < 0.3 ? 4 : 1]); if (d > 7) d -= 3; if (d < -2) d += 3; } return L; };
  const f1 = walk(c1.length, pick(r, [0, 2, 4])), f2 = walk(c2.length, f1[f1.length - 1] + pick(r, [-1, 1])), out = [], put = (b, cell, f, up = 0) => cell.forEach((s, i) => out.push({ b, s, d: f[i] + up, to: i + 1 < cell.length ? cell[i + 1] : 16 }));
  for (const half of [0, 4]) { put(half, c1, f1); put(half + 1, c2, f2); put(half + 2, c1, f1, half ? 2 : 0); out.push({ b: half + 3, s: 0, d: half ? 1 : 3, to: 6 }, { b: half + 3, s: 6, d: half ? -1 : 2, to: 8 }, { b: half + 3, s: 8, d: half ? 0 : 4, to: 16, last: true }); } return out;
}

const FORMS = { coast: 'iiVVCCVVCCbCCo', dust: 'iVVCVVCbVCCo', monsoon: 'iiVVCVVbCCo', redline: 'iiVVCCbbVVCCCo', slow: 'iVVCVVbCCo' };
const songs = new Map();
/** The n-th song of a station (id): its key, tempo, form (a letter for each eight bars: i opening, V verse, C chorus, b a quiet stretch, o the end), tune, name. */
export function song(id, n) {
  const at = `${id}:${n}`; if (songs.has(at)) return songs.get(at); const K = KINDS[id], r = random(seedOf(at)), bpm = Math.round(K.bpm[0] + r() * (K.bpm[1] - K.bpm[0])), step = 60 / bpm / 4, long = step * 16; let form = FORMS[id];
  const most = Math.floor((SLOT - GAP - 2) / long / 8); if (form.length > most) form = form.slice(0, most - 1) + 'o'; while (form.length < most) form = form.slice(0, -1) + (form.length % 3 ? 'C' : 'V') + 'o';
  const scale = pick(r, K.scales), S = { id, n, bpm, step, long, form, bars: form.length * 8, scale, key: K.key[0] + Math.floor(r() * (K.key[1] - K.key[0] + 1)), verse: pick(r, K.rounds), sevenths: r() < K.sevenths, swing: K.swing || 0, title: `${pick(r, K.a)} ${pick(r, K.b)}`, way: Array.from({ length: 6 }, () => r()), seed: seedOf(at + 'x') };
  S.chorus = pick(r, K.rounds.filter((q) => q !== S.verse)); S.tunes = { V: tune(r, id === 'slow' || id === 'monsoon'), C: tune(r, id === 'monsoon') }; songs.set(at, S); if (songs.size > 12) songs.delete(songs.keys().next().value); return S;
}

/** What is on at a time (s, everybody's clock): { song, bar: the bar it is in (or past its end), t: how far into that bar }. */
export function onAir(id, now) { const n = Math.floor(now / SLOT), S = song(id, n), t = now - n * SLOT, bar = Math.floor(t / S.long); return { song: S, bar, t: t - bar * S.long, from: n * SLOT }; }

/** The notes of a chord on step d of a song's scale, close about a middle note: [midi]. */
export function chord(S, d, mid, seventh = S.sevenths) { const five = S.scale.length === 5, of = five ? [0, 2, 3] : seventh ? [0, 2, 4, 6] : [0, 2, 4]; return of.map((k) => { let p = S.key + stepOf(S.scale, d + k); while (p > mid + 6) p -= 12; while (p <= mid - 6) p += 12; return p; }).sort((a, b) => a - b); }

/** The notes of a song's k-th bar: [{ t: when in the bar (s), on: the instrument, n: its note (midi; none for a drum), v: how hard (0 to 1), len: how long it is held (s), pan, from: the note it slides from }]. */
export function bar(S, k) {
  const part = S.form[Math.floor(k / 8)]; if (!part || k < 0) return []; const E = [], r = random(S.seed + k * 7919), q = k % 8, st = S.step, last = k === S.bars - 1, round = part === 'C' ? S.chorus : S.verse, d = round[k % round.length], next = round[(k + 1) % round.length], W = S.way, end = q === 7, ending = part === 'o';
  const at = (s) => s * st + (s % 2 ? S.swing * 2 * st : 0), add = (s, on, n, v, len = 4, pan = 0, more) => { if (v > 0.01) E.push({ t: Math.max(0, at(s) + (r() - 0.5) * 0.006), on, n, v: Math.min(1, v * (0.92 + 0.16 * r())), len: len * st, pan, ...more }); }, root = (oct = 0) => { let p = S.key + stepOf(S.scale, d); while (p >= S.key + 7) p -= 12; return p + 12 * oct; }, fifth = (oct = 0) => root(oct) + 7;
  if (last) { chord(S, 0, S.key + 19).forEach((n, i) => add(i * 0.4, { coast: 'pad', dust: 'guitar', monsoon: 'santoor', redline: 'pad', slow: 'keys' }[S.id], n, 0.5, 15)); add(0, { coast: 'synthbass', dust: 'double', monsoon: 'drone', redline: 'reese', slow: 'double' }[S.id], S.key - (S.id === 'monsoon' ? 0 : 12), 0.7, 14); return E; }
  /** The tune over this bar, on an instrument, its middle note, how loud. */
  const sing = (which, on, mid, v, hold = 0.9, pan = 0, slide = false) => {
    let was = null; const C = chord(S, d, mid, false).map((p) => ((p % 12) + 12) % 12); for (const x of S.tunes[which]) { if (x.b !== q) continue; let p = S.key + stepOf(S.scale, d + x.d); while (p > mid + 9) p -= 12; while (p < mid - 8) p += 12;
      // (on the beat, and where it rests: a note of the chord)
      if (x.s % 8 === 0 || x.last) for (let j = 0; j < 7; j++) { const t = p + (j % 2 ? -1 : 1) * Math.ceil(j / 2); if (C.includes(((t % 12) + 12) % 12)) { p = t; break; } }
      add(x.s, on, p, v * (x.s % 4 ? 0.82 : 1), Math.max(1, (x.to - x.s) * hold), pan, slide && was !== null && Math.abs(was - p) < 6 ? { from: was } : undefined); was = p; }
  };
  const quiet = part === 'b' || part === 'i', big = part === 'C';

  if (S.id === 'coast') {
    if (!(part === 'i' && k < 4)) { const P = W[0] < 0.5 ? [0, 4, 8, 12] : [0, 8, 10]; if (part !== 'b') for (const s of P) add(s, 'kick', 0, 0.95); if (!quiet) for (const s of [4, 12]) add(s, 'gated', 0, big ? 0.8 : 0.68); if (!quiet || part === 'i') for (let s = 2; s < 16; s += 4) add(s, 'hat', 0, 0.32, 1, 0.25); if (big) for (let s = 0; s < 16; s += 2) add(s, 'hat', 0, s % 4 ? 0.2 : 0.12, 1, -0.2); }
    if (end && !ending && !quiet) [[10, 3], [11, 3], [12, 0], [13, 0], [14, -4], [15, -4]].forEach(([s, n]) => add(s, 'tom', 48 + n, 0.7, 2, n / 12)); if (q === 0 && big) add(0, 'crash', 0, 0.4, 16, -0.3);
    if (part !== 'b') { const B = W[1] < 0.4 ? [0, 2, 4, 6, 8, 10, 12, 14] : W[1] < 0.75 ? [0, 2, 3, 6, 8, 10, 11, 14] : [0, 3, 6, 8, 11, 14]; for (const s of B) add(s, 'synthbass', root(-1) + (big && s % 4 === 2 ? 12 : 0), s % 4 ? 0.62 : 0.78, 1.7); }
    const C = chord(S, d, S.key + 19); for (const [i, n] of C.entries()) add(0, 'pad', n, big ? 0.3 : 0.25, 16, (i - 1) * 0.35);
    if (part !== 'V' || W[2] < 0.6) { const A = [...C, C[0] + 12, C[1] + 12]; for (let s = 0; s < 16; s += part === 'b' ? 2 : 1) { const i = W[3] < 0.5 ? s % A.length : [0, 2, 1, 3, 2, 4, 3, 1][s % 8] % A.length; add(s, 'pluck', A[i] + 12, (quiet ? 0.3 : 0.2) * (s % 4 ? 0.75 : 1), 1.4, s % 2 ? 0.45 : -0.45); } }
    if (big) sing('C', 'lead', S.key + 31, 0.5); else if (part === 'V' && Math.floor(k / 8) % 2) sing('V', 'lead', S.key + 28, 0.36, 0.7);
  } else if (S.id === 'dust') {
    const C = chord(S, d, S.key + 16), P = W[0] < 0.5 ? [[2, 2], [4, 1], [6, 0], [10, 2], [12, 1], [14, 0]] : [[2, 1], [3, 2], [6, 1], [8, 2], [10, 0], [11, 1], [14, 2]]; for (const s of [0, 8]) add(s, 'guitar', s ? fifth(0) : root(0), 0.62, 7, -0.3); add(4, 'guitar', root(1), 0.4, 4, -0.3); if (big || r() < 0.4) add(12, 'guitar', root(1), 0.36, 4, -0.3);
    for (const [s, i] of P) add(s, 'guitar', C[i] + (r() < 0.12 ? 12 : 0), s % 4 ? 0.42 : 0.5, 5, -0.25);
    // (a second guitar strums the choruses)
    if (big) for (const [s, v, up] of [[0, 0.34, 0], [6, 0.24, 1], [8, 0.3, 0], [10, 0.2, 1], [14, 0.24, 1]]) { const Q = [...C, C[0] + 12]; (up ? Q.reverse() : Q).forEach((n, i) => add(s + i * 0.11, 'guitar', n, v, 3, 0.5)); }
    if (!quiet) { add(0, 'softkick', 0, 0.7); add(8, 'softkick', 0, 0.6); if (r() < 0.3) add(10, 'softkick', 0, 0.35); for (const s of [4, 12]) add(s, 'brush', 0, 0.5); for (let s = 0; s < 16; s += 2) add(s, 'shaker', 0, s % 4 ? 0.3 : 0.18, 1, 0.35); if (end) for (const s of [13, 14, 15]) add(s, 'brush', 0, 0.2 + 0.08 * (s - 13)); }
    if (part !== 'i') { add(0, 'double', root(-1), 0.72, 6); add(8, 'double', r() < 0.6 ? fifth(-1) : root(-1), 0.6, 5); if (next !== d) { let to = S.key + stepOf(S.scale, next); while (to >= S.key + 7) to -= 12; add(14, 'double', to - 12 + (r() < 0.5 ? 2 : -1), 0.42, 1.8); } }
    if (big) sing('C', 'slide', S.key + 26, 0.46, 0.95, 0.2, true); else if (part === 'b' || (part === 'V' && Math.floor(k / 8) % 2)) sing('V', 'guitar', S.key + 28, 0.5, 1, 0.3);
  } else if (S.id === 'monsoon') {
    // (the drone's four strings, over two bars; the drums' round of eight, struck fuller as the song goes on)
    const D = [[0, 7], [4, 12], [8, 12], [12, 0]]; for (const [s, n] of D) add(s, 'drone', S.key + n, n === 0 ? 0.42 : 0.3, 22, n === 7 ? -0.3 : 0.2);
    if (part !== 'i' && part !== 'b') { const T = W[0] < 0.6 ? ['dha', 'ge', 'na', 'ti', 'na', 'ge', 'dhi', 'na'] : ['dha', 'ti', 'na', 'dha', 'ti', 'na', 'dhi', 'na']; T.forEach((x, i) => { const v = i % 4 === 0 ? 0.75 : 0.5; if (x === 'dha' || x === 'dhi') { add(i * 2, 'tabla', S.key + 12, v, 4, 0.15); add(i * 2, 'bayan', 0, v * 0.9, 6, -0.15); } else if (x === 'ge') add(i * 2, 'bayan', 0, v * 0.75, 5, -0.15); else add(i * 2, x === 'na' ? 'tabla' : 'tick', S.key + 12, v * 0.8, 3, 0.15); if (big && r() < 0.35) add(i * 2 + 1, 'tick', S.key + 12, 0.3, 1, 0.2); }); if (end) for (let s = 12; s < 16; s++) add(s, s % 2 ? 'tick' : 'tabla', S.key + 12, 0.42 + 0.07 * (s - 12), 1, 0.15); for (let s = 0; s < 16; s += 2) add(s, 'shaker', 0, s % 4 ? 0.13 : 0.08, 1, -0.4); }
    const A = chord(S, d, S.key + 24); if (part !== 'V' || W[1] < 0.5) for (let i = 0; i < 8; i++) { const s = i * 2; if (r() < (big ? 0.85 : 0.6)) add(s, 'santoor', A[[0, 1, 2, 1, 0, 2, 1, 2][i]] + (i > 4 ? 12 : 0), 0.24 + 0.08 * (i % 4 === 0), 6, i % 2 ? 0.4 : -0.35); }
    if (part !== 'i' || k > 7) { if (part === 'b') { if (q % 2 === 0) sing('C', 'flute', S.key + 24, 0.5, 1, 0, true); } else sing(big ? 'C' : 'V', 'flute', S.key + (big ? 27 : 24), 0.52, 0.97, 0, true); } if (part !== 'i') add(0, 'double', root(-1), 0.42, 12);
  } else if (S.id === 'redline') {
    const half = part === 'b'; if (!(part === 'i' && k < 8)) { if (half) { add(0, 'kick', 0, 0.9); add(8, 'snare', 0, 0.6); } else { const P = q % 2 ? [0, 6, 10] : [0, 10]; for (const s of P) add(s, 'kick', 0, s ? 0.85 : 1); for (const s of [4, 12]) add(s, 'snare', 0, 0.85); for (const s of W[0] < 0.5 ? [7, 9, 15] : [3, 7, 14]) if (r() < 0.75) add(s, 'snare', 0, 0.2); } }
    if (part !== 'b') for (let s = 0; s < 16; s += part === 'i' && k < 4 ? 4 : 2) add(s, 'hat', 0, s % 4 ? 0.36 : 0.22, 1, 0.2); if (big) for (const s of [2, 6, 10, 14]) add(s, 'ride', 0, 0.2, 4, -0.3); if (end && !quiet) for (let s = 12; s < 16; s++) add(s, 'snare', 0, 0.35 + 0.12 * (s - 12)); if (q === 0 && (big || part === 'V')) add(0, 'crash', 0, 0.38, 16, 0.3);
    if (part !== 'i') { const B = big ? [[0, 5, 0], [6, 2, 12], [8, 3, 0], [11, 2, 7], [14, 2, 0]] : half ? [[0, 16, 0]] : [[0, 7, 0], [8, 2, 0], [10, 5, 0]]; for (const [s, l, up] of B) add(s, 'reese', root(-1) + up, big ? 0.72 : 0.62, l); }
    const C = chord(S, d, S.key + 24); for (const [i, n] of C.entries()) add(0, 'pad', n, half || part === 'i' ? 0.3 : 0.17, 16, (i - 1) * 0.4); if (big || (part === 'V' && W[2] < 0.5)) for (const s of W[3] < 0.5 ? [2, 5, 10, 13] : [0, 3, 6, 11]) for (const n of C) add(s, 'stab', n, 0.17, 1.6, 0.1);
    if (big) sing('C', 'lead', S.key + 36, 0.4, 0.75); else if (half) sing('V', 'pluck', S.key + 36, 0.42, 1, 0.2);
  } else {
    // (Slow Water: a chord leant on, its answer; the beat a little late)
    const C = chord(S, d, S.key + 16); C.forEach((n, i) => { add(0.12 * i, 'keys', n, 0.44, 7, -0.15); }); const again = W[0] < 0.5 ? 6 : 10; C.forEach((n, i) => { if (i) add(again + 0.08 * i, 'keys', n, 0.3, 5, -0.15); }); if (r() < 0.4) add(14, 'keys', C[C.length - 1] + 12, 0.24, 3, 0.1);
    if (part !== 'i') { add(0, 'double', root(-1), 0.74, 5); add(W[1] < 0.5 ? 7 : 6, 'double', root(-1), 0.42, 2); add(10, 'double', fifth(-1), 0.58, 4); }
    if (part !== 'i' && part !== 'b') { for (const s of W[2] < 0.5 ? [0, 7, 10] : [0, 3, 10]) add(s, 'softkick', 0, s ? 0.55 : 0.8); for (const s of [4, 12]) add(s + 0.12, 'rim', 0, 0.5, 2, 0.1); for (let s = 0; s < 16; s += 2) add(s, 'softhat', 0, s % 4 ? 0.26 : 0.16, 1, 0.3); if (end) add(15, 'rim', 0, 0.24, 1, 0.1); }
    if (q % 4 === 0) add(0, 'dustnoise', 0, 0.5, 64); if (big) sing('C', 'keys', S.key + 31, 0.42, 1, 0.25); else if (part === 'b' || (part === 'V' && Math.floor(k / 8) % 2)) sing('V', 'flute', S.key + 26, 0.3, 0.95, 0.2, true);
  }
  if (ending) for (const e of E) e.v *= Math.max(0.12, 1 - q / 7.5); return E.sort((a, b) => a.t - b.t);
}
