// The cars of the traffic on the highways (src/game/Traffic.js, render/TrafficView.js): the game's own car models made plain, all of
// a car one mesh with its colours in its corners (and which of it is paint, glass, a headlamp or a tail lamp), at two
// sizes: some six thousand triangles near, seven hundred far. Needs playwright, the game served (node server.js), and
// meshoptimizer's simplifier (MIT: npm pack meshoptimizer), whose folder is given:
//   node tools/trafficcars.cjs <baseUrl> <meshoptimizer folder> [id...]    -> public/assets/traffic/<id>.bin, cars.json
const fs = require('fs'), path = require('path'); let chromium; try { ({ chromium } = require('playwright-core')); } catch { ({ chromium } = require('playwright')); }
const CARS = ['prado', 'drover', 'roxx', 'sti', 'm3e30', 'hauler', 'bruiser', 'nsx', 'gclass', 'rhino'], out = path.join(__dirname, '..', 'public', 'assets', 'traffic');
(async () => {
  const [base, mo, ...only] = process.argv.slice(2), { MeshoptSimplifier: S } = await import(path.resolve(mo, 'meshopt_simplifier.js')); await S.ready; fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage(); p.on('pageerror', (e) => console.log('[page]', e.message)); await p.goto(base); await p.waitForTimeout(2500);
  const list = fs.existsSync(path.join(out, 'cars.json')) ? JSON.parse(fs.readFileSync(path.join(out, 'cars.json'))) : {};
  for (const id of only.length ? only : CARS) {
    const R = await p.evaluate(async (id) => {
      const THREE = await import('three'), { truckSpec } = await import('/src/physics/trucks.js'), { loadTruckAsset } = await import('/src/render/TruckAssets.js'), { TruckModel } = await import('/src/render/TruckModel.js'); await loadTruckAsset(id);
      const spec = truckSpec(id), m = new TruckModel(spec, 0x808080, { driver: 'nobody' }); { const { Vehicle } = await import('/src/physics/Vehicle.js'), { SURFACES, SURFACE } = await import('/src/physics/Surfaces.js'), flat = { height: () => 0, terrain: () => 0, surfaceAt: () => SURFACES[SURFACE.ROAD], surfaceId: () => SURFACE.ROAD, water: () => -1e9, treesNear: (x, z, r, o) => { o.length = 0; return o; } }, v = new Vehicle(spec); v.place(flat, 0, 0, 0); for (let i = 0; i < 1000; i++) v.step({ throttle: 0, brake: 0, steer: 0, handbrake: 1 }, flat); m.updateWheels([0, 1, 2, 3].map((i) => v.wheelState(i)), 0.016); window.__up = v.pos.y; } m.root.updateMatrixWorld(true);
      const pics = new Map(), pixels = (t) => { const im = t?.image; if (!im || !(im.width > 0)) return null; if (!pics.has(t)) { const c = document.createElement('canvas'), w = c.width = Math.min(512, im.width), h = c.height = Math.min(512, im.height), x = c.getContext('2d', { willReadFrequently: true }); try { x.drawImage(im, 0, 0, w, h); pics.set(t, { w, h, d: x.getImageData(0, 0, w, h).data, flip: t.flipY }); } catch { pics.set(t, null); } } return pics.get(t); };
      const P = [], N = [], C = [], K = [], v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3(), c = new THREE.Color(), lamps = new Set(m.lampMats), tails = new Set([...(m.tailMats || []), m.brakeMat]); let skipped = 0;
      m.root.traverse((o) => {
        if (!o.isMesh || !o.geometry?.attributes.position) return; let q = o; while (q) { if (!q.visible) return; q = q.parent; } if (o.isSkinnedMesh) { skipped++; return; }
        // (the wheels: one mesh, four places)
        const places = o.isInstancedMesh ? Array.from({ length: o.count }, (_, i) => { const a = new THREE.Matrix4(); o.getMatrixAt(i, a); return a.premultiply(o.matrixWorld); }) : [o.matrixWorld];
        const g = o.geometry, mats = Array.isArray(o.material) ? o.material : [o.material], groups = g.groups.length ? g.groups : [{ start: 0, count: g.index ? g.index.count : g.attributes.position.count, materialIndex: 0 }], pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv, ca = g.attributes.color;
        for (const at of places) { nm.getNormalMatrix(at); const turned = at.determinant() < 0; for (const G of groups) {
          const mt = mats[G.materialIndex] || mats[0]; if (!mt || mt.colorWrite === false || mt.visible === false || mt.isShadowMaterial || (mt.transparent && mt.opacity < 0.02)) continue;
          const role = o.userData.role, kind = mt === m.paint || role === 'paint' ? 1 : lamps.has(mt) || /^head/.test(role || '') ? 3 : tails.has(mt) || role === 'tail' ? 4 : /glass|screen|window/.test(role || '') || (mt.transparent && mt.opacity < 0.8) || mt.transmission > 0 ? 2 : 0, pic = kind === 0 ? pixels(mt.map) : null;
          for (let i = G.start; i < G.start + Math.min(G.count, (g.index ? g.index.count : pa.count) - G.start); i++) {
            const r = (i - G.start) % 3, ii = turned && r ? i + (r === 1 ? 1 : -1) : i, k = g.index ? g.index.getX(ii) : ii; v.fromBufferAttribute(pa, k).applyMatrix4(at); P.push(v.x, v.y, v.z); if (na) n.fromBufferAttribute(na, k).applyMatrix3(nm).normalize(); N.push(n.x, n.y, n.z);
            c.copy(mt.color || new THREE.Color(0.2, 0.2, 0.2)); if (ca && mt.vertexColors) c.multiply(new THREE.Color(ca.getX(k), ca.getY(k), ca.getZ(k)));
            if (pic && ua) { const fr = (t) => t - Math.floor(t), x = Math.min(pic.w - 1, Math.floor(fr(ua.getX(k)) * pic.w)), y = Math.min(pic.h - 1, Math.floor((pic.flip ? 1 - fr(ua.getY(k)) : fr(ua.getY(k))) * pic.h)), a = (y * pic.w + x) * 4; c.multiply(new THREE.Color().setRGB(pic.d[a] / 255, pic.d[a + 1] / 255, pic.d[a + 2] / 255, THREE.SRGBColorSpace)); }
            C.push(kind === 1 ? 1 : c.r, kind === 1 ? 1 : c.g, kind === 1 ? 1 : c.b); K.push(kind);
          }
        } }
      });
      // (as text, a piece at a time: a list of a million numbers is more than the browser hands over)
      const text = (A) => { const u = new Uint8Array(new Float32Array(A).buffer); let t = ''; for (let i = 0; i < u.length; i += 24573) t += btoa(String.fromCharCode(...u.subarray(i, i + 24573))); return t; }; window.__car = { P: text(P), N: text(N), C: text(C), K: text(K) };
      const h = spec.hull[0]; return { size: Object.fromEntries(Object.entries(window.__car).map(([k, t]) => [k, t.length])), skipped, l: h.h[2], w: h.h[0], up: window.__up, h: spec.roofY, mass: spec.mass, name: id };
    }, id);
    for (const k of ['P', 'N', 'C', 'K']) { let t = ''; for (let i = 0; i < R.size[k]; i += 8e6) t += await p.evaluate(([k, i]) => window.__car[k].slice(i, i + 8e6), [k, i]); const u = Buffer.from(t, 'base64'); R[k] = new Float32Array(u.buffer, u.byteOffset, u.length / 4); }
    // what can be seen of it from outside, from forty ways round: its seats, its engine and the insides of its panels go (glass counts as shut)
    { const n = R.K.length / 3, seen = new Uint8Array(n), Z = 420, zb = new Float32Array(Z * Z), id = new Int32Array(Z * Z), P = R.P; let box = 0; for (let i = 0; i < P.length; i++) box = Math.max(box, Math.abs(P[i])); const k = Z / 2 / (box * 1.45);
      for (let d = 0; d < 40; d++) { const el = [-0.12, 0.1, 0.35, 0.75, 1.35][d % 5], az = Math.floor(d / 5) / 8 * Math.PI * 2 + (d % 5) * 0.3, f = [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)], r = [Math.cos(az), 0, -Math.sin(az)], u = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]]; zb.fill(-1e9); id.fill(-1);
        for (let t = 0; t < n; t++) { const X = [], Y = [], D = []; for (let c = 0; c < 3; c++) { const o = (t * 3 + c) * 3, x = P[o], y = P[o + 1], z = P[o + 2]; X.push((x * r[0] + y * r[1] + z * r[2]) * k + Z / 2); Y.push((x * u[0] + y * u[1] + z * u[2]) * k + Z / 2); D.push(x * f[0] + y * f[1] + z * f[2]); }
          const x0 = Math.max(0, Math.floor(Math.min(...X))), x1 = Math.min(Z - 1, Math.ceil(Math.max(...X))), y0 = Math.max(0, Math.floor(Math.min(...Y))), y1 = Math.min(Z - 1, Math.ceil(Math.max(...Y))), a = (X[1] - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (Y[1] - Y[0]); if (Math.abs(a) < 1e-9) continue;
          for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const w1 = ((x + 0.5 - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (y + 0.5 - Y[0])) / a, w2 = ((X[1] - X[0]) * (y + 0.5 - Y[0]) - (x + 0.5 - X[0]) * (Y[1] - Y[0])) / a; if (w1 < 0 || w2 < 0 || w1 + w2 > 1) continue; const z = D[0] + (D[1] - D[0]) * w1 + (D[2] - D[0]) * w2, q = y * Z + x; if (z > zb[q]) { zb[q] = z; id[q] = t; } } }
        for (const t of id) if (t >= 0) seen[t] = 1; }
      let m = 0; for (let t = 0; t < n; t++) if (seen[t]) { for (let c = 0; c < 9; c++) { R.P[m * 9 + c] = R.P[t * 9 + c]; R.N[m * 9 + c] = R.N[t * 9 + c]; R.C[m * 9 + c] = R.C[t * 9 + c]; } for (let c = 0; c < 3; c++) R.K[m * 3 + c] = R.K[t * 3 + c]; m++; } R.seen = m; R.K = R.K.subarray(0, m * 3); }
    // corners at one place with one look made one
    const T = R.K.length, map = new Map(), idx = new Uint32Array(T), pos = [], att = [], kind = [], q = (x, s) => Math.round(x * s);
    for (let i = 0; i < T; i++) { const k = [q(R.P[i * 3], 700), q(R.P[i * 3 + 1], 700), q(R.P[i * 3 + 2], 700), q(R.N[i * 3], 5), q(R.N[i * 3 + 1], 5), q(R.N[i * 3 + 2], 5), R.K[i], q(R.C[i * 3], 12), q(R.C[i * 3 + 1], 12), q(R.C[i * 3 + 2], 12)].join(); let j = map.get(k); if (j === undefined) { j = pos.length / 3; map.set(k, j); pos.push(R.P[i * 3], R.P[i * 3 + 1], R.P[i * 3 + 2]); att.push(R.N[i * 3], R.N[i * 3 + 1], R.N[i * 3 + 2], R.C[i * 3], R.C[i * 3 + 1], R.C[i * 3 + 2], R.K[i] === 1 ? 1 : 0, R.K[i] === 2 ? 1 : 0, R.K[i] > 2 ? 1 : 0); kind.push(R.K[i]); } idx[i] = j; }
    const pf = new Float32Array(pos), af = new Float32Array(att), n = kind.length, W = [0.5, 0.5, 0.5, 0.3, 0.3, 0.3, 1, 1, 1.4], levels = [];
    for (const [tris, err] of [[11000, 0.02], [900, 0.2]]) {
      let [I] = S.simplifyWithAttributes(idx, pf, 3, af, 9, W, null, tris * 3, err, ['Prune']); if (I.length > tris * 3.6) { [I] = S.simplifySloppy ? S.simplifySloppy(I, pf, 3, null, tris * 3, err * 2) : [I]; }
      const use = new Map(), out = []; for (const i of I) { if (!use.has(i)) use.set(i, use.size); out.push(use.get(i)); }
      const V = use.size, buf = Buffer.alloc(V * 12), at = [...use.keys()]; at.forEach((i, j) => { for (let c = 0; c < 3; c++) buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(pf[i * 3 + c] * 8000))), j * 12 + c * 2); const o = j * 12 + 6; const nl = Math.hypot(af[i * 9], af[i * 9 + 1], af[i * 9 + 2]), nn = nl > 0.2 ? [0, 1, 2].map((c) => Math.round(af[i * 9 + c] / nl * 127)) : [0, 127, 0]; buf.writeInt8(nn[0], o); buf.writeInt8(nn[1], o + 1); buf.writeInt8(nn[2], o + 2); const rgb = [3, 4, 5].map((c) => Math.sqrt(Math.max(0, Math.min(1, af[i * 9 + c])))); const q = Math.round(rgb[0] * 31) << 11 | Math.round(rgb[1] * 63) << 5 | Math.round(rgb[2] * 31); buf[o + 3] = q >> 8; buf[o + 4] = kind[i]; buf[o + 5] = q & 255; });
      levels.push({ V, I: out, buf });
    }
    const head = Buffer.alloc(16); levels.forEach((L, i) => { head.writeUInt32LE(L.V, i * 8); head.writeUInt32LE(L.I.length, i * 8 + 4); }); const parts = [head]; for (const L of levels) { const ib = Buffer.alloc(Math.ceil(L.I.length * 2 / 4) * 4); L.I.forEach((v, i) => ib.writeUInt16LE(v, i * 2)); parts.push(L.buf, ib); }
    const file = Buffer.concat(parts); fs.writeFileSync(path.join(out, `${id}.bin`), file); list[id] = { l: +R.l.toFixed(2), w: +R.w.toFixed(2), up: +R.up.toFixed(3), h: +R.h.toFixed(2), mass: R.mass }; fs.writeFileSync(path.join(out, 'cars.json'), JSON.stringify(list, null, 1) + '\n');
    console.log(id, `${R.seen} triangles to be seen, ${n} corners -> ${levels.map((L) => `${L.I.length / 3} (${L.V})`).join(', ')}; ${(file.length / 1024).toFixed(0)} kB`, R.skipped ? `left out ${R.skipped}` : '', `kinds ${[0, 1, 2, 3, 4].map((k) => kind.filter((x) => x === k).length)}`);
  }
  await b.close();
})().catch((e) => { console.error(e.message.slice(0, 600)); process.exit(1); });
