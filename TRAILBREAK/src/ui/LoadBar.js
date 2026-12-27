// How far the game is on the way there, 0 to 100%, for the loading screen (main.js). A load is a row of stages, each worth as much of the
// hundred as it takes of the time: on this computer, as the last loads went (kept from one to the next), and as they usually go before there
// has been one. A stage that can say how far it is moves the number by that; one that can't, by how long it has been at it against how long it
// takes. The number never goes back, goes on as long as the page can draw at all, and says 100 only when the game is there.
const KEY = 'trailbreak.loadTimes';

/** The stages in their order, and the seconds each usually takes of a laptop's time. */
export const STAGES = [
  ['read', 5], ['lay', 3], ['build', 4], ['paint', 4], ['trees', 7], ['plant', 1.5], ['shaders', 3], ['engine', 2], ['ground', 1.5], ['traffic', 1], ['warm', 5], ['garage', 1.5], ['first', 9], ['last', 2],
];

/** How far a stage without a count of its own is, t seconds in, that takes T: nearly evenly, and slower and slower past it. */
export const guess = (t, T) => (t < T ? 0.85 * t / T : 0.85 + 0.14 * (1 - Math.exp(-(t - T) / T)));

export class LoadBar {
  /**
   * show(percent): a whole number, each time there is a new one. as: what this load is like (the map and the graphics level): its times are its
   * own. now: seconds; store: what keeps them (localStorage).
   */
  constructor(show, { as = '', now = () => performance.now() / 1000, store = globalThis.localStorage } = {}) {
    this.show = show; this.as = as; this.now = now; this.store = store;
    this.kept = {}; try { this.kept = JSON.parse(store?.getItem(KEY)) || {}; } catch { /* none, or no storage */ }
    this.took = {}; this.said = -1; this.shown = 0; this.at = -1; this.f = 0; this.told = false;
    this.first = !this.kept['*'];
    this.weigh();
  }

  /** What each stage is worth: this kind of load's own times, else those of the last load of any, else the usual. */
  weigh() {
    const own = this.kept[this.as] || {}, any = this.kept['*'] || {};
    // (a first start builds every shader there is, a minute and more of it on a slow card; after it they are kept on the disk)
    const slow = { warm: 4, shaders: 2 };
    this.T = STAGES.map(([k, s]) => Math.max(0.05, [own[k], any[k]].find(Number.isFinite) ?? s * (this.first ? slow[k] || 1 : 1)));
  }

  /** The kind of load, once it is known (the graphics level is settled on as the first part is under way). */
  kind(as) { if (as !== this.as) { this.as = as; this.weigh(); } }

  /** On to a stage (those before it are done, whether they were ever gone into or not); f: how far it is, if it can say. */
  stage(name, f) {
    const i = STAGES.findIndex(([k]) => k === name), t = this.now(); if (i < this.at || i < 0) return;
    if (i !== this.at) {
      if (this.at >= 0) this.took[STAGES[this.at][0]] = t - this.since;
      this.at = i; this.since = t; this.f = 0; this.told = false;
    }
    if (Number.isFinite(f)) { if (!this.told || f > this.f) this.heard = t; this.told = true; this.f = Math.max(this.f, Math.min(1, f)); }
    this.tick();
  }

  /** How far all of it is, 0..1. */
  get of() {
    if (this.at < 0) return 0;
    const sum = this.T.reduce((a, b) => a + b, 0), t = this.now() - this.since, T = this.T[this.at]; let done = 0;
    for (let i = 0; i < this.at; i++) done += this.T[i];
    // (one that says how far it is: by that, and since it last said so on by the clock, at half its pace: one thing in it may take seconds)
    const left = 1 - this.f, p = this.told ? this.f + 0.5 * left * guess(this.now() - this.heard, Math.max(0.05, T * left)) : guess(t, T);
    return (done + T * p) / sum;
  }

  /** The number moved on to where it is: easily, over a few pictures, not in jumps. dt: seconds since the last. */
  tick(dt = 0) {
    this.shown = Math.max(this.shown, dt > 0 ? this.shown + (this.of - this.shown) * (1 - Math.exp(-dt * 5)) : this.shown);
    this.say(Math.min(99, Math.floor(this.shown * 100)));
  }
  say(n) { if (n > this.said) { this.said = n; this.show(n); } }

  /** Moves it on by itself, picture by picture, until done() or stop(). */
  run(frame = globalThis.requestAnimationFrame) {
    let last = this.now(); this.going = true;
    const step = () => { if (!this.going) return; const t = this.now(); this.tick(Math.min(1, t - last)); last = t; frame(step); };
    frame(step); return this;
  }
  stop() { this.going = false; }

  /** There: 100%, and how long each stage took kept for the next time (half of it what was known before, so that one odd load doesn't upset it). */
  done() {
    this.stop(); if (this.at >= 0) this.took[STAGES[this.at][0]] = this.now() - this.since;
    this.shown = 1; this.say(100);
    const mix = (was) => Object.fromEntries(STAGES.map(([k, s]) => {
      let t = this.took[k] ?? 0;
      // (the first start's shaders, built once and for all, say nothing of the next's)
      if (this.first && (k === 'warm' || k === 'shaders')) t = Math.min(t, s);
      return [k, +(Number.isFinite(was?.[k]) ? (was[k] + t) / 2 : t).toFixed(2)];
    }));
    const names = Object.keys(this.kept).filter((k) => k !== '*' && k !== this.as), keep = names.slice(-11);
    const next = Object.fromEntries(keep.map((k) => [k, this.kept[k]])); next[this.as] = mix(this.kept[this.as]); next['*'] = mix(this.kept['*']);
    this.kept = next; try { this.store?.setItem(KEY, JSON.stringify(next)); } catch { /* not kept */ }
  }
}
