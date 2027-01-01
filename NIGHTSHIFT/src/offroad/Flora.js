// What grows and lies on the ground off the road, close by: ferns and bushes under the trees and at their edge, in drifts and clumps; granite boulders half
// sunk in the earth, that a tyre climbs as they're drawn (their tops are in the ground's own grid: Patch.js). Placed by 8 m squares from what the ground is
// there, the same each time one comes; none on a track, a road, by a house. They sway, and give way to the car going through them.
import * as THREE from 'three';
import { vn } from './Patch.js';
import { models } from './FloraShapes.js';
import { rockShape, ROCK_SHAPES } from './phys/RockShapes.js';

const SQ = 8, STEP = 1.2, KINDS = ['bush', 'thicket', 'fern'], CAP = { bush: 2600, thicket: 1300, fern: 3000 }, ROCKS = 700;
const hash = (i, j, k) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k + 7, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }, ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// a boulder's shape as a mesh: the same radius along every direction as its top is worked out from
function rockGeometry(k) {
  const g = new THREE.IcosahedronGeometry(1, 5), p = g.attributes.position, S = rockShape(k); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), l = Math.sqrt(x * x + y * y + z * z), r = S.radius(x / l, y / l, z / l) / l; p.setXYZ(i, x * r, y * r, z * r); } g.deleteAttribute('uv'); g.computeVertexNormals(); return g;
}

const SHAPES = [];
export class Flora {
  constructor(scene, patch, view, o = {}) {
    this.P = patch; this.view = view; this.R = o.low ? 26 : o.high ? 64 : 42; this.share = o.low ? 0.45 : o.high ? 1 : 0.75; this.group = new THREE.Group(); this.group.name = 'flora'; scene.add(this.group); this.squares = new Map(); this.at = null; this.U = { uT: { value: 0 }, uFar: { value: this.R }, uCar: { value: new THREE.Vector4(1e9, 0, 0, 1) }, uCarS: { value: new THREE.Vector2(2, 0.9) }, uO: { value: new THREE.Vector2() }, uEye: { value: new THREE.Vector2() } };
    const M = models(); this.mesh = KINDS.map((k) => { const m = new THREE.InstancedMesh(M[k], this._leaves(M.map, k), Math.round(CAP[k] * (this.R / 64) ** 1.5)); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(m.instanceMatrix.count * 3), 3).setUsage(THREE.DynamicDrawUsage); m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.castShadow = !!o.high; m.name = 'flora ' + k; this.group.add(m); return m; });
    this.high = !!o.high; this._rocks();
  }
  _leaves(map, kind) {
    const m = new THREE.MeshStandardMaterial({ name: 'flora', map, alphaTest: 0.42, roughness: 0.8, metalness: 0, side: THREE.DoubleSide, vertexColors: true }), own = { uSway: { value: kind === 'fern' ? 0.05 : 0.035 } }; m.customProgramCacheKey = () => 'flora2';
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.U, own); sh.vertexShader = 'uniform float uT, uFar, uSway; uniform vec4 uCar; uniform vec2 uCarS, uEye;\n' + sh.vertexShader.replace('#include <project_vertex>', `
        vec3 root = instanceMatrix[3].xyz; float tall = length(instanceMatrix[1].xyz), own = fract(dot(root.xz, vec2(0.731, 1.317))), last = uFar * mix(0.62, 1.0, own), there = 1.0 - smoothstep(last * 0.8, last, distance(uEye, root.xz));
        vec3 mp = (instanceMatrix * vec4(transformed * vec3(mix(0.6, 1.0, there), there, mix(0.6, 1.0, there)), 1.0)).xyz; float k2 = position.y * position.y * tall, gust = sin(uT * 0.9 + root.x * 0.05 + root.z * 0.04) * 0.5 + 0.5;
        mp.x += (sin(uT * 1.7 + root.x * 0.37 + root.z * 0.21 + position.z * 2.0) * 0.6 + gust * 0.8) * uSway * k2; mp.z += sin(uT * 2.1 + root.z * 0.33 + root.x * 0.17 + position.x * 2.0) * 0.6 * uSway * k2;
        /* the car: pushed aside as it brushes by, down under it */
        { vec2 d = root.xz - uCar.xy, c = vec2(d.x * uCar.w - d.y * uCar.z, d.x * uCar.z + d.y * uCar.w), q = abs(c) - vec2(uCarS.y, uCarS.x); float o2 = length(max(q, 0.0)), f = 1.0 - smoothstep(0.0, 0.75, o2), un = f * step(max(q.x, q.y), 0.0); vec2 side = vec2(sign(c.x) * uCar.w, -sign(c.x) * uCar.z); mp.xz += side * f * 0.5 * position.y * tall; mp.y = mix(mp.y, root.y + min(0.24, position.y * tall * 0.4), max(un, f * 0.35)); }
        vec4 mvPosition = modelViewMatrix * vec4(mp, 1.0); gl_Position = projectionMatrix * mvPosition;`).replace('#include <worldpos_vertex>', 'vec4 worldPosition = modelMatrix * vec4(mp, 1.0);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
 reflectedLight.indirectSpecular *= 0.18; reflectedLight.directSpecular *= 0.2;
 #if NUM_DIR_LIGHTS > 0
 /* light through the leaves, looked at against the sun */ reflectedLight.directDiffuse += directLight.color * RECIPROCAL_PI * (0.12 + 0.95 * pow(clamp(dot(-geometryViewDir, directLight.direction), 0.0, 1.0), 3.5)) * diffuseColor.rgb * vec3(1.3, 1.35, 0.45);
 #endif`);
    }; return m;
  }
  _rocks() {
    const U = this.view.U, m = new THREE.MeshStandardMaterial({ name: 'boulder', roughness: 0.9, metalness: 0 }); m.customProgramCacheKey = () => 'boulder';
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { tCol: U.tCol, uWet: U.uWet, uOff: U.uOff }); sh.vertexShader = 'varying vec3 vRp, vRn;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vRp = (instanceMatrix * vec4(position, 0.0)).xyz + mod(instanceMatrix[3].xyz * 1.7, 9.0); vRn = normalize(mat3(instanceMatrix) * normal);');
      sh.fragmentShader = 'uniform highp sampler2DArray tCol; uniform float uWet; varying vec3 vRp, vRn;\n' + sh.fragmentShader.replace('#include <map_fragment>', `
        { vec3 w = pow(abs(normalize(vRn)), vec3(4.0)); w /= w.x + w.y + w.z; vec3 q = vRp / 2.2; vec4 a = texture(tCol, vec3(q.zy, 4.0)) * w.x + texture(tCol, vec3(q.xz, 4.0)) * w.y + texture(tCol, vec3(q.xy, 4.0)) * w.z, b = texture(tCol, vec3(vRp.xz * 1.7 + vRp.y, 4.0)); vec3 c = a.rgb * (0.62 + 1.5 * b.g) * vec3(1.35, 1.42, 1.45);
          /* lichen in patches, moss and earth where it's damp low down, leaves on its back under trees */ float li = smoothstep(0.55, 0.75, texture(tCol, vec3(q.xz * 0.37 + 0.4, 4.0)).a + 0.25 * vRn.y); c = mix(c, vec3(0.34, 0.36, 0.3), li * 0.35); float up = smoothstep(0.55, 0.9, vRn.y); vec3 mo = texture(tCol, vec3(vRp.xz / 1.3, 0.0)).rgb * vec3(0.5, 0.62, 0.4); c = mix(c, mo, up * smoothstep(0.45, 0.7, b.a) * 0.65); diffuseColor.rgb = c * mix(1.0, 0.55, uWet); }`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.9, 0.35, uWet);');
    };
    this.rock = Array.from({ length: ROCK_SHAPES }, (_, k) => { const q = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.01), m, Math.ceil(ROCKS / ROCK_SHAPES)); q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); q.count = 0; q.frustumCulled = false; q.receiveShadow = true; q.castShadow = true; q.name = 'boulder'; this.group.add(q); return q; }); this.shaped = 0;
  }
  // (their shapes one a picture: all eight at once were a twentieth of a second)
  _shape() { const k = this.shaped++, m = this.rock[k]; m.geometry.dispose(); m.geometry = (SHAPES[k] ||= rockGeometry(k)).clone(); }
  dispose() { this.group.removeFromParent(); for (const m of [...this.mesh, ...this.rock]) { m.dispose(); m.material.dispose(); } for (const m of this.rock) m.geometry.dispose(); }
  // the plants of a square, ten numbers each: kind, x, y, z, turn, height, width, r, g, b; null: not known yet
  _square(i, k) {
    const P = this.P, o = (this._o ||= {}), out = [], n = Math.floor(SQ / STEP); if (!P.kind((i + 0.5) * SQ, (k + 0.5) * SQ, o) || !P.kind(i * SQ, k * SQ, o) || !P.kind((i + 1) * SQ, (k + 1) * SQ, o) || !P.kind(i * SQ, (k + 1) * SQ, o) || !P.kind((i + 1) * SQ, k * SQ, o)) return null; const rocks = P.rocks(i, k); if (!rocks) return null;
    for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) {
      const gi = i * n + a, gk = k * n + b, x = i * SQ + (a + hash(gi, gk, 1)) * STEP, z = k * SQ + (b + hash(gi, gk, 2)) * STEP, roll = hash(gi, gk, 3), sz = hash(gi, gk, 4); if (hash(gi, gk, 6) > this.share || !P.kind(x, z, o) || o.free < 0.75 || o.track > 0 || o.rock > 0.6) continue; if (rocks.some((r) => (r[0] - x) ** 2 + (r[1] - z) ** 2 < r[2] * r[2])) continue;
      const wood = ss(0.18, 0.5, o.litter), open = o.grass * (1 - wood), drift = vn(x / 8.5, z / 8.5, 61) + 0.4 * (vn(x / 2.7, z / 2.7, 62) - 0.5), clump = vn(x / 6.5, z / 6.5, 63) + 0.35 * (vn(x / 2.3, z / 2.3, 64) - 0.5), v = 0.82 + 0.36 * hash(gi, gk, 7), warm = 0.94 + 0.14 * hash(gi, gk, 8);
      let kind = -1, h = 0, w = 0, c; if (roll < 0.62 * ss(0.46, 0.66, drift) * wood) { kind = 2; h = 0.42 + 0.45 * sz; w = 0.85 + 0.55 * sz; c = [0.52, 0.6, 0.44]; } else if (roll < 0.42 * ss(0.5, 0.74, clump) * (0.9 * wood + 0.28 * open) + 0.02 * wood) { const up = hash(gi, gk, 9) < 0.42; kind = up ? 1 : 0; h = up ? 0.9 + 0.95 * sz : 0.5 + 0.6 * sz; w = up ? 0.95 + 0.5 * sz : 0.9 + 0.65 * sz; c = [0.62, 0.7, 0.5]; }
      if (kind < 0) continue; const y = P.lay(x, z); if (y === null) return null; out.push(kind, x, y - 0.05, z, hash(gi, gk, 5) * 6.283, h, w, c[0] * v * warm, c[1] * v, c[2] * v * (2 - warm));
    }
    return { a: new Float32Array(out), rocks };
  }
  update(dt, f, eye, car) {
    const U = this.U; U.uT.value = (U.uT.value + dt) % 1000; const s = car?.physics?.s; if (this.shaped < ROCK_SHAPES) { this._shape(); return; } if (!this.view.ready) return; const O = this.O ||= { x: 0, z: 0 };
    if (s) { U.uCar.value.set(s.x - O.x, s.z - O.z, Math.sin(s.yaw), Math.cos(s.yaw)); U.uCarS.value.set((car.physics.p.length || 4) / 2, (car.physics.p.width || 1.8) / 2); } U.uEye.value.set(f.x - O.x, f.z - O.z);
    const ci = Math.floor(f.x / SQ), ck = Math.floor(f.z / SQ), key = ci * 100003 + ck, moved = key !== this.at; if (!moved && !this.more) return; this.at = key; this.more = false;
    // (nearest first; a few squares a picture made)
    const n = Math.ceil(this.R / SQ); if (!this.ring) { this.ring = []; for (let k = -n; k <= n; k++) for (let i = -n; i <= n; i++) { const d = Math.hypot(i, k); if (d * SQ < this.R + 6) this.ring.push([d, i, k]); } this.ring.sort((a, b) => a[0] - b[0]); }
    const t0 = performance.now(), cnt = [0, 0, 0], rc = new Array(ROCK_SHAPES).fill(0); let fresh = moved; O.x = Math.round(f.x); O.z = Math.round(f.z);
    for (const [, i, k] of this.ring) { const q = (ci + i) * 100003 + ck + k; if (this.squares.has(q)) continue; if (performance.now() - t0 > 1.2) { this.more = true; break; } const S = this._square(ci + i, ck + k); if (S) { this.squares.set(q, S); fresh = true; } else this.more = true; }
    if (!fresh) return; this.group.position.set(O.x, 0, O.z); this.group.updateMatrixWorld(true); if (s) U.uCar.value.set(s.x - O.x, s.z - O.z, Math.sin(s.yaw), Math.cos(s.yaw)); U.uEye.value.set(f.x - O.x, f.z - O.z);
    for (const [, i, k] of this.ring) {
      const S = this.squares.get((ci + i) * 100003 + ck + k); if (!S) continue; const a = S.a;
      for (let j = 0; j < a.length; j += 10) { const kd = a[j], m = this.mesh[kd]; if (cnt[kd] >= m.instanceMatrix.count) continue; const q = cnt[kd]++, E = m.instanceMatrix.array, o = q * 16, cs = Math.cos(a[j + 4]) * a[j + 6], sn = Math.sin(a[j + 4]) * a[j + 6]; E[o] = cs; E[o + 1] = 0; E[o + 2] = -sn; E[o + 3] = 0; E[o + 4] = 0; E[o + 5] = a[j + 5]; E[o + 6] = 0; E[o + 7] = 0; E[o + 8] = sn; E[o + 9] = 0; E[o + 10] = cs; E[o + 11] = 0; E[o + 12] = a[j + 1] - O.x; E[o + 13] = a[j + 2]; E[o + 14] = a[j + 3] - O.z; E[o + 15] = 1; m.instanceColor.array.set([a[j + 7], a[j + 8], a[j + 9]], q * 3); }
      for (const r of S.rocks) { const m = this.rock[r[6]]; if (rc[r[6]] >= m.instanceMatrix.count) continue; const o = rc[r[6]]++ * 16, E = m.instanceMatrix.array, c = Math.cos(r[5]), s2 = Math.sin(r[5]); E[o] = c * r[2]; E[o + 1] = 0; E[o + 2] = -s2 * r[2]; E[o + 3] = 0; E[o + 4] = 0; E[o + 5] = r[3]; E[o + 6] = 0; E[o + 7] = 0; E[o + 8] = s2 * r[4]; E[o + 9] = 0; E[o + 10] = c * r[4]; E[o + 11] = 0; E[o + 12] = r[0] - O.x; E[o + 13] = r[8] + r[7]; E[o + 14] = r[1] - O.z; E[o + 15] = 1; }
    }
    this.mesh.forEach((m, k) => { m.count = cnt[k]; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, cnt[k] * 16); m.instanceMatrix.needsUpdate = true; m.instanceColor.clearUpdateRanges(); m.instanceColor.addUpdateRange(0, cnt[k] * 3); m.instanceColor.needsUpdate = true; }); this.rock.forEach((m, k) => { m.count = rc[k]; m.instanceMatrix.needsUpdate = true; });
    if (this.squares.size > 900) { let d = this.squares.size - 700; for (const q of this.squares.keys()) { if (d-- <= 0) break; this.squares.delete(q); } }
  }
}
