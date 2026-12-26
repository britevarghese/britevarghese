// Steps and kinks in the road surface round a town: every lane and junction turn within the radius, the surface a
// wheel touches sampled every 0.5 m, flagged where its height bends sharply (the second difference: a step or a
// kink, not a plain slope; the speed breakers left out). Reports how many over 6, 12 and 20 cm, and the worst; and
// how much of the edges between built tiles has the two tiles' ground apart (a seam: a cliff in the ground).
// Waits for the tiles round the town to be built first. Rendering off.
//   node tools/dev/roadscan.mjs --port N [--at x,z | --at all] [--radius 700]
// --tiles N: instead, N map tiles picked over the whole state (every kind of country: --seed, --busy 1 the ones with
// the most in them), each built on its own and every lane in it scanned the same way: the worst of each. Roads nobody
// has driven yet.
//   node tools/dev/roadscan.mjs --port N --tiles 12 [--seed 1] [--busy 1] [--list 'tx,tz;tx,tz': these tiles]
import { launch } from './pw.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => { if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1]]); return acc; }, []));
const port = args.port || 3311, radius = +(args.radius || 700);
const TOWNS = { kannur: [98200, 211600], thalassery: [85603, 195435], mattannur: [75300, 215450], taliparamba: [99979, 227312], payyanur: [116603, 234899], iritty: [65523, 221833] };
const list = !args.at || args.at === 'all' ? Object.entries(TOWNS) : [[args.at, args.at.split(',').map(Number)]];

const b = await launch();
if (args.tiles) {
  const p = await b.newPage({ viewport: { width: 320, height: 180 } });
  p.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await p.addInitScript(`localStorage.clear(); localStorage.setItem('nightshift.settings', JSON.stringify({graphics:{quality:'low',detectedQuality:'low',backend:'webgl2'}}))`);
  await p.goto(`http://localhost:${port}/`);
  await p.waitForFunction(() => window.NIGHTSHIFT && window.NIGHTSHIFT.state.mode === 'menu', null, { timeout: 300000 });
  const list = args.list ? await p.evaluate(() => { const G = window.NIGHTSHIFT; G.rm.renderer.setAnimationLoop(null); G.world.warm = null; }).then(() => args.list.split(';').map((v) => v.split(',').map(Number))) : await p.evaluate(([n, seed, busy]) => {
    const G = window.NIGHTSHIFT, W = G.world; G.rm.renderer.setAnimationLoop(null); W.warm = null;
    let s = seed * 7919 + 13; const R = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    let T = [...W.tileSet.keys()].map((k) => k.split(',').map(Number)); const size = (t) => { const q = W.tileSet.get(W.key(t[0], t[1])) || []; return (q[4] || 0) + (q[5] || 0); };
    if (busy) T = T.sort((a, b) => size(b) - size(a)).slice(0, Math.max(n * 6, 200));
    return Array.from({ length: n }, () => T[Math.floor(R() * T.length)]);
  }, [+args.tiles, +(args.seed || 1), !!args.busy]);
  let sum = { km: 0, n6: 0, n12: 0, n20: 0 }; const all = [];
  for (const [tx, tz] of list) {
    const r = await p.evaluate(async ([tx, tz]) => {
      const W = window.NIGHTSHIFT.world; for (const [k, t] of [...W.tiles]) W._unloadTile(k, t);
      W.job = null; await W.fetchTile(tx, tz); const t = W.tiles.get(W.key(tx, tz)); if (!t) return null;
      const it = W._buildSteps(t); for (let c = 0; ; c++) { t._ys = performance.now(); if (it.next().done) break; if (c % 60 === 0) await new Promise((q) => setTimeout(q, 0)); }
      const tmp = {}, flags = []; let km = 0, n6 = 0, n12 = 0, n20 = 0, hit = 0; const hits = [], q = [];
      const flat = (x, z, y) => W.groundHeight(x, z, y) - (t._bg ? t.bumpAt(x, z) : 0);
      const scan = (path, what, deck, from) => {   // (from: the height to start at - a turn's, its lane's end)
        const ys = [], at = [];
        for (let s = 0; s <= path.length; s += 0.5) {
          path.sample(s, tmp); const e = -tmp.x - t.E0, n = tmp.z - t.N0;
          if (e < 1 || n < 1 || e > 1999 || n > 1999) { ys.push(NaN); at.push([tmp.x, tmp.z]); continue; }
          const yp = ys.length ? ys[ys.length - 1] : NaN, y0 = path.kind !== 'connector' && !deck ? -1e4 : yp === yp ? yp + 0.02 : from ?? 1e4, y = flat(tmp.x, tmp.z, y0);
          ys.push(y); at.push([tmp.x, tmp.z]);
          // something solid standing on the lane's line (0.8 m either side of it), at a car's height
          if (path.kind !== 'connector' && hits.length < 6 && (!hits.length || path !== q.last || s > q.s + 15)) for (const c of W.collision.query(tmp.x - 1, tmp.z - 1, tmp.x + 1, tmp.z + 1, q)) {
            if (c.off || c.h < y + 0.5) continue; const lx = (tmp.x - c.cx) * c.cos - (tmp.z - c.cz) * c.sin, lz = (tmp.x - c.cx) * c.sin + (tmp.z - c.cz) * c.cos;
            if (Math.abs(lx) < c.hx + 0.8 && Math.abs(lz) < c.hz + 0.8) {
              hit++; q.last = path; q.s = s; const e = -tmp.x - t.E0, n = tmp.z - t.N0; let rd = 1e9, rh = 0; for (const r of t.roads) for (let i = 1; i < r.pts.length; i++) { const [ae, an] = r.pts[i - 1], [be, bn] = r.pts[i], dx = be - ae, dy = bn - an, l2 = dx * dx + dy * dy || 1, k = Math.max(0, Math.min(1, ((e - ae) * dx + (n - an) * dy) / l2)), dd = Math.hypot(ae + dx * k - e, an + dy * k - n); if (r.cls === path.edge?.cls && dd < rd) { rd = dd; rh = path.edge.hw; } }
              hits.push(`${c.kind} (${c.hx.toFixed(2)} x ${c.hz.toFixed(1)}, ${(c.h - y).toFixed(1)} m high) ${Math.max(0, Math.abs(lx) - c.hx).toFixed(2)},${Math.max(0, Math.abs(lz) - c.hz).toFixed(2)} m off the lane's line at ${tmp.x.toFixed(1)},${tmp.z.toFixed(1)}, cls ${path.edge?.cls} s ${s.toFixed(0)}/${path.length.toFixed(0)}, ${rd.toFixed(1)} m from the road's middle (half ${rh})`); break;
            }
          }
        }
        km += path.length / 1000; let worst = 0, wi = -1;
        for (let i = 1; i < ys.length - 1; i++) { const d2 = ys[i + 1] - 2 * ys[i] + ys[i - 1]; if (Math.abs(d2) > Math.abs(worst)) { worst = d2; wi = i; } }
        const w = Math.abs(worst); if (w > 0.06) n6++; if (w > 0.12) n12++; if (w > 0.2) { n20++; flags.push({ w: +worst.toFixed(2), at: `${at[wi][0].toFixed(1)},${at[wi][1].toFixed(1)}`, what }); }
        const ye = ys[ys.length - 1]; return ye === ye ? ye + 0.02 : undefined;
      };
      const L = W.lanes.lanesNear(-(t.E0 + 1000), t.N0 + 1000, 0, 1500).filter((l) => l.edge?.cls <= 8);
      const END = new Map(); for (const l of L) END.set(l, scan(l, `lane cls ${l.edge?.cls}`, l.deck));
      for (const l of L) for (const c of l.next || []) if (c.kind === 'connector' && !c.dead && c.turn !== 'uturn') scan(c, `turn ${c.turn}`, l.deck, END.get(l));
      flags.sort((a, c) => Math.abs(c.w) - Math.abs(a.w));
      return { lanes: L.length, km, n6, n12, n20, worst: flags.slice(0, 4).map((f) => `${f.w}@${f.at} (${f.what})`), hits };
    }, [tx, tz]);
    if (!r) continue;
    for (const k in sum) sum[k] += r[k];
    console.log(`tile ${tx},${tz} (${-(tx * 2000 + 1000)},${tz * 2000 + 1000}): ${r.lanes} lanes, ${r.km.toFixed(1)} km · over 6/12/20 cm ${r.n6}/${r.n12}/${r.n20}${r.worst.length ? ' · ' + r.worst.join(' | ') : ''}${r.hits.length ? ' · ON A LANE: ' + r.hits.join(' | ') : ''}`);
  }
  console.log(`in all ${sum.km.toFixed(0)} km: over 6/12/20 cm ${sum.n6}/${sum.n12}/${sum.n20}`);
  await b.close(); process.exit(0);
}
for (const [name, [x0, z0]] of list) {
  const p = await b.newPage({ viewport: { width: 320, height: 180 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push('[pageerror] ' + e.message));
  await p.addInitScript(`localStorage.clear(); localStorage.setItem('nightshift.settings', JSON.stringify({graphics:{quality:'low',detectedQuality:'low',backend:'webgl2'}}))`);
  await p.goto(`http://localhost:${port}/`);
  await p.waitForFunction(() => window.NIGHTSHIFT && window.NIGHTSHIFT.state.mode === 'menu', null, { timeout: 300000 });
  await p.evaluate(() => { const G = window.NIGHTSHIFT; G.save.data.story.prologueOffered = true; G.play(); });
  await p.waitForFunction(() => window.NIGHTSHIFT.state.mode === 'drive', null, { timeout: 180000 });
  const res = await p.evaluate(async ([x0, z0, radius]) => {
    const G = window.NIGHTSHIFT, W = G.world; G.rm.renderer.setAnimationLoop(null); G.rm.render = () => {};
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const step = () => { try { G._update(1 / 30); } catch (e) { console.error(e.message + ' ' + (e.stack || '').split('\n').slice(1, 4).map((q) => q.trim().replace(/http\S*\/src/, '')).join(' < ')); } G.input.endFrame(); };
    G.police.enabled = false; G.traffic.enabled = false;
    G.player.place(x0, z0, 0); W.prioritize?.([{ x: x0, z: z0 }]);
    // every tile the radius reaches built
    const need = () => { for (const dx of [-radius, 0, radius]) for (const dz of [-radius, 0, radius]) if (!W.groundKnown(x0 + dx, z0 + dz, 0)) return false; return true; };
    for (let i = 0; i < 20000 && !need(); i++) { step(); if (i % 10 === 0) await sleep(2); }
    if (!need()) return { err: 'tiles not built' };
    // (and their lanes: a tile's ground is ready a few frames before its lanes are in - Payyanur once read 14 lanes)
    const near = (l) => l.pts.some((q) => Math.hypot(q[0] - x0, q[1] - z0) < radius);
    for (let i = 0, last = -1, same = 0; i < 200 && same < 4; i++) { for (let k = 0; k < 60; k++) step(); await sleep(2); const n = G.traffic.graph.lanes.filter(near).length; same = n === last ? same + 1 : 0; last = n; }
    const tmp = {}, flags = [];
    let n6 = 0, n12 = 0, n20 = 0, metres = 0;
    const scan = (path, what, deck, from) => {   // (from: the height to start at - a turn's, its lane's end)
      // (asked as traffic asks: a lane on the ground, the lowest surface there; one on a bridge or its ramp, and a turn,
      // from the last height. From 0.15 m over it, a lane beside the foot of a ramp read the ramp; from high above, one
      // under a bridge read the deck)
      const ys = [], at = [];
      // (not counting the speed breakers: 10 cm humps a metre wide, a bend of 20 cm sampled every half metre)
      const flat = (x, z, y) => { const t = W.tileAt(x, z); return W.groundHeight(x, z, y) - (t?._bg ? t.bumpAt(x, z) : 0); };
      // (and not on a tile not built: a lane at the radius's edge starting a metre into the next tile read its ground)
      for (let s = 0; s <= path.length; s += 0.5) {
        path.sample(s, tmp);
        if (!W.tileAt(tmp.x, tmp.z)?.ready) { ys.push(NaN); at.push([tmp.x, tmp.z]); continue; }
        const yp = ys.length ? ys[ys.length - 1] : NaN, y0 = path.kind !== 'connector' && !deck ? -1e4 : yp === yp ? yp + 0.02 : from ?? 1e4;
        ys.push(flat(tmp.x, tmp.z, y0)); at.push([tmp.x, tmp.z]);
      }
      metres += path.length;
      let worst = 0, wi = -1;
      for (let i = 1; i < ys.length - 1; i++) { const d2 = ys[i + 1] - 2 * ys[i] + ys[i - 1]; if (Math.abs(d2) > Math.abs(worst)) { worst = d2; wi = i; } }   // (NaN: never more)
      const w = Math.abs(worst);
      if (w > 0.06) n6++; if (w > 0.12) n12++; if (w > 0.2) n20++;
      if (w > 0.06) flags.push({ w: +worst.toFixed(2), at: `${at[wi][0].toFixed(1)},${at[wi][1].toFixed(1)}`, what });
      const ye = ys[ys.length - 1]; return ye === ye ? ye + 0.02 : undefined;
    };
    const lanes = G.traffic.graph.lanes.filter(near);
    const END = new Map(); for (const l of lanes) END.set(l, scan(l, `lane cls ${l.edge?.cls}`, l.deck));
    let nc = 0;
    // (not a dead end's turn round: it swings out over the verge as it must)
    for (const l of lanes) for (const c of l.next || []) { if (c.kind === 'connector' && !c.dead && c.turn !== 'uturn') { scan(c, `turn ${c.turn}`, l.deck, END.get(l)); nc++; } }
    flags.sort((a, b) => Math.abs(b.w) - Math.abs(a.w));
    // the ground along every edge two built tiles share: each tile's own height at the line, every 2 m
    let seamM = 0, seamW = 0, seamAt = '';
    for (const t of W.tiles.values()) for (const [a, b] of [[1, 0], [0, 1]]) {
      const o = W.tiles.get(W.key(t.tx + a, t.tz + b));
      if (!t.ready || !o?.ready) continue;
      for (let q = 0; q <= 2000; q += 2) {
        // (t's far edge in e is o's near one: e = 2000 / 0; in n likewise)
        const d = a ? t.heightAt(2000, q) - o.heightAt(0, q) : t.heightAt(q, 2000) - o.heightAt(q, 0);
        if (Math.abs(d) > 0.05) seamM += 2;
        if (Math.abs(d) > Math.abs(seamW)) { seamW = d; const x = a ? -(t.E0 + 2000) : -(t.E0 + q), z = a ? t.N0 + q : t.N0 + 2000; seamAt = `${x.toFixed(0)},${z.toFixed(0)}`; }
      }
    }
    return { lanes: lanes.length, turns: nc, km: +(metres / 1000).toFixed(1), n6, n12, n20, worst: flags.slice(0, 12).map((f) => `${f.w}@${f.at} (${f.what})`), seam: `${seamM} m apart by over 5 cm, worst ${seamW.toFixed(2)} m${seamAt ? ' at ' + seamAt : ''}` };
  }, [x0, z0, radius]);
  if (res.err) console.log(`== ${name}: ${res.err}`);
  else console.log(`== ${name}: ${res.lanes} lanes, ${res.turns} junction turns, ${res.km} km · kinks over 6 cm ${res.n6}, over 12 cm ${res.n12}, over 20 cm ${res.n20} · tile edges: ground ${res.seam} · errors ${errs.length}\n   worst: ${res.worst.join(' | ')}`);
  await p.close();
}
await b.close();
