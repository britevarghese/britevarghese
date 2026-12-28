// Working mirrors in the first-person view: the rear-view mirror at the top of the windscreen and both door
// mirrors show what is behind, like a real car's. Each is a small camera on the car body looking back from the
// mirror (rear window through the cabin for the centre one, along the flanks for the door mirrors), rendered to
// a texture shown flipped on the mirror glass. Drawn only while driving in first person; the door mirrors
// refresh on alternate frames.
import * as THREE from 'three';
import { interactionProfile } from './Interaction.js';

const SPEC = {
  centre: { w: 0.25, h: 0.07, px: [384, 108], fov: 14 },
  left: { w: 0.16, h: 0.1, px: [192, 120], fov: 24 },
  right: { w: 0.16, h: 0.1, px: [192, 120], fov: 24 },
};

// The car model's own door mirror on one side (sd: 1 left, -1 right), found in its geometry. Its glass, where the model
// has one of its own (a material called a mirror, facing back); else what sticks out past the doors at the height of the
// windows, just ahead of the driver, seen from behind (a small depth map of it): the housing's back face says where the
// glass goes, how big it is and which way it faces. null: no mirror found.
const N = 40, BANDS = [[-0.36, 0.2], [-0.62, 0.05], [-1, -0.3]], TALL = [[-0.62, 0.3], [-1, 0]];   // (a lorry's or a bus's are tall)
function findHousing(r, eye, sd) {
  const root = r._lod0, body = r.body; if (!root || !body) return null;
  body.updateWorldMatrix(true, true);
  const inv = new THREE.Matrix4().copy(body.matrixWorld).invert(), M = new THREE.Matrix4(), v = new THREE.Vector3();
  const z0 = eye.z + 0.05, z1 = eye.z + 1.35, y0 = eye.y - 1, y1 = eye.y + 0.3, soups = [], door = new Float32Array(20);
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.visible === false || !o.geometry?.attributes?.position) return;
    const P = o.geometry.attributes.position, out = new Float32Array(P.count * 3);
    M.multiplyMatrices(inv, o.matrixWorld);
    let any = false;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(M); const x = v.x * sd;
      out[i * 3] = x; out[i * 3 + 1] = v.y; out[i * 3 + 2] = v.z;
      if (x < 0.4) continue;
      // (the doors' own width beside the driver, a hand's breadth at a time along them: clear of the wheel arches)
      const q = Math.floor((v.z - eye.z + 0.5) * 20); if (q >= 0 && q < 20 && v.y > eye.y - 0.6 && v.y < eye.y - 0.27) door[q] = Math.max(door[q], x);
      if (v.y > y0 && v.y < y1 && v.z > z0 && v.z < z1) any = true;
    }
    if (any) soups.push([out, o.geometry.index?.array || null, /mirror/i.test(o.material?.name || '') || /mirror/i.test(o.name || '')]);
  });
  const D0 = [...door].filter((x) => x > 0.4).sort((a, b) => a - b); if (D0.length < 3) return null;
  const half = D0[D0.length >> 1];
  const cut = (named, from, lo, hi) => {
    const T = [];
    const inside = (V, i) => V[i] > from && V[i] < half + 0.5 && V[i + 1] > eye.y + lo && V[i + 1] < eye.y + hi && V[i + 2] > z0 && V[i + 2] < z1;
    for (const [V, I, own] of soups) { if (named && !own) continue; for (let k = 0, n = I ? I.length : V.length / 3; k + 2 < n; k += 3) {
      const a = (I ? I[k] : k) * 3, b = (I ? I[k + 1] : k + 1) * 3, c = (I ? I[k + 2] : k + 2) * 3;
      if (inside(V, a) && inside(V, b) && inside(V, c)) T.push(V[a], V[a + 1], V[a + 2], V[b], V[b + 1], V[b + 2], V[c], V[c + 1], V[c + 2]);
    } }
    return T;
  };
  // (just under the eyes' height first, and lower down only if there's none: the wheel arches ahead stick out as far)
  let H = null;
  for (const [lo, hi] of eye.y > 1.85 && Math.abs(eye.x) > 0.5 ? TALL : BANDS) if ((H = backFace(cut(true, half - 0.12, lo, hi), half - 0.12, sd, 0.96, 0.95) || backFace(cut(false, half - 0.24, lo, hi), half + 0.01, sd, 0.88, 0.84))) break;
  return H;
}

// T: triangles (x outward). The flat face they turn to the rear, begun from what's further out than x0 and followed
// inward: { pos, nrm, w, h } in body space, kw and kh of its size; null if there's none a mirror's size
function backFace(T, x0, sd, kw, kh) {
  if (T.length < 9 * 2) return null;
  let bx0 = 9, bx1 = -9, by0 = 9, by1 = -9;
  // (the part past x0 says how high and low to look; the part inside it only how far in the face goes on)
  for (let k = 0; k < T.length; k += 3) { bx0 = Math.min(bx0, T[k]); bx1 = Math.max(bx1, T[k]); if (T[k] > x0) { by0 = Math.min(by0, T[k + 1]); by1 = Math.max(by1, T[k + 1]); } }
  if (bx1 - x0 < 0.03 || by1 - by0 < 0.045) return null;
  // seen from behind: the nearest surface in each of N x N cells
  const cw = (bx1 - bx0) / N, ch = (by1 - by0) / N, D = new Float32Array(N * N).fill(Infinity);
  const X = (i) => bx0 + (i + 0.5) * cw, Y = (j) => by0 + (j + 0.5) * ch;
  for (let k = 0; k < T.length; k += 9) {
    const ax = T[k], ay = T[k + 1], ux = T[k + 3] - ax, uy = T[k + 4] - ay, wx = T[k + 6] - ax, wy = T[k + 7] - ay, d = ux * wy - uy * wx;
    if (Math.abs(d) < 1e-9) continue;
    const i0 = Math.max(0, Math.floor((Math.min(ax, T[k + 3], T[k + 6]) - bx0) / cw)), i1 = Math.min(N - 1, Math.floor((Math.max(ax, T[k + 3], T[k + 6]) - bx0) / cw));
    const j0 = Math.max(0, Math.floor((Math.min(ay, T[k + 4], T[k + 7]) - by0) / ch)), j1 = Math.min(N - 1, Math.floor((Math.max(ay, T[k + 4], T[k + 7]) - by0) / ch));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = X(i) - ax, py = Y(j) - ay, s = (px * wy - py * wx) / d, t = (ux * py - uy * px) / d;
      if (s < -0.02 || t < -0.02 || s + t > 1.02) continue;
      const z = T[k + 2] + s * (T[k + 5] - T[k + 2]) + t * (T[k + 8] - T[k + 2]);
      if (z < D[j * N + i]) D[j * N + i] = z;
    }
  }
  // the plane through it (least squares; the stalk and the housing's sides, further forward, left out)
  const outer = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (X(i) > x0 && Number.isFinite(D[j * N + i])) outer.push(D[j * N + i]);
  if (outer.length < 30) return null;
  outer.sort((a, b) => a - b);
  let P = [0, 0, outer[Math.floor(outer.length * 0.35)]], tol = 0.06;
  const off = (i, j) => D[j * N + i] - (P[0] * X(i) + P[1] * Y(j) + P[2]);
  for (let pass = 0; pass < 5; pass++, tol = Math.max(0.014, tol * 0.6)) {
    let n = 0, sx = 0, sy = 0, sz = 0, xx = 0, xy = 0, yy = 0, xz = 0, yz = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const z = D[j * N + i], x = X(i), y = Y(j);
      if (x < x0 || !Number.isFinite(z) || Math.abs(off(i, j)) > tol) continue;
      n++; sx += x; sy += y; sz += z; xx += x * x; xy += x * y; yy += y * y; xz += x * z; yz += y * z;
    }
    if (n < 20) return null;
    const mx = sx / n, my = sy / n, mz = sz / n, a = xx / n - mx * mx, b = xy / n - mx * my, c = yy / n - my * my, e = xz / n - mx * mz, f = yz / n - my * mz, det = a * c - b * b;
    const A = det > 1e-12 ? THREE.MathUtils.clamp((e * c - f * b) / det, -0.7, 0.7) : 0, B = det > 1e-12 ? THREE.MathUtils.clamp((f * a - e * b) / det, -0.7, 0.7) : 0;
    P = [A, B, mz - A * mx - B * my];
  }
  // all of it that hangs together, from the outside in
  const on = new Uint8Array(N * N), Q = [];
  const hit = (i, j) => { if (i < 0 || j < 0 || i >= N || j >= N || on[j * N + i] || !(Math.abs(off(i, j)) < 0.016)) return; on[j * N + i] = 1; Q.push(i, j); };
  let si = -1, sj = -1, sb = Infinity; const mid = (x0 + bx1) / 2, mh = (by0 + by1) / 2;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (X(i) > x0 && Math.abs(off(i, j)) < 0.012) { const d = (X(i) - mid) ** 2 + (Y(j) - mh) ** 2; if (d < sb) { sb = d; si = i; sj = j; } }
  if (si < 0) return null;
  hit(si, sj); const xs = [], ys = [];
  while (Q.length) { const j = Q.pop(), i = Q.pop(); xs.push(X(i)); ys.push(Y(j)); hit(i + 1, j); hit(i - 1, j); hit(i, j + 1); hit(i, j - 1); }
  if (xs.length < 20) return null;
  xs.sort((p, q) => p - q); ys.sort((p, q) => p - q);
  const q = (l, k) => l[Math.floor((l.length - 1) * k)], C = [q(xs, 0.02) - cw / 2, q(xs, 0.98) + cw / 2, q(ys, 0.02) - ch / 2, q(ys, 0.98) + ch / 2];
  const w = (C[1] - C[0]) * kw, h = (C[3] - C[2]) * kh, cx = (C[0] + C[1]) / 2, cy = (C[2] + C[3]) / 2;
  if (w < 0.07 || h < 0.05 || w > 0.42 || h > 0.45 || w > h * 2.6 || Math.abs(P[1]) > 0.38) return null;   // (nor a sill or a step)
  // the glass just proud of whatever of the model lies there
  let proud = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (on[j * N + i] && Math.abs(X(i) - cx) < w / 2 && Math.abs(Y(j) - cy) < h / 2) proud = Math.max(proud, -off(i, j));
  const nrm = new THREE.Vector3(P[0] * sd, P[1], -1).normalize();   // z = Ax + By + C, facing back
  return { pos: new THREE.Vector3(cx * sd, cy, P[0] * cx + P[1] * cy + P[2]).addScaledVector(nrm, proud + 0.004), nrm, w, h };
}

// both door mirrors: { 1: left, -1: right }. A car's two sides are alike: one found on one side only, or two that don't
// match, and the likelier (the nearer the eyes' height) stands for both
// (once for each model: up to 0.1 s on the heaviest)
const FOUND = new Map();
export function findMirrors(r, eye) {
  let geo = null; r._lod0?.traverse((o) => { if (!geo && o.isMesh) geo = o.geometry; });
  const key = geo ? r.carId + geo.uuid : null; if (key && FOUND.has(key)) return FOUND.get(key);
  const H = search(r, eye); if (key) FOUND.set(key, H);
  return H;
}
function search(r, eye) {
  const H = { 1: findHousing(r, eye, 1), [-1]: findHousing(r, eye, -1) }, a = H[1], b = H[-1];
  if (!a && !b) return H;
  if (a && b && Math.abs(a.pos.y - b.pos.y) < 0.08 && Math.abs(a.pos.z - b.pos.z) < 0.12 && Math.abs(a.w - b.w) < 0.06 && Math.abs(a.h - b.h) < 0.06) return H;
  const k = !b || (a && Math.abs(a.pos.y - eye.y) < Math.abs(b.pos.y - eye.y)) ? 1 : -1, F = H[k];
  H[-k] = { pos: new THREE.Vector3(-F.pos.x, F.pos.y, F.pos.z), nrm: new THREE.Vector3(-F.nrm.x, F.nrm.y, F.nrm.z), w: F.w, h: F.h };
  return H;
}

// a mirror's glass: a rectangle with round corners, its picture right across it
function glassGeometry(w, h) {
  const k = Math.min(w, h) * 0.24, x = -w / 2, y = -h / 2, S = new THREE.Shape();
  S.moveTo(x + k, y).lineTo(x + w - k, y).quadraticCurveTo(x + w, y, x + w, y + k).lineTo(x + w, y + h - k).quadraticCurveTo(x + w, y + h, x + w - k, y + h).lineTo(x + k, y + h).quadraticCurveTo(x, y + h, x, y + h - k).lineTo(x, y + k).quadraticCurveTo(x, y, x + k, y);
  const g = new THREE.ShapeGeometry(S, 5), P = g.attributes.position, U = g.attributes.uv;
  for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i) / w + 0.5, P.getY(i) / h + 0.5);
  return g;
}

export class Mirrors {
  constructor(rm) {
    this.rm = rm;
    this.v = null;
    this.frame = 0;
    this.on = false;
  }

  _target(w, h) {
    const T = this.rm.backend === 'webgl2' ? THREE.WebGLRenderTarget : THREE.RenderTarget;
    const t = new T(w, h, { depthBuffer: true });
    t.texture.colorSpace = THREE.LinearSRGBColorSpace;
    // a mirror shows the world reversed left to right
    t.texture.wrapS = THREE.RepeatWrapping; t.texture.repeat.x = -1; t.texture.offset.x = 1;
    return t;
  }

  // build the mirrors for a vehicle (cars only: bikes have no cabin mirrors here)
  attach(v) {
    if (this.v === v) return;
    this.detach();
    const r = v?.renderer;
    if (!r || r.bike || v.physics?.p?.bike) return;
    const eye = r.cockpitEye?.();
    if (!eye) return;
    const P = interactionProfile(v);
    const halfW = P?.halfW ?? 0.9, rearZ = P?.box?.min.z ?? -2.2;
    // how far ahead the windscreen is at the mirror's height (the centre mirror hangs just in front of the driver's
    // line of sight, under the header)
    let ws = r._probe?.(0, eye.y + 0.12, eye.z, 0, 0, 1);
    if (ws == null || ws < 0.3 || ws > 1.2) ws = 0.62;
    const pos = {
      // hung from the roof just behind the windscreen's top edge (or ahead of the eyes when the cabin wasn't measured)
      centre: r._cabin ? new THREE.Vector3(0, Math.min(eye.y + 0.06, r._cabin.roof - 0.13), Math.min(r._cabin.zFront - 0.14, eye.z + 0.85)) : new THREE.Vector3(0, eye.y + 0.06, eye.z + Math.min(0.8, ws * 0.9)),
      left: new THREE.Vector3(halfW + 0.06, eye.y - 0.2, eye.z + 0.85),
      right: new THREE.Vector3(-(halfW + 0.06), eye.y - 0.2, eye.z + 0.85),
    };
    const look = {
      centre: new THREE.Vector3(0, eye.y - 0.05, rearZ - 12),
      left: new THREE.Vector3(halfW + 1.1, eye.y - 0.5, rearZ - 18),
      right: new THREE.Vector3(-(halfW + 1.1), eye.y - 0.5, rearZ - 18),
    };
    this.items = [];
    const own = findMirrors(r, eye);
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.6 });
    for (const [k, S] of Object.entries(SPEC)) {
      const rt = this._target(S.px[0], S.px[1]);
      // the door mirrors on the car's own housings (ours, hung beside the door, was hidden behind the model's, whose
      // painted glass showed plain grey)
      const H = k === 'centre' ? null : own[k === 'left' ? 1 : -1];
      const glass = new THREE.Mesh(H ? glassGeometry(H.w, H.h) : new THREE.PlaneGeometry(S.w, S.h), new THREE.MeshBasicMaterial({ map: rt.texture }));
      const frame = new THREE.Mesh(new THREE.BoxGeometry(S.w + 0.03, S.h + 0.03, 0.025).translate(0, 0, -0.016), frameMat);
      if (H) { frame.visible = false; pos[k].copy(H.pos); }
      const m = new THREE.Group(); m.add(frame, glass);
      m.position.copy(pos[k]);
      const cam = new THREE.PerspectiveCamera(S.fov, H ? H.w / H.h : S.px[0] / S.px[1], k === 'centre' ? 0.08 : 0.15, 180);
      cam.position.copy(pos[k]); if (H) cam.position.addScaledVector(H.nrm, 0.03);
      r.body.add(m, cam);
      r.body.updateWorldMatrix(true, true);
      // the glass faces the driver's eyes; the camera looks back along the car
      if (H) m.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(H.nrm, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)));
      else m.lookAt(r.body.localToWorld(eye.clone()));
      cam.lookAt(r.body.localToWorld(look[k].clone()));
      m.visible = false;
      this.items.push({ k, rt, mesh: m, cam, housing: H });
    }
    this.v = v;
  }

  detach() {
    for (const it of this.items || []) { it.mesh.removeFromParent(); it.cam.removeFromParent(); it.rt.dispose(); it.mesh.traverse((o) => { o.geometry?.dispose?.(); }); }
    this.items = []; this.v = null; this._sprites = null;
  }

  // active: driving in first person, looking ahead
  update(scene, v, active) {
    if (active) this.attach(v);
    const on = this.on = active && this.v === v && !!this.items?.length;
    for (const it of this.items || []) it.mesh.visible = on;
    if (!on) return;
    // (they read the main view's shadow map: not made yet - the first frame, or the settings just changed - and they
    // wait for it: drawn without, every shadowed material was an error)
    if (!this.rm.shadowsReady()) return;
    const R = this.rm.renderer, rt0 = R.getRenderTarget?.(), auto = R.shadowMap?.autoUpdate;
    if (R.shadowMap) R.shadowMap.autoUpdate = false;  // reuse this frame's shadows
    // (the sky's dome is far past where these little views end: behind everything, its colour over the horizon - it was black)
    const bg = scene.background; if (this.sky) scene.background = (this._bg ||= new THREE.Color()).copy(this.sky.skyHor).lerp(this.sky.skyTop, 0.3);
    this.frame++;
    // the mirror glass can't see itself
    for (const it of this.items) it.mesh.visible = false;
    for (const it of this.items) {
      if (it.k !== 'centre' && (this.frame + (it.k === 'left' ? 0 : 1)) % 2) continue;
      // keep the camera's orientation with the body (it is a child of it)
      // the centre mirror looks out of the rear window: the cabin and its occupants aren't in its way (closed-in
      // or simplified interiors would otherwise fill it); the door mirrors show the car's own flank
      if (!this._sprites) { this._sprites = []; v.renderer.group.traverse((o) => { if (o.isSprite || o.isPoints) this._sprites.push(o); }); }
      const hide = it.k === 'centre' ? [v.renderer.lod0, v.renderer.lod1, ...this._sprites, ...(this.hideAlso || [])].filter((o) => o && o.visible) : [];
      for (const o of hide) o.visible = false;
      R.setRenderTarget(it.rt);
      R.render(scene, it.cam);
      for (const o of hide) o.visible = true;
    }
    scene.background = bg;
    R.setRenderTarget(rt0 ?? null);
    if (R.shadowMap) R.shadowMap.autoUpdate = auto;
    for (const it of this.items) it.mesh.visible = true;
  }
}
