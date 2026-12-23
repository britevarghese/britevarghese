// Where a number plate sits on each vehicle: the model seen square on from behind and from in front as a depth map
// (1 cm), and the flattest place on its centre line at a plate's height big enough for one, clear of glass and lamps.
// Writes src/vehicles/PlateFits.js. Run it again when a model is added or replaced; look at the result with
// carshots.mjs --view rear / front.
//   node tools/dev/platefit.mjs --port N [--cars id,id,...: only print these, nothing written]
import { writeFileSync } from 'node:fs';
import { launch } from './pw.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => { if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1]]); return acc; }, []));
// (models that came with a plate of their own, blank or with their maker's name, or a clear place for one: ours goes
// right over it, at this height)
const OWN = { kl_dzire: { r: 0.856 }, kl_brezza: { f: 0.552, r: 0.8 }, kl_scorpio: { f: 0.512, r: 0.908 }, kl_ksrtc: { f: 0.508, r: 0.544 }, kl_pvtbus2: { f: 0.48, r: 0.7 }, kl_bullet: { r: 0.62 }, kl_commuter: { r: 0.66 },
  traffic_van: { f: 0.39 }, traffic_bus: { f: 0.41 }, traffic_truck: { f: 0.675 }, traffic_suv: { r: 0.51 } };
const b = await launch(), p = await b.newPage({ viewport: { width: 320, height: 180 } });
p.on('pageerror', (e) => console.log('[pageerror]', e.message));
await p.addInitScript(`localStorage.clear(); localStorage.setItem('nightshift.settings', JSON.stringify({graphics:{quality:'low',detectedQuality:'low',backend:'webgl2'}}))`);
await p.goto(`http://localhost:${args.port || 3000}/`);
await p.waitForFunction(() => window.NIGHTSHIFT && window.NIGHTSHIFT.state.mode === 'menu', null, { timeout: 300000 });
const fits = await p.evaluate(async ([only, OWN]) => {
  const G = window.NIGHTSHIFT; G.rm.renderer.setAnimationLoop(null);
  const THREE = await import('three'), { CARS, TRAFFIC_VEHICLES } = await import('/src/vehicles/VehicleCatalog.js');
  const ids = only || [...Object.keys(CARS), ...Object.keys(TRAFFIC_VEHICLES)], out = {};
  const NX = 60, X0 = -0.3, NY = 170, H = 0.01;   // x -0.3..0.3, y 0..1.7
  for (const id of ids) {
    try { await G.lib.load([id], 1); } catch { continue; }
    const src = G.lib.cars[id], key = G.lib.modelOf[id]?.key; if (!src || !key || out[key]) continue;
    const bike = !!(CARS[id]?.bike || TRAFFIC_VEHICLES[id]?.bike);
    const root = src.getObjectByName('lod0'); root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), M = new THREE.Matrix4(), v = [0, 1, 2].map(() => new THREE.Vector3());
    const D = [new Float32Array(NX * NY).fill(-1e9), new Float32Array(NX * NY).fill(-1e9)], K = [new Uint8Array(NX * NY), new Uint8Array(NX * NY)];   // (0 the front, 1 the rear)
    root.traverse((o) => {
      if (!o.isMesh) return;
      for (let w = o; w && w !== root; w = w.parent) if (/^(wheel_|spin)/.test(w.name) || /^(spoiler|hood|bumper)_[1-9]/.test(w.name) || w.visible === false) return;
      M.multiplyMatrices(inv, o.matrixWorld);
      const g = o.geometry, idx = g.index, P = g.attributes.position, mats = Array.isArray(o.material) ? o.material : [o.material];
      const groups = g.groups.length && mats.length > 1 ? g.groups : [{ start: 0, count: idx ? idx.count : P.count, materialIndex: 0 }];
      for (const gr of groups) {
        const m = mats[gr.materialIndex]; if (!m || m.visible === false) continue;
        const bad = /glass|lens|headlight|taillight/.test((m.userData?.kind || '') + m.name) ? 2 : 1;
        for (let i = gr.start; i + 2 < gr.start + Math.min(gr.count, 1e9); i += 3) {
          for (let c = 0; c < 3; c++) v[c].fromBufferAttribute(P, idx ? idx.getX(i + c) : i + c).applyMatrix4(M);
          const [a, b2, c2] = v; if (Math.min(a.x, b2.x, c2.x) > 0.3 || Math.max(a.x, b2.x, c2.x) < -0.3) continue;
          const den = (b2.y - c2.y) * (a.x - c2.x) + (c2.x - b2.x) * (a.y - c2.y); if (Math.abs(den) < 1e-9) continue;
          const i0 = Math.max(0, Math.ceil((Math.min(a.x, b2.x, c2.x) - X0) / H - 0.5)), i1 = Math.min(NX - 1, Math.floor((Math.max(a.x, b2.x, c2.x) - X0) / H - 0.5));
          const j0 = Math.max(0, Math.ceil(Math.min(a.y, b2.y, c2.y) / H - 0.5)), j1 = Math.min(NY - 1, Math.floor(Math.max(a.y, b2.y, c2.y) / H - 0.5));
          for (let j = j0; j <= j1; j++) for (let q = i0; q <= i1; q++) {
            const x = X0 + (q + 0.5) * H, y = (j + 0.5) * H, s = ((b2.y - c2.y) * (x - c2.x) + (c2.x - b2.x) * (y - c2.y)) / den, t = ((c2.y - a.y) * (x - c2.x) + (a.x - c2.x) * (y - c2.y)) / den;
            if (s < -1e-4 || t < -1e-4 || s + t > 1.0001) continue;
            const z = s * a.z + t * b2.z + (1 - s - t) * c2.z, k = j * NX + q;
            if (z > D[0][k]) { D[0][k] = z; K[0][k] = bad; }
            if (-z > D[1][k]) { D[1][k] = -z; K[1][k] = bad; }
          }
        }
      }
    });
    const res = {}, big = /bus|truck|lorry|ksrtc/.test(key);
    for (const e of [0, 1]) {
      if (bike && !e) continue;
      // (forms: the long plate, 0.46 x 0.115; the two-line one, 0.28 x 0.175; a bike's, 0.2 x 0.125)
      const forms = bike ? [['B', 0.2, 0.125]] : e ? [['L', 0.46, 0.115], ['S', 0.28, 0.175]] : [['L', 0.46, 0.115]];
      let best = null, far = -1e9;
      for (let j = 25; j < 110; j++) far = Math.max(far, D[e][j * NX + 30]);
      for (const [form, w, h] of forms) {
        const wx = Math.round(w / H / 2), hy = Math.round(h / H / 2), lo = big ? 40 : bike ? 40 : 28, hi = big ? 130 : bike ? 100 : e ? 105 : 80;
        const own = OWN[key]?.[e ? 'r' : 'f'], at = own ? Math.round(own / H - 0.5) : 0; if (own && form !== (bike ? 'B' : 'L')) continue;
        for (let yc = own ? at : lo + hy; yc < (own ? at + 1 : hi); yc++) {
          let n = 0, ok = 0, sz = 0, sy = 0, syy = 0, syz = 0, miss = 0;
          // (over a plate of its own: only what's outermost there counts, not the gap behind it)
          let near = far - 0.9; if (own) { near = -1e9; for (let j = -hy; j <= hy; j++) for (let q = 30 - wx; q < 30 + wx; q++) near = Math.max(near, D[e][(yc + j) * NX + q]); near -= 0.06; }
          for (let j = -hy; j <= hy; j++) for (let q = 30 - wx; q < 30 + wx; q++) {
            const k = (yc + j) * NX + q, z = D[e][k]; n++;
            if (z < -1e8 || z < near || K[e][k] === 2) { miss++; continue; }
            ok++; sz += z; sy += j * H; syy += (j * H) ** 2; syz += j * H * z;
          }
          if (ok < n * (own ? 0.1 : bike ? 0.35 : 0.9)) continue;
          const det = ok * syy - sy * sy || 1, sl0 = (ok * syz - sy * sz) / det, sl = Math.max(-0.45, Math.min(0.45, sl0)), z0 = (sz - sl * sy) / ok;
          let r2 = 0, top = -1e9;
          for (let j = -hy; j <= hy; j++) for (let q = 30 - wx; q < 30 + wx; q++) {
            const k = (yc + j) * NX + q, z = D[e][k]; if (z < -1e8 || K[e][k] === 2 || z < near) continue;
            const d = z - z0 - sl * j * H; r2 += Math.min(0.0025, d * d); if (d > top) top = d;
          }
          const rms = Math.sqrt(r2 / ok), y = (yc + 0.5) * H, want = e ? (big ? 0.75 : bike ? 0.68 : 0.62) : (big ? 0.6 : 0.42);
          // flat, near a plate's usual height, not far back from the end of the car, little of it hanging over a gap
          const sc = rms * 10 + Math.max(0, top - 0.02) * 6 + Math.abs(y - want) * (big ? 0.12 : 0.28) + Math.max(0, far - z0 - 0.05) * 0.5 + miss / n * 0.6 + Math.abs(sl0) * 0.12 + (form === 'S' ? 0.05 : 0);
          if (!best || sc < best.sc) best = { sc, form, y, z: z0 + Math.min(top, 0.05) + 0.006, sl, rms, top };
        }
      }
      if (best) res[e ? 'r' : 'f'] = [best.form, +best.y.toFixed(3), +((e ? -1 : 1) * best.z).toFixed(3), +(Math.atan(best.sl)).toFixed(3), +best.rms.toFixed(4), +best.top.toFixed(3), +best.sc.toFixed(2)];
    }
    out[key] = res;
    await new Promise((r) => setTimeout(r, 0));
  }
  return out;
}, [args.cars ? args.cars.split(',') : null, OWN]);
for (const [k, v] of Object.entries(fits)) console.log(k.padEnd(24), JSON.stringify(v));
if (!args.cars) {
  const row = (a) => (a ? JSON.stringify(a.slice(0, 4)) : 'null');
  writeFileSync(new URL('../../src/vehicles/PlateFits.js', import.meta.url), `// Where the number plates sit on each model (made by tools/dev/platefit.mjs - run it again, don't edit): f in front,
// r behind: [form, height, distance along the car, lean]. Form L is the long plate, S the two-line one, B a bike's.
export const PLATE_FITS = {
${Object.entries(fits).map(([k, v]) => `  ${k}: { f: ${row(v.f)}, r: ${row(v.r)} },`).join('\n')}
};
`);
}
await b.close();
