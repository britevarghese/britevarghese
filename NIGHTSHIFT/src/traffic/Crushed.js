// Other people's cars in a crash. The traffic is drawn many at once out of one shape, so none of them could ever show a dent: you came away crumpled, they without a
// mark. One that's hit is given a model of its own - its paint, its number, its name - which is crushed where it was hit, as yours is, and stays so until it's gone.
// (Made ready out of sight and put in its place when it is: some tenths of a second after the crash, with no wait in between.)
import { clamp } from '../core/util.js';

const hyp = Math.hypot, FROM = 4.2;   // m/s, as for your own

export class Crushed {
  constructor(game) { this.game = game; this.list = []; this.stats = { made: 0, dents: 0, let: 0, ms: 0 }; this._S = { wheelComp: [0, 0, 0, 0], damage: 0, hurt: null }; }
  get most() { const q = this.game.preset?.traffic ?? 30; return q < 16 ? 2 : q < 30 ? 3 : 5; }

  /** A blow on a car of the traffic: at (x, z), pushed along (nx, nz) in the world, at so many m/s. */
  hit(c, x, z, nx, nz, speed, half = 0.8) {
    if (!c || c.spec?.bike || !(speed > FROM) || !this.game.onFoot?._make || (c.dist ?? 0) > 70) return; let K = c.crush;
    if (!K) { if (this.list.length >= this.most) { let far = this.list[0]; for (const k of this.list) if ((k.c.dist ?? 1e9) > (far.c.dist ?? 1e9)) far = k; if ((far.c.dist ?? 1e9) < 25) return; this.drop(far); } K = c.crush = { c, v: null, on: false, blows: [], seen: 0 }; this.list.push(K); this._make(K); }
    // (where, as the car has it: it has moved on by the time the model's ready)
    const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw), dx = x - c.x, dz = z - c.z, b = [dx * cs - dz * sn, dx * sn + dz * cs, nx * cs - nz * sn, nx * sn + nz * cs, speed, half]; if (!b.every(Number.isFinite)) return; if (K.on) this._dent(K, b); else if (K.blows.length < 6) K.blows.push(b);
  }
  _make(K) {
    setTimeout(() => {   // (not in the frame of the crash itself)
      if (K.gone) return; const g = this.game, t0 = performance.now(), v = g.onFoot._make(K.c, { headlights: 0, lodDistance: g.preset?.carLod1Distance || 60 }); if (!v) { this.drop(K); return; } K.v = v; this.stats.made++; this.stats.ms = Math.max(this.stats.ms, performance.now() - t0);
      const go = () => { if (K.gone || K.on) return; for (const b of K.blows) this._dent(K, b); K.blows.length = 0; g.scene.add(v.renderer.group); K.on = true; };
      let done = false; const once = () => { if (!done) { done = true; go(); } }; Promise.resolve(g.warm?.(v.renderer.group)).then(once, once); setTimeout(once, 1500);
    }, 0);
  }
  _dent(K, [lx, lz, nx, nz, speed, half]) { this.stats.dents++; const r = K.v.renderer; K.dmg = clamp((K.dmg || 0) + 0.0007 * Math.max(0, speed - 3) ** 2, 0, 1); r.dent(lx, lz, clamp(speed / 25, 0, 1), { nx, nz, speed, half }); r.setDamageLook(K.dmg); }

  /** Is this one drawn by itself now? Put where the car is, if so. */
  place(c, tick, camera) {
    const K = c.crush; K.seen = tick; if (!K.on) return false; const S = this._S, p = c.phys?.s; S.x = c.x; S.y = c.y; S.z = c.z; S.yaw = c.yaw; S.pitch = c.pitch || 0; S.roll = c.roll || 0; S.wheelOff = c.wy?.length === K.v.renderer.wheels.length ? c.wy : null; S.wheelSpin = S.wheelSpinF = c.spin || 0; S.wheelSteer = c.steer || 0; S.brake = c.brake || 0; S.speed = c.v || 0; S.sway = 0; S.vx = p?.vx || 0; S.vz = p?.vz || 0; S.damage = K.dmg || 0;
    const r = K.v.renderer; r.group.visible = true; r.sync(S, this._dt || 0.016, camera.position, this.game.env?.state); return true;
  }
  /** After the traffic's been drawn: whoever's no longer in it goes. */
  after(tick, dt) { this._dt = dt; for (let i = this.list.length - 1; i >= 0; i--) { const K = this.list[i]; if (K.seen === tick) continue; if (K.on) K.v.renderer.group.visible = false; if ((K.away = (K.away || 0) + 1) > 40) this.drop(K); } }
  /** You're taking it: dents and all. */
  take(c) { const K = c.crush; if (!K?.on) return null; this.list.splice(this.list.indexOf(K), 1); K.gone = true; c.crush = null; const v = K.v; v.physics.s.damage = K.dmg || 0; v.renderer.opts.lodDistance = 1e9; return v; }
  drop(K) { const i = this.list.indexOf(K); if (i >= 0) this.list.splice(i, 1); K.gone = true; if (K.c.crush === K) K.c.crush = null; if (K.v) { K.v.renderer.group.removeFromParent(); K.v.dispose(); this.stats.let++; } }
  clear() { for (const K of [...this.list]) this.drop(K); }
}
// ...and every other car that has a model of its own (the police, those you race, the story's, one you left parked)
export function dentVehicle(v, h, k = 0.6) {
  const r = v?.renderer, s = v?.state; if (!r?.dent || !s || !h || !(h.impact * k > FROM) || r.bike) return; if (!r.dentable) r.enableDents(); const cs = Math.cos(s.yaw), sn = Math.sin(s.yaw), dx = h.x - s.x, dz = h.z - s.z; if (hyp(dx, dz) > 9) return;
  r.dent(dx * cs - dz * sn, dx * sn + dz * cs, clamp(h.impact / 25, 0, 1), { nx: h.nx * cs - h.nz * sn, nz: h.nx * sn + h.nz * cs, speed: h.impact * k, half: 0.8 }); r.setDamageLook(s.damage || 0);
}
