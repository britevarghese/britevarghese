// The phone's Jeeps: each 4x4 hired, standing on the ground near you, got into and driven off the road; each place gone to: are you on a road there, how near, is there
// open country round it. Pictures <out>-home.png, -jeeps.png, -place.png.
//   node tools/dev/jeeps.mjs --port N [--out DIR/name] [--part hire|places]
import { launch } from './pw.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => { if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1]]); return acc; }, [])), out = args.out || './jeeps', part = args.part || '';
const b = await launch(), p = await b.newPage({ viewport: { width: 960, height: 540 } }), errs = []; p.on('pageerror', (e) => errs.push('[pageerror] ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await p.addInitScript(`localStorage.clear(); localStorage.setItem('nightshift.settings', JSON.stringify({version:2,graphics:{quality:'low',detectedQuality:'low',backend:'webgl2',timeOfDay:'day',weather:'clear'},gameplay:{phoneTold:true,fullscreen:false}}));`);
await p.goto(`http://localhost:${args.port || 3000}/`); await p.waitForFunction(() => window.NIGHTSHIFT?.state.mode === 'menu', null, { timeout: 120000 });
p.evaluate(async () => { const G = window.NIGHTSHIFT; G.save.data.story.prologueOffered = true; G.save.data.cash = 50000; await G.play(); }).catch(() => {}); await p.waitForFunction(() => window.NIGHTSHIFT?.state.mode === 'drive', null, { timeout: 120000 });
await p.evaluate(() => { const G = window.NIGHTSHIFT; window._r = G.rm.render.bind(G.rm); G.rm.render = () => {}; G.rm.renderer.setAnimationLoop(null); G.police.enabled = false; const c = (window._c = { throttle: 0, brake: 0, steer: 0, handbrake: 0, lookX: 0, lookY: 0 }); G.input.update = () => Object.assign(G.input.controls, c); window._go = async (n) => { for (let i = 0; i < n; i++) { G._update(1 / 30); G.input.endFrame(); if (i % 20 === 0) await new Promise((q) => setTimeout(q, 4)); } }; });
const pic = async (n) => { await p.evaluate(() => { const G = window.NIGHTSHIFT; G.rm.render = window._r; G._update(1 / 60); G._update(1 / 60); }); await p.screenshot({ path: `${out}-${n}.png` }); await p.evaluate(() => { window.NIGHTSHIFT.rm.render = () => {}; }); };
let bad = 0; const say = (ok, t) => { if (!ok) bad++; console.log(`${ok ? 'ok   ' : 'WRONG'} ${t}`); };
await p.evaluate(() => window._go(60));
if (part !== 'places') {
  await p.evaluate(() => window.NIGHTSHIFT.phone.open()); await pic('home'); await p.evaluate(() => window.NIGHTSHIFT.phone.jeeps()); await pic('jeeps'); await p.evaluate(() => window.NIGHTSHIFT.resume());
  await p.evaluate(async () => { const G = window.NIGHTSHIFT; G.player.place(45084, 209210, 0); G.world.prioritize?.([{ x: 45084, z: 209210 }]); for (let i = 0; i < 300 && !(G.world.groundKnown(45084, 209210, 80) && G.wild.patch.ready); i++) { await window._go(2); await new Promise((q) => setTimeout(q, 12)); } G.onFoot.exit(); await window._go(80); });
  for (let k = 0; k < 4; k++) {
    const r = await p.evaluate(async (k) => {
      const G = window.NIGHTSHIFT, c0 = G.save.data.cash, F = G.onFoot; if (!F.active) { F.exit(); await window._go(90); } G.phone.open(); G.phone.jeeps(); const btn = document.querySelectorAll('.phone-item')[k], name = btn.querySelector('b').textContent, had = new Set(F.parked); btn.click(); for (let i = 0; i < 300 && G.phone.hiring; i++) await window._go(3); await window._go(20);
      const v = F.parked.find((q) => !had.has(q)); if (!v) return { name, none: true }; const s = v.state, f = F.state, gap = Math.hypot(s.x - f.x, s.z - f.z), y = s.y - G.world.groundHeight(s.x, s.z, s.y), paid = c0 - G.save.data.cash; await F.enter({ kind: 'parked', ref: v }); for (let i = 0; i < 40 && F.active; i++) await window._go(10); const inIt = !F.active && G.player === v; if (!inIt) return { name, paid, gap, y, inIt };
      const x0 = v.state.x, z0 = v.state.z; window._c.throttle = 0.7; let rig = 0; for (let i = 0; i < 12; i++) { await window._go(10); if (v.state.rig) rig++; } window._c.throttle = 0; window._c.brake = 1; await window._go(45); window._c.brake = 0; return { name, paid, gap: +gap.toFixed(1), y: +y.toFixed(2), inIt, moved: +Math.hypot(v.state.x - x0, v.state.z - z0).toFixed(1), rig, id: v.physics.rigId, stolen: !!v.stolen };
    }, k); say(!r.none && r.inIt && r.paid > 0 && Math.abs(r.y) < 0.2 && r.moved > 1 && !r.stolen, JSON.stringify(r));
  }
}
if (part !== 'hire') for (let k = 0; k < 7; k++) {
  const r = await p.evaluate(async (k) => {
    const G = window.NIGHTSHIFT, W = G.world; G.phone.open(); G.phone.jeeps(); const L = [...document.querySelectorAll('.phone-item')].slice(4), names = (window._n ||= L.map((q) => q.querySelector('b').textContent)), i = L.findIndex((q) => q.querySelector('b').textContent === names[k]); L[i].click(); const it = document.querySelectorAll('.phone-item')[1]; if (it.classList.contains('off')) { G.resume(); return { name: names[k], there: true }; } it.click(); const t0 = performance.now(); while (G.state.mode === 'travel' && performance.now() - t0 < 60000) { await window._go(6); await new Promise((q) => setTimeout(q, 10)); } await window._go(60);
    const s = G.focusState, n = [0, 0], tr = []; for (let a = 0; a < 6.28; a += 0.2) for (const d of [15, 30, 50, 80, 120]) { const x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d, t = W.tileAt(x, z); if (!t?.ready) continue; n[0]++; if (W.wildAt(t, -x - t.E0, z - t.N0, x, z, W.collision.query(x - 8, z - 8, x + 8, z + 8, [])) > 0.5) n[1]++; }
    return { name: names[k], mode: G.state.mode, at: [Math.round(s.x), Math.round(s.z)], y: +(s.y - W.groundHeight(s.x, s.z, s.y)).toFixed(2), high: Math.round(s.y), road: W.onCarriageway(s.x, s.z, 0.5), open: +(n[1] / n[0]).toFixed(2) };
  }, k); say(r.there || (r.mode === 'drive' && Math.abs(r.y) < 0.3 && r.open > 0.3), JSON.stringify(r)); if (k === 0) await pic('place');
}
if (errs.length) { bad++; console.log('errors: ' + errs.slice(0, 5).join(' | ')); } await b.close(); process.exit(bad ? 1 : 0);
