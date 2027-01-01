// Whoever was at the wheel of the car you take: still there as you come up to it, out across the other seat and the far door as you open theirs - an auto's driver straight out on the other side - and then off up the road
// (Pedestrians.spawnFleeing). The very figure that sat there is the one that gets out. (They were gone the moment F was pressed, and one walked up to an empty car; whoever wasn't looking at the right spot never saw them again.)
import * as THREE from 'three';
import { CrewMember } from '../story/Crew.js';
import { interactionProfile } from '../vehicles/Interaction.js';

const QUICK = 1.9;   // (in a hurry: so much faster than one gets out at home)
export class Ousted {
  /** c: the car as it was in the traffic; v: the one you get into, in its place. null: nobody to be seen at the wheel, or no way out to be shown (a bus, a two-wheeler) */
  static from(game, c, v) {
    const D = game.trafficDrivers, P = !c.spec?.bike && interactionProfile(v); if (!D || !P || P.kind === 'bus' || P.kind === 'bike') return null;
    const h = D.on.get(c) || D._take(c); if (!h) return null; D.on.delete(c); return new Ousted(game, c, v, P, h, D.leave(c));
  }
  constructor(game, c, v, P, h, who) {
    Object.assign(this, { game, v, P, h, who, t: 0 }); h._wheel?.removeFromParent(); h._wheel = null; h.group.removeFromParent(); h.group.position.set(0, 0, 0); h.group.quaternion.identity();
    const m = (this.m = new CrewMember(game, { id: 'ousted', name: '', model: 0, human: h })), was = v.occupied; m.seatIn(v, P); v.occupied = was; this.side = -P.ds; this.wait = 0.12;
  }
  update(dt) {
    const I = this.m.inter, v = this.v; this.t += dt; if (v.gone || !v.renderer) { this.end(false); return false; } const was = v.occupied;
    if ((this.wait -= dt) > 0) { I.update(dt, null); v.occupied = was; return true; }
    if (I.st?.mode === 'seated') { const far = this.P.kind === 'auto'; I.st = { mode: 'exit', v, P: this.P, side: this.side, phase: far ? 'legsOut' : 'handsOff', t: 0, T: 0, from: this.P.seat.clone() }; this.h.play('sitIdle', { hold: true, fade: 0.1 }); }
    I.update(dt * QUICK, null); v.occupied = was; v.controls.handbrake = 1;
    if (!I.st || I.st.phase === 'stepAway' || I.st.phase === 'close' || this.t > 4) { if (I.st && !I.st.closed) I._door?.(v, this.side, false); this.end(true); return false; } return true;
  }
  /** out: they run off; else they're just gone with the car */
  end(out) {
    const g = this.game, I = this.m.inter, s = this.m.state; I._detach(); I.st = null; const p = this.m.group.getWorldPosition(new THREE.Vector3()), v = this.v.state; this.h.clearAction?.(0); this.m.group.removeFromParent(); g.trafficDrivers?._put(this.h);
    if (out) g.peds?.spawnFleeing?.(s.x || p.x, s.z || p.z, v?.x ?? p.x, v?.z ?? p.z, this.who);
  }
}
