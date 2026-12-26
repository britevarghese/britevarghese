// The highway police seen as people: who sits in their cars, and the one who walks up to your window (game/WindowStop.js), made ready behind the
// loading screen with the cars themselves.
import * as THREE from 'three';
import { Figure } from './People.js';
import { loadDriverAssets } from './DriverAssets.js';

export class OfficerView {
  constructor(scene, world) { this.scene = scene; this.world = world; this.group = new THREE.Group(); this.group.name = 'officers'; scene.add(this.group); this.figs = new Map(); this.dt = 0; }
  /** One of them (a look: game/Looks.js) made, to sit and to walk; false if they can't be had. */
  async add(look, ready) {
    const A = await loadDriverAssets(look); if (!A) return false; const f = new Figure(A); f.group.visible = false; this.group.add(f.group); for (const g of Object.values(f.props)) g.visible = true; f.shadow(true); await ready(f.group); this.figs.set(look, f); return true;
  }
  /** The stop as it is (or null), seen from the camera. */
  show(stop, cam, dt) {
    for (const [look, f] of this.figs) if (!stop || look !== stop.look || stop.phase === 'gone') { f.group.visible = false; } if (!stop || stop.phase === 'gone') { this.y = null; return; }
    const f = this.figs.get(stop.look) || this.figs.values().next().value; if (!f) return; const w = stop.who, g = f.group, d = Math.hypot(w.x - cam.position.x, w.z - cam.position.z), y = this.world.height(w.x, w.z); this.y = this.y == null ? y : this.y + (y - this.y) * (1 - Math.exp(-14 * dt));
    const o = w.out, yaw = w.yaw; g.visible = d < 120; if (!g.visible) return; this.group.remove(g); g.position.set(0, 0, 0); g.rotation.y = 0; g.updateMatrixWorld(true); f.pose(o, w.gait, w.speed, w.stance, w.t, (w.gaze.turn - o.turn) * 0.25, dt, 0, { line: stop.line?.text || null }); g.position.set(w.x, this.y, w.z); g.rotation.y = yaw; this.group.add(g);
    // (what they say is written on the police's own panel, over the road: a bubble by their head stood half behind it)
  }
}
