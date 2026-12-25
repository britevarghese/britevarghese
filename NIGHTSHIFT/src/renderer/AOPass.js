// Screen-space ambient occlusion for the WebGL2 post chain: the soft darkening where a wall meets the ground, under
// eaves and cars, between leaves - the cue that sets things down in the world instead of on top of it.
//
// Depth only (no second render of the scene for normals): the view-space position of each pixel comes back from the
// depth buffer, its normal from the positions next to it, and the occlusion is McGuire's "scalable ambient
// obscurance" estimate over a spiral of taps within a radius given in metres. Worked out at a fraction of the
// resolution, smoothed by a depth-aware blur (two passes) so edges stay crisp, then multiplied into the picture.
// It fades out with distance (the haze takes over there) and never touches the sky.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

// (texelAt: the depth texel a uv falls in, by its centre. A half-resolution pixel's centre lies on the line between
// four depth texels: read as it stands, which of the four it gets flips from row to row with the rounding, and the
// position worked out for it is half a texel off the depth it was given - flat ground near the camera came out in
// terraces, and the occlusion drew them as bands across the road)
const COMMON = `
  uniform sampler2D tDepth; uniform mat4 uProjInv; uniform vec2 uTexel, uFull;
  varying vec2 vUv;
  vec2 texelAt(vec2 uv) { return (floor(uv * uFull + 0.25) + 0.5) / uFull; }
  float rawDepth(vec2 uv) { return texture2D(tDepth, uv).x; }
  vec3 viewPos(vec2 uv, float d) { vec4 v = uProjInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return v.xyz / v.w; }
  vec3 viewPosAt(vec2 uv) { vec2 c = texelAt(uv); return viewPos(c, rawDepth(c)); }
`;

const AO_FRAG = `
  #define TAPS %TAPS%
  ${COMMON}
  uniform float uRadius, uProjScale, uIntensity, uFadeStart, uFadeEnd;
  void main() {
    vec2 c = texelAt(vUv);
    float d = rawDepth(c);
    if (d >= 0.99999) { gl_FragColor = vec4(1.0); return; }            // the sky
    vec3 p = viewPos(c, d);
    float dist = -p.z;
    // (not on what's right at the lens - a cockpit round the driver's eye is all within the radius, and went dark)
    float fade = (1.0 - smoothstep(uFadeStart, uFadeEnd, dist)) * smoothstep(0.5, 2.2, dist);
    if (fade <= 0.0) { gl_FragColor = vec4(1.0); return; }
    // the normal from the neighbours on the nearer side each way (so an edge doesn't bend it)
    vec3 pr = viewPosAt(vUv + vec2(uTexel.x, 0.0)), pl = viewPosAt(vUv - vec2(uTexel.x, 0.0));
    vec3 pu = viewPosAt(vUv + vec2(0.0, uTexel.y)), pd = viewPosAt(vUv - vec2(0.0, uTexel.y));
    vec3 dx = abs(pr.z - p.z) < abs(p.z - pl.z) ? pr - p : p - pl;
    vec3 dy = abs(pu.z - p.z) < abs(p.z - pd.z) ? pu - p : p - pd;
    // (a wire, a twig, a blade a pixel wide: nothing beside it is the same surface, so there's no normal to be had)
    float thin = 0.06 * dist + 0.15;
    if (abs(dx.z) > thin || abs(dy.z) > thin) { gl_FragColor = vec4(1.0); return; }
    vec3 n = normalize(cross(dx, dy));
    // the disc's radius on screen, in pixels of this target; too small to matter: skip
    float rPx = uRadius * uProjScale / dist;
    if (rPx < 1.5) { gl_FragColor = vec4(1.0); return; }
    rPx = min(rPx, 0.18 / uTexel.y);
    float rot = 6.2831853 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float R2 = uRadius * uRadius, bias = 0.015 + 0.0025 * dist, sum = 0.0;
    for (int i = 0; i < TAPS; i++) {
      float a = (float(i) + 0.5) / float(TAPS), ang = a * 6.2831853 * 3.0 + rot;   // (three turns of the spiral)
      vec2 suv = vUv + vec2(cos(ang), sin(ang)) * a * rPx * uTexel;
      vec3 v = viewPosAt(suv) - p;
      float vv = dot(v, v), vn = dot(v, n);
      float f = max(R2 - vv, 0.0);
      sum += f * f * f * max((vn - bias) / (vv + 0.01), 0.0);
    }
    // (never quite black: a crease - a kerb against the road - still sees half the sky)
    float ao = max(0.22, 1.0 - sum * uIntensity * 5.0 / (R2 * R2 * R2 * float(TAPS)));
    gl_FragColor = vec4(mix(1.0, ao, fade), 0.0, 0.0, 1.0);
  }`;

// depth-aware blur along one axis: a tap counts less the further its depth is from the centre's
const BLUR_FRAG = `
  ${COMMON}
  uniform sampler2D tAO; uniform vec2 uDir;
  void main() {
    vec2 c = texelAt(vUv);
    float d = rawDepth(c);
    if (d >= 0.99999) { gl_FragColor = vec4(1.0); return; }
    float z = -viewPos(c, d).z, sum = 0.0, wsum = 0.0;
    for (int i = -4; i <= 4; i++) {
      vec2 uv = vUv + uDir * float(i);
      float zi = -viewPosAt(uv).z;
      float w = exp(-float(i * i) / 10.0) * max(0.0, 1.0 - abs(zi - z) / (0.04 * z + 0.12));
      sum += texture2D(tAO, uv).r * w; wsum += w;
    }
    gl_FragColor = vec4(wsum > 0.0 ? sum / wsum : texture2D(tAO, vUv).r, 0.0, 0.0, 1.0);
  }`;

const COMPOSE_FRAG = `
  uniform sampler2D tDiffuse, tAO; uniform float uStrength; uniform vec3 uTint;
  varying vec2 vUv;
  void main() {
    vec4 c = texture2D(tDiffuse, vUv);
    float ao = texture2D(tAO, vUv).r;
    // (occluded light isn't black: what's left is the sky's and the ground's bounce, so the dark takes a tint)
    c.rgb *= mix(vec3(1.0), mix(uTint, vec3(1.0), ao), uStrength);
    gl_FragColor = c;
  }`;

export class AOPass extends Pass {
  constructor(camera, { taps = 12, scale = 0.5, radius = 1.9, intensity = 2.4, strength = 0.85 } = {}) {
    super();
    this.camera = camera;
    this.scale = scale;
    this.strength = strength;
    const rt = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.UnsignedByteType, format: THREE.RedFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.rtA = rt(); this.rtB = rt();
    const proj = { tDepth: { value: null }, uProjInv: { value: new THREE.Matrix4() }, uTexel: { value: new THREE.Vector2() }, uFull: { value: new THREE.Vector2(1, 1) } };
    const mk = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
    this.aoMat = mk(AO_FRAG.replace('%TAPS%', String(taps)), { ...proj, uRadius: { value: radius }, uProjScale: { value: 500 }, uIntensity: { value: intensity }, uFadeStart: { value: 70 }, uFadeEnd: { value: 190 } });
    this.blurMat = mk(BLUR_FRAG, { tDepth: proj.tDepth, uProjInv: proj.uProjInv, uTexel: proj.uTexel, uFull: proj.uFull, tAO: { value: null }, uDir: { value: new THREE.Vector2() } });
    this.composeMat = mk(COMPOSE_FRAG, { tDiffuse: { value: null }, tAO: { value: null }, uStrength: { value: strength }, uTint: { value: new THREE.Vector3(0.03, 0.04, 0.07) } });
    this.quad = new FullScreenQuad(this.aoMat);
    this.needsSwap = true;
  }

  setSize(w, h) {
    const aw = Math.max(2, Math.round(w * this.scale)), ah = Math.max(2, Math.round(h * this.scale));
    this.rtA.setSize(aw, ah); this.rtB.setSize(aw, ah);
    this.aoMat.uniforms.uTexel.value.set(1 / aw, 1 / ah);
    this.ah = ah;
  }

  render(renderer, writeBuffer, readBuffer) {
    const depth = readBuffer.depthTexture, cam = this.camera, U = this.aoMat.uniforms;
    if (!depth) { this._copy(renderer, writeBuffer, readBuffer, 0); return; }
    U.tDepth.value = depth;
    U.uFull.value.set(depth.image.width, depth.image.height);
    U.uProjInv.value.copy(cam.projectionMatrixInverse);
    // pixels of the AO target a metre covers at a metre's distance
    U.uProjScale.value = (this.ah || 2) / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2));
    const auto = renderer.autoClear; renderer.autoClear = false;
    this.quad.material = this.aoMat;
    renderer.setRenderTarget(this.rtA); this.quad.render(renderer);
    const B = this.blurMat.uniforms, t = U.uTexel.value;
    this.quad.material = this.blurMat;
    B.tAO.value = this.rtA.texture; B.uDir.value.set(t.x, 0);
    renderer.setRenderTarget(this.rtB); this.quad.render(renderer);
    B.tAO.value = this.rtB.texture; B.uDir.value.set(0, t.y);
    renderer.setRenderTarget(this.rtA); this.quad.render(renderer);
    renderer.autoClear = auto;
    this._copy(renderer, writeBuffer, readBuffer, this.strength);
  }

  // in a room: what a corner loses is made up by the walls, warm, not by the sky; and it's a room's corners that go dark,
  // not half its walls (out of doors' settings laid blue smudges a metre wide round everything)
  indoor(on) {
    if (on === !!this._in) return; this._in = on; const A = this.aoMat.uniforms, C = this.composeMat.uniforms;
    if (on) { this._out = [A.uRadius.value, C.uTint.value.clone(), this.strength]; A.uRadius.value = 0.55; C.uTint.value.set(0.3, 0.26, 0.22); this.strength = 0.8; }
    else { A.uRadius.value = this._out[0]; C.uTint.value.copy(this._out[1]); this.strength = this._out[2]; }
  }
  _copy(renderer, writeBuffer, readBuffer, strength) {
    const C = this.composeMat.uniforms;
    C.tDiffuse.value = readBuffer.texture; C.tAO.value = this.rtA.texture; C.uStrength.value = strength;
    this.quad.material = this.composeMat;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }

  dispose() { this.rtA.dispose(); this.rtB.dispose(); this.aoMat.dispose(); this.blurMat.dispose(); this.composeMat.dispose(); this.quad.dispose(); }
}
