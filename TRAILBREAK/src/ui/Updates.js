// The installed game's own updates, where the player sees them: on the home page (the version by the credits, a card while one
// downloads or waits) and in the Esc menu. The Windows app does the work (desktop/updates.js) and says how it stands through
// desktop/preload.js; in a browser there is none of this, the page is always the newest.

const MB = (n) => `${Math.round(n / 1048576)} MB`;
const left = (s) => (s < 60 ? 'less than a minute left' : s < 3600 ? `${Math.round(s / 60)} min left` : `${(s / 3600).toFixed(1)} hours left`);

/** What to say of an update's state: { line (short, always there), title, text, bar (0..1 or null), act (the button's text or null), do }. */
export function updateWords(u) {
  const v = `TRAILBREAK ${u.version}`;
  switch (u.status) {
    case 'checking': return { line: `${v}, looking for a newer one…` };
    case 'newest': return { line: `${v}, the newest`, act: 'Check for updates', do: 'check' };
    case 'downloading': {
      const p = Math.floor(u.percent), rest = u.speed > 0 && u.total > u.done ? `, ${left((u.total - u.done) / u.speed)}` : '';
      return {
        line: `${v}. ${u.next} is downloading: ${p}%`, title: `Update ${u.next} is downloading`, bar: u.percent / 100,
        text: `${u.total ? `${p}%, ${MB(u.done)} of ${MB(u.total)}${rest}. ` : ''}Play on, or close the game: it finishes by itself.`,
      };
    }
    case 'ready': return {
      line: `${v}. ${u.next} has downloaded`, title: `TRAILBREAK ${u.next} has downloaded`, act: 'Restart and update', do: 'install', good: true,
      text: u.admin ? 'This copy was installed for everyone on this PC, so Windows asks for an administrator: answer Yes, or it stays the old one.' : 'Updating takes about a minute and keeps your career. It also installs when you close the game.',
    };
    case 'installing': return { line: `${v}, updating to ${u.next}…` };
    case 'failed': return { line: `${v}. The update did not come through`, title: 'The update did not come through', text: `The reason: ${u.why}. It tries again by itself in a few minutes.`, act: 'Try now', do: 'check', bad: true };
    case 'idle': return { line: v, act: 'Check for updates', do: 'check' };
    default: return { line: v };
  }
}

/**
 * Show the app's updates in every element of these: `cards` (title, text, bar, button; only while there is something to say)
 * and `lines` (the version, and the check button). `app` is window.trailbreakDesktop; `ready(version)` is called once when
 * one is there to install.
 */
export function showUpdates(app, { cards = [], lines = [], ready = () => {} }) {
  if (!app?.updates) return null;
  const go = (what) => { if (what === 'install') app.installUpdate(); else if (what === 'check') app.checkUpdates(); };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const made = cards.map((box) => {
    const title = el('b'), text = el('p'), bar = el('i'), track = el('div', 'up-bar'), button = el('button', 'small');
    track.append(bar); box.replaceChildren(title, text, track, button); box.setAttribute('role', 'status');
    return { box, title, text, bar, track, button };
  }), rows = lines.map((box) => { const text = el('span'), button = el('button', 'link'); box.replaceChildren(text, button); return { box, text, button }; });
  let told = null;
  const paint = (u) => {
    const w = updateWords(u);
    for (const c of made) {
      c.box.classList.toggle('hidden', !w.title); c.box.classList.toggle('good', !!w.good); c.box.classList.toggle('bad', !!w.bad);
      if (!w.title) continue;
      c.title.textContent = w.title; c.text.textContent = w.text;
      c.track.classList.toggle('hidden', w.bar == null); c.bar.style.width = `${((w.bar || 0) * 100).toFixed(1)}%`;
      c.button.classList.toggle('hidden', !w.act); c.button.classList.toggle('primary', !!w.good); c.button.textContent = w.act || ''; c.button.onclick = () => go(w.do);
    }
    for (const r of rows) { r.box.classList.remove('hidden'); r.text.textContent = w.line; r.button.classList.toggle('hidden', !w.act); r.button.textContent = w.act || ''; r.button.onclick = () => go(w.do); }
    if (u.status === 'ready' && told !== u.next) { told = u.next; ready(u.next); }
  };
  app.onUpdates(paint);
  paint(app.updates());
  return paint;
}
