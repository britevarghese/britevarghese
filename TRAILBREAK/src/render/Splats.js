// What lands on the camera's glass (pure: render/Lens.js draws it, the tests drive it): splats of mud, where they land,
// how they run, dry and go, and the film of dried spray that gathers with them; dry sand and dust, that only film it, and
// blow off again; and water: a sheet of it off a big
// splash, streaming down and gone in a moment, and the drops it leaves, that sit, run and dry. Water washes the mud off.

/** The most splats at once, the most big ones, and how long one stays (s). */
export const MOST = 44, BIG_MOST = 6, STAY = [6, 13];
/** The most drops of water at once, and how long one stays if it doesn't run off (s). */
export const DROPS = 72, DROP_STAY = [1.6, 4.5];
/** The middle of the picture kept clear: out to this share of the way to its sides (toEdge's measure). */
export const CLEAR = 0.66;

/** How far (x, y) (-1 to 1 across and up the picture) is from its middle: 1 at the middle of a side, more in a corner. */
export const outness = (x, y) => Math.cbrt(Math.abs(x) ** 3 + Math.abs(y) ** 3);
/** Where a splat that would land at (x, y) goes: there, if it is out at the sides; else straight out to them. r: 0 to 1, random. */
export function toEdge(x, y, r) {
  let n = outness(x, y);
  if (n < 0.05) { const a = r * Math.PI * 2; x = Math.cos(a); y = Math.sin(a) * 0.9; n = outness(x, y); }
  if (n >= CLEAR + 0.06) return [Math.max(-1.04, Math.min(1.04, x)), Math.max(-1.04, Math.min(1.04, y))];
  const to = (CLEAR + 0.08 + 0.32 * r) / n;
  return [x * to, y * to];
}

export class Splats {
  constructor() {
    this.blots = [];                 // { x, y, size, seed, t, stay, run, thick, stretch, col }
    this.film = 0; this.due = 0; this.tint = [0.2, 0.15, 0.1]; this.dry = 0;
    this.drops = [];                 // { x, y, size, seed, t, stay, v, tail }
    this.sheet = 0; this.slosh = 0; this.next = 0; this.dueW = 0; this.flow = 0;
  }

  /** Something wet hits the glass at (x, y) (-1 to 1), `size` across (a share of the picture's height), of colour col. */
  hit(x, y, size, col) {
    const big = size > 0.045;
    if (big && this.blots.filter((b) => b.size > 0.045 && b.t < b.stay * 0.7).length >= BIG_MOST) size = 0.02 + 0.02 * Math.random();
    if (this.blots.length >= MOST) this.blots.shift();                 // (the oldest goes)
    [x, y] = toEdge(x, y, Math.random());
    const k = Math.min(1, size / 0.06);
    this.blots.push({ x, y, size, seed: Math.random(), t: 0, stay: STAY[0] + (STAY[1] - STAY[0]) * (0.35 * Math.random() + 0.65 * k), run: 0, runs: k > 0.4 && Math.random() < 0.6 ? 0.3 + 0.7 * Math.random() : 0, thick: 0.86 + 0.1 * Math.random(), stretch: Math.random(), col: [...col] });
    this.film = Math.min(1, this.film + size * 1.1);
    this.tint = col; this.dry = 0;
  }

  /** Dry sand or dust hits the glass, `size` across, of colour col: it doesn't stick, but for the finest of it, a dusty film round the edges. */
  dust(size, col) {
    const k = Math.min(1, size * 2);
    this.film = Math.min(0.55, Math.max(this.film, Math.min(0.55, this.film + size * 0.35)));
    this.tint = this.tint.map((t, i) => t + (col[i] - t) * k); this.dry = 1;
  }

  /** Clean water hits the glass at (x, y), a drop `size` in radius (a share of the picture's height): the big ones out at the sides, a few fine ones anywhere. */
  wet(x, y, size) {
    if (this.drops.length >= DROPS) this.drops.shift();
    if (size > 0.009 || Math.random() < 0.7) [x, y] = toEdge(x, y, Math.random());
    this.drops.push({ x, y, size, seed: Math.random(), t: 0, stay: DROP_STAY[0] + (DROP_STAY[1] - DROP_STAY[0]) * Math.random(), v: 0, tail: 0 });
    // (and takes what mud it lands on with it)
    for (const b of this.blots) if (Math.abs(b.x - x) < 0.12 && Math.abs(b.y - y) < 0.2) b.t += b.stay * Math.min(0.5, size * 12);
  }

  /**
   * dt s on, mud flung about it `k` hard (0 to 1) of colour col; wash: how hard rain or water washes it (0 to 1); water:
   * how hard clean water is thrown at it (0 to 1).
   */
  update(dt, k = 0, col = [0.2, 0.15, 0.1], wash = 0, water = 0) {
    wash = Math.max(wash, Math.min(1, water * 1.3));
    this.dueW = Math.min(6, this.dueW + dt * 60 * water * (0.25 + 0.75 * water));
    while (this.dueW > 1) {
      this.dueW -= 1;
      const r = Math.random();
      this.wet(Math.random() * 2 - 1, Math.random() * 2 - 0.9, r < 0.5 ? 0.003 + 0.005 * Math.random() : r < 0.86 ? 0.008 + 0.01 * Math.random() : 0.018 + 0.016 * Math.random());
    }
    // (a slosh of it over the glass as the truck drives in, and now and then after: down it and gone within a second)
    this.next -= dt * water;
    if (water > 0.5 && this.next <= 0) { this.slosh = 0.45 + 0.55 * water * Math.random(); this.next = 1.6 + 2.2 * Math.random(); }
    else if (water < 0.05) this.next = Math.min(this.next, 0.1);
    this.slosh = Math.max(0, this.slosh - dt * 1.3);
    this.sheet += (this.slosh - this.sheet) * Math.min(1, dt * 9);
    this.flow += dt * (0.3 + this.sheet);
    for (const d of this.drops) {
      d.t += dt;
      // (one big enough to break away runs, in fits and starts, faster the bigger, smearing out behind it; the rest sit)
      const go = d.size > 0.0125 && Math.sin(d.t * 2.3 + d.seed * 40) + 3 * this.sheet > -0.2 ? (d.size - 0.009) * 26 * (1 + this.sheet * 2) : 0;
      d.v += (go - d.v) * Math.min(1, dt * 4);
      d.y -= d.v * dt; d.tail += (Math.min(9, d.v * 0.5 / d.size) - d.tail) * Math.min(1, dt * 3);
      if (d.v > 0.05) d.size = Math.max(0.006, d.size - d.v * dt * 0.012);
    }
    if (this.drops.some((d) => d.t >= d.stay || d.y < -1.15)) this.drops = this.drops.filter((d) => d.t < d.stay && d.y >= -1.15);
    this.due = Math.min(3, this.due + dt * 15 * k * (0.3 + 0.7 * k));
    while (this.due > 1) {
      this.due -= 1;
      const r = Math.random();
      this.hit(Math.random() * 2 - 1, Math.random() * 2 - 1.15, r < 0.62 ? 0.006 + 0.012 * Math.random() : r < 0.92 ? 0.018 + 0.026 * Math.random() : 0.045 + 0.05 * Math.random() * (0.5 + k), col);
    }
    for (const b of this.blots) {
      b.t += dt * (1 + 9 * wash);
      if (b.runs) b.run += (b.runs * (1 + 2 * wash) - b.run) * Math.min(1, dt * (0.35 + 2 * wash)) * (b.t < b.stay * 0.4 || wash > 0 ? 1 : 0);
    }
    if (this.blots.some((b) => b.t >= b.stay)) this.blots = this.blots.filter((b) => b.t < b.stay);
    this.dry = Math.max(0, this.dry - dt / 20);
    this.film = Math.max(0, this.film - dt * (0.025 + 0.05 * this.dry + 0.5 * wash));
  }

  clean() { this.blots.length = 0; this.film = 0; this.due = 0; this.drops.length = 0; this.sheet = this.slosh = 0; this.next = 0; this.dueW = 0; }
}
