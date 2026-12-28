// What one sees from the driver's seat of every vehicle: a picture of each, the wheel straight and turned.
//   node tools/dev/cabins.mjs --port N --out PREFIX [--only id,id] [--quality low] [--hour 14] [--turn 0.35] [--down 0.12: looking that much further down]
import { launch } from './pw.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => { if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1]]); return acc; }, [])), port = args.port || 3311, q = args.quality || 'low', errs = [];
const b = await launch(), p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await p.addInitScript(`localStorage.clear(); localStorage.setItem('nightshift.settings', JSON.stringify({graphics:{quality:'${q}',detectedQuality:'${q}',backend:'webgl2',timeOfDay:'day',weather:'clear'},gameplay:{phoneTold:true}}))`);
await p.goto(`http://localhost:${port}/`); await p.waitForFunction(() => window.NIGHTSHIFT && window.NIGHTSHIFT.state.mode === 'menu' && window.NIGHTSHIFT.humans?.ready, null, { timeout: 300000 });
p.evaluate(() => { const G = window.NIGHTSHIFT; G.save.data.story.prologueOffered = true; G.play(); }).catch(() => {}); await p.waitForFunction(() => window.NIGHTSHIFT.state.mode === 'drive', null, { timeout: 240000 });
const ids = await p.evaluate(async ([only, hour]) => {
  const G = window.G = window.NIGHTSHIFT, C = window.CAT = await import('/src/vehicles/VehicleCatalog.js'); window.V = (await import('/src/vehicles/Vehicle.js')).Vehicle; G.rm.renderer.setAnimationLoop(null); window.real = G.rm.render.bind(G.rm); let last = null; G.rm.render = (...a) => { last = a; }; window.show = () => real(...last);
  window.K = {}; G.input.update = () => Object.assign(G.input.controls, { throttle: 0, brake: 0, steer: 0, handbrake: 0, nitro: false, lookX: 0, lookY: 0 }, K); G.police.enabled = false; G.traffic.density = 0; if (hour) { G.env.hour = +hour; G.env.mode = 'hold'; }
  window.sleep = (ms) => new Promise((r) => setTimeout(r, ms)); window.step = (n) => { for (let i = 0; i < n; i++) { G._update(1 / 30); G.input.endFrame(); if (G.state.mode !== 'drive') G.resume?.(); } };
  for (let i = 0; i < 300 && !G.world.tileAt(G.player.state.x, G.player.state.z)?.ready; i++) { step(2); await sleep(15); } step(20); window.HOME = { x: G.player.state.x, z: G.player.state.z, yaw: G.player.state.yaw };
  return [...Object.keys(C.CARS), ...Object.keys(C.TRAFFIC_VEHICLES)].filter((id) => (only ? only.split(',').includes(id) : !(C.CARS[id] || C.TRAFFIC_VEHICLES[id]).bike));
}, [args.only, args.hour]);
for (const id of ids) {
  const r = await p.evaluate(async ([id, turn, down]) => { const def = CAT.CARS[id] || CAT.TRAFFIC_VEHICLES[id]; if (!G.lib.has(id)) await G.lib.load([id], 1); if (!G.lib.has(id)) return null; const of = G.onFoot, old = G.player; of.inter._detach(); of.inter.release();
    const v = new V({ carId: id, params: CAT.CARS[id] ? CAT.tunedParams(id, {}) : { ...def.params }, world: G.world, lib: G.lib, role: 'player', carType: def.carType, renderOpts: { lodDistance: 1e9 } }); G.scene.add(v.renderer.group); G.player = v; old.dispose(); v.place(HOME.x, HOME.z, HOME.yaw); of.inter.seatInstant(v);
    const { CAMERA_MODES } = await import('/src/camera/CameraController.js').catch(() => ({})); let m = (CAMERA_MODES || []).findIndex((c) => c.marker === 'eye_cockpit'); G.camCtl.mode = m < 0 ? 4 : m; G.camCtl.snap(v); K = { steer: turn }; step(24); await sleep(5); if (down) { G.camera.rotateX(-down); G.camera.updateMatrixWorld(true); } show(); return { cabin: v.renderer._cabin?.name || '' }; }, [id, +(args.turn || 0), +(args.down || 0)]);
  if (!r) { console.log(id, 'no model'); continue; } await p.screenshot({ path: `${args.out}${id}.png` }); console.log(id, r.cabin);
}
if (errs.length) console.log('errors', [...new Set(errs)].slice(0, 4)); await b.close(); process.exit(0);
