// Can your car always get away? Put down at random on and across the kerbs, medians, pavements and drains of a town, at any angle, it's driven as somebody
// would who's stuck: forward, back, steering this way and that, 14 seconds at most. How far it gets, and where it can't. Rendering off.
// Exit code 1 if it's stuck with nothing solid around it at more than one place in a hundred (a low car can sit on its belly on a high ledge: R puts it back).     node tools/dev/unstick.mjs --port N [--at x,z] [--n 60]
import { launch } from './pw.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => { if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1]]); return acc; }, []));
const port = args.port || 3311, [x0, z0] = (args.at || '98566,209513').split(',').map(Number), N = +(args.n || 60), errs = [];
const b = await launch(), p = await b.newPage({ viewport: { width: 320, height: 180 } }); p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await p.addInitScript(`localStorage.clear(); localStorage.setItem('nightshift.settings', JSON.stringify({graphics:{quality:'low',detectedQuality:'low',backend:'webgl2',timeOfDay:'day',weather:'clear'}}))`);
await p.goto(`http://localhost:${port}/`); await p.waitForFunction(() => window.NIGHTSHIFT && window.NIGHTSHIFT.state.mode === 'menu', null, { timeout: 300000 });
await p.evaluate(() => { const G = window.NIGHTSHIFT; G.save.data.story.prologueOffered = true; G.play(); }); await p.waitForFunction(() => window.NIGHTSHIFT.state.mode === 'drive', null, { timeout: 180000 });
const R = await p.evaluate(async ([x0, z0, N]) => {
  const G = window.NIGHTSHIFT, W = G.world, L = W.layout, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), out = []; G.rm.renderer.setAnimationLoop(null); G.rm.render = () => {}; let C = {}; G.input.update = () => Object.assign(G.input.controls, { throttle: 0, brake: 0, steer: 0, handbrake: 0, nitro: false, lookX: 0, lookY: 0 }, C);
  const step = (n) => { for (let i = 0; i < n; i++) { try { G._update(1 / 30); } catch (e) { console.error(e.message); } G.input.endFrame(); if (G.state.mode !== 'drive') G.resume?.(); } };
  G.player.place(x0, z0, 0); W.prioritize?.([{ x: x0, z: z0 }]); for (let i = 0; i < 3000; i++) { step(2); await sleep(20); if (i > 90 && W.tileAt?.(x0, z0)?.ready && W.groundKnown(x0, z0, 150)) break; }
  G.traffic.density = 0; G.traffic.cars.slice().forEach((c) => G.traffic.remove(c)); G.police.enabled = false; G.peds.max = 0; for (const q of [...G.peds.peds]) G.peds.remove(q);
  const P = G.player.physics, s = P.s, o = {}, q = []; let n = 0, stuck = 0, walls = 0, solid = 0, T = [], D = [], seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, U0 = JSON.parse(JSON.stringify(P.under));
  for (let k = 0; k < 60000 && n < N; k++) {
    const x = x0 + (rnd() - 0.5) * 260, z = z0 + (rnd() - 0.5) * 260, a = rnd() * 6.28, h = L.groundHeight(x, z); if (!W.tileAt(x, z)?.ready) continue; L.tyreY(x, z, h, o); let edge = o.paved ? 1 : 0; for (const [u, v] of [[1.3, 0.75], [1.3, -0.75], [-1.3, 0.75], [-1.3, -0.75]]) { L.tyreY(x + Math.sin(a) * u + Math.cos(a) * v, z + Math.cos(a) * u - Math.sin(a) * v, h, o); if (o.paved) edge++; } if (edge < 1 || edge > 4) continue;
    // (nothing solid within its own length: a car between two walls is another matter)
    W.collision.query(x - 5, z - 5, x + 5, z + 5, q); if (q.some((c) => c.kind !== 'none' && !c.broken && c.h > h + 0.2 && Math.hypot(Math.max(0, Math.abs((x - c.cx) * c.cos - (z - c.cz) * c.sin) - c.hx), Math.max(0, Math.abs((x - c.cx) * c.sin + (z - c.cz) * c.cos) - c.hz)) < 4.2)) { walls++; continue; }
    // a low nose, an ordinary one, a high one
    const kind = n % 3; P.under = JSON.parse(JSON.stringify(U0)); P.under.front.h = [0.12, 0.17, 0.26][kind]; P.under.rear.h = [0.16, 0.2, 0.28][kind]; P.under.mid = [0.12, 0.16, 0.24][kind]; P.clear = P.under.front.h; n++;
    P.place(x, z, a); s.damage = 0; C = {}; step(12); let far = 0, t = 0; const hit = {};  const X = s.x, Z = s.z; // (kept up for as long as it moves, as a person does; the other way once it has stood for half a second)
    const TRY = [{ throttle: 0.7 }, { brake: 0.8 }, { throttle: 0.8, steer: 0.7 }, { brake: 0.8, steer: -0.7 }, { throttle: 1, steer: -0.7 }, { brake: 1, steer: 0.7 }, { throttle: 1 }, { brake: 1 }], pu = Array.prototype.push;
    const watch = function (...e) { for (const q of e) if (q.type === 'collision' || (q.type === 'kerb' && q.wall)) { const k = q.type === 'kerb' ? 'wheel against an edge' : q.kind; hit[k] = (hit[k] || 0) + 1; } return pu.apply(this, e); };
    for (let c = 0, still = 0, on = 0; t < 420 && far < 6; ) { C = TRY[c % TRY.length]; const a0 = s.x, b0 = s.z; P.events.push = watch; step(1); t++; on++; far = Math.max(far, Math.hypot(s.x - X, s.z - Z)); still = Math.hypot(s.x - a0, s.z - b0) * 30 < 0.25 ? still + 1 : 0; if (on > 25 && still > 15) { c++; still = on = 0; } }
    delete P.events.push; T.push(t / 30); D.push(s.damage);
    if (far < 6) { stuck++; const E = P.edges.map((e) => `${((e?.H || 0) - (e?.g || 0)).toFixed(2)}`).join('/'); out.push(`${['low', 'ordinary', 'high'][kind]} car at ${x.toFixed(1)},${z.toFixed(1)} heading ${(a * 57.3).toFixed(0)}: ${far.toFixed(1)} m in ${(t / 30).toFixed(0)} s; edges ${E}, roll ${(s.roll * 57.3).toFixed(0)}, pitch ${(s.pitch * 57.3).toFixed(0)}, over the ground ${(s.y - L.groundHeight(s.x, s.z)).toFixed(2)}, damage ${(s.damage * 100).toFixed(0)} %; hit ${JSON.stringify(hit)}`); if (Object.keys(hit).some((k) => !['kerb', 'wheel against an edge'].includes(k))) solid++; }
  } return { n, stuck, out, walls, solid, T: T.sort((a, b) => a - b), D: D.reduce((a, b) => a + b, 0) / D.length };
}, [x0, z0, N]);
console.log(`six metres took ${R.T[R.T.length >> 1].toFixed(1)} s in the middle, ${R.T[Math.floor(R.T.length * 0.9)].toFixed(1)} s for the slowest tenth; damage ${(R.D * 100).toFixed(1)} % on average`);
console.log(`${R.n} places on and across the edges: got away from ${R.n - R.stuck}, stuck at ${R.stuck}, ${R.solid} of them between walls, trees or buildings`); for (const l of R.out.slice(0, 14)) console.log('   ' + l); if (errs.length) console.log('errors: ' + errs.slice(0, 3).join(' | '));
await b.close(); process.exit(R.stuck - R.solid > Math.ceil(R.n / 100) || errs.length || R.n < N / 2 ? 1 : 0);
