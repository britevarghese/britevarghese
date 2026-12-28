// What wheels throw up. Puffs: dust, tyre smoke, steam, the fine spray behind a car in the rain - soft clouds that swell, fray and thin out, lit as the air is lit (bright through toward a low sun, the sky's
// shade on the side away from it, next to nothing at night but what a lamp gives). Bits: clods of mud, pebbles, drops, that fly and fall and are gone. Each kind one draw, its copies placed anew each picture.
import * as THREE from 'three';
import { smokePuff } from './Textures.js';
import { Near } from '../core/Near.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** The same calls as the old pools: emit(x, y, z, vx, vy, vz, size, life, grow, tint). o: { opacity, rise: how it lifts, drag, thin: how it frays } */
export class Puffs {
  constructor(scene, max, color, o = {}) {
    this.max = max; this.o = { opacity: 0.34, rise: 0.4, drag: 1.5, thin: 0.75, ...o }; this.color = new THREE.Color(color); this.n = 0; this.D = new Float32Array(max * 13); this.head = 0; this.live = 0;   // x y z vx vy vz size life age grow turn tint seed
    const q = new THREE.PlaneGeometry(1, 1), g = this.geo = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.setAttribute('normal', q.attributes.normal); const at = (n) => new THREE.InstancedBufferAttribute(new Float32Array(max * n), n).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aAt', (this.A = at(4))); g.setAttribute('aHow', (this.H = at(4))); g.setAttribute('aFoot', (this.F = at(1))); this.foot = new Float32Array(max); g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    const U = this.U = { uLit: { value: new THREE.Color(1, 1, 1) }, uShade: { value: new THREE.Color(0.5, 0.5, 0.5) }, uSunV: { value: new THREE.Vector3(0, 1, 0) }, uThin: { value: this.o.thin } }, m = this.mat = new THREE.MeshBasicMaterial({ map: smokePuff(), transparent: true, depthWrite: false, fog: true }); m.name = 'puffs';
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U); sh.vertexShader = 'attribute vec4 aAt, aHow; attribute float aFoot; varying vec4 vHow; varying vec2 vQ; varying float vOver;\n' + sh.vertexShader.replace('#include <project_vertex>', `
        vec4 mvPosition = modelViewMatrix * vec4(aAt.xyz, 1.0); float cA = cos(aHow.y), sA = sin(aHow.y); vec2 cq = position.xy; vQ = cq * 2.0; vec2 co = vec2(cq.x * cA - cq.y * sA, cq.x * sA + cq.y * cA) * aAt.w; mvPosition.xy += co; /* (how high over the ground, in parts of its own size: it ends softly there, where the road cut it off in a straight line) */ vOver = (aAt.y + co.x * viewMatrix[1][0] + co.y * viewMatrix[1][1] - aFoot) / max(0.25, min(0.7, aAt.w * 0.3)); vQ = vec2(vQ.x * cA - vQ.y * sA, vQ.x * sA + vQ.y * cA); vHow = aHow;
        /* (right at the lens it's a wall of grey: let go) */ vHow.x *= smoothstep(0.5, 2.6, -mvPosition.z); gl_Position = projectionMatrix * mvPosition;`);
      sh.fragmentShader = 'varying vec4 vHow; varying vec2 vQ; varying float vOver; uniform vec3 uLit, uShade, uSunV; uniform float uThin;\n' + sh.fragmentShader.replace('#include <map_fragment>', `
        float r2 = dot(vQ, vQ); if (r2 > 1.0) discard; vec4 pf = texture2D(map, vMapUv), pg = texture2D(map, vMapUv * 0.55 + vec2(fract(vHow.w * 3.7), fract(vHow.w * 7.3)) * 0.45);
        float dn = pf.a * (0.45 + 0.9 * pg.r); dn = smoothstep(uThin * vHow.z * 0.62, uThin * vHow.z * 0.62 + 0.5, dn);
        vec3 nn = vec3(vQ, sqrt(max(0.0, 1.0 - r2))); float wr = clamp(dot(nn, uSunV) * 0.5 + 0.5, 0.0, 1.0); diffuseColor.rgb = mix(uShade, uLit, 0.34 + 0.66 * wr) * (0.86 + 0.28 * pg.r); diffuseColor.a = dn * vHow.x * smoothstep(0.0, 1.0, vOver);`);
    };
    m.customProgramCacheKey = () => 'puffs2'; this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; scene.add(this.mesh);
  }
  emit(x, y, z, vx, vy, vz, size, life, grow = 2.5, tint = 1) {
    const q = this.head * 13, D = this.D; { const G = this.ground, L = this.at ||= [NaN, 0, 0, 0]; if (G && !(Math.abs(x - L[0]) < 0.7 && Math.abs(z - L[1]) < 0.7 && Math.abs(y - L[3]) < 0.7)) { L[0] = x; L[1] = z; L[2] = G(x, z, y); L[3] = y; } const g = G ? L[2] : y - 0.12; this.foot[this.head] = g > y - 3 && g < y ? g - 0.03 : y - 0.12; } this.head = (this.head + 1) % this.max; this.live = Math.min(this.max, this.live + 1); D[q] = x; D[q + 1] = y; D[q + 2] = z; D[q + 3] = vx; D[q + 4] = vy; D[q + 5] = vz; D[q + 6] = size; D[q + 7] = life; D[q + 8] = 0; D[q + 9] = grow; D[q + 10] = Math.random() * 6.28; D[q + 11] = tint; D[q + 12] = Math.random();
    // (its place kept from an origin near by: the map's numbers are too big for a float)
    if (!this.o0 || Math.abs(x - this.o0.x) > 900 || Math.abs(z - this.o0.z) > 900) { this.o0 = { x: Math.round(x), z: Math.round(z) }; this.mesh.position.set(this.o0.x, 0, this.o0.z); } D[q] = x - this.o0.x; D[q + 2] = z - this.o0.z; if (this._ox !== this.o0.x || this._oz !== this.o0.z) { for (let i = 0; i < this.max; i++) if (i * 13 !== q) this.D[i * 13 + 7] = 0; this._ox = this.o0.x; this._oz = this.o0.z; }
  }
  update(dt, camera) {
    const D = this.D, A = this.A.array, H = this.H.array, o = this.o, dr = Math.exp(-dt * o.drag); let n = 0;
    if (this.live) for (let i = 0; i < this.max; i++) {
      const q = i * 13, life = D[q + 7]; if (life <= 0) continue; const age = (D[q + 8] += dt); if (age >= life) { D[q + 7] = 0; continue; }
      D[q] += D[q + 3] * dt; D[q + 1] += D[q + 4] * dt; D[q + 2] += D[q + 5] * dt; D[q + 3] *= dr; D[q + 5] *= dr; D[q + 4] = D[q + 4] * (1 - Math.min(1, dt * 1.4)) + dt * o.rise; D[q + 10] += dt * (D[q + 12] - 0.5) * 0.9;
      const t = age / life, k = n * 4; A[k] = D[q]; A[k + 1] = D[q + 1]; A[k + 2] = D[q + 2]; A[k + 3] = D[q + 6] * (1 + Math.sqrt(t) * D[q + 9]) * 1.15; H[k] = o.opacity * D[q + 11] * Math.min(1, t * 9) * (1 - t) ** 1.35; H[k + 1] = D[q + 10]; H[k + 2] = t; H[k + 3] = D[q + 12]; this.F.array[n] = this.foot[i]; n++;
    }
    this.live = n; this.n = n; this.geo.instanceCount = n; this.mesh.visible = n > 0; if (n) { this.A.clearUpdateRanges(); this.H.clearUpdateRanges(); this.A.addUpdateRange(0, n * 4); this.H.addUpdateRange(0, n * 4); this.F.clearUpdateRanges(); this.F.addUpdateRange(0, n); this.A.needsUpdate = this.H.needsUpdate = this.F.needsUpdate = true; if (this.sun) this.U.uSunV.value.copy(this.sun).transformDirection(camera.matrixWorldInverse); }
  }
  get count() { return this.n; }
  /** lit: the sun's light and the sky's as they are now (colours in light, not on the screen); sun: toward it; lamp: what lamps round about give after dark */
  light(sunC, sunI, sky, skyI, sun, night) { const c = this.color, L = this.U.uLit.value, S = this.U.uShade.value; this.sun = sun; S.setRGB(sky.r * skyI * 0.27 + 0.012 * night, sky.g * skyI * 0.27 + 0.009 * night, sky.b * skyI * 0.27 + 0.007 * night).multiply(c); L.setRGB(sunC.r * sunI * 0.115, sunC.g * sunI * 0.115, sunC.b * sunI * 0.115).multiply(c).add(S).add(_c.copy(c).multiplyScalar(0.03 * night)); }
  setLight() {}
  dispose() { this.mesh.removeFromParent(); this.geo.dispose(); this.mat.dispose(); }
}
const _c = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();

/** Clods, pebbles and drops: thrown, falling, one hop and still, then gone */
export class Bits {
  constructor(scene, max) {
    this.max = max; this.L = []; const g = new THREE.IcosahedronGeometry(1, 0); g.scale(1, 0.75, 0.9); this.mesh = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color: 0xffffff }), max); this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); this.mesh.count = 0; this.mesh.frustumCulled = false; this.near = new Near(); scene.add(this.near.add(this.mesh)); this.ground = null;
  }
  emit(x, y, z, vx, vy, vz, size, life, color) { if (this.L.length >= this.max) this.L.shift(); this.L.push({ x, y, z, vx, vy, vz, size, life, age: 0, color, r: Math.random() * 6, w: (Math.random() - 0.5) * 22, floor: this.ground ? this.ground(x, z, y) + size * 0.5 : y }); }
  update(dt, camera) {
    let n = 0; this.near.at(camera.position.x, camera.position.z); for (let i = this.L.length - 1; i >= 0; i--) { const p = this.L[i]; p.age += dt; if (p.age >= p.life) { this.L.splice(i, 1); continue; } if (!p.still) { p.vy -= 9.8 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.w * dt; if (p.y < p.floor) { p.y = p.floor; if (p.vy < -1.4) { p.vy *= -0.28; p.vx *= 0.45; p.vz *= 0.45; } else p.still = true; } } const k = p.size * Math.min(1, (p.life - p.age) * 4); this.mesh.setMatrixAt(n, _m.compose(_p.set(p.x, p.y, p.z), _q.setFromEuler(_e.set(p.r, p.r * 0.7, 0)), _s.set(k, k, k))); this.mesh.setColorAt(n++, _c.setHex(p.color)); }
    this.mesh.count = n; this.mesh.visible = n > 0; if (n) { this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true; }
  }
}
