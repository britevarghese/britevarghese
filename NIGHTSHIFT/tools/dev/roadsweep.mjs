// Every road on the map: all 11,386 tiles (or some), each built on its own and every lane, junction turn and service
// road in it gone over as roadscan.mjs does, several pages at a time. What it looks for, for each tile a line of JSON:
//   kinks  steps and sharp bends in the surface a wheel touches (sampled every 0.5 m; the second difference)
//   solid  something solid standing on a lane, a turn or a service road
//   steep  a slope over 30 % held for 4 m
//   wet    a road lying under the water
//   low    a bridge less than 3.4 m above a road passing under it
//   ends   the heights roads leave the tile at (compared with the next tile's by the report)
//   err    the build failed, or a height that isn't a number
// Trees are left out (a tile's planting is a third of its time) but for one tile in --trees N: their trunks on a road.
//   node tools/dev/roadsweep.mjs --port N --out sweep.jsonl [--pages 4] [--list 'tx,tz;tx,tz' | --tiles 300 [--seed 1] | --file tiles.txt] [--minutes 9]
//     (it goes on from what --out already holds; --minutes: stops there, to be run again)
//   node tools/dev/roadsweep.mjs --report sweep.jsonl [--against older.jsonl] [--top 20] [--what kinks|solid|steep|wet|low|ends]
import fs from 'node:fs';
import { launch } from './pw.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => { if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1]]); return acc; }, []));
const read = (f) => { const M = new Map(); for (const l of fs.readFileSync(f, 'utf8').split('\n')) if (l) { try { const r = JSON.parse(l); M.set(r.t, r); } catch {} } return M; };

if (args.report) {
  let A = read(args.report); const B = args.against ? read(args.against) : null, top = +(args.top || 20);
  if (B) A = new Map([...A].filter(([k]) => B.has(k)));   // (the tiles both have)
  // one place, however many lanes and turns run over it: the worst of what lies within 6 m
  const places = (list) => { const G = new Map(), out = []; for (const q of [...list].sort((a, b) => Math.abs(b.w) - Math.abs(a.w))) { const cx = Math.floor(q.x / 6), cz = Math.floor(q.z / 6); let near = false; for (let a = -1; a <= 1 && !near; a++) for (let b = -1; b <= 1 && !near; b++) near = (G.get(`${cx + a},${cz + b}`) || []).some((o) => Math.hypot(o.x - q.x, o.z - q.z) < 6); if (near) continue; const k = `${cx},${cz}`; if (!G.has(k)) G.set(k, []); G.get(k).push(q); out.push(q); } return out; };
  const sum = (M) => {
    const s = { tiles: M.size, km: 0, err: [], kinks: [], solid: [], steep: [], wet: [], low: [], ends: [], trees: [], treeKm: 0 }, E = new Map();
    for (const r of M.values()) {
      if (r.err) s.err.push(`${r.t}: ${r.err}`); s.km += r.km || 0; if (r.trees) s.treeKm += r.km || 0;
      for (const k of ['kinks', 'solid', 'steep', 'wet', 'low', 'trees']) s[k].push(...places(r[k] || []).map((q) => ({ ...q, t: r.t })));
      for (const q of r.ends || []) { const k = `${q.a}${q.l}:${Math.round(q.p)}`; for (const kk of [k, `${q.a}${q.l}:${Math.round(q.p) + 1}`, `${q.a}${q.l}:${Math.round(q.p) - 1}`]) for (const o of E.get(kk) || []) if (o.t !== r.t && o.cls === q.cls && Math.abs(o.p - q.p) < 0.6) { const w = o.y - q.y; if (Math.abs(w) > 0.05) s.ends.push({ w: +w.toFixed(2), x: q.a === 'x' ? -q.l * 2000 : -q.p, z: q.a === 'x' ? q.p : q.l * 2000, cls: q.cls, t: r.t }); s.crossings = (s.crossings || 0) + 1; } if (!E.has(k)) E.set(k, []); E.get(k).push({ ...q, t: r.t }); }
    }
    for (const k of ['kinks', 'solid', 'steep', 'wet', 'low', 'ends']) s[k].sort((a, b) => Math.abs(b.w) - Math.abs(a.w));
    return s;
  };
  const line = (s) => { const n = (v) => s.kinks.filter((q) => Math.abs(q.w) > v).length; return `${s.tiles} tiles, ${s.km.toFixed(0)} km · steps over 12/20/30/50 cm ${n(0.12)}/${n(0.2)}/${n(0.3)}/${n(0.5)}, worst ${s.kinks[0]?.w ?? 0} · solid on a road ${s.solid.length} · steep ${s.steep.length} · under water ${s.wet.length} · low bridges ${s.low.length} · ends apart ${s.ends.length} of ${s.crossings || 0} · trees ${s.trees.length} in ${s.treeKm.toFixed(0)} km · errors ${s.err.length}`; };
  const S = sum(A); if (B) console.log('before:', line(sum(new Map([...B].filter(([k]) => A.has(k)))))); console.log(B ? 'after: ' : '', line(S));
  const by = (L, f) => Object.entries(L.reduce((m, q) => { const k = f(q); m[k] = (m[k] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => `${k} ${v}`).join(', ');
  for (const k of args.what === 'sum' ? [] : args.what ? [args.what] : ['kinks', 'solid', 'steep', 'wet', 'low', 'ends', 'trees']) {
    const L = k === 'kinks' ? S.kinks.filter((q) => Math.abs(q.w) > 0.2) : S[k]; if (!L.length) continue;
    console.log(`\n${k}${k === 'kinks' ? ' over 20 cm' : ''}: ${L.length} · ${by(L, (q) => q.what || 'cls ' + q.cls)}`);
    for (const q of L.slice(0, top)) console.log('  ', JSON.stringify(q));
  }
  for (const e of S.err.slice(0, top)) console.log('error', e);
  process.exit(0);
}

const port = args.port || 3311, out = args.out, pages = +(args.pages || 4), until = Date.now() + (+(args.minutes || 1e6)) * 60000, treesN = +(args.trees || 0);
if (!out) { console.error('--out FILE'); process.exit(2); }
const done = fs.existsSync(out) ? read(out) : new Map();
const b = await launch();
let queue = null, n = 0, km = 0; const t0 = Date.now();

// (the world's builder alone, in a bare page: no renderer, cars or people - a page of the whole game took 2.6 GB)
const BARE = `<!doctype html><script type="importmap">{"imports":{"three":"/vendor/three/three.module.js","three/webgpu":"/vendor/three/three.webgpu.js","three/tsl":"/vendor/three/three.tsl.js","three/addons/":"/vendor/three/addons/"}}</script><body>`;
const setup = async () => {
  const THREE = await import('three'), { KeralaWorld } = await import('/src/kerala/KeralaWorld.js'), { Materials } = await import('/src/renderer/Materials.js'), { PRESETS } = await import('/src/core/QualityManager.js'), { Path } = await import('/src/traffic/LaneGraph.js');
  const W = new KeralaWorld(), preset = { ...PRESETS.veryLow, streetLights: 0 }; await W.loadIndex(); W.initVisuals(new THREE.Scene(), new Materials(preset), preset);
  // (as many buildings as at medium quality and up; no planting)
  const opts = W._opts.bind(W); let withTrees = false; W._opts = () => ({ ...opts(), maxBuildings: 9000, ...(withTrees ? {} : { trees: null, palms: 0 }) });
  const { decodeLine: dec0 } = await import('/src/kerala/KeralaTile.js'), dec = (l) => dec0(l, 0);
  const V = await import('/src/kerala/Valley.js').catch(() => null);   // (the hill rivers' own surface; not there before 1.19)
  window.__tile = async (tx, tz, trees, next) => {
    withTrees = trees; const T0 = performance.now(), R = { t: `${tx},${tz}`, km: 0, kinks: [], solid: [], steep: [], wet: [], low: [], ends: [] };
    for (const [k, t] of [...W.tiles]) if (k !== R.t) W._unloadTile(k, t);
    W.job = null;
    if (next) W.fetchTile(next[0], next[1]);   // (the next one on its way meanwhile)
    await W.fetchTile(tx, tz); const t = W.tiles.get(R.t); if (!t) return { ...R, err: 'no tile' };
    t._due = () => false;
    try { const it = W._buildSteps(t); while (!it.next().done); } catch (e) { W._unloadTile(R.t, t); return { ...R, err: (e.stack || e.message).split('\n').slice(0, 3).join(' < ') }; }
    // the water's surface as drawn: lakes, rivers and the sea by their outlines, canals and streams by their lines
    const polys = [];
    for (const [k, rr] of t.data.w || []) { if (t._valley?.has(rr)) continue; const D = rr.map((l) => dec(l)); if (D[0].length < 3) continue; let y = k === 9 ? 0 : t.waterLevel, lo = Infinity, b = [1e9, -1e9, 1e9, -1e9]; for (const [e, n] of D[0]) { lo = Math.min(lo, t._h0At(e, n)); b = [Math.min(b[0], e), Math.max(b[1], e), Math.min(b[2], n), Math.max(b[3], n)]; } if (k !== 9 && lo >= 4) y = lo - 0.4; y = t._pondY?.get(rr) ?? y; polys.push({ D, y, b }); }
    const water = (e, n) => {
      let y = V && t._vw ? V.valleyAt(t._vw, e, n) : -Infinity;
      for (const P of polys) { if (P.y <= y || e < P.b[0] || e > P.b[1] || n < P.b[2] || n > P.b[3]) continue; let c = false; for (const R of P.D) for (let i = 0, j = R.length - 1; i < R.length; j = i++) if ((R[i][1] > n) !== (R[j][1] > n) && e < ((R[j][0] - R[i][0]) * (n - R[i][1])) / (R[j][1] - R[i][1]) + R[i][0]) c = !c; if (c) y = P.y; }
      if (t._cnG) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const L = t._cnG.get(((Math.floor(e / 20) + a) * 1000 + Math.floor(n / 20) + b) | 0); if (L) for (let j = 0; j < L.length; j += 6) { const dx = L[j + 2] - L[j], dz = L[j + 3] - L[j + 1], k = ((e - L[j]) * dx + (n - L[j + 1]) * dz) / (dx * dx + dz * dz || 1); if (k >= 0 && k <= 1 && Math.hypot(L[j] + dx * k - e, L[j + 1] + dz * k - n) < L[j + 4]) y = Math.max(y, t._wwY(e, n, L[j + 5] | 0)); } }
      return y;
    };
    const tmp = {}, q = [], r2 = (v) => +v.toFixed(2), r1 = (v) => +v.toFixed(1);
    const flat = (x, z, y) => W.groundHeight(x, z, y) - (t._bg ? t.bumpAt(x, z) : 0);
    let nan = 0;
    const scan = (path, what, cls, deck, from, turn, own) => {
      const ys = [], at = [], len = path.length; let lastHit = -99, lastLow = -99, lastWet = -99;
      for (let s = 0; s <= len; s += 0.5) {
        path.sample(s, tmp); const x = tmp.x, z = tmp.z, e = -x - t.E0, nn = z - t.N0; at.push([x, z]);
        if (e < 1 || nn < 1 || e > 1999 || nn > 1999) { ys.push(NaN); continue; }
        const yp = ys.length ? ys[ys.length - 1] : NaN, yo = own ? t._profileAt(own.surf, e, nn, 6) : -Infinity, y0 = yo > -1e9 ? yo + 0.1 : !turn && !deck ? -1e4 : yp === yp ? yp + 0.02 : from ?? 1e4, y = flat(x, z, y0);
        if (y !== y) nan++;
        ys.push(y);
        // (a service road's last metre and a half: it may stop at a wall)
        if (s > lastHit + 12 && !(cls === 8 && (s < 1.5 || s > len - 1.5))) for (const c of W.collision.query(x - 1, z - 1, x + 1, z + 1, q)) {
          if (c.off || c.h < y + 0.5) continue;
          const m = turn ? 0.5 : 0.8, lx = (x - c.cx) * c.cos - (z - c.cz) * c.sin, lz = (x - c.cx) * c.sin + (z - c.cz) * c.cos, gx = m - Math.max(0, Math.abs(lx) - c.hx), gz = m - Math.max(0, Math.abs(lz) - c.hz);
          if (gx > 0 && gz > 0 && (gx < m || gz < m || true)) { lastHit = s; R.solid.push({ w: r2(Math.min(gx + Math.max(0, c.hx - Math.abs(lx)), gz + Math.max(0, c.hz - Math.abs(lz)))), x: r1(x), z: r1(z), what: `${c.kind}${turn ? ' on a turn' : ''}`, cls, s: r1(s), of: r1(len), hx: r2(c.hx), hz: r2(c.hz), h: r1(Math.min(99, c.h - y)), a: r2(Math.atan2(tmp.dx, tmp.dz)) }); break; }
        }
        // (a bridge above: the surface asked from high up)
        if (!turn && !deck && s > lastLow + 12) { const yt = flat(x, z, 1e4); if (yt > y + 0.5 && yt < y + 3.4) { lastLow = s; R.low.push({ w: r2(yt - y), x: r1(x), z: r1(z), cls, what, s: r1(s), of: r1(len) }); } }
        if (s > lastWet + 20) { const w = water(e, nn); if (w > y + 0.05) { lastWet = s; R.wet.push({ w: r2(w - y), x: r1(x), z: r1(z), cls, what }); } }
      }
      R.km += len / 1000;
      const near = (i) => r1(Math.min(i * 0.5, len - i * 0.5));
      let last = -99;
      for (let i = 1; i < ys.length - 1; i++) {
        const d = ys[i + 1] - 2 * ys[i] + ys[i - 1]; if (!(Math.abs(d) > 0.12)) continue;
        // (one place: the worst within 3 m)
        const g = { w: r2(d), x: r1(at[i][0]), z: r1(at[i][1]), what, cls, end: near(i), of: r1(len), y: r1(ys[i]), g0: r2(((ys[i - 1] - ys[Math.max(0, i - 7)]) / (Math.min(i - 1, 6) * 0.5 || 1)) || 0), g1: r2(((ys[Math.min(ys.length - 1, i + 7)] - ys[i + 1]) / (Math.min(ys.length - 2 - i, 6) * 0.5 || 1)) || 0), ...(deck ? { deck: 1 } : {}) };
        if (i - last <= 6 && R.kinks.length) { if (Math.abs(d) > Math.abs(R.kinks[R.kinks.length - 1].w)) R.kinks[R.kinks.length - 1] = g; } else R.kinks.push(g);
        last = i;
      }
      for (let i = 0, on = -99; i + 8 < ys.length; i += 2) { const g = (ys[i + 8] - ys[i]) / 4; if (Math.abs(g) > 0.3 && i > on + 24) { on = i; R.steep.push({ w: r2(g), x: r1(at[i + 4][0]), z: r1(at[i + 4][1]), cls, what, end: near(i + 4), of: r1(len) }); } }
      const ye = ys[ys.length - 1]; return ye === ye ? ye + 0.02 : undefined;
    };
    // (the level a car on it has: the lane's own road's, found by where they run)
    const nearest = (r, e, n) => { let b = 1e9; for (let i = 1; i < r.pts.length; i++) { const [ae, an] = r.pts[i - 1], de = r.pts[i][0] - ae, dn = r.pts[i][1] - an, u = Math.max(0, Math.min(1, ((e - ae) * de + (n - an) * dn) / (de * de + dn * dn || 1))); b = Math.min(b, Math.hypot(ae + de * u - e, an + dn * u - n)); } return b; };
    const boxes = new Map(), road = (l) => {
      const q = [0.1, 0.3, 0.5, 0.7, 0.9].map((k) => { l.sample(l.length * k, tmp); return [-tmp.x - t.E0, tmp.z - t.N0]; }); let best = null, bd = 1e9;
      for (const r of t.roads) { if (r.cls !== l.edge.cls || !r.surf || r.name !== l.edge.name) continue; let B = boxes.get(r); if (!B) { B = [1e9, 1e9, -1e9, -1e9]; for (const [e, n] of r.pts) { B[0] = Math.min(B[0], e); B[1] = Math.min(B[1], n); B[2] = Math.max(B[2], e); B[3] = Math.max(B[3], n); } boxes.set(r, B); }
        if (q[2][0] < B[0] - 12 || q[2][1] < B[1] - 12 || q[2][0] > B[2] + 12 || q[2][1] > B[3] + 12) continue; const d = q.reduce((a, [e, n]) => a + nearest(r, e, n), 0); if (d < bd) { bd = d; best = r; } }
      return bd < 60 ? best : null;
    };
    const L = W.lanes.lanesNear(-(t.E0 + 1000), t.N0 + 1000, 0, 1500).filter((l) => l.edge), END = new Map(); let turns = 0;
    for (const l of L) END.set(l, scan(l, 'lane', l.edge.cls, l.deck, undefined, false, road(l)));
    for (const l of L) for (const c of l.next || []) if (c.kind === 'connector' && !c.dead && c.turn !== 'uturn') { turns++; scan(c, `turn ${c.turn}`, l.edge.cls, l.deck, END.get(l), true); }
    for (const r of t.roads) if (r.cls === 8 && !(r.flags & 4) && r.pts.length > 1) { const p = new Path(r.pts.map(([e, nn]) => [-(t.E0 + e), t.N0 + nn]), {}); if (p.length > 2) scan(p, 'service', 8, !!r.deck, undefined, false, r); }
    for (const r of t.roads) if (r.cls <= 8 && !(r.flags & 4) && r.surf) for (const i of [0, r.surf.P.length - 1]) {
      const [e, nn] = r.surf.P[i], a = e < 0.01 ? ['x', tx, nn + t.N0] : e > 1999.99 ? ['x', tx + 1, nn + t.N0] : nn < 0.01 ? ['z', tz, e + t.E0] : nn > 1999.99 ? ['z', tz + 1, e + t.E0] : null;
      if (a) R.ends.push({ a: a[0], l: a[1], p: r2(a[2]), y: r2(r.surf.y[i]), cls: r.cls });
    }
    if (trees) { R.trees = []; const TR = { 0: 0.24, 1: 0.32, 4: 0.13, 5: 0.2, 6: 0.45 }, d = t.trees?.data; if (d) for (let i = 0; i * 7 < d.P.length; i++) { const rad = TR[d.P[i * 7 + 3]]; if (rad === undefined) continue; const e = d.P[i * 7], nn = d.P[i * 7 + 1]; if (t.onRoad(e, nn, rad - 0.2, -1, 8)) R.trees.push({ w: rad, x: r1(-(d.e0 + e)), z: r1(d.n0 + nn), what: 'kind ' + d.P[i * 7 + 3] }); } }
    R.lanes = L.length; R.turns = turns; R.km = r2(R.km); if (nan) R.err = `${nan} heights not numbers`; R.ms = Math.round(performance.now() - T0);
    return R;
  };
  return [...W.tileSet.keys()].map((k) => k.split(',').map(Number));
};

async function page() {
  const c = await b.newContext({ viewport: { width: 320, height: 180 } }), p = await c.newPage();
  p.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await p.route('**/roadsweep.html', (q) => q.fulfill({ contentType: 'text/html', body: BARE })); await p.goto(`http://localhost:${port}/roadsweep.html`);
  const all = await p.evaluate(setup);
  if (!queue) {
    let s = +(args.seed || 1) * 7919 + 13; const R = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    const list = args.list || args.file ? (args.list || fs.readFileSync(args.file, 'utf8').trim().replace(/\n/g, ';')).split(';').map((v) => v.split(',').map(Number)) : args.tiles ? [...new Map(Array.from({ length: +args.tiles }, () => all[Math.floor(R() * all.length)]).map((t) => [t.join(','), t])).values()] : all;
    queue = list.filter((t) => !done.has(t.join(','))); console.log(`${list.length} tiles, ${queue.length} to do`);
  }
  while (queue.length && Date.now() < until) {
    const part = queue.splice(0, 12);
    let R;
    try { R = await p.evaluate(async (part) => { const out = []; for (let i = 0; i < part.length; i++) { out.push(await window.__tile(part[i][0], part[i][1], part[i][2], part[i + 1])); await new Promise((q) => setTimeout(q, 0)); } return out; }, part.map((t) => [...t.slice(0, 2), treesN > 0 && ((t[0] * 31 + t[1]) % treesN + treesN) % treesN === 0])); }
    catch (e) { console.log('page lost at', part.map((t) => t.join(',')).join(' '), e.message.split('\n')[0]); queue.push(...part); await c.close().catch(() => {}); return page(); }
    fs.appendFileSync(out, R.map((r) => JSON.stringify(r) + '\n').join('')); n += R.length; for (const r of R) km += r.km;
    if (n % 480 < 12) console.log(`${n} done, ${queue.length} to go, ${km.toFixed(0)} km, ${((Date.now() - t0) / 60000).toFixed(1)} min`);
  }
  await c.close();
}
const jobs = Array.from({ length: pages }, () => page());
await Promise.all(jobs);
console.log(`${n} tiles, ${km.toFixed(0)} km in ${((Date.now() - t0) / 60000).toFixed(1)} min; ${queue.length} left`);
await b.close(); process.exit(0);
