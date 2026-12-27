// The tracks wheels leave in soft ground: pressed into it, the tread at the bottom, a ridge squeezed up on either side; in grass a flattened, paler lane; in the wet dark and shining. They stay (the last few
// hundred metres of them), and take the sun across them like the ground does. A ring of quads, one draw.
import * as THREE from 'three';

export class Tracks {
  constructor(scene, max = 1200) {
    this.max = max; this.next = 0; this.last = new Map(); const at = (n, d) => new THREE.BufferAttribute(new Float32Array(max * 4 * n), n).setUsage(d ? THREE.DynamicDrawUsage : THREE.StaticDrawUsage), idx = new Uint32Array(max * 6); for (let i = 0; i < max; i++) idx.set([i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 1, i * 4 + 2, i * 4 + 3], i * 6);
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', (this.P = at(3, true))); g.setAttribute('uv', (this.U = at(2, true))); g.setAttribute('aT', (this.T = at(4, true))); { const N = new Float32Array(max * 12); for (let i = 1; i < N.length; i += 3) N[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); } g.setIndex(new THREE.BufferAttribute(idx, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    const m = this.mat = new THREE.MeshStandardMaterial({ name: 'tracks', color: 0xffffff, transparent: true, depthWrite: false, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = 'attribute vec4 aT; varying vec4 vT; varying vec2 vTu;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vT = aT; vTu = uv;');
      sh.fragmentShader = `varying vec4 vT; varying vec2 vTu; float rH = 0.0, rR = 0.95;
        float th(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        float tn(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); return mix(mix(th(i), th(i + vec2(1, 0)), f.x), mix(th(i + vec2(0, 1)), th(i + vec2(1, 1)), f.x), f.y); }\n` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        { /* vT: how strong, how much it's grass, wet, dug by a slipping wheel; the strip is 1.7 times the tyre's width */
          float fp = max(fwidth(vTu.y), 0.0005), fine = 1.0 - smoothstep(0.012, 0.05, fp), wob = (tn(vec2(vTu.y * 2.3, 1.0)) - 0.5) * 0.05, x = (vTu.x - 0.5) * 1.7 + wob, ax = abs(x) + (tn(vec2(vTu.y * 9.0, x * 7.0 + 5.0)) - 0.5) * 0.09 * (1.0 + vT.w);
          float bed = 1.0 - smoothstep(0.42, 0.54, ax), rim = smoothstep(0.44, 0.56, ax) * (1.0 - smoothstep(0.62, 0.84, ax)), v = vTu.y, side = sign(x);
          float lug = smoothstep(0.2, 0.42, abs(fract(v * 13.0 + abs(x) * 1.6 * (1.0 - vT.w) + (side > 0.0 ? 0.5 : 0.0)) - 0.5)) * smoothstep(0.03, 0.09, abs(x)) * bed * (1.0 - 0.85 * vT.w), g = tn(vec2(v * 31.0, x * 24.0));
          rH = (-0.028 * bed + 0.016 * rim * (0.5 + tn(vec2(v * 6.0, side * 3.0))) + 0.006 * lug * fine - 0.02 * vT.w * bed * tn(vec2(v * 3.0, x * 5.0))) * vT.x;
          vec3 earthC = mix(vec3(0.085, 0.043, 0.023), vec3(0.15, 0.083, 0.047), g * 0.6 + lug * 0.4), grassC = mix(vec3(0.075, 0.078, 0.026), vec3(0.17, 0.155, 0.065), g); vec3 c = mix(earthC, mix(grassC, earthC, clamp(0.3 + 0.35 * smoothstep(0.35, 0.7, tn(vec2(v * 1.7, side + 4.0))) + vT.w * 1.3 + vT.z * 0.4, 0.0, 1.0)), vT.y); c *= mix(1.0, 0.5, vT.z);
          float a = max(bed * (0.62 + 0.25 * lug + 0.12 * g), rim * 0.5 * (1.0 - vT.y * 0.7)) * vT.x; diffuseColor = vec4(c, clamp(a, 0.0, 0.93)); rR = mix(0.96, 0.28, vT.z * bed * (0.6 + 0.4 * (1.0 - lug))); }`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rR;').replace('#include <normal_fragment_maps>', `
        { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1) * faceDirection; vec3 gr = sign(det) * (dFdx(rH) * r1 + dFdy(rH) * r2); normal = normalize(abs(det) * normal - gr + normal * 1e-10); }`);
    };
    m.customProgramCacheKey = () => 'tracks'; const M = this.mesh = new THREE.Mesh(g, m); M.frustumCulled = false; M.receiveShadow = true; M.renderOrder = 1; M.visible = false; scene.add(M);
  }
  air() {}
  // a wheel on soft ground at (x, y, z): w its tyre's width; S 0.75 an earth road, 1 open ground (grass, mostly); slip 0..1
  add(key, x, y, z, w, S, wet, slip, front) {
    const L = this.last.get(key); if (L) { const dx = x - L.x, dz = z - L.z, d = Math.sqrt(dx * dx + dz * dz); if (d < 0.3) return; if (d > 5 || Math.abs(y - L.y) > 1.2) { this.last.delete(key); return; }
      const nx = -dz / d, nz = dx / d, h = w * 0.85, O = this.mesh.position, P = this.P.array; if (Math.abs(x - O.x) > 1500 || Math.abs(z - O.z) > 1500) { const ox = Math.round(x), oz = Math.round(z); for (let k = 0; k < P.length; k += 3) { P[k] += O.x - ox; P[k + 2] += O.z - oz; } O.set(ox, 0, oz); this.mesh.updateMatrix(); this.P.addUpdateRange(0, P.length); }
      const i = this.next, l0 = L.l || [L.x + nx * h, L.y, L.z + nz * h], r0 = L.r || [L.x - nx * h, L.y, L.z - nz * h], l1 = [x + nx * h, y, z + nz * h], r1 = [x - nx * h, y, z - nz * h], v0 = L.v, v1 = v0 + d, k1 = Math.min(1, (front ? 0.55 : 0.8) + slip * 0.4 + wet * 0.2), g = S > 0.9 ? 1 : 0; let o = i * 12; for (const c of [l0, r0, l1, r1]) { P[o++] = c[0] - O.x; P[o++] = c[1] + 0.012; P[o++] = c[2] - O.z; }
      this.U.array.set([0, v0, 1, v0, 0, v1, 1, v1], i * 8); this.T.array.set([L.k, g, wet, L.s, L.k, g, wet, L.s, k1, g, wet, slip, k1, g, wet, slip], i * 16); for (const [A, n] of [[this.P, 12], [this.U, 8], [this.T, 16]]) { A.addUpdateRange(i * n, n); A.needsUpdate = true; }
      this.next = (i + 1) % this.max; this.mesh.visible = true; Object.assign(L, { x, y, z, l: l1, r: r1, v: v1 % 512, k: k1, s: slip }); if (v1 >= 512) { L.v = 0; } return; }
    this.last.set(key, { x, y, z, v: Math.random() * 3, k: 0, s: slip, l: null, r: null });
  }
  lift(key) { if (this.last.size) this.last.delete(key); }
}
