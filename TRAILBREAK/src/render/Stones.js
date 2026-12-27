// Loose stones: the shingle that lies about a track, kicked out of its ruts to their edges, strewn thick over gravel
// and broken rock and thin over bare earth, none on the meadows. Small enough to drive over without a truck knowing
// (2 to 12 cm: the stones it does feel are the map's boulders, render/Rocks.js), so drawn only, near the camera.
// Placed by 8 m chunk from the ground as it is drawn (render/Terrain.js), each in the colour of the rock there. A tyre
// treads those it rolls over into the ground (tread): it never stands with one inside it.
import * as THREE from 'three';
import { GAUGE, RUT } from '../world/Worn.js';
import { HASH21 } from './ShaderHash.js';

const CHUNK = 8, SPACING = 0.42, PER = 19;                    // m; the grid they are scattered from; numbers a stone
/** How far out (m) they are drawn, by graphics level (none on 'low': under a pixel or two past that). */
const RANGE = { max: 60, ultra: 38, high: 28, medium: 18, low: 0 };
const CAP = 18000;
// how likely a stone is on each ground: lying about, and along the edges of a track's ruts
const THICK = { gravel: [0.3, 0.42], pebbles: [0.2, 0.3], rock: [0.07, 0.16], dirt: [0.05, 0.24], mud: [0.012, 0.05], sand: [0.02, 0.07], forest: [0.012, 0.1], grass: [0, 0.03] };
const hash = (x, z, s) => { const h = Math.sin(x * 91.7 + z * 263.3 + s * 57.1) * 43758.5453; return h - Math.floor(h); };

/** A stone: a ball of twenty faces knocked out of true, flatter than it is wide, sat a third in the ground. */
function stoneGeometry() {
  const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 0.72 + 0.5 * hash(Math.round(v.x * 50), Math.round(v.z * 50), Math.round(v.y * 50));
    p.setXYZ(i, v.x * k, v.y * k * 0.72 + 0.22, v.z * k);
  }
  g.deleteAttribute('uv');
  g.computeVertexNormals(); g.computeBoundingBox();
  return g;
}

/** Stone close to: speckled, chipped, dust on its back, dark where it sits in the ground. */
function stoneMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0 });
  m.customProgramCacheKey = () => 'stones';
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vStone; varying float vStoneOf;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvStone = position; vStoneOf = 0.0;\n#ifdef USE_INSTANCING\nvStoneOf = fract(instanceMatrix[3][0] * 7.31 + instanceMatrix[3][2] * 3.17) * 61.0;\n#endif');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vStone; varying float vStoneOf;
${HASH21}
float sn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y); }
float gStoneH = 0.0;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{ vec2 q = vStone.xz * 1.0 + vStone.y * vec2(0.7, -0.6) + vStoneOf; float px = length(fwidth(q)), f = 1.0 - smoothstep(0.08, 0.35, px);
  float a = mix(0.5, sn(q * 2.7), 1.0 - smoothstep(0.2, 0.8, px)), b = mix(0.5, sn(q * 9.0), f), c = mix(0.5, sn(q * 23.0), 1.0 - smoothstep(0.03, 0.14, px));
  diffuseColor.rgb *= (0.62 + 0.4 * a + 0.26 * b + 0.18 * c) * mix(0.5, 1.0, smoothstep(-0.05, 0.4, vStone.y)); gStoneH = (0.12 * a + 0.05 * b + 0.018 * c) * 0.04; }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); vec3 g = sign(det) * (dFdx(gStoneH) * r1 + dFdy(gStoneH) * r2); normal = normalize(abs(det) * normal - g); }`);
  };
  return m;
}

export class Stones {
  /** world: the map's; terrain: its ground, as drawn; group: the map's, where it stands in the world. */
  constructor(world, terrain, group) {
    this.world = world; this.terrain = terrain; this.range = RANGE.high; this.chunks = new Map(); this.at = null;
    this.first = new Map();              // chunk -> the number its first stone is drawn under (those near by, all of them drawn)
    this.mesh = new THREE.InstancedMesh(stoneGeometry(), stoneMaterial(), CAP);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.top = this.mesh.geometry.boundingBox.max.y;           // how high a stone stands over its middle, in its own height
    this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.receiveShadow = true;
    group.add(this.mesh);
  }

  setQuality(q) { this.range = RANGE[q] ?? RANGE.high; this.at = null; this.mesh.visible = this.range > 0; }

  /** One chunk's stones: each its matrix (16) and its colour (3). */
  chunk(cx, cz) {
    const key = cx * 65536 + cz, had = this.chunks.get(key);
    if (had) return had;
    const T = this.terrain, w = this.world, out = [], n = Math.round(CHUNK / SPACING), tint = [0, 0, 0], under = [0, 0, 0], rock = T.layerIndex.rock ?? 0, avg = T.layers[rock]?.avg || [0.3, 0.28, 0.25];
    const names = T.layers.map((l) => l.name), q4 = new THREE.Quaternion(), e = new THREE.Euler(), m = new THREE.Matrix4(), P = new THREE.Vector3(), S = new THREE.Vector3();
    for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) {
      const gi = i + cx * n, gk = k + cz * n, x = (gi + hash(gi, gk, 1)) * SPACING, z = (gk + hash(gi, gk, 2)) * SPACING;
      if (Math.abs(x) > w.half || Math.abs(z) > w.half) continue;
      const L = names[T.splat[T.cellAt(x, z)]], [about, edge] = THICK[L] || [0, 0], roll = hash(gi, gk, 3);
      if (roll >= edge) continue;
      let p = about, small = 1;
      const hit = w.worn?.nearest(x, z);
      if (hit && hit.d < 3) {
        // (thrown out of the ruts to their edges and up on the hump, the ones left in them trodden in small)
        const q = w.worn.shape(hit, x, z, 1), r = Math.abs(Math.abs(q.u) - GAUGE);
        if (r < RUT) { p *= 0.7; small = 0.6; } else p = about + (edge - about) * Math.max(0, 1 - (r - RUT) / 0.9);
      }
      if (roll >= p) continue;
      const y = w.terrain(x, z), wl = w.water(x, z);
      if (wl > y - 0.02) continue;
      const f = hash(gi, gk, 4), s = (0.018 + 0.03 * f + 0.075 * f ** 6) * small * (L === 'gravel' || L === 'rock' ? 1.15 : 1);
      e.set((hash(gi, gk, 5) - 0.5) * 0.7, hash(gi, gk, 6) * 6.283, (hash(gi, gk, 7) - 0.5) * 0.7);
      m.compose(P.set(x, y, z), q4.setFromEuler(e), S.set(s * (0.8 + 0.6 * hash(gi, gk, 8)), s, s * (0.8 + 0.5 * hash(gi, gk, 9))));
      T.tintAt(rock, x, z, y, 0, tint);
      // (each its own: a pale one, a dark one, one the colour of the ground whose dust lies on it; all alike and clean, they were sprinkled on)
      const shade = 0.6 + 0.75 * hash(gi, gk, 10), li = T.layerIndex[L], g = T.layers[li]?.avg, dusty = g ? 0.15 + 0.5 * hash(gi, gk, 11) ** 1.5 : 0; if (g) T.tintAt(li, x, z, y, 0, under);
      for (let c = 0; c < 16; c++) out.push(m.elements[c]);
      for (let c = 0; c < 3; c++) out.push(Math.min(1, avg[c] * tint[c] * shade * (1 - dusty) + (g ? g[c] * under[c] * dusty : 0)));
    }
    const a = new Float32Array(out);
    this.chunks.set(key, a);
    if (this.chunks.size > 300) for (const k of this.chunks.keys()) { this.chunks.delete(k); if (this.chunks.size <= 200) break; }
    return a;
  }

  /** Gather those round the camera (in the map's frame), as it crosses into another chunk. */
  update(camera) {
    if (!this.range) return;
    const c = camera.position, cx = Math.floor(c.x / CHUNK), cz = Math.floor(c.z / CHUNK), at = `${cx},${cz},${this.range}`;
    if (at === this.at) return;
    this.at = at;
    const n = Math.ceil(this.range / CHUNK), M = this.mesh.instanceMatrix.array, C = this.mesh.instanceColor.array;
    let m = 0;
    // (nearest chunks first: past the most there can be, the far ones go)
    const ring = [];
    for (let k = -n; k <= n; k++) for (let i = -n; i <= n; i++) { const d = Math.hypot(i, k); if (d * CHUNK <= this.range + CHUNK * 0.7) ring.push([d, i, k]); }
    ring.sort((a, b) => a[0] - b[0]);
    this.first.clear();
    for (const [d, i, k] of ring) {
      const a = this.chunk(cx + i, cz + k), least = d * CHUNK > 16 ? 0.034 : 0;            // (the small ones are under a pixel that far off)
      if (!least) this.first.set((cx + i) * 65536 + cz + k, m);
      for (let j = 0; j < a.length && m < CAP; j += PER) {
        if (least && Math.abs(a[j + 5]) < least * 0.8) continue;
        for (let q = 0; q < 16; q++) M[m * 16 + q] = a[j + q];
        for (let q = 0; q < 3; q++) C[m * 3 + q] = a[j + 16 + q];
        m++;
      }
    }
    this.mesh.count = m;
    this.mesh.instanceMatrix.clearUpdateRanges(); this.mesh.instanceMatrix.addUpdateRange(0, m * 16); this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.clearUpdateRanges(); this.mesh.instanceColor.addUpdateRange(0, m * 3); this.mesh.instanceColor.needsUpdate = true;
  }

  /**
   * Tyres on the ground tread the stones under them into it: none stands higher than the tyre's underside over it, which
   * rises from its contact as its curve does. tyres: [{ x, z (where it touches, in the map's frame), hx, hz (the way it
   * points), R (its radius), half (half its width) }]
   */
  tread(tyres) {
    if (!this.range || !tyres.length) return;
    const w = this.world, M = this.mesh.instanceMatrix;
    for (const t of tyres) {
      const reach = Math.sqrt(2 * t.R * 0.16) + 0.1;
      for (let cz = Math.floor((t.z - reach) / CHUNK); cz <= Math.floor((t.z + reach) / CHUNK); cz++) for (let cx = Math.floor((t.x - reach) / CHUNK); cx <= Math.floor((t.x + reach) / CHUNK); cx++) {
        const key = cx * 65536 + cz, a = this.chunks.get(key), first = this.first.get(key);
        if (!a || first === undefined) continue;
        for (let j = 0; j < a.length; j += PER) {
          const dx = a[j + 12] - t.x, dz = a[j + 14] - t.z;
          if (dx * dx + dz * dz > reach * reach) continue;
          const wide = Math.hypot(a[j], a[j + 1], a[j + 2]), along = Math.max(0, Math.abs(dx * t.hx + dz * t.hz) - 0.6 * wide);
          if (Math.abs(dx * t.hz - dz * t.hx) > t.half + 0.7 * wide) continue;
          const x = a[j + 12], z = a[j + 14], under = w.terrain(x, z) - (w.deformGrid?.get(x, z) || 0) + along * along / (2 * t.R) + 0.004;
          const over = a[j + 13] + Math.hypot(a[j + 4], a[j + 5], a[j + 6]) * this.top - under, i = first + j / PER;
          if (over <= 0) continue;
          a[j + 13] -= over;
          if (i >= this.mesh.count) continue;
          M.array[i * 16 + 13] = a[j + 13]; M.addUpdateRange(i * 16 + 12, 4); M.needsUpdate = true;
        }
      }
    }
  }
}
