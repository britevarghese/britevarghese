// What is under each car: its own suspension, as its maker built it (physics/Suspension.js), every part joined to the
// next and moving as the wheels do. Arms or links with their bushings and ball joints, knuckles, coil-overs, air springs,
// leaves, torsion bars, dampers, anti-roll bars and their drop links, steering racks or drag links, the diffs or motors
// with their half-shafts and boots, the beam axles with the links, rods and linkages that hold them, and the cross-members,
// towers and brackets it all bolts to.
//
// All of it is one mesh a car. Each point belongs to the part of the car it moves with (the frame, a knuckle, a beam), or,
// along an arm, a spring or a shaft, to the two it runs between, by how far along it is: so an arm stays joined at both
// ends however the wheel moves, a coil closes up evenly and a leaf bends. Skinning does it on the graphics card; a frame
// costs the car some twenty small matrices.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { suspensionOf, beamPath } from '../physics/Suspension.js';

// the metals and the rest: colour, metalness, roughness
const mat = (c, m, r) => { const k = new THREE.Color(c); return { c: [k.r, k.g, k.b], m, r }; };
const S = {
  frame: mat(0x1d1e20, 0.25, 0.62), arm: mat(0x26272a, 0.35, 0.5), alu: mat(0x8f9397, 0.8, 0.44), cast: mat(0x74777b, 0.65, 0.58), iron: mat(0x34322f, 0.45, 0.66),
  shaft: mat(0x55575a, 0.85, 0.42), chrome: mat(0xd6dade, 1, 0.12), rubber: mat(0x101011, 0, 0.88), zinc: mat(0x8d8a78, 0.7, 0.45), black: mat(0x131416, 0.3, 0.38), spring: mat(0x202226, 0.35, 0.42),
  blue: mat(0x244f9c, 0.5, 0.36), gold: mat(0xc39a1e, 0.6, 0.34), red: mat(0x96150f, 0.3, 0.4), disc: mat(0x8a8c8e, 0.9, 0.35), copper: mat(0xb8651c, 0.2, 0.5),
};
const V = (a) => new THREE.Vector3(a[0], a[1], a[2]), mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const add = (a, x, y, z) => [a[0] + x, a[1] + y, a[2] + z], dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// ---------------------------------------------------------------- shapes (each { p: points, i: triangles })
/** Rings of points joined into a skin; capped at its ends. */
function skin(rings, closed = true) {
  const p = [], i = [], n = rings[0].length;
  for (const r of rings) for (const q of r) p.push(q[0], q[1], q[2]);
  for (let a = 0; a + 1 < rings.length; a++) for (let k = 0; k < n; k++) { const b = (k + 1) % n, A = a * n; if (rings[a].join && rings[a + 1].cut) continue; i.push(A + k, A + n + k, A + b, A + b, A + n + k, A + n + b); }
  if (closed) for (const [r, f] of [[0, 1], [rings.length - 1, 0]]) {
    const c = [0, 0, 0]; for (const q of rings[r]) for (let k = 0; k < 3; k++) c[k] += q[k] / n;
    const o = p.length / 3; p.push(...c); for (const q of rings[r]) p.push(q[0], q[1], q[2]);
    for (let k = 0; k < n; k++) { const b = (k + 1) % n; if (f) i.push(o, o + 1 + k, o + 1 + b); else i.push(o, o + 1 + b, o + 1 + k); }
  }
  return { p, i };
}
/**
 * A bar swept along a line of points: sizes [half width, half height] at each (or one for all), width lying across the
 * line and `up` as near as can be to its height. box: how square its section is (0 round, 1 square).
 */
function sweep(pts, sizes, { up = [0, 1, 0], box = 0.6, seg = 10 } = {}) {
  const e = 1 - 0.68 * box, U = V(up), rings = [];
  for (let k = 0; k < pts.length; k++) {
    const d = V(pts[Math.min(pts.length - 1, k + 1)]).sub(V(pts[Math.max(0, k - 1)])).normalize(), w = d.clone().cross(U);
    if (w.lengthSq() < 1e-4) w.set(1, 0, 0).cross(d);
    w.normalize(); const h = w.clone().cross(d).normalize(), [a, b] = Array.isArray(sizes[0]) ? sizes[Math.min(k, sizes.length - 1)] : sizes, r = [];
    for (let j = 0; j < seg; j++) { const t = (j + 0.5) / seg * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), x = a * Math.sign(c) * Math.abs(c) ** e, y = b * Math.sign(s) * Math.abs(s) ** e; r.push([pts[k][0] + w.x * x + h.x * y, pts[k][1] + w.y * x + h.y * y, pts[k][2] + w.z * x + h.z * y]); }
    rings.push(r);
  }
  return skin(rings);
}
/** A shape turned on a lathe about the line from a to b: profile [[along (m, from a), radius], ...]; sharp where it bends sharply. */
function turned(a, b, profile, seg = 14, closed = true) {
  const A = V(a), d = V(b).sub(A).normalize(), u = Math.abs(d.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0), w = d.clone().cross(u).normalize(), h = w.clone().cross(d), rings = [];
  const ring = ([t, r]) => { const o = []; for (let j = 0; j < seg; j++) { const q = j / seg * Math.PI * 2, c = Math.cos(q) * r, s = Math.sin(q) * r; o.push([A.x + d.x * t + w.x * c + h.x * s, A.y + d.y * t + w.y * c + h.y * s, A.z + d.z * t + w.z * c + h.z * s]); } return o; };
  for (let k = 0; k < profile.length; k++) {
    rings.push(ring(profile[k]));
    if (k > 0 && k + 1 < profile.length) {
      const x = profile[k - 1], y = profile[k], z = profile[k + 1], t = Math.abs(Math.atan2(y[1] - x[1], y[0] - x[0]) - Math.atan2(z[1] - y[1], z[0] - y[0]));
      if (Math.min(t, Math.PI * 2 - t) > 0.6) { rings[rings.length - 1].join = true; const c = ring(y); c.cut = true; rings.push(c); }
    }
  }
  return skin(rings, closed);
}
const rod = (a, b, r, r2 = r, seg = 10) => turned(a, b, [[0, r], [dist(a, b), r2]], seg);
/** A barrel lying along `axis` (0 x, 1 y, 2 z) about a point. */
const barrel = (c, axis, len, r, seg = 12, bevel = 0.004) => { const a = c.slice(), b = c.slice(); a[axis] -= len / 2; b[axis] += len / 2; return turned(a, b, [[0, r - bevel], [bevel, r], [len - bevel, r], [len, r - bevel]], seg); };
/** A flat plate: a polygon's corners, and its thickness along n. */
function plate(pts, n, th) {
  const p = [], i = [], N = V(n).normalize().multiplyScalar(th / 2), m = pts.length;
  const face = (q, flip) => { const o = p.length / 3; for (const a of q) p.push(...a); for (let k = 1; k + 1 < q.length; k++) i.push(o, o + (flip ? k + 1 : k), o + (flip ? k : k + 1)); };
  const up = pts.map((q) => add(q, N.x, N.y, N.z)), dn = pts.map((q) => add(q, -N.x, -N.y, -N.z)), c = V(pts[1]).sub(V(pts[0])).cross(V(pts[2]).sub(V(pts[0]))).dot(N) > 0;
  face(up, !c); face(dn, c);
  for (let k = 0; k < m; k++) { const b = (k + 1) % m; face([up[k], dn[k], dn[b], up[b]], !c); }
  return { p, i, flat: true };
}
/** A coil spring's wire from a to b. */
function coil(a, b, r, wire, turns, r2 = r) {
  const A = V(a), D = V(b).sub(A), L = D.length(), d = D.clone().normalize(), u = Math.abs(d.y) < 0.95 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0), w = d.clone().cross(u).normalize(), h = w.clone().cross(d), n = Math.round(turns * 12), rings = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n, q = t * turns * Math.PI * 2, R = r + (r2 - r) * t, out = w.clone().multiplyScalar(Math.cos(q)).addScaledVector(h, Math.sin(q)), tan = w.clone().multiplyScalar(-Math.sin(q)).addScaledVector(h, Math.cos(q)).multiplyScalar(R * turns * Math.PI * 2).addScaledVector(d, L).normalize(), bi = out.clone().cross(tan);
    // (its ends ground flat: the first and last turn lie close)
    const y = Math.min(1, Math.max(0, (t - 0.06) / 0.88)), c = A.clone().addScaledVector(d, y * L).addScaledVector(out, R), g = [];
    for (let j = 0; j < 6; j++) { const f = j / 6 * Math.PI * 2; g.push([c.x + (out.x * Math.cos(f) + bi.x * Math.sin(f)) * wire, c.y + (out.y * Math.cos(f) + bi.y * Math.sin(f)) * wire, c.z + (out.z * Math.cos(f) + bi.z * Math.sin(f)) * wire]); }
    rings.push(g);
  }
  return skin(rings);
}
/** A rubber boot's folds from a to b, r wide at a and r2 at b. */
const bellows = (a, b, r, r2, folds = 4, seg = 12) => { const L = dist(a, b), q = [[0, r2 < r ? r * 0.9 : r]]; for (let k = 0; k < folds; k++) { const t = (k + 0.5) / folds, w = r + (r2 - r) * t; q.push([(k + 0.25) / folds * L, w * 1.08], [(k + 0.8) / folds * L, w * 0.84]); } q.push([L, r2]); return turned(a, b, q, seg); };

// ---------------------------------------------------------------- the mesh
class Kit {
  constructor() { this.main = []; this.fine = []; this.small = false; }
  /**
   * A shape of a stuff, moving with bone A; or, with B, with the two by w: 0 at A to 1 at B (a number, or of the point).
   * what: this.small says whether it is too small to be drawn on a car far off.
   */
  add(shape, stuff, A = 0, B = A, w = 0) {
    let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(shape.p, 3)); g.setIndex(shape.i);
    g.computeVertexNormals();
    const n = shape.p.length / 3, col = new Uint8Array(n * 4), mr = new Uint8Array(n * 4), si = new Uint8Array(n * 4), sw = new Float32Array(n * 4), f = typeof w === 'function' ? w : () => w;
    for (let k = 0; k < n; k++) {
      // (kept as sRGB steps would band the dark ones: square-rooted here, squared in the shader)
      for (let j = 0; j < 3; j++) col[k * 4 + j] = Math.round(Math.sqrt(stuff.c[j]) * 255); col[k * 4 + 3] = 255;
      mr[k * 4] = stuff.m * 255; mr[k * 4 + 1] = stuff.r * 255;            // (four bytes a point, two of them spare: what Direct3D reads without a copy)
      const t = A === B ? 0 : Math.min(1, Math.max(0, f(shape.p[k * 3], shape.p[k * 3 + 1], shape.p[k * 3 + 2])));
      si[k * 4] = A; si[k * 4 + 1] = B; sw[k * 4] = 1 - t; sw[k * 4 + 1] = t;
    }
    g.setAttribute('aCol', new THREE.BufferAttribute(col, 4, true)); g.setAttribute('aMR', new THREE.BufferAttribute(mr, 4, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    (this.small ? this.fine : this.main).push(g);
  }
  build() { const g = mergeGeometries([...this.main, ...this.fine]); g.userData.near = g.index.count; g.userData.far = this.main.reduce((s, q) => s + q.index.count, 0); for (const q of [...this.main, ...this.fine]) q.dispose(); return g; }
}
/** How far a point is along the line from a to b (0 to 1). */
const along = (a, b) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = d[0] * d[0] + d[1] * d[1] + d[2] * d[2]; return (x, y, z) => ((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / L; };

const NOISE = /* glsl */`
float uHash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float uNoise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(uHash(i), uHash(i + vec3(1.0, 0.0, 0.0)), f.x), mix(uHash(i + vec3(0.0, 1.0, 0.0)), uHash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y), mix(mix(uHash(i + vec3(0.0, 0.0, 1.0)), uHash(i + vec3(1.0, 0.0, 1.0)), f.x), mix(uHash(i + vec3(0.0, 1.0, 1.0)), uHash(i + vec3(1.0)), f.x), f.y), f.z); }`;
/** Its one material: each point its own metal or rubber, and the dirt the car has picked up on it, most on what is lowest. */
function material(u) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff });
  m.customProgramCacheKey = () => 'undercarriage';
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uMud: u.uMud, uMudTint: u.uMudTint });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aCol; attribute vec2 aMR; varying vec3 vUCol; varying vec2 vUMR; varying vec3 vUP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvUCol = aCol.rgb * aCol.rgb; vUMR = aMR; vUP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform float uMud; uniform vec3 uMudTint; varying vec3 vUCol; varying vec2 vUMR; varying vec3 vUP;
float gUMud = 0.0;
${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb = vUCol;
{ float n = uNoise(vUP * 11.0) * 0.6 + uNoise(vUP * 29.0) * 0.4;
  // (a film of the map's dust always, on what faces up most; mud from the wheels over it as the car gets dirty)
  gUMud = max((0.14 + 0.18 * smoothstep(0.3, 0.75, n)) * (1.0 - vUMR.x * 0.45), smoothstep(0.2, 0.55, uMud * (0.55 + 0.8 * n) * (1.05 - 0.5 * clamp(vUP.y + 0.5, 0.0, 1.0))));
  diffuseColor.rgb = mix(diffuseColor.rgb, uMudTint * (0.5 + 0.4 * n), gUMud); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(vUMR.y, 0.9, gUMud);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(vUMR.x, 0.0, gUMud);')
      // (the ground's own light, thrown up from the sunlit earth round the car: most of what there is under it)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
{ float down = 0.5 - 0.5 * inverseTransformDirection(normal, viewMatrix).y;
  reflectedLight.indirectDiffuse *= 1.0 + 2.2 * down; reflectedLight.indirectSpecular *= 1.0 + 0.8 * down; reflectedLight.indirectDiffuse += diffuseColor.rgb * irradianceUp() * (0.25 + 0.75 * down); }`)
      .replace('void main() {', `vec3 irradianceUp() {
  vec3 s = vec3(0.0);
  #if NUM_DIR_LIGHTS > 0
  s = directionalLights[0].color * max(0.0, inverseTransformDirection(directionalLights[0].direction, viewMatrix).y) * uMudTint * 0.8;
  #endif
  return s * RECIPROCAL_PI;
}
void main() {`);
  };
  return m;
}

const BUILT = new Map();
const _hub = new THREE.Matrix4(), _m = new THREE.Matrix4(), _n = new THREE.Matrix4(), _q = new THREE.Quaternion(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1), _beam = { dx: 0, dz: 0, yaw: 0, s: 0 };

export class Undercarriage {
  /**
   * spec: the car as built; at: where its two axles ride, [{ y, z }] in the frame of its centre of gravity (its root's);
   * layout: its body's (render/TruckModel.js); u: { uMud, uMudTint }, how dirty it is.
   */
  constructor(spec, at, layout, u) {
    this.spec = spec; this.at = at;
    const lift = this.lift = Math.max(0, (spec.raise || 0) - (spec.dR || 0));
    this.geo = suspensionOf(spec.id, lift);
    this.n = 1; this.ax = this.geo.axles.map((g, i) => this.bones(g, at[i]));
    const key = [spec.id, lift, spec.tyre.radius, spec.tyre.width].join('|');
    if (!BUILT.has(key)) { const g = this.build(layout); g.userData.cached = true; BUILT.set(key, g); }
    const geometry = BUILT.get(key); this.ax.forEach((b, i) => Object.assign(b, geometry.userData.ends[i]));
    const none = Array.from({ length: this.n }, () => new THREE.Bone()), skel = this.skel = new THREE.Skeleton(none, none.map(() => new THREE.Matrix4()));
    skel.update = () => { if (this.moved && skel.boneTexture) { skel.boneTexture.needsUpdate = true; this.moved = false; } };
    const mesh = this.mesh = new THREE.SkinnedMesh(geometry, this.material = material(u));
    mesh.bindMode = 'detached'; mesh.skeleton = skel; mesh.name = 'undercarriage'; mesh.receiveShadow = true;
    // (it casts no shadow of its own: it lies in its car's)
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, at[0].y, (at[0].z + at[1].z) / 2), Math.abs(at[0].z - at[1].z) / 2 + 1.6);
    this.set(0, _m.identity()); this.pose([0, 0, 0, 0], 0, 0);
  }

  /** The parts of an axle that move on their own, numbered: this.n counts them. */
  bones(g, at) {
    const b = { g, at, side: [0, 1].map(() => ({})) }, next = () => this.n++;
    if (g.kind === 'live') { b.beam = next(); b.pan = next(); b.w1 = next(); b.w2 = next(); }
    if (g.front) b.rack = next();
    for (const s of b.side) { if (g.kind !== 'live') { s.hub = next(); s.lo = next(); s.up = next(); s.mid = next(); } s.steer = g.front ? next() : g.kind === 'live' ? b.beam : s.hub; s.low = next(); s.top = next(); s.end = next(); }
    return b;
  }

  // ---------------------------------------------------------------- moving it
  set(i, m) { m.toArray(this.skel.boneMatrices, i * 16); }
  /** Bone i moved by (x, y, z), not turned. */
  shift(i, x, y, z) { this.set(i, _m.makeTranslation(x, y, z)); }

  /** The wheels' rises from where they ride, [FL, FR, RL, RR] (m), and the front ones' turn to the left (rad). */
  pose(d, steerL, steerR) {
    this.moved = true;
    for (let i = 0; i < 2; i++) { const b = this.ax[i]; if (b.g.kind === 'live') this.poseBeam(b, d[i * 2], d[i * 2 + 1], steerL, steerR); else for (let k = 0; k < 2; k++) this.poseWheel(b, k, d[i * 2 + k], k ? steerR : steerL); if (b.rack) this.shift(b.rack, Math.sin((steerL + steerR) / 2) * ARM * (b.g.steer ?? 1), 0, 0); }
  }

  /** m: how a part at the wheel's centre c has moved, turned by q: as a matrix about that point. */
  about(c, q, x, y, z) { return _m.makeRotationFromQuaternion(q).setPosition(_a.set(-c[0], -c[1], -c[2]).applyQuaternion(q).add(_b.set(c[0] + x, c[1] + y, c[2] + z))); }

  poseWheel(b, k, d, steer) {
    const g = b.g, s = b.side[k], sd = k ? -1 : 1, K = g.kin.at(d), c = [sd * g.h, b.at.y, b.at.z];
    if (g.kind === 'trailing') {
      // (the arm and the wheel's carrier are one: they swing about the pivots' line)
      const A = [sd * g.in[0], b.at.y + g.in[1], b.at.z + g.in[2]];
      _q.setFromAxisAngle(_a.set(g.axis[0], sd * g.axis[1], sd * g.axis[2]), K.turn);
      const M = _hub.copy(this.about(A, _q, 0, 0, 0)); this.set(s.hub, M); this.carry(s.lo, M, c); this.shift(s.up, 0, 0, 0); this.carry(s.mid, M, c);
    } else {
      _q.setFromAxisAngle(_a.set(0, 0, 1), sd * K.turn);
      const M = _hub.copy(this.about(c, _q, sd * K.dx, d, K.dz)); this.set(s.hub, M);
      this.carry(s.lo, M, this.pt(b, sd, g.lb)); this.carry(s.up, M, this.pt(b, sd, g.ub || g.lb));
      this.shift(s.mid, sd * K.dx, d, K.dz);
      if (g.front) this.turn(b, k, s, _n.copy(M), c, steer);
    }
    this.aim(b, k, s);
  }

  poseBeam(b, l, r, steerL, steerR) {
    const g = b.g, c = [0, b.at.y, b.at.z]; beamPath(g, l, r, _beam);
    _q.setFromEuler(new THREE.Euler(0, _beam.yaw, Math.atan2(l - r, 2 * g.h), 'YXZ'));
    const M = this.about(c, _q, _beam.dx, (l + r) / 2, _beam.dz).clone(); this.set(b.beam, M);
    if (g.across?.kind === 'rod') this.carry(b.pan, M, this.pt(b, 1, g.across.b)); else this.shift(b.pan, 0, 0, 0);
    if (g.across?.kind === 'watts') {
      // (the crank on the axle turns as the axle rises, its two rods holding their length)
      const y = (l + r) / 2, L = 0.46, t = Math.asin(Math.min(0.9, (L - Math.sqrt(Math.max(0, L * L - y * y))) / CRANK));
      const p = this.pt(b, 1, [0, g.across.y, g.across.z]), q = _a.set(p[0], p[1], p[2]).applyMatrix4(M), qx = q.x, qy = q.y, qz = q.z;
      _q.setFromAxisAngle(_a.set(0, 0, 1), -t); this.set(b.w1, this.about(p, _q, qx - p[0], qy - p[1], qz - p[2]));
      this.shift(b.w2, qx - p[0], qy - p[1], qz - p[2]);
    } else { this.shift(b.w1, 0, 0, 0); this.shift(b.w2, 0, 0, 0); }
    for (let k = 0; k < 2; k++) {
      const s = b.side[k], sd = k ? -1 : 1;
      if (g.front) this.turn(b, k, s, _n.copy(M), [sd * g.h, b.at.y, b.at.z], k ? steerR : steerL);
      this.aim(b, k, s);
    }
  }

  /** A front wheel's knuckle turned to steer, on what carries it (M), and with it the end of its tie rod. */
  turn(b, k, s, M, c, steer) { _q.setFromAxisAngle(_a.set(0, 1, 0), steer); this.set(s.steer, M.multiply(this.about(c, _q, 0, 0, 0))); if (b.tie) this.carry(s.end, M, b.tie[k]); }

  /** Bone i goes where the part moved by M takes point p, without turning. */
  carry(i, M, p) { _a.set(p[0], p[1], p[2]).applyMatrix4(M); this.shift(i, _a.x - p[0], _a.y - p[1], _a.z - p[2]); }

  /** The damper's two halves, each kept on the line between its two ends, the lower one having moved with its arm or axle. */
  aim(b, k, s) {
    const D = b.damper?.[k]; if (!D) return;            // (on: the bone its lower end rides on, w: how much of that one's rise)
    const lo = D.lo; let x = 0, y = 0, z = 0;
    if (D.on != null) { const e = this.skel.boneMatrices, o = D.on * 16, w = D.w ?? 1, X = e[o] * lo[0] + e[o + 4] * lo[1] + e[o + 8] * lo[2] + e[o + 12], Y = e[o + 1] * lo[0] + e[o + 5] * lo[1] + e[o + 9] * lo[2] + e[o + 13], Z = e[o + 2] * lo[0] + e[o + 6] * lo[1] + e[o + 10] * lo[2] + e[o + 14]; x = (X - lo[0]) * w; y = (Y - lo[1]) * w; z = (Z - lo[2]) * w; }
    _q.setFromUnitVectors(_a.set(D.hi[0] - lo[0], D.hi[1] - lo[1], D.hi[2] - lo[2]).normalize(), _b.set(D.hi[0] - lo[0] - x, D.hi[1] - lo[1] - y, D.hi[2] - lo[2] - z).normalize());
    this.set(s.low, this.about(lo, _q, x, y, z)); this.set(s.top, this.about(D.hi, _q, 0, 0, 0));
  }

  /** A point of an axle's own frame (its left side; sd -1: the right) in the car's. */
  pt(b, sd, p) { return [sd * p[0], b.at.y + p[1], b.at.z + (p[2] || 0)]; }

// ---------------------------------------------------------------- building it
  build(L) {
    const K = this.K = new Kit(), ends = this.ax.map(() => ({ damper: [null, null], tie: null }));
    this.ax.forEach((b, i) => {
      const g = b.g; b.damper = ends[i].damper; b.tie = null;
      this.sc = g.heavy ? 1.35 : this.spec.road ? 0.8 : 1;
      if (g.kind === 'live') this.beam(b, L); else this.independent(b, L);
      ends[i].tie = b.tie;
    });
    if (!this.spec.road) this.propshafts(L);
    if (RAILS.has(this.spec.id) && L.frame) this.rails(L);
    const g = K.build(); g.userData.ends = ends; this.K = null; return g;
  }

  /** A rubber bushing in its sleeve, lying along an axis, and the bolt through it. */
  bush(p, axis, A, B, w, r = 0.024, len = 0.055, stuff = S.arm) {
    const K = this.K; r *= this.sc; len *= this.sc;
    K.add(barrel(p, axis, len, r, 12), stuff, A, B, w); K.add(barrel(p, axis, len + 0.012, r * 0.72, 10), S.rubber, A, B, w);
    K.small = true; K.add(barrel(p, axis, len + 0.05, r * 0.3, 6, 0.001), S.zinc, A, B, w); K.add(barrel(p, axis, len + 0.036, r * 0.55, 6, 0.001), S.zinc, A, B, w); K.small = false;
  }
  /** The two ears a bushing is bolted between, from it to where they are welded on (to: [x, y]; z its place along). */
  ears(p, to, bone = 0, wide = 0.036, stuff = S.frame) {
    const r = 0.03 * this.sc, d = [to[0] - p[0], to[1] - p[1]], l = Math.hypot(...d) || 1, n = [-d[1] / l * r, d[0] / l * r], e = [d[0] / l * r, d[1] / l * r], w = 1.7;
    for (const s of [1, -1]) { const z = p[2] + s * wide * this.sc; this.K.add(plate([[p[0] - e[0] * 0.8 + n[0] * 0.5, p[1] - e[1] * 0.8 + n[1] * 0.5, z], [p[0] - e[0] * 0.8 - n[0] * 0.5, p[1] - e[1] * 0.8 - n[1] * 0.5, z], [p[0] - n[0], p[1] - n[1], z], [to[0] - n[0] * w, to[1] - n[1] * w, z], [to[0] + n[0] * w, to[1] + n[1] * w, z], [p[0] + n[0], p[1] + n[1], z]], [0, 0, 1], 0.006), stuff, bone); }
  }
  /** A ball joint at p, its stud pointing up or down (s). */
  ball(p, s, bone) {
    const K = this.K, r = 0.025 * this.sc, h = 0.03 * this.sc;
    K.add(turned(add(p, 0, -s * h, 0), add(p, 0, s * h, 0), [[0, r * 0.7], [h * 0.25, r], [h * 1.1, r], [h * 1.25, r * 0.85], [h * 1.95, r * 0.5]], 14), S.iron, bone);
    K.add(bellows(add(p, 0, s * h * 0.35, 0), add(p, 0, s * h * 1.35, 0), r * 0.95, r * 0.5, 2, 12), S.rubber, bone);
  }

  /** An arm from its inner bushings (at I: [x, y], Z along the car) to its ball joint at O. */
  arm(b, sd, I, O, Z, bone, lower) {
    const K = this.K, g = b.g, sc = this.sc, st = g.metal === 'alu' ? S.alu : S.arm, one = Math.abs(Z[0] - Z[1]) < 0.03, k = lower ? 1 : 0.72, zo = lower ? 0 : 0;
    const E = this.pt(b, sd, [O[0], O[1], zo]), ins = (one ? [Z[0]] : Z).map((z) => this.pt(b, sd, [I[0], I[1], z])), w = (x) => (x - sd * I[0]) / (sd * (O[0] - I[0]));
    const [a, h, box] = g.look === 'tube' ? [0.016, 0.016, 0] : g.look === 'stamped' ? [0.03, 0.021, 0.85] : g.look === 'clamshell' ? [0.034, 0.027, 0.95] : g.look === 'crescent' ? [0.022, 0.018, 0.5] : [0.021, 0.02, 0.62];
    for (const p of ins) {
      const m = mix(p, E, 0.5), bow = lower ? -0.008 : 0.006, off = one ? 0 : (p[2] - E[2]) * (g.look === 'crescent' ? 0.32 : 0.1);
      K.add(sweep([p, add(mix(p, E, 0.25), 0, bow * 0.7, off * 0.7), add(m, 0, bow, off), add(mix(p, E, 0.78), 0, bow * 0.6, off * 0.4), E], [[a * 0.85 * k * sc, h * k * sc], [a * k * sc, h * 1.15 * k * sc], [a * 1.1 * k * sc, h * 1.2 * k * sc], [a * 1.1 * k * sc, h * 1.1 * k * sc], [a * 1.15 * k * sc, h * k * sc]], { box }), st, 0, bone, w);
      this.bush(p, 2, 0, bone, w, lower ? 0.026 : 0.021, lower ? 0.056 : 0.042, st);
    }
    if (!one) {
      // the web between its legs, out by the ball joint, and on a lower arm the beam across that the spring stands on
      const q = [mix(ins[0], E, 0.52), mix(ins[1], E, 0.52)]; K.add(plate([q[0], E, q[1]], [0, 1, 0], (g.look === 'forged' ? 0.012 : 0.008) * sc), st, 0, bone, w);
      if (lower) { const t = b.g.spring.at ?? 0.5; if (g.spring.kind !== 'torsion' && g.kind !== 'strut') K.add(sweep([mix(ins[0], E, t), mix(ins[1], E, t)], [0.024 * sc, 0.02 * sc], { box: 0.8 }), st, 0, bone, w); }
    }
    this.ball(E, lower ? 1 : -1, bone);
    return ins;
  }

  /** A straight link with a bushing at each end: from p (on bone A) to q (on bone B). */
  link(p, q, A, B, stuff, r = 0.013, axis = 2) { const w = along(p, q), K = this.K, d = 0.02 * this.sc / dist(p, q); K.add(sweep([mix(p, q, d), mix(p, q, 0.5), mix(p, q, 1 - d)], [r * 1.1 * this.sc, r * this.sc], { box: 0.2, seg: 8 }), stuff, A, B, w); this.bush(p, axis, A, A, 0, 0.02, 0.042, stuff); this.bush(q, axis, B, B, 0, 0.02, 0.042, stuff); }

  independent(b, L) {
    const g = b.g, K = this.K, sc = this.sc, up = this.lift - g.raise, front = g.front, trail = g.kind === 'trailing', strut = g.kind === 'strut', alu = g.metal === 'alu';
    // the cradle: what the lower arms are bolted to: two rails along the car and a member across at each end
    const li = trail ? [g.in[0] + 0.08, g.in[1]] : g.li, Z = trail ? [g.in[2] + 0.1, -0.12] : [Math.max(g.loZ[0], 0.1), Math.min(g.loZ[1], -0.14)], xr = li[0] - 0.072, yr = li[1] + up + (this.spec.road ? 0.012 : 0.035), cr = this.spec.road && alu ? S.cast : S.frame;
    const rail = (sd) => [this.pt(b, sd, [xr, yr, Z[0] + 0.09]), this.pt(b, sd, [xr, yr, Z[1] - 0.09])];
    for (const sd of [1, -1]) K.add(sweep(rail(sd), [0.026 * sc, 0.032 * sc], { box: 0.95 }), cr);
    for (const [z, y] of [[Z[0] + 0.07, 0], [Z[1] - 0.07, 0.005]]) K.add(sweep([this.pt(b, 1, [xr, yr + y, z]), this.pt(b, 1, [xr * 0.55, yr + y - 0.008, z]), this.pt(b, -1, [xr * 0.55, yr + y - 0.008, z]), this.pt(b, -1, [xr, yr + y, z])], [0.036 * sc, 0.024 * sc], { box: 0.9 }), cr);
    // (its four mounts, up to the body or the frame: rubber, on a bolt)
    for (const sd of [1, -1]) for (const z of [Z[0] + 0.07, Z[1] - 0.07]) { const a = this.pt(b, sd, [xr, yr + 0.02, z]), h = this.spec.road ? 0.09 : 0.15; K.add(rod(a, add(a, 0, h, 0), 0.02 * sc, 0.026 * sc, 12), cr); K.add(barrel(add(a, 0, h * 0.45, 0), 1, 0.045, 0.034 * sc, 14), S.rubber); K.add(barrel(add(a, 0, -0.045 * sc, 0), 1, 0.014, 0.013, 6, 0.001), S.zinc); }
    // what drives it
    const dy = g.geared || 0;
    if (g.drive === 'diff') this.diff(b, dy); else if (g.drive === 'motor') this.motor(b);
    if (front && g.steer) this.rack(b); else if (!trail) for (const sd of [1, -1]) this.toeLink(b, sd);
    [1, -1].forEach((sd, k) => {
      const s = b.side[k], w = g.w;
      if (trail) this.trailingArm(b, sd, k, s); else {
        const ins = this.lowerArms(b, sd, s);
        for (const p of ins) this.ears(p, [sd * (xr + 0.012), b.at.y + yr]);
        if (!strut) this.upperArms(b, sd, s, xr, yr);
        this.knuckle(b, sd, s);
      }
      if (g.drive) {
        const a = this.pt(b, sd, [0.14, dy, 0]), e = this.pt(b, sd, [w - 0.035, dy, 0]), B = trail ? s.hub : s.mid, t = along(a, e), l = dist(a, e), r = 0.0135 * sc + 0.0015;
        K.add(rod(a, e, r), S.shaft, 0, B, t);
        K.add(turned(add(a, -sd * 0.035, 0, 0), a, [[0, 0.03 * sc], [0.008, 0.044 * sc], [0.035, 0.044 * sc]], 14), S.iron);
        K.add(bellows(a, mix(a, e, 0.085 / l), 0.042 * sc, r * 1.3, 4), S.rubber, 0, B, t);
        K.add(bellows(e, mix(e, a, 0.085 / l), 0.044 * sc, r * 1.3, 4), S.rubber, 0, B, t);
        K.add(turned(e, add(e, sd * 0.05, 0, 0), [[0, 0.045 * sc], [0.03, 0.049 * sc], [0.05, 0.04 * sc]], 14), S.iron, s.hub);
      }
      this.springs(b, sd, k, s, L);
      if (g.bar && !trail) this.antiroll(b, sd, s, xr, yr);
    });
    if (g.bar) this.barAcross(b, trail ? 0.3 : g.li[0] + (g.lb[0] - g.li[0]) * 0.4, xr, yr);
  }

  /** The lower arm (or, on some struts and links, the two or three links in its place), and its inner bushings' places. */
  lowerArms(b, sd, s) {
    const g = b.g, st = g.metal === 'alu' ? S.alu : S.arm, P = (p) => this.pt(b, sd, p);
    if (g.links === 'double') {
      // (two links, one near square across the car, one slanting ahead: they meet in the wheel, not at a joint)
      const a = P([g.li[0], g.li[1], -0.06]), q = P([g.lb[0], g.lb[1], -0.03]), c = P([g.li[0], g.li[1], 0.26]), e = P([g.lb[0], g.lb[1], 0.045]);
      this.link(a, q, 0, s.lo, st, 0.018); this.link(c, e, 0, s.lo, st, 0.015); return [a, c];
    }
    if (g.links === 'dual') {
      const o = [0.09, -0.11].map((z) => [P([g.li[0], g.li[1], z]), P([g.lb[0], g.lb[1], z])]); for (const [a, q] of o) this.link(a, q, 0, s.lo, st, 0.013);
      this.link(P([g.lb[0] - 0.06, g.lb[1] + 0.01, 0.62]), P([g.lb[0] - 0.02, g.lb[1], 0.03]), 0, s.lo, st, 0.015, 0); return o.map((q) => q[0]);
    }
    if (g.links === 'tension') {
      const a = P([g.li[0], g.li[1], 0]), q = P([g.lb[0], g.lb[1], 0]); this.link(a, q, 0, s.lo, st, 0.021);
      this.link(P([g.li[0] + 0.08, g.li[1] + 0.02, 0.42]), P([g.li[0] + (g.lb[0] - g.li[0]) * 0.72, g.lb[1], 0.03]), 0, s.lo, st, 0.016); this.ball(q, 1, s.lo); return [a];
    }
    if (g.links === 'trailing') {
      const o = [0.08, -0.12].map((z) => [P([g.li[0], g.li[1], z]), P([g.lb[0], g.lb[1], z * 0.75])]); this.link(o[0][0], o[0][1], 0, s.lo, st, 0.016); this.link(o[1][0], o[1][1], 0, s.lo, st, 0.022);
      this.link(P([g.li[0] + 0.12, g.li[1], 0.5]), P([g.lb[0] - 0.02, g.lb[1], 0.05]), 0, s.lo, st, 0.016); return o.map((q) => q[0]);
    }
    if (g.links === 'five') {
      // (the wide lower link the spring stands on, behind; the guide and pressure links ahead of it)
      const o = [[-0.13, -0.1, 0.03], [0.11, 0.07, 0.015]].map(([z, z2, r]) => [P([g.li[0], g.li[1], z]), P([g.lb[0], g.lb[1], z2]), r]); for (const [a, q, r] of o) this.link(a, q, 0, s.lo, st, r);
      this.link(P([g.li[0] + 0.05, g.li[1] + 0.05, this.spec.road ? 0.34 : 0.5]), P([g.lb[0] - 0.02, g.lb[1] + 0.07, 0.06]), 0, s.lo, st, 0.014); return o.map((q) => q[0]);
    }
    return this.arm(b, sd, g.li, g.lb, g.loZ, s.lo, true);
  }

  upperArms(b, sd, s, xr, yr) {
    const g = b.g, st = g.metal === 'alu' ? S.alu : S.arm, P = (p) => this.pt(b, sd, p); let ins;
    if (g.kind === 'multilink' && g.links !== 'integral') {
      const Zs = g.links === 'five' ? [0.1, -0.09] : g.links === 'tension' ? [-0.02] : [0.08, -0.1]; ins = [];
      for (const z of Zs) { const a = P([g.ui[0] + (z > 0 ? 0.03 : 0), g.ui[1], z]), q = P([g.ub[0], g.ub[1], z * 0.35]); this.link(a, q, 0, s.up, st, g.links === 'tension' ? 0.02 : 0.013); ins.push(a); }
      if (g.links === 'tension') this.ball(P([g.ub[0], g.ub[1], 0]), -1, s.up);
    } else ins = this.arm(b, sd, g.ui, g.ub, g.upZ, s.up, false);
    if (g.links === 'integral') this.link(P([g.lb[0] - 0.05, g.lb[1] + 0.02, -0.12]), P([g.lb[0] - 0.03, 0.08, -0.12]), s.lo, s.hub, st, 0.011);
    // the tower they are bolted to, up from the cradle
    const x = g.ui[0] - 0.055;
    for (const p of ins) { this.ears(p, [sd * (x - 0.01), p[1] - 0.01], 0, 0.028); this.K.add(sweep([[sd * xr, b.at.y + yr, p[2]], [sd * (xr + x) / 2, b.at.y + (yr + g.ui[1]) / 2, p[2]], [sd * x, p[1] + 0.03, p[2]]], [0.02 * this.sc, 0.024 * this.sc], { box: 0.9, up: [0, 0, 1] }), S.frame); }
  }

  /** The upright the wheel turns on, from its lower joint past the hub to its upper one (or to the strut). */
  knuckle(b, sd, s) {
    const g = b.g, K = this.K, sc = this.sc, st = g.metal === 'alu' ? S.alu : S.iron, w = g.w, P = (x, y, z = 0) => this.pt(b, sd, [x, y, z]), bone = s.steer, x0 = w + 0.022;
    const top = g.kind === 'strut' ? [g.top[0], g.top[1]] : g.ub, lo = P(g.lb[0], g.lb[1] + 0.022), hi = g.kind === 'strut' ? P(g.lb[0] + (top[0] - g.lb[0]) * 0.32 - 0.01, 0.13) : P(top[0], top[1] - 0.02);
    const path = g.tall ? [lo, P(x0 + 0.012, -0.045), P(x0 + 0.014, 0.06), P(Math.min(x0, w - 0.012), g.ub[1] * 0.55), P(top[0] + 0.012, g.ub[1] * 0.82), hi] : [lo, P(x0 + 0.012, -0.05), P(x0 + 0.012, 0.055), hi];
    const z = [[0.024, 0.022], [0.034, 0.028], [0.034, 0.028], [0.024, 0.018], [0.02, 0.016], [0.018, 0.016]];
    K.add(sweep(path, z.slice(0, path.length).map((q) => [q[0] * sc, q[1] * sc]), { up: [1, 0, 0], box: 0.55 }), st, bone);
    K.add(turned(P(w - 0.012, 0), P(w + 0.075, 0), [[0, 0.036 * sc], [0.012, 0.052 * sc], [0.045, 0.058 * sc], [0.05, 0.068 * sc], [0.087, 0.068 * sc]], 16), st, bone);
    if (g.geared) {
      // a geared hub: the shaft comes in at the top of its case and drives the wheel below through a pair of gears
      K.add(sweep([P(w - 0.02, g.geared + 0.045), P(w - 0.02, g.geared), P(w - 0.02, 0), P(w - 0.02, -0.055)], [[0.06, 0.036], [0.1, 0.042], [0.115, 0.042], [0.07, 0.036]], { up: [1, 0, 0], box: 0.5, seg: 14 }), S.iron, bone);
      K.small = true; for (let q = 0; q < 10; q++) { const a = q / 10 * Math.PI * 2, c = P(w - 0.066, (Math.sin(a) > 0 ? g.geared : 0) + Math.sin(a) * 0.075, Math.cos(a) * 0.082); K.add(barrel(c, 0, 0.012, 0.007, 6, 0.001), S.zinc, bone); } K.small = false;
    }
    if (g.front) { const e = P(w - 0.012, g.lb[1] * 0.4, g.steer * ARM); K.add(sweep([P(x0, g.lb[1] * 0.35, 0), P(x0 - 0.006, g.lb[1] * 0.4, g.steer * ARM * 0.6), e], [[0.014 * sc, 0.02 * sc], [0.012 * sc, 0.015 * sc], [0.013 * sc, 0.013 * sc]], { box: 0.6 }), st, bone); }
  }

  /** The steering rack across the car, its boots, and the tie rods to the knuckles' arms. */
  rack(b) {
    const g = b.g, K = this.K, sc = this.sc, z = g.steer * (ARM + 0.012), y = g.lb[1] * 0.4, xi = g.li[0] + 0.005, yi = y + (g.li[1] - g.raise - g.lb[1]) * 0.6, E = [1, -1].map((sd) => this.pt(b, sd, [g.w - 0.012, y, g.steer * ARM]));
    b.tie = E;
    K.add(turned(this.pt(b, 1, [xi - 0.1, yi, z]), this.pt(b, -1, [xi - 0.1, yi, z]), [[0, 0.024 * sc], [0.03, 0.021 * sc], [xi - 0.25, 0.021 * sc], [xi - 0.24, 0.033 * sc], [xi - 0.12, 0.033 * sc], [xi - 0.11, 0.021 * sc], [2 * xi - 0.23, 0.021 * sc], [2 * xi - 0.2, 0.024 * sc]], 14), S.cast);
    K.add(rod(this.pt(b, 1, [0.17, yi + 0.02, z]), this.pt(b, 1, [0.19, yi + 0.1, z - g.steer * 0.03]), 0.024 * sc, 0.02 * sc, 12), S.cast);
    [1, -1].forEach((sd, k) => {
      const s = b.side[k], i = this.pt(b, sd, [xi, yi, z]), e = E[k], h = this.pt(b, sd, [xi - 0.1, yi, z]);
      K.add(bellows(h, i, 0.025 * sc, 0.012 * sc, 6, 10), S.rubber, 0, b.rack, along(h, i));
      K.add(rod(i, e, 0.0085 * sc + 0.001), S.shaft, b.rack, s.end, along(i, e)); K.add(rod(mix(i, e, 0.62), mix(i, e, 0.86), 0.012 * sc), S.zinc, b.rack, s.end, along(i, e));
      this.ball(e, -1, s.end);
    });
    for (const sd of [1, -1]) K.add(barrel(this.pt(b, sd, [xi - 0.16, yi, z]), 0, 0.03, 0.03 * sc, 12), S.rubber);
  }
  /** At the back: the link that holds the wheel straight, from the cradle to its carrier. */
  toeLink(b, sd) { const g = b.g, z = (g.steer || -1) * (ARM + 0.045), a = this.pt(b, sd, [g.li[0] - 0.01, g.li[1] + 0.045, z]), q = this.pt(b, sd, [g.lb[0] - 0.02, g.lb[1] + 0.05, z]); this.link(a, q, 0, b.side[sd > 0 ? 0 : 1].lo, g.metal === 'alu' ? S.alu : S.arm, 0.0105); }

  /** The diff on the car's frame, with the two flanges its shafts run from. */
  diff(b, y = 0) {
    const g = b.g, K = this.K, sc = this.sc, st = this.spec.road ? S.cast : S.iron, c = (x, dy = 0, z = 0) => [x, b.at.y + y + dy, b.at.z + z], r = 0.093 * sc, out = g.front ? -1 : 1;
    K.add(turned(c(-0.12), c(0.12), [[0, 0.04], [0.012, 0.058 * sc], [0.05, 0.068 * sc], [0.075, r], [0.13, r * 1.04], [0.17, r * 0.94], [0.2, 0.062 * sc], [0.232, 0.054 * sc], [0.24, 0.04]], 20), st);
    K.add(turned(c(0.012, 0.004, out * 0.05), c(0.012, 0.004, out * 0.24), [[0, 0.08 * sc], [0.06, 0.062 * sc], [0.12, 0.044 * sc], [0.15, 0.042 * sc], [0.155, 0.052 * sc], [0.175, 0.052 * sc], [0.19, 0.03 * sc]], 16), st);
    for (let q = 0; q < 6; q++) { const a = q / 6 * Math.PI * 2 + 0.3, e = [Math.cos(a), Math.sin(a)]; K.add(sweep([c(-0.055, e[1] * r * 0.8, e[0] * r * 0.8), c(0.01, e[1] * r * 1.06, e[0] * r * 1.06), c(0.075, e[1] * r * 0.8, e[0] * r * 0.8)], [0.004, 0.008], { box: 0.9, seg: 6, up: [0, e[1], e[0]] }), st); }
    K.small = true; for (let q = 0; q < 10; q++) { const a = q / 10 * Math.PI * 2; K.add(barrel(c(0.045, Math.sin(a) * r * 1.02, Math.cos(a) * r * 1.02), 0, 0.03, 0.0065, 6, 0.001), S.zinc); } K.small = false;
    if (g.inboard) for (const sd of [1, -1]) { K.add(barrel(c(sd * 0.165), 0, 0.022, 0.15, 28), S.disc); K.add(sweep([c(sd * 0.165, 0.1, -out * 0.09), c(sd * 0.165, 0.045, -out * 0.13), c(sd * 0.165, -0.03, -out * 0.135)], [0.036, 0.03], { box: 0.8, up: [0, 0.3, -1] }), S.iron); }
    // its mounts to the cradle
    for (const sd of [1, -1]) K.add(sweep([c(sd * 0.06, 0.05, -out * 0.03), c(sd * 0.12, 0.07, -out * 0.12), [sd * (g.kind === 'trailing' ? 0.2 : g.li[0] - 0.09), b.at.y + (g.li?.[1] ?? 0) + this.lift - g.raise + 0.05, b.at.z - out * 0.2]], [0.02 * sc, 0.016 * sc], { box: 0.8 }), st);
  }
  /** An electric drive unit: the motor lying across the car beside the axle line, its gearbox, inverter and cables. */
  motor(b) {
    const g = b.g, K = this.K, o = g.front ? -1 : 1, c = (x, y, z) => [x, b.at.y + y, b.at.z + z], z = o * 0.17, y = 0.035;
    K.add(turned(c(-0.24, y, z), c(0.13, y, z), [[0, 0.06], [0.01, 0.1], [0.03, 0.118], [0.33, 0.118], [0.35, 0.112], [0.37, 0.09]], 24), S.cast);
    for (let q = 0; q < 7; q++) { const x = -0.2 + q * 0.045; K.add(barrel(c(x, y, z), 0, 0.009, 0.125, 24, 0.002), S.cast); }
    K.add(sweep([c(0.15, y + 0.01, z + o * 0.03), c(0.15, y, z), c(0.15, 0.01, z * 0.5), c(0.15, 0, 0), c(0.15, -0.005, -o * 0.05)], [[0.03, 0.05], [0.05, 0.115], [0.052, 0.105], [0.05, 0.09], [0.03, 0.045]], { up: [0, 1, 0], box: 0.55, seg: 14 }), S.cast);
    K.add(turned(c(-0.13, 0, 0), c(0.12, 0, 0), [[0, 0.03], [0.01, 0.036], [0.24, 0.036], [0.25, 0.03]], 14), S.cast);
    K.add(sweep([c(-0.2, y + 0.15, z), c(0.08, y + 0.15, z)], [0.1, 0.035], { box: 0.95, up: [0, 1, 0] }), S.black);
    for (const q of [0, 1, 2]) K.add(sweep([c(-0.2 + q * 0.03, y + 0.15, z + o * 0.09), c(-0.22 + q * 0.03, y + 0.16, z + o * 0.18), c(-0.24 + q * 0.03, y + 0.2, z + o * 0.34)], [0.009, 0.009], { box: 0, seg: 8 }), S.copper);
    for (const sd of [1, -1]) K.add(sweep([c(sd * 0.13, y + 0.06, z), [sd * (g.li[0] - 0.09), b.at.y + g.li[1] + this.lift - g.raise + 0.05, b.at.z + z]], [0.024, 0.02], { box: 0.8 }), S.cast);
  }

  // ---- springs and dampers
  springs(b, sd, k, s, L) {
    const g = b.g, sp = g.spring, up = this.lift, P = (p) => this.pt(b, sd, p), kind = sp.kind;
    if (g.kind === 'trailing') {
      if (kind === 'coil') { this.coilOn(b, sd, s, P([g.w - 0.17, -0.055, sp.z]), P([g.w - 0.19, 0.17 + up, sp.z + 0.02]), s.hub, 1, 0.058, 5); this.damper(b, sd, k, s, P([g.w - 0.05, -0.05, -0.1]), P([g.w - 0.1, 0.36 + up, -0.07]), s.hub, 1, {}); }
      else this.damper(b, sd, k, s, P([g.w - 0.05, -0.04, -0.09]), P([g.w - 0.12, 0.38 + up, -0.05]), s.hub, 1, { fat: 1.1 });
      return;
    }
    if (g.kind === 'strut') {
      const T = P([g.top[0], g.top[1] - g.raise + up, 0]), lo = P([g.lb[0] + (g.top[0] - g.lb[0]) * 0.3 - 0.012, 0.03, 0]);
      this.damper(b, sd, k, s, lo, T, s.hub, 1, { strut: true, coil: kind !== 'torsion' });
      if (kind === 'torsion') { const a = P([g.li[0], g.li[1], -0.06]), e = P([g.li[0] - 0.01, g.li[1] + 0.01, -0.62]); this.K.add(rod(a, e, 0.02), S.frame); this.K.add(rod(e, add(e, 0, 0, -0.05), 0.028), S.iron); }
      return;
    }
    const t = sp.at, x = g.li[0] + (g.lb[0] - g.li[0]) * t, y = g.li[1] + (g.lb[1] - g.li[1]) * t, dead = [Math.min(sp.top[0], g.w - 0.06), sp.top[1] + up];
    if (kind === 'coil') {
      const lo = P([x, y + 0.022, sp.z]), hi = P([Math.min(dead[0], x + 0.02), dead[1], sp.z]);
      this.coilOn(b, sd, s, lo, hi, s.lo, t, (this.spec.road ? 0.05 : 0.06) * this.sc, this.spec.road ? 4.5 : 6);
      const inside = g.geared || g.kind === 'wishbone';
      this.damper(b, sd, k, s, inside ? add(lo, 0, 0.01, 0) : P([g.lb[0] - 0.05, g.lb[1] + 0.02, g.links === 'five' ? 0.07 : -0.12]), inside ? add(hi, 0, 0.03, 0) : P([g.w - 0.1, dead[1] + 0.06, g.links === 'five' ? 0.09 : -0.14]), s.lo, inside ? t : 0.9, {});
    } else this.damper(b, sd, k, s, P([x, y + 0.03, sp.z]), P([dead[0], dead[1], sp.z]), s.lo, t, { coil: kind === 'coilover' || (kind === 'hydraulic' && this.spec.road), air: kind === 'air', bypass: sp.bypass, hydraulic: kind === 'hydraulic', fork: !!g.drive && g.drive !== 'motor' });
    // the turret its top is bolted up in
    const T = P([dead[0], dead[1], sp.z]); this.K.add(sweep([add(T, -sd * 0.02, 0.012, 0), add(T, -sd * 0.09, -0.01, 0), [sd * (g.ui[0] - 0.06), b.at.y + g.ui[1] + 0.03, b.at.z + sp.z]], [0.05 * this.sc, 0.012], { box: 0.9, up: [0, 1, 0] }), S.frame);
  }

  /** A coil by itself between its seats: the lower one on bone A (its rise w of it), the upper on the frame. */
  coilOn(b, sd, s, lo, hi, A, w, r, turns) {
    const K = this.K, f = along(lo, hi), wire = r * 0.145;
    K.add(coil(add(lo, 0, wire, 0), add(hi, 0, -wire, 0), r, wire, turns, r * 0.97), this.springStuff(), 0, A, (x, y, z) => w * (1 - f(x, y, z)));
    K.add(turned(add(lo, 0, -0.012, 0), add(lo, 0, 0.012, 0), [[0, r * 1.15], [0.008, r * 1.2], [0.012, r * 0.6], [0.024, r * 0.55]], 18), S.arm, 0, A, w);
    K.add(turned(add(hi, 0, 0.016, 0), add(hi, 0, -0.02, 0), [[0, r * 0.8], [0.004, r * 1.25], [0.014, r * 1.25], [0.018, r * 0.65], [0.036, r * 0.6]], 18), S.frame);
  }
  springStuff() { const l = this.spec.build?.lift || 0; return l === 1 ? S.red : l === 2 ? S.gold : l >= 3 ? S.blue : S.spring; }

  /** A damper from lo (on bone A, its rise w of it) to hi on the frame: with a coil over it, or an air spring. */
  damper(b, sd, k, s, lo, hi, A, w, o) {
    const K = this.K, sc = this.sc * (o.fat || 1), L = dist(lo, hi), at = (m) => mix(lo, hi, m / L), lift = this.spec.build?.lift || 0;
    const D = b.damper[k] = { lo, hi, on: A, w };
    const f = along(lo, hi), r = (o.bypass || lift >= 3 ? 0.032 : o.strut ? 0.027 : o.hydraulic ? 0.034 : 0.025) * sc, body = lift === 1 ? S.red : lift === 2 ? S.gold : lift >= 3 || o.bypass ? S.alu : o.hydraulic ? S.alu : S.black, ax = this.spec.axles[b.g.i];
    // (its rod as long as it goes in, its body as long as it then takes to hold the rod at full stretch)
    const far = (d) => dist(add(lo, 0, d * w, 0), hi), rodIn = Math.min(far(ax.travel - ax.sag), L * 0.76) - 0.006, top = Math.min(L * 0.78, L - 0.08, Math.max(L * 0.5, far(-ax.sag) - rodIn + 0.03));
    if (o.air) {
      // air: the bag of folded rubber rolling down over its piston, under the can on the frame, the damper through it
      K.add(turned(lo, hi, [[0.02, r], [L * 0.4, r], [L * 0.4, r * 0.5]], 14), S.black, s.low);
      K.add(turned(at(L * 0.3), hi, [[0, 0.036 * sc], [0.008, 0.05 * sc], [L * 0.24, 0.056 * sc]], 18), S.black, s.low);
      const a = at(L * 0.4), e = at(L * 0.74), t = along(a, e); K.add(turned(a, e, [[0, 0.05 * sc], [0.004, 0.066 * sc], [L * 0.05, 0.074 * sc], [L * 0.16, 0.072 * sc], [L * 0.34, 0.069 * sc]], 22), S.rubber, s.low, s.top, t);
      K.add(turned(at(L * 0.73), hi, [[0, 0.071 * sc], [0.012, 0.077 * sc], [L * 0.2, 0.077 * sc], [L * 0.24, 0.06 * sc], [L * 0.27, 0.03 * sc]], 22), S.black, s.top);
      for (const q of [0.74, 0.79]) K.add(turned(at(L * q), hi, [[0, 0.0775 * sc], [0.002, 0.08 * sc], [0.009, 0.08 * sc], [0.011, 0.0775 * sc]], 22), S.alu, s.top);
    } else {
      K.add(turned(lo, hi, [[0.018, r * 0.7], [0.026, r], [top - 0.012, r], [top - 0.008, r * 1.12], [top, r * 1.12], [top + 0.004, r * 0.6]], 16), body, s.low);
      D.rod = rodIn; D.body = top;
      K.add(rod(at(L - rodIn), at(L - 0.012), 0.0085 * sc), S.chrome, s.top);
      if (!o.coil) K.add(turned(at(L - rodIn * 0.72), hi, [[0, r * 1.22], [rodIn * 0.72 - 0.03, r * 1.22]], 16, false), S.black, s.top);
    }
    if (o.coil) {
      const R = (o.strut ? 0.066 : 0.052) * sc + (this.spec.road ? 0 : 0.004), a = o.strut ? Math.max(L * 0.42, 0.17) : L * 0.27, wire = R * 0.15, t = along(at(a), at(L - 0.03));
      K.add(coil(at(a + wire), at(L - 0.03 - wire), R, wire, o.strut ? 5 : 7, o.strut ? R * 0.92 : R), this.springStuff(), s.low, s.top, t);
      K.add(turned(at(a - 0.012), hi, [[0, r], [0.004, R * 1.15], [0.012, R * 1.2], [0.016, r]], 20), S.black, s.low);
    }
    if (!o.air) K.add(turned(at(L - 0.034), hi, [[0, 0.03 * sc], [0.006, (o.coil ? 0.066 : 0.034) * sc], [0.02, (o.coil ? 0.066 : 0.034) * sc], [0.036, 0.034 * sc], [0.05, 0.022 * sc]], 18), S.frame, s.top);
    if (o.bypass || lift >= 3) { const x = 0.062 * sc, q = (m) => add(at(m), 0, 0, x); K.add(turned(q(L * 0.1), q(L * 0.5), [[0, 0.02 * sc], [0.006, 0.026 * sc], [L * 0.38, 0.026 * sc], [L * 0.4, 0.02 * sc]], 14), lift >= 3 ? S.blue : S.alu, s.low); K.add(rod(at(L * 0.12), q(L * 0.12), 0.012), S.alu, s.low); }
    if (o.hydraulic) { K.add(turned(add(at(L * 0.55), 0, 0, 0.07), add(at(L * 0.55), 0, 0, 0.17), [[0, 0.02], [0.015, 0.04], [0.045, 0.047], [0.075, 0.04], [0.095, 0.014]], 16), S.black, s.top); K.add(rod(at(L * 0.55), add(at(L * 0.55), 0, 0, 0.075), 0.011), S.zinc, s.top); }
    this.bush(add(lo, 0, 0, 0), 2, 0, A, w, 0.02, 0.05, S.iron);
  }

  // ---- the anti-roll bar of an independent axle: across the cradle, back along each side, and a link down to the arm
  antiroll(b, sd, s, xr, yr) {
    const g = b.g, K = this.K, sc = this.sc, zb = -(g.steer || 1) * 0.29, t = 0.62, x1 = g.li[0] + (g.lb[0] - g.li[0]) * 0.4, x2 = g.li[0] + (g.lb[0] - g.li[0]) * t, ya = g.li[1] + (g.lb[1] - g.li[1]) * t, r = 0.012 * sc + 0.0015;
    const a = this.pt(b, sd, [x1, yr + 0.045, zb]), m = this.pt(b, sd, [x1 + 0.035, yr + 0.045, zb * 0.88]), e = this.pt(b, sd, [x2, Math.max(yr, ya) + 0.075, zb * 0.42]), q = this.pt(b, sd, [x2, ya + 0.012, zb * 0.42]);
    K.add(sweep([a, m, mix(m, e, 0.5), e], [r, r], { box: 0, seg: 10 }), S.arm, 0, s.lo, (x, y, z) => t * (z - a[2]) / (e[2] - a[2]));
    K.add(rod(e, q, 0.006 * sc + 0.001), S.zinc, 0, s.lo, t); K.add(barrel(e, 0, 0.03, 0.013 * sc, 10), S.rubber, 0, s.lo, t); K.add(barrel(q, 0, 0.03, 0.013 * sc, 10), S.rubber, 0, s.lo, t);
    const p = this.pt(b, sd, [xr, yr + 0.045, zb]); K.add(barrel(p, 0, 0.034, 0.024 * sc, 12), S.rubber); K.add(barrel(p, 0, 0.02, 0.028 * sc, 12), S.zinc);
  }
  barAcross(b, x, xr, yr) { const g = b.g, z = g.kind === 'trailing' ? -0.2 : -(g.steer || 1) * 0.29, r = 0.012 * this.sc + 0.0015, y = yr + 0.045; this.K.add(sweep([this.pt(b, 1, [x, y, z]), this.pt(b, 1, [x * 0.6, y, z]), this.pt(b, -1, [x * 0.6, y, z]), this.pt(b, -1, [x, y, z])], [r, r], { box: 0, seg: 10 }), S.arm); }

  /** A semi-trailing arm: from its two pivots ahead back to the wheel, all one piece with the hub's carrier. */
  trailingArm(b, sd, k, s) {
    const g = b.g, K = this.K, st = g.metal === 'alu' ? S.alu : S.arm, P = (p) => this.pt(b, sd, p), w = g.w, B = s.hub, cast = g.look === 'cast';
    const i = P(g.in), o = P(g.out), e = P([w - 0.035, -0.015, 0]);
    K.add(sweep([i, add(mix(i, e, 0.45), 0, -0.012, 0.02), add(e, -sd * 0.03, -0.01, 0.02), e], [[0.026, 0.022], [0.04, 0.03], [0.05, 0.036], [0.04, 0.036]], { box: cast ? 0.55 : 0.85 }), st, B);
    K.add(sweep([o, add(mix(o, e, 0.5), 0, -0.01, 0), e], [[0.024, 0.022], [0.036, 0.03], [0.042, 0.036]], { box: cast ? 0.55 : 0.85 }), st, B);
    K.add(plate([mix(i, e, 0.55), mix(o, e, 0.3), add(e, 0, 0, 0.02)], [0, 1, 0], cast ? 0.022 : 0.012), st, B);
    K.add(turned(P([w - 0.045, 0, 0]), P([w + 0.07, 0, 0]), [[0, 0.05], [0.02, 0.062], [0.075, 0.062], [0.08, 0.072], [0.115, 0.072]], 16), st, B);
    for (const p of [i, o]) { K.add(barrel(p, 0, 0.06, 0.028, 14), st, B); K.add(barrel(p, 0, 0.074, 0.02, 12), S.rubber); K.add(barrel(p, 0, 0.11, 0.007, 6, 0.001), S.zinc); for (const q of [1, -1]) K.add(plate([add(p, q * 0.044, -0.03, -0.03), add(p, q * 0.044, -0.03, 0.03), add(p, q * 0.044, 0.07 + this.lift - g.raise, 0.05), add(p, q * 0.044, 0.07 + this.lift - g.raise, -0.05)], [1, 0, 0], 0.006), S.frame); }
    if (k === 0) {
      // the member across the car that the arms hang from: the 911's is the tube its torsion bars lie in
      const z = Math.max(g.in[2], g.out[2]) + (cast ? 0.05 : 0.03), y = g.in[1] + this.lift - g.raise + (cast ? 0.03 : 0.07), X = g.out[0] + 0.02; K.add(cast ? turned(this.pt(b, 1, [X, y, z]), this.pt(b, -1, [X, y, z]), [[0, 0.04], [0.02, 0.046], [0.1, 0.036], [2 * X - 0.1, 0.036], [2 * X - 0.02, 0.046], [2 * X, 0.04]], 18) : sweep([this.pt(b, 1, [X, y, z]), this.pt(b, 1, [0.14, y, g.in[2]]), this.pt(b, -1, [0.14, y, g.in[2]]), this.pt(b, -1, [X, y, z])], [0.04, 0.03], { box: 0.9 }), S.frame);
    }
    if (cast) { const a = P([g.out[0] + 0.05, g.in[1] + 0.03, g.out[2] + 0.05]); K.add(sweep([a, P([w - 0.03, -0.01, 0.06])], [0.005, 0.045], { box: 0.95 }), S.arm, 0, B, along(a, P([w - 0.03, -0.01, 0.06]))); }
  }

  // ---------------------------------------------------------------- a beam axle
  beam(b, L) {
    const g = b.g, K = this.K, sc = this.sc, f = g.front, B = b.beam, prop = f ? -1 : 1, heavy = g.heavy, r = heavy ? 0.07 : this.spec.axles[g.i].mass > 200 ? 0.047 : 0.041, up = g.portal ? 0.21 : 0, dd = g.diffDrop, rp = g.portal ? 0.17 : dd * 0.86, dy = g.portal ? up : rp - dd, X = g.diffX;
    const c = (x, y = 0, z = 0) => [x, b.at.y + y, b.at.z + z], end = g.w - (g.portal ? 0.02 : 0.05), st = S.iron;
    // the housing: the tubes swelling into the case of the diff, its cover and its pinion's nose
    K.add(turned(c(-end, up), c(end, up), [[0, r], [end + X - 0.2, r], [end + X - 0.12, r * 1.5], [end + X - 0.04, rp * 0.72], [end + X + 0.04, rp * 0.72], [end + X + 0.12, r * 1.5], [end + X + 0.2, r], [2 * end, r]], 18), st, B);
    const back = 0.62 * rp; K.add(turned(c(X, dy, -prop * back), c(X, dy, prop * (rp + 0.16)), [[0, rp * 0.35], [rp * 0.14, rp * 0.7], [rp * 0.3, rp * 0.88], [rp * 0.38, rp * 0.9], [rp * 0.38, rp], [rp * 0.56, rp], [rp * 0.56, rp * 0.93], [rp * 0.95, rp * 0.86], [rp * 1.3, rp * 0.55], [rp * 1.55, rp * 0.4], [back + rp + 0.08, rp * 0.36], [back + rp + 0.085, 0.052 * sc], [back + rp + 0.105, 0.052 * sc], [back + rp + 0.12, 0.028 * sc]], 24), st, B);
    K.small = true; for (let q = 0; q < 12; q++) { const a = q / 12 * Math.PI * 2; K.add(barrel(c(X + Math.cos(a) * rp * 0.94, dy + Math.sin(a) * rp * 0.94, -prop * rp * 0.23), 2, 0.018, 0.0075 * sc, 6, 0.001), S.zinc, B); } K.small = false;
    for (const q of [1, -1]) K.add(plate([c(X + q * rp * 0.55, dy + rp * 0.6), c(X + q * (rp + 0.09), up + r * 0.9), c(X + q * (rp + 0.09), up - r * 0.9), c(X + q * rp * 0.55, dy - rp * 0.6)], [0, 0, 1], 0.012 * sc), st, B);
    const fy = Math.max(0.2, (L.frame?.y ?? 0.5) + (this.spec.raise || 0) - this.spec.cgHeight - b.at.y);       // (where the frame's underside is over the axle)
    [1, -1].forEach((sd, k) => {
      const s = b.side[k], P = (x, y, z = 0) => c(sd * x, y, z);
      this.beamEnd(b, sd, s, r, up);
      if (g.spring.kind === 'leaf') this.leaves(b, sd, k, s, r, fy, L); else this.beamSprings(b, sd, k, s, r, up, L, fy);
      for (const l of g.links) {
        const a = P(l.a[0], l.a[1], l.a[2]), e = P(l.b[0], l.b[1], l.b[2]), w = along(a, e), top = Math.max(fy, l.a[1] + 0.09);
        if (l.radius) {
          // a radius arm: one long forging, held to the axle by two bushings, ahead of it and behind
          const q = Math.sign(l.a[2] - l.b[2]) || 1, A = P(l.a[0], l.a[1], l.a[2]), M = P(l.a[0], -r - 0.045, q * 0.13), N = P(l.a[0], -r - 0.045, -q * 0.09);
          K.add(sweep([A, mix(A, M, 0.5), M, N], [[0.017 * sc, 0.024 * sc], [0.019 * sc, 0.034 * sc], [0.02 * sc, 0.036 * sc], [0.018 * sc, 0.024 * sc]], { box: 0.75 }), S.arm, 0, B, w);
          this.bush(A, 0, 0, 0, 0, 0.034, 0.06); for (const z of [q * 0.085, -q * 0.085]) { const p = P(l.a[0], -r - 0.012, z); this.bush(p, 0, B, B, 0, 0.026, 0.055); K.add(sweep([p, P(l.a[0], 0, z * 0.3)], [0.028 * sc, 0.022 * sc], { box: 0.8, up: [1, 0, 0] }), st, B); }
        } else { K.add(sweep([a, mix(a, e, 0.5), e], [l.r * sc, l.r * 0.95 * sc], { box: l.r > 0.024 ? 0.75 : 0.1 }), S.arm, 0, B, w); this.bush(a, 0, 0, 0, 0, 0.027, 0.055); this.bush(e, 0, B, B, 0, 0.027, 0.055); K.add(sweep([e, P(l.b[0], up + (l.b[1] > 0 ? 0.02 : -0.01), 0)], [0.03 * sc, 0.018 * sc], { box: 0.9, up: [1, 0, 0] }), st, B); }
        for (const q of [0.036, -0.036]) K.add(plate([add(a, q * sc, -0.035, -0.035), add(a, q * sc, -0.035, 0.035), add(a, q * sc, top - l.a[1], 0.06), add(a, q * sc, top - l.a[1], -0.06)], [1, 0, 0], 0.007), S.frame);
      }
    });
    if (g.across?.kind === 'rod') {
      const a = c(...g.across.a), e = c(...g.across.b), w = along(a, e), z = g.across.b[2];
      K.add(sweep([a, mix(a, e, 0.08), add(mix(a, e, 0.5), 0, 0.012, 0), mix(a, e, 0.92), e], [0.0165 * sc, 0.0165 * sc], { box: 0, seg: 12 }), S.arm, 0, b.pan, w); this.bush(a, 2, 0, 0, 0, 0.026, 0.05); this.bush(e, 2, b.pan, b.pan, 0, 0.026, 0.05);
      this.ears(a, [a[0], b.at.y + Math.max(fy, g.across.a[1] + 0.1)], 0, 0.034); K.add(sweep([e, [e[0], b.at.y + (e[1] - b.at.y) * 0.5 + up * 0.5, b.at.z + z * 0.6], [e[0], b.at.y + up, b.at.z]], [0.036 * sc, 0.014 * sc], { box: 0.9, up: [0, 1, 0] }), st, B);
    } else if (g.across?.kind === 'watts') {
      const { y, z } = g.across, p = c(0, y, z);
      K.add(sweep([add(p, 0, CRANK + 0.012, 0), p, add(p, 0, -CRANK - 0.012, 0)], [[0.018, 0.009], [0.034, 0.011], [0.018, 0.009]], { up: [0, 0, 1], box: 0.5 }), S.alu, b.w1); K.add(barrel(p, 2, 0.05, 0.026, 14), S.iron, B); K.add(rod(p, c(0, y, -rp * 0.4), 0.02), st, B); K.small = true; K.add(barrel(p, 2, 0.066, 0.013, 6, 0.001), S.zinc, B); K.small = false;
      for (const q of [1, -1]) { const a = c(q * 0.5, y + q * CRANK, z), e = c(0, y + q * CRANK, z); K.add(sweep([a, mix(a, e, 0.5), e], [0.0135, 0.0135], { box: 0, seg: 10 }), S.arm, 0, b.w2, along(a, e)); this.bush(a, 2, 0, 0, 0, 0.022, 0.042); this.bush(e, 2, b.w1, b.w1, 0, 0.019, 0.036); this.ears(a, [a[0], b.at.y + Math.max(fy, y + 0.18)], 0, 0.03); }
    }
    if (g.tube) {
      // the torque tube, its shaft inside it, from the diff to the ball it pivots in at the gearbox; a stay each side
      const a = c(X, dy, prop * rp), e = c(0, up + 0.1, prop * g.tube), w = along(e, a); K.add(turned(a, e, [[0, 0.085], [0.06, 0.062], [dist(a, e) - 0.1, 0.055], [dist(a, e) - 0.05, 0.08], [dist(a, e), 0.07]], 18), st, 0, B, w); K.add(turned(add(e, 0, 0, -prop * 0.08), add(e, 0, 0, prop * 0.1), [[0, 0.07], [0.03, 0.1], [0.09, 0.115], [0.18, 0.11]], 20), S.frame);
      for (const sd of [1, -1]) { const q = c(sd * 0.55, up - 0.02, prop * 0.05), t = mix(e, a, 0.12); K.add(rod(q, t, 0.022), S.arm, B, 0, along(q, t)); }
    }
    if (f) this.linkage(b, up, r, fy);
    if (g.bar) {
      const z = f ? 0.3 : -0.3, x = 0.4, y = Math.max(0.12, fy - 0.03), R = 0.0135 * sc; K.add(sweep([c(x, y, z), c(x * 0.6, y, z), c(-x * 0.6, y, z), c(-x, y, z)], [R, R], { box: 0, seg: 10 }), S.arm);
      for (const sd of [1, -1]) { const a = c(sd * x, y, z), e = c(sd * (x + 0.07), y - 0.02, z * 0.35), q = c(sd * (x + 0.07), up + r * 0.6, z * 0.3); K.add(sweep([a, mix(a, e, 0.5), e], [R, R], { box: 0, seg: 10 }), S.arm, 0, B, (u, v, t) => (t - a[2]) / (e[2] - a[2])); K.add(rod(e, q, 0.008), S.zinc, B); K.add(barrel(e, 0, 0.03, 0.016, 10), S.rubber, B); K.add(barrel(q, 0, 0.03, 0.016, 10), S.rubber, B); K.add(barrel(c(sd * x * 0.8, y, z), 0, 0.04, 0.026, 12), S.rubber); K.add(sweep([c(sd * x * 0.8, y, z), c(sd * x * 0.8, fy + 0.02, z)], [0.022, 0.03], { box: 0.9, up: [0, 0, 1] }), S.frame); }
    }
  }

  /** The end of a beam axle: at the back the wheel's bearing and its brake's back plate; in front the yoke and the knuckle that turns in it. */
  beamEnd(b, sd, s, r, up) {
    const g = b.g, K = this.K, sc = this.sc, P = (x, y, z = 0) => this.pt(b, sd, [x, y, z]), w = g.w, B = b.beam, N = s.steer, st = S.iron;
    if (g.portal) {
      // a portal: the axle comes in above the wheel's centre, and a pair of gears in a case takes the drive down to it
      const x = w - 0.045; K.add(sweep([P(x, up + 0.1), P(x, up + 0.03), P(x, 0), P(x, -0.1)], [[0.08, 0.05], [0.135, 0.06], [0.16, 0.06], [0.1, 0.05]], { up: [1, 0, 0], box: 0.45, seg: 16 }), st, N);
      K.small = true; for (let q = 0; q < 12; q++) { const a = q / 12 * Math.PI * 2; K.add(barrel(P(x - 0.06, Math.sin(a) * 0.115 + (Math.sin(a) > 0 ? up * 0.75 : 0), Math.cos(a) * 0.125), 0, 0.016, 0.01, 6, 0.001), S.zinc, N); } K.small = false;
    } else if (g.front) {
      const x = w - 0.045, h = 0.095 * sc; K.add(sweep([P(x - 0.075, 0.0), P(x - 0.045, h * 0.62), P(x - 0.004, h)], [[0.034 * sc, 0.024 * sc], [0.032 * sc, 0.02 * sc], [0.026 * sc, 0.016 * sc]], { box: 0.6, up: [1, 0, 0] }), st, B); K.add(sweep([P(x - 0.075, 0.0), P(x - 0.045, -h * 0.62), P(x - 0.004, -h)], [[0.034 * sc, 0.024 * sc], [0.032 * sc, 0.02 * sc], [0.026 * sc, 0.016 * sc]], { box: 0.6, up: [1, 0, 0] }), st, B);
      this.ball(P(x, h + 0.012), -1, B); this.ball(P(x, -h - 0.012), 1, B);
      K.add(sweep([P(x + 0.006, h * 0.8), P(x + 0.036, h * 0.45), P(x + 0.036, -h * 0.45), P(x + 0.006, -h * 0.8)], [[0.026 * sc, 0.016 * sc], [0.04 * sc, 0.024 * sc], [0.04 * sc, 0.024 * sc], [0.026 * sc, 0.016 * sc]], { up: [1, 0, 0], box: 0.5 }), st, N);
      K.add(bellows(P(x - 0.05, 0), P(x + 0.02, 0), 0.034 * sc, 0.03 * sc, 3), S.rubber, B, N, 0.5);
    } else K.add(turned(P(w - 0.12, 0), P(w - 0.02, 0), [[0, r], [0.05, r * 1.25], [0.08, r * 1.7], [0.1, r * 1.75]], 18), st, B);
    K.add(turned(P(w - 0.03, 0), P(w + 0.07, 0), [[0, 0.05 * sc], [0.03, 0.066 * sc], [0.07, 0.066 * sc], [0.1, 0.06 * sc]], 18), st, N);
    const drum = this.spec.drums === 'both' || (this.spec.drums === 'rear' && !g.front); if (drum && !g.portal) K.add(turned(P(w - 0.018, 0), P(w + 0.07, 0), [[0, 0.13], [0.008, 0.146], [0.02, 0.146], [0.022, 0.138], [0.088, 0.138]], 26), st, N);
  }

  beamSprings(b, sd, k, s, r, up, L, fy) {
    const g = b.g, K = this.K, sc = this.sc, P = (x, y, z = 0) => this.pt(b, sd, [x, y, z]), B = b.beam, x = g.springTrack / 2, o = g.front ? 1 : -1;
    if (g.spring.kind === 'coilover') { const lo = P(x + 0.02, -0.02, o * 0.1), hi = P(x - 0.05, Math.max(0.42 + this.lift, fy + 0.2), o * 0.13); this.damper(b, sd, k, s, lo, hi, B, 1, { coil: true, bypass: g.spring.bypass }); K.add(sweep([lo, P(x + 0.02, 0, 0)], [0.028, 0.02], { box: 0.9 }), S.iron, B); K.add(sweep([add(hi, 0, 0.01, 0), P(x - 0.1, fy, o * 0.1)], [0.05, 0.014], { box: 0.9, up: [0, 0, 1] }), S.frame); return; }
    const top = Math.max(up + r + 0.2, (L.coilY ?? (L.frame?.y ?? 0.5) + 0.1) + (this.spec.raise || 0) - this.spec.cgHeight - b.at.y), rc = g.heavy ? 0.105 : 0.066 * sc;
    const lo = P(x, up + r + 0.014, 0), hi = P(x, top, 0); this.coilOn(b, sd, s, lo, hi, B, 1, rc, g.heavy ? 6.5 : 6); K.add(turned(P(x, up + r * 0.5), lo, [[0, rc * 0.7], [r * 0.5, rc * 1.1]], 16), S.iron, B);
    K.add(turned(add(hi, 0, 0.01, 0), P(x, top - 0.07), [[0, rc * 0.5], [0.03, 0.026 * sc], [0.062, 0.03 * sc], [0.08, 0.018 * sc]], 12), S.rubber);
    K.add(sweep([add(hi, 0, 0.014, 0), P(x - 0.1, Math.max(top + 0.014, fy), 0)], [rc * 1.2, 0.02], { box: 0.9 }), S.frame);
    const d = P(x - 0.01, up - 0.035, -o * (rc + 0.075)), h = P(x - 0.08, top + (g.heavy ? 0.3 : 0.18), -o * (rc + 0.14)); this.damper(b, sd, k, s, d, h, B, 1, { fat: g.heavy ? 1.05 : 1.05 }); K.add(sweep([d, P(x - 0.01, up, 0)], [0.022 * sc, 0.016 * sc], { box: 0.9 }), S.iron, B);
    K.add(sweep([h, P(x - 0.13, Math.max(fy, top - 0.02), -o * (rc + 0.12))], [0.03 * sc, 0.014], { box: 0.9, up: [0, 0, 1] }), S.frame);
  }

  /** A pack of leaves: from its eye on the frame, over (or under) the axle, to the shackle; bending as the axle moves. */
  leaves(b, sd, k, s, r, fy, L) {
    const g = b.g, K = this.K, q = g.spring, B = b.beam, x = g.springTrack / 2, n = q.n, th = q.thick || (g.springTrack < 0.8 ? 0.0065 : 0.009), wd = q.wide || 0.063, F = q.front, R = q.back, under = !!q.under, e = this.lift, Y = under ? -r - 0.012 : r + 0.012 + n * th, arch = q.arch + e;
    const P = (px, y, z) => this.pt(b, sd, [px, y, z]), at = (z) => { const l = z > 0 ? F : R, u = Math.min(1, Math.abs(z) / l); return Y + arch * u * u * (1.5 - 0.5 * u); }, held = (px, y, z) => { const v = z - b.at.z, u = Math.min(1, Math.max(0, (Math.abs(v) - 0.05) / ((v > 0 ? F : R) - 0.05))); return 1 - (3 * u * u - u * u * u) / 2; };
    for (let j = 0; j < n; j++) { const f = 1 - j / n * 0.82, pts = []; for (let i = 0; i <= 14; i++) { const z = -R * f + (R + F) * f * i / 14; pts.push(P(x, at(z) - j * th * 1.06 - (j ? 0.001 : 0), z)); } K.add(sweep(pts, pts.map((_, i) => [wd / 2 * (i === 0 || i === 14 ? 0.8 : 1), th / 2]), { box: 0.95, seg: 8 }), j % 2 ? S.shaft : S.arm, 0, B, held); }
    // the eyes, the hanger in front, the shackle behind
    const a = P(x, at(F) + 0.004, F), c = P(x, at(-R) + 0.004, -R), top = Math.max(fy, arch + Y + 0.1); this.bush(a, 0, 0, 0, 0, 0.024, wd, S.arm); this.bush(c, 0, 0, 0, 0, 0.024, wd, S.arm);
    for (const u of [1, -1]) { const X = u * (wd / 2 + 0.007); K.add(plate([add(a, X, -0.03, -0.03), add(a, X, -0.03, 0.03), add(a, X, top - (a[1] - b.at.y), 0.07), add(a, X, top - (a[1] - b.at.y), -0.05)], [1, 0, 0], 0.007), S.frame); const h = add(c, 0, 0.085, -0.03); K.add(plate([add(c, X, -0.02, 0.018), add(c, X, -0.02, -0.018), add(h, X, 0.02, -0.018), add(h, X, 0.02, 0.018)], [1, 0, 0], 0.007), S.arm); if (u > 0) { this.bush(h, 0, 0, 0, 0, 0.02, wd, S.arm); K.add(sweep([h, add(h, 0, Math.max(0.05, top - (h[1] - b.at.y)), 0)], [0.026, 0.03], { box: 0.9, up: [0, 0, 1] }), S.frame); } }
    // U-bolts round the axle, the plate under them, and the clips that hold the leaves in line
    const yt = Y + 0.012, yb = Y - n * th - 0.004; for (const z of [0.045, -0.045]) for (const u of [1, -1]) { const X = x + u * (wd / 2 + 0.008); K.add(rod(P(X, under ? r + 0.02 : yt, z), P(X, under ? yb - 0.03 : -r - 0.04, z), 0.0068, 0.0068, 8), S.zinc, B); }
    K.add(sweep([P(x, yt, -0.07), P(x, yt, 0.07)], [wd / 2 + 0.018, 0.006], { box: 0.95 }), S.arm, B); K.add(sweep([P(x, under ? yb - 0.012 : -r - 0.022, -0.075), P(x, under ? yb - 0.012 : -r - 0.022, 0.075)], [wd / 2 + 0.02, 0.008], { box: 0.95 }), S.arm, B); if (!under) K.add(sweep([P(x, r + 0.004, -0.06), P(x, r + 0.004, 0.06)], [wd / 2, 0.01], { box: 0.95 }), S.iron, B);
    for (const z of [F * 0.55, -R * 0.55]) { const y = at(z) - th * n * 0.24; K.add(sweep([P(x, y, z - 0.013), P(x, y, z + 0.013)], [wd / 2 + 0.005, th * n * 0.36 + 0.004], { box: 0.95 }), S.arm, 0, B, held); }
    const o = g.front ? -1 : 1, d = P(x - 0.01, -r - 0.035, o * 0.075), h = P(x - 0.09, Math.max(fy + 0.16, 0.36), o * 0.2); this.damper(b, sd, k, s, d, h, B, 1, {}); K.add(sweep([h, P(x - 0.13, fy, o * 0.17)], [0.03, 0.014], { box: 0.9, up: [0, 0, 1] }), S.frame);
  }

  /** A front beam axle's steering: the box on the frame and its drop arm, the drag link over to the far wheel, the tie rod between the two, and a damper on it. */
  linkage(b, up, r, fy) {
    const g = b.g, K = this.K, sc = this.sc, z = ARM, y = 0.02, xe = g.w - 0.07, E = [1, -1].map((sd) => this.pt(b, sd, [xe, y, z])), [l, q] = b.side; b.tie = E;
    [1, -1].forEach((sd, k) => { K.add(sweep([this.pt(b, sd, [g.w - 0.012, 0.03, 0.02]), this.pt(b, sd, [g.w - 0.035, 0.025, z * 0.7]), E[k]], [[0.018 * sc, 0.026 * sc], [0.015 * sc, 0.018 * sc], [0.015 * sc, 0.014 * sc]], { box: 0.6 }), S.iron, b.side[k].steer); this.ball(E[k], 1, b.side[k].end); });
    K.add(sweep([E[0], mix(E[0], E[1], 0.1), mix(E[0], E[1], 0.9), E[1]], [[0.012 * sc, 0.012 * sc], [0.017 * sc, 0.017 * sc], [0.017 * sc, 0.017 * sc], [0.012 * sc, 0.012 * sc]], { box: 0, seg: 12 }), S.shaft, l.end, q.end, along(E[0], E[1]));
    const a = this.pt(b, 1, [0.36, fy - 0.03, z + 0.1]), e = add(E[1], 0.02, 0.035, 0.01), m = this.pt(b, 1, [0.4, fy + 0.07, z + 0.24]);
    K.add(rod(a, e, 0.0145 * sc), S.shaft, b.rack, q.end, along(a, e)); this.ball(a, 1, b.rack); this.ball(e, 1, q.end);
    K.add(sweep([m, add(m, 0, -0.03, -0.06), a], [[0.022, 0.014], [0.02, 0.013], [0.018, 0.012]], { box: 0.6 }), S.iron, 0, b.rack, along(m, a)); K.add(turned(add(m, 0, 0.13, 0), add(m, 0, -0.03, 0), [[0, 0.03], [0.01, 0.05], [0.1, 0.055], [0.13, 0.04], [0.16, 0.03]], 16), S.iron); K.add(turned(add(m, 0, 0.06, -0.09), add(m, 0, 0.06, 0.11), [[0, 0.03], [0.01, 0.042], [0.19, 0.042], [0.2, 0.03]], 16), S.iron);
    const d = mix(E[0], E[1], 0.46), h = mix(E[0], E[1], 0.86), v = [0, -0.005, 0.045]; K.add(rod(add(d, ...v), add(mix(d, h, 0.62), ...v), 0.021), S.black, l.end, q.end, 0.5); K.add(rod(add(mix(d, h, 0.55), ...v), add(h, ...v), 0.0075), S.chrome, l.end, q.end, 0.86);
  }

  /** A ladder frame's two rails and the members across it, where the model has none of its own. */
  rails(L) {
    const f = L.frame, sp = this.spec, K = this.K, y = f.y + 0.045 + (sp.raise || 0) - sp.cgHeight, z = (d) => d - (sp.cgZ || 0), sc = sp.mass < 1500 ? 0.75 : 1, z0 = Math.max(f.z0, sp.axles[1].z - 0.72), z1 = Math.min(f.z1, sp.axles[0].z + 0.62);
    for (const sd of [1, -1]) K.add(sweep([[sd * f.x, y, z(z0)], [sd * f.x, y, z(z1)]], [0.032 * sc, 0.058 * sc], { box: 0.98 }), S.frame);
    for (const d of [z0 + 0.04, sp.axles[1].z + 0.42, (sp.axles[0].z + sp.axles[1].z) / 2, sp.axles[0].z - 0.5, z1 - 0.04]) K.add(sweep([[f.x, y, z(d)], [-f.x, y, z(d)]], [0.036 * sc, 0.03 * sc], { box: 0.9 }), S.frame);
  }

  /** The shafts from the transfer case to each axle, a joint at both ends. */
  propshafts(L) {
    const f = L.frame, sp = this.spec, K = this.K; if (!f) return;
    this.ax.forEach((b, i) => {
      const g = b.g; if (g.drive === 'motor' || g.tube) return;
      const live = g.kind === 'live', o = i ? 1 : -1, dd = g.diffDrop, rp = dd * 0.86, y = live ? rp - dd : g.geared || 0.004, bone = live ? b.beam : 0, r = 0.031 * this.sc;
      const e = [live ? g.diffX : 0.012, b.at.y + y, b.at.z + o * (live ? rp + 0.17 : 0.25)], zc = this.at[0].z - 1.2, a = [live ? Math.max(-0.12, Math.min(0.12, g.diffX)) : 0.05, f.y + 0.03 + (sp.raise || 0) - sp.cgHeight, i ? Math.min(zc - 0.2, (this.at[0].z + this.at[1].z) / 2 + 0.1) : zc + 0.15];
      const w = along(a, e), l = dist(a, e); if (l < 0.25) return;
      K.add(turned(a, e, [[0.03, r * 0.8], [0.05, r], [l - 0.05, r], [l - 0.03, r * 0.8]], 14), S.arm, 0, bone, w);
      for (const p of [a, e]) { const q = p === a ? 0 : bone; K.add(barrel(p, 0, 0.074 * this.sc, 0.015, 10), S.shaft, q); K.add(barrel(p, 1, 0.074 * this.sc, 0.015, 10), S.shaft, q); K.add(turned(add(p, 0, 0, -0.03), add(p, 0, 0, 0.03), [[0, 0.03], [0.012, 0.036], [0.048, 0.036], [0.06, 0.03]], 12), S.iron, q); }
      K.add(turned(add(a, 0, 0, -o * 0.02), add(a, 0, 0, -o * 0.16), [[0, 0.045], [0.02, 0.055], [0.1, 0.08], [0.14, 0.09]], 16), S.cast);
    });
  }

    detail(level) { this.mesh.visible = level < 2; const g = this.mesh.geometry; this.mesh.geometry = level === 0 ? g.userData.whole || g : (g.userData.part ||= part(g)); }
  dispose() { this.skel.dispose(); this.material.dispose(); }
}
/** On a ladder frame their models don't show. */
const RAILS = new Set(['mule', 'bruiser', 'gclass', 'trekker', 'bronco']);
const ARM = 0.13, CRANK = 0.075;        // how long a steering arm is, and half a Watt's crank (m)
/** The same mesh without its smallest parts (they come last). */
function part(g) { const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(g.index); q.setDrawRange(0, g.userData.far); q.userData = { whole: g, cached: true }; q.userData.part = q; return q; }
