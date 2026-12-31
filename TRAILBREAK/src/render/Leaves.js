// Fallen leaves on the roads under the trees ('medium' graphics and up): each a bent little sheet of its own shape and colour, the needles and twigs of a pine wood, birch's yellow, the broad ones of
// the hot countries. A car that goes over them takes them up in its wake, and they flutter down somewhere else and lie there; and now and then one comes down off a tree by itself.
import * as THREE from 'three';
import { SURFACE } from '../physics/Surfaces.js';

const CELL = 4, PER = 14, RANGE = { low: 0, medium: 20, high: 32, ultra: 46, max: 64 }, CAP = 6000, FLY = 180;
// what falls off each kind of tree: the leaf's shape (0 a twig of needles, 1 an oval one with a point, 2 a lobed one), how long (m), its colours as it lies (linear)
const NEEDLE = [0, 0.085, [[0.36, 0.17, 0.06], [0.45, 0.25, 0.09], [0.22, 0.11, 0.045]]], SMALL = [1, 0.06, [[0.5, 0.33, 0.05], [0.42, 0.24, 0.04], [0.25, 0.27, 0.05]]], LOBED = [2, 0.1, [[0.3, 0.13, 0.035], [0.42, 0.18, 0.04], [0.2, 0.1, 0.04], [0.36, 0.28, 0.06]]], BROAD = [1, 0.11, [[0.16, 0.2, 0.04], [0.34, 0.22, 0.05], [0.24, 0.12, 0.04], [0.4, 0.3, 0.06]]];
export const LEAF_OF = { pine: NEEDLE, pine2: NEEDLE, fir: NEEDLE, spruce: NEEDLE, birch: SMALL, oak: LOBED, jungle: BROAD, jungle2: BROAD, mango: BROAD, rubber: LOBED, peepal: BROAD, banana: null, coconut: null, mangrove: BROAD, mangrove2: BROAD, acacia: SMALL, fever: SMALL, baobab: LOBED, bamboo: SMALL, snag: null, deadtree: null, thor: null, snowspruce: null, snowfir: null, snowbirch: null };
const hash = (x, z, k) => { let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(k, 2246822519); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };

function leafGeometry() {
  const g = new THREE.InstancedBufferGeometry(), p = [], uv = [], idx = []; for (let j = 0; j <= 3; j++) for (let i = 0; i <= 2; i++) { const u = i / 2, v = j / 3; p.push(u - 0.5, 0.10 * Math.abs(u - 0.5) + 0.16 * (v - 0.45) ** 2, v - 0.5); uv.push(u, v); }
  for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) { const a = j * 3 + i; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); g.instanceCount = 0; return g;
}

export class Leaves {
  /** ask: { surface(x, z), road(x, z): how high the road is drawn, shade(x, z): how much the trees shut out, kinds(x, z): the kinds of tree there }. */
  constructor(scene, ask, q = 'high') {
    this.scene = scene; this.ask = ask; this.range = RANGE[q] ?? RANGE.high; this.cells = new Map(); this.at = ''; this.fly = []; this.drip = 0; const g = this.geometry = leafGeometry();
    const A = (n) => new THREE.InstancedBufferAttribute(new Float32Array(CAP * n), n).setUsage(THREE.DynamicDrawUsage); g.setAttribute('iAt', (this.iAt = A(4))); g.setAttribute('iTurn', (this.iTurn = A(4))); g.setAttribute('iLook', (this.iLook = A(4)));   // (where and how long; how it lies, a quaternion; its colour and its shape)
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.82, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10 });   // (over the road's wear, which is drawn well over the road itself: render/RoadWear.js)
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iAt, iTurn, iLook;\nvarying vec4 vLook;\nvarying vec2 vLeaf;\nvec3 turned(vec3 v) { return v + 2.0 * cross(iTurn.xyz, cross(iTurn.xyz, v) + iTurn.w * v); }')
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = turned(normalize(vec3(-0.2 * sign(position.x), 1.0, -0.32 * (position.z + 0.05))));')
        .replace('#include <begin_vertex>', 'vLook = iLook; vLeaf = uv;\nfloat wide = iLook.w < 0.5 ? 0.5 : iLook.w < 1.5 ? 0.62 : 0.95; vec3 transformed = turned(position * vec3(wide, 1.0, 1.0) * iAt.w) + iAt.xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vLook;\nvarying vec2 vLeaf;').replace('#include <color_fragment>', `#include <color_fragment>
{ vec2 p = vec2(vLeaf.x * 2.0 - 1.0, vLeaf.y); float a = abs(p.x), y = p.y, in_, rib = 0.0;
  if (vLook.w < 0.5) { float s = fract(y * 9.0 + a * 1.7); in_ = max(step(a, 0.07), step(abs(s - 0.5), 0.17) * step(a, 0.95 * sin(3.1416 * clamp(y * 0.96 + 0.02, 0.0, 1.0))) * step(0.12, y)); }
  else if (vLook.w < 1.5) { in_ = step(a, 0.92 * pow(sin(3.1416 * pow(clamp((y - 0.1) / 0.9, 0.0, 1.0), 0.72)), 0.85)); in_ = max(in_, step(a, 0.05) * step(y, 0.14)); rib = 1.0 - smoothstep(0.0, 0.07, abs(fract(y * 6.0 - a * 1.6) - 0.5)); }
  else { float w = 0.9 * sin(3.1416 * clamp((y - 0.12) / 0.86, 0.0, 1.0)) * (0.62 + 0.38 * cos(y * 25.0 + 0.6)); in_ = max(step(a, w), step(a, 0.05) * step(y, 0.2)); rib = 1.0 - smoothstep(0.0, 0.08, abs(fract(y * 4.0 - a * 1.2) - 0.5)); }
  if (in_ < 0.5) discard;
  diffuseColor.rgb = vLook.rgb * (0.82 + 0.3 * a) * (1.0 - 0.25 * rib) * mix(1.0, 0.6, 1.0 - smoothstep(0.0, 0.09, a)); }`);
    };
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.castShadow = false; this.mesh.visible = false; scene.add(this.mesh);
  }

  setQuality(q) { const r = RANGE[q] ?? RANGE.high; if (r !== this.range) { this.range = r; this.at = ''; if (!r) this.mesh.visible = false; } }

  /** The leaves of one cell: [x, y, z, length, a quaternion, a colour, the shape, how it has lain] each. */
  cell(cx, cz) {
    const key = cx * 65536 + cz, had = this.cells.get(key); if (had) return had; const out = [], A = this.ask, x0 = (cx + 0.5) * CELL, z0 = (cz + 0.5) * CELL; let on = 0;
    // (nothing asked of the country a road does not cross)
    for (const [a, b] of [[0, 0], [1.6, 1.6], [-1.6, 1.6], [1.6, -1.6], [-1.6, -1.6]]) if (A.surface(x0 + a, z0 + b) === SURFACE.ROAD) on++;
    if (on) {
      let s = 0; for (const [a, b] of [[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7], [12, 12], [-12, 12], [12, -12], [-12, -12]]) s += A.shade(x0 + a, z0 + b); const near = Math.min(1, s / 1.4), falls = (A.kinds(x0, z0) || []).map((k) => LEAF_OF[k]).filter(Boolean);
      if (near > 0.02 && falls.length) for (let i = 0; i < 64; i++) {
        const luck = hash(cx * 31 + i, cz, 1) / (near * (0.4 + 0.6 * hash(Math.floor(cx / 3), Math.floor(cz / 3), 2))); if (luck > 1) continue; const x = (cx + hash(cx * 31 + i, cz, 3)) * CELL, z = (cz + hash(cx * 31 + i, cz, 4)) * CELL; if (A.surface(x, z) !== SURFACE.ROAD) continue;
        // (what the wheels leave lying is along the edges)
        if (luck > 0.3 && [[1.7, 0], [-1.7, 0], [0, 1.7], [0, -1.7]].every(([a, b]) => A.surface(x + a, z + b) === SURFACE.ROAD)) continue;
        this.put(out, falls[Math.floor(hash(cx * 31 + i, cz, 5) * falls.length)], x, A.road(x, z) + 0.05, z, (k) => hash(cx * 31 + i, cz, 6 + k));
      }
    }
    this.cells.set(key, out); if (this.cells.size > 3000) for (const k of this.cells.keys()) { this.cells.delete(k); if (this.cells.size <= 2200) break; } return out;
  }

  put(out, kind, x, y, z, roll) { const c = kind[2][Math.floor(roll(0) * kind[2].length)], s = 0.75 + 0.5 * roll(1), e = _e.set((roll(2) - 0.5) * 0.5, roll(3) * 6.283, (roll(4) - 0.5) * 0.5 + (roll(5) < 0.3 ? Math.PI : 0)), q = _q.setFromEuler(e); out.push(x, y, z, kind[1] * (0.7 + 0.6 * roll(6)), q.x, q.y, q.z, q.w, c[0] * s, c[1] * s, c[2] * s, kind[0], 0, 0); }

  /**
   * dt s on: camera: where they are seen from; cars: [{ pos, vel }] that may take them up; wind { x, z }.
   */
  update(dt, camera, cars, wind) {
    if (!this.range) return; const C = camera.position, cx = Math.floor(C.x / CELL), cz = Math.floor(C.z / CELL), at = `${cx},${cz}`; let fresh = at !== this.at; this.at = at;
    if (dt > 0) {
      for (const c of cars) {
        const v = Math.hypot(c.vel.x, c.vel.z); if (v < 5 || Math.hypot(c.pos.x - C.x, c.pos.z - C.z) > 50) continue; const ux = c.vel.x / v, uz = c.vel.z / v, hx = c.pos.x, hz = c.pos.z, kx = Math.floor(hx / CELL), kz = Math.floor(hz / CELL);
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const L = this.cells.get((kx + a) * 65536 + kz + b); if (!L) continue; for (let i = 0; i < L.length; i += PER) {
          const dx = L[i] - hx, dz = L[i + 2] - hz, al = dx * ux + dz * uz, ac = dx * uz - dz * ux; if (al > 1.6 || al < -3.2 || Math.abs(ac) > 1.7 || Math.abs(L[i + 1] - c.pos.y) > 2 || this.fly.length >= FLY || Math.random() > dt * v * 0.9) continue;
          const F = L.splice(i, PER); i -= PER; this.fly.push({ F, vx: ux * v * (0.2 + 0.35 * Math.random()) + uz * Math.sign(ac) * (0.4 + Math.random() * 1.6), vy: 0.8 + Math.random() * (0.8 + v * 0.13), vz: uz * v * (0.2 + 0.35 * Math.random()) - ux * Math.sign(ac) * (0.4 + Math.random() * 1.6), w: 5 + 11 * Math.random(), a: Math.random() * 6.28 }); fresh = true;
        } }
      }
      // (one off a tree, now and then)
      this.drip += dt * this.ask.shade(C.x, C.z) * 1.6; if (this.drip > 1 && this.fly.length < FLY) { this.drip = 0; const a = Math.random() * 6.28, r = 3 + Math.random() * 14, x = C.x + Math.cos(a) * r, z = C.z + Math.sin(a) * r, falls = (this.ask.kinds(x, z) || []).map((k) => LEAF_OF[k]).filter((k) => k && k[0]); if (falls.length && this.ask.shade(x, z) > 0.15) { const F = []; this.put(F, falls[Math.floor(Math.random() * falls.length)], x, C.y + 4 + Math.random() * 3, z, Math.random); this.fly.push({ F, vx: 0, vy: 0, vz: 0, w: 3 + 4 * Math.random(), a: 0 }); } }
      for (let i = this.fly.length - 1; i >= 0; i--) {
        const f = this.fly[i], F = f.F, k = Math.exp(-dt * 1.9); f.a += f.w * dt; f.vx = wind.x * 0.5 + (f.vx - wind.x * 0.5) * k + Math.cos(f.a * 0.7) * 1.6 * dt; f.vz = wind.z * 0.5 + (f.vz - wind.z * 0.5) * k + Math.sin(f.a * 0.9) * 1.6 * dt; f.vy = f.vy * k - 2.6 * dt; F[0] += f.vx * dt; F[1] += f.vy * dt; F[2] += f.vz * dt;
        _q.set(F[4], F[5], F[6], F[7]).multiply(_r.setFromAxisAngle(_v.set(Math.cos(f.a), 0.6, Math.sin(f.a * 1.3)).normalize(), f.w * dt * 0.6)); F[4] = _q.x; F[5] = _q.y; F[6] = _q.z; F[7] = _q.w; fresh = true;
        const h = this.ask.road(F[0], F[2]) + 0.05; if (F[1] < h && f.vy < 0 || Math.hypot(F[0] - C.x, F[2] - C.z) > 80) { F[1] = h; const e = _e.set((Math.random() - 0.5) * 0.5, Math.random() * 6.28, (Math.random() - 0.5) * 0.5); _q.setFromEuler(e); F[4] = _q.x; F[5] = _q.y; F[6] = _q.z; F[7] = _q.w; const home = this.cell(Math.floor(F[0] / CELL), Math.floor(F[2] / CELL)); if (home.length < PER * 90) home.push(...F); this.fly.splice(i, 1); }
      }
    }
    if (!fresh) return; const n = Math.ceil(this.range / CELL), P = this.iAt.array, Q = this.iTurn.array, K = this.iLook.array; let m = 0; const lay = (L, i) => { if (m >= CAP) return; for (let c = 0; c < 4; c++) { P[m * 4 + c] = L[i + c]; Q[m * 4 + c] = L[i + 4 + c]; K[m * 4 + c] = L[i + 8 + c]; } m++; };
    for (const f of this.fly) lay(f.F, 0); const ring = (this.ring && this.ringN === n ? this.ring : (this.ringN = n, this.ring = (() => { const r = []; for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) { const d = Math.hypot(a, b); if (d <= n) r.push([d, a, b]); } return r.sort((p, q) => p[0] - q[0]); })()));
    // (a few new cells a step: the far ones come in as it goes)
    let made = 0; for (const [, a, b] of ring) { const key = (cx + a) * 65536 + cz + b; let L = this.cells.get(key); if (!L) { if (made > 60) { this.at = ''; continue; } L = this.cell(cx + a, cz + b); made++; } for (let i = 0; i < L.length; i += PER) lay(L, i); }
    this.geometry.instanceCount = m; this.mesh.visible = m > 0; for (const A of [this.iAt, this.iTurn, this.iLook]) { A.clearUpdateRanges(); A.addUpdateRange(0, m * 4); A.needsUpdate = true; }
  }

  dispose() { this.scene.remove(this.mesh); this.geometry.dispose(); this.mesh.material.dispose(); }
}
const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _v = new THREE.Vector3();
