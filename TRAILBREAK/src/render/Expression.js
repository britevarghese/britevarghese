// What a face does (the shapes tools/people.mjs kept: SHAPES), from moment to moment: the lips go with what is said, a sound
// after another as it is spelt; they are glad, tired, startled or put out by what they are at; screw their eyes up at the
// sun; and between all that a face is never quite still. For those on their feet (render/People.js) and at the wheel
// (render/Person.js).
const SHAPES = ['blink', 'aa', 'ee', 'oo', 'pp', 'smile', 'sad', 'up', 'squint'];
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const TALK = 13.5;                        // letters a second

// the mouth for a letter: [aa, ee, oo, pp]
const MOUTH = { a: [0.8, 0.1, 0, 0], h: [0.45, 0.1, 0, 0], e: [0.3, 0.6, 0, 0], i: [0.22, 0.7, 0, 0], y: [0.15, 0.7, 0, 0], o: [0.45, 0, 0.75, 0], u: [0.2, 0, 0.8, 0], w: [0.08, 0, 0.9, 0], m: [0, 0, 0, 1], b: [0, 0, 0, 1], p: [0, 0, 0, 1], f: [0.05, 0.1, 0, 0.6], v: [0.05, 0.1, 0, 0.6], r: [0.14, 0, 0.35, 0], l: [0.3, 0.2, 0, 0], s: [0.06, 0.45, 0, 0], z: [0.06, 0.45, 0, 0], ' ': [0.08, 0, 0, 0.12], '.': [0, 0, 0, 0.35], ',': [0.03, 0, 0, 0.3] }, REST = [0.17, 0.22, 0, 0];

/** The mouth t s into saying `text`: into out ([aa, ee, oo, pp]); false once it is said. */
export function mouthAt(text, t, out) {
  const x = t * TALK, i = Math.floor(x), k = x - i; out[0] = out[1] = out[2] = out[3] = 0;
  if (t < 0 || i >= text.length) return false;
  const A = MOUTH[text[i].toLowerCase()] || REST, B = i + 1 < text.length ? MOUTH[text[i + 1].toLowerCase()] || REST : MOUTH['.'], f = k * k * (3 - 2 * k);
  for (let j = 0; j < 4; j++) out[j] = A[j] + (B[j] - A[j]) * f;
  return true;
}

// how each thing they can be at (game/Folk.js BUSY) shows: [smile, sad, brows up, squint, the mouth open]
const SHOWS = {
  laugh: [1.8, 0, 0.25, 0.35, 0.3], wave: [0.65, 0, 0.35, 0, 0], talk: [0.16, 0, 0.12, 0, 0], dance: [0.6, 0, 0.2, 0.1, 0.05], yawn: [0, 0.1, 0.35, 0.5, 1], shrug: [0, 0.45, 0.6, 0, 0], photo: [0, 0, 0.05, 0.35, 0], phone: [0.05, 0, 0, 0.05, 0],
  sky: [0, 0, 0.35, 0.3, 0.05], crouch: [0, 0.1, 0, 0.3, 0], inspect: [0, 0, 0.12, 0.25, 0], kick: [0, 0.35, 0, 0, 0], point: [0.05, 0, 0.3, 0, 0], work: [0, 0.05, 0, 0.3, 0], rub: [0, 0.2, 0, 0.25, 0], stretch: [0.05, 0, 0.1, 0.4, 0.15], drink: [0.12, 0, 0, 0, 0], sit: [0.08, 0, 0, 0, 0],
};

export class Expression {
  /** meshes: those of a model with shapes; lids: how far shut their eyes came (0 as wide as they go); mood: -1..1, their own; seed. */
  constructor(meshes, { lids = 0, mood = 0, seed = 0 } = {}) {
    this.at = meshes.filter((o) => o.morphTargetInfluences).map((o) => ({ w: o.morphTargetInfluences, k: SHAPES.map((n) => o.morphTargetDictionary?.[n] ?? (n === 'blink' ? 0 : -1)) }));
    this.lids = lids; this.mood = mood; this.seed = seed; this.now = new Float32Array(SHAPES.length); this.want = new Float32Array(SHAPES.length); this.m = [0, 0, 0, 0]; this.t = seed * 100; this.said = null; this.since = 0; this.eye = { x: 0, y: 0, t: 0 };
  }

  /**
   * dt s on. o: { lid (0 open to 1 shut), act, at (s into it), line (what they are saying, or null), sun (0..1: how far they look into it),
   * fright (0..1), effort (0..1) }.
   */
  update(dt, { lid = 0.2, act = 'stand', at = 0, line = null, sun = 0, fright = 0, effort = 0 }) {
    this.t += dt; const W = this.want, t = this.t, S = SHOWS[act], m = this.m, slow = 0.5 + 0.5 * Math.sin(t * 0.23 + this.seed * 9);
    W.fill(0);
    if (line !== this.said) { this.said = line; this.since = 0; } else this.since += dt;
    const talks = line ? mouthAt(line, this.since - 0.12, m) : false;
    W[5] = Math.max(0, this.mood) * (0.18 + 0.3 * slow); W[6] = Math.max(0, -this.mood) * (0.12 + 0.2 * slow); W[7] = 0.1 * Math.max(0, Math.sin(t * 0.61 + this.seed * 5)) ** 6; W[8] = 0.42 * sun + 0.5 * effort;
    if (S) { const on = clamp(at * 3); W[5] = Math.max(W[5], S[0] * on); W[6] = Math.max(W[6], S[1] * on); W[7] = Math.max(W[7], S[2] * on); W[8] = Math.max(W[8], S[3] * on); W[1] = S[4] * on * (act === 'laugh' ? 0.6 + 0.4 * Math.sin(at * 23) : act === 'yawn' ? Math.sin(clamp(at / 2.6) * Math.PI) : 1); }
    if (talks) { const loud = 0.62 + 0.2 * Math.sin(this.since * 2.3); for (let j = 0; j < 4; j++) W[1 + j] = Math.max(W[1 + j], m[j] * loud); W[7] = Math.max(W[7], 0.3 * Math.max(0, Math.sin(this.since * 2.9 + this.seed * 6))); W[5] = Math.max(W[5], 0.12 + 0.2 * Math.max(0, this.mood)); }
    // (a bigger smile leaves less room for the rest)
    if (fright > 0) { W[7] = Math.max(W[7], fright); W[1] = Math.max(W[1], 0.42 * fright); W[5] *= 1 - fright; W[8] *= 1 - fright; }
    const N = this.now, fast = 1 - Math.exp(-dt * 26), easy = 1 - Math.exp(-dt * 6);
    for (let i = 1; i < N.length; i++) N[i] += (W[i] - N[i]) * (i < 5 ? fast : easy);
    N[0] = Math.max(0, (lid - this.lids) / (1 - this.lids)); N[0] = clamp(N[0] * (1 - 0.35 * N[8]) - 0.2 * N[7] * (1 - lid), -0.1, 1);
    for (const { w, k } of this.at) for (let i = 0; i < k.length; i++) if (k[i] >= 0) w[k[i]] = N[i];
  }

  /** Where the eyes jump to about where they look (rad: to their left, up): a little off, and back, a few times a second. */
  dart(dt) { const E = this.eye; if ((E.t -= dt) <= 0) { E.t = 0.25 + 1.5 * Math.random() ** 2; const far = Math.random() < 0.25 ? 0.16 : 0.045; E.x = (Math.random() - 0.5) * 2 * far; E.y = (Math.random() - 0.5) * far; } return E; }
}
