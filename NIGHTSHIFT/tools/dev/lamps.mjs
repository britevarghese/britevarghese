// The street lights near a car standing still at night: how bright they are all together, ten times a second for three
// seconds. They should hold steady (in Kerala they swung between half and full about once a second, for ever: exits 1).
//   node tools/dev/lamps.mjs --port N [--world halvern]
import { launch } from './pw.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => { if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1]]); return acc; }, []));
const b = await launch(), p = await b.newPage({ viewport: { width: 320, height: 180 } }), errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.addInitScript(`localStorage.clear(); localStorage.setItem('nightshift.settings', JSON.stringify({graphics:{quality:'high',detectedQuality:'high',backend:'webgl2',autoQuality:false}}))`);
await p.goto(`http://localhost:${args.port || 3000}/${args.world ? '?world=' + args.world : ''}`);
await p.waitForFunction(() => window.NIGHTSHIFT?.state.mode === 'menu', null, { timeout: 300000 });
p.evaluate(async () => { const G = window.NIGHTSHIFT; G.save.data.story.prologueOffered = true; await G.play(); }).catch(() => {});
await p.waitForFunction(() => window.NIGHTSHIFT?.state.mode === 'drive', null, { timeout: 180000 });
const r = await p.evaluate(() => {
  const G = window.NIGHTSHIFT, L = G.world.lights, env = { ...G.env.state, night: 1 }, out = []; G.rm.renderer.setAnimationLoop(null);
  for (let i = 0; i < 90; i++) L.update(G.camera, env, 1 / 60);   // (time to come on)
  for (let i = 0; i < 180; i++) { L.update(G.camera, env, 1 / 60); if (i % 6 === 0) out.push(L.dyn.reduce((a, d) => a + d.light.intensity, 0)); }
  return { lights: L.dyn.length, out };
});
await b.close();
const lo = Math.min(...r.out), hi = Math.max(...r.out), steady = hi > 0 && hi - lo < hi * 0.02;
console.log(`${args.world || 'kerala'}: ${r.lights} real street lights, together ${lo.toFixed(0)}-${hi.toFixed(0)} over 3 s: ${steady ? 'steady' : 'NOT STEADY'} · errors ${errs.length}`);
process.exit(steady && !errs.length ? 0 : 1);
