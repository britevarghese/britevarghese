// Bridges that end at a tile's edge. Each map tile is built by itself, so a bridge cut by the edge is held up there by
// both tiles at a height both work out alike - but where the bridge ends right at the edge, or a few metres past it, the
// tile on the other side has a plain road there, and the two halves stood up to 5 m apart. Only here are both sides
// known: such a road gets the flag 32 (on both sides), and the game brings it down to the ground at the edge.
// Run after build_tiles.py; run again it changes nothing. (One byte a road: the files keep their length)
//   node tools/kerala/edge_bridges.mjs [--dry]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../public/assets/world/kerala/t');
const dry = process.argv.includes('--dry'), T = 2000, FLAG = 32;

// a tile's roads, each with where its flags lie in the file
function roads(u8) {
  let o = 4;
  const uv = () => { let v = 0, sh = 0, b; do { b = u8[o++]; v += (b & 0x7f) * 2 ** sh; sh += 7; } while (b & 0x80); return v; };
  const sv = () => { const v = uv(); return v % 2 ? -(v + 1) / 2 : v / 2; };
  if (u8.subarray(0, 4).toString('latin1') !== 'KLT1') throw new Error('not a KLT1 tile');
  const tx = sv(), tz = sv(); sv(); o += 33 * 33 * 2;
  for (let i = uv(); i > 0; i--) { const L = uv(); o += L; }
  const out = [];
  for (let i = uv(); i > 0; i--) {
    const cls = sv(), lanes = sv(), at = o, flags = sv(), size = o - at; sv(); sv(); sv(); sv();
    const P = []; let e = 0, n = 0;
    for (let c = uv(), k = 0; k < c; k++) { e += sv() * 0.2; n += sv() * 0.2; P.push([e, n]); }
    out.push({ cls, lanes, flags, at, size, P });
  }
  return { tx, tz, roads: out };
}

const tiles = new Map();
for (const f of fs.readdirSync(DIR)) {
  if (!f.endsWith('.bin')) continue;
  const u8 = fs.readFileSync(path.join(DIR, f)), t = roads(u8);
  t.f = f; t.u8 = u8; t.was = t.roads.map((r) => r.flags); for (const r of t.roads) r.flags &= ~FLAG;
  tiles.set(`${t.tx},${t.tz}`, t);
}
const edge = ([e, n]) => Math.min(e, n, T - e, T - n) < 0.31, drawn = (r) => !(r.flags & 4) && r.cls <= 8 && r.P.length > 1;
const ends = (t) => (t.ends ||= t.roads.flatMap((r) => (drawn(r) ? [0, r.P.length - 1].map((i) => ({ r, i, p: r.P[i] })).filter((q) => edge(q.p)) : [])));
// the road going on from an end on the other side of the edge
const side = ([e, n]) => [e < 0.31 ? -1 : e > T - 0.31 ? 1 : 0, n < 0.31 ? -1 : n > T - 0.31 ? 1 : 0];
const beyond = (t, p) => { const [dx, dz] = side(p); return tiles.get(`${t.tx + dx},${t.tz + dz}`); };
const mate = (t, q) => {
  const [e, n] = q.p, [dx, dz] = side(q.p), o = beyond(t, q.p); if (!o) return null;
  let best = null, bd = 1.2;
  for (const m of ends(o)) { const d = Math.hypot(m.p[0] + dx * T - e, m.p[1] + dz * T - n) + (m.r.cls === q.r.cls ? 0 : 0.5); if (d < bd) { bd = d; best = m; } }
  return best;
};
// how far along the roads from the bridge's edge end to an end at the edge that is no bridge (60 m at most)
const LIM = 60, len = (P) => { let l = 0; for (let i = 1; i < P.length; i++) l += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return l; };
const backAtEdge = (t, q) => {
  const l0 = len(q.r.P), far = q.r.P[q.i ? 0 : q.r.P.length - 1]; if (l0 > LIM) return false;
  if (edge(far)) return !(q.r.flags & 2);
  const todo = [[far, l0]], seen = new Set([q.r]);
  while (todo.length) {
    const [p, d] = todo.shift();
    for (const r of t.roads) {
      if (seen.has(r) || !drawn(r)) continue;
      for (const [i, j] of [[0, r.P.length - 1], [r.P.length - 1, 0]]) {
        if (Math.hypot(r.P[i][0] - p[0], r.P[i][1] - p[1]) > 0.7) continue;
        seen.add(r); const l = d + len(r.P); if (l > LIM) break;
        if (edge(r.P[j])) { if (!(r.flags & 2)) return true; } else todo.push([r.P[j], l]);
        break;
      }
    }
  }
  return false;
};

let one = 0, back = 0, files = 0, set = 0;
const mark = new Map();   // tile -> its roads to flag
const flag = (t, r) => { if (!mark.has(t)) mark.set(t, new Set()); mark.get(t).add(r); };
for (const t of tiles.values()) for (const q of ends(t)) {
  if (!(q.r.flags & 2)) continue;
  const m = mate(t, q); if (!m) continue;
  const o = beyond(t, q.p);
  if (!(m.r.flags & 2)) { one++; flag(t, q.r); } else if (backAtEdge(t, q)) { back++; flag(t, q.r); flag(o, m.r); }
}
// (the flag is the whole road's: one that runs on over another edge as a bridge comes down there too, so its other half
// is flagged as well. Left out, a highway's halves stood 6.5 m apart there)
let on = 0;
for (const todo = [...mark].flatMap(([t, R]) => [...R].map((r) => [t, r])); todo.length;) {
  const [t, r] = todo.pop();
  for (const q of ends(t)) {
    if (q.r !== r) continue;
    const m = mate(t, q), o = m && beyond(t, q.p); if (!m || !(m.r.flags & 2) || mark.get(o)?.has(m.r)) continue;
    on++; flag(o, m.r); todo.push([o, m.r]); if (dry) console.log(`  on over the edge: ${t.tx},${t.tz} -> ${o.tx},${o.tz} at ${q.p.map((v) => v.toFixed(1))}`);
  }
}
for (const t of tiles.values()) {
  let ch = false;
  t.roads.forEach((r, i) => {
    const v = r.flags | (mark.get(t)?.has(r) ? FLAG : 0); if (v & FLAG) set++;
    if (v === t.was[i]) return;
    if (r.size !== 1 || v > 63) throw new Error(`${t.f}: flags ${v} don't fit in place`);
    t.u8[r.at] = v * 2; ch = true;
  });
  if (ch) { files++; if (!dry) fs.writeFileSync(path.join(DIR, t.f), t.u8); }
}
console.log(`${tiles.size} tiles · bridges that end at the edge ${one}, just past it ${back} · running on over another edge ${on} · roads flagged ${set} · files ${dry ? 'to change' : 'changed'} ${files}`);
