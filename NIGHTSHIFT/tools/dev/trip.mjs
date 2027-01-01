// The phone's own travel, to two towns: is the ground in the picture (not only known) when one arrives, and how long did it take.
//   node tools/dev/trip.mjs PORT OUT
import { launch } from './pw.mjs';
const [,, PORT = '3000', OUT = '/tmp/trip'] = process.argv, b = await launch(), p = await b.newPage({ viewport: { width: 480, height: 270 } }), errs = []; p.setDefaultTimeout(200000); p.on('pageerror', (e) => errs.push(e.message)); let bad = 0;
await p.addInitScript(`localStorage.clear(); localStorage.setItem('nightshift.settings', JSON.stringify({graphics:{quality:'low',detectedQuality:'low',backend:'webgl2',weather:'clear'},gameplay:{phoneTold:true}}))`);
await p.goto(`http://localhost:${PORT}/`); await p.waitForFunction(() => window.NIGHTSHIFT?.state.mode === 'menu'); await p.evaluate(() => { const G = window.NIGHTSHIFT; G.save.data.story.prologueOffered = true; G.play(); }); await p.waitForFunction(() => window.NIGHTSHIFT.state.mode === 'drive');
for (const [name, x, z] of [['Payyanur', 116603, 234899], ['Thalassery', 85760, 195628]]) {
  const r = await p.evaluate(async ([name, x, z]) => { const G = window.NIGHTSHIFT, t0 = performance.now(), ph = G.phone || G.ui.phone; ph.ride({ name, x, z }, 0); while (G.state.mode !== 'travel') { await new Promise((q) => requestAnimationFrame(q)); if (performance.now() - t0 > 20000) return 'never set off: ' + G.state.mode; } while (G.state.mode === 'travel' && performance.now() - t0 < 120000) await new Promise((q) => requestAnimationFrame(q)); const s = G.focusState; return { mode: G.state.mode, s: +((performance.now() - t0) / 1000).toFixed(1), off: Math.round(Math.hypot(s.x - x, s.z - z)), shown: G.world.groundShown(s.x, s.z), known: G.world.groundKnown(s.x, s.z, 40) }; }, [name, x, z]);
  await p.screenshot({ path: `${OUT}-${name}.png` }); const ok = r.shown && r.known && r.off < 300; if (!ok) bad++; console.log(ok ? 'ok   ' : 'NOT ', name, JSON.stringify(r));
}
console.log(errs.length ? errs.slice(0, 4).join('\n') : 'no errors'); await b.close(); process.exit(bad || errs.length ? 1 : 0);
