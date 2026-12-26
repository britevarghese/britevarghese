// The pools of light under the floodlight towers after dark (render/build/mine.js): a sheet over the ground round each,
// bright in the middle and gone at its edge, adding to what is there; and the glare of the lamps themselves, seen from
// anywhere. (The real lights, render/CampLights.js, are only ever the two nearest.)
import * as THREE from 'three';
import { MAT } from './Builder.js';

export class LightPools {
  /** list: [{ x, y, z, r }]; world: the ground; parent. */
  constructor(list, world, parent) {
    // (lit in the ground's own colour: a lamp shows earth red, it doesn't paint it white)
    const land = world.map.farLand || [0.3, 0.27, 0.22], soil = land.map((c) => c * 0.62);
    const P = [], N = [], I = [], G = [], rings = [0, 0.14, 0.3, 0.48, 0.68, 0.86, 1], n = 28;
    for (const q of list) {
      const b = P.length / 3; for (const r of rings) for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, x = q.x + Math.cos(a) * r * q.r, z = q.z + Math.sin(a) * r * q.r; const y = world.terrain(x, z), off = q.y - y > 2.5; P.push(x, (off ? q.y : y) + 0.2, z); N.push(off ? 0 : (1 - r) ** 1.4); }
      for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < n; i++) { const p = b + k * (n + 1) + i; I.push(p, p + 1, p + n + 1, p + 1, p + n + 2, p + n + 1); }
      G.push(q.x, q.y + (q.h ?? 14.6), q.z);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(N.flatMap((k) => soil.map((c) => c * k)), 3)); g.setIndex(I);
    this.sheet = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4 })); this.sheet.renderOrder = 2; this.sheet.name = 'pools of light'; parent.add(this.sheet);
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), r = x.createRadialGradient(32, 32, 1, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.18, 'rgba(255,250,235,0.55)'); r.addColorStop(0.5, 'rgba(255,240,215,0.12)'); r.addColorStop(1, 'rgba(255,240,215,0)'); x.fillStyle = r; x.fillRect(0, 0, 64, 64);
    const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(G, 3)); this.glare = new THREE.Points(h, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), size: 17, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); this.glare.renderOrder = 4; this.glare.frustumCulled = false; parent.add(this.glare);
    this.sheet.onBeforeRender = () => { const k = Math.min(1, MAT.lamp.emissiveIntensity / 5); this.sheet.material.opacity = k; };
    this.glare.onBeforeRender = () => { this.glare.material.opacity = Math.min(1, MAT.lamp.emissiveIntensity / 5); };
  }
}
