// AIDriver: steering/throttle controller for police and racers. Pure-pursuit along a waypoint
// route with curvature-based speed planning, direct pursuit of a target when close, obstacle
// avoidance against traffic and unsticking (reverse & retry). Produces Vehicle.controls.
import { clamp, wrapAngle } from '../core/util.js';
// (not Math.hypot: a new boxed number every call)
const hyp = (a, b) => Math.sqrt(a * a + b * b);
const EMPTY = [], ARC = [0.4, 1, 1.8, 2.8, 4, 5.5, 7];

// the way a route runs over the `d` metres before point i (back) or after it: a lane's last metre or two can hook
// toward a junction's centre, and its last segment alone gave a corner the wrong lines
function runDir(P, i, back, d = 6) {
  const st = back ? -1 : 1;
  let j = i, len = 0;
  while (j + st >= 0 && j + st < P.length && len < d) { len += hyp(P[j + st][0] - P[j][0], P[j + st][1] - P[j][1]); j += st; }
  const k = back ? 1 : -1, dx = (P[i][0] - P[j][0]) * k, dz = (P[i][1] - P[j][1]) * k, l = hyp(dx, dz);
  return l > 0.01 ? [dx / l, dz / l] : null;
}

// a route's sharp corners rounded to arcs the car can steer round (radius R). Lanes meet at a junction a few metres
// apart at right angles - a turn of 3 or 4 m radius - and a car turning no tighter than 4.7 m at its lock ran wide
// off the road at a third of the junctions in a town. A corner split over two close points (one lane's end, the next
// one's start, across the junction; and a lane starting with a hook) is taken as the one corner where the lanes' lines
// meet. A bend drawn with many points is left alone: the steering follows those (made one corner, a bend of 15 m
// radius became a tight turn bulging off the road into a canal's parapet). An arc that cuts the corner of the kerb (a
// left turn's inside) swings out toward the road's middle until it stays on the road, as a driver swings out
export function roundCorners(points, R, onRoad = null, halfW = 0.9) {
  const P = points.map((q) => [q[0], q[1]]);
  const dir = (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = hyp(dx, dz) || 1; return [dx / l, dz / l]; };
  const turn = (u, w) => Math.atan2(u[0] * w[1] - u[1] * w[0], u[0] * w[0] + u[1] * w[1]);
  for (let i = 1; i < P.length - 2; i++) {
    // (a turn starting here; and the points after it within 8 m that, with it, turn tighter than the car could follow:
    // not a bend's points, nor a jog. Measured from this point's way in to the last one's way out: where the lanes
    // overlap, the next starting behind the last one's end, the hop between them turns back)
    const uIn = dir(P[i - 1], P[i]);
    if (Math.abs(turn(uIn, dir(P[i], P[i + 1]))) < 0.2) continue;
    const u = runDir(P, i, true);
    if (!u) continue;
    let J = -1, X = null;
    for (let j = i + 1, len = 0; j < P.length - 1; j++) {
      len += hyp(P[j][0] - P[j - 1][0], P[j][1] - P[j - 1][1]);
      if (len > 8) break;
      const tot = Math.abs(turn(uIn, dir(P[j], P[j + 1])));
      if (tot < 0.4 || len / tot > R * 0.5) continue;
      const w = runDir(P, j, false);
      if (!w) continue;
      const cr = u[0] * w[1] - u[1] * w[0];
      if (Math.abs(cr) < 0.35) continue;   // (near enough parallel: a jog, not a corner)
      // (where the lines meet: ahead of the one lane's end, behind the next one's start - or, where they overlap, along
      // it, short of its next point)
      const ex = P[j][0] - P[i][0], ez = P[j][1] - P[i][1];
      const s = (ex * w[1] - ez * w[0]) / cr, t = (ex * u[1] - ez * u[0]) / cr;   // (P[i] + u s = P[j] + w t)
      // (and up to 4 m back along the way in: the lane out starting 2 m behind the lane in's end, the lines met short
      // of it - left unmerged, the corner was rounded within that 2 m hook, and the car ran on past it into a pole)
      const segB = hyp(P[j + 1][0] - P[j][0], P[j + 1][1] - P[j][1]), segA = hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
      if (s < Math.max(-4, 0.5 - segA) || s > 8 || t < -8 || t > Math.min(8, segB - 1)) continue;
      J = j; X = [P[i][0] + u[0] * s, P[i][1] + u[1] * s];
    }
    if (J < 0) continue;
    P.splice(i, J - i + 1, X);
    i--;   // (and again from there: one corner made of more pieces than these)
  }
  // (the room before or after a corner: the run straight on through points that hardly turn, not just the next piece.
  // A route met a 100-degree junction turn by a 3.9 m hop in line with the lane before it, from one lane's end to the
  // next one's start: rounded within that hop, 2 m across, the car swung its nose a metre and a half off the road)
  // (all of it up to where a gentle bend starts, which isn't rounded; half of it up to a corner, whose own arc takes
  // the other half. A side road bending gently away from a junction left its turn half the room it had: rounded to
  // 3.9 m, tighter than the car could steer, and it ran wide off the road)
  const room = (i, back) => {
    let L = 0;
    for (let k = i; ;) {
      const k2 = back ? k - 1 : k + 1;
      L += hyp(P[k2][0] - P[k][0], P[k2][1] - P[k][1]);
      if (k2 <= 0 || k2 >= P.length - 1) return [L, 0.95];
      const t = Math.abs(turn(dir(P[k2 - 1], P[k2]), dir(P[k2], P[k2 + 1])));
      if (t >= 0.12) return [L, t < 0.5 ? 0.95 : 0.48];
      k = k2;
    }
  };
  // (the point `d` along the route from point i, back or on, and the index of the first point past it)
  const along = (i, d, back) => {
    for (let k = i, L = 0; ;) {
      const k2 = back ? k - 1 : k + 1;
      if (k2 < 0 || k2 > P.length - 1) return [[P[k][0], P[k][1]], k];
      const l = hyp(P[k2][0] - P[k][0], P[k2][1] - P[k][1]);
      if (L + l >= d) { const f = (d - L) / (l || 1); return [[P[k][0] + (P[k2][0] - P[k][0]) * f, P[k][1] + (P[k2][1] - P[k][1]) * f], k2]; }
      L += l; k = k2;
    }
  };
  const out = [P[0]];
  let skip = 0;
  for (let i = 1; i < P.length - 1; i++) {
    if (i < skip) continue;   // (inside the last corner's arc)
    const u = dir(P[i - 1], P[i]), w = dir(P[i], P[i + 1]), a = Math.abs(turn(u, w));
    // (a gentle turn is a bend, which the steering follows; a hairpin is left as it is)
    if (a < 0.5 || a > 2.6) { out.push(P[i]); continue; }
    const near = (k) => hyp(P[k][0] - P[i][0], P[k][1] - P[i][1]);
    const tn = Math.tan(a / 2);
    let bx = w[0] - u[0], bz = w[1] - u[1]; const bl = hyp(bx, bz); bx /= bl; bz /= bl;   // (into the turn)
    // the arc for a given tangent length, and how well it keeps to the road
    // (on the road with the car's width either side of it - on the inside, and what the steering cuts off a curve and
    // the rear wheels' running inside the front's; on the outside the front corner's swing - or moved across, out or
    // in, until it is: a car turning into a side street at the arc's exit swept its front corner into the end of a
    // compound wall at the street's mouth)
    const fit = (T) => {
      const r = T / tn;
      if (r < 1.5) return null;
      const cx = P[i][0] + bx * r / Math.cos(a / 2), cz = P[i][1] + bz * r / Math.cos(a / 2);
      const f0 = Math.atan2(P[i][1] - u[1] * T - cz, P[i][0] - u[0] * T - cx), f1 = Math.atan2(P[i][1] + w[1] * T - cz, P[i][0] + w[0] * T - cx);
      const df = wrapAngle(f1 - f0), m = Math.max(2, Math.ceil(a * r / 1.5));
      const arc = [];
      for (let k = 0; k <= m; k++) { const f = f0 + df * k / m; arc.push([cx + Math.cos(f) * r, cz + Math.sin(f) * r]); }
      let best = 0, fewest = 0, off = 0;
      if (onRoad) {
        fewest = Infinity;
        // (out to 4.6 m: an acute turn at a Y-junction's tip, moved out 3 m, still clipped the tip; the junction's
        // mouth had room for it)
        for (const e of [0, -0.5, 0.6, -1, 1.2, 1.8, 2.4, 3, 3.8, 4.6]) {
          let inner = 0, outer = 0;
          for (const [x, z] of arc) {
            const qx = x - bx * e, qz = z - bz * e, rx = (cx - x) / r, rz = (cz - z) / r;
            if (!onRoad(qx + rx * (halfW + 0.45), qz + rz * (halfW + 0.45))) inner++;
            if (!onRoad(qx - rx * (halfW + 0.4), qz - rz * (halfW + 0.4))) outer++;
          }
          const score = inner * 3 + outer * 2 + Math.abs(e) * 0.1;
          if (score < fewest) { fewest = score; best = e; off = inner + outer; }
          if (!inner && !outer) break;
        }
      }
      return { T, arc, best, fewest, off };
    };
    // (rounded as widely as the car needs where the road allows; within the pieces next to the corner where it doesn't.
    // Not an acute turn to the left, the kerb's side (keeping left): rounded that widely, its arc cut deep across the
    // inside of the corner, through the walls there. One to the right crosses the junction's open middle)
    // (unless the wide arc, moved out into the junction's mouth, keeps to the road all round: a 140-degree turn at a
    // Y-junction, too sharp for any arc within the corner, had the car shunting back and forth for 13 s)
    const [segIn, kIn] = room(i, true), [segOut, kOut] = room(i, false), acuteLeft = a > 1.9 && turn(u, w) < 0;
    let A = fit(Math.min(R * tn, segIn * kIn, segOut * kOut));
    if (acuteLeft && A?.off !== 0) A = null;
    // (the tighter arc only where the car can still drive it: R has a tenth to spare over its lock at junction pace, and
    // one rounded to 3.9 m, tighter than it can steer, it ran wide off the road at the end of)
    const T0 = Math.min(R * tn, near(i - 1) * 0.48, near(i + 1) * 0.48);
    if (!A || (T0 < A.T - 0.1 && T0 / tn > R / 1.17)) { const B = fit(T0); if (B && (!A || B.fewest < A.fewest)) { A = B; A.short = true; } }
    if (!A) { out.push(P[i]); continue; }
    const { T, arc, best } = A, sIn = A.short ? near(i - 1) : segIn, sOut = A.short ? near(i + 1) : segOut;
    // (moved across over the last few metres before it and the first few after, not the whole way from the corner
    // before: the slant over a 45 m straight ran a race's rival along the road's edge into a canal's parapet)
    const sw = Math.min(20, Math.max(5, Math.abs(best) * 7));
    const pre = best && sIn * 0.9 > T + sw ? T + sw : T, post = best && sOut * 0.9 > T + sw ? T + sw : T;
    // (where the move across starts and ends: that far along the route itself, on the lane - put that far along the
    // straight line out of the corner, 2 m off a lane bending gently away, it took a car to the road's edge and a
    // barrier)
    const preQ = pre > T ? along(i, pre, true) : null, postQ = post > T ? along(i, post, false) : null;
    // (the points it passes by - in line before or after it - go)
    if (preQ) { const by = new Set(P.slice(preQ[1] + 1, i)); while (out.length > 1 && by.has(out[out.length - 1])) out.pop(); }
    else while (out.length > 1 && (P[i][0] - out[out.length - 1][0]) * u[0] + (P[i][1] - out[out.length - 1][1]) * u[1] < pre - 0.05) out.pop();
    if (postQ) skip = postQ[1];
    else for (skip = i + 1; skip < P.length - 1 && (P[skip][0] - P[i][0]) * w[0] + (P[skip][1] - P[i][1]) * w[1] < post - 0.05; skip++);
    // (held to even where it doesn't keep to the road all round, however it's moved - a junction too tight for the
    // turn: steered for a point ahead there instead, cutting in, a car's inside rear corner went 0.6 m over the tip of
    // a Y-junction)
    if (preQ) out.push(preQ[0]);
    for (const [x, z] of arc) out.push([x - bx * best, z - bz * best]);
    if (postQ) out.push(postQ[0]);
  }
  out.push(P[P.length - 1]);
  return out;
}

// how fast something in the way is going: a traffic car knocked down or lying wrecked by what it's sliding at, not
// the speed along its lane it had before (a motorbike lying in the road kept the 5.6 m/s it was riding at, and the
// van you tail took it for one moving off and waited behind it a minute and a half)
const speedOf = (o) => o.state && o.state !== 'drive' && o.state !== 'parked' && o.s2 ? Math.sqrt(o.s2.vx * o.s2.vx + o.s2.vz * o.s2.vz) : (o.v ?? 0);

// two cars' outlines (middle, way, length, width) over each other
function over(ax, az, ay, al, aw, bx, bz, by, bl, bw) {
  const dx = bx - ax, dz = bz - az, r = (al + aw + bl + bw) / 2;
  if (Math.abs(dx) > r || Math.abs(dz) > r) return false;
  const afx = Math.sin(ay), afz = Math.cos(ay), bfx = Math.sin(by), bfz = Math.cos(by), c = Math.abs(afx * bfx + afz * bfz), n = Math.abs(afx * bfz - afz * bfx);
  return Math.abs(dx * afx + dz * afz) < (al + bl * c + bw * n) / 2 && Math.abs(dx * -afz + dz * afx) < (aw + bl * n + bw * c) / 2
    && Math.abs(dx * bfx + dz * bfz) < (bl + al * c + aw * n) / 2 && Math.abs(dx * -bfz + dz * bfx) < (bw + al * n + aw * c) / 2;
}

export class AIDriver {
  constructor(vehicle, opts = {}) {
    this.v = vehicle;
    this.route = [];        // [[x,z], ...]
    this.idx = 0;           // current segment index
    this.skill = opts.skill ?? 0.85;       // cornering aggressiveness (0.6 .. 1.1)
    this.maxSpeed = opts.maxSpeed ?? 80;
    this.stuckT = 0; this.reverseT = 0;
    this.target = null;     // {x, z, vx, vz} for direct pursuit
    this.mode = 'route';    // route | pursue | park
    this.powerScale = 1;
    this.avoid = 0;
    this.loop = false;
    // drives on through the route's end (a race's finish line) rather than pulling up there
    this.runOn = opts.runOn ?? false;
  }

  // a lorry or a bus takes a corner slower than a car (a quarter slower at 8 m long): its turning circle is wider and it
  // leans on its tyres sooner (an 8 m lorry took a 100-degree junction turn at a car's speed, ran wide onto the verge
  // and into a wall)
  get bulkK() { return 1 - 0.3 * clamp(((this.v?.p?.length || 4.5) - 4.6) / 4, 0, 1); }

  // the tightest turn the car makes at junction pace, with a little room: its wheelbase over the tangent of the
  // steering lock it has there
  get turnR() { const p = this.v?.p || {}; return (p.wheelBase || 2.6) / Math.tan((p.steeringAngle || 0.56) * 0.86) * 1.1; }

  // (Kerala's routes are the lanes themselves, keep-left: followed as they are, the junctions' corners rounded to
  // what the car can steer. A road's centre line elsewhere: driven on its right-hand side, an offset polyline)
  setRoute(points, loop = false, offset = this.laneOffset ?? (this.v?.physics?.world?.kerala ? 0 : 2.6)) {
    const W = this.v?.physics?.world;
    this.raw = points; this.offset = offset;
    if (W?.kerala && points.length > 2) points = roundCorners(points, this.turnR, (x, z) => W.onCarriageway(x, z), (this.v?.p?.width || 1.8) / 2);
    // drive on the right-hand side of the road (offset polyline), not on the center line
    if (offset && points.length > 1) {
      const out = [];
      for (let i = 0; i < points.length; i++) {
        const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
        const dx = b[0] - a[0], dz = b[1] - a[1], l = hyp(dx, dz) || 1;
        out.push([points[i][0] - dz / l * offset, points[i][1] + dx / l * offset]);
      }
      points = out;
    }
    // (a point on top of the last one dropped: a piece of no length has no way, and followed, it read as a sharp kink)
    points = points.filter((q, i) => !i || hyp(q[0] - points[i - 1][0], q[1] - points[i - 1][1]) > 0.05);
    this.route = points; this.idx = 0; this.loop = loop; this.mode = 'route';
    // on from the piece of the route beside the car, running its way, within the route's first 60 m (one begun at a
    // junction behind it, on the road it's on: not back to that junction first). And from the start when there's none:
    // skipping every point behind it, one that turned round first had the car head for its 21st point, 50 m off
    // across the corner, into a barrier
    const s = this.v.state;
    const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw);
    if (!loop) {
      let best = 0, bd = Infinity;
      for (let i = 0, len = 0; i < points.length - 1 && len < 60; i++) {
        const a = points[i], b = points[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], L = hyp(dx, dz) || 1e-6;
        const t = clamp(((s.x - a[0]) * dx + (s.z - a[1]) * dz) / (L * L), 0, 1), d = hyp(s.x - a[0] - dx * t, s.z - a[1] - dz * t);
        if ((dx * fx + dz * fz) / L > 0.3 && d < bd - 0.01) { bd = d; best = i; }
        len += L;
      }
      if (bd < 8) this.idx = best;
    }
  }

  // more route on the end of this one (a cruise's next leg, starting where this one ends): the corner where they join
  // planned for and braked for like any other (handed a new route at the last one's end, a sharp turn met there at
  // 58 km/h ran a car off the road into a house's wall)
  extendRoute(points) {
    const raw = this.raw, s = this.v.state;
    if (!raw?.length || this.loop || this.mode !== 'route') { this.setRoute(points, false, this.offset); return; }
    // (from two points before the car's nearest: the corner it's in rounded as it was)
    let j = 0, bd = Infinity;
    for (let i = 0; i < raw.length; i++) { const d = (raw[i][0] - s.x) ** 2 + (raw[i][1] - s.z) ** 2; if (d < bd) { bd = d; j = i; } }
    const keep = raw.slice(Math.max(0, j - 2)), last = keep[keep.length - 1];
    this.setRoute([...keep, ...(hyp(points[0][0] - last[0], points[0][1] - last[1]) < 0.5 ? points.slice(1) : points)], false, this.offset);
  }

  // the distance left along the route to its end (counted up to `cap`)
  remaining(cap = Infinity) {
    const r = this.route, s = this.v.state;
    if (this.loop) return Infinity;
    if (!r.length) return 0;
    if (this.idx >= r.length - 1) return hyp(r[r.length - 1][0] - s.x, r[r.length - 1][1] - s.z);
    let d = hyp(r[this.idx + 1][0] - s.x, r[this.idx + 1][1] - s.z);
    for (let i = this.idx + 1; i < r.length - 1 && d < cap; i++) d += hyp(r[i + 1][0] - r[i][0], r[i + 1][1] - r[i][1]);
    return d;
  }

  // progress helper: index of nearest segment ahead
  _advanceIndex(x, z) {
    const r = this.route;
    while (this.idx < r.length - 1) {
      const a = r[this.idx], b = r[this.idx + 1];
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const t = ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1);
      // past the segment's end, or round a corner beside its point (within 5 m of a sharp one, or nearer the next
      // segment than this one): on to the next, so the car doesn't keep circling for a point it has already passed
      // (not 5 m short of every point: along a curve drawn with points 1.4 m apart it ran 3 or 4 points ahead of
      // itself, steered for a point further on than meant, and cut a junction's rounded corner by 1.4 m)
      let next = t > 1;
      if (!next && this.idx < r.length - 2) {
        const c = r[this.idx + 2], ex = c[0] - b[0], ez = c[1] - b[1], u = clamp(((x - b[0]) * ex + (z - b[1]) * ez) / (ex * ex + ez * ez || 1), 0, 1);
        const tt = clamp(t, 0, 1), dThis = hyp(a[0] + dx * tt - x, a[1] + dz * tt - z), dNext = hyp(b[0] + ex * u - x, b[1] + ez * u - z);
        const sharp = Math.abs(wrapAngle(Math.atan2(ex, ez) - Math.atan2(dx, dz))) > 0.5;
        next = (sharp && hyp(b[0] - x, b[1] - z) < 5) || (t > 0.5 && dNext < dThis - 0.5);
      }
      if (next) this.idx++; else break;
    }
    if (this.loop && this.idx >= r.length - 1) this.idx = 0;
  }

  _lookahead(x, z, dist) {
    const r = this.route;
    let i = this.idx;
    let px = x, pz = z;
    // project onto current segment
    if (i < r.length - 1) {
      const a = r[i], b = r[i + 1];
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const L2 = dx * dx + dz * dz || 1;
      const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / L2, 0, 1);
      px = a[0] + dx * t; pz = a[1] + dz * t;
    }
    let rem = dist;
    while (i < r.length - 1) {
      const b = r[i + 1];
      const d = hyp(b[0] - px, b[1] - pz);
      if (d >= rem) return [px + (b[0] - px) / d * rem, pz + (b[1] - pz) / d * rem];
      rem -= d; px = b[0]; pz = b[1]; i++;
      if (this.loop && i >= r.length - 1) i = 0;
    }
    return r.length ? r[r.length - 1] : [x, z];
  }

  // following the route itself: the steering that keeps the car on it from where it is - the route's turning a moment
  // ahead (the steering's lag) as a wheel angle, the car's heading off the route's, and the distance off it. Each point
  // of the route turns it evenly over a stretch about it: half the pieces either side at most (an arc's points 1.5 m
  // apart, its curvature), and no longer than the turn needs (15 m a radian: a kink between long straights a gentle
  // bend, and an arc's first point at the end of a straight not the whole of its second half). Measured from the
  // nearest place on the route, on the piece the car is on, one or two on or a few back (a car inside a junction's arc
  // is nearer the next piece before it's past this one's end; and the rear axle trails the car's middle).
  // All of it for the one place on the car that goes the way it points: the middle of the rear axle (nearer the
  // middle of the car at speed, the rear tyres slipping out a little). The middle itself runs inside the way it
  // points round a bend - steered on its heading it settled 0.6 m inside a junction's arc - and steered on the way it
  // was going, at an arc's end the still-turned wheel had it going along the straight while it pointed 13 degrees
  // short of it: the wheel came straight, it set off along its nose, 0.4 m wide across the lane, into the corner of a
  // building. The rear axle on the arc, the car points along the straight as it comes to it
  _track(speed) {
    const s = this.v.state, r = this.route, n = r.length, p = this.v.p || {};
    const seg = (i) => hyp(r[i + 1][0] - r[i][0], r[i + 1][1] - r[i][1]) || 1e-6;
    const hd = (i) => Math.atan2(r[i + 1][0] - r[i][0], r[i + 1][1] - r[i][1]);
    // (point j's turn, and the stretch before and after it the turn is spread over)
    const vtx = (j) => { const tau = wrapAngle(hd(j) - hd(j - 1)), half = Math.max(0.75, Math.abs(tau) * 7.5); return [tau, Math.min(seg(j - 1) / 2, half), Math.min(seg(j) / 2, half)]; };
    const sk = clamp(speed / 55, 0, 1), lock = (p.steeringAngle || 0.56) * (1 - 0.66 * sk * (2 - sk)), wb = p.wheelBase || 2.6;   // (as the physics allows)
    const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), back = s.vx * fx + s.vz * fz < -0.5;
    const arm = back ? 0 : Math.max(0, (p.b ?? wb / 2) - speed * speed / 150), X = s.x - fx * arm, Z = s.z - fz * arm;
    let bi = -1, bt = 0, bd = Infinity, e = 0;
    for (let i = Math.max(0, this.idx - 3); i <= Math.min(n - 2, this.idx + 2); i++) {
      const a = r[i], dx = r[i + 1][0] - a[0], dz = r[i + 1][1] - a[1], L = seg(i), t = clamp(((X - a[0]) * dx + (Z - a[1]) * dz) / L, 0, L);
      const d = hyp(X - a[0] - dx / L * t, Z - a[1] - dz / L * t);
      if (d < bd - 1e-3) { bd = d; bi = i; bt = t; e = ((X - a[0]) * -dz + (Z - a[1]) * dx) / L; }   // (+: right of it)
    }
    if (bi < 0) return 0;
    const Li = seg(bi);
    let h = hd(bi);
    if (bi > 0) { const [tau, l, rr] = vtx(bi); if (bt < rr) h = hd(bi - 1) + tau * (bt + l) / (l + rr); }
    if (bi < n - 2) { const [tau, l, rr] = vtx(bi + 1); if (bt > Li - l) h = hd(bi) + tau * (bt - Li + l) / (l + rr); }
    // (the curvature `dp` on: that of the point whose stretch it falls in, if any; and the most over the next few metres)
    const dp = 0.2 + speed * 0.08, ahead = 3 + arm + speed * 0.5;
    let k = 0, kMax = 0;
    for (let j = Math.max(1, bi), cum = j === bi ? -bt : Li - bt; j < n - 1 && cum - 30 < ahead; cum += seg(j), j++) {
      const [tau, l, rr] = vtx(j), kj = tau / Math.max(0.3, l + rr);
      if (dp >= cum - l && dp <= cum + rr) k = kj;
      // (nor a sharp corner left unrounded - too tight for any arc: spread into a curve, it ran across the grass
      // inside a Y-junction)
      if (cum + rr > 0 && cum - l < ahead) kMax = Math.max(kMax, Math.abs(tau) > 0.6 ? Infinity : Math.abs(kj));
    }
    const delta = Math.atan(wb * k) + wrapAngle(h - s.yaw) + Math.atan(1.5 * e / (speed + 1));
    // (a route tighter than the car can steer - an acute turn rounded as tight as the corner allows - isn't followed
    // to the letter: the point ahead steered for cuts in early, as it must. Followed, the car turned in late, at its
    // lock, and ran wide over the far side of a Y-junction)
    const kCar = Math.tan(lock) / wb;
    this._trackW = clamp((1.2 * kCar - kMax) / (0.2 * kCar), 0, 1);
    return clamp(-delta / lock, -1, 1);
  }

  // the turning of the route over the next `dist` metres from the car (signed, summed: a lane-change wiggle cancels
  // out) and the length it is spread over
  _bendAhead(x, z, dist) {
    const r = this.route;
    let i = this.idx, len = 0, sum = 0, px = x, pz = z;
    while (i < r.length - 2 && len < dist) {
      const a = r[i], b = r[i + 1], c = r[i + 2];
      len += hyp(b[0] - px, b[1] - pz); px = b[0]; pz = b[1];
      if (len > dist) break;
      sum += wrapAngle(Math.atan2(c[0] - b[0], c[1] - b[1]) - Math.atan2(b[0] - a[0], b[1] - a[1]));
      i++;
    }
    return { a: Math.abs(sum), s: sum, len: Math.max(2, Math.min(len, dist)) };
  }

  // max heading change over the next `dist` meters (corner severity). A corner drawn with several close points
  // (a junction turn on lane points) is one corner: the turning within any 20 m is added up (signed: an S-bend
  // or a lane-change wiggle cancels out)
  _cornerAhead(dist) {
    const r = this.route, turns = [], s = this.v.state;
    let i = this.idx, travelled = 0;
    while (i < r.length - 2 && travelled < dist + 20) {
      const a = r[i], b = r[i + 1], c = r[i + 2];
      const h1 = Math.atan2(b[0] - a[0], b[1] - a[1]), h2 = Math.atan2(c[0] - b[0], c[1] - b[1]);
      // (distances from the car, not from the start of the segment it's on)
      travelled += i === this.idx ? hyp(b[0] - s.x, b[1] - s.z) : hyp(b[0] - a[0], b[1] - a[1]);
      turns.push([travelled, wrapAngle(h2 - h1)]);
      i++;
      if (this.loop && i >= r.length - 2) break;
    }
    // and how fast it can be taken: its radius is the length the turning is spread over (8 m at least) divided
    // by the angle, the speed what the tyres hold round that radius. Of the corners ahead, the one that needs
    // the most braking from here
    let maxTurn = 0, turnDist = dist, vc = Infinity, need = -Infinity;
    for (let j = 0; j < turns.length; j++) {
      if (turns[j][0] > dist) break;
      let sum = 0, span = 0, rT = Infinity;
      for (let k = j, n = 1; k < turns.length && turns[k][0] - turns[j][0] <= 20; k++, n++) {
        sum += turns[k][1]; span = turns[k][0] - turns[j][0];
        // (and the tightest stretch of it 6 m long or more, each point's turning spread over the gap to the next)
        if (n > 1 && span * n / (n - 1) >= 6) rT = Math.min(rT, span * n / (n - 1) / Math.max(0.2, Math.abs(sum)));
      }
      const a = Math.min(Math.PI, Math.abs(sum));
      // (and a sharp corner at one point on its own: two sharp opposite corners close together - a jog through a
      // junction - cancelled out in the sum, and the car came at the first one at 55 km/h)
      const a1 = Math.min(Math.PI, Math.abs(turns[j][1]));
      if (a < 0.2 && a1 < 0.35) continue;
      // (a junction's turn as slow as its tightest part needs, on less of the tyres' grip the tighter it is: the steering
      // takes time to wind on. Its speed from the whole 20 m it turns over, the lane's bending on after the turn's arc
      // too, a 5.5 m radius turn into a side road was taken at 21 km/h, on the tyres' limit, and the car ran wide)
      const vT = a >= 1 && rT < 12 ? Math.sqrt(5 * this.skill * clamp(rT / 10, 0.6, 1) * rT) : Infinity;
      // (a tight junction turn at walking pace: the steering lock is less at speed)
      const v = (Math.min(a >= 0.2 ? Math.sqrt(5 * this.skill * Math.max(6, span) / a) : Infinity, a1 >= 0.35 ? Math.sqrt(5 * this.skill * 6 / a1) : Infinity, vT) + 0.5) * this.bulkK;
      const n = -(2 * 5.5 * Math.max(0, turns[j][0] - 8) + v * v);
      if (Math.max(a, a1) > maxTurn) maxTurn = Math.max(a, a1);
      if (n > need) { need = n; vc = v; turnDist = turns[j][0]; }
    }
    return { turn: maxTurn, dist: turnDist, vc };
  }

  // how far to the side of the route's line a point is (+: its right, (-dz, dx)), off the piece of it nearest the
  // point - or undefined, none of the next stretch within 6 m
  _routeLat(x, z) {
    const R = this.route; let best = 36, lat;
    for (let i = Math.max(0, this.idx - 2), e = Math.min(R.length - 1, this.idx + 40); i < e; i++) {
      const a = R[i], b = R[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz;
      if (!L2) continue;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L2));
      const px = a[0] + dx * t - x, pz = a[1] + dz * t - z, d2 = px * px + pz * pz;
      if (d2 < best) { best = d2; lat = ((x - a[0]) * -dz + (z - a[1]) * dx) / Math.sqrt(L2); }
    }
    return lat;
  }

  // where off the route's line to go by one standing at the kerb (+: to the right): its outer side cleared by 0.45 m
  // (and more after backing off from it once). Taken off the route's line, not from where it is seen from: from 18 m
  // back with the car's nose a few degrees off the lane, it read as a metre further over than it is, the van you tail
  // went out 3 cm, crept along its side and stood against it, backing off and at it again for good
  _passFor(o, lat, eR) {
    const lr = this._routeLat(o.x, o.z), L = lr === undefined ? lat + eR : lr;
    const side = Math.abs(L) > 0.3 ? -Math.sign(L) : -Math.sign(lat) || 1;
    return side * Math.max(0.1, (o.spec?.w ?? 1.8) / 2 + (this.v.p?.width || 1.8) / 2 + 0.45 + (this.passExtra || 0) - Math.abs(L));
  }

  // room to go by one standing at the kerb (P: how far off the route's line to the right it goes by): the road out
  // there from here to past it, the car's outer side kept to the tarmac, and nothing on that line coming the other way.
  // Looked at along the route, out to the side by P (along the car's nose, angled on a bend, the points fell off the
  // road whichever side it went, and a car waited behind a parked one for good with nothing coming)
  _roomBy(o, P, ahead, obstacles, out = false) {
    const s = this.v.state, W = this.v.physics.world, myW = (this.v.p?.width || 1.8) / 2, past = ahead + (o.spec?.l ?? 4.4) / 2 + 2;
    let fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), ox = s.x, oz = s.z;
    for (let k = 0; k < 4; k++) {
      const d = k === 0 ? 0 : k === 1 ? ahead * 0.5 : k === 2 ? ahead : past;
      const p0 = this._lookahead(s.x, s.z, d), p1 = this._lookahead(s.x, s.z, d + 1.5);
      let ux = p1[0] - p0[0], uz = p1[1] - p0[1]; const L = Math.sqrt(ux * ux + uz * uz);
      if (L > 0.5) { ux /= L; uz /= L; } else { ux = fx; uz = fz; }   // (past the route's end: on as it was going)
      const x = p0[0] - uz * P, z = p0[1] + ux * P;
      if (k === 0) { ox = x; oz = z; } else if (!W.onCarriageway(x, z, 0.3 - myW)) {
        // (a narrow lane with a car left standing in it: waited behind it a while, by with two wheels on the verge, where
        // there's nothing in the way there)
        // (one in a race doesn't wait)
        if (!(this.runOn || (this.passWait || 0) > 8) || !W.onCarriageway(x, z, (this.runOn ? 1.6 : 1.2) - myW) || this._solidAt(x, z, myW + 0.15)) return false;
      }
      if (k === 2) { fx = ux; fz = uz; }   // (what's on that line, judged along the way the route goes by it)
    }
    for (const q of obstacles) {
      if (q === o) continue;
      const dx = q.x - ox, dz = q.z - oz, a = dx * fx + dz * fz, l = Math.abs(-dx * fz + dz * fx), qh = (q.spec?.l ?? 4.4) / 2;
      // (anything standing on that line beside it - a bus stopped the other way: out round the parked car, the car
      // only stopped against the bus instead, the road between them taken)
      if (a > -qh && a < past + qh && l < (q.spec?.w ?? 1.8) / 2 + myW + 0.25) return false;
      // (and nothing coming within 40 m past it - 15 once it's waited 8 s: in a stream of traffic the van you tail waited
      // over a minute behind a parked car for a 40 m gap; what's coming slows for a car out in its way, as in Kerala. Nor
      // 40 once it's half way out: given up there, it stood in the way of what was coming, which stood in its)
      if (!(speedOf(q) > 0.5) || a < -5 || a > past + (out || this.runOn || (this.passWait || 0) > 8 ? 15 : 40) || l > 3) continue;
      if (Math.sin(q.yaw) * fx + Math.cos(q.yaw) * fz < -0.5) return false;
    }
    return true;
  }

  // something built, or a pole or a tree, within r of there
  _solidAt(x, z, r) {
    for (const k of this.v.physics.world.collision?.query(x - r, z - r, x + r, z + r, (this._sq ||= [])) || EMPTY) {
      if (k.off || (k.h ?? 9) < 0.25) continue;
      const dx = x - k.cx, dz = z - k.cz; if (Math.abs(dx * k.cos - dz * k.sin) < k.hx + r && Math.abs(dx * k.sin + dz * k.cos) < k.hz + r) return true;
    }
    return false;
  }

  // going out round one standing at the kerb: up to its back only as fast as it can stop by it, till out far enough
  // to clear it by a quarter of a metre (half way out, at 6 m/s, it clipped the parked car's corner). A crawl, not a
  // stop: it has to keep going to get out
  _outBy(o, ahead, lat, myL, myW) {
    const clr = Math.abs(lat) - (o.spec?.w ?? 1.8) / 2 - myW;
    if (clr >= 0.25) return Infinity;
    const gap = ahead - (myL + (o.spec?.l ?? 4.4)) / 2 - 1;
    return Math.max(0.8, Math.sqrt(2 * 2 * Math.max(0, gap)));
  }

  // how far off the route's line one stands, `ahead` on along it, and how much it faces along it there (1: the same way,
  // -1: the other). null: past the route's end
  _along(o, ahead) {
    const s = this.v.state, p0 = this._lookahead(s.x, s.z, ahead - 0.75), p1 = this._lookahead(s.x, s.z, ahead + 0.75);
    const ux = p1[0] - p0[0], uz = p1[1] - p0[1], L = Math.sqrt(ux * ux + uz * uz);
    if (L < 0.5 || o.yaw === undefined) return null;
    return [(-(o.x - p0[0]) * uz + (o.z - p0[1]) * ux) / L, (Math.sin(o.yaw) * ux + Math.cos(o.yaw) * uz) / L];
  }

  // the room to stop short of a car crossing this one's way (Infinity: none, or the two won't meet): one more than 40
  // degrees across the route where it comes to it, by how far across that its length reaches, standing there or - at the
  // speed it's going, or slowing - there when this one gets there. (Looked at by its width off this car's nose, an auto
  // crossing a junction was well clear till its front was in the way: patrol cars and street racers in Kannur drove
  // into the side of one every other minute, at 35-50 km/h)
  _crossing(o, speed, myL, myW) {
    if (o.yaw === undefined || !o.spec || o.parked) return Infinity;
    const s = this.v.state, dx = o.x - s.x, dz = o.z - s.z, reach = 10 + speed * 2.2;
    if (Math.abs(dx) > reach + 12 || Math.abs(dz) > reach + 12) return Infinity;
    const ahead = dx * Math.sin(s.yaw) + dz * Math.cos(s.yaw);
    if (ahead < 2 || ahead > reach) return Infinity;
    const p0 = this._lookahead(s.x, s.z, ahead), p1 = this._lookahead(s.x, s.z, ahead + 1.5);
    let ux = p1[0] - p0[0], uz = p1[1] - p0[1]; const L = Math.sqrt(ux * ux + uz * uz);
    if (L < 0.5) return Infinity;   // (past the route's end)
    ux /= L; uz /= L;
    const ofx = Math.sin(o.yaw), ofz = Math.cos(o.yaw), cos = Math.abs(ofx * ux + ofz * uz);
    if (cos > 0.76) return Infinity;
    const sin = Math.sqrt(1 - cos * cos), half = (o.spec.w * cos + o.spec.l * sin) / 2 + myW + 0.3, deep = (o.spec.l * cos + o.spec.w * sin) / 2;
    const lat = -(o.x - p0[0]) * uz + (o.z - p0[1]) * ux, v = o.state === 'drive' ? o.v || 0 : 0, way = -ofx * uz + ofz * ux;
    // (how far it gets in t seconds: braking, no further than where it stops)
    const acc = Math.min(0, o.acc || 0), go = (t) => { const T = acc < -0.3 ? Math.min(t, v / -acc) : t; return lat + way * (v * T + (acc < -0.3 ? 0.5 * acc * T * T : 0)); };
    const sp = Math.max(speed, 2.5), a = go(Math.max(0, (ahead - myL / 2 - deep - 1) / sp)), b = go((ahead + myL / 2 + deep + 1) / sp);
    // (and one in the way now, or that would be if it braked: it may, for this one. An auto that would have been by in
    // good time saw the patrol car coming and stopped, right across its way)
    if (a * b > 0 && Math.min(Math.abs(a), Math.abs(b)) > half && Math.abs(lat) > half && Math.abs(lat + way * v * v / 8) > half) return Infinity;
    return ahead - myL / 2 - deep - 1.5;
  }

  // room to move ds metres on (dir 1) or back (-1) turning its nose to `side` (+: yaw growing; 0 straight, 1 full lock):
  // the car's outline there clear of the others' by 10 cm - or, of one it's that close to already, moving away from it.
  // (Turning round in the road, or backing off with the wheel over, a patrol car swung its nose or tail into whatever
  // stood beside it)
  _free(obstacles, dir, side, ds = 1, look = true) {
    const s = this.v.state, p = this.v.p || {}, arm = (p.wheelBase || 2.6) / 2, l = (p.length || 4.4) + 0.2, w = (p.width || 1.8) + 0.2;
    const y1 = s.yaw + side * ds / (this.turnR / 1.1), ym = (s.yaw + y1) / 2;
    const x1 = s.x - Math.sin(s.yaw) * arm + Math.sin(ym) * dir * ds + Math.sin(y1) * arm, z1 = s.z - Math.cos(s.yaw) * arm + Math.cos(ym) * dir * ds + Math.cos(y1) * arm;
    const hit = (q) => {
      if (!q || q.yaw === undefined || Math.abs(q.x - s.x) > 14 || Math.abs(q.z - s.z) > 14) return false;
      const ql = q.spec?.l ?? 4.4, qw = q.spec?.w ?? 1.8;
      if (!over(x1, z1, y1, l, w, q.x, q.z, q.yaw, ql, qw)) return false;
      if (over(s.x, s.z, s.yaw, l, w, q.x, q.z, q.yaw, ql, qw) && hyp(q.x - x1, q.z - z1) >= hyp(q.x - s.x, q.z - s.z)) return false;
      this._hitLat = -(q.x - s.x) * Math.cos(s.yaw) + (q.z - s.z) * Math.sin(s.yaw);
      return true;
    };
    // (nor out across the way of one coming, 2.5 s off or less: a patrol car turning round in the road backed out in
    // front of a car doing 32 km/h. Across it already, on: it's the quickest way out of it)
    const across = (q) => {
      const v = speedOf(q); if (!(v > 2) || q.yaw === undefined) return false;
      const qx = Math.sin(q.yaw), qz = Math.cos(q.yaw), al = (s.x - q.x) * qx + (s.z - q.z) * qz;
      if (al < 0 || al > v * 2.5 + 5) return false;
      const side = (x, z, y) => { const n = Math.abs(Math.sin(y) * qz - Math.cos(y) * qx), c = Math.abs(Math.sin(y) * qx + Math.cos(y) * qz); return Math.abs(-(x - q.x) * qz + (z - q.z) * qx) - (l * n + w * c + (q.spec?.w ?? 1.8)) / 2; };
      const now = side(s.x, s.z, s.yaw), then = side(x1, z1, y1);
      return now > 0 && then < now && then < 0.3;
    };
    for (const o of obstacles) if (hit(o) || (look && across(o))) return false;
    for (const o of this.alsoAvoid || EMPTY) if (hit(o)) return false;
    return true;
  }

  // stopped for want of room: since when, and where (see update)
  _noRoom() {
    if (!(this.nearS > 0)) { this.nearS = 1e-3; this.nearAt = [this.v.state.x, this.v.state.z]; }
    this.nearHit = 3;
  }

  // nothing within d behind, on the car's line: the obstacles given, and alsoAvoid (the player's car)
  _clearBehind(obstacles, d) {
    const s = this.v.state, fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), myW = (this.v.p?.width || 1.8) / 2;
    for (const q of [...obstacles, ...(this.alsoAvoid || [])]) {
      if (!q) continue;
      const dx = q.x - s.x, dz = q.z - s.z, a = -(dx * fx + dz * fz), l = Math.abs(-dx * fz + dz * fx);
      if (a > 0 && a < d + (q.spec?.l ?? 4.4) / 2 && l < (q.spec?.w ?? 1.8) / 2 + myW + 0.5) return false;
    }
    return true;
  }

  update(dt, obstacles = []) { this._drive(dt, obstacles); this._people(); }
  // For people everybody brakes, siren or not: whoever is or will be where this one's body goes in the next seconds, on the bend it's on. AIDriver.folk: who's on the road (Game._roadFolk), set by the game.
  // (The fire engine, the police and the racers knew of vehicles only: a fire engine on its way to a crash went over the woman lying there)
  _people() {
    const L = AIDriver.folk?.(), v = this.v, s = v.state, c = v.controls, P = v.physics?.p || {}; this.forWhom = null; if (!L?.length || c.handbrake && hyp(s.vx, s.vz) < 0.3) return;
    const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), along = s.vx * fx + s.vz * fz, back = along < -0.4 || (Math.abs(along) < 0.4 && c.brake > 0.1 && !(c.throttle > 0)), sp = Math.max(Math.abs(along), 1.2), w = (P.width || 1.9) / 2 + 0.42, l = (P.length || 4.5) / 2, yr = clamp(s.yawRate || 0, -1.2, 1.2), far = 8 + sp * sp / 9; let near = Infinity;
    for (const q of L) { const dx = q.x - s.x, dz = q.z - s.z; if (Math.abs(dx) > far + l || Math.abs(dz) > far + l) continue; let x = s.x, z = s.z, yaw = s.yaw, d = 0; const m = Math.max(0, (Math.max(q.w || 0.5, q.l || 0.5) - 0.5) / 2);
      for (let t = 0; t <= 3 && d < far; t += 0.15) { const ux = Math.sin(yaw), uz = Math.cos(yaw), k = Math.min(t, 1.6), ex = q.x + (q.vx || 0) * k - x, ez = q.z + (q.vz || 0) * k - z, a = Math.abs(ex * uz - ez * ux), b = (ex * ux + ez * uz) * (back ? -1 : 1); if (a < w + m && b > 0 && b < l + 0.5 + m) { if (d < near) { near = d; this.forWhom = q; } break; } yaw += yr * 0.15; x += ux * (back ? -sp : sp) * 0.15; z += uz * (back ? -sp : sp) * 0.15; d += sp * 0.15; } }
    if (near === Infinity) return; const room = Math.max(0.15, near - 1.1), need = along * along / (2 * room); if (Math.abs(along) < 0.7) { c.throttle = 0; c.brake = 0; c.handbrake = 1; c.nitro = false; this.waits = (this.waits || 0) + 1; return; } if (need > 1.1 || near < 2.2) { c.nitro = false; if (back) { c.brake = 0; c.throttle = clamp(need / 6, 0.35, 1); } else { c.throttle = 0; c.brake = clamp(need / 7, 0.25, 1); } }
  }
  _drive(dt, obstacles = []) {
    const v = this.v, s = v.state, c = v.controls;
    const speed = hyp(s.vx, s.vz);
    // (standing still on the handbrake: the brake held at a standstill is reverse gear, and the car backed away)
    if (this.mode === 'park') { c.throttle = 0; c.brake = speed > 0.6 ? 1 : 0; c.steer = 0; c.handbrake = 1; c.nitro = false; return; }
    let tx, tz, targetSpeed = this.maxSpeed;
    if (this.mode === 'pursue' && this.target) {
      const t = this.target;
      const d = hyp(t.x - s.x, t.z - s.z);
      const lead = clamp(d / 40, 0, 1.2);
      tx = t.x + (t.vx || 0) * lead; tz = t.z + (t.vz || 0) * lead;
      // (closing on them no faster than it can slow back to their pace in the room left: at 166 km/h 90 m off, a police
      // car couldn't follow the player's turn and went on into a building)
      targetSpeed = Math.min(this.maxSpeed, Math.max(hyp(t.vx || 0, t.vz || 0) + 4, 8) + 0.25 * Math.max(0, d - 12));
    } else if (this.route.length > 1) {
      this._advanceIndex(s.x, s.z);
      // shorten the lookahead before sharp corners so the car doesn't cut through blocks
      let laDist = 7 + speed * 0.55;
      const r = this.route, ni = this.idx + 1;
      if (ni < r.length - 1) {
        const a = r[ni - 1], b = r[ni], c2 = r[ni + 1];
        const turn = Math.abs(wrapAngle(Math.atan2(c2[0] - b[0], c2[1] - b[1]) - Math.atan2(b[0] - a[0], b[1] - a[1])));
        const dCorner = hyp(b[0] - s.x, b[1] - s.z);
        // (at the corner itself too: a point well past it is across the corner's pavement)
        if (turn > 0.6) laDist = Math.min(laDist, dCorner > 6 ? Math.max(6, dCorner + 2) : Math.max(4, dCorner + 3));
      }
      // and on a bend (a curve drawn with many close points, each turning a little): the line to the point it steers
      // for cuts inside the lane by about L^2 / 8R, kept to 0.3 m (it was a metre and a half on a lane's tight bend
      // at 45 km/h, into the trees and poles on the inside)
      const bend = this._bendAhead(s.x, s.z, laDist);
      if (bend.a > 0.1) laDist = Math.max(4.5, Math.min(laDist, Math.sqrt(8 * (bend.len / bend.a) * 0.3)));
      let la = this._lookahead(s.x, s.z, laDist);
      // (and what steering for a point on a curve cuts off it, L^2 / 8R, given back: aimed that much to the outside. A
      // junction's corner rounded to the car's turning circle was still cut by a metre, over the kerb's corner)
      if (bend.a > 0.15) {
        const ddx = la[0] - s.x, ddz = la[1] - s.z, dl = hyp(ddx, ddz) || 1;
        const k = Math.sign(bend.s) * Math.min(0.8, laDist * laDist / (8 * bend.len / bend.a)) / dl;
        la = [la[0] - ddz * k, la[1] + ddx * k];
      }
      // and never for a point across the verge (a junction's corner, the inside of a kink in the lanes): shortened
      // until the line to it stays on the road
      const W = v.physics?.world;
      if (W?.kerala && W.onCarriageway(s.x, s.z)) {
        for (let k = 0; k < 4 && laDist > 3.5; k++) {
          if ([0.35, 0.7].every((f) => W.onCarriageway(s.x + (la[0] - s.x) * f, s.z + (la[1] - s.z) * f))) break;
          laDist *= 0.65; la = this._lookahead(s.x, s.z, laDist);
        }
      }
      tx = la[0]; tz = la[1];
      // a lorry or a bus keeps to the outside of a sharp turn (its rear wheels run inside the front's, and steered
      // along the lane it cut the corner of a Y-junction onto the verge and lodged there): aimed out by up to a metre
      // and a half as the turn comes, as far as the road goes
      if (this.bulkK < 0.97 && this.mode !== 'pursue') {
        const bt = this._bendAhead(s.x, s.z, 16);
        if (bt.a > 0.6) {
          const L = this.v.p.length || 4.5, off = Math.min(1.5, (L - 4.6) * 0.5) * clamp((bt.a - 0.6) / 0.9, 0, 1) * Math.sign(bt.s);
          const fx0 = Math.sin(s.yaw), fz0 = Math.cos(s.yaw), ox = -fz0 * off, oz = fx0 * off;   // (right of the car for a left turn)
          for (const k of [1, 0.6, 0.3]) {
            const qx = tx + ox * k, qz = tz + oz * k;
            if (!W?.kerala || W.onCarriageway(qx, qz)) { tx = qx; tz = qz; break; }
          }
        }
      }
      const corner = this._cornerAhead(Math.max(50, speed * 3.5));
      if (Number.isFinite(corner.vc)) {
        // allow braking distance to the corner
        const vmax = Math.sqrt(corner.vc * corner.vc + 2 * 5.5 * Math.max(0, corner.dist - 8));
        targetSpeed = Math.min(targetSpeed, vmax);
      }
      if (!this.loop && this.idx >= this.route.length - 2) {
        const end = this.route[this.route.length - 1];
        if (hyp(end[0] - s.x, end[1] - s.z) < (this.sees ? 1.2 : 12)) targetSpeed = 0;   // (sees: to the very place it has at the road's edge, not as near as makes no difference, in the lane)
      }
      // and braked for in time to stop there (slowed only in its last 12 m, a car came up to a route's end at 58 km/h
      // and ran on past it), unless it runs on through it
      if (!this.loop && !this.runOn) { const rem = this.remaining(120); if (rem < 120) targetSpeed = Math.min(targetSpeed, Math.sqrt(8 * Math.max(0, rem - (this.sees ? 0.5 : 3)))); }
    } else { c.throttle = 0; c.brake = speed > 0.6 ? 0.5 : 0; c.handbrake = speed > 0.6 ? 0 : 1; c.steer = 0; return; }

    // obstacle avoidance (traffic cars / other vehicles ahead)
    const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw);
    let avoid = 0, pass = 0, blk = null, held = false, waitKerb = false;   // (held: waiting on a car in front; waitKerb: to get round one at the kerb)
    const myL = v.p?.length || 4.4, myW = (v.p?.width || 1.8) / 2;
    let eR = NaN;   // (how far right of the route's line this car is: worked out when there's one to go by)
    // (still going by one standing at the kerb: kept out until clear of its back. But before it's alongside, the way
    // out round it taken meanwhile - something come the other way: back in behind it. Pushed on out, a van stood
    // against a parked car's corner and an auto, and was reset 13 times)
    if (this.passO) {
      const o = this.passO, a = (o.x - s.x) * fx + (o.z - s.z) * fz, lat = -(o.x - s.x) * fz + (o.z - s.z) * fx;
      if (eR !== eR) eR = this._routeLat(s.x, s.z) ?? 0;
      const P = this._passFor(o, lat, eR);
      if (a < -(myL + (o.spec?.l ?? 4.4)) / 2 - 0.5 || a > 30 || speedOf(o) > 1 || this.mode === 'pursue') { this.passO = null; this.passExtra = 0; }
      else if (a > 2 && !this._roomBy(o, P, Math.abs(lat) > 4 ? hyp(a, lat) : a, obstacles, eR * P > 0 && Math.abs(eR) > Math.abs(P) * 0.5)) { this.passO = null; this.passExtra = 0; }
      else {
        pass = this.passLat = P; targetSpeed = Math.min(targetSpeed, 6, this._outBy(o, a, lat, myL, myW));
        // (crept up to its corner and not out yet: backed off and at it again, at a better angle, as one nose to nose)
        if (this._outBy(o, a, lat, myL, myW) < 1.5) blk = { lat };
      }
    }
    // cars crossing the way it's going, at a junction (not in a race or a chase): slowed for in time, going on as soon as
    // they're by. Waited for 6 s and not gone: the two are in each other's way, on by it as by anything else
    let cross = Infinity; this.why = ''; this.whyO = null;
    // (4 s after it was first stopped for want of room - see _free - and not 3 m on: it eases its way out as it can,
    // minding none of this till it's 5 m on, or 20 s. Boxed in between two parked cars it stood there for good, held
    // short of touching either; corner to corner with an auto it shuffled to and fro for half a minute)
    if (this.nearTry > 0) this.nearTry -= dt / 25;
    if (this.nearOff > 0) { this.nearOff -= dt; if (hyp(s.x - this.nearAt[0], s.z - this.nearAt[1]) > 5) this.nearOff = 0; }
    else if (this.nearS > 0) {
      this.nearS += dt; this.nearHit -= dt;
      if (this.nearHit < 0 || hyp(s.x - this.nearAt[0], s.z - this.nearAt[1]) > 3) this.nearS = 0;
      else if (this.nearS > 4) {
        // (back first, twice, if there's room behind: too close up to steer out, it went on and scraped along the other)
        if ((this.nearTry || 0) < 1.5 && speed < 0.3 && this._clearBehind(obstacles, (this.v.p?.length || 4.4) / 2 + 2.5)) { this.nearTry = (this.nearTry || 0) + 1; this.nearS = 1e-3; this.blockT = 7; }
        else { this.nearOff = 20; this.nearS = 0; this.nearT = 0; }
      }
    }
    const careful = this.mode === 'route' && !this.runOn && !(this.nearOff > 0);
    if (this.nearOff > 0 && this.mode === 'route') targetSpeed = Math.min(targetSpeed, 1.5);   // (easing out by it: at a crawl)
    if (careful && this.crossT > 6) targetSpeed = Math.min(targetSpeed, 2);
    if (careful && !(this.crossT > 6)) for (const o of obstacles) { const g = this._crossing(o, speed, myL, myW); if (g < cross) cross = g; }
    if (cross < Infinity) { const lim = Math.sqrt(2 * 3.5 * Math.max(0, cross)); targetSpeed = Math.min(targetSpeed, lim); if (lim < 1) { held = true; this.why = 'cross'; } }
    this.crossT = cross < Infinity && speed < 0.5 ? (this.crossT || 0) + dt : this.crossT > 6 && this.crossT < 10 ? this.crossT + dt : 0;
    // (those who mean to stop behind a queue look as far as they need to stop in: this.sees. From 22 m at 60 km/h, a recovery truck was at 26 when it reached the car standing there)
    const seen = this.sees && this.mode === 'route' ? speed * speed / 6 + myL + 8 : 0;
    for (const o of obstacles) {
      const dx = o.x - s.x, dz = o.z - s.z;
      const ahead = dx * fx + dz * fz;
      if (ahead < 2 || ahead > Math.max(18 + speed * 0.8, seen) || o === this.passO) continue;
      const lat = -dx * fz + dz * fx; // + = to the right? right = (-fz, fx)
      // (only what this car's body would come within half a metre of: steered away from and slowed for anything
      // within 2.8 m of its middle, a car met one coming the other way in its own lane on a narrow street, 2 m across)
      const clear = Math.abs(lat) - (o.spec?.w ?? 1.8) / 2 - myW;
      // (one off to the side, on this car's way round a corner: as far off as it is, not by how far along the nose. A
      // truck parked 20 m into the street it was turning into read as 5 m ahead: the van you tail stopped for it in the
      // junction's mouth, in the way of what was coming out, which stood in its, for a minute and a half)
      const far = clear > 0.5 ? hyp(dx, dz) : ahead;
      // (one standing at the kerb further on round a bend: by where it is off the route's line, not off this car's
      // nose. Seen across the bend, the van you tail took one 14 m on for well clear, saw it at 9 m, at 19 km/h, and
      // stood with its nose against its corner)
      // (or in its lane round the bend, the same way as this one, standing or slower: slowed for by the lane, not by its
      // nose. A queue at a signal just round a corner in Thalassery was a metre to the side till the last moment, and
      // patrol cars and racers ran into the back of it)
      if (clear > 0.5 && !(this.mode !== 'pursue' && v.physics?.world?.kerala && speedOf(o) < 0.3 && (o.parked || o.state !== 'drive' || o.pulled) && Math.abs(this._routeLat(o.x, o.z) ?? 99) - (o.spec?.w ?? 1.8) / 2 - myW < 0.5)) {
        const q = careful && speedOf(o) < speed + 1 && far < Math.max(14 + speed * 1.5, seen) ? this._along(o, far) : null;
        if (q && Math.abs(q[0]) - (o.spec?.w ?? 1.8) / 2 - myW < 0.1 && q[1] > 0.6) {
          const lim = speedOf(o) * q[1] + Math.sqrt(2 * 3.5 * Math.max(0, far - (myL + (o.spec?.l ?? 4.4)) / 2 - 1.2));
          targetSpeed = Math.min(targetSpeed, lim); if (lim < 1) { held = true; this.why = 'round the bend'; this.whyO = o; }
        }
        continue;
      }
      if (far > Math.max(18 + speed * 0.8, seen)) continue;
      // (one coming the other way, in its own lane, that this car's body clears by a quarter of a metre: by it at a
      // crawl, not stopped for. Each waiting for the other, a mission's car and a bus stood nose to nose on a narrow
      // street in Chala for good)
      if (clear > 0.2 && this.mode !== 'pursue' && o.yaw !== undefined && Math.sin(o.yaw) * fx + Math.cos(o.yaw) * fz < -0.5) {
        targetSpeed = Math.min(targetSpeed, 4); avoid += (lat > 0 ? -0.5 : 0.5) * (1 - ahead / (18 + speed * 0.8)); continue;
      }
      // (one pulled over to the kerb for this one's siren: steered round, not slowed for)
      const making = this.siren && o.yieldT > 0 && Math.abs(lat) > 0.8;
      // (decided on as soon as it's seen: from 14 m it wasn't out far enough by the time it got there, and clipped the
      // parked car's corner at 6 m/s - a dozen of them along the Spice Route)
      if (!making && this.mode !== 'pursue') {
        // (one standing at the kerb - parked, pulled in - or a wreck lying in the lane: out round it at a crawl, if the
        // road beside it has room and nothing's coming the other way. Braked for as a car in a queue is, the van you
        // tail stopped behind a car parked at the kerb and waited there for good. Not one stopped in a queue, square in
        // the lane)
        const kerb = v.physics?.world?.kerala && speedOf(o) < 0.3 && (o.parked || o.state !== 'drive' || (o.pulled && Math.abs(lat) > 0.5));
        let P = 0;
        if (kerb) { if (eR !== eR) eR = this._routeLat(s.x, s.z) ?? 0; P = this._passFor(o, lat, eR); }
        if (kerb && !this._roomBy(o, P, far, obstacles)) waitKerb = true;
        else if (kerb) {
          if (Math.abs(P) > Math.abs(pass)) { pass = P; if (this.passO !== o) this.passExtra = 0; this.passO = o; this.passLat = pass; }
          targetSpeed = Math.min(targetSpeed, 6, this._outBy(o, far, lat, myL, myW));
          continue;
        }
      }
      avoid += (lat > 0 ? -1 : 1) * (1 - far / (18 + speed * 0.8)) * (making ? 2 : 1);
      if (making) continue;
      // (and slowed to stop short of it: allowed its speed + 2 m/s + 0.3 m/s a metre off, an ambulance on its way to
      // an accident came up to a car stopped in the queue at 3.5 m/s and shunted it off the road. Its speed the way
      // this one's going: one coming the other way gives no leave to drive at it)
      if (far < Math.max(14 + speed * 0.5, seen) && this.mode !== 'pursue') {
        const gap = far - (myL + (o.spec?.l ?? 4.4)) / 2 - 1.2, along = speedOf(o) * Math.max(0, o.yaw === undefined ? 1 : Math.sin(o.yaw) * fx + Math.cos(o.yaw) * fz);
        const lim = along + Math.sqrt(2 * 3.5 * Math.max(0, gap));
        targetSpeed = Math.min(targetSpeed, lim);
        if (lim < 1) { held = true; this.why = 'ahead'; this.whyO = o; }
        // (stopped for something that won't move for it: one coming the other way, standing, or a wreck)
        if (lim < 0.5 && speedOf(o) < 0.3 && (o.state === 'wreck' || (o.yaw !== undefined && Math.sin(o.yaw) * fx + Math.cos(o.yaw) * fz < -0.3))) blk = { lat };
      }
    }
    if (this.nearT > 0) { this.nearT -= dt; blk ||= { lat: this._hitLat }; }   // (stopped short of touching something, see below)
    this._blk = blk;
    // (kept while the pass it began goes on: re-checked against 40 m again, it pulled back in behind half way out)
    this.passWait = waitKerb && speed < 0.5 ? (this.passWait || 0) + dt : this.passO ? this.passWait || 0 : 0;
    this.avoid = avoid;
    if (pass) { tx += -fz * pass; tz += fx * pass; }   // (aimed out by what it takes to clear it: (-fz, fx) the car's right)

    const desired = Math.atan2(tx - s.x, tz - s.z);
    const diff = wrapAngle(desired - s.yaw);
    // still turning hard (a junction's corner passed but the car not yet round it): no faster than it can turn at,
    // not on the throttle at full lock into the wall on the outside
    if (this.mode !== 'pursue' && Math.abs(diff) > 0.35) targetSpeed = Math.min(targetSpeed, 4 + 10 * Math.max(0, 1 - Math.abs(diff) / 1.2));
    let steer = clamp(-diff * 2.2 + clamp(avoid, -1, 1) * 0.35, -1, 1);
    // and back onto the line itself when off it (steering only for a point ahead, a metre to one side was corrected
    // slowly: a car drifted that far toward a bridge's parapet and into its end)
    if (this.mode !== 'pursue' && this.idx < this.route.length - 1 && !avoid && !pass) {
      const a = this.route[this.idx], b = this.route[this.idx + 1], dx = b[0] - a[0], dz = b[1] - a[1], L = hyp(dx, dz) || 1;
      let eR = ((s.x - a[0]) * -dz + (s.z - a[1]) * dx) / L;   // (+: right of the line, (-dz, dx) being its right)
      // (not yet at the line's start: how far off the line run on back behind it means nothing. A route starting 25 m
      // ahead, its first piece a degree off the car's way, read 1.9 m off and steered the car hard into a wall)
      const t = ((s.x - a[0]) * dx + (s.z - a[1]) * dz) / L;
      if (t < 0) eR *= Math.max(0, 1 + t / 5);
      steer = clamp(steer - clamp(eR, -2, 2) * 0.45 / (1 + speed / 15), -1, 1);
      // well off it (come out of a junction wide): slowed until back in the lane, as a driver would (it sped up while
      // swinging back across, and over-ran the lane into a bridge's parapet)
      if (Math.abs(eR) > 1) targetSpeed = Math.min(targetSpeed, 5 + 7 / Math.abs(eR));
      // and close to the line at junction pace, steered along it: the turning the route has a little ahead wound on as it
      // comes (as a driver turns the wheel into a corner), the heading off the route's and the distance off it taken
      // out. (Steered only for a point a few metres on, a car turned in early, inside a junction's arc and pointing
      // less round it than the arc, then couldn't get round its end: 0.9 m wide off a 5.5 m radius turn into a side
      // road.) Not a lorry or a bus, which keeps to the outside of a turn; nor at speed, where the point ahead does
      const w = this.bulkK > 0.97 ? clamp((14 - speed) / 4, 0, 1) * clamp(2 - Math.abs(eR), 0, 1) : 0;
      if (w > 0) { const t = this._track(speed), wt = w * this._trackW; steer = steer * (1 - wt) + t * wt; }
    }
    // counter-steer when sliding
    if (s.slip > 0.25) steer = clamp(steer - Math.sign(s.yawRate) * 0.3, -1, 1);
    // stuck detection -> reverse
    // (backing up at walking pace, and only while there's road behind: a car turning round at a dead end backed off
    // at 25 km/h, into a barrier)
    const Wk = v.physics?.world?.kerala ? v.physics.world : null, half = (v.p?.length || 4.4) / 2 + 1.2;
    // (checked a metre or so past each end, and half a metre over the road's edge: in a lane hardly longer than the car
    // is wide, held to the tarmac itself, it turned round in 10 cm shuffles)
    const rearOK = !Wk || Wk.onCarriageway(s.x - fx * half, s.z - fz * half, 0.5), frontOK = !Wk || Wk.onCarriageway(s.x + fx * (half + 0.6), s.z + fz * (half + 0.6), 0.5);
    // (and for a three-point turn's legs, at a walking pace, just past the bumpers: checked a car's length past them,
    // across a 5 m street both ends read off the road whenever it stood across it, and each leg ended as it began -
    // the car turned round in 10 cm shuffles, 17 s for a right angle)
    const Lh = (v.p?.length || 4.4) / 2;
    const rearT = !Wk || Wk.onCarriageway(s.x - fx * (Lh + 0.5), s.z - fz * (Lh + 0.5), 0.5), frontT = !Wk || Wk.onCarriageway(s.x + fx * (Lh + 0.7), s.z + fz * (Lh + 0.7), 0.5);
    const back = -(s.vx * fx + s.vz * fz);
    const reverse = (st) => { c.throttle = back > 2.5 ? 0.4 : 0; c.brake = back > 2 ? 0 : 1; c.steer = st; c.handbrake = 0; c.nitro = false; };
    // nose to nose with one coming the other way that can't get by either, or up against a wreck it can't get round, 6 s:
    // a couple of metres back, the nose swung away from it, and on again - with nothing behind (the van you tail sat
    // nose to nose with a car at a junction for a minute and a half, each waiting for the other, its turn into the side
    // road blocked)
    this.blockT = this._blk && speed < 0.3 && this.mode === 'route' ? (this.blockT || 0) + dt : 0;
    if (this.blockT > 6 && rearOK && this._clearBehind(obstacles, half + 2.5)) {
      this.backT = 1.8; this.backSide = Math.sign(this._blk.lat) || 1; this.blockT = 0; this.turning = false;
      if (this.passO) this.passExtra = Math.min(0.6, (this.passExtra || 0) + 0.25);
      // (going by one at the kerb, straight back once it's swung more than 25 degrees off its route: as when
      // unsticking, below. Not nose to nose at a junction's turn, where its way on is well round to the side)
      if (this.passO && this.idx < this.route.length - 1) {
        const a = this.route[this.idx], b = this.route[this.idx + 1];
        if (Math.abs(wrapAngle(Math.atan2(b[0] - a[0], b[1] - a[1]) - s.yaw)) > 0.45) this.backSide = 0;
      }
    }
    if (this.backT > 0) {
      this.backT -= dt;
      if (careful && this.backSide && !this._free(obstacles, -1, this.backSide)) this.backSide = 0;
      if (rearOK && (!careful || this._free(obstacles, -1, this.backSide))) { reverse(this.backSide); return; }
      this.backT = 0;
    }
    // target behind (or well round to the side with the car near stopped: a turn too sharp to steer round, a
    // 140-degree one at a Y-junction): three-point turn - forward on full lock toward it as far as the road goes, back
    // on full opposite lock as far as the road behind goes or until it points near enough the way on, and again, each
    // leg a moment at least. (Steered only as hard as the point ahead asked, a car shuffled a metre back and forth at
    // that junction for 14 s; and a reverse called off the moment it began, another sat nosed into a road's edge)
    // (or the point it steers for inside the circle the car turns on at full lock, whichever side it's on: the way on
    // doubles back tighter than the car can turn - a Y-junction's two forks, 155 degrees from one to the other in two
    // corners 4 m apart - and swept round on full lock, the car ran 2.2 m off the far side of the road)
    let inCircle = false;
    // (nor going out round a parked car: the point it steers for set out to the side, at a crawl, fell inside the circle,
    // and turning round on full lock it pushed into the parked car's corner and stayed there)
    if (!this.turning && this.mode === 'route' && speed < 6 && targetSpeed > 1 && !pass) {   // (not pulling up at the route's end)
      const p = v.p || {}, wb = p.wheelBase || 2.6, sk = clamp(speed / 55, 0, 1), arm = p.b ?? wb / 2;
      const Rr = wb / Math.tan((p.steeringAngle || 0.56) * (1 - 0.66 * sk * (2 - sk)));
      const side = Math.sign((tx - s.x) * -fz + (tz - s.z) * fx) || 1;   // (+: to the right, (-fz, fx))
      // (the circle's middle level with the rear axle, out to that side)
      const cx = s.x - fx * arm - fz * Rr * side, cz = s.z - fz * arm + fx * Rr * side;
      inCircle = hyp(tx - cx, tz - cz) < Rr - 0.5;
    }
    // (not waiting in a queue: at a junction's stop line the point it steers for is well round the corner, and a car
    // waiting there began turning round on the spot - and with the car in front 'in the way', backed into the queue)
    if (!this.turning && !held && ((Math.abs(diff) > 2.2 && speed < 6) || (Math.abs(diff) > 1.5 && speed < 1.5) || inCircle)) {
      this.turning = rearT && Math.abs(diff) > 2.2 ? 'back' : 'fwd'; this.turnSide = Math.sign(diff) || 1; this.legT = 0; this.turnT = 0;
    }
    if (this.turning) {
      this.legT += dt; this.turnT += dt;
      const blocked = speed < 0.5 && this.legT > 1.2 && !held;   // (forward against something: back again - not a car waiting in front)
      if (Math.abs(diff) < 0.35 || this.turnT > 25) this.turning = false;
      else if (this.turning === 'back' ? !rearT || this.legT > 2.5 || Math.abs(diff) < 1 : rearT && Math.abs(diff) >= 1 && this.legT > 0.4 && (!frontT || blocked)) {
        this.turning = this.turning === 'back' ? 'fwd' : 'back'; this.legT = 0;
      }
    }
    // (nor into another car, either way: the other leg, or stood waiting till there's room)
    if (this.turning && careful && !this._free(obstacles, this.turning === 'back' ? -1 : 1, this.turnSide)) {
      const other = this.turning === 'back' ? 'fwd' : 'back';
      if ((other === 'back' ? rearT : frontT) && this._free(obstacles, other === 'back' ? -1 : 1, this.turnSide)) { this.turning = other; this.legT = 0; }
      else { this._noRoom(); this.why = 'no room to turn'; c.throttle = 0; c.brake = 0; c.steer = 0; c.handbrake = 1; c.nitro = false; return; }
    }
    if (this.turning === 'back') { reverse(this.turnSide); return; }
    // (going by one at the kerb: backed off on the lock that swings the nose out from it, and out further next time.
    // Backed off straight, the van you tail was at its corner again the moment after, eleven times. But only while it
    // still points within 25 degrees of its route: each go blocked at once, every back-off swung it the same way, and the
    // Infopark van ended up across the road, off it, facing a wall)
    if (this.reverseT > 0 && rearOK) {
      this.reverseT -= dt;
      let out = false;
      if (this.passO && this.idx < this.route.length - 1) {
        const a = this.route[this.idx], b = this.route[this.idx + 1];
        out = Math.abs(wrapAngle(Math.atan2(b[0] - a[0], b[1] - a[1]) - s.yaw)) < 0.45;
      }
      reverse(out ? -Math.sign(this.passLat) * 0.8 : -steer); return;
    }
    this.reverseT = 0;
    // (or on the throttle and not moving: pushing against something at a slow corner speed, a lorry at 3 m/s wanted
    // never counted as stuck and pushed at a wall for good)
    const pushing = speed < 0.5 && c.throttle > 0.3;
    if (!this.turning && speed < 1.2 && (targetSpeed > 3 || pushing)) { this.stuckT += dt; if (this.stuckT > 1.6) { this.reverseT = 1.3; this.stuckT = 0; if (this.passO) this.passExtra = Math.min(0.6, (this.passExtra || 0) + 0.25); } } else this.stuckT = 0;
    if (this.turning) { steer = -this.turnSide; targetSpeed = Math.min(targetSpeed, 2.5); }
    // progress watchdog: repeatedly stuck -> ask the owner to reset us onto a lane
    this.watchT = (this.watchT || 0) + dt;
    if (this.watchT > 5) {
      const moved = this.watchPos ? hyp(s.x - this.watchPos[0], s.z - this.watchPos[1]) : 99;
      // (or waiting on something that never goes - a standoff with something coming the other way on a narrow street,
      // a wreck in the lane and the road beside it never clear: 30 s without getting anywhere, its route not done. The
      // van you tail waited behind a wreck for good)
      this.waitT = moved < 4 && this.mode === 'route' && this.idx < this.route.length - 3 ? (this.waitT || 0) + this.watchT : 0;
      // (not while turning round: a three-point turn in a narrow lane gets nowhere for a while, and was reset. But 30 s
      // of it is no turn: the van you tail, stopped at a junction turn behind a knocked-down motorbike, was 'turning'
      // for five minutes - each try given up after 25 s and begun again the next moment - and never reset)
      this.needsReset = moved < 4 && ((!this.turning && (targetSpeed > 3 || pushing)) || this.waitT >= 30);
      this.watchPos = [s.x, s.z]; this.watchT = 0;
    }
    // (and not on the throttle while still steering hard: out of a sharp junction turn it sped up at full lock and
    // swung wide, into a bridge's parapet just past the junction)
    if (this.mode !== 'pursue' && Math.abs(steer) > 0.7) targetSpeed = Math.min(targetSpeed, 6 * this.bulkK);
    // (at junction pace and under, no faster than it can stop in, short of touching anything along the arc it's steering.
    // Stopped by that for 6 s, it backs off: see blk. Turning at a corner, a street racer nudged the car waiting there)
    if (careful && speed < 6 && back < 0.3) {
      const far = 0.4 + speed * 0.3 + speed * speed / 10; let was = 0;
      for (const d of ARC) {
        if (!this._free(obstacles, 1, -steer, d, false)) { targetSpeed = Math.min(targetSpeed, Math.sqrt(2 * 4 * was)); if (!was) { this.nearT = 0.5; this._noRoom(); this.why = 'no room'; } break; }
        if (d >= far) break;
        was = d - 0.3;
      }
    }
    const err = targetSpeed - speed;
    c.steer = steer;
    // (and from a standstill, a little more the longer it stands there wanting to go: a quarter throttle didn't move
    // the loaded pickup you tail at all, crawling by a parked car at 0.8 m/s - it stood beside it, not stuck enough to
    // be counted stuck)
    this.launchK = speed < 0.4 && err > 0.3 && !held ? Math.min(0.45, (this.launchK || 0) + dt * 0.3) : 0;
    c.throttle = err > 0 ? clamp(err / 6, 0.25 + this.launchK, 1) * this.powerScale : 0;
    // (firmly: the speed plan counts on real braking. And from half a metre a second over: let run to 1 m/s over, a car
    // came into a junction's tight turn 3.6 km/h faster than planned - a fifth faster, half as much again sideways - and
    // ran wide off the road at its exit)
    c.brake = err < -0.5 ? clamp(-err / 4, 0.2, 1) : 0;
    c.handbrake = Math.abs(diff) > 1.1 && speed > 12 && speed < 30 ? 1 : 0;
    // (stopped where it means to stop: held there)
    if (targetSpeed < 0.5 && speed < 0.8) { c.brake = 0; c.throttle = 0; c.handbrake = 1; }
    c.nitro = this.useNitro && err > 15 && Math.abs(diff) < 0.12;
  }
}
