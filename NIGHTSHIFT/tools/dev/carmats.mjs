// What each car model is made of, as it is seen: every material drawn in a flat colour of its own from eight sides
// and above, its share of the car's visible pixels counted (glass left out in a second pass, so what is behind a
// window is not taken for bodywork), with its colour, metalness, roughness and maps. For telling which material is
// the body paint, the lamps, the rims, the tyres - an importer's names are not to be trusted.
//   node tools/dev/carmats.mjs --port N [--only id,id] [--min 0.4] [--json FILE]
import fs from 'node:fs';
import { launch } from './pw.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => { if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1]]); return acc; }, []));
const port = args.port || 3000, min = +(args.min || 0.4);
const man = JSON.parse(fs.readFileSync(new URL('../../public/assets/models/manifest.json', import.meta.url)));
const ids = args.only ? args.only.split(',') : Object.keys(man.cars).filter((k) => man.cars[k].imported);
const b = await launch(); const p = await b.newPage({ viewport: { width: 640, height: 360 } });
p.on('pageerror', (e) => console.log('[pageerror]', e.message));
await p.addInitScript(`localStorage.clear(); localStorage.setItem('nightshift.settings', JSON.stringify({graphics:{quality:'veryLow',detectedQuality:'veryLow',backend:'webgl2'}}))`);
await p.goto(`http://localhost:${port}/`);
await p.waitForFunction(() => window.NIGHTSHIFT && window.NIGHTSHIFT.state.mode === 'menu', null, { timeout: 300000 });
await p.evaluate(async () => {
  const THREE = await import('three'), G = window.NIGHTSHIFT;
  G.rm.renderer.setAnimationLoop(null); G.rm.render = () => {};
  const N = 420, R = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true }); R.setSize(N, N); R.outputColorSpace = THREE.LinearSRGBColorSpace;
  const px = new Uint8Array(N * N * 4), gl = R.getContext();
  window.__mats = async (file) => {
    const g = await G.assets.loadGLTF(`/assets/models/${file}`, 1), lod = g.scene.getObjectByName('lod0') || g.scene;
    const sc = new THREE.Scene(); sc.background = new THREE.Color(0, 0, 0); sc.add(lod);
    lod.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(lod), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
    const mats = [], flat = [], orig = [];
    lod.traverse((o) => { if (!o.isMesh || !o.visible) return; const ms = [].concat(o.material); orig.push([o, o.material]); o.material = ms.map((m) => { let i = mats.indexOf(m); if (i < 0) { i = mats.length; mats.push(m); flat.push(new THREE.MeshBasicMaterial({ color: new THREE.Color(((i + 1) & 255) / 255, ((i + 1) >> 8) / 255, 1 / 255), side: THREE.DoubleSide, toneMapped: false })); } return flat[i]; }); if (!Array.isArray(orig.at(-1)[1])) o.material = o.material[0]; });
    const clear = mats.map((m) => m.transparent && m.opacity < 0.7);
    const L = Math.max(s.x, s.y, s.z) * 0.56, cam = new THREE.OrthographicCamera(-L, L, L, -L, 0.01, 60);
    const count = [mats.map(() => 0), mats.map(() => 0)], ys = mats.map(() => [0, 0]);
    for (const pass of [0, 1]) {
      flat.forEach((f, i) => { f.visible = !(pass && clear[i]); });
      for (const [az, el] of [[0, 8], [45, 14], [90, 8], [135, 14], [180, 8], [225, 14], [270, 8], [315, 14], [0, 89]]) {
        const a = az * Math.PI / 180, e = el * Math.PI / 180;
        cam.position.set(c.x + Math.sin(a) * Math.cos(e) * 20, c.y + Math.sin(e) * 20, c.z + Math.cos(a) * Math.cos(e) * 20); cam.lookAt(c); R.render(sc, cam);
        gl.readPixels(0, 0, N, N, gl.RGBA, gl.UNSIGNED_BYTE, px);
        for (let i = 0; i < px.length; i += 4) { const id = px[i] + (px[i + 1] << 8) - 1; if (id >= 0 && id < mats.length) count[pass][id]++; }
      }
    }
    for (const [o, m] of orig) o.material = m;
    const tot = count.map((q) => q.reduce((x, y) => x + y, 0) || 1);
    return mats.map((m, i) => ({ name: m.name, seen: +(count[0][i] / tot[0] * 100).toFixed(2), bare: +(count[1][i] / tot[1] * 100).toFixed(2), col: m.color?.getHexString(), metal: +(m.metalness ?? 0).toFixed(2), rough: +(m.roughness ?? 1).toFixed(2), op: m.transparent ? +m.opacity.toFixed(2) : 1, cc: m.clearcoat || 0, map: !!m.map, nrm: !!m.normalMap, emis: m.emissive && m.emissive.getHex() ? m.emissive.getHexString() : '' })).sort((x, y) => y.seen - x.seen);
  };
});
const all = {};
for (const id of ids) {
  const r = await p.evaluate((f) => window.__mats(f), man.cars[id].file).catch((e) => ({ err: e.message.slice(0, 200) }));
  all[id] = r;
  if (r.err) { console.log(`== ${id}: ${r.err}`); continue; }
  console.log(`== ${id} (${man.cars[id].name}): ${r.length} materials`);
  for (const m of r) if (m.seen >= min || m.bare >= min) console.log(`   ${m.name.padEnd(30)} ${String(m.seen).padStart(6)}% ${String(m.bare).padStart(6)}%  #${m.col} m${m.metal} r${m.rough}${m.op < 1 ? ' op' + m.op : ''}${m.cc ? ' cc' + m.cc : ''}${m.map ? ' map' : ''}${m.nrm ? ' nrm' : ''}${m.emis ? ' emis#' + m.emis : ''}`);
}
if (args.json) fs.writeFileSync(args.json, JSON.stringify(all, null, 1));
await b.close();
