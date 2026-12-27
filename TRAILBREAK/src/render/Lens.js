// Mud and water on the camera's glass. Mud: what the wheels fling hits it, as it does a camera car's. Each splat bursts with a ring of
// droplets thrown out of it, runs a little while it is wet, dries paler and matt, and crumbles off in flakes; and a dirty
// film gathers toward the corners. It lands round the sides of the picture, never in the middle: what you are driving at
// stays clear (render/Splats.js toEdge). Rain and water wash it off. Water: clear drops, each a little lens with the
// picture upside down in it, that run down and dry, and off a big splash a sheet of it streaming down the glass for a
// moment, bending the picture (the sides far more than the middle). Drawn over the finished picture, on every graphics level; not
// from the driver's seat, where it is on the windscreen (render/TruckModel.js screenMud).
import * as THREE from 'three';
import { HASH21 } from './ShaderHash.js';
import { Splats, MOST, DROPS, CLEAR } from './Splats.js';

const VERT = /* glsl */`
attribute vec4 iAt;      // where (-1 to 1), its size (a share of the picture's height), its seed
attribute vec4 iIs;      // how old (0 to 1), how far it has run, how thick, how it is stretched
attribute vec3 iCol;
uniform float uAspect;
varying vec2 vP;
varying vec4 vIs;
varying vec3 vCol;
varying float vSeed;
void main() {
  vP = position.xy * 1.7; vIs = iIs; vCol = iCol; vSeed = iAt.w;
  vP.y -= iIs.y * 0.6 * step(position.y, 0.0);
  gl_Position = vec4(iAt.xy + vP * iAt.z * vec2(1.0 / uAspect, 1.0) * 2.0, 0.0, 1.0);
}`;
const FRAG = /* glsl */`
uniform vec3 uLight;
varying vec2 vP;
varying vec4 vIs;
varying vec3 vCol;
varying float vSeed;
${HASH21}
float h(vec2 p) { return hash21(p); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
// how thick it is at p: the splat, its edge torn into fingers; the droplets it threw; and where it has run down
float thick(vec2 p) {
  float s = vSeed * 57.0, a = atan(p.y, p.x), st = vIs.w;
  vec2 dir = vec2(cos(s), sin(s)), q = p; q += dir * dot(q, dir) * -0.35 * st;
  float r = length(q), fingers = n2(vec2(a * 2.2 + s, 1.3 + s)) * 0.5 + n2(vec2(a * 6.0 + s, 7.7)) * 0.3;
  // (not one round blot: two or three run together, their edges ragged at every size)
  float rag = (n2(p * 8.0 + s) - 0.5) * 0.3 + (n2(p * 19.0 - s) - 0.5) * 0.1;
  float t = 1.0 - r / (0.2 + 0.36 * fingers) + rag;
  for (int i = 0; i < 3; i++) {
    float k = float(i), b = 6.2832 * h(vec2(k + 21.0, s));
    t = max(t, 1.0 - length(p - vec2(cos(b), sin(b)) * (0.18 + 0.26 * h(vec2(s, k + 33.0)))) / (0.08 + 0.2 * h(vec2(k + 40.0, s))) + rag);
  }
  for (int i = 0; i < 13; i++) {
    // (most thrown the way it came, tiny, the odd one bigger; drawn out the way they flew, the further the thinner)
    float k = float(i), u = h(vec2(k, s)), v = h(vec2(s, k + 3.7)), b = s + (h(vec2(k + 9.0, s + 2.0)) - 0.5) * mix(6.2832, 2.6, st);
    vec2 w = vec2(cos(b), sin(b)), c = w * (0.45 + 1.0 * v), d = p - c;
    d += w * dot(d, w) * -mix(0.2, 0.72, v);
    t = max(t, 1.0 - length(d) / (0.012 + 0.075 * u * u * u) + rag * 0.5);
  }
  float run = vIs.y;
  if (run > 0.02) for (int i = 0; i < 2; i++) {
    float k = float(i), x = (h(vec2(s, k + 11.0)) - 0.5) * 0.4, len = run * (0.6 + 0.6 * h(vec2(k + 5.0, s)));
    float w = 0.035 + 0.02 * k, y = -0.15 - p.y, dx = abs(p.x - x - 0.03 * sin(p.y * 9.0 + s));
    float line = y > 0.0 && y < len ? 1.0 - dx / (w * (0.6 + 0.4 * y / len)) : 0.0;
    t = max(t, max(line * 0.8, 1.0 - length(vec2(dx, (y - len) * 0.75)) / (w * 1.35)));
  }
  return t;
}
void main() {
  float age = vIs.x, dry = smoothstep(0.12, 0.42, age), t = thick(vP);
  // (crumbling: in flakes, the thin edge of it first)
  float grain = n2(vP * 7.0 + vSeed * 31.0) * 0.6 + n2(vP * 17.0 + vSeed * 7.0) * 0.4;
  t -= smoothstep(0.55, 1.0, age) * (0.15 + 1.1 * grain);
  // (so near the lens it is out of focus: its edge is a gradient, not a cut; and there it is thin, the light comes through it in its own brown)
  float soft = 0.46, a = smoothstep(-0.02, soft, t); a *= a * (3.0 - 2.0 * a) * 0.3 + 0.7;
  if (a < 0.01) discard;
  vec2 g = vec2(thick(vP + vec2(0.03, 0.0)), thick(vP + vec2(0.0, 0.03))) - thick(vP);
  vec3 n = normalize(vec3(-g * 7.0 * (1.0 - smoothstep(0.2, 0.9, t)), 1.0));
  float up = 0.62 + 0.38 * n.y + 0.12 * n.x, shine = pow(max(0.0, dot(n, normalize(vec3(-0.35, 0.72, 0.6)))), 40.0) * (1.0 - dry);
  float deep = smoothstep(0.05, 0.8, t), grit = n2(vP * 31.0 + vSeed * 11.0);
  vec3 c = vCol * mix(0.6, 1.55, dry) * (0.7 + 0.35 * grain + 0.25 * grit) * mix(1.5, 0.92, deep) * up * uLight + uLight * shine * 0.16;
  gl_FragColor = vec4(pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)), a * vIs.z);
}`;
// the film: specks and smears of dried spray, thicker toward the corners
const FILM = /* glsl */`
uniform vec3 uLight;
uniform vec3 uTint;
uniform float uFilm;
uniform float uAspect;
varying vec2 vQ;
${HASH21}
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec2 a = abs(vQ);
  float out_ = pow(a.x * a.x * a.x + a.y * a.y * a.y, 0.3333), e = smoothstep(${(CLEAR + 0.04).toFixed(2)}, 1.18, out_);
  if (e <= 0.0) discard;
  vec2 p = vQ * vec2(uAspect, 1.0);
  // (specks of two sizes, scattered in drifts, few of them)
  float speck = 0.0, drift = smoothstep(0.35, 0.75, n2(p * 1.9 + 11.0));
  for (int i = 0; i < 2; i++) {
    vec2 g = p * (i == 0 ? 17.0 : 43.0) + float(i) * 5.3, c = floor(g), j = vec2(hash21(c), hash21(c + 7.3));
    speck = max(speck, (1.0 - smoothstep(0.3, 1.0, length((fract(g) - 0.15 - 0.7 * j) * vec2(1.0, 0.8 + 0.4 * j.x)) / (0.03 + 0.24 * j.x * j.y * j.y))) * step(hash21(c + 3.1), (0.08 + 0.4 * uFilm * e) * drift * (i == 0 ? 1.0 : 1.4)));
  }
  float smear = smoothstep(0.42, 0.9, n2(p * vec2(2.6, 1.5) + 4.0) * 0.6 + n2(p * vec2(9.0, 4.0)) * 0.4);
  float k = uFilm * e * (0.14 + 0.5 * smear) + speck * min(1.0, uFilm * 2.0) * smoothstep(0.0, 0.4, e) * 0.75;
  gl_FragColor = vec4(pow(clamp(uTint * 1.25 * uLight, 0.0, 1.0), vec3(1.0 / 2.2)), min(0.85, k));
}`;

// a drop: round, a little uneven, hanging heavier at its foot; its trail behind it, broken into beads
const DROP_VERT = /* glsl */`
attribute vec4 iAt;      // where (-1 to 1), its radius (a share of the picture's height), its seed
attribute vec4 iIs;      // how much of it is left (0 to 1), how long its trail is (in radii)
uniform float uAspect;
varying vec2 vP;
varying vec4 vAt;
varying vec4 vIs;
void main() {
  vP = position.xy * 1.35; vAt = iAt; vIs = iIs;
  vP.y += step(0.0, position.y) * iIs.y;
  gl_Position = vec4(iAt.xy + vP * iAt.z * vec2(1.0 / uAspect, 1.0) * 2.0, 0.0, 1.0);
}`;
const DROP_FRAG = /* glsl */`
uniform sampler2D tPic;
uniform vec2 uRes;
uniform vec3 uLight;
varying vec2 vP;
varying vec4 vAt;
varying vec4 vIs;
${HASH21}
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y); }
void main() {
  float s = vAt.w * 57.0;
  vec2 q = vP; q.y *= q.y > 0.0 ? 0.82 : 1.06; q *= 1.0 + 0.3 * (n2(vP * 1.6 + s) - 0.5);
  float r = length(q);
  // (its trail: narrow, a bead left here and there)
  if (r > 1.0 && vP.y > 0.0 && vIs.y > 0.3) {
    float y = vP.y / vIs.y, w = 0.42 * (1.0 - 0.6 * y) * (0.55 + 0.6 * n2(vec2(s, vP.y * 1.9))) * step(0.3 * y, n2(vec2(vP.y * 1.3, s + 4.0)));
    q = vec2((vP.x - 0.12 * sin(vP.y * 1.7 + s)) / max(0.02, w), 0.25 * sin(vP.y * 3.0)); r = length(q) + 0.35 * smoothstep(0.7, 1.0, y);
  }
  if (r > 1.0) discard;
  vec2 uv = gl_FragCoord.xy / uRes, bend = q * (0.35 + 0.65 * r * r);
  uv -= bend * vec2(uRes.y / uRes.x, 1.0) * (0.045 + vAt.z * 3.2);
  vec3 c = texture2D(tPic, clamp(uv, vec2(0.002), vec2(0.998))).rgb;
  // (dark at its rim, most at its top; the sky's light gathered at its foot, a glint near its shoulder)
  float rim = smoothstep(0.62, 1.0, r);
  c *= 1.0 - rim * (0.38 + 0.3 * q.y);
  c += uLight * (0.16 * rim * smoothstep(0.1, 0.9, -q.y) + 0.75 * (1.0 - smoothstep(0.1, 0.24, length(q - vec2(-0.32, 0.42)))) * smoothstep(0.004, 0.01, vAt.z));
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), (1.0 - smoothstep(0.88, 1.0, r)) * vIs.x);
}`;
// a sheet of water streaming down the glass
const SHEET = /* glsl */`
uniform sampler2D tPic;
uniform vec3 uLight;
uniform float uSheet;
uniform float uFlow;
uniform float uAspect;
varying vec2 vQ;
${HASH21}
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y); }
float film(vec2 p) { float w = 0.5 * n2(p * 1.7 + vec2(3.0, uFlow * 1.3)); return n2(vec2(p.x * 4.2 + w * 2.0, p.y * 0.9 + uFlow * 2.2)) * 0.75 + n2(vec2(p.x * 9.0 - w * 3.0, p.y * 1.3 + uFlow * 3.4)) * 0.25; }
void main() {
  vec2 a = abs(vQ), p = vQ * vec2(uAspect, 1.0);
  float side = mix(0.05, 1.0, smoothstep(0.4, 1.1, pow(a.x * a.x * a.x + a.y * a.y * a.y, 0.3333))), f = film(p), k = uSheet * side;
  vec2 g = vec2(film(p + vec2(0.05, 0.0)) - film(p - vec2(0.05, 0.0)), film(p + vec2(0.0, 0.05)) - film(p - vec2(0.0, 0.05))) / 0.1;
  vec2 uv = vQ * 0.5 + 0.5 - g * 0.0085 * k * vec2(1.0 / uAspect, 1.0);
  vec3 c = texture2D(tPic, clamp(uv, vec2(0.002), vec2(0.998))).rgb;
  c = mix(c, c * 0.92 + uLight * 0.1, k * smoothstep(0.5, 0.85, f));
  gl_FragColor = vec4(c, smoothstep(0.0, 0.12, k));
}`;

export class Lens extends Splats {
  constructor() {
    super();
    this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4); this.is = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4); this.colour = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3);
    for (const [k, a] of [['iAt', this.at], ['iIs', this.is], ['iCol', this.colour]]) { a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); }
    this.light = { value: new THREE.Color(1, 1, 1) }; this.aspect = { value: 1.78 };
    const mat = (vertexShader, fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { uLight: this.light, uAspect: this.aspect, ...uniforms }, transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
    this.filmCol = { value: new THREE.Color() }; this.filmK = { value: 0 };
    const quad = new THREE.PlaneGeometry(2, 2);
    this.filmMesh = new THREE.Mesh(quad, mat('varying vec2 vQ;\nvoid main() { vQ = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }', FILM, { uTint: this.filmCol, uFilm: this.filmK }));
    this.mesh = new THREE.Mesh(g, mat(VERT, FRAG, {}));
    this.mesh.renderOrder = 1;
    // (the water: the picture as it stands copied off the screen, to bend)
    const w = new THREE.InstancedBufferGeometry(); w.setAttribute('position', g.attributes.position); w.setIndex([0, 1, 2, 0, 2, 3]);
    this.wAt = new THREE.InstancedBufferAttribute(new Float32Array(DROPS * 4), 4); this.wIs = new THREE.InstancedBufferAttribute(new Float32Array(DROPS * 4), 4);
    for (const [k, a] of [['iAt', this.wAt], ['iIs', this.wIs]]) { a.setUsage(THREE.DynamicDrawUsage); w.setAttribute(k, a); }
    this.pic = { value: null }; this.res = { value: new THREE.Vector2(1, 1) }; this.sheetK = { value: 0 }; this.flowT = { value: 0 };
    this.dropMesh = new THREE.Mesh(w, mat(DROP_VERT, DROP_FRAG, { tPic: this.pic, uRes: this.res }));
    this.sheetMesh = new THREE.Mesh(quad, mat('varying vec2 vQ;\nvoid main() { vQ = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }', SHEET, { tPic: this.pic, uSheet: this.sheetK, uFlow: this.flowT }));
    this.sheetMesh.renderOrder = -1; this.dropMesh.renderOrder = 2;
    for (const m of [this.filmMesh, this.mesh, this.dropMesh, this.sheetMesh]) { m.frustumCulled = false; this.scene.add(m); }
  }

  /** Over the finished picture on the screen; light: how bright the day is on it (a colour). */
  draw(gl, light) {
    const n = this.blots.length;
    const wet = this.drops.length, sheet = this.sheet > 0.02;
    if (!n && this.film < 0.01 && !wet && !sheet) return;
    gl.getSize(_s); this.aspect.value = _s.x / Math.max(1, _s.y); this.light.value.copy(light);
    this.blots.forEach((b, i) => {
      this.at.setXYZW(i, b.x, b.y, b.size, b.seed); this.is.setXYZW(i, b.t / b.stay, b.run, b.thick, b.stretch); this.colour.setXYZ(i, ...b.col);
    });
    for (const a of [this.at, this.is, this.colour]) a.needsUpdate = true;
    this.mesh.geometry.instanceCount = n; this.mesh.visible = n > 0; this.filmMesh.visible = this.film >= 0.01; this.filmK.value = this.film; this.filmCol.value.setRGB(...this.tint);
    this.dropMesh.visible = wet > 0; this.sheetMesh.visible = sheet;
    gl.setRenderTarget(null);
    if (wet || sheet) {
      this.drops.forEach((d, i) => { this.wAt.setXYZW(i, d.x, d.y, d.size, d.seed); this.wIs.setXYZW(i, Math.min(1, d.t * 14) * Math.min(1, (d.stay - d.t) * 1.6), d.tail, 0, 0); });
      this.wAt.needsUpdate = this.wIs.needsUpdate = true; this.dropMesh.geometry.instanceCount = wet;
      this.sheetK.value = Math.min(1, this.sheet); this.flowT.value = this.flow;
      gl.getDrawingBufferSize(this.res.value);
      const W = Math.floor(this.res.value.x), H = Math.floor(this.res.value.y);
      if (!this.pic.value || this.pic.value.image.width !== W || this.pic.value.image.height !== H) { this.pic.value?.dispose(); this.pic.value = new THREE.FramebufferTexture(W, H); this.pic.value.minFilter = this.pic.value.magFilter = THREE.LinearFilter; }
      gl.copyFramebufferToTexture(this.pic.value);
    }
    const auto = gl.autoClear, shadows = gl.shadowMap.autoUpdate;
    gl.autoClear = false; gl.shadowMap.autoUpdate = false;
    gl.render(this.scene, this.cam);
    gl.autoClear = auto; gl.shadowMap.autoUpdate = shadows;
  }

  dispose() { for (const m of [this.mesh, this.filmMesh, this.dropMesh, this.sheetMesh]) { m.geometry.dispose(); m.material.dispose(); } this.pic.value?.dispose(); }
}
const _s = new THREE.Vector2();
