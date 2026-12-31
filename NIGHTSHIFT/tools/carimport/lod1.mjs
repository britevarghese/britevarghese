// The far version (lod1) of a vehicle model's body made again from its near one, in place. The importer's own was cut to a
// triangle count piece by piece, and a detailed car came out of it crumpled, its panels apart. Here:
//   1. what can't be seen from outside goes (looked at from 60 sides, through the windows too: engine, floor, linings)
//   2. the rest of each material is joined by place and simplified to within a set error, a centimetre or so: a third
//      of a pixel where the far version first shows
//   3. each corner keeps the normal of a real corner there, the one that fits its triangle; where there is a picture on
//      it, its place in the picture too
//   node tools/carimport/lod1.mjs [--error 0.012] [--max 17000] [--uv 0.5] model [model ...]
// (--uv: how much the picture on it counts; 0 for a model with a plain picture all in small pieces, kl_m800)
import { NodeIO, Accessor } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import path from 'path'; import fs from 'fs'; import { fileURLToPath } from 'url'; import { stampModels } from './stamp.mjs';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..'), dir = path.join(root, 'public/assets/models/cars'), manFile = path.join(root, 'public/assets/models/manifest.json');
const opt = { error: 0.012, max: 17000, uv: 0.5 }, ids = []; for (let i = 2; i < process.argv.length; i++) { const a = process.argv[i]; if (a.startsWith('--')) opt[a.slice(2)] = +process.argv[++i]; else ids.push(a); }
await MeshoptDecoder.ready; await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const done = {};

for (const id of ids) {
  const file = path.join(dir, id + '.glb'), doc = await io.read(file), R = doc.getRoot(), lods = ['lod0', 'lod1'].map((n) => R.listNodes().find((q) => q.getName() === n)), t0 = Date.now();
  if (!lods[1]) { console.log(id, 'has no far version'); continue; }
  const bike = lods[0].listChildren().some((c) => c.getName() === 'wheel_F') && !lods[0].listChildren().some((c) => c.getName() === 'wheel_RL');
  // everything of the near one but its wheels (they have their own), triangle by triangle
  const mats = new Map(); let before = 0;
  const wheelPart = (n) => { for (let p = n; p; p = p.getParentNode()) if (/^wheel_/.test(p.getName())) return true; return false; };
  lods[0].traverse((n) => { const me = n.getMesh(); if (!me || wheelPart(n)) return; const M = n.getWorldMatrix();
    for (const p of me.listPrimitives()) {
      const A = p.getAttribute('POSITION'), B = p.getAttribute('NORMAL'), C = p.getAttribute('TEXCOORD_0'), N = A.getCount(), I = p.getIndices()?.getArray() || Uint32Array.from({ length: N }, (_, i) => i), m = p.getMaterial();
      let g = mats.get(m); if (!g) mats.set(m, g = { P: [], N: [], T: [], I: [], tex: !!(m.getBaseColorTexture() || m.getEmissiveTexture()), any: !!(m.getMetallicRoughnessTexture() || m.getOcclusionTexture() || m.getNormalTexture()) /* (its shine and its shading come from a picture too: without a place in it a whole car's sides were read off one black point) */ });
      const b = g.P.length / 3, e = [];
      for (let i = 0; i < N; i++) {
        A.getElement(i, e); g.P.push(M[0] * e[0] + M[4] * e[1] + M[8] * e[2] + M[12], M[1] * e[0] + M[5] * e[1] + M[9] * e[2] + M[13], M[2] * e[0] + M[6] * e[1] + M[10] * e[2] + M[14]);
        if (B) { B.getElement(i, e); const x = M[0] * e[0] + M[4] * e[1] + M[8] * e[2], y = M[1] * e[0] + M[5] * e[1] + M[9] * e[2], z = M[2] * e[0] + M[6] * e[1] + M[10] * e[2], l = Math.hypot(x, y, z) || 1; g.N.push(x / l, y / l, z / l); } else g.N.push(0, 1, 0);
        if (C) { C.getElement(i, e); g.T.push(e[0], e[1]); } else g.T.push(0, 0);
      }
      for (let t = 0; t < I.length; t += 3) g.I.push(b + I[t], b + I[t + 1], b + I[t + 2]);
      before += I.length / 3;
    } });
  // 1. seen from outside: drawn small into a depth picture from all round, the glass left out so the seats behind it count
  const S = 420, seen = new Map([...mats].map(([m, g]) => [m, new Uint16Array(g.I.length / 3)])), list = [...mats], Z = new Float32Array(S * S), Q = new Int32Array(S * S), O = [];
  let lo = [9, 9, 9], hi = [-9, -9, -9]; for (const [, g] of list) for (let i = 0; i < g.P.length; i += 3) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], g.P[i + a]); hi[a] = Math.max(hi[a], g.P[i + a]); }
  const mid = lo.map((v, a) => (v + hi[a]) / 2), rad = Math.hypot(...lo.map((v, a) => hi[a] - v)) / 2, isGlass = (m) => /glass|window/i.test(m.getName()) || m.getAlphaMode() === 'BLEND';
  list.forEach(([, g], k) => { O[k] = k ? O[k - 1] + list[k - 1][1].I.length / 3 : 0; });
  const VIEWS = 60; for (let v = 0; v < VIEWS; v++) {
    // (from all round, from the ground's level up to overhead)
    const y = -0.08 + 1.05 * ((v + 0.5) / VIEWS), r = Math.sqrt(Math.max(0, 1 - y * y)), a = v * 2.39996, d = [Math.cos(a) * r, y, Math.sin(a) * r], ux = Math.hypot(d[0], d[2]) > 0.01 ? [-d[2], 0, d[0]] : [1, 0, 0], ul = Math.hypot(...ux), U = ux.map((q) => q / ul), W = [d[1] * U[2] - d[2] * U[1], d[2] * U[0] - d[0] * U[2], d[0] * U[1] - d[1] * U[0]], sc = S / 2 / rad;
    for (const pass of [0, 1]) { // the glass by itself against the rest, then the rest
      Z.fill(-1e9); Q.fill(-1);
      list.forEach(([m, g], k) => { if (pass === 1 && isGlass(m)) return; const P = g.P, I = g.I;
        for (let t = 0; t < I.length; t += 3) {
          const X = [], Y = [], D = []; for (let c = 0; c < 3; c++) { const i = I[t + c] * 3, px = P[i] - mid[0], py = P[i + 1] - mid[1], pz = P[i + 2] - mid[2]; X.push((px * U[0] + py * U[1] + pz * U[2]) * sc + S / 2); Y.push((px * W[0] + py * W[1] + pz * W[2]) * sc + S / 2); D.push(px * d[0] + py * d[1] + pz * d[2]); }
          const x0 = Math.max(0, Math.floor(Math.min(...X))), x1 = Math.min(S - 1, Math.ceil(Math.max(...X))), y0 = Math.max(0, Math.floor(Math.min(...Y))), y1 = Math.min(S - 1, Math.ceil(Math.max(...Y))), ar = (X[1] - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (Y[1] - Y[0]);
          if (Math.abs(ar) < 1e-9) continue; let any = false;
          for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const qx = x + 0.5, qy = y + 0.5, w1 = ((qx - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (qy - Y[0])) / ar, w2 = ((X[1] - X[0]) * (qy - Y[0]) - (qx - X[0]) * (Y[1] - Y[0])) / ar; if (w1 < 0 || w2 < 0 || w1 + w2 > 1) continue; any = true; const z = D[0] + (D[1] - D[0]) * w1 + (D[2] - D[0]) * w2, o = y * S + x; if (z > Z[o]) { Z[o] = z; Q[o] = O[k] + t / 3; } }
          if (!any) { const x = Math.floor((X[0] + X[1] + X[2]) / 3), y = Math.floor((Y[0] + Y[1] + Y[2]) / 3); if (x >= 0 && y >= 0 && x < S && y < S) { const o = y * S + x, z = (D[0] + D[1] + D[2]) / 3; if (z > Z[o]) { Z[o] = z; Q[o] = O[k] + t / 3; } } }
        } });
      for (let o = 0; o < S * S; o++) { const q = Q[o]; if (q < 0) continue; let k = list.length - 1; while (O[k] > q) k--; seen.get(list[k][0])[q - O[k]]++; }
    }
  }
  // 2. and 3.
  const made = []; let shown = 0;
  const run = (k) => { made.length = 0; let n = 0;
    for (const [m, g] of list) {
      const s = seen.get(m), at = new Map(), pid = new Uint32Array(g.P.length / 3), pos = [], of = [];
      for (let i = 0; i < pid.length; i++) { const key = `${Math.round(g.P[i * 3] * 2500)},${Math.round(g.P[i * 3 + 1] * 2500)},${Math.round(g.P[i * 3 + 2] * 2500)}`; let q = at.get(key); if (q === undefined) { at.set(key, q = pos.length / 3); pos.push(g.P[i * 3], g.P[i * 3 + 1], g.P[i * 3 + 2]); of.push([]); } pid[i] = q; of[q].push(i); }
      // (a triangle beside a seen one stays too: one hidden by a hair at this size of picture would leave a hole)
      const near = new Uint8Array(of.length); for (let t = 0; t < s.length; t++) if (s[t]) for (let c = 0; c < 3; c++) near[pid[g.I[t * 3 + c]]] = 1;
      const I = []; for (let t = 0; t < s.length; t++) { const a = pid[g.I[t * 3]], b = pid[g.I[t * 3 + 1]], c = pid[g.I[t * 3 + 2]]; if (a === b || b === c || a === c) continue; if (s[t] || near[a] + near[b] + near[c] === 3) I.push(a, b, c); }
      shown += I.length / 3; if (!I.length) continue;
      const inside = !bike && /interior|seat|leather|dash|engine|under|chass/i.test(m.getName()), err = opt.error * k * (inside ? 2.5 : bike ? 0.4 : 1);   // (a two-wheeler is all thin parts)
      if (g.tex && opt.uv > 0) { // (the picture on it mustn't slide: simplified corner by corner, the patches' seams kept, its places in the picture counting)
        const by = new Map(), id2 = new Uint32Array(pid.length), src = []; for (let i = 0; i < pid.length; i++) { const key = `${pid[i]}|${Math.round(g.T[i * 2] * 4096)}|${Math.round(g.T[i * 2 + 1] * 4096)}|${g.N.slice(i * 3, i * 3 + 3).map((v) => Math.round(v * 4))}`; let q = by.get(key); if (q === undefined) { by.set(key, q = src.length); src.push(i); } id2[i] = q; }
        const K = []; for (let t = 0; t < s.length; t++) { const a = pid[g.I[t * 3]], b = pid[g.I[t * 3 + 1]], c = pid[g.I[t * 3 + 2]]; if (a === b || b === c || a === c) continue; if (s[t] || near[a] + near[b] + near[c] === 3) K.push(id2[g.I[t * 3]], id2[g.I[t * 3 + 1]], id2[g.I[t * 3 + 2]]); }
        const P2 = Float32Array.from(src.flatMap((i) => pos.slice(pid[i] * 3, pid[i] * 3 + 3))), A2 = Float32Array.from(src.flatMap((i) => [g.T[i * 2], g.T[i * 2 + 1], g.N[i * 3], g.N[i * 3 + 1], g.N[i * 3 + 2]]));
        let u0 = 1e9, u1 = -1e9; for (const v of g.T) { u0 = Math.min(u0, v); u1 = Math.max(u1, v); } const uvW = opt.uv / Math.max(1, (u1 - u0) ** 2); // (a pattern laid over and over: where it lies matters little)
        const [J2] = MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(K), P2, 3, A2, 5, [uvW, uvW, 0.02, 0.02, 0.02], null, 0, err, bike ? ['ErrorAbsolute'] : ['ErrorAbsolute', 'Prune']);
        if (!J2.length) continue;
        const keep = new Map(), oP = [], oN = [], oT = [], oI = []; for (const q of J2) { let o = keep.get(q); if (o === undefined) { keep.set(q, o = oP.length / 3); const i = src[q]; oP.push(...pos.slice(pid[i] * 3, pid[i] * 3 + 3)); oN.push(...g.N.slice(i * 3, i * 3 + 3)); oT.push(g.T[i * 2], g.T[i * 2 + 1]); } oI.push(o); }
        made.push({ m, oP, oN, oT, oI, tex: true }); n += oI.length / 3; continue;
      }
      const P = Float32Array.from(pos), [J] = MeshoptSimplifier.simplify(Uint32Array.from(I), P, 3, 0, err, bike ? ['ErrorAbsolute'] : ['ErrorAbsolute', 'Prune']);
      if (!J.length) continue;
      // (the new triangles round each point: their normals, as long as they're large)
      const round = new Map(); for (let t = 0; t < J.length; t += 3) { const e = (a, b) => [0, 1, 2].map((c) => pos[b * 3 + c] - pos[a * 3 + c]), u = e(J[t], J[t + 1]), w = e(J[t], J[t + 2]), nn = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; for (let c = 0; c < 3; c++) { let L = round.get(J[t + c]); if (!L) round.set(J[t + c], L = []); L.push(nn); } }
      const keep = new Map(), oP = [], oN = [], oT = [], oI = [];
      for (let t = 0; t < J.length; t += 3) {
        const q = [J[t], J[t + 1], J[t + 2]], e = (a, b) => [0, 1, 2].map((c) => pos[b * 3 + c] - pos[a * 3 + c]), u = e(q[0], q[1]), w = e(q[0], q[2]), nn = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...nn); if (l < 1e-9) continue;
        const fit = (i) => (g.N[i * 3] * nn[0] + g.N[i * 3 + 1] * nn[1] + g.N[i * 3 + 2] * nn[2]) / l;
        const c = q.map((p) => { let b = of[p][0], bf = -9; for (const i of of[p]) { const x = fit(i); if (x > bf) { bf = x; b = i; } } return b; });
        // (a corner whose every normal looks away from its new, larger triangle takes the triangle's own)
        // (and one that looks more than some 20 degrees aside - a door's rolled edge, whose own small faces are gone - the mean of the large faces round it that lie as this one
        // does: the whole door was shaded from its edge, a smudge across every panel)
        for (let k2 = 0; k2 < 3; k2++) { const i = c[k2], f0 = fit(i), flat = f0 < 0.35; if (!flat && f0 < 0.94) { const m = [0, 0, 0]; for (const r of round.get(q[k2])) { const L = Math.hypot(...r); if (L > 1e-9 && (r[0] * nn[0] + r[1] * nn[1] + r[2] * nn[2]) / (L * l) > 0.8) { m[0] += r[0]; m[1] += r[1]; m[2] += r[2]; } } const L = Math.hypot(...m) || 1, v = m.map((z) => z / L), kk = `${q[k2]}~${v.map((z) => Math.round(z * 30))}`; let o = keep.get(kk); if (o === undefined) { keep.set(kk, o = oP.length / 3); oP.push(...pos.slice(q[k2] * 3, q[k2] * 3 + 3)); oN.push(...v); oT.push(g.T[i * 2], g.T[i * 2 + 1]); } oI.push(o); continue; }
          const key = flat ? `${i}/${t}` : i; let o = keep.get(key); if (o === undefined) { keep.set(key, o = oP.length / 3); oP.push(...pos.slice(pid[i] * 3, pid[i] * 3 + 3)); oN.push(...(flat ? nn.map((v) => v / l) : g.N.slice(i * 3, i * 3 + 3))); oT.push(g.T[i * 2], g.T[i * 2 + 1]); } oI.push(o); }
      }
      // (a paint whose shine and shading come from pictures: stretched over the few triangles left they're smears. Plain paint from here on; and never such a picture without a place in it)
      let m1 = m; if (g.any && !g.tex) { m1 = m.clone().setMetallicRoughnessTexture(null).setOcclusionTexture(null).setNormalTexture(null); if (m.getMetallicRoughnessTexture()) m1.setMetallicFactor(Math.min(0.35, m.getMetallicFactor())).setRoughnessFactor(Math.max(0.34, m.getRoughnessFactor())); }
      made.push({ m: m1, oP, oN, oT, oI, tex: g.tex }); n += oI.length / 3;
    } return n; };
  let k = 1, n = run(k); const seenN = shown; while (n > opt.max && k < 4) { k *= 1.3; n = run(k); }
  // in place of the far one's old body
  const old = lods[1].listChildren().filter((c) => !/^wheel_/.test(c.getName())); let was = 0; for (const o of old) o.traverse((q) => { for (const p of q.getMesh()?.listPrimitives() || []) was += (p.getIndices()?.getCount() || 0) / 3; });
  for (const o of old) { const all = []; o.traverse((q) => all.push(q)); for (const q of all.reverse()) q.dispose(); }
  const buf = R.listBuffers()[0], body = doc.createNode('body'); lods[1].addChild(body); const acc = (t, arr, norm = false) => doc.createAccessor().setType(t).setBuffer(buf).setNormalized(norm).setArray(arr);
  made.forEach((g, i) => { const p = doc.createPrimitive().setMaterial(g.m).setAttribute('POSITION', acc('VEC3', Float32Array.from(g.oP))).setAttribute('NORMAL', acc('VEC3', Float32Array.from(g.oN))).setIndices(acc('SCALAR', g.oP.length / 3 < 65535 ? Uint16Array.from(g.oI) : Uint32Array.from(g.oI))); if (g.tex) p.setAttribute('TEXCOORD_0', acc('VEC2', Float32Array.from(g.oT))); body.addChild(doc.createNode('body_' + i).setMesh(doc.createMesh().addPrimitive(p))); });
  for (const m of R.listMeshes()) if (m.listParents().every((q) => q.propertyType === 'Root')) m.dispose();
  for (const a of R.listAccessors()) if (a.listParents().every((q) => q.propertyType === 'Root')) a.dispose();
  R.getAsset().extras = { ...R.getAsset().extras, lod1: `made again within ${(opt.error * k * 1000).toFixed(0)} mm (tools/carimport/lod1.mjs)` };
  await io.write(file, doc);
  let wh = 0; for (const w of lods[1].listChildren()) if (/^wheel_/.test(w.getName())) w.traverse((q) => { for (const p of q.getMesh()?.listPrimitives() || []) wh += (p.getIndices()?.getCount() || 0) / 3; });
  done[id] = Math.round(n + wh);
  console.log(`${id}: ${before} triangles, ${seenN} seen from outside, ${n} within ${(opt.error * k * 1000).toFixed(0)} mm (was ${was}); wheels ${wh}; ${made.length} drawings; ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
// (read again only now, so that several of these can run side by side; the last one's stamps are for them all)
const lock = manFile + '.lock'; for (;;) { try { fs.mkdirSync(lock); break; } catch { await new Promise((r) => setTimeout(r, 50)); } }
const man = JSON.parse(fs.readFileSync(manFile, 'utf8')); for (const id in done) if (man.cars[id]?.tris) man.cars[id].tris.lod1 = done[id];
fs.writeFileSync(manFile, JSON.stringify(man, null, 2)); console.log('stamped', stampModels(root)); fs.rmdirSync(lock);
