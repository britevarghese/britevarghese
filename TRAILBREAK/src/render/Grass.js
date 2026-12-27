// Grass: tufts of meadow grass on the meadows around the camera. Each tuft is three crossed cards carrying a picture
// of many blades (drawn once at startup: tapering, curving, each its own height and shade, some gone dry), instanced
// on a jittered grid over the cells whose ground is grass, so the grass grows exactly where the textured ground shows
// it. The blades take their colour from the scanned grass texture under the tuft and the land's tint (lush hollows,
// dry knolls); they sway in the wind, glow when the sun is behind them, and are pressed flat by the wheels. Far out
// the tufts thin (the survivors grow wider) and sink into the ground, each at a distance of its own, and the ground's
// shader draws the meadow's blades on beyond them (render/Terrain.js gBlades, from where BLADES says they end).
//
// Tufts are made per 8 m chunk (cached) and gathered when the camera crosses into another chunk.

import * as THREE from 'three';
import { DeformGrid } from '../world/Deform.js';
import { GAUGE, RUT, VERGE_OUT } from '../world/Worn.js';
import { vnoise } from '../world/Noise.js';
import { tn } from '../world/Bedrock.js';
import { TRACK_UNIFORMS, TRACK_GLSL } from './TrackMap.js';
import { Undergrowth } from './Undergrowth.js';
import { lookOver } from './View.js';
import { BELLY_GLSL } from './Belly.js';

const CHUNK = 8;
const SPACING = 0.6;                     // tuft grid (m)
const VARIANTS = 4;                      // pictures of blades side by side in the texture

/** Range (m) of the grass by graphics level. */
const RANGE = { max: 84, ultra: 58, high: 44, medium: 32, low: 24 };
/** How far the tufts are drawn now (m), for the ground's shader to go on from. */
export const BLADES = { uBlades: { value: RANGE.high } };

const hash = (x, z, s) => { const h = Math.sin(x * 127.1 + z * 311.7 + s * 74.7) * 43758.5453; return h - Math.floor(h); };

/** Pictures of blades of grass (white-ish green, to be tinted by the ground), with alpha. */
function bladeTexture() {
  const W = 256, H = 256;
  const c = document.createElement('canvas');
  c.width = W * VARIANTS; c.height = H;
  const x = c.getContext('2d');
  let s = 11;
  const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let v = 0; v < VARIANTS; v++) {
    const ox = v * W;
    const n = 64 + Math.floor(R() * 20);
    const blades = [];
    for (let b = 0; b < n; b++) blades.push({ bx: ox + 12 + R() * (W - 24), h: (0.35 + 0.65 * Math.pow(R(), 0.7)) * (H - 6), w: 2.2 + R() * 2.8, lean: (R() - 0.5) * 0.9, dry: R() < 0.16, shade: 0.86 + R() * 0.2 });
    blades.sort((a, b) => b.h - a.h);                       // tall ones behind
    for (const bl of blades) {
      const y0 = H, y1 = H - bl.h, tipX = bl.bx + bl.lean * bl.h * 0.6, cx = bl.bx + bl.lean * bl.h * 0.15;
      const g = x.createLinearGradient(0, y0, 0, y1);
      const k = bl.shade;
      const ch = (r, g2, b) => `rgb(${Math.min(255, Math.round(r * k))},${Math.min(255, Math.round(g2 * k))},${Math.min(255, Math.round(b * k))})`;
      if (bl.dry) {
        g.addColorStop(0, ch(170, 165, 125));
        g.addColorStop(1, ch(255, 240, 180));
      } else {
        g.addColorStop(0, ch(160, 176, 150));
        g.addColorStop(0.55, ch(218, 232, 205));
        g.addColorStop(1, ch(240, 248, 210));
      }
      x.fillStyle = g;
      x.beginPath();
      x.moveTo(bl.bx - bl.w, y0);
      x.quadraticCurveTo(cx - bl.w * 0.6, (y0 + y1) / 2, tipX, y1);
      x.quadraticCurveTo(cx + bl.w * 0.6, (y0 + y1) / 2, bl.bx + bl.w, y0);
      x.closePath();
      x.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

/** One tuft: three cards crossing at its middle, 1 m wide and tall before scaling (v up the card). */
function tuftGeometry() {
  const pos = [], nor = [], uv = [], idx = [];
  for (let c = 0; c < 3; c++) {
    const a = (c / 3) * Math.PI + 0.3, dx = Math.cos(a) * 0.5, dz = Math.sin(a) * 0.5;
    const nx = -Math.sin(a) * 0.35, nz = Math.cos(a) * 0.35;      // mostly up: a tuft reads as a rounded mass
    const b = pos.length / 3;
    pos.push(-dx, 0, -dz, dx, 0, dz, dx, 1, dz, -dx, 1, -dz);
    for (let k = 0; k < 4; k++) nor.push(nx, 0.94, nz);
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

export class Grass {
  /**
   * terrain: render/Terrain.js (the layer of each cell and the land's tint); ground: render/Ground.js textures. centre:
   * where the map stands in the open world (render/WorldView.js: its tufts are placed in its own frame).
   */
  constructor(world, terrain, scene, ground, uniforms, { centre = [0, 0] } = {}) {
    this.world = world;
    this.terrain = terrain;
    this.ground = ground;
    this.range = RANGE.high;
    this.chunks = new Map();
    const g = this.geometry = tuftGeometry(); this.cap = 0; this.room(RANGE.ultra);
    g.instanceCount = 0;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    this.uniforms = {
      uTime: uniforms?.uTime || { value: 0 }, uSunDirW: uniforms?.uSunDirW || { value: new THREE.Vector3(0, 1, 0) },
      uSunColor: uniforms?.uSunColor || { value: new THREE.Color(1, 1, 1) },
      uRange: { value: this.range }, uPush: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0)) }, uBody: { value: new THREE.Vector4() }, uBelly: { value: new THREE.Vector4() }, uLean: { value: 0 },
      uCentre: { value: new THREE.Vector2(...centre) },
      ...TRACK_UNIFORMS,
    };
    this.ownTime = !uniforms?.uTime;
    this.mesh = new THREE.Mesh(g, this.material());
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = true;
    scene.add(this.mesh);
    // (the bushes, ferns and reeds that stand in it: hidden and shown with it)
    this.under = new Undergrowth(world, terrain, this.mesh, this);
    this.at = null;
  }

  material() {
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: bladeTexture(), alphaTest: 0.42, roughness: 0.8, metalness: 0, side: THREE.DoubleSide });
    mat.alphaToCoverage = true;
    const G = this.ground, U = this.uniforms;
    const grassL = G ? G.index.grass : 0, grassScale = G ? 1 / G.layers[grassL].size : 1;
    // (its texture layer and scale are written into its shader: one per map's ground in the open world)
    mat.customProgramCacheKey = () => `grass ${G ? `${grassL} ${grassScale}` : '-'}`;
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      if (G) sh.uniforms.uGC = { value: G.color };
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
attribute vec4 aPos;
attribute vec4 aSize;
attribute vec3 aTint;
uniform float uTime;
uniform float uRange;
uniform vec4 uPush[6];
${BELLY_GLSL}
uniform vec2 uCentre;
uniform highp sampler2D uTrkMap;
uniform vec4 uTrkWin;
uniform float uTrkSpan;
${TRACK_GLSL}
${G ? 'uniform highp sampler2DArray uGC;' : ''}
varying vec3 vGrass;
varying float vT;`)
        .replace('#include <beginnormal_vertex>', `
float cs = cos(aPos.w), sn = sin(aPos.w);
vec3 objectNormal = vec3(normal.x * cs - normal.z * sn, normal.y, normal.x * sn + normal.z * cs);`)
        .replace('#include <begin_vertex>', `
// thin out with distance (each tuft has its turn to go, the ones left grow wider to cover) and sink into the
// ground, so the meadow goes on past the last of them (a few wide tufts standing alone looked like scraps)
float dist = distance(cameraPosition.xz - uCentre, aPos.xz);
float keep = mix(1.0, 0.55, smoothstep(12.0, uRange, dist));
float alive = 1.0 - smoothstep(keep - 0.08, keep, aSize.z);
// (each its own way out: all gone at one distance, they ended in a line across the meadow)
float last = uRange * mix(0.55, 1.0, fract(aSize.z * 91.7));
float fade = 1.0 - smoothstep(last * 0.6, last, dist);
float hgt = aSize.x * alive * fade;
float wid = aSize.y / sqrt(keep);
vec3 p = vec3(position.x * wid, position.y * hgt, position.z * wid);
p = vec3(p.x * cs - p.z * sn, p.y, p.x * sn + p.z * cs);
vec3 transformed = aPos.xyz + p;
float aT = uv.y;
// wind: slow sway and quick flutter, stronger at the tips
float k = aT * aT;
float gust = sin(uTime * 0.9 + aPos.x * 0.05 + aPos.z * 0.04) * 0.5 + 0.5;
transformed.x += (sin(uTime * 1.9 + aPos.x * 0.37 + aPos.z * 0.21) * 0.6 + gust * 0.8) * 0.09 * k * hgt;
transformed.z += sin(uTime * 2.3 + aPos.z * 0.33 + aPos.x * 0.17) * 0.05 * k * hgt;
// laid flat where a tyre has rolled over it (render/TrackMap.js), the way it rolled: a whole tuft, if a tyre rolled
// over any of it (its middle, or a little to any side: a tuft is wider than a tread); near the camera only, where the
// tracks are drawn
{
  vec2 wp = aPos.xz + uCentre;
  if (dist < 40.0 && wp.x > uTrkWin.x && wp.y > uTrkWin.y && wp.x < uTrkWin.z && wp.y < uTrkWin.w) {
    vec2 tq = wp / uTrkSpan, e = vec2(0.17, -0.17) / uTrkSpan;
    vec4 tm = textureLod(uTrkMap, tq, 0.0), t1 = textureLod(uTrkMap, tq + e.xx, 0.0), t2 = textureLod(uTrkMap, tq + e.yy, 0.0);
    vec4 t3 = textureLod(uTrkMap, tq + e.xy, 0.0), t4 = textureLod(uTrkMap, tq + e.yx, 0.0);
    if (t1.r > tm.r) tm = t1; if (t2.r > tm.r) tm = t2; if (t3.r > tm.r) tm = t3; if (t4.r > tm.r) tm = t4;
    if (tm.r > 0.04) {
      vec2 dir = trkDir(tm);
      float f = smoothstep(0.04, 0.4, tm.r) * (1.0 - smoothstep(30.0, 40.0, dist));
      transformed.xz += dir * f * 0.6 * aT * hgt;
      transformed.y = mix(transformed.y, aPos.y + aT * 0.03, f * 0.92);
      // (torn out where a tyre spun or slid on it, its print smeared: render/Terrain.js shows the soil there)
      float torn = (1.0 - smoothstep(0.25, 0.6, trkClean(tm))) * smoothstep(0.35, 0.6, tm.r) * (1.0 - smoothstep(30.0, 40.0, dist));
      transformed.y = mix(transformed.y, aPos.y - 0.06, torn);
    }
  }
}
// pressed down by the wheels
for (int i = 0; i < 6; i++) {
  vec4 q = uPush[i];
  if (q.z <= 0.0) continue;
  vec2 d = transformed.xz - q.xy;
  float l = length(d);
  float f = 1.0 - smoothstep(q.z * 0.5, q.z, l);
  if (f > 0.0) {
    transformed.xz += normalize(d + 1e-4) * f * 0.35 * aT * hgt;
    transformed.y = mix(transformed.y, aPos.y + aT * 0.03, f * 0.85);
  }
}
transformed.y = min(transformed.y, max(bellyAt(aPos.xz, wid * 0.6), aPos.y + 0.01 * aT));
// (all of it so far in the map's own frame: out to where the map stands in the open world)
transformed.xz += uCentre;
vT = aT;
#ifdef USE_MAP
vMapUv = vec2((floor(aSize.z * ${VARIANTS}.0) + uv.x) / ${VARIANTS}.0, uv.y);
#endif
vec3 base = vec3(0.12, 0.16, 0.035);
${G ? `base = textureLod(uGC, vec3(vec2(aPos.x, -aPos.z) * ${grassScale.toFixed(5)} + vec2(aSize.z * 0.07, aSize.z * 0.13), ${grassL.toFixed(1)}), 3.0).rgb;` : ''}
vGrass = base * aTint * (0.92 + 0.16 * fract(aSize.z * 37.0)) * 1.3;`)
        .replace('#include <project_vertex>', `
vec4 mvPosition = viewMatrix * vec4(transformed, 1.0);
gl_Position = projectionMatrix * mvPosition;`)
        .replace('#include <worldpos_vertex>', `vec4 worldPosition = vec4(transformed, 1.0);`);
      sh.fragmentShader = (`#define HARD_SHADE\n` + sh.fragmentShader)
        .replace('#include <common>', `#include <common>
uniform vec3 uSunDirW;
uniform vec3 uSunColor;
varying vec3 vGrass;
varying float vT;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb *= vGrass;`)
        // both sides of a card face up out of the tuft (don't flip the normal on the back)
        .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
normal = normalize(vNormal);`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
{
  // sunlight through the blades when looking toward the sun
  vec3 sunV = normalize((viewMatrix * vec4(uSunDirW, 0.0)).xyz);
  float back = pow(max(0.0, dot(normalize(vViewPosition), sunV)), 3.0);
  reflectedLight.indirectDiffuse += diffuseColor.rgb * uSunColor * back * 0.8 * vT;
  // (blades turned every way give back little of the sky: with a smooth card's sheen a meadow was frosted white
  // against a low sun)
  reflectedLight.indirectSpecular *= 0.35; reflectedLight.directSpecular *= 0.3;
}`);
    };
    return mat;
  }

  /** The tufts of one chunk: x, y, z, turn, height, width, hash, tint r, g, b per tuft. */
  chunk(cx, cz) {
    const key = cx * 65536 + cz;
    let c = this.chunks.get(key);
    if (c) return c;
    const T = this.terrain, w = this.world, out = [], tint = [0, 0, 0];
    const grassL = T.layerIndex.grass, forestL = T.layerIndex.forest, dirtL = T.layerIndex.dirt, sandL = T.layerIndex.sand, N = w.N;
    // (a map's reeds, map.reeds(x, z, world): the height of a reed tuft there, standing at its waters' edges and out into
    // the shallows, or 0)
    const reedsAt = w.map?.reeds, sward = w.map?.sward;
    // (bare earth beside the meadow: grass straggles out onto it, so the meadow has no hard edge)
    const byGrass = (cell) => T.splat[cell - 1] === grassL || T.splat[cell + 1] === grassL || T.splat[cell - N] === grassL || T.splat[cell + N] === grassL;
    const n = Math.round(CHUNK / SPACING);
    for (let k = 0; k < n; k++) {
      for (let i = 0; i < n; i++) {
        const x = cx * CHUNK + (i + hash(i + cx * n, k + cz * n, 1)) * SPACING;
        const z = cz * CHUNK + (k + hash(i + cx * n, k + cz * n, 2)) * SPACING;
        if (Math.abs(x) > w.half || Math.abs(z) > w.half) continue;
        // (the ground the terrain draws there, render/Terrain.js cellAt: its edges wander, not stepping along the grid)
        const cell = T.cellAt(x, z), L = T.splat[cell];
        const r = hash(x, z, 3);
        let edge = L === dirtL && dirtL !== undefined && r < 0.45 && byGrass(cell);
        // (a worn track, world/Worn.js: none in its ruts; on its earth, short grass in clumps along the hump between
        // them, and the verge's out from the bare earth's ragged edge to its own, as render/Terrain.js draws it)
        let hump = false;
        const hit = w.worn?.nearest(x, z);
        if (hit) {
          const q = w.worn.shape(hit, x, z, 1), au = Math.abs(q.u);
          if (Math.abs(au - GAUGE) < RUT + 0.06) continue;
          if (L === dirtL && !w.map?.bareTracks) {
            hump = au < GAUGE - RUT - 0.1 && vnoise(q.s / 1.7, q.u, 41) > 0.42;
            edge = hump || (au + (vnoise(q.s / 1.25, au * 1.6, 42) - 0.5) * 0.7 > q.W + 0.1 && au + (tn(q.s * 0.45, 2.9 + au * 0.7) - 0.5) * 0.9 + (tn(q.s * 1.9, 7.7 + au * 2.3) - 0.5) * 0.4 < VERGE_OUT);
          }
        }
        const reed = reedsAt ? reedsAt(x, z, w) : 0;
        // (a desert map's scrub, map.scrub: the share of its open earth and sand with a dry bush on it, off its tracks; map.scrubAt(x, z): how much
        // of that by place)
        const bush = w.map?.scrub && (L === dirtL || L === sandL) && hash(x, z, 8) < w.map.scrub * (w.map.scrubAt?.(x, z) ?? 1) * 2 * vnoise(x / 14, z / 14, 43) && !(hit && Math.abs(hit.u) < 2.6);
        if (L !== grassL && !(L === forestL && r < 0.12) && !edge && !reed && !bush) continue;
        if (w.deformGrid.get(x, z) > 0.03) continue;                    // flattened into the ruts
        if (reed) {
          // (tall, narrow and green, the grass's colour)
          const y = w.terrain(x, z);
          T.tintAt(grassL, x, z, y, 0, tint);
          out.push(x, y - 0.05, z, hash(x, z, 5) * 6.283, reed * (0.85 + 0.3 * hash(x, z, 4)), 0.45 + 0.3 * hash(x, z, 6), r, tint[0] * 0.95, tint[1] * 1.08, tint[2] * 0.8);
          continue;
        }
        if (bush) {
          // (low, round, grey-green to straw; several tufts of it at a spot)
          const y = w.terrain(x, z), g = hash(x, z, 9), n = 3 + Math.floor(g * 3), h = 0.28 + 0.4 * hash(x, z, 4);
          for (let j = 0; j < n; j++) out.push(x + (hash(x, z, 10 + j) - 0.5) * 0.5, y - 0.05, z + (hash(x, z, 20 + j) - 0.5) * 0.5, hash(x, z, 30 + j) * 6.283, h * (0.8 + 0.4 * hash(x, z, 40 + j)), 0.5 + 0.35 * h, r * 0.5, 1.5 + 0.7 * g, 1.05 + 0.1 * g, 1.9);
          continue;
        }
        const y = w.terrain(x, z);
        const wl = w.water(x, z);
        if (wl > -1e8 && y < wl + 0.05) continue;
        // taller in the lush hollows, short on the dry knolls and the high pasture
        T.tintAt(edge ? grassL : L, x, z, y, 0, tint);
        const lush = Math.max(0, 1.2 - tint[0]);
        const alpine = Math.min(1, Math.max(0, (y - 140) / 160));
        // (the plains' grass, map.sward(x, z): so many times a meadow's height; down to a meadow's at a track's edge)
        const tall = sward && !hump ? 1 + (sward(x, z) - 1) * (hit ? Math.min(1, Math.max(0.15, (Math.abs(hit.u) - 2) / 3)) : 1) * (edge ? 0.5 : 1) : 1;
        const h = (0.3 + 0.32 * lush + 0.16 * hash(x, z, 4)) * (1 - 0.45 * alpine) * (L === forestL ? 0.7 : hump ? 0.5 : edge ? 0.6 : 1) * tall;
        out.push(x, y - 0.03, z, hash(x, z, 5) * 6.283, h, (0.55 + 0.35 * hash(x, z, 6)) * (tall > 1 ? 1 + 0.22 * (tall - 1) : 1), r, tint[0], tint[1], tint[2]);
      }
    }
    c = new Float32Array(out);
    this.chunks.set(key, c);
    if (this.chunks.size > 600) for (const k of this.chunks.keys()) { this.chunks.delete(k); if (this.chunks.size <= 400) break; }
    return c;
  }

  /** Forget the chunks over freshly pressed ruts (keys of world/Deform.js chunks, 16 m). */
  markDirty(keys) {
    for (const key of keys) {
      const [x0, z0, x1, z1] = DeformGrid.bounds(key);
      for (let z = Math.floor(z0 / CHUNK); z < Math.ceil(z1 / CHUNK); z++) for (let x = Math.floor(x0 / CHUNK); x < Math.ceil(x1 / CHUNK); x++) this.chunks.delete(x * 65536 + z);
    }
    this.at = null;
  }

  /** wheels: [{x, z, r}] that press the grass flat; and their .body, what stands over it (bellyOf). */
  update(camera, dt, wheels = []) {
    const U = this.uniforms;
    if (this.ownTime) U.uTime.value += dt;                      // (otherwise the trees' clock drives the wind)
    for (let i = 0; i < 6; i++) {
      const q = U.uPush.value[i], w = wheels[i];
      if (w) q.set(w.x, w.z, w.r, 1); else q.set(0, 0, 0, 0);
    }
    const b = wheels.body;
    if (b) { U.uBody.value.set(b.x, b.z, b.fx, b.fz); U.uBelly.value.set(b.hw, b.hl, b.y, b.pitch); U.uLean.value = b.lean; } else U.uBelly.value.set(0, 0, 0, 0);
    this.under.update(camera);
    const cam = camera.position;
    const cx = Math.floor(cam.x / CHUNK), cz = Math.floor(cam.z / CHUNK);
    // (and the way it looks, in sixteenths of a turn: the tufts behind it, past a few metres, aren't put out, and come
    // as it turns)
    const d = camera.getWorldDirection ? camera.getWorldDirection(this._dir || (this._dir = new THREE.Vector3())) : null;
    const look = lookOver(camera, d), sector = look.sector;
    const at = `${cx},${cz},${this.range},${sector}`;
    if (at === this.at) return;
    this.at = at;
    const R = this.range + CHUNK, n = Math.ceil(R / CHUNK);
    const P = this.aPos.array, S = this.aSize.array, C = this.aTint.array;
    let m = 0;
    for (let k = -n; k <= n; k++) {
      for (let i = -n; i <= n; i++) {
        const x0 = (cx + i) * CHUNK, z0 = (cz + k) * CHUNK;
        const dx = Math.max(0, Math.abs(cam.x - (x0 + CHUNK / 2)) - CHUNK / 2), dz = Math.max(0, Math.abs(cam.z - (z0 + CHUNK / 2)) - CHUNK / 2);
        if (dx * dx + dz * dz > R * R) continue;
        const rx = x0 + CHUNK / 2 - cam.x, rz = z0 + CHUNK / 2 - cam.z;
        if (rx * rx + rz * rz > 24 * 24 && look.hides(rx, rz)) continue;
        const c = this.chunk(cx + i, cz + k);
        // the shader thins the far tufts; leave out the ones it would drop even a chunk closer
        const near = Math.max(0, Math.hypot(dx, dz) - CHUNK * 1.5), t = Math.min(1, Math.max(0, (near - 12) / (this.range - 12)));
        const keep = 1 - 0.45 * t * t * (3 - 2 * t);
        for (let j = 0; j < c.length && m < this.cap; j += 10) {
          if (c[j + 6] > keep) continue;
          P[m * 4] = c[j]; P[m * 4 + 1] = c[j + 1]; P[m * 4 + 2] = c[j + 2]; P[m * 4 + 3] = c[j + 3];
          S[m * 4] = c[j + 4]; S[m * 4 + 1] = c[j + 5]; S[m * 4 + 2] = c[j + 6];
          C[m * 3] = c[j + 7]; C[m * 3 + 1] = c[j + 8]; C[m * 3 + 2] = c[j + 9];
          m++;
        }
      }
    }
    this.geometry.instanceCount = m;
    this.count = m;
    this.aPos.needsUpdate = true; this.aSize.needsUpdate = true; this.aTint.needsUpdate = true;
  }

  /** Buffers for as many tufts as there can be out to range m (made anew only when it takes more: 'max'). */
  room(range) {
    const cap = Math.ceil(Math.PI * (range + CHUNK * 1.5) ** 2 / (SPACING * SPACING)), g = this.geometry; if (cap <= this.cap) return; if (this.cap) g.dispose(); this.cap = cap;
    const buf = (n) => new THREE.InstancedBufferAttribute(new Float32Array(cap * n), n).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aPos', (this.aPos = buf(4)));    // x, y, z, turn
    g.setAttribute('aSize', (this.aSize = buf(4)));  // height, width, hash, -
    g.setAttribute('aTint', (this.aTint = buf(3))); this.at = null;
  }

  setQuality(q) { this.range = RANGE[q] || RANGE.high; this.room(this.range); this.uniforms.uRange.value = BLADES.uBlades.value = this.range; this.mesh.visible = true; this.under.setQuality(q); }
}
