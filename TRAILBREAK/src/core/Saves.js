// The Windows app's saves, kept in a file as well (desktop/main.js saves.json, beside the app's own settings). The page's storage belongs to
// its address, port and all: with the usual port taken by something else (a second Windows user's game still open) the game came up on the
// next one, with no money, no cars and no maps, and what was won there was gone the next day. So what is saved is written to the
// file too, and whichever is the newer, the page's or the file's, is what the game starts with.
const MARK = 'trailbreak.savedAt', OURS = /^trailbreak\.(?!savedAt$)/;

const all = (storage) => { const out = {}; for (let i = 0; i < storage.length; i++) { const k = storage.key(i); if (OURS.test(k)) out[k] = storage.getItem(k); } return out; };

/** Take up the file's saves if they are the newer, and keep it up to date from here on. desk: the app's bridge (preload.js); null in a browser. */
export function keepSaves(desk, storage, { every = (fn) => setInterval(fn, 10000), now = Date.now } = {}) {
  if (!desk?.saves || !desk.keepSaves || !storage) return null;
  let last = '';
  const keep = () => {
    try {
      const data = all(storage), text = JSON.stringify(data);
      if (text === last || text === '{}') return false;
      const at = now(); storage.setItem(MARK, String(at)); desk.keepSaves({ at, data }); last = text; return true;
    } catch (e) { console.warn('saves', e); return false; }
  };
  try {
    const file = desk.saves(), here = Number(storage.getItem(MARK)) || 0;
    if (file?.at > here && file.data) {
      for (const [k, v] of Object.entries(file.data)) if (OURS.test(k) && typeof v === 'string') storage.setItem(k, v);
      storage.setItem(MARK, String(file.at)); last = JSON.stringify(all(storage));
    } else if (file?.at === here && here) last = JSON.stringify(all(storage)) === JSON.stringify(file.data) ? JSON.stringify(all(storage)) : '';
  } catch (e) { console.warn('saves', e); }
  keep(); every(keep);
  return keep;
}
