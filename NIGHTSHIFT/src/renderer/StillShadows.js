// The sun's shadows without drawing the whole street for them in every picture (WebGL). What stands still - ground, houses, walls, trees, poles - goes into a map of its own, drawn again only when one has come seven metres,
// the sun has moved on, or something new has been built; each picture starts from a copy of that and adds what moves: cars and people. On Low what moves isn't added at all (preset.shadows 'still': see Environment).
import * as THREE from 'three';

// (what in the scene stands still for good: the map's tiles, the houses, the small things by them, trees, railways, airfields)
export const STILL = /^(kerala|teaShops|busStops|busPosts|tile|villas|near_|kl|places|rail|station|air|world|terrain|metro|worship|ground)/i;
export const still = (o) => { const u = o.userData; if (u._still === undefined || u._stillName !== o.name) { u._stillName = o.name; u._still = !!u.still || STILL.test(o.name); } return u._still; };

export class StillShadows {
  constructor(renderer, sun) {
    this.sun = sun; this.map = null; this.due = true; this.on = false; this.drawn = 0; const sm = this.sm = renderer.shadowMap, base = sm.render, S = this, gl = renderer.getContext(); let blit = null;
    const part = (children) => ({ visible: true, layers: { test: () => false }, children, traverse() {} }), A = part([]), B = part([]);
    // (three clears the map just before it draws into it: there the copy goes in instead)
    const clear = renderer.clear; renderer.clear = function (...a) { if (!blit) return clear.apply(this, a); const T = blit; blit = null; const P = renderer.properties, from = P.get(T).__webglFramebuffer; clear.apply(this, a); renderer.state.bindFramebuffer(gl.READ_FRAMEBUFFER, from); gl.blitFramebuffer(0, 0, T.width, T.height, 0, 0, T.width, T.height, gl.DEPTH_BUFFER_BIT, gl.NEAREST); renderer.state.bindFramebuffer(gl.READ_FRAMEBUFFER, null); };
    sm.render = function (lights, scene, camera) {
      const sh = S.sun?.shadow; if (!S.on || !scene.isScene || lights.length !== 1 || lights[0] !== S.sun || (sm.autoUpdate === false && sm.needsUpdate === false)) return base.call(sm, lights, scene, camera);
      A.children.length = B.children.length = 0; for (const o of scene.children) if (o.visible && !o.isLight) (still(o) ? A : B).children.push(o);
      const live = sh.map, size = sh.mapSize.x; if (S.map && S.map.width !== size) { S.map.dispose(); S.map = null; }
      if (S.due || !S.map) { S.due = false; S.drawn++; sh.map = S.map; try { base.call(sm, lights, A, camera); } finally { S.map = sh.map; sh.map = live; } }
      blit = S.map; try { base.call(sm, lights, B, camera); } finally { blit = null; }
    };
  }
  dispose() { this.map?.dispose(); this.map = null; this.due = true; }
}
