// The animals' voices, made as they sound (no recordings): an elephant's trumpet and the rumble under it, a tiger's roar,
// a chital's bark, a sambar's bell, a langur's cough and whoop, a peacock's cry, a cock's crow, a boar's grunt. Each by a
// throat (a rough tone gliding) through a mouth (a band that opens and shuts), with breath in it; quieter and duller with
// distance, from the side it comes from.
const V = {
  // [from Hz, to Hz, then Hz, seconds, mouth Hz, breath 0-1, roughness Hz, loudness]
  elephant: { call: [[24, 30, 22, 2.6, 160, 0.05, 11, 0.9]], warn: [[420, 760, 520, 0.95, 1500, 0.35, 47, 0.7]], charge: [[480, 980, 620, 1.3, 1900, 0.45, 61, 0.95]] },
  tiger: { call: [[95, 150, 70, 1.9, 520, 0.45, 27, 0.95], [90, 120, 60, 1.2, 420, 0.5, 25, 0.6, 2.4]], warn: [[70, 95, 62, 1.3, 640, 0.6, 33, 0.7]], charge: [[110, 210, 90, 0.9, 900, 0.7, 41, 1]] },
  leopard: { call: [0, 1, 2, 3, 4].map((k) => [82, 100, 70, 0.32, 480, 0.75, 38, 0.6, k * 0.62]), warn: [[80, 120, 76, 1.0, 900, 0.7, 44, 0.6]], charge: [[130, 220, 110, 0.7, 1100, 0.7, 47, 0.8]] },
  chital: { call: [[620, 760, 540, 0.24, 1500, 0.15, 0, 0.35]], alarm: [0, 1, 2].map((k) => [900, 1500, 1050, 0.13, 2600, 0.3, 0, 0.7, k * 0.75]), warn: [[500, 620, 380, 0.5, 1200, 0.5, 30, 0.35]] },
  sambar: { call: [[420, 500, 380, 0.3, 1100, 0.2, 0, 0.35]], alarm: [0, 1].map((k) => [520, 900, 560, 0.24, 1500, 0.35, 55, 0.85, k * 1.3]), warn: [[380, 480, 320, 0.5, 900, 0.5, 30, 0.4]] },
  gaur: { call: [[120, 190, 100, 1.6, 420, 0.15, 14, 0.6]], warn: [[90, 80, 70, 0.6, 900, 0.95, 0, 0.7]], charge: [[95, 140, 80, 0.8, 500, 0.6, 24, 0.8]] },
  boar: { call: [0, 1, 2].map((k) => [110, 150, 95, 0.16, 480, 0.5, 31, 0.5, k * 0.28]), warn: [[240, 420, 260, 0.6, 1300, 0.45, 53, 0.6]], charge: [[300, 720, 400, 0.8, 1700, 0.4, 67, 0.8]] },
  langur: { call: [0, 1, 2, 3].map((k) => [290, 470, 300, 0.3, 900, 0.12, 0, 0.55, k * 0.5]), alarm: [0, 1, 2, 3].map((k) => [330, 420, 210, 0.11, 1300, 0.7, 60, 0.8, k * 0.42]), warn: [[420, 640, 400, 0.5, 1500, 0.4, 70, 0.4]] },
  yak: { call: [0, 1].map((k) => [72, 92, 60, 0.55, 300, 0.35, 21, 0.6, k * 0.8]), warn: [[80, 70, 60, 0.6, 800, 0.95, 0, 0.7]], charge: [[80, 120, 70, 0.8, 420, 0.6, 24, 0.8]] },
  buffalo: { call: [[88, 130, 76, 1.2, 360, 0.2, 17, 0.65]], warn: [[90, 80, 64, 0.7, 950, 0.95, 0, 0.75]], charge: [[92, 150, 80, 0.8, 520, 0.6, 26, 0.85]] },
  zebra: { call: [0, 1, 2, 3, 4].map((k) => [k % 2 ? 520 : 760, k % 2 ? 640 : 1180, 480, 0.17, 1700, 0.25, 40, 0.6, k * 0.23]), alarm: [0, 1, 2].map((k) => [800, 1250, 560, 0.18, 1900, 0.3, 46, 0.8, k * 0.3]), warn: [[260, 200, 160, 0.5, 1500, 0.95, 0, 0.5]] },
  gnu: { call: [[150, 205, 110, 0.42, 520, 0.25, 19, 0.65], [140, 180, 100, 0.36, 480, 0.25, 19, 0.5, 0.7]], alarm: [0, 1].map((k) => [220, 180, 120, 0.3, 1600, 0.95, 0, 0.7, k * 0.6]), warn: [[180, 150, 110, 0.5, 1300, 0.9, 0, 0.6]] },
  giraffe: { call: [[42, 46, 40, 1.8, 190, 0.08, 0, 0.12]], alarm: [[190, 170, 120, 0.6, 1100, 0.98, 0, 0.6]], warn: [[170, 150, 110, 0.5, 1000, 0.98, 0, 0.5]] },
  gazelle: { call: [[520, 600, 420, 0.16, 1500, 0.3, 0, 0.25]], alarm: [0, 1].map((k) => [900, 700, 500, 0.12, 2300, 0.6, 0, 0.4, k * 0.4]) },
  lion: { call: [[96, 142, 64, 1.9, 500, 0.45, 25, 1], [94, 134, 60, 1.6, 470, 0.45, 25, 0.95, 2.5], ...[0, 1, 2, 3, 4].map((k) => [86, 104, 58, 0.55, 420, 0.55, 24, 0.75 - 0.1 * k, 4.6 + k * 0.95])], warn: [[66, 92, 58, 1.4, 620, 0.6, 32, 0.75]], charge: [[108, 205, 86, 0.9, 880, 0.7, 40, 1]] },
  croc: { call: [[30, 37, 26, 1.9, 180, 0.2, 15, 0.85]], warn: [[60, 50, 40, 1.5, 3200, 1, 0, 0.4]], charge: [[90, 70, 50, 0.5, 900, 0.95, 20, 0.8]] },
  peafowl: { call: [0, 1].map((k) => [760, 1180, 700, 0.62, 2100, 0.12, 0, 0.8, k * 1.0]), alarm: [0, 1, 2].map((k) => [820, 1250, 760, 0.4, 2300, 0.15, 0, 0.9, k * 0.6]), display: [[180, 190, 180, 1.4, 5200, 1, 24, 0.12]] },
  fowl: { call: [[620, 840, 780, 0.16, 1900, 0.1, 0, 0.5], [780, 900, 860, 0.18, 2000, 0.1, 0, 0.55, 0.22], [900, 1120, 560, 0.85, 2200, 0.12, 0, 0.7, 0.44]], alarm: [0, 1, 2, 3, 4].map((k) => [640, 900, 700, 0.09, 2100, 0.25, 0, 0.5, k * 0.16]) },
};
let noise = null, curve = null;

/** One of them calls: what ('call', 'warn', 'alarm', 'charge', 'display'), d m off, to one side (-1 to 1), size (1 grown). */
export function wildVoice(audio, kind, what, d, side = 0, size = 1) {
  const ctx = audio?.ctx, parts = V[kind]?.[what] || (what === 'call' ? null : V[kind]?.call); if (!ctx || ctx.state !== 'running' || !parts || d > 260) return;
  if (!noise) { noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const a = noise.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; curve = new Float32Array(257); for (let i = 0; i < 257; i++) { const x = i / 128 - 1; curve[i] = Math.tanh(2.4 * x); } }
  const loud = (kind === 'elephant' || kind === 'tiger' || kind === 'lion' ? 30 : 16) / (12 + d), far = 1 / (1 + d / 90), t0 = ctx.currentTime + d / 340, up = Math.pow(1 / Math.max(0.35, size), 0.8), one = 0.94 + Math.random() * 0.12;
  const out = ctx.createGain(); out.gain.value = Math.min(0.55, loud * 0.5); const air = ctx.createBiquadFilter(); air.type = 'lowpass'; air.frequency.value = 700 + 9000 * far * far; const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null; if (pan) pan.pan.value = Math.max(-0.9, Math.min(0.9, side)); out.connect(air); (pan ? (air.connect(pan), pan) : air).connect(audio.master);
  for (const [f0, f1, f2, s, mouth, breath, rough, gain, at = 0] of parts) {
    const t = t0 + at, g = ctx.createGain(), o = ctx.createOscillator(), b = ctx.createBiquadFilter(), w = ctx.createWaveShaper(), n = ctx.createBufferSource(), ng = ctx.createGain(); w.curve = curve;
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f0 * up * one, t); o.frequency.linearRampToValueAtTime(f1 * up * one, t + s * 0.35); o.frequency.exponentialRampToValueAtTime(f2 * up * one, t + s);
    b.type = 'bandpass'; b.Q.value = 1.1; b.frequency.setValueAtTime(mouth * 0.55, t); b.frequency.linearRampToValueAtTime(mouth, t + s * 0.4); b.frequency.linearRampToValueAtTime(mouth * 0.5, t + s);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.09, s * 0.25)); g.gain.setValueAtTime(gain, t + s * 0.6); g.gain.exponentialRampToValueAtTime(0.0004, t + s);
    if (rough) { const r = ctx.createOscillator(), rg = ctx.createGain(); r.frequency.value = rough; rg.gain.value = gain * 0.45; r.connect(rg).connect(g.gain); r.start(t); r.stop(t + s); }
    n.buffer = noise; n.loop = true; ng.gain.value = breath; o.connect(w).connect(b); if (f0 < 60) { const low = ctx.createGain(); low.gain.value = 1.4; w.connect(low).connect(g); } n.connect(ng).connect(b); b.connect(g).connect(out); o.start(t); o.stop(t + s + 0.05); n.start(t, Math.random()); n.stop(t + s + 0.05);
  }
}
