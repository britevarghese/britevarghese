// Whoever and whatever comes into the scene - a street racer, a police jeep, somebody stepping out of a gate - isn't shown before the graphics card is ready for them. A shader first asked for when something is
// drawn stops the picture until it's made, a tenth of a second and more each on Windows, six at a time for a motorbike; their pictures and shapes went over all in one go besides. So: whatever's new and some way
// off is kept out of the picture (its layers), its shaders are made on the side, and then it's let in a few pieces a frame. What's right beside you is shown at once, ready or not.
// And a shader once made is kept: three.js threw it away with the last one to use it, and the next jeep to come by had it made again.
// (kept out by a layer no camera looks at, not by none at all: a layer given meanwhile - somebody taken indoors - is still there when it's let in)
const NEAR = 11, NEAR_CAR = 30, MOST = 1.4e6, WAIT = 1 << 30;
const size = (t) => { const I = t?.image; return I?.width ? I.width * I.height * 4 : I?.data?.byteLength || 0; };
export class Newcomers {
  constructor(game) { this.game = game; this.known = new WeakSet(); this.sent = new WeakSet(); this.wait = []; this.begun = false; this.n = 0; this.kept = 0; this.jobs = []; }
  get on() { return this.game.rm?.backend === 'webgl2'; }
  update(dt) {
    if (!this.on) return; const g = this.game, R = g.rm.renderer, C = g.scene.children, P = R.info.programs; if (P && P.length !== this.kept) { for (const p of P) if (!p._kept) { p._kept = true; p.usedTimes++; } this.kept = P.length; }
    if (!this.begun || g.state.mode === 'menu') { this.begun = true; for (const o of C) this.known.add(o); } else for (let i = C.length - 1; i >= 0 && !this.known.has(C[i]); i--) { this.known.add(C[i]); this._new(C[i]); }   // (whoever's added is at the end)
    let left = MOST; for (const J of this.jobs) { if (left <= 0) break; left = this._send(J.T, left); if (!J.T.length) { J.done(); J.over = true; } } if (this.jobs.length && this.jobs[0].over) this.jobs = this.jobs.filter((J) => !J.over);
    for (const w of this.wait) { w.t += dt; if (left <= 0 && !w.now) continue; const c = g.camera.position, p = w.o.position; if (w.o.parent !== g.scene || Math.hypot(p.x - c.x, p.z - c.z) < w.near * 0.7) w.now = true; if (w.now) { while (w.M.length) this._in(w.M.pop()); continue; } if (!w.ready && w.t < 5) continue; let k = 0; while (w.M.length && left > 0 && k++ < 5) { left = this._send(w.T, left, true); if (w.T.length) break; left -= this._in(w.M.pop()); } }
    // (what was put on somebody meanwhile, a cap or a cane, took over the layers of the one it's on: let in with them)
    if (this.wait.some((w) => !w.M.length)) this.wait = this.wait.filter((w) => { if (w.M.length) return true; w.o.userData.waits = false; w.o.traverse((m) => { if (m.layers.mask & WAIT) this._in(m); }); return false; });
  }
  _in(m) { if (m.layers.mask & WAIT) m.layers.mask = (m.layers.mask & ~WAIT) | (m._lay ?? 1); m._lay = undefined; const A = m.geometry?.attributes; let s = 0; for (const k in A) s += A[k].array?.byteLength || 0; return Math.min(s, 1e6); }
  // the pictures a list still has to send, as many as go over in one frame. -> what's left of the frame's share
  _send(T, left) { const R = this.game.rm.renderer; while (T.length && left > 0) { const t = T.pop(); if (this.sent.has(t)) continue; this.sent.add(t); if (!t.image || t.isRenderTargetTexture || t.isVideoTexture || !(t.version > 0)) continue; try { R.initTexture(t); left -= size(t); } catch { /* (it goes over when it's drawn, then) */ } } return left; }
  _pictures(M) { const T = new Set(); for (const m of M) for (const q of Array.isArray(m.material) ? m.material : [m.material]) for (const k in q) { const t = q[k]; if (t?.isTexture && !this.sent.has(t)) T.add(t); } return [...T]; }
  /** The pictures of these meshes sent ahead, a few a frame; resolved when they're over */
  send(M) { if (!this.on) return Promise.resolve(); const T = this._pictures(M); if (!T.length) return Promise.resolve(); return new Promise((done) => this.jobs.push({ T, done })); }
  _new(o) {
    if (o.isLight || o.isCamera || o.userData.atOnce) return; const g = this.game, M = []; let car = false; o.traverse((m) => { if ((m.isMesh || m.isSprite || m.isPoints) && m.material && m.layers.mask && !m.isInstancedMesh) M.push(m); }); if (!M.length) return; car = /^vehicle_/.test(o.name) || M.length > 40;
    const c = g.camera.position, p = o.position, near = car ? NEAR_CAR : NEAR; if (Math.abs(p.x) + Math.abs(p.z) < 2 || Math.hypot(p.x - c.x, p.z - c.z) < near || M.length < 2) return; this.n++;
    o.userData.waits = true; const w = { o, M, near, t: 0, ready: false, T: this._pictures(M) }; for (const m of M) { m._lay = m.layers.mask; m.layers.mask = WAIT; } this.wait.push(w); g.warm({ traverse: (cb) => { for (const m of M.slice()) cb(m); }, traverseVisible() {} }).then(() => { w.ready = true; }, () => { w.ready = true; });
  }
}
