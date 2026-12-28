// Keeps the game quick on whatever it runs on. It watches how long the pictures really take while one plays, and what takes that long. When it's the graphics card they're first drawn a little less
// sharp, then the quality goes down a level. When it's the processor (or drawing them less sharp was no help) the picture stays as it is, and there's less to work out: less far, fewer about; a level down
// only when that was used up and it's still no pleasure. A step that didn't help is taken back. What a computer turned out to manage is remembered.
//   (On a laptop with a good card and an ordinary processor it had cut the picture to a third of its pixels and the level to VERY LOW, and it was as slow as before)
const SLOW = 23, WINDOW = 2.5, SCALES = [1, 0.86, 0.72], mid = (A) => { const q = [...A].sort((a, b) => a - b); return q[q.length >> 1] || 0; };

export class Pace {
  // G: { levels, level(), auto(), scale(), setScale(k), setLevel(l, down), load(): of which level what the processor pays for is, setLoad(i), remember(l) }
  constructor(G) { this.G = G; this.cool = 6; this.bad = 0; this.good = 0; this.ok = 0; this.hold = 0; this.up = 48; this.tried = 0; this.top = G.levels.indexOf(G.level()); this.last = null; this.noScale = this.noLevel = false; this.same = 0; this._clear(); }
  _clear() { this.f = []; this.w = []; this.t = 0; }
  // the level or the settings were changed by hand: from the beginning
  reset() { this.cool = 6; this.bad = this.good = this.ok = 0; this.last = null; this.noScale = this.noLevel = false; this.same = 0; this.hold = 0; this.top = this.G.levels.indexOf(this.G.level()); this._clear(); }

  // ms: from the last picture to this one; work: how much of it the game itself took
  frame(ms, work) {
    if (!(ms > 0) || ms > 1000) return;   // (another tab, the lid shut)
    const s = ms / 1000; if (this.hold > 0) { this.hold -= s; return; } if (this.cool > 0) { this.cool -= s; if (this.cool <= 0) this._clear(); return; }
    this.f.push(Math.min(ms, 250)); this.w.push(work); this.t += s; if (this.t < WINDOW || this.f.length < 10) return;
    const m = mid(this.f), w = mid(this.w); this._clear(); this._judge(m, w);
  }

  _judge(m, w) {
    const G = this.G, L = G.levels, i = L.indexOf(G.level()), k = SCALES.indexOf(G.scale()) < 0 ? 0 : SCALES.indexOf(G.scale()), was = this.last; this.last = null;
    if (was) {
      const gain = was.m / m;
      // (still thirty a second to the dot with little to do: the screen, or the browser saving the battery, gives no more. All back as it was, and left alone for a while)
      if (gain < 1.08 && m > 31 && m < 35.5 && w < 15) { this.stuck = (this.stuck || 0) + 1; if (this.stuck >= 2) { this.stuck = 0; if (G.auto() && i < this.top) G.setLevel(L[this.top], false); G.setLoad?.(this.top); G.setScale(1); this.noScale = false; this.hold = 240; this.bad = 0; return; } }
      else this.stuck = 0;
      if (was.k === 'scale' && gain < 1.08 && m > SLOW) { this.noScale = true; G.setScale(was.from); this.cool = 0.6; this.bad = 2; return; }
      if (was.k === 'sharper' && m > SLOW) { G.setScale(was.from); this.need = Math.min(96, (this.need || 4) * 2); this.cool = 1; return; }
      // (a level lower and hardly quicker: the look back, it was the processor)
      if (was.k === 'level' && was.cpu && gain < 1.2 && m > SLOW && m < 45) { this.noLevel = true; G.setLevel(was.from, false); this.cool = 5; this.bad = 0; return; }
      if (was.k === 'more' && m > SLOW) { G.setLoad(Math.max(0, G.load() - 1)); this.needL = Math.min(200, (this.needL || 6) * 3); this.cool = 2.5; return; }
      if (was.k === 'up' && m > SLOW) { this.up = Infinity; G.setLevel(L[i - 1], true); this.cool = 5; return; }
    }
    if (was) this.same = 0;
    if (m > SLOW) {
      this.good = this.ok = 0; this.bad++; const cpu = this.noScale || w >= m * 0.7, load = G.load?.() ?? 0;
      if (!cpu && k < SCALES.length - 1) { G.setScale(SCALES[m > 40 ? SCALES.length - 1 : k + 1]); this.last = { k: 'scale', m, from: SCALES[k] }; this.cool = 0.8; return; }
      if (cpu && G.auto() && load > 0 && G.setLoad) { if (k > 0) G.setScale(1); G.setLoad(Math.max(0, load - (m > 45 ? 2 : 1))); this.last = { k: 'load', m }; this.cool = 2.5; return; }
      // (VERY LOW only when LOW is no pleasure to play; for the processor's sake alone, no level while there are thirty a second)
      if (G.auto() && i > 0 && this.bad >= 2 && (i > 1 || m > 32) && !(cpu && this.noLevel && m < 45)) { const by = m > 60 && i > 2 ? 2 : 1; G.setLevel(L[i - by], true); if (k > 1) G.setScale(SCALES[1]); this.noScale = false; this.last = { k: 'level', m, cpu, from: L[i] }; this.bad = 0; this.cool = 5; }
      else if (++this.same === 8 && G.auto()) G.remember(G.level());
      return;
    }
    this.bad = 0; if (++this.ok === 8 && G.auto()) G.remember(G.level());
    if (m < 17.6 && w < 11) this.good++; else { this.good = Math.max(0, this.good - 1); return; }
    if (k > 0 && this.good >= (this.need || 4)) { this.good = 0; G.setScale(SCALES[k - 1]); this.last = { k: 'sharper', m, from: SCALES[k] }; this.cool = 0.8; } else if (k === 0 && G.auto() && G.setLoad && (G.load() ?? i) < i && this.good >= (this.needL || 6)) { this.good = 0; G.setLoad(G.load() + 1); this.last = { k: 'more', m }; this.cool = 2.5; }
    else if (k === 0 && G.auto() && i < this.top && this.good >= (m < 11 ? 12 : this.up)) { this.good = 0; this.up = Infinity; G.setLevel(L[i + 1], false); this.last = { k: 'up', m }; this.cool = 5; }
  }
}
