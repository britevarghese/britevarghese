// Surfaces for what people cut, stack and plaster beside Kerala's roads, each drawn in real metres: 0 a bank cut in red laterite earth (runnels the rain has washed, pits, roots' dark lines, moss and grass where its tint is green),
// 1 stacked laterite blocks (courses, mortar, the stone's holes, black and green where it stays damp), 2 old plaster (streaks from the top, algae from the foot up, patches come off). One mesh a tile, one material for all.
// A corner's surface is given by uv: u metres along, v metres up, plus a hundred for each kind. Used by places/Wayside.js.
import * as THREE from 'three';
import { GROUND_NOISE, RELIEF_GLSL, EARTH_GLSL, groundNoise } from '../renderer/Materials.js';

// a colour's value as the light is reckoned with, for each of the 256
export const LINEAR = Uint8Array.from({ length: 256 }, (_, i) => { const v = i / 255; return Math.round(255 * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); });
export const CUT = 0, BLOCKS = 1, PLASTER = 2;

/** fine: with its pattern and relief (else the plain colours) */
export function skinMaterial(fine = true) {
  const m = new THREE.MeshStandardMaterial({ name: 'klSkin', color: 0xffffff, vertexColors: true, roughness: 1 }); if (!fine) return m;
  const u = m.userData.u = { uWet: { value: 0 } }; m.customProgramCacheKey = () => 'klSkin';
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u, { uN: groundNoise() }); sh.vertexShader = 'varying vec2 vSk;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vSk = uv;');
    sh.fragmentShader = 'varying vec2 vSk;\nuniform float uWet;\nfloat rH = 0.0, rR = 0.95;\n' + GROUND_NOISE + EARTH_GLSL + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  { float kd = floor(vSk.y / 100.0 + 0.002); vec2 q = vec2(vSk.x, vSk.y - kd * 100.0); float fp = max(length(dFdx(q)), length(dFdy(q))), near = 1.0 - smoothstep(0.004, 0.016, fp), mid = 1.0 - smoothstep(0.03, 0.14, fp);
    vec3 v = diffuseColor.rgb, c; float lum = dot(v, vec3(0.3, 0.55, 0.15)), gv = clamp((v.g - max(v.r, v.b)) * 11.0, 0.0, 1.0), damp = mFbm(q * vec2(0.33, 0.5) + 21.0);
    if (kd < 0.5) {
      c = earth(q, near, mid, uWet, 0.1, rH, rR) * clamp(lum / 0.13, 0.35, 1.4) * vec3(1.1, 0.8, 0.66);
      float rn = mNoiseH(vec2(q.x * 2.7, q.y * 0.45 + 3.0)), r2 = mNoiseH(vec2(q.x * 7.3, q.y * 0.9)), st = mNoise(vec2(q.x * 0.35, q.y * 4.2)); c *= (0.55 + 0.75 * rn) * (0.82 + 0.36 * r2) * (0.85 + 0.3 * st); rH += (rn * 0.05 + r2 * 0.014) * mid;
      float g = weeds(q, clamp(0.14 + 0.36 * damp + 0.75 * gv, 0.0, 0.93), near); c = mix(c, blade(q, near), g); rH += g * 0.012 * mid; rR = mix(rR, 0.9, g); vec3 lc; float lf = leaf(q, 0.1 + 0.08 * gv, lc) * mid; c = mix(c, lc * mix(1.0, 0.6, uWet), lf);
    } else if (kd < 1.5) {
      float row = floor(q.y / 0.21), ux = q.x / 0.4 + 0.5 * mod(row, 2.0) + 0.12 * mHash(vec2(row, 5.0)), col = floor(ux); vec2 f = vec2(fract(ux), fract(q.y / 0.21)); vec2 e = min(f, 1.0 - f) * vec2(0.4, 0.21); float ed = min(e.x, e.y) - 0.004 * mNoiseH(q * 23.0), jt = smoothstep(0.004, 0.013, ed), t = mHash(vec2(col + 7.0, row + 31.0)), t2 = mHash(vec2(col + 77.0, row + 3.0));
      c = mix(vec3(0.075, 0.036, 0.023), vec3(0.19, 0.088, 0.05), t) * (0.8 + 0.4 * t2); float pit = mNoiseH(mod(q, 64.0) * 42.0), p2 = mNoiseH(mod(q, 64.0) * 17.0); c *= mix(1.0, 0.45 + 0.9 * smoothstep(0.18, 0.55, pit), near) * (0.75 + 0.5 * p2);
      c = mix(mix(c * 0.55, vec3(0.1, 0.075, 0.055), 0.45) * (0.7 + 0.5 * p2), c, mix(0.8, jt, mid)); rH += (jt * 0.012 * (0.7 + 0.6 * t2) + p2 * 0.006) * mid + smoothstep(0.1, 0.5, pit) * 0.003 * near; c *= clamp(lum / 0.1, 0.5, 1.6);
      float ms = smoothstep(0.42, 0.72, damp + 0.35 * exp(-q.y * 1.8) + 0.25 * gv + 0.16 * (p2 - 0.5)); c = mix(c, mix(vec3(0.03, 0.034, 0.018), vec3(0.075, 0.095, 0.028), mNoise(q * 6.0)), ms * 0.82); rR = 0.96 - 0.5 * uWet; c *= 1.0 - 0.45 * uWet;
    } else {
      float s1 = mNoise(vec2(q.x * 5.0, q.y * 0.25 + 40.0)), s2 = mNoise(vec2(q.x * 17.0, q.y * 0.6)), b = mFbm(q * 1.4 + 9.0), fine = mNoiseH(mod(q, 64.0) * 33.0); c = v * (0.86 + 0.16 * s1 + 0.1 * (fine - 0.5) * near); rH += fine * 0.0012 * near + b * 0.006 * mid;
      c = mix(c, v * vec3(0.52, 0.5, 0.45), smoothstep(0.56, 0.85, s1 * 0.6 + s2 * 0.25 + b * 0.3) * 0.75);   /* (rain has run down it from the top) */
      float al = smoothstep(0.5, 0.95, exp(-q.y * 2.6) * 0.85 + damp * 0.55 + 0.4 * gv); c = mix(c, mix(vec3(0.045, 0.048, 0.032), vec3(0.085, 0.1, 0.045), b), al * 0.85);
      float off = smoothstep(0.755, 0.775, mFbm(q * 1.9 + 61.0) + 0.05 * (fine - 0.5) + 0.07 * (mNoise(q * 11.0) - 0.5)) * mid; c = mix(c, vec3(0.17, 0.085, 0.05) * (0.7 + 0.6 * fine), off * 0.9); rH -= off * 0.012; rR = 0.9 - 0.4 * uWet; c *= 1.0 - 0.35 * uWet;
    }
    diffuseColor.rgb = c; }`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * rR;').replace('#include <normal_fragment_maps>', RELIEF_GLSL);
  };
  return m;
}

/** collects faces for it: corners in the tile's own metres, their colour, where they are on the surface */
export class Skin {
  constructor() { this.p = []; this.c = []; this.t = []; this.i = []; }
  vert(x, y, z, col, u, v, kind) { this.p.push(x, y, z); this.c.push(col >> 16 & 255, col >> 8 & 255, col & 255); this.t.push(u, v + kind * 100); return this.p.length / 3 - 1; }
  quad(a, b, c, d, col, kind, uv) { const [A, B, C, D] = [a, b, c, d].map((p, k) => this.vert(p[0], p[1], p[2], col, uv[k][0], uv[k][1], kind)); this.i.push(A, B, C, A, C, D); }
  // a wall's piece standing at (x, y, z), turned by yaw: w along, h up, d deep; u0 how far along the wall its middle is, v0 how high above the wall's foot its own foot is
  box(x, y, z, w, h, d, yaw, col, kind, u0 = 0, v0 = 0, top = 1) {
    const s = Math.sin(yaw), c = Math.cos(yaw), W = w / 2, D = d / 2, P = (i, j, k) => { const a = i * W, b = k * D * (j ? top : 1); return [x + a * c + b * s, y + j * h, z - a * s + b * c]; }, U = u0 - W, V = u0 + W, H = v0 + h;
    this.quad(P(-1, 0, 1), P(1, 0, 1), P(1, 1, 1), P(-1, 1, 1), col, kind, [[U, v0], [V, v0], [V, H], [U, H]]); this.quad(P(1, 0, -1), P(-1, 0, -1), P(-1, 1, -1), P(1, 1, -1), col, kind, [[V, v0], [U, v0], [U, H], [V, H]]);
    this.quad(P(1, 0, 1), P(1, 0, -1), P(1, 1, -1), P(1, 1, 1), col, kind, [[V, v0], [V + d, v0], [V + d, H], [V, H]]); this.quad(P(-1, 0, -1), P(-1, 0, 1), P(-1, 1, 1), P(-1, 1, -1), col, kind, [[U - d, v0], [U, v0], [U, H], [U - d, H]]);
    this.quad(P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1), col, kind, [[U, H], [V, H], [V, H + d], [U, H + d]]);
  }
  // a wall's piece between two feet a and b (x, y, z), its top at ta and tb, d deep, sunk 0.25 into the ground: pieces that share a foot run on without a step
  run(a, b, ta, tb, d, col, kind, u0, ends = 3) {
    const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.sqrt(dx * dx + dz * dz) || 1, nx = -dz / l * d / 2, nz = dx / l * d / 2, V = u0 + l, A = [a[0], a[1] - 0.25, a[2]], B = [b[0], b[1] - 0.25, b[2]], o = (p, k, y) => [p[0] + nx * k, y ?? p[1], p[2] + nz * k], ha = ta - a[1], hb = tb - b[1];
    this.quad(o(A, 1), o(B, 1), o(B, 1, tb), o(A, 1, ta), col, kind, [[u0, -0.25], [V, -0.25], [V, hb], [u0, ha]]); this.quad(o(B, -1), o(A, -1), o(A, -1, ta), o(B, -1, tb), col, kind, [[V, -0.25], [u0, -0.25], [u0, ha], [V, hb]]); this.quad(o(A, 1, ta), o(B, 1, tb), o(B, -1, tb), o(A, -1, ta), col, kind, [[u0, ha], [V, hb], [V, hb + d], [u0, ha + d]]);
    if (ends & 1) this.quad(o(A, -1), o(A, 1), o(A, 1, ta), o(A, -1, ta), col, kind, [[u0 - d, -0.25], [u0, -0.25], [u0, ha], [u0 - d, ha]]); if (ends & 2) this.quad(o(B, 1), o(B, -1), o(B, -1, tb), o(B, 1, tb), col, kind, [[V, -0.25], [V + d, -0.25], [V + d, hb], [V, hb]]);
  }
  // a sheet of rows of points (each row as long), turned over where flip: smooth over its whole
  sheet(rows, flip) { for (let r = 1; r < rows.length; r++) { const A = rows[r - 1], B = rows[r]; for (let k = 0; k < B.length - 1; k++) if (flip) this.i.push(A[k], B[k], B[k + 1], A[k], B[k + 1], A[k + 1]); else this.i.push(B[k], A[k], A[k + 1], B[k], A[k + 1], B[k + 1]); } }
  mesh(mat, name, shadow) {
    if (!this.i.length) return null; const g = new THREE.BufferGeometry(), c = new Uint8Array(this.c.length); for (let i = 0; i < c.length; i++) c[i] = LINEAR[this.c[i]];
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3, true)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.t, 2)); g.setIndex(this.i); g.computeVertexNormals(); this.p = this.c = this.t = this.i = null;
    const m = new THREE.Mesh(g, mat); m.name = name; m.castShadow = !!shadow; m.receiveShadow = true; return m;
  }
}
