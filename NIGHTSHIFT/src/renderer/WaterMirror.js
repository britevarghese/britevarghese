// The water a mirror: what stands on the banks - trees, houses, bridges, boats, hills - drawn once more from under the water, as big as the setting allows and as often, and laid into the water where the eye would see it,
// drawn about by its ripples. Only while there's wide water near. Between two pictures of it the last one is used from where it was taken, so it doesn't slide. (WebGL; preset.mirror: { w: how wide, every: pictures between })
import * as THREE from 'three';

// what's big enough to be seen in it: of the scene's things, and of a tile's (the rest - kerbs, wires, people, boards, planes, whoever drives by - is left out)
const KEEP = /^(kerala|klTreesNear|villas|ferry|landing|jetty|speedboat|Sketchfab)/, BIG = /^(terrain|kl[^T]|roofsTile|klTreesFar|treesFar|palmsFar|worship$|bridges|compound|$)/, MORE = /^(roads|parks|shoulders|poles|fences)/, _v = new THREE.Vector3(), _t = new THREE.Vector3(), _u = new THREE.Vector3(), _m = new THREE.Matrix4(), _p = new THREE.Plane(), _c = new THREE.Vector4(), _q = new THREE.Vector4(), _n = new THREE.Vector3(0, 1, 0);

export class WaterMirror {
  constructor(rm, scene) { this.rm = rm; this.scene = scene; this.cam = new THREE.PerspectiveCamera(); this.level = null; this.t = 0; this.n = 0; this.M = new THREE.Matrix4(); this.stats = { draws: 0, tris: 0, made: 0 }; }
  setPreset(p) { const R = p?.mirror || null; this.every = R?.every || 1; const key = R ? String(R.w) : ''; if (key === this.key) return; this.key = key; this.dispose(); if (!R) return; this.target = new THREE.WebGLRenderTarget(R.w, Math.round(R.w * 0.6), { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); this.target.texture.name = 'waterMirror'; this.fresh = false; }
  // wide water near the eye, and how high it stands (boats: KeralaBoats, who know)
  _near(world, boats, cam) {
    const x = cam.position.x, z = cam.position.z; let y = null, n = 0; for (const r of [0, 25, 60, 120, 220]) for (let k = 0; k < (r ? 8 : 1); k++) { const a = k * Math.PI / 4 + r, u = x + Math.sin(a) * r, w = z + Math.cos(a) * r; if (!world.inWater(u, w)) continue; const h = boats?._surface(u, w); if (h === null || h === undefined) continue; if (y === null) y = h; if (Math.abs(h - y) < 0.4) n++; } return n >= 4 ? y : null;
  }
  /** each picture, after the main view: U: the water's uniforms */
  tick(world, boats, camera, U, dt) {
    if (!this.target || !U || this.off) { if (U) U.uMirK.value = 0; return; } if ((this.t -= dt) <= 0) { this.t = 0.7; const y = this._near(world, boats, camera); if (y !== this.level) { this.level = y; this.fresh = false; } }
    const h = this.level; if (h === null || camera.position.y < h + 0.15 || camera.position.y > h + 90) { U.uMirK.value = Math.max(0, U.uMirK.value - dt * 2); return; } if (this.fresh && ++this.n % this.every) { U.uMirK.value = Math.min(1, U.uMirK.value + dt * 1.5); return; }
    // the eye under the water, looking up as much as you look down
    const C = this.cam, R = this.rm.renderer, scene = this.scene; camera.updateMatrixWorld(); _v.setFromMatrixPosition(camera.matrixWorld); const ex = _v.x, ey = _v.y, ez = _v.z; camera.getWorldDirection(_t); _u.set(0, 1, 0).transformDirection(camera.matrixWorld); C.position.set(ex, 2 * h - ey, ez); C.up.set(_u.x, -_u.y, _u.z); C.lookAt(ex + _t.x, 2 * h - ey - _t.y, ez + _t.z); C.near = camera.near; C.far = Math.min(camera.far, this.every > 2 ? 1500 : 5000); C.fov = Math.min(100, camera.fov * 1.14); C.aspect = camera.aspect; C.updateProjectionMatrix(); C.updateMatrixWorld(); C.matrixWorldInverse.copy(C.matrixWorld).invert();
    this.M.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(C.projectionMatrix).multiply(C.matrixWorldInverse);
    // (nothing under the water in it: the near plane laid on the surface)
    _p.setFromNormalAndCoplanarPoint(_n, _v.set(ex, h + 0.02, ez)).applyMatrix4(C.matrixWorldInverse); _c.set(_p.normal.x, _p.normal.y, _p.normal.z, _p.constant); const P = C.projectionMatrix, e = P.elements; _q.set((Math.sign(_c.x) + e[8]) / e[0], (Math.sign(_c.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); _c.multiplyScalar(2 / _c.dot(_q)); e[2] = _c.x; e[6] = _c.y; e[10] = _c.z + 1; e[14] = _c.w; C.projectionMatrixInverse.copy(P).invert();
    const target = R.getRenderTarget(), sm = R.shadowMap, auto = sm.autoUpdate, need = sm.needsUpdate, mw = scene.matrixWorldAutoUpdate, bg = scene.background, shown = [], off = (o) => { if (o.visible) { o.visible = false; shown.push(o); } }; for (const o of scene.children) if (o.visible && !o.isLight && !KEEP.test(o.name)) { let lit = false; if (o.children.length) o.traverse((q) => { if (q.isLight) lit = true; }); if (!lit) off(o); else for (const q of this.rm.probe?._unlit(o) || []) off(q); }
    for (const t of world.tiles?.values() || []) for (const c of t.group?.children || []) if (c.visible && !BIG.test(c.name) && !(this.every < 3 && MORE.test(c.name))) off(c);
    sm.autoUpdate = false; sm.needsUpdate = false; scene.matrixWorldAutoUpdate = false; scene.background = null; const col = R.getClearColor(_k), al = R.getClearAlpha(); R.setClearColor(0x000000, 0); this.around?.(true); const I = R.info.render, d0 = I.calls, t0 = I.triangles; try { R.setRenderTarget(this.target); R.clear(); R.render(scene, C); } finally { R.setRenderTarget(target); R.setClearColor(col, al); scene.background = bg; sm.autoUpdate = auto; sm.needsUpdate = need; scene.matrixWorldAutoUpdate = mw; for (const o of shown) o.visible = true; this.around?.(false); }
    this.stats.draws = I.calls - d0; this.stats.tris = I.triangles - t0; this.stats.made++; this.fresh = true; U.uMir.value = this.target.texture; U.uMirY.value = h; U.uMirM.value.copy(this.M); this.from = [ex, ez]; U.uMirK.value = Math.min(1, U.uMirK.value + dt * 1.5 + 0.02);
  }
  dispose() { this.target?.dispose(); this.target = null; this.fresh = false; this.level = null; }
}
const _k = new THREE.Color();
