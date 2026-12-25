// A mission's car and the traffic meeting at a car parked at the kerb: staged on a two-way street, a car parked in the
// mission's car's lane and a bus (or a car) coming the other way, let go from 25 or 38 m off once the mission's car is
// some way out round it, the parked car further in or out (0.6 m: further in than the game parks one).
// --queue 1: with a car close behind the one coming, so that it can't back off. --others 1: with
// rivals and patrol cars about. How long the two take to get by, and whether either stands
// for good, or they touch. Exits 1 if one takes over 35 s (45 with --queue). Rendering off.
// --boxed 1: instead, a car driven with care (as a patrol or a cruising rival is) standing between two parked ones, 25 to
// 90 cm from the one in front and 40 or 120 cm from the one behind: out of it in 35 s, or exits 1.
//   node tools/dev/standoff.mjs --port N [--at x,z] [--queue 1] [--others 1] [--boxed 1] [--trace 1]
import { launch } from './pw.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => { if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1]]); return acc; }, []));
const [X, Z] = (args.at || '92550,211700').split(',').map(Number);
const b = await launch(), p = await b.newPage({ viewport: { width: 320, height: 180 } }), errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.addInitScript(`localStorage.clear(); localStorage.setItem('nightshift.settings', JSON.stringify({graphics:{quality:'low',detectedQuality:'low',backend:'webgl2',autoQuality:false,timeOfDay:'day',weather:'clear'}}))`);
await p.goto(`http://localhost:${args.port || 3000}/`);
await p.waitForFunction(() => window.NIGHTSHIFT?.state.mode === 'menu', null, { timeout: 300000 });
p.evaluate(async () => { const G = window.NIGHTSHIFT; G.save.data.story.prologueOffered = true; await G.play(); }).catch(() => {});
await p.waitForFunction(() => window.NIGHTSHIFT?.state.mode === 'drive', null, { timeout: 180000 });
const out = await p.evaluate(async ([X, Z, trace, queue, others, boxed]) => {
  const G = window.NIGHTSHIFT, W = G.world, T = G.traffic, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  G.rm.renderer.setAnimationLoop(null); G.settings.gameplay.voices = false; /* (faster than anybody can speak: the words only, at the game's own pace) */ G.rm.render = () => {};
  const { AIDriver } = await import('/src/vehicles/AIDriver.js');
  let ctl = { throttle: 0, brake: 0, steer: 0, handbrake: 1 };
  G.input.update = () => Object.assign(G.input.controls, ctl, { lookX: 0, lookY: 0, lookBack: false });
  const step = (n = 1) => { for (let i = 0; i < n; i++) { G._update(1 / 30); G.input.endFrame(); if (G.state.mode !== 'drive') G.resume?.(); } };
  G.player.place(X + 60, Z + 30, 0); W.prioritize?.([{ x: X, z: Z }]);
  for (let i = 0; i < 2500; i++) { if (W.groundKnown?.(X, Z, 0) && (T.graph.nearest(X, Z)?.dist ?? 1e9) < 20) break; step(2); if (i % 5 === 0) await sleep(5); }
  // the two lanes of the street
  const n = T.graph.nearest(X, Z, (l) => l.kind === 'lane' && !l.ring), A = n.lane || n.path || n.l;
  const B = T.graph.lanesNear(X, Z, 0, 60).find((l) => l.kind === 'lane' && l !== A && l.edge === A.edge && l.pts[0][0] !== A.pts[0][0]);
  if (!A || !B) return { err: 'no two-way street there', keys: Object.keys(n || {}) };
  for (let i = 0; i < 600 && !T.cars.length; i++) { step(1); if (i % 10 === 0) await sleep(5); }
  const Car = T.cars[0]?.constructor; if (!Car) return { err: 'no traffic to copy' };
  T.spawnNear = () => {}; T._spawnParked = () => {}; if (G.incidents) G.incidents.update = () => {};   // (no accident staged between the two coming, nor a rival or a patrol car coming through)
  if (others === '0') for (const k of ['rivals', 'police']) { G[k].update = () => {}; G[k].vehicles = () => []; }
  G.save.data.story.done ||= {};
  const tmp = {}, at = (L, s) => { L.sample(s, tmp); return { x: tmp.x, z: tmp.z, yaw: Math.atan2(tmp.dx, tmp.dz) }; };
  const put = (type, L, s, lat, state) => { const c = new Car(T.nextId++, type, 0x888888); c.path = L; c.s = s; c.lat = lat; c.state = state; if (state === 'parked') c.parked = true; c.v = state === 'drive' ? 7 : 0; T._place(c); L.cars.push(c); T.cars.push(c); return c; };
  let by = '-'; const col = T._collide.bind(T); T._collide = (v, c) => { const was = c.state, h = col(v, c); if (h && c.state !== was) by = v === G.player ? 'the player' : v === van ? 'the van' : G.rivals.vehicles().includes(v) ? 'a rival' : G.police.vehicles().includes(v) ? 'the police' : 'another player'; return h; };
  const vs0 = G.story.vehicles.bind(G.story); let van = null; G.story.vehicles = () => van ? [...vs0(), van] : vs0();
  const res = [], L = A.length, sP = L * 0.55;
  if (boxed) for (const front of [0.25, 0.5, 0.9]) for (const latP of [-0.6, -1.05]) for (const behind of [0.4, 1.2]) {
    for (const c of [...T.cars]) T.remove(c);
    const pk = put('thar', A, sP, latP, 'parked'), P = at(A, sP - 20);
    van ||= G.story._spawnVehicle('omni', P, '#cccccc') || G.story._spawnVehicle('ertiga', P, '#cccccc');
    const vl = van.p?.length || 3.4, sv = sP - pk.spec.l / 2 - front - vl / 2, Q = at(A, sv), q0 = at(A, 2);
    van.place(Q.x, Q.z, Q.yaw); van.state.vx = van.state.vz = 0; put('dzire', A, sv - vl / 2 - behind - 2, 0, 'parked');
    if (!van.params0) { van.params0 = van.physics.p.enginePower; van.physics.setParams({ enginePower: van.params0 * 1.7 }); /* (as Story's: see _driveStep) */ } const ai = new AIDriver(van, { skill: 0.82, maxSpeed: 14 }); ai.setRoute(A.pts.map((q) => [q[0], q[1]])); G.player.place(q0.x + 60, q0.z + 60, 0);
    let t = 0, by = 0; while (t < 50 && !by) { ai.update(1 / 30, T.cars); van.update(1 / 30); step(1); t += 1 / 30; const s = van.state, a = at(A, sP); if ((s.x - a.x) * Math.sin(a.yaw) + (s.z - a.z) * Math.cos(a.yaw) > 5) by = t; if (Math.round(t * 30) % 150 === 0) await sleep(0); }
    res.push({ boxed: `${front} m behind the one in front (${latP}), ${behind} m before the one behind`, van: by ? +by.toFixed(0) : null });
  }
  if (boxed) return { res, len: L, hw: A.edge.hw };
  // (the player's car out of it, off the road)
  for (const other of ['pvtbus', 'ertiga']) for (const latP of [-0.6, -1.05, -1.4]) for (const D of [25, 38]) for (const K of [13, 9, 6]) {
    for (const c of [...T.cars]) T.remove(c);
    const pk = put('thar', A, sP, latP, 'parked'), P = at(A, sP - 30);
    van ||= G.story._spawnVehicle('omni', P, '#cccccc') || G.story._spawnVehicle('ertiga', P, '#cccccc'); van.place(P.x, P.z, P.yaw);
    if (!van.params0) { van.params0 = van.physics.p.enginePower; van.physics.setParams({ enginePower: van.params0 * 1.7 }); /* (as Story's: see _driveStep) */ } const ai = new AIDriver(van, { skill: 0.82, maxSpeed: 14 }); ai.setRoute(A.pts.map((q) => [q[0], q[1]])); ai.runOn = true;
    A.sample(sP, tmp); const px = tmp.x, pz = tmp.z;
    let sB = 0, bd = 1e9; for (let s = 0; s < B.length; s += 1) { const q = at(B, s), d = Math.hypot(q.x - px, q.z - pz); if (d < bd) { bd = d; sB = s; } }
    const o = put(other, B, Math.max(7, sB - D), 0, 'drive'); let go = false;
    const q2 = queue ? put('dzire', B, Math.max(2, o.s - o.spec.l / 2 - 5), 0, 'drive') : null, s2 = q2?.s;
    const q0 = at(A, 2), s0 = o.s, gx = Math.sin(q0.yaw), gz = Math.cos(q0.yaw);
    G.player.place(q0.x - gx * 45, q0.z - gz * 45, q0.yaw); G.player.state.vx = G.player.state.vz = 0;
    ai.passWait = 0; let t = 0, tv = 0, to = 0, stand = 0, touch = 0, what = ''; const log = [];
    while (t < 70 && !(tv && to)) {
      if (!go) { o.v = 0; o.s = s0; o.dwell = 0.2; if (q2) { q2.v = 0; q2.s = s2; q2.dwell = 0.2; } }
      ai.update(1 / 30, T.cars); van.update(1 / 30); step(1); t += 1 / 30;
      const s = van.state, a = at(A, sP), al = (s.x - a.x) * Math.sin(a.yaw) + (s.z - a.z) * Math.cos(a.yaw);
      if (!go && al > -K) { go = true; o.dwell = 0; o.v = 8; if (q2) { q2.dwell = 0; q2.v = 8; } }
      if (!tv && al > 6) tv = t;
      if (!to && (o.path !== B || o.s > sB + 9 || !T.cars.includes(o))) to = t;
      if (Math.hypot(s.vx, s.vz) < 0.3 && t > 2) stand += 1 / 30;
      if (!touch && (pk.state !== 'parked' || (!to && o.state !== 'drive') || (q2 && !to && q2.state !== 'drive'))) { touch = t; what = pk.state !== 'parked' ? 'the parked car ' + pk.state : (!to && o.state !== 'drive' ? `the ${other} ${o.state}` : `the car behind it ${q2.state}`) + ' by ' + by; }
      if (trace && Math.round(t * 30) % 60 === 0) log.push(`${t.toFixed(0)}s van ${al.toFixed(1)}, ${(-(s.x - a.x) * Math.cos(a.yaw) + (s.z - a.z) * Math.sin(a.yaw)).toFixed(1)} right, ${(Math.hypot(s.vx, s.vz)).toFixed(1)}m/s ${ai.passO ? 'out ' : ''}${ai.backT > 0 ? 'back ' : ''}${ai.passWait ? 'wait ' + ai.passWait.toFixed(0) : ''} | ${other} ${(sB - o.s).toFixed(1)} to go ${o.v.toFixed(1)}m/s why ${o.why || '-'} lat ${o.lat.toFixed(1)}${o.backT > 0 ? ' back' : ''}`);
      if (Math.round(t * 30) % 150 === 0) await sleep(0);
    }
    res.push({ other, latP, D, K, van: tv ? +tv.toFixed(0) : null, them: to ? +to.toFixed(0) : null, stand: +stand.toFixed(0), touch: +touch.toFixed(0), what, log });
  }
  return { res, len: L, hw: A.edge.hw };
}, [X, Z, !!args.trace, !!args.queue, args.others || '0', !!args.boxed]);
await b.close();
if (out.err) { console.log(out); process.exit(2); }
console.log(`street ${out.len.toFixed(0)} m long, ${(out.hw * 2).toFixed(1)} m wide`);
let bad = 0;
if (args.boxed) { for (const r of out.res) { const slow = !r.van || r.van > 35; if (slow) bad++; console.log(`${slow ? 'BAD ' : 'ok  '} ${r.boxed}: out in ${r.van ?? '-'} s`); } console.log(`${out.res.length - bad} of ${out.res.length} out · errors ${errs.length}`, errs.slice(0, 3)); process.exit(bad || errs.length ? 1 : 0); }
for (const r of out.res) { const slow = !r.van || !r.them || Math.max(r.van, r.them) > (args.queue ? 45 : 35); if (slow || r.touch) bad++; console.log(`${slow || r.touch ? 'BAD ' : 'ok  '} ${r.other.padEnd(7)} parked ${r.latP} ${r.D} m off, let go at ${String(r.K).padStart(2)} m: van by in ${r.van ?? '-'} s, the other in ${r.them ?? '-'} s, van stood ${r.stand} s${r.touch ? `, TOUCHED at ${r.touch} s: ${r.what}` : ''}`); for (const l of r.log) console.log('     ' + l); }
console.log(`${out.res.length - bad} of ${out.res.length} fine · errors ${errs.length}`, errs.slice(0, 3)); process.exit(bad || errs.length ? 1 : 0);
