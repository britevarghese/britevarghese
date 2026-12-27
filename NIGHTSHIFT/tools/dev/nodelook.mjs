// The WebGPU renderer's share of the look (src/renderer/NodeLook.js: the cloud dome, the grass field's material,
// ambient occlusion; PostFXGPU's grade) run for real, on a small scene of its own: a ground, some boxes, the game's
// Environment, GrassField and PostFXGPU classes on a WebGPURenderer. Drawn into an off-screen target and read back:
// a headless browser's software WebGPU adapter renders, but loses its device the moment a frame is presented to a
// canvas (a bare triangle does it too). Reports any WebGPU validation or shader error, whether the tufts' material,
// the dome and the occlusion are the node ones, how much the occlusion darkens, and (--out) a picture of each look.
// Then the same scene on the WebGL renderer with the WebGL versions of the same things, and the two compared: each
// look's mean brightness, whole frame and sky, should agree (the two are separate code doing the same sums).
//   node tools/dev/nodelook.mjs --port N [--out DIR/name] [--quality high] [--parts shadow,env,grass,post,ao] [--backend webgpu|webgl|both]
// (--parts: only these, to find which one a failure comes from)
import { launch } from './pw.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => { if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1]]); return acc; }, []));
const port = args.port || 3000, out = args.out || '', quality = args.quality || 'high', parts = args.parts ?? 'shadow,env,grass,post,ao';
const backends = (args.backend || 'both') === 'both' ? ['webgpu', 'webgl'] : [args.backend];
const PAGE = (GL) => `<!doctype html><html><head><meta charset="utf-8">
<script type="importmap">{ "imports": { "three": "/vendor/three/three.module.js", "three/webgpu": "/vendor/three/three.webgpu.js", "three/tsl": "/vendor/three/three.tsl.js", "three/addons/": "/vendor/three/addons/" } }</script>
<style>html,body{margin:0;background:#000;overflow:hidden}canvas{display:block}</style></head><body><script type="module">
import * as THREE from 'three';
${GL ? `import { PostFX } from '/src/renderer/PostFX.js';
const look = null;` : `import * as WGPU from 'three/webgpu';
import * as look from '/src/renderer/NodeLook.js';
import { PostFXGPU } from '/src/renderer/PostFXGPU.js';`}
import { Environment, loadSky } from '/src/renderer/Environment.js';
import { installHaze } from '/src/renderer/Haze.js';
installHaze(); await loadSky();   // (as main.js has it)
import { GrassField } from '/src/kerala/GrassField.js';
import { C } from '/src/kerala/KeralaTile.js';
import { PRESETS } from '/src/core/QualityManager.js';
try {
  const preset = { ...PRESETS['${quality}'] }, ON = new Set('${parts}'.split(','));
  const GL = ${GL};
  const renderer = GL ? new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true }) : new WGPU.WebGPURenderer({ antialias: false });
  if (!GL) { await renderer.init(); if (!renderer.backend?.isWebGPUBackend) throw new Error('no WebGPU backend here'); }
  renderer.setPixelRatio(1); renderer.setSize(960, 540); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.shadowMap.enabled = ON.has('shadow');
  // (WebGPU: never presented, see the top of this file)
  const target = GL ? null : new WGPU.RenderTarget(960, 540, { type: THREE.UnsignedByteType });   // (the chain's output is display-ready as it is)
  const shown = document.createElement('canvas'); shown.width = 960; shown.height = 540; document.body.appendChild(shown);
  const g2 = shown.getContext('2d', { willReadFrequently: true });
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 960 / 540, 0.2, 17000);
  // (without the environment: a plain sky and two lights)
  const env = ON.has('env') ? new Environment(scene, renderer, preset, look) : null;
  if (env) env.haze = 2.2;
  else { scene.background = new THREE.Color(0x8fb4dc); scene.add(new THREE.HemisphereLight(0xcfdcf0, 0x7a6a55, 1.2)); const sun = new THREE.DirectionalLight(0xfff4e0, 3); sun.position.set(30, 60, 20); sun.castShadow = true; scene.add(sun); }
  const lit = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2), lit(0x6c8648)); ground.receiveShadow = true; scene.add(ground);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(6, 600).rotateX(-Math.PI / 2), lit(0x3a3c40)); road.position.y = 0.02; road.receiveShadow = true; scene.add(road);
  for (const [x, z, w, h, d, col] of [[-12, -14, 9, 6, 8, 0xd8c9a8], [13, -22, 10, 8, 9, 0xb9d0c4], [-15, -40, 12, 7, 10, 0xe2b8b0], [11, -6, 2, 1.3, 4.4, 0xb02a22], [-6.5, -4, 0.3, 1.6, 14, 0xc8c2b6]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lit(col)); m.position.set(x, h / 2, z); m.castShadow = m.receiveShadow = true; scene.add(m);
  }
  // the grass field on ground that is all meadow but the road
  const tile = { ready: true, E0: 0, N0: 0, classAt: () => C.grass };
  const world = { tileAt: () => tile, groundKnown: () => true, offCarriageway: (x) => Math.abs(x) > 3.6, groundHeight: () => 0, tileSet: new Map(), key: (a, b) => a + ',' + b };
  const grass = ON.has('grass') ? new GrassField(world, scene, preset, look) : { update() {} };
  let post = null;
  const focus = new THREE.Vector3(0, 0, 0), fx = { speed: 0, nitro: 0, damageFlash: 0, busted: 0 };
  camera.position.set(1.2, 2.3, 9); camera.lookAt(0, 2.6, -12);
  const frame = (dt = 1 / 30) => { env?.update(dt, focus, false, camera.position); grass.update(dt, focus); if (target) renderer.setRenderTarget(target); if (post) post.render(dt, fx); else renderer.render(scene, camera); if (target) renderer.setRenderTarget(null); };
  let lost = '';
  renderer.onDeviceLost = (info) => { lost = String(info?.message || info || 'device lost'); };
  window.__look = async (mode, weather, ao, n = 12) => {
    if (env) { env.setTimeMode(mode); env.setWeather(weather); env.cloud = { clear: 0.15, cloudy: 0.75, heavy: 1 }[weather] ?? 0.15; env.update(0, focus, true, camera.position); }
    post?.dispose(); post = null;
    if (preset.post !== 'off' && ON.has('post')) {
      const pr = { ...preset, antialias: 'off', motionBlur: false, ao: ON.has('ao') ? ao : 'off' };
      post = GL ? new PostFX(renderer, scene, camera, pr) : new PostFXGPU(renderer, scene, camera, pr, WGPU);
      if (GL) post.setSize(960, 540, 1);
    }
    renderer.toneMapping = post ? THREE.AgXToneMapping : THREE.NeutralToneMapping;
    for (let i = 0; i < n && !lost; i++) { frame(); await new Promise((r) => setTimeout(r, 30)); }
    if (GL) g2.drawImage(renderer.domElement, 0, 0);
    else {
      const px = await renderer.readRenderTargetPixelsAsync(target, 0, 0, 960, 540);
      g2.putImageData(new ImageData(new Uint8ClampedArray(px.buffer, px.byteOffset, 960 * 540 * 4), 960, 540), 0, 0);
    }
    return { clouds: env?.clouds.material.type, grass: grass.mat?.type, tufts: grass.mesh ? grass.mesh.count : 0, root: !!grass.root, ao: !!post?.ao, post: !!post, lost };
  };
  // the picture's mean brightness (0..1) in a patch of the canvas, read back through a 2D canvas
  window.__mean = (x0, y0, w, h) => { const d = g2.getImageData(x0, y0, w, h).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; return +(s / (d.length / 4) / 255).toFixed(4); };
  window.__ready = true;
} catch (e) { window.__failed = String(e?.stack || e); }
</script></body></html>`;
const LOOKS = [['day', 'day', 'clear', 'high'], ['day-noao', 'day', 'clear', 'off'], ['overcast', 'day', 'cloudy', 'high'], ['dusk', 'evening', 'clear', 'high'], ['night', 'night', 'cloudy', 'high']];
const known = /KHR_parallel_shader_compile|toNonIndexed|powerPreference|No available adapters|GPU stall|willReadFrequently/;
const all = {}; let problems = 0;
for (const be of backends) {
  const GL = be === 'webgl';
  const b = await launch({ webgpu: !GL }); const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const msgs = []; p.on('pageerror', (e) => msgs.push('[pageerror] ' + e.message.slice(0, 500))); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') msgs.push(`[${m.type()}] ${m.text().slice(0, 600)}`); });
  await p.route('**/__nodelook.html', (r) => r.fulfill({ contentType: 'text/html', body: PAGE(GL) }));
  await p.goto(`http://localhost:${port}/__nodelook.html`);
  await p.waitForFunction(() => window.__ready || window.__failed, null, { timeout: 240000 });
  const failed = await p.evaluate(() => window.__failed || '');
  const res = all[be] = {};
  if (!failed) for (const [name, mode, weather, ao] of LOOKS) {
    try {
      res[name] = await p.evaluate(([m, w, a]) => window.__look(m, w, a), [mode, weather, ao]);
      // the whole frame; the sky; the ground with the tufts on it, bottom right
      res[name].mean = await p.evaluate(() => ({ whole: __mean(0, 0, 960, 540), sky: __mean(300, 20, 360, 120), field: __mean(700, 380, 240, 150) }));
      if (out) await p.screenshot({ path: `${out}-${be}-${name}.png`, timeout: 120000 });
    } catch (e) { res[name] = { err: e.message.slice(0, 300) }; problems++; }
  }
  const uniq = [...new Set(msgs.filter((m) => !known.test(m)).map((m) => m.slice(0, 420)))];
  console.log(`== ${be}`);
  for (const [k, v] of Object.entries(res)) console.log('  ' + k.padEnd(9), JSON.stringify(v));
  if (failed) { console.log('  FAILED TO START:', failed.slice(0, 900)); problems++; }
  console.log(`  messages: ${uniq.length}`); for (const m of uniq.slice(0, 12)) console.log('    ' + m);
  problems += uniq.length;
  await b.close();
}
if (all.webgpu && all.webgl) {
  console.log('== webgpu against webgl (mean brightness, 0..1)');
  for (const [name] of LOOKS) {
    const a = all.webgpu[name]?.mean, c = all.webgl[name]?.mean; if (!a || !c) continue;
    const d = ['whole', 'sky', 'field'].map((k) => `${k} ${a[k].toFixed(3)} / ${c[k].toFixed(3)}`), off = ['whole', 'sky', 'field'].some((k) => Math.abs(a[k] - c[k]) > 0.06);
    console.log('  ' + name.padEnd(9), d.join('   '), off ? '  <-- apart' : ''); if (off) problems++;
  }
}
console.log(problems ? `PROBLEMS: ${problems}` : 'ok');
