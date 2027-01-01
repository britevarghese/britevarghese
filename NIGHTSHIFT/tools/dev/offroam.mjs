// A 4x4 driven all over open country: from many places in turn, in directions of its own (a seed: the same every time). Does anything move it all at once, leave
// it in the air or in the ground, hold it for good; what took it over; errors. Rendering off.
//   node tools/dev/offroam.mjs --port N [--car thar] [--at x,z;x,z;…] [--secs 12: at each start] [--starts 4: at each place] [--seed 1] [--wet 0..1]
import { launch } from './pw.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => { if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1]]); return acc; }, []));
const AT = '45084,209210;51008,218272;59600,212274;44898,205566'; const at = (args.at || AT).split(';').map((q) => q.split(',').map(Number));
const b = await launch(), p = await b.newPage({ viewport: { width: 320, height: 180 } }), errs = []; p.on('pageerror', (e) => errs.push('[pageerror] ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await p.addInitScript(`localStorage.clear(); localStorage.setItem('nightshift.settings', JSON.stringify({version:2,graphics:{quality:'low',detectedQuality:'low',backend:'webgl2',timeOfDay:'day',weather:'clear'},gameplay:{phoneTold:true,fullscreen:false}}));`);
await p.goto(`http://localhost:${args.port || 3000}/`); await p.waitForFunction(() => window.NIGHTSHIFT?.state.mode === 'menu', null, { timeout: 120000 });
p.evaluate(async () => { const G = window.NIGHTSHIFT; G.save.data.story.prologueOffered = true; await G.play(); }).catch(() => {}); await p.waitForFunction(() => window.NIGHTSHIFT?.state.mode === 'drive', null, { timeout: 120000 });
const r = await p.evaluate(async ([at, car, secs, starts, seed, wet]) => {
  const G = window.NIGHTSHIFT, W = G.world, sleep = (ms) => new Promise((q) => setTimeout(q, ms)), ctl = { throttle: 0, brake: 0, steer: 0, handbrake: 0, lookX: 0, lookY: 0 }, out = [], bad = []; let rnd = seed * 7919 + 13; const R = () => ((rnd = (rnd * 9301 + 49297) % 233280) / 233280);
  G.rm.renderer.setAnimationLoop(null); G.rm.render = () => {}; G.police.enabled = false; G.input.update = () => Object.assign(G.input.controls, ctl); G.traffic.setDensity?.(0);
  const run = async (n, each) => { for (let i = 0; i < n; i++) { G._update(1 / 60); G.input.endFrame(); if (each && each(i) === false) return i; if (i % 30 === 0) await sleep(0); } return n; };
  await G.cheats.give(car); let why = '';
  for (const [x0, z0] of at) {
    G.player.place(x0, z0, 0); W.prioritize?.([{ x: x0, z: z0 }]); for (let i = 0; i < 400 && !(W.groundKnown(x0, z0, 120) && G.wild.patch.ready); i++) { await run(3); await sleep(15); }
    for (let k = 0; k < starts; k++) {
      // (somewhere open near there)
      let x, z, n = 0; do { const a = R() * 6.28, d = 20 + R() * 160; x = x0 + Math.cos(a) * d; z = z0 + Math.sin(a) * d; const t = W.tileAt(x, z); if (t?.ready && W.wildAt(t, -x - t.E0, z - t.N0, x, z, W.collision.query(x - 9, z - 9, x + 9, z + 9, [])) > 0.9 && !W.collision.query(x - 4, z - 4, x + 4, z + 4, []).some((c) => c.kind !== 'none')) break; } while (++n < 200); if (n >= 200) { out.push([x0, z0, 'nowhere open']); continue; }
      G.player.place(x, z, R() * 6.28); const V = G.player.physics, s = G.player.state; if (!V._seen) { V._seen = 1; const pl = V.place.bind(V); V.place = (...a) => { why = 'placed by ' + (new Error().stack || '').split('\n').slice(2, 6).map((q) => q.trim().replace(/^at (\S+) .*\/(\S+?):(\d+):\d+\)?$/, '$1 $2:$3')).join(' < '); return pl(...a); }; } await run(120); why = '';
      let l = null, dist = 0, top = 0, still = 0, back = 0, st = 0, sT = 0, rig = 0, lost = 0, jolt = 0, air = 0, hull = 0, sunk = 0, tumbled = 0; const n0 = bad.length;
      const m = await run(secs * 60, (i) => {
        if (wet !== null) W.wet = wet; still = Math.abs(s.speed) < 0.4 ? still + 1 : 0; if (still > 60 && back <= 0) { back = 100; still = 0; } if (--sT <= 0) { sT = 40 + R() * 120; st = (R() - 0.5) * 1.3; } back--; ctl.throttle = back > 0 ? 0 : 0.8; ctl.brake = back > 0 ? 0.7 : 0; ctl.steer = back > 0 ? 0.8 : st;
        if (!Number.isFinite(s.x + s.y + s.z + s.yaw + s.speed)) { bad.push(`NaN at ${x.toFixed(0)},${z.toFixed(0)}`); return false; }
        if (l) { const dx = s.x - l.x, dz = s.z - l.z, dy = s.y - l.y, h = Math.hypot(dx, dz), a = Math.hypot(dx - l.dx, dz - l.dz), v = Math.abs(dy - l.dy); dist += h; if (!/_drown/.test(why)) jolt = Math.max(jolt, v, a); if (/_drown/.test(why)) { sunk++; l.x = NaN; } else if ((v > Math.max(0.15, Math.abs(l.dy) * 1.2) || a > Math.max(0.3, Math.hypot(l.dx, l.dz) * 1.2)) && bad.length - n0 < 3)   /* (stopped dead by a tree is no jump) */ bad.push(`${(i / 60).toFixed(1)}s jumped ${Math.hypot(a, v).toFixed(2)} m, from ${l.x.toFixed(1)},${l.y.toFixed(2)},${l.z.toFixed(1)} (${l.rig}) to ${s.x.toFixed(1)},${s.y.toFixed(2)},${s.z.toFixed(1)} (${s.rig ? 'rig' : 'road'}) ground ${W.groundHeight(s.x, s.z, s.y).toFixed(2)} was ${W.groundHeight(l.x, l.z, l.y).toFixed(2)} at ${(Math.hypot(l.dx, l.dz) * 216).toFixed(0)} km/h, by ${W.collision.query(s.x - 4, s.z - 4, s.x + 4, s.z + 4, []).filter((q) => q.kind !== 'none').slice(0, 5).map((q) => `${q.kind} ${(q.hx * 2).toFixed(1)}x${(q.hz * 2).toFixed(1)} top ${q.h?.toFixed(1)} ${Math.hypot(q.cx - s.x, q.cz - s.z).toFixed(1)} m off`).join(', ') || 'nothing'} ${why}`); why = ''; if (Number.isNaN(l.x)) l.dx = l.dz = l.dy = 0; else { l.dx = dx; l.dz = dz; l.dy = dy; } } else l = { dx: 0, dz: 0, dy: 0 };
        l.x = s.x; l.y = s.y; l.z = s.z; l.rig = s.rig ? 'rig' : 'road'; top = Math.max(top, Math.abs(s.speed)); if (s.rig) rig++; const g = s.y - W.groundHeight(s.x, s.z, s.y); const up = V.rig?.on ? V.rig.v.up.y : Math.cos(s.roll) * Math.cos(s.pitch), touch = V.rig?.on ? V.rig.v.wheels.some((w) => w.contact) || V.rig.v.hullContact > 0 : s.onGround; if (up < 0.4) tumbled++; if (g > 1.2 && up > 0.6 && !touch) air++; if (g < -0.45) hull++;
      });
      if (hull > 20) bad.push(`${hull} pictures in the ground at ${s.x.toFixed(1)},${s.z.toFixed(1)} (${s.rig ? 'rig' : 'road'})`); if (air > 60) bad.push(`${air} pictures in the air at ${s.x.toFixed(1)},${s.z.toFixed(1)} (${s.rig ? 'rig' : 'road'})`);
      out.push(`${x.toFixed(0)},${z.toFixed(0)}: ${dist.toFixed(0)} m, top ${(top * 3.6).toFixed(0)} km/h, off-road physics ${Math.round((100 * rig) / m)} %, worst step ${(jolt * 100).toFixed(1)} cm${tumbled > 20 ? `, rolled over for ${(tumbled / 60).toFixed(1)} s` : ''}${s.over ? ', lying there' : ''}${sunk ? ', sunk in the river and put back on the road' : ''}`);
    }
  }
  return { out, bad };
}, [at, args.car || 'thar', +(args.secs || 12), +(args.starts || 4), +(args.seed || 1), args.wet === undefined ? null : +args.wet]);
console.log(r.out.join('\n')); console.log(r.bad.length ? 'WRONG:\n  ' + r.bad.join('\n  ') : 'nothing wrong'); if (errs.length) console.log('errors: ' + errs.slice(0, 5).join(' | ')); await b.close(); process.exit(r.bad.length || errs.length ? 1 : 0);
