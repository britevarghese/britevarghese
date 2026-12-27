// The speed cameras by the ways (game/cameras.js): a grey post with a yellow box on it, that flashes at who comes past, and goes over when it is hit.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const paint = (g, r, gr, b) => { const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set([r, gr, b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); return g.index ? g.toNonIndexed() : g; };
function geometry() {
  const at = (g, x, y, z, rx = 0) => { if (rx) g.rotateX(rx); return g.translate(x, y, z); };
  return mergeGeometries([paint(at(new THREE.CylinderGeometry(0.055, 0.065, 2.7, 10), 0, 1.15, 0), 0.3, 0.32, 0.33), paint(at(new THREE.CylinderGeometry(0.14, 0.17, 0.12, 10), 0, 0.04, 0), 0.2, 0.2, 0.2),
    paint(at(new THREE.BoxGeometry(0.4, 0.56, 0.34), 0, 2.72, 0), 0.92, 0.58, 0.03), paint(at(new THREE.BoxGeometry(0.44, 0.04, 0.4), 0, 3.02, 0), 0.12, 0.12, 0.12), paint(at(new THREE.BoxGeometry(0.42, 0.09, 0.355), 0, 2.5, 0), 0.03, 0.03, 0.035),
    paint(at(new THREE.CylinderGeometry(0.085, 0.085, 0.05, 16), 0, 2.86, 0.18, Math.PI / 2), 0.015, 0.02, 0.03), paint(at(new THREE.BoxGeometry(0.26, 0.11, 0.03), 0, 2.67, 0.178), 0.75, 0.78, 0.8)]);
}

export class CameraPosts {
  constructor(scene, world) { this.scene = scene; this.world = world; this.posts = []; this.group = new THREE.Group(); this.group.name = 'speed cameras'; scene.add(this.group); this.geo = null; this.t = 0; }

  /** The posts for these cameras that aren't there yet. */
  add(list) {
    for (const c of list) {
      if (this.posts.some((p) => p.cam.key === c.key)) continue; this.geo ||= geometry(); this.mat ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15 });
      const m = new THREE.Mesh(this.geo, this.mat); m.castShadow = true; m.receiveShadow = true; m.position.set(c.wpx, this.world.height(c.wpx, c.wpz) - 0.06, c.wpz);
      // (it looks across at the way, turned a little toward who comes)
      m.rotation.y = Math.atan2(c.wx - c.wpx, c.wz - c.wpz) + 0.5; m.updateMatrixWorld(); m.matrixAutoUpdate = false; this.group.add(m); this.posts.push({ cam: c, mesh: m, down: 0, way: null, yaw: m.rotation.y });
    }
  }

  flash(cam) {
    const p = this.posts.find((q) => q.cam === cam); if (!p || p.way) return; if (!this.light) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.2, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(210,230,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); this.light = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); this.light.scale.setScalar(3.4); this.group.add(this.light); }
    this.light.position.copy(p.mesh.position); this.light.position.y += 2.7; this.light.visible = true; this.lit = 0.24;
  }

  /** trucks: [{ x, z, vx, vz }] about. */
  update(dt, camera, trucks) {
    this.t += dt; if (this.lit > 0) { this.lit -= dt; this.light.material.opacity = Math.max(0, (this.lit > 0.16 || this.lit < 0.1) ? this.lit / 0.24 : 0.15); if (this.lit <= 0) this.light.visible = false; }
    for (const p of this.posts) {
      const m = p.mesh, d = Math.hypot(m.position.x - camera.position.x, m.position.z - camera.position.z); m.visible = d < 380; if (!m.visible) { if (p.way && this.t - p.at > 45) { p.way = null; p.down = 0; this.turn(p); } continue; }
      if (!p.way) for (const T of trucks) if (Math.hypot(T.x - m.position.x, T.z - m.position.z) < 1.25 && Math.hypot(T.vx, T.vz) > 0.6) { p.way = Math.atan2(T.vx, T.vz); p.at = this.t; this.onHit?.(p.cam); break; }
      if (p.way !== null && p.way !== undefined && p.down < 1) { p.down = Math.min(1, p.down + dt * (1.2 + 5 * p.down)); this.turn(p); }
    }
  }
  turn(p) { const m = p.mesh, a = p.down * 1.5; m.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.yaw); if (p.way != null && a) m.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(Math.cos(p.way), 0, -Math.sin(p.way)), a)); m.updateMatrix(); }
}
