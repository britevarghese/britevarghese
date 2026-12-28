// Does the satnav keep its word? From many places on the roads round a point to many others: the way is worked out, followed
// as drawn, and worked out afresh every 25 m, facing along it. Counted: how often the new one leads back the way one came
// (a change of mind), how long the ways are beside the straight line, and what working one out costs. No pictures.
//   node tools/dev/satnav.mjs --port N [--at x,z] [--n 60] [--radius 1200] [--from x,z --yaw r --to x,z]: one way, told in full
import { launch } from './pw.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => { if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1]]); return acc; }, []));
const num = (s) => s && s.split(',').map(Number), at = num(args.at || args.from || '98900,208700');
const b = await launch(), p = await b.newPage({ viewport: { width: 320, height: 180 } }), errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.addInitScript(`localStorage.clear(); localStorage.setItem('nightshift.settings', JSON.stringify({graphics:{quality:'low',detectedQuality:'low',backend:'webgl2',autoQuality:false,timeOfDay:'day',weather:'clear'}}))`);
await p.goto(`http://localhost:${args.port || 3000}/`);
await p.waitForFunction(() => window.NIGHTSHIFT?.state.mode === 'menu', null, { timeout: 300000 });
p.evaluate(async () => { const G = window.NIGHTSHIFT; G.save.data.story.prologueOffered = true; await G.play(); }).catch(() => {});
await p.waitForFunction(() => window.NIGHTSHIFT?.state.mode === 'drive', null, { timeout: 180000 });
const out = await p.evaluate(async ([at, n, R, from, yaw, to]) => {
  const G = window.NIGHTSHIFT, W = G.world, T = G.traffic, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  G.rm.renderer.setAnimationLoop(null); G.rm.render = () => {}; G.input.update = () => {};
  const step = () => { G._update(1 / 30); G.input.endFrame(); if (G.state.mode !== 'drive') G.resume?.(); };
  const load = async (x, z) => { for (let i = 0; i < 2500; i++) { if (W.groundKnown?.(x, z, 0) && (T.graph.nearest(x, z)?.dist ?? 1e9) < 60) break; step(); if (i % 5 === 0) await sleep(5); } };
  G.player.place(at[0], at[1], 0); await load(...at); { const t0 = performance.now(), all = () => [-1, 0, 1].every((a) => [-1, 0, 1].every((b) => { const t = W.tileAt?.(at[0] + a * R, at[1] + b * R); return t ? t.ready : W.tileSet && !W.tileSet.has(W.key?.(Math.floor(-(at[0] + a * R) / 2000), Math.floor((at[1] + b * R) / 2000))); })); while (!all() && performance.now() - t0 < 120000) { for (let i = 0; i < 4; i++) step(); await sleep(6); } if (!all()) console.error('not all of the map round there came in'); } for (let i = 0; i < 400; i++) { step(); if (i % 10 === 0) await sleep(5); }
  const s = G.player.state, tmp = {}, len = (Q) => { let d = 0; for (let i = 1; i < Q.length; i++) d += Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1]); return d; };
  const upto = (Q, d) => { for (let i = 1; i < Q.length; i++) { const e = Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1]); if (e >= d) { const k = d / e; return [Q[i - 1][0] + (Q[i][0] - Q[i - 1][0]) * k, Q[i - 1][1] + (Q[i][1] - Q[i - 1][1]) * k]; } d -= e; } return Q[Q.length - 1]; };
  const put = (x, z, y) => { s.x = x; s.z = z; s.yaw = y; s.y = W.layout.groundHeight(x, z, 999); };
  const cost = []; const plan = (x, z) => { const t = performance.now(); G.gps = null; G.setGPS(x, z); cost.push(performance.now() - t); const Q = G.gps?.route || []; house(Q); return Q; };
  const lanes = T.graph.lanesNear(at[0], at[1], 0, R).filter((l) => l.kind === 'lane' && l.length > 20); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // does the line run through a house? (the first 160 m of each, every 2 m; not the last few to a goal that's off the road)
  const seen = new Map(), house = (Q) => { let d = 0; for (let i = 1; i < Q.length && d < 160; i++) { const [ax, az] = Q[i - 1], e = Math.hypot(Q[i][0] - ax, Q[i][1] - az), ux = (Q[i][0] - ax) / (e || 1), uz = (Q[i][1] - az) / (e || 1); if (i === Q.length - 1) break; for (let k = 0; k < e; k += 2) { const x = ax + ux * k, z = az + uz * k; if (d + k < 6) continue; if (W.collision.query(x - 1, z - 1, x + 1, z + 1, []).some((c) => c.kind === 'building' && Math.abs((x - c.cx) * c.cos - (z - c.cz) * c.sin) < c.hx - 0.3 && Math.abs((x - c.cx) * c.sin + (z - c.cz) * c.cos) < c.hz - 0.3)) { seen.set(`${Math.round(x / 12) * 12},${Math.round(z / 12) * 12}`, [Math.round(s.x), Math.round(s.z), +s.yaw.toFixed(2)]); return; } } d += e; } };
  const res = [], one = (x, z, y, X, Z) => {
    put(x, z, y); let Q = plan(X, Z); const L0 = len(Q), air = Math.hypot(X - x, Z - z); let flips = 0, gone = 0; const told = [];
    for (let k = 0; k < 400; k++) {
      if (len(Q) < 40) break; const q = upto(Q, 25), q0 = upto(Q, 22), ahead = upto(Q, 50), dir = Math.atan2(q[0] - q0[0], q[1] - q0[1]); gone += 25;
      put(q[0], q[1], dir); const N = plan(X, Z), a = upto(N, 25), dot = ((a[0] - q[0]) * (ahead[0] - q[0]) + (a[1] - q[1]) * (ahead[1] - q[1])) / ((Math.hypot(a[0] - q[0], a[1] - q[1]) * Math.hypot(ahead[0] - q[0], ahead[1] - q[1])) || 1);
      if (dot < -0.5) { flips++; told.push({ at: [Math.round(q[0]), Math.round(q[1])], gone, was: Math.round(len(Q) - 25), now: Math.round(len(N)) }); } Q = N; if (gone > L0 * 3 + 500) break;
    }
    return { from: [Math.round(x), Math.round(z)], to: [Math.round(X), Math.round(Z)], L0: Math.round(L0), air: Math.round(air), gone, flips, told: told.slice(0, 4) };
  };
  if (from) { put(from[0], from[1], yaw); const Q = plan(to[0], to[1]); return { route: Q.map((q) => q.map(Math.round)), len: Math.round(len(Q)), next: G.nextTurn(), one: one(from[0], from[1], yaw, to[0], to[1]) }; }
  for (let i = 0; i < n; i++) { const A = lanes[Math.floor(rnd() * lanes.length)], B = lanes[Math.floor(rnd() * lanes.length)]; if (A === B) continue; A.sample(A.length * 0.5, tmp); const a = [tmp.x, tmp.z, Math.atan2(tmp.dx, tmp.dz)]; B.sample(B.length * 0.5, tmp); res.push(one(a[0], a[1], a[2], tmp.x, tmp.z)); if (i % 4 === 0) await sleep(2); }
  cost.sort((a, b) => a - b); return { res, cost: [cost[cost.length >> 1], cost[Math.floor(cost.length * 0.95)]], lanes: T.graph.lanes.length, houses: [...seen.entries()] };
}, [at, Number(args.n || 60), Number(args.radius || 1200), num(args.from), Number(args.yaw || 0), num(args.to)]);
if (out.route) console.log(JSON.stringify(out)); else {
  const L = out.res, f = L.filter((r) => r.flips), k = L.map((r) => r.L0 / Math.max(50, r.air)).sort((a, c) => a - c);
  console.log(`${L.length} ways, ${out.lanes} lanes loaded: ${f.length} with a change of mind (${f.reduce((a, r) => a + r.flips, 0)} in all); length beside the straight line ${k[k.length >> 1].toFixed(2)}, worst ${k[k.length - 1].toFixed(2)}; working one out ${out.cost[0].toFixed(1)} ms, 95 % under ${out.cost[1].toFixed(1)} ms`);
  console.log(out.houses.length ? `WRONG: the line runs through a house at ${out.houses.length} places: ${out.houses.slice(0, 8).map(([k, v]) => `${k} (from ${v})`).join(' ; ')}` : 'through no house');
  for (const r of f.slice(0, 12)) console.log(JSON.stringify(r)); for (const r of L.filter((r) => r.L0 > 5 * r.air && r.L0 > 800).slice(0, 5)) console.log('LONG', JSON.stringify(r));
}
if (errs.length) console.log('errors', [...new Set(errs)].slice(0, 3)); await b.close(); process.exit(0);
