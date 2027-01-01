// Somebody in the seat beside you (Settings: Passenger): one of the drivers (game/Drivers.js), sitting as they do (render/Person.js Man), belted on
// their own side. On an easy road their hands lie in their lap and they look about them: out of the side window, at you, back to the road. Where it is rough,
// or the car leans, brakes or slides, the outer hand goes up to the grab handle over the door and holds on to it until a while after it is over, the arm
// reached there joint by joint (two-bone IK) as the body is thrown about; in an open car it grips the edge of the seat beside them.
import * as THREE from 'three';
import { Man, rimHold, knobHold, between } from './Person.js';
import { Posture, Ease } from './Posture.js';
import { Belt } from './Belt.js';

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), V = (x, y, z) => new THREE.Vector3(x, y, z);
/** Where they look when there is nothing to hold on for: rad round to their own side (- across to the driver), down, s, and how often. */
const SIGHTS = [{ turn: 1.05, nod: 0.02, for: 2.2, odds: 0.34 }, { turn: 0.55, nod: 0.0, for: 1.8, odds: 0.26 }, { turn: -0.75, nod: 0.02, for: 1.5, odds: 0.2 }, { turn: -0.35, nod: 0.3, for: 1.1, odds: 0.1 }, { turn: 0.3, nod: -0.16, for: 1.6, odds: 0.1 }];
/** How rough (0 to 1) it has to be before they take hold, and how long (s) they keep hold once it is over. */
export const HOLD = { at: 0.42, off: 0.24, keep: 3 };

/** Whether they hold on: `m` what they feel (render/Posture.js update's m), `was` { on, t }; changed and given back. */
export function holdOn(was, m, dt) {
  m ||= {};
  const k = Math.hypot(m.ax || 0, (m.az || 0) * 0.8) / 11 + Math.abs(m.ay || 0) / 16 + Math.max(0, Math.abs(m.roll || 0) - 0.1) * 1.6 + Math.max(0, Math.abs(m.pitch || 0) - 0.14) * 1.4, go = Math.abs(m.speed || 0) > 0.6;
  was.rough = (was.rough || 0) + (k - (was.rough || 0)) * Math.min(1, dt * (k > (was.rough || 0) ? 7 : 1.2));
  if (was.rough > HOLD.at && go) { was.on = true; was.t = HOLD.keep; } else if (was.on && was.rough < HOLD.off && (was.t -= dt) <= 0) was.on = false; return was;
}

/** The grab handle: a bar on two feet, out from the rail it is screwed to. */
let HANDLE = null;
function handle(at, out) {
  HANDLE ||= { bar: new THREE.CapsuleGeometry(0.0105, 0.15, 4, 8).rotateX(Math.PI / 2), foot: new THREE.BoxGeometry(0.012, 0.05, 0.026), mat: new THREE.MeshStandardMaterial({ color: 0x1d1e20, roughness: 0.62 }) };
  const g = new THREE.Group(); g.name = 'grab handle'; HANDLE.bar.userData.cached = HANDLE.foot.userData.cached = true; g.add(new THREE.Mesh(HANDLE.bar, HANDLE.mat));
  for (const z of [-0.078, 0.078]) { const f = new THREE.Mesh(HANDLE.foot, HANDLE.mat); f.position.set(out * 0.01, 0.022, z); f.rotation.z = -out * 0.4; g.add(f); } g.position.copy(at); for (const m of g.children) m.castShadow = false; return g;
}

export class Passenger {
  /** assets: theirs (render/DriverAssets.js); eye, seat: the driver's (the car's other side is theirs); wide: half the cabin's width at their head (m), if it is known. */
  constructor(assets, eye, seat, wide = null) {
    this.side = -(Math.sign(eye[0]) || 1); this.eye = V(-eye[0], eye[1], eye[2]); this.sit = seat; this.big = assets.build.hand / 0.088;
    this.posture = new Posture(this.side, 0.61); this.ease = new Ease(7, 1, 3.2); this.on = { on: false, t: 0 }; this.next = 2.5; this.seed = 0.43; this.key = ''; this.line = null;
    this.group = new THREE.Group(); this.group.name = 'passenger'; this.man = new Man(assets.man, assets.build, !seat.open, 0.42); this.group.add(this.man.model);
    // (they sit as they are: nobody slides forward for a wheel)
    this.man.long[false] = 1;
    const out = this.side, belt = !seat.open && assets.belt(out); if (belt) { this.belt = new Belt(this.man.model, belt); this.group.add(this.belt.free); const s = seat.slot; this.slot = s ? [-s[0], s[1], s[2]] : [-eye[0] + out * 0.25, Math.min(eye[1] - 0.1, (seat.roof ?? 9) - 0.22), seat.z - 0.24]; }
    // what they hold on to: the handle over their door, within an arm's reach of the shoulder; the seat's edge where there is no roof
    const x = out * Math.min(Math.abs(eye[0]) + 0.24, (wide ?? 9) - 0.045), open = !!seat.open, at = open ? V(out * (Math.abs(eye[0]) + 0.215), seat.y + 0.005, seat.z + 0.27) : V(x, Math.min(eye[1] + 0.14, (seat.roof ?? 9) - 0.065), eye[2] + 0.12);
    if (!open) this.group.add(handle(at, out));
    const axis = (open ? V(-out * 0.1, 0.96, -0.24) : V(-out * 0.42, -0.9, -0.06)).normalize(), inward = V(-out, 0, 0), radial = inward.addScaledVector(axis, -inward.dot(axis)).normalize(), fwd = V(0, 0, 1);
    const W = { hub: at, R: 0, tube: open ? 0.014 : 0.0115, axis, up0: fwd.multiplyScalar(out), right0: radial.clone().negate() };
    this.grab = (f) => rimHold(W, 0, out, 0, this.big, f);
    const lap = (sd) => V(-eye[0] + sd * 0.1, seat.y + 0.15 + assets.build.under * 0.35, seat.z + 0.4); this.lap = [1, -1].map((sd) => (f) => knobHold(lap(sd), sd, this.big, f));
    this.update(0);
  }
  says(line) { this.line = line; }

  /** dt s on, feeling m (TruckModel.feelOf; null while the moment is held, as in a replay that stands). */
  update(dt, m) {
    m ||= {};
    const own = { ...m, steer: 0, gas: 0, brake: 0, gear: null }, P = Object.assign(this.P ||= {}, this.posture.update(dt || 0, own)); P.gas = P.brake = 0; holdOn(this.on, m, dt || 0);
    const k = this.ease.to(this.on.on ? 1 : 0, dt || 0), up = k > 0.995 ? 1 : clamp(k, 0, 1);
    // their own looking about, not a driver's: while nothing is the matter
    if (this.sight) { this.sight.t -= dt; if (this.sight.t <= 0) { this.sight = null; this.next = 2.5 + 6 * this.rand(); } } else if (!this.on.on && (this.next -= dt) <= 0) { let r = this.rand(), s = SIGHTS[0]; for (const q of SIGHTS) { s = q; if ((r -= q.odds) <= 0) break; } this.sight = { turn: s.turn * this.side, nod: s.nod, t: s.for * (0.8 + 0.6 * this.rand()) }; }
    const S = (this.looks ||= { turn: new Ease(5.5, 0.95, 3.2), nod: new Ease(5, 0.95, 2.5) }), t = S.turn.to(this.sight && !this.on.on ? this.sight.turn : 0, dt || 0), n = S.nod.to(this.sight && !this.on.on ? this.sight.nod : 0, dt || 0); P.turn = clamp(P.turn * (1 - Math.min(1, Math.abs(t) * 1.5)) + t, -1.25, 1.25); P.look += n; P.twist += t * 0.12;
    this.man.face(P, dt || 0, this.line);
    const q = (x, s = 300) => Math.round(x * s), key = `${q(up, 250)}|${q(P.lean)},${q(P.nod)},${q(P.twist)},${q(P.bob, 900)}|${q(P.turn, 200)},${q(P.look, 200)},${q(P.tilt, 200)}|${q(P.brace, 60)}|${q(P.breath, 12)}`; if (key === this.key) return; this.key = key;
    const holds = this.lap.map((h, i) => (i === (this.side > 0 ? 0 : 1) && up > 0 ? (f) => (up === 1 ? this.grab(f) : between(h(f), this.grab(f), up)) : h));
    const parent = this.group.parent; parent?.remove(this.group); this.group.updateMatrixWorld(true); this.man.pose(this.eye, holds, false, P, this.sit); this.man.face(P, 0, this.line); if (this.belt) { this.group.updateMatrixWorld(true); this.belt.hang(this.slot); } parent?.add(this.group);
  }
  rand() { this.seed = (this.seed * 9301 + 0.2113) % 1; return this.seed; }
  dispose() { this.group.traverse((o) => o.skeleton?.dispose()); this.belt?.free.geometry.dispose(); }
}
