// Putting a building together (render/Landmarks.js, render/KeralaBuildings.js): boxes, logs and beams between two
// points, in the building's own frame or a wall's (on), gathered by material and merged; and what every building has:
// windows with a room behind them, doors, lamps, gutters, log walls, roofs with their rafters.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { photo, pane, layGrain, layHung, footed, wake, roomGlow } from './Photos.js';

const std = (color, roughness = 0.8, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
// the plain painted parts (a tin, a tool, a wire, a shirt on a line): a handful of materials for all of them, matt,
// glossy and metal, seen from one side or both, each part's colour in its corners. A material for each colour was a draw
// for each colour, seventy of them on a village street
const PAINTS = new Map();
/** A plain colour, for Builder.put: { paint (its colour), of (the material it is drawn in) }. */
export function paint(color, roughness = 0.8, metalness = 0, side = THREE.FrontSide) {
  const kind = metalness >= 0.3 ? 'metal' : roughness < 0.7 ? 'gloss' : 'matt', key = kind + side;
  if (!PAINTS.has(key)) { const m = std(0xffffff, { metal: 0.48, gloss: 0.5, matt: 0.88 }[kind], kind === 'metal' ? 0.65 : 0.03, { vertexColors: true, side }); m.userData.painted = true; PAINTS.set(key, m); }
  return { paint: new THREE.Color(color), of: PAINTS.get(key), userData: {} };
}

/** What both kinds of building use. */
export const MAT = {
  roomLit: pane({ lit: true }), roomDark: pane({ lit: false }), roomBare: pane({ lit: true, curtains: 0 }),
  iron: paint(0x24241f, 0.62, 0.55), steel: paint(0x74777a, 0.42, 0.75), brass: paint(0x9a7a3a, 0.4, 0.8), rubber: paint(0x17171a, 0.92),
  trim: photo('plaster', { color: 0xd9d4c4, lay: 'grain', worn: 0.7, foot: 0, relief: 0.5 }),
  // a lamp's glass: dull by day, bright by night
  lamp: std(0xd8c89a, 0.35, 0, { emissive: 0xffb45e, emissiveIntensity: 0 }),
  // a strip light under a workshop's roof: on whatever the hour
  tube: std(0xf4f6f2, 0.4, 0, { emissive: 0xeaf4ff, emissiveIntensity: 1.6 }),
};

/** A log's sawn end: its rings about a heart a little off its middle, the cracks of its drying, the bark round it. */
export function sawnEnds(color = 0xffffff) {
  const n = 256, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = n;
  x.fillStyle = '#c39a68'; x.fillRect(0, 0, n, n);
  const hx = n * 0.47, hy = n * 0.52, ring = (r, w, style) => { x.strokeStyle = style; x.lineWidth = w; x.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * TWO, q = r * (1 + 0.035 * Math.sin(a * 3 + 1) + 0.02 * Math.sin(a * 7)), k = r / (n * 0.5); x.lineTo(hx * (1 - k) + n * 0.5 * k + Math.cos(a) * q, hy * (1 - k) + n * 0.5 * k + Math.sin(a) * q); } x.stroke(); };
  for (let r = 4, i = 0; r < n * 0.5; r += 2.6 + 3.2 * Math.abs(Math.sin(i * 12.9)), i++) ring(r, 1 + 1.3 * Math.abs(Math.sin(i * 7.1)), `rgba(${92 + 20 * Math.sin(i)},56,26,${0.28 + 0.3 * Math.abs(Math.sin(i * 3.7))})`);
  const g = x.createRadialGradient(hx, hy, 2, n / 2, n / 2, n / 2); g.addColorStop(0, 'rgba(110,64,30,0.55)'); g.addColorStop(0.35, 'rgba(120,70,34,0.18)'); g.addColorStop(0.8, 'rgba(90,60,35,0.05)'); g.addColorStop(1, 'rgba(60,38,22,0.5)'); x.fillStyle = g; x.fillRect(0, 0, n, n);
  for (let i = 0; i < 9; i++) { const a = i * 0.7 + Math.sin(i * 5) * 0.3, l = n * (0.16 + 0.26 * Math.abs(Math.sin(i * 3.3))); x.strokeStyle = 'rgba(38,22,12,0.75)'; x.lineWidth = 0.8 + 1.4 * Math.abs(Math.sin(i * 9)); x.beginPath(); x.moveTo(hx, hy); x.lineTo(hx + Math.cos(a) * l * 0.5 + 2, hy + Math.sin(a) * l * 0.5); x.lineTo(hx + Math.cos(a + 0.05) * l, hy + Math.sin(a + 0.05) * l); x.stroke(); }
  ring(n * 0.488, 7, 'rgba(52,36,26,0.95)');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = std(color, 0.9, 0, { map: t }); m.userData.ends = true; return m;
}

/** How far into the night it is (0 by day, 1 at night): the lit rooms and the lamps glow that much. */
export function windowGlow(dark) { roomGlow(dark); MAT.lamp.emissiveIntensity = 5 * dark; }

const TWO = Math.PI * 2, _s = new THREE.Vector3();

export class Builder {
  constructor() { this.parts = new Map(); this.small = new Map(); this.n = 0; this.at = null; this.glows = []; }

  /** The pieces put by `fn` stand in a frame of their own: (x, y, z), turned ry: a wall's face, say, its front +z. */
  on(x, y, z, ry, fn) {
    const was = this.at, m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
    this.at = was ? was.clone().multiply(m) : m;
    fn(this); this.at = was;
  }

  /** A piece of material m: a geometry turned about x, then z, then y, then moved. tone: its own shade (-0.3..0.3). */
  put(m, g, x, y, z, ry = 0, rx = 0, rz = 0, tone = 0) {
    const own = m.paint; if (own) m = m.of;
    const n = g.index ? g.toNonIndexed() : g, P = m.userData.photo, params = g.parameters;
    this.n++;
    for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal' && !(k === 'uv' && (P || m.userData.pane || m.userData.ends))) n.deleteAttribute(k);
    if (P) { wake(m); if (params) n.parameters = params; if (P.lay === 'grain') layGrain(n, P, this.n); }
    if (rx) n.rotateX(rx); if (rz) n.rotateZ(rz); if (ry) n.rotateY(ry); n.translate(x, y, z);
    if (this.at) n.applyMatrix4(this.at);
    if (P) {
      if (P.lay !== 'grain') layHung(n, P);
      n.setAttribute('aT', new THREE.BufferAttribute(new Float32Array(n.attributes.position.count).fill(tone), 1));
    }
    if (own) { const c = new Float32Array(n.attributes.position.count * 3); for (let i = 0; i < c.length; i += 3) { c[i] = own.r; c[i + 1] = own.g; c[i + 2] = own.b; } n.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
    // (small and thin pieces apart: they are drawn only from near by, Landmarks.mergeStatic)
    n.computeBoundingBox();
    const s = n.boundingBox.getSize(_s), a = [s.x, s.y, s.z].sort((p, q) => q - p), into = this.thin || a[0] < 0.6 || a[1] < 0.1 ? this.small : this.parts;
    if (!into.has(m)) into.set(m, []);
    into.get(m).push(footed(n));
  }
  /** A light here after dark (render/CampLights.js): kind lamp, tube, bulb or fire. */
  glow(kind, x, y, z) { const p = new THREE.Vector3(x, y, z); if (this.at) p.applyMatrix4(this.at); this.glows.push({ kind, p }); }
  /** A steady number (-1..1) for the piece about to be put: its shade, its wobble. */
  roll(k = 0) { const s = Math.sin((this.n + 1) * 12.9898 + k * 78.233) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; }
  box(m, w, h, d, x, y, z, ry = 0, rx = 0, rz = 0, tone = 0) { this.put(m, new THREE.BoxGeometry(w, h, d), x, y, z, ry, rx, rz, tone); }
  cyl(m, r0, r1, h, x, y, z, seg = 8, rx = 0, rz = 0, ry = 0, tone = 0) { this.put(m, new THREE.CylinderGeometry(r0, r1, h, seg), x, y, z, ry, rx, rz, tone); }
  /** A squared beam (w across, h deep) from a to b ([x, y, z]). */
  beam(m, w, h, a, b, tone = this.roll() * 0.12) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz);
    this.put(m, new THREE.BoxGeometry(w, h, L), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, Math.atan2(dx, dz), -Math.asin(dy / L), 0, tone);
  }
  /** A pole, pipe or log (its radius at each end) from a to b. */
  pole(m, r0, r1, a, b, seg = 8, tone = this.roll() * 0.12) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz);
    this.put(m, new THREE.CylinderGeometry(r1, r0, L, seg), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, Math.atan2(dx, dz), Math.PI / 2 - Math.asin(dy / L), 0, tone);
  }
  /** A length of wire (radius r) from a to b: three sides, and small however long: drawn from near by. */
  wire(m, r, a, b) { const was = this.thin; this.thin = true; this.pole(m, r, r, a, b, 3, 0); this.thin = was; }
  /** A flat round face (a log's sawn end) looking along +z turned ry. */
  disc(m, r, x, y, z, ry = 0, tone = 0, seg = 10) { const g = new THREE.CircleGeometry(r, seg); delete g.parameters; if (m.userData.ends) g.rotateZ(this.roll(7) * 3.1); this.put(m, g, x, y, z, ry, 0, 0, tone); }
  /** A flat sheet (thick) over a rectangle that slopes along z: from (y0, z0) to (y1, z1), w wide about x. */
  slope(m, w, thick, x, y0, z0, y1, z1, tone = 0) {
    const L = Math.hypot(y1 - y0, z1 - z0);
    this.put(m, new THREE.BoxGeometry(w, thick, L), x, (y0 + y1) / 2, (z0 + z1) / 2, 0, -Math.atan2(y1 - y0, z1 - z0), 0, tone);
  }

  /** The pieces merged by material and put at the landmark's place. */
  build(L) {
    const g = new THREE.Group();
    for (const [set, small] of [[this.parts, false], [this.small, true]]) for (const [m, list] of set) {
      const mesh = new THREE.Mesh(mergeGeometries(list), m);
      mesh.castShadow = !small && !m.userData.pane; mesh.receiveShadow = true; mesh.userData.small = small;
      g.add(mesh);
    }
    g.position.set(L.x, L.y, L.z);
    g.rotation.y = L.yaw || 0;
    g.userData.glows = this.glows;
    return g;
  }

  // ---------------------------------------------------------------- what buildings have (in the frame they are put in: the wall's face at z = 0, out of it +z)
  /**
   * A window w x h, its middle at (x, y): the glass set back in its casing, sashes and glazing bars, a sill that throws
   * the rain clear. out: how far the wall stands proud of its face (logs do).
   */
  window(w, h, x, y, { glass = MAT.roomLit, casing = MAT.trim, sash = casing, bars = [2, 2], out = 0, sill = casing, cased = 0.1 } = {}) {
    const z = out, g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) - 0.5) * w, (uv.getY(i) - 0.5) * h);
    this.put(glass, g, x, y, z + 0.012);
    const c = cased, t = 0.045;
    for (const s of [-1, 1]) {
      this.box(casing, c, h + c * 2, 0.07 + out, x + s * (w / 2 + c / 2), y, z / 2 + 0.035, 0, 0, 0, this.roll() * 0.08);
      this.box(casing, w + c * 2 + (s > 0 ? 0.1 : 0), c, 0.08 + out, x, y + s * (h / 2 + c / 2), z / 2 + 0.04, 0, 0, 0, this.roll() * 0.08);
      this.box(sash, t, h, 0.035, x + s * (w / 2 - t / 2), y, z + 0.022); this.box(sash, w - t * 2, t, 0.035, x, y + s * (h / 2 - t / 2), z + 0.022);
    }
    for (let i = 1; i < bars[0]; i++) this.box(sash, 0.026, h - t * 2, 0.03, x - w / 2 + w * i / bars[0], y, z + 0.02);
    for (let i = 1; i < bars[1]; i++) this.box(sash, w - t * 2, 0.026, 0.028, x, y - h / 2 + h * i / bars[1], z + 0.02);
    if (sill) this.box(sill, w + c * 2 + 0.16, 0.06, 0.2 + out, x, y - h / 2 - c - 0.03, z / 2 + 0.1);
  }

  /** A plank door w x h, its foot at (x, y): ledges, strap hinges, a latch, its frame; light: a small window at the top of it. */
  door(w, h, x, y, { leaf, casing = MAT.trim, out = 0, light = true, glass = MAT.roomLit, cased = 0.11, step = null } = {}) {
    const z = out, n = Math.round(w / 0.145), bw = w / n, lh = 0.42, ly = y + h * 0.74;
    for (let i = 0; i < n; i++) {
      const bx = x - w / 2 + bw * (i + 0.5), tone = this.roll() * 0.14, mid = light && Math.abs(bx - x) < w * 0.26;
      if (!mid) { this.box(leaf, bw - 0.006, h, 0.045, bx, y + h / 2, z + 0.012, 0, 0, 0, tone); continue; }
      const lo = ly - lh / 2 - y, hi = y + h - (ly + lh / 2);
      this.box(leaf, bw - 0.006, lo, 0.045, bx, y + lo / 2, z + 0.012, 0, 0, 0, tone); this.box(leaf, bw - 0.006, hi, 0.045, bx, y + h - hi / 2, z + 0.012, 0, 0, 0, tone);
    }
    if (light) this.window(w * 0.46, lh - 0.06, x, ly, { glass, casing: leaf, sash: leaf, bars: [2, 2], out: z, sill: null, cased: 0.05 });
    for (const f of [0.12, 0.52]) this.box(leaf, w - 0.08, 0.12, 0.03, x, y + h * f, z + 0.045, 0, 0, 0, -0.1);
    for (const f of [0.12, 0.88]) { this.box(MAT.iron, w * 0.5, 0.035, 0.012, x - w * 0.24, y + h * f, z + 0.064); this.cyl(MAT.iron, 0.014, 0.014, 0.1, x - w / 2 + 0.005, y + h * f, z + 0.06, 6); }
    this.cyl(MAT.brass, 0.028, 0.028, 0.03, x + w * 0.41, y + h * 0.47, z + 0.09, 10, Math.PI / 2); this.box(MAT.iron, 0.05, 0.16, 0.01, x + w * 0.41, y + h * 0.47, z + 0.04);
    for (const s of [-1, 1]) this.box(casing, cased, h + cased, 0.08 + out, x + s * (w / 2 + cased / 2), y + (h + cased) / 2, z / 2 + 0.04, 0, 0, 0, this.roll() * 0.08);
    this.box(casing, w + cased * 2 + 0.08, cased, 0.09 + out, x, y + h + cased / 2, z / 2 + 0.045);
    if (step) this.box(step, w + 0.5, 0.1, 0.42 + out, x, y - 0.03, z / 2 + 0.2);
  }

  /** A lantern on a bracket out of the wall. */
  lantern(x, y, out = 0) {
    const z = out + 0.17; this.glow('lamp', x, y - 0.1, z + 0.75);
    this.box(MAT.iron, 0.07, 0.16, 0.015, x, y + 0.13, out + 0.01); this.pole(MAT.iron, 0.009, 0.009, [x, y + 0.17, out], [x, y + 0.2, z], 5); this.pole(MAT.iron, 0.007, 0.007, [x, y + 0.2, z], [x, y + 0.13, z], 5);
    this.cyl(MAT.iron, 0.02, 0.085, 0.07, x, y + 0.11, z, 6); this.cyl(MAT.lamp, 0.062, 0.05, 0.16, x, y, z, 6); this.cyl(MAT.iron, 0.06, 0.05, 0.02, x, y - 0.09, z, 6);
    for (let k = 0; k < 6; k++) { const a = k / 6 * TWO; this.box(MAT.iron, 0.008, 0.17, 0.008, x + Math.cos(a) * 0.063, y, z + Math.sin(a) * 0.063); }
  }

  /** A gutter along z (or x) under an eave, and its downpipe to the ground at one end. a, b: its ends; foot: the wall it comes back to. */
  gutter(m, a, b, foot) {
    const g = new THREE.CylinderGeometry(0.07, 0.07, 1, 8, 1, true, Math.PI, Math.PI), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d);
    g.scale(1, L, 1); g.rotateX(Math.PI / 2); if (g.parameters) delete g.parameters;
    this.put(m, g, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, Math.atan2(d[0], d[2]));
    if (!foot) return;
    const [x, y, z] = b;
    this.pole(m, 0.035, 0.035, [x, y - 0.05, z], [foot[0], y - 0.45, foot[1]], 7, 0); this.pole(m, 0.035, 0.035, [foot[0], y - 0.43, foot[1]], [foot[0], foot[2] ?? 0.12, foot[1]], 7, 0);
  }

  /**
   * Log walls round a w x d room from y0 up: whole logs, each its own girth and shade, notched over each other at the
   * corners with their ends out past them, the gaps between them chinked with mortar. Returns the top's height.
   */
  logWalls(w, d, h, { y0 = 0, r = 0.16, logs, chink, ends }) {
    const step = r * 2.08, n = Math.round(h / step), top = y0 + n * step;
    this.box(chink, w + 0.1, top - y0, d + 0.1, 0, (y0 + top) / 2, 0);
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) for (const along of [0, 1]) {
      const y = y0 + r + i * step + along * step / 2, m = logs[(i + along + (s > 0 ? 1 : 0)) % logs.length], q = r * (1 + this.roll(1) * 0.07), q1 = r * (1 + this.roll(2) * 0.07), tone = this.roll(3) * 0.2;
      const len = (along ? d : w) + 0.62 + this.roll(4) * 0.1;
      if (along && i === n - 1) continue;
      this.cyl(m, q, q1, len, along ? s * w / 2 : 0, y, along ? 0 : s * d / 2, 12, along ? Math.PI / 2 : 0, along ? 0 : Math.PI / 2, 0, tone);
      for (const e of [-1, 1]) this.disc(ends, r * 0.95, along ? s * w / 2 : e * (len / 2 + 0.004), y, along ? e * (len / 2 + 0.004) : s * d / 2, along ? (e > 0 ? 0 : Math.PI) : e * Math.PI / 2, this.roll(5) * 0.15);
    }
    return top;
  }

  /**
   * A gabled roof over a w x d plan (its ridge along z) at height y: the sheet or shingles on their boards, rafters
   * showing under the eaves, barge boards up the gables, a cap along the ridge. over: the eaves, front, back: how far out it goes.
   */
  gable(w, d, y, rise, { cover, under, timber, wall, over = 0.6, front = over, back = over, thick = 0.09, every = 0.8, cap = cover, trim = timber }) {
    const half = w / 2 + over, k = rise / (w / 2), drop = over * k, slopeL = Math.hypot(half, half * k), ang = Math.atan(k), len = d + front + back, mz = (front - back) / 2, ny = Math.cos(ang);
    for (const s of [-1, 1]) {
      const cx = s * half / 2, cy = y + rise - half * k / 2;
      this.box(cover, slopeL + 0.02, thick, len, cx, cy + (0.1 + thick / 2) / ny, mz, 0, 0, -s * ang);
      if (under) this.box(under, slopeL - 0.03, 0.03, len - 0.06, cx, cy + 0.085 / ny, mz, 0, 0, -s * ang);
      for (let z = -d / 2 - back + 0.12; z <= d / 2 + front - 0.1; z += every) this.beam(timber, 0.07, 0.13, [s * (w / 2 - 0.5), y + 0.5 * k, z], [s * (half - 0.05), y - drop + 0.05 * k, z]);
      for (const z of [d / 2 + front, -d / 2 - back]) this.beam(trim, 0.035, 0.2, [0, y + rise + 0.06, z], [s * half, y - drop + 0.06, z], 0);
      this.box(trim, 0.035, 0.17, len, s * half, y - drop + 0.06, mz, 0, 0, 0, -0.05);
      this.box(cap, 0.24, 0.03, len + 0.06, s * 0.1, y + rise + (0.13 + thick) / ny - 0.1 * k, mz, 0, 0, -s * ang);
    }
    // (the gables' boarded triangles, up to the roof)
    if (wall) for (const s of [-1, 1]) {
      const tri = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, rise)]), { depth: 0.12, bevelEnabled: false });
      tri.translate(0, 0, -0.06); delete tri.parameters;
      this.put(wall, tri, 0, y, s * (d / 2 + 0.02));
    }
  }
  /**
   * A hipped roof over a w x d plan (the longer way along x) at height y: tiles or shingles, boarded underneath, rafter
   * ends and a fascia along the eaves, round caps along its ridge and hips. over: how far the eaves go out.
   */
  hip(w, d, y, rise, { cover, under, timber, cap = cover, trim = timber, over = 0.9, every = 0.9 }) {
    const W = w / 2 + over, D = d / 2 + over, r = Math.max(0, W - D), top = y + rise, k = rise / D;
    const face = (list, dy, m, flip) => {
      const g = new THREE.BufferGeometry(), v = [];
      for (const t of list) for (const p of flip ? [t[0], t[2], t[1]] : t) v.push(p[0], p[1] + dy, p[2]);
      g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); this.put(m, g, 0, 0, 0);
    };
    const A = [-W, y, D], B = [W, y, D], C = [W, y, -D], E = [-W, y, -D], R0 = [-r, top, 0], R1 = [r, top, 0];
    const sides = [[[A, B, R1], [A, R1, R0]], [[C, E, R0], [C, R0, R1]], [[B, C, R1]], [[E, A, R0]]];
    for (const f of sides) { const t = f.filter(([a, b, c]) => Math.hypot(a[0] - b[0], a[2] - b[2]) + Math.hypot(b[0] - c[0], b[2] - c[2]) > 0.01); face(t, 0.09, cover); if (under) face(t, 0, under, true); }
    for (const s of [-1, 1]) { this.box(trim, 2 * W + 0.04, 0.17, 0.04, 0, y + 0.02, s * D); this.box(trim, 0.04, 0.17, 2 * D, s * W, y + 0.02, 0); }
    if (timber) for (const s of [-1, 1]) {
      for (let x = -W + 0.5; x <= W - 0.4; x += every) this.beam(timber, 0.06, 0.1, [x, y - 0.06 + k * 0.95, s * (D - 0.95)], [x, y - 0.06, s * (D - 0.02)]);
      for (let z = -D + 0.5; z <= D - 0.4; z += every) this.beam(timber, 0.06, 0.1, [s * (W - 0.95), y - 0.06 + k * 0.95, z], [s * (W - 0.02), y - 0.06, z]);
    }
    // the ridge and the hips: half-round tiles lapped along them
    if (cap) for (const [a, b] of [[A, R0], [E, R0], [B, R1], [C, R1], ...(r > 0.1 ? [[R0, R1]] : [])]) this.pole(cap, 0.1, 0.1, [a[0], a[1] + 0.1, a[2]], [b[0], b[1] + 0.1, b[2]], 8, -0.12);
  }

  /** A railing from a to b ([x, y, z], its foot): posts, a top rail, and slats or bars under it. */
  railing(m, a, b, h = 0.95, { posts = 2, gap = 0.16, bar = 0.03, top = [0.07, 0.05] } = {}) {
    const at = (f, y) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f + y, a[2] + (b[2] - a[2]) * f], L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(L / gap));
    this.beam(m, top[0], top[1], at(0, h), at(1, h)); this.beam(m, top[0] * 0.7, top[1], at(0, 0.12), at(1, 0.12));
    for (let i = 0; i <= posts; i++) { const p = at(i / posts, 0); this.box(m, 0.08, h, 0.08, p[0], p[1] + h / 2, p[2], Math.atan2(b[0] - a[0], b[2] - a[2])); }
    for (let i = 1; i < n; i++) { const p = at(i / n, 0); this.box(m, bar, h - 0.14, bar, p[0], p[1] + h / 2 + 0.05, p[2], Math.atan2(b[0] - a[0], b[2] - a[2])); }
  }
}
