// Water: the river, Mirror Lake, the bog's pools and the trail puddles, as one surface over the world's water grid
// (every 2 m point that has a water level; the physics wades in the same water). Each point knows how deep the water
// is there (the level over the ground), which way it flows (down the river's slope) and whether it is muddy.
//
// Light goes into water and is absorbed, red first: shallow water is clear and shows the stones of its bed, deep
// water is dark green-blue, a pool of mud is opaque a few centimetres down, and the edge fades to nothing at the
// shore. The surface mirrors what stands round it (the banks, the trees, the truck: the last picture of them, looked
// through by a ray, render/Reflect.js) and past that the sky (the scene's environment map), as glass does, more at
// grazing angles, with the sun glinting in it. Ripples of three sizes drift with the current (two phases of a flowing
// normal map, so they never stretch), stronger here and nearly still there, and the river froths a little over its
// shallow riffles.
import * as THREE from 'three';
import { inLengths } from './Lengths.js';
import { SKY_GAIN } from './Sky.js';
import { MIRROR, MIRROR_GLSL } from './Reflect.js';
import { SURFACE } from '../physics/Surfaces.js';

/** A tileable picture of ripples: the normal's x and y, and the height (made once, every map's water shares it). */
const TILE = 96;            // squares of the water grid a side to a tile (its own mesh, drawn when in sight)
let ripples = null;
const rippleTexture = () => (ripples ||= makeRipples());
function makeRipples(size = 256) {
  const h = new Float32Array(size * size);
  let s = 5;
  const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  // sum of waves on the tile's lattice (whole cycles across it, so it tiles), many directions
  const waves = [];
  for (let i = 0; i < 26; i++) {
    const a = R() * Math.PI * 2, f = Math.round(3 + R() * R() * 26);
    const kx = Math.round(Math.cos(a) * f), ky = Math.round(Math.sin(a) * f);
    if (!kx && !ky) continue;
    waves.push([kx, ky, 1 / Math.hypot(kx, ky) ** 1.15, R() * Math.PI * 2]);
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let v = 0;
    for (const [kx, ky, amp, ph] of waves) v += amp * Math.sin((kx * x + ky * y) / size * Math.PI * 2 + ph);
    h[y * size + x] = v;
  }
  let lo = Infinity, hi = -Infinity;
  for (const v of h) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  const data = new Uint8Array(size * size * 4);
  const at = (x, y) => h[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (at(x + 1, y) - at(x - 1, y)) / (hi - lo) * 9, dy = (at(x, y + 1) - at(x, y - 1)) / (hi - lo) * 9;
    const l = Math.hypot(dx, dy, 1), o = (y * size + x) * 4;
    data[o] = Math.round((-dx / l * 0.5 + 0.5) * 255);
    data[o + 1] = Math.round((-dy / l * 0.5 + 0.5) * 255);
    data[o + 2] = Math.round((h[y * size + x] - lo) / (hi - lo) * 255);
    data[o + 3] = 255;
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

function waterMaterial(uniforms) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.04, metalness: 0, transparent: true, depthWrite: false });
  mat.blending = THREE.CustomBlending;
  mat.blendSrc = THREE.OneFactor;
  mat.blendDst = THREE.OneMinusSrcAlphaFactor;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute float aDepth;
attribute vec2 aFlow;
attribute float aMud;
attribute float aFall;
attribute float aTide;
uniform float uTide;
varying float vDepth;
varying vec2 vFlow;
varying float vMud;
varying float vFall;
varying vec3 vWPos;`)
      // (tidal water, aTide 1: up and down with it, World.js setTide)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
transformed.y += aTide * uTide;`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
vDepth = aDepth + aTide * uTide; vFlow = aFlow; vMud = aMud; vFall = aFall;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uTime;
uniform sampler2D uRipple;
uniform vec4 uSilt;
uniform float uSkyGain;
uniform float uPeat;
uniform float uSea;
varying float vDepth;
varying vec2 vFlow;
varying float vMud;
varying float vFall;
varying vec3 vWPos;
${MIRROR_GLSL}
float wA;
vec3 wN;
vec2 ripple(vec2 uv) { return texture2D(uRipple, uv).rg * 2.0 - 1.0; }
// (three sizes, metres to a hand across, each turned from the last so no two repeat together; the small ones even out
// with distance, or every pixel out there would mirror something else)
vec2 ripples(vec2 p, vec2 drift, float dist) {
  const mat2 A = mat2(0.80, 0.60, -0.60, 0.80), B = mat2(0.45, -0.89, 0.89, 0.45);
  vec2 q = A * p, s = B * p;
  return ripple(p * 0.083 + drift) * 0.5 + (ripple(q * 0.27 - drift * 1.9) * A) * (0.85 - 0.45 * smoothstep(25.0, 120.0, dist)) + (ripple(s * 0.81 + drift * 3.1) * B) * 0.8 * (1.0 - smoothstep(8.0, 45.0, dist));
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  float depth = max(vDepth, 0.0);
  float dist = length(vWPos - cameraPosition);
  // ripples carried by the current: two phases half a cycle apart, each faded out as it resets
  float t = uTime;
  float ph0 = fract(t * 0.3), ph1 = fract(t * 0.3 + 0.5);
  float wb = abs(ph0 - 0.5) * 2.0;
  vec2 drift = vec2(t * 0.012, t * 0.007);
  vec2 p0 = vWPos.xz - vFlow * ph0 * 3.0, p1 = vWPos.xz - vFlow * ph1 * 3.0 + vec2(3.7, 1.9);
  vec2 r = mix(ripples(p0, drift, dist), ripples(p1, drift, dist), wb);
  // (rougher where the current runs, and in gusts and eddies: glassy lanes between them)
  float lane = smoothstep(0.3, 0.7, texture2D(uRipple, vWPos.xz * 0.013 - vFlow * 0.05 + drift * 0.3).b);
  float calm = mix(0.35, 1.0, clamp(length(vFlow) * 0.7, 0.0, 1.0)) * mix(0.35, 1.0, lane);
  float k = calm * clamp(1.0 - dist / 700.0, 0.2, 1.0) * (vMud > 0.5 ? 0.35 : 1.0) * mix(1.0, 0.45, uSilt.w);
  wN = normalize(vec3(-r.x * k * 0.3, 1.0, -r.y * k * 0.3));
  // light absorbed on the way down and back: clear in the shallows, dark green-blue deep, mud opaque
  vec3 absorb = mix(vec3(0.5, 0.14, 0.11), vec3(9.0, 11.0, 13.0), vMud);
  // (a map's silt, water.silt: a river through red rock carries its sand, its water a red-brown that hides the bed a
  // hand's depth down)
  absorb = mix(absorb, vec3(5.5, 6.2, 7.0), uSilt.w * (1.0 - vMud));
  // (and a forest river's peat, water.peat: brown as tea, its bed amber through it and gone a metre down)
  absorb = mix(absorb, vec3(0.55, 1.05, 2.1), uPeat * (1.0 - vMud));
  vec3 T = exp(-absorb * depth * 1.8);
  wA = clamp(1.0 - dot(T, vec3(0.3333)), 0.0, 1.0) * smoothstep(0.0, 0.06, depth);
  diffuseColor.rgb = mix(mix(mix(vec3(0.012, 0.05, 0.05), vec3(0.034, 0.024, 0.012), uPeat), uSilt.rgb, uSilt.w), vec3(0.11, 0.08, 0.05), vMud);
  // froth over the shallow riffles of the river
  float speed = length(vFlow);
  float froth = smoothstep(0.32, 0.08, depth) * smoothstep(0.6, 1.6, speed) * smoothstep(0.55, 0.85, texture2D(uRipple, p0 * 0.5).b * 0.6 + texture2D(uRipple, p1 * 1.3).b * 0.4) * (1.0 - vMud);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.85), froth);
  wA = max(wA, froth * 0.9 * smoothstep(0.0, 0.04, depth));
  // white water where the river falls steeply (a cascade): streaks racing down it, and between the foam, tongues of
  // glassy green water slipping over the rocks
  if (vFall > 0.0) {
    vec2 q = vWPos.xz - vFlow * fract(t * 0.9) * 4.0;
    float streak = texture2D(uRipple, q * 0.21).b * 0.6 + texture2D(uRipple, q * 0.63 + 0.37).b * 0.4;
    float tongue = smoothstep(0.35, 0.65, texture2D(uRipple, vWPos.xz * 0.043 + 0.21).b);
    float white = vFall * clamp(0.2 + smoothstep(0.25, 0.75, streak) * (0.45 + 0.55 * tongue), 0.0, 1.0);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.95, 0.95), white);
    wA = max(wA, white * 0.96);
    wN = normalize(wN + vec3(r.x, 0.0, r.y) * vFall * 0.6);
  }
}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
normal = normalize((viewMatrix * vec4(wN, 0.0)).xyz);`)
      .replace('#include <opaque_fragment>', `
{
  // what is behind shows through what the water lets past; the reflection adds on top. The sky it mirrors is the sky
  // alone (the scene's environment map): low down, toward the horizon, it would mirror the hills and the trees, so
  // there it is their dark green (a pool seen across the ground was a pale sheet of the bright horizon)
  vec3 wR = reflect(normalize(vWPos - cameraPosition), wN);
  wR.y = max(wR.y, 0.015);
  // (the open sea has nothing round it but sky)
  reflectedLight.indirectSpecular *= mix(mix(vec3(0.24, 0.29, 0.2), vec3(1.9, 2.0, 2.1), uSea * smoothstep(3.0, 9.0, vDepth)), vec3(1.0), smoothstep(0.03, 0.35, wR.y)) * uSkyGain;
  // (and in a canyon, a map with silt, what it mirrors low down is its red walls more than the sky, and even overhead
  // the walls round it take much of the sky: a pool in their shade stays red-brown, not a grey sheet of the sky)
  reflectedLight.indirectSpecular *= mix(vec3(1.0), uSilt.rgb / max(uSilt.r, 0.01) * 0.8, uSilt.w * (1.0 - 0.5 * smoothstep(0.05, 0.6, wR.y)));
  reflectedLight.indirectSpecular *= 1.0 - 0.45 * uSilt.w;
  vec3 V = normalize(vViewPosition);
  float R = 0.02 + 0.98 * pow(1.0 - clamp(dot(normal, V), 0.0, 1.0), 5.0);
  // (and what stands round it, where the last picture shows it)
  if (uMirror > 0.0 && R > 0.03) { vec4 m = mirrored(vWPos, normalize(wR), length(vWPos - cameraPosition)); reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, m.rgb * R, m.a); }
  vec3 diff = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
  vec3 spec = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
  float a = 1.0 - (1.0 - wA) * (1.0 - R);
  // (a puddle's edge thins out to nothing over its last few centimetres: its mirror stopped at a hard line there, a pale shape with corners)
  gl_FragColor = vec4(diff * wA * (1.0 - R) + spec, a) * mix(1.0, smoothstep(-0.015, 0.05, vDepth), vMud);
}`)
      .replace('#include <fog_fragment>', `#ifdef USE_FOG
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * gl_FragColor.a, fogAmount());
#endif`);
  };
  return mat;
}

/** A rectangle less others: the pieces of [x0, z0, x1, z1] none of holes covers. */
function minus(r, holes) {
  let out = [r];
  for (const [hx0, hz0, hx1, hz1] of holes) {
    const next = [];
    for (const [x0, z0, x1, z1] of out) {
      if (hx1 <= x0 || hx0 >= x1 || hz1 <= z0 || hz0 >= z1) { next.push([x0, z0, x1, z1]); continue; }
      if (hz0 > z0) next.push([x0, z0, x1, hz0]);
      if (hz1 < z1) next.push([x0, hz1, x1, z1]);
      const a = Math.max(z0, hz0), b = Math.min(z1, hz1);
      if (hx0 > x0) next.push([x0, a, hx0, b]);
      if (hx1 < x1) next.push([hx1, a, x1, b]);
    }
    out = next;
  }
  return out;
}

export class Water {
  /**
   * holes: squares (in the map's frame, [x0, z0, x1, z1]) where another map of the open world draws its own sea: the
   * sea out past this one's edges leaves them to it.
   */
  /** A map's water, a few ms of its grid at a time (tick: a promise of the next turn), the game going on meanwhile. */
  static async create(world, scene, opts, tick) {
    const w = new Water(world, scene, { ...opts, later: true });
    let t0 = performance.now();
    while (!w.steps.next().done) if (performance.now() - t0 > 8) { await tick(); t0 = performance.now(); }
    return w;
  }

  /** later: built a row of its grid a step by steps (create), not here and now. */
  constructor(world, scene, { holes = [], later = false } = {}) {
    this.holes = holes;
    this.steps = this.build(world, scene);
    if (!later) while (!this.steps.next().done);
  }

  *build(world, scene) {
    const silt = world.map.water?.silt;
    const tide = this.tide = world.map.tide || null, high = tide ? tide.range / 2 : 0; this.world = world;
    this.uniforms = { uTime: { value: 0 }, uTide: { value: 0 }, uSea: { value: world.map.sea ? 1 : 0 }, uRipple: { value: rippleTexture() }, uSkyGain: SKY_GAIN, uSilt: { value: new THREE.Vector4(...(silt || [0, 0, 0]), silt ? 1 : 0) }, uPeat: { value: world.map.water?.peat ?? 0 }, ...MIRROR };
    const d = world.data, N = d.waterN, res = d.waterRes, O = d.origin, W = d.water;
    // (a map whose sea is drawn as a sheet of its own: the sea's cells left out of the water grid's mesh)
    const SL = world.map.sea?.sheet ? world.map.sea.level : null;
    const puddles = d.puddles.filter((p) => p.level !== undefined);
    // a puddle's surface drawn on out past its basin's rim (the ground hides it beyond its shore): drawn only over the
    // grid points that have its water it was a square, its sides cut straight across the water a cell inside the shore
    // (the ground as it lies, without the ruts and holes worn in it since: taken with them, a puddle's edge beside a rut hung down into it, a pale sheet
    // on a slant)
    const lie = world.terrainBase ? (x, z) => Math.max(world.terrain(x, z), world.terrainBase(x, z)) : (x, z) => world.terrain(x, z);
    const out = new Map();
    for (const p of puddles) {
      const R = p.r + 1.5 * res, i0 = Math.ceil((p.x - R - O) / res), i1 = Math.floor((p.x + R - O) / res), k0 = Math.ceil((p.z - R - O) / res), k1 = Math.floor((p.z + R - O) / res);
      for (let k = Math.max(0, k0); k <= Math.min(N - 1, k1); k++) for (let i = Math.max(0, i0); i <= Math.min(N - 1, i1); i++) {
        // (and where the ground past the rim falls away again, as in a bog's dish, down under it: level, it stood out over
        // the lower ground as a flat sheet with straight sides)
        const x = O + i * res, z = O + k * res;
        if (W[k * N + i] <= -1e8 && Math.hypot(x - p.x, z - p.z) <= R) out.set(k * N + i, Math.min(p.level, lie(x, z) - 0.12));
      }
    }
    // any other water's edge the same way: where the last of its grid points still stands in water, the next one out, under the ground there
    // (a creek a few metres wide ended a cell short of its banks, in triangles as big as a car with the bare bed beside them)
    for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) {
      const j = k * N + i; if (W[j] <= -1e8 || W[j] === SL) continue; const x = O + i * res, z = O + k * res; let deep = null;
      for (let q = Math.max(0, k - 1); q <= Math.min(N - 1, k + 1); q++) for (let o = Math.max(0, i - 1); o <= Math.min(N - 1, i + 1); o++) {
        const n = q * N + o; if (W[n] > -1e8) continue; deep ??= W[j] - world.terrain(x, z); if (deep < 0.02) break;
        const l = Math.min(W[j], lie(O + o * res, O + q * res) - 0.12), was = out.get(n); if (was === undefined || l > was) out.set(n, l);
      }
    }
    // (every grid point's level, the puddles' drawn out past their rims among them: looked up in a map at every point of
    // the grid, twice or more, it took a tenth of a second as each map came in)
    const L = Float64Array.from(W);
    for (const [j, level] of out) L[j] = level;
    const lvl = (j) => L[j];
    const has = (i, k) => i >= 0 && k >= 0 && i < N && k < N && L[k * N + i] > -1e8 && L[k * N + i] !== SL;
    // vertices at the grid points with a water level, and quads where all four corners have one
    const index = new Int32Array(N * N).fill(-1);
    const pos = [], depth = [], flow = [], mud = [], fall = [], tiles = new Map();
    // muddy water: the bog's pools and the puddles, and wherever the ground under the water is mud (paddy fields)
    const BOG = world.map.bog, cb = BOG ? Math.cos(BOG.rot) : 1, sb = BOG ? Math.sin(BOG.rot) : 0;
    const mudUnder = !BOG;
    for (let k = 0; k < N; k++) {
      yield;
      for (let i = 0; i < N; i++) {
        if (!has(i, k)) continue;
        const x = O + i * res, z = O + k * res, level = lvl(k * N + i);
        index[k * N + i] = pos.length / 3;
        pos.push(x, level, z);
        depth.push(level - world.terrain(x, z));
        // downstream: down the slope of the water's surface, faster where it falls faster
        // (at the bank, from the water's side of it alone)
        // (nor is a water's edge a fall: it was drawn on down under its bank above, no more)
        const own = (a, b) => has(a, b) && W[b * N + a] > -1e8, rim = !own(i, k), xb = !rim && own(i + 1, k) ? 1 : 0, xa = !rim && own(i - 1, k) ? 1 : 0, zb = !rim && own(i, k + 1) ? 1 : 0, za = !rim && own(i, k - 1) ? 1 : 0;
        const lx = xa + xb ? (lvl(k * N + i + xb) - lvl(k * N + i - xa)) / ((xa + xb) * res) : 0;
        const lz = za + zb ? (lvl((k + zb) * N + i) - lvl((k - za) * N + i)) / ((za + zb) * res) : 0;
        const g = Math.hypot(lx, lz), sp = g > 1e-4 ? Math.min(2.4, 0.5 + g * 220) / g : 0;
        flow.push(-lx * sp, -lz * sp);
        fall.push(Math.min(1, Math.max(0, (g - 0.06) / 0.18)));            // a steep fall: white water
        let muddy = puddles.some((p) => Math.hypot(x - p.x, z - p.z) < p.r + 2);
        if (BOG) { const bx = x - BOG.x, bz = z - BOG.z, bu = (bx * cb - bz * sb) / BOG.rx, bv = (bx * sb + bz * cb) / BOG.rz; muddy ||= bu * bu + bv * bv < 0.7; }
        // (tidal water is the same silt all over: map.water.silt)
        if (mudUnder && !muddy && !tide) muddy = world.surfaceId(x, z) === SURFACE.MUD;
        mud.push(muddy ? 1 : 0);
      }
    }
    // (the current evened out over a few metres: it carries the ripples along, and where it changed from one grid point to
    // the next, fast in midstream and still at the bank, they smeared into hard streaks and corners along the cells)
    for (let pass = 0; pass < 3; pass++) {
      const was = Float32Array.from(flow);
      for (let k = 0; k < N; k++) {
        if (k % 64 === 0) yield;
        for (let i = 0; i < N; i++) {
          const a = index[k * N + i];
          if (a < 0) continue;
          let fx = was[a * 2] * 2, fz = was[a * 2 + 1] * 2, n = 2;
          for (let q = Math.max(0, k - 1); q <= Math.min(N - 1, k + 1); q++) for (let o = Math.max(0, i - 1); o <= Math.min(N - 1, i + 1); o++) {
            const b = index[q * N + o];
            if (b >= 0 && b !== a) { fx += was[b * 2]; fz += was[b * 2 + 1]; n++; }
          }
          flow[a * 2] = fx / n; flow[a * 2 + 1] = fz / n;
        }
      }
    }
    for (let k = 0; k < N - 1; k++) {
      if (k % 32 === 0) yield;
      for (let i = 0; i < N - 1; i++) {
        const a = index[k * N + i], b = index[k * N + i + 1], c = index[(k + 1) * N + i], e = index[(k + 1) * N + i + 1];
        if (a < 0 || b < 0 || c < 0 || e < 0) continue;
        if (depth[a] < -0.3 - high && depth[b] < -0.3 - high && depth[c] < -0.3 - high && depth[e] < -0.3 - high) continue;   // all on dry bank
        const t = (k / TILE | 0) * 1024 + (i / TILE | 0); let q = tiles.get(t); if (!q) tiles.set(t, (q = []));
        q.push(a, c, b, b, c, e);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((v, j) => (j % 3 === 1 ? 1 : 0)), 3));
    g.setAttribute('aDepth', new THREE.Float32BufferAttribute(depth, 1));
    g.setAttribute('aFlow', new THREE.Float32BufferAttribute(flow, 2));
    g.setAttribute('aMud', new THREE.Float32BufferAttribute(mud, 1));
    g.setAttribute('aFall', new THREE.Float32BufferAttribute(fall, 1));
    if (tide) g.setAttribute('aTide', new THREE.Float32BufferAttribute(Float32Array.from({ length: pos.length / 3 }, (_, i) => (pos[i * 3 + 1] === 0 ? 1 : 0)), 1));
    // (a dry river's: down and up with its flood, World.js setFlood; the pools' stay)
    this.spate = world.map.spate || null; if (this.spate) g.setAttribute('aTide', new THREE.Float32BufferAttribute(Float32Array.from({ length: pos.length / 3 }, (_, i) => (this.spate.still?.(pos[i * 3], pos[i * 3 + 2]) ? 0 : 1)), 1));
    // (drawn a tile at a time, those in sight: every one of a map's rivers and pools was, whichever way the camera looked.
    // Their points are the one set, each tile's own list of them)
    this.mesh = new THREE.Group(); this.mesh.name = 'water';
    this.mesh.material = waterMaterial(this.uniforms);
    this.tiles = [...tiles.values()].map((idx) => {
      const t = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) t.setAttribute(k, a);
      t.setIndex(idx);
      const box = new THREE.Box3(), p = new THREE.Vector3(); for (const i of idx) box.expandByPoint(p.fromArray(pos, i * 3));
      t.boundingBox = box.expandByVector(p.set(1, 8, 1));     // (a tide's or a flood's rise, and the waves)
      t.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      const m = new THREE.Mesh(t, this.mesh.material);
      m.receiveShadow = true; m.renderOrder = 2;
      this.mesh.add(m);
      return m;
    });
    scene.add(this.mesh);
    this.group = this.mesh;
    // a sea drawn as a sheet (world.map.sea.sheet): over the map wherever the water grid has the sea (a vertex every
    // 16 m, its depth there for the colour and the surf), out under the beach (the ground hides it there), and beyond
    // the map's edges all round to the horizon (the land out there stands above it)
    if (SL !== null) yield* this.seaSheet(world, SL);
    // (tidal water past the map's edges: map.tide.sea, [x0, z0, x1, z1] each)
    else if (tide?.sea) {
      const sp = [], si = []; for (const [x0, z0, x1, z1] of tide.sea) { const v = sp.length / 3; sp.push(x0, 0, z0, x1, 0, z0, x0, 0, z1, x1, 0, z1); si.push(v, v + 2, v + 1, v + 1, v + 2, v + 3); }
      const n = sp.length / 3, sg = new THREE.BufferGeometry(), F = (k, f, w = 1) => sg.setAttribute(k, new THREE.Float32BufferAttribute(Float32Array.from({ length: n * w }, (_, j) => f(j)), w));
      sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); F('normal', (j) => (j % 3 === 1 ? 1 : 0), 3); F('aDepth', () => 9); F('aFlow', () => 0, 2); F('aMud', () => 0); F('aFall', () => 0); F('aTide', () => 1); sg.setIndex(si); sg.computeBoundingSphere();
      this.sea = new THREE.Mesh(sg, this.mesh.material); this.sea.renderOrder = 2; this.sea.frustumCulled = false; scene.add(this.sea);
    }
    // a map on the sea (world.map.sea): the open sea beyond the map's west edge to the horizon, and past its north and
    // south ends off the coast (the map's own water grid has it inside the map)
    else if (world.map.sea) {
      const L = world.map.sea.level, E = -O, far = 9000, coast = world.map.sea.reach ?? -600;
      const sp = [], si = [];
      const quad = (x0, z0, x1, z1) => {
        const v = sp.length / 3;
        sp.push(x0, L, z0, x1, L, z0, x0, L, z1, x1, L, z1);
        si.push(v, v + 2, v + 1, v + 1, v + 2, v + 3);
      };
      quad(-far, -far, -E + 2, far);
      quad(-E + 2, -far, coast, -E + 2);
      quad(-E + 2, E - 2, coast, far);
      const n = sp.length / 3, sg = new THREE.BufferGeometry();
      sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
      sg.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(n * 3).map((_, j) => (j % 3 === 1 ? 1 : 0)), 3));
      sg.setAttribute('aDepth', new THREE.Float32BufferAttribute(new Float32Array(n).fill(12), 1));
      sg.setAttribute('aFlow', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
      sg.setAttribute('aMud', new THREE.Float32BufferAttribute(new Float32Array(n), 1));
      sg.setAttribute('aFall', new THREE.Float32BufferAttribute(new Float32Array(n), 1));
      if (tide) sg.setAttribute('aTide', new THREE.Float32BufferAttribute(new Float32Array(n).fill(1), 1));
      sg.setIndex(si);
      sg.computeBoundingSphere();
      this.sea = new THREE.Mesh(sg, this.mesh.material);
      this.sea.renderOrder = 2;
      this.sea.frustumCulled = false;
      scene.add(this.sea);
    }
  }

  *seaSheet(world, L) {
    const d = world.data, N = d.waterN, res = d.waterRes, O = d.origin, W = d.water, half = world.half, far = 9000;
    const SP = 16, n = Math.round(2 * half / SP) + 1;
    const sea = (x, z) => { const i = Math.round((x - O) / res), k = Math.round((z - O) / res); return i >= 0 && k >= 0 && i < N && k < N && W[k * N + i] === L; };
    // the sea's vertices, and two rows round them (out under the beach)
    const at = new Uint8Array(n * n);
    yield;
    for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) if (sea(-half + i * SP, -half + k * SP)) at[k * n + i] = 1;
    yield;
    for (let pass = 0; pass < 2; pass++) {
      const prev = at.slice();
      for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) {
        if (prev[k * n + i]) continue;
        if ((i > 0 && prev[k * n + i - 1]) || (i < n - 1 && prev[k * n + i + 1]) || (k > 0 && prev[(k - 1) * n + i]) || (k < n - 1 && prev[(k + 1) * n + i])) at[k * n + i] = 2;
      }
    }
    const pos = [], depth = [], idx = [], index = new Int32Array(n * n).fill(-1);
    for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) {
      if (i === 0 && k % 8 === 0) yield;
      if (!at[k * n + i]) continue;
      const x = -half + i * SP, z = -half + k * SP;
      index[k * n + i] = pos.length / 3;
      pos.push(x, L, z);
      depth.push(L - world.terrain(x, z));
    }
    for (let k = 0; k < n - 1; k++) for (let i = 0; i < n - 1; i++) {
      const a = index[k * n + i], b = index[k * n + i + 1], c = index[(k + 1) * n + i], e = index[(k + 1) * n + i + 1];
      if (a >= 0 && b >= 0 && c >= 0 && e >= 0) idx.push(a, c, b, b, c, e);
    }
    // beyond the edges: four strips round the map, to the horizon
    const quad = (x0, z0, x1, z1) => {
      const v = pos.length / 3;
      pos.push(x0, L, z0, x1, L, z0, x0, L, z1, x1, L, z1);
      depth.push(12, 12, 12, 12);
      idx.push(v, v + 2, v + 1, v + 1, v + 2, v + 3);
    };
    // (a map whose sea carries on from a neighbour's sheet draws none past its edges: sea.strips false)
    if (world.map.sea.strips !== false) {
      for (const r of [[-far, -far, -half, far], [half, -far, far, far], [-half, -far, half, -half], [-half, half, half, far]]) for (const p of minus(r, this.holes)) quad(...p);
    }
    const m = pos.length / 3, g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(m * 3).map((_, j) => (j % 3 === 1 ? 1 : 0)), 3));
    g.setAttribute('aDepth', new THREE.Float32BufferAttribute(depth, 1));
    g.setAttribute('aFlow', new THREE.Float32BufferAttribute(new Float32Array(m * 2), 2));
    g.setAttribute('aMud', new THREE.Float32BufferAttribute(new Float32Array(m), 1));
    g.setAttribute('aFall', new THREE.Float32BufferAttribute(new Float32Array(m), 1));
    g.setIndex(idx);
    // (in squares, those in the picture drawn: whole it was 84,000 triangles in every one, inland too)
    this.sea = inLengths(g, this.mesh.material, 1024);
    for (const m of this.sea.children) { m.renderOrder = 2; m.receiveShadow = true; }
    this.mesh.parent.add(this.sea);
  }

  update(camera, dt) {
    this.uniforms.uTime.value += dt;
    if (this.tide) this.uniforms.uTide.value = this.world.tide; else if (this.spate) this.uniforms.uTide.value = -this.world.low;
  }
}

export async function preview(world, r) { const w = new Water(world, r.scene); w.update(r.camera, 0); return w; }
