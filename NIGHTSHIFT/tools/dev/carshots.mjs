// Cars seen properly: put side by side on a real street in the game, turned three quarters to the camera, and
// photographed - for judging paint, glass, lamps and reflections, and for comparing before with after.
//   node tools/dev/carshots.mjs --port N --out DIR/name [--cars id,id,...] [--row 4] [--view front|rear|side]
//        [--look day|evening|night|rain] [--quality high] [--at x,z] [--w 1280 --h 560] [--dist 9.5] [--js 'before the shot']
// (--cars: garage cars and traffic types alike; default, the garage's sixteen. --row: how many to a picture.)
import { launch } from './pw.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => { if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1]]); return acc; }, []));
const LOOKS = { day: ['day', 'clear'], evening: ['evening', 'clear'], night: ['night', 'clear'], rain: ['day', 'rain'], morning: ['morning', 'clear'], overcast: ['day', 'cloudy'] };
const port = args.port || 3000, out = args.out || 'car', row = +(args.row || 4), quality = args.quality || 'high', [x0, z0] = (args.at || '98566,209513').split(',').map(Number);
const looks = (args.look || 'day').split(','), views = (args.view || 'front').split(',');
const ALL = 'bmw_m3_e30,subaru_wrx_sti_gc8,mazda_rx7_fd,porsche_930_turbo,nissan_skyline_r34,toyota_supra_mk4,honda_nsx_na1,bmw_m4_f82,nissan_gtr_r35,chevrolet_corvette_c8,porsche_911_gt3,audi_r8_v10,ferrari_f40,mclaren_senna,lamborghini_centenario,lamborghini_huracan_tt';
const cars = (args.cars || ALL).split(',');
const b = await launch(); const p = await b.newPage({ viewport: { width: +(args.w || 1280), height: +(args.h || 460) } });
const errs = []; p.on('pageerror', (e) => errs.push('[pageerror] ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await p.addInitScript(`localStorage.clear(); localStorage.setItem('nightshift.settings', JSON.stringify({graphics:{quality:'${quality}',detectedQuality:'${quality}',backend:'webgl2',timeOfDay:'${LOOKS[looks[0]][0]}',weather:'${LOOKS[looks[0]][1]}'},gameplay:{phoneTold:true}}))`);
await p.goto(`http://localhost:${port}/${args.world ? '?world=' + args.world : ''}`);
await p.waitForFunction(() => window.NIGHTSHIFT && window.NIGHTSHIFT.state.mode === 'menu', null, { timeout: 300000 });
await p.evaluate(async () => { const G = window.NIGHTSHIFT; G.save.data.story.prologueOffered = true; await G.play(); });
await p.waitForFunction(() => window.NIGHTSHIFT.state.mode === 'drive', null, { timeout: 180000 });
await p.evaluate(async ([x0, z0]) => {
  const G = window.NIGHTSHIFT, W = G.world; window.THREE = await import('three');
  const { VehicleRenderer } = await import('/src/vehicles/VehicleRenderer.js'), { CARS } = await import('/src/vehicles/VehicleCatalog.js');
  G.rm.renderer.setAnimationLoop(null); window.__real = G.rm.render.bind(G.rm); G.rm.render = () => {};
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  window.__step = (n = 1) => { for (let i = 0; i < n; i++) { try { G._update(1 / 30); } catch (e) { console.error(e.message + ' ' + (e.stack || '').split('\n').slice(1, 4).map((q) => q.trim().replace(/http\S*\/src/, '')).join(' < ')); } G.input.endFrame(); } };
  G.input.update = () => Object.assign(G.input.controls, { throttle: 0, brake: 0, steer: 0, handbrake: 1, lookX: 0, lookY: 0, lookBack: false });
  G.police.enabled = false; if (G.rivals) G.rivals.update = () => {};
  G.player.place(x0, z0, 0); W.prioritize?.([{ x: x0, z: z0 }]);
  let n = null; for (let i = 0; i < 700; i++) { __step(3); await sleep(12); if (i < 40 || i % 12) continue; n = G.traffic.graph.nearest(x0, z0, (l) => (l.edge?.cls ?? 0) <= 6); if (n && n.dist < 300 && (!W.groundKnown || W.groundKnown(n.x, n.z, 60))) break; }
  // a straight, clear stretch: the middle of the longest straightish lane within reach (not a junction's mouth)
  { const tmp = {}; let best = null;
    for (const l of G.traffic.graph.lanesNear?.(n.x, n.z, 0, 220) || []) {
      if ((l.edge?.cls ?? 9) > 6 || !(l.length > 30)) continue;
      for (let q = 15; q < l.length - 15; q += 6) {
        l.sample(q - 12, tmp); const a0 = Math.atan2(tmp.dx, tmp.dz); l.sample(q + 12, tmp); const a1 = Math.atan2(tmp.dx, tmp.dz); l.sample(q, tmp);
        if (Math.abs(Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0))) > 0.05) continue;
        const end = Math.min(q, l.length - q), sc = Math.min(end, 40) * 2 - Math.hypot(tmp.x - n.x, tmp.z - n.z) * 0.2 - (l.edge?.cls ?? 6) * 6;
        if (!best || sc > best.sc) best = { sc, x: tmp.x, z: tmp.z, dx: tmp.dx, dz: tmp.dz };
      }
    }
    if (best) n = best; }
  const yaw = Math.atan2(n.dx, n.dz), fx = Math.sin(yaw), fz = Math.cos(yaw), rx = -Math.cos(yaw), rz = Math.sin(yaw);   // along the road; to its right
  G.player.place(n.x - fx * 22, n.z - fz * 22, yaw); __step(20);
  const gh = (x, z) => (W.groundHeight ? W.groundHeight(x, z) : W.layout.groundHeight(x, z));
  let made = [];
  window.__line = async (ids, view, dist) => {
    for (const v of made) { v.group.removeFromParent(); v.dispose(); } made = [];
    await G.lib.load(ids, 1);
    const st = G.traffic; for (const c of [...st.cars]) st.remove(c);   // (no passing traffic in the picture)
    const gap = 3.1, k0 = -(ids.length - 1) / 2, turn = { front: Math.PI + 0.62, rear: 0.62, side: Math.PI / 2 }[view] ?? 0;
    ids.forEach((id, i) => {
      if (!G.lib.has(id)) { console.error('no model ' + id); return; }
      const v = new VehicleRenderer(G.lib, id, { headlights: 0, shadow: true, lodDistance: 200 }), car = CARS[id];
      if (car?.real) v.applyCustom({ paint: 'factory', finish: 'metallic', tint: 0.6, ...car.look }); else if (car) v.applyCustom({ paint: '#b3121f', finish: 'metallic', tint: 0.6 });
      if (window.__custom) v.applyCustom(window.__custom);
      const o = (k0 + i) * gap, x = n.x + rx * o, z = n.z + rz * o, y = gh(x, z);
      G.scene.add(v.group);
      const s = { x, y, z, yaw: yaw + turn, pitch: 0, roll: 0, wheelOff: [0, 0, 0, 0], wheelSteer: 0.35 * (view === 'rear' ? 1 : -1), wheelSpin: 0.4, brake: 0, speed: 0, onGround: true, groundY: y, lean: 0 };
      v.sync(s, 0, { x: x - fx * 8, y: y + 2, z: z - fz * 8 }, G.env.state); v.__s = s; made.push(v);
    });
    window.__cam = () => { const c = G.camera, w = ids.length, y = gh(n.x, n.z), d = dist || (w === 1 ? 5.6 : 2.6 + w * 1.7); c.fov = w === 1 ? 40 : 38; c.position.set(n.x - fx * d + rx * 0.9, y + (w === 1 ? 1.35 : 1.7), n.z - fz * d + rz * 0.9); c.lookAt(n.x, y + 0.62, n.z); c.updateProjectionMatrix(); c.updateMatrixWorld(); };
  };
  window.__cars = () => made;
  window.__look = (t, w) => { G.env.setTimeMode(t); G.env.setWeather(w); __step(2); G.env.update(0, G.camera.position, true); __step(40); };
  window.__shoot = () => {
    G.ui.toasts.innerHTML = ''; __cam();
    for (const v of made) v.sync(v.__s, 0, G.camera.position, G.env.state);
    window.__beforeShot?.(G, made);
    G.env.update(0, { x: G.camera.position.x, y: 0, z: G.camera.position.z, isVector3: true, clone() { return new THREE.Vector3(this.x, 0, this.z); } }, false);
    // (what they reflect, taken from the middle of the line with none of them in it)
    const P = G.rm.probe; if (P) { P.place(n.x, gh(n.x, n.z), n.z, [...made.map((v) => v.group), G.world.grassField?.mesh]); P.placed = false; }
    __real(G.scene, G.camera, 1 / 30); __real(G.scene, G.camera, 1 / 30);
  };
}, [x0, z0]);
await p.addStyleTag({ content: '#hud, .hud, #ui .toasts, .prompt, .speedo, .minimap { display: none !important; }' });
await p.evaluate(() => { for (const e of document.body.querySelectorAll('*')) if (e.id !== 'game-canvas' && !e.contains(document.getElementById('game-canvas'))) e.style.visibility = 'hidden'; });
if (args.custom) await p.evaluate((c) => { window.__custom = c; }, JSON.parse(args.custom));
if (args.js) await p.evaluate((js) => (0, eval)(`(async () => { const G = window.NIGHTSHIFT; ${js} })()`), args.js);
for (const [li, lk] of looks.entries()) {
  if (li) await p.evaluate(([t, w]) => window.__look(t, w), LOOKS[lk]);
  for (const view of views) for (let i = 0; i < cars.length; i += row) {
    const ids = cars.slice(i, i + row), t0 = Date.now();
    await p.evaluate(async ([ids, view, d]) => { await window.__line(ids, view, d); window.__shoot(); }, [ids, view, args.dist ? +args.dist : 0]);
    const f = `${out}-${lk}-${view}-${row === 1 ? ids[0] : i / row + 1}.png`; await p.screenshot({ path: f, timeout: 120000 });
    console.log(f, ids.join(' '), `${((Date.now() - t0) / 1000).toFixed(1)}s`);
  }
}
if (errs.length) console.log('errors', [...new Set(errs)].slice(0, 6));
await b.close();
