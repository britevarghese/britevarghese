// The wear and the dirt on a map's tarmac (its roads with lanes): the asphalt bleached by the sun in places and fresher
// in others, the wheel paths of each lane polished darker and an oil-dripped strip down its middle, repair patches with
// their sealed seams, cracks filled with tar across the road and along its edges, the edge crumbling into the verge
// with red earth washed onto it, and mud carried onto the lanes from the puddles on the verges and the field gates,
// smeared down the wheel paths for some way and drying out (it lies over the painted lines too). A runway: the black
// rubber its touchdown zones collect. One strip a few centimetres over each road, drawn over the ground and the lines,
// its look all in the shader (from where each point is along and across the road); the fine detail fades out with
// distance rather than shimmer.
import * as THREE from 'three';
import { HASH21 } from './ShaderHash.js';
import { inLengths } from './Lengths.js';
import { roadLine, SQUARE_CLIP } from './RoadMarkings.js';
import { SURFACE } from '../physics/Surfaces.js';

const STEP = 2;                                   // (m along a road between the strip's rows)
const OVER = 2.6;                                 // (m past the tarmac's edge it reaches: the crumbling edge, and the earth beside it)

/** A small seeded generator (the field gates along each road, the same on every machine). */
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hashStr = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

export class RoadWear {
  /** A map's road wear, a few ms of its roads at a time (tick: a promise of the next turn), the game going on meanwhile. */
  static async create(world, scene, tick) {
    const m = new RoadWear(world, scene, { later: true });
    let t0 = performance.now();
    while (!m.steps.next().done) if (performance.now() - t0 > 8) { await tick(); t0 = performance.now(); }
    return m;
  }

  /** later: built a road a step by steps (create), not here and now. */
  constructor(world, scene, { later = false } = {}) {
    this.steps = this.build(world, scene);
    if (!later) while (!this.steps.next().done);
  }

  *build(world, scene) {
    // (and its narrow tarred roads, one car wide and no lines on them, `tar` half their width: without this their edge was the ground's own, torn a
    // metre and two in and out, like something spilt)
    const roads = (world.data.trails || []).filter((t) => t.lanes !== undefined || t.tar);
    if (!roads.length) return;
    const verge = (world.data.puddles || []).filter((p) => p.verge);
    const pos = [], road = [], mud = [], idx = [];
    // (past the map's square, where a road runs on over a seam, the height at its edge: the rest isn't drawn)
    const E = world.half, H = (x, z) => world.roadTop(Math.max(-E, Math.min(E, x)), Math.max(-E, Math.min(E, z))) + 0.04;
    for (const r of roads) {
      yield;
      const { P, S } = roadLine(r, STEP);
      // (a runway: its length where a road has its lanes, negative)
      const W = r.tar ?? r.width, L = S[S.length - 1], lanes = r.runway ? -L : r.tar ? 1 : r.lanes, ap = r.apron || 0, air = world.highway?.viaducts.some((V) => V.name === r.name), over = air ? 0.85 : OVER;
      // the mud's sources along this road: its verge puddles (on their side), and a field gate every few hundred metres
      const src = [];
      if (!r.runway && r.lanes && !world.map.highway) {
        for (const p of verge) {
          let best = Infinity, bi = 0;
          for (let i = 0; i < P.length; i += 2) { const d = Math.hypot(P[i][0] - p.x, P[i][1] - p.z); if (d < best) { best = d; bi = i; } }
          if (best < W + p.r + 4) {
            const a = P[Math.max(0, bi - 1)], b = P[Math.min(P.length - 1, bi + 1)];
            const side = Math.sign(-(b[1] - a[1]) * (p.x - P[bi][0]) + (b[0] - a[0]) * (p.z - P[bi][1])) || 1;
            src.push({ s: S[bi], side, k: 0.75 + 0.25 * Math.min(1, p.r / 2) });
          }
        }
        const R = rng(hashStr(r.name));
        for (let s = 60 + R() * 200; s < L - 40; s += 180 + R() * 260) src.push({ s, side: R() < 0.5 ? 1 : -1, k: 0.6 + 0.4 * R() });
      }
      // how much mud lies at a point along the road, on one side or the other: thick at its source, carried on the way
      // the traffic on that side goes (and a little the other way), across to the far lanes too, thinning out. (The
      // traffic keeps left, as it does in India: the lane on a road's right, the way its points run, goes against them)
      const mudAt = (s, v) => {
        let m = 0;
        for (const q of src) {
          const ds = (q.s - s) * q.side;                               // (+: downstream of it on its own side)
          const own = v * q.side > 0 ? 1 : 0.4;
          const along = ds >= 0 ? Math.exp(-ds / 30) : Math.exp(ds / 5);
          m = Math.max(m, q.k * own * along);
        }
        return m;
      };
      const cols = [-(W + ap + over), -(W + ap), -W + 0.9, -W / 2, 0, W / 2, W - 0.9, W + ap, W + ap + over];
      const base = pos.length / 3;
      for (let i = 0; i < P.length; i++) {
        const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
        let tx = b[0] - a[0], tz = b[1] - a[1];
        const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
        const rx = -tz, rz = tx;                                       // (to the right, the way the road runs)
        for (const v of cols) {
          const x = P[i][0] + rx * v, z = P[i][1] + rz * v;
          // (on a bridge no lower than its deck: off its edge there is only what is under it)
          pos.push(x, air ? Math.max(H(x, z), H(P[i][0], P[i][1]) - 0.4) : H(x, z), z);
          road.push(S[i], v, W, lanes);
          // (tarmac beyond its edge, a forecourt or another road: no edge there, nor grit across the way in)
          const e = W + ap + 3.6; mud.push(Math.abs(v) >= W - 1 && world.surfaceId(P[i][0] + rx * e * Math.sign(v), P[i][1] + rz * e * Math.sign(v)) === SURFACE.ROAD ? -1 : mudAt(S[i], v));
        }
      }
      const C = cols.length;
      for (let i = 0; i + 1 < P.length; i++) for (let c = 0; c + 1 < C; c++) {
        const p0 = base + i * C + c, p1 = p0 + C;
        idx.push(p0, p0 + 1, p1, p0 + 1, p1 + 1, p1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, j) => (j % 3 === 1 ? 1 : 0)), 3));
    g.setAttribute('road', new THREE.Float32BufferAttribute(road, 4));
    g.setAttribute('mud', new THREE.Float32BufferAttribute(mud, 1));
    g.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
    g.computeBoundingSphere();
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 0.9, metalness: 0, transparent: true, depthWrite: false,
      // (over the ground and over the painted lines: the mud lies on the paint too)
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6,
    });
    const half = world.half;
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uHalf = { value: half };
      // (a highway's hard shoulder, m to a m of half its width; and its edges: grit, not red earth)
      sh.uniforms.uFast = { value: world.map.highway ? 1 : 0 };
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
attribute vec4 road;
attribute float mud;
varying vec4 vRoad;
varying float vMud;
varying vec3 vWPos;
varying vec2 vSq;`)
        .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
vRoad = road; vMud = mud;
vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
vSq = transformed.xz;`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
${SQUARE_CLIP}`)
        .replace('#include <common>', `#include <common>
varying vec2 vSq;
uniform float uHalf;
uniform float uFast;
varying vec4 vRoad;
varying float vMud;
varying vec3 vWPos;
${HASH21}
float rh(vec2 p) { return hash21(p); }
float rn(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(rh(i), rh(i + vec2(1, 0)), u.x), mix(rh(i + vec2(0, 1)), rh(i + vec2(1, 1)), u.x), u.y); }
float rf(vec2 p) { return 0.5 * rn(p) + 0.3 * rn(p * 2.07) + 0.2 * rn(p * 4.31); }
// layers laid over one another: colour (linear), how much of the ground under it covers, roughness
#define LAY(c, k, r) { float k_ = clamp(k, 0.0, 1.0); pc = (c) * k_ + pc * (1.0 - k_); pr = (r) * k_ + pr * (1.0 - k_); pa = k_ + pa * (1.0 - k_); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
vec3 pc = vec3(0.0); float pa = 0.0, pr = 0.0, gRoadH = 0.0;   // (gRoadH: how it stands, m, for its relief)
{
  vec2 w = vWPos.xz;
  // (half its width and its lanes are the same all along a road, but not to the last bit from one pixel to the next: as they came, what
  // is told by a hash of them, whether there is a patch here, was so for one pixel and not for its neighbour, a speckle over the lane)
  float s = vRoad.x, v = vRoad.y, W = floor(vRoad.z * 20.0 + 0.5) / 20.0, lanes = floor(vRoad.w + 0.5), av = abs(v);
  // how fine a detail still shows here (the size of a pixel on the road, m): finer detail fades out with distance
  float px = max(fwidth(s), fwidth(v));
  float fine = 1.0 - smoothstep(0.03, 0.12, px), mid = 1.0 - smoothstep(0.12, 0.5, px);
  // where the tarmac ends: a ragged, crumbling edge
  float ap = uFast * (W > 6.0 ? 2.0 : 1.2);
  float edge = W + ap + (rn(w * 1.3) - 0.5) * 0.45 + (rn(w * 4.7) - 0.5) * 0.18 * mid;
  // (vMud under nothing: more tarmac beyond the edge)
  float on = smoothstep(-0.25, -0.75, vMud);
  float paved = max(1.0 - smoothstep(edge - 0.04, edge + 0.04, av), on);
  // the asphalt's age: bleached pale by the sun in places, fresher and darker in others
  float tone = rf(w / 14.0);
  LAY(vec3(0.15, 0.142, 0.128), smoothstep(0.55, 0.85, tone) * 0.3 * paved, 0.93);
  LAY(vec3(0.006), smoothstep(0.42, 0.12, tone) * 0.22 * paved, 0.86);
  float wheel = 0.0, lp = 0.0;
  // close to: the stones in it, chips a centimetre across, light and dark, standing out of the tar where the traffic has not polished them down; the
  // blotches they make together a little further off; and where it is old, hairlines opening in it
  float f0 = 1.0 - smoothstep(0.004, 0.016, px), f1 = 1.0 - smoothstep(0.014, 0.06, px), chip = 0.5, hair = 0.0;
  if (f1 > 0.0) {
    float blot = rn(w * 23.0) * 0.6 + rn(w * 51.0) * 0.4; LAY(vec3(0.024 + 0.12 * blot * blot), f1 * 0.42 * paved, 0.92);
    float old = smoothstep(0.42, 0.7, tone); hair = (1.0 - smoothstep(0.0, 0.018 + 2.0 * px, abs(rn(w * 1.3 + 0.5 * rn(w * 4.0)) - 0.5))) * smoothstep(0.45, 0.7, rn(w * 0.31 + 7.0)) * old * fine * paved;
    LAY(vec3(0.006), hair * 0.6, 0.95);
  }
  if (f0 > 0.0) {
    // (each a stone of its own shape and shade, set in the black between them: a soft noise, as it was, read as worms in the tar)
    vec2 c = w * 82.0, ci = floor(c), cf = c - ci; float d1 = 9.0, d2 = 9.0; vec2 who = vec2(0.0);
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 o = vec2(float(i), float(j)), q = ci + o; float h = rh(q); vec2 r = o + vec2(h, fract(h * 57.31)) - cf; float d = dot(r, r); if (d < d1) { d2 = d1; d1 = d; who = q; } else if (d < d2) d2 = d; }
    float light = rh(who + 3.7), gap = sqrt(d2) - sqrt(d1); chip = smoothstep(0.03, 0.34, gap) * (0.55 + 0.45 * rh(who + 9.1)) * (0.82 + 0.18 * rn(w * 310.0));
    LAY(mix(vec3(0.009), mix(vec3(0.045, 0.045, 0.047), vec3(0.25, 0.24, 0.225), light * light * light) * (0.85 + 0.3 * rn(w * 190.0)), chip), f0 * 0.72 * paved, mix(0.95, 0.78, chip));
  }
  gRoadH = (chip * 0.0026 * f0 - hair * 0.004) * paved;
  if (lanes > 0.5) {
    // each lane's wheel paths, polished darker and smoother by the tyres, and an oil-dripped strip down its middle
    float lw = 2.0 * W / lanes;
    lp = mod(v + W, lw) - 0.5 * lw;
    wheel = exp(-pow((abs(lp) - 0.85) / 0.36, 2.0)) * paved * step(av, W);
    LAY(vec3(0.004), wheel * 0.3, 0.55);
    float oil = exp(-pow(lp / 0.3, 2.0)) * (0.45 + 0.55 * rn(vec2(s * 0.6, v * 2.0))) * paved * step(av, W);
    LAY(vec3(0.003, 0.003, 0.004), oil * 0.24, 0.38);
    // repair patches: most of a lane's width of fresher, darker tar (inside the painted lines, which were put back over
    // it), its cut edges wandering a little and their seams sealed with a thin black band
    float ci = floor(s / 27.0), h1 = rh(vec2(ci, W)), h2 = rh(vec2(ci, W + 7.1)), h3 = rh(vec2(ci, W + 3.3)), h4 = rh(vec2(ci, W + 1.9));
    float p0 = ci * 27.0 + 3.0 + h2 * 12.0, p1 = p0 + 3.0 + h3 * 7.0;
    float la = -W + floor(h4 * lanes) * lw, l0 = max(la + 0.3, -W + 0.75), l1 = min(la + lw - 0.3, W - 0.75);
    float jag = (rn(w * 2.3) - 0.5) * 0.08 * mid;
    float dP = min(min(s - p0, p1 - s), min(v - l0, l1 - v)) + jag;     // (m inside the patch's edge; < 0 outside)
    float has = step(h1, 0.38);
    LAY(vec3(0.012, 0.012, 0.013), has * smoothstep(-0.01, 0.02, dP) * (0.42 + 0.08 * rn(w * 0.8)), 0.92);
    LAY(vec3(0.003), has * (1.0 - smoothstep(0.02, 0.05, abs(dP))) * 0.5 * mid, 0.92);
    // cracks: across the road every so often, wandering, and a web of them along the edges, all filled with tar
    float cj = floor(s / 9.0), cs = cj * 9.0 + rh(vec2(cj, 2.0 * W)) * 9.0 + 0.9 * (rn(vec2(v * 0.8, cj * 3.7)) - 0.5) + 0.3 * (rn(vec2(v * 3.1, cj * 1.9)) - 0.5);
    float across = step(rh(vec2(cj, W + 5.0)), 0.45) * (1.0 - smoothstep(0.015, 0.04, abs(s - cs))) * step(av, W - 0.3 - rh(vec2(cj, 9.0)) * W);
    // (along the edges one that runs with the road, wandering, here and gone, and a short one off it now and then: a web of closed rings, as it
    // was, looks drawn by hand)
    float along = abs(av - (W - 1.0) - 0.7 * (rn(vec2(s * 0.21, v > 0.0 ? 3.7 : 11.2)) - 0.5) - 0.14 * (rn(vec2(s * 1.7, 5.1)) - 0.5)), off = abs(s - (floor(s / 4.0) + 0.2 + 0.6 * rh(vec2(floor(s / 4.0), v > 0.0 ? 2.0 : 6.0))) * 4.0 + 0.3 * sin(av * 3.1));
    float web = max(1.0 - smoothstep(0.012, 0.032, along), (1.0 - smoothstep(0.012, 0.03, off)) * step(W - 1.75, av) * step(av, W - 0.5) * step(0.6, rh(vec2(floor(s / 4.0), v > 0.0 ? 8.0 : 4.0)))) * smoothstep(0.52, 0.62, rn(vec2(s * 0.045, v > 0.0 ? 1.3 : 7.9)));
    // (weathered sealant, dull: a glossier one mirrors the sky at a low angle, and the black lines read as white)
    LAY(vec3(0.002), max(across, web) * 0.7 * fine * paved, 0.75);
    gRoadH = gRoadH * (1.0 - 0.55 * wheel) + (max(across, web) * 0.0035 + has * smoothstep(-0.02, 0.03, dP) * 0.006) * fine * paved;
  } else if (lanes < -0.5) {
    // a runway: the rubber the tyres leave where they touch down, black streaks down its middle
    float L = -lanes, td = max(1.0 - smoothstep(60.0, 260.0, abs(s - 140.0)), 1.0 - smoothstep(60.0, 260.0, abs(s - (L - 140.0))));
    float streak = smoothstep(0.35, 0.8, rn(vec2(s * 0.08, v * 1.6))) * (1.0 - smoothstep(4.0, 9.0, av));
    LAY(vec3(0.002), td * streak * 0.75, 0.6);
  }
  // red earth washed and blown onto the tarmac's edge, and beyond it the crumbled edge itself
  float dust = smoothstep(W + ap - 1.4 - 0.6 * rn(w * 0.7), edge, av) * (0.45 + 0.55 * rn(w * 2.1)) * (1.0 - on);
  LAY(mix(vec3(0.16, 0.085, 0.045), vec3(0.13, 0.115, 0.092), uFast), dust * mix(0.55, 0.32, uFast), 0.96);
  LAY(mix(vec3(0.11, 0.06, 0.035), vec3(0.1, 0.086, 0.066), uFast), (1.0 - paved) * mix(0.88 + 0.12 * rn(w * 3.0), 1.0, uFast) * smoothstep(edge + 1.5 + 1.0 * rn(w * 0.9), edge + 0.7, av), 0.97);
  // (a highway's: gravel, its stones light and dark)
  LAY(vec3(0.2, 0.18, 0.15) * (0.35 + 1.3 * rn(w * 19.0)), uFast * (1.0 - paved) * smoothstep(edge + 1.4, edge + 0.4, av) * 0.6 * fine, 0.97);
  // mud carried onto the lanes: down the wheel paths, smeared along the way the traffic goes, wet and dark at its
  // source and drying paler further on
  if (vMud > 0.02) {
    // (near its source a smear right across the lane, where the wheels came off the verge; further on, streaks down the
    // wheel paths)
    float streak = smoothstep(0.25, 0.7, rn(vec2(s * 0.3, v * 2.6)) * 0.65 + rn(w * 1.1) * 0.35);
    float smear = smoothstep(0.55, 0.9, vMud) * (0.55 + 0.45 * rn(w * 0.9));
    float m = max(vMud * streak * (0.4 + 0.6 * max(wheel, 0.3)), smear) * paved;
    LAY(mix(vec3(0.15, 0.08, 0.04), vec3(0.045, 0.022, 0.01), smoothstep(0.35, 0.85, vMud)), m * 1.25, mix(0.95, 0.4, smoothstep(0.3, 0.9, vMud)));
  }
  // and a film of dust over it all, here and there
  LAY(vec3(0.24, 0.15, 0.09), smoothstep(0.64, 0.92, rf(w / 6.0)) * 0.16 * paved, 0.96);
}
diffuseColor.rgb = pc / max(pa, 1e-4);
diffuseColor.a = pa;`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = pr / max(pa, 1e-4);`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); vec3 g = sign(det) * (dFdx(gRoadH) * r1 + dFdy(gRoadH) * r2); normal = normalize(abs(det) * normal - g); }`);
    };
    this.mesh = inLengths(g, mat);
    for (const m of this.mesh.children) m.renderOrder = 1;
    scene.add(this.mesh);
  }
}
