// The inside of a car, for the models that have none worth looking at (flat sheets, a black box, or nothing but the road): built into the room its own bodywork leaves, as tools/dev/cabinfit.mjs
// measured it (CabinFits.js). A dashboard from door to door with its hood, instruments that work, vents, radio, glovebox; the steering wheel; console, gear lever, handbrake; door panels, seats,
// carpet, pedals; pillars, roof lining, visors. The driver on the right, as in Kerala. All in the body's own space: +Z forward, +X left, y up. About 12,000 triangles in six pieces, for the car
// one drives only.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { softBox } from '../world/RoomTex.js';
import { FITS } from './CabinFits.js';
import { SHELLS } from './CabinShells.js';

export const hasCabin = (id) => !!FITS[id];

// how each is trimmed: dash, the lower half, seats, what shines (trim), roof lining; dials: 'old' (white figures, orange needles) or 'new'; spokes of the wheel
const LOOK = {
  base: { dash: '#1d1e21', low: '#2a2b2f', seat: '#26272b', seat2: '#34363c', trim: '#8d9197', lining: '#b9b4a8', carpet: '#17181a', dials: 'old', spokes: 3, stitch: null, max: 240 },
  kestrel: { dash: '#17181b', low: '#22242a', seat: '#1b1c20', seat2: '#7a1a1e', trim: '#b8bcc2', lining: '#2b2c30', dials: 'new', stitch: '#c0282e', max: 300 },
  hikari: { dash: '#1a1c21', low: '#272a31', seat: '#22252b', seat2: '#2f5aa8', trim: '#9aa0a8', lining: '#8c8d90', dials: 'new', stitch: '#3f74d0', max: 260 },
  brawler: { dash: '#1a1816', low: '#241f1b', seat: '#2a211b', seat2: '#5a3a22', trim: '#c2b59c', lining: '#a49a88', max: 260 },
  stratos: { dash: '#141417', low: '#1d1e22', seat: '#d8d2c4', seat2: '#232327', trim: '#b9bdc4', lining: '#1c1d20', dials: 'new', stitch: '#d8d2c4', max: 340 },
  bmw_m3_e30: { dash: '#1b1b1d', low: '#232325', seat: '#1f1f22', seat2: '#30333a', trim: '#6f7277', lining: '#bdb8ac', stitch: '#7f1f24', max: 260 },
  mazda_rx7_fd: { dash: '#161618', low: '#1f1f22', seat: '#1b1b1e', seat2: '#26262a', trim: '#84888e', lining: '#333336', max: 260 },
  honda_nsx_na1: { dash: '#17171a', low: '#1f1f23', seat: '#1c1c20', seat2: '#2a2a2f', trim: '#7f8389', lining: '#2c2d31', max: 280 },
  nissan_skyline_r34: { dash: '#1c1d20', low: '#26282c', seat: '#24262b', seat2: '#393c44', trim: '#a4a8ae', lining: '#a9a69e', max: 260 },
  porsche_930_turbo: { dash: '#18181a', low: '#1f1f21', seat: '#3a2a1e', seat2: '#4b3626', trim: '#9b9fa5', lining: '#cfc7b4', spokes: 4, max: 280 },
  toyota_supra_mk4: { dash: '#19191c', low: '#232327', seat: '#1f1f23', seat2: '#2d2d33', trim: '#80848a', lining: '#9e9b93', max: 280 },
  suv: { dash: '#201d1a', low: '#3a2c20', seat: '#54402e', seat2: '#6b523b', trim: '#b9bdc3', lining: '#c9c2b2', dials: 'new', max: 240 },
  sedan: { dash: '#1e1f22', low: '#8a7d68', seat: '#92856f', seat2: '#a89a82', trim: '#6b4a2c', lining: '#cbc4b4', max: 220 },
  bolero: { dash: '#2a2b2e', low: '#5b5d61', seat: '#4b4d52', seat2: '#5f6269', trim: '#7d8187', lining: '#b9b6ad', max: 160 },
  thar: { dash: '#222326', low: '#2c2d31', seat: '#26272a', seat2: '#393b40', trim: '#8a8e94', max: 180 },
  lorry: { dash: '#6b3f24', low: '#7a4a2a', seat: '#5a1d1d', seat2: '#7a2a26', trim: '#c9b48a', lining: '#a8743c', carpet: '#2a2420', max: 120 },
  minitruck: { dash: '#2b2c2f', low: '#6a6c70', seat: '#2f3136', seat2: '#44474e', trim: '#7b7f85', lining: '#b3b0a7', max: 140 },
};
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// a value along a table [[x, ...], ...] (x rising), its k-th column
const along = (T, x, k) => { if (x <= T[0][0]) return T[0][k]; for (let i = 1; i < T.length; i++) if (x <= T[i][0]) return lerp(T[i - 1][k], T[i][k], (x - T[i - 1][0]) / (T[i][0] - T[i - 1][0])); return T[T.length - 1][k]; };

let M = null;
function materials() {
  if (M) return M;
  // (grain: what tells moulded plastic and cloth from a painted board)
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), I = g.createImageData(128, 128); let s = 5; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 128 * 128; i++) { const v = 118 + r() * 50 | 0; I.data.set([v, v, v, 255], i * 4); } g.putImageData(I, 0, 0);
  const grain = new THREE.CanvasTexture(c); grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  const soft = new THREE.MeshStandardMaterial({ name: 'cabinSoft', vertexColors: true, roughness: 0.86, metalness: 0, bumpMap: grain, bumpScale: 0.35, side: THREE.DoubleSide, envMapIntensity: 0.55 });
  const shine = new THREE.MeshStandardMaterial({ name: 'cabinTrim', vertexColors: true, roughness: 0.34, metalness: 0.65, side: THREE.DoubleSide });
  return (M = { soft, shine });
}

// ---- the pictures: dials, the radio's display
const FACE = { w: 768, h: 288 };
function dialFace(L, redline, fuel = 0.62) {
  const c = document.createElement('canvas'); c.width = FACE.w; c.height = FACE.h; const g = c.getContext('2d'), neu = L.dials === 'new';
  g.fillStyle = neu ? '#07080a' : '#0b0b0c'; g.fillRect(0, 0, c.width, c.height);
  const dial = (cx, cy, R, from, to, n, label, major, red = Infinity, unit = '') => {
    const G = g.createRadialGradient(cx, cy, R * 0.2, cx, cy, R); G.addColorStop(0, neu ? '#15181d' : '#141414'); G.addColorStop(1, '#050505'); g.fillStyle = G; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill(); g.lineWidth = 3; g.strokeStyle = neu ? '#39424e' : '#55585c'; g.stroke();
    const at = (k) => (from + (to - from) * k - 90) * Math.PI / 180;
    if (red < 1) { g.strokeStyle = '#d02a22'; g.lineWidth = R * 0.07; g.beginPath(); g.arc(cx, cy, R * 0.9, at(red), at(1)); g.stroke(); }
    g.strokeStyle = g.fillStyle = neu ? '#e9f1ff' : '#f3f1ea';
    for (let i = 0; i <= n; i++) { const a = at(i / n), b = i % major === 0; g.lineWidth = b ? 4 : 2; g.beginPath(); g.moveTo(cx + Math.cos(a) * R * 0.94, cy + Math.sin(a) * R * 0.94); g.lineTo(cx + Math.cos(a) * R * (b ? 0.8 : 0.87), cy + Math.sin(a) * R * (b ? 0.8 : 0.87)); g.stroke(); if (b && label) { g.font = `600 ${R * 0.17}px 'Segoe UI', Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label(i), cx + Math.cos(a) * R * 0.63, cy + Math.sin(a) * R * 0.63); } }
    if (unit) { g.font = `500 ${R * 0.13}px 'Segoe UI', Arial, sans-serif`; g.globalAlpha = 0.75; g.fillText(unit, cx, cy + R * 0.36); g.globalAlpha = 1; }
  };
  const top = L.max, step = top > 200 ? 20 : 10, n = top / (step / 2), rmax = Math.ceil(redline / 1000 + 1);
  dial(250, 144, 128, -130, 130, n, (i) => String(i * step / 2), 4, Infinity, 'km/h'); dial(518, 144, 128, -130, 130, rmax * 2, (i) => String(i / 2), 2, redline / 1000 / rmax, 'x1000');
  dial(68, 176, 62, -60, 60, 4, (i) => (i === 0 ? 'E' : i === 4 ? 'F' : ''), 2, Infinity, ''); dial(700, 176, 62, -60, 60, 4, (i) => (i === 0 ? 'C' : i === 4 ? 'H' : ''), 2, 0.86, '');
  // (odometer; the lamps that are out: outlines)
  g.fillStyle = '#1b1d1f'; g.fillRect(206, 214, 88, 24); g.fillStyle = '#e8e4d8'; g.font = "600 19px 'Consolas', monospace"; g.textAlign = 'center'; g.fillText('084 126', 250, 227);
  g.globalAlpha = 0.16; g.fillStyle = '#fff'; for (const [x, t] of [[352, 'ABS'], [384, '(!)'], [416, 'OIL']]) { g.font = '600 15px Arial'; g.fillText(t, x, 262); } g.globalAlpha = 1; void fuel;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { t, rmax };
}
function radioFace(L) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const g = c.getContext('2d'), neu = L.dials === 'new'; let was = '';
  const draw = (line, clock) => {
    const k = line + clock; if (k === was) return; was = k; g.fillStyle = neu ? '#0a1016' : '#0c1410'; g.fillRect(0, 0, 256, 128); g.fillStyle = neu ? '#8fd0ff' : '#ffb347'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.font = "600 40px 'Segoe UI', Arial, sans-serif"; g.fillText(clock, 14, 36); g.font = "500 22px 'Segoe UI', Arial, sans-serif"; g.textAlign = 'right'; g.fillText('FM', 242, 32); g.textAlign = 'left'; g.font = "500 26px 'Segoe UI', Arial, sans-serif"; let s = line || 'OFF'; while (s.length > 4 && g.measureText(s).width > 230) s = s.slice(0, -2); g.fillText(s, 14, 88);
    g.globalAlpha = 0.5; for (let i = 0; i < 16; i++) g.fillRect(14 + i * 14.5, 112 - ((i * 7) % 5) * 2, 9, 4 + ((i * 7) % 5) * 2); g.globalAlpha = 1; t.needsUpdate = true;
  }; draw('', '10:20'); return { t, draw };
}

/** vr: the VehicleRenderer; G: its steering geometry { eye, hub, axis, up0, right0, R }; redline: rpm. -> { group, update(state, more), dispose() } */
export function buildCabin(vr, G, o) { const it = cabinSteps(vr, G, o); let r; while (!(r = it.next()).done); return r.value; }
// (a piece at a time, for whoever can wait a few pictures: whole it took 50 to 140 ms just as one sat down)
export function* cabinSteps(vr, G, { redline = 7000 } = {}) {
  const id = vr.carId, F = FITS[id], L = { ...LOOK.base, ...LOOK[id] }, { soft, shine } = materials(), eye = G.eye, hub = G.hub, R = G.R, d = Math.sign(hub.x) || -1, S = { soft: [], shine: [] }, col = new THREE.Color(), tm = new THREE.Matrix4(), v3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const cowl = (x) => ({ y: along(F.cowl, Math.abs(x), 1), z: along(F.cowl, Math.abs(x), 2) }), head = (x) => ({ y: along(F.head, Math.abs(x), 1), z: along(F.head, Math.abs(x), 2) }), wide = (y) => along(F.sides, y, 1) - 0.055, roofY = (x, z) => { const R0 = F.roof, a = Math.abs(x), at = (r) => (a < 0.3 ? lerp(r[1], r[2], a / 0.3) : lerp(r[2], r[3], Math.min(1, (a - 0.3) / 0.25))); if (z <= R0[0][0]) return at(R0[0]); for (let i = 1; i < R0.length; i++) if (z <= R0[i][0]) return lerp(at(R0[i - 1]), at(R0[i]), (z - R0[i - 1][0]) / (R0[i][0] - R0[i - 1][0])); return at(R0[R0.length - 1]); };
  const floor = Math.max(F.floor + 0.05, eye.y - 1.2), sill = clamp(cowl(0.6).y - 0.02, eye.y - 0.42, eye.y - 0.15), dashY = clamp(Math.min(cowl(0).y, cowl(0.45).y) - 0.02, eye.y - 0.34, eye.y - 0.125), front = Math.min(hub.z + 0.2, cowl(0.45).z - 0.13), seatY = Math.max(floor + 0.13, eye.y - 0.77), HW = F.hw || 0.6;
  // nothing goes out through the bodywork or the glass: what's above the doors is drawn in to 2 cm inside them, as measured (CabinShells.js). (The roof lining stood out over the windscreen's pillars, and half a metre out of a coupe's sloping back)
  const Sh = SHELLS[id], cm = (i, j) => (Sh.r[i][12] >= 250 ? 2 : Sh.r[i][j]) /* (no roof overhead: that's outside, behind the rear window or in front of the windscreen) */, room = (an, z) => { const f = clamp((z - Sh.z) / 0.1, 0, Sh.r.length - 1.001), k = clamp(an / (Math.PI / 24), 0, 11.999), i = Math.floor(f), j = Math.floor(k), w = k - j; return lerp(lerp(cm(i, j), cm(i, j + 1), w), lerp(cm(i + 1, j), cm(i + 1, j + 1), w), f - i) / 100; };
  // (how much of the way out from the middle a point may keep, `gap` inside the skin: 1 when it's inside anyway; and the lining's front edge at each distance from the middle: as far forward as it's still under the roof)
  const keep = (x, y, z, gap = 0.02) => { if (!Sh || F.open) return 1; const up = Math.max(0, y - Sh.y), r = Math.hypot(x, up); return r < 0.05 ? 1 : Math.min(1, Math.max(0.05, room(Math.atan2(up, Math.abs(x)), z) - gap) / r); };
  const within = (P, tuck) => { if (!Sh || F.open) return; /* (tuck: the lining, all of it; of everything else only what's behind the front seats) */ for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), h = y - Sh.y; if (!(tuck && h > 0 && !F.plain) && (h < -0.32 || F.twoSeats || z > eye.z - 0.55)) continue; const k = keep(x, y, z); if (k < 1) P.setXYZ(i, x * k, h > 0 ? Sh.y + h * k : y, z); } };
  const lineY = (x, z) => roofY(x, z) - (F.lining || 0.042) - 0.02 * sm(HW - 0.15, HW, Math.abs(x)), edge = (x) => { const h = head(x); let z = Math.min(h.z + 0.01, F.roof[4][0] + 0.03) - (F.lead || 0); const y = Math.min(lineY(x, z), h.y - 0.05); if (Sh && !F.open && !F.plain) for (let k = 0; k < 45 && keep(x, y, z, 0.012) < 1; k++) z -= 0.01; return { y, z }; };
  const rear = Math.max(eye.z - 1.1, Sh?.back != null && !F.open ? Sh.back + 0.03 : -99, F.back != null ? eye.z - F.back : -99);
  // every piece with its colour in its corners: darker toward the floor and under the dash, where less light comes
  const put = (g, color, kind = 'soft', shade = 1, tuck = false) => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); const P = g.attributes.position, n = P.count; within(P, tuck); const C = new Float32Array(n * 3), U = g.attributes.uv || new THREE.BufferAttribute(new Float32Array(n * 2), 2); col.set(color); for (let i = 0; i < n; i++) { const y = P.getY(i), z = P.getZ(i), k = shade * lerp(0.42, 1, sm(floor, dashY - 0.05, y)) * lerp(1, 0.6, sm(front - 0.02, front + 0.25, z) * (y < dashY - 0.12 ? 1 : 0)); C[i * 3] = col.r * k; C[i * 3 + 1] = col.g * k; C[i * 3 + 2] = col.b * k; U.setXY(i, P.getX(i) * 9 + y * 5, z * 9 + y * 6); } g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('uv', U); S[kind].push(g); return g; };
  const at = (g, x, y, z, rx = 0, ry = 0, rz = 0) => { tm.compose(v3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), v3(1, 1, 1)); return g.applyMatrix4(tm); };
  const grid = (nu, nv, f) => { const P = [], I = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(...f(i / nu, j / nv)); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, e = c + 1; I.push(a, c, b, b, c, e); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; };
  const box = (x, y, z, w, h, l, color, r = 0.012, kind = 'soft', rx = 0, ry = 0, rz = 0) => put(at(softBox(w, h, l, r), x, y, z, rx, ry, rz), color, kind);

  yield;
  // ---- the dashboard: one skin from door to door, from the windscreen back to the driver, over the edge and down to the knees; further out where the passenger sits
  const W = Math.max(0.55, wide(dashY - 0.06)), drv = (x) => sm(0.36, 0.2, Math.abs(x - hub.x)), pas = (x) => sm(0.1, 0.3, -d * x);
  const prof = (x) => { const c = cowl(x), zf = front + pas(x) * 0.055, y0 = Math.min(c.y - 0.012, dashY + 0.012), y = dashY + drv(x) * 0.008, under = drv(x) * 0.03; return [[c.z + 0.015, y0], [lerp(c.z, zf, 0.4), y0 + 0.004], [zf + 0.1, y], [zf + 0.035, y - 0.004], [zf + 0.006, y - 0.018], [zf - 0.004, y - 0.045], [zf + 0.012, y - 0.075], [zf + 0.03, y - 0.13], [zf + 0.034, y - 0.185], [zf + 0.008, y - 0.205], [zf - 0.004 + under, y - 0.232], [zf + 0.03 + under, y - 0.275], [zf + 0.1, y - 0.36], [c.z - 0.06, y - 0.42]]; };
  const N = 13, up = 7, dash = grid(44, N, (u, w) => { const x = lerp(-W, W, u), p = prof(x)[Math.round(w * N)]; return [x, p[1], p[0]]; });
  { const all = dash.toNonIndexed(), P = all.attributes.position, T = [], B = []; for (let i = 0; i < P.count; i += 3) { const j = Math.floor(i / 3 / 2 / 44); (j < up ? T : B).push(i); } const part = (Q) => { const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal']) { const A = all.attributes[k], o = new Float32Array(Q.length * 9); Q.forEach((i, n) => { for (let q = 0; q < 9; q++) o[n * 9 + q] = A.array[i * 3 + q]; }); g.setAttribute(k, new THREE.BufferAttribute(o, 3)); } return g; }; put(part(T), L.dash); put(part(B), L.low); }
  // (a strip of trim along the passenger's side, and its stitching)
  put(grid(20, 1, (u, w) => { const x = lerp(-d * 0.17, -d * (W - 0.02), u), p = prof(x); return [x, p[6][1] - 0.006 - w * 0.022, p[6][0] - 0.004 + w * 0.006]; }), L.trim, 'shine'); if (L.stitch) put(grid(40, 1, (u, w) => { const x = lerp(-W, W, u), p = prof(x); return [x, p[3][1] + 0.004, p[3][0] + 0.012 + w * 0.0035]; }), L.stitch);
  // the glovebox: its lid stands out of the skin a little, with a catch
  { const gx = -d * (W * 0.5 + 0.06), w = Math.min(0.42, W * 0.62), p = prof(gx); box(gx, p[8][1] + 0.0, p[8][0] - 0.012, w, 0.135, 0.022, L.low, 0.012, 'soft', -0.08); box(gx, p[8][1] + 0.045, p[8][0] - 0.026, 0.07, 0.016, 0.01, L.trim, 0.004, 'shine'); }
  // vents: a frame, dark behind, slats
  const vent = (x, y, z, w, h, tilt = -0.12) => { box(x, y, z, w + 0.016, h + 0.016, 0.02, L.trim, 0.006, 'shine', tilt); box(x, y, z - 0.004, w, h, 0.018, '#050506', 0.003, 'soft', tilt); for (let i = 0; i < 4; i++) box(x, y + (i - 1.5) * h / 4, z - 0.012, w - 0.004, 0.004, 0.014, L.dash, 0.0015, 'soft', tilt + 0.5); box(x + w * 0.1, y, z - 0.019, 0.008, h * 0.7, 0.006, L.trim, 0.002, 'shine', tilt); };
  for (const s of [d, -d]) { const x = s * (W - 0.085), p = prof(x); vent(x, p[5][1] - 0.035, p[6][0] - 0.004, 0.1, 0.055); }

  yield;
  // ---- the middle: vents, the radio with its display, the heater's knobs, down to the console
  const p0 = prof(0), sy = p0[4][1] - 0.012, sz = p0[5][0] - 0.022, conY = Math.min(seatY + 0.1, sy - 0.3), lean = 0.3, len = (sy - conY) / Math.cos(lean), dir = (t, out = 0) => [sy - t * Math.cos(lean) + out * Math.sin(lean) * 0, sz - t * Math.sin(lean) * 0.55 - out]; const tiltM = Math.atan(Math.tan(lean) * 0.55);
  put(grid(8, 10, (u, w) => { const x = lerp(-0.15, 0.15, u), [y, z] = dir(w * len), e = Math.pow(Math.abs(u * 2 - 1), 6); return [x, y, z + e * 0.09]; }), L.dash);
  { const [y1, z1] = dir(0.045, 0.004); for (const s of [1, -1]) vent(s * 0.067, y1, z1, 0.112, 0.058, tiltM); box(0, y1, z1 - 0.008, 0.014, 0.02, 0.01, '#b01c18', 0.004); }
  const radio = radioFace(L), [ry, rz] = dir(0.135, 0.008); box(0, ry, rz + 0.004, 0.236, 0.088, 0.02, '#0d0e10', 0.006, 'soft', tiltM);
  { for (const s of [1, -1]) { const k = new THREE.CylinderGeometry(0.013, 0.0145, 0.018, 18).rotateX(Math.PI / 2); put(at(k, s * 0.1, ry, rz - 0.014, tiltM), L.trim, 'shine'); } for (let i = 0; i < 6; i++) box((i - 2.5) * 0.026, ry - 0.036, rz - 0.008, 0.02, 0.009, 0.006, '#2c2e33', 0.002, 'soft', tiltM); }
  { const [y, z] = dir(0.235, 0.006); for (let i = -1; i <= 1; i++) { put(at(new THREE.CylinderGeometry(0.021, 0.024, 0.02, 20).rotateX(Math.PI / 2), i * 0.074, y, z - 0.006, tiltM), '#26282c'); put(at(new THREE.TorusGeometry(0.024, 0.0025, 6, 24), i * 0.074, y, z + 0.002, tiltM), L.trim, 'shine'); box(i * 0.074 + 0.004 * i, y + 0.012, z - 0.017, 0.003, 0.012, 0.003, '#f0ece0', 0.001, 'soft', tiltM); } }
  // the console between the seats, the lever in its boot, the handbrake, a place for a cup of tea
  const conZ = dir(len)[1], conB = eye.z - 0.42; put(grid(8, 12, (u, w) => { const a = u * 2 - 1, e = Math.pow(Math.abs(a), 8); return [a * 0.115, conY - e * (conY - floor), lerp(conZ + 0.05, conB, w)]; }), L.low); box(0, conY + 0.055, conB + 0.13, 0.17, 0.11, 0.26, L.seat, 0.025);
  const gz = clamp(hub.z - 0.06, conB + 0.34, conZ - 0.1); put(at(new THREE.CylinderGeometry(0.016, 0.056, 0.085, 18, 4, true), 0, conY + 0.045, gz, -0.1), '#121214'); put(at(new THREE.TorusGeometry(0.056, 0.005, 6, 28).rotateX(Math.PI / 2), 0, conY + 0.005, gz), L.trim, 'shine'); put(at(new THREE.CylinderGeometry(0.0065, 0.0065, 0.09, 10), 0, conY + 0.115, gz - 0.007, -0.1), '#c9ccd1', 'shine'); put(at(new THREE.SphereGeometry(0.0245, 20, 14).scale(1, 1.12, 1), 0, conY + 0.172, gz - 0.013), '#0e0e10');
  { const hz = conB + 0.3; put(at(new THREE.CylinderGeometry(0.0125, 0.0145, 0.19, 12).rotateX(Math.PI / 2), -d * 0.055, conY + 0.045, hz + 0.02, -0.2), '#151517'); put(at(new THREE.CylinderGeometry(0.0085, 0.0085, 0.02, 10).rotateX(Math.PI / 2), -d * 0.055, conY + 0.067, hz + 0.122, -0.2), '#c9ccd1', 'shine'); put(at(new THREE.TorusGeometry(0.037, 0.004, 6, 24).rotateX(Math.PI / 2), d * 0.045, conY + 0.004, hz + 0.05), L.trim, 'shine'); put(at(new THREE.CircleGeometry(0.036, 20).rotateX(-Math.PI / 2), d * 0.045, conY + 0.003, hz + 0.05), '#060607'); }

  yield;
  // ---- before the driver: the hood over the dials, their glass, the needles
  const cx = hub.x, cz = front - 0.035, cy = Math.max(hub.y + R * 0.36, dashY - 0.055), w2 = 0.172, top = Math.min(0.098, Math.max(0.062, eye.y - 0.075 - cy));
  put(grid(28, 4, (u, w) => { const a = lerp(-0.12, Math.PI + 0.12, u), z = lerp(cz + 0.2, cz - 0.07, w), k = 1; return [cx + Math.cos(a) * (w2 + 0.02) * k, cy - 0.01 + Math.pow(Math.max(0, Math.sin(a)), 0.62) * (top + 0.012), z - Math.max(0, Math.sin(a)) * 0.03 * w]; }), L.dash);
  put(grid(28, 1, (u, w) => { const a = lerp(-0.12, Math.PI + 0.12, u), o = w ? 0.0 : 0.012; return [cx + Math.cos(a) * (w2 + 0.02 - o), cy - 0.01 + Math.pow(Math.max(0, Math.sin(a)), 0.62) * (top + 0.012 - o * 0.8), cz - 0.07 - Math.max(0, Math.sin(a)) * 0.03 + (w ? 0 : 0.012)]; }), L.dash, 'soft', 0.7);
  const face = dialFace(L, redline), fh = w2 * 2 * FACE.h / FACE.w, dial = new THREE.Group(), tilt = Math.atan2(eye.y - cy, cz - eye.z) * 0.62, fw = w2 * 2; dial.position.set(cx, cy + 0.012, cz + 0.012); dial.rotation.set(tilt, Math.PI, 0);   // (its front to the driver)
  const faceMat = new THREE.MeshStandardMaterial({ name: 'cabinDials', map: face.t, emissiveMap: face.t, emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.5 }), faceMesh = new THREE.Mesh(new THREE.PlaneGeometry(fw, fh), faceMat); dial.add(faceMesh);
  put(at(softBox(fw + 0.02, fh + 0.02, 0.02, 0.006), 0, 0, -0.014).applyMatrix4(new THREE.Matrix4().compose(dial.position, dial.quaternion, v3(1, 1, 1))), '#0a0a0b');
  const px = (x, y) => [(x / FACE.w - 0.5) * fw, (0.5 - y / FACE.h) * fh], needleMat = new THREE.MeshBasicMaterial({ name: 'cabinNeedle', color: L.dials === 'new' ? 0xff3b2e : 0xff7a1e, toneMapped: true }), needles = [[250, 144, 104], [518, 144, 104], [68, 176, 46], [700, 176, 46]].map(([x, y, l]) => { const [a, b] = px(x, y), q = l / FACE.w * fw, m = new THREE.Mesh(new THREE.BoxGeometry(q * 0.045, q * 1.16, 0.0016).translate(0, q * 0.42, 0.003), needleMat); m.position.set(a, b, 0.001); dial.add(m); const h = new THREE.Mesh(new THREE.CylinderGeometry(q * 0.13, q * 0.13, 0.006, 16).rotateX(Math.PI / 2), soft0()); h.position.set(a, b, 0.004); dial.add(h); return m; });
  const lamp = (x, y, c, w = 9, shape = null) => { const m = new THREE.Mesh(shape || new THREE.CircleGeometry(w / FACE.w * fw, 12), new THREE.MeshBasicMaterial({ color: c })); const [a, b] = px(x, y); m.position.set(a, b, 0.002); m.visible = false; dial.add(m); return m; }, arrow = (s) => { const g = new THREE.BufferGeometry(), k = 11 / FACE.w * fw; g.setAttribute('position', new THREE.Float32BufferAttribute([s * k, 0, 0, -s * k * 0.6, k, 0, -s * k * 0.6, -k, 0], 3)); if (s < 0) g.setIndex([0, 1, 2]); else g.setIndex([0, 2, 1]); return g; };
  const lamps = { left: lamp(352, 34, 0x35e06a, 9, arrow(-1)), right: lamp(416, 34, 0x35e06a, 9, arrow(1)), high: lamp(384, 34, 0x3f7dff, 7), brake: lamp(384, 236, 0xff3326, 7) };

  yield;
  // ---- the wheel's column, the stalks, the pedals
  { const a = G.axis, c = hub.clone().addScaledVector(a, -0.13), q = new THREE.Quaternion().setFromUnitVectors(v3(0, 0, 1), a.clone()), g = softBox(0.088, 0.1, 0.2, 0.03); g.applyMatrix4(new THREE.Matrix4().compose(c, q, v3(1, 1, 1))); put(g, L.dash); for (const s of [1, -1]) { const st = hub.clone().addScaledVector(a, -0.075).addScaledVector(G.right0, s * 0.1); put(at(new THREE.CylinderGeometry(0.0055, 0.007, 0.13, 10).rotateZ(Math.PI / 2), st.x, st.y + 0.006, st.z, 0, 0, s * d * -0.14), '#141416'); } }
  { const pz = cowl(hub.x).z - 0.27; for (const [k, w, h] of [[-0.11, 0.055, 0.055], [0, 0.06, 0.055], [0.105, 0.045, 0.12]]) { box(hub.x - k, floor + 0.13, pz, w, h, 0.012, '#1a1a1c', 0.004, 'soft', 0.55); box(hub.x - k, floor + 0.21, pz + 0.05, 0.012, 0.17, 0.012, '#4a4d52', 0.003, 'shine', 0.5); } }

  yield;
  // ---- the doors: a panel from the sill of the window to the floor, an armrest to pull it to by, handle, window winder or switches, speaker, pocket
  const zd0 = cowl(0.6).z - 0.1, zd1 = eye.z - 0.62;
  for (const s of [1, -1]) {
    const X = (y) => s * wide(y), tone = (w) => w; put(grid(14, 3, (u, w) => { const y = lerp(sill, sill - 0.1, w); return [X(y) - s * 0.012 * (w === 0 ? 1.5 : 1), y, lerp(zd0, zd1, u)]; }), L.dash); put(grid(14, 8, (u, w) => { const y = lerp(sill - 0.1, floor, w), z = lerp(zd0, zd1, u), dent = -0.012 * sm(0.06, 0.12, w) * sm(0.62, 0.5, w); return [X(y) - s * (0.012 + dent), y, z]; }), L.low); void tone;
    put(grid(14, 1, (u, w) => [X(sill) + s * (w * 0.075 - 0.018), sill + 0.002 - w * 0.004, lerp(zd0, zd1, u)]), L.dash);
    const ay = Math.min(sill - 0.2, seatY + 0.24), ax = X(ay) - s * 0.045, az = eye.z + 0.2; box(ax, ay, az, 0.075, 0.05, 0.46, L.seat, 0.02); box(ax - s * 0.004, ay + 0.027, az + 0.12, 0.045, 0.008, 0.12, '#101012', 0.003); for (let i = 0; i < (s === d ? 2 : 1); i++) box(ax - s * 0.004, ay + 0.034, az + 0.15 - i * 0.045, 0.026, 0.007, 0.026, '#3a3d43', 0.002);
    box(X(sill - 0.13) - s * 0.022, sill - 0.13, az + 0.2, 0.016, 0.026, 0.1, L.trim, 0.007, 'shine'); const sy2 = floor + 0.17; put(at(new THREE.CylinderGeometry(0.07, 0.074, 0.012, 28).rotateZ(Math.PI / 2), X(sy2) - s * 0.02, sy2, zd0 - 0.24), '#0d0d0f'); put(at(new THREE.TorusGeometry(0.072, 0.004, 6, 32).rotateY(Math.PI / 2), X(sy2) - s * 0.026, sy2, zd0 - 0.24), '#33353a'); box(X(floor + 0.12) - s * 0.04, floor + 0.14, az - 0.02, 0.05, 0.13, 0.4, L.low, 0.02);
    // (behind the door: the side of the back)
    put(grid(6, 6, (u, w) => { const y = lerp(sill + 0.01, floor, w); return [X(y) - s * 0.008, y, lerp(zd1, zd1 - 0.7, u)]; }), L.low);
    // the windscreen's pillar, and the rail over the door
    const c0 = cowl(0.7), h0 = head(0.6), a = v3(s * (wide(c0.y) + 0.035), c0.y - 0.02, Math.min(cowl(0.6).z, cowl(0.45).z) + 0.01), px = F.px || 0.6, b = v3(s * px, head(px - 0.06).y - 0.045, head(px - 0.06).z + 0.015); const m = a.clone().lerp(b, 0.5), n = a.clone().lerp(b, 0.85), cv = new THREE.CatmullRomCurve3([a, m, n, b.clone().add(v3(s * 0.012, 0, -0.07)), v3(s * (px + 0.03), roofY(px, eye.z) - 0.062, eye.z + 0.02), v3(s * (px + 0.03), roofY(px, eye.z - 0.5) - 0.066, eye.z - 0.55)]); if (!F.pillars) put(new THREE.TubeGeometry(cv, 30, 0.019, 8).translate(-s * 0.025, -0.008, -0.03), L.dash, 'soft', 1.1);
    // the belt
    if (s === d) box(s * (wide(eye.y - 0.1) - 0.03), eye.y - 0.12, eye.z - 0.3, 0.012, 0.05, 0.045, '#1a1a1c', 0.004);
  }

  yield;
  // ---- floor, the slope before the feet, the back seat and what closes the back
  { const X = Math.max(wide(floor + 0.12), wide(floor + 0.3)) + 0.03; put(grid(2, 6, (u, w) => [lerp(-X, X, u), floor, lerp(cowl(0).z - 0.3, eye.z - 1.35, w)]), L.carpet, 'soft', 1.9); put(grid(6, 3, (u, w) => [lerp(-X, X, u), lerp(floor, dashY - 0.4, w), lerp(cowl(0).z - 0.32, cowl(0).z - 0.05, w)]), L.carpet, 'soft', 1.6); for (const s of [1, -1]) box(s * Math.abs(hub.x), floor + 0.006, eye.z + 0.42, 0.42, 0.012, 0.5, '#101012', 0.004); if (!F.twoSeats) { box(0, seatY - 0.02, eye.z - 0.95, wide(seatY) * 2 - 0.06, 0.16, 0.44, L.seat, 0.05); box(0, seatY + 0.28, eye.z - 1.2, wide(seatY + 0.2) * 2 - 0.08, 0.56, 0.14, L.seat, 0.05, 'soft', 0.28); } else put(grid(4, 4, (u, w) => [lerp(-HW - 0.12, HW + 0.12, u), lerp(floor, sill + 0.06, w), eye.z - 0.62 - w * 0.12]), L.low); }
  // the front seats: cushion, back, the sides that hold one, headrest
  for (const s of [d, -d]) { const x = s * Math.abs(hub.x), a = 0.26, bz = eye.z - 0.24; box(x, seatY, eye.z + 0.12, 0.42, 0.13, 0.5, L.seat2, 0.05, 'soft', -0.06); for (const k of [1, -1]) { box(x + k * 0.215, seatY + 0.022, eye.z + 0.12, 0.085, 0.15, 0.5, L.seat, 0.04, 'soft', -0.06); box(x + k * 0.205, seatY + 0.34, bz + 0.03, 0.09, 0.5, 0.16, L.seat, 0.045, 'soft', a); } const sh = s === d && !vr._cabinBack; void sh; box(x, seatY + 0.33, bz - 0.01, 0.36, 0.6, 0.12, L.seat2, 0.05, 'soft', a); box(x, Math.min(seatY + 0.735, roofY(0.36, bz - 0.12) - 0.13), bz - 0.13, 0.25, 0.16, 0.085, L.seat, 0.035, 'soft', a * 0.6); if (L.stitch) for (const k of [1, -1]) box(x + k * 0.165, seatY + 0.066, eye.z + 0.12, 0.003, 0.004, 0.44, L.stitch, 0.001, 'soft', -0.06); }

  yield;
  // ---- overhead: the lining, visors, the lamp
  if (!F.open) { const front2 = Array.from({ length: 25 }, (_, i) => edge(lerp(-HW, HW, i / 24))), fe = (x) => { const f = clamp((x + HW) / (2 * HW), 0, 1) * 24, i = Math.min(23, Math.floor(f)); return { y: lerp(front2[i].y, front2[i + 1].y, f - i), z: lerp(front2[i].z, front2[i + 1].z, f - i) }; };
    put(grid(24, 14, (u, w) => { const x = lerp(-HW, HW, u), h = fe(x), z = lerp(h.z, Math.min(rear, eye.z - 0.3), w); return [x, w < 0.04 ? h.y : lineY(x, z), z]; }), L.lining, 'soft', 1, true); for (const s of [1, -1]) { const h = fe(s * 0.42), z = h.z - 0.085; box(s * 0.33, Math.min(lineY(0.33, z), h.y + 0.03) - 0.016, z, 0.34, 0.016, 0.13, L.lining, 0.007, 'soft', -0.12); } box(0, roofY(0, eye.z + 0.06) - 0.052, eye.z + 0.06, 0.11, 0.018, 0.07, '#d9d6cc', 0.007); put(grid(24, 1, (u, w) => { const x = lerp(-HW + 0.09, HW - 0.09, u), h = fe(x); return [x, h.y - lerp(0.028, -0.006, w), h.z + lerp(-0.002, 0.008, w)]; }), '#070708', 'soft', 0.6); }

  yield;
  // ---- together
  const group = new THREE.Group(); group.name = 'cabin'; for (const k of ['soft', 'shine']) { const m = new THREE.Mesh(mergeGeometries(S[k], false), k === 'soft' ? soft : shine); m.name = `cabin_${k}`; m.receiveShadow = true; m.frustumCulled = false; group.add(m); for (const g of S[k]) g.dispose(); }
  const rm = new THREE.MeshStandardMaterial({ name: 'cabinRadio', map: radio.t, emissiveMap: radio.t, emissive: 0xffffff, emissiveIntensity: 0.6, roughness: 0.4 }), rf = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.052), rm); rf.position.set(0, ry + 0.008, rz - 0.0075); rf.rotation.set(tiltM, Math.PI, 0); group.add(dial, rf); group.traverse((o) => { o.castShadow = false; o.frustumCulled = false; });
  const turn = (k) => -(-130 + 260 * clamp(k, 0, 1.02)) * Math.PI / 180, small = (k) => -(-60 + 120 * clamp(k, 0, 1)) * Math.PI / 180, now = { v: 0, r: 0 }; let blink = 0;
  return {
    group, look: L,
    update(s, { dt = 0.016, night = 0, radio: line = '', clock = '', signal = 0, high = false, brake = false, on = true } = {}) {
      const k = 1 - Math.exp(-dt * 12), kmh = Math.abs(s.speed ?? Math.hypot(s.vx || 0, s.vz || 0)) * 3.6; now.v += (kmh - now.v) * k; now.r += ((on ? s.rpm || 0 : 0) - now.r) * k; needles[0].rotation.z = turn(now.v / L.max); needles[1].rotation.z = turn(now.r / 1000 / face.rmax); needles[2].rotation.z = small(s.fuel ?? 0.62); needles[3].rotation.z = small(0.45 + (s.damage || 0) * 0.5);
      faceMat.emissiveIntensity = lerp(0.22, 1.0, night); rm.emissiveIntensity = lerp(0.55, 1.1, night); blink = (blink + dt) % 0.72; const b = blink < 0.36; lamps.left.visible = b && (signal === 1 || signal === 2); lamps.right.visible = b && (signal === -1 || signal === 2); lamps.high.visible = high; lamps.brake.visible = brake; radio.draw(line, clock);
    },
    dispose() { group.removeFromParent(); group.traverse((o) => { o.geometry?.dispose(); }); face.t.dispose(); radio.t.dispose(); faceMat.dispose(); rm.dispose(); needleMat.dispose(); },
  };
}
/** A steering wheel in its own frame (x: to the driver's left, y: up, -z: toward the driver): rim, spokes, the pad with the horn. For every car whose model has none */
export function cabinWheel(id, R) {
  const L = { ...LOOK.base, ...LOOK[id] }, { soft, shine } = materials(), S = { soft: [], shine: [] }, c = new THREE.Color(), add = (g, color, kind = 'soft') => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); c.set(color); const n = g.attributes.position.count, C = new Float32Array(n * 3); for (let i = 0; i < n; i++) C.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); S[kind].push(g); };
  const rim = new THREE.TorusGeometry(R, 0.0155, 14, 72), P = rim.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), a = Math.atan2(y, Math.abs(x)), k = 1 + 0.16 * Math.exp(-((a - 0.35) ** 2) * 18), l = Math.hypot(x, y) || 1, r = R + (l - R) * k; P.setXYZ(i, x / l * r, y / l * r, P.getZ(i) * k); } rim.computeVertexNormals(); add(rim, '#17171a');
  if (L.stitch) add(new THREE.TorusGeometry(R - 0.0156, 0.0011, 4, 72).translate(0, 0, -0.003), L.stitch);
  const at = L.spokes === 4 ? [0.5, Math.PI - 0.5, Math.PI + 0.75, -0.75] : [0.12, Math.PI - 0.12, -Math.PI / 2]; for (const a of at) { const w = L.spokes === 4 ? 0.026 : 0.034, g = new THREE.BoxGeometry(R - 0.03, w, 0.0055, 8, 1, 1).translate((R - 0.03) / 2 + 0.024, 0, 0), Q = g.attributes.position; for (let i = 0; i < Q.count; i++) { const t = (Q.getX(i) - 0.024) / (R - 0.03); Q.setZ(i, Q.getZ(i) + 0.017 * Math.max(0, 1 - t) ** 1.5); Q.setY(i, Q.getY(i) * (1.25 - 0.45 * t)); } g.rotateZ(a); g.computeVertexNormals(); add(g, L.spokes === 4 ? '#1b1b1e' : L.trim, L.spokes === 4 ? 'soft' : 'shine'); }
  add(softBox(L.spokes === 4 ? 0.15 : 0.112, L.spokes === 4 ? 0.1 : 0.098, 0.046, 0.022).translate(0, -0.004, 0.012), '#1c1c1f'); add(new THREE.CylinderGeometry(0.036, 0.045, 0.05, 24).rotateX(Math.PI / 2).translate(0, 0, 0.036), '#141416');
  add(new THREE.TorusGeometry(0.0185, 0.0022, 6, 28).translate(0, 0.002, -0.0115), L.trim, 'shine'); add(new THREE.CircleGeometry(0.0175, 24).rotateY(Math.PI).translate(0, 0.002, -0.0113), '#26282d', 'shine'); if (L.dials === 'new') for (const s of [1, -1]) for (const y of [0.011, -0.013]) add(softBox(0.022, 0.014, 0.006, 0.003).translate(s * 0.071, y + 0.004, 0.0), '#2d3036');
  const w = new THREE.Group(); w.name = 'fp_wheel'; for (const k of ['soft', 'shine']) { const m = new THREE.Mesh(mergeGeometries(S[k], false), k === 'soft' ? soft : shine); m.name = `wheel_${k}`; w.add(m); } return w;
}
let _s0 = null; const soft0 = () => (_s0 ||= new THREE.MeshStandardMaterial({ name: 'cabinHub', color: 0x111113, roughness: 0.6 }));

/** What the model itself has inside, taken out of what's drawn: everything within the room the cabin fills, but the glass. (Its corners stay as they are: only which triangles are drawn changes.) */
export function clearInside(vr) {
  const F = FITS[vr.carId], root = vr._lod0; if (!F || !root) return () => {}; const body = vr.body, eye = F.eye, cowl = (x, k) => along(F.cowl, Math.min(0.7, Math.abs(x)), k), head = (x, k) => along(F.head, Math.min(0.7, Math.abs(x)), k), wide = (y) => along(F.sides, y, 1) - 0.035; body.updateWorldMatrix(true, true); const inv = new THREE.Matrix4().copy(body.matrixWorld).invert(), m = new THREE.Matrix4(), p = new THREE.Vector3(), back = [];
  const roof = (x, z) => { const a = Math.abs(x), R0 = F.roof, at = (r) => (a < 0.3 ? lerp(r[1], r[2], a / 0.3) : lerp(r[2], r[3], Math.min(1, (a - 0.3) / 0.25))); if (z <= R0[0][0]) return at(R0[0]); for (let i = 1; i < R0.length; i++) if (z <= R0[i][0]) return lerp(at(R0[i - 1]), at(R0[i]), (z - R0[i - 1][0]) / (R0[i][0] - R0[i - 1][0])); const hy = head(x, 1), hz = head(x, 2), cy = cowl(x, 1), cz = cowl(x, 2); return z < hz ? hy : lerp(hy, cy, clamp((z - hz) / Math.max(0.05, cz - hz), 0, 1)); };
  // the skin of the car is never cut: what's outermost seen from above, from either side and from the front and the back, slantwise, up near the roof and the doors. (Bits of the roof's edge and of the rear pillars went with the old seats, and one drove about in a car with holes)
  const view = [[0, 1, 0], [0.82, 0.57, 0], [-0.82, 0.57, 0], [0, 0.6, 0.8], [0, 0.6, -0.8], [0.5, 0.5, -0.7], [-0.5, 0.5, -0.7]].map((d) => { const n = new THREE.Vector3(...d).normalize(), u = new THREE.Vector3(0, 0, 1).cross(n); if (u.lengthSq() < 0.01) u.set(1, 0, 0); u.normalize(); const w = n.clone().cross(u); return { n, u, w, D: new Float32Array(200 * 260).fill(-9) }; }), CELL = 0.025, uv = (q, x, y, z) => [(q.u.x * x + q.u.y * y + q.u.z * (z - eye[2])) / CELL + 100, (q.w.x * x + q.w.y * y + q.w.z * (z - eye[2])) / CELL + 130, q.n.x * x + q.n.y * y + q.n.z * (z - eye[2])];
  let seen = false; const look = () => { seen = true; const t = new THREE.Matrix4(); root.traverse((o) => { if (!o.isMesh || o.isSkinnedMesh || !o.visible || !o.geometry?.attributes.position) return; t.multiplyMatrices(inv, o.matrixWorld); const P = o.geometry.attributes.position, I = o.geometry.index, n = P.count, V = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p.fromBufferAttribute(P, i).applyMatrix4(t); V[i * 3] = p.x; V[i * 3 + 1] = p.y; V[i * 3 + 2] = p.z; }
    for (let k = 0, N = I ? I.count : n; k < N; k += 3) { const a = (I ? I.getX(k) : k) * 3, b = (I ? I.getX(k + 1) : k + 1) * 3, c = (I ? I.getX(k + 2) : k + 2) * 3; if (Math.max(V[a + 1], V[b + 1], V[c + 1]) < eye[1] - 0.45 || Math.abs(V[a + 2] - eye[2]) > 2.4) continue;
      for (const q of view) { const A = uv(q, V[a], V[a + 1], V[a + 2]), B = uv(q, V[b], V[b + 1], V[b + 2]), C = uv(q, V[c], V[c + 1], V[c + 2]), x0 = Math.max(0, Math.ceil(Math.min(A[0], B[0], C[0]) - 0.5)), x1 = Math.min(199, Math.floor(Math.max(A[0], B[0], C[0]) + 0.5)), y0 = Math.max(0, Math.ceil(Math.min(A[1], B[1], C[1]) - 0.5)), y1 = Math.min(259, Math.floor(Math.max(A[1], B[1], C[1]) + 0.5)), d = (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1]); if (x1 < x0 || y1 < y0) continue;
        if (Math.abs(d) < 0.05) { const h = Math.min(A[2], B[2], C[2]), i = y0 * 200 + x0; if (h > q.D[i]) q.D[i] = h; continue; }
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const u = ((B[1] - C[1]) * (x - C[0]) + (C[0] - B[0]) * (y - C[1])) / d, w = ((C[1] - A[1]) * (x - C[0]) + (A[0] - C[0]) * (y - C[1])) / d, s = 1 - u - w; if (u < -0.001 || w < -0.001 || s < -0.001) continue; const h = u * A[2] + w * B[2] + s * C[2], i = y * 200 + x; if (h > q.D[i]) q.D[i] = h; } } } }); };
  const outer = (x, y, z) => { if (F.trimmed || (z > eye[2] - 0.7 && y < roof(x, z) - 0.2 && Math.abs(x) < wide(y) - 0.16)) return false; if (!seen) look(); for (const q of view) { const [a, b, h] = uv(q, x, y, z), i = Math.round(a), j = Math.round(b); if (i < 1 || j < 1 || i > 198 || j > 258) continue; let D = -9; for (const [e, f] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const v = q.D[(j + f) * 200 + i + e]; if (v > D) D = v; } if (h > D - 0.03) return true; } return false; };
  const inside = (x, y, z) => z > eye[2] - (F.twoSeats ? 0.6 : 1.3) && z < cowl(x, 2) - 0.02 && y > F.floor + 0.03 && Math.abs(x) < wide(y) && y < roof(x, z) - 0.055;
  root.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh || !o.geometry?.attributes.position) return; const mats = [].concat(o.material); if (mats.every((q) => /glass|window|wind/i.test(q.name) || q.transparent)) return;
    if (/^interior$/.test(mats[0].name)) { o.visible = false; back.push(() => (o.visible = true)); return; }
    m.multiplyMatrices(inv, o.matrixWorld); const P = o.geometry.attributes.position, I = o.geometry.index, n = P.count, q = new Uint8Array(n); let any = 0; const V = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p.fromBufferAttribute(P, i).applyMatrix4(m); V[i * 3] = p.x; V[i * 3 + 1] = p.y; V[i * 3 + 2] = p.z; if (inside(p.x, p.y, p.z)) { q[i] = 1; any++; } }
    // (a sheet from door to door has its corners in the doors: by its middle, then)
    const mid = (a, b, w) => inside(V[a * 3] * (1 - w) + V[b * 3] * w, V[a * 3 + 1] * (1 - w) + V[b * 3 + 1] * w, V[a * 3 + 2] * (1 - w) + V[b * 3 + 2] * w), across = (a, b, c) => inside((V[a * 3] + V[b * 3] + V[c * 3]) / 3, (V[a * 3 + 1] + V[b * 3 + 1] + V[c * 3 + 1]) / 3, (V[a * 3 + 2] + V[b * 3 + 2] + V[c * 3 + 2]) / 3) && mid(a, b, 0.5) + mid(b, c, 0.5) + mid(c, a, 0.5) >= 2;
    const N = I ? I.count : n, A = [], old = o.geometry, G2 = old.groups.length ? old.groups : [{ start: 0, count: N, materialIndex: 0 }], groups = []; for (const g of G2) { const from = A.length; for (let k = g.start; k < Math.min(N, g.start + g.count); k += 3) { const a = I ? I.getX(k) : k, b = I ? I.getX(k + 1) : k + 1, c = I ? I.getX(k + 2) : k + 2; if ((!(q[a] && q[b] && q[c]) && !across(a, b, c)) || outer((V[a * 3] + V[b * 3] + V[c * 3]) / 3, (V[a * 3 + 1] + V[b * 3 + 1] + V[c * 3 + 1]) / 3, (V[a * 3 + 2] + V[b * 3 + 2] + V[c * 3 + 2]) / 3)) A.push(a, b, c); } groups.push({ start: from, count: A.length - from, materialIndex: g.materialIndex }); }
    const g = new THREE.BufferGeometry(); for (const k in old.attributes) g.setAttribute(k, old.attributes[k]); g.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(A, 1) : new THREE.Uint16BufferAttribute(A, 1)); if (old.groups.length) for (const w of groups) g.addGroup(w.start, w.count, w.materialIndex); g.boundingBox = old.boundingBox; g.boundingSphere = old.boundingSphere; o.geometry = g; back.push(() => { o.geometry = old; });
  });
  return () => back.forEach((f) => f());
}

// Windows that are a picture painted on the bodywork (a bus's, a Bolero's): where they are, x, y, z from and to. From the driver's seat there's nothing there: one looks out
const PAINTED = { ksrtc: [[-1.3, 1.2, 1.49, 2.93, 4.82, 5.41]], bolero: [[-0.73, 0.73, 1.125, 1.556, 0.49, 0.81], [0.71, 0.775, 1.13, 1.5, -0.07, 0.61], [-0.775, -0.71, 1.13, 1.5, -0.07, 0.61]] };
/** -> a switch: see out through them (true), or have them as they're painted (false); null when the vehicle has none such */
export function paintedWindows(vr) {
  const L = PAINTED[vr.carId]; if (!L || !vr._lod0) return null; const inv = new THREE.Matrix4().copy(vr.body.matrixWorld).invert(), m = new THREE.Matrix4(), p = new THREE.Vector3(), on = []; vr.body.updateWorldMatrix(true, true); inv.copy(vr.body.matrixWorld).invert();
  vr._lod0.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh || !o.geometry?.attributes.position) return; m.multiplyMatrices(inv, o.matrixWorld); const old = o.geometry, P = old.attributes.position, I = old.index, n = P.count, q = new Int8Array(n).fill(-1); let any = false;
    for (let i = 0; i < n; i++) { p.fromBufferAttribute(P, i).applyMatrix4(m); const k = L.findIndex((b) => p.x > b[0] && p.x < b[1] && p.y > b[2] && p.y < b[3] && p.z > b[4] && p.z < b[5]); if (k >= 0) { q[i] = k; any = true; } } if (!any) return;
    const N = I ? I.count : n, A = []; let gone = 0; for (let k = 0; k < N; k += 3) { const a = I ? I.getX(k) : k, b = I ? I.getX(k + 1) : k + 1, c = I ? I.getX(k + 2) : k + 2; if (q[a] >= 0 && q[a] === q[b] && q[b] === q[c]) gone++; else A.push(a, b, c); } if (!gone || old.groups.length > 1) return;
    const g = new THREE.BufferGeometry(); for (const k in old.attributes) g.setAttribute(k, old.attributes[k]); g.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(A, 1) : new THREE.Uint16BufferAttribute(A, 1)); if (old.groups.length) g.addGroup(0, A.length, old.groups[0].materialIndex); g.boundingBox = old.boundingBox; g.boundingSphere = old.boundingSphere; on.push([o, old, g]);
  });
  return on.length ? (yes) => { for (const [o, a, b] of on) if (o.geometry === (yes ? a : b)) o.geometry = yes ? b : a; } : null;
}
