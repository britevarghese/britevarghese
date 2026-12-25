// The render pipeline under its settings and views: loads at a quality level, then renders the chase view, first
// person, on foot, the garage and photo mode, switches the quality level and the ambient occlusion at run time, and
// goes through evening, night and rain - reporting any shader / WebGL error or warning, what the post chain holds at
// each step, and (--out) a screenshot of each.
//   node tools/dev/gfxcheck.mjs --port 3000 [--quality ultra] [--out DIR/name] [--backend webgpu [--trace 1]] [--steps chase,night]
// (--backend webgpu: on the WebGPU renderer, with a software adapter and its frames kept off the screen - see pw.mjs.
// Slow: minutes a step. --steps: only these.)
import { launch, OFFSCREEN_GPU, GPU_TRACE, gpuShot } from './pw.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => { if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1]]); return acc; }, []));
const port = args.port || 3000, quality = args.quality || 'ultra', out = args.out || '', backend = args.backend || 'webgl2', gpu = backend === 'webgpu';
const only = args.steps ? new Set(args.steps.split(',')) : null;
const b = await launch({ webgpu: gpu }); const p = await b.newPage({ viewport: { width: +(args.w || 960), height: +(args.h || 540) } });
const msgs = [];
p.on('pageerror', (e) => msgs.push('[pageerror] ' + e.message));
p.on('console', (m) => { const t = m.text(); if ((m.type() === 'error' || m.type() === 'warning') && !/No available adapters|KHR_parallel_shader_compile|GPU stall|willReadFrequently|toNonIndexed|Vertex attribute "uv\d?" not found/.test(t)) msgs.push(`[${m.type()}] ${t.slice(0, args.trace ? 2600 : 400)}`); });
if (gpu) await p.addInitScript(OFFSCREEN_GPU);
if (gpu && args.trace) await p.addInitScript(GPU_TRACE);
// (once: the game reloads itself on WebGL2 if its WebGPU device fails, and that must keep the settings to be seen)
await p.addInitScript(`if (!sessionStorage.getItem('gfxcheck')) { sessionStorage.setItem('gfxcheck', '1'); localStorage.clear(); localStorage.setItem('nightshift.settings', JSON.stringify({graphics:{quality:'${quality}',detectedQuality:'${quality}',backend:'${backend}',timeOfDay:'day',weather:'clear'},gameplay:{phoneTold:true}})); }`);
await p.goto(`http://localhost:${port}/${args.world ? '?world=' + args.world : ''}`);
await p.waitForFunction(() => window.NIGHTSHIFT && window.NIGHTSHIFT.state.mode === 'menu', null, { timeout: 300000 });
// (WebGPU, never presented: nothing holds the game back to what the software adapter can draw, and its queue grows
// without end - a frame is drawn only when the last one is done)
if (gpu) await p.evaluate(() => {
  const G = window.NIGHTSHIFT, R = G.rm.renderer, real = G.rm.render.bind(G.rm); let busy = false;
  G.rm.render = (s, c, dt) => { if (busy) return; busy = true; real(s, c, dt); R.backend.device.queue.onSubmittedWorkDone().then(() => { busy = false; }, () => { busy = false; }); };
});
await p.evaluate(() => { const G = window.NIGHTSHIFT; G.save.data.story.prologueOffered = true; G.play(); });
await p.waitForFunction(() => window.NIGHTSHIFT && window.NIGHTSHIFT.state.mode === 'drive', null, { timeout: gpu ? 900000 : 180000 });
const on = await p.evaluate(() => window.NIGHTSHIFT.rm.backend);
if (on !== backend) { console.log(`asked for ${backend}, the game is on ${on}: ${msgs.slice(0, 4).join(' | ').slice(0, 600)}`); await b.close(); process.exit(1); }
await p.evaluate(async () => {
  const G = window.NIGHTSHIFT; G.rm.renderer.setAnimationLoop(null);
  window.__real = G.rm.render.bind(G.rm); G.rm.render = () => {};
  window.__step = (n = 1) => { for (let i = 0; i < n; i++) { try { G._update(1 / 30); } catch (e) { console.error('update: ' + e.message); } G.input.endFrame(); } };
  G.input.update = () => Object.assign(G.input.controls, { throttle: 0, brake: 0, steer: 0, handbrake: 1, lookX: 0, lookY: 0, lookBack: false });
  G.police.enabled = false;
  for (let i = 0; i < 40; i++) { __step(8); await new Promise((r) => setTimeout(r, 60)); }
  window.__shot = async () => { G.ui.toasts.innerHTML = ''; const R = G.rm.renderer, done = () => (R.isWebGLRenderer ? null : R.backend.device.queue.onSubmittedWorkDone()); __real(G.scene, G.camera, 1 / 30); await done(); __real(G.scene, G.camera, 1 / 30); await done(); const P = G.rm.post; return { post: !P ? 'none' : P.composer ? P.composer.passes.filter((q) => q.enabled).map((q) => q.constructor.name).join('>') : P.constructor.name + (P.ao ? '+ao' : ''), glErr: R.isWebGLRenderer ? R.getContext().getError() : 0, on: G.rm.backend }; };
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
  ['low-ao', 'G.settings.graphics.ambientOcclusion = "high"; G.applyGraphicsSettings(); await new Promise((r) => setTimeout(r, 400)); __step(5);'],
  ['verylow-ao', 'G.settings.graphics.quality = "veryLow"; G.applyGraphicsSettings(); await new Promise((r) => setTimeout(r, 400)); __step(5);'],
  ['verylow', 'G.settings.graphics.ambientOcclusion = "auto"; G.applyGraphicsSettings(); await new Promise((r) => setTimeout(r, 400)); __step(5);'],
  ['high', 'G.settings.graphics.quality = "high"; G.applyGraphicsSettings(); await new Promise((r) => setTimeout(r, 400)); __step(5);'],
  ['ultra', 'G.settings.graphics.quality = "ultra"; G.applyGraphicsSettings(); await new Promise((r) => setTimeout(r, 400)); __step(5);'],
  // (in a building: the rooms' own materials, somebody in them)
  ['indoors', 'if (!G.onFoot.active) { G.onFoot.exit(); __step(90); } const W = G.world, s = G.onFoot.state, L = []; W.collision.query(s.x - 160, s.z - 160, s.x + 160, s.z + 160, L); const c = L.filter((q) => q.bld?.house && Math.min(q.hx, q.hz) > 2.5).sort((a, b) => Math.hypot(a.cx - s.x, a.cz - s.z) - Math.hypot(b.cx - s.x, b.cz - s.z))[0]; if (!c) throw new Error("no house here"); const D = c.bld.door; G.interiors.enter({ c, side: D?.side || "z+", t: D?.t ?? 0 }); for (let i = 0; i < 40; i++) { __step(2); await new Promise((r) => setTimeout(r, 40)); }'],
  ['outagain', 'G.interiors.leave(); __step(30); const v = G.onFoot.nearestVehicle?.(); G.onFoot.enter({ kind: "own", ref: G.player }, true); __step(20); G.camCtl.snap(G.player); __step(3);'],
  // (the sea, the surf and the sand: Payyambalam way, looking out from the beach)
  ['beach', 'const W = G.world, x = 100896, z = 208600; G.player.place(x - 30, z, Math.PI / 2); W.prioritize?.([{ x, z }]); for (let i = 0; i < 400 && !(i > 20 && W.groundKnown(x, z, 200)); i++) { __step(2); await new Promise((r) => setTimeout(r, 30)); } G.env.setTimeMode("day"); G.camCtl.mode = 1; G.camCtl.snap(G.player); __step(30);'],
  ['evening', 'G.env.setTimeMode("evening"); G.env.setWeather("cloudy"); __step(30);'],
  ['night', 'G.env.setTimeMode("night"); G.env.setWeather("clear"); __step(30);'],
  ['rain', 'G.env.setTimeMode("day"); G.env.setWeather("heavy"); G.env.update(0, G.camera.position, true); __step(60);'],
];
for (const [name, js] of steps) {
  if (only && !only.has(name)) continue;
  const n0 = msgs.length;
  let r;
  try { r = await p.evaluate(async (js) => { const G = window.NIGHTSHIFT; await (0, eval)(`(async () => { const G = window.NIGHTSHIFT; ${js} })()`); return { ...(await window.__shot()), mode: G.state.mode }; }, js); }
  catch (e) { r = { threw: e.message.split('\n')[0].slice(0, 200) }; }
  if (gpu) r.picture = await gpuShot(p).catch((e) => ({ err: e.message.slice(0, 120) }));
  if (out) await p.screenshot({ path: `${out}-${name}.png`, timeout: 120000 }).catch((e) => msgs.push('[screenshot] ' + e.message.slice(0, 80)));
  console.log(`${name.padEnd(13)} ${JSON.stringify(r)}${msgs.length > n0 ? '  !! ' + msgs.slice(n0).join(' | ').slice(0, 500) : ''}`);
}
console.log(`messages: ${msgs.length}`); for (const m of [...new Set(msgs)].slice(0, 12)) console.log('  ' + m);
await b.close();
