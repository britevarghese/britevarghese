// The footpaths of a tile that have a name on the map, or go over a bridge (kerala/RealPlaces.js): the lane to a temple, the way down to the river and across. A strip worn into the ground, steps where it's
// steep, footbridges with railings over the water, an arch with the name where a lane to a place of worship leaves the road. And the wayside crosses at the junctions.
import * as THREE from 'three';
import { Kit, together } from './Worship.js';
import { C } from '../kerala/Classes.js';
import { akkare } from './Akkare.js';
const hyp = (a, b) => Math.sqrt(a * a + b * b), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), G = 20;
const FAITH = [[/temple|kshe[tc]h?r|kshetr|kovil|ambalam|\bkavu\b|muthappan|devas[wv]a/i, 1], [/church|cathedral|chapel|kapp?ela|palli\b|convent/i, 2], [/mosque|masjid|juma|dargah|jaram|makham/i, 3]];
const GATE = { 1: { ml: 'ക്ഷേത്രം', board: ['#7a1f1a', '#ffd95a', '#ffd95a'], post: 0xd9c9a0, band: 0x8a2a1e }, 2: { ml: 'ദേവാലയം', board: ['#f7f4ea', '#1f3f7a', '#1f3f7a'], post: 0xf0ece2, band: 0x3a5f9a }, 3: { ml: 'ജുമാ മസ്ജിദ്', board: ['#0f5a3c', '#ffffff', '#e8d48a'], post: 0xeef0e6, band: 0x1f7a52 } };
// (what these are called in Malayalam: the map has only their English)
const ML = [[/akkare kottiyoor/i, 'അക്കരെ കൊട്ടിയൂർ'], [/ikkare kottiyoor/i, 'ഇക്കരെ കൊട്ടിയൂർ ക്ഷേത്രം']];
const STEEL = 0x8d9296, SLAB = 0x9d978a, STONE = 0x8f897c;

/** Is (e, n) within m of one of these lines, before they're anything but lines? */
export const laneNear = (lines, e, n, m) => lines.some((l) => l.p.some(([a, b], i) => { if (!i) return false; const [c, d] = l.p[i - 1]; if (Math.min(a, c) > e + m || Math.max(a, c) < e - m || Math.min(b, d) > n + m || Math.max(b, d) < n - m) return false; const u = clamp(((e - c) * (a - c) + (n - d) * (b - d)) / ((a - c) ** 2 + (b - d) ** 2 || 1), 0, 1); return hyp(c + (a - c) * u - e, d + (b - d) * u - n) < m; }));

// a footbridge the map has in pieces, one after another, is one (each was laid for itself, out to dry land at both its ends: three decks through one another)
function joined(lines) {
  const B = lines.filter((l) => l.f & 1 && l.p.length > 1).map((l) => ({ ...l, p: [...l.p] })), same = (a, b) => hyp(a[0] - b[0], a[1] - b[1]) < 0.8; if (B.length < 2) return lines;
  for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const a = B[i].p, b = B[j].p, n = a.length - 1, m = b.length - 1; let q = null; if (same(a[n], b[0])) q = [...a, ...b.slice(1)]; else if (same(a[n], b[m])) q = [...a, ...[...b].reverse().slice(1)]; else if (same(a[0], b[m])) q = [...b, ...a.slice(1)]; else if (same(a[0], b[0])) q = [...[...b].reverse(), ...a.slice(1)]; if (q) { B[i].p = q; B[i].f |= B[j].f; B[i].name ||= B[j].name; B.splice(j, 1); j = i; } }
  return [...lines.filter((l) => !(l.f & 1 && l.p.length > 1)), ...B];
}

export class TileLanes {
  constructor(tile, lines) { this.t = tile; this.all = []; this.K = new Kit(); this.fl = []; this.grid = new Map(); this.gates = []; this.lines = lines; }
  /** Where they go: before the garden walls go up. pre, hidden: the tile's houses */
  lay(pre, hidden) {
    const t = this.t; this.site = akkare(t, this, pre, hidden);
    if (this.site?.gate && t.sta) { const { e, n, yaw, y } = this.site.gate; for (const s of [1, -1]) { t.sta.signs.push([-e + Math.sin(yaw) * s * 0.09, y + 2.78, n + Math.cos(yaw) * s * 0.09, 4.4, 0.76, 1, null, ['വൈശാഖ മഹോത്സവകാലത്ത് മാത്രം പ്രവേശനം', 'ENTRY ONLY DURING THE VYSAKHA MAHOTSAVAM'], ['#f3ead2', '#7a1f1a', '#7a1f1a'], yaw + (s < 0 ? Math.PI : 0)]); t.sta.signs[t.sta.signs.length - 1].m = new THREE.Matrix4(); } }
    for (const { f, name, p } of joined(this.lines)) {
      const P = []; for (let i = 0; i < p.length; i++) { if (i) { const [a, b] = p[i - 1], [c, d] = p[i], k = Math.max(1, Math.round(hyp(c - a, d - b) / 2)); for (let j = 1; j < k; j++) P.push([a + (c - a) * j / k, b + (d - b) * j / k]); } P.push(p[i]); } if (P.length < 2) continue;
      const faith = this._faith(name, P), L = { f, name, P, faith, w: faith ? 1.35 : f & 2 ? 1.05 : 0.8 }; if (f & 1 && !this._bridge(L)) continue; this.all.push(L);
      for (const [e, n] of P) { const k = Math.floor(e / G) * 1000 + Math.floor(n / G); let c = this.grid.get(k); if (!c) this.grid.set(k, (c = [])); c.push(e, n, L.w); }
    }
    for (const L of this.all) if (L.faith && !(L.f & 1)) for (const back of [false, true]) this._gate(L, back ? [...L.P].reverse() : L.P);
    for (const [k, e10, n10] of t.poi || []) if (k === 19) this._cross(e10 / 10, n10 / 10, pre, hidden);
  }
  // whose place it leads to: by its name, or by what stands at one end of it. [1 temple | 2 church | 3 mosque, the name] or null
  _faith(name, P) {
    const of = FAITH.find(([r]) => r.test(name)); if (of) return [of[1], name.replace(/\s*(lane|road|path|way|steps|street|footpath)\s*$/i, '')]; if (name) return null;
    for (const [e, n] of [P[0], P[P.length - 1]]) for (const o of this.t.wor?.all || []) { const x = -(this.t.E0 + e), z = this.t.N0 + n; if (hyp(o.x - x, o.z - z) < Math.max(o.W, o.D) / 2 + 14) return [{ 7: 1, 6: 2, 8: 3 }[o.kind], o.name]; } return null;
  }
  /** is (e, n) on one, m round it */
  near(e, n, m = 0) { const a = Math.floor(e / G), b = Math.floor(n / G); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const c = this.grid.get((a + i) * 1000 + b + j); if (c) for (let k = 0; k < c.length; k += 3) if (Math.abs(c[k] - e) < c[k + 2] + m + 1 && Math.abs(c[k + 1] - n) < c[k + 2] + m + 1) return true; } return this.site ? this.site.keep(e, n, m) : false; }
  /** How far (e, n) is from the nearest one's edge, up to 8 m. */
  gap(e, n) { let g = this.site ? this.site.gap(e, n) : 8; const a = Math.floor(e / G), b = Math.floor(n / G); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const c = this.grid.get((a + i) * 1000 + b + j); if (c) for (let k = 0; k < c.length; k += 3) g = Math.min(g, hyp(c[k] - e, c[k + 1] - n) - c[k + 2]); } return Math.min(8, g); }
  // over water, and over nothing else: then it's built. (Those over roads and railways, and those the map has where the game has no water, aren't)
  _bridge(L) {
    const t = this.t, [a, b] = L.P[0], [c, d] = L.P[L.P.length - 1], l = hyp(c - a, d - b); if (l < 3 || l > 260 || Math.min(a, b, c, d) < 1 || Math.max(a, b, c, d) > 1999) return false; if (L.P.some(([e, q]) => Math.abs((e - a) * (d - b) - (q - b) * (c - a)) / l > 2.5)) return false; /* (it goes straight across: one with a bend in it isn't built) */ let wet = 0; const n = Math.ceil(l / 1.5); for (let i = 0; i <= n; i++) { const e = a + (c - a) * i / n, q = b + (d - b) * i / n; if (i > 1 && i < n - 1 && t.onRoad(e, q, 0, -1, 9)) return false; if (t.canalBedAt(e, q) > -1e8 || [C.water, C.sea].includes(t.classAt(e, q))) wet++; } if (!wet) return false;
    const wetAt = (e, q) => t.canalBedAt(e, q) > -1e8 || t.classAt(e, q) === C.water, dry = (e, q, ue, un) => { for (let k = 0; k < 14; k++) { if (!wetAt(e, q) && !wetAt(e + ue * 0.7, q + un * 0.7) && (k > 10 || Math.abs(this._y(e, q) - this._y(e + ue * 0.7, q + un * 0.7)) < 0.3)) break; e += ue * 0.7; q += un * 0.7; } return [e, q]; }, u = [(c - a) / l, (d - b) / l]; L.A = dry(a, b, -u[0], -u[1]); L.B = dry(c, d, u[0], u[1]); if (wetAt(...L.A) || wetAt(...L.B)) return false; /* (along the water, not over it) */ return Math.abs(this._y(...L.A) - this._y(...L.B)) < Math.max(0.5, hyp(L.A[0] - L.B[0], L.A[1] - L.B[1]) * 0.12); /* (nor one from a high road down to a path) */
  }
  _y(e, n) { const t = this.t, g = t.heightAt(e, n), r = t.onRoad(e, n, 0.3) ? t.roadSurface(e, n) : -Infinity; return r > g && r < g + 2.5 ? r : g; }   // (not a road's that goes by high above)
  _span(L) {
    const t = this.t, K = this.K, [a, b] = L.A, [c, d] = L.B, l = hyp(c - a, d - b), n = Math.max(2, Math.ceil(l / 2.4)), ue = (c - a) / l, un = (d - b) / l, w = L.faith ? 1.35 : 0.95, y0 = this._y(a, b) + 0.05, y1 = this._y(c, d) + 0.05; let up = 0.012 * l;
    for (let i = 1; i < n; i++) { const u = i / n, g = t.heightAt(a + (c - a) * u, b + (d - b) * u), wet = t.canalBedAt(a + (c - a) * u, b + (d - b) * u) > -1e8; if (!wet) up = Math.max(up, Math.min(1.6, (g + 0.12 - y0 - (y1 - y0) * u) / (4 * u * (1 - u)))); }
    const Y = (u) => y0 + (y1 - y0) * u + 4 * up * u * (1 - u), R = []; for (let i = 0; i <= n; i++) { const u = i / n; R.push([-(a + (c - a) * u), Y(u), b + (d - b) * u]); } const sx = -un * -1, sz = ue;   /* (across it: the left bank's side) */
    const off = (r, s, y) => [r[0] + sx * s, r[1] + y, r[2] + sz * s], pos = [], quad = (p, q, r, s) => pos.push(...p, ...q, ...r, ...p, ...r, ...s); for (let i = 0; i < n; i++) { const p = R[i], q = R[i + 1], T = 0.24; quad(off(p, -w, 0), off(p, w, 0), off(q, w, 0), off(q, -w, 0)); quad(off(p, w, -T), off(p, -w, -T), off(q, -w, -T), off(q, w, -T)); for (const s of [-1, 1]) { const A = [off(p, s * w, -T), off(q, s * w, -T), off(q, s * w, 0), off(p, s * w, 0)]; if (s > 0) quad(...A); else quad(A[1], A[0], A[3], A[2]); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); const N = g.attributes.normal.array; if (N[1] < 0) { for (let k = 0; k < pos.length; k += 9) for (let j = 0; j < 3; j++) { const v = pos[k + 3 + j]; pos[k + 3 + j] = pos[k + 6 + j]; pos[k + 6 + j] = v; } g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); } K.put(g, SLAB);
    const yaw = Math.atan2(-(c - a), d - b), fx = Math.sin(yaw), fz = Math.cos(yaw), hz = l / n / 2 + 0.03; for (let i = 0; i <= n; i++) for (const s of [-1, 1]) { const p = off(R[i], s * (w - 0.05), 0.52); K.box(0.06, 1.06, 0.06, p[0], p[1], p[2], STEEL, yaw); }
    for (let i = 0; i < n; i++) { for (const s of [-1, 1]) for (const h of [0.38, 0.7, 1.05]) bar(K, off(R[i], s * (w - 0.05), h), off(R[i + 1], s * (w - 0.05), h), h > 1 ? 0.035 : 0.02, STEEL);
      const mx = (R[i][0] + R[i + 1][0]) / 2, mz = (R[i][2] + R[i + 1][2]) / 2; this.fl.push({ cx: mx - t.E0, cz: mz + t.N0, hx: w, hz, fx, fz, y0: R[i][1], y1: R[i + 1][1] });
      for (const s of [-1, 1]) if (!t.onRoad(-(mx + sx * s * w), mz + sz * s * w, 1.3, -1, 9)) t.colliders.push({ cx: mx + sx * s * w - t.E0, cz: mz + sz * s * w + t.N0, hx: 0.05, hz, cos: Math.cos(yaw), sin: Math.sin(yaw), angle: yaw, h: Math.max(R[i][1], R[i + 1][1]) + 1.05, kind: 'barrier', minX: Infinity, maxX: 0, minZ: 0, maxZ: 0, _q: 0 }); }
    const m = Math.max(1, Math.round(l / 10)); for (let i = 1; i < m; i++) { const u = i / m, e = a + (c - a) * u, q = b + (d - b) * u, bed = Math.min(t.heightAt(e, q), t.canalBedAt(e, q) > -1e8 ? t.canalBedAt(e, q) : 1e9) - 0.6, top = Y(u) - 0.2; if (top - bed > 0.8) { K.box(w * 1.7, top - bed, 0.42, -e, (top + bed) / 2, q, STONE, yaw); K.box(w * 2, 0.3, 0.6, -e, top - 0.12, q, SLAB, yaw); } }
    for (const [i, s] of [[0, -1], [n, 1]]) K.box(w * 2 + 0.5, 1.3, 1.1, R[i][0] + fx * s * 0.3, R[i][1] - 0.67, R[i][2] + fz * s * 0.3, STONE, yaw);   // (its two ends, in the banks)
  }
  // the arch where a lane to a place of worship leaves the road
  _gate(L, P) {
    const t = this.t; let i = 0; if (!t.nearRoad(P[0][0], P[0][1], 13, 6)) return; while (i < P.length - 3 && t.onRoad(P[i][0], P[i][1], 2.6)) i++; if (i > 14 || i >= P.length - 3) return; const [e, n] = P[i], [e2, n2] = P[i + 2], l = hyp(e2 - e, n2 - n) || 1, w = L.w + 0.75; if (this.gates.some((q) => hyp(q.e - e, q.n - n) < 9)) return;
    const ue = (e2 - e) / l, un = (n2 - n) / l; for (const s of [-1, 1]) if (t.onRoad(e - un * w * s, n + ue * w * s, 0.6) || t.classAt(e - un * w * s, n + ue * w * s) === C.building) return;
    const Q = GATE[L.faith[0]], K = this.K, x = -e, z = n, yaw = Math.atan2(ue, -un), y = Math.max(t.heightAt(e, n), ...[-1, 1].map((s) => t.heightAt(e - un * w * s, n + ue * w * s))), rx = Math.cos(yaw), rz = -Math.sin(yaw), H = 4.1; this.gates.push({ e, n, name: L.faith[1], x: x - t.E0, z: z + t.N0, yaw, y });
    for (const s of [-1, 1]) { const px = x + rx * s * w, pz = z + rz * s * w, g = t.heightAt(-px, pz) - 0.4; K.box(0.72, y + 0.75 - g, 0.72, px, (y + 0.75 + g) / 2, pz, Q.band, yaw); K.box(0.52, H - 0.6, 0.52, px, y + 0.7 + (H - 0.6) / 2, pz, Q.post, yaw); K.box(0.68, 0.14, 0.68, px, y + H - 0.5, pz, Q.band, yaw); K.box(0.6, 0.34, 0.6, px, y + H + 1.05, pz, Q.post, yaw); K.cyl(0.02, 0.2, 0.42, px, y + H + 1.42, pz, 0xd9a33a, 8); t.colliders.push({ cx: px - t.E0, cz: pz + t.N0, hx: 0.36, hz: 0.36, cos: Math.cos(yaw), sin: Math.sin(yaw), angle: yaw, h: y + H, kind: 'building', minX: Infinity, maxX: 0, minZ: 0, maxZ: 0, _q: 0 }); }
    K.box(w * 2 + 1.5, 0.16, 0.7, x, y + H - 0.12, z, Q.band, yaw); K.box(w * 2 + 1.1, 0.96, 0.42, x, y + H + 0.42, z, Q.post, yaw); K.box(w * 2 + 1.5, 0.14, 0.72, x, y + H + 0.95, z, Q.band, yaw); for (const [a, h] of [[0.62, 1.16], [0.4, 1.46], [0.2, 1.74]]) K.box((w * 2 + 1.1) * a, 0.3, 0.4, x, y + H + h, z, a === 0.4 ? Q.band : Q.post, yaw);
    if (L.faith[0] === 2) { K.box(0.09, 0.9, 0.08, x, y + H + 2.3, z, 0xffffff, yaw); K.box(0.52, 0.09, 0.08, x, y + H + 2.45, z, 0xffffff, yaw); } else K.cyl(0.02, 0.17, 0.5, x, y + H + 2.12, z, 0xd9a33a, 8);
    const ml = ML.find(([r]) => r.test(L.faith[1]))?.[1] || (/[\u0d00-\u0d7f]/.test(L.faith[1]) ? L.faith[1] : Q.ml), en = /[\u0d00-\u0d7f]/.test(L.faith[1]) ? '' : L.faith[1]; for (const s of [-1, 1]) if (t.sta) { t.sta.signs.push([x + Math.sin(yaw) * s * 0.225, y + H + 0.42, z + Math.cos(yaw) * s * 0.225, w * 2 + 0.9, 0.84, 1, null, [ml, en.toUpperCase()], Q.board, yaw + (s < 0 ? Math.PI : 0)]); t.sta.signs[t.sta.signs.length - 1].m = new THREE.Matrix4(); }
  }
  // a wayside cross at a junction: steps, a whitewashed shrine with its glazed niche and a lamp in it, the cross on top
  _cross(e0, n0, pre, hidden) {
    const t = this.t; let at = null; for (let r = 0; r < 13 && !at; r += 1.2) for (let k = 0; k < (r ? 12 : 1) && !at; k++) { const e = e0 + Math.cos(k * Math.PI / 6) * r, n = n0 + Math.sin(k * Math.PI / 6) * r; if ([[0, 0], [1.3, 0], [-1.3, 0], [0, 1.3], [0, -1.3]].every(([a, b]) => e + a > 2 && n + b > 2 && e + a < 1998 && n + b < 1998 && !t.onRoad(e + a, n + b, 0.5, -1, 9) && t.classAt(e + a, n + b) !== C.building && !this.near(e + a, n + b, 0.2)) && !t.sta?.at(-(t.E0 + e), t.N0 + n, 1)) at = [e, n]; } if (!at) return;
    const [e, n] = at; let yaw = 0, bd = 1e9; for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8; for (let d = 1.5; d < 16; d += 1) if (t.onRoad(e + Math.cos(a) * d, n + Math.sin(a) * d, 0)) { if (d < bd) { bd = d; yaw = Math.atan2(-Math.cos(a), Math.sin(a)); } break; } }
    const K = this.K, x = -e, z = n, y = Math.max(t.heightAt(e - 1, n), t.heightAt(e + 1, n), t.heightAt(e, n - 1), t.heightAt(e, n + 1)), W = 0xf1eee6, B = 0x3a6fae, fx = Math.sin(yaw), fz = Math.cos(yaw), at2 = (o) => [x + fx * o, z + fz * o]; K.box(2.4, 0.9, 2.4, x, y - 0.27, z, 0xb7b0a2, yaw); K.box(1.9, 0.18, 1.9, x, y + 0.27, z, 0xc9c3b6, yaw); K.box(1.15, 0.85, 1.0, x, y + 0.78, z, W, yaw); K.box(1.28, 0.1, 1.12, x, y + 1.24, z, B, yaw);
    for (const s of [-1, 1]) K.box(0.14, 1.25, 0.9, x + Math.cos(yaw) * s * 0.5, y + 1.9, z - Math.sin(yaw) * s * 0.5, W, yaw); K.box(1.0, 1.25, 0.12, ...[at2(-0.4)].flatMap(([a, b]) => [a, y + 1.9, b]), 0x9cc0dc, yaw); K.box(0.86, 1.2, 0.02, ...[at2(0.42)].flatMap(([a, b]) => [a, y + 1.9, b]), 0x8fb2c4, yaw); K.box(0.07, 0.72, 0.06, ...[at2(-0.2)].flatMap(([a, b]) => [a, y + 1.82, b]), 0x5a3a22, yaw); K.box(0.42, 0.07, 0.06, ...[at2(-0.2)].flatMap(([a, b]) => [a, y + 1.98, b]), 0x5a3a22, yaw);
    K.box(1.4, 0.12, 1.2, x, y + 2.58, z, B, yaw); K.box(1.0, 0.22, 0.85, x, y + 2.75, z, W, yaw); K.box(0.6, 0.24, 0.5, x, y + 2.97, z, W, yaw); K.box(0.13, 1.25, 0.12, x, y + 3.7, z, 0xffffff, yaw); K.box(0.74, 0.13, 0.12, x, y + 3.92, z, 0xffffff, yaw); this.crosses = (this.crosses || 0) + 1;
    t.colliders.push({ cx: x - t.E0, cz: z + t.N0, hx: 0.95, hz: 0.95, cos: Math.cos(yaw), sin: Math.sin(yaw), angle: yaw, h: y + 3, kind: 'building', minX: Infinity, maxX: 0, minZ: 0, maxZ: 0, _q: 0 });
  }
  /** The meshes: the strips, and all that's built. M: { paint, yard } */
  build(M, shadows) {
    const t = this.t, out = [], P = [], U = [], E = [], I = [];
    for (const L of this.all) {
      if (L.f & 1) { this._span(L); continue; } let was = -1, py = 0, now = 0;
      L.P.forEach(([e, n], i) => {
        const [e0, n0] = L.P[Math.max(0, i - 1)], [e1, n1] = L.P[Math.min(L.P.length - 1, i + 1)], l = hyp(e1 - e0, n1 - n0) || 1, ae = -(n1 - n0) / l, an = (e1 - e0) / l; if (e < 0.5 || n < 0.5 || e > 1999.5 || n > 1999.5 || t.onRoad(e, n, -0.4) || t.classAt(e, n) === C.building || t.canalBedAt(e, n) > -1e8 || t.classAt(e, n) === C.water || t.wor?.within(-(t.E0 + e), t.N0 + n, 0.2) || this.site?.pool(e, n)) { was = -1; return; }
        const y = this._y(e, n), flight = !!(L.f & 2); if (!flight) {
        const b = P.length / 3; for (const s of [-1, 0, 1]) { const a = e + ae * L.w * s, q = n + an * L.w * s; P.push(-a, this._y(clamp(a, 0, 2000), clamp(q, 0, 2000)) + 0.045 + (s ? 0 : 0.02), q); U.push(a / 6 % 512, q / 6 % 512); E.push(s ? 0.3 : 1); } if (was >= 0) for (const s of [0, 1]) { const a = was + s, c = b + s; I.push(a, a + 1, c, a + 1, c + 1, c); }
        now = b; } if (was >= 0) { const rise = Math.abs(y - py), k = flight ? Math.max(Math.round(rise / 0.16), Math.round(hyp(e - L.P[i - 1][0], n - L.P[i - 1][1]) / 1.1)) : Math.round(rise / 0.17), d = hyp(e - L.P[i - 1][0], n - L.P[i - 1][1]); if (k > 0 && (flight || rise / d > 0.26)) { const [pe, pn] = L.P[i - 1], yaw = Math.atan2(-(e - pe), n - pn); for (let j = 0; j < k; j++) { const u = (j + 0.5) / k, hi = (y > py ? j + 1 : k - j) / k * rise + Math.min(y, py); this.K.box(L.w * 2 + 0.1, 0.5, d / k + 0.02, -(pe + (e - pe) * u), hi - 0.18, pn + (n - pn) * u, (i + j) & 1 ? 0x918a7c : 0x867f72, yaw); } } } was = now; py = y;
      });
    }
    if (I.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aEdge', new THREE.Float32BufferAttribute(E, 1)); g.setIndex(I); g.computeVertexNormals(); if (g.attributes.normal.array[1] < 0) { for (let k = 0; k < I.length; k += 3) { const q = I[k]; I[k] = I[k + 1]; I[k + 1] = q; } g.setIndex(I); g.computeVertexNormals(); } const o = new THREE.Mesh(g, M.yard || M.paint); o.name = 'lanes'; o.receiveShadow = true; out.push(o); }
    this.site?.build(this.K, out, M); if (this.K.L.length) { const o = new THREE.Mesh(together(this.K.L), M.paint); o.name = 'lanesBuilt'; o.castShadow = !!shadows; o.receiveShadow = true; out.push(o); } this.K = null; return out;
  }
  floorAt(x, z, y) { let h = -Infinity; for (const f of this.fl) { const dx = x - f.cx, dz = z - f.cz, a = dx * f.fx + dz * f.fz; if (Math.abs(a) > f.hz || Math.abs(dx * f.fz - dz * f.fx) > f.hx) continue; const q = f.y0 + (f.y1 - f.y0) * (a + f.hz) / (2 * f.hz); if ((y === undefined || y > q - 0.7) && q > h) h = q; } return h; }
}
const _u = new THREE.Vector3(0, 1, 0);
export function bar(K, a, b, r, hex, n = 5) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), l = A.distanceTo(B), g = new THREE.CylinderGeometry(r, r, l, n, 1, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(_u, B.clone().sub(A).normalize())); const m = A.lerp(B, 0.5); return K.put(g.translate(m.x, m.y, m.z), hex); }
