// The camera that films the car, from outside, as a real one with a real lens ('ultra' and up; Settings: Camera focus): 22 mm on a full-frame body, or as long as the view is narrow, open
// to f/1.4 and focused on the car. What is nearer or farther than that is a disc on its film, as wide as optics have it (a tenth of a millimetre and less at 22 mm: the far trees a touch
// soft, a branch going by the lens a blur; much more through the long lenses of a replay). Not from the seat or the bonnet: there it is your own eye.
import * as THREE from 'three';
import { DEPTH_GLSL } from './Depth.js';

/** A full-frame film's height (mm), the lens's f-number, and the most a point is spread (a share of the picture's height). */
export const LENS = { film: 24, stop: 1.4, most: 0.022 };

/**
 * How a lens spreads what is out of its focus: k, so that a point z m off is a disc k * |z - at| / z of the picture's height across; mm: how long the lens is. fov: the view's height (degrees); at: where it is
 * focused (m); stop: its f-number.
 */
export function spreadOf(fov, at, stop = LENS.stop) { const mm = LENS.film / 2 / Math.tan(fov * Math.PI / 360), s = Math.max(at * 1000, mm * 4); return { mm, k: (mm / stop) * mm / (s - mm) / LENS.film }; }

export const FOCUS = /* glsl */`
uniform sampler2D tColor, tDepth;
uniform vec3 uDepth; ${DEPTH_GLSL}
uniform float uSpread, uFocus, uMost, uAspect;
uniform vec2 uTexel;
varying vec2 vUv;
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float far(vec2 uv) { return depthAt(textureLod(tDepth, uv, 0.0).r, uDepth); }
// half as wide as its disc is (a share of the height); less than nothing: nearer than the focus
float disc(float z) { return clamp(0.5 * uSpread * (z - uFocus) / max(z, 0.2), -uMost, uMost); }
void main() {
  vec4 c0 = textureLod(tColor, vUv, 0.0); float z0 = far(vUv), d0 = disc(z0), a = ign(gl_FragCoord.xy) * 6.2832, R = abs(d0), one = uTexel.y * 0.7;
  // (something near and blurred spills over what lies sharp behind it: looked for round about)
  for (int i = 0; i < 6; i++) { float b = a + float(i) * 1.0472, r = uMost * (i % 2 == 0 ? 0.85 : 0.4); float d = disc(far(vUv + vec2(cos(b) / uAspect, sin(b)) * r)); if (d < 0.0 && -d > r * 0.8) R = max(R, -d); }
  if (R < one) { gl_FragColor = c0; return; }
  vec3 sum = c0.rgb; float w = 1.0;
  for (int i = 0; i < TAPS; i++) {
    float r = sqrt((float(i) + 0.5) / float(TAPS)) * R, b = a + float(i) * 2.3999632; vec2 uv = vUv + vec2(cos(b) / uAspect, sin(b)) * r; float z = far(uv), d = disc(z);
    // (what lies behind, sharp or blurred, does not run over what is in focus before it)
    float own = z > z0 + 0.05 * z0 ? min(abs(d), max(abs(d0), one)) : abs(d), k = smoothstep(r - one * 1.5, r + one * 0.5, own); vec3 c = textureLod(tColor, uv, 0.0).rgb;
    // (a bright point stays bright spread out: lamps in the dark as discs)
    k *= 1.0 + 0.6 * smoothstep(1.0, 4.0, max(c.r, max(c.g, c.b))); sum += c * k; w += k;
  }
  gl_FragColor = vec4(sum / w, 1.0);
}`;

export const focusUniforms = (depth) => ({ tColor: { value: null }, tDepth: { value: depth }, uDepth: { value: new THREE.Vector3(1, 0, 0) }, uSpread: { value: 0 }, uFocus: { value: 6 }, uMost: { value: LENS.most / 2 }, uAspect: { value: 1 }, uTexel: { value: new THREE.Vector2() } });
