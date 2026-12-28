// Pace.js against made-up computers (no browser): how long the processor and the graphics card take at each level, what the screen allows; where it settles, how soon, how often it changes.  node tools/dev/pace.mjs
import { Pace } from '../../src/core/Pace.js';
const L = ['veryLow', 'low', 'medium', 'high', 'ultra']; let bad = 0;
const run = (name, { cpu, gpu, vsync = 16.7, start, auto = true, want, minutes = 4 }) => {
  let level = start, scale = 1, changes = 0, kept = null, load = L.indexOf(start), loads = 0; const G = { levels: L, level: () => level, auto: () => auto, scale: () => scale, setScale: (k) => { if (k !== scale) { scale = k; } }, load: () => load, setLoad: (i) => { load = Math.min(i, L.indexOf(level)); loads++; }, setLevel: (l) => { level = l; load = Math.min(load, L.indexOf(l)); changes++; }, remember: (l) => { kept = l; } }, P = new Pace(G);
  let t = 0, settled = 0, was = '', r = 1; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647; const all = [];
  while (t < minutes * 60) { const i = L.indexOf(level), c = (cpu[load] * 0.8 + cpu[i] * 0.2) * (0.85 + 0.3 * rnd()), g = gpu[i] * (0.25 + 0.75 * scale * scale) * (0.9 + 0.2 * rnd()), raw = Math.max(c, g), ms = vsync ? Math.ceil(raw / vsync - 0.02) * vsync : raw; P.frame(ms, c); t += ms / 1000; const now = level + scale + load; if (now !== was) { was = now; settled = t; } if (t > minutes * 60 - 20) all.push(ms); }
  const fps = 1000 / (all.reduce((a, b) => a + b, 0) / all.length), ok = want.test(level) && changes <= 5 && loads <= 12; if (!ok) bad++; console.log(`${ok ? 'ok ' : 'BAD'} ${name}: ${start} -> ${level} at ${scale}, as much about as ${L[load]}, ${fps.toFixed(0)} fps, the last change after ${settled.toFixed(0)} s, ${changes} level changes, ${loads} of what's about, remembered ${kept}`);
};
run('a gaming laptop', { cpu: [6, 8, 11, 13, 16], gpu: [2, 3, 6, 11, 20], start: 'high', want: /high/ });
run('an office laptop, small graphics', { cpu: [9, 12, 19, 26, 34], gpu: [9, 16, 45, 110, 200], start: 'medium', want: /low/ });
run('the same, begun at HIGH', { cpu: [9, 12, 19, 26, 34], gpu: [9, 16, 45, 110, 200], start: 'high', want: /low/i });
run('a slow processor, a good card', { cpu: [15, 21, 34, 45, 60], gpu: [2, 3, 6, 11, 20], start: 'medium', want: /low|medium/ });
run('a GTX 1650 laptop on battery', { cpu: [21, 27, 38, 48, 62], gpu: [3, 5, 11, 22, 45], start: 'medium', want: /medium/ });
run('an old one', { cpu: [22, 34, 60, 80, 100], gpu: [14, 26, 70, 150, 300], start: 'medium', want: /low/i });
run('a browser held at 30 to save the battery', { cpu: [5, 7, 10, 12, 15], gpu: [2, 3, 6, 11, 20], vsync: 33.3, start: 'high', want: /high/ });
run('a fast screen', { cpu: [4, 5, 7, 8, 10], gpu: [1, 2, 3, 5, 8], vsync: 6.94, start: 'high', want: /high/ });
run('set to HIGH by hand on a small card', { cpu: [9, 12, 19, 26, 34], gpu: [9, 16, 45, 110, 200], start: 'high', auto: false, want: /high/ });
process.exit(bad ? 1 : 0);
