// WebGL2 post-processing chain: HDR render -> ambient occlusion -> bloom -> speed FX (radial blur, chromatic
// aberration, vignette, grain) -> tone mapping/output -> FXAA. Each stage scales with quality.
// On a preset with no post processing (Low, Very Low) with ambient occlusion asked for by name, a short chain: HDR
// render -> ambient occlusion -> output (the film grade and curve, as the renderer's custom tone mapping) -> FXAA.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FinalPass } from './FinalPass.js';
import { AOPass } from './AOPass.js';
import { AirPass, ShutterPass, MIRROR, keepAlpha } from './AirPass.js';
import { FILM_GRADE as GRADE } from './RendererManager.js';

const SpeedShader = {
  uniforms: {
    tDiffuse: { value: null }, uBlur: { value: 0 }, uChroma: { value: 0 }, uVignette: { value: 0.35 },
    uFlash: { value: 0 }, uTime: { value: 0 }, uGrain: { value: 0.012 }, uCenter: { value: new THREE.Vector2(0.5, 0.52) },
    uGray: { value: 0 }, uSat: { value: 1 }, uContrast: { value: 1 }, uLift: { value: 0 }, uTint: { value: new THREE.Vector3(1, 1, 1) },
    uRain: { value: 0 }, uRainSpeed: { value: 0 }, tDrops: { value: null }, uAspect: { value: 16 / 9 },
    uPan: { value: new THREE.Vector2() },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uBlur, uChroma, uVignette, uFlash, uTime, uGrain, uGray; uniform vec2 uCenter, uPan;
    uniform sampler2D tDrops; uniform float uRain, uRainSpeed, uAspect;
    uniform float uSat, uContrast, uLift; uniform vec3 uTint;
    varying vec2 vUv;
    float rand(vec2 co){ return fract(sin(dot(co, vec2(12.9898,78.233))) * 43758.5453); }
    float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    // rain on the lens: droplet normal map (rg = normal, b = mask). Beads fade in/out per cell, some run
    // down the glass, and airflow at speed sweeps them outward.
    vec3 drops(vec2 uv) {
      vec2 p = vec2(uv.x * uAspect, uv.y) * 1.6;
      vec2 cell = floor(p * 6.0);
      float life = fract(rand(cell) + uTime * (0.05 + rand(cell + 7.1) * 0.08));
      float vis = smoothstep(0.0, 0.08, life) * smoothstep(1.0, 0.55, life) * (1.0 - uRainSpeed * 0.7);
      vec4 a = texture2D(tDrops, p + vec2(0.0, uRainSpeed * uTime * 0.6));
      vec2 q = vec2(uv.x * uAspect, uv.y) * 0.9 + vec2(0.37, 0.0);
      float lane = step(0.72, rand(vec2(floor(q.x * 5.0), 3.0)));
      vec4 b = texture2D(tDrops, q + vec2(0.0, uTime * (0.05 + lane * 0.12) + uRainSpeed * uTime * 1.2));
      float m1 = a.b * vis, m2 = b.b * mix(0.25, 1.0, lane);
      m2 *= lane; vec2 n = (a.rg - 0.5) * m1 + (b.rg - 0.5) * m2;
      return vec3(n, clamp(m1 + m2, 0.0, 1.0));
    }
    void main(){
      vec3 dr = uRain > 0.01 ? drops(vUv) : vec3(0.0);
      float dm = dr.z * uRain;
      vec2 duv = vUv - dr.xy * 0.035 * uRain; // refraction: each drop shows a flipped, shrunk view
      vec2 dir = duv - uCenter;
      float dist = length(dir);
      // radial speed blur, weaker toward the top of the frame so the sky/stars don't streak
      float amt = uBlur * smoothstep(0.18, 0.8, dist) * mix(0.25, 1.0, smoothstep(0.9, 0.4, vUv.y));
      vec4 col = vec4(0.0);
      // the turn blur spares the middle of the frame (the car the camera turns about stays sharp) and is
      // dithered per pixel so the 8 taps read as a smear, not as copies
      vec2 cp = (duv - uCenter) * vec2(uAspect, 1.0);
      vec2 pan = uPan * smoothstep(0.06, 0.38, length(cp));
      float jit = rand(vUv * 731.0 + fract(uTime)) - 0.5;
      const int N = 8;
      for (int i = 0; i < N; i++) {
        float t = float(i) / float(N - 1);
        // + camera-turn blur: the image smeared along how far it slid across the screen while the shutter was open
        vec2 uv = duv - dir * amt * t * 0.12 + pan * (t - 0.5 + jit / float(N));
        vec2 off = dir * uChroma * 0.012 * dist;
        col.r += texture2D(tDiffuse, uv + off).r;
        col.g += texture2D(tDiffuse, uv).g;
        col.b += texture2D(tDiffuse, uv - off).b;
      }
      col.rgb /= float(N); col.a = 1.0;
      if (!(dot(col.rgb, vec3(1.0)) < 1e6)) col.rgb = vec3(0.0);
      // drops: slightly darker rims, a specular glint on the upper-left edge
      col.rgb *= 1.0 - dm * 0.12;
      col.rgb += dm * max(0.0, dot(normalize(dr.xy + 1e-4), vec2(-0.6, 0.8))) * 0.08;
      float v = smoothstep(0.95, 0.25, dist * (1.0 + uVignette));
      col.rgb *= mix(1.0, v, uVignette * 1.4);
      // grain as a camera's: more of it the more light there is (by its root), little in the dark. The same everywhere,
      // it was a crawling weave over every night sky
      col.rgb += (hash(gl_FragCoord.xy + fract(uTime) * vec2(613.0, 397.0)) - 0.5) * uGrain * clamp(sqrt(dot(max(col.rgb, 0.0), vec3(0.2126, 0.7152, 0.0722)) * 5.0), 0.1, 1.6);
      col.rgb = mix(col.rgb, vec3(1.0, 0.1, 0.05) * dot(col.rgb, vec3(0.3,0.5,0.2)) * 1.6, uFlash * smoothstep(0.2, 0.8, dist));
      // subtle split-tone grade (linear HDR): cool shadows, warm highlights
      float lum = dot(col.rgb, vec3(0.2126, 0.7152, 0.0722));
      col.rgb *= mix(vec3(0.93, 0.98, 1.08), vec3(1.04, 1.0, 0.95), smoothstep(0.02, 0.5, lum));
      float g = dot(col.rgb, vec3(0.299, 0.587, 0.114));
      col.rgb = mix(col.rgb, vec3(g) * vec3(0.9, 0.95, 1.1), uGray);
      // photo-mode grade (identity unless a filter is set): saturation, tint, contrast around mid-grey, lift
      col.rgb = max(mix(vec3(g), col.rgb, uSat) * uTint, 0.0);
      col.rgb = pow(col.rgb / 0.18, vec3(uContrast)) * 0.18 + uLift;
      gl_FragColor = col;
    }`,
};

const _v2 = new THREE.Vector2();

// ambient occlusion by quality level (preset.ao): taps a pixel, and the fraction of the resolution it's worked out at
// the haze's beams, the mirrors on wet ground, the shutter: steps along a line of sight, share of the resolution; taps of the blur
const AIR_LEVELS = { low: { steps: 11, scale: 0.34, mirror: 0.4, taps: 7 }, high: { steps: 18, scale: 0.5, mirror: 0.5, taps: 11 } };
const AO_LEVELS = { low: { taps: 8, scale: 0.5, strength: 0.8 }, high: { taps: 12, scale: 0.5, strength: 0.85 }, ultra: { taps: 16, scale: 0.75, strength: 0.85 } };

// 512x512 tileable droplet normal map: rg = surface normal (0.5 = flat), b = coverage
function dropTexture() {
  const n = 512, c = document.createElement('canvas'); c.width = c.height = n;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(n, n), d = img.data;
  for (let i = 0; i < n * n; i++) { d[i * 4] = 128; d[i * 4 + 1] = 128; d[i * 4 + 2] = 0; d[i * 4 + 3] = 255; }
  let seed = 7;
  const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const drop = (cx, cy, rx, ry) => {
    for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++) for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
      const dx = (x - cx) / rx, dy = (y - cy) / ry, r2 = dx * dx + dy * dy;
      if (r2 > 1) continue;
      const px = ((x % n) + n) % n, py = ((y % n) + n) % n, o = (py * n + px) * 4;
      const m = Math.min(1, (1 - r2) * 3);
      d[o] = 128 + dx * 127 * m; d[o + 1] = 128 - dy * 127 * m; d[o + 2] = Math.max(d[o + 2], m * 255);
    }
  };
  for (let i = 0; i < 90; i++) { const r = 2 + R() * R() * 9; drop(R() * n, R() * n, r, r * (0.9 + R() * 0.3)); }
  // a few elongated runs
  for (let i = 0; i < 18; i++) { const x = R() * n, y = R() * n, r = 2 + R() * 3; for (let k = 0; k < 6; k++) drop(x, y + k * r * 1.6, r * (1 - k * 0.1), r * 1.3); }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

const _d = new THREE.Vector3(), _p = new THREE.Vector3(), _q = new THREE.Quaternion();

export class PostFX {
  constructor(renderer, scene, camera, preset) {
    this.renderer = renderer;
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: preset.antialias === 'msaa' ? 4 : preset.samples || 0 });
    // ambient occlusion reads the scene's depth: kept as a texture beside the colour
    const ao = AO_LEVELS[preset.ao];
    if (ao || preset.post !== 'off') { rt.depthTexture = new THREE.DepthTexture(size.x, size.y); rt.depthTexture.minFilter = rt.depthTexture.magFilter = THREE.NearestFilter; }
    this.composer = new EffectComposer(renderer, rt);
    this.composer.addPass(new RenderPass(scene, camera));
    this.camera = camera;
    if (ao) { this.ao = new AOPass(camera, ao); this.composer.addPass(this.ao); }
    this.preset = preset;
    this.time = 0;
    this.short = preset.post === 'off';
    if (this.short) { this.composer.addPass(new OutputPass()); this._fxaa(preset); return; }
    { const A = AIR_LEVELS[preset.post] || AIR_LEVELS.low; this.air = new AirPass(camera, A); this.composer.addPass(this.air); this.shutter = new ShutterPass(camera, { taps: A.taps, scale: 0.5 }); this.composer.addPass(this.shutter); MIRROR.value = 1; this.keep = keepAlpha(renderer); }
    const bloomRes = new THREE.Vector2(size.x, size.y).multiplyScalar(preset.post === 'high' ? 0.5 : 0.35);
    this.bloom = new UnrealBloomPass(bloomRes, preset.post === 'high' ? 0.6 : 0.45, 0.5, 0.9);
    // what glows is light, not what a headlamp happens to fall on: a white pole in the beams is several times brighter
    // in the frame than a street lamp's own head, and bloomed into a glowing column. A pixel feeds the bloom as no
    // more than a lamp's brightness. (Whether it blooms at all goes by how bright it really is: see the threshold.)
    { const m = this.bloom.materialHighPassFilter; m.fragmentShader = m.fragmentShader.replace('float v = luminance( texel.xyz );', 'if (!(dot(texel.rgb, vec3(1.0)) < 1e6)) texel = vec4(0.0);   // (a pixel that isn\'t a number would black out the whole picture)\n\t\t\tfloat v = luminance( texel.xyz );\n\t\t\ttexel.rgb *= min(1.0, 1.0 / max(max(texel.r, texel.g), max(texel.b, 1e-4)));'); m.needsUpdate = true; }
    this.composer.addPass(this.bloom);
    this.speed = new ShaderPass(SpeedShader);
    this.composer.addPass(this.speed);
    this.composer.addPass(new OutputPass());
    this._fxaa(preset);
    this.speed.uniforms.tDrops.value = dropTexture();
  }
  _fxaa(preset) {
    // (always there: edges smoothed, and up to the screen's own size from whatever this was drawn at)
    this.final = new FinalPass(); this.composer.addPass(this.final);
  }
  applyPreset(p) { this.preset = p; if (this._size) this.setSize(...this._size); }
  // pr: how many pixels it's drawn with for each of the page's; full: how many the screen has
  setSize(w, h, pr, full = pr) {
    this._size = [w, h, pr, full];
    this.composer.setPixelRatio(pr);
    this.composer.setSize(w, h);
    this.final.set(w * pr, h * pr, pr / full, this.preset.antialias !== 'off' && this.preset.antialias !== 'msaa');
  }
  render(dt, fx) {
    this.time += dt;
    if (this.short) { this.composer.render(dt); return; }
    const u = this.speed.uniforms;
    // (the road's own streaks are the shutter's now, pixel by pixel; the whole frame pulled outward is left for the nitro)
    const blur = this.preset.motionBlur ? (fx.nitro || 0) * 0.3 : 0, V = fx.view, depth = this.composer.readBuffer.depthTexture;
    this.air.depth = this.shutter.depth = depth; this.air.view = V?.air || null; this.shutter.boxes = V?.boxes || null; this.shutter.dt = dt; this.shutter.went = fx.went || 0; fx.went = 0; /* (at the wheel; and only when pictures come quickly: between two of them a slow computer has a long way to smear) */ this._slow = (this._slow || 0) + ((dt > 0.0245 ? 1 : 0) - (this._slow || 0)) * 0.08; this.shutter.enabled = !!this.preset.motionBlur && !fx.still && !!fx.driving && this._slow < 0.5;
    u.uBlur.value = blur;
    // camera motion blur from turning the view (mouse look, a swinging chase camera): where the point now at the
    // screen centre was last frame, as a screen-space slide; only fast turns smear, at most a few percent of the frame
    const cam = this.camera, P = u.uPan.value;
    if (cam && this.preset.motionBlur && dt > 0 && !this.shutter) {
      cam.getWorldDirection(_d);
      if (this._prevDir) {
        _q.copy(cam.quaternion).invert();
        _p.copy(this._prevDir).applyQuaternion(_q);           // last frame's view direction, in this camera's space
        // (a cut, such as the look-back view, jumps further than any turn in one frame: no smear)
        if (_p.z < -Math.cos(0.35)) {
          const ty = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2), tx = ty * cam.aspect;
          // per-frame slide in uv, scaled to a 1/60 s shutter whatever the frame rate
          const k = Math.min(1, (1 / 60) / dt) * 0.9;
          let sx = (_p.x / -_p.z) / tx * 0.5 * k, sy = (_p.y / -_p.z) / ty * 0.5 * k;
          const L = Math.hypot(sx, sy), lim = 0.028;
          if (L > lim) { sx *= lim / L; sy *= lim / L; }
          const f = Math.min(1, Math.max(0, (Math.hypot(sx, sy) - 0.002) / 0.006));   // still or slow: none
          P.set(sx * f, sy * f);
        } else P.set(0, 0);
      }
      (this._prevDir ||= new THREE.Vector3()).copy(_d);
    } else P.set(0, 0);
    u.uChroma.value = this.preset.post === 'high' ? fx.nitro : 0;
    u.uFlash.value = fx.damageFlash;
    u.uTime.value = this.time % 100;
    u.uGray.value = fx.busted;
    u.uRain.value = (fx.lensRain || 0) * 0.4;   // (a few beads on the glass; more of them hid what the rain does to the street)
    u.uRainSpeed.value = Math.min(1, fx.lensWind || 0);
    const ph = fx.photo;
    // (the everyday grade: the contrast and colour the film curve takes out, put back; a photo filter works on top)
    u.uSat.value = GRADE.sat * (ph ? ph.sat : 1); u.uContrast.value = GRADE.contrast * (ph ? ph.contrast : 1); u.uLift.value = ph ? ph.lift : 0;
    u.uTint.value.fromArray(ph ? ph.tint : [1, 1, 1]);
    u.uVignette.value = ph ? ph.vignette : 0.2;
    u.uGrain.value = 0.012 + (ph ? ph.grain : 0);
    const sz = this.renderer.getSize(_v2);
    u.uAspect.value = sz.x / Math.max(1, sz.y);
    this.speed.enabled = blur > 0.01 || fx.nitro > 0.01 || fx.damageFlash > 0.01 || fx.busted > 0.01 || true;
    this.bloom.strength = (this.preset.post === 'high' ? 0.6 : 0.45) * (fx.bloomScale ?? 1);
    // by day only what is brighter than white paint in the sun blooms (the sun on chrome, a lamp left on): with the
    // sun as strong as it is, a threshold under 1 had every white wall and road line glowing. After dark, as it was.
    this.bloom.threshold = 0.9 + 1.9 * (fx.daylight ?? 0);
    this.composer.passes[0].render = this._scene ||= ((r, f) => (...q) => { this.keep.set(true); f(...q); this.keep.set(false); })(null, this.composer.passes[0].render.bind(this.composer.passes[0]));
    this.composer.render(dt);
  }
  dispose() { this.composer.dispose(); this.final?.dispose(); this.ao?.dispose(); this.air?.dispose(); this.shutter?.dispose(); if (this.air) MIRROR.value = 0; }
}
