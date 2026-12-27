// The photograph (ui/PhotoMode.js): the pictures the game draws one after another onto the screen, copied off it and added up into their
// mean, then shown with the look picked for it. What is added is light, not the screen's numbers: a lamp out of focus is a bright disc,
// not a grey smear. It takes the picture as it is on the screen, so it is the same for every graphics level.
import * as THREE from 'three';

const VERT = 'varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
// (the screen's numbers as light, and brighter than white where the picture's tone curve had pressed it down)
const LIGHT = `
vec3 toLight(vec3 c) { vec3 l = mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); float m = max(l.r, max(l.g, l.b)); return l / (1.0 - 0.8 * min(m, 1.0)); }
vec3 toScreen(vec3 l) { float m = max(l.r, max(l.g, l.b)); l /= 1.0 + 0.8 * m; return mix(l * 12.92, 1.055 * pow(max(l, vec3(1e-6)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, l)); }`;
const ADD = `uniform sampler2D tShot; uniform float uShare; varying vec2 vUv;${LIGHT}
void main() { gl_FragColor = vec4(toLight(texture2D(tShot, vUv).rgb), uShare); }`;
const PRINT = `uniform sampler2D tSum; uniform float uRaw, uLight, uContrast, uColour, uWarm, uFade, uVignette, uGrain, uMono, uAspect; uniform vec3 uShadow, uBright; varying vec2 vUv;${LIGHT}
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main() {
  vec3 l = texture2D(tSum, vUv).rgb; if (uRaw > 0.5) l = toLight(l);
  l *= uLight * vec3(1.0 + 0.22 * uWarm, 1.0 + 0.02 * uWarm, 1.0 - 0.24 * uWarm);
  vec3 c = toScreen(l);
  c = mix(c, smoothstep(vec3(0.0), vec3(1.0), c), uContrast);
  float y = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(y), c, uColour * (1.0 - uMono));
  c += uShadow * (1.0 - y) * (1.0 - y) + uBright * y * y;
  c = mix(c, 0.06 + c * 0.86, uFade);
  vec2 d = (vUv - 0.5) * vec2(uAspect, 1.0) / length(vec2(uAspect, 1.0)) * 2.0;
  c *= 1.0 - uVignette * smoothstep(0.25, 1.25, length(d));
  // (its grain; and a hair of it always, or a clear sky shows steps)
  float n = h21(gl_FragCoord.xy * 0.731 + 0.5) + h21(gl_FragCoord.yx * 0.517 + 3.1) - 1.0;
  c += n * (0.0035 + 0.075 * uGrain * (1.0 - 0.6 * y));
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

/** The looks: what each does to the picture (what it leaves out is as it comes). */
export const LOOKS = {
  natural: { name: 'Natural' },
  vivid: { name: 'Vivid', contrast: 0.34, colour: 1.24, vignette: 0.12 },
  golden: { name: 'Golden', warm: 0.55, contrast: 0.18, colour: 1.06, shadow: [0.02, 0.0, -0.012], vignette: 0.2 },
  cold: { name: 'Cold', warm: -0.45, contrast: 0.22, colour: 0.86, shadow: [-0.012, 0.004, 0.03], vignette: 0.16 },
  film: { name: 'Film', warm: 0.12, contrast: 0.26, colour: 0.86, fade: 0.55, grain: 0.45, shadow: [-0.01, 0.012, 0.018], bright: [0.022, 0.01, -0.02], vignette: 0.22 },
  dust: { name: 'Dust', warm: 0.36, contrast: 0.12, colour: 0.62, fade: 0.35, grain: 0.25, bright: [0.03, 0.014, -0.02], vignette: 0.28 },
  mono: { name: 'Black & white', mono: 1, contrast: 0.48, grain: 0.35, vignette: 0.26 },
};

export class Darkroom {
  constructor(gl) {
    this.gl = gl; this.n = 0; this.size = new THREE.Vector2(); this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    // (light added up needs numbers finer than the screen's; without them the last picture is shown as it is)
    this.adds = gl.extensions.has('EXT_color_buffer_float') || gl.extensions.has('EXT_color_buffer_half_float');
    const mat = (frag, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
    this.add = mat(ADD, { tShot: { value: null }, uShare: { value: 1 } }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.ZeroFactor });
    this.print = mat(PRINT, { tSum: { value: null }, uRaw: { value: 0 }, uLight: { value: 1 }, uContrast: { value: 0 }, uColour: { value: 1 }, uWarm: { value: 0 }, uFade: { value: 0 }, uVignette: { value: 0 }, uGrain: { value: 0 }, uMono: { value: 0 },
      uAspect: { value: 1 }, uShadow: { value: new THREE.Vector3() }, uBright: { value: new THREE.Vector3() } });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.add); this.quad.frustumCulled = false; this.scene.add(this.quad);
  }

  /** The look it is printed with: one of LOOKS, and the player's own light (stops), contrast and colour on top. */
  look(id, { light = 0, contrast = 0, colour = 0 } = {}) {
    const L = LOOKS[id] || LOOKS.natural, U = this.print.uniforms;
    U.uLight.value = 2 ** light; U.uContrast.value = Math.min(1, Math.max(-0.6, (L.contrast || 0) + contrast)); U.uColour.value = Math.max(0, (L.colour ?? 1) + colour); U.uWarm.value = L.warm || 0; U.uFade.value = L.fade || 0;
    U.uVignette.value = L.vignette || 0; U.uGrain.value = L.grain || 0; U.uMono.value = L.mono || 0; U.uShadow.value.set(...(L.shadow || [0, 0, 0])); U.uBright.value.set(...(L.bright || [0, 0, 0]));
  }

  /** Begin again (the camera moved, the light changed). */
  clear() { this.n = 0; }

  fit() {
    const gl = this.gl; gl.getDrawingBufferSize(this.size); const W = Math.floor(this.size.x), H = Math.floor(this.size.y);
    if (this.shot && this.shot.image.width === W && this.shot.image.height === H) return;
    this.shot?.dispose(); this.sum?.dispose(); this.shot = new THREE.FramebufferTexture(W, H); this.shot.minFilter = this.shot.magFilter = THREE.LinearFilter; this.shot.generateMipmaps = false;
    this.sum = this.adds ? new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false }) : null; this.n = 0;
  }

  /** The picture just drawn on the screen, added to those before it. */
  expose() {
    this.fit(); const gl = this.gl; gl.setRenderTarget(null); gl.copyFramebufferToTexture(this.shot); this.n++; if (!this.sum) return;
    this.add.uniforms.tShot.value = this.shot; this.add.uniforms.uShare.value = 1 / this.n; this.draw(this.add, this.sum);
  }

  /** Their mean on the screen, in its look. */
  show() {
    if (!this.n) return; const U = this.print.uniforms; U.tSum.value = this.sum ? this.sum.texture : this.shot; U.uRaw.value = this.sum ? 0 : 1; U.uAspect.value = this.size.x / Math.max(1, this.size.y); this.draw(this.print, null);
  }

  draw(material, target) {
    const gl = this.gl, auto = gl.autoClear, shadows = gl.shadowMap.autoUpdate; gl.autoClear = false; gl.shadowMap.autoUpdate = false; this.quad.material = material;
    gl.setRenderTarget(target); gl.render(this.scene, this.cam); gl.setRenderTarget(null); gl.autoClear = auto; gl.shadowMap.autoUpdate = shadows;
  }

  dispose() { this.shot?.dispose(); this.sum?.dispose(); this.add.dispose(); this.print.dispose(); this.quad.geometry.dispose(); this.shot = this.sum = null; }
}
