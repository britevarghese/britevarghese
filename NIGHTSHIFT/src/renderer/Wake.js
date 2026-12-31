// What a boat does to the water: the two waves off its bow that run out aside, foam on their crests; the churned water behind its motor, which lies there a while and comes apart into lace; spray off the bow and
// behind the motor, by its speed. For every boat near you, the slow ones a ripple of it. One mesh and one pool of drops for all of them. (WebGL)
import * as THREE from 'three';

const ROWS = 44, OLD = 7.5, ACROSS = 10, hyp = (a, b) => Math.sqrt(a * a + b * b), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Foam seen from above, to be laid over and over: r the walls between its bubbles (bright) and the holes in it, g finer, b where it thins out
let _foam = null;
export function foamTexture() {
  if (_foam) return _foam; const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), im = g.createImageData(n, n), D = im.data; let s = 11; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const cells = (G) => { const px = Float32Array.from({ length: G * G }, rnd), py = Float32Array.from({ length: G * G }, rnd); return (x, y) => { const gx = x * G, gy = y * G, ix = Math.floor(gx), iy = Math.floor(gy); let a = 9, b = 9; for (let q = -1; q < 2; q++) for (let r = -1; r < 2; r++) { const k = ((iy + q + G) % G) * G + (ix + r + G) % G, d = hyp(ix + r + px[k] - gx, iy + q + py[k] - gy); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return b - a; }; }, A = cells(9), B = cells(23), T = Math.PI * 2, P = Array.from({ length: 6 }, () => rnd() * T);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n, v = y / n, bx = 0.02 * Math.sin(T * (2 * v + u) + P[0]) + 0.012 * Math.sin(T * (5 * v - 3 * u) + P[1]), by = 0.02 * Math.sin(T * (2 * u - v) + P[2]) + 0.012 * Math.sin(T * (4 * u + 5 * v) + P[3]), U = (u + bx + 1) % 1, V = (v + by + 1) % 1, k = (y * n + x) * 4;
    D[k] = 255 * Math.pow(clamp(1 - A(U, V) * 1.9, 0, 1), 1.2); D[k + 1] = 255 * Math.pow(clamp(1 - B(U, V) * 1.7, 0, 1), 1.1); D[k + 2] = 255 * clamp(0.5 + 0.28 * Math.sin(T * (u + 2 * v) + P[4]) + 0.24 * Math.sin(T * (3 * u - v) + P[5]), 0, 1); D[k + 3] = 255; }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return (_foam = t);
}

class Drops {
  constructor(scene, max) {
    this.max = max; this.n = 0; this.D = new Float32Array(max * 8); const q = new THREE.PlaneGeometry(1, 1), g = this.geo = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); const at = (k) => new THREE.InstancedBufferAttribute(new Float32Array(max * k), k).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aAt', (this.A = at(4))); g.setAttribute('aV', (this.V = at(3))); g.instanceCount = 0;
    const m = this.mat = new THREE.MeshBasicMaterial({ name: 'drops', transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide }); m.onBeforeCompile = (sh) => {
      sh.vertexShader = 'attribute vec4 aAt; attribute vec3 aV; varying vec2 vQ; varying float vK;\n' + sh.vertexShader.replace('#include <project_vertex>', `
        vec4 mvPosition = modelViewMatrix * vec4(aAt.xyz, 1.0); vec2 dv = (modelViewMatrix * vec4(aV, 0.0)).xy; float ln = length(dv); vec2 al = ln > 0.01 ? dv / ln : vec2(0.0, 1.0); vQ = position.xy * 2.0; vK = aAt.w;
        /* (drawn out along its way, as an eye sees it, and never finer than the picture can show) */ float th = max(0.011, -mvPosition.z * 0.0011); mvPosition.xy += al * position.y * (th * 2.2 + ln * 0.028) + vec2(-al.y, al.x) * position.x * th * 1.6; gl_Position = projectionMatrix * mvPosition;`);
      sh.fragmentShader = 'varying vec2 vQ; varying float vK;\n' + sh.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.a *= vK * (1.0 - smoothstep(0.35, 1.0, dot(vQ, vQ)));'); }; m.customProgramCacheKey = () => 'waterDrops1';
    this.mesh = new THREE.Mesh(g, m); this.mesh.name = 'waterDrops'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; this.mesh.visible = false; scene.add(this.mesh);
  }
  emit(x, y, z, vx, vy, vz, life) { const i = this.n < this.max ? this.n++ : Math.floor(Math.random() * this.max), D = this.D; D.set([x, y, z, vx, vy, vz, life, 0], i * 8); }
  update(dt, ox, oz, level) {
    const D = this.D, A = this.A.array, V = this.V.array; for (let i = this.n - 1; i >= 0; i--) { const k = i * 8; D[k + 7] += dt; D[k + 4] -= 9.8 * dt; D[k] += D[k + 3] * dt; D[k + 1] += D[k + 4] * dt; D[k + 2] += D[k + 5] * dt; if (D[k + 7] > D[k + 6] || (D[k + 1] < level && D[k + 4] < 0)) { this.n--; if (i !== this.n) D.copyWithin(k, this.n * 8, this.n * 8 + 8); } }
    for (let i = 0; i < this.n; i++) { const k = i * 8; A[i * 4] = D[k] - ox; A[i * 4 + 1] = D[k + 1]; A[i * 4 + 2] = D[k + 2] - oz; A[i * 4 + 3] = 0.85 * Math.min(1, (1 - D[k + 7] / D[k + 6]) * 2.5); V[i * 3] = D[k + 3]; V[i * 3 + 1] = D[k + 4]; V[i * 3 + 2] = D[k + 5]; }
    this.mesh.visible = this.n > 0; this.geo.instanceCount = this.n; if (this.n) { for (const [a, s] of [[this.A, 4], [this.V, 3]]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * s); a.needsUpdate = true; } this.mesh.position.set(ox, 0, oz); this.mesh.updateMatrixWorld(); }
  }
}

export class Wakes {
  // most: how many boats at once
  constructor(scene, fx, most = 4) {
    this.fx = fx; this.most = most; this.T = new Map(); const N = most * ROWS * ACROSS, g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', (this.P = new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage))); g.setAttribute('normal', (this.N = new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage))); g.setAttribute('aFo', (this.F = new THREE.BufferAttribute(new Float32Array(N * 2), 2).setUsage(THREE.DynamicDrawUsage)));
    const ix = []; for (let b = 0; b < most; b++) for (let r = 0; r < ROWS - 1; r++) for (const [a, e] of [[0, 3], [4, 6], [7, 9]]) for (let k = a; k < e; k++) { const p = (b * ROWS + r) * ACROSS + k, q = p + ACROSS; ix.push(p, p + 1, q, p + 1, q + 1, q); } g.setIndex(ix); g.setDrawRange(0, 0); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    const m = this.mat = new THREE.MeshLambertMaterial({ name: 'wake', color: 0xeef2f0, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true /* (in two goes the first turns every normal upside down) */ }), U = this.U = { uFoam: { value: foamTexture() }, uTime: { value: 0 }, uAt: { value: new THREE.Vector2() }, uDeep: { value: new THREE.Color(0x24403c) } }; m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U); sh.vertexShader = 'attribute vec2 aFo; uniform vec2 uAt; varying vec2 vFo; varying vec2 vW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vFo = aFo; vW = position.xz + uAt; gl_Position.z -= 0.00035 * gl_Position.w;');
      sh.fragmentShader = 'uniform sampler2D uFoam; uniform float uTime; uniform vec3 uDeep; varying vec2 vFo; varying vec2 vW;\n' + sh.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal; /* (one arm of it is wound the other way round: lit from below it was brown) */').replace('#include <map_fragment>', `
        vec2 wb = (texture2D(uFoam, vW / 8.5 + vec2(0.0, uTime * 0.006)).rb - 0.5) * 0.5; vec3 fa = texture2D(uFoam, vW / 2.0 + wb * 0.5 + vec2(uTime * 0.011, 0.0)).rgb, fb = texture2D(uFoam, vec2(vW.y, -vW.x) / 0.85 - wb * 0.6 + vec2(0.0, uTime * 0.017)).rgb;
        float fine = fb.r * 0.55 + fb.g * 0.45, ft = fa.r * 0.42 + fine * 0.4 + fa.b * 0.18, k = clamp(vFo.x, 0.0, 1.35);
        /* (much of it: churned white, brighter and darker; less: lace; the last of it: bubbles in rags) */ float fw = smoothstep(0.98 - k * 0.8, 1.32 - k * 0.72, ft + 0.3) * smoothstep(0.0, 0.16, k); float fs = vFo.y; diffuseColor.rgb = mix(uDeep, diffuseColor.rgb * (0.78 + 0.3 * fine), clamp(fw * 1.25, 0.0, 1.0)); diffuseColor.a = max(fw * (0.62 + 0.34 * fine), fs); if (diffuseColor.a < 0.01) discard;`); }; m.customProgramCacheKey = () => 'boatWake2';
    this.mesh = new THREE.Mesh(g, m); this.mesh.name = 'wake'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.visible = false; scene.add(this.mesh); this.drops = new Drops(scene, Math.round(90 + 420 * (fx?.scale ?? 1))); this.t = 0; this.count = 0; this.level = 0;
  }
  setMost(k) { this.few = Math.min(k, this.most); }

  /** a boat, each picture it's under way: where its middle is, how high the water, which way, how fast (m/s), half its width, from its middle to the bow and to the stern; push: 0..1 how hard the motor works */
  boat(key, x, y, z, yaw, v, wide = 0.75, bow = 3, stern = 2.8, push = 0, dt = 0.033) {
    let t = this.T.get(key); if (!t) { if (Math.abs(v) < 0.4) return; if (this.T.size >= (this.few ?? this.most)) { let far = null; for (const [k, q] of this.T) if (!far || q.far > far[1].far) far = [k, q]; if (!(far && far[1].far > this._far(x, z))) return; this.T.delete(far[0]); } this.T.set(key, (t = { R: [], d: 0 })); }
    const sn = Math.sin(yaw), cs = Math.cos(yaw), a = Math.abs(v); t.seen = this.t; t.y = y; t.far = this._far(x, z); t.now = { bx: x + sn * bow, bz: z + cs * bow, sx: x - sn * stern * 0.7, sz: z - cs * stern * 0.7, rx: cs, rz: -sn, v: a, w: wide, t: this.t, k: clamp(0.35 + push, 0, 1) }; t.d += a * dt; if (t.d > Math.max(0.55, a * 0.11) && a > 0.35) { t.d = 0; t.R.unshift(t.now); if (t.R.length > ROWS - 1) t.R.length = ROWS - 1; }
    // spray: off the bow to either side, and what the motor throws up behind; the finest of it hangs and drifts
    if (a < 3 || !this.fx || t.far > 90) return; const K = this.fx.scale ?? 1, R = Math.random, r = () => R() - 0.5, q = Math.min(1, (a - 2.4) / 9), go = (n) => { n *= dt * K; return Math.min(9, Math.floor(n) + (R() < n % 1 ? 1 : 0)); }, vx = sn * v, vz = cs * v;
    for (const s of [-1, 1]) { const at = bow * (0.62 + 0.2 * R()), px = x + sn * at + cs * s * wide * 0.72, pz = z + cs * at - sn * s * wide * 0.72; for (let n = go(150 * q * q); n > 0; n--) { const o = 1.1 + 3.4 * q * R(), l = bow * (R() * 0.5 - 0.1); this.drops.emit(px + sn * l, y + 0.1 + 0.12 * R(), pz + cs * l, vx * (0.5 + 0.3 * R()) + cs * s * o, 0.9 + 3.1 * q * R(), vz * (0.5 + 0.3 * R()) - sn * s * o, 0.9); } if (this.fx.mist && this.fx.gl) for (let n = go(26 * q); n > 0; n--) this.fx.mist.emit(px + r() * 0.3, y + 0.16, pz + r() * 0.3, vx * 0.42 + cs * s * (0.8 + 1.4 * q), 0.5 + 0.8 * R(), vz * 0.42 - sn * s * (0.8 + 1.4 * q), 0.16 + 0.2 * q, 0.4 + 0.4 * R(), 1.8, 1.1 + 0.3 * R()); }
    const px = x - sn * (stern + 0.15), pz = z - cs * (stern + 0.15); for (let n = go(170 * q * (0.3 + push)); n > 0; n--) this.drops.emit(px + r() * wide, y + 0.05, pz + r() * wide, vx * (0.25 + 0.3 * R()) + r() * 2.2, 1 + 3.6 * q * R(), vz * (0.25 + 0.3 * R()) + r() * 2.2, 0.9); if (this.fx.mist && this.fx.gl) for (let n = go(14 * q * (0.3 + push)); n > 0; n--) this.fx.mist.emit(px + r() * 0.6, y + 0.12, pz + r() * 0.6, vx * 0.3 + r(), 0.5 + R(), vz * 0.3 + r(), 0.2 + 0.2 * q, 0.45 + 0.45 * R(), 1.8, 1.1 + 0.3 * R());
  }
  _far(x, z) { return hyp(x - (this.cx || 0), z - (this.cz || 0)); }

  /** each picture, after the boats: the water they've left behind as it is now. sun: how light it is (0..1) */
  update(dt, cam, light = 1) {
    this.t += dt; this.cx = cam.x; this.cz = cam.z; this.U.uTime.value = this.t % 600; const ox = Math.round(cam.x / 34) * 34, oz = Math.round(cam.z / 34) * 34, P = this.P.array, N = this.N.array, F = this.F.array; this.U.uAt.value.set((ox % 34 + 34) % 34, (oz % 34 + 34) % 34); let b = 0; this.count = 0; void light;
    for (const [key, t] of this.T) {
      while (t.R.length && this.t - t.R[t.R.length - 1].t > OLD) t.R.pop(); if (this.t - t.seen > 0.3 && !t.R.length) { this.T.delete(key); continue; } if (b >= this.most) continue;
      const live = this.t - t.seen < 0.3 && t.now, L = live ? [t.now, ...t.R] : t.R; let o = b * ROWS * ACROSS; b++; this.level = t.y; this.count += L.length; for (let i = 0; i < ROWS; i++) {
        const q = L[Math.min(i, L.length - 1)], a = q ? this.t - q.t : 0, gone = i >= L.length ? 0 : Math.max(0, 1 - a / OLD) * Math.min(1, (L.length - 1 - i) / 4), v = q?.v || 0, s = Math.min(1, v / 9), put = (x, y, z, nx, nz, f, d) => { P[o * 3] = x - ox; P[o * 3 + 1] = y; P[o * 3 + 2] = z - oz; const l = Math.sqrt(1 + nx * nx + nz * nz); N[o * 3] = nx / l; N[o * 3 + 1] = 1 / l; N[o * 3 + 2] = nz / l; F[o * 2] = f; F[o * 2 + 1] = d; o++; }; if (!q) { for (let k = 0; k < ACROSS; k++) put(ox, -50, oz, 0, 0, 0, 0); continue; }
        // the churned water: as wide as the boat, spreading a little; white, then lace
        const w = q.w * (0.62 + 1.15 * (1 - Math.exp(-a / 2.2))), fo = gone * (0.3 + 0.7 * s) * q.k * Math.min(1, 0.25 + a * 6) * 1.02 * Math.exp(-a / 3), y = t.y + 0.05; for (const [u, k] of [[-1, 0], [-0.4, 1], [0.4, 1], [1, 0]]) put(q.sx + q.rx * w * u, y, q.sz + q.rz * w * u, 0, 0, fo * k, 0.22 * gone * k * s * Math.exp(-a / 5));
        // the bow's two waves: out at a third of its speed, slower as they go; foam on the crest while it's steep
        const out = 0.16 + 0.34 * v * 3.4 * (1 - Math.exp(-a / 3.4)), h = 0.2 * s * gone * Math.exp(-a / 2.6), half = 0.2 + 0.03 * v * Math.min(1, a) + a * 0.09, cr = gone * (0.25 + 0.85 * s) * Math.exp(-a / 1.5) * Math.min(1, v / 3); for (const e of [-1, 1]) for (const [u, k] of [[-1, 0], [0, 1], [1, 0]]) { const c = e * (out + u * half * (u < 0 ? 1.7 : 0.8)); put(q.bx + q.rx * c, y + h * k, q.bz + q.rz * c, q.rx * e * u * 0.5 * s, q.rz * e * u * 0.5 * s, cr * (k ? 1.05 : u < 0 ? 0.25 : 0), k * 0.3 * s * gone * Math.exp(-a / 3)); }
      }
    }
    this.mesh.visible = b > 0; if (b) { this.geo.setDrawRange(0, b * (ROWS - 1) * 7 * 6); for (const [a, s] of [[this.P, 3], [this.N, 3], [this.F, 2]]) { a.clearUpdateRanges(); a.addUpdateRange(0, b * ROWS * ACROSS * s); a.needsUpdate = true; } this.mesh.position.set(ox, 0, oz); this.mesh.updateMatrixWorld(); } this.drops.update(dt, ox, oz, this.level - 0.02);
  }
  // how high the waves off the other boats stand at (x, z)
  heightAt(x, z, not) { let h = 0; for (const [key, t] of this.T) { if (key === not) continue; for (let i = 0; i < t.R.length; i++) { const q = t.R[i], dx = x - q.bx, dz = z - q.bz, al = dx * q.rz * -1 + dz * q.rx, a = this.t - q.t; if (al > 1.5 || al < -1.5) continue; const c = Math.abs(dx * q.rx + dz * q.rz), out = 0.16 + 0.34 * q.v * 3.4 * (1 - Math.exp(-a / 3.4)), k = 1 - Math.abs(c - out) / (0.9 + q.w * 0.6); if (k > 0) h = Math.max(h, k * k * (0.1 + 0.09 * q.w) * Math.min(1.6, q.v / 5) * Math.exp(-a / 4)); } } return h; }
  // a hull come down hard on the water: k 0..1
  burst(x, y, z, yaw, v, k) { const K = this.fx?.scale ?? 1, R = Math.random, sn = Math.sin(yaw), cs = Math.cos(yaw); for (let n = Math.round((20 + 70 * k) * K); n > 0; n--) { const s = R() < 0.5 ? -1 : 1, o = 1.2 + 4 * k * R(), l = (R() - 0.4) * 2.4; this.drops.emit(x + sn * l + cs * s * 0.8, y + 0.08, z + cs * l - sn * s * 0.8, sn * v * 0.6 + cs * s * o, 1 + 3.4 * k * R(), cs * v * 0.6 - sn * s * o, 1); } if (this.fx?.mist && this.fx.gl) for (let n = Math.round(8 * k * K); n > 0; n--) { const s = R() < 0.5 ? -1 : 1; this.fx.mist.emit(x + cs * s * 0.9, y + 0.15, z - sn * s * 0.9, sn * v * 0.5 + cs * s * 2, 0.8 + R(), cs * v * 0.5 - sn * s * 2, 0.35, 0.6 + 0.5 * R(), 2, 1.2); } }
  clear() { this.T.clear(); this.drops.n = 0; }
}
