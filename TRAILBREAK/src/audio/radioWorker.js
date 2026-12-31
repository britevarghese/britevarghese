// Makes the radio's instruments (audio/instruments.js) away from the page: a second's work that would hold a picture up. In: { band: which, rate, room: a rate }; out, one at a time: { band, name, notes: [{ n, d }] }, then { band, done }.
import { BANDS, make, answer } from './instruments.js';
self.onmessage = ({ data }) => {
  if (data.room) { const L = answer(data.room); self.postMessage({ room: L }, L.map((d) => d.buffer)); }
  for (const name of Object.keys(BANDS[data.band] || {})) { const notes = make(name, data.rate); self.postMessage({ band: data.band, name, notes }, notes.map((q) => q.d.buffer)); } self.postMessage({ band: data.band, done: true });
};
