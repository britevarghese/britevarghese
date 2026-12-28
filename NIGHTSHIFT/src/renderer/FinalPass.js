// The last step of every picture: from the size it was drawn at to the screen's own pixels, its edges smoothed on the way (each blended along the direction it runs in, as FXAA does it)
// and what that softens made crisp again. One pass, at the screen's size: a picture drawn at two thirds of it has clean lines, not steps three pixels high.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export class FinalPass extends Pass {
  constructor() {
    super();
    this.mat = new THREE.ShaderMaterial({
      name: 'final', depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: { tDiffuse: { value: null }, uPx: { value: new THREE.Vector2(1, 1) }, uCrisp: { value: 0.35 }, uSmooth: { value: 1 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `
        uniform sampler2D tDiffuse; uniform vec2 uPx; uniform float uCrisp, uSmooth; varying vec2 vUv;
        float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
        vec3 at(vec2 o) { return texture2D(tDiffuse, vUv + o * uPx).rgb; }
        void main() {
          vec3 m = at(vec2(0.0)), n = at(vec2(0.0, 1.0)), s = at(vec2(0.0, -1.0)), e = at(vec2(1.0, 0.0)), w = at(vec2(-1.0, 0.0));
          float nw = lum(at(vec2(-0.75, 0.75))), ne = lum(at(vec2(0.75, 0.75))), sw = lum(at(vec2(-0.75, -0.75))), se = lum(at(vec2(0.75, -0.75))), lm = lum(m);
          float lo = min(lm, min(min(nw, ne), min(sw, se))), hi = max(lm, max(max(nw, ne), max(sw, se))), range = hi - lo;
          vec3 c = m;
          if (uSmooth > 0.0 && range > max(0.035, hi * 0.11)) {
            vec2 d = vec2(-((nw + ne) - (sw + se)), (nw + sw) - (ne + se));
            float soft = max((nw + ne + sw + se) * 0.03, 0.008), k = 1.0 / (min(abs(d.x), abs(d.y)) + soft);
            d = clamp(d * k, vec2(-7.0), vec2(7.0));
            vec3 a = 0.5 * (at(d * (1.0 / 3.0 - 0.5)) + at(d * (2.0 / 3.0 - 0.5))), b = a * 0.5 + 0.25 * (at(d * -0.5) + at(d * 0.5));
            float lb = lum(b); c = lb < lo || lb > hi ? a : b;
          }
          // (crisp: away from what's round it, no brighter or darker than the brightest and darkest there: no halo)
          vec3 l4 = min(min(n, s), min(e, w)), h4 = max(max(n, s), max(e, w)), round = (n + s + e + w) * 0.25;
          c = clamp(c + (c - round) * uCrisp * (1.0 - smoothstep(0.1, 0.45, range)), min(l4, m), max(h4, m));
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    this.quad = new FullScreenQuad(this.mat);
  }
  /** w, h: what the picture's drawn at; up: how much smaller than the screen that is; smooth: whether its edges still need it */
  set(w, h, up, smooth) { const u = this.mat.uniforms; u.uPx.value.set(1 / w, 1 / h); u.uCrisp.value = up < 0.99 ? 0.75 : 0.28; u.uSmooth.value = smooth ? 1 : 0; }
  render(renderer, writeBuffer, readBuffer) { this.mat.uniforms.tDiffuse.value = readBuffer.texture; renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.quad.render(renderer); }
  dispose() { this.mat.dispose(); this.quad.dispose(); }
}
