// Truck bodies made from real 3D models (tools/cars.py converts them): public/assets/trucks/<id>.glb holds the body in
// the design frame (the wheels off: the game fits its own on the physics), each mesh's material named "<role>:..."
// (paint, glass, screen, head_l, head_r, tail, reverse, amber, rim, or anything else for parts kept as modelled), and
// <id>.json what the converter measured (wheels, lamps, the body's extent) with the config's layout for the game.
// The head lamps (head:..., each side's meshes named head_l or head_r) keep the model's own glass, reflectors and
// bulbs: TruckModel lights them.
//
// TruckModel builds synchronously, so a body is loaded before its truck is built (loadTruckAsset); until then (another
// player's truck arriving) the built-in body stands in.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { findBulbs } from './Lamps.js';
import { openBays } from './Bays.js';
import { roundedSlowly, splits, swell } from './Round.js';
import { TRUCKS } from '../physics/trucks.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** The trucks with a model body: all of them (TruckBodies.js's built-in bodies stand in while a model loads). */
export const MODEL_BODIES = new Set(['thar', 'roxx', 'wrangler', 'shepherd', 'bronco', 'hummer', 'hummerev', 'cybertruck', 'mule', 'ranger', 'bruiser', 'hauler', 'trekker', 'gecko', 'drover', 'cruiser', 'prado', 'rhino', 'gclass',
  'm4csl', 'amggt', 'c8', 'huracan', 'r8', 'm3e30', 'nsx', 'p930', 'r34', 'r35', 'rx7', 'senna', 'sti', 'supra']);
/** Roles the game draws in its own materials: merged into one geometry each (position and normal only). */
const OWN = new Set(['paint', 'glass', 'screen', 'head_l', 'head_r', 'tail', 'reverse', 'amber']);

const loading = new Map();             // id -> Promise<asset | null>
const loaded = new Map();              // id -> asset
const progress = new Map();            // id -> the share of its model come down, while it loads

// Let go of again: a car's model is some 40 MB of pictures here and 50 on the graphics card, and every one looked at in the dealer
// stayed for good, 1.7 GB of them for the lot. Those of trucks standing somewhere stay (TruckModel holds them), and the few looked
// at last.
const held = new Map();                // id -> how many trucks are built on it
const asked = new Map();               // id -> when it was last asked for (ms)
const SPARE = (globalThis.navigator?.deviceMemory || 8) < 8 ? 2 : 4, FRESH = 8000, gone = [];
let sweepT = null;
export const holdAsset = (id) => { if (loaded.has(id)) held.set(id, (held.get(id) || 0) + 1); };
export const dropAsset = (id) => { const n = held.get(id); if (!n) return; if (n > 1) held.set(id, n - 1); else { held.delete(id); asked.set(id, Date.now()); sweep(); } };
/** fn(asset): called when a model is let go of, with what was made from it to let go of too. */
export const onAssetGone = (fn) => gone.push(fn);
/** The models kept: { loaded, held } ids. */
export const assetsKept = () => ({ loaded: [...loaded.keys()], held: [...held.keys()] });

/** The models no truck is built on, but the last few asked for and any asked for just now (its truck is about to be), let go of. */
export function sweep(now = Date.now()) {
  const idle = [...loaded.keys()].filter((id) => !held.has(id)).sort((a, b) => (asked.get(b) || 0) - (asked.get(a) || 0)).slice(SPARE);
  let wait = false;
  for (const id of idle) {
    if (now - (asked.get(id) || 0) < FRESH) { wait = true; continue; }
    const A = loaded.get(id); loaded.delete(id); loading.delete(id); asked.delete(id);
    for (const fn of gone) fn(A);
    const pictures = new Set();
    for (const p of [...A.parts, ...A.rim]) { p.geometry.dispose(); if (p.material) { for (const k in p.material) if (p.material[k]?.isTexture) pictures.add(p.material[k]); p.material.dispose(); } }
    for (const t of pictures) { t.dispose(); t.image?.close?.(); }
  }
  if (wait && !sweepT) { sweepT = setTimeout(() => { sweepT = null; sweep(); }, FRESH + 500); sweepT.unref?.(); }
}

/** A loaded body, or null (not loaded yet, or the truck has none). */
export const truckAsset = (id) => loaded.get(id) || null;

/** How far a truck's model has come down while it loads, 0..1 (null: not loading, or not yet known). */
export const truckAssetProgress = (id) => progress.get(id) ?? null;

/** Load a truck's model body (resolves null for a truck without one, or when it can't be had). */
export function loadTruckAsset(id, base = '/assets/trucks/') {
  if (!MODEL_BODIES.has(id)) return Promise.resolve(null);
  asked.set(id, Date.now());
  if (loaded.has(id)) return Promise.resolve(loaded.get(id));
  if (!loading.has(id)) {
    // the layout first (it names the model by its content, so a cached old one is never used)
    loading.set(id, fetch(base + id + '.json').then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
      // (its progress counted against the size it unpacks to, which the server sends as X-File-Size)
      .then((layout) => new GLTFLoader().loadAsync(base + (layout.glb || id + '.glb'), (e) => { if (e.total) progress.set(id, Math.min(1, e.loaded / e.total)); }).then((gltf) => [gltf, layout]))
      .then(async ([gltf, layout]) => {
      await roundOff(gltf);
      const asset = build(id, gltf, layout);
      loaded.set(id, asset); sweep();
      return asset;
    }).catch((e) => { console.warn(`truck body ${id}:`, e); loading.delete(id); return null; })
      .finally(() => progress.delete(id)));
  }
  return loading.get(id);
}

/** A model of few triangles made rounder (render/Round.js), a bit at a time, the page going on meanwhile. */
async function roundOff(gltf) {
  const meshes = []; let n = 0; gltf.scene.traverse((o) => { if (o.isMesh) { meshes.push(o); n += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; } });
  const k = splits(n); if (!k) return; gltf.scene.updateMatrixWorld(true); let G = meshes.map((o) => floats(o.geometry));
  for (let i = 0; i < k; i++) G = await roundedSlowly(meshes.map((o, m) => ({ g: G[m], M: o.matrixWorld, most: swell(o.material.name) })), () => new Promise((r) => setTimeout(r)));
  meshes.forEach((o, m) => { o.geometry = G[m]; });
}

/** A geometry with every attribute as plain floats (a quantized model's 16- and 8-bit ones, read as they're meant). */
function floats(geometry) {
  const g = geometry.clone();
  for (const [name, a] of Object.entries(g.attributes)) {
    if (a.array instanceof Float32Array && !a.isInterleavedBufferAttribute) continue;
    const n = a.count, k = a.itemSize, out = new Float32Array(n * k);
    for (let i = 0; i < n; i++) for (let c = 0; c < k; c++) out[i * k + c] = a.getComponent(i, c);
    g.setAttribute(name, new THREE.BufferAttribute(out, k));
  }
  return g;
}

/**
 * Where a model's own steering wheel is (layout.steering with `cut`: its centre, the column's tilt and yaw, the rim's
 * radius and thickness, and how far the cut reaches in front of the rim and back down the column to the boss): a test
 * for a point inside its dish, and the move into the wheel's own frame (x across, y up the rim, z down the column),
 * drawn round (a model squeezed across the body by the converter, sx, is unsqueezed about the wheel).
 */
function wheelDish(S) {
  const sx = S.sx || 1, toWheel = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(S.tilt, S.yaw || 0, 0, 'YXZ')).transpose();
  const { front = 0.05, back = 0.045, hub = 0.12, pad = 0.02 } = S.cut === true ? {} : S.cut;
  const reach = S.r + (S.tube || 0.018) + pad;
  return {
    local: (x, y, z, out) => out.set((x - S.x) * sx, y - S.y, z - S.z).applyMatrix4(toWheel),
    normal: (x, y, z, out) => out.set(x / sx, y, z).applyMatrix4(toWheel).normalize(),
    inside: (p) => {
      const rho = Math.hypot(p.x, p.y);
      return rho < reach && p.z > -front && p.z < back + (hub - back) * Math.min(1, Math.max(0, 1 - rho / S.r));
    },
  };
}

/** A geometry split by the wheel's dish: [what stays, the wheel's triangles in its own frame (or null)]. */
function cutWheel(g, dish) {
  const pos = g.attributes.position, n = pos.count, idx = g.index, p = new THREE.Vector3();
  const inV = new Uint8Array(n);
  for (let i = 0; i < n; i++) inV[i] = dish.inside(dish.local(pos.getX(i), pos.getY(i), pos.getZ(i), p)) ? 1 : 0;
  const keep = [], cut = [], count = idx ? idx.count : n;
  for (let t = 0; t < count; t += 3) {
    const a = idx ? idx.getX(t) : t, b = idx ? idx.getX(t + 1) : t + 1, c = idx ? idx.getX(t + 2) : t + 2;
    (inV[a] && inV[b] && inV[c] ? cut : keep).push(a, b, c);
  }
  if (!cut.length) return [g, null];
  const Index = n > 65535 ? Uint32Array : Uint16Array;
  g.setIndex(new THREE.BufferAttribute(new Index(keep), 1));
  // the wheel: its own vertices (only those it uses), moved into its frame
  const map = new Int32Array(n).fill(-1), used = [];
  const tris = new Index(cut.length);
  cut.forEach((v, k) => { if (map[v] < 0) { map[v] = used.length; used.push(v); } tris[k] = map[v]; });
  const w = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) {
    const out = new Float32Array(used.length * a.itemSize);
    used.forEach((v, k) => {
      if (name === 'position') dish.local(a.getX(v), a.getY(v), a.getZ(v), p).toArray(out, k * 3);
      else if (name === 'normal') dish.normal(a.getX(v), a.getY(v), a.getZ(v), p).toArray(out, k * 3);
      else for (let c = 0; c < a.itemSize; c++) out[k * a.itemSize + c] = a.getComponent(v, c);
    });
    w.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize));
  }
  w.setIndex(new THREE.BufferAttribute(tris, 1));
  return [g, w];
}

/** The inside of a cabin (I: layout.interior), as cutRegions' boxes: its floor to its sills, and over them the seats' room. */
function hollow(I) {
  const x = Math.min(I.belt[1] + 0.02, I.doorX - 0.05) - 0.03, back = I.rear != null ? I.rear - 0.4 : I.sideZ[0] - 0.05, h = I.hollow === true ? {} : I.hollow;
  // (ahead of the windscreen's pillars the body draws in to the bonnet: a narrower room there, only as high as the dash's foot)
  const y0 = I.floorY - (h.down ?? 0.02), z1 = Math.min(I.cowl[1] - 0.06, I.sideZ[1] - 0.06), n = x - (h.in ?? 0.2);
  return [{ box: [-x, y0, h.back ?? back, x, I.belt[0] - 0.05, z1] }, { box: [-n, y0, z1 - 0.01, n, I.cowl[0] - (h.top ?? 0.4), I.cowl[1] + (h.ahead ?? 0.2)] }, { box: [-x + 0.1, I.belt[0] - 0.06, h.back ?? back, x - 0.1, I.top[0] - 0.22, I.sideZ[1] - 0.1] }];
}

const ROOF = 0.05;                     // the roof's height is known every so many metres
/** How high the car's outside stands over each spot of its cabin (glass and all; geos in the design frame), above y0: height(x, z). */
function outside(geos, y0) {
  const nx = 40, nz = 100, x0 = -1, z0 = -3, H = new Float32Array(nx * nz).fill(-1);
  for (const g of geos) {
    const P = g.attributes.position.array, idx = g.index, n = idx ? idx.count : P.length / 3;
    for (let t = 0; t < n; t += 3) {
      const a = 3 * (idx ? idx.getX(t) : t), b = 3 * (idx ? idx.getX(t + 1) : t + 1), c = 3 * (idx ? idx.getX(t + 2) : t + 2);
      if (P[a + 1] < y0 && P[b + 1] < y0 && P[c + 1] < y0) continue;
      const ax = P[a], az = P[a + 2], bx = P[b] - ax, bz = P[b + 2] - az, cx = P[c] - ax, cz = P[c + 2] - az, d = bx * cz - cx * bz;
      if (Math.abs(d) < 1e-9) continue;
      const i0 = Math.max(0, Math.ceil((Math.min(ax, ax + bx, ax + cx) - x0) / ROOF)), i1 = Math.min(nx - 1, Math.floor((Math.max(ax, ax + bx, ax + cx) - x0) / ROOF));
      const k0 = Math.max(0, Math.ceil((Math.min(az, az + bz, az + cz) - z0) / ROOF)), k1 = Math.min(nz - 1, Math.floor((Math.max(az, az + bz, az + cz) - z0) / ROOF));
      for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) {
        const px = x0 + i * ROOF - ax, pz = z0 + k * ROOF - az, u = (px * cz - cx * pz) / d, v = (bx * pz - px * bz) / d;
        if (u < 0 || v < 0 || u + v > 1) continue;
        const y = P[a + 1] + u * (P[b + 1] - P[a + 1]) + v * (P[c + 1] - P[a + 1]);
        if (y > H[k * nx + i]) H[k * nx + i] = y;
      }
    }
  }
  // (is a triangle the outside itself: its plane, over the nearest spot measured, no lower than what is highest there)
  return (x, y, z, n) => {
    if (Math.abs(n.y) < 0.4 * n.length()) return false;
    const i = Math.round((x - x0) / ROOF), k = Math.round((z - z0) / ROOF);
    if (i < 0 || k < 0 || i >= nx || k >= nz) return false;
    return y - (n.x * (x0 + i * ROOF - x) + n.z * (z0 + k * ROOF - z)) / n.y > H[k * nx + i] - 0.012;
  };
}

/**
 * A geometry with the triangles whose middles lie in any of the regions taken out: each { box: [x0, y0, z0, x1, y1, z1],
 * plane, plane2: [nx, ny, nz, d, q] (optional: only where n.p + q x^2 < d as well: behind a sloping windscreen that
 * curves back at its sides, in front of the rear window) } (null: nothing left). skin: a test for the car's outside
 * (outside), which stays: a low roof curves down into the cabin's box.
 */
function cutRegions(g, regions, skin = null) {
  const pos = g.attributes.position, idx = g.index, n = idx ? idx.count : pos.count, keep = [];
  for (let t = 0; t < n; t += 3) {
    const a = idx ? idx.getX(t) : t, b = idx ? idx.getX(t + 1) : t + 1, c = idx ? idx.getX(t + 2) : t + 2;
    const x = (pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3, y = (pos.getY(a) + pos.getY(b) + pos.getY(c)) / 3, z = (pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3;
    const under = (L) => !L || L[0] * x + L[1] * y + L[2] * z + (L[4] || 0) * x * x < L[3];
    let out = !regions.some(({ box: B, plane, plane2 }) => x > B[0] && x < B[3] && y > B[1] && y < B[4] && z > B[2] && z < B[5] && under(plane) && under(plane2));
    if (!out && skin) {
      E1.set(pos.getX(b) - pos.getX(a), pos.getY(b) - pos.getY(a), pos.getZ(b) - pos.getZ(a)); E2.set(pos.getX(c) - pos.getX(a), pos.getY(c) - pos.getY(a), pos.getZ(c) - pos.getZ(a));
      out = skin(x, y, z, E1.cross(E2));
    }
    if (out) keep.push(a, b, c);
  }
  if (!keep.length) return null;
  if (keep.length === n) return g;
  g.setIndex(new THREE.BufferAttribute(new (pos.count > 65535 ? Uint32Array : Uint16Array)(keep), 1));
  return g;
}
const E1 = new THREE.Vector3(), E2 = new THREE.Vector3();
/**
 * A trim with pieces missing out of it, backed: sheets of the same stuff a few millimetres behind it, on both sides of the car, so that what shows in
 * the gaps is more of the same and not the skin of the door, or the sky. sheets: [rows of points [x, y, z] (the left side's), ...].
 */
function backed(g, sheets) {
  const P = [], I = [], n0 = g.attributes.position.count;
  for (const rows of sheets) for (const s of [1, -1]) {
    const b = n0 + P.length / 3, w = rows[0].length; for (const row of rows) for (const [x, y, z] of row) P.push(x * s, y, z);
    // (wound to face the middle of the car)
    const [a, q, c] = [rows[0][0], rows[0][1], rows[1][0]], n = E1.set(q[0] - a[0], q[1] - a[1], q[2] - a[2]).cross(E2.set(c[0] - a[0], c[1] - a[1], c[2] - a[2])), turn = (n.x < 0) === (s > 0);
    for (let k = 0; k + 1 < rows.length; k++) for (let i = 0; i + 1 < w; i++) { const e = b + k * w + i; if (turn) I.push(e, e + 1, e + w, e + 1, e + w + 1, e + w); else I.push(e, e + w, e + 1, e + 1, e + w, e + w + 1); }
  }
  const more = new THREE.BufferGeometry(); more.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); more.setIndex(I.map((i) => i - n0)); more.computeVertexNormals();
  const out = new THREE.BufferGeometry(), m = P.length / 3;
  for (const [name, a] of Object.entries(g.attributes)) { const k = a.itemSize, d = new Float32Array((n0 + m) * k); for (let i = 0; i < n0; i++) for (let c = 0; c < k; c++) d[i * k + c] = a.getComponent(i, c); const from = more.attributes[name]; if (from) d.set(from.array, n0 * k); out.setAttribute(name, new THREE.BufferAttribute(d, k)); }
  const was = g.index ? g.index.array : Uint32Array.from({ length: n0 }, (_, i) => i), all = new Uint32Array(was.length + I.length); all.set(was); all.set(I, was.length); out.setIndex(new THREE.BufferAttribute(all, 1)); return out;
}

/**
 * A model's body skins that face into its cabin (the inside of the doors, the pillars, the roof: modelled as a second
 * skin, they showed paint in the cockpit) taken out of a geometry: triangles inside the cabin turned toward its middle
 * line, or down from under the roof. C: { x, y0, y1, belt, z0, z1 } (the doors' outside, floor to roof, along the cabin).
 */
function cutInnerSkin(g, C) {
  const pos = g.attributes.position, idx = g.index, n = idx ? idx.count : pos.count, keep = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  for (let t = 0; t < n; t += 3) {
    const i = idx ? idx.getX(t) : t, j = idx ? idx.getX(t + 1) : t + 1, k = idx ? idx.getX(t + 2) : t + 2;
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, j); c.fromBufferAttribute(pos, k);
    const mx = (a.x + b.x + c.x) / 3, my = (a.y + b.y + c.y) / 3, mz = (a.z + b.z + c.z) / 3;
    let inner = false;
    if (Math.abs(mx) < C.x && my > C.y0 && my < C.y1 && mz > C.z0 && mz < C.z1) {
      const nn = e1.subVectors(b, a).cross(e2.subVectors(c, a)).normalize();
      inner = -Math.sign(mx) * nn.x > 0.55 || (my > C.belt && nn.y < -0.55);
    }
    if (!inner) keep.push(i, j, k);
  }
  if (keep.length === n) return g;
  if (!keep.length) return null;
  g.setIndex(new THREE.BufferAttribute(new (pos.count > 65535 ? Uint32Array : Uint16Array)(keep), 1));
  return g;
}

/** How high the body's paint is over (x, z), its bonnet, wings and scuttle: (x, z) -> m, Infinity where there is none. geos: its geometries; I: the cabin's layout. Either side's as one, the lower. */
export function lidOf(geos, I) {
  const S = 0.03, z0 = I.belt && I.cowl ? I.cowl[1] - 0.6 : 0, NX = 40, NZ = 50, H = [new Float32Array(NX * NZ).fill(-9), new Float32Array(NX * NZ).fill(-9)];
  for (const g of geos) {
    const P = g.attributes.position.array, X = g.index?.array, n = X ? X.length : g.attributes.position.count;
    for (let t = 0; t < n; t += 3) {
      const a = (X ? X[t] : t) * 3, b = (X ? X[t + 1] : t + 1) * 3, c = (X ? X[t + 2] : t + 2) * 3, za = (P[a + 2] - z0) / S, zb = (P[b + 2] - z0) / S, zc = (P[c + 2] - z0) / S; if (Math.max(za, zb, zc) < 0 || Math.min(za, zb, zc) > NZ - 1) continue;
      const side = P[a] + P[b] + P[c] < 0 ? 1 : 0, m = side ? -1 / S : 1 / S, xa = P[a] * m, xb = P[b] * m, xc = P[c] * m, D = (xb - xa) * (zc - za) - (xc - xa) * (zb - za); if (Math.abs(D) < 1e-7) continue;
      for (let k = Math.max(0, Math.ceil(Math.min(za, zb, zc))); k <= Math.min(NZ - 1, Math.max(za, zb, zc)); k++) for (let i = Math.max(0, Math.ceil(Math.min(xa, xb, xc))); i <= Math.min(NX - 1, Math.max(xa, xb, xc)); i++) {
        const u = ((i - xa) * (zc - za) - (xc - xa) * (k - za)) / D, v = ((xb - xa) * (k - za) - (i - xa) * (zb - za)) / D; if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue; const y = P[a + 1] + (P[b + 1] - P[a + 1]) * u + (P[c + 1] - P[a + 1]) * v, q = k * NX + i; if (y > H[side][q]) H[side][q] = y;
      }
    }
  }
  return (x, z) => { const i = Math.round(Math.abs(x) / S), k = Math.round((z - z0) / S); let y = Infinity; for (let dk = -1; dk <= 1; dk++) for (let di = -1; di <= 1; di++) { const p = i + di, q = k + dk; if (p < 0 || q < 0 || p >= NX || q >= NZ) continue; for (const h of H) if (h[q * NX + p] > -9) y = Math.min(y, h[q * NX + p]); } return y; };
}

/**
 * How far out the doors' skins are, below the windows along the cabin (I: layout.interior): the body paint facing out
 * there, the innermost tenth of it by area (an arch's flare or a handle stands out further than the door itself).
 */
function doorSkin(geos, I) {
  const y0 = I.floorY + 0.15, y1 = I.belt[0] - 0.05, z0 = I.sideZ[0] + 0.05, z1 = I.sideZ[1] - 0.05, xMin = I.belt[1] - 0.1;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  const found = [];
  for (const g of geos) {
    const pos = g.attributes.position, idx = g.index, n = idx ? idx.count : pos.count;
    for (let t = 0; t < n; t += 3) {
      a.fromBufferAttribute(pos, idx ? idx.getX(t) : t); b.fromBufferAttribute(pos, idx ? idx.getX(t + 1) : t + 1); c.fromBufferAttribute(pos, idx ? idx.getX(t + 2) : t + 2);
      const mx = Math.abs(a.x + b.x + c.x) / 3, my = (a.y + b.y + c.y) / 3, mz = (a.z + b.z + c.z) / 3;
      if (my < y0 || my > y1 || mz < z0 || mz > z1 || mx < xMin) continue;
      const nn = e1.subVectors(b, a).cross(e2.subVectors(c, a)), area = nn.length() / 2;
      if (area > 0 && Math.sign(a.x + b.x + c.x) * nn.x / (2 * area) > 0.7) found.push([mx, area]);
    }
  }
  if (!found.length) return null;
  found.sort((p, q) => p[0] - q[0]);
  const total = found.reduce((s, f) => s + f[1], 0);
  let s = 0;
  for (const [x, area] of found) if ((s += area) >= total * 0.1) return x;
  return null;
}

/** Is a head lamp a plain white disc: its glass drawn solid, its picture not kept, nothing clear over it. */
function plainDisc(p, lamps) {
  const c = p.material.color;
  return !p.material.map && Math.min(c.r, c.g, c.b) > 0.7 && !lamps.some((q) => q.side === p.side && q.material.transparent);
}

/**
 * A car's glass in two: [its windscreen's, the rest] (either null). tools/cars.py told a windscreen by how upright it stands, and a low car's lies back
 * further than that: most of theirs, and all of a Cybertruck's, went with the side windows, and no mud, rain or wipers showed on it. Here by where it is
 * and how it faces: up in front of the roof, forward and up, across the car.
 */
export function windscreenOf(g, layout) {
  const pos = g.attributes.position, idx = g.index, count = idx ? idx.count : pos.count, top = layout.roofY, front = layout.roofZ?.[1]; if (top === undefined || front === undefined) return [null, g];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), own = [], rest = [];
  for (let t = 0; t < count; t += 3) {
    const v = [0, 1, 2].map((k) => (idx ? idx.getX(t + k) : t + k)); a.fromBufferAttribute(pos, v[0]); b.fromBufferAttribute(pos, v[1]); c.fromBufferAttribute(pos, v[2]);
    n.crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize(); if (n.y < 0) n.negate(); const y = (a.y + b.y + c.y) / 3, z = (a.z + b.z + c.z) / 3;
    (n.y > 0.2 && n.z > 0.24 && Math.abs(n.x) < 0.8 && y > top - 0.62 && z > front - 0.15 && z < front + 1.4 ? own : rest).push(...v);
  }
  const part = (list) => {
    if (!list.length) return null; const map = new Map(), out = new THREE.BufferGeometry(), index = list.map((v) => { if (!map.has(v)) map.set(v, map.size); return map.get(v); });
    for (const [name, at] of Object.entries(g.attributes)) { const d = new Float32Array(map.size * at.itemSize); for (const [v, k] of map) for (let q = 0; q < at.itemSize; q++) d[k * at.itemSize + q] = at.getComponent(v, q); out.setAttribute(name, new THREE.BufferAttribute(d, at.itemSize)); }
    out.setIndex(index); return out;
  };
  return own.length ? [part(own), part(rest)] : [null, g];
}

function build(id, gltf, layout) {
  const own = new Map(), parts = [], rim = [], filled = new Set();
  const dish = layout.steering?.cut ? wheelDish(layout.steering) : null;
  // a model whose cockpit is unfinished: it comes out, and the game builds one (render/Cockpit.js), its wheel too
  const cockpit = layout.interior?.replace ? layout.interior : null;
  gltf.scene.updateMatrixWorld(true);
  const shapes = new Map();              // each mesh's geometry in the design frame
  gltf.scene.traverse((o) => { if (o.isMesh) shapes.set(o, floats(o.geometry).applyMatrix4(o.matrixWorld)); });
  const skin = cockpit?.cut ? outside([...shapes].filter(([o]) => !/^rim/.test(o.material.name || '')).map(([, g]) => g), cockpit.belt[0]) : null;
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const role = (o.material.name || '').split(':')[0];
    // (a head lamp's side is in its mesh's name, head_l or head_r: tools/cars.py names the material by the role alone)
    const side = role === 'head' ? (/^head_r/.test(o.name) ? 1 : 0) : undefined;
    let g = shapes.get(o);
    // (a lamp's own glass is glass: the reflector and the bulbs show through it)
    if (role === 'head' && o.material.opacity < 0.95) { o.material.transparent = true; o.material.depthWrite = false; }
    if (role === 'rim') { rim.push({ geometry: g, material: o.material }); return; }
    // (the steering wheel, out of whatever it is drawn in, to turn with the steering: TruckModel holds it)
    if (dish) {
      const [rest, wheel] = cutWheel(g, dish);
      g = rest;
      if (wheel && !cockpit) parts.push({ role, side, geometry: wheel, material: OWN.has(role) ? null : o.material, steer: true, doubleSided: o.material.side === THREE.DoubleSide });
    }
    if (cockpit?.cut && !OWN.has(role) && role !== 'head') { g = cutRegions(g, cockpit.cut, skin); if (!g) return; }
    // (hollow: a model whose cabin is empty but for its own shell, a bulkhead, a floor, a tunnel: all that stands inside
    // the cabin the game builds, from behind its seats to the bulkhead, under the windows; and over the dash nothing)
    if (cockpit?.hollow && role !== 'head' && role !== 'glass') { g = cutRegions(g, hollow(cockpit)); if (!g) return; }
    if (cockpit && role === 'paint') {
      // (behind a two-seater's seats as far as its rear pillars: the skins round the window behind the driver)
      const I = cockpit, back = I.rear != null ? I.rear - 0.45 : I.sideZ[0] - 0.3;
      g = cutInnerSkin(g, { x: I.doorX + 0.01, y0: I.floorY - 0.05, y1: (layout.roofY || 2) + 0.02, belt: I.belt[0], z0: back, z1: I.cowl[1] });
      if (!g) return;
      // (a model whose dash and seats are blocks of body paint: those too, whichever way they face)
      if (I.cutPaint) { g = cutRegions(g, I.cutPaint); if (!g) return; }
    }
    // (what is left of a torn piece of trim, loose bits of it over the whole skin behind: taken off)
    const loose = layout.interior?.loose?.[o.material.name] || layout.interior?.loose?.[(o.material.name || '').split(':')[1]];
    if (loose) { g = cutRegions(g, loose); if (!g) return; }
    // (and one with gaps in it backed, once)
    const fill = layout.interior?.fill?.[(o.material.name || '').split(':')[1]];
    if (fill && role.startsWith('trim') && !filled.has(fill)) { filled.add(fill); g = backed(g, fill); }
    // (a tail lamp with a picture of its own lens: drawn with it, lit through it)
    if (role === 'tail' && o.material.map) { parts.push({ role, geometry: g, material: o.material, picture: true, doubleSided: o.material.side === THREE.DoubleSide }); return; }
    if (OWN.has(role)) {
      const take = (g, role) => {
        const plain = new THREE.BufferGeometry();
        plain.setAttribute('position', g.attributes.position);
        plain.setAttribute('normal', g.attributes.normal);
        plain.setIndex(g.index);
        // (what the model's maker drew double-sided, a panel seen from inside as well as out, stays so in the game's
        // own materials: kept apart from the rest of its role)
        // (and lamps' see-through glass from their solid lenses: what the model has behind it shows, in the game's glass)
        const clear = (role === 'tail' || role === 'reverse') && o.material.opacity < 0.95 ? '~' : '';
        const key = o.material.side === THREE.DoubleSide ? role + clear + '|both' : role + clear;
        if (!own.has(key)) own.set(key, []);
        own.get(key).push(plain);
      };
      if (role === 'glass') { const [front, rest] = windscreenOf(g, layout); if (front) take(front, 'screen'); if (rest) take(rest, 'glass'); } else take(g, role);
      return;
    }
    // (a piece of its own trim left round the cabin the game builds, that came white or like a mirror: as its plastic is. Or a door's trim with gaps in it: as the
    // lining of the skin behind them is, TruckModel's paint, and they don't show)
    let material = o.material;
    const tint = layout.interior?.tint?.[(material.name || '').split(':')[1]];
    if (tint) { material = material.clone(); material.color.set(tint); material.roughness = 0.85; material.metalness = 0; material.roughnessMap = material.metalnessMap = null; }
    parts.push({ role, side, geometry: g, material });
  });
  // (where the doors' skins are, for the cockpit built in: its door cards stand inside them)
  if (cockpit?.belt && cockpit.sideZ) cockpit.skinX = doorSkin([...(own.get('paint') || []), ...(own.get('paint|both') || [])], cockpit);
  // (and how high the body stands over what is under it, ahead of the dash: that cabin's skin ends under the bonnet)
  if (cockpit?.belt) cockpit.lid = lidOf([...(own.get('paint') || []), ...(own.get('paint|both') || [])], cockpit);
  for (const [key, list] of own) {
    const [name, both] = key.split('|'), role = name.replace('~', '');
    parts.push({ role, clear: name !== role, geometry: list.length > 1 ? mergeGeometries(list) : list[0], material: null, doubleSided: !!both });
  }
  // (each lens lit from its bulb: the model's own, a part that glows behind it, or its middle)
  const lamps = parts.filter((p) => p.role === 'head');
  for (const p of lamps) if (p.material.transparent || (p.disc = plainDisc(p, lamps))) findBulbs(p.geometry, p.disc ? [] : lamps.filter((q) => q.side === p.side && !q.material.transparent).map((q) => q.geometry));
  openBays(id, parts, TRUCKS[id].axles.map((a) => a.z));
  for (const p of parts) { p.geometry.computeBoundingSphere(); p.geometry.userData.cached = true; }
  // (how far the rim reaches along its axle, in its unit radius: a whole rim spans the tyre's bead; some models draw
  // only its face, the spokes, out at the tyre's outer wall)
  let x0 = Infinity, x1 = -Infinity;
  for (const r of rim) { r.geometry.userData.cached = true; r.geometry.computeBoundingBox(); x0 = Math.min(x0, r.geometry.boundingBox.min.x); x1 = Math.max(x1, r.geometry.boundingBox.max.x); }
  return { id, layout, parts, rim, rimX: rim.length ? [x0, x1] : null };
}
