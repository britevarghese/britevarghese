// The trail log: the open world's graded trails (world/maps/grades.js), driven from one end to the other. No clock and
// no gates, as an off-road club's log of trails is kept: any truck, either way, in as many goes as it takes. Driving
// onto one names it and says how hard it is; once all but a scrap of it has been driven it is in the log for good,
// and pays by its length and its grade, once.
//
// Pure logic (runs in Node for the tests): the game says where the truck is, and shows and keeps what comes back.
import { GRADES } from '../world/Obstacles.js';

const BIN = 20;                   // m of trail to a piece of it
const ON = 4.5;                   // m off its line and still on it
const SHARE = 0.96;               // of its pieces driven: done
const SETTLE = 0.8;               // s on it before it is named (not each one crossed on the way somewhere)
const AGAIN = 90;                 // s off it before it is named again
const EDGE = 14;                  // m in from a map's edge a trail that runs on into the next map is counted to
const PAY = [0, 100, 300, 600, 1000, 1800, 3600];   // $ a kilometre, by grade
const LEAST = [0, 100, 200, 400, 700, 1200, 2500];

/** What a grade asks for, for the player. */
export const GRADE_NOTES = [null, 'A dirt road. Anything with wheels, taking it easy.', 'Low ledges, rollers and shallow mud. Four-wheel drive.', 'Ledges, rocks and logs to climb, axles crossed up. Low range.',
  'High ledges, deep gullies and mud holes. Low range and lockers; pick every line.', 'Ledges to half a metre and boulders. Lockers and big tyres, or the winch.',
  'Mud with no bottom, trenches deeper than your axles, walls of wet clay. Mud tyres let down, lockers, and the winch ready.'];

/** What finishing a trail pays: its length (m) by its grade, to the nearest $50. */
export const trailPay = (len, hard) => Math.max(LEAST[hard] || 0, Math.round((len / 1000) * (PAY[hard] || 0) / 50) * 50);
export const trailKey = (region, name) => `${region}/${name}`;

export class TrailLog {
  /** done: the keys of the trails driven already (the career's list: added to here). */
  constructor(done = []) {
    this.done = done;
    this.trails = new Map();       // key -> { key, region, name, hard, len, cover, first, count, n }
    this.on = null; this.onT = 0; this.named = null; this.offT = 0; this.bin = -1;
  }

  /** A map's graded trails (its worn tracks, world/Worn.js: worn; half: the map's half-size). */
  add(region, worn, half) {
    const p = {};
    for (const L of worn?.lines || []) {
      if (!(L.hard > 1)) continue;
      const n = Math.ceil(L.len / BIN), cover = new Uint8Array(n);
      let count = 0, first = null;
      for (let i = 0; i < n; i++) {
        worn.pointAt(L, Math.min(L.len, (i + 0.5) * BIN), p);
        if (Math.max(Math.abs(p.x), Math.abs(p.z)) > half - EDGE) cover[i] = 2; else { count++; first ||= { x: p.x, z: p.z }; }
      }
      const key = trailKey(region, L.name);
      this.trails.set(key, { key, region, name: L.name, hard: L.hard, len: count * BIN, cover, count, n: 0, first, line: L });
    }
  }

  isDone(key) { return this.done.includes(key); }
  progress(t) { return this.isDone(t.key) ? 1 : t.count ? t.n / t.count : 0; }
  /** How many of the trails that are in have been driven: { n, total }. */
  get tally() { let n = 0; for (const k of this.trails.keys()) if (this.isDone(k)) n++; return { n, total: this.trails.size }; }

  /**
   * The truck dt s on, at hit (the nearest worn track to it: world/Worn.js nearest; or null) of worn, on region's map:
   * null, or { enter: trail } the first moment it is properly on one, or { finish: trail, pay } when it is driven.
   */
  step(dt, region, worn, hit) {
    const L = hit && hit.d < ON ? worn.lines[hit.t] : null, t = L ? this.trails.get(trailKey(region, L.name)) : null;
    if (t !== this.on) { this.on = t; this.onT = 0; this.bin = -1; }
    if (!t) {
      if (this.named && (this.offT += dt) > AGAIN) this.named = null;
      return null;
    }
    this.onT += dt; this.offT = 0;
    // (each piece passed since the last look, so a fast truck or a slow frame leaves none out)
    const b = Math.min(t.cover.length - 1, Math.max(0, Math.floor(hit.s / BIN)));
    const from = this.bin < 0 || Math.abs(b - this.bin) > 3 ? b : this.bin;
    for (let i = Math.min(b, from); i <= Math.max(b, from); i++) if (!t.cover[i]) { t.cover[i] = 1; t.n++; }
    this.bin = b;
    if (!this.isDone(t.key) && t.n >= t.count * SHARE) {
      this.done.push(t.key);
      this.named = t.key;
      return { finish: t, pay: trailPay(t.len, t.hard) };
    }
    if (this.onT >= SETTLE && this.named !== t.key) { this.named = t.key; return { enter: t }; }
    return null;
  }
}

/** A trail's grade: { name, color, note }. */
export const gradeOf = (hard) => (GRADES[hard] ? { ...GRADES[hard], note: GRADE_NOTES[hard] } : null);
