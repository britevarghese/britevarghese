// The trucks that come when something has happened, built on the box truck's own cab and chassis: its cargo box is taken
// off, and on the bare frame stands either a Kerala Fire & Rescue water tender (roller-shuttered lockers, pump panel, hose
// reel, ladder, roof monitor, suction hoses) or a recovery truck (a chequered deck, a folding crane, a wheel lift).
// The shapes and paints are made once and shared by every truck of the kind.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { carEnv } from './CarMaterials.js';

const CAB_BACK = 1.5, FLOOR = 0.98, CAB_TOP = 2.62;   // the truck's own measures, m: behind the first and above the second is the box
const shared = (o) => { o.userData.shared = true; return o; };

// ---------------------------------------------------------------- the truck without its box
const cuts = new Map();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _m = new THREE.Matrix4();
function cutBox(v, off = (y, z, top) => (z < CAB_BACK && y > FLOOR) || top > CAB_TOP + 0.12) {
  const r = v.renderer, inv = new THREE.Matrix4(); r.body.updateMatrixWorld(true); inv.copy(r.body.matrixWorld).invert();
  for (const root of [r.lod0, r.lod1]) root?.traverse((o) => {
    if (!o.isMesh || !o.geometry.index) return;
    let g = cuts.get(o.geometry);
    if (g === undefined) {
      const P = o.geometry.attributes.position, I = o.geometry.index, keep = []; _m.multiplyMatrices(inv, o.matrixWorld);
      for (let i = 0; i < I.count; i += 3) {
        const [p, q, s] = [I.getX(i), I.getX(i + 1), I.getX(i + 2)];
        _a.fromBufferAttribute(P, p).applyMatrix4(_m); _b.fromBufferAttribute(P, q).applyMatrix4(_m); _c.fromBufferAttribute(P, s).applyMatrix4(_m);
        const y = (_a.y + _b.y + _c.y) / 3, z = (_a.z + _b.z + _c.z) / 3, top = Math.max(_a.y, _b.y, _c.y);
        if (off(y, z, top, (_a.x + _b.x + _c.x) / 3)) continue;   // (the box, and the wind deflector over the cab)
        keep.push(p, q, s);
      }
      if (keep.length === I.count) g = null;
      else { g = shared(new THREE.BufferGeometry()); for (const [k, a] of Object.entries(o.geometry.attributes)) g.setAttribute(k, a); g.setIndex(keep); g.boundingSphere = o.geometry.boundingSphere?.clone() || null; g.boundingBox = o.geometry.boundingBox?.clone() || null; }
      cuts.set(o.geometry, g);
    }
    if (g) o.geometry = g;
  });
}

// ---------------------------------------------------------------- pictures
const draw = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = shared(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const shutterTex = () => draw(256, 256, (g, w, h) => {
  g.fillStyle = '#b9bdc0'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 13) { const k = g.createLinearGradient(0, y, 0, y + 13); k.addColorStop(0, '#e6e9ea'); k.addColorStop(0.55, '#aeb3b6'); k.addColorStop(0.86, '#7d8285'); k.addColorStop(1, '#55595b'); g.fillStyle = k; g.fillRect(0, y, w, 13); }
  g.fillStyle = '#3b3e40'; g.fillRect(0, h - 26, w, 5); g.fillStyle = '#d9dcde'; g.fillRect(w * 0.3, h - 21, w * 0.4, 11); g.fillStyle = '#2a2c2d'; g.fillRect(w * 0.47, h - 20, w * 0.06, 9);
});
const chequerTex = () => { const t = draw(128, 128, (g, w, h) => { g.fillStyle = '#8f9497'; g.fillRect(0, 0, w, h); g.lineWidth = 5; g.lineCap = 'round'; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const cx = x * 32 + 16, cy = y * 32 + 16, s = (x + y) % 2 ? 1 : -1; g.strokeStyle = '#5f6467'; g.beginPath(); g.moveTo(cx - 8, cy - 8 * s + 2); g.lineTo(cx + 8, cy + 8 * s + 2); g.stroke(); g.strokeStyle = '#c4c9cb'; g.beginPath(); g.moveTo(cx - 8, cy - 8 * s); g.lineTo(cx + 8, cy + 8 * s); g.stroke(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const panelTex = () => draw(512, 384, (g, w, h) => {
  g.fillStyle = '#a9aeb1'; g.fillRect(0, 0, w, h); g.strokeStyle = '#6b7073'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
  const dial = (x, y, r, a, t) => { g.fillStyle = '#26292b'; g.beginPath(); g.arc(x, y, r + 5, 0, 7); g.fill(); g.fillStyle = '#f4f4ee'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = '#222'; g.lineWidth = 2; for (let i = 0; i <= 10; i++) { const q = 2.4 + i * 0.45; g.beginPath(); g.moveTo(x + Math.cos(q) * r * 0.75, y + Math.sin(q) * r * 0.75); g.lineTo(x + Math.cos(q) * r * 0.92, y + Math.sin(q) * r * 0.92); g.stroke(); } g.strokeStyle = '#c01818'; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7); g.stroke(); g.fillStyle = '#222'; g.font = 'bold 13px Arial'; g.textAlign = 'center'; g.fillText(t, x, y + r * 0.62); };
  dial(120, 78, 50, 3.6, 'bar'); dial(256, 78, 50, 4.4, 'bar'); dial(392, 78, 50, 2.9, 'WATER');
  for (let i = 0; i < 8; i++) { g.fillStyle = '#1d1f20'; g.fillRect(40 + i * 56, 158, 32, 14); g.fillStyle = i % 3 ? '#d9b21a' : '#c01818'; g.beginPath(); g.arc(56 + i * 56, 194, 13, 0, 7); g.fill(); g.strokeStyle = '#333'; g.lineWidth = 2; g.stroke(); }
  g.fillStyle = '#2b2e30'; g.font = 'bold 20px Arial'; g.textAlign = 'center'; g.fillText('PUMP CONTROL', 256, 240); g.strokeStyle = '#7c8184'; g.lineWidth = 3; for (let i = 0; i < 4; i++) g.strokeRect(24 + i * 118, 258, 110, 104);
});
const bandTex = () => { const t = draw(256, 32, (g, w, h) => { g.fillStyle = '#f0d020'; g.fillRect(0, 0, w, h); g.fillStyle = '#f5f5f0'; g.fillRect(0, 0, w, 11); g.fillStyle = 'rgba(0,0,0,.08)'; for (let x = 0; x < w; x += 8) g.fillRect(x, 0, 1, h); }); t.wrapS = THREE.RepeatWrapping; return t; };
const chevronTex = (a, b) => { const t = draw(256, 64, (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b; for (let x = -64; x < w; x += 64) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 32, h); g.lineTo(x + 96, 0); g.lineTo(x + 64, 0); g.fill(); } }); t.wrapS = THREE.RepeatWrapping; return t; };
const textTex = (rows, w = 1024, h = 128) => draw(w, h, (g) => { g.textAlign = 'center'; g.textBaseline = 'middle'; for (const [t, y, px, col, font] of rows) { g.fillStyle = col; g.font = `${px}px ${font || "Arial, sans-serif"}`; const k = Math.min(1, w * 0.97 / g.measureText(t).width); g.save(); g.translate(w / 2, y); g.scale(k, 1); g.fillText(t, 0, 0); g.restore(); } });

// ---------------------------------------------------------------- building blocks: shapes gathered by paint
class Kit {
  constructor() { this.by = new Map(); }
  put(mat, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { geo.applyMatrix4(_m.makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z)); const g = geo.index ? geo.toNonIndexed() : geo; if (!this.by.has(mat)) this.by.set(mat, []); this.by.get(mat).push(g); return this; }
  box(mat, w, h, d, x, y, z, rx, ry, rz) { return this.put(mat, new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz); }
  // a panel standing on the truck's side (sd +1: its left), or its back
  side(mat, sd, w, h, x, y, z) { return this.put(mat, new THREE.PlaneGeometry(w, h), sd * x, y, z, 0, sd * Math.PI / 2, 0); }
  back(mat, w, h, x, y, z) { return this.put(mat, new THREE.PlaneGeometry(w, h), x, y, z, 0, Math.PI, 0); }
  // a bar from one point to another
  bar(mat, r, a, b, n = 8) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); return this.put(mat, g, ...A.add(B).multiplyScalar(0.5).toArray()); }
  tube(mat, r, a, b) { return this.bar(mat, r, a, b, 14); }
  beam(mat, w, h, a, b) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length(); const z = d.normalize(), x = new THREE.Vector3(0, 1, 0).cross(z); if (x.lengthSq() < 1e-6) x.set(1, 0, 0); x.normalize(); const g = new THREE.BoxGeometry(w, h, L); g.applyMatrix4(new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z)); return this.put(mat, g, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); }
  done() { return [...this.by].map(([mat, list]) => [shared(mergeGeometries(list, false)), mat]); }
}
const std = (o, env = 0.9) => { const m = shared(carEnv.use(new THREE.MeshStandardMaterial(o))); m.envMapIntensity = env; return m; };
const decal = (map) => std({ map, transparent: true, alphaTest: 0.02, roughness: 0.55, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false }, 0.4);

const ready = {};
const place = (v, kind, make) => { const list = ready[kind] ||= make(v.physics.hubs || []); const g = new THREE.Group(); g.name = 'work_' + kind; for (const [geo, mat] of list) { const m = new THREE.Mesh(geo, mat); m.castShadow = !!v.renderer.opts.shadow; g.add(m); } v.renderer.body.add(g); v.work = g; return g; };
// the rear axle's place, and its tyre's radius
const rear = (hubs) => { const b = hubs.filter((h) => h.f < 0); return { z: b.length ? b.reduce((s, h) => s + h.f, 0) / b.length : -1.9, r: b[0]?.r || 0.46 }; };

export function fitTender(v) {
  cutBox(v);
  return place(v, 'tender', (hubs) => {
    const K = new Kit(), W = 1.19, Z0 = -3.4, Z1 = 1.44, Y0 = 1.0, Y1 = 2.6, ax = rear(hubs), L = Z1 - Z0, mid = (Z0 + Z1) / 2, H = Y1 - Y0;
    const red = std({ color: 0xa80f16, roughness: 0.34, metalness: 0.05 }), dark = std({ color: 0x17191a, roughness: 0.75, metalness: 0.2 }, 0.5), steel = std({ color: 0xb4b9bc, roughness: 0.32, metalness: 0.85 }), rubber = std({ color: 0x0e0f10, roughness: 0.9 }, 0.25), brass = std({ color: 0xc09030, roughness: 0.3, metalness: 0.9 }), hose = std({ color: 0xa92a1c, roughness: 0.7 }, 0.4), black = std({ color: 0x060707, roughness: 0.95 }, 0.1);
    const shut = std({ map: shutterTex(), roughness: 0.42, metalness: 0.55 }), deck = std({ map: chequerTex(), roughness: 0.5, metalness: 0.6 }), panel = std({ map: panelTex(), roughness: 0.45, metalness: 0.35 }), band = std({ map: bandTex(), roughness: 0.4 }, 0.5), warn = std({ map: chevronTex('#d8201c', '#f2d21e'), roughness: 0.45 }, 0.5);
    // the body: a core set in a little, posts and rails standing out round the lockers
    K.box(red, 2 * W - 0.12, H, L, 0, Y0 + H / 2, mid).box(red, 2 * W, 0.3, L, 0, Y1 - 0.15, mid).box(red, 2 * W, 0.16, L, 0, Y0 + 0.08, mid).box(red, 2 * W, H, 0.07, 0, Y0 + H / 2, Z1 - 0.035);
    K.box(dark, 2 * W - 0.3, 0.12, L - 0.1, 0, Y0 - 0.06, mid);
    const ya = Y0 + 0.16, yb = Y1 - 0.3, posts = [Z0 + 0.05, ax.z - ax.r - 0.2, ax.z + ax.r + 0.2, (ax.z + ax.r + 0.2 + Z1) / 2, Z1 - 0.05];
    for (const sd of [1, -1]) {
      for (const z of posts) K.box(red, 0.07, yb - ya, 0.1, sd * (W - 0.035), (ya + yb) / 2, z);
      for (let i = 0; i < 4; i++) { const a = posts[i] + 0.05, b = posts[i + 1] - 0.05; K.side(shut, sd, b - a, yb - ya, W - 0.05, (ya + yb) / 2, (a + b) / 2); }
      // the lockers under the floor, between the wheels, and the tail behind them; a step along the bottom
      const f0 = ax.z + ax.r + 0.14, f1 = Z1 - 0.02; K.box(red, 0.5, 0.4, f1 - f0, sd * (W - 0.25), 0.79, (f0 + f1) / 2).side(shut, sd, (f1 - f0) / 2 - 0.08, 0.3, W + 0.004, 0.8, f0 + (f1 - f0) * 0.25).side(shut, sd, (f1 - f0) / 2 - 0.08, 0.3, W + 0.004, 0.8, f0 + (f1 - f0) * 0.75);
      const t0 = Z0, t1 = ax.z - ax.r - 0.14; if (t1 - t0 > 0.25) K.box(red, 0.42, 0.36, t1 - t0, sd * (W - 0.21), 0.82, (t0 + t1) / 2);
      K.box(deck, 0.2, 0.03, f1 - f0, sd * (W - 0.02), 0.575, (f0 + f1) / 2);
      // the arch over the back wheels
      K.put(dark, new THREE.TorusGeometry(ax.r + 0.09, 0.045, 6, 18, Math.PI), sd * (W - 0.02), ax.r, ax.z, 0, Math.PI / 2, 0);
      // stripes, lettering
      const bz = new THREE.PlaneGeometry(L, 0.11); bz.attributes.uv.array.forEach((q, i, A) => { if (i % 2 === 0) A[i] = q * 6; }); K.put(band, bz, sd * (W + 0.006), Y0 + 0.08, mid, 0, sd * Math.PI / 2, 0);
      // a rail along the roof's edge, the suction hoses in their cradles
      for (let i = 0; i < 6; i++) K.bar(steel, 0.016, [sd * (W - 0.06), Y1, Z0 + 0.12 + i * (L - 0.24) / 5], [sd * (W - 0.06), Y1 + 0.2, Z0 + 0.12 + i * (L - 0.24) / 5], 6);
      K.bar(steel, 0.02, [sd * (W - 0.06), Y1 + 0.2, Z0 + 0.1], [sd * (W - 0.06), Y1 + 0.2, Z1 - 0.1], 6);
      for (const [dx, dy] of [[0.24, 0.1], [0.42, 0.1]]) { K.tube(rubber, 0.075, [sd * (W - dx), Y1 + dy, Z0 + 0.5], [sd * (W - dx), Y1 + dy, Z1 - 0.7]); for (const z of [Z0 + 0.5, Z1 - 0.7]) K.tube(brass, 0.085, [sd * (W - dx), Y1 + dy, z - 0.05], [sd * (W - dx), Y1 + dy, z + 0.05]); }
    }
    const word = decal(textTex([['KERALA FIRE & RESCUE SERVICES', 34, 50, '#ffffff', "bold 50px Arial"], ['കേരള അഗ്നിരക്ഷാ സേന', 94, 46, '#ffe14a', "bold 46px 'Noto Sans Malayalam', 'Nirmala UI', Manjari, sans-serif"]].map(([t, y, px, c]) => [t, y, `bold ${px}`, c, t[0] === 'K' ? 'Arial, sans-serif' : "'Noto Sans Malayalam', 'Nirmala UI', sans-serif"]), 1024, 128));
    for (const sd of [1, -1]) K.side(word, sd, 2.3, 0.29, W + 0.008, Y1 - 0.15, mid + 0.3);
    const door = decal(textTex([['FIRE', 46, 'bold 84', '#ffffff'], ['101', 112, 'bold 44', '#ffe14a']], 256, 144)); for (const sd of [1, -1]) K.side(door, sd, 0.62, 0.35, 1.285, 1.24, 2.42);
    const front = decal(textTex([['FIRE', 64, 'bold 118', '#ffffff']], 512, 128)); K.put(front, new THREE.PlaneGeometry(0.8, 0.2), 0, 1.5, 3.5, -0.12);
    // the roof: a chequered deck, the ladder on its hoops, the monitor behind the cab
    const dk = new THREE.PlaneGeometry(2 * W - 0.2, L - 0.15); dk.attributes.uv.array.forEach((q, i, A) => { A[i] = q * (i % 2 ? 9 : 4); }); K.put(deck, dk, 0, Y1 + 0.006, mid, -Math.PI / 2);
    const ly = Y1 + 0.42; for (const z of [Z0 + 0.45, Z1 - 1.0]) { for (const x of [-0.34, 0.34]) K.bar(steel, 0.022, [x, Y1, z], [x, ly - 0.03, z], 6); K.bar(steel, 0.022, [-0.36, ly - 0.03, z], [0.36, ly - 0.03, z], 6); }
    for (const [x, y, z0, z1] of [[0.23, ly, Z0 - 0.1, Z1 - 0.62], [0.17, ly + 0.07, Z0 + 0.2, Z1 - 0.35]]) { for (const sd of [1, -1]) K.beam(steel, 0.035, 0.065, [sd * x, y, z0], [sd * x, y, z1]); for (let z = z0 + 0.15; z < z1; z += 0.29) K.bar(steel, 0.013, [-x, y, z], [x, y, z], 6); }
    const mz = Z1 - 0.32; K.tube(dark, 0.11, [0, Y1, mz], [0, Y1 + 0.14, mz]).tube(red, 0.065, [0, Y1 + 0.1, mz], [0, Y1 + 0.42, mz]).tube(red, 0.055, [0, Y1 + 0.42, mz - 0.1], [0, Y1 + 0.58, mz + 0.5]).tube(brass, 0.065, [0, Y1 + 0.58, mz + 0.5], [0, Y1 + 0.64, mz + 0.7]).bar(steel, 0.014, [-0.2, Y1 + 0.45, mz - 0.22], [0.2, Y1 + 0.45, mz - 0.22]);
    // the back: the pump in its bay, gauges, outlets with their caps, the hose reel; ladder, lamps, hazard stripes
    const zb = Z0 - 0.004; K.back(black, 1.5, 1.24, 0, Y0 + 0.82, zb - 0.002).back(panel, 1.0, 0.72, -0.2, Y0 + 0.52, zb - 0.012);
    for (const [x, y] of [[-0.55, 0.3], [-0.18, 0.3], [0.18, 0.3]]) { K.tube(steel, 0.062, [x, Y0 + y, zb], [x, Y0 + y - 0.03, zb - 0.13]).tube(hose, 0.07, [x, Y0 + y - 0.03, zb - 0.12], [x, Y0 + y - 0.04, zb - 0.17]).bar(steel, 0.012, [x - 0.08, Y0 + y - 0.035, zb - 0.15], [x + 0.08, Y0 + y - 0.035, zb - 0.15], 6); }
    for (const [r, w] of [[0.25, 0.03]]) for (const sd of [1, -1]) K.tube(red, r, [sd * 0.34 - w / 2, Y0 + 1.18, zb - 0.03], [sd * 0.34 + w / 2, Y0 + 1.18, zb - 0.03]);
    for (let i = 0; i < 9; i++) K.put(hose, new THREE.TorusGeometry(0.19, 0.036, 8, 20), -0.29 + i * 0.0725, Y0 + 1.18, zb - 0.03, 0, Math.PI / 2, 0);
    for (const x of [0.86, 1.04]) K.bar(steel, 0.017, [x, Y0 + 0.05, zb - 0.07], [x, Y1 + 0.24, zb - 0.07], 6); for (let y = Y0 + 0.15; y < Y1 + 0.2; y += 0.27) K.bar(steel, 0.013, [0.86, y, zb - 0.07], [1.04, y, zb - 0.07], 6);
    const cv = new THREE.PlaneGeometry(2 * W, 0.17); cv.attributes.uv.array.forEach((q, i, A) => { if (i % 2 === 0) A[i] = q * 2.5; }); K.put(warn, cv, 0, Y0 + 0.08, zb - 0.006, 0, Math.PI, 0);
    K.back(decal(textTex([['KEEP BACK 50 m', 64, 'bold 84', '#ffffff']], 1024, 128)), 1.0, 0.125, 0, Y1 - 0.13, zb - 0.006);
    const lampR = std({ color: 0x8a1018, roughness: 0.2, emissive: 0x500408 }), lampB = std({ color: 0x122a8a, roughness: 0.2, emissive: 0x040c50 }); for (const [sd, m] of [[1, lampR], [-1, lampB]]) K.box(m, 0.18, 0.09, 0.1, sd * (W - 0.12), Y1 + 0.05, Z0 + 0.06);
    return K.done();
  });
}

export function fitRecovery(v) {
  cutBox(v);
  return place(v, 'recovery', (hubs) => {
    const K = new Kit(), W = 1.18, Z0 = -3.4, Z1 = 1.44, Y = 1.04, ax = rear(hubs), L = Z1 - Z0, mid = (Z0 + Z1) / 2;
    const yel = std({ color: 0xd99a08, roughness: 0.42, metalness: 0.08 }), dark = std({ color: 0x1b1d1f, roughness: 0.7, metalness: 0.35 }, 0.5), steel = std({ color: 0xa9aeb1, roughness: 0.3, metalness: 0.85 }), ram = std({ color: 0xe4e7e9, roughness: 0.12, metalness: 1 }), rubber = std({ color: 0x0f1011, roughness: 0.92 }, 0.2), deck = std({ map: chequerTex(), roughness: 0.55, metalness: 0.55 }), shut = std({ map: shutterTex(), roughness: 0.42, metalness: 0.55 }), warn = std({ map: chevronTex('#15171a', '#f0b414'), roughness: 0.45 }, 0.5), amber = std({ color: 0xff9a1a, roughness: 0.2, emissive: 0x9a4a00 });
    // the deck on its bearers, a rim round it, tool lockers and a bar under its sides
    K.box(dark, 2 * W - 0.5, 0.14, L, 0, Y - 0.11, mid).box(yel, 2 * W, 0.1, L, 0, Y - 0.02, mid);
    const dk = new THREE.PlaneGeometry(2 * W - 0.1, L - 0.1); dk.attributes.uv.array.forEach((q, i, A) => { A[i] = q * (i % 2 ? 9 : 4); }); K.put(deck, dk, 0, Y + 0.034, mid, -Math.PI / 2);
    for (const sd of [1, -1]) {
      K.box(yel, 0.05, 0.13, L, sd * (W - 0.025), Y + 0.09, mid);
      const f0 = ax.z + ax.r + 0.16, f1 = Z1 - 0.05; K.box(yel, 0.5, 0.42, f1 - f0, sd * (W - 0.25), Y - 0.29, (f0 + f1) / 2); for (const q of [0.25, 0.75]) K.side(shut, sd, (f1 - f0) / 2 - 0.1, 0.32, W + 0.004, Y - 0.28, f0 + (f1 - f0) * q);
      K.put(dark, new THREE.TorusGeometry(ax.r + 0.09, 0.045, 6, 18, Math.PI), sd * (W - 0.02), ax.r, ax.z, 0, Math.PI / 2, 0);
      const s = new THREE.PlaneGeometry(L, 0.09); s.attributes.uv.array.forEach((q, i, A) => { if (i % 2 === 0) A[i] = q * 6; }); K.put(warn, s, sd * (W + 0.006), Y - 0.02, mid, 0, sd * Math.PI / 2, 0);
      // a stabiliser leg, drawn up
      K.box(dark, 0.2, 0.16, 0.18, sd * (W - 0.02), Y - 0.1, Z0 + 0.35).box(yel, 0.15, 0.62, 0.15, sd * (W + 0.02), Y + 0.12, Z0 + 0.35).tube(ram, 0.045, [sd * (W + 0.02), Y - 0.36, Z0 + 0.35], [sd * (W + 0.02), Y - 0.18, Z0 + 0.35]).box(dark, 0.24, 0.04, 0.24, sd * (W + 0.02), Y - 0.38, Z0 + 0.35);
    }
    // the headboard behind the cab: posts, mesh, the amber bar
    for (const x of [-W + 0.06, -0.36, 0.36, W - 0.06]) K.beam(yel, 0.08, 0.08, [x, Y, Z1 - 0.1], [x, Y + 1.66, Z1 - 0.1]); for (const y of [0.55, 1.1, 1.66]) K.box(yel, 2 * W - 0.04, 0.08, 0.08, 0, Y + y, Z1 - 0.1); for (let x = -W + 0.18; x < W - 0.1; x += 0.14) K.bar(dark, 0.008, [x, Y + 0.1, Z1 - 0.1], [x, Y + 1.62, Z1 - 0.1], 4);
    K.box(dark, 1.3, 0.05, 0.2, 0, Y + 1.73, Z1 - 0.1); for (const x of [-0.45, 0.45]) K.box(amber, 0.36, 0.11, 0.18, x, Y + 1.81, Z1 - 0.1); K.box(dark, 0.5, 0.1, 0.18, 0, Y + 1.8, Z1 - 0.1);
    // the crane: a turning column, the main boom raised over the deck, the jib let out beyond the tail, their rams, the hook
    const cz = 0.72, cy = Y + 0.04; K.tube(dark, 0.36, [0, cy, cz], [0, cy + 0.2, cz]).tube(steel, 0.31, [0, cy + 0.2, cz], [0, cy + 0.25, cz]).box(yel, 0.46, 1.05, 0.46, 0, cy + 0.76, cz).box(dark, 0.3, 0.46, 0.2, 0.36, cy + 0.6, cz).side(warn, 1, 0.4, 0.09, 0.235, cy + 0.4, cz).side(warn, -1, 0.4, 0.09, 0.235, cy + 0.4, cz);
    for (let i = 0; i < 5; i++) K.bar(steel, 0.012, [0.52, cy + 0.82, cz - 0.08 + i * 0.045], [0.6, cy + 0.98, cz - 0.08 + i * 0.045], 6);   // (the levers)
    const A = [0, cy + 1.2, cz], B = [0, cy + 2.05, cz - 2.35], C = [0, cy + 1.86, cz - 4.55];
    K.beam(yel, 0.26, 0.32, A, B).beam(yel, 0.2, 0.24, B, [0, (B[1] + C[1]) / 2, (B[2] + C[2]) / 2]).beam(steel, 0.14, 0.17, [0, (B[1] + C[1]) / 2 + 0.01, (B[2] + C[2]) / 2 + 0.2], C);
    for (const p of [A, B]) K.tube(dark, 0.12, [-0.19, p[1], p[2]], [0.19, p[1], p[2]]);
    K.tube(dark, 0.075, [0, cy + 0.55, cz - 0.24], [0, cy + 0.98, cz - 0.72]).tube(ram, 0.045, [0, cy + 0.98, cz - 0.72], [0, cy + 1.45, cz - 1.2]).tube(dark, 0.06, [0, B[1] + 0.12, B[2] + 0.95], [0, B[1] + 0.24, B[2] + 0.25]).tube(ram, 0.035, [0, B[1] + 0.24, B[2] + 0.25], [0, B[1] + 0.1, B[2] - 0.42]);
    K.bar(rubber, 0.016, [0.15, cy + 1.3, cz - 0.3], [0.15, B[1] - 0.05, B[2] + 0.2], 6).bar(rubber, 0.016, [0.12, B[1] - 0.05, B[2] - 0.2], [0.09, C[1] + 0.02, C[2] + 1.2], 6);
    K.tube(dark, 0.12, [-0.05, C[1] - 0.06, C[2]], [0.05, C[1] - 0.06, C[2]]).bar(steel, 0.012, [0.03, C[1] - 0.1, C[2]], [0.03, C[1] - 0.95, C[2]], 5).bar(steel, 0.012, [-0.03, C[1] - 0.1, C[2]], [-0.03, C[1] - 0.95, C[2]], 5).box(yel, 0.2, 0.26, 0.13, 0, C[1] - 1.06, C[2]).put(steel, new THREE.TorusGeometry(0.085, 0.026, 8, 14, Math.PI * 1.45), 0, C[1] - 1.29, C[2], 0, 0, Math.PI * 0.8);
    // the wheel lift under the tail, folded out for the next car; stripes, words
    K.beam(dark, 0.22, 0.2, [0, 0.62, Z0 + 0.6], [0, 0.46, Z0 - 0.5]).box(dark, 1.7, 0.12, 0.14, 0, 0.44, Z0 - 0.55); for (const x of [-0.72, 0.72]) { K.box(yel, 0.09, 0.09, 0.62, x, 0.4, Z0 - 0.85).box(yel, 0.4, 0.09, 0.09, x - Math.sign(x) * 0.16, 0.4, Z0 - 1.14); }
    const cv = new THREE.PlaneGeometry(2 * W, 0.2); cv.attributes.uv.array.forEach((q, i, T) => { if (i % 2 === 0) T[i] = q * 2.5; }); K.box(yel, 2 * W, 0.22, 0.05, 0, Y + 0.05, Z0 + 0.02).put(warn, cv, 0, Y + 0.05, Z0 - 0.012, 0, Math.PI, 0);
    const word = decal(textTex([['RECOVERY', 44, 'bold 82', '#15171a'], ['റിക്കവറി സർവീസ്', 112, 'bold 38', '#15171a', "'Noto Sans Malayalam', 'Nirmala UI', sans-serif"]], 512, 144)); for (const sd of [1, -1]) K.side(word, sd, 0.86, 0.24, 1.285, 1.26, 2.42);
    // (chains and slings on a hook board, cones, a spare tyre)
    K.put(rubber, new THREE.TorusGeometry(0.33, 0.12, 8, 18), -0.62, Y + 0.16, 0.1, Math.PI / 2).tube(steel, 0.2, [-0.62, Y + 0.1, 0.1], [-0.62, Y + 0.2, 0.1]); const cone = std({ color: 0xe2561a, roughness: 0.7 }, 0.3); for (let i = 0; i < 3; i++) K.put(cone, new THREE.ConeGeometry(0.13, 0.42, 12), 0.72, Y + 0.26 + i * 0.09, 0.2).box(rubber, 0.32, 0.03, 0.32, 0.72, Y + 0.05 + i * 0.09, 0.2);
    return K.done();
  });
}

// a fireman's helmet (yellow, a brim at the back, a comb over the top) and the officer's red one, for the head bone
let _hel = null;
export function fireHelmet(red = false) {
  _hel ||= (() => { const K = new Kit(), y = std({ color: 0xe0b010, roughness: 0.35 }, 0.7), r = std({ color: 0xb0141a, roughness: 0.35 }, 0.7), out = {}; for (const [k, m] of [['y', y], ['r', r]]) { const q = new Kit(); q.put(m, new THREE.SphereGeometry(0.125, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), 0, 0, 0).put(m, new THREE.CylinderGeometry(0.15, 0.165, 0.014, 20), 0, -0.004, -0.012).box(m, 0.02, 0.03, 0.2, 0, 0.115, 0); out[k] = q.done(); } void K; return out; })();
  const g = new THREE.Group(); for (const [geo, mat] of _hel[red ? 'r' : 'y']) g.add(new THREE.Mesh(geo, mat)); return g;
}

// ---------------------------------------------------------------- the ambulance: a van with its own doors at the back, which open, and the room behind them
const HOLE = { w: 0.74, y0: 0.62, y1: 1.98, z: -2.07 };   // (half as wide as the way in, its sill, its top, where the van's back is)
const doorTex = (sd) => draw(256, 480, (g, w, h) => {
  g.fillStyle = '#f2f2ee'; g.fillRect(0, 0, w, h); g.strokeStyle = '#b9bcbc'; g.lineWidth = 5; g.strokeRect(5, 5, w - 10, h - 10); g.fillStyle = '#1b2226'; g.beginPath(); g.roundRect(44, 46, w - 88, 138, 16); g.fill(); g.fillStyle = 'rgba(160,190,205,.35)'; g.beginPath(); g.moveTo(60, 170); g.lineTo(120, 60); g.lineTo(150, 60); g.lineTo(90, 170); g.fill();
  g.fillStyle = '#c4161c'; g.fillRect(0, 262, w, 44); g.fillStyle = '#f0c818'; g.fillRect(0, 306, w, 12); g.fillStyle = '#c4161c'; const x = w / 2, y = 224, q = 11; g.fillRect(x - q, y - 30, q * 2, 60); g.fillRect(x - 30, y - q, 60, q * 2); g.fillStyle = '#2a2d2e'; g.fillRect(sd > 0 ? 18 : w - 40, 330, 22, 62);
  g.fillStyle = '#c4161c'; g.font = 'bold 74px Arial, sans-serif'; g.textAlign = 'center'; g.fillText('108', w / 2, 432);
});
export function fitAmbulance(v) {
  cutBox(v, (y, z, top, x) => z < HOLE.z + 0.2 && y > HOLE.y0 && y < HOLE.y1 && Math.abs(x) < HOLE.w + 0.06);
  const g = place(v, 'ambulance', () => {
    const K = new Kit(), { w, y0, y1, z } = HOLE, L = 2.5, white = std({ color: 0xeceeed, roughness: 0.5 }, 0.5), inner = std({ color: 0xd9dedc, roughness: 0.7, side: THREE.DoubleSide }, 0.2), floor = std({ color: 0x6b7274, roughness: 0.8 }, 0.1), red = std({ color: 0xc4161c, roughness: 0.4, emissive: 0x2a0304 }), yel = std({ color: 0xf0c818, roughness: 0.4, emissive: 0x2a2204 }), blue = std({ color: 0x1f4f8a, roughness: 0.75 }, 0.2), steel = std({ color: 0xa9aeb1, roughness: 0.3, metalness: 0.85 }), lamp = shared(new THREE.MeshBasicMaterial({ color: 0xf4fbff }));
    // round the way in: posts, a lintel, the sill and a step under it
    K.box(white, 0.1, y1 - y0 + 0.16, 0.07, w + 0.04, (y0 + y1) / 2, z - 0.01).box(white, 0.1, y1 - y0 + 0.16, 0.07, -w - 0.04, (y0 + y1) / 2, z - 0.01).box(white, 2 * w + 0.18, 0.1, 0.07, 0, y1 + 0.04, z - 0.01).box(steel, 2 * w + 0.1, 0.05, 0.14, 0, y0 - 0.02, z - 0.02).box(floor, 1.3, 0.05, 0.24, 0, 0.42, z - 0.1);
    // the room: floor with the stretcher's rails, walls, ceiling with its lamps, a bench, lockers, an oxygen bottle
    K.box(floor, 1.66, 0.04, L, 0, y0, z + L / 2).box(inner, 0.03, y1 - y0, L, 0.83, (y0 + y1) / 2, z + L / 2).box(inner, 0.03, y1 - y0, L, -0.83, (y0 + y1) / 2, z + L / 2).box(inner, 1.66, 0.03, L, 0, y1, z + L / 2).box(inner, 1.66, y1 - y0, 0.03, 0, (y0 + y1) / 2, z + L);
    for (const x of [-0.45, 0.05]) K.box(steel, 0.05, 0.03, 2.1, x, y0 + 0.04, z + 1.1); K.box(blue, 0.44, 0.4, 1.7, 0.58, y0 + 0.22, z + 1.25).box(blue, 0.08, 0.4, 1.7, 0.78, y0 + 0.66, z + 1.25).box(white, 0.3, 0.34, 1.9, -0.66, y1 - 0.2, z + 1.2).box(steel, 0.02, 0.05, 1.2, -0.5, y1 - 0.3, z + 1.2).box(lamp, 0.16, 0.02, 1.3, 0.1, y1 - 0.03, z + 1.1).tube(red, 0.07, [-0.72, y0 + 0.1, z + 2.2], [-0.72, y0 + 0.75, z + 2.2]);
    // the band along its sides, the words
    for (const sd of [1, -1]) { K.side(red, sd, 3.55, 0.15, 1.0, 0.83, -0.3).side(yel, sd, 3.55, 0.05, 1.001, 0.725, -0.3); const word = decal(textTex([['108', 62, 'bold 120', '#c4161c'], ['ആംബുലൻസ്', 158, 'bold 54', '#c4161c', "'Noto Sans Malayalam', 'Nirmala UI', sans-serif"]], 512, 200)); K.side(word, sd, 1.15, 0.45, 0.985, 1.56, -1.15); }
    return K.done();
  });
  // (its number plate was on the doors: down on the bumper)
  { const P = v.renderer.plates; if (P) { const q = P.geometry.clone(), A = q.attributes.position; let y = 0, n = 0; for (let i = 0; i < A.count; i++) if (A.getZ(i) < 0) { y += A.getY(i); n++; } if (n) for (let i = 0; i < A.count; i++) if (A.getZ(i) < 0) { A.setY(i, A.getY(i) - y / n + 0.47); A.setZ(i, -2.262); } P.geometry = q; } }
  // the two doors, each on its hinge; open(k): 0 shut, 1 wide open
  const D = [1, -1].map((sd) => { const h = new THREE.Group(), q = ready[`ambdoor${sd}`] ||= shared(std({ map: doorTex(sd), roughness: 0.5 }, 0.5)), b = ready.ambback ||= shared(std({ color: 0xd9dedc, roughness: 0.7 }, 0.3)), geo = ready.ambgeo ||= shared(new THREE.BoxGeometry(HOLE.w - 0.005, HOLE.y1 - HOLE.y0, 0.045)); const m = new THREE.Mesh(geo, [b, b, b, b, b, q]); m.position.set(-sd * HOLE.w / 2, 0, 0); h.position.set(sd * HOLE.w, (HOLE.y0 + HOLE.y1) / 2, HOLE.z - 0.045); h.add(m); g.add(h); return [h, sd]; });
  v.doors = { k: 0, open(k) { if (k === this.k) return; this.k = k; const e = k * k * (3 - 2 * k) * 1.95; for (const [h, sd] of D) h.rotation.y = -sd * e; } }; return g;
}
export const AMB_BACK = HOLE;

// the stretcher: its frame on folding legs with wheels, the mattress; over whoever lies on it a blanket and two belts. Its middle at the group's place, its head along +z; lie(k): how high (0 low, 1 up)
export function makeStretcher() {
  const P = ready.stretcher ||= (() => {
    const steel = std({ color: 0xb4babd, roughness: 0.3, metalness: 0.85 }), pad = std({ color: 0x1f5f9a, roughness: 0.7 }, 0.3), rub = std({ color: 0x131415, roughness: 0.9 }, 0.2), cloth = std({ color: 0xd8dfe4, roughness: 0.95 }, 0.2), belt = std({ color: 0x1a1c1e, roughness: 0.8 }, 0.2), W = 0.27, H = 0.95;
    const T = new Kit(); for (const x of [-W, W]) T.bar(steel, 0.017, [x, 0, -H], [x, 0, H]).bar(steel, 0.013, [x, 0.17, -0.35], [x, 0.17, 0.4]).bar(steel, 0.01, [x, 0, -0.35], [x, 0.17, -0.35]).bar(steel, 0.01, [x, 0, 0.4], [x, 0.17, 0.4]); for (const z of [-H, H, 0]) T.bar(steel, 0.017, [-W, 0, z], [W, 0, z]); for (const sg of [1, -1]) for (const x of [-0.16, 0.16]) T.bar(steel, 0.014, [x, 0, sg * H], [x, 0.03, sg * (H + 0.16)]).bar(rub, 0.02, [x, 0.03, sg * (H + 0.07)], [x, 0.033, sg * (H + 0.17)]);
    T.box(pad, 0.5, 0.07, 1.84, 0, 0.045, 0).box(pad, 0.46, 0.05, 0.34, 0, 0.1, 0.74);
    const G = new Kit(); for (const x of [-0.23, 0.23]) G.bar(steel, 0.015, [x, 1, -0.72], [x, 0.09, 0.62]).bar(steel, 0.015, [x, 1, 0.72], [x, 0.09, -0.62]); G.bar(steel, 0.012, [-0.23, 0.09, 0.62], [0.23, 0.09, 0.62]).bar(steel, 0.012, [-0.23, 0.09, -0.62], [0.23, 0.09, -0.62]);
    const R = new Kit(); for (const x of [-0.23, 0.23]) for (const z of [-0.62, 0.62]) R.put(rub, new THREE.CylinderGeometry(0.075, 0.075, 0.035, 14), x, 0.075, z, 0, 0, Math.PI / 2);
    // (the blanket lies over the chest and the legs, higher over the feet, down at the sides)
    const B = new THREE.PlaneGeometry(0.66, 1.3, 14, 22), q = B.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), t = (y + 0.65) / 1.3, e = Math.abs(x) / 0.33, top = 0.27 + 0.05 * Math.sin(t * Math.PI) + (t < 0.14 ? 0.09 * Math.sin(t / 0.14 * Math.PI) : 0); q.setXYZ(i, x * (1 - 0.12 * e * e), top - 0.24 * Math.pow(Math.max(0, e - 0.35) / 0.65, 2) + 0.008 * Math.sin(x * 40 + y * 9), y - 0.3); } B.computeVertexNormals(); cloth.side = THREE.DoubleSide;
    const S = new Kit(); S.put(cloth, B); for (const z of [0.12, -0.5]) S.box(belt, 0.5, 0.012, 0.05, 0, 0.335, z).box(belt, 0.012, 0.2, 0.05, 0.27, 0.23, z, 0, 0, 0.25).box(belt, 0.012, 0.2, 0.05, -0.27, 0.23, z, 0, 0, -0.25).box(steel, 0.05, 0.016, 0.04, 0.03, 0.342, z);
    return { top: T.done(), legs: G.done(), wheels: R.done(), cover: S.done() };
  })();
  const g = new THREE.Group(), part = (L) => { const q = new THREE.Group(); for (const [geo, mat] of L) q.add(new THREE.Mesh(geo, mat)); g.add(q); return q; }, top = part(P.top), legs = part(P.legs), wheels = part(P.wheels), cover = part(P.cover); cover.visible = false; g.name = 'stretcher';
  return { group: g, cover, top: 0.3, lie(k) { const h = 0.3 + 0.5 * k; this.top = h; top.position.y = cover.position.y = h; legs.scale.y = h; legs.scale.z = 1.15 - 0.15 * k; wheels.scale.z = legs.scale.z; } };
}
