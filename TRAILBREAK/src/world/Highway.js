// What stands along a fast road (a map's `highway`: world/maps/meridian.js), worked out from its roads and the ground they are laid on:
// the decks of its long bridges, the crash barriers where the ground falls away or a bend throws a car outward, the tunnels and the
// avalanche galleries, the lamps, the gantries and the boards. Pure: the generator's worker makes it with the map, the physics runs
// into it (World.wallsNear, viaductTop) and render/HighwayView.js draws it.
//
//   viaducts  [{ name, half, pts: [[x, z, y]...], ... }]        a road's deck in the air
//   walls     [x0, z0, x1, z1, y0, y1, h, kind] a piece        what a car slides along: y0, y1 the foot at its ends, h how high
//   rails     [{ kind: 'beam' | 'parapet', side, pts: [[x, y, z]...] }]
//   tubes     [{ kind: 'tunnel' | 'gallery', open: side, half, pts: [[x, y, z, tx, tz]...] }]
//   lamps     [x, y, z, yaw]   signs [{ kind, x, y, z, yaw, ... }]
const hyp = Math.hypot, clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

/** A line of points every `step` m: [{ x, z, s, tx, tz, k }] (tx, tz: the way it runs; k: how it bends, 1/m, + to the left). */
export function stations(points, step = 4) {
  const cum = [0]; for (let i = 1; i < points.length; i++) cum.push(cum[i - 1] + hyp(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const L = cum.at(-1), n = Math.max(2, Math.round(L / step)), out = []; let j = 1;
  for (let i = 0; i <= n; i++) {
    const s = L * i / n; while (j < points.length - 1 && cum[j] < s) j++;
    const t = clamp((s - cum[j - 1]) / (cum[j] - cum[j - 1] || 1), 0, 1), a = points[j - 1], b = points[j];
    out.push({ x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, s, tx: 0, tz: 0, k: 0 });
  }
  const m = Math.max(1, Math.round(6 / step));
  for (let i = 0; i <= n; i++) { const a = out[Math.max(0, i - m)], b = out[Math.min(n, i + m)], l = hyp(b.x - a.x, b.z - a.z) || 1; out[i].tx = (b.x - a.x) / l; out[i].tz = (b.z - a.z) / l; }
  const w = Math.max(1, Math.round(16 / step));
  for (let i = 0; i <= n; i++) { const a = out[Math.max(0, i - w)], b = out[Math.min(n, i + w)]; let d = Math.atan2(b.tx, b.tz) - Math.atan2(a.tx, a.tz); d -= 2 * Math.PI * Math.round(d / (2 * Math.PI)); out[i].k = d / Math.max(1, b.s - a.s); }
  return out;
}
/** A point o m to the side of a station (+: the left, as it runs: +x where it runs +z). */
export const aside = (p, o) => [p.x + p.tz * o, p.z - p.tx * o];

// ---------------------------------------------------------------- the decks
const CELL = 48;
/** A road carried in the air from one end of `points` to the other: its deck at the ground's height at both, `rise` m over the line between them in the middle, level where it meets the land. */
export function viaductOf(name, points, half, rise, ground) {
  const P = stations(points, 6), L = P.at(-1).s, y0 = ground(P[0].x, P[0].z), y1 = ground(P.at(-1).x, P.at(-1).z), over = 9;
  const pts = P.map((p) => { const t = p.s / L; return [p.x, p.z, y0 + (y1 - y0) * t * t * (3 - 2 * t) + rise * Math.sin(Math.PI * t) ** 2]; });
  // (its ends lie on the land a car's length: no gap to fall in)
  const a = P[0], b = P.at(-1); pts.unshift([a.x - a.tx * over, a.z - a.tz * over, y0]); pts.push([b.x + b.tx * over, b.z + b.tz * over, y1]);
  return indexed({ name, half, pts });
}
/** With what finding a place on it takes (not kept in the map's file). */
export function indexed(V) {
  const cells = new Map(); let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const [x, z] of V.pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const H = V.half + 0.01;
  for (let i = 0; i < V.pts.length - 1; i++) {
    const [ax, az] = V.pts[i], [bx, bz] = V.pts[i + 1];
    for (let c = Math.floor((Math.min(ax, bx) - H) / CELL); c <= Math.floor((Math.max(ax, bx) + H) / CELL); c++) for (let k = Math.floor((Math.min(az, bz) - H) / CELL); k <= Math.floor((Math.max(az, bz) + H) / CELL); k++) {
      const key = c * 65536 + k; if (!cells.has(key)) cells.set(key, []); cells.get(key).push(i);
    }
  }
  Object.defineProperty(V, 'at', { value: { cells, x0: x0 - H, x1: x1 + H, z0: z0 - H, z1: z1 + H }, enumerable: false }); return V;
}
/** The top of whichever deck is at (x, z), or -Infinity. */
export function viaductTop(list, x, z) {
  let top = -Infinity;
  for (const V of list) {
    const A = V.at; if (x < A.x0 || x > A.x1 || z < A.z0 || z > A.z1) continue;
    const c = A.cells.get(Math.floor(x / CELL) * 65536 + Math.floor(z / CELL)); if (!c) continue;
    let bd = V.half * V.half, y = -Infinity;
    for (const i of c) {
      const a = V.pts[i], b = V.pts[i + 1], vx = b[0] - a[0], vz = b[1] - a[1], q = ((x - a[0]) * vx + (z - a[1]) * vz) / (vx * vx + vz * vz);
      if ((q < 0 && i === 0) || (q > 1 && i === V.pts.length - 2)) continue;
      const t = clamp(q, 0, 1), dx = x - a[0] - vx * t, dz = z - a[1] - vz * t, d = dx * dx + dz * dz; if (d <= bd) { bd = d; y = a[2] + (b[2] - a[2]) * t; }
    }
    if (y > top) top = y;
  }
  return top;
}

// ---------------------------------------------------------------- the walls, for the physics
/** Walls by 24 m cell, to find those near a car. list: numbers, 8 a piece (see the top). */
export class Walls {
  constructor(list) {
    this.list = list; this.n = list.length / 8; this.cells = new Map();
    for (let i = 0; i < this.n; i++) {
      const o = i * 8, x0 = Math.min(list[o], list[o + 2]), x1 = Math.max(list[o], list[o + 2]), z0 = Math.min(list[o + 1], list[o + 3]), z1 = Math.max(list[o + 1], list[o + 3]);
      for (let c = Math.floor(x0 / 24); c <= Math.floor(x1 / 24); c++) for (let k = Math.floor(z0 / 24); k <= Math.floor(z1 / 24); k++) { const key = c * 65536 + k; if (!this.cells.has(key)) this.cells.set(key, []); this.cells.get(key).push(i); }
    }
  }
  /** Calls fn(x0, z0, x1, z1, y0, y1, h, kind) for each piece within about r of (x, z), once. */
  near(x, z, r, fn) {
    const seen = (this.seen ||= new Set()); seen.clear(); const L = this.list;
    for (let c = Math.floor((x - r) / 24); c <= Math.floor((x + r) / 24); c++) for (let k = Math.floor((z - r) / 24); k <= Math.floor((z + r) / 24); k++) for (const i of this.cells.get(c * 65536 + k) || []) {
      if (seen.has(i)) continue; seen.add(i); const o = i * 8, vx = L[o + 2] - L[o], vz = L[o + 3] - L[o + 1], t = clamp(((x - L[o]) * vx + (z - L[o + 1]) * vz) / (vx * vx + vz * vz || 1), 0, 1);
      if (hyp(x - L[o] - vx * t, z - L[o + 1] - vz * t) < r) fn(L[o], L[o + 1], L[o + 2], L[o + 3], L[o + 4], L[o + 5], L[o + 6], L[o + 7]);
    }
  }
}
export const WALL = { beam: 0, concrete: 1 };
/** How far out from a tunnel's or a gallery's wall the earth over it meets the hill (m); the length of the walls either side of a tunnel's mouth. */
export const BERM = 17, WING = 15;
/**
 * The earth over a tunnel, from one side of its cutting to the other, or on a gallery's roof and down to the slope behind it: { off: [m to the
 * left of the road's middle, ...], rows: [[its height at each], ...] a row a station }. It meets the hill at its edges (a little under it),
 * is nowhere lower than what it lies on, and lets rock that stands higher stand out of it.
 */
export function coverOf(T, ground) {
  const h = T.half, w = h + BERM, at = (p, o) => ground(p[0] + p[4] * o, p[2] - p[3] * o), ease = (t) => t * t * (3 - 2 * t);
  if (T.kind === 'tunnel') {
    const off = [-1, -0.82, -0.62, -0.42, -0.2, 0, 0.2, 0.42, 0.62, 0.82, 1].map((q) => q * w), rows = T.pts.map((p) => { const a = at(p, -w), b = at(p, w); return off.map((o) => { const t = (o + w) / (2 * w), y = a + (b - a) * ease(t) + 1.2 * (1 - (o / w) ** 2); return Math.abs(o) === w ? y - 0.8 : Math.max(y, p[1] + 9.4 - 0.05 * Math.abs(o) - 0.8 * Math.max(0, Math.abs(o) - h - 1.5)); }); });
    return { off, rows };
  }
  const s = -T.open, off = [-0.15 * h, 0.3 * h, h + 0.6, h + BERM * 0.3, h + BERM * 0.65, w], rows = T.pts.map((p) => { const far = at(p, s * w), y0 = p[1] + 6.9, y2 = p[1] + 7.9; return off.map((o, i) => (i === 0 ? y0 - 0.1 : i === 1 ? y0 + 0.6 : i === 5 ? far - 0.8 : y2 + (Math.max(far, y2 - 6) - y2) * ease((o - h - 0.6) / (w - h - 0.6)))); });
  // (left to right, whichever side it is on)
  return s > 0 ? { off, rows } : { off: off.map((o) => -o).reverse(), rows: rows.map((r) => r.reverse()) };
}
/** What stands on the ground a car can run into, a post each: { x, y, z, r }. */
export const postsOf = (G) => [...G.lamps.map(([x, y, z]) => ({ x, y, z, r: 0.14 })), ...G.signs.filter((s) => s.kind === 'gantry').flatMap((s) => [-1, 1].map((k) => ({ x: s.x + Math.cos(s.yaw) * s.half * k, y: s.y, z: s.z - Math.sin(s.yaw) * s.half * k, r: 0.3 })))];

// ---------------------------------------------------------------- laying it out
/**
 * All of it for a map. trails: the map's, as the renderer has them ({ name, lanes, width, points }); ground(x, z): the land's height;
 * map.highway: { roads: { name: { rails, viaduct } }, tubes: [{ on, near: [x, z], len, kind }], lamps: [{ on, near, len }], lampsAt: [[x, z, yaw]] (one by one, off the roads), gantries: [{ on, near, text, way }] }.
 */
export function layHighway(map, trails, ground) {
  const D = map.highway; if (!D) return null;
  const roads = trails.filter((t) => t.lanes !== undefined && map.trails.some((m) => m.name === t.name)), def = (n) => map.trails.find((t) => t.name === n) || {};
  const out = { viaducts: [], walls: [], rails: [], tubes: [], lamps: [], signs: [] }, line = new Map(roads.map((t) => [t.name, stations(t.points, 4)]));
  for (const t of roads) { const v = def(t.name).viaduct; if (v) out.viaducts.push(viaductOf(t.name, t.points, t.width + (t.apron || 0) + 0.95, v.rise, ground)); }
  const top = (x, z) => Math.max(ground(x, z), viaductTop(out.viaducts, x, z));
  // (every road's points by cell, to tell where one comes to another)
  const pts = new Map(); for (const [n, P] of line) for (const p of P) { const key = Math.floor(p.x / 64) * 65536 + Math.floor(p.z / 64); if (!pts.has(key)) pts.set(key, []); pts.get(key).push([p, n]); }
  const meets = (x, z, own, r) => { for (let c = Math.floor((x - r) / 64); c <= Math.floor((x + r) / 64); c++) for (let k = Math.floor((z - r) / 64); k <= Math.floor((z + r) / 64); k++) for (const [p, n] of pts.get(c * 65536 + k) || []) if (n !== own && !joined(own, n) && hyp(p.x - x, p.z - z) < r) return true; return false; };
  // (a bridge and the road it carries on are one road)
  const joined = (a, b) => !!(def(a).viaduct && def(b).highway) || !!(def(b).viaduct && def(a).highway);
  const wall = (a, b, h, kind) => out.walls.push(a[0], a[2], b[0], b[2], a[1], b[1], h, kind);
  const run = (kind, side, P) => { if (P.length < 2) return; out.rails.push({ kind, side, pts: P }); for (let i = 1; i < P.length; i++) wall(P[i - 1], P[i], kind === 'beam' ? 0.84 : 1.1, kind === 'beam' ? WALL.beam : WALL.concrete); };
  const span = (q) => { const P = line.get(q.on); let at = 0; P.forEach((p, i) => { if (hyp(p.x - q.near[0], p.z - q.near[1]) < hyp(P[at].x - q.near[0], P[at].z - q.near[1])) at = i; }); const n = Math.round((q.len || 0) / 8); return [Math.max(0, at - n), Math.min(P.length - 1, at + n), at, P]; };

  // the tunnels and galleries
  const covered = new Map();
  for (const q of D.tubes || []) {
    const [i0, i1, , P] = span(q), t = roads.find((r) => r.name === q.on), half = t.width + (t.apron || 0) + 0.8;
    if (!covered.has(q.on)) covered.set(q.on, new Set()); for (let i = i0; i <= i1; i++) covered.get(q.on).add(i);
    // (a gallery is open where the ground falls away)
    const m = P[(i0 + i1) >> 1], open = q.kind === 'gallery' ? (ground(...aside(m, 24)) < ground(...aside(m, -24)) ? 1 : -1) : 0;
    const spine = []; for (let i = i0; i <= i1; i++) spine.push([P[i].x, top(P[i].x, P[i].z), P[i].z, P[i].tx, P[i].tz]);
    out.tubes.push({ kind: q.kind, name: q.name || '', open, half, pts: spine });
    for (const side of [-1, 1]) for (let i = i0 + 1; i <= i1; i++) { const a = aside(P[i - 1], side * half), b = aside(P[i], side * half); wall([a[0], spine[i - 1 - i0][1], a[1]], [b[0], spine[i - i0][1], b[1]], side === open ? 1.05 : 6, WALL.concrete); }
    // (the earth over them is only drawn: a fence along the hill keeps cars off it, as one does; a face at each end, and a tunnel's walls out from it)
    for (const side of open ? [-open] : [-1, 1]) {
      const edge = (i, more = 1) => { const [x, z] = aside(P[i], side * (half + BERM + more)); return [x, ground(x, z), z]; }, L = []; for (let i = i0; i <= i1; i++) L.push(edge(i)); run('fence', side, L);
      for (const [i, out] of [[i0, -1], [i1, 1]]) {
        const y = spine[i - i0][1], a = aside(P[i], side * half); wall([a[0], y, a[1]], edge(i), 8, WALL.concrete); if (open) continue;
        const b = aside(P[i], side * (half + 1.5)); wall([b[0], y, b[1]], [b[0] + P[i].tx * out * WING, y, b[1] + P[i].tz * out * WING], 1.6, WALL.concrete);
      }
    }
  }

  // (a circuit: no barrier at its edge; a wall well back on the outside of each bend)
  const tyres = (P, w) => {
    for (const side of [-1, 1]) { let cur = []; const end = () => { if (cur.length > 5) run('beam', side, cur); cur = []; }; P.forEach((p, i) => { let k = 0; for (let q = -5; q <= 5; q++) { const o = P[i + q]; if (o && Math.abs(o.k) > Math.abs(k)) k = o.k; } const [x, z] = aside(p, side * (w + 19)); if (Math.abs(k) < 0.007 || -Math.sign(k) !== side || P.some((o) => hyp(o.x - x, o.z - z) < w + 14)) end(); else cur.push([x, ground(x, z), z]); }); end(); }
  };
  // the barriers
  for (const t of roads) {
    if (def(t.name).circuit) { tyres(line.get(t.name), t.width); continue; }
    const P = line.get(t.name), d = def(t.name), fast = !!d.highway, off = t.width + (t.apron || 0) + (d.viaduct ? 0.95 : fast ? 0.9 : 0.75), under = covered.get(t.name) || new Set();
    for (const side of [-1, 1]) {
      const need = P.map((p, i) => {
        if (under.has(i)) return 0;
        if (d.viaduct) return 1;
        if (D.open?.some(([x, z, r]) => hyp(p.x - x, p.z - z) < r)) return 0;
        const h = ground(p.x, p.z), [ex, ez] = aside(p, side * (t.width + 8.5)), [fx, fz] = aside(p, side * (t.width + 17)), drop = h - Math.min(ground(ex, ez), ground(fx, fz) + 1.5);
        // (out of a bend a car goes to the outside: + k bends left, so its outside is the right)
        const out_ = -Math.sign(p.k) === side ? Math.abs(p.k) : 0;
        return drop > (fast ? 2 : 1.6) || (drop > 0.5 && out_ > (fast ? 0.0016 : 0.009)) ? 1 : 0;
      });
      // (short gaps closed, short lengths carried on; open at the junctions)
      const on = need.map((_, i) => { for (let q = -9; q <= 9; q++) if (need[i + q] && !under.has(i)) return !D.open?.some(([x, z, r]) => hyp(P[i].x - x, P[i].z - z) < r); return false; });
      let cur = [];
      const end = () => { if (cur.length > 8 || (d.viaduct && cur.length > 1)) run(d.viaduct ? 'parapet' : 'beam', side, cur); cur = []; };
      P.forEach((p, i) => {
        const [x, z] = aside(p, side * off);
        if (!on[i] || (!d.viaduct && meets(x, z, t.name, t.width + 17))) { end(); return; }
        cur.push([x, top(x, z) > -1e8 ? (d.viaduct ? viaductTop(out.viaducts, p.x, p.z) : ground(x, z)) : 0, z]);
      });
      end();
    }
  }

  // (a town's streets, off the map's roads: [x, z, yaw, half their width, m along])
  out.streets = (D.streets || []).map(([x, z, yaw, half, len]) => { const n = Math.max(1, Math.round(len / 4)), tx = Math.sin(yaw), tz = Math.cos(yaw); return { half, pts: Array.from({ length: n + 1 }, (_, i) => { const px = x + tx * len * i / n, pz = z + tz * len * i / n; return [px, ground(px, pz), pz, tx, tz]; }) }; });
  // the lamps: over the bridge, through the towns, at the junctions
  for (const [x, z, yaw] of D.lampsAt || []) out.lamps.push([x, ground(x, z), z, yaw]);
  for (const q of D.lamps || []) {
    const [i0, i1, , P] = span(q), t = roads.find((r) => r.name === q.on), every = 11; let side = 1;
    for (let i = i0; i <= i1; i += every) { if (covered.get(q.on)?.has(i)) continue; side = -side; const p = P[i], [x, z] = aside(p, side * (t.width + (t.apron || 0) + (def(q.on).viaduct ? 1.2 : 1.9))); if (!def(q.on).viaduct && meets(x, z, q.on, 12)) continue; out.lamps.push([x, def(q.on).viaduct ? viaductTop(out.viaducts, p.x, p.z) : ground(x, z), z, Math.atan2(-side * p.tz, side * p.tx)]); }
  }
  // the gantries over the highway, and the chevrons round the tight bends of the small roads
  for (const q of D.gantries || []) { const [, , at, P] = span(q), p = P[at], w = q.way < 0 ? -1 : 1, t = roads.find((r) => r.name === q.on); out.signs.push({ kind: 'gantry', x: p.x, y: top(p.x, p.z), z: p.z, yaw: Math.atan2(p.tx * w, p.tz * w), half: t.width + (t.apron || 0) + 1.9, text: q.text }); }
  for (const t of roads) {
    if (def(t.name).highway || def(t.name).circuit) continue; const P = line.get(t.name); let last = -1e9;
    for (let i = 4; i < P.length - 4; i++) {
      const p = P[i]; if (Math.abs(p.k) < 0.0068 || p.s - last < 11) continue; last = p.s;
      const side = -Math.sign(p.k), [x, z] = aside(p, side * (t.width + (t.apron || 0) + 1.7)); if (meets(x, z, t.name, 14)) continue;
      out.signs.push({ kind: 'chevron', x, y: ground(x, z), z, yaw: Math.atan2(-side * p.tz, side * p.tx), left: p.k > 0 });
    }
  }
  return out;
}
