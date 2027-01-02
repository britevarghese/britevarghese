// KeralaLaneGraph: traffic lanes on Kerala's real roads (the streamed OpenStreetMap tiles), with the same
// interface as LaneGraph so TrafficManager drives on them unchanged. India keeps LEFT: each direction's lanes
// sit to the left of the centre line. Lanes join where roads meet (OSM way ends, and tile seams, which share
// exact coordinates); a road that just ends gets a U-turn. Lanes come and go with their tiles.
import { realSignal } from './RealSignals.js';
import { stopsOfTile } from '../traffic/Buses.js';
import { Path } from '../traffic/LaneGraph.js';
import { TILE, ROAD_HALF } from './KeralaTile.js';
// (not Math.hypot: its result is a new boxed number every call - a lane at a time, a thousand lanes a look)
const hyp = (a, b) => Math.sqrt(a * a + b * b);

const LANE_W = 3.2;
const C_BUILDING = 31; // class raster code (KeralaTile C.building)
// speed (m/s) by road class: Kerala's roads are slow and busy
const SPEED = [22, 16.7, 13.9, 12.5, 11.1, 9.7, 8.3, 6.9, 5.6, 4.2, 4.2];
const DRIVEN = 7;  // classes 0..7 get traffic (no service roads, tracks or pedestrian streets)

// junction key; points on a tile seam (where both tiles cut the road) match within a metre or so
const seam = (v) => { const m = ((v % TILE) + TILE) % TILE; return m < 1.5 || m > TILE - 1.5 ? Math.round(v / TILE) * TILE : null; };
const nodeKey = (x, z) => {
  const sx = seam(x), sz = seam(z);
  if (sx !== null) return `${sx},${Math.round(z / 2) * 2}`;
  if (sz !== null) return `${Math.round(x / 2) * 2},${sz}`;
  return `${Math.round(x)},${Math.round(z)}`;
};
// the tile's driven roads were simplified when built, which drops the vertex where a side road meets a
// through road: snap each dead end onto the road it touches and give that road a vertex there
function joinDeadEnds(driven) {
  const C = 25, grid = new Map(), SN = 7;
  driven.forEach(({ P }, ri) => {
    for (let i = 0; i < P.length - 1; i++) {
      const [a, b] = [P[i], P[i + 1]];
      for (let cx = Math.floor((Math.min(a[0], b[0]) - SN) / C); cx <= Math.floor((Math.max(a[0], b[0]) + SN) / C); cx++)
        for (let cz = Math.floor((Math.min(a[1], b[1]) - SN) / C); cz <= Math.floor((Math.max(a[1], b[1]) + SN) / C); cz++) {
          const k = cx * 100003 + cz; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(ri, i);
        }
    }
  });
  const count = new Map();
  for (const { P } of driven) for (const q of [P[0], P[P.length - 1]]) { const k = nodeKey(...q); count.set(k, (count.get(k) || 0) + 1); }
  const inner = new Set(); for (const { P } of driven) for (let i = 1; i < P.length - 1; i++) inner.add(nodeKey(...P[i]));
  const ins = driven.map(() => []);
  driven.forEach(({ P }, ri) => {
    for (const end of [0, P.length - 1]) {
      const q = P[end], k = nodeKey(...q);
      if (count.get(k) > 1 || inner.has(k) || seam(q[0]) !== null || seam(q[1]) !== null) continue;
      const L = grid.get(Math.floor(q[0] / C) * 100003 + Math.floor(q[1] / C)) || [];
      let best = null, bd = SN;
      for (let j = 0; j < L.length; j += 2) {
        const rj = L[j], i = L[j + 1]; if (rj === ri) continue;
        const R = driven[rj].P, a = R[i], b = R[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dz) / l2));
        const px = a[0] + dx * t, pz = a[1] + dz * t, d = hyp(px - q[0], pz - q[1]);
        // (on its carriageway or just at its edge. Further off, the tile has run the road on to it where it was going that
        // way (KeralaTile._joinGaps); where it hasn't, there is no road between the two: two lanes ending side by side on a
        // hillside 5 m apart were joined over the bare slope, a drop of 1.2 m)
        if (d < bd && d < ROAD_HALF[driven[rj].r.cls] + 0.6) { bd = d; best = { rj, i, t, p: [px, pz] }; }
      }
      if (!best) continue;
      const R = driven[best.rj].P;
      // land on an existing vertex when close to one, else add a vertex to the through road
      if (best.t * hyp(R[best.i + 1][0] - R[best.i][0], R[best.i + 1][1] - R[best.i][1]) < 1.5) best.p = R[best.i];
      else if ((1 - best.t) * hyp(R[best.i + 1][0] - R[best.i][0], R[best.i + 1][1] - R[best.i][1]) < 1.5) best.p = R[best.i + 1];
      else ins[best.rj].push(best);
      P[end] = [...best.p];
    }
  });
  driven.forEach((d, ri) => {
    if (!ins[ri].length) return;
    ins[ri].sort((a, b) => a.i - b.i || a.t - b.t);
    const out = []; let k = 0;
    for (let i = 0; i < d.P.length; i++) { out.push(d.P[i]); while (k < ins[ri].length && ins[ri][k].i === i) out.push(ins[ri][k++].p); }
    d.P = out;
  });
}
function leftOffset(pts, off) {   // (off: metres to the left, or one for each point)
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1], l = hyp(dx, dz) || 1;
    const o = typeof off === 'number' ? off : off[i];
    out.push([pts[i][0] + dz / l * o, pts[i][1] - dx / l * o]); // left of travel = (dz, -dx)
  }
  return out;
}
// The two carriageways of a divided road close to one another (where it divides, they meet at a point on the map):
// drawn round each one's own middle, their lanes crossed over there, and an auto waiting at the end of one stood in the
// way of every bus setting out on the other (at Iritty, by the bridge). As they close up, their lanes move over to
// where they'd be on one road with both ways on it: each to its left. P: a one-way piece; T: the others going the
// other way near it. Gives [points (every 5 m), how far each has moved over 0..1], or null if none is near
function twinned(P, near, T) {
  const segs = [];
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const [x, z] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  for (const Q of T) for (let i = 1; i < Q.length; i++) {
    const [ax, az] = Q[i - 1], [bx, bz] = Q[i];
    if (Math.max(ax, bx) < x0 - near || Math.min(ax, bx) > x1 + near || Math.max(az, bz) < z0 - near || Math.min(az, bz) > z1 + near) continue;
    const L = hyp(bx - ax, bz - az); if (L > 0.01) segs.push([ax, az, (bx - ax) / L, (bz - az) / L, L]);
  }
  if (!segs.length) return null;
  const out = [], u = [];
  let any = false;
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[Math.min(i + 1, P.length - 1)], L = hyp(b[0] - a[0], b[1] - a[1]), n = i === P.length - 1 ? 1 : Math.max(1, Math.ceil(L / 5));
    const c = i === P.length - 1 ? P[i - 1] : a, d = norm(b[0] - c[0], b[1] - c[1]);
    for (let k = 0; k < n; k++) {
      const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n;
      let best = near;
      for (const [ax, az, ux, uz, l] of segs) {
        if (ux * d[0] + uz * d[1] > -0.6) continue;   // (only one going back the way this one comes)
        const t = Math.max(0, Math.min(l, (x - ax) * ux + (z - az) * uz)), qx = ax + ux * t - x, qz = az + uz * t - z, dd = hyp(qx, qz);
        // (on its right, as they are here; one drawn on the left is something else)
        if (dd < best && (dd < 0.6 || (qx * -d[1] + qz * d[0]) / dd > 0.3)) best = dd;
      }
      out.push([x, z]); u.push(1 - best / near);
      if (best < near) any = true;
    }
  }
  return any ? [out, u] : null;
}
function bezier(a, c, b, n = 8) {
  const out = [];
  for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; out.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]); }
  return out;
}
function intersect(p, d, q, e) {
  const den = d[0] * e[1] - d[1] * e[0];
  if (Math.abs(den) < 1e-6) return null;
  const t = ((q[0] - p[0]) * e[1] - (q[1] - p[1]) * e[0]) / den;
  return [p[0] + d[0] * t, p[1] + d[1] * t];
}
const norm = (x, z) => { const l = hyp(x, z) || 1; return [x / l, z / l]; };
// a connector's line from a lane's end (heading d0) to the next lane's start (heading d1): straight on a short way,
// else a curve through where the two lines meet
function conPts(end, d0, st, d1, turn) {
  const chord = hyp(st[0] - end[0], st[1] - end[1]);
  if (turn === 'straight' && chord < 8) return [end, st];
  let c = d1 ? intersect(end, d0, st, d1) : null;
  // (where the two lines meet behind the lane's end, or past the next one's start - the two all but parallel, one set
  // off to the side of the other - an S between them, out along the one and into the other: through the point where
  // they met, a 10 m gap at a Thalassery junction became a 30 m loop back across the junction, its traffic driving
  // through everyone else's)
  // (and back the way it came, all but: two roads leaving a junction a few degrees apart. The two lines meet far out the
  // other side, and the turn went out there, 8 m past the end of both roads and into the canal beyond: 6 m at the most)
  const back = c && d1 && turn !== 'uturn' && d0[0] * d1[0] + d0[1] * d1[1] < -0.5 && hyp(c[0] - end[0], c[1] - end[1]) > 11;
  if (back || c && d1 && turn !== 'uturn' && ((c[0] - end[0]) * d0[0] + (c[1] - end[1]) * d0[1] < 0 || (st[0] - c[0]) * d1[0] + (st[1] - c[1]) * d1[1] < 0)) {
    const k = back ? 8 : chord / 3, out = [];
    const p1 = [end[0] + d0[0] * k, end[1] + d0[1] * k], p2 = [st[0] - d1[0] * k, st[1] - d1[1] * k];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8, u = 1 - t, a = u * u * u, b = 3 * u * u * t, e = 3 * u * t * t, f = t * t * t;
      out.push([a * end[0] + b * p1[0] + e * p2[0] + f * st[0], a * end[1] + b * p1[1] + e * p2[1] + f * st[1]]);
    }
    return out;
  }
  if (!c || hyp(c[0] - end[0], c[1] - end[1]) > 40) c = [(end[0] + st[0]) / 2 + d0[0] * 3, (end[1] + st[1]) / 2 + d0[1] * 3];
  return bezier(end, c, st, 8);
}
// a lane cut back a metres from the junction at its start and b at its end, whatever its number of points, 2 m of it
// kept at least. (Cut back as it was, a line of two points was left as it is: a third of the lanes - every straight
// piece of road between two junctions - ran right up to the junction's middle. A car waiting at a signal there stood
// half a metre into the crossing road, and its turn was a kink a metre or two long that it pivoted round)
function trimLane(P, a, b) {
  let L = 0;
  for (let i = 1; i < P.length; i++) L += hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
  const k = Math.min(1, Math.max(0, (L - 2) / (a + b)));
  if (k <= 0) return P;
  return cutStart(cutStart(P, a * k).reverse(), b * k).reverse();
}

// a line with d metres cut off its start
function cutStart(P, d) {
  let rem = d;
  for (let i = 1; i < P.length; i++) {
    const L = hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    if (L > rem) { const t = rem / L; return [[P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t], ...P.slice(i).map((q) => [...q])]; }
    rem -= L;
  }
  return P.slice(-2).map((q) => [...q]);
}
// where two roads leave a junction only a few degrees apart (a road splitting into its two carriageways), their lanes
// ran over one another for the first 10 m or so: a lane of one carriageway, set off its line toward the other, crossed
// the other's lane. Each car took the other for one coming the other way in its own lane, and they drove into each
// other (a Thar and a bus stood one in the other in Thalassery for two minutes). Each such pair is cut back from the
// junction till they're 2 m apart, a couple of metres of lane kept; the junction's curves join them up from there
function unoverlap(lanes) {
  const SEP = 2.0, at = new Map(), q = {};
  for (const l of lanes) for (const start of [true, false]) {
    const n = start ? l.from : l.to;
    if (!at.has(n)) at.set(n, []);
    at.get(n).push({ l, start });
  }
  const out = (E, t) => { E.l.sample(E.start ? t : E.l.length - t, q); return [q.x, q.z]; };
  const away = (E) => { const a = out(E, 0), b = out(E, Math.min(4, E.l.length)); return norm(b[0] - a[0], b[1] - a[1]); };
  const cut = new Map();
  for (const E of at.values()) {
    for (let i = 0; i < E.length; i++) for (let j = i + 1; j < E.length; j++) {
      const A = E[i], B = E[j];
      if (A.l.edge === B.l.edge) continue;
      const ua = away(A), ub = away(B);
      // (within 60 degrees of each other: at 54 degrees in Iritty the inner lanes of the two met in a "left turn" 0.1 m
      // long, and a hairpin turn from one into the other swept over the end of the other's lane, where a car stood)
      if (ua[0] * ub[0] + ua[1] * ub[1] < 0.5) continue;
      let need = 0;
      const max = Math.min(A.l.length, B.l.length, 25);
      for (let t = 0; t <= max; t += 0.5) {
        const a = out(A, t), b = out(B, t);
        if (hyp(a[0] - b[0], a[1] - b[1]) < SEP) need = t + 0.5;
      }
      // (only where they come apart near the junction: two carriageways close all along aren't put right by this)
      // (and 8 m at most: cut 15 m back, a lane in a knot of little one-way pieces left a 30 m curve between it and
      // the next, bulging across the others, its traffic driving through theirs)
      if (!need || need > 8 || need > max) continue;
      for (const X of [A, B]) {
        const c = cut.get(X.l) || [0, 0], k = X.start ? 0 : 1;
        c[k] = Math.max(c[k], Math.min(need, X.l.length - 2 - c[1 - k]));
        cut.set(X.l, c);
      }
    }
  }
  for (const [l, [a, b]] of cut) {
    if (a <= 0 && b <= 0) continue;
    const P = trimLane(l.pts, Math.max(0, a), Math.max(0, b));
    if (P.length < 2) continue;
    l.pts = P; l.cum = [0];
    for (let i = 1; i < P.length; i++) l.cum.push(l.cum[i - 1] + hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    l.length = l.cum[l.cum.length - 1];
    l.cutEnd = Math.max(0, b);   // (how much further than 2.5 m from the junction it now ends)
  }
}

let EDGE_ID = 1;

export class KeralaLaneGraph {
  constructor() {
    this.lanes = [];
    this.connectors = [];
    this.byTile = new Map();      // tile key -> lanes
    this.ins = new Map();         // node -> lanes ending there
    this.outs = new Map();        // node -> lanes starting there
    this.version = 0;
    this.signals = new Map();     // node -> { x, z, off, heads: [{ x, z, yaw, axis }] }
  }

  // Traffic signals where three or more roads meet and at least two of them are main roads: every lane coming in
  // stops on its phase (two phases, by the approach's direction), a signal head on the kerb (left) facing it
  _signalize(nodes) {
    for (const node of nodes) {
      const ins = this.ins.get(node) || [], outs = this.outs.get(node) || [];
      const edges = new Map();
      for (const l of [...ins, ...outs]) edges.set(l.edge.id, l.edge);
      const E = [...edges.values()], big = E.filter((e) => e.cls <= 2).length, main = E.filter((e) => e.cls <= 3).length;
      if (!ins.length || edges.size < 3 || !(big >= 2 || main >= 2)) continue;
      { const P = ins[0].pts, [x, z] = P[P.length - 1]; if (!realSignal(x, z)) continue; }   // (only where there really are some)
      let th0 = null, sx = 0, sz = 0;
      const heads = [];
      for (const l of ins) {
        const P = l.pts, a = P[P.length - 2], b = P[P.length - 1], dx = b[0] - a[0], dz = b[1] - a[1], L = hyp(dx, dz) || 1;
        const th = Math.atan2(dx, dz);
        if (th0 === null) th0 = th;
        l.signal = true; l.axis = Math.abs(Math.sin(th - th0)) < 0.7 ? 'x' : 'z';
        // the stop line: just short of the widest crossing road's carriageway (the lane itself ends 2.5 m from the node)
        l.stopBack = Math.max(1, Math.max(4, ...E.filter((e) => e !== l.edge).map((e) => e.hw || 4)) + 2 - 2.5 - (l.cutEnd || 0));
        sx += b[0]; sz += b[1];
        // one head per approach: on the footpath at the left kerb (we keep left), at the stop line, which is just
        // short of the crossing road's carriageway (never out in the junction or in a lane)
        if (l.laneIndex === 0) {
          const ux = dx / L, uz = dz / L, lx = dz / L, lz = -dx / L, per = l.edge.type.lanes;
          const off0 = l.edge.one ? (per - 1) / 2 * (l.edge.lw ?? LANE_W) : (per - 0.5) * (l.edge.lw ?? LANE_W);
          const nx = b[0] + ux * (2.5 + (l.cutEnd || 0)) - lx * off0, nz = b[1] + uz * (2.5 + (l.cutEnd || 0)) - lz * off0;   // the junction, on this road's centre line
          const cross = Math.max(4, ...E.filter((e) => e !== l.edge).map((e) => e.hw || 4)), side = (l.edge.hw || 4) + 0.9;
          // (the first spot off every carriageway: a twin carriageway, a slip road or a lane may run right beside)
          let hx = null, hz = null;
          for (const back of [cross + 2, cross + 4, cross + 7]) for (const sd of [side, side + 0.8, side + 1.8, side + 3]) {
            if (hx !== null) break;
            const x = nx - ux * back + lx * sd, z = nz - uz * back + lz * sd;
            if (!this.onAnyRoad?.(x, z)) { hx = x; hz = z; }
          }
          if (hx !== null) heads.push({ x: hx, z: hz, yaw: Math.atan2(-dx, -dz), axis: l.axis });
        }
      }
      const h = [...node].reduce((s, ch) => (s * 31 + ch.charCodeAt(0)) >>> 0, 7), X = sx / ins.length, Z = sz / ins.length;
      // (one junction's signals: a node 80 m from another signalled one is the same crossroads, or too close)
      if ([...this.signals].some(([k, S]) => k !== node && Math.abs(S.x - X) < 80 && Math.abs(S.z - Z) < 80)) { for (const l of ins) l.signal = false; continue; }
      this.signals.set(node, { x: X, z: Z, off: h % 44, heads });
    }
  }

  addTile(t) { for (const _ of this.addTileSteps(t)); }

  // (a generator: it pauses between road pieces when due() says the frame's few milliseconds are used - a town's tile
  // took up to 50 ms in one go. Nothing of the graph's own is touched till the end, all at once: a tile dropped
  // part-way leaves nothing behind)
  *addTileSteps(t, due = () => false) {
    const k = `${t.tx},${t.tz}`;
    if (this.byTile.has(k)) return;
    const mine = [], touched = new Set();
    // OSM ways often run straight through junctions: split every road where it shares a point with another
    const driven = t.roads.filter((r) => r.cls <= DRIVEN && r.pts.length >= 2 && !(r.flags & 4)).map((r) => ({ r, P: r.pts.map(([e, n]) => [-(t.E0 + e), t.N0 + n]) }));
    joinDeadEnds(driven);
    const uses = new Map();
    for (const { P } of driven) for (const k of new Set(P.map((q) => nodeKey(...q)))) uses.set(k, (uses.get(k) || 0) + 1);
    // a piece's end at its road's own graded height there: a lane on the ground and a bridge's deck over it meet in
    // the map at a point, not in the world (a side road 6.5 m under a bridge was joined to it: traffic turned off
    // the deck and dropped onto it, and drove up a wall the other way)
    // (the pieces come in order along each road: found from where the last one ended, one of its own points; only an
    // end moved onto another road by joinDeadEnds is looked for all along it - every end so took a tile's lanes 30 % longer)
    let yr = null, yc = 0;
    const yAt = (r, q) => {
      const S = r.surf; if (!S) return null;
      if (r !== yr) { yr = r; yc = 0; }
      const e = -q[0] - t.E0, n = q[1] - t.N0;
      for (let i = yc; i < S.P.length; i++) if (Math.abs(S.P[i][0] - e) < 0.01 && Math.abs(S.P[i][1] - n) < 0.01) { yc = i; return S.y[i]; }
      let bd = Infinity, y = null;
      for (let i = 0; i < S.P.length; i++) { const d = (S.P[i][0] - e) ** 2 + (S.P[i][1] - n) ** 2; if (d < bd) { bd = d; y = S.y[i]; } }
      return y;
    };
    const pieces = [];
    for (const { r, P } of driven) {
      let a = 0;
      for (let i = 1; i < P.length; i++) if (i === P.length - 1 || uses.get(nodeKey(...P[i])) > 1) { pieces.push({ r, P: P.slice(a, i + 1) }); a = i; }
    }
    const oneWay = pieces.filter((q) => q.r.flags & 1);
    // a little road the map draws along a bigger one, on its very carriageway (a frontage lane, a mapper's second
    // line): in this world the two are one strip of tarmac, and each one's cars met the other's head on in it. Its
    // lanes stay, for the way they join up, but traffic keeps off them (quiet) where there's another way
    const G = 40, big = new Map();
    for (const { r, P } of pieces) if (r.cls <= 5) for (let i = 1; i < P.length; i++) {
      const [ax, az] = P[i - 1], [bx, bz] = P[i];
      for (let cx = Math.floor((Math.min(ax, bx) - 11) / G); cx <= Math.floor((Math.max(ax, bx) + 11) / G); cx++) for (let cz = Math.floor((Math.min(az, bz) - 11) / G); cz <= Math.floor((Math.max(az, bz) + 11) / G); cz++) {
        const k = cx * 100003 + cz; let L = big.get(k); if (!L) big.set(k, L = []); L.push([ax, az, bx - ax, bz - az, r]);
      }
    }
    const along = (r, P) => {
      let n = 0, on = 0;
      for (let i = 1; i < P.length; i++) {
        const [ax, az] = P[i - 1], dx = P[i][0] - ax, dz = P[i][1] - az, L = hyp(dx, dz), m = Math.max(1, Math.round(L / 8));
        for (let k = 0; k < m; k++) {
          const x = ax + dx * (k + 0.5) / m, z = az + dz * (k + 0.5) / m; n++;
          for (const [qx, qz, ux, uz, R] of big.get(Math.floor(x / G) * 100003 + Math.floor(z / G)) || []) {
            if (R === r || R.cls >= r.cls || !!R.deck !== !!r.deck) continue;
            const l2 = ux * ux + uz * uz || 1, t = Math.max(0, Math.min(1, ((x - qx) * ux + (z - qz) * uz) / l2));
            if (hyp(qx + ux * t - x, qz + uz * t - z) < (R.cls <= 2 && R.lanes ? Math.max(ROAD_HALF[R.cls], R.lanes * 1.75) : ROAD_HALF[R.cls]) + 0.85 * ROAD_HALF[r.cls] && Math.abs(ux * dx + uz * dz) > 0.9 * Math.sqrt(l2) * L) { on++; break; }
          }
        }
      }
      return on > n * 0.6;
    };
    for (const { r, P } of pieces) {
      if (due()) yield 'world:lanes+';
      let len = 0; for (let i = 1; i < P.length; i++) len += hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
      if (len < 4) continue;
      const one = !!(r.flags & 1);
      const total = r.lanes || (r.cls <= 1 ? (one ? 2 : 4) : one ? 1 : 2);
      const per = one ? Math.max(1, Math.min(3, total)) : Math.max(1, Math.min(3, Math.floor(total / 2)));
      const edge = { id: EDGE_ID++, type: { lanes: per }, cls: r.cls, name: r.name, one, light: !!r.steel, hw: r.cls <= 2 && r.lanes ? Math.max(ROAD_HALF[r.cls], r.lanes * 1.75) : ROAD_HALF[r.cls] };
      // (lanes as wide as the road allows: on a narrow village road both ways share it, a car keeps off the edge)
      edge.lw = Math.min(LANE_W, one ? 2 * edge.hw / per : edge.hw / per);
      const quiet = r.cls >= 4 && along(r, P);
      const a = nodeKey(...P[0]), b = nodeKey(...P[P.length - 1]), yA = yAt(r, P[0]), yB = yAt(r, P[P.length - 1]);
      const twin = one && oneWay.length > 1 ? twinned(P, per * edge.lw, oneWay.filter((q) => q.P !== P).map((q) => q.P)) : null, lw2 = Math.min(LANE_W, edge.hw / per);
      for (const dir of one ? [1] : [1, -1]) {
        const C = twin ? twin[0] : dir > 0 ? P : [...P].reverse();
        const from = dir > 0 ? a : b, to = dir > 0 ? b : a;
        for (let li = 0; li < per; li++) {
          // keep left: lane 0 is the outer (kerb) lane, further lanes towards the centre
          // (one way: about its own middle. It had them the wrong way round, lane 0 on the right: on every divided highway
          // buses and autos pulled over from the outer lane across the other one, and left turns were made from it)
          const off = one ? ((per - 1) / 2 - li) * edge.lw : (per - li - 0.5) * edge.lw;
          let pts = leftOffset(C, twin ? twin[1].map((u) => off + ((per - li - 0.5) * lw2 - off) * u) : off);
          pts = trimLane(pts, 2.5, 2.5);
          if (pts.length < 2) continue;
          const lane = new Path(pts, { kind: 'lane', edge, dir, speed: SPEED[r.cls], laneIndex: li, lanes: per, from, to, signal: false, axis: 'x', tile: k, siblings: [], deck: !!r.deck });
          lane.yFrom = dir > 0 ? yA : yB; lane.yTo = dir > 0 ? yB : yA;
          lane.next = [];
          if (quiet) lane.quiet = true;
          if (twin) lane.tight = true;   // (moved over: no room to its left beyond its lane)
          mine.push(lane);
        }
      }
    }
    unoverlap(mine);
    if (due()) yield 'world:lanes+';
    // bus stops: the real ones (traffic/Buses.js), each on the kerb lane by it, and one across the road for the buses the other way
    // (most are mapped once, on one side). { x, z, yaw, lane, s, id, name }
    t.busStops = [];
    const tmpS = {}, K = mine.filter((l) => l.laneIndex === 0 && l.edge.cls >= 1 && l.edge.cls <= 7 && l.length > 30);
    for (const q of stopsOfTile(Math.round(t.E0 / 2000), Math.round(t.N0 / 2000))) {
      const near = []; for (const l of K) { const b = l._bb ||= box(l); if (q.x < b[0] - 40 || q.x > b[1] + 40 || q.z < b[2] - 40 || q.z > b[3] + 40) continue; let bd = 34, bs = -1, dx = 0, dz = 0, left = 0; for (let s0 = 8; s0 < l.length - 6; s0 += 4) { l.sample(s0, tmpS); const d = hyp(tmpS.x - q.x, tmpS.z - q.z); if (d < bd) { bd = d; bs = s0; dx = tmpS.dx; dz = tmpS.dz; left = (q.x - tmpS.x) * dz - (q.z - tmpS.z) * dx; } } if (bs >= 0) near.push({ l, d: bd + (left < 0 ? 4 : 0) + l.edge.cls * 1.5, s: bs, dx, dz }); }
      near.sort((a, b) => a.d - b.d); const A = near[0]; if (!A) continue; const B = near.find((n) => n !== A && n.dx * A.dx + n.dz * A.dz < -0.8 && n.d < A.d + 16);
      for (const n of [A, B]) {
        if (!n) continue; const l = n.l; if (l.stops?.some((s0) => Math.abs(s0 - n.s) < 60)) continue; (l.stops ||= []).push(n.s); (l.stopIds ||= []).push(q.id); l.sample(n.s, tmpS); const ox = tmpS.dz, oz = -tmpS.dx;   // (left of travel)
        t.busStops.push({ x: tmpS.x + ox * 3.4, z: tmpS.z + oz * 3.4, yaw: Math.atan2(-ox, -oz), lane: l, s: n.s, id: q.id, name: q.name, ml: q.ml });
      }
    }
    if (due()) yield 'world:lanes+';
    // tea stalls (chaya kada) by town and village roads, set back on the verge
    t.teaShops = [];
    for (const l of mine) {
      if (l.laneIndex !== 0 || l.edge.cls < 2 || l.edge.cls > 7 || l.length < 50 || l.stops) continue;
      l.sample(l.length * 0.4, tmpS);
      const h = Math.abs(Math.round(tmpS.x * 0.53) * 83492791 ^ Math.round(tmpS.z * 0.53) * 2971215073) % 100;
      if (h > 16) continue;
      const ox = tmpS.dz, oz = -tmpS.dx, x = tmpS.x + ox * 5.2, z = tmpS.z + oz * 5.2;
      const e = -x - t.E0, n = z - t.N0, cl = t.classAt?.(e, n);
      if (cl === C_BUILDING || cl === 1 || cl === 3 || cl >= 20) continue;
      if (t.nearRoad?.(e, n, 3.6) || t.side?.empty(e, n)) continue;   // (none of ours along the roads we have pictures of: the real ones stand there, places/WayData.js)
      t.teaShops.push({ x, z, yaw: Math.atan2(-ox, -oz) });
    }
    // siblings (same road, same direction) for lane changes
    const groups = new Map();
    for (const l of mine) { const g = `${l.edge.id}:${l.dir}`; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(l); }
    for (const g of groups.values()) for (const l of g) l.siblings = g.filter((q) => q !== l);
    if (due()) yield 'world:lanes+';
    // into the graph, all at once
    if (this.byTile.has(k)) return;
    for (const lane of mine) {
      const { from, to } = lane;
      if (!this.outs.has(from)) this.outs.set(from, []);
      this.outs.get(from).push(lane);
      if (!this.ins.has(to)) this.ins.set(to, []);
      this.ins.get(to).push(lane);
      touched.add(from); touched.add(to);
    }
    this._signalize(touched);
    this.byTile.set(k, mine);
    for (const l of mine) this.lanes.push(l);
    for (const n of touched) this._relink(n);
    // (lanes round here left with no way on, short of a road that has only now come in: on into it)
    for (const l of this.lanesNear(-(t.E0 + TILE / 2), t.N0 + TILE / 2, 0, TILE)) if (!l.next.length && !touched.has(l.to)) this._relink(l.to);
    this.version++;
  }

  removeTile(t) {
    const k = `${t.tx},${t.tz}`, mine = this.byTile.get(k);
    if (!mine) return;
    const dead = new Set(mine), touched = new Set();
    for (const l of mine) {
      l.dead = true;
      const o = this.outs.get(l.from); if (o) this.outs.set(l.from, o.filter((x) => !dead.has(x)));
      const i = this.ins.get(l.to); if (i) this.ins.set(l.to, i.filter((x) => !dead.has(x)));
      touched.add(l.from); touched.add(l.to);
    }
    this.lanes = this.lanes.filter((l) => !dead.has(l));
    this.byTile.delete(k);
    for (const n of touched) { this._relink(n); if (!this.ins.get(n)?.length) this.ins.delete(n); if (!this.outs.get(n)?.length) this.outs.delete(n); }
    this.version++;
  }

  // rebuild the connectors at a junction
  _relink(node) {
    // (not between a road on the ground and one on a deck over it: no way from one to the other there)
    const apart = (a, b) => a.yTo != null && b.yFrom != null && Math.abs(a.yTo - b.yFrom) > 1.5;
    const ins = this.ins.get(node) || [], outs = this.outs.get(node) || [];
    for (const lin of ins) {
      for (const c of lin.next) c.dead = true;
      lin.next = [];
      const end = lin.pts[lin.pts.length - 1], prev = lin.pts[lin.pts.length - 2];
      const d0 = norm(end[0] - prev[0], end[1] - prev[1]);
      const cands = [];
      // (lane discipline first; where it leaves this lane no way on at all, e.g. the centre lane of a one-way road
      // whose only exit is a left turn, any lane out will do)
      for (const strict of [true, false]) {
      if (cands.length) break;
      for (const lout of outs) {
        if (lout.edge === lin.edge || apart(lin, lout)) continue;
        const st = lout.pts[0], st2 = lout.pts[1];
        const d1 = norm(st2[0] - st[0], st2[1] - st[1]);
        const cross = d0[0] * d1[1] - d0[1] * d1[0], dot = d0[0] * d1[0] + d0[1] * d1[1];
        const turn = dot > 0.7 ? 'straight' : cross > 0 ? 'right' : 'left';
        // lane discipline (keep left): left turns from the kerb lane, right turns from the centre lane
        if (strict) {
          if (lin.lanes > 1 && turn === 'left' && lin.laneIndex !== 0) continue;
          if (lin.lanes > 1 && turn === 'right' && lin.laneIndex !== lin.lanes - 1) continue;
          if (turn === 'straight' && lout.laneIndex !== Math.min(lin.laneIndex, lout.lanes - 1)) continue;
          if (turn !== 'straight' && lout.laneIndex !== (turn === 'left' ? 0 : lout.lanes - 1)) continue;
        } else if (cands.some((q) => q.lout.edge === lout.edge)) continue;   // (one lane of each road out)
        cands.push({ lout, turn, d1, st });
      }
      }
      // a road that just ends: turn round
      if (!cands.length) { const back = outs.find((l) => l.edge === lin.edge); if (back) cands.push({ lout: back, turn: 'uturn', d1: null, st: back.pts[0] }); }
      // the map's pieces not sharing a point where they meet (a one-way carriageway ending a few metres short of the
      // road it runs into): on into the nearest lane starting just ahead, roughly this way. With no way on, traffic
      // queued for good behind the first car to reach the end
      if (!cands.length) {
        let best = null;
        for (const o of this.lanesNear(end[0], end[1], 0, 30)) {
          if (o.edge === lin.edge || o.from === node || o.dead || apart(lin, o)) continue;
          const st = o.pts[0], st2 = o.pts[1], dd = hyp(st[0] - end[0], st[1] - end[1]);
          if (dd > 15) continue;
          const d1 = norm(st2[0] - st[0], st2[1] - st[1]), dot = d0[0] * d1[0] + d0[1] * d1[1];
          const ahead = dd < 0.5 ? 1 : (d0[0] * (st[0] - end[0]) + d0[1] * (st[1] - end[1])) / dd;
          if (dot < 0 || ahead < -0.2) continue;   // (not back the way it came, nor behind it)
          // (and on road all the way across: the nearest lane start can be another road's, behind a wall or a house)
          const turn = dot > 0.7 ? 'straight' : d0[0] * d1[1] - d0[1] * d1[0] > 0 ? 'right' : 'left', pts = conPts(end, d0, st, d1, turn);
          let on = true;
          for (let q = 1; q < pts.length && on; q++) for (const f of [0.5, 1]) on &&= !this.onAnyRoad || this.onAnyRoad(pts[q - 1][0] + (pts[q][0] - pts[q - 1][0]) * f, pts[q - 1][1] + (pts[q][1] - pts[q - 1][1]) * f);
          if (!on) continue;
          const score = dd - dot * 6;
          if (!best || score < best.score) best = { score, lout: o, d1, st, turn };
        }
        if (best) cands.push({ lout: best.lout, turn: best.turn, d1: best.d1, st: best.st, bridge: true });
      }
      for (const { lout, turn, d1, st, bridge } of cands) {
        const pts = conPts(end, d0, st, d1, turn);
        const con = new Path(pts, { kind: 'connector', node, turn, from: lin, to: lout, speed: turn === 'straight' ? lin.speed : turn === 'uturn' ? 4 : 7, axis: 'x' });
        if (bridge) con.bridge = true;
        con.next = [lout];
        lin.next.push(con);
      }
    }
  }

  // lanes with a point between rMin and rMax of (x, z), for spawning
  // (only the tiles the circle reaches, and 60 m on: a tile's lanes lie inside it, its roads cut at its edge. Every
  // tile two round was gone through - 25 tiles' lanes, ~50 000, for a pedestrian put on a street 200 m off: a
  // standing group's few at once, up to 60 ms)
  lanesNear(x, z, rMin, rMax) {
    const out = [], r = rMax + 60;
    const tx0 = Math.floor((-x - r) / TILE), tx1 = Math.floor((-x + r) / TILE), tz0 = Math.floor((z - r) / TILE), tz1 = Math.floor((z + r) / TILE);
    for (let tz = tz0; tz <= tz1; tz++) for (let tx = tx0; tx <= tx1; tx++) {
      const L = this.byTile.get(`${tx},${tz}`);
      if (!L) continue;
      for (const l of L) {
        const m = l.pts[Math.floor(l.pts.length / 2)], d = hyp(m[0] - x, m[1] - z);
        if (d > rMin - l.length / 2 && d < rMax + l.length / 2) out.push(l);
      }
    }
    return out;
  }

  // the lane a car at (x, z) going (fx, fz) is on: the nearest within maxD running within ~45 degrees of its way (or
  // minDot: the cosine allowed; no way given: the nearest either way). { lane, s, dist }
  laneAt(x, z, fx, fz, maxD = 12, minDot = 0.7) {
    let best = null, bd = maxD;
    const dir = fx || fz, tx = Math.floor(-x / TILE), tz = Math.floor(z / TILE);
    // (every lane any point of which can be that near: a lane's middle point by its points' count can be most of its
    // length from one end, where its points bunch round a bend - lanesNear allows for half a length)
    const cand = [];
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) for (const l of this.byTile.get(`${tx + dx},${tz + dz}`) || []) {
      const m = l.pts[Math.floor(l.pts.length / 2)];
      if (hyp(m[0] - x, m[1] - z) < maxD + l.length) cand.push(l);
    }
    for (const l of cand) {
      const P = l.pts;
      for (let i = 1; i < P.length; i++) {
        const dx = P[i][0] - P[i - 1][0], dz = P[i][1] - P[i - 1][1], L2 = dx * dx + dz * dz, L = Math.sqrt(L2);
        if (L < 0.01 || (dir && (dx * fx + dz * fz) / L < minDot)) continue;
        const t = Math.max(0, Math.min(1, ((x - P[i - 1][0]) * dx + (z - P[i - 1][1]) * dz) / L2));
        const d = hyp(P[i - 1][0] + dx * t - x, P[i - 1][1] + dz * t - z);
        if (d < bd) { bd = d; best = { lane: l, s: l.cum[i - 1] + L * t, dist: d }; }
      }
    }
    return best;
  }

  nearest(x, z, filter) {
    let best = null;
    const tmp = {};
    for (const l of this.lanesNear(x, z, 0, 300)) {
      if (filter && !filter(l)) continue;
      for (let i = 1; i < l.pts.length; i++) {
        const p0 = l.pts[i - 1], p1 = l.pts[i], dx = p1[0] - p0[0], dz = p1[1] - p0[1], len2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((x - p0[0]) * dx + (z - p0[1]) * dz) / len2));
        const px = p0[0] + dx * t, pz = p0[1] + dz * t, d = hyp(px - x, pz - z);
        if (!best || d < best.dist) { const s = l.cum[i - 1] + Math.sqrt(len2) * t; l.sample(s, tmp); best = { lane: l, s, x: px, z: pz, dx: tmp.dx, dz: tmp.dz, dist: d }; }
      }
    }
    return best;
  }
}
function box(l) { const b = [1e9, -1e9, 1e9, -1e9]; for (const [x, z] of l.pts) { b[0] = Math.min(b[0], x); b[1] = Math.max(b[1], x); b[2] = Math.min(b[2], z); b[3] = Math.max(b[3], z); } return b; }
