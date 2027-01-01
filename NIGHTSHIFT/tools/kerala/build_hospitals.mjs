// The map's hospitals, all of them in one small list, for the ambulance to know where to take somebody (world/Rescue.js): gathered from the map tiles that come with the game.
//   node tools/kerala/build_hospitals.mjs
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, '../..'), D = path.join(ROOT, 'public/assets/world/kerala');
// (the two functions needed, out of the game's own files: as modules they'd want a browser)
const from = (f, a, b) => { const s = fs.readFileSync(path.join(ROOT, f), 'utf8'), i = s.indexOf(a); return s.slice(i, s.indexOf(b, i)).replace(/export /g, ''); };
const GRID = JSON.parse(fs.readFileSync(path.join(D, 'index.json'))).grid, TILE = 2000;
const decode = new Function('GRID', `${from('src/kerala/KeralaTile.js', 'export function decodeBinary', 'function b64ToInt16')}; return decodeBinary;`)(GRID);
const proper = new Function(`${from('src/kerala/Places.js', 'export const proper', 'export const PLACE')}; return proper;`)();
const out = []; for (const f of fs.readdirSync(path.join(D, 't'))) {
  const b = fs.readFileSync(path.join(D, 't', f)), t = decode(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  for (const [k, e, n, nm] of t.p) if (k === 6) out.push([-(t.k[0] * TILE + e / 10), t.k[1] * TILE + n / 10, proper(nm >= 0 ? t.n[nm] : '') || '']);
}
// (one hospital is often several points on the map: one of each name within 300 m is enough)
const L = []; for (const q of out.sort((a, b) => (b[2] ? 1 : 0) - (a[2] ? 1 : 0))) if (!L.some((o) => Math.hypot(o[0] - q[0], o[1] - q[1]) < (q[2] && o[2] !== q[2] ? 25 : 300))) L.push(q);
L.sort((a, b) => a[0] - b[0]); fs.writeFileSync(path.join(D, 'hospitals.json'), `[${L.map((q) => JSON.stringify([+q[0].toFixed(1), +q[1].toFixed(1), q[2]])).join(',')}]`); console.log(out.length, 'on the map', L.length, 'kept', L.filter((q) => !q[2]).length, 'without a name');
