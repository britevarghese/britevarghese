// The installed game's updates (desktop/update.js does the work): a line in Settings that looks for a newer version, fetches it with a bar to watch, and puts it in; and a word
// in the main menu when there is one. In a browser there's nothing to update: a reload is the newest.
const D = () => window.vettaDesktop?.update, mb = (n) => `${Math.round(n / 1e6)} MB`, el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const WHY = { offline: 'No answer: are you connected to the internet?', busy: 'Asked too often: try again in an hour.', server: 'The download page has a problem: try again later.', space: 'Not enough room on this disk.', wrong: 'The download was damaged, and has been thrown away: try again.', run: 'Windows would not start the installer.' };
let state = { at: 'idle' }; const hear = new Set(); let bound = false;
const bind = () => { if (bound || !D()) return; bound = true; D().on((s) => { state = s; for (const f of [...hear]) f(s); }); };
export const hasUpdates = () => !!D();
export const updateState = () => state;
export function onUpdate(f) { bind(); hear.add(f); return () => hear.delete(f); }

/** The line itself. before: called just before the game closes (to save). */
export function updatesRow(before) {
  bind(); const row = el('div', 'row upd'), txt = el('div', 'upd-txt'), title = el('div', 'label', 'Updates'), desc = el('div', 'desc'), bar = el('div', 'upd-bar'), fill = el('i'), notes = el('ul', 'upd-notes'), btn = el('button', 'btn upd-btn'), side = el('button', 'btn upd-side', 'CANCEL'); bar.append(fill); txt.append(title, desc, bar, notes); const btns = el('div', 'upd-btns'); btns.append(side, btn); row.append(txt, btns); let act = null;
  btn.onclick = () => act?.(); side.onclick = () => D().cancel();
  const draw = (s) => {
    const at = s.at, v = s.version, have = window.vettaDesktop.version; bar.hidden = at !== 'fetching'; side.hidden = at !== 'fetching'; notes.hidden = !(s.notes?.length && ['found', 'ready', 'fetching'].includes(at)); btn.hidden = at === 'fetching' || at === 'installing'; btn.disabled = at === 'checking'; notes.replaceChildren(...(s.notes || []).map((n) => el('li', '', n)));
    const again = () => D().check(), get = () => D().get(), put = () => { before?.(); D().install(); };
    const [d, b, a] = { idle: [`You have version ${have}.`, 'CHECK FOR UPDATES', again], checking: ['Looking for a newer version…', 'CHECKING…', null], newest: [`Version ${have} is the newest.`, 'CHECK AGAIN', again], found: [`Version ${v} is out (you have ${have}). ${mb(s.size || 0)} to download; your progress is kept.`, 'DOWNLOAD', get],
      fetching: [`Downloading version ${v}: ${Math.round((s.done || 0) * 100)} % of ${mb(s.size || 0)}. You can go on playing.`, '', null], ready: [`Version ${v} is ready. The game closes, installs it and starts again by itself.`, 'INSTALL AND RESTART', put], installing: ['Closing to install it…', '', null], failed: [WHY[s.why] || 'That did not work.', s.version ? 'TRY AGAIN' : 'CHECK AGAIN', s.version && s.why !== 'server' ? get : again] }[at] || ['', '', null];
    desc.textContent = d; btn.textContent = b; act = a; fill.style.width = `${(s.done || 0) * 100}%`;
  };
  draw(state); const off = onUpdate((s) => { if (!row.isConnected && row.dataset.on) { off(); return; } row.dataset.on = row.isConnected ? '1' : ''; draw(s); }); return row;
}

/** Once, some seconds after the start, if it's allowed (Settings > Game): quietly. */
export async function lookForUpdate(allowed) { if (!D() || !allowed || state.at !== 'idle') return; const k = 'nightshift.updateLooked'; if (Date.now() - (+localStorage.getItem(k) || 0) < 3 * 3600e3) return; localStorage.setItem(k, String(Date.now())); bind(); try { const s = await D().check(); if (s?.at === 'failed') { state = { at: 'idle' }; for (const f of [...hear]) f(state); } } catch { /* none, then */ } }
