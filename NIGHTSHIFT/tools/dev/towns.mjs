// The towns as the map has them (kerala/RealPlaces.js, places/BusStand.js): bus stands, petrol pumps, public buildings, what the shops sell. Goes to each place, waits for the town, and checks: the stand is
// there, off the road, one gets from the yard up on to its walk, people can wait there, buses have room; the pump's pillars and islands are off the road; which building each named place got; how many of
// the map's shops found theirs.
//   node tools/dev/towns.mjs --port 3000 [--at 59345,212290] [--n 5] [--seed 1] [--pumps 0|1] [--lanes 1: footbridges, arches, wayside crosses instead]
import fs from 'fs';
import { launch } from './pw.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => { if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1]]); return acc; }, []));
const port = args.port || 3000, D = JSON.parse(fs.readFileSync(new URL('../../public/assets/world/kerala/places.json', import.meta.url))), all = [], K = args.pumps === '1' ? 15 : 10;
for (const t in D.p) { const [tx, tz] = t.split('_').map(Number); for (const l of D.p[t].split('\n')) { const [k, e, n, ...nm] = l.split(','); if (+k === K) all.push({ x: -(tx * 2000 + +e), z: tz * 2000 + +n, name: nm.join(',') }); } }
if (args.lanes) { all.length = 0; for (const t in D.f) { const [tx, tz] = t.split('_').map(Number); for (const l of D.f[t].split('\n')) { const [a, c] = l.split('\t'), v = c.split(','); if (+a[0] & 1) all.push({ x: -(tx * 2000 + v[0] / 10), z: tz * 2000 + v[1] / 10, name: a.slice(2) }); } } }
let s = +(args.seed || 1) * 7919; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647); R();
const list = args.list ? args.list.split(";").map((q) => ({ x: +q.split(",")[0], z: +q.split(",")[1], name: q })) : args.at ? [{ x: +args.at.split(',')[0], z: +args.at.split(',')[1], name: 'here', here: true }] : Array.from({ length: +(args.n || 5) }, () => all[Math.floor(R() * all.length)]);
const b = await launch(); const p = await b.newPage({ viewport: { width: 320, height: 180 } }); const errors = []; p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
await p.addInitScript(`localStorage.setItem('nightshift.settings', JSON.stringify({graphics:{quality:'low',detectedQuality:'low',backend:'webgl2'}}))`); await p.goto(`http://localhost:${port}/`);
await p.waitForFunction(() => window.NIGHTSHIFT && window.NIGHTSHIFT.state.mode === 'menu', null, { timeout: 180000 });
await p.evaluate(async () => { const G = window.NIGHTSHIFT; G.save.data.story.prologueOffered = true; await G.play(); G.rm.renderer.setAnimationLoop(null); G.rm.render = () => {}; G.police.enabled = false; });
let bad = 0;
for (const it of list) {
  const r = await p.evaluate(async ({ it, K, lanes }) => {
    const G = window.NIGHTSHIFT, W = G.world, L = W.layout, hyp = Math.hypot, sleep = (ms) => new Promise((q) => setTimeout(q, ms)), px = it.here ? it.x : it.x + 70; G.player.place(px, it.z, 0); let t = 0;
    for (; t < 1000; t++) { G._update(1 / 30); G._update(1 / 30); await sleep(60); const T = W.tileAt(it.x, it.z); if (T?.ready && t > 25) break; }
    const T = W.tileAt(it.x, it.z), out = { t, ready: !!T?.ready, bad: [] }; if (!T?.ready) return out; const road = (x, z) => L.onCarriageway(x, z, -0.15);
    if (lanes) {   // (each footbridge of the tile walked over, as the feet have it: no gap, no step one couldn't take; arches and crosses beside the road)
      const N = T.lan; out.lines = T.lanes.length; if (!N) return out; const B = N.all.filter((l) => l.f & 1); out.bridges = `${B.length} of ${T.lanes.filter((l) => l.f & 1).length}`; out.gates = N.gates.length; out.crosses = N.crosses || 0;
      for (const l of B) { const [a, b] = l.A, [c, d] = l.B, len = hyp(c - a, d - b), n = Math.ceil(len / 0.3); let y = null, up = 0, air = 0; for (let i = -4; i <= n + 4; i++) { const u = i / n, x = -(T.E0 + a + (c - a) * u), z = T.N0 + b + (d - b) * u, h = W.footY(x, z, y === null ? L.groundHeight(x, z) : y); if (y !== null) up = Math.max(up, Math.abs(h - y)); y = h; if (i > 0 && i < n && T.canalBedAt(-x - T.E0, z - T.N0) > -1e8 && h < T.canalBedAt(-x - T.E0, z - T.N0) + 0.6) air++; } if (up > 0.42) out.bad.push(`a step of ${up.toFixed(2)} m on ${l.name || 'a bridge'} at ${Math.round(-(T.E0 + a))},${Math.round(T.N0 + b)}, ${len.toFixed(0)} m long`); if (air) out.bad.push(`through the deck of ${l.name || 'a bridge'} at ${Math.round(-(T.E0 + a))},${Math.round(T.N0 + b)}`); }
      for (const g of N.gates) for (const k of [-1, 1]) { const x = g.x + Math.cos(g.yaw) * k * 2.1, z = g.z - Math.sin(g.yaw) * k * 2.1; if (road(x, z)) out.bad.push(`an arch on the road: ${g.name}`); } return out;
    }
    if (it.here) {
      out.poi = T.poi.filter((q) => q[0] > 5).length; out.places = [...(T.entrances || [])].map((q) => [q.kind || q.place?.kind, q.name || q.place?.name, q.x && Math.round(q.x), q.z && Math.round(q.z)]); out.boards = (T.sta?.boards || []).map((q) => [q.name, Math.round(q.x), Math.round(q.z), +(q.y - T.heightAt(-q.x - T.E0, q.z - T.N0)).toFixed(1)]); out.sells = (T.sells?.length || 0) / 3; out.sold = T._sold?.size || 0;
      out.named = T.poi.filter((q) => q[0] > 5 && q[0] !== 15 && hyp(-(T.E0 + q[1] / 10) - it.x, T.N0 + q[2] / 10 - it.z) < 1600).map((q) => [q[0], typeof q[3] === 'number' ? T.names[q[3]] : q[3], Math.round(-(T.E0 + q[1] / 10)), Math.round(T.N0 + q[2] / 10)]); return out;
    }
    const S = (T.sta?.all || []).filter((q) => !q.autos && !!q.pump === (K === 15) && hyp(q.x - it.x, q.z - it.z) < 90)[0]; if (!S) { out.none = true; out.boards = (T.sta?.boards || []).filter((q) => hyp(q.x - it.x, q.z - it.z) < 140).map((q) => q.name); return out; }
    for (const c of T.colliders) if (c.kind === 'building' && hyp(c.cx - S.x, c.cz - S.z) < hyp(S.W, S.D) / 2 + 0.5) { const dx = c.cx - S.x, dz = c.cz - S.z, a = Math.abs(dx * S.fz - dz * S.fx), d = Math.abs(dx * S.fx + dz * S.fz); if (a < S.W / 2 && d < S.D / 2 && road(c.cx, c.cz)) out.bad.push(`solid on the road ${c.cx.toFixed(1)},${c.cz.toFixed(1)}`); }
    out.name = S.name; out.bays = S.bays.length; out.slope = +(S.y - Math.min(...[-1, 1].flatMap((a) => [-1, 1].map((d) => { const [x, z] = S.w(a * S.W / 2, d * S.D / 2); return T.heightAt(-x - T.E0, z - T.N0); })))).toFixed(2);
    if (!S.pump) {
      out.spots = S.spots.length; if (!S.spots.length) out.bad.push('nobody can wait there'); for (const [a, d] of S.spots) { const [x, z] = S.w(a, d), fl = T.sta.floorAt(x, z); /* (a large stand on a slope: each platform at its own height) */ if (S.site ? !(fl > -1e8) || Math.abs(W.footY(x, z, fl + 0.3) - fl) > 0.05 : Math.abs(W.footY(x, z, S.y + 0.3) - S.y - 0.13) > 0.05) out.bad.push(`no floor where they wait: ${(W.footY(x, z, S.y + 0.3) - S.y - 0.13).toFixed(2)} m off, the earth ${(T.heightAt(-x - T.E0, z - T.N0) - S.y).toFixed(2)}`); }
      // (from the yard on to the walk, along each side: the most one has to step up at once, by the easiest way)
      let best = 9; for (const d of [-1, 1]) for (let a = -S.W / 2 + 1; a < S.W / 2; a += 0.5) { let y = null, up = 0; for (let q = 4.5; q > -1; q -= 0.1) { const [x, z] = S.w(a, d * (S.D / 2 + q)), h = W.footY(x, z, y === null ? L.groundHeight(x, z) : y); if (y !== null) up = Math.max(up, h - y); y = h; } if (Math.abs(y - S.y - 0.13) > 0.06) continue; best = Math.min(best, up); } out.step = +best.toFixed(2); if (best > 0.36) out.bad.push(`no way up: ${best.toFixed(2)} m`);
      out.shops = [...T.colliders].filter((c) => c.bld?.shops && hyp(c.cx - S.x, c.cz - S.z) < 6).reduce((n, c) => n + c.bld.shops.length, 0);
    }
    return out;
  }, { it, K, lanes: !!args.lanes });
  if (r.bad?.length || !r.ready) bad++; console.log(it.here ? JSON.stringify(r, null, 0) : `${r.bad?.length ? 'BAD ' : r.none ? 'none' : 'ok  '} ${Math.round(it.x)},${Math.round(it.z)} ${it.name.slice(0, 40)} ${JSON.stringify(r)}`);
}
console.log(`${list.length} looked at, ${bad} bad; errors ${errors.length} ${errors.slice(0, 3).join(' | ')}`); await b.close(); process.exit(bad || errors.length ? 1 : 0);
