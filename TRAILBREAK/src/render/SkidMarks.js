// The black a tyre leaves on tarmac as it slides or spins: a strip as wide as its tread, laid down piece by piece where its patch goes, darker the harder it slides, broken up by the
// stones it rides over and streaked along by its ribs. On every graphics level; the oldest give way to the newest.
import * as THREE from 'three';
import { HASH21 } from './ShaderHash.js';

/** Pieces kept, by the graphics level; how far a patch goes for each (m). */
const KEPT = { low: 900, medium: 1800, high: 3000, ultra: 4000, max: 6000 }, STEP = 0.22;

/** How black a tyre sliding at slip m/s on tarmac leaves it (0 to 0.9): nothing for the creep of any rolling tyre, less in the wet. */
export const blackOf = (slip, wet = 0) => { const k = Math.min(1, Math.max(0, (slip - 1.6) / 9)); return 0.9 * k ** 0.65 * Math.max(0, 1 - 1.6 * wet); };

export class SkidMarks {
  constructor(scene, q = 'high') {
    this.scene = scene; this.at = new Map(); this.next = 0; this.count = 0; this.make(KEPT[q] || KEPT.high);
  }

  make(n) {
    this.n = n; const g = this.geometry = new THREE.BufferGeometry(), idx = n * 4 > 65535 ? new Uint32Array(n * 6) : new Uint16Array(n * 6); for (let i = 0; i < n; i++) idx.set([i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 2, i * 4 + 3, i * 4 + 1], i * 6);
    this.pos = new THREE.BufferAttribute(new Float32Array(n * 12), 3).setUsage(THREE.DynamicDrawUsage); this.mark = new THREE.BufferAttribute(new Float32Array(n * 12), 3).setUsage(THREE.DynamicDrawUsage);   // (across, along in m, how black)
    g.setAttribute('position', this.pos); g.setAttribute('aMark', this.mark); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    if (this.mesh) { this.mesh.geometry = g; return; }
    const mat = new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.9, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aMark;\nvarying vec3 vMark;\nvarying vec3 vMW;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMark = aMark; vMW = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vMark;\nvarying vec3 vMW;\n${HASH21}
float mn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
{ // (its ribs: lighter lines along it; its edges, which bear the most, blacker; the hollows between the road's stones left clean, close by)
  float x = vMark.x, px = length(fwidth(vMW.xz)), rib = 0.5 + 0.5 * cos(x * 15.7), near = 1.0 - smoothstep(0.006, 0.03, px);
  float streak = mn(vec2(x * 9.0, vMark.y * 0.7)) * 0.6 + mn(vec2(x * 31.0, vMark.y * 1.9)) * 0.4, stone = mn(vMW.xz * 95.0) * 0.6 + mn(vMW.xz * 210.0) * 0.4;
  float k = vMark.z * (0.62 + 0.38 * smoothstep(0.2, 0.7, streak)) * mix(1.0, 0.72 + 0.28 * rib, 0.7) * mix(0.86, smoothstep(0.18, 0.62, stone + 0.35 * vMark.z), near);
  diffuseColor.a = k * (1.0 - smoothstep(0.82, 1.0, abs(x))); if (diffuseColor.a < 0.004) discard; }`)
        // (matt: a film of rubber over rough stones. As a smooth sheet it gave back the sky at a low look, and black marks were pale)
        .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectSpecular *= 0.1; reflectedLight.directSpecular *= 0.15;');
    };
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.renderOrder = 2; this.mesh.visible = false; this.scene.add(this.mesh);
  }

  /** As many kept as the level has: those there are stay where they lie, the newest of them where fewer are kept. (Wiped, they were gone from the road each time the game chose itself another level.) */
  setQuality(q) {
    const n = KEPT[q] || KEPT.high; if (n === this.n) return; const g = this.geometry, P = this.pos.array, M = this.mark.array, was = this.n, first = this.count < was ? 0 : this.next, keep = Math.min(this.count, n), skip = this.count - keep; this.make(n);
    for (let i = 0; i < keep; i++) { const o = ((first + skip + i) % was) * 12; this.pos.array.set(P.subarray(o, o + 12), i * 12); this.mark.array.set(M.subarray(o, o + 12), i * 12); }
    this.count = keep; this.next = keep % n; this.mesh.visible = keep > 0; this.geometry.setDrawRange(0, keep * 6); g.dispose();
  }

  /**
   * A tyre's patch this step: (x, y, z) on the road, (hx, hz) the way the wheel heads, wide: its tread (m), black: how black it marks (blackOf); nothing marked: none, or not on tarmac.
   */
  wheel(key, x, y, z, hx, hz, wide, black) {
    let w = this.at.get(key); if (black < 0.03) { if (w) w.on = false; return; }
    if (!w) this.at.set(key, (w = { on: false, run: 0 }));
    if (!w.on || Math.hypot(x - w.x, z - w.z) > 3) { Object.assign(w, { on: true, x, y, z, black: 0, side: null }); return; }
    const dx = x - w.x, dz = z - w.z, d = Math.hypot(dx, dz); if (d < STEP) return;
    // (as wide as the patch is across the way it goes: a car sliding sideways lays down broad smears, its tread's length)
    const ux = dx / d, uz = dz / d, c = Math.abs(ux * hx + uz * hz), half = (wide * c + 0.17 * Math.sqrt(1 - c * c)) / 2 * (0.94 + 0.12 * Math.random()), side = [uz * half, -ux * half], a = w.side || side, i = this.next, P = this.pos.array, M = this.mark.array, o = i * 12;
    this.next = (i + 1) % this.n; this.count = Math.min(this.n, this.count + 1); const up = 0.045;   // (over the wear and the lines painted on it, which are drawn 4 cm over the ground)
   
    P.set([w.x - a[0], w.y + up, w.z - a[1], w.x + a[0], w.y + up, w.z + a[1], x - side[0], y + up, z - side[1], x + side[0], y + up, z + side[1]], o); M.set([-1, w.run, w.black, 1, w.run, w.black, -1, w.run + d, black, 1, w.run + d, black], o);
    for (const A of [this.pos, this.mark]) { A.addUpdateRange(o, 12); A.needsUpdate = true; } this.mesh.visible = true; this.geometry.setDrawRange(0, this.count * 6);
    Object.assign(w, { x, y, z, black, side, run: (w.run + d) % 512 });
  }

  dispose() { this.scene.remove(this.mesh); this.geometry.dispose(); this.mesh.material.dispose(); }
}
