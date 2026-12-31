// The car's radio: plays what is on (game/Radio.js) with the instruments made for it (audio/instruments.js). Each bar's notes are handed to the sound card a second before they are due, so a slow picture does not
// make it stumble. In the cab it is the car's own speakers; outside, it comes through the glass.
import { STATIONS, SLOT, song, bar } from '../game/Radio.js';
import { INSTRUMENTS, BANDS } from './instruments.js';

const AHEAD = 1.3, RATE = 32000, SIDES = 7;

export class Radio {
  /** ctx, out: where to play; clock(): everybody's time (s); told(station, song): of what comes on. */
  constructor(ctx, out, { clock = () => Date.now() / 1000, told = null, white = null } = {}) {
    Object.assign(this, { ctx, clock, told, white }); this.id = ''; this.level = 0.6; this.kits = new Map(); this.on = new Set(); this.cab = true; this.hushed = false;
    const G = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };
    // (all of it into one hand's grip, as a station does; the car's small speakers; the glass)
    this.sum = G(1); const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -17; comp.ratio.value = 3; comp.attack.value = 0.008; comp.release.value = 0.16; const low = ctx.createBiquadFilter(); low.type = 'highpass'; low.frequency.value = 48; low.Q.value = 0.6;
    this.glass = ctx.createBiquadFilter(); this.glass.type = 'lowpass'; this.glass.frequency.value = 14000; this.glass.Q.value = 0.5; this.vol = G(0); this.sum.connect(comp).connect(low).connect(this.glass).connect(this.vol).connect(out);
    this.sides = Array.from({ length: SIDES }, (_, i) => { const p = ctx.createStereoPanner(); p.pan.value = (i / (SIDES - 1)) * 2 - 1; p.connect(this.sum); return p; }); this.room = ctx.createConvolver(); this.room.normalize = false; this.room.connect(this.sum); this.wets = new Map();
  }

  get station() { return STATIONS.find((s) => s.id === this.id) || null; }
  /** Another station ('' or null: off). */
  tune(id) {
    const s = STATIONS.find((q) => q.id === id); this.id = s ? s.id : ''; this.stop(); this.at = null; this.said = ''; if (!s) return; this.squelch();
    if (!this.kits.has(this.id)) { const kit = { ready: false, of: new Map() }; this.kits.set(this.id, kit); for (const k of this.kits.keys()) if (this.kits.size > 2 && k !== this.id) { this.kits.delete(k); break; } this.fetch(this.id); }
  }
  /** So many stations along (1 on, -1 back): off is one of them. */
  step(by) { const L = ['', ...STATIONS.map((s) => s.id)], i = L.indexOf(this.id); this.tune(L[(i + by + L.length) % L.length]); return this.station; }

  fetch(id) {
    if (!this.worker) {
      this.worker = new Worker(new URL('./radioWorker.js', import.meta.url), { type: 'module' }); this.worker.onerror = (e) => console.warn('radio', e.message);
      this.worker.onmessage = ({ data: m }) => {
        if (m.room) { const b = this.ctx.createBuffer(2, m.room[0].length, this.ctx.sampleRate); m.room.forEach((d, i) => b.copyToChannel(d, i)); this.room.buffer = b; return; }
        const kit = this.kits.get(m.band); if (!kit) return; if (m.done) { kit.ready = true; return; } kit.of.set(m.name, m.notes.map(({ n, d }) => { const b = this.ctx.createBuffer(1, d.length, RATE); b.copyToChannel(d, 0); return { n, b }; }));
      };
    }
    this.worker.postMessage({ band: id, rate: RATE, room: this.room.buffer ? 0 : this.ctx.sampleRate });
  }

  /** All that is playing or about to, let go of. */
  stop() { const t = this.ctx.currentTime; for (const [src, g] of this.on) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.02); try { src.stop(t + 0.12); } catch { /* over already */ } } this.on.clear(); }
  /** Between stations: a moment of nothing but the air. */
  squelch() { if (!this.white) return; const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.white; f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(1200, t); f.frequency.exponentialRampToValueAtTime(3400, t + 0.22); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.09, t + 0.03); g.gain.setTargetAtTime(0, t + 0.2, 0.04); s.connect(f).connect(g).connect(this.sum); s.start(t, Math.random()); s.stop(t + 0.45); }

  /** Each picture: what is due handed on, and how loud. */
  update() {
    const c = this.ctx, t = c.currentTime, loud = this.id && !this.hushed ? this.level ** 1.6 * (this.cab ? 0.62 : 0.34) : 0; this.vol.gain.setTargetAtTime(loud, t, 0.12); this.glass.frequency.setTargetAtTime(this.cab ? 14000 : 2800, t, 0.1);
    const kit = this.id && this.kits.get(this.id); if (!kit?.ready || c.state !== 'running') return; const now = this.clock();
    // (the sound's own clock stands still while the page is hidden: found again)
    if (!this.at || Math.abs(t - this.zero - now) > 0.5) { if (this.at) this.stop(); this.zero = t - now; const n = Math.floor(now / SLOT), S = song(this.id, n); this.at = { n, k: Math.floor((now - n * SLOT) / S.long) }; }
    for (let guard = 0; guard < 6; guard++) {
      const A = this.at, S = song(this.id, A.n), from = A.n * SLOT + A.k * S.long; if (A.k >= S.bars) { if ((A.n + 1) * SLOT > now + AHEAD) break; A.n++; A.k = 0; continue; } if (from > now + AHEAD) break;
      if (this.said !== `${A.n}`) { this.said = `${A.n}`; this.told?.(this.station, S); } for (const e of bar(S, A.k)) this.note(kit, e, this.zero + from + e.t); A.k++;
    }
  }

  note(kit, e, when) {
    const c = this.ctx, now = c.currentTime; if (when < now - 0.03) return; const I = INSTRUMENTS[e.on], L = kit.of.get(e.on); if (!L?.length) return; let s = L[0]; if (s.n !== null) for (const q of L) if (Math.abs(q.n - e.n) < Math.abs(s.n - e.n)) s = q;
    const t = Math.max(when, now), src = c.createBufferSource(), g = c.createGain(), v = BANDS[this.id][e.on] * e.v, rate = s.n === null ? 1 : 2 ** ((e.n - s.n) / 12); src.buffer = s.b; src.loop = !!I.round; src.playbackRate.setValueAtTime(rate, t); if (e.from) { src.playbackRate.setValueAtTime(rate * 2 ** ((e.from - e.n) / 12), t); src.playbackRate.linearRampToValueAtTime(rate, t + 0.09); }
    g.gain.setValueAtTime(v, t); let end = t + (I.round ? e.len : s.b.duration / Math.min(rate, 1)); if (I.off || I.round) { const off = I.off || 0.2; if (t + e.len < end || I.round) { g.gain.setTargetAtTime(0, t + e.len, off / 2); end = Math.min(end + (I.round ? off * 3 : 0), t + e.len + off * 3); } }
    src.connect(g).connect(this.sides[Math.round((Math.max(-1, Math.min(1, e.pan || 0)) + 1) / 2 * (SIDES - 1))]); if (I.wet) { let w = this.wets.get(e.on); if (!w) { w = c.createGain(); w.gain.value = I.wet; w.connect(this.room); this.wets.set(e.on, w); } g.connect(w); }
    src.start(t); src.stop(end); const at = [src, g]; this.on.add(at); src.onended = () => { this.on.delete(at); g.disconnect(); };
  }
}
