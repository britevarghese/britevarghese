// The glass in each car's door mirrors and its rear-view mirror, measured from its model: its outline, for the picture drawn in it (render/Mirrors.js)
// to be exactly the glass's own shape. From behind the car rays are sent at the mirror on a fine grid; the largest smooth piece
// they meet is the glass, whatever its material is called. Written into the car's layout (public/assets/trucks/<id>.json,
// interior.mirrors[].glass: { l, r } and interior.rearView.glass, points on its rim, m, in the body's frame).
//
//   node server.js &   node tools/mirrorglass.cjs [ids] [--write]
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, '../public/assets/trucks/'), write = process.argv.includes('--write'), ids = (process.argv[2] || '').startsWith('--') || !process.argv[2] ? null : process.argv[2].split(',');

// (in the page) the glass of one mirror, its middle about c: side 1 the left, -1 the right, 0 the rear-view mirror
const measure = ({ c, s }) => {
  const inner = s === 0; if (inner) s = 1;
  const m = window.view.model, V = m.root.position.constructor, tris = [], a = new V(), box = inner ? [0.2, 0.09, 0.1] : [0.24, 0.24, 0.16], cx = c[0] * s;
  m.root.updateMatrixWorld(true); const inv = m.body.matrixWorld.clone().invert();
  const ours = new Set(m.mirrors ? m.mirrors.list.map((q) => q.mesh) : []);
  m.body.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh || ours.has(o) || ours.has(o.parent)) return;
    const mats = [].concat(o.material), see = mats.every((q) => q.transparent && q.opacity < 0.6 || q.transmission > 0); if (see) return;
    const g = o.geometry, p = g.attributes.position, ix = g.index, M = inv.clone().multiply(o.matrixWorld), n = ix ? ix.count : p.count;
    for (let i = 0; i < n; i += 3) {
      const t = []; let near = false;
      for (let k = 0; k < 3; k++) { const j = ix ? ix.getX(i + k) : i + k; a.fromBufferAttribute(p, j).applyMatrix4(M); t.push(a.x, a.y, a.z); }
      for (let k = 0; k < 3; k++) if (Math.abs(t[k * 3] - cx) < box[0] && Math.abs(t[k * 3 + 1] - c[1]) < box[1] && Math.abs(t[k * 3 + 2] - c[2]) < box[2]) near = true;
      if (near) tris.push(t);
    }
  });
  const S = 0.004, W = 100, H = 84, hit = new Array(W * H).fill(null);
  for (const t of tris) {
    // (seen from behind, along +z: each triangle over the grid cells it covers, the nearest kept)
    const x = [t[0], t[3], t[6]], y = [t[1], t[4], t[7]], z = [t[2], t[5], t[8]], d = (y[1] - y[2]) * (x[0] - x[2]) + (x[2] - x[1]) * (y[0] - y[2]); if (Math.abs(d) < 1e-12) continue;
    const e1 = [x[1] - x[0], y[1] - y[0], z[1] - z[0]], e2 = [x[2] - x[0], y[2] - y[0], z[2] - z[0]]; let N = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const l = Math.hypot(...N) || 1; N = N.map((q) => q / l * (N[2] > 0 ? -1 : 1));
    const g = (v, o, n) => Math.max(0, Math.min(n - 1, Math.round((v - o) / S + n / 2)));
    for (let i = g(Math.min(...x), cx, W); i <= g(Math.max(...x), cx, W); i++) for (let j = g(Math.min(...y), c[1], H); j <= g(Math.max(...y), c[1], H); j++) {
      const px = cx + (i - W / 2) * S, py = c[1] + (j - H / 2) * S, u = ((y[1] - y[2]) * (px - x[2]) + (x[2] - x[1]) * (py - y[2])) / d, v = ((y[2] - y[0]) * (px - x[2]) + (x[0] - x[2]) * (py - y[2])) / d; if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
      const pz = u * z[0] + v * z[1] + (1 - u - v) * z[2], q = hit[j * W + i]; if (Math.abs(pz - c[2]) < box[2] && (!q || pz < q.z)) hit[j * W + i] = { x: px, y: py, z: pz, n: N };
    }
  }
  // the smooth pieces: neighbours with the same slope and no step between them; the largest that faces the back
  const seen = new Uint8Array(W * H); const all = [];
  for (let k0 = 0; k0 < W * H; k0++) {
    if (seen[k0] || !hit[k0] || hit[k0].n[2] > -0.75) continue;
    const Q = [k0], piece = []; seen[k0] = 1;
    while (Q.length) {
      const k = Q.pop(), h = hit[k], i = k % W; piece.push(k);
      for (const [d, ok] of [[1, i < W - 1], [-1, i > 0], [W, k < W * (H - 1)], [-W, k >= W]]) {
        const q = k + d, b = ok && hit[q]; if (!b || seen[q]) continue;
        const e = Math.abs((b.x - h.x) * h.n[0] + (b.y - h.y) * h.n[1] + (b.z - h.z) * h.n[2]);
        if (b.n[0] * h.n[0] + b.n[1] * h.n[1] + b.n[2] * h.n[2] > 0.9965 && e < 0.0012) { seen[q] = 1; Q.push(q); }
      }
    }
    all.push(piece);
  }
  all.sort((p, q) => q.length - p.length); if (!all[0] || all[0].length < 60) return { cells: all[0]?.length, near: tris.length };
  // its plane, and its rim: the hull of its cells, thinned to what matters
  const rimOf = (best) => {
  const P = best.map((k) => hit[k]), mean = (f) => P.reduce((q, h) => q + f(h), 0) / P.length, mx = mean((h) => h.x), my = mean((h) => h.y), mz = mean((h) => h.z), n = [0, 1, 2].map((i) => mean((h) => h.n[i])), nl = Math.hypot(...n); n.forEach((q, i) => { n[i] = q / nl; });
  const pts = P.map((h) => [h.x, h.y]).sort((p, q) => p[0] - q[0] || p[1] - q[1]), cr = (o, p, q) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]), half = (L) => { const h = []; for (const p of L) { while (h.length > 1 && cr(h[h.length - 2], h[h.length - 1], p) <= 1e-9) h.pop(); h.push(p); } h.pop(); return h; };
  let hull = [...half(pts), ...half([...pts].reverse())];
  const area = (h) => Math.abs(h.reduce((q, p, i) => { const r = h[(i + 1) % h.length]; return q + p[0] * r[1] - r[0] * p[1]; }, 0) / 2);
  while (hull.length > 20) { let w = 0, wa = 1e9; for (let i = 0; i < hull.length; i++) { const t = Math.abs(cr(hull[(i + hull.length - 1) % hull.length], hull[i], hull[(i + 1) % hull.length])); if (t < wa) { wa = t; w = i; } } hull.splice(w, 1); }
  const fill = P.length * S * S / area(hull), flat = Math.max(...P.map((h) => Math.abs((h.x - mx) * n[0] + (h.y - my) * n[1] + (h.z - mz) * n[2])));
  // (the cells' middles: the rim is half a cell further out; each back on the glass where the nearest cell has it, and off it
  // towards the back by as much as its middle bulges, for the picture to lie over it all. A frame round a glass in pieces: its inside)
  const out = fill < 0.8 ? -0.008 : S * 0.4, up = Math.min(0.004, flat) + 0.0015;
  const rim = hull.map(([x, y]) => { const l = Math.hypot(x - mx, y - my) || 1; let z = mz, b = 1e9; for (const h of P) { const d = (h.x - x) ** 2 + (h.y - y) ** 2; if (d < b) { b = d; z = h.z; } } return [x + (x - mx) / l * out + n[0] * up, y + (y - my) / l * out + n[1] * up, z + n[2] * up].map((v) => +v.toFixed(4)); });
  return { rim, cells: best.length, fill: +fill.toFixed(2), w: +(Math.max(...rim.map((p) => p[0])) - Math.min(...rim.map((p) => p[0]))).toFixed(3), h: +(Math.max(...rim.map((p) => p[1])) - Math.min(...rim.map((p) => p[1]))).toFixed(3), n: n.map((v) => +v.toFixed(2)), bow: +(flat * 1000).toFixed(1), others: all.slice(0, 3).map((q) => q.length) };
  };
  // (the largest is now and then the frame: the next one, if it is a whole glass)
  const first = rimOf(all[0]); if (first.fill >= 0.8) return first;
  for (const q of all.slice(1, 4)) if (q.length > (inner ? 150 : 350)) { const r = rimOf(q); if (r.fill >= 0.85) return r; }
  return first;
};

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 320, height: 200 } }); p.setDefaultTimeout(90000);
  const list = ids || fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
  for (const id of list) {
    const file = `${DIR}${id}.json`, text = fs.readFileSync(file, 'utf8'), J = JSON.parse(text), I = J.interior || J.layout?.interior || J, G = I.mirrors; if (!G) { console.log(id, 'has no mirrors'); continue; }
    await p.goto(`http://127.0.0.1:${process.env.PORT || 8931}/trucks.html?truck=${id}`); await p.waitForFunction(() => window.__ready === true);
    let done = false;
    for (const g of G) {
      if (g.arm) { console.log(id, 'its housing is the game\'s own'); continue; }
      const out = {}; for (const s of g.one ? [1] : [1, -1]) { const r = await p.evaluate(measure, { c: g.c, s }); console.log(id.padEnd(10), s > 0 ? 'left ' : 'right', r.rim ? `${r.w} x ${r.h} m (was ${g.w} x ${g.h}), ${r.rim.length} points, fills ${r.fill}, faces ${r.n}, bowed ${r.bow} mm, pieces ${r.others}` : `none found: ${JSON.stringify(r)}`); if (r.rim) out[s > 0 ? 'l' : 'r'] = r.rim; }
      if (out.l || out.r) { g.glass = out; done = true; }
    }
    if (I.rearView && !I.rearView.arm && !I.rearView.set) { const r = await p.evaluate(measure, { c: I.rearView.c, s: 0 }); console.log(id.padEnd(10), 'inside', r.rim ? `${r.w} x ${r.h} m (was ${I.rearView.w} x ${I.rearView.h}), ${r.rim.length} points, fills ${r.fill}, faces ${r.n}, bowed ${r.bow} mm, pieces ${r.others}` : `none found: ${JSON.stringify(r)}`); if (r.rim) { I.rearView.glass = r.rim; done = true; } }
    if (done && write) fs.writeFileSync(file, JSON.stringify(J, null, /^\{\n/.test(text) ? 1 : 0) + (text.endsWith('\n') ? '\n' : ''));
  }
  await b.close();
})();
