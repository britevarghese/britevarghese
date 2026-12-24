// Your progress as a file: to take it from a browser into the installed game, or to another computer, or to keep it safe.
// In it: the game as it stands and the three slots (not the settings: another machine wants its own). What's opened is
// checked first, and what it takes the place of is kept, to go back to.
import { Storage } from './Storage.js';

const KEYS = ['save', 'slot0', 'slot1', 'slot2'], KEPT = 'before', MAX = 8e6;
const num = (x, a, b) => (Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : a);
// words out of a file go on the screen: nothing in them that a page could take for more than words
const plain = (x, deep = 0) => { if (deep > 40) return null; if (typeof x === 'string') return x.replace(/[<>&"`]/g, '').slice(0, 4000); if (Array.isArray(x)) return x.map((y) => plain(y, deep + 1)); if (x && typeof x === 'object') { const o = {}; for (const [k, y] of Object.entries(x)) if (!['__proto__', 'constructor', 'prototype'].includes(k)) o[plain(k)] = plain(y, deep + 1); return o; } return typeof x === 'number' && !Number.isFinite(x) ? 0 : x; };

// what's in it, in a few words
export const sum = (d) => ({ cash: num(d?.save?.cash, 0, 1e12), missions: Object.values(d?.save?.story?.done || {}).filter(Boolean).length, slots: KEYS.slice(1).filter((k) => d?.[k]).length, t: d?.t || 0 });
export function pack() { const d = {}; for (const k of KEYS) { const v = Storage.load(k, null); if (v) d[k] = v; } return JSON.stringify({ game: 'vetta', v: 1, t: Date.now(), ...d }); }
// a file's words -> { d } or { why } it can't be used
export function open(text) {
  if (typeof text !== 'string' || text.length > MAX) return { why: 'That file is too big to be a VETTA save.' }; let d; try { d = JSON.parse(text); } catch { return { why: 'That file can\'t be read: it isn\'t a VETTA save, or it\'s damaged.' }; }
  if (d?.game !== 'vetta' || !d.save || typeof d.save !== 'object' || typeof d.save.cash !== 'number' || typeof d.save.currentCar !== 'string' || !d.save.cars || typeof d.save.cars !== 'object') return { why: 'That isn\'t a VETTA save.' }; if (d.v > 1) return { why: 'That save is from a newer VETTA: get the newest version first.' };
  const o = { t: num(d.t, 0, 1e14) }; for (const k of KEYS) if (d[k] && typeof d[k] === 'object') { const x = plain(d[k]); if (k !== 'save' && !(x.data && typeof x.data === 'object' && Number.isFinite(x.pos?.x) && Number.isFinite(x.pos?.z))) continue; o[k] = x; } o.save.cash = Math.round(num(o.save.cash, 0, 1e12)); return { d: o };
}
// it takes the place of what's here (kept under another name); the page is loaded again after. false: there's no room for it
export function put(d) {
  const old = { t: Date.now() }; for (const k of KEYS) { const v = Storage.load(k, null); if (v) old[k] = v; } const was = Storage.load(KEPT, null); if (!Storage.save(KEPT, old)) return false;
  for (const k of KEYS) { if (!d[k]) Storage.remove(k); else if (!Storage.save(k, d[k])) { for (const q of KEYS) if (old[q]) Storage.save(q, old[q]); else Storage.remove(q); if (was) Storage.save(KEPT, was); return false; } } return true;
}
export const before = () => { const d = Storage.load(KEPT, null); return d?.save ? d : null; };
