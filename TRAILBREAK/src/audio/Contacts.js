// What the truck strikes and scrapes, as it sounds: recordings of bodywork struck, crushed and dragged over things, of glass,
// plastic, branches and logs (public/assets/audio/hits.wav, tools/sounds/build_hits.py), chosen and mixed by what the physics
// says touched what, how fast and how hard (physics/Vehicle.js Touch). A knock on a rock under the floor is a clank and a
// thud, a wing against a tree a dent and at speed a crunch with the bark's snap in it; earth only thumps, mud hardly that. What
// goes on rubbing goes on scraping: louder the harder it presses, higher and brighter the faster it slides.

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
/** The grounds and things by how they sound: hard, stony, earth, soft; the rest are themselves. */
const LIKE = { rock: 'hard', road: 'hard', ice: 'hard', stone: 'hard', gravel: 'stony', riverbed: 'stony', dirt: 'earth', grass: 'earth', tea: 'earth', mud: 'soft', sand: 'soft', snow: 'soft' };

/**
 * What a strike sounds like: [the recording's kind, its share of the strike's loudness, its pitch, the highest it is let ring
 * (Hz)], louder and more of them the faster it was (v, m/s). low: 0 the body, 1 its underside, 2 an axle; end: at a bumper.
 */
export function strikeOf(kind, v, low = 0, end = false) {
  const k = LIKE[kind] || kind, S = [], over = (at, full) => clamp((v - at) / (full - at), 0, 1);
  if (k === 'hard' || k === 'car') {
    if (low) { S.push(['clank', 0.75, low === 2 ? 0.72 : 0.86, 9000], ['thud', 0.7, 0.8, 1800]); if (v > 3) S.push(['crunch', 0.5 * over(3, 7), 0.85, 5000]); }
    else {
      S.push(['thud', 0.75, 0.95, 4000]);
      if (end && v < 5) S.push(['plastic', 0.4, 0.75, 9000]);
      if (v > 1.2) S.push(['dent', 0.5 + 0.4 * over(1.2, 4), 0.95, 9000]);
      if (v > 3) S.push(['crunch', 0.35 + 0.65 * over(3, 7), 0.95, 12000]);
      if (v > 7.5) S.push(['crash', 0.5 + 0.5 * over(7.5, 12), 0.95, 14000]);
    }
  } else if (k === 'wood') {
    S.push(['log', 0.8, 0.95, 3500], ['thud', 0.45, 0.85, 2200]);
    if (v > 1.4) S.push(['dent', 0.3 + 0.5 * over(1.4, 4.5), 0.9, 7000]);
    if (v > 2.5) S.push(['snap', 0.25 + 0.3 * over(2.5, 6), 0.8, 9000]);
    if (v > 3.5) S.push(['crunch', 0.3 + 0.7 * over(3.5, 8), 0.9, 11000]);
    if (v > 8.5) S.push(['crash', 0.4 + 0.5 * over(8.5, 13), 0.9, 12000]);
  } else if (k === 'post') { S.push(['plastic', 0.5, 0.8, 9000], ['thud', 0.5, 1.05, 3500]); if (v > 3) S.push(['dent', 0.5 * over(3, 7), 1, 8000]); }
  else if (k === 'stony') { S.push(['thud', 0.55, 0.78, 1500], ['log', 0.5, 0.8, 2500]); if (low) S.push(['clank', 0.35, 0.8, 5000]); if (v > 4) S.push(['dent', 0.5 * over(4, 8), 0.85, 4500]); }
  else if (k === 'earth') { S.push(['log', 0.85, 0.78, 1500 + 200 * v]); if (v > 2.5) S.push(['thud', 0.5 * over(2.5, 6), 0.7, 1200]); if (v > 5) S.push(['dent', 0.45 * over(5, 9), 0.8, 3500], ['crunch', 0.35 * over(5, 9), 0.8, 4500]); }
  else if (k === 'soft') S.push(['log', 0.5, 0.62, 380 + 60 * v]);
  else if (k === 'stop') { S.push(['knock', 0.85, 0.85, 2600]); if (v > 2) S.push(['thud', 0.4 * over(2, 5), 0.62, 700]); }
  else if (k === 'tyre') S.push(['log', 0.5, 0.7, 520], ['knock', 0.3, 0.75, 900]);
  else if (k === 'beast') { S.push(['log', 0.9, 0.7, 700]); if (v > 3) S.push(['dent', 0.5 * over(3, 7), 0.8, 4000]); }
  return S;
}

/** What goes on scraping: a share for each of the loops, for things of this kind, with load and sliding in it (0 to 1). */
export function scrapeOf(kind, low, amp) {
  const k = LIKE[kind] || kind;
  return k === 'hard' ? (low ? { stone: 0.95 * amp, sheet: 0.2 * amp } : { stone: 0.65 * amp, sheet: 0.6 * amp })
    : k === 'car' ? { steel: 0.6 * amp, sheet: 0.6 * amp } : k === 'wood' || k === 'post' ? { sheet: 0.55 * amp, stone: 0.12 * amp }
      : k === 'stony' ? { gravel: 0.9 * amp, stone: 0.35 * amp } : k === 'earth' ? { gravel: 0.6 * amp } : k === 'soft' ? { gravel: 0.16 * amp } : {};
}

export class Contacts {
  /** out: where it all goes; air: the send to the open air's echo (or null). */
  constructor(ctx, out, air = null) {
    this.ctx = ctx; this.out = out; this.air = air; this.map = null; this.loops = {}; this.hot = new Map(); this.lastOf = {}; this.cab = false; this.busy = 0; this.blow = 0;
  }

  async load(base = '/assets/audio/') {
    const map = await (await fetch(`${base}hits.json`, { cache: 'no-cache' })).json();
    this.buf = await this.ctx.decodeAudioData(await (await fetch(`${base}hits.wav?v=${map.ver}`)).arrayBuffer());
    for (const [name, [at, len]] of Object.entries(map.loops)) this.loops[name] = this.loop(at, len);
    this.roll = this.loop(...map.loops.gravel);
    this.map = map;
  }

  /** A stretch of the recordings going round, through a low-pass, a gain and a place from left to right: silent until it is wanted. */
  loop(at, len) {
    const c = this.ctx, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), pan = c.createStereoPanner?.() || c.createGain();
    src.buffer = this.buf; src.loop = true; src.loopStart = at; src.loopEnd = at + len; f.type = 'lowpass'; f.frequency.value = 3000; f.Q.value = 0.4; g.gain.value = 0;
    src.connect(f).connect(g).connect(pan).connect(this.out); if (this.air) pan.connect(this.air); src.start(0, at + Math.random() * len);
    return { src, f, g, pan, is: 0 };
  }

  /** One recording of a kind (not the one it played last), gain loud, at rate its pitch, below top Hz, from the left (-1) to the right (1). */
  play(kind, gain, rate = 1, top = 12000, pan = 0, when = 0, skip = 0) {
    const L = this.map?.hits[kind]; if (!L || gain < 0.012 || this.busy > 22) return;
    let i = Math.floor(Math.random() * L.length); if (L.length > 1 && i === this.lastOf[kind]) i = (i + 1) % L.length; this.lastOf[kind] = i;
    const [at, len] = L[i], c = this.ctx, t = c.currentTime + when, r = rate * (0.94 + Math.random() * 0.12), src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner?.();
    src.buffer = this.buf; src.playbackRate.value = r; f.type = 'lowpass'; f.Q.value = 0.5; f.frequency.value = Math.min(this.cab ? Math.max(700, top * 0.4) : top, 15000);
    g.gain.value = Math.min(1.5, gain); src.connect(f).connect(g); let end = g; if (p) { p.pan.value = clamp(pan, -0.8, 0.8); g.connect(p); end = p; }
    end.connect(this.out); if (this.air && !this.cab) end.connect(this.air);
    this.busy++; src.onended = () => { this.busy--; end.disconnect(); }; src.start(t, at + skip, Math.max(0.02, len - skip));
  }

  /** Something struck at v m/s (strikeOf), mass kg heavy: told where (pan) and with what of the truck. */
  strike(kind, v, { low = 0, end = false, pan = 0, mass = 1900, gain = 1 } = {}) {
    if (!this.map) return false;
    const loud = gain * clamp(Math.pow(v / 6, 1.1), 0.03, 1.1), deep = Math.pow(1900 / mass, 0.16), id = LIKE[kind] || kind, now = this.ctx.currentTime, h = this.hot.get(id);
    // (a truck jolting along a ledge strikes it again and again: only what is not lost under the strike before it)
    if (h && loud < h.g * Math.exp((h.t - now) / 0.16) * 0.85) return true;
    this.hot.set(id, { g: loud, t: now }); this.blow = Math.max(this.blow, loud);            // (Audio: the rest gives way to a hard one)
    for (const [name, share, rate, top] of strikeOf(kind, v, low, end)) this.play(name, 1.2 * loud * share * (this.cab && (low || kind === 'stop') ? 1.15 : 1), rate * deep, top, pan);
    return true;
  }

  /** Glass: 1 a windscreen cracking, 2 the windows gone, 0.5 a lamp. */
  glass(how, pan = 0) {
    if (how >= 2) { this.play('glass', 0.9, 1, 15000, pan); this.play('glass', 0.4, 0.86, 15000, -pan, 0.05); } else if (how >= 1) this.play('crack', 0.8, 1, 13000, pan); else { this.play('plastic', 0.5, 1.1, 12000, pan); this.play('glass', 0.35, 1.5, 15000, pan); }
  }

  /** A thing gives way: 'tree' (coming down in fall s), 'wood', 'metal', 'plastic'. */
  breaking(kind, v, fall = 0) {
    if (!this.map) return false;
    if (kind === 'tree') {
      this.play('snap', v, 0.7); this.play('snap', v * 0.7, 0.85, 12000, 0, 0.06);
      // (the big one's fall, joined where what is left of it takes as long as this one: it lands 4.1 s in)
      if (fall > 0.4) this.play('treefall', v * 0.8, 1, 9000, 0, 0, Math.max(0, 4.1 - fall)); if (fall > 0) this.play('log', v, 0.6, 900, 0, fall);
    } else if (kind === 'wood') { this.play('snap', v, 0.8); this.play('snap', v * 0.6, 1, 12000, 0, 0.05); this.play('log', v * 0.6, 1); }
    else if (kind === 'metal') { this.play('dent', v * 0.8, 1.15); this.play('clank', v * 0.5, 0.9); } else { this.play('thud', v * 0.7, 1.3, 2200); this.play('plastic', v * 0.6, 0.7); }
    return true;
  }

  /** Nothing scraping, no gravel under the tyres (the replay). */
  still() { const t = this.ctx.currentTime; for (const L of [...Object.values(this.loops), this.roll]) if (L) { L.g.gain.setTargetAtTime(0, t, 0.05); L.is = 0; } }

  /**
   * A frame of a truck's contacts (v.touch, and start it again). side(x, z): how far to the right of us a point of the truck is
   * (-1 to 1); crunch: how much gravel its tyres roll over (0 to 1), speed m/s.
   */
  frame(dt, v, side, crunch = 0) {
    const T = v.touch; if (!T) return; if (!this.map) { T.clear(); return; }
    const mass = v.mass, nose = v.spec.hull[0].h[2] * 0.8, want = {}, t = this.ctx.currentTime; let s = 0, J = 0, pan = 0, under = 0;
    // the hardest strike on each kind of thing, and no more than three of them at once
    const best = new Map(); for (const h of T.hits) { const id = LIKE[h.kind] || h.kind, b = best.get(id); if (!b || h.v > b.v) best.set(id, h); }
    for (const h of [...best.values()].sort((a, b) => b.v - a.v).slice(0, 3)) this.strike(h.kind, h.kind === 'stop' ? h.v * 1.3 : h.v * (h.low === 2 ? 0.7 : 1), { low: h.low, end: Math.abs(h.z) > nose, pan: side(h.x, h.z), mass });
    for (const r of T.rubs.values()) {
      if (r.J <= 0 || r.kind === 'stop') continue;
      const F = r.J / Math.max(dt, 0.004), slide = r.W / r.J, amp = Math.sqrt(clamp(F / (mass * 3.4), 0, 1)) * Math.pow(clamp((slide - 0.12) / 4.5, 0, 1), 0.6);
      if (amp < 0.02) continue;
      for (const [n, a] of Object.entries(scrapeOf(r.kind, r.low, amp))) want[n] = Math.min(1, (want[n] || 0) + a);
      s += slide * r.J; J += r.J; pan += side(r.x, 0) * r.J; under += (r.low ? 1 : 0) * r.J;
    }
    T.clear();
    const slide = J ? s / J : 0, low = J ? under / J : 0;
    for (const [n, L] of Object.entries(this.loops)) {
      // (metal dragged over stone catches and lets go: never quite even)
      const g = (want[n] || 0) * (0.7 + 0.6 * Math.random()) * (this.cab ? 0.8 : 1);
      L.g.gain.setTargetAtTime(g * 1.35, t, g > L.is ? 0.018 : 0.06); L.is = g; if (g < 0.01) continue;
      L.src.playbackRate.setTargetAtTime((0.74 + Math.min(0.6, 0.06 * slide)) * (1 - 0.14 * low) * Math.pow(1900 / mass, 0.1), t, 0.05);
      L.f.frequency.setTargetAtTime(Math.min(this.cab ? 2400 : 11000, (1100 + 850 * slide) * (1 - 0.4 * low)), t, 0.05); L.pan.pan?.setTargetAtTime(clamp(pan / J, -0.8, 0.8), t, 0.08);
    }
    // the tyres on gravel: the road's own crunch, quicker and brighter with speed
    const sp = Math.abs(v.speed); this.roll.g.gain.setTargetAtTime(crunch * (this.cab ? 0.35 : 0.6), t, 0.08); this.roll.src.playbackRate.setTargetAtTime(0.8 + Math.min(0.7, sp * 0.03), t, 0.1); this.roll.f.frequency.setTargetAtTime(this.cab ? 1600 : 3000 + 250 * sp, t, 0.1);
  }
}
