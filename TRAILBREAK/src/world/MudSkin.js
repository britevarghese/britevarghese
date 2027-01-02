// The skin of soft ground: what is seen of the ruts pressed in it (mud, sand, snow), on a sparse grid of small cells, 128 by 128 of them to 16 m of
// ground. The ground the tyres feel is world/Deform.js, in cells twice as wide, which all the driving was worked out on; each time a tyre presses that,
// it presses this as deep (world/World.js deform), here with walls a hand wide. And what it presses out goes somewhere: most of it up in a bank either
// side of the rut (heap), in lumps, where the cells are less than nothing: that much higher than the ground lay. The banks are loose stuff; a tyre
// goes through them as if they weren't there. Near the trucks the picture's ground follows the cells as they change, on the graphics card
// (render/MudMap.js, by `rects`); farther off the renderer rebuilds the terrain where it changed (dirty chunks, and which quarters of them).

const CELL = 0.125;         // m
const N = 128;              // cells per chunk side (16 m)
const SPAN = CELL * N;
const RUN = 16;             // s: how long soupy mud goes on running back into a rut (settle)
const STEP = 0.4;          // s between its steps
const KEEP = 2.8;           // m about a truck its ruts are left as they are
const REACH = 8;            // cells: how far a change shows in the terrain drawn round it (see mark)
const MOST = 900;           // chunks kept (58 MB): past that the oldest far from here are forgotten, some 10 km of soft track behind
const BANK = 0.36;          // m: how far out from the rut's edge its bank lies, and how high it can pile (m)
const HEAP = 0.2;
const EDGE = 0.075;         // m: how far either side of a tyre's edge the ground goes from pressed to not

// (how it lies in lumps: about 1, a few hands across, and on those clods of a cell each, by where it is)
const rnd = (a, b, k) => { let h = Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(k, 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const lump = (ix, iz) => {
  const x = ix * 0.37, z = iz * 0.37, i = Math.floor(x), k = Math.floor(z), u = x - i, v = z - k, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  const n = (rnd(i, k, 1) * (1 - a) + rnd(i + 1, k, 1) * a) * (1 - b) + (rnd(i, k + 1, 1) * (1 - a) + rnd(i + 1, k + 1, 1) * a) * b, c = rnd(ix, iz, 2);
  return 0.35 + 0.85 * n + 0.75 * c * c;
};

export class MudSkin {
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
    this.blocks = new Map();       // chunk -> which of its 4 m squares have ever had a rut or a bank in them (bits 1 << (bx + 4 bz)): render/Terrain.js is finest there
    this.rects = new Map();        // chunk -> the cells of it changed since render/MudMap.js last took them [x0, z0, x1, z1]
  }

  static key(cx, cz) { return cx * 65536 + cz; }

  chunk(cx, cz, create) {
    const k = cx * 65536 + cz;
    let c = this.chunks.get(k);
    if (!c && create) { c = new Float32Array(N * N); this.chunks.set(k, c); if (this.chunks.size > MOST) this.forget(cx, cz); }
    return c;
  }

  /** The chunk longest here, far from (cx, cz) and with nothing going on in it, let go. */
  forget(cx, cz) {
    for (const k of this.chunks.keys()) { const x = Math.round(k / 65536), z = k - x * 65536; if (this.fresh.has(k) || Math.max(Math.abs(x - cx), Math.abs(z - cz)) < 14) continue; this.chunks.delete(k); this.waits.delete(k); this.lastSize = -1; this.mark(x * N, z * N, x * N + N - 1, z * N + N - 1, false); this.blocks.delete(k); return; }
  }

  cell(ix, iz) {
    const cx = Math.floor(ix / N), cz = Math.floor(iz / N), k = cx * 65536 + cz;
    let c;
    if (k === this.lastKey && this.lastSize === this.chunks.size) c = this.lastChunk;
    else { c = this.chunks.get(k); this.lastKey = k; this.lastChunk = c; this.lastSize = this.chunks.size; }
    if (!c) return 0;
    return c[(iz - cz * N) * N + (ix - cx * N)];
  }

  /** How deep the ground is pressed at (x, z) (m, >= 0: a bank beside a rut counts for nothing), bilinear between cell centres. */
  get(x, z) {
    if (this.chunks.size === 0) return 0;
    const fx = x / CELL - 0.5, fz = z / CELL - 0.5;
    const ix = Math.floor(fx), iz = Math.floor(fz);
    const tx = fx - ix, tz = fz - iz;
    const a = Math.max(0, this.cell(ix, iz)), b = Math.max(0, this.cell(ix + 1, iz)), c = Math.max(0, this.cell(ix, iz + 1)), d = Math.max(0, this.cell(ix + 1, iz + 1));
    return (a * (1 - tx) + b * tx) * (1 - tz) + (c * (1 - tx) + d * tx) * tz;
  }

  /** The same with the banks in it, as it is drawn: less than nothing where the mud is piled up. */
  raw(x, z) {
    if (this.chunks.size === 0) return 0;
    const fx = x / CELL - 0.5, fz = z / CELL - 0.5, ix = Math.floor(fx), iz = Math.floor(fz), tx = fx - ix, tz = fz - iz;
    return (this.cell(ix, iz) * (1 - tx) + this.cell(ix + 1, iz) * tx) * (1 - tz) + (this.cell(ix, iz + 1) * (1 - tx) + this.cell(ix + 1, iz + 1) * tx) * tz;
  }

  /**
   * Press the ground down under a tyre's contact patch: a rectangle centred on (x, z) with its long axis along
   * (fx, fz), half width hw and half length hl. Cells are pressed to at least `press` (soft edges) and then dug
   * `dig` deeper; nothing goes below maxSink(x, z). spoil: how much of what is pressed out piles up beside it, the more to
   * one side the more the tyre slides that way (side, -1 to 1: to the left of the way it points). Returns the depth at the centre.
   */
  stamp(x, z, fx, fz, hw, hl, press, dig, maxSink, spoil = 0, side = 0, rough = 1) {
    const fl = Math.hypot(fx, fz) || 1;
    fx /= fl; fz /= fl;
    const ext = Math.max(hw, hl) + CELL;
    const i0 = Math.floor((x - ext) / CELL), i1 = Math.floor((x + ext) / CELL);
    const k0 = Math.floor((z - ext) / CELL), k1 = Math.floor((z + ext) / CELL);
    let a0 = 1e9, b0 = 1e9, a1 = -1e9, b1 = -1e9, out = 0;
    for (let ix = i0; ix <= i1; ix++) {
      for (let iz = k0; iz <= k1; iz++) {
        const px = (ix + 0.5) * CELL - x, pz = (iz + 0.5) * CELL - z;
        const along = Math.abs(px * fx + pz * fz), across = Math.abs(-px * fz + pz * fx);
        if (along > hl + EDGE || across > hw + EDGE) continue;
        // (its edge a cell wide: a rut lying across the cells at a slant had teeth down its sides)
        const w = Math.min(1, (hl + EDGE - along) / (2 * EDGE)) * Math.min(1, (hw + EDGE - across) / (2 * EDGE)), cur = this.cell(ix, iz), want = Math.max(cur, press * w) + dig * w;
        if (want <= cur + 1e-5) continue;
        const lim = maxSink((ix + 0.5) * CELL, (iz + 0.5) * CELL);
        if (lim <= 0) continue;
        const next = Math.min(lim, want);
        if (next <= cur + 1e-5) continue;
        const cx = Math.floor(ix / N), cz = Math.floor(iz / N);
        this.chunk(cx, cz, true)[(iz - cz * N) * N + (ix - cx * N)] = next;
        out += next - Math.max(0, cur);
        if (ix < a0) a0 = ix; if (ix > a1) a1 = ix; if (iz < b0) b0 = iz; if (iz > b1) b1 = iz;
      }
    }
    if (a1 >= a0) { this.mark(a0, b0, a1, b1); if (spoil > 0) this.heap(x, z, fx, fz, hw, hl, out * spoil, side, maxSink, rough); }
    return this.get(x, z);
  }

  /**
   * What was pressed out of a tyre's rut piled up beside it: `vol` (m times cells), in a bank either side of the patch it pressed (stamp), highest
   * a hand from its edge and gone BANK out, in lumps (rough: 1 mud's clods, 0 none, as of sand). What falls into another rut fills that; nothing lies where the ground is firm (maxSink 0), and no
   * bank goes over HEAP.
   */
  heap(x, z, fx, fz, hw, hl, vol, side, maxSink, rough = 1) {
    if (!(vol > 1e-5)) return;
    const ext = Math.hypot(hw + BANK, hl) + CELL, i0 = Math.floor((x - ext) / CELL), i1 = Math.floor((x + ext) / CELL), k0 = Math.floor((z - ext) / CELL), k1 = Math.floor((z + ext) / CELL), B = (this._bank ||= []); let n = 0, sum = 0;
    for (let ix = i0; ix <= i1; ix++) for (let iz = k0; iz <= k1; iz++) {
      const px = (ix + 0.5) * CELL - x, pz = (iz + 0.5) * CELL - z; if (Math.abs(px * fx + pz * fz) > hl + CELL / 2) continue;
      const c = px * fz - pz * fx, o = Math.abs(c) - hw; if (o <= 0.03 || o >= BANK) continue;
      const w = (o < 0.11 ? 0.45 + 0.55 * (o - 0.03) / 0.08 : o < 0.19 ? 1 : (BANK - o) / (BANK - 0.19)) * Math.max(0, 1 + side * Math.sign(c)) * (1 + rough * (o < 0.1 ? 0.5 : 1) * (lump(ix, iz) - 1)); if (w <= 0) continue;
      B[n++] = ix; B[n++] = iz; B[n++] = w; sum += w;
    }
    if (!(sum > 0)) return;
    let a0 = 1e9, b0 = 1e9, a1 = -1e9, b1 = -1e9;
    for (let q = 0; q < n; q += 3) {
      const ix = B[q], iz = B[q + 1], cur = this.cell(ix, iz), top = -HEAP * (1 + rough * (lump(ix, iz) - 1)); if (cur <= top) continue;
      if (maxSink((ix + 0.5) * CELL, (iz + 0.5) * CELL) <= 0.01) continue;
      const cx = Math.floor(ix / N), cz = Math.floor(iz / N);
      this.chunk(cx, cz, true)[(iz - cz * N) * N + (ix - cx * N)] = Math.max(top, cur - vol * B[q + 2] / sum);
      if (ix < a0) a0 = ix; if (ix > a1) a1 = ix; if (iz < b0) b0 = iz; if (iz > b1) b1 = iz;
    }
    if (a1 >= a0) this.mark(a0, b0, a1, b1);
  }

  /**
   * A tyre sunk in soft mud shoves it aside ahead of it: the ground pressed to the tyre's own round shape, its hub
   * over (x, z), its radius r, rolling along (fx, fz), half width hw, its bottom z deep; k: how much of the way (firm
   * mud holds a wall ahead of the tyre, which it has to climb; soup none). Half a cell ahead of the round (lead), so that
   * the ground drawn straight from one cell to the next stands nowhere proud of it. Nothing goes below maxSink(x, z).
   * spoil, side: what it shoves piled up beside it, as by stamp.
   */
  shove(x, z, fx, fz, hw, r, deep, k, maxSink, spoil = 0, side = 0, rough = 1) {
    const lead = CELL / 2, reach = Math.sqrt(Math.max(0, 2 * r * deep - deep * deep)) + lead, ext = reach + hw + CELL;
    const i0 = Math.floor((x - ext) / CELL), i1 = Math.floor((x + ext) / CELL), k0 = Math.floor((z - ext) / CELL), k1 = Math.floor((z + ext) / CELL);
    let a0 = 1e9, b0 = 1e9, a1 = -1e9, b1 = -1e9, out = 0;
    for (let ix = i0; ix <= i1; ix++) for (let iz = k0; iz <= k1; iz++) {
      const px = (ix + 0.5) * CELL - x, pz = (iz + 0.5) * CELL - z, along = Math.max(0, Math.abs(px * fx + pz * fz) - lead), across = Math.abs(-px * fz + pz * fx);
      if (along >= reach - lead || across > hw + EDGE) continue;
      const want = (deep - r + Math.sqrt(r * r - along * along)) * k * Math.min(1, (hw + EDGE - across) / (2 * EDGE)), cur = this.cell(ix, iz);
      if (want <= cur + 1e-3) continue;
      const next = Math.min(maxSink((ix + 0.5) * CELL, (iz + 0.5) * CELL), want);
      if (next <= cur + 1e-3) continue;
      const cx = Math.floor(ix / N), cz = Math.floor(iz / N);
      this.chunk(cx, cz, true)[(iz - cz * N) * N + (ix - cx * N)] = next;
      out += next - Math.max(0, cur);
      if (ix < a0) a0 = ix; if (ix > a1) a1 = ix; if (iz < b0) b0 = iz; if (iz > b1) b1 = iz;
    }
    if (a1 >= a0) { this.mark(a0, b0, a1, b1); if (spoil > 0) this.heap(x, z, fx, fz, hw, reach, out * spoil, side, maxSink, rough); }
  }

  /** Soup running in under a tyre hanging in the hole it dug: the ground within r of (x, z) comes up by `up` m, to no higher than it lay. */
  fill(x, z, r, up) {
    const i0 = Math.floor((x - r) / CELL), i1 = Math.floor((x + r) / CELL), k0 = Math.floor((z - r) / CELL), k1 = Math.floor((z + r) / CELL); let any = false;
    for (let ix = i0; ix <= i1; ix++) for (let iz = k0; iz <= k1; iz++) {
      const cx = Math.floor(ix / N), cz = Math.floor(iz / N), c = this.chunk(cx, cz, false), i = (iz - cz * N) * N + ix - cx * N;
      if (!c || c[i] <= 0) continue;
      c[i] = Math.max(0, c[i] - up); any = true;
    }
    if (any) this.mark(i0, k0, i1, k1);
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
      let any = false, m0 = N, n0 = N, m1 = -1, n1 = -1;
      const old = (this._old ||= new Float32Array(N * N)); old.set(c);
      for (let lz = 0; lz < N; lz++) for (let lx = 0; lx < N; lx++) {
        const i = lz * N + lx, d = old[i];
        const l = lx > 0 ? old[i - 1] : d, r = lx < N - 1 ? old[i + 1] : d, u = lz > 0 ? old[i - N] : d, b = lz < N - 1 ? old[i + N] : d;
        if (Math.abs(d) + Math.abs(l) + Math.abs(r) + Math.abs(u) + Math.abs(b) < 0.02) continue;
        const x = (cx * N + lx + 0.5) * CELL, z = (cz * N + lz + 0.5) * CELL;
        let near = false;
        for (const p of keep) if ((p.x - x) ** 2 + (p.z - z) ** 2 < KEEP * KEEP) { near = true; break; }
        if (near) continue;
        const s = slump(x, z);
        if (s <= 0) {
          const most = lies ? lies(x, z) : 0; if (most <= 0) continue;
          // (what is too high over a cell beside it goes down into that: half of it each turn, as much as comes in from the others)
          let n = d; for (const q of [l, r, u, b]) { const over = Math.abs(q - d) - most; if (over > 0) n += Math.sign(q - d) * over * 0.22; }
          if (Math.abs(n - d) < 1e-3) continue;
          c[i] = n; any = true; moved++; if (lx < m0) m0 = lx; if (lx > m1) m1 = lx; if (lz < n0) n0 = lz; if (lz > n1) n1 = lz; continue;
        }
        // (the walls run down into the floor; and the floor rises, the mud round it pushing in, as its banks go down)
        const n = d + ((l + r + u + b) / 4 - d) * Math.min(0.9, 0.88 * s * h) - d * 0.045 * s * h;
        if (Math.abs(n - d) < 2e-5) continue;
        c[i] = n; any = true; moved++;
        if (lx < m0) m0 = lx; if (lx > m1) m1 = lx; if (lz < n0) n0 = lz; if (lz > n1) n1 = lz;
      }
      if (any) { const f = this.fresh.get(key); this.mark(cx * N + m0, cz * N + n0, cx * N + m1, cz * N + n1, false); this.fresh.set(key, f); }
    }
    return moved;
  }

  /**
   * The cells from (i0, k0) to (i1, k1) (counted over all the ground) have changed: their chunks are to be drawn again, and the quarters of
   * them whose drawn ground those cells reach, their own and their neighbours' within REACH cells (a point's normal reads the next point's height).
   * pressed: by a tyre, and so its mud may run for a while (settle).
   */
  mark(i0, k0, i1, k1, pressed = true) {
    this.version++;
    const H = N / 2;
    for (let cx = Math.floor((i0 - REACH) / N); cx <= Math.floor((i1 + REACH) / N); cx++) for (let cz = Math.floor((k0 - REACH) / N); cz <= Math.floor((k1 + REACH) / N); cz++) {
      const key = cx * 65536 + cz, x0 = i0 - cx * N, x1 = i1 - cx * N, z0 = k0 - cz * N, z1 = k1 - cz * N;
      if (x1 >= 0 && x0 < N && z1 >= 0 && z0 < N) {
        if (pressed) this.fresh.set(key, 0);
        { let b = this.blocks.get(key) | 0; for (let bx = Math.max(0, x0) >> 5; bx <= Math.min(N - 1, x1) >> 5; bx++) for (let bz = Math.max(0, z0) >> 5; bz <= Math.min(N - 1, z1) >> 5; bz++) b |= 1 << (bx + 4 * bz); this.blocks.set(key, b); }
        const r = this.rects.get(key), a = Math.max(0, x0), b = Math.max(0, z0), c = Math.min(N - 1, x1), d = Math.min(N - 1, z1);
        if (!r) this.rects.set(key, [a, b, c, d]); else { if (a < r[0]) r[0] = a; if (b < r[1]) r[1] = b; if (c > r[2]) r[2] = c; if (d > r[3]) r[3] = d; }
      }
      const qx0 = Math.max(0, x0 - REACH) >= H ? 1 : 0, qx1 = Math.min(N - 1, x1 + REACH) >= H ? 1 : 0, qz0 = Math.max(0, z0 - REACH) >= H ? 2 : 0, qz1 = Math.min(N - 1, z1 + REACH) >= H ? 2 : 0;
      this.dirty.add(key);
      this.quads.set(key, (this.quads.get(key) | 0) | (1 << (qx0 + qz0)) | (1 << (qx1 + qz0)) | (1 << (qx0 + qz1)) | (1 << (qx1 + qz1)));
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

export const SKIN_CELL = CELL;
export const SKIN_SPAN = SPAN;
export const SKIN_N = N;
