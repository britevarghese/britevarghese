// What the cars reflect: the street they are in. The world round the player's car (without the car) drawn into a small
// cube of six pictures, a face or two a frame, which every car's paint, glass and chrome then mirrors - the sky, the
// trees going over, the wall you park by, the shop lights at night. (They used to mirror one picture painted once: a
// made-up city skyline, the same on every road.)
//
// The six faces are drawn in turn from where the car was when the round began, so they join up, and only a whole round
// is handed on. The shadow maps are the main view's, nothing's place is worked out again, and what is only detail (the
// grass tufts, whatever `hide` lists) is left out. preset.reflect: { size, faces } - pixels along a face, faces a frame
// (under 1: one every few frames); none: off, and the cars go by the painted sky (Environment).
import * as THREE from 'three';
import { still } from './StillShadows.js';
import { carEnv } from '../vehicles/CarMaterials.js';

const LEFT = /^(near_|human_|vehicle_|train:|riders|plates|names|marker)/;
const UP = 1.15;   // m over the ground: a car's waistline

export class ReflectionProbe {
  constructor(rm, scene) {
    this.rm = rm; this.scene = scene;
    this.at = new THREE.Vector3(); this.want = new THREE.Vector3(); this.placed = false;
    this.hide = [];          // what isn't drawn into it: the player's own car first of all
    this.face = 0; this.due = 0; this.rounds = 0;
  }

  setPreset(p) {
    const R = p?.reflect || null, key = R ? `${R.size}` : '';
    this.rate = R?.faces || 0;
    if (key === this.key) return;
    this.key = key;
    this.dispose();
    if (!R) return;
    const W = this.rm.WGPU, opts = { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.target = W?.CubeRenderTarget ? new W.CubeRenderTarget(R.size, opts) : new THREE.WebGLCubeRenderTarget(R.size, opts);
    this.target.texture.userData.shared = true;   // (every car's: no car takes it with it)
    this.target.texture.name = 'reflections';
    this.cube = new THREE.CubeCamera(0.4, 17000, this.target);
    this.face = 0; this.rounds = 0; this.placed = false;
  }

  // a thing's parts that have no lamp on them
  _unlit(o) {
    const C = (this._parts ||= new WeakMap()), was = C.get(o); if (was && was.n === o.children.length && this.rounds - was.at < 40) return was.L; let lit = false; o.traverse((q) => { if (q.isLight) lit = true; });
    const L = []; if (!lit) L.push(o); else { const down = (g) => { for (const c of g.children) { let l = false; c.traverse((q) => { if (q.isLight) l = true; }); if (!l) L.push(c); else down(c); } }; down(o); } C.set(o, { n: o.children.length, at: this.rounds, L }); return L;
  }

  // where the cars are, and what not to draw: once a frame
  place(x, y, z, hide) { this.want.set(x, y + UP, z); this.hide = hide; }

  // a frame's worth of it, after the main view is drawn
  tick(scene) {
    if (!this.target || scene !== this.scene || this.off || !this.rm.shadowsReady()) return;
    // the first time, and after being taken somewhere else: all of it at once
    const jump = !this.placed || this.want.distanceToSquared(this.at) > 60 * 60;
    if (jump) { this.face = 0; this.due = 6; this.placed = true; } else this.due = Math.min(3, this.due + (this.rounds > 1 && this.want.distanceToSquared(this.at) < 0.25 ? this.rate * 0.2 : this.rate));   // (standing: the street hardly changes)
    let n = Math.floor(this.due); if (n < 1) return;
    this.due -= n;
    const R = this.rm.renderer, cube = this.cube;
    if (cube.coordinateSystem !== R.coordinateSystem) { cube.coordinateSystem = R.coordinateSystem; cube.updateCoordinateSystem(); }
    const target = R.getRenderTarget(), af = R.getActiveCubeFace?.() || 0, am = R.getActiveMipmapLevel?.() || 0;
    const sm = R.shadowMap, auto = sm.autoUpdate, need = sm.needsUpdate, mw = scene.matrixWorldAutoUpdate;
    const shown = [], off = (o) => { if (o.visible) { o.visible = false; shown.push(o); } };
    // (what hangs lamps on itself keeps those: with a lamp fewer every material in the street was looked up anew, and again for the next picture - seven thousandths of a second each)
    for (const o of this.hide) if (o?.visible) for (const q of this._unlit(o)) off(q);
    // (small in a curved door: the street, its houses and trees do; who walks and drives there only on the top setting)
    if (this.rate < 2) for (const o of scene.children) if (o.visible && !o.isLight && (LEFT.test(o.name) || (o.isInstancedMesh && !still(o)))) { if (o.name.startsWith('vehicle_')) { for (const q of this._unlit(o)) off(q); } else off(o); }
    sm.autoUpdate = false; sm.needsUpdate = false; scene.matrixWorldAutoUpdate = false;
    this.around?.(true);     // (the trees: pictures, not models)
    try {
      while (n-- > 0) {
        if (this.face === 0) { this.at.copy(this.want); cube.position.copy(this.at); cube.updateMatrixWorld(true); }
        R.setRenderTarget(this.target, this.face);
        R.render(scene, cube.children[this.face]);
        if (++this.face === 6) { this.face = 0; this.rounds++; this.target.texture.needsPMREMUpdate = true; }
      }
    } finally {
      R.setRenderTarget(target, af, am);
      sm.autoUpdate = auto; sm.needsUpdate = need; scene.matrixWorldAutoUpdate = mw;
      for (const o of shown) o.visible = true;
      this.around?.(false);
    }
    if (this.rounds && carEnv.tex !== this.target.texture) carEnv.set(this.target.texture);
  }

  dispose() {
    if (!this.target) return;
    carEnv.set(null);
    this.target.dispose(); this.target = null; this.cube = null;
  }
}
