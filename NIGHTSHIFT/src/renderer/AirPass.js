// What a camera sees of the air and of wet ground (WebGL2 post chain, Medium and up), worked out from the picture's own depth:
// - the sun's light on the haze, step by step along each line of sight, dark where the shadow map says a tree or a wall stands before the sun: beams through the palms, shafts between houses;
// - the headlamps' beams in it: faint in clear night air, plain in mist, in dust, in rain;
// - reflections: on wet tar and standing water, and on rivers and the sea, the line of sight is mirrored and followed through the picture till it meets something. Which pixels, and how strongly, the
//   materials say in the alpha they write (see mirrorA): 1 nothing; 0.9 down to 0.4 a wet road, the lower the more; 0.92 to 0.985 water. What the materials already show there is the bare sky.
// Worked out at a part of the resolution, smoothed, and laid over the picture in one go.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

// which pixels mirror is only asked for where there's a chain to read it (road and water: Materials, KeralaWorld)
export const MIRROR = { value: 0 };
export const mirrorA = (m) => `gl_FragColor.a = mix(gl_FragColor.a, 0.9 - 0.5 * clamp(${m}, 0.0, 1.0), step(0.02, ${m}) * uMirror);`;
const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const COMMON = `
  uniform sampler2D tDepth; uniform mat4 uProjInv, uProj; uniform mat3 uToWorld, uToView; uniform vec2 uTexel, uFull; uniform vec3 uCam; varying vec2 vUv;
  vec2 texelAt(vec2 uv) { return (floor(uv * uFull + 0.25) + 0.5) / uFull; }
  vec3 viewPos(vec2 uv, float d) { vec4 v = uProjInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return v.xyz / v.w; }
  float viewZ(vec2 uv) { vec2 c = texelAt(uv); return viewPos(c, texture2D(tDepth, c).x).z; }
  float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
  float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float vn(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }`;

const BEAMS = `precision highp sampler2DShadow;
  #define STEPS %STEPS%
  #define LAMPS 6
  ${COMMON}
  uniform sampler2DShadow tSun; uniform mat4 uSunM; uniform vec3 uSunDir, uSunCol; uniform vec4 uMist; uniform float uAir, uReach, uBeam, uPhase; uniform vec4 uLampP[LAMPS]; uniform vec4 uLampD[LAMPS]; uniform vec3 uLampC;
  void main() {
    vec2 c = texelAt(vUv); float d = texture2D(tDepth, c).x; vec3 v = viewPos(c, d), dir = uToWorld * normalize(v); float far = length(v), j = fract(ign(gl_FragCoord.xy) + uPhase); vec3 L = vec3(0.0);
    if (uSunCol.r + uSunCol.g > 0.0) {
      float T = min(far, uReach), cs = dot(dir, uSunDir), ph = 0.0195 * (1.0 + cs * cs) / pow(max(1.5776 - 1.52 * cs, 0.05), 1.5), sum = 0.0, od = 0.0; ph = min(ph, 0.9) + 0.012;
      for (int i = 0; i < STEPS; i++) {   // (closer together near by, where a beam is a few pixels wide)
        float a = (float(i) + j) / float(STEPS), b0 = float(i) / float(STEPS), b1 = float(i + 1) / float(STEPS), t = T * a * a, ds = T * (b1 * b1 - b0 * b0); vec3 p = dir * t; float y = p.y + uCam.y, s = uAir * exp(-max(0.0, y - uMist.x) / 60.0) + uMist.z * exp(-clamp((y - uMist.x) / uMist.y, -1.5, 20.0));
        vec3 q = (uSunM * vec4(p, 1.0)).xyz; float lit = 1.0; if (q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0 && q.z < 1.0) lit = texture(tSun, vec3(q.xy, q.z - 0.0006));
        od += s * ds; sum += lit * s * ds * exp(-od);
      }
      L += uSunCol * ph * sum;
    }
    if (uBeam > 0.0) for (int i = 0; i < LAMPS; i++) {
      vec4 lp = uLampP[i]; if (lp.w <= 0.0) continue; float b = dot(lp.xyz, dir), D = sqrt(max(dot(lp.xyz, lp.xyz) - b * b, 0.0025)), t1 = min(far, b + 46.0), a0 = atan(-b / D), a1 = atan((t1 - b) / D); if (a1 <= a0) continue;
      float s = 0.0; for (int k = 0; k < 6; k++) { float th = mix(a0, a1, (float(k) + j) / 6.0), t = b + D * tan(th); vec3 q = dir * t - lp.xyz; float r = length(q), cs = dot(q, uLampD[i].xyz) / max(r, 0.01), up = q.y / max(r, 0.01);
        s += smoothstep(0.86, 0.985, cs) * (1.0 - smoothstep(0.0, 0.11, up)) * exp(-r * 0.045); }   // (dipped: cut off along the top)
      L += uLampC * (2.0 * uBeam * lp.w * s / 6.0 * (a1 - a0) / D);
    }
    gl_FragColor = vec4(min(L, vec3(4.0)), 1.0);
  }`;

const TRACE = `
  ${COMMON}
  uniform sampler2D tDiffuse; uniform vec3 uHorS, uHorA, uTop; uniform vec2 uSunXZ; uniform float uTime, uRain; uniform vec2 uOrg;
  vec3 skyAt(vec3 r, float up) { float y = abs(r.y) + up; return mix(mix(uHorA, uHorS, smoothstep(-0.6, 0.55, dot(normalize(r.xz + 1e-4), uSunXZ))), uTop, pow(smoothstep(0.0, 0.5, y), 0.8)); }
  void main() {
    vec2 c = texelAt(vUv); float a = texture2D(tDiffuse, c).a, d = texture2D(tDepth, c).x; if (a > 0.99 || d >= 0.99999) { gl_FragColor = vec4(0.0); return; }
    bool sea = a > 0.915; float m = sea ? 1.0 : clamp((0.9 - a) * 2.0, 0.0, 1.0); if (m < 0.02) { gl_FragColor = vec4(0.0); return; }
    vec3 P = viewPos(c, d), V = normalize(P), W = uToWorld * P; float dist = length(P); vec2 g = W.xz + uOrg; vec3 n = vec3(0.0, 1.0, 0.0);
    // how it's ruffled: water by the wind, a wet road by the grain of the stone, both by the drops
    float e = max(0.02, dist * 0.004), k = sea ? 0.055 : mix(0.05, 0.004, m); vec2 q = g * (sea ? 1.7 : 23.0) + uTime * (sea ? 0.35 : 0.0);
    n.xz += (vec2(vn(q + vec2(e, 0.0)) - vn(q - vec2(e, 0.0)), vn(q + vec2(0.0, e)) - vn(q - vec2(0.0, e))) / (2.0 * e)) * k * (sea ? 0.6 : 0.25) / (1.0 + dist * 0.03); n.xz += (vec2(h2(gl_FragCoord.xy + 3.1), h2(gl_FragCoord.xy + 9.7)) - 0.5) * (sea ? 0.012 : mix(0.05, 0.004, m));
    vec3 N = uToView * normalize(n), R = reflect(V, N); vec3 Rw = uToWorld * R; float nv = clamp(-dot(V, N), 0.0, 1.0), F = sea ? 0.02 + 0.85 * pow(1.0 - max(nv, 0.09), 5.0) : 0.02 + 0.98 * pow(1.0 - nv, 5.0);   // (water: as much as its own material mirrors of the sky, KeralaWorld waterMaterial; more was taken off than was there, and a shore before a bright sky mirrored black)
    float t = 0.0, st = 0.12 + dist * 0.012, hit = 0.0; vec2 uv = vUv; vec3 q0 = P + N * (0.02 + dist * 0.002);
    for (int i = 0; i < 30; i++) {
      t += st; vec3 p = q0 + R * t; if (p.z > -0.2) break; vec4 cl = uProj * vec4(p, 1.0); uv = cl.xy / cl.w * 0.5 + 0.5; if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
      float z = viewZ(uv), dz = z - p.z; if (dz > 0.0 && dz < max(0.7, st * 2.2)) {   // (behind what's drawn there, and not far behind)
        float lo = t - st, hi = t; for (int b = 0; b < 5; b++) { float mt = (lo + hi) * 0.5; vec3 pm = q0 + R * mt; vec4 cm = uProj * vec4(pm, 1.0); vec2 um = cm.xy / cm.w * 0.5 + 0.5; if (viewZ(um) - pm.z > 0.0) { hi = mt; uv = um; } else lo = mt; } hit = 1.0; break; }
      st *= 1.17;
    }
    if (hit > 0.0) { vec2 ed = smoothstep(vec2(0.0), vec2(0.07), uv) * smoothstep(vec2(0.0), vec2(0.07), 1.0 - uv); hit = ed.x * ed.y; }
    vec3 col = hit > 0.0 ? min(texture2D(tDiffuse, uv).rgb, vec3(9.0)) - skyAt(Rw, sea ? 0.06 : 0.0) : vec3(0.0);
    gl_FragColor = vec4(col * F * m * hit, hit);
  }`;

// smoothed along one way, only between pixels of about the same depth
const SMOOTH = `
  ${COMMON}
  uniform sampler2D tIn; uniform vec2 uDir; uniform float uKeep;
  void main() { float z = -viewZ(vUv), w = 0.0; vec4 s = vec4(0.0); for (int i = -4; i <= 4; i++) { vec2 uv = vUv + uDir * float(i); float zi = -viewZ(uv), k = exp(-float(i * i) / 9.0) * max(0.0, 1.0 - abs(zi - z) / (uKeep * z + 0.3)); s += texture2D(tIn, uv) * k; w += k; } gl_FragColor = w > 0.0 ? s / w : texture2D(tIn, vUv); }`;

const LAY = `
  uniform sampler2D tDiffuse, tBeams, tMirror; uniform float uB, uM; varying vec2 vUv;
  void main() { vec4 c = texture2D(tDiffuse, vUv); if (uM > 0.0 && c.a < 0.99) c.rgb = max(c.rgb + texture2D(tMirror, vUv).rgb * uM, c.rgb * 0.3); if (uB > 0.0) c.rgb += texture2D(tBeams, vUv).rgb; gl_FragColor = c; }`;

const mk = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
export class AirPass extends Pass {
  constructor(camera, { steps = 16, scale = 0.4, mirror = 0.5 } = {}) {
    super(); this.camera = camera; this.scale = scale; this.mscale = mirror; this.view = null; this.needsSwap = true; this.t = 0;
    const rt = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); this.b0 = rt(); this.b1 = rt(); this.m0 = rt(); this.m1 = rt();
    const C = this.C = { tDepth: { value: null }, uProjInv: { value: new THREE.Matrix4() }, uProj: { value: new THREE.Matrix4() }, uToWorld: { value: new THREE.Matrix3() }, uToView: { value: new THREE.Matrix3() }, uFull: { value: new THREE.Vector2(1, 1) }, uCam: { value: new THREE.Vector3() } }, L = 6;
    this.beams = mk(BEAMS.replace('%STEPS%', String(steps)), { ...C, uTexel: { value: new THREE.Vector2() }, tSun: { value: null }, uSunM: { value: new THREE.Matrix4() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Vector3() }, uMist: { value: new THREE.Vector4(0, 12, 0, 0) }, uAir: { value: 0 }, uReach: { value: 95 }, uBeam: { value: 0 }, uPhase: { value: 0 }, uLampP: { value: Array.from({ length: L }, () => new THREE.Vector4()) }, uLampD: { value: Array.from({ length: L }, () => new THREE.Vector4()) }, uLampC: { value: new THREE.Vector3(1, 0.93, 0.8) } });
    this.trace = mk(TRACE, { ...C, uTexel: { value: new THREE.Vector2() }, tDiffuse: { value: null }, uHorS: { value: new THREE.Color() }, uHorA: { value: new THREE.Color() }, uTop: { value: new THREE.Color() }, uSunXZ: { value: new THREE.Vector2(1, 0) }, uTime: { value: 0 }, uRain: { value: 0 }, uOrg: { value: new THREE.Vector2() } });
    this.smooth = mk(SMOOTH, { ...C, uTexel: { value: new THREE.Vector2() }, tIn: { value: null }, uDir: { value: new THREE.Vector2() }, uKeep: { value: 0.08 } }); this.lay = mk(LAY, { tDiffuse: { value: null }, tBeams: { value: null }, tMirror: { value: null }, uB: { value: 0 }, uM: { value: 0 } });
    this.quad = new FullScreenQuad(this.lay);
  }
  setSize(w, h) { const s = (k, ...R) => { const a = Math.max(2, Math.round(w * k)), b = Math.max(2, Math.round(h * k)); for (const r of R) r.setSize(a, b); return [1 / a, 1 / b]; }; this.tb = s(this.scale, this.b0, this.b1); this.tm = s(this.mscale, this.m0, this.m1); this.beams.uniforms.uTexel.value.set(...this.tb); }
  _to(renderer, mat, target) { this.quad.material = mat; renderer.setRenderTarget(target); this.quad.render(renderer); }
  _smooth(renderer, a, b, t, keep, kx = 1, ky = 1) { const U = this.smooth.uniforms; U.uKeep.value = keep; U.tIn.value = a.texture; U.uDir.value.set(t[0] * kx, 0); this._to(renderer, this.smooth, b); U.tIn.value = b.texture; U.uDir.value.set(0, t[1] * ky); this._to(renderer, this.smooth, a); }
  // v: { sun (the light), sunK (0: it isn't the sun, or it's under the horizon), dir, air, mist: [floor, deep, thick], beam, lamps: [x y z, dx dy dz, strength]..., n, mirror (0..1), sky: Environment.state.mirror, rain }
  render(renderer, writeBuffer, readBuffer, dt) {
    const v = this.view, cam = this.camera, depth = this.depth, C = this.C, L = this.lay.uniforms; this.t = (this.t + (dt || 0)) % 1000; L.tDiffuse.value = readBuffer.texture; L.uB.value = L.uM.value = 0; const auto = renderer.autoClear; renderer.autoClear = false;
    if (v && depth) {
      C.tDepth.value = depth; C.uFull.value.set(depth.image.width, depth.image.height); C.uProjInv.value.copy(cam.projectionMatrixInverse); C.uProj.value.copy(cam.projectionMatrix); C.uToWorld.value.setFromMatrix4(cam.matrixWorld); C.uToView.value.setFromMatrix4(cam.matrixWorldInverse); const e = cam.matrixWorld.elements; C.uCam.value.set(e[12], e[13], e[14]);
      const B = this.beams.uniforms, sm = v.sun?.shadow?.map?.depthTexture, day = v.sunK > 0.001 && sm && v.sun.castShadow;
      if (day || v.beam > 0) {
        if (day) { B.tSun.value = sm; _m.makeTranslation(e[12], e[13], e[14]); B.uSunM.value.multiplyMatrices(v.sun.shadow.matrix, _m); B.uSunDir.value.copy(v.dir); const c = v.sun.color, k = v.sun.intensity * v.sunK; B.uSunCol.value.set(c.r * k, c.g * k, c.b * k); } else B.uSunCol.value.set(0, 0, 0);
        B.uAir.value = v.air; B.uMist.value.set(v.mist[0], Math.max(1, v.mist[1]), v.mist[2], 0); B.uBeam.value = v.beam; for (let i = 0; i < 6; i++) { const P = B.uLampP.value[i], D = B.uLampD.value[i], q = i * 7; if (i < v.n) { P.set(v.lamps[q] - e[12], v.lamps[q + 1] - e[13], v.lamps[q + 2] - e[14], v.lamps[q + 6]); D.set(v.lamps[q + 3], v.lamps[q + 4], v.lamps[q + 5], 0); } else P.w = 0; }
        this._to(renderer, this.beams, this.b0); this._smooth(renderer, this.b0, this.b1, this.tb, 0.12); L.tBeams.value = this.b0.texture; L.uB.value = 1;
      }
      if (v.mirror > 0 && v.sky) { const T = this.trace.uniforms, S = v.sky; T.tDiffuse.value = readBuffer.texture; T.uHorS.value.copy(S.sunward); T.uHorA.value.copy(S.away); T.uTop.value.copy(S.top); T.uSunXZ.value.copy(S.dir); T.uTime.value = this.t; T.uRain.value = v.rain || 0; T.uOrg.value.set(e[12] % 512, e[14] % 512); this._to(renderer, this.trace, this.m0); this._smooth(renderer, this.m0, this.m1, this.tm, 0.1, 0.7, 1.3); L.tMirror.value = this.m0.texture; L.uM.value = v.mirror; }
    }
    this._to(renderer, this.lay, this.renderToScreen ? null : writeBuffer); renderer.autoClear = auto;
  }
  dispose() { for (const r of [this.b0, this.b1, this.m0, this.m1]) r.dispose(); for (const m of [this.beams, this.trace, this.smooth, this.lay]) m.dispose(); this.quad.dispose(); }
}
const _m = new THREE.Matrix4();

// The shutter: open for a seventieth of a second, and whatever moved across the picture meanwhile is drawn out along its way. Each pixel's place on the ground is put back to where the camera had it the
// picture before; a car's own pixels (they lie in the boxes given) go with the car, so the one you drive, and the one you follow, stay sharp while the road runs away under them.
const SPEED = `
  #define BOXES 9
  ${COMMON}
  uniform mat4 uPrev; uniform vec3 uMoved; uniform float uK, uDt; uniform vec4 uBoxP[BOXES], uBoxS[BOXES], uBoxV[BOXES];   /* place, half height+0; sin, cos, half width, half length; speed, turning */
  void main() {
    vec2 c = texelAt(vUv); float d = texture2D(tDepth, c).x; vec3 p = viewPos(c, d), w = uToWorld * p, m = vec3(0.0); float car = 0.0;
    if (d < 0.99999) for (int i = 0; i < BOXES; i++) { vec4 S = uBoxS[i]; if (S.z <= 0.0) continue; vec3 q = w - uBoxP[i].xyz; vec2 l = vec2(q.x * S.y - q.z * S.x, q.x * S.x + q.z * S.y); if (abs(l.x) < S.z && abs(l.y) < S.w && q.y > -0.06 && q.y < uBoxP[i].w && (q.y > 0.05 || d > 0.0)) { m = uBoxV[i].xyz + uBoxV[i].w * vec3(q.z, 0.0, -q.x); car = 1.0; break; } }
    vec4 a = uPrev * vec4(d < 0.99999 ? w + uMoved - m * uDt : w, 1.0); vec2 v = (vUv - (a.xy / a.w * 0.5 + 0.5)) * uK; if (a.w <= 0.0) v = vec2(0.0); float L = length(v), lim = 0.03; if (L > lim) v *= lim / L; gl_FragColor = vec4(v, min(-p.z, 900.0), car);
  }`;
const DRAWN = `
  #define TAPS %TAPS%
  uniform sampler2D tDiffuse, tSpeed; uniform vec2 uPx; varying vec2 vUv;
  float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
  void main() {
    vec4 c = texture2D(tDiffuse, vUv), s = texture2D(tSpeed, vUv); if (dot(s.xy / uPx, s.xy / uPx) < 0.6) { gl_FragColor = c; return; }
    float j = ign(gl_FragCoord.xy) - 0.5, w = 1.0; vec3 a = min(c.rgb, vec3(12.0)); for (int i = 0; i < TAPS; i++) { vec2 uv = vUv + s.xy * ((float(i) + 0.5 + j) / float(TAPS) - 0.5); vec4 q = texture2D(tSpeed, uv); float k = q.a > 0.5 != s.a > 0.5 && q.z < s.z - 0.3 ? 0.0 : 1.0; a += min(texture2D(tDiffuse, uv).rgb, vec3(12.0)) * k; w += k; }
    gl_FragColor = vec4(a / w, c.a);
  }`;
export class ShutterPass extends Pass {
  constructor(camera, { taps = 9, scale = 0.5 } = {}) {
    super(); this.camera = camera; this.scale = scale; this.needsSwap = true; this.boxes = null; this.dt = 1 / 60; this.depth = null; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const V4 = () => Array.from({ length: 9 }, () => new THREE.Vector4()); this.speed = mk(SPEED, { tDepth: { value: null }, uProjInv: { value: new THREE.Matrix4() }, uProj: { value: new THREE.Matrix4() }, uToWorld: { value: new THREE.Matrix3() }, uToView: { value: new THREE.Matrix3() }, uTexel: { value: new THREE.Vector2() }, uFull: { value: new THREE.Vector2(1, 1) }, uCam: { value: new THREE.Vector3() }, uPrev: { value: new THREE.Matrix4() }, uMoved: { value: new THREE.Vector3() }, uK: { value: 1 }, uDt: { value: 1 / 60 }, uBoxP: { value: V4() }, uBoxS: { value: V4() }, uBoxV: { value: V4() } });
    this.drawn = mk(DRAWN.replace('%TAPS%', String(taps)), { tDiffuse: { value: null }, tSpeed: { value: this.rt.texture }, uPx: { value: new THREE.Vector2() } }); this.quad = new FullScreenQuad(this.speed); this.was = null;
  }
  setSize(w, h) { this.rt.setSize(Math.max(2, Math.round(w * this.scale)), Math.max(2, Math.round(h * this.scale))); this.drawn.uniforms.uPx.value.set(1 / w, 1 / h); }
  // boxes: 12 numbers each: x, y, z (its middle, on the ground), height, sin, cos (its heading), half width, half length, vx, vy, vz, turning (rad/s)
  render(renderer, writeBuffer, readBuffer) {
    const cam = this.camera, U = this.speed.uniforms, e = cam.matrixWorld.elements, R = _r.copy(cam.matrixWorldInverse).setPosition(0, 0, 0), now = _p.multiplyMatrices(cam.projectionMatrix, R), dt = this.dt, W = this.was; let on = !!W && dt > 1e-4 && dt < 0.2 && !!this.depth && !(this.went > 1); this.went = 0;   // (went: how many steps of the game since the last picture: more than one, and it isn't the picture before)
   
    if (on) { U.uMoved.value.set(e[12] - W.x, e[13] - W.y, e[14] - W.z); if (U.uMoved.value.length() > 90 * dt + 1.5) on = false; }   // (a cut: nothing moved)
    if (on) {
      U.tDepth.value = this.depth; U.uFull.value.set(this.depth.image.width, this.depth.image.height); U.uProjInv.value.copy(cam.projectionMatrixInverse); U.uToWorld.value.setFromMatrix4(cam.matrixWorld); U.uPrev.value.copy(now); /* (what the camera has come along, not how it has turned: a look round smeared the whole street) */ U.uDt.value = dt; U.uK.value = Math.min(1, 1 / 75 / dt); const B = this.boxes, n = B ? B.n : 0;
      for (let i = 0; i < 9; i++) { const P = U.uBoxP.value[i], S = U.uBoxS.value[i], V = U.uBoxV.value[i]; if (i >= n) { S.z = 0; continue; } const q = i * 12, a = B.a; P.set(a[q] - e[12], a[q + 1] - e[13], a[q + 2] - e[14], a[q + 3]); S.set(a[q + 4], a[q + 5], a[q + 6], a[q + 7]); V.set(a[q + 8], a[q + 9], a[q + 10], a[q + 11]); }
    }
    this.was ||= { m: new THREE.Matrix4(), x: 0, y: 0, z: 0 }; this.was.m.copy(now); this.was.x = e[12]; this.was.y = e[13]; this.was.z = e[14]; const auto = renderer.autoClear; renderer.autoClear = false;
    if (on) { this.quad.material = this.speed; renderer.setRenderTarget(this.rt); this.quad.render(renderer); } else { const c = renderer.getClearColor(_c), a = renderer.getClearAlpha(); renderer.setRenderTarget(this.rt); renderer.setClearColor(0, 0); renderer.clear(true, false, false); renderer.setClearColor(c, a); }
    this.drawn.uniforms.tDiffuse.value = readBuffer.texture; this.quad.material = this.drawn; renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.quad.render(renderer); renderer.autoClear = auto;
  }
  dispose() { this.rt.dispose(); this.speed.dispose(); this.drawn.dispose(); this.quad.dispose(); }
}
const _r = new THREE.Matrix4(), _p = new THREE.Matrix4(), _c = new THREE.Color(), _black = new THREE.Color(0);

/** While the scene itself is drawn into the chain, what's see-through leaves the alpha beneath it alone (it says how much a pixel mirrors). Undone after: the pictures of trees and signs drawn by the way need theirs */
export function keepAlpha(renderer) {
  const gl = renderer.getContext(); if (gl.__keep) return gl.__keep; const f = gl.blendFuncSeparate.bind(gl), K = gl.__keep = { on: false, set(v) { if (K.on !== v) { K.on = v; renderer.state.setBlending(THREE.CustomBlending, THREE.AddEquation, THREE.OneFactor, THREE.ZeroFactor, null, null, null, _black, 0); renderer.state.setBlending(THREE.NoBlending); } } }; gl.blendFuncSeparate = (a, b, c, d) => (K.on && c === gl.ONE ? f(a, b, gl.ZERO, gl.ONE) : f(a, b, c, d)); return K;
}
