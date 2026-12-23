// How the game is running, on the screen (F3, or the pause menu): frames a second, the longest wait for a frame and how
// many came late in the last ten seconds, the graphics level drawn, and what a frame draws. For telling a slow machine
// (few frames a second, always) from a stutter (a full frame rate with long waits now and then), and what either goes
// with.

/** The frames' times, kept for ten seconds. */
export class FrameStats {
  constructor() { this.t = 0; this.gaps = []; }

  /** A frame drawn `ms` after the one before. */
  add(ms) {
    if (!(ms >= 0)) return;
    this.t += ms;
    this.gaps.push(this.t, ms);
    let k = 0;
    while (k < this.gaps.length && this.gaps[k] < this.t - 10000) k += 2;
    if (k) this.gaps.splice(0, k);
  }

  /**
   * { fps: frames a second over the last second, ms: a frame's time on average over it, worst: the longest wait for a
   * frame in the last ten seconds (ms), late: how many frames in them waited over 50 ms (a twentieth of a second: a
   * stutter you see) }.
   */
  read() {
    const G = this.gaps;
    let n = 0, sum = 0, worst = 0, late = 0;
    for (let i = 0; i < G.length; i += 2) {
      const ms = G[i + 1];
      if (ms > worst) worst = ms;
      if (ms > 50) late++;
      if (G[i] > this.t - 1000) { n++; sum += ms; }
    }
    return { fps: sum > 0 ? n * 1000 / sum : 0, ms: n ? sum / n : 0, worst, late };
  }
}

/**
 * What a frame's time goes on, over the last seconds of driving: kept all the while (it costs next to nothing), to be
 * copied from the pause menu and sent to whoever looks into it (text: the machine and the game's own numbers, nothing of who plays or with whom).
 */
export class FrameReport {
  /** gl: the WebGL context, for the graphics card's own time (where the browser tells it). */
  constructor(gl = null) {
    this.stats = new FrameStats(); this.parts = new Map(); this.last = 0; this.n = 0;
    this.gl = gl; this.ext = gl?.getExtension?.('EXT_disjoint_timer_query_webgl2') || null; this.query = null; this.asked = false;
  }

  /** At the start of a frame; pause: none is being driven (the wait till the next is not one). */
  frame(now = performance.now()) { if (this.last) this.stats.add(now - this.last); this.last = now; this.n++; }
  pause() { this.last = 0; }

  /** A part of the frame took `ms`: its average of late, and its worst (forgotten slowly). */
  part(name, ms) { const p = this.parts.get(name); if (!p) this.parts.set(name, { ms, worst: ms, sum: ms, n: 1 }); else { p.sum += ms; p.n++; p.ms += (ms - p.ms) * 0.02; p.worst = Math.max(ms, p.worst * 0.998); } }

  /** A part's average (ms) since this was last asked, or null if it hasn't been timed. */
  since(name) { const p = this.parts.get(name); if (!p?.n) return null; const ms = p.sum / p.n; p.sum = p.n = 0; return ms; }

  /** Round the drawing: every so often the card is asked how long it took over it, and answers some frames later. */
  gpuStart() {
    const { gl, ext } = this; if (!ext) return;
    if (this.query && !this.asked) {
      if (gl.getParameter(ext.GPU_DISJOINT_EXT)) { gl.deleteQuery(this.query); this.query = null; } else if (gl.getQueryParameter(this.query, gl.QUERY_RESULT_AVAILABLE)) { this.part('graphics card', gl.getQueryParameter(this.query, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(this.query); this.query = null; }
    }
    if (!this.query && this.n % 10 === 0) { this.query = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, this.query); this.asked = true; }
  }
  gpuEnd() { if (this.asked) { this.gl.endQuery(this.ext.TIME_ELAPSED_EXT); this.asked = false; } }

  /** The report. about: lines of [what, how it is]. */
  text(about) {
    const s = this.stats.read(), L = [['frames', `${s.fps.toFixed(0)} a second (${s.ms.toFixed(1)} ms each), the longest wait ${s.worst.toFixed(0)} ms, ${s.late} late in 10 s`], ...about];
    for (const [k, p] of this.parts) L.push([`time, ${k}`, `${p.ms.toFixed(2)} ms a frame, ${p.worst.toFixed(1)} at worst`]);
    return `TRAILBREAK performance report\n${L.filter(([, v]) => v !== '' && v !== null && v !== undefined).map(([k, v]) => `${k}: ${v}`).join('\n')}\n`;
  }
}

const big = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${Math.round(n / 1e3)}k` : String(Math.round(n)));

/** The readout: el (its box in the HUD), gl (the three.js renderer, for what it drew). */
export class PerfMeter {
  constructor(el, gl) {
    this.el = el; this.gl = gl;
    this.stats = new FrameStats();
    this.on = false;
    this.last = 0; this.shown = 0;
    this.draws = 0; this.tris = 0;
  }

  show(on) {
    this.on = !!on;
    this.el.classList.toggle('hidden', !this.on);
    // (the renderer counts what each of its pictures draws, and forgets at the next: kept over the whole frame, its
    // shadows, mirrors and reflections with it, while this is shown)
    this.gl.info.autoReset = !this.on;
    this.last = 0;
    if (this.on) { this.stats = new FrameStats(); this.gl.info.reset(); this.el.textContent = ''; }
  }

  /** At the start of each frame. more: { level (drawn), chosen, card (the graphics card's name), maps: [in, of] or null }. */
  frame(more) {
    if (!this.on) return;
    const now = performance.now(), info = this.gl.info.render;
    if (this.last) this.stats.add(now - this.last);
    this.last = now;
    if (info.calls) { this.draws = info.calls; this.tris = info.triangles; }
    this.gl.info.reset();
    if (now - this.shown < 500) return;
    this.shown = now;
    const s = this.stats.read(), fps = Math.round(s.fps);
    const tone = fps >= 55 ? 'ok' : fps >= 40 ? 'mid' : 'bad', wt = s.worst > 100 ? 'bad' : s.worst > 50 ? 'mid' : 'ok';
    const level = more.level + (more.chosen && more.chosen !== more.level ? ` (set: ${more.chosen})` : '');
    // (four or five short lines: it shares the top of the screen with the messages)
    this.el.innerHTML = `<b class="${tone}">${fps} fps</b> ${s.ms < 1000 ? s.ms.toFixed(1) : Math.round(s.ms)} ms`
      + `<br>worst <b class="${wt}">${Math.round(s.worst)} ms</b> · ${s.late} late in 10 s`
      + `<br>${level} · ${big(this.draws)} draws · ${big(this.tris)} tris`
      + (more.card ? `<br>${more.card.replace(/[<>&]/g, '')}` : '')
      + (more.maps ? `<br>maps ${more.maps[0]}/${more.maps[1]} loading` : '');
  }
}
