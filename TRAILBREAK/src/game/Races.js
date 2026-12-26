// Checkpoint races, as in Off-Road League: circuits of laps and point-to-point rallies along a map's trails, through
// numbered checkpoint arches; the screen shows the checkpoint (2/7), the lap and the clock. Each map lists its own
// (world/maps/, `races`, kept apart from its `events` so the ground they are built on stays as it was):
//
//   { id, kind: 'circuit', trail, laps, cps, ... }           laps of a loop trail, cps checkpoints a lap, then the line
//   { id, kind: 'circuit', via: [[x, z], ...], laps, cps }   laps through the via points by road and trail, and back
//   { id, kind: 'rally', trail, from?, to?, cps, ... }        along one trail (from and to: the points nearest)
//   { id, kind: 'rally', via: [[x, z], ...], cps, ... }       by road and trail through the via points (game/Route.js)
//   name, desc, r (how near a checkpoint's middle to cross it), par: { gold, silver, bronze } (s), prize (x the
//   events' money)
//
// They run on the events' machinery (game/Events.js, game/EventPlay.js: the start line, J, races with friends, medals,
// prize money), with their gates lines square to the course, crossed, or passed close by on a corner (near). Pure
// logic: runs in Node for the tests.
import { RouteGraph } from './Route.js';

const BACK = 7;                       // m behind a circuit's start-finish line to start from

/** The polyline's length, and the point and the direction at arc length s. */
function measure(pts) {
  const cum = [0];
  for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
  const at = (s) => {
    s = Math.max(0, Math.min(cum.at(-1), s));
    let k = 1;
    while (k < pts.length - 1 && cum[k] < s) k++;
    const l = cum[k] - cum[k - 1] || 1, t = (s - cum[k - 1]) / l;
    const [ax, az] = pts[k - 1], [bx, bz] = pts[k];
    return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, dx: (bx - ax) / l, dz: (bz - az) / l };
  };
  return { length: cum.at(-1), at };
}

/** A smoother direction at s: the chord over 10 m either side (a gate square to the course, not to one kink of it). */
function dirAt(m, s) {
  const a = m.at(s - 10), b = m.at(s + 10), l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  return [(b.x - a.x) / l, (b.z - a.z) / l];
}

/** The part of a trail between the points nearest `from` and `to` (default: all of it), in that order. */
function trailPart(points, from, to) {
  const near = (p) => { let bi = 0, bd = Infinity; points.forEach(([x, z], i) => { const d = Math.hypot(x - p[0], z - p[1]); if (d < bd) { bd = d; bi = i; } }); return bi; };
  const i0 = from ? near(from) : 0, i1 = to ? near(to) : points.length - 1;
  return i0 <= i1 ? points.slice(i0, i1 + 1) : points.slice(i1, i0 + 1).reverse();
}

/**
 * A course without the spurs its waypoints leave: one a few metres off its track had the line go out to it and back again
 * (on the High Pass, over the edge of the road). Where it turns back along itself, or overshoots a junction by a step, the
 * point it turned at goes, until it runs on; the first and the last stay where they are.
 */
export function noSpurs(line, most = 30) {
  const P = line.slice(), len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  for (let i = 1; i < P.length - 1;) {
    const [a, b, c] = [P[i - 1], P[i], P[i + 1]], u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]], lu = len(a, b), lv = len(b, c);
    const back = (u[0] * v[0] + u[1] * v[1]) < -0.5 * lu * lv;
    if (lu < 0.4) { P.splice(i, 1); i = Math.max(1, i - 1); continue; }
    if (!back) { i++; continue; }
    // (how far the way back lies on the way out: a spur's few metres go; a road driven up to its end and down again is the
    // course; and a hairpin's two legs, close as they come at its tip, lie beside each other, not on each other)
    const onWayOut = (p) => {
      for (let j = i, run = 0; j > 0 && run < most + 20; j--) {
        const [ax, az] = P[j - 1], [bx, bz] = P[j], l = len(P[j - 1], P[j]), t = l ? Math.min(1, Math.max(0, ((p[0] - ax) * (bx - ax) + (p[1] - az) * (bz - az)) / l / l)) : 0;
        if (Math.hypot(ax + (bx - ax) * t - p[0], az + (bz - az) * t - p[1]) < 1.2) return true;
        run += l;
      }
      return false;
    };
    let home = 0;
    for (let q = i + 1; q < P.length && home <= most && onWayOut(P[q]); q++) home += len(P[q - 1], P[q]);
    if (home > most || (!home && lu >= 3 && lv >= 3)) { i++; continue; }
    P.splice(i, 1); i = Math.max(1, i - 1);
  }
  return P;
}

/**
 * The races of a world, as events: { id, kind, name, desc, laps, start: { x, z, yaw }, gates: [{ x, z, y, r, dir, lap,
 * cp, finish }], line (the course to follow, laps and all), length (m, one lap), par, prize }.
 */
export function racesFor(world) {
  const M = world.map || world.data?.map, trails = world.data?.trails || [];
  let graph = null;
  const races = [];
  for (const spec of M?.races || []) {
    const { trail, via, from, to, laps: L, cps, r = 8, ...rest } = spec;
    let pts;
    if (via) {
      // (off the tracks at no price: past a track hard enough, open rock looked the quicker way)
      graph ||= new RouteGraph(trails, { hubs: world.hubs || [], sheer: world.sheer || M.sheer || 0, offroad: 60 });   // (the open world's town yards, world/OpenWorld.js)
      pts = [];
      // (each waypoint between the ends on the track it means, the nearest within 40 m: a few metres off one, the way to it left
      // the road before and went through the trees)
      const on = (p, k) => {
        if (spec.kind !== 'circuit' && (k === 0 || k === via.length - 1)) return p;
        let best = p, bd = 40; for (const t of trails) for (const q of t.points) { const x = q.x ?? q[0], z = q.z ?? q[1], d = Math.hypot(x - p[0], z - p[1]); if (d < bd) { bd = d; best = [x, z]; } } return best;
      };
      const at = via.map(on), stops = spec.kind === 'circuit' ? [...at, at[0]] : at;
      for (let k = 1; k < stops.length; k++) {
        const leg = graph.route(stops[k - 1][0], stops[k - 1][1], stops[k][0], stops[k][1]).points;
        // (each point once: where two legs meet, or two trails, the route repeats it, and a turn there reads as sharp)
        for (const p of leg) if (!pts.length || Math.hypot(p[0] - pts.at(-1)[0], p[1] - pts.at(-1)[1]) >= 0.5) pts.push(p);
      }
      // (and a point every few metres where a leg crosses a yard in one stride: the guide, and whoever follows it, go by them)
      pts = noSpurs(pts).flatMap((p, i, P) => { const q = P[i + 1], n = q ? Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 7) : 1; return Array.from({ length: Math.max(1, n) }, (_, k) => (k ? [p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n] : p)); });
    } else {
      const t = trails.find((q) => q.name === trail);
      if (!t) continue;
      pts = spec.kind === 'circuit' ? t.points.slice() : trailPart(t.points, from, to);
    }
    if (pts.length < 2) continue;
    const m = measure(pts), laps = spec.kind === 'circuit' ? Math.max(1, L || 1) : 1;
    const gates = [];
    for (let lap = 1; lap <= laps; lap++) {
      for (let c = 1; c <= cps + 1; c++) {
        // (a rally's finish a few metres short of the trail's end, so it is crossed before the trail runs out)
        const s = c === cps + 1 && spec.kind !== 'circuit' ? m.length - 4 : (c / (cps + 1)) * m.length, p = m.at(s);
        gates.push({ x: p.x, z: p.z, r, near: r, dir: dirAt(m, s), lap, cp: c, finish: c === cps + 1 });
      }
    }
    for (const g of gates) g.y = world.roadTop ? world.roadTop(g.x, g.z) : world.terrain(g.x, g.z);
    // the start: a circuit's grid just behind its line; a rally's at its first point, facing down the course
    const d0 = dirAt(m, 0);
    const start = spec.kind === 'circuit'
      ? { x: pts[0][0] - d0[0] * BACK, z: pts[0][1] - d0[1] * BACK, yaw: Math.atan2(d0[0], d0[1]) }
      : { x: pts[0][0], z: pts[0][1], yaw: Math.atan2(d0[0], d0[1]) };
    const line = [];
    for (let lap = 0; lap < laps; lap++) line.push(...(lap ? pts.slice(1) : pts));
    if (spec.kind === 'circuit') line.unshift([start.x, start.z]);
    races.push({ ...rest, kind: spec.kind, race: true, laps, cps, start, gates, line, length: m.length });
  }
  return races;
}
