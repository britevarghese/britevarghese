// Where each car's added parts go on its body (src/render/partMounts.js): the snorkel up its windscreen pillar, the light bar on
// the front edge of its roof, a scoop on its bonnet, a rack on its bed. Measured on the body as the game has it (rays at its
// triangles), in the body's own frame at stock height (m; +x its left, +z ahead). The snorkel's side is the truck's own
// (physics/trucks.js snorkelPos): measured on one side, the bodies being the same on both.
//
//   node server.js &   then   node tools/partmounts.cjs [http://127.0.0.1:8080] [car ...]      (needs playwright)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
// the pillar's foot and top where the glass misleads (a mirror stands before it, or its model has no edge there), looked at by hand
const PILLAR = {
  trekker: [[-0.8, 1.31, 1.09], [-0.735, 1.66, 0.55]], shepherd: [[-0.8, 1.3, 0.73], [-0.7, 1.78, 0.31]], gecko: [[-0.735, 1.04, 0.47], [-0.63, 1.48, 0.21]],
  gclass: [[-0.735, 1.27, 0.7], [-0.675, 1.79, 0.42]], mule: [[-0.7, 1.12, 0.25], [-0.7, 1.66, 0.16]], hummer: [[-1.06, 1.46, 0.74], [-1.06, 1.9, 0.68]],
};
/** The roof's front edge where the car has no roof, or no glass to tell it by: { z, hw, y }, or z alone. */
const BROW = { mule: { z: 0.165, hw: 0.56, y: [1.7, 1.7, 1.7, 1.7, 1.7] }, wrangler: { z: 0.03 }, rhino: { z: 1.44 } };
const [url = 'http://127.0.0.1:8080', ...only] = process.argv.slice(2), OUT = path.join(__dirname, '..', 'src', 'render', 'partMounts.js');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage(); p.setDefaultTimeout(170000);
  p.on('pageerror', (e) => console.log('PAGE', e.message));
  await p.route('**/blank.html', (r) => r.fulfill({ contentType: 'text/html', body: '<script type="importmap">{ "imports": { "three": "./vendor/three/three.module.js", "three/addons/": "./vendor/three/addons/" } }</script>' }));
  await p.goto(`${url}/blank.html`);
  const all = await p.evaluate(async ([only, by]) => {
    const { TruckModel } = await import('/src/render/TruckModel.js'), { truckSpec, TRUCK_IDS, TRUCKS } = await import('/src/physics/trucks.js'), { loadTruckAsset, truckAsset } = await import('/src/render/TruckAssets.js');
    const out = {}, r3 = (v) => Math.round(v * 1000) / 1000;
    for (const id of only.length ? only : TRUCK_IDS) {
      await loadTruckAsset(id);
      const asset = truckAsset(id); if (!asset) continue;                    // (a body the game draws itself: its parts' places are its own)
      const spec = truckSpec(id), L = asset.layout, m = new TruckModel(spec, '#888888', { driver: false, plate: 'off' }), tri = [], glass = [];
      // the body's own triangles, without what is added to it or moves
      for (const o of m.body.children) {
        if (!o.isMesh || !o.userData.role || o.name === 'shadow' || !o.geometry.attributes.position) continue;
        const P = o.geometry.attributes.position, I = o.geometry.index, n = I ? I.count : P.count, to = o.userData.role === 'screen' ? glass : null;
        for (let k = 0; k < n; k++) { const i = I ? I.getX(k) : k; tri.push(P.getX(i), P.getY(i), P.getZ(i)); if (to) to.push([P.getX(i), P.getY(i), P.getZ(i)]); }
      }
      const T = Float32Array.from(tri);
      /** The first surface met from (o) along axis a (0 x, 1 y, 2 z) going s (+1, -1): its place on that axis, or null. */
      const ray = (o, a, s) => {
        const u = (a + 1) % 3, v = (a + 2) % 3, pu = o[u], pv = o[v]; let best = null;
        for (let i = 0; i < T.length; i += 9) {
          const au = T[i + u], bu = T[i + 3 + u], cu = T[i + 6 + u]; if ((au < pu && bu < pu && cu < pu) || (au > pu && bu > pu && cu > pu)) continue;
          const av = T[i + v], bv = T[i + 3 + v], cv = T[i + 6 + v]; if ((av < pv && bv < pv && cv < pv) || (av > pv && bv > pv && cv > pv)) continue;
          const d = (bv - cv) * (au - cu) + (cu - bu) * (av - cv); if (Math.abs(d) < 1e-12) continue;
          const l1 = ((bv - cv) * (pu - cu) + (cu - bu) * (pv - cv)) / d, l2 = ((cv - av) * (pu - cu) + (au - cu) * (pv - cv)) / d, l3 = 1 - l1 - l2; if (l1 < 0 || l2 < 0 || l3 < 0) continue;
          const w = l1 * T[i + a] + l2 * T[i + 3 + a] + l3 * T[i + 6 + a]; if ((w - o[a]) * s < 0) continue;
          if (best === null || (w - best) * s < 0) best = w;
        }
        return best;
      };
      const down = (x, z) => ray([x, 9, z], 1, -1), side = (y, z) => ray([-9, y, z], 0, 1), M = (out[id] = {});
      const hood = (dz) => Math.max(...[-0.2, 0, 0.2].map((x) => down(x, spec.axles[0].z + dz) ?? 0)), roof = L.roofY ?? L.bbox[1][1];
      // ---- the windscreen's pillar on the passenger's side (-x), from the bonnet to the roof: a straight line through its glass's edge
      const med = (a) => { a = [...a].sort((q, w) => q - w); return a.length % 2 ? a[a.length >> 1] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2; };
      const ys = glass.map((g) => g[1]).sort((a, c) => a - c), y0 = ys[Math.floor(ys.length * 0.03)], y1 = ys[Math.floor(ys.length * 0.97)], edge = [];
      if (ys.length && !spec.road) for (let k = 0; k <= 6; k++) {
        const y = y0 + (y1 - y0) * (0.03 + 0.94 * k / 6), near = glass.filter((g) => Math.abs(g[1] - y) < 0.045 + 0.02 * (k === 0 || k === 6)); if (!near.length) continue;
        const [x, , z] = near.reduce((q, g) => (g[0] < q[0] ? g : q)), at = side(y, z - 0.03), o = at !== null && at > x - 0.09 && at < x + 0.03 ? at : x - 0.05;
        if (y > 0.6 * roof && -x > 0.45 && -x < L.half - 0.02) edge.push([o, y, z]);
      }
      let pillar = by.PILLAR[id] || null;
      if (!pillar && edge.length > 1) {
        const line = (k) => { const s = []; for (const a of edge) for (const c of edge) if (c[1] - a[1] > 0.05) s.push((c[k] - a[k]) / (c[1] - a[1])); const m1 = med(s); return [m1, med(edge.map((e) => e[k] - m1 * e[1]))]; };
        const X = line(0), Z = line(2), low = hood(-0.22) + 0.01, top = Math.max(...edge.map((e) => e[1])); pillar = [low, top].map((y) => [X[0] * y + X[1], y, Z[0] * y + Z[1]]);
      }
      if (pillar && !spec.road && !L.ownSnorkel) {
        // where it comes out of the wing: a hand below the bonnet's edge, a foot ahead of the pillar's foot
        const [foot, top] = pillar, y = Math.min(hood(-0.1), foot[1]) - 0.1, w = [0.4, 0.2].map((dz) => { const at = side(y, foot[2] + dz); return [r3(at !== null && at < -0.45 ? at : foot[0] - 0.04), r3(y), r3(foot[2] + dz)]; });
        M.snorkel = { wing: w, foot: foot.map(r3), top: top.map(r3) };
      }
      // ---- the roof's front edge, just behind the glass's top
      const zt = glass.filter((g) => Math.abs(g[0]) < 0.3).reduce((q, g) => (q && q[1] > g[1] ? q : g), null);
      if (!spec.road) {
        const z = by.BROW[id]?.z ?? (zt ? zt[2] : L.roofZ[1] + 0.04) - 0.09, mid = down(0, z) ?? roof; let hw = 0.2; while (hw < 0.66 && (down(hw + 0.06, z) ?? -1) > mid - 0.07 && (down(-hw - 0.06, z) ?? -1) > mid - 0.07) hw += 0.02;
        const ok = mid > 0.8 * roof; M.brow = by.BROW[id]?.y ? by.BROW[id] : (ok ? { z: r3(z), hw: r3(hw), y: [-1, -0.5, 0, 0.5, 1].map((k) => r3(down(k * hw, z) ?? mid)) } : undefined);
        // ---- the bonnet, along its middle over the front axle: [z, height]
        M.hood = [0.4, 0.1, -0.2].map((dz) => [r3(spec.axles[0].z + dz), r3(hood(dz))]);
      }
      // ---- a bed: the height of what is under a rack's feet, from its tail to the cab: [z, height]
      if (L.bedZ && L.bedRail) { const [a, c] = L.bedZ; M.bed = [0.06, 0.28, 0.5, 0.72, 0.94].map((k) => { const z = a + (c - a) * k; return [r3(z), r3(down(L.bedRail[0], z) ?? L.bedRail[1])]; }); }
      m.dispose();
    }
    return out;
  }, [only, { PILLAR, BROW }]);
  const line = (m) => Object.entries(m).filter(([, v]) => v).map(([k, v]) => `${k}: ${JSON.stringify(v).replace(/"(\w+)":/g, '$1:')}`).join(', ');
  if (only.length) for (const [id, m] of Object.entries(all)) console.log(`  ${id}: { ${line(m)} },`);
  else {
    fs.writeFileSync(OUT, `// Made by tools/partmounts.cjs: where the garage's parts go on each body (m, its own frame at stock height; +x its left, +z ahead).
// snorkel: where it leaves the wing (two points along it), the windscreen pillar's foot and top; brow: the roof's front edge
// (z, half the width it is level for, its height across that); hood: the bonnet's middle, [z, height]; bed: what is under a
// bed rack's feet, [z, height].
export const PART_MOUNTS = {
${Object.entries(all).filter(([, m]) => Object.keys(m).length).map(([id, m]) => `  ${id}: { ${line(m)} },`).join('\n')}
};
`);
    console.log(`${Object.keys(all).length} bodies measured: ${path.relative(process.cwd(), OUT)}`);
  }
  await b.close();
})().catch((e) => { console.log('FAIL', e.message.slice(0, 400)); process.exit(1); });
