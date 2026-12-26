// Events: timed competitions on a map's own ground. Each is a start line and gates to drive through in order, the last
// one the finish. Alone you race the par times for a medal; with friends in the room, whoever starts an event invites
// the others, everyone who joins lines up at the start, and the prize money goes by finishing order.
//
// Each map lists its events (world/maps/): a climb along one of its trails, straight courses (a bog dash, a sand drag,
// a paddy field), a slalom through rocks. This module turns those into gates on the ground, and runs and scores them.
//
// Pure logic (runs in Node for the tests): the game draws the gates, the HUD shows the run.

/**
 * Prize money: solo medals (paid once per medal level per event), and by finishing place in a race with friends; an
 * event's `prize` scales both (the long hill climb pays more than a ten-second drag). The par times come from driving
 * the courses (a careful driver in each stock truck; gold is about the best of them).
 */
export const MEDAL_PRIZE = { gold: 1500, silver: 800, bronze: 400 };
export const FINISH_PRIZE = 100;
export const RACE_PRIZE = [2500, 1200, 600, 300];
export const TOUCH_PENALTY = 5;              // s per hard knock in the trials
// m/s: how fast the body or an axle strikes the ground for a knock to count in a crawl (an event's touch 'hard': its
// knocks the truck's own, crashing down into a hole or onto a root, not a rock's touch), and what each costs there
export const HARD_KNOCK = 1.5;
/** The time a knock costs in an event: its own, or the trials'. */
export const touchPenalty = (event) => event.touchPenalty ?? TOUCH_PENALTY;
export const COUNTDOWN = 3;                  // s
export const TIME_LIMIT = 600;               // s
/** How long a run of an event may take before it is out: TIME_LIMIT, or a long race's half again its bronze par. */
export const timeLimit = (event) => Math.max(TIME_LIMIT, (event.par?.bronze || 0) * 1.5);

const along = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** A trail event's stretch of its trail's control points, from its start on. */
function trailFrom(M, spec) {
  const pts = M.trails.find((t) => t.name === spec.trail).points;
  return pts.slice(Math.max(0, pts.findIndex((p) => p[0] === spec.from[0] && p[1] === spec.from[1])));
}

/** The courses as polylines (straight ones and trail climbs), for the world to keep puddles, boulders and trees off. */
export function courseLines(M) {
  return (M.events || []).filter((e) => e.kind !== 'slalom').map((e) => (e.kind === 'line' ? e.line : trailFrom(M, e)));
}

/** A map's slalom line (start, then the gates), along which the world beds its boulders down; or null. */
export function slalomLine(M) {
  const e = (M.events || []).find((v) => v.kind === 'slalom');
  return e ? [e.start, ...e.gates] : null;
}

/**
 * The events of a world: { id, name, desc, start: {x, z, yaw}, gates, par: {gold, silver, bronze}, touch, touchPenalty }. A gate is
 * passed within r of its centre { x, z, r, y, dy }, or, with dir, by crossing its line { x, z, r, dir: [dx, dz] }.
 */
export function eventsFor(world) {
  const M = world.map || world.data?.map;
  // a line across a straight course (crossed going the course's way, within r of its middle)
  const linesOn = (pts, a, b, r) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); return pts.map(([x, z]) => ({ x, z, r, dir: [dx / l, dz / l] })); };
  const startAt = (a, b, back = 0) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
    return { x: a[0] - (dx / l) * back, z: a[1] - (dz / l) * back, yaw: Math.atan2(dx, dz) };
  };
  const ev = (M?.events || []).map((spec) => {
    const { kind, line: _l, at: _a, from: _f, to: _t, gap: _g, r, dy, gates: _gs, start: _s, ...rest } = spec;
    if (kind === 'trail') {
      // up the trail from one of its control points (to the point of it nearest `to`, else to its end), a gate every
      // `gap` m of trail (each only counts from the trail itself, not from the switchback below it)
      const line = world.data?.trails?.find((t) => t.name === spec.trail)?.points || trailFrom(M, spec);
      const near = ([px, pz], from = 0) => {
        let k = from;
        for (let i = from; i < line.length; i++) if (Math.hypot(line[i][0] - px, line[i][1] - pz) < Math.hypot(line[k][0] - px, line[k][1] - pz)) k = i;
        return k;
      };
      const i0 = near(spec.from), i1 = spec.to ? Math.max(i0 + 1, near(spec.to, i0)) : line.length - 1;
      const gates = [];
      let acc = 0;
      for (let i = i0 + 1; i <= i1; i++) {
        acc += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
        if (acc >= spec.gap || i === i1) {
          if (i === i1 && acc < spec.gap * 0.4 && gates.length) gates.pop();
          gates.push({ x: line[i][0], z: line[i][1], r, dy });
          acc = 0;
        }
      }
      return { ...rest, kind, start: startAt(line[i0], line[Math.min(line.length - 1, i0 + 2)]), gates, line: line.slice(i0, i1 + 1) };
    }
    if (kind === 'line') {
      // a straight course with a run-up: line gates across it at fractions of the way (1: the finish)
      const [a, b] = spec.line;
      return { ...rest, kind, start: startAt(a, b), gates: linesOn(spec.at.map((t) => (t === 1 ? b : along(a, b, t))), a, b, r), line: [a, b] };
    }
    // a slalom of round gates
    return { ...rest, kind, start: startAt(spec.start, spec.gates[0]), gates: spec.gates.map(([x, z]) => ({ x, z, r })) };
  });
  for (const e of ev) for (const g of e.gates) g.y = world.terrain(g.x, g.z);
  return ev;
}

/** Medal for a time against the par times, or null. */
export function medalFor(event, time) {
  const p = event.par;
  // (higher: a score to beat, how long you lasted)
  if (event.higher) return time >= p.gold ? 'gold' : time >= p.silver ? 'silver' : time >= p.bronze ? 'bronze' : null;
  return time <= p.gold ? 'gold' : time <= p.silver ? 'silver' : time <= p.bronze ? 'bronze' : null;
}

const MEDALS = [null, 'bronze', 'silver', 'gold'];
export const medalRank = (m) => Math.max(0, MEDALS.indexOf(m ?? null));

/**
 * What a finished run pays: the step up to a better medal than the driver held before (so each level is paid once:
 * bronze, then silver, then gold come to the gold prize), and a little for finishing at all.
 */
export function runPrize(event, medal, before) {
  const k = event.prize ?? 1;
  const up = medalRank(medal) > medalRank(before) ? MEDAL_PRIZE[medal] - (MEDAL_PRIZE[before] || 0) : 0;
  // (a course of your own making: made short enough, its gold would pay for ever)
  return { medal: event.custom ? 0 : Math.round(up * k), finish: Math.round(FINISH_PRIZE * k) };
}

/**
 * Places nose to tail on the tracks at a start: at it, then back along whichever come to it, facing it, then (on > 0) on along
 * the one it faces. [{ x, z, yaw, on: m past it }], or null when it is on no track, or there is no room for four.
 */
function queueOn(trails, start, gap = 8) {
  const arms = []; let first = null, best = 6;
  for (const t of trails || []) {
    const P = t.points, p = (i) => { const q = P[Math.max(0, Math.min(P.length - 1, i))]; return [q.x ?? q[0], q.z ?? q[1]]; };
    let at = 0, near = 8; P.forEach((_, i) => { const [x, z] = p(i), d = Math.hypot(x - start.x, z - start.z); if (d < near) { near = d; at = i; } });
    if (near === 8) continue;
    if (near < best) { best = near; first = p(at); }
    // (each way along it from here)
    for (const dir of [-1, 1]) {
      const away = (i) => { const [x, z] = p(i - dir * 2), [u, v] = p(i + dir * 2); return Math.atan2(u - x, v - z); }, places = [];
      for (let i = at, s = 0, next = gap; next <= gap * 6 && P[i + dir]; i += dir) {
        const [x, z] = p(i), [u, v] = p(i + dir), d = Math.hypot(u - x, v - z);
        for (; next <= gap * 6 && next <= s + d; next += gap) { const k = (next - s) / d; places.push({ x: x + (u - x) * k, z: z + (v - z) * k, yaw: away(i), on: next }); }
        s += d;
      }
      if (places.length) arms.push({ places, yaw: away(at), off: Math.cos(away(at) - start.yaw) });
    }
  }
  if (!first || !arms.length) return null;
  const on = arms.reduce((a, b) => (b.off > a.off ? b : a));
  const back = arms.filter((a) => a !== on).flatMap((a) => a.places.map((q) => ({ ...q, yaw: q.yaw + Math.PI, on: -q.on }))).sort((a, b) => b.on - a.on);
  return back.length + on.places.length < 3 ? null : [{ x: first[0], z: first[1], yaw: on.yaw, on: 0 }, ...back, ...on.places.slice(0, 3)];
}

/**
 * Where racers line up: side by side on the start line where the ground is open (firm, not steep, no water, trees or
 * boulders), else in a second row. [{ x, z, yaw }] for up to four trucks; the first is the start itself.
 */
export function gridFor(world, event) {
  const { x, z, yaw } = event.start, rx = Math.cos(yaw), rz = -Math.sin(yaw), fx = -rz, fz = rx, tmp = [];
  // how bad a place is to pull away from (0: none better): under water, against a tree or a rock or with one in front, on a
  // slope or facing a bank, in ground it would sink in (beside a narrow track that is snow to the axles, or a bog)
  const bad = (px, pz, turn = yaw) => {
    const fx = Math.sin(turn), fz = Math.cos(turn), rx = fz, rz = -fx, h = world.terrain(px, pz), on = (a, b) => world.terrain(px + fx * a + rx * b, pz + fz * a + rz * b);
    if (world.water(px, pz) > h - 0.1) return 20;
    let q = Math.max(0, Math.abs(on(2, 0) - on(-2, 0)) / 4 - 0.12) * 20 + Math.max(0, Math.abs(on(0, 1.5) - on(0, -1.5)) / 3 - 0.12) * 20 + Math.max(0, Math.abs(h - (on(2, 1) + on(2, -1) + on(-2, 1) + on(-2, -1)) / 4) - 0.12) * 12;
    // (on a slope a standing truck slides down by itself, on snow the sooner: a fifth on ice and snow, a third on anything)
    const lean = Math.hypot(world.terrain(px + 2, pz) - world.terrain(px - 2, pz), world.terrain(px, pz + 2) - world.terrain(px, pz - 2)) / 4, icy = (world.surfaceAt?.(px, pz)?.mu ?? 0.7) < 0.45;
    q += Math.max(0, lean - (icy ? 0.14 : 0.26)) * 60;
    for (let d = 3; d <= 9; d += 1.5) q += Math.max(0, (on(d + 1.5, 0) - on(d, 0)) / 1.5 - 0.22) * 6;
    for (const d of [0, 3, 6]) {
      const g = world.surfaceAt?.(px + fx * d, pz + fz * d), soft = g?.sink ? Math.min(g.maxSink * 2, (200 / g.sink) * (world.softness?.(px + fx * d, pz + fz * d) ?? 1)) : 0;
      q += Math.max(0, soft - 0.1) * 6;
    }
    // (two metres either side of its nose, eight ahead)
    const ahead = (ox, oz, r) => { const u = (ox - px) * fx + (oz - pz) * fz, w = Math.abs((ox - px) * rx + (oz - pz) * rz); return w < 1.3 + r && u > -3 && u < 8; };
    if (world.treesNear && world.treesNear(px, pz, 9, tmp).some((t) => Math.hypot(t.x - px, t.z - pz) < 3.5 || ahead(t.x, t.z, t.r || 0.2))) q += 5;
    if ((world.boulders || []).some((b) => { const r = Math.max(b.rx, b.rz); return Math.hypot(b.x - px, b.z - pz) < r + 2 || ahead(b.x, b.z, r); })) q += 5;
    // (a stone under it: a course's own lie on its line, and were driven over from there)
    if (row && [[0, 0], [2, 1], [2, -1], [-2, 1], [-2, -1], [-3, 0], [3, 0]].some(([a, b]) => { const u = px + fx * a + rx * b, w = pz + fz * a + rz * b; return world.height(u, w) - world.terrain(u, w) > 0.12; })) q += 8;
    return q;
  };
  // the front row, side by side; the rows behind it. A run's have to be behind its line; a party mode's may be anywhere about
  // the middle, but for King of the Hill's: nose to tail on the track up, which is often the only level ground there is
  const row = event.mode && event.hill ? queueOn(world.data?.trails, event.start) : null, about = !row && !!event.mode;
  const slots = [[0, 0], [4.5, 0], [-4.5, 0], [9, 0], [-9, 0], [0, -9], [4.5, -9], [-4.5, -9], [0, -18], [4.5, -18], [-4.5, -18], [9, -9], [-9, -9], [0, -27]];
  if (about) for (const r of [9, 18, 27]) for (const [i, k] of [[0, 1], [1, 1], [-1, 1], [1, 0], [-1, 0], [1, -1], [-1, -1]]) slots.push([i * r, k * r]);
  const places = (row || slots.map(([side, back]) => ({ x: x + rx * side + fx * back, z: z + rz * side + fz * back, yaw }))).map((p, i) => ({ ...p, q: Math.round(bad(p.x, p.z, p.yaw)) + i * 0.01 - (i === 0 && !about ? 1.5 : 0) + (p.on > 0 ? 6 : 0) })).sort((p, q) => p.q - q.q);
  const out = [];
  for (const p of places) { if (out.every((o) => Math.hypot(o.x - p.x, o.z - p.z) > 4.2)) out.push(p); if (out.length === 4) break; }
  if (row) out.sort((p, q) => q.on - p.on);   // (whoever is nearest goes first)
  return out.map((p) => ({ x: p.x, z: p.z, yaw: p.yaw }));
}

/** m:ss.s */
export function clock(t) {
  if (!Number.isFinite(t)) return '--:--';
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}

/**
 * One run of an event by this truck. phase: 'countdown' -> 'running' -> 'finished' | 'out' (gave up or timed out).
 * startAt: the clock time (s) the countdown ends; update with the same clock.
 */
export class EventRun {
  constructor(event, startAt) {
    this.event = event;
    this.startAt = startAt;
    this.phase = 'countdown';
    this.gate = 0;
    this.penalty = 0;
    this.time = 0;
    this.touchAt = -1e9;
    this.splits = [];
  }

  /**
   * Advance: now (s, the shared clock), the truck's position, how hard its body is hitting things (hullContact) and how
   * fast it last struck the ground (strike, m/s: physics/Vehicle.js knock).
   */
  update(now, pos, hullContact = 0, strike = 0) {
    if (this.phase === 'countdown') {
      if (now >= this.startAt) this.phase = 'running';
      else return null;
    }
    if (this.phase !== 'running') return null;
    this.time = now - this.startAt + this.penalty;
    const E = this.event;
    const knocked = E.touch === 'hard' ? strike > HARD_KNOCK : E.touch && hullContact > 1;
    if (knocked && now - this.touchAt > 1) { const p = touchPenalty(E); this.touchAt = now; this.penalty += p; this.time += p; return 'touch'; }
    const g = E.gates[this.gate];
    const ox = pos.x - g.x, oz = pos.z - g.z;
    // (a race's checkpoint also counts passed close by: near; on a corner the line can be cut)
    const through = g.dir ? (ox * g.dir[0] + oz * g.dir[1] >= 0 && Math.abs(ox * g.dir[1] - oz * g.dir[0]) < g.r) || (g.near && Math.hypot(ox, oz) < g.near) : Math.hypot(ox, oz) < g.r;
    if (through && Math.abs(pos.y - (g.y ?? pos.y)) < (g.dy ?? 12)) {
      this.splits.push(this.time);
      this.gate++;
      if (this.gate >= E.gates.length) { this.phase = 'finished'; return 'finish'; }
      return 'gate';
    }
    if (now - this.startAt > timeLimit(E)) { this.phase = 'out'; return 'timeout'; }
    return null;
  }

  /** Seconds left in the countdown (while counting down). */
  countdown(now) { return Math.max(0, this.startAt - now); }
}

/**
 * Final places of a race: results [{ id, name, time | null (didn't finish) }] -> sorted, with place and prize (place
 * money only when there was someone to race: two or more starters).
 */
export function standings(results, event = {}) {
  const k = event.prize ?? 1;
  const done = results.filter((r) => Number.isFinite(r.time)).sort((a, b) => (event.higher ? b.time - a.time : a.time - b.time));
  const out = results.filter((r) => !Number.isFinite(r.time));
  const n = results.length;
  return [...done.map((r, i) => ({ ...r, place: i + 1, prize: n > 1 ? Math.round((RACE_PRIZE[i] || 0) * k) : 0 })), ...out.map((r) => ({ ...r, place: null, prize: 0 }))];
}
