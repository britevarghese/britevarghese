// Shadows of what stands still, kept (render/Renderer.js). A shadow map was drawn whole every frame: some hundred and twenty draws and up to six hundred thousand triangles, more than the picture itself on
// 'low', nearly all of it trees and ground that stand where they stood. Now what stands still (the maps and the far land: their groups say so, userData.still) is drawn into a map of its own, once, and again
// only as the sun or the camera has gone on; and each frame begins with a copy of that, the cars, people and animals drawn over it.
//
// The light's own frame has to stand still for that: it moves by whole steps of STEP metres now (by a texel before), and its matrices are worked out only as the still part is drawn anew.
import * as THREE from 'three';
import { LAND } from './Unseen.js';

/** How far the light's frame goes at a time (m), as a part of its width; how long the still part is kept at most (s: the leaves have moved, a tree lies where it stood); how far the sun may turn (its cosine). */
export const STEP = 1 / 16, KEPT = 0.8, TURNED = 0.9999985;

export class StillShade {
  constructor(renderer, scene) {
    this.gl = renderer; this.scene = scene; this.of = new Map(); this.on = true; this.drawn = 0; this.kept = 0; const M = renderer.shadowMap, was = M.render.bind(M), self = this;
    M.render = function render(lights, scene, camera) {
      const land = LAND.now, plain = !self.on || scene !== self.scene || M.enabled === false || (M.autoUpdate === false && M.needsUpdate === false); LAND.now = null; LAND.casting = true;
      try { return plain ? was(lights, scene, camera) : self.render(was, lights, camera); } finally { LAND.now = land; LAND.casting = false; }
    };
  }

  /** This light's still part is kept from now on, or (keep: false) all of its map drawn each frame. */
  keep(light, keep = true) {
    const S = light.shadow, had = this.of.get(light); if (!keep) { if (had) { S.updateMatrices = had.own; had.rt?.dispose(); this.of.delete(light); } return; } if (had) return;
    const K = { light, rt: null, due: 1, age: Infinity, size: 0, dir: new THREE.Vector3(), own: S.updateMatrices, fresh: false }; S.updateMatrices = (l, c) => { if (K.fresh) K.own.call(S, l, c); }; this.of.set(light, K);
  }
  has(light) { return this.of.has(light); }

  /** Where the light's frame is centred for a car at p: the nearest whole step, wide m across. */
  static at(p, wide) { const s = wide * STEP; return [Math.round(p.x / s) * s, Math.round(p.y / s) * s, Math.round(p.z / s) * s]; }

  /** What stands still has changed (a map come in, a tree going over): drawn anew in the next frame. frames: how many on (who casts is picked a frame before: render/Vegetation.js choose). */
  stale(frames = 1) { for (const K of this.of.values()) if (!K.due || K.due > frames) K.due = frames; }
  /** The light has been put somewhere else: drawn anew once those that cast there are picked. */
  moved(light) { const K = this.of.get(light); if (K && !K.due) K.due = 2; }
  /** dt s have gone by; dir: the way to the sun. */
  tick(dt, dir) { for (const K of this.of.values()) { K.age += dt; if (!K.due && (K.age > KEPT || K.dir.dot(dir) < TURNED)) K.due = 1; K.way = dir; } }

  render(was, lights, camera) {
    const kept = lights.filter((l) => this.of.has(l) && (l.shadow.autoUpdate || l.shadow.needsUpdate)), rest = lights.filter((l) => !kept.includes(l)); if (rest.length) was(rest, this.scene, camera); if (!kept.length) return;
    const M = this.gl.shadowMap, kids = this.scene.children, still = kids.filter((o) => o.visible && o.userData.still), show = (L, on) => { for (const o of L) o.visible = on; }, auto = M.autoUpdate;
    // (what moves: all that isn't in a map's group, and what in it says so, userData.live: with that, the rest of its group is hidden one by one)
    const live = kids.filter((o) => o.visible && !o.userData.still && !o.isLight), rest2 = []; for (let i = still.length - 1; i >= 0; i--) { const g = still[i], L = g.children.filter((c) => c.visible && c.userData.live); if (!L.length) continue; live.push(...L); still.splice(i, 1); for (const c of g.children) if (c.visible && !c.userData.live) rest2.push(c); } still.push(...rest2);
    for (const l of kept) {
      const K = this.of.get(l), S = l.shadow; if (K.size !== S.mapSize.x || !S.map) K.due = 1;
      if (K.due && --K.due === 0) {
        K.fresh = true; show(live, false); M.autoUpdate = false; M.needsUpdate = true; try { was([l], this.scene, camera); } finally { show(live, true); K.fresh = false; M.autoUpdate = auto; }
        this.copy(K, S, true); K.age = 0; if (K.way) K.dir.copy(K.way); this.drawn++;
      } else if (!K.rt) continue;
      // (the moving ones over a copy of it: three.js clears the map first; here it is filled)
      const clear = this.gl.clear; this.gl.clear = () => this.copy(K, S, false); show(still, false); M.autoUpdate = false; M.needsUpdate = true; try { was([l], this.scene, camera); } finally { show(still, true); this.gl.clear = clear; M.autoUpdate = auto; } this.kept++;
    }
    M.needsUpdate = false;
  }

  /** The light's map into the one kept (keep), or the one kept into the light's. */
  copy(K, S, keep) {
    const R = this.gl, gl = R.getContext(), P = R.properties, n = S.map.width; if (!K.rt || K.size !== n) { K.rt?.dispose(); K.rt = new THREE.WebGLRenderTarget(n, n); K.rt.depthTexture = new THREE.DepthTexture(n, n, S.map.depthTexture.type); K.rt.depthTexture.format = S.map.depthTexture.format; K.size = n; R.initRenderTarget(K.rt); }
    // (bound by hand and put back as they were: three.js keeps its own account of what is bound, and would skip a binding it takes for made)
    const a = P.get(S.map).__webglFramebuffer, b = P.get(K.rt).__webglFramebuffer, from = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING), to = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, keep ? a : b); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, keep ? b : a); gl.blitFramebuffer(0, 0, n, n, 0, 0, n, n, gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to);
  }

  dispose() { for (const l of [...this.of.keys()]) this.keep(l, false); }
}
