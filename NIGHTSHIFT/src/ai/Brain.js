// The game's people run on a small model trained for this game (tools/brain): how they walk and run among others, when
// they step into a road, how they drive and when they turn across traffic - each by their age - and what they say.
// Trained in a copy of the game's streets against published figures of what people of each age do, and on conversations
// written for the game; no recordings of real people. Here it only runs: plain sums, a few hundredths of a millisecond
// for a step or a driver's choice, about a millisecond for a word. Until it has loaded (or if it can't), `ready` is
// false and everybody goes by the older rules.
const exp = Math.exp, tanh = Math.tanh, sqrt = Math.sqrt;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const at = (X, Y, x) => { if (x <= X[0]) return Y[0]; for (let i = 1; i < X.length; i++) if (x < X[i]) return Y[i - 1] + (Y[i] - Y[i - 1]) * (x - X[i - 1]) / (X[i] - X[i - 1]); return Y[Y.length - 1]; };

// ------------------------------------------------------------------------------------------- by age (as in body.py)
const DEC = [24.5, 34.5, 44.5, 54.5, 64.5, 74.5, 86];
const WALK = { m: [1.36, 1.43, 1.43, 1.43, 1.34, 1.26, 0.97], f: [1.34, 1.34, 1.39, 1.31, 1.24, 1.13, 0.94] };   // m/s: Bohannon & Andrews 2011
const RUN = { m: [4.4, 4.2, 3.8, 3.3, 2.6, 2.0, 1.6], f: [3.9, 3.7, 3.4, 2.9, 2.3, 1.8, 1.4] };
const ACROSS = [[18, 26, 45, 62, 75, 85], [1.76, 1.76, 1.63, 1.40, 1.14, 1.0]];                                 // m/s over a road: Guio-Burgos et al. 2023
export const walkSpeed = (w) => at(DEC, WALK[w.sex] || WALK.m, w.age) * exp(zOf(w));
export const runSpeed = (w) => at(DEC, RUN[w.sex] || RUN.m, w.age) * exp(zOf(w));
export const crossSpeed = (w) => at(ACROSS[0], ACROSS[1], w.age) * exp((nerveOf(w) - 0.5) * 0.2);
// (a brisk one or a slow one, for their age; bold or careful: their own, for good)
export const zOf = (w) => (w._z ??= clamp((w.gait?.pace ? w.gait.pace / (1 - 0.25 * clamp((w.age - 48) / 22, 0, 1)) - 1.02 : 0) * 1.1, -0.22, 0.22));
export const nerveOf = (w) => (w._nv ??= clamp(0.5 + ((((w.seed ?? 0) * 0.61803398875) % 1 + 1) % 1 - 0.5) * 0.9 + (w.sex === 'f' ? -0.06 : 0.04), 0, 1));
export const old = (age) => clamp((age - 50) / 30, 0, 1.2);
export const KIND = { bike: [2.6, 4.5], auto: [1.5, 3.5], car: [2.2, 4.5], bus: [1.1, 3.0], lorry: [0.9, 3.0] };

export const Brain = { ready: false, talks: false, load };
let N = null, loading = null;

function load(base = '/assets/brain/') {
  return (loading ||= (async () => {
    try {
      const [J, B] = await Promise.all([fetch(base + 'people.json').then((r) => (r.ok ? r.json() : Promise.reject(r.status))), fetch(base + 'people.bin').then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))]);
      N = {};
      for (const [k, t] of Object.entries(J.nets)) {
        const [a, b = 1] = t.shape, n = a * b;
        if (t.scale === undefined) { N[k] = new Float32Array(B, t.at, n); continue; }
        const q = new Int8Array(B, t.at, n), s = new Float32Array(B, t.scale, t.rows ? a : b), o = (N[k] = new Float32Array(n));
        for (let i = 0, j = 0; i < a; i++) for (let c = 0; c < b; c++, j++) o[j] = q[j] * s[t.rows ? i : c];
      }
      N.shape = Object.fromEntries(Object.entries(J.nets).map(([k, t]) => [k, t.shape]));
      Brain.quick = J.quick; Brain.ready = true;
      if (J.words) { M = J.talk; W = J.words; ID = new Map(W.map((w, i) => [w, i])); Brain.talks = true; }
    } catch (e) { console.warn('[Brain] not loaded, the older rules it is:', e?.message || e); }
    return Brain.ready;
  })());
}

// one small net: tanh between the layers, the last one as it is
const _a = new Float32Array(160), _b = new Float32Array(160);
function mlp(name, x, layers, out, last = false) {
  let h = x, o = _a;
  for (let l = 0; l < layers; l++) {
    const w = N[`${name}${l}.w`], b = N[`${name}${l}.b`], n = b.length, m = w.length / n; o = l === layers - 1 ? out : h === _a ? _b : _a;
    for (let j = 0; j < n; j++) o[j] = b[j];
    for (let i = 0, k = 0; i < m; i++) { const v = h[i]; if (v === 0) { k += n; continue; } for (let j = 0; j < n; j++, k++) o[j] += v * w[k]; }
    if (l < layers - 1 || last) for (let j = 0; j < n; j++) o[j] = tanh(o[j]);
    h = o;
  }
  return out;
}

// ------------------------------------------------------------------------------------------- a step
// me: { age, sex 0/1, z, hurry, vf, vl (forward, to the left), side (how far to the left their own line is), mf, ml (their
// friend, if any), free(k): 20 places ahead, 1 clear, 0 not }, others: [f, l, dvf, dvl, still, friend] * n -> [forward, left] m/s2
const AH = [0.5, 1.2, 2.2, 3.4], SIDE = [-0.9, -0.45, 0, 0.45, 0.9];
export const feel = (k) => [AH[(k / 5) | 0], SIDE[k % 5]];
const _w = new Float32Array(77), _n = new Float32Array(7), _e = new Float32Array(24), _o2 = new Float32Array(2);
export function step(me, others, n, free) {
  _w[0] = (me.age - 50) / 25; _w[1] = me.sex; _w[2] = me.z * 5; _w[3] = me.hurry; _w[4] = me.vf / 1.5; _w[5] = me.vl / 0.6;
  _w[6] = clamp(me.side, -2, 2); _w[7] = clamp(me.mf, -3, 3); _w[8] = clamp(me.ml, -2, 2);
  for (let k = 0; k < 20; k++) _w[9 + k] = free[k];
  _w.fill(0, 29);
  const mx = 53; let any = false;
  for (let i = 0; i < n; i++) {
    const j = i * 6, f = others[j], l = others[j + 1]; if (f < -4.5 || f > 6.5 || Math.abs(l) > 3) continue;
    _n[0] = f / 3; _n[1] = l / 1.2; _n[2] = others[j + 2] / 1.5; _n[3] = others[j + 3] / 0.6; _n[4] = others[j + 4]; _n[5] = others[j + 5]; _n[6] = exp(-(f * f + l * l) / 4);
    mlp('walk.near.', _n, 2, _e, true);
    const s = 1 / (1 + exp(-(4.5 - Math.abs(f - 1)) / 0.3)) / (1 + exp(-(2.2 - Math.abs(l)) / 0.2));
    for (let k = 0; k < 24; k++) { const v = _e[k] * s; _w[29 + k] += v * 0.5; _w[mx + k] = any ? Math.max(_w[mx + k], v) : v; }
    any = true;
  }
  // (nobody at all, themselves at nothing: the greatest of them is no less than 0, as it was in training)
  for (let k = 0; k < 24; k++) if (_w[mx + k] < 0) _w[mx + k] = 0;
  mlp('walk.body.', _w, 3, _o2);
  // (left to themselves they come up to their own pace; what's learnt is when to leave it)
  _o2[0] = tanh(_o2[0]) * 2.5 + clamp((me.want - me.vf) / 0.7, -1.2, 1.2); _o2[1] = tanh(_o2[1]) * 1.8; return _o2;
}

// ------------------------------------------------------------------------------------------- a gap in the traffic
// the chance they go now, seconds till the next one on the near half and on the far half; on foot `width` is metres of
// road, for a driver the seconds the turn takes
const _g = new Float32Array(8), _o1 = new Float32Array(1);
export function goes(foot, who, near, far, wait, width, rain) {
  _g[0] = (who.age - 50) / 25; _g[1] = who.sex === 'f' ? 1 : 0; _g[2] = nerveOf(who) * 2 - 1; _g[3] = Math.min(near, 12) / 6 - 1; _g[4] = Math.min(far, 12) / 6 - 1; _g[5] = Math.min(wait, 40) / 20; _g[6] = width / 5 - 1.4; _g[7] = rain;
  return 1 / (1 + exp(-mlp(foot ? 'cross.' : 'turn.', _g, 3, _o1)[0]));
}
// the shortest gap this driver would turn into, seconds
export function gapWanted(who, wait, takes, rain) { for (let g = 1.5; g < 11; g += 0.5) if (goes(false, who, g, 12, wait, takes, rain) > 0.5) return g; return 11; }

// ------------------------------------------------------------------------------------------- driving behind another
const _d = new Float32Array(11);
export function pedal(who, kind, v, want, gap, dv, a0, rain) {
  const g = clamp(gap, 0, 60);
  _d[0] = v / 8 - 1; _d[1] = (want - v) / 5; _d[2] = Math.log1p(g) / 2 - 1; _d[3] = dv / 4; _d[4] = clamp(g - v * 1.2, -10, 30) / 10; _d[5] = clamp(Math.max(dv, 0) ** 2 / (2 * Math.max(g - 1.5, 0.5)), 0, 9) / 3; _d[6] = a0 / 3;
  _d[7] = (who.age - 50) / 25; _d[8] = nerveOf(who) * 2 - 1; _d[9] = kind[0] - 1.6; _d[10] = rain;
  const o = mlp('drive.', _d, 3, _o1)[0]; return o > 0 ? tanh(o) * kind[0] : tanh(o * 0.4) * 8;
}
// how fast they like to go, of what the road allows
export const pace = (who, rain = 0) => (1.04 - 0.14 * old(who.age) + (nerveOf(who) - 0.5) * 0.22) * (1 - 0.3 * rain);

// ------------------------------------------------------------------------------------------- words
// A conversation is written a word at a time, a few words a frame (`write`), ahead of its being said.
let M = null, W = null, ID = null;
export const band = (age) => (age < 28 ? 'y' : age < 45 ? 'a' : age < 63 ? 'm' : 'o');
const mood = (w) => (w.temper < 0.16 ? 'rude' : w.chatty > 0.6 ? 'warm' : 'plain');
const job = (j) => (ID.has(`<job:${j}>`) ? `<job:${j}>` : '<job:shopkeeper>');
const who4 = (X, w) => [`<${X}:${band(w.age)}>`, `<${X}:${w.sex === 'f' ? 'f' : 'M'}>`, `<${X}:${mood(w)}>`, job(w.job)];
const hourOf = (h) => (h < 5 || h >= 20 ? 'night' : h < 11 ? 'morning' : h < 16 ? 'day' : 'evening');

// what one may call the other after a comma: by age and man or woman ("chetta" to an elder brother, never to a grandmother)
const CALL = ['uncle', 'aunty', 'chetta', 'chechi', 'ammachi', 'child', 'mole', 'mone', 'bro', 'da', 'machane'];
function mayCall(s, o) {
  const B = 'yamo', bs = band(s.age), bo = band(o.age), gap = B.indexOf(bo) - B.indexOf(bs), f = o.sex === 'f';
  if (gap > 0) return bo === 'o' ? (f ? ['aunty', 'chechi', 'ammachi'] : ['uncle', 'chetta']) : f ? ['chechi'] : ['chetta'];
  if (gap < 0) return bs === 'm' || bs === 'o' ? ['child', f ? 'mole' : 'mone'] : [];
  return bs === 'y' && !f && s.sex !== 'f' ? ['bro', 'da', 'machane'] : [];
}
const notCall = (s, o) => { const y = mayCall(s, o); return CALL.filter((w) => !y.includes(w)).map((w) => ID.get(w)).filter((i) => i !== undefined); };
const notWed = (s) => (s.sex === 'f' ? ['wife', "wife's"] : ['husband', "husband's"]).map((w) => ID.get(w)).filter((i) => i !== undefined);   // ("my wife", "my husband")
const SPARE = [];
export class Writer {
  // head: the words that say who and where; R: a random number maker
  constructor(head, R) {
    this.R = R; this.n = 0; this.out = []; this.todo = head.map((w) => ID.get(w)); this.bad = this.todo.some((i) => i === undefined); this.done = this.bad; this.lines = [];
    // (what it has read so far, half a megabyte: a finished conversation's is used again for the next)
    const B = SPARE.pop() || [0, 1].map(() => Array.from({ length: M.layers }, () => new Float32Array(M.ctx * M.d))); this.K = B[0]; this.V = B[1];
    this.ban = null; this.stop = '<end>'; this.cur = null;
  }
  // between a and b, kind meet|tea|bus|watch; ban: topics lately heard
  static talk(a, b, S, R, ban) { const w = new Writer([`<${S.kind === 'watch' || S.kind === 'tea' || S.kind === 'bus' ? S.kind : 'meet'}>`, `<${hourOf(S.hour)}>`, S.rain > 0.3 ? '<rain>' : '<dry>', ...who4('A', a), ...who4('B', b)], R); w.ban = ban; w.no = { A: notCall(a, b), B: notCall(b, a) }; w.wed = { A: notWed(a), B: notWed(b) }; return w; }
  // someone answering you: ask() puts the next question to them
  static you(p, S, R) { const w = new Writer(['<you>', `<${S.kind === 'tea' || S.kind === 'bus' ? S.kind : 'meet'}>`, `<${hourOf(S.hour)}>`, S.rain > 0.3 ? '<rain>' : '<dry>', p.met ? '<met>' : '<new>', ...who4('B', p)], R); w.one = true; w.wait = true; w.wed = { B: notWed(p) }; return w; }
  ask(q) { if (this.bad || this.n + this.todo.length > M.ctx - 24) return false; this.todo.push(ID.get(`<ask:${q}>`), ID.get('<B>')); this.cur = { who: 'B', w: [] }; this.wait = this.done = false; return true; }
  // up to k words further; true when it's written
  write(k = 1) {
    while (k-- > 0 && !this.done && !(this.wait && !this.todo.length)) {
      const giv = this.todo.length > 0, t = giv ? this.todo.shift() : this.next;
      if (!giv) {
        const s = W[t];
        if (s === '<end>' || (this.one && s[0] === '<')) { this._line(); this.done = true; if (this.one) this.wait = true; break; }
        if (s === '<A>' || s === '<B>') { this._line(); this.cur = { who: s[1], w: [] }; } else if (s[0] === '<') this.topic = s; else if (this.cur) this.cur.w.push(s);
        // (an answer's end is the next question, or the end: nothing of that is kept, so another can be asked)
      }
      if (this.n >= M.ctx) { this.bad = !this.one; this.done = true; break; }
      const need = !this.todo.length && !(this.wait);
      this.last = W[t]; const h = this._run(t, need); if (need) this.next = this._pick(h);
      if (need && this.one && (W[this.next][0] === '<')) { this._line(); this.done = this.wait = true; }
    }
    if (this.done && !this.one && this.K) { if (SPARE.length < 4) SPARE.push([this.K, this.V]); this.K = this.V = null; }
    return this.done;
  }
  _line() { if (this.cur && this.cur.w.length) this.lines.push(this.cur); else if (this.cur) this.bad = true; this.cur = null; }
  _run(t, need) {
    const { d, h, layers, ff } = M, hd = d / h, p = this.n++, x = _x, emb = N['talk.emb'], pos = N['talk.pos'];
    for (let i = 0; i < d; i++) x[i] = emb[t * d + i] * 4 + pos[p * d + i];
    for (let l = 0; l < layers; l++) {
      norm(x, N[`talk.${l}.ln1`], _y, d); mul(_y, N[`talk.${l}.qkv`], _q, d, 3 * d);
      const K = this.K[l], V = this.V[l]; for (let i = 0; i < d; i++) { K[p * d + i] = _q[d + i]; V[p * d + i] = _q[2 * d + i]; }
      _z.fill(0, 0, d);
      for (let c = 0; c < h; c++) {
        const o = c * hd; let mx = -1e9;
        for (let j = 0; j <= p; j++) { let s = 0; const r = j * d + o; for (let i = 0; i < hd; i++) s += _q[o + i] * K[r + i]; s /= sqrt(hd); _s[j] = s; if (s > mx) mx = s; }
        let sum = 0; for (let j = 0; j <= p; j++) sum += _s[j] = exp(_s[j] - mx);
        for (let j = 0; j <= p; j++) { const a = _s[j] / sum; if (a < 1e-5) continue; const r = j * d + o; for (let i = 0; i < hd; i++) _z[o + i] += a * V[r + i]; }
      }
      mul(_z, N[`talk.${l}.out`], _y, d, d); for (let i = 0; i < d; i++) x[i] += _y[i];
      norm(x, N[`talk.${l}.ln2`], _y, d); mul(_y, N[`talk.${l}.up`], _u, d, ff); for (let i = 0; i < ff; i++) if (_u[i] < 0) _u[i] = 0;
      mul(_u, N[`talk.${l}.down`], _y, ff, d); for (let i = 0; i < d; i++) x[i] += _y[i];
    }
    if (!need) return null;
    norm(x, N['talk.ln'], _y, d);
    for (let w = 0; w < W.length; w++) { let s = 0; const r = w * d; for (let i = 0; i < d; i++) s += _y[i] * emb[r + i]; _l[w] = s; }
    return _l;
  }
  // one of the likelier words; never one far less likely than the best
  _pick(L) {
    const n = W.length, T = 0.75; let mx = -1e9, call = -1e9;
    if (this.ban && !this.topic) for (const t of this.ban) { const i = ID.get(t); if (i !== undefined) L[i] = -1e9; }
    if (this.no && this.last === ',' && this.cur) for (const i of this.no[this.cur.who]) { if (L[i] > call) call = L[i]; L[i] = -1e9; }
    if (this.wed && this.last === 'my' && this.cur) for (const i of this.wed[this.cur.who]) L[i] = -1e9;
    for (let i = 0; i < n; i++) if (L[i] > mx) mx = L[i];
    // (it wanted to call them something it may not, and has nothing else to say there: the sentence ends)
    if (call > mx + 1.5) return ['.', '!', '?'].map((w) => ID.get(w)).reduce((a, b) => (L[b] > L[a] ? b : a));
    let sum = 0; for (let i = 0; i < n; i++) { const p = exp((L[i] - mx) / T); sum += L[i] = p < 0.02 ? 0 : p; }
    let r = this.R() * sum; for (let i = 0; i < n; i++) if ((r -= L[i]) < 0 && L[i] > 0) return i;
    return ID.get('<end>');
  }
}
const _x = new Float32Array(256), _y = new Float32Array(512), _z = new Float32Array(256), _q = new Float32Array(1024), _u = new Float32Array(1024), _s = new Float32Array(256), _l = new Float32Array(4096);
function norm(x, g, o, d) { let s = 0; for (let i = 0; i < d; i++) s += x[i] * x[i]; s = 1 / sqrt(s / d + 1e-6); for (let i = 0; i < d; i++) o[i] = x[i] * g[i] * s; }
function mul(x, w, o, n, m) { o.fill(0, 0, m); for (let i = 0, k = 0; i < n; i++) { const v = x[i]; if (v === 0) { k += m; continue; } for (let j = 0; j < m; j++, k++) o[j] += v * w[k]; } }

// words into a sentence; fill(word): the town, a place near by, a name. -> { text, hands }
export function sentence(w, fill) {
  let s = '', start = true, hands = null;
  for (let i = 0; i < w.length; i++) {
    let q = w[i]; if (q[0] === '*') { hands = q.slice(1, -1); continue; }
    if (q === '.' || q === ',' || q === '!' || q === '?') { if (q !== ',') { start = true; if (s.endsWith(',')) s = s.slice(0, -1); } s += q; continue; }
    if (q[0] === '@') q = fill(q.slice(1), w[i - 1]);
    s += (s ? ' ' : '') + (start ? q[0].toUpperCase() + q.slice(1) : q); start = false;
  }
  return { text: s.replace(/ '/g, "'"), hands };
}
