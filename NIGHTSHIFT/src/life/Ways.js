// The way on foot from a house's door to the street, round walls, houses and gardens, however far back it stands. (Only what could be seen straight from the door, or
// through one gate, within 45 m, was a way: in the middle of Thalassery nobody ever came out of their house.) Looked for a little each frame, once for each door.
const hyp = Math.hypot, CELL = 0.8, N = 320, H = N / 2, FAR = 110, MOST = 14000;

export class Ways {
  constructor(life) { this.life = life; this.done = new Map(); this.asked = new Set(); this.q = []; this.job = null; this.stats = { found: 0, none: 0, steps: 0 }; this.g = new Float32Array(N * N); this.from = new Int32Array(N * N); this.st = new Uint16Array(N * N); this.bl = new Int8Array(N * N); this.bs = new Uint16Array(N * N); this.stamp = 0; }
  key(d) { return `${Math.round(d.x * 2)},${Math.round(d.z * 2)}`; }
  /** { path: [{ x, z }, ...] from the door to the street, seg: that stretch of it, end }, null: there is none, undefined: not known yet (it's being looked for). */
  of(door, skip = null) { const k = this.key(door), w = this.done.get(k); if (w !== undefined) return w; if (!this.asked.has(k)) { this.asked.add(k); this.q.push({ k, door, skip }); } return undefined; }
  clear() { this.done.clear(); this.asked.clear(); this.q.length = 0; this.job = null; }

  _begin({ k, door, skip }) {
    const L = this.life.game.peds?.layout, G = L?.pedNear?.(door.x, door.z, FAR, 4) || []; if (!G.length) return this._end(k, null);
    if (++this.stamp > 65000) { this.st.fill(0); this.bs.fill(0); this.stamp = 1; }
    const J = this.job = { k, door, skip, G, heap: [], n: 0, L }, s = H * N + H; this.g[s] = 0; this.from[s] = -1; this.st[s] = this.stamp; J.heap.push([this._h(J, 0, 0), s]);
  }
  _end(k, w) { this.done.set(k, w); this.job = null; if (w) this.stats.found++; else this.stats.none++; if (this.done.size > 1500) { const o = this.done.keys().next().value; this.done.delete(o); this.asked.delete(o); } }
  _h(J, ix, iz) { const x = J.door.x + ix * CELL, z = J.door.z + iz * CELL; let m = 1e9; for (const q of J.G) m = Math.min(m, hyp(q.x - x, q.z - z)); return m * 1.15; }
  // can one stand there: nothing knee-high or over, no road (but its very edge, where the way comes out)
  _shut(J, ix, iz) {
    const i = (iz + H) * N + ix + H; if (this.bs[i] === this.stamp) return this.bl[i] === 1; this.bs[i] = this.stamp; const x = J.door.x + ix * CELL, z = J.door.z + iz * CELL, W = this.life.game.world, y = W.groundHeight(x, z), T = (this._t ||= []); let shut = !Number.isFinite(y);
    if (!shut) for (const c of W.collision.query(x - 0.35, z - 0.35, x + 0.35, z + 0.35, T)) { if (c === J.skip || c.off || c.kind === 'none' || c.gate || c.h < y + 0.45) continue; const dx = x - c.cx, dz = z - c.cz; if (Math.abs(dx * c.cos - dz * c.sin) < c.hx + 0.3 && Math.abs(dx * c.sin + dz * c.cos) < c.hz + 0.3) { shut = true; break; } }
    if (!shut && W.layout.onCarriageway?.(x, z, -0.2) && !J.G.some((q) => hyp(q.x - x, q.z - z) < 2)) shut = true; this.bl[i] = shut ? 1 : 0; return shut;
  }
  _pop(A) { const top = A[0], b = A.pop(); if (A.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= A.length) break; if (c + 1 < A.length && A[c + 1][0] < A[c][0]) c++; if (A[c][0] >= b[0]) break; A[i] = A[c]; i = c; } A[i] = b; } return top; }
  _push(A, e) { let i = A.length; A.push(e); while (i) { const p = (i - 1) >> 1; if (A[p][0] <= e[0]) break; A[i] = A[p]; i = p; } A[i] = e; }

  /** Some of the looking, for at most so many milliseconds. */
  step(ms = 0.5) {
    const t0 = performance.now(); let k = 0;
    while (performance.now() - t0 < ms) {
      if (!this.job) { const j = this.q.shift(); if (!j) return; this._begin(j); continue; } const J = this.job, W = this.life.game.world;
      for (let c = 0; c < 24 && this.job; c++, k++) {
        if (!J.heap.length || J.n++ > MOST) { this._end(J.k, null); break; } const [, i] = this._pop(J.heap), ix = i % N - H, iz = ((i / N) | 0) - H, g = this.g[i], x = J.door.x + ix * CELL, z = J.door.z + iz * CELL;
        const goal = J.G.find((q) => hyp(q.x - x, q.z - z) < 1.1); if (goal) { this._found(J, i, goal); break; } const y = W.groundHeight(x, z);
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
          if (!a && !b) continue; const jx = ix + a, jz = iz + b; if (Math.abs(jx) >= H - 1 || Math.abs(jz) >= H - 1) continue; const j = (jz + H) * N + jx + H, l = a && b ? CELL * 1.414 : CELL, ng = g + l; if (this.st[j] === this.stamp && this.g[j] <= ng + 1e-4) continue;
          if (this._shut(J, jx, jz) || (a && b && (this._shut(J, ix + a, iz) || this._shut(J, ix, iz + b)))) continue; if (Math.abs(W.groundHeight(J.door.x + jx * CELL, J.door.z + jz * CELL) - y) > 0.6) continue;
          this.g[j] = ng; this.st[j] = this.stamp; this.from[j] = i; this._push(J.heap, [ng + this._h(J, jx, jz), j]);
        }
      }
    } this.stats.steps += k;
  }
  _found(J, i, q) {
    const P = [{ x: q.x, z: q.z }]; for (let k = i; k >= 0 && this.from[k] !== -1; k = this.from[k]) P.push({ x: J.door.x + (k % N - H) * CELL, z: J.door.z + (((k / N) | 0) - H) * CELL }); P.push({ x: J.door.x, z: J.door.z }); P.reverse();
    // (straight wherever one can see that far: not in steps of the grid)
    const out = []; let a = 0; while (a < P.length - 1) { let b = Math.min(P.length - 1, a + 40); while (b > a + 1 && !this.life.clear(P[a].x, P[a].z, P[b].x, P[b].z, J.skip, true)) b--; out.push(P[b]); a = b; } this._end(J.k, { path: out, seg: q.g, end: { x: q.x, z: q.z }, length: this.g[i] });
  }
}
