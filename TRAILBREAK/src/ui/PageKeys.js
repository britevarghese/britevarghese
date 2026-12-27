// The pages over the game (the pause menu, the garage, the dealer, Modes & races, Controls, the map builder's lists) from the keyboard and a gamepad:
// the arrows, the cross or the stick go to the nearest thing that way, A (or Enter, Space) presses it, B goes back. A slider or a list
// takes left and right itself. (Tab works as on any page: core/Input.js leaves it alone here.)
const PAGES = ['help', 'garage', 'showroom', 'events', 'logbook', 'regions', 'menu'];
const CAN = 'button, select, textarea, input:not([type=hidden]), a[href], [tabindex="0"]';

/** The page on top, or null. */
export function topPage() { for (const id of PAGES) { const el = document.getElementById(id); if (el && !el.classList.contains('hidden')) return el; } return null; }
const things = (page) => [...page.querySelectorAll(CAN)].filter((e) => !e.disabled && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden');

/** Which of the boxes (each { x0, y0, x1, y1 }) lies next from box `at` going dir: the nearest that way, those out of line counting as further off; -1: none. */
export function nextBox(boxes, at, dir) {
  const [dx, dy] = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[dir]; let best = -1, bd = Infinity;
  boxes.forEach((b, i) => {
    const along = dx ? (dx > 0 ? b.x0 - at.x1 : at.x0 - b.x1) : dy > 0 ? b.y0 - at.y1 : at.y0 - b.y1; if (along < -4) return;
    const off = dx ? Math.max(0, b.y0 - at.y1, at.y0 - b.y1) : Math.max(0, b.x0 - at.x1, at.x0 - b.x1), mid = dx ? Math.abs(b.y0 + b.y1 - at.y0 - at.y1) / 2 : Math.abs(b.x0 + b.x1 - at.x0 - at.x1) / 2;
    const d = Math.max(0, along) + 3 * off + 0.3 * mid; if (d < bd) { bd = d; best = i; }
  });
  return best;
}

export class PageKeys {
  /** back(): out of the page on top (Game.back). */
  constructor(input, back) {
    this.back = back; input.onNav = (what) => this.nav(what);
    addEventListener('keydown', (e) => {
      const dir = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[e.key], page = dir && topPage(); if (!page) return;
      const t = e.target, own = t?.tagName === 'SELECT' || t?.tagName === 'TEXTAREA' || (t?.tagName === 'INPUT' && t.type !== 'checkbox' && (t.type !== 'range' || dir === 'left' || dir === 'right'));
      if (own || (page.id === 'showroom' && (dir === 'left' || dir === 'right')) || page.id === 'regions') return;       // (the dealer's own: the next car)
      if (this.move(page, dir)) e.preventDefault();
    });
  }

  nav(what) {
    if (what === 'back') { this.back(); return; }
    const page = topPage(); if (!page) return; const at = page.contains(document.activeElement) ? document.activeElement : null;
    if (what === 'ok') { if (!at) this.move(page, 'down'); else if (at.tagName === 'SELECT') this.turn(at, 1, true); else at.click(); return; }
    if (at && (what === 'left' || what === 'right') && (at.tagName === 'SELECT' || at.type === 'range')) { this.turn(at, what === 'right' ? 1 : -1); return; }
    if (page.id === 'showroom' && (what === 'left' || what === 'right') && !at) { page.dispatchEvent(new KeyboardEvent('keydown', { key: what === 'right' ? 'ArrowRight' : 'ArrowLeft', bubbles: true })); return; }
    this.move(page, what);
  }

  /** A list or a slider a step on. */
  turn(el, by, round = false) {
    if (el.tagName === 'SELECT') { const O = [...el.options], n = O.length; let i = el.selectedIndex; do { i += by; if (round) i = (i + n) % n; } while (O[i]?.disabled); if (!O[i]) return; el.selectedIndex = i; } else { const s = Number(el.step) || 1; el.value = String(Number(el.value) + by * s * Math.max(1, Math.round((el.max - el.min) / s / 20))); el.dispatchEvent(new Event('input', { bubbles: true })); }
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  move(page, dir) {
    const T = things(page); if (!T.length) return false; const at = page.contains(document.activeElement) && document.activeElement !== page ? document.activeElement : null;
    let to; if (!at) to = page.querySelector('#resume, .primary, .sel') || T[0]; else { const box = (e) => { const r = e.getBoundingClientRect(); return { x0: r.left, x1: r.right, y0: r.top, y1: r.bottom }; }, others = T.filter((e) => e !== at), i = nextBox(others.map(box), box(at), dir); if (i < 0) return true; to = others[i]; }
    to.focus({ focusVisible: true }); to.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); return true;
  }
}
