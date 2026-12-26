// Pictures on and off the graphics card: put up a few at a time before they are first drawn, and taken off one view's card when it is done
// with them (the garage's and the dealer's 3D views each have a card's worth of the same cars as the game).
import { DataTexture } from 'three';

/** Every texture a thing is drawn with (its materials' own, and what their shaders take besides, once they are compiled), but for what is drawn on the card itself. */
export function texturesOf(gl, group) {
  const P = gl.properties, all = new Set();
  const take = (v) => { if (v?.isTexture) { if (!v.isRenderTargetTexture && !v.isDepthTexture) all.add(v); } else if (Array.isArray(v)) for (const x of v) if (x?.isTexture) all.add(x); };
  group.traverse((o) => {
    for (const m of [].concat(o.material || [])) { const u = P.get(m).uniforms; if (u) for (const k in u) take(u[k]?.value); else for (const k in m) take(m[k]); }
  });
  return all;
}

/**
 * A map's textures onto the graphics card before it is shown, a few ms of them at a time between frames, and a ground's
 * texture arrays some 8 MB of layers at a time (tick: a promise of the next turn). Uploaded by the first frame that drew the map, a
 * set of ground textures it was the first to use (ten layers, some 45 MB with their normals) held that frame up. The
 * textures are those its materials' shaders take (after compileAsync: their uniforms, onBeforeCompile's too).
 * group: a thing in the scene, or a Set of textures.
 */
export async function warmTextures(gl, group, tick) {
  const P = gl.properties, all = group instanceof Set ? group : texturesOf(gl, group);
  let t0 = performance.now();
  const breathe = async () => { if (performance.now() - t0 > 4) { await tick(); t0 = performance.now(); } };
  for (const t of all) {
    // (on the card already, or not ready to go: a picture still loading)
    if (t.isRenderTargetTexture || !t.image || t.version === 0 || t.image.complete === false || P.get(t).__version === t.version) continue;
    if (t.isDataArrayTexture && t.image.data && t.image.depth > 1) {
      // some 8 MB of its layers an upload (the first makes room for them all; each has the card make the mipmaps of the
      // whole array again: a layer at a time, that was ten times over); what it does once on the card, once they all are
      const done = t.onUpdate, per = Math.max(1, Math.floor(8e6 / (t.image.data.byteLength / t.image.depth)));
      t.onUpdate = null;
      for (let i = 0; i < t.image.depth; i += per) {
        for (let k = i; k < Math.min(t.image.depth, i + per); k++) t.addLayerUpdate(k);
        if (i) t.needsUpdate = true;
        gl.initTexture(t);
        await tick(); t0 = performance.now();
      }
      t.onUpdate = done;
      done?.(t);
    } else {
      gl.initTexture(t);
      await breathe();
    }
  }
}

/**
 * Textures off one view's graphics card, every other view keeping its own (texture.dispose() is all of theirs): the pages' 3D views each
 * have a card's worth of the same car's pictures. They go up again by themselves when next drawn. Returns how many went.
 */
export function freeTextures(gl, textures) {
  let off = gl.userTextureOff;
  if (!off) {
    // (what three.js does with a texture of this view's when it is disposed of: the listener it puts on each it uploads)
    const probe = new DataTexture(new Uint8Array(4), 1, 1); probe.needsUpdate = true;
    gl.initTexture(probe); off = gl.userTextureOff = probe._listeners?.dispose?.[0] || null; probe.dispose();
    if (!off) return 0;
  }
  let n = 0;
  for (const t of textures) if (t.hasEventListener('dispose', off)) { off({ target: t }); n++; }
  return n;
}
