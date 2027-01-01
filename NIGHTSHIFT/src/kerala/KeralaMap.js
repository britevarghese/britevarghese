// KeralaMap: the minimap / map image for the streamed Kerala world. The state is far too big for one
// pre-drawn image, so this keeps a ~5 km window around the player, drawn from the loaded tiles (water,
// roads by class, buildings) and redrawn when the player has moved well away from its centre. Same
// interface as MapRenderer (canvas, px/pz, wx/wz) so the HUD needs no changes.
import { namedFalls } from '../places/Falls.js';
import { MAP_SCALE } from '../ui/MapRenderer.js';
import { TILE } from './KeralaTile.js';

const SPAN = 5200;                         // metres covered by the window
const ROAD_COL = ['#f2b33a', '#f2b33a', '#e8c85a', '#d8d0b0', '#c8c2b0', '#a8a49a', '#a8a49a', '#8e8a82', '#77736c', '#8a6a50', '#8e8a82'];
const ROAD_W = [14, 12, 9.5, 8, 7, 5.5, 5, 4.5, 3.5, 3, 4];

export class KeralaMap {
  constructor(world) {
    this.world = world;
    this.size = Math.ceil(SPAN * MAP_SCALE);
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.canvas.height = this.size;
    this.cx = 0; this.cz = 0;               // world point at the canvas centre
    this.drawn = new WeakSet();             // the tiles drawn into it (weak: unloaded ones go)
    this.first = true;                      // (the first window: drawn at once, there's nothing to show meanwhile)
  }
  // world -> map pixel (north up; +x, the west, is to the left)
  px(x) { return (this.cx - x) * MAP_SCALE + this.size / 2; }
  pz(z) { return (this.cz - z) * MAP_SCALE + this.size / 2; }
  wx(px) { return this.cx - (px - this.size / 2) / MAP_SCALE; }
  wz(pz) { return this.cz - (pz - this.size / 2) / MAP_SCALE; }

  // keep the window around (x, z). A tile that arrives is drawn in on its own, one a frame; when you've gone well
  // away from the window's centre, a new window is drawn behind the scenes, two tiles a frame, and swapped in. (The
  // whole window redrawn each time a tile arrived - every road, waterway and house of up to 25 tiles - took ~35 ms,
  // a hitch every few seconds on the road)
  update(x, z) {
    if (!this.back && (this.first || Math.hypot(x - this.cx, z - this.cz) > SPAN * 0.24)) this._begin(Math.round(x), Math.round(z));
    if (this.back) {
      const B = this.back;
      for (const t of this.world.tiles.values()) if (t.ready && !B.drawn.has(t) && !B.todo.includes(t) && this._inWin(t, B.cx, B.cz)) B.todo.push(t);
      for (let k = 0; k < (this.first === undefined ? 99 : 2) && B.todo.length; k++) { const t = B.todo.shift(); if (t.ready && !t.gone /* (let go of while it waited its turn: there's nothing of it left to draw) */) { this._tile(B.g, t, B.cx, B.cz); B.drawn.add(t); } }
      if (!B.todo.length) this._swap();
      return;
    }
    for (const t of this.world.tiles.values()) {
      if (!t.ready || this.drawn.has(t) || !this._inWin(t, this.cx, this.cz)) continue;
      this._tile(this.canvas.getContext('2d'), t, this.cx, this.cz); this.drawn.add(t);
      break;
    }
  }
  _inWin(t, cx, cz) { return Math.abs(-(t.E0 + TILE / 2) - cx) < SPAN && Math.abs(t.N0 + TILE / 2 - cz) < SPAN; }
  _begin(cx, cz) {
    const cv = this.spare || document.createElement('canvas');
    cv.width = cv.height = this.size;
    const g = cv.getContext('2d');
    g.fillStyle = '#1b2a1c'; g.fillRect(0, 0, this.size, this.size);
    this.back = { canvas: cv, g, cx, cz, todo: [], drawn: new WeakSet() };
  }
  _swap() {
    const B = this.back;
    this.spare = this.canvas; this.canvas = B.canvas; this.cx = B.cx; this.cz = B.cz; this.drawn = B.drawn;
    this.back = null; this.first = false; this.dirty = false;
  }
  // (all at once: the first window, or on demand)
  draw() { this._begin(this.cx, this.cz); this.first = undefined; this.update(this.cx, this.cz); }

  // one tile into a canvas whose centre is (cx, cz): water, the houses faintly, roads minor first and main on top
  _tile(g, t, cx, cz) {
    const S = this.size, K = MAP_SCALE;
    const P = (e, n) => [(cx + (t.E0 + e)) * K + S / 2, (cz - (t.N0 + n)) * K + S / 2];
    const dec = (r, from) => { const out = []; let x = 0, z = 0; for (let i = from; i + 1 < r.length; i += 2) { if (i === from) { x = r[i]; z = r[i + 1]; } else { x += r[i]; z += r[i + 1]; } out.push([x / 10, z / 10]); } return out; };
    g.fillStyle = '#16384a';
    for (const [, rings] of t.data.w || []) {
      g.beginPath();
      for (const ring of rings) dec(ring, 0).forEach(([e, n], i) => { const [a, b] = P(e, n); if (i) g.lineTo(a, b); else g.moveTo(a, b); });
      g.fill('evenodd');
    }
    g.strokeStyle = '#16384a';
    for (const w of t.data.wl || []) { g.lineWidth = Math.max(1, (w[1] / 10) * K); g.beginPath(); dec(w, 2).forEach(([e, n], i) => { const [a, b] = P(e, n); if (i) g.lineTo(a, b); else g.moveTo(a, b); }); g.stroke(); }
    g.fillStyle = '#2a3530';
    g.beginPath();
    for (const b of t.data.b || []) dec(b, 2).forEach(([e, n], i) => { const [a, c] = P(e, n); if (i) g.lineTo(a, c); else g.moveTo(a, c); });
    g.fill();
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (let cls = 10; cls >= 0; cls--) {
      let any = false;
      for (const r of t.roads) {
        if (r.cls !== cls) continue;
        if (!any) { any = true; g.strokeStyle = ROAD_COL[cls]; g.lineWidth = Math.max(1.2, ROAD_W[cls] * K); g.beginPath(); }
        r.pts.forEach(([e, n], i) => { const [a, b] = P(e, n); if (i) g.lineTo(a, b); else g.moveTo(a, b); });
      }
      if (any) g.stroke();
    }
  }
}

// The whole state for the full-screen map: the sea, the 14 districts, the national / state highways and main
// roads, cities and towns. Drawn once from index.json; same px/pz/wx/wz interface (square canvas).
const DIST_FILL = ['#1d3a26', '#21402a', '#1b3624', '#1f3c28', '#22422c', '#1a3422', '#244530', '#1e3a27', '#203e29', '#1c3825', '#234430', '#1a3322', '#21402b', '#1d3926'];
export class KeralaOverview {
  constructor(index) {
    this.index = index;
    let minE = Infinity, maxE = -Infinity, minN = Infinity, maxN = -Infinity;
    for (const polys of Object.values(index.outlines)) for (const poly of polys) for (const [e, n] of poly) { minE = Math.min(minE, e); maxE = Math.max(maxE, e); minN = Math.min(minN, n); maxN = Math.max(maxN, n); }
    const pad = 12000, span = Math.max(maxE - minE, maxN - minN) + pad * 2;
    this.size = 2400;
    this.s = this.size / span;
    this.e0 = (minE + maxE) / 2 - span / 2; this.n1 = (minN + maxN) / 2 + span / 2;
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.canvas.height = this.size;
    this.draw();
  }
  px(x) { return (-x - this.e0) * this.s; }
  pz(z) { return (this.n1 - z) * this.s; }
  wx(px) { return -(px / this.s + this.e0); }
  wz(pz) { return this.n1 - pz / this.s; }
  draw() {
    const g = this.canvas.getContext('2d'), I = this.index, S = this.size;
    const E = (e) => (e - this.e0) * this.s, N = (n) => (this.n1 - n) * this.s;
    g.fillStyle = '#0b1a26'; g.fillRect(0, 0, S, S);
    Object.entries(I.outlines).forEach(([name, polys], i) => {
      g.fillStyle = DIST_FILL[i % DIST_FILL.length]; g.strokeStyle = 'rgba(160,200,170,0.35)'; g.lineWidth = 1.5;
      for (const poly of polys) { g.beginPath(); poly.forEach(([e, n], j) => (j ? g.lineTo(E(e), N(n)) : g.moveTo(E(e), N(n)))); g.closePath(); g.fill(); g.stroke(); }
    });
    const col = ['#ffcf4a', '#ffcf4a', '#f0d27a', '#c8c0a0'], wid = [3, 2.6, 1.8, 1.1];
    for (let cls = 3; cls >= 0; cls--) {
      g.strokeStyle = col[cls]; g.lineWidth = wid[cls]; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath();
      for (const m of I.majors) { if (m[0] !== cls) continue; for (let k = 2; k + 1 < m.length; k += 2) (k === 2 ? g.moveTo(E(m[k]), N(m[k + 1])) : g.lineTo(E(m[k]), N(m[k + 1]))); }
      g.stroke();
    }
    g.textAlign = 'center';
    for (const p of I.places) {
      if (p[0] !== 'city' && p[0] !== 'town') continue;
      const x = E(p[3]), y = N(p[4]), city = p[0] === 'city';
      g.fillStyle = city ? '#ffffff' : '#d8e0d8'; g.beginPath(); g.arc(x, y, city ? 4 : 2.2, 0, 7); g.fill();
      g.font = `${city ? 600 : 400} ${city ? 15 : 11}px Segoe UI, Arial`; g.fillStyle = city ? 'rgba(255,255,255,0.95)' : 'rgba(220,230,220,0.75)';
      g.fillText(p[1], x, y - (city ? 8 : 5));
    }
    // district names at their outline centres
    g.font = '700 17px Segoe UI, Arial'; g.fillStyle = 'rgba(160,230,180,0.5)';
    for (const [name, polys] of Object.entries(I.outlines)) {
      let ce = 0, cn = 0, k = 0;
      const big = polys.reduce((a, b) => (b.length > a.length ? b : a), polys[0] || []);
      for (const [e, n] of big) { ce += e; cn += n; k++; }
      if (k) g.fillText(name.toUpperCase(), E(ce / k), N(cn / k));
    }
    g.textAlign = 'start';
  }

  // the visible part at the zoom it is shown (vectors, sharp at any zoom): P maps world (x, z) to canvas pixels,
  // ppm is canvas pixels per metre, [x0, z0, x1, z1] the world rectangle in view
  drawView(c, P, ppm, view, dpr = 1) {
    const I = this.index, [x0, z0, x1, z1] = view;
    if (!this._boxes) this._boxes = I.majors.map((m) => { let a = Infinity, b = -Infinity, cc = Infinity, d = -Infinity; for (let k = 2; k + 1 < m.length; k += 2) { a = Math.min(a, -m[k]); b = Math.max(b, -m[k]); cc = Math.min(cc, m[k + 1]); d = Math.max(d, m[k + 1]); } return [a, b, cc, d]; });
    const vis = (bx) => bx[1] >= x0 && bx[0] <= x1 && bx[3] >= z0 && bx[2] <= z1;
    Object.entries(I.outlines).forEach(([, polys], i) => {
      c.fillStyle = DIST_FILL[i % DIST_FILL.length]; c.strokeStyle = 'rgba(160,200,170,0.35)'; c.lineWidth = 1.5 * dpr;
      for (const poly of polys) { c.beginPath(); poly.forEach(([e, n], j) => { const [a, b] = P(-e, n); if (j) c.lineTo(a, b); else c.moveTo(a, b); }); c.closePath(); c.fill(); c.stroke(); }
    });
    const col = ['#ffcf4a', '#ffcf4a', '#f0d27a', '#c8c0a0'], wid = [3, 2.6, 1.8, 1.1], metres = [16, 14, 9, 8];
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (let cls = 3; cls >= 0; cls--) {
      c.strokeStyle = col[cls]; c.lineWidth = Math.max(wid[cls] * dpr, metres[cls] * ppm);
      c.beginPath();
      I.majors.forEach((m, i) => {
        if (m[0] !== cls || !vis(this._boxes[i])) return;
        for (let k = 2; k + 1 < m.length; k += 2) { const [a, b] = P(-m[k], m[k + 1]); if (k === 2) c.moveTo(a, b); else c.lineTo(a, b); }
      });
      c.stroke();
    }
    c.textAlign = 'center';
    const placed = [];
    this.labelBoxes = [];   // (the names drawn, [x0, y0, x1, y1]: the map screen keeps its own labels off them)
    const order = [...I.places].sort((a, b) => (a[0] === 'city' ? 0 : a[0] === 'town' ? 1 : 2) - (b[0] === 'city' ? 0 : b[0] === 'town' ? 1 : 2));
    for (const p of order) {
      const city = p[0] === 'city', town = p[0] === 'town';
      if ((town && ppm < 0.004) || (!city && !town && ppm < 0.02)) continue;   // towns, then villages, as you zoom in
      { const [a, b] = P(-p[3], p[4]), w = p[1].length * (city ? 8.5 : 6.5) * dpr, hgt = 16 * dpr;
        if (placed.some(([x, y, ww]) => Math.abs(x - a) < (w + ww) / 2 && Math.abs(y - b) < hgt)) continue;   // no label over another
        placed.push([a, b, w]); }
      const x = -p[3], z = p[4];
      if (x < x0 || x > x1 || z < z0 || z > z1) continue;
      const [a, b] = P(x, z);
      c.fillStyle = city ? '#ffffff' : '#d8e0d8'; c.beginPath(); c.arc(a, b, (city ? 4 : town ? 2.6 : 1.8) * dpr, 0, 7); c.fill();
      c.font = `${city ? 600 : 400} ${(city ? 15 : town ? 12 : 10) * dpr}px Segoe UI, Arial`; c.fillStyle = city ? 'rgba(255,255,255,0.95)' : 'rgba(220,230,220,0.8)';
      c.fillText(p[1], a, b - (city ? 9 : 6) * dpr);
      { const tw = c.measureText(p[1]).width, fs = (city ? 15 : town ? 12 : 10) * dpr, yb = b - (city ? 9 : 6) * dpr; this.labelBoxes.push([a - tw / 2, yb - fs, a + tw / 2, yb + 3 * dpr], [a - 4 * dpr, b - 4 * dpr, a + 4 * dpr, b + 4 * dpr]); }
    }
    // the waterfalls that have a name (places/Falls.js): a drop, and the name from nearer by
    if (ppm > 0.0022) for (const f of namedFalls()) {
      if (f.x < x0 || f.x > x1 || f.z < z0 || f.z > z1) continue; const [a, b] = P(f.x, f.z), r = (ppm > 0.01 ? 5 : 3.6) * dpr; c.fillStyle = '#5fc8ff'; c.strokeStyle = 'rgba(6,20,32,0.8)'; c.lineWidth = dpr; c.beginPath(); c.moveTo(a, b - r * 1.5); c.bezierCurveTo(a + r * 0.9, b - r * 0.3, a + r, b + r, a, b + r); c.bezierCurveTo(a - r, b + r, a - r * 0.9, b - r * 0.3, a, b - r * 1.5); c.fill(); c.stroke();
      if (ppm > 0.006) { const w = f.en.length * 6 * dpr; if (placed.some(([x, y, ww]) => Math.abs(x - a) < (w + ww) / 2 && Math.abs(y - b - 14 * dpr) < 15 * dpr)) continue; placed.push([a, b + 14 * dpr, w]); c.font = `400 ${11 * dpr}px Segoe UI, Arial`; c.fillStyle = 'rgba(150,215,255,0.9)'; c.fillText(f.en, a, b + 17 * dpr); this.labelBoxes.push([a - w / 2, b + 6 * dpr, a + w / 2, b + 20 * dpr]); }
    }
    if (ppm < 0.01) {
      c.font = `700 ${17 * dpr}px Segoe UI, Arial`; c.fillStyle = 'rgba(160,230,180,0.5)';
      for (const [name, polys] of Object.entries(I.outlines)) {
        let ce = 0, cn = 0, k = 0;
        const big = polys.reduce((a, b) => (b.length > a.length ? b : a), polys[0] || []);
        for (const [e, n] of big) { ce += e; cn += n; k++; }
        if (k) { const [a, b] = P(-ce / k, cn / k); c.fillText(name.toUpperCase(), a, b); }
      }
    }
    c.textAlign = 'start';
  }
}
