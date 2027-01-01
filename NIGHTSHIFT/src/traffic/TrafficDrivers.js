// Drivers in the traffic: the nearest cars, autos, lorries and buses get a seated person at the wheel (the 'drive'
// clip), hips on the driver's seat: right-hand drive for Kerala's vehicles, in the middle for an autorickshaw.
// Seats, eyes and steering wheels as measured in each model (CABS); a model not measured goes by its driver's-eye
// marker. Two-wheelers have their own riders.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TRAFFIC_MODELS } from '../vehicles/VehicleCatalog.js';
import { BodyIK, barGrip, rimGrip } from '../vehicles/Interaction.js';

const _m = new THREE.Matrix4(), _inv = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1), _sc = new THREE.Vector3();
const _seat = new THREE.Vector3(), _hip = new THREE.Vector3();
// the driver's seat (hips) along the body, metres from its middle toward the front, for the models without a marker
const CAB_Z = { minitruck: 1.0, lorry: 3.15, ksrtc: 4.55, pvtbus2: 4.45, bolero: 0.1 };
// each cab as the player's own car of that type has it (VehicleRenderer.steeringGeom, which finds the wheel in the model;
// too slow to do in traffic): the eyes, the wheel's middle, the way it faces, its radius; own: the model has none, one is
// drawn; shut: its windows are painted on, nobody to be seen. (By the markers a Scorpio's driver sat in the third row,
// a Dzire's under the dash, and nobody's hands were on the wheel)
export const CABS = {
  auto: { eye: [0, 1.4, 0.15], bars: { pivot: [0, 1.02, 0.684], axis: [0, 0.906, -0.423], c: [0, 1.047, 0.672], bend: 0.18, end: [0.36, -0.03, -0.085], grip: [0.306, 1.026, 0.612] } },
  m800: { eye: [-0.291, 1.154, -0.176], hub: [-0.291, 0.795, 0.531], axis: [0, 0.608, -0.794], R: 0.17 },
  dzire: { eye: [-0.329, 1.272, -0.202], hub: [-0.329, 0.964, 0.349], axis: [-0.006, 0.425, -0.905], R: 0.152 },
  brezza: { eye: [-0.332, 1.4, -0.272], hub: [-0.332, 1.084, 0.325], axis: [-0.018, 0.405, -0.914], R: 0.13 },
  ertiga: { eye: [-0.324, 1.31, 0.046], hub: [-0.324, 1.012, 0.634], axis: [0.006, 0.505, -0.863], R: 0.15 },
  scorpio: { eye: [-0.372, 1.552, 0.083], hub: [-0.372, 1.147, 0.68], axis: [-0.002, 0.424, -0.906], R: 0.138, dip: 0.05 },
  thar: { eye: [-0.399, 1.608, -0.195], hub: [-0.399, 1.25, 0.305], axis: [0, 0.387, -0.922], R: 0.175, own: true },
  minitruck: { eye: [-0.391, 1.48, 0.795], hub: [-0.391, 1.03, 1.215], axis: [0, 0.751, -0.661], R: 0.19, own: true },
  bolero: { shut: true }, ksrtc: { shut: true },
  lorry: { eye: [-0.62, 2.597, 2.913], hub: [-0.62, 2.147, 3.333], axis: [0, 0.751, -0.661], R: 0.23, own: true },
  pvtbus: { eye: [-0.593, 1.9, 3.56], hub: [-0.593, 1.38, 4.08], axis: [-0.001, 0.949, -0.316], R: 0.187 },
  pvtbus2: { eye: [-0.62, 2.414, 3.551], hub: [-0.62, 1.964, 3.971], axis: [0, 0.751, -0.661], R: 0.23, own: true },
  sedan: { eye: [0.371, 1.213, -0.018], hub: [0.371, 0.876, 0.458], axis: [-0.017, 0.356, -0.934], R: 0.233 },
  hatch: { eye: [0.301, 1.24, -0.22], hub: [0.3, 0.958, 0.303], axis: [0, 0.392, -0.921], R: 0.171 },
  suv: { eye: [0.42, 1.763, 0.206], hub: [0.42, 1.509, 0.595], axis: [0, 0.387, -0.922], R: 0.175, own: true },
  van: { eye: [0.42, 1.73, 1.08], hub: [0.42, 1.304, 1.573], axis: [0, 0.514, -0.859], R: 0.165 },
  truck: { eye: [0.65, 2.16, 2.16], hub: [0.65, 1.7, 2.685], axis: [0, 0.588, -0.809], R: 0.255 },
  bus: { eye: [0.65, 1.74, 4.42], hub: [0.65, 1.418, 4.904], axis: [0, 0.919, -0.393], R: 0.254 },
};
for (const C of Object.values(CABS)) {
  if (C.shut) continue;
  const v = (a) => new THREE.Vector3(...a);
  C.eye = v(C.eye);
  if (C.bars) { const B = C.bars; for (const k of ['pivot', 'axis', 'c', 'end', 'grip']) B[k] = v(B[k]); B.axis.normalize(); continue; }
  C.hub = v(C.hub); C.axis = v(C.axis).normalize();
  C.up = new THREE.Vector3(0, 1, 0).projectOnPlane(C.axis).normalize(); C.right = new THREE.Vector3().crossVectors(C.up, C.axis).normalize();
}
const _t = new THREE.Vector3(), _h = new THREE.Vector3(), _k = new THREE.Vector3(), _qt = new THREE.Quaternion();

// what the hands are on where the model has nothing there, about its own pivot in one piece: a wheel with three spokes,
// or an autorickshaw's handlebar
let _wheelMat = null;
function drawn(C) {
  const parts = [], put = (g, col, m = null) => {
    g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); if (m) g.applyMatrix4(m);
    const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(col, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); parts.push(g);
  };
  const DARK = [0.012, 0.012, 0.014], GREY = [0.06, 0.065, 0.07], Y = new THREE.Vector3(0, 1, 0);
  if (C.bars) {
    const B = C.bars, at = (p, s) => p.clone().setX(s * p.x).add(B.c).sub(B.pivot), bend = new THREE.Vector3(B.bend, 0, 0), out = B.end.clone().sub(bend).normalize();
    put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([at(B.end, -1), at(bend, -1), at(bend, 1), at(B.end, 1)], false, 'catmullrom', 0.1), 16, 0.011, 6, false), [0.4, 0.41, 0.43]);
    for (const s of [-1, 1]) put(new THREE.CylinderGeometry(0.018, 0.018, 0.12, 10), DARK, new THREE.Matrix4().compose(B.grip.clone().setX(s * B.grip.x).sub(B.pivot), new THREE.Quaternion().setFromUnitVectors(Y, out.clone().setX(s * out.x)), new THREE.Vector3(1, 1, 1)));
    put(new THREE.CylinderGeometry(0.02, 0.024, 0.3, 8), GREY, new THREE.Matrix4().compose(B.axis.clone().multiplyScalar(-0.12), new THREE.Quaternion().setFromUnitVectors(Y, B.axis), new THREE.Vector3(1, 1, 1)));
  } else {
    const base = new THREE.Matrix4().makeBasis(C.right.clone().negate(), C.up, C.axis.clone().negate());
    put(new THREE.TorusGeometry(C.R, 0.016, 8, 32), DARK, base);
    for (const a of [Math.PI / 2, -Math.PI / 2, Math.PI]) put(new THREE.BoxGeometry(0.03, C.R, 0.012).rotateZ(-a).translate(Math.sin(a) * C.R / 2, Math.cos(a) * C.R / 2, 0.012), GREY, base);
    put(new THREE.CylinderGeometry(0.05, 0.055, 0.04, 14).rotateX(Math.PI / 2).translate(0, 0, 0.02), DARK, base);
    put(new THREE.CylinderGeometry(0.03, 0.035, 0.3, 8).rotateX(Math.PI / 2).translate(0, 0, 0.18), DARK, base);
  }
  return mergeGeometries(parts);
}

// (an autorickshaw's driver and a state bus's wear khaki)
const KHAKI = { top: 0xb8a070, bottom: 0x8a7650 };

export class TrafficDrivers {
  constructor(game) { this.game = game; this.on = new Map(); this.pool = []; this.seats = {}; this.who = new Map(); }

  _seatOf(type) {
    if (this.seats[type] !== undefined) return this.seats[type];
    const C = CABS[type];
    // (the hips under the eyes and a little ahead of them: the seat back is reclined)
    if (C) return (this.seats[type] = C.shut ? null : new THREE.Vector3(C.eye.x, C.eye.y - (/bus|lorry|truck/.test(type) ? 0.7 : 0.66), C.eye.z + (/bus|lorry|truck|auto/.test(type) ? 0 : 0.08)));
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
      // (in Kerala somebody with a home and a family too: life/Life.js. In a driver's khaki they're made first, and given one after)
      const life = this.game.life?.on && !c.outfit && c.type !== 'auto' && c.type !== 'ksrtc' ? this.game.life : null, T = life?.stranger({ sex: c.drv?.sex ?? (!work && Math.random() < 0.16 ? 'f' : 'm'), age: c.drv?.age });
      if (T) { P = life.look(T.p); life.about.set(T.p.id, { trip: T, driver: true }); this.game.humans.census.add(P); }
      else P = this.game.humans.someone({ sex: c.drv?.sex ?? (!work && Math.random() < 0.16 ? 'f' : 'm'), age: c.drv?.age, outfit: c.outfit || (c.type === 'auto' || c.type === 'ksrtc' ? KHAKI : null) });
      if (!T && !P.mine && !c.outfit && this.game.life?.on) { const L = this.game.life, Q = L.adopt(P); if (Q) { Q.p.job = c.type === 'auto' ? 'auto driver' : 'bus driver'; L.about.set(Q.p.id, { trip: Q, driver: true }); } }
      this.who.set(c, P);
    }
    return P;
  }
  // (thrown out of it by a car thief: on foot from now on)
  // (calm: got out by themselves, after a crash)
  // (couldn't get out after all: at the wheel still)
  back(c, P) { this.who.set(c, P); c.manned = true; if (P.mine) this.game.life.about.set(P.mine.id, { trip: { p: P.mine }, driver: true }); }
  leave(c, calm = false) { const P = this.who.get(c), life = this.game.life, m = P?.mine; c.manned = false; this.who.delete(c); if (m) { life.about.delete(m.id); if (!calm) life.robbed(m); } return P || null; }
  // their character: an idle one dressed as them, or a new one (null while their face is still being painted)
  _take(c) {
    const H = this.game.humans, P = this.driverOf(c);
    if (!P.made) { if (!P.making) H.wardrobe.ready(P); return null; }
    const i = this.pool.findIndex((h) => h.person.rig === P.rig);
    let h = i >= 0 ? this.pool.splice(i, 1)[0] : null;
    if (h) h.wear(P); else h = H.create(P, { shadow: false });
    if (h) { h.play('drive', { hold: true, fade: 0 }); h._ik = new BodyIK(h); h._fwd = h._low = 0; }
    return h;
  }
  // the hands closed round the wheel a little above its middle, or round the bars; the wheel that's drawn turns, and they
  // with it (_m: the car). `reach`: only how far forward the body has to come for the arms to keep a bend, wheel straight
  _hands(c, h, C, reach = false) {
    const st = reach ? 0 : c.steer || 0, ik = h._ik, two = [1, -1].map((s) => {
      const G = C.bars ? barGrip(C.bars, s, st) : rimGrip(C, s * 1.25 - (C.own ? st * 2.6 : 0), s); G.at.applyMatrix4(_m); for (const k of ['bar', 'up', 'fwd']) G[k].applyQuaternion(_q); return G;
    });
    if (reach) return Math.max(ik.short(1, two[0]), ik.short(-1, two[1]));
    ik.holdBoth(two[0], two[1], _h.set(0.6, -0.8, -0.2).applyQuaternion(_q).clone(), _h.set(-0.6, -0.8, -0.2).applyQuaternion(_q).clone()); return 0;
  }
  _put(h) { h._wheel?.removeFromParent(); h._wheel = null; h.group.removeFromParent(); h.strip(); if (this.pool.length < 4) this.pool.push(h); else h.dispose(); }

  _wheel(type, C) {
    const m = new THREE.Mesh(C.geo ??= drawn(C), (_wheelMat ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.35 })));
    m.name = 'traffic_wheel'; this.game.scene.add(m); return m;
  }

  // cars: the traffic just drawn (called right after the traffic renderer, every frame, whatever the game is doing). A
  // driver sits only in a car the renderer drew this frame: run apart from the drawing (it froze with the game while
  // the cars drew on), people were left sitting on the road with no car round them
  // (cabs: the ambulance, the fire engine, the recovery truck - Incidents.cabs. They drove about with nobody at the wheel)
  update(dt, cars = [], cabs = []) {
    const g = this.game, H = g.humans, R = g.trafficRenderer;
    const K = H?.ready && R ? Math.min(8, Math.round((g.preset.people ?? 8) * 0.75)) : 0;
    const want = K ? cars.filter((c) => c.drawn === R.tick && c.dist < 60 && !c.spec?.bike && (c.state === 'drive' || c.pulled || (c.manned && (c.state === 'knocked' || c.state === 'wreck'))) && this._seatOf(c.type)).sort((a, b) => a.dist - b.dist).slice(0, K) : [];
    if (K && cabs.length) { const L = cabs.filter((c) => c.dist < 60 && this._seatOf(c.type)).sort((a, b) => a.dist - b.dist).slice(0, 4); want.unshift(...L); want.length = Math.min(want.length, Math.max(K, L.length + 2)); }
    const keep = new Set(want);
    this._fr = (this._fr || 0) + 1;
    for (const [c, h] of this.on) if (!keep.has(c)) { this._put(h); this.on.delete(c); }
    // (cars gone from the road: their drivers with them)
    if (H && this._fr % 90 === 0 && this.who.size) { const here = new Set([...cars, ...cabs]); for (const [c, P] of this.who) if (!here.has(c)) { this.who.delete(c); H.census.gone(P); if (P.mine && this.game.life?.about.get(P.mine.id)?.driver) this.game.life.about.delete(P.mine.id); } }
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
      _m.compose(_p.set(c.x, c.y, c.z), _q, _one); if (c.mat) { _m.copy(c.mat); _m.decompose(_p, _q, _sc); }
      _seat.copy(this._seatOf(c.type)).applyMatrix4(_m);
      h.group.quaternion.copy(_q);
      // (just been hit: thrown against the belt and back, about the hips)
      const J = c.jolt; if (J && J.t < 1.1) { J.t += dt; const w = Math.exp(-J.t * 4.2) * Math.sin(Math.min(J.t * 13, 9.4)), lim = (v) => Math.max(-0.42, Math.min(0.42, v)); h.group.quaternion.multiply(_qt.setFromEuler(_e.set(lim(-J.z * 0.045) * w, 0, lim(J.x * 0.045) * w))); }
      // (posed every third frame, with the time since - at once when it's just sat down: sitting still at the wheel,
      // each driver's every clip ran every frame, a third of all the animating the game did)
      let posed = false;
      if (h._acc < 0) { h.animate(0, dt); h._acc = 0; posed = true; }
      else if ((h._acc += dt), (this._fr + (h._ph ??= (Math.random() * 3) | 0)) % 3 === 0) { h.animate(0, h._acc); h._acc = 0; posed = true; }
      // move the body so its hips sit on the seat
      h.group.updateMatrixWorld(true);
      h.B.Hips.getWorldPosition(_hip);
      h.group.position.add(_seat.sub(_hip));
      h.group.updateMatrixWorld(true);
      const C = CABS[c.type]; if (!C) continue;
      // (a tall one sits lower: the eyes no higher than the cab has them)
      if (posed && h.B.Head) h._low = Math.max(0, h.B.Head.getWorldPosition(_hip).applyMatrix4(_inv.copy(_m).invert()).y - (C.eye.y - 0.06));
      if (h._low) h.group.position.y -= h._low;
      // (and up to the wheel, as one moves the seat: they sat where the arms, dead straight, didn't reach it)
      if (h._fwd) { h.group.position.addScaledVector(_k.set(0, 0, 1).applyQuaternion(_q), h._fwd); if (C.dip) h.group.position.y -= C.dip * Math.min(1, h._fwd / 0.15); }   // (dip: the roof comes down on the way, and the seat with it)
      if (h._low || h._fwd) h.group.updateMatrixWorld(true);
      if (posed) { const d = this._hands(c, h, C, true); const f = Math.max(0, Math.min(d, (C.bars ? 0.1 : C.hub.z - this._seatOf(c.type).z - 0.36) - (h._fwd || 0))); if (f > 0.004) { h._fwd = (h._fwd || 0) + f; h.group.position.addScaledVector(_k.set(0, 0, 1).applyQuaternion(_q), f); h.group.updateMatrixWorld(true); } h._ik.lean(d - f - 0.02); this._hands(c, h, C); }
      if (C.own || C.bars) {
        const w = h._wheel ??= this._wheel(c.type, C);
        w.position.copy(C.bars ? C.bars.pivot : C.hub).applyMatrix4(_m);
        w.quaternion.copy(_q).multiply(_qt.setFromAxisAngle(C.bars ? C.bars.axis : C.axis, C.bars ? c.steer || 0 : (c.steer || 0) * -2.6));
      }
    }
  }
}
