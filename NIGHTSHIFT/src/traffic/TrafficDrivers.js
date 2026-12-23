// Drivers in the traffic: the nearest cars, autos, lorries and buses get a seated person at the wheel (the 'drive'
// clip), hips on the driver's seat: right-hand drive for Kerala's vehicles, in the middle for an autorickshaw.
// Seat positions come from each model's driver's-eye marker. Two-wheelers have their own riders.
import * as THREE from 'three';
import { TRAFFIC_MODELS } from '../vehicles/VehicleCatalog.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1);
const _seat = new THREE.Vector3(), _hip = new THREE.Vector3();
// the driver's seat (hips) along the body, metres from its middle toward the front, for the models without a marker
const CAB_Z = { minitruck: 1.0, lorry: 3.15, ksrtc: 4.55, pvtbus2: 4.45, bolero: 0.1 };

// (an autorickshaw's driver and a state bus's wear khaki)
const KHAKI = { top: 0xb8a070, bottom: 0x8a7650 };

export class TrafficDrivers {
  constructor(game) { this.game = game; this.on = new Map(); this.pool = []; this.seats = {}; this.who = new Map(); }

  _seatOf(type) {
    if (this.seats[type] !== undefined) return this.seats[type];
    const root = this.game.lib.cars?.[type], tm = TRAFFIC_MODELS[type];
    let s = null;
    const eye = root?.getObjectByName('eye_cockpit');
    if (eye) {
      s = eye.position.clone();
      if (type === 'auto') s.x = 0;
      else if (tm && /^kl_/.test(tm.id)) s.x = -Math.max(0.3, Math.abs(s.x));   // right-hand drive
      s.y -= 0.62; s.z += type === "auto" ? -0.08 : 0.06;                            // hips under the eyes (seat back reclined)
      // models whose eye marker was never placed (it sits at the body's middle): the cab is at the front
      // (a pickup's driver sat in the cargo bed, a lorry's and a bus's halfway down the body)
      if (CAB_Z[type] !== undefined && Math.abs(eye.position.z) < 0.01) s.z = CAB_Z[type];
    }
    return (this.seats[type] = s);
  }

  // who drives this car: somebody of their own, the same one as long as it's about (one man in ten thousand of them had
  // driven every third car). Most drivers here are men, and all of a bus's, a lorry's and an autorickshaw's
  driverOf(c) {
    let P = this.who.get(c);
    if (!P) {
      const work = /auto|lorry|truck|bus|ksrtc/.test(c.type);
      P = this.game.humans.someone({ sex: c.drv?.sex ?? (!work && Math.random() < 0.16 ? 'f' : 'm'), age: c.drv?.age, outfit: c.type === 'auto' || c.type === 'ksrtc' ? KHAKI : null });
      this.who.set(c, P);
    }
    return P;
  }
  // (thrown out of it by a car thief: on foot from now on)
  leave(c) { const P = this.who.get(c); this.who.delete(c); return P || null; }
  // their character: an idle one dressed as them, or a new one (null while their face is still being painted)
  _take(c) {
    const H = this.game.humans, P = this.driverOf(c);
    if (!P.made) { if (!P.making) H.wardrobe.ready(P); return null; }
    const i = this.pool.findIndex((h) => h.person.rig === P.rig);
    let h = i >= 0 ? this.pool.splice(i, 1)[0] : null;
    if (h) h.wear(P); else h = H.create(P, { shadow: false });
    if (h) h.play('drive', { hold: true, fade: 0 });
    return h;
  }
  _put(h) { h.group.removeFromParent(); h.strip(); if (this.pool.length < 4) this.pool.push(h); else h.dispose(); }

  // cars: the traffic just drawn (called right after the traffic renderer, every frame, whatever the game is doing). A
  // driver sits only in a car the renderer drew this frame: run apart from the drawing (it froze with the game while
  // the cars drew on), people were left sitting on the road with no car round them
  update(dt, cars = []) {
    const g = this.game, H = g.humans, R = g.trafficRenderer;
    const K = H?.ready && R ? Math.min(8, Math.round((g.preset.people ?? 8) * 0.75)) : 0;
    const want = K ? cars.filter((c) => c.drawn === R.tick && c.dist < 60 && !c.spec?.bike && (c.state === 'drive' || c.pulled) && this._seatOf(c.type)).sort((a, b) => a.dist - b.dist).slice(0, K) : [];
    const keep = new Set(want);
    this._fr = (this._fr || 0) + 1;
    for (const [c, h] of this.on) if (!keep.has(c)) { this._put(h); this.on.delete(c); }
    // (cars gone from the road: their drivers with them)
    if (H && this._fr % 90 === 0 && this.who.size) { const here = new Set(cars); for (const [c, P] of this.who) if (!here.has(c)) { this.who.delete(c); H.census.gone(P); } }
    let made = 0;
    for (const c of want) {
      let h = this.on.get(c);
      if (!h) { if (made) continue; h = this._take(c); if (!h) continue; made++; this.on.set(c, h); g.scene.add(h.group); h._acc = -1; }
      // in a closed car the shins and feet are under the dash, out of sight, and on low or narrow cabins they
      // poked out through the floor and doors: fold them away at the knee (an autorickshaw is open: keep them)
      const fold = c.type === 'auto' ? 1 : 0.001;
      if (h._fold !== fold) { h._fold = fold; for (const b of [h.B.LeftLeg, h.B.RightLeg]) b?.scale.setScalar(fold); }
      // the car's transform, as the traffic renderer draws it
      _q.setFromEuler(_e.set(-(c.pitch || 0), c.yaw, c.roll || 0, 'YXZ'));
      _m.compose(_p.set(c.x, c.y, c.z), _q, _one);
      _seat.copy(this._seatOf(c.type)).applyMatrix4(_m);
      h.group.quaternion.copy(_q);
      // (posed every third frame, with the time since - at once when it's just sat down: sitting still at the wheel,
      // each driver's every clip ran every frame, a third of all the animating the game did)
      if (h._acc < 0) { h.animate(0, dt); h._acc = 0; }
      else if ((h._acc += dt), (this._fr + (h._ph ??= (Math.random() * 3) | 0)) % 3 === 0) { h.animate(0, h._acc); h._acc = 0; }
      // move the body so its hips sit on the seat
      h.group.updateMatrixWorld(true);
      h.B.Hips.getWorldPosition(_hip);
      h.group.position.add(_seat.sub(_hip));
      h.group.updateMatrixWorld(true);
    }
  }
}
