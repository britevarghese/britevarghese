// The light the camps give after dark: the lanterns by their doors, the workshops' strip lights, the fires. Two real
// lights for all of them, on the two nearest, moved on (let down, then up again) as you come to others: every light in
// the scene is worked out for every pixel of it, so there are always two, dark by day.
import * as THREE from 'three';

const REACH = 75, KIND = { lamp: [0xffb468, 9, 15], tube: [0xe6f0ff, 11, 12], fire: [0xff8a3c, 22, 17], bulb: [0xffc070, 7, 11], street: [0xffd9a0, 26, 22], lava: [0xff5a1e, 26, 36], flood: [0xf2f6ff, 60, 60] };       // colour, candela, how far (m)

export class CampLights {
  constructor(scene) {
    this.lights = [0, 1].map(() => { const l = new THREE.PointLight(0xffffff, 0, 15, 1.7); l.castShadow = false; l.userData.on = null; l.userData.k = 0; scene.add(l); return l; });
    this.near = [];
  }
  /** eye: the camera or the truck ({ x, z }); near(x, z, r, out): the places lit within r ({ id, x, y, z, kind }); dark, fire: 0-1. */
  update(eye, near, dark, fire, t, dt) {
    const list = this.near; list.length = 0;
    if (dark > 0.02) near(eye.x, eye.z, REACH, list);
    for (const p of list) p.d = Math.hypot(p.x - eye.x, p.z - eye.z);
    list.sort((a, b) => a.d - b.d);
    const want = list.slice(0, 2), free = want.filter((p) => !this.lights.some((l) => l.userData.on?.id === p.id));
    for (const l of this.lights) {
      const u = l.userData, keep = u.on && want.some((p) => p.id === u.on.id);
      u.k = Math.max(0, Math.min(1, u.k + (keep ? dt : -dt) * 2.2));
      if (!keep && u.k <= 0) { u.on = free.shift() || null; if (u.on) { const [c, , far] = KIND[u.on.kind]; l.color.setHex(c); l.distance = far; l.position.set(u.on.x, u.on.y, u.on.z); } }
      const on = u.on;
      l.intensity = on ? KIND[on.kind][1] * u.k * (on.kind === 'fire' ? fire * (0.86 + 0.1 * Math.sin(t * 11) + 0.08 * Math.sin(t * 17.3 + 1)) : dark) : 0;
    }
  }
}
