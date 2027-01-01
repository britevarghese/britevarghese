// Procedural texture library. Every texture is generated once at the quality tier's resolution
// (256..2048) from canvases, so the game downloads zero texture bytes and scales memory with quality.
import * as THREE from 'three';
import { rng } from '../core/util.js';

const cache = new Map();
let SIZE = 1024;
let ANISO = 4;

export function setTextureQuality(size, anisotropy) { SIZE = size; ANISO = anisotropy; }
export function textureSize() { return SIZE; }

// (on the CPU from the start - willReadFrequently is fixed with the first getContext: most of these are read back for
// a normal map, and a GPU canvas's read waits for everything the GPU has queued. A street racer's first livery took
// 7.5 s in one frame while the world's shaders compiled; 64 ms after)
function canvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d', { willReadFrequently: true }); return c; }

function tex(c, { srgb = true, repeat = true, aniso = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso ? ANISO : 1;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

// cached textures are shared: flag them so per-object disposal (vehicles, debris) leaves them alone
function markShared(v) {
  if (v?.isTexture) v.userData.shared = true;
  else if (v && typeof v === 'object') for (const x of Object.values(v)) if (x?.isTexture) x.userData.shared = true;
  return v;
}
function cached(key, fn) {
  const k = key + '@' + SIZE;
  if (!cache.has(k)) cache.set(k, markShared(fn()));
  return cache.get(k);
}

// ------------------------------------------------------------------ noise
function tileNoise(n, seed, cells) {
  // tileable value noise, returns Float32Array n*n in [0,1]
  const R = rng(seed);
  const g = new Float32Array(cells * cells);
  for (let i = 0; i < g.length; i++) g[i] = R();
  const out = new Float32Array(n * n);
  for (let y = 0; y < n; y++) {
    const fy = (y / n) * cells, y0 = Math.floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty);
    for (let x = 0; x < n; x++) {
      const fx = (x / n) * cells, x0 = Math.floor(fx), tx = fx - x0, sx = tx * tx * (3 - 2 * tx);
      const a = g[(y0 % cells) * cells + (x0 % cells)], b = g[(y0 % cells) * cells + ((x0 + 1) % cells)];
      const c = g[((y0 + 1) % cells) * cells + (x0 % cells)], d = g[((y0 + 1) % cells) * cells + ((x0 + 1) % cells)];
      out[y * n + x] = (a + (b - a) * sx) + ((c + (d - c) * sx) - (a + (b - a) * sx)) * sy;
    }
  }
  return out;
}
function fbm(n, seed, octaves = 5, base = 4) {
  const out = new Float32Array(n * n);
  let amp = 0.5, total = 0;
  for (let o = 0; o < octaves; o++) {
    const layer = tileNoise(n, seed + o * 101, base << o);
    for (let i = 0; i < out.length; i++) out[i] += layer[i] * amp;
    total += amp; amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= total;
  return out;
}

// height (grayscale canvas) -> tangent-space normal map canvas
// (the whole map set flat first, then only the pixels on a slope worked out, a row's neighbours found once: a car's
// panel grooves - a megapixel, nearly all of it flat - took 40 ms the old way, a pixel at a time through a wrapping
// lookup and Math.hypot, and that was most of the frame a street racer of a new model appeared in)
export function normalFromHeight(hc, strength = 2) {
  const w = hc.width, h = hc.height;
  const src = hc.getContext('2d').getImageData(0, 0, w, h).data;
  const out = canvas(w, h);
  const ctx = out.getContext('2d');
  const img = ctx.createImageData(w, h);
  const d = img.data;
  new Uint32Array(d.buffer).fill(0xffff8080);   // (128, 128, 255, 255): straight up
  for (let y = 0; y < h; y++) {
    const r = y * w * 4, ru = (y === 0 ? h - 1 : y - 1) * w * 4, rd = (y === h - 1 ? 0 : y + 1) * w * 4;
    for (let x = 0, c = 0; x < w; x++, c += 4) {
      const ex = src[r + (x === w - 1 ? 0 : c + 4)] - src[r + (x === 0 ? (w - 1) * 4 : c - 4)], ey = src[rd + c] - src[ru + c];
      if (ex === 0 && ey === 0) continue;
      const dx = (ex / 255) * strength, dy = (ey / 255) * strength, l = Math.sqrt(dx * dx + dy * dy + 1), i = r + c;
      d[i] = (-dx / l * 0.5 + 0.5) * 255; d[i + 1] = (dy / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return out;
}

function noiseCanvas(n, seed, octaves, base, lo = 0, hi = 255) {
  const c = canvas(n);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(n, n);
  const f = fbm(n, seed, octaves, base);
  for (let i = 0; i < f.length; i++) { const v = lo + (hi - lo) * f[i]; img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255; }
  ctx.putImageData(img, 0, 0);
  return c;
}

// ------------------------------------------------------------------ asphalt
export function asphalt() {
  return cached('asphalt', () => {
    const n = SIZE;
    const R = rng(77);
    const color = canvas(n), height = canvas(n), rough = canvas(n);
    const cc = color.getContext('2d'), hc = height.getContext('2d'), rc = rough.getContext('2d');
    // base aggregate
    const f = fbm(n, 11, 6, 8);
    const grain = tileNoise(n, 99, Math.min(n, 512));
    const ci = cc.createImageData(n, n), hi = hc.createImageData(n, n), ri = rc.createImageData(n, n);
    for (let i = 0; i < n * n; i++) {
      const g = grain[i], v = f[i];
      const speck = g > 0.86 ? (g - 0.86) * 260 : 0;
      const base = 50 + v * 24 + speck - (g < 0.12 ? 10 : 0);
      ci.data[i * 4] = base; ci.data[i * 4 + 1] = base; ci.data[i * 4 + 2] = base + 2; ci.data[i * 4 + 3] = 255;
      const hgt = 120 + g * 100 + v * 8; // aggregate grain only: broad height swells read as water ripples
      hi.data[i * 4] = hi.data[i * 4 + 1] = hi.data[i * 4 + 2] = hgt; hi.data[i * 4 + 3] = 255;
      // roughness in G, metalness 0 in B
      const r = 215 + v * 30;
      ri.data[i * 4] = 0; ri.data[i * 4 + 1] = r; ri.data[i * 4 + 2] = 0; ri.data[i * 4 + 3] = 255;
    }
    cc.putImageData(ci, 0, 0); hc.putImageData(hi, 0, 0); rc.putImageData(ri, 0, 0);
    const s = n / 1024;
    // patches (repairs) — slightly different tone rectangles
    for (let i = 0; i < 5; i++) {
      const x = R() * n, y = R() * n, w = (60 + R() * 220) * s, h = (40 + R() * 160) * s;
      const tone = R() < 0.5 ? 22 : 68; // darker fresh seal or lighter aged patch (neutral gray)
      cc.fillStyle = `rgba(${tone},${tone},${tone + 2},0.28)`;
      cc.fillRect(x, y, w, h);
      cc.strokeStyle = 'rgba(15,15,15,0.5)'; cc.lineWidth = 2 * s; cc.strokeRect(x, y, w, h);
    }
    // cracks
    cc.strokeStyle = 'rgba(12,12,12,0.85)'; hc.strokeStyle = 'rgba(40,40,40,1)';
    for (let i = 0; i < 16; i++) {
      let x = R() * n, y = R() * n;
      cc.lineWidth = hc.lineWidth = (0.8 + R() * 1.8) * s;
      cc.beginPath(); hc.beginPath(); cc.moveTo(x, y); hc.moveTo(x, y);
      let a = R() * Math.PI * 2;
      for (let k = 0; k < 14; k++) { a += (R() - 0.5) * 1.2; x += Math.cos(a) * 14 * s; y += Math.sin(a) * 14 * s; cc.lineTo(x, y); hc.lineTo(x, y); }
      cc.stroke(); hc.stroke();
    }
    // oil stains & tar blobs (also lower roughness = shiny)
    for (let i = 0; i < 10; i++) {
      const x = R() * n, y = R() * n, r = (15 + R() * 60) * s;
      const g1 = cc.createRadialGradient(x, y, 0, x, y, r);
      g1.addColorStop(0, 'rgba(8,8,10,0.55)'); g1.addColorStop(1, 'rgba(8,8,10,0)');
      cc.fillStyle = g1; cc.beginPath(); cc.arc(x, y, r, 0, 7); cc.fill();
      const g2 = rc.createRadialGradient(x, y, 0, x, y, r);
      g2.addColorStop(0, 'rgba(0,120,0,0.8)'); g2.addColorStop(1, 'rgba(0,120,0,0)');
      rc.fillStyle = g2; rc.beginPath(); rc.arc(x, y, r, 0, 7); rc.fill();
    }
    // puddle regions for wet mode: stored in alpha-free separate map
    const puddle = canvas(n);
    const pc = puddle.getContext('2d');
    const pf = fbm(Math.min(n, 512), 5, 4, 4);
    const pn = Math.min(n, 512);
    const pi = pc.createImageData(pn, pn);
    for (let i = 0; i < pn * pn; i++) { const v = pf[i] > 0.58 ? Math.min(1, (pf[i] - 0.58) * 9) : 0; pi.data[i * 4] = 0; pi.data[i * 4 + 1] = 255 - v * 200; pi.data[i * 4 + 2] = 0; pi.data[i * 4 + 3] = 255; }
    const tmp = canvas(pn); tmp.getContext('2d').putImageData(pi, 0, 0);
    pc.drawImage(tmp, 0, 0, n, n);
    // combine: wet roughness = min(dry, puddle)
    const wet = canvas(n);
    const wc = wet.getContext('2d');
    wc.drawImage(rough, 0, 0);
    wc.globalAlpha = 0.6; wc.fillStyle = 'rgb(0,60,0)'; wc.fillRect(0, 0, n, n);
    wc.globalAlpha = 1; wc.globalCompositeOperation = 'darken'; wc.drawImage(puddle, 0, 0);
    return {
      map: tex(color), normalMap: tex(normalFromHeight(height, 2 * (n / 1024) + 0.8), { srgb: false }),
      roughnessMap: tex(rough, { srgb: false }), wetRoughnessMap: tex(wet, { srgb: false }),
    };
  });
}

// ------------------------------------------------------------------ concrete sidewalk (slabs)
export function concrete(slabs = 4, seed = 3, tone = 150) {
  return cached('concrete' + slabs + seed + tone, () => {
    const n = Math.min(SIZE, 1024);
    const R = rng(seed);
    const c = noiseCanvas(n, seed, 5, 6, tone - 25, tone + 15);
    const ctx = c.getContext('2d');
    const h = noiseCanvas(n, seed + 1, 3, 8, 150, 200);
    const hctx = h.getContext('2d');
    const step = n / slabs;
    // slab tone variation + joints
    for (let y = 0; y < slabs; y++) for (let x = 0; x < slabs; x++) {
      const tone = R() < 0.5 ? 0 : 255; // grayscale slab-to-slab variation
      ctx.fillStyle = `rgba(${tone},${tone},${tone},${0.03 + R() * 0.05})`;
      ctx.fillRect(x * step, y * step, step, step);
    }
    ctx.strokeStyle = 'rgba(40,40,40,0.8)'; hctx.strokeStyle = 'rgb(60,60,60)';
    ctx.lineWidth = hctx.lineWidth = Math.max(1, n / 300);
    for (let i = 0; i <= slabs; i++) {
      for (const g of [ctx, hctx]) { g.beginPath(); g.moveTo(i * step, 0); g.lineTo(i * step, n); g.moveTo(0, i * step); g.lineTo(n, i * step); g.stroke(); }
    }
    // stains / gum spots
    for (let i = 0; i < 40; i++) { ctx.fillStyle = `rgba(20,20,20,${0.1 + R() * 0.2})`; ctx.beginPath(); ctx.arc(R() * n, R() * n, R() * 4 * n / 1024 + 1, 0, 7); ctx.fill(); }
    return { map: tex(c), normalMap: tex(normalFromHeight(h, 2), { srgb: false }) };
  });
}

// ------------------------------------------------------------------ building facades
// Each facade covers 8 window columns x 8 floors. Returns map, emissiveMap, roughness/metal (ORM), normal.
export const FACADE_DEF = [
  { name: 'glass', colW: 3.0, floorH: 3.6, frame: '#1c232b', glass: '#1a2a3a', wall: '#2a3440', winW: 0.92, winH: 0.84, lit: 0.42, litColors: ['#ffe2b0', '#dfefff', '#fff4d8', '#bfe0ff'], metal: true },
  { name: 'office', colW: 3.2, floorH: 3.6, frame: '#6e6c68', glass: '#1a2027', wall: '#8a8781', winW: 0.62, winH: 0.58, lit: 0.36, litColors: ['#fff0c8', '#e6f2ff', '#ffe0a0'] },
  { name: 'brick', colW: 3.0, floorH: 3.4, frame: '#d8d0c0', glass: '#161a20', wall: '#6d3a2c', winW: 0.46, winH: 0.56, lit: 0.45, litColors: ['#ffcf88', '#ffe2a8', '#ffb870', '#fff0d0'], brick: true },
  { name: 'metal', colW: 4.0, floorH: 4.0, frame: '#444a50', glass: '#1a1f24', wall: '#6a7178', winW: 0.3, winH: 0.22, lit: 0.25, litColors: ['#ffd9a0', '#e0f0ff'], corrugated: true },
  { name: 'dark', colW: 3.0, floorH: 3.5, frame: '#101316', glass: '#0d1318', wall: '#1c2126', winW: 0.8, winH: 0.7, lit: 0.4, litColors: ['#bfe8ff', '#ffe6c0', '#d8c8ff'], strips: true, metal: true },
  { name: 'house', colW: 3.4, floorH: 3.0, frame: '#f0ece4', glass: '#1b1f22', wall: '#b9ad97', winW: 0.4, winH: 0.45, lit: 0.5, litColors: ['#ffc070', '#ffd898'], siding: true },
  { name: 'concrete', colW: 3.2, floorH: 3.5, frame: '#5b5d5f', glass: '#171c21', wall: '#9a9894', winW: 0.55, winH: 0.5, lit: 0.33, litColors: ['#fff2cc', '#e0ecff'] },
];
// house siding colours: the 'house' textures, tinted per material (no extra texture memory)
for (const [name, tint] of [['houseBlue', '#a9c0d8'], ['houseSage', '#c4d4b0'], ['houseCream', '#fff4dc'], ['houseRose', '#e8c0b4']]) FACADE_DEF.push({ ...FACADE_DEF[5], name, tintOf: 5, tint });
// Kerala: painted plaster walls, small windows with wooden frames and iron grills under concrete sunshades
// (chajjas). One texture (index KERALA_FACADE), tinted per material in the colours Kerala homes are painted.
export const KERALA_FACADE = FACADE_DEF.length;
FACADE_DEF.push({ name: 'plaster', colW: 3.2, floorH: 3.1, frame: '#4a3424', glass: '#1a1d1e', wall: '#efe9dc', winW: 0.36, winH: 0.48, lit: 0.45, litColors: ['#ffd890', '#fff0c8', '#e8f0ff'], plaster: true });
export const KERALA_TINTS = ['#f2b8c4', '#b8e2c4', '#f2e09a', '#acd0ec', '#f4c8a2', '#f6f4ec', '#d8c4ec', '#c8e8a0'];
for (const [i, tint] of KERALA_TINTS.entries()) FACADE_DEF.push({ ...FACADE_DEF[KERALA_FACADE], name: 'plaster' + i, tintOf: KERALA_FACADE, tint });
// Kerala town blocks: shops on the ground floor (rolling shutters, open fronts, painted signboards), flats above
export const KERALA_SHOP = FACADE_DEF.length;
FACADE_DEF.push({ ...FACADE_DEF[KERALA_FACADE], name: 'klshop0', wall: '#e9e0cc', shop: true });
FACADE_DEF.push({ ...FACADE_DEF[KERALA_FACADE], name: 'klshop1', wall: '#d6e2e4', shop: true });

// house window detail: sky reflection in the glass, a trim casing, four panes, a sill, and (on some)
// louvred shutters
const SHUTTERS = ['#2f3b32', '#2c3540', '#5a2f2b', '#3d3a36', '#f2efe8'];
function houseWindow(cc, ec, hc, def, R, x, y, ww, wh, cw, rh) {
  const rg = cc.createLinearGradient(x, y, x + ww * 0.7, y + wh);
  rg.addColorStop(0, 'rgba(185,205,225,0.6)'); rg.addColorStop(0.4, 'rgba(110,130,150,0.3)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
  cc.fillStyle = rg; cc.fillRect(x, y, ww, wh);
  const t = cw * 0.045;
  cc.fillStyle = def.frame; hc.fillStyle = 'rgb(215,215,215)';
  for (const [a, b, w, h] of [[x - t, y - t, ww + t * 2, t], [x - t, y + wh, ww + t * 2, t], [x - t, y, t, wh], [x + ww, y, t, wh]]) { cc.fillRect(a, b, w, h); hc.fillRect(a, b, w, h); }
  const m = cw * 0.012; // muntins: 2x2 panes
  cc.fillRect(x, y + wh / 2 - m, ww, m * 2); cc.fillRect(x + ww / 2 - m, y, m * 2, wh);
  ec.fillStyle = '#000'; ec.fillRect(x, y + wh / 2 - m, ww, m * 2); ec.fillRect(x + ww / 2 - m, y, m * 2, wh);
  // sill with a shadow under it
  cc.fillRect(x - t * 2, y + wh + t, ww + t * 4, rh * 0.035);
  cc.fillStyle = 'rgba(0,0,0,0.25)'; cc.fillRect(x - t * 2, y + wh + t + rh * 0.035, ww + t * 4, rh * 0.03);
  hc.fillStyle = 'rgb(240,240,240)'; hc.fillRect(x - t * 2, y + wh + t, ww + t * 4, rh * 0.035);
  if (R() < 0.55) {
    const sw = ww * 0.42, col = R.pick(SHUTTERS);
    for (const sx of [x - t - sw - cw * 0.01, x + ww + t + cw * 0.01]) {
      cc.fillStyle = col; cc.fillRect(sx, y - t, sw, wh + t * 2);
      hc.fillStyle = 'rgb(200,200,200)'; hc.fillRect(sx, y - t, sw, wh + t * 2);
      for (let k = y; k < y + wh; k += rh * 0.035) { cc.fillStyle = 'rgba(0,0,0,0.28)'; cc.fillRect(sx + sw * 0.12, k, sw * 0.76, rh * 0.008); hc.fillStyle = 'rgb(150,150,150)'; hc.fillRect(sx + sw * 0.12, k, sw * 0.76, rh * 0.008); }
    }
  }
}

// Kerala window: dark wooden frame, vertical iron grill bars, a concrete sunshade (chajja) above casting a shadow
function keralaWindow(cc, ec, hc, oc, def, R, x, y, ww, wh, cw, rh) {
  const t = cw * 0.03;
  cc.fillStyle = def.frame; hc.fillStyle = 'rgb(210,210,210)';
  for (const [a, b, w, h] of [[x - t, y - t, ww + t * 2, t], [x - t, y + wh, ww + t * 2, t], [x - t, y, t, wh], [x + ww, y, t, wh], [x + ww / 2 - t / 2, y, t, wh]]) { cc.fillRect(a, b, w, h); hc.fillRect(a, b, w, h); }
  // what is in it: a curtain behind the glass, wooden shutters pulled to, glazed ones pulled to (the frosted and tinted
  // panes most houses here have: by day they are paler than the wall's shade, not black), or open to the room
  const kind = R(), leaf = R.pick(['#5b3a22', '#6b4a2e', '#4a3222', '#d9d5c9', '#3f5a4a']);
  const sky = (a) => { const g = cc.createLinearGradient(x, y, x + ww * 0.75, y + wh); g.addColorStop(0, `rgba(196,214,228,${a})`); g.addColorStop(0.42, `rgba(150,172,188,${a * 0.55})`); g.addColorStop(0.46, `rgba(150,172,188,${a * 0.2})`); g.addColorStop(1, 'rgba(120,140,150,0.03)'); cc.fillStyle = g; cc.fillRect(x, y, ww, wh); };
  if (kind < 0.27) {
    const col = R.pick(['#d8d0bc', '#c9b79a', '#8fa6b8', '#a9b89a', '#c79a8a', '#b9a6c0', '#e6dfcf']), part = R() < 0.55 ? 1 : 0.4 + R() * 0.4, left = R() < 0.5, cwid = ww * part, cx = left ? x : x + ww - cwid;
    cc.fillStyle = col; cc.globalAlpha = 0.8; cc.fillRect(cx, y, cwid, wh); cc.globalAlpha = 1;
    for (let q = 0; q < cwid; q += cw * 0.022) { cc.fillStyle = `rgba(0,0,0,${0.06 + R() * 0.16})`; cc.fillRect(cx + q, y, cw * 0.009, wh); }
    const sg = cc.createLinearGradient(0, y, 0, y + wh); sg.addColorStop(0, 'rgba(0,0,0,0.4)'); sg.addColorStop(0.35, 'rgba(0,0,0,0.1)'); sg.addColorStop(1, 'rgba(0,0,0,0.16)'); cc.fillStyle = sg; cc.fillRect(cx, y, cwid, wh);
    sky(0.3);
  } else if (kind < 0.4) {
    const wood = R.pick(['#6b4226', '#7d5433', '#55371f', '#3f5a4a', '#5a6a78']);
    ec.fillStyle = '#000'; ec.fillRect(x, y, ww, wh);
    for (const sx of [x, x + ww / 2]) {
      cc.fillStyle = wood; cc.fillRect(sx + 1, y, ww / 2 - 2, wh); hc.fillStyle = 'rgb(125,125,125)'; hc.fillRect(sx + 1, y, ww / 2 - 2, wh);
      for (const [py, ph] of [[0.06, 0.4], [0.54, 0.4]]) { cc.fillStyle = 'rgba(0,0,0,0.22)'; cc.fillRect(sx + ww * 0.08, y + wh * py, ww * 0.34, wh * ph); cc.fillStyle = 'rgba(255,255,255,0.08)'; cc.fillRect(sx + ww * 0.1, y + wh * (py + 0.02), ww * 0.3, wh * (ph - 0.04)); }
    }
    oc.fillStyle = 'rgb(0,175,0)'; oc.fillRect(x, y, ww, wh);
  } else if (kind < 0.74) {
    const glass = R.pick(['#a3b3b2', '#93a5a8', '#b3b09c', '#8c9ca4', '#9fae9f']), half = ww / 2, rail = cw * 0.024, ajar = R() < 0.22 ? (R() < 0.5 ? 0 : 1) : -1;
    [x, x + half].forEach((sx, side) => {
      if (side === ajar) return;   // (one leaf open: the room behind it)
      cc.fillStyle = leaf; cc.fillRect(sx, y, half, wh); hc.fillStyle = 'rgb(135,135,135)'; hc.fillRect(sx, y, half, wh);
      for (let q = 0; q < 3; q++) {
        const px = sx + rail, pw = half - rail * 2, py = y + rail + q * (wh - rail) / 3, ph = (wh - rail) / 3 - rail;
        const g = cc.createLinearGradient(px, py, px + pw, py + ph); g.addColorStop(0, shade(glass, 26 - q * 12 + R() * 8)); g.addColorStop(1, shade(glass, -26 - q * 9)); cc.fillStyle = g; cc.fillRect(px, py, pw, ph);
        for (let d = 0; d < 26; d++) { cc.fillStyle = R() < 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.06)'; cc.fillRect(px + R() * (pw - 2), py + R() * (ph - 2), 2, 2); }   // (the pattern pressed in it)
        hc.fillStyle = 'rgb(105,105,105)'; hc.fillRect(px, py, pw, ph);
        oc.fillStyle = 'rgb(0,70,0)'; oc.fillRect(px, py, pw, ph);
      }
    });
  } else {
    const rg = cc.createLinearGradient(0, y, 0, y + wh); rg.addColorStop(0, 'rgba(26,26,26,0.7)'); rg.addColorStop(0.5, 'rgba(98,88,70,0.6)'); rg.addColorStop(1, 'rgba(138,122,96,0.6)'); cc.fillStyle = rg; cc.fillRect(x, y, ww, wh);
    if (R() < 0.5) { cc.fillStyle = 'rgba(34,30,26,0.55)'; const top = 0.5 + R() * 0.2; cc.fillRect(x + ww * R() * 0.55, y + wh * top, ww * (0.2 + R() * 0.25), wh * (1 - top)); }
    sky(0.38);
  }
  cc.fillStyle = def.frame; for (const [a, b, w, h] of kind >= 0.4 && kind < 0.74 ? [[x + ww / 2 - t * 0.35, y, t * 0.7, wh]] : [[x + ww / 2 - t / 2, y, t, wh], [x, y + wh * 0.3, ww, t * 0.7]]) cc.fillRect(a, b, w, h);
  // grill (behind the leaves that are shut)
  cc.fillStyle = kind >= 0.4 && kind < 0.74 ? 'rgba(20,20,22,0.16)' : 'rgba(20,20,22,0.8)'; ec.fillStyle = '#000';
  for (let k = 1; k < 7; k++) { const gx = x + (ww * k) / 7; cc.fillRect(gx - 0.6, y, 1.2, wh); ec.fillRect(gx - 0.6, y, 1.2, wh); }
  // sunshade
  const sy = y - t - rh * 0.07;
  cc.fillStyle = '#d8d4cc'; cc.fillRect(x - cw * 0.12, sy, ww + cw * 0.24, rh * 0.045);
  cc.fillStyle = 'rgba(0,0,0,0.28)'; cc.fillRect(x - cw * 0.1, sy + rh * 0.045, ww + cw * 0.2, rh * 0.05);
  hc.fillStyle = 'rgb(250,250,250)'; hc.fillRect(x - cw * 0.12, sy, ww + cw * 0.24, rh * 0.045);
  // monsoon streaks under it
  if (R() < 0.5) { const g = cc.createLinearGradient(0, y + wh, 0, y + wh + rh * 0.4); g.addColorStop(0, 'rgba(60,50,40,0.25)'); g.addColorStop(1, 'rgba(60,50,40,0)'); cc.fillStyle = g; cc.fillRect(x, y + wh + t, ww, rh * 0.4); }
}

// monsoon weathering on Kerala plaster: black mould running down from every slab edge and the parapet,
// a damp, splashed plinth at the foot of the wall
function keralaWeather(cc, hc, R, n, rh) {
  for (let r = 0; r < 8; r++) {
    const y0 = r * rh, k = r === 0 ? 1.6 : 1;
    for (let i = 0; i < 7 * k; i++) {
      const x = R() * n, w = 2 + R() * n / 90, len = rh * (0.1 + R() * 0.4) * k;
      const g = cc.createLinearGradient(0, y0, 0, y0 + len);
      g.addColorStop(0, `rgba(${40 + R() * 20},${46 + R() * 20},${38 + R() * 10},${0.14 + R() * 0.14})`); g.addColorStop(1, 'rgba(40,46,38,0)');
      cc.fillStyle = g; cc.fillRect(x, y0, w, len);
    }
  }
  // blotchy damp patches
  for (let i = 0; i < 24; i++) { cc.fillStyle = `rgba(60,64,52,${0.03 + R() * 0.05})`; cc.beginPath(); cc.ellipse(R() * n, R() * n, 4 + R() * n / 30, 3 + R() * n / 40, 0, 0, 6.283); cc.fill(); }
  // plinth: the bottom of the canvas is the foot of the wall
  const ph = rh * 0.16;
  cc.fillStyle = '#5e574c'; cc.fillRect(0, n - ph, n, ph);
  hc.fillStyle = 'rgb(200,200,200)'; hc.fillRect(0, n - ph, n, ph * 0.12);
  const g = cc.createLinearGradient(0, n - ph - rh * 0.3, 0, n - ph);
  g.addColorStop(0, 'rgba(70,62,50,0)'); g.addColorStop(1, 'rgba(70,62,50,0.45)');
  cc.fillStyle = g; cc.fillRect(0, n - ph - rh * 0.3, n, rh * 0.3);
}

// the ground floor of a Kerala town block: a row of shops under painted signboards
const SIGN_BG = ['#c8202a', '#1d4e9e', '#f2c12e', '#1f8a4a', '#f2f2ee', '#7a1f6a', '#e86a1a', '#202020'];
const SIGN_TXT = ['STORES', 'BAKERY', 'MEDICALS', 'TEXTILES', 'HOTEL', 'JEWELLERY', 'MOBILES', 'HARDWARES', 'TEA STALL', 'AGENCIES', 'FANCY', 'TRADERS',
  'ബേക്കറി', 'സ്റ്റോഴ്സ്', 'ഹോട്ടൽ', 'ടെക്സ്റ്റൈൽസ്', 'മെഡിക്കൽസ്', 'ജ്വല്ലറി'];
function keralaShops(cc, ec, hc, oc, R, n, cw, rh) {
  const y0 = n - rh, sh = rh * 0.24;
  // clear the ground-floor row
  cc.fillStyle = '#d8d0c0'; cc.fillRect(0, y0, n, rh);
  ec.fillStyle = '#000'; ec.fillRect(0, y0, n, rh);
  hc.fillStyle = 'rgb(180,180,180)'; hc.fillRect(0, y0, n, rh);
  for (let c = 0; c < 8;) {
    const span = Math.min(8 - c, 1 + Math.floor(R() * 3)), x = c * cw, w = span * cw;
    // signboard
    const bg = R.pick(SIGN_BG);
    cc.fillStyle = bg; cc.fillRect(x + 2, y0 + 2, w - 4, sh);
    ec.fillStyle = 'rgb(40,40,40)'; ec.fillRect(x + 2, y0 + 2, w - 4, sh);
    const light = bg === '#f2f2ee' || bg === '#f2c12e';
    cc.fillStyle = light ? '#b01818' : '#ffffff';
    cc.font = `bold ${Math.round(sh * 0.62)}px "Nirmala UI","Noto Sans Malayalam",Kartika,Arial,sans-serif`;
    cc.textAlign = 'center'; cc.textBaseline = 'middle';
    cc.fillText(R.pick(SIGN_TXT), x + w / 2, y0 + 2 + sh / 2, w - 12);
    // fronts: rolling shutters (some half up) or open shops with goods inside
    for (let k = 0; k < span; k++) {
      const fx = x + k * cw + cw * 0.06, fw = cw * 0.88, fy = y0 + sh + rh * 0.05, fh = n - rh * 0.16 - fy;
      const open = R() < 0.55, up = open ? 1 : R() < 0.3 ? 0.5 : 0;
      if (up > 0) {
        cc.fillStyle = '#1c1a18'; cc.fillRect(fx, fy, fw, fh);
        for (let i = 0; i < 9; i++) { cc.fillStyle = R.pick(['#c04030', '#3060a0', '#d0a030', '#40804a', '#e0e0d0', '#806040']); cc.fillRect(fx + R() * fw * 0.85, fy + fh * (0.2 + R() * 0.6), fw * (0.06 + R() * 0.12), fh * (0.08 + R() * 0.2)); }
        ec.fillStyle = 'rgb(150,120,70)'; ec.fillRect(fx, fy + fh * (1 - up), fw, fh * up);
        oc.fillStyle = 'rgb(0,200,0)'; oc.fillRect(fx, fy, fw, fh);
      }
      if (up < 1) {
        const sc = R.pick(['#8a9096', '#5f7f6a', '#4f6e8a', '#9a8a6a']), hgt = fh * (1 - up);
        cc.fillStyle = sc; cc.fillRect(fx, fy, fw, hgt);
        for (let yy = fy; yy < fy + hgt; yy += Math.max(2, rh / 40)) { cc.fillStyle = 'rgba(0,0,0,0.18)'; cc.fillRect(fx, yy, fw, 1); hc.fillStyle = 'rgb(130,130,130)'; hc.fillRect(fx, yy, fw, 1); }
        oc.fillStyle = 'rgb(0,120,170)'; oc.fillRect(fx, fy, fw, hgt);
      }
      // pillar between fronts
      cc.fillStyle = '#c8c0b0'; cc.fillRect(x + k * cw, y0 + sh, cw * 0.06, rh - sh);
    }
    c += span;
  }
  // a little awning shadow under the boards
  cc.fillStyle = 'rgba(0,0,0,0.3)'; cc.fillRect(0, y0 + sh + 2, n, rh * 0.04);
  cc.textAlign = 'start'; cc.textBaseline = 'alphabetic';
}

export function facade(style) {
  if (FACADE_DEF[style]?.tintOf !== undefined) return facade(FACADE_DEF[style].tintOf);
  return cached('facade' + style, () => {
    const def = FACADE_DEF[style];
    const n = SIZE;
    const R = rng(1000 + style * 31);
    const cols = 8, rows = 8;
    const cw = n / cols, rh = n / rows;
    const color = canvas(n), emis = canvas(n), orm = canvas(n), height = canvas(n);
    const cc = color.getContext('2d'), ec = emis.getContext('2d'), oc = orm.getContext('2d'), hc = height.getContext('2d');
    // wall
    cc.fillStyle = def.wall; cc.fillRect(0, 0, n, n);
    const wn = noiseCanvas(Math.min(n, 512), 40 + style, 5, 4, 0, 255);
    cc.globalAlpha = 0.18; cc.globalCompositeOperation = 'overlay'; cc.drawImage(wn, 0, 0, n, n); cc.globalAlpha = 1; cc.globalCompositeOperation = 'source-over';
    ec.fillStyle = '#000'; ec.fillRect(0, 0, n, n);
    oc.fillStyle = 'rgb(0,220,0)'; oc.fillRect(0, 0, n, n); // rough wall, non-metal
    hc.fillStyle = 'rgb(180,180,180)'; hc.fillRect(0, 0, n, n);
    if (def.brick) {
      const bh = rh / 14, bw = cw / 3.2;
      for (let y = 0; y < n; y += bh) {
        const off = (Math.floor(y / bh) % 2) * bw / 2;
        for (let x = -bw; x < n + bw; x += bw) {
          const t = R();
          cc.fillStyle = `rgba(${t < 0.3 ? 90 : 60},${t < 0.3 ? 40 : 28},${t < 0.3 ? 30 : 22},${0.25 + R() * 0.3})`;
          cc.fillRect(x + off + 1, y + 1, bw - 2, bh - 2);
        }
        cc.fillStyle = 'rgba(200,190,170,0.35)'; cc.fillRect(0, y, n, Math.max(1, bh * 0.12));
        hc.fillStyle = 'rgb(140,140,140)'; hc.fillRect(0, y, n, Math.max(1, bh * 0.12));
      }
    }
    if (def.corrugated) {
      for (let x = 0; x < n; x += Math.max(2, n / 128)) {
        const g = cc.createLinearGradient(x, 0, x + n / 128, 0);
        g.addColorStop(0, 'rgba(255,255,255,0.08)'); g.addColorStop(0.5, 'rgba(0,0,0,0.12)'); g.addColorStop(1, 'rgba(255,255,255,0.08)');
        cc.fillStyle = g; cc.fillRect(x, 0, n / 128, n);
        const gh = hc.createLinearGradient(x, 0, x + n / 128, 0);
        gh.addColorStop(0, 'rgb(220,220,220)'); gh.addColorStop(0.5, 'rgb(120,120,120)'); gh.addColorStop(1, 'rgb(220,220,220)');
        hc.fillStyle = gh; hc.fillRect(x, 0, n / 128, n);
      }
      oc.fillStyle = 'rgb(0,150,140)'; oc.fillRect(0, 0, n, n);
    }
    if (def.siding) {
      for (let y = 0; y < n; y += rh / 12) { cc.fillStyle = 'rgba(0,0,0,0.12)'; cc.fillRect(0, y, n, Math.max(1, rh / 60)); hc.fillStyle = 'rgb(120,120,120)'; hc.fillRect(0, y, n, Math.max(1, rh / 50)); }
    }
    // windows
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const ww = cw * def.winW, wh = rh * def.winH;
        const x = c * cw + (cw - ww) / 2, y = r * rh + (rh - wh) * 0.45;
        // frame & reveal
        cc.fillStyle = def.frame; cc.fillRect(x - cw * 0.03, y - rh * 0.03, ww + cw * 0.06, wh + rh * 0.06);
        hc.fillStyle = 'rgb(90,90,90)'; hc.fillRect(x, y, ww, wh);
        // glass with vertical reflection gradient
        const g = cc.createLinearGradient(0, y, 0, y + wh);
        g.addColorStop(0, def.glass); g.addColorStop(1, shade(def.glass, 18));
        cc.fillStyle = g; cc.fillRect(x, y, ww, wh);
        oc.fillStyle = def.metal ? 'rgb(0,25,200)' : 'rgb(0,35,90)'; oc.fillRect(x, y, ww, wh);
        // lit window: warm interior with blinds / silhouettes (fake interiors)
        if (R() < def.lit * 0.8) {
          const col = R.pick(def.litColors);
          const bright = 0.45 + R() * 0.55;
          const eg = ec.createLinearGradient(0, y, 0, y + wh);
          eg.addColorStop(0, shade(col, -60 * (1 - bright))); eg.addColorStop(1, shade(col, -120 * (1 - bright) - 20));
          ec.fillStyle = eg; ec.fillRect(x, y, ww, wh);
          ec.globalAlpha = 0.5;
          if (R() < 0.5) { // blinds
            ec.fillStyle = '#000';
            for (let k = 0; k < wh; k += Math.max(2, wh / 10)) ec.fillRect(x, y + k, ww, Math.max(1, wh / 30));
          } else if (R() < 0.6) { // ceiling light pool / furniture silhouette
            ec.fillStyle = '#000'; ec.fillRect(x + ww * R() * 0.6, y + wh * 0.55, ww * 0.35, wh * 0.45);
          }
          ec.globalAlpha = 1;
          cc.fillStyle = shade(col, -120); cc.globalAlpha = 0.5; cc.fillRect(x, y, ww, wh); cc.globalAlpha = 1;
        } else if (R() < 0.3) {
          // dim TV-blue or curtain glow
          ec.fillStyle = R() < 0.5 ? 'rgba(40,70,120,1)' : 'rgba(60,40,20,1)'; ec.globalAlpha = 0.35; ec.fillRect(x, y, ww, wh); ec.globalAlpha = 1;
        }
        // mullions
        cc.fillStyle = def.frame;
        if (ww > cw * 0.5) cc.fillRect(x + ww / 2 - cw * 0.01, y, cw * 0.02, wh);
        ec.fillStyle = '#000'; if (ww > cw * 0.5) ec.fillRect(x + ww / 2 - cw * 0.01, y, cw * 0.02, wh);
        if (def.siding) houseWindow(cc, ec, hc, def, R, x, y, ww, wh, cw, rh);
        if (def.plaster) keralaWindow(cc, ec, hc, oc, def, R, x, y, ww, wh, cw, rh);
      }
      // floor slab line
      cc.fillStyle = 'rgba(0,0,0,0.25)'; cc.fillRect(0, r * rh, n, Math.max(1, rh * 0.04));
      if (def.strips) { ec.fillStyle = 'rgba(80,200,255,0.9)'; ec.fillRect(0, r * rh, n, Math.max(1, rh * 0.02)); }
    }
    if (def.plaster) keralaWeather(cc, hc, R, n, rh);
    if (def.shop) keralaShops(cc, ec, hc, oc, R, n, cw, rh);
    // vertical dirt streaks (not on Kerala plaster: its weathering is drawn per floor above)
    cc.globalAlpha = def.plaster ? 0 : 0.12;
    for (let i = 0; i < 30; i++) { const x = R() * n; const g = cc.createLinearGradient(0, 0, 0, n); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)'); cc.fillStyle = g; cc.fillRect(x, R() * n * 0.5, 2 + R() * n / 100, n); }
    cc.globalAlpha = 1;
    const out = {
      map: tex(color), emissiveMap: tex(emis), ormMap: tex(orm, { srgb: false }),
      normalMap: tex(normalFromHeight(height, 2.5), { srgb: false }), def,
    };
    return out;
  });
}

// lighten/darken an sRGB hex color by `amt` (0..255 units) in display space
function shade(hex, amt) {
  const n = parseInt(hex.replace('#', ''), 16);
  const c = (v) => Math.max(0, Math.min(255, Math.round(v + amt))).toString(16).padStart(2, '0');
  return '#' + c((n >> 16) & 255) + c((n >> 8) & 255) + c(n & 255);
}

// ------------------------------------------------------------------ storefronts (ground floor band)
function mixHex(a, b, k) {
  const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
  const ch = (sh) => Math.round(((A >> sh) & 255) * (1 - k) + ((B >> sh) & 255) * k).toString(16).padStart(2, '0');
  return '#' + ch(16) + ch(8) + ch(0);
}

export function storefront() {
  return cached('storefront', () => {
    const n = SIZE, h = n / 4;
    const R = rng(555);
    const color = canvas(n, h), emis = canvas(n, h);
    const cc = color.getContext('2d'), ec = emis.getContext('2d');
    cc.fillStyle = '#2a2622'; cc.fillRect(0, 0, n, h);
    ec.fillStyle = '#000'; ec.fillRect(0, 0, n, h);
    const shops = 4, sw = n / shops;
    // fascia boards: muted paint so the street isn't a rainbow by day
    const boards = ['#5a1f1c', '#1f3350', '#24452e', '#4a3a22', '#2a2a2c', '#3e2a40', '#6a5a3a'];
    for (let i = 0; i < shops; i++) {
      const x = i * sw;
      // pilasters
      cc.fillStyle = '#4a4540'; cc.fillRect(x, 0, sw * 0.06, h); cc.fillRect(x + sw * 0.94, 0, sw * 0.06, h);
      // stall riser under the window
      cc.fillStyle = '#35302b'; cc.fillRect(x + sw * 0.06, h * 0.9, sw * 0.88, h * 0.1);
      // big window: dark reflective glass by day (albedo), lit interior only in the emissive map
      const wx = x + sw * 0.1, wy = h * 0.3, ww = sw * 0.55, wh = h * 0.6;
      const glow = R.pick(['#ffe2b0', '#fff8e8', '#ffd0a0', '#d0f0ff', '#ffe8c8', '#c8e8ff']);
      const lit = R() < 0.8;
      const gl = cc.createLinearGradient(0, wy, 0, wy + wh);
      gl.addColorStop(0, mixHex('#1a1e22', glow, 0.14)); gl.addColorStop(1, mixHex('#101214', glow, 0.08));
      cc.fillStyle = gl; cc.fillRect(wx, wy, ww, wh);
      // faint interior shapes (shelves, displays) visible through the glass
      cc.fillStyle = 'rgba(0,0,0,0.25)';
      for (let k = 0; k < 3; k++) cc.fillRect(wx + ww * 0.05, wy + wh * (0.35 + k * 0.22), ww * 0.9, wh * 0.04);
      // sky reflection sweep on the glass
      cc.save(); cc.beginPath(); cc.rect(wx, wy, ww, wh); cc.clip();
      const rf = cc.createLinearGradient(wx, wy, wx + ww, wy + wh);
      rf.addColorStop(0, 'rgba(200,215,230,0)'); rf.addColorStop(0.35, 'rgba(200,215,230,0.13)'); rf.addColorStop(0.5, 'rgba(200,215,230,0.02)'); rf.addColorStop(0.7, 'rgba(200,215,230,0.09)'); rf.addColorStop(1, 'rgba(200,215,230,0)');
      cc.fillStyle = rf; cc.fillRect(wx, wy, ww, wh); cc.restore();
      // interior: bright ceiling strip fading into a darker shop floor, products
      const g = ec.createLinearGradient(0, wy, 0, wy + wh);
      g.addColorStop(0, lit ? glow : '#0a0a0a'); g.addColorStop(0.18, lit ? shade(glow, -70) : '#050505'); g.addColorStop(1, lit ? shade(glow, -150) : '#000');
      ec.fillStyle = g; ec.fillRect(wx, wy, ww, wh);
      ec.fillStyle = 'rgba(0,0,0,0.6)';
      for (let k = 0; k < 3; k++) ec.fillRect(wx + ww * 0.05, wy + wh * (0.35 + k * 0.22), ww * 0.9, wh * 0.04);
      for (let k = 0; k < 10; k++) { ec.fillStyle = `rgba(${R() * 255 | 0},${R() * 255 | 0},${R() * 255 | 0},0.35)`; ec.fillRect(wx + ww * R() * 0.9, wy + wh * (0.2 + 0.22 * R.int(0, 2)), ww * 0.05, wh * 0.1); }
      // window frame + mullions
      cc.strokeStyle = '#141414'; cc.lineWidth = Math.max(2, sw * 0.012); cc.strokeRect(wx, wy, ww, wh);
      ec.fillStyle = '#000'; cc.fillStyle = '#161616';
      for (let k = 1; k < 3; k++) { ec.fillRect(wx + ww * k / 3 - 2, wy, 4, wh); cc.fillRect(wx + ww * k / 3 - 2, wy, 4, wh); }
      // door (glazed)
      const dx = x + sw * 0.7, dw = sw * 0.18;
      cc.fillStyle = '#121416'; cc.fillRect(dx, h * 0.25, dw, h * 0.75);
      cc.fillStyle = mixHex('#1a1e22', glow, 0.1); cc.fillRect(dx + dw * 0.12, h * 0.3, dw * 0.76, h * 0.62);
      cc.fillStyle = '#8a8a86'; cc.fillRect(dx + dw * 0.8, h * 0.58, dw * 0.06, h * 0.08);
      ec.fillStyle = lit ? shade(glow, -60) : '#000'; ec.fillRect(dx + dw * 0.12, h * 0.3, dw * 0.76, h * 0.62);
      // fascia sign board with lettering blocks (lettering is lit at night)
      const bc = R.pick(boards);
      const fy = h * 0.06, fh = h * 0.17;
      cc.fillStyle = bc; cc.fillRect(x + sw * 0.07, fy, sw * 0.86, fh);
      cc.fillStyle = 'rgba(255,255,255,0.08)'; cc.fillRect(x + sw * 0.07, fy, sw * 0.86, fh * 0.12);
      cc.fillStyle = 'rgba(0,0,0,0.3)'; cc.fillRect(x + sw * 0.07, fy + fh * 0.88, sw * 0.86, fh * 0.12);
      const letters = 4 + R.int(0, 5), lw = sw * 0.05, lgap = sw * 0.018;
      let lx = x + sw * 0.5 - (letters * (lw + lgap)) / 2;
      const ink = R() < 0.6 ? '#e8dcc0' : '#d8b25a';
      for (let k = 0; k < letters; k++, lx += lw + lgap) {
        // blocky glyphs: O, U, n, E, H, I shapes cut out of a solid block
        const ty = fy + fh * 0.28, th = fh * 0.44, kind = R.int(0, 5);
        const w = kind === 5 ? lw * 0.35 : lw;
        cc.fillStyle = ink; cc.fillRect(lx, ty, w, th);
        cc.fillStyle = bc;
        if (kind === 0) cc.fillRect(lx + lw * 0.3, ty + th * 0.25, lw * 0.4, th * 0.5);
        else if (kind === 1) cc.fillRect(lx + lw * 0.3, ty, lw * 0.4, th * 0.7);
        else if (kind === 2) cc.fillRect(lx + lw * 0.3, ty + th * 0.3, lw * 0.4, th * 0.7);
        else if (kind === 3) { cc.fillRect(lx + lw * 0.3, ty + th * 0.2, lw * 0.7, th * 0.2); cc.fillRect(lx + lw * 0.3, ty + th * 0.6, lw * 0.7, th * 0.2); }
        else if (kind === 4) { cc.fillRect(lx + lw * 0.3, ty, lw * 0.4, th * 0.38); cc.fillRect(lx + lw * 0.3, ty + th * 0.62, lw * 0.4, th * 0.38); }
        if (lit) { ec.fillStyle = shade(glow, -30); ec.fillRect(lx, ty, w, th); }
        if (kind === 5) lx -= lw * 0.65;
      }
    }
    return { map: tex(color), emissiveMap: tex(emis) };
  });
}

// ------------------------------------------------------------------ neon signs atlas (4x4) — original fictional names
export const SIGN_WORDS = ['NOODLES', 'OPEN 24H', 'MOTEL', 'GARAGE', 'PHARMACY', 'CAFE', 'LIQUOR', 'ARCADE', 'HOTEL', 'SUSHI', 'BAR', 'PAWN', 'DINER', 'TATTOO', 'KARAOKE', 'LAUNDRY'];
export function neonAtlas() {
  return cached('neon', () => {
    const n = Math.min(SIZE, 1024), cell = n / 4;
    const c = canvas(n);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, n, n);
    const colors = ['#ff2a6d', '#05d9e8', '#ffd319', '#39ff14', '#ff6c11', '#b967ff', '#ff3864', '#00f0ff'];
    SIGN_WORDS.forEach((w, i) => {
      const x = (i % 4) * cell, y = Math.floor(i / 4) * cell;
      const col = colors[i % colors.length];
      ctx.save();
      ctx.translate(x + cell / 2, y + cell / 2);
      // backing box
      ctx.fillStyle = 'rgba(10,10,14,1)';
      ctx.fillRect(-cell * 0.47, -cell * 0.2, cell * 0.94, cell * 0.4);
      ctx.strokeStyle = col; ctx.lineWidth = cell * 0.012; ctx.shadowColor = col; ctx.shadowBlur = cell * 0.05;
      ctx.strokeRect(-cell * 0.44, -cell * 0.17, cell * 0.88, cell * 0.34);
      let fs = cell * 0.2;
      ctx.font = `bold ${fs}px "Arial Narrow", Arial, sans-serif`;
      while (ctx.measureText(w).width > cell * 0.8 && fs > 8) { fs -= 2; ctx.font = `bold ${fs}px "Arial Narrow", Arial, sans-serif`; }
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff'; ctx.shadowBlur = cell * 0.08;
      ctx.fillText(w, 0, cell * 0.01);
      ctx.fillStyle = col; ctx.globalAlpha = 0.6; ctx.fillText(w, 0, cell * 0.01);
      ctx.restore();
    });
    const t = tex(c, { repeat: false });
    return { map: t, emissiveMap: t };
  });
}

// ------------------------------------------------------------------ road markings atlas (8x8 cells)
// cells: 0 white solid, 1 yellow solid, 2 white dashed, 3 crosswalk bar, 4 stop line, 5 arrow straight,
// 6 arrow left, 7 arrow right, 8 manhole, 9 drain grate, 10 parking stall line, 11 double yellow
export function markingsAtlas() {
  return cached('markings', () => {
    const n = Math.min(SIZE, 1024), cell = n / 4;
    const c = canvas(n);
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, n, n);
    const worn = (x, y) => {
      // wear mask: erase random speckles
      ctx.save(); ctx.globalCompositeOperation = 'destination-out';
      const R = rng(x * 7 + y);
      for (let i = 0; i < 260; i++) { ctx.fillStyle = `rgba(0,0,0,${R() * 0.6})`; ctx.fillRect(x + R() * cell, y + R() * cell, 1 + R() * 3, 1 + R() * 3); }
      ctx.restore();
    };
    const cellXY = (i) => [(i % 4) * cell, Math.floor(i / 4) * cell];
    const W = '#e8e6df', Y = '#c9a232';
    let [x, y] = cellXY(0); ctx.fillStyle = W; ctx.fillRect(x + cell * 0.3, y, cell * 0.4, cell); worn(x, y);
    [x, y] = cellXY(1); ctx.fillStyle = Y; ctx.fillRect(x + cell * 0.3, y, cell * 0.4, cell); worn(x, y);
    [x, y] = cellXY(2); ctx.fillStyle = W; ctx.fillRect(x + cell * 0.3, y + cell * 0.1, cell * 0.4, cell * 0.8); worn(x, y);
    [x, y] = cellXY(3); ctx.fillStyle = W; ctx.fillRect(x + cell * 0.1, y, cell * 0.8, cell); worn(x, y);
    [x, y] = cellXY(4); ctx.fillStyle = W; ctx.fillRect(x, y + cell * 0.25, cell, cell * 0.5); worn(x, y);
    const arrow = (i, turn) => {
      const [ax, ay] = cellXY(i);
      ctx.save(); ctx.translate(ax + cell / 2, ay + cell / 2); ctx.fillStyle = W;
      ctx.beginPath();
      ctx.moveTo(-cell * 0.06, cell * 0.45); ctx.lineTo(cell * 0.06, cell * 0.45); ctx.lineTo(cell * 0.06, -cell * 0.05);
      if (turn === 0) { ctx.lineTo(cell * 0.16, -cell * 0.05); ctx.lineTo(0, -cell * 0.45); ctx.lineTo(-cell * 0.16, -cell * 0.05); ctx.lineTo(-cell * 0.06, -cell * 0.05); }
      else {
        const s = turn;
        ctx.lineTo(cell * 0.06 * s, -cell * 0.05);
        ctx.quadraticCurveTo(cell * 0.06 * s, -cell * 0.2, -cell * 0.12 * s, -cell * 0.2);
        ctx.lineTo(-cell * 0.12 * s, -cell * 0.3); ctx.lineTo(-cell * 0.36 * s, -cell * 0.14); ctx.lineTo(-cell * 0.12 * s, cell * 0.02); ctx.lineTo(-cell * 0.12 * s, -cell * 0.08);
        ctx.quadraticCurveTo(-cell * 0.06 * s, -cell * 0.08, -cell * 0.06 * s, -cell * 0.02);
      }
      ctx.closePath(); ctx.fill(); ctx.restore(); worn(ax, ay);
    };
    arrow(5, 0); arrow(6, 1); arrow(7, -1);
    // manhole
    [x, y] = cellXY(8);
    ctx.save(); ctx.translate(x + cell / 2, y + cell / 2);
    ctx.fillStyle = '#2b2b2b'; ctx.beginPath(); ctx.arc(0, 0, cell * 0.46, 0, 7); ctx.fill();
    ctx.strokeStyle = '#555'; ctx.lineWidth = cell * 0.03; ctx.beginPath(); ctx.arc(0, 0, cell * 0.42, 0, 7); ctx.stroke();
    ctx.strokeStyle = '#3d3d3d'; ctx.lineWidth = cell * 0.015;
    for (let k = -4; k <= 4; k++) { ctx.beginPath(); ctx.moveTo(-cell * 0.35, k * cell * 0.08); ctx.lineTo(cell * 0.35, k * cell * 0.08); ctx.stroke(); ctx.beginPath(); ctx.moveTo(k * cell * 0.08, -cell * 0.35); ctx.lineTo(k * cell * 0.08, cell * 0.35); ctx.stroke(); }
    ctx.restore();
    // drain grate
    [x, y] = cellXY(9);
    ctx.fillStyle = '#1e1e1e'; ctx.fillRect(x + cell * 0.1, y + cell * 0.3, cell * 0.8, cell * 0.4);
    ctx.fillStyle = '#050505'; for (let k = 0; k < 9; k++) ctx.fillRect(x + cell * (0.14 + k * 0.08), y + cell * 0.34, cell * 0.04, cell * 0.32);
    [x, y] = cellXY(10); ctx.fillStyle = W; ctx.fillRect(x + cell * 0.42, y, cell * 0.16, cell); worn(x, y);
    [x, y] = cellXY(11); ctx.fillStyle = Y; ctx.fillRect(x + cell * 0.18, y, cell * 0.24, cell); ctx.fillRect(x + cell * 0.58, y, cell * 0.24, cell); worn(x, y);
    // 12: lane wear — polished dark wheel tracks with a faint oily centre line (stretched along lanes)
    [x, y] = cellXY(12);
    {
      const g = ctx.createLinearGradient(x, 0, x + cell, 0);
      const stops = [[0, 0], [0.14, 0.0], [0.24, 0.42], [0.34, 0.0], [0.46, 0.0], [0.5, 0.18], [0.54, 0.0], [0.66, 0.0], [0.76, 0.42], [0.86, 0.0], [1, 0]];
      for (const [t, a] of stops) g.addColorStop(t, `rgba(12,12,14,${a})`);
      ctx.fillStyle = g; ctx.fillRect(x, y, cell, cell);
    }
    // 13: asphalt repair patch (darker, sealed edges)
    [x, y] = cellXY(13);
    {
      const R2 = rng(1313);
      ctx.fillStyle = 'rgba(18,18,20,0.55)'; ctx.fillRect(x + cell * 0.06, y + cell * 0.06, cell * 0.88, cell * 0.88);
      ctx.strokeStyle = 'rgba(8,8,8,0.8)'; ctx.lineWidth = cell * 0.025; ctx.strokeRect(x + cell * 0.06, y + cell * 0.06, cell * 0.88, cell * 0.88);
      for (let i = 0; i < 200; i++) { ctx.fillStyle = `rgba(255,255,255,${R2() * 0.08})`; ctx.fillRect(x + cell * (0.08 + R2() * 0.84), y + cell * (0.08 + R2() * 0.84), 2, 2); }
    }
    // 14: oil / fluid stain
    [x, y] = cellXY(14);
    {
      const R3 = rng(1414);
      for (let i = 0; i < 6; i++) {
        const cx = x + cell * (0.3 + R3() * 0.4), cy = y + cell * (0.3 + R3() * 0.4), r = cell * (0.12 + R3() * 0.2);
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, 'rgba(5,5,8,0.55)'); g.addColorStop(1, 'rgba(5,5,8,0)');
        ctx.fillStyle = g; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      }
    }
    const t = tex(c, { repeat: false });
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  });
}
export const MARK = { WHITE: 0, YELLOW: 1, DASH: 2, CROSS: 3, STOP: 4, ARROW: 5, ARROW_L: 6, ARROW_R: 7, MANHOLE: 8, DRAIN: 9, STALL: 10, DOUBLE_YELLOW: 11, WEAR: 12, PATCH: 13, STAIN: 14 };
export function markUV(i) { const u0 = (i % 4) / 4, v0 = 1 - (Math.floor(i / 4) + 1) / 4; return [u0 + 0.002, v0 + 0.002, u0 + 0.248, v0 + 0.248]; }

// ------------------------------------------------------------------ sprites / misc
export function radialGlow(inner = 'rgba(255,255,255,1)', mid = 'rgba(255,255,255,0.35)') {
  return cached('glow' + inner + mid, () => {
    const n = 128, c = canvas(n), ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    // (dying away as glare does, fast and then slowly to nothing: faded in a straight line it had an edge - on the
    // screen a twentieth of the light is a quarter as bright - and every lamp at night was a ball)
    const [r, gr, b, a] = mid.match(/[\d.]+/g).map(Number), at = (k) => `rgba(${r},${gr},${b},${(a * k).toFixed(4)})`;
    g.addColorStop(0, inner); g.addColorStop(0.07, inner); g.addColorStop(0.22, at(1)); g.addColorStop(0.36, at(0.42)); g.addColorStop(0.52, at(0.16)); g.addColorStop(0.7, at(0.05)); g.addColorStop(0.86, at(0.012)); g.addColorStop(1, at(0));
    ctx.fillStyle = g; ctx.fillRect(0, 0, n, n);
    return tex(c, { repeat: false, aniso: false });
  });
}
export function lightPool() {
  return cached('pool', () => {
    const n = 256, c = canvas(n), ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.3, 'rgba(255,255,255,0.45)'); g.addColorStop(0.65, 'rgba(255,255,255,0.12)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, n, n);
    return tex(c, { repeat: false, aniso: false });
  });
}
// light as brightness, not as cover: stored sRGB, a dark road at night shows no steps in it (as 8-bit alpha it did,
// ring by ring). f(x, y), 0-1 each way -> 0-1. For layers that add their light
const lightMap = (w, h, f) => {
  const c = canvas(w, h), ctx = c.getContext('2d'), I = ctx.createImageData(w, h), D = I.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = Math.max(0, Math.min(1, f((x + 0.5) / w, (y + 0.5) / h))), o = (y * w + x) * 4;
    D[o] = D[o + 1] = D[o + 2] = Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)); D[o + 3] = 255;
  }
  ctx.putImageData(I, 0, 0);
  return tex(c, { repeat: false, aniso: false });
};
// a street lamp's light on the ground: as a lamp 7 m up lights it, brightest underneath, thinning out to nothing at 12 m
export const lampPool = () => cached('lampPool', () => lightMap(128, 128, (x, y) => {
  const r = Math.hypot(x - 0.5, y - 0.5) * 24, k = Math.max(0, 1 - (r / 12) ** 2);
  return 0.9 * k * k / (1 + (r / 5.5) ** 2) ** 2;
}));
// what a car's dipped headlights throw on the road, seen from above: from its lamps (the picture's top edge) out ahead,
// a fan opening from the car's width, strongest a few metres on and thinning out, in two beams where they leave it
export const roadBeam = () => cached('roadBeam', () => {
  const ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, g = (q, s) => Math.exp(-(q * q) / (s * s) * 2);
  return lightMap(96, 192, (x, t) => {
    const u = x * 2 - 1, wide = 0.2 + 0.62 * t ** 0.75, two = 1 - ss(0.04, 0.3, t);
    const side = g(u, wide) * (1 - two) + (g(u - 0.13, wide * 0.72 + 0.06) + g(u + 0.13, wide * 0.72 + 0.06)) * 0.66 * two;
    return 0.92 * side * ss(0, 0.16, t) * (1 - ss(0.12, 1, t)) ** 1.2 * (1 - ss(0.75, 1, Math.abs(u)));
  });
});
// vertical streak used for wet-road light reflections
export function streak() {
  return cached('streak', () => {
    const w = 64, h = 256, c = canvas(w, h), ctx = c.getContext('2d');
    const gx = ctx.createLinearGradient(0, 0, w, 0);
    gx.addColorStop(0, 'rgba(255,255,255,0)'); gx.addColorStop(0.5, 'rgba(255,255,255,1)'); gx.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gx; ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'destination-in';
    const gy = ctx.createLinearGradient(0, 0, 0, h);
    gy.addColorStop(0, 'rgba(0,0,0,0)'); gy.addColorStop(0.2, 'rgba(0,0,0,0.9)'); gy.addColorStop(0.45, 'rgba(0,0,0,0.5)'); gy.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gy; ctx.fillRect(0, 0, w, h);
    return tex(c, { repeat: false, aniso: false });
  });
}
export function smokePuff() {
  return cached('smoke', () => {
    const n = 128, c = canvas(n), ctx = c.getContext('2d');
    const nz = noiseCanvas(n, 9, 4, 4, 120, 255);
    const g = ctx.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.6, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, n, n);
    ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(nz, 0, 0);
    ctx.globalCompositeOperation = 'destination-in'; ctx.fillStyle = g; ctx.fillRect(0, 0, n, n);
    return tex(c, { repeat: false, aniso: false });
  });
}
export function grass() {
  return cached('grass', () => {
    const n = Math.min(SIZE, 1024);
    const c = noiseCanvas(n, 21, 6, 8, 0, 255);
    const ctx = c.getContext('2d');
    ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = '#3d5a2a'; ctx.fillRect(0, 0, n, n);
    ctx.globalCompositeOperation = 'source-over';
    const R = rng(4);
    for (let i = 0; i < n * 6; i++) { ctx.fillStyle = `rgba(${40 + R() * 40},${70 + R() * 50},${20 + R() * 20},0.5)`; ctx.fillRect(R() * n, R() * n, 1, 2 + R() * 3); }
    return { map: tex(c) };
  });
}
// The ground's detail, as data (not a colour): r = blades and tufts (fine, contrasty: the grass's own shadows), g =
// clumps a few metres across, b = broad patches. The terrain shader lays each over the ground at its own scale, and
// the blades again as relief.
export function groundDetail() {
  return cached('groundDetail', () => {
    const n = Math.min(SIZE, 1024);
    const R = rng(91);
    // blades: short strokes, light and dark, leaning a little, over fine noise (drawn wrapped, so it tiles)
    const bl = noiseCanvas(n, 51, 4, 96, 70, 170), bc = bl.getContext('2d');
    bc.lineCap = 'round';
    for (let i = 0; i < n * 26; i++) {
      const x = R() * n, y = R() * n, len = 3 + R() * R() * 11, lean = (R() - 0.5) * 5, v = R() < 0.42 ? 25 + R() * 60 : 150 + R() * 105;
      bc.strokeStyle = `rgba(${v},${v},${v},${0.35 + R() * 0.45})`; bc.lineWidth = 0.8 + R() * 1.1;
      for (const [ox, oy] of [[0, 0], [x < 12 ? n : x > n - 12 ? -n : 0, 0], [0, y < 14 ? n : 0]]) { if ((ox || oy) === 0 && (ox !== 0 || oy !== 0)) continue; bc.beginPath(); bc.moveTo(x + ox, y + oy); bc.lineTo(x + ox + lean, y + oy - len); bc.stroke(); }
    }
    const clump = noiseCanvas(n, 52, 5, 10), patchC = noiseCanvas(n, 53, 4, 4);
    const out = canvas(n), oc = out.getContext('2d'), img = oc.createImageData(n, n);
    const a = bc.getImageData(0, 0, n, n).data, b = clump.getContext('2d').getImageData(0, 0, n, n).data, c = patchC.getContext('2d').getImageData(0, 0, n, n).data;
    for (let i = 0; i < n * n * 4; i += 4) { img.data[i] = a[i]; img.data[i + 1] = b[i]; img.data[i + 2] = c[i]; img.data[i + 3] = 255; }
    oc.putImageData(img, 0, 0);
    return { map: tex(out, { srgb: false }) };
  });
}
export function dirt() {
  return cached('dirt', () => {
    const n = Math.min(SIZE, 1024);
    const c = noiseCanvas(n, 31, 6, 6, 0, 255);
    const ctx = c.getContext('2d');
    ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = '#6e5a44'; ctx.fillRect(0, 0, n, n);
    return { map: tex(c), normalMap: tex(normalFromHeight(noiseCanvas(n, 32, 5, 8), 3), { srgb: false }) };
  });
}
export function roofTex() {
  return cached('roof', () => {
    const n = Math.min(SIZE, 512);
    const c = noiseCanvas(n, 51, 5, 8, 50, 110);
    return { map: tex(c), normalMap: tex(normalFromHeight(noiseCanvas(n, 52, 3, 16), 2), { srgb: false }) };
  });
}
export function shingles() {
  return cached('shingles', () => {
    const n = Math.min(SIZE, 512);
    const c = canvas(n), ctx = c.getContext('2d'), h = canvas(n), hc = h.getContext('2d');
    ctx.fillStyle = '#6a6a6a'; ctx.fillRect(0, 0, n, n); hc.fillStyle = '#888'; hc.fillRect(0, 0, n, n);
    const R = rng(8);
    const rw = n / 16, rh = n / 16;
    for (let y = 0; y < n; y += rh) for (let x = -rw; x < n; x += rw) {
      const off = (Math.floor(y / rh) % 2) * rw / 2; const v = 90 + R() * 60;
      ctx.fillStyle = `rgb(${v},${v},${v})`; ctx.fillRect(x + off, y, rw - 1, rh - 1);
      const g = hc.createLinearGradient(0, y, 0, y + rh); g.addColorStop(0, '#fff'); g.addColorStop(1, '#333'); hc.fillStyle = g; hc.fillRect(x + off, y, rw - 1, rh - 1);
    }
    return { map: tex(c), normalMap: tex(normalFromHeight(h, 2), { srgb: false }) };
  });
}
export function containerTex() {
  return cached('container', () => {
    const n = Math.min(SIZE, 512);
    const c = canvas(n), ctx = c.getContext('2d'), h = canvas(n), hc = h.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, n, n);
    for (let x = 0; x < n; x += n / 32) {
      const g = hc.createLinearGradient(x, 0, x + n / 32, 0); g.addColorStop(0, '#eee'); g.addColorStop(0.5, '#555'); g.addColorStop(1, '#eee'); hc.fillStyle = g; hc.fillRect(x, 0, n / 32, n);
      ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(x + n / 64, 0, n / 64, n);
    }
    const rust = noiseCanvas(n, 61, 5, 8, 0, 255);
    ctx.globalAlpha = 0.25; ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(rust, 0, 0);
    return { map: tex(c), normalMap: tex(normalFromHeight(h, 2), { srgb: false }) };
  });
}
// 2x2 atlas of leaf clusters (alpha-tested cards); cell 3 is the darker inner foliage
export function leaves() {
  return cached('leaves', () => {
    const n = 512, c = canvas(n), ctx = c.getContext('2d');
    const R = rng(12);
    ctx.clearRect(0, 0, n, n);
    const cs = n / 2;
    for (let cell = 0; cell < 4; cell++) {
      const ox = (cell % 2) * cs, oy = (1 - Math.floor(cell / 2)) * cs; // canvas y is flipped vs uv
      const dark = cell === 3;
      // a few sub-clusters make an irregular outline
      const subs = [];
      for (let k = 0; k < 5; k++) subs.push([cs / 2 + (R() - 0.5) * cs * 0.4, cs / 2 + (R() - 0.5) * cs * 0.4, cs * (0.2 + R() * 0.1)]);
      // a few twigs under the leaves
      ctx.strokeStyle = 'rgba(60,45,30,0.9)'; ctx.lineWidth = 1.5;
      for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(ox + cs / 2, oy + cs / 2); ctx.lineTo(ox + cs / 2 + (R() - 0.5) * cs * 0.6, oy + cs / 2 + (R() - 0.5) * cs * 0.6); ctx.stroke(); }
      for (let i = 0; i < 420; i++) {
        const [sx, sy, sr] = subs[i % subs.length];
        const a = R() * Math.PI * 2, r = Math.sqrt(R()) * sr;
        const x = ox + sx + Math.cos(a) * r, y = oy + sy + Math.sin(a) * r;
        if (x < ox + 6 || x > ox + cs - 6 || y < oy + 6 || y > oy + cs - 6) continue;
        const t = R();
        const light = dark ? 0.45 + t * 0.3 : 0.7 + t * 0.5;
        const rr = (46 + R() * 34) * light, gg = (92 + R() * 40) * light, bb = (30 + R() * 14) * light;
        const ang = a + (R() - 0.5) * 1.2, L = 5 + R() * 5, W = 2.2 + R() * 1.6;
        ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
        ctx.fillStyle = `rgb(${rr | 0},${gg | 0},${bb | 0})`;
        ctx.beginPath(); ctx.ellipse(0, 0, L, W, 0, 0, 7); ctx.fill();
        ctx.fillStyle = `rgba(255,255,220,${dark ? 0.04 : 0.12})`; ctx.fillRect(-L * 0.8, -0.4, L * 1.6, 0.8); // midrib sheen
        ctx.restore();
      }
    }
    const t = cutoutTexture(c); t.anisotropy = 1;
    return t;
  });
}
export function waterNormal() {
  return cached('water', () => {
    const n = 512;
    return tex(normalFromHeight(noiseCanvas(n, 71, 5, 8), 4), { srgb: false });
  });
}
export function tireTread() {
  return cached('tread', () => {
    const w = 64, h = 512, c = canvas(w, h), ctx = c.getContext('2d');
    ctx.fillStyle = 'rgb(128,128,255)'; ctx.fillRect(0, 0, w, h);
    const hc = canvas(w, h), hx = hc.getContext('2d');
    hx.fillStyle = '#aaa'; hx.fillRect(0, 0, w, h);
    hx.fillStyle = '#222';
    for (let y = 0; y < h; y += 16) { hx.fillRect(w * 0.2, y, w * 0.08, 10); hx.fillRect(w * 0.72, y + 8, w * 0.08, 10); }
    hx.fillRect(w * 0.47, 0, w * 0.06, h);
    return tex(normalFromHeight(hc, 3), { srgb: false });
  });
}
export function skidTex() {
  return cached('skid', () => {
    const w = 64, h = 64, c = canvas(w, h), ctx = c.getContext('2d');
    // rubber streaks: dense core with tread-groove striations and soft edges
    for (let x = 0; x < w; x++) {
      const e = Math.min(1, Math.min(x, w - 1 - x) / 6);
      const a = e * (0.72 + 0.28 * Math.sin(x * 1.3) * Math.random());
      ctx.fillStyle = `rgba(0,0,0,${a})`; ctx.fillRect(x, 0, 1, h);
    }
    return tex(c, { aniso: false });
  });
}
export function moonTex() {
  return cached('moon', () => {
    const n = 256, c = canvas(n), ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(n / 2, n / 2, n * 0.18, n / 2, n / 2, n / 2);
    g.addColorStop(0, 'rgba(255,255,245,1)'); g.addColorStop(0.35, 'rgba(210,220,255,0.25)'); g.addColorStop(1, 'rgba(160,180,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, n, n);
    const nz = noiseCanvas(64, 81, 4, 4, 180, 255);
    ctx.save(); ctx.beginPath(); ctx.arc(n / 2, n / 2, n * 0.19, 0, 7); ctx.clip(); ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(nz, n * 0.3, n * 0.3, n * 0.4, n * 0.4); ctx.restore();
    return tex(c, { repeat: false, aniso: false });
  });
}
export function cloudTex() {
  return cached('clouds', () => {
    const n = 512;
    const f = fbm(n, 91, 6, 3);
    const c = canvas(n), ctx = c.getContext('2d');
    const img = ctx.createImageData(n, n);
    for (let i = 0; i < n * n; i++) { const v = Math.max(0, (f[i] - 0.45) * 3); img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = 255; img.data[i * 4 + 3] = Math.min(255, v * 255); }
    ctx.putImageData(img, 0, 0);
    return tex(c, { aniso: false });
  });
}

// A dipped headlamp's beam, as it falls on a wall straight ahead (what a SpotLight throws: SpotLight.map), over a square
// `half` radians either side of dead ahead: bright in a flat band just under the horizon, thinning downward to the
// bumper and out to the sides; a sharp edge along the top, level across the oncoming side and rising 15 degrees on
// the near side (India keeps left: the verge, its walkers and its signs are on the left); and a few parts in a
// hundred spilled over it. Walls close ahead are lit to the lamp's height and no further, as they are.
export function dippedBeam(half) {
  return cached('dipped' + half.toFixed(3), () => {
    const n = half > 0.8 ? 1024 : 512, c = canvas(n), x = c.getContext('2d'), im = x.createImageData(n, n), T = Math.tan(half), D = 180 / Math.PI;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const a = Math.atan(((i + 0.5) / n * 2 - 1) * T) * D, e = Math.atan((1 - (j + 0.5) / n * 2) * T) * D;   // degrees right, degrees up
      const cut = -0.6 + (a < 0 ? Math.min(3.2, -a * Math.tan(15 / D)) : 0);
      const under = 1 / (1 + Math.exp((e - cut) / 0.16)), down = cut - e;
      const band = 0.42 * Math.exp(-(((down - 0.9) / 2.2) ** 2)) + 0.4 * Math.exp(-Math.max(0, down) / 9) + 0.16 * Math.exp(-Math.max(0, down) / 24);
      const side = 0.6 * Math.exp(-((a / 14) ** 2)) + 0.42 * Math.exp(-((a / 28) ** 2));
      const rim = Math.max(0, 1 - (Math.hypot(a, e) / (half * D)) ** 3) ** 1.5;
      const v = (under * band * side + 0.022 * Math.exp(-((a / 20) ** 2) - ((e / 14) ** 2))) * rim;
      const q = Math.round(255 * Math.pow(Math.min(1, v), 1 / 2.2)), o = (j * n + i) * 4;
      im.data[o] = q; im.data[o + 1] = q; im.data[o + 2] = q; im.data[o + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    const t = tex(c, { repeat: false, aniso: false }); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
  });
}

// Noise for the sky's cloud layer (Environment), tiling, linear: r = the clouds' shapes, g = their broken edges,
// b = the slow change from clear stretches to banks of cloud.
export function cloudNoise() {
  return cached('cloudNoise', () => {
    const n = 512;
    const shape = fbm(n, 211, 5, 6), edge = fbm(n, 223, 5, 8), bank = fbm(n, 229, 4, 3);
    const c = canvas(n), ctx = c.getContext('2d');
    const img = ctx.createImageData(n, n);
    for (let i = 0; i < n * n; i++) { img.data[i * 4] = shape[i] * 255; img.data[i * 4 + 1] = edge[i] * 255; img.data[i * 4 + 2] = bank[i] * 255; img.data[i * 4 + 3] = 255; }
    ctx.putImageData(img, 0, 0);
    return tex(c, { srgb: false, aniso: false });
  });
}

// Vinyl livery patterns drawn over the base paint color (u = length, v = around the body).
export const VINYLS = ['None', 'Racing Stripes', 'Side Flames', 'Split Two-Tone', 'Circuit Lines', 'Shards'];
export function vinylTexture(index, base, accent) {
  const w = 512, h = 256;
  const c = canvas(w, h), ctx = c.getContext('2d');
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = accent; ctx.strokeStyle = accent;
  // v: 0 = floor center, ~0.3 = rocker, 0.6 = beltline, 1 = roof center; u: 0 rear -> 1 front
  const V = (v) => h - v * h;
  if (index === 1) { ctx.fillRect(0, V(1.0), w, h * 0.035); ctx.fillRect(0, V(0.955), w, h * 0.03); }
  else if (index === 2) {
    ctx.beginPath(); ctx.moveTo(w * 0.95, V(0.32));
    for (let i = 0; i < 7; i++) { const x = w * (0.9 - i * 0.07); ctx.lineTo(x, V(0.5 + (i % 2) * 0.1)); ctx.lineTo(x - w * 0.03, V(0.36)); }
    ctx.lineTo(w * 0.35, V(0.32)); ctx.closePath(); ctx.fill();
  } else if (index === 3) { ctx.fillRect(0, V(0.46), w, h * 0.46); }
  else if (index === 4) {
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i++) { ctx.beginPath(); const y = V(0.35 + i * 0.035); ctx.moveTo(0, y); ctx.lineTo(w * (0.3 + i * 0.05), y); ctx.lineTo(w * (0.35 + i * 0.05), y - 12); ctx.lineTo(w, y - 12); ctx.stroke(); }
  } else if (index === 5) {
    const R = rng(5);
    for (let i = 0; i < 14; i++) { ctx.beginPath(); const x = R() * w, y = V(0.3 + R() * 0.3); ctx.moveTo(x, y); ctx.lineTo(x + 40 + R() * 60, y - 10 - R() * 30); ctx.lineTo(x + 20 + R() * 40, y + 5); ctx.closePath(); ctx.fill(); }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = ANISO;
  return t;
}

// ------------------------------------------------------------------ car detail maps
// Paint albedo (vinyl + panel shut lines + window trim) and a matching groove normal map, drawn from
// the per-model panel layout exported by the model generator (u = along the car, v = around it).
// shareKey: AI cars with identical liveries (police, racers) share one cached texture pair, marked
// userData.shared so per-vehicle disposal leaves it alone. Player paint stays per-instance.
export function carPaintTexture(vinyl, base, accent, panels, shareKey = null) {
  if (shareKey) {
    return cached('paint:' + shareKey, () => carPaintTexture(vinyl, base, accent, panels));
  }
  const w = panels?.width || 1024, h = panels?.height || 512;
  const c = canvas(w, h), ctx = c.getContext('2d');
  if (vinyl) ctx.drawImage(vinylTexture(vinyl, base, accent).image, 0, 0, w, h);
  else { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h); }
  const X = (u) => u * w, Y = (v) => (1 - v) * h;
  if (panels) {
    const lw = Math.max(1.5, w / 600);
    ctx.lineCap = 'round';
    for (const [u0, v0, u1, v1] of panels.lines) {
      ctx.strokeStyle = vinyl ? 'rgba(8,8,10,0.85)' : 'rgba(10,10,12,0.9)'; ctx.lineWidth = lw;
      ctx.beginPath(); ctx.moveTo(X(u0), Y(v0)); ctx.lineTo(X(u1), Y(v1)); ctx.stroke();
    }
    for (const [u0, v0, u1, v1, kind] of panels.rects) {
      if (kind === 'round') {
        ctx.strokeStyle = 'rgba(10,10,12,0.8)'; ctx.lineWidth = lw;
        ctx.beginPath(); ctx.ellipse((X(u0) + X(u1)) / 2, (Y(v0) + Y(v1)) / 2, Math.abs(X(u1) - X(u0)) / 2, Math.abs(Y(v1) - Y(v0)) / 2, 0, 0, Math.PI * 2); ctx.stroke();
      } else { ctx.fillStyle = 'rgba(20,20,24,0.9)'; ctx.fillRect(X(u0), Y(v1), X(u1) - X(u0), Y(v0) - Y(v1)); }
    }
    for (const [u0, v0, u1, v1] of panels.trims) {
      ctx.fillStyle = '#0c0d0f'; ctx.fillRect(X(u0), Y(v1), X(u1) - X(u0), Y(v0) - Y(v1));
    }
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = ANISO;
  return { map, normalMap: panelNormals(panels, w, h) };
}

// the panel grooves' normal map: the model's panel layout alone, whatever the paint, so made once per model and shared
// (userData.shared: left alone when one car's paint is disposed). Per pixel, it was most of a new livery's time - a
// street racer's spawn a 120 ms frame
const PANEL_NORMALS = new WeakMap(), NO_PANELS = {};
export function panelNormals(panels, w = panels?.width || 1024, h = panels?.height || 512) {
  const key = panels || NO_PANELS;
  let t = PANEL_NORMALS.get(key);
  if (t) return t;
  const hc = canvas(w, h), hx = hc.getContext('2d');
  hx.fillStyle = '#808080'; hx.fillRect(0, 0, w, h);
  const X = (u) => u * w, Y = (v) => (1 - v) * h;
  if (panels) {
    const lw = Math.max(1.5, w / 600);
    hx.lineCap = 'round';
    for (const [u0, v0, u1, v1] of panels.lines) {
      hx.strokeStyle = '#000'; hx.lineWidth = lw * 2.2;
      hx.beginPath(); hx.moveTo(X(u0), Y(v0)); hx.lineTo(X(u1), Y(v1)); hx.stroke();
    }
    for (const [u0, v0, u1, v1, kind] of panels.rects) {
      if (kind === 'round') {
        hx.strokeStyle = '#000'; hx.lineWidth = lw * 2;
        hx.beginPath(); hx.ellipse((X(u0) + X(u1)) / 2, (Y(v0) + Y(v1)) / 2, Math.abs(X(u1) - X(u0)) / 2, Math.abs(Y(v1) - Y(v0)) / 2, 0, 0, Math.PI * 2); hx.stroke();
      } else { hx.fillStyle = '#303030'; hx.fillRect(X(u0), Y(v1), X(u1) - X(u0), Y(v0) - Y(v1)); }
    }
  }
  t = new THREE.CanvasTexture(normalFromHeight(hc, 1.6));
  t.anisotropy = ANISO; t.userData.shared = true;
  PANEL_NORMALS.set(key, t);
  return t;
}

// Headlight unit: dark reflector housing, two projector lenses and an LED daytime-running strip.
export function headlightTextures() {
  return cached('headlamp', () => {
    const w = 256, h = 128;
    const c = canvas(w, h), ctx = c.getContext('2d'), e = canvas(w, h), ex = e.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2a2f36'); g.addColorStop(1, '#0d0f12');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ex.fillStyle = '#000'; ex.fillRect(0, 0, w, h);
    for (const cx of [w * 0.3, w * 0.62]) {
      const rg = ctx.createRadialGradient(cx, h * 0.5, 2, cx, h * 0.5, h * 0.3);
      rg.addColorStop(0, '#f4f8ff'); rg.addColorStop(0.45, '#9aa6b4'); rg.addColorStop(0.5, '#3a4048'); rg.addColorStop(1, '#1a1d22');
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(cx, h * 0.5, h * 0.3, 0, 7); ctx.fill();
      const eg = ex.createRadialGradient(cx, h * 0.5, 1, cx, h * 0.5, h * 0.26);
      eg.addColorStop(0, '#ffffff'); eg.addColorStop(0.6, '#b8c4d8'); eg.addColorStop(1, '#000');
      ex.fillStyle = eg; ex.beginPath(); ex.arc(cx, h * 0.5, h * 0.26, 0, 7); ex.fill();
    }
    // LED strip along the lower edge (u runs along the car length, v up)
    ctx.fillStyle = '#e8eef8'; ctx.fillRect(w * 0.08, h * 0.84, w * 0.84, h * 0.07);
    ex.fillStyle = '#ffffff'; ex.fillRect(w * 0.08, h * 0.84, w * 0.84, h * 0.07);
    ctx.strokeStyle = '#555c66'; ctx.lineWidth = 3; ctx.strokeRect(1.5, 1.5, w - 3, h - 3);
    const map = tex(c, { repeat: false }), emissiveMap = tex(e, { repeat: false });
    return { map, emissiveMap };
  });
}

// Tail light: smoked red lens with segmented light bars and an inner reflector pattern.
export function taillightTextures() {
  return cached('taillamp', () => {
    const w = 256, h = 128;
    const c = canvas(w, h), ctx = c.getContext('2d'), e = canvas(w, h), ex = e.getContext('2d');
    ctx.fillStyle = '#3a060a'; ctx.fillRect(0, 0, w, h);
    ex.fillStyle = '#120000'; ex.fillRect(0, 0, w, h);
    for (let i = 0; i < 3; i++) {
      const y = h * (0.2 + i * 0.26);
      ctx.fillStyle = '#9a1018'; ctx.fillRect(w * 0.06, y, w * 0.88, h * 0.12);
      ex.fillStyle = '#ffffff'; ex.fillRect(w * 0.06, y, w * 0.88, h * 0.12);
    }
    for (let x = 0; x < w; x += 10) { ex.fillStyle = 'rgba(0,0,0,0.35)'; ex.fillRect(x, 0, 3, h); }
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(0, 0, w, h * 0.12);
    return { map: tex(c, { repeat: false }), emissiveMap: tex(e, { repeat: false }) };
  });
}

// ------------------------------------------------------------------ storefront awnings
// 4 rows = 4 fabric schemes; u repeats every stripe pair along the awning, the lower part of each
// row is the hanging valance with a darker hem
export function awningAtlas() {
  return cached('awning', () => {
    const w = 128, h = 256, c = canvas(w, h), ctx = c.getContext('2d');
    const schemes = [['#8a1d1a', '#e4dccb'], ['#1f4a33', '#e2d8bf'], ['#1d2b4c', '#d6d6d2'], ['#5b1b22', '#6a232b']];
    const rh = h / 4;
    schemes.forEach(([a, b], r) => {
      const y0 = r * rh;
      for (let x = 0; x < w; x += w / 4) {
        ctx.fillStyle = (x / (w / 4)) % 2 ? b : a; ctx.fillRect(x, y0, w / 4, rh);
      }
      // fabric shading: folds + sun fade toward the top
      const g = ctx.createLinearGradient(0, y0, 0, y0 + rh);
      g.addColorStop(0, 'rgba(255,255,255,0.12)'); g.addColorStop(0.75, 'rgba(0,0,0,0)'); g.addColorStop(0.8, 'rgba(0,0,0,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0.35)');
      ctx.fillStyle = g; ctx.fillRect(0, y0, w, rh);
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, y0 + rh * 0.78, w, 2);
    });
    const t = tex(c, { aniso: false });
    return t;
  });
}

// ------------------------------------------------------------------ traffic signs (original designs)
// 256x128 atlas: left half STOP octagon, right half SPEED LIMIT 50 plate
export function signAtlas() {
  return cached('signs', () => {
    const w = 512, h = 256, c = canvas(w, h), ctx = c.getContext('2d');
    ctx.fillStyle = '#6a6e72'; ctx.fillRect(0, 0, w, h);
    // STOP octagon
    const cx = h / 2, cy = h / 2, R = h * 0.47;
    const oct = (r) => { ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } ctx.closePath(); };
    oct(R); ctx.fillStyle = '#f2f2ee'; ctx.fill();
    oct(R * 0.92); ctx.fillStyle = '#b3141a'; ctx.fill();
    ctx.fillStyle = '#f4f4f0'; ctx.font = `bold ${h * 0.26}px Arial, Helvetica, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('STOP', cx, cy + h * 0.01);
    // SPEED LIMIT plate
    const x0 = h + 18, pw = h - 36, py = 10, ph = h - 20;
    ctx.fillStyle = '#f2f2ee'; ctx.fillRect(x0, py, pw, ph);
    ctx.strokeStyle = '#151515'; ctx.lineWidth = 7; ctx.strokeRect(x0 + 9, py + 9, pw - 18, ph - 18);
    ctx.fillStyle = '#151515'; ctx.font = `bold ${h * 0.12}px Arial, Helvetica, sans-serif`;
    ctx.fillText('SPEED', x0 + pw / 2, py + ph * 0.2); ctx.fillText('LIMIT', x0 + pw / 2, py + ph * 0.36);
    ctx.font = `bold ${h * 0.36}px Arial, Helvetica, sans-serif`; ctx.fillText('50', x0 + pw / 2, py + ph * 0.7);
    // light grime
    for (let i = 0; i < 400; i++) { ctx.fillStyle = `rgba(40,40,40,${Math.random() * 0.06})`; ctx.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
    return tex(c, { repeat: false });
  });
}

// ------------------------------------------------------------------ suburban yard textures
export function garageDoor() {
  return cached('garageDoor', () => {
    const c = canvas(128, 128), g = c.getContext('2d');
    g.fillStyle = '#e8e6e0'; g.fillRect(0, 0, 128, 128);
    for (let i = 1; i < 4; i++) { g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(0, i * 32 - 2, 128, 3); g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(0, i * 32 + 1, 128, 1); }
    for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) { g.strokeStyle = 'rgba(0,0,0,0.12)'; g.strokeRect(6 + k * 30, r * 32 + 6, 26, 20); }
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 124, 128, 4);
    return tex(c, { repeat: false });
  });
}
export function frontDoor() {
  return cached('frontDoor', () => {
    const c = canvas(64, 128), g = c.getContext('2d');
    g.fillStyle = '#5a3424'; g.fillRect(0, 0, 64, 128);
    g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 3;
    g.strokeRect(10, 12, 44, 44); g.strokeRect(10, 66, 44, 50);
    g.fillStyle = '#c8a040'; g.beginPath(); g.arc(50, 70, 3, 0, 7); g.fill();
    g.fillStyle = '#f2efe8'; g.fillRect(0, 0, 64, 4); g.fillRect(0, 0, 4, 128); g.fillRect(60, 0, 4, 128);
    return tex(c, { repeat: false });
  });
}
export function picketFence() {
  return cached('picket', () => {
    const c = canvas(128, 64), g = c.getContext('2d');
    g.clearRect(0, 0, 128, 64);
    g.fillStyle = '#f4f2ec';
    for (let i = 0; i < 8; i++) { const x = i * 16 + 3; g.fillRect(x, 10, 10, 54); g.beginPath(); g.moveTo(x, 10); g.lineTo(x + 5, 2); g.lineTo(x + 10, 10); g.fill(); }
    g.fillRect(0, 22, 128, 6); g.fillRect(0, 48, 128, 6);
    return tex(c, { repeat: true });
  });
}
export function woodFence() {
  return cached('woodFence', () => {
    const c = canvas(128, 64), g = c.getContext('2d');
    for (let i = 0; i < 8; i++) { const v = 150 + ((i * 37) % 40); g.fillStyle = `rgb(${v},${v - 20},${v - 45})`; g.fillRect(i * 16, 0, 16, 64); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(i * 16 + 15, 0, 1, 64); }
    g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, 14, 128, 3); g.fillRect(0, 46, 128, 3);
    return tex(c, { repeat: true });
  });
}

// A painted cut-out (leaves, grass) as a texture whose clear parts have the colour of what is next to them. A canvas
// keeps none where nothing is painted - black, on the graphics card - and that ran into every leaf's edge as a dark line.
export function cutoutTexture(cv) {
  const w = cv.width, h = cv.height, S = cv.getContext('2d').getImageData(0, 0, w, h).data, D = new Uint8Array(w * h * 4), known = new Uint8Array(w * h), m = [0, 0, 0, 0];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {   // (bottom row first: a data texture isn't turned over)
    const a = (y * w + x) * 4, k = (h - 1 - y) * w + x, b = k * 4; for (let c = 0; c < 4; c++) D[b + c] = S[a + c];
    if (S[a + 3] > 90) { known[k] = 1; for (let c = 0; c < 3; c++) m[c] += S[a + c]; m[3]++; }
  }
  let edge = []; for (let i = 0; i < w * h; i++) if (!known[i]) edge.push(i);
  for (let pass = 0; pass < 12 && edge.length; pass++) {
    const next = [], done = [];
    for (const i of edge) {
      const x = i % w, y = (i / w) | 0; let r = 0, g = 0, b = 0, n = 0;
      for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const X = x + u, Y = y + v, j = Y * w + X; if (X < 0 || Y < 0 || X >= w || Y >= h || !known[j]) continue; r += D[j * 4]; g += D[j * 4 + 1]; b += D[j * 4 + 2]; n++; }
      if (n) { D[i * 4] = r / n; D[i * 4 + 1] = g / n; D[i * 4 + 2] = b / n; done.push(i); } else next.push(i);
    }
    for (const i of done) known[i] = 1;
    edge = next;
  }
  for (const i of edge) for (let c = 0; c < 3; c++) D[i * 4 + c] = m[c] / (m[3] || 1);   // (far from any: their average, for the small sizes)
  const t = new THREE.DataTexture(D, w, h, THREE.RGBAFormat);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
