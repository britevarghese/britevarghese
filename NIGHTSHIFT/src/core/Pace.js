// Keeps the game quick on whatever it runs on. It watches how long the pictures really take while one plays: when most come slowly it first draws them a little less sharp (that helps a graphics card that's
// short of breath), and if that's no help, or the processor is what's slow, takes the quality down a level. A step that didn't help is taken back. What a computer turned out to manage is remembered.
//   (What it replaces stood still while a piece of the map was being built - on a slow laptop that's most of the time -, waited forty seconds, and never went under HIGH on a card it knew by name)
const SLOW = 23, WINDOW = 2.5, SCALES = [1, 0.86, 0.72], mid = (A) => { const q = [...A].sort((a, b) => a - b); return q[q.length >> 1] || 0; };

export class Pace {
  // G: { levels, level(), auto(), scale(), setScale(k), setLevel(l, down), remember(l) }
  constructor(G) { this.G = G; this.cool = 6; this.bad = 0; this.good = 0; this.ok = 0; this.hold = 0; this.up = 48; this.tried = 0; this.top = G.levels.indexOf(G.level()); this.last = null; this.noScale = false; this._clear(); }
  _clear() { this.f = []; this.w = []; this.t = 0; }
  // the level or the settings were changed by hand: from the beginning
  reset() { this.cool = 6; this.bad = this.good = this.ok = 0; this.last = null; this.noScale = false; this.hold = 0; this.top = this.G.levels.indexOf(this.G.level()); this._clear(); }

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
      if (gain < 1.08 && m > 31 && m < 35.5 && w < 15) { this.stuck = (this.stuck || 0) + 1; if (this.stuck >= 2) { this.stuck = 0; if (G.auto() && i < this.top) G.setLevel(L[this.top], false); G.setScale(1); this.noScale = false; this.hold = 240; this.bad = 0; return; } }
      else this.stuck = 0;
      if (was.k === 'scale' && gain < 1.08 && m > SLOW) { this.noScale = true; G.setScale(was.from); this.cool = 0.6; this.bad = 2; return; }
      if (was.k === 'sharper' && m > SLOW) { G.setScale(was.from); this.need = Math.min(96, (this.need || 4) * 2); this.cool = 1; return; }
      if (was.k === 'up' && m > SLOW) { this.up = Infinity; G.setLevel(L[i - 1], true); this.cool = 5; return; }
    }
    if (m > SLOW) {
      this.good = this.ok = 0; this.bad++;
      if (!this.noScale && w < m * 0.7 && k < SCALES.length - 1) { G.setScale(SCALES[m > 40 ? SCALES.length - 1 : k + 1]); this.last = { k: 'scale', m, from: SCALES[k] }; this.cool = 0.8; return; }
      // (VERY LOW only when LOW is no pleasure to play)
      if (G.auto() && i > 0 && this.bad >= 2 && (i > 1 || m > 32)) { const by = m > 60 && i > 2 ? 2 : 1; G.setLevel(L[i - by], true); if (k > 1) G.setScale(SCALES[1]); this.noScale = false; this.last = { k: 'level', m }; this.bad = 0; this.cool = 5; }
      return;
    }
    this.bad = 0; if (++this.ok === 8 && G.auto()) G.remember(G.level());
    if (m < 17.6 && w < 11) this.good++; else { this.good = Math.max(0, this.good - 1); return; }
    if (k > 0 && this.good >= (this.need || 4)) { this.good = 0; G.setScale(SCALES[k - 1]); this.last = { k: 'sharper', m, from: SCALES[k] }; this.cool = 0.8; } else if (k === 0 && G.auto() && i < this.top && this.good >= (m < 11 ? 12 : this.up)) { this.good = 0; this.up = Infinity; G.setLevel(L[i + 1], false); this.last = { k: 'up', m }; this.cool = 5; }
  }
}
