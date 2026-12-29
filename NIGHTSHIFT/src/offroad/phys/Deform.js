// From TRAILBREAK (this repository, branch claude/sweet-volta-hxo6tl, e2217a5): its off-road physics, as it is there. What joins it to this game: ../Rig.js.
// Ruts: how far soft ground (mud, sand, snow) has been pressed down, on a sparse grid of small cells. Tyres stamp
// it (Vehicle.js) and it never springs back, so every truck that passes deepens the track for the next one. The
// ground's height subtracts it; the renderer rebuilds the terrain where it changed (dirty chunks, and which quarters
// of them: the finest terrain patches are a quarter of a chunk).

const CELL = 0.25;          // m
const N = 64;               // cells per chunk side (16 m)
const SPAN = CELL * N;
const RUN = 16;             // s: how long soupy mud goes on running back into a rut (settle)
const STEP = 0.4;          // s between its steps
const KEEP = 2.8;           // m about a truck its ruts are left as they are
const REACH = 4;            // cells: how far a change shows in the terrain drawn round it (see markNear)

export class DeformGrid {
  constructor() {
    this.chunks = new Map();
    this.dirty = new Set();
    this.quads = new Map();     // dirty chunk -> which quarters changed (bits 1 << (qx + 2 qz))
    this.taken = new Map();     // (the same, for the chunks the last takeDirty returned)
    this.lastKey = NaN;         // the chunk the last lookup found (most lookups land in the same one), while the
    this.lastChunk = undefined; // chunks stay as many as they were then
    this.lastSize = -1;
    this.version = 0;
    this.fresh = new Map();     // chunk -> how long since a tyre last pressed it (s), while its mud may still run (settle)
    this.waits = new Map();        // and how long each has waited for its turn to settle (s)
  }

  static key(cx, cz) { return cx * 65536 + cz; }

  chunk(cx, cz, create) {
    const k = cx * 65536 + cz;
    let c = this.chunks.get(k);
    if (!c && create) { c = new Float32Array(N * N); this.chunks.set(k, c); }
    return c;
  }

  cell(ix, iz) {
    const cx = Math.floor(ix / N), cz = Math.floor(iz / N), k = cx * 65536 + cz;
    let c;
    if (k === this.lastKey && this.lastSize === this.chunks.size) c = this.lastChunk;
    else { c = this.chunks.get(k); this.lastKey = k; this.lastChunk = c; this.lastSize = this.chunks.size; }
    if (!c) return 0;
    return c[(iz - cz * N) * N + (ix - cx * N)];
  }

  /** Depth (m, >= 0) at (x, z), bilinear between cell centres. */
  get(x, z) {
    if (this.chunks.size === 0) return 0;
    const fx = x / CELL - 0.5, fz = z / CELL - 0.5;
    const ix = Math.floor(fx), iz = Math.floor(fz);
    const tx = fx - ix, tz = fz - iz;
    const a = this.cell(ix, iz), b = this.cell(ix + 1, iz), c = this.cell(ix, iz + 1), d = this.cell(ix + 1, iz + 1);
    return (a * (1 - tx) + b * tx) * (1 - tz) + (c * (1 - tx) + d * tx) * tz;
  }

  /**
   * Press the ground down under a tyre's contact patch: a rectangle centred on (x, z) with its long axis along
   * (fx, fz), half width hw and half length hl. Cells are pressed to at least `press` (soft edges) and then dug
   * `dig` deeper; nothing goes below maxSink(x, z). Returns the depth at the centre.
   */
  stamp(x, z, fx, fz, hw, hl, press, dig, maxSink) {
    const fl = Math.hypot(fx, fz) || 1;
    fx /= fl; fz /= fl;
    const ext = Math.max(hw, hl) + CELL;
    const i0 = Math.floor((x - ext) / CELL), i1 = Math.floor((x + ext) / CELL);
    const k0 = Math.floor((z - ext) / CELL), k1 = Math.floor((z + ext) / CELL);
    const edge = 0.08;
    for (let ix = i0; ix <= i1; ix++) {
      for (let iz = k0; iz <= k1; iz++) {
        const px = (ix + 0.5) * CELL - x, pz = (iz + 0.5) * CELL - z;
        const along = Math.abs(px * fx + pz * fz), across = Math.abs(-px * fz + pz * fx);
        if (along > hl + edge || across > hw + edge) continue;
        const wA = along <= hl ? 1 : 1 - (along - hl) / edge;
        const wC = across <= hw ? 1 : 1 - (across - hw) / edge;
        const w = wA * wC;
        const cxk = Math.floor(ix / N), czk = Math.floor(iz / N);
        const lim = maxSink((ix + 0.5) * CELL, (iz + 0.5) * CELL);
        if (lim <= 0) continue;
        const c = this.chunk(cxk, czk, true);
        const i = (iz - czk * N) * N + (ix - cxk * N);
        const cur = c[i];
        const next = Math.min(lim, Math.max(cur, press * w) + dig * w);
        if (next > cur + 1e-5) {
          c[i] = next;
          this.dirty.add(cxk * 65536 + czk);
          this.markNear(cxk, czk, ix - cxk * N, iz - czk * N);
          this.fresh.set(cxk * 65536 + czk, 0);
          this.version++;
        }
      }
    }
    return this.get(x, z);
  }

  /**
   * A tyre sunk in soft mud shoves it aside ahead of it: the ground pressed to the tyre's own round shape, its hub
   * over (x, z), its radius r, rolling along (fx, fz), half width hw, its bottom z deep; k: how much of the way (firm
   * mud holds a wall ahead of the tyre, which it has to climb; soup none). Half a cell ahead of the round (lead), so that
   * the ground drawn straight from one cell to the next stands nowhere proud of it. Nothing goes below maxSink(x, z).
   */
  shove(x, z, fx, fz, hw, r, deep, k, maxSink) {
    const lead = CELL / 2, reach = Math.sqrt(Math.max(0, 2 * r * deep - deep * deep)) + lead, ext = reach + hw + CELL, edge = 0.08;
    const i0 = Math.floor((x - ext) / CELL), i1 = Math.floor((x + ext) / CELL), k0 = Math.floor((z - ext) / CELL), k1 = Math.floor((z + ext) / CELL);
    for (let ix = i0; ix <= i1; ix++) for (let iz = k0; iz <= k1; iz++) {
      const px = (ix + 0.5) * CELL - x, pz = (iz + 0.5) * CELL - z, along = Math.max(0, Math.abs(px * fx + pz * fz) - lead), across = Math.abs(-px * fz + pz * fx);
      if (along >= reach - lead || across > hw + edge) continue;
      const want = (deep - r + Math.sqrt(r * r - along * along)) * k * (across <= hw ? 1 : 1 - (across - hw) / edge);
      const cx = Math.floor(ix / N), cz = Math.floor(iz / N), li = ix - cx * N, lk = iz - cz * N, i = lk * N + li, c = this.chunk(cx, cz, false);
      if (want <= (c ? c[i] : 0) + 1e-3) continue;
      const lim = maxSink((ix + 0.5) * CELL, (iz + 0.5) * CELL), next = Math.min(lim, want), g = c || this.chunk(cx, cz, true);
      if (next <= g[i] + 1e-3) continue;
      g[i] = next;
      this.dirty.add(cx * 65536 + cz); this.fresh.set(cx * 65536 + cz, 0);
      this.markNear(cx, cz, li, lk);
      this.version++;
    }
  }

  /** Soup running in under a tyre hanging in the hole it dug: the ground within r of (x, z) comes up by `up` m, to no higher than it lay. */
  fill(x, z, r, up) {
    for (let ix = Math.floor((x - r) / CELL); ix <= Math.floor((x + r) / CELL); ix++) for (let iz = Math.floor((z - r) / CELL); iz <= Math.floor((z + r) / CELL); iz++) {
      const cx = Math.floor(ix / N), cz = Math.floor(iz / N), c = this.chunk(cx, cz, false), li = ix - cx * N, lk = iz - cz * N, i = lk * N + li;
      if (!c || c[i] <= 0) continue;
      c[i] = Math.max(0, c[i] - up);
      this.dirty.add(cx * 65536 + cz); this.fresh.set(cx * 65536 + cz, 0);
      this.markNear(cx, cz, li, lk);
      this.version++;
    }
  }

  /**
   * Soupy mud runs back into the ruts pressed in it: their walls slump and their floors fill, by about half in RUN
   * seconds in the softest, then they keep (the water drained out of them, the mud has set). slump(x, z): how readily
   * it runs there (0: not at all, to 1); keep: the trucks near by ([{ x, z }]), whose ruts under them stay. A chunk every
   * STEP seconds a turn, so a frame settles one or none. lies(x, z), where the ground is loose and dry (sand): the steepest it
   * can lie, down one cell to the next (m; 0 elsewhere): a wall steeper than that runs down into the rut, at once. Returns how
   * many cells moved.
   */
  settle(dt, keep, slump, lies = null) {
    if (!this.fresh.size) return 0;
    // (the chunk that has waited longest for its turn)
    let key = 0, most = -1;
    for (const [k, t] of this.fresh) {
      if (t + dt > RUN) { this.fresh.delete(k); this.waits.delete(k); continue; }
      this.fresh.set(k, t + dt);
      const w = (this.waits.get(k) || 0) + dt;
      this.waits.set(k, w);
      if (w > most) { most = w; key = k; }
    }
    if (most < STEP) return 0;
    const h = Math.min(1, most); this.waits.set(key, 0);
    let moved = 0;
    {
      const cx = Math.round(key / 65536), cz = key - cx * 65536, c = this.chunks.get(key);
      if (!c) { this.fresh.delete(key); this.waits.delete(key); return 0; }
      // (whether any of it is soft enough, by its corners and middle: a firm chunk costs nothing)
      let soft = false;
      for (let j = 0; j < 25 && !soft; j++) { const x = (cx + (j % 5) / 4) * SPAN, z = (cz + Math.floor(j / 5) / 4) * SPAN; soft = slump(x, z) > 0 || (lies !== null && lies(x, z) > 0); }
      if (!soft) { this.fresh.delete(key); this.waits.delete(key); return 0; }
      let any = false;
      const old = (this._old ||= new Float32Array(N * N)); old.set(c);
      for (let lz = 0; lz < N; lz++) for (let lx = 0; lx < N; lx++) {
        const i = lz * N + lx, d = old[i];
        const l = lx > 0 ? old[i - 1] : d, r = lx < N - 1 ? old[i + 1] : d, u = lz > 0 ? old[i - N] : d, b = lz < N - 1 ? old[i + N] : d;
        if (d + l + r + u + b < 0.02) continue;
        const x = (cx * N + lx + 0.5) * CELL, z = (cz * N + lz + 0.5) * CELL;
        let near = false;
        for (const p of keep) if ((p.x - x) ** 2 + (p.z - z) ** 2 < KEEP * KEEP) { near = true; break; }
        if (near) continue;
        const s = slump(x, z);
        if (s <= 0) {
          const most = lies ? lies(x, z) : 0; if (most <= 0) continue;
          // (what is too high over a cell beside it goes down into that: half of it each turn, as much as comes in from the others)
          let n = d; for (const q of [l, r, u, b]) { const over = Math.abs(q - d) - most; if (over > 0) n += Math.sign(q - d) * over * 0.22; }
          n = Math.max(0, n); if (Math.abs(n - d) < 1e-3) continue;
          c[i] = n; any = true; moved++; this.markNear(cx, cz, lx, lz); continue;
        }
        // (the walls run down into the floor; and the floor rises, the mud round it pushing in)
        const n = Math.max(0, d + ((l + r + u + b) / 4 - d) * Math.min(0.5, 0.22 * s * h) - d * 0.045 * s * h);
        if (Math.abs(n - d) < 2e-5) continue;
        c[i] = n; any = true; moved++;
        this.markNear(cx, cz, lx, lz);
      }
      if (any) { this.dirty.add(key); this.version++; }
    }
    return moved;
  }

  /**
   * Mark the quarters of the chunks whose drawn ground a changed cell (li, lk of chunk cx, cz) reaches: its own, and
   * its neighbours' where it lies within REACH cells of them (a point's height reads the cells round it, its berm
   * the ruts half a metre off, its normal the next point's).
   */
  markNear(cx, cz, li, lk) {
    const M = REACH, H = N / 2, edge = li < M || li >= N - M || lk < M || lk >= N - M;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if ((dx || dz) && !edge) continue;
      const x = li - dx * N, z = lk - dz * N;
      if (x < -M || x >= N + M || z < -M || z >= N + M) continue;
      const x0 = Math.max(0, x - M) >= H ? 1 : 0, x1 = Math.min(N - 1, x + M) >= H ? 1 : 0;
      const z0 = Math.max(0, z - M) >= H ? 2 : 0, z1 = Math.min(N - 1, z + M) >= H ? 2 : 0;
      const key = (cx + dx) * 65536 + cz + dz;
      if (dx || dz) this.dirty.add(key);
      this.quads.set(key, (this.quads.get(key) | 0) | (1 << (x0 + z0)) | (1 << (x1 + z0)) | (1 << (x0 + z1)) | (1 << (x1 + z1)));
    }
  }

  /** Chunk keys changed since the last call (for the renderer). */
  takeDirty() {
    if (this.dirty.size === 0) return null;
    const out = [...this.dirty];
    this.dirty.clear();
    const t = this.taken;
    this.taken = this.quads; this.quads = t; t.clear();
    return out;
  }

  /** Chunk key -> world rectangle [x0, z0, x1, z1]. */
  static bounds(key) {
    const cx = Math.round(key / 65536), cz = key - cx * 65536;
    return [cx * SPAN, cz * SPAN, (cx + 1) * SPAN, (cz + 1) * SPAN];
  }
}

export const DEFORM_CELL = CELL;
export const DEFORM_SPAN = SPAN;
