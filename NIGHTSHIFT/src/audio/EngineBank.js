// VETTA audio: the recorded engines and who has which. The recordings are played by engine-player.js (an AudioWorklet).
import { makeBank } from './engine-player.js';
import { glide, clamp } from './Util.js';

/**
 * Which recording each vehicle has: [recording, options].
 *   map   the recorded engine's revs at this one's idle and at its red line, where they differ (else the revs are as they are)
 *   vol   how loud beside the others; low / mid / high: tone in dB (below 160 Hz, round midF, above 3 kHz)
 *   cvt   no gears: the engine is held at its best and the pulleys do the rest (scooters)
 */
export const ENGINES = {
  // Kerala's own
  dzire: ['swift', {}], hatch: ['swift', { high: 1 }], sedan: ['swift', { low: 2 }], ertiga: ['swift', { low: 2, high: -1.5 }], brezza: ['i4_rover', { low: 2, high: -1 }], m800: ['swift', { map: [980, 6500], low: -3, mid: 2, midF: 1300, vol: 0.9 }],
  auto: ['auto', { map: [2300, 6400], vol: 0.95 }], bolero: ['diesel', { map: [950, 3900], vol: 1.05 }], scorpio: ['diesel', { map: [1000, 4250], high: -3, vol: 0.95 }], thar: ['diesel', { map: [980, 4200], low: 2, high: -1 }], minitruck: ['diesel', { map: [940, 3500], low: -2, high: 2 }],
  ksrtc: ['bus', { vol: 1.3 }], pvtbus: ['bus', { map: [660, 2650], high: 2, vol: 1.25 }], pvtbus2: ['bus', { low: 2, vol: 1.25 }], lorry: ['bus', { map: [600, 2350], low: 3, vol: 1.35 }], interceptor: ['diesel', { map: [950, 3900], vol: 1.05 }],
  scooter: ['pulsar', { map: [1650, 7400], cvt: true, low: -3, high: -3, vol: 0.75 }], scooty: ['pulsar', { map: [1700, 7200], cvt: true, low: -5, high: -5, vol: 0.6 }], commuter: ['pulsar', { map: [1300, 8700], high: -1.5, vol: 0.8 }], streetbike: ['pulsar', { low: 2, vol: 0.9 }], bullet: ['bullet', { low: 3, vol: 1.1 }],
  // the rest of the traffic's
  suv: ['i6_bmw', { low: 2, high: -2 }], van: ['diesel', { map: [950, 3700], high: -2 }], truck: ['bus', { map: [620, 2600], low: 3, vol: 1.3 }], bus: ['bus', { vol: 1.3 }],
  // the garage
  kestrel: ['v6_delorean', { high: 1 }], hikari: ['i4_rover', { high: 2 }], brawler: ['v8_muscle', { low: 3 }], stratos: ['v12_aston', {}], bmw_m3_e30: ['i4_rover', { low: 1 }], subaru_wrx_sti_gc8: ['i4_rover', { map: [850, 6500], low: 5, mid: -3, midF: 1500 }], mazda_rx7_fd: ['i4_hayabusa', { map: [1200, 9500], low: 3, high: 1 }],
  porsche_930_turbo: ['flat6_911', { low: 2 }], porsche_911_gt3: ['flat6_911', { high: 2 }], nissan_skyline_r34: ['i6_bmw', { high: 1 }], toyota_supra_mk4: ['i6_bmw', { low: 2 }], bmw_m4_f82: ['i6_bmw', { low: 3, high: 1 }], honda_nsx_na1: ['v6_delorean', { high: 2 }], nissan_gtr_r35: ['v6_delorean', { low: 3 }], chevrolet_corvette_c8: ['v8_muscle', { high: 1 }],
  audi_r8_v10: ['v10_r8', {}], lamborghini_huracan_tt: ['v10_r8', { low: 3, vol: 1.05 }], ferrari_f40: ['v8_f360', { low: 1 }], mclaren_senna: ['v8_f360', { high: 2 }], lamborghini_centenario: ['v12_aston', { high: 2, vol: 1.05 }],
  harley_iron_883: ['vtwin_harley', { low: 2 }], kawasaki_zx6r: ['i4_hayabusa', { high: 2 }], yamaha_r1: ['i4_hayabusa', { low: 2 }], bmw_s1000rr: ['i4_hayabusa', { mid: 2, midF: 1800 }], suzuki_hayabusa: ['i4_hayabusa', {}], ducati_panigale_v4r: ['i4_hayabusa', { low: 4, mid: -2 }], kawasaki_ninja_h2: ['i4_hayabusa', { mid: 3, midF: 2400 }],
};

const FALL = { sports: 'suv', tuner: 'dzire', muscle: 'brawler', exotic: 'stratos' };
export const engineOf = (id, type) => ENGINES[id] || ENGINES[FALL[type]] || ENGINES.dzire;

export class EngineBank {
  constructor(ctx, base = '/assets/audio/engines/') { this.ctx = ctx; this.base = base; this.sets = new Map(); this.nodes = 0; this.ready = this._init().catch((e) => { console.warn('[Audio] recorded engines unavailable', e?.message || e); return false; }); }
  async _init() {
    if (!this.ctx.audioWorklet) return false;
    const [list] = await Promise.all([fetch(this.base + 'engines.json').then((r) => r.json()), this.ctx.audioWorklet.addModule(new URL('./engine-player.js', import.meta.url))]);
    this.list = list; this.on = true; return true;
  }
  /** The recording, sent once to the sound thread; every player of it shares it there. */
  load(name) {
    let p = this.sets.get(name); if (p) return p;
    p = (async () => {
      if (!(await this.ready) || !this.list[name]) return false; const L = this.list[name];
      const ab = await fetch(this.base + name + '.flac').then((r) => { if (!r.ok) throw new Error(`${name} ${r.status}`); return r.arrayBuffer(); });
      const O = window.OfflineAudioContext || window.webkitOfflineAudioContext, buf = await new O(1, 1, L.sr).decodeAudioData(ab), pcm = new Float32Array(buf.getChannelData(0));
      const n = L.rpm.length, rpm = new Float32Array(n), cls = new Uint8Array(n), seg = new Uint16Array(n); let r = 0; for (let i = 0; i < n; i++) { r += L.rpm[i]; rpm[i] = r; }
      let i = 0; L.parts.forEach(([len, c], k) => { for (let e = Math.min(n, i + len); i < e; i++) { cls[i] = c; seg[i] = k; } });
      const B = makeBank({ name, sr: L.sr, hop: L.sr / 100, pcm, rpm, cls, seg }); B.by = B.one ? [Int32Array.from(B.by[0]), Int32Array.from(B.by[0])] : B.by.map((q) => Int32Array.from(q));
      if (!this.post) this.post = this.player(0); this.post.port.postMessage({ bank: B }); return true;
    })();
    p.catch((e) => { console.warn('[Audio] engine not loaded', name, e?.message || e); this.sets.delete(name); }); this.sets.set(name, p); return p;
  }
  player(seed = ++this.nodes) { return new AudioWorkletNode(this.ctx, 'vetta-engine', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [1], processorOptions: { seed } }); }
}

/** One engine being heard: the recording at the right revs, its tone and loudness. */
export class EngineVoice {
  constructor(bank, out) {
    const c = bank.ctx, f = (type, hz, q) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = hz; if (q) n.Q.value = q; return n; };
    this.bank = bank; this.node = bank.player(); this.low = f('lowshelf', 160); this.mid = f('peaking', 900, 0.8); this.high = f('highshelf', 3000); this.lp = f('lowpass', 9000, 0.5); this.gain = c.createGain(); this.gain.gain.value = 0;
    this.node.connect(this.low).connect(this.mid).connect(this.high).connect(this.lp).connect(this.gain).connect(out); this.E = null; this.ok = false;
  }
  use(E) {
    if (!E || E === this.E) return; this.E = E; const [name, o] = E, t = this.bank.ctx.currentTime; this.ok = false;
    this.bank.load(name).then((ok) => { if (!ok || this.E !== E || this.dead) return; this.node.port.postMessage({ use: name }); this.L = this.bank.list[name]; this.ok = true; this.onReady?.(); }).catch(() => {});
    glide(this.low.gain, o.low || 0, t, 0.05); glide(this.mid.gain, o.mid || 0, t, 0.05); this.mid.frequency.value = o.midF || 900; glide(this.high.gain, o.high || 0, t, 0.05);
  }
  /** rpm, idle and red line are the vehicle's own; load 0..1. Returns how loud it is made. */
  drive(rpm, idle, red, load, t, vol = 1) {
    if (!this.ok) return 0; const [, o] = this.E, u = (rpm - idle) / Math.max(500, red - idle), P = this.node.parameters, k = clamp(u, 0, 1);
    const r = o.map ? Math.max(o.map[0] * 0.75, o.map[0] + (o.map[1] - o.map[0]) * u) : rpm;
    P.get('rpm').setTargetAtTime(clamp(r, 100, 23000), t, 0.012); P.get('load').setTargetAtTime(load, t, 0.03);
    // pulling, an engine is louder and brighter than when it only turns over: the recordings are evened out, this is put back
    const g = (o.vol || 1) * vol * (0.34 + 0.66 * Math.pow(k, 0.85)) * (0.5 + 0.5 * load);
    glide(this.gain.gain, g, t, 0.035); glide(this.lp.frequency, clamp((o.open || 2600) * (1 + 1.7 * k) * (0.75 + 0.9 * load), 700, 15000), t, 0.05); return g;
  }
  hush(t) { glide(this.gain.gain, 0, t, 0.05); }
  end() { this.dead = true; const t = this.bank.ctx.currentTime; this.gain.gain.setTargetAtTime(0, t, 0.08); setTimeout(() => { this.node.port.postMessage({ end: 1 }); for (const n of [this.node, this.low, this.mid, this.high, this.lp, this.gain]) try { n.disconnect(); } catch { /* gone */ } }, 500); }
}

/**
 * What the engine of somebody else's car does, from how it's driven: gears changed up early, or late when they're in a hurry, off the
 * pedal between gears and when braking, idling at a stop, the clutch slipping as it pulls away.
 */
export function drives(S, p, v, dt) {
  const a0 = (v - (S.v ?? v)) / Math.max(dt, 0.008); S.v = v; S.a = (S.a || 0) + (clamp(a0, -8, 8) - (S.a || 0)) * Math.min(1, dt * 5); S.shift = Math.max(0, (S.shift || 0) - dt);
  const G = p.gears || [3.5, 2, 1.4, 1, 0.8], R = (g) => v / (p.wheelRadius || 0.3) * 9.549 * G[g] * (p.finalDrive || 4), span = p.redline - p.idle; let want;
  const go = v > 0.4 && S.a > -0.25, load = !go || S.shift > 0 ? 0 : clamp(0.28 + S.a * 0.32 + v * 0.006, 0, 1);
  if (p.cvt) want = v < 0.4 ? p.idle : clamp(p.idle + span * (0.34 + 0.3 * load) * Math.min(1, v / 2.5), p.idle, Math.max(p.idle + span * 0.4, R(G.length - 1)));
  else {
    S.g = Math.min(S.g || 0, G.length - 1); const top = p.idle + span * (0.34 + 0.34 * load), low = p.idle + span * 0.13;
    if (S.shift <= 0) { if (R(S.g) > top && S.g < G.length - 1) { S.g++; S.shift = p.mass > 5000 ? 0.7 : 0.35; } else if (S.g > 0 && R(S.g) < low) { S.g--; S.shift = 0.15; } }
    want = Math.max(p.idle, R(S.g)); if (S.g === 0 && go && v < 4) want = Math.max(want, p.idle + span * 0.22 * clamp(S.a + 0.4, 0, 1));
  }
  const up = want > (S.rpm ?? p.idle); S.rpm = (S.rpm ?? p.idle) + (clamp(want, p.idle, p.redline) - (S.rpm ?? p.idle)) * (1 - Math.exp(-dt * (up ? 9 : p.mass > 5000 ? 3.5 : 6))); S.load = (S.load || 0) + (load - (S.load || 0)) * Math.min(1, dt * 10); return S;
}
