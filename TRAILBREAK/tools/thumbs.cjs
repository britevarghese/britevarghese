// The showroom's cards: a picture of each car in the showroom (ui/ShowroomStage.js), from the front three-quarters,
// in a colour it's known in. Needs playwright-core and a Chromium (WebGL); the game served (node server.js):
//   node tools/thumbs.cjs <baseUrl> <chromium> [id...]     -> public/assets/thumbs/<id>.webp
// and the drivers' (game/Drivers.js), head and shoulders:
//   node tools/thumbs.cjs <baseUrl> <chromium> drivers     -> public/assets/thumbs/drivers/<id>.webp
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright-core');
const PAINT = {
  m4csl: '#5d6166', amggt: '#d6bf2a', c8: '#b8191b', huracan: '#e8711c', r8: '#1d4fbf', m3e30: '#e6e4dc', nsx: '#a80f19', p930: '#161616',
  r34: '#2a4fb2', r35: '#d8dadc', rx7: '#b81a1a', senna: '#d0471b', sti: '#1f3e8c', supra: '#c7c9cb', gclass: '#1d1d1e',
  thar: '#b5532c', roxx: '#e6e6e2', wrangler: '#2d6a3e', shepherd: '#55625f', bronco: '#2b5f8a', hummer: '#9a8a63', hummerev: '#e2e2df', cybertruck: '#b8bcc1', mule: '#4f5a34',
  ranger: '#3f5a3a', bruiser: '#a81c1c', hauler: '#2f3b54', trekker: '#3b4046', gecko: '#c2ae66', drover: '#8a8d91', cruiser: '#e9e7e1', prado: '#b9bcbd', rhino: '#d29f24', u8: '#2f4a5c',
};
(async () => {
  const [base, exe, ...only] = process.argv.slice(2);
  const ids = only[0] === 'drivers' ? [] : only.length ? only : Object.keys(PAINT);
  const out = path.join(__dirname, '..', 'public', 'assets', 'thumbs');
  const browser = await chromium.launch({ executablePath: exe, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.goto(base);
  await page.waitForTimeout(1500);
  await page.evaluate(async () => {
    const { GaragePreview } = await import('/src/ui/GaragePreview.js');
    const c = document.createElement('canvas');
    c.style.cssText = 'position:fixed;left:0;top:0;width:640px;height:360px;z-index:99';
    document.body.appendChild(c);
    window.__thumb = new GaragePreview(c, { showroom: true });
  });
  for (const id of ids) {
    const url = await page.evaluate(async ([id, paint]) => {
      const { truckSpec } = await import('/src/physics/trucks.js');
      const { loadTruckAsset } = await import('/src/render/TruckAssets.js');
      await loadTruckAsset(id);
      const p = window.__thumb;
      p.show(truckSpec(id), paint); p.fit();
      // (it draws nothing till its shaders are ready)
      while (p.warming) await new Promise((r) => setTimeout(r, 50));
      p.spin = false; p.yaw = 0.72; p.pitch = 0.12; p.dirty = true;
      p.frame(0);
      return p.canvas.toDataURL('image/webp', 0.86);
    }, [id, PAINT[id]]);
    fs.writeFileSync(path.join(out, `${id}.webp`), Buffer.from(url.split(',')[1], 'base64'));
    console.log(id, Math.round(url.length * 0.75 / 1024), 'KB');
  }
  if (only[0] === 'drivers') {
    const got = await page.evaluate(async () => {
      const T = await import('three'), { RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js').catch(() => ({}));
      const { DRIVER_IDS } = await import('/src/game/Drivers.js'), { loadDriverAssets } = await import('/src/render/DriverAssets.js');
      const c = document.createElement('canvas'), r = new T.WebGLRenderer({ canvas: c, antialias: true, preserveDrawingBuffer: true }), scene = new T.Scene(), cam = new T.PerspectiveCamera(15, 0.8, 0.1, 20), out = {};
      r.setSize(480, 600, false); r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
      if (RoomEnvironment) { scene.environment = new T.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.55; }
      // (outdoors, late in the day: the sun from the side, the sky's light, the woods out of focus behind)
      const g = document.createElement('canvas'); g.width = 48; g.height = 60; const q = g.getContext('2d'), f = q.createLinearGradient(0, 0, 0, 60);
      for (const [k, v] of [[0, '#aebfcb'], [0.42, '#8d9c94'], [0.6, '#5f6f58'], [1, '#39412f']]) f.addColorStop(k, v);
      q.fillStyle = f; q.fillRect(0, 0, 48, 60); const bg = new T.CanvasTexture(g); bg.colorSpace = T.SRGBColorSpace; scene.background = bg;
      const key = new T.DirectionalLight(0xffe2bd, 3.1); key.position.set(1.6, 2.4, 2.2); const rim = new T.DirectionalLight(0xcfe0ff, 1.6); rim.position.set(-2, 2.2, -1.6); scene.add(key, rim, new T.HemisphereLight(0xcddcf0, 0x5a5040, 0.9));
      for (const id of DRIVER_IDS) {
        const A = await loadDriverAssets(id), m = A.man, B = {}, box = new T.Box3().setFromObject(m), k = A.build.tall / (box.max.y - box.min.y), v = new T.Vector3();
        m.traverse((o) => { o.frustumCulled = false; if (o.isBone) B[o.name.replace(/_\d+$/, '')] ||= o; if (o.morphTargetInfluences) o.morphTargetInfluences[0] = A.build.square ? 0.04 : 0.2; });
        // (the arms hanging by the sides)
        for (const [S, sd] of [['Left', 1], ['Right', -1]]) { const b = B[S + 'Arm'], down = A.build.square ? 0.6 : 1.25, w = b.getWorldQuaternion(new T.Quaternion()).premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), -sd * down)); b.quaternion.copy(b.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(w)); }
        m.scale.multiplyScalar(k); scene.add(m); m.updateMatrixWorld(true);
        const e = B.LeftEye.getWorldPosition(v).clone(); e.x = 0;
        cam.position.set(0.5, e.y + 0.04, e.z + 1.62); cam.lookAt(0, e.y - 0.04, e.z - 0.05); r.render(scene, cam);
        const s = document.createElement('canvas'); s.width = 160; s.height = 200; const x = s.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, 160, 200);
        out[id] = s.toDataURL('image/webp', 0.88); scene.remove(m);
      }
      return out;
    });
    fs.mkdirSync(path.join(out, 'drivers'), { recursive: true });
    for (const [id, url] of Object.entries(got)) { fs.writeFileSync(path.join(out, 'drivers', `${id}.webp`), Buffer.from(url.split(',')[1], 'base64')); console.log(id, (url.length * 0.75 / 1024).toFixed(1), 'KB'); }
  }
  await browser.close();
})();
