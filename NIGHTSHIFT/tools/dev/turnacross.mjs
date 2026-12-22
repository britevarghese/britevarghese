// Traffic turning across your way: at up to 12 junctions round a place, a car (or an auto) coming the other way is about
// to turn across the player's lane, the player going straight on at 45 km/h (its speed held: it doesn't brake), the two
// timed to meet there, or half a second to a second and a half either side of it. Whether they touch, and how long after
// the player's by the other has made its turn. Exits 1 if they touch, or one still waits 15 s after. --rule 0: with the
// giving way off, for comparison. Rendering off.
//   node tools/dev/turnacross.mjs --port N [--at x,z] [--radius 700] [--rule 0] [--trace 1]
import { launch } from './pw.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => { if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1]]); return acc; }, []));
const [X, Z] = (args.at || '98200,211600').split(',').map(Number);
const b = await launch(), p = await b.newPage({ viewport: { width: 320, height: 180 } }), errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.addInitScript(`localStorage.clear(); localStorage.setItem('nightshift.settings', JSON.stringify({graphics:{quality:'low',detectedQuality:'low',backend:'webgl2',autoQuality:false,timeOfDay:'day',weather:'clear'}}))`);
await p.goto(`http://localhost:${args.port || 3000}/`);
await p.waitForFunction(() => window.NIGHTSHIFT?.state.mode === 'menu', null, { timeout: 300000 });
p.evaluate(async () => { const G = window.NIGHTSHIFT; G.save.data.story.prologueOffered = true; await G.play(); }).catch(() => {});
await p.waitForFunction(() => window.NIGHTSHIFT?.state.mode === 'drive', null, { timeout: 180000 });
const out = await p.evaluate(async ([X, Z, R, rule, trace]) => {
  const G = window.NIGHTSHIFT, W = G.world, T = G.traffic, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  G.rm.renderer.setAnimationLoop(null); G.rm.render = () => {};
  G.input.update = () => Object.assign(G.input.controls, { throttle: 0, brake: 0, steer: 0, handbrake: 0, lookX: 0, lookY: 0, lookBack: false });
  const step = (n = 1) => { for (let i = 0; i < n; i++) { G._update(1 / 30); G.input.endFrame(); if (G.state.mode !== 'drive') G.resume?.(); } };
  const load = async (x, z) => { W.prioritize?.([{ x, z }]); for (let i = 0; i < 2500; i++) { if (W.groundKnown?.(x, z, 0) && (T.graph.nearest(x, z)?.dist ?? 1e9) < 60) break; step(2); if (i % 5 === 0) await sleep(5); } };
  G.player.place(X, Z, 0); await load(X, Z);
  for (let i = 0; i < 600 && !T.cars.length; i++) { step(1); if (i % 10 === 0) await sleep(5); }
  const Car = T.cars[0]?.constructor; if (!Car) return { err: 'no traffic to copy' };
  T.spawnNear = () => {}; T._spawnParked = () => {}; T._trip = () => {}; W.signalState = () => 'green'; if (G.incidents) G.incidents.update = () => {};
  for (const k of ['rivals', 'police']) { G[k].update = () => {}; G[k].vehicles = () => []; }
  if (!rule) T._turnsAcross = () => false;
  const tmp = {}, V = 12.5, end = (L) => { L.sample(L.length, tmp); return [tmp.dx, tmp.dz]; };
  // (junctions where one turning from the lane opposite comes within 1.5 m of the way straight on)
  const sites = [], seen = new Set();
  const lanes = T.graph.lanesNear(X, Z, 0, R);
  for (const A of lanes) {
    if (A.kind !== 'lane' || A.length < 40 || A.ring) continue;
    const go = A.next.find((c) => c.kind === 'connector' && c.turn === 'straight' && c.next[0]?.length > 25); if (!go || seen.has(go.node)) continue;
    const a = end(A);
    for (const O of lanes) {
      if (!O.next?.some((c) => c.node === go.node)) continue;
      const o = end(O); if (O === A || O.length < 30 || O.edge === A.edge || a[0] * o[0] + a[1] * o[1] > -0.8) continue;
      const turn = O.next.find((c) => c.kind === 'connector' && c.turn !== 'straight' && c.turn !== 'uturn' && T._conflicts(c, go, 1.5) && c.to !== go.to); if (!turn) continue;
      let e = 0, bd = 1e9, s = 0; for (let k = 0; k <= turn.length; k += 0.5) { turn.sample(k, tmp); const x = tmp.x, z = tmp.z; for (let q = 0; q <= go.length; q += 0.5) { go.sample(q, tmp); const d = Math.hypot(tmp.x - x, tmp.z - z); if (d < bd) { bd = d; e = k; s = q; } } }
      seen.add(go.node); sites.push({ A, go, O, turn, e, s }); break;
    }
    if (sites.length >= 12) break;
  }
  const res = [];
  for (const S of sites) for (const type of ['dzire', 'auto']) for (const off of [-1.5, -0.5, 0, 0.5, 1.5]) {
    for (const c of [...T.cars]) T.remove(c);
    const D = Math.min(S.O.length - 3, 30), c = new Car(T.nextId++, type, 0x888888); c.path = S.O; c.s = S.O.length - D; c.lat = 0; c.state = 'drive'; c.v = 8; c.next = S.turn; T._place(c); S.O.cars.push(c); T.cars.push(c);
    // (it takes about this long to where the two ways meet, slowing to 6 m/s for the turn)
    const tm = D / 7.5 + S.e / 6 + off, L = [S.A, S.go, S.go.next[0]]; let u = S.A.length + S.s - V * tm, touch = null, by = 0, done = 0, gave = 0, t = 0; const log = [];
    const q = G.player.state, put = () => { let k = 0, s = u; while (k < 2 && s > L[k].length) { s -= L[k].length; k++; } L[k].sample(Math.max(0, Math.min(L[k].length, s)), tmp); let x = tmp.x, z = tmp.z; if (s < 0) { x += tmp.dx * s; z += tmp.dz * s; } return [x, z, Math.atan2(tmp.dx, tmp.dz)]; };
    let P = put(); G.player.place(...P);
    const lim = L[0].length + L[1].length + L[2].length;
    while (t < 40 && !touch && !(done && by)) {
      P = put(); if (u < lim - 3) { q.x = P[0]; q.z = P[1]; q.yaw = P[2]; q.vx = Math.sin(P[2]) * V; q.vz = Math.cos(P[2]) * V; q.yawRate = 0; } else q.vx = q.vz = 0;   // (stood at the end of the next street: far off, the game takes the other car away)
      if (u < lim - 3) u += V / 30; if (c.path === S.O) c.next = S.turn;
      step(1); t += 1 / 30; if (c.why === 'giveway') gave += 1 / 30;
      if (c.state !== 'drive') touch = `${c.state} at ${t.toFixed(1)} s, ${(c.v * 3.6).toFixed(0)} km/h`;
      if (!by && u > S.A.length + S.s + 6) by = t; if (!done && c.path !== S.O && (c.path !== S.turn || c.s > S.turn.length - 1)) done = t;
      if (trace && Math.round(t * 30) % 10 === 0) log.push(`${t.toFixed(1)}s to the meeting: player ${(S.A.length + S.s - u).toFixed(1)} m, it ${((c.path === S.O ? S.O.length - c.s : -c.s) + S.e).toFixed(1)} m ${(c.v * 3.6).toFixed(0)} km/h ${c.why || ''}`);
    }
    res.push({ at: `${P[0].toFixed(0)},${P[1].toFixed(0)}`, type, off, touch, late: done ? Math.max(0, done - by) : null, gave, log }); await sleep(0);
  }
  return { res, sites: sites.length };
}, [X, Z, +(args.radius || 700), args.rule !== '0', !!args.trace]);
await b.close();
if (out.err || !out.res.length) { console.log(out.err || 'no such junction there'); process.exit(2); }
let bad = 0, hit = 0, late = 0; const waits = [];
for (const r of out.res) { const slow = r.late === null || r.late > 15; if (r.touch) hit++; else if (slow) late++; else waits.push(r.late); if (r.touch || slow) { bad++; console.log(`BAD ${r.type.padEnd(6)} ${r.off} s, near ${r.at}: ${r.touch ? 'TOUCHED, ' + r.touch : 'still waiting'} (gave way ${r.gave.toFixed(1)} s)`); if (args.trace) for (const l of r.log) console.log('      ' + l); } }
waits.sort((a, b) => a - b);
console.log(`${out.sites} junctions, ${out.res.length} meetings: ${hit} touched, ${late} left waiting, ${out.res.filter((r) => r.gave > 0).length} gave way; its turn made ${waits.length ? `${waits[waits.length >> 1].toFixed(1)} s after the player (longest ${waits[waits.length - 1].toFixed(1)})` : '-'} · errors ${errs.length}`, errs.slice(0, 3)); process.exit(bad || errs.length ? 1 : 0);
