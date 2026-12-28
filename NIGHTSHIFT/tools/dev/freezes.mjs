// What makes the picture stand still: the car drives itself through a town with everything drawn, and each picture's work is taken down:
// how long the game's own thread was busy, which shaders were made ready just then (each a stop of a tenth of a second or more on
// Windows, where Direct3D translates them), how much was sent to the graphics card. The drawing itself isn't timed (no graphics card here).
//   node tools/dev/freezes.mjs --port N [--at x,z] [--secs 90] [--quality low] [--slow 3: the processor that much slower] [--hour 14] [--speed 50] [--win 0: shaders as they are here] [--to level: changed half way]
import { launch } from './pw.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => { if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1]]); return acc; }, []));
const [X, Z] = (args.at || '98200,211600').split(',').map(Number), q = args.quality || 'low', secs = +(args.secs || 90);
const b = await launch(), p = await b.newPage({ viewport: { width: 320, height: 180 } }), errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.addInitScript(`localStorage.clear(); localStorage.setItem('nightshift.settings', JSON.stringify({graphics:{quality:'${q}',detectedQuality:'${q}',backend:'webgl2',autoQuality:false,smooth:false,timeOfDay:'day',weather:'clear'}}));
  { const P = WebGL2RenderingContext.prototype, C = window.GLC = { links: [], tex: 0, buf: 0, on: false, texN: 0 };
    const w = (n, f) => { const o = P[n]; P[n] = function (...a) { f.call(this, a); return o.apply(this, a); }; };
    w('shaderSource', function ([s, src]) { s._src = src; }); w('attachShader', function ([pr, s]) { (pr._s ||= []).push(s); });
    w('linkProgram', function ([pr]) { const f = pr._s?.map((s) => s._src).find((s) => /SHADER_NAME/.test(s)) || ''; C.links.push({ n: (f.match(/#define SHADER_NAME (\\S+)/) || [])[1] || (f.match(/#define SHADER_TYPE (\\S+)/) || [])[1] || '?', key: f.length }); });
    // (as on Windows: a shader takes its time, on four workers, and is there or not; needed before that, the picture waits for it. There's no such thing here, where all are made on the spot: made out)
    if (${args.win === '0' ? 'false' : 'true'}) { const TAKES = 120, free = [0, 0, 0, 0], KHR = 0x91B1; C.stall = 0; C.stalled = []; const ge = P.getExtension, gp = P.getProgramParameter, need = (pr) => { if (!pr || pr._used) return; pr._used = true; const left = (pr._at || 0) - performance.now(); if (left > 1) { C.stall += left; C.stalled.push([pr._n, Math.round(left)]); for (let i = 0; i < 4; i++) free[i] -= 0; } };
      P.getExtension = function (n) { return n === 'KHR_parallel_shader_compile' ? { COMPLETION_STATUS_KHR: KHR } : ge.call(this, n); };
      P.getProgramParameter = function (pr, k) { if (k === KHR) return performance.now() >= (pr._at || 0); need(pr); return gp.call(this, pr, k); };
      w('linkProgram', function ([pr]) { const now = performance.now(), i = free.indexOf(Math.min(...free)); free[i] = Math.max(now, free[i]) + TAKES; pr._at = free[i]; const f = pr._s?.map((s) => s._src).find((s) => /SHADER_NAME/.test(s)) || ''; pr._n = (f.match(/#define SHADER_NAME (\\S+)/) || [])[1] || (f.match(/#define SHADER_TYPE (\\S+)/) || [])[1] || '?'; });
      for (const n of ['getProgramInfoLog', 'useProgram', 'getActiveUniform', 'getUniformLocation', 'getActiveAttrib', 'getAttribLocation']) w(n, function ([pr]) { need(pr); }); }
    const by = (v) => v?.byteLength ?? (v?.width ? v.width * v.height * 4 : 0);
    for (const n of ['texImage2D', 'texSubImage2D', 'compressedTexSubImage2D', 'texSubImage3D']) w(n, function (a) { const s = by(a[a.length - 1]) || by(a[a.length - 2]); C.tex += s; C.texN++; });
    for (const n of ['bufferData', 'bufferSubData']) w(n, function (a) { C.buf += by(a[1]) || by(a[2]) || 0; }); }`);
await p.goto(`http://localhost:${args.port || 3000}/`);
await p.waitForFunction(() => window.NIGHTSHIFT?.state.mode === 'menu', null, { timeout: 300000 });
const atMenu = await p.evaluate(async () => { const n = GLC.links.length; await new Promise((r) => setTimeout(r, 15000)); return `${n}, ${GLC.links.length} a quarter of a minute later`; }); const pressed = Date.now();
p.evaluate(async () => { const G = window.NIGHTSHIFT; G.save.data.story.prologueOffered = true; await G.play(); }).catch(() => {});
await p.waitForFunction(() => window.NIGHTSHIFT?.state.mode === 'drive', null, { timeout: 180000 });
const driveAt = Date.now(), go = await p.evaluate(async () => { window.preStall = Math.round((GLC.stalled || []).reduce((a, q) => a + q[1], 0)); if (GLC.stalled) GLC.stalled.length = 0; const n = GLC.links.length, t0 = performance.now(); let long = 0, last = t0; for (let i = 0; i < 40; i++) { await new Promise((r) => requestAnimationFrame(r)); const t = performance.now(); long = Math.max(long, t - last); last = t; } const st = GLC.stalled || []; return { atDrive: n, stallsBefore: window.preStall, stalls: st.length, stall: Math.round(st.reduce((a, q) => a + q[1], 0)), stalledBy: [...new Set(st.map((q) => q[0]))].slice(0, 14), forty: GLC.links.length, longest: Math.round(long), who: [...new Set(GLC.links.slice(n).map((q) => q.n))].slice(0, 12) }; });
await p.evaluate(async ([X, Z, hour, Vq]) => {
  const G = window.G = window.NIGHTSHIFT, W = G.world; G.rm.renderer.setAnimationLoop(null); if (hour) G.env.setTime?.(+hour); G.police.enabled = false;
  window.sleep = (ms) => new Promise((r) => setTimeout(r, ms)); window.step = () => { G._update(1 / 30); G.input.endFrame(); if (G.state.mode !== 'drive') G.resume?.(); };
  G.input.update = () => {}; G.player.place(X, Z, 0); for (let i = 0; i < 2500; i++) { if (W.groundKnown?.(X, Z, 80) && (G.traffic.graph.nearest(X, Z)?.dist ?? 1e9) < 60) break; step(); if (i % 3 === 0) await sleep(5); }
  const n = G.traffic.graph.nearest(X, Z, (l) => l.kind === 'lane' && l.edge?.cls <= 5); G.player.place(n.x, n.z, Math.atan2(n.dx, n.dz)); G.camCtl.snap(G.player); for (let i = 0; i < 60; i++) { step(); await sleep(4); }
  window.V = Vq; window.lane = n.lane; window.laneS = n.s; window.dist = 0;
}, [X, Z, args.hour, +(args.speed || 50) / 3.6]);
if (args.slow) { const c = await p.context().newCDPSession(p); await c.send('Emulation.setCPUThrottlingRate', { rate: +args.slow }); }
const F = [], warm = await p.evaluate(() => { const n = GLC.links.length; GLC.links.length = 0; GLC.tex = GLC.buf = GLC.texN = 0; if (GLC.stalled) GLC.stalled.length = 0; return n; });
const T1 = Date.now(); let changed = null;
while (Date.now() - T1 < secs * 1000) {
  if (args.to && !changed && Date.now() - T1 > secs * 500) { changed = await p.evaluate(async (l) => { GLC.links.length = 0; let done = false, longest = 0, n = 0; const t0 = performance.now(), one = async () => { const t = performance.now(); step(); longest = Math.max(longest, performance.now() - t); n++; await sleep(1); };
    G.changeOver(G.quality.apply(l), true, () => (done = true)); const asked = performance.now() - t0; while (!done && performance.now() - t0 < 100000) await one(); const ready = performance.now() - t0; for (let k = 0; k < 6; k++) await one(); const made = GLC.links.length; GLC.links.length = 0; return { 'to ask for them (ms)': Math.round(asked), 'ready after (s)': +(ready / 1000).toFixed(1), 'pictures meanwhile': n, 'the longest of them (ms)': Math.round(longest), shaders: made }; }, args.to); F.push({ mark: `to ${args.to}` }); }
  F.push(...await p.evaluate(async () => { const out = [], tmp = {}; for (let i = 0; i < 20; i++) {
    /* along the lanes at 50 km/h, straight on where one can */ laneS += V / 30; dist += V / 30; if (laneS > lane.length) { laneS -= lane.length; const N = lane.next || []; lane = N.find((c) => c.turn === 'straight') || N.find((c) => c.turn !== 'uturn') || N[0] || lane; }
    lane.sample(laneS, tmp); const s = G.player.state; s.x = tmp.x; s.z = tmp.z; s.yaw = Math.atan2(tmp.dx, tmp.dz); s.vx = tmp.dx * V; s.vz = tmp.dz * V; s.speed = V; const gy = G.world.layout.groundHeight(s.x, s.z, 999); if (Math.abs(gy - s.y) > 0.6) s.y = gy + 0.3;
    const L0 = GLC.links.length, x0 = GLC.tex, b0 = GLC.buf, n0 = GLC.texN, t0 = performance.now(); step(); const t = performance.now() - t0; out.push({ t, links: GLC.links.slice(L0).map((q) => q.n), tex: GLC.tex - x0, texN: GLC.texN - n0, buf: GLC.buf - b0, at: [Math.round(s.x), Math.round(s.z)] }); await sleep(1); } return out; }));
}
const D = F.filter((f) => f.t !== undefined), S = D.map((f) => f.t).sort((a, c) => a - c), pc = (k) => S[Math.floor(S.length * k)]?.toFixed(1), nl = D.reduce((a, f) => a + f.links.length, 0), by = {}; for (const f of D) for (const l of f.links) by[l] = (by[l] || 0) + 1;
console.log(`${q}${args.slow ? `, processor ${args.slow} times slower` : ''}: ${D.length} pictures over ${await p.evaluate(() => Math.round(dist))} m; shaders ready at the menu ${atMenu}, when the drive began ${go.atDrive}, forty pictures on ${go.forty} (the longest of them ${go.longest} ms) ${go.who}, after going to the place ${warm}`);
console.log(`from 'play' to the drive ${((driveAt - pressed) / 1000).toFixed(1)} s. The picture would have stood still for shaders: before the drive ${go.stallsBefore} ms in all; in its first forty pictures ${go.stall} ms (${go.stalls}: ${go.stalledBy.join(' ')}); after that ${await p.evaluate(() => { const st = GLC.stalled || []; return `${st.reduce((a, q) => a + q[1], 0)} ms (${st.length}: ${[...new Set(st.map((q) => q[0]))].slice(0, 12).join(' ')})`; })}`);
console.log(`the game's thread: half under ${pc(0.5)} ms, 95 % under ${pc(0.95)}, 99 % under ${pc(0.99)}, longest ${S[S.length - 1].toFixed(0)}; over 50 ms: ${S.filter((t) => t > 50).length}, over 100: ${S.filter((t) => t > 100).length}, over 250: ${S.filter((t) => t > 250).length}`);
console.log(`shaders made while driving: ${nl}`, JSON.stringify(by)); if (changed) console.log('changing the level', JSON.stringify(changed));
console.log(`sent to the card: pictures ${(D.reduce((a, f) => a + f.tex, 0) / 1e6).toFixed(0)} MB (most at once ${(Math.max(...D.map((f) => f.tex)) / 1e6).toFixed(1)}), shapes ${(D.reduce((a, f) => a + f.buf, 0) / 1e6).toFixed(0)} MB (most at once ${(Math.max(...D.map((f) => f.buf)) / 1e6).toFixed(1)})`);
for (const f of [...D].sort((a, c) => c.t - a.t).slice(0, 12)) console.log(`  ${f.t.toFixed(0)} ms at ${f.at}: ${f.links.length} shaders ${[...new Set(f.links)].slice(0, 5).join(' ')}, pictures ${(f.tex / 1e6).toFixed(2)} MB in ${f.texN}, shapes ${(f.buf / 1e6).toFixed(2)} MB`);
if (errs.length) console.log('errors', [...new Set(errs)].slice(0, 3)); await b.close(); process.exit(0);
