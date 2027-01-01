// Where the driver's eyes are in every vehicle, and every ray the game shoots at its bodywork when one gets in (the wheel, the roof over the seat, the windscreen before the mirror): shot once here, written to src/vehicles/Seats.js,
// so that nobody waits for it in the game. Run it again when a vehicle's model, its cabin or how one sits in it changes.
//   node tools/dev/seats.mjs --port N [--write 1: write it; without, only say what differs (exit code 1)]
import { launch } from './pw.mjs'; import { writeFileSync } from 'node:fs';
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => { if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1]]); return acc; }, []));
const b = await launch(), p = await b.newPage({ viewport: { width: 480, height: 270 } }); p.on('pageerror', (e) => console.log('error', e.message));
await p.addInitScript(`localStorage.clear(); localStorage.setItem('nightshift.settings', JSON.stringify({graphics:{quality:'low',detectedQuality:'low',backend:'webgl2',timeOfDay:'day',weather:'clear',smooth:false},gameplay:{phoneTold:true}}))`);
await p.goto(`http://localhost:${args.port || 3000}/`); await p.waitForFunction(() => window.NIGHTSHIFT?.state.mode === 'menu' && window.NIGHTSHIFT.humans?.ready, null, { timeout: 300000 });
p.evaluate(() => { const G = window.NIGHTSHIFT; G.save.data.story.prologueOffered = true; G.play(); }).catch(() => {}); await p.waitForFunction(() => window.NIGHTSHIFT.state.mode === 'drive', null, { timeout: 240000 });
const ids = await p.evaluate(async () => {
  const G = window.G = window.NIGHTSHIFT; window.C = await import('/src/vehicles/VehicleCatalog.js'); window.V = (await import('/src/vehicles/Vehicle.js')).Vehicle; window.S = (await import('/src/vehicles/Seats.js')).SEATS; G.rm.renderer.setAnimationLoop(null); G.rm.render = () => {}; G.police.enabled = false; G.traffic.density = 0;
  G.input.update = () => Object.assign(G.input.controls, { throttle: 0, brake: 0, steer: 0, handbrake: 0, nitro: false, lookX: 0, lookY: 0 }); window.step = (n) => { for (let i = 0; i < n; i++) { G._update(1 / 30); G.input.endFrame(); if (G.state.mode !== 'drive') G.resume?.(); } };
  for (let i = 0; i < 300 && !G.world.tileAt(G.player.state.x, G.player.state.z)?.ready; i++) { step(2); await new Promise((r) => setTimeout(r, 15)); } step(10); window.HOME = { x: G.player.state.x, z: G.player.state.z, yaw: G.player.state.yaw };
  return [...Object.keys(C.CARS), ...Object.keys(C.TRAFFIC_VEHICLES)].filter((id) => !(C.CARS[id] || C.TRAFFIC_VEHICLES[id]).bike);
});
const out = {}; let bad = 0;
for (const id of ids) {
  const r = await p.evaluate(async (id) => {
    const def = C.CARS[id] || C.TRAFFIC_VEHICLES[id]; if (!G.lib.has(id)) await G.lib.load([id], 1); if (!G.lib.has(id)) return null; const of = G.onFoot, old = G.player; of.inter._detach(); of.inter.release();
    const v = new V({ carId: id, params: C.CARS[id] ? C.tunedParams(id, {}) : { ...def.params }, world: G.world, lib: G.lib, role: 'player', carType: def.carType, renderOpts: { lodDistance: 1e9 } }), R = v.renderer, VR = R.constructor; if (!R._lod0 || R.rider || R.bike) return null;
    // (first the eyes, rounded as they're written; every ray after that is remembered)
    VR.measure = true; R._eye = undefined; R._steer = undefined; const n = (q) => +q.toFixed(4), eye = R.cockpitEye(); VR.measure = false; if (!eye || !R._probe) return null; eye.set(n(eye.x), n(eye.y), n(eye.z)); const cast = R._probe, rays = {}, shot = (...a) => { const d = cast(...a); rays[a.map((q) => Math.round(q * 200)).join(' ')] = d === null ? null : n(d); return d; };
    if (R._cabin) for (const k of ['roof', 'zFront', 'zBack']) R._cabin[k] = n(R._cabin[k]); R._box.min.set(n(R._box.min.x), n(R._box.min.y), n(R._box.min.z)); R._box.max.set(n(R._box.max.x), n(R._box.max.y), n(R._box.max.z)); R._probe = shot; delete R._steer; VR.measure = true; R.steeringGeom(); VR.measure = false; const fit = R._fitRaw ? R._fitRaw.map((q) => (Array.isArray(q) ? q.map((u) => +u.toFixed(5)) : +q.toFixed(5))) : null;
    G.scene.add(R.group); G.player = v; old.dispose(); v.place(HOME.x, HOME.z, HOME.yaw); of.inter.seatInstant(v); const { CAMERA_MODES } = await import('/src/camera/CameraController.js'); for (const m of [0, CAMERA_MODES.findIndex((c) => c.marker === 'eye_cockpit')]) { G.camCtl.mode = Math.max(0, m); G.camCtl.snap(v); step(8); }
    return { eye: eye.toArray(), box: [R._box.min.toArray(), R._box.max.toArray()], cabin: R._cabin ? [R._cabin.roof, R._cabin.zFront, R._cabin.zBack] : null, fit, rays, had: S[id] || null };
  }, id).catch((e) => ({ error: e.message.slice(0, 300) }));
  if (!r) { console.log(id, 'none'); continue; } if (r.error) { console.log(id, r.error); bad++; continue; } const had = r.had; delete r.had; out[id] = r;
  const off = !had ? 'new' : Math.max(...r.eye.map((q, i) => Math.abs(q - had.eye[i])), ...Object.entries(r.rays).map(([k, d]) => (k in had.rays ? Math.abs((d ?? -1) - (had.rays[k] ?? -1)) : 0))) > 0.02 ? 'differs' : ''; if (off) bad++; console.log(id, Object.keys(r.rays).length, 'rays', off);
}
if (args.write) writeFileSync('src/vehicles/Seats.js', `// Where the driver's eyes are in each vehicle, its box, its cabin's roof [height, from z, to z], and how far the bodywork is along every ray the game asks for (from x y z, in direction x y z, in 5 mm). Written by tools/dev/seats.mjs.\nexport const SEATS = {\n${Object.entries(out).map(([k, s]) => `  ${k}: ${JSON.stringify(s)},`).join('\n')}\n};\n`);
await b.close(); console.log(args.write ? 'written' : bad ? `WRONG (${bad})` : 'all right'); process.exit(args.write || !bad ? 0 : 1);
