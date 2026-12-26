// Caught: the officer gets out of their car, walks round to your window, says what they have to say, and goes back (pure: render/OfficerView.js
// shows them, core/Highways.js runs it). You may drive off when they have finished; before that, they run back to the car and come after you.
import { Bystander } from './Folk.js';
import { atWindow } from './Officer.js';

const hyp = Math.hypot;
/** A place beside a car (x, z, yaw, w, l: half its width and length): `out` m from its side sd (1 left), `on` m ahead of its middle. */
export const beside = (c, sd, out, on) => { const s = Math.sin(c.yaw), k = Math.cos(c.yaw), o = sd * (c.w + out); return { x: c.x + s * on + k * o, z: c.z + k * on - s * o }; };

export class WindowStop {
  /** o: the officer (game/Officer.js); car: theirs, you: yours ({ x, z, yaw, w, l, door (m the driver sits ahead of its middle), side (1: on the left) }); m: what they caught you for (Officer.js atWindow). */
  constructor(o, car, you, m) {
    Object.assign(this, { o, car, you, m }); this.lines = atWindow(o, m); this.at = -1; this.phase = 'out'; this.t = 0; this.line = null; this.start = { x: you.x, z: you.z };
    const d = beside(car, car.side, 0.5, car.door); this.door = d; this.who = new Bystander({ id: `officer ${o.n}`, name: o.called, look: o.look, seed: (o.n * 0.37) % 1, x: d.x, z: d.z, yaw: car.yaw + car.side * Math.PI / 2, seats: [], benches: [], stance: 0.3 + (o.n * 0.21) % 0.5, job: 'ranger' }); this.who.minded = true; this.who.brisk = 1.15;
  }
  /** The way to your window: out from the car, past its nose, along your side; not through either of them. */
  way(back = false) {
    const { car, you } = this, sd = you.side, w = beside(you, sd, 0.62, you.door), P = [], near = { yaw: Math.atan2(you.x - w.x, you.z - w.z) }, nose = beside(car, car.side, 0.75, car.l + 0.9);
    // (which side of your car theirs opens on: the wrong one, and it is round the back)
    const f = { x: Math.sin(you.yaw), z: Math.cos(you.yaw) }, lat = (p) => (p.x - you.x) * f.z - (p.z - you.z) * f.x, along = (p) => (p.x - you.x) * f.x + (p.z - you.z) * f.z; P.push(nose); const tail = Math.min(along(nose), -you.l - 0.8);
    if (Math.sign(lat(nose)) !== sd || Math.abs(lat(nose)) < you.w + 0.5) { if (Math.abs(lat(nose)) > you.w + 0.4 && Math.sign(lat(nose)) !== sd) P.push(beside(you, -sd, 0.7, tail)); P.push(beside(you, sd, 0.85, tail)); } else P.push(beside(you, sd, 0.85, -you.l * 0.8)); P.push(w);
    // (nothing between the two doors: straight there)
    const inside = (c, x, z) => { const s = Math.sin(c.yaw), k = Math.cos(c.yaw), dx = x - c.x, dz = z - c.z; return Math.abs(dx * k - dz * s) < c.w + 0.3 && Math.abs(dx * s + dz * k) < c.l + 0.3; }; let free = true; for (let i = 0; i <= 20; i++) { const x = this.door.x + (w.x - this.door.x) * i / 20, z = this.door.z + (w.z - this.door.z) * i / 20; if (inside(car, x, z) || inside(you, x, z)) free = false; }
    const L = free ? [back ? this.door : w] : back ? [...P.reverse().slice(1), this.door] : P; return L.map((p, i) => ({ ...p, yaw: i === L.length - 1 ? (back ? car.yaw - car.side * Math.PI / 2 : near.yaw) : 0 }));
  }
  walk(back) { const W = this.way(back); this.who.begin('stand', { secs: 60 }); this.who.post = W.shift(); this.who.path = W; this.goal = back ? this.door : beside(this.you, this.you.side, 0.62, this.you.door); }

  /** dt s on; you: your car as it is now (vx, vz too). Returns what has happened: 'talk' (a line said), 'done' (they are through with you), 'ran', 'in' (back in the car), or null. */
  update(dt, you) {
    this.t += dt; const w = this.who, moved = hyp(you.x - this.start.x, you.z - this.start.z), sp = hyp(you.vx, you.vz);
    if (this.phase === 'gone') return null;
    if (moved > 7 && sp > 2 && this.phase !== 'back' && !this.ran) { this.ran = true; const free = this.phase === 'bye'; this.line = { text: free ? null : 'Hey! Hey! Stop!', left: 2 }; this.phase = 'back'; w.brisk = free ? w.brisk : 2; this.walk(true); if (!free) { this.t = 0; return 'ran'; } }
    w.update(Math.min(dt, 0.1), sp > 1.5 ? [{ ...you }] : [], () => true); if (this.line && (this.line.left -= dt) <= 0) this.line = null;
    const there = this.goal && !w.path.length && hyp(w.x - this.goal.x, w.z - this.goal.z) < 0.35;
    if (this.phase === 'out' && this.t > 0.7) { this.phase = 'walk'; this.walk(false); } else if (this.phase === 'walk' && (there || this.t > 45)) { this.phase = 'talk'; this.t = 0; w.begin('talk', { secs: 30 }); w.aim = Math.atan2(you.x - w.x, you.z - w.z); } else if (this.phase === 'talk' && !this.line) {
      if (++this.at < this.lines.length) { const text = this.lines[this.at]; this.line = { text, left: 1.2 + text.length * 0.05 }; w.begin(this.at === 1 ? 'point' : 'talk', { secs: this.line.left, aim: Math.atan2(you.x - w.x, you.z - w.z) }); return 'talk'; }
      this.phase = 'bye'; this.t = 0; w.aim = null; w.begin('fold', { secs: 1.2 }); return 'done';
    } else if (this.phase === 'bye' && this.t > 1.2) { this.phase = 'back'; this.walk(true); this.t = 0; } else if (this.phase === 'back' && (there || this.t > 45 || (this.ran && this.t > 4))) { this.phase = 'gone'; return 'in'; }
    return null;
  }
}
