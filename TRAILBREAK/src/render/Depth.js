// How far off a pixel of the depth buffer is. The world is seen from a hand's breadth to nine kilometres at once, more
// than a depth buffer spread the usual way can tell apart. Two ways round that:
//
//   reversed   near is 1 and far is 0, kept as floating-point numbers, which are finest near 0: right where the far
//              distance crowds together. The graphics card works it out for itself, as it does any depth, so a leaf
//              behind another is thrown away before its colour is worked out: in a wood, most of them
//   logarithmic  every pixel's shader works out and writes its own depth. As exact, but the card can't know it before
//              the shader has run, so every hidden leaf is shaded in full
//
// Reversed where the browser can turn the buffer round (EXT_clip_control: Chrome, Edge and the Windows app), else
// logarithmic. The shaders that read the depth back (Post.js, Reflect.js) ask here what it means.
import * as THREE from 'three';

// (three.js r186 moves a point a little toward the light before it looks in a shadow map, so nothing shades itself; for
// its soft shadows it does so as if near were always 0. Turned round it moved them away: a ground patch's hidden skirt
// drew a bar of shadow beside it, a bonnet went dark. Its other kinds of shadow have it right: as they do it)
const BIAS = 'shadowCoord.xyz /= shadowCoord.w;\n\t\t\tshadowCoord.z += shadowBias;';
if (THREE.ShaderChunk.shadowmap_pars_fragment.includes(BIAS)) {
  THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(BIAS, `shadowCoord.xyz /= shadowCoord.w;
#ifdef USE_REVERSED_DEPTH_BUFFER
  shadowCoord.z -= shadowBias;
#else
  shadowCoord.z += shadowBias;
#endif`);
}

/** The renderer, with whichever of the two the browser can do. */
export function deepRenderer(opts) {
  const r = new THREE.WebGLRenderer({ ...opts, reversedDepthBuffer: true });
  if (r.capabilities.reversedDepthBuffer) return r;
  r.dispose(); r.forceContextLoss();
  return new THREE.WebGLRenderer({ ...opts, logarithmicDepthBuffer: true });
}

/** What the depth buffer's numbers mean for a camera, for depthAt (GLSL): into v (a Vector3). */
export function depthTerms(gl, camera, v) {
  const n = camera.near, f = camera.far;
  return gl.capabilities.reversedDepthBuffer ? v.set(n * f, f - n, n) : v.set(Math.log2(f + 1), 0, 0);
}

/** depthAt(d, uDepth): metres in front of the camera, of a depth buffer's number d. */
export const DEPTH_GLSL = 'float depthAt(float d, vec3 u) { return u.y > 0.0 ? u.x / (d * u.y + u.z) : exp2(d * u.x) - 1.0; }';
