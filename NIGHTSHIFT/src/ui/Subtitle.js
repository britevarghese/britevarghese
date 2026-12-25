// The subtitle: one small line at the bottom of the screen, the phrase being said and nothing else. Malayalam, English or the
// one with the other beneath (settings: gameplay.language); who it is only when somebody else begins to speak.
import { shown } from '../story/Malayalam.js';
const h = (tag, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };
export class Subtitle {
  constructor(settings) { this.settings = settings; const e = this.el = h('div', 'spoken'); e.setAttribute('aria-live', 'polite'); this.b = h('b'); this.t = h('span'); this.s = h('small'); e.append(this.b, this.t, this.s); (document.getElementById('app') || document.body).appendChild(e); this.cue = null; this.by = null; }
  show(speech, still) {
    const on = !!speech && this.settings.gameplay.subtitles !== false && !still, c = on ? speech.cue : null; if (c === this.cue) return; this.cue = c;
    if (!c) { this.el.classList.remove('on'); this.byT = performance.now(); return; }
    const o = speech.o, v = shown(c.en, c.ml ? c.t : null, this.settings.gameplay.language), fresh = this.by !== o.name || performance.now() - (this.byT || 0) > 4000, first = c.a === speech.cues[0].a; if (first) this.named = fresh && !!o.name;
    this.by = o.name; this.b.textContent = first && this.named ? `${o.phone ? '\u260e ' : ''}${o.name}` : ''; this.b.style.color = o.color || ''; this.t.textContent = v.main; this.s.textContent = v.small; this.el.className = `spoken on${c.act ? ' act' : ''}${o.how < 1 ? ' soft' : ''}`; this.byT = performance.now();
  }
}
