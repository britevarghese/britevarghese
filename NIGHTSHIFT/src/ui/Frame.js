// The frame every menu stands in: along the top where one can go, with what you've got at its right end; the page under it; and at the foot the way back and the keys that
// do something here. The same places in the same order whether the game's paused or not begun yet. Q and E (LB and RB) go from one to the next.
import { formatMoney } from '../core/util.js';

export const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
export const sentence = (s) => { const t = String(s); return t === t.toUpperCase() ? t.charAt(0) + t.slice(1).toLowerCase() : t; };
const touch = () => document.documentElement.classList.contains('touch');

const places = (ui) => {
  const home = () => ui.showMainMenu(), pause = () => ui.showPause(), inGame = ui.inGame, back = inGame ? pause : home;
  return [inGame ? ['pause', 'Game', pause] : ['menu', 'Home', home], ['map', 'Map', () => ui.showMap(!inGame)], ['career', 'Progress', () => ui.showCareer(back)], ['slots', inGame ? 'Save & load' : 'Load game', () => ui.showSlots(inGame ? 'save' : 'load', back)], ['settings', 'Settings', () => ui.showSettings(back)],
    ...(inGame && !ui.game.net?.connected ? [['cheats', 'Cheats', () => ui.game.cheats.page(ui, pause)]] : [])];
};

/** A page: { root, box (put things in here), foot }. o: title, sub, cls (of the box), back, keys: [[key, what], ...], bare: no line of places (a question that wants an answer) */
export function sheet(ui, id, { title = '', sub = '', cls = '', back = null, keys = [], bare = false } = {}) {
  const g = ui.game, root = h('div', `screen sheet sh-${id}${bare ? ' bare' : ''}`), top = h('header', 'sh-top'), P = places(ui); ui.tabs = null;
  if (!bare) {
    const nav = h('nav', 'sh-nav'); if (!touch()) nav.append(h('kbd', '', 'Q')); for (const [k, name, go] of P) { const b = h('button', k === id ? 'on' : '', name); b.type = 'button'; if (k === id) b.setAttribute('aria-current', 'page'); b.onclick = () => { if (k !== id) { g.audio?.playEvent('uiClick'); go(); } }; nav.append(b); } if (!touch()) nav.append(h('kbd', '', 'E'));
    const L = g.progress?.info, me = h('div', 'sh-me', `<b>${formatMoney(g.save.data.cash)}</b><span>Level ${L?.level ?? 1}</span>`); top.append(h('img', 'sh-mark'), nav, me); top.firstChild.src = '/icons/logo.svg'; top.firstChild.alt = 'VETTA'; const at = P.findIndex((q) => q[0] === id); if (at >= 0) ui.tabs = { at, go: (d) => P[(at + d + P.length) % P.length][2]() }; root.append(top);
    requestAnimationFrame(() => nav.querySelector('.on')?.scrollIntoView?.({ inline: 'center', block: 'nearest' }));
  }
  const main = h('main', 'sh-main'), box = h('div', `sh-box ${cls}`); if (title) main.append(h('div', 'sh-head', `<h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}`)); main.append(box); root.append(main);
  const foot = h('footer', 'sh-foot'); if (back) { const b = h('button', 'btn sh-back', touch() ? 'Back' : '<kbd>Esc</kbd>Back'); b.type = 'button'; b.onclick = () => { g.audio?.playEvent('uiBack'); back(); }; foot.append(b); }
  if (!touch()) foot.append(h('div', 'sh-keys', keys.map(([k, w]) => `<span><kbd>${k}</kbd>${w}</span>`).join(''))); root.append(foot); ui.screens.append(root); ui.current = id; return { root, box, foot, main };
}
/** Something short to be read and answered, over whatever's behind it: a race to come, how it went. */
export function card(ui, id, { eyebrow = '', title = '', cls = '' } = {}) { const root = h('div', `screen card-screen sh-${id}`), box = h('div', `card ${cls}`, `${eyebrow ? `<div class="eyebrow">${eyebrow}</div>` : ''}<h1>${title}</h1>`); root.append(box); ui.screens.append(root); ui.current = id; return { root, box }; }
export const bar = (part, cls = '') => `<div class="xpline ${cls}"><i style="width:${Math.round(Math.max(0, Math.min(1, part)) * 100)}%"></i></div>`;
