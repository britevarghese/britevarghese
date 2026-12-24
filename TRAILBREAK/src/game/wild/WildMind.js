// The animals' minds: a small language model of their own (tools/mind/wild.py taught it, wildtrain.py; public/assets/mind/
// wild.bin), run by the same arithmetic as the people's (game/Mind.js). It is given a moment as an animal would have it
// (what it is and who in its family, how hungry, thirsty and tired, the hour and the weather, where it stands, where its
// own are, what it has just noticed, what it was at) and gives back what it does, about what, and the thought in words.
import { Mind } from '../Mind.js';

/** The model, named by its content (as game/Mind.js MIND_FILE). */
export const WILD_FILE = '/assets/mind/wild.bin?v=055ce11275';
/** A moment as the lessons have it (tools/mind/wild.py said). */
export const saidOf = (c) => ['<go>', c.me, '@' + c.role, '@hunger' + c.hunger, '@thirst' + c.thirst, '@tired' + c.tired, '@' + c.time, '@' + c.sky, '@at' + c.place, '@' + c.herd, '@' + c.kin, '@' + c.sense, '#' + c.last, '<do>'];

export class WildMind extends Mind {
  constructor(data) { super(data); this.acts = this.words.flatMap((w, i) => (w[0] === '#' ? [i] : [])); }
  /** What it does next: { act, about, words }. can: the acts it could do here (all, left out); lean: { '#act': times likelier }. */
  consider(c, { can = null, lean = null, warm = 0.8, rand = Math.random } = {}) {
    let x, at = 0; const take = (w) => { const i = this.index.get(w); if (i !== undefined) x = this.step(i, at++); };
    for (const w of saidOf(c)) take(w);
    const act = this.draw(x, this.acts, 1, rand, can && ((w) => !can.includes(this.words[w].slice(1))), lean); x = this.step(act, at++);
    const about = this.draw(x, this.abouts, 1, rand); x = this.step(about, at++);
    const words = [], end = this.index.get('<end>');
    while (at < this.ctx && words.length < 26) { const w = this.draw(x, this.said, warm, rand); if (w === end) break; words.push(this.words[w]); x = this.step(w, at++); }
    return { act: this.words[act].slice(1), about: this.words[about].slice(1), words };
  }
}

/** A thought's words as one line to read. */
export function thoughtLine(words) {
  let s = words.join(' ').replace(/ ([.,!?])/g, '$1').replace(/\.\.+/g, '...');
  s = s.replace(/(^|[.!?] )([a-z])/g, (m, a, b) => a + b.toUpperCase()).replace(/\bi\b/g, 'I');
  return s;
}
