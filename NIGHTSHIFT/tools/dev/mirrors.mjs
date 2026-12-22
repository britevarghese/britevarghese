// Every car and every traffic vehicle but the two-wheelers: is each door mirror found on the model (src/vehicles/Mirrors.js
// lays the working glass on it), how big (cm), where it is and which way it faces (the car's own space), and how long the
// search took. NONE: the model has no mirrors (an auto, a KSRTC bus), or they were missed and ours is hung beside the door.
//   node tools/dev/mirrors.mjs --port N [--cars bmw_m3_e30,dzire]
import { launch } from './pw.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => { if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1]]); return acc; }, []));
const b = await launch(); const p = await b.newPage({ viewport: { width: 320, height: 180 } }); p.on('pageerror', (e) => console.log('ERR', e.message));
await p.addInitScript(`localStorage.clear(); localStorage.setItem('nightshift.settings', JSON.stringify({graphics:{quality:'low',detectedQuality:'low',backend:'webgl2'}}))`);
await p.goto(`http://localhost:${args.port || 3311}/?world=halvern`); await p.waitForFunction(() => window.NIGHTSHIFT?.state.mode === 'menu', null, { timeout: 300000 });
console.log(await p.evaluate(async (only) => {
  const G = window.NIGHTSHIFT, { findMirrors } = await import('/src/vehicles/Mirrors.js'), C = await import('/src/vehicles/VehicleCatalog.js'), { VehicleRenderer } = await import('/src/vehicles/VehicleRenderer.js'); G.rm.renderer.setAnimationLoop(null);
  const out = [], ids = [...Object.keys(C.CARS), ...Object.keys(C.TRAFFIC_VEHICLES)].filter((k) => !(C.CARS[k] || C.TRAFFIC_VEHICLES[k])?.params?.bike && (!only || only.includes(k)));
  for (const id of ids) {
    try {
      await G.lib.load([id]); for (let i = 0; i < 200 && !G.lib.has(id); i++) await new Promise((r) => setTimeout(r, 50));
      const spec = C.CARS[id] || C.TRAFFIC_VEHICLES[id], r = new VehicleRenderer(G.lib, id, { headlights: 0, shadow: false });
      const eye = r.cockpitEye(); if (!eye) { out.push(`${id}: no driver's eye`); continue; }
      const t = performance.now(), F = findMirrors(r, eye), H = [F[1], F[-1]], ms = performance.now() - t;
      out.push(`${id.padEnd(24)} ${ms.toFixed(0).padStart(4)} ms  eye ${eye.toArray().map((q) => q.toFixed(2))}  ` + H.map((h) => h ? `${(h.w * 100).toFixed(0)}x${(h.h * 100).toFixed(0)} at ${h.pos.toArray().map((q) => q.toFixed(2))} n ${h.nrm.toArray().map((q) => q.toFixed(2))}` : 'NONE').join('  |  '));
    } catch (e) { out.push(id + ': ' + e.message); }
  }
  return out.join('\n');
}, args.cars?.split(',') || null)); await b.close();
