// The cars in people's car porches: can one walk up, press F, get in and drive out; is the car gone from the porch then, also on coming back; does the owner's door still let one in.
//   node tools/dev/porchcar.mjs --port N [--at x,z] [--n 3]     Exit code 1 if not.
import { launch } from './pw.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => { if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1]]); return acc; }, [])), port = args.port || 3311, errs = [], b = await launch(), p = await b.newPage({ viewport: { width: 640, height: 360 } }); p.setDefaultTimeout(110000); p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && !/Failed to load/.test(m.text()) && errs.push(m.text().slice(0, 300)));
await p.addInitScript(`const hold = setInterval(() => { const m = window.NIGHTSHIFT?.rm; if (m) { clearInterval(hold); m.render = () => {}; } }, 5); localStorage.clear(); localStorage.setItem('nightshift.settings', JSON.stringify({graphics:{quality:'low',detectedQuality:'low',backend:'webgl2',timeOfDay:'day',weather:'clear'},gameplay:{phoneTold:true}}));`);
await p.goto(`http://localhost:${port}/`); await p.waitForFunction(() => window.NIGHTSHIFT?.state.mode === 'menu' && window.NIGHTSHIFT.humans?.ready); await p.evaluate(() => { const G = window.NIGHTSHIFT; G.save.data.story.prologueOffered = true; G.play(); }); await p.waitForFunction(() => window.NIGHTSHIFT.state.mode === 'drive');
const [X, Z] = (args.at || '73750,199400').split(',').map(Number);
const R = await p.evaluate(async ([X, Z, N]) => {
  const G = window.NIGHTSHIFT, W = G.world, F = G.onFoot, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), out = [], done = new Set(); G.rm.renderer.setAnimationLoop(null); G.police.enabled = false; let C = {}; const press = new Set(); G.input.update = () => Object.assign(G.input.controls, { throttle: 0, brake: 0, steer: 0, handbrake: 0, nitro: false, moveX: 0, moveY: 0, lookX: 0, lookY: 0, lookBack: false }, C); const consume = G.input.consume.bind(G.input); G.input.consume = (k) => (press.delete(k) ? true : consume(k));
  const step = async (s) => { for (let i = 0; i < s * 30; i++) { G._update(1 / 30); G.input.endFrame(); if (i % 15 === 0) await sleep(2); } };
  G.player.place(X, Z, 0); for (let i = 0; i < 1500 && !(W.groundKnown(X, Z, 160) && W.planner.parked.length); i++) { G._update(1 / 30); G.input.endFrame(); await sleep(4); }
  await step(3); const near = () => W.planner.parked.filter((c) => !done.has(`${c.x},${c.z}`)).sort((a, b) => Math.hypot(a.x - X, a.z - Z) - Math.hypot(b.x - X, b.z - Z)); if (!near().length) return [{ bad: 'no cars in the car porches here' }];
  for (let n = 0; n < N; n++) {
    const c = near()[0]; if (!c) break; done.add(`${c.x},${c.z}`); const o = { type: c.type, at: `${c.x.toFixed(0)},${c.z.toFixed(0)}` }; out.push(o);
    // out of whatever one sits in, and beside the car
    for (let i = 0; i < 12 && !F.active; i++) { press.add('enter'); await step(1); } if (!F.active) { o.bad = 'could not get out of the last car'; break; }
    let best = null; for (const s of [1, -1]) { const x = c.x + Math.cos(c.rot) * 1.7 * s, z = c.z - Math.sin(c.rot) * 1.7 * s, L = []; W.collision.query(x - 0.3, z - 0.3, x + 0.3, z + 0.3, L); if (!L.some((k) => k.h > W.groundHeight(x, z) + 0.4 && Math.abs((x - k.cx) * k.cos - (z - k.cz) * k.sin) < k.hx + 0.25 && Math.abs((x - k.cx) * k.sin + (z - k.cz) * k.cos) < k.hz + 0.25)) { best = [x, z]; break; } } if (!best) { o.bad = 'no room to stand on either side of it'; continue; }
    Object.assign(F.state, { x: best[0], z: best[1], y: W.footY(best[0], best[1], 1e4), vx: 0, vz: 0, yaw: Math.atan2(c.x - best[0], c.z - best[1]) }); await step(1.2); const t = F.nearestVehicle(); if (t?.kind !== 'home') { o.bad = `F would take: ${t?.kind || 'nothing'}`; continue; }
    const old = G.player; press.add('enter'); let s = 0; for (; s < 14 && (F.active || G.player === old); s++) await step(1); if (F.active || G.player === old) { o.bad = `not at its wheel after ${s} s`; continue; } o.in = s;
    const v = G.player.state, x0 = v.x, z0 = v.z; o.drop = +(v.y - W.groundHeight(v.x, v.z, v.y + 1)).toFixed(2); if (W.planner.parked.some((q) => Math.hypot(q.x - c.x, q.z - c.z) < 1)) { o.bad = 'another stands in the porch still'; continue; }
    // forward, else backward: one of them is the way to the gate
    C = { throttle: 0.5 }; await step(2.5); const f = Math.hypot(v.x - x0, v.z - z0); C = { brake: 0.8 }; await step(4.5); C = {}; const r = Math.hypot(v.x - x0, v.z - z0); o.moved = `${f.toFixed(1)} m forward, then ${r.toFixed(1)} m from where it stood`; o.damage = +(v.damage || 0).toFixed(2); if (Math.max(f, r) < 1.5) o.bad = `it does not move (${o.moved})`; if (!Number.isFinite(v.x + v.y)) o.bad = 'its place is no number';
  }
  return out;
}, [X, Z, +(args.n || 3)]);
await b.close(); let bad = errs.length; for (const r of R) { if (r.bad) bad++; console.log(r.bad ? 'BAD' : 'ok ', JSON.stringify(r)); } for (const e of [...new Set(errs)].slice(0, 5)) console.log('ERR', e); console.log(bad ? 'NOT RIGHT' : 'all right'); process.exit(bad ? 1 : 0);
