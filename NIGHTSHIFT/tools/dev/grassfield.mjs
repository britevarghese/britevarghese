// The grass field (src/kerala/GrassField.js) at work: standing inland (tufts there? none left outside the square? no
// buffer sent to the GPU while nothing moves?), after a drive (the square filled again behind the car, nothing left
// waiting), and at the map's sea edge, where half the square has no ground and never will (nothing tried again, nothing
// sent). Rendering off. Errors too.
//   node tools/dev/grassfield.mjs --port N [--quality ultra]
import { launch } from './pw.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => { if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1]]); return acc; }, []));
const port = args.port || 3000, quality = args.quality || 'ultra';
const b = await launch(); const p = await b.newPage({ viewport: { width: 320, height: 180 } });
const errs = []; p.on('pageerror', (e) => errs.push('[pageerror] ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await p.addInitScript(`localStorage.clear(); localStorage.setItem('nightshift.settings', JSON.stringify({graphics:{quality:'${quality}',detectedQuality:'${quality}',backend:'webgl2',timeOfDay:'day',weather:'clear'},gameplay:{phoneTold:true}}))`);
await p.goto(`http://localhost:${port}/`);
await p.waitForFunction(() => window.NIGHTSHIFT && window.NIGHTSHIFT.state.mode === 'menu', null, { timeout: 300000 });
await p.evaluate(async () => { const G = window.NIGHTSHIFT; G.save.data.story.prologueOffered = true; await G.play(); });
await p.waitForFunction(() => window.NIGHTSHIFT.state.mode === 'drive', null, { timeout: 180000 });
const res = await p.evaluate(async () => {
  const G = window.NIGHTSHIFT, W = G.world, GF = W.grassField; G.rm.renderer.setAnimationLoop(null); G.rm.render = () => {};
  if (!GF?.mesh) return { err: 'no grass field at this quality' };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let ctl = { throttle: 0, brake: 1, steer: 0, handbrake: 1 };
  G.input.update = () => Object.assign(G.input.controls, ctl, { lookX: 0, lookY: 0, lookBack: false });
  const step = () => { try { G._update(1 / 30); } catch (e) { console.error(e.message + ' ' + (e.stack || '').split('\n').slice(1, 4).map((q) => q.trim().replace(/http\S*\/src/, '')).join(' < ')); } G.input.endFrame(); };
  G.police.enabled = false;
  const s = G.player.state;
  for (let i = 0; i < 3000; i++) { step(); if (i % 10 === 0) await sleep(2); if (i > 200 && i % 30 === 0 && W.groundKnown(s.x, s.z, 80) && !GF.pending) break; }
  // tufts standing, and those left outside the square round the player (their slot not filled again)
  const live = () => { let n = 0, out = 0; const M = GF.mesh.instanceMatrix.array, O = GF.origin, f = W.focus || s, R = GF.N * 1.5 + 3; for (let k = 0; k < GF.mesh.count; k++) { if (M[k * 16] === 0 && M[k * 16 + 5] === 0) continue; n++; if (Math.abs(M[k * 16 + 12] + O.x - f.x) > R || Math.abs(M[k * 16 + 14] + O.z - f.z) > R) out++; } return { tufts: n, outside: out }; };
  const ver = () => GF.mesh.instanceMatrix.version;
  const out = { square: `${GF.N * 3} m, ${GF.K} a cell` };
  // (the car may be nudged while it stands - traffic squeezing past: a buffer goes out for each cell it is moved into)
  const f0 = W.focus || s; let v = ver(), moved = 0, lc = [Math.floor(f0.x / 3), Math.floor(f0.z / 3)];
  for (let i = 0; i < 120; i++) { step(); const f = W.focus || s, c = [Math.floor(f.x / 3), Math.floor(f.z / 3)]; if (c[0] !== lc[0] || c[1] !== lc[1]) { moved++; lc = c; } }
  out.standing = { ...live(), pending: GF.pending, uploads: ver() - v, cellsCrossed: moved };
  const p0 = [s.x, s.z]; v = ver(); ctl = { throttle: 0.7, brake: 0, steer: 0, handbrake: 0 };
  let run = 0, longest = 0; for (let i = 0; i < 400; i++) { step(); if (GF.pending) longest = Math.max(longest, ++run); else run = 0; }
  const up = ver() - v; ctl = { throttle: 0, brake: 1, steer: 0, handbrake: 1 }; for (let i = 0; i < 120; i++) step();
  out.drove = { metres: Math.round(Math.hypot(s.x - p0[0], s.z - p0[1])), uploadsIn400: up, framesWaiting: longest, ...live(), pending: GF.pending };
  // the nearest tile with none west of it: 10 m in from that edge
  const t0 = [Math.floor(-s.x / 2000), Math.floor(s.z / 2000)];
  const edge = W.index.tiles.filter((t) => !W.tileSet.has(`${t[0] - 1},${t[1]}`)).sort((a, c) => Math.hypot(a[0] - t0[0], a[1] - t0[1]) - Math.hypot(c[0] - t0[0], c[1] - t0[1]))[0];
  if (!edge) { out.edge = 'no tile at the map\'s edge found'; return out; }
  const x = -edge[0] * 2000 - 10, z = (edge[1] + 0.5) * 2000;
  G.player.place(x - 600, z, 0); W.prioritize?.([{ x, z }]);
  for (let i = 0; i < 4000; i++) { step(); if (i % 10 === 0) await sleep(2); if (i > 60 && i % 30 === 0 && W.tileAt(x, z)?.ready && W.groundKnown(x - 30, z, 20)) break; }
  const fill = GF._fill; let fills = 0; GF._fill = function (...a) { fills++; return fill.apply(this, a); };
  const F = { x, z }; for (let k = 0; k < 60; k++) GF.update(1 / 30, F);
  v = ver(); fills = 0; for (let k = 0; k < 600; k++) GF.update(1 / 30, F);
  GF._fill = fill;
  out.seaEdge = { tile: edge.slice(0, 2).join(','), ready: !!W.tileAt(x, z)?.ready, noTileBeyond: !W.tileAt(x + 30, z), fillsAFrame: +(fills / 600).toFixed(2), uploadsIn600: ver() - v, pending: GF.pending };
  return out;
});
const bad = [];
if (res.err) bad.push(res.err);
else {
  if (!res.standing.tufts) bad.push('no tufts standing inland');
  if (res.standing.outside || res.standing.pending || res.standing.uploads > res.standing.cellsCrossed) bad.push('standing: tufts outside the square, cells waiting or buffers sent with nothing moved');
  if (res.drove.outside || res.drove.pending || res.drove.framesWaiting > 20) bad.push('after the drive: tufts outside the square or cells left waiting');
  if (res.seaEdge?.fillsAFrame > 0 || res.seaEdge?.uploadsIn600 > 0 || res.seaEdge?.pending) bad.push('at the sea edge: cells tried again and again');
}
console.log(JSON.stringify(res, null, 1));
console.log(bad.length ? 'PROBLEMS: ' + bad.join('; ') : 'ok', '| errors:', JSON.stringify(errs.slice(0, 6)));
await b.close();
