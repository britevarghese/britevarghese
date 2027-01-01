// The garage's second page: what the car wears. Its paint, a design in two colours, a number and a few words (game/Stickers.js), each seen on the car in the view as it is picked; free, and on at once.
import { DESIGNS, NUMBERS, WEAR, INKS, INK_NAMES, PAINTS, PAINT_NAMES, WORDS, readLook, lookCode, cleanWords } from '../game/Stickers.js';
import { paintSheet, measure } from '../render/Stickers.js';

const FROM_ABOVE = new Set([1, 2, 3]);
/** The car in outline over its paint and a design: from the side, or from above for the stripes that run over it. */
function thumb(cv, paint, L, m, sheet) {
  const W = cv.width, H = cv.height, x = cv.getContext('2d'), k = W / (2 * m.L), Z = (z) => W / 2 - (z - m.zc) * k; x.clearRect(0, 0, W, H); paintSheet(sheet, L, m, 384); const q = sheet.height / 4, path = (P) => { x.beginPath(); P.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); }, z0 = m.zc + m.L - 0.16, z1 = m.zc - m.L + 0.16;
  x.save();
  if (FROM_ABOVE.has(L.design)) {
    const Y = (v) => H / 2 - v * k, w = m.w - 0.14, c = m.door; x.beginPath(); x.roundRect(Z(z0), Y(w), Z(z1) - Z(z0), 2 * w * k, 0.32 * k); x.clip(); x.fillStyle = paint; x.fillRect(0, 0, W, H); x.drawImage(sheet, 0, 2 * q, sheet.width, 2 * q, 0, Y(m.w), W, 2 * m.w * k); x.fillStyle = '#101418';
    path([[Z(c + 0.95), Y(w - 0.12)], [Z(c + 0.45), Y(w - 0.26)], [Z(c + 0.45), Y(0.26 - w)], [Z(c + 0.95), Y(0.12 - w)]]); x.fill(); path([[Z(c - 1.45), Y(w - 0.14)], [Z(c - 1.1), Y(w - 0.28)], [Z(c - 1.1), Y(0.28 - w)], [Z(c - 1.45), Y(0.14 - w)]]); x.fill();
  } else {
    const Y = (y) => H - 3 - (y + 0.02) * k, foot = m.sill - 0.04, hood = m.belt + 0.03, c = m.door; path([[Z(z0), Y(foot + 0.1)], [Z(z0), Y(hood - 0.16)], [Z(z0 - 0.25), Y(hood - 0.03)], [Z(c + 1.05), Y(hood)], [Z(c + 0.45), Y(m.top)], [Z(c - 1.5), Y(m.top)], [Z(c - 1.95), Y(hood)], [Z(z1), Y(hood - 0.03)], [Z(z1), Y(foot + 0.1)], [Z(m.zr - 0.4), Y(foot)], [Z(m.zf + 0.4), Y(foot)]]); x.save(); x.clip();
    x.fillStyle = paint; x.fillRect(0, 0, W, H); x.drawImage(sheet, 0, 0, sheet.width, q, 0, Y(m.y1), W, (m.y1 - m.y0) * k); x.fillStyle = '#101418'; path([[Z(c + 0.9), Y(hood + 0.03)], [Z(c + 0.42), Y(m.top - 0.09)], [Z(c - 1.42), Y(m.top - 0.09)], [Z(c - 1.75), Y(hood + 0.03)]]); x.fill(); x.restore();
    for (const z of [m.zf, m.zr]) { x.fillStyle = '#0c0e10'; x.beginPath(); x.arc(Z(z), Y(m.R), m.R * k * 1.04, 0, 7); x.fill(); x.fillStyle = '#8d9398'; x.beginPath(); x.arc(Z(z), Y(m.R), m.R * k * 0.5, 0, 7); x.fill(); }
  }
  x.restore();
}

export class StickerPage {
  /** el: where it goes. */
  constructor(el) {
    this.el = el; this.sheet = document.createElement('canvas');
    const dots = (list, names, k) => `<div class="sk-dots" data-k="${k}">${list.map((c, i) => `<button class="paint" data-c="${c}" style="background:${c}" title="${names[i]}" aria-label="${names[i]}"></button>`).join('')}</div>`, h = (t) => `<h3 class="g-h"><svg class="ic"><use href="#i-chev"/></svg>${t}</h3>`;
    el.innerHTML = `${h('Paint')}${dots(PAINTS, PAINT_NAMES, 'paint')}${h('How old it looks')}<div class="sk-styles sk-wear">${WEAR.map((n, i) => `<button class="g-preset" data-w="${i}">${n}</button>`).join('')}</div>${h('Design')}<div class="sk-designs">${DESIGNS.map((n, i) => `<button data-d="${i}"><canvas width="176" height="78"></canvas><span>${n}</span></button>`).join('')}</div>
      ${h('Its two colours')}<div class="sk-two"><span>First</span>${dots(INKS, INK_NAMES, 'a')}<span>Second</span>${dots(INKS, INK_NAMES, 'b')}</div>
      ${h('Number')}<div class="sk-num"><input class="sk-n" inputmode="numeric" maxlength="3" placeholder="27" autocomplete="off" aria-label="Number"><div class="sk-styles">${NUMBERS.map((n, i) => `<button class="g-preset" data-s="${i}">${n}</button>`).join('')}</div></div>
      ${h('Your own words')}<input class="sk-w" maxlength="${WORDS}" placeholder="Up to ${WORDS} letters, along the sills" autocomplete="off" spellcheck="false" aria-label="Your own words">
      <div class="sk-foot"><button class="ghost sk-off">Take it all off</button><small>Free, and on as you pick it. Friends you drive with see it too.</small></div>`;
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return; const L = this.L, d = b.dataset;
      if (d.c) { const k = b.parentElement.dataset.k; if (k === 'paint') { this.paint = d.c; this.onPaint(d.c); this.draw(); } else { L[k] = d.c; this.told(); this.draw(); } } else if (d.d) { L.design = Number(d.d); this.told(); } else if (d.w) { L.worn = Number(d.w); this.told(); }
      else if (d.s) { L.style = Number(d.s); const n = el.querySelector('.sk-n'); if (L.style && !L.number) { L.number = '27'; n.value = '27'; } this.told(); } else if (b.classList.contains('sk-off')) { Object.assign(L, { design: 0, style: 0, number: '', words: '' }); this.fill(); this.told(); }
    });
    const num = el.querySelector('.sk-n'), words = el.querySelector('.sk-w');
    num.addEventListener('input', () => { num.value = num.value.replace(/\D/g, ''); const L = this.L; L.number = num.value; if (L.number && !L.style) L.style = 1; this.told(); });
    words.addEventListener('input', () => { const at = words.selectionStart, v = cleanWords(words.value); if (v !== words.value) { words.value = v; words.setSelectionRange(at, at); } this.L.words = v; clearTimeout(this.wait); this.wait = setTimeout(() => this.told(), 120); });
    // (typed here, not driven: no key of these goes on to the garage's own or the game's, but Escape)
    for (const i of [num, words]) i.addEventListener('keydown', (e) => { if (e.key !== 'Escape') e.stopPropagation(); });
  }

  /** Another car, or the page opened: spec; paint; code: what it wears; onLook(code), onPaint(hex): told of each change. */
  show({ spec, paint, code, onLook, onPaint }) {
    this.m = measure(spec); this.paint = paint; this.onLook = onLook; this.onPaint = onPaint; this.L = readLook(code) || { design: 0, a: '#f2f0ea', b: '#15171a', style: 0, number: '', words: '' }; this.fill(); this.mark(); this.draw();
  }

  fill() { this.el.querySelector('.sk-n').value = this.L.number; this.el.querySelector('.sk-w').value = this.L.words; }
  told() { this.mark(); this.onLook(lookCode(this.L)); }
  mark() {
    const L = this.L, on = (sel, f) => { for (const b of this.el.querySelectorAll(sel)) { const s = f(b); b.classList.toggle('sel', s); b.setAttribute('aria-pressed', s); } };
    on('[data-k=paint] button', (b) => b.dataset.c === this.paint); on('[data-k=a] button', (b) => b.dataset.c === L.a); on('[data-k=b] button', (b) => b.dataset.c === L.b); on('[data-d]', (b) => Number(b.dataset.d) === L.design); on('[data-w]', (b) => Number(b.dataset.w) === (L.worn || 0)); on('[data-s]', (b) => Number(b.dataset.s) === (L.number ? L.style : 0));
  }

  /** The designs' small pictures in the colours picked, one a frame. */
  draw() {
    this.mark(); const id = this.id = (this.id || 0) + 1, C = [...this.el.querySelectorAll('.sk-designs canvas')]; let i = 0;
    const next = () => { if (id !== this.id || i >= C.length) return; thumb(C[i], this.paint, { design: i, a: this.L.a, b: this.L.b, style: 0, number: '', words: '' }, this.m, this.sheet); i++; requestAnimationFrame(next); }; requestAnimationFrame(next);
  }
}
