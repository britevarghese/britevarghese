// The pictures of the shops as seen from far off (assets/world/shops/fronts.webp, drawn by kerala/ShopSigns.js): one room of each kind as Interiors.js builds it, taken straight on from the street and along its
// left-hand wall, 256 x 336 each, the two side by side, 4 kinds a row in the order of FRONTS. To be taken again when what's in the shops changes (world/ShopRooms.js).
//   node tools/dev/shopfronts.mjs --port N [--out public/assets/world/shops/fronts.webp]
import { writeFileSync } from 'node:fs';
import { launch } from './pw.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => { if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1]]); return acc; }, []));
const b = await launch(), p = await b.newPage({ viewport: { width: 320, height: 180 } }); p.setDefaultTimeout(180000); p.on('pageerror', (e) => console.log('!', e.message));
await p.addInitScript(`localStorage.clear(); localStorage.setItem('nightshift.settings', JSON.stringify({graphics:{quality:'low',detectedQuality:'low',backend:'webgl2',timeOfDay:'day',weather:'clear'},gameplay:{phoneTold:true}}))`);
await p.goto(`http://localhost:${args.port || 3000}/`); await p.waitForFunction(() => window.NIGHTSHIFT?.state.mode === 'menu'); await p.evaluate(() => { const G = window.NIGHTSHIFT; G.save.data.story.prologueOffered = true; G.play(); }); await p.waitForFunction(() => window.NIGHTSHIFT.state.mode === 'drive');
const url = await p.evaluate(async () => {
  const G = window.NIGHTSHIFT, W = G.world, I = G.interiors, R = G.rm.renderer, THREE = await import('three'), { FRONTS, shopOf } = await import('/src/kerala/ShopSigns.js'), { roomOf, fit } = await import('/src/world/StreetShops.js'), X = 98785, Z = 208436; R.setAnimationLoop(null); G.rm.render = () => {};
  G.player.place(X, Z, 0); for (let i = 0; i < 2500 && !(i > 60 && W.groundKnown(X, Z, 60)); i++) { G._update(1 / 30); await new Promise((r) => setTimeout(r, 5)); }
  const B = [...I.street.near(X, Z, 60)].sort((q, r) => q.d - r.d).find((s) => (fit(s.of), !s.shut && s.count <= 6)), first = {}; for (let i = 0; i < 192; i++) { const f = shopOf(i).front; first[f] ??= i; } I.street.update(0, G.camera);
  for (const m of [I.far.mat, I.far.floorMat]) { m.userData.u.uDay.value = 0.9; m.userData.u.uLamp.value = 0.3; } const { matteMaterial, shineMaterial } = await import('/src/world/Wares.js'); matteMaterial(true).color.setScalar(1.07); shineMaterial(true).color.setScalar(1.07 * 0.78); I.far.glow.color.setScalar(0.45);
  const w = 512, h = 672, rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, samples: 4 }), F = new Float32Array(w * h * 4), out = document.createElement('canvas'), one = document.createElement('canvas'); out.width = 2048; out.height = 336 * 6; one.width = w; one.height = h; const c = out.getContext('2d'), o = one.getContext('2d'), said = []; c.imageSmoothingQuality = 'high'; const px = o.createImageData(w, h);
  for (let f = 0; f < FRONTS.length - 2; f++) {
    const S = { ...B, of: { ...B.of, fitted: true, all: [] }, i: first[FRONTS[f]], wide: 3.2 + 2 * B.pw, hw: 1.65, depth: 6.2, count: 6, shut: false }; if (S.i === undefined) { said.push('no shop has ' + FRONTS[f]); continue; }
    const it = I._steps(...roomOf(S), {}); let q; while (!(q = it.next()).done); const g = q.value.group; g.traverse((m) => { if (m.isMesh) for (const k in I.far) if (m.material === I[k]) m.material = I.far[k]; }); const sc = new THREE.Scene(); sc.background = new THREE.Color(0x1a1a1a); sc.add(g); sc.updateMatrixWorld(true);
    const n = new THREE.Vector3(S.nx, 0, S.nz), inn = n.clone().negate(), left = new THREE.Vector3(0, 1, 0).cross(inn), at = new THREE.Vector3(S.x, S.of.floor + 1.175, S.z), cams = [];
    { const k = new THREE.OrthographicCamera(-1.6, 1.6, 1.175, -1.175, 2.1, 7); k.position.copy(at); k.lookAt(at.clone().add(inn)); cams.push(k); }
    { const k = new THREE.OrthographicCamera(-1.15, 1.15, 1.175, -1.175, 0, 1.6); k.position.copy(at).addScaledVector(inn, 1.15).addScaledVector(left, 0.2); k.lookAt(k.position.clone().add(left)); cams.push(k); }
    cams.forEach((k, j) => { k.updateMatrixWorld(true); R.setRenderTarget(rt); R.clear(); R.render(sc, k); R.readRenderTargetPixels(rt, 0, 0, w, h, F); R.setRenderTarget(null); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = ((h - 1 - y) * w + x) * 4, d = (y * w + x) * 4; for (let e = 0; e < 3; e++) { const v = Math.min(1, Math.max(0, F[a + e])); px.data[d + e] = 255 * (v < 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055); } px.data[d + 3] = 255; } o.putImageData(px, 0, 0); c.drawImage(one, (f % 4) * 512 + j * 256, Math.floor(f / 4) * 336, 256, 336); }); g.traverse((m) => { if (m.isMesh) m.geometry.dispose(); }); await new Promise((r) => setTimeout(r, 1));
  }
  return [out.toDataURL('image/webp', 0.88), said.join('; ')];
});
const file = args.out || 'public/assets/world/shops/fronts.webp', d = Buffer.from(url[0].split(',')[1], 'base64'); writeFileSync(file, d); console.log(`${file}: ${(d.length / 1024).toFixed(0)} KB${url[1] ? '; ' + url[1] : ''}`); await b.close();
