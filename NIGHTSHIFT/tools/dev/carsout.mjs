// Every car whose cabin we build, seen from outside with its cabin in: from the front and from behind, above the roof line.
//   node tools/dev/carsout.mjs --port N --out PREFIX [--only id,id] [--quality low] [--bare 1: as it was made, without our cabin]        PREFIXid.jpg
import { launch } from './pw.mjs'; import { writeFileSync } from 'node:fs';
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => { if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1]]); return acc; }, [])), q = args.quality || 'low';
const b = await launch(), p = await b.newPage({ viewport: { width: 700, height: 420 } }); p.on('pageerror', (e) => console.log('error', e.message));
await p.addInitScript(`localStorage.clear(); localStorage.setItem('nightshift.settings', JSON.stringify({graphics:{quality:'${q}',detectedQuality:'${q}',backend:'webgl2',smooth:false}}))`);
await p.goto(`http://localhost:${args.port || 3000}/`); await p.waitForFunction(() => window.NIGHTSHIFT?.state.mode === 'menu', null, { timeout: 300000 });
const ids = args.only ? args.only.split(',') : await p.evaluate(async () => Object.keys((await import('/src/vehicles/CabinFits.js')).FITS));
for (const id of ids) {
  const url = await p.evaluate(async ([id, bare]) => {
    const G = window.NIGHTSHIFT, R = G.rm.renderer; R.setAnimationLoop(null); const T = await import('three'), C = await import('/src/vehicles/VehicleCatalog.js'), { Vehicle } = await import('/src/vehicles/Vehicle.js'), def = C.CARS[id] || C.TRAFFIC_VEHICLES[id]; if (!def) return null; if (!G.lib.has(id)) await G.lib.load([id], 1);
    const v = new Vehicle({ carId: id, params: C.CARS[id] ? C.tunedParams(id, {}) : { ...def.params }, world: G.world, lib: G.lib, role: 'player', carType: def.carType, renderOpts: { lodDistance: 1e9 } }), g = v.renderer.group; if (!bare && !v.renderer.ensureCabin()) return null; g.position.set(0, 0, 0); g.rotation.set(0, 0, 0);
    const S = new T.Scene(), eye = v.renderer.cockpitEye(); S.background = new T.Color('#8fa3ad'); S.add(new T.HemisphereLight('#dfe8f0', '#8a7f6c', 2.4)); const sun = new T.DirectionalLight('#fff2dc', 2.6); sun.position.set(3, 6, 4); S.add(sun, g); const cam = new T.PerspectiveCamera(38, 700 / 420, 0.05, 60), c = document.createElement('canvas'); c.width = 1400; c.height = 420; const x = c.getContext('2d'), L = Math.max(3.4, eye.y * 2.6); R.toneMapping = T.ACESFilmicToneMapping; R.setRenderTarget(null); R.setSize(700, 420, false);
    [[0.55, 1], [2.65, 1]].forEach(([a, k], i) => { cam.position.set(Math.sin(a) * L * k, eye.y + 0.85, eye.z + Math.cos(a) * L * k); cam.lookAt(0, eye.y - 0.1, eye.z); cam.updateMatrixWorld(); R.render(S, cam); x.drawImage(R.domElement, 0, 0, R.domElement.width, R.domElement.height, i * 700, 0, 700, 420); });
    x.fillStyle = '#fff'; x.font = '22px sans-serif'; x.fillText(id, 12, 28); S.remove(g); v.dispose?.(); return c.toDataURL('image/jpeg', 0.88);
  }, [id, !!args.bare]).catch((e) => { console.log(id, e.message.slice(0, 200)); return null; });
  if (url) writeFileSync(`${args.out}${id}.jpg`, Buffer.from(url.split(',')[1], 'base64')); else console.log(id, 'none');
}
await b.close(); process.exit(0);
