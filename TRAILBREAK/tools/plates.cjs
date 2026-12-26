// Where each car's number plates go (src/render/plateMounts.js): the flattest free place on the front and on the back of the
// finished car, its winch, bumpers and spare on it, near where a plate would be. Needs playwright (or playwright-core and a
// Chromium) and the game served (node server.js):
//   node tools/plates.cjs <baseUrl> [--look=<dir>] [car...]      (--look: pictures of the cars with their plates on)
// HAND: what the measuring cannot know (a recess made for the plate, a bar that would hide it), as limits: where to look
// { x: [from, to], y: [from, to] (of the plate's middle), short } on a car's front or rear.
const fs = require('fs'), path = require('path');
let chromium; try { ({ chromium } = require('playwright-core')); } catch { ({ chromium } = require('playwright')); }
const at = (y, o = {}) => ({ y: [y, y], y0: y, x: [o.x || 0, o.x || 0], x0: o.x || 0, short: 0, ...o, ...(o.x !== undefined ? { x: [o.x, o.x] } : {}) }), S = { short: 1 };
const HAND = {
  cruiser: { front: at(0.688), rear: at(0.93) }, prado: { front: at(0.752), rear: at(1.0) }, drover: { front: at(0.736), rear: at(1.01, { x: -0.485, ...S }) },
  shepherd: { front: at(0.57), rear: at(0.647) }, roxx: { front: at(0.6), rear: at(0.555) }, thar: { front: at(0.645), rear: at(0.62) }, wrangler: { front: at(0.608), rear: at(0.6) },
  bronco: { front: at(0.7), rear: at(0.66) }, gclass: { front: at(0.607), rear: at(0.47, S) }, bruiser: { front: at(0.77), rear: at(0.7) }, hauler: { front: at(0.555, S), rear: at(0.86) },
  trekker: { front: at(0.7), rear: at(0.64) }, gecko: { front: at(0.54), rear: at(0.703) }, ranger: { front: at(0.61), rear: at(0.655) }, mule: { front: at(0.66), rear: at(0.52, S) },
  rhino: { front: at(0.86), rear: at(0.84, S) }, hummer: { front: at(0.92, { x: 0.5 }), rear: at(0.8, { x: 0.25, ...S }) }, hummerev: { front: at(0.78), rear: at(0.71) },
  cybertruck: { front: at(0.585), rear: at(0.655, S) }, u8: { front: at(0.65, { x: 0.46 }), rear: at(0.62) },
  m4csl: { front: at(0.4725), rear: at(0.7885) }, amggt: { front: at(0.3), rear: at(0.455) }, c8: { front: at(0.34, S), rear: at(0.665, S) }, huracan: { front: at(0.37), rear: at(0.61) },
  r8: { front: at(0.39), rear: at(0.668) }, m3e30: { front: at(0.42), rear: at(0.605, S) }, nsx: { front: at(0.34, S), rear: at(0.4, S) }, p930: { front: at(0.26), rear: at(0.415) },
  r34: { front: at(0.39), rear: at(0.5, S) }, r35: { front: at(0.49), rear: at(0.655) }, rx7: { front: at(0.34), rear: at(0.435, S) }, senna: { front: at(0.4), rear: at(0.51) },
  sti: { front: at(0.42), rear: at(0.42) }, supra: { front: at(0.52), rear: at(0.6) },
};
// The plates a model came with (its maker's: 'GOY 4 LIFE', 'ANSARI-1'), as boxes [x0, y0, z0, x1, y1, z1]: whatever of the
// model lies whole inside one comes off where the car gets these.
const OWN = {
  shepherd: [[-0.25, 0.505, 2.3, 0.25, 0.634, 2.33, 'Plate'], [-0.25, 0.582, -2.37, 0.25, 0.711, -2.34, 'Plate']], roxx: [[-0.23, 0.535, 2.025, 0.23, 0.667, 2.045], [-0.23, 0.49, -2.102, 0.23, 0.62, -2.083]],
  wrangler: [[-0.25, 0.555, 1.93, 0.245, 0.66, 1.94]], r8: [[-0.15, 0.59, -2.02, 0.17, 0.745, -1.955]], p930: [[-0.23, 0.18, 1.92, 0.23, 0.33, 1.99, 'plate'], [-0.23, 0.335, -2.16, 0.23, 0.485, -2.13, 'plate']],
  drover: [[-0.17, 0.65, 2.23, 0.19, 0.822, 2.245], [-0.665, 0.923, -2.146, -0.305, 1.095, -2.135]], gecko: [[-0.23, 0.645, -1.845, 0.23, 0.762, -1.83]], nsx: [[-0.16, 0.255, 2.16, 0.155, 0.422, 2.18], [-0.16, 0.319, -2.22, 0.155, 0.485, -2.185]],
};
const OUT = path.join(__dirname, '..', 'src', 'render', 'plateMounts.js');
(async () => {
  const [base = 'http://127.0.0.1:3000/', ...rest] = process.argv.slice(2), look = rest.find((a) => a.startsWith('--look='))?.slice(7), only = rest.filter((a) => !a.startsWith('--'));
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 800, height: 600 } });
  p.on('pageerror', (e) => console.log('[pageerror]', e.message.slice(0, 300)));
  await p.goto(base); await p.waitForSelector('#solo', { timeout: 120000 });
  await p.evaluate(async () => {
    const THREE = await import('three'), { TruckModel } = await import('/src/render/TruckModel.js'), { truckSpec, TRUCK_IDS } = await import('/src/physics/trucks.js'), { loadTruckAsset } = await import('/src/render/TruckAssets.js');
    const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }), PX = 0.004, W = 600, H = 480, T = new THREE.WebGLRenderTarget(W, H, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const depth = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'varying float z; void main() { vec4 p = modelMatrix * vec4(position, 1.0); z = p.z; gl_Position = projectionMatrix * viewMatrix * p; }', fragmentShader: 'varying float z; void main() { gl_FragColor = vec4(z, 1.0, 0.0, 1.0); }' });
    window.PL = { ids: TRUCK_IDS, async car(id) { await loadTruckAsset(id); const m = new TruckModel(truckSpec(id), '#b9bcbd', { driver: false, plate: 'off' }); m.root.updateMatrixWorld(true); const G = new THREE.Group(); G.matrixAutoUpdate = false; G.matrix.copy(m.body.matrixWorld).invert(); G.add(m.root); G.updateMatrixWorld(true); m.G = G; return m; },     // (stood in the frame of its body, the plates'; the model's own plates off)
      /** How far out the car reaches (m along z) over a grid seen from ahead (way 1) or behind (-1); y from 0.12 up, x across the car. */
      map(m, way) { const s = new THREE.Scene(); s.add(m.G); s.overrideMaterial = depth; const y0 = 0.12, c = new THREE.OrthographicCamera(-W * PX / 2, W * PX / 2, y0 + H * PX, y0, 0.1, 6); c.position.set(0, 0, way * 5); c.rotation.y = way > 0 ? 0 : Math.PI;
        const hide = []; m.root.traverse((o) => { if (o.isMesh && (o.material.transparent && o.material.opacity < 0.9)) { hide.push([o, o.visible]); o.visible = false; } });
        const old = R.getClearColor(new THREE.Color()), oa = R.getClearAlpha(); R.setClearColor(0, 0); R.setRenderTarget(T); R.clear(); R.render(s, c); const buf = new Float32Array(W * H * 4); R.readRenderTargetPixels(T, 0, 0, W, H, buf); R.setRenderTarget(null); R.setClearColor(old, oa); for (const [o, v] of hide) o.visible = v;
        const D = new Float32Array(W * H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const q = 4 * (j * W + i), ii = way > 0 ? i : W - 1 - i; D[j * W + ii] = buf[q + 1] ? buf[q] * way : NaN; } return { D, y0 }; },
      find(m, way, want) { const { D, y0 } = this.map(m, way), at = (x, y) => D[Math.round((y - y0) / PX) * W + Math.round(x / PX + W / 2)]; let best = null;
        for (const short of want.short === undefined ? [0, 1] : [want.short]) { const [w, h] = short ? [0.343, 0.163] : [0.558, 0.118];
          for (let y = want.y[0]; y <= want.y[1]; y += 0.01) for (let x = want.x[0]; x <= want.x[1] + 1e-6; x += 0.02) {
            const P = []; let bare = 0, n = 0; for (let v = -h / 2; v <= h / 2 + 1e-6; v += h / 12) for (let u = -w / 2; u <= w / 2 + 1e-6; u += w / 28) { n++; const d = at(x + u, y + v); if (Number.isFinite(d)) P.push([u, v, d]); else bare++; }
            if (P.length < n * 0.6) continue;
            // (its lean from the outermost reach of each row: a plate rests on what stands out)
            const rows = new Map(); for (const [, v, d] of P) { const k = v.toFixed(3); rows.set(k, [...(rows.get(k) || []), d]); } const top = (a, q) => [...a].sort((m, n) => m - n)[Math.floor((a.length - 1) * q)], L = [...rows].map(([v, d]) => [+v, top(d, 0.9)]), mv = L.reduce((a, q) => a + q[0], 0) / L.length, md = L.reduce((a, q) => a + q[1], 0) / L.length; let sl = L.reduce((a, q) => a + (q[0] - mv) * (q[1] - md), 0) / (L.reduce((a, q) => a + (q[0] - mv) ** 2, 0) || 1); sl = Math.max(-0.35, Math.min(0.3, sl)); if (want.lean !== undefined) sl = -want.lean;
            const off = top(P.map(([, v, d]) => d - sl * v), 0.97); let gap = 0; for (const [, v, d] of P) gap += Math.max(0, Math.min(0.12, off + sl * v - d)); gap /= P.length;
            const cost = gap * 9 + bare / n * 1.2 + Math.abs(sl) * 0.35 + Math.abs(x - (want.x0 || 0)) * 0.35 + Math.abs(y - want.y0) * 0.7 + (short ? (want.shortCost ?? 0.06) : 0);
            if (!best || cost < best.cost) best = { cost, gap, x, y, z: (off + 0.0065) * way, tilt: -Math.atan(sl), short };
          } } return best; },
      async look(m, id, mounts, way) { const { MOUNTS } = await import('/src/render/plateMounts.js'), { makePlates } = await import('/src/render/Plates.js'); MOUNTS[id] = { ...MOUNTS[id], ...mounts }; const g = makePlates(id, way > 0 ? { emirate: 'dubai', code: 'K', number: '48207' } : { emirate: 'abudhabi', code: '20', number: '10234' }); m.body.add(g); const s = new THREE.Scene(); s.background = new THREE.Color(0x8fa3b5); s.add(new THREE.HemisphereLight(0xffffff, 0x8a8074, 2.4)); const l = new THREE.DirectionalLight(0xffffff, 2); l.position.set(2, 5, way * 6); s.add(l, m.G); const c = new THREE.PerspectiveCamera(24, 1.5, 0.1, 50), z0 = mounts[way > 0 ? 'front' : 'rear']?.[2] ?? way * 2.4; c.position.set(way * 1.3, 1.15, z0 + way * 4.2); c.lookAt(0, 0.72, z0); R.setSize(420, 280); R.setClearColor(0, 1); R.render(s, c); const u = R.domElement.toDataURL('image/jpeg', 0.9); m.body.remove(g); return u; } };
  });
  await p.evaluate(async (own) => { const { MOUNTS } = await import('/src/render/plateMounts.js'); for (const [id, b] of Object.entries(own)) (MOUNTS[id] ||= {}).own = b; }, OWN);
  const ids = only.length ? only : await p.evaluate(() => window.PL.ids), old = await p.evaluate(async () => ({ ...(await import('/src/render/plateMounts.js')).MOUNTS })), pics = [];
  for (const id of ids) {
    const r = await p.evaluate(async ([id, hand, look]) => {
      const m = await window.PL.car(id), road = m.spec.road, L = (await import('/src/render/TruckAssets.js')).truckAsset(id)?.layout || {}, o = {}, urls = [];
      for (const [k, way] of [['front', 1], ['rear', -1]]) { const h = hand?.[k]; if (h === null) { o[k] = null; continue; } const by = (way > 0 ? L.bumperF?.y : L.bumperR?.y) ?? 0.5;
        o[k] = window.PL.find(m, way, { x: [0, 0], y: way > 0 ? [Math.max(0.24, by - 0.16), by + 0.3] : [0.3, road ? 0.95 : 1.15], y0: way > 0 ? by + 0.04 : road ? 0.6 : 0.8, ...h }); }
      const f = (q) => q && [q.x, q.y, q.z, q.tilt, q.short, q.gap].map((v) => +v.toFixed(3)), M = { front: f(o.front), rear: f(o.rear) }; if (look) for (const way of [1, -1]) urls.push(await window.PL.look(m, id, M, way)); m.dispose?.(); return { M, cost: [o.front?.gap, o.rear?.gap], urls };
    }, [id, HAND[id], !!look]);
    old[id] = OWN[id] ? { ...r.M, own: OWN[id] } : r.M; console.log(id.padEnd(11), JSON.stringify(r.M), 'gaps', r.cost.map((v) => (v == null ? '-' : (v * 1000).toFixed(0) + ' mm')).join(' ')); if (look) pics.push([id, ...r.urls]);
  }
  fs.writeFileSync(OUT, `// Made by tools/plates.cjs: where each car's number plates go, front and rear: [x, y, z (m, design frame), how far its face leans back (rad), 1 for the short plate, how far the car's face falls back behind it (m)];\n// own: the boxes [x0, y0, z0, x1, y1, z1, (its material)] the plates its model came with lie in.\nexport const MOUNTS = {\n${Object.entries(old).map(([k, v]) => `  ${k}: ${JSON.stringify(v).replace(/"(\w+)":/g, '$1:').replace(/"/g, "'")},`).join('\n')}\n};\n`);
  if (look) { fs.mkdirSync(look, { recursive: true }); for (let i = 0; i < pics.length; i += 9) { const S = pics.slice(i, i + 9); await p.setViewportSize({ width: 6 * 300, height: Math.ceil(S.length / 3) * 216 }); await p.setContent(`<body style="margin:0;background:#222;color:#fff;font:12px sans-serif"><div style="display:grid;grid-template-columns:repeat(3,600px)">${S.map(([id, a, c]) => `<div style="height:216px"><div style="height:16px">${id}</div><img width=299 src="${a}"><img width=299 src="${c}"></div>`).join('')}</div>`); await p.waitForTimeout(200); await p.screenshot({ path: path.join(look, `plates-${i / 9}.png`) }); } }
  await b.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
