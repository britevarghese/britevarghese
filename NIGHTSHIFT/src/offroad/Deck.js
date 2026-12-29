// What the driver of a 4x4 has under their hand off the road: the low range, the diff lock, the tyres' air, the winch - on the number keys, shown over the
// speedometer while the car's on its off-road simulation (Rig.js) -, and the winch's rope: hooked round the nearest stout tree the way the car faces, or to a
// stake driven into the ground where there's none, reeled in for as long as the key's held.
import * as THREE from 'three';
import { V3 } from './phys/math.js';

const KEYS = [['low', 'rigLow', '4'], ['lock', 'rigLock', '5'], ['air', 'rigAir', '6'], ['winch', 'winch', '7']], SEG = 16, SIDE = 5, STAKE = 13500, _p = new V3(), _q = new V3();   // (STAKE: N, about what a buried spare wheel holds in firm earth)
export class Deck {
  constructor(game, wild) { this.g = game; this.W = wild; this.el = null; this.told = {}; this.press = 0; this.rope = null; this.was = ''; this.stuckT = 0; }
  _bar() {
    const root = document.getElementById('hud') || document.body, el = this.el = document.createElement('div'); el.className = 'rigbar hidden'; el.innerHTML = KEYS.map(([id, , k]) => `<div data-id="${id}"><b></b><kbd>${k}</kbd></div>`).join(''); root.append(el); this.cells = Object.fromEntries([...el.children].map((c) => [c.dataset.id, c]));
    // (a finger does as well as a key)
    for (const [id, act] of KEYS) this.cells[id].addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.tap = act; });
  }
  _say(id, text, t = 4, again = 60) { const now = performance.now() / 1000; if (now - (this.told[id] ?? -1e9) < again) return; this.told[id] = now; this.g.ui.toast(text, '', t); }
  update(dt, on) {
    const g = this.g, v = g.player, V = v?.physics, R = V?.rig, s = V?.s, act = on && !!R && R.on && !g.onFoot?.active; if (!this.el) { if (!act) return; this._bar(); } if (this.shown !== act) { this.shown = act; this.el.classList.toggle('hidden', !act); }
    if (!act) { if (R?.v.winch.attached) R.v.detachWinch(); this._draw(null); return; }
    const I = g.input, d = R.v.dt, W = R.v.winch, hit = (a) => { const t = this.tap === a; if (t) this.tap = null; return I.consume(a) || t; };
    this._say('first', '4x4: <b>4</b> low range · <b>5</b> diff lock · <b>6</b> tyre air · <b>7</b> winch', 6, 1e9);
    if (hit('rigLow')) { const want = !R.low; R.set({ low: want }); if (R.low !== want) g.ui.toast('Low range: slow down first', 'err', 1.6); else g.ui.toast(want ? 'Low range: slow and strong' : 'High range', '', 1.4); }
    if (hit('rigLock')) { if (d.diffs.rear === 'auto') g.ui.toast('Its rear diff locks by itself when a wheel spins', '', 2.2); else { R.set({ locked: !R.locked }); g.ui.toast(R.locked ? 'Diffs locked: both wheels turn together' : 'Diffs open', '', 1.6); } }
    if (hit('rigAir')) { R.set({ soft: !R.soft }); g.ui.toast(R.soft ? 'Letting air out: softer tyres float on mud and sand' : 'Pumping the tyres up', '', 2); }
    // the winch: a press hooks it on, held it reels in, a short tap lets go. (By a finger: one tap on, reeling, the next off)
    const touch = this.tap === 'winch', down = I._any?.(['Digit7']) || false; if (hit('winch')) { if (!W.attached) { this._hook(R, s); this.auto = touch; this.press = 0; this.fresh = true; } else if (this.auto || touch) { R.v.detachWinch(); this.auto = false; } else this.press = 0; }
    if (W.attached) {
      if (down) { this.press += dt; } else if (this.press > 0) { if (this.press < 0.22 && !this.fresh) R.v.detachWinch(); this.press = 0; this.fresh = false; } W.motor = (down && this.press > 0.12) || this.auto ? 1 : 0;
      const n = W.len; if (n < 2.2) W.motor = 0;
    }
    if (W.pulledOut) { W.pulledOut = false; this.auto = false; g.ui.toast('The stake pulled out of the ground', 'err', 2.5); }
    // stuck, or over on its side
    this.stuckT = s.stuck ? this.stuckT + dt : 0; if (this.stuckT > 1.2 && !W.attached) this._say('stuck', 'Stuck: <b>7</b> hooks the winch to a tree, hold it to pull · <b>6</b> lets air out of the tyres', 5, 25); if (s.over) this._say('over', 'On its side: <b>R</b> puts it back on its wheels', 4, 12);
    const P = Math.round(R.v.psi), T = [[d.low ? '4L' : d.fourWD ? '4H' : '2H', d.low], [d.lockRear || d.autoLock ? 'LOCK' : 'DIFF', d.lockRear || d.autoLock], [P + ' psi', P < 24], [W.attached ? Math.round(W.len) + ' m' : 'WINCH', W.attached]], k = T.map((q) => q.join()).join('|');
    if (k !== this.was) { this.was = k; KEYS.forEach(([id], i) => { const c = this.cells[id]; c.firstChild.textContent = T[i][0]; c.classList.toggle('on', !!T[i][1]); }); }
    this._draw(W.attached ? R : null);
  }
  // round a tree ahead of it, the nearest first; else round one anywhere in reach; else a stake ahead
  _hook(R, s) {
    const w = this.g.world, v = R.v, most = v.winch.maxLen, L = w.collision.query(s.x - most, s.z - most, s.x + most, s.z + most, []); v.toWorld(v.winch.fairlead, _p); let best = null, bs = 1e9; const fx = v.fwd.x, fz = v.fwd.z;
    for (const c of L) { if ((c.kind !== 'tree' && c.kind !== 'pole') || c.broken || c.off || Math.min(c.hx, c.hz) < (c.kind === 'tree' ? 0.09 : 0.04)) continue; const dx = c.cx - _p.x, dz = c.cz - _p.z, d = Math.sqrt(dx * dx + dz * dz); if (d > most - 1 || d < 2.5) continue; const a = (dx * fx + dz * fz) / d, q = d * (a > 0.35 ? 1 : a > 0 ? 2 : 6); if (q < bs) { bs = q; best = c; } }
    if (best) { const y = w.groundHeight(best.cx, best.cz, s.y) + 0.75, dx = _p.x - best.cx, dz = _p.z - best.cz, d = Math.sqrt(dx * dx + dz * dz) || 1, r = Math.min(best.hx, best.hz); this.tree = { x: best.cx, y, z: best.cz, r }; if (v.attachWinch('tree', new V3(best.cx + dx / d * r, y, best.cz + dz / d * r))) { this.g.ui.toast('Hooked to a tree: hold <b>7</b> to reel in, tap to let go', '', 2.6); return; } }
    const D = Math.min(16, most - 3), x = _p.x + fx * D, z = _p.z + fz * D, y = w.groundHeight(x, z, s.y); this.tree = null; if (v.attachWinch('ground', new V3(x, y + 0.1, z), null, null, STAKE)) this.g.ui.toast('No tree in reach: hooked to a stake in the ground · hold <b>7</b>', '', 2.8);
  }
  _draw(R) {
    if (!R) { if (this.rope) this.rope.visible = this.strap.visible = false; return; }
    if (!this.rope) {
      const n = (SEG + 1) * SIDE, geo = new THREE.BufferGeometry(), ix = []; geo.setAttribute('position', (this.P = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage))); geo.setAttribute('normal', (this.N = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)));
      for (let i = 0; i < SEG; i++) for (let k = 0; k < SIDE; k++) { const a = i * SIDE + k, b = i * SIDE + (k + 1) % SIDE; ix.push(a, a + SIDE, b, b, a + SIDE, b + SIDE); } geo.setIndex(ix); this.rope = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ name: 'winchRope', color: 0x2b2a26, roughness: 0.8 })); this.rope.frustumCulled = false; this.rope.castShadow = true;
      this.strap = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.07, 14, 1, true), new THREE.MeshStandardMaterial({ name: 'winchStrap', color: 0xb4531f, roughness: 0.9, side: THREE.DoubleSide })); this.g.scene.add(this.rope, this.strap);
    }
    const W = R.v.winch, w = this.g.world, A = R.v.toWorld(W.fairlead, _p), B = W.anchor, dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1, slack = Math.max(0, W.len - d), sag = Math.min(1.2, Math.sqrt(3 * slack * d / 8) + 0.0008 * d * d * (W.tension > 500 ? 0 : 1)), l = Math.sqrt(dx * dx + dz * dz) || 1, sx = dz / l, sz = -dx / l, P = this.P.array, N = this.N.array;
    this.rope.position.set(A.x, A.y, A.z); for (let i = 0, o = 0; i <= SEG; i++) { const t = i / SEG, x = dx * t, z = dz * t; let y = dy * t - sag * 4 * t * (1 - t); if (sag > 0.1) y = Math.max(y, w.groundHeight(A.x + x, A.z + z, A.y) + 0.02 - A.y); for (let k = 0; k < SIDE; k++, o += 3) { const a = k / SIDE * Math.PI * 2, c = Math.cos(a), q = Math.sin(a); N[o] = sx * c; N[o + 1] = q; N[o + 2] = sz * c; P[o] = x + sx * c * 0.011; P[o + 1] = y + q * 0.011; P[o + 2] = z + sz * c * 0.011; } }
    this.P.needsUpdate = this.N.needsUpdate = true; this.rope.visible = true; const T = this.tree; this.strap.visible = !!T; if (T) { this.strap.position.set(T.x, T.y, T.z); this.strap.scale.set(T.r + 0.025, 1, T.r + 0.025); }
  }
}
