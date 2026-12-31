// To sit down, on anything there is to sit on: the plastic chairs before a shop and in it, the benches of a hotel or a tea shop, a sofa at home, the seats of a park, a beach, a bus stand, a ground, a church.
// E when one's in front of it; any way one walks, or E again, and one's up. Nobody sits where somebody else does.
import * as THREE from 'three';

const REACH = 1.25, _v = new THREE.Vector3(), hyp = (a, b) => Math.sqrt(a * a + b * b);

export class Sit {
  constructor(game) { this.game = game; this.at = null; this.html = null; this.t = 0; this.L = []; this.x = 1e9; this.z = 0; this.of = null; }

  // the seats round (x, z), gathered anew as one goes: { x, z, y: how high the seat is, yaw }
  _round(x, z, y) {
    const W = this.game.world, A = this.game.interiors?.active; if (hyp(x - this.x, z - this.z) < 4 && this.of === A && this.t > 0) return this.L; this.x = x; this.z = z; this.of = A; this.t = 1.5; const L = (this.L = []), R = 6, put = (s, sit, abs) => { if (Math.abs(s.x - x) < R && Math.abs(s.z - z) < R) L.push({ x: s.x, z: s.z, yaw: s.yaw || 0, y: abs ? sit : (W.footY ? W.footY(s.x, s.z, y + 0.4) : W.groundHeight(s.x, s.z)) + sit }); };
    if (A) { const c = A.c; for (const s of A.seats || []) put({ x: c.cx + s.x * c.cos + s.z * c.sin, z: c.cz - s.x * c.sin + s.z * c.cos, yaw: s.yaw + c.angle }, A.floor + (s.sit || 0.45), true); }
    for (const t of W.tiles?.values() || []) { if (!t.ready || x > -t.E0 + R || x < -t.E0 - 2000 - R || z < t.N0 - R || z > t.N0 + 2000 + R) continue; for (const s of t.seatList || []) put(s, s.y, true); for (const o of t.wor?.all || []) if (hyp(o.x - x, o.z - z) < 40) for (const s of o.seats) if (s.sit !== undefined) put(s, s.sit, true); for (const o of t.prk?.places || []) if (hyp(o.x - x, o.z - z) < (o.r || 0) + 20) for (const s of o.sits || []) if (s.h > 0.2) put(s, s.y + s.h, true); for (const o of t.gro?.all || []) for (const s of o.sits || []) if (s.h > 0.2) put(s, s.y + s.h, true); }
    return L;
  }
  _taken(s) { return (this.game.peds?.peds || []).some((p) => !p.down && Math.abs(p.x - s.x) < 0.42 && Math.abs(p.z - s.z) < 0.42); }

  // each picture on foot, after everybody else who may want the key
  update(dt, input) {
    const g = this.game, F = g.onFoot; this.html = null; this.t -= dt; if (this.at || !F?.active || F.dead || F.seq || F.climb || F.boat || F.onBus || F.inter?.busy || F.pistol?.armed || g.talk?.open_ || g.story?.cs || g.state.mode !== 'drive' || !(F.state.speed < 1.4)) return;
    const s = F.state, fx = Math.sin(F.camYaw), fz = Math.cos(F.camYaw); let best = null, bd = REACH; for (const q of this._round(s.x, s.z, s.y)) { const dx = q.x - s.x, dz = q.z - s.z, d = hyp(dx, dz), up = q.y - s.y; if (d > REACH || up < 0.15 || up > 1.0) continue; const k = d - 0.5 * ((dx * fx + dz * fz) / (d || 1)); if (k < bd && !this._taken(q)) { bd = k; best = q; } } if (!best) return;
    this.html = 'press <span class="key">E</span> to sit down'; if ((g.hud.prompt.classList.contains('hidden') || g.counter?.html || g.loot?.html) && input.consume('event')) { this.html = null; this.sit(best); }
  }
  late() { const H = this.game.hud, C = this.game.loot?.html || this.game.counter?.html; if (this.at) { H.setPrompt(this.k === 1 ? '<span class="key">E</span> stand up' : null); return; } if (!this.html) return; if (H.prompt.classList.contains('hidden')) H.setPrompt(this.html); else if (C) H.setPrompt(`${C} · <span class="key">E</span> sit down`); }

  sit(q) { const F = this.game.onFoot, s = F.state; this.at = q; this.from = { x: s.x, z: s.z, y: s.y }; this.k = 0; this.y0 = s.yaw; F.boat = this; F.pistol?.holster?.(); s.vx = s.vz = 0; s.speed = 0; F.human?.play?.('sitIdle', { hold: true, fade: 0.35 }); this.game.hud.setPrompt(null); }

  // seated (from OnFoot.update)
  ride(dt, input) {
    const g = this.game, F = g.onFoot, q = this.at, s = F.state, ic = input.controls, h = F.human, body = F.body.group; if (!q || F.dead) { this.up(); return; } this.k = Math.min(1, this.k + dt / 0.45); const k = this.k * this.k * (3 - 2 * this.k), turn = Math.atan2(Math.sin(q.yaw - this.y0), Math.cos(q.yaw - this.y0));
    const ground = Math.min(q.y - 0.3, Math.max(q.y - 0.62, this.from.y)); s.x = this.from.x + (q.x - this.from.x) * k; s.z = this.from.z + (q.z - this.from.z) * k; s.y = ground; s.yaw = this.y0 + turn * k; s.vx = s.vz = 0; s.speed = 0; s.onGround = true; F.hurtT += dt; if (F.hp < 100 && F.hurtT > 4) F.hp = Math.min(100, F.hp + dt * 2);   // (a rest does one good)
    body.position.set(s.x, ground, s.z); body.rotation.set(0, s.yaw, 0); body.updateMatrixWorld(true); if (h) { if (!h.shot) h.play('sitIdle', { hold: true, fade: 0.2 }); h.animate(0, dt, false); if (h.B?.Hips) { const p = h.B.Hips.getWorldPosition(_v); body.position.y += (q.y + 0.09 - p.y) * k; body.position.x += (q.x - Math.sin(q.yaw) * 0.05 - p.x) * k; body.position.z += (q.z - Math.cos(q.yaw) * 0.05 - p.z) * k; body.updateMatrixWorld(true); } }
    if (this.k === 1 && (input.consume('event') || input.consume('enter') || input.consume('jump') || (ic.throttle || 0) > 0.4 || (ic.brake || 0) > 0.4 || Math.abs(ic.steer || 0) > 0.5)) this.up();
  }
  // up again, and a step out before it (or back to where one came from)
  up() {
    const g = this.game, F = g.onFoot, q = this.at, s = F.state; if (!q) return; this.at = null; if (F.boat === this) F.boat = null; F.human?.clearAction?.(0.3); const fx = Math.sin(q.yaw), fz = Math.cos(q.yaw), way = [[q.x + fx * 0.55, q.z + fz * 0.55], [q.x + fx * 0.8, q.z + fz * 0.8], [this.from.x, this.from.z]].find(([x, z]) => this._roomy(x, z)) || [this.from.x, this.from.z]; s.x = way[0]; s.z = way[1]; s.y = F._ground(s.x, s.z); s.vx = s.vz = 0; s.speed = 0; g.hud.setPrompt(null);
  }
  // (somewhere one can walk on from: not the gap between a bench and its table)
  _roomy(x, z) { const F = this.game.onFoot, free = (a, b) => F._free?.(a, b) ?? true; if (!free(x, z)) return false; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, u = Math.sin(a), w = Math.cos(a); if (free(x + u * 0.3, z + w * 0.3) && free(x + u * 0.6, z + w * 0.6) && free(x + u * 0.9, z + w * 0.9)) return true; } return false; }
  clear() { const F = this.game.onFoot; if (F?.boat === this) F.boat = null; this.at = null; this.L = []; this.t = 0; }
}
