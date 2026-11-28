// The render pipeline under its settings and views: loads at a quality level, then renders the chase view, first
// person, on foot, the garage and photo mode, switches the quality level and the ambient occlusion at run time, and
// goes through evening, night and rain - reporting any shader / WebGL error or warning, what the post chain holds at
// each step, and (--out) a screenshot of each.
//   node tools/dev/gfxcheck.mjs --port 3000 [--quality ultra] [--out DIR/name]
import { launch } from './pw.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => { if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1]]); return acc; }, []));
const port = args.port || 3000, quality = args.quality || 'ultra', out = args.out || '';
const b = await launch(); const p = await b.newPage({ viewport: { width: 960, height: 540 } });
const msgs = [];
p.on('pageerror', (e) => msgs.push('[pageerror] ' + e.message));
p.on('console', (m) => { const t = m.text(); if ((m.type() === 'error' || m.type() === 'warning') && !/No available adapters|KHR_parallel_shader_compile|GPU stall|willReadFrequently/.test(t)) msgs.push(`[${m.type()}] ${t.slice(0, 400)}`); });
await p.addInitScript(`localStorage.clear(); localStorage.setItem('nightshift.settings', JSON.stringify({graphics:{quality:'${quality}',detectedQuality:'${quality}',backend:'webgl2',timeOfDay:'day',weather:'clear'},gameplay:{phoneTold:true}}))`);
await p.goto(`http://localhost:${port}/`);
await p.waitForFunction(() => window.NIGHTSHIFT && window.NIGHTSHIFT.state.mode === 'menu', null, { timeout: 300000 });
await p.evaluate(() => { const G = window.NIGHTSHIFT; G.save.data.story.prologueOffered = true; G.play(); });
await p.waitForFunction(() => window.NIGHTSHIFT.state.mode === 'drive', null, { timeout: 180000 });
await p.evaluate(async () => {
  const G = window.NIGHTSHIFT; G.rm.renderer.setAnimationLoop(null);
  window.__real = G.rm.render.bind(G.rm); G.rm.render = () => {};
  window.__step = (n = 1) => { for (let i = 0; i < n; i++) { try { G._update(1 / 30); } catch (e) { console.error('update: ' + e.message); } G.input.endFrame(); } };
  G.input.update = () => Object.assign(G.input.controls, { throttle: 0, brake: 0, steer: 0, handbrake: 1, lookX: 0, lookY: 0, lookBack: false });
  G.police.enabled = false;
  for (let i = 0; i < 40; i++) { __step(8); await new Promise((r) => setTimeout(r, 60)); }
  window.__shot = () => { G.ui.toasts.innerHTML = ''; __real(G.scene, G.camera, 1 / 30); __real(G.scene, G.camera, 1 / 30); const P = G.rm.post; return { post: P ? P.composer.passes.filter((q) => q.enabled).map((q) => q.constructor.name).join('>') : 'none', glErr: G.rm.renderer.getContext().getError() }; };
});
const steps = [
  ['chase', 'G.camCtl.mode = 1; G.camCtl.snap(G.player); __step(3);'],
  ['firstperson', 'G.camCtl.mode = 5; __step(20);'],
  ['hood', 'G.camCtl.mode = 4; __step(20);'],
  ['onfoot', 'G.camCtl.mode = 1; G.player.controls.handbrake = 1; G.onFoot.exit(); __step(90);'],
  ['backincar', 'G.onFoot.enter(G.onFoot.nearestVehicle(), true); __step(30); G.camCtl.snap(G.player); __step(3);'],
  ['garage', 'await G.openGarage(); __step(20);'],
  ['garageclosed', 'G.closeGarage(); if (G.state.mode !== "drive") G.resume(); __step(20);'],
  ['photo', 'G.photo.enter(); __step(10);'],
  ['photoexit', 'G.photo.exit?.(); if (G.state.mode !== "drive") G.resume(); __step(10);'],
  ['ao-off', 'G.settings.graphics.ambientOcclusion = "off"; G.applyGraphicsSettings(); await new Promise((r) => setTimeout(r, 300)); __step(5);'],
  ['ao-auto', 'G.settings.graphics.ambientOcclusion = "auto"; G.applyGraphicsSettings(); await new Promise((r) => setTimeout(r, 300)); __step(5);'],
  ['medium', 'G.settings.graphics.quality = "medium"; G.applyGraphicsSettings(); await new Promise((r) => setTimeout(r, 400)); __step(5);'],
  ['low', 'G.settings.graphics.quality = "low"; G.applyGraphicsSettings(); await new Promise((r) => setTimeout(r, 400)); __step(5);'],
  ['high', 'G.settings.graphics.quality = "high"; G.applyGraphicsSettings(); await new Promise((r) => setTimeout(r, 400)); __step(5);'],
  ['ultra', 'G.settings.graphics.quality = "ultra"; G.applyGraphicsSettings(); await new Promise((r) => setTimeout(r, 400)); __step(5);'],
  ['evening', 'G.env.setTimeMode("evening"); G.env.setWeather("cloudy"); __step(30);'],
  ['night', 'G.env.setTimeMode("night"); G.env.setWeather("clear"); __step(30);'],
  ['rain', 'G.env.setTimeMode("day"); G.env.setWeather("heavy"); G.env.update(0, G.camera.position, true); __step(60);'],
];
for (const [name, js] of steps) {
  const n0 = msgs.length;
  let r;
  try { r = await p.evaluate(async (js) => { const G = window.NIGHTSHIFT; await (0, eval)(`(async () => { const G = window.NIGHTSHIFT; ${js} })()`); return { ...window.__shot(), mode: G.state.mode }; }, js); }
  catch (e) { r = { threw: e.message.split('\n')[0].slice(0, 200) }; }
  if (out) await p.screenshot({ path: `${out}-${name}.png`, timeout: 120000 }).catch((e) => msgs.push('[screenshot] ' + e.message.slice(0, 80)));
  console.log(`${name.padEnd(13)} ${JSON.stringify(r)}${msgs.length > n0 ? '  !! ' + msgs.slice(n0).join(' | ').slice(0, 500) : ''}`);
}
console.log(`messages: ${msgs.length}`); for (const m of [...new Set(msgs)].slice(0, 12)) console.log('  ' + m);
await b.close();
