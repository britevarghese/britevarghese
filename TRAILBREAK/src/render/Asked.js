// The parts of our own car that nobody sees (every graphics level): the undercarriage under its body, the driver's shoes, the back of the dash. Fifty draws and a hundred thousand triangles of it were
// worked out in every picture, most of them behind its own doors. The graphics card is asked, as each such part is drawn after the body, whether any of it came through (an occlusion query); it answers a
// frame or two later, never waited on. What did not twice running is left out, drawn again one frame in EVERY to ask anew; and all of it is back at once as soon as the car is looked at from elsewhere.
import * as THREE from 'three';

const EVERY = 4, TWICE = 2, TURN = Math.cos(0.045), MOVE = 0.35;
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _d = new THREE.Vector3();

export class Asked {
  constructor(renderer) { this.R = renderer; this.gl = renderer.getContext(); this.parts = []; this.root = null; this.frame = 0; this.on = !!this.gl.createQuery; this.camera = null; this.p = new THREE.Vector3(1e9, 0, 0); this.d = new THREE.Vector3(); this.out = 0; this.free = []; }

  /** The parts of a car that may be hidden in it: solid, and casting no shadow of their own (those that do are seen by the sun). */
  take(root) {
    const had = new Map(this.parts.map((a) => [a.o, a])), now = []; this.root = root;
    root?.traverse((o) => {
      if (!o.isMesh || o.castShadow || o.isInstancedMesh || Array.isArray(o.material) || o.material.transparent || o.material.transmission > 0 || o.material.depthTest === false || !(o.renderOrder === 0 || had.has(o))) return; const was = had.get(o); if (was) { had.delete(o); now.push(was); return; }
      const a = { o, k: now.length, q: null, asking: false, not: 0, hid: false, mask: -1, order: o.renderOrder, b: o.onBeforeRender, e: o.onAfterRender }; o.renderOrder = 1; now.push(a);
      o.onBeforeRender = (...x) => { a.b.apply(o, x); if (this.now && x[2] === this.camera && x[4] === o.material && !a.q) { a.q = this.free.pop() || this.gl.createQuery(); a.asking = true; this.gl.beginQuery(this.gl.ANY_SAMPLES_PASSED, a.q); } };
      o.onAfterRender = (...x) => { if (a.asking) { a.asking = false; this.gl.endQuery(this.gl.ANY_SAMPLES_PASSED); } a.e.apply(o, x); };
    });
    for (const a of had.values()) this.drop(a); this.parts = now;
  }
  drop(a) { const o = a.o; o.onBeforeRender = a.b; o.onAfterRender = a.e; o.renderOrder = a.order; if (a.q) { this.gl.deleteQuery(a.q); a.q = null; } }

  /** Before the picture: what the card has answered, and what is left out of this one. */
  before(root, camera) {
    if (!this.on) return; if (root !== this.root || this.frame % 90 === 0) this.take(root); this.frame++; this.camera = camera; this.now = true; this.out = 0; if (!root) return; const gl = this.gl;
    // (how the camera has the car: from elsewhere than when they were asked, all may be seen)
    _m.copy(root.matrixWorld).invert().multiply(camera.matrixWorld); _p.setFromMatrixPosition(_m); _d.set(-_m.elements[8], -_m.elements[9], -_m.elements[10]).normalize(); const L = Math.max(_p.length(), 0.5), other = _p.distanceTo(this.p) > Math.min(MOVE, L * 0.045) || _d.dot(this.d) < TURN; if (other) { this.p.copy(_p); this.d.copy(_d); }
    for (const a of this.parts) {
      if (other) { a.not = 0; a.hid = false; a.stale = !!a.q; }
      if (a.q && gl.getQueryParameter(a.q, gl.QUERY_RESULT_AVAILABLE)) { const seen = gl.getQueryParameter(a.q, gl.QUERY_RESULT); this.free.push(a.q); a.q = null; if (a.stale) a.stale = false; else { a.not = seen ? 0 : a.not + 1; a.hid = a.not >= TWICE; } }
      if (a.hid && (this.frame + a.k) % EVERY) { a.mask = a.o.layers.mask; a.o.layers.mask = 0; if (a.mask) this.out++; }
    }
  }
  after() { this.now = false; for (const a of this.parts) if (a.mask >= 0) { a.o.layers.mask = a.mask; a.mask = -1; } }
}
