// A thunderstorm's lightning: somewhere under the cloud every few seconds a stroke goes to ground, drawn as it runs (a
// broken line of light with its branches), the whole land lit by it for a moment, and its thunder as long after as it is
// far away. strike(): one now; onStrike(x, z, d): where it fell, how far off.
import * as THREE from 'three';

const WHITE = new THREE.Color(0.82, 0.88, 1);      // (a stroke's own light: bluish white, by day and by night)

export class Lightning {
  constructor(scene, renderer) {
    this.scene = scene; this.R = renderer; this.t = 0; this.next = 3; this.flash = 0; this.wait = []; this.on = null;
    this.mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 5; this.mesh.name = 'lightning'; scene.add(this.mesh);
  }

  /** The stroke from the cloud at (x, top, z) to the ground: ribbons turned to the camera, w wide. */
  draw(x, y, z, cam, d) {
    const P = [], I = [], C = [], side = new THREE.Vector3(cam.z - z, 0, x - cam.x).normalize(), w = 0.9 + d / 700;
    // (the stem laid whole, then the branches off its points)
    const stem = [], n = 22, top = y + 620; let u = 0, v = 0; for (let i = 0; i <= n; i++) { stem.push([x + side.x * v + side.z * u, top + (y - top) * i / n, z + side.z * v - side.x * u]); u += (Math.random() - 0.5) * 34; v += (Math.random() - 0.5) * 38; } const ex = x - stem[n][0], ez = z - stem[n][2]; stem.forEach((p, i) => { p[0] += ex * i / n; p[2] += ez * i / n; });
    const lay = (S, k) => { const a = P.length / 3; S.forEach((p, i) => { const r = w * k * (1 - 0.3 * i / S.length); for (const s of [-1, 0, 1]) { P.push(p[0] + side.x * s * r * 2.6, p[1], p[2] + side.z * s * r * 2.6); const b = s ? 0 : k; C.push(b * 5.2, b * 5.4, b * 7.5); } if (i) { const o = a + i * 3; I.push(o - 3, o - 2, o, o, o - 2, o + 1, o - 2, o - 1, o + 1, o + 1, o - 1, o + 2); } }); };
    lay(stem, 1); for (let i = 3; i < n - 3; i++) if (Math.random() < 0.3) { const S = [stem[i]], m = 4 + Math.floor(Math.random() * 6), g = (Math.random() < 0.5 ? -1 : 1) * (14 + 22 * Math.random()); for (let j = 0; j < m; j++) { const p = S.at(-1), q = g + (Math.random() - 0.5) * 30; S.push([p[0] + side.x * q, p[1] - 14 - 16 * Math.random(), p[2] + side.z * q]); } lay(S, 0.42); }
    const G = this.mesh.geometry; G.dispose(); const g = this.mesh.geometry = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); this.mat.vertexColors = true; this.mesh.visible = true;
  }

  strike(camera, ground, far = 400 + 2100 * Math.random() ** 1.4, dir = null) {
    const c = camera.position, a = dir ?? Math.random() * 6.283, x = c.x + Math.sin(a) * far, z = c.z + Math.cos(a) * far, y = ground(x, z); this.draw(x, Math.max(-50, y), z, c, far); this.t0 = this.t; this.power = Math.min(1, 700 / (far + 250)); this.wait.push([this.t + far / 340, far]); this.onStrike?.(x, z, far); return far;
  }
  /** k: how much storm (0-1). thunder(d): its sound, when it gets here. */
  update(dt, camera, k, ground, thunder) {
    this.t += dt; if (k > 0.55 && (this.next -= dt) <= 0) { this.next = 3.5 + 12 * Math.random(); this.strike(camera, ground); }
    // (three beats of light, dying away)
    const q = this.t - (this.t0 ?? -9), f = q < 0.62 ? Math.max(0, 1 - q / 0.09) + 0.75 * Math.max(0, 1 - Math.abs(q - 0.17) / 0.06) + 0.5 * Math.max(0, 1 - Math.abs(q - 0.3) / 0.12) : 0; this.mat.opacity = Math.min(1, f * 1.4); if (q > 0.5) this.mesh.visible = false;
    if (f > 0 || this.lit) { const R = this.R, H = R.hemi, S = R.sky?.uniforms?.uGain; R.applyAir?.();
      // (its light is its own colour and the cloud is lit from within: by night it was only more of the night's own dark blue, and a stroke near by lit nothing)
      if (this.lit && R.lightBase === this.was.base) { H.color.copy(this.was.sky); H.groundColor.copy(this.was.ground); if (S) S.value = this.was.gain; } else if (f > 0) this.was = { base: R.lightBase, sky: H.color.clone(), ground: H.groundColor.clone(), gain: S?.value };
      if (f > 0) { const q = Math.min(1, f * this.power * 1.3); H.color.lerp(WHITE, q); H.groundColor.lerp(WHITE, q * 0.3); if (S) S.value *= 1 + q * (0.25 + 5 * (R.dark || 0)); }
      if (f > 0) { const g = f * this.power, day = 1 - (R.dark || 0) * 0.55; R.hemi.intensity += 3.4 * g * day; R.fog.color.addScalar(0.1 * g); R.renderer.setClearColor(R.fog.color); } this.lit = f > 0; }
    for (let i = this.wait.length - 1; i >= 0; i--) if (this.t >= this.wait[i][0]) { thunder?.(this.wait[i][1]); this.wait.splice(i, 1); }
  }
}
