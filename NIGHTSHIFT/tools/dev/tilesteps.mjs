// Where a map tile's build is slow: the same tiles built three times over, every slice of the work timed, and each
// slice's best time of the three kept - so what is left is work, not the garbage collector happening to run in it.
// Slices over --over ms (they run inside a frame) by the place they pause at, longest first. Rendering off.
//   node tools/dev/tilesteps.mjs --port N [--at x,z] [--n 5] [--over 8] [--quality medium]
import { launch } from './pw.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => { if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1]]); return acc; }, []));
const port = args.port || 3000, over = +(args.over || 8), n = +(args.n || 5), at = (args.at || '98200,211600').split(',').map(Number), quality = args.quality || 'medium';
const b = await launch(); const p = await b.newPage({ viewport: { width: 320, height: 180 } });
p.on('pageerror', (e) => console.log('[pageerror]', e.message));
await p.addInitScript(`localStorage.clear(); localStorage.setItem('nightshift.settings', JSON.stringify({graphics:{quality:'${quality}',detectedQuality:'${quality}',backend:'webgl2'}}))`);
await p.goto(`http://localhost:${port}/`);
await p.waitForFunction(() => window.NIGHTSHIFT && window.NIGHTSHIFT.state.mode === 'menu', null, { timeout: 300000 });
const r = await p.evaluate(async ([at, n, over]) => {
  const G = window.NIGHTSHIFT, W = G.world; G.rm.renderer.setAnimationLoop(null);
  const T = 2000, sleep = (ms) => new Promise((q) => setTimeout(q, ms)), tx0 = Math.floor(-at[0] / T), tz0 = Math.floor(at[1] / T);
  const list = [[0, 0], [0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1]].slice(0, n).map(([a, c]) => [tx0 + a, tz0 + c]).filter(([a, c]) => W.tileSet.has(W.key(a, c)));
  W.warm = null;
  const out = {}, totals = [];
  for (const [tx, tz] of list) {
    const runs = [];
    for (let k = 0; k < 3; k++) {
      const key = W.key(tx, tz), old = W.tiles.get(key); if (old) W._unloadTile(key, old);
      W.job = null; await W.fetchTile(tx, tz); const t = W.tiles.get(key); if (!t) break;
      const it = W._buildSteps(t), S = []; let last = 'start';
      // (in the frame's own way: up to 6 ms of slices, then a breath)
      for (;;) {
        const f0 = performance.now(); let done = false;
        while (performance.now() - f0 < 6) { t._ys = performance.now(); const a = performance.now(), q = it.next(), d = performance.now() - a; S.push([last, q.value || 'end', d]); if (q.done) { done = true; break; } last = q.value; }
        if (done) break; if (S.length % 40 < 3) await sleep(0);
      }
      runs.push(S);
    }
    if (runs.length < 3) continue;
    totals.push([W.key(tx, tz), runs.map((S) => Math.round(S.reduce((a, q) => a + q[2], 0))).join('/'), runs.map((S) => Math.round(Math.max(...S.map((q) => q[2])))).join('/')]);
    // (time-sliced loops don't pause at the same count each run: by place, the third-longest... the best of the runs' longest)
    const by = runs.map((S) => { const m = {}; for (const [a, c, d] of S) { const k = `${a} -> ${c}`; m[k] = Math.max(m[k] || 0, d); } return m; });
    for (const k of new Set(by.flatMap((m) => Object.keys(m)))) { const v = Math.min(...by.map((m) => m[k] ?? 0)); if (v >= over) out[k] = Math.max(out[k] || 0, v); }
  }
  return { totals, slow: Object.entries(out).sort((a, c) => c[1] - a[1]).map(([k, v]) => `${v.toFixed(1)} ms  ${k}`) };
}, [at, n, over]);
for (const t of r.totals) console.log(`tile ${t[0]}: build ${t[1]} ms in all, longest slice ${t[2]} ms (three runs)`);
console.log(`slices over ${over} ms every time:`); for (const l of r.slow) console.log('  ' + l);
await b.close();
