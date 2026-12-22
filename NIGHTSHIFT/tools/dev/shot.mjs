// A picture of anywhere in the game, and of anything done there: loads, puts the car on the road nearest --at, lets the
// place build, then for each shot runs its code (G is the game, THREE three.js, __step(n) steps it n frames without
// drawing), draws a frame and saves it.
//   node tools/dev/shot.mjs --port N --out DIR/name [--at x,z] [--look day|morning|evening|night|rain|overcast] [--quality high]
//        [--world halvern] [--w 960 --h 540] [--hud 0] [--yaw deg] [--shots 'name=code@@name2=code2'] [--shotsfile F] [--backend webgpu]
// (--backend webgpu: a software adapter, its frames kept off the screen, one at a time - see gfxcheck.mjs. Slow; each
// line says which renderer drew it, and it stops if that isn't the one asked for)
import fs from 'node:fs';
import { launch, OFFSCREEN_GPU, gpuShot } from './pw.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => { if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1]]); return acc; }, []));
const LOOKS = { day: ['day', 'clear'], morning: ['morning', 'clear'], evening: ['evening', 'clear'], dusk: ['evening', 'cloudy'], night: ['night', 'clear'], rain: ['day', 'rain'], overcast: ['day', 'cloudy'] };
const [tod, wx] = LOOKS[args.look || 'day'], quality = args.quality || 'high', out = args.out || 'shot', at = args.at || (args.world ? '' : '98200,211600');
const shots = (args.shotsfile ? fs.readFileSync(args.shotsfile, 'utf8').trim() : args.shots || 'shot=').split('@@').map((v) => { const i = v.indexOf('='); return [v.slice(0, i).trim(), v.slice(i + 1)]; });
const backend = args.backend || 'webgl2', gpu = backend === 'webgpu';
const b = await launch({ webgpu: gpu }); const p = await b.newPage({ viewport: { width: +(args.w || 960), height: +(args.h || 540) } });
const errs = []; p.on('pageerror', (e) => errs.push('[pageerror] ' + e.message)); p.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/KHR_parallel|No available adapters|GPU stall/.test(m.text())) errs.push(m.text().slice(0, 400)); });
if (gpu) await p.addInitScript(OFFSCREEN_GPU);
await p.addInitScript(`if (!sessionStorage.getItem('shot')) { sessionStorage.setItem('shot', '1'); localStorage.clear(); localStorage.setItem('nightshift.settings', JSON.stringify({graphics:{quality:'${quality}',detectedQuality:'${quality}',backend:'${backend}',timeOfDay:'${tod}',weather:'${wx}'},gameplay:{phoneTold:true}})); }`);
await p.goto(`http://localhost:${args.port || 3000}/${args.world ? '?world=' + args.world : ''}`);
await p.waitForFunction(() => window.NIGHTSHIFT && window.NIGHTSHIFT.state.mode === 'menu', null, { timeout: 300000 });
if (gpu) await p.evaluate(() => {   // (a frame only when the last one is done, and none at all once driving: see below)
  const G = window.NIGHTSHIFT, R = G.rm.renderer, real = G.rm.render.bind(G.rm); let busy = false; window.__drawOne = real;
  G.rm.render = (s, c, dt) => { if (busy) return; busy = true; real(s, c, dt); R.backend.device.queue.onSubmittedWorkDone().then(() => { busy = false; }, () => { busy = false; }); };
});
p.evaluate(async () => { const G = window.NIGHTSHIFT; G.save.data.story.prologueOffered = true; await G.play(); }).catch(() => {});
await p.waitForFunction(() => window.NIGHTSHIFT?.state.mode === 'drive', null, { timeout: gpu ? 600000 : 180000 });
const on = await p.evaluate(() => window.NIGHTSHIFT.rm.backend);
if (on !== backend) { console.log(`asked for ${backend}, the game is on ${on}: ${errs.slice(0, 4).join(' | ')}`); await b.close(); process.exit(1); }
await p.evaluate(async ([at, yaw]) => {
  const G = window.NIGHTSHIFT, W = G.world; window.THREE = await import('three');
  G.rm.renderer.setAnimationLoop(null); window.__real = window.__drawOne || G.rm.render.bind(G.rm); G.rm.render = () => {};
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  window.__step = (n = 1) => { for (let i = 0; i < n; i++) { try { G._update(1 / 30); } catch (e) { console.error('update: ' + e.message); } G.input.endFrame(); } };
  window.__settle = async (n = 200) => { for (let i = 0; i < n; i++) { __step(2); if (i % 4 === 0) await sleep(8); } };
  window.__ctl = { throttle: 0, brake: 0, steer: 0, handbrake: 1, lookX: 0, lookY: 0, lookBack: false };
  G.input.update = () => Object.assign(G.input.controls, window.__ctl);
  G.police.enabled = false;
  window.__goto = async (x0, z0, y = null) => {
    G.player.place(x0, z0, 0); W.prioritize?.([{ x: x0, z: z0 }]);
    let n = null; for (let i = 0; i < 700; i++) { __step(3); await sleep(12); if (i < 40 || i % 12) continue; n = G.traffic.graph.nearest(x0, z0, (l) => (l.edge?.cls ?? 0) <= 7); if (n && n.dist < 300 && (!W.groundKnown || W.groundKnown(n.x, n.z, 60))) break; }
    if (n) G.player.place(n.x, n.z, y != null ? y * Math.PI / 180 : Math.atan2(n.dx, n.dz));
    await __settle(110); G.camCtl.snap(G.player); __step(3);
  };
  if (at) await __goto(...at.split(',').map(Number), yaw); else await __settle(120);
}, [at, args.yaw != null ? +args.yaw : null]);
if (args.hud === '0') await p.evaluate(() => { for (const e of document.body.querySelectorAll('*')) if (e.id !== 'game-canvas' && !e.contains(document.getElementById('game-canvas'))) e.style.visibility = 'hidden'; });
for (const [name, js] of shots) {
  const r = await p.evaluate(async (js) => {
    const G = window.NIGHTSHIFT; let res; try { res = js ? await (0, eval)(`(async () => { const G = window.NIGHTSHIFT; ${js} })()`) : null; } catch (e) { res = 'threw: ' + e.message; }
    G.ui.toasts.innerHTML = ''; 
    const R = G.rm.renderer, done = () => (R.isWebGLRenderer ? null : R.backend.device.queue.onSubmittedWorkDone());
    __real(G.scene, G.camera, 1 / 30); await done(); __real(G.scene, G.camera, 1 / 30); await done();
    return { on: G.rm.backend, res, calls: G.rm.info().calls, tris: G.rm.info().triangles, gl: R.isWebGLRenderer ? R.getContext().getError() : 0 };
  }, js);
  if (gpu) r.picture = await gpuShot(p).catch((e) => ({ err: e.message.slice(0, 120) }));
  await p.screenshot({ path: `${out}-${name}.png`, timeout: 120000 });
  console.log(`${name} ${JSON.stringify(r)}`);
}
if (errs.length) console.log('console:', JSON.stringify([...new Set(errs)].slice(0, 6)));
await b.close();
